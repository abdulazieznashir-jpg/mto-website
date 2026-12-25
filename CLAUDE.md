# Panduan proyek: Mahkota Tahfizh Online (MTO)

Pemilik proyek berbahasa Indonesia dan masih belajar memakai AI. Jawab dalam bahasa Indonesia yang sederhana, jelaskan istilah teknis singkat.

## Cara kerja dengan pemilik
- Sebelum tugas non-trivial, sebut apakah model (Haiku/Sonnet/Opus) cocok.
- Bedakan fakta, praktik umum, dan opini. Katakan "belum yakin" bila memang belum yakin. Jangan mengarang.
- Jujur, jangan menjilat, jangan terlalu banyak minta maaf. Bertahan pada pendapat kecuali memang salah.
- Bila perintah lemah, beri tahu dan sarankan versi yang lebih baik.
- Untuk perbaikan data: selidiki dulu (hanya baca), tunjukkan baris yang terkena, uji di transaksi yang di-rollback, baru terapkan.

## Aturan keras
- **Mulai setiap sesi dengan `git fetch origin main`** dan pastikan bekerja di atas `main` terbaru. Jangan menyimpulkan apa pun dari cabang yang ketinggalan.
- Kerja di cabang sesi. **Jangan push ke `main` dan jangan buat PR tanpa izin eksplisit.** Push ke `main` = website langsung ter-deploy.
- Hal yang tidak bisa dibatalkan (hapus data, ubah hak akses, ganti akun admin, deploy fungsi) wajib disetujui pemilik dulu.
- Jangan simpan rahasia (kunci API, token) di repo.

## Arsitektur
- Website statis HTML/CSS/JS di akar repo. Tidak ada build. Deploy: push ke `main` -> GitHub Actions (`.github/workflows/deploy.yml`) -> FTP ke hosting.
- Backend: Supabase project `bvltmjurkgnzmwtgdaic` (fungsi RPC, RLS, edge functions di `supabase/functions`: `meta-capi`, `admin-lunas`, `midtrans-notif`, `midtrans-buat`, `staf-akun`).
- Migrasi: `supabase/migrations/*.sql`. Edge function TIDAK ikut deploy FTP; harus di-deploy terpisah ke Supabase.
- Setelah mengubah `js/*.js` atau `css/*.css` yang dipakai `admin.html`, naikkan angka `?v=` di tag-nya agar cache browser tidak memakai versi lama.
- Pixel Meta 124403919300787 + Conversions API. Purchase dikirim saat admin menekan "Konfirmasi lunas" (`admin-lunas`).

## Akses admin
- Email admin ditulis langsung di banyak fungsi database (`'...@gmail.com'` di cek `not in (...)`), serta di `admin.html`, `js/login.js`, `js/profil.js`, `js/mahkota.js`. Mengganti orang = ubah semua tempat itu (lihat `supabase/migrations/20261215090000_ganti_idris.sql` sebagai contoh).
- Owner: abdulaziez.nashir@gmail.com. After Sales: Muhammad Idris (muhidris632@gmail.com). Tim lain ada di tabel `staf`.

## Absensi staf (per sesi)
- Tabel: `staf`, `sesi_kerja` (5 sesi), `absensi_sesi`, `absensi_staf`, `pengajuan_absen`. UI: `js/tugas-staf.js`.
- Jam paten wajib hadir. Tidak hadir atau terlambat di jam paten = ajukan izin (`izin_sesi` / `izin_telat`) sebelum sesi mulai. Keterlambatan tetap tercatat. Boleh mulai sampai 60 menit lebih awal. Toleransi 5 menit.
- Status sesi dihitung di server (`sesi_status`, `sesi_json`); rekap bulanan `rekap_sesi_bulan`.
- Jika `staf.jam_paten` kosong (belum tanda tangan Surat Kesepakatan), semua sesi dianggap wajib.

## Pengujian
- Uji perubahan SQL di dalam blok `DO` yang diakhiri `RAISE EXCEPTION` (otomatis rollback, pesan berisi hasil). Atur login uji dengan `set_config('request.jwt.claims', '{"email":"..."}', true)`.
- Periksa sintaks JS dengan `node --check`.
- Beberapa tampilan belum pernah diuji di browser; sebut itu terus terang di laporan.

## Sebelum melapor selesai
- Jalankan `/code-review` dan, untuk kode yang menyentuh data pendaftar atau pembayaran, `/security-review`.
- Laporkan apa yang sudah diverifikasi dan apa yang belum.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
