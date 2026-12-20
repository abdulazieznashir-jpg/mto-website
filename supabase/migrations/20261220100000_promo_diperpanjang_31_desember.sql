-- Promo pendaftaran dijalankan lagi sampai 31 Desember 2026 23.59 WIB (keputusan pemilik, 20 Des 2026).
-- Harga promo: Silver 199rb, Gold 349rb, Platinum 499rb; paket 3 bulan 175rb/307rb/439rb. Setelah itu harga normal.
-- Dua fungsi database menerapkan batas promo dan harus sama dengan halaman (index.html, bimbingan-hafalan-30-juz.html,
-- chatadmin.html): daftar_pendaftaran (validasi total) dan jadikan_pendaftaran_dari_draf (harga dari draf).
-- Fungsi hidup tidak ada di repo untuk jadikan_pendaftaran_dari_draf, jadi ditambal di tempat; tiap penggantian dicek,
-- bila batas lama tidak ditemukan tepat satu kali, migrasi dibatalkan seluruhnya.
-- admin_daftar_lunas juga memuat tanggal 16 Des, tetapi itu batas lain (penanda data impor), sengaja tidak diubah.
do $m$
declare
  f regprocedure;
  d text; s text;
  daftar regprocedure[] := array['public.daftar_pendaftaran(jsonb)'::regprocedure, 'public.jadikan_pendaftaran_dari_draf(bigint)'::regprocedure];
begin
  foreach f in array daftar loop
    d := pg_get_functiondef(f);
    if (length(d) - length(replace(d, '2026-12-16 00:00:00+07', ''))) / length('2026-12-16 00:00:00+07') <> 1 then
      raise exception 'Batas promo lama tidak ditemukan tepat satu kali di %', f;
    end if;
    s := replace(d, '2026-12-16 00:00:00+07', '2027-01-01 00:00:00+07');
    s := replace(s, 'setelah 15 Desember 2026 23.59 WIB', 'setelah 31 Desember 2026 23.59 WIB');
    execute s;
  end loop;
end
$m$;
