-- 1) Staf fleksibel: absen pulang otomatis saat jam selesai rencananya lewat.
-- Catatan sebelum 30 Des 2026 sengaja tidak disentuh.
create or replace function public.absen_tutup_fleksibel() returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer := 0; r record;
begin
  for r in
    update public.absensi_staf a
       set pulang_at = greatest(public.absen_mulai_terakhir(a), (a.tanggal + a.jadwal_pulang) at time zone 'Asia/Jakarta'), selisih_pulang_menit = 0
      from public.staf s
     where s.email = a.email and s.jadwal_fleksibel and a.tanggal >= date '2026-12-30'
       and a.masuk_at is not null and a.pulang_at is null and a.jadwal_pulang is not null
       and now() >= (a.tanggal + a.jadwal_pulang) at time zone 'Asia/Jakarta'
       and public.absen_mulai_terakhir(a) < (a.tanggal + a.jadwal_pulang) at time zone 'Asia/Jakarta'  -- jangan tutup sesi yang baru dimulai sesudah jam itu
    returning a.email, a.pulang_at
  loop
    n := n + 1;
    update public.absensi_jeda set selesai_at = greatest(mulai_at, r.pulang_at), otomatis = true where email = r.email and selesai_at is null;
  end loop;
  return n;
end $$;
revoke all on function public.absen_tutup_fleksibel() from public, anon, authenticated;

-- 2) Beranda Pembina: admin bersesi yang tidak sedang di dalam sesi tidak lagi tampil Daring.
do $ubah$
declare src text := pg_get_functiondef('public.owner_admin_online()'::regprocedure); baru text;
begin
  baru := replace(src, $a$'status', case
$a$, $b$'status', case
        when s.pakai_sesi and a.masuk_at is not null and a.pulang_at is null and not exists (select 1 from public.absensi_sesi x where x.email = s.email and x.tanggal = d and x.keluar_at is null) then 'luar_sesi'
$b$);
  if baru = src then raise exception 'owner_admin_online tidak seperti yang diharapkan'; end if;
  execute baru;
end $ubah$;

select cron.schedule('tutup-fleksibel', '* * * * *', 'select public.absen_tutup_fleksibel()');
