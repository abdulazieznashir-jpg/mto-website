// Memotret tampilan halaman Pengajar (profil.html, mode guru) di HP, tablet, dan PC dengan data contoh.
// Pemakaian: NODE_PATH=$(npm root -g) node tests/guru-tampilan.cjs <folder-keluaran>
// Memakai file:// (tanpa server lokal). Supabase diganti stub yang mengembalikan data contoh di bawah.
const { chromium } = require('./tanpa-tur.cjs');
const path = require('path');
const fs = require('fs');

const KELUAR = process.argv[2] || '/tmp/guru-shot';
fs.mkdirSync(KELUAR, { recursive: true });
const URL_HALAMAN = 'file://' + path.resolve(__dirname, '..', 'profil.html');
const LEBAR = [[390, 844, 'hp'], [820, 1180, 'tablet'], [1280, 900, 'pc']];

const mk = (id, nama, program, kelas, o) => Object.assign({
  email: nama.toLowerCase().replace(/\W+/g, '.') + '@x.id', nama: nama, wa: '6281200000' + id, hari: 'weekday', jam: '05.30', jadwal_pasti: true, pertemuan: 9,
  kelas: {
    kelas_id: id, program: program, kelas: kelas, periode: 'P77', status: 'aktif', h: 8, i: 1, s: 0, a: 0, g: 0, sesi: 9, rata_nilai: 82, utang_pengganti: 0,
    terakhir: { tanggal: '2026-12-15', kehadiran: 'H', capaian: 'Surat Al-Mulk ayat 1-12' },
    masa: { mulai: '2026-11-12', berakhir: '2026-12-10', total: 29, lewat: 21, sisa: 8, gelombang: 'G1' },
    fee: { tarif: kelas === 'platinum' ? 200000 : kelas === 'gold' ? 50000 : 70000, jadwal: 'weekday', tipe: 'PL' }
  }
}, o || {});

const DATA = {
  guru_kelas_saya: {
    periode: 'P77 · G1', guru: { nama: 'Ustadzah Madrika Dinal Haq', email: 'guru@x.id' },
    aktif: [
      mk(1, 'ARFIKA', 'Ziyadah, Muroja\'ah', 'platinum'),
      mk(2, 'Azra Nur Hafidzah', 'Ziyadah', 'silver', { kelas: undefined }),
      mk(3, 'Deuxiene Ahadiningtyas', 'Ziyadah', 'silver'),
      mk(4, 'Kayla Nur Khosyatillah Sudza', 'Tahsin', 'silver', { hari: 'weekend', jam: '' }),
      mk(5, 'Qonita Alifaturrahmah', 'Ziyadah', 'platinum')
    ],
    lama: [mk(8, 'Nurul Khofifah', 'Ziyadah', 'silver'), mk(9, 'Mufidah Afdaliah', 'Ziyadah', 'silver')]
  },
  guru_jadwal_mingguan: {
    kapasitas_menit: 420, terisi_menit: 190, kosong: [{ hari: 1, mulai: '05:00', selesai: '08:00' }, { hari: 2, mulai: '05:00', selesai: '08:00' }],
    sesi: [{ hari: 1, jam: '05:30', menit: 30, nama: 'ARFIKA', kelas: 'platinum', peserta_email: 'a@x.id' }, { hari: 1, jam: '06:10', menit: 10, nama: 'AZRA NUR', kelas: 'silver', peserta_email: 'b@x.id' }],
    menunggu: [], log: []
  },
  profil_pengajar_saya: { is_pengajar: true, nama: 'Ustadz Fauzan' },
  akses_saya: [{ kunci: 'guru', label: 'Pengajar', url: 'profil.html' }, { kunci: 'hrd', label: 'HRD', url: 'hrd.html' }],
  guru_gaji_tambahan: { bukti: [], kembali: [], koreksi: [{ id: 1, periode: 'P76', gelombang: 'G2', kategori: 'murid_kurang', selisih: 120000, alasan: 'Zaid (contoh) belum tercantum', status: 'disetujui' }] },
  guru_mukafaah: {
    skema: 'lama', tarif: [{ kelas: 'silver', jadwal: 'weekday', tipe: 'PB', tarif: 30000 }, { kelas: 'platinum', jadwal: 'weekday', tipe: 'PL', tarif: 200000 }],
    periode: [{ periode: 'P77', gelombang: 'G1', mulai: '2026-11-12', berakhir: '2026-12-10', cair: '2026-12-11', berjalan: false, total: 1120000, bayar: { status: 'lunas', dibayar_tgl: '2026-12-11' },
      rincian: [{ nama: 'ARFIKA', kelas: 'platinum', jadwal: 'weekday', tipe: 'PL', tarif: 200000 }, { nama: 'Azra Nur Hafidzah', kelas: 'silver', jadwal: 'weekday', tipe: 'PL', tarif: 70000 }] },
      /* tanggal relatif ke hari ini: satu berjalan, satu akan datang, satu selesai belum dibayar */
      ...(function () { const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10); const r = [{ nama: 'Afla Bianca', kelas: 'platinum', jadwal: 'weekday', tipe: 'PL', tarif: 200000 }, { nama: 'Dina Ardhiani', kelas: 'platinum', jadwal: 'weekday', tipe: 'PL', tarif: 200000 }];
        return [{ periode: 'P78', gelombang: 'G2', mulai: d(10), berakhir: d(39), cair: d(40), berjalan: true, total: 400000, bayar: null, rincian: r },
                { periode: 'P77', gelombang: 'G2', mulai: d(-10), berakhir: d(19), cair: d(20), berjalan: true, total: 400000, bayar: null, rincian: r },
                { periode: 'P76', gelombang: 'G2', mulai: d(-50), berakhir: d(-21), cair: d(-20), berjalan: false, total: 320000, bayar: null, rincian: [r[0]], koreksi: [{ id: 1, kategori: 'murid_kurang', alasan: 'Zaid (contoh) belum tercantum', jumlah: 120000 }] }]; })()]
  }
};
DATA.guru_kelas_saya.aktif[1].kelas = mk(2, 'x', 'Ziyadah', 'silver').kelas;

const STUB = `window.supabase = { createClient: function () {
  var D = ${JSON.stringify(DATA)};
  var ok = function (d) { return Promise.resolve({ data: d === undefined ? [] : d, error: null }); };
  var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; }, limit: function () { return q; }, gte: function () { return q; }, lte: function () { return q; }, in: function () { return q; }, single: function () { return ok(null); }, maybeSingle: function () { return ok(null); }, then: function (f, r) { return ok([]).then(f, r); } };
  return {
    auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { email: 'guru@x.id' } } } }); }, getUser: function () { return Promise.resolve({ data: { user: { email: 'guru@x.id' } }, error: null }); }, onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; }, signOut: function () { return ok(null); }, updateUser: function () { return ok({}); } },
    rpc: function (n, a) { if (n === 'guru_koreksi_ajukan') window.KIRIM = a; return ok(D[n] !== undefined ? D[n] : []); },
    from: function () { return q; },
    storage: { from: function () { return { upload: function () { return ok({}); }, getPublicUrl: function () { return { data: { publicUrl: '' } }; }, createSignedUrl: function () { return ok({ signedUrl: '' }); } }; } },
    channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {}
  };
} };`;

(async () => {
  const browser = await chromium.launch();
  const lap = [];
  for (const [w, h, nama] of LEBAR) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await ctx.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
    await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: STUB }));
    const page = await ctx.newPage();
    page.on('pageerror', (x) => lap.push(nama + ' galat JS: ' + x.message.slice(0, 140)));
    await page.goto(URL_HALAMAN + '#saya', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      document.body.classList.add('mode-guru');
      document.getElementById('pengajarBox').hidden = false;
      document.getElementById('pbPaket').hidden = true;
      document.getElementById('pengajarNama').textContent = 'Ustadzah Madrika Dinal Haq';
      window.MTO_TAMPILKAN_TAB && window.MTO_TAMPILKAN_TAB('saya');
      window.MTO_GURU_KELAS.init(window.supabase.createClient(), {});
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(KELUAR, nama + '-1-aktif.png'), fullPage: true });
    for (const [tab, label] of [['jadwal', '2-jadwal'], ['mukafaah', '3-mukafaah']]) {
      await page.click('.gk-seg [data-tab="' + tab + '"]');
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(KELUAR, nama + '-' + label + '.png'), fullPage: true });
    }
    // Koreksi murid yang belum tercantum: nama lengkap + nominal wajib, total langsung terlihat.
    const cek = (b, k) => { if (!b) lap.push(nama + ' GAGAL: ' + k); };
    const kartuMk = page.locator('.gk-mk-kartu', { hasText: 'P76' }).first();
    await kartuMk.locator('.gk-mk-item', { hasText: 'Ajukan koreksi' }).click();
    const dlg = page.locator('dialog[open]').last(), kirim = dlg.locator('button', { hasText: 'Kirim ke Finance' });
    await dlg.locator('[name=kategori]').selectOption('murid_kurang');
    await kirim.click(); cek(/nama lengkap/.test(await dlg.innerText()) && !(await page.evaluate(() => window.KIRIM)), 'nama wajib');
    await dlg.locator('[name=murid]').fill('Maryam Nur Aini'); await kirim.click();
    cek(!(await page.evaluate(() => window.KIRIM)), 'nominal wajib');
    await dlg.locator('[name=selisih]').fill('200.000');
    cek(/320\.000 \+ Rp\s?200\.000 = Rp\s?520\.000/.test(await dlg.locator('[data-jumlah]').innerText()), 'total langsung: ' + await dlg.locator('[data-jumlah]').innerText());
    cek(!(await dlg.locator('.gk-salah').isVisible()), 'pesan salah hilang setelah dibetulkan');
    await page.screenshot({ path: path.join(KELUAR, nama + '-5-koreksi.png') });
    await dlg.locator('[name=kategori]').selectOption('tarif_salah'); cek(!(await dlg.locator('[name=murid]').isVisible()), 'nama hanya untuk murid yang belum tercantum');
    await dlg.locator('[name=kategori]').selectOption('belum_masuk'); cek(!(await dlg.locator('[name=selisih]').isVisible()), 'transfer belum masuk tanpa nominal');
    await dlg.locator('[name=kategori]').selectOption('murid_kurang'); await kirim.click(); await page.waitForTimeout(300);
    const k = await page.evaluate(() => window.KIRIM); cek(k && k.p_nama === 'Maryam Nur Aini' && k.p_selisih === 200000, 'terkirim: ' + JSON.stringify(k));
    await page.click('.gk-seg [data-tab="aktif"]');
    await page.waitForTimeout(300);
    await page.click('.gk-kartu [data-aksi="detail"]');
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(KELUAR, nama + '-4-panel.png') });
    const lebarHal = await page.evaluate(() => document.documentElement.scrollWidth);
    if (lebarHal > w + 1) lap.push(nama + ': scroll horizontal ' + lebarHal + ' > ' + w);
    await ctx.close();
  }
  await browser.close();
  console.log(lap.length ? lap.join('\n') : 'Tanpa masalah dasar. Foto di ' + KELUAR);
})();
