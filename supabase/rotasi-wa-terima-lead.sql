-- Saklar rotasi WhatsApp admin (Deal Maker) dari dashboard Owner.
-- terima_lead = false: admin tidak diberi lead baru (izin, sakit, cuti), tetapi akses dashboard
-- dan lead lama tetap. Berbeda dengan kolom aktif (berhenti bekerja: akses ikut dicabut).
-- Jika semua admin dimatikan, rotasi kembali ke semua admin aktif supaya lead tidak hilang,
-- tetapi owner_set_terima_lead menolak mematikan admin terakhir yang masih menerima lead.

alter table public.deal_maker_pic
  add column if not exists terima_lead boolean not null default true;

create or replace function public.pilih_pic_untuk_pendaftar()
returns text language sql stable security definer set search_path to 'public'
as $$
  select d.email
  from public.deal_maker_pic d
  left join (
    select lower(x.dealmaker_email) as em, max(x.dibuat_at) as terakhir
    from (
      select dealmaker_email, dibuat_at from public.pendaftaran where dealmaker_email is not null
      union all
      select dealmaker_email, dibuat_at from public.kontak_masuk where dealmaker_email is not null
    ) x
    group by lower(x.dealmaker_email)
  ) t on t.em = lower(d.email)
  where d.aktif
  order by d.terima_lead desc, t.terakhir nulls first, d.urutan, d.email
  limit 1
$$;

create or replace function public.owner_daftar_rotasi()
returns json language plpgsql stable security definer set search_path to 'public'
as $$
declare
  tz constant text := 'Asia/Jakarta';
  hari_ini date := (now() at time zone tz)::date;
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'abdulaziez.nashir@gmail.com' then
    raise exception 'Hanya Owner yang boleh mengatur rotasi admin';
  end if;
  return coalesce((
    select json_agg(json_build_object(
      'email', lower(d.email), 'nama', d.nama, 'wa', d.wa, 'terima_lead', d.terima_lead,
      'lead_hari_ini', coalesce(t.hari_ini, 0), 'lead_terakhir', t.terakhir
    ) order by d.urutan, d.nama)
    from public.deal_maker_pic d
    left join (
      select lower(x.dealmaker_email) em,
             count(*) filter (where (x.dibuat_at at time zone tz)::date = hari_ini) hari_ini,
             max(x.dibuat_at) terakhir
      from (
        select dealmaker_email, dibuat_at from public.pendaftaran where dealmaker_email is not null
        union all
        select dealmaker_email, dibuat_at from public.kontak_masuk where dealmaker_email is not null
      ) x group by 1
    ) t on t.em = lower(d.email)
    where d.aktif
  ), '[]'::json);
end
$$;

create or replace function public.owner_set_terima_lead(p_email text, p_terima boolean)
returns json language plpgsql security definer set search_path to 'public'
as $$
declare n int;
begin
  if coalesce(auth.jwt() ->> 'email', '') <> 'abdulaziez.nashir@gmail.com' then
    raise exception 'Hanya Owner yang boleh mengatur rotasi admin';
  end if;
  if not exists (select 1 from public.deal_maker_pic where lower(email) = lower(p_email) and aktif) then
    raise exception 'Admin tidak ditemukan';
  end if;
  if not p_terima then
    select count(*) into n from public.deal_maker_pic
      where aktif and terima_lead and lower(email) <> lower(p_email);
    if n = 0 then
      raise exception 'Minimal satu admin harus tetap menerima lead';
    end if;
  end if;
  update public.deal_maker_pic set terima_lead = p_terima where lower(email) = lower(p_email);
  return public.owner_daftar_rotasi();
end
$$;

revoke all on function public.owner_daftar_rotasi() from public, anon;
revoke all on function public.owner_set_terima_lead(text, boolean) from public, anon;
grant execute on function public.owner_daftar_rotasi() to authenticated;
grant execute on function public.owner_set_terima_lead(text, boolean) to authenticated;
