-- Misi latihan "invoice" untuk guru ikut dihitung (js/contoh.js).
create or replace function public.guru_latihan_lulus(p_misi text[])
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not exists (select 1 from public.pengajar where lower(email) = me and aktif) then return false; end if;
  insert into public.guru_latihan (email, misi)
    select distinct me, m from unnest(p_misi) m where m in ('sertifikat', 'waktu', 'ubah', 'lapor', 'jam', 'catatan', 'absen', 'pengganti', 'mukafaah', 'peringkat', 'konfirmasi', 'tanyabug', 'invoice')
    on conflict do nothing;
  return true;
end $$;
revoke all on function public.guru_latihan_lulus(text[]) from public, anon;
grant execute on function public.guru_latihan_lulus(text[]) to authenticated;
