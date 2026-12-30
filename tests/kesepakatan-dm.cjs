/* Uji tampilan Ketentuan Deal Maker (versi 2) dan dokumen lama. NODE_PATH=$(npm root -g) node tests/kesepakatan-dm.cjs <folder> */
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/kdm'; fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const dok = (id, jenis, syarat, status) => ({ id, email: 'a@x.id', jenis, status, syarat, isian: {}, ttd_path: null, dibuat_at: '2026-12-29T05:00:00Z', diubah_at: '2026-12-29T05:00:00Z' });
const D = [dok(1, 'bonus', { nama_lengkap: 'Contoh', tahap: 'tetap', mulai: '2026-12-10', versi: 2 }, 'ditawarkan'), dok(2, 'kontrak', { nama_lengkap: 'Contoh', gaji: 1, mulai: '2026-12-12', selesai: '2027-12-11', versi: 2 }, 'ditawarkan'), dok(3, 'mukafaah', { status: 'trial', gaji: 1, mulai: '2026-12-10', selesai: '2027-03-09', target_omzet: 17000000 }, 'diisi')];
const stub = `window.supabase={createClient:function(){var D={absen_status_saya:{staf:{email:'a@x.id',nama:'Contoh',peran:'hrd',fleksibel:true},owner:false,tanggal:'2026-12-29',sekarang:new Date().toISOString(),absen:null,rencana:null},tugas_saya:{tugas:[]},ks_saya:{staf:{},sesi:[],ttd_path:null,dokumen:${JSON.stringify(D)}},akses_saya:[]};var ok=function(x){return Promise.resolve({data:x===undefined?[]:x,error:null})};return{auth:{getSession:function(){return ok({session:{user:{email:'a@x.id'}}})},onAuthStateChange:function(){},signOut:function(){return ok({})}},rpc:function(n){return ok(D[n])},from:function(){return{select:function(){return this},then:function(f){return ok([]).then(f)}}},storage:{from:function(){return{createSignedUrl:function(){return ok({signedUrl:''})}}}},channel:function(){var c={on:function(){return c},subscribe:function(){return c}};return c},removeChannel:function(){}}}};`;
(async () => {
  const br = await chromium.launch(); const lap = [];
  await Promise.all([[390, 844, 'hp'], [820, 1180, 'tablet'], [1366, 900, 'laptop'], [1920, 1080, 'komputer']].map(async ([w, h, nm]) => {
    const ctx = await br.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.g/, (r) => r.abort()); await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: stub }));
    const p = await ctx.newPage(); p.on('pageerror', (x) => lap.push(nm + ' galat JS: ' + x.message.slice(0, 150)));
    await p.goto('file://' + ROOT + '/hrd.html', { waitUntil: 'load' }); await p.waitForSelector('[data-ks-buka="1"]');
    for (const [id, ada, tidak] of [[1, ['Rp2.500.000 + 15%', '1% dari omzet daftar ulang', 'Rp8.250.000', 'tahap Deal Maker Tetap'], ['undefined']], [2, ['Ketentuan dan Bonus Deal Maker'], ['undefined']], [3, ['tidak menerima bonus'], ['fee per closing']]]) {
      await p.click('li [data-ks-buka="' + id + '"]'); await p.waitForSelector('#ksLembar');
      const t = (await p.textContent('.ks-dok')).replace(/\s+/g, ' ');
      ada.forEach((x) => { if (!t.includes(x)) lap.push(nm + ' dok ' + id + ' tanpa: ' + x); }); tidak.forEach((x) => { if (t.includes(x)) lap.push(nm + ' dok ' + id + ' memuat: ' + x); });
      const lebih = await p.evaluate(() => { const e = document.querySelector('.ks-lembar-isi'); return e.scrollWidth - e.clientWidth; }); if (lebih > 1) lap.push(nm + ' dok ' + id + ' melebar ' + lebih);
      if (id === 1) { const el = await p.$('.ks-dok'); await el.screenshot({ path: path.join(KELUAR, 'dm-' + nm + '.png') }); }
      await p.click('[data-ks-tutup]');
    }
    await ctx.close();
  }));
  await br.close(); console.log(lap.length ? lap.join('\n') : 'Tanpa masalah dasar');
})();
