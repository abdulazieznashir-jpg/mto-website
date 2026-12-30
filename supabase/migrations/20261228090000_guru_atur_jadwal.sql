-- Pengajar mengisi dan mengganti sendiri jadwal muridnya (tidak lagi menunggu After Sales).
-- p_sesi = seluruh jadwal mingguan murid: [{"hari":1,"jam":"19:30"}, ...]; jadwal lama murid ini diganti sekaligus.
create or replace function public.guru_atur_jadwal(p_peserta text, p_sesi jsonb, p_lihat text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare
  e text := public._email_lihat(p_lihat); me text := lower(coalesce(auth.jwt() ->> 'email', '')); m text := lower(btrim(coalesce(p_peserta, '')));
  r record; lawan record; durasi_sesi int; meet text; nm text; lama text; baru text; di_luar boolean := false; kid bigint; f_lama jsonb; f_baru jsonb;
  hari_nama text[] := array['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];
begin
  if e <> me and not public.staf_owner(me) then raise exception 'Akun ini hanya bisa melihat, tidak bisa mengubah jadwal guru.'; end if;
  if not exists (select 1 from public.pengajar where lower(email) = e and aktif) then raise exception 'Akses khusus pengajar'; end if;
  perform pg_advisory_xact_lock(hashtext('jadwal:' || e));

  select k.id into kid from public.kelas_murid k where lower(k.pengajar_email) = e and lower(k.peserta_email) = m and k.status = 'aktif'
     and not exists (select 1 from public.permintaan_keluar x where lower(x.pengajar_email) = e and lower(x.peserta_email) = m and x.status = 'disetujui' and x.diputuskan_at > k.dibuat_at)
   order by k.id desc limit 1;
  if kid is null and not exists (select 1 from public.penugasan where lower(pengajar_email) = e and lower(peserta_email) = m) then
    raise exception 'Murid ini bukan murid aktif Anda.';
  end if;
  if exists (select 1 from public.penugasan where lower(peserta_email) = m and lower(pengajar_email) <> e) then
    raise exception 'Murid ini sudah punya jadwal dengan pengajar lain. Hubungi After Sales.';
  end if;
  if exists (select 1 from public.permintaan_ganti where lower(peserta_email) = m and status = 'diproses') then
    raise exception 'Murid ini sedang dicarikan pengajar lain oleh After Sales.';
  end if;

  if p_sesi is null or jsonb_typeof(p_sesi) <> 'array' or jsonb_array_length(p_sesi) not between 1 and 7 then raise exception 'Pilih minimal satu hari belajar.'; end if;
  if exists (select 1 from jsonb_array_elements(p_sesi) x where coalesce(x ->> 'hari', '') !~ '^[1-7]$') then raise exception 'Hari tidak valid.'; end if;
  if exists (select 1 from jsonb_array_elements(p_sesi) x where coalesce(x ->> 'jam', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then raise exception 'Jam belum diisi atau tidak valid.'; end if;
  if (select count(distinct x ->> 'hari') from jsonb_array_elements(p_sesi) x) <> jsonb_array_length(p_sesi) then raise exception 'Satu hari hanya boleh satu jam.'; end if;

  -- Lama sesi: pertahankan yang sudah berjalan, kalau belum ada ikuti paket
  select max(t.menit), max(t.link_meet), string_agg(hari_nama[t.hari] || ' ' || to_char(t.jam, 'HH24.MI'), ', ' order by t.hari)
    into durasi_sesi, meet, lama from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = m;
  if durasi_sesi is null then
    durasi_sesi := public.menit_sesi(lower(coalesce((select k.kelas from public.kelas_murid k where k.id = kid), (select pe.paket from public.peserta pe where lower(pe.email) = m), '')));
  end if;

  for r in select (x ->> 'hari')::int h, public.menit_dari((x ->> 'jam')::time) s from jsonb_array_elements(p_sesi) x order by 1 loop
    if r.s < 240 then raise exception 'Jam paling awal 04.00.'; end if;
    if r.s + durasi_sesi > 1440 then raise exception 'Sesi melewati tengah malam.'; end if;
    select o.jam, o.menit, coalesce((select z.nama from public.pendaftaran z where lower(z.email) = lower(o.peserta_email) order by z.id desc limit 1), 'murid lain') nama into lawan
      from public.penugasan o
     where lower(o.pengajar_email) = e and o.hari = r.h and lower(o.peserta_email) <> m
       and public.menit_dari(o.jam) < r.s + durasi_sesi and r.s < public.menit_dari(o.jam) + o.menit
     order by o.jam limit 1;
    if found then raise exception 'Hari % bentrok dengan % (%, % menit).', hari_nama[r.h], lawan.nama, to_char(lawan.jam, 'HH24.MI'), lawan.menit; end if;
    if exists (select 1 from generate_series((r.s / 10) * 10, r.s + durasi_sesi - 1, 10) g
                where not exists (select 1 from public.jadwal_kosong j where lower(j.pengajar_email) = e and j.hari = r.h and public.menit_dari(j.jam) = g)) then di_luar := true; end if;
  end loop;

  if kid is not null then f_lama := public._fee_kelas(kid); end if;
  delete from public.penugasan where lower(pengajar_email) = e and lower(peserta_email) = m;
  insert into public.penugasan (pengajar_email, peserta_email, hari, jam, menit, link_meet)
  select (select email from public.pengajar where lower(email) = e), coalesce((select z.email from public.pendaftaran z where lower(z.email) = m order by z.id desc limit 1), m), (x ->> 'hari')::int, (x ->> 'jam')::time, durasi_sesi, meet from jsonb_array_elements(p_sesi) x;
  if kid is not null then f_baru := public._fee_kelas(kid); end if;

  -- Halaman murid dan After Sales membaca hari/jam dari pendaftaran: samakan
  update public.pendaftaran set
    hari_diminta = (select case when min(t.hari) >= 6 then 'weekend' else 'weekday' end from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = m),
    jam_diminta = (select min(t.jam) from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = m)
   where id = (select id from public.pendaftaran where lower(email) = m and status = 'diterima' and dihapus_at is null order by id desc limit 1);
  -- Usulan lama dari admin tidak boleh menimpa jadwal ini
  update public.usulan_jadwal set status = 'dibatalkan', diputuskan_at = now()
   where status = 'menunggu' and pendaftaran_id in (select id from public.pendaftaran where lower(email) = m);

  select string_agg(hari_nama[t.hari] || ' ' || to_char(t.jam, 'HH24.MI'), ', ' order by t.hari) into baru
    from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = m;
  nm := coalesce((select pe.nama from public.peserta pe where lower(pe.email) = m), m);
  insert into public.jadwal_log (pengajar_email, peserta_email, aksi, detail, oleh)
  values (e, m, case when lama is null then 'isi_jadwal' else 'ubah_waktu' end, nm || ': ' || coalesce(lama, 'belum ada jam') || ' → ' || baru, me);
  -- Hari kerja / akhir pekan ikut menentukan fee: Owner diberi tahu bila nominalnya berubah
  if (f_lama ->> 'tarif') is distinct from (f_baru ->> 'tarif') and not public.staf_owner(me) then
    insert into public.notifikasi (email, judul, isi) values ('abdulaziez.nashir@gmail.com', 'Fee murid berubah karena jadwal',
      (select nama from public.pengajar where lower(email) = e) || ' mengubah hari belajar ' || nm || ' (' || coalesce(lama, 'belum ada jam') || ' → ' || baru || '). Fee Rp'
      || (f_lama ->> 'tarif') || ' → Rp' || (f_baru ->> 'tarif') || '.');
  end if;
  begin perform public.admin_periksa_isu(); exception when others then null; end;
  return json_build_object('ok', true, 'di_luar_jam_kosong', di_luar, 'fee_berubah', (f_lama ->> 'tarif') is distinct from (f_baru ->> 'tarif'));
end $$;
revoke all on function public.guru_atur_jadwal(text, jsonb, text) from public, anon;
grant execute on function public.guru_atur_jadwal(text, jsonb, text) to authenticated;

-- Daftar murid yang belum punya jam: satu baris per murid (dulu dobel bila punya dua periode).
-- jam_diminta dikosongkan bila sama dengan jam pendaftarannya dicatat (+-10 menit): itu jam bawaan HP, bukan pilihan murid.
create or replace function public.guru_jadwal_mingguan(p_lihat text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare e text := public._email_lihat(p_lihat);
begin
  if not exists (select 1 from public.pengajar where lower(email) = e and aktif) then raise exception 'Akses khusus pengajar'; end if;
  return json_build_object(
    'kapasitas_menit', 420,
    'terisi_menit', coalesce((select sum(x.menit) from (
        select distinct on (t.peserta_email) t.peserta_email, t.menit from public.penugasan t
         where lower(t.pengajar_email) = e and t.hari between 1 and 5 order by t.peserta_email, t.menit desc) x), 0),
    'sesi', (select coalesce(json_agg(x order by x.hari, x.jam), '[]'::json) from (
        select t.hari, to_char(t.jam, 'HH24:MI') as jam, t.menit, t.peserta_email,
               coalesce(d.nama, pe.nama, t.peserta_email) as nama, lower(coalesce(d.kelas, pe.paket, '')) as kelas
          from public.penugasan t
          left join lateral (select z.nama, z.kelas from public.pendaftaran z where lower(z.email) = lower(t.peserta_email) order by z.id desc limit 1) d on true
          left join public.peserta pe on lower(pe.email) = lower(t.peserta_email)
         where lower(t.pengajar_email) = e) x),
    'kosong', (select coalesce(json_agg(r order by r.hari, r.mulai), '[]'::json) from (
        select hari, to_char(min(jam), 'HH24:MI') as mulai, to_char(max(jam) + interval '10 minutes', 'HH24:MI') as selesai
          from (select j.hari, j.jam, (extract(epoch from j.jam) / 600)::int - row_number() over (partition by j.hari order by j.jam) as grup
                  from public.jadwal_kosong j where lower(j.pengajar_email) = e) z
         group by hari, grup) r),
    'menunggu', (select coalesce(json_agg(m order by m.nama), '[]'::json) from (
        select distinct on (lower(k.peserta_email)) k.peserta_email as email, coalesce(pe.nama, d.nama) as nama, lower(coalesce(k.kelas, pe.paket, '')) as kelas,
               d.hari_diminta::text as hari_diminta, d.opsi_waktu,
               case when abs(public.menit_dari(d.jam_diminta) - public.menit_dari((d.dibuat_at at time zone 'Asia/Jakarta')::time)) > 10
                    then to_char(d.jam_diminta, 'HH24:MI') end as jam_diminta
          from public.kelas_murid k
          left join public.peserta pe on lower(pe.email) = lower(k.peserta_email)
          left join lateral (select z.nama, z.hari_diminta, z.jam_diminta, z.opsi_waktu, z.dibuat_at from public.pendaftaran z where lower(z.email) = lower(k.peserta_email) order by z.id desc limit 1) d on true
         where lower(k.pengajar_email) = e and k.status = 'aktif'
           and not exists (select 1 from public.penugasan t where lower(t.peserta_email) = lower(k.peserta_email))
           and not exists (select 1 from public.permintaan_ganti g where lower(g.peserta_email) = lower(k.peserta_email) and g.status = 'diproses')
           and not exists (select 1 from public.permintaan_keluar x where lower(x.pengajar_email) = e and lower(x.peserta_email) = lower(k.peserta_email) and x.status = 'disetujui' and x.diputuskan_at > k.dibuat_at)
         order by lower(k.peserta_email), k.id desc) m),
    'log', (select coalesce(json_agg(l order by l.id desc), '[]'::json) from (
        select g.id, g.aksi, g.detail, g.oleh, g.dibuat_at from public.jadwal_log g where lower(g.pengajar_email) = e order by g.id desc limit 15) l)
  );
end $$;

-- Halaman murid: tambah rincian per hari (jam bisa berbeda tiap hari)
create or replace function public.jadwal_murid_saya()
returns json language plpgsql security definer set search_path to 'public' as $$
declare e text := lower(coalesce(auth.jwt() ->> 'email', '')); pd record; ps record; n int; selesai date; bisa boolean;
begin
  select * into pd from public.pendaftaran_murid();
  if not found then return null; end if;
  select * into ps from public.periode_sekarang(pd.tanggal_halaqah, pd.durasi);
  selesai := public.tanggal_selesai_periode(pd.tanggal_halaqah, pd.durasi);
  n := case when ps.status = 'berjalan' then (select count(*) from public.perubahan_jadwal where pendaftaran_id = pd.id and setelah_mulai and dibuat_at >= ps.awal and dibuat_at < ps.akhir) else 0 end;
  bisa := ps.status in ('sebelum', 'berjalan') and (ps.status = 'sebelum' or n < 3);
  return json_build_object(
    'pendaftaran_id', pd.id,
    'hari', pd.hari_diminta,
    'jam', to_char(pd.jam_diminta, 'HH24:MI'),
    'sesi', (select coalesce(json_agg(json_build_object('hari', t.hari, 'jam', to_char(t.jam, 'HH24:MI')) order by t.hari), '[]'::json)
               from public.penugasan t where lower(t.peserta_email) = e),
    'menit', public.menit_sesi(pd.kelas),
    'durasi', pd.durasi,
    'tanggal_mulai', pd.tanggal_halaqah,
    'tanggal_selesai', selesai,
    'sisa_hari', case when selesai is null then null else greatest(0, selesai - (now() at time zone 'Asia/Jakarta')::date) end,
    'status_periode', coalesce(ps.status, 'tidak_dikenal'),
    'periode_akhir', ps.akhir,
    'sudah_mulai', ps.status = 'berjalan',
    'bisa_ubah', bisa,
    'sisa_ubah', case when ps.status = 'berjalan' then greatest(0, 3 - n) else null end,
    'ustadz', (select p.nama from public.penugasan t join public.pengajar p on lower(p.email) = lower(t.pengajar_email)
               where lower(t.peserta_email) = e limit 1),
    'link_meet', (select t.link_meet from public.penugasan t where lower(t.peserta_email) = e and t.link_meet is not null limit 1),
    'ganti_status', (select k.status from public.permintaan_ganti k where lower(k.peserta_email) = e
                     and k.status in ('menunggu','diproses') order by k.id desc limit 1),
    'usulan', (select json_build_object('id', u.id, 'hari', u.hari, 'jam', to_char(u.jam, 'HH24:MI'),
                 'ustadz', p.nama, 'selisih', public.menit_dari(u.jam) - public.menit_dari(pd.jam_diminta))
               from public.usulan_jadwal u join public.pengajar p on lower(p.email) = lower(u.pengajar_email)
               where u.pendaftaran_id = pd.id and u.status = 'menunggu' order by u.id desc limit 1)
  );
end $$;

-- Kartu murid di halaman guru: tambah rincian per hari ('sesi')
create or replace function public._murid_info(e text, p_email text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'email', pe.email, 'nama', coalesce(pe.nama, pd.nama), 'paket', pe.paket, 'usia', pe.usia,
    'jenis_kelamin', pe.jenis_kelamin, 'wali', pe.wali_nama,
    'wa', coalesce((select k.wa from public.kelas_murid k where lower(k.peserta_email) = lower(p_email) and k.wa is not null order by k.id desc limit 1), pd.wa),
    'domisili', coalesce((select k.domisili from public.kelas_murid k where lower(k.peserta_email) = lower(p_email) and k.domisili is not null order by k.id desc limit 1), pd.kota),
    'hari', coalesce((select case when min(t.hari) <= 5 then 'weekday' else 'weekend' end from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(p_email) having count(*) > 0), pd.hari_diminta),
    'jam', coalesce((select to_char(min(t.jam), 'HH24:MI') from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(p_email)), to_char(pd.jam_diminta, 'HH24:MI')),
    'sesi', coalesce((select jsonb_agg(jsonb_build_object('hari', t.hari, 'jam', to_char(t.jam, 'HH24:MI')) order by t.hari) from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(p_email)), '[]'::jsonb),
    'jadwal_pasti', exists (select 1 from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(p_email)),
    'link_meet', (select t.link_meet from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(p_email) and t.link_meet is not null limit 1),
    'pertemuan', (select count(*) from public.pertemuan t where lower(t.peserta_email) = lower(p_email)),
    'keluar_status', (select x.status from public.permintaan_keluar x where lower(x.pengajar_email) = e and lower(x.peserta_email) = lower(p_email) order by x.id desc limit 1))
  from (select 1) d
  left join public.peserta pe on lower(pe.email) = lower(p_email)
  left join lateral (select * from public.pendaftaran z where lower(z.email) = lower(p_email) order by z.id desc limit 1) pd on true;
$$;
