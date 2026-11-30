-- Daftar ulang sederhana: lihat order terbuka dan verifikasi pembayaran.
-- dm_verifikasi_bukti menolak email yang sudah punya pendaftaran diterima, padahal peserta daftar ulang
-- selalu punya pendaftaran lama yang diterima. Order daftar ulang diverifikasi lewat fungsi ini.
-- Jalankan sekali di Supabase → SQL Editor. Tidak ada DROP.

create or replace function public.admin_daftar_ulang_terbuka(p_lama bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare r public.pendaftaran;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar ulang';
  end if;
  select * into r from public.pendaftaran u
   where u.daftar_ulang_dari = p_lama
     and (u.status = 'menunggu_verifikasi' or (u.status = 'menunggu_bayar' and u.batas_bayar >= now()))
   order by u.dibuat_at desc, u.id desc limit 1;
  if not found then return null; end if;
  return json_build_object(
    'id', r.id, 'status', r.status, 'token', r.token_pembayaran, 'total', r.total,
    'periode_label', r.periode_label, 'gelombang', r.gelombang, 'tanggal_mulai', r.tanggal_halaqah,
    'tanggal_berakhir', r.periode_berakhir, 'durasi', r.durasi, 'peserta', r.peserta,
    'bank_pembayaran', r.bank_pembayaran, 'bukti_at', r.bukti_at, 'batas_bayar', r.batas_bayar
  );
end;
$$;

create or replace function public.admin_verifikasi_daftar_ulang(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r public.pendaftaran;
  lama public.pendaftaran;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh memverifikasi daftar ulang';
  end if;
  select * into r from public.pendaftaran
   where id = p_id and daftar_ulang_dari is not null
     and status in ('menunggu_bayar', 'menunggu_verifikasi')
   for update;
  if not found then raise exception 'Order daftar ulang tidak ditemukan atau sudah diverifikasi'; end if;
  select * into lama from public.pendaftaran where id = r.daftar_ulang_dari;
  update public.pendaftaran set
    status = 'diterima', diterima_at = now(), lunas_at = now(),
    masuk_grup_at = coalesce(masuk_grup_at, lama.masuk_grup_at, now()),
    link_grup = coalesce(link_grup, lama.link_grup),
    pengampu_nama = coalesce(nullif(trim(pengampu_nama), ''), lama.pengampu_nama)
  where id = p_id;
  return json_build_object('berhasil', true, 'id', p_id, 'periode_label', r.periode_label, 'durasi', r.durasi);
end;
$$;

revoke all on function public.admin_daftar_ulang_terbuka(bigint) from public, anon;
revoke all on function public.admin_verifikasi_daftar_ulang(bigint) from public, anon;
grant execute on function public.admin_daftar_ulang_terbuka(bigint) to authenticated;
grant execute on function public.admin_verifikasi_daftar_ulang(bigint) to authenticated;
