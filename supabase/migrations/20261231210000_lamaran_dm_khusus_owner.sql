-- Lamaran Deal Maker berisi KTP dan rekening: hanya Owner yang menerimanya, sesuai janji di formulir.
create or replace function public.hrd_daftar_lamaran(p_jenis text default null)
returns setof public.lamaran_kerja language plpgsql security definer set search_path to 'public'
as $$
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  return query select * from public.lamaran_kerja
    where (p_jenis is null or jenis = p_jenis)
      and (jenis <> 'deal_maker' or public.staf_owner(auth.jwt() ->> 'email'))
    order by dibuat_at desc;
end $$;

-- Sama: HRD juga tidak bisa mengubah status lamaran yang tidak boleh ia lihat.
create or replace function public.hrd_ubah_status(p_id bigint, p_status text)
returns json language plpgsql security definer set search_path to 'public'
as $$
declare r public.lamaran_kerja;
begin
  if not public.hrd_izin() then raise exception 'Akses khusus HRD'; end if;
  if p_status not in ('diproses', 'dicek', 'tahap2', 'interview', 'diterima', 'tidak_lolos') then
    raise exception 'Status tidak dikenal';
  end if;
  update public.lamaran_kerja set status = p_status, status_diubah_at = now()
  where id = p_id and (jenis <> 'deal_maker' or public.staf_owner(auth.jwt() ->> 'email'))
  returning * into r;
  if not found then raise exception 'Lamaran tidak ditemukan'; end if;
  return json_build_object('id', r.id, 'status', r.status);
end $$;
