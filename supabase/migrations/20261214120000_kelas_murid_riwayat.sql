-- Riwayat murid per periode (murid aktif dan murid lama) + catatan sesi (absensi, capaian, nilai).
-- Murid lama tetap tersimpan sehingga guru dan Pembina bisa mengajak mereka kembali.

create table if not exists public.kelas_murid (
  id bigint generated always as identity primary key,
  pengajar_email text not null,
  peserta_email text not null,
  periode text not null,               -- contoh: P76, P78
  periode_label text,                  -- label asli dari data pendaftaran, contoh P77-3BLN-P79
  gelombang text,
  mulai date,
  program text,                        -- Tahsin, Ziyadah, Muroja'ah, Pra Tahsin
  kelas text,                          -- silver, gold, platinum
  status text not null default 'aktif' check (status in ('aktif','selesai')),
  level_awal text,                     -- capaian awal / juz saat mulai
  predikat text,                       -- predikat akhir periode (Mumtaz, Jayyid Jiddan, ...)
  target text,
  catatan text,
  wa text,
  domisili text,
  sumber text,
  dihubungi_at timestamptz,
  dibuat_at timestamptz not null default now(),
  unique (pengajar_email, peserta_email, periode)
);
alter table public.kelas_murid enable row level security;

create table if not exists public.catatan_sesi (
  id bigint generated always as identity primary key,
  kelas_id bigint not null references public.kelas_murid(id) on delete cascade,
  tanggal date not null,
  kehadiran text not null check (kehadiran in ('H','I','S','A')),
  capaian text,
  nilai smallint check (nilai between 1 and 100),
  dicatat_oleh text,
  dicatat_at timestamptz not null default now(),
  unique (kelas_id, tanggal)
);
alter table public.catatan_sesi enable row level security;
create index if not exists catatan_sesi_kelas_idx on public.catatan_sesi(kelas_id, tanggal);
create index if not exists kelas_murid_pengajar_idx on public.kelas_murid(lower(pengajar_email));

-- Periode yang sedang berjalan menurut jadwal gelombang (yang paling baru dimulai).
create or replace function public._periode_sekarang()
 returns text language sql stable security definer set search_path to 'public'
as $$
  select coalesce((select periode from public.jadwal_gelombang where current_date between mulai and berakhir order by mulai desc limit 1),
                  (select periode from public.jadwal_gelombang where mulai <= current_date order by mulai desc limit 1));
$$;

-- Murid yang sudah ditetapkan (penugasan atau kolom pengampu) otomatis punya baris periode berjalan.
create or replace function public._guru_sinkron(e text, nm text)
 returns void language plpgsql security definer set search_path to 'public'
as $$
declare pr text := public._periode_sekarang();
begin
  if pr is null then return; end if;
  insert into public.kelas_murid (pengajar_email, peserta_email, periode, program, kelas, status, wa, sumber)
  select e, lower(pe.email), pr,
         (select pd.program from public.pendaftaran pd where lower(pd.email) = lower(pe.email) order by pd.id desc limit 1),
         lower(pe.paket), 'aktif',
         (select pd.wa from public.pendaftaran pd where lower(pd.email) = lower(pe.email) order by pd.id desc limit 1),
         'otomatis'
    from public.peserta pe
   where coalesce(pe.status, '') <> 'keluar'
     and (lower(pe.email) in (select lower(peserta_email) from public.penugasan where lower(pengajar_email) = e)
          or (pe.pengampu is not null and lower(btrim(pe.pengampu)) = lower(btrim(nm))))
     and not exists (select 1 from public.kelas_murid k where lower(k.pengajar_email) = e and lower(k.peserta_email) = lower(pe.email) and k.status = 'aktif')
  on conflict (pengajar_email, peserta_email, periode) do nothing;
end $$;

-- Ringkasan satu kelas (dipakai di daftar dan detail).
create or replace function public._kelas_ringkas(k public.kelas_murid)
 returns jsonb language sql stable security definer set search_path to 'public'
as $$
  select jsonb_build_object(
    'kelas_id', k.id, 'periode', k.periode, 'periode_label', k.periode_label, 'mulai', k.mulai,
    'program', k.program, 'kelas', k.kelas, 'status', k.status, 'level_awal', k.level_awal,
    'predikat', k.predikat, 'target', k.target, 'catatan', k.catatan, 'dihubungi_at', k.dihubungi_at,
    'h', count(*) filter (where s.kehadiran = 'H'), 'i', count(*) filter (where s.kehadiran = 'I'),
    's', count(*) filter (where s.kehadiran = 'S'), 'a', count(*) filter (where s.kehadiran = 'A'),
    'sesi', count(s.id),
    'rata_nilai', round(avg(s.nilai)::numeric, 1),
    'terakhir', (select jsonb_build_object('tanggal', t.tanggal, 'kehadiran', t.kehadiran, 'capaian', t.capaian, 'nilai', t.nilai)
                   from public.catatan_sesi t where t.kelas_id = k.id order by t.tanggal desc limit 1))
  from public.catatan_sesi s where s.kelas_id = k.id;
$$;

-- Data murid dari pendaftaran terakhir + jadwal dari penugasan.
create or replace function public._murid_info(e text, p_email text)
 returns jsonb language sql stable security definer set search_path to 'public'
as $$
  select jsonb_build_object(
    'email', pe.email, 'nama', coalesce(pe.nama, pd.nama), 'paket', pe.paket, 'usia', coalesce(pe.usia, null),
    'jenis_kelamin', pe.jenis_kelamin, 'wali', pe.wali_nama,
    'wa', coalesce((select k.wa from public.kelas_murid k where lower(k.peserta_email) = lower(p_email) and k.wa is not null order by k.id desc limit 1), pd.wa),
    'domisili', coalesce((select k.domisili from public.kelas_murid k where lower(k.peserta_email) = lower(p_email) and k.domisili is not null order by k.id desc limit 1), pd.kota),
    'hari', coalesce((select case when min(t.hari) <= 5 then 'weekday' else 'weekend' end from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(p_email) having count(*) > 0), pd.hari_diminta),
    'jam', coalesce((select to_char(min(t.jam), 'HH24:MI') from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(p_email)), to_char(pd.jam_diminta, 'HH24:MI')),
    'jadwal_pasti', exists (select 1 from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(p_email)),
    'link_meet', (select t.link_meet from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(p_email) and t.link_meet is not null limit 1),
    'pertemuan', (select count(*) from public.pertemuan t where lower(t.peserta_email) = lower(p_email)),
    'keluar_status', (select x.status from public.permintaan_keluar x where lower(x.pengajar_email) = e and lower(x.peserta_email) = lower(p_email) order by x.id desc limit 1))
  from (select 1) d
  left join public.peserta pe on lower(pe.email) = lower(p_email)
  left join lateral (select * from public.pendaftaran z where lower(z.email) = lower(p_email) order by z.id desc limit 1) pd on true;
$$;

-- Halaman guru: murid aktif dan murid lama.
create or replace function public.guru_kelas_saya(p_lihat text default null)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare e text := public._email_lihat(p_lihat); nm text; pr text := public._periode_sekarang();
begin
  select nama into nm from public.pengajar where lower(email) = e and aktif;
  if not found then raise exception 'Akses khusus pengajar'; end if;
  perform public._guru_sinkron(e, nm);
  return json_build_object(
    'guru', json_build_object('email', e, 'nama', nm),
    'periode', pr,
    'aktif', (select coalesce(json_agg(x order by x->>'nama'), '[]'::json) from (
        select public._murid_info(e, k.peserta_email) || jsonb_build_object('kelas', public._kelas_ringkas(k)) x
          from public.kelas_murid k where lower(k.pengajar_email) = e and k.status = 'aktif') a),
    'lama', (select coalesce(json_agg(x order by x->'kelas'->>'periode' desc, x->>'nama'), '[]'::json) from (
        select public._murid_info(e, k.peserta_email) || jsonb_build_object('kelas', public._kelas_ringkas(k),
                 'jumlah_periode', (select count(*) from public.kelas_murid k2 where lower(k2.pengajar_email) = e and lower(k2.peserta_email) = lower(k.peserta_email))) x
          from public.kelas_murid k
         where lower(k.pengajar_email) = e and k.status = 'selesai'
           and not exists (select 1 from public.kelas_murid k3 where lower(k3.pengajar_email) = e and lower(k3.peserta_email) = lower(k.peserta_email) and k3.status = 'aktif')
           and k.id = (select k4.id from public.kelas_murid k4 where lower(k4.pengajar_email) = e and lower(k4.peserta_email) = lower(k.peserta_email) order by k4.periode desc, k4.id desc limit 1)) b)
  );
end $$;

-- Detail satu murid: data diri + semua periode bersama guru ini + catatan per sesi.
create or replace function public.guru_kelas_detail(p_peserta text, p_lihat text default null)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare e text := public._email_lihat(p_lihat);
begin
  if not exists (select 1 from public.pengajar where lower(email) = e and aktif) then raise exception 'Akses khusus pengajar'; end if;
  if not exists (select 1 from public.kelas_murid where lower(pengajar_email) = e and lower(peserta_email) = lower(p_peserta)) then
    raise exception 'Murid ini bukan murid Anda.';
  end if;
  return (public._murid_info(e, p_peserta) || jsonb_build_object('riwayat', (
    select coalesce(jsonb_agg(public._kelas_ringkas(k) || jsonb_build_object('catatan_sesi', (
             select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'tanggal', s.tanggal, 'kehadiran', s.kehadiran, 'capaian', s.capaian, 'nilai', s.nilai) order by s.tanggal desc), '[]'::jsonb)
               from public.catatan_sesi s where s.kelas_id = k.id))
           order by k.periode desc, k.id desc), '[]'::jsonb)
      from public.kelas_murid k where lower(k.pengajar_email) = e and lower(k.peserta_email) = lower(p_peserta))))::json;
end $$;

-- Pemeriksaan hak ubah: guru pemilik kelas atau Pembina.
create or replace function public._kelas_boleh_ubah(p_kelas_id bigint)
 returns public.kelas_murid language plpgsql security definer set search_path to 'public'
as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); k public.kelas_murid;
begin
  select * into k from public.kelas_murid where id = p_kelas_id;
  if not found then raise exception 'Data murid tidak ditemukan.'; end if;
  if lower(k.pengajar_email) <> me and not public.staf_owner(me) then raise exception 'Hanya guru murid ini yang bisa mengubah.'; end if;
  return k;
end $$;

-- Simpan absensi + capaian + nilai satu sesi. Hadir di periode aktif ikut menambah hitungan pertemuan murid.
create or replace function public.guru_sesi_simpan(p_kelas_id bigint, p_tanggal date, p_kehadiran text, p_capaian text default null, p_nilai integer default null)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare k public.kelas_murid := public._kelas_boleh_ubah(p_kelas_id); me text := lower(coalesce(auth.jwt() ->> 'email', '')); kh text := upper(btrim(coalesce(p_kehadiran, '')));
begin
  if kh not in ('H','I','S','A') then raise exception 'Kehadiran harus H, I, S, atau A.'; end if;
  if p_tanggal is null or p_tanggal > current_date + 1 then raise exception 'Tanggal sesi tidak valid.'; end if;
  if p_nilai is not null and (p_nilai < 1 or p_nilai > 100) then raise exception 'Nilai harus 1 sampai 100.'; end if;
  insert into public.catatan_sesi (kelas_id, tanggal, kehadiran, capaian, nilai, dicatat_oleh)
  values (k.id, p_tanggal, kh, nullif(btrim(coalesce(p_capaian, '')), ''), case when kh = 'H' then p_nilai end, me)
  on conflict (kelas_id, tanggal) do update set kehadiran = excluded.kehadiran, capaian = excluded.capaian, nilai = excluded.nilai,
     dicatat_oleh = excluded.dicatat_oleh, dicatat_at = now();
  if k.status = 'aktif' then
    delete from public.pertemuan where lower(peserta_email) = lower(k.peserta_email) and lower(pengajar_email) = lower(k.pengajar_email)
       and (dicatat_at at time zone 'Asia/Jakarta')::date = p_tanggal;
    if kh = 'H' then
      insert into public.pertemuan (peserta_email, pengajar_email, dicatat_at, hadir)
      values (k.peserta_email, k.pengajar_email, (p_tanggal + time '12:00') at time zone 'Asia/Jakarta', true);
    end if;
  end if;
  return json_build_object('ok', true);
end $$;

-- Absen banyak murid sekaligus: [{kelas_id, kehadiran, capaian, nilai}]
create or replace function public.guru_absen_massal(p_tanggal date, p_data jsonb)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare r jsonb; n int := 0;
begin
  if jsonb_typeof(p_data) <> 'array' then raise exception 'Data absensi tidak valid.'; end if;
  for r in select * from jsonb_array_elements(p_data) loop
    perform public.guru_sesi_simpan((r->>'kelas_id')::bigint, p_tanggal, r->>'kehadiran', r->>'capaian', nullif(r->>'nilai', '')::int);
    n := n + 1;
  end loop;
  return json_build_object('ok', true, 'jumlah', n);
end $$;

create or replace function public.guru_sesi_hapus(p_id bigint)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare s public.catatan_sesi; k public.kelas_murid;
begin
  select * into s from public.catatan_sesi where id = p_id;
  if not found then raise exception 'Catatan tidak ditemukan.'; end if;
  k := public._kelas_boleh_ubah(s.kelas_id);
  delete from public.catatan_sesi where id = p_id;
  if k.status = 'aktif' then
    delete from public.pertemuan where lower(peserta_email) = lower(k.peserta_email) and lower(pengajar_email) = lower(k.pengajar_email)
       and (dicatat_at at time zone 'Asia/Jakarta')::date = s.tanggal;
  end if;
  return json_build_object('ok', true);
end $$;

-- Edit data kelas oleh guru: program, kelas, level awal, target, catatan, predikat, status periode.
create or replace function public.guru_kelas_ubah(p_kelas_id bigint, p_data jsonb)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare k public.kelas_murid := public._kelas_boleh_ubah(p_kelas_id); st text := coalesce(nullif(p_data->>'status', ''), k.status); nm text;
begin
  if st not in ('aktif','selesai') then raise exception 'Status tidak valid.'; end if;
  if st = 'aktif' and k.status = 'selesai' and exists (select 1 from public.kelas_murid where lower(pengajar_email) = lower(k.pengajar_email)
       and lower(peserta_email) = lower(k.peserta_email) and status = 'aktif' and id <> k.id) then
    raise exception 'Murid ini sudah punya periode aktif.';
  end if;
  update public.kelas_murid set
    program = case when p_data ? 'program' then nullif(btrim(p_data->>'program'), '') else program end,
    kelas = case when p_data ? 'kelas' then nullif(lower(btrim(p_data->>'kelas')), '') else kelas end,
    level_awal = case when p_data ? 'level_awal' then nullif(btrim(p_data->>'level_awal'), '') else level_awal end,
    target = case when p_data ? 'target' then nullif(btrim(p_data->>'target'), '') else target end,
    catatan = case when p_data ? 'catatan' then nullif(btrim(p_data->>'catatan'), '') else catatan end,
    predikat = case when p_data ? 'predikat' then nullif(btrim(p_data->>'predikat'), '') else predikat end,
    wa = case when p_data ? 'wa' then nullif(regexp_replace(coalesce(p_data->>'wa', ''), '\D', '', 'g'), '') else wa end,
    status = st
  where id = k.id;
  -- Periode diselesaikan: lepas kolom pengampu supaya murid tidak otomatis masuk periode berikutnya.
  if st = 'selesai' and k.status = 'aktif' then
    select nama into nm from public.pengajar where lower(email) = lower(k.pengajar_email);
    update public.peserta set pengampu = null where lower(email) = lower(k.peserta_email) and lower(btrim(coalesce(pengampu, ''))) = lower(btrim(coalesce(nm, '')));
  end if;
  return json_build_object('ok', true);
end $$;

-- Tandai murid lama sudah dihubungi untuk diajak kembali.
create or replace function public.guru_tandai_dihubungi(p_kelas_id bigint)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare k public.kelas_murid := public._kelas_boleh_ubah(p_kelas_id);
begin
  update public.kelas_murid set dihubungi_at = now() where id = k.id;
  return json_build_object('ok', true, 'dihubungi_at', now());
end $$;

revoke all on function public._periode_sekarang(), public._guru_sinkron(text, text), public._kelas_ringkas(public.kelas_murid),
  public._murid_info(text, text), public._kelas_boleh_ubah(bigint) from public, anon, authenticated;
revoke all on function public.guru_kelas_saya(text), public.guru_kelas_detail(text, text), public.guru_sesi_simpan(bigint, date, text, text, integer),
  public.guru_absen_massal(date, jsonb), public.guru_sesi_hapus(bigint), public.guru_kelas_ubah(bigint, jsonb), public.guru_tandai_dihubungi(bigint) from public, anon;
grant execute on function public.guru_kelas_saya(text), public.guru_kelas_detail(text, text), public.guru_sesi_simpan(bigint, date, text, text, integer),
  public.guru_absen_massal(date, jsonb), public.guru_sesi_hapus(bigint), public.guru_kelas_ubah(bigint, jsonb), public.guru_tandai_dihubungi(bigint) to authenticated, service_role;
