-- Notifikasi admin per penerima. Jalankan sekali di Supabase → SQL Editor.
--
-- Aturan:
--  * Setiap notifikasi punya penerima (kolom penerima = email admin).
--    - Pendaftar baru dan pembayaran masuk: diarahkan ke PIC Deal Maker pada pendaftaran.
--    - Permintaan dan lainnya: diarahkan ke After Sales.
--  * Admin hanya melihat notifikasi miliknya. Owner melihat semua, dengan label penerima.
--  * Status sudah dibaca dicatat per admin (tabel notifikasi_admin_baca), sehingga
--    membuka notifikasi milik orang lain tidak mengubah statusnya.
--  * Admin yang diizinkan: owner, After Sales, dan semua PIC Deal Maker yang aktif.

-- 0. Helper: mengembalikan email admin yang sedang login, atau null jika bukan admin.
create or replace function public.notifikasi_admin_saya()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare v text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if v = 'abdulaziez.nashir@gmail.com'
     or v = 'mahkota.to3@gmail.com'
     or exists (select 1 from public.deal_maker_pic d where lower(d.email) = v and d.aktif) then
    return v;
  end if;
  return null;
end;
$$;

revoke all on function public.notifikasi_admin_saya() from public, anon;
grant execute on function public.notifikasi_admin_saya() to authenticated;

-- 1. Kolom penerima dan tabel status baca per admin.
alter table public.notifikasi_admin add column if not exists penerima text;
create index if not exists notifikasi_admin_penerima_idx on public.notifikasi_admin (penerima);

create table if not exists public.notifikasi_admin_baca (
  notif_id    bigint not null references public.notifikasi_admin(id) on delete cascade,
  admin_email text not null,
  dibaca_at   timestamptz not null default now(),
  primary key (notif_id, admin_email)
);
alter table public.notifikasi_admin_baca enable row level security;
revoke all on public.notifikasi_admin_baca from public, anon, authenticated;

-- 2. Isi penerima untuk data lama.
update public.notifikasi_admin na
   set penerima = lower(p.dealmaker_email)
  from public.pendaftaran p
 where na.penerima is null
   and na.jenis in ('pendaftar_baru', 'pembayaran_masuk')
   and na.rujukan ~ '^[0-9]+$'
   and p.id = na.rujukan::bigint
   and p.dealmaker_email is not null;

update public.notifikasi_admin
   set penerima = 'mahkota.to3@gmail.com'
 where penerima is null;

-- 3. Salin status baca lama ke tabel baru (untuk penerima dan owner).
insert into public.notifikasi_admin_baca (notif_id, admin_email, dibaca_at)
select id, lower(penerima), dibaca_at
  from public.notifikasi_admin
 where dibaca_at is not null
on conflict do nothing;

insert into public.notifikasi_admin_baca (notif_id, admin_email, dibaca_at)
select id, 'abdulaziez.nashir@gmail.com', dibaca_at
  from public.notifikasi_admin
 where dibaca_at is not null
on conflict do nothing;

-- 4. Trigger pembuat notifikasi: isi penerima.
create or replace function public.trg_notif_pendaftar_baru()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values ('pendaftar_baru', 'Pendaftar baru',
          coalesce(new.nama, '(tanpa nama)') || coalesce(' · ' || new.kelas, ''),
          new.id::text,
          lower(coalesce(new.dealmaker_email, 'mahkota.to3@gmail.com')));
  return new;
end;
$$;

create or replace function public.trg_notif_pembayaran()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values ('pembayaran_masuk', 'Pembayaran masuk',
          coalesce(new.nama, '(tanpa nama)') || coalesce(' · ' || new.kelas, '')
          || coalesce(' · ' || new.durasi::text || ' bulan', ''),
          new.id::text,
          lower(coalesce(new.dealmaker_email, 'mahkota.to3@gmail.com')));
  return new;
end;
$$;

create or replace function public.trg_notif_permintaan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare judul text;
begin
  judul := case TG_TABLE_NAME
    when 'permintaan_keluar' then 'Permintaan keluar'
    when 'permintaan_ganti' then 'Permintaan ganti pengajar'
    when 'usulan_jadwal' then 'Usulan jadwal'
    when 'pengajuan_ustadz' then 'Pengajuan ustadz'
    when 'klaim_garansi' then 'Klaim garansi'
    when 'perubahan_jadwal' then 'Perubahan jadwal'
    else 'Permintaan baru' end;
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values (TG_TABLE_NAME, judul,
          coalesce(to_jsonb(new)->>'peserta_email', to_jsonb(new)->>'email', ''),
          to_jsonb(new)->>'id',
          'mahkota.to3@gmail.com');
  return new;
end;
$$;

-- 5. RPC untuk admin. Tanda tangan admin_daftar_notifikasi berubah (ada kolom penerima), jadi di-drop dulu.
drop function if exists public.admin_daftar_notifikasi(integer);

create function public.admin_daftar_notifikasi(p_limit integer default 100)
returns table (
  id bigint, jenis text, judul text, isi text, rujukan text,
  dibuat_at timestamptz, dibaca_at timestamptz, penerima text
)
language plpgsql
security definer
set search_path = public
as $$
declare v text := public.notifikasi_admin_saya();
begin
  if v is null then
    raise exception 'Hanya admin yang boleh membuka notifikasi';
  end if;
  return query
  select n.id, n.jenis, n.judul, n.isi, n.rujukan, n.dibuat_at, b.dibaca_at, n.penerima
    from public.notifikasi_admin n
    left join public.notifikasi_admin_baca b
      on b.notif_id = n.id and b.admin_email = v
   where v = 'abdulaziez.nashir@gmail.com' or lower(n.penerima) = v
   order by n.dibuat_at desc
   limit p_limit;
end;
$$;

create or replace function public.admin_jumlah_notifikasi_belum_dibaca()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v text := public.notifikasi_admin_saya();
begin
  if v is null then
    raise exception 'Hanya admin yang boleh membuka notifikasi';
  end if;
  return (
    select count(*)::integer
      from public.notifikasi_admin n
     where (v = 'abdulaziez.nashir@gmail.com' or lower(n.penerima) = v)
       and not exists (
         select 1 from public.notifikasi_admin_baca b
          where b.notif_id = n.id and b.admin_email = v
       )
  );
end;
$$;

create or replace function public.admin_tandai_notifikasi_dibaca(p_id bigint default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v text := public.notifikasi_admin_saya();
  n integer;
begin
  if v is null then
    raise exception 'Hanya admin yang boleh menandai notifikasi';
  end if;
  insert into public.notifikasi_admin_baca (notif_id, admin_email)
  select x.id, v
    from public.notifikasi_admin x
   where (v = 'abdulaziez.nashir@gmail.com' or lower(x.penerima) = v)
     and (p_id is null or x.id = p_id)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.admin_daftar_notifikasi(integer) from public, anon;
revoke all on function public.admin_jumlah_notifikasi_belum_dibaca() from public, anon;
revoke all on function public.admin_tandai_notifikasi_dibaca(bigint) from public, anon;
grant execute on function public.admin_daftar_notifikasi(integer) to authenticated;
grant execute on function public.admin_jumlah_notifikasi_belum_dibaca() to authenticated;
grant execute on function public.admin_tandai_notifikasi_dibaca(bigint) to authenticated;
