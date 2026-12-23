-- Detail peserta ikut membawa daftar ulang terbaru yang sudah diterima (bila ada),
-- agar layar tidak menawarkan daftar ulang dobel.
do $mig$
declare f regprocedure := 'public.admin_detail_after_sales(bigint)'::regprocedure; asal text; baru text;
begin
  asal := pg_get_functiondef(f);
  if position('du_lanjutan' in asal) > 0 then return; end if;
  baru := replace(asal, $a$'daftar_ulang_dari',p.daftar_ulang_dari$a$, $b$'daftar_ulang_dari',p.daftar_ulang_dari,
    'du_lanjutan',(with recursive c as (
        select u.id,u.periode_label,u.periode_berakhir from public.pendaftaran u where u.daftar_ulang_dari=p.id and u.dihapus_at is null and u.status='diterima'
        union all
        select u.id,u.periode_label,u.periode_berakhir from public.pendaftaran u join c on u.daftar_ulang_dari=c.id where u.dihapus_at is null and u.status='diterima')
      select json_build_object('id',c.id,'periode_label',c.periode_label,'berakhir',c.periode_berakhir) from c order by c.id desc limit 1)$b$);
  if baru = asal then raise exception 'Pola tidak ditemukan'; end if;
  execute baru;
end $mig$;
