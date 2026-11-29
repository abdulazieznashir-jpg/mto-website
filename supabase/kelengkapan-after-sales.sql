-- Kelengkapan data fundamental sebelum dikirim ke After Sales.
-- Data fundamental = data yang diwajibkan SOP closing (dm_tandai_closing_v4 / admin_update_after_sales).
-- Kota, pekerjaan, catatan, dan kolom lain tidak termasuk.
-- Email placeholder (pending+...@mto.local) dihitung belum lengkap.

create or replace function public.after_sales_kurang(r public.pendaftaran)
returns text[]
language sql
immutable
set search_path = public
as $$
  select array_remove(array[
    case when nullif(trim(coalesce(r.nama, '')), '') is null then 'Nama' end,
    case when length(regexp_replace(coalesce(r.wa, ''), '\D', '', 'g')) < 9 then 'No. WhatsApp' end,
    case when nullif(trim(coalesce(r.email, '')), '') is null
           or lower(r.email) like 'pending+%' or lower(r.email) like '%@mto.local' then 'Email' end,
    case when r.tanggal_lahir is null then 'Tanggal lahir' end,
    case when coalesce(r.jenis_kelamin, '') not in ('L', 'P', 'laki-laki', 'perempuan') then 'Jenis kelamin' end,
    case when nullif(trim(coalesce(r.program, '')), '') is null then 'Program' end,
    case when nullif(trim(coalesce(r.kelas, '')), '') is null then 'Paket / kelas' end,
    case when r.durasi is null then 'Durasi' end,
    case when r.peserta is null then 'Jumlah peserta' end,
    case when nullif(trim(coalesce(r.hari_diminta, '')), '') is null then 'Hari belajar' end,
    case when r.jam_diminta is null then 'Jam mulai' end,
    case when coalesce(r.total, 0) <= 0 then 'Total pembayaran' end
  ], null);
$$;

revoke all on function public.after_sales_kurang(public.pendaftaran) from public, anon, authenticated;

-- Konfirmasi bukti transfer: sekarang menolak jika data fundamental belum lengkap.
-- Notifikasi After Sales dikirim ke notifikasi_admin (sebelumnya salah masuk ke tabel notifikasi peserta).
create or replace function public.dm_verifikasi_bukti(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r public.pendaftaran;
  lain public.pendaftaran;
  kurang text[];
begin
  if not public.dm_izin(me) and me not in ('mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Akses khusus Deal Maker dan Owner';
  end if;
  select * into r from public.pendaftaran where id = p_id;
  if not found then raise exception 'Pendaftar tidak ditemukan'; end if;
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com')
     and lower(coalesce(r.dealmaker_email, '')) <> me then
    raise exception 'Pendaftar ini bukan lead Anda';
  end if;
  if r.status <> 'menunggu_verifikasi' then
    raise exception 'Bukti transfer tidak sedang menunggu verifikasi';
  end if;
  kurang := public.after_sales_kurang(r);
  if coalesce(array_length(kurang, 1), 0) > 0 then
    raise exception 'Data belum lengkap, belum bisa dikirim ke After Sales. Belum diisi: %', array_to_string(kurang, ', ');
  end if;
  select * into lain from public.pendaftaran
    where lower(email) = lower(r.email) and status = 'diterima' and id <> p_id
    order by id limit 1;
  if found then
    raise exception 'Email % sudah punya pendaftaran yang terkonfirmasi (ID %). Satu email hanya boleh satu pendaftaran terkonfirmasi.', r.email, lain.id;
  end if;
  update public.pendaftaran set status = 'diterima', diterima_at = now() where id = p_id;
  insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values ('bukti_valid', 'Bukti transfer diverifikasi',
          r.nama || ' · ' || coalesce(r.kelas, '-') || ' · diverifikasi oleh ' || me || ', siap dikonfirmasi lunas',
          p_id::text, 'mahkota.to3@gmail.com');
  return json_build_object('id', p_id, 'status', 'diterima');
end
$$;

revoke all on function public.dm_verifikasi_bukti(bigint) from public, anon;
grant execute on function public.dm_verifikasi_bukti(bigint) to authenticated;
