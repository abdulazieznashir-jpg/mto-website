-- Laporan bug #8 dan #9: sisa paket di halaman Pengajar hanya membaca pendaftaran pertama,
-- sehingga daftar ulang yang tercatat di kelas_murid tidak terhitung. Pakai tanggal terjauh dari keduanya.
do $m$
declare def text; baru text;
begin
  select pg_get_functiondef('public.admin_detail_guru'::regproc) into def;
  baru := regexp_replace(def,
    'case when d\.tanggal_halaqah is not null.*?end as sisa_hari',
    'greatest(case when d.tanggal_halaqah is not null or d.masuk_grup_at is not null or d.lunas_at is not null
                    then (coalesce(d.tanggal_halaqah::timestamptz, d.masuk_grup_at, d.lunas_at)::date + (d.durasi || '' months'')::interval)::date - current_date
               end,
               (select max(j.berakhir) - current_date from public.kelas_murid k
                  join public.jadwal_gelombang j on j.periode = k.periode and j.kode = replace(k.gelombang, ''G'', ''gelombang_'')
                 where k.peserta_email = d.email and k.status = ''aktif'')) as sisa_hari');
  if baru = def then raise exception 'Pola sisa_hari tidak ditemukan'; end if;
  execute baru;
end $m$;
