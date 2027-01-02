/* Uji Tandai Closing + bukti transfer (HP dan PC). Pakai: NODE_PATH=$(npm root -g) node tests/closing-bukti.cjs <folder> */
const { chromium } = require('./tanpa-tur.cjs'); const path = require('path'); const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/closing'; fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const OWNER = (fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8').match(/var OWNER = '([^']+)'/) || [])[1];
const LEAD = (bukti) => ({ id: '9', sumber: 'pendaftaran', nama: 'Contoh', wa: '6281200000101', email: 'c@contoh.invalid', jenis_kelamin: 'P', program: 'Tahsin · Reguler', kelas: 'silver', durasi: 1, peserta: 1, hari_diminta: 'weekday', jam_diminta: '19:00', total: 199000, status: bukti ? 'menunggu_verifikasi' : 'menunggu_bayar', dibuat_at: new Date().toISOString(), tahap_sudah: [], fu_terakhir: 0, badge: 'belum', bukti_at: bukti ? new Date().toISOString() : null, dealmaker_email: OWNER });
const STUB = (bukti) => `window.__log=[];window.supabase={createClient:function(){var ok=function(d){return Promise.resolve({data:d===undefined?[]:d,error:null})};var q={then:function(f,r){return ok([]).then(f,r)}};['select','eq','order','limit','gte','lte','in','single','maybeSingle'].forEach(function(k){q[k]=function(){return q}});
return{auth:{getSession:function(){return ok({session:{user:{email:'${OWNER}'}}})},getUser:function(){return ok({user:{email:'${OWNER}'}})},onAuthStateChange:function(){return{data:{subscription:{unsubscribe:function(){}}}}},signOut:function(){return ok(null)}},
rpc:function(n,a){if(/closing/.test(n)){window.__log.push(['rpc',n,a]);if(window.__gagal){window.__gagal=0;return Promise.resolve({data:null,error:{message:'Sengaja gagal'}})}return ok({berhasil:true,pendaftaran_id:9})}return ok(n==='dm_daftar_lead'?{jumlah:1,hitung:{semua:1,belum:1,belum_closing:1},daftar:[${JSON.stringify(LEAD(bukti))}]}:[])},
functions:{invoke:function(n,o){window.__log.push(['fn',n,o.body]);return ok({ok:true,purchase:'terkirim'})}},from:function(){return q},
storage:{from:function(b){return{upload:function(p,f,o){window.__log.push(['upload',b,p,f.size,o.contentType]);return new Promise(function(j){setTimeout(function(){j({data:{path:p},error:null})},window.__lambat||0)})},createSignedUrl:function(){return ok({signedUrl:''})}}}},channel:function(){var c={on:function(){return c},subscribe:function(){return c}};return c},removeChannel:function(){}}}};`;
const sel = '.dmv-closing:visible'; const cek = (n, v) => console.log(v ? 'OK   ' : 'GAGAL', n);
(async () => {
  const br = await chromium.launch(); const jpg = path.join(KELUAR, 'bukti.png');
  { const p = await br.newPage({ viewport: { width: 400, height: 700 } }); await p.setContent('<h1>Transfer Rp199.000</h1>'); await p.screenshot({ path: jpg }); await p.close(); }
  await Promise.all([[390, 664, 'hp', false], [1280, 720, 'pc', false], [390, 664, 'hp-sudah-ada', true]].map(async ([w, h, nm, bukti]) => {
    const ctx = await br.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.g/, (r) => r.abort()); await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: STUB(bukti) }));
    const p = await ctx.newPage(); p.on('pageerror', (x) => console.log('GAGAL', nm, 'galat JS:', x.message.slice(0, 200)));
    await p.goto('file://' + ROOT + '/admin.html#followup', { waitUntil: 'load' }); await p.waitForTimeout(2500);
    if (!(await p.locator(sel).count())) { await p.evaluate(() => { location.hash = '#followup'; }); await p.waitForTimeout(1200); }
    await p.locator(sel).first().click({ timeout: 5000 }); await p.waitForTimeout(300);
    const kotak = async () => p.evaluate(() => { const d = document.querySelector('.dmv-dialog').getBoundingClientRect(), f = document.querySelector('.dmv-form-footer').getBoundingClientRect(), g = document.querySelector('.dmv-form'); return { d: d.bottom, f: f.bottom, x: g.scrollWidth - g.clientWidth, h: innerHeight }; });
    const k = await kotak(); cek(nm + ' tombol bawah utuh ' + JSON.stringify(k), k.f <= k.d + 1 && k.d <= k.h && k.x <= 1);
    await p.screenshot({ path: path.join(KELUAR, nm + '-awal.png') });
    await p.selectOption('.dmv-dialog [name=bank]', 'BSI');
    if (!bukti) {
      await p.click('.dmv-form-footer .dmv-primary'); await p.waitForTimeout(200);
      cek(nm + ' tanpa bukti ditahan', (await p.evaluate(() => window.__log.length)) === 0 && /Unggah bukti/.test(await p.textContent('.dmv-form-status')));
      await p.setInputFiles('.dmv-bukti input', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
      cek(nm + ' jenis file salah ditolak', /harus foto/.test(await p.textContent('.dmv-bukti p')));
      await p.setInputFiles('.dmv-bukti input', jpg); await p.waitForTimeout(200);
      await p.locator('.dmv-bukti').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(KELUAR, nm + '-terisi.png') });
      await p.evaluate(() => { window.__lambat = 400; }); await p.click('.dmv-form-footer .dmv-primary'); await p.waitForTimeout(100);
      cek(nm + ' ganti file terkunci saat unggah', await p.isDisabled('.dmv-bukti-pilih'));
      await p.click('.dmv-form-footer .dmv-secondary'); await p.waitForTimeout(700);
      cek(nm + ' batal saat unggah = closing tidak tersimpan', !(await p.evaluate(() => window.__log.some((x) => x[0] !== 'upload'))));
      await p.evaluate(() => { window.__log = []; window.__lambat = 0; }); await p.locator(sel).first().click(); await p.selectOption('.dmv-dialog [name=bank]', 'BSI'); await p.setInputFiles('.dmv-bukti input', jpg);
      await p.evaluate(() => { window.__gagal = 1; });
      await p.click('.dmv-form-footer .dmv-primary'); await p.waitForTimeout(300); cek(nm + ' galat server tampil', /Sengaja gagal/.test(await p.textContent('.dmv-form-status')));
    }
    await p.click('.dmv-form-footer .dmv-primary'); await p.waitForTimeout(1200);
    const L = await p.evaluate(() => window.__log), up = L.filter((x) => x[0] === 'upload'), rp = L.filter((x) => x[0] === 'rpc').pop(), fn = L.filter((x) => x[0] === 'fn');
    cek(nm + ' unggah ' + up.length + 'x', up.length === (bukti ? 0 : 1)); cek(nm + ' v5 membawa bukti', rp && rp[1] === 'dm_tandai_closing_v5' && rp[2].p_bukti_path === (bukti ? null : up[0][2]));
    cek(nm + ' sinyal 1x', fn.length === 1 && fn[0][1] === 'meta-purchase' && fn[0][2].id === 9); cek(nm + ' kabar sinyal', /sudah dikirim ke Meta/.test(await p.textContent('#bdToast')));
    await ctx.close();
  }));
  await br.close();
})();
