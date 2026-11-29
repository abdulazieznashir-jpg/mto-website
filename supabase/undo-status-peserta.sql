-- Tombol undo status peserta. Jalankan sekali di Supabase → SQL Editor.
--  * Batalkan masuk grup: grup besar → belum masuk grup (kembali ke antrean After Sales).
--  * Kembalikan ke Deal Maker: After Sales → Deal Maker untuk diperbarui, lalu dikirim lagi lewat verifikasi bukti.
--  * Lepas dari halaqoh (admin_lepas_pengajar) sudah ada.
-- Kedua aksi menolak jika peserta masih punya pengajar. Lepas pengajar dulu.

alter table public.pendaftaran add column if not exists kembali_dm_at timestamptz;
alter table public.pendaftaran add column if not exists kembali_dm_catatan text;

create or replace function public.admin_batal_masuk_grup(p_id bigint)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare pd record;
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membatalkan masuk grup';
  end if;
  select * into pd from public.pendaftaran where id = p_id for update;
  if not found or pd.status <> 'diterima' or pd.masuk_grup_at is null then
    raise exception 'Peserta tidak ada di grup besar';
  end if;
  if exists (select 1 from public.penugasan t where t.peserta_email = pd.email)
     or coalesce(trim(pd.pengampu_nama), '') <> '' then
    raise exception 'Peserta sudah punya pengajar. Lepas pengajarnya dulu.';
  end if;
  update public.pendaftaran set masuk_grup_at = null where id = p_id;
end;
$$;

create or replace function public.admin_kembalikan_ke_dm(p_id bigint, p_catatan text default null)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); pd record;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh mengembalikan ke Deal Maker';
  end if;
  select * into pd from public.pendaftaran where id = p_id for update;
  if not found or pd.status <> 'diterima' then
    raise exception 'Peserta tidak ada di After Sales';
  end if;
  if pd.masuk_grup_at is not null then
    raise exception 'Batalkan masuk grup dulu sebelum dikembalikan ke Deal Maker';
  end if;
  if exists (select 1 from public.penugasan t where t.peserta_email = pd.email)
     or coalesce(trim(pd.pengampu_nama), '') <> '' then
    raise exception 'Peserta sudah punya pengajar. Lepas pengajarnya dulu.';
  end if;
  update public.pendaftaran
     set status = 'menunggu_verifikasi', diterima_at = null,
         kembali_dm_at = now(), kembali_dm_catatan = nullif(trim(coalesce(p_catatan, '')), '')
   where id = p_id;
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values ('dikembalikan_dm', 'Data dikembalikan dari After Sales',
          coalesce(pd.nama, '(tanpa nama)') || coalesce(' · ' || nullif(trim(coalesce(p_catatan, '')), ''), ''),
          p_id::text, lower(coalesce(pd.dealmaker_email, 'mahkota.to3@gmail.com')));
end;
$$;

revoke all on function public.admin_batal_masuk_grup(bigint) from public, anon;
revoke all on function public.admin_kembalikan_ke_dm(bigint, text) from public, anon;
grant execute on function public.admin_batal_masuk_grup(bigint) to authenticated;
grant execute on function public.admin_kembalikan_ke_dm(bigint, text) to authenticated;

-- Tahap peserta untuk daftar admin: antrean_as | grup_besar | halaqoh | lain.
-- Dipakai untuk menentukan tombol undo yang tepat di setiap baris.
create or replace function public.admin_tahap_peserta(p_ids bigint[])
returns table(id bigint, tahap text)
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka tahap peserta';
  end if;
  return query
  select d.id,
         case
           when d.status <> 'diterima' then 'lain'
           when exists (select 1 from public.penugasan t where t.peserta_email = d.email)
                or coalesce(trim(d.pengampu_nama), '') <> '' then 'halaqoh'
           when d.masuk_grup_at is not null then 'grup_besar'
           else 'antrean_as'
         end::text
    from public.pendaftaran d
   where d.id = any(p_ids);
end;
$$;
revoke all on function public.admin_tahap_peserta(bigint[]) from public, anon;
grant execute on function public.admin_tahap_peserta(bigint[]) to authenticated;
