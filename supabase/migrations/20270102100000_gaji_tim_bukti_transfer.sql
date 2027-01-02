-- Bukti transfer untuk gaji bulanan tim (sebelumnya hanya bonus). Berkas di bucket privat bukti-gaji, folder gaji/<email>/.
alter table public.gaji_staf_bayar add column if not exists path text;

create or replace function public.keu_gaji_bukti(p_email text, p_bulan text, p_jumlah integer, p_path text, p_tgl date)
returns void language plpgsql security definer set search_path to 'public' as $$
declare s public.staf; g public.gaji_staf_bayar; v_jumlah int; hari date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public._boleh_keuangan() then raise exception 'Khusus Finance'; end if;
  select * into s from staf where email = lower(p_email) and aktif;
  if s.email is null then raise exception 'Anggota tim tidak ditemukan.'; end if;
  if p_bulan is null or p_bulan !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'Bulan tidak dikenal.'; end if;
  if p_tgl is null or p_tgl > hari then raise exception 'Tanggal transfer tidak wajar.'; end if;
  if split_part(p_path, '/', 1) <> 'gaji' or split_part(p_path, '/', 2) <> s.email
     or not exists (select 1 from storage.objects o where o.bucket_id = 'bukti-gaji' and o.name = p_path) then
    raise exception 'Bukti transfer belum terunggah.';
  end if;
  select * into g from gaji_staf_bayar where email = s.email and bulan = p_bulan for update;
  /* sudah ditandai lunas: angka yang tercatat tidak diubah, hanya buktinya yang dilengkapi */
  v_jumlah := case when g.status = 'lunas' then coalesce(g.jumlah, s.gaji_bulanan) else s.gaji_bulanan end;
  if v_jumlah is null then raise exception 'Gaji belum diatur.'; end if;
  if v_jumlah is distinct from p_jumlah then raise exception 'Angka gaji berubah. Muat ulang, lalu cocokkan lagi.'; end if;
  insert into gaji_staf_bayar (email, bulan, jumlah, status, dibayar_tgl, path)
  values (s.email, p_bulan, v_jumlah, 'lunas', p_tgl, p_path)
  on conflict (email, bulan) do update set jumlah = excluded.jumlah, status = 'lunas', dibayar_tgl = excluded.dibayar_tgl, path = excluded.path, diubah_at = now();
  insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
  values ('gaji_staf', 'Gaji sudah ditransfer',
          'Gaji ' || p_bulan || ' · Rp' || replace(to_char(v_jumlah, 'FM999,999,999'), ',', '.') || ' · bukti transfer ada di menu Gaji.',
          p_bulan, s.email, '/gaji');
end $$;
revoke execute on function public.keu_gaji_bukti(text, text, integer, text, date) from public, anon;
grant execute on function public.keu_gaji_bukti(text, text, integer, text, date) to authenticated;

-- Fungsi lama ditambal di tempat; gagal keras kalau teks yang dicari tidak ada.
do $mig$
declare r record; d text; baru text;
begin
  for r in select * from (values
    ('staf_gaji_saya', '''dibayar_tgl'', g.dibayar_tgl) order by', '''dibayar_tgl'', g.dibayar_tgl, ''path'', g.path) order by'),
    ('_boleh_lihat_bukti_gaji', 'select public._boleh_keuangan()', 'select public._boleh_keuangan()
      or exists (select 1 from public.gaji_staf_bayar g where g.path = p_path and g.email = lower(coalesce(auth.jwt() ->> ''email'', '''')))'),
    /* tanda dibatalkan: bukti lama tidak boleh menempel pada status belum dibayar */
    ('keu_gaji_bayar', 'catatan = excluded.catatan,', 'catatan = excluded.catatan, path = case when excluded.status = ''lunas'' then gaji_staf_bayar.path end,')
  ) v(nama, lama, ganti)
  loop
    select pg_get_functiondef(p.oid) into strict d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = r.nama;
    if position(r.ganti in d) > 0 then continue; end if;
    baru := replace(d, r.lama, r.ganti);
    if baru = d then raise exception 'Tambalan % tidak cocok', r.nama; end if;
    execute baru;
  end loop;
end $mig$;
