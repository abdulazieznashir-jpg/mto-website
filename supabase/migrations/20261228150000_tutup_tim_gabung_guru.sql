-- tim_gabung_guru tidak dipakai website lagi dan tidak memindahkan kelas_murid / mukafaah_bayar saat email guru diganti.
-- Jalur yang dipakai (tim_undang_pakai dan persetujuan klaim) memakai _tim_sambung_guru, yang memindahkan keduanya.
revoke execute on function public.tim_gabung_guru(text, text) from public, anon, authenticated;
