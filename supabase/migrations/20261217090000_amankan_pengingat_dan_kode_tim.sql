-- 1. Pengingat staf hanya dijalankan oleh penjadwal (cron, role postgres), bukan oleh pengunjung.
revoke execute on function public.kirim_pengingat_staf() from public, anon, authenticated;

-- 2. Pengecekan kode undangan tim: batasi percobaan salah (maks 30 dalam 10 menit, berlaku untuk semua pengunjung).
create table if not exists public.tim_kode_gagal (
  id bigserial primary key,
  dicoba_at timestamptz not null default now()
);
alter table public.tim_kode_gagal enable row level security;
revoke all on public.tim_kode_gagal from anon, authenticated;

create or replace function public.tim_cek_kode(p_peran text, p_kode text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $$
declare ok boolean;
begin
  if (select count(*) from tim_kode_gagal where dicoba_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
  end if;
  select exists (select 1 from tim_undangan where peran = p_peran and aktif and kode = upper(btrim(coalesce(p_kode, '')))) into ok;
  if not ok then
    insert into tim_kode_gagal default values;
    delete from tim_kode_gagal where dicoba_at < now() - interval '1 day';
  end if;
  return ok;
end
$$;
