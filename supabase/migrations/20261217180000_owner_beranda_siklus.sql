-- Beranda Owner: omset dihitung per SIKLUS tanggal 10 s.d. 9 bulan berikutnya
-- (bukan bulan kalender). Omset siklus = closing Deal Maker (peserta baru) + daftar ulang.
-- Tambahan: pembanding siklus lalu di hari ke yang sama, proyeksi, panel "perlu perhatian",
-- corong lead -> closing per Deal Maker, ringkasan daftar ulang dan murid/guru.
-- Target disimpan di owner_target dengan kunci bulan = tanggal 1 pada bulan siklus dimulai.
create or replace function public.owner_beranda()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
#variable_conflict use_variable
declare
  tz constant text := 'Asia/Jakarta';
  hari_ini date := (now() at time zone tz)::date;
  mulai date := case when extract(day from (now() at time zone tz)::date) >= 10
                     then (date_trunc('month', (now() at time zone tz)::date) + interval '9 days')::date
                     else (date_trunc('month', (now() at time zone tz)::date) - interval '1 month' + interval '9 days')::date end;
  akhir date;
  mulai_lalu date;
  hari_ke int;
  hari_total int;
  sd_lalu date;
  kunci_target date;
  hasil json;
begin
  perform public.admin_ringkasan_lengkap();
  akhir := (mulai + interval '1 month - 1 day')::date;
  mulai_lalu := (mulai - interval '1 month')::date;
  hari_ke := (hari_ini - mulai) + 1;
  hari_total := (akhir - mulai) + 1;
  sd_lalu := least(mulai_lalu + (hari_ke - 1), mulai - 1);
  kunci_target := date_trunc('month', mulai)::date;

  with
  dml_closing as (
    select wa_kanon(hp) w, coalesce(nominal, 0) nominal, tanggal_closing tgl,
           case when tipe_customer ilike '%lama%' then 'daftar_ulang' else 'baru' end jenis,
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
           case when p.daftar_ulang_dari is not null then 'daftar_ulang' else 'baru' end jenis,
           case when p.sumber = 'daftar' then 'website' else 'admin' end kanal,
           null::text pic_email
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total, 0) > 0
      and not exists (
        select 1 from dml_closing d
        where d.w = wa_kanon(p.wa) and d.w <> ''
          and (p.daftar_ulang_dari is null
               or (d.jenis = 'daftar_ulang' and abs(d.tgl - (p.lunas_at at time zone tz)::date) <= 14)))
  ),
  semua as (
    select tgl, nominal, jenis, kanal, pic_email from dml_closing
    union all select tgl, nominal, jenis, kanal, pic_email from web_lunas
  ),
  lead_siklus as (
    select case when sumber = 'Meta Ads' then 'iklan'
                when sumber = 'Website' then 'website'
                when sumber ilike 'WhatsApp%' then 'chat'
                else 'lainnya' end kanal, count(*) n
    from deal_maker_lead where tanggal_masuk >= mulai group by 1
  )
  select json_build_object(
    'hari_ini', hari_ini,
    'siklus', json_build_object('mulai', mulai, 'akhir', akhir, 'hari_ke', hari_ke, 'hari_total', hari_total,
                                'mulai_lalu', mulai_lalu, 'akhir_lalu', mulai - 1),
    'uang', json_build_object(
      'ini', (select json_build_object(
                'omset', coalesce(sum(nominal), 0),
                'closing', count(*),
                'omset_baru', coalesce(sum(nominal) filter (where jenis = 'baru'), 0),
                'closing_baru', count(*) filter (where jenis = 'baru'),
                'omset_du', coalesce(sum(nominal) filter (where jenis = 'daftar_ulang'), 0),
                'closing_du', count(*) filter (where jenis = 'daftar_ulang'))
              from semua where tgl >= mulai and tgl <= hari_ini),
      'lalu_sd', (select json_build_object(
                'omset', coalesce(sum(nominal), 0),
                'closing', count(*),
                'omset_baru', coalesce(sum(nominal) filter (where jenis = 'baru'), 0),
                'omset_du', coalesce(sum(nominal) filter (where jenis = 'daftar_ulang'), 0))
              from semua where tgl >= mulai_lalu and tgl <= sd_lalu),
      'lalu', (select json_build_object(
                'omset', coalesce(sum(nominal), 0),
                'closing', count(*),
                'omset_baru', coalesce(sum(nominal) filter (where jenis = 'baru'), 0),
                'omset_du', coalesce(sum(nominal) filter (where jenis = 'daftar_ulang'), 0))
              from semua where tgl >= mulai_lalu and tgl < mulai),
      'target', (select json_build_object('omset', t.omset, 'closing', t.closing, 'diubah_at', t.diubah_at)
                 from owner_target t where t.bulan = kunci_target),
      'target_bonus_baru', 17000000,
      'closing_terakhir', (select max(tgl) from semua)
    ),
    'corong', json_build_object(
      'lead', (select count(*) from deal_maker_lead where tanggal_masuk >= mulai),
      'lead_lalu_sd', (select count(*) from deal_maker_lead where tanggal_masuk >= mulai_lalu and tanggal_masuk <= sd_lalu),
      'closing_baru', (select count(*) from semua where jenis = 'baru' and tgl >= mulai and tgl <= hari_ini),
      'lead_hari_ini', (select count(*) from deal_maker_lead where tanggal_masuk = hari_ini),
      'fu_terlambat', (select count(*) from deal_maker_lead where status_closing is distinct from 'Closing' and status_fu like '🔴%')
    ),
    'kanal', (select coalesce(json_agg(json_build_object('kanal', k.kanal, 'lead', coalesce(l.n, 0),
                'closing', coalesce(c.n, 0), 'omset', coalesce(c.omset, 0)) order by k.urut), '[]'::json)
              from (values ('iklan', 1), ('website', 2), ('chat', 3), ('admin', 4), ('lainnya', 5)) k(kanal, urut)
              left join lead_siklus l on l.kanal = k.kanal
              left join (select kanal, count(*) n, sum(nominal) omset from semua where tgl >= mulai and tgl <= hari_ini group by 1) c on c.kanal = k.kanal
              where coalesce(l.n, 0) + coalesce(c.n, 0) > 0 or k.kanal in ('iklan', 'website', 'chat')),
    'iklan', json_build_object(
      'kunjungan_lp', (select count(distinct sesi) from lp_lihat where dari_iklan and dibuat >= mulai::timestamp at time zone tz),
      'chat_dari_web', (select count(*) from kontak_masuk where dari_iklan and dibuat_at >= mulai::timestamp at time zone tz),
      'daftar_web', (select count(*) from pendaftaran where dihapus_at is null and sumber = 'daftar' and dibuat_at >= mulai::timestamp at time zone tz),
      'biaya', null
    ),
    'deal_maker', (select coalesce(json_agg(x order by x.urutan nulls last, x.nama), '[]'::json) from (
        select pic.nama, pic.urutan, pic.email,
          (select count(*) from deal_maker_lead l where l.pic_email = pic.email and l.tanggal_masuk >= mulai) lead,
          (select count(*) from deal_maker_lead l where l.pic_email = pic.email and l.status_closing = 'Closing'
                and l.tanggal_closing >= mulai and l.tanggal_closing <= hari_ini and l.tipe_customer not ilike '%lama%') closing,
          (select coalesce(sum(l.nominal), 0) from deal_maker_lead l where l.pic_email = pic.email and l.status_closing = 'Closing'
                and l.tanggal_closing >= mulai and l.tanggal_closing <= hari_ini and l.tipe_customer not ilike '%lama%') omset_baru,
          (select coalesce(sum(l.nominal), 0) from deal_maker_lead l where l.pic_email = pic.email and l.status_closing = 'Closing'
                and l.tanggal_closing >= mulai and l.tanggal_closing <= hari_ini and l.tipe_customer ilike '%lama%') omset_du,
          (select count(*) from deal_maker_lead l where l.pic_email = pic.email and l.status_closing is distinct from 'Closing' and l.status_fu like '🔴%') fu_terlambat,
          (select max(greatest(t.diperbarui_at, t.terakhir_edit)) from deal_maker_transkrip_info t where t.pic_email = pic.email) transkrip_at
        from deal_maker_pic pic where pic.aktif) x),
    'peserta', json_build_object(
      'aktif', (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima' and p.jeda_sejak is null
                  and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text)),
      'jeda', (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima' and p.jeda_sejak is not null
                  and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text)),
      'keluar_siklus', (select count(*) from permintaan_keluar where status = 'disetujui' and diputuskan_at >= mulai::timestamp at time zone tz),
      'berakhir_7_hari', (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima'
                  and p.periode_berakhir between hari_ini and hari_ini + 7
                  and not exists (select 1 from pendaftaran r where r.daftar_ulang_dari = p.id and r.dihapus_at is null)),
      'berakhir_14_hari', (select count(*) from pendaftaran where dihapus_at is null and status = 'diterima' and periode_berakhir between hari_ini and hari_ini + 14),
      'tanpa_guru', (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima' and coalesce(p.pengampu_nama, '') = ''
                  and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text)),
      'daftar_ulang_siklus', (select count(*) from semua where jenis = 'daftar_ulang' and tgl >= mulai and tgl <= hari_ini),
      'pengajar_aktif', (select count(*) from pengajar where aktif)
    ),
    'absensi', json_build_object(
      'pengajar_aktif', (select count(*) from pengajar where aktif),
      'pertemuan_7_hari', (select count(*) from pertemuan where dicatat_at > now() - interval '7 days'),
      'pengajar_isi_7_hari', (select count(distinct pengajar_email) from pertemuan where dicatat_at > now() - interval '7 days'),
      'terakhir', (select max(dicatat_at) from pertemuan)
    ),
    'respon_admin', null,
    'menunggu', (select coalesce(json_agg(m order by m.urut), '[]'::json) from (
        select 1 urut, 'bukti' kunci, 'Bukti bayar belum dicek lebih dari 1 hari' label, '#murid' tautan, 'tinggi' tingkat,
               (select count(*) from pendaftaran where dihapus_at is null and status = 'menunggu_bayar' and bukti_at < now() - interval '1 day') n
        union all select 2, 'grup', 'Peserta lunas lebih dari 3 hari belum masuk grup', '#murid', 'tinggi',
               (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima' and p.masuk_grup_at is null
                  and coalesce(p.total, 0) > 0 and coalesce(p.lunas_at, p.dibuat_at) < now() - interval '3 days'
                  and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text))
        union all select 3, 'fu', 'Lead terlambat di-follow up', null, 'tinggi',
               (select count(*) from deal_maker_lead where status_closing is distinct from 'Closing' and status_fu like '🔴%')
        union all select 4, 'du7', 'Masa belajar habis dalam 7 hari, belum tercatat daftar ulang', '#pengajar', 'tinggi',
               (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima'
                  and p.periode_berakhir between hari_ini and hari_ini + 7
                  and not exists (select 1 from pendaftaran r where r.daftar_ulang_dari = p.id and r.dihapus_at is null))
        union all select 5, 'keluar', 'Permintaan keluar peserta', '#permintaan', 'sedang',
               (select count(*) from permintaan_keluar where diputuskan_at is null)
        union all select 6, 'ganti', 'Permintaan ganti pengajar', '#permintaan', 'sedang',
               (select count(*) from permintaan_ganti where diputuskan_at is null)
        union all select 7, 'jadwal', 'Usulan jadwal belum diputuskan', '#permintaan', 'sedang',
               (select count(*) from usulan_jadwal where diputuskan_at is null)
        union all select 8, 'komplain', 'Komplain atau kasus terbuka', '#masalah', 'sedang',
               (select count(*) from case_admin where status = 'terbuka')
        union all select 9, 'tanpa_guru', 'Peserta aktif belum punya pengajar', '#murid', 'sedang',
               (select count(*) from pendaftaran p where p.dihapus_at is null and p.status = 'diterima' and coalesce(p.pengampu_nama, '') = ''
                  and not exists (select 1 from dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text))
        union all select 10, 'isu', 'Masalah sistem yang perlu diperbaiki', '#masalah', 'rendah',
               (select count(*) from isu where status = 'terbuka' and tingkat = 'perlu_diperbaiki')
        union all select 11, 'pelamar', 'Pelamar sudah isi Tahap 2, menunggu keputusan', 'hrd.html', 'rendah',
               (select count(*) from lamaran_kerja where status = 'tahap2' and tahap2_at is not null)
      ) m where m.n > 0)
  ) into hasil;
  return hasil;
end
$function$;

grant execute on function public.owner_beranda() to authenticated;
