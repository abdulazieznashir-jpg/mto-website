-- Bonus Deal Maker: dicatat Finance per orang per periode gaji (tanggal 10 sampai 9), dengan bukti transfer, seperti bonus After Sales.
-- Hitungan standar: 1% dari omset peserta baru + daftar ulang, ditambah Rp1.500.000 bila omset peserta baru mencapai Rp17.000.000 dalam satu periode.
-- Mengganti email Deal Maker: ubah juga bonus_dm_bayar.email, kalau tidak periode yang sudah dibayar muncul lagi sebagai belum dibayar.
-- Pencatatan mulai periode 10 Desember 2026. Omset selama masa trial tidak dihitung.
-- Baris bonus_dm_bayar hanya ada setelah Finance mentransfer dan mengunggah bukti; angkanya dibekukan saat itu.

create table if not exists public.bonus_dm_bayar (
  email text not null,
  mulai date not null,
  awal date not null,
  akhir date not null,
  omset_baru bigint not null,
  omset_ulang bigint not null,
  batas bigint not null,
  rate numeric not null,
  target integer not null,
  jumlah integer not null check (jumlah > 0),
  path text not null unique,
  dibayar_tgl date not null,
  oleh text not null,
  dibuat_at timestamptz not null default now(),
  primary key (email, mulai)
);
alter table public.bonus_dm_bayar enable row level security;
revoke all on public.bonus_dm_bayar from anon, authenticated;

-- Mesin hitung omset Deal Maker (tanpa pemeriksaan izin, hanya dipanggil fungsi lain). Isinya sama dengan dm_omset_rincian sebelumnya.
create or replace function public._dm_omset(p_mulai date, p_akhir date, p_email text)
returns json language plpgsql stable security definer set search_path to 'public' as $function$
#variable_conflict use_variable
declare tz constant text := 'Asia/Jakarta'; hasil json;
begin
  with
  dml as (
    select l.nama, wa_kanon(l.hp) w, coalesce(l.nominal, 0) nominal, l.tanggal_closing tgl, lower(nullif(trim(l.pic_email), '')) pic,
           coalesce(l.tipe_customer, '') ilike '%lama%' ulang, l.kelas, l.durasi
    from deal_maker_lead l where l.status_closing = 'Closing' and l.tanggal_closing is not null
  ),
  web as (
    select p.id, p.nama, wa_kanon(p.wa) w, coalesce(p.total, 0) nominal, (p.lunas_at at time zone tz)::date tgl,
           lower(nullif(trim(p.dealmaker_email), '')) pic, p.daftar_ulang_dari,
           (p.daftar_ulang_dari is not null or coalesce(p.tipe_pendaftar, '') ~* '^(pu|repeat|ulang)$|lama') ulang, p.kelas, p.durasi
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total, 0) > 0 and coalesce(p.email, '') not like 'uji-e2e@%'
      and not exists (select 1 from dml d where d.w = wa_kanon(p.wa) and d.w <> ''
          and (not (p.daftar_ulang_dari is not null or coalesce(p.tipe_pendaftar, '') ~* '^(pu|repeat|ulang)$|lama')
               or (d.ulang and abs(d.tgl - (p.lunas_at at time zone tz)::date) <= 14)))
  ),
  -- Deal Maker yang pertama kali meng-closing tiap nomor WA sebagai peserta baru
  asal as (
    select distinct on (w) w, pic, tgl from (
      select w, pic, tgl from dml where not ulang
      union all
      select w, pic, tgl from web where not ulang
    ) x where length(w) >= 9 order by w, tgl, pic nulls last
  ),
  bukti as (
    select b.id, b.nama, b.nominal, b.tanggal tgl, b.paket kelas,
           nullif(regexp_replace(coalesce(b.durasi, ''), '\D', '', 'g'), '')::int durasi,
           array(select distinct wa_kanon(p.wa) from owner_du_cocok c join pendaftaran p on lower(p.email) = lower(c.peserta_email) and p.dihapus_at is null
                 where c.bukti_id = b.id) ws
    from owner_du_bukti b where b.kepastian = 'pasti' and b.tanggal between p_mulai and p_akhir
  ),
  ulang as (
    select d.nama, d.nominal::bigint nominal, d.tgl, d.kelas, d.durasi, 'Log Deal Maker'::text via
    from dml d join asal a on a.w = d.w and a.pic = p_email and d.tgl > a.tgl
    where d.ulang and d.tgl between p_mulai and p_akhir
    union all
    select w.nama, w.nominal, w.tgl, w.kelas, w.durasi,
           -- closing pertamanya tidak ada di log: Deal Maker asal diambil dari data peserta
           case when a.pic is not null and w.tgl > a.tgl then 'Website' else 'Website, asal dari data peserta' end
    from web w left join pendaftaran o on o.id = w.daftar_ulang_dari left join asal a on a.w = w.w
    where w.ulang and w.tgl between p_mulai and p_akhir
      and case when a.pic is not null and w.tgl > a.tgl then a.pic else lower(nullif(trim(o.dealmaker_email), '')) end = p_email
    union all
    select b.nama, coalesce(b.nominal, 0), b.tgl, b.kelas, b.durasi, 'Bukti transfer'
    from bukti b
    where exists (select 1 from asal a where a.w = any(b.ws) and a.pic = p_email and b.tgl > a.tgl)
      and not exists (select 1 from web w where w.ulang and w.w = any(b.ws) and w.nominal = b.nominal and abs(w.tgl - b.tgl) <= 14)
      and not exists (select 1 from dml d where d.ulang and d.w = any(b.ws) and d.nominal = b.nominal and abs(d.tgl - b.tgl) <= 14)
  ),
  -- Daftar ulang yang diproses Deal Maker ini tetapi closing pertamanya tidak tercatat: tidak dihitung, hanya diberitahukan
  tanpa_asal as (
    select d.nominal::bigint nominal from dml d
    where d.ulang and d.pic = p_email and d.tgl between p_mulai and p_akhir
      and not exists (select 1 from asal a where a.w = d.w and a.pic is not null and a.tgl < d.tgl)
    union all
    select w.nominal from web w left join pendaftaran o on o.id = w.daftar_ulang_dari
    where w.ulang and w.pic = p_email and w.tgl between p_mulai and p_akhir and nullif(trim(o.dealmaker_email), '') is null
      and not exists (select 1 from asal a where a.w = w.w and a.pic is not null and a.tgl < w.tgl)
  ),
  baru as (
    select nama, nominal::bigint nominal, tgl, kelas, durasi, 'Log Deal Maker'::text via from dml where not ulang and pic = p_email and tgl between p_mulai and p_akhir
    union all
    select nama, nominal, tgl, kelas, durasi, 'Website' from web where not ulang and pic = p_email and tgl between p_mulai and p_akhir
  )
  select json_build_object(
    'baru', (select json_build_object('total', count(*), 'nominal', coalesce(sum(x.nominal), 0), 'baris',
               coalesce(json_agg(json_build_object('nama', x.nama, 'nominal', x.nominal, 'tanggal', x.tgl, 'kelas', x.kelas, 'durasi', x.durasi, 'via', x.via) order by x.tgl desc, x.nama), '[]'::json)) from baru x),
    'ulang', (select json_build_object('total', count(*), 'nominal', coalesce(sum(x.nominal), 0), 'baris',
               coalesce(json_agg(json_build_object('nama', x.nama, 'nominal', x.nominal, 'tanggal', x.tgl, 'kelas', x.kelas, 'durasi', x.durasi, 'via', x.via) order by x.tgl desc, x.nama), '[]'::json)) from ulang x),
    'tanpa_asal', (select json_build_object('total', count(*), 'nominal', coalesce(sum(nominal), 0)) from tanpa_asal)
  ) into hasil;
  return hasil;
end $function$;

create or replace function public.dm_omset_rincian(p_mulai date, p_akhir date, p_email text default null)
returns json language plpgsql stable security definer set search_path to 'public' as $function$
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
end $function$;

-- Rentang masa trial menurut kesepakatan mukafaah yang sudah ditandatangani staf. Trial berakhir lebih cepat bila ada kesepakatan
-- mukafaah sesudahnya yang pernah disahkan (atau trial baru yang sudah ditandatangani), juga bila kesepakatan itu kini sudah diganti lagi.
-- Trial yang berstatus "dibatalkan" karena diganti kesepakatan lain tetap diingat.
create or replace function public._dm_trial(p_email text)
returns table (mulai date, selesai date, gaji int, disahkan boolean) language sql stable security definer set search_path to 'public' as $function$
  select coalesce(nullif(k.syarat ->> 'mulai', '')::date, (k.dibuat_at at time zone 'Asia/Jakarta')::date),
         least(coalesce(nullif(k.syarat ->> 'selesai', '')::date, 'infinity'::date), t.ganti - 1),
         nullif(k.syarat ->> 'gaji', '')::int, k.status = 'berlaku'
  from kesepakatan k
  cross join lateral (
    select min(coalesce(nullif(n.syarat ->> 'mulai', '')::date, (n.dibuat_at at time zone 'Asia/Jakarta')::date))
             filter (where n.owner_setuju_at is not null or (n.syarat ->> 'status' = 'trial' and n.staf_setuju_at is not null)) ganti,
           count(*) ada
    from kesepakatan n where n.email = k.email and n.jenis = 'mukafaah' and n.id > k.id
  ) t
  where lower(k.email) = lower(p_email) and k.jenis = 'mukafaah' and k.syarat ->> 'status' = 'trial'
    and (k.status in ('diisi', 'berlaku') or (k.status = 'dibatalkan' and k.staf_setuju_at is not null and t.ada > 0));
$function$;

create or replace function public._bonus_dm_baris(p_email text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare
  hari date := (now() at time zone 'Asia/Jakarta')::date;
  em text := lower(p_email); hasil jsonb := '[]'::jsonb; o jsonb; b public.bonus_dm_bayar;
  m date; a date; v_awal date; v_baru bigint; v_ulang bigint; v_target int; v_persen int;
  k_target bigint; k_bonus int; k_rate numeric;
begin
  -- Angka dari kesepakatan bonus masing-masing; bila belum ada, angka standar.
  select nullif(k.syarat ->> 'target_omzet', '')::bigint, nullif(k.syarat ->> 'bonus', '')::int, nullif(k.syarat ->> 'bonus_persen', '')::numeric
    into k_target, k_bonus, k_rate
    from kesepakatan k where lower(k.email) = em and k.jenis = 'bonus' and k.status in ('berlaku', 'diisi') order by k.status = 'berlaku' desc, k.id desc limit 1;
  k_target := coalesce(nullif(k_target, 0), 17000000); k_bonus := coalesce(k_bonus, 1500000); k_rate := coalesce(k_rate, 1);
  for m in select g::date from generate_series(timestamp '2026-12-10', hari::timestamp, interval '1 month') g order by 1 desc loop
    a := (m + interval '1 month' - interval '1 day')::date;
    select * into b from bonus_dm_bayar x where x.email = em and x.mulai = m;
    if found then
      hasil := hasil || jsonb_build_object('jenis', 'dm', 'mulai', m, 'awal', b.awal, 'akhir', a, 'berjalan', false, 'baru', b.omset_baru, 'ulang', b.omset_ulang,
        'omset', b.omset_baru + b.omset_ulang, 'batas', b.batas, 'rate', b.rate, 'target', b.target, 'persen', b.jumlah - b.target, 'jumlah', b.jumlah,
        'dibayar_tgl', b.dibayar_tgl, 'path', b.path);
      continue;
    end if;
    select greatest(m, coalesce(max(t.selesai) + 1, m)) into v_awal from _dm_trial(em) t where t.mulai <= a and t.selesai >= m and t.selesai < a;
    if exists (select 1 from _dm_trial(em) t where t.mulai <= a and t.selesai >= a) then continue; end if; /* sampai akhir periode masih trial */
    o := public._dm_omset(v_awal, a, em)::jsonb;
    v_baru := (o #>> '{baru,nominal}')::bigint; v_ulang := (o #>> '{ulang,nominal}')::bigint;
    v_target := case when v_baru >= k_target then k_bonus else 0 end;
    v_persen := round((v_baru + v_ulang) * k_rate / 100)::int;
    hasil := hasil || jsonb_build_object('jenis', 'dm', 'mulai', m, 'awal', v_awal, 'akhir', a, 'berjalan', a >= hari, 'baru', v_baru, 'ulang', v_ulang,
      'omset', v_baru + v_ulang, 'batas', k_target, 'rate', k_rate, 'target', v_target, 'persen', v_persen,
      'jumlah', v_target + v_persen, 'tanpa_asal', o -> 'tanpa_asal', 'dibayar_tgl', null, 'path', null);
  end loop;
  return hasil;
end $function$;

-- Satu data rusak tidak boleh mematikan seluruh halaman gaji; kegagalan ditandai, bukan disembunyikan.
create or replace function public._bonus_dm_aman(p_email text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  return jsonb_build_object('baris', public._bonus_dm_baris(p_email), 'gagal', false);
exception when others then
  raise warning 'Bonus Deal Maker % gagal dihitung: %', p_email, sqlerrm;
  return jsonb_build_object('baris', '[]'::jsonb, 'gagal', true);
end $function$;

revoke execute on function public._dm_omset(date, date, text), public._dm_trial(text), public._bonus_dm_baris(text), public._bonus_dm_aman(text) from public, anon, authenticated;

create or replace function public.staf_gaji_saya(p_lihat text default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare
  em text := lower(coalesce(auth.jwt() ->> 'email', ''));
  t text := lower(btrim(coalesce(p_lihat, '')));
  hari date := (now() at time zone 'Asia/Jakarta')::date;
  s public.staf; trial jsonb; dm jsonb := '[]'::jsonb; aman jsonb;
begin
  if t <> '' and t <> em then
    if not public.staf_owner(em) then raise exception 'Data ini hanya untuk yang bersangkutan dan Pembina.'; end if;
    em := t;
  end if;
  select * into s from staf where lower(email) = em and aktif;
  if s.email is null then raise exception 'Halaman ini khusus tim admin.'; end if;
  if s.peran = 'dealmaker' then
    select jsonb_build_object('gaji', x.gaji, 'selesai', case when x.selesai < 'infinity' then x.selesai end, 'disahkan', x.disahkan) into trial
      from _dm_trial(s.email) x where hari between x.mulai and x.selesai order by x.disahkan desc, x.selesai desc limit 1;
    aman := public._bonus_dm_aman(s.email); dm := aman -> 'baris';
  end if;
  return jsonb_build_object('nama', s.nama, 'peran', s.peran, 'gaji', s.gaji_bulanan, 'trial', trial,
    'bonus_dm', case when trial is null then (select x from jsonb_array_elements(dm) x where (x ->> 'berjalan')::boolean limit 1) end,
    'bonus_gagal', coalesce((aman ->> 'gagal')::boolean, false),
    'bonus_dm_lalu', coalesce((select jsonb_agg(x order by x ->> 'mulai' desc) from jsonb_array_elements(dm) x where not (x ->> 'berjalan')::boolean), '[]'::jsonb),
    'riwayat_gaji', coalesce((select jsonb_agg(jsonb_build_object('bulan', g.bulan, 'jumlah', g.jumlah, 'status', g.status, 'dibayar_tgl', g.dibayar_tgl) order by g.bulan desc)
                              from gaji_staf_bayar g where g.email = s.email), '[]'::jsonb),
    'bonus', case when s.peran = 'aftersales' then public._bonus_baris(s.email) else '[]'::jsonb end);
end $function$;

create or replace function public.keu_bonus_daftar()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email', s.email, 'nama', s.nama, 'gagal', coalesce((d.x ->> 'gagal')::boolean, false),
                     'bonus', coalesce(d.x -> 'baris', public._bonus_baris(s.email))) order by s.nama)
                   from staf s cross join lateral (select case when s.peran = 'dealmaker' then public._bonus_dm_aman(s.email) end x) d where s.aktif and s.peran in ('aftersales', 'dealmaker')), '[]'::jsonb);
end $function$;

-- p_jumlah = angka yang dilihat Finance saat mentransfer; kalau omset sudah berubah, ditolak supaya dicek ulang.
create or replace function public.keu_bonus_bayar(p_email text, p_mulai date, p_jumlah integer, p_path text, p_tgl date)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare s public.staf; v_akhir date; v_omset bigint; v_jumlah int; b jsonb; hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  select * into s from staf where email = lower(p_email) and aktif and peran in ('aftersales', 'dealmaker');
  if s.email is null then raise exception 'Bonus ini khusus After Sales dan Deal Maker.'; end if;
  if p_mulai is null or extract(day from p_mulai) <> 10 or p_mulai < date '2026-11-10' then raise exception 'Siklus tidak dikenal.'; end if;
  v_akhir := (p_mulai + interval '1 month' - interval '1 day')::date;
  if v_akhir >= hari then raise exception 'Siklus ini belum selesai.'; end if;
  if p_tgl is null or p_tgl > hari or p_tgl <= v_akhir then raise exception 'Tanggal transfer tidak wajar.'; end if;
  if split_part(p_path, '/', 1) <> 'bonus' or split_part(p_path, '/', 2) <> s.email
     or not exists (select 1 from storage.objects o where o.bucket_id = 'bukti-gaji' and o.name = p_path) then
    raise exception 'Bukti transfer belum terunggah.';
  end if;

  if s.peran = 'dealmaker' then
    if exists (select 1 from bonus_dm_bayar where email = s.email and mulai = p_mulai) then raise exception 'Bonus periode ini sudah dicatat.'; end if;
    select x into b from jsonb_array_elements(public._bonus_dm_baris(s.email)) x where (x ->> 'mulai')::date = p_mulai;
    if b is null then raise exception 'Tidak ada bonus untuk periode ini (belum dimulai atau masih masa trial).'; end if;
    v_jumlah := (b ->> 'jumlah')::int;
    if v_jumlah <= 0 then raise exception 'Tidak ada omset di periode ini, bonus tidak cair.'; end if;
    if v_jumlah is distinct from p_jumlah then raise exception 'Angka bonus berubah. Muat ulang, lalu cocokkan lagi.'; end if;
    insert into bonus_dm_bayar (email, mulai, awal, akhir, omset_baru, omset_ulang, batas, rate, target, jumlah, path, dibayar_tgl, oleh)
    values (s.email, p_mulai, (b ->> 'awal')::date, v_akhir, (b ->> 'baru')::bigint, (b ->> 'ulang')::bigint, (b ->> 'batas')::bigint, (b ->> 'rate')::numeric, (b ->> 'target')::int, v_jumlah, p_path, p_tgl, lower(auth.jwt() ->> 'email'));
  else
    if exists (select 1 from bonus_staf_bayar where mulai = p_mulai) then raise exception 'Bonus siklus ini sudah dicatat.'; end if;
    v_omset := public._omset_total(p_mulai, v_akhir);
    v_jumlah := round(v_omset * 0.01)::int;
    if v_omset <= public._batas_bonus(p_mulai) then raise exception 'Omset siklus ini tidak melewati batas, bonus tidak cair.'; end if;
    if v_jumlah is distinct from p_jumlah then raise exception 'Angka bonus berubah. Muat ulang, lalu cocokkan lagi.'; end if;
    insert into bonus_staf_bayar (email, mulai, akhir, omset, batas, jumlah, path, dibayar_tgl, oleh)
    values (s.email, p_mulai, v_akhir, v_omset, public._batas_bonus(p_mulai), v_jumlah, p_path, p_tgl, lower(auth.jwt() ->> 'email'));
  end if;
  insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values (case when s.peran = 'dealmaker' then 'bonus_deal_maker' else 'bonus_after_sales' end, 'Bonus sudah ditransfer',
          'Siklus ' || to_char(p_mulai, 'DD/MM') || ' sampai ' || to_char(v_akhir, 'DD/MM') || ' · Rp' || replace(to_char(v_jumlah, 'FM999,999,999'), ',', '.'),
          p_mulai::text, s.email, '/gaji');
end $function$;

-- Salah centang: hanya Pembina yang bisa membatalkan.
create or replace function public.keu_bonus_batal(p_email text, p_mulai date)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina yang bisa membatalkan.'; end if;
  delete from bonus_staf_bayar where email = lower(p_email) and mulai = p_mulai;
  delete from bonus_dm_bayar where email = lower(p_email) and mulai = p_mulai;
end $function$;

create or replace function public._boleh_lihat_bukti_gaji(p_path text)
returns boolean language sql stable security definer set search_path to 'public' as $function$
  select public._boleh_keuangan()
      or exists (select 1 from public.mukafaah_bukti b where b.path = p_path and lower(b.pengajar_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      or exists (select 1 from public.pengembalian_dana k where k.path = p_path and lower(k.pengajar_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      or exists (select 1 from public.bonus_staf_bayar s where s.path = p_path and s.email = lower(coalesce(auth.jwt() ->> 'email', '')))
      or exists (select 1 from public.bonus_dm_bayar d where d.path = p_path and d.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$function$;
