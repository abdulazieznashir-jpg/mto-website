-- Saat Pembina menekan "Setujui", tanda tangan Pembina (sertifikat_ttd) disalin ke kesepakatan itu.
-- Disalin per dokumen supaya surat yang sudah disahkan tidak berubah bila tanda tangan diganti kemudian.
-- Gambar tanda tangan TIDAK ditulis di berkas ini (repo bisa dibaca orang).
alter table public.kesepakatan add column if not exists ttd_owner text;

create or replace function public.ks_json(k public.kesepakatan) returns json language sql stable as $$
  select json_build_object('id', k.id, 'email', k.email, 'jenis', k.jenis, 'status', k.status, 'syarat', k.syarat,
    'isian', k.isian, 'ttd_path', k.ttd_path, 'catatan_owner', k.catatan_owner, 'alasan_tolak', k.alasan_tolak,
    'dibuat_at', k.dibuat_at, 'diubah_at', k.diubah_at, 'staf_setuju_at', k.staf_setuju_at, 'owner_setuju_at', k.owner_setuju_at,
    'nego', k.nego, 'ttd_owner', k.ttd_owner)
$$;

create or replace function public._ks_ttd_owner() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.owner_setuju_at is null then new.ttd_owner := null;
  elsif new.owner_setuju_at is distinct from old.owner_setuju_at then
    new.ttd_owner := (select png from public.sertifikat_ttd where public.staf_owner(email) limit 1);
    if new.ttd_owner is null then raise exception 'Tanda tangan Pembina belum tersimpan.'; end if;
  end if;
  return new;
end $$;
revoke all on function public._ks_ttd_owner() from public, anon, authenticated;
drop trigger if exists ks_ttd_owner on public.kesepakatan;
create trigger ks_ttd_owner before update on public.kesepakatan for each row execute function public._ks_ttd_owner();

-- Surat yang sudah disetujui Pembina sebelum fitur ini.
update public.kesepakatan set ttd_owner = (select png from public.sertifikat_ttd where public.staf_owner(email) limit 1)
  where owner_setuju_at is not null and ttd_owner is null;
