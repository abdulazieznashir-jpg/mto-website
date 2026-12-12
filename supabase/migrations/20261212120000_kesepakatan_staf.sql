-- Kesepakatan staf: empat dokumen terpisah per staf.
--   kerja    : Surat Kesepakatan Kerja (data KTP, foto tanda tangan, jam paten, hari libur, aturan izin)
--   mukafaah : Kesepakatan Mukafa'ah (gaji; trial atau tetap)
--   bonus    : Kesepakatan Bonus (fee closing)
--   kontrak  : Perjanjian Kerja Sama (kontrak) untuk karyawan tetap
-- Alur: Owner menawarkan (ditawarkan) -> staf mengisi/menyetujui (diisi) -> Owner menyetujui (berlaku).
-- Owner bisa minta revisi (kembali ke ditawarkan) atau membatalkan. Staf bisa menolak tawaran.
-- Jam paten dari Surat Kesepakatan Kerja yang berlaku disalin ke staf.jam_paten dan dipakai absen per sesi.

create table if not exists public.kesepakatan (
  id bigserial primary key,
  email text not null,
  jenis text not null check (jenis in ('kerja', 'mukafaah', 'bonus', 'kontrak')),
  status text not null default 'ditawarkan' check (status in ('ditawarkan', 'diisi', 'berlaku', 'ditolak', 'dibatalkan')),
  syarat jsonb not null default '{}'::jsonb,
  isian jsonb not null default '{}'::jsonb,
  ttd_path text,
  catatan_owner text,
  alasan_tolak text,
  dibuat_at timestamptz not null default now(),
  diubah_at timestamptz not null default now(),
  staf_setuju_at timestamptz,
  owner_setuju_at timestamptz
);
create index if not exists kesepakatan_email_idx on public.kesepakatan (email, jenis);
alter table public.kesepakatan enable row level security;
revoke all on public.kesepakatan from anon, authenticated;

alter table public.staf add column if not exists jam_paten jsonb not null default '{}'::jsonb;

-- Penyimpanan foto tanda tangan: privat, folder per email staf.
insert into storage.buckets (id, name, public) values ('kesepakatan', 'kesepakatan', false)
on conflict (id) do nothing;
drop policy if exists kesepakatan_unggah_sendiri on storage.objects;
create policy kesepakatan_unggah_sendiri on storage.objects for insert to authenticated
  with check (bucket_id = 'kesepakatan' and (storage.foldername(name))[1] = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists kesepakatan_baca on storage.objects;
create policy kesepakatan_baca on storage.objects for select to authenticated
  using (bucket_id = 'kesepakatan' and (
    (storage.foldername(name))[1] = lower(coalesce(auth.jwt() ->> 'email', ''))
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'abdulaziez.nashir@gmail.com'));

create or replace function public.ks_owner() returns boolean language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'abdulaziez.nashir@gmail.com'
$$;

create or replace function public.ks_json(k public.kesepakatan) returns json language sql stable as $$
  select json_build_object('id', k.id, 'email', k.email, 'jenis', k.jenis, 'status', k.status, 'syarat', k.syarat,
    'isian', k.isian, 'ttd_path', k.ttd_path, 'catatan_owner', k.catatan_owner, 'alasan_tolak', k.alasan_tolak,
    'dibuat_at', k.dibuat_at, 'diubah_at', k.diubah_at, 'staf_setuju_at', k.staf_setuju_at, 'owner_setuju_at', k.owner_setuju_at)
$$;

create or replace function public.ks_sesi_json() returns json language sql stable security definer set search_path to 'public' as $$
  select coalesce(json_agg(json_build_object('no', no, 'nama', nama, 'mulai', to_char(mulai, 'HH24:MI'), 'selesai', to_char(selesai, 'HH24:MI')) order by no), '[]'::json)
  from public.sesi_kerja where aktif
$$;

-- ---------- Owner ----------
create or replace function public.ks_owner_daftar() returns json language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.ks_owner() then raise exception 'Hanya Owner'; end if;
  return json_build_object(
    'sesi', public.ks_sesi_json(),
    'staf', coalesce((select json_agg(json_build_object(
      'email', s.email, 'nama', s.nama, 'peran', s.peran, 'jam_paten', s.jam_paten, 'libur_rutin', s.libur_rutin,
      'dokumen', coalesce((select json_agg(public.ks_json(k) order by k.dibuat_at desc) from public.kesepakatan k
                           where k.email = s.email and k.status <> 'dibatalkan'), '[]'::json)
    ) order by s.urutan, s.nama) from public.staf s where s.aktif), '[]'::json));
end $$;

create or replace function public.ks_owner_tawarkan(p_email text, p_jenis text, p_syarat jsonb) returns json
language plpgsql security definer set search_path to 'public' as $$
declare v_id bigint;
begin
  if not public.ks_owner() then raise exception 'Hanya Owner'; end if;
  if not exists (select 1 from public.staf where email = lower(p_email) and aktif) then raise exception 'Staf tidak ditemukan'; end if;
  if p_jenis not in ('kerja', 'mukafaah', 'bonus', 'kontrak') then raise exception 'Jenis kesepakatan tidak dikenal'; end if;
  -- Tawaran lama yang belum berlaku diganti tawaran baru.
  update public.kesepakatan set status = 'dibatalkan', diubah_at = now()
    where email = lower(p_email) and jenis = p_jenis and status in ('ditawarkan', 'diisi', 'ditolak');
  insert into public.kesepakatan (email, jenis, syarat) values (lower(p_email), p_jenis, coalesce(p_syarat, '{}'::jsonb))
    returning id into v_id;
  return public.ks_owner_daftar();
end $$;

create or replace function public.ks_owner_putus(p_id bigint, p_setuju boolean, p_catatan text default null) returns json
language plpgsql security definer set search_path to 'public' as $$
declare k public.kesepakatan;
begin
  if not public.ks_owner() then raise exception 'Hanya Owner'; end if;
  select * into k from public.kesepakatan where id = p_id;
  if not found then raise exception 'Kesepakatan tidak ditemukan'; end if;
  if k.status <> 'diisi' then raise exception 'Kesepakatan ini belum diisi atau disetujui staf'; end if;
  if p_setuju then
    -- Dokumen sejenis yang lama (berlaku) diganti yang baru.
    update public.kesepakatan set status = 'dibatalkan', diubah_at = now()
      where email = k.email and jenis = k.jenis and status = 'berlaku' and id <> k.id;
    update public.kesepakatan set status = 'berlaku', owner_setuju_at = now(), diubah_at = now(),
      catatan_owner = nullif(trim(coalesce(p_catatan, '')), '') where id = p_id;
    if k.jenis = 'kerja' then
      update public.staf set jam_paten = coalesce(k.isian -> 'jam_paten', '{}'::jsonb),
        libur_rutin = coalesce((select array_agg(x::smallint) from jsonb_array_elements_text(coalesce(k.isian -> 'libur', '[]'::jsonb)) x), '{}')
      where email = k.email;
    end if;
  else
    if nullif(trim(coalesce(p_catatan, '')), '') is null then raise exception 'Tulis catatan revisi untuk staf'; end if;
    update public.kesepakatan set status = 'ditawarkan', catatan_owner = trim(p_catatan), staf_setuju_at = null, diubah_at = now()
      where id = p_id;
  end if;
  return public.ks_owner_daftar();
end $$;

create or replace function public.ks_owner_batal(p_id bigint) returns json
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.ks_owner() then raise exception 'Hanya Owner'; end if;
  update public.kesepakatan set status = 'dibatalkan', diubah_at = now() where id = p_id;
  return public.ks_owner_daftar();
end $$;

-- ---------- Staf ----------
create or replace function public.ks_saya() returns json language plpgsql stable security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); s public.staf;
begin
  select * into s from public.staf where email = me and aktif;
  if not found then return null; end if;
  return json_build_object(
    'staf', json_build_object('email', s.email, 'nama', s.nama, 'peran', s.peran),
    'sesi', public.ks_sesi_json(),
    'ttd_path', (select k.ttd_path from public.kesepakatan k where k.email = me and k.ttd_path is not null
                 and k.status in ('diisi', 'berlaku') order by k.diubah_at desc limit 1),
    'dokumen', coalesce((select json_agg(public.ks_json(k) order by
                   case k.jenis when 'kerja' then 1 when 'kontrak' then 2 when 'mukafaah' then 3 else 4 end)
                 from public.kesepakatan k where k.email = me and k.status <> 'dibatalkan'), '[]'::json));
end $$;

create or replace function public.ks_isi(p_id bigint, p_isian jsonb, p_ttd_path text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  k public.kesepakatan;
  nik text;
  jp jsonb;
begin
  select * into k from public.kesepakatan where id = p_id and email = me;
  if not found then raise exception 'Kesepakatan tidak ditemukan'; end if;
  if k.status not in ('ditawarkan', 'diisi') then raise exception 'Kesepakatan ini tidak bisa diubah lagi'; end if;
  if coalesce(p_ttd_path, '') = '' or split_part(p_ttd_path, '/', 1) <> me then
    raise exception 'Foto tanda tangan wajib diunggah';
  end if;
  if coalesce((p_isian ->> 'setuju')::boolean, false) is not true then
    raise exception 'Centang pernyataan setuju terlebih dahulu';
  end if;
  if k.jenis = 'kerja' then
    nik := regexp_replace(coalesce(p_isian ->> 'nik', ''), '\D', '', 'g');
    if length(trim(coalesce(p_isian ->> 'nama_ktp', ''))) < 3 then raise exception 'Nama sesuai KTP wajib diisi'; end if;
    if length(nik) <> 16 then raise exception 'Nomor KTP (NIK) harus 16 angka'; end if;
    if length(trim(coalesce(p_isian ->> 'alamat', ''))) < 10 then raise exception 'Alamat sesuai KTP wajib diisi'; end if;
    if length(regexp_replace(coalesce(p_isian ->> 'wa', ''), '\D', '', 'g')) < 9 then raise exception 'Nomor WhatsApp wajib diisi'; end if;
    jp := coalesce(p_isian -> 'jam_paten', '{}'::jsonb);
    if jsonb_typeof(jp) <> 'object' or not exists (select 1 from jsonb_each(jp) e where jsonb_array_length(e.value) > 0) then
      raise exception 'Pilih jam paten minimal satu sesi';
    end if;
    p_isian := p_isian || jsonb_build_object('nik', nik);
  end if;
  update public.kesepakatan set isian = p_isian, ttd_path = p_ttd_path, status = 'diisi',
    staf_setuju_at = now(), diubah_at = now() where id = p_id;
  return public.ks_saya();
end $$;

create or replace function public.ks_tolak(p_id bigint, p_alasan text) returns json
language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if nullif(trim(coalesce(p_alasan, '')), '') is null then raise exception 'Tulis alasan menolak'; end if;
  update public.kesepakatan set status = 'ditolak', alasan_tolak = trim(p_alasan), diubah_at = now()
    where id = p_id and email = me and status in ('ditawarkan', 'diisi');
  if not found then raise exception 'Kesepakatan tidak ditemukan atau sudah berlaku'; end if;
  return public.ks_saya();
end $$;

revoke all on function public.ks_owner_daftar(), public.ks_owner_tawarkan(text, text, jsonb), public.ks_owner_putus(bigint, boolean, text),
  public.ks_owner_batal(bigint), public.ks_saya(), public.ks_isi(bigint, jsonb, text), public.ks_tolak(bigint, text) from public, anon;
grant execute on function public.ks_owner_daftar(), public.ks_owner_tawarkan(text, text, jsonb), public.ks_owner_putus(bigint, boolean, text),
  public.ks_owner_batal(bigint), public.ks_saya(), public.ks_isi(bigint, jsonb, text), public.ks_tolak(bigint, text) to authenticated;

-- ---------- Jam paten di absen per sesi ----------
create or replace function public.sesi_json(p_email text, d date)
returns json language sql stable security definer set search_path to 'public' as $$
  with s as (select coalesce(jam_paten, '{}'::jsonb) jp from public.staf where email = p_email),
  hari as (select coalesce((select jp -> extract(isodow from d)::int::text from s), '[]'::jsonb) paten,
                  coalesce((select jp <> '{}'::jsonb from s), false) punya)
  select json_build_object(
    'tanggal', d,
    'sekarang', now(),
    'punya_paten', (select punya from hari),
    'total_menit', coalesce((select round(sum(extract(epoch from (coalesce(a.keluar_at, now()) - a.masuk_at))) / 60)::int
                             from public.absensi_sesi a where a.email = p_email and a.tanggal = d), 0),
    'sesi', coalesce((
      select json_agg(json_build_object(
        'no', k.no, 'nama', k.nama,
        'mulai', to_char(k.mulai, 'HH24:MI'), 'selesai', to_char(k.selesai, 'HH24:MI'),
        'paten', (select paten from hari) @> to_jsonb(k.no),
        'masuk_at', a.masuk_at, 'keluar_at', a.keluar_at, 'keluar_otomatis', coalesce(a.keluar_otomatis, false),
        'selisih_masuk_menit', a.selisih_masuk_menit
      ) order by k.no)
      from public.sesi_kerja k
      left join public.absensi_sesi a on a.sesi_no = k.no and a.email = p_email and a.tanggal = d
      where k.aktif
    ), '[]'::json)
  )
$$;
