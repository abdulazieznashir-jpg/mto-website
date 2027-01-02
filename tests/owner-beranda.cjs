/* Uji tampilan Beranda Owner (gaya Apple). Pakai: NODE_PATH=$(npm root -g) node tests/owner-beranda.cjs <folder> */
const { chromium } = require('./tanpa-tur.cjs'); const path = require('path'); const fs = require('fs');
const KELUAR = process.argv[2] || '/tmp/hq'; fs.mkdirSync(KELUAR, { recursive: true });
const ROOT = path.resolve(__dirname, '..');
const OWNER = (fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8').match(/var OWNER = '([^']+)'/) || [])[1];
const BER = {"hari_ini":"2026-12-17","siklus":{"mulai":"2026-12-10","akhir":"2027-01-09","hari_ke":8,"hari_total":31,"mulai_lalu":"2026-11-10","akhir_lalu":"2026-12-09"},"uang":{"ini":{"omset":8754999,"closing":13,"omset_baru":8754999,"closing_baru":13,"omset_du":0,"closing_du":0},"lalu_sd":{"omset":8221000,"closing":20,"omset_baru":8221000,"omset_du":0},"lalu":{"omset":37279000,"closing":83,"omset_baru":36930000,"omset_du":349000},"target":null,"target_bonus_baru":17000000,"closing_terakhir":"2026-12-17"},"corong":{"lead":86,"lead_lalu_sd":109,"closing_baru":13,"lead_hari_ini":0,"fu_terlambat":186},"kanal":[{"kanal":"iklan","lead":0,"closing":0,"omset":0},{"kanal":"website","lead":83,"closing":10,"omset":7857999},{"kanal":"chat","lead":2,"closing":1,"omset":349000}],"iklan":{"kunjungan_lp":1468,"chat_dari_web":64,"daftar_web":9,"biaya":null},"deal_maker":[{"nama":"Rahadi","email":"r@x","lead":18,"closing":5,"omset_baru":3381999,"omset_du":0,"fu_terlambat":123,"transkrip_at":"2026-11-26T13:30:06+00:00"},{"nama":"Zikri","email":"z@x","lead":17,"closing":0,"omset_baru":0,"omset_du":0,"fu_terlambat":54,"transkrip_at":null},{"nama":"Nuru","email":"n@x","lead":26,"closing":4,"omset_baru":1073000,"omset_du":0,"fu_terlambat":7,"transkrip_at":"2026-11-26T13:30:06+00:00"},{"nama":"Nafa","email":"f@x","lead":25,"closing":3,"omset_baru":3951000,"omset_du":0,"fu_terlambat":2,"transkrip_at":"2026-11-26T13:30:06+00:00"}],"peserta":{"aktif":250,"jeda":0,"keluar_siklus":0,"berakhir_7_hari":0,"berakhir_14_hari":10,"tanpa_guru":23,"daftar_ulang_siklus":0,"pengajar_aktif":49},"absensi":{"pengajar_aktif":49,"pertemuan_7_hari":46,"pengajar_isi_7_hari":6,"terakhir":"2026-12-17T05:00:00+00:00"},"respon_admin":null,"menunggu":[{"urut":2,"kunci":"grup","label":"Peserta lunas lebih dari 3 hari belum masuk grup","tautan":"#murid","tingkat":"tinggi","n":5},{"urut":3,"kunci":"fu","label":"Lead terlambat di-follow up","tautan":null,"tingkat":"tinggi","n":186},{"urut":8,"kunci":"komplain","label":"Komplain atau kasus terbuka","tautan":"#masalah","tingkat":"sedang","n":1},{"urut":10,"kunci":"isu","label":"Masalah sistem yang perlu diperbaiki","tautan":"#masalah","tingkat":"rendah","n":2}]};
const TREN = {"ini":[3557000,3906000,8206000,8206000,8206000,8405999,8405999,8754999],"lalu":[1944000,5977000,5977000,7024000,7024000,7523000,7872000,8221000,8769000,8769000,8769000,9895000,9895000,10095000,10294000,11191000,11788000,14700000,14700000,15548000,36056000,36056000,36056000,36056000,36405000,36405000,36405000,36405000,36405000,37279000]};
const LALU = [1944000,5977000,5977000,7024000,7024000,7523000,7872000,8221000,8769000,8769000,8769000,9895000,9895000,10095000,10294000,11191000,11788000,14700000,14700000,15548000,36056000,36056000,36056000,36056000,36405000,36405000,36405000,36405000,36405000,37279000];
const DMP = (k) => [{nama:'Rahadi',email:'r@x',lead:18*k,closing:5*k,omset_baru:3381999*k,omset_du:0},{nama:'Zikri',email:'z@x',lead:17*k,closing:0,omset_baru:0,omset_du:0},{nama:'Nuru',email:'n@x',lead:26*k,closing:4*k,omset_baru:1073000*k,omset_du:0},{nama:'Nafa',email:'f@x',lead:25*k,closing:3*k,omset_baru:3951000*k,omset_du:0}];
const KAN = [{kanal:'iklan',lead:0,closing:0,omset:0},{kanal:'website',lead:83,closing:10,omset:7857999},{kanal:'chat',lead:2,closing:1,omset:349000}];
function PER(a) {
  const lalu = a.p_mulai === '2026-11-10';
  const ini = lalu ? { omset: 37279000, closing: 83, omset_baru: 36930000, closing_baru: 82, omset_du: 349000, closing_du: 1 } : { omset: 8754999, closing: 13, omset_baru: 8754999, closing_baru: 13, omset_du: 0, closing_du: 0 };
  const n = Math.round((new Date(a.p_akhir) - new Date(a.p_mulai)) / 86400000) + 1;
  const tren = lalu ? LALU : TREN.ini;
  return { rentang: { mulai: a.p_mulai, akhir: a.p_akhir, hari: lalu ? 30 : 8, hari_total: n, berjalan: !lalu && a.p_akhir > '2026-12-17' }, uang: { ini, banding: lalu ? { omset: 20316100, closing: 55, omset_baru: 18578100, closing_baru: 50, omset_du: 1738000, closing_du: 5 } : { omset: 8221000, closing: 20, omset_baru: 8221000, closing_baru: 20, omset_du: 0, closing_du: 0 } },
    corong: { lead: lalu ? 231 : 86, lead_banding: lalu ? 357 : 109, closing_baru: ini.closing_baru }, tren: { ini: tren, banding: LALU.slice(0, tren.length) }, kanal: KAN, iklan: { kunjungan_lp: 587, chat_dari_web: 16, daftar_web: 11 },
    du_ragu: lalu ? { ini: { perkiraan_n: 13, perkiraan_nominal: 3374000, cek_n: 5, cek_nominal: 899000 }, rinci: [{ kepastian: 'perkiraan', alasan: 'Nominal di foto bukti tidak terbaca; diperkirakan dari harga paket yang sama', n: 12, nominal: 3374000 }, { kepastian: 'perkiraan', alasan: 'Nominal di foto bukti tidak terbaca dan paket tidak jelas; tidak bisa diperkirakan', n: 1, nominal: 0 }, { kepastian: 'perlu_cek', alasan: 'Status baru/ulang tidak tertulis di chat admin', n: 4, nominal: 549000 }, { kepastian: 'perlu_cek', alasan: 'Nama peserta tidak tertulis di chat admin', n: 1, nominal: 350000 }] } : { ini: { perkiraan_n: 0, perkiraan_nominal: 0, cek_n: 0, cek_nominal: 0 }, rinci: [] },
    deal_maker: DMP(lalu ? 3 : 1), target: lalu ? null : { omset: 25000000, closing: null }, biaya: { guru_sistem: lalu ? 12145000 : 5000000, guru_sistem_n: lalu ? 20 : 9, paket: { periode: 'P77', periode_n: 1, silver: 129, gold: 38, platinum: 100 }, guru_belum: lalu ? 0 : 5000000, tim_sistem: lalu ? 4000000 : 5000000, rutin: { total: 600000, item: [{ id: 2, nama: 'Langganan A', jumlah: null }, { id: 1, nama: 'Langganan B', jumlah: 300000 }, { id: 3, nama: 'Langganan C', jumlah: 120000 }, { id: 4, nama: 'Langganan D', jumlah: 80000 }, { id: 5, nama: 'Langganan E', jumlah: 50000 }, { id: 6, nama: 'Langganan F', jumlah: 30000 }, { id: 7, nama: 'Langganan G', jumlah: 20000 }] }, manual: (typeof window !== 'undefined' && window.__man) || {} } };
}
const STUB = (OWNER) => `var LALU = ${JSON.stringify(LALU)}, TREN = ${JSON.stringify(TREN)}, KAN = ${JSON.stringify(KAN)}; var DMP = ${DMP.toString()}; var PER = ${PER.toString()}; window.__PER = function (a) { return PER(a); };
window.supabase = { createClient: function () {
  var D = { owner_beranda: ${JSON.stringify(BER)}, owner_beranda_tren: ${JSON.stringify(TREN)} };
  var ok = function (d) { return Promise.resolve({ data: d === undefined ? [] : d, error: null }); };
  var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; }, limit: function () { return q; }, gte: function () { return q; }, lte: function () { return q; }, in: function () { return q; }, single: function () { return ok(null); }, maybeSingle: function () { return ok(null); }, then: function (f, r) { return ok([]).then(f, r); } };
  return { auth: { getSession: function () { return Promise.resolve({ data: { session: { user: { email: '${OWNER}' } } } }); }, getUser: function () { return Promise.resolve({ data: { user: { email: '${OWNER}' } }, error: null }); }, onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; }, signOut: function () { return ok(null); } },
    rpc: function (n, a) { window.__rpc = window.__rpc || []; window.__rpc.push([n, a]); if (n === 'owner_periode') return ok(window.__PER(a)); if (n === 'kas_ringkas') return ok({ mulai: '2026-12-10', akhir: '2027-01-09', hari_ini: '2026-12-17', rekening: [{ id: 1, nama: 'BSI', saldo: 5000000, tanggal: '2026-12-17' }, { id: 2, nama: 'Mandiri', saldo: null, tanggal: null }], ambil: { siklus: 250000, lalu: 0, rinci: [{ id: 1, tanggal: '2026-12-12', jumlah: 250000, rekening: 'BSI', catatan: 'Belanja' }] }, kewajiban: { honor: 1000, tim: 2000, titipan: 3000 } }); if (n === 'owner_kewajiban') return ok({ titipan: 41250000, titipan_orang: 118, habis_orang: 140, lanjut_orang: 86 }); if (n === 'owner_budget_iklan') return ok({ siklus: { mulai: a.p_mulai, berjalan: a.p_mulai === '2026-12-10', hari_ke: 8, hari_total: 31 }, dasar: { mulai: '2026-11-10', akhir: '2026-12-09', omset: 37279000, selesai: true }, persen: 20, budget: 7455800, terpakai: 3579919, persen_terpakai: 48, persen_waktu: 26, sisa: 3875881, sisa_per_hari: 161495, proyeksi: 13872186, status: 'cepat', riwayat: [], roadmap: a.p_mulai === '2026-12-10' ? { omzet: 30000000, leads_iklan: 166, cpl: 45000 } : null, berikut: { mulai: '2027-01-10', budget: 8000000 } }); if (n === 'owner_du_ragu_butir') return ok([{ tanggal: '2026-11-11', jam: '15:47', nama: 'Sarfa', paket: 'Silver', durasi: '1 Bulan', nominal: 199000, perkiraan: null, kepastian: 'perlu_cek', alasan: 'Status baru/ulang tidak tertulis di chat admin', caption: 'Sarfa - SLV - 1 Bulan - PPU', foto: '00002098-PHOTO-2026-11-11-15-47-38.jpg', no_chat: 2098, baris_chat: 2204, pengirim: 'Admin', waktu_chat: '15:47:38' }, { tanggal: '2026-11-12', jam: '05:42', nama: 'Maryam & Ammar', paket: 'Platinum', durasi: '1 Bulan', nominal: null, perkiraan: 450000, kepastian: 'perkiraan', alasan: 'Nominal di foto bukti tidak terbaca', caption: 'Maryam & Ammar - PLT - 1 Bulan - PU', foto: null, no_chat: null }]); if (n === 'owner_biaya_atur') { window.__man = window.__man || {}; if (a.p_jumlah == null) delete window.__man[a.p_kategori]; else window.__man[a.p_kategori] = a.p_jumlah; return ok({}); } return ok(D[n] !== undefined ? D[n] : []); }, from: function () { return q; },
    storage: { from: function () { return { upload: function () { return ok({}); }, getPublicUrl: function () { return { data: { publicUrl: '' } }; }, createSignedUrl: function () { return ok({ signedUrl: '' }); } }; } },
    channel: function () { var c = { on: function () { return c; }, subscribe: function () { return c; } }; return c; }, removeChannel: function () {} };
} };`;
(async () => {
  const br = await chromium.launch(); const lap = [];
  /* Argumen ke-3 (opsional): nama satu layar, supaya semua ukuran bisa dijalankan bersamaan. */
  for (const [w, h, nm] of [[390, 844, 'hp'], [820, 1180, 'tablet'], [1280, 800, 'laptop'], [1536, 864, 'komputer'], [1920, 1080, 'lebar'], [2560, 1300, 'ultra']].filter((x) => !process.argv[3] || x[2] === process.argv[3])) {
    const ctx = await br.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
    await ctx.route(/cdn\.jsdelivr\.net/, (r) => r.fulfill({ contentType: 'application/javascript', body: STUB(OWNER) }));
    const page = await ctx.newPage();
    page.on('pageerror', (x) => lap.push(nm + ' galat JS: ' + x.message.slice(0, 200)));
    await page.goto('file://' + ROOT + '/admin.html#dashboard', { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    /* Jendela panduan menutupi tombol; bukan bagian yang diuji di sini. */
    await page.addStyleTag({ content: 'dialog.tur{display:none!important}' }); await page.evaluate(() => document.querySelectorAll('dialog.tur').forEach((d) => { d.close(); d.remove(); }));
    const info = await page.evaluate(() => {
      const kecil = Array.from(document.querySelectorAll('#obBeranda button:not(#obInfoBtn), #obBeranda a.ob-perhatian, #obBeranda .ob-tint')).filter(e => e.offsetParent && e.getBoundingClientRect().height < 40).map(e => (e.id || e.className) + ':' + Math.round(e.getBoundingClientRect().height));
      const kecilTeks = Array.from(document.querySelectorAll('#obBeranda *')).filter(e => e.children.length === 0 && e.offsetParent && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 13 && !e.closest('svg')).map(e => e.textContent.trim().slice(0, 20) + ':' + getComputedStyle(e).fontSize);
      return { omset: document.getElementById('obOmset').textContent, banding: document.getElementById('obOmsetBanding').textContent, urut: Array.from(document.querySelectorAll('#obBeranda section')).map(x => { const q = x.getBoundingClientRect(); return (x.querySelector('h2') || {}).textContent + ' @' + Math.round(q.left) + ',' + Math.round(q.top) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height); }), lebar: document.documentElement.scrollWidth, gagal: !document.getElementById('obGagal').hidden, muat: document.getElementById('obBeranda').classList.contains('ob-muat'), skel: document.querySelectorAll('#obBeranda .ob-skel').length, grafik: !document.getElementById('obTrenWadah').hidden && !!document.querySelector('#obTren svg path.ob-tren-garis'), target100: (document.querySelector('#obTarget .ob-pct') || {}).textContent, baris: document.querySelectorAll('a.ob-perhatian, button.ob-perhatian').length, barisPanah: document.querySelectorAll('.ob-perhatian .ob-p-panah').length, kecil, kecilTeks, tren: document.getElementById('obTren').getAttribute('aria-label'), target: document.getElementById('obTarget').innerText };
    });
    console.log(nm, JSON.stringify(info));
    if (info.muat || info.skel) lap.push(nm + ': kerangka muat masih tampil');
    if (!info.grafik) lap.push(nm + ': grafik tren tidak tampil');
    if (info.baris !== info.barisPanah) lap.push(nm + ': ada baris perhatian tanpa panah');
    if (await page.isVisible('#obRagu')) lap.push(nm + ': bagian belum pasti tampil padahal kosong');
    if (info.omset !== 'Rp8.754.999') lap.push(nm + ': omset salah ' + info.omset);
    if (info.kecil.length) lap.push(nm + ': target ketuk <40px: ' + info.kecil.join(', '));
    if (info.kecilTeks.length) lap.push(nm + ': teks <13px: ' + info.kecilTeks.slice(0, 8).join(' | '));
    if (info.lebar > w + 1) lap.push(nm + ': scroll horizontal ' + info.lebar);
    await page.screenshot({ path: path.join(KELUAR, nm + '-atas.png') });
    await page.screenshot({ path: path.join(KELUAR, nm + '-penuh.png'), fullPage: true });
    await page.click('#obInfoBtn'); if (await page.isHidden('#obUangCatatan')) lap.push(nm + ': info tidak terbuka'); await page.screenshot({ path: path.join(KELUAR, nm + '-info.png') }); await page.click('#obInfoBtn');
    /* ---- interaksi periode ---- */
    const lbl = async () => page.evaluate(() => ({ judul: document.getElementById('obJudulHero').textContent, omset: document.getElementById('obOmset').textContent, banding: document.getElementById('obOmsetBanding').textContent, stepper: document.getElementById('obStepperTeks').textContent, sub: document.getElementById('obStepperSub').textContent, biaya: Array.from(document.querySelectorAll('#obBiayaDaftar .ob-biaya-baris')).map(e => e.innerText.replace(/\n/g, ' | ')), tumpuk: document.querySelectorAll('#obTumpuk i').length, target: !document.getElementById('obTarget').hidden, jual: document.getElementById('obJudulJual').textContent }));
    await page.click('#obSebelum'); await page.waitForTimeout(900);
    const lalu = await lbl(); console.log(nm, 'LALU', JSON.stringify(lalu));
    if (lalu.omset !== 'Rp37.279.000' || !/siklus sebelumnya/i.test(lalu.judul) || lalu.stepper.indexOf('10 Nov') < 0) lap.push(nm + ': siklus lalu salah ' + JSON.stringify(lalu));
    if (!lalu.biaya.some(x => x.indexOf('Rp12.145.000') >= 0 && x.indexOf('32,6%') >= 0)) lap.push(nm + ': gaji guru siklus lalu tidak tampil benar');
    const ragu = await page.evaluate(() => ({ tampil: !document.getElementById('obRagu').hidden, teks: document.getElementById('obRaguRingkas').textContent, baris: document.querySelectorAll('#obRaguDaftar li').length, lebar: document.documentElement.scrollWidth }));
    console.log(nm, 'RAGU', JSON.stringify(ragu));
    if (!ragu.tampil || ragu.teks.indexOf('13 pendaftaran ulang') < 0 || ragu.teks.indexOf('5 pendaftaran ulang') < 0 || ragu.baris !== 4) lap.push(nm + ': bagian belum pasti salah ' + JSON.stringify(ragu));
    if (ragu.lebar > w + 1) lap.push(nm + ': scroll horizontal di bagian belum pasti');
    await page.evaluate(() => { document.querySelector('.ob-ragu-rinci').open = true; });
    await page.waitForTimeout(500);
    const butir = await page.evaluate(() => Array.from(document.querySelectorAll('#obRaguButir .ob-butir')).map(e => e.textContent));
    console.log(nm, 'BUTIR', JSON.stringify(butir));
    if (butir.length !== 2 || butir[0].indexOf('11 Nov 2026, pukul 15.47') < 0 || butir[0].indexOf('Tulisan admin: Sarfa - SLV') < 0) lap.push(nm + ': rincian per butir salah ' + JSON.stringify(butir));
    /* Satu angka rupiah hanya boleh tampil sekali (rincian yang dilipat dan tabel per orang/sumber tidak dihitung). */
    const dobel = await page.evaluate(() => { const n = {}; Array.from(document.querySelectorAll('#obBeranda b, #obBeranda .ob-b-nilai')).filter(e => e.offsetParent && !e.closest('table, details, #obSaldo, .ob-omset-detail') && /^[−-]?Rp[\d.]{5,}$/.test(e.textContent.trim())).forEach(e => { const t = e.textContent.trim(); n[t] = (n[t] || 0) + 1; }); return Object.keys(n).filter(k => n[k] > 1 && k !== 'Rp0'); });
    const potong = await page.evaluate(() => Array.from(document.querySelectorAll('#obBeranda .ob-tabel-wrap')).filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.scrollWidth + '>' + e.clientWidth)); if (potong.length) lap.push(nm + ': tabel terpotong ' + potong.join(', '));
    if (dobel.length) lap.push(nm + ': angka tampil dobel: ' + dobel.join(', '));
    await page.evaluate(() => { document.querySelector('.ob-ragu-rinci').open = false; window.scrollTo(0, 0); });
    await page.screenshot({ path: path.join(KELUAR, nm + '-lalu.png'), fullPage: true });
    await page.click('#obBiayaDaftar .ob-biaya-baris:nth-of-type(2)'); await page.fill('.ob-biaya-form input', '7500000'); await page.click('.ob-biaya-form button[type=submit]'); await page.waitForTimeout(900);
    /* Laba = 8.754.999 - 5.000.000 - 7.500.000 (manual) - 600.000 (siklus berjalan) atau 37.279.000 - 12.145.000 - 7.500.000 - 600.000 */
    const laba = await page.evaluate(() => ({ t: document.getElementById('obLaba').textContent, k: document.getElementById('obLabaKet').textContent, pil: document.body.textContent.indexOf('Sementara') }));
    if (['−Rp4.345.001', 'Rp17.034.000'].indexOf(laba.t) < 0) lap.push(nm + ': laba salah ' + JSON.stringify(laba));
    await page.click('#obBiayaDaftar .ob-biaya-baris:nth-of-type(4)'); await page.screenshot({ path: path.join(KELUAR, nm + '-rutin.png'), fullPage: true });
    await page.fill('.ob-biaya-form input >> nth=0', '350000'); await page.click('.ob-biaya-form button[type=submit]'); await page.waitForTimeout(600);
    const rut = await page.evaluate(() => JSON.stringify(window.__rpc.filter((x) => x[0] === 'owner_rutin_atur'))); if ((rut.match(/owner_rutin_atur/g) || []).length !== 1 || rut.indexOf('"p_id":2') < 0 || rut.indexOf('350000') < 0) lap.push(nm + ': simpan biaya rutin salah ' + rut);
    const man = await page.evaluate(() => JSON.stringify(window.__man)); if (man.indexOf('7500000') < 0) lap.push(nm + ': simpan biaya gagal ' + man);
    const setelah = await lbl(); console.log(nm, 'BIAYA', JSON.stringify(setelah.biaya)); if (!setelah.biaya.some(x => x.indexOf('Rp7.500.000') >= 0)) lap.push(nm + ': biaya tim tidak tampil setelah simpan');
    await page.click('#obSeg [data-p="7"]'); await page.waitForTimeout(700);
    const t7 = await lbl(); console.log(nm, '7HARI', JSON.stringify({ j: t7.judul, o: t7.omset, s: t7.stepper, t: t7.target, b: t7.biaya.length })); if (!/7 hari/.test(t7.judul)) lap.push(nm + ': mode 7 hari salah');
    await page.click('#obSeg [data-p="kustom"]'); await page.fill('#obDari', '2026-12-01'); await page.fill('#obSampai', '2026-12-15'); await page.click('#obTerapkan'); await page.waitForTimeout(700);
    const kk = await lbl(); console.log(nm, 'KUSTOM', JSON.stringify({ j: kk.judul, jual: kk.jual })); if (!/periode/i.test(kk.judul)) lap.push(nm + ': mode kustom salah');
    await page.screenshot({ path: path.join(KELUAR, nm + '-kustom.png') });
    await page.click('#obSeg [data-p="siklus"]'); await page.waitForTimeout(600);
    if (info.lebar > w + 1) lap.push(nm + ': scroll horizontal ' + info.lebar);
    await page.click('.ob-perhatian:nth-of-type(2)'); await page.waitForTimeout(700);
    await ctx.close();
  }
  await br.close(); console.log(lap.length ? lap.join('\n') : 'Tanpa masalah dasar');
})();
