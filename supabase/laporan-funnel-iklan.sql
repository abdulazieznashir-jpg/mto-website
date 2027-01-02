-- Laporan funnel iklan landing page 30 Juz (jalankan di SQL editor Supabase).
-- Ubah rentang waktu di CTE "rentang". Semua angka = jumlah kunjungan (sesi) unik.
with rentang as (
  select timestamptz '2026-12-07 00:00+07' as dari, now() as sampai
),
lihat as (
  select l.* from lp_lihat l, rentang r
  where l.halaman = 'bimbingan-hafalan-30-juz' and l.dibuat between r.dari and r.sampai
)
-- 1. Halaman dan formulir: sampai bagian/langkah mana pengunjung bertahan.
select 'halaman/formulir' as kelompok, bagian as tahap,
       count(distinct sesi) filter (where dari_iklan) as dari_iklan,
       count(distinct sesi) as semua
from lihat group by bagian
union all
-- 2. Formulir Tanya Admin: kualitas chat dari jawaban penyaring.
select 'chat: ' || coalesce(k.untuk, '(belum diisi)'), coalesce(k.mulai, '(belum diisi)'),
       count(*) filter (where k.dari_iklan), count(*)
from kontak_masuk k, rentang r
where k.dibuat_at between r.dari and r.sampai
group by 1, 2
union all
-- 3. Pendaftaran website: status dan pembayaran (penanda klik iklan = meta_fbc terisi).
select 'pendaftaran', p.status || case when p.lunas_at is not null then ' + lunas' else '' end,
       count(*) filter (where p.meta_fbc is not null), count(*)
from pendaftaran p, rentang r
where p.dibuat_at between r.dari and r.sampai and p.dihapus_at is null
group by 1, 2
order by 1, 4 desc;

-- Uji A/B halaman bimbingan-hafalan-30-juz (mulai 31 Des 2026), hasil per versi sampai pembayaran.
-- Versi dicatat sebagai bagian 'uji1-baru' / 'uji1-lama'. Pengiriman formulir dihubungkan ke orangnya lewat
-- waktu simpan yang sama (selisih paling jauh 20 detik), karena sesi pengunjung sengaja tidak berisi data pribadi.
with v as (
  select sesi, min(bagian) versi from lp_lihat
  where bagian in ('uji1-baru', 'uji1-lama') and dari_iklan group by sesi having count(distinct bagian) = 1
), l as (
  select v.versi, l.sesi, l.bagian, l.dibuat from v join lp_lihat l using (sesi) where l.halaman = 'bimbingan-hafalan-30-juz'
), orang as (
  select distinct l.versi, right(regexp_replace(k.wa, '\D', '', 'g'), 9) w, l.dibuat from l
  join kontak_masuk k on l.bagian = 'tanya-terkirim' and k.dibuat_at between l.dibuat - interval '20 seconds' and l.dibuat + interval '20 seconds'
  union
  select distinct l.versi, right(regexp_replace(p.wa, '\D', '', 'g'), 9), l.dibuat from l
  join pendaftaran p on l.bagian = 'daftar-terkirim' and p.sumber = 'daftar' and p.dibuat_at between l.dibuat - interval '20 seconds' and l.dibuat + interval '20 seconds'
)
select l.versi,
  count(distinct sesi) kunjungan,
  count(distinct sesi) filter (where bagian = 'testimoni') testimoni,
  count(distinct sesi) filter (where bagian = 'harga') lihat_harga,
  count(distinct sesi) filter (where bagian in ('daftar-program', 'daftar-pilih')) buka_formulir,
  count(distinct sesi) filter (where bagian in ('daftar-terkirim', 'tanya-terkirim')) kirim,
  (select count(distinct o.w) from orang o join pendaftaran p on right(regexp_replace(p.wa, '\D', '', 'g'), 9) = o.w
    where o.versi = l.versi and p.dihapus_at is null and p.lunas_at > o.dibuat) lunas
from l group by l.versi order by l.versi;

-- Uji A/B formulir pendaftaran (mulai 1 Jan 2027): 'uji2-pendek' (2 langkah) lawan 'uji2-panjang' (8 langkah).
-- Pembanding utama: terkirim dibagi buka. Hanya pengunjung dari iklan; hapus "and dari_iklan" untuk semua pengunjung.
with v as (
  select sesi, min(bagian) versi from lp_lihat
  where bagian in ('uji2-pendek', 'uji2-panjang') and dari_iklan group by sesi having count(distinct bagian) = 1
)
select v.versi,
  count(distinct v.sesi) buka,
  count(distinct v.sesi) filter (where l.bagian = 'daftar-hari') sampai_hari,
  count(distinct v.sesi) filter (where l.bagian = 'daftar-kelas') sampai_kelas,
  count(distinct v.sesi) filter (where l.bagian = 'daftar-jam') sampai_jam,
  count(distinct v.sesi) filter (where l.bagian = 'daftar-data') sampai_isi_data,
  count(distinct v.sesi) filter (where l.bagian = 'daftar-terkirim') terkirim,
  count(distinct v.sesi) filter (where l.bagian = 'tanya-terkirim') tanya_admin
from v join lp_lihat l using (sesi) where l.halaman = 'bimbingan-hafalan-30-juz'
group by v.versi order by v.versi;

-- Lama melihat dan posisi berhenti (mulai 2 Jan 2027), pengunjung iklan yang TIDAK membuka formulir daftar atau Tanya Admin.
-- a) Yang berhenti di layar pertama: berapa detik mereka di sana dan unsur mana yang sempat terlihat.
with s as (
  select sesi, array_agg(bagian) b from lp_lihat
  where halaman = 'bimbingan-hafalan-30-juz' and dari_iklan and dibuat >= timestamptz '2027-01-01 00:00+07'
  group by sesi having bool_or(bagian = 'posisi-judul') and not bool_or(bagian like 'daftar-%' or bagian in ('tanya-buka', 'bukti'))
)
select count(*) berhenti_di_layar_pertama,
  count(*) filter (where not 'detik-home-3' = any(b)) kurang_3_detik,
  count(*) filter (where 'detik-home-3' = any(b) and not 'detik-home-10' = any(b)) detik_3_10,
  count(*) filter (where 'detik-home-10' = any(b) and not 'detik-home-30' = any(b)) detik_10_30,
  count(*) filter (where 'detik-home-30' = any(b)) lebih_30_detik,
  count(*) filter (where not 'posisi-gulir' = any(b)) tidak_menggulir,
  count(*) filter (where 'posisi-gambar' = any(b)) lihat_gambar,
  count(*) filter (where 'posisi-harga' = any(b)) lihat_harga,
  count(*) filter (where 'posisi-tombol' = any(b)) lihat_tombol,
  count(*) filter (where 'posisi-media' = any(b)) lihat_media
from s;

-- b) Semua bagian: dari yang melihat bagian itu, berapa yang bertahan 3, 10, 30, 60 detik.
select substring(bagian from '^detik-(.+)-[0-9]+$') bagian, substring(bagian from '[0-9]+$')::int detik, count(distinct sesi) orang
from lp_lihat where halaman = 'bimbingan-hafalan-30-juz' and dari_iklan and bagian like 'detik-%'
group by 1, 2 order by 1, 2;
