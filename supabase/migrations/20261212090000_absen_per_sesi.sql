-- Absen per sesi (WFH): dalam sehari ada beberapa sesi kerja, tiap sesi absen mulai dan selesai,
-- dengan timer berjalan di dashboard staf.
-- Jadwal sesi (WIB): Pagi 08.00–11.00, Siang 13.00–14.50, Sore 16.00–17.00,
-- Ba'da Maghrib 18.10–19.00, Ba'da Isya 20.00–21.00.
-- Terhubung ke absensi_staf: mulai sesi pertama = absen masuk harian; selesai sesi terakhir = absen pulang.

create table if not exists public.sesi_kerja (
  no smallint primary key,
  nama text not null,
  mulai time not null,
  selesai time not null,
  aktif boolean not null default true
);
insert into public.sesi_kerja (no, nama, mulai, selesai) values
  (1, 'Pagi', '08:00', '11:00'),
  (2, 'Siang', '13:00', '14:50'),
  (3, 'Sore', '16:00', '17:00'),
  (4, 'Ba''da Maghrib', '18:10', '19:00'),
  (5, 'Ba''da Isya', '20:00', '21:00')
on conflict (no) do nothing;

create table if not exists public.absensi_sesi (
  email text not null,
  tanggal date not null,
  sesi_no smallint not null references public.sesi_kerja(no),
  masuk_at timestamptz not null default now(),
  keluar_at timestamptz,
  keluar_otomatis boolean not null default false,
  selisih_masuk_menit integer,
  primary key (email, tanggal, sesi_no)
);

alter table public.staf add column if not exists pakai_sesi boolean not null default false;
update public.staf set pakai_sesi = true where aktif;

alter table public.sesi_kerja enable row level security;
alter table public.absensi_sesi enable row level security;
revoke all on public.sesi_kerja, public.absensi_sesi from anon, authenticated;

-- Waktu WIB sebuah jam pada tanggal tertentu.
create or replace function public.sesi_ts(d date, t time)
returns timestamptz language sql immutable as $$ select (d + t) at time zone 'Asia/Jakarta' $$;

-- Sesi yang terbuka lebih dari 30 menit setelah jadwal selesai ditutup pada jam selesai jadwal.
create or replace function public.sesi_tutup_basi(p_email text)
returns void language sql security definer set search_path to 'public' as $$
  update public.absensi_sesi a set keluar_at = greatest(a.masuk_at, public.sesi_ts(a.tanggal, k.selesai)), keluar_otomatis = true
  from public.sesi_kerja k
  where k.no = a.sesi_no and a.email = p_email and a.keluar_at is null
    and now() > public.sesi_ts(a.tanggal, k.selesai) + interval '30 minutes';
$$;

create or replace function public.sesi_json(p_email text, d date)
returns json language sql stable security definer set search_path to 'public' as $$
  select json_build_object(
    'tanggal', d,
    'sekarang', now(),
    'total_menit', coalesce((select round(sum(extract(epoch from (coalesce(a.keluar_at, now()) - a.masuk_at))) / 60)::int
                             from public.absensi_sesi a where a.email = p_email and a.tanggal = d), 0),
    'sesi', coalesce((
      select json_agg(json_build_object(
        'no', k.no, 'nama', k.nama,
        'mulai', to_char(k.mulai, 'HH24:MI'), 'selesai', to_char(k.selesai, 'HH24:MI'),
        'masuk_at', a.masuk_at, 'keluar_at', a.keluar_at, 'keluar_otomatis', coalesce(a.keluar_otomatis, false),
        'selisih_masuk_menit', a.selisih_masuk_menit
      ) order by k.no)
      from public.sesi_kerja k
      left join public.absensi_sesi a on a.sesi_no = k.no and a.email = p_email and a.tanggal = d
      where k.aktif
    ), '[]'::json)
  )
$$;

create or replace function public.sesi_hari_ini()
returns json language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not exists (select 1 from public.staf where email = me and aktif and pakai_sesi) then
    return null;
  end if;
  perform public.sesi_tutup_basi(me);
  return public.sesi_json(me, public.hari_ini_wib());
end $$;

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
  if now() < public.sesi_ts(d, k.mulai) - interval '15 minutes' then
    raise exception 'Sesi % baru bisa dimulai 15 menit sebelum %', k.nama, to_char(k.mulai, 'HH24.MI');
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

create or replace function public.sesi_keluar(p_no smallint)
returns json language plpgsql security definer set search_path to 'public' as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  n int;
begin
  update public.absensi_sesi set keluar_at = now()
    where email = me and tanggal = d and sesi_no = p_no and keluar_at is null;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Sesi ini belum dimulai atau sudah selesai'; end if;
  -- Selesai sesi terakhir hari ini = absen pulang harian.
  if p_no = (select max(no) from public.sesi_kerja where aktif) then
    begin
      perform public.absen_pulang();
    exception when others then null;
    end;
  end if;
  return public.sesi_json(me, d);
end $$;

-- Rekap per sesi untuk Owner.
create or replace function public.rekap_sesi(p_tanggal date default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare d date := coalesce(p_tanggal, public.hari_ini_wib()); s record; hasil json;
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'abdulaziez.nashir@gmail.com' then
    raise exception 'Hanya Owner yang boleh melihat rekap sesi';
  end if;
  for s in select email from public.staf where aktif and pakai_sesi loop
    perform public.sesi_tutup_basi(s.email);
  end loop;
  select coalesce(json_object_agg(st.email, public.sesi_json(st.email, d)), '{}'::json) into hasil
    from public.staf st where st.aktif and st.pakai_sesi;
  return hasil;
end $$;

revoke all on function public.sesi_ts(date, time), public.sesi_tutup_basi(text), public.sesi_json(text, date) from public, anon, authenticated;
revoke all on function public.sesi_hari_ini(), public.sesi_masuk(smallint), public.sesi_keluar(smallint), public.rekap_sesi(date) from public, anon;
grant execute on function public.sesi_hari_ini(), public.sesi_masuk(smallint), public.sesi_keluar(smallint), public.rekap_sesi(date) to authenticated;
