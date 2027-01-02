-- Cuti: pindahkan jatah belajar ke periode berikutnya (laporan #21, disetujui Owner).
-- Versi aman: ditolak kalau sudah ada satu pun catatan sesi, honor sudah dibayar, atau cuti di tengah paket.
create table if not exists public.cuti_periode (
  id bigint generated always as identity primary key,
  pendaftaran_id bigint not null,
  dari text not null,
  ke text not null,
  sebelum jsonb not null,
  alasan text,
  oleh text not null,
  pada timestamptz not null default now()
);
alter table public.cuti_periode enable row level security;
revoke all on public.cuti_periode from anon, authenticated;

create or replace function public.admin_cuti_pindah_periode(p_id bigint, p_terapkan boolean default false, p_alasan text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  r pendaftaran; m text[]; awal int; akhir int; dari text; ke text; gel text; kg text; label_baru text;
  mulai_baru date; akhir_baru date; kel jsonb; k record;
begin
  if me not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh memindah periode'; end if;
  select * into r from pendaftaran where id = p_id and status = 'diterima' and dihapus_at is null for update;
  if not found then raise exception 'Data peserta tidak ditemukan'; end if;
  if coalesce(r.email, '') = '' then raise exception 'Email peserta kosong. Lengkapi dulu di Edit.'; end if;

  m := regexp_match(btrim(coalesce(r.periode_label, '')), '^P([0-9]+)(-[0-9]+(?:BLN|THN)-P([0-9]+))?$');
  if m is null then raise exception 'Tulisan periode "%" tidak bisa dibaca. Rapikan dulu di Edit (contoh: P78 atau P78-3BLN-P80).', coalesce(r.periode_label, 'kosong'); end if;
  awal := m[1]::int; akhir := coalesce(m[3]::int, awal);
  if akhir - awal + 1 <> greatest(coalesce(r.durasi, 1), 1) then
    raise exception 'Periode "%" tidak cocok dengan lama belajar % bulan. Rapikan dulu di Edit.', r.periode_label, coalesce(r.durasi, 1); end if;
  dari := 'P' || awal; ke := 'P' || (awal + 1);

  gel := case r.gelombang when 'gelombang_1' then 'gelombang_1' when 'gelombang_2' then 'gelombang_2' end;
  /* Gelombang di kelas guru lebih dipercaya daripada di formulir lama. */
  select case upper(gelombang) when 'G1' then 'gelombang_1' when 'G2' then 'gelombang_2' end into kg
    from kelas_murid where lower(peserta_email) = lower(r.email) and periode = dari order by id desc limit 1;
  gel := coalesce(kg, gel);
  if gel is null then raise exception 'Gelombang peserta belum diisi. Lengkapi dulu di Edit.'; end if;

  if exists (select 1 from pendaftaran d where d.id <> r.id and lower(d.email) = lower(r.email) and d.dihapus_at is null
             and lower(btrim(d.nama)) <> lower(btrim(r.nama))) then
    raise exception 'Email ini dipakai lebih dari satu nama peserta, jadi tidak aman dipindah otomatis.'; end if;
  if exists (select 1 from pendaftaran d cross join lateral (select regexp_match(coalesce(d.periode_label, ''), '^P([0-9]+)(?:.*P([0-9]+))?') g) x
             where d.id <> r.id and lower(d.email) = lower(r.email) and d.dihapus_at is null
               and d.status in ('diterima', 'menunggu_bayar', 'menunggu_verifikasi') and x.g is not null
               and coalesce(x.g[2], x.g[1])::int >= awal + 1) then
    raise exception 'Peserta sudah punya daftar ulang atau tagihan untuk periode berikutnya.'; end if;
  if exists (select 1 from kelas_murid c where lower(c.peserta_email) = lower(r.email)
             and coalesce(substring(c.periode from '^P([0-9]+)$')::int, 0) > awal) then
    raise exception 'Peserta sudah tercatat di kelas periode berikutnya.'; end if;
  if exists (select 1 from catatan_sesi s join kelas_murid c on c.id = s.kelas_id
             where lower(c.peserta_email) = lower(r.email) and c.periode = dari) then
    raise exception 'Sudah ada catatan sesi di %, jadi tidak bisa dipindah. Cuti di tengah periode belum didukung.', dari; end if;
  if exists (select 1 from kelas_murid c join mukafaah_bayar b on lower(b.pengajar_email) = lower(c.pengajar_email)
               and b.periode = c.periode and upper(b.gelombang) = upper(coalesce(c.gelombang, 'G1'))
             where lower(c.peserta_email) = lower(r.email) and c.periode = dari and b.status = 'lunas') then
    raise exception 'Mukafaah pengajar untuk % sudah dibayar. Hubungi Owner.', dari; end if;

  select mulai into mulai_baru from jadwal_gelombang where periode = ke and kode = gel;
  if mulai_baru is null then raise exception 'Jadwal % belum dibuat.', ke; end if;
  select berakhir into akhir_baru from jadwal_gelombang where periode = 'P' || (akhir + 1) and kode = gel;
  label_baru := case when m[2] is null then ke
    else ke || regexp_replace(m[2], 'P[0-9]+$', 'P' || (akhir + 1)) end;

  select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb) into kel from kelas_murid c
    where lower(c.peserta_email) = lower(r.email) and c.periode = dari;

  if p_terapkan then
    insert into cuti_periode (pendaftaran_id, dari, ke, sebelum, alasan, oleh)
    values (r.id, dari, ke, jsonb_build_object('pendaftaran', jsonb_build_object('periode_label', r.periode_label,
              'tanggal_halaqah', r.tanggal_halaqah, 'periode_berakhir', r.periode_berakhir, 'gelombang', r.gelombang), 'kelas', kel),
            nullif(btrim(p_alasan), ''), me);
    for k in select id from kelas_murid c where lower(c.peserta_email) = lower(r.email) and c.periode = dari loop
      update kelas_murid set periode = ke, periode_label = label_baru, mulai = mulai_baru, status = 'aktif' where id = k.id;
    end loop;
    update pendaftaran set periode_label = label_baru, tanggal_halaqah = mulai_baru,
      periode_berakhir = case when r.periode_berakhir is null then null else coalesce(akhir_baru, (r.periode_berakhir + interval '1 month')::date) end
     where id = r.id;
    /* Pagar terakhir: kalau peserta masih terhitung di periode lama, batalkan semuanya. */
    if exists (select 1 from _murid_periode(dari) a join pendaftaran d on d.id = a.id where lower(d.email) = lower(r.email)) then
      raise exception 'Peserta masih terhitung di % karena ada data lain (bukti bayar atau catatan Owner). Tidak ada yang diubah.', dari; end if;
  end if;

  return jsonb_build_object('nama', r.nama, 'dari', dari, 'ke', ke, 'label_lama', r.periode_label, 'label_baru', label_baru,
    'mulai', mulai_baru, 'gelombang', gel, 'diterapkan', p_terapkan,
    'guru', coalesce((select string_agg(distinct coalesce(p.nama, c ->> 'pengajar_email'), ', ') from jsonb_array_elements(kel) c
                      left join pengajar p on lower(p.email) = lower(c ->> 'pengajar_email')), r.pengampu_nama));
end $$;
revoke all on function public.admin_cuti_pindah_periode(bigint, boolean, text) from public, anon;
grant execute on function public.admin_cuti_pindah_periode(bigint, boolean, text) to authenticated;
