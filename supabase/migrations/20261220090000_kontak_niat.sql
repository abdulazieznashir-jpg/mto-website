-- Halaman /chatadmin punya dua tombol: "Daftar Sekarang" dan "Konsultasi dulu dengan admin".
-- Pilihan pengunjung disimpan di kontak_masuk.niat, lalu tampil sebagai label di daftar lead admin.
--   niat = 'daftar'      -> label "Mau daftar"
--   niat = 'konsultasi'  -> label "Konsultasi"
--   niat kosong          -> kontak lama atau dari halaman lain (tanpa label)
-- Tidak ada data lama yang diubah. Hanya menambah kolom, satu fungsi, dan satu kolom keluaran di dm_daftar_lead.

alter table public.kontak_masuk add column if not exists niat text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'kontak_masuk_niat_check') then
    alter table public.kontak_masuk add constraint kontak_masuk_niat_check check (niat is null or niat in ('daftar', 'konsultasi'));
  end if;
end $$;
comment on column public.kontak_masuk.niat is 'Pilihan tombol di /chatadmin: daftar atau konsultasi';

-- Dipanggil halaman tepat setelah daftar_kontak_v2 (pola yang sama dengan kontak_kualifikasi):
-- hanya baris baru (<= 24 jam) dengan nomor WA yang sama, dan hanya dua nilai niat yang diizinkan.
-- Sekaligus mengisi dari_iklan dan halaman, supaya chat dari /chatadmin ikut terhitung "dari iklan" di Beranda Owner
-- (kontak_kualifikasi, satu-satunya pengisi kolom itu, tidak dipanggil halaman ini).
create or replace function public.kontak_niat(
  p_id bigint, p_wa text, p_niat text, p_dari_iklan boolean default false, p_halaman text default null
) returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if p_niat is null or p_niat not in ('daftar', 'konsultasi') then return; end if;
  update public.kontak_masuk set
    niat = p_niat,
    dari_iklan = coalesce(p_dari_iklan, false) or coalesce(dari_iklan, false),
    halaman = case when p_halaman ~ '^[a-z0-9-]{1,60}$' then p_halaman else halaman end
  where id = p_id
    and regexp_replace(wa, '[^0-9]', '', 'g') = regexp_replace(coalesce(p_wa, ''), '[^0-9]', '', 'g')
    and dibuat_at > now() - interval '24 hours';
end
$function$;
revoke all on function public.kontak_niat(bigint, text, text, boolean, text) from public;
grant execute on function public.kontak_niat(bigint, text, text, boolean, text) to anon, authenticated;

-- dm_daftar_lead didefinisikan langsung di database (tidak ada di repo), jadi ditambal di tempat:
-- tiga sumber lead (pendaftaran, kontak, sheet) mendapat kolom "niat" di akhir, dan JSON keluaran memuatnya.
-- Setiap penggantian dicek; kalau salah satu tidak ketemu, migrasi dibatalkan seluruhnya.
do $m$
declare
  d text := pg_get_functiondef('public.dm_daftar_lead(text,text)'::regprocedure);
  s text;
begin
  if d like '%niat%' then raise notice 'dm_daftar_lead sudah memuat niat, dilewati'; return; end if;

  s := d; d := regexp_replace(d, 'null::bigint\s+as\s+nominal\s+from\s+pendaftaran\s+p\s', 'null::bigint as nominal, null::text as niat from pendaftaran p ');
  if d = s then raise exception 'Bagian pendaftaran tidak ditemukan'; end if;

  s := d; d := regexp_replace(d, 'null::bigint\s+as\s+nominal\s+from\s+kontak_masuk\s+k\s', 'null::bigint as nominal, k.niat as niat from kontak_masuk k ');
  if d = s then raise exception 'Bagian kontak tidak ditemukan'; end if;

  s := d; d := regexp_replace(d, 'd\.nominal::bigint\s+as\s+nominal\s+from\s+deal_maker_lead\s+d\s', 'd.nominal::bigint as nominal, null::text as niat from deal_maker_lead d ');
  if d = s then raise exception 'Bagian sheet tidak ditemukan'; end if;

  s := d; d := regexp_replace(d, '''total'',\s*total\)', '''total'', total, ''niat'', niat)');
  if d = s then raise exception 'Bagian keluaran JSON tidak ditemukan'; end if;

  execute d;
end
$m$;
