-- Tahap 2, temuan 2: rekap absen per sesi mencatat "alpa" terlalu banyak.
-- (a) Absen per sesi baru dipakai sejak 13 Desember 2026, tetapi rekap mulai dari staf.mulai_absen
--     (8 Desember untuk Deal Maker) sehingga 8-12 Desember dihitung alpa 5 sesi per hari.
--     staf.mulai_absen TIDAK diubah karena dipakai logbook absen harian; rekap sesi saja yang dibatasi.
-- (b) Sesi yang lupa dimulai tidak bisa dikoreksi sama sekali. Tambah pengajuan 'koreksi_sesi':
--     staf mengisi jam mulai yang benar (paling jauh 7 hari ke belakang, sesi sudah selesai, belum tercatat);
--     setelah Pembina setuju, sesi tercatat dengan jam itu (keterlambatan tetap dihitung dari jam itu).
-- (c) Tanda "diajukan setelah sesi dimulai" hanya untuk izin sesi, bukan koreksi.

alter table public.pengajuan_absen drop constraint pengajuan_absen_jenis_check;
alter table public.pengajuan_absen add constraint pengajuan_absen_jenis_check
  check (jenis = any (array['izin','sakit','cuti','koreksi_masuk','koreksi_pulang','izin_sesi','izin_telat','koreksi_sesi']));

create or replace function public.rekap_sesi_bulan(p_bulan date default null::date)
 returns json
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  owner boolean := public.staf_owner(me);
  awal date := date_trunc('month', coalesce(p_bulan, public.hari_ini_wib()))::date;
  akhir date := (date_trunc('month', coalesce(p_bulan, public.hari_ini_wib())) + interval '1 month - 1 day')::date;
  -- Hari pertama absen per sesi dipakai. Sebelum tanggal ini staf memakai absen harian.
  mulai_sesi constant date := date '2026-12-13';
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
    cross join lateral generate_series(greatest(awal, s.mulai_absen, mulai_sesi), least(akhir, public.hari_ini_wib()), interval '1 day') g(d)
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

create or replace function public.pengajuan_json(p pengajuan_absen)
 returns json
 language sql
 stable
 set search_path to 'public'
as $function$
  select json_build_object('id', p.id, 'email', p.email, 'nama', (select s.nama from public.staf s where s.email = p.email),
    'jenis', p.jenis, 'tanggal_mulai', p.tanggal_mulai, 'tanggal_selesai', p.tanggal_selesai, 'jam', to_char(p.jam, 'HH24:MI'),
    'alasan', p.alasan, 'pengganti', p.pengganti, 'tugas_diserahkan', p.tugas_diserahkan, 'status', p.status,
    'catatan_owner', p.catatan_owner, 'dibuat_at', p.dibuat_at, 'diputus_at', p.diputus_at,
    'sesi_no', p.sesi_no,
    'sesi_nama', (select k.nama from public.sesi_kerja k where k.no = p.sesi_no),
    'menyusul', case when p.jenis in ('izin_sesi', 'izin_telat') then
      (select p.dibuat_at > public.sesi_ts(p.tanggal_mulai, k.mulai) from public.sesi_kerja k where k.no = p.sesi_no) else false end)
$function$;

create or replace function public.pengajuan_buat(p_jenis text, p_mulai date, p_selesai date, p_jam text, p_alasan text, p_pengganti text default null::text, p_tugas text default null::text, p_sesi smallint default null::smallint)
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
  if p_jenis not in ('izin', 'sakit', 'cuti', 'koreksi_masuk', 'koreksi_pulang', 'izin_sesi', 'izin_telat', 'koreksi_sesi') then raise exception 'Jenis pengajuan tidak dikenal'; end if;
  if p_mulai is null then raise exception 'Tanggal wajib diisi'; end if;
  if v_alasan is null then raise exception 'Alasan wajib diisi'; end if;
  if p_mulai < d - 7 then raise exception 'Pengajuan paling jauh 7 hari ke belakang. Hubungi Owner untuk tanggal yang lebih lama'; end if;
  if p_jenis in ('izin_sesi', 'izin_telat') then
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
  elsif p_jenis = 'koreksi_sesi' then
    -- Lupa menekan Mulai sesi: ajukan jam mulai yang benar, berlaku setelah disetujui Pembina.
    v_selesai := p_mulai;
    if p_sesi is null then raise exception 'Pilih sesinya'; end if;
    if not exists (select 1 from public.staf where email = me and aktif and pakai_sesi) then
      raise exception 'Akun ini tidak memakai absen per sesi';
    end if;
    select * into k from public.sesi_kerja where no = p_sesi and aktif;
    if not found then raise exception 'Sesi tidak ditemukan'; end if;
    if p_mulai > d then raise exception 'Koreksi hanya untuk hari ini atau hari yang sudah lewat'; end if;
    if p_mulai < date '2026-12-13' then raise exception 'Absen per sesi baru dipakai sejak 13 Desember 2026'; end if;
    if now() <= public.sesi_ts(p_mulai, k.selesai) then
      raise exception 'Sesi % masih berjalan. Tekan Mulai sesi sekarang; keterlambatan tetap tercatat', k.nama;
    end if;
    v_jam := nullif(btrim(coalesce(p_jam, '')), '')::time;
    if v_jam is null then raise exception 'Jam mulai sesi yang benar wajib diisi'; end if;
    if v_jam < k.mulai - interval '60 minutes' or v_jam > k.selesai then
      raise exception 'Jam mulai sesi % harus antara % dan %', k.nama, to_char(k.mulai - interval '60 minutes', 'HH24.MI'), to_char(k.selesai, 'HH24.MI');
    end if;
    if exists (select 1 from public.absensi_sesi where email = me and tanggal = p_mulai and sesi_no = p_sesi) then
      raise exception 'Sesi % pada tanggal itu sudah tercatat', k.nama;
    end if;
    if exists (select 1 from public.pengajuan_absen x where x.email = me and x.status = 'menunggu'
               and x.jenis = 'koreksi_sesi' and x.tanggal_mulai = p_mulai and x.sesi_no = p_sesi) then
      raise exception 'Koreksi sesi % pada tanggal itu masih menunggu persetujuan', k.nama;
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
          case when p_jenis in ('izin_sesi', 'izin_telat', 'koreksi_sesi') then p_sesi end)
  returning * into baru;
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values ('pengajuan_absen', 'Pengajuan absen baru',
          coalesce((select nama from public.staf where email = me), me) || ' · ' || replace(p_jenis, '_', ' ') || ' · ' || to_char(p_mulai, 'DD Mon'),
          baru.id::text, 'abdulaziez.nashir@gmail.com');
  return public.pengajuan_json(baru);
end
$function$;

create or replace function public.pengajuan_putus(p_id bigint, p_setuju boolean, p_catatan text default null::text)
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
  k public.sesi_kerja;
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
      null;
    elsif p.jenis = 'koreksi_sesi' then
      -- Sesi tercatat dimulai pada jam yang diajukan; selesai dianggap di akhir jadwal sesi (ditandai lupa tekan selesai).
      select * into k from public.sesi_kerja where no = p.sesi_no;
      ts := public.sesi_ts(p.tanggal_mulai, p.jam);
      insert into public.absensi_sesi (email, tanggal, sesi_no, masuk_at, keluar_at, keluar_otomatis, selisih_masuk_menit)
      values (p.email, p.tanggal_mulai, p.sesi_no, ts, greatest(ts, public.sesi_ts(p.tanggal_mulai, k.selesai)), true,
              round(extract(epoch from (ts - public.sesi_ts(p.tanggal_mulai, k.mulai))) / 60)::int)
      on conflict (email, tanggal, sesi_no) do nothing;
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
        if ts <= a.masuk_at then ts := ts + interval '1 day'; end if;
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
