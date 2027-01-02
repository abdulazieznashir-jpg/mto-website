#!/bin/bash
# Uji migrasi Arah & Target di database Postgres KOSONG milik sendiri. JANGAN diarahkan ke database asli.
# Pakai: PGHOST=<folder socket atau localhost> PGPORT=5432 PGUSER=postgres bash tests/arah.sh
set -e -o pipefail
case "$PGHOST" in /*|localhost|127.0.0.1) ;; *) echo "Hanya untuk Postgres lokal."; exit 1;; esac
cd "$(dirname "$0")/.."; M=supabase/migrations; P="psql -q -X -v ON_ERROR_STOP=1"; export PGOPTIONS='-c client_min_messages=warning'
$P -d postgres -c 'drop database if exists uji_arah' -c 'create database uji_arah' -c 'drop role if exists anon' -c 'drop role if exists authenticated'
( cat <<'SQL'
create role anon; create role authenticated; create schema auth; grant usage on schema auth, public to authenticated;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
create function hari_ini_wib() returns date language sql stable as $$ select date '2027-01-02' $$;
create function _siklus_mulai(p_tgl date) returns date language sql immutable as $$ select (date_trunc('month', p_tgl - 9) + interval '9 days')::date $$;
create function wa_kanon(t text) returns text language sql immutable as $$ select coalesce(t,'') $$;
create function staf_owner(p text) returns boolean language sql immutable as $$ select lower(coalesce(p,''))='pembina@x.id' $$;
create table staf(email text,nama text,peran text,aktif bool);
insert into staf values('fauzan@x.id','Ustadz Fauzan','hrd',true),('arifah@x.id','Arifah','hrd',true),('dm1@x.id','Nuru','dealmaker',true),('dm2@x.id','Nafa','dealmaker',true),('lama@x.id','Lama','dealmaker',false),('as@x.id','Idris','aftersales',true),('md@x.id','Harits','medsos',true);
create table pengajar(email text,nama text,aktif bool); insert into pengajar values('g1@x.id','Guru Satu',true),('g2@x.id','Guru Dua',true);
create table peserta(email text,nama text); insert into peserta values('p1@x.id','Peserta Satu'),('p2@x.id','Peserta Dua'),('p3@x.id','Peserta Tiga');
create table deal_maker_lead(sheet_id text,pic_email text,nama text,hp text,sumber text,tanggal_masuk date,status_closing text,status_terakhir text,tipe_customer text,nominal bigint,tanggal_closing date,catatan text,pendaftaran_id bigint);
create table dm_lead_aktivitas(sumber text,source_id text); create table dm_lead_sampah(sumber text,source_id text);
create table pendaftaran(id bigint,email text,wa text,total bigint,status text,sumber text,lunas_at timestamptz,dibuat_at timestamptz,dihapus_at timestamptz,masuk_grup_at timestamptz,daftar_ulang_dari bigint);
create table owner_du_bukti(tanggal date,nominal bigint,kepastian text);
create table owner_biaya(bulan date,kategori text,jumlah bigint,catatan text,primary key(bulan,kategori));
create table owner_target(bulan date primary key,omset bigint not null,closing int,diubah_at timestamptz default now()); insert into owner_target values('2026-12-01',10000000);
create table kontak_masuk(wa text,dari_iklan bool,dibuat_at timestamptz);
create table kelas_murid(peserta_email text,pengajar_email text,periode text,gelombang text,status text);
create table jadwal_gelombang(kode text,periode text,mulai date,berakhir date); insert into jadwal_gelombang values('gelombang_1','P77','2026-11-12','2026-12-10'),('gelombang_1','P78','2026-12-12','2027-01-10');
create table keluhan(id bigint,tanggal date,sumber text,murid text,masalah text,tindak_lanjut text,pj text,tenggat date,status text);
create table permintaan_ganti(id bigint,alasan text,keterangan text,status text,dibuat_at timestamptz);
-- p3: sudah membayar P78, tetapi kelasnya belum dibuat
create function _murid_periode(p text) returns table(id bigint) language sql as $$ select d.id from pendaftaran d where p = 'P78' and d.email = 'p3@x.id' $$;
create table guru_latihan(email text,misi text,primary key(email,misi));
create table notifikasi_admin(id bigint generated always as identity,jenis text,judul text,isi text,rujukan text,penerima text,url text);
create function _owner_biaya(a date,b date) returns json language sql stable as $$ select '{"guru_sistem":1000000,"tim_sistem":500000,"rutin":{"total":100000},"manual":{"marketing":200000}}'::json $$;
create function _dm_omset(a date,b date,e text) returns json language sql stable as $$ select json_build_object('baru',json_build_object('total',count(*),'nominal',coalesce(sum(nominal),0))) from deal_maker_lead where pic_email=e and status_closing='Closing' and tanggal_closing between a and b $$;
insert into owner_biaya values('2026-12-10','marketing',6000000,'auto'),('2026-11-10','marketing',9000000,'auto');
insert into deal_maker_lead values
 ('L1','dm1@x.id','A','1','Website','2026-12-12','Closing','Closing','Baru',300000,'2026-12-14',null,null),
 ('L2','dm1@x.id','B','2','Website','2026-12-20','Belum Closing','Lead Baru','Baru',null,null,'#K7 x',null),
 ('L3','dm1@x.id','C','3','Website','2026-12-20','Belum Closing','Lead Baru','Baru',null,null,'#K77 x',null),
 ('L4','dm1@x.id','D','4','Website','2027-01-02','Belum Closing','Lead Baru','Baru',null,null,null,null),
 ('L5','dm2@x.id','E','5','Referral','2026-12-25','Belum Closing','Keberatan Harga','Baru',null,null,null,null);
insert into dm_lead_aktivitas values('kontak','7');
insert into pendaftaran values(1,'p1@x.id','8',400000,'diterima','admin','2026-12-20 03:00+00','2026-12-20',null,null,9),(2,'p2@x.id','1',300000,'diterima','admin','2026-12-15 03:00+00','2026-12-15',null,now(),null);
insert into owner_du_bukti values('2026-12-21',199000,'pasti'),('2026-12-21',999000,'perkiraan');
insert into kontak_masuk values('5',false,'2026-12-25 03:00+00'),('6',null,'2026-12-25 03:00+00'),('7',true,'2026-12-25 03:00+00');
insert into kelas_murid values('p1@x.id','g1@x.id','P77','G1','selesai'),('p2@x.id','g1@x.id','P77','G1','selesai'),('p1@x.id','g1@x.id','P78','G1','aktif'),('p3@x.id','g1@x.id','P77','G1','selesai'); insert into pendaftaran(id,email,wa,status,masuk_grup_at) values(3,'p3@x.id','9','diterima',now());
SQL
  cat $M/20270112090000_arah_target_inovasi.sql $M/20270112090000_arah_target_inovasi.sql $M/20270112100000_arah_berhenti_latihan.sql $M/20270112110000_latihan_invoice.sql $M/20270112120000_arah_perbaikan.sql; echo "
    update kpi set target = 30 where kode = 'ow_laba'; update kpi set target = 60 where kode = 'as_retensi'; update kpi set target = 26 where kode = 'md_konten';
    update target_asumsi set porsi_baru=40, rata_baru=200000, konversi=20, cpl=10000, organik=10, omzet_peserta=200000, peserta_pengajar=5;
    insert into inovasi(kode,judul,kategori,status) values('INV-001','Contoh A','Operasional','aktif'),('INV-002','Contoh B','Operasional','aktif');"   # dua kali: aman dijalankan ulang
) | $P -d uji_arah >/dev/null
PGOPTIONS= $P -d uji_arah -f tests/arah.sql 2>&1 | sed 's/.*NOTICE:  //'
