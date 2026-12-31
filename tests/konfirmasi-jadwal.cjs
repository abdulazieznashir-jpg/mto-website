// Menguji konfirmasi jadwal bulanan di browser: pengingat, mencocokkan, penolakan server, latihan, dan daftar Pembina.
// Semua permintaan ke Supabase dijawab data tiruan di bawah; tidak menyentuh database.
// Pemakaian: SBJS=<supabase.js umd> NODE_PATH=$(npm root -g) node tests/konfirmasi-jadwal.cjs <folder-keluaran>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const AKAR = path.resolve(__dirname, '..'), KELUAR = process.argv[2] || '/tmp/konfirmasi', SBJS = fs.readFileSync(process.env.SBJS, 'utf8');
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
  const hariKe = (h, jam, e, n) => ({ hari: h, jam, menit: 20, peserta_email: e, nama: n, kelas: 'gold' });
  function dunia() { /* server tiruan yang menyimpan perubahan */
    const D = { sesi: [hariKe(1, '19:00', 'm@x.id', 'SITI AMINAH'), hariKe(3, '19:00', 'm@x.id', 'SITI AMINAH')], kosong: [], menunggu: [{ email: 'B@x.id', nama: 'BUDI', kelas: 'silver' }, { email: 'lama@x.id', nama: 'PERIODE HABIS', kelas: 'silver' }], belum: ['b@x.id'], sudah: null };
    return { D, J: { ...GURU, guru_konfirmasi_status: () => ({ bulan: '2027-01-01', sudah: D.sudah, belum_jam: D.belum }), guru_jadwal_mingguan: () => ({ kapasitas_menit: 420, terisi_menit: 20, log: [], sesi: D.sesi, kosong: D.kosong, menunggu: D.menunggu }),
      guru_atur_jadwal: (a) => { D.belum = []; D.menunggu = D.menunggu.slice(1); a.p_sesi.forEach((s) => D.sesi.push({ ...hariKe(s.hari, s.jam, 'b@x.id', 'BUDI'), menit: 10 })); return { ok: true }; },
      guru_set_jam_kosong: (a) => { D.kosong = D.kosong.filter((k) => k.hari !== a.p_hari).concat(a.p_rentang.map((r) => ({ hari: a.p_hari, ...r }))); return { ok: true }; }, guru_konfirmasi_jadwal: () => { D.sudah = '2027-01-01T03:00:00Z'; return { sudah: D.sudah }; } } };
  }
  /* 1. Dari pengingat sampai terkonfirmasi */
  const b1 = async () => {
    const w = dunia(), { p, galat, log } = await buka('g@x.id', w.J); await p.goto(URL0 + '/profil.html#saya'); await p.waitForSelector('.gk-kj');
    const kt = await p.innerText('.gk-kj'); cek('kartu pengingat, alasan, dan XP', /Januari/.test(kt) && /mencarikan murid/.test(kt) && /100 XP/.test(kt) && /1 murid belum punya jam/.test(kt)); cek('titik merah di tab Jadwal', await p.locator('.gk-seg .gk-titik').count() === 1);
    await p.locator('.gk-kj').scrollIntoViewIfNeeded(); await p.screenshot({ path: KELUAR + '/1-kartu.png' });
    await p.click('[data-konfirmasi]'); await p.waitForSelector('.gk-kj-hari'); await p.screenshot({ path: KELUAR + '/2-cocokkan.png' });
    const isi = await p.innerText('.gk-kj-badan'); cek('murid yang periodenya habis tidak diminta', /Budi/.test(isi) && !/Periode Habis/.test(isi)); cek('ajakan notifikasi di dalam layar', await p.isVisible('.gk-kj-badan [data-notif]'));
    cek('murid tanpa jam mengunci centang', await p.isDisabled('[name="kj_murid"]') && await p.isDisabled('[data-kj-kirim]')); cek('tanpa jam kosong = pilihan penuh', /sedang penuh/.test(isi));
    await p.click('[aria-label="Isi jam Budi"]'); await p.waitForSelector('.gk-aw-hari'); await p.click('[data-paket="6,7"]'); const s = p.locator('dialog.gk-panel[open] .gk-aw-jam select'); await s.nth(0).selectOption('09'); await s.nth(1).selectOption('00'); await p.locator('dialog.gk-panel[open] form [type="submit"]').click();
    await p.waitForSelector('[aria-label="Ubah jam Budi"]'); cek('setelah diisi, centang terbuka', await p.isEnabled('[name="kj_murid"]')); await p.check('[name="kj_murid"]'); await p.check('[name="kj_kosong"]');
    await p.click('[aria-label="Ubah jam Budi"]'); await p.waitForSelector('.gk-aw-hari'); await p.locator('dialog.gk-panel[open] .gk-tutup').last().click(); cek('editor ditutup tanpa simpan: centang dan tombol tetap sama', await p.isChecked('[name="kj_murid"]') && await p.isEnabled('[data-kj-kirim]'));
    await p.click('[aria-label="Atur jam kosong Senin"]'); await p.click('[data-cepat="4"]'); await p.locator('dialog.gk-panel[open] form [type="submit"]').click(); await p.waitForSelector('.gk-kj-hari [data-h="1"].ada');
    cek('jam yang dipakai murid dipotong', /19\.20–21\.00/.test(await p.innerText('.gk-kj-hari [data-h="1"]')), await p.innerText('.gk-kj-hari [data-h="1"]')); cek('jam kosong berubah: harus centang ulang', !(await p.isChecked('[name="kj_kosong"]')) && await p.isChecked('[name="kj_murid"]') && await p.isDisabled('[data-kj-kirim]'));
    await p.check('[name="kj_kosong"]'); await p.waitForTimeout(3300); await p.screenshot({ path: KELUAR + '/3-siap.png' }); await p.setViewportSize({ width: 320, height: 640 }); cek('muat di layar 320', await lebar(p) && await p.evaluate(() => { const d = document.querySelector('dialog[open] .gk-panel-isi'); return d.scrollWidth <= d.clientWidth; })); await p.screenshot({ path: KELUAR + '/3b-320.png' }); await p.setViewportSize({ width: 390, height: 844 });
    await p.click('[data-kj-kirim]'); await p.waitForSelector('.gk-kj', { state: 'detached' }); cek('terkirim sekali, tidak penuh', JSON.stringify(log.filter((x) => x[0] === 'guru_konfirmasi_jadwal').map((x) => x[1])) === '[{"p_penuh":false}]'); cek('titik merah hilang', await p.locator('.gk-seg .gk-titik').count() === 0);
    await p.click('.gk-seg [data-tab="jadwal"]'); await p.waitForSelector('.gk-kj-beres'); await p.screenshot({ path: KELUAR + '/4-beres.png' });
    await p.click('text=Atur jam kosong'); await p.locator('dialog.gk-panel[open] form [type="submit"]').click(); await p.waitForTimeout(400); cek('atur jam kosong biasa tetap jalan', await p.locator('dialog[open]').count() === 0);
    await p.evaluate(() => document.body.classList.add('notif-aktif')); await p.click('.gk-seg [data-tab="aktif"]'); cek('notifikasi menyala: ajakan latihan lain tetap tampil', await p.isVisible('[data-latih-sertifikat]') && !(await p.isVisible('#gkApp [data-notif]'))); cek('tanpa galat JS (guru)', !galat.length, galat.join('; '));
  };
  /* 2. Penolakan server, sebelum Januari, dan server lama */
  const b2 = async () => {
    const w = dunia(); w.D.belum = []; const { p } = await buka('g@x.id', { ...w.J, guru_konfirmasi_jadwal: { __galat: 'Masih ada 2 murid yang belum punya jam.' } }); await p.goto(URL0 + '/profil.html#saya'); await p.click('[data-konfirmasi]'); await p.check('[name="kj_murid"]'); await p.check('[name="kj_kosong"]'); await p.click('[data-kj-kirim]');
    await p.waitForSelector('text=Masih ada 2 murid'); cek('penolakan server tampil, bisa dicoba lagi', await p.isEnabled('[data-kj-kirim]'));
    const s = await buka('g@x.id', { ...w.J, guru_konfirmasi_status: { bulan: '2027-01-01', sudah: null, belum_jam: [], kosong_menit: 0 }, guru_jadwal_mingguan: { ...w.J.guru_jadwal_mingguan(), menunggu: [], kosong: [{ hari: 5, mulai: '08:25', selesai: '08:35' }] } }); await s.p.goto(URL0 + '/profil.html#saya'); await s.p.click('[data-konfirmasi]'); await s.p.waitForSelector('.gk-kj-hari'); cek('hitungan jam kosong mengikuti server', /sedang penuh/.test(await s.p.innerText('.gk-kj-hari')));
    const l = await buka('g@x.id', dunia().J); await l.p.addInitScript(() => sessionStorage.setItem('mto_latihan', '1')); await l.p.goto(URL0 + '/profil.html#saya'); await l.p.click('[data-konfirmasi]'); await l.p.click('[aria-label="Isi jam Budi"]'); await l.p.click('[data-paket="6,7"]'); const o = l.p.locator('dialog.gk-panel[open] .gk-aw-jam select'); await o.nth(0).selectOption('09'); await o.nth(1).selectOption('00'); await l.p.locator('dialog.gk-panel[open] form [type="submit"]').click();
    await l.p.waitForSelector('[aria-label="Ubah jam Budi"]'); await l.p.check('[name="kj_murid"]'); await l.p.check('[name="kj_kosong"]'); await l.p.click('[data-kj-kirim]'); await l.p.waitForSelector('.gk-kj', { state: 'detached' }); cek('latihan bebas sampai selesai tanpa kiriman', !l.log.some((x) => /atur_jadwal|konfirmasi_jadwal/.test(x[0])));
    for (const v of [null, { __galat: 'x' }]) { const b = await buka('g@x.id', { ...GURU, guru_konfirmasi_status: v }); await b.p.goto(URL0 + '/profil.html#saya'); await b.p.waitForSelector('#gkApp .gk-kartu'); await b.p.waitForTimeout(400); cek('tanpa status: kartu tidak tampil, murid tetap tampil', await b.p.locator('.gk-kj').count() === 0 && !b.galat.length); }
  };
  /* 3. Latihan */
  const b3 = async () => {
    const { p, galat, log } = await buka('g@x.id', dunia().J); await p.goto(URL0 + '/profil.html#saya'); await p.click('[data-latih-konfirmasi]'); await p.locator('dialog.ct-layar .tur-lanjut').click(); const judul = () => p.locator('dialog.ct-layar h2').first().innerText().catch(() => '');
    for (let i = 0; i < 40 && !(await p.locator('dialog.ct-layar h2', { hasText: /Benar|Belum sama/ }).count()); i++) { const t = p.locator('.ct-target').first(); if (await t.count()) { if (i % 4 === 1) await p.screenshot({ path: KELUAR + '/5-latihan' + i + '.png' }); await t.click({ timeout: 1500 }).catch(() => {}); } await p.waitForTimeout(450); }
    cek('latihan terpandu', /Benar/.test(await judul()), await judul()); const mulai = async () => { await p.waitForTimeout(400); await p.locator('dialog.ct-layar .tur-lanjut').click(); await p.waitForSelector('.ct-mandiri'); };
    await p.locator('dialog.ct-layar .tur-lanjut').click(); await mulai();
    const akhir = async () => { await p.check('[name="kj_murid"]'); await p.check('[name="kj_kosong"]'); await p.click('[data-kj-kirim]'); await p.waitForSelector('dialog.ct-layar'); return judul(); };
    await p.click('[data-konfirmasi]'); let h = await akhir(); cek('konfirmasi tanpa mengisi jam kosong ditolak', /Belum sama/.test(h), h); await p.click('text=Coba lagi sendiri'); await mulai();
    await p.click('[data-konfirmasi]'); await p.click('[aria-label="Atur jam kosong Jumat"]'); await p.click('[data-cepat="4"]'); await p.locator('dialog.gk-panel[open] form [type="submit"]').click(); await p.waitForSelector('.gk-kj-hari [data-h="5"].ada'); h = await akhir(); cek('jawaban benar lulus', /Misi selesai/.test(h), h);
    cek('latihan tidak mengirim apa pun', !log.some((x) => /guru_konfirmasi_jadwal|guru_set_jam_kosong/.test(x[0]))); cek('tanpa galat JS (latihan)', !galat.length, galat.join('; '));
  };
  /* 4. Pembina */
  const b4 = async () => {
    const d = [{ nama: 'Ustadz Ahmad', xp: 500, posisi: 1, akun: true, murid: 7, jadwal: '2027-01-01T03:00:00Z', belum_jam: 0, kosong_menit: 330, rinci: { jadwal: { kali: 1, xp: 100 } } }, { nama: 'Ustadz Salim', xp: 100, posisi: 2, akun: true, murid: 2, jadwal: '2027-01-01T03:00:00Z', belum_jam: 2, kosong_menit: 60, rinci: {} }, { nama: 'Ustadzah Dewi', xp: 0, posisi: null, akun: true, murid: 3, jadwal: null, belum_jam: 3, kosong_menit: 0, rinci: {} }];
    const { p, galat, ctx } = await buka('abdulaziez.nashir@gmail.com', { akses_saya: [], owner_peringkat_guru: d, owner_online: { hari: 1, sekarang: new Date().toISOString(), orang: [], grafik: [], sejak: {} } }, false); await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await p.goto(URL0 + '/admin.html#online'); await p.waitForSelector('.pr-jadwal'); const t = await p.innerText('#prOwner'); cek('status jadwal tiap guru', /2 dari 3 pengajar/.test(t) && /kini 2 murid tanpa jam/.test(t) && /5,5 jam kosong/.test(t) && /3 murid tanpa jam/.test(t));
    await p.click('.pr-jadwal button'); await p.waitForSelector('text=Tersalin'); const c = await p.evaluate(() => navigator.clipboard.readText()); cek('pesan WhatsApp memuat yang belum saja', /Dewi/.test(c) && !/Ahmad/.test(c)); await p.locator('.pr-jadwal').scrollIntoViewIfNeeded(); await p.screenshot({ path: KELUAR + '/6-owner.png' }); cek('tanpa galat JS (Pembina)', !galat.length, galat.join('; '));
  };
  await Promise.all([b1, b2, b3, b4].map((f, i) => f().catch((e) => cek('bagian ' + (i + 1) + ' terhenti', false, e.message.split('\n').slice(0, 4).join(' ')))));
  await br.close(); server.close(); console.log(gagal ? gagal + ' GAGAL' : 'SEMUA LOLOS'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
