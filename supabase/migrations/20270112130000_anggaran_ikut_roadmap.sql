-- Keputusan pemilik 2 Jan 2027: anggaran iklan di Beranda mengikuti roadmap (halaman Target), dan target konten Medsos 26 per bulan (sama dengan KPI).
create or replace function public.owner_budget_iklan(p_mulai date default null) returns json
language plpgsql security definer set search_path to 'public' as $function$
#variable_conflict use_variable
declare
  tz constant text := 'Asia/Jakarta';
  hari_ini date := (now() at time zone tz)::date;
  persen numeric := 20;
  mulai date; akhir date; lalu_mulai date; lalu_akhir date;
  omset_lalu bigint; budget bigint; terpakai bigint; diubah timestamptz; catatan text;
  hari_ke int; hari_total int; berjalan boolean; persen_pakai numeric; persen_waktu numeric; status text;
  riwayat json; peta jsonb; peta_depan jsonb; berikut json;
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

  omset_lalu := coalesce(public._omset_total(lalu_mulai, lalu_akhir), 0);
  -- Anggaran = biaya iklan maksimal di roadmap. Siklus lama yang belum punya target tetap memakai 20% omzet siklus sebelumnya.
  peta := public._target_siklus(mulai);
  budget := (peta ->> 'biaya_iklan')::bigint;
  if budget is null then
    peta := null; budget := round(omset_lalu * persen / 100)::bigint;
  else
    persen := round(budget * 100.0 / nullif(omset_lalu, 0), 1);
  end if;
  select b.jumlah, b.diubah_at, b.catatan into terpakai, diubah, catatan
  from owner_biaya b where b.bulan = mulai and b.kategori = 'marketing';

  persen_pakai := case when budget > 0 and terpakai is not null then round(terpakai::numeric / budget * 100, 1) end;
  persen_waktu := case when hari_ke > 0 then round(hari_ke::numeric / hari_total * 100, 1) else 0 end;
  status := case
    when coalesce(budget, 0) <= 0 then 'tanpa_dasar'
    when terpakai is null then 'belum_diisi'
    when terpakai > budget then 'melebihi'
    when berjalan and persen_pakai > persen_waktu + 10 then 'cepat'
    else 'aman' end;

  -- Riwayat 4 siklus sebelumnya: omset, biaya iklan, dan persen biaya terhadap omset
  select coalesce(json_agg(x order by x.mulai desc), '[]'::json) into riwayat from (
    select s.m as mulai, (s.m + interval '1 month - 1 day')::date as akhir,
           coalesce(public._omset_total(s.m, (s.m + interval '1 month - 1 day')::date), 0) as omset,
           (select b.jumlah from owner_biaya b where b.bulan = s.m and b.kategori = 'marketing') as biaya,
           (select b.diubah_at from owner_biaya b where b.bulan = s.m and b.kategori = 'marketing') as diubah_at
    from (select (mulai - (n || ' month')::interval)::date m from generate_series(1, 4) n) s
  ) x;

  if berjalan then
    peta_depan := public._target_siklus(akhir + 1);
    if peta_depan ->> 'biaya_iklan' is not null then berikut := json_build_object('mulai', akhir + 1, 'budget', (peta_depan ->> 'biaya_iklan')::bigint); end if;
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
    'roadmap', case when peta is not null then json_build_object('omzet', peta -> 'omzet', 'leads_iklan', peta -> 'leads_iklan', 'cpl', peta -> 'cpl') end,
    'berikut', berikut
  );
end
$function$;
revoke all on function public.owner_budget_iklan(date) from public, anon;
grant execute on function public.owner_budget_iklan(date) to authenticated;

update public.tugas_master set nama = replace(nama, '30 konten', '26 konten'), keterangan = replace(keterangan, '30 konten', '26 konten'), bukti = replace(bukti, '30 konten', '26 konten') where id = 104;
