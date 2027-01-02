/* Uji Pencarian Harta Karun (Bimbel 100): menyiapkan, bermain sampai harta ketemu, kode salah, kode loncat, muat ulang.
   Pakai: NODE_PATH=$(npm root -g) node tests/harta-karun.cjs <folder-keluaran> */
const { chromium } = require('playwright');
const assert = require('assert');
const path = require('path');
const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/harta-karun';
fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const stub = `window.supabase = { createClient: function () { var ok = function (d) { return Promise.resolve({ data: d, error: null }); };
  return { auth: { getSession: function () { return ok({ session: { user: { email: 'azieznashir1@gmail.com' } } }); }, onAuthStateChange: function () {}, signOut: function () { return ok({}); } }, rpc: function () { return ok([]); } }; } };`;
(async () => {
  const browser = await chromium.launch();
  const galat = [];
  for (const [w, h, nama] of [[360, 740, 'hp'], [1280, 900, 'pc']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: stub }));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => galat.push(nama + ': ' + e.message));
    page.on('dialog', (d) => d.accept());
    await page.clock.install();
    const buka = async () => { await page.goto('file://' + ROOT + '/bimbel100.html'); await page.waitForSelector('#btnHarta:visible'); };
    const foto = async (n) => {
      await page.screenshot({ path: path.join(KELUAR, nama + '-' + n + '.png'), fullPage: true });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'geser mendatar di ' + nama + ' ' + n);
    };
    const teks = (s) => page.textContent(s);
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('mto_harta')));
    const gerbang = async () => { const m = (await teks('.hk-label')).match(/(\d+) × (\d+)/); await page.fill('.hk-input', String(m[1] * m[2])); await page.click('text="Buka"'); };
    const ketik = async (k) => { await page.fill('.hk-input', k); await page.click('text="Buka petunjuk berikutnya"'); };

    await buka(); await foto('1-beranda');
    await page.click('#btnHarta'); await foto('2-awal');
    await page.click('text="Siapkan permainan"');
    await page.fill('.hk-input', '1'); await page.click('text="Buka"');
    assert.match(await teks('.bb-umpan'), /Belum tepat/); assert.equal(await state(), null);
    await gerbang();
    let g = await state();
    assert.equal(new Set(g.kode).size, 6); g.kode.forEach((k) => assert.match(k, /^[A-Z][234578]{2}$/)); assert.equal(new Set(g.t).size, 6);
    /* benda yang tidak ada langsung diganti, kodenya tetap */
    await page.click('details.hk-kartu .hk-cek:has-text("Bantal anak")');
    g = await state(); assert(!g.t.includes('bantal'));
    const kode = g.kode.slice(), lama = g.t[2];
    await page.click('.hk-tempat li:nth-child(3) >> text="Ganti tempat"');
    g = await state(); assert.notEqual(g.t[2], lama); assert.equal(new Set(g.t).size, 6); assert.deepEqual(g.kode, kode);
    const mulai = page.locator('text="Mulai! Serahkan ke anak"');
    assert(await mulai.isDisabled());
    for (const c of await page.locator('.hk-tempat input').all()) await c.check();
    await foto('3-siapkan');
    await mulai.click(); await foto('4-petunjuk');

    /* kunci jawaban tidak boleh terlihat di layar anak */
    for (const k of kode) assert(!(await teks('#bbHartaIsi')).includes(k));
    await ketik(kode[3]); assert.match(await teks('.bb-umpan'), /kertas nomor 4/);
    await ketik('ZZZ'); assert.match(await teks('.bb-umpan'), /Belum cocok/); assert.equal((await state()).ke, 0);
    const bantu = page.locator('#bbHartaIsi .bb-tombol-abu');
    assert(await bantu.isDisabled()); await page.clock.runFor(61000); await bantu.click();
    assert.equal(await page.locator('.hk-bantu').count(), 1); assert(await bantu.isDisabled());
    await page.clock.runFor(61000); await bantu.click(); assert.equal(await page.locator('.hk-bantu').count(), 2); await foto('5-bantuan');

    /* jam HP dimundurkan 1 jam: bantuan tetap terbuka setelah 1 menit */
    await page.evaluate(() => { const g = JSON.parse(localStorage.getItem('mto_harta')); g.b = 1; g.w = Date.now() + 3600000; localStorage.setItem('mto_harta', JSON.stringify(g)); });
    await buka(); await page.click('#btnHarta'); await page.clock.runFor(62000); assert(await bantu.isEnabled());

    await ketik(' ' + kode[0][0].toLowerCase() + ' ' + kode[0].slice(1)); assert.equal((await state()).ke, 1);
    await ketik(kode[0]); assert.match(await teks('.bb-umpan'), /sudah kamu pakai/);
    await buka(); assert.match(await teks('#bbHartaStatus'), /Sedang berjalan/); await page.click('#btnHarta');   /* muat ulang: lanjut */
    assert.match(await teks('#bbHartaJudul'), /nomor 2/);
    await page.click('.hk-ortu'); await page.click('text="Batal"'); await page.click('.hk-ortu'); await gerbang();
    assert((await teks('#bbHartaIsi')).includes(kode[5])); await page.click('text="Kembali ke permainan"');
    for (let i = 1; i < 6; i++) await ketik(kode[i]);
    assert.match(await teks('#bbHartaJudul'), /terakhir/); await foto('6-hadiah');
    await page.click('text="Hartanya ketemu!"'); await foto('7-selesai');
    assert((await teks('#bbHartaIsi')).includes(kode.map((k) => k[0]).join('')));
    await page.click('text="Main lagi dengan kode baru"'); assert.equal(await state(), null);
    /* pelajaran lain tetap bisa dibuka */
    await page.click('#vHarta .bb-balik');
    /* mata pelajaran: semua pelajaran terkelompok, Tajwid belum bisa dibuka, kembali dari pelajaran tetap di kelompoknya */
    assert.equal(await page.locator('#bbPelajaran .bb-mapel').count(), 5);
    assert(await page.isDisabled('#bbPelajaran button:has-text("Tajwid")')); await foto('8-mapel');
    const jumlah = { 'Pengetahuan Alam': 3, Fikih: 1, 'Sirah Nabi': 1, Matematika: 3 };
    for (const [m, n] of Object.entries(jumlah)) {
      await page.click('#bbPelajaran button:has-text("' + m + '")');
      assert.equal(await page.locator('#bbPelajaran > li').count(), n, m); assert.equal(await teks('#bbJudulBeranda'), m);
      await page.click('#bbPelajaran button >> nth=0'); assert(await page.isVisible('#vMateri'));
      await page.click('#vMateri .bb-balik'); assert.equal(await teks('#bbJudulBeranda'), m);
      await page.click('#btnSemua');
    }
    await page.click('#bbPelajaran button:has-text("Fikih")'); await page.click('#bbPelajaran button >> nth=0'); assert(await page.isVisible('#vMateri')); assert(await page.isHidden('#vHarta'));

    /* 200 permainan: ruangan berurutan tidak pernah sama bila semua benda ada */
    await page.evaluate(() => localStorage.clear()); await buka(); await page.click('#btnHarta'); await page.click('text="Siapkan permainan"'); await gerbang();
    const r = {}; fs.readFileSync(ROOT + '/js/bimbel100-harta.js', 'utf8').replace(/id: '(\w+)'.*? r: '(\w+)'/g, (_, a, b) => { r[a] = b; });
    for (let i = 0; i < 200; i++) { await page.evaluate(() => [...document.querySelectorAll('#bbHartaIsi button')].pop().click()); const t = (await state()).t; t.forEach((x, j) => assert(!j || r[x] !== r[t[j - 1]])); }
    /* penyimpanan browser gagal: permainan tetap ada selama halaman tidak ditutup */
    await page.evaluate(() => { localStorage.clear(); Storage.prototype.setItem = () => { throw new Error('penuh'); }; });
    await page.click('#vHarta .bb-balik'); await page.click('#btnHarta'); await page.click('text="Siapkan permainan"'); await gerbang();
    const k1 = await teks('.hk-kertas'); await page.click('#vHarta .bb-balik'); await page.click('#btnHarta'); await page.click('text="Siapkan permainan"'); await gerbang();
    assert.equal(await teks('.hk-kertas'), k1);
    await ctx.close();
  }
  await browser.close();
  assert.deepEqual(galat, []);
  console.log('Lulus. Foto di ' + KELUAR);
})().catch((e) => { console.error(e); process.exit(1); });
