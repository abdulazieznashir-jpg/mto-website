/* Uji panel HRD: nama di kiri atas, kartu absen fleksibel dalam beberapa keadaan, daftar tugas.
   Pakai: NODE_PATH=$(npm root -g) node tests/hrd-panel.cjs <folder-keluaran> */
const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/hrd-panel'; fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const LEBAR = [[390, 844, 'hp'], [820, 1180, 'tablet'], [1280, 900, 'pc']];
function iso(menit) { return new Date(Date.now() + menit * 60000).toISOString(); }
function jam(menit) { const w = new Date(Date.now() + menit * 60000 + 7 * 3600000); return ('0' + w.getUTCHours()).slice(-2) + ':' + ('0' + w.getUTCMinutes()).slice(-2); }
const KEADAAN = {
  belum: { absen: null, rencana: null },
  tunggu: { absen: null, rencana: { mulai: jam(25), selesai: jam(265), buka_at: iso(25), tutup_at: iso(30) } },
  buka: { absen: null, rencana: { mulai: jam(-2), selesai: jam(238), buka_at: iso(-2), tutup_at: iso(3) } },
  lewat: { absen: null, rencana: { mulai: jam(-40), selesai: jam(200), buka_at: iso(-40), tutup_at: iso(-35) } },
  kerja: { absen: { masuk_at: iso(-95), pulang_at: null, jadwal_pulang: jam(145) }, rencana: { mulai: jam(-95), selesai: jam(145), buka_at: iso(-95), tutup_at: iso(-90) } },
};
const TUGAS = [
  { id: 19, nama: 'Cari guru IKHWAN (target guru ready malam ≥ 15)', siklus: 'harian', waktu: 'Malam', keterangan: 'Cek pelamar ikhwan', status: null },
  { id: 75, nama: 'Cek dan isi presensi pengajar', siklus: 'harian', waktu: 'Pagi', status: 'On Progress', rencana_mulai: iso(-30), rencana_selesai: iso(30) },
  { id: 76, nama: 'Pantau grup halaqah dan periksa laporan pengajar', siklus: 'harian', waktu: 'Siang', rencana_mulai: iso(60), rencana_selesai: iso(120) },
  { id: 53, nama: 'QC mingguan laporan guru', siklus: 'mingguan', status: 'Done', selesai_at: iso(-10) },
  { id: 74, nama: 'Respons komplain maksimal 1x24 jam', siklus: 'insidental' },
];
function stub(k, email) {
  const st = { staf: { email, nama: 'Ustadz Fauzan', peran: 'hrd', fleksibel: true }, owner: false, tanggal: '2026-12-17', sekarang: new Date().toISOString(), absen: k.absen, rencana: k.rencana };
  return `window.supabase = { createClient: function () {
  var D = { absen_status_saya: ${JSON.stringify(st)}, tugas_saya: { tugas: ${JSON.stringify(TUGAS)} }, hrd_izin: true, hrd_daftar_lamaran: [], ks_saya: { dokumen: [] }, akses_saya: [{kunci:'guru',label:'Pengajar',url:'profil.html'},{kunci:'hrd',label:'HRD',url:'hrd.html'}] };
  var ok = function (d) { return Promise.resolve({ data: d === undefined ? [] : d, error: null }); };
  return { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { email: '${email}' } } } }); }, onAuthStateChange: function () {}, signOut: function () { return ok({}); } },
    rpc: function (n) { return ok(D[n] !== undefined ? D[n] : []); }, from: function () { return { select: function(){return this;}, then: function(f){ return ok([]).then(f);} }; },
    channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {} };
} };`;
}
(async () => {
  const browser = await chromium.launch(); const lap = [];
  for (const [kn, k] of Object.entries(KEADAAN)) for (const [w, h, nama] of LEBAR) {
    if (kn !== 'buka' && nama === 'tablet') continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
    await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: stub(k, 'fauzanzuh4@gmail.com') }));
    const page = await ctx.newPage();
    page.on('pageerror', (x) => lap.push(kn + '/' + nama + ' galat JS: ' + x.message.slice(0, 140)));
    await page.goto('file://' + ROOT + '/hrd.html', { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => ({ nama: document.getElementById('hpNama').textContent, kartu: document.getElementById('hpAbsen').innerText.replace(/\n+/g, ' | '), tombol: Array.from(document.querySelectorAll('#hpAbsen button')).map(b => b.textContent + (b.disabled ? '(mati)' : '(aktif)')), lebar: document.documentElement.scrollWidth }));
    console.log(kn + '/' + nama, JSON.stringify(info));
    if (info.lebar > w + 1) lap.push(kn + '/' + nama + ': scroll horizontal');
    if (info.nama !== 'Ustadz Fauzan') lap.push(kn + '/' + nama + ': nama salah ' + info.nama);
    await page.screenshot({ path: path.join(KELUAR, `${kn}-${nama}.png`), fullPage: true });
    await ctx.close();
  }
  await browser.close();
  console.log(lap.length ? lap.join('\n') : 'Tanpa masalah dasar. Foto di ' + KELUAR);
})();
