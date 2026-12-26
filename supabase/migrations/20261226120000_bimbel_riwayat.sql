-- Riwayat belajar Bimbel 100: setiap kuis (nanti juga game) yang selesai dicatat satu baris.
-- Tabel tidak punya policy dan hak langsung dicabut, jadi browser tidak bisa membaca/menulisnya langsung.
-- Semua akses lewat dua fungsi di bawah, yang mengecek akun dari login:
--   * hanya akun Bimbel (sama dengan BIMBEL_EMAIL di js/switch-global.js) dan Owner yang boleh memakai;
--   * akun Bimbel hanya melihat riwayat sendiri; Owner boleh melihat riwayat akun lain.
-- Mengganti/menambah akun Bimbel = ubah daftar di fungsi bimbel_boleh() dan bimbel_riwayat().

create table if not exists public.bimbel_riwayat (
  id bigint generated always as identity primary key,
  email text not null,
  pelajaran text not null,
  bagian smallint not null,
  jenis text not null default 'kuis',
  benar smallint not null,
  total smallint not null,
  bintang smallint not null,
  dibuat timestamptz not null default now(),
  constraint bimbel_riwayat_nilai check (
    pelajaran ~ '^[a-z0-9_-]{1,20}$' and jenis ~ '^[a-z0-9:_-]{1,30}$'
    and bagian between 0 and 99 and total between 1 and 200 and benar between 0 and total and bintang between 0 and 3)
);
create index if not exists bimbel_riwayat_email_waktu on public.bimbel_riwayat (email, dibuat desc);
alter table public.bimbel_riwayat enable row level security;
revoke all on public.bimbel_riwayat from public, anon, authenticated;

-- Akun yang boleh memakai Bimbel 100 (Owner selalu boleh)
create or replace function public.bimbel_boleh()
returns boolean language sql stable set search_path = public as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in ('abdulaziez.nashir@gmail.com', 'azieznashir1@gmail.com') $$;
revoke all on function public.bimbel_boleh() from public, anon, authenticated;

-- Catat satu percobaan. Email diambil dari login, bukan dari kiriman browser.
create or replace function public.bimbel_simpan(p_pelajaran text, p_bagian int, p_jenis text, p_benar int, p_total int, p_bintang int)
returns void language plpgsql security definer set search_path = public as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.bimbel_boleh() then raise exception 'Akun ini belum boleh memakai Bimbel 100'; end if;
  insert into public.bimbel_riwayat (email, pelajaran, bagian, jenis, benar, total, bintang)
  values (me, p_pelajaran, p_bagian, coalesce(nullif(p_jenis, ''), 'kuis'), p_benar, p_total, p_bintang);
end $$;
revoke all on function public.bimbel_simpan(text, int, text, int, int, int) from public, anon;
grant execute on function public.bimbel_simpan(text, int, text, int, int, int) to authenticated;

-- Baca riwayat: milik sendiri, atau (khusus Owner) milik akun lain lewat p_email.
-- Hasil: { email, akun (daftar akun, hanya untuk Owner), baris (500 terbaru) }
create or replace function public.bimbel_riwayat(p_email text default null)
returns json language plpgsql security definer set search_path = public as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); target text; hasil json;
begin
  if not public.bimbel_boleh() then raise exception 'Akun ini belum boleh memakai Bimbel 100'; end if;
  target := lower(coalesce(nullif(trim(p_email), ''), me));
  if target <> me and not public.staf_owner(me) then raise exception 'Hanya Owner yang boleh melihat riwayat akun lain'; end if;
  select json_build_object(
    'email', target,
    'akun', case when public.staf_owner(me) then
      (select coalesce(json_agg(z.e order by z.e), '[]'::json) from (
         select email e from public.bimbel_riwayat
         union select unnest(array['abdulaziez.nashir@gmail.com', 'azieznashir1@gmail.com'])) z)
      else null end,
    'baris', (select coalesce(json_agg(r order by r.dibuat desc, r.id desc), '[]'::json) from (
       select id, pelajaran, bagian, jenis, benar, total, bintang, dibuat
       from public.bimbel_riwayat where email = target order by dibuat desc, id desc limit 500) r)
  ) into hasil;
  return hasil;
end $$;
revoke all on function public.bimbel_riwayat(text) from public, anon;
grant execute on function public.bimbel_riwayat(text) to authenticated;
