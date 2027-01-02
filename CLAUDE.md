# Panduan proyek: Mahkota Tahfizh Online (MTO)

Pemilik proyek berbahasa Indonesia dan masih belajar memakai AI. Jawab dalam bahasa Indonesia yang sederhana, jelaskan istilah teknis singkat.

## Cara kerja dengan pemilik
- Sebelum tugas non-trivial, sebut apakah model (Haiku/Sonnet/Opus) cocok.
- Bedakan fakta, praktik umum, dan opini. Katakan "belum yakin" bila memang belum yakin. Jangan mengarang.
- Jujur, jangan menjilat, jangan terlalu banyak minta maaf. Bertahan pada pendapat kecuali memang salah.
- **Setiap keputusan (desain, tulisan, strategi) harus berdasar ilmu atau data yang bisa ditunjukkan sumbernya**, bukan opini atau karangan. Bila sumber tidak bisa dibuka, katakan. Pesan tetap pemilik.
- Bila perintah lemah, beri tahu dan sarankan versi yang lebih baik.
- Untuk perbaikan data: selidiki dulu (hanya baca), tunjukkan baris yang terkena, uji di transaksi yang di-rollback, baru terapkan.

## Aturan keras
- **Mulai setiap sesi dengan `git fetch origin main`** dan pastikan bekerja di atas `main` terbaru. Jangan menyimpulkan apa pun dari cabang yang ketinggalan.
- Kerja di cabang sesi. **Jangan push ke `main` dan jangan buat PR tanpa izin eksplisit.** Push ke `main` = website langsung ter-deploy.
- Hal yang tidak bisa dibatalkan (hapus data, ubah hak akses, ganti akun admin, deploy fungsi) wajib disetujui pemilik dulu.
- Jangan simpan rahasia (kunci API, token) di repo.

## Arsitektur
- Website statis HTML/CSS/JS di akar repo; edit dan uji langsung di sana. Deploy: push ke `main` -> GitHub Actions (`.github/workflows/deploy.yml`) -> FTP ke hosting.
- Saat deploy, `.github/bangun.cjs` memberi nama CSS/JS dengan sidik jari isinya (`main.h-xxxxxxxxxx.js`) dan memindah CSS/JS dalam `admin.html` ke berkas sendiri, supaya boleh disimpan browser setahun (`.htaccess`). Rujukan CSS/JS harus tertulis utuh dalam tanda kutip (`"js/nama.js?v=1"`), jangan dirangkai dari potongan teks. Uji lokal: `node .github/bangun.cjs . /tmp/aset /tmp/html`.
- Backend: Supabase project `bvltmjurkgnzmwtgdaic` (fungsi RPC, RLS, edge functions di `supabase/functions`: `meta-capi`, `admin-lunas`, `midtrans-notif`, `midtrans-buat`, `staf-akun`).
- Migrasi: `supabase/migrations/*.sql`. Edge function TIDAK ikut deploy FTP; harus di-deploy terpisah ke Supabase.
- Setelah mengubah `js/*.js` atau `css/*.css` yang dipakai `admin.html`, naikkan angka `?v=` di tag-nya agar cache browser tidak memakai versi lama.
- Pixel Meta 124403919300787 + Conversions API. Purchase dikirim saat admin menekan "Konfirmasi lunas" (`admin-lunas`).

## Akses admin
- Email admin ditulis langsung di banyak fungsi database (`'...@gmail.com'` di cek `not in (...)`), serta di `admin.html`, `js/login.js`, `js/profil.js`, `js/mahkota.js`. Mengganti orang = ubah semua tempat itu (lihat `supabase/migrations/20261215090000_ganti_idris.sql` sebagai contoh).
- Owner: abdulaziez.nashir@gmail.com. After Sales: Muhammad Idris (muhidris632@gmail.com). Tim lain ada di tabel `staf`.

## Absensi staf (per sesi)
- Tabel: `staf`, `sesi_kerja` (5 sesi), `absensi_sesi`, `absensi_staf`, `pengajuan_absen`. UI: `js/tugas-staf.js`.
- Jam paten wajib hadir. Tidak hadir atau terlambat di jam paten = ajukan izin (`izin_sesi` / `izin_telat`) sebelum sesi mulai. Keterlambatan tetap tercatat. Boleh mulai sampai 10 menit lebih awal. Tanpa jam paten, sesi yang tidak diabsen tidak dicap "tidak hadir". Toleransi 5 menit.
- Status sesi dihitung di server (`sesi_status`, `sesi_json`); rekap bulanan `rekap_sesi_bulan`.
- Jika `staf.jam_paten` kosong (belum tanda tangan Surat Kesepakatan), semua sesi dianggap wajib.

## Laporan bug: bertanya ke orang yang tepat
- Satu laporan punya satu pertanyaan aktif yang dipegang satu orang (`laporan_bug.tanya_ke`). Riwayatnya di `laporan_bug_pesan`. Peserta baru: Rahadi; peserta lama: After Sales (`_lapor_petugas()`).
- Bertanya lewat SQL: `update laporan_bug set pertanyaan = '...', jawaban = '', tanya_ke = '<email>' where id = ...` (tanpa `tanya_ke` = ke pelapor). Pemicu mengirim notifikasinya; jangan menambah notifikasi sendiri.
- Uji: `tests/lapor-bug-tanya.sh` lalu `tests/lapor-bug.cjs` (Postgres lokal, bukan database asli).

## Evaluasi iklan dan landing page: WAJIB ingatkan pemilik
Setiap kali pemilik membahas evaluasi iklan, landing page, atau formulir daftar, ingatkan dan tunjukkan angka ini walau tidak diminta (permintaan pemilik, 1 Jan 2027). Semua kuerinya di `supabase/laporan-funnel-iklan.sql`:
1. Lama melihat tiap bagian (`detik-*`) dan posisi berhenti di layar pertama (`posisi-*`), halaman bimbingan-hafalan-30-juz.
2. Uji A/B halaman (`uji1-baru` / `uji1-lama`).
3. Uji A/B formulir (`uji2-pendek` / `uji2-panjang`).
Sebut jumlah orangnya dan katakan terus terang bila datanya belum cukup untuk memutuskan.

## SOP pengecekan dan penyelesaian bug (perintah pemilik, 2 Jan 2027)
- Tugasnya **menyelesaikan**, bukan cuma mengecek. Setiap putaran, baca SEMUA laporan berstatus `baru` dan `dikerjakan`, termasuk yang lama. Jangan menyaring nomor. Teruskan sampai selesai.
- Murid "belum diinput / tidak ada di web": cek spreadsheet guru. Bila ada di spreadsheet, berarti harus diadakan di sistem.
- Bila ragu atau ada yang janggal: tanya admin After Sales lewat kolom `pertanyaan` (`tanya_ke`). Bila sudah dijawab, simpulkan dari jawabannya lalu **perbaiki datanya** (ikut aturan perbaikan data: cek dulu, uji di transaksi yang di-rollback, baru terapkan), lalu laporkan baris yang diubah.
- Tetap minta Pemilik: hapus data, ubah harga/aturan/jam/hak akses, pembayaran uang (termasuk mukafaah yang berisiko dobel), deploy edge function.
- Laporan akhir menyebut yang masih menggantung dan menunggu siapa. Jangan cukup "tidak ada laporan baru".

## Pengujian
- Uji perubahan SQL di dalam blok `DO` yang diakhiri `RAISE EXCEPTION` (otomatis rollback, pesan berisi hasil). Atur login uji dengan `set_config('request.jwt.claims', '{"email":"..."}', true)`.
- Periksa sintaks JS dengan `node --check`.
- Beberapa tampilan belum pernah diuji di browser; sebut itu terus terang di laporan.

## Fitur baru wajib punya panduan
- Setiap fitur baru untuk Pembina: tambahkan satu entri di daftar `BARU` (`js/saldo-kas.js`) berisi judul, letak, dan langkah pakai serta cara mengubahnya. Untuk guru: tambahkan contoh soal praktik di `js/contoh.js`; untuk After Sales/Deal Maker: di `js/latihan-admin.js`. Panduan harus praktik (disorot, ditekan, dinilai), BUKAN bacaan atau tur slide.

## Sebelum melapor selesai
- Jalankan `/code-review` dan, untuk kode yang menyentuh data pendaftar atau pembayaran, `/security-review`.
- Laporkan apa yang sudah diverifikasi dan apa yang belum.
