-- Lowongan kerja (halaman lowongan.html): pelamar Pengajar, Koordinator Pengajar, dan Deal Maker.
-- BELUM diterapkan ke database. Jalankan sekali di Supabase (SQL Editor) atau minta Claude menerapkannya.
--
-- jenis:
--   pengajar_1   : lolos penyaring (memilih "selektif dalam memilih guru") -> Formulir 1
--   pengajar_2   : tidak lolos penyaring -> Formulir 2
--   koordinator  : Koordinator Pengajar (freelance)
--   deal_maker   : Deal Maker
-- data = seluruh isian formulir (JSON: label -> jawaban), termasuk jawaban penyaring untuk pengajar.

create table if not exists public.lamaran_kerja (
  id bigserial primary key,
  jenis text not null check (jenis in ('pengajar_1', 'pengajar_2', 'koordinator', 'deal_maker')),
  nama text not null,
  wa text not null,
  data jsonb not null default '{}'::jsonb,
  status text not null default 'baru',
  dibuat_at timestamptz not null default now()
);
create index if not exists lamaran_kerja_jenis_dibuat_idx on public.lamaran_kerja (jenis, dibuat_at desc);

-- Tabel tertutup untuk publik: pelamar hanya mengirim lewat fungsi di bawah.
alter table public.lamaran_kerja enable row level security;
revoke all on public.lamaran_kerja from anon, authenticated;

create or replace function public.kirim_lamaran(p_jenis text, p_nama text, p_wa text, p_data jsonb)
returns json language plpgsql security definer set search_path to 'public'
as $$
declare
  n text := trim(coalesce(p_nama, ''));
  w text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
  baru public.lamaran_kerja;
begin
  if p_jenis not in ('pengajar_1', 'pengajar_2', 'koordinator', 'deal_maker') then
    raise exception 'Jenis lowongan tidak dikenal';
  end if;
  if char_length(n) < 2 or char_length(n) > 160 then raise exception 'Nama wajib diisi'; end if;
  if char_length(w) < 9 or char_length(w) > 15 then raise exception 'Nomor WhatsApp belum valid'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Data formulir tidak valid'; end if;
  if char_length(p_data::text) > 30000 then raise exception 'Isian terlalu panjang'; end if;
  -- Batasi kiriman berulang dari nomor yang sama untuk lowongan yang sama.
  if exists (
    select 1 from public.lamaran_kerja
    where wa = w and jenis = p_jenis and dibuat_at > now() - interval '1 day'
  ) then
    raise exception 'Lamaran dari nomor ini sudah kami terima. Mohon tunggu kabar dari kami.';
  end if;
  insert into public.lamaran_kerja (jenis, nama, wa, data)
  values (p_jenis, left(n, 160), w, p_data)
  returning * into baru;
  return json_build_object('id', baru.id);
end $$;
grant execute on function public.kirim_lamaran(text, text, text, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Penyimpanan berkas lamaran Deal Maker (CV, sertifikat/ijazah, dokumen pendukung).
-- Bucket TERTUTUP: pelamar hanya bisa mengunggah ke folder deal_maker/, tidak bisa membaca atau menimpa.
-- Berkas dan data (termasuk nomor KTP) hanya bisa dibuka Owner lewat dashboard Supabase.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lamaran', 'lamaran', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists lamaran_unggah_deal_maker on storage.objects;
create policy lamaran_unggah_deal_maker on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'lamaran' and (storage.foldername(name))[1] = 'deal_maker');

-- Tambahan validasi sisi server untuk Deal Maker: nomor KTP 16 digit dan kalimat persetujuan.
create or replace function public.kirim_lamaran(p_jenis text, p_nama text, p_wa text, p_data jsonb)
returns json language plpgsql security definer set search_path to 'public'
as $$
declare
  n text := trim(coalesce(p_nama, ''));
  w text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
  baru public.lamaran_kerja;
begin
  if p_jenis not in ('pengajar_1', 'pengajar_2', 'koordinator', 'deal_maker') then
    raise exception 'Jenis lowongan tidak dikenal';
  end if;
  if char_length(n) < 2 or char_length(n) > 160 then raise exception 'Nama wajib diisi'; end if;
  if char_length(w) < 9 or char_length(w) > 15 then raise exception 'Nomor WhatsApp belum valid'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Data formulir tidak valid'; end if;
  if char_length(p_data::text) > 30000 then raise exception 'Isian terlalu panjang'; end if;
  if p_jenis = 'deal_maker' then
    if coalesce(p_data ->> 'Nomor KTP', '') !~ '^\d{16}$' then raise exception 'Nomor KTP harus 16 digit'; end if;
    if lower(coalesce(p_data ->> 'Ketik kalimat berikut untuk menyetujui: "Saya menyetujui"', '')) <> 'saya menyetujui' then
      raise exception 'Kalimat persetujuan belum benar';
    end if;
  end if;
  if exists (
    select 1 from public.lamaran_kerja
    where wa = w and jenis = p_jenis and dibuat_at > now() - interval '1 day'
  ) then
    raise exception 'Lamaran dari nomor ini sudah kami terima. Mohon tunggu kabar dari kami.';
  end if;
  insert into public.lamaran_kerja (jenis, nama, wa, data)
  values (p_jenis, left(n, 160), w, p_data)
  returning * into baru;
  return json_build_object('id', baru.id);
end $$;
grant execute on function public.kirim_lamaran(text, text, text, jsonb) to anon, authenticated;
