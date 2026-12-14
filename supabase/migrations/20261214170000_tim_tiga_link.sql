-- Tim: tiga link tetap (guru, HRD, deal maker), tanpa undangan pribadi.
update tim_undangan set aktif = true where peran in ('hrd', 'dealmaker', 'guru');

create or replace function public.tim_anggota()
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina'; end if;
  return jsonb_build_object(
    'guru', coalesce((select jsonb_agg(g.nama order by g.nama) from pengajar g where g.aktif
        and exists (select 1 from auth.users a where lower(a.email) = lower(g.email))), '[]'::jsonb),
    'guru_total', (select count(*) from pengajar g where g.aktif),
    'hrd', coalesce((select jsonb_agg(s.nama order by s.nama) from staf s where s.peran = 'hrd' and s.aktif), '[]'::jsonb),
    'dealmaker', coalesce((select jsonb_agg(s.nama order by s.nama) from staf s where s.peran = 'dealmaker' and s.aktif), '[]'::jsonb));
end $$;
grant execute on function public.tim_anggota() to authenticated;

-- Nama pengajar di daftar pendaftaran diberi sebutan Ustadz/Ustadzah menurut jenis kelamin.
create or replace function public._nama_sebutan(p_nama text, p_jk text)
returns text language sql immutable as $f$
  select case when btrim(p_nama) ~* '^(ustadz|ustadzah|ustazah|ustaz|ust\.?)\M' then btrim(p_nama)
              when p_jk = 'P' then 'Ustadzah ' || btrim(p_nama)
              else 'Ustadz ' || btrim(p_nama) end $f$;

create or replace function public.guru_nama_daftar()
returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('kunci', x.kunci, 'nama', public._nama_sebutan(x.nama, x.jk)) order by lower(regexp_replace(x.nama, '^(ustadzah|ustadz|ustazah|ustaz|ummi|umi)\s+', '', 'i'))), '[]'::jsonb)
  from (select b.kunci, b.nama, g.jenis_kelamin jk from public.guru_belum_akun() b join pengajar g on lower(g.email) = lower(b.email)) x;
$f$;

create or replace function public.tim_guru_nama(p_kode text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
begin
  if not public.tim_cek_kode('guru', p_kode) then return '[]'::jsonb; end if;
  return public.guru_nama_daftar();
end $f$;

-- Admin Deal Maker (Rahadi) boleh melihat tampilan guru (hanya baca).
create or replace function public._boleh_lihat_guru(p_email text) returns boolean
language sql stable security definer set search_path to 'public' as $f$
  select public.staf_owner(p_email)
      or exists (select 1 from staf where lower(email) = lower(coalesce(p_email,'')) and peran = 'dealmaker' and aktif
                 and lower(email) = 'mahkota.to15@gmail.com');
$f$;
-- _email_lihat memakai _boleh_lihat_guru; guru_koreksi_sesi dan guru_set_jam_kosong menolak p_lihat selain Pembina
-- (diterapkan langsung ke database lewat patch fungsi).
