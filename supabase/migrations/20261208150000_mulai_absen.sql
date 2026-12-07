-- Tanggal mulai absen per staf: hari sebelum sistem dipakai tidak dihitung "Tidak absen" / TK.
-- Staf yang sudah ada mulai 8 Des 2026; staf baru mulai pada hari ditambahkan.
alter table public.staf add column if not exists mulai_absen date not null default public.hari_ini_wib();
update public.staf set mulai_absen = '2026-12-08' where mulai_absen < '2026-12-08' or mulai_absen = public.hari_ini_wib();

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
      'email', s.email, 'nama', s.nama, 'peran', s.peran, 'jadwal', public.staf_jadwal_json(s), 'mulai_absen', s.mulai_absen,
      'absen', coalesce((select json_agg(public.absen_json(a) order by a.tanggal) from public.absensi_staf a
                         where a.email = s.email and a.tanggal between awal and akhir), '[]'::json),
      'menunggu', coalesce((select json_agg(public.pengajuan_json(p) order by p.tanggal_mulai) from public.pengajuan_absen p
                         where p.email = s.email and p.status = 'menunggu' and p.tanggal_mulai <= akhir and p.tanggal_selesai >= awal), '[]'::json)
    ) order by s.urutan)
    from public.staf s where s.aktif and (owner or s.email = me)), '[]'::json));
end
$function$;

create or replace function public.logbook_ekspor(p_kunci text, p_bulan date default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  hari_ini date := public.hari_ini_wib();
  awal date := date_trunc('month', coalesce(p_bulan, hari_ini))::date;
  akhir date := (date_trunc('month', coalesce(p_bulan, hari_ini)) + interval '1 month - 1 day')::date;
begin
  if p_kunci is null or not exists (select 1 from public.sinkron_kunci
      where id = 1 and hash = encode(extensions.digest(p_kunci, 'sha256'), 'hex')) then
    perform pg_sleep(1);
    raise exception 'Kunci sinkron tidak valid';
  end if;
  update public.sinkron_kunci set dipakai_at = now() where id = 1;
  return json_build_object(
    'bulan', to_char(awal, 'YYYY-MM'),
    'dibuat', to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'),
    'absensi', coalesce((
      select json_agg(json_build_array(
        s.nama,
        to_char(h.d, 'YYYY-MM-DD'),
        coalesce(a.kode, case when extract(isodow from h.d)::smallint = any(s.libur_rutin) then 'L'
                              when h.d < hari_ini then 'TK' else '' end),
        coalesce(to_char(a.masuk_at at time zone 'Asia/Jakarta', 'HH24:MI'), ''),
        coalesce(to_char(a.pulang_at at time zone 'Asia/Jakarta', 'HH24:MI'), ''),
        coalesce(to_char(a.jadwal_masuk, 'HH24:MI'), ''),
        coalesce(a.selisih_masuk_menit::text, ''),
        coalesce(case public.absen_kategori(a.selisih_masuk_menit, a.toleransi_menit)
                   when 'awal' then 'Lebih awal' when 'tepat' then 'Tepat waktu' when 'telat' then 'Terlambat' end, ''),
        case when a.masuk_at is not null and a.pulang_at is null and a.masuk_at < now() - interval '14 hours' then 'Lupa absen pulang' else '' end
          || case when coalesce(a.dikoreksi, false) then ' (dikoreksi)' else '' end
          || coalesce(' ' || a.catatan, '')
      ) order by s.urutan, h.d)
      from public.staf s
      cross join generate_series(greatest(awal, s.mulai_absen), least(akhir, hari_ini), interval '1 day') as h(d)
      left join public.absensi_staf a on a.email = s.email and a.tanggal = h.d::date
      where s.aktif), '[]'::json),
    'tugas', coalesce((
      select json_agg(json_build_array(
        to_char(l.tanggal, 'YYYY-MM-DD'),
        m.nama,
        m.kategori,
        s.nama,
        l.status,
        coalesce(l.alasan, ''),
        coalesce(to_char(l.mulai_at at time zone 'Asia/Jakarta', 'HH24:MI'), ''),
        coalesce(to_char(l.selesai_at at time zone 'Asia/Jakarta', 'HH24:MI'), ''),
        m.siklus
      ) order by l.tanggal, s.urutan, m.id)
      from public.tugas_log l
      join public.tugas_master m on m.id = l.tugas_id
      join public.staf s on s.email = l.email
      where l.tanggal between awal and akhir), '[]'::json)
  );
end
$function$;

