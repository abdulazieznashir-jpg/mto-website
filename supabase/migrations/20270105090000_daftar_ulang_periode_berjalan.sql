-- Laporan bug #11 dan #13: daftar ulang loncat ke periode berikutnya karena periode yang sedang berjalan ditolak.
-- Aturan baru: periode harus mulai sesudah masa belajar sekarang selesai, dan belum berakhir.
-- Hanya dua baris itu yang diganti, supaya perubahan lain pada fungsi tidak tertimpa.
do $migrasi$
declare
  asal text := pg_get_functiondef('public.admin_buat_daftar_ulang(bigint,jsonb)'::regprocedure);
  baru text;
begin
  baru := replace(asal,
    'v_paling_awal := greatest(current_date,v_lama_sampai+1);',
    'v_paling_awal := v_lama_sampai+1;');
  baru := replace(baru,
    $lama$if g_awal.mulai < v_paling_awal then raise exception 'Gelombang harus dimulai setelah durasi peserta saat ini berakhir'; end if;$lama$,
    $ganti$if g_awal.mulai < v_paling_awal then raise exception 'Gelombang harus dimulai setelah durasi peserta saat ini berakhir'; end if;
  if g_awal.berakhir < current_date then raise exception 'Periode yang dipilih sudah selesai'; end if;$ganti$);
  if position('v_paling_awal := v_lama_sampai+1;' in baru) = 0 or position('Periode yang dipilih sudah selesai' in baru) = 0 then
    raise exception 'Isi fungsi sudah berubah; periksa dulu sebelum menerapkan.';
  end if;
  execute baru;
end $migrasi$;
