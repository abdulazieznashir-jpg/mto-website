/* Uji klik menu Switch Account di admin.html (Owner), HP dan PC. Pakai: NODE_PATH=$(npm root -g) node tests/switch-admin-klik.cjs */
/* Uji tampilan Beranda Owner (gaya Apple). Pakai: NODE_PATH=$(npm root -g) node tests/owner-beranda.cjs <folder> */
const { chromium } = require('./tanpa-tur.cjs'); const path = require('path'); const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/hq'; fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const OWNER = (fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8').match(/var OWNER = '([^']+)'/) || [])[1];
const BER = {"hari_ini":"2026-12-17","siklus":{"mulai":"2026-12-10","akhir":"2027-01-09","hari_ke":8,"hari_total":31,"mulai_lalu":"2026-11-10","akhir_lalu":"2026-12-09"},"uang":{"ini":{"omset":8754999,"closing":13,"omset_baru":8754999,"closing_baru":13,"omset_du":0,"closing_du":0},"lalu_sd":{"omset":8221000,"closing":20,"omset_baru":8221000,"omset_du":0},"lalu":{"omset":37279000,"closing":83,"omset_baru":36930000,"omset_du":349000},"target":null,"target_bonus_baru":17000000,"closing_terakhir":"2026-12-17"},"corong":{"lead":86,"lead_lalu_sd":109,"closing_baru":13,"lead_hari_ini":0,"fu_terlambat":186},"kanal":[{"kanal":"iklan","lead":0,"closing":0,"omset":0},{"kanal":"website","lead":83,"closing":10,"omset":7857999},{"kanal":"chat","lead":2,"closing":1,"omset":349000}],"iklan":{"kunjungan_lp":1468,"chat_dari_web":64,"daftar_web":9,"biaya":null},"deal_maker":[{"nama":"Rahadi","email":"r@x","lead":18,"closing":5,"omset_baru":3381999,"omset_du":0,"fu_terlambat":123,"transkrip_at":"2026-11-26T13:30:06+00:00"},{"nama":"Zikri","email":"z@x","lead":17,"closing":0,"omset_baru":0,"omset_du":0,"fu_terlambat":54,"transkrip_at":null},{"nama":"Nuru","email":"n@x","lead":26,"closing":4,"omset_baru":1073000,"omset_du":0,"fu_terlambat":7,"transkrip_at":"2026-11-26T13:30:06+00:00"},{"nama":"Nafa","email":"f@x","lead":25,"closing":3,"omset_baru":3951000,"omset_du":0,"fu_terlambat":2,"transkrip_at":"2026-11-26T13:30:06+00:00"}],"peserta":{"aktif":250,"jeda":0,"keluar_siklus":0,"berakhir_7_hari":0,"berakhir_14_hari":10,"tanpa_guru":23,"daftar_ulang_siklus":0,"pengajar_aktif":49},"absensi":{"pengajar_aktif":49,"pertemuan_7_hari":46,"pengajar_isi_7_hari":6,"terakhir":"2026-12-17T05:00:00+00:00"},"respon_admin":null,"menunggu":[{"urut":2,"kunci":"grup","label":"Peserta lunas lebih dari 3 hari belum masuk grup","tautan":"#murid","tingkat":"tinggi","n":5},{"urut":3,"kunci":"fu","label":"Lead terlambat di-follow up","tautan":null,"tingkat":"tinggi","n":186},{"urut":8,"kunci":"komplain","label":"Komplain atau kasus terbuka","tautan":"#masalah","tingkat":"sedang","n":1},{"urut":10,"kunci":"isu","label":"Masalah sistem yang perlu diperbaiki","tautan":"#masalah","tingkat":"rendah","n":2}]};
const TREN = {"ini":[3557000,3906000,8206000,8206000,8206000,8405999,8405999,8754999],"lalu":[1944000,5977000,5977000,7024000,7024000,7523000,7872000,8221000,8769000,8769000,8769000,9895000,9895000,10095000,10294000,11191000,11788000,14700000,14700000,15548000,36056000,36056000,36056000,36056000,36405000,36405000,36405000,36405000,36405000,37279000]};
const LALU = [1944000,5977000,5977000,7024000,7024000,7523000,7872000,8221000,8769000,8769000,8769000,9895000,9895000,10095000,10294000,11191000,11788000,14700000,14700000,15548000,36056000,36056000,36056000,36056000,36405000,36405000,36405000,36405000,36405000,37279000];
const DMP = (k) => [{nama:'Rahadi',email:'r@x',lead:18*k,closing:5*k,omset_baru:3381999*k,omset_du:0},{nama:'Zikri',email:'z@x',lead:17*k,closing:0,omset_baru:0,omset_du:0},{nama:'Nuru',email:'n@x',lead:26*k,closing:4*k,omset_baru:1073000*k,omset_du:0},{nama:'Nafa',email:'f@x',lead:25*k,closing:3*k,omset_baru:3951000*k,omset_du:0}];
const KAN = [{kanal:'iklan',lead:0,closing:0,omset:0},{kanal:'website',lead:83,closing:10,omset:7857999},{kanal:'chat',lead:2,closing:1,omset:349000}];
function PER(a) {
  const lalu = a.p_mulai === '2026-11-10';
  const ini = lalu ? { omset: 37279000, closing: 83, omset_baru: 36930000, closing_baru: 82, omset_du: 349000, closing_du: 1 } : { omset: 8754999, closing: 13, omset_baru: 8754999, closing_baru: 13, omset_du: 0, closing_du: 0 };
  const n = Math.round((new Date(a.p_akhir) - new Date(a.p_mulai)) / 86400000) + 1;
  const tren = lalu ? LALU : TREN.ini;
  return { rentang: { mulai: a.p_mulai, akhir: a.p_akhir, hari: lalu ? 30 : 8, hari_total: n, berjalan: !lalu && a.p_akhir > '2026-12-17' }, uang: { ini, banding: lalu ? { omset: 20316100, closing: 55, omset_baru: 18578100, closing_baru: 50, omset_du: 1738000, closing_du: 5 } : { omset: 8221000, closing: 20, omset_baru: 8221000, closing_baru: 20, omset_du: 0, closing_du: 0 } },
    corong: { lead: lalu ? 231 : 86, lead_banding: lalu ? 357 : 109, closing_baru: ini.closing_baru }, tren: { ini: tren, banding: LALU.slice(0, tren.length) }, kanal: KAN, iklan: { kunjungan_lp: 587, chat_dari_web: 16, daftar_web: 11 },
    du_ragu: lalu ? { ini: { perkiraan_n: 13, perkiraan_nominal: 3374000, cek_n: 5, cek_nominal: 899000 }, rinci: [{ kepastian: 'perkiraan', alasan: 'Nominal di foto bukti tidak terbaca; diperkirakan dari harga paket yang sama', n: 12, nominal: 3374000 }, { kepastian: 'perkiraan', alasan: 'Nominal di foto bukti tidak terbaca dan paket tidak jelas; tidak bisa diperkirakan', n: 1, nominal: 0 }, { kepastian: 'perlu_cek', alasan: 'Status baru/ulang tidak tertulis di chat admin', n: 4, nominal: 549000 }, { kepastian: 'perlu_cek', alasan: 'Nama peserta tidak tertulis di chat admin', n: 1, nominal: 350000 }] } : { ini: { perkiraan_n: 0, perkiraan_nominal: 0, cek_n: 0, cek_nominal: 0 }, rinci: [] },
    deal_maker: DMP(lalu ? 3 : 1), target: lalu ? null : { omset: 25000000, closing: null }, biaya: { guru_sistem: lalu ? 12145000 : 0, guru_sistem_n: lalu ? 20 : 0, manual: (typeof window !== 'undefined' && window.__man) || {} } };
}
const STUB = (OWNER) => `var LALU = ${JSON.stringify(LALU)}, TREN = ${JSON.stringify(TREN)}, KAN = ${JSON.stringify(KAN)}; var DMP = ${DMP.toString()}; var PER = ${PER.toString()}; window.__PER = function (a) { return PER(a); };
window.supabase = { createClient: function () {
  var D = { owner_beranda: ${JSON.stringify(BER)}, owner_beranda_tren: ${JSON.stringify(TREN)} };
  var ok = function (d) { return Promise.resolve({ data: d === undefined ? [] : d, error: null }); };
  var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; }, limit: function () { return q; }, gte: function () { return q; }, lte: function () { return q; }, in: function () { return q; }, single: function () { return ok(null); }, maybeSingle: function () { return ok(null); }, then: function (f, r) { return ok([]).then(f, r); } };
  return { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { email: '${OWNER}' } } } }); }, getUser: function () { return Promise.resolve({ data: { user: { email: '${OWNER}' } }, error: null }); }, onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; }, signOut: function () { return ok(null); } },
    rpc: function (n, a) { window.__rpc = window.__rpc || []; window.__rpc.push([n, a]); if (n === 'owner_periode') return ok(window.__PER(a)); if (n === 'owner_biaya_atur') { window.__man = window.__man || {}; if (a.p_jumlah == null) delete window.__man[a.p_kategori]; else window.__man[a.p_kategori] = a.p_jumlah; return ok({}); } return ok(D[n] !== undefined ? D[n] : []); }, from: function () { return q; },
    storage: { from: function () { return { upload: function () { return ok({}); }, getPublicUrl: function () { return { data: { publicUrl: '' } }; }, createSignedUrl: function () { return ok({ signedUrl: '' }); } }; } },
    channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {} };
} };`;
(async () => {
  const br = await chromium.launch();
  for (const [w,h,nm] of [[390,844,'hp'],[1280,900,'pc']]) {
    const ctx = await br.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
    await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: STUB(OWNER) }));
    const page = await ctx.newPage();
    page.on('pageerror', (x) => console.log(nm, 'GALAT JS:', x.message.slice(0, 300)));
    page.on('console', (m) => { if (m.type()==='error') console.log(nm,'console.error:', m.text().slice(0,300)); });
    await page.goto('file://' + ROOT + '/admin.html#dashboard', { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    console.log(nm, 'tombol terlihat', await page.isVisible('#admSwitchBtn'));
    await page.click('#admSwitchBtn'); await page.waitForTimeout(500);
    console.log(nm, 'menu terbuka', await page.isVisible('#admSwitchMenu'));
    await page.screenshot({ path: '/tmp/sw/' + nm + '-menu.png' });
    const items = await page.$$eval('#admSwitchMenu .sw-item', els => els.filter(e => e.offsetParent).map(e => (e.getAttribute('data-tampilan')||'')+'|'+(e.getAttribute('data-pic')||'')+'|'+(e.getAttribute('data-tautan')||'')));
    console.log(nm, 'item', JSON.stringify(items));
    for (const sel of ['[data-tampilan=aftersales]','[data-tampilan=dealmaker]','[data-tampilan=owner]']) {
      if (await page.isHidden('#admSwitchMenu')) await page.click('#admSwitchBtn');
      await page.waitForTimeout(200);
      try { await page.click('#admSwitchMenu ' + sel, { timeout: 3000 }); } catch (e) { console.log(nm, sel, 'KLIK GAGAL', e.message.split('\n')[0]); continue; }
      await page.waitForTimeout(800);
      console.log(nm, sel, JSON.stringify(await page.evaluate(() => ({ t: document.body.getAttribute('data-tampilan'), lab: document.getElementById('admSwitchLabel').textContent, hash: location.hash, menu: !document.getElementById('admSwitchMenu').hidden }))));
      await page.screenshot({ path: '/tmp/sw/' + nm + '-' + sel.replace(/[^a-z]/g,'') + '.png' });
    }
    await ctx.close();
  }
  await br.close();
})();
