-- Deal Maker tidak bisa membuka bukti transfer pesertanya sendiri: policy bukti_baca_pic mencari di tabel pendaftaran,
-- tetapi tabel itu tertutup RLS bagi Deal Maker, jadi hasilnya selalu kosong. Pencarian dipindah ke fungsi security definer.
create or replace function public.bukti_milik_pic(p_path text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.dm_izin(lower(coalesce(auth.jwt() ->> 'email', ''))) and exists (
    select 1 from public.pendaftaran p
     where p.bukti_path = p_path
       and lower(p.dealmaker_email) = lower(auth.jwt() ->> 'email'))
$$;
revoke all on function public.bukti_milik_pic(text) from public, anon;
grant execute on function public.bukti_milik_pic(text) to authenticated, service_role;
alter policy bukti_baca_pic on storage.objects
  using (bucket_id = 'bukti-transfer' and public.bukti_milik_pic(name));
