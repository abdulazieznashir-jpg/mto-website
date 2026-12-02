-- Status lamaran, statistik publik, cek status pribadi, dan akses HRD.
-- Sudah diterapkan ke project bvltmjurkgnzmwtgdaic.
--
-- Publik hanya menerima angka (statistik_lamaran).
-- Pelamar hanya melihat status miliknya sendiri (cek_status_lamaran), dengan nomor WA dan nama.
-- HRD (saat ini Owner) membaca dan mengubah status lewat fungsi yang memeriksa email login.

alter table public.lamaran_kerja drop constraint if exists lamaran_kerja_status_check;
update public.lamaran_kerja set status = 'diproses' where status = 'baru';
alter table public.lamaran_kerja alter column status set default 'diproses';
alter table public.lamaran_kerja add constraint lamaran_kerja_status_check
  check (status in ('diproses', 'dicek', 'tahap2', 'interview', 'diterima', 'tidak_lolos'));
alter table public.lamaran_kerja add column if not exists status_diubah_at timestamptz;

create table if not exists public.cek_status_log (
  id bigserial primary key,
  wa text not null,
  dicatat_at timestamptz not null default now()
);
alter table public.cek_status_log enable row level security;
revoke all on public.cek_status_log from anon, authenticated;

-- Hanya angka. Tidak ada nama atau nomor.
create or replace function public.statistik_lamaran()
returns json language plpgsql security definer set search_path to 'public'
as $$
declare hasil json;
begin
  select json_build_object(
    'total', (select count(*) from public.lamaran_kerja),
    'per_status', coalesce((select json_object_agg(s, c) from (
        select status s, count(*) c from public.lamaran_kerja group by status) q), '{}'::json),
    'per_posisi', json_build_object(
      'pengajar', json_build_object(
        'total', (select count(*) from public.lamaran_kerja where jenis in ('pengajar_1','pengajar_2')),
        'diterima', (select count(*) from public.lamaran_kerja where jenis in ('pengajar_1','pengajar_2') and status = 'diterima')),
      'koordinator', json_build_object(
        'total', (select count(*) from public.lamaran_kerja where jenis = 'koordinator'),
        'diterima', (select count(*) from public.lamaran_kerja where jenis = 'koordinator' and status = 'diterima')),
      'deal_maker', json_build_object(
        'total', (select count(*) from public.lamaran_kerja where jenis = 'deal_maker'),
        'diterima', (select count(*) from public.lamaran_kerja where jenis = 'deal_maker' and status = 'diterima'))
    ),
    'diperbarui', now()
  ) into hasil;
  return hasil;
end $$;
grant execute on function public.statistik_lamaran() to anon, authenticated;

-- Pelamar memeriksa statusnya sendiri. Hanya status yang dikembalikan, tidak ada isian formulir.
-- Batas: 5 percobaan per nomor per jam, supaya tidak bisa ditebak.
create or replace function public.cek_status_lamaran(p_wa text, p_nama text)
returns json language plpgsql security definer set search_path to 'public'
as $$
declare
  w text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
  n text := lower(trim(coalesce(p_nama, '')));
  hasil json;
begin
  if char_length(w) < 9 or char_length(w) > 15 then raise exception 'Nomor WhatsApp belum valid'; end if;
  if char_length(n) < 2 then raise exception 'Nama wajib diisi'; end if;
  if (select count(*) from public.cek_status_log where wa = w and dicatat_at > now() - interval '1 hour') >= 5 then
    raise exception 'Terlalu banyak percobaan. Coba lagi dalam satu jam.';
  end if;
  insert into public.cek_status_log (wa) values (w);
  select coalesce(json_agg(json_build_object(
      'posisi', case jenis when 'koordinator' then 'Koordinator Pengajar'
                           when 'deal_maker' then 'Deal Maker'
                           else 'Pengajar' end,
      'status', status,
      'tanggal', dibuat_at
    ) order by dibuat_at desc), '[]'::json)
  into hasil
  from public.lamaran_kerja
  where wa = w and lower(trim(nama)) = n;
  return hasil;
end $$;
grant execute on function public.cek_status_lamaran(text, text) to anon, authenticated;

-- Akses HRD: saat ini Owner. Untuk menambah HRD, tambahkan emailnya di sini.
create or replace function public.hrd_izin()
returns boolean language sql stable security definer set search_path to 'public'
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in ('abdulaziez.nashir@gmail.com');
$$;

create or replace function public.hrd_daftar_lamaran(p_jenis text default null)
returns setof public.lamaran_kerja language plpgsql security definer set search_path to 'public'
as $$
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  return query select * from public.lamaran_kerja
    where p_jenis is null or jenis = p_jenis
    order by dibuat_at desc;
end $$;
revoke all on function public.hrd_daftar_lamaran(text) from public, anon;
grant execute on function public.hrd_daftar_lamaran(text) to authenticated;

create or replace function public.hrd_ubah_status(p_id bigint, p_status text)
returns json language plpgsql security definer set search_path to 'public'
as $$
declare r public.lamaran_kerja;
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  if p_status not in ('diproses', 'dicek', 'tahap2', 'interview', 'diterima', 'tidak_lolos') then
    raise exception 'Status tidak dikenal';
  end if;
  update public.lamaran_kerja set status = p_status, status_diubah_at = now()
  where id = p_id returning * into r;
  if not found then raise exception 'Lamaran tidak ditemukan'; end if;
  return json_build_object('id', r.id, 'status', r.status);
end $$;
revoke all on function public.hrd_ubah_status(bigint, text) from public, anon;
grant execute on function public.hrd_ubah_status(bigint, text) to authenticated;
