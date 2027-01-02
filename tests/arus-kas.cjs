// Halaman Arus Kas di browser. kas_halaman, utang, dan catat transaksi dijalankan sungguhan di Postgres LOKAL; kas_ringkas ditiru.
// Jalankan dulu tests/arus-kas.sh, lalu: PGHOST=.. PGPORT=.. PGUSER=postgres NODE_PATH=$(npm root -g) node tests/arus-kas.cjs <folder>
const { chromium } = require('./tanpa-tur.cjs'), http = require('http'), fs = require('fs'), path = require('path'), { execFile, execFileSync } = require('child_process');
if (!/^(\/|localhost$|127\.0\.0\.1$)/.test(process.env.PGHOST || '')) throw new Error('PGHOST harus Postgres lokal.');
const AKAR = path.resolve(__dirname, '..'), KELUAR = process.argv[2] || '/tmp/arus-kas'; fs.mkdirSync(KELUAR, { recursive: true });
const OWNER = (fs.readFileSync(path.join(AKAR, 'admin.html'), 'utf8').match(/var OWNER = '([^']+)'/) || [])[1];
const JENIS = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer((q, s) => { const f = path.join(AKAR, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(AKAR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': JENIS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let gagal = 0; const cek = (n, ok, k) => { if (!ok) gagal++; console.log((ok ? 'OK    ' : 'GAGAL ') + n + (!ok && k !== undefined ? ' | ' + k : '')); };
const ARG = ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-d', 'uji_kas'], sql = (q) => execFileSync('psql', ARG.concat('-c', q), { encoding: 'utf8' }).trim();
const lit = (v) => v === null || v === undefined ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : "'" + (typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/'/g, "''") + "'";
const NYATA = /^kas_(halaman|utang_|catat_)/;
function rpc(email, f, a) {
  const q = ['begin', 'set local role authenticated', "select set_config('request.jwt.claims', " + lit(JSON.stringify({ email })) + ', true)', "select 'HASIL' || coalesce(to_json(" + f + '(' + Object.keys(a || {}).map((k) => k + ' => ' + lit(a[k])).join(', ') + "))::text, 'null')", 'commit'].join('; ') + ';';
  return new Promise((ok) => execFile('psql', ARG.concat('-c', q), { encoding: 'utf8', maxBuffer: 1e7 }, (e, o, err) => ok(e ? { data: null, error: { message: (/ERROR:\s+(.*)/.exec(err) || [0, err])[1] } } : { data: JSON.parse(o.slice(o.indexOf('HASIL') + 5).trim() || 'null'), error: null })));
}
/* Nama akun contoh di database lokal; alamat Pembina di database lokal adalah pembina@x.id. */
const STUB = (email) => `window.supabase = { createClient: function () { var ok = function (d) { return Promise.resolve({ data: d === undefined ? [] : d, error: null }); }, q = {}; ['select','eq','order','limit','gte','lte','in','is','neq','or','not','ilike','insert','update','upsert'].forEach(function (k) { q[k] = function () { return q; }; }); q.single = q.maybeSingle = function () { return ok(null); }; q.then = function (a, b) { return ok([]).then(a, b); };
  var u = { email: '${email}' }; return { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: u, access_token: 'x' } } }); }, getUser: function () { return Promise.resolve({ data: { user: u }, error: null }); }, onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; } }, from: function () { return q; },
  rpc: function (n, a) { var p = window.__rpc(n, a || {}); p.select = p.order = function () { return p; }; return p; }, storage: { from: function () { return { createSignedUrl: function () { return ok({ signedUrl: '' }); } }; } }, channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {} }; } };`;
/* Saldo contoh: 1,5 jt + 0,5 jt, dikurangi transaksi yang dicatat selama uji. */
let kosong = false, putus = false;
function ringkas() {
  const keluar = (r) => Number(sql('select coalesce(sum(jumlah),0) from kas_catat where dihapus_at is null and rekening_id = ' + r));
  return { mulai: '2026-12-10', akhir: '2027-01-09', hari_ini: '2027-01-03', rekening: [{ id: 1, nama: 'BSI', saldo: 1500000 - keluar(1), tanggal: '2027-01-02' }, { id: 2, nama: 'BRI', saldo: kosong ? null : 500000 - keluar(2), tanggal: kosong ? null : '2026-12-20' }], mutasi: [],
    ambil: { siklus: 700000, lalu: 0, rinci: [{ id: 1, tanggal: '2026-12-20', jumlah: 700000, rekening: 'BSI', catatan: 'Belanja' }] }, kewajiban: { honor: 1, tim: 1, titipan: 5000000 } };
}
(async () => {
  sql("delete from kas_catat; delete from kas_utang; delete from kelas_murid where periode = 'P76'");
  await new Promise((r) => server.listen(0, r)); const U = 'http://localhost:' + server.address().port, br = await chromium.launch();
  async function buka(email, hal, w, h, akun) {
    const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }), log = [], galat = [];
    const db = akun || email;
    await ctx.addInitScript((e) => localStorage.setItem('sb-bvltmjurkgnzmwtgdaic-auth-token', JSON.stringify({ access_token: 'x.' + btoa(JSON.stringify({ email: e, exp: 9999999999 })) + '.x', refresh_token: 'r', expires_at: 9999999999, user: { email: e } })), email);
    await ctx.exposeFunction('__rpc', async (n, a) => { log.push([n, a]); if (putus && n === 'kas_halaman') return { data: null, error: { message: 'putus' } }; if (NYATA.test(n)) return rpc(db, n, a); if (n === 'kas_ringkas') return { data: ringkas(), error: null }; const s = { akses_saya: akun === 'pembina@x.id' ? [{ kunci: 'owner' }] : [], staf_saya: { nama: 'Uji', peran: 'aftersales' }, lapor_bug_daftar: { owner: false, laporan: [], tugas: [] } }; return { data: s[n] === undefined ? [] : s[n], error: null }; });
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
  const isi = (p) => p.evaluate(() => document.getElementById('akIsi').innerText), siap = (p) => p.waitForSelector('#akIsi .ak-besar');
  await Promise.all([[360, 740, 'hp-kecil'], [390, 844, 'hp'], [820, 1180, 'tablet'], [1366, 768, 'laptop']].map(async ([w, h, nm]) => {
    const x = await buka(OWNER, '/admin.html#kas', w, h, 'pembina@x.id'), p = x.p; await siap(p); await p.waitForTimeout(900);
    await rapi(nm, p, '[data-view="kas"]');
    const t = await isi(p);
    /* harus dibayar s.d. 11 Jan: gaji 1jt + bonus 50rb + honor 200rb + rapat 60rb = 1.310.000; uang 2.000.000 */
    cek(nm + ': sisa utama', /Lebih setelah semua dibayar sampai 11 Jan\s+Rp690\.000/.test(t), t.slice(0, 200)); cek(nm + ': harus dibayar', t.includes('Rp1.310.000'));
    cek(nm + ': sudah terpakai', /Sudah terpakai\s+Rp3\.000\.000/.test(t)); cek(nm + ': tanpa galat', !x.galat.length, x.galat.join(' | '));
    await p.screenshot({ path: path.join(KELUAR, nm + '.png'), fullPage: true });
    if (nm === 'hp') {
      const lain = p.locator('.adm-bottomnav button, .adm-bottomnav [role=button]').filter({ hasText: /Lainnya/ }); await lain.first().click(); await p.waitForTimeout(500);
      cek('hp: Arus Kas ada di Lainnya', await p.evaluate(() => [...document.querySelectorAll('a[href="#kas"]')].some((a) => a.getClientRects().length && /Arus Kas/.test(a.textContent)))); await p.screenshot({ path: path.join(KELUAR, 'hp-lainnya.png') });
    }
    await x.ctx.close();
  }));
  { /* utang: catat, tolak isian kosong, cicil, lalu arus kas ikut berubah */
    const x = await buka(OWNER, '/admin.html#kas', 390, 844, 'pembina@x.id'), p = x.p; await siap(p);
    await p.click('button:has-text("Catat utang")'); await p.click('#akIsi .sk-form button[type=submit]'); cek('utang kosong ditolak', /Isi nama/.test(await p.textContent('#akIsi .sk-pesan')));
    await p.fill('#akIsi .sk-form input >> nth=0', '<b>Tagihan iklan</b>'); await p.fill('#akIsi .sk-form input >> nth=1', '2.000.000'); await p.fill('#akIsi .sk-form input >> nth=2', '2027-01-08'); await p.click('#akIsi .sk-form button[type=submit]');
    await p.waitForFunction(() => /Kurang sampai 11 Jan/.test(document.getElementById('akIsi').innerText)); let t = await isi(p);
    cek('utang masuk hitungan, tampil minus', t.includes('−Rp1.310.000'), t.slice(0, 120)); cek('teks utang tidak jadi HTML', t.includes('<b>Tagihan iklan</b>')); await p.screenshot({ path: path.join(KELUAR, 'hp-minus.png'), fullPage: true });
    await p.click('#akIsi button:has-text("Bayar") >> nth=0'); await p.fill('#akIsi .sk-form input >> nth=0', '400000'); await p.click('#akIsi .sk-form button[type=submit]');
    await p.waitForFunction(() => /Sisa utang Rp1\.600\.000/.test(document.getElementById('akIsi').innerText)); t = await isi(p);
    cek('cicilan: kekurangan tetap, saldo berkurang', t.includes('−Rp1.310.000') && t.includes('Rp1.600.000') && /Uang di rekening sekarang\s+Rp1\.600\.000/.test(t));
    await p.click('#akIsi summary:has-text("Pembayaran")'); await p.click('#akIsi button:has-text("Batalkan")'); await p.waitForFunction(() => /Sisa utang Rp2\.000\.000/.test(document.getElementById('akIsi').innerText) && !document.querySelector('#akIsi[aria-busy]')); cek('pembayaran utang bisa dibatalkan', true);
    await p.click('#akIsi button:has-text("Bayar") >> nth=0'); await p.fill('#akIsi .sk-form input >> nth=0', '50000'); await p.evaluate(() => { const b = document.querySelector('#akIsi .sk-form button[type=submit]'); b.click(); b.click(); }); await p.waitForTimeout(900);
    cek('tekan dua kali tercatat sekali', sql('select count(*) from kas_catat where jumlah = 50000') === '1');
    await p.click('#akIsi .ak-beda button:has-text("Catat")'); cek('selisih: tanggal sebelum pencocokan', (await p.inputValue('#obSaldo .sk-form input[type=date]')) === '2027-01-01' && (await p.inputValue('#obSaldo .sk-form input[inputmode=numeric]')) === '800000'); await p.screenshot({ path: path.join(KELUAR, 'hp-catat.png') }); await p.click('#obSaldo .sk-form button:has-text("Batal")');
    putus = true; await p.click('#akIsi button:has-text("Bayar") >> nth=0'); await p.fill('#akIsi .sk-form input >> nth=0', '70000'); await p.click('#akIsi .sk-form button[type=submit]'); await p.waitForSelector('.ak-awas');
    cek('gagal muat ulang: diberi tahu sudah tersimpan, tombol utang mati', /Sudah tersimpan/.test(await isi(p)) && await p.evaluate(() => [...document.querySelectorAll('#akIsi button')].filter((b) => b.textContent === 'Bayar').every((b) => b.disabled)));
    putus = false; await p.click('.ak-awas button'); await p.waitForFunction(() => !document.querySelector('.ak-awas') && !document.querySelector('#akIsi[aria-busy]')); cek('coba lagi berhasil', /sudah dibayar Rp120\.000/.test(await isi(p)));
    await p.click('button:has-text("Catat transaksi lain")'); await p.selectOption('#obSaldo .sk-form select >> nth=0', 'iklan'); await p.fill('#obSaldo .sk-form input[inputmode=numeric]', '100000'); await p.click('#obSaldo .sk-form button[type=submit]'); await p.waitForTimeout(900);
    cek('iklan dicatat dengan kategorinya', sql("select jenis||kategori from kas_catat where jumlah = 100000") === 'keluariklan'); cek('utang: tanpa galat', !x.galat.length, x.galat.join(' | ')); await x.ctx.close(); }
  { kosong = true; const x = await buka(OWNER, '/admin.html#kas', 390, 844, 'pembina@x.id'); await siap(x.p); cek('rekening kosong diingatkan', /Isi saldo BRI/.test(await isi(x.p))); kosong = false; await x.ctx.close(); }
  { const x = await buka('a@x.id', '/admin.html#kas', 390, 844), p = x.p; await p.waitForTimeout(1500);
    cek('bukan Pembina: halaman dan menu tertutup', await p.evaluate(() => { const v = document.querySelector('[data-view="kas"]'); return (!v || v.hidden || !v.getClientRects().length) && [...document.querySelectorAll('a[href="#kas"]')].every((a) => !a.getClientRects().length); })); cek('bukan Pembina: data kas tidak diminta', !x.log.some((l) => /^kas_/.test(l[0]))); await x.ctx.close(); }
  await br.close(); server.close(); console.log(gagal ? gagal + ' GAGAL' : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
