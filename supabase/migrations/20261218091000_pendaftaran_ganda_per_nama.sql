-- Tahap 2, temuan 3: pendaftaran dengan nomor WhatsApp yang sama dianggap orang yang sama.
-- Orang tua yang mendaftarkan dua anak dengan satu nomor: data anak kedua MENIMPA anak pertama
-- (bila belum bayar) atau TIDAK TERSIMPAN (bila anak pertama sudah kirim bukti).
-- Perbaikan: pendaftaran lama dipakai ulang hanya bila nomor WhatsApp DAN nama peserta sama
-- (spasi dan huruf besar/kecil diabaikan), dan pendaftaran yang sudah dihapus tidak ikut dicocokkan.
-- Bila pendaftaran yang cocok sedang diperiksa admin tetapi emailnya berbeda, beri pesan jelas
-- (sebelumnya halaman pembayaran gagal dimuat tanpa penjelasan).
-- Catatan: aturan lama tetap berlaku, satu email hanya boleh satu pendaftaran terkonfirmasi
-- (indeks pendaftaran_satu_diterima_per_email), jadi anak kedua tetap perlu email berbeda saat diverifikasi.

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
  v_nama_kunci text := lower(regexp_replace(trim(coalesce(p->>'nama', '')), '\s+', ' ', 'g'));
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

  -- promo_berakhir: setelah 15 Desember 2026 23.59 WIB hanya harga normal yang diterima.
  if now() >= timestamptz '2026-12-16 00:00:00+07' then
    v_harga_promo := v_harga_asli; v_harga_paket := v_harga_asli;
  end if;

  if v_durasi not in (1, 3) then raise exception 'Durasi pendaftaran tidak valid'; end if;
  if v_peserta not between 1 and 10 then raise exception 'Jumlah peserta tidak valid'; end if;
  if v_total is null or v_total <= 0 then raise exception 'Total pembayaran tidak valid'; end if;

  if v_total <> v_harga_asli * v_durasi * v_peserta
     and v_total <> v_harga_promo * v_durasi * v_peserta
     and not (v_durasi = 3 and v_total = v_harga_paket * v_durasi * v_peserta) then
    raise exception 'Total pembayaran tidak sesuai dengan harga dan promo yang berlaku';
  end if;

  -- Pendaftaran yang sama = nomor WhatsApp sama DAN nama peserta sama (bukan nomor saja).
  select * into r from public.pendaftaran
  where regexp_replace(wa, '\D', '', 'g') = wnorm
    and lower(regexp_replace(trim(coalesce(nama, '')), '\s+', ' ', 'g')) = v_nama_kunci
    and dihapus_at is null
    -- menunggu_bayar hanya dipakai ulang bila emailnya sama: email lain tidak boleh mengambil alih pendaftaran orang lain
    and (status = 'menunggu_verifikasi' or (status = 'menunggu_bayar' and batas_bayar > now() and lower(coalesce(email, '')) = mail))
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
    elsif lower(coalesce(r.email, '')) <> mail then
      raise exception 'Pendaftaran atas nama ini sudah masuk dan sedang diperiksa admin. Gunakan email yang sama seperti saat mendaftar, atau hubungi admin lewat WhatsApp.';
    end if;
  else
    insert into public.pendaftaran (email, program, nama, jenis_kelamin, tanggal_lahir, kota, wa, kelas, durasi, peserta, total, ringkasan, batas_bayar, hari_diminta, jam_diminta)
    values (mail, nullif(trim(p->>'program'), ''), trim(p->>'nama'), v_jk, v_tgl, nullif(trim(coalesce(p->>'kota', '')), ''), p->>'wa', v_kelas,
            v_durasi, v_peserta, v_total,
            p->>'ringkasan', now() + interval '24 hours', nullif(p->>'hari', ''), nullif(p->>'jam', '')::time)
    returning * into r;
  end if;

  -- Penanda iklan Meta untuk event Purchase saat admin konfirmasi lunas
  update public.pendaftaran set
    meta_fbp = coalesce(case when p->>'fbp' ~ '^fb\.[0-9]\.[0-9]+\.[0-9]+$' then p->>'fbp' end, meta_fbp),
    meta_fbc = coalesce(case when p->>'fbc' ~ '^fb\.[0-9]\.[0-9]+\..+$' and length(p->>'fbc') <= 400 and p->>'fbc' ~ '^fb' then p->>'fbc' end, meta_fbc),
    meta_ua = coalesce(nullif(left(coalesce(nullif(current_setting('request.headers', true), '')::json->>'user-agent', ''), 500), ''), meta_ua)
  where id = r.id;

  if v_wali_nama is not null and length(v_wali_wa) >= 9 then
    perform public.simpan_wali_formulir(r.id, v_wali_nama, v_hub, v_wali_wa);
  end if;

  return json_build_object('id', r.id, 'batas_bayar', r.batas_bayar, 'sudah_ada', dup);
end
$function$;
