-- Peringkat pengajar (XP). XP TIDAK disimpan: selalu dihitung dari riwayat yang sudah ada, jadi catatan yang dihapus ikut hilang XP-nya.
-- Aturan:
--   Lapor sesi 10 (kehadiran apa pun nilainya sama, supaya tidak ada dorongan menulis "hadir")
--     +5 bila dilaporkan paling lambat besoknya, +5 bila lengkap (hadir: capaian terisi; tidak hadir: otomatis lengkap).
--     Paling banyak 5 sesi per hari mengajar (jumlah murid tiap guru sangat berbeda) dan paling lambat 7 hari setelah sesi.
--   Buka website 5 per hari. Lulus latihan 25 sekali per misi. Murid lama dihubungi 5. Murid daftar ulang dan lunas 40.
-- Sertifikat sengaja TIDAK diberi XP, dan XP tidak dipakai menghitung mukafaah.

-- dicatat_at berubah setiap kali catatan disunting; dicatat_awal tetap, supaya menyunting tidak menghilangkan bonus tepat waktu.
alter table public.catatan_sesi add column dicatat_awal timestamptz;
update public.catatan_sesi set dicatat_awal = dicatat_at;
alter table public.catatan_sesi alter column dicatat_awal set default now();

create table public.guru_latihan (
  email text not null,
  misi text not null check (misi in ('sertifikat', 'waktu', 'ubah', 'lapor', 'jam', 'catatan', 'absen', 'pengganti', 'mukafaah', 'peringkat')),
  lulus_at timestamptz not null default now(),
  primary key (email, misi)
);
alter table public.guru_latihan enable row level security;
revoke all on public.guru_latihan from anon, authenticated;

-- Misi yang lulus dicatat dari HP guru. Hanya sekali per misi.
create function public.guru_latihan_lulus(p_misi text[]) returns boolean
language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not exists (select 1 from public.pengajar where lower(email) = me and aktif) then return false; end if;
  insert into public.guru_latihan (email, misi)
    select distinct me, m from unnest(p_misi) m where m in ('sertifikat', 'waktu', 'ubah', 'lapor', 'jam', 'catatan', 'absen', 'pengganti', 'mukafaah', 'peringkat')
    on conflict do nothing;
  return true;
end $$;

-- Satu baris per kejadian yang memberi XP, sejak tanggal p_dari.
create function public._xp_guru(p_dari date) returns table (email text, tanggal date, jenis text, xp integer, ket text)
language sql stable security definer set search_path to 'public' as $$
  with sesi as (
    select lower(k.pengajar_email) e, lower(k.peserta_email) pe, c.tanggal tgl, (c.dicatat_awal at time zone 'Asia/Jakarta')::date d, c.kehadiran, c.capaian,
      row_number() over (partition by lower(k.pengajar_email), c.tanggal order by c.dicatat_awal, c.id) no
    from public.catatan_sesi c join public.kelas_murid k on k.id = c.kelas_id
    where lower(c.dicatat_oleh) = lower(k.pengajar_email) and (c.dicatat_awal at time zone 'Asia/Jakarta')::date - c.tanggal <= 7
  ), semua as (
    select s.e, s.d, 'sesi'::text j, 10 + case when s.d - s.tgl <= 1 then 5 else 0 end + case when s.kehadiran <> 'H' or s.capaian is not null then 5 else 0 end x,
      coalesce((select p.nama from public.peserta p where lower(p.email) = s.pe limit 1), 'Murid') k
    from sesi s where s.no <= 5
    union all
    select distinct lower(o.email), o.tanggal, 'buka', 5, null::text from public.guru_online_riwayat o
    union all
    select l.email, (l.lulus_at at time zone 'Asia/Jakarta')::date, 'latihan', 25, l.misi from public.guru_latihan l
    union all
    select lower(k.pengajar_email), (k.dihubungi_at at time zone 'Asia/Jakarta')::date, 'hubungi', 5, coalesce((select p.nama from public.peserta p where lower(p.email) = lower(k.peserta_email) limit 1), 'Murid')
    from public.kelas_murid k where k.dihubungi_at is not null
    union all
    -- Daftar ulang dihitung untuk guru pada periode terakhir sebelum periode yang baru.
    select g.e, (p.lunas_at at time zone 'Asia/Jakarta')::date, 'daftar_ulang', 40, p.nama
    from public.pendaftaran p cross join lateral (
      select lower(k.pengajar_email) e from public.kelas_murid k
      where lower(k.peserta_email) = lower(p.email) and nullif(regexp_replace(k.periode, '\D', '', 'g'), '')::int < nullif(regexp_replace(p.periode_label, '\D', '', 'g'), '')::int
      order by nullif(regexp_replace(k.periode, '\D', '', 'g'), '')::int desc, k.id desc limit 1) g
    where p.daftar_ulang_dari is not null and p.lunas_at is not null and p.dihapus_at is null and p.status = 'diterima'
  )
  select e, d, j, x, k from semua where p_dari is null or d >= p_dari
$$;

create function public._xp_papan(p_dari date) returns table (email text, nama text, xp integer, posisi integer)
language sql stable security definer set search_path to 'public' as $$
  select t.e, t.nama, t.xp, case when t.xp > 0 then rank() over (order by t.xp desc)::int end from (
    select lower(p.email) e, p.nama, coalesce(sum(x.xp), 0)::int xp
    from public.pengajar p left join public._xp_guru(p_dari) x on x.email = lower(p.email)
    where p.aktif group by 1, 2) t
$$;

-- Untuk guru: posisinya sendiri, 10 teratas, dan orang tepat di atas dan di bawahnya. Yang belum aktif tidak disebut namanya ke guru lain.
create function public.guru_peringkat(p_rentang text default 'bulan', p_lihat text default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  e text := public._email_lihat(p_lihat); dari date := case when p_rentang = 'semua' then null else date_trunc('month', public.hari_ini_wib())::date end; r jsonb;
begin
  if not exists (select 1 from public.pengajar where lower(email) = e and aktif) then raise exception 'Khusus pengajar.'; end if;
  with papan as materialized (select * from public._xp_papan(dari)), urut as (select *, row_number() over (order by xp desc, nama) no from papan where xp > 0),
    aku as (select p.*, u.no from papan p left join urut u using (email) where p.email = e), milik as materialized (select * from public._xp_guru(dari) x where x.email = e)
  select jsonb_build_object('dari', dari, 'aktif', (select count(*) from urut),
    'saya', (select jsonb_build_object('nama', nama, 'xp', xp, 'posisi', posisi, 'kurang', (select min(u.xp) - a.xp from urut u where u.xp > a.xp)) from aku a),
    'papan', coalesce((select jsonb_agg(jsonb_build_object('posisi', u.posisi, 'nama', u.nama, 'xp', u.xp, 'saya', u.email = e) order by u.no) from urut u
      where u.no <= 10 or abs(u.no - (select no from aku)) <= 1), '[]'::jsonb),
    'rinci', coalesce((select jsonb_object_agg(jenis, jsonb_build_object('kali', n, 'xp', x)) from (select jenis, count(*) n, sum(xp) x from milik group by 1) t), '{}'::jsonb),
    'riwayat', coalesce((select jsonb_agg(jsonb_build_object('tanggal', tanggal, 'jenis', jenis, 'xp', xp, 'ket', ket) order by tanggal desc, jenis, ket)
      from (select * from milik order by tanggal desc, jenis, ket limit 60) t), '[]'::jsonb)) into r;
  return r;
end $$;

-- Untuk Pembina: semua pengajar, dari paling aktif sampai yang belum aktif sama sekali.
create function public.owner_peringkat_guru(p_rentang text default 'bulan') returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare dari date := case when p_rentang = 'semua' then null else date_trunc('month', public.hari_ini_wib())::date end;
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya untuk Pembina.'; end if;
  return (with x as materialized (select * from public._xp_guru(dari)), r as (select email, jenis, count(*) n, sum(xp) xp from x group by 1, 2)
    select coalesce(jsonb_agg(jsonb_build_object('nama', p.nama, 'xp', p.xp, 'posisi', p.posisi, 'akun', exists (select 1 from auth.users u where lower(u.email) = p.email),
      'murid', (select count(distinct lower(k.peserta_email)) from public.kelas_murid k where lower(k.pengajar_email) = p.email and k.status = 'aktif'),
      'rinci', coalesce((select jsonb_object_agg(r.jenis, jsonb_build_object('kali', r.n, 'xp', r.xp)) from r where r.email = p.email), '{}'::jsonb)) order by p.xp desc, p.nama), '[]'::jsonb)
    from public._xp_papan(dari) p);
end $$;

revoke all on function public.guru_latihan_lulus(text[]), public._xp_guru(date), public._xp_papan(date), public.guru_peringkat(text, text), public.owner_peringkat_guru(text) from public, anon, authenticated;
grant execute on function public.guru_latihan_lulus(text[]), public.guru_peringkat(text, text), public.owner_peringkat_guru(text) to authenticated;
