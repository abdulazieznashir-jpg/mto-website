-- Daftar tahniah hafalan untuk Admin Medsos: capaian juz murid yang perlu diberi ucapan selamat.
-- Isi datanya TIDAK ditulis di berkas ini (berisi nama murid, sebagian anak-anak).
-- status 'siap' = juz dan predikat tertulis di spreadsheet guru; 'cek' = tanyakan guru dulu.
create table public.tahniah (
  id bigint generated always as identity primary key,
  nama text not null,
  jk text check (jk in ('L', 'P')),
  juz smallint check (juz between 1 and 30),
  predikat text check (predikat in ('Mumtaz', 'Jayyid Jiddan', 'Jayyid')),
  guru text,
  periode text,
  status text not null default 'siap' check (status in ('siap', 'cek')),
  catatan text,
  diposting_at timestamptz,
  diposting_oleh text,
  dibuat_at timestamptz not null default now(),
  check (status = 'cek' or (juz is not null and predikat is not null))
);
create unique index tahniah_satu_per_juz on public.tahniah (lower(nama), coalesce(juz, 0));
alter table public.tahniah enable row level security;
revoke all on public.tahniah from anon, authenticated;

-- Pembina dan Admin Medsos yang aktif.
create function public._tahniah_boleh() returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.staf_owner(auth.jwt() ->> 'email')
      or exists (select 1 from public.staf where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and peran = 'medsos' and aktif)
$$;

create function public.tahniah_daftar() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._tahniah_boleh() then raise exception 'Khusus Admin Medsos dan Pembina.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nama', nama, 'jk', jk, 'juz', juz, 'predikat', predikat,
    'guru', guru, 'periode', periode, 'status', status, 'catatan', catatan, 'diposting', diposting_at is not null) order by nama, juz desc)
    from public.tahniah), '[]'::jsonb);
end $$;

create function public.tahniah_tandai(p_ids bigint[], p_sudah boolean) returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  if not public._tahniah_boleh() then raise exception 'Khusus Admin Medsos dan Pembina.'; end if;
  update public.tahniah set diposting_at = case when p_sudah then now() end,
    diposting_oleh = case when p_sudah then lower(auth.jwt() ->> 'email') end
    where id = any(p_ids) and status = 'siap';
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public._tahniah_boleh(), public.tahniah_daftar(), public.tahniah_tandai(bigint[], boolean) from public, anon, authenticated;
grant execute on function public.tahniah_daftar(), public.tahniah_tandai(bigint[], boolean) to authenticated;
