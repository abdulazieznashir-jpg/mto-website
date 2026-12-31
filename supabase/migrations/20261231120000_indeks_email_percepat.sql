-- Percepatan (31 Des 2026): banyak fungsi mencari lewat lower(email) pada tabel tanpa indeks lower(email).
-- Uji sebelum/sesudah (hasil md5 identik): admin_murid_periode 742 -> 61 ms, _honor_siklus 687 -> 253 ms, owner_periode 998 -> 573 ms.
-- Membatalkan: drop index <nama>;
set local lock_timeout = '4s';
create index if not exists peserta_email_lower on public.peserta (lower(email));
create index if not exists penugasan_peserta_lower on public.penugasan (lower(peserta_email));
create index if not exists penugasan_pengajar_lower on public.penugasan (lower(pengajar_email));
create index if not exists pengajar_email_lower on public.pengajar (lower(email));
create index if not exists notifikasi_email_lower on public.notifikasi (lower(email), dibuat_at desc);
analyze public.peserta; analyze public.penugasan; analyze public.pengajar; analyze public.notifikasi;
