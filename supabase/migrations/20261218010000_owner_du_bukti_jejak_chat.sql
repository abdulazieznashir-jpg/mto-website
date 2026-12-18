-- Jejak ke chat asli untuk daftar ulang yang belum pasti: jam kirim, teks keterangan admin, nomor berkas foto.
-- Data jam/caption/no_chat diisi dari CSV Data Peserta MTO (hanya baris perkiraan/perlu_cek/sudah_di_leads), tidak disimpan di repo.
alter table public.owner_du_bukti add column if not exists jam text, add column if not exists caption text, add column if not exists no_chat integer;

create or replace function public.owner_du_ragu_butir(p_mulai date, p_akhir date)
returns json language plpgsql security definer set search_path to 'public' as $$
begin
  perform public.admin_ringkasan_lengkap();
  return (select coalesce(json_agg(json_build_object(
      'tanggal', b.tanggal, 'jam', b.jam, 'nama', b.nama, 'paket', b.paket, 'durasi', b.durasi,
      'nominal', b.nominal, 'perkiraan', b.perkiraan, 'kepastian', b.kepastian, 'alasan', b.alasan,
      'caption', b.caption, 'foto', case when b.bukti like '0%' then b.bukti end, 'no_chat', b.no_chat) order by b.tanggal, b.jam, b.id), '[]'::json)
    from public.owner_du_bukti b
    where b.kepastian in ('perkiraan', 'perlu_cek') and b.tanggal between p_mulai and p_akhir);
end; $$;
grant execute on function public.owner_du_ragu_butir(date, date) to authenticated;
