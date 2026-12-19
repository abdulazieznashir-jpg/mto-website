-- Status "online" staf hanya berlaku selama halaman terbuka dan ada internet.
-- Halaman staf mengirim "denyut" tiap 60 detik. Tanpa denyut > 150 detik (halaman ditutup / internet putus)
-- status menjadi "offline", walau tombol Selesai kerja belum ditekan. Tombol Selesai kerja tetap ada.
create table if not exists public.staf_denyut (
  email text primary key,
  terakhir_at timestamptz not null default now(),
  sesi_mulai timestamptz not null default now()
);
alter table public.staf_denyut enable row level security;
revoke all on public.staf_denyut from anon, authenticated;

create or replace function public.staf_denyut()
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if me = '' or public.staf_owner(me) or not exists (select 1 from public.staf s where s.email = me and s.aktif) then return false; end if;
  insert into public.staf_denyut (email, terakhir_at, sesi_mulai) values (me, now(), now())
  on conflict (email) do update set
    sesi_mulai = case when public.staf_denyut.terakhir_at > now() - interval '150 seconds' then public.staf_denyut.sesi_mulai else now() end,
    terakhir_at = now();
  return true;
end $$;

-- Dipanggil saat halaman ditutup: langsung offline tanpa menunggu batas waktu.
create or replace function public.staf_keluar()
returns void language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  update public.staf_denyut set terakhir_at = 'epoch'::timestamptz where email = me;
end $$;
revoke all on function public.staf_denyut(), public.staf_keluar() from public, anon;
grant execute on function public.staf_denyut(), public.staf_keluar() to authenticated;

create or replace function public.owner_admin_online()
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); d date := public.hari_ini_wib();
begin
  if not public.staf_owner(me) then raise exception 'Hanya untuk Owner'; end if;
  return json_build_object('tanggal', d, 'sekarang', now(), 'staf', coalesce((
    select json_agg(json_build_object(
      'email', s.email, 'nama', s.nama, 'peran', s.peran, 'kode', a.kode,
      'masuk_at', a.masuk_at, 'pulang_at', a.pulang_at, 'selisih_masuk_menit', a.selisih_masuk_menit,
      'jeda_sejak', (select j.mulai_at from public.absensi_jeda j where j.email = s.email and j.selesai_at is null order by j.mulai_at desc limit 1),
      'terakhir_at', dn.terakhir_at, 'sesi_mulai', dn.sesi_mulai,
      'status', case
        when a.masuk_at is not null and a.pulang_at is null and not coalesce(dn.terakhir_at > now() - interval '150 seconds', false) then 'offline'
        when a.masuk_at is not null and a.pulang_at is null and exists (select 1 from public.absensi_jeda j where j.email = s.email and j.selesai_at is null) then 'jeda'
        when a.masuk_at is not null and a.pulang_at is null then 'online'
        when a.pulang_at is not null then 'pulang'
        when a.kode is not null and a.kode <> 'H' then 'izin'
        else 'belum' end
    ) order by (a.masuk_at is null), a.masuk_at, s.urutan)
    from public.staf s
    left join lateral (select x.* from public.absensi_staf x where x.email = s.email and x.tanggal = d) a on true
    left join public.staf_denyut dn on dn.email = s.email
    where s.aktif and not public.staf_owner(s.email)), '[]'::json));
end $$;
revoke all on function public.owner_admin_online() from public, anon;
grant execute on function public.owner_admin_online() to authenticated;
