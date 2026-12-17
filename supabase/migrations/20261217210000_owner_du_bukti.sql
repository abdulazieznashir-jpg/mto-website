-- Pemasukan daftar ulang (DU) dari bukti transfer yang dikirim admin di grup WhatsApp ("Data Peserta MTO").
-- Isi: satu baris per bukti. kepastian:
--   pasti          = nominal terbaca, status daftar ulang jelas, nama tertulis -> dihitung ke omset
--   perkiraan      = nominal tidak terbaca di foto -> TIDAK dihitung; kolom perkiraan = harga paket sejenis
--   perlu_cek      = nominal ada tetapi ada keraguan (nama/status/cicilan/nominal ganjil) -> TIDAK dihitung
--   sudah_di_leads = sudah tercatat sebagai Peserta Lama di Leads MTO -> TIDAK dihitung dua kali
create table if not exists public.owner_du_bukti (
  id bigint generated always as identity primary key,
  tanggal date not null,
  nama text not null,
  paket text,
  durasi text,
  nominal bigint,
  kepastian text not null check (kepastian in ('pasti','perkiraan','perlu_cek','sudah_di_leads')),
  alasan text,
  perkiraan bigint,
  bukti text,
  dibuat_at timestamptz not null default now()
);
create index if not exists owner_du_bukti_tanggal_idx on public.owner_du_bukti (tanggal);
alter table public.owner_du_bukti enable row level security;

create or replace function public.owner_periode(p_mulai date, p_akhir date, p_b_mulai date, p_b_akhir date)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
#variable_conflict use_variable
declare
  tz constant text := 'Asia/Jakarta';
  hari_ini date := (now() at time zone tz)::date;
  akhir_e date;
  hasil json;
begin
  perform public.admin_ringkasan_lengkap();
  if p_mulai is null or p_akhir is null or p_akhir < p_mulai or p_akhir - p_mulai > 400 then raise exception 'Rentang tanggal belum valid'; end if;
  akhir_e := least(p_akhir, hari_ini);
  with
  dml as (
    select wa_kanon(hp) w, coalesce(nominal, 0) nominal, tanggal_closing tgl,
           case when tipe_customer ilike '%lama%' then 'daftar_ulang' else 'baru' end jenis,
           case when sumber = 'Meta Ads' then 'iklan' when sumber = 'Website' then 'website'
                when sumber ilike 'WhatsApp%' then 'chat' else 'lainnya' end kanal
    from deal_maker_lead where status_closing = 'Closing' and tanggal_closing is not null
  ),
  web as (
    select (p.lunas_at at time zone tz)::date tgl, p.total nominal,
           case when p.daftar_ulang_dari is not null then 'daftar_ulang' else 'baru' end jenis,
           case when p.sumber = 'daftar' then 'website' else 'admin' end kanal
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total, 0) > 0
      and not exists (select 1 from dml d where d.w = wa_kanon(p.wa) and d.w <> ''
          and (p.daftar_ulang_dari is null or (d.jenis = 'daftar_ulang' and abs(d.tgl - (p.lunas_at at time zone tz)::date) <= 14)))
  ),
  du as (
    select tanggal tgl, kepastian, nominal, perkiraan, alasan from owner_du_bukti
  ),
  semua as (
    select tgl, nominal, jenis, kanal from dml
    union all select tgl, nominal, jenis, kanal from web
    union all select tgl, nominal, 'daftar_ulang', 'daftar_ulang' from du where kepastian = 'pasti'
  ),
  harian as (select tgl, sum(nominal) n from semua group by tgl),
  lead_k as (
    select case when sumber = 'Meta Ads' then 'iklan' when sumber = 'Website' then 'website'
                when sumber ilike 'WhatsApp%' then 'chat' else 'lainnya' end kanal, count(*) n
    from deal_maker_lead where tanggal_masuk between p_mulai and akhir_e group by 1
  )
  select json_build_object(
    'rentang', json_build_object('mulai', p_mulai, 'akhir', p_akhir, 'akhir_efektif', akhir_e,
                                 'hari', (akhir_e - p_mulai) + 1, 'hari_total', (p_akhir - p_mulai) + 1, 'berjalan', p_akhir > hari_ini),
    'uang', json_build_object(
      'ini', (select json_build_object('omset', coalesce(sum(nominal), 0), 'closing', count(*),
                'omset_baru', coalesce(sum(nominal) filter (where jenis = 'baru'), 0), 'closing_baru', count(*) filter (where jenis = 'baru'),
                'omset_du', coalesce(sum(nominal) filter (where jenis = 'daftar_ulang'), 0), 'closing_du', count(*) filter (where jenis = 'daftar_ulang'))
              from semua where tgl between p_mulai and akhir_e),
      'banding', (select json_build_object('omset', coalesce(sum(nominal), 0), 'closing', count(*),
                'omset_baru', coalesce(sum(nominal) filter (where jenis = 'baru'), 0), 'closing_baru', count(*) filter (where jenis = 'baru'),
                'omset_du', coalesce(sum(nominal) filter (where jenis = 'daftar_ulang'), 0), 'closing_du', count(*) filter (where jenis = 'daftar_ulang'))
              from semua where tgl between p_b_mulai and p_b_akhir)
    ),
    'du_ragu', json_build_object(
      'ini', (select json_build_object(
                'perkiraan_n', count(*) filter (where kepastian = 'perkiraan'),
                'perkiraan_nominal', coalesce(sum(perkiraan) filter (where kepastian = 'perkiraan'), 0),
                'cek_n', count(*) filter (where kepastian = 'perlu_cek'),
                'cek_nominal', coalesce(sum(nominal) filter (where kepastian = 'perlu_cek'), 0))
              from du where tgl between p_mulai and akhir_e),
      'rinci', (select coalesce(json_agg(x order by x.kepastian, x.n desc), '[]'::json) from (
                select kepastian, alasan, count(*) n, coalesce(sum(coalesce(nominal, perkiraan)), 0) nominal
                from du where kepastian in ('perkiraan', 'perlu_cek') and tgl between p_mulai and akhir_e
                group by 1, 2) x)
    ),
    'corong', json_build_object(
      'lead', (select count(*) from deal_maker_lead where tanggal_masuk between p_mulai and akhir_e),
      'lead_banding', (select count(*) from deal_maker_lead where tanggal_masuk between p_b_mulai and p_b_akhir),
      'closing_baru', (select count(*) from semua where jenis = 'baru' and tgl between p_mulai and akhir_e)
    ),
    'tren', json_build_object(
      'ini', (select coalesce(json_agg(x.c order by x.tgl), '[]'::json) from (
          select g::date tgl, sum(coalesce(h.n, 0)) over (order by g::date) c
          from generate_series(p_mulai, akhir_e, interval '1 day') g left join harian h on h.tgl = g::date) x),
      'banding', (select coalesce(json_agg(x.c order by x.tgl), '[]'::json) from (
          select g::date tgl, sum(coalesce(h.n, 0)) over (order by g::date) c
          from generate_series(p_b_mulai, p_b_akhir, interval '1 day') g left join harian h on h.tgl = g::date) x)
    ),
    'kanal', (select coalesce(json_agg(json_build_object('kanal', k.kanal, 'lead', coalesce(l.n, 0), 'closing', coalesce(c.n, 0), 'omset', coalesce(c.omset, 0)) order by k.urut), '[]'::json)
              from (values ('iklan', 1), ('website', 2), ('chat', 3), ('admin', 4), ('lainnya', 5)) k(kanal, urut)
              left join lead_k l on l.kanal = k.kanal
              left join (select kanal, count(*) n, sum(nominal) omset from semua where jenis = 'baru' and tgl between p_mulai and akhir_e group by 1) c on c.kanal = k.kanal
              where coalesce(l.n, 0) + coalesce(c.n, 0) > 0 or k.kanal in ('iklan', 'website', 'chat')),
    'iklan', json_build_object(
      'kunjungan_lp', (select count(distinct sesi) from lp_lihat where dari_iklan and dibuat >= p_mulai::timestamp at time zone tz and dibuat < (akhir_e + 1)::timestamp at time zone tz),
      'chat_dari_web', (select count(*) from kontak_masuk where dari_iklan and dibuat_at >= p_mulai::timestamp at time zone tz and dibuat_at < (akhir_e + 1)::timestamp at time zone tz),
      'daftar_web', (select count(*) from pendaftaran where dihapus_at is null and sumber = 'daftar' and dibuat_at >= p_mulai::timestamp at time zone tz and dibuat_at < (akhir_e + 1)::timestamp at time zone tz)
    ),
    'deal_maker', (select coalesce(json_agg(x order by x.urutan nulls last, x.nama), '[]'::json) from (
        select pic.nama, pic.urutan, pic.email,
          (select count(*) from deal_maker_lead l where l.pic_email = pic.email and l.tanggal_masuk between p_mulai and akhir_e) lead,
          (select count(*) from deal_maker_lead l where l.pic_email = pic.email and l.status_closing = 'Closing' and l.tanggal_closing between p_mulai and akhir_e and l.tipe_customer not ilike '%lama%') closing,
          (select coalesce(sum(l.nominal), 0) from deal_maker_lead l where l.pic_email = pic.email and l.status_closing = 'Closing' and l.tanggal_closing between p_mulai and akhir_e and l.tipe_customer not ilike '%lama%') omset_baru,
          (select coalesce(sum(l.nominal), 0) from deal_maker_lead l where l.pic_email = pic.email and l.status_closing = 'Closing' and l.tanggal_closing between p_mulai and akhir_e and l.tipe_customer ilike '%lama%') omset_du
        from deal_maker_pic pic where pic.aktif) x),
    'target', (select json_build_object('omset', t.omset, 'closing', t.closing) from owner_target t where t.bulan = date_trunc('month', p_mulai)::date),
    'biaya', json_build_object(
      'guru_sistem', (select coalesce(sum(jumlah), 0) from mukafaah_bayar where status = 'lunas' and dibayar_tgl between p_akhir + 1 and p_akhir + 10),
      'guru_sistem_n', (select count(*) from mukafaah_bayar where status = 'lunas' and dibayar_tgl between p_akhir + 1 and p_akhir + 10),
      'manual', (select coalesce(json_object_agg(b.kategori, b.jumlah), '{}'::json) from owner_biaya b where b.bulan = p_mulai)
    )
  ) into hasil;
  return hasil;
end
$function$;
grant execute on function public.owner_periode(date, date, date, date) to authenticated;
