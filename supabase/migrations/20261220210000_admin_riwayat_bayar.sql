-- RPC admin_riwayat_bayar(p_id): bukti transfer daftar ulang (owner_du_bukti) yang cocok dengan murid
-- (lewat owner_du_cocok, cocokan nama). Hanya membaca. Dipakai dialog "Detail After Sales" (admin.html).
-- Akses admin dicek lewat admin_riwayat_pendaftaran (raise exception bila bukan admin / id tidak ada),
-- jadi daftar email admin tidak perlu ditulis ulang di sini.
-- total_pasti hanya menjumlah bukti berkepastian 'pasti' DAN skor pencocokan nama >= 2 (skor 1 = nama di bukti satu kata,
-- cocok unik tetapi lemah), supaya bukti yang mungkin salah orang tidak masuk total.
-- Sengaja TIDAK mengembalikan: caption chat, pengirim, nomor WA. Kolom "bukti" hanya nama berkas dari ekspor chat
-- WhatsApp (bukan foto yang tersimpan), jadi dikembalikan sebagai teks.
create or replace function public.admin_riwayat_bayar(p_id bigint)
returns json
language plpgsql
security definer
set search_path to 'public'
as $f$
declare r public.pendaftaran; v json;
begin
  perform public.admin_riwayat_pendaftaran(p_id);
  select * into r from public.pendaftaran where id = p_id;
  if r.id is null then raise exception 'Pendaftaran tidak ditemukan'; end if;
  select json_build_object(
           'jumlah', count(*),
           'total_pasti', coalesce(sum(x.nominal) filter (where x.kepastian = 'pasti' and x.skor >= 2), 0),
           'tidak_dihitung', count(*) filter (where not (x.kepastian = 'pasti' and x.skor >= 2)),
           'item', coalesce(json_agg(json_build_object(
              'id', x.id, 'tanggal', x.tanggal, 'paket', x.paket, 'durasi', x.durasi, 'nominal', x.nominal,
              'kepastian', x.kepastian, 'alasan', x.alasan, 'perkiraan', x.perkiraan,
              'nama_bukti', x.nama, 'berkas', x.bukti, 'no_chat', x.no_chat, 'waktu_chat', x.waktu_chat, 'skor', x.skor
           ) order by x.tanggal desc, x.id desc), '[]'::json))
    into v
    from (select b.id, b.tanggal, b.paket, b.durasi, b.nominal, b.kepastian, b.alasan, b.perkiraan,
                 b.nama, b.bukti, b.no_chat, b.waktu_chat, c.skor
            from public.owner_du_bukti b
            join public.owner_du_cocok c on c.bukti_id = b.id
           where lower(c.peserta_email) = lower(r.email)) x;
  return v;
end
$f$;
revoke all on function public.admin_riwayat_bayar(bigint) from public, anon;
grant execute on function public.admin_riwayat_bayar(bigint) to authenticated;
