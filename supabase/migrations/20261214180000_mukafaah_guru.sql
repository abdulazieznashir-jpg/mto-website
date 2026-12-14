-- Mukafaah (gaji) guru: skema fee lama/baru, tarif, hitungan per periode, pembayaran.
-- Sumber aturan: file Payroll MTO v2 (sheet Ketentuan dan Rate_Card). Fee dihitung per peserta per periode.
alter table public.pengajar add column if not exists skema_fee text check (skema_fee in ('lama', 'baru'));
alter table public.kelas_murid add column if not exists tipe_fee text check (tipe_fee in ('PB', 'PL'));

-- Skema baru (data sheet Payroll MTO v2): pengajar yang bergabung setelah SOP Pengajar Baru. Selain itu skema lama.
update public.pengajar set skema_fee = case
  when nama in ('Nida''an Hafiyya', 'Sidik Amirulloh', 'M. Nur Alamsyah', 'Ustadz Raffly Surya Prasetyo', 'Ustadz Azan Putra Siagian', 'Ustadzah Salma ''Ainur Rohida') then 'baru'
  else 'lama' end
where skema_fee is null;

create table if not exists public.tarif_mukafaah (
  skema text not null check (skema in ('lama', 'baru')),
  kelas text not null check (kelas in ('silver', 'gold', 'platinum')),
  jadwal text not null check (jadwal in ('weekday', 'weekend')),
  tipe text not null check (tipe in ('PB', 'PL')),
  tarif int not null,
  primary key (skema, kelas, jadwal, tipe)
);
alter table public.tarif_mukafaah enable row level security;
drop policy if exists tarif_baca on public.tarif_mukafaah;
create policy tarif_baca on public.tarif_mukafaah for select to authenticated using (true);

insert into public.tarif_mukafaah (skema, kelas, jadwal, tipe, tarif)
select s.skema, v.kelas, v.jadwal, v.tipe, case s.skema when 'lama' then v.lama else v.baru end
from (values ('lama'), ('baru')) s(skema),
     (values
       ('silver',   'weekday', 'PB',  30000,  30000), ('silver',   'weekday', 'PL',  70000,  70000),
       ('silver',   'weekend', 'PB',  30000,  30000), ('silver',   'weekend', 'PL',  70000,  70000),
       ('gold',     'weekday', 'PB',  50000,  50000), ('gold',     'weekday', 'PL', 120000, 120000),
       ('gold',     'weekend', 'PB',  50000,  50000), ('gold',     'weekend', 'PL',  90000,  90000),
       ('platinum', 'weekday', 'PB', 150000,  75000), ('platinum', 'weekday', 'PL', 200000, 175000),
       ('platinum', 'weekend', 'PB',  75000,  75000), ('platinum', 'weekend', 'PL', 100000, 100000)
     ) v(kelas, jadwal, tipe, lama, baru)
on conflict do nothing;

create table if not exists public.mukafaah_bayar (
  pengajar_email text not null,
  periode text not null,
  gelombang text not null default 'G1',
  jumlah int,
  status text not null default 'dijadwalkan' check (status in ('dijadwalkan', 'lunas')),
  dibayar_tgl date,
  catatan text,
  diubah_at timestamptz not null default now(),
  primary key (pengajar_email, periode, gelombang)
);
alter table public.mukafaah_bayar enable row level security;

-- Tanggal periode: G1 mulai tgl 12 s.d. tgl 10 bulan berikutnya, G2 tgl 27 s.d. tgl 25. P78 G1 = 12 Des 2026.
create or replace function public._periode_tanggal(p_periode text, p_gel text)
returns table (mulai date, berakhir date) language sql immutable as $$
  select m, (m + interval '1 month' - interval '2 days')::date
  from (select (case when upper(coalesce(p_gel, 'G1')) in ('G2', 'GELOMBANG_2') then date '2026-12-27' else date '2026-12-12' end
                - ((78 - substring(p_periode from 2)::int) || ' months')::interval)::date m) x;
$$;

create or replace function public._mukafaah_periode(p_email text, p_periode text, p_gel text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_skema text; hasil jsonb; tot int; tgl record;
begin
  select coalesce(skema_fee, 'lama') into v_skema from pengajar where lower(email) = lower(p_email);
  select jsonb_agg(q.r order by q.nama), coalesce(sum((q.r ->> 'tarif')::int), 0) into hasil, tot
  from (
    select jsonb_build_object('kelas_id', k.id, 'nama', coalesce(ps.nama, k.peserta_email), 'kelas', k.kelas, 'jadwal', w.jadwal,
             'tipe', w.tipe, 'tarif', coalesce(t.tarif, 0), 'status', k.status,
             'tipe_diatur', k.tipe_fee is not null) r, coalesce(ps.nama, k.peserta_email) nama
    from kelas_murid k
    left join peserta ps on lower(ps.email) = lower(k.peserta_email)
    left join lateral (select * from pendaftaran d where lower(d.email) = lower(k.peserta_email) and d.dihapus_at is null order by d.dibuat_at desc limit 1) pd on true
    cross join lateral (select
        case when exists (select 1 from penugasan p where lower(p.pengajar_email) = lower(k.pengajar_email) and lower(p.peserta_email) = lower(k.peserta_email))
             then case when exists (select 1 from penugasan p where lower(p.pengajar_email) = lower(k.pengajar_email) and lower(p.peserta_email) = lower(k.peserta_email) and p.hari between 1 and 5) then 'weekday' else 'weekend' end
             when lower(coalesce(pd.hari_diminta, '')) like '%weekend%' then 'weekend' else 'weekday' end jadwal,
        coalesce(k.tipe_fee,
          case when exists (select 1 from kelas_murid k2 where lower(k2.peserta_email) = lower(k.peserta_email)
                              and substring(k2.periode from 2)::int < substring(k.periode from 2)::int)
                 or lower(coalesce(pd.tipe_pendaftar, '')) in ('pu', 'repeat', 'ulang') then 'PL' else 'PB' end) tipe) w
    left join tarif_mukafaah t on t.skema = v_skema and t.kelas = lower(k.kelas) and t.jadwal = w.jadwal and t.tipe = w.tipe
    where lower(k.pengajar_email) = lower(p_email) and k.periode = p_periode and upper(coalesce(k.gelombang, 'G1')) = upper(coalesce(p_gel, 'G1'))
  ) q;
  select * into tgl from public._periode_tanggal(p_periode, p_gel);
  return jsonb_build_object('periode', p_periode, 'gelombang', p_gel, 'mulai', tgl.mulai, 'berakhir', tgl.berakhir,
    'cair', tgl.berakhir + 1, 'berjalan', current_date <= tgl.berakhir,
    'rincian', coalesce(hasil, '[]'::jsonb), 'total', tot,
    'bayar', (select to_jsonb(b) - 'pengajar_email' from mukafaah_bayar b
               where lower(b.pengajar_email) = lower(p_email) and b.periode = p_periode and upper(b.gelombang) = upper(coalesce(p_gel, 'G1'))));
end $$;

create or replace function public.guru_mukafaah(p_lihat text default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare em text := public._email_lihat(p_lihat); v_skema text; daftar jsonb;
begin
  if not exists (select 1 from pengajar where lower(email) = em) then raise exception 'Akses khusus pengajar.'; end if;
  select skema_fee into v_skema from pengajar where lower(email) = em;
  select coalesce(jsonb_agg(public._mukafaah_periode(em, x.periode, x.gelombang) order by substring(x.periode from 2)::int desc, x.gelombang), '[]'::jsonb) into daftar
  from (select distinct periode, coalesce(gelombang, 'G1') gelombang from kelas_murid where lower(pengajar_email) = em) x;
  return jsonb_build_object('skema', v_skema,
    'tarif', coalesce((select jsonb_agg(to_jsonb(t) - 'skema' order by t.kelas desc, t.jadwal, t.tipe) from tarif_mukafaah t where t.skema = coalesce(v_skema, 'lama')), '[]'::jsonb),
    'periode', daftar);
end $$;
grant execute on function public.guru_mukafaah(text) to authenticated;

-- Pembina: rekap semua pengajar untuk satu periode
create or replace function public.admin_mukafaah(p_periode text, p_gel text default 'G1')
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('email', g.email, 'nama', g.nama, 'skema', g.skema_fee, 'data', public._mukafaah_periode(g.email, p_periode, p_gel)) order by g.nama), '[]'::jsonb)
          from pengajar g where exists (select 1 from kelas_murid k where lower(k.pengajar_email) = lower(g.email) and k.periode = p_periode and upper(coalesce(k.gelombang, 'G1')) = upper(p_gel)));
end $$;
grant execute on function public.admin_mukafaah(text, text) to authenticated;

create or replace function public.admin_mukafaah_bayar(p_email text, p_periode text, p_gel text, p_status text, p_jumlah int default null, p_tgl date default null, p_catatan text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina'; end if;
  insert into mukafaah_bayar (pengajar_email, periode, gelombang, status, jumlah, dibayar_tgl, catatan)
  values (lower(p_email), p_periode, upper(coalesce(p_gel, 'G1')), p_status, p_jumlah, p_tgl, p_catatan)
  on conflict (pengajar_email, periode, gelombang) do update
    set status = excluded.status, jumlah = excluded.jumlah, dibayar_tgl = excluded.dibayar_tgl, catatan = excluded.catatan, diubah_at = now();
end $$;
grant execute on function public.admin_mukafaah_bayar(text, text, text, text, int, date, text) to authenticated;

create or replace function public.admin_mukafaah_atur(p_email text default null, p_skema text default null, p_kelas_id bigint default null, p_tipe text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina'; end if;
  if p_email is not null and p_skema in ('lama', 'baru') then update pengajar set skema_fee = p_skema where lower(email) = lower(p_email); end if;
  if p_kelas_id is not null then update kelas_murid set tipe_fee = nullif(p_tipe, '') where id = p_kelas_id; end if;
end $$;
grant execute on function public.admin_mukafaah_atur(text, text, bigint, text) to authenticated;

-- guru_mukafaah: akun lain selain Pembina tidak boleh melihat mukafaah guru lain (diterapkan lewat patch fungsi):
--   if p_lihat berbeda dari akun sendiri and bukan Pembina then raise exception.
