-- Sinkron absensi & tugas ke Google Sheet "Logbook Admin MTO - v2".
-- Cara kerja (pola umum Apps Script + REST): skrip di Google Sheet memanggil logbook_ekspor tiap jam
-- dengan kunci rahasia. Kunci dibuat Owner dari dashboard (sinkron_kunci_buat), hanya ditampilkan sekali,
-- dan yang disimpan di database hanya hash SHA-256-nya. Data yang diekspor tanpa email.

create table if not exists public.sinkron_kunci (
  id smallint primary key default 1 check (id = 1),
  hash text not null,
  dibuat_at timestamptz not null default now(),
  dipakai_at timestamptz
);
alter table public.sinkron_kunci enable row level security;
revoke all on public.sinkron_kunci from anon, authenticated;

-- Owner membuat (atau mengganti) kunci. Kunci lama langsung tidak berlaku.
create or replace function public.sinkron_kunci_buat()
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  k text := 'mto_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  if not public.staf_owner(me) then raise exception 'Hanya untuk Owner'; end if;
  insert into public.sinkron_kunci (id, hash, dibuat_at, dipakai_at)
  values (1, encode(extensions.digest(k, 'sha256'), 'hex'), now(), null)
  on conflict (id) do update set hash = excluded.hash, dibuat_at = now(), dipakai_at = null;
  return k;
end
$function$;

-- Status kunci untuk Owner (tanpa membuka kuncinya).
create or replace function public.sinkron_status()
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.staf_owner(me) then raise exception 'Hanya untuk Owner'; end if;
  return (select json_build_object('ada', true, 'dibuat_at', dibuat_at, 'dipakai_at', dipakai_at) from public.sinkron_kunci where id = 1);
end
$function$;

-- Dipanggil Apps Script. p_bulan: tanggal mana saja di bulan yang diminta (bawaan bulan ini, WIB).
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
      cross join generate_series(awal, least(akhir, hari_ini), interval '1 day') as h(d)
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

revoke all on function public.sinkron_kunci_buat(), public.sinkron_status(), public.logbook_ekspor(text, date) from public;
grant execute on function public.sinkron_kunci_buat(), public.sinkron_status() to authenticated;
grant execute on function public.logbook_ekspor(text, date) to anon, authenticated;
