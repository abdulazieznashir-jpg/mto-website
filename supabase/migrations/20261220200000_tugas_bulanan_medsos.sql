-- Siklus tugas 'bulanan' (tenggat = akhir bulan + tenggat_hari) dan tugas admin medsos versi baru.
alter table public.tugas_master drop constraint if exists tugas_master_siklus_check;
alter table public.tugas_master add constraint tugas_master_siklus_check
  check (siklus = any (array['harian','mingguan','bulanan','awal_periode','pertengahan_periode','akhir_periode','insidental']));

create or replace function public.tugas_jatuh(p_siklus text, p_tenggat smallint, p_muncul smallint, p_hari_minggu smallint, d date)
returns table(kunci date, kelompok text)
language plpgsql immutable set search_path to 'public'
as $function$
declare
  bln date; h date; t date; terbaik date; grup text; jarak integer; jarak_min integer := 99;
begin
  if p_siklus in ('harian', 'insidental') or p_siklus is null then
    kunci := d; kelompok := null; return next; return;
  end if;
  if p_siklus = 'mingguan' then
    kunci := d - (extract(isodow from d)::integer - 1) + (coalesce(p_hari_minggu, 5) - 1);
    kelompok := null; return next; return;
  end if;
  if p_tenggat is null then return; end if;
  if p_siklus = 'bulanan' then
    for bln in select generate_series(date_trunc('month', d)::date - interval '2 month', date_trunc('month', d)::date + interval '1 month', interval '1 month')::date loop
      t := (bln + interval '1 month')::date - 1 + p_tenggat;   -- hari terakhir bulan + selisih
      if d between t - coalesce(p_muncul, 1) and t + 3 then
        jarak := abs(d - t);
        if jarak < jarak_min then jarak_min := jarak; terbaik := t; end if;
      end if;
    end loop;
    if terbaik is not null then kunci := terbaik; kelompok := null; return next; end if;
    return;
  end if;
  for bln in select generate_series(date_trunc('month', d)::date - interval '2 month', date_trunc('month', d)::date + interval '1 month', interval '1 month')::date loop
    foreach h in array array[bln + 9, bln + 24] loop
      t := h + p_tenggat;
      if d between t - coalesce(p_muncul, 1) and t + 3 then
        jarak := abs(d - t);
        if jarak < jarak_min then
          jarak_min := jarak; terbaik := t;
          grup := case when extract(day from h) = 10 then 'G1' else 'G2' end;
        end if;
      end if;
    end loop;
  end loop;
  if terbaik is not null then kunci := terbaik; kelompok := grup; return next; end if;
end
$function$;

-- Tugas lama admin medsos (belum punya penanggung jawab) diganti daftar baru dari Owner.
update public.tugas_master set aktif = false where id in (70, 71, 72);

insert into public.tugas_master (id, nama, kategori, siklus, jenis, pic_nama, pic, keterangan, bukti, aktif, sumber, tenggat_hari, muncul_hari, hari_minggu) values
  (100, 'Pembuatan konten', 'Media Sosial', 'harian', 'centang', 'Admin Media Sosial',
        (select coalesce(array_agg(email), '{}') from public.staf where peran = 'medsos' and aktif), 'Tugas harian admin medsos', 'Tautan / file konten hari ini', true, 'Arahan Owner 20 Des 2026', null, 1, null),
  (101, 'Belajar AI dan upgrading ilmu Social Media Specialist', 'Media Sosial', 'harian', 'centang', 'Admin Media Sosial',
        (select coalesce(array_agg(email), '{}') from public.staf where peran = 'medsos' and aktif), 'Tugas harian admin medsos', 'Catatan singkat yang dipelajari hari ini', true, 'Arahan Owner 20 Des 2026', null, 1, null),
  (102, 'Evaluasi konten yang sudah ter-upload selama 1 pekan', 'Media Sosial', 'mingguan', 'centang', 'Admin Media Sosial',
        (select coalesce(array_agg(email), '{}') from public.staf where peran = 'medsos' and aktif), 'Tenggat hari Minggu', 'Catatan evaluasi pekan ini', true, 'Arahan Owner 20 Des 2026', null, 1, 7),
  (103, 'Buat konten planner untuk bulan berikutnya', 'Media Sosial', 'bulanan', 'centang', 'Admin Media Sosial',
        (select coalesce(array_agg(email), '{}') from public.staf where peran = 'medsos' and aktif), 'Contoh: planner bulan Februari dibuat di akhir Januari. Tenggat 7 hari sebelum akhir bulan', 'File content planner', true, 'Arahan Owner 20 Des 2026', -7, 7, null),
  (104, 'Mengirim 30 konten yang dibuat di bulan ini', 'Media Sosial', 'bulanan', 'centang', 'Admin Media Sosial',
        (select coalesce(array_agg(email), '{}') from public.staf where peran = 'medsos' and aktif), 'Contoh: 30 konten bulan Desember dikirim di akhir Desember. Tenggat hari terakhir bulan', 'Tautan folder 30 konten', true, 'Arahan Owner 20 Des 2026', 0, 5, null),
  (105, 'Mengirim statistik perkembangan akun beserta evaluasi dan tindak lanjut', 'Media Sosial', 'bulanan', 'centang', 'Admin Media Sosial',
        (select coalesce(array_agg(email), '{}') from public.staf where peran = 'medsos' and aktif), 'Tenggat tanggal 3 bulan berikutnya', 'Laporan statistik + evaluasi + tindak lanjut', true, 'Arahan Owner 20 Des 2026', 3, 5, null)
on conflict (id) do nothing;
