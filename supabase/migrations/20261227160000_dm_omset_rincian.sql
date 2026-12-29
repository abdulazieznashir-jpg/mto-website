-- Rincian omset untuk satu Deal Maker (hanya membaca):
--   baru  = peserta baru yang di-closing oleh Deal Maker itu.
--   ulang = pendaftaran ulang peserta yang PERTAMA KALI di-closing sebagai peserta baru oleh Deal Maker itu,
--           siapa pun yang memproses daftar ulangnya.
-- Sumber sama dengan rincian omset Owner (owner_omset_rincian_hal): log closing, pembayaran lunas di website, bukti transfer pasti.
create or replace function public.dm_omset_rincian(p_mulai date, p_akhir date, p_email text default null)
returns json language plpgsql stable security definer set search_path to 'public' as $$
#variable_conflict use_variable
declare tz constant text := 'Asia/Jakarta'; me text := lower(coalesce(auth.jwt() ->> 'email', '')); hasil json;
begin
  if not public.dm_izin(me) then raise exception 'Akses khusus Deal Maker dan Pembina'; end if;
  if p_email is not null and lower(p_email) <> me then
    if me <> 'abdulaziez.nashir@gmail.com' and not public.dm_boleh_wakili(me, p_email) then
      raise exception 'Akses khusus Deal Maker dan Pembina';
    end if;
    me := lower(p_email);
  end if;
  if p_mulai is null or p_akhir is null or p_akhir < p_mulai or p_akhir - p_mulai > 400 then raise exception 'Rentang tanggal belum valid'; end if;
  with
  dml as (
    select l.nama, wa_kanon(l.hp) w, coalesce(l.nominal, 0) nominal, l.tanggal_closing tgl, lower(nullif(trim(l.pic_email), '')) pic,
           coalesce(l.tipe_customer, '') ilike '%lama%' ulang, l.kelas, l.durasi
    from deal_maker_lead l where l.status_closing = 'Closing' and l.tanggal_closing is not null
  ),
  web as (
    select p.id, p.nama, wa_kanon(p.wa) w, coalesce(p.total, 0) nominal, (p.lunas_at at time zone tz)::date tgl,
           lower(nullif(trim(p.dealmaker_email), '')) pic, p.daftar_ulang_dari,
           (p.daftar_ulang_dari is not null or coalesce(p.tipe_pendaftar, '') ~* '^(pu|repeat|ulang)$|lama') ulang, p.kelas, p.durasi
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total, 0) > 0 and coalesce(p.email, '') not like 'uji-e2e@%'
      and not exists (select 1 from dml d where d.w = wa_kanon(p.wa) and d.w <> ''
          and (not (p.daftar_ulang_dari is not null or coalesce(p.tipe_pendaftar, '') ~* '^(pu|repeat|ulang)$|lama')
               or (d.ulang and abs(d.tgl - (p.lunas_at at time zone tz)::date) <= 14)))
  ),
  -- Deal Maker yang pertama kali meng-closing tiap nomor WA sebagai peserta baru
  asal as (
    select distinct on (w) w, pic, tgl from (
      select w, pic, tgl from dml where not ulang
      union all
      select w, pic, tgl from web where not ulang
    ) x where length(w) >= 9 order by w, tgl, pic nulls last
  ),
  bukti as (
    select b.id, b.nama, b.nominal, b.tanggal tgl, b.paket kelas,
           nullif(regexp_replace(coalesce(b.durasi, ''), '\D', '', 'g'), '')::int durasi,
           array(select distinct wa_kanon(p.wa) from owner_du_cocok c join pendaftaran p on lower(p.email) = lower(c.peserta_email) and p.dihapus_at is null
                 where c.bukti_id = b.id) ws
    from owner_du_bukti b where b.kepastian = 'pasti' and b.tanggal between p_mulai and p_akhir
  ),
  ulang as (
    select d.nama, d.nominal::bigint nominal, d.tgl, d.kelas, d.durasi, 'Log Deal Maker'::text via
    from dml d join asal a on a.w = d.w and a.pic = me and d.tgl > a.tgl
    where d.ulang and d.tgl between p_mulai and p_akhir
    union all
    select w.nama, w.nominal, w.tgl, w.kelas, w.durasi,
           -- closing pertamanya tidak ada di log: Deal Maker asal diambil dari data peserta
           case when a.pic is not null and w.tgl > a.tgl then 'Website' else 'Website, asal dari data peserta' end
    from web w left join pendaftaran o on o.id = w.daftar_ulang_dari left join asal a on a.w = w.w
    where w.ulang and w.tgl between p_mulai and p_akhir
      and case when a.pic is not null and w.tgl > a.tgl then a.pic else lower(nullif(trim(o.dealmaker_email), '')) end = me
    union all
    select b.nama, coalesce(b.nominal, 0), b.tgl, b.kelas, b.durasi, 'Bukti transfer'
    from bukti b
    where exists (select 1 from asal a where a.w = any(b.ws) and a.pic = me and b.tgl > a.tgl)
      and not exists (select 1 from web w where w.ulang and w.w = any(b.ws) and w.nominal = b.nominal and abs(w.tgl - b.tgl) <= 14)
      and not exists (select 1 from dml d where d.ulang and d.w = any(b.ws) and d.nominal = b.nominal and abs(d.tgl - b.tgl) <= 14)
  ),
  -- Daftar ulang yang diproses Deal Maker ini tetapi closing pertamanya tidak tercatat: tidak dihitung, hanya diberitahukan
  tanpa_asal as (
    select d.nominal::bigint nominal from dml d
    where d.ulang and d.pic = me and d.tgl between p_mulai and p_akhir
      and not exists (select 1 from asal a where a.w = d.w and a.pic is not null and a.tgl < d.tgl)
    union all
    select w.nominal from web w left join pendaftaran o on o.id = w.daftar_ulang_dari
    where w.ulang and w.pic = me and w.tgl between p_mulai and p_akhir and nullif(trim(o.dealmaker_email), '') is null
      and not exists (select 1 from asal a where a.w = w.w and a.pic is not null and a.tgl < w.tgl)
  ),
  baru as (
    select nama, nominal::bigint nominal, tgl, kelas, durasi, 'Log Deal Maker'::text via from dml where not ulang and pic = me and tgl between p_mulai and p_akhir
    union all
    select nama, nominal, tgl, kelas, durasi, 'Website' from web where not ulang and pic = me and tgl between p_mulai and p_akhir
  )
  select json_build_object(
    'baru', (select json_build_object('total', count(*), 'nominal', coalesce(sum(x.nominal), 0), 'baris',
               coalesce(json_agg(json_build_object('nama', x.nama, 'nominal', x.nominal, 'tanggal', x.tgl, 'kelas', x.kelas, 'durasi', x.durasi, 'via', x.via) order by x.tgl desc, x.nama), '[]'::json)) from baru x),
    'ulang', (select json_build_object('total', count(*), 'nominal', coalesce(sum(x.nominal), 0), 'baris',
               coalesce(json_agg(json_build_object('nama', x.nama, 'nominal', x.nominal, 'tanggal', x.tgl, 'kelas', x.kelas, 'durasi', x.durasi, 'via', x.via) order by x.tgl desc, x.nama), '[]'::json)) from ulang x),
    'tanpa_asal', (select json_build_object('total', count(*), 'nominal', coalesce(sum(nominal), 0)) from tanpa_asal)
  ) into hasil;
  return hasil;
end $$;
revoke all on function public.dm_omset_rincian(date, date, text) from public, anon;
grant execute on function public.dm_omset_rincian(date, date, text) to authenticated;
