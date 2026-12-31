-- Daftar tahniah: periode terbaru tampil paling atas.
create or replace function public.tahniah_daftar() returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public._tahniah_boleh() then raise exception 'Khusus Admin Medsos dan Pembina.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'nama', nama, 'jk', jk, 'juz', juz, 'predikat', predikat,
    'guru', guru, 'periode', periode, 'status', status, 'catatan', catatan, 'diposting', diposting_at is not null) order by periode desc nulls last, nama, juz desc)
    from public.tahniah), '[]'::jsonb);
end $$;
