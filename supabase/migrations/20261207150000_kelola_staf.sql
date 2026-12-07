-- Kelola staf dari dashboard Owner + tugas Koordinator, QC, dan Media Sosial.
-- Sumber tugas tambahan: "Jobdesk per Posisi MTO (DRAFT)" 12 Nov 2026 (bagian 4, 6, 7).
-- Staf baru ditambahkan Owner lewat staf_tambah; tugas yang PIC-nya cocok dengan kata kunci nama
-- (misalnya 'Fauzan') otomatis menjadi miliknya. Tidak ada DROP.


insert into public.tugas_master (id, nama, kategori, siklus, jenis, pic_nama, pic, keterangan, sop, bukti, aktif, sumber) values
  (70, 'Terbitkan 1 konten per hari', 'Media Sosial', 'harian', 'centang', 'Harits (belum punya akun admin)', '{}', 'KPI Nov 2026: 26 konten per bulan', 'Jobdesk per Posisi (DRAFT) bagian 4', 'Tautan konten yang terbit hari ini', true, 'Jobdesk per Posisi MTO (DRAFT)'),
  (71, 'Balas komentar dan DM maksimal 1 jam', 'Media Sosial', 'harian', 'centang', 'Harits (belum punya akun admin)', '{}', 'KPI Nov 2026: pesan dibalas 100%; 40 leads organik per bulan', 'Jobdesk per Posisi (DRAFT) bagian 4', 'Tidak ada komentar atau DM yang lewat 1 jam tanpa balasan', true, 'Jobdesk per Posisi MTO (DRAFT)'),
  (72, 'Kumpulkan testimoni', 'Media Sosial', 'mingguan', 'centang', 'Harits (belum punya akun admin)', '{}', 'KPI Nov 2026: 4 testimoni per bulan', 'Jobdesk per Posisi (DRAFT) bagian 4', 'Folder Testimoni bertambah', true, 'Jobdesk per Posisi MTO (DRAFT)'),
  (73, 'Rekap kehadiran pengajar ke grup', 'Koordinator Pengajar', 'harian', 'centang', 'Fauzan, Arifah (belum punya akun admin)', '{}', 'Setiap hari. KPI Nov 2026: kehadiran 95%, rekap absensi tepat waktu 100%', 'SOP Koordinator Pengajar v1.0', 'Rekap terkirim di grup (tangkapan layar)', true, 'Jobdesk per Posisi MTO (DRAFT)'),
  (74, 'Respons komplain maksimal 1x24 jam', 'Koordinator Pengajar', 'insidental', 'centang', 'Fauzan, Arifah (belum punya akun admin)', '{}', 'Tahap 10 alur SOP Koordinator Pengajar', 'SOP Koordinator Pengajar v1.0', 'Komplain tercatat dan dibalas kurang dari 24 jam', true, 'Jobdesk per Posisi MTO (DRAFT)'),
  (75, 'Cek dan isi presensi pengajar', 'QC Pengajar', 'harian', 'centang', 'Ustadz Fauzan (belum punya akun admin)', '{}', 'Tugas QC (Akad QC Pasal 2)', 'Akad QC Pasal 2; Logbook QC', 'Presensi pengajar hari ini terisi', true, 'Jobdesk per Posisi MTO (DRAFT)'),
  (76, 'Pantau grup halaqah dan periksa laporan pengajar', 'QC Pengajar', 'harian', 'centang', 'Ustadz Fauzan (belum punya akun admin)', '{}', 'Tugas QC (Akad QC Pasal 2)', 'Akad QC Pasal 2; Logbook QC', 'Temuan dicatat di Logbook QC Pengajar MTO', true, 'Jobdesk per Posisi MTO (DRAFT)'),
  (77, 'Rekap temuan pekanan ke Owner', 'QC Pengajar', 'mingguan', 'centang', 'Ustadz Fauzan (belum punya akun admin)', '{}', 'Tugas QC (Akad QC Pasal 2)', 'Akad QC Pasal 2', 'Rekap terkirim ke Owner (tangkapan layar)', true, 'Jobdesk per Posisi MTO (DRAFT)'),
  (78, 'Observasi kelas (tiap pengajar minimal sekali per bulan)', 'QC Pengajar', 'insidental', 'durasi', 'Ustadz Fauzan (belum punya akun admin)', '{}', 'KPI Nov 2026: 30 pengajar diobservasi; kepuasan 4,5 dari 5', 'Roadmap MTO; Akad QC', 'Catatan observasi di Logbook QC Pengajar MTO', true, 'Jobdesk per Posisi MTO (DRAFT)')
on conflict (id) do nothing;

-- Daftar semua staf untuk Owner (termasuk yang nonaktif), dengan jumlah tugas aktifnya.
create or replace function public.staf_daftar()
returns json
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.staf_owner(me) then raise exception 'Kelola staf hanya untuk Owner'; end if;
  return coalesce((select json_agg(json_build_object(
      'email', s.email, 'nama', s.nama, 'peran', s.peran, 'aktif', s.aktif,
      'jumlah_tugas', (select count(*) from public.tugas_master m where m.aktif and s.email = any(m.pic))
    ) order by s.aktif desc, s.urutan, s.nama) from public.staf s), '[]'::json);
end
$function$;

-- Tambah atau perbarui staf. p_tugas_dari: kata kunci nama PIC di daftar tugas (misalnya 'Fauzan'); boleh kosong.
create or replace function public.staf_tambah(p_email text, p_nama text, p_peran text, p_tugas_dari text default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  mail text := lower(btrim(coalesce(p_email, '')));
  nm text := btrim(coalesce(p_nama, ''));
  kunci text := nullif(btrim(coalesce(p_tugas_dari, '')), '');
  urut integer;
begin
  if not public.staf_owner(me) then raise exception 'Kelola staf hanya untuk Owner'; end if;
  if mail !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'Email tidak valid'; end if;
  if public.staf_owner(mail) then raise exception 'Owner tidak perlu didaftarkan sebagai staf'; end if;
  if nm = '' then raise exception 'Nama wajib diisi'; end if;
  if p_peran not in ('aftersales', 'dealmaker', 'koordinator', 'medsos', 'lainnya') then raise exception 'Peran tidak dikenal'; end if;
  select coalesce(max(urutan), 0) + 1 into urut from public.staf;
  insert into public.staf (email, nama, peran, aktif, urutan) values (mail, nm, p_peran, true, urut)
  on conflict (email) do update set nama = excluded.nama, peran = excluded.peran, aktif = true;
  if kunci is not null then
    update public.tugas_master
      set pic = array_append(pic, mail),
          pic_nama = replace(pic_nama, ' (belum punya akun admin)', '')
      where pic_nama ilike '%' || kunci || '%' and not (mail = any(pic));
  end if;
  return public.staf_daftar();
end
$function$;

-- Aktifkan / nonaktifkan staf (staf nonaktif tidak bisa absen dan tidak muncul di rekap).
create or replace function public.staf_atur_aktif(p_email text, p_aktif boolean)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not public.staf_owner(me) then raise exception 'Kelola staf hanya untuk Owner'; end if;
  update public.staf set aktif = coalesce(p_aktif, false) where email = lower(btrim(coalesce(p_email, '')));
  if not found then raise exception 'Staf tidak ditemukan'; end if;
  return public.staf_daftar();
end
$function$;

revoke all on function public.staf_daftar(), public.staf_tambah(text, text, text, text), public.staf_atur_aktif(text, boolean) from public, anon;
grant execute on function public.staf_daftar(), public.staf_tambah(text, text, text, text), public.staf_atur_aktif(text, boolean) to authenticated;
