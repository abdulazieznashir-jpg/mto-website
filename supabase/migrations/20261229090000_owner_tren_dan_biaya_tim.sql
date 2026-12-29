-- 1) Biaya tim di Beranda Owner diambil dari gaji & bonus yang dicatat Finance.
--    Gaji bulan YYYY-MM masuk siklus yang mulai tanggal 10 bulan itu. Angka manual Owner tetap menang.
do $$
declare d text := pg_get_functiondef('public.owner_periode'::regproc);
begin
  if position('''tim_sistem''' in d) > 0 then return; end if;
  if position('''manual'', (select' in d) = 0 then raise exception 'Pola tidak ditemukan'; end if;
  execute replace(d, '''manual'', (select',
    '''tim_sistem'', case when extract(day from p_mulai) = 10 and p_akhir = (p_mulai + interval ''1 month'')::date - 1 then
          (select coalesce(sum(jumlah), 0) from gaji_staf_bayar where bulan = to_char(p_mulai, ''YYYY-MM''))
          + (select coalesce(sum(jumlah), 0) from bonus_staf_bayar where mulai = p_mulai) else 0 end,
      ''tim_gaji_n'', (select count(*) from gaji_staf_bayar where bulan = to_char(p_mulai, ''YYYY-MM'')),
      ''tim_staf_n'', (select count(*) from staf where aktif),
      ''tim_bonus'', (select coalesce(sum(jumlah), 0) from bonus_staf_bayar where mulai = p_mulai),
      ''tim_kas'', (select coalesce(sum(jumlah), 0) from gaji_staf_bayar where status = ''lunas'' and dibayar_tgl between p_mulai and p_akhir)
          + (select coalesce(sum(jumlah), 0) from bonus_staf_bayar where dibayar_tgl between p_mulai and p_akhir),
      ''manual'', (select');
end $$;

-- 2) Tren per siklus (10 s.d. 9). Memakai owner_periode yang sama dengan Beranda agar angkanya tidak beda.
create or replace function public.owner_tren_siklus()
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  m date := date '2026-08-10';
  akhir date;
  x json;
  siklus jsonb := '[]'::jsonb;
begin
  perform public.admin_ringkasan_lengkap();
  while m <= hari_ini loop
    akhir := (m + interval '1 month')::date - 1;
    x := public.owner_periode(m, akhir, m, akhir);
    if (x->'uang'->'ini'->>'omset')::bigint > 0 or (x->'corong'->>'lead')::int > 0 then
      siklus := siklus || jsonb_build_object('mulai', m, 'akhir', akhir, 'berjalan', akhir >= hari_ini,
        'uang', x->'uang'->'ini', 'lead', x->'corong'->'lead', 'biaya', x->'biaya');
    end if;
    m := (m + interval '1 month')::date;
  end loop;
  return json_build_object('siklus', siklus,
    'paket', (select coalesce(json_agg(p order by p.periode), '[]'::json) from (
        select periode,
               count(distinct peserta_email) filter (where kelas = 'silver') silver,
               count(distinct peserta_email) filter (where kelas = 'gold') gold,
               count(distinct peserta_email) filter (where kelas = 'platinum') platinum
        from kelas_murid where periode is not null group by periode) p));
end
$function$;
revoke all on function public.owner_tren_siklus() from public, anon;
grant execute on function public.owner_tren_siklus() to authenticated;
