-- Murid yang kolom pengampu-nya berisi nama guru ikut tampil di halaman guru,
-- walaupun jadwal (penugasan) belum diatur. Jam tampil "-" sampai jadwal diisi.
CREATE OR REPLACE FUNCTION public.murid_saya()
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e text := lower(coalesce(auth.jwt() ->> 'email', '')); p record;
begin
  select nama into p from public.pengajar where lower(email) = e and aktif;
  if not found then raise exception 'Akses khusus pengajar'; end if;
  return (select coalesce(json_agg(x order by x.nama), '[]'::json) from (
    select pe.email, pe.nama, pe.paket,
      (select to_char(min(t.jam), 'HH24:MI') || '–' || to_char(time '00:00' + ((min(public.menit_dari(t.jam)) + max(t.menit)) * interval '1 minute'), 'HH24:MI')
         from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(pe.email)) as jam,
      (select count(*) from public.pertemuan t where lower(t.peserta_email) = lower(pe.email)) as pertemuan,
      (select k.status from public.permintaan_keluar k where lower(k.pengajar_email) = e and lower(k.peserta_email) = lower(pe.email) order by k.id desc limit 1) as keluar_status,
      (select t.link_meet from public.penugasan t where lower(t.pengajar_email) = e and lower(t.peserta_email) = lower(pe.email) and t.link_meet is not null limit 1) as link_meet
    from public.peserta pe
    where lower(pe.email) in (select lower(peserta_email) from public.penugasan where lower(pengajar_email) = e)
       or (pe.pengampu is not null and lower(btrim(pe.pengampu)) = lower(btrim(p.nama)) and coalesce(pe.status, '') <> 'keluar')
  ) x);
end
$function$;

-- 7 murid Ustadz Fauzan (sheet "Mahkota #P78 | Ikhwan | Ustadz Fauzan Zuhriaddin Falah").
update public.peserta set pengampu = 'Fauzan Zuhriaddin Falah'
 where email in ('pending+peserta-8@mto.local','pending+peserta-9@mto.local','pending+peserta-10@mto.local',
                 'pending+peserta-11@mto.local','pending+peserta-12@mto.local','pending+peserta-13@mto.local',
                 'maknda376@gmail.com')
   and pengampu is null;
