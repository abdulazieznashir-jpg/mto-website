-- Pendaftaran akun untuk anak oleh orang tua/wali.
-- Sebelumnya usia peserta wajib 10 sampai 100 tahun, sehingga anak di bawah 10 tahun tidak bisa didaftarkan.
-- Aturan baru:
--   * usia 4 sampai 100 tahun;
--   * usia di bawah 10 tahun hanya boleh jika data orang tua/wali (wali_nama) terisi.
-- Perubahan bersifat tambahan: data lama (usia 10 sampai 100) tetap valid, tidak ada DROP kolom atau tabel.

alter table public.peserta
  add column if not exists wali_nama text,
  add column if not exists wali_hubungan text;

alter table public.peserta
  drop constraint if exists peserta_wali_hubungan_check;
alter table public.peserta
  add constraint peserta_wali_hubungan_check
  check (wali_hubungan is null or wali_hubungan in ('ayah', 'ibu', 'wali', 'lainnya'));

alter table public.peserta
  drop constraint if exists peserta_wali_nama_check;
alter table public.peserta
  add constraint peserta_wali_nama_check
  check (wali_nama is null or char_length(btrim(wali_nama)) between 1 and 120);

alter table public.peserta
  drop constraint if exists peserta_usia_check;
alter table public.peserta
  add constraint peserta_usia_check
  check (
    usia is null
    or (usia >= 4 and usia <= 100 and (usia >= 10 or wali_nama is not null))
  );

-- Melengkapi data diri: usia di bawah 10 tahun hanya untuk akun yang didaftarkan orang tua/wali.
create or replace function public.lengkapi_data_diri(p_tanggal_lahir date, p_jk text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_usia int;
  v_wali text;
begin
  if p_tanggal_lahir is null then
    raise exception 'Tanggal lahir wajib diisi';
  end if;
  v_usia := extract(year from age(current_date, p_tanggal_lahir))::int;
  if v_usia < 4 or v_usia > 100 then
    raise exception 'Usia harus antara 4 dan 100 tahun';
  end if;
  if p_jk not in ('P', 'L') then
    raise exception 'Jenis kelamin tidak valid';
  end if;
  select p.wali_nama into v_wali
  from public.peserta p
  where lower(p.email) = lower(auth.jwt() ->> 'email');
  if not found then
    raise exception 'Data peserta tidak ditemukan';
  end if;
  if v_usia < 10 and nullif(btrim(coalesce(v_wali, '')), '') is null then
    raise exception 'Peserta di bawah 10 tahun didaftarkan oleh orang tua atau wali';
  end if;
  update public.peserta
  set tanggal_lahir = p_tanggal_lahir, usia = v_usia, jenis_kelamin = p_jk
  where lower(email) = lower(auth.jwt() ->> 'email');
end;
$function$;
