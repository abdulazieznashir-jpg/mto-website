-- Tahap Deal Maker mengikuti kesepakatan yang berlaku pada tanggal itu, termasuk yang sudah ditandatangani lalu digantikan.
-- Dengan begitu fee masa trial di siklus lama tidak berubah saat orangnya naik menjadi Deal Maker Tetap.
create or replace function public._dm_tahap(p_email text, p_tgl date) returns text
language plpgsql stable security definer set search_path to 'public' as $$
declare s jsonb;
begin
  select k.syarat into s from kesepakatan k
    where lower(k.email) = lower(p_email) and k.jenis = 'mukafaah' and k.staf_setuju_at is not null and k.status in ('diisi', 'berlaku', 'dibatalkan')
      and coalesce(nullif(k.syarat ->> 'mulai', '')::date, p_tgl) <= p_tgl
    order by (k.status = 'dibatalkan'), (k.status = 'berlaku') desc, k.syarat ->> 'mulai' desc nulls last, k.diubah_at desc limit 1;
  if s is null then
    select k.syarat into s from kesepakatan k
      where lower(k.email) = lower(p_email) and k.jenis = 'bonus' and k.staf_setuju_at is not null and k.status in ('diisi', 'berlaku', 'dibatalkan')
        and coalesce(nullif(k.syarat ->> 'mulai', '')::date, p_tgl) <= p_tgl
      order by (k.status = 'dibatalkan'), (k.status = 'berlaku') desc, k.syarat ->> 'mulai' desc nulls last, k.diubah_at desc limit 1;
    return case when s ->> 'tahap' in ('magang', 'trial') then s ->> 'tahap' else 'tetap' end;
  end if;
  return case when s ->> 'status' = 'trial' and p_tgl <= coalesce(nullif(s ->> 'selesai', '')::date, p_tgl) then 'trial' else 'tetap' end;
end $$;
revoke all on function public._dm_tahap(text, date) from public, anon, authenticated;
