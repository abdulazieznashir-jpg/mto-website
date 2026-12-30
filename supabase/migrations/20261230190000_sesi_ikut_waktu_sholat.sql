-- Jam sesi staf menyesuaikan waktu sholat setiap hari (berlaku mulai 31 Des 2026).
-- Acuan: Sleman, Yogyakarta (alamat di SOP). Kriteria Kemenag: Isya 18 derajat, Ashar Syafi'i, ihtiyat 2 menit.
create or replace function public.waktu_sholat(d date) returns table(dzuhur time, ashar time, maghrib time, isya time)
 language sql immutable set search_path to 'public' as $function$
  with p as (select -7.7161::float8 lat, 110.3553::float8 lon, (d - date '2000-01-01')::float8 + 0.375 as n),
  a as (select *, 357.529 + 0.98560028 * n as g, 280.459 + 0.98564736 * n as q, 23.439 - 0.00000036 * n as e from p),
  b as (select *, q + 1.915 * sind(g) + 0.020 * sind(2 * g) as l from a),
  c as (select *, asind(sind(e) * sind(l)) as dek, atan2d(cosd(e) * sind(l), cosd(l)) as ra from b),
  t as (select *, 19 - lon / 15 - (q - ra - 360 * round(((q - ra) / 360)::numeric)::float8) / 15 as siang from c),
  h as (select siang,
      siang + acosd((sind(atand(1 / (1 + tand(abs(lat - dek))))) - sind(lat) * sind(dek)) / (cosd(lat) * cosd(dek))) / 15 as asr,
      siang + acosd((-sind(0.833) - sind(lat) * sind(dek)) / (cosd(lat) * cosd(dek))) / 15 as mgr,
      siang + acosd((-sind(18) - sind(lat) * sind(dek)) / (cosd(lat) * cosd(dek))) / 15 as isy from t)
  select time '00:00' + make_interval(mins => ceil(siang * 60)::int + 2), time '00:00' + make_interval(mins => ceil(asr * 60)::int + 2),
         time '00:00' + make_interval(mins => ceil(mgr * 60)::int + 2), time '00:00' + make_interval(mins => ceil(isy * 60)::int + 2) from h
$function$;

-- Jadwal sesi pada satu tanggal. Siang selesai paling lambat saat Ashar; Ba'da Maghrib mulai minimal 20 menit setelah
-- Maghrib (dibulatkan 5 menit) dan selesai paling lambat saat Isya. Sesi lain tidak pernah bertabrakan.
create or replace function public.sesi_hari(d date) returns setof public.sesi_kerja
 language sql stable security definer set search_path to 'public' as $function$
  select k.no, k.nama,
    case when k.no = 4 and d >= date '2026-12-31' then m.mulai else k.mulai end,
    case when d < date '2026-12-31' then k.selesai
         when k.no = 2 then least(k.selesai, date_bin('5 minutes', d + w.ashar, d::timestamp)::time)
         when k.no = 4 then least(m.mulai + (k.selesai - k.mulai), date_bin('5 minutes', d + w.isya, d::timestamp)::time)
         else k.selesai end,
    k.aktif
  from public.sesi_kerja k cross join public.waktu_sholat(d) w
  cross join lateral (select date_bin('5 minutes', d + w.maghrib + interval '24 minutes', d::timestamp)::time as mulai) m
$function$;

create or replace function public.sesi_akhir_ts(d date, p_no smallint) returns timestamptz
 language sql stable security definer set search_path to 'public' as $function$
  select public.sesi_ts(d, h.selesai) from public.sesi_hari(d) h where h.no = p_no
$function$;
revoke all on function public.waktu_sholat(date), public.sesi_hari(date), public.sesi_akhir_ts(date, smallint) from public, anon, authenticated;

-- Fungsi absen yang tadinya membaca jam tetap kini membaca jam pada tanggalnya.
do $patch$
declare r record; f oid; s text; b text;
begin
  for r in select * from (values
    ('pengajuan_buat', 'from public.sesi_kerja where no = p_sesi and aktif', 'from public.sesi_hari(p_mulai) where no = p_sesi and aktif'),
    ('sesi_masuk', 'from public.sesi_kerja where no = p_no and aktif', 'from public.sesi_hari(d) where no = p_no and aktif'),
    ('rekap_sesi_bulan', 'cross join public.sesi_kerja k', 'cross join lateral public.sesi_hari(g.d::date) k'),
    ('sesi_json', 'from public.sesi_kerja k', 'from public.sesi_hari(d) k'),
    ('sesi_json', '''tanggal'', d,', '''tanggal'', d,
    ''sholat'', (select json_build_object(''ashar'', to_char(w.ashar, ''HH24:MI''), ''maghrib'', to_char(w.maghrib, ''HH24:MI''), ''isya'', to_char(w.isya, ''HH24:MI'')) from public.waktu_sholat(d) w where d >= date ''2026-12-31''),'),
    ('pengajuan_json', 'from public.sesi_kerja k where k.no = p.sesi_no) else', 'from public.sesi_hari(p.tanggal_mulai) k where k.no = p.sesi_no) else'),
    ('pengajuan_putus', 'from public.sesi_kerja where no = p.sesi_no', 'from public.sesi_hari(p.tanggal_mulai) where no = p.sesi_no'),
    ('sesi_tutup_basi', 'public.sesi_ts(a.tanggal, k.selesai)', 'public.sesi_akhir_ts(a.tanggal, a.sesi_no)'),
    ('sesi_tutup_semua', 'public.sesi_ts(a.tanggal, k.selesai)', 'public.sesi_akhir_ts(a.tanggal, a.sesi_no)')) v(nama, lama, baru)
  loop
    select oid into strict f from pg_proc where pronamespace = 'public'::regnamespace and proname = r.nama;
    s := pg_get_functiondef(f);
    if position(r.baru in s) > 0 then continue; end if;
    b := replace(s, r.lama, r.baru);
    if b = s then raise exception 'Pola tidak ditemukan di %', r.nama; end if;
    execute b;
  end loop;
end $patch$;
