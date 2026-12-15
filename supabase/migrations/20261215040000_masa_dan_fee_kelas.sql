-- Hitung mundur masa belajar + fee per murid di halaman guru; laporan fee keliru.
-- P78 G2 dimulai 27 Des (sesuai _periode_tanggal), bukan 12 Des.
update public.kelas_murid set mulai = date '2026-12-27' where periode = 'P78' and upper(gelombang) = 'G2' and mulai = date '2026-12-12';

create or replace function public._fee_kelas(p_kelas_id bigint)
returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('tarif', coalesce(t.tarif, 0), 'tipe', w.tipe, 'jadwal', w.jadwal, 'tipe_diatur', k.tipe_fee is not null)
  from kelas_murid k
  left join pengajar g on lower(g.email) = lower(k.pengajar_email)
  left join lateral (select * from pendaftaran d where lower(d.email) = lower(k.peserta_email) and d.dihapus_at is null order by d.dibuat_at desc limit 1) pd on true
  cross join lateral (select
      case when exists (select 1 from penugasan p where lower(p.pengajar_email) = lower(k.pengajar_email) and lower(p.peserta_email) = lower(k.peserta_email))
           then case when exists (select 1 from penugasan p where lower(p.pengajar_email) = lower(k.pengajar_email) and lower(p.peserta_email) = lower(k.peserta_email) and p.hari between 1 and 5) then 'weekday' else 'weekend' end
           when lower(coalesce(pd.hari_diminta, '')) like '%weekend%' then 'weekend' else 'weekday' end jadwal,
      coalesce(k.tipe_fee,
        case when exists (select 1 from kelas_murid k2 where lower(k2.peserta_email) = lower(k.peserta_email)
                            and substring(k2.periode from 2)::int < substring(k.periode from 2)::int)
               or lower(coalesce(pd.tipe_pendaftar, '')) in ('pu', 'repeat', 'ulang') then 'PL' else 'PB' end) tipe) w
  left join tarif_mukafaah t on t.skema = coalesce(g.skema_fee, 'lama') and t.kelas = lower(k.kelas) and t.jadwal = w.jadwal and t.tipe = w.tipe
  where k.id = p_kelas_id;
$$;

create or replace function public._masa_kelas(k kelas_murid)
returns jsonb language sql stable as $$
  select jsonb_build_object('mulai', t.mulai, 'berakhir', t.berakhir,
           'total', (t.berakhir - t.mulai + 1), 'lewat', greatest(0, least(t.berakhir - t.mulai + 1, current_date - t.mulai + 1)),
           'sisa', t.berakhir - current_date, 'gelombang', coalesce(k.gelombang, 'G1'))
  from public._periode_tanggal(k.periode, k.gelombang) t;
$$;

create or replace function public.guru_kelas_saya(p_lihat text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare e text := public._email_lihat(p_lihat); nm text; pr text := public._periode_sekarang();
begin
  select nama into nm from public.pengajar where lower(email) = e and aktif;
  if not found then raise exception 'Akses khusus pengajar'; end if;
  perform public._guru_sinkron(e, nm);
  return json_build_object(
    'guru', json_build_object('email', e, 'nama', nm),
    'periode', pr,
    'aktif', (select coalesce(json_agg(x order by x->'kelas'->>'berakhir_urut', x->>'nama'), '[]'::json) from (
        select public._murid_info(e, k.peserta_email)
               || jsonb_build_object('kelas', public._kelas_ringkas(k) || jsonb_build_object('masa', public._masa_kelas(k), 'fee', public._fee_kelas(k.id), 'berakhir_urut', (public._masa_kelas(k)->>'berakhir'))) x
          from public.kelas_murid k where lower(k.pengajar_email) = e and k.status = 'aktif') a),
    'lama', (select coalesce(json_agg(x order by x->'kelas'->>'periode' desc, x->>'nama'), '[]'::json) from (
        select public._murid_info(e, k.peserta_email) || jsonb_build_object('kelas', public._kelas_ringkas(k),
                 'jumlah_periode', (select count(*) from public.kelas_murid k2 where lower(k2.pengajar_email) = e and lower(k2.peserta_email) = lower(k.peserta_email))) x
          from public.kelas_murid k
         where lower(k.pengajar_email) = e and k.status = 'selesai'
           and not exists (select 1 from public.kelas_murid k3 where lower(k3.pengajar_email) = e and lower(k3.peserta_email) = lower(k.peserta_email) and k3.status = 'aktif')
           and k.id = (select k4.id from public.kelas_murid k4 where lower(k4.pengajar_email) = e and lower(k4.peserta_email) = lower(k.peserta_email) order by k4.periode desc, k4.id desc limit 1)) b)
  );
end $$;

create or replace function public.guru_lapor_fee(p_kelas_id bigint, p_catatan text)
returns void language plpgsql security definer set search_path to 'public' as $$
declare k record; nm text; mu text; f jsonb;
begin
  select * into k from kelas_murid where id = p_kelas_id and lower(pengajar_email) = lower(auth.jwt() ->> 'email');
  if not found then raise exception 'Kelas ini bukan milik Anda'; end if;
  select nama into nm from pengajar where lower(email) = lower(k.pengajar_email);
  select coalesce(ps.nama, k.peserta_email) into mu from peserta ps where lower(ps.email) = lower(k.peserta_email);
  f := public._fee_kelas(k.id);
  insert into notifikasi_admin (jenis, judul, isi, rujukan, penerima)
  values ('fee_keliru', 'Fee murid dilaporkan keliru',
          coalesce(nm, '') || ' melaporkan fee ' || coalesce(mu, '') || ' (' || k.periode || ' ' || coalesce(k.gelombang, 'G1') || ', ' || initcap(coalesce(k.kelas, '')) || ', ' || (f ->> 'tipe') || ', ' || (f ->> 'jadwal') || ', Rp' || (f ->> 'tarif') || '): ' || left(coalesce(p_catatan, ''), 500),
          k.id::text, 'abdulaziez.nashir@gmail.com');
end $$;
grant execute on function public.guru_lapor_fee(bigint, text) to authenticated;
