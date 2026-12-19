-- Budget iklan per siklus (tanggal 10 s.d. 9 bulan berikutnya) untuk Beranda Owner.
-- Aturan: budget iklan siklus ini = 20% dari omset SIKLUS LALU (siklus yang sudah selesai).
-- Contoh: omset siklus lalu Rp 40.000.000 -> budget iklan siklus ini Rp 8.000.000.
-- Omset memakai hitungan yang sama dengan dashboard (owner_periode: closing Deal Maker + daftar ulang + lunas website).
-- Biaya iklan terpakai = owner_biaya kategori 'marketing' pada siklus itu (diisi manual di kartu Biaya dan keuntungan).
-- Tambahan: bila siklus sedang berjalan, 'depan' = perkiraan budget siklus berikutnya (20% dari omset siklus ini sejauh ini; sementara, final setelah siklus selesai).
-- Hanya membaca data; tidak ada tabel atau data yang diubah. Hanya admin yang boleh memanggil (admin_ringkasan_lengkap).
create or replace function public.owner_budget_iklan(p_mulai date default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
#variable_conflict use_variable
declare
  tz constant text := 'Asia/Jakarta';
  persen constant numeric := 20;
  hari_ini date := (now() at time zone tz)::date;
  mulai date;
  akhir date;
  lalu_mulai date;
  lalu_akhir date;
  omset_lalu bigint;
  budget bigint;
  terpakai bigint;
  diubah timestamptz;
  catatan text;
  hari_ke int;
  hari_total int;
  berjalan boolean;
  persen_pakai numeric;
  persen_waktu numeric;
  status text;
  riwayat json;
  omset_ini bigint;
  depan json;
begin
  perform public.admin_ringkasan_lengkap();
  mulai := coalesce(p_mulai,
    case when extract(day from hari_ini) >= 10
         then (date_trunc('month', hari_ini) + interval '9 days')::date
         else (date_trunc('month', hari_ini) - interval '1 month' + interval '9 days')::date end);
  if extract(day from mulai) <> 10 then raise exception 'Siklus harus dimulai tanggal 10'; end if;
  akhir := (mulai + interval '1 month - 1 day')::date;
  lalu_mulai := (mulai - interval '1 month')::date;
  lalu_akhir := mulai - 1;
  hari_total := (akhir - mulai) + 1;
  berjalan := hari_ini between mulai and akhir;
  hari_ke := case when hari_ini < mulai then 0 when hari_ini > akhir then hari_total else (hari_ini - mulai) + 1 end;

  omset_lalu := coalesce(((public.owner_periode(lalu_mulai, lalu_akhir, lalu_mulai, lalu_akhir)->'uang'->'ini')->>'omset')::bigint, 0);
  budget := round(omset_lalu * persen / 100)::bigint;
  select b.jumlah, b.diubah_at, b.catatan into terpakai, diubah, catatan
  from owner_biaya b where b.bulan = mulai and b.kategori = 'marketing';

  persen_pakai := case when budget > 0 and terpakai is not null then round(terpakai::numeric / budget * 100, 1) end;
  persen_waktu := case when hari_ke > 0 then round(hari_ke::numeric / hari_total * 100, 1) else 0 end;
  status := case
    when omset_lalu <= 0 then 'tanpa_dasar'
    when terpakai is null then 'belum_diisi'
    when terpakai > budget then 'melebihi'
    when berjalan and persen_pakai > persen_waktu + 10 then 'cepat'
    else 'aman' end;

  -- Riwayat 4 siklus sebelumnya: omset, biaya iklan, dan persen biaya terhadap omset
  select coalesce(json_agg(x order by x.mulai desc), '[]'::json) into riwayat from (
    select s.m as mulai, (s.m + interval '1 month - 1 day')::date as akhir,
           coalesce(((public.owner_periode(s.m, (s.m + interval '1 month - 1 day')::date, s.m, (s.m + interval '1 month - 1 day')::date)->'uang'->'ini')->>'omset')::bigint, 0) as omset,
           (select b.jumlah from owner_biaya b where b.bulan = s.m and b.kategori = 'marketing') as biaya,
           (select b.diubah_at from owner_biaya b where b.bulan = s.m and b.kategori = 'marketing') as diubah_at
    from (select (mulai - (n || ' month')::interval)::date m from generate_series(1, 4) n) s
  ) x;

  -- Perkiraan budget siklus berikutnya: sementara, memakai omset siklus ini sejauh ini
  if berjalan then
    omset_ini := coalesce(((public.owner_periode(mulai, akhir, mulai, akhir)->'uang'->'ini')->>'omset')::bigint, 0);
    depan := json_build_object('mulai', akhir + 1, 'akhir', (akhir + 1 + interval '1 month - 1 day')::date,
                               'omset_dasar', omset_ini, 'budget', round(omset_ini * persen / 100)::bigint, 'final', false);
  end if;

  return json_build_object(
    'siklus', json_build_object('mulai', mulai, 'akhir', akhir, 'hari_ke', hari_ke, 'hari_total', hari_total, 'berjalan', berjalan),
    'dasar', json_build_object('mulai', lalu_mulai, 'akhir', lalu_akhir, 'omset', omset_lalu, 'selesai', lalu_akhir < hari_ini),
    'persen', persen,
    'budget', budget,
    'terpakai', terpakai,
    'terpakai_diubah_at', diubah,
    'terpakai_catatan', catatan,
    'sisa', case when terpakai is not null then budget - terpakai end,
    'persen_terpakai', persen_pakai,
    'persen_waktu', persen_waktu,
    'sisa_per_hari', case when terpakai is not null and berjalan and budget > terpakai and hari_total - hari_ke > 0
                          then round((budget - terpakai)::numeric / (hari_total - hari_ke))::bigint end,
    'proyeksi', case when terpakai is not null and berjalan and hari_ke > 0
                     then round(terpakai::numeric / hari_ke * hari_total)::bigint end,
    'status', status,
    'riwayat', riwayat,
    'depan', depan
  );
end
$function$;

revoke all on function public.owner_budget_iklan(date) from public, anon;
grant execute on function public.owner_budget_iklan(date) to authenticated, service_role;
