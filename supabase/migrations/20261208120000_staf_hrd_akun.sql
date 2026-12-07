-- Peran HRD untuk staf + akun dibuat langsung oleh Owner (email dan password).
-- 1. Peran 'hrd' boleh dipakai di tabel staf dan staf_tambah.
-- 2. hrd_izin(): selain daftar lama, staf aktif berperan HRD juga boleh membuka panel HRD.
-- 3. staf_boleh_buat_akun(): dipanggil edge function staf-akun dengan JWT Owner sebelum membuat akun login.
-- Fungsi yang sudah ada diubah lewat replace teks definisinya, supaya perubahan sesi lain tidak tertimpa.

alter table public.staf drop constraint if exists staf_peran_check;
alter table public.staf add constraint staf_peran_check
  check (peran in ('aftersales', 'dealmaker', 'koordinator', 'medsos', 'hrd', 'lainnya'));

do $$
declare d text := pg_get_functiondef('public.staf_tambah(text, text, text, text)'::regprocedure);
begin
  if position('''hrd''' in d) = 0 then
    d := replace(d, '''medsos'', ''lainnya'')', '''medsos'', ''hrd'', ''lainnya'')');
    if position('''hrd''' in d) = 0 then raise exception 'Daftar peran di staf_tambah tidak ditemukan'; end if;
    execute d;
  end if;
end $$;

-- Daftar email lama dipertahankan apa adanya di hrd_izin_inti.
do $$
begin
  if not exists (select 1 from pg_proc where proname = 'hrd_izin_inti' and pronamespace = 'public'::regnamespace) then
    alter function public.hrd_izin() rename to hrd_izin_inti;
  end if;
end $$;

create or replace function public.hrd_izin()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select public.hrd_izin_inti()
      or exists (select 1 from public.staf s
                 where s.email = lower(coalesce(auth.jwt() ->> 'email', '')) and s.aktif and s.peran = 'hrd');
$function$;
revoke all on function public.hrd_izin_inti() from public, anon;
revoke all on function public.hrd_izin() from public, anon;
grant execute on function public.hrd_izin_inti(), public.hrd_izin() to authenticated;

create or replace function public.staf_boleh_buat_akun(p_email text)
returns boolean
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.staf_owner(me) then raise exception 'Membuat akun hanya untuk Owner'; end if;
  if not exists (select 1 from public.staf where email = lower(btrim(coalesce(p_email, ''))) and aktif) then
    raise exception 'Simpan dulu sebagai staf aktif sebelum membuat akunnya';
  end if;
  return true;
end
$function$;
revoke all on function public.staf_boleh_buat_akun(text) from public, anon;
grant execute on function public.staf_boleh_buat_akun(text) to authenticated;
