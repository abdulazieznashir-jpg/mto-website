-- Modul bisa dibaca semua pengajar aktif, Pembina, serta HRD Fauzan dan Arifah (disetujui pemilik).
alter policy modul_baca on storage.objects using (bucket_id = 'modul' and (
  lower(auth.jwt() ->> 'email') in ('abdulaziez.nashir@gmail.com','fauzanzuh4@gmail.com','arifahharuskerja@gmail.com')
  or exists (select 1 from public.pengajar p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.aktif)));
