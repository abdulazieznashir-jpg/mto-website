-- Web Push admin: tabel push_kunci (kunci VAPID + rahasia), push_langganan, RPC push_simpan/push_hapus/push_kunci_publik/push_perangkat_saya,
-- ekstensi pg_net, trigger trg_push_notifikasi_admin pada notifikasi_admin. Diterapkan langsung lewat execute_sql; ini catatan.
-- Kunci privat sengaja tidak ditulis di sini.
select 1;
-- Keuangan: RPC keu_notifikasi_saya() dan keu_notifikasi_baca() (akses finance/owner lewat _boleh_keuangan). Dicatat saja.
