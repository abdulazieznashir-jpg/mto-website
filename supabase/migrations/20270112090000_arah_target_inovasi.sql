-- Arah & Target: target besar Owner dipecah otomatis ke tiap peran, KPI per peran, antrean inovasi,
-- kritik/saran/alasan batal, dan biaya iklan harian.
-- Siklus tanggal 10 s.d. 9. Isi target, roadmap, dan inovasi TIDAK ditulis di sini: repo ini publik, isinya khusus Pembina.
-- Isinya dimasukkan langsung ke database dari Drive #NEW MAHKOTA ("Target & Roadmap MTO 2026-2036" dan "Inovasi MTO").
-- Semua tabel tertutup; akses hanya lewat fungsi di bawah.

/* ========== 1. Target ========== */
create table if not exists public.target_asumsi (
  satu boolean primary key default true check (satu),
  porsi_baru numeric not null default 50 check (porsi_baru between 1 and 99),           -- % omzet dari peserta baru
  rata_baru integer not null default 100000 check (rata_baru between 10000 and 100000000), -- rata-rata transaksi peserta baru
  konversi numeric not null default 10 check (konversi between 1 and 100),              -- % calon peserta yang jadi
  cpl integer not null default 10000 check (cpl between 100 and 10000000),              -- batas biaya iklan per calon peserta
  organik numeric not null default 10 check (organik between 0 and 99),                 -- % calon peserta tanpa iklan
  omzet_peserta integer not null default 100000 check (omzet_peserta between 10000 and 100000000),
  peserta_pengajar numeric not null default 10 check (peserta_pengajar between 1 and 100),
  diubah_at timestamptz not null default now()
);
insert into public.target_asumsi (satu) values (true) on conflict do nothing;

create table if not exists public.target_jangka (
  tahun integer primary key, omzet bigint not null, peserta integer, pengajar integer, tim integer, laba bigint, beasiswa integer, rumah_quran integer
);
create table if not exists public.target_tonggak (
  id bigint generated always as identity primary key, urut integer not null unique, waktu text not null, isi text not null,
  status text not null default 'belum' check (status in ('belum', 'berjalan', 'selesai')), diubah_at timestamptz not null default now()
);
-- Memecah satu angka omzet menjadi target peserta baru, daftar ulang, calon peserta, anggaran iklan, dan pengajar.
create or replace function public._target_pecah(p_omzet bigint) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select case when p_omzet is null then '{}'::jsonb else (
    select jsonb_build_object('omzet', p_omzet, 'omzet_baru', d.pb, 'omzet_du', p_omzet - d.pb, 'closing_baru', d.c, 'leads', d.l,
      'organik', ceil(d.l * a.organik / 100), 'leads_iklan', d.l - ceil(d.l * a.organik / 100),
      'biaya_iklan', round(d.l * (100 - a.organik) / 100 * a.cpl), 'cpl', a.cpl, 'konversi', a.konversi,
      'peserta', round(p_omzet::numeric / a.omzet_peserta), 'pengajar', ceil(round(p_omzet::numeric / a.omzet_peserta) / a.peserta_pengajar))
    from target_asumsi a
    cross join lateral (select round(p_omzet * a.porsi_baru / 100) pb) x
    cross join lateral (select x.pb, ceil(x.pb / a.rata_baru) c, ceil(ceil(x.pb / a.rata_baru) * 100 / a.konversi) l) d) end
$$;
create or replace function public._target_siklus(p_mulai date) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select public._target_pecah((select omset from owner_target where bulan = date_trunc('month', p_mulai)::date))
$$;

/* ========== 2. Biaya iklan harian ========== */
-- Total biaya iklan satu siklus sudah ditulis otomatis ke owner_biaya tiap jam. Pemicu di bawah mencatat total terakhir tiap hari,
-- sehingga biaya harian = total hari ini dikurangi total kemarin.
create table if not exists public.iklan_harian (
  tanggal date primary key, total_siklus bigint check (total_siklus >= 0), biaya bigint check (biaya >= 0), dicatat_at timestamptz not null default now()
);
create or replace function public._iklan_catat_harian() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare h date := public.hari_ini_wib();
begin
  if new.kategori = 'marketing' and h between new.bulan and (new.bulan + interval '1 month')::date - 1 then
    insert into iklan_harian (tanggal, total_siklus) values (h, new.jumlah)
      on conflict (tanggal) do update set total_siklus = excluded.total_siklus, dicatat_at = now();
  end if;
  return new;
end $$;
drop trigger if exists iklan_catat_harian on public.owner_biaya;
create trigger iklan_catat_harian after insert or update of jumlah on public.owner_biaya for each row execute function public._iklan_catat_harian();
insert into public.iklan_harian (tanggal, total_siklus)
  select public.hari_ini_wib(), b.jumlah from public.owner_biaya b
  where b.kategori = 'marketing' and public.hari_ini_wib() between b.bulan and (b.bulan + interval '1 month')::date - 1 on conflict do nothing;

-- Transaksi lunas: aturan hitungnya sama dengan owner_periode (Beranda), supaya angkanya tidak berbeda.
create or replace function public._transaksi(p_mulai date, p_akhir date) returns table (tgl date, nominal bigint, jenis text)
language sql stable security definer set search_path to 'public' as $$
  with dml as (
    select wa_kanon(hp) w, coalesce(nominal, 0)::bigint nominal, tanggal_closing tgl,
           case when tipe_customer ilike '%lama%' then 'daftar_ulang' else 'baru' end jenis
    from deal_maker_lead where status_closing = 'Closing' and tanggal_closing is not null
  ), semua as (
    select d.tgl, d.nominal, d.jenis from dml d
    union all
    select (p.lunas_at at time zone 'Asia/Jakarta')::date, p.total, case when p.daftar_ulang_dari is not null then 'daftar_ulang' else 'baru' end
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total, 0) > 0
      and not exists (select 1 from dml d where d.w = wa_kanon(p.wa) and d.w <> ''
          and (p.daftar_ulang_dari is null or (d.jenis = 'daftar_ulang' and abs(d.tgl - (p.lunas_at at time zone 'Asia/Jakarta')::date) <= 14)))
    union all
    select tanggal, nominal, 'daftar_ulang' from owner_du_bukti where kepastian = 'pasti'
  )
  select s.tgl, s.nominal::bigint, s.jenis from semua s where s.tgl between p_mulai and least(p_akhir, public.hari_ini_wib())
$$;

create or replace function public._cek_owner() returns void language plpgsql stable security definer set search_path to 'public' as $$
begin if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Halaman ini khusus Pembina.'; end if; end $$;

create or replace function public.arah_iklan(p_mulai date default null) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare h date := public.hari_ini_wib(); m date := public._siklus_mulai(coalesce(p_mulai, h)); a date; hasil jsonb;
begin
  perform public._cek_owner();
  a := (m + interval '1 month')::date - 1;
  with sk as (select g::date mulai, (g + interval '1 month')::date - 1 akhir from generate_series(timestamp '2026-08-10', h::timestamp, interval '1 month') g),
  tx as materialized (select * from public._transaksi(date '2026-08-10', h)),
  ld as materialized (select tanggal_masuk tgl, count(*) n from deal_maker_lead where tanggal_masuk >= date '2026-08-10' group by 1),
  hr as (select tanggal, total_siklus, biaya, lag(tanggal) over w pt, lag(total_siklus) over w ps
         from iklan_harian where tanggal between m and a window w as (order by tanggal)),
  hari as (select g::date tgl from generate_series(m::timestamp, least(a, h)::timestamp, interval '1 day') g)
  select jsonb_build_object('mulai', m, 'akhir', a, 'hari_ini', h, 'target', public._target_siklus(m),
    'siklus', (select jsonb_agg(jsonb_build_object('mulai', sk.mulai, 'akhir', sk.akhir, 'berjalan', sk.akhir >= h,
        'biaya', (select b.jumlah from owner_biaya b where b.bulan = sk.mulai and b.kategori = 'marketing'),
        'leads', (select coalesce(sum(n), 0) from ld where tgl between sk.mulai and sk.akhir),
        'closing_baru', t.c, 'omzet_baru', t.ob, 'omzet_du', t.od, 'target', public._target_siklus(sk.mulai)) order by sk.mulai desc)
      from sk cross join lateral (select count(*) filter (where jenis = 'baru') c, coalesce(sum(nominal) filter (where jenis = 'baru'), 0) ob,
          coalesce(sum(nominal) filter (where jenis <> 'baru'), 0) od from tx where tgl between sk.mulai and sk.akhir) t),
    'hari', (select jsonb_agg(jsonb_build_object('tgl', d.tgl,
        'biaya', coalesce(x.biaya, case when x.total_siklus is null then null when d.tgl = m then x.total_siklus
                                        when x.pt = d.tgl - 1 and x.total_siklus >= x.ps then x.total_siklus - x.ps end),
        'manual', x.biaya is not null,
        'leads', coalesce((select n from ld where ld.tgl = d.tgl), 0),
        'closing_baru', t.c, 'omzet_baru', t.ob, 'omzet_du', t.od) order by d.tgl desc)
      from hari d left join hr x on x.tanggal = d.tgl
      cross join lateral (select count(*) filter (where jenis = 'baru') c, coalesce(sum(nominal) filter (where jenis = 'baru'), 0) ob,
          coalesce(sum(nominal) filter (where jenis <> 'baru'), 0) od from tx where tx.tgl = d.tgl) t),
    'sumber_biaya', (select b.catatan from owner_biaya b where b.bulan = m and b.kategori = 'marketing')) into hasil;
  return hasil;
end $$;

-- Biaya satu hari yang diisi tangan (dari Ads Manager) mengalahkan hitungan otomatis. Kosong = kembali otomatis.
create or replace function public.iklan_harian_atur(p_tanggal date, p_biaya bigint) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._cek_owner();
  if p_tanggal is null or p_tanggal > public.hari_ini_wib() or p_tanggal < date '2026-08-10' then raise exception 'Tanggalnya belum benar.'; end if;
  if p_biaya is not null and (p_biaya < 0 or p_biaya > 100000000) then raise exception 'Biayanya belum benar.'; end if;
  insert into iklan_harian (tanggal, biaya) values (p_tanggal, p_biaya) on conflict (tanggal) do update set biaya = excluded.biaya, dicatat_at = now();
end $$;

/* ========== 3. KPI per peran ========== */
-- sumber: kunci hitungan otomatis, 'manual' (dicatat orangnya), atau 'standar' (aturan kerja yang belum bisa dihitung).
-- target kosong = diambil dari target_kunci pada target siklus. per_orang: target dibagi jumlah orang aktif di peran itu.
create table if not exists public.kpi (
  id bigint generated always as identity primary key, kode text not null unique,
  peran text not null check (peran in ('owner', 'dealmaker', 'aftersales', 'medsos', 'hrd')), email text,
  nama text not null, ket text, satuan text not null default 'angka' check (satuan in ('angka', 'rupiah', 'persen', 'teks')),
  sumber text not null, target numeric, target_kunci text, per_orang boolean not null default false,
  arah text not null default 'naik' check (arah in ('naik', 'turun')), kumulatif boolean not null default true,
  urut integer not null default 0, aktif boolean not null default true
);
insert into public.kpi (kode, peran, nama, ket, satuan, sumber, target, target_kunci, per_orang, arah, kumulatif, urut) values
  ('ow_omzet', 'owner', 'Omzet', null, 'rupiah', 'omzet', null, 'omzet', false, 'naik', true, 1),
  ('ow_laba', 'owner', 'Laba bersih dari omzet', 'Omzet dikurangi honor, gaji tim, iklan, dan operasional. Selama siklus berjalan biayanya sudah penuh, jadi angkanya naik sampai tanggal 9.', 'persen', 'laba_persen', null, null, false, 'naik', false, 2),
  ('ow_iklan', 'owner', 'Biaya iklan', 'Batas atas satu siklus.', 'rupiah', 'biaya_iklan', null, 'biaya_iklan', false, 'turun', true, 3),
  ('ow_cpl', 'owner', 'Biaya iklan per calon peserta', null, 'rupiah', 'cpl', null, 'cpl', false, 'turun', false, 4),
  ('ow_rapat', 'owner', 'Rapat mingguan tim', 'Catat setiap selesai rapat.', 'angka', 'manual', 4, null, false, 'naik', true, 5),
  ('ow_inovasi', 'owner', 'Inovasi aktif', 'Paling banyak dua, supaya selesai.', 'angka', 'inovasi_aktif', 2, null, false, 'turun', false, 6),
  ('dm_closing', 'dealmaker', 'Peserta baru', 'Target perusahaan dibagi rata ke Deal Maker aktif.', 'angka', 'dm_closing', null, 'closing_baru', true, 'naik', true, 1),
  ('dm_omzet', 'dealmaker', 'Omzet peserta baru', 'Bagian Anda dari target perusahaan. Batas bonus di Beranda tetap berlaku.', 'rupiah', 'dm_omzet_baru', null, 'omzet_baru', true, 'naik', true, 2),
  ('dm_konversi', 'dealmaker', 'Konversi', 'Peserta baru dibagi calon peserta yang masuk ke Anda.', 'persen', 'dm_konversi', null, 'konversi', false, 'naik', false, 3),
  ('dm_diam', 'dealmaker', 'Calon peserta belum ditangani lebih dari 1 hari', 'Masih berstatus "Lead Baru" dan belum ada catatan follow up.', 'angka', 'dm_lead_diam', 0, null, false, 'turun', false, 4),
  ('dm_s1', 'dealmaker', 'Balas chat pertama paling lama 5 menit', null, 'teks', 'standar', null, null, false, 'naik', false, 5),
  ('dm_s2', 'dealmaker', 'Follow up lengkap dari hari ke-0 sampai hari ke-14', null, 'teks', 'standar', null, null, false, 'naik', false, 6),
  ('as_omzet', 'aftersales', 'Omzet daftar ulang', null, 'rupiah', 'omzet_du', null, 'omzet_du', false, 'naik', true, 1),
  ('as_retensi', 'aftersales', 'Peserta yang lanjut', 'Dari peserta yang periodenya berakhir pada siklus ini, berapa yang sudah masuk periode berikutnya.', 'persen', 'retensi', null, null, false, 'naik', false, 2),
  ('as_grup', 'aftersales', 'Lunas lebih dari 3 hari, belum masuk grup', null, 'angka', 'grup_telat', 0, null, false, 'turun', false, 3),
  ('as_alasan', 'aftersales', 'Alasan berhenti tercatat', 'Dicatat lewat tombol Lapor, pilih "Alasan batal atau berhenti".', 'angka', 'alasan_berhenti', null, 'berhenti', false, 'naik', false, 4),
  ('as_s1', 'aftersales', 'Hubungi peserta 7 hari sebelum periodenya habis', null, 'teks', 'standar', null, null, false, 'naik', false, 5),
  ('as_s2', 'aftersales', 'Follow up peserta baru pada hari ke-7', null, 'teks', 'standar', null, null, false, 'naik', false, 6),
  ('md_konten', 'medsos', 'Konten tayang', 'Catat setiap konten yang sudah tayang, sertakan tautannya.', 'angka', 'manual', null, null, false, 'naik', true, 1),
  ('md_organik', 'medsos', 'Calon peserta bukan dari iklan', 'Yang mengisi form kontak tanpa datang dari iklan, WhatsApp langsung, dan referensi.', 'angka', 'organik', null, 'organik', false, 'naik', true, 2),
  ('md_testi', 'medsos', 'Testimoni terkumpul', 'Catat setiap testimoni yang sudah diterima.', 'angka', 'manual', 4, null, false, 'naik', true, 3),
  ('md_s1', 'medsos', 'Balas DM dan komentar paling lama 1 jam', null, 'teks', 'standar', null, null, false, 'naik', false, 4),
  ('md_s2', 'medsos', 'Semua pesan dibalas', null, 'teks', 'standar', null, null, false, 'naik', false, 5),
  ('hr_guru', 'hrd', 'Pengajar aktif', 'Dibanding kebutuhan menurut target peserta.', 'angka', 'pengajar_aktif', null, 'pengajar', false, 'naik', false, 1),
  ('hr_observasi', 'hrd', 'Observasi kelas', 'Setiap pengajar yang punya murid diobservasi sekali sebulan. Catat nama pengajarnya.', 'angka', 'manual', null, 'pengajar_mengajar', false, 'naik', true, 2),
  ('hr_s1', 'hrd', 'Kehadiran pengajar minimal 95%', null, 'teks', 'standar', null, null, false, 'naik', false, 3),
  ('hr_s2', 'hrd', 'Komplain ditindaklanjuti dalam 24 jam', null, 'teks', 'standar', null, null, false, 'naik', false, 4),
  ('hr_s3', 'hrd', 'Rekap absensi pengajar tepat waktu setiap hari', null, 'teks', 'standar', null, null, false, 'naik', false, 5)
  on conflict (kode) do nothing;
update public.kpi set email = (select lower(s.email) from public.staf s where s.nama = 'Ustadz Fauzan' and s.aktif) where kode = 'hr_observasi' and email is null;

create table if not exists public.kpi_catat (
  id bigint generated always as identity primary key, kpi_id bigint not null references public.kpi(id) on delete cascade,
  email text not null, tanggal date not null, catatan text not null, dibuat_at timestamptz not null default now()
);
create index if not exists kpi_catat_tgl on public.kpi_catat (kpi_id, tanggal);

/* ========== 4. Kritik, saran, dan alasan batal ========== */
create table if not exists public.inovasi (
  id bigint generated always as identity primary key, kode text not null unique, judul text not null, kategori text not null, deskripsi text not null default '',
  prioritas text not null default 'sedang' check (prioritas in ('tinggi', 'sedang', 'rendah')),
  status text not null default 'antre' check (status in ('antre', 'aktif', 'verifikasi', 'selesai', 'dihentikan')),
  pj text not null default '', tanggal_ide date not null default public.hari_ini_wib(), target_selesai date, catatan text not null default '',
  diubah_at timestamptz not null default now()
);
create table if not exists public.inovasi_langkah (
  id bigint generated always as identity primary key, inovasi_id bigint not null references public.inovasi(id) on delete cascade,
  urut integer not null, isi text not null, pj text not null default '', tenggat date, selesai_tgl date
);
create index if not exists inovasi_langkah_induk on public.inovasi_langkah (inovasi_id, urut);
create table if not exists public.suara (
  id bigint generated always as identity primary key,
  jenis text not null check (jenis in ('kritik', 'saran', 'batal', 'berhenti')),  -- batal = calon peserta menolak; berhenti = peserta tidak lanjut
  kategori text not null default 'Lainnya', isi text not null, tentang text not null default '',
  email text not null, nama text not null default '', dari text not null check (dari in ('owner', 'tim', 'pengajar', 'peserta')),
  status text not null default 'baru' check (status in ('baru', 'ditindak', 'selesai', 'tidak')), tindak text not null default '',
  inovasi_id bigint references public.inovasi(id) on delete set null,
  dibuat_at timestamptz not null default now(), diubah_at timestamptz not null default now()
);
create index if not exists suara_waktu on public.suara (dibuat_at desc);
create index if not exists suara_email on public.suara (email, dibuat_at desc);

create or replace function public.suara_kirim(p_jenis text, p_kategori text, p_isi text, p_tentang text default null) returns bigint
language plpgsql security definer set search_path to 'public' as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', '')); v_nama text; v_dari text; v_id bigint; isi text := btrim(coalesce(p_isi, '')); tt text := btrim(coalesce(p_tentang, ''));
begin
  if em = '' then raise exception 'Masuk dulu untuk mengirim.'; end if;
  if coalesce(p_jenis, '') not in ('kritik', 'saran', 'batal', 'berhenti') then raise exception 'Pilih jenisnya dulu.'; end if;
  select s.nama into v_nama from staf s where lower(s.email) = em and s.aktif;
  if public.staf_owner(em) then v_dari := 'owner'; v_nama := coalesce(v_nama, 'Pembina');
  elsif v_nama is not null then v_dari := 'tim';
  else
    select g.nama into v_nama from pengajar g where lower(g.email) = em limit 1;
    if v_nama is not null then v_dari := 'pengajar';
    else v_dari := 'peserta'; select p.nama into v_nama from peserta p where lower(p.email) = em limit 1; end if;
  end if;
  if p_jenis in ('batal', 'berhenti') then
    if v_dari not in ('owner', 'tim') then raise exception 'Bagian ini diisi tim admin.'; end if;
    if length(tt) < 2 then raise exception 'Tulis nama orangnya dulu.'; end if;
    if btrim(coalesce(p_kategori, '')) = '' then raise exception 'Pilih alasannya dulu.'; end if;
  elsif length(isi) < 5 then raise exception 'Tulis dulu isinya (minimal 5 huruf).'; end if;
  if (select count(*) from suara where email = em and dibuat_at > now() - interval '24 hours') >= (case when v_dari in ('owner', 'tim') then 100 else 10 end) then
    raise exception 'Batas kiriman hari ini sudah tercapai. Lanjutkan besok, ya.'; end if;
  insert into suara (jenis, kategori, isi, tentang, email, nama, dari)
    values (p_jenis, left(coalesce(nullif(btrim(p_kategori), ''), 'Lainnya'), 60), left(isi, 2000), left(tt, 120), em, coalesce(v_nama, ''), v_dari) returning id into v_id;
  if v_dari <> 'owner' and p_jenis in ('kritik', 'saran') then
    insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
      values ('suara', initcap(p_jenis) || ' dari ' || coalesce(nullif(v_nama, ''), 'peserta'), left(isi, 140), v_id::text, 'abdulaziez.nashir@gmail.com', '/admin#arah');
  end if;
  return v_id;
end $$;

create or replace function public.suara_saya() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'jenis', s.jenis, 'kategori', s.kategori, 'isi', s.isi, 'tentang', s.tentang, 'status', s.status, 'tindak', s.tindak, 'dibuat_at', s.dibuat_at) order by s.id desc), '[]'::jsonb)
  from (select * from suara where email = lower(coalesce(auth.jwt() ->> 'email', '-')) order by id desc limit 20) s
$$;

create or replace function public.suara_tindak(p_id bigint, p_status text, p_tindak text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._cek_owner();
  if p_status in ('selesai', 'tidak') and btrim(coalesce(p_tindak, '')) = '' then raise exception 'Tulis tindak lanjutnya dulu, supaya pengirim tahu hasilnya.'; end if;
  update suara set status = p_status, tindak = left(btrim(coalesce(p_tindak, '')), 1000), diubah_at = now() where id = p_id;
  if not found then raise exception 'Masukan ini tidak ditemukan.'; end if;
end $$;

-- Peserta yang periodenya berakhir di rentang ini, dan apakah sudah ada di periode berikutnya. Dipakai retensi dan daftar yang perlu ditanya.
create or replace function public._peserta_berakhir(p_mulai date, p_akhir date) returns table (email text, periode text, gelombang text, berakhir date, lanjut boolean)
language sql stable security definer set search_path to 'public' as $$
  select distinct on (lower(k.peserta_email), k.periode) lower(k.peserta_email), k.periode, upper(coalesce(k.gelombang, 'G1')), j.berakhir,
    exists (select 1 from kelas_murid b where lower(b.peserta_email) = lower(k.peserta_email) and substring(b.periode from 2)::int > substring(k.periode from 2)::int)
  from kelas_murid k
  join jadwal_gelombang j on j.periode = k.periode and j.kode = case when upper(coalesce(k.gelombang, 'G1')) = 'G2' then 'gelombang_2' else 'gelombang_1' end
  where k.periode ~ '^P[0-9]+$' and j.berakhir between p_mulai and least(p_akhir, public.hari_ini_wib() - 1)
  order by lower(k.peserta_email), k.periode, j.berakhir desc
$$;

create or replace function public.arah_suara() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare h date := public.hari_ini_wib(); m date := public._siklus_mulai(h);
begin
  perform public._cek_owner();
  return jsonb_build_object('mulai', m,
    'suara', (select coalesce(jsonb_agg(to_jsonb(s) - 'email' || jsonb_build_object('inovasi', (select i.kode from inovasi i where i.id = s.inovasi_id)) order by (s.status in ('selesai', 'tidak')), s.id desc), '[]')
              from (select * from suara order by id desc limit 300) s),
    'keluhan', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'tanggal', k.tanggal, 'sumber', k.sumber, 'murid', k.murid, 'masalah', k.masalah, 'tindak', k.tindak_lanjut, 'pj', k.pj, 'tenggat', k.tenggat, 'status', k.status) order by (k.status = 'selesai'), k.id desc), '[]')
              from (select * from keluhan order by id desc limit 100) k),
    'ganti', (select coalesce(jsonb_agg(jsonb_build_object('tanggal', (g.dibuat_at at time zone 'Asia/Jakarta')::date, 'alasan', g.alasan, 'ket', g.keterangan, 'status', g.status) order by g.id desc), '[]')
              from (select * from permintaan_ganti order by id desc limit 100) g),
    -- Alasan calon peserta belum jadi, menurut status terakhir di catatan Deal Maker
    'leads', (select coalesce(jsonb_agg(jsonb_build_object('alasan', x.s, 'semua', x.n, 'siklus', x.k) order by x.n desc), '[]') from (
                select coalesce(nullif(btrim(status_terakhir), ''), 'Tanpa status') s, count(*) n, count(*) filter (where tanggal_masuk >= m) k
                from deal_maker_lead where status_closing is distinct from 'Closing' group by 1) x),
    'berhenti', (select coalesce(jsonb_agg(jsonb_build_object('nama', coalesce(p.nama, b.email), 'periode', b.periode, 'gelombang', b.gelombang, 'berakhir', b.berakhir,
                    'wa', (select d.wa from pendaftaran d where lower(d.email) = b.email and d.dihapus_at is null order by d.id desc limit 1),
                    'tercatat', exists (select 1 from suara s where s.jenis = 'berhenti' and lower(s.tentang) = lower(p.nama))) order by b.berakhir desc, p.nama), '[]')
                 from public._peserta_berakhir((m - interval '1 month')::date, h) b left join peserta p on lower(p.email) = b.email where not b.lanjut));
end $$;

/* ========== 5. Inovasi ========== */
create or replace function public.inovasi_daftar() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform public._cek_owner();
  return (select coalesce(jsonb_agg(to_jsonb(i) || jsonb_build_object(
      'suara', (select coalesce(jsonb_agg(jsonb_build_object('jenis', s.jenis, 'isi', s.isi, 'nama', s.nama) order by s.id), '[]') from suara s where s.inovasi_id = i.id),
      'langkah', (select coalesce(jsonb_agg(to_jsonb(l) - 'inovasi_id' order by l.urut, l.id), '[]') from inovasi_langkah l where l.inovasi_id = i.id))
    order by array_position(array['aktif', 'antre', 'verifikasi', 'selesai', 'dihentikan'], i.status), array_position(array['tinggi', 'sedang', 'rendah'], i.prioritas), i.kode), '[]') from inovasi i);
end $$;

-- p_data: {id?, judul, kategori, deskripsi, prioritas, pj, target_selesai, catatan, suara_id?}
create or replace function public.inovasi_simpan(p_data jsonb) returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v_id bigint := (p_data ->> 'id')::bigint; v_judul text := left(btrim(coalesce(p_data ->> 'judul', '')), 200); n int;
begin
  perform public._cek_owner();
  if v_judul = '' then raise exception 'Tulis judul inovasinya dulu.'; end if;
  if v_id is null then
    perform pg_advisory_xact_lock(hashtext('inovasi_kode'));
    select coalesce(max(substring(kode from '[0-9]+')::int), 0) + 1 into n from inovasi;
    insert into inovasi (kode, judul, kategori, deskripsi, prioritas, pj, target_selesai, catatan)
      values ('INV-' || lpad(n::text, 3, '0'), v_judul, coalesce(nullif(p_data ->> 'kategori', ''), 'Operasional'), left(btrim(coalesce(p_data ->> 'deskripsi', '')), 3000),
        coalesce(nullif(p_data ->> 'prioritas', ''), 'sedang'), left(btrim(coalesce(p_data ->> 'pj', '')), 80), nullif(p_data ->> 'target_selesai', '')::date, left(btrim(coalesce(p_data ->> 'catatan', '')), 2000))
      returning id into v_id;
  else
    update inovasi set judul = v_judul, kategori = coalesce(nullif(p_data ->> 'kategori', ''), kategori), deskripsi = left(btrim(coalesce(p_data ->> 'deskripsi', deskripsi)), 3000),
      prioritas = coalesce(nullif(p_data ->> 'prioritas', ''), prioritas), pj = left(btrim(coalesce(p_data ->> 'pj', pj)), 80),
      target_selesai = nullif(p_data ->> 'target_selesai', '')::date, catatan = left(btrim(coalesce(p_data ->> 'catatan', catatan)), 2000), diubah_at = now() where id = v_id;
    if not found then raise exception 'Inovasi tidak ditemukan.'; end if;
  end if;
  if p_data ->> 'suara_id' is not null then
    update suara set inovasi_id = v_id, status = case when status = 'baru' then 'ditindak' else status end, tindak = case when tindak = '' then 'Masuk antrean perbaikan.' else tindak end, diubah_at = now()
      where id = (p_data ->> 'suara_id')::bigint;
  end if;
  return v_id;
end $$;

-- Aturan "Inovasi MTO": paling banyak 2 aktif, dan sebelum aktif harus punya minimal 3 langkah yang jelas orang dan tenggatnya.
create or replace function public.inovasi_status(p_id bigint, p_status text) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._cek_owner();
  perform pg_advisory_xact_lock(hashtext('inovasi_aktif'));
  if p_status = 'aktif' then
    if (select count(*) from inovasi where status = 'aktif' and id <> p_id) >= 2 then raise exception 'Sudah ada 2 inovasi aktif. Selesaikan atau hentikan salah satunya dulu.'; end if;
    if (select count(*) from inovasi_langkah where inovasi_id = p_id and pj <> '' and tenggat is not null) < 3 then
      raise exception 'Tulis minimal 3 langkah beserta penanggung jawab dan tenggatnya dulu.'; end if;
  end if;
  update inovasi set status = p_status, diubah_at = now() where id = p_id;
  if not found then raise exception 'Inovasi tidak ditemukan.'; end if;
end $$;

create or replace function public.inovasi_langkah_simpan(p_inovasi bigint, p_id bigint, p_isi text, p_pj text, p_tenggat date) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._cek_owner();
  if btrim(coalesce(p_isi, '')) = '' then raise exception 'Tulis langkahnya dulu.'; end if;
  if p_id is null then
    insert into inovasi_langkah (inovasi_id, urut, isi, pj, tenggat)
      values (p_inovasi, (select coalesce(max(urut), 0) + 1 from inovasi_langkah where inovasi_id = p_inovasi), left(btrim(p_isi), 500), left(btrim(coalesce(p_pj, '')), 80), p_tenggat);
  else
    update inovasi_langkah set isi = left(btrim(p_isi), 500), pj = left(btrim(coalesce(p_pj, '')), 80), tenggat = p_tenggat where id = p_id and inovasi_id = p_inovasi;
    if not found then raise exception 'Langkah tidak ditemukan.'; end if;
  end if;
  update inovasi set diubah_at = now() where id = p_inovasi;
end $$;
create or replace function public.inovasi_langkah_centang(p_id bigint, p_ya boolean) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._cek_owner();
  update inovasi_langkah set selesai_tgl = case when p_ya then public.hari_ini_wib() end where id = p_id;
  if not found then raise exception 'Langkah tidak ditemukan.'; end if;
end $$;
create or replace function public.inovasi_langkah_hapus(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
begin perform public._cek_owner(); delete from inovasi_langkah where id = p_id; end $$;

/* ========== 6. Hitungan KPI ========== */
create or replace function public._kpi_nilai(p_kpi bigint, p_mulai date, p_akhir date, p_email text default null) returns numeric
language plpgsql stable security definer set search_path to 'public' as $$
declare k kpi; h date := least(p_akhir, public.hari_ini_wib()); n numeric; x numeric; b jsonb; mn jsonb;
begin
  select * into k from kpi where id = p_kpi;
  case k.sumber
    when 'manual' then select count(*) into n from kpi_catat c where c.kpi_id = k.id and c.tanggal between p_mulai and p_akhir;
    when 'omzet' then select coalesce(sum(nominal), 0) into n from public._transaksi(p_mulai, h);
    when 'omzet_du' then select coalesce(sum(nominal), 0) into n from public._transaksi(p_mulai, h) where jenis = 'daftar_ulang';
    when 'biaya_iklan' then select jumlah into n from owner_biaya where bulan = p_mulai and kategori = 'marketing';
    when 'cpl' then
      select jumlah into n from owner_biaya where bulan = p_mulai and kategori = 'marketing';
      select count(*) into x from deal_maker_lead where tanggal_masuk between p_mulai and h;
      n := round(n / nullif(x, 0));
    when 'laba_persen' then
      b := public._owner_biaya(p_mulai, p_akhir)::jsonb; mn := b -> 'manual';
      select sum(nominal) into x from public._transaksi(p_mulai, h);
      n := round((x - coalesce((mn ->> 'guru')::numeric, (b ->> 'guru_sistem')::numeric) - coalesce((mn ->> 'tim')::numeric, (b ->> 'tim_sistem')::numeric, 0)
             - coalesce((mn ->> 'marketing')::numeric, 0) - coalesce((b #>> '{rutin,total}')::numeric, 0)) * 100 / nullif(x, 0), 1);
    when 'inovasi_aktif' then select count(*) into n from inovasi where status = 'aktif';
    when 'retensi' then select round(count(*) filter (where lanjut) * 100.0 / nullif(count(*), 0), 1) into n from public._peserta_berakhir(p_mulai, p_akhir);
    when 'alasan_berhenti' then select count(*) into n from suara where jenis = 'berhenti' and (dibuat_at at time zone 'Asia/Jakarta')::date between p_mulai and h;
    when 'grup_telat' then
      select count(*) into n from pendaftaran p where p.dihapus_at is null and p.status = 'diterima' and p.masuk_grup_at is null and coalesce(p.total, 0) > 0
        and coalesce(p.lunas_at, p.dibuat_at) < now() - interval '3 days' and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text);
    when 'pengajar_aktif' then select count(*) into n from pengajar where aktif;
    when 'organik' then
      select count(distinct w) into n from (
        select wa_kanon(wa) w from kontak_masuk where dari_iklan is not true and (dibuat_at at time zone 'Asia/Jakarta')::date between p_mulai and h
        union select wa_kanon(hp) from deal_maker_lead where sumber in ('Referral', 'WhatsApp Langsung') and tanggal_masuk between p_mulai and h) q where w <> '';
    when 'dm_closing' then n := (public._dm_omset(p_mulai, h, lower(p_email)) #>> '{baru,total}')::numeric;
    when 'dm_omzet_baru' then n := (public._dm_omset(p_mulai, h, lower(p_email)) #>> '{baru,nominal}')::numeric;
    when 'dm_konversi' then
      select count(*) into x from deal_maker_lead where lower(pic_email) = lower(p_email) and tanggal_masuk between p_mulai and h;
      n := round((public._dm_omset(p_mulai, h, lower(p_email)) #>> '{baru,total}')::numeric * 100 / nullif(x, 0), 1);
    when 'dm_lead_diam' then
      select count(*) into n from deal_maker_lead l where lower(l.pic_email) = lower(p_email) and l.status_terakhir = 'Lead Baru' and l.tanggal_masuk between p_mulai and h - 2
        and not exists (select 1 from dm_lead_aktivitas a where (a.sumber = 'sheet' and a.source_id = l.sheet_id) or (a.sumber = 'pendaftaran' and a.source_id = l.pendaftaran_id::text)
                          or (a.sumber = 'kontak' and l.catatan ~ ('#K' || a.source_id || '\M')));
    else n := null;
  end case;
  return n;
end $$;

create or replace function public._kpi_target(p_kpi bigint, p_mulai date, p_akhir date) returns numeric
language plpgsql stable security definer set search_path to 'public' as $$
declare k kpi; n numeric;
begin
  select * into k from kpi where id = p_kpi;
  if k.target is not null then return k.target; end if;
  if k.target_kunci = 'berhenti' then select count(*) into n from public._peserta_berakhir(p_mulai, p_akhir) where not lanjut;
  elsif k.target_kunci = 'pengajar_mengajar' then select count(distinct lower(pengajar_email)) into n from kelas_murid where status = 'aktif';
  else n := (public._target_siklus(p_mulai) ->> k.target_kunci)::numeric; end if;
  if k.per_orang then n := ceil(n / greatest(1, (select count(*) from staf where peran = k.peran and aktif))); end if;
  return n;
end $$;

create or replace function public._kpi_json(k public.kpi, p_mulai date, p_akhir date, p_email text default null) returns jsonb
language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('id', k.id, 'kode', k.kode, 'nama', k.nama, 'ket', k.ket, 'satuan', k.satuan, 'arah', k.arah, 'kumulatif', k.kumulatif,
    'manual', k.sumber = 'manual', 'standar', k.sumber = 'standar', 'target_tetap', k.target is not null,
    'target', case when k.sumber <> 'standar' then public._kpi_target(k.id, p_mulai, p_akhir) end,
    'nilai', case when k.sumber <> 'standar' then public._kpi_nilai(k.id, p_mulai, p_akhir, p_email) end)
$$;

-- Semua yang dibaca tab Target dan Tim (khusus Pembina)
create or replace function public.arah_data(p_mulai date default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare h date := public.hari_ini_wib(); m date := public._siklus_mulai(coalesce(p_mulai, h)); a date; tx jsonb; n_lead int;
begin
  perform public._cek_owner();
  a := (m + interval '1 month')::date - 1;
  select jsonb_build_object('omzet', coalesce(sum(nominal), 0), 'omzet_baru', coalesce(sum(nominal) filter (where jenis = 'baru'), 0),
      'omzet_du', coalesce(sum(nominal) filter (where jenis <> 'baru'), 0), 'closing_baru', count(*) filter (where jenis = 'baru')) into tx from public._transaksi(m, a);
  select count(*) into n_lead from deal_maker_lead where tanggal_masuk between m and least(a, h);
  return jsonb_build_object('hari_ini', h, 'mulai', m, 'akhir', a, 'hari_ke', least(h, a) - m + 1, 'hari_total', a - m + 1,
    'target', public._target_siklus(m),
    'nilai', tx || jsonb_build_object('leads', n_lead, 'biaya_iklan', (select jumlah from owner_biaya where bulan = m and kategori = 'marketing')),
    'asumsi', (select to_jsonb(t) - 'satu' from target_asumsi t),
    'bulan', (select coalesce(jsonb_agg(public._target_pecah(t.omset) || jsonb_build_object('bulan', t.bulan, 'closing_total', t.closing,
        'nyata', case when t.bulan + 9 <= h then (select coalesce(sum(nominal), 0) from public._transaksi(t.bulan + 9, (t.bulan + 9 + interval '1 month')::date - 1)) end) order by t.bulan), '[]') from owner_target t),
    'jangka', (select jsonb_agg(to_jsonb(j) order by j.tahun) from target_jangka j),
    'tonggak', (select jsonb_agg(to_jsonb(g) - 'diubah_at' order by g.urut) from target_tonggak g),
    'tim', (select jsonb_agg(jsonb_build_object('peran', r.peran, 'nama', r.nama, 'email', r.email,
        'kpi', (select coalesce(jsonb_agg(public._kpi_json(k, m, a, r.email) order by k.urut), '[]') from kpi k where k.aktif and k.peran = r.peran)) order by r.o, r.nama)
      from (select 'owner' peran, 'Pembina' nama, null::text email, 0 o
            union all select 'dealmaker', s.nama, lower(s.email), 1 from staf s where s.peran = 'dealmaker' and s.aktif
            union all select p.peran, string_agg(s.nama, ', ' order by s.nama), null, p.o from (values ('aftersales', 2), ('medsos', 3), ('hrd', 4)) p(peran, o)
              join staf s on s.peran = p.peran and s.aktif group by p.peran, p.o) r));
end $$;

-- Target siklus ini untuk satu staf. Ia hanya melihat bagiannya sendiri.
create or replace function public.target_saya(p_lihat text default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); t text := lower(btrim(coalesce(p_lihat, ''))); s staf; h date := public.hari_ini_wib(); m date := public._siklus_mulai(h); a date;
begin
  if t <> '' and t <> me then
    if not public.staf_owner(me) then raise exception 'Target ini hanya untuk yang bersangkutan dan Pembina.'; end if;
    me := t;
  end if;
  select * into s from staf where lower(email) = me and aktif;
  if s.email is null then return null; end if;
  a := (m + interval '1 month')::date - 1;
  return jsonb_build_object('nama', s.nama, 'peran', s.peran, 'mulai', m, 'akhir', a, 'hari_ini', h, 'hari_ke', h - m + 1, 'hari_total', a - m + 1,
    'kpi', (select coalesce(jsonb_agg(public._kpi_json(k, m, a, me) order by k.urut), '[]') from kpi k where k.aktif and k.peran = s.peran and (k.email is null or lower(k.email) = me)),
    'catatan', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kpi_id', c.kpi_id, 'tanggal', c.tanggal, 'catatan', c.catatan, 'milik', c.email = me) order by c.tanggal desc, c.id desc), '[]')
                from kpi_catat c join kpi k on k.id = c.kpi_id where k.peran = s.peran and (k.email is null or lower(k.email) = me) and c.tanggal between m and a));
end $$;

create or replace function public.kpi_catat_tambah(p_kpi bigint, p_tanggal date, p_catatan text) returns void language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); k kpi; h date := public.hari_ini_wib();
begin
  select * into k from kpi where id = p_kpi and aktif and sumber = 'manual';
  if k.id is null then raise exception 'Target ini tidak dicatat manual.'; end if;
  if not (k.peran = 'owner' and public.staf_owner(me)) and not exists (select 1 from staf s where lower(s.email) = me and s.aktif and s.peran = k.peran and (k.email is null or lower(k.email) = me)) then
    raise exception 'Target ini dicatat oleh orang yang memegangnya.'; end if;
  if p_tanggal is null or p_tanggal > h or p_tanggal < public._siklus_mulai(h) then raise exception 'Pilih tanggal di siklus ini, tidak lebih dari hari ini.'; end if;
  if length(btrim(coalesce(p_catatan, ''))) < 3 then raise exception 'Isi keterangannya dulu, misalnya tautan atau nama.'; end if;
  if exists (select 1 from kpi_catat where kpi_id = p_kpi and lower(catatan) = lower(btrim(p_catatan)) and tanggal >= public._siklus_mulai(h)) then raise exception 'Keterangan yang sama sudah dicatat di siklus ini.'; end if;
  insert into kpi_catat (kpi_id, email, tanggal, catatan) values (p_kpi, me, p_tanggal, left(btrim(p_catatan), 500));
end $$;
create or replace function public.kpi_catat_hapus(p_id bigint) returns void language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  delete from kpi_catat where id = p_id and tanggal >= public._siklus_mulai(public.hari_ini_wib()) and (email = me or public.staf_owner(me));
  if not found then raise exception 'Hanya catatan Anda di siklus ini yang bisa dihapus.'; end if;
end $$;
create or replace function public.kpi_atur(p_id bigint, p_target numeric) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._cek_owner();
  if p_target is null or p_target < 0 or p_target > 100000000000 then raise exception 'Isi angkanya dulu.'; end if;
  update kpi set target = p_target where id = p_id and target is not null;
  if not found then raise exception 'Target ini mengikuti target omzet. Ubah lewat target bulanan atau rumusnya.'; end if;
end $$;
create or replace function public.arah_asumsi_atur(p jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._cek_owner();
  update target_asumsi set porsi_baru = (p ->> 'porsi_baru')::numeric, rata_baru = (p ->> 'rata_baru')::int, konversi = (p ->> 'konversi')::numeric, cpl = (p ->> 'cpl')::int,
    organik = (p ->> 'organik')::numeric, omzet_peserta = (p ->> 'omzet_peserta')::int, peserta_pengajar = (p ->> 'peserta_pengajar')::numeric, diubah_at = now() where satu;
exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then raise exception 'Ada angka yang belum benar. Periksa lagi isiannya.';
end $$;
create or replace function public.arah_tonggak_atur(p_id bigint, p_status text) returns void language plpgsql security definer set search_path to 'public' as $$
begin perform public._cek_owner(); update target_tonggak set status = p_status, diubah_at = now() where id = p_id; end $$;

/* ========== 7. Hak akses ========== */
do $$
declare t text; f record;
begin
  foreach t in array array['target_asumsi', 'target_jangka', 'target_tonggak', 'iklan_harian', 'kpi', 'kpi_catat', 'suara', 'inovasi', 'inovasi_langkah'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  for f in select p.oid::regprocedure sig, left(p.proname, 1) = '_' dalam from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      '_target_pecah', '_target_siklus', '_iklan_catat_harian', '_transaksi', '_cek_owner', '_peserta_berakhir', '_kpi_nilai', '_kpi_target', '_kpi_json',
      'arah_iklan', 'iklan_harian_atur', 'suara_kirim', 'suara_saya', 'suara_tindak', 'arah_suara', 'inovasi_daftar', 'inovasi_simpan', 'inovasi_status', 'inovasi_langkah_simpan',
      'inovasi_langkah_centang', 'inovasi_langkah_hapus', 'arah_data', 'target_saya', 'kpi_catat_tambah', 'kpi_catat_hapus', 'kpi_atur', 'arah_asumsi_atur', 'arah_tonggak_atur') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if not f.dalam then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
