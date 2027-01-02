-- Tanya balik ke pelapor bug: pertanyaan tampil di halaman pelapor sampai dijawab.
-- Pertanyaan diisi lewat SQL (jadwal cek bug / Owner). Untuk bertanya lagi: isi pertanyaan baru DAN kosongkan jawaban.
alter table public.laporan_bug
  add column if not exists pertanyaan text not null default '',
  add column if not exists jawaban text not null default '',
  add column if not exists riwayat_tanya text not null default '';

create or replace function public.lapor_bug_jawab(p_id bigint, p_jawaban text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_jawab text := left(btrim(coalesce(p_jawaban, '')), 1000); v_nama text;
begin
  if v_email = '' then raise exception 'Masuk dulu.'; end if;
  if length(v_jawab) < 2 then raise exception 'Tulis dulu jawabannya.'; end if;
  update laporan_bug set jawaban = v_jawab, diubah_at = now(),
         riwayat_tanya = right(riwayat_tanya || 'Tanya: ' || pertanyaan || E'\nJawab: ' || v_jawab || E'\n', 6000)
   where id = p_id and email = v_email and pertanyaan <> '' and jawaban = '' and status in ('baru', 'dikerjakan')
   returning nama into v_nama;
  if not found then raise exception 'Pertanyaan ini sudah dijawab atau sudah ditutup.'; end if;
  if not public.staf_owner(v_email) then
    insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url)
    values ('laporan_bug', 'Jawaban laporan bug #' || p_id || ': ' || coalesce(nullif(v_nama, ''), v_email), left(v_jawab, 140), p_id::text,
            'abdulaziez.nashir@gmail.com', '/admin?laporan=1');
  end if;
end $$;

revoke all on function public.lapor_bug_jawab(bigint, text) from public, anon;
grant execute on function public.lapor_bug_jawab(bigint, text) to authenticated;
