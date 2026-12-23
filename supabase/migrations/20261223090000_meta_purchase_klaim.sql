-- Sinyal Purchase ke Meta untuk closing Deal Maker dan verifikasi daftar ulang.
-- Sebelumnya Purchase hanya terkirim dari "Konfirmasi lunas" dan Midtrans. Dua jalur lain
-- (dm_tandai_closing_v4 dan admin_verifikasi_daftar_ulang) mencatat lunas_at tanpa sinyal ke Meta.
-- Fungsi ini TIDAK mengubah kedua jalur itu. Ia hanya "mengklaim" pengiriman sekali saja per pendaftaran
-- (kolom meta_purchase_at yang sudah ada), dan dipanggil edge function meta-purchase.
-- Otorisasi di database: admin, atau Deal Maker pemilik lead (dealmaker_email = dirinya).

create or replace function public.meta_purchase_klaim(p_id bigint)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r record;
begin
  if auth.uid() is null then raise exception 'Perlu login'; end if;
  if me not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    if not public.dm_izin(me) then raise exception 'Tidak berhak mengirim sinyal Purchase'; end if;
    if not exists (select 1 from public.pendaftaran where id = p_id and lower(coalesce(dealmaker_email, '')) = me) then
      raise exception 'Pendaftar ini bukan tanggung jawab Anda';
    end if;
  end if;
  update public.pendaftaran set meta_purchase_at = now()
   where id = p_id and status = 'diterima' and lunas_at is not null
     and coalesce(total, 0) > 0 and meta_purchase_at is null and dihapus_at is null
   returning id, email, wa, total, kelas, program, lunas_at, meta_fbp, meta_fbc, meta_ua into r;
  if not found then return null; end if;
  return to_json(r);
end
$function$;
revoke all on function public.meta_purchase_klaim(bigint) from public, anon;
grant execute on function public.meta_purchase_klaim(bigint) to authenticated;

-- Daftar pendaftaran lunas yang belum pernah dikirim Purchase-nya (hanya admin). Dipakai untuk kirim susulan.
-- Batas 7 hari: Meta menolak event web yang lebih tua (belum diuji langsung di akun ini).
-- Baris hasil rekonstruksi data (ringkasan 'SYNC22:%') dikecualikan karena bukan transaksi hidup.
create or replace function public.meta_purchase_tertunda(p_hari integer default 7)
returns table(id bigint, nama text, kelas text, total bigint, lunas_at timestamptz, daftar_ulang boolean)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin';
  end if;
  return query
    select p.id, p.nama::text, p.kelas::text, p.total::bigint, p.lunas_at, (p.daftar_ulang_dari is not null)
      from public.pendaftaran p
     where p.status = 'diterima' and p.lunas_at is not null and p.meta_purchase_at is null and p.dihapus_at is null
       and coalesce(p.total, 0) > 0 and p.lunas_at > now() - make_interval(days => least(greatest(coalesce(p_hari, 7), 1), 7))
       and coalesce(p.ringkasan, '') not like 'SYNC22:%'
     order by p.lunas_at;
end
$function$;
revoke all on function public.meta_purchase_tertunda(integer) from public, anon;
grant execute on function public.meta_purchase_tertunda(integer) to authenticated;
