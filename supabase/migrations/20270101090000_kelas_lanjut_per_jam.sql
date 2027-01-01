-- Permintaan Pembina: murid yang sudah bayar dimasukkan ke kelas tiap jam, 05.00-22.00 WIB, terakhir 22.30 WIB (jadwal cron memakai UTC).
select cron.schedule('kelas-lanjut-otomatis', '0 22,23,0-15 * * *', 'select public.kelas_lanjut_otomatis()');
select cron.schedule('kelas-lanjut-otomatis-akhir', '30 15 * * *', 'select public.kelas_lanjut_otomatis()');
