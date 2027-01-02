-- Dijalankan oleh tests/arah.sh
create function jadi(e text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('email', e)::text, false) $$;
create function sama(nama text, a anyelement, b anyelement) returns void language plpgsql as $$ begin
  if a is distinct from b then raise exception 'GAGAL %: % bukan %', nama, a, b; end if; raise notice 'OK   %', nama; end $$;
create function tolak(nama text, q text, pola text) returns void language plpgsql as $$ begin
  execute q; raise exception 'GAGAL_TIDAK_DITOLAK %', nama;
exception when others then if sqlerrm like 'GAGAL_TIDAK%' or sqlerrm !~* pola then raise exception 'GAGAL %: %', nama, sqlerrm; end if; raise notice 'OK   %', nama; end $$;
do $$
declare d jsonb; t jsonb; i bigint; l bigint;
begin
  -- Angka contoh, bukan target asli (repo ini publik)
  t := _target_pecah(10000000);
  perform sama('omzet baru', (t->>'omzet_baru')::bigint, 4000000::bigint); perform sama('peserta baru', (t->>'closing_baru')::int, 20); perform sama('leads', (t->>'leads')::int, 100);
  perform sama('organik', (t->>'organik')::int, 10); perform sama('iklan', (t->>'biaya_iklan')::numeric, 900000::numeric); perform sama('peserta', (t->>'peserta')::int, 50); perform sama('pengajar', (t->>'pengajar')::int, 10);
  perform sama('KPI tidak dobel saat migrasi diulang', (select count(*) from kpi), (select count(distinct kode) from kpi));

  perform jadi('pembina@x.id'); d := arah_data();
  perform sama('omzet siklus (tanpa dobel dan tanpa perkiraan)', (d#>>'{nilai,omzet}')::bigint, 899000::bigint);
  perform sama('omzet baru', (d#>>'{nilai,omzet_baru}')::bigint, 300000::bigint);
  perform sama('hari ke', (d->>'hari_ke')::int, 24);
  perform sama('jumlah orang di tim', jsonb_array_length(d->'tim'), 6);
  t := (select x from jsonb_array_elements(d->'tim') x where x->>'email'='dm1@x.id');
  perform sama('target dibagi 2 Deal Maker aktif', (t#>>'{kpi,0,target}')::int, 10);
  perform sama('lead diam: K7 sudah ditangani, K77 belum, hari ini belum dihitung', (t#>>'{kpi,3,nilai}')::int, 1);
  perform sama('konversi', (t#>>'{kpi,2,nilai}')::numeric, 25.0);
  t := (select x from jsonb_array_elements(d->'tim') x where x->>'peran'='aftersales');
  perform sama('retensi: yang sudah bayar tanpa kelas dihitung lanjut', (t#>>'{kpi,1,nilai}')::numeric, 66.7); perform sama('alasan berhenti: target', (t#>>'{kpi,3,target}')::int, 1);
  t := (select x from jsonb_array_elements(d->'tim') x where x->>'peran'='medsos'); perform sama('organik tanpa dobel', (t#>>'{kpi,1,nilai}')::int, 2);

  -- Biaya iklan harian dari selisih total
  delete from iklan_harian; insert into iklan_harian(tanggal,total_siklus) values('2026-12-31',5000000),('2027-01-01',5500000);
  update owner_biaya set jumlah = 6200000 where bulan='2026-12-10' and kategori='marketing'; update owner_biaya set jumlah = 1 where bulan='2026-11-10';
  d := arah_iklan();
  perform sama('biaya hari ini', (d#>>'{hari,0,biaya}')::int, 700000); perform sama('biaya kemarin', (d#>>'{hari,1,biaya}')::int, 500000);
  perform sama('hari tanpa pembanding tetap kosong', d#>>'{hari,2,biaya}', null::text); perform sama('siklus lama tidak mengubah catatan hari ini', (select total_siklus from iklan_harian where tanggal='2027-01-02'), 6200000::bigint);
  perform iklan_harian_atur('2026-12-31', 123000); d := arah_iklan(); perform sama('isian tangan dipakai', (d#>>'{hari,2,biaya}')::int, 123000); perform sama('hari sesudahnya tetap', (d#>>'{hari,1,biaya}')::int, 500000);
  perform iklan_harian_atur('2026-12-31', null); d := arah_iklan(); perform sama('dikosongkan = otomatis lagi', d#>>'{hari,2,biaya}', null::text);
  perform sama('jumlah siklus', jsonb_array_length(d->'siklus'), 5);

  -- Suara
  perform jadi('p1@x.id'); i := suara_kirim('saran', 'Jadwal', 'Mohon ada kelas malam'); perform sama('peserta terkirim', (select dari||nama from suara where id=i), 'pesertaPeserta Satu');
  perform sama('notifikasi Pembina', (select count(*) from notifikasi_admin), 1::bigint);
  perform tolak('peserta tidak bisa isi alasan batal', $q$select suara_kirim('batal','Harga','','Fulan')$q$, 'tim admin'); perform tolak('peserta tidak bisa baca semua', 'select arah_suara()', 'khusus');
  perform tolak('peserta tidak bisa baca target', 'select arah_data()', 'khusus'); perform sama('peserta tidak punya target', target_saya(), null::jsonb);
  perform tolak('peserta tidak bisa lihat target staf', $q$select target_saya('dm1@x.id')$q$, 'hanya untuk');
  for n in 1..9 loop perform suara_kirim('kritik','Lainnya','kritik ke '||n); end loop; perform tolak('batas kiriman', $q$select suara_kirim('kritik','Lainnya','kelebihan')$q$, 'batas');
  perform jadi('as@x.id'); perform suara_kirim('berhenti','Biaya','','Peserta Dua'); perform sama('notifikasi tidak untuk alasan berhenti', (select count(*) from notifikasi_admin where isi=''), 0::bigint);
  perform tolak('alasan berhenti tanpa nama', $q$select suara_kirim('berhenti','Biaya','','')$q$, 'nama');
  perform jadi('pembina@x.id'); d := arah_suara(); perform sama('berhenti tercatat', (d#>>'{berhenti,0,tercatat}')::bool, true); perform sama('alasan leads', (select (x->>'semua')::int from jsonb_array_elements(d->'leads') x where x->>'alasan'='Keberatan Harga'), 1);
  perform sama('email pengirim tidak ikut', d#>'{suara,0}' ? 'email', false); perform tolak('selesai wajib tulis hasil', format('select suara_tindak(%s,''selesai'','''')', i), 'tindak');

  -- Inovasi
  l := inovasi_simpan(jsonb_build_object('judul','Kelas malam','suara_id',i)); perform sama('kode berikutnya', (select kode from inovasi where id=l), 'INV-003'); perform sama('saran tertaut', (select status from suara where id=i), 'ditindak');
  perform tolak('maksimal 2 aktif', format('select inovasi_status(%s,''aktif'')', l), 'sudah ada 2');
  perform inovasi_status((select id from inovasi where kode='INV-002'),'dihentikan'); perform tolak('aktif butuh 3 langkah', format('select inovasi_status(%s,''aktif'')', l), 'minimal 3');
  for n in 1..3 loop perform inovasi_langkah_simpan(l, null, 'langkah '||n, 'Idris', '2027-02-01'); end loop; perform inovasi_status(l,'aktif'); perform sama('aktif', (select status from inovasi where id=l), 'aktif');
  perform inovasi_simpan(jsonb_build_object('id',l,'judul','Kelas malam B')); perform sama('ubah judul tidak menghapus deskripsi', (select judul from inovasi where id=l), 'Kelas malam B');

  -- KPI manual
  perform jadi('md@x.id'); t := target_saya(); perform sama('medsos: 5 butir', jsonb_array_length(t->'kpi'), 5); i := (t#>>'{kpi,0,id}')::bigint;
  perform kpi_catat_tambah(i,'2027-01-02','https://ig/1'); perform sama('konten tercatat', (target_saya()#>>'{kpi,0,nilai}')::int, 1); perform tolak('dobel ditolak', format('select kpi_catat_tambah(%s,''2027-01-01'',''https://ig/1'')', i), 'sama');
  perform tolak('tanggal depan', format('select kpi_catat_tambah(%s,''2027-01-03'',''https://ig/2'')', i), 'siklus'); perform jadi('as@x.id'); perform tolak('bukan pemegang', format('select kpi_catat_tambah(%s,''2027-01-02'',''xxx'')', i), 'memegang');
  perform tolak('hapus milik orang', format('select kpi_catat_hapus(%s)', (select max(id) from kpi_catat)), 'catatan anda'); perform sama('After Sales tidak melihat omzet total', target_saya()::text !~ 'ow_omzet', true);
  perform jadi('arifah@x.id'); perform sama('observasi hanya untuk Fauzan', target_saya()::text ~ 'hr_observasi', false); perform jadi('fauzan@x.id'); perform sama('Fauzan melihat observasi', target_saya()::text ~ 'hr_observasi', true);
  perform jadi('pembina@x.id'); perform kpi_atur(i, 30); perform sama('target diubah', (select target from kpi where id=i), 30::numeric); perform tolak('target turunan', format('select kpi_atur(%s,5)', (select id from kpi where kode='dm_closing')), 'mengikuti');
  perform arah_asumsi_atur('{"porsi_baru":50,"rata_baru":200000,"konversi":20,"cpl":10000,"organik":10,"omzet_peserta":200000,"peserta_pengajar":5}'); perform sama('rumus baru', (_target_pecah(10000000)->>'leads')::int, 125);
  perform tolak('rumus ngawur', $q$select arah_asumsi_atur('{"porsi_baru":0,"rata_baru":1}')$q$, 'belum benar');
end $$;
set role authenticated;
select tolak('tabel tertutup: '||t, 'select * from '||t, 'permission') from unnest(array['suara','inovasi','kpi','kpi_catat','target_asumsi','target_jangka','target_tonggak','iklan_harian','inovasi_langkah']) t;
select tolak('fungsi dalam tertutup', 'select * from _transaksi(''2026-12-10'',''2027-01-09'')', 'permission');
reset role; set role anon; select tolak('tanpa masuk: target', 'select arah_data()', 'permission');
reset role;
-- Daftar yang perlu ditanya: hanya After Sales dan Pembina; yang sudah lanjut tidak ikut.
select jadi('as@x.id'); select sama('daftar berhenti: hanya yang tidak lanjut', jsonb_array_length(berhenti_daftar()), 1); select sama('sudah tercatat', (berhenti_daftar()#>>'{0,tercatat}')::bool, true);
-- Nama sama di periode lain tidak menutup; dicatat dua kali tetap satu orang; lewat email dan periode cocok.
update suara set dibuat_at = '2026-06-01' where jenis = 'berhenti'; select sama('catatan lama tidak menutup', (berhenti_daftar()#>>'{0,tercatat}')::bool, false);
select suara_kirim('berhenti','Biaya','','Nama Diketik Lain','p2@x.id','P77'); select suara_kirim('berhenti','Biaya','','Nama Diketik Lain','p2@x.id','P77');
select sama('cocok lewat email', (berhenti_daftar()#>>'{0,tercatat}')::bool, true); select sama('KPI menghitung orang, bukan kiriman', (select (x->>'nilai')::int from jsonb_array_elements(target_saya()->'kpi') x where x->>'kode' = 'as_alasan'), 1);
select jadi('dm1@x.id'); select tolak('daftar berhenti: Deal Maker ditolak', 'select berhenti_daftar()', 'khusus');
select jadi('p1@x.id'); select tolak('daftar berhenti: peserta ditolak', 'select berhenti_daftar()', 'khusus');
-- Latihan invoice guru
select jadi('g1@x.id'); select sama('misi invoice dicatat', guru_latihan_lulus(array['invoice','ngawur']), true); select sama('misi karangan diabaikan', (select count(*) from guru_latihan), 1::bigint);
