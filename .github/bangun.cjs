/* Langkah siap-unggah (dijalankan GitHub Actions sebelum FTP; tidak mengubah berkas di repo).
 * Tujuan: berkas CSS/JS boleh disimpan lama di browser tanpa risiko tampilan lama.
 * Cara: nama berkas diberi sidik jari isinya (js/main.js -> js/main.h-1a2b3c4d5e.js). Isi berubah = nama berubah = browser pasti mengambil yang baru.
 *   - Semua rujukan "css/..." dan "js/..." di HTML dan JS diganti ke nama bersidik jari.
 *   - CSS dan JS besar yang tertulis di dalam admin.html dipindah ke berkas sendiri, supaya tidak diunduh ulang setiap halaman dibuka.
 *   - Berkas dengan nama asli tetap ikut diunggah (cadangan; lihat .htaccess).
 * Pakai: node .github/bangun.cjs <folder-repo> <folder-aset> <folder-html>
 * HTML dipisah supaya diunggah PALING AKHIR, setelah semua berkas yang dirujuknya sudah ada di server. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [asal, keAset, keHtml] = process.argv.slice(2);
if (!asal || !keAset || !keHtml) { console.error('Pakai: node bangun.cjs <repo> <aset> <html>'); process.exit(2); }

const LEWATI = /^(\.git|\.github|node_modules|supabase|tests|design|graphify-out|\.cpanel\.yml)(\/|$)|\.md$|(^|\/)\.git/;
const KELUARKAN = ['admin.html'];      // halaman yang CSS/JS dalamnya dipindah keluar
const BATAS = 8000;                    // hanya blok di atas ukuran ini
const RUJUK = /(["'])((?:\/|\.\.\/)?)((?:js|css)\/[\w./-]+\.(?:js|css))(?:\?v=[\w.-]*)?\1/g;

const berkas = [];
(function jalan(d) {
  for (const n of fs.readdirSync(path.join(asal, d))) {
    const r = d ? d + '/' + n : n;
    if (LEWATI.test(r) || path.resolve(asal, r) === path.resolve(keAset) || path.resolve(asal, r) === path.resolve(keHtml)) continue;
    if (fs.statSync(path.join(asal, r)).isDirectory()) jalan(r); else berkas.push(r);
  }
})('');

const ada = new Set(berkas), jadi = new Map(), proses = new Set(), baru = new Map();
const baca = r => fs.readFileSync(path.join(asal, r), 'utf8');
function catat(r, isi) {
  const sidik = crypto.createHash('sha256').update(isi).digest('hex').slice(0, 10);
  const nama = r.replace(/\.(js|css)$/, '.h-' + sidik + '.$1');
  baru.set(nama, isi);
  if (!ada.has(r)) baru.set(r, isi); // berkas hasil pindahan dari admin.html: nama polosnya juga harus ada sebagai cadangan .htaccess
  return nama;
}
/* Nama bersidik jari untuk satu aset. Rujukan di dalamnya diganti dulu, supaya perubahan anak ikut mengubah nama induk. */
function namaBaru(r) {
  if (jadi.has(r)) return jadi.get(r);
  if (!ada.has(r) || proses.has(r)) return null;
  proses.add(r);
  const nama = catat(r, r.endsWith('.js') ? ganti(baca(r)) : baca(r));
  proses.delete(r);
  jadi.set(r, nama);
  return nama;
}
function ganti(isi) {
  return isi.replace(RUJUK, (utuh, kutip, awal, r) => { const n = namaBaru(r); return n ? kutip + awal + n + kutip : utuh; });
}
function keluarkan(hal, isi) {
  const dasar = hal.replace(/\.html$/, '');
  let no = 0;
  return isi.replace(/<(style|script)([^>]*)>([\s\S]*?)<\/\1>/g, (utuh, tag, atr, dalam) => {
    if (dalam.length < BATAS || /\b(src|type)\s*=/.test(atr)) return utuh;
    no += 1;
    if (tag === 'style') {
      if (/url\(|@import/.test(dalam)) throw new Error(hal + ': CSS memakai url()/@import, alamatnya akan salah bila dipindah.');
      return '<link rel="stylesheet"' + atr + ' href="' + catat('css/' + dasar + '-dalam-' + no + '.css', dalam) + '">';
    }
    if (atr.trim()) throw new Error(hal + ': <script> besar beratribut tidak dikenal:' + atr);
    return '<script src="' + catat('js/' + dasar + '-dalam-' + no + '.js', dalam) + '"></script>';
  });
}
function tulis(akar, r, isi) {
  const t = path.join(akar, r);
  fs.mkdirSync(path.dirname(t), { recursive: true });
  fs.writeFileSync(t, isi);
}

/* Kode yang mencari nama berkas .js sendiri lewat pola (mis. /js\/nama\.js/) akan gagal setelah namanya diberi sidik jari. */
for (const r of berkas.filter(n => n.endsWith('.js') || n.endsWith('.html'))) {
  const m = baca(r).match(/js\\\/[\w-]+\\\.js/);
  if (m) throw new Error(r + ': pola ' + m[0] + ' tidak cocok dengan nama bersidik jari. Pakai js\\/nama[^\\/]*$');
}
for (const d of [keAset, keHtml]) { if (fs.existsSync(d) && fs.readdirSync(d).length) throw new Error('Folder tujuan harus kosong: ' + d); fs.mkdirSync(d, { recursive: true }); }
let jumlahHtml = 0;
for (const r of berkas) {
  if (r.endsWith('.html')) {
    let isi = ganti(baca(r));
    if (KELUARKAN.includes(r)) isi = keluarkan(r, isi);
    tulis(keHtml, r, isi); jumlahHtml += 1;
  } else tulis(keAset, r, fs.readFileSync(path.join(asal, r)));
}
for (const [r, isi] of baru) tulis(keAset, r, isi);

/* Pemeriksaan akhir: setiap rujukan bersidik jari harus benar-benar ada. Gagal = tidak jadi diunggah. */
const semua = [];
(function jalan(d) { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) jalan(p); else if (/\.(html|js)$/.test(n)) semua.push(p); } })(keHtml);
for (const p of [...semua, ...[...baru.keys()].filter(n => n.endsWith('.js')).map(n => path.join(keAset, n))]) {
  for (const m of fs.readFileSync(p, 'utf8').matchAll(/["'](?:\/|\.\.\/)?((?:js|css)\/[\w./-]+\.h-[0-9a-f]{10}\.(?:js|css))["']/g)) {
    if (!fs.existsSync(path.join(keAset, m[1]))) throw new Error(p + ' merujuk berkas yang tidak ada: ' + m[1]);
  }
}
if (jumlahHtml < 5 || baru.size < 5 || !fs.existsSync(path.join(keAset, '.htaccess'))) throw new Error('Hasil tidak wajar: ' + jumlahHtml + ' HTML, ' + baru.size + ' aset.');
console.log('Siap: ' + jumlahHtml + ' halaman, ' + baru.size + ' berkas bersidik jari, ' + berkas.length + ' berkas sumber.');
