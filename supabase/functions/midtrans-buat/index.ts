// Membuat tagihan Midtrans (Snap) untuk satu pendaftaran, lalu mengembalikan link halaman bayar.
// Secret yang dibutuhkan: MIDTRANS_SERVER_KEY, MIDTRANS_PRODUCTION ("true" untuk akun live, selain itu sandbox).
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY disediakan otomatis oleh Supabase.

const SITE = 'https://mahkotatahfizh.com';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

const SB_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const SERVER_KEY = Deno.env.get('MIDTRANS_SERVER_KEY') ?? '';
const PRODUKSI = Deno.env.get('MIDTRANS_PRODUCTION') === 'true';
const SNAP_URL = PRODUKSI ? 'https://app.midtrans.com/snap/v1/transactions' : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers ?? {}) },
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`db ${r.status} ${JSON.stringify(body)}`);
  return body;
}

function bersih(v: unknown, max: number): string {
  return String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ ok: false, error: 'invalid_json' }, 400); }

  // Halaman pembayaran menanyakan dulu apakah pembayaran otomatis sudah aktif (akun live + kunci terpasang).
  if (b.cek === true) return json({ ok: true, aktif: PRODUKSI && !!SERVER_KEY, sandbox: !PRODUKSI && !!SERVER_KEY });

  if (!SERVER_KEY || !SB_URL || !SB_KEY) return json({ ok: false, error: 'server_not_configured' }, 503);

  // Pemilik pendaftaran dibuktikan dengan ID + email (pendaftaran baru) atau token (daftar ulang).
  const token = bersih(b.token, 40);
  const id = Number(b.id);
  const email = bersih(b.email, 254).toLowerCase();
  let filter = '';
  if (/^[0-9a-f-]{36}$/i.test(token)) filter = `token_pembayaran=eq.${token}`;
  else if (Number.isInteger(id) && id > 0 && email.includes('@')) filter = `id=eq.${id}`;
  else return json({ ok: false, error: 'invalid_request' }, 400);

  try {
    const rows = await db(`pendaftaran?select=id,email,nama,wa,kelas,durasi,total,status,batas_bayar,dihapus_at,token_pembayaran&${filter}`);
    const p = rows?.[0];
    if (!p || p.dihapus_at || (!token && String(p.email ?? '').toLowerCase() !== email)) return json({ ok: false, error: 'not_found' }, 404);
    if (p.status !== 'menunggu_bayar') return json({ ok: false, error: 'sudah_dibayar', status: p.status }, 409);
    const total = Number(p.total);
    if (!Number.isInteger(total) || total <= 0) return json({ ok: false, error: 'total_invalid' }, 400);
    const sisaMenit = Math.floor((new Date(p.batas_bayar).getTime() - Date.now()) / 60000);
    if (!(sisaMenit > 5)) return json({ ok: false, error: 'kedaluwarsa' }, 410);

    // Pakai lagi tagihan yang masih berlaku (nominal sama, belum dibayar, umur < 20 jam).
    const batasUmur = new Date(Date.now() - 20 * 3600 * 1000).toISOString();
    const lama = await db(`pembayaran_midtrans?select=order_id,redirect_url&pendaftaran_id=eq.${p.id}&jumlah=eq.${total}&produksi=eq.${PRODUKSI}&status=in.(dibuat,pending)&dibuat=gt.${batasUmur}&order=dibuat.desc&limit=1`);
    if (lama?.[0]?.redirect_url) return json({ ok: true, redirect_url: lama[0].redirect_url, order_id: lama[0].order_id });

    const orderId = `MTO-${p.id}-${Date.now().toString(36)}`;
    const kembali = token ? `${SITE}/pembayaran?token=${encodeURIComponent(token)}` : `${SITE}/pembayaran`;
    const namaItem = bersih(`Kelas ${p.kelas ?? ''} ${p.durasi ?? 1} bulan`, 50);
    const snap = await fetch(SNAP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: 'Basic ' + btoa(SERVER_KEY + ':') },
      body: JSON.stringify({
        transaction_details: { order_id: orderId, gross_amount: total },
        item_details: [{ id: bersih(p.kelas || 'kelas', 50), price: total, quantity: 1, name: namaItem }],
        customer_details: { first_name: bersih(p.nama, 50), email: bersih(p.email, 254), phone: bersih(p.wa, 20) },
        enabled_payments: ['other_qris', 'gopay', 'shopeepay', 'bca_va', 'bni_va', 'bri_va', 'permata_va', 'cimb_va', 'echannel', 'other_va'],
        callbacks: { finish: kembali },
        expiry: { unit: 'minute', duration: Math.min(sisaMenit, 1440) },
      }),
    });
    const hasil = await snap.json().catch(() => ({})) as Record<string, unknown>;
    if (!snap.ok || !hasil.redirect_url) {
      console.error('Snap gagal', snap.status, JSON.stringify(hasil).slice(0, 300));
      return json({ ok: false, error: 'midtrans_rejected' }, 502);
    }

    const fbp = /^fb\.[0-9]\.[0-9]+\.[0-9]+$/.test(String(b.fbp ?? '')) ? String(b.fbp) : null;
    const fbc = /^fb\.[0-9]\.[0-9]+\..{1,300}$/.test(String(b.fbc ?? '')) ? String(b.fbc) : null;
    await db('pembayaran_midtrans', {
      method: 'POST',
      body: JSON.stringify({ order_id: orderId, pendaftaran_id: p.id, jumlah: total, redirect_url: hasil.redirect_url, fbp, fbc, produksi: PRODUKSI }),
    });
    return json({ ok: true, redirect_url: hasil.redirect_url, order_id: orderId });
  } catch (e) {
    console.error('midtrans-buat error', String(e).slice(0, 300));
    return json({ ok: false, error: 'server_error' }, 500);
  }
});
