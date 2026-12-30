-- Murid yang sudah bayar (daftar ulang atau paket beberapa bulan) otomatis masuk kelas gurunya, sehingga honor guru ikut terhitung.
-- Kelas dibuat paling cepat 7 hari sebelum periode mulai, memakai guru terakhir murid itu. Honor yang sudah lunas tidak diubah.
do $patch$
declare s text; b text;
begin
  if to_regprocedure('public._murid_periode(text)') is not null then return; end if;
  s := pg_get_functiondef('public.admin_murid_periode(text)'::regprocedure);
  b := replace(s, 'FUNCTION public.admin_murid_periode(', 'FUNCTION public._murid_periode(');
  b := regexp_replace(b, 'if coalesce\(auth\.jwt\(\).*?end if;', '');
  -- kelas buatan mesin ini bukan bukti bayar
  b := replace(b, 'as n) v where v.n > m2.awal_n', 'as n) v where v.n > m2.awal_n and k.sumber is distinct from ''Otomatis: lanjut periode''');
  if b ~ 'auth\.jwt' or position('Otomatis: lanjut periode' in b) = 0 then raise exception 'Pola tidak ditemukan'; end if;
  execute b;
end $patch$;
revoke all on function public._murid_periode(text) from public, anon, authenticated;

create or replace function public.admin_murid_periode(p_periode text)
 returns table(id bigint, nama text, kelas text, durasi integer, periode_awal text, periode_akhir text, awal_n integer, akhir_n integer, guru text, hari smallint[], jam text, menit integer, mulai_paket date, sisa_hari integer, gelombang text, wa text, du_status text, du_tanggal date, du_sumber text, du_durasi integer, id_terbaru bigint)
 language plpgsql security definer set search_path to 'public' as $function$
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar murid per periode';
  end if;
  return query select * from public._murid_periode(p_periode);
end $function$;

-- Murid yang belum boleh dibuatkan kelas otomatis karena datanya masih ditanyakan.
create table if not exists public.kelas_tahan (
  pendaftaran_id bigint primary key references public.pendaftaran(id) on delete cascade,
  alasan text not null,
  dibuat_at timestamptz not null default now()
);
alter table public.kelas_tahan enable row level security;
revoke all on public.kelas_tahan from anon, authenticated;

create or replace function public.kelas_lanjut_otomatis(p_hari date default public.hari_ini_wib()) returns integer
 language plpgsql security definer set search_path to 'public' as $function$
declare tanda constant text := 'Otomatis: lanjut periode'; pr record; r record; g text; g_nama text; n_nama int; em text; gel text; sebab text; n int := 0;
begin
  if not pg_try_advisory_xact_lock(hashtext('kelas_lanjut_otomatis')) then return 0; end if;
  -- Pendaftarannya dihapus: cabut kelas buatan mesin ini, selama belum ada catatan sesi dan honornya belum lunas.
  delete from kelas_murid k where k.sumber = tanda
    and not exists (select 1 from pendaftaran d where lower(d.email) = lower(k.peserta_email) and d.dihapus_at is null and d.status = 'diterima')
    and not exists (select 1 from catatan_sesi c where c.kelas_id = k.id)
    and not exists (select 1 from mukafaah_bayar b where lower(b.pengajar_email) = lower(k.pengajar_email) and b.periode = k.periode and upper(b.gelombang) = upper(k.gelombang) and b.status = 'lunas');
  for pr in select j.periode, array_agg(j.kode) as kode from jadwal_gelombang j
             where substring(j.periode from 2)::int >= 78 and j.mulai <= p_hari + 7 and j.berakhir >= p_hari - 7 group by j.periode order by j.periode
  loop
    for r in select a.* from _murid_periode(pr.periode) a
              where a.gelombang = any(pr.kode) and not exists (select 1 from kelas_tahan t where t.pendaftaran_id = a.id)
    loop
      select lower(d.email) into em from pendaftaran d where d.id = r.id;
      if coalesce(em, '') = '' or exists (select 1 from kelas_murid k where lower(k.peserta_email) = em and k.periode = pr.periode) then continue; end if;
      gel := case r.gelombang when 'gelombang_1' then 'G1' else 'G2' end;
      g := null; g_nama := null; sebab := null;
      select lower(k.pengajar_email) into g from kelas_murid k where lower(k.peserta_email) = em
         and substring(k.periode from 'P(\d+)')::int < substring(pr.periode from 2)::int
       order by substring(k.periode from 'P(\d+)')::int desc, k.id desc limit 1;
      select count(*), min(lower(p.email)) into n_nama, g_nama from pengajar p where lower(btrim(p.nama)) = lower(btrim(r.guru));
      if n_nama <> 1 then g_nama := null; end if;
      if g is not null and g_nama is not null and g <> g_nama then sebab := 'guru di data murid berbeda dengan guru kelas terakhir';
      else
        g := coalesce(g, g_nama);
        if g is null then sebab := 'gurunya belum bisa dipastikan';
        elsif not exists (select 1 from pengajar p where lower(p.email) = g and p.aktif) then sebab := 'gurunya sudah tidak aktif';
        elsif lower(coalesce(r.kelas, '')) not in ('silver', 'gold', 'platinum') then sebab := 'paket kelasnya belum diisi';
        elsif exists (select 1 from mukafaah_bayar b where lower(b.pengajar_email) = g and b.periode = pr.periode and upper(b.gelombang) = gel and b.status = 'lunas')
          then sebab := 'honor gurunya untuk periode ini sudah dibayar'; end if;
      end if;
      if sebab is null then
        insert into kelas_murid (pengajar_email, peserta_email, periode, gelombang, kelas, status, sumber)
        values (g, em, pr.periode, gel, lower(r.kelas), 'aktif', tanda) on conflict do nothing;
        if found then n := n + 1; end if;
      else
        insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima)
        select 'kelas_otomatis', 'Murid belum masuk kelas ' || pr.periode,
               r.nama || ' sudah bayar ' || pr.periode || ', tetapi ' || sebab || '. Honor gurunya belum terhitung.',
               'kelas:' || pr.periode || ':' || r.id || ':' || md5(sebab), 'abdulaziez.nashir@gmail.com'
        where not exists (select 1 from notifikasi_admin x where x.jenis = 'kelas_otomatis' and x.rujukan = 'kelas:' || pr.periode || ':' || r.id || ':' || md5(sebab));
      end if;
    end loop;
  end loop;
  return n;
end $function$;
revoke all on function public.kelas_lanjut_otomatis(date) from public, anon, authenticated;

insert into public.kelas_tahan (pendaftaran_id, alasan)
select d.id, v.alasan from (values (29, 'Tidak ada di sheet P78 gurunya, menunggu jawaban Pembina'), (24, 'Tidak ada di sheet P78 gurunya, menunggu jawaban Pembina'),
  (435, 'Bukti transfer belum ada, menunggu jawaban Pembina')) v(id, alasan) join public.pendaftaran d on d.id = v.id on conflict do nothing;

select cron.schedule('kelas-lanjut-otomatis', '*/5 * * * *', 'select public.kelas_lanjut_otomatis()');
