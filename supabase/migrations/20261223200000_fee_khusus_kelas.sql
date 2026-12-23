-- Fee khusus per murid per periode (mis. fee proporsional: jumlah pertemuan / 15).
-- Bila diisi, menggantikan tarif baku; bila kosong, tarif baku tetap dipakai.
alter table public.kelas_murid add column if not exists fee_khusus int check (fee_khusus >= 0);
comment on column public.kelas_murid.fee_khusus is 'Fee khusus (Rp) untuk kelas ini; kosong = ikut tarif_mukafaah';

do $mig$
declare f regprocedure; asal text; baru text;
begin
  foreach f in array array['public._fee_kelas(bigint)'::regprocedure, 'public._mukafaah_periode(text,text,text)'::regprocedure] loop
    asal := pg_get_functiondef(f);
    if position('k.fee_khusus' in asal) > 0 then continue; end if;
    baru := replace(asal, 'coalesce(t.tarif, 0)', 'coalesce(k.fee_khusus, t.tarif, 0)');
    if baru = asal then raise exception 'Pola tarif tidak ditemukan di %', f; end if;
    execute baru;
  end loop;
end $mig$;
