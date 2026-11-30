alter table public.pendaftaran
  add column if not exists daftar_ulang_dari bigint references public.pendaftaran(id) on delete set null,
  add column if not exists token_pembayaran uuid;

create unique index if not exists pendaftaran_token_pembayaran_uidx
  on public.pendaftaran(token_pembayaran)
  where token_pembayaran is not null;

create or replace function public.admin_detail_after_sales(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt()->>'email',''));
  hasil json;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka detail peserta';
  end if;

  select json_build_object(
    'id',p.id,'nama',p.nama,'email',p.email,'wa',p.wa,'program',p.program,'kelas',p.kelas,'durasi',p.durasi,'peserta',p.peserta,
    'jenis_kelamin',p.jenis_kelamin,'tanggal_lahir',p.tanggal_lahir,'kota',p.kota,'hari_diminta',p.hari_diminta,'jam_diminta',p.jam_diminta,
    'total',p.total,'bank_pembayaran',p.bank_pembayaran,'status',p.status,'sumber',p.sumber,'tipe_pendaftar',p.tipe_pendaftar,'dealmaker_email',p.dealmaker_email,
    'dibuat_at',p.dibuat_at,'batas_bayar',p.batas_bayar,'bukti_at',p.bukti_at,'diterima_at',p.diterima_at,
    'lunas_at',p.lunas_at,'masuk_grup_at',p.masuk_grup_at,'ringkasan',p.ringkasan,'pengampu_nama',p.pengampu_nama,
    'gelombang',p.gelombang,'periode_label',p.periode_label,'periode_berakhir',p.periode_berakhir,'tanggal_halaqah',p.tanggal_halaqah,'link_grup',p.link_grup,
    'daftar_ulang_dari',p.daftar_ulang_dari
  ) into hasil
  from public.pendaftaran p
  where p.id=p_id and p.status='diterima'
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text);
  if hasil is null then raise exception 'Data peserta After Sales tidak ditemukan'; end if;
  return hasil;
end
$function$;

create or replace function public.admin_buat_daftar_ulang(p_id bigint,p_data jsonb)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt()->>'email',''));
  lama public.pendaftaran;
  g_awal public.jadwal_gelombang;
  g_akhir public.jadwal_gelombang;
  v_durasi integer;
  v_periode text;
  v_kode text;
  v_awal_n integer;
  v_akhir_n integer;
  v_lama_sampai date;
  v_paling_awal date;
  v_jam time;
  v_hari text;
  v_bank text;
  v_total bigint;
  v_peserta integer;
  v_program text;
  v_kelas text;
  v_token uuid := gen_random_uuid();
  v_ringkasan text;
  v_id bigint;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuat daftar ulang';
  end if;
  if p_id is null or p_data is null then raise exception 'Data peserta atau pilihan daftar ulang kosong'; end if;
  perform pg_advisory_xact_lock(p_id);

  select * into lama from public.pendaftaran p
  where p.id=p_id and p.status='diterima'
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)
  for update;
  if not found then raise exception 'Peserta aktif tidak ditemukan'; end if;
  if coalesce(trim(lama.email),'')='' then raise exception 'Email peserta belum ada. Lengkapi data peserta sebelum membuat daftar ulang.'; end if;
  if length(regexp_replace(coalesce(lama.wa,''),'[^0-9]','','g'))<9 then raise exception 'Nomor WhatsApp peserta belum valid'; end if;
  if lama.tanggal_lahir is null or coalesce(lama.jenis_kelamin,'')='' then raise exception 'Lengkapi tanggal lahir dan jenis kelamin peserta sebelum daftar ulang'; end if;
  v_peserta := nullif(p_data->>'peserta','')::integer;
  if v_peserta is null or v_peserta not between 1 and 10 then raise exception 'Jumlah peserta belum valid'; end if;
  v_program := coalesce(nullif(trim(lama.program),''),nullif(substring(lama.ringkasan from 'Program: ([^' || chr(10) || ']+)'),''));
  if coalesce(v_program,'') not in ('Tahsin · Pra Tahsin','Tahsin · Reguler','Tahfidz · Ziyadah','Tahfidz · Muroja''ah') then raise exception 'Program peserta belum valid'; end if;
  v_kelas := lower(trim(coalesce(lama.kelas,'')));
  if coalesce(v_kelas,'') not in ('silver','gold','platinum') then raise exception 'Paket peserta belum valid'; end if;

  if exists (
    select 1 from public.pendaftaran u
    where u.daftar_ulang_dari=p_id
      and (u.status='menunggu_verifikasi' or (u.status='menunggu_bayar' and u.batas_bayar>=now()))
  ) then
    raise exception 'Masih ada order daftar ulang yang belum selesai untuk peserta ini';
  end if;

  v_durasi := nullif(p_data->>'durasi','')::integer;
  if v_durasi is null or v_durasi not in (1,3) then raise exception 'Pilih durasi 1 atau 3 bulan'; end if;
  v_periode := trim(coalesce(p_data->>'periode',''));
  v_kode := trim(coalesce(p_data->>'gelombang',''));
  if coalesce(v_kode,'') not in ('gelombang_1','gelombang_2') then raise exception 'Pilih gelombang yang tersedia'; end if;
  select * into g_awal from public.jadwal_gelombang where periode=v_periode and kode=v_kode;
  if not found then raise exception 'Jadwal gelombang untuk periode ini belum tersedia'; end if;

  if lama.periode_berakhir is not null then
    v_lama_sampai := lama.periode_berakhir;
  else
    v_awal_n := nullif(substring(lama.periode_label from 'P([0-9]+)'),'')::integer;
    if v_awal_n is not null then
      v_akhir_n := coalesce(
        nullif(substring(lama.periode_label from '-3BLN-P([0-9]+)'),'')::integer,
        v_awal_n + greatest(coalesce(lama.durasi,1),1) - 1
      );
      select max(j.berakhir) into v_lama_sampai from public.jadwal_gelombang j
      where j.periode='P'||v_akhir_n and (lama.gelombang is null or j.kode=lama.gelombang);
    end if;
    if v_lama_sampai is null then
      v_lama_sampai := (
        coalesce(lama.tanggal_halaqah,lama.masuk_grup_at::date,lama.lunas_at::date,current_date)
        + make_interval(months=>greatest(coalesce(lama.durasi,1),1))
        - interval '1 day'
      )::date;
    end if;
  end if;
  v_paling_awal := greatest(current_date,v_lama_sampai+1);
  if g_awal.mulai < v_paling_awal then raise exception 'Gelombang harus dimulai setelah durasi peserta saat ini berakhir'; end if;

  v_awal_n := nullif(substring(g_awal.periode from 'P([0-9]+)'),'')::integer;
  if v_awal_n is null then raise exception 'Format periode belum benar'; end if;
  v_akhir_n := v_awal_n + v_durasi - 1;
  select * into g_akhir from public.jadwal_gelombang where periode='P'||v_akhir_n and kode=v_kode;
  if not found then raise exception 'Jadwal akhir untuk durasi yang dipilih belum tersedia'; end if;

  v_hari := nullif(trim(lama.hari_diminta),'');
  if coalesce(v_hari,'') not in ('weekday','weekend') then raise exception 'Hari belajar belum diisi. Lengkapi data peserta sebelum daftar ulang'; end if;
  begin
    v_jam := coalesce(nullif(p_data->>'jam_diminta','')::time,lama.jam_diminta);
  exception when others then
    raise exception 'Jam mulai peserta tidak valid';
  end;
  if v_jam is null then raise exception 'Jam mulai wajib ditentukan pada data peserta sebelum daftar ulang'; end if;

  v_bank := trim(coalesce(p_data->>'bank_pembayaran',''));
  if coalesce(v_bank,'') not in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI') then raise exception 'Pilih rekening tujuan transfer'; end if;

  v_total := case v_kelas
    when 'silver' then case when v_durasi=3 then 175000*3 else 199000 end
    when 'gold' then case when v_durasi=3 then 307000*3 else 349000 end
    when 'platinum' then case when v_durasi=3 then 439000*3 else 499000 end
    else null end;
  if v_total is null then raise exception 'Paket peserta belum valid'; end if;
  v_total := v_total * v_peserta;
  v_ringkasan := concat(
    'Nama: ',lama.nama,E'\n',
    'Email: ',lama.email,E'\n',
    'Nomor WhatsApp: ',lama.wa,E'\n',
    'Jenis pendaftar: Peserta berulang',E'\n',
    'Program: ',v_program,E'\n',
    'Paket: ',v_kelas,E'\n',
    'Periode: P',v_awal_n,case when v_durasi=3 then '-3BLN-P'||v_akhir_n else '' end,E'\n',
    'Gelombang: ',case when v_kode='gelombang_1' then 'Gelombang 1' else 'Gelombang 2' end,E'\n',
    'Tanggal mulai: ',g_awal.mulai,E'\n',
    'Durasi: ',v_durasi,' bulan',E'\n',
    'Hari belajar: ',v_hari,E'\n',
    'Jam mulai: ',to_char(v_jam,'HH24:MI'),E'\n',
    'Jumlah peserta: ',v_peserta,E'\n',
    'Total pembayaran: Rp ',v_total,E'\n',
    'Rekening tujuan transfer: ',v_bank,E'\n',
    'Jenis transaksi: daftar ulang'
  );

  insert into public.pendaftaran (
    email,nama,jenis_kelamin,usia,kota,wa,kelas,durasi,peserta,total,ringkasan,status,batas_bayar,dibuat_at,
    tanggal_lahir,tanggal_halaqah,hari_diminta,jam_diminta,gelombang,sumber,pengampu_nama,tipe_pendaftar,periode_label,program,
    dealmaker_email,metode_pembayaran,bank_pembayaran,periode_berakhir,daftar_ulang_dari,token_pembayaran
  ) values (
    lama.email,lama.nama,lama.jenis_kelamin,lama.usia,lama.kota,lama.wa,v_kelas,v_durasi,v_peserta,v_total,
    v_ringkasan,'menunggu_bayar',now()+interval '24 hours',now(),
    lama.tanggal_lahir,g_awal.mulai,v_hari,v_jam,v_kode,'admin',lama.pengampu_nama,'repeat',
    'P'||v_awal_n||case when v_durasi=3 then '-3BLN-P'||v_akhir_n else '' end,v_program,
    lama.dealmaker_email,'non_tunai',v_bank,g_akhir.berakhir,p_id,v_token
  ) returning id into v_id;

  return json_build_object(
    'berhasil',true,'id',v_id,'token',v_token,'total',v_total,
    'periode_label','P'||v_awal_n||case when v_durasi=3 then '-3BLN-P'||v_akhir_n else '' end,
    'gelombang',v_kode,'tanggal_mulai',g_awal.mulai,'tanggal_berakhir',g_akhir.berakhir
  );
end
$function$;

create or replace function public.status_pendaftaran_token(p_token uuid)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare r public.pendaftaran; pic record;
begin
  select * into r from public.pendaftaran where token_pembayaran=p_token;
  if not found then raise exception 'Tautan pembayaran tidak ditemukan'; end if;
  select nama,wa into pic from public.deal_maker_pic
    where lower(email)=lower(r.dealmaker_email) and aktif;
  return json_build_object(
    'id',r.id,'nama',r.nama,'kelas',r.kelas,'durasi',r.durasi,'peserta',r.peserta,'total',r.total,
    'ringkasan',concat('Program: ',coalesce(r.program,'-'),E'\n','Periode: ',coalesce(r.periode_label,'-')),
    'status',case when r.status='menunggu_bayar' and now()>r.batas_bayar then 'kedaluwarsa' else r.status end,
    'batas_bayar',r.batas_bayar,'bukti_at',r.bukti_at,'bukti_nama',r.bukti_nama,
    'diterima_at',r.diterima_at,'tanggal_halaqah',r.tanggal_halaqah,'link_grup',r.link_grup,
    'bank_pembayaran',r.bank_pembayaran,'pic_nama',pic.nama,'wa_admin',coalesce(pic.wa,'6285727533000')
  );
end
$function$;

create or replace function public.kirim_bukti_token(p_token uuid,p_path text,p_nama text)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare r public.pendaftaran;
begin
  if nullif(trim(p_path),'') is null or nullif(trim(p_nama),'') is null then raise exception 'Bukti transfer belum lengkap'; end if;
  update public.pendaftaran set status='menunggu_verifikasi',bukti_at=now(),bukti_path=p_path,bukti_nama=p_nama
  where token_pembayaran=p_token
    and p_path like id::text||'/%'
    and (status='menunggu_verifikasi' or (status='menunggu_bayar' and now()<=batas_bayar))
  returning * into r;
  if not found then raise exception 'Bukti tidak bisa dikirim. Waktu pembayaran sudah habis atau order sudah diterima.'; end if;
  insert into public.notifikasi(email,judul,isi)
  values('mahkota.to3@gmail.com','Bukti transfer masuk',r.nama||' · '||coalesce(r.kelas,'-')||' · perlu dikonfirmasi owner');
  return json_build_object('id',r.id,'status',r.status);
end
$function$;

revoke all on function public.admin_detail_after_sales(bigint) from public,anon,authenticated;
grant execute on function public.admin_detail_after_sales(bigint) to authenticated;
revoke all on function public.admin_buat_daftar_ulang(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.admin_buat_daftar_ulang(bigint,jsonb) to authenticated;
revoke all on function public.status_pendaftaran_token(uuid) from public,anon,authenticated;
grant execute on function public.status_pendaftaran_token(uuid) to anon,authenticated;
revoke all on function public.kirim_bukti_token(uuid,text,text) from public,anon,authenticated;
grant execute on function public.kirim_bukti_token(uuid,text,text) to anon,authenticated;
