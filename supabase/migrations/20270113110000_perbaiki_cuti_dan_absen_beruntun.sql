-- Perbaikan hasil tinjauan kode untuk cuti, daftar "Perlu Dihubungi", dan laporan belajar.
-- BELUM DITERAPKAN (2 Jan 2027): menunggu persetujuan pemilik. Terapkan SEBELUM admin.html ditayangkan.
do $patch$
declare d text; b text;
begin
  d := pg_get_functiondef('public.admin_cuti_pindah_periode(bigint,boolean,text)'::regprocedure);
  b := replace(d, $a$raise exception 'Gelombang peserta belum diisi. Lengkapi dulu di Edit.'; end if;$a$,
    $a$raise exception 'Gelombang peserta belum diisi. Lengkapi dulu di Edit.'; end if;
  if not exists (select 1 from jadwal_gelombang j where j.periode = dari and j.kode = gel and j.berakhir >= public.hari_ini_wib()) then
    raise exception 'Periode % sudah selesai, jadi tidak bisa dipindah.', dari; end if;
  if exists (select 1 from kelas_murid c where lower(c.peserta_email) = lower(r.email) and c.periode = dari and c.status = 'selesai') then
    raise exception 'Kelas % peserta ini sudah ditutup, jadi tidak bisa dipindah.', dari; end if;
  if exists (select 1 from pertemuan t join jadwal_gelombang j on j.periode = dari and j.kode = gel
             where lower(t.peserta_email) = lower(r.email) and (t.dicatat_at at time zone 'Asia/Jakarta')::date >= j.mulai) then
    raise exception 'Sudah ada pertemuan tercatat di %, jadi tidak bisa dipindah.', dari; end if;$a$);
  if b = d then raise exception 'tambalan 1 gagal'; end if; d := b;
  b := replace(d, 'update pendaftaran set periode_label = label_baru,', 'update pendaftaran set gelombang = gel, periode_label = label_baru,');
  if b = d then raise exception 'tambalan 2 gagal'; end if; d := b;
  b := replace(d, 'where id = r.id;', $a$where id = r.id;
    /* Pemicu kelas_dari_lunas bisa menimpa guru dan gelombang kelas dari formulir lama: kembalikan seperti sebelum dipindah. */
    update kelas_murid c set pengajar_email = s ->> 'pengajar_email', gelombang = s ->> 'gelombang', mulai = mulai_baru
      from jsonb_array_elements(kel) s where c.id = (s ->> 'id')::bigint;$a$);
  if b = d then raise exception 'tambalan 3 gagal'; end if; d := b;
  b := replace(d, $a$'diterapkan', p_terapkan,$a$, $a$'diterapkan', p_terapkan,
    'sudah_mulai', (select j.mulai from jadwal_gelombang j where j.periode = dari and j.kode = gel and j.mulai <= public.hari_ini_wib() limit 1),$a$);
  if b = d then raise exception 'tambalan 4 gagal'; end if;
  execute b;

  /* Peserta yang cuti di periode berikutnya bukan peserta yang berhenti. */
  d := pg_get_functiondef('public._peserta_berakhir(date,date)'::regprocedure);
  b := replace(d, 'or exists (select 1 from bayar b where b.n = s.n and b.em = s.em)', $a$or exists (select 1 from bayar b where b.n = s.n and b.em = s.em)
    or exists (select 1 from cuti_periode cu join pendaftaran pc on pc.id = cu.pendaftaran_id
                where lower(pc.email) = s.em and cu.dari = 'P' || (s.n + 1) and pc.status = 'diterima' and pc.dihapus_at is null)$a$);
  if b = d then raise exception 'tambalan 5 gagal'; end if;
  execute b;

  /* Keterangan izin atau sakit memakai kolom yang sama: hanya ambil catatan dari sesi hadir. */
  d := pg_get_functiondef('public.admin_laporan_belajar(bigint)'::regprocedure);
  b := replace(replace(d, $a$and btrim(coalesce(z.catatan_perbaikan, '')) <> ''$a$, $a$and z.kehadiran = 'H' and btrim(coalesce(z.catatan_perbaikan, '')) <> ''$a$),
    $a$and btrim(coalesce(z.target_pr, '')) <> ''$a$, $a$and z.kehadiran = 'H' and btrim(coalesce(z.target_pr, '')) <> ''$a$);
  if b = d then raise exception 'tambalan 6 gagal'; end if;
  execute b;
end $patch$;

/* Dihitung per murid, bukan per kelas, supaya rangkaian absen yang melewati pergantian periode tetap terlihat. */
drop function if exists public._absen_beruntun();
create function public._absen_beruntun() returns table (em text, kelas_id bigint, beruntun int, sejak date, sampai date)
language sql stable security definer set search_path = public as $$
  with s as (
    select lower(k.peserta_email) em, c.tanggal, c.kehadiran from catatan_sesi c join kelas_murid k on k.id = c.kelas_id where c.kehadiran in ('H', 'I', 'S', 'A')
  ), h as (select s.em, max(s.tanggal) filter (where s.kehadiran = 'H') as hadir from s group by s.em),
  a as (select s.em, count(distinct s.tanggal)::int n, min(s.tanggal) sejak, max(s.tanggal) sampai from s join h on h.em = s.em
         where s.kehadiran <> 'H' and (h.hadir is null or s.tanggal > h.hadir) group by s.em)
  select a.em, k.id, a.n, a.sejak, a.sampai from a
    join lateral (select c.id from kelas_murid c where lower(c.peserta_email) = a.em and c.status = 'aktif' order by c.mulai desc nulls last, c.id desc limit 1) k on true
$$;
revoke all on function public._absen_beruntun() from public, anon, authenticated;

create or replace function public.admin_murid_absen() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar ini'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.beruntun desc, x.nama) from (
    select b.kelas_id, d.nama, d.wa, d.n_nama > 1 as bersama, coalesce(g.nama, k.pengajar_email) as guru, b.beruntun, b.sejak, b.sampai
      from _absen_beruntun() b
      join kelas_murid k on k.id = b.kelas_id
      /* Satu email bisa dipakai kakak dan adik: tampilkan semua namanya, jangan menebak. */
      join lateral (select string_agg(distinct btrim(p.nama), ' / ') nama, count(distinct lower(btrim(p.nama))) n_nama, (array_agg(p.wa order by p.id desc))[1] wa
                      from pendaftaran p where lower(p.email) = b.em and p.status = 'diterima' and p.dihapus_at is null having count(*) > 0) d on true
      left join lateral (select nama from pengajar where lower(email) = lower(k.pengajar_email) limit 1) g on true
      left join lateral (select q.absen_ke, q.sesi_terakhir from murid_dihubungi q join kelas_murid kq on kq.id = q.kelas_id where lower(kq.peserta_email) = b.em order by q.pada desc limit 1) m on true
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
  select a.* into b from _absen_beruntun() a join kelas_murid k on lower(k.peserta_email) = a.em where k.id = p_kelas_id;
  if not found then raise exception 'Murid ini sudah hadir lagi'; end if;
  insert into murid_dihubungi (kelas_id, absen_ke, sesi_terakhir, hasil, oleh) values (p_kelas_id, b.beruntun, b.sampai, left(btrim(p_hasil), 300), me);
end $$;
