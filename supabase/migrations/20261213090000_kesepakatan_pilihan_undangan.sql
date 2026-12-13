-- Kesepakatan jenis "pilihan": Owner menawarkan beberapa opsi akad (mis. Opsi 1 / Opsi 2),
-- staf memilih satu opsi, tanda tangan, lalu Owner menyetujui.
-- Kesepakatan bisa ditempel ke undangan tim pribadi: begitu orang itu mendaftar lewat undangannya,
-- kesepakatan langsung muncul di akunnya (halaman Tugas).

alter table public.kesepakatan drop constraint if exists kesepakatan_jenis_check;
alter table public.kesepakatan add constraint kesepakatan_jenis_check
  check (jenis in ('kerja', 'mukafaah', 'bonus', 'kontrak', 'pilihan'));

-- ks_owner_tawarkan: izinkan jenis 'pilihan'. ks_isi: wajib memilih salah satu opsi yang ditawarkan.
do $$
declare d text; lama text;
begin
  d := pg_get_functiondef('public.ks_owner_tawarkan(text, text, jsonb)'::regprocedure);
  lama := 'p_jenis not in (''kerja'', ''mukafaah'', ''bonus'', ''kontrak'')';
  if position(lama in d) = 0 then raise exception 'anchor ks_owner_tawarkan tidak ditemukan'; end if;
  execute replace(d, lama, 'p_jenis not in (''kerja'', ''mukafaah'', ''bonus'', ''kontrak'', ''pilihan'')');

  d := pg_get_functiondef('public.ks_isi(bigint, jsonb, text)'::regprocedure);
  lama := '  update public.kesepakatan set isian = p_isian';
  if position(lama in d) = 0 then raise exception 'anchor ks_isi tidak ditemukan'; end if;
  execute replace(d, lama,
    '  if k.jenis = ''pilihan'' and not exists (select 1 from jsonb_array_elements(coalesce(k.syarat -> ''opsi'', ''[]''::jsonb)) o
       where o ->> ''id'' = p_isian ->> ''opsi'') then
    raise exception ''Pilih salah satu opsi terlebih dahulu'';
  end if;
' || lama);
end $$;

-- Undangan bisa membawa kesepakatan: [{ "jenis": "...", "syarat": {...} }, ...]
alter table public.tim_undangan_pribadi add column if not exists kesepakatan jsonb not null default '[]'::jsonb;

-- Buat undangan: kesepakatan dari undangan lama yang belum dipakai (nama & peran sama) ikut dibawa.
create or replace function public.tim_undang_buat(p_peran text, p_nama text default null, p_guru_kunci text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare nm text := btrim(coalesce(p_nama, '')); ge text; tk text; u tim_undangan_pribadi; ks jsonb;
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  if p_peran not in ('hrd', 'dealmaker', 'guru') then raise exception 'Peran tidak dikenal'; end if;
  if p_peran = 'guru' then
    select b.email, b.nama into ge, nm from public.guru_belum_akun() b where b.kunci = p_guru_kunci;
    if ge is null then raise exception 'Guru tidak ditemukan atau sudah punya akun.'; end if;
  elsif length(nm) < 2 then
    raise exception 'Tulis nama orang yang diundang.';
  end if;
  select x.kesepakatan into ks from tim_undangan_pribadi x
   where x.peran = p_peran and x.dipakai_at is null and x.kesepakatan <> '[]'::jsonb
     and (case when ge is not null then x.guru_email = ge else lower(btrim(x.nama)) = lower(nm) end)
   order by x.dibuat_at desc limit 1;
  -- Satu orang hanya punya satu undangan yang masih berlaku.
  update tim_undangan_pribadi x set dibatalkan_at = now()
   where x.peran = p_peran and x.dipakai_at is null and x.dibatalkan_at is null
     and (case when ge is not null then x.guru_email = ge else lower(btrim(x.nama)) = lower(nm) end);
  tk := replace(gen_random_uuid()::text, '-', '');
  insert into tim_undangan_pribadi (token, peran, nama, guru_email, kesepakatan)
  values (tk, p_peran, nm, ge, coalesce(ks, '[]'::jsonb)) returning * into u;
  return jsonb_build_object('token', u.token, 'peran', u.peran, 'nama', u.nama, 'kedaluwarsa_at', u.kedaluwarsa_at,
    'kesepakatan', jsonb_array_length(u.kesepakatan));
end $$;

-- Daftar undangan: tandai undangan yang membawa kesepakatan.
create or replace function public.tim_undang_daftar() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.staf_owner(auth.jwt() ->> 'email') then raise exception 'Hanya Owner'; end if;
  return jsonb_build_object(
    'undangan', coalesce((select jsonb_agg(s.x order by s.dibuat_at desc) from (
        select u.dibuat_at, jsonb_build_object('token', case when public.tim_undang_status(u) = 'menunggu' then u.token end,
          'peran', u.peran, 'nama', u.nama, 'status', public.tim_undang_status(u),
          'kesepakatan', (select coalesce(jsonb_agg(e ->> 'judul'), '[]'::jsonb) from jsonb_array_elements(u.kesepakatan) e),
          'dibuat_at', u.dibuat_at, 'kedaluwarsa_at', u.kedaluwarsa_at, 'dipakai_at', u.dipakai_at, 'dipakai_email', u.dipakai_email) x
        from tim_undangan_pribadi u order by u.dibuat_at desc limit 60) s(dibuat_at, x)), '[]'::jsonb),
    'guru_belum', coalesce((select jsonb_agg(jsonb_build_object('kunci', b.kunci, 'nama', b.nama) order by b.nama) from public.guru_belum_akun() b), '[]'::jsonb),
    'anggota', jsonb_build_object(
      'guru', coalesce((select jsonb_agg(g.nama order by g.nama) from pengajar g
                where g.aktif and exists (select 1 from auth.users a where lower(a.email) = lower(g.email))), '[]'::jsonb),
      'guru_total', (select count(*) from pengajar g where g.aktif),
      'dealmaker', coalesce((select jsonb_agg(s.nama order by s.urutan) from staf s where s.aktif and s.peran = 'dealmaker'), '[]'::jsonb),
      'hrd', coalesce((select jsonb_agg(s.nama order by s.urutan) from staf s where s.aktif and s.peran in ('hrd', 'qc')), '[]'::jsonb)));
end $$;

-- Pakai undangan: kesepakatan yang dibawa undangan dibuat untuk akun ini, lalu arahkan ke halaman Tugas.
create or replace function public.tim_undang_pakai(p_token text, p_wa text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me text := lower(coalesce(auth.jwt() ->> 'email', ''));
  u tim_undangan_pribadi; hasil jsonb; nm text; e jsonb;
begin
  if me = '' then raise exception 'Silakan masuk dulu'; end if;
  select * into u from tim_undangan_pribadi where token = btrim(coalesce(p_token, '')) for update;
  if not found then raise exception 'Link undangan tidak dikenal. Minta link baru ke Owner.'; end if;
  if u.dipakai_at is not null and u.dipakai_email = me then
    return jsonb_build_object('peran', u.peran, 'nama', u.nama,
      'tujuan', case when u.kesepakatan <> '[]'::jsonb then 'admin.html#tugas'
                     when u.peran = 'guru' then 'profil.html' when u.peran = 'dealmaker' then 'admin.html' else 'hrd.html' end);
  end if;
  if public.tim_undang_status(u) <> 'menunggu' then
    raise exception 'Link undangan ini sudah %. Minta link baru ke Owner.', public.tim_undang_status(u);
  end if;
  if public.staf_owner(me) then raise exception 'Akun Owner tidak perlu mendaftar sebagai tim.'; end if;

  if u.peran = 'guru' then
    select nama into nm from pengajar where lower(email) = me;
    if found then raise exception 'Akun ini sudah tersambung sebagai guru %. Pakai email lain.', nm; end if;
    if exists (select 1 from staf where email = me) then
      raise exception 'Akun ini sudah terdaftar sebagai tim. Pakai email lain untuk akun guru.';
    end if;
    if not exists (select 1 from public.guru_belum_akun() b where b.email = u.guru_email) then
      raise exception 'Data guru ini sudah tersambung ke akun lain. Hubungi Owner.';
    end if;
    perform public._tim_sambung_guru(me, u.guru_email);
    hasil := jsonb_build_object('peran', 'guru', 'nama', u.nama, 'tujuan', 'profil.html');
  else
    hasil := public._tim_jadikan_staf(me, u.peran, u.nama, p_wa);
    for e in select * from jsonb_array_elements(u.kesepakatan) loop
      update kesepakatan set status = 'dibatalkan', diubah_at = now()
       where email = me and jenis = e ->> 'jenis' and status in ('ditawarkan', 'diisi', 'ditolak');
      insert into kesepakatan (email, jenis, syarat) values (me, e ->> 'jenis', coalesce(e -> 'syarat', '{}'::jsonb));
    end loop;
    if u.kesepakatan <> '[]'::jsonb then hasil := hasil || jsonb_build_object('tujuan', 'admin.html#tugas'); end if;
  end if;

  update tim_undangan_pribadi set dipakai_at = now(), dipakai_email = me where token = u.token;
  return hasil;
end $$;

revoke all on function public.tim_undang_buat(text, text, text), public.tim_undang_daftar(), public.tim_undang_pakai(text, text)
  from public, anon;
grant execute on function public.tim_undang_buat(text, text, text), public.tim_undang_daftar(), public.tim_undang_pakai(text, text)
  to authenticated;

-- Undangan HRD untuk Ustadzah Arifah, membawa formulir pilihan akad (Opsi 1 / Opsi 2).
insert into public.tim_undangan_pribadi (token, peran, nama, kesepakatan)
select replace(gen_random_uuid()::text, '-', ''), 'hrd', 'Ustadzah Arifah', jsonb_build_array(jsonb_build_object(
  'jenis', 'pilihan',
  'judul', 'Pembaruan Akad Kerja',
  'syarat', jsonb_build_object(
    'judul', 'Pembaruan Akad Kerja',
    'nama_lengkap', 'Ustadzah Arifah',
    'posisi', 'HRD & Koordinator Pengajar',
    'pengantar', 'Menindaklanjuti musyawarah sebelumnya terkait pembaruan akad kerja di Mahkota Tahfizh Online, berikut dua pilihan yang ditawarkan. Ustadzah memilih salah satu opsi beserta rincian tanggung jawabnya.',
    'opsi', jsonb_build_array(
      jsonb_build_object('id', '1', 'judul', 'Opsi 1', 'mukafaah', 500000,
        'ringkas', 'Tanpa ketentuan jam kerja harian. Waktu pengerjaan diatur sendiri.',
        'tugas', jsonb_build_array(
          'Rapat pengajar satu bulan sekali.',
          'Controlling halaqah, dengan waktu pelaksanaan yang fleksibel dan disesuaikan dengan keluangan Ustadzah. Kegiatan ini bertujuan memantau jalannya halaqah dan presensi pengajar, sekaligus menjadi bahan evaluasi untuk rapat pengajar bulanan.',
          'Recruitment pengajar, maksimal 3 kandidat dalam satu pekan. Waktu recruitment disesuaikan dengan keluangan Ustadzah.'),
        'ketentuan', jsonb_build_array(
          'Tidak ada ketentuan jam kerja harian; Ustadzah mengatur sendiri waktu pengerjaannya.',
          'Progres controlling halaqah, hasil interview kandidat, dan hasil evaluasi atau rapat tetap dilaporkan ke grup tim.')),
      jsonb_build_object('id', '2', 'judul', 'Opsi 2', 'mukafaah', 1000000,
        'ringkas', '4 jam kerja per hari, 1 hari libur dalam sepekan. Jam kerja bebas ditentukan sendiri.',
        'tugas', jsonb_build_array(
          'Recruitment pengajar secara rutin setiap hari kerja, tanpa batasan maksimal jumlah kandidat, menyesuaikan jumlah data kandidat yang masuk dan waktu.',
          'Controlling halaqah: memantau dan mengevaluasi pelaksanaan halaqah para pengajar.',
          'Evaluasi presensi harian pengajar: memantau kehadiran dan menindaklanjuti atau berkoordinasi dengan pengajar yang bersangkutan bila ada presensi yang perlu dievaluasi.',
          'Rapat pengajar maksimal 2 kali dalam sebulan (1 atau 2 kali sesuai kebutuhan dan kondisi lapangan; bisa dibagi dua gelombang bila pengajar banyak atau materi evaluasi padat).',
          'Rapat koordinasi dengan tim admin bila diperlukan, selama masih dalam alokasi jam kerja Ustadzah.'),
        'ketentuan', jsonb_build_array(
          'Waktu kerja 4 jam per hari dengan 1 hari libur dalam sepekan.',
          'Jam kerja bebas ditentukan sendiri setiap hari (misalnya Senin 08.00–12.00, hari berikutnya boleh jam berbeda) selama tetap 4 jam per hari.',
          'Menyampaikan laporan jam aktif di grup setiap kali mulai bekerja (mulai pukul sekian sampai pukul sekian), agar tim bisa menyesuaikan koordinasi dan diskusi.'))),
    'catatan', 'Sebagai perbandingan: admin bekerja 8 jam per hari dengan 1 hari libur sepekan dan gaji pokok Rp2.000.000 per bulan di luar bonus, karena tanggung jawab dan intensitas komunikasinya lebih tinggi. Opsi 2 menawarkan setengah gaji admin dengan setengah durasi jam kerja admin.',
    'penutup', 'Setelah ada kesepakatan bersama mengenai opsi yang dipilih beserta rincian tanggung jawabnya, kesepakatan ini menjadi landasan kerja sama ke depan.'))))
where not exists (select 1 from public.tim_undangan_pribadi where lower(nama) = 'ustadzah arifah' and dipakai_at is null and dibatalkan_at is null);
