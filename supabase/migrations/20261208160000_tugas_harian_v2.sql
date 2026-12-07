-- Tugas harian v2: menyamakan dengan "📅 Log 2026-12" di Logbook Admin MTO v2.
-- Rujukan pola:
--   • Microsoft To Do "My Day": daftar hari ini bersih tiap hari; yang belum selesai muncul lagi sebagai saran esok hari.
--   • Connecteam: checklist berulang per shift/peran (di sini per waktu: Pagi, Siang, Sore, Malam).
--   • Employee self-service: staf hanya melihat dan mengubah datanya sendiri; Owner melihat semua.
-- Isi:
--   1. Tugas rutin Deal Maker dipecah per waktu seperti di logbook (Monitoring WA / Upload transkrip / Follow up × 4).
--   2. Tugas tambahan per hari yang ditulis staf sendiri (baris kosong di logbook), bisa direncanakan sampai 7 hari ke depan.
--   3. Catatan / laporan per tugas (kolom "Catatan / Kendala" di logbook).
-- Tidak ada DROP. Tugas lama 8 dan 9 dinonaktifkan (belum punya riwayat status).

alter table public.tugas_master add column if not exists waktu text;
alter table public.tugas_master drop constraint if exists tugas_master_waktu_check;
alter table public.tugas_master add constraint tugas_master_waktu_check check (waktu in ('Pagi', 'Siang', 'Sore', 'Malam'));

update public.tugas_master set aktif = false where id in (8, 9);

insert into public.tugas_master (id, nama, kategori, siklus, jenis, pic_nama, pic, keterangan, sop, bukti, aktif, sumber, waktu)
select v.id, v.nama, v.kategori, 'harian', 'centang', v.pic_nama, v.pic, v.ket, v.sop, v.bukti, true, 'Logbook Admin MTO v2 (Log 2026-12)', v.waktu
from (values
  (80, 'Monitoring WA – Pagi', 'Monitoring', 'Nuru, Nafa, Dzikry', array['nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Pantau semua pesan masuk di WA, respon & catat leads baru', 'SOP CS Admin', 'Chat masuk terbalas', 'Pagi'),
  (81, 'Upload transkrip chat ke Google Doc – Pagi', 'Monitoring', 'Nuru, Nafa, Dzikry', array['nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Logbook transkrip masing-masing di folder Logbook Transkrip Chat Deal Maker', 'SOP CS Admin; Prompt Bedah', 'Logbook Transkrip: tanggal hari ini ada', 'Pagi'),
  (82, 'Follow up leads – Pagi', 'Follow Up Leads', 'Hadi, Nuru, Nafa, Dzikry', array['mahkota.to15@gmail.com','nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Ikuti tangga H+1, H+3, H+7, H+14 di Leads MTO; update kolom FU & Status Terakhir', 'SOP S&C Bab 4-5', 'FU hari ini tercatat di FU1-FU4 Leads MTO', 'Pagi'),
  (83, 'Monitoring WA – Siang', 'Monitoring', 'Nuru, Nafa, Dzikry', array['nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Pantau semua pesan masuk di WA, respon & catat leads baru', 'SOP CS Admin', 'Chat masuk terbalas', 'Siang'),
  (84, 'Upload transkrip chat ke Google Doc – Siang', 'Monitoring', 'Nuru, Nafa, Dzikry', array['nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Logbook transkrip masing-masing di folder Logbook Transkrip Chat Deal Maker', 'SOP CS Admin; Prompt Bedah', 'Logbook Transkrip: tanggal hari ini ada', 'Siang'),
  (85, 'Follow up leads – Siang', 'Follow Up Leads', 'Hadi, Nuru, Nafa, Dzikry', array['mahkota.to15@gmail.com','nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Ikuti tangga H+1, H+3, H+7, H+14 di Leads MTO; update kolom FU & Status Terakhir', 'SOP S&C Bab 4-5', 'FU hari ini tercatat di FU1-FU4 Leads MTO', 'Siang'),
  (86, 'Monitoring WA – Sore', 'Monitoring', 'Nuru, Nafa, Dzikry', array['nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Pantau semua pesan masuk di WA, respon & catat leads baru', 'SOP CS Admin', 'Chat masuk terbalas', 'Sore'),
  (87, 'Upload transkrip chat ke Google Doc – Sore', 'Monitoring', 'Nuru, Nafa, Dzikry', array['nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Logbook transkrip masing-masing di folder Logbook Transkrip Chat Deal Maker', 'SOP CS Admin; Prompt Bedah', 'Logbook Transkrip: tanggal hari ini ada', 'Sore'),
  (88, 'Follow up leads – Sore', 'Follow Up Leads', 'Hadi, Nuru, Nafa, Dzikry', array['mahkota.to15@gmail.com','nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Ikuti tangga H+1, H+3, H+7, H+14 di Leads MTO; update kolom FU & Status Terakhir', 'SOP S&C Bab 4-5', 'FU hari ini tercatat di FU1-FU4 Leads MTO', 'Sore'),
  (89, 'Monitoring WA – Malam', 'Monitoring', 'Nuru, Nafa, Dzikry', array['nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Pantau semua pesan masuk di WA, respon & catat leads baru', 'SOP CS Admin', 'Chat masuk terbalas', 'Malam'),
  (90, 'Upload transkrip chat ke Google Doc – Malam', 'Monitoring', 'Nuru, Nafa, Dzikry', array['nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Logbook transkrip masing-masing di folder Logbook Transkrip Chat Deal Maker', 'SOP CS Admin; Prompt Bedah', 'Logbook Transkrip: tanggal hari ini ada', 'Malam'),
  (91, 'Follow up leads – Malam', 'Follow Up Leads', 'Hadi, Nuru, Nafa, Dzikry', array['mahkota.to15@gmail.com','nurushofwilcans@gmail.com','nafaaliffauziah@gmail.com','dzikrymaoelana@gmail.com'], 'Ikuti tangga H+1, H+3, H+7, H+14 di Leads MTO; update kolom FU & Status Terakhir', 'SOP S&C Bab 4-5', 'FU hari ini tercatat di FU1-FU4 Leads MTO', 'Malam'),
  (92, 'Monitoring Meta – Pagi', 'Monitoring', 'Hadi', array['mahkota.to15@gmail.com'], 'Pantau iklan & pesan Meta', 'SOP Iklan (draft)', 'Status dan jam tercatat', 'Pagi'),
  (93, 'Monitoring Meta – Siang', 'Monitoring', 'Hadi', array['mahkota.to15@gmail.com'], 'Pantau iklan & pesan Meta', 'SOP Iklan (draft)', 'Status dan jam tercatat', 'Siang'),
  (94, 'Monitoring Meta – Sore', 'Monitoring', 'Hadi', array['mahkota.to15@gmail.com'], 'Pantau iklan & pesan Meta', 'SOP Iklan (draft)', 'Status dan jam tercatat', 'Sore'),
  (95, 'Monitoring Meta – Malam', 'Monitoring', 'Hadi', array['mahkota.to15@gmail.com'], 'Pantau iklan & pesan Meta', 'SOP Iklan (draft)', 'Status dan jam tercatat', 'Malam'),
  (96, 'Membaca SOP & KPI jabatan sendiri', 'Lainnya', 'Hadi', array['mahkota.to15@gmail.com'], 'Baca ulang SOP dan KPI jabatan', 'SOP CS Admin', 'Centang setelah membaca', null)
) as v(id, nama, kategori, pic_nama, pic, ket, sop, bukti, waktu)
on conflict (id) do nothing;

-- Catatan per tugas; status boleh kosong bila hanya catatan yang diisi.
alter table public.tugas_log add column if not exists catatan text;
alter table public.tugas_log alter column status drop not null;

-- Tugas tambahan per hari (ditulis staf sendiri).
create table if not exists public.tugas_tambahan (
  id bigserial primary key,
  email text not null,
  tanggal date not null,
  nama text not null check (length(btrim(nama)) between 1 and 200),
  kategori text,
  prioritas text not null default 'normal' check (prioritas in ('normal', 'urgent')),
  status text check (status in ('Done', 'On Progress', 'Pending', 'Blocked', 'Skip')),
  catatan text,
  mulai_at timestamptz,
  selesai_at timestamptz,
  dibuat_at timestamptz not null default now(),
  diubah_at timestamptz not null default now()
);
create index if not exists tugas_tambahan_email_tgl on public.tugas_tambahan (email, tanggal);
alter table public.tugas_tambahan enable row level security;
revoke all on public.tugas_tambahan from anon, authenticated;

create or replace function public.tambahan_json(t public.tugas_tambahan)
returns json
language sql
stable
set search_path to 'public'
as $function$
  select json_build_object('id', t.id, 'tanggal', t.tanggal, 'nama', t.nama, 'kategori', t.kategori, 'prioritas', t.prioritas,
    'status', t.status, 'catatan', t.catatan, 'mulai_at', t.mulai_at, 'selesai_at', t.selesai_at)
$function$;

create or replace function public.tugas_untuk(p_email text, p_tanggal date)
returns json
language sql
stable
security definer
set search_path to 'public'
as $function$
  select coalesce(json_agg(json_build_object(
      'id', m.id, 'nama', m.nama, 'kategori', m.kategori, 'siklus', m.siklus, 'jenis', m.jenis, 'waktu', m.waktu,
      'keterangan', m.keterangan, 'sop', m.sop, 'bukti', m.bukti, 'pic_nama', m.pic_nama,
      'tenggat', case when m.siklus not in ('harian', 'insidental') then j.kunci end,
      'kelompok', j.kelompok,
      'lewat', (m.siklus not in ('harian', 'insidental') and p_tanggal > j.kunci and coalesce(l.status, '') not in ('Done', 'Skip')),
      'status', l.status, 'mulai_at', l.mulai_at, 'selesai_at', l.selesai_at, 'alasan', l.alasan, 'catatan', l.catatan
    ) order by case m.siklus when 'harian' then 1 when 'akhir_periode' then 2 when 'awal_periode' then 3
      when 'pertengahan_periode' then 4 when 'mingguan' then 5 else 6 end,
      case m.waktu when 'Pagi' then 1 when 'Siang' then 2 when 'Sore' then 3 when 'Malam' then 4 else 0 end,
      j.kunci, m.id), '[]'::json)
  from public.tugas_master m
  cross join lateral public.tugas_jatuh(m.siklus, m.tenggat_hari, m.muncul_hari, m.hari_minggu, p_tanggal) j
  left join public.tugas_log l on l.tugas_id = m.id and l.tanggal = j.kunci and l.email = lower(p_email)
  where m.aktif and lower(p_email) = any(m.pic)
$function$;

-- Daftar tugas staf untuk satu tanggal (7 hari ke belakang s.d. 7 hari ke depan). Hanya milik sendiri.
create or replace function public.tugas_saya(p_tanggal date default null)
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  hari_ini date := public.hari_ini_wib();
  d date := coalesce(p_tanggal, public.hari_ini_wib());
begin
  if not exists (select 1 from public.staf where email = me and aktif) then
    raise exception 'Akun ini tidak terdaftar sebagai staf';
  end if;
  if d < hari_ini - 7 or d > hari_ini + 7 then
    raise exception 'Hanya bisa melihat 7 hari ke belakang sampai 7 hari ke depan';
  end if;
  return json_build_object(
    'tanggal', d, 'hari_ini', hari_ini, 'bisa_ubah', d = hari_ini,
    'tugas', public.tugas_untuk(me, d),
    'tambahan', coalesce((select json_agg(public.tambahan_json(t) order by (t.prioritas = 'urgent') desc, t.id)
                          from public.tugas_tambahan t where t.email = me and t.tanggal = d), '[]'::json),
    'tertunda', case when d = hari_ini then coalesce((select json_agg(public.tambahan_json(t) order by t.tanggal, t.id)
                          from public.tugas_tambahan t where t.email = me and t.tanggal between d - 14 and d - 1
                            and coalesce(t.status, '') not in ('Done', 'Skip')), '[]'::json) else '[]'::json end
  );
end
$function$;

create or replace function public.tugas_set_status(p_tugas integer, p_status text, p_alasan text default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  alasan text := nullif(btrim(coalesce(p_alasan, '')), '');
  m public.tugas_master;
  k date;
  r public.tugas_log;
begin
  if not exists (select 1 from public.staf where email = me and aktif) then
    raise exception 'Akun ini tidak terdaftar sebagai staf';
  end if;
  select * into m from public.tugas_master where id = p_tugas and aktif and me = any(pic);
  if not found then
    raise exception 'Tugas ini bukan tugas Anda';
  end if;
  select j.kunci into k from public.tugas_jatuh(m.siklus, m.tenggat_hari, m.muncul_hari, m.hari_minggu, d) j;
  if k is null then
    raise exception 'Tugas ini belum waktunya';
  end if;
  if p_status = 'reset' then
    update public.tugas_log set status = null, mulai_at = null, selesai_at = null, alasan = null, diubah_at = now()
      where tugas_id = p_tugas and tanggal = k and email = me;
    delete from public.tugas_log where tugas_id = p_tugas and tanggal = k and email = me and catatan is null;
    return json_build_object('tugas_id', p_tugas, 'status', null);
  end if;
  if p_status not in ('Done', 'On Progress', 'Pending', 'Blocked', 'Skip') then
    raise exception 'Status tidak dikenal';
  end if;
  if p_status in ('Pending', 'Blocked') and alasan is null then
    raise exception 'Tulis alasannya dulu';
  end if;
  insert into public.tugas_log (tugas_id, tanggal, email, status, mulai_at, selesai_at, alasan)
  values (p_tugas, k, me, p_status,
          case when p_status = 'On Progress' then now() end,
          case when p_status = 'Done' then now() end,
          alasan)
  on conflict (tugas_id, tanggal, email) do update set
    status = excluded.status,
    mulai_at = case when excluded.status = 'On Progress' then coalesce(public.tugas_log.mulai_at, now()) else public.tugas_log.mulai_at end,
    selesai_at = case when excluded.status = 'Done' then now() else null end,
    alasan = excluded.alasan,
    diubah_at = now()
  returning * into r;
  return json_build_object('tugas_id', r.tugas_id, 'status', r.status, 'mulai_at', r.mulai_at, 'selesai_at', r.selesai_at, 'alasan', r.alasan);
end
$function$;

-- Catatan / laporan untuk tugas rutin hari ini (kosong = hapus catatan).
create or replace function public.tugas_catatan(p_tugas integer, p_catatan text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  isi text := nullif(btrim(coalesce(p_catatan, '')), '');
  m public.tugas_master;
  k date;
begin
  if not exists (select 1 from public.staf where email = me and aktif) then raise exception 'Akun ini tidak terdaftar sebagai staf'; end if;
  select * into m from public.tugas_master where id = p_tugas and aktif and me = any(pic);
  if not found then raise exception 'Tugas ini bukan tugas Anda'; end if;
  if length(isi) > 2000 then raise exception 'Catatan maksimal 2000 huruf'; end if;
  select j.kunci into k from public.tugas_jatuh(m.siklus, m.tenggat_hari, m.muncul_hari, m.hari_minggu, d) j;
  if k is null then raise exception 'Tugas ini belum waktunya'; end if;
  insert into public.tugas_log (tugas_id, tanggal, email, status, catatan) values (p_tugas, k, me, null, isi)
  on conflict (tugas_id, tanggal, email) do update set catatan = excluded.catatan, diubah_at = now();
  delete from public.tugas_log where tugas_id = p_tugas and tanggal = k and email = me and status is null and catatan is null;
  return json_build_object('tugas_id', p_tugas, 'catatan', isi);
end
$function$;

-- Tambah tugas sendiri untuk hari ini atau sampai 7 hari ke depan.
create or replace function public.tambahan_buat(p_nama text, p_tanggal date default null, p_prioritas text default 'normal')
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  hari_ini date := public.hari_ini_wib();
  d date := coalesce(p_tanggal, public.hari_ini_wib());
  nm text := btrim(coalesce(p_nama, ''));
  t public.tugas_tambahan;
begin
  if not exists (select 1 from public.staf where email = me and aktif) then raise exception 'Akun ini tidak terdaftar sebagai staf'; end if;
  if nm = '' then raise exception 'Tulis nama tugasnya'; end if;
  if length(nm) > 200 then raise exception 'Nama tugas maksimal 200 huruf'; end if;
  if d < hari_ini or d > hari_ini + 7 then raise exception 'Tugas tambahan hanya untuk hari ini sampai 7 hari ke depan'; end if;
  if (select count(*) from public.tugas_tambahan where email = me and tanggal = d) >= 50 then raise exception 'Maksimal 50 tugas tambahan per hari'; end if;
  insert into public.tugas_tambahan (email, tanggal, nama, prioritas)
  values (me, d, nm, case when p_prioritas = 'urgent' then 'urgent' else 'normal' end)
  returning * into t;
  return public.tambahan_json(t);
end
$function$;

-- Ubah status tugas tambahan milik sendiri (hari ini atau yang tertunda dari hari sebelumnya).
create or replace function public.tambahan_status(p_id bigint, p_status text, p_catatan text default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  isi text := nullif(btrim(coalesce(p_catatan, '')), '');
  t public.tugas_tambahan;
begin
  select * into t from public.tugas_tambahan where id = p_id and email = me;
  if not found then raise exception 'Tugas tidak ditemukan'; end if;
  if t.tanggal > public.hari_ini_wib() then raise exception 'Tugas ini untuk hari mendatang; ubah statusnya pada harinya'; end if;
  if p_status = 'reset' then
    update public.tugas_tambahan set status = null, mulai_at = null, selesai_at = null, diubah_at = now() where id = p_id returning * into t;
    return public.tambahan_json(t);
  end if;
  if p_status not in ('Done', 'On Progress', 'Pending', 'Blocked', 'Skip') then raise exception 'Status tidak dikenal'; end if;
  if p_status in ('Pending', 'Blocked') and isi is null then raise exception 'Tulis alasannya dulu'; end if;
  update public.tugas_tambahan set
    status = p_status,
    mulai_at = case when p_status = 'On Progress' then coalesce(mulai_at, now()) else mulai_at end,
    selesai_at = case when p_status = 'Done' then now() else null end,
    catatan = coalesce(isi, catatan),
    diubah_at = now()
  where id = p_id returning * into t;
  return public.tambahan_json(t);
end
$function$;

create or replace function public.tambahan_catatan(p_id bigint, p_catatan text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  isi text := nullif(btrim(coalesce(p_catatan, '')), '');
  t public.tugas_tambahan;
begin
  if length(isi) > 2000 then raise exception 'Catatan maksimal 2000 huruf'; end if;
  update public.tugas_tambahan set catatan = isi, diubah_at = now() where id = p_id and email = me returning * into t;
  if not found then raise exception 'Tugas tidak ditemukan'; end if;
  return public.tambahan_json(t);
end
$function$;

-- Pindahkan tugas tambahan (yang belum selesai) ke tanggal lain: hari ini s.d. 7 hari ke depan.
create or replace function public.tambahan_pindah(p_id bigint, p_tanggal date)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  hari_ini date := public.hari_ini_wib();
  t public.tugas_tambahan;
begin
  if p_tanggal is null or p_tanggal < hari_ini or p_tanggal > hari_ini + 7 then raise exception 'Pilih tanggal hari ini sampai 7 hari ke depan'; end if;
  update public.tugas_tambahan set tanggal = p_tanggal, diubah_at = now()
    where id = p_id and email = me and coalesce(status, '') <> 'Done' returning * into t;
  if not found then raise exception 'Tugas tidak ditemukan atau sudah selesai'; end if;
  return public.tambahan_json(t);
end
$function$;

create or replace function public.tambahan_hapus(p_id bigint)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  delete from public.tugas_tambahan where id = p_id and email = me;
  if not found then raise exception 'Tugas tidak ditemukan'; end if;
  return json_build_object('id', p_id, 'dihapus', true);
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
      'tugas', public.tugas_untuk(s.email, d),
      'tambahan', coalesce((select json_agg(public.tambahan_json(t) order by (t.prioritas = 'urgent') desc, t.id)
                            from public.tugas_tambahan t where t.email = s.email and t.tanggal = d), '[]'::json)
    ) order by s.urutan)
    from public.staf s where s.aktif), '[]'::json));
end
$function$;

revoke all on function public.tambahan_json(public.tugas_tambahan) from public, anon, authenticated;
revoke all on function public.tugas_catatan(integer, text), public.tambahan_buat(text, date, text), public.tambahan_status(bigint, text, text),
  public.tambahan_catatan(bigint, text), public.tambahan_pindah(bigint, date), public.tambahan_hapus(bigint) from public, anon;
grant execute on function public.tugas_catatan(integer, text), public.tambahan_buat(text, date, text), public.tambahan_status(bigint, text, text),
  public.tambahan_catatan(bigint, text), public.tambahan_pindah(bigint, date), public.tambahan_hapus(bigint) to authenticated;

-- Ekspor ke Google Sheet: ikutkan tugas tambahan dan catatan.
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
      select json_agg(x.baris order by x.tgl, x.urut, x.id) from (
      select l.tanggal tgl, s.urutan urut, m.id::bigint id, json_build_array(
        to_char(l.tanggal, 'YYYY-MM-DD'),
        m.nama,
        m.kategori,
        s.nama,
        l.status,
        concat_ws(' · ', l.alasan, l.catatan),
        coalesce(to_char(l.mulai_at at time zone 'Asia/Jakarta', 'HH24:MI'), ''),
        coalesce(to_char(l.selesai_at at time zone 'Asia/Jakarta', 'HH24:MI'), ''),
        m.siklus
      ) baris
      from public.tugas_log l
      join public.tugas_master m on m.id = l.tugas_id
      join public.staf s on s.email = l.email
      where l.tanggal between awal and akhir and l.status is not null
      union all
      select t.tanggal, s.urutan, 100000 + t.id, json_build_array(
        to_char(t.tanggal, 'YYYY-MM-DD'), t.nama, coalesce(t.kategori, 'Tambahan'), s.nama, coalesce(t.status, ''),
        coalesce(t.catatan, ''),
        coalesce(to_char(t.mulai_at at time zone 'Asia/Jakarta', 'HH24:MI'), ''),
        coalesce(to_char(t.selesai_at at time zone 'Asia/Jakarta', 'HH24:MI'), ''),
        case when t.prioritas = 'urgent' then 'tambahan (urgent)' else 'tambahan' end)
      from public.tugas_tambahan t
      join public.staf s on s.email = t.email
      where t.tanggal between awal and akhir) x), '[]'::json)
  );
end
$function$;

