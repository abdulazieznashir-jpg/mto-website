-- Jumlah peserta Silver/Gold/Platinum untuk periode yang mulai di siklus itu (kartu Performa perusahaan).
do $$
declare d text := pg_get_functiondef('public.owner_periode'::regproc); pola text := '''manual'', (select';
begin
  if position('''paket'',' in d) > 0 then return; end if;
  if position(pola in d) = 0 then raise exception 'Pola tidak ditemukan'; end if;
  execute replace(d, pola, '''paket'', (select json_build_object(
          ''periode'', string_agg(distinct k.periode, '', ''), ''periode_n'', count(distinct k.periode),
          ''silver'', count(distinct (k.periode, k.peserta_email)) filter (where k.kelas = ''silver''),
          ''gold'', count(distinct (k.periode, k.peserta_email)) filter (where k.kelas = ''gold''),
          ''platinum'', count(distinct (k.periode, k.peserta_email)) filter (where k.kelas = ''platinum''))
        from kelas_murid k where k.periode in (select j.periode from jadwal_gelombang j where j.kode = ''gelombang_1'' and j.mulai between p_mulai and p_akhir)),
      ''manual'', (select');
end $$;
