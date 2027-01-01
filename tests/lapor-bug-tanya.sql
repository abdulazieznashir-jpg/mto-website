-- Uji alur tanya-jawab laporan bug di Postgres tiruan (bukan database asli). Cara menjalankan: lihat tests/lapor-bug-tanya.sh
\set ON_ERROR_STOP 1
create function jadi(e text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('email', e)::text, false) $$;
create function gagal(q text, pola text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then if sqlerrm ~ pola then return; end if; raise exception 'pesan salah: % (harap %)', sqlerrm, pola; end;
  raise exception 'seharusnya gagal: %', q; end $$;
create function ya(b boolean, n text) returns void language plpgsql as $$ begin if b is not true then raise exception 'GAGAL: %', n; end if; raise notice 'ok %', n; end $$;
do $$
declare o text := 'pembina@contoh.invalid'; i text := 'idris@contoh.invalid'; r text := 'mahkota.to15@gmail.com'; g text := 'shofi@x.id'; s text := 'sidik@x.id'; id_ bigint; j jsonb; n int;
begin
  -- data lama
  perform ya((select tanya_ke = g and tanya_at is not null from laporan_bug where id = 1), 'pertanyaan lama menunggu pelapor');
  perform ya((select count(*) from laporan_bug_pesan where laporan_id = 1 and jenis = 'tanya') = 1 and (select count(*) from laporan_bug_pesan where laporan_id = 2 and jenis = 'arsip') = 1, 'riwayat lama dipindah');
  perform ya((select count(*) from notifikasi) + (select count(*) from notifikasi_admin) = 0, 'migrasi tidak mengirim notifikasi');
  -- lapor -> pembina tanya pelapor -> pelapor tidak tahu -> Idris tidak tahu -> Rahadi menjawab
  perform jadi(g); id_ := lapor_bug_kirim('Murid Enung belum ada', '', '/profil#saya', '{}', null);
  perform gagal(format('select lapor_bug_tanya(%s, %L, %L)', id_, i, 'halo halo'), 'Khusus Owner');
  perform gagal(format('select lapor_bug_jawab(%s, %L)', id_, 'jawab'), 'sudah dijawab');
  perform gagal(format('select lapor_bug_tujuan(%s)', id_), 'sudah dijawab');
  perform jadi(o); j := lapor_bug_tujuan(id_);
  perform ya((select array_agg(x ->> 'nama') from jsonb_array_elements(j) x) = array['Shofi','Muhammad Idris','Rahadi','Sidik'], 'pilihan Owner: pelapor, petugas, pengajar aktif berakun');
  perform gagal(format('select lapor_bug_tanya(%s, %L, %L)', id_, 'tanpaakun@x.id', 'halo halo'), 'Pilih dulu');
  perform gagal(format('select lapor_bug_tanya(%s, %L, %L)', id_, o, 'halo halo'), 'Pilih dulu');
  perform gagal(format('select lapor_bug_tanya(%s, %L, %L)', id_, g, '  a '), 'Tulis dulu');
  perform gagal('select lapor_bug_tanya(999, ''x'', ''halo halo'')', 'tidak ditemukan');
  perform lapor_bug_tanya(id_, upper(g), 'Enung masih belajar?');
  perform ya((select count(*) from notifikasi where email = g) = 1, 'pengajar dapat notifikasi');
  perform ya((select status = 'dikerjakan' and tanya_ke = g from laporan_bug where id = id_), 'status dan pemegang');
  perform ya((select x ->> 'menunggu' from jsonb_array_elements(lapor_bug_daftar() -> 'laporan') x where (x ->> 'id')::bigint = id_) = 'Shofi', 'Owner melihat siapa yang ditunggu');
  perform jadi(i); perform gagal(format('select lapor_bug_jawab(%s, %L)', id_, 'serobot'), 'sudah dijawab');
  perform ya(jsonb_array_length(lapor_bug_daftar() -> 'tugas') = 0, 'Idris belum melihatnya');
  perform jadi(g); j := lapor_bug_tujuan(id_);
  perform ya((select array_agg(x ->> 'nama') from jsonb_array_elements(j) x) = array['Muhammad Idris','Rahadi'], 'pengajar hanya bisa meneruskan ke petugas');
  perform gagal(format('select lapor_bug_tidak_tahu(%s, %L, null, null)', id_, s), 'tidak bisa dipilih');
  perform gagal(format('select lapor_bug_tidak_tahu(%s, %L, null, %L)', id_, i, 'pertanyaan lama'), 'baru saja diganti');
  perform lapor_bug_tidak_tahu(id_, i, 'mungkin Ustadz Idris tahu', 'Enung masih belajar?');
  perform gagal(format('select lapor_bug_jawab(%s, %L)', id_, 'telat'), 'sudah dijawab');
  select x into j from jsonb_array_elements(lapor_bug_daftar() -> 'laporan') x where (x ->> 'id')::bigint = id_;
  perform ya(j ->> 'pertanyaan' = '' and j ->> 'menunggu' = 'Muhammad Idris', 'pelapor tahu sedang ditanyakan ke siapa');
  perform jadi(i); j := lapor_bug_daftar();
  perform ya(j #>> '{tugas,0,pertanyaan}' = 'Enung masih belajar?' and j #>> '{tugas,0,nama}' = 'Shofi' and j #>> '{tugas,0,pesan,0,isi}' = 'mungkin Ustadz Idris tahu', 'Idris melihat laporan dan catatannya');
  perform ya(not (j -> 'tugas' -> 0) ?| array['email','info','gambar'], 'email, info, gambar pelapor tidak ikut');
  j := lapor_bug_tujuan(id_);
  perform ya((select array_agg(x ->> 'nama') from jsonb_array_elements(j) x) = array['Rahadi','Sidik'], 'Idris: tidak bisa balik ke yang sudah tidak tahu');
  perform gagal(format('select lapor_bug_tidak_tahu(%s, %L, null, null)', id_, g), 'tidak bisa dipilih');
  perform lapor_bug_tidak_tahu(id_, r, '', null);
  perform ya((select count(*) from notifikasi_admin where penerima = r) = 1, 'Rahadi dapat notifikasi');
  perform jadi(r); perform ya(lapor_bug_tujuan(id_) = '[]'::jsonb, 'orang ketiga: hanya bisa kembali ke Pembina');
  perform lapor_bug_jawab(id_, 'Masih, sejak 27 Des', 'Enung masih belajar?');
  perform gagal(format('select lapor_bug_jawab(%s, %L)', id_, 'dua kali'), 'sudah dijawab');
  perform ya((select jawaban = 'Rahadi: Masih, sejak 27 Des' and tanya_ke = '' from laporan_bug where id = id_), 'jawaban tercatat di kolom lama');
  perform ya((select riwayat_tanya like '%Tidak tahu (Shofi)%diteruskan ke Muhammad Idris%Jawab (Rahadi): Masih%' from laporan_bug where id = id_), 'riwayat lengkap');
  perform jadi(g); select x into j from jsonb_array_elements(lapor_bug_daftar() -> 'laporan') x where (x ->> 'id')::bigint = id_;
  perform ya(j ->> 'jawaban' = '' and j ->> 'riwayat_tanya' = '' and j::text not like '%27 Des%', 'jawaban orang lain tidak bocor ke pelapor');
  perform jadi(o); select x into j from jsonb_array_elements(lapor_bug_daftar() -> 'laporan') x where (x ->> 'id')::bigint = id_;
  perform ya(jsonb_array_length(j -> 'pesan') = 4 and (j #>> '{pesan,0,saya}')::boolean and not (j #>> '{pesan,3,saya}')::boolean, 'Owner melihat seluruh percakapan');
  -- kembali ke Pembina
  perform lapor_bug_tanya(id_, i, 'Sejak tanggal berapa?'); perform jadi(i); perform lapor_bug_tidak_tahu(id_, null, 'lupa', null);
  perform ya((select jawaban = 'Tidak tahu (Muhammad Idris): lupa' and tanya_ke = '' from laporan_bug where id = id_), 'tidak tahu kembali ke Pembina');
  perform ya(exists (select 1 from notifikasi_admin where penerima = o and judul like '%tidak tahu'), 'Pembina dikabari');
  -- cara lama lewat SQL
  update laporan_bug set pertanyaan = 'Lewat SQL?', jawaban = '' where id = id_;
  perform ya((select tanya_ke = g and tidak_tahu = '{}' from laporan_bug where id = id_), 'SQL tanpa tanya_ke: ke pelapor');
  select count(*) into n from laporan_bug_pesan where laporan_id = id_;
  update laporan_bug set balasan = 'catatan', diubah_at = now() where id = id_;
  perform ya((select count(*) from laporan_bug_pesan where laporan_id = id_) = n, 'ubah kolom lain tidak menggandakan pertanyaan');
  update laporan_bug set pertanyaan = 'Untuk Idris', jawaban = '', tanya_ke = i where id = id_;
  perform ya((select tanya_ke = i from laporan_bug where id = id_), 'SQL dengan tanya_ke');
  perform gagal(format('update laporan_bug set pertanyaan = %L, tanya_ke = %L where id = %s', 'x?', 'asing@x.id', id_), 'tidak dikenal');
  update laporan_bug set jawaban = 'dijawab lewat WA' where id = id_;
  perform ya((select tanya_ke = '' from laporan_bug where id = id_), 'SQL menjawab: pemegang dilepas');
  -- ditutup lalu dibuka lagi
  perform jadi(o); perform lapor_bug_tanya(id_, g, 'Sebelum ditutup?'); perform lapor_bug_ubah(id_, 'selesai', 'beres');
  perform jadi(g); perform gagal(format('select lapor_bug_jawab(%s, %L)', id_, 'telat'), 'sudah ditutup');
  perform jadi(o); perform gagal(format('select lapor_bug_tanya(%s, %L, %L)', id_, g, 'halo halo'), 'sudah ditutup');
  perform lapor_bug_ubah(id_, 'dikerjakan', ''); perform jadi(g); perform lapor_bug_jawab(id_, 'ok');
  -- Idris sebagai pelapor; laporan Owner sendiri
  perform jadi(i); id_ := lapor_bug_kirim('Laporan dari Idris', '', '/admin', '{}', null); perform jadi(o);
  perform ya((select array_agg(x ->> 'nama') from jsonb_array_elements(lapor_bug_tujuan(id_)) x) = array['Muhammad Idris','Rahadi','Shofi','Sidik'], 'pelapor petugas tidak tampil dua kali');
  perform lapor_bug_tanya(id_, i, 'Maksudnya apa?'); perform jadi(i); perform ya((select count(*) from jsonb_array_elements(lapor_bug_tujuan(id_)) x where x ->> 'jenis' = 'pengajar') = 2, 'Idris bisa bertanya ke pengajar');
  perform lapor_bug_tidak_tahu(id_, s, 'tanya beliau', null); perform jadi(s);
  perform ya((select x ->> 'pertanyaan' from jsonb_array_elements(lapor_bug_daftar() -> 'tugas') x) = 'Maksudnya apa?', 'pengajar lain menerima');
  perform jadi(o); id_ := lapor_bug_kirim('Laporan Owner', '', '/admin', '{}', null);
  perform ya(not exists (select 1 from jsonb_array_elements(lapor_bug_tujuan(id_)) x where x ->> 'jenis' = 'pelapor'), 'Owner tidak bertanya ke dirinya');
  perform lapor_bug_tanya(id_, i, 'Idris, betul?');
  perform ya((select not (x ->> 'untuk_saya')::boolean from jsonb_array_elements(lapor_bug_daftar() -> 'laporan') x where (x ->> 'id')::bigint = id_), 'laporan Owner yang ditanyakan ke Idris bukan untuk Owner');
  -- pengingat
  update laporan_bug set tanya_ke = '', pertanyaan = '' where true; delete from notifikasi; delete from notifikasi_admin;
  perform lapor_bug_tanya(id_, r, 'Tolong dicek'); delete from notifikasi_admin;
  perform ya(lapor_bug_ingatkan(date_trunc('day', now()) + interval '1 day 20 hours') = 0, 'jam 03 WIB tidak mengingatkan');
  perform ya(lapor_bug_ingatkan(date_trunc('day', now()) + interval '2 days 3 hours') = 1, 'jam 10 WIB mengingatkan');
  perform ya(lapor_bug_ingatkan(date_trunc('day', now()) + interval '2 days 4 hours') = 0, 'belum 12 jam lagi: diam');
  perform ya((select count(*) from notifikasi_admin) = 1, 'pengingat pertama hanya ke yang ditanya');
  perform ya(lapor_bug_ingatkan(date_trunc('day', now()) + interval '3 days 3 hours') = 1, 'pengingat kedua terkirim');
  perform ya((select count(*) from notifikasi_admin where penerima = o) = 1, 'pengingat kedua: Pembina ikut dikabari');
  perform ya(lapor_bug_ingatkan(date_trunc('day', now()) + interval '5 days 3 hours') = 0, 'paling banyak dua kali');
  perform ya((select count(*) from laporan_bug_pesan where laporan_id = id_) = 2, 'pengingat tidak menambah pesan');
  perform jadi(g); perform ya(guru_latihan_lulus(array['tanyabug', 'lapor', 'ngawur']), 'lulus latihan diterima'); perform ya((select count(*) from guru_latihan where email = g) = 2, 'latihan baru tercatat, latihan lain tidak ikut macet');
  -- tanpa login
  perform set_config('request.jwt.claims', '', false); perform gagal('select lapor_bug_daftar()', 'Masuk dulu'); perform gagal('select lapor_bug_jawab(1, ''abc'')', 'Masuk dulu');
end $$;
-- hak akses
set role authenticated;
do $$ begin perform 1 from public.laporan_bug_pesan; raise exception 'tabel terbuka'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public._lapor_tujuan(1, 'pembina@contoh.invalid'); raise exception 'fungsi dalam terbuka'; exception when insufficient_privilege then null; end $$;
do $$ begin perform public.lapor_bug_ingatkan(); raise exception 'pengingat terbuka'; exception when insufficient_privilege then null; end $$;
reset role;
\echo LULUS
