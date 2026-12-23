-- Ambil potongan pertama yang panjangnya wajar (>= 8 digit); bila tidak ada, pakai semua digit seperti semula.
create or replace function public.wa_kanon(p text) returns text language sql immutable as $function$
  select case when d like '62%' then '0' || substr(d, 3) when d like '8%' then '0' || d else d end
  from (select coalesce(
          (select regexp_replace(b.t, '\D', '', 'g') from unnest(string_to_array(p, '/')) with ordinality b(t, n)
            where length(regexp_replace(b.t, '\D', '', 'g')) >= 8 order by b.n limit 1),
          regexp_replace(coalesce(p, ''), '\D', '', 'g')) d) x
$function$;
