-- Koreksi mukafaah menurut keadaan periodenya (permintaan Pembina, 2 Jan 2027):
--   * periode SUDAH ditransfer  -> selisih ditransfer tersendiri, wajib bukti transfer (status 'dibayar', alur lama)
--   * periode BELUM ditransfer  -> cukup disetujui (status 'disetujui'): nominal langsung masuk total periode itu, tanpa bukti
--   * datanya yang dibetulkan   -> status 'diperbaiki': total sudah naik dari data murid, tanpa nominal tambahan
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
  select jsonb_agg(jsonb_build_object('id', c.id, 'kategori', c.kategori, 'alasan', c.alasan, 'jumlah', c.selisih) order by c.id), coalesce(sum(c.selisih), 0)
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
      'kategori', k.kategori, 'selisih', k.selisih, 'alasan', k.alasan, 'status', k.status, 'jawaban', k.jawaban, 'dibayar_tgl', k.dibayar_tgl, 'dibuat_at', k.dibuat_at,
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
declare k koreksi_gaji; me text := lower(coalesce(auth.jwt() ->> 'email', '')); v_total int;
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  select * into k from koreksi_gaji where id = p_id;
  if k.id is null then raise exception 'Koreksi tidak ditemukan'; end if;
  perform pg_advisory_xact_lock(hashtext('honor:' || lower(k.pengajar_email) || k.periode || upper(k.gelombang)));
  select * into k from koreksi_gaji where id = p_id for update;
  if k.status <> 'diajukan' then raise exception 'Koreksi ini sudah diproses. Muat ulang halaman.'; end if;
  if lower(k.pengajar_email) = me then raise exception 'Koreksi untuk diri sendiri harus disetujui orang lain.'; end if;
  if p_selisih is null or p_selisih <= 0 or p_selisih > 20000000 then raise exception 'Isi nominal tambahannya'; end if;
  if public._honor_lunas(k.pengajar_email, k.periode, k.gelombang) then
    raise exception 'Periode ini sudah ditransfer. Transfer selisihnya, lalu unggah buktinya.';
  end if;
  v_total := (public._mukafaah_periode(k.pengajar_email, k.periode, k.gelombang) ->> 'total')::int;
  if v_total is distinct from p_total then raise exception 'Total periode ini baru saja berubah. Muat ulang, lalu cocokkan lagi.'; end if;
  update koreksi_gaji set status = 'disetujui', selisih = p_selisih, jawaban = nullif(left(btrim(coalesce(p_jawaban, '')), 600), ''), diubah_at = now() where id = p_id;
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
  if p_status = 'dibayar' and k.status <> 'dibayar' and not v_lunas then
    raise exception 'Periode ini belum ditransfer. Tekan ACC: nominalnya masuk total, tanpa bukti transfer.';
  end if;
  if p_status = 'dibayar' and not exists (select 1 from mukafaah_bukti b where b.koreksi_id = p_id) then raise exception 'Unggah bukti transfernya dulu'; end if;
  if p_status = 'ditolak' and char_length(btrim(coalesce(p_jawaban, ''))) < 5 then raise exception 'Tuliskan alasan penolakannya'; end if;
  if p_status = 'diperbaiki' and char_length(btrim(coalesce(p_jawaban, ''))) < 5 then raise exception 'Tuliskan apa yang sudah dibetulkan'; end if;
  update koreksi_gaji set status = p_status, jawaban = nullif(left(btrim(coalesce(p_jawaban, '')), 600), ''),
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
begin
  if not public._boleh_keuangan() then raise exception 'Hanya Pembina atau Finance'; end if;
  perform pg_advisory_xact_lock(hashtext('honor:' || lower(p_email) || p_periode || upper(coalesce(p_gel, 'G1'))));
  insert into mukafaah_bayar (pengajar_email, periode, gelombang, status, jumlah, dibayar_tgl, catatan)
  values (lower(p_email), p_periode, upper(coalesce(p_gel, 'G1')), p_status, p_jumlah, p_tgl, p_catatan)
  on conflict (pengajar_email, periode, gelombang) do update
    set status = excluded.status, jumlah = excluded.jumlah, dibayar_tgl = excluded.dibayar_tgl, catatan = excluded.catatan, diubah_at = now();
end $function$;
