-- Status daftar ulang di Halaqoh memakai bukti transfer admin dan keikutsertaan di periode berikutnya (bukan hanya pendaftaran website).
-- owner_du_cocok: pasangan bukti transfer (owner_du_bukti) dengan murid (peserta), hasil cocokan nama.
create or replace function public._tok_nama(t text) returns text[] language sql immutable set search_path = public as $$
  select coalesce(array_agg(distinct w order by w), '{}') from unnest(regexp_split_to_array(lower(regexp_replace(coalesce(t,''),'[^a-zA-Z ]',' ','g')),'\s+')) w
  where length(w) > 1 and w not in ('bu','ibu','ustadz','ustadzah','dan','ananda','bapak','pak','al','bin','binti') $$;

create table if not exists public.owner_du_cocok (
  bukti_id bigint not null references public.owner_du_bukti(id) on delete cascade,
  peserta_email text not null,
  skor smallint not null,
  primary key (bukti_id, peserta_email)
);
alter table public.owner_du_cocok enable row level security;

insert into public.owner_du_cocok(bukti_id, peserta_email, skor)
select bid, email, sk from (
  select x.*, case when bt = pt then 3
         when array_length(bt,1) >= 2 and (bt <@ pt or pt <@ bt) then 2
         when array_length(bt,1) = 1 and (bt[1] = pt[1] or bt <@ pt) then 1 end sk
  from (select b.id bid, p.email, public._tok_nama(b.nama) bt, public._tok_nama(p.nama) pt
          from public.owner_du_bukti b join public.peserta p on public._tok_nama(b.nama) && public._tok_nama(p.nama)
         where b.nama !~ '[&,]' and b.nama !~* ' dan ') x) y
where sk is not null
  and sk = (select max(case when public._tok_nama(b2.nama) = public._tok_nama(p2.nama) then 3
         when array_length(public._tok_nama(b2.nama),1) >= 2 and (public._tok_nama(b2.nama) <@ public._tok_nama(p2.nama) or public._tok_nama(p2.nama) <@ public._tok_nama(b2.nama)) then 2
         when array_length(public._tok_nama(b2.nama),1) = 1 and ((public._tok_nama(b2.nama))[1] = (public._tok_nama(p2.nama))[1] or public._tok_nama(b2.nama) <@ public._tok_nama(p2.nama)) then 1 end)
       from public.owner_du_bukti b2 join public.peserta p2 on public._tok_nama(b2.nama) && public._tok_nama(p2.nama) where b2.id = y.bid)
on conflict do nothing;
-- buang kecocokan yang ambigu (lebih dari satu murid dengan skor tertinggi sama)
delete from public.owner_du_cocok c where (select count(*) from public.owner_du_cocok c2 where c2.bukti_id = c.bukti_id) > 1;

drop function if exists public.admin_murid_periode(text);
create or replace function public.admin_murid_periode(p_periode text)
returns table(id bigint, nama text, kelas text, durasi integer, periode_awal text, periode_akhir text, awal_n integer, akhir_n integer,
  guru text, hari smallint[], jam text, menit integer, mulai_paket date, sisa_hari integer, gelombang text, wa text, du_status text, du_tanggal date, du_sumber text)
language plpgsql security definer set search_path = public as $$
declare x int;
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar murid per periode';
  end if;
  x := substring(p_periode from 'P(\d+)')::int;
  if x is null then return; end if;
  return query
  with per as (
    select substring(j.periode from 'P(\d+)')::int as n, j.periode, min(j.mulai) as mulai, max(j.berakhir) as berakhir
    from public.jadwal_gelombang j group by j.periode
  ),
  m0 as (
    select d.id, d.nama, lower(d.kelas) as kelas, d.durasi, d.email, d.wa, d.pengampu_nama, d.periode_label, d.gelombang,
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
           coalesce(nullif(trim(m1.pengampu_nama), ''), m1.guru_penugasan) as guru_nama
    from m1
  )
  select m2.id, m2.nama, m2.kelas, m2.durasi, 'P' || m2.awal_n, 'P' || m2.akhir_n, m2.awal_n, m2.akhir_n,
         m2.guru_nama, m2.hari, m2.jam, m2.menit, m2.mulai_paket,
         ((m2.mulai_paket + (m2.durasi || ' months')::interval)::date - current_date)::int, m2.gelombang, m2.wa,
         case
           when exists (select 1 from public.pendaftaran u where u.daftar_ulang_dari = m2.id and u.dihapus_at is null and u.status = 'diterima')
             or exists (select 1 from m2 o where o.id <> m2.id and m2.email is not null and lower(o.email) = lower(m2.email) and o.awal_n > m2.akhir_n)
             or bk.tgl is not null or km.n is not null
             then 'sudah'
           when exists (select 1 from public.pendaftaran u where u.daftar_ulang_dari = m2.id and u.dihapus_at is null and u.status = 'menunggu_bayar')
             then 'menunggu'
           else null
         end,
         bk.tgl,
         case when bk.tgl is not null then 'bukti transfer admin' when km.n is not null then 'terdaftar di periode berikutnya'
              when exists (select 1 from public.pendaftaran u where u.daftar_ulang_dari = m2.id and u.dihapus_at is null and u.status = 'diterima') then 'website' end
  from m2
  left join lateral (select max(b.tanggal) as tgl from public.owner_du_bukti b join public.owner_du_cocok c on c.bukti_id = b.id
                      where lower(c.peserta_email) = lower(m2.email) and b.kepastian in ('pasti', 'perkiraan') and b.tanggal > m2.mulai_paket + 3) bk on true
  left join lateral (select count(*) as n from public.kelas_murid k where lower(k.peserta_email) = lower(m2.email)
                      and substring(k.periode from 'P(\d+)')::int > m2.akhir_n having count(*) > 0) km on true
  where m2.awal_n <= x and m2.akhir_n >= x and m2.guru_nama is not null
  order by m2.guru_nama, m2.nama;
end;
$$;
grant execute on function public.admin_murid_periode(text) to authenticated;
