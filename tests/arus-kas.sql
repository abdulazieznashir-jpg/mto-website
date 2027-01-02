do $$
declare d jsonb; u int; function_gagal text;
begin
  perform set_config('request.jwt.claims','{"email":"pembina@x.id"}',false);
  d := kas_halaman();
  raise notice 'jadwal: %', (select string_agg((j->>'tanggal')||' '||(j->>'nama')||' '||(j->>'jumlah'), E'\n        ' order by j->>'tanggal') from jsonb_array_elements(d->'jadwal') j);
  raise notice 'arus: % | laba %', d->'arus', d#>>'{arus,laba}';
  raise notice 'selisih % | habis % | tagih % | koreksi %', d->'selisih', d->'habis', d->'tagih', d->'koreksi';
  assert (select sum((j->>'jumlah')::int) from jsonb_array_elements(d->'jadwal') j where j->>'jenis'='honor') = 300000, 'honor: yang lunas tidak ikut';
  assert (select count(*) from jsonb_array_elements(d->'jadwal') j where j->>'jenis'='honor') = 2, 'honor dua gelombang';
  assert (select j->>'jumlah' from jsonb_array_elements(d->'jadwal') j where j->>'jenis'='gaji') = '1000000', 'gaji: yang lunas dan nonaktif tidak ikut';
  assert (select j->>'tanggal' from jsonb_array_elements(d->'jadwal') j where j->>'nama'='Langganan Canva') = '2027-02-01', 'tagihan berikutnya';
  assert (select j->>'tanggal' from jsonb_array_elements(d->'jadwal') j where j->>'nama'='Langganan Google') = '2027-02-02', 'tanpa tanggal: paling akhir';
  assert not exists (select 1 from jsonb_array_elements(d->'jadwal') j where j->>'nama'='Langganan Lama'), 'langganan berhenti';
  assert (select sum((j->>'jumlah')::int) from jsonb_array_elements(d->'jadwal') j where j->>'jenis'='iklan') = 2600000, 'iklan: sisa 200rb + 24/31 x 3,1jt';
  assert d#>>'{selisih,0,jumlah}' = '-800000' and jsonb_array_length(d->'selisih') = 1, 'selisih: 2jt + 300rb tercatat, jadi 1,5jt';
  assert d#>>'{habis,belum}' = '1' and d#>>'{habis,murid}' = '2', 'belum daftar ulang';
  assert (d#>>'{tagih,n}')::int = 1, 'tagihan lama tidak ikut';
  assert (d#>>'{arus,owner}')::int = 700000 and (d#>>'{arus,honor}')::int = 100000, 'keluar';
  assert (d#>>'{arus,laba}')::int = 3000000-300000-1550000-600000-161000, 'laba';
  -- honor lewat tempo dari periode yang tidak ada di tabel jadwal
  insert into kelas_murid values('p9@x.id','g9@x.id','P76','G2'); d := kas_halaman();
  assert exists (select 1 from jsonb_array_elements(d->'jadwal') j where j->>'nama'='Honor pengajar P76 gelombang 2' and j->>'tanggal'='2026-11-26'), 'honor lewat tempo';
  -- utang dan cicilan
  perform kas_utang_simpan(null,'Tagihan Meta',1000000,'2027-01-08','akun lama'); u := (select max(id) from kas_utang);
  perform kas_utang_bayar(u,400000,'2027-01-02',1);
  d := kas_halaman();
  assert d#>>'{utang,0,sisa}' = '600000' and (d#>>'{arus,utang}')::int = 400000 and (d#>>'{arus,lain}')::int = 0, 'cicilan';
  assert (select j->>'jumlah' from jsonb_array_elements(d->'jadwal') j where j->>'jenis'='utang') = '600000', 'utang masuk jadwal';
  begin perform kas_utang_bayar(u,700000,'2027-01-02',1); raise exception 'LOLOS'; exception when others then assert sqlerrm like 'Lebih besar%', sqlerrm; end;
  begin perform kas_utang_hapus(u); raise exception 'LOLOS'; exception when others then assert sqlerrm like 'Utang ini sudah%', sqlerrm; end;
  begin perform kas_utang_simpan(u,'Tagihan Meta',300000); raise exception 'LOLOS'; exception when others then assert sqlerrm like 'Jumlah utang lebih%', sqlerrm; end;
  perform kas_utang_bayar(u,600000,'2027-01-02',2); d := kas_halaman();
  assert d#>>'{utang,0,sisa}' = '0' and jsonb_array_length(d#>'{utang,0,riwayat}') = 2 and not exists (select 1 from jsonb_array_elements(d->'jadwal') j where j->>'jenis'='utang'), 'lunas: riwayat ada, jadwal tidak';
  perform kas_utang_simpan(u,'Tagihan Meta',1000000,'2027-01-08',null,true); d := kas_halaman(); assert (d#>>'{arus,utang}')::int = 0 and (d#>>'{arus,iklan}')::int = 600000, 'tagihan iklan tidak dobel';
  perform kas_utang_simpan(u,'Tagihan Meta',1000000,'2027-01-08',null,false); assert (kas_halaman()#>>'{arus,utang}')::int = 1000000, 'kembali jadi utang biasa';
  -- langganan yang dibayar pindah ke bulan berikutnya; yang tanpa tanggal jadi punya tanggal
  perform kas_catat_simpan('2027-01-03','keluar',16000,1,null,null,'langganan',(select id from biaya_rutin where nama='Google'));
  perform kas_catat_simpan('2027-01-15'::date - 13,'keluar',50000,1,null,null,'langganan',(select id from biaya_rutin where nama='Hosting'));
  d := kas_halaman(); assert not exists (select 1 from jsonb_array_elements(d->'jadwal') j where j->>'nama'='Langganan Google'), 'Google: 3 Feb, di luar 30 hari';
  assert (select j->>'tanggal' from jsonb_array_elements(d->'jadwal') j where j->>'nama'='Langganan Hosting') = '2027-01-22', 'bayar 2 Jan bukan untuk tagihan 22 Jan';
  update biaya_rutin set catatan='tagihan tanggal 5' where nama='Hosting'; d := kas_halaman();
  assert not exists (select 1 from jsonb_array_elements(d->'jadwal') j where j->>'nama'='Langganan Hosting'), 'bayar 2 Jan = lunas untuk tagihan 5 Jan';
  delete from kas_catat where rutin_id is not null;
  -- staf nonaktif yang masih bekerja di siklus lalu tetap ditagihkan; biaya iklan kosong memakai catatan
  assert not exists (select 1 from jsonb_array_elements(d->'jadwal') j where j->>'ket' like '%Cici%'), 'nonaktif tanpa absensi';
  -- iklan dan langganan dicatat: tidak dihitung dua kali
  perform kas_catat_simpan('2027-01-02','keluar',250000,1,null,'Iklan','iklan'); perform kas_catat_simpan('2027-01-02','keluar',70000,1,null,'Pulsa');
  d := kas_halaman(); assert (d#>>'{arus,lain}')::int = 70000 and (d#>>'{arus,iklan}')::int = 600000, 'iklan tidak dobel';
  delete from owner_biaya; assert (kas_halaman()#>>'{arus,iklan}')::int = 250000, 'biaya iklan kosong: pakai catatan';
  -- selain Pembina ditolak
  perform set_config('request.jwt.claims','{"email":"a@x.id"}',false);
  foreach function_gagal in array array['select kas_halaman()','select kas_utang_simpan(null,''x'',1)','select kas_utang_bayar(1,1,''2027-01-01'',1)','select kas_utang_hapus(1)','select kas_catat_simpan(''2027-01-01'',''keluar'',1,1)'] loop
    begin execute function_gagal; raise exception 'LOLOS %', function_gagal; exception when others then assert sqlerrm like 'Hanya owner%', sqlerrm; end;
  end loop;
  assert not has_table_privilege('authenticated','kas_utang','select') and not has_function_privilege('anon','kas_halaman()','execute'), 'hak akses';
  -- kembalikan data contoh untuk tests/arus-kas.cjs
  update biaya_rutin set catatan = 'tagihan tanggal 22' where nama = 'Hosting'; insert into owner_biaya values('2026-12-10', 'marketing', 600000); delete from kas_catat; delete from kas_utang;
  raise notice 'SEMUA LULUS';
end $$;
