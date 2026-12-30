-- Lapor bug dari dalam aplikasi: tabel laporan, penyimpanan screenshot (tertutup), dan fungsinya.
-- Tabel tidak bisa dibaca langsung; semua lewat fungsi. Screenshot hanya bisa dibuka pelapor dan Owner.
create table if not exists public.laporan_bug (
  id bigint generated always as identity primary key,
  email text not null,
  nama text not null default '',
  peran text not null default '',
  halaman text not null default '',
  catatan text not null,
  harapan text not null default '',
  info jsonb not null default '{}'::jsonb,
  gambar text,
  status text not null default 'baru' check (status in ('baru','dikerjakan','selesai','bukan_bug')),
  balasan text not null default '',
  dibuat_at timestamptz not null default now(),
  diubah_at timestamptz not null default now()
);
create index if not exists laporan_bug_email on public.laporan_bug (email, dibuat_at desc);
alter table public.laporan_bug enable row level security;
revoke all on public.laporan_bug from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('laporan-bug', 'laporan-bug', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- Batas unggah: 30 gambar per orang per 24 jam, supaya penyimpanan tidak bisa dibanjiri.
create or replace function public._boleh_unggah_laporan(p_path text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce(auth.jwt() ->> 'email', '') <> ''
     and (storage.foldername(p_path))[1] = lower(auth.jwt() ->> 'email')
     and (select count(*) from storage.objects o where o.bucket_id = 'laporan-bug'
            and o.name like replace(replace(lower(auth.jwt() ->> 'email'), '_', '\_'), '%', '\%') || '/%'
            and o.created_at > now() - interval '24 hours') < 30
$$;

drop policy if exists laporan_bug_unggah on storage.objects;
create policy laporan_bug_unggah on storage.objects for insert to authenticated
  with check (bucket_id = 'laporan-bug' and public._boleh_unggah_laporan(name));
drop policy if exists laporan_bug_baca on storage.objects;
create policy laporan_bug_baca on storage.objects for select to authenticated
  using (bucket_id = 'laporan-bug' and (public.staf_owner(auth.jwt() ->> 'email')
         or (storage.foldername(name))[1] = lower(coalesce(auth.jwt() ->> 'email', ''))));

create or replace function public.lapor_bug_kirim(p_catatan text, p_harapan text, p_halaman text, p_info jsonb, p_gambar text)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_nama text; v_peran text; v_id bigint;
begin
  if v_email = '' then raise exception 'Masuk dulu untuk melaporkan.'; end if;
  if length(btrim(coalesce(p_catatan, ''))) < 5 then raise exception 'Tulis dulu apa yang terjadi (minimal 5 huruf).'; end if;
  if length(coalesce(p_info, '{}'::jsonb)::text) > 6000 then p_info := '{}'::jsonb; end if;
  if p_gambar is not null and (split_part(p_gambar, '/', 1) <> v_email
     or not exists (select 1 from storage.objects o where o.bucket_id = 'laporan-bug' and o.name = p_gambar)) then
    raise exception 'Gambar belum terunggah. Coba kirim lagi.';
  end if;
  if (select count(*) from laporan_bug where email = v_email and dibuat_at > now() - interval '24 hours') >= 20 then
    raise exception 'Sudah 20 laporan hari ini. Lanjutkan besok, atau hubungi admin bila mendesak.';
  end if;

  if public.staf_owner(v_email) then v_peran := 'owner'; end if;
  if v_nama is null then select s.nama into v_nama from staf s where lower(s.email) = v_email limit 1;
    if v_nama is not null then v_peran := coalesce(v_peran, 'tim'); end if; end if;
  if v_nama is null then select g.nama into v_nama from pengajar g where lower(g.email) = v_email limit 1;
    if v_nama is not null then v_peran := coalesce(v_peran, 'pengajar'); end if; end if;

  insert into laporan_bug (email, nama, peran, halaman, catatan, harapan, info, gambar)
  values (v_email, coalesce(v_nama, ''), coalesce(v_peran, 'pengguna'), left(coalesce(p_halaman, ''), 200),
          left(btrim(p_catatan), 2000), left(btrim(coalesce(p_harapan, '')), 1000), coalesce(p_info, '{}'::jsonb), p_gambar)
  returning id into v_id;

  if not public.staf_owner(v_email) then
    insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
    values ('laporan_bug', 'Laporan bug: ' || coalesce(nullif(v_nama, ''), v_email), left(btrim(p_catatan), 140), v_id::text,
            'abdulaziez.nashir@gmail.com', '/admin?laporan=1');
  end if;
  return v_id;
end $$;

-- Owner melihat semua laporan; yang lain hanya laporannya sendiri.
create or replace function public.lapor_bug_daftar()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_owner boolean;
begin
  if v_email = '' then raise exception 'Masuk dulu.'; end if;
  v_owner := public.staf_owner(v_email);
  return jsonb_build_object('owner', v_owner, 'laporan', (select coalesce(jsonb_agg(to_jsonb(x) order by x.dibuat_at desc), '[]'::jsonb)
    from (select * from laporan_bug l where v_owner or l.email = v_email
           order by (l.status in ('selesai','bukan_bug')), l.dibuat_at desc limit 100) x));
end $$;

create or replace function public.lapor_bug_ubah(p_id bigint, p_status text, p_balasan text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Khusus Owner.'; end if;
  update laporan_bug set status = p_status, balasan = left(btrim(coalesce(p_balasan, '')), 1000), diubah_at = now() where id = p_id;
  if not found then raise exception 'Laporan tidak ditemukan.'; end if;
end $$;

revoke all on function public._boleh_unggah_laporan(text), public.lapor_bug_kirim(text,text,text,jsonb,text),
  public.lapor_bug_daftar(), public.lapor_bug_ubah(bigint,text,text) from public, anon;
grant execute on function public._boleh_unggah_laporan(text), public.lapor_bug_kirim(text,text,text,jsonb,text),
  public.lapor_bug_daftar(), public.lapor_bug_ubah(bigint,text,text) to authenticated;
