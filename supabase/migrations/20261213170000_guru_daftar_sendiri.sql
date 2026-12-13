-- Guru bisa daftar sendiri di /login-guru tanpa link undangan.
-- Guru memilih namanya; akun BARU tersambung ke data pengajar (murid, jadwal) setelah Pembina menyetujui.
-- Ini mencegah orang lain mengaku sebagai guru tertentu.

create table if not exists public.guru_klaim (
  email text primary key,
  guru_email text not null,
  nama text not null,
  status text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak')),
  dibuat_at timestamptz not null default now(),
  diputus_at timestamptz
);
alter table public.guru_klaim enable row level security;

-- Publik: daftar nama guru yang belum punya akun (tanpa email).
create or replace function public.guru_nama_daftar() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('kunci', b.kunci, 'nama', b.nama) order by b.nama), '[]'::jsonb)
  from public.guru_belum_akun() b;
$$;

-- Guru: ajukan penyambungan akun ke nama guru yang dipilih.
create or replace function public.guru_klaim_ajukan(p_kunci text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); ge text; nm text;
begin
  if me = '' then raise exception 'Silakan masuk dulu'; end if;
  select nama into nm from pengajar where lower(email) = me;
  if found then return jsonb_build_object('status', 'tersambung', 'nama', nm, 'tujuan', 'profil.html'); end if;
  if public.staf_owner(me) or exists (select 1 from staf where email = me) then
    raise exception 'Akun ini sudah terdaftar sebagai tim. Pakai email lain untuk akun guru.';
  end if;
  select b.email, b.nama into ge, nm from public.guru_belum_akun() b where b.kunci = p_kunci;
  if ge is null then raise exception 'Nama guru tidak ditemukan atau sudah punya akun. Hubungi Pembina.'; end if;
  insert into guru_klaim (email, guru_email, nama) values (me, ge, nm)
  on conflict (email) do update set guru_email = excluded.guru_email, nama = excluded.nama,
    status = 'menunggu', dibuat_at = now(), diputus_at = null;
  return jsonb_build_object('status', 'menunggu', 'nama', nm);
end $$;

-- Guru: status pengajuan akun ini.
create or replace function public.guru_klaim_saya() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); k guru_klaim; nm text;
begin
  select nama into nm from pengajar where lower(email) = me;
  if found then return jsonb_build_object('status', 'tersambung', 'nama', nm, 'tujuan', 'profil.html'); end if;
  select * into k from guru_klaim where email = me;
  if not found then return jsonb_build_object('status', 'belum'); end if;
  return jsonb_build_object('status', k.status, 'nama', k.nama);
end $$;

-- Pembina: daftar pengajuan yang menunggu.
create or replace function public.guru_klaim_daftar() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email', k.email, 'nama', k.nama, 'dibuat_at', k.dibuat_at) order by k.dibuat_at)
    from guru_klaim k where k.status = 'menunggu'), '[]'::jsonb);
end $$;

-- Pembina: setujui (sambungkan akun ke data guru) atau tolak.
create or replace function public.guru_klaim_putus(p_email text, p_setuju boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k guru_klaim;
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina'; end if;
  select * into k from guru_klaim where email = lower(p_email) and status = 'menunggu' for update;
  if not found then raise exception 'Pengajuan tidak ditemukan atau sudah diputuskan'; end if;
  if p_setuju then
    if not exists (select 1 from public.guru_belum_akun() b where b.email = k.guru_email) then
      raise exception 'Data guru % sudah tersambung ke akun lain.', k.nama;
    end if;
    perform public._tim_sambung_guru(k.email, k.guru_email);
    -- Undangan pribadi guru ini yang belum dipakai tidak diperlukan lagi.
    update tim_undangan_pribadi set dibatalkan_at = now()
     where guru_email = k.guru_email and dipakai_at is null and dibatalkan_at is null;
    -- Pengajuan lain untuk nama guru yang sama otomatis ditolak.
    update guru_klaim set status = 'ditolak', diputus_at = now()
     where guru_email = k.guru_email and email <> k.email and status = 'menunggu';
  end if;
  update guru_klaim set status = case when p_setuju then 'disetujui' else 'ditolak' end, diputus_at = now()
   where email = k.email;
  return public.guru_klaim_daftar();
end $$;

revoke all on function public.guru_nama_daftar(), public.guru_klaim_ajukan(text), public.guru_klaim_saya(),
  public.guru_klaim_daftar(), public.guru_klaim_putus(text, boolean) from public, anon, authenticated;
grant execute on function public.guru_nama_daftar() to anon, authenticated;
grant execute on function public.guru_klaim_ajukan(text), public.guru_klaim_saya(),
  public.guru_klaim_daftar(), public.guru_klaim_putus(text, boolean) to authenticated;
