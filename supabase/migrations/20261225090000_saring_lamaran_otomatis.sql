-- Status lamaran pengajar otomatis menjadi 'tidak_lolos' 3 jam setelah dikirim bila cocok dengan aturan.
-- Isi aturan sengaja TIDAK ditulis di repo; dikelola langsung di tabel lamaran_aturan_tolak.
create table if not exists public.lamaran_aturan_tolak (
  pilihan text primary key,
  berlaku_sejak timestamptz not null default now()
);
alter table public.lamaran_aturan_tolak enable row level security;
revoke all on public.lamaran_aturan_tolak from anon, authenticated;

create or replace function public.tolak_lamaran_otomatis()
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  update public.lamaran_kerja l set status = 'tidak_lolos', status_diubah_at = now()
  where l.jenis in ('pengajar_1', 'pengajar_2')
    and l.status = 'diproses' and l.status_diubah_at is null   -- yang sudah disentuh HRD tidak diubah
    and l.dibuat_at <= now() - interval '3 hours'
    and exists (select 1 from public.lamaran_aturan_tolak a
                where l.dibuat_at >= a.berlaku_sejak
                  and position(a.pilihan in coalesce(l.data ->> 'Ustadz yang sering Antum simak (pilih minimal 5)', '')) > 0);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.tolak_lamaran_otomatis() from public, anon, authenticated;

select cron.schedule('tolak-lamaran', '*/5 * * * *', 'select public.tolak_lamaran_otomatis()');
