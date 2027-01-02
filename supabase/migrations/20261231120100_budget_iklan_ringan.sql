-- owner_budget_iklan memanggil owner_periode (laporan lengkap) sampai 6 kali hanya untuk satu angka omzet.
-- _omset_total memakai rumus omzet yang sama. Hasil diuji identik; cek hak akses di awal fungsi tidak berubah.
do $m$
declare d text; n text;
begin
  select pg_get_functiondef('public.owner_budget_iklan(date)'::regprocedure) into d;
  n := regexp_replace(d, '\(\(public\.owner_periode\((lalu_mulai|mulai), (lalu_akhir|akhir), \1, \2\)->''uang''->''ini''\)->>''omset''\)::bigint', 'public._omset_total(\1, \2)', 'g');
  n := replace(n, '((public.owner_periode(s.m, (s.m + interval ''1 month - 1 day'')::date, s.m, (s.m + interval ''1 month - 1 day'')::date)->''uang''->''ini'')->>''omset'')::bigint', 'public._omset_total(s.m, (s.m + interval ''1 month - 1 day'')::date)');
  if n = d then return; end if;
  if n like '%owner_periode%' then raise exception 'Isi owner_budget_iklan berbeda dari yang diharapkan; batal'; end if;
  execute n;
end $m$;
