-- (Diperbarui) Rincian omset Beranda Owner: versi berhalaman (30 baris per muat) dan memfilter tanggal lebih awal,
-- supaya rentang 30-90 hari tetap cepat. Fungsi lama owner_omset_rincian tetap ada.
create or replace function public.owner_omset_rincian_hal(p_mulai date, p_akhir date, p_jenis text default null, p_batas integer default 30, p_offset integer default 0)
returns json language plpgsql security definer set search_path to 'public' as $$
#variable_conflict use_variable
declare tz constant text := 'Asia/Jakarta'; hasil json;
begin
  perform public.admin_ringkasan_lengkap();   -- hanya Owner; fungsi ini melempar error bila bukan
  if p_mulai is null or p_akhir is null or p_akhir < p_mulai or p_akhir - p_mulai > 400 then raise exception 'Rentang tanggal belum valid'; end if;
  p_batas := least(greatest(coalesce(p_batas, 30), 1), 100);
  p_offset := greatest(coalesce(p_offset, 0), 0);
  with
  dml_semua as (
    select wa_kanon(l.hp) w, case when l.tipe_customer ilike '%lama%' then 'daftar_ulang' else 'baru' end jenis, l.tanggal_closing tgl
    from deal_maker_lead l where l.status_closing='Closing' and l.tanggal_closing is not null
  ),
  dml as (
    select l.nama, wa_kanon(l.hp) w, coalesce(l.nominal,0) nominal, l.tanggal_closing tgl,
           case when l.tipe_customer ilike '%lama%' then 'daftar_ulang' else 'baru' end jenis,
           l.kelas, l.durasi, l.program, l.pic_email, l.pendaftaran_id pid0, 'Deal Maker' via
    from deal_maker_lead l
    where l.status_closing='Closing' and l.tanggal_closing between p_mulai and p_akhir
  ),
  web as (
    select p.nama, wa_kanon(p.wa) w, p.total nominal, (p.lunas_at at time zone tz)::date tgl,
           case when p.daftar_ulang_dari is not null then 'daftar_ulang' else 'baru' end jenis,
           p.kelas, p.durasi, p.program, null::text pic_email, p.id pid0,
           case when p.sumber='daftar' then 'Website' else 'Admin' end via
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total,0)>0
      and (p.lunas_at at time zone tz)::date between p_mulai and p_akhir
      and not exists (select 1 from dml_semua d where d.w=wa_kanon(p.wa) and d.w<>''
          and (p.daftar_ulang_dari is null or (d.jenis='daftar_ulang' and abs(d.tgl-(p.lunas_at at time zone tz)::date)<=14)))
  ),
  bukti as (
    select b.nama, null::text w, coalesce(b.nominal,0) nominal, b.tanggal tgl, 'daftar_ulang'::text jenis,
           b.paket kelas, nullif(regexp_replace(coalesce(b.durasi,''),'\D','','g'),'')::int durasi, null::text program, null::text pic_email,
           (select min(p.id) from owner_du_cocok c join pendaftaran p on lower(p.email)=lower(c.peserta_email)
             and p.dihapus_at is null and p.daftar_ulang_dari is null and p.status='diterima' where c.bukti_id=b.id) pid0,
           'Bukti transfer'::text via
    from owner_du_bukti b where b.kepastian='pasti' and b.tanggal between p_mulai and p_akhir
  ),
  semua as (
    select * from (select * from dml union all select * from web union all select * from bukti) u where (p_jenis is null or u.jenis=p_jenis)
  ),
  tot as (select count(*) n, coalesce(sum(nominal),0) nom from semua),
  hal as (select * from semua order by tgl desc, nama, nominal, via limit p_batas offset p_offset)
  select json_build_object(
    'total', (select n from tot), 'nominal', (select nom from tot), 'offset', p_offset,
    'baris', coalesce((select json_agg(json_build_object('nama',h.nama,'nominal',h.nominal,'tanggal',h.tgl,'jenis',h.jenis,
        'kelas',h.kelas,'durasi',h.durasi,'program',h.program,
        'pendaftaran_id', coalesce(h.pid0, case when h.w<>'' then (select max(p.id) from pendaftaran p where wa_kanon(p.wa)=h.w and p.status='diterima' and p.dihapus_at is null) end),
        'via',h.via,
        'dealmaker',(select dp.nama from deal_maker_pic dp where lower(dp.email)=lower(h.pic_email) limit 1)
      ) order by h.tgl desc, h.nama, h.nominal, h.via) from hal h), '[]'::json)
  ) into hasil;
  return hasil;
end $$;
revoke all on function public.owner_omset_rincian_hal(date,date,text,integer,integer) from public, anon;
grant execute on function public.owner_omset_rincian_hal(date,date,text,integer,integer) to authenticated;
