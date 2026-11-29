-- Gelombang per pengajar. Jalankan sekali di Supabase → SQL Editor.
--  * pengajar.gelombang kosong (array kosong) = belum diisi → dianggap bisa mengajar di gelombang mana pun,
--    agar pengajar yang belum ditandai tidak hilang dari saran.
--  * Peserta dengan gelombang terisi hanya dicocokkan dengan pengajar yang gelombangnya memuat gelombang itu,
--    atau yang belum diisi.

alter table public.pengajar add column if not exists gelombang text[] not null default '{}';
alter table public.pengajar drop constraint if exists pengajar_gelombang_cek;
alter table public.pengajar add constraint pengajar_gelombang_cek
  check (gelombang <@ array['gelombang_1','gelombang_2']::text[]);

-- Daftar pengajar: tambah kolom gelombang (tanda tangan berubah, jadi drop dulu).
drop function if exists public.admin_daftar_pengajar();
create function public.admin_daftar_pengajar()
returns table(email text, nama text, aktif boolean, jumlah_murid bigint, jenis_kelamin text, gelombang text[])
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar pengajar';
  end if;
  return query
  select g.email, g.nama, g.aktif,
         (select count(distinct t.peserta_email) from penugasan t where t.pengajar_email = g.email) as jumlah_murid,
         g.jenis_kelamin, g.gelombang
  from pengajar g
  order by g.nama;
end;
$$;
revoke all on function public.admin_daftar_pengajar() from public, anon;
grant execute on function public.admin_daftar_pengajar() to authenticated;

-- Admin mengatur gelombang pengajar. Array kosong = belum diisi.
create or replace function public.admin_set_gelombang_pengajar(p_email text, p_gelombang text[])
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh mengubah gelombang pengajar';
  end if;
  update public.pengajar set gelombang = coalesce(p_gelombang, '{}')
   where lower(email) = lower(p_email);
  if not found then raise exception 'Pengajar tidak ditemukan'; end if;
end;
$$;
revoke all on function public.admin_set_gelombang_pengajar(text, text[]) from public, anon;
grant execute on function public.admin_set_gelombang_pengajar(text, text[]) to authenticated;

-- Saran pengajar: sekarang memperhatikan gelombang peserta dan menerima kode jenis kelamin L/P (yang tersimpan di pendaftaran).
create or replace function public.ustadz_cocok(p_pendaftaran bigint)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare e text := lower(coalesce(auth.jwt() ->> 'email', '')); pd record; hr int[]; s int; m int;
begin
  if e not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then raise exception 'Akses khusus admin'; end if;
  select * into pd from public.pendaftaran where id = p_pendaftaran;
  if not found or pd.jam_diminta is null or pd.hari_diminta not in ('weekday','weekend') then return json_build_array(); end if;
  hr := public.hari_paket(pd.hari_diminta);
  s := public.menit_dari(pd.jam_diminta);
  m := public.menit_sesi(pd.kelas);
  return (select coalesce(json_agg(x order by x.nama), '[]'::json) from (
    select p.email, p.nama from public.pengajar p
    where p.aktif
      and p.jenis_kelamin = (case when pd.jenis_kelamin in ('laki-laki','L') then 'L' when pd.jenis_kelamin in ('perempuan','P') then 'P' end)
      and (cardinality(p.gelombang) = 0 or pd.gelombang is null or pd.gelombang = any(p.gelombang))
      and (select count(*) from public.jadwal_kosong j
           where lower(j.pengajar_email) = lower(p.email) and j.hari = any(hr)
             and public.menit_dari(j.jam) >= s and public.menit_dari(j.jam) < s + m) = (m / 10) * cardinality(hr)
      and not exists (select 1 from public.penugasan t
           where lower(t.pengajar_email) = lower(p.email) and t.hari = any(hr)
             and public.menit_dari(t.jam) < s + m and public.menit_dari(t.jam) + t.menit > s)
  ) x);
end $function$;

create or replace function public.ustadz_terdekat(p_pendaftaran bigint)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare e text := lower(coalesce(auth.jwt() ->> 'email', '')); pd record; hr int[]; s int; m int;
begin
  if e not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then raise exception 'Akses khusus admin'; end if;
  select * into pd from public.pendaftaran where id = p_pendaftaran;
  if not found or pd.jam_diminta is null or pd.hari_diminta not in ('weekday','weekend') then return json_build_array(); end if;
  hr := public.hari_paket(pd.hari_diminta);
  s := public.menit_dari(pd.jam_diminta);
  m := public.menit_sesi(pd.kelas);
  return (select coalesce(json_agg(x order by x.selisih_abs, x.nama), '[]'::json) from (
    select distinct on (c.email) c.email, c.nama, c.jam, c.selisih, c.selisih_abs from (
      select p.email, p.nama, to_char(j.jam, 'HH24:MI') as jam, (public.menit_dari(j.jam) - s) as selisih,
             abs(public.menit_dari(j.jam) - s) as selisih_abs
      from public.pengajar p
      join public.jadwal_kosong j on lower(j.pengajar_email) = lower(p.email) and j.hari = any(hr)
      where p.aktif
        and p.jenis_kelamin = (case when pd.jenis_kelamin in ('laki-laki','L') then 'L' when pd.jenis_kelamin in ('perempuan','P') then 'P' end)
        and (cardinality(p.gelombang) = 0 or pd.gelombang is null or pd.gelombang = any(p.gelombang))
        and public.slot_bebas(p.email, hr, public.menit_dari(j.jam), m)
    ) c
    order by c.email, c.selisih_abs
  ) x);
end $function$;

-- Status aktif pengajar (non-aktif disembunyikan dari daftar dan saran, datanya tetap ada).
-- Pengajar tanpa gelombang yang tidak aktif di daftar Owner dinonaktifkan:
-- pending+akh-028, pending+ikh-003, pending+ikh-008, pending+ikh-009, pending+ikh-004,
-- pending+akh-029, pending+akh-019, pending+akh-027.
create or replace function public.admin_set_aktif_pengajar(p_email text, p_aktif boolean)
returns void language plpgsql security definer set search_path to 'public'
as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh mengubah status pengajar';
  end if;
  update public.pengajar set aktif = p_aktif where lower(email) = lower(p_email);
  if not found then raise exception 'Pengajar tidak ditemukan'; end if;
end;
$$;
revoke all on function public.admin_set_aktif_pengajar(text, boolean) from public, anon;
grant execute on function public.admin_set_aktif_pengajar(text, boolean) to authenticated;
