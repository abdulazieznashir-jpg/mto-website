alter table public.kontak_masuk add column if not exists email text;

CREATE OR REPLACE FUNCTION public.daftar_kontak_v2(p_nama text, p_wa text, p_email text, p_program text, p_kelas text, p_durasi integer)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
declare
  w text := regexp_replace(coalesce(p_wa,''),'[^0-9]','','g');
  n text := trim(coalesce(p_nama,''));
  mail text := lower(trim(coalesce(p_email,'')));
  baru public.kontak_masuk;
  pic record;
  dup boolean := false;
begin
  if char_length(n)<2 or char_length(n)>100 then raise exception 'Nama wajib diisi'; end if;
  if char_length(w)<9 or char_length(w)>15 then raise exception 'Nomor WhatsApp belum valid'; end if;
  if mail='' or position('@' in mail)<2
     or length(mail)-length(replace(mail,'@',''))<>1
     or position('.' in split_part(mail,'@',2))<2
     or mail ~ '[[:space:]]' then
    raise exception 'Email aktif wajib diisi dengan format yang benar';
  end if;
  select * into baru from public.kontak_masuk
    where regexp_replace(wa,'[^0-9]','','g')=w and dibuat_at>now()-interval '24 hours'
    order by dibuat_at limit 1;
  if found then
    dup:=true;
    update public.kontak_masuk set email=mail where id=baru.id returning * into baru;
  else
    insert into public.kontak_masuk(nama,wa,email,program,kelas,durasi)
    values(n,w,mail,left(coalesce(p_program,''),60),left(coalesce(p_kelas,''),30),p_durasi)
    returning * into baru;
  end if;
  select nama,wa into pic from public.deal_maker_pic
    where lower(email)=lower(baru.dealmaker_email) and aktif;
  return json_build_object('id',baru.id,'wa_admin',coalesce(pic.wa,'6285727533000'),'pic_nama',pic.nama,'sudah_ada',dup);
end
$function$;

revoke all on function public.daftar_kontak_v2(text,text,text,text,text,integer) from public, anon, authenticated;
grant execute on function public.daftar_kontak_v2(text,text,text,text,text,integer) to anon, authenticated;


CREATE OR REPLACE FUNCTION public.daftar_pendaftaran(p jsonb)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  r public.pendaftaran;
  mail text := lower(trim(coalesce(p->>'email', '')));
  wnorm text := regexp_replace(coalesce(p->>'wa', ''), '\D', '', 'g');
  dup boolean := false;
  v_kelas text := lower(trim(coalesce(p->>'kelas', '')));
  v_durasi integer := nullif(p->>'durasi', '')::integer;
  v_peserta integer := nullif(p->>'peserta', '')::integer;
  v_total bigint := nullif(p->>'total', '')::bigint;
  v_harga_asli bigint;
  v_harga_promo bigint;
  v_harga_paket bigint;
begin
  if mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'Email tidak valid'; end if;
  if coalesce(trim(p->>'nama'), '') = '' then raise exception 'Nama wajib diisi'; end if;
  if coalesce(trim(p->>'wa'), '') = '' then raise exception 'Nomor WhatsApp wajib diisi'; end if;

  if v_kelas = 'silver' then
    v_harga_asli := 350000; v_harga_promo := 199000; v_harga_paket := 175000;
  elsif v_kelas = 'gold' then
    v_harga_asli := 580000; v_harga_promo := 349000; v_harga_paket := 307000;
  elsif v_kelas = 'platinum' then
    v_harga_asli := 875000; v_harga_promo := 499000; v_harga_paket := 439000;
  else
    raise exception 'Kelas pendaftaran tidak valid';
  end if;

  if v_durasi not in (1, 3) then raise exception 'Durasi pendaftaran tidak valid'; end if;
  if v_peserta not between 1 and 10 then raise exception 'Jumlah peserta tidak valid'; end if;
  if v_total is null or v_total <= 0 then raise exception 'Total pembayaran tidak valid'; end if;

  if v_total <> v_harga_asli * v_durasi * v_peserta
     and v_total <> v_harga_promo * v_durasi * v_peserta
     and not (v_durasi = 3 and v_total = v_harga_paket * v_durasi * v_peserta) then
    raise exception 'Total pembayaran tidak sesuai dengan harga dan promo yang berlaku';
  end if;

  select * into r from public.pendaftaran
  where regexp_replace(wa, '\D', '', 'g') = wnorm
    and (status = 'menunggu_verifikasi' or (status = 'menunggu_bayar' and batas_bayar > now()))
  order by dibuat_at desc limit 1;
  if found then
    dup := true;
    if r.status='menunggu_bayar' then
      update public.pendaftaran set
        email=mail, program=nullif(trim(p->>'program'), ''), nama=trim(p->>'nama'),
        jenis_kelamin=p->>'jk', tanggal_lahir=nullif(p->>'tgl','')::date,
        kota=nullif(trim(coalesce(p->>'kota','')),''), wa=p->>'wa', kelas=v_kelas,
        durasi=v_durasi, peserta=v_peserta, total=v_total, ringkasan=p->>'ringkasan',
        hari_diminta=nullif(p->>'hari',''), jam_diminta=nullif(p->>'jam','')::time
      where id=r.id returning * into r;
    end if;
  else
    insert into public.pendaftaran (email, program, nama, jenis_kelamin, tanggal_lahir, kota, wa, kelas, durasi, peserta, total, ringkasan, batas_bayar, hari_diminta, jam_diminta)
    values (mail, nullif(trim(p->>'program'), ''), trim(p->>'nama'), p->>'jk', nullif(p->>'tgl', '')::date, p->>'kota', p->>'wa', v_kelas,
            v_durasi, v_peserta, v_total,
            p->>'ringkasan', now() + interval '24 hours', nullif(p->>'hari', ''), nullif(p->>'jam', '')::time)
    returning * into r;
    insert into public.notifikasi (email, judul, isi) values
      ('mahkota.to3@gmail.com', 'Pendaftar baru', r.nama || ' · ' || coalesce(r.kelas, '-') || ' · menunggu pembayaran');
  end if;
  return json_build_object('id', r.id, 'batas_bayar', r.batas_bayar, 'sudah_ada', dup);
end
$function$;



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
    select p.id::text as id, p.nama, p.email, p.tanggal_lahir, p.peserta, p.wa, p.kelas, p.status, p.dibuat_at, p.dealmaker_email,
      coalesce(p.program, substring(p.ringkasan from 'Program: ([^' || chr(10) || ']+)')) as program, p.durasi, p.jenis_kelamin, p.kota, p.hari_diminta, p.jam_diminta, p.ringkasan as catatan,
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
    select k.id::text as id, k.nama, k.email, null::date as tanggal_lahir, null::integer as peserta, k.wa, k.kelas, 'belum_closing'::text as status, k.dibuat_at, k.dealmaker_email,
      k.program, k.durasi, null::text as jenis_kelamin, null::text as kota, null::text as hari_diminta, null::time as jam_diminta, null::text as catatan,
      null::text as tipe_customer, null::text as tanggal_closing, null::text as sumber_lead, null::text as status_fu,
      coalesce((select array_agg(distinct a.tahap::integer order by a.tahap::integer) from public.dm_lead_aktivitas a where a.sumber = 'kontak' and a.source_id = k.id::text), '{}'::integer[]) as tahap_sudah, null::text as tahap_fu, 'kontak'::text as sumber,
      null::timestamptz as bukti_at, null::bigint as total, null::bigint as nominal
    from kontak_masuk k
  ), sheet as (
    select d.sheet_id as id, d.nama, null::text as email, null::date as tanggal_lahir, null::integer as peserta, d.hp as wa, d.kelas,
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
        'id', id, 'nama', nama, 'email', email, 'tanggal_lahir', tanggal_lahir, 'peserta', peserta, 'wa', wa, 'kelas', kelas, 'harga', coalesce(nominal, dm_harga_kelas(kelas)),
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
end $function$;



create or replace function public.dm_tandai_closing_v4(
  p_sumber text, p_id text, p_wa text, p_email text, p_program text, p_kelas text, p_jenis_kelamin text, p_tanggal_lahir date, p_peserta integer, p_durasi integer,
  p_hari_diminta text, p_jam_diminta text, p_kota text, p_tipe_pendaftar text,
  p_tanggal_closing date, p_nominal bigint, p_bank text, p_referensi text default null, p_catatan text default null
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
  v_email text;
  v_program text;
  v_peserta integer;
  v_tanggal_lahir date;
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
  v_program := case trim(coalesce(p_program,''))
    when 'Pra Tahsin' then 'Tahsin · Pra Tahsin'
    when 'Tahsin' then 'Tahsin · Reguler'
    when 'Ziyadah' then 'Tahfidz · Ziyadah'
    when 'Muroja''ah' then 'Tahfidz · Muroja''ah'
    else trim(coalesce(p_program,'')) end;
  if v_program not in ('Tahsin · Pra Tahsin','Tahsin · Reguler','Tahfidz · Ziyadah','Tahfidz · Muroja''ah') then raise exception 'Pilih program yang tersedia'; end if;
  if lower(trim(coalesce(p_kelas,''))) not in ('silver','gold','platinum') then raise exception 'Pilih paket yang tersedia'; end if;
  if p_jenis_kelamin not in ('L','P') then raise exception 'Pilih jenis kelamin'; end if;
  if p_durasi not in (1,3) then raise exception 'Durasi harus 1 atau 3 bulan'; end if;
  if p_hari_diminta not in ('weekday','weekend') then raise exception 'Pilih hari belajar'; end if;
  if p_tipe_pendaftar not in ('baru','repeat') then raise exception 'Jenis transaksi tidak valid'; end if;
  if coalesce(p_nominal,0) <= 0 then raise exception 'Nominal closing harus lebih dari nol'; end if;
  if p_tanggal_closing is null then raise exception 'Tanggal closing wajib'; end if;
  if coalesce(p_bank,'') not in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI') then raise exception 'Pilih rekening tujuan transfer'; end if;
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
  v_email := lower(trim(coalesce(p_email,'')));
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]{2,}$' then raise exception 'Email aktif wajib diisi dengan format yang benar'; end if;
  if p_tanggal_lahir is null or p_tanggal_lahir > current_date then raise exception 'Tanggal lahir peserta wajib diisi dengan benar'; end if;
  v_tanggal_lahir := p_tanggal_lahir;
  if coalesce(p_peserta,0) not between 1 and 10 then raise exception 'Jumlah peserta harus antara 1 sampai 10'; end if;
  v_peserta := p_peserta;
  v_wa := trim(coalesce(p_wa,''));
  if me <> 'abdulaziez.nashir@gmail.com' and pic <> me then raise exception 'Lead ini bukan tanggung jawab Anda'; end if;
  if length(regexp_replace(coalesce(v_wa,''), '\D', '', 'g')) < 9 then raise exception 'Nomor WhatsApp lead tidak valid'; end if;
  if exists (
    select 1 from public.pendaftaran p
    where p.status='diterima'
      and lower(coalesce(p.dealmaker_email,''))=pic
      and length(regexp_replace(coalesce(p.wa,''), '\D', '', 'g')) >= 9
      and right(regexp_replace(p.wa, '\D', '', 'g'),9)=right(regexp_replace(v_wa, '\D', '', 'g'),9)
  ) then raise exception 'Peserta ini sudah tercatat di After Sales'; end if;
  if nullif(trim(coalesce(p_jam_diminta,'')),'') is null then raise exception 'Jam mulai wajib dipilih'; end if;
  begin v_jam := p_jam_diminta::time; exception when others then raise exception 'Format jam tidak valid'; end;
  v_tanggal := p_tanggal_closing::timestamp at time zone 'Asia/Jakarta';
  v_ringkasan := concat_ws(E'\n',
    nullif(ringkasan_lama,''),
    'Closing Deal Maker — sumber: ' || p_sumber || '/' || p_id,
    'Pembayaran: Transfer ke ' || p_bank,
    case when nullif(trim(coalesce(p_referensi,'')),'') is not null then 'Referensi: ' || trim(p_referensi) end,
    case when nullif(trim(coalesce(p_catatan,'')),'') is not null then 'Catatan: ' || trim(p_catatan) end
  );
  if p_sumber = 'pendaftaran' then
    update public.pendaftaran set
      email = v_email, program = v_program, kelas = trim(p_kelas), jenis_kelamin = p_jenis_kelamin, wa = v_wa, tanggal_lahir = v_tanggal_lahir, peserta = v_peserta,
      kota = coalesce(nullif(trim(coalesce(p_kota,'')),''), kota), durasi = p_durasi,
      total = p_nominal, metode_pembayaran = 'non_tunai', bank_pembayaran = p_bank,
      ringkasan = v_ringkasan, status = 'diterima',
      batas_bayar = v_tanggal, diterima_at = v_tanggal, lunas_at = v_tanggal,
      hari_diminta = p_hari_diminta, jam_diminta = v_jam,
      tipe_pendaftar = p_tipe_pendaftar, dealmaker_email = pic
    where id::text = p_id and status <> 'diterima'
    returning id into v_id;
    if not found then raise exception 'Pendaftaran tidak ditemukan atau sudah Closing'; end if;
  else
    insert into public.pendaftaran (
      email, nama, jenis_kelamin, tanggal_lahir, peserta, kota, wa, kelas, durasi, total, metode_pembayaran, bank_pembayaran, ringkasan, status,
      batas_bayar, dibuat_at, diterima_at, lunas_at, hari_diminta, jam_diminta,
      sumber, tipe_pendaftar, program, dealmaker_email
    ) values (
      v_email, trim(nama), p_jenis_kelamin, v_tanggal_lahir, v_peserta, nullif(trim(coalesce(p_kota,'')),''), v_wa,
      trim(p_kelas), p_durasi, p_nominal, 'non_tunai', p_bank, v_ringkasan, 'diterima',
      v_tanggal, now(), v_tanggal, v_tanggal, p_hari_diminta, v_jam,
      'admin', p_tipe_pendaftar, v_program, pic
    ) returning id into v_id;
  end if;
  return json_build_object('berhasil',true,'pendaftaran_id',v_id,'nama',nama);
end
$function$;
revoke all on function public.dm_tandai_closing_v4(text,text,text,text,text,text,text,date,integer,integer,text,text,text,text,date,bigint,text,text,text) from public, anon, authenticated;
grant execute on function public.dm_tandai_closing_v4(text,text,text,text,text,text,text,date,integer,integer,text,text,text,text,date,bigint,text,text,text) to authenticated;

CREATE OR REPLACE FUNCTION public.admin_detail_after_sales(p_id bigint)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $function$
declare me text:=lower(coalesce(auth.jwt()->>'email','')); hasil json;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh membuka detail peserta'; end if;
  select json_build_object(
    'id',p.id,'nama',p.nama,'email',p.email,'wa',p.wa,'program',p.program,'kelas',p.kelas,'durasi',p.durasi,'peserta',p.peserta,
    'jenis_kelamin',p.jenis_kelamin,'tanggal_lahir',p.tanggal_lahir,'kota',p.kota,'hari_diminta',p.hari_diminta,'jam_diminta',p.jam_diminta,
    'total',p.total,'bank_pembayaran',p.bank_pembayaran,'status',p.status,'sumber',p.sumber,'tipe_pendaftar',p.tipe_pendaftar,'dealmaker_email',p.dealmaker_email,
    'dibuat_at',p.dibuat_at,'batas_bayar',p.batas_bayar,'bukti_at',p.bukti_at,'diterima_at',p.diterima_at,
    'lunas_at',p.lunas_at,'masuk_grup_at',p.masuk_grup_at,'ringkasan',p.ringkasan,'pengampu_nama',p.pengampu_nama,
    'gelombang',p.gelombang,'periode_label',p.periode_label,'tanggal_halaqah',p.tanggal_halaqah,'link_grup',p.link_grup
  ) into hasil from public.pendaftaran p
  where p.id=p_id and p.status='diterima'
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text);
  if hasil is null then raise exception 'Data peserta After Sales tidak ditemukan'; end if;
  return hasil;
end $function$;


CREATE OR REPLACE FUNCTION public.admin_update_after_sales(p_id bigint,p_data jsonb)
RETURNS json LANGUAGE plpgsql SECURITY DEFINER SET search_path=public
AS $function$
declare me text:=lower(coalesce(auth.jwt()->>'email','')); r public.pendaftaran;
  v_wa text; v_email text; v_program text; v_gender text; v_hari text;
  v_jam time; v_birth date; v_halaqah date; v_bank text; v_peserta integer;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh mengubah data After Sales'; end if;
  select * into r from public.pendaftaran p where p.id=p_id and p.status='diterima'
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text) for update;
  if not found then raise exception 'Peserta After Sales tidak ditemukan'; end if;
  if p_data is null then raise exception 'Data perubahan kosong'; end if;
  v_wa:=coalesce(nullif(trim(p_data->>'wa'),''),r.wa);
  v_email:=lower(coalesce(nullif(trim(p_data->>'email'),''),r.email,''));
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]{2,}$' then raise exception 'Email aktif wajib diisi dengan format yang benar'; end if;
  if length(regexp_replace(coalesce(v_wa,''),'[^0-9]','','g'))<9 then raise exception 'Nomor WhatsApp tidak valid'; end if;
  v_program:=case trim(coalesce(p_data->>'program',''))
    when 'Pra Tahsin' then 'Tahsin · Pra Tahsin'
    when 'Tahsin' then 'Tahsin · Reguler'
    when 'Ziyadah' then 'Tahfidz · Ziyadah'
    when 'Muroja''ah' then 'Tahfidz · Muroja''ah'
    else trim(coalesce(p_data->>'program','')) end;
  if v_program not in ('Tahsin · Pra Tahsin','Tahsin · Reguler','Tahfidz · Ziyadah','Tahfidz · Muroja''ah') then raise exception 'Pilih program yang tersedia'; end if;
  if lower(coalesce(nullif(p_data->>'kelas',''),r.kelas,'')) not in ('silver','gold','platinum') then raise exception 'Pilih paket yang tersedia'; end if;
  v_gender:=coalesce(nullif(p_data->>'jenis_kelamin',''),r.jenis_kelamin);
  if v_gender is not null and v_gender not in ('L','P','laki-laki','perempuan') then raise exception 'Jenis kelamin tidak valid'; end if;
  v_hari:=coalesce(nullif(p_data->>'hari_diminta',''),r.hari_diminta);
  if v_hari is not null and v_hari not in ('weekday','weekend') then raise exception 'Hari belajar tidak valid'; end if;
  if nullif(p_data->>'jam_diminta','') is null then raise exception 'Jam mulai wajib dipilih'; end if;
  begin v_jam:=(p_data->>'jam_diminta')::time; exception when others then raise exception 'Format jam tidak valid'; end;
  if nullif(p_data->>'tanggal_lahir','') is null then raise exception 'Tanggal lahir peserta wajib diisi'; end if;
  begin v_birth:=(p_data->>'tanggal_lahir')::date; exception when others then raise exception 'Tanggal lahir tidak valid'; end;
  if v_birth>current_date then raise exception 'Tanggal lahir tidak boleh di masa depan'; end if;
  v_peserta:=coalesce(nullif(p_data->>'peserta','')::integer,r.peserta);
  if coalesce(v_peserta,0) not between 1 and 10 then raise exception 'Jumlah peserta harus antara 1 sampai 10'; end if;
  v_bank:=nullif(p_data->>'bank_pembayaran','');
  if coalesce(v_bank,'') not in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI') then raise exception 'Pilih rekening tujuan transfer'; end if;
  if coalesce(nullif(p_data->>'durasi','')::integer,r.durasi) not in (1,3) then raise exception 'Durasi harus 1 atau 3 bulan'; end if;
  if coalesce(nullif(p_data->>'total','')::bigint,r.total)<=0 then raise exception 'Total pembayaran harus lebih dari nol'; end if;
  if nullif(p_data->>'tanggal_halaqah','') is not null then
    begin v_halaqah:=(p_data->>'tanggal_halaqah')::date; exception when others then raise exception 'Tanggal halaqah tidak valid'; end;
  else v_halaqah:=null; end if;
  update public.pendaftaran set
    nama=coalesce(nullif(trim(p_data->>'nama'),''),r.nama), email=v_email, wa=v_wa,
    program=v_program, kelas=coalesce(nullif(trim(p_data->>'kelas'),''),r.kelas), durasi=coalesce(nullif(p_data->>'durasi','')::integer,r.durasi),
    jenis_kelamin=v_gender, tanggal_lahir=v_birth, peserta=v_peserta,
    kota=nullif(trim(p_data->>'kota'),''), hari_diminta=v_hari, jam_diminta=v_jam,
    total=coalesce(nullif(p_data->>'total','')::bigint,r.total), metode_pembayaran='non_tunai', bank_pembayaran=v_bank,
    tipe_pendaftar=nullif(p_data->>'tipe_pendaftar',''), ringkasan=nullif(trim(p_data->>'ringkasan'),''),
    pengampu_nama=nullif(trim(p_data->>'pengampu_nama'),''), gelombang=nullif(trim(p_data->>'gelombang'),''),
    periode_label=nullif(trim(p_data->>'periode_label'),''), tanggal_halaqah=v_halaqah,
    link_grup=nullif(trim(p_data->>'link_grup'),'')
  where id=p_id;
  return json_build_object('berhasil',true,'id',p_id);
end $function$;

