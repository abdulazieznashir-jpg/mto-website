-- Penanda iklan Meta disimpan saat mendaftar, dipakai untuk event Purchase
-- yang dikirim server ketika admin menekan "Konfirmasi lunas" (edge function admin-lunas).
alter table public.pendaftaran
  add column if not exists meta_fbp text,
  add column if not exists meta_fbc text,
  add column if not exists meta_ua text,
  add column if not exists meta_purchase_at timestamptz;

comment on column public.pendaftaran.meta_fbp is 'Cookie _fbp saat mendaftar (atribusi iklan Meta)';
comment on column public.pendaftaran.meta_fbc is 'Cookie _fbc / fbclid saat mendaftar (klik iklan Meta)';
comment on column public.pendaftaran.meta_ua is 'User agent browser saat mendaftar';
comment on column public.pendaftaran.meta_purchase_at is 'Waktu event Purchase dikirim ke Meta (sekali saja)';

-- Sisipkan penyimpanan penanda ke daftar_pendaftaran tanpa mengubah logika lainnya.
do $mig$
declare
  d text;
  anchor text := '  if v_wali_nama is not null and length(v_wali_wa) >= 9 then';
begin
  select pg_get_functiondef(p.oid) into d
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'daftar_pendaftaran';
  if position('meta_fbp' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, anchor, ''))) / length(anchor) <> 1 then
    raise exception 'anchor tidak unik di daftar_pendaftaran';
  end if;
  d := replace(d, anchor,
'  -- Penanda iklan Meta untuk event Purchase saat admin konfirmasi lunas
  update public.pendaftaran set
    meta_fbp = coalesce(case when p->>''fbp'' ~ ''^fb\.[0-9]\.[0-9]+\.[0-9]+$'' then p->>''fbp'' end, meta_fbp),
    meta_fbc = coalesce(case when p->>''fbc'' ~ ''^fb\.[0-9]\.[0-9]+\..+$'' and length(p->>''fbc'') <= 400 then p->>''fbc'' end, meta_fbc),
    meta_ua = coalesce(nullif(left(coalesce(nullif(current_setting(''request.headers'', true), '''')::json->>''user-agent'', ''''), 500), ''''), meta_ua)
  where id = r.id;

' || anchor);
  execute d;
end
$mig$;
