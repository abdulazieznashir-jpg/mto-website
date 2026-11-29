-- After Sales: soft delete, restore, edit, and exclude trashed participants from active lists.
create or replace function public.admin_daftar_murid_baru()
returns table(id bigint, email text, nama text, wa text, jenis_kelamin text, kelas text, durasi integer, status text, pengampu_nama text, gelombang text, periode_label text, jeda_sejak date, tanggal_halaqah date, link_grup text, sumber text)
language plpgsql security definer set search_path=public
as $function$
begin
  if lower(coalesce(auth.jwt()->>'email','')) not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh membuka daftar murid'; end if;
  return query
  select p.id,p.email,p.nama,p.wa,p.jenis_kelamin,p.kelas,p.durasi,p.status,p.pengampu_nama,p.gelombang,p.periode_label,p.jeda_sejak,p.tanggal_halaqah,p.link_grup,p.sumber
  from public.pendaftaran p
  where p.status='diterima'
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)
  order by p.nama;
end $function$;

create or replace function public.admin_daftar_menunggu_masuk_grup()
returns table(id bigint,email text,nama text,kelas text,jenis_kelamin text,durasi integer,bayar_at timestamptz)
language plpgsql security definer set search_path=public
as $function$
begin
  if lower(coalesce(auth.jwt()->>'email','')) not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh membuka daftar peserta'; end if;
  return query
  select d.id,d.email,d.nama,d.kelas,d.jenis_kelamin,d.durasi,coalesce(d.lunas_at,d.dibuat_at)
  from public.pendaftaran d
  where d.status='diterima' and d.masuk_grup_at is null
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=d.id::text)
  order by coalesce(d.lunas_at,d.dibuat_at) asc;
end $function$;

create or replace function public.admin_detail_after_sales(p_id bigint)
returns json language plpgsql security definer set search_path=public
as $function$
declare me text:=lower(coalesce(auth.jwt()->>'email','')); hasil json;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh membuka detail peserta'; end if;
  select json_build_object(
    'id',p.id,'nama',p.nama,'email',p.email,'wa',p.wa,'program',p.program,'kelas',p.kelas,'durasi',p.durasi,
    'jenis_kelamin',p.jenis_kelamin,'kota',p.kota,'hari_diminta',p.hari_diminta,'jam_diminta',p.jam_diminta,
    'total',p.total,'status',p.status,'sumber',p.sumber,'tipe_pendaftar',p.tipe_pendaftar,'dealmaker_email',p.dealmaker_email,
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
declare me text:=lower(coalesce(auth.jwt()->>'email','')); r public.pendaftaran; v_wa text; v_gender text; v_hari text; v_jam time; v_date date;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh mengubah data After Sales'; end if;
  select * into r from public.pendaftaran p where p.id=p_id and p.status='diterima'
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text) for update;
  if not found then raise exception 'Peserta After Sales tidak ditemukan'; end if;
  if p_data is null then raise exception 'Data perubahan kosong'; end if;
  v_wa:=coalesce(nullif(trim(p_data->>'wa'),''),r.wa);
  if length(regexp_replace(coalesce(v_wa,''),'\D','','g'))<9 then raise exception 'Nomor WhatsApp tidak valid'; end if;
  v_gender:=coalesce(nullif(p_data->>'jenis_kelamin',''),r.jenis_kelamin);
  if v_gender is not null and v_gender not in ('L','P','laki-laki','perempuan') then raise exception 'Jenis kelamin tidak valid'; end if;
  v_hari:=coalesce(nullif(p_data->>'hari_diminta',''),r.hari_diminta);
  if v_hari is not null and v_hari not in ('weekday','weekend') then raise exception 'Hari belajar tidak valid'; end if;
  if nullif(p_data->>'jam_diminta','') is not null then
    begin v_jam:=(p_data->>'jam_diminta')::time; exception when others then raise exception 'Format jam tidak valid'; end;
  else v_jam:=null; end if;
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
    total=coalesce(nullif(p_data->>'total','')::bigint,r.total),
    tipe_pendaftar=nullif(p_data->>'tipe_pendaftar',''), ringkasan=nullif(trim(p_data->>'ringkasan'),''),
    pengampu_nama=nullif(trim(p_data->>'pengampu_nama'),''), gelombang=nullif(trim(p_data->>'gelombang'),''),
    periode_label=nullif(trim(p_data->>'periode_label'),''), tanggal_halaqah=v_date,
    link_grup=nullif(trim(p_data->>'link_grup'),'')
  where id=p_id;
  return json_build_object('berhasil',true,'id',p_id);
end $function$;

create or replace function public.admin_hapus_after_sales(p_id bigint)
returns json language plpgsql security definer set search_path=public
as $function$
declare me text:=lower(coalesce(auth.jwt()->>'email','')); p public.pendaftaran;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh menghapus peserta'; end if;
  select * into p from public.pendaftaran where id=p_id and status='diterima';
  if not found then raise exception 'Peserta After Sales tidak ditemukan'; end if;
  insert into public.dm_lead_sampah(sumber,source_id,dealmaker_email,snapshot,dihapus_oleh)
  values('pendaftaran',p.id::text,coalesce(p.dealmaker_email,''),to_jsonb(p),me)
  on conflict(sumber,source_id) do nothing;
  return json_build_object('berhasil',true,'nama',p.nama);
end $function$;

create or replace function public.admin_daftar_sampah_after_sales()
returns json language plpgsql security definer set search_path=public
as $function$
declare me text:=lower(coalesce(auth.jwt()->>'email','')); hasil json;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh membuka tempat sampah'; end if;
  select coalesce(json_agg(json_build_object('id',s.source_id,'nama',coalesce(s.snapshot->>'nama','(tanpa nama)'),'kelas',s.snapshot->>'kelas','wa',s.snapshot->>'wa','dihapus_at',s.dihapus_at,'snapshot',s.snapshot) order by s.dihapus_at desc),'[]'::json)
  into hasil from public.dm_lead_sampah s
  where s.sumber='pendaftaran' and s.snapshot->>'status'='diterima';
  return hasil;
end $function$;

create or replace function public.admin_pulihkan_after_sales(p_id bigint)
returns json language plpgsql security definer set search_path=public
as $function$
declare me text:=lower(coalesce(auth.jwt()->>'email','')); s public.dm_lead_sampah;
begin
  if me not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh memulihkan peserta'; end if;
  select * into s from public.dm_lead_sampah where sumber='pendaftaran' and source_id=p_id::text;
  if not found then raise exception 'Peserta tidak ditemukan di Tempat Sampah'; end if;
  delete from public.dm_lead_sampah where sumber='pendaftaran' and source_id=p_id::text;
  return json_build_object('berhasil',true,'nama',coalesce(s.snapshot->>'nama','(tanpa nama)'));
end $function$;

revoke execute on function public.admin_update_after_sales(bigint,jsonb) from public,anon;
revoke execute on function public.admin_hapus_after_sales(bigint) from public,anon;
revoke execute on function public.admin_daftar_sampah_after_sales() from public,anon;
revoke execute on function public.admin_pulihkan_after_sales(bigint) from public,anon;
grant execute on function public.admin_update_after_sales(bigint,jsonb) to authenticated;
grant execute on function public.admin_hapus_after_sales(bigint) to authenticated;
grant execute on function public.admin_daftar_sampah_after_sales() to authenticated;
grant execute on function public.admin_pulihkan_after_sales(bigint) to authenticated;


create or replace function public.admin_ringkasan()
returns json language plpgsql security definer set search_path=public
as $function$
begin
  if lower(coalesce(auth.jwt()->>'email','')) not in ('abdulaziez.nashir@gmail.com','mahkota.to3@gmail.com','mahkota.to15@gmail.com') then raise exception 'Akses khusus admin'; end if;
  return json_build_object(
    'murid_diterima',(select count(*) from public.pendaftaran p where p.status='diterima' and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)),
    'belum_gelombang',(select count(*) from public.pendaftaran p where p.status='diterima' and p.gelombang is null and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)),
    'permintaan_keluar',(select count(*) from public.permintaan_keluar where diputuskan_at is null),
    'permintaan_ganti',(select count(*) from public.permintaan_ganti where diputuskan_at is null),
    'usulan_jadwal',(select count(*) from public.usulan_jadwal where diputuskan_at is null)
  );
end $function$;

create or replace function public.admin_ringkasan_lengkap()
returns json language plpgsql security definer set search_path=public
as $function$
declare hasil json;
begin
  if lower(coalesce(auth.jwt()->>'email','')) <> 'abdulaziez.nashir@gmail.com' then raise exception 'Hanya admin yang boleh membuka ringkasan'; end if;
  select json_build_object(
    'murid_diterima',(select count(*) from public.pendaftaran p where p.status='diterima' and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)),
    'murid_tanpa_gelombang',(select count(*) from public.pendaftaran p where p.status='diterima' and p.gelombang is null and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)),
    'murid_jeda',(select count(*) from public.pendaftaran p where p.status='diterima' and p.jeda_sejak is not null and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)),
    'permintaan_keluar',(select count(*) from public.permintaan_keluar where diputuskan_at is null),
    'permintaan_ganti',(select count(*) from public.permintaan_ganti where diputuskan_at is null),
    'usulan_jadwal',(select count(*) from public.usulan_jadwal where diputuskan_at is null),
    'pengajar_aktif',(select count(*) from public.pengajar where aktif=true)
  ) into hasil;
  return hasil;
end $function$;
