-- Tahap 2: tugas berkala muncul otomatis sesuai tanggal.
-- Patokan periode dari Logbook Admin MTO v2: G1 berakhir tgl 10 (periode baru mulai tgl 12),
-- G2 berakhir tgl 25 (periode baru mulai tgl 27). Contoh di Log 2026-12: "P76 G2, 27 Okt–25 Nov".
-- tenggat_hari = selisih hari dari hari terakhir periode (H). Contoh: H-1 = -1, H+1 = 1.
-- muncul_hari  = berapa hari sebelum tenggat tugas mulai tampil. Tugas tetap tampil 3 hari setelah tenggat
--                (ditandai lewat tenggat) bila belum selesai.
-- hari_minggu  = hari tenggat tugas mingguan (1 = Senin ... 7 = Minggu). Tugas mingguan tampil sepanjang pekan.
-- Status tugas berkala disimpan di tugas_log dengan tanggal = tanggal tenggat, jadi satu kali per kejadian.

alter table public.tugas_master
  add column if not exists tenggat_hari smallint,
  add column if not exists muncul_hari smallint not null default 1,
  add column if not exists hari_minggu smallint;

alter table public.tugas_master drop constraint if exists tugas_master_hari_minggu_check;
alter table public.tugas_master add constraint tugas_master_hari_minggu_check check (hari_minggu between 1 and 7);
alter table public.tugas_master drop constraint if exists tugas_master_muncul_check;
alter table public.tugas_master add constraint tugas_master_muncul_check check (muncul_hari between 0 and 7);

update public.tugas_master t set tenggat_hari = v.tg, muncul_hari = v.mn
from (values
  -- awal periode
  (20, -3, 2), (21, 0, 3), (22, 0, 1), (23, -1, 2), (24, 0, 2), (25, 1, 1), (26, -5, 2), (27, -3, 2),
  (28, 1, 1), (29, 2, 0), (30, 3, 1), (31, 4, 2),
  -- pertengahan periode (sekitar 15 hari setelah mulai)
  (32, 17, 2),
  -- akhir periode
  (33, -7, 1), (34, -10, 1), (35, -5, 0), (36, -3, 0), (37, -1, 0), (38, -5, 1), (39, -1, 0), (40, -2, 0),
  (41, 1, 0), (42, 1, 0), (43, 0, 0), (44, 0, 0), (45, 0, 0), (46, 1, 0), (47, 2, 0), (48, 2, 1), (49, 2, 2)
) as v(id, tg, mn)
where t.id = v.id;

update public.tugas_master t set hari_minggu = v.h
from (values (50, 5), (51, 1), (52, 1), (53, 5), (72, 5), (77, 5)) as v(id, h)
where t.id = v.id;

-- Kejadian tugas pada tanggal d: tanggal kunci (= tenggat), label kelompok, dan apakah tampil hari itu.
create or replace function public.tugas_jatuh(p_siklus text, p_tenggat smallint, p_muncul smallint, p_hari_minggu smallint, d date)
returns table (kunci date, kelompok text)
language plpgsql
immutable
set search_path to 'public'
as $function$
declare
  bln date;
  h date;
  t date;
  terbaik date;
  grup text;
  jarak integer;
  jarak_min integer := 99;
begin
  if p_siklus in ('harian', 'insidental') or p_siklus is null then
    kunci := d; kelompok := null; return next; return;
  end if;
  if p_siklus = 'mingguan' then
    kunci := d - (extract(isodow from d)::integer - 1) + (coalesce(p_hari_minggu, 5) - 1);
    kelompok := null; return next; return;
  end if;
  if p_tenggat is null then return; end if;
  for bln in select generate_series(date_trunc('month', d)::date - interval '2 month', date_trunc('month', d)::date + interval '1 month', interval '1 month')::date loop
    foreach h in array array[bln + 9, bln + 24] loop
      t := h + p_tenggat;
      if d between t - coalesce(p_muncul, 1) and t + 3 then
        jarak := abs(d - t);
        if jarak < jarak_min then
          jarak_min := jarak; terbaik := t;
          grup := case when extract(day from h) = 10 then 'G1' else 'G2' end;
        end if;
      end if;
    end loop;
  end loop;
  if terbaik is not null then kunci := terbaik; kelompok := grup; return next; end if;
end
$function$;

create or replace function public.tugas_untuk(p_email text, p_tanggal date)
returns json
language sql
stable
security definer
set search_path to 'public'
as $function$
  select coalesce(json_agg(json_build_object(
      'id', m.id, 'nama', m.nama, 'kategori', m.kategori, 'siklus', m.siklus, 'jenis', m.jenis,
      'keterangan', m.keterangan, 'sop', m.sop, 'bukti', m.bukti, 'pic_nama', m.pic_nama,
      'tenggat', case when m.siklus not in ('harian', 'insidental') then j.kunci end,
      'kelompok', j.kelompok,
      'lewat', (m.siklus not in ('harian', 'insidental') and p_tanggal > j.kunci and coalesce(l.status, '') not in ('Done', 'Skip')),
      'status', l.status, 'mulai_at', l.mulai_at, 'selesai_at', l.selesai_at, 'alasan', l.alasan
    ) order by case m.siklus when 'harian' then 1 when 'akhir_periode' then 2 when 'awal_periode' then 3
      when 'pertengahan_periode' then 4 when 'mingguan' then 5 else 6 end, j.kunci, m.id), '[]'::json)
  from public.tugas_master m
  cross join lateral public.tugas_jatuh(m.siklus, m.tenggat_hari, m.muncul_hari, m.hari_minggu, p_tanggal) j
  left join public.tugas_log l on l.tugas_id = m.id and l.tanggal = j.kunci and l.email = lower(p_email)
  where m.aktif and lower(p_email) = any(m.pic)
$function$;

create or replace function public.tugas_set_status(p_tugas integer, p_status text, p_alasan text default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  alasan text := nullif(btrim(coalesce(p_alasan, '')), '');
  m public.tugas_master;
  k date;
  r public.tugas_log;
begin
  if not exists (select 1 from public.staf where email = me and aktif) then
    raise exception 'Akun ini tidak terdaftar sebagai staf';
  end if;
  select * into m from public.tugas_master where id = p_tugas and aktif and me = any(pic);
  if not found then
    raise exception 'Tugas ini bukan tugas Anda';
  end if;
  select j.kunci into k from public.tugas_jatuh(m.siklus, m.tenggat_hari, m.muncul_hari, m.hari_minggu, d) j;
  if k is null then
    raise exception 'Tugas ini belum waktunya';
  end if;
  if p_status = 'reset' then
    delete from public.tugas_log where tugas_id = p_tugas and tanggal = k and email = me;
    return json_build_object('tugas_id', p_tugas, 'status', null);
  end if;
  if p_status not in ('Done', 'On Progress', 'Pending', 'Blocked', 'Skip') then
    raise exception 'Status tidak dikenal';
  end if;
  if p_status in ('Pending', 'Blocked') and alasan is null then
    raise exception 'Tulis alasannya dulu';
  end if;
  insert into public.tugas_log (tugas_id, tanggal, email, status, mulai_at, selesai_at, alasan)
  values (p_tugas, k, me, p_status,
          case when p_status = 'On Progress' then now() end,
          case when p_status = 'Done' then now() end,
          alasan)
  on conflict (tugas_id, tanggal, email) do update set
    status = excluded.status,
    mulai_at = case when excluded.status = 'On Progress' then coalesce(public.tugas_log.mulai_at, now()) else public.tugas_log.mulai_at end,
    selesai_at = case when excluded.status = 'Done' then now() else null end,
    alasan = excluded.alasan,
    diubah_at = now()
  returning * into r;
  return json_build_object('tugas_id', r.tugas_id, 'status', r.status, 'mulai_at', r.mulai_at, 'selesai_at', r.selesai_at, 'alasan', r.alasan);
end
$function$;

revoke all on function public.tugas_jatuh(text, smallint, smallint, smallint, date) from public, anon, authenticated;
