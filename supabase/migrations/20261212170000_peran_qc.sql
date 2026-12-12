-- Peran Quality Control: akses sama dengan HRD (panel HRD + halaman Tugas).
create or replace function public.hrd_izin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.hrd_izin_inti()
      or exists (select 1 from public.staf s
                 where s.email = lower(coalesce(auth.jwt() ->> 'email', '')) and s.aktif and s.peran in ('hrd', 'qc'));
$$;

-- staf_tambah: terima peran 'qc' (isi fungsi lain tidak berubah).
do $$
declare src text;
begin
  select pg_get_functiondef('public.staf_tambah(text,text,text,text)'::regprocedure) into src;
  src := replace(src, '''hrd'', ''lainnya'')', '''hrd'', ''qc'', ''lainnya'')');
  execute src;
end $$;
