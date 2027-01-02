// Menguji tanya-jawab laporan bug di browser. Fungsi lapor_bug_* dijalankan sungguhan di Postgres LOKAL (bukan tiruan jawaban),
// jadi ketidakcocokan antara js/lapor-bug.js dan SQL ketahuan. Tidak menyentuh database asli; semua alamat karangan.
// Pemakaian: jalankan dulu tests/lapor-bug-tanya.sh, lalu
// PGHOST=.. PGPORT=.. PGUSER=postgres SBJS=<supabase.js umd> NODE_PATH=$(npm root -g) node tests/lapor-bug.cjs <folder-keluaran>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { execFile, execFileSync } = require('child_process');
if (!/^(\/|localhost$|127\.0\.0\.1$)/.test(process.env.PGHOST || '')) throw new Error('PGHOST harus Postgres lokal.');
const AKAR = path.resolve(__dirname, '..'), KELUAR = process.argv[2] || '/tmp/lapor-bug', SBJS = fs.readFileSync(process.env.SBJS, 'utf8');
fs.mkdirSync(KELUAR, { recursive: true });
const JENIS = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = http.createServer((q, s) => { const f = path.join(AKAR, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(AKAR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': JENIS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), lit = (v) => v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'";
let gagal = 0; const cek = (n, ok, k) => { if (!ok) gagal++; console.log((ok ? 'OK    ' : 'GAGAL ') + n + (!ok && k ? ' | ' + k : '')); };
const ARG = ['-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-d', 'uji_lapor_bug'];
const sql = (q) => execFileSync('psql', ARG.concat('-c', q), { encoding: 'utf8' }).trim();
/* Sama seperti PostgREST: peran authenticated, argumen bernama. */
function rpc(email, f, a) {
  const arg = Object.keys(a).map((k) => k + ' => ' + lit(a[k])).join(', ');
  const q = ['begin', 'set local role authenticated', "select set_config('request.jwt.claims', " + lit(JSON.stringify({ email })) + ', true)', "select 'HASIL' || coalesce(to_json(" + f + '(' + arg + "))::text, 'null')", 'commit'].join('; ') + ';';
  return new Promise((ok) => execFile('psql', ARG.concat('-c', q), { encoding: 'utf8' }, (e, o, err) => {
    if (e) return ok({ __galat: (/ERROR:\s+(.*)/.exec(err) || [0, err])[1] });
    const v = o.slice(o.indexOf('HASIL') + 5).trim(); ok(v ? JSON.parse(v) : null);
  }));
}
const O = 'pembina@contoh.invalid', I = 'idris@contoh.invalid', G = 'shofi@x.id', R = sql("select email from staf where nama = 'Rahadi'");
const murid = (n) => ({ email: n + '@x.id', nama: n, wa: '', jadwal_pasti: true, sesi: [{ hari: 1, jam: '19:00' }], pertemuan: 8, kelas: { kelas_id: 7, program: 'Ziyadah', kelas: 'gold', periode: 'P78', status: 'aktif', h: 8, i: 0, s: 0, a: 0, g: 0, sesi: 8 } });
const GURU = { profil_pengajar_saya: { is_pengajar: true, nama: 'Shofi' }, akses_saya: [{ kunci: 'guru', label: 'Pengajar', url: 'profil.html' }], guru_kelas_saya: { periode: 'P78', guru: { nama: 'Shofi', email: G }, aktif: [murid('SITI')], lama: [] }, guru_latihan_lulus: true, guru_konfirmasi_status: {},
  guru_peringkat: { aktif: 1, saya: { nama: 'Shofi', xp: 5, posisi: 1, kurang: 0 }, papan: [{ posisi: 1, nama: 'Shofi', xp: 5, saya: true }], rinci: {}, riwayat: [] }, guru_jadwal_mingguan: { kapasitas_menit: 420, terisi_menit: 0, log: [], sesi: [], kosong: [], menunggu: [] } };
const KIRIMAN = /^lapor_bug_(jawab|tidak_tahu|tujuan|tanya)$/;

(async () => {
  await new Promise((r) => server.listen(0, r)); const URL0 = 'http://localhost:' + server.address().port, br = await chromium.launch();
  async function buka(email, hal, opsi) {
    opsi = opsi || {};
    const ctx = await br.newContext({ viewport: opsi.pc ? { width: 1280, height: 900 } : { width: 390, height: 844 }, hasTouch: !opsi.pc }), log = [], galat = [];
    const exp = Math.floor(Date.now() / 1000) + 36000, user = { id: '00000000-0000-0000-0000-000000000001', email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} };
    const ses = { access_token: b64({ alg: 'HS256' }) + '.' + b64({ email, exp, sub: user.id, role: 'authenticated' }) + '.x', refresh_token: 'r', expires_at: exp, expires_in: 36000, token_type: 'bearer', user };
    await ctx.addInitScript((s) => { localStorage.setItem('sb-bvltmjurkgnzmwtgdaic-auth-token', s); localStorage.setItem('mto_notif_tunda', String(Date.now())); ['guru', 'admin-aftersales', 'admin-dealmaker', 'admin-owner', 'admin-staf'].forEach((k) => localStorage.setItem('mto_tur:' + k + ':praktik', '1')); }, JSON.stringify(ses));
    await ctx.route((u) => u.hostname !== 'localhost', async (r) => {
      const u = new URL(r.request().url());
      if (/jsdelivr/.test(u.host) && /supabase-js/.test(u.pathname)) return r.fulfill({ contentType: 'application/javascript', body: SBJS });
      if (!/supabase\.co$/.test(u.host)) return r.abort();
      if (u.pathname === '/auth/v1/user') return r.fulfill({ json: user });
      const m = /rpc\/(\w+)/.exec(u.pathname); if (!m) return r.fulfill({ json: [] });
      let a = {}; try { a = r.request().postDataJSON() || {}; } catch (e) { /* tanpa isi */ }
      log.push([m[1], a]);
      const v = opsi.stub && opsi.stub[m[1]] !== undefined ? opsi.stub[m[1]] : /^lapor_bug_/.test(m[1]) ? await rpc(email, m[1], a) : hal.startsWith('/profil') ? GURU[m[1]] : undefined;
      if (opsi.lambat && /^lapor_bug_(jawab|tidak_tahu|tanya)$/.test(m[1])) await new Promise((q) => setTimeout(q, opsi.lambat));
      return (v && v.__galat ? r.fulfill({ status: 400, json: { message: v.__galat } }) : r.fulfill({ json: v === undefined ? [] : v })).catch(() => {});
    });
    const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => galat.push(e.message + ' @ ' + String(e.stack).split('\n')[1])); p.on('dialog', (d) => d.accept());
    await p.goto(URL0 + hal);
    return { ctx, p, log, galat, tutup: async (n) => { cek(n + ': tanpa galat JS', !galat.length, galat.join(' ; ')); await ctx.close(); } };
  }
  const foto = (x, n) => x.p.screenshot({ path: KELUAR + '/' + n + '.png' });
  const lebar = (p) => p.evaluate(() => { const d = document.querySelector('dialog.lb[open]'); return document.documentElement.scrollWidth <= innerWidth && (!d || d.scrollWidth <= d.clientWidth + 1); });
  const lb = (x, s) => x.p.locator('dialog.lb[open] ' + (s || '')), tmb = (x, t) => lb(x, 'button').filter({ hasText: new RegExp('^' + t + '$') }).first();
  const isi = async (x, t) => { await x.p.waitForFunction((q) => { const d = document.querySelector('dialog.lb[open]'); return d && d.textContent.includes(q); }, t); return true; };
  const pilih = (x, t) => lb(x, '.lb-pilih').filter({ hasText: t }).first().click();

  sql('truncate laporan_bug, laporan_bug_pesan, notifikasi, notifikasi_admin');
  const baru = async (email, t) => Number(await rpc(email, 'lapor_bug_kirim', { p_catatan: t, p_harapan: '', p_halaman: '/profil#saya', p_info: '{}', p_gambar: null }));
  const id = await baru(G, '<img src=x onerror="window.__xss=1"> Enung belum ada di kelas');

  /* 1. Pembina bertanya -> pengajar tidak tahu -> Idris tidak tahu -> Rahadi menjawab */
  const o = await buka(O, '/profil.html?laporan=1', { pc: true }); await isi(o, 'Semua laporan');
  await tmb(o, 'Tanya seseorang').click(); await isi(o, 'Yang melapor'); await foto(o, '1-tanya-pc');
  const daftarPilihan = (await lb(o, '.lb-pilih').allInnerTexts()).join('|').replace(/\s*\n\s*/g, ' ');
  cek('pilihan: pelapor, Idris, Rahadi, pengajar lain', daftarPilihan === 'Shofi Yang melapor|Muhammad Idris Urusan peserta lama|Rahadi Urusan pendaftaran peserta baru|Pengajar lain Pilih namanya', daftarPilihan);
  cek('daftar pengajar tersembunyi sebelum dipilih', await lb(o, 'select').isHidden());
  await tmb(o, 'Kirim pertanyaan').click(); cek('tanpa memilih orang ditolak', await isi(o, 'Pilih dulu siapa'));
  await pilih(o, 'Pengajar lain'); cek('daftar pengajar muncul', await lb(o, 'select').isVisible()); await tmb(o, 'Kirim pertanyaan').click(); cek('pengajar lain tanpa nama ditolak', await isi(o, 'Pilih dulu siapa'));
  await pilih(o, 'Yang melapor'); await tmb(o, 'Kirim pertanyaan').click(); cek('tanpa isi ditolak', await isi(o, 'Tulis dulu pertanyaannya'));
  await lb(o, '#lbTanya').fill('Apakah Enung masih belajar?'); await tmb(o, 'Kirim pertanyaan').click();
  cek('kartu Pembina: menunggu Shofi', await isi(o, 'Menunggu jawaban Shofi')); await foto(o, '2-menunggu-pc');

  let g = await buka(G, '/profil.html#saya', { lambat: 500 }); await g.p.waitForSelector('#mtoKabar'); await g.p.locator('#mtoKabar').scrollIntoViewIfNeeded(); await foto(g, '3-kartu-guru');
  cek('kartu muncul di halaman pengajar', /Apakah Enung masih belajar/.test(await g.p.locator('#mtoKabar').innerText()) && await lebar(g.p));
  await g.p.click('#mtoKabar .lb-jawab'); await isi(g, 'Jawaban Anda'); await foto(g, '4-jawab-guru'); cek('lembar jawab muat di HP', await lebar(g.p));
  await tmb(g, 'Kirim jawaban').click(); cek('jawaban kosong ditolak', await isi(g, 'Kalau tidak tahu'));
  await lb(g, '#lbJawab').fill('mungkin admin tahu'); await tmb(g, 'Saya tidak tahu').click(); await isi(g, 'Siapa yang mungkin tahu?');
  cek('tulisan tadi terbawa jadi keterangan', await lb(g, '#lbCat').inputValue() === 'mungkin admin tahu');
  await tmb(g, 'Kembali').click(); cek('Kembali tidak menghilangkan tulisan', await lb(g, '#lbJawab').inputValue() === 'mungkin admin tahu');
  await tmb(g, 'Saya tidak tahu').click(); await isi(g, 'Siapa yang mungkin tahu?'); await foto(g, '5-teruskan-guru');
  await tmb(g, 'Kirim').click(); cek('tanpa pilihan ditolak', await isi(g, 'Pilih dulu salah satu'));
  await pilih(g, 'Idris');
  await g.p.evaluate(() => { const b = [...document.querySelectorAll('dialog.lb[open] button')].find((e) => e.textContent === 'Kirim'); b.click(); b.click(); b.click(); });
  await g.p.keyboard.press('Escape'); await g.p.keyboard.press('Escape');
  cek('diteruskan ke Idris', await isi(g, 'sudah diteruskan ke Muhammad Idris'));
  cek('tiga kali tekan = satu kiriman', g.log.filter((l) => l[0] === 'lapor_bug_tidak_tahu').length === 1);
  await tmb(g, 'Selesai').click(); cek('kartu hilang setelah diteruskan', !(await g.p.locator('#mtoKabar .lb-jawab').count()));
  await g.p.evaluate(() => window.MTO_LAPOR.daftar()); cek('pelapor melihat "Sedang ditanyakan ke"', await isi(g, 'Sedang ditanyakan ke Muhammad Idris')); await foto(g, '6-daftar-guru'); await g.tutup('pengajar');

  const i = await buka(I, '/tim.html?laporan=1'); await isi(i, 'Perlu jawaban Anda'); await foto(i, '7-daftar-idris');
  await tmb(i, 'Baca dan jawab').click(); await isi(i, 'mungkin admin tahu'); await foto(i, '8-jawab-idris');
  cek('isi laporan tampil sebagai teks, bukan HTML', (await lb(i).innerText()).includes('<img src=x') && !(await i.p.evaluate(() => window.__xss)));
  await tmb(i, 'Saya tidak tahu').click(); await isi(i, 'Siapa yang mungkin tahu?');
  cek('Idris tidak bisa mengembalikan ke Shofi', !/Shofi/.test((await lb(i, '.lb-pilih').allInnerTexts()).join()));
  await pilih(i, 'Rahadi'); await tmb(i, 'Kirim').click(); cek('Idris meneruskan ke Rahadi', await isi(i, 'diteruskan ke Rahadi')); await i.tutup('Idris');

  const r = await buka(R, '/admin.html'); await r.p.waitForSelector('#mtoKabar'); await foto(r, '9-kartu-rahadi'); await r.p.click('#mtoKabar .lb-jawab'); await isi(r, 'Jawaban Anda');
  await rpc(O, 'lapor_bug_tanya', { p_id: id, p_ke: R, p_teks: 'Sejak kapan Enung belajar?' }); /* Pembina mengganti pertanyaan saat Rahadi sedang mengetik */
  await lb(r, '#lbJawab').fill('Masih'); await tmb(r, 'Kirim jawaban').click(); cek('jawaban untuk pertanyaan lama ditolak dengan jelas', await isi(r, 'Pertanyaannya baru saja diganti')); await tmb(r, 'Tutup').click();
  await r.p.waitForFunction(() => /Sejak kapan/.test((document.getElementById('mtoKabar') || {}).textContent || ''));
  await r.p.click('#mtoKabar .lb-jawab'); await lb(r, '#lbJawab').fill('27 Desember'); await tmb(r, 'Kirim jawaban').click(); cek('Rahadi menjawab', await isi(r, 'Jawaban sudah terkirim')); await r.tutup('Rahadi');
  const kolom = sql("select jawaban || '|' || tanya_ke from laporan_bug where id = " + id); cek('kolom lama tetap terisi untuk pengecekan bug', kolom === 'Rahadi: 27 Desember|', kolom);
  await o.p.evaluate(() => window.MTO_LAPOR.daftar()); cek('Pembina membaca jawabannya', await isi(o, '27 Desember')); await foto(o, '10-percakapan-pc'); cek('muat di PC', await lebar(o.p)); await o.tutup('Pembina');
  cek('notifikasi ke Pembina', sql("select count(*) from notifikasi_admin where penerima = '" + O + "' and judul like 'Jawaban%'") === '1');

  /* 2. Cara lama (SQL langsung), server galat, server versi lama */
  const id2 = await baru(G, 'Laporan kedua'); sql("update laporan_bug set pertanyaan = 'Lewat SQL?', jawaban = '' where id = " + id2);
  g = await buka(G, '/profil.html#saya', { stub: { lapor_bug_jawab: { __galat: 'Server sibuk.' } } }); await g.p.click('#mtoKabar .lb-jawab'); await lb(g, '#lbJawab').fill('ya'); await tmb(g, 'Kirim jawaban').click();
  cek('server galat: pesan tampil, tulisan tidak hilang, bisa diulang', await isi(g, 'Server sibuk.') && await lb(g, '#lbJawab').inputValue() === 'ya' && await tmb(g, 'Kirim jawaban').isEnabled()); await g.tutup('galat server');
  const lama = { owner: false, laporan: [{ id: 5, email: G, nama: 'Shofi', halaman: '/', catatan: 'x', harapan: '', info: {}, gambar: null, status: 'dikerjakan', balasan: '', dibuat_at: '2027-01-01', diubah_at: '2027-01-01', pertanyaan: 'Versi lama?', jawaban: '', riwayat_tanya: '' }] };
  g = await buka(G, '/profil.html#saya', { stub: { lapor_bug_daftar: lama } }); await g.p.click('#mtoKabar .lb-jawab'); cek('jawaban server versi lama tetap terbaca', await isi(g, 'Versi lama?')); await g.tutup('server lama');

  const kini = new Date().toISOString(), dua = { owner: false, tugas: [{ id: 8, nama: 'Ustadz Sidik', catatan: 'y', harapan: '', status: 'dikerjakan', dibuat_at: kini, tanya_at: kini, pertanyaan: 'Sidik mengajar hari apa?', pesan: [] }],
    laporan: [{ ...lama.laporan[0], id: 9, status: 'selesai', pertanyaan: '', balasan: 'Sudah diperbaiki.', diubah_at: kini, pesan: [], untuk_saya: false, menunggu: '' }] };
  g = await buka(G, '/profil.html#saya', { stub: { lapor_bug_daftar: dua } }); await g.p.waitForSelector('#mtoKabar .lb-kartu'); await foto(g, '11-dua-kartu'); const kt = await g.p.locator('#mtoKabar .lb-kartu').allInnerTexts();
  cek('kartu pertanyaan dan kartu kabar tampil bersama', kt.length === 2 && /laporan Ustadz Sidik/.test(kt[0]) && /sudah diperbaiki/.test(kt[1]), kt.join(' || ')); await g.p.locator('#mtoKabar button').filter({ hasText: 'Sudah saya baca' }).click();
  cek('menutup kabar tidak menghapus pertanyaan', await g.p.locator('#mtoKabar .lb-kartu').count() === 1 && await g.p.locator('#mtoKabar .lb-jawab').count() === 1); await g.tutup('dua kartu');

  /* 3. Latihan: tidak ada yang terkirim */
  const sebelum = sql('select count(*) from laporan_bug_pesan');
  const ikuti = async (x, judul, nama) => {
    for (let k = 0; k < 70 && !/Benar|Belum/.test(await judul()); k++) {
      const t = x.p.locator('.ct-target').first(), kt = x.p.locator('.ct-ketik').first();
      if (await kt.isVisible().catch(() => false)) await kt.click({ timeout: 600 }).catch(() => {}); else if (await t.count()) await t.click({ timeout: 600 }).catch(() => {});
      if (k === 4) await foto(x, nama); await x.p.waitForTimeout(300);
    }
    return judul();
  };
  const guru = async (n) => {
    const x = await buka(G, '/profil.html#saya'); await x.p.waitForSelector('#gkApp .gk-kartu'); await x.p.waitForTimeout(900); x.log.length = 0;
    await x.p.evaluate(() => window.MTO_CONTOH.mulai('tanyabug'));
    if (n) { await x.p.evaluate((k) => sessionStorage.setItem('mto_contoh', JSON.stringify({ m: 'tanyabug', n: k })), n); await x.p.reload(); }
    const judul = () => x.p.evaluate(() => (document.querySelector('dialog.ct-layar h2') || {}).textContent || ''), maju = '.ct-layar .tur-lanjut';
    await x.p.waitForSelector('dialog.ct-layar'); await x.p.locator(maju).click(); const h = await ikuti(x, judul, 'latihan-guru-' + n);
    cek('latihan pengajar, contoh ' + (n + 1), /Benar/.test(h), h);
    if (!n) {
      await x.p.locator(maju).click(); await x.p.waitForFunction(() => /Coba sendiri/.test(document.querySelector('dialog.ct-layar h2').textContent)); await x.p.locator(maju).click(); await x.p.waitForSelector('.ct-mandiri', { state: 'attached' });
      await x.p.click('#mtoKabar .lb-jawab'); await tmb(x, 'Saya tidak tahu').click(); await pilih(x, 'Admin peserta lama'); await tmb(x, 'Kirim').click();
      await x.p.waitForFunction(() => /Misi selesai|Belum sama/.test((document.querySelector('dialog.ct-layar h2') || {}).textContent || '')); cek('coba sendiri dinilai', /Misi selesai/.test(await judul()), await judul());
    }
    cek('latihan pengajar: tidak ada kiriman sungguhan', !x.log.some((l) => KIRIMAN.test(l[0]))); await x.tutup('latihan pengajar ' + (n + 1));
  };
  const admin = async (q, email) => {
    const x = await buka(email, '/admin.html'); await x.p.waitForFunction(() => window.MTO_ADMIN && window.MTO_TRIAL); x.log.length = 0;
    await x.p.evaluate((k) => { window.MTO_TRIAL.nyalakan(); sessionStorage.setItem('mto_kasus', k + '|pandu|1'); }, q); await x.p.reload();
    await x.p.waitForSelector('dialog.ak'); const judul = () => x.p.evaluate(() => (document.querySelector('dialog.ak h2') || {}).textContent || '');
    await x.p.locator('dialog.ak .ak-utama').click(); const h = await ikuti(x, judul, 'latihan-' + q);
    cek('latihan admin ' + q, /Benar/.test(h), h); cek('latihan ' + q + ': tidak ada kiriman sungguhan', !x.log.some((l) => KIRIMAN.test(l[0]))); await x.tutup('latihan ' + q);
  };
  const aman = (n, f) => f.catch((e) => cek(n, false, e.message.split('\n').slice(0, 3).join(' ')));
  await Promise.all([aman('guru 1', guru(0)), aman('guru 2', guru(1)), aman('q1', admin('q1', R)), aman('q2', admin('q2', R)), aman('q3', admin('q3', R)), aman('q4', admin('q4', R))]);
  cek('database tidak berubah selama latihan', sql('select count(*) from laporan_bug_pesan') === sebelum);
  await br.close(); server.close(); console.log(gagal ? 'GAGAL: ' + gagal : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
