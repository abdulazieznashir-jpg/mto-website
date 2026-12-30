-- Gaji guru (HPP) di Beranda dan Tren mengikuti periode, bukan tanggal transfer:
-- periode masuk siklus (10 s.d. 9) tempat gelombang 1-nya mulai. Contoh: P77 G1 dan G2 ke siklus 10 November.
do $$
declare d text := pg_get_functiondef('public.owner_periode'::regproc); lama text := 'dibayar_tgl between p_akhir + 1 and p_akhir + 10';
begin
  if position(lama in d) = 0 then return; end if;
  if (length(d) - length(replace(d, lama, ''))) / length(lama) <> 2 then raise exception 'Pola tidak cocok'; end if;
  execute replace(d, lama, 'periode in (select j.periode from jadwal_gelombang j where j.kode = ''gelombang_1'' and j.mulai between p_mulai and p_akhir)');
end $$;
