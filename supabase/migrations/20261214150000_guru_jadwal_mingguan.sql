-- Jadwal mingguan di halaman guru: sesi murid, jam kosong, kapasitas, koreksi jam.
-- Sumber data SAMA dengan After Sales (penugasan + jadwal_kosong), jadi koreksi guru langsung terlihat di After Sales.
-- Setiap perubahan dicatat di jadwal_log dan tampil di detail guru After Sales.

create table if not exists public.jadwal_log (
  id bigint generated always as identity primary key,
  pengajar_email text not null,
  peserta_email text,
  aksi text not null,
  detail text not null,
  oleh text not null,
  dibuat_at timestamptz not null default now()
);
alter table public.jadwal_log enable row level security;
create index if not exists jadwal_log_pengajar_idx on public.jadwal_log (lower(pengajar_email), id desc);

create or replace function public.guru_jadwal_mingguan(p_lihat text default null)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare e text := public._email_lihat(p_lihat);
begin
  if not exists (select 1 from public.pengajar where lower(email) = e and aktif) then raise exception 'Akses khusus pengajar'; end if;
  return json_build_object(
    'kapasitas_menit', 420,
    'terisi_menit', coalesce((select sum(x.menit) from (
        select distinct on (t.peserta_email) t.peserta_email, t.menit from public.penugasan t
         where lower(t.pengajar_email) = e and t.hari between 1 and 5 order by t.peserta_email, t.menit desc) x), 0),
    'sesi', (select coalesce(json_agg(x order by x.hari, x.jam), '[]'::json) from (
        select t.hari, to_char(t.jam, 'HH24:MI') as jam, t.menit, t.peserta_email,
               coalesce(d.nama, pe.nama, t.peserta_email) as nama, lower(coalesce(d.kelas, pe.paket, '')) as kelas
          from public.penugasan t
          left join lateral (select z.nama, z.kelas from public.pendaftaran z where lower(z.email) = lower(t.peserta_email) order by z.id desc limit 1) d on true
          left join public.peserta pe on lower(pe.email) = lower(t.peserta_email)
         where lower(t.pengajar_email) = e) x),
    'kosong', (select coalesce(json_agg(r order by r.hari, r.mulai), '[]'::json) from (
        select hari, to_char(min(jam), 'HH24:MI') as mulai, to_char(max(jam) + interval '10 minutes', 'HH24:MI') as selesai
          from (select j.hari, j.jam, (extract(epoch from j.jam) / 600)::int - row_number() over (partition by j.hari order by j.jam) as grup
                  from public.jadwal_kosong j where lower(j.pengajar_email) = e) z
         group by hari, grup) r),
    'menunggu', (select coalesce(json_agg(m order by m.nama), '[]'::json) from (
        select k.peserta_email as email, coalesce(pe.nama, d.nama) as nama, lower(coalesce(k.kelas, pe.paket, '')) as kelas,
               d.hari_diminta::text as hari_diminta, to_char(d.jam_diminta, 'HH24:MI') as jam_diminta
          from public.kelas_murid k
          left join public.peserta pe on lower(pe.email) = lower(k.peserta_email)
          left join lateral (select z.nama, z.hari_diminta, z.jam_diminta from public.pendaftaran z where lower(z.email) = lower(k.peserta_email) order by z.id desc limit 1) d on true
         where lower(k.pengajar_email) = e and k.status = 'aktif'
           and not exists (select 1 from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(k.peserta_email))) m),
    'log', (select coalesce(json_agg(l order by l.id desc), '[]'::json) from (
        select g.id, g.aksi, g.detail, g.oleh, g.dibuat_at from public.jadwal_log g where lower(g.pengajar_email) = e order by g.id desc limit 15) l)
  );
end $$;

-- Atur jam kosong satu hari (pola sama dengan admin_set_jam_kosong). Jam yang sudah dipakai murid tidak boleh hilang.
create or replace function public.guru_set_jam_kosong(p_hari integer, p_rentang json, p_lihat text default null)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare e text := public._email_lihat(p_lihat); me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r json; a int; b int; m int; baru int[] := '{}'; t record; s int; n int := 0; ada_sebelum boolean; ada_sesudah boolean; teks text := '';
  hari_nama text[] := array['Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Minggu'];
begin
  if not exists (select 1 from public.pengajar where lower(email) = e and aktif) then raise exception 'Akses khusus pengajar'; end if;
  if p_hari is null or p_hari < 1 or p_hari > 7 then raise exception 'Hari tidak valid.'; end if;
  for r in select * from json_array_elements(coalesce(p_rentang, '[]'::json)) loop
    a := public.menit_dari((r->>'mulai')::time); b := public.menit_dari((r->>'selesai')::time);
    if a < 240 then raise exception 'Jam mulai paling awal 04.00.'; end if;
    if b - a < 10 then raise exception 'Jam selesai harus setelah jam mulai (minimal 10 menit).'; end if;
    m := a;
    while m + 10 <= b loop baru := baru || m; m := m + 10; end loop;
    teks := teks || case when teks = '' then '' else ', ' end || to_char((r->>'mulai')::time, 'HH24.MI') || '–' || to_char((r->>'selesai')::time, 'HH24.MI');
  end loop;
  for t in select jam, menit, peserta_email from public.penugasan where lower(pengajar_email) = e and hari = p_hari loop
    s := public.menit_dari(t.jam); ada_sebelum := true; ada_sesudah := true;
    for m in select generate_series(s, s + t.menit - 10, 10) loop
      if not exists (select 1 from public.jadwal_kosong j where lower(j.pengajar_email) = e and j.hari = p_hari and public.menit_dari(j.jam) = m) then ada_sebelum := false; end if;
      if not (m = any (baru)) then ada_sesudah := false; end if;
    end loop;
    if ada_sebelum and not ada_sesudah then
      raise exception 'Ada murid di jam % pada hari %. Pindahkan murid itu dulu (Koreksi jam) atau sertakan jam tersebut.', to_char(t.jam, 'HH24.MI'), hari_nama[p_hari];
    end if;
  end loop;
  delete from public.jadwal_kosong where lower(pengajar_email) = e and hari = p_hari;
  foreach m in array baru loop
    insert into public.jadwal_kosong (pengajar_email, hari, jam) values (e, p_hari, ((m || ' minutes')::interval)::time) on conflict do nothing;
    n := n + 1;
  end loop;
  insert into public.jadwal_log (pengajar_email, aksi, detail, oleh)
  values (e, 'jam_kosong', hari_nama[p_hari] || ': ' || case when teks = '' then 'tidak ada jam kosong' else teks end, me);
  begin perform public.admin_periksa_isu(); exception when others then null; end;
  return json_build_object('ok', true, 'slot', n);
end $$;

-- Koreksi jam sesi satu murid. p_hari null = semua hari belajarnya. Menolak jam yang bentrok dengan murid lain.
create or replace function public.guru_koreksi_sesi(p_peserta text, p_jam text, p_hari integer default null, p_lihat text default null)
 returns json language plpgsql security definer set search_path to 'public'
as $$
declare e text := public._email_lihat(p_lihat); me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  baru time; mulai int; menit_s int; t record; lawan record; nm text; lama text; di_luar boolean := false; m int;
begin
  if not exists (select 1 from public.pengajar where lower(email) = e and aktif) then raise exception 'Akses khusus pengajar'; end if;
  begin baru := p_jam::time; exception when others then raise exception 'Jam tidak valid.'; end;
  mulai := public.menit_dari(baru);
  if mulai < 240 then raise exception 'Jam paling awal 04.00.'; end if;
  select max(menit), to_char(min(jam), 'HH24.MI') into menit_s, lama from public.penugasan
   where lower(pengajar_email) = e and lower(peserta_email) = lower(p_peserta) and (p_hari is null or hari = p_hari);
  if menit_s is null then raise exception 'Jadwal murid ini tidak ditemukan.'; end if;
  if mulai + menit_s > 1440 then raise exception 'Sesi melewati tengah malam.'; end if;
  for t in select hari from public.penugasan where lower(pengajar_email) = e and lower(peserta_email) = lower(p_peserta) and (p_hari is null or hari = p_hari) loop
    select o.jam, o.menit, coalesce(d.nama, o.peserta_email) as nama into lawan
      from public.penugasan o
      left join lateral (select z.nama from public.pendaftaran z where lower(z.email) = lower(o.peserta_email) order by z.id desc limit 1) d on true
     where lower(o.pengajar_email) = e and o.hari = t.hari and lower(o.peserta_email) <> lower(p_peserta)
       and public.menit_dari(o.jam) < mulai + menit_s and mulai < public.menit_dari(o.jam) + o.menit
     limit 1;
    if found then
      raise exception 'Bentrok dengan % (% – % menit).', lawan.nama, to_char(lawan.jam, 'HH24.MI'), lawan.menit;
    end if;
    for m in select generate_series(mulai, mulai + menit_s - 10, 10) loop
      if not exists (select 1 from public.jadwal_kosong j where lower(j.pengajar_email) = e and j.hari = t.hari and public.menit_dari(j.jam) = m) then di_luar := true; end if;
    end loop;
  end loop;
  update public.penugasan set jam = baru
   where lower(pengajar_email) = e and lower(peserta_email) = lower(p_peserta) and (p_hari is null or hari = p_hari);
  select coalesce((select z.nama from public.pendaftaran z where lower(z.email) = lower(p_peserta) order by z.id desc limit 1), (select pe.nama from public.peserta pe where lower(pe.email) = lower(p_peserta)), p_peserta) into nm;
  insert into public.jadwal_log (pengajar_email, peserta_email, aksi, detail, oleh)
  values (e, lower(p_peserta), 'koreksi_jam', nm || ': ' || lama || ' → ' || to_char(baru, 'HH24.MI') || case when p_hari is null then ' (semua hari)' else ' (satu hari)' end, me);
  begin perform public.admin_periksa_isu(); exception when others then null; end;
  return json_build_object('ok', true, 'di_luar_jam_kosong', di_luar);
end $$;

-- Untuk After Sales: perubahan jadwal yang dilakukan guru.
create or replace function public.admin_log_jadwal(p_email text)
 returns json language plpgsql security definer set search_path to 'public'
as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka catatan jadwal guru';
  end if;
  return (select coalesce(json_agg(l order by l.id desc), '[]'::json) from (
    select g.id, g.aksi, g.detail, g.oleh, g.dibuat_at from public.jadwal_log g where lower(g.pengajar_email) = lower(p_email) order by g.id desc limit 15) l);
end $$;

revoke all on function public.guru_jadwal_mingguan(text), public.guru_set_jam_kosong(integer, json, text), public.guru_koreksi_sesi(text, text, integer, text),
  public.admin_log_jadwal(text) from public, anon;
grant execute on function public.guru_jadwal_mingguan(text), public.guru_set_jam_kosong(integer, json, text), public.guru_koreksi_sesi(text, text, integer, text),
  public.admin_log_jadwal(text) to authenticated, service_role;
