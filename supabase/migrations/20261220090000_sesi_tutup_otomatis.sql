-- Sesi kerja ditutup otomatis tepat saat jam sesinya berakhir (bukan menunggu staf menekan "Selesai sesi").
-- 1) Penutupan malas (saat halaman dibuka / mulai sesi lain) kini juga tepat di jam selesai, bukan +30 menit.
-- 2) Tugas terjadwal tiap menit menutup semua sesi yang jamnya sudah lewat, walau staf tidak membuka halaman.
-- 3) Bila yang ditutup adalah sesi terakhir hari itu, absen pulang ikut ditutup di jam yang sama (sama seperti Selesai sesi manual).

create or replace function public.sesi_tutup_basi(p_email text)
returns void
language sql
security definer
set search_path = public
as $fn$
  update public.absensi_sesi a set keluar_at = greatest(a.masuk_at, public.sesi_ts(a.tanggal, k.selesai)), keluar_otomatis = true
  from public.sesi_kerja k
  where k.no = a.sesi_no and a.email = p_email and a.keluar_at is null
    and now() >= public.sesi_ts(a.tanggal, k.selesai);
$fn$;

create or replace function public.sesi_tutup_semua()
returns integer
language plpgsql
security definer
set search_path = public
as $fn$
declare
  n integer := 0;
  r record;
  akhir integer := (select max(no) from public.sesi_kerja where aktif);
begin
  for r in
    with t as (
      update public.absensi_sesi a
         set keluar_at = greatest(a.masuk_at, public.sesi_ts(a.tanggal, k.selesai)), keluar_otomatis = true
        from public.sesi_kerja k
       where k.no = a.sesi_no and a.keluar_at is null
         and now() >= public.sesi_ts(a.tanggal, k.selesai)
      returning a.email, a.tanggal, a.sesi_no, a.keluar_at
    )
    select * from t
  loop
    n := n + 1;
    -- Sesi terakhir hari itu: tutup juga absen pulang (jika belum) di jam selesai sesi, seperti Selesai sesi manual.
    if r.sesi_no = akhir then
      update public.absensi_jeda set selesai_at = r.keluar_at, otomatis = true
       where email = r.email and selesai_at is null and mulai_at < r.keluar_at;
      update public.absensi_staf set pulang_at = greatest(masuk_at, r.keluar_at)
       where email = r.email and tanggal = r.tanggal and masuk_at is not null and pulang_at is null;
    end if;
  end loop;
  return n;
end
$fn$;

revoke all on function public.sesi_tutup_semua() from public, anon, authenticated;

do $$
begin
  perform cron.unschedule('tutup-sesi');
exception when others then null;
end $$;
select cron.schedule('tutup-sesi', '* * * * *', $$select public.sesi_tutup_semua()$$);
