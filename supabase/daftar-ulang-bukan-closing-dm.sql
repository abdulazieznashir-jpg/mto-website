-- Peserta daftar ulang bukan closing Deal Maker. Sudah dijalankan di database.
--
-- 1. Data: Khalid Aziez Nashir (id 146) terdaftar lewat formulir website dan otomatis tercatat atas nama PIC Zikri.
--    Ditandai peserta berulang dan dilepas dari PIC, sehingga hilang dari daftar, hitungan, dan omset Deal Maker.
--    update public.pendaftaran set tipe_pendaftar = 'repeat', dealmaker_email = null where id = 146;
--
-- 2. Pesanan daftar ulang buatan sistem (admin_buat_daftar_ulang) tidak lagi mewarisi PIC peserta lama:
--    pada insert, kolom dealmaker_email diisi null (sebelumnya lama.dealmaker_email).
--
-- 3. Fungsi untuk menandai peserta daftar ulang di tampilan After Sales.
create or replace function public.admin_peserta_daftar_ulang(p_ids bigint[])
returns table(id bigint, punya_guru boolean)
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka data ini';
  end if;
  return query
  select d.id,
         (exists (select 1 from public.penugasan t where t.peserta_email = d.email)
          or coalesce(trim(d.pengampu_nama), '') <> '')
    from public.pendaftaran d
   where d.id = any(p_ids)
     and (d.tipe_pendaftar in ('repeat', 'PU') or d.daftar_ulang_dari is not null);
end;
$$;
revoke all on function public.admin_peserta_daftar_ulang(bigint[]) from public, anon;
grant execute on function public.admin_peserta_daftar_ulang(bigint[]) to authenticated;
