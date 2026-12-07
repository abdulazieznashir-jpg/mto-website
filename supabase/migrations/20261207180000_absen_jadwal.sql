-- Absensi dengan jadwal: jam masuk, jam pulang, libur rutin, dan toleransi per staf.
-- Setiap absen mencatat selisih terhadap jadwal (negatif = lebih awal, positif = terlambat), disimpan
-- bersama salinan jadwal saat itu supaya riwayat tidak berubah bila jadwal diganti.
-- Kategori masuk: 'awal' (lebih awal dari toleransi), 'tepat', 'telat'. Toleransi bawaan 5 menit.
-- Shift yang melewati tengah malam: "Selesai kerja" menutup absen masuk terbuka dalam 20 jam terakhir.
-- Libur rutin awal diambil dari Logbook Admin MTO v2 › Absensi (Rahadi: Minggu, Idris: Senin).

alter table public.staf
  add column if not exists jam_masuk time,
  add column if not exists jam_pulang time,
  add column if not exists libur_rutin smallint[] not null default '{}',
  add column if not exists toleransi_menit smallint not null default 5;
alter table public.staf drop constraint if exists staf_toleransi_check;
alter table public.staf add constraint staf_toleransi_check check (toleransi_menit between 0 and 120);
alter table public.staf drop constraint if exists staf_libur_check;
alter table public.staf add constraint staf_libur_check check (libur_rutin <@ '{1,2,3,4,5,6,7}'::smallint[]);

alter table public.absensi_staf
  add column if not exists jadwal_masuk time,
  add column if not exists jadwal_pulang time,
  add column if not exists toleransi_menit smallint,
  add column if not exists selisih_masuk_menit integer,
  add column if not exists selisih_pulang_menit integer;

update public.staf set libur_rutin = '{7}' where email = 'mahkota.to15@gmail.com' and libur_rutin = '{}';
update public.staf set libur_rutin = '{1}' where email = 'mahkota.to3@gmail.com' and libur_rutin = '{}';

create or replace function public.absen_kategori(p_selisih integer, p_toleransi integer)
returns text
language sql
immutable
set search_path to 'public'
as $$
  select case when p_selisih is null then null
              when p_selisih < -coalesce(p_toleransi, 5) then 'awal'
              when p_selisih > coalesce(p_toleransi, 5) then 'telat'
              else 'tepat' end
$$;

create or replace function public.absen_json(a public.absensi_staf)
returns json
language sql
stable
set search_path to 'public'
as $$
  select case when a.email is null then null else json_build_object(
    'tanggal', a.tanggal, 'kode', a.kode, 'masuk_at', a.masuk_at, 'pulang_at', a.pulang_at,
    'jadwal_masuk', to_char(a.jadwal_masuk, 'HH24:MI'), 'jadwal_pulang', to_char(a.jadwal_pulang, 'HH24:MI'),
    'toleransi', a.toleransi_menit,
    'selisih_masuk', a.selisih_masuk_menit, 'kategori_masuk', public.absen_kategori(a.selisih_masuk_menit, a.toleransi_menit),
    'selisih_pulang', a.selisih_pulang_menit,
    'kategori_pulang', case when a.selisih_pulang_menit is null then null
                            when a.selisih_pulang_menit < -coalesce(a.toleransi_menit, 5) then 'awal'
                            when a.selisih_pulang_menit > coalesce(a.toleransi_menit, 5) then 'lewat'
                            else 'tepat' end
  ) end
$$;

create or replace function public.staf_jadwal_json(s public.staf)
returns json
language sql
stable
set search_path to 'public'
as $$
  select json_build_object('jam_masuk', to_char(s.jam_masuk, 'HH24:MI'), 'jam_pulang', to_char(s.jam_pulang, 'HH24:MI'),
                           'libur_rutin', s.libur_rutin, 'toleransi', s.toleransi_menit)
$$;

-- Absen masuk/pulang yang masih terbuka untuk akun ini: hari ini, atau shift kemarin yang belum ditutup (maks 20 jam).
create or replace function public.absen_terbuka(p_email text)
returns public.absensi_staf
language sql
stable
set search_path to 'public'
as $$
  select a.* from public.absensi_staf a
  where a.email = p_email and a.masuk_at is not null and a.pulang_at is null and a.masuk_at > now() - interval '20 hours'
  order by a.masuk_at desc limit 1
$$;

create or replace function public.absen_status_saya()
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  s public.staf;
  a public.absensi_staf;
  d date := public.hari_ini_wib();
begin
  select * into s from public.staf where email = me and aktif;
  if not found then
    return json_build_object('staf', null, 'owner', public.staf_owner(me), 'tanggal', d);
  end if;
  select * into a from public.absensi_staf where email = me and tanggal = d;
  if not found then a := public.absen_terbuka(me); end if;
  return json_build_object(
    'staf', json_build_object('email', s.email, 'nama', s.nama, 'peran', s.peran),
    'owner', false,
    'tanggal', d,
    'sekarang', now(),
    'jadwal', public.staf_jadwal_json(s),
    'libur_hari_ini', extract(isodow from d)::smallint = any(s.libur_rutin),
    'absen', public.absen_json(a)
  );
end
$function$;

create or replace function public.absen_masuk()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  s public.staf;
  a public.absensi_staf;
  v_selisih integer;
begin
  select * into s from public.staf where email = me and aktif;
  if not found then raise exception 'Akun ini tidak terdaftar sebagai staf yang absen'; end if;
  select * into a from public.absensi_staf where email = me and tanggal = d;
  if found and a.masuk_at is not null then
    return public.absen_status_saya();   -- absen masuk pertama yang dipakai; tidak ditimpa
  end if;
  if s.jam_masuk is not null then
    v_selisih := round(extract(epoch from (now() - ((d + s.jam_masuk) at time zone 'Asia/Jakarta'))) / 60)::integer;
  end if;
  insert into public.absensi_staf (email, tanggal, kode, masuk_at, jadwal_masuk, jadwal_pulang, toleransi_menit, selisih_masuk_menit)
  values (me, d, 'H', now(), s.jam_masuk, s.jam_pulang, s.toleransi_menit, v_selisih)
  on conflict (email, tanggal) do update set
    kode = 'H', masuk_at = now(), jadwal_masuk = excluded.jadwal_masuk, jadwal_pulang = excluded.jadwal_pulang,
    toleransi_menit = excluded.toleransi_menit, selisih_masuk_menit = excluded.selisih_masuk_menit;
  return public.absen_status_saya();
end
$function$;

create or replace function public.absen_pulang()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  a public.absensi_staf;
  target timestamptz;
  v_selisih integer;
begin
  a := public.absen_terbuka(me);
  if a.email is null then
    if exists (select 1 from public.absensi_staf where email = me and tanggal = d and pulang_at is not null) then
      raise exception 'Sudah absen selesai kerja hari ini';
    end if;
    raise exception 'Belum absen masuk hari ini';
  end if;
  if a.jadwal_pulang is not null then
    target := ((a.tanggal + a.jadwal_pulang) at time zone 'Asia/Jakarta')
      + case when a.jadwal_masuk is not null and a.jadwal_pulang <= a.jadwal_masuk then interval '1 day' else interval '0' end;
    v_selisih := round(extract(epoch from (now() - target)) / 60)::integer;
  end if;
  update public.absensi_staf set pulang_at = now(), selisih_pulang_menit = v_selisih
  where email = me and tanggal = a.tanggal;
  return public.absen_status_saya();
end
$function$;

-- Rekap harian Owner: jadwal, libur, dan absen tiap staf.
create or replace function public.rekap_tim(p_tanggal date default null)
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := coalesce(p_tanggal, public.hari_ini_wib());
begin
  if not public.staf_owner(me) then
    raise exception 'Rekap tim hanya untuk Owner';
  end if;
  return json_build_object('tanggal', d, 'hari_ini', public.hari_ini_wib(), 'sekarang', now(), 'staf', coalesce((
    select json_agg(json_build_object(
      'email', s.email, 'nama', s.nama, 'peran', s.peran,
      'jadwal', public.staf_jadwal_json(s),
      'libur', extract(isodow from d)::smallint = any(s.libur_rutin),
      'absen', (select public.absen_json(a) from public.absensi_staf a where a.email = s.email and a.tanggal = d),
      'tugas', public.tugas_untuk(s.email, d)
    ) order by s.urutan)
    from public.staf s where s.aktif), '[]'::json));
end
$function$;

-- Absensi satu bulan. Owner: semua staf aktif. Staf: hanya dirinya.
create or replace function public.absensi_bulan(p_bulan date default null)
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  awal date := date_trunc('month', coalesce(p_bulan, public.hari_ini_wib()))::date;
  akhir date := (date_trunc('month', coalesce(p_bulan, public.hari_ini_wib())) + interval '1 month - 1 day')::date;
  owner boolean := public.staf_owner(me);
begin
  if not owner and not exists (select 1 from public.staf where email = me and aktif) then
    raise exception 'Akun ini tidak terdaftar sebagai staf';
  end if;
  return json_build_object('awal', awal, 'akhir', akhir, 'hari_ini', public.hari_ini_wib(), 'staf', coalesce((
    select json_agg(json_build_object(
      'email', s.email, 'nama', s.nama, 'peran', s.peran, 'jadwal', public.staf_jadwal_json(s),
      'absen', coalesce((select json_agg(public.absen_json(a) order by a.tanggal) from public.absensi_staf a
                         where a.email = s.email and a.tanggal between awal and akhir), '[]'::json)
    ) order by s.urutan)
    from public.staf s where s.aktif and (owner or s.email = me)), '[]'::json));
end
$function$;

-- Owner mengatur jadwal staf. Jam berformat HH:MI (boleh kosong), libur = nomor hari ISO (1 Senin … 7 Minggu).
create or replace function public.staf_atur_jadwal(p_email text, p_jam_masuk text, p_jam_pulang text, p_libur smallint[], p_toleransi integer default 5)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.staf_owner(me) then raise exception 'Kelola staf hanya untuk Owner'; end if;
  update public.staf set
    jam_masuk = nullif(btrim(coalesce(p_jam_masuk, '')), '')::time,
    jam_pulang = nullif(btrim(coalesce(p_jam_pulang, '')), '')::time,
    libur_rutin = coalesce(p_libur, '{}'),
    toleransi_menit = coalesce(p_toleransi, 5)
  where email = lower(btrim(coalesce(p_email, '')));
  if not found then raise exception 'Staf tidak ditemukan'; end if;
  return public.staf_daftar();
end
$function$;

create or replace function public.staf_daftar()
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.staf_owner(me) then raise exception 'Kelola staf hanya untuk Owner'; end if;
  return coalesce((select json_agg(json_build_object(
      'email', s.email, 'nama', s.nama, 'peran', s.peran, 'aktif', s.aktif,
      'jadwal', public.staf_jadwal_json(s),
      'jumlah_tugas', (select count(*) from public.tugas_master m where m.aktif and s.email = any(m.pic))
    ) order by s.aktif desc, s.urutan, s.nama) from public.staf s), '[]'::json);
end
$function$;

revoke all on function public.absen_terbuka(text), public.absen_json(public.absensi_staf), public.staf_jadwal_json(public.staf) from public, anon, authenticated;
revoke all on function public.absensi_bulan(date), public.staf_atur_jadwal(text, text, text, smallint[], integer) from public, anon;
grant execute on function public.absensi_bulan(date), public.staf_atur_jadwal(text, text, text, smallint[], integer) to authenticated;

-- Perbaikan: shift kemarin yang masih terbuka (maks 20 jam) atau baru ditutup (maks 8 jam lalu) tetap tampil di status.
create or replace function public.absen_status_saya()
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  s public.staf;
  a public.absensi_staf;
  d date := public.hari_ini_wib();
begin
  select * into s from public.staf where email = me and aktif;
  if not found then
    return json_build_object('staf', null, 'owner', public.staf_owner(me), 'tanggal', d);
  end if;
  select * into a from public.absensi_staf where email = me and tanggal = d;
  if not found then
    select x.* into a from public.absensi_staf x
    where x.email = me and x.tanggal = d - 1 and x.masuk_at is not null
      and ((x.pulang_at is null and x.masuk_at > now() - interval '20 hours') or x.pulang_at > now() - interval '8 hours')
    order by x.masuk_at desc limit 1;
  end if;
  return json_build_object(
    'staf', json_build_object('email', s.email, 'nama', s.nama, 'peran', s.peran),
    'owner', false,
    'tanggal', d,
    'sekarang', now(),
    'jadwal', public.staf_jadwal_json(s),
    'libur_hari_ini', extract(isodow from d)::smallint = any(s.libur_rutin),
    'absen', public.absen_json(a)
  );
end
$function$;
