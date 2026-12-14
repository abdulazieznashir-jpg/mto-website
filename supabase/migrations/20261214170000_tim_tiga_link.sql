-- Tim: tiga link tetap (guru, HRD, deal maker), tanpa undangan pribadi.
update tim_undangan set aktif = true where peran in ('hrd', 'dealmaker', 'guru');

create or replace function public.tim_anggota()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina'; end if;
  return jsonb_build_object(
    'guru', coalesce((select jsonb_agg(g.nama order by g.nama) from pengajar g where g.aktif
        and exists (select 1 from auth.users a where lower(a.email) = lower(g.email))), '[]'::jsonb),
    'guru_total', (select count(*) from pengajar g where g.aktif),
    'hrd', coalesce((select jsonb_agg(s.nama order by s.nama) from staf s where s.peran = 'hrd' and s.aktif), '[]'::jsonb),
    'dealmaker', coalesce((select jsonb_agg(s.nama order by s.nama) from staf s where s.peran = 'dealmaker' and s.aktif), '[]'::jsonb));
end $$;
grant execute on function public.tim_anggota() to authenticated;
