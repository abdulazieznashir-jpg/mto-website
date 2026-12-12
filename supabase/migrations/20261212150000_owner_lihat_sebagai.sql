-- Owner "lihat sebagai" staf: menjalankan fungsi baca milik staf atas nama staf itu.
-- Hanya fungsi baca yang diizinkan (daftar putih). Tidak bisa mengubah data apa pun atas nama staf.
create or replace function public.owner_lihat_sebagai(p_email text, p_fungsi text, p_args jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  klaim_asli text := current_setting('request.jwt.claims', true);
  e text := lower(coalesce(auth.jwt() ->> 'email', ''));
  hasil jsonb;
  tgl date;
begin
  if e <> 'abdulaziez.nashir@gmail.com' then
    raise exception 'Hanya Owner';
  end if;
  if not exists (select 1 from staf s where lower(s.email) = lower(p_email)) then
    raise exception 'Staf tidak ditemukan';
  end if;
  if p_fungsi not in ('absen_status_saya', 'tugas_saya', 'sesi_hari_ini', 'ks_saya', 'absensi_bulan', 'pengajuan_saya') then
    raise exception 'Mode lihat: aksi tidak diizinkan';
  end if;

  perform set_config('request.jwt.claims',
    jsonb_build_object('email', lower(p_email), 'role', 'authenticated', 'lihat_oleh', e)::text, true);
  begin
    if p_fungsi = 'tugas_saya' then
      tgl := nullif(p_args ->> 'p_tanggal', '')::date;
      hasil := to_jsonb(tugas_saya(tgl));
    elsif p_fungsi = 'absensi_bulan' then
      tgl := nullif(p_args ->> 'p_bulan', '')::date;
      hasil := to_jsonb(absensi_bulan(tgl));
    elsif p_fungsi = 'absen_status_saya' then
      hasil := to_jsonb(absen_status_saya());
    elsif p_fungsi = 'sesi_hari_ini' then
      hasil := to_jsonb(sesi_hari_ini());
    elsif p_fungsi = 'ks_saya' then
      hasil := to_jsonb(ks_saya());
    elsif p_fungsi = 'pengajuan_saya' then
      hasil := to_jsonb(pengajuan_saya());
    end if;
  exception when others then
    perform set_config('request.jwt.claims', coalesce(klaim_asli, ''), true);
    raise;
  end;
  perform set_config('request.jwt.claims', coalesce(klaim_asli, ''), true);
  return hasil;
end;
$$;

revoke all on function public.owner_lihat_sebagai(text, text, jsonb) from public, anon;
grant execute on function public.owner_lihat_sebagai(text, text, jsonb) to authenticated;
