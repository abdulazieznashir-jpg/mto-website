-- Perbaikan hasil pemeriksaan kode sebelum Target & Strategi dipakai:
-- 1. Alasan berhenti dicocokkan lewat email + periode (bukan nama saja) dan KPI-nya menghitung orang, bukan jumlah kiriman.
-- 2. Yang sudah membayar periode berikutnya tetapi kelasnya belum dibuat tidak dianggap berhenti.
-- 3. Calon peserta yang belum ditangani tetap terhitung setelah siklus berganti (30 hari terakhir).
-- 4. Notifikasi kritik/saran langsung membuka tab Kritik & saran.
alter table public.suara add column if not exists tentang_email text, add column if not exists periode text;

create or replace function public._peserta_berakhir(p_mulai date, p_akhir date) returns table (email text, periode text, gelombang text, berakhir date, lanjut boolean)
language sql stable security definer set search_path to 'public' as $$
  with selesai as (
    select distinct on (lower(k.peserta_email), k.periode) lower(k.peserta_email) em, k.periode per, substring(k.periode from 2)::int n, upper(coalesce(k.gelombang, 'G1')) gel, j.berakhir akhir
    from kelas_murid k
    join jadwal_gelombang j on j.periode = k.periode and j.kode = case when upper(coalesce(k.gelombang, 'G1')) = 'G2' then 'gelombang_2' else 'gelombang_1' end
    where k.periode ~ '^P[0-9]+$' and j.berakhir between p_mulai and least(p_akhir, public.hari_ini_wib() - 1)
    order by lower(k.peserta_email), k.periode, j.berakhir desc
  ), bayar as materialized (
    select distinct x.n, lower(d.email) em from (select distinct n from selesai) x cross join lateral public._murid_periode('P' || (x.n + 1)) m join pendaftaran d on d.id = m.id
  )
  select s.em, s.per, s.gel, s.akhir,
    exists (select 1 from kelas_murid b where lower(b.peserta_email) = s.em and substring(b.periode from '^P([0-9]+)$')::int > s.n)
    or exists (select 1 from bayar b where b.n = s.n and b.em = s.em)
  from selesai s
$$;

-- Peserta yang tidak lanjut, beserta apakah alasannya sudah tercatat.
-- Catatan tanpa email (diketik lewat tombol Lapor) dicocokkan lewat nama, hanya bila ditulis di sekitar akhir periodenya.
create or replace function public._berhenti(p_mulai date, p_akhir date) returns table (email text, nama text, periode text, gelombang text, berakhir date, tercatat boolean)
language sql stable security definer set search_path to 'public' as $$
  select b.email, o.nama, b.periode, b.gelombang, b.berakhir, exists (select 1 from suara s where s.jenis = 'berhenti' and (
      (s.tentang_email = b.email and s.periode = b.periode)
      or (s.tentang_email is null and lower(btrim(s.tentang)) = lower(btrim(o.nama)) and (s.dibuat_at at time zone 'Asia/Jakarta')::date between b.berakhir - 14 and b.berakhir + 45)))
  from public._peserta_berakhir(p_mulai, p_akhir) b
  cross join lateral (select coalesce((select nullif(btrim(p.nama), '') from peserta p where lower(p.email) = b.email limit 1), b.email) nama) o
  where not b.lanjut
$$;

create or replace function public.berhenti_daftar() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); h date := public.hari_ini_wib();
begin
  if not public.staf_owner(me) and not exists (select 1 from staf s where lower(s.email) = me and s.aktif and s.peran = 'aftersales') then raise exception 'Daftar ini khusus After Sales dan Pembina.'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(b) || jsonb_build_object('wa', (select d.wa from pendaftaran d where lower(d.email) = b.email and d.dihapus_at is null order by d.id desc limit 1)) order by b.berakhir desc, b.nama), '[]')
    from public._berhenti(public._siklus_mulai(h), h) b);
end $$;

drop function if exists public.suara_kirim(text, text, text, text);
create or replace function public.suara_kirim(p_jenis text, p_kategori text, p_isi text, p_tentang text default null, p_email text default null, p_periode text default null) returns bigint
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
  insert into suara (jenis, kategori, isi, tentang, email, nama, dari, tentang_email, periode)
    values (p_jenis, left(coalesce(nullif(btrim(p_kategori), ''), 'Lainnya'), 60), left(isi, 2000), left(tt, 120), em, coalesce(v_nama, ''), v_dari,
      case when p_jenis = 'berhenti' then nullif(lower(btrim(coalesce(p_email, ''))), '') end, case when p_jenis = 'berhenti' then nullif(left(btrim(coalesce(p_periode, '')), 12), '') end) returning id into v_id;
  if v_dari <> 'owner' and p_jenis in ('kritik', 'saran') then
    insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
      values ('suara', initcap(p_jenis) || ' dari ' || coalesce(nullif(v_nama, ''), 'peserta'), left(isi, 140), v_id::text, 'abdulaziez.nashir@gmail.com', '/admin?tab=suara#arah');
  end if;
  return v_id;
end $$;

create or replace function public.arah_suara() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare h date := public.hari_ini_wib(); m date := public._siklus_mulai(h);
begin
  perform public._cek_owner();
  return jsonb_build_object('mulai', m,
    'suara', (select coalesce(jsonb_agg(to_jsonb(s) - 'email' - 'tentang_email' || jsonb_build_object('inovasi', (select i.kode from inovasi i where i.id = s.inovasi_id)) order by (s.status in ('selesai', 'tidak')), s.id desc), '[]')
              from (select * from suara order by id desc limit 300) s),
    'keluhan', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'tanggal', k.tanggal, 'sumber', k.sumber, 'murid', k.murid, 'masalah', k.masalah, 'tindak', k.tindak_lanjut, 'pj', k.pj, 'tenggat', k.tenggat, 'status', k.status) order by (k.status = 'selesai'), k.id desc), '[]')
              from (select * from keluhan order by id desc limit 100) k),
    'ganti', (select coalesce(jsonb_agg(jsonb_build_object('tanggal', (g.dibuat_at at time zone 'Asia/Jakarta')::date, 'alasan', g.alasan, 'ket', g.keterangan, 'status', g.status) order by g.id desc), '[]')
              from (select * from permintaan_ganti order by id desc limit 100) g),
    -- Alasan calon peserta belum jadi, menurut status terakhir di catatan Deal Maker
    'leads', (select coalesce(jsonb_agg(jsonb_build_object('alasan', x.s, 'semua', x.n, 'siklus', x.k) order by x.n desc), '[]') from (
                select coalesce(nullif(btrim(status_terakhir), ''), 'Tanpa status') s, count(*) n, count(*) filter (where tanggal_masuk >= m) k
                from deal_maker_lead where status_closing is distinct from 'Closing' group by 1) x),
    'berhenti', (select coalesce(jsonb_agg(to_jsonb(b) - 'email' order by b.berakhir desc, b.nama), '[]') from public._berhenti((m - interval '1 month')::date, h) b));
end $$;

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
    when 'alasan_berhenti' then select count(*) into n from public._berhenti(p_mulai, p_akhir) where tercatat;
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
      select count(*) into n from deal_maker_lead l where lower(l.pic_email) = lower(p_email) and l.status_terakhir = 'Lead Baru' and l.tanggal_masuk between h - 30 and h - 2
        and not exists (select 1 from dm_lead_aktivitas a where (a.sumber = 'sheet' and a.source_id = l.sheet_id) or (a.sumber = 'pendaftaran' and a.source_id = l.pendaftaran_id::text)
                          or (a.sumber = 'kontak' and l.catatan ~ ('#K' || a.source_id || '\M')));
    else n := null;
  end case;
  return n;
end $$;

revoke all on function public._peserta_berakhir(date, date), public._berhenti(date, date), public._kpi_nilai(bigint, date, date, text) from public, anon, authenticated;
revoke all on function public.berhenti_daftar(), public.arah_suara(), public.suara_kirim(text, text, text, text, text, text) from public, anon;
grant execute on function public.berhenti_daftar(), public.arah_suara(), public.suara_kirim(text, text, text, text, text, text) to authenticated;
notify pgrst, 'reload schema';
