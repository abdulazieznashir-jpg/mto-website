-- Pengajuan izin / sakit / cuti dan koreksi absen, dengan persetujuan Owner.
-- Mengikuti SOP Ketidakhadiran Tim MTO (jenis, mulai, sampai, alasan, pengganti, tugas diserahkan;
-- "izin dianggap sah setelah atasan membalas Diizinkan") dan praktik umum aplikasi absensi:
-- koreksi lupa absen diajukan dalam batas waktu lalu disetujui atasan; absen pulang yang terlupa ditandai.
-- Batas: izin/sakit/cuti paling lama 31 hari dan paling jauh 7 hari ke belakang; koreksi paling jauh 7 hari ke belakang.

create table if not exists public.pengajuan_absen (
  id bigserial primary key,
  email text not null,
  jenis text not null check (jenis in ('izin', 'sakit', 'cuti', 'koreksi_masuk', 'koreksi_pulang')),
  tanggal_mulai date not null,
  tanggal_selesai date not null,
  jam time,
  alasan text not null,
  pengganti text,
  tugas_diserahkan text,
  status text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak', 'dibatalkan')),
  catatan_owner text,
  dibuat_at timestamptz not null default now(),
  diputus_at timestamptz,
  diputus_oleh text,
  check (tanggal_selesai >= tanggal_mulai)
);
create index if not exists pengajuan_absen_email_idx on public.pengajuan_absen (email, tanggal_mulai);
create index if not exists pengajuan_absen_status_idx on public.pengajuan_absen (status);
alter table public.pengajuan_absen enable row level security;
revoke all on public.pengajuan_absen from anon, authenticated;

alter table public.absensi_staf add column if not exists dikoreksi boolean not null default false;

-- JSON absensi: tambah kode izin, tanda koreksi, catatan, dan tanda lupa absen pulang (terbuka lebih dari 14 jam).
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
                            else 'tepat' end,
    'dikoreksi', a.dikoreksi, 'catatan', a.catatan,
    'lupa_pulang', (a.masuk_at is not null and a.pulang_at is null and a.masuk_at < now() - interval '14 hours')
  ) end
$$;

create or replace function public.pengajuan_json(p public.pengajuan_absen)
returns json
language sql
stable
set search_path to 'public'
as $$
  select json_build_object('id', p.id, 'email', p.email, 'nama', (select s.nama from public.staf s where s.email = p.email),
    'jenis', p.jenis, 'tanggal_mulai', p.tanggal_mulai, 'tanggal_selesai', p.tanggal_selesai, 'jam', to_char(p.jam, 'HH24:MI'),
    'alasan', p.alasan, 'pengganti', p.pengganti, 'tugas_diserahkan', p.tugas_diserahkan, 'status', p.status,
    'catatan_owner', p.catatan_owner, 'dibuat_at', p.dibuat_at, 'diputus_at', p.diputus_at)
$$;

-- Staf membuat pengajuan.
create or replace function public.pengajuan_buat(p_jenis text, p_mulai date, p_selesai date, p_jam text, p_alasan text,
                                                 p_pengganti text default null, p_tugas text default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  v_selesai date := coalesce(p_selesai, p_mulai);
  v_jam time;
  v_alasan text := nullif(btrim(coalesce(p_alasan, '')), '');
  a public.absensi_staf;
  baru public.pengajuan_absen;
begin
  if not exists (select 1 from public.staf where email = me and aktif) then raise exception 'Akun ini tidak terdaftar sebagai staf'; end if;
  if p_jenis not in ('izin', 'sakit', 'cuti', 'koreksi_masuk', 'koreksi_pulang') then raise exception 'Jenis pengajuan tidak dikenal'; end if;
  if p_mulai is null then raise exception 'Tanggal wajib diisi'; end if;
  if v_alasan is null then raise exception 'Alasan wajib diisi'; end if;
  if p_mulai < d - 7 then raise exception 'Pengajuan paling jauh 7 hari ke belakang. Hubungi Owner untuk tanggal yang lebih lama'; end if;
  if p_jenis in ('izin', 'sakit', 'cuti') then
    if v_selesai < p_mulai then raise exception 'Tanggal selesai tidak boleh sebelum tanggal mulai'; end if;
    if v_selesai - p_mulai > 30 then raise exception 'Satu pengajuan paling lama 31 hari'; end if;
    if exists (select 1 from public.pengajuan_absen x where x.email = me and x.status in ('menunggu', 'disetujui')
               and x.jenis in ('izin', 'sakit', 'cuti') and x.tanggal_mulai <= v_selesai and x.tanggal_selesai >= p_mulai) then
      raise exception 'Sudah ada pengajuan izin/sakit/cuti pada tanggal tersebut';
    end if;
  else
    v_selesai := p_mulai;
    if p_mulai > d then raise exception 'Koreksi hanya untuk hari ini atau hari yang sudah lewat'; end if;
    v_jam := nullif(btrim(coalesce(p_jam, '')), '')::time;
    if v_jam is null then raise exception 'Jam yang benar wajib diisi'; end if;
    if ((p_mulai + v_jam) at time zone 'Asia/Jakarta') > now() + interval '5 minutes' then raise exception 'Jam koreksi tidak boleh di masa depan'; end if;
    select * into a from public.absensi_staf where email = me and tanggal = p_mulai;
    if p_jenis = 'koreksi_pulang' and (a.email is null or a.masuk_at is null) then
      raise exception 'Belum ada absen masuk di tanggal itu. Ajukan koreksi absen masuk dulu';
    end if;
    if exists (select 1 from public.pengajuan_absen x where x.email = me and x.status = 'menunggu' and x.jenis = p_jenis and x.tanggal_mulai = p_mulai) then
      raise exception 'Koreksi untuk tanggal itu masih menunggu persetujuan';
    end if;
  end if;
  insert into public.pengajuan_absen (email, jenis, tanggal_mulai, tanggal_selesai, jam, alasan, pengganti, tugas_diserahkan)
  values (me, p_jenis, p_mulai, v_selesai, v_jam, v_alasan, nullif(btrim(coalesce(p_pengganti, '')), ''), nullif(btrim(coalesce(p_tugas, '')), ''))
  returning * into baru;
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values ('pengajuan_absen', 'Pengajuan absen baru',
          coalesce((select nama from public.staf where email = me), me) || ' · ' || replace(p_jenis, '_', ' ') || ' · ' || to_char(p_mulai, 'DD Mon'),
          baru.id::text, 'abdulaziez.nashir@gmail.com');
  return public.pengajuan_json(baru);
end
$function$;

create or replace function public.pengajuan_saya()
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not exists (select 1 from public.staf where email = me and aktif) then raise exception 'Akun ini tidak terdaftar sebagai staf'; end if;
  return coalesce((select json_agg(public.pengajuan_json(p) order by p.dibuat_at desc)
                   from public.pengajuan_absen p where p.email = me and p.dibuat_at > now() - interval '60 days'), '[]'::json);
end
$function$;

create or replace function public.pengajuan_batal(p_id bigint)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  update public.pengajuan_absen set status = 'dibatalkan' where id = p_id and email = me and status = 'menunggu';
  if not found then raise exception 'Pengajuan tidak ditemukan atau sudah diputuskan'; end if;
  return public.pengajuan_saya();
end
$function$;

-- Owner: daftar pengajuan (bawaan: yang menunggu).
create or replace function public.pengajuan_daftar(p_status text default 'menunggu')
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.staf_owner(me) then raise exception 'Hanya Owner yang bisa melihat semua pengajuan'; end if;
  return coalesce((select json_agg(public.pengajuan_json(p) order by p.dibuat_at)
                   from public.pengajuan_absen p
                   where (p_status is null or p.status = p_status) and p.dibuat_at > now() - interval '90 days'), '[]'::json);
end
$function$;

-- Owner memutuskan. Bila disetujui, absensi ikut diperbarui:
--   izin/sakit/cuti: setiap tanggal diberi kode I/S/C (absen hadir yang sudah ada tidak ditimpa);
--   koreksi masuk/pulang: jam diganti, selisih dihitung ulang terhadap jadwal, ditandai 'dikoreksi'.
create or replace function public.pengajuan_putus(p_id bigint, p_setuju boolean, p_catatan text default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  p public.pengajuan_absen;
  s public.staf;
  a public.absensi_staf;
  hari date;
  kodeIzin text;
  ts timestamptz;
  target timestamptz;
begin
  if not public.staf_owner(me) then raise exception 'Hanya Owner yang bisa memutuskan pengajuan'; end if;
  select * into p from public.pengajuan_absen where id = p_id for update;
  if not found then raise exception 'Pengajuan tidak ditemukan'; end if;
  if p.status <> 'menunggu' then raise exception 'Pengajuan ini sudah diputuskan atau dibatalkan'; end if;
  update public.pengajuan_absen set status = case when p_setuju then 'disetujui' else 'ditolak' end,
    catatan_owner = nullif(btrim(coalesce(p_catatan, '')), ''), diputus_at = now(), diputus_oleh = me
  where id = p_id;
  if p_setuju then
    select * into s from public.staf where email = p.email;
    if p.jenis in ('izin', 'sakit', 'cuti') then
      kodeIzin := case p.jenis when 'izin' then 'I' when 'sakit' then 'S' else 'C' end;
      for hari in select generate_series(p.tanggal_mulai, p.tanggal_selesai, interval '1 day')::date loop
        insert into public.absensi_staf (email, tanggal, kode, catatan)
        values (p.email, hari, kodeIzin, initcap(p.jenis) || ' disetujui: ' || p.alasan)
        on conflict (email, tanggal) do update set kode = excluded.kode, catatan = excluded.catatan
          where public.absensi_staf.masuk_at is null;
      end loop;
    else
      ts := (p.tanggal_mulai + p.jam) at time zone 'Asia/Jakarta';
      select * into a from public.absensi_staf where email = p.email and tanggal = p.tanggal_mulai;
      if p.jenis = 'koreksi_masuk' then
        insert into public.absensi_staf (email, tanggal, kode, masuk_at, jadwal_masuk, jadwal_pulang, toleransi_menit, selisih_masuk_menit, dikoreksi, catatan)
        values (p.email, p.tanggal_mulai, 'H', ts, s.jam_masuk, s.jam_pulang, s.toleransi_menit,
                case when s.jam_masuk is not null then round(extract(epoch from (ts - ((p.tanggal_mulai + s.jam_masuk) at time zone 'Asia/Jakarta'))) / 60)::integer end,
                true, 'Koreksi masuk: ' || p.alasan)
        on conflict (email, tanggal) do update set
          kode = 'H', masuk_at = ts, dikoreksi = true, catatan = excluded.catatan,
          jadwal_masuk = coalesce(public.absensi_staf.jadwal_masuk, excluded.jadwal_masuk),
          jadwal_pulang = coalesce(public.absensi_staf.jadwal_pulang, excluded.jadwal_pulang),
          toleransi_menit = coalesce(public.absensi_staf.toleransi_menit, excluded.toleransi_menit),
          selisih_masuk_menit = case when coalesce(public.absensi_staf.jadwal_masuk, excluded.jadwal_masuk) is not null
            then round(extract(epoch from (ts - ((p.tanggal_mulai + coalesce(public.absensi_staf.jadwal_masuk, excluded.jadwal_masuk)) at time zone 'Asia/Jakarta'))) / 60)::integer end;
      else
        if a.email is null or a.masuk_at is null then raise exception 'Belum ada absen masuk di tanggal itu'; end if;
        if ts <= a.masuk_at then ts := ts + interval '1 day'; end if;   -- shift lewat tengah malam
        if a.jadwal_pulang is not null then
          target := ((a.tanggal + a.jadwal_pulang) at time zone 'Asia/Jakarta')
            + case when a.jadwal_masuk is not null and a.jadwal_pulang <= a.jadwal_masuk then interval '1 day' else interval '0' end;
        end if;
        update public.absensi_staf set pulang_at = ts, dikoreksi = true,
          catatan = concat_ws(' · ', nullif(catatan, ''), 'Koreksi pulang: ' || p.alasan),
          selisih_pulang_menit = case when target is not null then round(extract(epoch from (ts - target)) / 60)::integer end
        where email = p.email and tanggal = p.tanggal_mulai;
      end if;
    end if;
  end if;
  return public.pengajuan_daftar('menunggu');
end
$function$;

-- Absensi bulanan: sertakan pengajuan izin/sakit/cuti yang menunggu (supaya tidak terlihat "tidak absen").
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
                         where a.email = s.email and a.tanggal between awal and akhir), '[]'::json),
      'menunggu', coalesce((select json_agg(public.pengajuan_json(p) order by p.tanggal_mulai) from public.pengajuan_absen p
                         where p.email = s.email and p.status = 'menunggu' and p.tanggal_mulai <= akhir and p.tanggal_selesai >= awal), '[]'::json)
    ) order by s.urutan)
    from public.staf s where s.aktif and (owner or s.email = me)), '[]'::json));
end
$function$;

revoke all on function public.pengajuan_json(public.pengajuan_absen) from public, anon, authenticated;
revoke all on function public.pengajuan_buat(text, date, date, text, text, text, text), public.pengajuan_saya(), public.pengajuan_batal(bigint),
  public.pengajuan_daftar(text), public.pengajuan_putus(bigint, boolean, text) from public, anon;
grant execute on function public.pengajuan_buat(text, date, date, text, text, text, text), public.pengajuan_saya(), public.pengajuan_batal(bigint),
  public.pengajuan_daftar(text), public.pengajuan_putus(bigint, boolean, text) to authenticated;
