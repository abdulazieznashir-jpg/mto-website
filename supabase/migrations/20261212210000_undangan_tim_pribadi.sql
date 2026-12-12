-- Undangan tim PRIBADI: satu link untuk satu orang, sekali pakai, berlaku 7 hari.
-- Menggantikan link bersama per peran (tim_undangan). Link bersama lama dimatikan.
-- Guru: undangan terkunci ke satu data pengajar, jadi orang lain tidak bisa memilih nama guru lain.

create table if not exists public.tim_undangan_pribadi (
  token text primary key,
  peran text not null check (peran in ('hrd', 'dealmaker', 'guru')),
  nama text not null,
  guru_email text,
  dibuat_at timestamptz not null default now(),
  kedaluwarsa_at timestamptz not null default now() + interval '7 days',
  dipakai_at timestamptz,
  dipakai_email text,
  dibatalkan_at timestamptz
);
alter table public.tim_undangan_pribadi enable row level security;
-- Tidak ada policy: hanya lewat fungsi di bawah.

-- Link bersama lama tidak berlaku lagi.
update public.tim_undangan set aktif = false;

create or replace function public.tim_undang_status(u public.tim_undangan_pribadi) returns text
language sql stable as $$
  select case when u.dipakai_at is not null then 'dipakai'
              when u.dibatalkan_at is not null then 'dibatalkan'
              when u.kedaluwarsa_at < now() then 'kedaluwarsa'
              else 'menunggu' end;
$$;

-- Jadikan akun staf (HRD / Deal Maker). Dipanggil dari fungsi lain saja.
create or replace function public._tim_jadikan_staf(me text, p_peran text, p_nama text, p_wa text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare lama record; ada boolean; urut int; nm text := btrim(coalesce(p_nama, '')); wa text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
begin
  select * into lama from staf where email = me;
  ada := found;
  if ada and lama.peran <> p_peran then
    raise exception 'Akun ini sudah terdaftar sebagai %. Hubungi Owner bila perlu dipindah.', lama.peran;
  end if;
  if exists (select 1 from pengajar where lower(email) = me) then
    raise exception 'Akun ini sudah terdaftar sebagai guru. Pakai email lain.';
  end if;
  if nm = '' then nm := coalesce(case when ada then lama.nama end, split_part(me, '@', 1)); end if;
  if wa like '0%' then wa := '62' || substr(wa, 2); end if;
  if not ada then
    select coalesce(max(urutan), 0) + 1 into urut from staf;
    insert into staf (email, nama, peran, aktif, urutan, pakai_sesi) values (me, nm, p_peran, true, urut, true);
  end if;
  if p_peran = 'dealmaker' then
    select coalesce(max(urutan), 0) + 1 into urut from deal_maker_pic;
    -- Deal Maker baru belum menerima giliran chat sampai Owner menyalakannya.
    insert into deal_maker_pic (email, nama, wa, aktif, urutan, terima_lead)
    values (me, nm, nullif(wa, ''), true, urut, false)
    on conflict (email) do update set aktif = true, wa = coalesce(excluded.wa, deal_maker_pic.wa);
  end if;
  return jsonb_build_object('peran', p_peran, 'nama', nm,
    'tujuan', case when p_peran = 'dealmaker' then 'admin.html' else 'hrd.html' end);
end $$;

-- Sambungkan akun ke data pengajar (murid, jadwal, pertemuan ikut pindah ke email asli).
create or replace function public._tim_sambung_guru(me text, lama text) returns void
language plpgsql security definer set search_path = public as $$
begin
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
end $$;

-- Owner: buat undangan. Guru dipilih lewat kunci (md5 email pengajar), HRD/Deal Maker lewat nama.
create or replace function public.tim_undang_buat(p_peran text, p_nama text default null, p_guru_kunci text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare nm text := btrim(coalesce(p_nama, '')); ge text; tk text; u tim_undangan_pribadi;
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  if p_peran not in ('hrd', 'dealmaker', 'guru') then raise exception 'Peran tidak dikenal'; end if;
  if p_peran = 'guru' then
    select b.email, b.nama into ge, nm from public.guru_belum_akun() b where b.kunci = p_guru_kunci;
    if ge is null then raise exception 'Guru tidak ditemukan atau sudah punya akun.'; end if;
    -- Satu guru hanya punya satu undangan yang masih berlaku.
    update tim_undangan_pribadi set dibatalkan_at = now()
     where guru_email = ge and dipakai_at is null and dibatalkan_at is null;
  elsif length(nm) < 2 then
    raise exception 'Tulis nama orang yang diundang.';
  end if;
  tk := replace(gen_random_uuid()::text, '-', '');
  insert into tim_undangan_pribadi (token, peran, nama, guru_email) values (tk, p_peran, nm, ge) returning * into u;
  return jsonb_build_object('token', u.token, 'peran', u.peran, 'nama', u.nama, 'kedaluwarsa_at', u.kedaluwarsa_at);
end $$;

-- Owner: isi halaman Tim (undangan, guru yang belum punya akun, anggota tim).
create or replace function public.tim_undang_daftar() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  return jsonb_build_object(
    'undangan', coalesce((select jsonb_agg(s.x order by s.dibuat_at desc) from (
        select u.dibuat_at, jsonb_build_object('token', case when public.tim_undang_status(u) = 'menunggu' then u.token end,
          'peran', u.peran, 'nama', u.nama, 'status', public.tim_undang_status(u),
          'dibuat_at', u.dibuat_at, 'kedaluwarsa_at', u.kedaluwarsa_at, 'dipakai_at', u.dipakai_at, 'dipakai_email', u.dipakai_email) x
        from tim_undangan_pribadi u order by u.dibuat_at desc limit 60) s(dibuat_at, x)), '[]'::jsonb),
    'guru_belum', coalesce((select jsonb_agg(jsonb_build_object('kunci', b.kunci, 'nama', b.nama) order by b.nama) from public.guru_belum_akun() b), '[]'::jsonb),
    'anggota', jsonb_build_object(
      'guru', coalesce((select jsonb_agg(g.nama order by g.nama) from pengajar g
                where g.aktif and exists (select 1 from auth.users a where lower(a.email) = lower(g.email))), '[]'::jsonb),
      'guru_total', (select count(*) from pengajar g where g.aktif),
      'dealmaker', coalesce((select jsonb_agg(s.nama order by s.urutan) from staf s where s.aktif and s.peran = 'dealmaker'), '[]'::jsonb),
      'hrd', coalesce((select jsonb_agg(s.nama order by s.urutan) from staf s where s.aktif and s.peran in ('hrd', 'qc')), '[]'::jsonb)));
end $$;

-- Owner: batalkan undangan (link langsung mati).
create or replace function public.tim_undang_batal(p_token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  update tim_undangan_pribadi set dibatalkan_at = now() where token = p_token and dipakai_at is null;
end $$;

-- Publik: cek undangan sebelum orang mengisi formulir. Hanya nama dan peran yang dikirim.
create or replace function public.tim_undang_cek(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u tim_undangan_pribadi; st text;
begin
  select * into u from tim_undangan_pribadi where token = btrim(coalesce(p_token, ''));
  if not found then return jsonb_build_object('valid', false, 'alasan', 'tidak_ada'); end if;
  st := public.tim_undang_status(u);
  return jsonb_build_object('valid', st = 'menunggu', 'alasan', st, 'peran', u.peran,
    'nama', case when st = 'menunggu' then u.nama end);
end $$;

-- Setelah daftar/masuk: pakai undangan (sekali saja).
create or replace function public.tim_undang_pakai(p_token text, p_wa text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  u tim_undangan_pribadi; hasil jsonb; nm text;
begin
  if me = '' then raise exception 'Silakan masuk dulu'; end if;
  select * into u from tim_undangan_pribadi where token = btrim(coalesce(p_token, '')) for update;
  if not found then raise exception 'Link undangan tidak dikenal. Minta link baru ke Owner.'; end if;
  -- Sudah dipakai oleh akun ini sendiri (mis. klik link konfirmasi dua kali): lanjut saja.
  if u.dipakai_at is not null and u.dipakai_email = me then
    return jsonb_build_object('peran', u.peran, 'nama', u.nama,
      'tujuan', case u.peran when 'guru' then 'profil.html' when 'dealmaker' then 'admin.html' else 'hrd.html' end);
  end if;
  if public.tim_undang_status(u) <> 'menunggu' then
    raise exception 'Link undangan ini sudah %. Minta link baru ke Owner.',
      case public.tim_undang_status(u) when 'dipakai' then 'dipakai' when 'dibatalkan' then 'dibatalkan' else 'kedaluwarsa' end;
  end if;
  if public.staf_owner(me) then raise exception 'Akun Owner tidak perlu mendaftar sebagai tim.'; end if;

  if u.peran = 'guru' then
    select nama into nm from pengajar where lower(email) = me;
    if found then raise exception 'Akun ini sudah tersambung sebagai guru %. Pakai email lain.', nm; end if;
    if exists (select 1 from staf where email = me) then
      raise exception 'Akun ini sudah terdaftar sebagai tim. Pakai email lain untuk akun guru.';
    end if;
    if not exists (select 1 from public.guru_belum_akun() b where b.email = u.guru_email) then
      raise exception 'Data guru ini sudah tersambung ke akun lain. Hubungi Owner.';
    end if;
    perform public._tim_sambung_guru(me, u.guru_email);
    hasil := jsonb_build_object('peran', 'guru', 'nama', u.nama, 'tujuan', 'profil.html');
  else
    hasil := public._tim_jadikan_staf(me, u.peran, u.nama, p_wa);
  end if;

  update tim_undangan_pribadi set dipakai_at = now(), dipakai_email = me where token = u.token;
  return hasil;
end $$;

revoke all on function public.tim_undang_status(public.tim_undangan_pribadi), public._tim_jadikan_staf(text, text, text, text),
  public._tim_sambung_guru(text, text), public.tim_undang_buat(text, text, text), public.tim_undang_daftar(),
  public.tim_undang_batal(text), public.tim_undang_cek(text), public.tim_undang_pakai(text, text) from public, anon, authenticated;
grant execute on function public.tim_undang_buat(text, text, text), public.tim_undang_daftar(),
  public.tim_undang_batal(text), public.tim_undang_pakai(text, text) to authenticated;
grant execute on function public.tim_undang_cek(text) to anon, authenticated;
