-- Batas biaya iklan per peserta baru (diisi langsung di database), daftar peserta yang perlu ditanya alasannya, dan latihan "invoice" untuk guru.
alter table public.target_asumsi add column if not exists closing_aman integer, add column if not exists closing_tahan integer;

create or replace function public.berhenti_daftar() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); h date := public.hari_ini_wib();
begin
  if not public.staf_owner(me) and not exists (select 1 from staf s where lower(s.email) = me and s.aktif and s.peran = 'aftersales') then raise exception 'Daftar ini khusus After Sales dan Pembina.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('nama', coalesce(p.nama, b.email), 'periode', b.periode, 'gelombang', b.gelombang, 'berakhir', b.berakhir,
      'wa', (select d.wa from pendaftaran d where lower(d.email) = b.email and d.dihapus_at is null order by d.id desc limit 1),
      'tercatat', exists (select 1 from suara s where s.jenis = 'berhenti' and lower(s.tentang) = lower(p.nama))) order by b.berakhir desc, p.nama), '[]')
    from public._peserta_berakhir(public._siklus_mulai(h), h) b left join peserta p on lower(p.email) = b.email where not b.lanjut);
end $$;
revoke all on function public.berhenti_daftar() from public, anon, authenticated;
grant execute on function public.berhenti_daftar() to authenticated;

alter table public.guru_latihan drop constraint if exists guru_latihan_misi_check;
alter table public.guru_latihan add constraint guru_latihan_misi_check check (misi in
  ('sertifikat', 'waktu', 'ubah', 'lapor', 'jam', 'catatan', 'absen', 'pengganti', 'mukafaah', 'peringkat', 'konfirmasi', 'tanyabug', 'invoice'));
