-- Status baru (PB) / lanjut (PL) dinilai menurut periode yang dihitung, bukan menurut pendaftaran paling akhir.
-- Dulu: daftar ulang P78 membuat murid baru P77 terbaca "lanjut" di P77.
-- Lanjut bila: pernah ada di kelas periode sebelumnya, punya pendaftaran yang mulai sebelum periode itu
-- (termasuk paket beberapa bulan), atau pendaftaran periode itu sendiri bertanda daftar ulang.
create or replace function public._tipe_peserta(p_email text, p_periode text) returns text
language sql stable security definer set search_path to 'public' as $$
  select case when exists (select 1 from kelas_murid k where lower(k.peserta_email) = lower(p_email)
                             and substring(k.periode from 2)::int < substring(p_periode from 2)::int)
                or exists (select 1 from pendaftaran d
                             cross join lateral (select substring(d.periode_label from '^P(\d+)')::int n) m
                             where lower(d.email) = lower(p_email) and d.dihapus_at is null
                               and (m.n < substring(p_periode from 2)::int
                                    or (coalesce(m.n, substring(p_periode from 2)::int) = substring(p_periode from 2)::int
                                        and lower(coalesce(d.tipe_pendaftar, '')) in ('pu', 'repeat', 'ulang'))))
              then 'PL' else 'PB' end
$$;
revoke all on function public._tipe_peserta(text, text) from public, anon, authenticated;

-- Kunci status yang sudah dipakai di P76 dan P77 (sudah berjalan/dibayar) supaya angkanya tidak bergeser.
update kelas_murid k set tipe_fee = x.lama
from (select k2.id,
        case when exists (select 1 from kelas_murid a where lower(a.peserta_email) = lower(k2.peserta_email)
                            and substring(a.periode from 2)::int < substring(k2.periode from 2)::int)
               or coalesce((select lower(coalesce(d.tipe_pendaftar, '')) from pendaftaran d where lower(d.email) = lower(k2.peserta_email)
                              and d.dihapus_at is null order by d.dibuat_at desc limit 1), '') in ('pu', 'repeat', 'ulang')
             then 'PL' else 'PB' end lama
      from kelas_murid k2) x
where x.id = k.id and k.tipe_fee is null and k.periode in ('P76', 'P77') and x.lama <> public._tipe_peserta(k.peserta_email, k.periode);

-- Pakai aturan yang sama di hitungan gaji dan di halaman guru.
do $$
declare f text; lama text; baru text;
begin
  foreach f in array array['_mukafaah_periode(text,text,text)', '_fee_kelas(bigint)'] loop
    lama := pg_get_functiondef(('public.' || f)::regprocedure);
    baru := regexp_replace(lama, 'case when exists \(select 1 from kelas_murid k2 .*?then ''PL'' else ''PB'' end\)',
              'public._tipe_peserta(k.peserta_email, k.periode))');
    if baru = lama then
      if position('_tipe_peserta' in lama) > 0 then continue; end if;
      raise exception 'Aturan lama tidak ditemukan di %', f;
    end if;
    execute baru;
  end loop;
end $$;
