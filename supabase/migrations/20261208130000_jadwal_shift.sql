-- Jadwal shift per hari (pola mingguan), terutama untuk Deal Maker.
-- staf.jadwal_hari: {"6": {"masuk": "13:00", "pulang": "21:00"}} → hari Sabtu memakai jam itu.
-- Hari yang tidak diisi memakai jam_masuk/jam_pulang bawaan. Hari libur tetap diatur lewat libur_rutin.
-- Seperti di Deputy/Talenta: jam yang berlaku dipotret ke absensi_staf saat absen masuk, jadi riwayat tidak berubah
-- bila jadwal diganti kemudian.

alter table public.staf add column if not exists jadwal_hari jsonb not null default '{}'::jsonb;

-- Jam masuk/pulang yang berlaku untuk staf s pada tanggal d.
create or replace function public.staf_jam_pada(s public.staf, d date, out masuk time, out pulang time)
language plpgsql
stable
set search_path to 'public'
as $function$
declare hari jsonb := s.jadwal_hari -> extract(isodow from d)::integer::text;
begin
  if hari is not null and nullif(hari ->> 'masuk', '') is not null then
    masuk := (hari ->> 'masuk')::time;
    pulang := nullif(hari ->> 'pulang', '')::time;
  else
    masuk := s.jam_masuk;
    pulang := s.jam_pulang;
  end if;
end
$function$;

create or replace function public.staf_jadwal_json(s public.staf)
returns json
language sql
stable
set search_path to 'public'
as $function$
  select json_build_object('jam_masuk', to_char(s.jam_masuk, 'HH24:MI'), 'jam_pulang', to_char(s.jam_pulang, 'HH24:MI'),
                           'libur_rutin', s.libur_rutin, 'toleransi', s.toleransi_menit, 'per_hari', s.jadwal_hari)
$function$;

-- Jadwal untuk tanggal tertentu: jam_masuk/jam_pulang diganti jam shift hari itu.
create or replace function public.staf_jadwal_pada(s public.staf, d date)
returns json
language sql
stable
set search_path to 'public'
as $function$
  select json_build_object('jam_masuk', to_char(j.masuk, 'HH24:MI'), 'jam_pulang', to_char(j.pulang, 'HH24:MI'),
                           'libur_rutin', s.libur_rutin, 'toleransi', s.toleransi_menit, 'per_hari', s.jadwal_hari,
                           'shift_hari_ini', (s.jadwal_hari ? extract(isodow from d)::integer::text))
  from public.staf_jam_pada(s, d) j
$function$;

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
    -- Shift kemarin yang masih terbuka (maks 20 jam) atau baru ditutup (maks 8 jam lalu) tetap ditampilkan.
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
    'jadwal', public.staf_jadwal_pada(s, d),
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
  j record;
  v_selisih integer;
begin
  select * into s from public.staf where email = me and aktif;
  if not found then raise exception 'Akun ini tidak terdaftar sebagai staf yang absen'; end if;
  select * into a from public.absensi_staf where email = me and tanggal = d;
  if found and a.masuk_at is not null then
    return public.absen_status_saya();
  end if;
  select * into j from public.staf_jam_pada(s, d);
  if j.masuk is not null then
    v_selisih := round(extract(epoch from (now() - ((d + j.masuk) at time zone 'Asia/Jakarta'))) / 60)::integer;
  end if;
  insert into public.absensi_staf (email, tanggal, kode, masuk_at, jadwal_masuk, jadwal_pulang, toleransi_menit, selisih_masuk_menit)
  values (me, d, 'H', now(), j.masuk, j.pulang, s.toleransi_menit, v_selisih)
  on conflict (email, tanggal) do update set
    kode = 'H', masuk_at = now(), jadwal_masuk = excluded.jadwal_masuk, jadwal_pulang = excluded.jadwal_pulang,
    toleransi_menit = excluded.toleransi_menit, selisih_masuk_menit = excluded.selisih_masuk_menit;
  return public.absen_status_saya();
end
$function$;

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
      'jadwal', public.staf_jadwal_pada(s, d),
      'libur', extract(isodow from d)::smallint = any(s.libur_rutin),
      'absen', (select public.absen_json(a) from public.absensi_staf a where a.email = s.email and a.tanggal = d),
      'tugas', public.tugas_untuk(s.email, d)
    ) order by s.urutan)
    from public.staf s where s.aktif), '[]'::json));
end
$function$;

-- Owner mengatur jam shift per hari. p_per_hari: {"1": {"masuk": "08:00", "pulang": "16:00"}, ...}; {} = hapus semua.
create or replace function public.staf_atur_shift(p_email text, p_per_hari jsonb)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  bersih jsonb := '{}'::jsonb;
  k text;
  v jsonb;
begin
  if not public.staf_owner(me) then raise exception 'Kelola staf hanya untuk Owner'; end if;
  if p_per_hari is not null and jsonb_typeof(p_per_hari) <> 'object' then raise exception 'Format shift tidak valid'; end if;
  for k, v in select * from jsonb_each(coalesce(p_per_hari, '{}'::jsonb)) loop
    if k !~ '^[1-7]$' then raise exception 'Hari shift tidak valid: %', k; end if;
    if nullif(v ->> 'masuk', '') is null then continue; end if;
    if (v ->> 'masuk') !~ '^([01]\d|2[0-3]):[0-5]\d$' or (nullif(v ->> 'pulang', '') is not null and (v ->> 'pulang') !~ '^([01]\d|2[0-3]):[0-5]\d$') then
      raise exception 'Jam shift tidak valid';
    end if;
    bersih := bersih || jsonb_build_object(k, jsonb_build_object('masuk', v ->> 'masuk', 'pulang', nullif(v ->> 'pulang', '')));
  end loop;
  update public.staf set jadwal_hari = bersih where email = lower(btrim(coalesce(p_email, '')));
  if not found then raise exception 'Staf tidak ditemukan'; end if;
  return public.staf_daftar();
end
$function$;

revoke all on function public.staf_jam_pada(public.staf, date), public.staf_jadwal_pada(public.staf, date) from public, anon, authenticated;
revoke all on function public.staf_atur_shift(text, jsonb) from public, anon;
grant execute on function public.staf_atur_shift(text, jsonb) to authenticated;
