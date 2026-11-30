-- Lead sheet: draf data lengkap, kelengkapan, dan kirim ke After Sales.
-- Jalankan sekali di Supabase → SQL Editor. Tidak ada DROP.

alter table public.deal_maker_lead
  add column if not exists email text,
  add column if not exists tanggal_lahir date,
  add column if not exists jenis_kelamin text,
  add column if not exists peserta integer,
  add column if not exists durasi integer,
  add column if not exists hari_diminta text,
  add column if not exists jam_diminta text,
  add column if not exists bank_pembayaran text,
  add column if not exists pendaftaran_id bigint;

-- Daftar data yang masih kurang untuk dikirim ke After Sales (sama dengan aturan closing).
create or replace function public.dm_kurang_sheet(d public.deal_maker_lead)
returns text[]
language sql
immutable
set search_path = public
as $$
  select array_remove(array[
    case when nullif(trim(coalesce(d.nama, '')), '') is null then 'Nama' end,
    case when length(regexp_replace(coalesce(d.hp, ''), '\D', '', 'g')) < 9 then 'No. WhatsApp' end,
    case when nullif(trim(coalesce(d.email, '')), '') is null then 'Email' end,
    case when d.tanggal_lahir is null then 'Tanggal lahir' end,
    case when coalesce(d.jenis_kelamin, '') not in ('L', 'P') then 'Jenis kelamin' end,
    case when nullif(trim(coalesce(d.program, '')), '') is null then 'Program' end,
    case when lower(coalesce(d.kelas, '')) not in ('silver', 'gold', 'platinum') then 'Paket / kelas' end,
    case when d.durasi is null or d.durasi not in (1, 3) then 'Durasi' end,
    case when coalesce(d.peserta, 0) not between 1 and 10 then 'Jumlah peserta' end,
    case when coalesce(d.hari_diminta, '') not in ('weekday', 'weekend') then 'Hari belajar' end,
    case when nullif(trim(coalesce(d.jam_diminta, '')), '') is null then 'Jam mulai' end,
    case when coalesce(d.nominal, 0) <= 0 then 'Total pembayaran' end,
    case when coalesce(d.bank_pembayaran, '') not in ('BSI', 'BCA Syariah', 'Mandiri', 'CIMB Niaga', 'BRI') then 'Rekening tujuan' end
  ], null);
$$;

-- Simpan draf dari form "Lengkapi data". Tidak mengirim apa pun.
create or replace function public.dm_simpan_draf_sheet(p_sheet_id text, p_data jsonb)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d public.deal_maker_lead;
begin
  if auth.uid() is null or not public.dm_izin(me) then raise exception 'Akses khusus Deal Maker dan Owner'; end if;
  select * into d from public.deal_maker_lead where sheet_id = p_sheet_id;
  if not found then raise exception 'Lead tidak ditemukan'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and lower(coalesce(d.pic_email, '')) <> me then
    raise exception 'Lead ini bukan tanggung jawab Anda';
  end if;
  update public.deal_maker_lead set
    email = coalesce(nullif(lower(trim(p_data->>'email')), ''), email),
    tanggal_lahir = coalesce(nullif(p_data->>'tanggal_lahir', '')::date, tanggal_lahir),
    jenis_kelamin = coalesce(nullif(p_data->>'jenis_kelamin', ''), jenis_kelamin),
    peserta = coalesce(nullif(p_data->>'peserta', '')::integer, peserta),
    durasi = coalesce(nullif(p_data->>'durasi', '')::integer, durasi),
    hari_diminta = coalesce(nullif(p_data->>'hari_diminta', ''), hari_diminta),
    jam_diminta = coalesce(nullif(p_data->>'jam_diminta', ''), jam_diminta),
    bank_pembayaran = coalesce(nullif(p_data->>'bank_pembayaran', ''), bank_pembayaran),
    nominal = coalesce(nullif(p_data->>'nominal', '')::bigint, nominal)
  where sheet_id = p_sheet_id
  returning * into d;
  return json_build_object('kurang', public.dm_kurang_sheet(d));
end;
$$;

-- Kelengkapan dan status pendaftaran untuk daftar lead sheet yang sudah Closing.
create or replace function public.dm_kelengkapan_sheet(p_ids text[])
returns table(sheet_id text, kurang text[], pendaftaran_id bigint, status_pendaftaran text)
language plpgsql
security definer
set search_path = public
as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null or not public.dm_izin(me) then raise exception 'Akses khusus Deal Maker dan Owner'; end if;
  return query
  select d.sheet_id, public.dm_kurang_sheet(d), d.pendaftaran_id, p.status
    from public.deal_maker_lead d
    left join public.pendaftaran p on p.id = d.pendaftaran_id
   where d.sheet_id = any(p_ids)
     and (me = 'abdulaziez.nashir@gmail.com' or lower(coalesce(d.pic_email, '')) = me);
end;
$$;

-- Kirim ke After Sales. Lead yang sudah pernah terkirim lalu di-rollback memakai verifikasi bukti
-- pada pendaftaran yang sama (tidak membuat duplikat).
create or replace function public.dm_kirim_sheet_ke_as(p_sheet_id text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  d public.deal_maker_lead;
  st text;
  kurang text[];
  r json;
begin
  if auth.uid() is null or not public.dm_izin(me) then raise exception 'Akses khusus Deal Maker dan Owner'; end if;
  select * into d from public.deal_maker_lead where sheet_id = p_sheet_id;
  if not found then raise exception 'Lead tidak ditemukan'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and lower(coalesce(d.pic_email, '')) <> me then
    raise exception 'Lead ini bukan tanggung jawab Anda';
  end if;
  if d.pendaftaran_id is not null then
    select p.status into st from public.pendaftaran p where p.id = d.pendaftaran_id;
    if st = 'diterima' then raise exception 'Sudah ada di After Sales'; end if;
    if st = 'menunggu_verifikasi' then
      return public.dm_verifikasi_bukti(d.pendaftaran_id);
    end if;
  end if;
  kurang := public.dm_kurang_sheet(d);
  if coalesce(array_length(kurang, 1), 0) > 0 then
    raise exception 'Data belum lengkap. Belum diisi: %', array_to_string(kurang, ', ');
  end if;
  r := public.dm_tandai_closing_v4('sheet', p_sheet_id, d.hp, d.email, d.program, d.kelas, d.jenis_kelamin,
        d.tanggal_lahir, d.peserta, d.durasi, d.hari_diminta, d.jam_diminta, null, 'baru',
        coalesce(d.tanggal_closing, current_date), d.nominal, d.bank_pembayaran, null, null);
  update public.deal_maker_lead set pendaftaran_id = (r->>'pendaftaran_id')::bigint where sheet_id = p_sheet_id;
  return r;
end;
$$;

revoke all on function public.dm_kurang_sheet(public.deal_maker_lead) from public, anon;
revoke all on function public.dm_simpan_draf_sheet(text, jsonb) from public, anon;
revoke all on function public.dm_kelengkapan_sheet(text[]) from public, anon;
revoke all on function public.dm_kirim_sheet_ke_as(text) from public, anon;
grant execute on function public.dm_simpan_draf_sheet(text, jsonb) to authenticated;
grant execute on function public.dm_kelengkapan_sheet(text[]) to authenticated;
grant execute on function public.dm_kirim_sheet_ke_as(text) to authenticated;
