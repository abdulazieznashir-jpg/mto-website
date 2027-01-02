#!/bin/bash
# Uji alur ACC koreksi mukafaah di database Postgres KOSONG milik sendiri. JANGAN diarahkan ke database asli.
# Pakai: PGHOST=<folder socket atau localhost> PGUSER=postgres bash tests/koreksi-acc.sh
set -e -o pipefail
case "$PGHOST" in /*|localhost|127.0.0.1) ;; *) echo "Hanya untuk Postgres lokal."; exit 1;; esac
cd "$(dirname "$0")/.."; P="psql -q -X -v ON_ERROR_STOP=1"
$P -d postgres -c 'drop database if exists uji_koreksi' -c 'create database uji_koreksi'
for r in anon authenticated; do $P -d postgres -c "create role $r" 2>/dev/null || true; done
( cat <<'SQL'
create schema auth; create schema storage;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
create table storage.objects(bucket_id text,name text);
create table pengajar(email text primary key,nama text,skema_fee text,jenis_kelamin text);
create table peserta(email text,nama text); create table pendaftaran(email text,hari_diminta text,dihapus_at timestamptz,dibuat_at timestamptz default now());
create table penugasan(pengajar_email text,peserta_email text,hari int);
create table kelas_murid(id bigint generated always as identity,pengajar_email text,peserta_email text,periode text,gelombang text,kelas text,status text default 'aktif',tipe_fee text,fee_khusus int);
create table tarif_mukafaah(skema text,kelas text,jadwal text,tipe text,tarif int);
create table jadwal_gelombang(kode text,periode text,mulai date);
create table notifikasi(email text,judul text,isi text);
create table mukafaah_bayar(pengajar_email text,periode text,gelombang text,status text,jumlah int,dibayar_tgl date,catatan text,diubah_at timestamptz,primary key(pengajar_email,periode,gelombang));
create table koreksi_gaji(id bigint generated always as identity primary key,pengajar_email text,periode text,gelombang text,kategori text,selisih int,alasan text,status text default 'diajukan' constraint koreksi_gaji_status_check check(status in('diajukan','dibayar','ditolak')),jawaban text,dibayar_tgl date,diajukan_oleh text,dibuat_at timestamptz default now(),diubah_at timestamptz);
create table mukafaah_bukti(id bigint generated always as identity,pengajar_email text,periode text,gelombang text,path text,koreksi_id bigint,diunggah_oleh text,dibuat_at timestamptz default now());
create function _boleh_keuangan() returns boolean language sql stable as $$ select auth.jwt()->>'email' in ('keu@x','guru@x') $$;
create function _notif_koreksi_keuangan(a text,b text,c bigint) returns void language sql as $$ select null::void $$;
create function _tipe_peserta(a text,b text) returns text language sql immutable as $$ select 'PL'::text $$;
create function _periode_tanggal(a text,b text,out mulai date,out berakhir date) language sql stable as $$ select current_date-5,current_date+20 $$;
create function _email_lihat(a text) returns text language sql stable as $$ select lower(auth.jwt()->>'email') $$;
create function _boleh_lihat_guru(a text) returns boolean language sql as $$ select false $$;
insert into pengajar values('guru@x','Guru','lama','L'),('dua@x','Dua','lama','P');
insert into tarif_mukafaah values('lama','gold','weekday','PL',120000),('lama','silver','weekday','PL',70000);
insert into kelas_murid(pengajar_email,peserta_email,periode,gelombang,kelas) values('dua@x','a@x','P78','G1','silver'),('dua@x','b@x','P77','G1','gold');
insert into mukafaah_bayar values('dua@x','P77','G1','lunas',120000,current_date);
insert into koreksi_gaji(pengajar_email,periode,gelombang,kategori,selisih,alasan,diajukan_oleh) values
 ('dua@x','P78','G1','murid_kurang',120000,'C belum','dua@x'),('dua@x','P77','G1','tarif_salah',5000,'kurang','dua@x'),
 ('dua@x','P78','G1','belum_masuk',70000,'belum masuk','dua@x'),('dua@x','P78','G1','bonus',50000,'rapat','dua@x'),('guru@x','P78','G1','bonus',50000,'sendiri','guru@x');
insert into storage.objects values('bukti-gaji','p1'),('bukti-gaji','p2');
create table pengembalian_dana(id bigint,pengajar_email text,periode text,gelombang text,jumlah int,alasan text,status text,jawaban text,path text,dibuat_at timestamptz);
insert into jadwal_gelombang values('gelombang_1','P78',current_date);
SQL
  cat supabase/migrations/20270111090000_koreksi_acc.sql
  cat <<'SQL'
create function t() returns int language sql as $$ select (_mukafaah_periode('dua@x','P78','G1')->>'total')::int $$;
create procedure harus_gagal(q text, pola text) language plpgsql as $$ begin
  begin execute q; exception when others then if sqlerrm not like pola then raise exception 'SALAH GALAT: % -> %', q, sqlerrm; end if; return; end;
  raise exception 'LOLOS: %', q; end $$;
create function cek(b boolean, ket text) returns void language plpgsql as $$ begin if b is not true then raise exception 'GAGAL: %', ket; end if; end $$;
select set_config('request.jwt.claims','{"email":"keu@x"}',false);
select cek(t()=70000,'awal');
call harus_gagal($$select keu_koreksi_acc(1,20000,1,null)$$,'Total periode ini%');
call harus_gagal($$select keu_koreksi_acc(3,70000,70000,null)$$,'%tidak menambah total%');
call harus_gagal($$select keu_koreksi_acc(2,5000,120000,null)$$,'%sudah ditransfer%');
call harus_gagal($$select keu_koreksi_selesai(1,'dibayar',null)$$,'%belum ditransfer%');
select keu_koreksi_acc(1,20000,70000,'sebagian'); select cek(t()=90000,'acc menambah total');
call harus_gagal($$select keu_koreksi_selesai(1,'ditolak','layar basi')$$,'%sudah diproses%');
call harus_gagal($$select keu_koreksi_selesai(1,'diperbaiki','layar basi')$$,'%sudah diproses%');
select keu_koreksi_selesai(1,'diajukan',null); select cek((select selisih=120000 and selisih_diminta is null from koreksi_gaji where id=1) and t()=70000,'nominal yang diminta kembali');
select keu_koreksi_acc(1,120000,70000,null);
-- layar lama Rp70.000 padahal total sudah Rp190.000: yang dicatat uang yang benar-benar dikirim, sisanya tampil kurang
select keu_bukti_simpan('[{"email":"dua@x","periode":"P78","gelombang":"G1","path":"p1","total":70000}]',true);
select cek((select jumlah=70000 and status='lunas' from mukafaah_bayar where periode='P78') and t()=190000,'nominal kiriman dicatat apa adanya');
select admin_mukafaah_bayar('dua@x','P78','G1','dijadwalkan',null);
update kelas_murid set pengajar_email='guru@x' where periode='P78'; -- murid lama pindah bersamaan: tetap harus terdeteksi
insert into kelas_murid(pengajar_email,peserta_email,periode,gelombang,kelas) values('dua@x','c@x','P78','G1','gold');
call harus_gagal($$select admin_mukafaah_bayar('dua@x','P78','G1','lunas',240000)$$,'Data murid bertambah%');
select keu_koreksi_selesai(1,'diajukan',null); select keu_koreksi_selesai(1,'diperbaiki','C sudah masuk'); select cek(t()=120000,'tidak dobel');
select keu_koreksi_acc(4,50000,120000,null);
delete from kelas_murid where periode='P78';
select cek(jsonb_array_length(admin_mukafaah('P78','G1'))=1,'guru tanpa murid tetap tampil');
select cek((select total=50000 from _honor_siklus(current_date,current_date)),'laba ikut menghitung');
select keu_bukti_simpan('[{"email":"dua@x","periode":"P78","gelombang":"G1","path":"p1","total":50000}]',true);
select cek((select jumlah=50000 and status='lunas' from mukafaah_bayar where periode='P78'),'lunas');
call harus_gagal($$select keu_koreksi_selesai(4,'diajukan',null)$$,'%tidak bisa diubah%');
select keu_bukti_simpan('[{"email":"dua@x","periode":"P77","gelombang":"G1","path":"p2","koreksi_id":"2"}]',false);
select cek((select status='dibayar' from koreksi_gaji where id=2),'periode lunas: lewat bukti');
select set_config('request.jwt.claims','{"email":"guru@x"}',false);
call harus_gagal($$select keu_koreksi_acc(5,50000,0,null)$$,'%diri sendiri%');
select set_config('request.jwt.claims','{"email":"dua@x"}',false);
call harus_gagal($$select keu_koreksi_acc(5,50000,0,null)$$,'Hanya Pembina%');
call harus_gagal($$select guru_koreksi_ajukan('P77','G1','murid_kurang',1000,'belum ada')$$,'Tulis nama lengkap%');
call harus_gagal($$select guru_koreksi_ajukan('P77','G1','murid_kurang',null,'','Zaid bin Umar')$$,'Isi berapa%');
select guru_koreksi_ajukan('P77','G1','murid_kurang',70000,'','Zaid  bin Umar');
select cek((select nama_murid='Zaid bin Umar' and alasan='Belum masuk hitungan.' from koreksi_gaji order by id desc limit 1),'nama tersimpan');
call harus_gagal($$select guru_koreksi_ajukan('P77','G1','murid_kurang',70000,'','zaid bin umar')$$,'Koreksi untuk%sudah pernah dicatat');
select guru_koreksi_ajukan('P77','G1','murid_kurang',70000,'Gold','Murid '||g) from generate_series(1,5) g;
select cek((select alasan='Belum masuk hitungan. Gold' from koreksi_gaji order by id desc limit 1),'keterangan pendek boleh');
call harus_gagal($$select guru_koreksi_ajukan('P77','G1','murid_kurang',70000,'','b@x')$$,'%sudah tercantum%');
select set_config('request.jwt.claims','{"email":"keu@x"}',false);
update koreksi_gaji set status='dibayar' where nama_murid='Murid 1';
call harus_gagal($$select keu_koreksi_catat('dua@x','P77','G1','murid_kurang',70000,'','murid 1')$$,'%sudah pernah dicatat');
call harus_gagal($$select keu_koreksi_selesai(3,'dibayar',null)$$,'%cukup dijawab%');
insert into kelas_murid(pengajar_email,peserta_email,periode,gelombang,kelas) values('guru@x','z@x','P78','G1','silver');
select keu_koreksi_catat('guru@x','P78','G1','murid_kurang',5000,'Sudah ditransfer, hitungan sekarang');
select set_config('request.jwt.claims','{"email":"keu@x"}',false);
call harus_gagal($$select keu_koreksi_acc((select max(id) from koreksi_gaji),5000,70000,null)$$,'%sudah ada di total%');
select cek(not has_function_privilege('anon','keu_koreksi_acc(bigint,int,int,text)','execute'),'anon ditolak');
SQL
) | $P -d uji_koreksi >/dev/null
echo "LULUS: semua uji koreksi ACC"
