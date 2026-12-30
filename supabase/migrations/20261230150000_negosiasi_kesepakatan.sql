-- Negosiasi kesepakatan staf: staf mengajukan poin, Pembina membalas (terima / tawar balik / tolak).
-- Hasil yang disepakati masuk ke syarat dokumen sebelum ditandatangani.
alter table public.kesepakatan add column if not exists nego jsonb not null default '[]'::jsonb;

create or replace function public.ks_json(k public.kesepakatan) returns json language sql stable as $$
  select json_build_object('id', k.id, 'email', k.email, 'jenis', k.jenis, 'status', k.status, 'syarat', k.syarat,
    'isian', k.isian, 'ttd_path', k.ttd_path, 'catatan_owner', k.catatan_owner, 'alasan_tolak', k.alasan_tolak,
    'dibuat_at', k.dibuat_at, 'diubah_at', k.diubah_at, 'staf_setuju_at', k.staf_setuju_at, 'owner_setuju_at', k.owner_setuju_at,
    'nego', k.nego)
$$;

-- true bila putaran terakhir dari staf dan belum dibalas
create or replace function public._ks_nego_menunggu(n jsonb) returns boolean language sql immutable set search_path to 'public' as $$
  select coalesce((n -> -1 ->> 'dari') = 'staf', false)
$$;

create or replace function public.ks_nego(p_id bigint, p_poin jsonb, p_pesan text default null) returns json
language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); k public.kesepakatan; poin jsonb;
begin
  select * into k from public.kesepakatan where id = p_id and email = me for update;
  if not found then raise exception 'Kesepakatan tidak ditemukan'; end if;
  if k.status <> 'ditawarkan' then raise exception 'Negosiasi hanya untuk dokumen yang belum disetujui'; end if;
  if public._ks_nego_menunggu(k.nego) then raise exception 'Negosiasi sebelumnya belum dibalas Pembina'; end if;
  if jsonb_array_length(k.nego) >= 20 then raise exception 'Sudah terlalu banyak putaran negosiasi. Hubungi Pembina langsung'; end if;
  if jsonb_typeof(p_poin) is distinct from 'array' or jsonb_array_length(p_poin) not between 1 and 8 then
    raise exception 'Isi 1 sampai 8 poin negosiasi'; end if;
  if exists (select 1 from jsonb_array_elements(p_poin) x where
       length(trim(coalesce(x ->> 'topik', ''))) = 0 or length(trim(coalesce(x ->> 'usulan', ''))) < 2
       or length(trim(coalesce(x ->> 'alasan', ''))) < 5) then
    raise exception 'Setiap poin wajib berisi topik, usulan, dan alasan'; end if;
  select jsonb_agg(jsonb_build_object('topik', left(trim(x ->> 'topik'), 80), 'usulan', left(trim(x ->> 'usulan'), 500),
         'alasan', left(trim(x ->> 'alasan'), 500))) into poin from jsonb_array_elements(p_poin) x;
  update public.kesepakatan set nego = nego || jsonb_build_array(jsonb_build_object('dari', 'staf', 'at', now(), 'poin', poin,
         'pesan', nullif(left(trim(coalesce(p_pesan, '')), 1000), ''))), diubah_at = now() where id = p_id;
  return public.ks_saya();
end $$;

create or replace function public.ks_nego_tarik(p_id bigint) returns json
language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  update public.kesepakatan set nego = nego - (jsonb_array_length(nego) - 1), diubah_at = now()
    where id = p_id and email = me and status = 'ditawarkan' and public._ks_nego_menunggu(nego);
  if not found then raise exception 'Tidak ada negosiasi yang bisa ditarik'; end if;
  return public.ks_saya();
end $$;

create or replace function public.ks_owner_nego(p_id bigint, p_putusan text, p_balasan text default null, p_syarat jsonb default null) returns json
language plpgsql security definer set search_path to 'public' as $$
declare k public.kesepakatan; baru jsonb;
begin
  if not public.ks_owner() then raise exception 'Hanya Pembina'; end if;
  select * into k from public.kesepakatan where id = p_id for update;
  if not found then raise exception 'Kesepakatan tidak ditemukan'; end if;
  if k.status <> 'ditawarkan' or not public._ks_nego_menunggu(k.nego) then raise exception 'Tidak ada negosiasi yang menunggu'; end if;
  if p_putusan not in ('terima', 'tawar_balik', 'tolak') then raise exception 'Putusan tidak dikenal'; end if;
  if p_putusan <> 'terima' and nullif(trim(coalesce(p_balasan, '')), '') is null then raise exception 'Tulis balasan untuk staf'; end if;
  baru := case when p_putusan = 'tolak' then k.syarat else k.syarat || coalesce(p_syarat, '{}'::jsonb) end;
  if p_putusan = 'terima' and baru = k.syarat then raise exception 'Ubah isi dokumen atau tulis ketentuan tambahan sesuai usulan yang diterima'; end if;
  update public.kesepakatan set syarat = baru, nego = nego || jsonb_build_array(jsonb_build_object('dari', 'owner', 'at', now(),
         'putusan', p_putusan, 'pesan', nullif(left(trim(coalesce(p_balasan, '')), 1000), ''))), diubah_at = now() where id = p_id;
  return public.ks_owner_daftar();
end $$;

-- Selama negosiasi belum dibalas, dokumen belum boleh disetujui.
create or replace function public._ks_tahan_saat_nego() returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.status = 'diisi' and old.status = 'ditawarkan' and public._ks_nego_menunggu(old.nego) then
    raise exception 'Negosiasi masih menunggu balasan Pembina. Tarik dulu bila ingin langsung menyetujui';
  end if;
  return new;
end $$;
drop trigger if exists ks_tahan_saat_nego on public.kesepakatan;
create trigger ks_tahan_saat_nego before update on public.kesepakatan for each row execute function public._ks_tahan_saat_nego();

revoke all on function public.ks_nego(bigint, jsonb, text), public.ks_nego_tarik(bigint),
  public.ks_owner_nego(bigint, text, text, jsonb) from public, anon;
grant execute on function public.ks_nego(bigint, jsonb, text), public.ks_nego_tarik(bigint),
  public.ks_owner_nego(bigint, text, text, jsonb) to authenticated;
