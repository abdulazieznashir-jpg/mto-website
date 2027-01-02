-- Laporan bug #25: data lama tanpa rekening atau berdurasi selain 1/3/36 bulan tidak bisa diedit sama sekali.
-- Rekening boleh tetap kosong bila memang belum pernah terisi, dan durasi lama boleh dipertahankan.
do $m$
declare d text := pg_get_functiondef('public.admin_update_after_sales'::regproc);
  a text := $s$if coalesce(v_bank,'') not in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI','GoPay','OVO','ShopeePay','Dana','LinkAja') then$s$;
  c text := $s$metode_pembayaran='non_tunai', bank_pembayaran=v_bank,$s$;
  b text := $s$if coalesce(nullif(p_data->>'durasi','')::integer,r.durasi) not in (1,3,36) then$s$;
begin
  if strpos(d,a)=0 or strpos(d,b)=0 or strpos(d,c)=0 then raise exception 'isi fungsi sudah berubah'; end if;
  d := replace(d,a,$s$if not (v_bank is null and coalesce(r.bank_pembayaran,'')='') and coalesce(v_bank,'') not in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI','GoPay','OVO','ShopeePay','Dana','LinkAja') then$s$);
  d := replace(d,b,$s$if coalesce(nullif(p_data->>'durasi','')::integer,r.durasi) not in (1,3,36) and coalesce(nullif(p_data->>'durasi','')::integer,r.durasi) is distinct from r.durasi then$s$);
  -- tanpa rekening, cara bayar lama dipertahankan (aturan tabel: non_tunai wajib punya rekening)
  d := replace(d,c,$s$metode_pembayaran=case when v_bank is null then r.metode_pembayaran else 'non_tunai' end, bank_pembayaran=v_bank,$s$);
  execute d;
end $m$;
