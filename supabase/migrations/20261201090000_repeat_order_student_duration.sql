drop index if exists public.pendaftaran_admin_unik;
create unique index pendaftaran_admin_unik
  on public.pendaftaran (wa, lower(nama))
  where sumber='admin' and daftar_ulang_dari is null;

create or replace function public.admin_daftar_murid_baru()
returns table(
  id bigint,email text,nama text,wa text,jenis_kelamin text,kelas text,durasi integer,status text,
  pengampu_nama text,gelombang text,periode_label text,jeda_sejak date,tanggal_halaqah date,link_grup text,sumber text
)
language plpgsql
security definer
set search_path = public
as $function$
begin
  if lower(coalesce(auth.jwt()->>'email','')) not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar murid';
  end if;
  return query
  with recursive keluarga(akar,id) as (
    select p.id,p.id
    from public.pendaftaran p
    where p.daftar_ulang_dari is null and p.status='diterima'
      and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)
    union all
    select f.akar,c.id
    from keluarga f
    join public.pendaftaran c on c.daftar_ulang_dari=f.id and c.status='diterima'
    where not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=c.id::text)
  ),
  total as (
    select f.akar,coalesce(sum(greatest(coalesce(p.durasi,0),0)),0)::integer as bulan
    from keluarga f join public.pendaftaran p on p.id=f.id
    group by f.akar
  ),
  terbaru as (
    select distinct on (f.akar) f.akar,p.*
    from keluarga f join public.pendaftaran p on p.id=f.id
    order by f.akar,p.diterima_at desc nulls last,p.dibuat_at desc,p.id desc
  )
  select p.id,p.email,p.nama,p.wa,p.jenis_kelamin,p.kelas,coalesce(t.bulan,p.durasi),p.status,
    p.pengampu_nama,p.gelombang,p.periode_label,p.jeda_sejak,p.tanggal_halaqah,p.link_grup,p.sumber
  from terbaru p join total t on t.akar=p.akar
  order by p.nama;
end
$function$;

create or replace function public.admin_statistik_daftar_ulang(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt()->>'email',''));
  v_root bigint;
  v_count integer := 0;
  v_months integer := 0;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka riwayat daftar ulang';
  end if;
  with recursive leluhur(id,parent_id) as (
    select p.id,p.daftar_ulang_dari from public.pendaftaran p where p.id=p_id
    union all
    select p.id,p.daftar_ulang_dari from public.pendaftaran p join leluhur l on p.id=l.parent_id
  )
  select id into v_root from leluhur where parent_id is null limit 1;
  if v_root is null then raise exception 'Riwayat peserta tidak ditemukan'; end if;

  with recursive keluarga(id,parent_id,durasi,status) as (
    select p.id,p.daftar_ulang_dari,p.durasi,p.status from public.pendaftaran p where p.id=v_root
      and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)
    union all
    select c.id,c.daftar_ulang_dari,c.durasi,c.status from public.pendaftaran c
      join keluarga f on c.daftar_ulang_dari=f.id
    where not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=c.id::text)
  )
  select count(*) filter(where parent_id is not null and status='diterima')::integer,
         coalesce(sum(greatest(coalesce(durasi,0),0)) filter(where status='diterima'),0)::integer
    into v_count,v_months from keluarga;

  return json_build_object('jumlah_daftar_ulang',v_count,'total_durasi_bulan',v_months);
end
$function$;

revoke all on function public.admin_statistik_daftar_ulang(bigint) from public,anon,authenticated;
grant execute on function public.admin_statistik_daftar_ulang(bigint) to authenticated;
revoke all on function public.admin_daftar_murid_baru() from public,anon,authenticated;
grant execute on function public.admin_daftar_murid_baru() to authenticated;
