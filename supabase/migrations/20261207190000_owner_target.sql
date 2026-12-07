-- Target bulanan owner (omset dan closing). Diisi owner sendiri dari Beranda; dipakai untuk progres dan laju.
create table if not exists public.owner_target (
  bulan date primary key check (bulan = date_trunc('month', bulan)::date),
  omset bigint not null check (omset > 0),
  closing integer check (closing is null or closing > 0),
  diubah_at timestamptz not null default now()
);
alter table public.owner_target enable row level security;
revoke all on public.owner_target from anon, authenticated;

create or replace function public.owner_atur_target(p_bulan date, p_omset bigint, p_closing integer)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare b date := date_trunc('month', p_bulan)::date;
begin
  perform public.admin_ringkasan_lengkap();
  if p_omset is null or p_omset <= 0 or p_omset > 100000000000 then raise exception 'Target omset belum valid'; end if;
  if p_closing is not null and (p_closing <= 0 or p_closing > 100000) then raise exception 'Target closing belum valid'; end if;
  insert into owner_target (bulan, omset, closing, diubah_at) values (b, p_omset, p_closing, now())
  on conflict (bulan) do update set omset = excluded.omset, closing = excluded.closing, diubah_at = now();
  return json_build_object('bulan', b, 'omset', p_omset, 'closing', p_closing);
end
$function$;
revoke all on function public.owner_atur_target(date, bigint, integer) from public, anon;
grant execute on function public.owner_atur_target(date, bigint, integer) to authenticated;

create or replace function public.owner_beranda()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  tz constant text := 'Asia/Jakarta';
  hari_ini date := (now() at time zone tz)::date;
  awal date := date_trunc('month', hari_ini)::date;
  awal_lalu date := (date_trunc('month', hari_ini) - interval '1 month')::date;
  hari_ke int := extract(day from hari_ini)::int;
  sd_lalu date := least(awal_lalu + (hari_ke - 1), awal - 1);
  hasil json;
begin
  -- Pakai pengecekan owner yang sama dengan ringkasan lengkap (akan error bila bukan owner).
  perform public.admin_ringkasan_lengkap();

  with
  dml_closing as (
    select wa_kanon(hp) w, coalesce(nominal, 0) nominal, tanggal_closing tgl,
           case when sumber = 'Meta Ads' then 'iklan'
                when sumber = 'Website' then 'website'
                when sumber ilike 'WhatsApp%' then 'chat'
                else 'lainnya' end kanal,
           pic_email
    from deal_maker_lead
    where status_closing = 'Closing' and tanggal_closing is not null
  ),
  web_lunas as (
    select (p.lunas_at at time zone tz)::date tgl, p.total nominal,
           case when p.sumber = 'daftar' then 'website' else 'admin' end kanal
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total, 0) > 0
      and not exists (select 1 from dml_closing d where d.w = wa_kanon(p.wa) and d.w <> '')
  ),
  semua as (
    select tgl, nominal, kanal from dml_closing
    union all select tgl, nominal, kanal from web_lunas
  ),
  lead_bulan as (
    select case when sumber = 'Meta Ads' then 'iklan'
                when sumber = 'Website' then 'website'
                when sumber ilike 'WhatsApp%' then 'chat'
                else 'lainnya' end kanal, count(*) n
    from deal_maker_lead where tanggal_masuk >= awal group by 1
  )
  select json_build_object(
    'hari_ini', hari_ini, 'hari_ke', hari_ke,
    'hari_dalam_bulan', extract(day from (date_trunc('month', hari_ini) + interval '1 month - 1 day'))::int,
    'uang', json_build_object(
      'bulan_ini', (select json_build_object('closing', count(*), 'omset', coalesce(sum(nominal), 0)) from semua where tgl >= awal and tgl <= hari_ini),
      'bulan_lalu_sd', (select json_build_object('closing', count(*), 'omset', coalesce(sum(nominal), 0)) from semua where tgl >= awal_lalu and tgl <= sd_lalu),
      'bulan_lalu', (select json_build_object('closing', count(*), 'omset', coalesce(sum(nominal), 0)) from semua where tgl >= awal_lalu and tgl < awal),
      'target', (select json_build_object('omset', t.omset, 'closing', t.closing, 'diubah_at', t.diubah_at) from owner_target t where t.bulan = awal),
      'closing_terakhir', (select max(tgl) from semua)
    ),
    'kanal', (select coalesce(json_agg(json_build_object('kanal', k.kanal, 'lead', coalesce(l.n, 0),
                'closing', coalesce(c.n, 0), 'omset', coalesce(c.omset, 0)) order by k.urut), '[]'::json)
              from (values ('iklan', 1), ('website', 2), ('chat', 3), ('admin', 4), ('lainnya', 5)) k(kanal, urut)
              left join lead_bulan l on l.kanal = k.kanal
              left join (select kanal, count(*) n, sum(nominal) omset from semua where tgl >= awal and tgl <= hari_ini group by 1) c on c.kanal = k.kanal
              where coalesce(l.n, 0) + coalesce(c.n, 0) > 0 or k.kanal in ('iklan', 'website', 'chat')),
    'iklan', json_build_object(
      'kunjungan_lp', (select count(distinct sesi) from lp_lihat where dari_iklan and dibuat >= awal::timestamp at time zone tz),
      'chat_dari_web', (select count(*) from kontak_masuk where dari_iklan and dibuat_at >= awal::timestamp at time zone tz),
      'daftar_web', (select count(*) from pendaftaran where dihapus_at is null and sumber = 'daftar' and dibuat_at >= awal::timestamp at time zone tz),
      'biaya', null
    ),
    'deal_maker', (select coalesce(json_agg(x order by x.urutan nulls last, x.nama), '[]'::json) from (
        select pic.nama, pic.urutan,
          (select count(*) from deal_maker_lead l where l.pic_email = pic.email and l.tanggal_masuk >= awal) lead,
          (select count(*) from deal_maker_lead l where l.pic_email = pic.email and l.status_closing = 'Closing' and l.tanggal_closing >= awal) closing,
          (select count(*) from deal_maker_lead l where l.pic_email = pic.email and l.status_closing is distinct from 'Closing' and l.status_fu like '🔴%') fu_terlambat,
          (select max(greatest(t.diperbarui_at, t.terakhir_edit)) from deal_maker_transkrip_info t where t.pic_email = pic.email) transkrip_at
        from deal_maker_pic pic where pic.aktif) x),
    'peserta', json_build_object(
      'aktif', (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima' and p.jeda_sejak is null
                  and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text)),
      'jeda', (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima' and p.jeda_sejak is not null
                  and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text)),
      'keluar_bulan_ini', (select count(*) from permintaan_keluar where status = 'disetujui' and diputuskan_at >= awal::timestamp at time zone tz),
      'berakhir_14_hari', (select count(*) from pendaftaran where dihapus_at is null and status = 'diterima' and periode_berakhir between hari_ini and hari_ini + 14),
      'daftar_ulang_bulan_ini', (select count(*) from pendaftaran where dihapus_at is null and daftar_ulang_dari is not null and lunas_at >= awal::timestamp at time zone tz)
    ),
    'absensi', json_build_object(
      'pengajar_aktif', (select count(*) from pengajar where aktif),
      'pertemuan_7_hari', (select count(*) from pertemuan where dicatat_at > now() - interval '7 days'),
      'pengajar_isi_7_hari', (select count(distinct pengajar_email) from pertemuan where dicatat_at > now() - interval '7 days'),
      'terakhir', (select max(dicatat_at) from pertemuan)
    ),
    'respon_admin', null,
    'menunggu', (select coalesce(json_agg(m order by m.urut), '[]'::json) from (
        select 1 urut, 'bukti' kunci, 'Bukti bayar belum dicek lebih dari 1 hari' label, '#murid' tautan,
               (select count(*) from pendaftaran where dihapus_at is null and status = 'menunggu_bayar' and bukti_at < now() - interval '1 day') n
        union all select 2, 'grup', 'Peserta lunas lebih dari 3 hari belum masuk grup', '#murid',
               (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima' and p.masuk_grup_at is null
                  and coalesce(p.total, 0) > 0 and coalesce(p.lunas_at, p.dibuat_at) < now() - interval '3 days'
                  and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text))
        union all select 3, 'keluar', 'Permintaan keluar peserta', '#permintaan',
               (select count(*) from permintaan_keluar where diputuskan_at is null)
        union all select 4, 'ganti', 'Permintaan ganti pengajar', '#permintaan',
               (select count(*) from permintaan_ganti where diputuskan_at is null)
        union all select 5, 'jadwal', 'Usulan jadwal belum diputuskan', '#permintaan',
               (select count(*) from usulan_jadwal where diputuskan_at is null)
        union all select 6, 'komplain', 'Komplain atau kasus terbuka', '#masalah',
               (select count(*) from case_admin where status = 'terbuka')
        union all select 7, 'isu', 'Masalah sistem yang perlu diperbaiki', '#masalah',
               (select count(*) from isu where status = 'terbuka' and tingkat = 'perlu_diperbaiki')
        union all select 8, 'pelamar', 'Pelamar sudah isi Tahap 2, menunggu keputusan', 'hrd.html',
               (select count(*) from lamaran_kerja where status = 'tahap2' and tahap2_at is not null)
      ) m where m.n > 0)
  ) into hasil;
  return hasil;
end
$function$;

revoke all on function public.owner_beranda() from public, anon;
grant execute on function public.owner_beranda() to authenticated;
