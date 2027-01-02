#!/bin/bash
# Menjalankan tests/lapor-bug-tanya.sql di database Postgres KOSONG milik sendiri. JANGAN diarahkan ke database asli.
# Pakai: PGHOST=<folder socket atau localhost> PGPORT=5432 PGUSER=postgres bash tests/lapor-bug-tanya.sh
set -e -o pipefail
case "$PGHOST" in /*|localhost|127.0.0.1) ;; *) echo "Hanya untuk Postgres lokal."; exit 1;; esac
cd "$(dirname "$0")/.."; M=supabase/migrations; P="psql -q -X -v ON_ERROR_STOP=1"; export PGOPTIONS='-c client_min_messages=warning'
$P -d postgres -c 'drop database if exists uji_lapor_bug' -c 'create database uji_lapor_bug' -c 'drop role if exists anon' -c 'drop role if exists authenticated'
( cat <<'SQL'
create role anon; create role authenticated;
create schema auth; create schema storage; create schema cron;
create table auth.users(id uuid default gen_random_uuid(), email text, created_at timestamptz default now());
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
create table storage.buckets(id text primary key,name text,public bool,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,created_at timestamptz default now());
create function storage.foldername(t text) returns text[] language sql immutable as $$ select (string_to_array(t,'/'))[1:array_length(string_to_array(t,'/'),1)-1] $$;
create function cron.schedule(a text,b text,c text) returns bigint language sql as $$ select 1::bigint $$;
create table staf(email text,nama text,peran text,aktif bool); create table pengajar(email text,nama text,aktif bool); create table guru_latihan(email text, misi text, lulus_at timestamptz default now(), primary key(email,misi), constraint guru_latihan_misi_check check (misi in ('sertifikat', 'waktu', 'ubah', 'lapor', 'jam', 'catatan', 'absen', 'pengganti', 'mukafaah', 'peringkat', 'konfirmasi'))); create table deal_maker_pic(email text,aktif bool);
create table notifikasi(id bigint generated always as identity,email text,judul text,isi text,dibuat_at timestamptz default now(),dibaca_at timestamptz);
create table notifikasi_admin(id bigint generated always as identity,jenis text not null,judul text not null,isi text not null,rujukan text,dibuat_at timestamptz default now(),dibaca_at timestamptz,penerima text,url text);
create function staf_owner(p_email text) returns boolean language sql immutable as $$ select lower(coalesce(p_email,''))='pembina@contoh.invalid' $$;
insert into staf values('idris@contoh.invalid','Muhammad Idris','aftersales',true),('mahkota.to15@gmail.com','Rahadi','dealmaker',true),('nuru@x.id','Nuru','dealmaker',true),('hrd@x.id','Arifah','hrd',true);
insert into deal_maker_pic values('mahkota.to15@gmail.com',true),('nuru@x.id',true);
insert into pengajar values('Shofi@x.id','Shofi',true),('sidik@x.id','Sidik',true),('tanpaakun@x.id','Tanpa Akun',true),('keluar@x.id','Keluar',false);
insert into auth.users(email) select email from staf union select email from pengajar where nama<>'Tanpa Akun' union select 'pembina@contoh.invalid';
SQL
  cat $M/20261230100000_lapor_bug.sql $M/20261231100000_lapor_bug_tanya.sql
  cat <<'SQL'
insert into laporan_bug(email,nama,peran,catatan,pertanyaan) values('shofi@x.id','Shofi','pengajar','form belum ada','Masih belajar?');
insert into laporan_bug(email,nama,peran,catatan,pertanyaan,jawaban,riwayat_tanya,status) values('idris@contoh.invalid','Muhammad Idris','tim','lama','Apa?','ini',E'Tanya: Apa?\nJawab: ini\n','dikerjakan');
SQL
  cat $M/20270106090000_lapor_bug_tanya_bergilir.sql $M/20270106090000_lapor_bug_tanya_bergilir.sql   # dua kali: aman dijalankan ulang
) | $P -d uji_lapor_bug >/dev/null
PGOPTIONS= $P -d uji_lapor_bug -f tests/lapor-bug-tanya.sql 2>&1 | sed 's/.*NOTICE:  //'
