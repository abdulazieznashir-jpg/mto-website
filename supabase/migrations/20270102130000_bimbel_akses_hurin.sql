-- Bimbel 100: tambah akses untuk adik pemilik (azieznashir@gmail.com).
-- Daftar yang sama ada di js/switch-global.js (BIMBEL_EMAIL).
create or replace function public.bimbel_boleh()
returns boolean language sql stable set search_path = public as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) in ('abdulaziez.nashir@gmail.com', 'azieznashir1@gmail.com', 'azieznashir@gmail.com') $$;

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
         union select unnest(array['abdulaziez.nashir@gmail.com', 'azieznashir1@gmail.com', 'azieznashir@gmail.com'])) z)
      else null end,
    'baris', (select coalesce(json_agg(r order by r.dibuat desc, r.id desc), '[]'::json) from (
       select id, pelajaran, bagian, jenis, benar, total, bintang, dibuat
       from public.bimbel_riwayat where email = target order by dibuat desc, id desc limit 500) r)
  ) into hasil;
  return hasil;
end $$;
