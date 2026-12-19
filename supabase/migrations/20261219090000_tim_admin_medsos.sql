-- Peran baru "Admin Medsos": link pendaftaran ke-5 untuk tim.
-- Yang daftar lewat link ini masuk ke tabel staf dengan peran 'medsos', jadwal absen FLEKSIBEL
-- (jam mulai/selesai ditentukan sendiri tiap hari, sama seperti Ustadzah Arifah dan Ustadz Fauzan),
-- dan memakai panel kerja hrd.html (absen + tugas) tanpa tab Pelamar.
-- staf_peran_check sudah mengizinkan 'medsos'; yang perlu ditambah hanya tabel undangan dan fungsi pendaftaran.

alter table public.tim_undangan drop constraint if exists tim_undangan_peran_check;
alter table public.tim_undangan add constraint tim_undangan_peran_check
  check (peran = any (array['hrd', 'dealmaker', 'guru', 'aftersales', 'medsos']));

create or replace function public.tim_kode_daftar()
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina'; end if;
  insert into tim_undangan (peran, kode)
  select p, public.tim_kode_baru() from unnest(array['hrd', 'dealmaker', 'guru', 'aftersales', 'medsos']) p
  on conflict (peran) do nothing;
  return (select jsonb_agg(jsonb_build_object('peran', peran, 'kode', kode, 'aktif', aktif, 'dibuat_at', dibuat_at,
            'jumlah', case when u.peran = 'guru'
              then (select count(*) from pengajar g where g.aktif and exists (select 1 from auth.users a where lower(a.email) = lower(g.email)))
              else (select count(*) from staf s where s.peran = u.peran and s.aktif) end,
            'total', case when u.peran = 'guru' then (select count(*) from pengajar g where g.aktif) end)
          order by array_position(array['dealmaker', 'hrd', 'guru', 'aftersales', 'medsos'], peran))
          from tim_undangan u);
end $function$;

create or replace function public.tim_anggota()
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina'; end if;
  return jsonb_build_object(
    'guru', coalesce((select jsonb_agg(g.nama order by g.nama) from pengajar g where g.aktif
        and exists (select 1 from auth.users a where lower(a.email) = lower(g.email))), '[]'::jsonb),
    'guru_total', (select count(*) from pengajar g where g.aktif),
    'hrd', coalesce((select jsonb_agg(s.nama order by s.nama) from staf s where s.peran = 'hrd' and s.aktif), '[]'::jsonb),
    'dealmaker', coalesce((select jsonb_agg(s.nama order by s.nama) from staf s where s.peran = 'dealmaker' and s.aktif), '[]'::jsonb),
    'aftersales', coalesce((select jsonb_agg(s.nama order by s.nama) from staf s where s.peran = 'aftersales' and s.aktif), '[]'::jsonb),
    'medsos', coalesce((select jsonb_agg(s.nama order by s.nama) from staf s where s.peran = 'medsos' and s.aktif), '[]'::jsonb));
end $function$;

-- Daftar lewat link berkode. Admin Medsos otomatis berjadwal fleksibel (bukan sesi tetap).
create or replace function public.tim_gabung(p_peran text, p_kode text, p_nama text, p_wa text default null)
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  nm text := btrim(coalesce(p_nama, ''));
  wa text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
  lama record;
  urut int;
begin
  if me = '' then raise exception 'Silakan masuk dulu'; end if;
  if public.staf_owner(me) then raise exception 'Akun Pembina tidak perlu mendaftar sebagai tim'; end if;
  if not public.tim_cek_kode(p_peran, p_kode) then raise exception 'Link pendaftaran tidak berlaku. Minta link terbaru ke Pembina.'; end if;
  select * into lama from staf where email = me;
  if found and lama.peran <> p_peran then
    raise exception 'Akun ini sudah terdaftar sebagai %. Hubungi Pembina bila perlu dipindah.', lama.peran;
  end if;
  if nm = '' then nm := coalesce(lama.nama, split_part(me, '@', 1)); end if;
  if wa like '0%' then wa := '62' || substr(wa, 2); end if;

  if not found then
    select coalesce(max(urutan), 0) + 1 into urut from staf;
    if p_peran = 'medsos' then
      insert into staf (email, nama, peran, aktif, urutan, pakai_sesi, jadwal_fleksibel, mulai_absen)
      values (me, nm, p_peran, true, urut, false, true, public.hari_ini_wib());
    else
      insert into staf (email, nama, peran, aktif, urutan, pakai_sesi) values (me, nm, p_peran, true, urut, true);
    end if;
  end if;

  if p_peran = 'dealmaker' then
    select coalesce(max(urutan), 0) + 1 into urut from deal_maker_pic;
    insert into deal_maker_pic (email, nama, wa, aktif, urutan, terima_lead)
    values (me, nm, nullif(wa, ''), true, urut, false)
    on conflict (email) do update set aktif = true, wa = coalesce(excluded.wa, deal_maker_pic.wa);
  end if;

  return jsonb_build_object('peran', p_peran, 'nama', nm,
    'tujuan', case when p_peran = 'dealmaker' then 'admin.html' when p_peran = 'aftersales' then 'admin.html#tugas' else 'hrd.html' end);
end $function$;

-- Undangan pribadi (sekali pakai) ikut mengenal peran medsos.
create or replace function public._tim_jadikan_staf(me text, p_peran text, p_nama text, p_wa text)
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare lama record; ada boolean; urut int; nm text := btrim(coalesce(p_nama, '')); wa text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
begin
  select * into lama from staf where email = me;
  ada := found;
  if ada and lama.peran <> p_peran then
    raise exception 'Akun ini sudah terdaftar sebagai %. Hubungi Pembina bila perlu dipindah.', lama.peran;
  end if;
  if exists (select 1 from pengajar where lower(email) = me) then
    raise exception 'Akun ini sudah terdaftar sebagai guru. Pakai email lain.';
  end if;
  if nm = '' then nm := coalesce(case when ada then lama.nama end, split_part(me, '@', 1)); end if;
  if wa like '0%' then wa := '62' || substr(wa, 2); end if;
  if not ada then
    select coalesce(max(urutan), 0) + 1 into urut from staf;
    if p_peran = 'medsos' then
      insert into staf (email, nama, peran, aktif, urutan, pakai_sesi, jadwal_fleksibel, mulai_absen)
      values (me, nm, p_peran, true, urut, false, true, public.hari_ini_wib());
    else
      insert into staf (email, nama, peran, aktif, urutan, pakai_sesi) values (me, nm, p_peran, true, urut, true);
    end if;
  end if;
  if p_peran = 'dealmaker' then
    select coalesce(max(urutan), 0) + 1 into urut from deal_maker_pic;
    insert into deal_maker_pic (email, nama, wa, aktif, urutan, terima_lead)
    values (me, nm, nullif(wa, ''), true, urut, false)
    on conflict (email) do update set aktif = true, wa = coalesce(excluded.wa, deal_maker_pic.wa);
  end if;
  return jsonb_build_object('peran', p_peran, 'nama', nm,
    'tujuan', case when p_peran = 'dealmaker' then 'admin.html' else 'hrd.html' end);
end $function$;

-- Satu kali: buat kode link Admin Medsos
insert into public.tim_undangan (peran, kode) values ('medsos', public.tim_kode_baru()) on conflict (peran) do nothing;
