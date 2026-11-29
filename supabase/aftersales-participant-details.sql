create or replace function public.admin_detail_after_sales(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  hasil json;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka detail peserta';
  end if;
  select json_build_object(
    'id', p.id, 'nama', p.nama, 'email', p.email, 'wa', p.wa,
    'program', p.program, 'kelas', p.kelas, 'durasi', p.durasi,
    'jenis_kelamin', p.jenis_kelamin, 'kota', p.kota,
    'hari_diminta', p.hari_diminta, 'jam_diminta', p.jam_diminta,
    'total', p.total, 'status', p.status, 'sumber', p.sumber,
    'tipe_pendaftar', p.tipe_pendaftar, 'dealmaker_email', p.dealmaker_email,
    'dibuat_at', p.dibuat_at, 'batas_bayar', p.batas_bayar,
    'bukti_at', p.bukti_at, 'diterima_at', p.diterima_at, 'lunas_at', p.lunas_at,
    'masuk_grup_at', p.masuk_grup_at, 'ringkasan', p.ringkasan,
    'pengampu_nama', p.pengampu_nama, 'gelombang', p.gelombang,
    'periode_label', p.periode_label, 'tanggal_halaqah', p.tanggal_halaqah,
    'link_grup', p.link_grup
  ) into hasil
  from public.pendaftaran p
  where p.id = p_id and p.status = 'diterima';
  if hasil is null then raise exception 'Data peserta After Sales tidak ditemukan'; end if;
  return hasil;
end
$function$;
revoke execute on function public.admin_detail_after_sales(bigint) from public, anon;
grant execute on function public.admin_detail_after_sales(bigint) to authenticated;
