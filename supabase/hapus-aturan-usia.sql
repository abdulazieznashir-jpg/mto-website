-- Menghapus semua aturan usia (18 tahun) dari database. Keputusan pemilik: usia bukan data dasar.
-- Jalankan sekali di Supabase → SQL Editor. Tidak ada DROP.

-- 1. anak_di_bawah_umur tidak lagi menilai usia. Pemanggilnya tetap berfungsi.
create or replace function public.anak_di_bawah_umur(p public.pendaftaran)
returns boolean
language sql
stable
set search_path = public
as $$ select false $$;

-- 2. Draf: tidak ada cabang usia. Data pendaftar dan izin tetap diperiksa untuk pendaftar selain diri sendiri.
create or replace function public.draf_kurang(d jsonb, p_kasus text)
returns text[]
language plpgsql
stable
set search_path = public
as $$
declare
  k text[] := '{}';
  wa text := regexp_replace(coalesce(d->>'wa', ''), '\D', '', 'g');
  em text := lower(trim(coalesce(d->>'email', '')));
  tgl date;
begin
  if nullif(trim(coalesce(d->>'nama', '')), '') is null then k := k || 'Nama peserta'; end if;
  if length(wa) < 9 then k := k || 'No. WhatsApp peserta'; end if;
  if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or em like 'pending+%' then k := k || 'Email peserta'; end if;
  begin tgl := (d->>'tgl')::date; exception when others then tgl := null; end;
  if tgl is null or tgl > current_date then k := k || 'Tanggal lahir'; end if;
  if coalesce(d->>'jk', '') not in ('P', 'L') then k := k || 'Jenis kelamin'; end if;
  if coalesce(d->>'program', '') not in ('Tahsin · Pra Tahsin', 'Tahsin · Reguler', 'Tahfidz · Ziyadah', 'Tahfidz · Muroja''ah') then k := k || 'Program'; end if;
  if lower(coalesce(d->>'kelas', '')) not in ('silver', 'gold', 'platinum') then k := k || 'Paket / kelas'; end if;
  if coalesce(d->>'durasi', '') not in ('1', '3') then k := k || 'Durasi'; end if;
  if coalesce(d->>'hari', '') not in ('weekday', 'weekend') then k := k || 'Hari belajar'; end if;
  if coalesce(d->>'jam', '') !~ '^\d{2}:\d{2}$' then k := k || 'Jam mulai'; end if;
  if p_kasus <> 'saya_sendiri' then
    if nullif(trim(coalesce(d->>'pendaftar_nama', '')), '') is null then k := k || 'Nama pendaftar'; end if;
    if length(regexp_replace(coalesce(d->>'pendaftar_wa', ''), '\D', '', 'g')) < 9 then k := k || 'WhatsApp pendaftar'; end if;
    if upper(trim(coalesce(d->>'izin', ''))) <> 'SETUJU' then k := k || 'Izin peserta'; end if;
  end if;
  return k;
end
$$;

-- 3. Jadikan pendaftaran dari draf: tanpa cabang usia dan tanpa catatan wali.
create or replace function public.jadikan_pendaftaran_dari_draf(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  dr public.draf_peserta;
  d jsonb;
  kurang text[];
  wa text;
  tgl date;
  harga bigint;
  baru public.pendaftaran;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com')
     and not public.dm_izin(me) then
    raise exception 'Akses khusus admin dan Deal Maker';
  end if;
  select * into dr from public.draf_peserta where id = p_id and status = 'draf' for update;
  if not found then raise exception 'Draf tidak ditemukan atau sudah dipindahkan'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and dr.pic_email <> me then raise exception 'Draf ini bukan milik Anda'; end if;
  d := dr.data;
  kurang := public.draf_kurang(d, dr.kasus);
  if coalesce(array_length(kurang, 1), 0) > 0 then
    raise exception 'Data belum lengkap, belum bisa dijadikan pendaftaran. Belum diisi: %', array_to_string(kurang, ', ');
  end if;
  wa := regexp_replace(d->>'wa', '\D', '', 'g');
  if wa like '0%' then wa := '62' || substr(wa, 2); end if;
  tgl := (d->>'tgl')::date;
  harga := case lower(d->>'kelas') when 'silver' then 199000 when 'gold' then 349000 when 'platinum' then 499000 end * (d->>'durasi')::bigint;
  insert into public.pendaftaran (
    email, nama, wa, jenis_kelamin, tanggal_lahir, kota, kelas, durasi, peserta, total, program,
    hari_diminta, jam_diminta, ringkasan, status, batas_bayar, sumber, tipe_pendaftar, dealmaker_email
  ) values (
    lower(trim(d->>'email')), trim(d->>'nama'), wa, d->>'jk', tgl, nullif(trim(coalesce(d->>'kota', '')), ''), lower(d->>'kelas'), (d->>'durasi')::int, 1, harga, d->>'program',
    d->>'hari', (d->>'jam')::time,
    concat_ws(E'\n',
      'Input admin dari draf (' || dr.kasus || ')',
      case when dr.kasus <> 'saya_sendiri' then 'Didaftarkan oleh: ' || coalesce(d->>'pendaftar_nama', '-') || ' (' || coalesce(d->>'pendaftar_hub', '-') || '), WA ' || coalesce(d->>'pendaftar_wa', '-') end,
      nullif(trim(coalesce(d->>'pekerjaan', '')), ''),
      nullif(trim(coalesce(d->>'doa', '')), '')
    ),
    'menunggu_bayar', now() + interval '2 days', 'admin', 'baru', dr.pic_email
  ) returning * into baru;
  update public.draf_peserta set status = 'dipindahkan', pendaftaran_id = baru.id, diperbarui_at = now() where id = dr.id;
  return json_build_object('berhasil', true, 'pendaftaran_id', baru.id, 'nama', baru.nama);
end
$$;

-- 4. Pendaftaran publik: tidak ada syarat usia. Data wali hanya disimpan kalau diisi.
create or replace function public.daftar_pendaftaran(p jsonb)
returns json
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  r public.pendaftaran;
  mail text := lower(trim(coalesce(p->>'email', '')));
  wnorm text := regexp_replace(coalesce(p->>'wa', ''), '\D', '', 'g');
  dup boolean := false;
  v_kelas text := lower(trim(coalesce(p->>'kelas', '')));
  v_durasi integer := nullif(p->>'durasi', '')::integer;
  v_peserta integer := nullif(p->>'peserta', '')::integer;
  v_total bigint := nullif(p->>'total', '')::bigint;
  v_harga_asli bigint;
  v_harga_promo bigint;
  v_harga_paket bigint;
  v_jk text := case when p->>'jk' in ('perempuan', 'P') then 'P' when p->>'jk' in ('laki-laki', 'L') then 'L' end;
  v_tgl date := nullif(p->>'tgl', '')::date;
  v_wali_nama text := nullif(trim(coalesce(p->>'wali_nama', '')), '');
  v_wali_wa text := regexp_replace(coalesce(p->>'wali_wa', ''), '\D', '', 'g');
  v_hub text := coalesce(nullif(p->>'wali_hubungan', ''), 'wali');
begin
  if mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'Email tidak valid'; end if;
  if coalesce(trim(p->>'nama'), '') = '' then raise exception 'Nama wajib diisi'; end if;
  if coalesce(trim(p->>'wa'), '') = '' then raise exception 'Nomor WhatsApp wajib diisi'; end if;
  if v_jk is null then raise exception 'Jenis kelamin wajib dipilih'; end if;
  if v_tgl is null then raise exception 'Tanggal lahir wajib diisi'; end if;

  if v_kelas = 'silver' then
    v_harga_asli := 350000; v_harga_promo := 199000; v_harga_paket := 175000;
  elsif v_kelas = 'gold' then
    v_harga_asli := 580000; v_harga_promo := 349000; v_harga_paket := 307000;
  elsif v_kelas = 'platinum' then
    v_harga_asli := 875000; v_harga_promo := 499000; v_harga_paket := 439000;
  else
    raise exception 'Kelas pendaftaran tidak valid';
  end if;

  if v_durasi not in (1, 3) then raise exception 'Durasi pendaftaran tidak valid'; end if;
  if v_peserta not between 1 and 10 then raise exception 'Jumlah peserta tidak valid'; end if;
  if v_total is null or v_total <= 0 then raise exception 'Total pembayaran tidak valid'; end if;

  if v_total <> v_harga_asli * v_durasi * v_peserta
     and v_total <> v_harga_promo * v_durasi * v_peserta
     and not (v_durasi = 3 and v_total = v_harga_paket * v_durasi * v_peserta) then
    raise exception 'Total pembayaran tidak sesuai dengan harga dan promo yang berlaku';
  end if;

  select * into r from public.pendaftaran
  where regexp_replace(wa, '\D', '', 'g') = wnorm
    and (status = 'menunggu_verifikasi' or (status = 'menunggu_bayar' and batas_bayar > now()))
  order by dibuat_at desc limit 1;
  if found then
    dup := true;
    if r.status = 'menunggu_bayar' then
      update public.pendaftaran set
        email = mail, program = nullif(trim(p->>'program'), ''), nama = trim(p->>'nama'),
        jenis_kelamin = v_jk, tanggal_lahir = v_tgl,
        kota = nullif(trim(coalesce(p->>'kota', '')), ''), wa = p->>'wa', kelas = v_kelas,
        durasi = v_durasi, peserta = v_peserta, total = v_total, ringkasan = p->>'ringkasan',
        hari_diminta = nullif(p->>'hari', ''), jam_diminta = nullif(p->>'jam', '')::time
      where id = r.id returning * into r;
    end if;
  else
    insert into public.pendaftaran (email, program, nama, jenis_kelamin, tanggal_lahir, kota, wa, kelas, durasi, peserta, total, ringkasan, batas_bayar, hari_diminta, jam_diminta)
    values (mail, nullif(trim(p->>'program'), ''), trim(p->>'nama'), v_jk, v_tgl, nullif(trim(coalesce(p->>'kota', '')), ''), p->>'wa', v_kelas,
            v_durasi, v_peserta, v_total,
            p->>'ringkasan', now() + interval '24 hours', nullif(p->>'hari', ''), nullif(p->>'jam', '')::time)
    returning * into r;
  end if;

  if v_wali_nama is not null and length(v_wali_wa) >= 9 then
    perform public.simpan_wali_formulir(r.id, v_wali_nama, v_hub, v_wali_wa);
  end if;

  return json_build_object('id', r.id, 'batas_bayar', r.batas_bayar, 'sudah_ada', dup);
end
$function$;
