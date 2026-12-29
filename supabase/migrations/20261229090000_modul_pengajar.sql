-- Modul pengajar: bucket privat. Isi diunggah manual, tidak disimpan di repo.
-- Uji coba: hanya Ustadz Fauzan dan Owner yang bisa membaca. Tidak ada policy tulis.
insert into storage.buckets (id, name, public) values ('modul', 'modul', false) on conflict (id) do nothing;
create policy modul_baca on storage.objects for select to authenticated
  using (bucket_id = 'modul' and lower(auth.jwt() ->> 'email') in ('fauzanzuh4@gmail.com', 'abdulaziez.nashir@gmail.com'));
