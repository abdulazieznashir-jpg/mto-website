-- Pendaftaran yang sudah dipindah ke Tempat Sampah tidak lagi dihitung sebagai "terkonfirmasi".
--
-- Masalah: Tempat Sampah hanya mencatat salinan di dm_lead_sampah, baris di pendaftaran tetap berstatus
-- 'diterima'. Akibatnya indeks unik pendaftaran_satu_diterima_per_email dan pemeriksaan di
-- dm_verifikasi_bukti masih menghitung baris yang sudah dibuang, sehingga pendaftaran baru dengan email yang
-- sama tidak bisa dikonfirmasi.
--
-- Perbaikan: kolom dihapus_at menandai baris yang ada di Tempat Sampah. Aturan "satu email, satu pendaftaran
-- terkonfirmasi" hanya berlaku untuk baris yang belum dibuang. Memulihkan baris yang bentrok memberi pesan jelas.
-- Tidak ada DROP kolom atau tabel, dan status pendaftaran tidak diubah.

alter table public.pendaftaran add column if not exists dihapus_at timestamptz;

-- Tandai baris yang saat ini berada di Tempat Sampah.
update public.pendaftaran p
set dihapus_at = s.dihapus_at
from public.dm_lead_sampah s
where s.sumber = 'pendaftaran' and s.source_id = p.id::text and p.dihapus_at is null;

drop index if exists public.pendaftaran_satu_diterima_per_email;
create unique index pendaftaran_satu_diterima_per_email
  on public.pendaftaran (lower(email))
  where status = 'diterima' and dihapus_at is null;

-- Hapus peserta After Sales: catat ke Tempat Sampah dan tandai barisnya.
create or replace function public.admin_hapus_after_sales(p_id bigint)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); p public.pendaftaran;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh menghapus peserta';
  end if;
  select * into p from public.pendaftaran where id = p_id and status = 'diterima';
  if not found then raise exception 'Peserta After Sales tidak ditemukan'; end if;
  insert into public.dm_lead_sampah (sumber, source_id, dealmaker_email, snapshot, dihapus_oleh)
  values ('pendaftaran', p.id::text, coalesce(p.dealmaker_email, ''), to_jsonb(p), me)
  on conflict (sumber, source_id) do nothing;
  update public.pendaftaran set dihapus_at = coalesce(dihapus_at, now()) where id = p_id;
  return json_build_object('berhasil', true, 'nama', p.nama);
end
$function$;

-- Pulihkan peserta After Sales: ditolak dengan pesan jelas bila email itu sudah punya pendaftaran terkonfirmasi lain.
create or replace function public.admin_pulihkan_after_sales(p_id bigint)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  s public.dm_lead_sampah;
  lain bigint;
  mail text;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh memulihkan peserta';
  end if;
  select * into s from public.dm_lead_sampah where sumber = 'pendaftaran' and source_id = p_id::text;
  if not found then raise exception 'Peserta tidak ditemukan di Tempat Sampah'; end if;
  begin
    update public.pendaftaran set dihapus_at = null where id = p_id;
  exception when unique_violation then
    select p.email into mail from public.pendaftaran p where p.id = p_id;
    select q.id into lain from public.pendaftaran q
      where lower(q.email) = lower(mail) and q.status = 'diterima' and q.dihapus_at is null and q.id <> p_id
      order by q.id limit 1;
    raise exception 'Tidak bisa dipulihkan: email % sudah punya pendaftaran terkonfirmasi (ID %). Pindahkan yang itu ke Tempat Sampah dulu.', mail, lain;
  end;
  delete from public.dm_lead_sampah where sumber = 'pendaftaran' and source_id = p_id::text;
  return json_build_object('berhasil', true, 'nama', coalesce(s.snapshot ->> 'nama', '(tanpa nama)'));
end
$function$;

-- Pindahkan lead ke Tempat Sampah (sisi Deal Maker): untuk pendaftaran, tandai juga barisnya.
create or replace function public.dm_pindahkan_ke_sampah(p_sumber text, p_id text)
returns json
language plpgsql
security definer
set search_path to 'public'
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
  if p_sumber = 'pendaftaran' then
    update public.pendaftaran set dihapus_at = coalesce(dihapus_at, now()) where id::text = p_id;
  end if;
  return json_build_object('berhasil', inserted_count = 1, 'sudah_ada', inserted_count = 0);
end
$function$;

-- Pulihkan lead dari Tempat Sampah (sisi Deal Maker): pendaftaran yang bentrok ditolak dengan pesan jelas.
create or replace function public.dm_pulihkan_dari_sampah(p_sumber text, p_id text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r public.dm_lead_sampah;
  lain bigint;
  mail text;
begin
  if auth.uid() is null or not public.dm_izin(me) then
    raise exception 'Akses khusus Deal Maker dan Owner';
  end if;
  select * into r from public.dm_lead_sampah where sumber = p_sumber and source_id = p_id;
  if not found then raise exception 'Lead tidak ada di Tempat Sampah'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and lower(coalesce(r.dealmaker_email, '')) <> me then
    raise exception 'Lead ini bukan tanggung jawab Anda';
  end if;
  if p_sumber = 'pendaftaran' then
    begin
      update public.pendaftaran set dihapus_at = null where id::text = p_id;
    exception when unique_violation then
      select p.email into mail from public.pendaftaran p where p.id::text = p_id;
      select q.id into lain from public.pendaftaran q
        where lower(q.email) = lower(mail) and q.status = 'diterima' and q.dihapus_at is null and q.id::text <> p_id
        order by q.id limit 1;
      raise exception 'Tidak bisa dipulihkan: email % sudah punya pendaftaran terkonfirmasi (ID %). Pindahkan yang itu ke Tempat Sampah dulu.', mail, lain;
    end;
  end if;
  delete from public.dm_lead_sampah where sumber = p_sumber and source_id = p_id;
  return json_build_object('berhasil', true, 'nama', coalesce(r.snapshot ->> 'nama', '(tanpa nama)'));
end
$function$;

-- Verifikasi bukti: pendaftaran di Tempat Sampah tidak lagi menghalangi.
create or replace function public.dm_verifikasi_bukti(p_id bigint)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r public.pendaftaran;
  lain public.pendaftaran;
  kurang text[];
begin
  if not public.dm_izin(me) and me not in ('mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Akses khusus Deal Maker dan Owner';
  end if;
  select * into r from public.pendaftaran where id = p_id;
  if not found then raise exception 'Pendaftar tidak ditemukan'; end if;
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com')
     and lower(coalesce(r.dealmaker_email, '')) <> me then
    raise exception 'Pendaftar ini bukan lead Anda';
  end if;
  if r.status <> 'menunggu_verifikasi' then
    raise exception 'Bukti transfer tidak sedang menunggu verifikasi';
  end if;
  kurang := public.after_sales_kurang(r);
  if coalesce(array_length(kurang, 1), 0) > 0 then
    raise exception 'Data belum lengkap, belum bisa dikirim ke After Sales. Belum diisi: %', array_to_string(kurang, ', ');
  end if;
  select * into lain from public.pendaftaran
    where lower(email) = lower(r.email) and status = 'diterima' and dihapus_at is null and id <> p_id
    order by id limit 1;
  if found then
    raise exception 'Email % sudah punya pendaftaran yang terkonfirmasi (ID %). Satu email hanya boleh satu pendaftaran terkonfirmasi.', r.email, lain.id;
  end if;
  update public.pendaftaran set status = 'diterima', diterima_at = now() where id = p_id;
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values ('bukti_valid', 'Bukti transfer diverifikasi',
          r.nama || ' · ' || coalesce(r.kelas, '-') || ' · diverifikasi oleh ' || me || ', siap dikonfirmasi lunas',
          p_id::text, 'mahkota.to3@gmail.com');
  return json_build_object('id', p_id, 'status', 'diterima');
end
$function$;
