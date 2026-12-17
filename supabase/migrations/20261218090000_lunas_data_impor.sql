-- Tahap 2, temuan 1: peserta hasil impor sheet (sumber 'admin', tanpa nominal tagihan) tampil "Belum Bayar"
-- dan muncul di daftar "Konfirmasi lunas". Menekan tombol itu mengirim event Purchase palsu ke Meta.
--
-- Data TIDAK diubah: lunas_at yang kosong dipakai pend_impor_sheet() untuk mengenali data impor
-- (dm_daftar_lead, _cek_data_lead). Yang diubah hanya cara admin membacanya:
--  * kolom baru tanpa_tagihan = data impor admin tanpa total dan belum lunas -> dianggap dibayar di luar sistem;
--    hanya untuk data yang diimpor 14-15 Des 2026 (sebelum 16 Des), agar entri manual baru tanpa nominal tetap tampil belum bayar;
--  * pendaftar yang sudah dihapus atau ada di sampah Deal Maker tidak ikut daftar.
-- Tipe hasil berubah (tambah kolom), jadi fungsi di-drop lalu dibuat ulang; hak EXECUTE dipulihkan.

drop function if exists public.admin_daftar_lunas();

create function public.admin_daftar_lunas()
 returns table(id bigint, email text, nama text, kelas text, gelombang text, total bigint,
               batas_bayar timestamp with time zone, bukti_at timestamp with time zone,
               lunas_at timestamp with time zone, tanpa_tagihan boolean)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar lunas';
  end if;
  return query
  select p.id, p.email, p.nama, p.kelas, p.gelombang, p.total, p.batas_bayar, p.bukti_at, p.lunas_at,
         (p.lunas_at is null and p.total is null and p.sumber = 'admin'
          and p.dibuat_at < timestamptz '2026-12-16 00:00+07') as tanpa_tagihan
  from pendaftaran p
  where p.status = 'diterima'
    and p.dihapus_at is null
    and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text)
  order by (p.lunas_at is null and p.total is not null) desc, (p.lunas_at is null), p.nama;
end;
$function$;

revoke all on function public.admin_daftar_lunas() from public, anon;
grant execute on function public.admin_daftar_lunas() to authenticated, service_role;
