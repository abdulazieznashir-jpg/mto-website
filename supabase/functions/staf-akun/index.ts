// Owner membuat akun login (email + password) untuk staf yang sudah tersimpan di Kelola Staf.
// 1. staf_boleh_buat_akun dijalankan dengan JWT pemanggil: hanya Owner, dan email harus staf aktif.
// 2. Akun dibuat lewat Auth Admin API (service role), email langsung terkonfirmasi.
// Jika email sudah punya akun, password TIDAK diubah: staf memakai "Lupa password" di halaman Masuk.
// Secret otomatis: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.

const SB_URL = Deno.env.get('SUPABASE_URL') ?? '';
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Metode tidak didukung' }, 405);
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json({ error: 'Silakan masuk sebagai Owner' }, 401);

  let body: { email?: string; password?: string };
  try { body = await req.json(); } catch { return json({ error: 'Data tidak valid' }, 400); }
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: 'Email tidak valid' }, 400);
  if (password.length < 8 || password.length > 72) return json({ error: 'Password minimal 8 karakter' }, 400);

  // Otorisasi di database, dengan JWT pemanggil.
  const cek = await fetch(`${SB_URL}/rest/v1/rpc/staf_boleh_buat_akun`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_email: email }),
  });
  if (!cek.ok) {
    const e = await cek.json().catch(() => ({}));
    return json({ error: (e && e.message) || 'Tidak diizinkan' }, 403);
  }

  const buat = await fetch(`${SB_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  if (buat.ok) return json({ status: 'dibuat', email });
  const err = await buat.json().catch(() => ({}));
  const pesan = String((err && (err.msg || err.message || err.error_code)) || '');
  if (buat.status === 422 || /already|exists|registered/i.test(pesan)) return json({ status: 'sudah_ada', email });
  console.error('Gagal membuat akun', buat.status, pesan);
  return json({ error: 'Akun gagal dibuat. Coba lagi.' }, 500);
});
