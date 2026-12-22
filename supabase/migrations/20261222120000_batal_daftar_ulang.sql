-- Batalkan pesanan daftar ulang yang belum dibayar (tombol di invoice admin).
create or replace function public.admin_batal_daftar_ulang(p_id bigint) returns json
language plpgsql security definer set search_path to 'public' as $b$
declare me text := lower(coalesce(auth.jwt()->>'email','')); r public.pendaftaran;
begin
  if me not in ('abdulaziez.nashir@gmail.com','muhidris632@gmail.com','mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membatalkan pesanan';
  end if;
  select * into r from public.pendaftaran where id = p_id and daftar_ulang_dari is not null for update;
  if not found then raise exception 'Pesanan daftar ulang tidak ditemukan'; end if;
  if r.status <> 'menunggu_bayar' or r.bukti_at is not null or r.lunas_at is not null then
    raise exception 'Pesanan sudah ada bukti bayar atau sudah diverifikasi, jadi tidak bisa dibatalkan';
  end if;
  delete from public.pendaftaran where id = p_id;
  if r.email is not null then perform public.sinkron_peserta(r.email); end if;
  return json_build_object('berhasil', true, 'id', p_id);
end $b$;
revoke all on function public.admin_batal_daftar_ulang(bigint) from public, anon;
grant execute on function public.admin_batal_daftar_ulang(bigint) to authenticated;
