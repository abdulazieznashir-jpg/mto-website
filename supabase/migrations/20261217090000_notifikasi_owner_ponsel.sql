-- Notifikasi HP untuk Pembina (owner): admin absen masuk, pengajuan izin/cuti admin, kontak/chat masuk (tombol WA, formulir),
-- pertanyaan chatbot, dan formulir pendaftaran. Setiap notifikasi membawa tautan (kolom url) yang membuka lead terkait.
-- Memakai jalur yang sudah ada: insert ke notifikasi_admin -> trigger _push_notifikasi_admin -> edge function push-kirim.
-- Catatan: saat impor massal ke pendaftaran/kontak_masuk, nonaktifkan trigger notif_pendaftar_baru dan notif_owner_kontak dulu.

alter table public.notifikasi_admin add column if not exists url text;

create or replace function public._push_notifikasi_admin()
returns trigger language plpgsql security definer set search_path to 'public', 'extensions' as $$
declare r text; emails text[];
begin
  select rahasia into r from push_kunci where id = 1;
  if r is null then return new; end if;
  emails := array['abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com'];
  if new.penerima is not null and new.penerima <> '' and new.penerima <> 'semua' then emails := array[lower(new.penerima)]; end if;
  perform net.http_post(
    url := 'https://bvltmjurkgnzmwtgdaic.supabase.co/functions/v1/push-kirim',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-rahasia', r),
    body := jsonb_build_object('emails', to_jsonb(emails), 'judul', coalesce(new.judul, 'Notifikasi Mahkota'), 'isi', coalesce(new.isi, ''),
                               'url', coalesce(nullif(new.url, ''), '/admin#notifikasi')));
  return new;
exception when others then
  return new; -- push tidak boleh menggagalkan penyimpanan notifikasi
end $function$;

-- Nama PIC untuk isi notifikasi.
create or replace function public._nama_pic(p_email text) returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce((select nama from staf where lower(email) = lower(p_email) limit 1), nullif(split_part(coalesce(p_email, ''), '@', 1), ''), 'belum ada PIC');
$$;

-- 1. Formulir pendaftaran: PIC (seperti sebelumnya, kini dengan tautan) dan salinan untuk Pembina.
create or replace function public.trg_notif_pendaftar_baru()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare pic text := lower(coalesce(new.dealmaker_email, 'muhidris632@gmail.com')); owner text := 'abdulaziez.nashir@gmail.com'; ket text;
begin
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('pendaftar_baru', 'Pendaftar baru', coalesce(new.nama, '(tanpa nama)') || coalesce(' · ' || new.kelas, ''), new.id::text, pic,
          '/admin?lead=pendaftaran:' || new.id || '#dealmaker');
  if pic <> owner then
    ket := coalesce(new.nama, '(tanpa nama)') || coalesce(' · ' || new.kelas, '') || ' · PIC ' || public._nama_pic(pic);
    insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
    values ('lead_formulir', 'Formulir pendaftaran masuk', ket, new.id::text, owner,
            '/admin?lead=pendaftaran:' || new.id || '&pic=' || pic || '#dealmaker');
  end if;
  return new;
end $$;

-- 2. Kontak masuk (tombol WhatsApp / formulir kontak) -> Pembina.
create or replace function public.trg_notif_owner_kontak()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare pic text := lower(coalesce(new.dealmaker_email, ''));
begin
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('lead_chat', 'Chat / kontak masuk',
          coalesce(new.nama, '(tanpa nama)') || coalesce(' · ' || new.program, '') || coalesce(' · ' || new.kelas, '') || ' · PIC ' || public._nama_pic(pic),
          new.id::text, 'abdulaziez.nashir@gmail.com',
          '/admin?lead=kontak:' || new.id || case when pic <> '' then '&pic=' || pic else '' end || '#dealmaker');
  return new;
end $$;
drop trigger if exists notif_owner_kontak on public.kontak_masuk;
create trigger notif_owner_kontak after insert on public.kontak_masuk for each row execute function public.trg_notif_owner_kontak();

-- 3. Pertanyaan chatbot -> Pembina.
create or replace function public.trg_notif_owner_pertanyaan()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare pic text := lower(coalesce(new.dealmaker_email, ''));
begin
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('lead_chat', 'Pertanyaan chat masuk',
          coalesce(new.nama, 'Pengunjung') || coalesce(' · ' || left(new.ringkasan, 80), '') || ' · PIC ' || public._nama_pic(pic),
          new.id::text, 'abdulaziez.nashir@gmail.com',
          '/admin' || case when pic <> '' then '?pic=' || pic else '' end || '#dealmaker');
  return new;
end $$;
drop trigger if exists notif_owner_pertanyaan on public.lead_pertanyaan;
create trigger notif_owner_pertanyaan after insert on public.lead_pertanyaan for each row execute function public.trg_notif_owner_pertanyaan();

-- 4. Admin absen masuk (kecuali Pembina sendiri) -> Pembina.
create or replace function public.trg_notif_owner_absen_masuk()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare nama text; telat text := '';
begin
  if lower(new.email) = 'abdulaziez.nashir@gmail.com' or new.masuk_at is null then return new; end if;
  nama := public._nama_pic(new.email);
  if coalesce(new.selisih_masuk_menit, 0) > coalesce(new.toleransi_menit, 0) then telat := ' · terlambat ' || new.selisih_masuk_menit || ' menit'; end if;
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('absen_staf', nama || ' absen masuk', 'Pukul ' || to_char(new.masuk_at at time zone 'Asia/Jakarta', 'HH24.MI') || ' WIB' || telat,
          new.email || '|' || new.tanggal, 'abdulaziez.nashir@gmail.com', '/admin#notifikasi');
  return new;
end $$;
drop trigger if exists notif_owner_absen_masuk on public.absensi_staf;
create trigger notif_owner_absen_masuk after insert on public.absensi_staf for each row execute function public.trg_notif_owner_absen_masuk();

-- 5. Pengajuan izin/cuti/sakit staf -> Pembina.
create or replace function public.trg_notif_owner_pengajuan_absen()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('pengajuan_absen', public._nama_pic(new.email) || ' mengajukan ' || coalesce(new.jenis, 'izin'),
          to_char(new.tanggal_mulai, 'DD-MM-YYYY') || coalesce(' s.d. ' || to_char(new.tanggal_selesai, 'DD-MM-YYYY'), '') || coalesce(' · ' || left(new.alasan, 80), ''),
          new.id::text, 'abdulaziez.nashir@gmail.com', '/admin#notifikasi');
  return new;
end $$;
drop trigger if exists notif_owner_pengajuan_absen on public.pengajuan_absen;
create trigger notif_owner_pengajuan_absen after insert on public.pengajuan_absen for each row execute function public.trg_notif_owner_pengajuan_absen();
