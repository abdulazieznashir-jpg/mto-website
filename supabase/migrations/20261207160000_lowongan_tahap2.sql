-- Formulir Tahap 2 Pengajar: hanya untuk pelamar yang statusnya sudah "tahap2" (lolos Tahap 1).
-- Jawaban disimpan di baris lamaran yang sama, supaya HRD melihat Tahap 1 dan Tahap 2 dalam satu tempat.
-- Berkas (CV, sertifikat, audio) tidak diunggah ke website; pelamar mengirimkannya ke admin lewat WhatsApp.
alter table public.lamaran_kerja
  add column if not exists tahap2 jsonb,
  add column if not exists tahap2_at timestamptz;

create or replace function public.kirim_tahap2(p_wa text, p_nama text, p_data jsonb)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  w text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
  n text := lower(trim(coalesce(p_nama, '')));
  target public.lamaran_kerja;
begin
  if char_length(w) < 9 or char_length(w) > 15 then raise exception 'Nomor WhatsApp belum valid'; end if;
  if char_length(n) < 2 then raise exception 'Nama wajib diisi'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Data formulir tidak valid'; end if;
  if char_length(p_data::text) > 20000 then raise exception 'Isian terlalu panjang'; end if;

  select * into target from public.lamaran_kerja
  where wa = w and lower(trim(nama)) = n and jenis in ('pengajar_1', 'pengajar_2') and status = 'tahap2'
  order by dibuat_at desc limit 1;
  if not found then
    raise exception 'Formulir Tahap 2 hanya untuk pelamar yang sudah lolos Tahap 1.';
  end if;

  update public.lamaran_kerja set tahap2 = p_data, tahap2_at = now() where id = target.id;
  return json_build_object('id', target.id);
end
$function$;

revoke all on function public.kirim_tahap2(text, text, jsonb) from public;
grant execute on function public.kirim_tahap2(text, text, jsonb) to anon, authenticated;

-- Cek status: tambahkan penanda Tahap 2 sudah diisi atau belum.
create or replace function public.cek_status_lamaran(p_wa text, p_nama text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  w text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
  n text := lower(trim(coalesce(p_nama, '')));
  hasil json;
begin
  if char_length(w) < 9 or char_length(w) > 15 then raise exception 'Nomor WhatsApp belum valid'; end if;
  if char_length(n) < 2 then raise exception 'Nama wajib diisi'; end if;
  if (select count(*) from public.cek_status_log where wa = w and dicatat_at > now() - interval '1 hour') >= 5 then
    raise exception 'Terlalu banyak percobaan. Coba lagi dalam satu jam.';
  end if;
  insert into public.cek_status_log (wa) values (w);
  select coalesce(json_agg(json_build_object(
      'posisi', case jenis when 'koordinator' then 'Koordinator Pengajar'
                           when 'deal_maker' then 'Deal Maker'
                           else 'Pengajar' end,
      'status', status,
      'tanggal', dibuat_at,
      'tahap2_terisi', tahap2_at is not null
    ) order by dibuat_at desc), '[]'::json)
  into hasil
  from public.lamaran_kerja
  where wa = w and lower(trim(nama)) = n;
  return hasil;
end
$function$;
