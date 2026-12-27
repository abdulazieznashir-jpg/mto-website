-- Pengembalian kelebihan transfer mukafaah: guru mengembalikan ke rekening resmi, mengunggah bukti, Finance memastikan uang masuk.
-- Tidak mengubah angka mukafaah; hanya catatan + bukti. Tabel hanya lewat fungsi SECURITY DEFINER; berkas di bucket privat bukti-gaji, folder kembali/<email>/.

create table if not exists public.pengembalian_dana (
  id bigserial primary key,
  pengajar_email text not null references public.pengajar(email) on update cascade on delete cascade,
  periode text not null,
  gelombang text not null,
  jumlah integer not null check (jumlah > 0 and jumlah <= 20000000),
  alasan text not null check (char_length(alasan) between 5 and 600),
  path text not null unique,
  status text not null default 'diajukan' check (status in ('diajukan', 'diterima', 'ditolak')),
  jawaban text check (jawaban is null or char_length(jawaban) <= 600),
  dibuat_at timestamptz not null default now(),
  diubah_at timestamptz not null default now()
);
create index if not exists pengembalian_dana_guru on public.pengembalian_dana (pengajar_email);
alter table public.pengembalian_dana enable row level security;
revoke all on public.pengembalian_dana from anon, authenticated;

-- Guru hanya boleh mengunggah ke folder atas namanya sendiri.
create or replace function public._boleh_unggah_kembali(p_path text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select split_part(p_path, '/', 1) = 'kembali'
     and split_part(p_path, '/', 2) = lower(coalesce(auth.jwt() ->> 'email', ''))
     and exists (select 1 from public.pengajar p where lower(p.email) = lower(coalesce(auth.jwt() ->> 'email', '')) and p.aktif)
     -- batas berkas per guru, supaya unggahan gagal/berulang tidak menumpuk tanpa batas
     and (select count(*) from storage.objects o where o.bucket_id = 'bukti-gaji' and o.name like 'kembali/%' and split_part(o.name, '/', 2) = split_part(p_path, '/', 2)) <= 30;
$$;
drop policy if exists bukti_kembali_unggah on storage.objects;
create policy bukti_kembali_unggah on storage.objects for insert to authenticated
  with check (bucket_id = 'bukti-gaji' and public._boleh_unggah_kembali(name));

create or replace function public._boleh_lihat_bukti_gaji(p_path text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select public._boleh_keuangan()
      or exists (select 1 from public.mukafaah_bukti b where b.path = p_path and lower(b.pengajar_email) = lower(coalesce(auth.jwt() ->> 'email', '')))
      or exists (select 1 from public.pengembalian_dana k where k.path = p_path and lower(k.pengajar_email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

create or replace function public.guru_kembali_ajukan(p_periode text, p_gel text, p_jumlah integer, p_alasan text, p_path text)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare em text := lower(coalesce(auth.jwt() ->> 'email', '')); v_email text; v_nama text; v_gel text := upper(coalesce(p_gel, 'G1')); v_id bigint;
begin
  select email, nama into v_email, v_nama from pengajar where lower(email) = em and aktif;
  if v_email is null then raise exception 'Akses khusus pengajar'; end if;
  if not exists (select 1 from kelas_murid k where lower(k.pengajar_email) = em and k.periode = p_periode and upper(coalesce(k.gelombang, 'G1')) = v_gel) then
    raise exception 'Periode ini tidak ada di daftar mengajar';
  end if;
  if p_jumlah is null or p_jumlah <= 0 or p_jumlah > 20000000 then raise exception 'Jumlah tidak wajar'; end if;
  if char_length(btrim(coalesce(p_alasan, ''))) < 5 then raise exception 'Tuliskan alasannya'; end if;
  if not public._boleh_unggah_kembali(p_path) or not exists (select 1 from storage.objects o where o.bucket_id = 'bukti-gaji' and o.name = p_path) then
    raise exception 'Bukti transfer belum terunggah';
  end if;
  if (select count(*) from pengembalian_dana where pengajar_email = v_email and status = 'diajukan') >= 3 then
    raise exception 'Masih ada 3 pengembalian yang belum dicek Finance';
  end if;
  insert into pengembalian_dana (pengajar_email, periode, gelombang, jumlah, alasan, path)
  values (v_email, p_periode, v_gel, p_jumlah, left(btrim(p_alasan), 600), p_path) returning id into v_id;
  insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  select 'pengembalian_dana', 'Pengembalian dana: ' || v_nama,
         p_periode || ' ' || v_gel || ' · Rp' || replace(to_char(p_jumlah, 'FM999,999,999'), ',', '.'), v_id::text, x.email, '/keuangan#koreksi'
    from (select 'abdulaziez.nashir@gmail.com' as email
          union select lower(a.email) from public.akses_tambahan a where a.akses = 'finance' and a.aktif) x;
  return v_id;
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
               from mukafaah_bukti b where lower(b.pengajar_email) = em), '[]'::jsonb),
    'kembali', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'periode', r.periode, 'gelombang', r.gelombang, 'jumlah', r.jumlah, 'alasan', r.alasan,
                 'status', r.status, 'jawaban', r.jawaban, 'path', r.path, 'dibuat_at', r.dibuat_at) order by r.dibuat_at desc)
               from pengembalian_dana r where lower(r.pengajar_email) = em), '[]'::jsonb));
end $$;

create or replace function public.keu_kembali_daftar()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'nama', g.nama, 'periode', r.periode, 'gelombang', r.gelombang, 'jumlah', r.jumlah,
      'alasan', r.alasan, 'status', r.status, 'jawaban', r.jawaban, 'path', r.path, 'dibuat_at', r.dibuat_at) order by (r.status <> 'diajukan'), r.dibuat_at desc)
    from pengembalian_dana r join pengajar g on g.email = r.pengajar_email), '[]'::jsonb);
end $$;

create or replace function public.keu_kembali_selesai(p_id bigint, p_status text, p_jawaban text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare r pengembalian_dana;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  if p_status not in ('diterima', 'ditolak') then raise exception 'Status tidak dikenal'; end if;
  select * into r from pengembalian_dana where id = p_id for update;
  if r.id is null then raise exception 'Data tidak ditemukan'; end if;
  if r.status <> 'diajukan' then raise exception 'Sudah diproses sebelumnya'; end if;
  if p_status = 'ditolak' and char_length(btrim(coalesce(p_jawaban, ''))) < 5 then raise exception 'Tuliskan alasannya'; end if;
  update pengembalian_dana set status = p_status, jawaban = nullif(left(btrim(coalesce(p_jawaban, '')), 600), ''), diubah_at = now() where id = p_id;
  insert into notifikasi (email, judul, isi)
  values (lower(r.pengajar_email), case when p_status = 'diterima' then 'Pengembalian dana sudah diterima' else 'Pengembalian dana belum cocok' end,
          r.periode || ' ' || r.gelombang || ' · lihat di menu Mukafaah.');
end $$;

revoke execute on function public._boleh_unggah_kembali(text), public.guru_kembali_ajukan(text, text, integer, text, text),
  public.keu_kembali_daftar(), public.keu_kembali_selesai(bigint, text, text) from public, anon;
grant execute on function public._boleh_unggah_kembali(text), public.guru_kembali_ajukan(text, text, integer, text, text),
  public.keu_kembali_daftar(), public.keu_kembali_selesai(bigint, text, text) to authenticated;
