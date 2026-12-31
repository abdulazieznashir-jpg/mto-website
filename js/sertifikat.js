/* Sertifikat hafalan per juz: menggambar, mengunduh (gambar/PDF), dan membagikan. Digambar di HP pemakai, jadi langsung jadi.
 * Data dari RPC guru_sertifikat_buat / sertifikat_ambil (supabase/migrations/20270101090000_sertifikat_juz.sql).
 * Mengubah desain: fungsi latar() dan gambar(). Tanda tangan datang dari database, jangan disimpan sebagai berkas di website. */
(function () {
  'use strict';
  var W = 2480, H = 1754, PENDIRI = 'Ustadz Abdul Aziez Nashir', ALAMAT = 'https://mahkotatahfizh.com/cek-sertifikat?k=';
  var DASAR = (document.currentScript && document.currentScript.src || '').replace(/js\/sertifikat\.js.*$/, '');
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var FONT = '"Inter Sertifikat", Inter, "Helvetica Neue", Arial, sans-serif';
  var bahan = null;

  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function tombol(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', klik); return b; }
  function tanggal(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? Number(p[2]) + ' ' + BULAN[Number(p[1]) - 1] + ' ' + p[0] : ''; }
  function muatGambar(src) { return new Promise(function (ya, gagal) { var i = new Image(); i.onload = function () { ya(i); }; i.onerror = function () { gagal(new Error('Gambar sertifikat belum bisa dimuat. Periksa internet, lalu coba lagi.')); }; i.src = src; }); }
  function muatSkrip(src) { return new Promise(function (ya, gagal) { var s = document.createElement('script'); s.src = src; s.onload = ya; s.onerror = function () { s.remove(); gagal(new Error('Pembuat QR belum bisa dimuat. Periksa internet, lalu coba lagi.')); }; document.head.appendChild(s); }); }
  /* Dimuat sekali. Bila gagal, percobaan berikutnya memuat ulang. */
  function siapkan() {
    if (!bahan) {
      bahan = Promise.all([
        muatGambar(DASAR + 'img/sertifikat-logo.png'),
        window.qrcode ? null : muatSkrip(DASAR + 'js/qrcode.min.js?v=1'),
        Promise.all([400, 500, 700].map(function (b) {
          var f = new FontFace('Inter Sertifikat', 'url(' + DASAR + 'fonts/inter-latin-' + b + '-normal.woff2)', { weight: String(b) });
          return f.load().then(function (x) { document.fonts.add(x); }, function () { /* huruf cadangan tetap terbaca */ });
        }))
      ]).then(function (r) { return { logo: r[0], latar: latar() }; });
      bahan.catch(function () { bahan = null; });
    }
    return bahan;
  }

  function latar() {
    var b = document.createElement('canvas'); b.width = W; b.height = H;
    var x = b.getContext('2d'), g = x.createLinearGradient(0, 0, W, H);
    ['#8a6a35', '#d9b978', '#a98345', '#e6cd97', '#8a6a35'].forEach(function (k, i) { g.addColorStop(i / 4, k); });
    x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#fffdf8'; x.fillRect(52, 52, W - 104, H - 104);
    x.save(); x.beginPath(); x.rect(52, 52, W - 104, H - 104); x.clip();
    function mandala(X, Y, R, a) {
      x.save(); x.translate(X, Y); x.strokeStyle = '#b8925a'; x.globalAlpha = a; x.lineWidth = 2.6;
      [[1, 16, .2], [.8, 16, .24], [.6, 16, .3], [.42, 8, .4], [.26, 8, .45]].forEach(function (v, j) {
        var k = v[0], n = v[1], l = v[2], r0 = R * k * (1 - l * 1.5);
        for (var i = 0; i < n; i++) {
          x.save(); x.rotate((i + (j % 2) / 2) * 2 * Math.PI / n);
          [1, .72, .42].forEach(function (s) {
            var r1 = r0 + (R * k - r0) * s, w = R * k * Math.PI / n * .95 * s, m = r0 + (r1 - r0) * .5;
            x.beginPath(); x.moveTo(r0, 0); x.bezierCurveTo(m, -w, m + (r1 - m) * .4, -w * .8, r1, 0); x.bezierCurveTo(m + (r1 - m) * .4, w * .8, m, w, r0, 0); x.stroke();
          });
          x.beginPath(); x.arc(r0 * .97, 0, R * .012, 0, 7); x.stroke(); x.restore();
        }
      });
      x.restore();
    }
    mandala(52, 52, 560, .55); mandala(W - 52, 52, 560, .55); mandala(52, H - 52, 400, .3); mandala(W - 52, H - 52, 400, .3); x.restore();
    x.strokeStyle = '#c6a15b'; x.lineWidth = 3; x.strokeRect(84, 84, W - 168, H - 168);
    return b;
  }

  /* d = {nomor, kode, nama, juz, predikat, guru, tanggal, ttd_founder, ttd_guru, contoh}. Hasil: Promise<canvas> */
  function gambar(d) {
    return Promise.all([siapkan(), d.ttd_founder ? muatGambar(d.ttd_founder) : null, d.ttd_guru ? muatGambar(d.ttd_guru) : null]).then(function (r) {
      var c = document.createElement('canvas'), x, g; c.width = W; c.height = H; x = c.getContext('2d');
      function huruf(tebal, besar) { return tebal + ' ' + besar + 'px ' + FONT; }
      function teks(s, X, y, tebal, besar, warna, jarak, maks) {
        x.fillStyle = warna; if ('letterSpacing' in x) x.letterSpacing = (jarak || 0) + 'px';
        x.font = huruf(tebal, besar);
        while (maks && besar > 24 && x.measureText(s).width > maks) { besar -= 2; x.font = huruf(tebal, besar); }
        x.fillText(s, X, y);
      }
      x.drawImage(r[0].latar, 0, 0); x.textAlign = 'center';
      x.drawImage(r[0].logo, W / 2 - 290, 125, 580, 199);
      x.textAlign = 'left'; teks('Tahfizh  Online', 1096, 312, 400, 30, '#231f20', 5.5); x.textAlign = 'center';
      g = x.createLinearGradient(W / 2 - 420, 0, W / 2 + 420, 0);
      ['#a87b3b', '#d8ae6b', '#9a6f33', '#d8ae6b', '#a87b3b'].forEach(function (k, i) { g.addColorStop(i / 4, k); });
      var t = W / 2, lunak = '#5b5144', tua = '#1f1a14';
      teks('Sertifikat', t, 490, 700, 168, g, -3);
      teks('No. ' + d.nomor, t, 556, 500, 32, '#7a6a52', 2);
      teks('Diberikan kepada', t, 645, 400, 38, lunak);
      teks(d.nama, t, 760, 700, 100, tua, 0, 1500);
      x.strokeStyle = '#c6a15b'; x.lineWidth = 3; x.beginPath(); x.moveTo(t - 330, 800); x.lineTo(t + 330, 800); x.stroke();
      teks('Alhamdulillah, telah menyelesaikan dan lulus ujian hafalan Al-Qur\u2019an', t, 876, 400, 38, '#2b2620');
      teks('JUZ ' + d.juz, t, 990, 700, 96, '#8a6327', 2);
      teks('dengan predikat', t, 1060, 400, 36, lunak);
      teks(String(d.predikat).toUpperCase(), t, 1138, 700, 60, tua, 2);
      teks('Semoga Allah memberikan kemudahan dan kekuatan', t, 1222, 400, 34, lunak);
      teks('untuk menjaga hafalan yang telah Dia karuniakan.', t, 1268, 400, 34, lunak);
      teks('Yogyakarta, ' + tanggal(d.tanggal), t, 1352, 500, 36, '#2b2620');
      function ttd(X, jabatan, nama, img) {
        teks(jabatan, X, 1412, 400, 34, lunak);
        x.strokeStyle = '#9b8d78'; x.lineWidth = 2; x.beginPath(); x.moveTo(X - 230, 1575); x.lineTo(X + 230, 1575); x.stroke();
        if (img) { var s = Math.min(330 / img.width, 150 / img.height); x.imageSmoothingQuality = 'high'; x.drawImage(img, X - img.width * s / 2, 1500 - img.height * s / 2 + 4, img.width * s, img.height * s); }
        else if (d.contoh) teks('(tanda tangan)', X, 1520, 400, 26, '#b3a68f');
        teks(nama, X, 1622, 700, 36, tua, 0, 620);
      }
      ttd(640, 'Founder', PENDIRI, r[1]); ttd(W - 640, 'Pembimbing', d.guru, r[2]);
      var q = window.qrcode(0, 'M'); q.addData(ALAMAT + (d.kode || 'contoh')); q.make();
      var n = q.getModuleCount(), u = Math.floor(174 / n), sisi = u * n, qx = Math.round(t - sisi / 2), qy = 1406;
      x.fillStyle = '#111'; for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect(qx + j * u, qy + i * u, u, u);
      teks('Pindai untuk cek keaslian', t, 1622, 400, 26, lunak);
      if (d.contoh) { x.save(); x.translate(t, H / 2); x.rotate(-.5); teks('CONTOH', 0, 110, 700, 330, 'rgba(150,60,40,.12)'); x.restore(); }
      return c;
    });
  }
  function keBlob(c) { return new Promise(function (ya, gagal) { c.toBlob(function (b) { if (b) ya(b); else gagal(new Error('Sertifikat gagal dibuat. Tutup aplikasi lain, lalu coba lagi.')); }, 'image/jpeg', .92); }); }
  /* PDF satu halaman A4 mendatar berisi gambar JPEG; cukup untuk dicetak tanpa pustaka tambahan. */
  function pdf(jpg) {
    var bagian = [], posisi = [], panjang = 0, e = new TextEncoder();
    function tulis(s) { var b = typeof s === 'string' ? e.encode(s) : s; bagian.push(b); panjang += b.length; }
    function obj(n, s) { posisi[n] = panjang; tulis(n + ' 0 obj\n' + s); }
    var isi = 'q 841.89 0 0 595.28 0 0 cm /G Do Q';
    tulis('%PDF-1.4\n');
    obj(1, '<</Type/Catalog/Pages 2 0 R>>\nendobj\n'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n');
    obj(3, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 841.89 595.28]/Resources<</XObject<</G 4 0 R>>>>/Contents 5 0 R>>\nendobj\n');
    obj(4, '<</Type/XObject/Subtype/Image/Width ' + W + '/Height ' + H + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>\nstream\n'); tulis(jpg); tulis('\nendstream\nendobj\n');
    obj(5, '<</Length ' + isi.length + '>>\nstream\n' + isi + '\nendstream\nendobj\n');
    var awal = panjang;
    tulis('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(function (n) { return ('000000000' + posisi[n]).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' + awal + '\n%%EOF');
    return new Blob(bagian, { type: 'application/pdf' });
  }
  function namaBerkas(d) { return (d.nomor + '_' + d.nama).replace(/[^\w.-]+/g, '-'); }
  function simpan(blob, nama) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = nama;
    a.click(); /* sengaja tidak dipasang di halaman: pemandu latihan menahan semua klik di luar tombol yang disorot */
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
  }
  function pesan(d) { return 'Alhamdulillah, selamat kepada ' + d.nama + ' yang telah lulus ujian hafalan Juz ' + d.juz + ' dengan predikat ' + d.predikat + '. Semoga Allah menjaga hafalannya.' + (d.kode ? '\n\nCek keaslian sertifikat: ' + ALAMAT + d.kode : ''); }

  function gaya() {
    if (document.getElementById('srtGaya')) return;
    var s = el('style', '', '.srt{width:min(680px,100vw);max-width:100vw;max-height:92dvh;box-sizing:border-box;margin:auto auto 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));border:0;border-radius:24px 24px 0 0;background:#fff;color:#1d1d1f;font-family:-apple-system,BlinkMacSystemFont,Inter,system-ui,sans-serif;overflow:auto}' +
      '@media(min-width:700px){.srt{margin:auto;border-radius:24px;padding:24px}}.srt::backdrop{background:rgba(0,0,0,.45)}.srt h2{margin:0 0 4px;font-size:20px}.srt p{margin:0 0 12px;font-size:14.5px;line-height:1.45;color:#55555a}.srt [hidden]{display:none!important}' +
      '.srt img{display:block;width:100%;height:auto;aspect-ratio:2480/1754;border-radius:10px;background:#f2f2f7;margin:0 0 14px}.srt-aksi{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
      '.srt button,.srt-murid button{font-family:inherit;font-size:15px;font-weight:600;line-height:1.2;min-height:46px;padding:0 14px;border-radius:14px;border:0;background:#f2f2f7;color:#1d1d1f;cursor:pointer}.srt button:disabled{opacity:.55}.srt .srt-utama{background:#1f6b45;color:#fff;grid-column:1/-1}' +
      '.srt .srt-lebar{grid-column:1/-1}.srt button:focus-visible,.srt input:focus-visible,.srt-murid button:focus-visible{outline:3px solid #0a5fc4;outline-offset:2px}.srt .srt-salah{color:#a3231a;font-weight:600}' +
      '.srt input{box-sizing:border-box;width:100%;min-height:46px;font-size:16px;font-family:inherit;padding:0 14px;border:1px solid #c7c7cc;border-radius:12px;margin:0 0 10px}' +
      '.srt-baris{padding:14px 0;border-top:1px solid #e5e5ea}.srt-baris b{display:block;font-size:16px}.srt-baris small{display:block;margin:2px 0 10px;font-size:13.5px;color:#55555a;line-height:1.45}.srt-baris.batal b{text-decoration:line-through}.srt-merah{color:#a3231a!important}' +
      '.srt-murid{display:grid;gap:8px;margin:0 0 14px}.srt-murid button{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;background:#f6eedc;color:#5c4513;text-align:left}');
    s.id = 'srtGaya'; document.head.appendChild(s);
  }
  function dialog(judul) {
    gaya();
    var d = el('dialog', 'srt'); d.setAttribute('aria-label', judul); d.appendChild(el('h2', '', judul));
    d.addEventListener('close', function () { d.remove(); });
    document.body.appendChild(d); d.showModal(); return d;
  }

  /* Layar hasil: pratinjau lalu unduh / kirim. opsi.wa(teks) mengembalikan tautan WhatsApp murid. */
  function lihat(d, opsi) {
    opsi = opsi || {};
    var dlg = dialog(opsi.judul || 'Sertifikat siap'), ket = el('p', '', d.contoh ? 'Ini contoh latihan. Sertifikat asli punya nomor, tanda tangan, dan tanpa tulisan CONTOH.' : 'Nomor ' + d.nomor + '. Sudah tersimpan, bisa diunduh lagi kapan saja.');
    var img = el('img'), salah = el('p', 'srt-salah'), aksi = el('div', 'srt-aksi'), jpg = null, url = '';
    img.alt = 'Sertifikat ' + d.nama + ', Juz ' + d.juz + ', predikat ' + d.predikat; salah.hidden = true; salah.setAttribute('role', 'alert');
    function terunduh() { API.diunduh = true; if (d.contoh) window.dispatchEvent(new CustomEvent('mto:aksi')); }
    var bGambar = tombol('srt-utama srt-unduh', 'Unduh sertifikat', function () { simpan(jpg, namaBerkas(d) + '.jpg'); terunduh(); });
    var bPdf = tombol('', 'Unduh PDF', function () { jpg.arrayBuffer().then(function (b) { simpan(pdf(new Uint8Array(b)), namaBerkas(d) + '.pdf'); terunduh(); }); });
    var bKirim = tombol('', 'Kirim WhatsApp', function () {
      var f = new File([jpg], namaBerkas(d) + '.jpg', { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], text: pesan(d) }).catch(function (e) { if (e.name !== 'AbortError') { salah.textContent = 'Belum bisa dibagikan. Tekan "Unduh sertifikat", lalu kirim dari galeri.'; salah.hidden = false; } }); return; }
      /* Tautan WhatsApp tidak bisa membawa gambar: gambar diunduh dulu, lalu dilampirkan sendiri. */
      window.open((opsi.wa && opsi.wa(pesan(d))) || 'https://wa.me/?text=' + encodeURIComponent(pesan(d)), '_blank', 'noopener');
      simpan(jpg, namaBerkas(d) + '.jpg'); salah.textContent = 'Gambar sudah diunduh. Lampirkan di chat WhatsApp yang terbuka.'; salah.hidden = false;
    });
    var semua = [bGambar, bPdf].concat(d.contoh ? [] : [bKirim]);
    semua.forEach(function (b) { b.disabled = true; aksi.appendChild(b); });
    aksi.appendChild(tombol(d.contoh ? '' : 'srt-lebar', 'Tutup', function () { dlg.close(); }));
    dlg.append(ket, img, salah, aksi);
    dlg.addEventListener('close', function () { if (url) URL.revokeObjectURL(url); if (opsi.tutup) opsi.tutup(); });
    return gambar(d).then(keBlob).then(function (b) { jpg = b; url = URL.createObjectURL(b); img.src = url; semua.forEach(function (x) { x.disabled = false; }); })
      .catch(function (e) { salah.textContent = e.message + (d.contoh ? '' : ' Sertifikatnya sudah tersimpan.'); salah.hidden = false; });
  }
  function ambil(sb, id) { return sb.rpc('sertifikat_ambil', { p_id: id }).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; }); }

  /* Kotak tanda tangan: digambar dengan jari. hasil() = data PNG, atau '' bila masih kosong. */
  function kotakTtd(kanvas) {
    var x = kanvas.getContext('2d'), tekan = false, ada = 0, akhir = null;
    function titik(e) { var r = kanvas.getBoundingClientRect(); return [(e.clientX - r.left) * kanvas.width / r.width, (e.clientY - r.top) * kanvas.height / r.height]; }
    x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#141414'; kanvas.style.touchAction = 'none';
    kanvas.addEventListener('pointerdown', function (e) { e.preventDefault(); tekan = true; akhir = titik(e); try { kanvas.setPointerCapture(e.pointerId); } catch (er) { /* abaikan */ } });
    kanvas.addEventListener('pointermove', function (e) { if (!tekan) return; var p = titik(e); x.beginPath(); x.moveTo(akhir[0], akhir[1]); x.lineTo(p[0], p[1]); x.stroke(); ada += Math.hypot(p[0] - akhir[0], p[1] - akhir[1]); akhir = p; });
    ['pointerup', 'pointercancel'].forEach(function (n) { kanvas.addEventListener(n, function () { tekan = false; }); });
    return {
      hapus: function () { x.clearRect(0, 0, kanvas.width, kanvas.height); ada = 0; },
      hasil: function () {
        if (ada < 80) return ''; /* satu titik atau garis pendek bukan tanda tangan */
        var w = kanvas.width, h = kanvas.height, p = x.getImageData(0, 0, w, h).data, a = w, b = h, c = 0, d = 0;
        for (var i = 0; i < h; i++) for (var j = 0; j < w; j++) if (p[(i * w + j) * 4 + 3]) { if (j < a) a = j; if (j > c) c = j; if (i < b) b = i; if (i > d) d = i; }
        var lw = c - a + 1, lh = d - b + 1, k = Math.min(1, 500 / lw), o = document.createElement('canvas'); o.width = Math.max(1, Math.round(lw * k)); o.height = Math.max(1, Math.round(lh * k)); /* diperkecil supaya tidak melewati batas ukuran di database */
        o.getContext('2d').drawImage(kanvas, a, b, lw, lh, 0, 0, o.width, o.height);
        return o.toDataURL('image/png');
      }
    };
  }

  /* Halaman murid: daftar sertifikat miliknya di atas daftar juz. */
  function murid(sb, daftarJuz) {
    if (!daftarJuz) return;
    daftarJuz = daftarJuz.closest('.pf-group') || daftarJuz;
    sb.rpc('sertifikat_saya').then(function (r) {
      var lama = document.getElementById('srtMurid'); if (lama) lama.remove();
      if (r.error || !Array.isArray(r.data) || !r.data.length) return;
      gaya();
      var w = el('div', 'srt-murid'); w.id = 'srtMurid';
      r.data.forEach(function (s) {
        var b = tombol('', '', function () {
          b.disabled = true;
          ambil(sb, s.id).then(function (d) { lihat(d, { judul: 'Sertifikat Juz ' + d.juz }); }).catch(function (e) { window.alert(e.message); }).then(function () { b.disabled = false; });
        });
        b.append(el('span', '', 'Sertifikat Juz ' + s.juz + ' · ' + s.predikat), el('span', '', 'Unduh')); w.appendChild(b);
      });
      daftarJuz.parentNode.insertBefore(w, daftarJuz);
    });
  }

  var API = window.MTO_SERTIFIKAT = { lihat: lihat, ambil: ambil, siapkan: siapkan, kotakTtd: kotakTtd, murid: murid, dialog: dialog, tanggal: tanggal, diunduh: false };
})();
