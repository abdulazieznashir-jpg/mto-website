-- Bonus rapat dibayar per orang lewat halaman Keuangan (Finance/Pembina), supaya tidak ada yang terbayar dua kali.
alter table public.rapat_hadir add column if not exists dibayar_tgl date, add column if not exists dibayar_oleh text;
update public.rapat_hadir h set dibayar_tgl = r.dibayar_tgl from public.rapat r where r.id = h.rapat_id and r.dibayar_tgl is not null and h.dibayar_tgl is null;

create or replace function public.keu_rapat_daftar() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'tanggal', r.tanggal, 'gelombang', r.gelombang, 'kelompok', r.kelompok, 'status', r.status, 'tarif', r.tarif,
      'hadir', (select coalesce(jsonb_agg(jsonb_build_object('email', lower(h.email), 'nama', g.nama, 'dibayar_tgl', h.dibayar_tgl) order by g.nama), '[]')
                from rapat_hadir h join pengajar g on g.email = h.email where h.rapat_id = r.id)) order by r.tanggal desc, r.id desc), '[]') from rapat r);
end $$;

-- p_tgl null = batalkan tanda. Menandai orang yang sudah ditandai ditolak.
create or replace function public.keu_rapat_bayar(p_id bigint, p_email text, p_tgl date) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  if p_tgl > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal transfer tidak boleh di masa depan.'; end if;
  perform 1 from rapat where id = p_id and status = 'disetujui' for update;
  if not found then raise exception 'Rapat ini belum disetujui Pembina.'; end if;
  update rapat_hadir set dibayar_tgl = p_tgl, dibayar_oleh = case when p_tgl is not null then lower(auth.jwt() ->> 'email') end
    where rapat_id = p_id and lower(email) = lower(p_email) and (dibayar_tgl is null) = (p_tgl is not null);
  if not found then raise exception 'Data sudah berubah. Muat ulang halaman, lalu periksa lagi.'; end if;
  update rapat set dibayar_tgl = case when exists (select 1 from rapat_hadir where rapat_id = p_id and dibayar_tgl is null) then null
    else (select max(dibayar_tgl) from rapat_hadir where rapat_id = p_id) end where id = p_id;
end $$;

-- Menyetujui / membatalkan persetujuan: tidak boleh dibatalkan bila sudah ada satu orang pun yang dibayar.
create or replace function public.rapat_setujui(p_id bigint, p_ya boolean, p_diubah timestamptz default null) returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Pembina yang bisa menyetujui.'; end if;
  if p_ya then
    update rapat set status = 'disetujui', disetujui_at = now() where id = p_id and status = 'draf' and (p_diubah is null or diubah_at = p_diubah);
    if not found then raise exception 'Data rapat sudah berubah. Muat ulang lalu periksa lagi.'; end if;
  else
    perform 1 from rapat where id = p_id for update;
    if exists (select 1 from rapat_hadir where rapat_id = p_id and dibayar_tgl is not null) then raise exception 'Sudah ada yang ditandai dibayar di Keuangan; batalkan tandanya dulu.'; end if;
    update rapat set status = 'draf', disetujui_at = null where id = p_id;
    if not found then raise exception 'Rapat tidak ditemukan.'; end if;
  end if;
end $$;

-- Pembayaran hanya lewat keu_rapat_bayar.
revoke execute on function public.rapat_bayar(bigint, date) from public, anon, authenticated;

create or replace function public.rapat_data() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare a text := public.rapat_akses();
begin
  if a is null then raise exception 'Akses khusus HRD yang mengisi rapat dan Pembina.'; end if;
  return jsonb_build_object('akses', a, 'pembina', public.staf_owner(auth.jwt() ->> 'email'),
    'pengajar', (select coalesce(jsonb_agg(jsonb_build_object('email', lower(g.email), 'nama', g.nama, 'kelompok', g.jenis_kelamin, 'aktif', g.aktif) order by g.nama), '[]') from pengajar g
      where position(g.jenis_kelamin in a) > 0 and (g.aktif or exists (select 1 from rapat_hadir h where h.email = g.email) or exists (select 1 from keluhan k where k.pengajar_email = g.email))),
    'rapat', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('hadir', (select coalesce(jsonb_agg(lower(h.email)), '[]') from rapat_hadir h where h.rapat_id = r.id),
        'terbayar', (select count(*) from rapat_hadir h where h.rapat_id = r.id and h.dibayar_tgl is not null)) order by r.tanggal desc, r.gelombang), '[]') from rapat r where position(r.kelompok in a) > 0),
    'keluhan', (select coalesce(jsonb_agg(to_jsonb(k) || jsonb_build_object('pengajar_email', lower(k.pengajar_email)) order by (k.status = 'selesai'), k.tenggat nulls last, k.id desc), '[]') from keluhan k where position(k.kelompok in a) > 0));
end $$;

-- Pengajar melihat tanggal bayar miliknya sendiri.
create or replace function public.guru_rapat(p_lihat text default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare em text := public._email_lihat(p_lihat); jk text;
begin
  select jenis_kelamin into jk from pengajar where lower(email) = em;
  if not found then raise exception 'Akses khusus pengajar.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('tanggal', r.tanggal, 'gelombang', r.gelombang, 'evaluasi', r.evaluasi, 'tarif', r.tarif,
      'dibayar_tgl', (select h.dibayar_tgl from rapat_hadir h where h.rapat_id = r.id and lower(h.email) = em),
      'hadir', exists (select 1 from rapat_hadir h where h.rapat_id = r.id and lower(h.email) = em)) order by r.tanggal desc), '[]')
    from rapat r where r.kelompok = jk and r.status = 'disetujui');
end $$;

revoke execute on function public.keu_rapat_daftar(), public.keu_rapat_bayar(bigint, text, date) from public, anon;
grant execute on function public.keu_rapat_daftar(), public.keu_rapat_bayar(bigint, text, date) to authenticated;
