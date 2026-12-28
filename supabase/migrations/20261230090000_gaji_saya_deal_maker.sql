-- Gaji saya: tambah status masa trial dan perkiraan bonus Deal Maker untuk periode gaji berjalan.
-- Hanya fungsi baca. Izin tidak berubah: data sendiri, atau Pembina melihat staf.
create or replace function public.staf_gaji_saya(p_lihat text default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare
  em text := lower(coalesce(auth.jwt() ->> 'email', ''));
  t text := lower(btrim(coalesce(p_lihat, '')));
  s public.staf; ks public.kesepakatan; trial jsonb; bonus_dm jsonb; o jsonb;
  hari date := (now() at time zone 'Asia/Jakarta')::date;
  mulai date; akhir date; baru bigint; ulang bigint; target bigint;
begin
  if t <> '' and t <> em then
    if not public.staf_owner(em) then raise exception 'Data ini hanya untuk yang bersangkutan dan Pembina.'; end if;
    em := t;
  end if;
  select * into s from staf where lower(email) = em and aktif;
  if s.email is null then raise exception 'Halaman ini khusus tim admin.'; end if;

  -- Masa trial menurut kesepakatan mukafaah terakhir yang sudah diisi atau disahkan
  select * into ks from kesepakatan k where lower(k.email) = em and k.jenis = 'mukafaah' and k.status in ('diisi', 'berlaku')
    order by k.diubah_at desc limit 1;
  if ks.syarat ->> 'status' = 'trial' and hari between (ks.syarat ->> 'mulai')::date and (ks.syarat ->> 'selesai')::date then
    trial := jsonb_build_object('gaji', (ks.syarat ->> 'gaji')::int, 'selesai', ks.syarat ->> 'selesai', 'disahkan', ks.status = 'berlaku');
  end if;

  if s.peran = 'dealmaker' then
    -- Periode gaji: tanggal 10 sampai tanggal 9 bulan berikutnya
    mulai := (date_trunc('month', hari - 9) + interval '9 days')::date;
    akhir := (mulai + interval '1 month' - interval '1 day')::date;
    if trial is null then
      o := public.dm_omset_rincian(mulai, akhir, s.email)::jsonb;
      baru := (o #>> '{baru,nominal}')::bigint; ulang := (o #>> '{ulang,nominal}')::bigint;
      target := case when baru >= 17000000 then 1500000 else 0 end;
      bonus_dm := jsonb_build_object('mulai', mulai, 'akhir', akhir, 'baru', baru, 'ulang', ulang, 'batas', 17000000,
        'target', target, 'persen', round((baru + ulang) * 0.01), 'jumlah', target + round((baru + ulang) * 0.01));
    end if;
  end if;

  return jsonb_build_object('nama', s.nama, 'peran', s.peran, 'gaji', s.gaji_bulanan, 'trial', trial, 'bonus_dm', bonus_dm,
    'riwayat_gaji', coalesce((select jsonb_agg(jsonb_build_object('bulan', g.bulan, 'jumlah', g.jumlah, 'status', g.status, 'dibayar_tgl', g.dibayar_tgl) order by g.bulan desc)
                              from gaji_staf_bayar g where g.email = s.email), '[]'::jsonb),
    'bonus', case when s.peran = 'aftersales' then public._bonus_baris(s.email) else '[]'::jsonb end);
end $function$;
