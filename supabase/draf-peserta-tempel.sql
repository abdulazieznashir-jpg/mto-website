-- Tambah data peserta lewat teks template: draf dari hasil tempel, cek kelengkapan, lalu jadi pendaftaran.
-- Tidak memakai AI. Teks diurai oleh aturan label di aplikasi, lalu divalidasi di sini.

create table if not exists public.draf_peserta (
  id              bigint generated always as identity primary key,
  pic_email       text not null,
  kasus           text not null check (kasus in ('saya_sendiri', 'ortu_untuk_anak', 'ortu_untuk_dewasa', 'pasangan', 'anak_untuk_ortu', 'kerabat')),
  data            jsonb not null,
  kurang          text[] not null default '{}',
  status          text not null default 'draf' check (status in ('draf', 'dipindahkan')),
  pendaftaran_id  bigint references public.pendaftaran(id),
  dibuat_oleh     text not null,
  dibuat_at       timestamptz not null default now(),
  diperbarui_at   timestamptz not null default now()
);

alter table public.draf_peserta enable row level security;
revoke all on public.draf_peserta from public, anon, authenticated;

-- Daftar data yang belum lengkap untuk draf. Pendaftar (orang lain) wajib dicatat kecuali peserta mendaftar sendiri.
create or replace function public.draf_kurang(d jsonb, p_kasus text)
returns text[]
language plpgsql
stable
set search_path = public
as $$
declare
  k text[] := '{}';
  wa text := regexp_replace(coalesce(d->>'wa', ''), '\D', '', 'g');
  em text := lower(trim(coalesce(d->>'email', '')));
  tgl date;
  anak boolean;
begin
  if nullif(trim(coalesce(d->>'nama', '')), '') is null then k := k || 'Nama peserta'; end if;
  if length(wa) < 9 then k := k || 'No. WhatsApp peserta'; end if;
  if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or em like 'pending+%' then k := k || 'Email peserta'; end if;
  begin tgl := (d->>'tgl')::date; exception when others then tgl := null; end;
  if tgl is null or tgl > current_date then k := k || 'Tanggal lahir'; end if;
  if coalesce(d->>'jk', '') not in ('P', 'L') then k := k || 'Jenis kelamin'; end if;
  if coalesce(d->>'program', '') not in ('Tahsin · Pra Tahsin', 'Tahsin · Reguler', 'Tahfidz · Ziyadah', 'Tahfidz · Muroja''ah') then k := k || 'Program'; end if;
  if lower(coalesce(d->>'kelas', '')) not in ('silver', 'gold', 'platinum') then k := k || 'Paket / kelas'; end if;
  if coalesce(d->>'durasi', '') not in ('1', '3') then k := k || 'Durasi'; end if;
  if coalesce(d->>'hari', '') not in ('weekday', 'weekend') then k := k || 'Hari belajar'; end if;
  if coalesce(d->>'jam', '') !~ '^\d{2}:\d{2}$' then k := k || 'Jam mulai'; end if;

  anak := tgl is not null and tgl > (current_date - interval '18 years')::date;
  if anak then
    if nullif(trim(coalesce(d->>'pendaftar_nama', '')), '') is null then k := k || 'Nama orang tua/wali'; end if;
    if length(regexp_replace(coalesce(d->>'pendaftar_wa', ''), '\D', '', 'g')) < 9 then k := k || 'WhatsApp orang tua/wali'; end if;
    if coalesce(d->>'pendaftar_hub', '') not in ('ayah', 'ibu', 'wali', 'lainnya') then k := k || 'Hubungan dengan peserta'; end if;
    if upper(trim(coalesce(d->>'setuju_wali', ''))) <> 'SETUJU' then k := k || 'Persetujuan orang tua/wali'; end if;
  elsif p_kasus <> 'saya_sendiri' then
    if nullif(trim(coalesce(d->>'pendaftar_nama', '')), '') is null then k := k || 'Nama pendaftar'; end if;
    if length(regexp_replace(coalesce(d->>'pendaftar_wa', ''), '\D', '', 'g')) < 9 then k := k || 'WhatsApp pendaftar'; end if;
    if upper(trim(coalesce(d->>'izin', ''))) <> 'SETUJU' then k := k || 'Izin peserta'; end if;
  end if;
  return k;
end
$$;

revoke all on function public.draf_kurang(jsonb, text) from public, anon, authenticated;

-- Simpan hasil tempel sebagai draf (admin dan PIC Deal Maker)
create or replace function public.buat_draf_peserta(p_kasus text, p_data jsonb)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  kurang text[];
  id_baru bigint;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com')
     and not public.dm_izin(me) then
    raise exception 'Akses khusus admin dan Deal Maker';
  end if;
  if p_kasus not in ('saya_sendiri', 'ortu_untuk_anak', 'ortu_untuk_dewasa', 'pasangan', 'anak_untuk_ortu', 'kerabat') then
    raise exception 'Jenis pendaftaran tidak dikenal';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Data peserta kosong'; end if;
  kurang := public.draf_kurang(p_data, p_kasus);
  insert into public.draf_peserta (pic_email, kasus, data, kurang, dibuat_oleh)
  values (me, p_kasus, p_data, kurang, me)
  returning id into id_baru;
  return json_build_object('id', id_baru, 'kurang', kurang);
end
$$;

revoke all on function public.buat_draf_peserta(text, jsonb) from public, anon;
grant execute on function public.buat_draf_peserta(text, jsonb) to authenticated;

-- Daftar draf milik PIC (admin melihat semua)
create or replace function public.daftar_draf_peserta()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com')
     and not public.dm_izin(me) then
    raise exception 'Akses khusus admin dan Deal Maker';
  end if;
  return coalesce((
    select json_agg(x order by x.dibuat_at desc) from (
      select d.id, d.kasus, d.data, d.kurang, d.status, d.pendaftaran_id, d.pic_email, d.dibuat_at
        from public.draf_peserta d
       where d.status = 'draf'
         and (me = 'abdulaziez.nashir@gmail.com' or d.pic_email = me)
       order by d.dibuat_at desc
       limit 100
    ) x
  ), '[]'::json);
end
$$;

revoke all on function public.daftar_draf_peserta() from public, anon;
grant execute on function public.daftar_draf_peserta() to authenticated;

-- Jadikan pendaftaran (hanya jika data lengkap). Status menunggu_bayar, lalu closing lewat alur yang sudah ada.
create or replace function public.jadikan_pendaftaran_dari_draf(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  dr public.draf_peserta;
  d jsonb;
  kurang text[];
  wa text;
  tgl date;
  anak boolean;
  harga bigint;
  baru public.pendaftaran;
  wid bigint;
  wa_wali text;
  teks constant text := 'Saya selaku orang tua/wali peserta menyetujui Mahkota Tahfidz Online memproses data pribadi anak saya (identitas, kontak, jadwal belajar, dan pembayaran) untuk keperluan program belajar, sesuai UU No. 27 Tahun 2022. Persetujuan ini dapat saya cabut sewaktu-waktu.';
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com')
     and not public.dm_izin(me) then
    raise exception 'Akses khusus admin dan Deal Maker';
  end if;
  select * into dr from public.draf_peserta where id = p_id and status = 'draf' for update;
  if not found then raise exception 'Draf tidak ditemukan atau sudah dipindahkan'; end if;
  if me <> 'abdulaziez.nashir@gmail.com' and dr.pic_email <> me then raise exception 'Draf ini bukan milik Anda'; end if;

  d := dr.data;
  kurang := public.draf_kurang(d, dr.kasus);
  if coalesce(array_length(kurang, 1), 0) > 0 then
    raise exception 'Data belum lengkap, belum bisa dijadikan pendaftaran. Belum diisi: %', array_to_string(kurang, ', ');
  end if;

  wa := regexp_replace(d->>'wa', '\D', '', 'g');
  if wa like '0%' then wa := '62' || substr(wa, 2); end if;
  tgl := (d->>'tgl')::date;
  anak := tgl > (current_date - interval '18 years')::date;
  harga := case lower(d->>'kelas') when 'silver' then 199000 when 'gold' then 349000 when 'platinum' then 499000 end * (d->>'durasi')::bigint;

  insert into public.pendaftaran (
    email, nama, wa, jenis_kelamin, tanggal_lahir, kota, kelas, durasi, peserta, total, program,
    hari_diminta, jam_diminta, ringkasan, status, batas_bayar, sumber, tipe_pendaftar, dealmaker_email
  ) values (
    lower(trim(d->>'email')), trim(d->>'nama'), wa, d->>'jk', tgl, nullif(trim(coalesce(d->>'kota', '')), ''), lower(d->>'kelas'), (d->>'durasi')::int, 1, harga, d->>'program',
    d->>'hari', (d->>'jam')::time,
    concat_ws(E'\n',
      'Input admin dari draf (' || dr.kasus || ')',
      case when anak then null else 'Didaftarkan oleh: ' || coalesce(d->>'pendaftar_nama', '-') || ' (' || coalesce(d->>'pendaftar_hub', '-') || '), WA ' || coalesce(d->>'pendaftar_wa', '-') end,
      nullif(trim(coalesce(d->>'pekerjaan', '')), '') ,
      nullif(trim(coalesce(d->>'doa', '')), '')
    ),
    'menunggu_bayar', now() + interval '2 days', 'admin', 'baru', dr.pic_email
  ) returning * into baru;

  if anak then
    wa_wali := regexp_replace(d->>'pendaftar_wa', '\D', '', 'g');
    if wa_wali like '0%' then wa_wali := '62' || substr(wa_wali, 2); end if;
    select w.id into wid from public.wali w where w.wa = wa_wali and lower(w.nama) = lower(trim(d->>'pendaftar_nama')) limit 1;
    if wid is null then
      insert into public.wali (nama, wa) values (trim(d->>'pendaftar_nama'), wa_wali) returning id into wid;
    end if;
    insert into public.pendaftaran_wali (pendaftaran_id, wali_id, hubungan) values (baru.id, wid, d->>'pendaftar_hub');
    update public.pendaftaran set nama_wali = trim(d->>'pendaftar_nama'), wa_wali = wa_wali where id = baru.id;
    insert into public.persetujuan_wali (pendaftaran_id, wali_id, nama_penyetuju, hubungan, wa_penyetuju, teks_persetujuan, metode, dicatat_oleh)
    values (baru.id, wid, trim(d->>'pendaftar_nama'), d->>'pendaftar_hub', wa_wali, teks, 'whatsapp', me);
  end if;

  update public.draf_peserta set status = 'dipindahkan', pendaftaran_id = baru.id, diperbarui_at = now() where id = dr.id;
  return json_build_object('berhasil', true, 'pendaftaran_id', baru.id, 'nama', baru.nama);
end
$$;

revoke all on function public.jadikan_pendaftaran_dari_draf(bigint) from public, anon;
grant execute on function public.jadikan_pendaftaran_dari_draf(bigint) to authenticated;

-- Hapus draf (hanya yang belum dipindahkan)
create or replace function public.hapus_draf_peserta(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com')
     and not public.dm_izin(me) then
    raise exception 'Akses khusus admin dan Deal Maker';
  end if;
  delete from public.draf_peserta
   where id = p_id and status = 'draf' and (me = 'abdulaziez.nashir@gmail.com' or pic_email = me);
  if not found then raise exception 'Draf tidak ditemukan atau bukan milik Anda'; end if;
  return json_build_object('berhasil', true);
end
$$;

revoke all on function public.hapus_draf_peserta(bigint) from public, anon;
grant execute on function public.hapus_draf_peserta(bigint) to authenticated;
