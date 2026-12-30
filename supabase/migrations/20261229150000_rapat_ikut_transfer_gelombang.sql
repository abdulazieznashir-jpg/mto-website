-- Bonus rapat dibayar bersama transfer gelombang guru itu (keputusan Pembina, 28 Des 2026):
-- guru yang mengajar gelombang 1 menunggu transfer gelombang 1; yang hanya gelombang 2 ikut transfer gelombang 2.
-- Hanya menambah 'gel_bayar' dan 'cair' per peserta (tanggal cair pertama sesudah tanggal rapat). Tidak mengubah data.
create or replace function public.keu_rapat_daftar()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'tanggal', r.tanggal, 'gelombang', r.gelombang, 'kelompok', r.kelompok, 'status', r.status, 'tarif', r.tarif,
      'hadir', (select coalesce(jsonb_agg(jsonb_build_object('email', lower(h.email), 'nama', g.nama, 'dibayar_tgl', h.dibayar_tgl, 'gel_bayar', j.gel, 'cair', j.cair) order by g.nama), '[]')
                from rapat_hadir h join pengajar g on g.email = h.email
                left join lateral (
                  select x.gel, t.berakhir + 1 as cair
                  from (select distinct k.periode, upper(coalesce(k.gelombang, 'G1')) gel from kelas_murid k where lower(k.pengajar_email) = lower(h.email)) x
                  cross join lateral public._periode_tanggal(x.periode, x.gel) t
                  where t.berakhir + 1 >= r.tanggal
                  order by x.gel, t.berakhir  -- G1 lebih dulu, lalu tanggal terdekat
                  limit 1) j on true
                where h.rapat_id = r.id)) order by r.tanggal desc, r.id desc), '[]') from rapat r);
end $$;
