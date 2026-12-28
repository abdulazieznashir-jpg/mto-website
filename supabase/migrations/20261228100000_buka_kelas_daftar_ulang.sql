-- BELUM DIPASANG di database. Jangan anggap sudah berjalan.
-- Daftar ulang yang sudah diterima membuat kelas periode berjalan dengan pengajar yang sama.
-- Sebelumnya kelas baru tidak pernah dibuat, sehingga halaman guru masih menampilkan periode lama.
-- Tidak diisi otomatis bila: pengajar di pendaftaran berbeda, sudah punya kelas periode ini, jeda, keluar, atau periodenya belum mulai.
create or replace function public._buka_kelas_du(p_guru text default null)
returns int language plpgsql security definer set search_path to 'public' as $f$
declare jml int; sek int := substring(public._periode_sekarang() from 2)::int;
begin
  if sek is null then return 0; end if;
  insert into kelas_murid (pengajar_email, peserta_email, periode, gelombang, program, kelas, status, wa, domisili, jadwal_fee, sumber)
  select t.pengajar_email, t.peserta_email, 'P' || sek, t.gelombang, coalesce(d.program, t.program), coalesce(lower(ps.paket), t.kelas), 'aktif', t.wa, t.domisili, t.jadwal_fee, 'daftar_ulang_otomatis'
    from (select distinct on (lower(peserta_email), lower(pengajar_email)) * from kelas_murid
           order by lower(peserta_email), lower(pengajar_email), substring(periode from 2)::int desc, id desc) t
    join pengajar g on lower(g.email) = lower(t.pengajar_email) and g.aktif
    join peserta ps on lower(ps.email) = lower(t.peserta_email) and coalesce(ps.status, '') <> 'keluar'
    join lateral (select * from pendaftaran z where lower(z.email) = lower(t.peserta_email) and z.status = 'diterima' and z.dihapus_at is null order by z.id desc limit 1) d on true
    join lateral public._periode_tanggal('P' || sek, t.gelombang) pt on true
   where (p_guru is null or lower(t.pengajar_email) = lower(p_guru))
     and substring(t.periode from 2)::int = sek - 1
     and public._du_sampai(t.peserta_email) >= sek
     and pt.mulai <= current_date
     and d.jeda_sejak is null
     and (d.pengampu_nama is null or lower(btrim(d.pengampu_nama)) = lower(btrim(g.nama)))
     and not exists (select 1 from kelas_murid x where lower(x.peserta_email) = lower(t.peserta_email) and x.periode = 'P' || sek)
  on conflict (pengajar_email, peserta_email, periode) do nothing;
  get diagnostics jml = row_count;
  return jml;
end $f$;
revoke all on function public._buka_kelas_du(text) from public, anon, authenticated;

-- Saat guru membuka halamannya, kelas yang tertinggal langsung dibuat.
do $mig$
declare def text := pg_get_functiondef('public.guru_kelas_saya(text)'::regprocedure);
  lama text := 'perform public._guru_sinkron(e, nm);';
begin
  if position('_buka_kelas_du' in def) > 0 then return; end if;
  if position(lama in def) = 0 then raise exception 'guru_kelas_saya tidak seperti yang diharapkan'; end if;
  execute replace(def, lama, lama || ' perform public._buka_kelas_du(e);');
end
$mig$;

-- Berkala juga, supaya mukafaah dan rekap tidak menunggu guru membuka halaman.
select cron.schedule('buka-kelas-daftar-ulang', '17 * * * *', 'select public._buka_kelas_du(null)');
