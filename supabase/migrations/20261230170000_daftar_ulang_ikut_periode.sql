-- Halaqoh: murid yang daftar ulang otomatis tampil di setiap periode yang sudah dibayar.
-- Sebelumnya daftar per periode hanya membaca durasi formulir pertama; bukti transfer, kelas guru, dan catatan manual hanya jadi label.
-- Bukti dipasangkan ke periode yang tanggal mulainya paling dekat dengan tanggal transfer, supaya tidak terhitung dua kali
-- dan pembayaran yang terlambat untuk periode berjalan tidak dianggap daftar ulang periode berikutnya.
-- sisa_hari + du_durasi * 30 (dihitung halaman admin) = sisa hari sebenarnya sampai periode terakhir yang dibayar.
create or replace function public.admin_murid_periode(p_periode text)
 returns table(id bigint, nama text, kelas text, durasi integer, periode_awal text, periode_akhir text, awal_n integer, akhir_n integer, guru text, hari smallint[], jam text, menit integer, mulai_paket date, sisa_hari integer, gelombang text, wa text, du_status text, du_tanggal date, du_sumber text, du_durasi integer, id_terbaru bigint)
 language plpgsql security definer set search_path to 'public'
as $function$
declare x int;
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar murid per periode';
  end if;
  x := substring(p_periode from 'P(\d+)')::int;
  if x is null then return; end if;
  return query
  with per as (
    select substring(j.periode from 'P(\d+)')::int as n, min(j.mulai) as mulai, max(j.berakhir) as berakhir
    from public.jadwal_gelombang j group by j.periode
  ),
  dasar as (
    select distinct on (j.kode) j.kode, substring(j.periode from 'P(\d+)')::int as n, j.mulai
    from public.jadwal_gelombang j order by j.kode, j.mulai
  ),
  mulai_per as ( -- tanggal mulai tiap periode per gelombang, termasuk periode lama yang tidak ada di jadwal
    select s.kode, g.n, (s.mulai + ((g.n - s.n) || ' months')::interval)::date as mulai
    from dasar s cross join generate_series(60, 140) g(n)
  ),
  m0 as (
    select d.id, d.nama, lower(d.kelas) as kelas, d.durasi, d.email, d.wa, d.pengampu_nama, d.periode_label, d.gelombang, d.daftar_ulang_dari,
           coalesce(d.tanggal_halaqah::timestamptz, d.masuk_grup_at, d.lunas_at)::date as mulai_paket
    from public.pendaftaran d
    where d.status = 'diterima' and d.dihapus_at is null and (d.tanggal_halaqah is not null or d.masuk_grup_at is not null)
  ),
  m1 as (
    select m0.*,
           coalesce(nullif(substring(m0.periode_label from 'P(\d+)'), '')::int,
                    (select min(p.n) from per p where p.berakhir >= m0.mulai_paket)) as awal_n,
           (select array_agg(distinct t.hari) from public.penugasan t where lower(t.peserta_email) = lower(m0.email)) as hari,
           (select to_char(min(t.jam), 'HH24:MI') from public.penugasan t where lower(t.peserta_email) = lower(m0.email)) as jam,
           (select max(t.menit) from public.penugasan t where lower(t.peserta_email) = lower(m0.email)) as menit,
           (select g.nama from public.penugasan t join public.pengajar g on lower(g.email) = lower(t.pengajar_email)
             where lower(t.peserta_email) = lower(m0.email) limit 1) as guru_penugasan
    from m0
  ),
  m2 as (
    select m1.*, m1.awal_n + coalesce(m1.durasi, 1) - 1 as akhir_n,
           coalesce(nullif(trim(m1.pengampu_nama), ''), m1.guru_penugasan,
             (select g.nama from public.kelas_murid k join public.pengajar g on lower(g.email) = lower(k.pengajar_email)
               where lower(k.peserta_email) = lower(m1.email) order by k.periode desc limit 1)) as guru_nama
    from m1
  ),
  bukti as (
    select m2.id, b.tanggal, t.n as dari, t.n + coalesce(nullif(regexp_replace(coalesce(b.durasi, ''), '\D', '', 'g'), '')::int, 1) - 1 as sampai
    from m2
    join public.owner_du_cocok c on lower(c.peserta_email) = lower(m2.email)
    join public.owner_du_bukti b on b.id = c.bukti_id and b.kepastian in ('pasti', 'perkiraan')
    cross join lateral (select mp.n from mulai_per mp where mp.kode = coalesce(m2.gelombang, 'gelombang_1')
                         order by abs(mp.mulai - b.tanggal), mp.n desc limit 1) t
    where t.n > m2.awal_n
  ),
  rantai as (
    with recursive c as (
      select m2.id as induk, u.id, u.durasi, u.periode_label from m2 join public.pendaftaran u on u.daftar_ulang_dari = m2.id and u.dihapus_at is null and u.status = 'diterima'
      union
      select c.induk, u.id, u.durasi, u.periode_label from public.pendaftaran u join c on u.daftar_ulang_dari = c.id where u.dihapus_at is null and u.status = 'diterima'
    ) select * from c
  ),
  lanjutan as ( -- semua rentang periode tambahan yang sudah dibayar atau sudah punya kelas
    select k.id, k.dari, k.sampai from bukti k
    union all
    select m2.id, v.n, v.n from m2 join public.kelas_murid k on lower(k.peserta_email) = lower(m2.email)
      cross join lateral (select substring(k.periode from 'P(\d+)')::int as n) v where v.n > m2.awal_n
    union all
    select m2.id, m2.akhir_n + 1, m2.akhir_n + 1 from m2 join public.halaqoh_du_manual dm on dm.pendaftaran_id = m2.id
    union all
    select r.induk, v.n, v.n + coalesce(r.durasi, 1) - 1 from rantai r cross join lateral (select substring(r.periode_label from 'P(\d+)')::int as n) v where v.n is not null
    union all
    select m2.id, o.awal_n, o.akhir_n from m2 join m2 o on o.id <> m2.id and lower(o.email) = lower(m2.email) and o.awal_n > m2.akhir_n
  ),
  m3 as (
    select m2.*, greatest(m2.akhir_n, coalesce((select max(l.sampai) from lanjutan l where l.id = m2.id), 0)) as bayar_n,
           (m2.awal_n <= x and m2.akhir_n >= x) as asli
    from m2
  ),
  m4 as ( -- satu orang satu baris: formulir yang memang mencakup periode ini didahulukan, lalu formulir terbaru
    select m3.*, row_number() over (partition by coalesce(lower(m3.email), 'id' || m3.id) order by m3.asli desc, m3.awal_n desc, m3.id desc) as urut
    from m3
    where m3.guru_nama is not null
      and (m3.asli or exists (select 1 from lanjutan l where l.id = m3.id and x between l.dari and l.sampai))
  )
  select m4.id, m4.nama, m4.kelas, m4.durasi, 'P' || m4.awal_n, 'P' || m4.akhir_n, m4.awal_n, m4.akhir_n,
         m4.guru_nama, m4.hari, m4.jam, m4.menit, m4.mulai_paket,
         case when m4.bayar_n > m4.akhir_n
           then coalesce((select max(j.berakhir) from public.jadwal_gelombang j where j.periode = 'P' || m4.bayar_n and j.kode = coalesce(ka.kode, m4.gelombang)),
                         (m4.mulai_paket + ((m4.bayar_n - m4.awal_n + 1) || ' months')::interval)::date) - current_date - (m4.bayar_n - m4.akhir_n) * 30
           else ((m4.mulai_paket + (m4.durasi || ' months')::interval)::date - current_date)::int end,
         case when m4.asli then m4.gelombang else coalesce(kx.kode, m4.gelombang) end, m4.wa,
         case
           when ch.lid is not null and exists (select 1 from public.pendaftaran u where u.daftar_ulang_dari = ch.lid and u.dihapus_at is null and u.status = 'menunggu_bayar') then 'menunggu'
           when m4.bayar_n > m4.akhir_n or bk.tgl is not null or m4.daftar_ulang_dari is not null then 'sudah'
           when exists (select 1 from public.pendaftaran u where u.daftar_ulang_dari = m4.id and u.dihapus_at is null and u.status = 'menunggu_bayar') then 'menunggu'
           else null
         end,
         bk.tgl,
         case when bk.tgl is not null then 'bukti transfer admin'
              when ch.lid is not null or m4.daftar_ulang_dari is not null then 'website'
              when dm.sumber is not null then dm.sumber
              when m4.bayar_n > m4.akhir_n then 'terdaftar di periode berikutnya' end,
         m4.bayar_n - m4.akhir_n, ch.lid
  from m4
  left join lateral (select max(r.id) as lid from rantai r where r.induk = m4.id) ch on true
  left join lateral (select max(k.tanggal) as tgl from bukti k where k.id = m4.id) bk on true
  left join lateral (select case upper(k.gelombang) when 'G1' then 'gelombang_1' when 'G2' then 'gelombang_2' end as kode from public.kelas_murid k
                      where lower(k.peserta_email) = lower(m4.email) and k.periode = 'P' || x limit 1) kx on true
  left join lateral (select case upper(k.gelombang) when 'G1' then 'gelombang_1' when 'G2' then 'gelombang_2' end as kode from public.kelas_murid k
                      where lower(k.peserta_email) = lower(m4.email) and k.periode = 'P' || m4.bayar_n limit 1) ka on true
  left join public.halaqoh_du_manual dm on dm.pendaftaran_id = m4.id
  where m4.urut = 1
  order by m4.guru_nama, m4.nama;
end;
$function$;
