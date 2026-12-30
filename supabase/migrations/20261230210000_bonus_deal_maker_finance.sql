-- Finance mencatat transfer bonus/fee Deal Maker per siklus (tanggal 10 sampai 9) dengan bukti.
-- Hitungannya tetap satu sumber: _dm_kompensasi. Siklus yang dicatat mulai 10 Desember 2026; yang lebih lama tampil hanya bila sudah tercatat dibayar.
-- Mengganti email Deal Maker: ubah juga bonus_dm_bayar.email, kalau tidak siklus yang sudah dibayar muncul lagi sebagai belum dibayar.
alter table public.bonus_dm_bayar add column if not exists path text unique, add column if not exists oleh text, add column if not exists rincian jsonb;

-- Mesin hitung omset tanpa pemeriksaan izin (Finance bukan Deal Maker). Isinya disalin dari _dm_omset_inti, yang kini tinggal memeriksa izin.
do $do$
declare s text; w int;
begin
  select prosrc into s from pg_proc where oid = 'public._dm_omset_inti(date,date,text)'::regprocedure;
  w := strpos(s, E'  with\n');
  if w = 0 or md5(s) <> 'acc9eb3a7d9363f6a39932ff5e633e3e' then raise exception '_dm_omset_inti sudah berubah, periksa dulu'; end if;
  s := replace(replace(substr(s, w), '= me ', '= p_email '), E'= me\n', E'= p_email\n');
  execute 'create or replace function public._dm_omset(p_mulai date, p_akhir date, p_email text) returns json language plpgsql stable security definer set search_path to ''public'' as $q$'
    || E'\n#variable_conflict use_variable\ndeclare tz constant text := ''Asia/Jakarta''; hasil json;\nbegin\n' || s || '$q$';
end $do$;

create or replace function public._dm_omset_inti(p_mulai date, p_akhir date, p_email text default null) returns json
language plpgsql stable security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.dm_izin(me) then raise exception 'Akses khusus Deal Maker dan Pembina'; end if;
  if p_email is not null and lower(p_email) <> me then
    if me <> 'abdulaziez.nashir@gmail.com' and not public.dm_boleh_wakili(me, p_email) then
      raise exception 'Akses khusus Deal Maker dan Pembina';
    end if;
    me := lower(p_email);
  end if;
  if p_mulai is null or p_akhir is null or p_akhir < p_mulai or p_akhir - p_mulai > 400 then raise exception 'Rentang tanggal belum valid'; end if;
  return public._dm_omset(p_mulai, p_akhir, me);
end $$;

-- Siapa yang dihitung sama dengan _bonus_dm_siklus: punya gaji pokok pada siklus itu, atau tahap magang/trial.
create or replace function public._bonus_dm_baris(p_email text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare em text := lower(p_email); hari date := (now() at time zone 'Asia/Jakarta')::date; m date; a date; b public.bonus_dm_bayar; o jsonb; k jsonb; hasil jsonb := '[]'::jsonb;
begin
  for m in select g::date from generate_series(timestamp '2026-11-10', hari::timestamp, interval '1 month') g order by 1 desc loop
    a := (m + interval '1 month' - interval '1 day')::date;
    select * into b from bonus_dm_bayar x where x.email = em and x.mulai = m;
    if found then
      hasil := hasil || (coalesce(b.rincian, '{}'::jsonb) || jsonb_build_object('jenis', 'dm', 'mulai', m, 'akhir', a, 'berjalan', false, 'omset', b.omset,
        'jumlah', b.jumlah, 'dibayar_tgl', b.dibayar_tgl, 'path', b.path));
    elsif m >= date '2026-12-10' and (exists (select 1 from gaji_riwayat g where g.email = em and g.mulai <= m and g.jumlah > 0) or public._dm_tahap(em, m) in ('magang', 'trial')) then
      o := public._dm_omset(m, a, em)::jsonb;
      k := public._dm_kompensasi(o, em, m, a);
      hasil := hasil || (k || jsonb_build_object('jenis', 'dm', 'mulai', m, 'akhir', a, 'berjalan', a >= hari, 'baru', o #> '{baru,nominal}', 'ulang', o #> '{ulang,nominal}',
        'omset', o #> '{baru,nominal}', 'tanpa_asal', o -> 'tanpa_asal', 'dibayar_tgl', null, 'path', null));
    end if;
  end loop;
  return hasil;
end $$;

-- Satu data rusak tidak boleh mematikan seluruh halaman; kegagalan ditandai, bukan disembunyikan.
create or replace function public._bonus_dm_aman(p_email text) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  return jsonb_build_object('bonus', public._bonus_dm_baris(p_email), 'gagal', false);
exception when others then
  raise warning 'Bonus Deal Maker gagal dihitung: %', sqlerrm;
  return jsonb_build_object('bonus', '[]'::jsonb, 'gagal', true);
end $$;
revoke all on function public._dm_omset(date, date, text), public._dm_omset_inti(date, date, text), public._bonus_dm_baris(text), public._bonus_dm_aman(text) from public, anon, authenticated;

create or replace function public.keu_bonus_dm_daftar() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email', s.email, 'nama', s.nama) || public._bonus_dm_aman(s.email) order by s.nama)
                   from staf s where s.aktif and s.peran = 'dealmaker'), '[]'::jsonb);
end $$;

-- p_jumlah = angka yang dilihat Finance saat mentransfer; kalau omset sudah berubah, ditolak supaya dicek ulang.
create or replace function public.keu_bonus_dm_bayar(p_email text, p_mulai date, p_jumlah integer, p_path text, p_tgl date) returns void
language plpgsql security definer set search_path to 'public' as $$
declare s public.staf; b jsonb; v_akhir date; hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  select * into s from staf where email = lower(p_email) and aktif and peran = 'dealmaker';
  if s.email is null then raise exception 'Bonus ini khusus Deal Maker.'; end if;
  if exists (select 1 from bonus_dm_bayar where email = s.email and mulai = p_mulai) then raise exception 'Bonus siklus ini sudah dicatat.'; end if;
  select x into b from jsonb_array_elements(public._bonus_dm_baris(s.email)) x where (x ->> 'mulai')::date = p_mulai;
  if b is null then raise exception 'Tidak ada bonus untuk siklus ini.'; end if;
  v_akhir := (b ->> 'akhir')::date;
  if (b ->> 'berjalan')::boolean then raise exception 'Siklus ini belum selesai.'; end if;
  if p_tgl is null or p_tgl > hari or p_tgl <= v_akhir then raise exception 'Tanggal transfer tidak wajar.'; end if;
  if split_part(p_path, '/', 1) <> 'bonus' or split_part(p_path, '/', 2) <> s.email
     or not exists (select 1 from storage.objects o where o.bucket_id = 'bukti-gaji' and o.name = p_path) then
    raise exception 'Bukti transfer belum terunggah.';
  end if;
  if (b ->> 'jumlah')::int <= 0 then raise exception 'Tidak ada bonus yang cair di siklus ini.'; end if;
  if (b ->> 'jumlah')::int is distinct from p_jumlah then raise exception 'Angka bonus berubah. Muat ulang, lalu cocokkan lagi.'; end if;
  insert into bonus_dm_bayar (email, mulai, omset, jumlah, dibayar_tgl, path, oleh, rincian)
  values (s.email, p_mulai, (b ->> 'baru')::bigint, p_jumlah, p_tgl, p_path, lower(auth.jwt() ->> 'email'), b);
  insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('bonus_deal_maker', 'Bonus sudah ditransfer',
          'Siklus ' || to_char(p_mulai, 'DD/MM') || ' sampai ' || to_char(v_akhir, 'DD/MM') || ' · Rp' || replace(to_char(p_jumlah, 'FM999,999,999'), ',', '.'),
          p_mulai::text, s.email, '/gaji');
end $$;

-- Salah centang: hanya Pembina yang bisa membatalkan, dan hanya catatan yang dibuat lewat halaman Finance (ada buktinya).
create or replace function public.keu_bonus_dm_batal(p_email text, p_mulai date) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina yang bisa membatalkan.'; end if;
  delete from bonus_dm_bayar where email = lower(p_email) and mulai = p_mulai and path is not null;
  if not found then raise exception 'Catatan tidak ditemukan.'; end if;
end $$;
revoke all on function public.keu_bonus_dm_daftar(), public.keu_bonus_dm_bayar(text, date, integer, text, date), public.keu_bonus_dm_batal(text, date) from public, anon;
grant execute on function public.keu_bonus_dm_daftar(), public.keu_bonus_dm_bayar(text, date, integer, text, date), public.keu_bonus_dm_batal(text, date) to authenticated;

do $do$
declare d text; a text;
begin
  d := pg_get_functiondef('public._bonus_dm_siklus(date,date)'::regprocedure);
  a := 'public._dm_tahap(st.email, p_mulai) = ''magang''';
  if position(a in d) = 0 then raise exception '_bonus_dm_siklus: tahap tidak ketemu'; end if;
  execute replace(d, a, 'public._dm_tahap(st.email, p_mulai) in (''magang'', ''trial'')');
  d := pg_get_functiondef('public.staf_gaji_saya(text)'::regprocedure);
  a := '''bonus_dm'', bonus_dm,';
  if position(a in d) = 0 then raise exception 'staf_gaji_saya: tempat bonus tidak ketemu'; end if;
  execute replace(d, a, a || E'\n    ''bonus_dm_siklus'', case when s.peran = ''dealmaker'' then public._bonus_dm_aman(s.email) end,');
  d := pg_get_functiondef('public._boleh_lihat_bukti_gaji(text)'::regprocedure);
  a := 'or exists (select 1 from public.bonus_staf_bayar s where';
  if position(a in d) = 0 then raise exception '_boleh_lihat_bukti_gaji: tempat bonus tidak ketemu'; end if;
  execute replace(d, a, 'or exists (select 1 from public.bonus_dm_bayar d where d.path = p_path and d.email = lower(coalesce(auth.jwt() ->> ''email'', '''')))' || E'\n      ' || a);
end $do$;
