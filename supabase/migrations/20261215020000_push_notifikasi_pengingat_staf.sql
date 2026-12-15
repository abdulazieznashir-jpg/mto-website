-- Push untuk notifikasi dalam-situs (trigger trg_push_notifikasi), pengingat staf WFH (kirim_pengingat_staf + pg_cron 'pengingat-staf' tiap 5 menit:
-- belum absen masuk, jeda 30 menit), tabel pengingat_staf_log, kolom absensi_jeda.diingatkan_at. Diterapkan lewat execute_sql; ini catatan.
select 1;
