-- Proses seleksi pengajar menurut SOP Koordinator Pengajar, dan stok guru yang belum punya murid.
-- Hanya menambah: tabel dan fungsi baru. Status publik di lamaran_kerja tetap dipakai halaman Lowongan.

create table if not exists public.hrd_proses (
  lamaran_id bigint primary key references public.lamaran_kerja(id) on delete cascade,
  tahap text not null default 'seleksi' check (tahap in
    ('seleksi', 'sop', 'kontrak', 'tes_tulis', 'tes_lisan', 'trial', 'evaluasi', 'lulus', 'guru', 'tidak_lolos', 'mundur')),
  tahap_sejak timestamptz not null default now(),
  pj text,
  catatan text,
  alasan text,
  nilai jsonb not null default '{}'::jsonb,
  diubah_at timestamptz not null default now(),
  diubah_oleh text
);
alter table public.hrd_proses enable row level security;
revoke all on public.hrd_proses from anon, authenticated;

create table if not exists public.hrd_target (
  satu boolean primary key default true check (satu),
  nganggur integer not null default 15 check (nganggur between 0 and 500)
);
alter table public.hrd_target enable row level security;
revoke all on public.hrd_target from anon, authenticated;
insert into public.hrd_target (satu) values (true) on conflict do nothing;

create or replace function public.hrd_proses_daftar()
returns setof public.hrd_proses language plpgsql stable security definer set search_path = public as $$
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  return query select * from public.hrd_proses;
end $$;

-- p_tahap null = tahap tidak diubah (hanya catatan, nilai, atau penanggung jawab).
create or replace function public.hrd_proses_simpan(
  p_id bigint, p_tahap text default null, p_catatan text default null,
  p_alasan text default null, p_nilai jsonb default null, p_pj text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  l public.lamaran_kerja;
  lama public.hrd_proses;
  baru public.hrd_proses;
  t text;
  st text;
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  select * into l from public.lamaran_kerja where id = p_id for update;
  if not found then raise exception 'Lamaran tidak ditemukan'; end if;
  if l.jenis not in ('pengajar_1', 'pengajar_2') then raise exception 'Tahap seleksi ini khusus pengajar'; end if;
  if p_nilai is not null and (jsonb_typeof(p_nilai) <> 'object' or length(p_nilai::text) > 2000) then raise exception 'Nilai tidak valid'; end if;
  if length(coalesce(p_catatan, '')) > 2000 or length(coalesce(p_alasan, '')) > 300 or length(coalesce(p_pj, '')) > 80 then
    raise exception 'Isian terlalu panjang';
  end if;

  select * into lama from public.hrd_proses where lamaran_id = p_id;
  t := coalesce(p_tahap, lama.tahap,
         case l.status when 'interview' then 'tes_lisan' when 'diterima' then 'lulus' when 'tidak_lolos' then 'tidak_lolos' else 'seleksi' end);
  if p_tahap in ('tidak_lolos', 'mundur') and btrim(coalesce(p_alasan, '')) = '' then raise exception 'Alasan wajib diisi'; end if;

  insert into public.hrd_proses as h (lamaran_id, tahap, tahap_sejak, pj, catatan, alasan, nilai, diubah_oleh)
  values (p_id, t,
          case when p_tahap is null then coalesce(l.status_diubah_at, l.dibuat_at) else now() end,
          nullif(btrim(p_pj), ''), nullif(btrim(p_catatan), ''), nullif(btrim(p_alasan), ''), coalesce(p_nilai, '{}'::jsonb), me)
  on conflict (lamaran_id) do update set
    tahap = excluded.tahap,
    tahap_sejak = case when excluded.tahap is distinct from h.tahap then now() else h.tahap_sejak end,
    pj = case when p_pj is null then h.pj else nullif(btrim(p_pj), '') end,
    catatan = case when p_catatan is null then h.catatan else nullif(btrim(p_catatan), '') end,
    alasan = case when p_tahap in ('tidak_lolos', 'mundur') then nullif(btrim(p_alasan), '')
                  when p_tahap is not null then null else h.alasan end,
    nilai = coalesce(p_nilai, h.nilai),
    diubah_at = now(),
    diubah_oleh = me
  returning * into baru;

  -- Status yang dilihat pelamar hanya berubah bila tahapnya diubah.
  st := l.status;
  if p_tahap is not null then
    st := case
      when p_tahap in ('tidak_lolos', 'mundur') then 'tidak_lolos'
      when p_tahap in ('lulus', 'guru') then 'diterima'
      when p_tahap = 'seleksi' then case when l.status in ('diproses', 'dicek', 'tahap2') then l.status else 'diproses' end
      else 'interview' end;
  end if;
  -- status_diubah_at juga diisi saat hanya mencatat, supaya lamaran yang sudah disentuh HRD tidak ditolak otomatis.
  update public.lamaran_kerja set status = st,
    status_diubah_at = case when st is distinct from l.status then now() else coalesce(status_diubah_at, now()) end
  where id = p_id;

  return json_build_object('proses', to_json(baru), 'status', st);
end $$;

-- Guru aktif yang belum punya murid, dan yang masih punya slot malam (mulai 19.00 WIB).
create or replace function public.hrd_stok_guru()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  return (
    with g as (
      select p.nama, p.jenis_kelamin jk,
        not exists (select 1 from public.kelas_murid k where lower(k.pengajar_email) = lower(p.email) and k.status = 'aktif')
          and not exists (select 1 from public.penugasan x where lower(x.pengajar_email) = lower(p.email)) as tanpa_murid,
        exists (select 1 from public.jadwal_kosong j where lower(j.pengajar_email) = lower(p.email)) as isi_jadwal,
        exists (select 1 from public.jadwal_kosong j where lower(j.pengajar_email) = lower(p.email) and j.jam >= '19:00'
                and not exists (select 1 from public.penugasan x where lower(x.pengajar_email) = lower(p.email) and x.hari = j.hari
                                and j.jam >= x.jam and j.jam - x.jam < make_interval(mins => coalesce(x.menit, 30)))) as slot_malam
      from public.pengajar p where p.aktif
    )
    select json_build_object(
      'target', (select nganggur from public.hrd_target where satu),
      'bisa_ubah_target', public.staf_owner(auth.jwt() ->> 'email'),
      'aktif', (select count(*) from g),
      'belum_isi_jadwal', (select count(*) from g where not isi_jadwal),
      'malam_ikhwan', (select count(*) from g where jk = 'L' and slot_malam),
      'malam_akhwat', (select count(*) from g where jk = 'P' and slot_malam),
      'tanpa_murid', coalesce((select json_agg(json_build_object('nama', nama, 'jk', jk, 'slot_malam', slot_malam, 'isi_jadwal', isi_jadwal) order by nama)
                               from g where tanpa_murid), '[]'::json)
    )
  );
end $$;

create or replace function public.hrd_target_set(p_n integer)
returns integer language plpgsql security definer set search_path = public as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  if p_n is null or p_n < 0 or p_n > 500 then raise exception 'Angka target tidak valid'; end if;
  update public.hrd_target set nganggur = p_n where satu;
  return p_n;
end $$;

revoke all on function public.hrd_proses_daftar(), public.hrd_proses_simpan(bigint, text, text, text, jsonb, text), public.hrd_stok_guru(), public.hrd_target_set(integer) from public, anon;
grant execute on function public.hrd_proses_daftar(), public.hrd_proses_simpan(bigint, text, text, text, jsonb, text), public.hrd_stok_guru(), public.hrd_target_set(integer) to authenticated;
