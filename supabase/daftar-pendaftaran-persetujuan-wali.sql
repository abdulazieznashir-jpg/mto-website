-- Formulir pendaftaran publik: data wali dan persetujuan wali untuk peserta di bawah 18 tahun.
-- Jenis kelamin disimpan sebagai L/P. Notifikasi "Pendaftar baru" dibiarkan ke trigger (notifikasi_admin).

-- Simpan wali dan persetujuan dari formulir (dipakai oleh daftar_pendaftaran).
create or replace function public.simpan_wali_formulir(
  p_pendaftaran_id bigint,
  p_nama text,
  p_hubungan text,
  p_wa text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  wid bigint;
  teks constant text := 'Saya selaku orang tua/wali peserta menyetujui Mahkota Tahfidz Online memproses data pribadi anak saya (identitas, kontak, jadwal belajar, dan pembayaran) untuk keperluan program belajar, sesuai UU No. 27 Tahun 2022. Persetujuan ini dapat saya cabut sewaktu-waktu.';
begin
  select w.id into wid from public.wali w where w.wa = p_wa and lower(w.nama) = lower(p_nama) limit 1;
  if wid is null then
    insert into public.wali (nama, wa) values (p_nama, p_wa) returning id into wid;
  end if;
  insert into public.pendaftaran_wali (pendaftaran_id, wali_id, hubungan)
  values (p_pendaftaran_id, wid, p_hubungan)
  on conflict (pendaftaran_id, wali_id) do update set hubungan = excluded.hubungan;
  update public.pendaftaran set nama_wali = p_nama, wa_wali = p_wa where id = p_pendaftaran_id;
  if not exists (
    select 1 from public.persetujuan_wali s where s.pendaftaran_id = p_pendaftaran_id and s.dicabut_at is null
  ) then
    insert into public.persetujuan_wali (pendaftaran_id, wali_id, nama_penyetuju, hubungan, wa_penyetuju, teks_persetujuan, metode, dicatat_oleh)
    values (p_pendaftaran_id, wid, p_nama, p_hubungan, p_wa, teks, 'formulir', 'formulir-publik');
  end if;
end
$$;

revoke all on function public.simpan_wali_formulir(bigint, text, text, text) from public, anon, authenticated;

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
  v_anak boolean;
  v_wali_nama text := nullif(trim(coalesce(p->>'wali_nama', '')), '');
  v_wali_wa text := regexp_replace(coalesce(p->>'wali_wa', ''), '\D', '', 'g');
  v_hub text := coalesce(nullif(p->>'wali_hubungan', ''), 'wali');
  v_setuju boolean := coalesce(p->>'setuju_wali', 'false') = 'true';
begin
  if mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'Email tidak valid'; end if;
  if coalesce(trim(p->>'nama'), '') = '' then raise exception 'Nama wajib diisi'; end if;
  if coalesce(trim(p->>'wa'), '') = '' then raise exception 'Nomor WhatsApp wajib diisi'; end if;
  if v_jk is null then raise exception 'Jenis kelamin wajib dipilih'; end if;
  if v_tgl is null then raise exception 'Tanggal lahir wajib diisi'; end if;

  v_anak := v_tgl > (current_date - interval '18 years')::date;
  if v_anak then
    if v_wali_nama is null then raise exception 'Nama orang tua/wali wajib diisi untuk peserta di bawah 18 tahun'; end if;
    if length(v_wali_wa) < 9 then raise exception 'Nomor WhatsApp orang tua/wali tidak valid'; end if;
    if v_hub not in ('ayah', 'ibu', 'wali', 'lainnya') then raise exception 'Hubungan dengan peserta tidak valid'; end if;
    if not v_setuju then raise exception 'Persetujuan orang tua/wali wajib disetujui untuk peserta di bawah 18 tahun'; end if;
  end if;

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

  if v_anak then
    perform public.simpan_wali_formulir(r.id, v_wali_nama, v_hub, v_wali_wa);
  end if;

  return json_build_object('id', r.id, 'batas_bayar', r.batas_bayar, 'sudah_ada', dup);
end
$function$;

revoke all on function public.daftar_pendaftaran(jsonb) from public;
grant execute on function public.daftar_pendaftaran(jsonb) to anon, authenticated;
