-- Beranda Owner: perkiraan uang peserta untuk masa belajar yang belum berjalan, dan persentase daftar ulang.
-- Sumber sama dengan omset (log closing, pembayaran web, bukti daftar ulang). Masa belajar dihitung
-- sejak tanggal bayar; orang dicocokkan dari nama atau nomor, jadi hasilnya perkiraan.
create or replace function public.owner_kewajiban(p_mulai date, p_akhir date)
returns json language plpgsql security definer set search_path = public as $$
declare tz constant text := 'Asia/Jakarta'; hari_ini date := (now() at time zone 'Asia/Jakarta')::date; hasil json;
begin
  perform public.admin_ringkasan_lengkap();   -- cek hak akses yang sama dengan angka omset
  with dml as (
    select wa_kanon(hp) w, nama, coalesce(nominal, 0) nominal, tanggal_closing tgl,
           coalesce(nullif(substring(durasi::text from '\d+'), '')::int, 1) bln, tipe_customer ilike '%lama%' du
    from deal_maker_lead where status_closing = 'Closing' and tanggal_closing is not null),
  web as (
    select wa_kanon(p.wa) w, p.nama, p.total nominal, (p.lunas_at at time zone tz)::date tgl,
           coalesce(nullif(substring(p.durasi::text from '\d+'), '')::int, 1) bln, p.daftar_ulang_dari is not null du
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total, 0) > 0
      and not exists (select 1 from dml d where d.w = wa_kanon(p.wa) and d.w <> ''
        and (p.daftar_ulang_dari is null or (d.du and abs(d.tgl - (p.lunas_at at time zone tz)::date) <= 14)))),
  bukti as (
    select '' w, nama, nominal, tanggal tgl, coalesce(nullif(substring(durasi::text from '\d+'), '')::int, 1) bln, true du
    from owner_du_bukti where kepastian = 'pasti'),
  semua as (
    select row_number() over () i, z.*, regexp_replace(lower(coalesce(z.nama, '')), '[^a-z]', '', 'g') k,
           (z.tgl + make_interval(months => least(z.bln, 12)))::date selesai
    from (select * from dml union all select * from web union all select * from bukti) z),
  habis as (select * from semua where selesai between p_mulai and p_akhir)
  select json_build_object(
    'titipan', (select coalesce(round(sum(nominal * greatest(0, least(1, (selesai - hari_ini)::numeric / nullif(selesai - tgl, 0))))), 0) from semua),
    'titipan_orang', (select count(distinct coalesce(nullif(k, ''), w)) from semua where selesai > hari_ini),
    'habis_orang', (select count(distinct coalesce(nullif(k, ''), w)) from habis),
    'lanjut_orang', (select count(distinct coalesce(nullif(a.k, ''), a.w)) from habis a where exists (
        select 1 from semua b where b.i <> a.i and ((b.k = a.k and a.k <> '') or (b.w = a.w and a.w <> '')) and b.tgl > a.tgl + 14))
  ) into hasil;
  return hasil;
end $$;
revoke all on function public.owner_kewajiban(date, date) from public, anon;
grant execute on function public.owner_kewajiban(date, date) to authenticated;
