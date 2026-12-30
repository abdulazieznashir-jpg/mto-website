-- Rahadi (admin Deal Maker) melihat tampilan pengajar lengkap: mukafaah, koreksi, bukti transfer, notifikasi.
-- Hanya baca. Daftar yang boleh tetap diatur di _boleh_lihat_guru.
do $m$
declare f text; def text; baru text;
begin
  foreach f in array array['guru_mukafaah','guru_gaji_tambahan','notifikasi_guru_lihat'] loop
    select pg_get_functiondef(oid) into def from pg_proc where proname = f and pronamespace = 'public'::regnamespace;
    baru := replace(def, 'public.staf_owner(auth.jwt() ->> ''email'')', 'public._boleh_lihat_guru(auth.jwt() ->> ''email'')');
    if baru = def then raise exception 'pola tidak ditemukan di %', f; end if;
    execute baru;
  end loop;
end $m$;

create or replace function public._boleh_lihat_bukti_gaji(p_path text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public._boleh_keuangan()
      or exists (select 1 from public.mukafaah_bukti b where b.path = p_path and (lower(b.pengajar_email) = lower(coalesce(auth.jwt() ->> 'email', '')) or public._boleh_lihat_guru(auth.jwt() ->> 'email')))
      or exists (select 1 from public.pengembalian_dana k where k.path = p_path and (lower(k.pengajar_email) = lower(coalesce(auth.jwt() ->> 'email', '')) or public._boleh_lihat_guru(auth.jwt() ->> 'email')))
      or exists (select 1 from public.bonus_staf_bayar s where s.path = p_path and s.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
