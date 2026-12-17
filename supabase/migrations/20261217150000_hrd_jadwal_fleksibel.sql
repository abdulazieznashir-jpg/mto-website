-- Panel HRD (Ustadz Fauzan, Ustadzah Arifah): absen jam fleksibel + tugas dengan rencana jam.
alter table public.staf add column if not exists jadwal_fleksibel boolean not null default false;

create table if not exists public.absensi_rencana (
  email text not null,
  tanggal date not null,
  mulai time not null,
  selesai time not null,
  dibuat_at timestamptz not null default now(),
  primary key (email, tanggal),
  check (selesai > mulai)
);
alter table public.absensi_rencana enable row level security;

alter table public.tugas_log add column if not exists rencana_mulai timestamptz;
alter table public.tugas_log add column if not exists rencana_selesai timestamptz;

-- staf: Fauzan masuk daftar staf, keduanya fleksibel
insert into public.staf (email, nama, peran, aktif, urutan, pakai_sesi, jadwal_fleksibel, mulai_absen)
select 'fauzanzuh4@gmail.com', 'Ustadz Fauzan', 'hrd', true, 8, false, true, public.hari_ini_wib()
where not exists (select 1 from public.staf where email = 'fauzanzuh4@gmail.com');
update public.staf set pakai_sesi = false, jadwal_fleksibel = true, aktif = true
 where email in ('fauzanzuh4@gmail.com', 'arifahharuskerja@gmail.com');

-- tugas milik HRD: sambungkan ke akun
update public.tugas_master set pic = array['arifahharuskerja@gmail.com'], pic_nama = 'Ustadzah Arifah' where id = 18;
update public.tugas_master set pic = array['fauzanzuh4@gmail.com'], pic_nama = 'Ustadz Fauzan' where id in (19, 53, 75, 76, 77, 78);
update public.tugas_master set pic = array['fauzanzuh4@gmail.com','arifahharuskerja@gmail.com'], pic_nama = 'Ustadz Fauzan, Ustadzah Arifah' where id in (63, 73, 74);

-- rencana jam absen hari ini
create or replace function public.absen_rencana_set(p_mulai time, p_selesai time)
returns json language plpgsql security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  s public.staf;
  a public.absensi_staf;
  skrg time := (now() at time zone 'Asia/Jakarta')::time;
begin
  select * into s from public.staf where email = me and aktif and jadwal_fleksibel;
  if not found then raise exception 'Akun ini memakai jam kerja tetap'; end if;
  select * into a from public.absensi_staf where email = me and tanggal = d;
  if found and a.masuk_at is not null then raise exception 'Sudah absen hari ini, rencana tidak bisa diubah'; end if;
  if p_mulai is null or p_selesai is null or p_selesai <= p_mulai then raise exception 'Jam selesai harus setelah jam mulai'; end if;
  if p_mulai <= skrg then raise exception 'Jam mulai harus di depan waktu sekarang'; end if;
  insert into public.absensi_rencana (email, tanggal, mulai, selesai) values (me, d, p_mulai, p_selesai)
  on conflict (email, tanggal) do update set mulai = excluded.mulai, selesai = excluded.selesai, dibuat_at = now();
  return public.absen_status_saya();
end $$;

create or replace function public.absen_masuk()
returns json language plpgsql security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  s public.staf;
  a public.absensi_staf;
  j record;
  r public.absensi_rencana;
  v_selisih integer;
  awal timestamptz;
begin
  select * into s from public.staf where email = me and aktif;
  if not found then raise exception 'Akun ini tidak terdaftar sebagai staf yang absen'; end if;
  select * into a from public.absensi_staf where email = me and tanggal = d;
  if found and a.masuk_at is not null then
    return public.absen_status_saya();
  end if;
  if s.jadwal_fleksibel then
    select * into r from public.absensi_rencana where email = me and tanggal = d;
    if not found then raise exception 'Tentukan dulu jam mulai dan selesai kerja hari ini'; end if;
    awal := (d + r.mulai) at time zone 'Asia/Jakarta';
    if now() < awal then raise exception 'Belum waktunya absen. Absen dibuka pukul %', to_char(r.mulai, 'HH24.MI'); end if;
    if now() > awal + make_interval(mins => s.toleransi_menit) then
      raise exception 'Waktu absen sudah lewat. Buat rencana jam baru di depan waktu sekarang';
    end if;
    j.masuk := r.mulai; j.pulang := r.selesai;
  else
    select * into j from public.staf_jam_pada(s, d);
  end if;
  if j.masuk is not null then
    v_selisih := round(extract(epoch from (now() - ((d + j.masuk) at time zone 'Asia/Jakarta'))) / 60)::integer;
  end if;
  insert into public.absensi_staf (email, tanggal, kode, masuk_at, jadwal_masuk, jadwal_pulang, toleransi_menit, selisih_masuk_menit)
  values (me, d, 'H', now(), j.masuk, j.pulang, s.toleransi_menit, v_selisih)
  on conflict (email, tanggal) do update set
    kode = 'H', masuk_at = now(), jadwal_masuk = excluded.jadwal_masuk, jadwal_pulang = excluded.jadwal_pulang,
    toleransi_menit = excluded.toleransi_menit, selisih_masuk_menit = excluded.selisih_masuk_menit;
  return public.absen_status_saya();
end $$;

create or replace function public.absen_status_saya()
returns json language plpgsql stable security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  s public.staf;
  a public.absensi_staf;
  r public.absensi_rencana;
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
  select * into r from public.absensi_rencana where email = me and tanggal = d;
  return json_build_object(
    'staf', json_build_object('email', s.email, 'nama', s.nama, 'peran', s.peran, 'fleksibel', s.jadwal_fleksibel),
    'owner', false,
    'tanggal', d,
    'sekarang', now(),
    'jadwal', public.staf_jadwal_pada(s, d),
    'libur_hari_ini', extract(isodow from d)::smallint = any(s.libur_rutin),
    'absen', public.absen_json(a),
    'rencana', case when r.email is null then null else json_build_object(
        'mulai', to_char(r.mulai, 'HH24:MI'), 'selesai', to_char(r.selesai, 'HH24:MI'),
        'buka_at', (d + r.mulai) at time zone 'Asia/Jakarta',
        'tutup_at', ((d + r.mulai) at time zone 'Asia/Jakarta') + make_interval(mins => s.toleransi_menit)) end
  );
end $$;

-- rencana jam untuk satu tugas (hanya staf fleksibel)
create or replace function public.tugas_rencana_set(p_tugas integer, p_mulai time, p_selesai time)
returns json language plpgsql security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  m public.tugas_master;
  k date;
  tm timestamptz; ts timestamptz;
begin
  if not exists (select 1 from public.staf where email = me and aktif and jadwal_fleksibel) then
    raise exception 'Akun ini tidak memakai jam tugas fleksibel';
  end if;
  select * into m from public.tugas_master where id = p_tugas and aktif and me = any(pic);
  if not found then raise exception 'Tugas ini bukan tugas Anda'; end if;
  select j.kunci into k from public.tugas_jatuh(m.siklus, m.tenggat_hari, m.muncul_hari, m.hari_minggu, d) j;
  if k is null then raise exception 'Tugas ini belum waktunya'; end if;
  if p_mulai is null or p_selesai is null or p_selesai <= p_mulai then raise exception 'Jam selesai harus setelah jam mulai'; end if;
  tm := (d + p_mulai) at time zone 'Asia/Jakarta';
  ts := (d + p_selesai) at time zone 'Asia/Jakarta';
  if ts <= now() then raise exception 'Jam selesai sudah lewat'; end if;
  insert into public.tugas_log (tugas_id, tanggal, email, rencana_mulai, rencana_selesai)
  values (p_tugas, k, me, tm, ts)
  on conflict (tugas_id, tanggal, email) do update set rencana_mulai = excluded.rencana_mulai,
    rencana_selesai = excluded.rencana_selesai, diubah_at = now();
  return json_build_object('tugas_id', p_tugas, 'rencana_mulai', tm, 'rencana_selesai', ts);
end $$;

-- tugas_set_status: staf fleksibel hanya bisa Start di dalam jam rencana
create or replace function public.tugas_set_status(p_tugas integer, p_status text, p_alasan text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  alasan text := nullif(btrim(coalesce(p_alasan, '')), '');
  m public.tugas_master;
  k date;
  r public.tugas_log;
  lama public.tugas_log;
  flek boolean;
begin
  if not exists (select 1 from public.staf where email = me and aktif) then
    raise exception 'Akun ini tidak terdaftar sebagai staf';
  end if;
  select jadwal_fleksibel into flek from public.staf where email = me;
  select * into m from public.tugas_master where id = p_tugas and aktif and me = any(pic);
  if not found then raise exception 'Tugas ini bukan tugas Anda'; end if;
  select j.kunci into k from public.tugas_jatuh(m.siklus, m.tenggat_hari, m.muncul_hari, m.hari_minggu, d) j;
  if k is null then raise exception 'Tugas ini belum waktunya'; end if;
  if p_status = 'reset' then
    update public.tugas_log set status = null, mulai_at = null, selesai_at = null, alasan = null, diubah_at = now()
      where tugas_id = p_tugas and tanggal = k and email = me;
    delete from public.tugas_log where tugas_id = p_tugas and tanggal = k and email = me and catatan is null
      and rencana_mulai is null;
    return json_build_object('tugas_id', p_tugas, 'status', null);
  end if;
  if p_status not in ('Done', 'On Progress', 'Pending', 'Blocked', 'Skip') then raise exception 'Status tidak dikenal'; end if;
  if p_status in ('Pending', 'Blocked') and alasan is null then raise exception 'Tulis alasannya dulu'; end if;
  if flek and p_status = 'On Progress' then
    select * into lama from public.tugas_log where tugas_id = p_tugas and tanggal = k and email = me;
    if lama.rencana_mulai is null then raise exception 'Tentukan dulu jam mulai dan selesai tugas ini'; end if;
    if now() < lama.rencana_mulai then
      raise exception 'Belum waktunya mulai. Tugas dibuka pukul %', to_char(lama.rencana_mulai at time zone 'Asia/Jakarta', 'HH24.MI');
    end if;
    if now() > lama.rencana_selesai then
      raise exception 'Waktu tugas sudah lewat. Buat rencana jam baru';
    end if;
  end if;
  insert into public.tugas_log (tugas_id, tanggal, email, status, mulai_at, selesai_at, alasan)
  values (p_tugas, k, me, p_status,
          case when p_status = 'On Progress' then now() end,
          case when p_status = 'Done' then now() end, alasan)
  on conflict (tugas_id, tanggal, email) do update set
    status = excluded.status,
    mulai_at = case when excluded.status = 'On Progress' then coalesce(public.tugas_log.mulai_at, now()) else public.tugas_log.mulai_at end,
    selesai_at = case when excluded.status = 'Done' then now() else null end,
    alasan = excluded.alasan, diubah_at = now()
  returning * into r;
  return json_build_object('tugas_id', r.tugas_id, 'status', r.status, 'mulai_at', r.mulai_at, 'selesai_at', r.selesai_at, 'alasan', r.alasan);
end $$;

-- tugas_untuk: tambahkan rencana jam
create or replace function public.tugas_untuk(p_email text, p_tanggal date)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
      'id', m.id, 'nama', m.nama, 'kategori', m.kategori, 'siklus', m.siklus, 'jenis', m.jenis, 'waktu', m.waktu,
      'keterangan', m.keterangan, 'sop', m.sop, 'bukti', m.bukti, 'pic_nama', m.pic_nama,
      'tenggat', case when m.siklus not in ('harian', 'insidental') then j.kunci end,
      'kelompok', j.kelompok,
      'lewat', (m.siklus not in ('harian', 'insidental') and p_tanggal > j.kunci and coalesce(l.status, '') not in ('Done', 'Skip')),
      'status', l.status, 'mulai_at', l.mulai_at, 'selesai_at', l.selesai_at, 'alasan', l.alasan, 'catatan', l.catatan,
      'rencana_mulai', l.rencana_mulai, 'rencana_selesai', l.rencana_selesai
    ) order by case m.siklus when 'harian' then 1 when 'akhir_periode' then 2 when 'awal_periode' then 3
      when 'pertengahan_periode' then 4 when 'mingguan' then 5 else 6 end,
      case m.waktu when 'Pagi' then 1 when 'Siang' then 2 when 'Sore' then 3 when 'Malam' then 4 else 0 end,
      j.kunci, m.id), '[]'::json)
  from public.tugas_master m
  cross join lateral public.tugas_jatuh(m.siklus, m.tenggat_hari, m.muncul_hari, m.hari_minggu, p_tanggal) j
  left join public.tugas_log l on l.tugas_id = m.id and l.tanggal = j.kunci and l.email = lower(p_email)
  where m.aktif and lower(p_email) = any(m.pic)
$$;

grant execute on function public.absen_rencana_set(time, time) to authenticated;
grant execute on function public.tugas_rencana_set(integer, time, time) to authenticated;
