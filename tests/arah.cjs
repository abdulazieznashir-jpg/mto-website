// Target & Strategi, target tiap admin, dan kritik/saran di browser. RPC-nya dijalankan sungguhan di Postgres LOKAL (bukan jawaban tiruan).
// Jalankan dulu tests/arah.sh, lalu: PGHOST=.. PGPORT=.. PGUSER=postgres NODE_PATH=$(npm root -g) node tests/arah.cjs <folder>
const { chromium } = require('./tanpa-tur.cjs'), http = require('http'), fs = require('fs'), path = require('path'), { execFile, execFileSync } = require('child_process');
if (!/^(\/|localhost$|127\.0\.0\.1$)/.test(process.env.PGHOST || '')) throw new Error('PGHOST harus Postgres lokal.');
const AKAR = path.resolve(__dirname, '..'), KELUAR = process.argv[2] || '/tmp/arah'; fs.mkdirSync(KELUAR, { recursive: true });
const OWNER = (fs.readFileSync(path.join(AKAR, 'admin.html'), 'utf8').match(/var OWNER = '([^']+)'/) || [])[1];
const JENIS = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer((q, s) => { const f = path.join(AKAR, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(AKAR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': JENIS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let gagal = 0; const cek = (n, ok, k) => { if (!ok) gagal++; console.log((ok ? 'OK    ' : 'GAGAL ') + n + (!ok && k !== undefined ? ' | ' + k : '')); };
const ARG = ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-d', 'uji_arah'], sql = (q) => execFileSync('psql', ARG.concat('-c', q), { encoding: 'utf8' }).trim();
const lit = (v) => v === null || v === undefined ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : "'" + (typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/'/g, "''") + "'";
const NYATA = /^(arah_|inovasi_|suara_|iklan_harian_atur|kpi_|target_saya|berhenti_daftar)/;
function rpc(email, f, a) {
  const q = ['begin', 'set local role authenticated', "select set_config('request.jwt.claims', " + lit(JSON.stringify({ email })) + ', true)', "select 'HASIL' || coalesce(to_json(" + f + '(' + Object.keys(a || {}).map((k) => k + ' => ' + lit(a[k])).join(', ') + "))::text, 'null')", 'commit'].join('; ') + ';';
  return new Promise((ok) => execFile('psql', ARG.concat('-c', q), { encoding: 'utf8', maxBuffer: 1e7 }, (e, o, err) => ok(e ? { data: null, error: { message: (/ERROR:\s+(.*)/.exec(err) || [0, err])[1] } } : { data: JSON.parse(o.slice(o.indexOf('HASIL') + 5).trim() || 'null'), error: null })));
}
/* Nama akun contoh di database lokal; alamat Pembina di database lokal adalah pembina@x.id. */
const STUB = (email) => `window.supabase = { createClient: function () { var ok = function (d) { return Promise.resolve({ data: d === undefined ? [] : d, error: null }); }, q = {}; ['select','eq','order','limit','gte','lte','in','is','neq','or','not','ilike','insert','update','upsert'].forEach(function (k) { q[k] = function () { return q; }; }); q.single = q.maybeSingle = function () { return ok(null); }; q.then = function (a, b) { return ok([]).then(a, b); };
  var u = { email: '${email}' }; return { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: u, access_token: 'x' } } }); }, getUser: function () { return Promise.resolve({ data: { user: u }, error: null }); }, onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; } }, from: function () { return q; },
  rpc: function (n, a) { var p = window.__rpc(n, a || {}); p.select = p.order = function () { return p; }; return p; }, storage: { from: function () { return { createSignedUrl: function () { return ok({ signedUrl: '' }); } }; } }, channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {} }; } };`;
(async () => {
  sql("delete from suara where jenis = 'berhenti'; insert into owner_target(bulan, omset) select d, 11000000 from generate_series(date '2027-01-01', date '2027-12-01', interval '1 month') d on conflict do nothing; update target_asumsi set closing_aman = 500000, closing_tahan = 600000");
  await new Promise((r) => server.listen(0, r)); const U = 'http://localhost:' + server.address().port, br = await chromium.launch();
  async function buka(email, hal, w, h, akun) {
    const ctx = await br.newContext({ viewport: { width: w, height: h } }), log = [], galat = [];
    const db = akun || email;
    await ctx.addInitScript((e) => localStorage.setItem('sb-bvltmjurkgnzmwtgdaic-auth-token', JSON.stringify({ access_token: 'x.' + btoa(JSON.stringify({ email: e, exp: 9999999999 })) + '.x', refresh_token: 'r', expires_at: 9999999999, user: { email: e } })), email);
    await ctx.exposeFunction('__rpc', async (n, a) => { log.push([n, a]); if (NYATA.test(n)) return rpc(db, n, a); const s = { akses_saya: akun === 'pembina@x.id' ? [{ kunci: 'owner' }] : [], staf_saya: { nama: 'Uji', peran: 'aftersales' }, lapor_bug_daftar: { owner: false, laporan: [], tugas: [] } }; return { data: s[n] === undefined ? [] : s[n], error: null }; });
    await ctx.route((u) => u.hostname !== 'localhost', async (r) => {
      const u = r.request().url(); if (/jsdelivr.*supabase/.test(u)) return r.fulfill({ contentType: 'application/javascript', body: STUB(email) });
      const m = /rest\/v1\/rpc\/(\w+)/.exec(u); if (!m) return r.abort(); const a = r.request().postDataJSON() || {}; log.push([m[1], a]);
      const v = NYATA.test(m[1]) ? await rpc(db, m[1], a) : { data: m[1] === 'lapor_bug_daftar' ? { owner: false, laporan: [], tugas: [] } : [], error: null }; return r.fulfill(v.error ? { status: 400, json: v.error } : { json: v.data });
    });
    const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => galat.push(e.message + ' @ ' + String(e.stack).split('\n')[1])); p.on('dialog', (d) => d.accept());
    await p.goto(U + hal); await p.addStyleTag({ content: 'dialog.tur,.tur{display:none!important}' });
    return { ctx, p, log, galat };
  }
  const ukur = (p, akar) => p.evaluate((s) => { const a = [...document.querySelectorAll(s + ' *')].filter((e) => e.getClientRects().length); return { lebar: document.documentElement.scrollWidth - innerWidth, kecil: a.filter((e) => e.matches('button,a,select,summary,input:not([type=checkbox])') && e.getBoundingClientRect().height < 40).map((e) => (e.textContent || e.tagName).slice(0, 20) + ':' + Math.round(e.getBoundingClientRect().height)), teks: a.filter((e) => !e.children.length && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.textContent.slice(0, 20)) }; }, akar);
  const rapi = async (n, p, akar) => { const u = await ukur(p, akar); cek(n + ': tidak melebar', u.lebar <= 0, u.lebar); cek(n + ': tombol cukup besar', !u.kecil.length, u.kecil.slice(0, 6).join(', ')); cek(n + ': teks terbaca', !u.teks.length, u.teks.slice(0, 6).join(', ')); };
  const tab = async (p, t) => { await p.click('.ar-tab button:has-text("' + t + '")'); await p.waitForFunction(() => { const i = document.querySelector('#arPanel'); return i.getAttribute('data-tab') && !i.hasAttribute('aria-busy'); }); };

  for (const [w, h, nm] of [[390, 844, 'hp'], [820, 1180, 'tablet'], [1366, 768, 'laptop']]) {
    const x = await buka(OWNER, '/admin.html#arah', w, h, 'pembina@x.id'), p = x.p;
    await p.waitForSelector('#arPanel[data-tab=target] .ar-kpi');
    for (const [t, k] of [['Target', 'target'], ['Tim', 'tim'], ['Iklan', 'iklan'], ['Kritik & saran', 'suara'], ['Inovasi', 'inovasi']]) { await tab(p, t); await rapi(nm + ' ' + k, p, '#arIsi'); await p.screenshot({ path: KELUAR + '/' + nm + '-' + k + '.png', fullPage: true }); }
    cek(nm + ': tanpa galat JS', !x.galat.length, x.galat.join(' ; '));
    if (nm === 'hp') {
      await tab(p, 'Target'); await p.click('.ar-tabel td button >> nth=1'); await p.fill('.ar-form input', '12500000'); cek('angka diberi titik', await p.inputValue('.ar-form input') === '12.500.000');
      await tab(p, 'Target'); await p.click('summary:has-text("Cara target dipecah")'); await p.fill('.ar-form input >> nth=0', '50'); await p.click('button:has-text("Simpan rumus")'); await p.waitForSelector('.ar-toast'); cek('rumus tersimpan', sql('select porsi_baru from target_asumsi') === '50', sql('select porsi_baru from target_asumsi'));
      await tab(p, 'Iklan'); await p.click('.ar-tabel >> nth=1 >> tbody tr:last-child td:nth-child(2) button'); await p.fill('.ar-form input', '250000'); await p.click('button:has-text("Simpan biaya")'); await p.waitForSelector('.ar-toast:has-text("Tersimpan")'); cek('biaya harian tersimpan', sql("select biaya from iklan_harian where biaya is not null order by tanggal desc limit 1") === '250000', sql('select * from iklan_harian'));
      await tab(p, 'Inovasi'); await p.click('button:has-text("Inovasi baru")'); await p.fill('#arFormInovasi input >> nth=0', 'Uji dari browser'); await p.click('button:has-text("Masukkan antrean")'); await p.waitForSelector('.ar-item:has-text("Uji dari browser")');
      await p.click('.ar-item:has-text("Uji dari browser") summary'); await p.click('.ar-item:has-text("Uji dari browser") button:has-text("Mulai kerjakan")'); await p.waitForSelector('.ar-toast.salah'); cek('inovasi tanpa langkah ditolak', /langkah|dua|aktif/i.test(await p.textContent('.ar-toast.salah')), await p.textContent('.ar-toast.salah'));
      await p.click('.ar-item:has-text("Uji dari browser") button:has-text("+ Langkah")'); await p.fill('.ar-item:has-text("Uji dari browser") form input >> nth=0', 'Langkah satu'); await p.click('button:has-text("Tambah langkah")'); await p.waitForFunction(() => /Langkah satu/.test((document.querySelector('.ar-langkah li:last-child') || {}).textContent || '') || /Langkah satu/.test(document.querySelector('#arPanel').textContent)); cek('langkah tersimpan', sql("select count(*) from inovasi_langkah where isi='Langkah satu'") === '1');
    }
    await p.evaluate(() => { location.hash = '#dashboard'; }); await p.waitForSelector('#arBeranda .ar-fokus'); await rapi(nm + ' beranda', p, '#arBeranda'); await p.screenshot({ path: KELUAR + '/' + nm + '-beranda.png' });
    cek(nm + ': menu Target tampil', await p.evaluate(() => [...document.querySelectorAll('a[href="#arah"]')].some((a) => a.style.display !== 'none')));
    await x.ctx.close();
  }

  /* After Sales */
  { const x = await buka('muhidris632@gmail.com', '/admin.html#tugas', 390, 844, 'as@x.id'), p = x.p; await p.waitForSelector('#tsTarget .ar-kpi'); await rapi('After Sales', p, '#tsTarget');
    cek('After Sales: menu Target tidak tampil', await p.evaluate(() => [...document.querySelectorAll('a[href="#arah"]')].every((a) => a.style.display === 'none')));
    await p.evaluate(() => { location.hash = '#arah'; }); await p.waitForTimeout(800); cek('After Sales: halaman Target tertutup', await p.evaluate(() => { const v = document.querySelector('[data-view=arah]'); return v.hidden && !v.querySelector('.ar-kpi'); })); await p.evaluate(() => { location.hash = '#tugas'; }); await p.waitForSelector('#tsTarget details summary');
    await p.screenshot({ path: KELUAR + '/hp-aftersales.png', fullPage: true });
    await p.click('#tsTarget details summary'); const nama = await p.textContent('#tsTarget .ar-item b'); await p.click('#tsTarget .ar-item button:has-text("Catat alasan")'); await p.waitForSelector('dialog.lb #lbAlasan'); cek('nama terisi sendiri', await p.inputValue('#lbOrang') === nama); await p.screenshot({ path: KELUAR + '/hp-alasan.png' }); await rapi('formulir alasan', p, 'dialog.lb');
    await p.click('dialog.lb .lb-utama:has-text("Kirim")'); cek('alasan wajib dipilih', /Pilih alasannya/.test(await p.textContent('dialog.lb .lb-salah'))); await p.selectOption('#lbAlasan', 'Biaya'); await p.click('dialog.lb .lb-utama:has-text("Kirim")'); await p.waitForSelector('dialog.lb:has-text("sudah tercatat")'); cek('alasan tersimpan', sql("select count(*) from suara where jenis='berhenti' and kategori='Biaya' and tentang=" + lit(nama)) === '1');
    await p.click('dialog.lb .lb-utama'); await p.click('#mtoLapor'); await p.waitForSelector('dialog.lb [data-jenis=suara]'); await p.screenshot({ path: KELUAR + '/hp-lapor.png' }); await p.click('dialog.lb [data-jenis=suara]'); await p.click('[data-suara=saran]'); await p.fill('#lbSuaraIsi', 'Tambah rekaman kelas'); await p.screenshot({ path: KELUAR + '/hp-saran.png' }); await rapi('formulir saran', p, 'dialog.lb'); await p.click('dialog.lb .lb-utama:has-text("Kirim")'); await p.waitForSelector('dialog.lb:has-text("Terima kasih")'); cek('saran tersimpan', sql("select count(*) from suara where jenis='saran' and isi='Tambah rekaman kelas'") === '1');
    cek('After Sales: tanpa galat JS', !x.galat.length, x.galat.join(' ; ')); await x.ctx.close(); }
  /* Pembina menanggapi */
  { const x = await buka(OWNER, '/admin.html#arah', 390, 844, 'pembina@x.id'), p = x.p; await p.waitForSelector('#arPanel .ar-kpi'); await tab(p, 'Kritik'); await p.click('.ar-item:has-text("Tambah rekaman") button:has-text("Tanggapi")'); await p.fill('.ar-form textarea', 'Kami coba bulan depan'); await p.click('.ar-form button:has-text("Simpan")'); await p.waitForSelector('.ar-item:has-text("Kami coba bulan depan")'); cek('tanggapan tersimpan', sql("select status from suara where isi='Tambah rekaman kelas'") === 'ditindak');
    await p.click('.ar-item:has-text("Tambah rekaman") button:has-text("Jadikan inovasi")'); await p.waitForSelector('#arFormInovasi form'); await p.click('button:has-text("Masukkan antrean")'); await p.waitForSelector('.ar-toast'); cek('saran menjadi inovasi', sql("select count(*) from suara s join inovasi i on i.id = s.inovasi_id where s.isi='Tambah rekaman kelas'") === '1'); cek('Pembina: tanpa galat JS', !x.galat.length, x.galat.join(' ; ')); await x.ctx.close(); }
  await br.close(); server.close(); console.log(gagal ? gagal + ' GAGAL' : 'SEMUA OK'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
