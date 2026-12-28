-- Promo pendaftaran diperpanjang sampai 16 Januari 2027 23.59 WIB (keputusan pemilik, 28 Des 2026). Harga promo tidak berubah.
-- Batas ini harus sama dengan halaman: index.html, bimbingan-hafalan-30-juz.html, interaktif/index.html, chatadmin.html,
-- testimoni.html, admin.html, dan js/batas-promo.js.
-- Fungsi ditambal di tempat; bila batas lama tidak ditemukan tepat satu kali, migrasi dibatalkan seluruhnya.
do $m$
declare
  f regprocedure;
  d text; s text;
  daftar regprocedure[] := array['public.daftar_pendaftaran(jsonb)'::regprocedure, 'public.jadikan_pendaftaran_dari_draf(bigint)'::regprocedure];
begin
  foreach f in array daftar loop
    d := pg_get_functiondef(f);
    if (length(d) - length(replace(d, '2027-01-01 00:00:00+07', ''))) / length('2027-01-01 00:00:00+07') <> 1 then
      raise exception 'Batas promo lama tidak ditemukan tepat satu kali di %', f;
    end if;
    s := replace(d, '2027-01-01 00:00:00+07', '2027-01-17 00:00:00+07');
    s := replace(s, 'setelah 31 Desember 2026 23.59 WIB', 'setelah 16 Januari 2027 23.59 WIB');
    execute s;
  end loop;
end
$m$;
