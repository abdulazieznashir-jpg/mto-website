-- Admin bisa mengubah invoice daftar ulang yang belum lunas: bank tujuan + potongan harga (diskon/voucher manual).
alter table public.pendaftaran add column if not exists potongan_rp bigint not null default 0;
alter table public.pendaftaran add column if not exists catatan_diskon text;

create or replace function public.admin_ubah_invoice_daftar_ulang(p_id bigint, p_bank text default null, p_potongan bigint default null, p_catatan text default null)
returns json language plpgsql security definer set search_path to 'public' as $$
declare
  me text := lower(coalesce(auth.jwt()->>'email',''));
  r public.pendaftaran;
  v_normal bigint; v_pot bigint; v_total bigint; v_bank text; v_cat text; v_ring text;
begin
  if me not in ('abdulaziez.nashir@gmail.com','muhidris632@gmail.com','mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh mengubah invoice';
  end if;
  select * into r from public.pendaftaran
   where id=p_id and daftar_ulang_dari is not null and status in ('menunggu_bayar','menunggu_verifikasi') for update;
  if not found then raise exception 'Invoice tidak ditemukan atau sudah diverifikasi'; end if;

  v_bank := coalesce(nullif(trim(p_bank),''), r.bank_pembayaran);
  if v_bank not in ('BSI','BCA Syariah','Mandiri','CIMB Niaga','BRI') then raise exception 'Pilih rekening tujuan transfer'; end if;

  v_normal := (case lower(r.kelas)
    when 'silver' then case when r.durasi=3 then 175000*3 else 199000 end
    when 'gold' then case when r.durasi=3 then 307000*3 else 349000 end
    when 'platinum' then case when r.durasi=3 then 439000*3 else 499000 end end) * greatest(coalesce(r.peserta,1),1);
  if v_normal is null then raise exception 'Paket invoice belum valid'; end if;

  v_pot := coalesce(p_potongan, r.potongan_rp, 0);
  if v_pot < 0 then raise exception 'Potongan tidak boleh minus'; end if;
  if v_pot > v_normal - 10000 then raise exception 'Potongan terlalu besar (sisa tagihan minimal Rp 10.000)'; end if;
  v_total := v_normal - v_pot;
  v_cat := case when p_potongan is null then r.catatan_diskon else nullif(left(trim(coalesce(p_catatan,'')),120),'') end;

  v_ring := r.ringkasan;
  if v_ring is not null then
    v_ring := regexp_replace(v_ring,'Total pembayaran: Rp [0-9]+','Total pembayaran: Rp '||v_total);
    v_ring := regexp_replace(v_ring,'Rekening tujuan transfer: [^'||chr(10)||']+','Rekening tujuan transfer: '||v_bank);
  end if;

  update public.pendaftaran set bank_pembayaran=v_bank, potongan_rp=v_pot, catatan_diskon=v_cat, total=v_total, ringkasan=v_ring
   where id=p_id;
  return json_build_object('berhasil',true,'id',p_id,'total',v_total,'harga_normal',v_normal,'potongan_rp',v_pot,'catatan_diskon',v_cat,'bank_pembayaran',v_bank);
end $$;
revoke all on function public.admin_ubah_invoice_daftar_ulang(bigint,text,bigint,text) from public, anon;
grant execute on function public.admin_ubah_invoice_daftar_ulang(bigint,text,bigint,text) to authenticated;

-- invoice yang sedang terbuka kini juga membawa potongan
create or replace function public.admin_daftar_ulang_terbuka(p_lama bigint)
returns json language plpgsql security definer set search_path to 'public' as $$
declare r public.pendaftaran;
begin
  if lower(coalesce(auth.jwt() ->> 'email', '')) not in ('abdulaziez.nashir@gmail.com', 'muhidris632@gmail.com', 'mahkota.to15@gmail.com') then
    raise exception 'Hanya admin yang boleh membuka daftar ulang';
  end if;
  select * into r from public.pendaftaran u
   where u.daftar_ulang_dari = p_lama
     and (u.status = 'menunggu_verifikasi' or (u.status = 'menunggu_bayar' and u.batas_bayar >= now()))
   order by u.dibuat_at desc, u.id desc limit 1;
  if not found then return null; end if;
  return json_build_object(
    'id', r.id, 'status', r.status, 'token', r.token_pembayaran, 'total', r.total,
    'periode_label', r.periode_label, 'gelombang', r.gelombang, 'tanggal_mulai', r.tanggal_halaqah,
    'tanggal_berakhir', r.periode_berakhir, 'durasi', r.durasi, 'peserta', r.peserta,
    'bank_pembayaran', r.bank_pembayaran, 'bukti_at', r.bukti_at, 'batas_bayar', r.batas_bayar,
    'potongan_rp', r.potongan_rp, 'catatan_diskon', r.catatan_diskon
  );
end;
$$;

-- (migrasi lanjutan 'daftar_ulang_terbuka_bukti': fungsi di atas juga mengembalikan bukti_path dan bukti_nama)
