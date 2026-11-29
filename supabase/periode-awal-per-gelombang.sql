-- Periode awal peserta dihitung dari gelombangnya sendiri (bukan dari semua gelombang).
-- Contoh: peserta gelombang 1 yang mulai 12 Des 2026 masuk P78, bukan P77 (gelombang 2 P77 berakhir 25 Des).
-- Jalankan sekali di Supabase → SQL Editor. Menggantikan admin_murid_periode.
drop function if exists public.admin_murid_periode(text);
create function public.admin_murid_periode(p_periode text)
returns table(id bigint, nama text, kelas text, durasi integer, periode_awal text, periode_akhir text,
              awal_n integer, akhir_n integer, guru text, hari smallint[], jam text, menit integer,
              mulai_paket date, sisa_hari integer, gelombang text)
language plpgsql security definer set search_path to 'public'
as $function$
declare x int;
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar murid per periode';
  end if;
  x := substring(p_periode from 'P(\d+)')::int;
  if x is null then return; end if;
  return query
  with per as (
    select substring(j.periode from 'P(\d+)')::int as n, j.periode,
           min(j.mulai) as mulai, max(j.berakhir) as berakhir
    from public.jadwal_gelombang j
    group by j.periode
  ),
  per_gel as (
    select j.kode, substring(j.periode from 'P(\d+)')::int as n, j.mulai, j.berakhir
    from public.jadwal_gelombang j
  ),
  m0 as (
    select d.id, d.nama, lower(d.kelas) as kelas, d.durasi, d.email, d.pengampu_nama, d.periode_label, d.gelombang,
           coalesce(d.tanggal_halaqah::timestamptz, d.masuk_grup_at, d.lunas_at)::date as mulai_paket
    from public.pendaftaran d
    where d.status = 'diterima'
      and (d.tanggal_halaqah is not null or d.masuk_grup_at is not null)
  ),
  m1 as (
    select m0.*,
           coalesce(
             nullif(substring(m0.periode_label from 'P(\d+)'), '')::int,
             (select min(g.n) from per_gel g where g.kode = m0.gelombang and g.berakhir >= m0.mulai_paket),
             (select min(p.n) from per p where p.berakhir >= m0.mulai_paket)
           ) as awal_n,
           (select array_agg(distinct t.hari) from public.penugasan t where lower(t.peserta_email) = lower(m0.email)) as hari,
           (select to_char(min(t.jam), 'HH24:MI') from public.penugasan t where lower(t.peserta_email) = lower(m0.email)) as jam,
           (select max(t.menit) from public.penugasan t where lower(t.peserta_email) = lower(m0.email)) as menit,
           (select g.nama from public.penugasan t join public.pengajar g on lower(g.email) = lower(t.pengajar_email)
             where lower(t.peserta_email) = lower(m0.email) limit 1) as guru_penugasan
    from m0
  ),
  m2 as (
    select m1.*,
           m1.awal_n + coalesce(m1.durasi, 1) - 1 as akhir_n,
           coalesce(nullif(trim(m1.pengampu_nama), ''), m1.guru_penugasan) as guru_nama
    from m1
  )
  select m2.id, m2.nama, m2.kelas, m2.durasi,
         'P' || m2.awal_n, 'P' || m2.akhir_n, m2.awal_n, m2.akhir_n,
         m2.guru_nama, m2.hari, m2.jam, m2.menit,
         m2.mulai_paket,
         ((m2.mulai_paket + (m2.durasi || ' months')::interval)::date - current_date)::int,
         m2.gelombang
  from m2
  where m2.awal_n <= x and m2.akhir_n >= x
    and m2.guru_nama is not null
    and exists (select 1 from public.penugasan t where lower(t.peserta_email) = lower(m2.email))
  order by m2.guru_nama, m2.nama;
end;
$function$;
revoke all on function public.admin_murid_periode(text) from public, anon;
grant execute on function public.admin_murid_periode(text) to authenticated;
