-- Sesi boleh dimulai 10 menit lebih awal (dulu 60).
-- Staf tanpa jam paten: sesi yang tidak diabsen tidak lagi dicap "alpa" (tidak hadir tanpa izin).
do $mig$
declare
  f record;
  r record;
  isi text;
begin
  create temp table ubah_fn on commit drop as select * from (values
    ('sesi_masuk', $a$interval '60 minutes'$a$, $b$interval '10 minutes'$b$),
    ('sesi_masuk', $a$dimulai 60 menit$a$, $b$dimulai 10 menit$b$),
    ('pengajuan_buat', $a$k.mulai - interval '60 minutes'$a$, $b$k.mulai - interval '10 minutes'$b$),
    ('sesi_json', $a$'status', public.sesi_status($a$, $b$'status', nullif(public.sesi_status($b$),
    ('sesi_json', $a$w.izin_sesi, w.izin_telat, (select ada from izinhari))$a$,
                  $b$w.izin_sesi, w.izin_telat, (select ada from izinhari)), case when (select punya from hari) then '' else 'alpa' end)$b$),
    ('rekap_sesi_bulan', $a$public.sesi_status($a$, $b$nullif(public.sesi_status($b$),
    ('rekap_sesi_bulan', $a$w.izin_telat, w.izin_hari) as status,$a$,
                  $b$w.izin_telat, w.izin_hari), case when coalesce(s.jam_paten, '{}'::jsonb) = '{}'::jsonb then 'alpa' else '' end) as status,$b$)
  ) as t(fn, lama, baru);
  for f in select distinct fn from ubah_fn loop
    select pg_get_functiondef(oid) into strict isi from pg_proc where pronamespace = 'public'::regnamespace and proname = f.fn;
    for r in select lama, baru from ubah_fn where fn = f.fn loop
      if position(r.lama in isi) = 0 then raise exception 'Pola tidak ditemukan di %: %', f.fn, r.lama; end if;
      isi := replace(isi, r.lama, r.baru);
    end loop;
    execute isi;
  end loop;
end
$mig$;
