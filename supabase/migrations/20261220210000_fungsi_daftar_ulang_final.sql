-- Definisi LENGKAP fungsi daftar ulang / riwayat pendaftaran / rincian omset (sudah diterapkan di Supabase lewat
-- migrasi 'ubah_invoice_daftar_ulang', 'daftar_ulang_terbuka_bukti', 'daftar_ulang_lengkapi_data_dasar',
-- 'daftar_ulang_riwayat_pendaftaran', 'owner_omset_rincian', 'status_token_tampilkan_diskon', 'perbaikan_review_invoice_dan_riwayat').
-- Semua idempotent (create or replace) dan memeriksa email admin/owner pemanggil.
alter table public.pendaftaran add column if not exists potongan_rp bigint not null default 0;
alter table public.pendaftaran add column if not exists catatan_diskon text;

-- Aturan satu email satu pendaftaran 'diterima' hanya untuk pendaftaran pertama (bukan daftar ulang).
drop index if exists public.pendaftaran_satu_diterima_per_email;
create unique index pendaftaran_satu_diterima_per_email
  on public.pendaftaran (lower(email)) where status = 'diterima' and dihapus_at is null and daftar_ulang_dari is null;

create or replace function public.admin_ubah_invoice_daftar_ulang(p_id bigint, p_bank text default null, p_potongan bigint default null, p_catatan text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare
  me text := lower(coalesce(auth.jwt()->>'email',''));
  r public.pendaftaran;
  v_normal bigint; v_pot bigint; v_total bigint; v_bank text; v_cat text; v_ring text;
begin
  if me not in ('abdulaziez.nashir@gmail.com','muhidris632@gmail.com','mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh mengubah invoice';
  end if;
  select * into r from public.pendaftaran
   where id=p_id and daftar_ulang_dari is not null and status in ('menunggu_bayar','menunggu_verifikasi') for update;
  if not found then raise exception 'Invoice tidak ditemukan atau sudah diverifikasi'; end if;

  v_bank := coalesce(nullif(trim(p_bank),''), r.bank_pembayaran);
  if v_bank not in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI') then raise exception 'Pilih rekening tujuan transfer'; end if;

  if p_potongan is null then
    v_total := r.total; v_pot := coalesce(r.potongan_rp,0); v_cat := r.catatan_diskon;
    v_normal := v_total + v_pot;
  else
    if r.status = 'menunggu_verifikasi' and p_potongan <> coalesce(r.potongan_rp,0) then
      raise exception 'Bukti transfer sudah masuk, nominal tidak bisa diubah. Verifikasi dulu atau minta peserta transfer ulang.';
    end if;
    v_normal := (case lower(r.kelas)
      when 'silver' then case when r.durasi=3 then 175000*3 else 199000 end
      when 'gold' then case when r.durasi=3 then 307000*3 else 349000 end
      when 'platinum' then case when r.durasi=3 then 439000*3 else 499000 end end) * greatest(coalesce(r.peserta,1),1);
    if v_normal is null then raise exception 'Paket invoice belum valid'; end if;
    v_pot := p_potongan;
    if v_pot < 0 then raise exception 'Potongan tidak boleh minus'; end if;
    if v_pot > v_normal - 10000 then raise exception 'Potongan terlalu besar (sisa tagihan minimal Rp 10.000)'; end if;
    v_total := v_normal - v_pot;
    v_cat := nullif(left(trim(coalesce(p_catatan,'')),120),'');
  end if;

  v_ring := r.ringkasan;
  if v_ring is not null then
    v_ring := regexp_replace(v_ring,'Total pembayaran: Rp [0-9]+','Total pembayaran: Rp '||v_total);
    v_ring := regexp_replace(v_ring,'Rekening tujuan transfer: [^'||chr(10)||']+','Rekening tujuan transfer: '||v_bank);
  end if;

  update public.pendaftaran set bank_pembayaran=v_bank, potongan_rp=v_pot, catatan_diskon=v_cat, total=v_total, ringkasan=v_ring
   where id=p_id;
  return json_build_object('berhasil',true,'id',p_id,'total',v_total,'harga_normal',v_normal,'potongan_rp',v_pot,'catatan_diskon',v_cat,'bank_pembayaran',v_bank);
end $$;
revoke all on function public.admin_ubah_invoice_daftar_ulang(bigint,text,bigint,text) from public, anon;
grant execute on function public.admin_ubah_invoice_daftar_ulang(bigint,text,bigint,text) to authenticated;

create or replace function public.admin_riwayat_pendaftaran(p_id bigint)
returns json language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt()->>'email','')); r public.pendaftaran; v json;
begin
  if me not in ('abdulaziez.nashir@gmail.com','muhidris632@gmail.com','mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka riwayat pendaftaran';
  end if;
  select * into r from public.pendaftaran where id=p_id;
  if not found then raise exception 'Pendaftaran tidak ditemukan'; end if;
  select coalesce(json_agg(json_build_object(
      'id',u.id,'ini',(u.id=p_id),'dari',u.daftar_ulang_dari,'status',u.status,'tipe',case when u.daftar_ulang_dari is not null then 'Daftar ulang' else 'Pendaftaran awal' end,
      'kelas',u.kelas,'durasi',u.durasi,'periode_label',u.periode_label,'gelombang',u.gelombang,
      'total',u.total,'potongan_rp',u.potongan_rp,'catatan_diskon',u.catatan_diskon,
      'mulai',u.tanggal_halaqah,'berakhir',u.periode_berakhir,'lunas_at',u.lunas_at,'dibuat_at',u.dibuat_at
    ) order by coalesce(u.tanggal_halaqah, u.dibuat_at::date), u.id),'[]'::json) into v
  from public.pendaftaran u
  where lower(u.email)=lower(r.email) and lower(trim(u.nama))=lower(trim(r.nama))
    and u.dihapus_at is null and u.status in ('diterima','menunggu_bayar','menunggu_verifikasi');
  return v;
end $$;
revoke all on function public.admin_riwayat_pendaftaran(bigint) from public, anon;
grant execute on function public.admin_riwayat_pendaftaran(bigint) to authenticated;

create or replace function public.owner_omset_rincian(p_mulai date, p_akhir date, p_jenis text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_variable
declare tz constant text := 'Asia/Jakarta'; hasil json;
begin
  perform public.admin_ringkasan_lengkap();   -- hanya Owner; fungsi ini melempar error bila bukan
  if p_mulai is null or p_akhir is null or p_akhir < p_mulai or p_akhir - p_mulai > 400 then raise exception 'Rentang tanggal belum valid'; end if;
  with
  dml as (
    select l.nama, wa_kanon(l.hp) w, coalesce(l.nominal,0) nominal, l.tanggal_closing tgl,
           case when l.tipe_customer ilike '%lama%' then 'daftar_ulang' else 'baru' end jenis,
           l.kelas, l.durasi, l.program, l.pic_email,
           coalesce(l.pendaftaran_id, (select max(p.id) from pendaftaran p where wa_kanon(p.wa)=wa_kanon(l.hp) and p.status='diterima' and p.dihapus_at is null)) pid,
           'Deal Maker' via
    from deal_maker_lead l where l.status_closing='Closing' and l.tanggal_closing is not null
  ),
  web as (
    select p.nama, wa_kanon(p.wa) w, p.total nominal, (p.lunas_at at time zone tz)::date tgl,
           case when p.daftar_ulang_dari is not null then 'daftar_ulang' else 'baru' end jenis,
           p.kelas, p.durasi, p.program, null::text pic_email, p.id pid,
           case when p.sumber='daftar' then 'Website' else 'Admin' end via
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total,0)>0
      and not exists (select 1 from dml d where d.w=wa_kanon(p.wa) and d.w<>''
          and (p.daftar_ulang_dari is null or (d.jenis='daftar_ulang' and abs(d.tgl-(p.lunas_at at time zone tz)::date)<=14)))
  ),
  semua as (select * from dml union all select * from web)
  select coalesce(json_agg(json_build_object('nama',s.nama,'nominal',s.nominal,'tanggal',s.tgl,'jenis',s.jenis,
      'kelas',s.kelas,'durasi',s.durasi,'program',s.program,'pendaftaran_id',s.pid,'via',s.via,
      'dealmaker',(select dp.nama from deal_maker_pic dp where lower(dp.email)=lower(s.pic_email) limit 1)
    ) order by s.tgl desc, s.nama),'[]'::json) into hasil
  from semua s
  where s.tgl between p_mulai and p_akhir and (p_jenis is null or s.jenis=p_jenis);
  return hasil;
end $$;
revoke all on function public.owner_omset_rincian(date,date,text) from public, anon;
grant execute on function public.owner_omset_rincian(date,date,text) to authenticated;

create or replace function public.admin_daftar_ulang_terbuka(p_lama bigint)
returns json language plpgsql security definer set search_path to 'public' as $$
declare r public.pendaftaran;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar ulang';
  end if;
  select * into r from public.pendaftaran u
   where u.daftar_ulang_dari = p_lama
     and (u.status = 'menunggu_verifikasi' or (u.status = 'menunggu_bayar' and u.batas_bayar >= now()))
   order by u.dibuat_at desc, u.id desc limit 1;
  if not found then return null; end if;
  return json_build_object(
    'id', r.id, 'status', r.status, 'token', r.token_pembayaran, 'total', r.total,
    'periode_label', r.periode_label, 'gelombang', r.gelombang, 'tanggal_mulai', r.tanggal_halaqah,
    'tanggal_berakhir', r.periode_berakhir, 'durasi', r.durasi, 'peserta', r.peserta,
    'bank_pembayaran', r.bank_pembayaran, 'bukti_at', r.bukti_at, 'batas_bayar', r.batas_bayar,
    'potongan_rp', r.potongan_rp, 'catatan_diskon', r.catatan_diskon,
    'bukti_path', r.bukti_path, 'bukti_nama', r.bukti_nama
  );
end;
$$;

create or replace function public.status_pendaftaran_token(p_token uuid)
returns json language plpgsql security definer set search_path to 'public' as $function$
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
    'bank_pembayaran',r.bank_pembayaran,'pic_nama',pic.nama,'wa_admin',coalesce(pic.wa,'6285727533000'),
    'potongan_rp',r.potongan_rp,'catatan_diskon',r.catatan_diskon
  );
end
$function$;

create or replace function public.admin_buat_daftar_ulang(p_id bigint, p_data jsonb)
returns json language plpgsql security definer set search_path to 'public' as $function$
declare
  me text := lower(coalesce(auth.jwt()->>'email',''));
  lama public.pendaftaran;
  g_awal public.jadwal_gelombang;
  g_akhir public.jadwal_gelombang;
  v_durasi integer; v_periode text; v_kode text; v_awal_n integer; v_akhir_n integer;
  v_lama_sampai date; v_paling_awal date; v_jam time; v_hari text; v_bank text; v_jk text;
  v_total bigint; v_peserta integer; v_program text; v_kelas text;
  v_token uuid := gen_random_uuid(); v_ringkasan text; v_id bigint; v_existing public.pendaftaran;
begin
  if me not in ('abdulaziez.nashir@gmail.com','muhidris632@gmail.com','mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuat daftar ulang';
  end if;
  if p_id is null or p_data is null then raise exception 'Data peserta atau pilihan daftar ulang kosong'; end if;
  perform pg_advisory_xact_lock(p_id);

  select * into lama from public.pendaftaran p
  where p.id=p_id and p.status='diterima'
    and not exists(select 1 from public.dm_lead_sampah s where s.sumber='pendaftaran' and s.source_id=p.id::text)
  for update;
  if not found then raise exception 'Peserta aktif tidak ditemukan'; end if;

  v_jk := case lower(coalesce(lama.jenis_kelamin,'')) when 'l' then 'L' when 'laki-laki' then 'L' when 'p' then 'P' when 'perempuan' then 'P' else null end;
  if v_jk is null then
    v_jk := upper(trim(coalesce(p_data->>'jenis_kelamin','')));
    if v_jk not in ('L','P') then raise exception 'Jenis kelamin peserta belum diisi.'; end if;
  end if;
  v_hari := nullif(trim(lama.hari_diminta),'');
  if coalesce(v_hari,'') not in ('weekday','weekend') then
    v_hari := lower(trim(coalesce(p_data->>'hari_diminta','')));
    if v_hari not in ('weekday','weekend') then raise exception 'Hari belajar belum diisi.'; end if;
  end if;

  v_peserta := coalesce(nullif(p_data->>'peserta','')::integer, lama.peserta, 1);
  if v_peserta not between 1 and 10 then v_peserta := 1; end if;
  v_program := coalesce(nullif(trim(lama.program),''),nullif(substring(lama.ringkasan from 'Program: ([^' || chr(10) || ']+)'),''));
  v_kelas := lower(trim(coalesce(lama.kelas,'')));
  if coalesce(v_kelas,'') not in ('silver','gold','platinum') then raise exception 'Paket peserta belum valid'; end if;

  select * into v_existing from public.pendaftaran u
  where u.daftar_ulang_dari=p_id and u.status='menunggu_bayar' and u.batas_bayar>=now()
  order by u.dibuat_at desc,u.id desc limit 1;
  if found then
    if v_existing.token_pembayaran is null then
      raise exception 'Order daftar ulang sudah ada, tetapi tautan pembayarannya perlu dibantu admin';
    end if;
    return json_build_object('berhasil',true,'existing',true,'id',v_existing.id,'token',v_existing.token_pembayaran,
      'total',v_existing.total,'periode_label',v_existing.periode_label,'gelombang',v_existing.gelombang,
      'tanggal_mulai',v_existing.tanggal_halaqah,'tanggal_berakhir',v_existing.periode_berakhir);
  end if;
  if exists (select 1 from public.pendaftaran u where u.daftar_ulang_dari=p_id and (u.status='menunggu_verifikasi' or u.status='diterima')) then
    raise exception 'Daftar ulang sebelumnya sedang diverifikasi atau sudah diterima. Lanjutkan dari data After Sales terbaru.';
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
      v_akhir_n := coalesce(nullif(substring(lama.periode_label from '-3BLN-P([0-9]+)'),'')::integer, v_awal_n + greatest(coalesce(lama.durasi,1),1) - 1);
      select max(j.berakhir) into v_lama_sampai from public.jadwal_gelombang j
      where j.periode='P'||v_akhir_n and (lama.gelombang is null or j.kode=lama.gelombang);
    end if;
    if v_lama_sampai is null then
      v_lama_sampai := (coalesce(lama.tanggal_halaqah,lama.masuk_grup_at::date,lama.lunas_at::date,current_date)
        + make_interval(months=>greatest(coalesce(lama.durasi,1),1)) - interval '1 day')::date;
    end if;
  end if;
  v_paling_awal := greatest(current_date,v_lama_sampai+1);
  if g_awal.mulai < v_paling_awal then raise exception 'Gelombang harus dimulai setelah durasi peserta saat ini berakhir'; end if;

  v_awal_n := nullif(substring(g_awal.periode from 'P([0-9]+)'),'')::integer;
  if v_awal_n is null then raise exception 'Format periode belum benar'; end if;
  v_akhir_n := v_awal_n + v_durasi - 1;
  select * into g_akhir from public.jadwal_gelombang where periode='P'||v_akhir_n and kode=v_kode;
  if not found then raise exception 'Jadwal akhir untuk durasi yang dipilih belum tersedia'; end if;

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

  update public.pendaftaran set
    jenis_kelamin = case when lower(coalesce(jenis_kelamin,'')) in ('l','p','laki-laki','perempuan') then jenis_kelamin else v_jk end,
    hari_diminta = case when coalesce(hari_diminta,'') in ('weekday','weekend') then hari_diminta else v_hari end,
    jam_diminta = coalesce(jam_diminta, v_jam)
  where id=p_id;

  v_ringkasan := concat(
    'Nama: ',lama.nama,E'\n','Email: ',lama.email,E'\n','Nomor WhatsApp: ',lama.wa,E'\n',
    'Jenis pendaftar: Peserta berulang',E'\n','Program: ',v_program,E'\n','Paket: ',v_kelas,E'\n',
    'Periode: P',v_awal_n,case when v_durasi=3 then '-3BLN-P'||v_akhir_n else '' end,E'\n',
    'Gelombang: ',case when v_kode='gelombang_1' then 'Gelombang 1' else 'Gelombang 2' end,E'\n',
    'Tanggal mulai: ',g_awal.mulai,E'\n','Durasi: ',v_durasi,' bulan',E'\n','Hari belajar: ',v_hari,E'\n',
    'Jam mulai: ',to_char(v_jam,'HH24:MI'),E'\n','Jumlah peserta: ',v_peserta,E'\n',
    'Total pembayaran: Rp ',v_total,E'\n','Rekening tujuan transfer: ',v_bank,E'\n','Jenis transaksi: daftar ulang');

  insert into public.pendaftaran (
    email,nama,jenis_kelamin,usia,kota,wa,kelas,durasi,peserta,total,ringkasan,status,batas_bayar,dibuat_at,
    tanggal_lahir,tanggal_halaqah,hari_diminta,jam_diminta,gelombang,sumber,pengampu_nama,tipe_pendaftar,periode_label,program,
    dealmaker_email,metode_pembayaran,bank_pembayaran,periode_berakhir,daftar_ulang_dari,token_pembayaran
  ) values (
    lama.email,lama.nama,v_jk,lama.usia,lama.kota,lama.wa,v_kelas,v_durasi,v_peserta,v_total,
    v_ringkasan,'menunggu_bayar',now()+interval '24 hours',now(),
    lama.tanggal_lahir,g_awal.mulai,v_hari,v_jam,v_kode,'admin',lama.pengampu_nama,'repeat',
    'P'||v_awal_n||case when v_durasi=3 then '-3BLN-P'||v_akhir_n else '' end,v_program,
    null,'non_tunai',v_bank,g_akhir.berakhir,p_id,v_token
  ) returning id into v_id;

  return json_build_object('berhasil',true,'id',v_id,'token',v_token,'total',v_total,
    'periode_label','P'||v_awal_n||case when v_durasi=3 then '-3BLN-P'||v_akhir_n else '' end,
    'gelombang',v_kode,'tanggal_mulai',g_awal.mulai,'tanggal_berakhir',g_akhir.berakhir);
end
$function$;
