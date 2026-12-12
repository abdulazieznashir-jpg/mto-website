-- Link pendaftaran GURU. Guru memilih namanya dari daftar pengajar yang belum punya akun;
-- akun barunya disambungkan ke data pengajar itu (murid, jadwal, pertemuan ikut pindah ke email asli).
alter table public.tim_undangan drop constraint if exists tim_undangan_peran_check;
alter table public.tim_undangan add constraint tim_undangan_peran_check check (peran in ('hrd', 'dealmaker', 'guru'));

create or replace function public.tim_kode_daftar() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  insert into tim_undangan (peran, kode)
  select p, public.tim_kode_baru() from unnest(array['hrd', 'dealmaker', 'guru']) p
  on conflict (peran) do nothing;
  return (select jsonb_agg(jsonb_build_object('peran', peran, 'kode', kode, 'aktif', aktif, 'dibuat_at', dibuat_at,
            'jumlah', case when u.peran = 'guru'
              then (select count(*) from pengajar g where g.aktif and exists (select 1 from auth.users a where lower(a.email) = lower(g.email)))
              else (select count(*) from staf s where s.peran = u.peran and s.aktif) end,
            'total', case when u.peran = 'guru' then (select count(*) from pengajar g where g.aktif) end)
          order by array_position(array['dealmaker', 'hrd', 'guru'], peran))
          from tim_undangan u);
end $$;

-- Pengajar aktif yang belum tersambung ke akun (email masih sementara / belum ada akun).
create or replace function public.guru_belum_akun() returns table (kunci text, nama text, email text)
language sql stable security definer set search_path = public as $$
  select md5(g.email), g.nama, g.email from pengajar g
  where g.aktif and not exists (select 1 from auth.users a where lower(a.email) = lower(g.email))
  order by g.nama;
$$;
revoke all on function public.guru_belum_akun() from public, anon, authenticated;

-- Publik (dengan kode link): daftar nama guru yang bisa dipilih. Email tidak dikirim.
create or replace function public.tim_guru_nama(p_kode text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.tim_cek_kode('guru', p_kode) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('kunci', kunci, 'nama', nama) order by nama) from public.guru_belum_akun()), '[]'::jsonb);
end $$;

-- Sambungkan akun yang sedang masuk ke data pengajar yang dipilih.
create or replace function public.tim_gabung_guru(p_kode text, p_kunci text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  lama text; nm text;
begin
  if me = '' then raise exception 'Silakan masuk dulu'; end if;
  -- Sudah tersambung sebagai pengajar: langsung lanjut.
  select nama into nm from pengajar where lower(email) = me;
  if found then return jsonb_build_object('peran', 'guru', 'nama', nm, 'tujuan', 'profil.html'); end if;
  if public.staf_owner(me) or exists (select 1 from staf where email = me) then
    raise exception 'Akun ini sudah terdaftar sebagai tim. Pakai email lain untuk akun guru.';
  end if;
  if not public.tim_cek_kode('guru', p_kode) then raise exception 'Link pendaftaran tidak berlaku. Minta link terbaru ke Owner.'; end if;
  select b.email, b.nama into lama, nm from public.guru_belum_akun() b where b.kunci = p_kunci;
  if lama is null then raise exception 'Nama guru tidak ditemukan atau sudah tersambung ke akun lain. Hubungi Owner.'; end if;

  update pengajar set email = me where email = lama;
  update jadwal_kosong set pengajar_email = me where pengajar_email = lama;
  update penugasan set pengajar_email = me where pengajar_email = lama;
  update pertemuan set pengajar_email = me where pengajar_email = lama;
  update sesi set pengajar_email = me where pengajar_email = lama;
  update pengajuan_ustadz set pengajar_email = me where pengajar_email = lama;
  update permintaan_ganti set pengajar_email = me where pengajar_email = lama;
  update permintaan_keluar set pengajar_email = me where pengajar_email = lama;
  update usulan_jadwal set pengajar_email = me where pengajar_email = lama;
  update notifikasi set email = me where email = lama;
  update isu set rujukan = me where rujukan = lama;

  return jsonb_build_object('peran', 'guru', 'nama', nm, 'tujuan', 'profil.html', 'email_lama', lama);
end $$;

revoke all on function public.tim_gabung_guru(text, text) from public, anon;
grant execute on function public.tim_gabung_guru(text, text) to authenticated;
grant execute on function public.tim_guru_nama(text) to anon, authenticated;
