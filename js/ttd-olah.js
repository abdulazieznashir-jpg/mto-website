/* Pengolah foto tanda tangan: foto di kertas putih -> PNG transparan, tinta hitam kebiruan, dipotong rapat dan berukuran seragam.
 * Semua berjalan di browser (foto asli tidak dikirim ke mana pun). API:
 *   MTO_TTD.siapkan(fileAtauBlob)        -> Promise<state>   (baca foto, hitung bayangan kertas sekali)
 *   MTO_TTD.hasil(state, kepekatan 0-100) -> {canvas, url}     (atau melempar Error bila tanda tangan tidak terbaca)
 *   MTO_TTD.blob(canvas)                 -> Promise<Blob PNG>
 *   MTO_TTD.dariBlob(blob, kepekatan)    -> Promise<dataURL>   (untuk menampilkan tanda tangan lama yang masih JPEG)
 */
(function () {
  'use strict';
  var KERJA = 1000;            // sisi terpanjang saat diolah
  var TINGGI = 160, LEBAR_MAKS = 520;   // ukuran akhir seragam (ditampilkan lebih kecil di surat)
  var TINTA = [18, 24, 44];

  function muat(blob) {
    return new Promise(function (ok, gagal) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () { URL.revokeObjectURL(u); ok(im); };
      im.onerror = function () { URL.revokeObjectURL(u); gagal(new Error('File bukan foto yang bisa dibaca')); };
      im.src = u;
    });
  }
  /* filter maksimum (menghapus goresan tipis sehingga tersisa kecerahan kertas) */
  function maks(src, w, h, r) {
    var tmp = new Float32Array(w * h), out = new Float32Array(w * h), x, y, k, m, i;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      m = 0; for (k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) { i = src[y * w + k]; if (i > m) m = i; }
      tmp[y * w + x] = m;
    }
    for (x = 0; x < w; x++) for (y = 0; y < h; y++) {
      m = 0; for (k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) { i = tmp[k * w + x]; if (i > m) m = i; }
      out[y * w + x] = m;
    }
    return out;
  }
  /* kaburkan (rata-rata kotak) dengan jumlah kumulatif */
  function kabur(src, w, h, r) {
    var tmp = new Float32Array(w * h), out = new Float32Array(w * h), x, y, s, n, c = new Float64Array(Math.max(w, h) + 1);
    for (y = 0; y < h; y++) {
      c[0] = 0; for (x = 0; x < w; x++) c[x + 1] = c[x] + src[y * w + x];
      for (x = 0; x < w; x++) { var a = Math.max(0, x - r), b = Math.min(w - 1, x + r); tmp[y * w + x] = (c[b + 1] - c[a]) / (b - a + 1); }
    }
    for (x = 0; x < w; x++) {
      c[0] = 0; for (y = 0; y < h; y++) c[y + 1] = c[y] + tmp[y * w + x];
      for (y = 0; y < h; y++) { var a2 = Math.max(0, y - r), b2 = Math.min(h - 1, y + r); out[y * w + x] = (c[b2 + 1] - c[a2]) / (b2 - a2 + 1); }
    }
    return out;
  }

  function siapkan(blob) {
    return muat(blob).then(function (im) {
      var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
      var s = Math.min(1, KERJA / Math.max(iw, ih)), w = Math.max(8, Math.round(iw * s)), h = Math.max(8, Math.round(ih * s));
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);          // foto PNG transparan dianggap kertas putih
      g.drawImage(im, 0, 0, w, h);
      var px = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h), i;
      for (i = 0; i < w * h; i++) L[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
      var sisi = Math.max(w, h);
      var bg = kabur(maks(L, w, h, Math.max(4, Math.round(sisi / 110))), w, h, Math.max(10, Math.round(sisi / 40)));
      /* gelap relatif terhadap kertas di sekitarnya: bayangan dan cahaya tidak merata ikut terhapus */
      var d = new Float32Array(w * h);
      for (i = 0; i < w * h; i++) { var b = Math.max(bg[i], 0.25); d[i] = Math.min(1, Math.max(0, 1 - L[i] / b)); }
      return { w: w, h: h, d: d };
    });
  }

  function lembut(x, a, b) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  function hasil(st, kepekatan) {
    var w = st.w, h = st.h, d = st.d, n = w * h, i, k = Math.min(100, Math.max(0, kepekatan == null ? 50 : kepekatan));
    var t0 = 0.18 - k * 0.0013, t1 = t0 + 0.25;            // makin tebal: makin banyak goresan pucat ikut terbaca
    var a = new Float32Array(n), mx = Math.round(Math.min(w, h) * 0.015), x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (x < mx || y < mx || x >= w - mx || y >= h - mx) continue;   // tepi foto sering ada bayangan meja
      a[y * w + x] = lembut(d[y * w + x], t0, t1);
    }
    /* bersihkan: (1) bercak kecil < 25 piksel, (2) goresan jauh lebih pucat daripada tinta utama (garis bayangan, lipatan kertas) */
    var lab = new Int32Array(n), stack = new Int32Array(n), id = 0, p, sp, px0, py0, dx, dy, q, nx, ny, pk;
    var ukr = [0], puncak = [0];
    for (i = 0; i < n; i++) {
      if (a[i] <= 0.5 || lab[i]) continue;
      id++; sp = 0; stack[sp++] = i; lab[i] = id; ukr[id] = 0; puncak[id] = 0;
      while (sp) {
        p = stack[--sp]; ukr[id]++; if (d[p] > puncak[id]) puncak[id] = d[p];
        px0 = p % w; py0 = (p - px0) / w;
        for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) {
          nx = px0 + dx; ny = py0 + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          q = ny * w + nx; if (!lab[q] && a[q] > 0.5) { lab[q] = id; stack[sp++] = q; }
        }
      }
    }
    var utama = 0, c2;
    for (c2 = 1; c2 <= id; c2++) if (ukr[c2] >= 25 && puncak[c2] > utama) utama = puncak[c2];
    var tahan = new Uint8Array(id + 1);
    for (c2 = 1; c2 <= id; c2++) tahan[c2] = (ukr[c2] >= 25 && puncak[c2] >= utama * 0.45) ? 1 : 0;
    for (i = 0; i < n; i++) if (lab[i] && !tahan[lab[i]]) a[i] = 0;
    /* piksel pinggiran halus hanya dipertahankan bila dekat goresan yang dipertahankan */
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; if (a[i] <= 0 || (lab[i] && tahan[lab[i]])) continue;
      pk = 0;
      for (dy = -2; dy <= 2 && !pk; dy++) for (dx = -2; dx <= 2; dx++) {
        nx = x + dx; ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        q = lab[ny * w + nx]; if (q && tahan[q]) { pk = 1; break; }
      }
      if (!pk) a[i] = 0;
    }
    var x0 = w, y0 = h, x1 = -1, y1 = -1, ink = 0;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (a[y * w + x] > 0.35) { ink++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (ink < 60 || x1 < x0 || y1 < y0) throw new Error('Tanda tangan tidak terbaca. Foto ulang di kertas putih polos dengan cahaya terang, atau geser ke "Tebal".');
    var pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 2;
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    var cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    var kecil = document.createElement('canvas'); kecil.width = cw; kecil.height = ch;
    var kg = kecil.getContext('2d'), img = kg.createImageData(cw, ch), o = 0;
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      var v = a[y * w + x]; img.data[o++] = TINTA[0]; img.data[o++] = TINTA[1]; img.data[o++] = TINTA[2]; img.data[o++] = Math.round(Math.min(1, v * 1.15) * 255);
    }
    kg.putImageData(img, 0, 0);
    var skala = Math.min(TINGGI / ch, LEBAR_MAKS / cw, 2.5);
    var out = document.createElement('canvas'); out.width = Math.max(1, Math.round(cw * skala)); out.height = Math.max(1, Math.round(ch * skala));
    var og = out.getContext('2d'); og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'high';
    og.drawImage(kecil, 0, 0, out.width, out.height);
    return { canvas: out, url: out.toDataURL('image/png') };
  }
  function blob(canvas) {
    return new Promise(function (ok, gagal) { canvas.toBlob(function (b) { b ? ok(b) : gagal(new Error('Gagal membuat gambar tanda tangan')); }, 'image/png'); });
  }
  function dariBlob(b, kepekatan) { return siapkan(b).then(function (st) { return hasil(st, kepekatan).url; }); }

  window.MTO_TTD = { siapkan: siapkan, hasil: hasil, blob: blob, dariBlob: dariBlob };
})();
