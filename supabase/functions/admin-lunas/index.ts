// Admin menekan "Konfirmasi lunas" -> fungsi ini:
// 1. menjalankan admin_konfirmasi_lunas dengan JWT admin (otorisasi tetap di database),
// 2. mengirim event Purchase ke Meta Conversions API, sekali saja per pendaftar.
// Jika Meta gagal, status lunas tetap tersimpan; Purchase bisa dikirim ulang dengan memanggil lagi.
// Secret: META_CAPI_TOKEN (sudah ada), SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (otomatis).

const PIXEL_ID = '124403919300787';
const GRAPH_VERSION = 'v21.0';
const SB_URL = Deno.env.get('SUPABASE_URL') ?? '';
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const META_TOKEN = Deno.env.get('META_CAPI_TOKEN') ?? '';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function sha256(t: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function normPhone(v: unknown): string {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d.length >= 8 && d.length <= 16 ? d : '';
}

// Panggil RPC dengan JWT admin; otorisasinya diperiksa di database.
function rpcAdmin(nama: string, auth: string, body: unknown) {
  return fetch(`${SB_URL}/rest/v1/rpc/${nama}`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json',
      Prefer: 'return=representation', ...(init.headers ?? {}),
    },
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`db ${r.status}`);
  return body;
}

async function kirimPurchase(p: Record<string, any>): Promise<boolean> {
  if (!META_TOKEN) { console.error('META_CAPI_TOKEN belum diset'); return false; }
  const user: Record<string, unknown> = {
    external_id: [await sha256('mto-pendaftaran-' + p.id)],
    country: [await sha256('id')],
  };
  const em = String(p.email ?? '').trim().toLowerCase();
  if (em.includes('@')) user.em = [await sha256(em)];
  const ph = normPhone(p.wa);
  if (ph) user.ph = [await sha256(ph)];
  if (p.meta_fbp) user.fbp = p.meta_fbp;
  if (p.meta_fbc) user.fbc = p.meta_fbc;
  if (p.meta_ua) user.client_user_agent = p.meta_ua;
  const lunas = Date.parse(p.lunas_at);
  const event: Record<string, unknown> = {
    event_name: 'Purchase',
    event_time: Math.floor((Number.isFinite(lunas) ? lunas : Date.now()) / 1000),
    event_id: `purchase-${p.id}`, // sama dengan Purchase Midtrans, jadi Meta menghitungnya sekali
    // Event "website" wajib membawa user agent; pendaftar tanpa penanda dikirim sebagai system_generated.
    action_source: p.meta_ua ? 'website' : 'system_generated',
    user_data: user,
    custom_data: {
      value: Number(p.total) || 0, currency: 'IDR',
      content_name: String(p.kelas ?? ''), content_category: String(p.program ?? ''),
    },
  };
  if (p.meta_ua) event.event_source_url = 'https://mahkotatahfizh.com/bimbingan-hafalan-30-juz/';
  const r = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${PIXEL_ID}/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: [event], access_token: META_TOKEN }),
  });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    console.error('CAPI Purchase gagal', r.status, t.slice(0, 300));
    return false;
  }
  return true;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  if (!SB_URL || !ANON || !SERVICE) return json({ ok: false, error: 'server_not_configured' }, 500);

  const auth = req.headers.get('authorization') ?? '';
  if (!/^Bearer\s+\S+/.test(auth)) return json({ ok: false, error: 'unauthorized' }, 401);
  let id = 0;
  try { id = Number((await req.json()).id); } catch { /* id tetap 0 */ }
  if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: 'id_tidak_valid' }, 400);

  // 1. Konfirmasi lunas memakai JWT admin.
  const k = await rpcAdmin('admin_konfirmasi_lunas', auth, { p_id: id });
  if (!k.ok) {
    const e = (await k.json().catch(() => ({}))) as Record<string, unknown>;
    const pesan = String(e.message ?? '');
    if (!/sudah lunas/i.test(pesan)) return json({ ok: false, error: pesan || 'konfirmasi_gagal' }, 400);
    // Sudah lunas sebelumnya (mis. Purchase sempat gagal): boleh kirim ulang, tetapi hanya untuk admin.
    const cek = await rpcAdmin('admin_daftar_lunas', auth, {});
    if (!cek.ok) return json({ ok: false, error: pesan }, 403);
  }

  // 2. Klaim pengiriman Purchase secara atomik agar tidak terkirim dua kali.
  try {
    const kolom = 'id,email,wa,total,kelas,program,lunas_at,meta_fbp,meta_fbc,meta_ua';
    const klaim = await rest(`pendaftaran?id=eq.${id}&lunas_at=not.is.null&meta_purchase_at=is.null&select=${kolom}`, {
      method: 'PATCH',
      body: JSON.stringify({ meta_purchase_at: new Date().toISOString() }),
    });
    if (!Array.isArray(klaim) || !klaim.length) return json({ ok: true, purchase: 'sudah_terkirim' });
    if (!(await kirimPurchase(klaim[0]))) {
      await rest(`pendaftaran?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ meta_purchase_at: null }) });
      return json({ ok: true, purchase: 'gagal' });
    }
    return json({ ok: true, purchase: 'terkirim' });
  } catch (e) {
    console.error('admin-lunas', String(e).slice(0, 200));
    return json({ ok: true, purchase: 'gagal' });
  }
});
