-- Akun After Sales: Muhammad Idris (muhidris632@gmail.com) menggantikan akun lama Idris (mahkota.to3@gmail.com).
-- Hak admin, penugasan tugas, notifikasi admin, dan kesepakatan dipindah ke akun baru. Akun lama keluar dari daftar staf.
-- Data pribadi akun lama (profil, progres, riwayat audit) tidak disentuh.
do $ganti$
declare
  lama constant text := 'mahkota.to3@gmail.com';
  baru constant text := 'muhidris632@gmail.com';
  r record; def text; n int := 0;
begin
  -- 1. Semua fungsi yang menulis email lama sebagai admin: tulis ulang dengan email baru (hak akses/ACL tetap).
  for r in select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%' || lama || '%' loop
    def := replace(pg_get_functiondef(r.oid), lama, baru);
    execute def;
    n := n + 1;
  end loop;
  raise notice 'fungsi ditulis ulang: %', n;

  -- 2. Data penugasan dan notifikasi.
  update public.tugas_master set pic = array_replace(pic, lama, baru) where lama = any(pic);
  update public.notifikasi_admin set penerima = baru where penerima = lama;
  update public.notifikasi_admin_baca set admin_email = baru where admin_email = lama;
  update public.isu set diselesaikan_oleh = baru where diselesaikan_oleh = lama;
  update public.kesepakatan set email = baru, syarat = jsonb_set(syarat, '{nama_lengkap}', '"Muhammad Idris"') where email = lama;

  -- 3. Daftar staf: akun lama keluar, akun baru menempati posisinya.
  delete from public.staf where email = lama;
  update public.staf set nama = 'Muhammad Idris', urutan = 1, libur_rutin = '{1}' where email = baru;
end
$ganti$;
