-- Konfirmasi jadwal bulanan: guru memastikan jam semua murid yang sedang belajar dan jam kosongnya benar. 100 XP, sekali per bulan kalender (WIB).
-- Syarat diperiksa di server: tidak ada murid berjalan tanpa jam, dan ada jam kosong ATAU guru menyatakan penuh. Mulai Januari 2027.
create table public.guru_konfirmasi (
  email text not null,
  bulan date not null,
  dikonfirmasi_at timestamptz not null default now(),
  murid integer not null,
  kosong_menit integer not null,
  primary key (email, bulan)
);
alter table public.guru_konfirmasi enable row level security;
revoke all on public.guru_konfirmasi from anon, authenticated;

-- Murid yang masa belajarnya belum habis tetapi belum punya jam. Yang sedang diajukan keluar atau ganti pengajar tidak dihitung.
create function public._guru_belum_jam(e text) returns text[]
language sql stable security definer set search_path to 'public' as $$
  select coalesce(array_agg(distinct lower(k.peserta_email)), '{}') from public.kelas_murid k
  where lower(k.pengajar_email) = e and k.status = 'aktif'
    and coalesce((select t.berakhir from public._periode_tanggal(k.periode, k.gelombang) t), public.hari_ini_wib()) >= public.hari_ini_wib()
    and not exists (select 1 from public.penugasan t where lower(t.peserta_email) = lower(k.peserta_email))
    and not exists (select 1 from public.permintaan_ganti g where lower(g.peserta_email) = lower(k.peserta_email) and g.status = 'diproses')
    and not exists (select 1 from public.permintaan_keluar x where lower(x.pengajar_email) = e and lower(x.peserta_email) = lower(k.peserta_email)
      and (x.status = 'menunggu' or (x.status = 'disetujui' and x.diputuskan_at > k.dibuat_at)))
$$;

-- Jam kosong per minggu yang belum dipakai murid (jadwal_kosong berisi potongan 10 menit).
create function public._guru_kosong_menit(e text) returns integer
language sql stable security definer set search_path to 'public' as $$
  select 10 * count(*)::int from public.jadwal_kosong j where lower(j.pengajar_email) = e
    and not exists (select 1 from public.penugasan t where lower(t.pengajar_email) = e and t.hari = j.hari
      and public.menit_dari(j.jam) < public.menit_dari(t.jam) + t.menit and public.menit_dari(j.jam) + 10 > public.menit_dari(t.jam))
$$;

create function public.guru_konfirmasi_status(p_lihat text default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare e text := public._email_lihat(p_lihat); b date := date_trunc('month', public.hari_ini_wib())::date;
begin
  if not exists (select 1 from public.pengajar where lower(email) = e and aktif) then raise exception 'Khusus pengajar.'; end if;
  if b < date '2027-01-01' then return null; end if;
  return jsonb_build_object('bulan', b, 'sudah', (select dikonfirmasi_at from public.guru_konfirmasi where email = e and bulan = b), 'belum_jam', to_jsonb(public._guru_belum_jam(e)), 'kosong_menit', public._guru_kosong_menit(e));
end $$;

-- Hanya untuk akun guru sendiri: Pembina tidak bisa mengonfirmasi atas nama guru.
create function public.guru_konfirmasi_jadwal(p_penuh boolean) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare e text := lower(coalesce(auth.jwt() ->> 'email', '')); b date := date_trunc('month', public.hari_ini_wib())::date; n int; k int; t timestamptz;
begin
  if not exists (select 1 from public.pengajar where lower(email) = e and aktif) then raise exception 'Khusus pengajar.'; end if;
  if b < date '2027-01-01' then raise exception 'Konfirmasi jadwal dimulai 1 Januari 2027.'; end if;
  n := cardinality(public._guru_belum_jam(e)); k := public._guru_kosong_menit(e);
  if n > 0 then raise exception 'Masih ada % murid yang belum punya jam. Isi jamnya dulu.', n; end if;
  if k = 0 and p_penuh is not true then raise exception 'Jam kosong belum diisi. Isi dulu, atau nyatakan bahwa Anda sedang penuh.'; end if;
  if k > 0 and p_penuh then raise exception 'Masih ada jam kosong yang tercatat. Hapus dulu kalau Anda sudah penuh.'; end if;
  insert into public.guru_konfirmasi (email, bulan, murid, kosong_menit)
    values (e, b, (select count(distinct lower(peserta_email)) from public.penugasan where lower(pengajar_email) = e), k) on conflict do nothing;
  select dikonfirmasi_at into t from public.guru_konfirmasi where email = e and bulan = b;
  return jsonb_build_object('sudah', t);
end $$;

-- Pengingat tanggal 1, 4, 8, dan 15 pukul 09.00 WIB. Berhenti setelah guru mengonfirmasi. Masuk kotak Notifikasi, dan ke HP bila notifikasinya menyala.
create function public.kirim_pengingat_jadwal(p_hari date default public.hari_ini_wib()) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare b date := date_trunc('month', p_hari)::date; n int;
begin
  if b < date '2027-01-01' or extract(day from p_hari) not in (1, 4, 8, 15) then return 0; end if;
  insert into public.notifikasi (email, judul, isi)
  select lower(p.email), 'Konfirmasi jadwal bulan ini', 'Cocokkan jam murid dan jam kosong Anda, supaya kami bisa mencarikan murid yang pas. Buka Saya, lalu Konfirmasi jadwal. Dapat 100 XP.'
  from public.pengajar p
  where p.aktif and exists (select 1 from auth.users u where lower(u.email) = lower(p.email))
    and not exists (select 1 from public.guru_konfirmasi g where g.email = lower(p.email) and g.bulan = b)
    and not exists (select 1 from public.notifikasi x where lower(x.email) = lower(p.email) and x.judul = 'Konfirmasi jadwal bulan ini' and x.dibuat_at > now() - interval '20 hours');
  get diagnostics n = row_count; return n;
end $$;

revoke all on function public._guru_belum_jam(text), public._guru_kosong_menit(text), public.guru_konfirmasi_status(text), public.guru_konfirmasi_jadwal(boolean), public.kirim_pengingat_jadwal(date) from public, anon, authenticated;
grant execute on function public.guru_konfirmasi_status(text), public.guru_konfirmasi_jadwal(boolean) to authenticated;

-- Latihan "Konfirmasi jadwal" ikut dihitung.
alter table public.guru_latihan drop constraint guru_latihan_misi_check;
alter table public.guru_latihan add constraint guru_latihan_misi_check check (misi in ('sertifikat', 'waktu', 'ubah', 'lapor', 'jam', 'catatan', 'absen', 'pengganti', 'mukafaah', 'peringkat', 'konfirmasi'));

-- Tiga fungsi peringkat ditambah satu bagian, sisanya tetap.
do $do$
declare r record; s text; b text;
begin
  for r in select * from (values
    ('public.guru_latihan_lulus(text[])', $q$'peringkat')$q$, $q$'peringkat', 'konfirmasi')$q$),
    ('public._xp_guru(date)', $q$select l.email, (l.lulus_at$q$, $q$select g.email, (g.dikonfirmasi_at at time zone 'Asia/Jakarta')::date, 'jadwal', 100, null from public.guru_konfirmasi g
    union all
    select l.email, (l.lulus_at$q$),
    ('public.owner_peringkat_guru(text)', $q$'posisi', p.posisi,$q$, $q$'posisi', p.posisi, 'belum_jam', cardinality(public._guru_belum_jam(p.email)), 'kosong_menit', public._guru_kosong_menit(p.email),
      'jadwal', (select g.dikonfirmasi_at from public.guru_konfirmasi g where g.email = p.email and g.bulan = date_trunc('month', public.hari_ini_wib())::date),$q$)
  ) v(f, lama, baru) loop
    s := pg_get_functiondef(r.f::regprocedure); b := replace(s, r.lama, r.baru);
    if b = s then raise exception 'Bagian yang diubah tidak ditemukan di %', r.f; end if;
    execute b;
  end loop;
end $do$;

select cron.schedule('pengingat-jadwal', '0 2 * * *', 'select public.kirim_pengingat_jadwal()');
