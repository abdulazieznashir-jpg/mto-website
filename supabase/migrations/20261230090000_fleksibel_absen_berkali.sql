-- Staf berjadwal fleksibel boleh absen masuk-pulang berkali-kali dalam sehari.
-- Baris harian tetap satu (masuk pertama, pulang terakhir); waktu di antara dua sesi dicatat sebagai jeda 'selang',
-- sehingga lama kerja di rekap tetap benar.
alter table public.absensi_jeda drop constraint if exists absensi_jeda_alasan_check;
alter table public.absensi_jeda add constraint absensi_jeda_alasan_check check (alasan = any (array['toilet','ibadah','makan','keperluan','selang']));

-- Awal sesi yang sedang / terakhir berjalan.
create or replace function public.absen_mulai_terakhir(a public.absensi_staf) returns timestamptz language sql stable set search_path to 'public' as $$
  select greatest(a.masuk_at, (select max(j.selesai_at) from absensi_jeda j where j.email = a.email and j.alasan = 'selang' and j.mulai_at >= a.masuk_at and j.mulai_at < a.masuk_at + interval '1 day'))
$$;

create or replace function public.absen_terbuka(p_email text) returns public.absensi_staf language sql stable set search_path to 'public' as $$
  select a.* from public.absensi_staf a
  where a.email = p_email and a.masuk_at is not null and a.pulang_at is null and public.absen_mulai_terakhir(a) > now() - interval '20 hours'
  order by a.masuk_at desc limit 1
$$;

do $ubah$
declare src text; baru text;
begin
  -- absen_rencana_set: rencana baru boleh dibuat setelah sesi sebelumnya ditutup.
  src := pg_get_functiondef('public.absen_rencana_set(time,time)'::regprocedure);
  baru := replace(src, $a$if found and a.masuk_at is not null then raise exception 'Sudah absen hari ini, rencana tidak bisa diubah'; end if;$a$,
    $b$if found and a.masuk_at is not null and a.pulang_at is null then raise exception 'Anda sedang bekerja. Absen pulang dulu sebelum membuat jam baru'; end if;$b$);
  if baru = src then raise exception 'absen_rencana_set tidak seperti yang diharapkan'; end if;
  execute baru;

  -- absen_masuk: buka lagi baris hari ini bila sesi sebelumnya sudah pulang.
  src := pg_get_functiondef('public.absen_masuk()'::regprocedure);
  baru := replace(src, $a$  select * into a from public.absensi_staf where email = me and tanggal = d;
  if found and a.masuk_at is not null then
    return public.absen_status_saya();
  end if;$a$, $b$  select * into a from public.absensi_staf where email = me and tanggal = d for update;
  if found and a.masuk_at is not null and (a.pulang_at is null or not s.jadwal_fleksibel) then
    return public.absen_status_saya();
  end if;$b$);
  if baru = src then raise exception 'absen_masuk tidak seperti yang diharapkan (1)'; end if;
  src := baru;
  baru := replace(src, $a$  if v_masuk is not null then
    v_selisih$a$, $b$  if a.masuk_at is not null then
    if (d + r.mulai) at time zone 'Asia/Jakarta' < date_trunc('minute', a.pulang_at) then raise exception 'Tentukan dulu jam mulai dan selesai kerja berikutnya'; end if;
    insert into public.absensi_jeda (email, mulai_at, selesai_at, alasan) values (me, a.pulang_at, now(), 'selang');
    update public.absensi_staf set pulang_at = null, selisih_pulang_menit = null, jadwal_pulang = r.selesai where email = me and tanggal = d;
    return public.absen_status_saya();
  end if;
  if v_masuk is not null then
    v_selisih$b$);
  if baru = src then raise exception 'absen_masuk tidak seperti yang diharapkan (2)'; end if;
  execute baru;

  src := pg_get_functiondef('public.absen_status_saya()'::regprocedure);
  baru := replace(src, $a$x.masuk_at > now() - interval '20 hours'$a$, $b$public.absen_mulai_terakhir(x) > now() - interval '20 hours'$b$);
  if baru = src then raise exception 'absen_status_saya tidak seperti yang diharapkan'; end if;
  execute baru;

  src := pg_get_functiondef('public.absen_json(public.absensi_staf)'::regprocedure);
  baru := replace(src, $a$a.masuk_at < now() - interval '14 hours'$a$, $b$public.absen_mulai_terakhir(a) < now() - interval '14 hours'$b$);
  if baru = src then raise exception 'absen_json tidak seperti yang diharapkan'; end if;
  execute baru;
end $ubah$;
