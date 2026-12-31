// Menguji peringkat pengajar di browser: tampilan guru, latihan sampai dinilai, akun murid, dan daftar Pembina.
// Semua permintaan ke Supabase dijawab data tiruan di bawah; tidak menyentuh database.
// Pemakaian: SBJS=<supabase.js umd> NODE_PATH=$(npm root -g) node tests/peringkat.cjs <folder-keluaran>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const AKAR = path.resolve(__dirname, '..'), KELUAR = process.argv[2] || '/tmp/peringkat', SBJS = fs.readFileSync(process.env.SBJS, 'utf8');
fs.mkdirSync(KELUAR, { recursive: true });
const JENIS = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer((q, s) => { const f = path.join(AKAR, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(AKAR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': JENIS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
let gagal = 0; const cek = (n, ok, k) => { if (!ok) gagal++; console.log((ok ? 'OK    ' : 'GAGAL ') + n + (k ? ' | ' + k : '')); };

(async () => {
  await new Promise((r) => server.listen(0, r)); const URL0 = 'http://localhost:' + server.address().port;
  const br = await chromium.launch();
  async function buka(email, jawab, hp) {
    const ctx = await br.newContext({ viewport: hp === false ? { width: 1280, height: 900 } : { width: 390, height: 844 }, acceptDownloads: true, hasTouch: hp !== false }); const log = [], galat = [];
    const exp = Math.floor(Date.now() / 1000) + 36000, user = { id: '00000000-0000-0000-0000-000000000001', email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} };
    const ses = { access_token: b64({ alg: 'HS256' }) + '.' + b64({ email, exp, sub: user.id, role: 'authenticated' }) + '.x', refresh_token: 'r', expires_at: exp, expires_in: 36000, token_type: 'bearer', user };
    await ctx.addInitScript((s) => { localStorage.setItem('sb-bvltmjurkgnzmwtgdaic-auth-token', s); localStorage.setItem('mto_notif_tunda', String(Date.now())); ['guru', 'admin-aftersales', 'admin-staf'].forEach((k) => localStorage.setItem('mto_tur:' + k + ':praktik', '1')); }, JSON.stringify(ses));
    await ctx.route((u) => u.hostname !== 'localhost', (r) => {
      const u = new URL(r.request().url());
      if (/jsdelivr/.test(u.host) && /supabase-js/.test(u.pathname)) return r.fulfill({ contentType: 'application/javascript', body: SBJS });
      if (!/supabase\.co$/.test(u.host)) return r.abort();
      if (u.pathname === '/auth/v1/user') return r.fulfill({ json: user });
      const m = /rpc\/(\w+)/.exec(u.pathname); if (!m) return r.fulfill({ json: [] });
      let a = {}; try { a = r.request().postDataJSON() || {}; } catch (e) { /* tanpa isi */ }
      log.push([m[1], a]); const j = m[1] === 'lapor_bug_daftar' ? { owner: false, laporan: [] } : jawab[m[1]], v = typeof j === 'function' ? j(a) : j;
      return v && v.__galat ? r.fulfill({ status: 400, json: { message: v.__galat } }) : r.fulfill({ json: v === undefined ? [] : v });
    });
    const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => galat.push(e.message + ' @ ' + String(e.stack).split('\n')[1])); p.on('dialog', (d) => d.accept());
    return { ctx, p, log, galat };
  }
  const murid = { email: 'm@x.id', nama: 'SITI AMINAH', wa: '6281200000001', jadwal_pasti: true, sesi: [{ hari: 1, jam: '19:00' }], pertemuan: 8, kelas: { kelas_id: 7, program: 'Ziyadah', kelas: 'gold', periode: 'P78', status: 'aktif', h: 8, i: 0, s: 0, a: 0, g: 0, sesi: 8 } };
  const papan = Array.from({ length: 10 }, (_, i) => ({ posisi: i + 1, nama: (i % 2 ? 'Ustadzah ' : 'Ustadz ') + ['Ahmad Fauzi', 'Nur Halimah', 'Yusuf Mansur Hidayatullah', 'Siti Khoirunnisa Rahmatullah', 'Ilham', 'Dewi', 'Rizki', 'Laila', 'Hasan', 'Zahra'][i], xp: 1240 - i * 97 }))
    .concat([{ posisi: 13, nama: 'Ustadz Karim', xp: 120 }, { posisi: 14, nama: 'Ustadzah Fulanah', xp: 95, saya: true }, { posisi: 15, nama: 'Ustadz Salim', xp: 60 }]);
  const PR = { dari: '2027-01-01', aktif: 18, saya: { nama: 'Ustadzah Fulanah', xp: 95, posisi: 14, kurang: 25 }, papan, rinci: { sesi: { kali: 3, xp: 50 }, daftar_ulang: { kali: 1, xp: 40 }, buka: { kali: 1, xp: 5 } },
    riwayat: [{ tanggal: '2027-01-02', jenis: 'sesi', xp: 20, ket: 'Siti Aminah' }, { tanggal: '2027-01-02', jenis: 'buka', xp: 5, ket: null }, { tanggal: '2027-01-01', jenis: 'daftar_ulang', xp: 40, ket: 'Budi' }] };
  const GURU = { profil_pengajar_saya: { is_pengajar: true, nama: 'Ustadzah Fulanah' }, akses_saya: [{ kunci: 'guru', label: 'Pengajar', url: 'profil.html' }], guru_kelas_saya: { periode: 'P78', guru: { nama: 'Ustadzah Fulanah', email: 'g@x.id' }, aktif: [murid], lama: [] }, guru_peringkat: PR, guru_latihan_lulus: true };
  const lebar = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  /* 1. Tampilan guru */
  const b1 = async () => {
    const { p, galat, log } = await buka('g@x.id', GURU); await p.goto(URL0 + '/profil.html#saya'); await p.waitForSelector('#gkApp .gk-kartu');
    await p.click('.pf-tabbar [data-tab="peringkat"]'); await p.waitForSelector('.pr-aku'); cek('posisi sendiri tampil', /14/.test(await p.innerText('.pr-saya')) && /25 XP lagi/.test(await p.innerText('.pr-saya')));
    cek('10 teratas dan sekitar posisi', await p.locator('.pr-daftar li').count() === 14); await p.screenshot({ path: KELUAR + '/1-papan.png' }); await p.locator('.pr-aku').scrollIntoViewIfNeeded(); await p.screenshot({ path: KELUAR + '/1b.png' });
    await p.click('[data-pr-tab="cara"]'); await p.screenshot({ path: KELUAR + '/2-cara.png' }); await p.click('[data-pr-tab="riwayat"]'); await p.screenshot({ path: KELUAR + '/3-riwayat.png' });
    cek('soal latihan tidak bocor ke data asli', await p.locator('[data-pr-jawab]').count() === 0);
    await p.click('[data-pr-rentang="semua"]'); await p.waitForTimeout(300); cek('rentang semua diminta', log.some((x) => x[0] === 'guru_peringkat' && x[1].p_rentang === 'semua'));
    await p.setViewportSize({ width: 320, height: 640 }); await p.click('[data-pr-tab="papan"]'); await p.waitForTimeout(200); cek('muat di layar 320', await lebar(p)); await p.screenshot({ path: KELUAR + '/4-320.png' });
    await p.reload(); await p.waitForSelector('.pr-aku'); cek('muat ulang tetap di Peringkat', await p.isVisible('.pr-aku')); cek('tanpa galat JS (guru)', !galat.length, galat.join('; '));
  };
  /* 2. Latihan sampai lulus, lalu dikirim ke server setelah keluar */
  const b2 = async () => {
    const { p, galat, log } = await buka('g@x.id', GURU); await p.goto(URL0 + '/profil.html#peringkat'); await p.waitForSelector('[data-pr-latih]'); await p.click('[data-pr-latih]');
    await p.locator('.tur-lanjut').click(); const judul = () => p.locator('dialog.ct-layar h2').first().innerText().catch(() => '');
    for (let i = 0; i < 25 && !(await p.locator('dialog.ct-layar h2', { hasText: /Benar|Belum sama/ }).count()); i++) { const t = p.locator('.ct-target').first(); if (await t.count()) { await p.screenshot({ path: KELUAR + '/5-latihan' + (i % 3) + '.png' }); await t.click({ timeout: 2500 }).catch((e) => console.log(e.message.slice(0, 160))); } await p.waitForTimeout(500); }
    cek('latihan terpandu', /Benar/.test(await judul()), await judul());
    await p.locator('dialog.ct-layar .tur-lanjut').click(); await p.waitForTimeout(400); await p.locator('dialog.ct-layar .tur-lanjut').click(); await p.waitForSelector('.ct-mandiri');
    await p.click('.pf-tabbar [data-tab="peringkat"]'); await p.reload(); await p.waitForSelector('dialog.ct-layar .tur-lanjut'); cek('muat ulang di tengah latihan: soal kembali', true); await p.locator('dialog.ct-layar .tur-lanjut').click(); await p.waitForSelector('.ct-mandiri');
    const jawab = async (n) => { await p.click('.pf-tabbar [data-tab="peringkat"]'); await p.click('[data-pr-tab="riwayat"]'); await p.click('[data-pr-jawab="' + n + '"]'); await p.waitForSelector('dialog.ct-layar'); return judul(); };
    let h = await jawab(10); cek('jawaban salah ditolak', /Belum sama/.test(h), h); await p.click('text=Coba lagi sendiri'); await p.waitForTimeout(400); await p.locator('dialog.ct-layar .tur-lanjut').click(); await p.waitForSelector('.ct-mandiri');
    h = await jawab(15); cek('jawaban benar lulus', /Misi selesai/.test(h), h); cek('latihan tidak mengirim apa pun', !log.some((x) => /guru_xp_jawab|latihan_lulus/.test(x[0])));
    await p.click('text=/kembali ke data asli/'); await p.waitForTimeout(2500); const k = log.filter((x) => x[0] === 'guru_latihan_lulus'); cek('lulus dikirim setelah keluar', k.length === 1 && k[0][1].p_misi.join() === 'peringkat', JSON.stringify(k));
    await p.reload(); await p.waitForTimeout(1800); cek('tidak dikirim dua kali', log.filter((x) => x[0] === 'guru_latihan_lulus').length === 1); cek('tanpa galat JS (latihan)', !galat.length, galat.join('; '));
  };
  /* 3. Murid tidak melihat peringkat; server gagal tidak membuat layar kosong */
  const b3 = async () => {
    const a = await buka('m@x.id', { profil_pengajar_saya: { is_pengajar: false }, akses_saya: [] }); await a.p.goto(URL0 + '/profil.html#peringkat'); await a.p.waitForTimeout(2000);
    cek('tab tidak ada untuk murid', !(await a.p.isVisible('[data-tab="peringkat"]')) && await a.p.isVisible('[data-pane="pencapaian"]')); cek('tanpa galat JS (murid)', !a.galat.length, a.galat.join('; '));
    const b = await buka('g@x.id', { ...GURU, guru_peringkat: { __galat: 'x' } }); await b.p.goto(URL0 + '/profil.html#peringkat'); await b.p.waitForSelector('text=Coba lagi'); cek('pesan saat gagal', true);
  };
  /* 4. Pembina */
  const b4 = async () => {
    const d = [{ nama: 'Ustadz Ahmad', xp: 500, posisi: 1, akun: true, murid: 7, rinci: { sesi: { kali: 25, xp: 450 }, buka: { kali: 10, xp: 50 } } }, { nama: 'Ustadzah Dewi', xp: 0, posisi: null, akun: true, murid: 3, rinci: {} }, { nama: 'Ustadz Baru', xp: 0, posisi: null, akun: false, murid: 1, rinci: {} }];
    const { p, galat } = await buka('abdulaziez.nashir@gmail.com', { akses_saya: [], owner_peringkat_guru: d, owner_online: { hari: 1, sekarang: new Date().toISOString(), orang: [], grafik: [], sejak: {} } }, false);
    await p.goto(URL0 + '/admin.html#online'); await p.waitForSelector('#prOwner .pr-daftar'); const t = await p.innerText('#prOwner'); cek('Pembina melihat yang belum aktif', /Ustadzah Dewi/.test(t) && /Belum punya akun/.test(t)); await p.locator('#prOwner').scrollIntoViewIfNeeded(); await p.screenshot({ path: KELUAR + '/6-owner.png' }); cek('tanpa galat JS (Pembina)', !galat.length, galat.join('; '));
  };
  await Promise.all([b1, b2, b3, b4].map((f, i) => f().catch((e) => cek('bagian ' + (i + 1) + ' terhenti', false, e.message.split('\n').slice(0, 4).join(' ')))));
  await br.close(); server.close(); console.log(gagal ? gagal + ' GAGAL' : 'SEMUA LOLOS'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
