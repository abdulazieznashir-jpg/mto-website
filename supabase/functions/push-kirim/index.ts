// Mengirim Web Push ke perangkat yang sudah mengizinkan notifikasi.
// Dua cara panggil:
//  1) Admin yang login menekan "Kirim tes": body {tes:true} -> terkirim ke perangkat milik pemanggil saja.
//  2) Trigger database (pg_net) dengan header x-push-rahasia: body {emails:[...], judul, isi, url} -> ke perangkat email tsb.
// Kunci VAPID dan rahasia disimpan di tabel push_kunci (hanya bisa dibaca service role).
import webpush from 'npm:web-push@3.6.7';

const SB_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-push-rahasia', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { ...init, headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } });
  const t = await r.text();
  return { ok: r.ok, data: t ? JSON.parse(t) : null };
}

function samaPersis(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST saja' }, 405);
  const body = await req.json().catch(() => ({}));
  const kunci = (await db('push_kunci?id=eq.1&select=publik,privat,rahasia')).data?.[0];
  if (!kunci) return json({ error: 'Kunci belum diatur' }, 500);

  let emails: string[] = [];
  let judul = String(body.judul ?? '');
  let isi = String(body.isi ?? '');
  let url = String(body.url ?? '/admin');
  const rahasia = req.headers.get('x-push-rahasia');
  if (rahasia) {
    if (!samaPersis(rahasia, kunci.rahasia)) return json({ error: 'Tidak berhak' }, 403);
    emails = (Array.isArray(body.emails) ? body.emails : []).map((e: string) => String(e).toLowerCase());
  } else {
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` } });
    if (!u.ok) return json({ error: 'Harus login' }, 401);
    const email = String((await u.json()).email ?? '').toLowerCase();
    if (!email || !body.tes) return json({ error: 'Tidak berhak' }, 403);
    emails = [email];
    judul = 'Tes notifikasi Mahkota';
    isi = 'Berhasil. Notifikasi sudah aktif di perangkat ini.';
    url = typeof body.url === 'string' && /^\/[a-z0-9\/_#.-]*$/i.test(body.url) ? body.url : '/admin';
  }
  if (!emails.length || !judul) return json({ terkirim: 0, gagal: 0, perangkat: 0 });

  webpush.setVapidDetails('mailto:admin@mahkotatahfizh.com', kunci.publik, kunci.privat);
  const daftar = (await db(`push_langganan?select=id,endpoint,p256dh,auth&email=in.(${emails.map((e) => `"${e.replace(/"/g, '')}"`).join(',')})`)).data ?? [];
  const muatan = JSON.stringify({ judul, isi, url });
  let terkirim = 0, gagal = 0;
  await Promise.all(daftar.map(async (d: { id: number; endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, muatan, { TTL: 3600 });
      terkirim++;
      await db(`push_langganan?id=eq.${d.id}`, { method: 'PATCH', body: JSON.stringify({ terakhir_ok_at: new Date().toISOString() }) });
    } catch (e) {
      gagal++;
      const kode = (e as { statusCode?: number }).statusCode;
      if (kode === 404 || kode === 410) await db(`push_langganan?id=eq.${d.id}`, { method: 'DELETE' });
    }
  }));
  return json({ terkirim, gagal, perangkat: daftar.length });
});
