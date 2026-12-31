-- Tandai Closing wajib menyertakan bukti transfer.
-- v5 membungkus v4 (aturan closing tidak berubah) lalu menyimpan bukti di pendaftaran yang sama, dalam satu transaksi:
-- kalau buktinya tidak sah, closing ikut batal. v4 tetap ada untuk dm_kirim_sheet_ke_as dan halaman lama yang masih terbuka.
create or replace function public.dm_tandai_closing_v5(
  p_sumber text, p_id text, p_wa text, p_email text, p_program text, p_kelas text, p_jenis_kelamin text,
  p_tanggal_lahir date, p_peserta integer, p_durasi integer, p_hari_diminta text, p_jam_diminta text, p_kota text,
  p_tipe_pendaftar text, p_tanggal_closing date, p_nominal bigint, p_bank text, p_referensi text, p_catatan text,
  p_bukti_path text, p_bukti_nama text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_path text := nullif(trim(coalesce(p_bukti_path, '')), '');
  r json;
  v_id bigint;
begin
  if auth.uid() is null or not public.dm_izin(lower(coalesce(auth.jwt() ->> 'email', ''))) then
    raise exception 'Akses khusus Deal Maker dan Pembina';
  end if;
  if v_path is not null then
    -- Hanya berkas yang baru diunggah akun ini sendiri; bukti milik pendaftar lain tidak bisa dipakai.
    if v_path not like 'closing/%' or not exists (
      select 1 from storage.objects o
       where o.bucket_id = 'bukti-transfer' and o.name = v_path and o.owner_id = auth.uid()::text) then
      raise exception 'Bukti transfer belum terunggah. Pilih ulang filenya.';
    end if;
    if exists (select 1 from public.pendaftaran where bukti_path = v_path) then
      raise exception 'Bukti transfer ini sudah dipakai pendaftar lain';
    end if;
  elsif p_sumber is distinct from 'pendaftaran'
     or not exists (select 1 from public.pendaftaran where id::text = p_id and bukti_path is not null) then
    raise exception 'Bukti transfer wajib diunggah';
  end if;

  r := public.dm_tandai_closing_v4(p_sumber, p_id, p_wa, p_email, p_program, p_kelas, p_jenis_kelamin,
         p_tanggal_lahir, p_peserta, p_durasi, p_hari_diminta, p_jam_diminta, p_kota, p_tipe_pendaftar,
         p_tanggal_closing, p_nominal, p_bank, p_referensi, p_catatan);
  v_id := (r ->> 'pendaftaran_id')::bigint;
  if v_path is not null then
    update public.pendaftaran
       set bukti_path = v_path, bukti_at = now(),
           bukti_nama = left(coalesce(nullif(trim(coalesce(p_bukti_nama, '')), ''), 'bukti-transfer'), 120)
     where id = v_id;
  end if;
  return r;
end $$;
revoke all on function public.dm_tandai_closing_v5(text,text,text,text,text,text,text,date,integer,integer,text,text,text,text,date,bigint,text,text,text,text,text) from public, anon;
grant execute on function public.dm_tandai_closing_v5(text,text,text,text,text,text,text,date,integer,integer,text,text,text,text,date,bigint,text,text,text,text,text) to authenticated, service_role;
