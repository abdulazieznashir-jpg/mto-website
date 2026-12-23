// Mengirim event Purchase ke Meta untuk pendaftaran yang SUDAH lunas lewat jalur lain:
// closing Deal Maker (dm_tandai_closing_v4) dan verifikasi daftar ulang (admin_verifikasi_daftar_ulang).
// Panggilan: { id } untuk satu pendaftar, atau { susulan_hari: N } (admin saja, maksimal 7 hari) untuk yang belum terkirim.
// Otorisasi ada di database (meta_purchase_klaim). Purchase dikirim sekali saja per pendaftar (meta_purchase_at),
// event_id = purchase-<id> sama dengan jalur lain, jadi Meta tidak menghitung ganda.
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
  if (em.includes('@') && !em.endsWith('@mto.local')) user.em = [await sha256(em)];
  const ph = normPhone(p.wa);
  if (ph) user.ph = [await sha256(ph)];
  if (p.meta_fbp) user.fbp = p.meta_fbp;
  if (p.meta_fbc) user.fbc = p.meta_fbc;
  if (p.meta_ua) user.client_user_agent = p.meta_ua;
  // waktu_event dari database: closing Deal Maker hanya menyimpan tanggal (00.00), jadi lunas_at tidak dipakai langsung.
  const lunas = Date.parse(p.waktu_event ?? p.lunas_at);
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
  const halaman = /^[a-z0-9-]{1,60}$/.test(String(p.halaman ?? '')) ? String(p.halaman) : 'bimbingan-hafalan-30-juz';
  if (p.meta_ua) event.event_source_url = `https://mahkotatahfizh.com/${halaman}`;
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

async function kirimSatu(id: number, auth: string): Promise<string> {
  const k = await rpcAdmin('meta_purchase_klaim', auth, { p_id: id });
  if (!k.ok) return 'ditolak';
  const row = await k.json().catch(() => null);
  if (!row) return 'sudah_terkirim_atau_belum_lunas';
  // Penanda klik iklan dari kontak /chatadmin dan waktu event yang benar. Kalau gagal diambil, Purchase tetap dikirim.
  const tanda = await rest('rpc/meta_purchase_penanda', { method: 'POST', body: JSON.stringify({ p_id: id }) })
    .catch((e) => { console.error('meta_purchase_penanda', String(e)); return null; });
  if (!(await kirimPurchase({ ...row, ...(tanda ?? {}) }).catch(() => false))) {
    await rest(`pendaftaran?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ meta_purchase_at: null }) }).catch(() => {});
    return 'gagal';
  }
  return 'terkirim';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  if (!SB_URL || !ANON || !SERVICE) return json({ ok: false, error: 'server_not_configured' }, 500);
  const auth = req.headers.get('authorization') ?? '';
  if (!/^Bearer\s+\S+/.test(auth)) return json({ ok: false, error: 'unauthorized' }, 401);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { /* kosong */ }

  if (b.susulan_hari !== undefined) {
    const d = await rpcAdmin('meta_purchase_tertunda', auth, { p_hari: Number(b.susulan_hari) || 7 });
    if (!d.ok) return json({ ok: false, error: 'hanya_admin' }, 403);
    const daftar = (await d.json().catch(() => [])) as Array<{ id: number }>;
    const hasil: Record<string, number> = { terkirim: 0, gagal: 0, lainnya: 0 };
    for (const x of daftar) {
      const s = await kirimSatu(Number(x.id), auth);
      if (s === 'terkirim') hasil.terkirim++; else if (s === 'gagal') hasil.gagal++; else hasil.lainnya++;
    }
    return json({ ok: true, jumlah: daftar.length, ...hasil });
  }

  const id = Number(b.id);
  if (!Number.isInteger(id) || id <= 0) return json({ ok: false, error: 'id_tidak_valid' }, 400);
  const s = await kirimSatu(id, auth);
  if (s === 'ditolak') return json({ ok: false, error: 'ditolak' }, 403);
  return json({ ok: true, purchase: s });
});
