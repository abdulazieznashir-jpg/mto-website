-- DATA UJI (bukan data nyata). Semua nama diawali "[UJI]", email uji+...@mto.local.
-- Untuk menghapus: delete from penugasan where peserta_email like 'uji+%@mto.local';
--                  delete from pendaftaran where email like 'uji+%@mto.local';
-- Kasus:
--  U01 gelombang 1, P77, 1 bulan (berjalan, sisa pendek)
--  U02 gelombang 1, P77, 3 bulan (berjalan sampai P79)
--  U03 gelombang 2, P77, 1 bulan (berjalan, akhir pekan)
--  U04 gelombang 2, P77, 3 bulan (berjalan sampai P79, akhir pekan)
--  U05 gelombang 1, P78, 1 bulan (akan datang)
--  U06 gelombang 2, P78, 3 bulan (akan datang)
--  U07 gelombang 1, habis: masa belajar P75 selesai (tidak tampil mulai P76)
--  U08 gelombang 2, habis: 3 bulan dari P74, selesai sebelum P77
--  U09 gelombang 1, P77, 3 bulan, akhir pekan
--  U10 gelombang 2, P77, 1 bulan, akhir pekan

insert into public.pendaftaran (nama, wa, status, batas_bayar, sumber, email, kelas, durasi, peserta, total,
  jenis_kelamin, tanggal_lahir, gelombang, periode_label, tanggal_halaqah, masuk_grup_at, hari_diminta, jam_diminta, lunas_at)
select v.nama, v.wa, 'diterima', now() - interval '1 day', 'admin', v.email, v.kelas, v.durasi, 1, 0,
       v.jk, date '1995-01-01', v.gel, v.label, v.mulai, v.mulai::timestamptz, v.hari_kode, v.jam::time, v.mulai::timestamptz
from (values
  ('[UJI] U01 Gelombang 1 · 1 bulan', '6281300000001', 'uji+01@mto.local', 'silver', 1, 'P', 'gelombang_1', null, date '2026-11-12', 'weekday', '08:10'),
  ('[UJI] U02 Gelombang 1 · 3 bulan', '6281300000002', 'uji+02@mto.local', 'gold', 3, 'L', 'gelombang_1', null, date '2026-11-12', 'weekday', '13:10'),
  ('[UJI] U03 Gelombang 2 · 1 bulan · Sabtu', '6281300000003', 'uji+03@mto.local', 'platinum', 1, 'P', 'gelombang_2', null, date '2026-11-27', 'weekend', '09:00'),
  ('[UJI] U04 Gelombang 2 · 3 bulan · Ahad', '6281300000004', 'uji+04@mto.local', 'silver', 3, 'L', 'gelombang_2', null, date '2026-11-27', 'weekend', '17:00'),
  ('[UJI] U05 Gelombang 1 · akan datang P78', '6281300000005', 'uji+05@mto.local', 'gold', 1, 'P', 'gelombang_1', null, date '2026-12-12', 'weekday', '19:00'),
  ('[UJI] U06 Gelombang 2 · akan datang P78', '6281300000006', 'uji+06@mto.local', 'platinum', 3, 'L', 'gelombang_2', null, date '2026-12-27', 'weekday', '20:00'),
  ('[UJI] U07 Gelombang 1 · sudah habis (P75)', '6281300000007', 'uji+07@mto.local', 'silver', 1, 'P', 'gelombang_1', 'P75', date '2026-10-12', 'weekday', '10:10'),
  ('[UJI] U08 Gelombang 2 · sudah habis (P74, 3 bulan)', '6281300000008', 'uji+08@mto.local', 'gold', 3, 'L', 'gelombang_2', 'P74', date '2026-08-27', 'weekday', '21:00'),
  ('[UJI] U09 Gelombang 1 · 3 bulan · Sabtu', '6281300000009', 'uji+09@mto.local', 'gold', 3, 'P', 'gelombang_1', null, date '2026-11-12', 'weekend', '06:20'),
  ('[UJI] U10 Gelombang 2 · 1 bulan · Ahad', '6281300000010', 'uji+10@mto.local', 'silver', 1, 'L', 'gelombang_2', null, date '2026-11-27', 'weekend', '14:00')
) as v(nama, wa, email, kelas, durasi, jk, gel, label, mulai, hari_kode, jam)
where not exists (select 1 from public.pendaftaran x where x.email = v.email);

insert into public.penugasan (pengajar_email, hari, jam, peserta_email, menit)
select v.guru, v.hari, v.jam::time, v.email, 30
from (values
  ('pending+akh-022@mto.local', 2, '08:10', 'uji+01@mto.local'),
  ('pending+ikh-007@mto.local', 3, '13:10', 'uji+02@mto.local'),
  ('pending+akh-020@mto.local', 6, '09:00', 'uji+03@mto.local'),
  ('pending+ikh-011@mto.local', 7, '17:00', 'uji+04@mto.local'),
  ('pending+akh-025@mto.local', 4, '19:00', 'uji+05@mto.local'),
  ('pending+ikh-012@mto.local', 5, '20:00', 'uji+06@mto.local'),
  ('pending+akh-024@mto.local', 1, '10:10', 'uji+07@mto.local'),
  ('pending+akh-016@mto.local', 2, '21:00', 'uji+08@mto.local'),
  ('pending+ikh-013@mto.local', 6, '06:20', 'uji+09@mto.local'),
  ('pending+akh-011@mto.local', 7, '14:00', 'uji+10@mto.local')
) as v(guru, hari, jam, email)
on conflict do nothing;
