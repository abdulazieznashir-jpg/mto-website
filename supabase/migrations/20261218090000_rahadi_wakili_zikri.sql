-- Zikri (Deal Maker) sudah tidak aktif. Aksesnya dicabut; Rahadi boleh melihat panel Deal Maker milik Zikri lewat Switch Account.
-- Daftar wakil disimpan di tabel, jadi lain kali cukup tambah/hapus baris.
create table if not exists public.dm_wakil (
  pemilik text not null,           -- email Deal Maker yang datanya dilihat
  wakil text not null,             -- email yang boleh melihat
  dibuat_at timestamptz not null default now(),
  primary key (pemilik, wakil)
);
alter table public.dm_wakil enable row level security;
revoke all on public.dm_wakil from anon, authenticated;
insert into public.dm_wakil (pemilik, wakil) values ('dzikrymaoelana@gmail.com', 'mahkota.to15@gmail.com') on conflict do nothing;

create or replace function public.dm_boleh_wakili(p_saya text, p_target text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from public.dm_wakil w where w.wakil = lower(coalesce(p_saya, '')) and w.pemilik = lower(coalesce(p_target, '')))
$$;
revoke execute on function public.dm_boleh_wakili(text, text) from public, anon, authenticated;

-- Empat fungsi baca Deal Maker: selain Owner, wakil juga boleh memilih email Deal Maker yang dilihat.
do $ubah$
declare f text; def text; baru text;
begin
  foreach f in array array['public.dm_beranda(text)', 'public.dm_transkrip(text)'] loop
    def := pg_get_functiondef(f::regprocedure);
    baru := regexp_replace(def, 'if\s+asli\s*=\s*''abdulaziez\.nashir@gmail\.com''\s+and\s+p_email\s+is\s+not\s+null\s+then',
      'if p_email is not null and (asli = ''abdulaziez.nashir@gmail.com'' or public.dm_boleh_wakili(asli, p_email)) then');
    if baru = def then raise exception 'Pola tidak ditemukan di %', f; end if;
    execute baru;
  end loop;
  foreach f in array array['public.dm_daftar_lead(text, text)', 'public.dm_daftar_sampah(text, integer, integer)'] loop
    def := pg_get_functiondef(f::regprocedure);
    baru := regexp_replace(def, '(raise\s+exception\s+''Akses khusus Deal Maker dan Pembina'';\s*end\s+if;)',
      '\1 if p_email is not null and public.dm_boleh_wakili(me, p_email) then me := lower(p_email); end if;');
    if baru = def then raise exception 'Pola tidak ditemukan di %', f; end if;
    execute baru;
  end loop;
end
$ubah$;

-- Cabut akses Zikri: tidak lagi Deal Maker aktif (semua fungsi Deal Maker menolaknya) dan tidak lagi staf aktif.
update public.deal_maker_pic set aktif = false, terima_lead = false where email = 'dzikrymaoelana@gmail.com';
update public.staf set aktif = false where email = 'dzikrymaoelana@gmail.com';
