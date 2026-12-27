-- Mode lihat Pembina: notifikasi milik guru, hanya baca (tidak menandai dibaca). Khusus Pembina.
create or replace function public.notifikasi_guru_lihat(p_lihat text)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare e text;
begin
  if not coalesce(public.staf_owner(auth.jwt() ->> 'email'), false) then raise exception 'Hanya Pembina'; end if;
  e := public._email_lihat(p_lihat);
  return json_build_object(
    'belum_dibaca', (select count(*) from public.notifikasi where lower(email) = e and dibaca_at is null),
    'perlu_verifikasi', false,
    'daftar', coalesce((select json_agg(x) from (
        select id, judul, isi, dibuat_at, dibaca_at from public.notifikasi where lower(email) = e order by dibuat_at desc limit 30) x), '[]'::json));
end $$;
revoke all on function public.notifikasi_guru_lihat(text) from public, anon;
grant execute on function public.notifikasi_guru_lihat(text) to authenticated;
