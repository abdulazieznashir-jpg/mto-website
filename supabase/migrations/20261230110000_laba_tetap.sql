-- Laba siklus yang tetap: honor pengajar dihitung dari data murid, gaji tim dan biaya rutin dihitung
-- sejak siklusnya mulai (bukan sejak ditransfer). Nominal gaji dan tagihan TIDAK ditulis di berkas ini.

-- 1. Riwayat gaji tetap: gaji baru tidak mengubah laba siklus yang sudah lewat.
create table if not exists public.gaji_riwayat (
  email text not null references public.staf(email) on update cascade on delete cascade,
  mulai date not null check (extract(day from mulai) = 10),
  jumlah integer check (jumlah >= 0),
  diubah_at timestamptz not null default now(),
  primary key (email, mulai)
);
alter table public.gaji_riwayat enable row level security;
revoke all on public.gaji_riwayat from anon, authenticated;

create or replace function public._siklus_mulai(p_tgl date) returns date language sql immutable set search_path to 'public' as $$
  select (date_trunc('month', p_tgl - 9) + interval '9 days')::date
$$;

create or replace function public.trg_gaji_riwayat() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op = 'UPDATE' and new.gaji_bulanan is not distinct from old.gaji_bulanan and new.aktif = old.aktif then return null; end if;
  if tg_op = 'INSERT' and new.gaji_bulanan is null then return null; end if;
  insert into gaji_riwayat (email, mulai, jumlah)
  values (new.email, public._siklus_mulai((now() at time zone 'Asia/Jakarta')::date), case when new.aktif then new.gaji_bulanan end)
  on conflict (email, mulai) do update set jumlah = excluded.jumlah, diubah_at = now();
  return null;
end $$;
drop trigger if exists gaji_riwayat on public.staf;
create trigger gaji_riwayat after insert or update of gaji_bulanan, aktif on public.staf for each row execute function public.trg_gaji_riwayat();

-- 2. Biaya operasional rutin (langganan bulanan). jumlah null = nominal belum diisi Owner.
create table if not exists public.biaya_rutin (
  id bigint generated always as identity primary key,
  nama text not null check (char_length(btrim(nama)) between 2 and 60),
  jumlah bigint check (jumlah between 0 and 1000000000),
  mulai date not null check (extract(day from mulai) = 10),
  selesai date check (selesai >= mulai),
  catatan text,
  diubah_at timestamptz not null default now()
);
alter table public.biaya_rutin enable row level security;
revoke all on public.biaya_rutin from anon, authenticated;

-- Nominal baru berlaku mulai siklus yang dibuka; siklus sebelumnya tetap memakai nominal lama.
create or replace function public.owner_rutin_atur(p_id bigint, p_mulai date, p_jumlah bigint, p_nama text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare b biaya_rutin;
begin
  perform public.admin_ringkasan_lengkap();
  if p_mulai is null or extract(day from p_mulai) <> 10 then raise exception 'Siklus harus dimulai tanggal 10'; end if;
  if p_jumlah is null or p_jumlah < 0 or p_jumlah > 1000000000 then raise exception 'Jumlah biaya belum valid'; end if;
  if p_id is null then
    if char_length(btrim(coalesce(p_nama, ''))) not between 2 and 60 then raise exception 'Isi nama biaya (2 sampai 60 huruf)'; end if;
    insert into biaya_rutin (nama, jumlah, mulai) values (btrim(p_nama), p_jumlah, p_mulai);
    return;
  end if;
  select * into b from biaya_rutin where id = p_id and mulai <= p_mulai and (selesai is null or selesai >= p_mulai) for update;
  if not found then raise exception 'Biaya tidak ditemukan pada siklus ini'; end if;
  if b.jumlah is null or b.mulai = p_mulai then
    update biaya_rutin set jumlah = p_jumlah, diubah_at = now() where id = p_id;
  else
    update biaya_rutin set selesai = p_mulai - 1, diubah_at = now() where id = p_id;
    insert into biaya_rutin (nama, jumlah, mulai, selesai, catatan) values (b.nama, p_jumlah, p_mulai, b.selesai, b.catatan);
  end if;
end $$;
revoke all on function public.owner_rutin_atur(bigint, date, bigint, text) from public, anon;
grant execute on function public.owner_rutin_atur(bigint, date, bigint, text) to authenticated;

-- 3. Honor satu siklus: yang sudah lunas memakai jumlah transfer (plus koreksi yang dibayar), sisanya dihitung dari murid.
create or replace function public._honor_siklus(p_mulai date, p_akhir date, out total bigint, out belum bigint, out guru_n int)
language sql stable security definer set search_path to 'public' as $$
  with per as (select periode from jadwal_gelombang where kode = 'gelombang_1' and mulai between p_mulai and p_akhir),
  gp as (
    select distinct lower(k.pengajar_email) g, k.periode, upper(coalesce(k.gelombang, 'G1')) gel from kelas_murid k where k.periode in (select periode from per)
    union
    select lower(b.pengajar_email), b.periode, upper(b.gelombang) from mukafaah_bayar b where b.status = 'lunas' and b.periode in (select periode from per)
  ),
  x as (
    select gp.g, b.jumlah is not null lunas,
      coalesce(b.jumlah + (select coalesce(sum(r.selisih), 0) from koreksi_gaji r where r.status = 'dibayar' and lower(r.pengajar_email) = gp.g
                             and r.periode = gp.periode and upper(r.gelombang) = gp.gel),
               (public._mukafaah_periode(gp.g, gp.periode, gp.gel) ->> 'total')::bigint) n
    from gp left join mukafaah_bayar b on b.status = 'lunas' and lower(b.pengajar_email) = gp.g and b.periode = gp.periode and upper(b.gelombang) = gp.gel
  )
  select coalesce(sum(n), 0)::bigint, coalesce(sum(n) filter (where not lunas), 0)::bigint, count(distinct g)::int from x
$$;

-- 4. Blok biaya untuk Beranda dan Tren.
create or replace function public._owner_biaya(p_mulai date, p_akhir date) returns json
language plpgsql stable security definer set search_path to 'public' as $$
declare h_total bigint := 0; h_belum bigint := 0; h_n int := 0; penuh boolean := extract(day from p_mulai) = 10 and p_akhir = (p_mulai + interval '1 month')::date - 1; gaji bigint; bonus bigint;
begin
  if penuh then
    select total, belum, guru_n into h_total, h_belum, h_n from public._honor_siklus(p_mulai, p_akhir);
    select sum(r.jumlah) into gaji from (select distinct on (email) jumlah from gaji_riwayat where mulai <= p_mulai order by email, mulai desc) r;
    select coalesce(sum((b ->> 'jumlah')::bigint), 0) into bonus
      from staf s cross join lateral jsonb_array_elements(coalesce(public._bonus_baris(s.email)::jsonb, '[]'::jsonb)) b
      where s.peran = 'aftersales' and (s.aktif or b ->> 'dibayar_tgl' is not null) and (b ->> 'mulai')::date = p_mulai;
  end if;
  return json_build_object(
    'guru_sistem', h_total,
    'guru_belum', h_belum,
    'guru_sistem_n', h_n,
    'guru_kas', (select coalesce(sum(jumlah), 0) from mukafaah_bayar where status = 'lunas' and dibayar_tgl between p_mulai and p_akhir)
        + (select coalesce(sum(selisih), 0) from koreksi_gaji where status = 'dibayar' and dibayar_tgl between p_mulai and p_akhir),
    'tim_sistem', case when gaji is null then 0 else gaji + coalesce(bonus, 0) end,
    'tim_bonus', coalesce(bonus, 0),
    'tim_kas', (select coalesce(sum(jumlah), 0) from gaji_staf_bayar where status = 'lunas' and dibayar_tgl between p_mulai and p_akhir)
        + (select coalesce(sum(jumlah), 0) from bonus_staf_bayar where dibayar_tgl between p_mulai and p_akhir),
    'rutin', case when penuh then (select json_build_object('total', sum(jumlah),
          'item', coalesce(json_agg(json_build_object('id', id, 'nama', nama, 'jumlah', jumlah) order by jumlah desc nulls first, nama), '[]'::json))
        from biaya_rutin where mulai <= p_mulai and (selesai is null or selesai >= p_mulai)) end,
    'paket', (select json_build_object(
        'periode', string_agg(distinct k.periode, ', '), 'periode_n', count(distinct k.periode),
        'silver', count(distinct (k.periode, k.peserta_email)) filter (where k.kelas = 'silver'),
        'gold', count(distinct (k.periode, k.peserta_email)) filter (where k.kelas = 'gold'),
        'platinum', count(distinct (k.periode, k.peserta_email)) filter (where k.kelas = 'platinum'))
      from kelas_murid k where k.periode in (select j.periode from jadwal_gelombang j where j.kode = 'gelombang_1' and j.mulai between p_mulai and p_akhir)),
    'manual', (select coalesce(json_object_agg(b.kategori, b.jumlah), '{}'::json) from owner_biaya b where b.bulan = p_mulai));
end $$;

revoke all on function public._siklus_mulai(date), public.trg_gaji_riwayat(), public._honor_siklus(date, date), public._owner_biaya(date, date) from public, anon, authenticated;

-- owner_periode memakai blok di atas; bagian lain fungsi itu tidak berubah.
do $$
declare d text := pg_get_functiondef('public.owner_periode(date,date,date,date)'::regprocedure); a int; z int; ekor text := 'from owner_biaya b where b.bulan = p_mulai)';
begin
  if position('_owner_biaya(p_mulai, p_akhir)' in d) > 0 then return; end if;
  a := position('''biaya'', json_build_object(' in d); z := position(ekor in d);
  if a = 0 or z < a then raise exception 'Bagian biaya owner_periode tidak dikenali'; end if;
  d := left(d, a - 1) || '''biaya'', public._owner_biaya(p_mulai, p_akhir)' || regexp_replace(substr(d, z + length(ekor)), '^\s*\)', '');
  execute d;
end $$;

-- 5. Daftar ulang yang lunas langsung masuk kelas gurunya, sehingga honornya langsung terhitung.
--    Berlaku mulai P78. Kegagalan di sini tidak boleh menggagalkan konfirmasi pembayaran.
create or replace function public.trg_kelas_dari_lunas() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare per text := substring(new.periode_label from '^P\d+'); g text; n int; kls text := lower(btrim(new.kelas));
  gel text := case new.gelombang when 'gelombang_1' then 'G1' when 'gelombang_2' then 'G2' end; tanda constant text := 'Otomatis: pendaftaran lunas';
begin
  if new.dihapus_at is not null or new.lunas_at is null or new.status <> 'diterima' or coalesce(new.email, '') = '' or per is null or gel is null
     or substring(per from 2)::int < 78 or kls is null or kls not in ('silver', 'gold', 'platinum') then return null; end if;
  select count(*), min(lower(email)) into n, g from pengajar where lower(btrim(nama)) = lower(btrim(new.pengampu_nama));
  if n <> 1 then return null; end if;
  update kelas_murid set pengajar_email = g, kelas = kls, gelombang = gel where lower(peserta_email) = lower(new.email) and periode = per and sumber = tanda;
  if found then return null; end if;
  insert into kelas_murid (pengajar_email, peserta_email, periode, gelombang, kelas, status, sumber)
  select g, lower(new.email), per, gel, kls, 'aktif', tanda
  where not exists (select 1 from kelas_murid k where lower(k.peserta_email) = lower(new.email) and k.periode = per)
  on conflict do nothing;
  return null;
exception when others then
  raise warning 'Kelas otomatis gagal untuk pendaftaran %: %', new.id, sqlerrm; return null;
end $$;
revoke all on function public.trg_kelas_dari_lunas() from public, anon, authenticated;
drop trigger if exists kelas_dari_lunas on public.pendaftaran;
create trigger kelas_dari_lunas after insert or update of lunas_at, status, pengampu_nama, gelombang, periode_label, kelas, dihapus_at on public.pendaftaran
  for each row execute function public.trg_kelas_dari_lunas();

-- Honor dihitung per murid; indeks ini mempercepat pencarian lewat email.
create index if not exists kelas_murid_peserta_lower on public.kelas_murid (lower(peserta_email));
create index if not exists kelas_murid_pengajar_lower on public.kelas_murid (lower(pengajar_email), periode);
create index if not exists pendaftaran_email_lower on public.pendaftaran (lower(email));
