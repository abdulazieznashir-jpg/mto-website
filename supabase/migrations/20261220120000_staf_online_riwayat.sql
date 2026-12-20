-- Riwayat online/offline staf per hari. Tiap denyut (60 dtk) memperpanjang rentang online yang sedang berjalan;
-- bila sudah >150 dtk tanpa denyut (atau halaman ditutup), denyut berikutnya membuka rentang baru. Celah = offline.
create table if not exists public.staf_online_riwayat (
  id bigserial primary key,
  email text not null,
  tanggal date not null,
  mulai_at timestamptz not null,
  akhir_at timestamptz not null,
  ditutup boolean not null default false
);
create index if not exists staf_online_riwayat_ix on public.staf_online_riwayat (email, tanggal, mulai_at);
alter table public.staf_online_riwayat enable row level security;
revoke all on public.staf_online_riwayat from anon, authenticated;

create or replace function public.staf_denyut()
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); v_id bigint;
begin
  if me = '' or public.staf_owner(me) or not exists (select 1 from public.staf s where s.email = me and s.aktif) then return false; end if;
  insert into public.staf_denyut (email, terakhir_at, sesi_mulai) values (me, now(), now())
  on conflict (email) do update set
    sesi_mulai = case when public.staf_denyut.terakhir_at > now() - interval '150 seconds' then public.staf_denyut.sesi_mulai else now() end,
    terakhir_at = now();
  select id into v_id from public.staf_online_riwayat
   where email = me and not ditutup and akhir_at > now() - interval '150 seconds'
   order by mulai_at desc limit 1;
  if v_id is not null then
    update public.staf_online_riwayat set akhir_at = now() where id = v_id;
  else
    insert into public.staf_online_riwayat (email, tanggal, mulai_at, akhir_at) values (me, public.hari_ini_wib(), now(), now());
  end if;
  return true;
end $$;

create or replace function public.staf_keluar()
returns void language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  update public.staf_denyut set terakhir_at = 'epoch'::timestamptz where email = me;
  update public.staf_online_riwayat set akhir_at = now(), ditutup = true
   where id = (select id from public.staf_online_riwayat where email = me and not ditutup and akhir_at > now() - interval '150 seconds' order by mulai_at desc limit 1);
end $$;

-- Rentang online satu hari. Celah antar rentang <= 3 menit (mis. muat ulang halaman) digabung.
-- Staf hanya boleh membaca miliknya sendiri; Owner boleh membaca staf mana pun.
create or replace function public.staf_online_riwayat(p_email text default null, p_tanggal date default null)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  tgt text; d date := coalesce(p_tanggal, public.hari_ini_wib());
begin
  tgt := lower(coalesce(nullif(btrim(p_email), ''), me));
  if me = '' then raise exception 'Belum masuk'; end if;
  if tgt <> me and not public.staf_owner(me) then raise exception 'Tidak diizinkan'; end if;
  return json_build_object(
    'tanggal', d, 'sekarang', now(),
    'masuk_at', (select masuk_at from public.absensi_staf where email = tgt and tanggal = d),
    'pulang_at', (select pulang_at from public.absensi_staf where email = tgt and tanggal = d),
    'interval', coalesce((
      select json_agg(json_build_object('mulai', mn, 'akhir', mx) order by mn)
      from (
        with r as (select mulai_at, akhir_at from public.staf_online_riwayat where email = tgt and tanggal = d),
        g as (select *, case when mulai_at - lag(akhir_at) over (order by mulai_at) <= interval '3 minutes' then 0 else 1 end baru from r),
        h as (select *, sum(baru) over (order by mulai_at) grp from g)
        select min(mulai_at) mn, max(akhir_at) mx from h group by grp
      ) z), '[]'::json));
end $$;
revoke all on function public.staf_online_riwayat(text, date) from public, anon;
grant execute on function public.staf_online_riwayat(text, date) to authenticated;
revoke all on function public.staf_denyut(), public.staf_keluar() from public, anon;
grant execute on function public.staf_denyut(), public.staf_keluar() to authenticated;
