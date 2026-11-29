-- Kolom formulir pendaftaran yang sebelumnya belum ada. Sudah dijalankan di proyek mto-peserta.
alter table public.pendaftaran
  add column if not exists pekerjaan text,
  add column if not exists doa_harapan text,
  add column if not exists nama_wali text,
  add column if not exists wa_wali text,
  add column if not exists periode_berakhir date;
