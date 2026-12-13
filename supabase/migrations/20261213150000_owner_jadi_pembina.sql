-- 1) Pesan error yang dilihat staf/guru/calon tim: kata "Owner" diganti "Pembina".
--    (Dijalankan sebagai DO block pada semua fungsi public yang punya "raise exception '...Owner...'".)
do $$
declare r record; d text; d2 text;
begin
  for r in select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
           where ns.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) ~* 'raise exception ''[^'']*Owner'
  loop
    d := pg_get_functiondef(r.oid);
    loop
      d2 := regexp_replace(d, '(raise exception ''[^'']*)Owner', '\1Pembina', 'gi');
      exit when d2 = d;
      d := d2;
    end loop;
    execute d;
  end loop;
end $$;

-- 2) Undangan hanya untuk akun baru: akun yang sudah jadi tim/guru tidak bisa memakai undangan orang lain
--    (mencegah link yang masih terbuka di browser akun lain ikut terpakai saat halaman dimuat ulang).
do $$
declare d text; lama text;
begin
  d := pg_get_functiondef('public.tim_undang_pakai(text, text)'::regprocedure);
  lama := '  if public.staf_owner(me) then';
  if position('Akun ini sudah terdaftar. Link undangan ini untuk orang lain' in d) > 0 then return; end if;
  if position(lama in d) = 0 then raise exception 'anchor tidak ditemukan'; end if;
  execute replace(d, lama, '  if exists (select 1 from staf where email = me) or exists (select 1 from pengajar where lower(email) = me) then
    raise exception ''Akun ini sudah terdaftar. Link undangan ini untuk orang lain; silakan masuk lewat halaman login biasa.'';
  end if;
' || lama);
end $$;
