create table if not exists public.dm_lead_aktivitas (
  id bigint generated always as identity primary key,
  sumber text not null check (sumber in ('pendaftaran', 'kontak', 'sheet')),
  source_id text not null,
  dealmaker_email text not null,
  tahap smallint not null check (tahap between 1 and 5),
  metode text not null check (metode in ('whatsapp', 'telepon', 'lainnya')),
  hasil text not null check (hasil in ('terhubung', 'tidak_terhubung', 'menunggu_balasan', 'minta_follow_up', 'lainnya')),
  catatan text,
  tanggal_follow_up_berikutnya date,
  dicatat_oleh text not null,
  dicatat_at timestamptz not null default now()
);
create index if not exists dm_lead_aktivitas_sumber_idx
  on public.dm_lead_aktivitas (sumber, source_id, dicatat_at desc);
create index if not exists dm_lead_aktivitas_pic_idx
  on public.dm_lead_aktivitas (dealmaker_email, dicatat_at desc);
alter table public.dm_lead_aktivitas enable row level security;
revoke all on table public.dm_lead_aktivitas from public, anon, authenticated;
comment on table public.dm_lead_aktivitas is 'Catatan follow-up tambahan di web, dipautkan ke sumber lead tanpa mengubah Leads MTO.';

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
      p.program, p.durasi, p.jenis_kelamin, p.kota, p.ringkasan as catatan,
      p.tipe_pendaftar as tipe_customer, coalesce(p.lunas_at, p.diterima_at)::text as tanggal_closing,
      p.sumber as sumber_lead, null::text as status_fu,
      coalesce(array(select f.tahap from follow_up f where f.pendaftaran_id = p.id order by f.tahap), '{}'::int[]) as tahap_sudah,
      null::text as tahap_fu, 'pendaftaran'::text as sumber,
      p.bukti_at, p.total, null::bigint as nominal
    from pendaftaran p
    where coalesce(p.email, '') not like 'uji-e2e@%'
  ), kontak as (
    select k.id::text as id, k.nama, k.wa, k.kelas, 'belum_closing'::text as status, k.dibuat_at, k.dealmaker_email,
      k.program, k.durasi, null::text as jenis_kelamin, null::text as kota, null::text as catatan,
      null::text as tipe_customer, null::text as tanggal_closing, null::text as sumber_lead, null::text as status_fu,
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
      d.program, null::integer as durasi, null::text as jenis_kelamin, null::text as kota,
      d.catatan, d.tipe_customer, d.tanggal_closing::text as tanggal_closing,
      d.sumber as sumber_lead, d.status_fu,
      case when d.tahap_fu ~ '^FU[0-9]$' then array(select generate_series(1, substr(d.tahap_fu, 3)::int - 1)) else '{}'::int[] end as tahap_sudah,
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
        'program', program, 'durasi', durasi, 'jenis_kelamin', jenis_kelamin, 'kota', kota,
        'catatan', catatan, 'tipe_customer', tipe_customer, 'tanggal_closing', tanggal_closing,
        'sumber_lead', sumber_lead, 'status_fu', status_fu,
        'bukti_at', bukti_at, 'total', total) order by dibuat_at desc)
      from (select * from dipilih order by dibuat_at desc limit 500) d), '[]'::json))
  into hasil;
  return hasil;
end $function$
;


create or replace function public.dm_catat_aktivitas(
  p_sumber text, p_id text, p_tahap smallint, p_metode text, p_hasil text,
  p_catatan text default null, p_tanggal_follow_up_berikutnya date default null
)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  pic text;
  v_nama text;
begin
  if auth.uid() is null or not public.dm_izin(me) then raise exception 'Akses khusus Deal Maker dan Owner'; end if;
  if p_tahap not between 1 and 5 then raise exception 'Tahap follow-up harus 1 sampai 5'; end if;
  if p_metode not in ('whatsapp', 'telepon', 'lainnya') then raise exception 'Metode follow-up tidak valid'; end if;
  if p_hasil not in ('terhubung', 'tidak_terhubung', 'menunggu_balasan', 'minta_follow_up', 'lainnya') then raise exception 'Hasil follow-up tidak valid'; end if;
  if p_sumber = 'pendaftaran' then
    select lower(coalesce(dealmaker_email,'')), nama into pic, v_nama from public.pendaftaran where id::text=p_id;
  elsif p_sumber = 'kontak' then
    select lower(coalesce(dealmaker_email,'')), nama into pic, v_nama from public.kontak_masuk where id::text=p_id;
  elsif p_sumber = 'sheet' then
    select lower(coalesce(pic_email,'')), nama into pic, v_nama from public.deal_maker_lead where sheet_id=p_id;
  else raise exception 'Sumber lead tidak dikenal';
  end if;
  if not found then raise exception 'Lead tidak ditemukan'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and pic <> me then raise exception 'Lead ini bukan tanggung jawab Anda'; end if;
  insert into public.dm_lead_aktivitas
    (sumber, source_id, dealmaker_email, tahap, metode, hasil, catatan, tanggal_follow_up_berikutnya, dicatat_oleh)
  values
    (p_sumber, p_id, pic, p_tahap, p_metode, p_hasil, nullif(trim(coalesce(p_catatan,'')), ''),
     p_tanggal_follow_up_berikutnya, me);
  return json_build_object('berhasil', true, 'nama', v_nama, 'tahap', p_tahap);
end
$function$;

create or replace function public.dm_daftar_aktivitas(p_sumber text, p_id text)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  pic text;
  hasil json;
begin
  if auth.uid() is null or not public.dm_izin(me) then raise exception 'Akses khusus Deal Maker dan Owner'; end if;
  if p_sumber = 'pendaftaran' then
    select lower(coalesce(dealmaker_email,'')) into pic from public.pendaftaran where id::text=p_id;
  elsif p_sumber = 'kontak' then
    select lower(coalesce(dealmaker_email,'')) into pic from public.kontak_masuk where id::text=p_id;
  elsif p_sumber = 'sheet' then
    select lower(coalesce(pic_email,'')) into pic from public.deal_maker_lead where sheet_id=p_id;
  else raise exception 'Sumber lead tidak dikenal';
  end if;
  if not found then raise exception 'Lead tidak ditemukan'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and pic <> me then raise exception 'Lead ini bukan tanggung jawab Anda'; end if;
  select coalesce(json_agg(row_to_json(x) order by x.dicatat_at desc), '[]'::json) into hasil
  from (
    select f.tahap::integer as tahap, null::text as metode, 'tercatat'::text as hasil,
      f.catatan, null::date as tanggal_follow_up_berikutnya, f.dicatat_oleh, f.dicatat_at
    from public.follow_up f
    where p_sumber = 'pendaftaran' and f.pendaftaran_id::text=p_id
    union all
    select a.tahap::integer, a.metode, a.hasil, a.catatan, a.tanggal_follow_up_berikutnya, a.dicatat_oleh, a.dicatat_at
    from public.dm_lead_aktivitas a where a.sumber=p_sumber and a.source_id=p_id
    order by dicatat_at desc limit 50
  ) x;
  return json_build_object('daftar', hasil);
end
$function$;

create or replace function public.dm_tandai_closing(
  p_sumber text, p_id text, p_program text, p_kelas text, p_jenis_kelamin text, p_durasi integer,
  p_hari_diminta text, p_jam_diminta text, p_kota text, p_tipe_pendaftar text,
  p_tanggal_closing date, p_nominal bigint, p_metode text, p_referensi text default null, p_catatan text default null
)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  pic text;
  nama text;
  v_wa text;
  kelas_sumber text;
  program_sumber text;
  v_jam time without time zone;
  v_tanggal timestamptz;
  v_id bigint;
  v_ringkasan text;
  ringkasan_lama text;
begin
  if auth.uid() is null or not public.dm_izin(me) then raise exception 'Akses khusus Deal Maker dan Owner'; end if;
  if p_sumber not in ('sheet','kontak','pendaftaran') then raise exception 'Sumber lead tidak dikenal'; end if;
  if nullif(trim(coalesce(p_program,'')),'') is null or nullif(trim(coalesce(p_kelas,'')),'') is null then raise exception 'Program dan kelas wajib diisi'; end if;
  if p_jenis_kelamin not in ('L','P') then raise exception 'Pilih jenis kelamin'; end if;
  if p_durasi not in (1,3) then raise exception 'Durasi harus 1 atau 3 bulan'; end if;
  if p_hari_diminta not in ('weekday','weekend') then raise exception 'Pilih hari belajar'; end if;
  if p_tipe_pendaftar not in ('baru','repeat') then raise exception 'Jenis transaksi tidak valid'; end if;
  if coalesce(p_nominal,0) <= 0 then raise exception 'Nominal closing harus lebih dari nol'; end if;
  if p_tanggal_closing is null then raise exception 'Tanggal closing wajib'; end if;
  if nullif(trim(coalesce(p_metode,'')),'') is null then raise exception 'Metode pembayaran wajib'; end if;
  if p_sumber = 'sheet' then
    select lower(coalesce(d.pic_email,'')), d.nama, d.hp, d.kelas, d.program into pic, nama, v_wa, kelas_sumber, program_sumber
      from public.deal_maker_lead d where d.sheet_id=p_id;
  elsif p_sumber = 'kontak' then
    select lower(coalesce(k.dealmaker_email,'')), k.nama, k.wa, k.kelas, k.program into pic, nama, v_wa, kelas_sumber, program_sumber
      from public.kontak_masuk k where k.id::text=p_id;
  elsif p_sumber = 'pendaftaran' then
    select lower(coalesce(p.dealmaker_email,'')), p.nama, p.wa, p.kelas, p.program, p.ringkasan
      into pic, nama, v_wa, kelas_sumber, program_sumber, ringkasan_lama
      from public.pendaftaran p where p.id::text=p_id and p.status <> 'diterima';
  end if;
  if not found then raise exception 'Lead tidak ditemukan atau sudah Closing'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and pic <> me then raise exception 'Lead ini bukan tanggung jawab Anda'; end if;
  if length(regexp_replace(coalesce(v_wa,''), '\D', '', 'g')) < 9 then raise exception 'Nomor WhatsApp lead tidak valid'; end if;
  if exists (
    select 1 from public.pendaftaran p
    where p.status='diterima'
      and lower(coalesce(p.dealmaker_email,''))=pic
      and length(regexp_replace(coalesce(p.wa,''), '\D', '', 'g')) >= 9
      and right(regexp_replace(p.wa, '\D', '', 'g'),9)=right(regexp_replace(v_wa, '\D', '', 'g'),9)
  ) then raise exception 'Peserta ini sudah tercatat di After Sales'; end if;
  if nullif(trim(coalesce(p_jam_diminta,'')),'') is not null then
    begin v_jam := p_jam_diminta::time; exception when others then raise exception 'Format jam tidak valid'; end;
  end if;
  v_tanggal := p_tanggal_closing::timestamp at time zone 'Asia/Jakarta';
  v_ringkasan := concat_ws(E'\n',
    nullif(ringkasan_lama,''),
    'Closing Deal Maker — sumber: ' || p_sumber || '/' || p_id,
    'Metode pembayaran: ' || trim(p_metode),
    case when nullif(trim(coalesce(p_referensi,'')),'') is not null then 'Referensi: ' || trim(p_referensi) end,
    case when nullif(trim(coalesce(p_catatan,'')),'') is not null then 'Catatan: ' || trim(p_catatan) end
  );
  if p_sumber = 'pendaftaran' then
    update public.pendaftaran set
      program = trim(p_program), kelas = trim(p_kelas), jenis_kelamin = p_jenis_kelamin,
      kota = coalesce(nullif(trim(coalesce(p_kota,'')),''), kota), durasi = p_durasi,
      total = p_nominal, ringkasan = v_ringkasan, status = 'diterima',
      batas_bayar = v_tanggal, diterima_at = v_tanggal, lunas_at = v_tanggal,
      hari_diminta = p_hari_diminta, jam_diminta = v_jam,
      tipe_pendaftar = p_tipe_pendaftar, dealmaker_email = pic
    where id::text = p_id and status <> 'diterima'
    returning id into v_id;
    if not found then raise exception 'Pendaftaran tidak ditemukan atau sudah Closing'; end if;
  else
    insert into public.pendaftaran (
      email, nama, jenis_kelamin, kota, wa, kelas, durasi, total, ringkasan, status,
      batas_bayar, dibuat_at, diterima_at, lunas_at, hari_diminta, jam_diminta,
      sumber, tipe_pendaftar, program, dealmaker_email
    ) values (
      null, trim(nama), p_jenis_kelamin, nullif(trim(coalesce(p_kota,'')),''), v_wa,
      trim(p_kelas), p_durasi, p_nominal, v_ringkasan, 'diterima',
      v_tanggal, now(), v_tanggal, v_tanggal, p_hari_diminta, v_jam,
      'admin', p_tipe_pendaftar, trim(p_program), pic
    ) returning id into v_id;
  end if;
  return json_build_object('berhasil',true,'pendaftaran_id',v_id,'nama',nama);
end
$function$;







revoke execute on function public.dm_catat_aktivitas(text,text,smallint,text,text,text,date) from public, anon;
revoke execute on function public.dm_daftar_aktivitas(text,text) from public, anon;
revoke execute on function public.dm_tandai_closing(text,text,text,text,text,integer,text,text,text,text,date,bigint,text,text,text) from public, anon;
grant execute on function public.dm_catat_aktivitas(text,text,smallint,text,text,text,date) to authenticated;
grant execute on function public.dm_daftar_aktivitas(text,text) to authenticated;
grant execute on function public.dm_tandai_closing(text,text,text,text,text,integer,text,text,text,text,date,bigint,text,text,text) to authenticated;