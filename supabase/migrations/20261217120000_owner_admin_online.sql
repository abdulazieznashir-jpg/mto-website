-- Pembina: notifikasi saat admin online (absen masuk) dan panel "Admin online" di Beranda owner.
-- 1) Trigger juga menangkap UPDATE masuk_at (absen_masuk memakai insert ... on conflict do update).
-- 2) RPC owner_admin_online(): status tiap staf aktif hari ini (online / jeda / pulang / belum absen / izin) beserta waktu mulai online.

create or replace function public.trg_notif_owner_absen_masuk()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare nama text; telat text := '';
begin
  if lower(new.email) = 'abdulaziez.nashir@gmail.com' or new.masuk_at is null then return new; end if;
  if TG_OP = 'UPDATE' and old.masuk_at is not null then return new; end if;
  nama := public._nama_pic(new.email);
  if coalesce(new.selisih_masuk_menit, 0) > coalesce(new.toleransi_menit, 0) then telat := ' · terlambat ' || new.selisih_masuk_menit || ' menit'; end if;
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('absen_staf', nama || ' online', 'Absen masuk pukul ' || to_char(new.masuk_at at time zone 'Asia/Jakarta', 'HH24.MI') || ' WIB' || telat,
          new.email || '|' || new.tanggal, 'abdulaziez.nashir@gmail.com', '/admin#dashboard');
  return new;
end $$;
drop trigger if exists notif_owner_absen_masuk on public.absensi_staf;
create trigger notif_owner_absen_masuk after insert or update of masuk_at on public.absensi_staf for each row execute function public.trg_notif_owner_absen_masuk();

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
      'status', case
        when a.masuk_at is not null and a.pulang_at is null and exists (select 1 from public.absensi_jeda j where j.email = s.email and j.selesai_at is null) then 'jeda'
        when a.masuk_at is not null and a.pulang_at is null then 'online'
        when a.pulang_at is not null then 'pulang'
        when a.kode is not null and a.kode <> 'H' then 'izin'
        else 'belum' end
    ) order by (a.masuk_at is null), a.masuk_at, s.urutan)
    from public.staf s
    left join lateral (select x.* from public.absensi_staf x where x.email = s.email and x.tanggal = d) a on true
    where s.aktif and not public.staf_owner(s.email)), '[]'::json));
end $$;
revoke all on function public.owner_admin_online() from public, anon;
grant execute on function public.owner_admin_online() to authenticated;
