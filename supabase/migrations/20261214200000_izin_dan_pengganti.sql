-- Izin guru (kehadiran 'G') dan sesi pengganti. Sudah diterapkan ke DB (apply_migration izin_dan_pengganti).
-- Perubahan: constraint kehadiran + 'G'; catatan_sesi.pengganti boolean; guru_sesi_simpan menerima G;
-- guru_sesi_lengkap menyimpan pengganti; _kelas_ringkas menambah g, pengganti_sudah, utang_pengganti;
-- guru_kelas_detail mengembalikan pengganti per sesi.
alter table public.catatan_sesi drop constraint if exists catatan_sesi_kehadiran_check;
alter table public.catatan_sesi add constraint catatan_sesi_kehadiran_check check (kehadiran in ('H','I','S','A','G'));
alter table public.catatan_sesi add column if not exists pengganti boolean not null default false;
