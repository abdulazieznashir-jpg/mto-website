-- Sertifikat hafalan per juz: guru memilih predikat ujian, sertifikat langsung bernomor dan bisa dicek keasliannya.
-- Aturan Pembina (31 Des 2026): predikat minimal Jayyid, angka nilai tidak dicatat dan tidak dicetak, tanda tangan tercetak otomatis.
-- Gambar tanda tangan TIDAK ditulis di berkas ini (repo dan website bisa dibaca orang). Tanda tangan Pembina diisi langsung ke sertifikat_ttd.

create table public.sertifikat (
  id bigint generated always as identity primary key,
  kode text not null unique,
  nomor text not null unique,
  kelas_id bigint references public.kelas_murid(id) on delete set null,
  peserta_email text not null,
  nama text not null,
  juz smallint not null check (juz between 1 and 30),
  predikat text not null check (predikat in ('Mumtaz', 'Jayyid Jiddan', 'Jayyid')),
  pengajar_email text not null,
  pengajar_nama text not null,
  tanggal date not null,
  status text not null default 'terbit' check (status in ('terbit', 'batal')),
  halaman_sebelum smallint,
  dibuat_oleh text not null,
  dibuat_at timestamptz not null default now(),
  batal_oleh text,
  batal_at timestamptz,
  batal_alasan text
);
create unique index sertifikat_satu_per_juz on public.sertifikat (lower(peserta_email), juz) where status = 'terbit';
create index sertifikat_kelas on public.sertifikat (kelas_id);

create table public.sertifikat_ttd (
  email text primary key,
  png text not null check (length(png) <= 80000 and png ~ '^data:image/png;base64,[A-Za-z0-9+/]+=*$'),
  diubah_at timestamptz not null default now()
);
alter table public.sertifikat enable row level security;
alter table public.sertifikat_ttd enable row level security;
revoke all on public.sertifikat, public.sertifikat_ttd from anon, authenticated;

-- After Sales aktif dan Pembina.
create function public._sertifikat_admin() returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.staf_owner(auth.jwt() ->> 'email')
      or exists (select 1 from public.staf where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and peran = 'aftersales' and aktif)
$$;

create function public._sertifikat_ringkas(s public.sertifikat) returns jsonb language sql stable set search_path to 'public' as $$
  select jsonb_build_object('id', s.id, 'nomor', s.nomor, 'nama', s.nama, 'juz', s.juz, 'predikat', s.predikat,
    'guru', s.pengajar_nama, 'tanggal', s.tanggal, 'status', s.status, 'batal_alasan', s.batal_alasan)
$$;

-- Isi lengkap untuk menggambar sertifikat, termasuk tanda tangan. Hanya dipanggil fungsi lain setelah hak akses diperiksa.
create function public._sertifikat_lengkap(s public.sertifikat) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select public._sertifikat_ringkas(s) || jsonb_build_object('kode', s.kode,
    'ttd_founder', (select png from public.sertifikat_ttd where public.staf_owner(email)),
    'ttd_guru', (select png from public.sertifikat_ttd where email = lower(s.pengajar_email)))
$$;

-- Dibaca sebelum formulir dibuka: sertifikat yang sudah ada dan apakah guru sudah punya tanda tangan.
create function public.guru_sertifikat_murid(p_kelas_id bigint, p_lihat text default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare e text := public._email_lihat(p_lihat); k public.kelas_murid;
begin
  select * into k from public.kelas_murid where id = p_kelas_id;
  if not found or e = '' or lower(k.pengajar_email) <> e then raise exception 'Murid ini bukan murid Anda.'; end if;
  return jsonb_build_object(
    'ttd', exists (select 1 from public.sertifikat_ttd where email = e),
    'guru', (select nama from public.pengajar where lower(email) = e),
    'daftar', coalesce((select jsonb_agg(public._sertifikat_ringkas(s) || jsonb_build_object('milik', lower(s.pengajar_email) = e) order by s.juz)
      from public.sertifikat s where lower(s.peserta_email) = lower(k.peserta_email) and s.status = 'terbit'), '[]'::jsonb));
end $$;

create function public.guru_sertifikat_buat(p_kelas_id bigint, p_juz integer, p_predikat text, p_nama text, p_ttd text default null) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  k public.kelas_murid := public._kelas_boleh_ubah(p_kelas_id);
  g public.pengajar; s public.sertifikat; nm text := btrim(regexp_replace(coalesce(p_nama, ''), '\s+', ' ', 'g'));
  awal text; urut integer; pe text; lama smallint;
begin
  select * into g from public.pengajar where lower(email) = lower(k.pengajar_email);
  if not found or not g.aktif then raise exception 'Akun pengajar tidak aktif.'; end if;
  if p_juz is null or p_juz not between 1 and 30 then raise exception 'Pilih juz 1 sampai 30.'; end if;
  if p_predikat is null or p_predikat not in ('Mumtaz', 'Jayyid Jiddan', 'Jayyid') then raise exception 'Sertifikat hanya untuk predikat Jayyid ke atas.'; end if;
  if length(nm) not between 3 and 60 or nm ~ '[<>[:cntrl:]]' then raise exception 'Nama di sertifikat harus 3 sampai 60 huruf.'; end if;

  -- Guru menandatangani sendiri; Pembina yang membuat atas nama guru tidak bisa mengisi tanda tangan guru.
  if nullif(p_ttd, '') is not null and me = lower(k.pengajar_email) and not public.staf_owner(me) then
    if length(p_ttd) > 80000 or p_ttd !~ '^data:image/png;base64,[A-Za-z0-9+/]+=*$' then raise exception 'Tanda tangan tidak terbaca. Coba lagi.'; end if;
    insert into public.sertifikat_ttd (email, png) values (me, p_ttd) on conflict (email) do update set png = excluded.png, diubah_at = now();
  end if;
  if me = lower(k.pengajar_email) and not exists (select 1 from public.sertifikat_ttd where email = me) then raise exception 'Isi tanda tangan Anda dulu.'; end if;

  awal := 'MTO/TFZ/' || lpad(p_juz::text, 2, '0') || '/' || coalesce(k.gelombang, '') || k.periode || '/';
  perform pg_advisory_xact_lock(hashtext('sertifikat')); -- nomor urut dan "satu per juz" tidak boleh balapan
  if exists (select 1 from public.sertifikat where lower(peserta_email) = lower(k.peserta_email) and juz = p_juz and status = 'terbit') then
    raise exception 'Murid ini sudah punya sertifikat Juz %.', p_juz;
  end if;
  select coalesce(max(substr(nomor, length(awal) + 1)::integer), 0) + 1 into urut from public.sertifikat where left(nomor, length(awal)) = awal;

  -- Pencapaian murid ikut terisi penuh (20 halaman); nilai lama disimpan supaya bisa dikembalikan bila dibatalkan.
  select email into pe from public.peserta where lower(email) = lower(k.peserta_email);
  if pe is not null then
    select halaman into lama from public.progres_juz where email = pe and juz = p_juz;
    insert into public.progres_juz (email, juz, halaman, diperbarui_at) values (pe, p_juz, 20, now())
      on conflict (email, juz) do update set halaman = 20, diperbarui_at = now();
  end if;

  insert into public.sertifikat (kode, nomor, kelas_id, peserta_email, nama, juz, predikat, pengajar_email, pengajar_nama, tanggal, halaman_sebelum, dibuat_oleh)
  values (substr(replace(gen_random_uuid()::text, '-', ''), 1, 12), awal || lpad(urut::text, 3, '0'), k.id, lower(k.peserta_email), nm, p_juz, p_predikat,
    lower(k.pengajar_email), g.nama, (now() at time zone 'Asia/Jakarta')::date, coalesce(lama, 0), me)
  returning * into s;
  return public._sertifikat_lengkap(s);
end $$;

-- Unduh ulang: guru yang menerbitkan, murid pemiliknya, After Sales, dan Pembina.
create function public.sertifikat_ambil(p_id bigint) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); s public.sertifikat;
begin
  select * into s from public.sertifikat where id = p_id;
  if not found or me = '' or not (me in (lower(s.pengajar_email), lower(s.peserta_email)) or public._sertifikat_admin()) then raise exception 'Sertifikat tidak ditemukan.'; end if;
  if s.status <> 'terbit' then raise exception 'Sertifikat ini sudah dibatalkan.'; end if;
  return public._sertifikat_lengkap(s);
end $$;

create function public.sertifikat_saya() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(public._sertifikat_ringkas(s) order by s.juz), '[]'::jsonb) from public.sertifikat s
  where lower(s.peserta_email) = lower(auth.jwt() ->> 'email') and s.status = 'terbit'
$$;

create function public.sertifikat_daftar(p_cari text default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare c text := lower(btrim(coalesce(p_cari, '')));
begin
  if not public._sertifikat_admin() then raise exception 'Khusus After Sales dan Pembina.'; end if;
  return coalesce((select jsonb_agg(public._sertifikat_ringkas(t.s) order by (t.s).id desc) from (
    select s from public.sertifikat s where c = '' or position(c in lower(s.nama || ' ' || s.nomor || ' ' || s.pengajar_nama)) > 0 order by s.id desc limit 100) t), '[]'::jsonb);
end $$;

create function public.sertifikat_batal(p_id bigint, p_alasan text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare s public.sertifikat; al text := btrim(coalesce(p_alasan, ''));
begin
  if not public._sertifikat_admin() then raise exception 'Khusus After Sales dan Pembina.'; end if;
  if length(al) not between 3 and 300 then raise exception 'Tuliskan alasannya (3 sampai 300 huruf).'; end if;
  update public.sertifikat set status = 'batal', batal_at = now(), batal_oleh = lower(auth.jwt() ->> 'email'), batal_alasan = al
    where id = p_id and status = 'terbit' returning * into s;
  if not found then raise exception 'Sertifikat tidak ditemukan atau sudah dibatalkan.'; end if;
  update public.progres_juz set halaman = s.halaman_sebelum, diperbarui_at = now()
    where lower(email) = lower(s.peserta_email) and juz = s.juz and halaman = 20 and s.halaman_sebelum is not null;
  return public._sertifikat_ringkas(s);
end $$;

-- Publik (halaman cek-sertifikat): butuh kode acak dari QR, jadi daftar murid tidak bisa ditebak. Tanpa email dan alasan pembatalan.
create function public.sertifikat_cek(p_kode text) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select public._sertifikat_ringkas(s) - 'id' - 'batal_alasan' from public.sertifikat s where s.kode = lower(btrim(p_kode))
$$;

revoke all on function public._sertifikat_admin(), public._sertifikat_ringkas(public.sertifikat), public._sertifikat_lengkap(public.sertifikat),
  public.guru_sertifikat_murid(bigint, text), public.guru_sertifikat_buat(bigint, integer, text, text, text), public.sertifikat_ambil(bigint),
  public.sertifikat_saya(), public.sertifikat_daftar(text), public.sertifikat_batal(bigint, text), public.sertifikat_cek(text) from public, anon, authenticated;
grant execute on function public.guru_sertifikat_murid(bigint, text), public.guru_sertifikat_buat(bigint, integer, text, text, text), public.sertifikat_ambil(bigint),
  public.sertifikat_saya(), public.sertifikat_daftar(text), public.sertifikat_batal(bigint, text) to authenticated;
grant execute on function public.sertifikat_cek(text) to anon, authenticated;
