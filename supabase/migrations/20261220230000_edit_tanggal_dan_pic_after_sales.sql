-- Edit data peserta (After Sales): tambah kolom tanggal pendaftaran, bukti, closing, lunas, PIC Deal Maker, sumber data.
-- Kolom baru hanya diubah bila dikirim di p_data (pemanggil lama tidak terpengaruh).
create or replace function public.admin_update_after_sales(p_id bigint, p_data jsonb)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare me text:=lower(coalesce(auth.jwt()->>'email','')); r public.pendaftaran;
  v_wa text; v_email text; v_program text; v_gender text; v_hari text;
  v_jam time; v_birth date; v_halaqah date; v_bank text; v_peserta integer;
  v_dibuat timestamptz; v_bukti timestamptz; v_diterima timestamptz; v_lunas timestamptz; v_dm text; v_sumber text;
begin
  if me not in ('abdulaziez.nashir@gmail.com','muhidris632@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh mengubah data After Sales'; end if;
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
  if coalesce(nullif(p_data->>'durasi','')::integer,r.durasi) not in (1,3,36) then raise exception 'Durasi harus 1 bulan, 3 bulan, atau 3 tahun'; end if;
  if coalesce(nullif(p_data->>'total','')::bigint,r.total)<=0 then raise exception 'Total pembayaran harus lebih dari nol'; end if;
  if nullif(p_data->>'tanggal_halaqah','') is not null then
    begin v_halaqah:=(p_data->>'tanggal_halaqah')::date; exception when others then raise exception 'Tanggal halaqah tidak valid'; end;
  else v_halaqah:=null; end if;
  -- kolom tanggal / PIC / sumber: hanya bila dikirim
  v_dibuat:=r.dibuat_at; v_bukti:=r.bukti_at; v_diterima:=r.diterima_at; v_lunas:=r.lunas_at; v_dm:=r.dealmaker_email; v_sumber:=r.sumber;
  begin
    if p_data ? 'dibuat_at' and nullif(p_data->>'dibuat_at','') is not null then v_dibuat:=(p_data->>'dibuat_at')::timestamptz; end if;
    if p_data ? 'bukti_at' then v_bukti:=nullif(p_data->>'bukti_at','')::timestamptz; end if;
    if p_data ? 'diterima_at' then
      if nullif(p_data->>'diterima_at','') is null then raise exception 'Tanggal closing tidak boleh kosong'; end if;
      v_diterima:=(p_data->>'diterima_at')::timestamptz;
    end if;
    if p_data ? 'lunas_at' then v_lunas:=nullif(p_data->>'lunas_at','')::timestamptz; end if;
  exception when invalid_datetime_format or datetime_field_overflow then raise exception 'Format tanggal atau jam tidak valid'; end;
  if p_data ? 'dealmaker_email' then
    v_dm:=nullif(lower(trim(p_data->>'dealmaker_email')),'');
    if v_dm is not null and v_dm !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]{2,}$' then raise exception 'Email PIC Deal Maker tidak valid'; end if;
  end if;
  if p_data ? 'sumber' then v_sumber:=nullif(trim(p_data->>'sumber'),''); end if;
  update public.pendaftaran set
    nama=coalesce(nullif(trim(p_data->>'nama'),''),r.nama), email=v_email, wa=v_wa,
    program=v_program, kelas=coalesce(nullif(trim(p_data->>'kelas'),''),r.kelas), durasi=coalesce(nullif(p_data->>'durasi','')::integer,r.durasi),
    jenis_kelamin=v_gender, tanggal_lahir=v_birth, peserta=v_peserta,
    kota=nullif(trim(p_data->>'kota'),''), hari_diminta=v_hari, jam_diminta=v_jam,
    total=coalesce(nullif(p_data->>'total','')::bigint,r.total), metode_pembayaran='non_tunai', bank_pembayaran=v_bank,
    tipe_pendaftar=nullif(p_data->>'tipe_pendaftar',''), ringkasan=nullif(trim(p_data->>'ringkasan'),''),
    pengampu_nama=nullif(trim(p_data->>'pengampu_nama'),''), gelombang=nullif(trim(p_data->>'gelombang'),''),
    periode_label=nullif(trim(p_data->>'periode_label'),''), tanggal_halaqah=v_halaqah,
    link_grup=nullif(trim(p_data->>'link_grup'),''),
    dibuat_at=v_dibuat, bukti_at=v_bukti, diterima_at=v_diterima, lunas_at=v_lunas, dealmaker_email=v_dm, sumber=v_sumber
  where id=p_id;
  return json_build_object('berhasil',true,'id',p_id);
end $function$;
revoke all on function public.admin_update_after_sales(bigint,jsonb) from public, anon;
grant execute on function public.admin_update_after_sales(bigint,jsonb) to authenticated;
