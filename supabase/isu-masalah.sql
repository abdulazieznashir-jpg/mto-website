-- Masalah (isu) pada data peserta dan pengajar.
-- Pola: isu otomatis hilang saat datanya sudah benar (seperti Merchant Center); isu manual bisa ditandai selesai
-- atau diabaikan; tab Perlu ditinjau dan Selesai (seperti Meta Business Support); tingkat perlu_diperbaiki dan peringatan.
-- Jalankan sekali di Supabase → SQL Editor. Tidak ada DROP.

create table if not exists public.isu (
  id bigserial primary key,
  jenis text not null,
  tingkat text not null default 'peringatan' check (tingkat in ('perlu_diperbaiki', 'peringatan')),
  entitas text not null check (entitas in ('peserta', 'pengajar')),
  rujukan text not null,
  judul text not null,
  detail text,
  saran text,
  status text not null default 'terbuka' check (status in ('terbuka', 'selesai', 'diabaikan')),
  otomatis boolean not null default false,
  dibuat_at timestamptz not null default now(),
  diselesaikan_at timestamptz,
  diselesaikan_oleh text,
  catatan text
);
create unique index if not exists isu_terbuka_unik on public.isu (jenis, entitas, rujukan) where status = 'terbuka';
create index if not exists isu_status_idx on public.isu (status, tingkat);
alter table public.isu enable row level security;
revoke all on public.isu from public, anon, authenticated;
revoke all on sequence public.isu_id_seq from public, anon, authenticated;

-- Kondisi yang sedang bermasalah menurut data saat ini.
create or replace function public.isu_terdeteksi()
returns table(jenis text, tingkat text, entitas text, rujukan text, judul text, detail text, saran text)
language sql
stable
security definer
set search_path = public
as $$
  with p as (
    select d.* from public.pendaftaran d
     where d.status = 'diterima'
       and not exists (select 1 from public.dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = d.id::text)
  )
  select 'jk_kosong', 'perlu_diperbaiki', 'peserta', p.id::text,
         'Jenis kelamin belum diisi', 'Tanpa jenis kelamin, saran pengajar tidak bisa dicari.', 'Isi jenis kelamin (L atau P).'
    from p where coalesce(p.jenis_kelamin, '') not in ('L', 'P', 'laki-laki', 'perempuan')
  union all
  select 'waktu_kosong', 'perlu_diperbaiki', 'peserta', p.id::text,
         'Hari atau jam belajar belum diisi', 'Saran pengajar membutuhkan hari belajar dan jam mulai.', 'Isi hari belajar dan jam mulai.'
    from p where p.hari_diminta is null or p.jam_diminta is null
  union all
  select 'paket_kosong', 'perlu_diperbaiki', 'peserta', p.id::text,
         'Paket belum diisi', 'Paket menentukan lama sesi dan harga.', 'Pilih Silver, Gold, atau Platinum.'
    from p where lower(coalesce(p.kelas, '')) not in ('silver', 'gold', 'platinum')
  union all
  select 'jam_bukan_kelipatan_10', 'peringatan', 'peserta', p.id::text,
         'Jam mulai bukan kelipatan 10 menit',
         'Jam ' || to_char(p.jam_diminta, 'HH24:MI') || ' tidak mengikuti kisi 10 menit sistem.',
         'Pilih jam kelipatan 10 menit.'
    from p where p.jam_diminta is not null and extract(minute from p.jam_diminta)::int % 10 <> 0
  union all
  select 'wa_tidak_valid', 'peringatan', 'peserta', p.id::text,
         'Nomor WhatsApp belum valid', 'Nomor kurang dari 9 digit atau belum ada.', 'Isi nomor WhatsApp yang benar.'
    from p where length(regexp_replace(coalesce(p.wa, ''), '\D', '', 'g')) < 9
  union all
  select 'program_kosong', 'peringatan', 'peserta', p.id::text,
         'Program belum diisi', 'Program belajar belum dipilih.', 'Pilih program di data peserta.'
    from p where nullif(trim(coalesce(p.program, '')), '') is null
  union all
  select 'sesi_tidak_sesuai_paket', 'peringatan', 'peserta', p.id::text,
         'Lama sesi tidak sesuai paket',
         'Paket ' || initcap(p.kelas) || ' = ' || public.menit_sesi(lower(p.kelas)) || ' menit, tetapi jadwal ' || string_agg(distinct t.menit::text, '/') || ' menit.',
         'Samakan lama sesi dengan paket, atau ubah paketnya.'
    from p join public.penugasan t on lower(t.peserta_email) = lower(p.email)
   where lower(coalesce(p.kelas, '')) in ('silver', 'gold', 'platinum') and t.menit <> public.menit_sesi(lower(p.kelas))
   group by p.id, p.kelas
  union all
  select 'jam_sesi_bukan_kelipatan_10', 'peringatan', 'peserta', p.id::text,
         'Jam sesi bukan kelipatan 10 menit',
         'Jam sesi: ' || string_agg(distinct to_char(t.jam, 'HH24:MI'), ', ') || '.',
         'Geser jam sesi ke kelipatan 10 menit, atau terima apa adanya lalu tandai selesai.'
    from p join public.penugasan t on lower(t.peserta_email) = lower(p.email)
   where extract(minute from t.jam)::int % 10 <> 0
   group by p.id
  union all
  select 'jadwal_tidak_kelipatan_10', 'perlu_diperbaiki', 'pengajar', g.email,
         'Jadwal kosong tidak kelipatan 10 menit',
         'Jam ' || string_agg(distinct to_char(j.jam, 'HH24:MI'), ', ') || ' tidak mengikuti kisi 10 menit.',
         'Ubah jadwal ke kelipatan 10 menit.'
    from public.pengajar g join public.jadwal_kosong j on lower(j.pengajar_email) = lower(g.email)
   where g.aktif and extract(minute from j.jam)::int % 10 <> 0
   group by g.email
  union all
  select 'jadwal_tidak_ada', 'peringatan', 'pengajar', g.email,
         'Belum punya jadwal kosong', 'Pengajar ini belum bisa disarankan ke peserta baru.', 'Isi jadwal kosong pengajar.'
    from public.pengajar g
   where g.aktif and not exists (select 1 from public.jadwal_kosong j where lower(j.pengajar_email) = lower(g.email))
  union all
  select 'jadwal_blok_tidak_lengkap', 'peringatan', 'pengajar', x.email,
         'Jadwal tidak berlaku di semua hari',
         case when x.wd between 1 and 4 then 'Jadwal Senin–Jumat hanya ada di ' || x.wd || ' dari 5 hari. ' else '' end ||
         case when x.we = 1 then 'Jadwal akhir pekan hanya ada di 1 dari 2 hari.' else '' end,
         'Peserta Senin–Jumat butuh jam yang kosong di kelima hari, peserta akhir pekan di Sabtu dan Ahad sekaligus.'
    from (
      select g.email,
             count(distinct j.hari) filter (where j.hari between 1 and 5) wd,
             count(distinct j.hari) filter (where j.hari >= 6) we
        from public.pengajar g join public.jadwal_kosong j on lower(j.pengajar_email) = lower(g.email)
       where g.aktif group by g.email
    ) x
   where x.wd between 1 and 4 or x.we = 1
  union all
  select 'penugasan_bertabrakan', 'perlu_diperbaiki', 'pengajar', a.pengajar_email,
         'Ada sesi yang bertabrakan',
         count(*) || ' pasang sesi saling tumpang tindih di jadwal pengajar ini.',
         'Pindahkan salah satu sesi yang bertabrakan.'
    from public.penugasan a join public.penugasan b
      on a.pengajar_email = b.pengajar_email and a.hari = b.hari
     and (a.jam, a.peserta_email) < (b.jam, b.peserta_email)
     and public.menit_dari(a.jam) < public.menit_dari(b.jam) + b.menit
     and public.menit_dari(b.jam) < public.menit_dari(a.jam) + a.menit
   group by a.pengajar_email;
$$;
revoke all on function public.isu_terdeteksi() from public, anon, authenticated;

create or replace function public.admin_periksa_isu()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare baru int; ditutup int;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh memeriksa masalah';
  end if;
  insert into public.isu (jenis, tingkat, entitas, rujukan, judul, detail, saran, otomatis)
  select m.jenis, m.tingkat, m.entitas, m.rujukan, m.judul, m.detail, m.saran, true
    from public.isu_terdeteksi() m
   where not exists (select 1 from public.isu i where i.jenis = m.jenis and i.entitas = m.entitas and i.rujukan = m.rujukan and i.status in ('terbuka', 'diabaikan'));
  get diagnostics baru = row_count;
  update public.isu i set status = 'selesai', diselesaikan_at = now(), diselesaikan_oleh = 'sistem',
         catatan = 'Selesai otomatis: datanya sudah benar'
   where i.status = 'terbuka' and i.otomatis
     and not exists (select 1 from public.isu_terdeteksi() m where m.jenis = i.jenis and m.entitas = i.entitas and m.rujukan = i.rujukan);
  get diagnostics ditutup = row_count;
  return json_build_object('baru', baru, 'selesai_otomatis', ditutup);
end;
$$;

create or replace function public.admin_daftar_isu(p_status text default 'terbuka')
returns json
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar masalah';
  end if;
  if p_status not in ('terbuka', 'selesai', 'diabaikan') then raise exception 'Status tidak dikenal'; end if;
  return json_build_object(
    'hitung', json_build_object(
      'terbuka', (select count(*) from public.isu where status = 'terbuka'),
      'perlu_diperbaiki', (select count(*) from public.isu where status = 'terbuka' and tingkat = 'perlu_diperbaiki'),
      'peringatan', (select count(*) from public.isu where status = 'terbuka' and tingkat = 'peringatan'),
      'selesai', (select count(*) from public.isu where status = 'selesai'),
      'diabaikan', (select count(*) from public.isu where status = 'diabaikan')),
    'daftar', coalesce((
      select json_agg(r order by r.urut, r.dibuat_at desc) from (
        select i.id, i.jenis, i.tingkat, i.entitas, i.rujukan, i.judul, i.detail, i.saran, i.status, i.otomatis,
               i.dibuat_at, i.diselesaikan_at, i.diselesaikan_oleh, i.catatan,
               case when i.tingkat = 'perlu_diperbaiki' then 0 else 1 end as urut,
               case when i.entitas = 'peserta' then (select p.nama from public.pendaftaran p where p.id::text = i.rujukan)
                    else (select g.nama from public.pengajar g where lower(g.email) = lower(i.rujukan)) end as nama_entitas,
               case when i.entitas = 'peserta' then (select concat_ws(' · ', initcap(p.kelas), p.program) from public.pendaftaran p where p.id::text = i.rujukan)
                    else null end as info_entitas
          from public.isu i where i.status = p_status
         order by case when i.tingkat = 'perlu_diperbaiki' then 0 else 1 end, i.dibuat_at desc
         limit 300
      ) r), '[]'::json));
end;
$$;

create or replace function public.admin_buat_isu(p_entitas text, p_rujukan text, p_judul text, p_detail text default null,
                                                 p_saran text default null, p_tingkat text default 'peringatan')
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare v_id bigint;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh menambah masalah';
  end if;
  if nullif(trim(coalesce(p_judul, '')), '') is null then raise exception 'Judul masalah wajib diisi'; end if;
  insert into public.isu (jenis, tingkat, entitas, rujukan, judul, detail, saran, otomatis)
  values ('manual:' || md5(lower(trim(p_judul))), coalesce(p_tingkat, 'peringatan'), p_entitas, p_rujukan, trim(p_judul), p_detail, p_saran, false)
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Masalah yang sama sudah terbuka';
end;
$$;

create or replace function public.admin_ubah_status_isu(p_id bigint, p_status text, p_catatan text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh mengubah status masalah';
  end if;
  if p_status not in ('terbuka', 'selesai', 'diabaikan') then raise exception 'Status tidak dikenal'; end if;
  update public.isu set status = p_status,
         diselesaikan_at = case when p_status = 'terbuka' then null else now() end,
         diselesaikan_oleh = case when p_status = 'terbuka' then null else me end,
         catatan = case when p_status = 'terbuka' then catatan else nullif(trim(coalesce(p_catatan, '')), '') end
   where id = p_id;
  if not found then raise exception 'Masalah tidak ditemukan'; end if;
exception when unique_violation then
  raise exception 'Masalah yang sama sudah terbuka';
end;
$$;

revoke all on function public.admin_periksa_isu() from public, anon;
revoke all on function public.admin_daftar_isu(text) from public, anon;
revoke all on function public.admin_buat_isu(text, text, text, text, text, text) from public, anon;
revoke all on function public.admin_ubah_status_isu(bigint, text, text) from public, anon;
grant execute on function public.admin_periksa_isu() to authenticated;
grant execute on function public.admin_daftar_isu(text) to authenticated;
grant execute on function public.admin_buat_isu(text, text, text, text, text, text) to authenticated;
grant execute on function public.admin_ubah_status_isu(bigint, text, text) to authenticated;
