-- Perbaikan dari tinjauan: murid tertaut lewat nama ikut dihitung, QC hanya boleh melihat, alasan nonaktif lama dibersihkan.
create or replace function public._guru_murid(p_email text)
returns table(peserta text) language sql stable security definer set search_path = public as $$
  select lower(peserta_email) from public.kelas_murid where lower(pengajar_email) = lower(p_email) and status = 'aktif'
  union
  select lower(peserta_email) from public.penugasan where lower(pengajar_email) = lower(p_email)
  union
  -- sama dengan _guru_sinkron: peserta yang menyebut nama guru ini dan belum punya baris kelas
  select lower(pe.email) from public.peserta pe join public.pengajar g on lower(g.email) = lower(p_email) and lower(btrim(pe.pengampu)) = lower(btrim(g.nama))
   where coalesce(pe.status, '') <> 'keluar'
     and not exists (select 1 from public.kelas_murid k where lower(k.pengajar_email) = lower(p_email) and lower(k.peserta_email) = lower(pe.email));
$$;

-- Yang boleh mengubah data guru: admin lama, Owner, staf HRD, dan akses tambahan HRD (bukan QC).
create or replace function public._hrd_boleh_ubah_guru()
returns boolean language sql stable security definer set search_path = public as $$
  select public.hrd_izin_inti()
      or exists (select 1 from public.staf s where s.email = lower(coalesce(auth.jwt() ->> 'email', '')) and s.aktif and s.peran = 'hrd')
      or exists (select 1 from public.akses_tambahan a where a.email = lower(coalesce(auth.jwt() ->> 'email', '')) and a.akses = 'hrd' and a.aktif);
$$;
revoke all on function public._hrd_boleh_ubah_guru() from public, anon, authenticated;

-- Penjaga di tabel: berlaku untuk perubahan lewat fungsi hrd_guru_*.
do $$
declare f text; src text;
begin
  foreach f in array array['public.hrd_guru_simpan(text,text,integer,text[],text,text)', 'public.hrd_guru_aktif(text,boolean,text)'] loop
    src := pg_get_functiondef(f::regprocedure);
    src := replace(src, 'if not public.hrd_izin() then', 'if not public._hrd_boleh_ubah_guru() then');
    execute src;
  end loop;
  src := pg_get_functiondef('public.hrd_stok_guru()'::regprocedure);
  src := regexp_replace(src, 'not exists \(select 1 from public\.kelas_murid[^\n]*\n\s*and not exists \(select 1 from public\.penugasan[^\n]*as tanpa_murid',
                        'not exists (select 1 from public._guru_murid(p.email)) as tanpa_murid');
  if position('_guru_murid' in src) = 0 then raise exception 'hrd_stok_guru tidak berubah'; end if;
  execute src;
end $$;

-- Status diubah lewat jalur lain (admin): catatan alasan lama tidak berlaku lagi.
create or replace function public._hrd_guru_status_ganti()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.aktif is distinct from old.aktif then
    update public.hrd_guru set alasan_nonaktif = null, status_diubah_at = now(), status_diubah_oleh = null where email = new.email;
  end if;
  return new;
end $$;
revoke all on function public._hrd_guru_status_ganti() from public, anon, authenticated;
drop trigger if exists trg_hrd_guru_status on public.pengajar;
create trigger trg_hrd_guru_status after update of aktif on public.pengajar for each row execute function public._hrd_guru_status_ganti();
