/* Uji tampilan Halaqoh > Murid (masa belajar, daftar ulang, WA). Pakai: NODE_PATH=$(npm root -g) node tests/halaqoh-murid.cjs <folder> */
const { chromium } = require('./tanpa-tur.cjs'); const path = require('path'); const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/hq'; fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const OWNER = (fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8').match(/var OWNER = '([^']+)'/) || [])[1];
const NAMA = ['ABU IBRAHIM ZAIN', 'MUHAMMAD KHALIL QARDHAWY', 'SITI AISYAH', 'HASTO HARSONO', 'CHRISNA AMELIA', 'DAFFA FAEYZA', 'ADY SETYAWAN', 'UMAR AL QARNI', 'NAUFAL AUDI', 'AFAF', 'YOLLA INDRIA', 'AFLA BIANCA'];
const SISA = [-5, -1, 0, 3, 6, 10, 13, 20, 28, 45, 70, 100];
const DU = [null, null, 'menunggu', null, 'sudah', null, null, null, 'sudah', null, null, null];
const murid = NAMA.map((n, i) => ({ id: i + 1, nama: n, kelas: ['silver', 'gold', 'platinum'][i % 3], durasi: i % 2 ? 3 : 1, awal_n: 77, akhir_n: i % 2 ? 79 : 77, guru: 'Abu Sahil', hari: [6, 7], jam: '19:20', menit: 30, sisa_hari: SISA[i], gelombang: i % 2 ? 'gelombang_2' : 'gelombang_1', wa: i === 3 ? null : '0812345678' + i, du_status: DU[i], du_durasi: 0 }));
/* Kasus daftar ulang lewat bukti transfer: formulir P77 1 bulan, sudah bayar P78 */
murid.push({ id: 99, nama: 'MURID LANJUT', kelas: 'platinum', durasi: 1, awal_n: 77, akhir_n: 77, periode_akhir: 'P77', guru: 'Abu Sahil', hari: null, jam: null, menit: null, sisa_hari: -4, gelombang: 'gelombang_2', wa: '081234567899', du_status: 'sudah', du_tanggal: '2026-12-27', du_durasi: 1 });
const jad = [{ periode: 'P77', kode: 'gelombang_1', mulai: '2026-11-12', berakhir: '2026-12-11' }, { periode: 'P77', kode: 'gelombang_2', mulai: '2026-11-27', berakhir: '2026-12-26' }, { periode: 'P78', kode: 'gelombang_1', mulai: '2026-12-12', berakhir: '2027-01-11' }];
const STUB = (OWNER) => `window.supabase = { createClient: function () {
  var D = { admin_jadwal_gelombang: ${JSON.stringify(jad)}, admin_murid_periode: ${JSON.stringify(murid)} };
  var ok = function (d) { return Promise.resolve({ data: d === undefined ? [] : d, error: null }); };
  var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; }, limit: function () { return q; }, gte: function () { return q; }, lte: function () { return q; }, in: function () { return q; }, single: function () { return ok(null); }, maybeSingle: function () { return ok(null); }, then: function (f, r) { return ok([]).then(f, r); } };
  return { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { email: '${OWNER}' } } } }); }, getUser: function () { return Promise.resolve({ data: { user: { email: '${OWNER}' } }, error: null }); }, onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; }, signOut: function () { return ok(null); } },
    rpc: function (n) { return ok(D[n] !== undefined ? D[n] : []); }, from: function () { return q; },
    storage: { from: function () { return { upload: function () { return ok({}); }, getPublicUrl: function () { return { data: { publicUrl: '' } }; }, createSignedUrl: function () { return ok({ signedUrl: '' }); } }; } },
    channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {} };
} };`;
(async () => {
  const br = await chromium.launch(); const lap = [];
  for (const [w, h, nm] of [[1280, 900, 'pc'], [390, 844, 'hp']]) {
    const ctx = await br.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
    await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: STUB(OWNER) }));
    const page = await ctx.newPage();
    page.on('pageerror', (x) => lap.push(nm + ' galat JS: ' + x.message.slice(0, 160)));
    await page.goto('file://' + ROOT + '/admin.html#pengajar', { waitUntil: 'load' });
    await page.waitForTimeout(2500); await page.screenshot({ path: path.join(KELUAR, nm + '-0.png') }); console.log(await page.evaluate(() => location.hash + ' | ' + document.body.getAttribute('data-tampilan') + ' | ' + ((document.querySelector('.adm-view:not([hidden])')||{dataset:{}}).dataset.view)));
    const dasar = await page.evaluate(() => ({ seg: Array.from(document.querySelectorAll('#hqvDuSeg button')).map(b => b.textContent), baris: document.querySelectorAll('.hqv-murid').length, info: document.getElementById('hqMuridAktifInfo') && document.getElementById('hqMuridAktifInfo').textContent, lebar: document.documentElement.scrollWidth }));
    console.log(nm, JSON.stringify(dasar));
    if (dasar.lebar > w + 1) lap.push(nm + ': scroll horizontal ' + dasar.lebar);
    await page.screenshot({ path: path.join(KELUAR, nm + '-1-perlu.png') });
    // pilih gelombang 1 lalu filter 1-7 hari
    await page.evaluate(() => document.getElementById('hqvDuSeg').scrollIntoView()); await page.screenshot({ path: path.join(KELUAR, nm + '-1b-baris.png') });
    console.log(nm, 'WA1:', await page.evaluate(() => { const a = document.querySelector('.hqv-aksi-wa'); return decodeURIComponent(a.href); }));
    await page.click('#hqGelombangBaris .hq-gel-kartu[data-kode="gelombang_1"]'); await page.waitForTimeout(300);
    const g1 = await page.evaluate(() => ({ baris: document.querySelectorAll('.hqv-murid').length, chips: document.getElementById('hqvAktifChips').innerText }));
    console.log(nm, 'gelombang1', JSON.stringify(g1));
    await page.click('#hqvSisaChips button:nth-child(2)'); await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(KELUAR, nm + '-2-g1-7hari.png') });
    const wa = await page.evaluate(() => { const a = document.querySelector('.hqv-aksi-wa'); return a ? decodeURIComponent(a.href) : null; });
    console.log(nm, 'WA:', wa);
    await page.click('#hqvDuSeg button:nth-child(5)'); await page.waitForTimeout(200);
    await page.selectOption('#hqvUrut', 'sisa_desc');
    await page.screenshot({ path: path.join(KELUAR, nm + '-3-semua.png'), fullPage: true });
    await ctx.close();
  }
  await br.close(); console.log(lap.length ? lap.join('\n') : 'Tanpa masalah dasar');
})();
