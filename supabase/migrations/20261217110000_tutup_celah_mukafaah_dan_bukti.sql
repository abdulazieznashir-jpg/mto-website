-- Temuan pemeriksaan keamanan 17 Des 2026.
-- 1. Fungsi bantu honor guru bisa dipanggil tanpa login (membuka nama murid, tarif, dan status bayar honor guru).
--    Hanya dipakai di dalam fungsi lain yang sudah memeriksa akses, jadi cukup dicabut dari pengunjung dan pengguna biasa.
revoke execute on function public._mukafaah_periode(text, text, text) from public, anon, authenticated;
revoke execute on function public._fee_kelas(bigint) from public, anon, authenticated;

-- 2. Hak lihat/hapus bukti transfer masih memakai akun lama Idris (mahkota.to3). Pindahkan ke Muhammad Idris.
drop policy if exists bukti_baca_pengelola on storage.objects;
create policy bukti_baca_pengelola on storage.objects for select to authenticated
  using (bucket_id = 'bukti-transfer'
         and lower(coalesce(auth.jwt() ->> 'email', '')) = any (array['abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com']));
drop policy if exists bukti_hapus_admin on storage.objects;
create policy bukti_hapus_admin on storage.objects for delete to authenticated
  using (bucket_id = 'bukti-transfer'
         and (public.dm_izin(lower(coalesce(auth.jwt() ->> 'email', '')))
              or lower(coalesce(auth.jwt() ->> 'email', '')) = 'muhidris632@gmail.com'));
