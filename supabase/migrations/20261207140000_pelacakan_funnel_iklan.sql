-- Pelacakan funnel iklan: jawaban penyaring di formulir "Tanya Admin" disimpan,
-- supaya kualitas chat bisa dianalisis (bukan hanya tertulis di pesan WhatsApp).
alter table public.kontak_masuk
  add column if not exists untuk text,
  add column if not exists mulai text,
  add column if not exists dari_iklan boolean,
  add column if not exists halaman text;

comment on column public.kontak_masuk.untuk is 'Jawaban formulir: belajar untuk siapa';
comment on column public.kontak_masuk.mulai is 'Jawaban formulir: kapan ingin mulai';
comment on column public.kontak_masuk.dari_iklan is 'Pengunjung datang dari iklan (fbclid/utm) pada sesi ini';
comment on column public.kontak_masuk.halaman is 'Halaman asal formulir';

-- Dipanggil halaman tepat setelah daftar_kontak_v2. Hanya baris baru (<= 24 jam, sama dengan jendela duplikat daftar_kontak_v2) dengan nomor WA
-- yang sama yang bisa diubah, dan hanya dengan nilai dari daftar pilihan formulir.
create or replace function public.kontak_kualifikasi(
  p_id bigint, p_wa text, p_untuk text, p_mulai text, p_dari_iklan boolean, p_halaman text
) returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if p_untuk not in ('Diri sendiri', 'Anak', 'Pasangan / keluarga') then return; end if;
  if p_mulai not in ('Secepatnya, minggu ini', 'Bulan ini', 'Masih mencari informasi') then return; end if;
  update public.kontak_masuk set
    untuk = p_untuk,
    mulai = p_mulai,
    dari_iklan = coalesce(p_dari_iklan, false),
    halaman = case when p_halaman ~ '^[a-z0-9-]{1,60}$' then p_halaman end
  where id = p_id
    and regexp_replace(wa, '[^0-9]', '', 'g') = regexp_replace(coalesce(p_wa, ''), '[^0-9]', '', 'g')
    and dibuat_at > now() - interval '24 hours';
end
$function$;

revoke all on function public.kontak_kualifikasi(bigint, text, text, text, boolean, text) from public;
grant execute on function public.kontak_kualifikasi(bigint, text, text, text, boolean, text) to anon, authenticated;
