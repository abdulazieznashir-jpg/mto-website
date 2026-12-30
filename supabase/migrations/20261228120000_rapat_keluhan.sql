-- Rapat pengajar (absen + evaluasi + bonus kehadiran) dan daftar keluhan beserta tindak lanjutnya.
-- Semua akses lewat fungsi di bawah; tabel tidak bisa dibaca langsung.
create table if not exists public.rapat_pengisi (email text primary key, kelompok text not null check (kelompok in ('P','L')));
insert into public.rapat_pengisi (email, kelompok)
  select lower(email), case nama when 'Ustadzah Arifah' then 'P' else 'L' end from public.staf where nama in ('Ustadzah Arifah','Ustadz Fauzan')
  on conflict (email) do nothing;

create table if not exists public.rapat (
  id bigint generated always as identity primary key,
  tanggal date not null,
  gelombang text not null check (gelombang in ('G1','G2')),
  kelompok text not null check (kelompok in ('P','L')),
  evaluasi text, kendala text,
  tarif int not null default 30000,
  status text not null default 'draf' check (status in ('draf','disetujui')),
  dibayar_tgl date,
  dibuat_oleh text, diubah_at timestamptz not null default now(), disetujui_at timestamptz
);
-- Satu rapat per gelombang per bulan untuk tiap kelompok.
create unique index if not exists rapat_sebulan on public.rapat ((extract(year from tanggal)), (extract(month from tanggal)), gelombang, kelompok);
-- Referensi ke pengajar ikut berubah bila email pengajar diganti; riwayat bayar tidak boleh hilang karena pengajar dihapus.
create table if not exists public.rapat_hadir (rapat_id bigint not null references public.rapat(id) on delete cascade,
  email text not null references public.pengajar(email) on update cascade, primary key (rapat_id, email));

create table if not exists public.keluhan (
  id bigint generated always as identity primary key,
  kelompok text not null check (kelompok in ('P','L')),
  tanggal date not null default public.hari_ini_wib(),
  sumber text not null check (sumber in ('pengajar','peserta','wali','admin')),
  pengajar_email text references public.pengajar(email) on update cascade on delete set null, murid text,
  masalah text not null, tindak_lanjut text, pj text, tenggat date,
  status text not null default 'baru' check (status in ('baru','proses','selesai')),
  dibuat_oleh text, dibuat_at timestamptz not null default now(), selesai_at timestamptz,
  diubah_at timestamptz not null default now()
);
alter table public.rapat_pengisi enable row level security;
alter table public.rapat enable row level security;
alter table public.rapat_hadir enable row level security;
alter table public.keluhan enable row level security;
revoke all on public.rapat_pengisi, public.rapat, public.rapat_hadir, public.keluhan from anon, authenticated;

-- 'PL' = Pembina, 'P' / 'L' = pengisi akhwat / ikhwan, null = tidak berhak.
create or replace function public.rapat_akses() returns text language sql stable security definer set search_path to 'public' as $$
  select case when public.staf_owner(auth.jwt() ->> 'email') then 'PL'
    else (select p.kelompok from rapat_pengisi p join staf s on lower(s.email) = p.email and s.aktif where p.email = lower(coalesce(auth.jwt() ->> 'email', ''))) end
$$;

create or replace function public.rapat_data() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare a text := public.rapat_akses();
begin
  if a is null then raise exception 'Akses khusus HRD yang mengisi rapat dan Pembina.'; end if;
  return jsonb_build_object('akses', a, 'pembina', public.staf_owner(auth.jwt() ->> 'email'),
    'pengajar', (select coalesce(jsonb_agg(jsonb_build_object('email', lower(g.email), 'nama', g.nama, 'kelompok', g.jenis_kelamin, 'aktif', g.aktif) order by g.nama), '[]') from pengajar g
      where position(g.jenis_kelamin in a) > 0 and (g.aktif or exists (select 1 from rapat_hadir h where h.email = g.email) or exists (select 1 from keluhan k where k.pengajar_email = g.email))),
    'rapat', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('hadir', (select coalesce(jsonb_agg(lower(h.email)), '[]') from rapat_hadir h where h.rapat_id = r.id)) order by r.tanggal desc, r.gelombang), '[]') from rapat r where position(r.kelompok in a) > 0),
    'keluhan', (select coalesce(jsonb_agg(to_jsonb(k) || jsonb_build_object('pengajar_email', lower(k.pengajar_email)) order by (k.status = 'selesai'), k.tenggat nulls last, k.id desc), '[]') from keluhan k where position(k.kelompok in a) > 0));
end $$;

create or replace function public.rapat_simpan(p_id bigint, p_tanggal date, p_gel text, p_kelompok text, p_evaluasi text, p_kendala text, p_hadir text[])
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare a text := public.rapat_akses(); r rapat; v_id bigint;
begin
  if a is null or position(coalesce(p_kelompok, '?') in a) = 0 or length(p_kelompok) <> 1 then raise exception 'Anda tidak berhak mengisi rapat kelompok ini.'; end if;
  if p_tanggal is null or p_tanggal > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Isi tanggal rapat yang sudah berlangsung.'; end if;
  if exists (select 1 from unnest(coalesce(p_hadir, '{}')) e where not exists (select 1 from pengajar g where lower(g.email) = lower(e) and g.jenis_kelamin = p_kelompok))
    then raise exception 'Ada nama hadir yang bukan pengajar kelompok ini.'; end if;
  begin
    if p_id is null then
      insert into rapat (tanggal, gelombang, kelompok, evaluasi, kendala, dibuat_oleh)
      values (p_tanggal, p_gel, p_kelompok, p_evaluasi, p_kendala, lower(auth.jwt() ->> 'email')) returning id into v_id;
    else
      select * into r from rapat where id = p_id for update;
      if not found or position(r.kelompok in a) = 0 then raise exception 'Rapat tidak ditemukan.'; end if;
      if r.status <> 'draf' then raise exception 'Rapat sudah disetujui Pembina, tidak bisa diubah.'; end if;
      update rapat set tanggal = p_tanggal, gelombang = p_gel, kelompok = p_kelompok, evaluasi = p_evaluasi, kendala = p_kendala, diubah_at = now() where id = p_id;
      v_id := p_id;
    end if;
  exception when unique_violation then raise exception 'Rapat % bulan itu sudah diisi. Buka rapat yang sudah ada, jangan buat baru.', p_gel;
  end;
  delete from rapat_hadir where rapat_id = v_id;
  insert into rapat_hadir (rapat_id, email) select v_id, g.email from pengajar g where lower(g.email) in (select lower(e) from unnest(coalesce(p_hadir, '{}')) e);
  return v_id;
end $$;

create or replace function public.rapat_hapus(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare a text := public.rapat_akses();
begin
  if a is null then raise exception 'Tidak berhak.'; end if;
  delete from rapat where id = p_id and status = 'draf' and position(kelompok in a) > 0;
  if not found then raise exception 'Hanya rapat yang belum disetujui yang bisa dihapus.'; end if;
end $$;

-- Data yang dilihat Pembina harus masih sama (p_diubah), supaya tidak menyetujui daftar yang baru saja diubah.
create or replace function public.rapat_setujui(p_id bigint, p_ya boolean, p_diubah timestamptz default null) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina yang bisa menyetujui.'; end if;
  if p_ya then
    update rapat set status = 'disetujui', disetujui_at = now() where id = p_id and status = 'draf' and (p_diubah is null or diubah_at = p_diubah);
    if not found then raise exception 'Data rapat sudah berubah. Muat ulang lalu periksa lagi.'; end if;
  else
    update rapat set status = 'draf', disetujui_at = null where id = p_id and dibayar_tgl is null;
    if not found then raise exception 'Sudah ditandai dibayar; batalkan tanda bayarnya dulu.'; end if;
  end if;
end $$;

create or replace function public.rapat_bayar(p_id bigint, p_tgl date) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina yang bisa menandai pembayaran.'; end if;
  update rapat set dibayar_tgl = p_tgl where id = p_id and status = 'disetujui';
  if not found then raise exception 'Setujui rapatnya dulu.'; end if;
end $$;

create or replace function public.keluhan_simpan(p_id bigint, p_kelompok text, p_tanggal date, p_sumber text, p_pengajar text, p_murid text, p_masalah text, p_tindak text, p_pj text, p_tenggat date, p_status text, p_diubah timestamptz default null)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare a text := public.rapat_akses(); v_id bigint; guru text;
begin
  if a is null or coalesce(p_kelompok, '') not in ('P','L') or position(p_kelompok in a) = 0 then raise exception 'Anda tidak berhak mengisi keluhan kelompok ini.'; end if;
  if btrim(coalesce(p_masalah, '')) = '' then raise exception 'Tulis masalahnya.'; end if;
  if p_status <> 'baru' and (btrim(coalesce(p_tindak, '')) = '' or btrim(coalesce(p_pj, '')) = '') then raise exception 'Isi tindak lanjut dan penanggung jawabnya dulu.'; end if;
  select email into guru from pengajar where lower(email) = lower(p_pengajar);
  if p_id is null then
    insert into keluhan (kelompok, tanggal, sumber, pengajar_email, murid, masalah, tindak_lanjut, pj, tenggat, status, dibuat_oleh, selesai_at)
    values (p_kelompok, coalesce(p_tanggal, public.hari_ini_wib()), p_sumber, guru, p_murid, btrim(p_masalah), p_tindak, p_pj, p_tenggat, p_status,
      lower(auth.jwt() ->> 'email'), case when p_status = 'selesai' then now() end) returning id into v_id;
  else
    update keluhan set kelompok = p_kelompok, tanggal = coalesce(p_tanggal, tanggal), sumber = p_sumber, pengajar_email = guru, diubah_at = now(), murid = p_murid,
      masalah = btrim(p_masalah), tindak_lanjut = p_tindak, pj = p_pj, tenggat = p_tenggat, status = p_status,
      selesai_at = case when p_status = 'selesai' then coalesce(selesai_at, now()) end
    where id = p_id and position(kelompok in a) > 0 and (p_diubah is null or diubah_at = p_diubah) returning id into v_id;
    if v_id is null then raise exception 'Keluhan ini baru saja diubah orang lain. Muat ulang halaman lalu isi lagi.'; end if;
  end if;
  return v_id;
end $$;

-- Untuk pengajar: rapat yang sudah disetujui di kelompoknya, tanpa bagian kendala (memuat nama peserta).
create or replace function public.guru_rapat(p_lihat text default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare em text := public._email_lihat(p_lihat); jk text;
begin
  select jenis_kelamin into jk from pengajar where lower(email) = em;
  if not found then raise exception 'Akses khusus pengajar.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('tanggal', r.tanggal, 'gelombang', r.gelombang, 'evaluasi', r.evaluasi, 'tarif', r.tarif, 'dibayar_tgl', r.dibayar_tgl,
      'hadir', exists (select 1 from rapat_hadir h where h.rapat_id = r.id and lower(h.email) = em)) order by r.tanggal desc), '[]')
    from rapat r where r.kelompok = jk and r.status = 'disetujui');
end $$;

revoke execute on function public.rapat_akses(), public.rapat_data(), public.rapat_simpan(bigint,date,text,text,text,text,text[]), public.rapat_hapus(bigint),
  public.rapat_setujui(bigint,boolean,timestamptz), public.rapat_bayar(bigint,date), public.keluhan_simpan(bigint,text,date,text,text,text,text,text,text,date,text,timestamptz), public.guru_rapat(text) from public, anon;
grant execute on function public.rapat_akses(), public.rapat_data(), public.rapat_simpan(bigint,date,text,text,text,text,text[]), public.rapat_hapus(bigint),
  public.rapat_setujui(bigint,boolean,timestamptz), public.rapat_bayar(bigint,date), public.keluhan_simpan(bigint,text,date,text,text,text,text,text,text,date,text,timestamptz), public.guru_rapat(text) to authenticated;
