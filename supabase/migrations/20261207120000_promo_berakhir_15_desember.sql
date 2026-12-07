-- Promo pendaftaran berakhir 15 Desember 2026 23.59 WIB.
-- Mulai 16 Desember 2026 00.00 WIB pendaftar baru membayar harga normal
-- (Silver 350.000, Gold 580.000, Platinum 875.000 per bulan), paket 3 bulan tanpa potongan.
-- Daftar ulang peserta lama (admin_buat_daftar_ulang) sengaja tidak diubah: tetap harga lama.
do $mig$
declare
  d text;
  anchor text;
begin
  -- 1. Pendaftaran dari website.
  select pg_get_functiondef('public.daftar_pendaftaran'::regproc) into d;
  if position('promo_berakhir' in d) = 0 then
    anchor := '  if v_durasi not in (1, 3) then raise exception ''Durasi pendaftaran tidak valid''; end if;';
    if (length(d) - length(replace(d, anchor, ''))) / length(anchor) <> 1 then
      raise exception 'anchor tidak unik di daftar_pendaftaran';
    end if;
    d := replace(d, anchor,
'  -- promo_berakhir: setelah 15 Desember 2026 23.59 WIB hanya harga normal yang diterima.
  if now() >= timestamptz ''2026-12-16 00:00:00+07'' then
    v_harga_promo := v_harga_asli; v_harga_paket := v_harga_asli;
  end if;

' || anchor);
    execute d;
  end if;

  -- 2. Pendaftaran dari draf deal maker (closing lewat chat).
  select pg_get_functiondef('public.jadikan_pendaftaran_dari_draf'::regproc) into d;
  if position('promo_berakhir' in d) = 0 then
    anchor := 'harga := case lower(d->>''kelas'') when ''silver'' then 199000 when ''gold'' then 349000 when ''platinum'' then 499000 end * (d->>''durasi'')::bigint;';
    if (length(d) - length(replace(d, anchor, ''))) / length(anchor) <> 1 then
      raise exception 'anchor tidak unik di jadikan_pendaftaran_dari_draf';
    end if;
    d := replace(d, anchor,
'-- promo_berakhir: setelah 15 Desember 2026 23.59 WIB memakai harga normal.
  if now() >= timestamptz ''2026-12-16 00:00:00+07'' then
    harga := case lower(d->>''kelas'') when ''silver'' then 350000 when ''gold'' then 580000 when ''platinum'' then 875000 end * (d->>''durasi'')::bigint;
  else
    ' || anchor || '
  end if;');
    execute d;
  end if;
end
$mig$;
