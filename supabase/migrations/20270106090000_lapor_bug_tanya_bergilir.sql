-- Lapor bug: bertanya ke orang yang tepat, bisa dijawab "tidak tahu" dan diteruskan.
-- Satu laporan hanya punya SATU pertanyaan aktif, dipegang SATU orang (laporan_bug.tanya_ke). Dasarnya: design/referensi-tanya-bug.md
-- Tetap cocok dengan cara lama (UPDATE laporan_bug SET pertanyaan = '...', jawaban = ''): pemicu mengarahkannya ke pelapor,
-- atau ke tanya_ke bila kolom itu ikut diisi, lalu mengirim notifikasi.

alter table public.laporan_bug
  add column if not exists tanya_ke text not null default '',          -- email yang sedang ditunggu jawabannya
  add column if not exists tanya_at timestamptz,
  add column if not exists tidak_tahu text[] not null default '{}',    -- yang sudah menjawab "tidak tahu" untuk pertanyaan ini
  add column if not exists ingat_at timestamptz,
  add column if not exists ingat_kali int not null default 0;

create table if not exists public.laporan_bug_pesan (
  id bigint generated always as identity primary key,
  laporan_id bigint not null references public.laporan_bug (id) on delete cascade,
  dari_email text not null default '',   -- '' = Pembina / pengecekan bug
  dari_nama text not null default '',
  ke_email text not null default '',
  ke_nama text not null default '',
  jenis text not null check (jenis in ('tanya', 'jawab', 'teruskan', 'tidak_tahu', 'arsip')),
  isi text not null default '',
  dibuat_at timestamptz not null default clock_timestamp()
);
create index if not exists laporan_bug_pesan_laporan on public.laporan_bug_pesan (laporan_id, id);
create index if not exists laporan_bug_tanya_ke on public.laporan_bug (tanya_ke) where tanya_ke <> '';
alter table public.laporan_bug_pesan enable row level security;
revoke all on public.laporan_bug_pesan from anon, authenticated;

-- Petugas tempat bertanya. Ganti orang: cukup ubah tabel staf (After Sales) atau email di baris ini (peserta baru).
create or replace function public._lapor_petugas()
returns table (email text, nama text, urusan text) language sql stable security definer set search_path to 'public' as $$
  select lower(s.email), s.nama, case when s.peran = 'aftersales' then 'peserta lama' else 'pendaftaran peserta baru' end
  from staf s where s.aktif and (s.peran = 'aftersales' or lower(s.email) = 'mahkota.to15@gmail.com')
$$;

create or replace function public._lapor_owner()
returns text language sql stable security definer set search_path to 'public' as $$
  select lower(u.email) from auth.users u where public.staf_owner(u.email) order by u.created_at limit 1
$$;

create or replace function public._lapor_nama(p_email text)
returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce(case when public.staf_owner(p_email) or p_email = '' then 'Pembina' end,
    (select nullif(s.nama, '') from staf s where lower(s.email) = lower(p_email) limit 1),
    (select nullif(g.nama, '') from pengajar g where lower(g.email) = lower(p_email) limit 1), p_email)
$$;

-- Siapa saja yang boleh ditanya oleh p_oleh untuk laporan ini. Dipakai untuk mengisi pilihan DAN memeriksa kiriman.
-- Yang sudah menjawab "tidak tahu" tidak ditawarkan lagi; setelah 3 orang tidak tahu, pertanyaan wajib kembali ke Pembina.
create or replace function public._lapor_tujuan(p_id bigint, p_oleh text)
returns table (email text, nama text, urusan text, jenis text) language plpgsql stable security definer set search_path to 'public' as $$
declare l laporan_bug%rowtype; v_owner boolean := public.staf_owner(p_oleh); v_petugas boolean; v_lewat text[];
begin
  select * into l from laporan_bug b where b.id = p_id;
  if not found then return; end if;
  v_petugas := exists (select 1 from _lapor_petugas() t where t.email = lower(p_oleh));
  if not v_owner and cardinality(l.tidak_tahu) >= 2 then return; end if;   -- orang ketiga yang tidak tahu: kembali ke Pembina
  v_lewat := case when v_owner then '{}'::text[] else l.tidak_tahu || lower(p_oleh) end;
  return query
    select x.email, x.nama, x.urusan, x.jenis from (
      select lower(l.email) as email, _lapor_nama(l.email) as nama, 'pelapor'::text as urusan, 'pelapor'::text as jenis, 1 as u where not public.staf_owner(l.email)
      union all
      select t.email, t.nama, t.urusan, 'petugas', 2 from _lapor_petugas() t where t.email <> lower(l.email)
      union all
      select lower(g.email), g.nama, 'pengajar', 'pengajar', 3 from pengajar g
       where (v_owner or v_petugas) and g.aktif and lower(g.email) <> lower(l.email) and not public.staf_owner(g.email)
         and lower(g.email) not in (select t.email from _lapor_petugas() t)
         and exists (select 1 from auth.users a where lower(a.email) = lower(g.email))   -- yang tidak punya akun tidak akan pernah melihatnya
    ) x where x.email <> all (v_lewat) order by x.u, x.nama;
end $$;

-- Notifikasi ke lonceng yang memang dibaca orang itu: admin lewat notifikasi_admin, selain itu lewat notifikasi.
create or replace function public._lapor_kabari(p_email text, p_id bigint, p_judul text, p_isi text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if public.staf_owner(p_email) or exists (select 1 from _lapor_petugas() t where t.email = lower(p_email))
     or exists (select 1 from deal_maker_pic d where lower(d.email) = lower(p_email) and d.aktif) then
    insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima, url) values ('laporan_bug', p_judul, left(p_isi, 140), p_id::text, lower(p_email), '/admin?laporan=1');
  else
    insert into notifikasi (email, judul, isi) values (lower(p_email), p_judul, left(p_isi, 140) || ' (buka halaman Saya untuk menjawab)');
  end if;
end $$;

-- Pertanyaan yang ditulis langsung ke tabel (pengecekan bug lewat SQL).
create or replace function public._lapor_bug_pemicu()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if coalesce(current_setting('lapor.fungsi', true), '') = '1' then return new; end if;
  if new.pertanyaan <> '' and new.jawaban = '' and
     (new.pertanyaan is distinct from old.pertanyaan or old.jawaban <> '' or new.tanya_ke is distinct from old.tanya_ke) then
    new.tanya_ke := lower(case when new.tanya_ke <> '' and new.tanya_ke is distinct from old.tanya_ke then new.tanya_ke else new.email end);
    if new.tanya_ke <> lower(new.email) and not exists (select 1 from _lapor_tujuan(new.id, _lapor_owner()) t where t.email = new.tanya_ke) then
      raise exception 'tanya_ke % tidak dikenal atau belum punya akun.', new.tanya_ke;
    end if;
    new.tanya_at := now(); new.tidak_tahu := '{}'; new.ingat_at := null; new.ingat_kali := 0;
    insert into laporan_bug_pesan (laporan_id, ke_email, ke_nama, jenis, isi) values (new.id, new.tanya_ke, _lapor_nama(new.tanya_ke), 'tanya', new.pertanyaan);
    if new.status in ('baru', 'dikerjakan') and not public.staf_owner(new.tanya_ke) then
      perform _lapor_kabari(new.tanya_ke, new.id, 'Pertanyaan soal laporan bug #' || new.id, new.pertanyaan);
    end if;
  elsif new.pertanyaan = '' or new.jawaban <> '' then
    new.tanya_ke := '';
  end if;
  return new;
end $$;
drop trigger if exists lapor_bug_pemicu on public.laporan_bug;
create trigger lapor_bug_pemicu before update on public.laporan_bug for each row execute function public._lapor_bug_pemicu();

-- Percakapan yang boleh dilihat p_oleh: Pembina semua; yang lain hanya pesan dari atau untuk dirinya.
create or replace function public._lapor_pesan(p_id bigint, p_oleh text)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('dari', m.dari_nama, 'ke', m.ke_nama, 'jenis', m.jenis, 'isi', m.isi, 'at', m.dibuat_at,
           'saya', case when public.staf_owner(p_oleh) then m.dari_email = '' or m.dari_email = p_oleh else m.dari_email = p_oleh end) order by m.id), '[]'::jsonb)
  from laporan_bug_pesan m where m.laporan_id = p_id and (public.staf_owner(p_oleh) or m.dari_email = p_oleh or m.ke_email = p_oleh)
$$;

-- Owner: semua laporan. Yang lain: laporannya sendiri, ditambah `tugas` = pertanyaan dari laporan orang lain yang menunggu jawabannya.
create or replace function public.lapor_bug_daftar()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_owner boolean;
begin
  if v_email = '' then raise exception 'Masuk dulu.'; end if;
  v_owner := public.staf_owner(v_email);
  return jsonb_build_object('owner', v_owner,
    'laporan', (select coalesce(jsonb_agg(
        (to_jsonb(x) - 'tidak_tahu' - 'ingat_at' - 'ingat_kali' - 'tanya_ke')
        || jsonb_build_object('pesan', _lapor_pesan(x.id, v_email), 'untuk_saya', x.tanya_ke = v_email,
             'menunggu', case when x.tanya_ke <> '' and x.status in ('baru', 'dikerjakan') then _lapor_nama(x.tanya_ke) else '' end)
        -- jawaban orang lain tidak bocor ke pelapor
        || case when v_owner then '{}'::jsonb else jsonb_build_object('pertanyaan', case when x.tanya_ke = v_email then x.pertanyaan else '' end, 'jawaban', '', 'riwayat_tanya', '') end
        order by x.dibuat_at desc), '[]'::jsonb)
      from (select * from laporan_bug l where v_owner or l.email = v_email
             order by (l.status in ('selesai', 'bukan_bug')), l.dibuat_at desc limit 100) x),
    'tugas', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'nama', _lapor_nama(t.email), 'halaman', t.halaman, 'catatan', t.catatan, 'harapan', t.harapan,
        'ada_gambar', t.gambar is not null, 'status', t.status, 'dibuat_at', t.dibuat_at, 'pertanyaan', t.pertanyaan, 'tanya_at', t.tanya_at, 'pesan', _lapor_pesan(t.id, v_email)) order by t.tanya_at), '[]'::jsonb)
      from laporan_bug t where not v_owner and t.tanya_ke = v_email and t.email <> v_email and t.status in ('baru', 'dikerjakan')));
end $$;

create or replace function public.lapor_bug_tujuan(p_id bigint)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if v_email = '' then raise exception 'Masuk dulu.'; end if;
  if not public.staf_owner(v_email) and not exists (select 1 from laporan_bug where id = p_id and tanya_ke = v_email and status in ('baru', 'dikerjakan')) then
    raise exception 'Pertanyaan ini sudah dijawab atau sudah ditutup.';
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from _lapor_tujuan(p_id, v_email) t);
end $$;

-- Pembina bertanya ke pelapor, petugas, atau pengajar.
create or replace function public.lapor_bug_tanya(p_id bigint, p_ke text, p_teks text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_teks text := left(btrim(coalesce(p_teks, '')), 1000); v_ke text := lower(btrim(coalesce(p_ke, ''))); l laporan_bug%rowtype;
begin
  if not public.staf_owner(v_email) then raise exception 'Khusus Owner.'; end if;
  if length(v_teks) < 5 then raise exception 'Tulis dulu pertanyaannya.'; end if;
  select * into l from laporan_bug where id = p_id for update;
  if not found then raise exception 'Laporan tidak ditemukan.'; end if;
  if l.status not in ('baru', 'dikerjakan') then raise exception 'Laporan ini sudah ditutup. Ubah dulu statusnya ke "Sedang dikerjakan".'; end if;
  if not exists (select 1 from _lapor_tujuan(p_id, v_email) t where t.email = v_ke) then raise exception 'Pilih dulu orang yang mau ditanya.'; end if;
  perform set_config('lapor.fungsi', '1', true);
  update laporan_bug set pertanyaan = v_teks, jawaban = '', tanya_ke = v_ke, tanya_at = now(), tidak_tahu = '{}', ingat_at = null, ingat_kali = 0, status = 'dikerjakan', diubah_at = now() where id = p_id;
  perform set_config('lapor.fungsi', '', true);
  insert into laporan_bug_pesan (laporan_id, dari_email, dari_nama, ke_email, ke_nama, jenis, isi) values (p_id, v_email, 'Pembina', v_ke, _lapor_nama(v_ke), 'tanya', v_teks);
  perform _lapor_kabari(v_ke, p_id, 'Pertanyaan soal laporan bug #' || p_id, v_teks);
end $$;

-- p_pertanyaan: teks pertanyaan yang dilihat penjawab, supaya jawaban tidak menempel ke pertanyaan yang baru diganti.
drop function if exists public.lapor_bug_jawab(bigint, text);
create or replace function public.lapor_bug_jawab(p_id bigint, p_jawaban text, p_pertanyaan text default null)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_jawab text := left(btrim(coalesce(p_jawaban, '')), 1000); v_nama text; l laporan_bug%rowtype; v_pelapor boolean;
begin
  if v_email = '' then raise exception 'Masuk dulu.'; end if;
  if length(v_jawab) < 2 then raise exception 'Tulis dulu jawabannya.'; end if;
  select * into l from laporan_bug where id = p_id for update;
  if not found or l.tanya_ke <> v_email or l.pertanyaan = '' or l.jawaban <> '' or l.status not in ('baru', 'dikerjakan') then
    raise exception 'Pertanyaan ini sudah dijawab atau sudah ditutup.';
  end if;
  if p_pertanyaan is not null and p_pertanyaan <> l.pertanyaan then raise exception 'Pertanyaannya baru saja diganti. Tutup, lalu buka lagi.'; end if;
  v_nama := _lapor_nama(v_email); v_pelapor := lower(l.email) = v_email;
  perform set_config('lapor.fungsi', '1', true);
  update laporan_bug set jawaban = case when v_pelapor then v_jawab else v_nama || ': ' || v_jawab end, tanya_ke = '', diubah_at = now(),
         riwayat_tanya = right(riwayat_tanya || 'Tanya: ' || l.pertanyaan || E'\nJawab' || case when v_pelapor then '' else ' (' || v_nama || ')' end || ': ' || v_jawab || E'\n', 6000)
   where id = p_id;
  perform set_config('lapor.fungsi', '', true);
  insert into laporan_bug_pesan (laporan_id, dari_email, dari_nama, jenis, isi) values (p_id, v_email, v_nama, 'jawab', v_jawab);
  if not public.staf_owner(v_email) then
    perform _lapor_kabari(_lapor_owner(), p_id, 'Jawaban laporan bug #' || p_id || ': ' || v_nama, v_jawab);
  end if;
end $$;

-- "Saya tidak tahu": diteruskan ke p_ke, atau dikembalikan ke Pembina bila p_ke kosong.
create or replace function public.lapor_bug_tidak_tahu(p_id bigint, p_ke text, p_catatan text, p_pertanyaan text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_email text := lower(coalesce(auth.jwt() ->> 'email', '')); v_ke text := lower(btrim(coalesce(p_ke, ''))); v_cat text := left(btrim(coalesce(p_catatan, '')), 1000);
  v_nama text; v_ke_nama text; l laporan_bug%rowtype;
begin
  if v_email = '' then raise exception 'Masuk dulu.'; end if;
  select * into l from laporan_bug where id = p_id for update;
  if not found or l.tanya_ke <> v_email or l.pertanyaan = '' or l.jawaban <> '' or l.status not in ('baru', 'dikerjakan') then
    raise exception 'Pertanyaan ini sudah dijawab atau sudah ditutup.';
  end if;
  if p_pertanyaan is not null and p_pertanyaan <> l.pertanyaan then raise exception 'Pertanyaannya baru saja diganti. Tutup, lalu buka lagi.'; end if;
  if v_ke <> '' and not exists (select 1 from _lapor_tujuan(p_id, v_email) t where t.email = v_ke) then
    raise exception 'Orang itu tidak bisa dipilih. Pilih yang lain, atau kembalikan ke Pembina.';
  end if;
  v_nama := _lapor_nama(v_email); v_ke_nama := case when v_ke = '' then '' else _lapor_nama(v_ke) end;
  perform set_config('lapor.fungsi', '1', true);
  update laporan_bug set tidak_tahu = tidak_tahu || v_email, tanya_ke = v_ke, tanya_at = case when v_ke = '' then tanya_at else now() end, ingat_at = null, ingat_kali = 0, diubah_at = now(),
         jawaban = case when v_ke = '' then 'Tidak tahu (' || v_nama || ')' || case when v_cat = '' then '' else ': ' || v_cat end else '' end,
         riwayat_tanya = right(riwayat_tanya || 'Tanya: ' || l.pertanyaan || E'\nTidak tahu (' || v_nama || ')' || case when v_cat = '' then '' else ': ' || v_cat end
                               || case when v_ke = '' then '' else ', diteruskan ke ' || v_ke_nama end || E'\n', 6000)
   where id = p_id;
  perform set_config('lapor.fungsi', '', true);
  insert into laporan_bug_pesan (laporan_id, dari_email, dari_nama, ke_email, ke_nama, jenis, isi)
  values (p_id, v_email, v_nama, v_ke, v_ke_nama, case when v_ke = '' then 'tidak_tahu' else 'teruskan' end, v_cat);
  if v_ke <> '' then perform _lapor_kabari(v_ke, p_id, 'Pertanyaan dari ' || v_nama || ' soal laporan bug #' || p_id, l.pertanyaan);
  else perform _lapor_kabari(_lapor_owner(), p_id, 'Laporan bug #' || p_id || ': ' || v_nama || ' tidak tahu', coalesce(nullif(v_cat, ''), l.pertanyaan)); end if;
end $$;

-- Pengingat: 12 jam tanpa jawaban diingatkan, paling banyak 2 kali, hanya jam 08-20 WIB. Pada yang kedua, Pembina ikut dikabari.
create or replace function public.lapor_bug_ingatkan(p_kini timestamptz default now())
returns int language plpgsql security definer set search_path to 'public' as $$
declare l laporan_bug%rowtype; n int := 0;
begin
  if extract(hour from p_kini at time zone 'Asia/Jakarta') not between 8 and 19 then return 0; end if;
  for l in select * from laporan_bug where tanya_ke <> '' and jawaban = '' and status in ('baru', 'dikerjakan') and ingat_kali < 2
             and coalesce(ingat_at, tanya_at) < p_kini - interval '12 hours' for update skip locked loop
    update laporan_bug set ingat_at = p_kini, ingat_kali = ingat_kali + 1 where id = l.id;
    perform _lapor_kabari(l.tanya_ke, l.id, 'Belum dijawab: laporan bug #' || l.id, l.pertanyaan);
    if l.ingat_kali = 1 then
      perform _lapor_kabari(_lapor_owner(), l.id, 'Laporan bug #' || l.id || ': ' || _lapor_nama(l.tanya_ke) || ' belum menjawab', l.pertanyaan);
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Data lama: riwayat dipindah apa adanya; pertanyaan yang masih terbuka tetap menunggu pelapornya.
insert into public.laporan_bug_pesan (laporan_id, jenis, isi, dibuat_at)
select l.id, 'arsip', btrim(l.riwayat_tanya), l.diubah_at from public.laporan_bug l
 where l.riwayat_tanya <> '' and not exists (select 1 from public.laporan_bug_pesan m where m.laporan_id = l.id) order by l.id;
insert into public.laporan_bug_pesan (laporan_id, ke_email, ke_nama, jenis, isi, dibuat_at)
select l.id, lower(l.email), public._lapor_nama(l.email), 'tanya', l.pertanyaan, l.diubah_at from public.laporan_bug l
 where l.pertanyaan <> '' and l.jawaban = '' and l.tanya_ke = '' order by l.id;
do $$ begin
  perform set_config('lapor.fungsi', '1', true);
  update public.laporan_bug set tanya_ke = lower(email), tanya_at = diubah_at where pertanyaan <> '' and jawaban = '' and tanya_ke = '';
  perform set_config('lapor.fungsi', '', true);
end $$;

-- Latihan "Jawab pertanyaan soal bug" dihitung seperti latihan guru lainnya.
alter table public.guru_latihan drop constraint if exists guru_latihan_misi_check;
alter table public.guru_latihan add constraint guru_latihan_misi_check check (misi in ('sertifikat', 'waktu', 'ubah', 'lapor', 'jam', 'catatan', 'absen', 'pengganti', 'mukafaah', 'peringkat', 'konfirmasi', 'tanyabug'));
create or replace function public.guru_latihan_lulus(p_misi text[])
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare me text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if not exists (select 1 from public.pengajar where lower(email) = me and aktif) then return false; end if;
  insert into public.guru_latihan (email, misi)
    select distinct me, m from unnest(p_misi) m where m in ('sertifikat', 'waktu', 'ubah', 'lapor', 'jam', 'catatan', 'absen', 'pengganti', 'mukafaah', 'peringkat', 'konfirmasi', 'tanyabug')
    on conflict do nothing;
  return true;
end $$;

revoke all on function public._lapor_petugas(), public._lapor_owner(), public._lapor_nama(text), public._lapor_tujuan(bigint, text), public._lapor_kabari(text, bigint, text, text),
  public._lapor_bug_pemicu(), public._lapor_pesan(bigint, text), public.lapor_bug_ingatkan(timestamptz) from public, anon, authenticated;
revoke all on function public.lapor_bug_daftar(), public.lapor_bug_tujuan(bigint), public.lapor_bug_tanya(bigint, text, text),
  public.lapor_bug_jawab(bigint, text, text), public.lapor_bug_tidak_tahu(bigint, text, text, text) from public, anon;
grant execute on function public.lapor_bug_daftar(), public.lapor_bug_tujuan(bigint), public.lapor_bug_tanya(bigint, text, text),
  public.lapor_bug_jawab(bigint, text, text), public.lapor_bug_tidak_tahu(bigint, text, text, text) to authenticated;

select cron.schedule('ingat-tanya-bug', '17 * * * *', 'select public.lapor_bug_ingatkan()');
notify pgrst, 'reload schema';
