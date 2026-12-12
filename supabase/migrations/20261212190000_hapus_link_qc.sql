-- Link pendaftaran Quality Control dihapus; cukup HRD dan Deal Maker.
delete from public.tim_undangan where peran = 'qc';
alter table public.tim_undangan drop constraint if exists tim_undangan_peran_check;
alter table public.tim_undangan add constraint tim_undangan_peran_check check (peran in ('hrd', 'dealmaker'));

create or replace function public.tim_kode_daftar() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  insert into tim_undangan (peran, kode)
  select p, public.tim_kode_baru() from unnest(array['hrd', 'dealmaker']) p
  on conflict (peran) do nothing;
  return (select jsonb_agg(jsonb_build_object('peran', peran, 'kode', kode, 'aktif', aktif, 'dibuat_at', dibuat_at,
            'jumlah', (select count(*) from staf s where s.peran = u.peran and s.aktif))
          order by array_position(array['dealmaker', 'hrd'], peran))
          from tim_undangan u);
end $$;
