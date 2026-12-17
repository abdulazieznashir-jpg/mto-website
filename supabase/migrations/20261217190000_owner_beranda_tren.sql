-- Tren omset kumulatif per hari: siklus ini vs siklus lalu (untuk grafik di Beranda Owner).
-- Logika omset sama dengan owner_beranda(): closing Deal Maker + pendaftaran web lunas
-- yang tidak terhitung ganda.
create or replace function public.owner_beranda_tren()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
#variable_conflict use_variable
declare
  tz constant text := 'Asia/Jakarta';
  hari_ini date := (now() at time zone tz)::date;
  mulai date;
  mulai_lalu date;
  hasil json;
begin
  perform public.admin_ringkasan_lengkap();
  mulai := case when extract(day from hari_ini) >= 10
                then (date_trunc('month', hari_ini) + interval '9 days')::date
                else (date_trunc('month', hari_ini) - interval '1 month' + interval '9 days')::date end;
  mulai_lalu := (mulai - interval '1 month')::date;
  with
  dml as (
    select wa_kanon(hp) w, coalesce(nominal, 0) nominal, tanggal_closing tgl,
           case when tipe_customer ilike '%lama%' then 'daftar_ulang' else 'baru' end jenis
    from deal_maker_lead where status_closing = 'Closing' and tanggal_closing is not null
  ),
  web as (
    select (p.lunas_at at time zone tz)::date tgl, p.total nominal
    from pendaftaran p
    where p.dihapus_at is null and p.lunas_at is not null and coalesce(p.total, 0) > 0
      and not exists (select 1 from dml d where d.w = wa_kanon(p.wa) and d.w <> ''
          and (p.daftar_ulang_dari is null or (d.jenis = 'daftar_ulang' and abs(d.tgl - (p.lunas_at at time zone tz)::date) <= 14)))
  ),
  harian as (
    select tgl, sum(nominal) n from (select tgl, nominal from dml union all select tgl, nominal from web) s group by tgl
  )
  select json_build_object(
    'ini', (select coalesce(json_agg(x.c order by x.tgl), '[]'::json) from (
        select g::date tgl, sum(coalesce(h.n, 0)) over (order by g::date) c
        from generate_series(mulai, hari_ini, interval '1 day') g left join harian h on h.tgl = g::date) x),
    'lalu', (select coalesce(json_agg(x.c order by x.tgl), '[]'::json) from (
        select g::date tgl, sum(coalesce(h.n, 0)) over (order by g::date) c
        from generate_series(mulai_lalu, mulai - 1, interval '1 day') g left join harian h on h.tgl = g::date) x)
  ) into hasil;
  return hasil;
end
$function$;
grant execute on function public.owner_beranda_tren() to authenticated;
