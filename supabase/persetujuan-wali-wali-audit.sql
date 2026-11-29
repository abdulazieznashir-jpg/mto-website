-- Persetujuan wali untuk peserta di bawah 18 tahun, tabel wali dan relasi anak-wali, serta jejak perubahan pendaftaran.
-- Dasar: UU 27/2022 Pasal 25; PP 33/2026 (ringkasan sumber: persetujuan orang tua/wali untuk data anak).
-- Teks persetujuan di bawah ini adalah DRAF dan perlu ditinjau konsultan hukum sebelum dipakai resmi.

-- 1. Wali dan relasi anak-wali (satu wali bisa punya beberapa anak)
create table if not exists public.wali (
  id        bigint generated always as identity primary key,
  nama      text not null,
  wa        text not null,
  email     text,
  dibuat_at timestamptz not null default now()
);

create table if not exists public.pendaftaran_wali (
  pendaftaran_id bigint not null references public.pendaftaran(id) on delete cascade,
  wali_id        bigint not null references public.wali(id) on delete cascade,
  hubungan       text not null default 'wali' check (hubungan in ('ayah', 'ibu', 'wali', 'lainnya')),
  primary key (pendaftaran_id, wali_id)
);

alter table public.wali enable row level security;
alter table public.pendaftaran_wali enable row level security;
revoke all on public.wali from public, anon, authenticated;
revoke all on public.pendaftaran_wali from public, anon, authenticated;

-- Isi dari kolom lama nama_wali / wa_wali (kolom lama tetap dibiarkan sebagai cadangan)
insert into public.wali (nama, wa)
select distinct on (p.wa_wali, coalesce(p.nama_wali, 'Wali')) coalesce(p.nama_wali, 'Wali'), p.wa_wali
  from public.pendaftaran p
 where p.wa_wali is not null
   and not exists (
     select 1 from public.wali w
      where w.wa = p.wa_wali and w.nama = coalesce(p.nama_wali, 'Wali')
   )
 order by p.wa_wali, coalesce(p.nama_wali, 'Wali'), p.id;

insert into public.pendaftaran_wali (pendaftaran_id, wali_id)
select p.id, w.id
  from public.pendaftaran p
  join public.wali w on w.wa = p.wa_wali and w.nama = coalesce(p.nama_wali, 'Wali')
 where p.wa_wali is not null
on conflict do nothing;

-- 2. Persetujuan wali (dicatat per peserta, bisa dicabut)
create table if not exists public.persetujuan_wali (
  id              bigint generated always as identity primary key,
  pendaftaran_id  bigint not null references public.pendaftaran(id) on delete cascade,
  wali_id         bigint references public.wali(id),
  nama_penyetuju  text not null,
  hubungan        text not null check (hubungan in ('ayah', 'ibu', 'wali', 'lainnya')),
  wa_penyetuju    text not null,
  teks_persetujuan text not null,
  metode          text not null check (metode in ('whatsapp', 'formulir', 'tatap_muka', 'lainnya')),
  disetujui_at    timestamptz not null default now(),
  dicabut_at      timestamptz,
  dicatat_oleh    text not null
);

alter table public.persetujuan_wali enable row level security;
revoke all on public.persetujuan_wali from public, anon, authenticated;

-- Peserta di bawah 18 tahun (dihitung dari tanggal lahir)
create or replace function public.anak_di_bawah_umur(p public.pendaftaran)
returns boolean
language sql
stable
set search_path = public
as $$
  select p.tanggal_lahir is not null and p.tanggal_lahir > (current_date - interval '18 years')::date
$$;

revoke all on function public.anak_di_bawah_umur(public.pendaftaran) from public, anon, authenticated;

-- Blokir status diterima (closing) untuk anak tanpa persetujuan wali yang aktif. Berlaku untuk semua jalur.
create or replace function public.trg_cek_persetujuan_wali()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'diterima' and (tg_op = 'INSERT' or old.status is distinct from 'diterima') then
    if public.anak_di_bawah_umur(new)
       and not exists (
         select 1 from public.persetujuan_wali s
          where s.pendaftaran_id = new.id and s.dicabut_at is null
       ) then
      raise exception 'Peserta di bawah 18 tahun: persetujuan orang tua/wali belum tercatat. Catat persetujuan wali sebelum closing.';
    end if;
  end if;
  return new;
end
$$;

drop trigger if exists cek_persetujuan_wali on public.pendaftaran;
create trigger cek_persetujuan_wali
  before insert or update of status on public.pendaftaran
  for each row execute function public.trg_cek_persetujuan_wali();

-- Catat persetujuan (admin dan PIC Deal Maker)
create or replace function public.catat_persetujuan_wali(
  p_pendaftaran_id bigint,
  p_nama text,
  p_hubungan text,
  p_wa text,
  p_metode text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r public.pendaftaran;
  wid bigint;
  sid bigint;
  wa_bersih text := regexp_replace(coalesce(p_wa, ''), '\D', '', 'g');
  teks constant text := 'Saya selaku orang tua/wali peserta menyetujui Mahkota Tahfidz Online memproses data pribadi anak saya (identitas, kontak, jadwal belajar, dan pembayaran) untuk keperluan program belajar, sesuai UU No. 27 Tahun 2022. Persetujuan ini dapat saya cabut sewaktu-waktu.';
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com')
     and not public.dm_izin(me) then
    raise exception 'Akses khusus admin dan Deal Maker';
  end if;
  select * into r from public.pendaftaran where id = p_pendaftaran_id;
  if not found then raise exception 'Pendaftar tidak ditemukan'; end if;
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com')
     and lower(coalesce(r.dealmaker_email, '')) <> me then
    raise exception 'Pendaftar ini bukan lead Anda';
  end if;
  if nullif(trim(coalesce(p_nama, '')), '') is null then raise exception 'Nama penyetuju wajib diisi'; end if;
  if p_hubungan not in ('ayah', 'ibu', 'wali', 'lainnya') then raise exception 'Hubungan tidak valid'; end if;
  if length(wa_bersih) < 9 then raise exception 'Nomor WhatsApp penyetuju tidak valid'; end if;
  if p_metode not in ('whatsapp', 'formulir', 'tatap_muka', 'lainnya') then raise exception 'Metode persetujuan tidak valid'; end if;

  select w.id into wid from public.wali w where w.wa = wa_bersih and lower(w.nama) = lower(trim(p_nama)) limit 1;
  if wid is null then
    insert into public.wali (nama, wa) values (trim(p_nama), wa_bersih) returning id into wid;
  end if;

  insert into public.pendaftaran_wali (pendaftaran_id, wali_id, hubungan)
  values (p_pendaftaran_id, wid, p_hubungan)
  on conflict (pendaftaran_id, wali_id) do update set hubungan = excluded.hubungan;

  insert into public.persetujuan_wali (pendaftaran_id, wali_id, nama_penyetuju, hubungan, wa_penyetuju, teks_persetujuan, metode, dicatat_oleh)
  values (p_pendaftaran_id, wid, trim(p_nama), p_hubungan, wa_bersih, teks, p_metode, me)
  returning id into sid;

  return json_build_object('berhasil', true, 'id', sid);
end
$$;

revoke all on function public.catat_persetujuan_wali(bigint, text, text, text, text) from public, anon;
grant execute on function public.catat_persetujuan_wali(bigint, text, text, text, text) to authenticated;

-- Cabut persetujuan (tetap tersimpan sebagai riwayat)
create or replace function public.cabut_persetujuan_wali(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh mencabut persetujuan';
  end if;
  update public.persetujuan_wali set dicabut_at = now() where id = p_id and dicabut_at is null;
  if not found then raise exception 'Persetujuan tidak ditemukan atau sudah dicabut'; end if;
  return json_build_object('berhasil', true, 'id', p_id);
end
$$;

revoke all on function public.cabut_persetujuan_wali(bigint) from public, anon;
grant execute on function public.cabut_persetujuan_wali(bigint) to authenticated;

-- 3. Jejak perubahan pendaftaran (tabel hanya bisa ditambah, tidak bisa diubah dari aplikasi)
create table if not exists public.audit_perubahan (
  id          bigint generated always as identity primary key,
  tabel       text not null,
  row_id      text not null,
  aksi        text not null,
  oleh        text not null,
  data_lama   jsonb,
  data_baru   jsonb,
  dicatat_at  timestamptz not null default now()
);

alter table public.audit_perubahan enable row level security;
revoke all on public.audit_perubahan from public, anon, authenticated;

create or replace function public.trg_audit_pendaftaran()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_perubahan (tabel, row_id, aksi, oleh, data_lama, data_baru)
  values (
    'pendaftaran',
    case when tg_op = 'DELETE' then old.id::text else new.id::text end,
    tg_op,
    lower(coalesce(auth.jwt() ->> 'email', 'sistem')),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return case when tg_op = 'DELETE' then old else new end;
end
$$;

drop trigger if exists audit_pendaftaran on public.pendaftaran;
create trigger audit_pendaftaran
  after insert or update or delete on public.pendaftaran
  for each row execute function public.trg_audit_pendaftaran();

-- 4. Jenis kelamin satu format: L dan P (sesuai SOP closing)
update public.pendaftaran set jenis_kelamin = 'L' where jenis_kelamin = 'laki-laki';
update public.pendaftaran set jenis_kelamin = 'P' where jenis_kelamin = 'perempuan';

-- 5. Detail After Sales ikut menampilkan status persetujuan wali dan nama wali
create or replace function public.admin_detail_after_sales(p_id bigint)
returns json
language plpgsql
security definer
set search_path = public
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', '')); hasil json;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'mahkota.to3@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka detail peserta';
  end if;
  select json_build_object(
    'id', p.id, 'nama', p.nama, 'email', p.email, 'wa', p.wa, 'program', p.program, 'kelas', p.kelas, 'durasi', p.durasi, 'peserta', p.peserta,
    'jenis_kelamin', p.jenis_kelamin, 'tanggal_lahir', p.tanggal_lahir, 'kota', p.kota, 'hari_diminta', p.hari_diminta, 'jam_diminta', p.jam_diminta,
    'total', p.total, 'bank_pembayaran', p.bank_pembayaran, 'status', p.status, 'sumber', p.sumber, 'tipe_pendaftar', p.tipe_pendaftar, 'dealmaker_email', p.dealmaker_email,
    'dibuat_at', p.dibuat_at, 'batas_bayar', p.batas_bayar, 'bukti_at', p.bukti_at, 'diterima_at', p.diterima_at,
    'lunas_at', p.lunas_at, 'masuk_grup_at', p.masuk_grup_at, 'ringkasan', p.ringkasan, 'pengampu_nama', p.pengampu_nama,
    'gelombang', p.gelombang, 'periode_label', p.periode_label, 'tanggal_halaqah', p.tanggal_halaqah, 'link_grup', p.link_grup,
    'anak_di_bawah_umur', public.anak_di_bawah_umur(p),
    'persetujuan_wali_aktif', exists (select 1 from public.persetujuan_wali s where s.pendaftaran_id = p.id and s.dicabut_at is null),
    'wali', coalesce((
      select json_agg(json_build_object('nama', w.nama, 'wa', w.wa, 'hubungan', pw.hubungan) order by w.nama)
        from public.pendaftaran_wali pw join public.wali w on w.id = pw.wali_id
       where pw.pendaftaran_id = p.id
    ), '[]'::json)
  ) into hasil from public.pendaftaran p
  where p.id = p_id and p.status = 'diterima'
    and not exists (select 1 from public.dm_lead_sampah s where s.sumber = 'pendaftaran' and s.source_id = p.id::text);
  if hasil is null then raise exception 'Data peserta After Sales tidak ditemukan'; end if;
  return hasil;
end
$function$;
