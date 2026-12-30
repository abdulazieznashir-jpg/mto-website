-- ustadz_terdekat: hasil sama, tetapi dihitung sekali jalan (6 detik -> 0,03 detik).
-- Versi lama memanggil slot_bebas() untuk setiap slot kosong dan memacetkan database pada 30 Des 2026.
create or replace function public.ustadz_terdekat(p_pendaftaran bigint) returns json language plpgsql security definer set search_path to 'public' as $function$
declare e text := lower(coalesce(auth.jwt() ->> 'email', '')); pd record; hr int[]; s int; m int;
begin
  if e not in ('abdulaziez.nashir@gmail.com','muhidris632@gmail.com', 'mahkota.to15@gmail.com') then raise exception 'Akses khusus admin'; end if;
  select * into pd from public.pendaftaran where id = p_pendaftaran;
  if not found or pd.jam_diminta is null or pd.hari_diminta not in ('weekday','weekend') then return json_build_array(); end if;
  hr := public.hari_paket(pd.hari_diminta);
  s := public.menit_dari(pd.jam_diminta);
  m := public.menit_sesi(pd.kelas);
  return (
    with g as materialized (
      select p.email, p.nama, lower(p.email) as kunci from public.pengajar p
      where p.aktif
        and p.jenis_kelamin = (case when pd.jenis_kelamin in ('laki-laki','L') then 'L' when pd.jenis_kelamin in ('perempuan','P') then 'P' end)
        and (cardinality(p.gelombang) = 0 or pd.gelombang is null or pd.gelombang = any(p.gelombang))
    ),
    kosong as (
      select lower(j.pengajar_email) as kunci, public.menit_dari(j.jam) as mnt, count(*) as n
      from public.jadwal_kosong j where j.hari = any(hr) group by 1, 2
    ),
    jumlah as (
      select k.kunci, k.mnt, sum(k.n) over (partition by k.kunci order by k.mnt range between current row and (m - 1) following) as n from kosong k
    ),
    sibuk as materialized (
      select lower(t.pengajar_email) as kunci, public.menit_dari(t.jam) as mulai, public.menit_dari(t.jam) + t.menit as selesai
      from public.penugasan t where t.hari = any(hr)
    ),
    calon as (
      select distinct on (g.email) g.email, g.nama, to_char(make_time(u.mnt / 60, u.mnt % 60, 0), 'HH24:MI') as jam,
             u.mnt - s as selisih, abs(u.mnt - s) as selisih_abs
      from g join jumlah u on u.kunci = g.kunci and u.n = (m / 10) * cardinality(hr)
      where not exists (select 1 from sibuk b where b.kunci = g.kunci and b.mulai < u.mnt + m and b.selesai > u.mnt)
      order by g.email, abs(u.mnt - s), u.mnt
    )
    select coalesce(json_agg(c order by c.selisih_abs, c.nama), '[]'::json) from calon c);
end $function$;
