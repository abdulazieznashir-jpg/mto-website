-- Link pendaftaran tim per peran (HRD, Quality Control, Deal Maker).
-- Siapa pun yang mendaftar lewat link berkode itu otomatis menjadi staf dengan peran tersebut.
-- Kode rahasia mencegah orang luar mendaftar sendiri; Owner bisa mengganti kode kapan saja.

create table if not exists public.tim_undangan (
  peran text primary key check (peran in ('hrd', 'qc', 'dealmaker')),
  kode text not null,
  aktif boolean not null default true,
  dibuat_at timestamptz not null default now()
);
alter table public.tim_undangan enable row level security;
-- Tidak ada policy: tabel hanya dibaca lewat fungsi di bawah.

create or replace function public.tim_kode_baru() returns text
language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, 10);
$$;

-- Owner: daftar link per peran (kode dibuat otomatis bila belum ada).
create or replace function public.tim_kode_daftar() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  insert into tim_undangan (peran, kode)
  select p, public.tim_kode_baru() from unnest(array['hrd', 'qc', 'dealmaker']) p
  on conflict (peran) do nothing;
  return (select jsonb_agg(jsonb_build_object('peran', peran, 'kode', kode, 'aktif', aktif, 'dibuat_at', dibuat_at,
            'jumlah', (select count(*) from staf s where s.peran = u.peran and s.aktif))
          order by array_position(array['dealmaker', 'hrd', 'qc'], peran))
          from tim_undangan u);
end $$;

-- Owner: ganti kode (link lama langsung tidak berlaku) atau matikan/nyalakan link.
create or replace function public.tim_kode_atur(p_peran text, p_ganti boolean default false, p_aktif boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  update tim_undangan
     set kode = case when p_ganti then public.tim_kode_baru() else kode end,
         dibuat_at = case when p_ganti then now() else dibuat_at end,
         aktif = coalesce(p_aktif, aktif)
   where peran = p_peran;
  return public.tim_kode_daftar();
end $$;

-- Publik: cek apakah link masih berlaku (dipakai halaman pendaftaran sebelum orang mengisi formulir).
create or replace function public.tim_cek_kode(p_peran text, p_kode text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tim_undangan where peran = p_peran and aktif and kode = upper(btrim(coalesce(p_kode, ''))));
$$;

-- Setelah daftar/masuk lewat link tim: jadikan akun ini staf dengan peran dari link.
create or replace function public.tim_gabung(p_peran text, p_kode text, p_nama text, p_wa text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  nm text := btrim(coalesce(p_nama, ''));
  wa text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
  lama record;
  urut int;
begin
  if me = '' then raise exception 'Silakan masuk dulu'; end if;
  if public.staf_owner(me) then raise exception 'Akun Owner tidak perlu mendaftar sebagai tim'; end if;
  if not public.tim_cek_kode(p_peran, p_kode) then raise exception 'Link pendaftaran tidak berlaku. Minta link terbaru ke Owner.'; end if;
  select * into lama from staf where email = me;
  if found and lama.peran <> p_peran then
    raise exception 'Akun ini sudah terdaftar sebagai %. Hubungi Owner bila perlu dipindah.', lama.peran;
  end if;
  if nm = '' then nm := coalesce(lama.nama, split_part(me, '@', 1)); end if;
  if wa like '0%' then wa := '62' || substr(wa, 2); end if;

  if not found then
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

revoke all on function public.tim_kode_baru(), public.tim_kode_daftar(), public.tim_kode_atur(text, boolean, boolean),
  public.tim_gabung(text, text, text, text) from public, anon;
grant execute on function public.tim_kode_daftar(), public.tim_kode_atur(text, boolean, boolean),
  public.tim_gabung(text, text, text, text) to authenticated;
grant execute on function public.tim_cek_kode(text, text) to anon, authenticated;
