-- Editor jam kosong per hari + pembaruan pemeriksa isu.
-- 3 Des 2026: jam kosong disimpan dari jam mulai aslinya (07.15 tetap 07.15, tidak dibulatkan), slot 10 menit dihitung dari jam itu.
-- Aturan isu 'jadwal_tidak_kelipatan_10' (jam kosong pengajar) juga dihapus dari isu_terdeteksi().
-- Perubahan pemeriksa (isu_terdeteksi): aturan "jam bukan kelipatan 10" untuk peserta dan sesi dihapus
-- (jadwal asli pengajar tidak dipaksa ke kisi 10 menit); ditambah aturan 'paket_hampir_habis'
-- (paket berakhir <= 14 hari atau baru habis <= 30 hari, belum ada daftar ulang dengan email yang sama).
-- Isi lengkap isu_terdeteksi() ada di database (lihat pg_get_functiondef); bagian baru:
--
--   select 'paket_hampir_habis', 'peringatan', 'peserta', p.id::text,
--          case when p.periode_berakhir < current_date then 'Paket sudah habis' else 'Paket hampir habis' end,
--          'Berakhir ' || to_char(p.periode_berakhir, 'DD-MM-YYYY') || ' (' || (p.periode_berakhir - current_date) || ' hari). Belum ada daftar ulang.',
--          'Ajak daftar ulang lewat WhatsApp, lalu catat daftar ulangnya.'
--     from p
--    where p.periode_berakhir is not null and p.periode_berakhir <= current_date + 14
--      and p.periode_berakhir >= current_date - 30
--      and not exists (select 1 from public.pendaftaran n where n.id > p.id and lower(n.email) = lower(p.email) and n.status <> 'dibatalkan')

create or replace function public.admin_set_jam_kosong(p_email text, p_hari integer, p_rentang json)
returns integer
language plpgsql security definer set search_path to 'public'
as $function$
declare v_email text; r json; a int; b int; n int := 0; m int;
begin
  if coalesce(auth.jwt() ->> 'email', '') not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com') then
    raise exception 'Hanya admin yang boleh mengubah jam kosong';
  end if;
  if p_hari < 1 or p_hari > 7 then raise exception 'Hari tidak valid'; end if;
  select email into v_email from public.pengajar where lower(email) = lower(p_email);
  if v_email is null then raise exception 'Pengajar tidak ditemukan'; end if;
  delete from public.jadwal_kosong where lower(pengajar_email) = lower(v_email) and hari = p_hari;
  for r in select * from json_array_elements(coalesce(p_rentang, '[]'::json)) loop
    a := public.menit_dari((r->>'mulai')::time);
    b := public.menit_dari((r->>'selesai')::time);
    m := a;
    while m + 10 <= b loop
      insert into public.jadwal_kosong (pengajar_email, hari, jam)
      values (v_email, p_hari, (m || ' minutes')::interval::time)
      on conflict do nothing;
      n := n + 1; m := m + 10;
    end loop;
  end loop;
  perform public.admin_periksa_isu();
  return n;
end;
$function$;
revoke all on function public.admin_set_jam_kosong(text, integer, json) from public, anon;
grant execute on function public.admin_set_jam_kosong(text, integer, json) to authenticated;
