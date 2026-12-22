-- Nomor e-wallet sudah ada, jadi invoice daftar ulang juga boleh memakai e-wallet.
do $mig$
declare r record; def text;
begin
  for r in select oid, proname from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('admin_buat_daftar_ulang','admin_ubah_invoice_daftar_ulang') loop
    def := pg_get_functiondef(r.oid);
    if position('''GoPay''' in def) > 0 then continue; end if;
    def := regexp_replace(def, '''CIMB Niaga'',\s*''BRI''', '''CIMB Niaga'',''BRI'',''GoPay'',''OVO'',''ShopeePay'',''Dana'',''LinkAja''', 'g');
    if position('''GoPay''' in def) = 0 then raise exception 'Gagal menambah e-wallet di %', r.proname; end if;
    execute def;
  end loop;
end
$mig$;
