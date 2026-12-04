-- Pembayaran otomatis lewat Midtrans (sudah diterapkan ke database lewat migrasi midtrans_pembayaran
-- dan midtrans_lunas_tanpa_kolom_bank). Disimpan di sini sebagai dokumentasi.
create table if not exists public.pembayaran_midtrans (
  order_id text primary key,
  pendaftaran_id bigint not null references public.pendaftaran(id),
  jumlah bigint not null check (jumlah > 0),
  status text not null default 'dibuat',
  metode text,
  redirect_url text,
  fbp text,
  fbc text,
  produksi boolean not null default false,
  lunas_diproses boolean not null default false,
  catatan text,
  dibuat timestamptz not null default now(),
  diperbarui timestamptz not null default now()
);
create index if not exists pembayaran_midtrans_pendaftaran on public.pembayaran_midtrans (pendaftaran_id);
alter table public.pembayaran_midtrans enable row level security;
revoke all on public.pembayaran_midtrans from anon, authenticated;

-- Dipanggil hanya oleh fungsi midtrans-notif (service role) setelah Midtrans mengonfirmasi uang masuk.
create or replace function public.midtrans_lunas(p_order text, p_metode text, p_jumlah bigint)
returns json language plpgsql security definer set search_path = public as $$
declare
  b public.pembayaran_midtrans;
  r public.pendaftaran;
  kurang text[];
  alasan text := null;
  otomatis boolean := false;
begin
  select * into b from public.pembayaran_midtrans where order_id = p_order for update;
  if not found then return json_build_object('ok', false, 'alasan', 'order_tidak_dikenal'); end if;
  if b.lunas_diproses then return json_build_object('ok', true, 'sudah', true, 'id', b.pendaftaran_id); end if;
  if p_jumlah <> b.jumlah then
    update public.pembayaran_midtrans set catatan = 'Nominal tidak cocok: ' || p_jumlah, diperbarui = now() where order_id = p_order;
    insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
      values ('pembayaran_cek', 'Pembayaran Midtrans perlu dicek', 'Order ' || p_order || ': nominal ' || p_jumlah || ' tidak sama dengan tagihan ' || b.jumlah, b.pendaftaran_id::text, 'mahkota.to3@gmail.com');
    return json_build_object('ok', false, 'alasan', 'nominal_tidak_cocok');
  end if;

  select * into r from public.pendaftaran where id = b.pendaftaran_id for update;
  update public.pembayaran_midtrans set status = 'settlement', metode = p_metode, lunas_diproses = true, diperbarui = now() where order_id = p_order;
  -- Bukti pembayaran = transaksi Midtrans (detail di tabel pembayaran_midtrans)
  update public.pendaftaran set bukti_at = coalesce(bukti_at, now()),
         bukti_nama = left('Midtrans ' || coalesce(p_metode, '') || ' · ' || p_order, 120)
   where id = r.id;

  kurang := public.after_sales_kurang(r);
  if r.status = 'diterima' then
    alasan := 'pendaftaran sudah berstatus diterima sebelumnya';
  elsif r.dihapus_at is not null then
    alasan := 'pendaftaran sudah dihapus';
  elsif coalesce(array_length(kurang, 1), 0) > 0 then
    alasan := 'data belum lengkap: ' || array_to_string(kurang, ', ');
  elsif exists (select 1 from public.pendaftaran where lower(email) = lower(r.email) and status = 'diterima' and dihapus_at is null and id <> r.id) then
    alasan := 'email ini sudah punya pendaftaran terkonfirmasi lain';
  else
    begin
      update public.pendaftaran set status = 'diterima', diterima_at = now(), lunas_at = now() where id = r.id;
      otomatis := true;
    exception when others then
      alasan := 'gagal dikonfirmasi otomatis: ' || sqlerrm;
    end;
  end if;

  if not otomatis then
    if r.status = 'menunggu_bayar' and r.dihapus_at is null then
      update public.pendaftaran set status = 'menunggu_verifikasi' where id = r.id;
    end if;
    insert into public.notifikasi_admin (jenis, judul, isi, rujukan, penerima)
      values ('pembayaran_cek', 'Pembayaran Midtrans masuk, perlu dicek',
              coalesce(r.nama, '(tanpa nama)') || ' · Rp' || b.jumlah || ' · ' || alasan,
              r.id::text, lower(coalesce(r.dealmaker_email, 'mahkota.to3@gmail.com')));
  end if;

  return json_build_object('ok', true, 'sudah', false, 'otomatis', otomatis, 'alasan', alasan,
    'id', r.id, 'email', r.email, 'wa', r.wa, 'kelas', r.kelas, 'jumlah', b.jumlah);
end $$;
revoke all on function public.midtrans_lunas(text, text, bigint) from public, anon, authenticated;
grant execute on function public.midtrans_lunas(text, text, bigint) to service_role;
