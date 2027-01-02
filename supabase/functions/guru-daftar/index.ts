import { createClient } from 'npm:@supabase/supabase-js@2';

/* Pendaftaran akun guru tanpa email konfirmasi: membuat akun yang sudah terkonfirmasi.
 * Email yang sudah tercatat di data pengajar, tim, peserta, pendaftar, atau calon peserta TIDAK dibuatkan akun otomatis,
 * karena akses mengikuti email: pemiliknya harus membuktikan lewat email konfirmasi (halaman login jatuh ke signUp biasa saat dapat 403).
 * Tabel baru yang isinya bisa dibaca lewat email login harus ditambahkan ke TERCATAT.
 * Akun baru belum punya akses apa pun; nama yang diketik dicocokkan ke data pengajar lalu menunggu persetujuan Owner. */
const IZIN = ['https://mahkotatahfizh.com', 'https://www.mahkotatahfizh.com'];
const TERCATAT = [
  'pengajar', 'staf', 'deal_maker_pic', 'akses_tambahan',
  'peserta', 'pendaftaran', 'kontak_masuk', 'mahkota', 'afiliasi', 'pesanan',
  'klaim_garansi', 'rekening_garansi', 'wali', 'notifikasi',
];
function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': IZIN.includes(o) ? o : IZIN[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}
function balas(req: Request, status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return balas(req, 405, { error: 'Metode tidak didukung.' });
  let b: any;
  try { b = await req.json(); } catch { return balas(req, 400, { error: 'Data tidak valid.' }); }
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  const nama = String(b.nama || '').trim().replace(/\s+/g, ' ');
  if (b.website) return balas(req, 400, { error: 'Data tidak valid.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return balas(req, 400, { error: 'Tulis email yang benar.' });
  if (password.length < 8 || password.length > 72) return balas(req, 400, { error: 'Password minimal 8 karakter.' });
  if (nama.length < 2 || nama.length > 100) return balas(req, 400, { error: 'Tulis nama lengkap Anda.' });

  /* Begitu login Google aktif, jalur ini berhenti sendiri. Alasannya: Supabase menyatukan akun Google dengan akun lama beremail sama,
   * jadi akun yang dibuat orang lain di sini (tanpa bukti pemilik email) bisa dipakai mengintip akun pemilik aslinya.
   * Guru tetap punya dua jalan: tombol Google (langsung aktif) atau konfirmasi email. Gagal membaca pengaturan = dianggap aktif. */
  const googleAktif = await fetch(Deno.env.get('SUPABASE_URL')! + '/auth/v1/settings', { headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') || '' } })
    .then(async (r) => (r.ok ? (await r.json())?.external?.google !== false : true)).catch(() => true);
  if (googleAktif) return balas(req, 403, { error: 'Email ini perlu dikonfirmasi lewat email.' });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  /* Gagal membaca tabel = anggap tercatat (jalur aman: wajib konfirmasi email). */
  /* Dicari per email di server, bukan mengambil seluruh tabel: Supabase memotong hasil di 1.000 baris,
   * jadi email di baris berikutnya bisa lolos. Tanda % _ \ dinetralkan agar pencocokan tetap persis (huruf besar/kecil diabaikan). */
  const pola = email.replace(/[\\%_]/g, '\\$&');
  const hasil = await Promise.all(TERCATAT.map((tabel) => sb.from(tabel).select('email').ilike('email', pola).limit(1)));
  hasil.forEach(({ error }, i) => { if (error) console.error('guru-daftar: gagal membaca', TERCATAT[i], error.message); });
  if (hasil.some(({ data, error }) => error || (data || []).length > 0)) {
    return balas(req, 403, { error: 'Email ini perlu dikonfirmasi lewat email.' });
  }
  const { error } = await sb.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { nama, tim_peran: 'guru' },
  });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) return balas(req, 409, { error: 'Email ini sudah punya akun. Pilih tab Masuk.' });
    return balas(req, 500, { error: 'Akun belum bisa dibuat. Coba lagi atau hubungi admin.' });
  }
  return balas(req, 200, { ok: true });
});
