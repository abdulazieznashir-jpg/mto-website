-- Metode pembayaran e-wallet: GoPay, OVO, ShopeePay, Dana, LinkAja (untuk pencatatan admin / Deal Maker).
-- RPC invoice daftar ulang (admin_buat_daftar_ulang, admin_ubah_invoice_daftar_ulang) sengaja tidak diubah:
-- invoice butuh nomor tujuan, yang untuk e-wallet belum ada.
do $mig$
declare r record; def text;
begin
  for r in select oid, proname from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('dm_tandai_closing_v2','dm_tandai_closing_v3','dm_tandai_closing_v4','admin_update_after_sales','dm_kurang_sheet') loop
    def := pg_get_functiondef(r.oid);
    if position('''GoPay''' in def) > 0 then continue; end if;
    if position('''CIMB Niaga''' in def) = 0 then raise exception 'Daftar bank tidak ditemukan di %', r.proname; end if;
    def := regexp_replace(def, '''CIMB Niaga'',\s*''BRI''', '''CIMB Niaga'',''BRI'',''GoPay'',''OVO'',''ShopeePay'',''Dana'',''LinkAja''', 'g');
    if position('''GoPay''' in def) = 0 then raise exception 'Gagal menambah e-wallet di %', r.proname; end if;
    execute def;
  end loop;
end
$mig$;
alter table public.pendaftaran drop constraint pendaftaran_bank_pembayaran_check;
alter table public.pendaftaran add constraint pendaftaran_bank_pembayaran_check
  check (bank_pembayaran is null or bank_pembayaran in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI','GoPay','OVO','ShopeePay','Dana','LinkAja'));
