-- Halaman Arus Kas (khusus Pembina): apa yang harus dibayar dan kapan, uang masuk/keluar siklus, utang, dan bahan saran.
-- Aman dijalankan ulang. Saldo per rekening tetap dari kas_ringkas().

create table if not exists public.kas_utang (
  id integer generated always as identity primary key,
  nama text not null check (btrim(nama) <> ''),
  jumlah bigint not null check (jumlah > 0),
  jatuh_tempo date,
  catatan text,
  dibuat_at timestamptz not null default now(),
  dihapus_at timestamptz
);
alter table public.kas_utang enable row level security;
revoke all on public.kas_utang from anon, authenticated;

alter table public.kas_catat add column if not exists kategori text;
alter table public.kas_catat add column if not exists utang_id integer references public.kas_utang(id);
alter table public.kas_catat add column if not exists rutin_id bigint;   -- langganan (biaya_rutin) yang dibayar
alter table public.kas_utang add column if not exists iklan boolean not null default false;   -- tagihan iklan: biayanya sudah dihitung di pos iklan

-- Kategori membuat iklan dan langganan tidak terhitung dua kali di uang keluar siklus (angkanya sudah ada di sistem).
drop function if exists public.kas_catat_simpan(date, text, bigint, integer, integer, text);
create or replace function public.kas_catat_simpan(p_tanggal date, p_jenis text, p_jumlah bigint, p_rekening integer, p_ke integer default null, p_catatan text default null, p_kategori text default null, p_rutin bigint default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._kas_pembina();
  if p_tanggal is null or p_tanggal > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal belum valid'; end if;
  if p_jenis = 'pindah' and (p_ke is null or p_ke = p_rekening) then raise exception 'Pilih rekening tujuan yang berbeda'; end if;
  if p_kategori is not null and p_kategori not in ('iklan', 'langganan', 'lain') then raise exception 'Kategori tidak dikenal'; end if;
  if p_rutin is not null and not exists (select 1 from biaya_rutin where id = p_rutin) then raise exception 'Langganan tidak ditemukan'; end if;
  insert into kas_catat (tanggal, jenis, jumlah, rekening_id, ke_rekening_id, catatan, oleh, kategori, rutin_id)
  values (p_tanggal, p_jenis, p_jumlah, p_rekening, case when p_jenis = 'pindah' then p_ke end, nullif(left(btrim(coalesce(p_catatan, '')), 200), ''), lower(auth.jwt() ->> 'email'),
          case when p_jenis = 'keluar' then coalesce(p_kategori, 'lain') end, case when p_kategori = 'langganan' then p_rutin end);
end $$;

create or replace function public.kas_utang_simpan(p_id integer, p_nama text, p_jumlah bigint, p_tempo date default null, p_catatan text default null, p_iklan boolean default false)
returns void language plpgsql security definer set search_path to 'public' as $$
declare n text := left(btrim(coalesce(p_nama, '')), 80); c text := nullif(left(btrim(coalesce(p_catatan, '')), 200), '');
begin
  perform public._kas_pembina();
  if n = '' then raise exception 'Tulis utang ke siapa atau untuk apa'; end if;
  if p_jumlah is null or p_jumlah <= 0 then raise exception 'Isi jumlah utangnya'; end if;
  if p_id is null then
    insert into kas_utang (nama, jumlah, jatuh_tempo, catatan, iklan) values (n, p_jumlah, p_tempo, c, coalesce(p_iklan, false));
  else
    if p_jumlah < (select coalesce(sum(jumlah), 0) from kas_catat where utang_id = p_id and dihapus_at is null) then raise exception 'Jumlah utang lebih kecil dari yang sudah dibayar'; end if;
    update kas_utang set nama = n, jumlah = p_jumlah, jatuh_tempo = p_tempo, catatan = c, iklan = coalesce(p_iklan, false) where id = p_id and dihapus_at is null;
    if not found then raise exception 'Utang tidak ditemukan'; end if;
    update kas_catat set kategori = case when p_iklan then 'iklan' else 'utang' end where utang_id = p_id;
  end if;
end $$;

-- Membayar utang (boleh dicicil) = uang keluar dari rekening. Membatalkannya: kas_catat_hapus (tombol di daftar pembayaran utang itu).
create or replace function public.kas_utang_bayar(p_id integer, p_jumlah bigint, p_tanggal date, p_rekening integer)
returns void language plpgsql security definer set search_path to 'public' as $$
declare u kas_utang; sisa bigint;
begin
  perform public._kas_pembina();
  select * into u from kas_utang where id = p_id and dihapus_at is null for update;
  if u.id is null then raise exception 'Utang tidak ditemukan'; end if;
  sisa := u.jumlah - (select coalesce(sum(jumlah), 0) from kas_catat where utang_id = p_id and dihapus_at is null);
  if p_jumlah is null or p_jumlah <= 0 then raise exception 'Isi jumlah yang dibayar'; end if;
  if p_jumlah > sisa then raise exception 'Lebih besar dari sisa utang'; end if;
  if p_tanggal is null or p_tanggal > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal belum valid'; end if;
  if not exists (select 1 from kas_rekening where id = p_rekening and aktif) then raise exception 'Pilih rekeningnya'; end if;
  insert into kas_catat (tanggal, jenis, jumlah, rekening_id, catatan, oleh, kategori, utang_id)
  values (p_tanggal, 'keluar', p_jumlah, p_rekening, left('Bayar utang: ' || u.nama, 200), lower(auth.jwt() ->> 'email'), case when u.iklan then 'iklan' else 'utang' end, p_id);
end $$;

create or replace function public.kas_utang_hapus(p_id integer)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._kas_pembina();
  if exists (select 1 from kas_catat where utang_id = p_id and dihapus_at is null) then raise exception 'Utang ini sudah ada pembayarannya, jadi tidak bisa dihapus'; end if;
  update kas_utang set dihapus_at = now() where id = p_id and dihapus_at is null;
end $$;

create or replace function public.kas_halaman()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare
  awal_catat constant date := '2026-12-10';   -- gaji dan bonus tim baru tercatat lengkap sejak siklus ini
  h date := public.hari_ini_wib(); m date := public._siklus_mulai(h); a date; batas date := h + 30;
  jadwal jsonb := '[]'; hutang jsonb; arus jsonb; masuk30 bigint; bi jsonb; c date; c2 date; n bigint; tgt bigint; tgt2 bigint; iklan bigint; beda jsonb; habis jsonb; tagih jsonb; gl record;
begin
  perform public._kas_pembina();
  a := (m + interval '1 month')::date - 1;
  bi := public._owner_biaya(m, a)::jsonb;

  -- 1. Honor pengajar per gelombang, cair sehari setelah gelombangnya berakhir
  with g as (select k.periode, k.gel, t.berakhir + 1 cair from (select distinct periode, upper(coalesce(gelombang, 'G1')) gel from kelas_murid) k
             cross join lateral public._periode_tanggal(k.periode, k.gel) t where t.mulai <= h and t.berakhir + 1 between h - 60 and batas),
  gp as (select distinct g.periode, g.gel, g.cair, lower(k.pengajar_email) em from g join kelas_murid k on k.periode = g.periode and upper(coalesce(k.gelombang, 'G1')) = g.gel
         union select g.periode, g.gel, g.cair, lower(r.pengajar_email) from g join koreksi_gaji r on r.periode = g.periode and upper(r.gelombang) = g.gel and r.status = 'disetujui'),
  x as (select gp.*, (public._mukafaah_periode(gp.em, gp.periode, gp.gel) ->> 'total')::bigint t from gp
        where not exists (select 1 from mukafaah_bayar b where b.status = 'lunas' and lower(b.pengajar_email) = gp.em and b.periode = gp.periode and upper(b.gelombang) = gp.gel)),
  y as (select periode, gel, cair, sum(t) t, count(*) filter (where t > 0) guru from x group by 1, 2, 3 having sum(t) > 0)
  select jadwal || coalesce(jsonb_agg(jsonb_build_object('jenis', 'honor', 'tanggal', cair, 'nama', 'Honor pengajar ' || periode || ' gelombang ' || right(gel, 1), 'ket', guru || ' pengajar', 'jumlah', t, 'wajib', true)), '[]')
    into jadwal from y;

  -- 2. Bonus rapat yang sudah disetujui: dibayar bersama honor berikutnya
  select jadwal || coalesce(jsonb_agg(jsonb_build_object('jenis', 'rapat', 'nama', 'Bonus rapat pengajar', 'ket', z.o || ' pengajar', 'jumlah', z.t, 'wajib', true,
      'tanggal', coalesce((select min(berakhir + 1) from jadwal_gelombang where berakhir + 1 >= h), a + 1))), '[]') into jadwal
    from (select count(*) o, sum(r.tarif)::bigint t from rapat_hadir d join rapat r on r.id = d.rapat_id where d.dibayar_tgl is null and r.status = 'disetujui' having sum(r.tarif) > 0) z;

  -- 3. Gaji dan bonus tim siklus lalu dan siklus ini yang belum ditandai lunas
  for c in select x::date from generate_series(greatest(awal_catat, (m - interval '1 month')::date)::timestamp, m::timestamp, interval '1 month') x loop
    c2 := (c + interval '1 month')::date;
    select jadwal || coalesce(jsonb_agg(jsonb_build_object('jenis', 'gaji', 'tanggal', q.tempo, 'nama', 'Gaji tim', 'ket', q.siapa, 'jumlah', q.t, 'wajib', true)), '[]') into jadwal from (
      select coalesce(b.dibayar_tgl, c2) tempo, string_agg(s.nama, ', ' order by s.nama) siapa, sum(g.jumlah)::bigint t
      from staf s join lateral (select r.jumlah from gaji_riwayat r where lower(r.email) = lower(s.email) and r.mulai <= c order by r.mulai desc limit 1) g on g.jumlah > 0
      left join gaji_staf_bayar b on lower(b.email) = lower(s.email) and b.bulan = to_char(c, 'YYYY-MM')
      -- staf yang sudah nonaktif tetap ditagihkan untuk siklus lalu yang masih ia jalani
      where (s.aktif or (c < m and exists (select 1 from absensi_sesi x where lower(x.email) = lower(s.email) and x.tanggal >= c and x.tanggal < c2)))
        and b.status is distinct from 'lunas' group by 1) q;
    n := public._bonus_dm_siklus(c, c2 - 1) - (select coalesce(sum(jumlah), 0) from bonus_dm_bayar where mulai = c)
       + (select coalesce(sum((b ->> 'jumlah')::bigint), 0) from staf s cross join lateral jsonb_array_elements(coalesce(public._bonus_baris(s.email), '[]'::jsonb)) b
          where s.peran = 'aftersales' and s.aktif and b ->> 'dibayar_tgl' is null and (b ->> 'mulai')::date = c);
    if n > 0 then jadwal := jadwal || jsonb_build_object('jenis', 'bonus', 'tanggal', c2, 'nama', 'Bonus tim', 'ket', case when c = m then 'hitungan sementara, bisa bertambah' else '' end, 'jumlah', n, 'wajib', true); end if;
  end loop;

  -- 4. Langganan: tanggal tagihan dari catatannya, atau sebulan setelah pembayaran terakhir yang dicatat; yang belum diketahui ditaruh paling akhir.
  --    Tagihan yang tanggalnya lewat dianggap terpotong otomatis.
  select jadwal || coalesce(jsonb_agg(jsonb_build_object('jenis', 'langganan', 'tanggal', w.tempo, 'nama', 'Langganan ' || w.nama, 'ket', case when w.d is null and w.bayar is null then 'tanggal tagihan belum tercatat' else '' end, 'jumlah', w.jumlah, 'wajib', true)), '[]')
    into jadwal from (
      select v.nama, v.jumlah, v.d, v.bayar, case when v.d is not null then (case when v.bayar >= v.t - 10 then v.t + interval '1 month' else v.t end)::date
          when v.bayar is not null then greatest(h, (v.bayar + interval '1 month')::date) else batas end tempo
      from (select y.*, (select max(tanggal) from kas_catat where rutin_id = y.id and dihapus_at is null) bayar,
              (make_date(extract(year from h)::int, extract(month from h)::int, y.d) + case when y.d < extract(day from h) then interval '1 month' else interval '0' end)::date t
            from (select r.id, r.nama, r.jumlah, case when r.catatan ~ 'tagihan tanggal \d' then least(28, greatest(1, substring(r.catatan from 'tagihan tanggal (\d{1,2})')::int)) end d from biaya_rutin r
                  where r.jumlah > 0 and r.mulai <= h and (r.selesai is null or r.selesai >= h)) y) v) w where w.tempo <= batas;

  -- 5. Iklan: rencana, bukan kewajiban. Sisa anggaran siklus ini + bagian siklus berikutnya dalam 30 hari
  iklan := (select jumlah from owner_biaya where bulan = m and kategori = 'marketing');
  tgt := (public._target_siklus(m) ->> 'biaya_iklan')::bigint; tgt2 := (public._target_siklus((m + interval '1 month')::date) ->> 'biaya_iklan')::bigint;
  if tgt - coalesce(iklan, 0) > 0 then jadwal := jadwal || jsonb_build_object('jenis', 'iklan', 'tanggal', a, 'nama', 'Iklan sampai akhir siklus', 'ket', 'sisa anggaran roadmap', 'jumlah', tgt - coalesce(iklan, 0), 'wajib', false); end if;
  if tgt2 > 0 and batas > a then jadwal := jadwal || jsonb_build_object('jenis', 'iklan', 'tanggal', batas, 'nama', 'Iklan siklus berikutnya', 'ket', (batas - a) || ' hari pertama, menurut roadmap',
      'jumlah', round(tgt2 * least(1, (batas - a)::numeric / ((a + 1 + interval '1 month')::date - a - 1)))::bigint, 'wajib', false); end if;

  -- 6. Utang yang dicatat Pembina
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'nama', u.nama, 'jumlah', u.jumlah, 'terbayar', u.bayar, 'sisa', u.jumlah - u.bayar, 'iklan', u.iklan,
      'riwayat', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'tanggal', k.tanggal, 'jumlah', k.jumlah) order by k.tanggal desc, k.id desc), '[]') from kas_catat k where k.utang_id = u.id and k.dihapus_at is null), 'jatuh_tempo', u.jatuh_tempo, 'catatan', u.catatan) order by u.jatuh_tempo nulls last, u.id), '[]') into hutang
    from (select k.*, (select coalesce(sum(jumlah), 0) from kas_catat where utang_id = k.id and dihapus_at is null)::bigint bayar from kas_utang k where k.dihapus_at is null) u;
  select jadwal || coalesce(jsonb_agg(jsonb_build_object('jenis', 'utang', 'tanggal', u ->> 'jatuh_tempo', 'nama', 'Utang: ' || (u ->> 'nama'), 'ket', '', 'jumlah', (u ->> 'sisa')::bigint, 'wajib', true)), '[]') into jadwal
    from jsonb_array_elements(hutang) u where (u ->> 'jatuh_tempo')::date <= batas and (u ->> 'sisa')::bigint > 0;

  -- 7. Uang masuk dan keluar siklus ini. Honor lama tanpa tanggal transfer dimasukkan ke tanggal cairnya.
  select jsonb_build_object('masuk_baru', coalesce(sum(nominal) filter (where jenis = 'baru'), 0), 'masuk_du', coalesce(sum(nominal) filter (where jenis <> 'baru'), 0), 'masuk_n', count(*)) into arus from public._transaksi(m, a);
  -- Biaya iklan siklus ini belum masuk dari Meta: pakai pembayaran iklan yang dicatat
  iklan := coalesce(iklan, (select sum(jumlah) from kas_catat where dihapus_at is null and jenis = 'keluar' and kategori = 'iklan' and tanggal between m and a), 0);
  arus := arus || jsonb_build_object(
    'masuk_lain', (select coalesce(sum(jumlah), 0) from kas_catat where dihapus_at is null and jenis = 'masuk' and tanggal between m and a)
                + (select coalesce(sum(jumlah), 0) from pengembalian_dana where status = 'diterima' and (diubah_at at time zone 'Asia/Jakarta')::date between m and a),
    'honor', (select coalesce(sum(b.jumlah), 0) from mukafaah_bayar b where b.status = 'lunas' and coalesce(b.dibayar_tgl, (select t.berakhir + 1 from public._periode_tanggal(b.periode, b.gelombang) t)) between m and a)
           + (select coalesce(sum(r.selisih), 0) from koreksi_gaji r where r.status = 'dibayar' and r.dibayar_tgl between m and a)
           + (select coalesce(sum(r.tarif), 0) from rapat_hadir d join rapat r on r.id = d.rapat_id where d.dibayar_tgl between m and a),
    'tim', (bi ->> 'tim_kas')::bigint, 'iklan', iklan, 'langganan', coalesce((bi #>> '{rutin,total}')::bigint, 0),
    'owner', (select coalesce(sum(jumlah), 0) from kas_ambil where dihapus_at is null and tanggal between m and a),
    'utang', (select coalesce(sum(jumlah), 0) from kas_catat where dihapus_at is null and jenis = 'keluar' and kategori = 'utang' and tanggal between m and a),
    'lain', (select coalesce(sum(jumlah), 0) from kas_catat where dihapus_at is null and jenis = 'keluar' and coalesce(kategori, 'lain') = 'lain' and tanggal between m and a));
  -- Laba berjalan: rumus yang sama dengan Beranda (honor dan gaji siklus ini dihitung walau belum ditransfer)
  --   angka manual Pembina didahulukan, dan kosong bila honornya belum ada.
  arus := arus || jsonb_build_object('laba', (arus ->> 'masuk_baru')::bigint + (arus ->> 'masuk_du')::bigint - coalesce((bi #>> '{manual,guru}')::bigint, nullif((bi ->> 'guru_sistem')::bigint, 0))
    - coalesce((bi #>> '{manual,tim}')::bigint, (bi ->> 'tim_sistem')::bigint, 0) - iklan - coalesce((bi #>> '{rutin,total}')::bigint, 0));
  select coalesce(sum(nominal), 0) into masuk30 from public._transaksi(h - 30, h - 1);

  -- 8. Selisih antara dua pencocokan saldo: uang yang bergerak tanpa catatan (14 hari terakhir)
  select coalesce(jsonb_agg(jsonb_build_object('rekening_id', p.rid, 'nama', p.nama, 'jumlah', p.saldo2 - p.saldo1 - p.catat, 'dari', p.t1, 'sampai', p.t2) order by p.t2, p.rid) filter (where p.saldo2 - p.saldo1 - p.catat <> 0), '[]') into beda from (
    select s1.rekening_id rid, k.nama, s1.saldo saldo1, s2.saldo saldo2, s1.tanggal t1, s2.tanggal t2,
      (select coalesce(sum(x.jumlah), 0) from public._kas_mutasi() x where x.rekening_id = s1.rekening_id and (x.tanggal > s1.tanggal or (x.tanggal = s1.tanggal and x.dicatat > s1.diubah_at))
         and (x.tanggal < s2.tanggal or (x.tanggal = s2.tanggal and x.dicatat <= s2.diubah_at))) catat
    from kas_saldo s1 join kas_rekening k on k.id = s1.rekening_id and k.aktif
    join lateral (select * from kas_saldo z where z.rekening_id = s1.rekening_id and z.tanggal > s1.tanggal order by z.tanggal limit 1) s2 on true
    where s2.tanggal >= h - 14) p;

  -- 9. Bahan saran: gelombang yang segera selesai dan belum daftar ulang, serta pendaftar 14 hari terakhir yang belum membayar
  select g.* into gl from (select j.periode, case j.kode when 'gelombang_1' then 'G1' else 'G2' end gel, j.berakhir from jadwal_gelombang j where j.berakhir between h and h + 14 order by j.berakhir limit 1) g;
  if gl.periode is not null then
    with lanjut as (select distinct lower(d.email) em from public._murid_periode('P' || (substring(gl.periode from '\d+')::int + 1)) l join pendaftaran d on d.id = l.id),
    mu as (select distinct lower(k.peserta_email) em from kelas_murid k where k.periode = gl.periode and upper(coalesce(k.gelombang, 'G1')) = gl.gel)
    select jsonb_build_object('periode', gl.periode, 'gelombang', right(gl.gel, 1), 'berakhir', gl.berakhir, 'murid', count(*), 'belum', count(*) filter (where not exists (select 1 from lanjut l where l.em = mu.em))) into habis from mu;
  end if;
  select jsonb_build_object('n', count(*), 'jumlah', coalesce(sum(total), 0)) into tagih from pendaftaran where dihapus_at is null and lunas_at is null and status = 'menunggu_bayar' and total > 0
    and (dibuat_at at time zone 'Asia/Jakarta')::date > h - 14;

  return jsonb_build_object('hari_ini', h, 'mulai', m, 'akhir', a, 'batas', batas, 'jadwal', jadwal, 'utang', hutang, 'arus', arus, 'masuk30', masuk30, 'selisih', beda, 'habis', habis, 'tagih', tagih,
    'rutin', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nama', nama, 'jumlah', jumlah) order by nama), '[]') from biaya_rutin where jumlah > 0 and mulai <= h and (selesai is null or selesai >= h)),
    'du_rata', (select round(avg(nominal)) from public._transaksi(h - 60, h) where jenis <> 'baru' and nominal > 0),
    'koreksi', (select jsonb_build_object('n', count(*), 'jumlah', coalesce(sum(coalesce(k.selisih_diminta, k.selisih)), 0)) from koreksi_gaji k where status = 'diajukan'));
end $$;

do $$ declare f text; begin
  foreach f in array array['kas_catat_simpan(date,text,bigint,integer,integer,text,text,bigint)', 'kas_utang_simpan(integer,text,bigint,date,text,boolean)', 'kas_utang_bayar(integer,bigint,date,integer)', 'kas_utang_hapus(integer)', 'kas_halaman()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated, service_role';
  end loop;
end $$;
