-- Dua fitur dasar: (1) daftar murid yang 3 kali berturut-turut tidak hadir, (2) bahan laporan belajar untuk peserta atau orang tua.
create table if not exists public.murid_dihubungi (
  id bigint generated always as identity primary key,
  kelas_id bigint not null references public.kelas_murid(id) on delete cascade,
  absen_ke int not null,
  sesi_terakhir date not null,
  hasil text not null check (length(hasil) between 3 and 300),
  oleh text not null,
  pada timestamptz not null default now()
);
create index if not exists murid_dihubungi_kelas on public.murid_dihubungi (kelas_id, pada desc);
alter table public.murid_dihubungi enable row level security;
revoke all on public.murid_dihubungi from anon, authenticated;

/* Beruntun = tidak hadir (izin, sakit, alpa) sejak kehadiran terakhir. Sesi "guru izin" tidak dihitung: itu bukan salah murid. */
create or replace function public._absen_beruntun() returns table (kelas_id bigint, beruntun int, sejak date, sampai date)
language sql stable security definer set search_path = public as $$
  with s as (
    select c.kelas_id, c.tanggal, c.kehadiran, c.id from catatan_sesi c join kelas_murid k on k.id = c.kelas_id
     where k.status = 'aktif' and c.kehadiran in ('H', 'I', 'S', 'A')
  ), h as (
    select s.kelas_id, max(s.tanggal) filter (where s.kehadiran = 'H') as hadir from s group by s.kelas_id
  )
  select s.kelas_id, count(*)::int, min(s.tanggal), max(s.tanggal)
    from s join h on h.kelas_id = s.kelas_id
   where s.kehadiran <> 'H' and (h.hadir is null or s.tanggal > h.hadir)
   group by s.kelas_id
$$;
revoke all on function public._absen_beruntun() from public, anon, authenticated;

create or replace function public.admin_murid_absen() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar ini'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.beruntun desc, x.nama) from (
    select b.kelas_id, d.id as pendaftaran_id, d.nama, d.wa, lower(k.kelas) as kelas, coalesce(g.nama, k.pengajar_email) as guru,
           b.beruntun, b.sejak, b.sampai
      from _absen_beruntun() b
      join kelas_murid k on k.id = b.kelas_id
      join lateral (select p.id, p.nama, p.wa from pendaftaran p where lower(p.email) = lower(k.peserta_email) and p.status = 'diterima' and p.dihapus_at is null
                     order by p.id desc limit 1) d on true
      left join lateral (select nama from pengajar where lower(email) = lower(k.pengajar_email) limit 1) g on true
      left join lateral (select m.absen_ke, m.sesi_terakhir from murid_dihubungi m where m.kelas_id = b.kelas_id order by m.pada desc limit 1) m on true
     where b.beruntun >= 3 and b.sampai >= public.hari_ini_wib() - 14
       /* Sudah dihubungi: muncul lagi hanya bila rangkaian baru, atau bertambah 3 kali lagi. */
       and (m.absen_ke is null or b.sejak > m.sesi_terakhir or b.beruntun >= m.absen_ke + 3)
  ) x), '[]'::jsonb);
end $$;

create or replace function public.admin_murid_dihubungi(p_kelas_id bigint, p_hasil text) returns void language plpgsql security definer set search_path = public as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); b record;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then raise exception 'Hanya admin yang boleh mencatat ini'; end if;
  if length(btrim(coalesce(p_hasil, ''))) < 3 then raise exception 'Tulis dulu hasilnya'; end if;
  select * into b from _absen_beruntun() a where a.kelas_id = p_kelas_id;
  if not found then raise exception 'Murid ini sudah hadir lagi'; end if;
  insert into murid_dihubungi (kelas_id, absen_ke, sesi_terakhir, hasil, oleh) values (p_kelas_id, b.beruntun, b.sampai, left(btrim(p_hasil), 300), me);
end $$;

create or replace function public.admin_laporan_belajar(p_id bigint) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r pendaftaran; k kelas_murid;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuat laporan belajar'; end if;
  select * into r from pendaftaran where id = p_id and status = 'diterima' and dihapus_at is null;
  if not found then raise exception 'Data peserta tidak ditemukan'; end if;
  if exists (select 1 from pendaftaran d where d.id <> r.id and lower(d.email) = lower(r.email) and d.dihapus_at is null and lower(btrim(d.nama)) <> lower(btrim(r.nama))) then
    raise exception 'Email ini dipakai lebih dari satu nama peserta, jadi laporannya bisa tertukar.'; end if;
  /* Kelas terakhir yang sudah punya catatan sesi. */
  select c.* into k from kelas_murid c where lower(c.peserta_email) = lower(r.email) and exists (select 1 from catatan_sesi s where s.kelas_id = c.id)
   order by coalesce(substring(c.periode from '^P([0-9]+)')::int, 0) desc, c.id desc limit 1;
  if not found then raise exception 'Belum ada catatan sesi dari pengajar, jadi belum ada yang bisa dilaporkan.'; end if;
  return (select jsonb_build_object('nama', r.nama, 'wa', r.wa, 'periode', k.periode, 'guru', coalesce((select nama from pengajar where lower(email) = lower(k.pengajar_email) limit 1), ''),
      'dari', min(s.tanggal), 'sampai', max(s.tanggal),
      'hadir', count(*) filter (where s.kehadiran = 'H'), 'izin', count(*) filter (where s.kehadiran = 'I'), 'sakit', count(*) filter (where s.kehadiran = 'S'),
      'alpa', count(*) filter (where s.kehadiran = 'A'), 'guru_izin', count(*) filter (where s.kehadiran = 'G'),
      'nilai', round(avg(s.nilai) filter (where s.kehadiran = 'H')), 'nilai_n', count(s.nilai) filter (where s.kehadiran = 'H'),
      'capaian', (select coalesce(jsonb_agg(jsonb_build_object('tanggal', q.tanggal, 'isi', q.isi) order by q.tanggal, q.id), '[]'::jsonb) from (
          select z.id, z.tanggal, left(btrim(z.capaian), 200) as isi from catatan_sesi z where z.kelas_id = k.id and z.kehadiran = 'H' and btrim(coalesce(z.capaian, '')) <> ''
           order by z.tanggal desc, z.id desc limit 5) q),
      'perbaikan', (select left(btrim(z.catatan_perbaikan), 300) from catatan_sesi z where z.kelas_id = k.id and btrim(coalesce(z.catatan_perbaikan, '')) <> '' order by z.tanggal desc, z.id desc limit 1),
      'pr', (select left(btrim(z.target_pr), 200) from catatan_sesi z where z.kelas_id = k.id and btrim(coalesce(z.target_pr, '')) <> '' order by z.tanggal desc, z.id desc limit 1))
    from catatan_sesi s where s.kelas_id = k.id);
end $$;
revoke all on function public.admin_murid_absen(), public.admin_murid_dihubungi(bigint, text), public.admin_laporan_belajar(bigint) from public, anon;
grant execute on function public.admin_murid_absen(), public.admin_murid_dihubungi(bigint, text), public.admin_laporan_belajar(bigint) to authenticated;
