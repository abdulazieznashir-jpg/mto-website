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
      p.program, p.durasi, p.jenis_kelamin, p.kota, p.hari_diminta, p.jam_diminta, p.ringkasan as catatan,
      p.tipe_pendaftar as tipe_customer, coalesce(p.lunas_at, p.diterima_at)::text as tanggal_closing,
      p.sumber as sumber_lead, null::text as status_fu,
      coalesce((select array_agg(distinct z.tahap order by z.tahap) from (
        select f.tahap::integer as tahap from public.follow_up f where f.pendaftaran_id = p.id
        union all
        select a.tahap::integer as tahap from public.dm_lead_aktivitas a where a.sumber = 'pendaftaran' and a.source_id = p.id::text
      ) z), '{}'::integer[]) as tahap_sudah,
      null::text as tahap_fu, 'pendaftaran'::text as sumber,
      p.bukti_at, p.total, null::bigint as nominal
    from pendaftaran p
    where coalesce(p.email, '') not like 'uji-e2e@%'
  ), kontak as (
    select k.id::text as id, k.nama, k.wa, k.kelas, 'belum_closing'::text as status, k.dibuat_at, k.dealmaker_email,
      k.program, k.durasi, null::text as jenis_kelamin, null::text as kota, null::text as hari_diminta, null::time as jam_diminta, null::text as catatan,
      null::text as tipe_customer, null::text as tanggal_closing, null::text as sumber_lead, null::text as status_fu,
      coalesce((select array_agg(distinct a.tahap::integer order by a.tahap::integer) from public.dm_lead_aktivitas a where a.sumber = 'kontak' and a.source_id = k.id::text), '{}'::integer[]) as tahap_sudah, null::text as tahap_fu, 'kontak'::text as sumber,
      null::timestamptz as bukti_at, null::bigint as total, null::bigint as nominal
    from kontak_masuk k
  ), sheet as (
    select d.sheet_id as id, d.nama, d.hp as wa, d.kelas,
      case when d.status_closing = 'Closing' then 'diterima'
           when d.status_terakhir = 'Menunggu Pembayaran' then 'menunggu_bayar'
           else 'belum_closing' end as status,
      coalesce(d.tanggal_masuk::timestamptz, d.dibuat_at) as dibuat_at,
      d.pic_email as dealmaker_email,
      d.program, null::integer as durasi, null::text as jenis_kelamin, null::text as kota, null::text as hari_diminta, null::time as jam_diminta,
      d.catatan, d.tipe_customer, d.tanggal_closing::text as tanggal_closing,
      d.sumber as sumber_lead, d.status_fu,
      coalesce((select array_agg(distinct z.tahap order by z.tahap) from (
        select generate_series(1, substr(d.tahap_fu, 3)::int - 1)::integer as tahap where d.tahap_fu ~ '^FU[0-9]$' and substr(d.tahap_fu, 3)::int > 1
        union all
        select a.tahap::integer as tahap from public.dm_lead_aktivitas a where a.sumber = 'sheet' and a.source_id = d.sheet_id
      ) z), '{}'::integer[]) as tahap_sudah,
      d.tahap_fu, 'sheet'::text as sumber,
      null::timestamptz as bukti_at, null::bigint as total, d.nominal::bigint as nominal
    from deal_maker_lead d
    where not exists (
      select 1 from pendaftaran p2
      where coalesce(p2.email, '') not like 'uji-e2e@%'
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
        'program', program, 'durasi', durasi, 'jenis_kelamin', jenis_kelamin, 'kota', kota, 'hari_diminta', hari_diminta, 'jam_diminta', jam_diminta,
        'catatan', catatan, 'tipe_customer', tipe_customer, 'tanggal_closing', tanggal_closing,
        'sumber_lead', sumber_lead, 'status_fu', status_fu,
        'bukti_at', bukti_at, 'total', total) order by dibuat_at desc)
      from (select * from dipilih order by dibuat_at desc limit 500) d), '[]'::json))
  into hasil;
  return hasil;
end $function$
;
