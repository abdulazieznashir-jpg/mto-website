-- Leads kadang berisi dua nomor ("+65xxx / +65yyy"). Pakai nomor pertama agar cocok dengan pendaftaran
-- dan omzet tidak terhitung dua kali.
create or replace function public.wa_kanon(p text) returns text language sql immutable as $function$
  select case when d like '62%' then '0' || substr(d, 3) when d like '8%' then '0' || d else d end
  from (select regexp_replace(split_part(coalesce(p, ''), '/', 1), '\D', '', 'g') d) x
$function$;
