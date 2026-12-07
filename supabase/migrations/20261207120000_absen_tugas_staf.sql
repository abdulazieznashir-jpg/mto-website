-- Absen dan tugas harian staf admin (Tahap 1).
-- Sumber daftar tugas: Logbook Admin MTO v2 › 📌 Task Master (diambil 7 Des 2026).
-- Status tugas memakai istilah yang sama dengan logbook: Done, On Progress, Pending, Blocked, Skip.
-- Owner tidak absen. Tabel tertutup untuk browser; semua akses lewat fungsi SECURITY DEFINER di bawah.
-- Tidak ada DROP tabel lama; semua objek baru.

create table if not exists public.staf (
  email text primary key check (email = lower(email)),
  nama text not null,
  peran text not null check (peran in ('aftersales', 'dealmaker', 'koordinator', 'medsos', 'lainnya')),
  aktif boolean not null default true,
  urutan integer not null default 0
);

create table if not exists public.tugas_master (
  id integer primary key,
  nama text not null,
  kategori text not null default '',
  siklus text not null check (siklus in ('harian', 'mingguan', 'awal_periode', 'pertengahan_periode', 'akhir_periode', 'insidental')),
  jenis text not null default 'centang' check (jenis in ('centang', 'durasi')),
  pic_nama text not null default '',
  pic text[] not null default '{}',
  keterangan text not null default '',
  sop text not null default '',
  bukti text not null default '',
  aktif boolean not null default true,
  sumber text not null default 'Logbook Admin MTO v2 · Task Master'
);

create table if not exists public.tugas_log (
  id bigserial primary key,
  tugas_id integer not null references public.tugas_master(id) on delete cascade,
  tanggal date not null,
  email text not null,
  status text not null check (status in ('Done', 'On Progress', 'Pending', 'Blocked', 'Skip')),
  mulai_at timestamptz,
  selesai_at timestamptz,
  alasan text,
  diubah_at timestamptz not null default now(),
  unique (tugas_id, tanggal, email)
);
create index if not exists tugas_log_tanggal_idx on public.tugas_log (tanggal, email);

create table if not exists public.absensi_staf (
  email text not null,
  tanggal date not null,
  kode text not null default 'H' check (kode in ('H', 'S', 'I', 'TK', 'C', 'L')),
  masuk_at timestamptz,
  pulang_at timestamptz,
  catatan text,
  primary key (email, tanggal)
);

alter table public.staf enable row level security;
alter table public.tugas_master enable row level security;
alter table public.tugas_log enable row level security;
alter table public.absensi_staf enable row level security;
revoke all on public.staf, public.tugas_master, public.tugas_log, public.absensi_staf from anon, authenticated;

insert into public.staf (email, nama, peran, urutan) values
  ('mahkota.to3@gmail.com', 'Idris', 'aftersales', 1),
  ('mahkota.to15@gmail.com', 'Rahadi', 'dealmaker', 2),
  ('nurushofwilcans@gmail.com', 'Nuru', 'dealmaker', 3),
  ('nafaaliffauziah@gmail.com', 'Nafa', 'dealmaker', 4),
  ('dzikrymaoelana@gmail.com', 'Dzikry', 'dealmaker', 5)
on conflict (email) do nothing;

insert into public.tugas_master (id, nama, kategori, siklus, jenis, pic_nama, pic, keterangan, sop, bukti, aktif) values
  (1, 'Monitoring WA', 'Monitoring', 'harian', 'centang', 'Idris & Hadi', '{mahkota.to3@gmail.com,mahkota.to15@gmail.com}'::text[], 'Pantau semua pesan masuk di WA, respon & catat leads baru', 'SOP S&C Bab 4 T1; SOP CS Admin', 'Log: status + jam; transkrip tertulis di Logbook Transkrip', true),
  (2, 'Mengirimkan faidah harian ke grup pengajar', 'Pengajar', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Kirim konten faidah harian ke grup pengajar aktif', 'SOP Pengajar; Panduan Grup', 'Tangkapan layar pesan di grup pengajar pada Catatan', true),
  (3, 'Patroli grup ikhwan & akhwat', 'Grup & Peserta', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Pantau aktivitas grup, catat kendala jika ada', 'SOP AAS Bab 4', 'Catatan kendala grup di Log; kendala masuk Masukan & Kasus', true),
  (4, 'Input peserta baru (WA/website) ke List Induk Peserta MTO', 'Data & Excel', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Peserta daftar via WA langsung diinput ke List Induk Peserta MTO (tanpa Order Online); peserta via website masuk dari email OrderOnline', 'SOP AAS Bab 3.2, 10', 'List Induk Peserta MTO (bukan hanya file Peserta Tiap Periode) terisi', true),
  (5, 'Follow up leads baru (hari-hari sebelumnya)', 'Follow Up Leads', 'harian', 'centang', 'Idris & Hadi', '{mahkota.to3@gmail.com,mahkota.to15@gmail.com}'::text[], 'Follow up leads yang belum konfirmasi — update tanggal & periode', 'SOP S&C Bab 5', 'Kolom FU1-FU4 dan Follow-up Berikutnya di Leads MTO terisi', true),
  (6, 'Membedah chat', 'Monitoring', 'harian', 'centang', 'Idris & Hadi', '{mahkota.to3@gmail.com,mahkota.to15@gmail.com}'::text[], 'Untuk belajar bagaimana handle chat yang baik dan benar', 'Modul Deal Maker; Prompt Kuis', 'Blok bedah di Logbook Transkrip masing-masing', true),
  (7, 'Eksekusi inovasi (minimal 1 jam)', 'Inovasi', 'harian', 'durasi', 'Idris & Hadi', '{mahkota.to3@gmail.com,mahkota.to15@gmail.com}'::text[], 'Kerjakan inovasi aktif sesuai Milestone di file Inovasi MTO, lalu catat jam dan hasilnya di tab Log Jam Eksekusi', 'Log Inovasi; KPI', 'Baris jam eksekusi di tab Log Jam Eksekusi (file Inovasi MTO)', true),
  (8, 'Follow up leads – pagi, siang, sore, malam', 'Follow Up Leads', 'harian', 'centang', 'Hadi, Nuru, Nafa, Dzikry', '{mahkota.to15@gmail.com,nurushofwilcans@gmail.com,nafaaliffauziah@gmail.com,dzikrymaoelana@gmail.com}'::text[], '4x sehari. Ikuti tangga H+1, H+3, H+7, H+14 di Leads MTO; update kolom FU & Status Terakhir setelah tiap follow up', 'SOP S&C Bab 4-5', 'FU hari ini tercatat di FU1-FU4 Leads MTO', true),
  (9, 'Monitoring WA + upload transkrip chat ke Google Doc (4 shift)', 'Monitoring', 'harian', 'centang', 'Nuru, Nafa, Dzikry', '{nurushofwilcans@gmail.com,nafaaliffauziah@gmail.com,dzikrymaoelana@gmail.com}'::text[], 'Pagi, siang, sore, malam. Logbook transkrip masing-masing di folder Logbook Transkrip Chat Deal Maker', 'SOP CS Admin; Prompt Bedah', 'Logbook Transkrip: tanggal hari ini ada', true),
  (10, 'Masukkan peserta yang sudah bayar ke Grup Besar periode terkait', 'Grup & Peserta', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Peserta yang sudah bayar dimasukkan ke Grup Besar sesuai periodenya', 'SOP AAS Bab 3.4; TP-01', 'Peserta yang sudah bayar tampak di Induk Peserta + tangkapan layar grup', true),
  (11, 'Catat pendaftar ulang di data peserta (cari nama + no HP, tandai Daftar Ulang)', 'Data & Excel', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Jangan buat baris baru untuk orang yang sama; tambah transaksi periode baru', 'SOP AAS Bab 5', 'Baris Induk Peserta ditandai daftar ulang (tanpa baris baru)', true),
  (12, 'Cek sesi pertama (H+1) & cek kepuasan (H+7) peserta baru', 'Grup & Peserta', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'H+7 adalah batas garansi uang kembali; keluhan harus selesai sebelum hari ke-7. Template TP-04 / TP-05', 'SOP AAS Bab 3.5-3.6; TP-04/05', 'Hasil H+1 dan H+7 dicatat di Induk Peserta (Catatan); keluhan sebelum H+7', true),
  (13, 'Konfirmasi guru ↔ peserta (Disetujui / Tidak Deal)', 'Pengajar', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Hubungi guru & peserta untuk guru yang ditetapkan; centang hasilnya. Disetujui → Cocok – Mulai Belajar; Tidak deal → Perlu Ganti Pengajar', 'SOP Pendelegasian (diperbarui); SOP AAS Bab 3.3', 'Kolom Persetujuan di tab Daftar Kerja (Induk Peserta) = Disetujui/Tidak Deal; Pengampu terisi', true),
  (14, 'Update transkrip chat harian + rekap peserta daftar ulang (cantumkan no. HP)', 'After Sales', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Nomor HP yang chat daftar ulang dibaca AI lalu dicocokkan ke Induk Peserta dan diinput otomatis; Idris yang bertanggung jawab atas daftar ulang', 'SOP AAS Bab 5 & 9', 'Tanggal hari ini ada di Logbook Transkrip Chat - Idris; daftar ulang tercatat di Induk Peserta', true),
  (15, 'Laporan harian After Sales ke Owner', 'After Sales', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Ringkas: peserta aktif, kendala, tindak lanjut', 'SOP AAS Bab 6', 'Laporan terkirim (tangkapan layar) di Catatan', true),
  (16, 'Hubungi peserta absen 2 sesi (maks H+1)', 'After Sales', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Dari absensi guru', 'SOP AAS Bab 4', 'Daftar peserta + tangkapan layar japri di Catatan', true),
  (17, 'Kawal rekrutmen pengajar (kuota malam)', 'Rekrutmen', 'harian', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'WAJIB harian s.d. 03 Des 2026 (Tracker P-003). Dinonaktifkan karena batasnya sudah lewat', 'SOP Koord. Pengajar T1; Tracker P-003', 'Laporan harian di grup: data masuk, siap malam, interview', false),
  (18, 'Cari guru AKHWAT (target guru ready malam ≥ 30)', 'Rekrutmen', 'harian', 'centang', 'Arifah (belum punya akun admin)', '{}'::text[], 'Ready malam = ada slot kosong mulai 19.00 WIB. Jika < 30 terus cari; lapor jumlah ready di grup', 'SOP Koord. Pengajar T1; SOP QC', 'Jumlah akhwat ready malam di Log Kesiapan Guru >= 30', true),
  (19, 'Cari guru IKHWAN (target guru ready malam ≥ 15)', 'Rekrutmen', 'harian', 'centang', 'Fauzan (belum punya akun admin)', '{}'::text[], 'Ready malam = ada slot kosong mulai 19.00 WIB. Jika < 15 terus cari; lapor jumlah ready di grup', 'SOP Koord. Pengajar T1; SOP QC', 'Jumlah ikhwan ready malam di Log Kesiapan Guru >= 15', true),
  (20, 'Membuat salinan excel periode terbaru (G1/G2)', 'Data & Excel', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Duplikat file excel template untuk periode baru', 'SOP AAS Bab 10; Kalender Ops', 'File periode baru ada di folder PESERTA TIAP PERIODE tgl 12/25', true),
  (21, 'Siapkan folder & file pengajar + file Peserta Periode berikutnya', 'Data & Excel', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'WAJIB sudah ada tgl 12 (G1) dan tgl 25 (G2)', 'SOP AAS Bab 10; Kalender Ops', 'File P(N+1) G1/G2 ada tgl 12/25', true),
  (22, 'Siapkan lembar absensi periode baru', 'After Sales', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'G1 tgl 10 jam 06.00, G2 tgl 25 jam 06.00', 'SOP AAS Bab 10; Kalender Ops', 'File absensi periode baru ada di folder', true),
  (23, 'Update peserta lanjutan & jangka panjang ke Grup Besar periode depan', 'Grup & Peserta', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Masukkan ke Grup Besar yang sudah ada (tidak membuat grup baru) — patokan OO', 'SOP AAS Bab 10; Panduan Grup', 'Nama/keterangan grup Besar berganti, tangkapan layar pada Catatan', true),
  (24, 'Ganti nama & tanggal 2 Grup Besar + masukkan peserta jangka panjang', 'Grup & Peserta', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Grup Besar hanya 2 dan permanen: TIDAK dihapus, TIDAK dibuat ulang tiap periode. Cukup ganti nama/keterangan & tanggal. Pendaftar setelah tgl 12 untuk periode depan langsung masuk grup periode depan', 'SOP AAS Bab 10; Panduan Grup', 'Nama & tanggal 2 Grup Besar sesuai Kalender Ops', true),
  (25, 'Ganti kolom deskripsi grup guru lama ke periode terbaru', 'Grup & Peserta', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Guru lama: grup tidak dibuat ulang, cukup update deskripsi', 'SOP AAS Bab 10; Panduan Grup', 'Kolom Grup Dibuat: deskripsi diupdate', true),
  (26, 'Japri pengajar ikhwan & akhwat — update jadwal', 'Pengajar', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Minta pengajar isi jadwal untuk periode baru — sesuaikan tanggal. Template TP-18', 'SOP Pengajar; Master Admin Jadwal', 'Kolom Ketersediaan di Master Admin Jadwal terisi untuk pengajar tsb', true),
  (27, 'Update jadwal di excel ''JADWAL PENGAJAR''', 'Pengajar', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Input jadwal pengajar ke file excel setelah konfirmasi', 'Master Admin Jadwal (tab Ketersediaan)', 'Tab Ketersediaan Master = file jadwal pengajar; waktu sinkron K2 hari ini', true),
  (28, 'Kirim japri undangan peserta baru ke grup', 'Grup & Peserta', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Undang peserta baru masuk grup — patokan OO, sesuaikan dengan pengajar. Template TP-01', 'Template TP-01; SOP AAS Bab 3.4', 'Daftar undangan di Catatan; peserta tampak di grup', true),
  (29, 'Membuka grup — kirim pesan pembuka (ba''da Subuh)', 'Grup & Peserta', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Buka grup aktif + kirim pesan pembuka — usahakan sebelum pengajar buka. Template TP-02', 'Template TP-02; Panduan Grup', 'Tangkapan layar pesan pembuka ba''da Subuh', true),
  (30, 'Japri PB untuk memastikan pembelajaran nyaman', 'Grup & Peserta', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Cukup yang PB saja. Template TP-03', 'Template TP-03; SOP AAS Bab 3', 'Tangkapan layar japri; ID peserta di Catatan', true),
  (31, 'Infokan link sertifikat di grup periode sebelumnya', 'Sertifikat', 'awal_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Bagikan link sertifikat ke grup periode lama — sesuaikan periode & tanggal. Template TP-14', 'SOP Penilaian; Kalender Ops', 'Tautan sertifikat terkirim (tangkapan layar)', true),
  (32, 'Form kepuasan pertengahan periode', 'After Sales', 'pertengahan_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Kirim form ke peserta aktif', 'SOP AAS Bab 4', 'Form terkirim; jumlah respons di Catatan', true),
  (33, 'Broadcast H-7 pembukaan periode baru + laporan perkembangan singkat', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'G1: tgl 3, G2: tgl 18. Template TP-07', 'SOP AAS Bab 5; TP-07', 'Tangkapan layar broadcast tgl 3 / 18', true),
  (34, 'Japri peserta H-10 masa akhir pembelajaran (booking slot / konfirmasi lanjut)', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Reminder H-10 ke peserta — update tanggal & periode. Template TP-06', 'SOP AAS Bab 5; TP-06', 'Jumlah peserta dihubungi / dikonfirmasi lanjut di Catatan', true),
  (35, 'Japri peserta H-5 masa akhir pembelajaran', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Reminder H-5 ke peserta — update tanggal & periode. Template TP-08', 'SOP AAS Bab 5; TP-08', 'Jumlah peserta dihubungi di Catatan', true),
  (36, 'Japri peserta H-3 masa akhir pembelajaran', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Reminder H-3 ke peserta — sesuaikan tanggal. Template TP-09', 'SOP AAS Bab 5; TP-09', 'Jumlah peserta dihubungi di Catatan', true),
  (37, 'Japri peserta H-1 masa akhir pembelajaran (pengingat terakhir)', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'G1: tgl 9, G2: tgl 24. Template TP-10', 'SOP AAS Bab 5; TP-10', 'Tangkapan layar pesan tgl 9 / 24', true),
  (38, 'Japri pengajar aktif — reminder mendekati masa akhir', 'Pengajar', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Beritahu pengajar mendekati akhir periode — update tanggal. Template TP-19', 'SOP Pengajar; TP-19', 'Tangkapan layar pesan ke pengajar', true),
  (39, 'Japri pengajar aktif — reminder H-1 masa akhir', 'Pengajar', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Reminder H-1 ke pengajar — sesuaikan tanggal periode. Template TP-19', 'SOP Pengajar; TP-19', 'Tangkapan layar pesan ke pengajar', true),
  (40, 'Japri pengajar aktif — pencapaian peserta (persiapan sertifikat) H-2', 'Pengajar', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Tanya pencapaian peserta dari pengajar untuk buat sertifikat. Template TP-20', 'SOP Penilaian; TP-20', 'Capaian peserta terkumpul di file Absensi & Progress', true),
  (41, 'Japri pengajar untuk menyesuaikan dan memastikan grup dan SS sesuai', 'Pengajar', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Setiap tanggal 11 siang. Template TP-21', 'SOP Pengajar; TP-21', 'Tangkapan layar pesan; grup dan SS sudah sesuai', true),
  (42, 'Kirim 2 pesan di grup pengajar (setiap tanggal 11 & 26)', 'Pengajar', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Sesuaikan hari dan tanggal sebelum dikirim. Template TP-21', 'SOP Pengajar; TP-21', 'Tangkapan layar 2 pesan di grup pengajar', true),
  (43, 'Japri peserta hari terakhir pembelajaran', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Pesan hari terakhir ke semua peserta termasuk jangka panjang. Template TP-11', 'SOP AAS Bab 5; TP-11', 'Jumlah peserta dihubungi di Catatan', true),
  (44, 'Japri peserta jangka panjang yang sudah berakhir', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Follow up khusus peserta jangka panjang yang masa belajarnya selesai. Template TP-11', 'SOP AAS Bab 5; TP-11', 'Jumlah peserta jangka panjang dihubungi di Catatan', true),
  (45, 'Kirim pesan ke grup aktif (akhir periode)', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Pesan penutup ke semua grup aktif. Template TP-13', 'SOP AAS Bab 5; TP-13', 'Tangkapan layar pesan penutup', true),
  (46, 'Rekap H+1: lanjut / tidak lanjut + alasan, lapor Owner', 'After Sales', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'G1 tgl 11, G2 tgl 26', 'SOP AAS Bab 5', 'Rekap di Induk Peserta (Catatan) + laporan ke Owner', true),
  (47, 'Kirim pesan ke peserta yang tidak daftar ulang (setiap tanggal 12 & 27)', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Follow up peserta yang tidak lanjut. Template TP-12', 'SOP AAS Bab 5 (H+1); TP-12', 'Daftar tidak lanjut + alasan di Induk Peserta (kolom Catatan)', true),
  (48, 'Keluarkan peserta dari grup + kirim pesan', 'Grup & Peserta', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Remove peserta selesai dari grup dengan pesan pamit. Template TP-13', 'SOP AAS Bab 5; TP-13', 'Status Aktif di Induk Peserta berubah Selesai', true),
  (49, 'Buat & kirim sertifikat', 'Sertifikat', 'akhir_periode', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Buat sertifikat berdasarkan data pencapaian dari pengajar', 'SOP Penilaian', 'Folder sertifikat di Drive berisi file periode ini (Partisipasi/Target)', true),
  (50, 'Membuat mini reporting', 'Data & Excel', 'mingguan', 'centang', 'Hadi', '{mahkota.to15@gmail.com}'::text[], 'Rangkuman mingguan performa & aktivitas admin', 'SOP CS Admin Bab 2', 'Mini reporting mingguan tersimpan di Drive', true),
  (51, 'Japri peserta G1 untuk menambahkan ustadz baru ke grup', 'Grup & Peserta', 'mingguan', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Perkenalkan pengajar baru ke grup aktif', 'SOP Pengajar; Panduan Grup', 'Tangkapan layar perkenalan ustadz baru', true),
  (52, 'Sinkron ketersediaan guru ke Master Admin Jadwal', 'Pengajar', 'mingguan', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Dari file Jadwal tiap guru', 'Master Admin Jadwal (disetujui Owner)', 'Waktu sinkron K2 di tab Ketersediaan = minggu ini', true),
  (53, 'QC mingguan laporan guru + tandai pelanggaran SOP', 'QC Pengajar', 'mingguan', 'centang', 'Ustadz Fauzan (belum punya akun admin)', '{}'::text[], 'Catat di Logbook QC Pengajar MTO', 'SOP QC Bab 11', 'Baris baru di Logbook QC Pengajar MTO minggu ini', true),
  (54, 'Buat grup baru untuk halaqoh', 'Grup & Peserta', 'insidental', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Grup halaqah baru HANYA dibuat saat ada guru baru, bukan setiap periode baru. Grup lama cukup diganti nama/tanggalnya', 'SOP AAS Bab 10; Panduan Grup', 'Grup baru tercatat di kolom Grup Dibuat (Daftar Kerja)', true),
  (55, 'Buat 2 grup untuk guru baru (periode ini & periode depan)', 'Grup & Peserta', 'insidental', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Serah terima peserta. Hanya untuk guru baru', 'SOP AAS Bab 10; Panduan Grup', 'Kolom Grup Dibuat di Daftar Kerja terisi + tangkapan layar', true),
  (56, 'Pencar peserta yang gurunya tidak lanjut', 'Grup & Peserta', 'insidental', 'centang', 'Idris & Hadi', '{mahkota.to3@gmail.com,mahkota.to15@gmail.com}'::text[], 'Kirim pesan khusus bahwa akan diganti. Template TP-17', 'SOP AAS Bab 4; TP-17', 'Peserta tsb muncul di Daftar Kerja dengan pengajar baru', true),
  (57, 'Kesan pertama ke peserta (maks 3 hari sesi pertama)', 'After Sales', 'insidental', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Tahap 9 SOP Koordinator', 'SOP Koord. Pengajar tahap 9', 'Tangkapan layar pesan di Catatan', true),
  (58, 'Ajakan kembali peserta yang tidak lanjut (H+30)', 'Grup & Peserta', 'insidental', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], '30 hari setelah tidak lanjut. Template TP-16', 'SOP AAS Bab 5 (H+30); TP-16', 'Daftar peserta tidak lanjut yang diajak kembali', true),
  (59, 'Meminta feedback japri kepada peserta', 'Follow Up Leads', 'insidental', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Minta testimoni/feedback dari peserta yang sudah selesai. Template TP-15', 'SOP AAS Bab 5; TP-15', 'Jumlah feedback terkumpul di Catatan', true),
  (60, 'Mengumpulkan testimoni (WA & Order Online)', 'Follow Up Leads', 'insidental', 'centang', 'Idris & Hadi', '{mahkota.to3@gmail.com,mahkota.to15@gmail.com}'::text[], 'Kumpulkan sebanyak mungkin — target H+7 dari akhir periode. Template TP-15', 'Kalender Ops (target H+7)', 'Folder Testimoni bertambah', true),
  (61, 'Seleksi bacaan calon pengajar', 'Rekrutmen', 'insidental', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Proses seleksi pengajar baru — catat total, lolos, gagal', 'SOP Koord. Pengajar T1', 'Baris kandidat di Tracker Rekrutmen Pengajar MTO terisi', true),
  (62, 'Rekrutmen pengajar baru ikhwan & akhwat', 'Rekrutmen', 'insidental', 'centang', 'Idris', '{mahkota.to3@gmail.com}'::text[], 'Buka lowongan & seleksi pengajar baru', 'SOP Koord. Pengajar T1-10; SOP QC Bab 2', 'Tahap & status kandidat di Tracker Rekrutmen Pengajar MTO', true),
  (63, 'Seleksi guru baru tahap 2-7', 'Rekrutmen', 'insidental', 'centang', 'Ustadz Fauzan / Ustadzah Arifah (belum punya akun admin)', '{}'::text[], 'Catat di Tracker Rekrutmen Pengajar MTO', 'SOP Koord. Pengajar tahap 2-7', 'Status kandidat di Tracker Rekrutmen berubah', true),
  (64, 'Upload bukti transfer mukafaah pengajar', 'Pengajar', 'insidental', 'centang', 'Hadi', '{mahkota.to15@gmail.com}'::text[], 'Upload bukti transfer gaji/mukafaah setelah periode selesai', 'SOP Pengajar (mukafaah); Payroll v2', 'Bukti transfer terunggah di Laporan Payroll per Periode', true),
  (65, 'Meeting staf admin', 'Meeting', 'insidental', 'centang', 'Idris & Hadi', '{mahkota.to3@gmail.com,mahkota.to15@gmail.com}'::text[], 'Catat agenda & hasil meeting', 'SOP CS Admin', 'Notulen rapat di Log Keputusan MTO', true),
  (66, 'Meeting bersama Mas Muiz', 'Meeting', 'insidental', 'centang', 'Hadi', '{mahkota.to15@gmail.com}'::text[], 'Koordinasi dengan Mas Muiz', 'Log Keputusan MTO', 'Notulen di Log Keputusan MTO', true),
  (67, 'Update database Mahkota (Leads, Sales, dll)', 'Data & Excel', 'insidental', 'centang', 'Hadi', '{mahkota.to15@gmail.com}'::text[], 'Update database CRM Mahkota secara berkala', 'SOP AAS Bab 11; Peta File', 'Perubahan terakhir pada Leads MTO / Daftar Dokumen', true),
  (68, 'Sinkronisasi akun Meta', 'Lainnya', 'insidental', 'centang', 'Idris & Hadi', '{mahkota.to3@gmail.com,mahkota.to15@gmail.com}'::text[], 'Sinkronisasi akun Meta di device yang diperlukan', 'SOP Iklan (draft)', 'Akun Meta tersinkron (tangkapan layar)', true),
  (69, 'Setting AI / balas cepat', 'Lainnya', 'insidental', 'centang', 'Hadi', '{mahkota.to15@gmail.com}'::text[], 'Konfigurasi AI agent atau quick reply', 'Knowledge Admin', 'Balas cepat ter-update (tangkapan layar)', true)
on conflict (id) do nothing;

-- Tanggal hari ini menurut WIB.
create or replace function public.hari_ini_wib()
returns date
language sql
stable
set search_path to 'public'
as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

-- Pemilik dashboard tim: hanya Owner.
create or replace function public.staf_owner(p_email text)
returns boolean
language sql
immutable
set search_path to 'public'
as $$ select lower(coalesce(p_email, '')) = 'abdulaziez.nashir@gmail.com' $$;

-- Status absen hari ini untuk akun yang masuk. Mengembalikan staf = null bila bukan staf (misalnya Owner).
create or replace function public.absen_status_saya()
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  s public.staf;
  a public.absensi_staf;
  d date := public.hari_ini_wib();
begin
  select * into s from public.staf where email = me and aktif;
  if not found then
    return json_build_object('staf', null, 'owner', public.staf_owner(me), 'tanggal', d);
  end if;
  select * into a from public.absensi_staf where email = me and tanggal = d;
  return json_build_object(
    'staf', json_build_object('email', s.email, 'nama', s.nama, 'peran', s.peran),
    'owner', false,
    'tanggal', d,
    'absen', case when a.email is null then null else json_build_object('kode', a.kode, 'masuk_at', a.masuk_at, 'pulang_at', a.pulang_at) end
  );
end
$function$;

create or replace function public.absen_masuk()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
begin
  if not exists (select 1 from public.staf where email = me and aktif) then
    raise exception 'Akun ini tidak terdaftar sebagai staf yang absen';
  end if;
  insert into public.absensi_staf (email, tanggal, kode, masuk_at)
  values (me, d, 'H', now())
  on conflict (email, tanggal) do update
    set kode = 'H', masuk_at = coalesce(public.absensi_staf.masuk_at, now());
  return public.absen_status_saya();
end
$function$;

create or replace function public.absen_pulang()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  a public.absensi_staf;
begin
  select * into a from public.absensi_staf where email = me and tanggal = d;
  if not found or a.masuk_at is null then raise exception 'Belum absen masuk hari ini'; end if;
  if a.pulang_at is not null then raise exception 'Sudah absen selesai kerja hari ini'; end if;
  update public.absensi_staf set pulang_at = now() where email = me and tanggal = d;
  return public.absen_status_saya();
end
$function$;

-- Daftar tugas untuk satu orang pada satu tanggal (dipakai sendiri dan oleh rekap Owner).
create or replace function public.tugas_untuk(p_email text, p_tanggal date)
returns json
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce(json_agg(json_build_object(
      'id', m.id, 'nama', m.nama, 'kategori', m.kategori, 'siklus', m.siklus, 'jenis', m.jenis,
      'keterangan', m.keterangan, 'sop', m.sop, 'bukti', m.bukti, 'pic_nama', m.pic_nama,
      'status', l.status, 'mulai_at', l.mulai_at, 'selesai_at', l.selesai_at, 'alasan', l.alasan
    ) order by case m.siklus when 'harian' then 1 when 'awal_periode' then 2 when 'pertengahan_periode' then 3
      when 'akhir_periode' then 4 when 'mingguan' then 5 else 6 end, m.id), '[]'::json)
  from public.tugas_master m
  left join public.tugas_log l on l.tugas_id = m.id and l.tanggal = p_tanggal and l.email = lower(p_email)
  where m.aktif and lower(p_email) = any(m.pic)
$$;
revoke all on function public.tugas_untuk(text, date) from public, anon, authenticated;

create or replace function public.tugas_saya(p_tanggal date default null)
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := coalesce(p_tanggal, public.hari_ini_wib());
begin
  if not exists (select 1 from public.staf where email = me and aktif) then
    raise exception 'Akun ini tidak terdaftar sebagai staf';
  end if;
  return json_build_object('tanggal', d, 'tugas', public.tugas_untuk(me, d));
end
$function$;

-- Ubah status tugas hari ini. p_status: Done, On Progress, Pending, Blocked, Skip, atau 'reset' untuk membatalkan.
create or replace function public.tugas_set_status(p_tugas integer, p_status text, p_alasan text default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  alasan text := nullif(btrim(coalesce(p_alasan, '')), '');
  r public.tugas_log;
begin
  if not exists (select 1 from public.staf where email = me and aktif) then
    raise exception 'Akun ini tidak terdaftar sebagai staf';
  end if;
  if not exists (select 1 from public.tugas_master where id = p_tugas and aktif and me = any(pic)) then
    raise exception 'Tugas ini bukan tugas Anda';
  end if;
  if p_status = 'reset' then
    delete from public.tugas_log where tugas_id = p_tugas and tanggal = d and email = me;
    return json_build_object('tugas_id', p_tugas, 'status', null);
  end if;
  if p_status not in ('Done', 'On Progress', 'Pending', 'Blocked', 'Skip') then
    raise exception 'Status tidak dikenal';
  end if;
  if p_status in ('Pending', 'Blocked') and alasan is null then
    raise exception 'Tulis alasannya dulu';
  end if;
  insert into public.tugas_log (tugas_id, tanggal, email, status, mulai_at, selesai_at, alasan)
  values (p_tugas, d, me, p_status,
          case when p_status = 'On Progress' then now() end,
          case when p_status = 'Done' then now() end,
          alasan)
  on conflict (tugas_id, tanggal, email) do update set
    status = excluded.status,
    mulai_at = case when excluded.status = 'On Progress' then coalesce(public.tugas_log.mulai_at, now()) else public.tugas_log.mulai_at end,
    selesai_at = case when excluded.status = 'Done' then now() else null end,
    alasan = excluded.alasan,
    diubah_at = now()
  returning * into r;
  return json_build_object('tugas_id', r.tugas_id, 'status', r.status, 'mulai_at', r.mulai_at, 'selesai_at', r.selesai_at, 'alasan', r.alasan);
end
$function$;

-- Rekap tim untuk Owner: absen dan tugas setiap staf pada satu tanggal.
create or replace function public.rekap_tim(p_tanggal date default null)
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := coalesce(p_tanggal, public.hari_ini_wib());
begin
  if not public.staf_owner(me) then
    raise exception 'Rekap tim hanya untuk Owner';
  end if;
  return json_build_object('tanggal', d, 'staf', coalesce((
    select json_agg(json_build_object(
      'email', s.email, 'nama', s.nama, 'peran', s.peran,
      'absen', (select json_build_object('kode', a.kode, 'masuk_at', a.masuk_at, 'pulang_at', a.pulang_at)
                from public.absensi_staf a where a.email = s.email and a.tanggal = d),
      'tugas', public.tugas_untuk(s.email, d)
    ) order by s.urutan)
    from public.staf s where s.aktif), '[]'::json));
end
$function$;

revoke all on function public.absen_status_saya(), public.absen_masuk(), public.absen_pulang(),
  public.tugas_saya(date), public.tugas_set_status(integer, text, text), public.rekap_tim(date) from public, anon;
grant execute on function public.absen_status_saya(), public.absen_masuk(), public.absen_pulang(),
  public.tugas_saya(date), public.tugas_set_status(integer, text, text), public.rekap_tim(date) to authenticated;
