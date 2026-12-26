-- Bimbel 100: bintang dihitung di server dari jumlah benar dan total (sama dengan bintangUntuk di js/bimbel100-kuis.js:
-- >= 90% = 3, >= 60% = 2, selebihnya 1), supaya riwayat tidak bisa diisi nilai bintang palsu dari browser.
-- Parameter p_bintang tetap ada agar kode lama tetap jalan, tetapi nilainya diabaikan.
create or replace function public.bimbel_simpan(p_pelajaran text, p_bagian int, p_jenis text, p_benar int, p_total int, p_bintang int)
returns void language plpgsql security definer set search_path = public as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.bimbel_boleh() then raise exception 'Akun ini belum boleh memakai Bimbel 100'; end if;
  if p_total is null or p_total < 1 or p_benar is null or p_benar < 0 or p_benar > p_total then raise exception 'Nilai tidak valid'; end if;
  insert into public.bimbel_riwayat (email, pelajaran, bagian, jenis, benar, total, bintang)
  values (me, p_pelajaran, p_bagian, coalesce(nullif(p_jenis, ''), 'kuis'), p_benar, p_total,
          case when round(p_benar * 100.0 / p_total) >= 90 then 3 when round(p_benar * 100.0 / p_total) >= 60 then 2 else 1 end);
end $$;
revoke all on function public.bimbel_simpan(text, int, text, int, int, int) from public, anon;
grant execute on function public.bimbel_simpan(text, int, text, int, int, int) to authenticated;
