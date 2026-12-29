-- Halaman Gaji admin + bonus After Sales 1% dari total omset per siklus (tanggal 10 sampai 9).
-- Angka omset sama dengan Beranda Pembina (owner_periode, bagian "uang"). Kalau definisi di sana berubah, ubah juga _omset_total.
-- Syarat cair: omset siklus DI ATAS batas. Batas Rp65.000.000 untuk siklus 10 Nov 2026, lalu naik 10% dari batas sebelumnya tiap siklus.
-- Satu siklus hanya dibayar sekali (kunci = mulai), juga kalau orang After Sales diganti. Tanpa foreign key ke staf supaya ganti admin tidak gagal.
-- Baris bonus_staf_bayar hanya ada setelah Finance mentransfer dan mengunggah bukti; angkanya dibekukan saat itu.
-- Bukti di bucket privat bukti-gaji, folder bonus/<email>/ (unggah: kebijakan bukti_gaji_unggah yang sudah ada).

create table if not exists public.bonus_staf_bayar (
  email text not null,
  mulai date not null,
  akhir date not null,
  omset bigint not null,
  batas bigint not null,
  jumlah integer not null check (jumlah > 0),
  path text not null unique,
  dibayar_tgl date not null,
  oleh text not null,
  dibuat_at timestamptz not null default now(),
  primary key (mulai)
);
alter table public.bonus_staf_bayar enable row level security;
revoke all on public.bonus_staf_bayar from anon, authenticated;

create or replace function public._batas_bonus(p_mulai date)
returns bigint language sql immutable set search_path to 'public' as $$
  select round(65000000 * power(1.1, (extract(year from p_mulai) - 2026) * 12 + extract(month from p_mulai) - 11))::bigint;
$$;

create or replace function public._omset_total(p_mulai date, p_akhir date)
returns bigint language sql stable security definer set search_path to 'public' as $$
  with dml as (
    select wa_kanon(hp) w, coalesce(nominal, 0) nominal, tanggal_closing tgl,
           case when tipe_customer ilike '%lama%' then 'daftar_ulang' else 'baru' end jenis
    from deal_maker_lead where status_closing = 'Closing' and tanggal_closing is not null
  ),
  web as (
    select (p.lunas_at at time zone 'Asia/Jakarta')::date tgl, p.total nominal
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total, 0) > 0
      and not exists (select 1 from dml d where d.w = wa_kanon(p.wa) and d.w <> ''
          and (p.daftar_ulang_dari is null or (d.jenis = 'daftar_ulang' and abs(d.tgl - (p.lunas_at at time zone 'Asia/Jakarta')::date) <= 14)))
  ),
  semua as (
    select tgl, nominal from dml
    union all select tgl, nominal from web
    union all select tanggal, nominal from owner_du_bukti where kepastian = 'pasti'
  )
  select coalesce(sum(nominal), 0)::bigint from semua
  where tgl between p_mulai and least(p_akhir, (now() at time zone 'Asia/Jakarta')::date);
$$;

-- Siklus bonus mulai 10 November 2026 sampai siklus yang sedang berjalan.
create or replace function public._bonus_baris(p_email text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  with s as (
    select g::date mulai, (g + interval '1 month' - interval '1 day')::date akhir
    from generate_series(timestamp '2026-11-10', (now() at time zone 'Asia/Jakarta')::date::timestamp, interval '1 month') g
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'mulai', s.mulai, 'akhir', s.akhir,
      'berjalan', s.akhir >= (now() at time zone 'Asia/Jakarta')::date,
      'omset', coalesce(b.omset, o.n), 'batas', coalesce(b.batas, public._batas_bonus(s.mulai)),
      'jumlah', coalesce(b.jumlah, case when o.n > public._batas_bonus(s.mulai) then round(o.n * 0.01)::int else 0 end),
      'dibayar_tgl', b.dibayar_tgl, 'path', b.path) order by s.mulai desc), '[]'::jsonb)
  from s
  left join bonus_staf_bayar b on b.mulai = s.mulai
  cross join lateral (select case when b.mulai is null then public._omset_total(s.mulai, s.akhir) end as n) o
  where b.mulai is null or b.email = p_email; /* siklus yang sudah dibayar ke orang lain tidak tampil */
$$;
revoke execute on function public._batas_bonus(date), public._omset_total(date, date), public._bonus_baris(text) from public, anon, authenticated;

create or replace function public.staf_gaji_saya(p_lihat text default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', '')); t text := lower(btrim(coalesce(p_lihat, ''))); s public.staf;
begin
  if t <> '' and t <> em then
    if not public.staf_owner(em) then raise exception 'Data ini hanya untuk yang bersangkutan dan Pembina.'; end if;
    em := t;
  end if;
  select * into s from staf where lower(email) = em and aktif;
  if s.email is null then raise exception 'Halaman ini khusus tim admin.'; end if;
  return jsonb_build_object('nama', s.nama, 'peran', s.peran, 'gaji', s.gaji_bulanan,
    'riwayat_gaji', coalesce((select jsonb_agg(jsonb_build_object('bulan', g.bulan, 'jumlah', g.jumlah, 'status', g.status, 'dibayar_tgl', g.dibayar_tgl) order by g.bulan desc)
                              from gaji_staf_bayar g where g.email = s.email), '[]'::jsonb),
    'bonus', case when s.peran = 'aftersales' then public._bonus_baris(s.email) else '[]'::jsonb end);
end $$;

create or replace function public.keu_bonus_daftar()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email', s.email, 'nama', s.nama, 'bonus', public._bonus_baris(s.email)) order by s.nama)
                   from staf s where s.aktif and s.peran = 'aftersales'), '[]'::jsonb);
end $$;

-- p_jumlah = angka yang dilihat Finance saat mentransfer; kalau omset sudah berubah, ditolak supaya dicek ulang.
create or replace function public.keu_bonus_bayar(p_email text, p_mulai date, p_jumlah integer, p_path text, p_tgl date)
returns void language plpgsql security definer set search_path to 'public' as $$
declare s public.staf; v_akhir date; v_omset bigint; v_jumlah int; hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  select * into s from staf where email = lower(p_email) and aktif and peran = 'aftersales';
  if s.email is null then raise exception 'Bonus ini khusus After Sales.'; end if;
  if p_mulai is null or extract(day from p_mulai) <> 10 or p_mulai < date '2026-11-10' then raise exception 'Siklus tidak dikenal.'; end if;
  v_akhir := (p_mulai + interval '1 month' - interval '1 day')::date;
  if v_akhir >= hari then raise exception 'Siklus ini belum selesai.'; end if;
  if p_tgl is null or p_tgl > hari or p_tgl <= v_akhir then raise exception 'Tanggal transfer tidak wajar.'; end if;
  if split_part(p_path, '/', 1) <> 'bonus' or split_part(p_path, '/', 2) <> s.email
     or not exists (select 1 from storage.objects o where o.bucket_id = 'bukti-gaji' and o.name = p_path) then
    raise exception 'Bukti transfer belum terunggah.';
  end if;
  if exists (select 1 from bonus_staf_bayar where mulai = p_mulai) then raise exception 'Bonus siklus ini sudah dicatat.'; end if;
  v_omset := public._omset_total(p_mulai, v_akhir);
  v_jumlah := round(v_omset * 0.01)::int;
  if v_omset <= public._batas_bonus(p_mulai) then raise exception 'Omset siklus ini tidak melewati batas, bonus tidak cair.'; end if;
  if v_jumlah is distinct from p_jumlah then raise exception 'Angka bonus berubah. Muat ulang, lalu cocokkan lagi.'; end if;
  insert into bonus_staf_bayar (email, mulai, akhir, omset, batas, jumlah, path, dibayar_tgl, oleh)
  values (s.email, p_mulai, v_akhir, v_omset, public._batas_bonus(p_mulai), v_jumlah, p_path, p_tgl, lower(auth.jwt() ->> 'email'));
  insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('bonus_after_sales', 'Bonus sudah ditransfer',
          'Siklus ' || to_char(p_mulai, 'DD/MM') || ' sampai ' || to_char(v_akhir, 'DD/MM') || ' · Rp' || replace(to_char(v_jumlah, 'FM999,999,999'), ',', '.'),
          p_mulai::text, s.email, '/gaji');
end $$;

-- Salah centang: hanya Pembina yang bisa membatalkan.
create or replace function public.keu_bonus_batal(p_email text, p_mulai date)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina yang bisa membatalkan.'; end if;
  delete from bonus_staf_bayar where email = lower(p_email) and mulai = p_mulai;
end $$;

create or replace function public._boleh_lihat_bukti_gaji(p_path text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public._boleh_keuangan()
      or exists (select 1 from public.mukafaah_bukti b where b.path = p_path and lower(b.pengajar_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      or exists (select 1 from public.pengembalian_dana k where k.path = p_path and lower(k.pengajar_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      or exists (select 1 from public.bonus_staf_bayar s where s.path = p_path and s.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

revoke execute on function public.staf_gaji_saya(text), public.keu_bonus_daftar(), public.keu_bonus_bayar(text, date, integer, text, date), public.keu_bonus_batal(text, date) from public, anon;
grant execute on function public.staf_gaji_saya(text), public.keu_bonus_daftar(), public.keu_bonus_bayar(text, date, integer, text, date), public.keu_bonus_batal(text, date) to authenticated;
