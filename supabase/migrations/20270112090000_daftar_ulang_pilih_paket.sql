-- Laporan bug #20: daftar ulang boleh naik, tetap, atau turun paket. Harga dihitung server dari paket yang dipilih.
do $m$
declare d text; a text;
begin
  d := pg_get_functiondef('public.admin_buat_daftar_ulang'::regproc);
  a := $s$v_kelas := lower(trim(coalesce(lama.kelas,'')));$s$;
  if strpos(d,a)=0 or strpos(d,$s$'total',v_existing.total,$s$)=0 or strpos(d,$s$'token',v_token,'total',v_total,$s$)=0 then raise exception 'isi fungsi sudah berubah'; end if;
  d := replace(d,a,$s$v_kelas := lower(trim(coalesce(nullif(trim(p_data->>'kelas'),''),lama.kelas,'')));$s$);
  d := replace(d,$s$'total',v_existing.total,$s$,$s$'total',v_existing.total,'kelas',v_existing.kelas,$s$);
  d := replace(d,$s$'token',v_token,'total',v_total,$s$,$s$'token',v_token,'total',v_total,'kelas',v_kelas,$s$);
  execute d;
  d := pg_get_functiondef('public.admin_daftar_ulang_terbuka'::regproc);
  a := $s$'id', r.id, 'status', r.status,$s$;
  if strpos(d,a)=0 then raise exception 'isi fungsi sudah berubah'; end if;
  execute replace(d,a,$s$'id', r.id, 'kelas', r.kelas, 'status', r.status,$s$);
end $m$;
