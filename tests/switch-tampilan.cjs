/* Uji tampilan Switch Account yang sama di profil, HRD, Keuangan (Owner dan akun biasa), tiga lebar layar.
   Pakai: NODE_PATH=$(npm root -g) node tests/switch-tampilan.cjs <folder-keluaran> */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/switch-tampilan';
fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const LEBAR = [[390, 844, 'hp'], [820, 1180, 'tablet'], [1280, 900, 'pc']];
const OWNER = 'abdulaziez.nashir@gmail.com';
const PENGAJAR = [{ email: 'a@x.id', nama: 'Abu Sahil', aktif: true }, { email: 'pending+x@mto.local', nama: 'Ustadzah Madrika', aktif: true }];
function stub(email) {
  return `window.supabase = { createClient: function () {
  var D = { admin_daftar_pengajar: ${JSON.stringify(PENGAJAR)}, hrd_izin: true, akses_saya: [{kunci:'guru',label:'Pengajar',url:'profil.html'},{kunci:'hrd',label:'HRD',url:'hrd.html'},{kunci:'finance',label:'Finance',url:'keuangan.html'}], keu_saya: {owner:false} };
  var ok = function (d) { return Promise.resolve({ data: d === undefined ? [] : d, error: null }); };
  var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; }, limit: function () { return q; }, then: function (f) { return ok([]).then(f); } };
  return { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { email: '${email}' } } } }); }, onAuthStateChange: function () {}, signOut: function () { return ok({}); } },
    rpc: function (n) { return ok(D[n] !== undefined ? D[n] : []); }, from: function () { return q; },
    channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {} };
} };`;
}
(async () => {
  const browser = await chromium.launch();
  const lap = [];
  for (const [email, tag] of [[OWNER, 'owner'], ['fauzan@x.id', 'biasa']]) {
    for (const hal of ['profil', 'hrd', 'keuangan']) {
      for (const [w, h, nama] of LEBAR) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
        await ctx.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
        await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: stub(email) }));
        const page = await ctx.newPage();
        page.on('pageerror', (x) => lap.push(tag + '/' + hal + '/' + nama + ' galat JS: ' + x.message.slice(0, 120)));
        await page.addInitScript(() => { try { sessionStorage.setItem('mto_tampilan', 'peserta'); } catch (e) {} });
        await page.goto('file://' + ROOT + '/' + hal + '.html', { waitUntil: 'load' });
        await page.waitForTimeout(1200);
        const ada = await page.$('#admSwitchBtn');
        if (!ada) { lap.push(tag + '/' + hal + '/' + nama + ': tombol Switch Account tidak ada'); await ctx.close(); continue; }
        await page.screenshot({ path: path.join(KELUAR, `${tag}-${hal}-${nama}-1-tombol.png`) });
        await page.click('#admSwitchBtn');
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(KELUAR, `${tag}-${hal}-${nama}-2-menu.png`) });
        const lebarHal = await page.evaluate(() => document.documentElement.scrollWidth);
        if (lebarHal > w + 1) lap.push(`${tag}/${hal}/${nama}: scroll horizontal ${lebarHal} > ${w}`);
        const kotak = await page.evaluate(() => { const r = document.getElementById('admSwitchBtn').getBoundingClientRect(); return [Math.round(r.right), Math.round(r.top)]; });
        console.log(`${tag}/${hal}/${nama}: tombol kanan=${kotak[0]} atas=${kotak[1]}`);
        await ctx.close();
      }
    }
  }
  await browser.close();
  console.log(lap.length ? lap.join('\n') : 'Tanpa masalah dasar. Foto di ' + KELUAR);
})();
