alter table public.staf add column if not exists wajib_absen boolean not null default true;
update public.staf set wajib_absen = false where email = 'fistinurrahmi@gmail.com';

-- Staf tanpa wajib absen tidak tampil di pantauan online dan tidak diingatkan absen.
do $m$
declare r record; def text; baru text;
begin
  for r in select * from (values
    ('owner_admin_online', 'where s.aktif and not public.staf_owner(s.email)', 'where s.aktif and s.wajib_absen and not public.staf_owner(s.email)'),
    ('owner_online', 'where s.aktif and not public.staf_owner(s.email)', 'where s.aktif and s.wajib_absen and not public.staf_owner(s.email)'),
    ('kirim_pengingat_staf', 'for s in select * from staf where aktif and ', 'for s in select * from staf where aktif and wajib_absen and ')
  ) v(f, lama, ganti) loop
    select pg_get_functiondef(oid) into def from pg_proc where pronamespace = 'public'::regnamespace and proname = r.f;
    baru := replace(def, r.lama, r.ganti);
    if baru = def then raise exception 'Pola tidak ditemukan di %', r.f; end if;
    execute baru;
  end loop;
end $m$;
