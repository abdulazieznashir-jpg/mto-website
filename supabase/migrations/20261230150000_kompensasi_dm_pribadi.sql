-- Bonus/fee hanya untuk orangnya sendiri dan Pembina; rekan yang mewakili cukup melihat omset.
create or replace function public.dm_omset_rincian(p_mulai date, p_akhir date, p_email text default null) returns json
language plpgsql stable security definer set search_path to 'public' as $$
declare o jsonb; me text := lower(coalesce(auth.jwt() ->> 'email', '')); t text := lower(coalesce(nullif(p_email, ''), auth.jwt() ->> 'email', ''));
begin
  o := public._dm_omset_inti(p_mulai, p_akhir, p_email)::jsonb;
  if t = me or public.staf_owner(me) then
    o := o || jsonb_build_object('kompensasi', public._dm_kompensasi(o, t, p_mulai, p_akhir));
  end if;
  return o::json;
end $$;
