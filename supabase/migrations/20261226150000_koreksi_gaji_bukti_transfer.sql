-- Koreksi gaji pengajar + bukti transfer.
-- Guru mengajukan koreksi (kurang berapa, karena apa). Finance/Pembina membayar, melampirkan bukti, atau menolak dengan alasan.
-- Tabel hanya bisa diakses lewat fungsi SECURITY DEFINER (RLS aktif tanpa policy). Berkas bukti ada di bucket privat.

create table if not exists public.koreksi_gaji (
  id bigserial primary key,
  pengajar_email text not null references public.pengajar(email) on update cascade on delete cascade,
  periode text not null,
  gelombang text not null,
  kategori text not null check (kategori in ('murid_kurang', 'tarif_salah', 'pertemuan', 'bonus', 'belum_masuk', 'lainnya')),
  selisih integer check (selisih is null or (selisih > 0 and selisih <= 20000000)),
  alasan text not null check (char_length(alasan) between 5 and 600),
  status text not null default 'diajukan' check (status in ('diajukan', 'dibayar', 'ditolak')),
  jawaban text check (jawaban is null or char_length(jawaban) <= 600),
  dibayar_tgl date,
  diajukan_oleh text not null,
  dibuat_at timestamptz not null default now(),
  diubah_at timestamptz not null default now()
);

create table if not exists public.mukafaah_bukti (
  id bigserial primary key,
  pengajar_email text not null references public.pengajar(email) on update cascade on delete cascade,
  periode text not null,
  gelombang text not null,
  path text not null unique,
  koreksi_id bigint references public.koreksi_gaji(id) on delete set null,
  diunggah_oleh text not null,
  dibuat_at timestamptz not null default now()
);

create index if not exists koreksi_gaji_guru on public.koreksi_gaji (pengajar_email);
create index if not exists mukafaah_bukti_guru on public.mukafaah_bukti (pengajar_email, periode, gelombang);

alter table public.koreksi_gaji enable row level security;
alter table public.mukafaah_bukti enable row level security;
revoke all on public.koreksi_gaji, public.mukafaah_bukti from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bukti-gaji', 'bukti-gaji', false, 6291456, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

-- Guru hanya boleh membuka berkas yang tercatat atas namanya; Finance/Pembina boleh semua.
create or replace function public._boleh_lihat_bukti_gaji(p_path text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public._boleh_keuangan()
      or exists (select 1 from public.mukafaah_bukti b where b.path = p_path and lower(b.pengajar_email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

drop policy if exists bukti_gaji_baca on storage.objects;
create policy bukti_gaji_baca on storage.objects for select to authenticated
  using (bucket_id = 'bukti-gaji' and public._boleh_lihat_bukti_gaji(name));
drop policy if exists bukti_gaji_unggah on storage.objects;
create policy bukti_gaji_unggah on storage.objects for insert to authenticated
  with check (bucket_id = 'bukti-gaji' and public._boleh_keuangan());
drop policy if exists bukti_gaji_hapus on storage.objects;
create policy bukti_gaji_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'bukti-gaji' and public._boleh_keuangan());

create or replace function public._notif_koreksi_keuangan(p_nama text, p_isi text, p_id bigint)
returns void language sql security definer set search_path to 'public' as $$
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  select 'koreksi_gaji', 'Koreksi gaji: ' || p_nama, p_isi, p_id::text, x.email, '/keuangan#koreksi'
    from (select 'abdulaziez.nashir@gmail.com' as email
          union select lower(a.email) from public.akses_tambahan a where a.akses = 'finance' and a.aktif) x;
$$;

create or replace function public._koreksi_tambah(p_email text, p_periode text, p_gel text, p_kategori text, p_selisih integer, p_alasan text, p_oleh text)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare v_email text; v_nama text; v_gel text := upper(coalesce(p_gel, 'G1')); v_id bigint;
begin
  select email, nama into v_email, v_nama from pengajar where lower(email) = lower(p_email);
  if v_email is null then raise exception 'Pengajar tidak ditemukan'; end if;
  if not exists (select 1 from kelas_murid k where lower(k.pengajar_email) = lower(v_email) and k.periode = p_periode and upper(coalesce(k.gelombang, 'G1')) = v_gel) then
    raise exception 'Periode ini tidak ada di daftar mengajar';
  end if;
  if char_length(btrim(coalesce(p_alasan, ''))) < 5 then raise exception 'Tuliskan alasannya'; end if;
  if (select count(*) from koreksi_gaji where pengajar_email = v_email and periode = p_periode and gelombang = v_gel and status = 'diajukan') >= 3 then
    raise exception 'Masih ada 3 koreksi yang belum diproses untuk periode ini';
  end if;
  insert into koreksi_gaji (pengajar_email, periode, gelombang, kategori, selisih, alasan, diajukan_oleh)
  values (v_email, p_periode, v_gel, p_kategori, p_selisih, left(btrim(p_alasan), 600), p_oleh)
  returning id into v_id;
  perform public._notif_koreksi_keuangan(v_nama,
    p_periode || ' ' || v_gel || coalesce(' · kurang Rp' || replace(to_char(p_selisih, 'FM999,999,999'), ',', '.'), '') || ' · ' || left(btrim(p_alasan), 120), v_id);
  return v_id;
end $$;

-- Guru: hanya untuk akunnya sendiri.
create or replace function public.guru_koreksi_ajukan(p_periode text, p_gel text, p_kategori text, p_selisih integer, p_alasan text)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if em = '' then raise exception 'Silakan masuk dulu'; end if;
  return public._koreksi_tambah(em, p_periode, p_gel, p_kategori, p_selisih, p_alasan, em);
end $$;

-- Finance/Pembina: mencatat koreksi atas nama guru (misalnya yang disampaikan lewat WhatsApp).
create or replace function public.keu_koreksi_catat(p_email text, p_periode text, p_gel text, p_kategori text, p_selisih integer, p_alasan text)
returns bigint language plpgsql security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  return public._koreksi_tambah(p_email, p_periode, p_gel, p_kategori, p_selisih, p_alasan, lower(auth.jwt() ->> 'email'));
end $$;

create or replace function public.guru_gaji_tambahan(p_lihat text default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare em text := public._email_lihat(p_lihat);
begin
  if coalesce(btrim(p_lihat), '') <> '' and lower(btrim(p_lihat)) <> lower(coalesce(auth.jwt() ->> 'email', '')) and not public.staf_owner(auth.jwt() ->> 'email') then
    raise exception 'Data ini hanya untuk guru yang bersangkutan dan Pembina.';
  end if;
  return jsonb_build_object(
    'koreksi', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'periode', k.periode, 'gelombang', k.gelombang, 'kategori', k.kategori, 'selisih', k.selisih,
                 'alasan', k.alasan, 'status', k.status, 'jawaban', k.jawaban, 'dibayar_tgl', k.dibayar_tgl, 'dibuat_at', k.dibuat_at) order by k.dibuat_at desc)
               from koreksi_gaji k where lower(k.pengajar_email) = em), '[]'::jsonb),
    'bukti', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'periode', b.periode, 'gelombang', b.gelombang, 'path', b.path, 'koreksi_id', b.koreksi_id, 'dibuat_at', b.dibuat_at) order by b.dibuat_at)
               from mukafaah_bukti b where lower(b.pengajar_email) = em), '[]'::jsonb));
end $$;

create or replace function public.keu_koreksi_daftar()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'email', k.pengajar_email, 'nama', g.nama, 'periode', k.periode, 'gelombang', k.gelombang,
      'kategori', k.kategori, 'selisih', k.selisih, 'alasan', k.alasan, 'status', k.status, 'jawaban', k.jawaban, 'dibayar_tgl', k.dibayar_tgl, 'dibuat_at', k.dibuat_at,
      'sendiri', lower(k.diajukan_oleh) = lower(k.pengajar_email),
      'bukti', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'path', b.path) order by b.dibuat_at) from mukafaah_bukti b where b.koreksi_id = k.id), '[]'::jsonb))
      order by (k.status <> 'diajukan'), k.dibuat_at desc)
    from koreksi_gaji k join pengajar g on g.email = k.pengajar_email), '[]'::jsonb);
end $$;

create or replace function public.keu_bukti_daftar(p_periode text, p_gel text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'email', b.pengajar_email, 'path', b.path, 'koreksi_id', b.koreksi_id) order by b.dibuat_at)
    from mukafaah_bukti b where b.periode = p_periode and b.gelombang = upper(p_gel)), '[]'::jsonb);
end $$;

-- p_items: [{email, periode, gelombang, path, koreksi_id?}]. Berkasnya harus sudah terunggah di bucket bukti-gaji.
-- p_tandai: bukti gaji pokok sekaligus menandai periode itu "lunas" bila belum.
create or replace function public.keu_bukti_simpan(p_items jsonb, p_tandai boolean default false)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare x jsonb; n int := 0; v_email text; v_gel text; v_per text; v_path text; v_kor bigint; v_total int;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) not between 1 and 80 then raise exception 'Jumlah bukti tidak wajar'; end if;
  for x in select * from jsonb_array_elements(p_items) loop
    select email into v_email from pengajar where lower(email) = lower(x ->> 'email');
    if v_email is null then raise exception 'Pengajar tidak ditemukan'; end if;
    v_per := x ->> 'periode'; v_gel := upper(coalesce(x ->> 'gelombang', 'G1')); v_path := x ->> 'path';
    v_kor := nullif(x ->> 'koreksi_id', '')::bigint;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'bukti-gaji' and o.name = v_path) then raise exception 'Berkas bukti belum terunggah'; end if;
    if v_kor is not null and not exists (select 1 from koreksi_gaji k where k.id = v_kor and k.pengajar_email = v_email and k.periode = v_per and k.gelombang = v_gel) then
      raise exception 'Koreksi tidak cocok dengan pengajar ini';
    end if;
    if not exists (select 1 from kelas_murid k where lower(k.pengajar_email) = lower(v_email) and k.periode = v_per and upper(coalesce(k.gelombang, 'G1')) = v_gel) then
      raise exception 'Periode ini tidak ada di daftar mengajar';
    end if;
    insert into mukafaah_bukti (pengajar_email, periode, gelombang, path, koreksi_id, diunggah_oleh)
    values (v_email, v_per, v_gel, v_path, v_kor, lower(auth.jwt() ->> 'email'));
    n := n + 1;
    if v_kor is not null then
      -- satu transaksi dengan penyimpanan bukti, supaya tidak ada bukti tersimpan dengan koreksi yang masih menunggu
      perform public.keu_koreksi_selesai(v_kor, 'dibayar', null);
    else
      if p_tandai and not exists (select 1 from mukafaah_bayar m where lower(m.pengajar_email) = lower(v_email) and m.periode = v_per and m.gelombang = v_gel and m.status = 'lunas') then
        v_total := (public._mukafaah_periode(v_email, v_per, v_gel) ->> 'total')::int;
        perform public.admin_mukafaah_bayar(v_email, v_per, v_gel, 'lunas', v_total, (now() at time zone 'Asia/Jakarta')::date, null);
      end if;
      insert into notifikasi (email, judul, isi)
      values (lower(v_email), 'Bukti transfer mukafaah', 'Bukti transfer ' || v_per || ' ' || v_gel || ' sudah bisa dilihat di menu Mukafaah.');
    end if;
  end loop;
  return n;
end $$;

-- Mengembalikan path supaya berkasnya bisa ikut dihapus.
create or replace function public.keu_bukti_hapus(p_id bigint)
returns text language plpgsql security definer set search_path to 'public' as $$
declare v_path text; v_kor bigint;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  delete from mukafaah_bukti where id = p_id returning path, koreksi_id into v_path, v_kor;
  -- bukti terakhir dihapus: koreksinya kembali menunggu
  update koreksi_gaji set status = 'diajukan', dibayar_tgl = null, diubah_at = now()
    where id = v_kor and status = 'dibayar' and not exists (select 1 from mukafaah_bukti b where b.koreksi_id = v_kor);
  return v_path;
end $$;

-- 'dibayar' wajib sudah ada bukti; 'ditolak' wajib ada penjelasan.
create or replace function public.keu_koreksi_selesai(p_id bigint, p_status text, p_jawaban text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare k koreksi_gaji;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  if p_status not in ('dibayar', 'ditolak', 'diajukan') then raise exception 'Status tidak dikenal'; end if;
  select * into k from koreksi_gaji where id = p_id for update;
  if k.id is null then raise exception 'Koreksi tidak ditemukan'; end if;
  if p_status = 'dibayar' and not exists (select 1 from mukafaah_bukti b where b.koreksi_id = p_id) then raise exception 'Unggah bukti transfernya dulu'; end if;
  if p_status = 'ditolak' and char_length(btrim(coalesce(p_jawaban, ''))) < 5 then raise exception 'Tuliskan alasan penolakannya'; end if;
  update koreksi_gaji set status = p_status, jawaban = nullif(left(btrim(coalesce(p_jawaban, '')), 600), ''),
    dibayar_tgl = case when p_status = 'dibayar' then (now() at time zone 'Asia/Jakarta')::date end, diubah_at = now() where id = p_id;
  if p_status <> 'diajukan' and p_status <> k.status then
    insert into notifikasi (email, judul, isi)
    values (lower(k.pengajar_email), case when p_status = 'dibayar' then 'Koreksi gaji sudah ditransfer' else 'Koreksi gaji dijawab' end,
            k.periode || ' ' || k.gelombang || case when p_status = 'dibayar' then ' · bukti transfer ada di menu Mukafaah.' else ' · lihat penjelasannya di menu Mukafaah.' end);
  end if;
end $$;

revoke execute on function public._koreksi_tambah(text, text, text, text, integer, text, text), public._notif_koreksi_keuangan(text, text, bigint) from public, anon, authenticated;
revoke execute on function public.guru_koreksi_ajukan(text, text, text, integer, text), public.keu_koreksi_catat(text, text, text, text, integer, text),
  public.guru_gaji_tambahan(text), public.keu_koreksi_daftar(), public.keu_bukti_daftar(text, text), public.keu_bukti_simpan(jsonb, boolean),
  public.keu_bukti_hapus(bigint), public.keu_koreksi_selesai(bigint, text, text), public._boleh_lihat_bukti_gaji(text) from public, anon;
grant execute on function public.guru_koreksi_ajukan(text, text, text, integer, text), public.keu_koreksi_catat(text, text, text, text, integer, text),
  public.guru_gaji_tambahan(text), public.keu_koreksi_daftar(), public.keu_bukti_daftar(text, text), public.keu_bukti_simpan(jsonb, boolean),
  public.keu_bukti_hapus(bigint), public.keu_koreksi_selesai(bigint, text, text), public._boleh_lihat_bukti_gaji(text) to authenticated;
