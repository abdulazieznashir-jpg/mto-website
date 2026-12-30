-- Bonus Deal Maker ikut dihitung dalam biaya tim per siklus, dengan bonus bertingkat.
-- Isi tingkat dan bonus yang sudah dibayar diisi langsung di database, tidak ditulis di sini.
create table if not exists public.bonus_dm_tingkat (batas bigint primary key check (batas > 0), bonus int not null check (bonus > 0));
create table if not exists public.bonus_dm_bayar (
  email text not null, mulai date not null, omset bigint, jumlah int not null check (jumlah >= 0),
  dibayar_tgl date not null, catatan text, dibuat_at timestamptz not null default now(), primary key (email, mulai));
alter table public.bonus_dm_tingkat enable row level security;
alter table public.bonus_dm_bayar enable row level security;
revoke all on public.bonus_dm_tingkat, public.bonus_dm_bayar from public, anon, authenticated;

create or replace function public._bonus_dm_target(p_baru bigint) returns int
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select bonus from bonus_dm_tingkat where batas <= p_baru order by batas desc limit 1), 0);
$$;

-- Yang sudah dibayar memakai jumlah transfernya. Selain itu: bonus target + 1% omzet baru dan ulang.
-- Tidak ada bonus selama masa trial atau sebelum punya gaji pokok.
create or replace function public._bonus_dm_siklus(p_mulai date, p_akhir date) returns bigint
language plpgsql stable security definer set search_path to 'public' as $$
declare s record; o jsonb; total bigint; b bigint; u bigint;
begin
  select coalesce(sum(jumlah), 0) into total from bonus_dm_bayar where mulai = p_mulai;
  for s in
    select st.email from staf st
    where st.peran = 'dealmaker' and st.aktif
      and not exists (select 1 from bonus_dm_bayar x where x.email = st.email and x.mulai = p_mulai)
      and exists (select 1 from gaji_riwayat g where g.email = st.email and g.mulai <= p_mulai and g.jumlah > 0)
      and not exists (select 1 from kesepakatan k where lower(k.email) = st.email and k.jenis = 'mukafaah' and k.status in ('diisi', 'berlaku')
        and k.syarat ->> 'status' = 'trial' and p_mulai between coalesce(nullif(k.syarat ->> 'mulai', '')::date, p_mulai) and coalesce(nullif(k.syarat ->> 'selesai', '')::date, p_mulai))
  loop
    o := public.dm_omset_rincian(p_mulai, p_akhir, s.email)::jsonb;
    b := (o #>> '{baru,nominal}')::bigint; u := (o #>> '{ulang,nominal}')::bigint;
    total := total + public._bonus_dm_target(b) + round((b + u) * 0.01);
  end loop;
  return total;
end $$;
revoke all on function public._bonus_dm_target(bigint), public._bonus_dm_siklus(date, date) from public, anon, authenticated;

do $do$
declare d text; a text;
begin
  d := pg_get_functiondef('public._owner_biaya(date,date)'::regprocedure);
  a := '(b ->> ''mulai'')::date = p_mulai;';
  if position(a in d) = 0 then raise exception '_owner_biaya: tempat bonus tidak ketemu'; end if;
  d := replace(d, a, a || E'\n    bonus := bonus + public._bonus_dm_siklus(p_mulai, p_akhir);');
  a := '(select coalesce(sum(jumlah), 0) from bonus_staf_bayar where dibayar_tgl between p_mulai and p_akhir)';
  if position(a in d) = 0 then raise exception '_owner_biaya: tempat kas tidak ketemu'; end if;
  execute replace(d, a, a || E'\n        + (select coalesce(sum(jumlah), 0) from bonus_dm_bayar where dibayar_tgl between p_mulai and p_akhir)');

  d := pg_get_functiondef('public.staf_gaji_saya(text)'::regprocedure);
  a := 'case when baru >= 17000000 then 1500000 else 0 end';
  if position(a in d) = 0 then raise exception 'staf_gaji_saya: tempat target tidak ketemu'; end if;
  execute replace(d, a, 'public._bonus_dm_target(baru)');
end $do$;
