/* Uji halaman /tanya dengan server tiruan (tidak ada data yang masuk ke database asli).
 * Pakai: NODE_PATH=$(npm root -g) node tests/tanya.cjs [folder-gambar] */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const akar = path.join(__dirname, '..'), gambar = process.argv[2];
let gagal = 0; const cek = (n, ok, x) => { if (!ok) gagal++; console.log((ok ? 'OK    ' : 'GAGAL ') + n + (ok ? '' : ' -> ' + JSON.stringify(x))); };
(async () => {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/tanya') p = '/tanya.html'; const f = path.join(akar, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.css': 'text/css', '.png': 'image/png' }[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(0);
  const alamat = 'http://localhost:' + srv.address().port, b = await chromium.launch();
  async function buka(u, o = {}) {
    const c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: 2 }), log = []; let wa = '';
    await c.route(/facebook/, r => r.abort());
    await c.route(/supabase\.co/, r => { const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: h }); const n = q.url().split('/').pop(); log.push([n, q.postDataJSON()]); if (o.rusak && (o.rusak !== 1 || log.filter(x => x[0] === n).length === 1) && n === 'daftar_kontak_v2') return r.fulfill({ status: 500, headers: h, body: '{}' }); r.fulfill({ status: n === 'daftar_kontak_v2' ? 200 : 204, headers: h, contentType: 'application/json', body: n === 'daftar_kontak_v2' ? JSON.stringify({ id: 7, wa_admin: '6280000000000', pic_nama: 'Uji', sudah_ada: !!o.ada }) : '' }); });
    await c.route(/wa\.me/, r => { wa = decodeURIComponent(r.request().url()); r.fulfill({ status: 204 }); });
    const p = await c.newPage(), galat = []; p.on('pageerror', e => galat.push(e.message)); await p.goto(alamat + u); await p.waitForTimeout(300);
    return { p, c, log, galat, wa: () => wa, isi: async (n = 'Uji Coba', w = '0812-0000-0000', e = 'uji@contoh.com') => { await p.fill('[name=nama]', n); await p.fill('[name=wa]', w); await p.fill('[name=email]', e); await p.click('button'); await p.waitForTimeout(o.tunggu || 700); }, ada: n => log.filter(x => x[0] === n).map(x => x[1]) };
  }
  let t = await buka('/tanya?fbclid=abc123');
  cek('hanya 3 isian', await t.p.locator('input,select,textarea').count() === 3);
  cek('tidak melebar', await t.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  cek('tombol tampak tanpa menggulir', await t.p.evaluate(() => document.querySelector('button').getBoundingClientRect().bottom < innerHeight));
  if (gambar) await t.p.screenshot({ path: gambar + '/tanya.png', fullPage: true });
  await t.isi('', '', ''); cek('nama kosong ditolak', /nama/.test(await t.p.textContent('#salah')) && !t.ada('daftar_kontak_v2').length);
  await t.isi('Uji', '12', 'a@b.co'); cek('nomor salah ditolak', /nomor/.test(await t.p.textContent('#salah')));
  await t.isi('Uji', '08120000000', 'salah'); cek('email salah ditolak', /email/.test(await t.p.textContent('#salah')) && !t.ada('daftar_kontak_v2').length);
  await t.isi();
  cek('kontak terkirim sekali, nomor jadi 62', t.ada('daftar_kontak_v2').length === 1 && t.ada('daftar_kontak_v2')[0].p_wa === '6281200000000', t.ada('daftar_kontak_v2'));
  cek('dicatat dari iklan, halaman tanya', t.ada('kontak_niat')[0] && t.ada('kontak_niat')[0].p_dari_iklan === true && t.ada('kontak_niat')[0].p_halaman === 'tanya', t.ada('kontak_niat'));
  cek('penanda iklan ikut', /abc123$/.test((t.ada('kontak_penanda')[0] || {}).p_fbc || ''), t.ada('kontak_penanda'));
  cek('Lead dan Contact masing-masing sekali', t.ada('meta-capi').map(x => x.event_name).sort().join() === 'Contact,Lead', t.ada('meta-capi').map(x => x.event_name));
  cek('WhatsApp admin terbuka dengan datanya', /wa\.me\/6280000000000/.test(t.wa()) && /Nama: Uji Coba\nNomor HP: 0812-0000-0000\nEmail: uji@contoh\.com/.test(t.wa()), t.wa());
  cek('nama admin disebut', /dilayani oleh Uji\./.test(await t.p.textContent('#bagianSelesai')));
  cek('tombol cadangan tampil', await t.p.isVisible('#bukaWa') && /wa\.me/.test(await t.p.getAttribute('#bukaWa', 'href')));
  if (gambar) await t.p.screenshot({ path: gambar + '/tanya-selesai.png' });
  cek('tanpa galat', !t.galat.length, t.galat); await t.c.close();
  t = await buka('/tanya?dari=bio&fbclid=x'); await t.isi(); cek('bio tidak dihitung iklan', t.ada('kontak_niat')[0].p_dari_iklan === false && t.ada('catat_lihat').every(x => x.p_dari_iklan === false)); await t.c.close();
  t = await buka('/tanya', { ada: true }); await t.isi(); cek('nomor lama tidak ditimpa, WhatsApp tetap terbuka', !t.ada('kontak_niat').length && !t.ada('kontak_penanda').length && !!t.wa()); await t.c.close();
  t = await buka('/tanya', { rusak: true }); await t.isi(); cek('server gagal: pesan jelas, bisa dicoba lagi', /belum terkirim/.test(await t.p.textContent('#salah')) && await t.p.isEnabled('button') && !t.wa()); await t.c.close();
  for (const [w, h] of [['+62 0812-3456-7890', '6281234567890'], ['0062 812 3456 7890', '6281234567890'], ['81234567890', '6281234567890'], ['+65 9142 8355', '6591428355']]) { t = await buka('/tanya'); await t.isi('Uji', w); cek('nomor ' + w, (t.ada('daftar_kontak_v2')[0] || {}).p_wa === h, t.ada('daftar_kontak_v2')); await t.c.close(); }
  t = await buka('/tanya', { rusak: 1, ada: true }); await t.isi(); await t.p.click('button'); await t.p.waitForTimeout(700); cek('sinyal putus lalu dicoba lagi: asal tetap tercatat', t.ada('kontak_niat').length === 1 && !!t.wa(), t.ada('kontak_niat')); await t.c.close();
  t = await buka('/tanya', { w: 320, h: 568 }); cek('HP kecil tidak melebar', await t.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await t.c.close();
  await b.close(); srv.close(); console.log(gagal ? gagal + ' GAGAL' : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})();
