-- Switch Account ke akun guru: Pembina bisa membuka halaman guru (mis. Ustadz Fauzan)
-- dan melihat data yang sama dengan yang dilihat guru itu. Hanya baca; tombol aksi
-- di halaman tetap memakai akun Pembina sendiri sehingga tidak mengubah data guru.

create or replace function public._email_lihat(p_lihat text)
 returns text language plpgsql stable security definer set search_path to 'public'
as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); t text := lower(btrim(coalesce(p_lihat, '')));
begin
  if t = '' or t = me then return me; end if;
  if not public.staf_owner(me) then raise exception 'Hanya Pembina yang bisa melihat akun guru lain.'; end if;
  if not exists (select 1 from public.pengajar where lower(email) = t) then raise exception 'Akun guru tidak ditemukan.'; end if;
  return t;
end $$;
revoke all on function public._email_lihat(text) from public, anon, authenticated;

-- Tambahkan parameter p_lihat (opsional) ke 4 fungsi halaman guru.
do $$
declare f text; d text;
begin
  foreach f in array array['profil_pengajar_saya','murid_saya','jadwal_saya','permintaan_saya'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = f and pg_get_function_identity_arguments(p.oid) = '';
    if d is null then continue; end if;
    d := replace(d, 'public.' || f || '()', 'public.' || f || '(p_lihat text DEFAULT NULL::text)');
    d := replace(d, 'declare e text := lower(coalesce(auth.jwt() ->> ''email'', ''''));', 'declare e text := public._email_lihat(p_lihat);');
    if position('_email_lihat' in d) = 0 then raise exception 'Pola email tidak ditemukan di %', f; end if;
    execute format('drop function public.%I()', f);
    execute d;
    execute format('revoke all on function public.%I(text) from public, anon', f);
    execute format('grant execute on function public.%I(text) to authenticated, service_role', f);
  end loop;
end $$;
