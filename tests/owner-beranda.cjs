/* Uji tampilan Halaqoh > Murid (masa belajar, daftar ulang, WA). Pakai: NODE_PATH=$(npm root -g) node tests/halaqoh-murid.cjs <folder> */
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/hq'; fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const OWNER = (fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8').match(/var OWNER = '([^']+)'/) || [])[1];
const BER = {"hari_ini":"2026-12-17","siklus":{"mulai":"2026-12-10","akhir":"2027-01-09","hari_ke":8,"hari_total":31,"mulai_lalu":"2026-11-10","akhir_lalu":"2026-12-09"},"uang":{"ini":{"omset":8754999,"closing":13,"omset_baru":8754999,"closing_baru":13,"omset_du":0,"closing_du":0},"lalu_sd":{"omset":8221000,"closing":20,"omset_baru":8221000,"omset_du":0},"lalu":{"omset":37279000,"closing":83,"omset_baru":36930000,"omset_du":349000},"target":null,"target_bonus_baru":17000000,"closing_terakhir":"2026-12-17"},"corong":{"lead":86,"lead_lalu_sd":109,"closing_baru":13,"lead_hari_ini":0,"fu_terlambat":186},"kanal":[{"kanal":"iklan","lead":0,"closing":0,"omset":0},{"kanal":"website","lead":83,"closing":10,"omset":7857999},{"kanal":"chat","lead":2,"closing":1,"omset":349000}],"iklan":{"kunjungan_lp":1468,"chat_dari_web":64,"daftar_web":9,"biaya":null},"deal_maker":[{"nama":"Rahadi","lead":18,"closing":5,"omset_baru":3381999,"omset_du":0,"fu_terlambat":123,"transkrip_at":"2026-11-26T13:30:06+00:00"},{"nama":"Zikri","lead":17,"closing":0,"omset_baru":0,"omset_du":0,"fu_terlambat":54,"transkrip_at":null},{"nama":"Nuru","lead":26,"closing":4,"omset_baru":1073000,"omset_du":0,"fu_terlambat":7,"transkrip_at":"2026-11-26T13:30:06+00:00"},{"nama":"Nafa","lead":25,"closing":3,"omset_baru":3951000,"omset_du":0,"fu_terlambat":2,"transkrip_at":"2026-11-26T13:30:06+00:00"}],"peserta":{"aktif":250,"jeda":0,"keluar_siklus":0,"berakhir_7_hari":0,"berakhir_14_hari":10,"tanpa_guru":23,"daftar_ulang_siklus":0,"pengajar_aktif":49},"absensi":{"pengajar_aktif":49,"pertemuan_7_hari":46,"pengajar_isi_7_hari":6,"terakhir":"2026-12-17T05:00:00+00:00"},"respon_admin":null,"menunggu":[{"urut":2,"kunci":"grup","label":"Peserta lunas lebih dari 3 hari belum masuk grup","tautan":"#murid","tingkat":"tinggi","n":5},{"urut":3,"kunci":"fu","label":"Lead terlambat di-follow up","tautan":null,"tingkat":"tinggi","n":186},{"urut":8,"kunci":"komplain","label":"Komplain atau kasus terbuka","tautan":"#masalah","tingkat":"sedang","n":1},{"urut":10,"kunci":"isu","label":"Masalah sistem yang perlu diperbaiki","tautan":"#masalah","tingkat":"rendah","n":2}]};
const STUB = (OWNER) => `window.supabase = { createClient: function () {
  var D = { owner_beranda: ${JSON.stringify(BER)} };
  var ok = function (d) { return Promise.resolve({ data: d === undefined ? [] : d, error: null }); };
  var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; }, limit: function () { return q; }, gte: function () { return q; }, lte: function () { return q; }, in: function () { return q; }, single: function () { return ok(null); }, maybeSingle: function () { return ok(null); }, then: function (f, r) { return ok([]).then(f, r); } };
  return { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { email: '${OWNER}' } } } }); }, getUser: function () { return Promise.resolve({ data: { user: { email: '${OWNER}' } }, error: null }); }, onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; }, signOut: function () { return ok(null); } },
    rpc: function (n) { return ok(D[n] !== undefined ? D[n] : []); }, from: function () { return q; },
    storage: { from: function () { return { upload: function () { return ok({}); }, getPublicUrl: function () { return { data: { publicUrl: '' } }; }, createSignedUrl: function () { return ok({ signedUrl: '' }); } }; } },
    channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {} };
} };`;
(async () => {
  const br = await chromium.launch(); const lap = [];
  for (const [w, h, nm] of [[1280, 900, 'pc'], [820, 1100, 'tab'], [390, 844, 'hp']]) {
    const ctx = await br.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
    await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: STUB(OWNER) }));
    const page = await ctx.newPage();
    page.on('pageerror', (x) => lap.push(nm + ' galat JS: ' + x.message.slice(0, 200)));
    await page.goto('file://' + ROOT + '/admin.html#dashboard', { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const info = await page.evaluate(() => ({ omset: document.getElementById('obOmset').textContent, banding: document.getElementById('obOmsetBanding').textContent, urut: Array.from(document.querySelectorAll('#obBeranda > section')).map(x => (x.querySelector('h2') || {}).textContent), lebar: document.documentElement.scrollWidth, gagal: !document.getElementById('obGagal').hidden, target: document.getElementById('obTarget').innerText }));
    console.log(nm, JSON.stringify(info));
    if (info.lebar > w + 1) lap.push(nm + ': scroll horizontal ' + info.lebar);
    await page.screenshot({ path: path.join(KELUAR, nm + '-atas.png') });
    await page.screenshot({ path: path.join(KELUAR, nm + '-penuh.png'), fullPage: true });
    await ctx.close();
  }
  await br.close(); console.log(lap.length ? lap.join('\n') : 'Tanpa masalah dasar');
})();
