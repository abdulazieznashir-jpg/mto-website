-- Penanda iklan Meta untuk lead dari /chatadmin, supaya Purchase saat closing bisa dikenali Meta
-- berasal dari klik iklan yang mana.
-- 1. kontak_masuk menyimpan _fbp, _fbc (id klik iklan), dan info browser.
-- 2. kontak_penanda: dipanggil halaman tepat setelah daftar_kontak_v2 (penjaga yang sama dengan kontak_niat).
-- 3. meta_purchase_penanda: dipanggil edge function meta-purchase (service role saja) setelah meta_purchase_klaim.
--    Memberi penanda dari kontak dengan nomor WA yang sama, dan waktu event yang benar: closing Deal Maker mencatat
--    lunas_at pukul 00.00 WIB, sehingga Purchase bisa terlihat lebih dulu daripada klik iklannya.
-- lunas_at di pendaftaran TIDAK diubah.

alter table public.kontak_masuk
  add column if not exists meta_fbp text,
  add column if not exists meta_fbc text,
  add column if not exists meta_ua text;
comment on column public.kontak_masuk.meta_fbp is 'Penanda browser Meta (_fbp) saat mengisi formulir';
comment on column public.kontak_masuk.meta_fbc is 'Penanda klik iklan Meta (_fbc / fbclid) saat mengisi formulir';
comment on column public.kontak_masuk.meta_ua is 'Info browser saat mengisi formulir';

create or replace function public.kontak_penanda(p_id bigint, p_wa text, p_fbp text default null, p_fbc text default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_fbp text := case when length(p_fbp) <= 100 and p_fbp ~ '^fb\.[0-9]\.[0-9]+\.[0-9]+$' then p_fbp end;
  v_fbc text := case when length(p_fbc) <= 500 and p_fbc ~ '^fb\.[0-9]\.[0-9]+\.[A-Za-z0-9_-]+$' then p_fbc end;
  v_ua text := nullif(left(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'user-agent', ''), 500), '');
begin
  update public.kontak_masuk set
    meta_fbp = coalesce(v_fbp, meta_fbp),
    meta_fbc = coalesce(v_fbc, meta_fbc),
    meta_ua = coalesce(v_ua, meta_ua)
  where id = p_id
    and regexp_replace(wa, '[^0-9]', '', 'g') = regexp_replace(coalesce(p_wa, ''), '[^0-9]', '', 'g')
    and dibuat_at > now() - interval '24 hours';
end
$function$;
revoke all on function public.kontak_penanda(bigint, text, text, text) from public;
grant execute on function public.kontak_penanda(bigint, text, text, text) to anon, authenticated;

create or replace function public.meta_purchase_penanda(p_id bigint)
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  r record;
  k record;
  w9 text;
  v_waktu timestamptz;
begin
  select wa, lunas_at, daftar_ulang_dari, tipe_pendaftar, meta_fbp, meta_fbc, meta_ua into r from public.pendaftaran where id = p_id and lunas_at is not null;
  if not found then return null; end if;

  -- Tepat 00.00 WIB berarti hanya tanggalnya yang diketahui: pakai akhir hari itu, tidak melewati sekarang.
  v_waktu := r.lunas_at;
  if (r.lunas_at at time zone 'Asia/Jakarta')::time = time '00:00' then
    v_waktu := r.lunas_at + interval '1 day' - interval '1 second';
  end if;
  v_waktu := least(v_waktu, now());

  -- Peserta baru tanpa klik iklan sendiri: lengkapi dari kontak dengan nomor yang sama sebelum membayar (90 hari).
  -- Daftar ulang dan peserta berulang tidak dihubungkan ke klik iklan lama.
  w9 := right(regexp_replace(coalesce(r.wa, ''), '[^0-9]', '', 'g'), 9);
  if r.meta_fbc is null and r.daftar_ulang_dari is null and lower(coalesce(r.tipe_pendaftar, '')) not in ('pu', 'repeat', 'ulang')
     and length(w9) = 9 then
    select km.meta_fbp, km.meta_fbc, km.meta_ua, km.halaman into k
      from public.kontak_masuk km
     where right(regexp_replace(km.wa, '[^0-9]', '', 'g'), 9) = w9
       and km.meta_ua is not null
       and (r.meta_ua is null or km.meta_fbc is not null)
       and km.dibuat_at <= v_waktu and km.dibuat_at > v_waktu - interval '90 days'
     order by (km.meta_fbc is not null) desc, km.dibuat_at desc
     limit 1;
    if found then
      return json_build_object('waktu_event', v_waktu,
        'halaman', case when r.meta_ua is null then k.halaman end,
        'meta_fbp', coalesce(r.meta_fbp, k.meta_fbp), 'meta_fbc', k.meta_fbc, 'meta_ua', coalesce(r.meta_ua, k.meta_ua));
    end if;
  end if;
  return json_build_object('waktu_event', v_waktu);
end
$function$;
revoke all on function public.meta_purchase_penanda(bigint) from public, anon, authenticated;
grant execute on function public.meta_purchase_penanda(bigint) to service_role;
