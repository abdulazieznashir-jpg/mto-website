-- Kas otomatis: saldo = saldo terakhir yang dicocokkan owner, ditambah uang masuk dan dikurangi uang keluar sesudahnya.
-- Dihitung saat dibaca dari catatan yang sudah ada, jadi alur pembayaran tidak diubah (kecuali jam bayar rapat).

-- Catatan yang tidak ada di tempat lain: pengeluaran lain, pemasukan lain, pindah antar rekening.
create table if not exists public.kas_catat (
  id int generated always as identity primary key, tanggal date not null, jenis text not null check (jenis in ('keluar', 'masuk', 'pindah')),
  jumlah bigint not null check (jumlah > 0), rekening_id int not null references public.kas_rekening(id), ke_rekening_id int references public.kas_rekening(id),
  catatan text, oleh text, dibuat_at timestamptz not null default now(), dihapus_at timestamptz,
  check ((jenis = 'pindah') = (ke_rekening_id is not null)), check (ke_rekening_id is distinct from rekening_id));
-- Koreksi atas tebakan otomatis: rekening yang dipakai, atau nominal yang tidak tercatat.
create table if not exists public.kas_asal (
  sumber text not null, kunci text not null, rekening_id int references public.kas_rekening(id), jumlah bigint check (jumlah > 0),
  oleh text, diubah_at timestamptz not null default now(), primary key (sumber, kunci));
alter table public.kas_catat enable row level security;
alter table public.kas_asal enable row level security;
revoke all on public.kas_catat, public.kas_asal from public, anon, authenticated;

alter table public.rapat_hadir add column if not exists dibayar_at timestamptz;
create or replace function public._rapat_jam_bayar() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.dibayar_tgl is distinct from old.dibayar_tgl then new.dibayar_at := case when new.dibayar_tgl is null then null else now() end; end if;
  return new;
end $$;
drop trigger if exists rapat_jam_bayar on public.rapat_hadir;
create trigger rapat_jam_bayar before update on public.rapat_hadir for each row execute function public._rapat_jam_bayar();

-- Jam pencatatan asli. lunas_at sering hanya berisi tanggal (jam 00.00), jadi tidak bisa dibandingkan dengan jam saldo dicocokkan.
alter table public.pendaftaran add column if not exists lunas_dicatat_at timestamptz;
create or replace function public._lunas_dicatat() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.lunas_at is null then new.lunas_dicatat_at := null;
  elsif tg_op = 'INSERT' then new.lunas_dicatat_at := now();
  elsif old.lunas_at is null then new.lunas_dicatat_at := now();
  end if;
  return new;
end $$;
drop trigger if exists kas_lunas_dicatat on public.pendaftaran;
create trigger kas_lunas_dicatat before insert or update of lunas_at on public.pendaftaran for each row execute function public._lunas_dicatat();
-- Tanggal bayar gaji yang pertama. Unggah bukti belakangan menimpa dibayar_tgl dan jangan sampai gaji terpotong dua kali.
alter table public.gaji_staf_bayar add column if not exists kas_tgl date, add column if not exists kas_at timestamptz;
create or replace function public._gaji_kas_tgl() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.status <> 'lunas' then new.kas_tgl := null; new.kas_at := null;
  elsif tg_op = 'UPDATE' and old.status = 'lunas' then new.kas_tgl := coalesce(old.kas_tgl, old.dibayar_tgl); new.kas_at := coalesce(old.kas_at, old.diubah_at);
  else new.kas_tgl := new.dibayar_tgl; new.kas_at := now();
  end if;
  return new;
end $$;
drop trigger if exists gaji_kas_tgl on public.gaji_staf_bayar;
create trigger gaji_kas_tgl before insert or update on public.gaji_staf_bayar for each row execute function public._gaji_kas_tgl();

/* Semua pergerakan uang. jumlah bertanda (+ masuk, - keluar); null = nominalnya belum tercatat.
   rekening_id null = nama rekeningnya tidak ada di daftar kas. tertulis = rekening berasal dari data atau pilihan, bukan anggapan BSI. */
create or replace function public._kas_mutasi()
returns table (sumber text, kunci text, tanggal date, dicatat timestamptz, ket text, jumlah bigint, rekening_id int, tertulis boolean, isian boolean)
language sql stable security definer set search_path to 'public' as $$
  with m(sumber, kunci, tanggal, dicatat, ket, arah, jumlah, rek_id, rek_nama) as (
    /* bukti transfer lebih dulu dari verifikasi: uangnya sudah ada di rekening sejak bukti dikirim */
    select 'daftar', p.id::text, (least(p.bukti_at, p.lunas_at) at time zone 'Asia/Jakarta')::date, least(p.bukti_at, coalesce(p.lunas_dicatat_at, p.lunas_at)),
           case when p.daftar_ulang_dari is null then 'Daftar baru · ' else 'Daftar ulang · ' end || coalesce(p.nama, ''), 1, p.total::bigint, null::int, nullif(btrim(p.bank_pembayaran), '')
      from pendaftaran p where p.lunas_at is not null and p.dihapus_at is null and p.total > 0
       and p.metode_pembayaran is distinct from 'tunai'
       /* Midtrans cair belakangan dan terpotong biaya: dicatat manual sebagai pemasukan saat masuk rekening */
       and not exists (select 1 from pembayaran_midtrans pm where pm.pendaftaran_id = p.id and pm.lunas_diproses and pm.produksi)
    union all
    select 'honor', h.pengajar_email || '|' || h.periode || '|' || h.gelombang, h.dibayar_tgl, h.diubah_at,
           'Honor ' || coalesce(g.nama, h.pengajar_email) || ' · ' || h.periode || ' ' || h.gelombang, -1, h.jumlah::bigint, null, null
      from mukafaah_bayar h left join pengajar g on lower(g.email) = lower(h.pengajar_email) where h.status = 'lunas'
    union all
    select 'koreksi', k.id::text, k.dibayar_tgl, k.diubah_at, 'Koreksi honor ' || coalesce(g.nama, k.pengajar_email) || ' · ' || k.periode || ' ' || k.gelombang,
           -1, case when k.selisih > 0 then k.selisih::bigint end, null, null
      from koreksi_gaji k left join pengajar g on lower(g.email) = lower(k.pengajar_email) where k.status = 'dibayar'
    union all
    select 'gaji', t.email || '|' || t.bulan, coalesce(t.kas_tgl, t.dibayar_tgl), coalesce(t.kas_at, t.diubah_at), 'Gaji ' || coalesce(s.nama, t.email) || ' · ' || t.bulan, -1, t.jumlah::bigint, null, null
      from gaji_staf_bayar t left join staf s on s.email = t.email where t.status = 'lunas'
    union all
    select 'bonus', b.email || '|' || b.mulai, b.dibayar_tgl, b.dibuat_at, 'Bonus ' || coalesce(s.nama, b.email), -1, b.jumlah::bigint, null, null
      from bonus_staf_bayar b left join staf s on s.email = b.email
    union all
    select 'bonus_dm', b.email || '|' || b.mulai, b.dibayar_tgl, b.dibuat_at, 'Bonus ' || coalesce(s.nama, b.email), -1, b.jumlah::bigint, null, null
      from bonus_dm_bayar b left join staf s on s.email = b.email
    union all
    select 'rapat', h.rapat_id || '|' || h.email, h.dibayar_tgl, h.dibayar_at, 'Rapat ' || to_char(r.tanggal, 'DD/MM') || ' · ' || coalesce(g.nama, h.email), -1, r.tarif::bigint, null, null
      from rapat_hadir h join rapat r on r.id = h.rapat_id left join pengajar g on lower(g.email) = lower(h.email) where h.dibayar_tgl is not null
    union all
    select 'kembali', d.id::text, (d.diubah_at at time zone 'Asia/Jakarta')::date, d.diubah_at, 'Pengembalian dari ' || coalesce(g.nama, d.pengajar_email), 1, d.jumlah::bigint, null, null
      from pengembalian_dana d left join pengajar g on lower(g.email) = lower(d.pengajar_email) where d.status = 'diterima'
    union all
    select 'owner', a.id::text, a.tanggal, a.dibuat_at, 'Gaji Owner' || coalesce(' · ' || a.catatan, ''), -1, a.jumlah, a.rekening_id, null
      from kas_ambil a where a.dihapus_at is null
    union all
    select 'catat', c.id::text, c.tanggal, c.dibuat_at,
           case c.jenis when 'pindah' then 'Pindah antar rekening' when 'masuk' then 'Pemasukan lain' else 'Pengeluaran lain' end || coalesce(' · ' || c.catatan, ''),
           case c.jenis when 'masuk' then 1 else -1 end, c.jumlah, c.rekening_id, null
      from kas_catat c where c.dihapus_at is null
    union all
    select 'pindah', c.id::text, c.tanggal, c.dibuat_at, 'Pindah antar rekening' || coalesce(' · ' || c.catatan, ''), 1, c.jumlah, c.ke_rekening_id, null
      from kas_catat c where c.dihapus_at is null and c.jenis = 'pindah'
  )
  select m.sumber, m.kunci, m.tanggal, m.dicatat, m.ket, m.arah * coalesce(m.jumlah, o.jumlah),
         coalesce(o.rekening_id, m.rek_id, n.id, case when m.rek_nama is null then (select r.id from kas_rekening r where r.nama = 'BSI') end),
         o.rekening_id is not null or m.rek_id is not null or n.id is not null,
         m.jumlah is null
  from m
  left join kas_asal o on o.sumber = m.sumber and o.kunci = m.kunci
  left join kas_rekening n on lower(n.nama) = lower(m.rek_nama)
$$;

/* Sudah termasuk di saldo yang dicocokkan? Tanggal lebih lama = ya. Tanggal sama = lihat jam pencatatannya. */
create or replace function public.kas_ringkas() returns json
language plpgsql security definer set search_path to 'public' as $$
declare hari date := (now() at time zone 'Asia/Jakarta')::date; m date; a date; b jsonb; lalu jsonb; titip bigint; r json; am json; mu json;
begin
  perform public._kas_pembina();
  m := (date_trunc('month', hari - 9) + interval '9 days')::date;
  a := (m + interval '1 month')::date - 1;
  b := public._owner_biaya(m, a)::jsonb;
  lalu := public._owner_biaya((m - interval '1 month')::date, m - 1)::jsonb;
  titip := (public.owner_kewajiban((m - interval '1 month')::date, m - 1) ->> 'titipan')::bigint;
  with cek as (
    select k.id, k.nama, k.urut, s.saldo, s.tanggal, s.diubah_at from kas_rekening k
    left join lateral (select saldo, tanggal, diubah_at from kas_saldo where rekening_id = k.id order by tanggal desc limit 1) s on true
    where k.aktif),
  baru as (
    select x.*, c.nama as rekening, c.id as rek_aktif from _kas_mutasi() x left join cek c on c.id = x.rekening_id
    /* tanpa rekening atau rekeningnya disembunyikan: tampil terus sampai dipilih */
    where case when c.id is null then x.tanggal > (select min(z.tanggal) from cek z)
               when c.saldo is not null then x.tanggal > c.tanggal or (x.tanggal = c.tanggal and x.dicatat > c.diubah_at)
               /* rekening belum dicocokkan: tampilkan yang 7 hari terakhir */
               else x.tanggal > hari - 7 end)
  select
    (select coalesce(json_agg(json_build_object('id', c.id, 'nama', c.nama, 'cek', c.saldo, 'tanggal', c.tanggal,
        'saldo', c.saldo + coalesce((select sum(y.jumlah) from baru y where y.rekening_id = c.id), 0),
        'masuk', coalesce((select sum(y.jumlah) from baru y where y.rekening_id = c.id and y.jumlah > 0), 0),
        'keluar', coalesce((select -sum(y.jumlah) from baru y where y.rekening_id = c.id and y.jumlah < 0), 0)) order by c.urut, c.id), '[]') from cek c),
    (select coalesce(json_agg(json_build_object('sumber', y.sumber, 'kunci', y.kunci, 'tanggal', y.tanggal, 'ket', y.ket, 'jumlah', y.jumlah,
        'rekening_id', y.rek_aktif, 'rekening', y.rekening, 'tertulis', y.tertulis, 'isian', y.isian) order by y.tanggal desc, y.dicatat desc nulls last), '[]') from baru y)
  into r, mu;
  select json_build_object(
    'siklus', coalesce(sum(x.jumlah) filter (where x.tanggal between m and a), 0),
    'lalu', coalesce(sum(x.jumlah) filter (where x.tanggal between (m - interval '1 month')::date and m - 1), 0),
    'rinci', coalesce(json_agg(json_build_object('id', x.id, 'tanggal', x.tanggal, 'jumlah', x.jumlah, 'rekening', k.nama, 'catatan', x.catatan) order by x.tanggal desc, x.id desc)
             filter (where x.tanggal >= (m - interval '1 month')::date), '[]'))
  into am from kas_ambil x left join kas_rekening k on k.id = x.rekening_id where x.dihapus_at is null;
  return json_build_object('mulai', m, 'akhir', a, 'hari_ini', hari, 'rekening', r, 'ambil', am, 'mutasi', mu,
    'kewajiban', json_build_object('honor', coalesce((b ->> 'guru_belum')::bigint, 0) + coalesce((lalu ->> 'guru_belum')::bigint, 0), 'tim', coalesce((b ->> 'tim_sistem')::bigint, 0), 'titipan', coalesce(titip, 0)));
end $$;

/* Uang keluar 14 hari terakhir untuk Finance: tanpa saldo, hanya untuk memilih rekening asal. */
create or replace function public.kas_asal_daftar() returns json
language plpgsql stable security definer set search_path to 'public' as $$
declare hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  return json_build_object(
    'rekening', (select coalesce(json_agg(json_build_object('id', id, 'nama', nama) order by urut, id), '[]') from kas_rekening where aktif),
    'keluar', (select coalesce(json_agg(json_build_object('sumber', x.sumber, 'kunci', x.kunci, 'tanggal', x.tanggal, 'ket', x.ket, 'jumlah', -x.jumlah,
        'rekening_id', x.rekening_id, 'tertulis', x.tertulis) order by x.tanggal desc, x.dicatat desc nulls last), '[]')
      from _kas_mutasi() x where x.tanggal > hari - 14 and x.sumber in ('honor', 'koreksi', 'gaji', 'bonus', 'bonus_dm', 'rapat')));
end $$;

create or replace function public.kas_asal_atur(p_sumber text, p_kunci text, p_rekening int default null, p_jumlah bigint default null) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  if not public.staf_owner(auth.jwt() ->> 'email') and p_sumber not in ('honor', 'koreksi', 'gaji', 'bonus', 'bonus_dm', 'rapat') then raise exception 'Hanya Pembina'; end if;
  if p_sumber in ('owner', 'catat', 'pindah') then raise exception 'Hapus catatannya, lalu catat ulang'; end if;
  if not exists (select 1 from _kas_mutasi() x where x.sumber = p_sumber and x.kunci = p_kunci) then raise exception 'Transaksi tidak ditemukan'; end if;
  if p_rekening is not null and not exists (select 1 from kas_rekening where id = p_rekening and aktif) then raise exception 'Rekening tidak dikenal'; end if;
  insert into kas_asal (sumber, kunci, rekening_id, jumlah, oleh) values (p_sumber, p_kunci, p_rekening, p_jumlah, lower(auth.jwt() ->> 'email'))
  on conflict (sumber, kunci) do update set rekening_id = coalesce(excluded.rekening_id, kas_asal.rekening_id),
    jumlah = coalesce(excluded.jumlah, kas_asal.jumlah), oleh = excluded.oleh, diubah_at = now();
end $$;

create or replace function public.kas_catat_simpan(p_tanggal date, p_jenis text, p_jumlah bigint, p_rekening int, p_ke int default null, p_catatan text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._kas_pembina();
  if p_tanggal is null or p_tanggal > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal belum valid'; end if;
  if p_jenis = 'pindah' and (p_ke is null or p_ke = p_rekening) then raise exception 'Pilih rekening tujuan yang berbeda'; end if;
  insert into kas_catat (tanggal, jenis, jumlah, rekening_id, ke_rekening_id, catatan, oleh)
  values (p_tanggal, p_jenis, p_jumlah, p_rekening, case when p_jenis = 'pindah' then p_ke end, nullif(left(btrim(coalesce(p_catatan, '')), 200), ''), lower(auth.jwt() ->> 'email'));
end $$;

create or replace function public.kas_catat_hapus(p_id int) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._kas_pembina();
  update kas_catat set dihapus_at = now() where id = p_id and dihapus_at is null;
end $$;

revoke all on function public._kas_mutasi(), public._rapat_jam_bayar(), public._lunas_dicatat(), public._gaji_kas_tgl(), public.kas_ringkas(), public.kas_asal_daftar(), public.kas_asal_atur(text, text, int, bigint),
  public.kas_catat_simpan(date, text, bigint, int, int, text), public.kas_catat_hapus(int) from public, anon, authenticated;
grant execute on function public.kas_ringkas(), public.kas_asal_daftar(), public.kas_asal_atur(text, text, int, bigint),
  public.kas_catat_simpan(date, text, bigint, int, int, text), public.kas_catat_hapus(int) to authenticated;
