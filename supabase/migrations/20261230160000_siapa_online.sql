-- Halaman "Siapa Online" untuk Pembina: denyut pengajar + rekap admin dan pengajar.
create table if not exists public.guru_online_riwayat (
  id bigserial primary key,
  email text not null,
  tanggal date not null,
  mulai_at timestamptz not null,
  akhir_at timestamptz not null,
  ditutup boolean not null default false
);
create index if not exists guru_online_riwayat_ix on public.guru_online_riwayat (tanggal, email);
create index if not exists guru_online_riwayat_email_ix on public.guru_online_riwayat (email, akhir_at desc);
alter table public.guru_online_riwayat enable row level security;
revoke all on public.guru_online_riwayat from anon, authenticated;

-- Dikirim halaman pengajar tiap 60 detik selama layar terbuka. Email diambil dari login, bukan dari kiriman.
create or replace function public.guru_denyut()
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); v_id bigint;
begin
  if me = '' or public.staf_owner(me) or not exists (select 1 from public.pengajar p where lower(p.email) = me and p.aktif) then return false; end if;
  select id into v_id from public.guru_online_riwayat
   where email = me and not ditutup and akhir_at > now() - interval '150 seconds' and tanggal = public.hari_ini_wib()
   order by akhir_at desc limit 1;
  if v_id is not null then update public.guru_online_riwayat set akhir_at = now() where id = v_id;
  else insert into public.guru_online_riwayat (email, tanggal, mulai_at, akhir_at) values (me, public.hari_ini_wib(), now(), now());
  end if;
  return true;
end $$;

create or replace function public.guru_keluar()
returns void language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  update public.guru_online_riwayat set akhir_at = now(), ditutup = true
   where email = me and not ditutup and akhir_at > now() - interval '150 seconds';
end $$;

-- p_hari: 1 (hari ini), 7, atau 30 hari terakhir.
create or replace function public.owner_online(p_hari int default 1)
returns json language plpgsql stable security definer set search_path to 'public' as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  n int := case when p_hari in (7, 30) then p_hari else 1 end;
  d date := public.hari_ini_wib();
  r json;
begin
  if not public.staf_owner(me) then raise exception 'Hanya untuk Pembina'; end if;
  with orang as (
    select 'admin'::text grup, lower(s.email) email, s.nama, s.peran jabatan from public.staf s where s.aktif and not public.staf_owner(s.email)
    union all
    select 'guru', lower(p.email), p.nama, null from public.pengajar p where p.aktif and p.email not ilike '%mto.local'
  ), sesi as (
    select 'admin'::text grup, lower(email) email, tanggal, mulai_at, akhir_at, ditutup from public.staf_online_riwayat where tanggal > d - 2 * n
    union all
    select 'guru', email, tanggal, mulai_at, akhir_at, ditutup from public.guru_online_riwayat where tanggal > d - 2 * n
  ), rekap as (
    select o.grup, o.email, o.nama, o.jabatan,
      count(distinct s.tanggal) filter (where s.tanggal > d - n) hari_aktif,
      coalesce(round(sum(extract(epoch from s.akhir_at - s.mulai_at)) filter (where s.tanggal > d - n) / 60), 0)::int menit,
      count(*) filter (where s.tanggal <= d - n) > 0 aktif_lalu,
      coalesce(bool_or(not s.ditutup and s.akhir_at > now() - interval '150 seconds'), false) online
    from orang o left join sesi s on s.grup = o.grup and s.email = o.email
    group by 1, 2, 3, 4
  )
  select json_build_object(
    'hari', n, 'sekarang', now(),
    'orang', coalesce((select json_agg(json_build_object('grup', k.grup, 'nama', k.nama, 'jabatan', k.jabatan, 'online', k.online,
        'hari_aktif', k.hari_aktif, 'menit', k.menit, 'aktif_lalu', k.aktif_lalu,
        'terakhir', case when k.grup = 'admin' then (select max(akhir_at) from public.staf_online_riwayat x where lower(x.email) = k.email)
                         else (select max(akhir_at) from public.guru_online_riwayat x where x.email = k.email) end)
        order by k.online desc, k.menit desc, k.nama) from rekap k), '[]'::json),
    'grafik', case when n = 1 then
        (select json_agg(json_build_object('label', lpad(h::text, 2, '0'),
           'admin', (select count(distinct s.email) from sesi s join orang o using (grup, email) where s.grup = 'admin' and s.tanggal = d
                     and s.mulai_at < ((d + make_time(h, 0, 0)) at time zone 'Asia/Jakarta') + interval '1 hour' and s.akhir_at >= (d + make_time(h, 0, 0)) at time zone 'Asia/Jakarta'),
           'guru', (select count(distinct s.email) from sesi s join orang o using (grup, email) where s.grup = 'guru' and s.tanggal = d
                     and s.mulai_at < ((d + make_time(h, 0, 0)) at time zone 'Asia/Jakarta') + interval '1 hour' and s.akhir_at >= (d + make_time(h, 0, 0)) at time zone 'Asia/Jakarta')
         ) order by h) from generate_series(0, 23) h)
      else
        (select json_agg(json_build_object('label', g::date,
           'admin', (select count(distinct s.email) from sesi s join orang o using (grup, email) where s.grup = 'admin' and s.tanggal = g::date),
           'guru', (select count(distinct s.email) from sesi s join orang o using (grup, email) where s.grup = 'guru' and s.tanggal = g::date)
         ) order by g) from generate_series(d - (n - 1), d, interval '1 day') g)
      end,
    'sejak', json_build_object('admin', (select min(tanggal) from public.staf_online_riwayat), 'guru', (select min(tanggal) from public.guru_online_riwayat))
  ) into r;
  return r;
end $$;

revoke all on function public.guru_denyut(), public.guru_keluar(), public.owner_online(int) from public, anon;
grant execute on function public.guru_denyut(), public.guru_keluar(), public.owner_online(int) to authenticated;
