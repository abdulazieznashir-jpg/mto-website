-- Aturan jam paten (jam inti) pada absen per sesi.
--   1. Jam paten wajib hadir. Tidak bisa hadir di sesi jam paten: wajib izin (izin_sesi), diajukan sebelum sesi dimulai.
--   2. Terlambat di sesi jam paten: wajib izin (izin_telat). Keterlambatan tetap tercatat; bedanya "izin disetujui" atau "tanpa izin".
--   3. Boleh mulai lebih awal sampai 60 menit sebelum sesi. Sesi di luar jam paten tercatat kerja tambahan (bukan lembur).
-- Mengikuti praktik umum flexitime dan sistem absensi: jam inti wajib hadir, ketidakhadiran di jam inti butuh persetujuan
-- sebelumnya; selisih waktu dicatat per segmen (sesi), bukan per hari; status dibedakan antara izin (excused) dan tanpa izin (unexcused).
-- Pengajuan izin sesi yang diajukan setelah sesi mulai (tetapi belum berakhir) tetap diterima dan ditandai "menyusul" untuk Pembina.
-- Status sesi (dihitung di server): awal, tepat, telat, telat_izin, izin, izin_menunggu, alpa, tambahan, atau null (belum bisa dinilai).

alter table public.pengajuan_absen add column if not exists sesi_no smallint references public.sesi_kerja(no);
alter table public.pengajuan_absen drop constraint if exists pengajuan_absen_jenis_check;
alter table public.pengajuan_absen add constraint pengajuan_absen_jenis_check
  check (jenis in ('izin', 'sakit', 'cuti', 'koreksi_masuk', 'koreksi_pulang', 'izin_sesi', 'izin_telat'));
create unique index if not exists pengajuan_izin_sesi_unik on public.pengajuan_absen (email, tanggal_mulai, sesi_no)
  where jenis in ('izin_sesi', 'izin_telat') and status in ('menunggu', 'disetujui');

-- Apakah sesi p_no wajib (jam paten) bagi staf pada tanggal d. Tanpa jam paten tersimpan, semua sesi dianggap wajib.
-- Hari libur rutin tidak ada sesi wajib.
create or replace function public.sesi_wajib(p_email text, d date, p_no smallint)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce((
    select (not (extract(isodow from d)::smallint = any(s.libur_rutin)))
       and (coalesce(s.jam_paten, '{}'::jsonb) = '{}'::jsonb
            or coalesce(s.jam_paten -> extract(isodow from d)::int::text, '[]'::jsonb) @> to_jsonb(p_no))
    from public.staf s where s.email = p_email), false)
$$;

create or replace function public.sesi_status(p_wajib boolean, p_masuk timestamptz, p_selisih integer, p_tol integer,
                                              p_selesai_lewat boolean, p_izin_sesi text, p_izin_telat text, p_izin_hari boolean)
returns text
language sql
immutable
set search_path to 'public'
as $$
  select case
    when p_masuk is not null and not coalesce(p_wajib, false) then 'tambahan'
    when p_masuk is not null then
      case when p_selisih is null then 'tepat'
           when p_selisih < -coalesce(p_tol, 5) then 'awal'
           when p_selisih <= coalesce(p_tol, 5) then 'tepat'
           when p_izin_telat = 'disetujui' then 'telat_izin'
           else 'telat' end
    when not coalesce(p_wajib, false) then null
    when p_izin_sesi = 'disetujui' or coalesce(p_izin_hari, false) then 'izin'
    when p_izin_sesi = 'menunggu' then 'izin_menunggu'
    when p_selesai_lewat then 'alpa'
    else null end
$$;

create or replace function public.pengajuan_json(p public.pengajuan_absen)
returns json
language sql
stable
set search_path to 'public'
as $$
  select json_build_object('id', p.id, 'email', p.email, 'nama', (select s.nama from public.staf s where s.email = p.email),
    'jenis', p.jenis, 'tanggal_mulai', p.tanggal_mulai, 'tanggal_selesai', p.tanggal_selesai, 'jam', to_char(p.jam, 'HH24:MI'),
    'alasan', p.alasan, 'pengganti', p.pengganti, 'tugas_diserahkan', p.tugas_diserahkan, 'status', p.status,
    'catatan_owner', p.catatan_owner, 'dibuat_at', p.dibuat_at, 'diputus_at', p.diputus_at,
    'sesi_no', p.sesi_no,
    'sesi_nama', (select k.nama from public.sesi_kerja k where k.no = p.sesi_no),
    'menyusul', (select p.dibuat_at > public.sesi_ts(p.tanggal_mulai, k.mulai) from public.sesi_kerja k where k.no = p.sesi_no))
$$;

-- Sesi satu hari untuk satu staf: jadwal, kehadiran, izin, dan status akhir tiap sesi.
create or replace function public.sesi_json(p_email text, d date)
returns json
language sql
stable
security definer
set search_path to 'public'
as $$
  with s as (select coalesce(jam_paten, '{}'::jsonb) jp, coalesce(libur_rutin, '{}'::smallint[]) libur, coalesce(toleransi_menit, 5)::int tol
             from public.staf where email = p_email),
  hari as (select coalesce((select jp -> extract(isodow from d)::int::text from s), '[]'::jsonb) paten,
                  coalesce((select jp <> '{}'::jsonb from s), false) punya,
                  coalesce((select extract(isodow from d)::smallint = any(libur) from s), false) libur,
                  coalesce((select tol from s), 5) tol),
  izinhari as (select exists (select 1 from public.absensi_staf z where z.email = p_email and z.tanggal = d
                              and z.kode in ('I', 'S', 'C') and z.masuk_at is null) ada)
  select json_build_object(
    'tanggal', d,
    'sekarang', now(),
    'punya_paten', (select punya from hari),
    'libur', (select libur from hari),
    'toleransi', (select tol from hari),
    'total_menit', coalesce((select round(sum(extract(epoch from (coalesce(a.keluar_at, now()) - a.masuk_at))) / 60)::int
                             from public.absensi_sesi a where a.email = p_email and a.tanggal = d), 0),
    'sesi', coalesce((
      select json_agg(json_build_object(
        'no', k.no, 'nama', k.nama,
        'mulai', to_char(k.mulai, 'HH24:MI'), 'selesai', to_char(k.selesai, 'HH24:MI'),
        'paten', (select paten from hari) @> to_jsonb(k.no),
        'wajib', w.wajib,
        'masuk_at', a.masuk_at, 'keluar_at', a.keluar_at, 'keluar_otomatis', coalesce(a.keluar_otomatis, false),
        'selisih_masuk_menit', a.selisih_masuk_menit,
        'izin_sesi', w.izin_sesi, 'izin_telat', w.izin_telat, 'izin_hari', (select ada from izinhari),
        'status', public.sesi_status(w.wajib, a.masuk_at, a.selisih_masuk_menit, (select tol from hari),
                                     now() > public.sesi_ts(d, k.selesai), w.izin_sesi, w.izin_telat, (select ada from izinhari))
      ) order by k.no)
      from public.sesi_kerja k
      left join public.absensi_sesi a on a.sesi_no = k.no and a.email = p_email and a.tanggal = d
      cross join lateral (select
          ((not (select libur from hari)) and ((not (select punya from hari)) or (select paten from hari) @> to_jsonb(k.no))) as wajib,
          (select p.status from public.pengajuan_absen p where p.email = p_email and p.jenis = 'izin_sesi' and p.tanggal_mulai = d
             and p.sesi_no = k.no and p.status in ('menunggu', 'disetujui') order by (p.status = 'disetujui') desc limit 1) as izin_sesi,
          (select p.status from public.pengajuan_absen p where p.email = p_email and p.jenis = 'izin_telat' and p.tanggal_mulai = d
             and p.sesi_no = k.no and p.status in ('menunggu', 'disetujui') order by (p.status = 'disetujui') desc limit 1) as izin_telat) w
      where k.aktif
    ), '[]'::json)
  )
$$;

-- Staf mengajukan: parameter baru p_sesi untuk izin per sesi (izin_sesi = tidak hadir, izin_telat = akan terlambat).
drop function if exists public.pengajuan_buat(text, date, date, text, text, text, text);
create or replace function public.pengajuan_buat(p_jenis text, p_mulai date, p_selesai date, p_jam text, p_alasan text,
                                                 p_pengganti text default null, p_tugas text default null, p_sesi smallint default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  v_selesai date := coalesce(p_selesai, p_mulai);
  v_jam time;
  v_alasan text := nullif(btrim(coalesce(p_alasan, '')), '');
  a public.absensi_staf;
  baru public.pengajuan_absen;
  k public.sesi_kerja;
begin
  if not exists (select 1 from public.staf where email = me and aktif) then raise exception 'Akun ini tidak terdaftar sebagai staf'; end if;
  if p_jenis not in ('izin', 'sakit', 'cuti', 'koreksi_masuk', 'koreksi_pulang', 'izin_sesi', 'izin_telat') then raise exception 'Jenis pengajuan tidak dikenal'; end if;
  if p_mulai is null then raise exception 'Tanggal wajib diisi'; end if;
  if v_alasan is null then raise exception 'Alasan wajib diisi'; end if;
  if p_mulai < d - 7 then raise exception 'Pengajuan paling jauh 7 hari ke belakang. Hubungi Owner untuk tanggal yang lebih lama'; end if;
  if p_jenis in ('izin_sesi', 'izin_telat') then
    -- Izin per sesi jam paten: tidak hadir di sesi itu, atau akan terlambat. Diajukan sebelum sesi dimulai.
    -- Bila sesi sudah mulai tetapi belum berakhir, pengajuan masih diterima dan ditandai "menyusul" untuk diputuskan Pembina.
    v_selesai := p_mulai;
    if p_sesi is null then raise exception 'Pilih sesinya'; end if;
    select * into k from public.sesi_kerja where no = p_sesi and aktif;
    if not found then raise exception 'Sesi tidak ditemukan'; end if;
    if p_mulai < d then raise exception 'Izin sesi hanya untuk hari ini atau hari berikutnya. Untuk hari yang sudah lewat, hubungi Pembina'; end if;
    if p_mulai > d + 14 then raise exception 'Izin sesi paling jauh 14 hari ke depan'; end if;
    if now() > public.sesi_ts(p_mulai, k.selesai) then raise exception 'Sesi % sudah berakhir pukul %', k.nama, to_char(k.selesai, 'HH24.MI'); end if;
    if not public.sesi_wajib(me, p_mulai, p_sesi) then
      raise exception 'Sesi % bukan jam paten Anda pada hari itu, jadi tidak perlu izin', k.nama;
    end if;
    if exists (select 1 from public.absensi_sesi where email = me and tanggal = p_mulai and sesi_no = p_sesi) then
      raise exception 'Sesi % sudah Anda mulai, izin tidak diperlukan', k.nama;
    end if;
    if exists (select 1 from public.pengajuan_absen x where x.email = me and x.status in ('menunggu', 'disetujui')
               and x.jenis in ('izin', 'sakit', 'cuti') and p_mulai between x.tanggal_mulai and x.tanggal_selesai) then
      raise exception 'Tanggal itu sudah tercakup izin/sakit/cuti satu hari penuh';
    end if;
    if exists (select 1 from public.pengajuan_absen x where x.email = me and x.status in ('menunggu', 'disetujui')
               and x.jenis in ('izin_sesi', 'izin_telat') and x.tanggal_mulai = p_mulai and x.sesi_no = p_sesi) then
      raise exception 'Sudah ada pengajuan izin untuk sesi % pada tanggal itu', k.nama;
    end if;
  elsif p_jenis in ('izin', 'sakit', 'cuti') then
    if v_selesai < p_mulai then raise exception 'Tanggal selesai tidak boleh sebelum tanggal mulai'; end if;
    if v_selesai - p_mulai > 30 then raise exception 'Satu pengajuan paling lama 31 hari'; end if;
    if exists (select 1 from public.pengajuan_absen x where x.email = me and x.status in ('menunggu', 'disetujui')
               and x.jenis in ('izin', 'sakit', 'cuti') and x.tanggal_mulai <= v_selesai and x.tanggal_selesai >= p_mulai) then
      raise exception 'Sudah ada pengajuan izin/sakit/cuti pada tanggal tersebut';
    end if;
  else
    v_selesai := p_mulai;
    if p_mulai > d then raise exception 'Koreksi hanya untuk hari ini atau hari yang sudah lewat'; end if;
    v_jam := nullif(btrim(coalesce(p_jam, '')), '')::time;
    if v_jam is null then raise exception 'Jam yang benar wajib diisi'; end if;
    if ((p_mulai + v_jam) at time zone 'Asia/Jakarta') > now() + interval '5 minutes' then raise exception 'Jam koreksi tidak boleh di masa depan'; end if;
    select * into a from public.absensi_staf where email = me and tanggal = p_mulai;
    if p_jenis = 'koreksi_pulang' and (a.email is null or a.masuk_at is null) then
      raise exception 'Belum ada absen masuk di tanggal itu. Ajukan koreksi absen masuk dulu';
    end if;
    if exists (select 1 from public.pengajuan_absen x where x.email = me and x.status = 'menunggu' and x.jenis = p_jenis and x.tanggal_mulai = p_mulai) then
      raise exception 'Koreksi untuk tanggal itu masih menunggu persetujuan';
    end if;
  end if;
  insert into public.pengajuan_absen (email, jenis, tanggal_mulai, tanggal_selesai, jam, alasan, pengganti, tugas_diserahkan, sesi_no)
  values (me, p_jenis, p_mulai, v_selesai, v_jam, v_alasan, nullif(btrim(coalesce(p_pengganti, '')), ''), nullif(btrim(coalesce(p_tugas, '')), ''),
          case when p_jenis in ('izin_sesi', 'izin_telat') then p_sesi end)
  returning * into baru;
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values ('pengajuan_absen', 'Pengajuan absen baru',
          coalesce((select nama from public.staf where email = me), me) || ' · ' || replace(p_jenis, '_', ' ') || ' · ' || to_char(p_mulai, 'DD Mon'),
          baru.id::text, 'abdulaziez.nashir@gmail.com');
  return public.pengajuan_json(baru);
end
$function$;

-- Owner memutuskan: izin per sesi tidak menulis absensi harian; statusnya dibaca langsung oleh sesi_json.
create or replace function public.pengajuan_putus(p_id bigint, p_setuju boolean, p_catatan text default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  p public.pengajuan_absen;
  s public.staf;
  a public.absensi_staf;
  hari date;
  kodeIzin text;
  ts timestamptz;
  target timestamptz;
begin
  if not public.staf_owner(me) then raise exception 'Hanya Owner yang bisa memutuskan pengajuan'; end if;
  select * into p from public.pengajuan_absen where id = p_id for update;
  if not found then raise exception 'Pengajuan tidak ditemukan'; end if;
  if p.status <> 'menunggu' then raise exception 'Pengajuan ini sudah diputuskan atau dibatalkan'; end if;
  update public.pengajuan_absen set status = case when p_setuju then 'disetujui' else 'ditolak' end,
    catatan_owner = nullif(btrim(coalesce(p_catatan, '')), ''), diputus_at = now(), diputus_oleh = me
  where id = p_id;
  if p_setuju then
    select * into s from public.staf where email = p.email;
    if p.jenis in ('izin_sesi', 'izin_telat') then
      null;   -- status sesi dibaca langsung dari pengajuan yang disetujui (lihat sesi_json)
    elsif p.jenis in ('izin', 'sakit', 'cuti') then
      kodeIzin := case p.jenis when 'izin' then 'I' when 'sakit' then 'S' else 'C' end;
      for hari in select generate_series(p.tanggal_mulai, p.tanggal_selesai, interval '1 day')::date loop
        insert into public.absensi_staf (email, tanggal, kode, catatan)
        values (p.email, hari, kodeIzin, initcap(p.jenis) || ' disetujui: ' || p.alasan)
        on conflict (email, tanggal) do update set kode = excluded.kode, catatan = excluded.catatan
          where public.absensi_staf.masuk_at is null;
      end loop;
    else
      ts := (p.tanggal_mulai + p.jam) at time zone 'Asia/Jakarta';
      select * into a from public.absensi_staf where email = p.email and tanggal = p.tanggal_mulai;
      if p.jenis = 'koreksi_masuk' then
        insert into public.absensi_staf (email, tanggal, kode, masuk_at, jadwal_masuk, jadwal_pulang, toleransi_menit, selisih_masuk_menit, dikoreksi, catatan)
        values (p.email, p.tanggal_mulai, 'H', ts, s.jam_masuk, s.jam_pulang, s.toleransi_menit,
                case when s.jam_masuk is not null then round(extract(epoch from (ts - ((p.tanggal_mulai + s.jam_masuk) at time zone 'Asia/Jakarta'))) / 60)::integer end,
                true, 'Koreksi masuk: ' || p.alasan)
        on conflict (email, tanggal) do update set
          kode = 'H', masuk_at = ts, dikoreksi = true, catatan = excluded.catatan,
          jadwal_masuk = coalesce(public.absensi_staf.jadwal_masuk, excluded.jadwal_masuk),
          jadwal_pulang = coalesce(public.absensi_staf.jadwal_pulang, excluded.jadwal_pulang),
          toleransi_menit = coalesce(public.absensi_staf.toleransi_menit, excluded.toleransi_menit),
          selisih_masuk_menit = case when coalesce(public.absensi_staf.jadwal_masuk, excluded.jadwal_masuk) is not null
            then round(extract(epoch from (ts - ((p.tanggal_mulai + coalesce(public.absensi_staf.jadwal_masuk, excluded.jadwal_masuk)) at time zone 'Asia/Jakarta'))) / 60)::integer end;
      else
        if a.email is null or a.masuk_at is null then raise exception 'Belum ada absen masuk di tanggal itu'; end if;
        if ts <= a.masuk_at then ts := ts + interval '1 day'; end if;   -- shift lewat tengah malam
        if a.jadwal_pulang is not null then
          target := ((a.tanggal + a.jadwal_pulang) at time zone 'Asia/Jakarta')
            + case when a.jadwal_masuk is not null and a.jadwal_pulang <= a.jadwal_masuk then interval '1 day' else interval '0' end;
        end if;
        update public.absensi_staf set pulang_at = ts, dikoreksi = true,
          catatan = concat_ws(' · ', nullif(catatan, ''), 'Koreksi pulang: ' || p.alasan),
          selisih_pulang_menit = case when target is not null then round(extract(epoch from (ts - target)) / 60)::integer end
        where email = p.email and tanggal = p.tanggal_mulai;
      end if;
    end if;
  end if;
  return public.pengajuan_daftar('menunggu');
end
$function$;

-- Boleh mulai sesi sampai 60 menit lebih awal (sebelumnya 15 menit).
create or replace function public.sesi_masuk(p_no smallint)
returns json language plpgsql security definer set search_path to 'public' as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  k public.sesi_kerja;
begin
  if not exists (select 1 from public.staf where email = me and aktif and pakai_sesi) then
    raise exception 'Akun ini tidak memakai absen per sesi';
  end if;
  select * into k from public.sesi_kerja where no = p_no and aktif;
  if not found then raise exception 'Sesi tidak ditemukan'; end if;
  if now() < public.sesi_ts(d, k.mulai) - interval '60 minutes' then
    raise exception 'Sesi % baru bisa dimulai 60 menit sebelum %', k.nama, to_char(k.mulai, 'HH24.MI');
  end if;
  if now() > public.sesi_ts(d, k.selesai) then
    raise exception 'Sesi % sudah berakhir pukul %', k.nama, to_char(k.selesai, 'HH24.MI');
  end if;
  if exists (select 1 from public.absensi_sesi where email = me and tanggal = d and sesi_no = p_no) then
    raise exception 'Sesi % sudah diabsen hari ini', k.nama;
  end if;
  perform public.sesi_tutup_basi(me);
  -- Sesi lain yang masih berjalan ditutup sekarang (hanya satu sesi berjalan dalam satu waktu).
  update public.absensi_sesi set keluar_at = now(), keluar_otomatis = true
    where email = me and keluar_at is null;
  insert into public.absensi_sesi (email, tanggal, sesi_no, masuk_at, selisih_masuk_menit)
  values (me, d, p_no, now(), round(extract(epoch from (now() - public.sesi_ts(d, k.mulai))) / 60)::int);
  -- Mulai sesi pertama hari ini = absen masuk harian (rekap bulanan tetap jalan).
  if not exists (select 1 from public.absensi_staf where email = me and tanggal = d and masuk_at is not null) then
    perform public.absen_masuk();
  end if;
  return public.sesi_json(me, d);
end $$;

-- Rekap jam paten satu bulan. Owner: semua staf yang memakai sesi. Staf: hanya dirinya.
-- Hanya sesi yang sudah bisa dinilai (hari lewat, atau sesi hari ini yang sudah berakhir atau sudah diabsen).
create or replace function public.rekap_sesi_bulan(p_bulan date default null)
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  owner boolean := public.staf_owner(me);
  awal date := date_trunc('month', coalesce(p_bulan, public.hari_ini_wib()))::date;
  akhir date := (date_trunc('month', coalesce(p_bulan, public.hari_ini_wib())) + interval '1 month - 1 day')::date;
  hasil json;
begin
  if not owner and not exists (select 1 from public.staf where email = me and aktif) then
    raise exception 'Akun ini tidak terdaftar sebagai staf';
  end if;
  with baris as (
    select s.email, s.nama, s.urutan, g.d::date as tanggal, k.no, k.nama as sesi, a.selisih_masuk_menit as selisih,
           public.sesi_status(w.wajib, a.masuk_at, a.selisih_masuk_menit, s.toleransi_menit::int,
                              now() > public.sesi_ts(g.d::date, k.selesai), w.izin_sesi, w.izin_telat, w.izin_hari) as status,
           case when a.masuk_at is not null then round(extract(epoch from (coalesce(a.keluar_at, now()) - a.masuk_at)) / 60)::int end as menit
    from public.staf s
    cross join lateral generate_series(greatest(awal, s.mulai_absen), least(akhir, public.hari_ini_wib()), interval '1 day') g(d)
    cross join public.sesi_kerja k
    left join public.absensi_sesi a on a.email = s.email and a.tanggal = g.d::date and a.sesi_no = k.no
    cross join lateral (select
        public.sesi_wajib(s.email, g.d::date, k.no) as wajib,
        (select p.status from public.pengajuan_absen p where p.email = s.email and p.jenis = 'izin_sesi' and p.tanggal_mulai = g.d::date
           and p.sesi_no = k.no and p.status in ('menunggu', 'disetujui') order by (p.status = 'disetujui') desc limit 1) as izin_sesi,
        (select p.status from public.pengajuan_absen p where p.email = s.email and p.jenis = 'izin_telat' and p.tanggal_mulai = g.d::date
           and p.sesi_no = k.no and p.status in ('menunggu', 'disetujui') order by (p.status = 'disetujui') desc limit 1) as izin_telat,
        exists (select 1 from public.absensi_staf z where z.email = s.email and z.tanggal = g.d::date
                and z.kode in ('I', 'S', 'C') and z.masuk_at is null) as izin_hari) w
    where s.aktif and s.pakai_sesi and k.aktif and (owner or s.email = me)
  )
  select json_build_object('awal', awal, 'akhir', akhir, 'staf', coalesce((
    select json_agg(row_to_json(x) order by x.urutan) from (
      select b.urutan, b.email, b.nama,
        count(*) filter (where b.status in ('awal', 'tepat', 'telat', 'telat_izin', 'izin', 'izin_menunggu', 'alpa')) as wajib_dinilai,
        count(*) filter (where b.status in ('awal', 'tepat')) as tepat_waktu,
        count(*) filter (where b.status = 'awal') as lebih_awal,
        count(*) filter (where b.status = 'telat_izin') as telat_izin,
        count(*) filter (where b.status = 'telat') as telat,
        count(*) filter (where b.status = 'izin') as izin,
        count(*) filter (where b.status = 'izin_menunggu') as izin_menunggu,
        count(*) filter (where b.status = 'alpa') as alpa,
        count(*) filter (where b.status = 'tambahan') as tambahan,
        coalesce(sum(b.menit) filter (where b.status = 'tambahan'), 0) as menit_tambahan,
        coalesce(sum(b.selisih) filter (where b.status in ('telat', 'telat_izin')), 0) as menit_telat,
        coalesce(json_agg(json_build_object('tanggal', b.tanggal, 'sesi', b.sesi, 'status', b.status, 'selisih', b.selisih) order by b.tanggal, b.no)
                 filter (where b.status in ('telat', 'telat_izin', 'alpa', 'izin', 'izin_menunggu')), '[]'::json) as rincian
      from baris b group by b.urutan, b.email, b.nama
    ) x), '[]'::json)) into hasil;
  return hasil;
end
$function$;

revoke all on function public.sesi_wajib(text, date, smallint), public.sesi_status(boolean, timestamptz, integer, integer, boolean, text, text, boolean) from public, anon, authenticated;
revoke all on function public.pengajuan_buat(text, date, date, text, text, text, text, smallint) from public, anon;
grant execute on function public.pengajuan_buat(text, date, date, text, text, text, text, smallint) to authenticated;
revoke all on function public.rekap_sesi_bulan(date) from public, anon;
grant execute on function public.rekap_sesi_bulan(date) to authenticated;
