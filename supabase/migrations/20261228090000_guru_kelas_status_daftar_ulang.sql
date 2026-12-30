-- Halaman guru perlu tahu apakah murid sudah membayar periode berikutnya walau kelas barunya belum dibuat.
-- Hanya membaca data: menambah 'du_sampai' (nomor periode terakhir yang sudah dibayar) ke tiap kelas aktif.
create or replace function public._du_sampai(p_email text)
returns int language sql stable security definer set search_path to 'public' as $f$
  select max(coalesce(substring(periode_label from '-P(\d+)$')::int,
                      substring(periode_label from '^P(\d+)')::int + greatest(coalesce(durasi, 1), 1) - 1))
    from pendaftaran where lower(email) = lower(p_email) and status = 'diterima' and dihapus_at is null;
$f$;
revoke all on function public._du_sampai(text) from public, anon, authenticated;

do $mig$
declare def text := pg_get_functiondef('public.guru_kelas_saya(text)'::regprocedure);
  lama text := $s$'fee', public._fee_kelas(k.id), 'berakhir_urut'$s$;
begin
  if position('du_sampai' in def) > 0 then return; end if;
  if position(lama in def) = 0 then raise exception 'guru_kelas_saya tidak seperti yang diharapkan'; end if;
  execute replace(def, lama, $s$'fee', public._fee_kelas(k.id), 'du_sampai', public._du_sampai(k.peserta_email), 'berakhir_urut'$s$);
end
$mig$;
