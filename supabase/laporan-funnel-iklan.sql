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
