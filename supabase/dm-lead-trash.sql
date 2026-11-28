create table if not exists public.dm_lead_sampah (
  sumber text not null check (sumber in ('pendaftaran', 'kontak', 'sheet')),
  source_id text not null,
  dealmaker_email text,
  snapshot jsonb not null,
  dihapus_oleh text not null,
  dihapus_at timestamptz not null default now(),
  primary key (sumber, source_id)
);

alter table public.dm_lead_sampah enable row level security;
revoke all on table public.dm_lead_sampah from public, anon, authenticated;
comment on table public.dm_lead_sampah is 'Penanda soft-delete lead Deal Maker. Data sumber tetap dipertahankan agar dapat dipulihkan dan tidak mengubah data After Sales.';

CREATE OR REPLACE FUNCTION public.dm_daftar_lead(p_filter text DEFAULT 'semua'::text, p_email text DEFAULT NULL::text)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare hasil json; me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.dm_izin(me) then
    raise exception 'Akses khusus Deal Maker dan Owner';
  end if;
  with pend as (
    select p.id::text as id, p.nama, p.wa, p.kelas, p.status, p.dibuat_at, p.dealmaker_email,
      coalesce(array(select f.tahap from follow_up f where f.pendaftaran_id = p.id order by f.tahap), '{}'::int[]) as tahap_sudah,
      null::text as tahap_fu, 'pendaftaran'::text as sumber,
      p.bukti_at, p.total, null::bigint as nominal
    from pendaftaran p
    where p.email not like 'uji-e2e@%'
  ), kontak as (
    select k.id::text as id, k.nama, k.wa, k.kelas, 'belum_closing'::text as status, k.dibuat_at, k.dealmaker_email,
      '{}'::int[] as tahap_sudah, null::text as tahap_fu, 'kontak'::text as sumber,
      null::timestamptz as bukti_at, null::bigint as total, null::bigint as nominal
    from kontak_masuk k
  ), sheet as (
    select d.sheet_id as id, d.nama, d.hp as wa, d.kelas,
      case when d.status_closing = 'Closing' then 'diterima'
           when d.status_terakhir = 'Menunggu Pembayaran' then 'menunggu_bayar'
           else 'belum_closing' end as status,
      coalesce(d.tanggal_masuk::timestamptz, d.dibuat_at) as dibuat_at,
      d.pic_email as dealmaker_email,
      case when d.tahap_fu ~ '^FU[0-9]$' then array(select generate_series(1, substr(d.tahap_fu, 3)::int - 1)) else '{}'::int[] end as tahap_sudah,
      d.tahap_fu, 'sheet'::text as sumber,
      null::timestamptz as bukti_at, null::bigint as total, d.nominal::bigint as nominal
    from deal_maker_lead d
    where not exists (
      select 1 from pendaftaran p2
      where p2.email not like 'uji-e2e@%'
        and lower(coalesce(p2.dealmaker_email,'')) = lower(d.pic_email)
        and length(regexp_replace(coalesce(d.hp,''), '\D', '', 'g')) >= 9
        and right(regexp_replace(p2.wa, '\D', '', 'g'), 9) = right(regexp_replace(d.hp, '\D', '', 'g'), 9)
    )
  ), lead as (
    select x.*,
      coalesce((select max(t) from unnest(x.tahap_sudah) t), 0) as fu_terakhir,
      case when x.status = 'diterima' then 'closing'
           when cardinality(x.tahap_sudah) = 0 then 'belum'
           else 'sudah' end as badge
    from (select * from pend union all select * from kontak union all select * from sheet) x
    where (
      (me = 'abdulaziez.nashir@gmail.com' and (p_email is null or lower(x.dealmaker_email) = lower(p_email)))
      or (me <> 'abdulaziez.nashir@gmail.com' and lower(x.dealmaker_email) = me)
    )
    and not exists (
      select 1 from public.dm_lead_sampah s
      where s.sumber = x.sumber and s.source_id = x.id
    )
  ), dipilih as (
    select * from lead where
      case p_filter
        when 'belum' then cardinality(tahap_sudah) = 0
        when '1' then 1 = any(tahap_sudah)
        when '2' then 2 = any(tahap_sudah)
        when '3' then 3 = any(tahap_sudah)
        when '4' then 4 = any(tahap_sudah)
        when '5' then 5 = any(tahap_sudah)
        when 'closing' then status = 'diterima'
        when 'belum_closing' then status <> 'diterima'
        else true end
  )
  select json_build_object(
    'jumlah', (select count(*) from dipilih),
    'hitung', json_build_object(
      'semua', (select count(*) from lead),
      'belum', (select count(*) from lead where cardinality(tahap_sudah) = 0),
      'fu1', (select count(*) from lead where 1 = any(tahap_sudah)),
      'fu2', (select count(*) from lead where 2 = any(tahap_sudah)),
      'fu3', (select count(*) from lead where 3 = any(tahap_sudah)),
      'fu4', (select count(*) from lead where 4 = any(tahap_sudah)),
      'fu5', (select count(*) from lead where 5 = any(tahap_sudah)),
      'closing', (select count(*) from lead where status = 'diterima'),
      'belum_closing', (select count(*) from lead where status <> 'diterima')),
    'daftar', coalesce((select json_agg(json_build_object(
        'id', id, 'nama', nama, 'wa', wa, 'kelas', kelas, 'harga', coalesce(nominal, dm_harga_kelas(kelas)),
        'status', status, 'badge', badge, 'fu_terakhir', fu_terakhir, 'tahap_fu', tahap_fu,
        'dibuat_at', dibuat_at, 'dealmaker_email', dealmaker_email,
        'tahap_sudah', tahap_sudah, 'sumber', sumber,
        'bukti_at', bukti_at, 'total', total) order by dibuat_at desc)
      from (select * from dipilih order by dibuat_at desc limit 500) d), '[]'::json))
  into hasil;
  return hasil;
end $function$

;

create or replace function public.dm_pindahkan_ke_sampah(p_sumber text, p_id text)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  pic text;
  snap jsonb;
  inserted_count integer;
begin
  if auth.uid() is null or not public.dm_izin(me) then
    raise exception 'Akses khusus Deal Maker dan Owner';
  end if;
  if p_sumber = 'pendaftaran' then
    select lower(coalesce(p.dealmaker_email, '')), to_jsonb(p)
      into pic, snap from public.pendaftaran p where p.id::text = p_id;
  elsif p_sumber = 'kontak' then
    select lower(coalesce(k.dealmaker_email, '')), to_jsonb(k)
      into pic, snap from public.kontak_masuk k where k.id::text = p_id;
  elsif p_sumber = 'sheet' then
    select lower(coalesce(d.pic_email, '')), to_jsonb(d)
      into pic, snap from public.deal_maker_lead d where d.sheet_id = p_id;
  else
    raise exception 'Sumber lead tidak dikenal';
  end if;
  if snap is null then raise exception 'Lead tidak ditemukan'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and pic <> me then
    raise exception 'Lead ini bukan tanggung jawab Anda';
  end if;

  insert into public.dm_lead_sampah (sumber, source_id, dealmaker_email, snapshot, dihapus_oleh)
  values (p_sumber, p_id, pic, snap, me)
  on conflict (sumber, source_id) do nothing;
  get diagnostics inserted_count = row_count;
  return json_build_object('berhasil', inserted_count = 1, 'sudah_ada', inserted_count = 0);
end
$function$;

create or replace function public.dm_daftar_sampah(
  p_email text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  batas integer := greatest(1, least(coalesce(p_limit, 50), 100));
  mulai integer := greatest(0, coalesce(p_offset, 0));
  hasil json;
begin
  if auth.uid() is null or not public.dm_izin(me) then
    raise exception 'Akses khusus Deal Maker dan Owner';
  end if;
  select json_build_object(
    'jumlah', (select count(*) from public.dm_lead_sampah s
      where (me = 'abdulaziez.nashir@gmail.com' and (p_email is null or lower(s.dealmaker_email) = lower(p_email)))
         or (me <> 'abdulaziez.nashir@gmail.com' and lower(s.dealmaker_email) = me)),
    'daftar', coalesce((
      select json_agg(json_build_object(
        'id', d.source_id, 'sumber', d.sumber,
        'dealmaker_email', d.dealmaker_email, 'dihapus_oleh', d.dihapus_oleh,
        'dihapus_at', d.dihapus_at, 'snapshot', d.snapshot
      ) order by d.dihapus_at desc)
      from (
        select * from public.dm_lead_sampah s
        where (me = 'abdulaziez.nashir@gmail.com' and (p_email is null or lower(s.dealmaker_email) = lower(p_email)))
           or (me <> 'abdulaziez.nashir@gmail.com' and lower(s.dealmaker_email) = me)
        order by s.dihapus_at desc
        limit batas offset mulai
      ) d
    ), '[]'::json)
  ) into hasil;
  return hasil;
end
$function$;

create or replace function public.dm_pulihkan_dari_sampah(p_sumber text, p_id text)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r public.dm_lead_sampah;
begin
  if auth.uid() is null or not public.dm_izin(me) then
    raise exception 'Akses khusus Deal Maker dan Owner';
  end if;
  select * into r from public.dm_lead_sampah
    where sumber = p_sumber and source_id = p_id;
  if not found then raise exception 'Lead tidak ada di Tempat Sampah'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and lower(coalesce(r.dealmaker_email, '')) <> me then
    raise exception 'Lead ini bukan tanggung jawab Anda';
  end if;
  delete from public.dm_lead_sampah where sumber = p_sumber and source_id = p_id;
  return json_build_object('berhasil', true, 'nama', coalesce(r.snapshot ->> 'nama', '(tanpa nama)'));
end
$function$;

revoke execute on function public.dm_pindahkan_ke_sampah(text, text) from public, anon;
revoke execute on function public.dm_daftar_sampah(text, integer, integer) from public, anon;
revoke execute on function public.dm_pulihkan_dari_sampah(text, text) from public, anon;
grant execute on function public.dm_pindahkan_ke_sampah(text, text) to authenticated;
grant execute on function public.dm_daftar_sampah(text, integer, integer) to authenticated;
grant execute on function public.dm_pulihkan_dari_sampah(text, text) to authenticated;