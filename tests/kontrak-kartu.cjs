/* Uji kartu kontrak di panel HRD: tiga keadaan. Pakai: NODE_PATH=$(npm root -g) node tests/kontrak-kartu.cjs <folder> */
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/kk'; fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const dok = (st, extra) => Object.assign({ id: 17, email: 'a@x.id', jenis: 'pilihan', status: st, syarat: { opsi: [{ id: 'a', judul: 'Akad A', mukafaah: 1500000 }], pengantar: 'Pembaruan akad kerja.' }, isian: st === 'ditawarkan' ? {} : { opsi: 'a' }, ttd_path: null, dibuat_at: '2026-12-14T05:01:30Z', diubah_at: '2026-12-16T04:50:16Z', staf_setuju_at: st === 'ditawarkan' ? null : '2026-12-16T04:50:16Z', owner_setuju_at: st === 'berlaku' ? '2026-12-17T01:00:00Z' : null }, extra || {});
const KEADAAN = { belum: [dok('ditawarkan')], diisi: [dok('diisi')], berlaku: [dok('berlaku')], banyak: [dok('ditawarkan', { id: 1, jenis: 'kerja', syarat: {} }), dok('diisi', { id: 2, jenis: 'mukafaah', syarat: { status: 'tetap', gaji: 2000000, mulai: '2026-12-10' } }), dok('berlaku', { id: 3, jenis: 'bonus', syarat: { target_omzet: 17000000 } })] };
function stub(d) { return `window.supabase = { createClient: function () {
  var D = { absen_status_saya: { staf: { email: 'a@x.id', nama: 'Ustadzah Arifah', peran: 'hrd', fleksibel: true }, owner: false, tanggal: '2026-12-17', sekarang: new Date().toISOString(), absen: null, rencana: null }, tugas_saya: { tugas: [] }, hrd_daftar_lamaran: [], ks_saya: { staf: {}, sesi: [], ttd_path: null, dokumen: ${JSON.stringify(d)} }, akses_saya: [] };
  var ok = function (x) { return Promise.resolve({ data: x === undefined ? [] : x, error: null }); };
  return { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { email: 'a@x.id' } } } }); }, onAuthStateChange: function () {}, signOut: function () { return ok({}); } },
    rpc: function (n) { return ok(D[n] !== undefined ? D[n] : []); }, from: function () { return { select: function(){return this;}, then: function(f){ return ok([]).then(f);} }; }, storage: { from: function () { return { createSignedUrl: function () { return ok({ signedUrl: '' }); } }; } },
    channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {} };
} };`; }
(async () => {
  const br = await chromium.launch(); const lap = [];
  for (const [kn, d] of Object.entries(KEADAAN)) for (const [w, h, nm] of [[1280, 900, 'pc'], [390, 844, 'hp']]) {
    const ctx = await br.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
    await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: stub(d) }));
    const page = await ctx.newPage(); page.on('pageerror', (x) => lap.push(kn + '/' + nm + ' galat JS: ' + x.message.slice(0, 150)));
    await page.goto('file://' + ROOT + '/hrd.html', { waitUntil: 'load' }); await page.waitForTimeout(1800);
    const info = await page.evaluate(() => ({ judul: (document.querySelector('.ks-hero-judul') || {}).textContent, tombol: (document.querySelector('.ks-hero-tombol') || {}).textContent, baris: document.querySelectorAll('.ks-daftar-apple li').length, lebar: document.documentElement.scrollWidth }));
    console.log(kn + '/' + nm, JSON.stringify(info)); if (info.lebar > w + 1) lap.push(kn + '/' + nm + ' scroll horizontal');
    await page.screenshot({ path: path.join(KELUAR, kn + '-' + nm + '.png') });
    if (nm === 'hp' && (kn === 'diisi' || kn === 'belum')) { await page.click('.ks-hero-tombol'); await page.waitForTimeout(600); await page.screenshot({ path: path.join(KELUAR, kn + '-hp-buka.png') }); }
    await ctx.close();
  }
  await br.close(); console.log(lap.length ? lap.join('\n') : 'Tanpa masalah dasar');
})();
