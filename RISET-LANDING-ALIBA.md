# Riset landing page Aliba Tahsin (`alibatahsin.html`)

Disusun 31 Desember 2026. Halaman sumber web **tidak bisa dibuka langsung** dari sesi ini (dibatasi jaringan).
Angka di bagian A berasal dari cuplikan hasil pencarian, jadi keyakinannya sedang. Bagian B dibaca langsung.

## A. Dasar keputusan desain (keyakinan sedang)

| Keputusan di halaman | Dasar | Sumber |
|---|---|---|
| Tulisan ringkas, kalimat pendek, kata sehari-hari; FAQ dilipat | Anjuran sekitar 363 kata untuk halaman edukasi; bahasa sederhana berkonversi lebih tinggi | https://unbounce.com/conversion-benchmark-report/education-conversion-rate/ |
| Manfaat, harga awal, dan tombol di layar pertama; testimoni tepat setelahnya | 57% waktu lihat di layar pertama, 74% di dua layar pertama | https://www.nngroup.com/articles/scrolling-and-attention/ |
| Enam testimoni, tidak lebih | Manfaat terbesar datang dari sekitar 5 ulasan pertama; ulasan yang terlalu sempurna dicurigai | https://spiegel.medill.northwestern.edu/star-ratings-and-review-content/ |
| Tidak menambah formulir di halaman; langsung ke formulir order yang ada | Jumlah kolom isian memengaruhi kemudahan lebih dari jumlah langkah | https://baymard.com/blog/checkout-flow-average-form-fields |
| Gambar kecil, tanpa pustaka tambahan | Batas baik: LCP 2,5 detik, INP 200 ms, CLS 0,1 | https://web.dev/articles/defining-core-web-vitals-thresholds |
| Emas #D4AF37 dipasangkan dengan biru tua dan krem | Palet "Regal Harbor": biru tua, #D4AF37, krem #F3E7C5; emas dan biru tua juga lazim di mushaf klasik (Blue Qur'an) | https://www.media.io/color-palette/gold-navy-blue-color-palette.html dan https://asia.si.edu/religion/quran/ |
| Tulisan tombol emas hitam, bukan putih (pilihan pemilik) | Batas kontras teks 4,5:1. Dihitung di atas #D4AF37: hitam = 9,99; biru tua = 4,98; putih = 2,10 | https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum |

Penilaian sendiri, tanpa sumber: contoh "beda satu huruf" di layar pertama, saran memilih paket di bawah harga, urutan bagian setelah testimoni.

## B. Asal isi halaman (dibaca langsung)

- Logo dan biru tua #004369: ALIBA Brand Identity (Google Drive). Oranye #FFA10B diganti emas atas permintaan pemilik. Huruf: SF Pro/Inter seperti website Mahkota, atas permintaan pemilik (bukan Poppins/Nunito Sans dari panduan).
- Harga dan 7 alamat order: sheet "New Pricing Aliba", dicocokkan dengan formulir `alibaindonesia.orderonline.id` pada 31 Des 2026. Semua cocok.
- Garansi ganti guru, jam 08.00-22.00, e-sertifikat, nomor WhatsApp admin: formulir OrderOnline.
- Tanggal buka 12 dan 27, aturan absen dan tukar jadwal, pemisahan grup: skrip deskripsi grup halaqah.
- Testimoni: folder tangkapan layar WhatsApp di Drive, dipotong hanya gelembung pesan peserta.
- FAQ "10 menit cukup?" dan "guru berhalangan": keluhan nyata di tangkapan layar yang sama.
- Hadits: HR. Bukhari 4937, teks Arab dicek di fawazahmed0/hadith-api. Terjemahannya dirapikan; mohon dicek ustadz.

## C. Belum dipastikan

- Izin peserta untuk menampilkan pesan mereka.
- Klaim "guru bersanad" ada di formulir order, tetapi sengaja tidak dipakai sampai ada bukti untuk semua guru.
- Pixel: formulir order memakai pixel Aliba 1233662651005940. Halaman ini belum memasang pixel apa pun.
