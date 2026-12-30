-- Ketentuan Deal Maker (magang, trial, tetap) sebagai satu sumber hitungan bonus dan fee.
-- Tetap : bonus bertingkat dari omzet peserta baru + 15% kelebihan di atas tingkatnya, ditambah 1% omzet daftar ulang.
-- Magang/Trial : fee per closing peserta baru menurut paket.
insert into public.bonus_dm_tingkat values (17000000, 1500000), (20000000, 2500000), (25000000, 4000000)
  on conflict (batas) do update set bonus = excluded.bonus;

create or replace function public._bonus_dm_target(p_baru bigint) returns int
language sql stable security definer set search_path to 'public' as $$
  select coalesce((select bonus + floor((p_baru - batas) * 0.15)::int from bonus_dm_tingkat where batas <= p_baru order by batas desc limit 1), 0);
$$;

-- Tahap menurut kesepakatan. Trial: kesepakatan mukafaah (yang disahkan lebih dulu). Magang: kesepakatan bonus bertahap magang.
create or replace function public._dm_tahap(p_email text, p_tgl date) returns text
language plpgsql stable security definer set search_path to 'public' as $$
declare s jsonb;
begin
  select k.syarat into s from kesepakatan k where lower(k.email) = lower(p_email) and k.jenis = 'mukafaah' and k.status in ('diisi', 'berlaku')
    order by (k.status = 'berlaku') desc, k.diubah_at desc limit 1;
  if s ->> 'status' = 'trial' and p_tgl <= coalesce(nullif(s ->> 'selesai', '')::date, p_tgl) then return 'trial'; end if;
  if s is null then
    select k.syarat into s from kesepakatan k where lower(k.email) = lower(p_email) and k.jenis = 'bonus' and k.status in ('diisi', 'berlaku')
      order by (k.status = 'berlaku') desc, k.diubah_at desc limit 1;
    if s ->> 'tahap' = 'magang' then return 'magang'; end if;
  end if;
  return 'tetap';
end $$;

create or replace function public._dm_kompensasi(p_rinci jsonb, p_email text, p_mulai date, p_akhir date) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare th text; baru bigint; ulang bigint; target int := 0; persen int := 0; fee int := 0; ns int; ng int; np int; bayar int; lanjut bigint;
begin
  if not exists (select 1 from staf where email = lower(p_email) and peran = 'dealmaker') then return null; end if;
  th := public._dm_tahap(p_email, p_mulai);
  baru := coalesce((p_rinci #>> '{baru,nominal}')::bigint, 0); ulang := coalesce((p_rinci #>> '{ulang,nominal}')::bigint, 0);
  select count(*) filter (where b ->> 'kelas' ilike 'silver%'), count(*) filter (where b ->> 'kelas' ilike 'gold%'), count(*) filter (where b ->> 'kelas' ilike 'platinum%')
    into ns, ng, np from jsonb_array_elements(coalesce(p_rinci #> '{baru,baris}', '[]'::jsonb)) b where (b ->> 'nominal')::bigint > 0;
  if th = 'tetap' then
    target := public._bonus_dm_target(baru); persen := round(ulang * 0.01);
  else
    fee := ns * 15000 + ng * (case when th = 'magang' then 25000 else 20000 end) + np * 35000;
  end if;
  select min(batas) into lanjut from bonus_dm_tingkat where batas > baru;
  -- Siklus penuh yang bonusnya sudah ditransfer: tampilkan jumlah transfernya
  if p_akhir = (p_mulai + interval '1 month')::date - 1 then
    select jumlah into bayar from bonus_dm_bayar where email = lower(p_email) and mulai = p_mulai;
  end if;
  return jsonb_build_object('tahap', th, 'target', target, 'persen', persen, 'fee', fee, 'silver', ns, 'gold', ng, 'platinum', np,
    'berikut', lanjut, 'dibayar', bayar, 'jumlah', coalesce(bayar, target + persen + fee));
end $$;

-- Rincian omset kini membawa hitungan kompensasinya, supaya semua layar memakai angka yang sama.
alter function public.dm_omset_rincian(date, date, text) rename to _dm_omset_inti;
create function public.dm_omset_rincian(p_mulai date, p_akhir date, p_email text default null) returns json
language plpgsql stable security definer set search_path to 'public' as $$
declare o jsonb;
begin
  o := public._dm_omset_inti(p_mulai, p_akhir, p_email)::jsonb;
  return (o || jsonb_build_object('kompensasi',
    public._dm_kompensasi(o, coalesce(nullif(p_email, ''), auth.jwt() ->> 'email'), p_mulai, p_akhir)))::json;
end $$;

create or replace function public._bonus_dm_siklus(p_mulai date, p_akhir date) returns bigint
language sql stable security definer set search_path to 'public' as $$
  select (select coalesce(sum(jumlah), 0) from bonus_dm_bayar where mulai = p_mulai)
    + coalesce((select sum((public.dm_omset_rincian(p_mulai, p_akhir, st.email)::jsonb #>> '{kompensasi,jumlah}')::bigint)
        from staf st where st.peran = 'dealmaker' and st.aktif
          and not exists (select 1 from bonus_dm_bayar x where x.email = st.email and x.mulai = p_mulai)
          and (exists (select 1 from gaji_riwayat g where g.email = st.email and g.mulai <= p_mulai and g.jumlah > 0)
               or public._dm_tahap(st.email, p_mulai) = 'magang')), 0)::bigint;
$$;

revoke all on function public._bonus_dm_target(bigint), public._dm_tahap(text, date), public._dm_kompensasi(jsonb, text, date, date),
  public._dm_omset_inti(date, date, text), public._bonus_dm_siklus(date, date), public.dm_omset_rincian(date, date, text) from public, anon, authenticated;
grant execute on function public.dm_omset_rincian(date, date, text) to authenticated;

do $do$
declare d text; a text; b text;
begin
  d := pg_get_functiondef('public.staf_gaji_saya(text)'::regprocedure);
  a := E'    if trial is null then\n      -- Omset selama masa trial tidak menghasilkan bonus\n      awal := greatest(mulai, coalesce(t_selesai + 1, mulai));';
  b := E'    -- Trial: fee per closing sejak mulai trial. Setelah trial: bonus sejak hari berikutnya.\n    awal := case when trial is not null then greatest(mulai, coalesce(t_mulai, mulai)) else greatest(mulai, coalesce(t_selesai + 1, mulai)) end;\n    if awal <= akhir then';
  if position(a in d) = 0 then raise exception 'staf_gaji_saya: awal tidak ketemu'; end if;
  d := replace(d, a, b);
  a := substring(d from 'target := public\._bonus_dm_target\(baru\);.*?''jumlah'', target \+ round\(\(baru \+ ulang\) \* 0\.01\)\);');
  if a is null then raise exception 'staf_gaji_saya: hitungan tidak ketemu'; end if;
  execute replace(d, a, 'bonus_dm := jsonb_build_object(''mulai'', awal, ''akhir'', akhir, ''baru'', baru, ''ulang'', ulang) || coalesce(o -> ''kompensasi'', ''{}''::jsonb);');
end $do$;
