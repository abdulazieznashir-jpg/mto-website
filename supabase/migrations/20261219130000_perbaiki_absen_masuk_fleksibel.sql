-- Perbaikan: absen_masuk gagal 'record "j" is not assigned yet' untuk staf berjadwal fleksibel
-- (variabel record j diisi per-kolom sebelum pernah di-assign). Diganti dua variabel biasa.
create or replace function public.absen_masuk()
returns json
language plpgsql
security definer
set search_path = public
as $fn$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d date := public.hari_ini_wib();
  s public.staf;
  a public.absensi_staf;
  j record;
  r public.absensi_rencana;
  v_masuk time;
  v_pulang time;
  v_selisih integer;
  awal timestamptz;
begin
  select * into s from public.staf where email = me and aktif;
  if not found then raise exception 'Akun ini tidak terdaftar sebagai staf yang absen'; end if;
  select * into a from public.absensi_staf where email = me and tanggal = d;
  if found and a.masuk_at is not null then
    return public.absen_status_saya();
  end if;
  if s.jadwal_fleksibel then
    select * into r from public.absensi_rencana where email = me and tanggal = d;
    if not found then raise exception 'Tentukan dulu jam mulai dan selesai kerja hari ini'; end if;
    awal := (d + r.mulai) at time zone 'Asia/Jakarta';
    if now() < awal then raise exception 'Belum waktunya absen. Absen dibuka pukul %', to_char(r.mulai, 'HH24.MI'); end if;
    if now() > awal + make_interval(mins => s.toleransi_menit) then
      raise exception 'Waktu absen sudah lewat. Buat rencana jam baru di depan waktu sekarang';
    end if;
    v_masuk := r.mulai; v_pulang := r.selesai;
  else
    select * into j from public.staf_jam_pada(s, d);
    v_masuk := j.masuk; v_pulang := j.pulang;
  end if;
  if v_masuk is not null then
    v_selisih := round(extract(epoch from (now() - ((d + v_masuk) at time zone 'Asia/Jakarta'))) / 60)::integer;
  end if;
  insert into public.absensi_staf (email, tanggal, kode, masuk_at, jadwal_masuk, jadwal_pulang, toleransi_menit, selisih_masuk_menit)
  values (me, d, 'H', now(), v_masuk, v_pulang, s.toleransi_menit, v_selisih)
  on conflict (email, tanggal) do update set
    kode = 'H', masuk_at = now(), jadwal_masuk = excluded.jadwal_masuk, jadwal_pulang = excluded.jadwal_pulang,
    toleransi_menit = excluded.toleransi_menit, selisih_masuk_menit = excluded.selisih_masuk_menit;
  return public.absen_status_saya();
end
$fn$;
