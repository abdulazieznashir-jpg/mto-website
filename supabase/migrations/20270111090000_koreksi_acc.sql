-- Koreksi mukafaah menurut keadaan periodenya (permintaan Pembina, 2 Jan 2027):
--   * periode SUDAH ditransfer  -> selisih ditransfer tersendiri, wajib bukti transfer (status 'dibayar', alur lama)
--   * periode BELUM ditransfer  -> cukup disetujui (status 'disetujui'): nominal langsung masuk total periode itu, tanpa bukti
--   * datanya yang dibetulkan   -> status 'diperbaiki': total sudah naik dari data murid, tanpa nominal tambahan
-- nama_murid: murid yang belum masuk data. selisih_diminta: nominal yang diminta guru. dasar_acc: {kelas_id: tarif} saat ACC,
-- untuk mendeteksi murid yang menyusul masuk data setelah koreksinya di-ACC.
alter table public.koreksi_gaji add column if not exists nama_murid text check (char_length(nama_murid) <= 120);
alter table public.koreksi_gaji add column if not exists selisih_diminta int;
alter table public.koreksi_gaji add column if not exists dasar_acc jsonb;
-- Kolom ini sudah ada di database asli, tetapi belum pernah tertulis di migrasi.
alter table public.kelas_murid add column if not exists jadwal_fee text check (jadwal_fee in ('weekday', 'weekend'));
alter table public.koreksi_gaji drop constraint koreksi_gaji_status_check;
alter table public.koreksi_gaji add constraint koreksi_gaji_status_check
  check (status in ('diajukan', 'dibayar', 'ditolak', 'disetujui', 'diperbaiki'));
alter table public.koreksi_gaji add constraint koreksi_gaji_acc_nominal_check check (status <> 'disetujui' or selisih is not null);

create or replace function public._honor_lunas(p_email text, p_periode text, p_gel text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists (select 1 from mukafaah_bayar b where lower(b.pengajar_email) = lower(p_email) and b.periode = p_periode
                   and upper(b.gelombang) = upper(coalesce(p_gel, 'G1')) and b.status = 'lunas');
$$;
revoke all on function public._honor_lunas(text, text, text) from public, anon, authenticated;

-- Total periode = honor murid + koreksi yang disetujui.
create or replace function public._mukafaah_periode(p_email text, p_periode text, p_gel text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare v_skema text; hasil jsonb; tot int; tgl record; kor jsonb; kor_n int;
begin
  select coalesce(skema_fee, 'lama') into v_skema from pengajar where lower(email) = lower(p_email);
  select jsonb_agg(q.r order by q.nama), coalesce(sum((q.r ->> 'tarif')::int), 0) into hasil, tot
  from (
    select jsonb_build_object('kelas_id', k.id, 'nama', coalesce(ps.nama, k.peserta_email), 'kelas', k.kelas, 'jadwal', w.jadwal,
             'tipe', w.tipe, 'tarif', coalesce(k.fee_khusus, t.tarif, 0), 'status', k.status,
             'tipe_diatur', k.tipe_fee is not null) r, coalesce(ps.nama, k.peserta_email) nama
    from kelas_murid k
    left join peserta ps on lower(ps.email) = lower(k.peserta_email)
    left join lateral (select * from pendaftaran d where lower(d.email) = lower(k.peserta_email) and d.dihapus_at is null order by d.dibuat_at desc limit 1) pd on true
    cross join lateral (select coalesce(k.jadwal_fee, case when exists (select 1 from penugasan p where lower(p.pengajar_email) = lower(k.pengajar_email) and lower(p.peserta_email) = lower(k.peserta_email))
             then case when exists (select 1 from penugasan p where lower(p.pengajar_email) = lower(k.pengajar_email) and lower(p.peserta_email) = lower(k.peserta_email) and p.hari between 1 and 5) then 'weekday' else 'weekend' end
             when lower(coalesce(pd.hari_diminta, '')) like '%weekend%' then 'weekend' else 'weekday' end) jadwal,
        coalesce(k.tipe_fee,
          public._tipe_peserta(k.peserta_email, k.periode)) tipe) w
    left join tarif_mukafaah t on t.skema = v_skema and t.kelas = lower(k.kelas) and t.jadwal = w.jadwal and t.tipe = w.tipe
    where lower(k.pengajar_email) = lower(p_email) and k.periode = p_periode and upper(coalesce(k.gelombang, 'G1')) = upper(coalesce(p_gel, 'G1'))
  ) q;
  select jsonb_agg(jsonb_build_object('id', c.id, 'kategori', c.kategori, 'murid', c.nama_murid, 'alasan', c.alasan, 'jumlah', c.selisih,
           'cek_ulang', c.kategori <> 'bonus' and exists (select 1 from jsonb_array_elements(coalesce(hasil, '[]'::jsonb)) r
                          where (r ->> 'tarif')::int - coalesce((c.dasar_acc ->> (r ->> 'kelas_id'))::int, 0) > 0),
           'lebih', (select coalesce(sum(greatest((r ->> 'tarif')::int - coalesce((c.dasar_acc ->> (r ->> 'kelas_id'))::int, 0), 0)), 0) from jsonb_array_elements(coalesce(hasil, '[]'::jsonb)) r)) order by c.id), coalesce(sum(c.selisih), 0)
    into kor, kor_n
    from koreksi_gaji c where c.status = 'disetujui' and lower(c.pengajar_email) = lower(p_email) and c.periode = p_periode and upper(c.gelombang) = upper(coalesce(p_gel, 'G1'));
  select * into tgl from public._periode_tanggal(p_periode, p_gel);
  return jsonb_build_object('periode', p_periode, 'gelombang', p_gel, 'mulai', tgl.mulai, 'berakhir', tgl.berakhir,
    'cair', tgl.berakhir + 1, 'berjalan', current_date <= tgl.berakhir,
    'rincian', coalesce(hasil, '[]'::jsonb), 'total', tot + kor_n, 'koreksi', coalesce(kor, '[]'::jsonb),
    'bayar', (select to_jsonb(b) - 'pengajar_email' from mukafaah_bayar b
               where lower(b.pengajar_email) = lower(p_email) and b.periode = p_periode and upper(b.gelombang) = upper(coalesce(p_gel, 'G1'))));
end $function$;

-- Daftar koreksi: sertakan keadaan periodenya, dan rincian yang sudah terhitung untuk yang masih menunggu (supaya tidak dobel).
create or replace function public.keu_koreksi_daftar()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'email', k.pengajar_email, 'nama', g.nama, 'periode', k.periode, 'gelombang', k.gelombang,
      'kategori', k.kategori, 'selisih', k.selisih, 'diminta', k.selisih_diminta, 'murid', k.nama_murid, 'alasan', k.alasan, 'status', k.status, 'jawaban', k.jawaban, 'dibayar_tgl', k.dibayar_tgl, 'dibuat_at', k.dibuat_at,
      'sendiri', lower(k.diajukan_oleh) = lower(k.pengajar_email),
      'lunas', public._honor_lunas(k.pengajar_email, k.periode, k.gelombang),
      'hitung', case when k.status = 'diajukan' then public._mukafaah_periode(k.pengajar_email, k.periode, k.gelombang) end,
      'bukti', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'path', b.path) order by b.dibuat_at) from mukafaah_bukti b where b.koreksi_id = k.id), '[]'::jsonb))
      order by (k.status <> 'diajukan'), k.dibuat_at desc)
    from koreksi_gaji k join pengajar g on g.email = k.pengajar_email), '[]'::jsonb);
end $function$;

-- ACC: hanya untuk periode yang belum ditransfer. p_total = total yang dilihat Finance di layar; bila sudah berubah, ditolak.
create or replace function public.keu_koreksi_acc(p_id bigint, p_selisih integer, p_total integer, p_jawaban text default null)
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare k koreksi_gaji; me text := lower(coalesce(auth.jwt() ->> 'email', '')); v jsonb; v_total int;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  select * into k from koreksi_gaji where id = p_id;
  if k.id is null then raise exception 'Koreksi tidak ditemukan'; end if;
  perform pg_advisory_xact_lock(hashtext('honor:' || lower(k.pengajar_email) || k.periode || upper(k.gelombang)));
  select * into k from koreksi_gaji where id = p_id for update;
  if k.status <> 'diajukan' then raise exception 'Koreksi ini sudah diproses. Muat ulang halaman.'; end if;
  if lower(k.pengajar_email) = me then raise exception 'Koreksi untuk diri sendiri harus disetujui orang lain.'; end if;
  if k.kategori = 'belum_masuk' then raise exception 'Laporan "transfer belum masuk" tidak menambah total. Transfer gaji periodenya seperti biasa.'; end if;
  if k.kategori = 'murid_kurang' and k.nama_murid is null and lower(k.diajukan_oleh) <> lower(k.pengajar_email) then
    raise exception 'Selisih ini dihitung dari data murid, jadi sudah ada di total. Tidak perlu di-ACC.';
  end if;
  if p_selisih is null or p_selisih <= 0 or p_selisih > 20000000 then raise exception 'Isi nominal tambahannya'; end if;
  if public._honor_lunas(k.pengajar_email, k.periode, k.gelombang) then
    raise exception 'Periode ini sudah ditransfer. Transfer selisihnya, lalu unggah buktinya.';
  end if;
  v := public._mukafaah_periode(k.pengajar_email, k.periode, k.gelombang); v_total := (v ->> 'total')::int;
  if v_total is distinct from p_total then raise exception 'Total periode ini baru saja berubah. Muat ulang, lalu cocokkan lagi.'; end if;
  update koreksi_gaji set status = 'disetujui', selisih = p_selisih, selisih_diminta = k.selisih, 
    dasar_acc = coalesce((select jsonb_object_agg(r ->> 'kelas_id', (r ->> 'tarif')::int) from jsonb_array_elements(v -> 'rincian') r), '{}'::jsonb), jawaban = nullif(left(btrim(coalesce(p_jawaban, '')), 600), ''), diubah_at = now() where id = p_id;
  insert into notifikasi (email, judul, isi)
  values (lower(k.pengajar_email), 'Koreksi mukafaah disetujui',
          k.periode || ' ' || k.gelombang || ' · +Rp' || replace(to_char(p_selisih, 'FM999,999,999'), ',', '.') || ' sudah masuk total, cair bersama periode ini.');
  return v_total + p_selisih;
end $function$;
revoke all on function public.keu_koreksi_acc(bigint, integer, integer, text) from public, anon;
grant execute on function public.keu_koreksi_acc(bigint, integer, integer, text) to authenticated;

create or replace function public.keu_koreksi_selesai(p_id bigint, p_status text, p_jawaban text default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare k koreksi_gaji; v_lunas boolean;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  if p_status not in ('dibayar', 'ditolak', 'diajukan', 'diperbaiki') then raise exception 'Status tidak dikenal'; end if;
  select * into k from koreksi_gaji where id = p_id;
  if k.id is null then raise exception 'Koreksi tidak ditemukan'; end if;
  perform pg_advisory_xact_lock(hashtext('honor:' || lower(k.pengajar_email) || k.periode || upper(k.gelombang)));
  select * into k from koreksi_gaji where id = p_id for update;
  v_lunas := public._honor_lunas(k.pengajar_email, k.periode, k.gelombang);
  /* yang sudah di-ACC ikut total: setelah periodenya ditransfer, tidak boleh diubah atau dibayar lagi */
  if k.status = 'disetujui' and p_status = 'dibayar' then raise exception 'Koreksi ini sudah masuk total periode. Jangan ditransfer lagi.'; end if;
  if k.status = 'disetujui' and v_lunas then raise exception 'Periode ini sudah ditransfer bersama koreksinya, jadi tidak bisa diubah.'; end if;
  /* layar yang belum dimuat ulang tidak boleh menimpa keputusan orang lain */
  if (p_status in ('ditolak', 'diperbaiki') and k.status <> 'diajukan') or (p_status = 'dibayar' and k.status not in ('diajukan', 'dibayar'))
     or (p_status = 'diajukan' and k.status not in ('disetujui', 'ditolak', 'diperbaiki')) then
    raise exception 'Koreksi ini sudah diproses. Muat ulang halaman.';
  end if;
  if p_status = 'dibayar' and k.status <> 'dibayar' and k.kategori = 'belum_masuk' then
    raise exception 'Laporan "transfer belum masuk" cukup dijawab. Gajinya ditransfer dari tab Pengajar, bukan lewat koreksi.';
  end if;
  if p_status = 'dibayar' and k.status <> 'dibayar' and not v_lunas then
    raise exception 'Periode ini belum ditransfer. Tekan ACC: nominalnya masuk total, tanpa bukti transfer.';
  end if;
  if p_status = 'dibayar' and not exists (select 1 from mukafaah_bukti b where b.koreksi_id = p_id) then raise exception 'Unggah bukti transfernya dulu'; end if;
  if p_status = 'ditolak' and char_length(btrim(coalesce(p_jawaban, ''))) < 5 then raise exception 'Tuliskan alasan penolakannya'; end if;
  if p_status = 'diperbaiki' and char_length(btrim(coalesce(p_jawaban, ''))) < 5 then raise exception 'Tuliskan apa yang sudah dibetulkan'; end if;
  update koreksi_gaji set status = p_status, selisih = case when k.status = 'disetujui' then k.selisih_diminta else k.selisih end, selisih_diminta = null, dasar_acc = null, jawaban = nullif(left(btrim(coalesce(p_jawaban, '')), 600), ''),
    dibayar_tgl = case when p_status = 'dibayar' then (now() at time zone 'Asia/Jakarta')::date end, diubah_at = now() where id = p_id;
  if p_status <> k.status and (p_status <> 'diajukan' or k.status = 'disetujui') then
    insert into notifikasi (email, judul, isi)
    values (lower(k.pengajar_email),
            case p_status when 'dibayar' then 'Koreksi gaji sudah ditransfer' when 'diperbaiki' then 'Data mukafaah sudah dibetulkan'
                          when 'diajukan' then 'Koreksi gaji dicek ulang' else 'Koreksi gaji dijawab' end,
            k.periode || ' ' || k.gelombang || case p_status when 'dibayar' then ' · bukti transfer ada di menu Mukafaah.'
                          when 'diajukan' then ' · persetujuannya ditarik dulu, Finance sedang mengecek lagi.' else ' · lihat penjelasannya di menu Mukafaah.' end);
  end if;
end $function$;

-- Menandai lunas memakai kunci yang sama, supaya ACC tidak terselip di tengah transfer.
create or replace function public.admin_mukafaah_bayar(p_email text, p_periode text, p_gel text, p_status text, p_jumlah integer default null, p_tgl date default null, p_catatan text default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare v jsonb;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  perform pg_advisory_xact_lock(hashtext('honor:' || lower(p_email) || p_periode || upper(coalesce(p_gel, 'G1'))));
  if p_status = 'lunas' then
    v := public._mukafaah_periode(p_email, p_periode, p_gel);
    /* p_jumlah = angka di layar saat ditransfer, dicatat apa adanya: bila total naik sesudahnya, sisanya tampil sebagai kekurangan */
    if coalesce(p_jumlah, (v ->> 'total')::int) = (v ->> 'total')::int and exists (select 1 from jsonb_array_elements(v -> 'koreksi') c where (c ->> 'cek_ulang')::boolean) then
      raise exception 'Data murid bertambah setelah koreksi di-ACC (%), bisa terhitung dua kali. Buka tab Koreksi, batalkan ACC-nya, lalu cek lagi.', (select nama from pengajar where lower(email) = lower(p_email));
    end if;
  end if;
  insert into mukafaah_bayar (pengajar_email, periode, gelombang, status, jumlah, dibayar_tgl, catatan)
  values (lower(p_email), p_periode, upper(coalesce(p_gel, 'G1')), p_status, p_jumlah, p_tgl, p_catatan)
  on conflict (pengajar_email, periode, gelombang) do update
    set status = excluded.status, jumlah = excluded.jumlah, dibayar_tgl = excluded.dibayar_tgl, catatan = excluded.catatan, diubah_at = now();
end $function$;

-- Bukti transfer: item boleh membawa 'total' (angka di layar saat ditransfer), itulah yang dicatat.
create or replace function public.keu_bukti_simpan(p_items jsonb, p_tandai boolean default false)
returns integer language plpgsql security definer set search_path to 'public' as $function$
declare x jsonb; n int := 0; v_email text; v_gel text; v_per text; v_path text; v_kor bigint; v_total int;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) not between 1 and 80 then raise exception 'Jumlah bukti tidak wajar'; end if;
  for x in select * from jsonb_array_elements(p_items) loop
    select email into v_email from pengajar where lower(email) = lower(x ->> 'email');
    if v_email is null then raise exception 'Pengajar tidak ditemukan'; end if;
    v_per := x ->> 'periode'; v_gel := upper(coalesce(x ->> 'gelombang', 'G1')); v_path := x ->> 'path';
    v_kor := nullif(x ->> 'koreksi_id', '')::bigint;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'bukti-gaji' and o.name = v_path) then raise exception 'Berkas bukti belum terunggah'; end if;
    if v_kor is not null and not exists (select 1 from koreksi_gaji k where k.id = v_kor and k.pengajar_email = v_email and k.periode = v_per and k.gelombang = v_gel) then
      raise exception 'Koreksi tidak cocok dengan pengajar ini';
    end if;
    if not exists (select 1 from kelas_murid k where lower(k.pengajar_email) = lower(v_email) and k.periode = v_per and upper(coalesce(k.gelombang, 'G1')) = v_gel)
       and not exists (select 1 from koreksi_gaji c where c.pengajar_email = v_email and c.periode = v_per and upper(c.gelombang) = v_gel and c.status = 'disetujui') then
      raise exception 'Periode ini tidak ada di daftar mengajar';
    end if;
    insert into mukafaah_bukti (pengajar_email, periode, gelombang, path, koreksi_id, diunggah_oleh)
    values (v_email, v_per, v_gel, v_path, v_kor, lower(auth.jwt() ->> 'email'));
    n := n + 1;
    if v_kor is not null then
      perform public.keu_koreksi_selesai(v_kor, 'dibayar', null);
    else
      if p_tandai and not public._honor_lunas(v_email, v_per, v_gel) then
        v_total := coalesce((x ->> 'total')::int, (public._mukafaah_periode(v_email, v_per, v_gel) ->> 'total')::int);
        perform public.admin_mukafaah_bayar(v_email, v_per, v_gel, 'lunas', v_total, (now() at time zone 'Asia/Jakarta')::date, null);
      end if;
      insert into notifikasi (email, judul, isi)
      values (lower(v_email), 'Bukti transfer mukafaah', 'Bukti transfer ' || v_per || ' ' || v_gel || ' sudah bisa dilihat di menu Mukafaah.');
    end if;
  end loop;
  return n;
end $function$;

-- Guru yang muridnya sudah pindah semua tetap tampil selama masih punya koreksi yang di-ACC di periode itu.
create or replace function public.admin_mukafaah(p_periode text, p_gel text default 'G1')
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('email', g.email, 'nama', g.nama, 'skema', g.skema_fee, 'jk', g.jenis_kelamin, 'data', public._mukafaah_periode(g.email, p_periode, p_gel)) order by g.nama), '[]'::jsonb)
          from pengajar g where exists (select 1 from kelas_murid k where lower(k.pengajar_email) = lower(g.email) and k.periode = p_periode and upper(coalesce(k.gelombang, 'G1')) = upper(p_gel))
            or exists (select 1 from koreksi_gaji c where lower(c.pengajar_email) = lower(g.email) and c.periode = p_periode and upper(c.gelombang) = upper(p_gel) and c.status = 'disetujui'));
end $function$;

create or replace function public.guru_mukafaah(p_lihat text default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare em text := public._email_lihat(p_lihat); v_skema text; daftar jsonb;
begin
  if coalesce(btrim(p_lihat), '') <> '' and lower(btrim(p_lihat)) <> lower(coalesce(auth.jwt() ->> 'email', '')) and not public._boleh_lihat_guru(auth.jwt() ->> 'email') then raise exception 'Data mukafaah hanya untuk guru yang bersangkutan dan Pembina.'; end if;
  if not exists (select 1 from pengajar where lower(email) = em) then raise exception 'Akses khusus pengajar.'; end if;
  select skema_fee into v_skema from pengajar where lower(email) = em;
  select coalesce(jsonb_agg(public._mukafaah_periode(em, x.periode, x.gelombang) order by substring(x.periode from 2)::int desc, x.gelombang), '[]'::jsonb) into daftar
  from (select periode, upper(coalesce(gelombang, 'G1')) gelombang from kelas_murid where lower(pengajar_email) = em
        union select periode, upper(gelombang) from koreksi_gaji where lower(pengajar_email) = em and status = 'disetujui') x;
  return jsonb_build_object('skema', v_skema,
    'tarif', coalesce((select jsonb_agg(to_jsonb(t) - 'skema' order by t.kelas desc, t.jadwal, t.tipe) from tarif_mukafaah t where t.skema = coalesce(v_skema, 'lama')), '[]'::jsonb),
    'periode', daftar);
end $function$;

create or replace function public._honor_siklus(p_mulai date, p_akhir date, out total bigint, out belum bigint, out guru_n integer)
returns record language sql stable security definer set search_path to 'public' as $function$
  with per as (select periode from jadwal_gelombang where kode = 'gelombang_1' and mulai between p_mulai and p_akhir),
  gp as (
    select distinct lower(k.pengajar_email) g, k.periode, upper(coalesce(k.gelombang, 'G1')) gel from kelas_murid k where k.periode in (select periode from per)
    union
    select lower(b.pengajar_email), b.periode, upper(b.gelombang) from mukafaah_bayar b where b.status = 'lunas' and b.periode in (select periode from per)
    union
    select lower(c.pengajar_email), c.periode, upper(c.gelombang) from koreksi_gaji c where c.status = 'disetujui' and c.periode in (select periode from per)
  ),
  x as (
    select gp.g, b.jumlah is not null lunas,
      coalesce(b.jumlah + (select coalesce(sum(r.selisih), 0) from koreksi_gaji r where r.status = 'dibayar' and lower(r.pengajar_email) = gp.g
                             and r.periode = gp.periode and upper(r.gelombang) = gp.gel),
               (public._mukafaah_periode(gp.g, gp.periode, gp.gel) ->> 'total')::bigint) n
    from gp left join mukafaah_bayar b on b.status = 'lunas' and lower(b.pengajar_email) = gp.g and b.periode = gp.periode and upper(b.gelombang) = gp.gel
  )
  select coalesce(sum(n), 0)::bigint, coalesce(sum(n) filter (where not lunas), 0)::bigint, count(distinct g)::int from x
$function$;

-- Koreksi "murid belum masuk hitungan": nama lengkap murid dan nominalnya wajib diisi guru.
drop function if exists public.guru_koreksi_ajukan(text, text, text, integer, text);
drop function if exists public.keu_koreksi_catat(text, text, text, text, integer, text);
drop function if exists public._koreksi_tambah(text, text, text, text, integer, text, text);

create function public._koreksi_tambah(p_email text, p_periode text, p_gel text, p_kategori text, p_selisih integer, p_alasan text, p_oleh text, p_nama text)
returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare v_email text; v_nama text; v_gel text := upper(coalesce(p_gel, 'G1')); v_id bigint; v_murid text := nullif(left(btrim(regexp_replace(coalesce(p_nama, ''), '\s+', ' ', 'g')), 120), ''); v_alasan text := btrim(coalesce(p_alasan, ''));
begin
  select email, nama into v_email, v_nama from pengajar where lower(email) = lower(p_email);
  if v_email is null then raise exception 'Pengajar tidak ditemukan'; end if;
  if not exists (select 1 from kelas_murid k where lower(k.pengajar_email) = lower(v_email) and k.periode = p_periode and upper(coalesce(k.gelombang, 'G1')) = v_gel)
     and not exists (select 1 from koreksi_gaji c where c.pengajar_email = v_email and c.periode = p_periode and c.gelombang = v_gel and c.status = 'disetujui')
     and not exists (select 1 from mukafaah_bayar b where lower(b.pengajar_email) = lower(v_email) and b.periode = p_periode and upper(b.gelombang) = v_gel) then
    raise exception 'Periode ini tidak ada di daftar mengajar';
  end if;
  if v_murid is not null and char_length(v_alasan) < 5 then v_alasan := btrim('Belum masuk hitungan. ' || v_alasan); end if;
  if char_length(v_alasan) < 5 then raise exception 'Tuliskan alasannya'; end if;
  if v_murid is not null and exists (select 1 from koreksi_gaji c where c.pengajar_email = v_email and c.periode = p_periode and c.gelombang = v_gel
       and c.status in ('diajukan', 'disetujui', 'dibayar') and lower(c.nama_murid) = lower(v_murid)) then
    raise exception 'Koreksi untuk % di periode ini sudah pernah dicatat', v_murid;
  end if;
  if v_murid is not null and exists (select 1 from jsonb_array_elements(public._mukafaah_periode(v_email, p_periode, v_gel) -> 'rincian') r where lower(btrim(r ->> 'nama')) = lower(v_murid)) then
    raise exception '% sudah tercantum di periode ini. Bila tarifnya keliru, pilih "Tarif atau jenis peserta keliru".', v_murid;
  end if;
  /* satu koreksi = satu murid, jadi batas untuk yang bernama lebih longgar */
  if (select count(*) from koreksi_gaji where pengajar_email = v_email and periode = p_periode and gelombang = v_gel and status = 'diajukan' and (nama_murid is not null) = (v_murid is not null)) >= (case when v_murid is null then 3 else 20 end) then
    raise exception 'Masih banyak koreksi yang belum diproses untuk periode ini';
  end if;
  insert into koreksi_gaji (pengajar_email, periode, gelombang, kategori, selisih, alasan, diajukan_oleh, nama_murid)
  values (v_email, p_periode, v_gel, p_kategori, case when p_kategori <> 'belum_masuk' then p_selisih end, left(v_alasan, 600), p_oleh, v_murid)
  returning id into v_id;
  perform public._notif_koreksi_keuangan(v_nama,
    p_periode || ' ' || v_gel || coalesce(' · ' || v_murid, '') || coalesce(' · kurang Rp' || replace(to_char(p_selisih, 'FM999,999,999'), ',', '.'), '') || ' · ' || left(v_alasan, 120), v_id);
  return v_id;
end $function$;

create function public.guru_koreksi_ajukan(p_periode text, p_gel text, p_kategori text, p_selisih integer, p_alasan text, p_nama text default null)
returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare em text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if em = '' then raise exception 'Silakan masuk dulu'; end if;
  if p_kategori = 'murid_kurang' then
    if char_length(btrim(coalesce(p_nama, ''))) < 3 then raise exception 'Tulis nama lengkap muridnya. Bila kolomnya belum ada, muat ulang halaman.'; end if;
    if coalesce(p_selisih, 0) <= 0 then raise exception 'Isi berapa yang harus dibayar untuk murid ini'; end if;
  end if;
  return public._koreksi_tambah(em, p_periode, p_gel, p_kategori, p_selisih, p_alasan, em, case when p_kategori = 'murid_kurang' then p_nama end);
end $function$;

create function public.keu_koreksi_catat(p_email text, p_periode text, p_gel text, p_kategori text, p_selisih integer, p_alasan text, p_nama text default null)
returns bigint language plpgsql security definer set search_path to 'public' as $function$
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  return public._koreksi_tambah(p_email, p_periode, p_gel, p_kategori, p_selisih, p_alasan, lower(auth.jwt() ->> 'email'), case when p_kategori = 'murid_kurang' then p_nama end);
end $function$;
revoke all on function public._koreksi_tambah(text, text, text, text, integer, text, text, text) from public, anon, authenticated;
revoke all on function public.guru_koreksi_ajukan(text, text, text, integer, text, text), public.keu_koreksi_catat(text, text, text, text, integer, text, text) from public, anon;
grant execute on function public.guru_koreksi_ajukan(text, text, text, integer, text, text), public.keu_koreksi_catat(text, text, text, text, integer, text, text) to authenticated;

create or replace function public.guru_gaji_tambahan(p_lihat text default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare em text := public._email_lihat(p_lihat);
begin
  if coalesce(btrim(p_lihat), '') <> '' and lower(btrim(p_lihat)) <> lower(coalesce(auth.jwt() ->> 'email', '')) and not public._boleh_lihat_guru(auth.jwt() ->> 'email') then
    raise exception 'Data ini hanya untuk guru yang bersangkutan dan Pembina.';
  end if;
  return jsonb_build_object(
    'koreksi', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'periode', k.periode, 'gelombang', k.gelombang, 'kategori', k.kategori, 'selisih', k.selisih, 'nama_murid', k.nama_murid,
                 'alasan', k.alasan, 'status', k.status, 'jawaban', k.jawaban, 'dibayar_tgl', k.dibayar_tgl, 'dibuat_at', k.dibuat_at) order by k.dibuat_at desc)
               from koreksi_gaji k where lower(k.pengajar_email) = em), '[]'::jsonb),
    'bukti', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'periode', b.periode, 'gelombang', b.gelombang, 'path', b.path, 'koreksi_id', b.koreksi_id, 'dibuat_at', b.dibuat_at) order by b.dibuat_at)
               from mukafaah_bukti b where lower(b.pengajar_email) = em), '[]'::jsonb),
    'kembali', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'periode', r.periode, 'gelombang', r.gelombang, 'jumlah', r.jumlah, 'alasan', r.alasan,
                 'status', r.status, 'jawaban', r.jawaban, 'path', r.path, 'dibuat_at', r.dibuat_at) order by r.dibuat_at desc)
               from pengembalian_dana r where lower(r.pengajar_email) = em), '[]'::jsonb));
end $function$;
