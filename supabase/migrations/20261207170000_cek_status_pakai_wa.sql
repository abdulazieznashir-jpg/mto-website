-- Cek status lamaran cukup dengan nomor WhatsApp (tanpa nama), karena nama sering berbeda ejaan.
-- Semua format nomor disamakan: 0812..., 62812..., +62 812..., 812..., spasi/strip diabaikan.
create or replace function public.wa_kanon(p text)
returns text
language sql
immutable
as $function$
  select case
    when d like '62%' then '0' || substr(d, 3)
    when d like '8%' then '0' || d
    else d
  end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') d) x
$function$;

create or replace function public.cek_status_lamaran_wa(p_wa text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  w text := public.wa_kanon(p_wa);
  hasil json;
begin
  if char_length(w) < 10 or char_length(w) > 15 then raise exception 'Nomor WhatsApp belum valid'; end if;
  if (select count(*) from public.cek_status_log where wa = w and dicatat_at > now() - interval '1 hour') >= 10 then
    raise exception 'Terlalu banyak percobaan. Coba lagi dalam satu jam.';
  end if;
  insert into public.cek_status_log (wa) values (w);
  select coalesce(json_agg(json_build_object(
      'posisi', case jenis when 'koordinator' then 'Koordinator Pengajar'
                           when 'deal_maker' then 'Deal Maker'
                           else 'Pengajar' end,
      'status', status,
      'tanggal', dibuat_at,
      'tahap2_terisi', tahap2_at is not null,
      'wa_akhir', right(w, 4)
    ) order by dibuat_at desc), '[]'::json)
  into hasil
  from public.lamaran_kerja
  where public.wa_kanon(wa) = w;
  return hasil;
end
$function$;

revoke all on function public.cek_status_lamaran_wa(text) from public;
grant execute on function public.cek_status_lamaran_wa(text) to anon, authenticated;

-- Formulir Tahap 2: dicocokkan dengan nomor WhatsApp saja. Nama tetap disimpan di jawaban.
create or replace function public.kirim_tahap2(p_wa text, p_nama text, p_data jsonb)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  w text := public.wa_kanon(p_wa);
  target public.lamaran_kerja;
begin
  if char_length(w) < 10 or char_length(w) > 15 then raise exception 'Nomor WhatsApp belum valid'; end if;
  if char_length(trim(coalesce(p_nama, ''))) < 2 then raise exception 'Nama wajib diisi'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Data formulir tidak valid'; end if;
  if char_length(p_data::text) > 20000 then raise exception 'Isian terlalu panjang'; end if;

  select * into target from public.lamaran_kerja
  where public.wa_kanon(wa) = w and jenis in ('pengajar_1', 'pengajar_2') and status = 'tahap2'
  order by dibuat_at desc limit 1;
  if not found then
    raise exception 'Formulir Tahap 2 hanya untuk pelamar yang sudah lolos Tahap 1.';
  end if;

  update public.lamaran_kerja set tahap2 = p_data, tahap2_at = now() where id = target.id;
  return json_build_object('id', target.id);
end
$function$;

-- Revisi: kartu status menampilkan sapaan nama depan (bukan nama lengkap) dan jenis kelamin untuk doa.
create or replace function public.cek_status_lamaran_wa(p_wa text)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  w text := public.wa_kanon(p_wa);
  hasil json;
begin
  if char_length(w) < 10 or char_length(w) > 15 then raise exception 'Nomor WhatsApp belum valid'; end if;
  if (select count(*) from public.cek_status_log where wa = w and dicatat_at > now() - interval '1 hour') >= 10 then
    raise exception 'Terlalu banyak percobaan. Coba lagi dalam satu jam.';
  end if;
  insert into public.cek_status_log (wa) values (w);
  select coalesce(json_agg(json_build_object(
      'posisi', case jenis when 'koordinator' then 'Koordinator Pengajar'
                           when 'deal_maker' then 'Deal Maker'
                           else 'Pengajar' end,
      'status', status,
      'tanggal', dibuat_at,
      'tahap2_terisi', tahap2_at is not null,
      'tahap2_at', tahap2_at,
      'wa_akhir', right(w, 4),
      'nama_depan', initcap(split_part(trim(nama), ' ', 1)),
      'jk', case upper(coalesce(data ->> 'Jenis Kelamin', '')) when 'IKHWAN' then 'L' when 'AKHWAT' then 'P' end
    ) order by dibuat_at desc), '[]'::json)
  into hasil
  from public.lamaran_kerja
  where public.wa_kanon(wa) = w;
  return hasil;
end
$function$;
