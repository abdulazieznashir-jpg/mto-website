-- HRD melihat dan mengelola data guru. Nama dan email tidak diubah di sini (nama dipakai menautkan murid).
create table if not exists public.hrd_guru (
  email text primary key references public.pengajar(email) on update cascade on delete cascade,
  wa text,
  catatan text,
  alasan_nonaktif text,
  status_diubah_at timestamptz,
  status_diubah_oleh text,
  diubah_at timestamptz,
  diubah_oleh text
);
alter table public.hrd_guru enable row level security;
revoke all on public.hrd_guru from anon, authenticated;

-- Murid yang sedang dipegang: kelas aktif atau jadwal terpasang.
create or replace function public._guru_murid(p_email text)
returns table(peserta text) language sql stable security definer set search_path = public as $$
  select lower(peserta_email) from public.kelas_murid where lower(pengajar_email) = lower(p_email) and status = 'aktif'
  union
  select lower(peserta_email) from public.penugasan where lower(pengajar_email) = lower(p_email);
$$;
revoke all on function public._guru_murid(text) from public, anon, authenticated;

create or replace function public.hrd_guru_daftar()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  return (select coalesce(json_agg(x order by x.nama), '[]'::json) from (
    select p.email, p.nama, p.jenis_kelamin jk, p.aktif, h.wa, h.alasan_nonaktif,
      (select count(*) from public._guru_murid(p.email)) as murid,
      exists (select 1 from public.jadwal_kosong j where lower(j.pengajar_email) = lower(p.email)) as isi_jadwal,
      exists (select 1 from public.jadwal_kosong j where lower(j.pengajar_email) = lower(p.email) and j.jam >= '19:00'
              and not exists (select 1 from public.penugasan t where lower(t.pengajar_email) = lower(p.email) and t.hari = j.hari
                              and j.jam >= t.jam and j.jam - t.jam < make_interval(mins => coalesce(t.menit, 30)))) as slot_malam
    from public.pengajar p left join public.hrd_guru h on h.email = p.email) x);
end $$;

create or replace function public.hrd_guru_detail(p_email text)
returns json language plpgsql stable security definer set search_path = public as $$
declare g public.pengajar; h public.hrd_guru;
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  select * into g from public.pengajar where lower(email) = lower(p_email);
  if not found then raise exception 'Guru tidak ditemukan'; end if;
  select * into h from public.hrd_guru where email = g.email;
  return json_build_object(
    'email', g.email, 'nama', g.nama, 'jk', g.jenis_kelamin, 'aktif', g.aktif, 'kapasitas_menit', g.kapasitas_menit, 'gelombang', coalesce(g.gelombang, '{}'),
    'wa', h.wa, 'catatan', h.catatan, 'alasan_nonaktif', h.alasan_nonaktif, 'status_diubah_at', h.status_diubah_at, 'status_diubah_oleh', h.status_diubah_oleh,
    'owner', public.staf_owner(auth.jwt() ->> 'email'),
    'murid', (select coalesce(json_agg(json_build_object(
        'nama', coalesce((select d.nama from public.pendaftaran d where lower(d.email) = m.peserta order by d.id desc limit 1), m.peserta),
        'kelas', (select k.kelas from public.kelas_murid k where lower(k.pengajar_email) = lower(g.email) and lower(k.peserta_email) = m.peserta and k.status = 'aktif' order by k.id desc limit 1),
        'program', (select k.program from public.kelas_murid k where lower(k.pengajar_email) = lower(g.email) and lower(k.peserta_email) = m.peserta and k.status = 'aktif' order by k.id desc limit 1))), '[]'::json)
      from public._guru_murid(g.email) m),
    'jadwal', (select coalesce(json_agg(json_build_object('hari', t.hari, 'jam', to_char(t.jam, 'HH24:MI'), 'menit', t.menit,
        'nama', coalesce((select d.nama from public.pendaftaran d where lower(d.email) = lower(t.peserta_email) order by d.id desc limit 1), t.peserta_email)) order by t.hari, t.jam), '[]'::json)
      from public.penugasan t where lower(t.pengajar_email) = lower(g.email)),
    'kosong', (select coalesce(json_agg(json_build_object('hari', hari, 'mulai', mulai, 'selesai', selesai) order by hari, mulai), '[]'::json) from (
        select hari, to_char(min(jam), 'HH24:MI') mulai, to_char(max(jam) + interval '10 minutes', 'HH24:MI') selesai
        from (select hari, jam, (extract(epoch from jam) / 600)::int - row_number() over (partition by hari order by jam) grup
              from public.jadwal_kosong where lower(pengajar_email) = lower(g.email)) z group by hari, grup) r),
    'selesai', (select count(distinct lower(peserta_email)) from public.kelas_murid where lower(pengajar_email) = lower(g.email) and status = 'selesai')
  );
end $$;

create or replace function public.hrd_guru_simpan(p_email text, p_jk text, p_kapasitas integer, p_gelombang text[], p_wa text, p_catatan text)
returns void language plpgsql security definer set search_path = public as $$
declare g public.pengajar; me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  select * into g from public.pengajar where lower(email) = lower(p_email) for update;
  if not found then raise exception 'Guru tidak ditemukan'; end if;
  if p_jk is not null and p_jk not in ('L', 'P') then raise exception 'Jenis kelamin tidak dikenal'; end if;
  if p_kapasitas is not null and (p_kapasitas < 0 or p_kapasitas > 10000) then raise exception 'Kapasitas tidak valid'; end if;
  if not coalesce(p_gelombang, '{}') <@ array['gelombang_1', 'gelombang_2'] then raise exception 'Gelombang tidak dikenal'; end if;
  if length(coalesce(p_wa, '')) > 20 or length(coalesce(p_catatan, '')) > 2000 then raise exception 'Isian terlalu panjang'; end if;
  update public.pengajar set jenis_kelamin = coalesce(p_jk, jenis_kelamin), kapasitas_menit = p_kapasitas, gelombang = coalesce(p_gelombang, '{}') where email = g.email;
  insert into public.hrd_guru as h (email, wa, catatan, diubah_at, diubah_oleh)
  values (g.email, nullif(regexp_replace(coalesce(p_wa, ''), '\D', '', 'g'), ''), nullif(btrim(p_catatan), ''), now(), me)
  on conflict (email) do update set wa = excluded.wa, catatan = excluded.catatan, diubah_at = now(), diubah_oleh = me;
end $$;

create or replace function public.hrd_guru_aktif(p_email text, p_aktif boolean, p_alasan text default null)
returns void language plpgsql security definer set search_path = public as $$
declare g public.pengajar; n integer; me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  if p_aktif is null then raise exception 'Status tidak dikenal'; end if;
  select * into g from public.pengajar where lower(email) = lower(p_email) for update;
  if not found then raise exception 'Guru tidak ditemukan'; end if;
  if not p_aktif then
    if btrim(coalesce(p_alasan, '')) = '' or length(p_alasan) > 300 then raise exception 'Alasan wajib diisi (maksimal 300 huruf)'; end if;
    select count(*) into n from public._guru_murid(g.email);
    if n > 0 and not public.staf_owner(me) then raise exception 'Guru ini masih punya % murid. Minta After Sales memindahkan muridnya dulu, atau minta Owner.', n; end if;
  end if;
  update public.pengajar set aktif = p_aktif where email = g.email;
  insert into public.hrd_guru as h (email, alasan_nonaktif, status_diubah_at, status_diubah_oleh)
  values (g.email, case when p_aktif then null else btrim(p_alasan) end, now(), me)
  on conflict (email) do update set alasan_nonaktif = excluded.alasan_nonaktif, status_diubah_at = now(), status_diubah_oleh = me;
end $$;

revoke all on function public.hrd_guru_daftar(), public.hrd_guru_detail(text), public.hrd_guru_simpan(text, text, integer, text[], text, text), public.hrd_guru_aktif(text, boolean, text) from public, anon;
grant execute on function public.hrd_guru_daftar(), public.hrd_guru_detail(text), public.hrd_guru_simpan(text, text, integer, text[], text, text), public.hrd_guru_aktif(text, boolean, text) to authenticated;
