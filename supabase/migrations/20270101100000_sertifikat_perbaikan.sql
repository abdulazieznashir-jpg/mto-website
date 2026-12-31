-- Perbaikan sertifikat juz (hasil tinjauan kode):
-- 1) tanda tangan guru disalin ke tiap sertifikat, jadi sertifikat lama tidak berubah saat guru mengganti tanda tangannya;
-- 2) halaman_sebelum tetap kosong bila pencapaian tidak disentuh, jadi pembatalan tidak menghapus pencapaian dari jalur lain;
-- 3) sertifikat tidak bisa terbit tanpa tanda tangan Pembina.
alter table public.sertifikat add column ttd_guru text;

create or replace function public._sertifikat_lengkap(s public.sertifikat) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select public._sertifikat_ringkas(s) || jsonb_build_object('kode', s.kode,
    'ttd_founder', (select png from public.sertifikat_ttd where public.staf_owner(email)), 'ttd_guru', s.ttd_guru)
$$;

create or replace function public.guru_sertifikat_buat(p_kelas_id bigint, p_juz integer, p_predikat text, p_nama text, p_ttd text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  k public.kelas_murid := public._kelas_boleh_ubah(p_kelas_id);
  g public.pengajar; s public.sertifikat; nm text := btrim(regexp_replace(coalesce(p_nama, ''), '\s+', ' ', 'g'));
  awal text; urut integer; pe text; lama smallint;
begin
  select * into g from public.pengajar where lower(email) = lower(k.pengajar_email);
  if not found or not g.aktif then raise exception 'Akun pengajar tidak aktif.'; end if;
  if p_juz is null or p_juz not between 1 and 30 then raise exception 'Pilih juz 1 sampai 30.'; end if;
  if p_predikat is null or p_predikat not in ('Mumtaz', 'Jayyid Jiddan', 'Jayyid') then raise exception 'Sertifikat hanya untuk predikat Jayyid ke atas.'; end if;
  if length(nm) not between 3 and 60 or nm ~ '[<>[:cntrl:]]' then raise exception 'Nama di sertifikat harus 3 sampai 60 huruf.'; end if;

  -- Guru menandatangani sendiri; Pembina yang membuat atas nama guru tidak bisa mengisi tanda tangan guru.
  if nullif(p_ttd, '') is not null and me = lower(k.pengajar_email) and not public.staf_owner(me) then
    if length(p_ttd) > 80000 or p_ttd !~ '^data:image/png;base64,[A-Za-z0-9+/]+=*$' then raise exception 'Tanda tangan tidak terbaca. Coba lagi.'; end if;
    insert into public.sertifikat_ttd (email, png) values (me, p_ttd) on conflict (email) do update set png = excluded.png, diubah_at = now();
  end if;
  if me = lower(k.pengajar_email) and not exists (select 1 from public.sertifikat_ttd where email = me) then raise exception 'Isi tanda tangan Anda dulu.'; end if;

  if not exists (select 1 from public.sertifikat_ttd where public.staf_owner(email)) then raise exception 'Tanda tangan Pembina belum tersimpan. Hubungi Pembina.'; end if;

  awal := 'MTO/TFZ/' || lpad(p_juz::text, 2, '0') || '/' || coalesce(k.gelombang, '') || k.periode || '/';
  perform pg_advisory_xact_lock(hashtext('sertifikat')); -- nomor urut dan "satu per juz" tidak boleh balapan
  if exists (select 1 from public.sertifikat where lower(peserta_email) = lower(k.peserta_email) and juz = p_juz and status = 'terbit') then
    raise exception 'Murid ini sudah punya sertifikat Juz %.', p_juz;
  end if;
  select coalesce(max(substr(nomor, length(awal) + 1)::integer), 0) + 1 into urut from public.sertifikat where left(nomor, length(awal)) = awal;

  -- Pencapaian murid ikut terisi penuh (20 halaman); nilai lama disimpan supaya bisa dikembalikan bila dibatalkan.
  select email into pe from public.peserta where lower(email) = lower(k.peserta_email);
  if pe is not null then
    select halaman into lama from public.progres_juz where email = pe and juz = p_juz;
    lama := coalesce(lama, 0);
    insert into public.progres_juz (email, juz, halaman, diperbarui_at) values (pe, p_juz, 20, now())
      on conflict (email, juz) do update set halaman = 20, diperbarui_at = now();
  end if;

  insert into public.sertifikat (kode, nomor, kelas_id, peserta_email, nama, juz, predikat, pengajar_email, pengajar_nama, tanggal, halaman_sebelum, dibuat_oleh, ttd_guru)
  values (substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), awal || lpad(urut::text, 3, '0'), k.id, lower(k.peserta_email), nm, p_juz, p_predikat,
    lower(k.pengajar_email), g.nama, (now() at time zone 'Asia/Jakarta')::date, lama, me,
    (select png from public.sertifikat_ttd where email = lower(k.pengajar_email)))
  returning * into s;
  return public._sertifikat_lengkap(s);
end $$;
