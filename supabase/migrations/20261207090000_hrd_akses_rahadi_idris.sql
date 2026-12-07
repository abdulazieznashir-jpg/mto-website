-- Panel HRD: selain Owner, beri akses ke Rahadi (mahkota.to15) dan Idris / After-sales (mahkota.to3).
do $mig$
declare d text;
begin
  select pg_get_functiondef('public.hrd_izin()'::regprocedure) into d;
  if position('mahkota.to15@gmail.com' in d) > 0 then return; end if;
  if position(' in (''' in d) = 0 then raise exception 'pola daftar email tidak ditemukan'; end if;
  d := replace(d, ' in (''', ' in (''mahkota.to15@gmail.com'', ''mahkota.to3@gmail.com'', ''');
  execute d;
end
$mig$;
