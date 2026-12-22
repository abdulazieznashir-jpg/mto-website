-- Akun guru baru tidak lagi tersambung otomatis lewat nama: menunggu persetujuan Owner (halaman Tim).
-- Email buatan (@mto.local) tidak boleh dipakai membuat akun login, supaya data pengajar yang belum punya akun
-- tidak bisa diambil dengan menebak email-nya.

create or replace function public._guru_ajukan(me text, ge text, nm text)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare k guru_klaim;
begin
  select * into k from guru_klaim where email = me;
  if found and k.guru_email = ge and k.status in ('menunggu', 'ditolak') then
    return jsonb_build_object('status', k.status, 'nama', k.nama);
  end if;
  insert into guru_klaim (email, guru_email, nama, status) values (me, ge, nm, 'menunggu')
  on conflict (email) do update set guru_email = excluded.guru_email, nama = excluded.nama, status = 'menunggu', dibuat_at = now(), diputus_at = null;
  delete from guru_belum_cocok where email = me;
  insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('akun_guru', 'Akun guru menunggu persetujuan', me || ' mendaftar sebagai ' || nm, me, 'abdulaziez.nashir@gmail.com', '/tim');
  return jsonb_build_object('status', 'menunggu', 'nama', nm);
end $f$;
revoke all on function public._guru_ajukan(text, text, text) from public, anon, authenticated;

create or replace function public.guru_klaim_otomatis(p_nama text)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare me text := lower(coalesce(auth.jwt() ->> 'email','')); n text := public._nama_norm(p_nama); nt text[]; ge text; nm text; jml int;
begin
  if me = '' then raise exception 'Silakan masuk dulu'; end if;
  select nama into nm from pengajar where lower(email) = me;
  if found then return jsonb_build_object('status','tersambung','nama',nm,'tujuan','profil.html'); end if;
  if public.staf_owner(me) or exists (select 1 from staf where email = me) then
    raise exception 'Akun ini sudah terdaftar sebagai tim. Pakai email lain untuk akun guru.';
  end if;
  nt := regexp_split_to_array(n, '\s+');
  if n <> '' then
    select count(*), min(b.email), min(b.nama) into jml, ge, nm from public.guru_belum_akun() b
     where public._nama_norm(b.nama) = n;
    if jml = 0 and array_length(nt,1) >= 2 then
      select count(*), min(b.email), min(b.nama) into jml, ge, nm from public.guru_belum_akun() b
       where regexp_split_to_array(public._nama_norm(b.nama), '\s+') @> nt
          or (array_length(regexp_split_to_array(public._nama_norm(b.nama), '\s+'),1) >= 2 and nt @> regexp_split_to_array(public._nama_norm(b.nama), '\s+'));
    end if;
  else jml := 0; end if;
  if jml = 1 then return public._guru_ajukan(me, ge, nm); end if;
  insert into guru_belum_cocok (email, nama) values (me, left(coalesce(nullif(btrim(p_nama),''),'(tanpa nama)'), 120))
  on conflict (email) do update set nama = excluded.nama, dibuat_at = now();
  return jsonb_build_object('status','belum_cocok','nama', p_nama);
end $f$;

create or replace function public.guru_klaim_ajukan(p_kunci text)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); ge text; nm text;
begin
  if me = '' then raise exception 'Silakan masuk dulu'; end if;
  select nama into nm from pengajar where lower(email) = me;
  if found then return jsonb_build_object('status', 'tersambung', 'nama', nm, 'tujuan', 'profil.html'); end if;
  if public.staf_owner(me) or exists (select 1 from staf where email = me) then
    raise exception 'Akun ini sudah terdaftar sebagai tim. Pakai email lain untuk akun guru.';
  end if;
  select b.email, b.nama into ge, nm from public.guru_belum_akun() b where b.kunci = p_kunci;
  if ge is null then raise exception 'Nama guru tidak ditemukan atau sudah punya akun. Hubungi admin.'; end if;
  return public._guru_ajukan(me, ge, nm);
end $f$;

create or replace function public._tolak_email_buatan()
returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if lower(coalesce(new.email, '')) like '%mto.local' then
    raise exception 'Email ini tidak bisa dipakai. Gunakan email asli Anda.';
  end if;
  return new;
end $f$;
drop trigger if exists tolak_email_buatan on auth.users;
create trigger tolak_email_buatan before insert or update of email on auth.users
  for each row execute function public._tolak_email_buatan();
