-- Draf peserta bisa dibuat untuk PIC tertentu (dipakai owner). PIC harus PIC aktif di deal_maker_pic.
drop function if exists public.buat_draf_peserta(text, jsonb);

create or replace function public.buat_draf_peserta(p_kasus text, p_data jsonb, p_pic text default null)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  pic text;
  kurang text[];
  id_baru bigint;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com')
     and not public.dm_izin(me) then
    raise exception 'Akses khusus admin dan Deal Maker';
  end if;
  if p_kasus not in ('saya_sendiri', 'ortu_untuk_anak', 'ortu_untuk_dewasa', 'pasangan', 'anak_untuk_ortu', 'kerabat') then
    raise exception 'Jenis pendaftaran tidak dikenal';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Data peserta kosong'; end if;

  if me = 'abdulaziez.nashir@gmail.com' and nullif(lower(trim(coalesce(p_pic, ''))), '') is not null then
    select lower(d.email) into pic from public.deal_maker_pic d where lower(d.email) = lower(trim(p_pic)) and d.aktif;
    if pic is null then raise exception 'PIC tidak aktif atau tidak dikenal'; end if;
  else
    pic := me;
  end if;

  kurang := public.draf_kurang(p_data, p_kasus);
  insert into public.draf_peserta (pic_email, kasus, data, kurang, dibuat_oleh)
  values (pic, p_kasus, p_data, kurang, me)
  returning id into id_baru;
  return json_build_object('id', id_baru, 'kurang', kurang);
end
$$;

revoke all on function public.buat_draf_peserta(text, jsonb, text) from public, anon;
grant execute on function public.buat_draf_peserta(text, jsonb, text) to authenticated;
