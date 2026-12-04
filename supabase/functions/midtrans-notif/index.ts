// Menerima notifikasi pembayaran dari Midtrans (Payment Notification URL).
// Alur: cek tanda tangan -> tanya ulang status ke Midtrans -> jika lunas, panggil midtrans_lunas() di database
// -> kirim event Purchase ke Meta (Conversions API) sekali saja.
// Secret: MIDTRANS_SERVER_KEY, MIDTRANS_PRODUCTION, META_CAPI_TOKEN (sudah ada untuk meta-capi).

const SB_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const SERVER_KEY = Deno.env.get('MIDTRANS_SERVER_KEY') ?? '';
const PRODUKSI = Deno.env.get('MIDTRANS_PRODUCTION') === 'true';
const API = PRODUKSI ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
const META_TOKEN = Deno.env.get('META_CAPI_TOKEN') ?? '';
const PIXEL_ID = '124403919300787';

const teks = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });

async function hash(alg: 'SHA-256' | 'SHA-512', s: string): Promise<string> {
  const buf = await crypto.subtle.digest(alg, new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function samaPersis(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(init.headers ?? {}) },
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`db ${r.status} ${JSON.stringify(body)}`);
  return body;
}

// Nama metode yang mudah dibaca admin, mis. "QRIS (gopay)", "VA BCA", "Mandiri Bill".
function namaMetode(s: Record<string, any>): string {
  const t = String(s.payment_type ?? '');
  if (t === 'bank_transfer') {
    const bank = s.va_numbers?.[0]?.bank ?? (s.permata_va_number ? 'permata' : 'lain');
    return `VA ${String(bank).toUpperCase()}`;
  }
  if (t === 'echannel') return 'Mandiri Bill';
  if (t === 'qris') return `QRIS${s.acquirer ? ` (${s.acquirer})` : ''}`;
  if (t === 'gopay') return 'GoPay';
  if (t === 'shopeepay') return 'ShopeePay';
  return t || 'lainnya';
}

function hpInternasional(wa: string): string {
  let d = String(wa ?? '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d;
}

async function kirimPurchase(h: Record<string, any>, orderId: string) {
  if (!META_TOKEN || !PRODUKSI) return; // uji coba sandbox tidak dilaporkan ke Meta
  const rows = await db(`pembayaran_midtrans?select=fbp,fbc&order_id=eq.${encodeURIComponent(orderId)}`);
  const user: Record<string, unknown> = {};
  if (h.email) user.em = [await hash('SHA-256', String(h.email).trim().toLowerCase())];
  const hp = hpInternasional(h.wa);
  if (hp.length >= 9) user.ph = [await hash('SHA-256', hp)];
  if (rows?.[0]?.fbp) user.fbp = rows[0].fbp;
  if (rows?.[0]?.fbc) user.fbc = rows[0].fbc;
  const r = await fetch(`https://graph.facebook.com/v21.0/${PIXEL_ID}/events?access_token=${encodeURIComponent(META_TOKEN)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: [{
        event_name: 'Purchase',
        event_time: Math.floor(Date.now() / 1000),
        event_id: `purchase-${h.id}`, // sama dengan eventID di browser, jadi Meta menghitungnya sekali
        action_source: 'website',
        event_source_url: 'https://mahkotatahfizh.com/pembayaran',
        user_data: user,
        custom_data: { value: Number(h.jumlah), currency: 'IDR', content_name: String(h.kelas ?? '') },
      }],
    }),
  });
  if (!r.ok) console.error('CAPI Purchase gagal', r.status, (await r.text()).slice(0, 200));
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return teks('ok'); // tombol "Test" di dashboard kadang memakai GET
  if (!SERVER_KEY || !SB_URL || !SB_KEY) return teks('not configured', 503);

  let n: Record<string, any>;
  try { n = await req.json(); } catch { return teks('invalid json', 400); }
  const orderId = String(n.order_id ?? '');
  if (!/^MTO-\d+-[0-9a-z]+$/.test(orderId)) return teks('ok'); // bukan order dari website ini (mis. tes dashboard)

  // 1. Tanda tangan: sha512(order_id + status_code + gross_amount + ServerKey)
  const harap = await hash('SHA-512', orderId + String(n.status_code ?? '') + String(n.gross_amount ?? '') + SERVER_KEY);
  if (!samaPersis(harap, String(n.signature_key ?? ''))) return teks('bad signature', 401);

  try {
    // 2. Jangan percaya isi notifikasi begitu saja: tanyakan status resminya langsung ke Midtrans.
    const r = await fetch(`${API}/v2/${encodeURIComponent(orderId)}/status`, {
      headers: { Accept: 'application/json', Authorization: 'Basic ' + btoa(SERVER_KEY + ':') },
    });
    const s = await r.json().catch(() => ({})) as Record<string, any>;
    if (!r.ok || String(s.order_id) !== orderId) throw new Error(`status ${r.status}`);
    const st = String(s.transaction_status ?? '');
    const metode = namaMetode(s);
    const lunas = st === 'settlement' || (st === 'capture' && s.fraud_status === 'accept');

    if (lunas) {
      const jumlah = Math.round(Number(s.gross_amount));
      const h = await db('rpc/midtrans_lunas', { method: 'POST', body: JSON.stringify({ p_order: orderId, p_metode: metode, p_jumlah: jumlah }) });
      if (h?.ok && !h.sudah) await kirimPurchase(h, orderId).catch((e) => console.error('CAPI error', String(e).slice(0, 200)));
      return teks('ok');
    }

    const peta: Record<string, string> = { pending: 'pending', expire: 'kedaluwarsa', cancel: 'batal', deny: 'ditolak', failure: 'gagal', refund: 'refund', partial_refund: 'refund' };
    const baru = peta[st];
    if (baru) {
      // Status "settlement" yang sudah tercatat tidak boleh tertimpa, kecuali refund.
      const syarat = baru === 'refund' ? '' : '&status=neq.settlement';
      await db(`pembayaran_midtrans?order_id=eq.${encodeURIComponent(orderId)}${syarat}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: baru, metode, diperbarui: new Date().toISOString() }),
      });
      if (baru === 'refund') {
        const row = await db(`pembayaran_midtrans?select=pendaftaran_id&order_id=eq.${encodeURIComponent(orderId)}`);
        if (row?.[0]) {
          await db('notifikasi_admin', {
            method: 'POST',
            body: JSON.stringify({ penerima: 'mahkota.to3@gmail.com', jenis: 'pembayaran_cek', judul: 'Refund Midtrans', isi: `Order ${orderId} (pendaftaran #${row[0].pendaftaran_id}) di-refund lewat Midtrans.`, rujukan: String(row[0].pendaftaran_id) }),
          }).catch((e) => console.error('notif refund gagal', String(e).slice(0, 200)));
        }
      }
    }
    return teks('ok');
  } catch (e) {
    console.error('midtrans-notif error', String(e).slice(0, 300));
    return teks('error', 500); // Midtrans akan mengirim ulang
  }
});
