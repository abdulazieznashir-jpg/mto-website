-- Akses baca modul ditambah untuk Ustadzah Feby dan Ustadzah Nura (disetujui pemilik).
alter policy modul_baca on storage.objects using (bucket_id = 'modul' and lower(auth.jwt() ->> 'email') in
  ('fauzanzuh4@gmail.com','abdulaziez.nashir@gmail.com','febyagilia22@gmail.com','nura.afiqah@gmail.com'));
