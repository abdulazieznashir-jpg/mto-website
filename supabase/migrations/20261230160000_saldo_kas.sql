-- Saldo kas per rekening dan catatan "Diambil Pembina". Hanya Pembina yang boleh membaca dan mengubah.
create table if not exists public.kas_rekening (
  id int generated always as identity primary key, nama text not null unique, urut int not null default 100, aktif boolean not null default true);
create table if not exists public.kas_saldo (
  rekening_id int not null references public.kas_rekening(id), tanggal date not null, saldo bigint not null check (saldo >= 0),
  diubah_at timestamptz not null default now(), primary key (rekening_id, tanggal));
create table if not exists public.kas_ambil (
  id int generated always as identity primary key, tanggal date not null, jumlah bigint not null check (jumlah > 0),
  rekening_id int references public.kas_rekening(id), catatan text, dibuat_at timestamptz not null default now(), dihapus_at timestamptz);
alter table public.kas_rekening enable row level security;
alter table public.kas_saldo enable row level security;
alter table public.kas_ambil enable row level security;
revoke all on public.kas_rekening, public.kas_saldo, public.kas_ambil from public, anon, authenticated;
insert into public.kas_rekening (nama, urut) values ('BSI', 1), ('Mandiri', 2), ('BRI', 3), ('BCA Syariah', 4), ('GoPay', 5) on conflict (nama) do nothing;

create or replace function public._kas_pembina() returns void
language plpgsql stable set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina yang boleh membuka saldo kas'; end if;
end $$;

create or replace function public.kas_ringkas() returns json
language plpgsql security definer set search_path to 'public' as $$
declare hari date := (now() at time zone 'Asia/Jakarta')::date; m date; a date; b jsonb; lalu jsonb; titip bigint; r json; am json;
begin
  perform public._kas_pembina();
  m := (date_trunc('month', hari - 9) + interval '9 days')::date;
  a := (m + interval '1 month')::date - 1;
  b := public._owner_biaya(m, a)::jsonb;
  lalu := public._owner_biaya((m - interval '1 month')::date, m - 1)::jsonb;
  titip := (public.owner_kewajiban((m - interval '1 month')::date, m - 1) ->> 'titipan')::bigint;
  select coalesce(json_agg(json_build_object('id', k.id, 'nama', k.nama, 'saldo', s.saldo, 'tanggal', s.tanggal) order by k.urut, k.id), '[]') into r
  from kas_rekening k
  left join lateral (select saldo, tanggal from kas_saldo where rekening_id = k.id order by tanggal desc limit 1) s on true
  where k.aktif;
  select json_build_object(
    'siklus', coalesce(sum(x.jumlah) filter (where x.tanggal between m and a), 0),
    'lalu', coalesce(sum(x.jumlah) filter (where x.tanggal between (m - interval '1 month')::date and m - 1), 0),
    'rinci', coalesce(json_agg(json_build_object('id', x.id, 'tanggal', x.tanggal, 'jumlah', x.jumlah, 'rekening', k.nama, 'catatan', x.catatan) order by x.tanggal desc, x.id desc)
             filter (where x.tanggal >= (m - interval '1 month')::date), '[]'))
  into am from kas_ambil x left join kas_rekening k on k.id = x.rekening_id where x.dihapus_at is null;
  return json_build_object('mulai', m, 'akhir', a, 'hari_ini', hari, 'rekening', r, 'ambil', am,
    'kewajiban', json_build_object('honor', coalesce((b ->> 'guru_belum')::bigint, 0) + coalesce((lalu ->> 'guru_belum')::bigint, 0), 'tim', coalesce((b ->> 'tim_sistem')::bigint, 0), 'titipan', coalesce(titip, 0)));
end $$;

create or replace function public.kas_saldo_simpan(p_rekening int, p_saldo bigint) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._kas_pembina();
  insert into kas_saldo (rekening_id, tanggal, saldo) values (p_rekening, (now() at time zone 'Asia/Jakarta')::date, p_saldo)
  on conflict (rekening_id, tanggal) do update set saldo = excluded.saldo, diubah_at = now();
end $$;

create or replace function public.kas_rekening_atur(p_nama text, p_aktif boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
declare n text := left(btrim(coalesce(p_nama, '')), 40);
begin
  perform public._kas_pembina();
  if n = '' then raise exception 'Nama rekening belum diisi'; end if;
  insert into kas_rekening (nama, aktif) values (n, p_aktif) on conflict (nama) do update set aktif = excluded.aktif;
end $$;

create or replace function public.kas_ambil_simpan(p_tanggal date, p_jumlah bigint, p_rekening int default null, p_catatan text default null) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._kas_pembina();
  if p_tanggal is null or p_tanggal > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal belum valid'; end if;
  insert into kas_ambil (tanggal, jumlah, rekening_id, catatan) values (p_tanggal, p_jumlah, p_rekening, nullif(left(btrim(coalesce(p_catatan, '')), 200), ''));
end $$;

create or replace function public.kas_ambil_hapus(p_id int) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._kas_pembina();
  update kas_ambil set dihapus_at = now() where id = p_id and dihapus_at is null;
end $$;

revoke all on function public._kas_pembina(), public.kas_ringkas(), public.kas_saldo_simpan(int, bigint), public.kas_rekening_atur(text, boolean),
  public.kas_ambil_simpan(date, bigint, int, text), public.kas_ambil_hapus(int) from public, anon;
revoke all on function public._kas_pembina() from authenticated;
grant execute on function public.kas_ringkas(), public.kas_saldo_simpan(int, bigint), public.kas_rekening_atur(text, boolean),
  public.kas_ambil_simpan(date, bigint, int, text), public.kas_ambil_hapus(int) to authenticated;
