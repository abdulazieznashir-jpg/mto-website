-- Arus kas di Beranda Owner: gaji guru yang benar-benar dibayar di dalam rentang.
do $$
declare d text := pg_get_functiondef('public.owner_periode'::regproc);
begin
  if position('''guru_kas''' in d) > 0 then return; end if;
  if position('''guru_sistem_n'',' in d) = 0 then raise exception 'Pola tidak ditemukan'; end if;
  execute replace(d, '''guru_sistem_n'',',
    '''guru_kas'', (select coalesce(sum(jumlah), 0) from mukafaah_bayar where status = ''lunas'' and dibayar_tgl between p_mulai and p_akhir),
      ''guru_sistem_n'',');
end $$;
