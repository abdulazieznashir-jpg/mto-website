-- Jejak lebih tepat ke berkas ekspor chat: nomor baris, pengirim, dan jam sampai detik.
-- Isi datanya dilakukan lewat SQL terpisah (data pribadi, tidak disimpan di repo).
alter table public.owner_du_bukti add column if not exists baris_chat integer, add column if not exists pengirim text, add column if not exists waktu_chat text;

create or replace function public.owner_du_ragu_butir(p_mulai date, p_akhir date)
returns json language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.admin_ringkasan_lengkap();
  return (select coalesce(json_agg(json_build_object(
      'tanggal', b.tanggal, 'jam', b.jam, 'nama', b.nama, 'paket', b.paket, 'durasi', b.durasi,
      'nominal', b.nominal, 'perkiraan', b.perkiraan, 'kepastian', b.kepastian, 'alasan', b.alasan,
      'caption', b.caption, 'foto', case when b.bukti like '0%' then b.bukti end, 'no_chat', b.no_chat,
      'baris_chat', b.baris_chat, 'pengirim', b.pengirim, 'waktu_chat', b.waktu_chat) order by b.tanggal, b.jam, b.id), '[]'::json)
    from public.owner_du_bukti b
    where b.kepastian in ('perkiraan', 'perlu_cek') and b.tanggal between p_mulai and p_akhir);
end; $$;
grant execute on function public.owner_du_ragu_butir(date, date) to authenticated;
