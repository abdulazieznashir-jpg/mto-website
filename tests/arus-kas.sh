#!/bin/bash
# Uji migrasi Arus Kas di database Postgres KOSONG milik sendiri. JANGAN diarahkan ke database asli.
# Pakai: PGHOST=<folder socket atau localhost> PGPORT=5432 PGUSER=postgres bash tests/arus-kas.sh
set -e -o pipefail
case "$PGHOST" in /*|localhost|127.0.0.1) ;; *) echo "Hanya untuk Postgres lokal."; exit 1;; esac
cd "$(dirname "$0")/.."; P="psql -q -X -v ON_ERROR_STOP=1"; export PGOPTIONS='-c client_min_messages=warning'
$P -d postgres -c 'drop database if exists uji_kas' -c 'create database uji_kas' -c 'drop role if exists anon' -c 'drop role if exists authenticated' -c 'drop role if exists service_role'
( cat <<'SQL'
create role anon; create role authenticated; create role service_role; create schema auth; grant usage on schema auth, public to authenticated;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
create function hari_ini_wib() returns date language sql stable as $$ select date '2027-01-03' $$;
create function _siklus_mulai(p_tgl date) returns date language sql immutable as $$ select (date_trunc('month', p_tgl - 9) + interval '9 days')::date $$;
create function staf_owner(p text) returns boolean language sql immutable as $$ select lower(coalesce(p,''))='pembina@x.id' $$;
create function _kas_pembina() returns void language plpgsql stable as $$ begin if not staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya owner yang boleh membuka saldo kas'; end if; end $$;
create table kas_rekening(id int primary key,nama text,aktif bool default true); insert into kas_rekening values(1,'BSI'),(2,'BRI');
create table kas_saldo(rekening_id int,tanggal date,saldo bigint,diubah_at timestamptz);
insert into kas_saldo values(1,'2026-12-30',2000000,'2026-12-30 05:00+00'),(1,'2027-01-02',1500000,'2027-01-02 05:00+00'),(2,'2027-01-02',500000,'2027-01-02 05:00+00');
create table kas_catat(id int generated always as identity,tanggal date,jenis text,jumlah bigint,rekening_id int,ke_rekening_id int,catatan text,oleh text,dibuat_at timestamptz default now(),dihapus_at timestamptz);
create table kas_ambil(tanggal date,jumlah bigint,dihapus_at timestamptz); insert into kas_ambil values('2026-12-20',700000,null),('2026-12-21',900000,now());
create function _kas_mutasi() returns table(sumber text,kunci text,tanggal date,dicatat timestamptz,jumlah bigint,rekening_id int) language sql stable as $$ values('daftar','1',date '2027-01-01',timestamptz '2027-01-01 03:00+00',300000::bigint,1) $$;
create function kas_catat_simpan(p_tanggal date, p_jenis text, p_jumlah bigint, p_rekening integer, p_ke integer default null, p_catatan text default null) returns void language sql as $$ select $$;
create function kas_catat_hapus(p_id int) returns void language sql security definer as $$ update kas_catat set dihapus_at=now() where id=p_id $$;
create table jadwal_gelombang(kode text,periode text,mulai date,berakhir date);
insert into jadwal_gelombang values('gelombang_1','P77','2026-11-12','2026-12-10'),('gelombang_2','P77','2026-11-27','2026-12-25'),('gelombang_1','P78','2026-12-12','2027-01-10'),('gelombang_2','P78','2026-12-27','2027-01-25'),('gelombang_1','P79','2027-01-12','2027-02-10');
create function _periode_tanggal(p text,g text,out mulai date,out berakhir date) language sql stable as $$ select mulai,berakhir from jadwal_gelombang where periode=p and kode='gelombang_'||right(g,1) union all select date '2026-10-27', date '2026-11-25' where p='P76' and g='G2' $$;
create table kelas_murid(peserta_email text,pengajar_email text,periode text,gelombang text);
insert into kelas_murid values('p1@x.id','g1@x.id','P77','G1'),('p1@x.id','g1@x.id','P78','G1'),('p2@x.id','g2@x.id','P78','G1'),('p3@x.id','G2@x.id','P78','G2'),('p4@x.id','g1@x.id','P79','G1');
create function _mukafaah_periode(e text,p text,g text) returns jsonb language sql stable as $$ select jsonb_build_object('total', 100000 * (select count(*) from kelas_murid k where lower(k.pengajar_email)=e and k.periode=p and k.gelombang=g)) $$;
create table koreksi_gaji(pengajar_email text,periode text,gelombang text,status text,selisih int,selisih_diminta int,dibayar_tgl date); insert into koreksi_gaji values('g1@x.id','P78','G1','diajukan',20000,null,null);
create table mukafaah_bayar(pengajar_email text,periode text,gelombang text,jumlah int,status text,dibayar_tgl date); insert into mukafaah_bayar values('g1@x.id','P77','G1',100000,'lunas',null);
create table rapat(id int,tarif int,status text); create table rapat_hadir(rapat_id int,email text,dibayar_tgl date); insert into rapat values(1,30000,'disetujui'); insert into rapat_hadir values(1,'g1@x.id',null),(1,'g2@x.id',null);
create table staf(email text,nama text,peran text,aktif bool); create table absensi_sesi(email text,tanggal date); insert into staf values('a@x.id','Ani','dealmaker',true),('b@x.id','Budi','medsos',true),('c@x.id','Cici','hrd',false);
create table gaji_riwayat(email text,mulai date,jumlah int); insert into gaji_riwayat values('a@x.id','2026-12-10',1000000),('b@x.id','2026-11-10',400000),('b@x.id','2026-12-10',500000),('c@x.id','2026-12-10',900000);
create table gaji_staf_bayar(email text,bulan text,jumlah int,status text,dibayar_tgl date); insert into gaji_staf_bayar values('b@x.id','2026-12',500000,'lunas','2026-12-28'),('a@x.id','2026-12',1000000,'dijadwalkan','2027-01-10');
create table bonus_dm_bayar(email text,mulai date,jumlah int);
create function _bonus_dm_siklus(a date,b date) returns bigint language sql stable as $$ select 50000::bigint $$;
create function _bonus_baris(e text) returns jsonb language sql stable as $$ select '[]'::jsonb $$;
create table biaya_rutin(id bigint generated always as identity,nama text,jumlah bigint,mulai date,selesai date,catatan text); insert into biaya_rutin(nama,jumlah,mulai,selesai,catatan) values('Canva',95000,'2026-11-10',null,'tagihan tanggal 1'),('Hosting',50000,'2026-11-10',null,'tagihan tanggal 22'),('Google',16000,'2026-11-10',null,null),('Lama',9999,'2026-01-01','2026-06-01','tagihan tanggal 5');
create table owner_biaya(bulan date,kategori text,jumlah bigint); insert into owner_biaya values('2026-12-10','marketing',600000);
create function _target_siklus(d date) returns jsonb language sql stable as $$ select case when d='2026-12-10' then '{"biaya_iklan":800000}'::jsonb else '{"biaya_iklan":3100000}'::jsonb end $$;
create function _owner_biaya(a date,b date) returns json language sql stable as $$ select '{"guru_sistem":300000,"tim_sistem":1550000,"tim_kas":500000,"rutin":{"total":161000}}'::json $$;
create function _transaksi(a date,b date) returns table(tgl date,nominal bigint,jenis text) language sql stable as $$ select * from (values(date '2026-12-15',2000000::bigint,'baru'),(date '2027-01-01',1000000::bigint,'daftar_ulang')) v(t,n,j) where t between a and b $$;
create table pengembalian_dana(jumlah int,status text,diubah_at timestamptz);
create table pendaftaran(id bigint,email text,total bigint,status text,lunas_at timestamptz,dihapus_at timestamptz,dibuat_at timestamptz);
insert into pendaftaran values(1,'p1@x.id',100,'diterima',now(),null,'2026-12-01'),(2,'z@x.id',199000,'menunggu_bayar',null,null,'2027-01-01 03:00+00'),(3,'y@x.id',349000,'menunggu_bayar',null,null,'2026-11-01 03:00+00');
create function _murid_periode(p text) returns table(id bigint) language sql as $$ select 1::bigint where p='P79' $$;
SQL
  cat supabase/migrations/20270113090000_arus_kas.sql supabase/migrations/20270113090000_arus_kas.sql ) | $P -d uji_kas >/dev/null
PGOPTIONS= $P -d uji_kas -f tests/arus-kas.sql 2>&1 | sed 's/.*NOTICE:  //'
