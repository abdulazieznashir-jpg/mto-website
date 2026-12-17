-- Catatan: sudah diterapkan langsung di database (migrasi dm_omset_tidak_hitung_data_impor_sheet).
-- Murid yang dimasukkan dari sheet guru (P77/P78) bukan closing Deal Maker: tidak dihitung sebagai omzet/lead.
-- dm_daftar_lead memakai helper ini di CTE pend dan di pengecualian CTE sheet (and not public.pend_impor_sheet(p)).
create or replace function public.pend_impor_sheet(p public.pendaftaran) returns boolean
language sql stable security definer set search_path to 'public' as $$
  select p.sumber = 'admin' and p.total is null and p.lunas_at is null
     and exists (select 1 from public.kelas_murid k where k.peserta_email = p.email and k.sumber like 'Sheet P7%')
$$;
revoke all on function public.pend_impor_sheet(public.pendaftaran) from public, anon, authenticated;
grant execute on function public.pend_impor_sheet(public.pendaftaran) to authenticated;
