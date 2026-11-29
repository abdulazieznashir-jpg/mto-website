alter table public.pendaftaran add column if not exists metode_pembayaran text;
alter table public.pendaftaran add column if not exists bank_pembayaran text;
do $$
begin
  alter table public.pendaftaran add constraint pendaftaran_metode_pembayaran_check
    check (metode_pembayaran is null or metode_pembayaran in ('tunai','non_tunai'));
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.pendaftaran add constraint pendaftaran_bank_pembayaran_check
    check (bank_pembayaran is null or bank_pembayaran in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI'));
exception when duplicate_object then null;
end $$;
do $$
begin
  alter table public.pendaftaran add constraint pendaftaran_metode_bank_check
    check ((metode_pembayaran is null and bank_pembayaran is null)
      or (metode_pembayaran='tunai' and bank_pembayaran is null)
      or (metode_pembayaran='non_tunai' and bank_pembayaran is not null));
exception when duplicate_object then null;
end $$;
revoke execute on function public.dm_tandai_closing(text,text,text,text,text,integer,text,text,text,text,date,bigint,text,text,text) from authenticated;
create or replace function public.dm_tandai_closing_v3(
  p_sumber text, p_id text, p_wa text, p_program text, p_kelas text, p_jenis_kelamin text, p_durasi integer,
  p_hari_diminta text, p_jam_diminta text, p_kota text, p_tipe_pendaftar text,
  p_tanggal_closing date, p_nominal bigint, p_metode text, p_bank text, p_referensi text default null, p_catatan text default null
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
  if coalesce(p_program,'') not in ('Pra Tahsin','Tahsin','Ziyadah','Muroja''ah') then raise exception 'Pilih program yang tersedia'; end if;
  if lower(trim(coalesce(p_kelas,''))) not in ('silver','gold','platinum') then raise exception 'Pilih paket yang tersedia'; end if;
  if p_jenis_kelamin not in ('L','P') then raise exception 'Pilih jenis kelamin'; end if;
  if p_durasi not in (1,3) then raise exception 'Durasi harus 1 atau 3 bulan'; end if;
  if p_hari_diminta not in ('weekday','weekend') then raise exception 'Pilih hari belajar'; end if;
  if p_tipe_pendaftar not in ('baru','repeat') then raise exception 'Jenis transaksi tidak valid'; end if;
  if coalesce(p_nominal,0) <= 0 then raise exception 'Nominal closing harus lebih dari nol'; end if;
  if p_tanggal_closing is null then raise exception 'Tanggal closing wajib'; end if;
  if coalesce(p_metode,'') not in ('tunai','non_tunai') then raise exception 'Pilih metode pembayaran'; end if;
  if p_metode = 'tunai' and nullif(trim(coalesce(p_bank,'')),'') is not null then raise exception 'Bank hanya diisi untuk pembayaran non-tunai'; end if;
  if p_metode = 'non_tunai' and coalesce(p_bank,'') not in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI') then raise exception 'Pilih bank dari daftar'; end if;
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
    'Metode pembayaran: ' || case when p_metode = 'tunai' then 'Tunai (cash)' else 'Non-tunai (transfer)' end,
    case when p_bank is not null then 'Bank tujuan: ' || p_bank end,
    case when nullif(trim(coalesce(p_referensi,'')),'') is not null then 'Referensi: ' || trim(p_referensi) end,
    case when nullif(trim(coalesce(p_catatan,'')),'') is not null then 'Catatan: ' || trim(p_catatan) end
  );
  if p_sumber = 'pendaftaran' then
    update public.pendaftaran set
      program = trim(p_program), kelas = trim(p_kelas), jenis_kelamin = p_jenis_kelamin, wa = v_wa,
      kota = coalesce(nullif(trim(coalesce(p_kota,'')),''), kota), durasi = p_durasi,
      total = p_nominal, metode_pembayaran = p_metode, bank_pembayaran = p_bank,
      ringkasan = v_ringkasan, status = 'diterima',
      batas_bayar = v_tanggal, diterima_at = v_tanggal, lunas_at = v_tanggal,
      hari_diminta = p_hari_diminta, jam_diminta = v_jam,
      tipe_pendaftar = p_tipe_pendaftar, dealmaker_email = pic
    where id::text = p_id and status <> 'diterima'
    returning id into v_id;
    if not found then raise exception 'Pendaftaran tidak ditemukan atau sudah Closing'; end if;
  else
    insert into public.pendaftaran (
      email, nama, jenis_kelamin, kota, wa, kelas, durasi, total, metode_pembayaran, bank_pembayaran, ringkasan, status,
      batas_bayar, dibuat_at, diterima_at, lunas_at, hari_diminta, jam_diminta,
      sumber, tipe_pendaftar, program, dealmaker_email
    ) values (
      null, trim(nama), p_jenis_kelamin, nullif(trim(coalesce(p_kota,'')),''), v_wa,
      trim(p_kelas), p_durasi, p_nominal, p_metode, p_bank, v_ringkasan, 'diterima',
      v_tanggal, now(), v_tanggal, v_tanggal, p_hari_diminta, v_jam,
      'admin', p_tipe_pendaftar, trim(p_program), pic
    ) returning id into v_id;
  end if;
  return json_build_object('berhasil',true,'pendaftaran_id',v_id,'nama',nama);
end
$function$;

create or replace function public.admin_detail_after_sales(p_id bigint)
returns json language plpgsql security definer set search_path=public
as $function$
declare me text:=lower(coalesce(auth.jwt()->>'email','')); hasil json;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh membuka detail peserta'; end if;
  select json_build_object(
    'id',p.id,'nama',p.nama,'email',p.email,'wa',p.wa,'program',p.program,'kelas',p.kelas,'durasi',p.durasi,
    'jenis_kelamin',p.jenis_kelamin,'kota',p.kota,'hari_diminta',p.hari_diminta,'jam_diminta',p.jam_diminta,
    'total',p.total,'metode_pembayaran',p.metode_pembayaran,'bank_pembayaran',p.bank_pembayaran,'status',p.status,'sumber',p.sumber,'tipe_pendaftar',p.tipe_pendaftar,'dealmaker_email',p.dealmaker_email,
    'dibuat_at',p.dibuat_at,'batas_bayar',p.batas_bayar,'bukti_at',p.bukti_at,'diterima_at',p.diterima_at,
    'lunas_at',p.lunas_at,'masuk_grup_at',p.masuk_grup_at,'ringkasan',p.ringkasan,'pengampu_nama',p.pengampu_nama,
    'gelombang',p.gelombang,'periode_label',p.periode_label,'tanggal_halaqah',p.tanggal_halaqah,'link_grup',p.link_grup
  ) into hasil from public.pendaftaran p
  where p.id=p_id and p.status='diterima'
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text);
  if hasil is null then raise exception 'Data peserta After Sales tidak ditemukan'; end if;
  return hasil;
end $function$;

create or replace function public.admin_update_after_sales(p_id bigint,p_data jsonb)
returns json language plpgsql security definer set search_path=public
as $function$
declare me text:=lower(coalesce(auth.jwt()->>'email','')); r public.pendaftaran; v_wa text; v_gender text; v_hari text; v_jam time; v_date date; v_method text; v_bank text;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh mengubah data After Sales'; end if;
  select * into r from public.pendaftaran p where p.id=p_id and p.status='diterima'
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text) for update;
  if not found then raise exception 'Peserta After Sales tidak ditemukan'; end if;
  if p_data is null then raise exception 'Data perubahan kosong'; end if;
  v_wa:=coalesce(nullif(trim(p_data->>'wa'),''),r.wa);
  v_method:=nullif(p_data->>'metode_pembayaran','');
  if coalesce(v_method,'') not in ('tunai','non_tunai') then raise exception 'Pilih metode pembayaran'; end if;
  if v_method='tunai' then v_bank:=null;
  else v_bank:=nullif(p_data->>'bank_pembayaran',''); if coalesce(v_bank,'') not in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI') then raise exception 'Pilih bank dari daftar'; end if; end if;
  if coalesce(coalesce(nullif(p_data->>'program',''),r.program),'') not in ('Pra Tahsin','Tahsin','Ziyadah','Muroja''ah') then raise exception 'Pilih program yang tersedia'; end if;
  if lower(coalesce(nullif(p_data->>'kelas',''),r.kelas,'')) not in ('silver','gold','platinum') then raise exception 'Pilih paket yang tersedia'; end if;
  if length(regexp_replace(coalesce(v_wa,''),'\D','','g'))<9 then raise exception 'Nomor WhatsApp tidak valid'; end if;
  v_gender:=coalesce(nullif(p_data->>'jenis_kelamin',''),r.jenis_kelamin);
  if v_gender is not null and v_gender not in ('L','P','laki-laki','perempuan') then raise exception 'Jenis kelamin tidak valid'; end if;
  v_hari:=coalesce(nullif(p_data->>'hari_diminta',''),r.hari_diminta);
  if v_hari is not null and v_hari not in ('weekday','weekend') then raise exception 'Hari belajar tidak valid'; end if;
  if nullif(p_data->>'jam_diminta','') is null then raise exception 'Jam mulai wajib dipilih'; end if;
  begin v_jam:=(p_data->>'jam_diminta')::time; exception when others then raise exception 'Format jam tidak valid'; end;
  if nullif(p_data->>'tanggal_halaqah','') is not null then
    begin v_date:=(p_data->>'tanggal_halaqah')::date; exception when others then raise exception 'Tanggal halaqah tidak valid'; end;
  else v_date:=null; end if;
  if coalesce(nullif(p_data->>'durasi','')::integer,r.durasi) not in (1,3) then raise exception 'Durasi harus 1 atau 3 bulan'; end if;
  if coalesce(nullif(p_data->>'total','')::bigint,r.total)<=0 then raise exception 'Total pembayaran harus lebih dari nol'; end if;
  update public.pendaftaran set
    nama=coalesce(nullif(trim(p_data->>'nama'),''),r.nama), wa=v_wa,
    program=nullif(trim(p_data->>'program'),''), kelas=coalesce(nullif(trim(p_data->>'kelas'),''),r.kelas),
    durasi=coalesce(nullif(p_data->>'durasi','')::integer,r.durasi), jenis_kelamin=v_gender,
    kota=nullif(trim(p_data->>'kota'),''), hari_diminta=v_hari, jam_diminta=v_jam,
    total=coalesce(nullif(p_data->>'total','')::bigint,r.total), metode_pembayaran=v_method, bank_pembayaran=v_bank,
    tipe_pendaftar=nullif(p_data->>'tipe_pendaftar',''), ringkasan=nullif(trim(p_data->>'ringkasan'),''),
    pengampu_nama=nullif(trim(p_data->>'pengampu_nama'),''), gelombang=nullif(trim(p_data->>'gelombang'),''),
    periode_label=nullif(trim(p_data->>'periode_label'),''), tanggal_halaqah=v_date,
    link_grup=nullif(trim(p_data->>'link_grup'),'')
  where id=p_id;
  return json_build_object('berhasil',true,'id',p_id);
end $function$;
revoke execute on function public.dm_tandai_closing_v3(text,text,text,text,text,text,integer,text,text,text,text,date,bigint,text,text,text,text) from public,anon;
grant execute on function public.dm_tandai_closing_v3(text,text,text,text,text,text,integer,text,text,text,text,date,bigint,text,text,text,text) to authenticated;
revoke execute on function public.admin_detail_after_sales(bigint) from public,anon;
grant execute on function public.admin_detail_after_sales(bigint) to authenticated;
revoke execute on function public.admin_update_after_sales(bigint,jsonb) from public,anon;
grant execute on function public.admin_update_after_sales(bigint,jsonb) to authenticated;

revoke all on function public.dm_tandai_closing_v3(text,text,text,text,text,text,integer,text,text,text,text,date,bigint,text,text,text,text) from public, anon;
grant execute on function public.dm_tandai_closing_v3(text,text,text,text,text,text,integer,text,text,text,text,date,bigint,text,text,text,text) to authenticated;
