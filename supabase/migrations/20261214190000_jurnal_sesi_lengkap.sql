-- Jurnal sesi lengkap: jenis setoran, surat dan ayat, jumlah salah, 4 aspek nilai (1-5), catatan perbaikan, target/PR, jam, durasi, hasil trial.
alter table public.catatan_sesi
  add column if not exists jenis_setoran text check (jenis_setoran in ('Pra Tahsin', 'Tahsin', 'Ziyadah', 'Muroja''ah')),
  add column if not exists surat text,
  add column if not exists ayat_dari int check (ayat_dari between 1 and 286),
  add column if not exists ayat_sampai int check (ayat_sampai between 1 and 286),
  add column if not exists jumlah_salah int check (jumlah_salah between 0 and 500),
  add column if not exists n_kelancaran smallint check (n_kelancaran between 1 and 5),
  add column if not exists n_makhraj smallint check (n_makhraj between 1 and 5),
  add column if not exists n_tajwid smallint check (n_tajwid between 1 and 5),
  add column if not exists n_adab smallint check (n_adab between 1 and 5),
  add column if not exists catatan_perbaikan text,
  add column if not exists target_pr text,
  add column if not exists jam_mulai time,
  add column if not exists durasi_menit smallint check (durasi_menit between 1 and 180),
  add column if not exists hasil_trial text check (hasil_trial in ('lanjut', 'ragu', 'tidak_cocok'));

create or replace function public.guru_sesi_lengkap(p_kelas_id bigint, p_tanggal date, p_kehadiran text, p_data jsonb default '{}'::jsonb)
returns json language plpgsql security definer set search_path to 'public' as $$
declare
  d jsonb := coalesce(p_data, '{}'::jsonb); kh text := upper(btrim(coalesce(p_kehadiran, '')));
  cap text; nl int; ns int[]; jenis text; v_surat text; a1 int; a2 int; trial text; jam time; dur int; salah int;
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
  perform public.guru_sesi_simpan(p_kelas_id, p_tanggal, kh, cap, nl);
  if kh = 'H' then
    update public.catatan_sesi set jenis_setoran = jenis, surat = v_surat, ayat_dari = a1, ayat_sampai = a2, jumlah_salah = salah,
      n_kelancaran = ns[1], n_makhraj = ns[2], n_tajwid = ns[3], n_adab = ns[4],
      catatan_perbaikan = nullif(btrim(coalesce(d ->> 'catatan_perbaikan', '')), ''), target_pr = nullif(btrim(coalesce(d ->> 'target_pr', '')), ''),
      jam_mulai = jam, durasi_menit = dur, hasil_trial = trial
    where kelas_id = p_kelas_id and tanggal = p_tanggal;
  else
    update public.catatan_sesi set jenis_setoran = null, surat = null, ayat_dari = null, ayat_sampai = null, jumlah_salah = null,
      n_kelancaran = null, n_makhraj = null, n_tajwid = null, n_adab = null, catatan_perbaikan = nullif(btrim(coalesce(d ->> 'catatan_perbaikan', '')), ''),
      target_pr = null, jam_mulai = null, durasi_menit = null, hasil_trial = null
    where kelas_id = p_kelas_id and tanggal = p_tanggal;
  end if;
  return json_build_object('ok', true, 'nilai', nl, 'capaian', cap);
end $$;
grant execute on function public.guru_sesi_lengkap(bigint, date, text, jsonb) to authenticated;


do $$
declare d text;
begin
  select pg_get_functiondef('public.guru_kelas_detail'::regproc) into d;
  d := replace(d, '''nilai'', s.nilai)', '''nilai'', s.nilai, ''jenis_setoran'', s.jenis_setoran, ''surat'', s.surat, ''ayat_dari'', s.ayat_dari, ''ayat_sampai'', s.ayat_sampai, ''jumlah_salah'', s.jumlah_salah, ''n_kelancaran'', s.n_kelancaran, ''n_makhraj'', s.n_makhraj, ''n_tajwid'', s.n_tajwid, ''n_adab'', s.n_adab, ''catatan_perbaikan'', s.catatan_perbaikan, ''target_pr'', s.target_pr, ''jam_mulai'', to_char(s.jam_mulai, ''HH24:MI''), ''durasi_menit'', s.durasi_menit, ''hasil_trial'', s.hasil_trial)');
  if d not like '%catatan_perbaikan%' then raise exception 'patch guru_kelas_detail gagal'; end if;
  execute d;
  select pg_get_functiondef('public._kelas_ringkas'::regproc) into d;
  d := replace(d, '''sesi'', count(s.id),', '''sesi'', count(s.id), ''r_kelancaran'', round(avg(s.n_kelancaran)::numeric, 1), ''r_makhraj'', round(avg(s.n_makhraj)::numeric, 1), ''r_tajwid'', round(avg(s.n_tajwid)::numeric, 1), ''r_adab'', round(avg(s.n_adab)::numeric, 1),');
  if d not like '%r_kelancaran%' then raise exception 'patch _kelas_ringkas gagal'; end if;
  execute d;
end $$;
