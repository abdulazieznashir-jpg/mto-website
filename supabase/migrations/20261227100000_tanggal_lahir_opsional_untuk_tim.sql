-- Keputusan pemilik (27 Des): tim tidak diwajibkan mengisi tanggal lahir; peserta mengisinya sendiri.
-- Tanggal lahir yang sudah ada tidak pernah dikosongkan. Formulir yang diisi peserta tidak berubah.
do $mig$
declare
  u record; d text; baru text;
begin
  for u in select * from (values
    ('admin_update_after_sales',
     $a$if nullif(p_data->>'tanggal_lahir','') is null then raise exception 'Tanggal lahir peserta wajib diisi'; end if;$a$, ''),
    ('admin_update_after_sales',
     $a$begin v_birth:=(p_data->>'tanggal_lahir')::date; exception when others then raise exception 'Tanggal lahir tidak valid'; end;$a$,
     $b$begin v_birth:=coalesce(nullif(p_data->>'tanggal_lahir','')::date, r.tanggal_lahir); exception when others then raise exception 'Tanggal lahir tidak valid'; end;$b$),
    ('after_sales_kurang', $a$case when r.tanggal_lahir is null then 'Tanggal lahir' end,$a$, ''),
    ('dm_kurang_sheet', $a$case when d.tanggal_lahir is null then 'Tanggal lahir' end,$a$, ''),
    ('draf_kurang', $a$if tgl is null or tgl > current_date then$a$, $b$if tgl > current_date then$b$),
    ('jadikan_pendaftaran_dari_draf', $a$tgl := (d->>'tgl')::date;$a$, $b$tgl := nullif(d->>'tgl', '')::date;$b$),
    ('dm_tandai_closing_v4',
     $a$if p_tanggal_lahir is null or p_tanggal_lahir > current_date then$a$, $b$if p_tanggal_lahir > current_date then$b$),
    ('dm_tandai_closing_v4',
     $a$tanggal_lahir = v_tanggal_lahir,$a$, $b$tanggal_lahir = coalesce(v_tanggal_lahir, tanggal_lahir),$b$)
  ) as t(fn, lama, ganti)
  loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = u.fn;
    baru := replace(d, u.lama, u.ganti);
    if baru = d then raise exception 'Teks tidak ditemukan di fungsi %: %', u.fn, u.lama; end if;
    execute baru;
  end loop;
end $mig$;

-- Perbaikan lama: "k || 'teks'" dibaca sebagai array dan menimbulkan galat bila ada isian kosong.
do $mig$
declare d text := pg_get_functiondef('public.draf_kurang(jsonb,text)'::regprocedure);
begin
  execute regexp_replace(d, 'k := k \|\| (''[^'']*'')', 'k := array_append(k, \1)', 'g');
end $mig$;
