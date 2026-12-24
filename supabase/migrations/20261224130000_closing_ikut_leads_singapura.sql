-- Pembayaran gabungan: satu baris leads mewakili beberapa pendaftaran (mis. 5 anak Ibu Sharifah).
-- Pendaftaran yang tercatat di kolom ini tidak dihitung lagi sebagai closing Deal Maker; yang dihitung baris leads-nya.
alter table public.deal_maker_lead add column if not exists pendaftaran_gabungan bigint[];
comment on column public.deal_maker_lead.pendaftaran_gabungan is 'Id pendaftaran yang uangnya sudah tercakup di baris leads ini, supaya closing tidak terhitung dua kali';

do $mig$
declare f record; d text; b text; n int;
begin
  for f in select oid, proname from pg_proc where pronamespace = 'public'::regnamespace and proname in ('dm_daftar_lead', 'dm_beranda') loop
    d := pg_get_functiondef(f.oid);
    if d ~ 'pendaftaran_gabungan' then continue; end if;
    -- 'p.email ... not like' (daftar pendaftaran) dan 'p2.email ... not like' (penyaring baris leads)
    b := regexp_replace(d, 'where ((coalesce\()?(p2?)\.email(, ''''\))? not like ''uji-e2e@%'')',
      'where not exists (select 1 from public.deal_maker_lead g where \3.id = any(g.pendaftaran_gabungan)) and \1', 'g');
    n := (length(b) - length(replace(b, 'pendaftaran_gabungan', ''))) / length('pendaftaran_gabungan');
    if n <> 2 then raise exception '% : tempat yang diganti % (harus 2)', f.proname, n; end if;
    execute b;
  end loop;
end $mig$;
