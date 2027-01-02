-- Laporan bug #26: sesi biasa dan sesi pengganti di tanggal yang sama saling menimpa.
-- Sekarang satu murid boleh punya dua catatan per tanggal: satu biasa, satu pengganti.
-- Tiap catatan "Hadir" dihitung satu pertemuan.

alter table public.catatan_sesi drop constraint catatan_sesi_kelas_id_tanggal_key;
alter table public.catatan_sesi add constraint catatan_sesi_kelas_id_tanggal_pengganti_key unique (kelas_id, tanggal, pengganti);

-- Samakan tabel pertemuan dengan catatan "Hadir" pada tanggal itu (hanya kelas yang masih aktif).
create or replace function public._pertemuan_selaras(k public.kelas_murid, p_tanggal date)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if k.status <> 'aktif' then return; end if;
  delete from public.pertemuan where lower(peserta_email) = lower(k.peserta_email) and lower(pengajar_email) = lower(k.pengajar_email)
     and (dicatat_at at time zone 'Asia/Jakarta')::date = p_tanggal;
  insert into public.pertemuan (peserta_email, pengajar_email, dicatat_at, hadir)
  select k.peserta_email, k.pengajar_email, (p_tanggal + time '12:00') at time zone 'Asia/Jakarta', true
    from public.catatan_sesi c where c.kelas_id = k.id and c.tanggal = p_tanggal and c.kehadiran = 'H';
end $$;

create or replace function public._sesi_simpan(p_kelas_id bigint, p_tanggal date, p_kehadiran text, p_capaian text, p_nilai integer, p_pengganti boolean)
returns bigint language plpgsql security definer set search_path to 'public' as $$
declare k public.kelas_murid := public._kelas_boleh_ubah(p_kelas_id); me text := lower(coalesce(auth.jwt() ->> 'email', '')); kh text := upper(btrim(coalesce(p_kehadiran, ''))); v_id bigint;
begin
  if kh not in ('H','I','S','A','G') then raise exception 'Kehadiran harus H, I, S, A, atau G.'; end if;
  if p_tanggal is null or p_tanggal > current_date + 1 then raise exception 'Tanggal sesi tidak valid.'; end if;
  if p_nilai is not null and (p_nilai < 1 or p_nilai > 100) then raise exception 'Nilai harus 1 sampai 100.'; end if;
  insert into public.catatan_sesi (kelas_id, tanggal, pengganti, kehadiran, capaian, nilai, dicatat_oleh)
  values (k.id, p_tanggal, coalesce(p_pengganti, false), kh, nullif(btrim(coalesce(p_capaian, '')), ''), case when kh = 'H' then p_nilai end, me)
  on conflict (kelas_id, tanggal, pengganti) do update set kehadiran = excluded.kehadiran, capaian = excluded.capaian, nilai = excluded.nilai,
     dicatat_oleh = excluded.dicatat_oleh, dicatat_at = now()
  returning id into v_id;
  perform public._pertemuan_selaras(k, p_tanggal);
  return v_id;
end $$;

revoke all on function public._pertemuan_selaras(public.kelas_murid, date) from public, anon, authenticated;
revoke all on function public._sesi_simpan(bigint, date, text, text, integer, boolean) from public, anon, authenticated;

-- Dipakai "Absen semua murid" dan tempel banyak sesi: menulis sesi biasa.
-- Kecuali: di hari yang bukan jadwal murid dan hanya ada sesi pengganti, catatan pengganti itu yang diperbarui,
-- supaya satu pertemuan pengganti tidak terhitung dua kali.
create or replace function public.guru_sesi_simpan(p_kelas_id bigint, p_tanggal date, p_kehadiran text, p_capaian text default null, p_nilai integer default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare k public.kelas_murid := public._kelas_boleh_ubah(p_kelas_id); ke_ganti boolean; v_id bigint;
begin
  ke_ganti := exists (select 1 from public.catatan_sesi where kelas_id = k.id and tanggal = p_tanggal and pengganti)
    and not exists (select 1 from public.catatan_sesi where kelas_id = k.id and tanggal = p_tanggal and not pengganti)
    and exists (select 1 from public.penugasan t where lower(t.pengajar_email) = lower(k.pengajar_email) and lower(t.peserta_email) = lower(k.peserta_email))
    and not exists (select 1 from public.penugasan t where lower(t.pengajar_email) = lower(k.pengajar_email) and lower(t.peserta_email) = lower(k.peserta_email)
                      and t.hari = extract(isodow from p_tanggal));
  v_id := public._sesi_simpan(p_kelas_id, p_tanggal, p_kehadiran, p_capaian, p_nilai, ke_ganti);
  /* Pengganti yang ternyata tidak hadir tidak boleh melunasi utang. */
  update public.catatan_sesi set pengganti = false where id = v_id and pengganti and kehadiran <> 'H';
  return json_build_object('ok', true);
end $$;

create or replace function public.guru_sesi_hapus(p_id bigint)
returns json language plpgsql security definer set search_path to 'public' as $$
declare s public.catatan_sesi; k public.kelas_murid;
begin
  select * into s from public.catatan_sesi where id = p_id;
  if not found then raise exception 'Catatan tidak ditemukan.'; end if;
  k := public._kelas_boleh_ubah(s.kelas_id);
  delete from public.catatan_sesi where id = p_id;
  perform public._pertemuan_selaras(k, s.tanggal);
  return json_build_object('ok', true);
end $$;

-- p_data.id diisi saat "Ubah": catatan itu sendiri yang diubah, termasuk tanda penggantinya.
create or replace function public.guru_sesi_lengkap(p_kelas_id bigint, p_tanggal date, p_kehadiran text, p_data jsonb default '{}'::jsonb)
returns json language plpgsql security definer set search_path to 'public' as $$
declare
  d jsonb := coalesce(p_data, '{}'::jsonb); kh text := upper(btrim(coalesce(p_kehadiran, '')));
  cap text; nl int; ns int[]; jenis text; v_surat text; a1 int; a2 int; trial text; jam time; dur int; salah int;
  ganti boolean; v_id bigint; v_lama public.catatan_sesi;
begin
  perform public._kelas_boleh_ubah(p_kelas_id);
  jenis := nullif(btrim(coalesce(d ->> 'jenis_setoran', '')), '');
  v_surat := nullif(btrim(coalesce(d ->> 'surat', '')), '');
  a1 := nullif(d ->> 'ayat_dari', '')::int; a2 := nullif(d ->> 'ayat_sampai', '')::int;
  salah := nullif(d ->> 'jumlah_salah', '')::int; dur := nullif(d ->> 'durasi_menit', '')::int;
  jam := nullif(d ->> 'jam_mulai', '')::time; trial := nullif(d ->> 'hasil_trial', '');
  if a1 is not null and a2 is not null and a2 < a1 then raise exception 'Ayat sampai tidak boleh lebih kecil dari ayat dari.'; end if;
  ns := array[nullif(d ->> 'n_kelancaran', '')::int, nullif(d ->> 'n_makhraj', '')::int, nullif(d ->> 'n_tajwid', '')::int, nullif(d ->> 'n_adab', '')::int];
  if exists (select 1 from unnest(ns) x where x is not null and (x < 1 or x > 5)) then raise exception 'Nilai aspek harus 1 sampai 5.'; end if;
  cap := nullif(btrim(coalesce(d ->> 'capaian', '')), '');
  if cap is null and v_surat is not null then
    cap := coalesce(jenis || ': ', '') || v_surat || case when a1 is not null then ' ' || a1 || coalesce('–' || nullif(a2, a1), '') else '' end;
  end if;
  nl := nullif(d ->> 'nilai', '')::int;
  if nl is null and ns[1] is not null and ns[2] is not null and ns[3] is not null and ns[4] is not null then
    nl := round((ns[1] + ns[2] + ns[3] + ns[4]) / 4.0 * 20);
  end if;
  ganti := kh = 'H' and coalesce((d ->> 'pengganti')::boolean, false);
  if nullif(d ->> 'id', '') is not null then
    select * into v_lama from public.catatan_sesi where id = (d ->> 'id')::bigint and kelas_id = p_kelas_id and tanggal = p_tanggal;
    if not found then raise exception 'Catatan tidak ditemukan. Tutup lalu buka lagi.'; end if;
    if v_lama.pengganti <> ganti then
      if v_lama.pengganti and kh <> 'H' and exists (select 1 from public.catatan_sesi where kelas_id = p_kelas_id and tanggal = p_tanggal and not pengganti) then
        raise exception 'Sesi pengganti hanya dicatat kalau murid hadir. Kalau batal, tekan Hapus.';
      end if;
      if exists (select 1 from public.catatan_sesi where kelas_id = p_kelas_id and tanggal = p_tanggal and pengganti = ganti) then
        raise exception '%', case when ganti then 'Tanggal ini sudah punya sesi pengganti. Ubah atau hapus yang itu.' else 'Tanggal ini sudah punya sesi biasa. Ubah atau hapus yang itu.' end;
      end if;
      update public.catatan_sesi set pengganti = ganti where id = v_lama.id;
    end if;
  end if;
  v_id := public._sesi_simpan(p_kelas_id, p_tanggal, kh, cap, nl, ganti);
  if kh = 'H' then
    update public.catatan_sesi set jenis_setoran = jenis, surat = v_surat, ayat_dari = a1, ayat_sampai = a2, jumlah_salah = salah,
      n_kelancaran = ns[1], n_makhraj = ns[2], n_tajwid = ns[3], n_adab = ns[4],
      catatan_perbaikan = nullif(btrim(coalesce(d ->> 'catatan_perbaikan', '')), ''), target_pr = nullif(btrim(coalesce(d ->> 'target_pr', '')), ''),
      jam_mulai = jam, durasi_menit = dur, hasil_trial = trial
    where id = v_id;
  else
    update public.catatan_sesi set jenis_setoran = null, surat = null, ayat_dari = null, ayat_sampai = null, jumlah_salah = null,
      n_kelancaran = null, n_makhraj = null, n_tajwid = null, n_adab = null, catatan_perbaikan = nullif(btrim(coalesce(d ->> 'catatan_perbaikan', '')), ''),
      target_pr = null, jam_mulai = null, durasi_menit = null, hasil_trial = null
    where id = v_id;
  end if;
  return json_build_object('ok', true, 'nilai', nl, 'capaian', cap);
end $$;

-- Dua catatan di satu tanggal: "terakhir" dan riwayat diurutkan juga menurut waktu dicatat.
do $urut$
declare r record; baru text;
begin
  for r in select * from (values
      ('public._kelas_ringkas(public.kelas_murid)', 'order by t.tanggal desc limit 1', 'order by t.tanggal desc, t.dicatat_at desc limit 1'),
      ('public.guru_kelas_detail(text,text)', 'order by s.tanggal desc)', 'order by s.tanggal desc, s.dicatat_at desc)')) v(f, lama, ganti)
  loop
    baru := replace(pg_get_functiondef(r.f::regprocedure), r.lama, r.ganti);
    if position(r.ganti in baru) = 0 then raise exception 'Isi fungsi % sudah berubah; periksa dulu.', r.f; end if;
    execute baru;
  end loop;
end $urut$;
