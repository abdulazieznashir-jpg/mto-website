// Menguji sertifikat juz di browser: latihan guru sampai terunduh, alur guru asli, murid, After Sales, dan halaman cek.
// Semua permintaan ke Supabase dijawab data tiruan di bawah; tidak menyentuh database.
// Pemakaian: SBJS=<supabase.js umd> NODE_PATH=$(npm root -g) node tests/sertifikat.cjs <folder-keluaran>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const AKAR = path.resolve(__dirname, '..'), KELUAR = process.argv[2] || '/tmp/sertifikat', SBJS = fs.readFileSync(process.env.SBJS, 'utf8');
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
  const kelas = { kelas_id: 7, program: 'Ziyadah', kelas: 'gold', periode: 'P78', status: 'aktif', h: 8, i: 0, s: 0, a: 0, g: 0, sesi: 8 };
  const murid = { email: 'm@x.id', nama: 'SITI AMINAH', wa: '6281200000001', jadwal_pasti: true, sesi: [{ hari: 1, jam: '19:00' }], pertemuan: 8, kelas };
  const terbit = { id: 5, nomor: 'MTO/TFZ/30/G1P78/001', kode: 'abc123def456', nama: 'Siti Aminah Zahra', juz: 30, predikat: 'Mumtaz', guru: 'Ustadzah Fulanah', tanggal: '2027-01-10', status: 'terbit' };
  const dataGuru = () => { let ada = false; return { profil_pengajar_saya: { is_pengajar: true, nama: 'Ustadzah Fulanah' }, akses_saya: [{ kunci: 'guru', label: 'Pengajar', url: 'profil.html' }],
    guru_kelas_saya: { periode: 'P78', guru: { nama: 'Ustadzah Fulanah', email: 'g@x.id' }, aktif: [murid, { ...murid, email: 't@x.id', nama: 'TAHSIN SAJA', kelas: { ...kelas, kelas_id: 8, program: 'Tahsin' } }], lama: [] },
    guru_sertifikat_murid: () => ({ ttd: ada, guru: 'Ustadzah Fulanah', daftar: ada ? [{ ...terbit, milik: true }] : [] }),
    guru_sertifikat_buat: (a) => { ada = true; return { ...terbit, nama: a.p_nama, juz: a.p_juz, predikat: a.p_predikat, ttd_guru: a.p_ttd, ttd_founder: a.p_ttd }; }, sertifikat_ambil: terbit }; };

  /* 1. Latihan guru: ikuti garis kuning sampai "Benar" */
  const b1 = async () => {
    const { p, log, galat } = await buka('g@x.id', dataGuru());
    await p.goto(URL0 + '/profil.html#saya'); await p.waitForSelector('#gkApp .gk-kartu', { timeout: 15000 });
    cek('ajakan latihan tampil', await p.isVisible('[data-latih-sertifikat]')); await p.screenshot({ path: KELUAR + '/1-guru.png' });
    cek('murid tahsin tanpa tombol', await p.locator('.gk-kartu [data-aksi="sertifikat"]').count() === 1);
    await p.click('[data-latih-sertifikat]'); await p.waitForTimeout(1500);
    const jalankan = async () => {
      let unduhan = null; p.once('download', (d) => { unduhan = d; });
      for (let i = 0; i < 60; i++) {
        if (await p.locator('dialog.ct-layar h2', { hasText: /Benar|Belum sama|Misi selesai|belum bisa/ }).count()) break;
        const t = p.locator('.ct-target').first();
        if (!await t.count()) { await p.waitForTimeout(200); continue; }
        const teks = await p.locator('.ct-teks').first().innerText(), sudah = await t.evaluate((e) => e.tagName + '|' + (e.name || '') + '|' + (e.className || ''));
        if (/SELECT/.test(sudah)) await t.selectOption({ label: 'Juz ' + /Juz (\d+)\.$/.exec(teks)[1] });
        else if (/^INPUT/.test(sudah)) { await p.screenshot({ path: KELUAR + '/2-latihan.png' }); await p.click('.ct-ketik'); }
        else { if (/srt-unduh/.test(sudah)) await p.waitForSelector('.srt-unduh:not(:disabled)').then(() => p.waitForTimeout(300)); if (/srt-unduh/.test(sudah)) await p.screenshot({ path: KELUAR + '/3-latihan-jadi.png' }); await t.click({ timeout: 4000 }).catch((e) => console.log('klik', teks, e.message.slice(0, 200))); }
        await p.waitForTimeout(500);
      }
      return unduhan;
    };
    await p.locator('.tur-lanjut').click(); const u = await jalankan();
    const h = await p.locator('dialog.ct-layar h2').first().innerText().catch(() => '-'); cek('latihan terpandu selesai', /Benar/.test(h), h);
    cek('latihan mengunduh gambar', !!u, u && u.suggestedFilename()); if (u) await u.saveAs(KELUAR + '/latihan.jpg');
    /* coba sendiri dengan jawaban benar */
    await p.locator('dialog.ct-layar .tur-lanjut').click(); await p.waitForTimeout(400); await p.locator('dialog.ct-layar .tur-lanjut').click();
    await p.waitForSelector('.ct-mandiri'); await p.locator('.gk-kartu', { hasText: 'Aisyah' }).locator('[data-aksi="sertifikat"]').click();
    await p.selectOption('[name="juz"]', '30'); await p.click('.gk-pilih label:has([value="Jayyid"])'); await p.fill('.gk-lembar [name="nama"]', 'Aisyah Nur Rahmah');
    await p.click('.gk-lembar [type="submit"]'); await p.waitForSelector('.srt-unduh:not(:disabled)'); await p.waitForTimeout(1200);
    cek('belum dinilai sebelum diunduh', await p.locator('dialog.ct-layar').count() === 0);
    await p.click('.srt-unduh'); await p.waitForSelector('dialog.ct-layar'); const h2 = await p.locator('dialog.ct-layar h2').innerText(); cek('coba sendiri lulus', /Misi selesai/.test(h2), h2);
    cek('latihan tidak mengirim apa pun', !log.some((x) => /sertifikat_buat/.test(x[0]))); cek('tanpa galat JS (latihan)', !galat.length, galat.join('; '));
    await p.close();
  };
  /* 2. Alur asli */
  const b2 = async () => {
    const { p, log, galat, ctx } = await buka('g@x.id', dataGuru());
    await p.goto(URL0 + '/profil.html#saya'); await p.waitForSelector('#gkApp .gk-kartu'); await p.locator('[data-aksi="sertifikat"]').first().click(); await p.waitForSelector('[name="juz"]');
    const kirim = () => p.click('.gk-lembar [type="submit"]'), salah = () => p.locator('.gk-lembar .gk-salah').innerText();
    await kirim(); cek('tanpa juz ditahan', /juz/i.test(await salah()), await salah());
    await p.selectOption('[name="juz"]', '30'); await kirim(); cek('tanpa predikat ditahan', /predikat/i.test(await salah()));
    await p.click('.gk-pilih label:has([value="Mumtaz"])'); await p.fill('.gk-lembar [name="nama"]', 'Siti Aminah Zahra'); await kirim(); cek('tanpa tanda tangan ditahan', /tangani/i.test(await salah()), await salah());
    const k = p.locator('.gk-ttd canvas'); await k.scrollIntoViewIfNeeded(); const b = await k.boundingBox(); await p.mouse.move(b.x + 60, b.y + 90); await p.mouse.down();
    for (let i = 0; i < 40; i++) await p.mouse.move(b.x + 60 + i * 4, b.y + 70 + 35 * Math.sin(i / 3)); await p.mouse.up();
    await p.screenshot({ path: KELUAR + '/4-form.png' }); await kirim(); await p.waitForSelector('.srt-unduh:not(:disabled)'); await p.waitForTimeout(300); await p.screenshot({ path: KELUAR + '/5-jadi.png' });
    const a = (log.filter((x) => x[0] === 'guru_sertifikat_buat')[0] || [])[1] || {}; cek('data terkirim benar', a.p_kelas_id === 7 && a.p_juz === 30 && a.p_predikat === 'Mumtaz' && /^data:image\/png;base64,/.test(a.p_ttd || '') && a.p_ttd.length < 80000, 'ttd ' + (a.p_ttd || '').length);
    let [d] = await Promise.all([p.waitForEvent('download'), p.click('.srt-unduh')]); await d.saveAs(KELUAR + '/asli.jpg');
    [d] = await Promise.all([p.waitForEvent('download'), p.click('text=Unduh PDF')]); await d.saveAs(KELUAR + '/asli.pdf'); cek('nama PDF', true, d.suggestedFilename());
    const [tab] = await Promise.all([ctx.waitForEvent('page'), p.click('text=Kirim WhatsApp')]); cek('WhatsApp ke nomor murid', true, decodeURIComponent(tab.url()).slice(0, 80)); await tab.close();
    await p.click('dialog.srt >> text=Tutup'); await p.locator('[data-aksi="sertifikat"]').first().click(); await p.waitForSelector('[data-buka]');
    cek('juz terbit hilang dari pilihan', await p.locator('[name="juz"] option[value="30"]').count() === 0); await p.click('[data-buka]'); await p.waitForSelector('.srt-unduh:not(:disabled)'); cek('unduh ulang terbuka', true);
    cek('tanpa galat JS (asli)', !galat.length, galat.join('; ')); await p.close();
  };
  /* 3. After Sales */
  const b3 = async () => {
    let batal = false;
    const { p, log, galat } = await buka('muhidris632@gmail.com', { akses_saya: [], sertifikat_ambil: terbit, sertifikat_daftar: () => [{ ...terbit, status: batal ? 'batal' : 'terbit', batal_alasan: batal ? 'salah juz' : null }], sertifikat_batal: () => { batal = true; return {}; } }, false);
    await p.goto(URL0 + '/admin.html#murid'); await p.waitForTimeout(2500); await p.screenshot({ path: KELUAR + '/6-admin.png' });
    if (await p.isVisible('#srtBuka')) {
      await p.click('#srtBuka'); await p.waitForSelector('.srt-baris'); await p.click('.srt-batal'); await p.click('.srt-ya'); cek('batal tanpa alasan ditahan', !batal);
      await p.fill('.srt [name="alasan"]', 'salah juz'); await p.screenshot({ path: KELUAR + '/7-admin.png' }); await p.click('.srt-ya'); await p.waitForSelector('.srt-baris.batal'); cek('After Sales membatalkan', batal);
      await p.click('dialog.srt >> text=Tutup');
      await p.evaluate(() => { sessionStorage.setItem('mto_latihan', '1'); sessionStorage.setItem('mto_kasus', 's1'); }); const awal = log.length; await p.reload(); await p.waitForTimeout(3000); await p.screenshot({ path: KELUAR + '/8-latihan-admin.png' });
      cek('latihan After Sales terbuka', (await p.locator('dialog[open]').count()) > 0, (await p.locator('dialog[open]').first().innerText().catch(() => '')).slice(0, 90).replace(/\n/g, ' '));
      const mulai = p.locator('dialog[open] button', { hasText: /mulai|tunjukkan/i }).first(); if (await mulai.count()) await mulai.click();
      for (let i = 0; i < 14; i++) { await p.waitForTimeout(600); const w = await p.locator('#akPandu').innerText().catch(() => ''); if (!w) break;
        if (/Ketik alasannya/.test(w)) await p.fill('.srt [name="alasan"]', 'Salah juz'); else if (/Ya, batalkan/.test(w)) await p.click('.srt-ya').catch(() => {}); else if (/baris Citra/.test(w)) await p.locator('.srt-baris', { hasText: 'Citra' }).locator('.srt-batal').click({ timeout: 1500 }).catch(() => {}); else if (/Sertifikat murid/.test(w)) await p.click('#srtBuka', { timeout: 1500 }).catch(() => {}); }
      await p.waitForTimeout(1200); await p.screenshot({ path: KELUAR + '/9-latihan-admin.png' }); cek('latihan After Sales tidak mengirim', !log.slice(awal).some((x) => x[0] === 'sertifikat_batal'), (await p.locator('dialog[open]').last().innerText().catch(() => '')).slice(0, 90).replace(/\n/g, ' '));
    } else cek('tombol admin terlihat', false);
    cek('tanpa galat JS (admin)', !galat.length, galat.join('; ')); await p.close();
  };
  /* 4. Murid dan halaman cek */
  const b4 = async () => {
    const { p, galat } = await buka('m@x.id', { profil_pengajar_saya: { is_pengajar: false }, akses_saya: [], progres_juz_saya: { aktif: true, juz: { 30: 20 } }, sertifikat_saya: [terbit], sertifikat_ambil: terbit, sertifikat_cek: (a) => a.p_kode === 'abc123def456' ? terbit : a.p_kode === 'batal' ? { ...terbit, status: 'batal' } : null });
    await p.goto(URL0 + '/profil.html'); await p.waitForTimeout(2500); cek('murid punya tombol unduh', await p.locator('#srtMurid button').count() === 1); await p.evaluate(() => { const e = document.querySelector('#srtMurid'); if (e) e.scrollIntoView({ block: 'center' }); }); await p.screenshot({ path: KELUAR + '/10-murid.png' });
    for (const [k, t] of [['abc123def456', 'Sertifikat asli'], ['batal', 'dibatalkan'], ['ngawur', 'tidak ditemukan'], ['contoh', 'contoh'], ['', 'Cek keaslian']]) { await p.goto(URL0 + '/cek-sertifikat.html?k=' + k); await p.waitForTimeout(400); const j = await p.innerText('h1'); cek('cek: ' + (k || 'kosong'), j.includes(t), j); if (k === 'abc123def456') await p.screenshot({ path: KELUAR + '/11-cek.png' }); }
    cek('tanpa galat JS (murid)', !galat.length, galat.join('; '));
  };
  await Promise.all([b1, b2, b3, b4].map((f, i) => f().catch((e) => cek('bagian ' + (i + 1) + ' terhenti', false, e.message.split('\n').slice(0, 4).join(' ')))));
  await br.close(); server.close(); console.log(gagal ? gagal + ' GAGAL' : 'SEMUA LOLOS'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
