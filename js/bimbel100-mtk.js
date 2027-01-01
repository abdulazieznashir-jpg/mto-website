/* Matematika Kelas 2 (Bimbel 100). Cara belajarnya sengaja beda dari Sirah/Fikih:
 *   1. COBA   : anak mengutak-atik model gambar (kelompok, susunan titik, lompatan garis bilangan, piring bagi rata).
 *   2. LATIHAN: jawaban DIKETIK di papan angka (bukan pilihan ganda); angka soalnya diacak, jadi tiap diulang soalnya baru.
 *               Salah sekali -> muncul gambar bantuan dan boleh coba lagi. Salah dua kali -> jawaban + penjelasan.
 *   Tanpa batas waktu.
 * Arti perkalian yang dipakai di seluruh pelajaran: a × b = a kelompok, tiap kelompok berisi b.
 * Referensi rancangan: design/referensi-matematika.md.
 * Dipanggil dari js/bimbel100-kuis.js: MTO_MTK.buka(kunci, hook); hook = { selesai(benar,total,bintang), kembali(), berikut|null }.
 * Semua teks dipasang lewat textContent. */
(function () {
  'use strict';
  var JML_SOAL = 8;
  var S = window.MTO_SEMANGAT;   /* js/bimbel100-motivasi.js, dimuat lebih dulu */

  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function tombol(kelas, teks, aksi) { var b = el('button', kelas, teks); b.type = 'button'; if (aksi) b.addEventListener('click', aksi); return b; }
  function kosongkan(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function acakInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pilihSatu(a) { return a[Math.floor(Math.random() * a.length)]; }
  function acak(a) { var b = a.slice(); for (var i = b.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
  function ulang(n, v) { var a = []; for (var i = 0; i < n; i++) a.push(v); return a; }
  function tambahBerulang(n, v) { return n === 0 ? '0' : ulang(n, v).join(' + '); }

  /* ---------- Gambar ---------- */
  function titik(n, kelas) { var w = el('span', 'mtk-titik ' + (kelas || '')); for (var i = 0; i < n; i++) w.appendChild(el('i')); return w; }
  function kelompok(n, isi) {
    var w = el('div', 'mtk-kelompok'); w.setAttribute('role', 'img'); w.setAttribute('aria-label', n + ' kelompok, tiap kelompok ' + isi);
    for (var i = 0; i < n; i++) w.appendChild(el('span', 'mtk-piring')).appendChild(titik(isi));
    return w;
  }
  function susunan(baris, kolom) {
    var w = el('div', 'mtk-susun'); w.setAttribute('role', 'img'); w.setAttribute('aria-label', baris + ' baris, tiap baris ' + kolom);
    for (var i = 0; i < baris; i++) w.appendChild(titik(kolom, 'mtk-baris'));
    return w;
  }
  /* Puluhan digambar sebagai batang berangka 10, satuan sebagai titik */
  function batang(bil) {
    var w = el('span', 'mtk-batang');
    for (var i = 0; i < Math.floor(bil / 10); i++) w.appendChild(el('b', '', '10'));
    if (bil % 10) w.appendChild(titik(bil % 10));
    return w;
  }
  function puluhan(n, bil) {
    var w = el('div', 'mtk-kelompok'); w.setAttribute('role', 'img'); w.setAttribute('aria-label', n + ' kelompok, tiap kelompok ' + bil);
    for (var i = 0; i < n; i++) w.appendChild(el('span', 'mtk-piring')).appendChild(batang(bil));
    return w;
  }
  /* Garis bilangan: n lompatan sepanjang `langkah`; mundur = mulai dari total menuju 0 */
  function garis(langkah, n, mundur) {
    var w = el('div', 'mtk-garis'), total = langkah * n;
    w.setAttribute('role', 'img'); w.setAttribute('aria-label', 'Garis bilangan: ' + n + ' lompatan ' + (mundur ? 'mundur dari ' + total : 'dari 0') + ', tiap lompatan ' + langkah);
    for (var i = 0; i <= n; i++) w.appendChild(el('span', 'mtk-pos', String(mundur ? total - i * langkah : i * langkah)));
    return w;
  }
  function kalimat(teks) { return el('p', 'mtk-kalimat', teks); }
  function gabung() { var w = el('div'); [].forEach.call(arguments, function (x) { w.appendChild(x); }); return w; }

  /* Pengatur angka (tombol − dan +) */
  function pengatur(label, awal, min, maks, ubah) {
    var v = awal, w = el('div', 'mtk-atur'), angka = el('b', '', String(v)); angka.setAttribute('aria-live', 'polite');
    function set(d) { var x = Math.min(maks, Math.max(min, v + d)); if (x === v) return; v = x; angka.textContent = String(v); ubah(v); }
    var k = tombol('', '−', function () { set(-1); }); k.setAttribute('aria-label', 'Kurangi ' + label);
    var t = tombol('', '+', function () { set(1); }); t.setAttribute('aria-label', 'Tambah ' + label);
    w.appendChild(el('span', '', label)); w.appendChild(k); w.appendChild(angka); w.appendChild(t);
    return w;
  }

  /* ---------- Bentuk soal ----------
   * Satu soal = daftar langkah. Langkah: { tanya, jawab, gambar?, bantu?, pj, pilihan? (tombol), banyak? (pilih semua yang benar) }
   * Soal dihitung benar hanya bila semua langkahnya benar di percobaan pertama. `id` mencegah soal kembar dalam satu putaran. */
  function angka(id, tanya, jawab, pj, gambar, bantu) { return { id: id, langkah: [{ tanya: tanya, jawab: jawab, pj: pj, gambar: gambar, bantu: bantu }] }; }

  /* Soal cerita: pilih dulu kalimat matematikanya, baru hitung */
  function cerita(a, b) {
    var kali = a.op === '×', hasil = kali ? a.x * a.y : a.x / a.y;
    var benar = a.x + ' ' + a.op + ' ' + a.y;
    var salah = [a.x + ' + ' + a.y, a.x + ' − ' + a.y, a.x + (kali ? ' : ' : ' × ') + a.y];
    function gambar() {
      var w = el('div', 'mtk-diagram'), n = kali ? a.x : a.y;
      w.appendChild(el('p', '', kali ? a.x + ' bagian sama besar, tiap bagian ' + a.y + '. Semuanya: ?' : 'Semuanya ' + a.x + ', dibagi ' + a.y + ' bagian sama besar. Tiap bagian: ?'));
      var bar = el('div', 'mtk-bar'); for (var i = 0; i < n; i++) bar.appendChild(el('span', '', kali ? String(a.y) : '?')); w.appendChild(bar);
      return w;
    }
    return {
      id: b,
      langkah: [
        { tanya: b + '\n\nKalimat matematika mana yang cocok?', jawab: benar, pilihan: acak([benar].concat(salah)), bantu: gambar, pj: kali ? 'Ada ' + a.x + ' bagian yang sama banyak, jadi dikali: ' + benar + '.' : a.x + ' dibagi sama rata, jadi pembagian: ' + benar + '.' },
        { tanya: b + '\n\nSekarang hitung: ' + benar + ' = …', jawab: hasil, bantu: gambar, pj: kali ? tambahBerulang(a.x, a.y) + ' = ' + hasil + '.' : a.y + ' × ' + hasil + ' = ' + a.x + ', jadi ' + benar + ' = ' + hasil + '.' }
      ]
    };
  }

  /* Hitung campuran: × dan : dikerjakan dulu (dari kiri), baru + dan − */
  function hitung(x, op, y) { return op === '×' ? x * y : op === ':' ? x / y : op === '+' ? x + y : x - y; }
  function duluan(t) { for (var i = 1; i < t.length; i += 2) if (t[i] === '×' || t[i] === ':') return i; return 1; }
  function kerjakanSatu(t) { var i = duluan(t); return t.slice(0, i - 1).concat([hitung(t[i - 1], t[i], t[i + 1])], t.slice(i + 2)); }
  function soalCampuran() {
    var k = acakInt(0, 4), a = acakInt(2, 5), b = acakInt(2, 6), c = acakInt(2, 5), t;
    if (k === 0) t = [a, '×', b, '+', c * 2];
    else if (k === 1) t = [c * acakInt(2, 6), ':', c, '−', 1];
    else if (k === 2) t = [acakInt(31, 60), '−', c * b, ':', c];
    else if (k === 3) t = [a, '×', c * 2, ':', c];
    else t = [c * b, ':', c, '×', a];
    var teks = t.join(' '), i = duluan(t), pertama = t[i - 1] + ' ' + t[i] + ' ' + t[i + 1], lanjut = kerjakanSatu(t), akhir = kerjakanSatu(lanjut)[0];
    var pilihan = [pertama];
    for (var j = 1; j < t.length; j += 2) if (j !== i) pilihan.push(t[j - 1] + ' ' + t[j] + ' ' + t[j + 1]);
    return {
      id: teks,
      langkah: [
        { tanya: teks + '\n\nMana yang dikerjakan PERTAMA?', jawab: pertama, pilihan: pilihan, pj: 'Kali dan bagi setingkat, dikerjakan dulu dari kiri. Baru tambah dan kurang. Jadi yang pertama: ' + pertama + '.' },
        { tanya: teks + ' = …', jawab: akhir, pj: pertama + ' = ' + hitung(t[i - 1], t[i], t[i + 1]) + ', lalu ' + lanjut.join(' ') + ' = ' + akhir + '.' }
      ]
    };
  }

  var FAKTOR = [6, 8, 12, 16, 18, 20, 24, 30, 36];
  function pasanganFaktor(n) { var a = []; for (var i = 2; i <= 9; i++) if (n % i === 0 && n / i >= 2 && n / i <= 9) a.push(i + ' × ' + (n / i)); return a; }

  /* ---------- Topik ----------
   * kenal: penjelasan pendek; coba(kotak): model yang bisa diutak-atik; soal(no): soal ke-no (0 = paling mudah, bergambar). */
  var TOPIK = {
    kelompok: {
      kenal: 'Perkalian adalah penjumlahan berulang. 3 × 4 artinya ada 3 kelompok, tiap kelompok berisi 4.',
      coba: function (k) {
        var n = 3, isi = 4, p = el('div');
        function g() { kosongkan(p); p.appendChild(kelompok(n, isi)); p.appendChild(kalimat(tambahBerulang(n, isi) + ' = ' + n * isi)); p.appendChild(kalimat(n + ' × ' + isi + ' = ' + n * isi)); }
        k.appendChild(pengatur('Banyak kelompok', n, 1, 5, function (v) { n = v; g(); }));
        k.appendChild(pengatur('Isi tiap kelompok', isi, 1, 6, function (v) { isi = v; g(); }));
        k.appendChild(p); g();
      },
      soal: function (no) {
        var n = acakInt(2, 5), b = acakInt(2, 6), h = n * b, gbr = function () { return kelompok(n, b); };
        var pj = n + ' kelompok isi ' + b + ': ' + tambahBerulang(n, b) + ' = ' + h + '.';
        if (no % 3 === 1) return angka(n + 'x' + b, tambahBerulang(n, b) + ' = … × ' + b, n, 'Angka ' + b + ' muncul ' + n + ' kali, jadi ' + n + ' × ' + b + '.', null, gbr);
        if (no % 3 === 2) return angka(n + 'x' + b, n + ' × ' + b + ' = …', h, pj, null, gbr);
        return angka(n + 'x' + b, 'Ada berapa titik semuanya?', h, pj, gbr, function () { return kalimat(tambahBerulang(n, b) + ' = ?'); });
      }
    },
    susunan: {
      kenal: 'Titik yang disusun rapi membantu menghitung. 3 × 5 = 3 baris, tiap baris 5. Kalau susunannya diputar, hasilnya tetap sama.',
      coba: function (k) {
        var b = 3, c = 5, p = el('div'), ab, ac;
        function g() { kosongkan(p); p.appendChild(susunan(b, c)); p.appendChild(kalimat(b + ' × ' + c + ' = ' + b * c)); }
        function atur() {
          var baru1 = pengatur('Baris', b, 1, 9, function (v) { b = v; g(); }), baru2 = pengatur('Isi tiap baris', c, 1, 9, function (v) { c = v; g(); });
          k.replaceChild(baru1, ab); k.replaceChild(baru2, ac); ab = baru1; ac = baru2;
        }
        ab = k.appendChild(el('div')); ac = k.appendChild(el('div')); atur();
        k.appendChild(p);
        k.appendChild(tombol('bb-tombol bb-tombol-abu', '↻ Putar susunan', function () { var t = b; b = c; c = t; atur(); g(); }));
        g();
      },
      soal: function (no) {
        var b = acakInt(2, 9), c = acakInt(2, no < 3 ? 5 : 9), h = b * c, gbr = function () { return susunan(b, c); };
        if (no % 4 === 2) return angka(b + 'x' + c, b + ' × ' + c + ' = ' + c + ' × …', b, 'Susunan diputar hasilnya tetap ' + h + '.', null, gbr);
        if (no % 4 === 3) return angka(b + 'x' + c, '… × ' + c + ' = ' + h, b, b + ' × ' + c + ' = ' + h + '.', null, gbr);
        return angka(b + 'x' + c, b + ' × ' + c + ' = …', h, b + ' baris, tiap baris ' + c + ': ' + h + '.', no < 2 ? gbr : null, gbr);
      }
    },
    khusus: {
      kenal: 'Ada perkalian yang cepat. Kali 0 hasilnya 0. Kali 1 hasilnya tetap. Kali 2 artinya dua kali lipat. Kali 10: angkanya menjadi puluhan.',
      coba: function (k) {
        var n = 3, isi = 10, p = el('div'), pil = el('div', 'mtk-pilih');
        function g() {
          kosongkan(p); p.appendChild(isi === 10 ? puluhan(n, 10) : kelompok(n, isi)); p.appendChild(kalimat(n + ' × ' + isi + ' = ' + n * isi));
          if (isi === 10) p.appendChild(kalimat(n + ' puluhan = ' + n * 10));
          [].forEach.call(pil.children, function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.v) === isi)); });
        }
        [0, 1, 2, 10].forEach(function (v) { var b = tombol('', 'isi ' + v, function () { isi = v; g(); }); b.dataset.v = v; pil.appendChild(b); });
        k.appendChild(pil); k.appendChild(pengatur('Banyak kelompok', n, 1, 9, function (v) { n = v; g(); })); k.appendChild(p); g();
      },
      soal: function (no) {
        var f = [0, 1, 2, 10][no % 4], n = f === 2 ? acakInt(6, 50) : f === 10 ? acakInt(2, 10) : acakInt(2, 50), h = n * f, balik = no >= 4 && f !== 0;
        var pj = f === 0 ? n + ' kelompok kosong tetap 0.' : f === 1 ? n + ' kelompok isi 1 = ' + n + '.' : f === 2 ? n + ' + ' + n + ' = ' + h + '.' : n + ' puluhan = ' + h + '.';
        var bantu = function () { return kalimat(f === 0 ? 'Semua kelompok kosong. Ada berapa isinya?' : f === 1 ? 'Tiap kelompok hanya 1. Hitung kelompoknya.' : f === 2 ? n + ' + ' + n + ' = ?' : n + ' puluhan = ?'); };
        return angka(n + 'x' + f, balik ? '… × ' + f + ' = ' + h : n + ' × ' + f + ' = …', balik ? n : h, pj, null, bantu);
      }
    },
    tiga: {
      kenal: 'Tiga bilangan dikalikan dari depan. 2 × 3 × 4: hitung dulu 2 × 3 = 6, lalu 6 × 4 = 24.',
      coba: function (k) {
        var a = 2, b = 3, c = 4, p = el('div');
        function g() {
          kosongkan(p); var w = el('div', 'mtk-kelompok'); for (var i = 0; i < a; i++) w.appendChild(el('span', 'mtk-piring')).appendChild(susunan(b, c)); p.appendChild(w);
          p.appendChild(kalimat(a + ' keranjang × ' + b + ' baris × ' + c + ' buah')); p.appendChild(kalimat('(' + a + ' × ' + b + ') × ' + c + ' = ' + a * b + ' × ' + c + ' = ' + a * b * c));
        }
        k.appendChild(pengatur('Keranjang', a, 1, 3, function (v) { a = v; g(); }));
        k.appendChild(pengatur('Baris', b, 1, 4, function (v) { b = v; g(); }));
        k.appendChild(pengatur('Buah tiap baris', c, 1, 4, function (v) { c = v; g(); }));
        k.appendChild(p); g();
      },
      soal: function () {
        var a = acakInt(1, 3), b = acakInt(2, 3), c = acakInt(2, 7), ab = a * b, h = ab * c, t = a + ' × ' + b + ' × ' + c;
        return { id: t, langkah: [
          { tanya: t + '\n\nHitung dulu: ' + a + ' × ' + b + ' = …', jawab: ab, pj: tambahBerulang(a, b) + ' = ' + ab + '.', bantu: function () { return kelompok(a, b); } },
          { tanya: t + '\n\nLalu: ' + ab + ' × ' + c + ' = …', jawab: h, pj: tambahBerulang(ab, c) + ' = ' + h + '.', bantu: function () { return susunan(ab, c); } }
        ] };
      }
    },
    puluh: {
      kenal: 'Untuk 12 × 4, pecah 12 menjadi 10 dan 2. Hitung 10 × 4 dan 2 × 4, lalu jumlahkan.',
      coba: function (k) {
        var bil = 12, n = 4, p = el('div');
        function g() {
          var sat = bil % 10, pul = bil - sat; kosongkan(p); p.appendChild(puluhan(n, bil));
          p.appendChild(kalimat('Puluhan: ' + pul + ' × ' + n + ' = ' + pul * n)); p.appendChild(kalimat('Satuan: ' + sat + ' × ' + n + ' = ' + sat * n)); p.appendChild(kalimat(bil + ' × ' + n + ' = ' + bil * n));
        }
        k.appendChild(pengatur('Bilangan', bil, 11, 25, function (v) { bil = v; g(); }));
        k.appendChild(pengatur('Dikali', n, 2, 4, function (v) { n = v; g(); }));
        k.appendChild(p); g();
      },
      soal: function () {
        var n = acakInt(2, 5), bil; do { bil = acakInt(11, Math.floor(100 / n)); } while (bil % 10 === 0);
        var sat = bil % 10, pul = bil - sat, t = bil + ' × ' + n;
        function bantu() { return puluhan(n, bil); }
        return { id: t, langkah: [
          { tanya: t + '\n\nPuluhan dulu: ' + pul + ' × ' + n + ' = …', jawab: pul * n, pj: tambahBerulang(n, pul) + ' = ' + pul * n + '.', bantu: bantu },
          { tanya: t + '\n\nLalu satuan: ' + sat + ' × ' + n + ' = …', jawab: sat * n, pj: tambahBerulang(n, sat) + ' = ' + sat * n + '.', bantu: bantu },
          { tanya: t + '\n\nJumlahkan: ' + pul * n + ' + ' + sat * n + ' = …', jawab: bil * n, pj: t + ' = ' + bil * n + '.' }
        ] };
      }
    },
    faktor: {
      kenal: 'Satu hasil bisa punya beberapa pasangan. 12 bisa 2 × 6, 3 × 4, 4 × 3, atau 6 × 2.',
      coba: function (k) {
        var n = 12, p = el('div'), pil = el('div', 'mtk-pilih');
        k.appendChild(el('p', 'bb-game-tanya', 'Susun 12 titik. Ketuk banyak barisnya.'));
        [1, 2, 3, 4, 5, 6].forEach(function (r) {
          pil.appendChild(tombol('', r + ' baris', function () {
            kosongkan(p);
            if (n % r === 0) { p.appendChild(susunan(r, n / r)); p.appendChild(kalimat(r + ' × ' + n / r + ' = ' + n + ' ✓ Pas!')); }
            else { p.appendChild(susunan(r, Math.floor(n / r))); p.appendChild(kalimat('Sisa ' + (n % r) + ' titik. ' + r + ' bukan pasangan untuk ' + n + '.')); }
          }));
        });
        k.appendChild(pil); k.appendChild(p);
      },
      soal: function () {
        var n = pilihSatu(FAKTOR), benar = pasanganFaktor(n), salah = [];
        while (salah.length < 3) { var x = acakInt(2, 9), y = acakInt(2, 9), s = x + ' × ' + y; if (x * y !== n && salah.indexOf(s) < 0) salah.push(s); }
        return { id: 'f' + n, langkah: [{ tanya: 'Ketuk SEMUA perkalian yang hasilnya ' + n + ', lalu tekan Periksa.', jawab: benar, banyak: true, pilihan: acak(benar.concat(salah)), pj: n + ' = ' + benar.join(' = ') + '.' }] };
      }
    },
    ceritaKali: {
      kenal: 'Baca ceritanya. Cari dulu: ada berapa kelompok, dan tiap kelompok isinya berapa?',
      coba: function (k) {
        var n = 3, isi = 5, p = el('div');
        function g() { kosongkan(p); p.appendChild(kalimat('Ada ' + n + ' toples. Tiap toples berisi ' + isi + ' kue.')); p.appendChild(kelompok(n, isi)); p.appendChild(kalimat('Kelompok = toples (' + n + '). Isi = kue (' + isi + ').')); p.appendChild(kalimat(n + ' × ' + isi + ' = ' + n * isi + ' kue')); }
        k.appendChild(pengatur('Toples', n, 2, 5, function (v) { n = v; g(); }));
        k.appendChild(pengatur('Kue tiap toples', isi, 2, 6, function (v) { isi = v; g(); }));
        k.appendChild(p); g();
      },
      soal: function (no) {
        var C = [
          function (x, y) { return 'Salma punya ' + x + ' kantong kelereng. Tiap kantong berisi ' + y + ' kelereng. Berapa kelereng Salma?'; },
          function (x, y) { return 'Di kelas ada ' + x + ' baris kursi. Tiap baris ada ' + y + ' kursi. Berapa kursi semuanya?'; },
          function (x, y) { return 'Umar menempel stiker di ' + x + ' halaman. Tiap halaman ' + y + ' stiker. Berapa stiker yang ditempel?'; },
          function (x, y) { return 'Ibu menyiapkan ' + x + ' piring. Di tiap piring ada ' + y + ' kurma. Berapa kurma semuanya?'; },
          function (x, y) { return 'Ayah membeli ' + x + ' ikat rambutan. Tiap ikat ada ' + y + ' buah. Berapa rambutan Ayah?'; }
        ];
        var x = acakInt(2, 9), y = acakInt(2, 9);
        return cerita({ x: x, y: y, op: '×' }, C[no % C.length](x, y));
      }
    },

    bagi: {
      kenal: 'Membagi artinya membagikan sama rata. 12 : 3 artinya 12 benda dibagikan ke 3 piring, sama banyak.',
      coba: function (k) {
        var total = 12, piring = 3, dibagi = 0, p = el('div'), bt = tombol('bb-tombol', '', function () { dibagi++; g(); });
        function g() {
          var sisa = total - dibagi * piring; kosongkan(p); p.appendChild(kalimat('Belum dibagikan: ' + sisa)); p.appendChild(titik(sisa, 'mtk-sisa'));
          p.appendChild(kelompok(piring, dibagi));
          var habis = sisa < piring; bt.hidden = habis; bt.textContent = 'Bagikan 1 ke tiap piring';
          if (habis) p.appendChild(kalimat(sisa === 0 ? total + ' : ' + piring + ' = ' + dibagi + ' (tiap piring ' + dibagi + ')' : 'Masih sisa ' + sisa + ', tidak cukup untuk semua piring.'));
        }
        k.appendChild(pengatur('Banyak benda', total, 6, 24, function (v) { total = v; dibagi = 0; g(); }));
        k.appendChild(pengatur('Banyak piring', piring, 2, 6, function (v) { piring = v; dibagi = 0; g(); }));
        k.appendChild(p); k.appendChild(bt); g();
      },
      soal: function (no) {
        var p = acakInt(2, 5), h = acakInt(2, no < 3 ? 5 : 9), t = p * h, gbr = function () { return kelompok(p, h); };
        var pj = t + ' dibagikan ke ' + p + ' piring, tiap piring ' + h + '.';
        if (no < 3) return angka(t + ':' + p, t + ' kue dibagikan sama rata ke ' + p + ' piring. Tiap piring dapat …', h, pj, function () { return gabung(titik(t, 'mtk-sisa'), kelompok(p, 0)); }, gbr);
        return angka(t + ':' + p, t + ' : ' + p + ' = …', h, pj, null, gbr);
      }
    },
    kurang: {
      kenal: 'Membagi juga berarti mengurangi berulang sampai 0. 12 : 3 → lompat mundur 3 dari 12, hitung berapa lompatannya.',
      coba: function (k) {
        var d = 3, n = 4, lompat = 0, p = el('div'), bt = tombol('bb-tombol', '', function () { lompat++; g(); });
        function g() {
          var total = d * n, w = el('div', 'mtk-garis'); kosongkan(p);
          for (var i = 0; i <= lompat; i++) w.appendChild(el('span', 'mtk-pos', String(total - i * d)));
          p.appendChild(kalimat(total + ' : ' + d)); p.appendChild(w); p.appendChild(kalimat('Sudah ' + lompat + ' lompatan'));
          bt.hidden = lompat >= n; bt.textContent = 'Lompat mundur ' + d;
          if (lompat >= n) p.appendChild(kalimat('Sampai 0! Jadi ' + total + ' : ' + d + ' = ' + n));
        }
        k.appendChild(pengatur('Sekali lompat', d, 2, 6, function (v) { d = v; lompat = 0; g(); }));
        k.appendChild(pengatur('Panjang garis (kali)', n, 2, 6, function (v) { n = v; lompat = 0; g(); }));
        k.appendChild(p); k.appendChild(bt); g();
      },
      soal: function (no) {
        var d = acakInt(2, 8), n = acakInt(2, 6), t = d * n, gbr = function () { return garis(d, n, true); };
        var rantai = t + ulang(n, ' − ' + d).join('') + ' = 0';
        if (no % 3 === 0) return angka(t + ':' + d, rantai + '\n\nBerapa kali ' + d + ' dikurangkan?', n, d + ' dikurangkan ' + n + ' kali, jadi ' + t + ' : ' + d + ' = ' + n + '.', null, gbr);
        if (no % 3 === 1) return angka(t + ':' + d, 'Lihat lompatannya. ' + t + ' : ' + d + ' = …', n, 'Ada ' + n + ' lompatan mundur.', gbr, function () { return kalimat(rantai); });
        return angka(t + ':' + d, t + ' : ' + d + ' = …', n, rantai + ', ada ' + n + ' kali.', null, gbr);
      }
    },
    keluarga: {
      kenal: 'Kali dan bagi saling berkebalikan. Dari 3, 4, dan 12 kita bisa membuat empat kalimat.',
      coba: function (k) {
        var a = 3, b = 4, p = el('div');
        function g() {
          kosongkan(p); p.appendChild(susunan(a, b));
          [a + ' × ' + b + ' = ' + a * b, b + ' × ' + a + ' = ' + a * b, a * b + ' : ' + a + ' = ' + b, a * b + ' : ' + b + ' = ' + a].forEach(function (t) { p.appendChild(kalimat(t)); });
        }
        k.appendChild(pengatur('Angka pertama', a, 2, 9, function (v) { a = v; g(); }));
        k.appendChild(pengatur('Angka kedua', b, 2, 9, function (v) { b = v; g(); }));
        k.appendChild(p); g();
      },
      soal: function (no) {
        var a = acakInt(2, 9), b = acakInt(2, 9), c = a * b, gbr = function () { return susunan(a, b); }, id = a + '-' + b;
        var pj = a + ' × ' + b + ' = ' + c + ', jadi ' + c + ' : ' + a + ' = ' + b + '.';
        if (no % 4 === 0) return angka(id, a + ' × ' + b + ' = ' + c + '\n\nMaka ' + c + ' : ' + a + ' = …', b, pj, null, gbr);
        if (no % 4 === 1) return angka(id, c + ' : … = ' + b, a, pj, null, gbr);
        if (no % 4 === 2) return angka(id, '… : ' + a + ' = ' + b, c, pj, null, gbr);
        return angka(id, c + ' : ' + a + ' = …', b, pj, null, gbr);
      }
    },
    campur: {
      kenal: 'Kalau ada beberapa tanda: kali dan bagi dikerjakan dulu (dari kiri), baru tambah dan kurang.',
      coba: function (k) {
        var CONTOH = [[4, '×', 3, '+', 8], [20, '−', 12, ':', 4], [3, '×', 10, ':', 5], [18, ':', 3, '−', 5]], ke = 0, t, p = el('div');
        function g(pesan) {
          kosongkan(p); var w = el('div', 'mtk-eks');
          t.forEach(function (x, i) {
            if (i % 2 === 0) { w.appendChild(el('span', '', String(x))); return; }
            var b = tombol('', x, function () { if (i !== duluan(t)) return g('Belum. Cari kali atau bagi dulu, mulai dari kiri.'); t = kerjakanSatu(t); g('Betul!'); });
            b.setAttribute('aria-label', 'Kerjakan tanda ' + x); w.appendChild(b);
          });
          p.appendChild(w); p.appendChild(el('p', 'bb-game-pesan', pesan || (t.length > 1 ? 'Ketuk tanda yang dikerjakan lebih dulu.' : '')));
          if (t.length === 1) p.appendChild(tombol('bb-tombol bb-tombol-abu', 'Contoh lain', function () { ke = (ke + 1) % CONTOH.length; t = CONTOH[ke].slice(); g(); }));
        }
        t = CONTOH[0].slice(); k.appendChild(p); g();
      },
      soal: soalCampuran
    },
    ceritaBagi: {
      kenal: 'Baca ceritanya. Kalau sesuatu dibagikan sama rata, itu pembagian. Kalau ada beberapa kelompok sama banyak dan ditanya semuanya, itu perkalian.',
      coba: function (k) {
        var n = 3, isi = 4, p = el('div');
        function g() {
          kosongkan(p); p.appendChild(kelompok(n, isi));
          p.appendChild(kalimat('Ditanya SEMUANYA: ' + n + ' × ' + isi + ' = ' + n * isi)); p.appendChild(kalimat('Ditanya ISI TIAP kelompok: ' + n * isi + ' : ' + n + ' = ' + isi));
        }
        k.appendChild(pengatur('Kelompok', n, 2, 5, function (v) { n = v; g(); }));
        k.appendChild(pengatur('Isi', isi, 2, 6, function (v) { isi = v; g(); }));
        k.appendChild(p); g();
      },
      soal: function (no) {
        var BAGI = [
          function (t, n) { return t + ' buku dibagikan sama rata kepada ' + n + ' anak. Tiap anak dapat berapa buku?'; },
          function (t, n) { return 'Hasan menyusun ' + t + ' balok menjadi ' + n + ' tumpukan sama tinggi. Berapa balok tiap tumpukan?'; },
          function (t, n) { return 'Tali sepanjang ' + t + ' cm dipotong menjadi ' + n + ' bagian sama panjang. Berapa cm tiap bagian?'; }
        ];
        var n = acakInt(2, 8), h = acakInt(2, 9);
        if (no % 3 === 2) return cerita({ x: n, y: h, op: '×' }, 'Ada ' + n + ' rak. Tiap rak berisi ' + h + ' mushaf kecil. Berapa mushaf semuanya?');
        return cerita({ x: n * h, y: n, op: ':' }, pilihSatu(BAGI)(n * h, n));
      }
    }
  };

  TOPIK.bagiKhusus = {
    kenal: 'Dibagi 1: hasilnya tetap, karena semua untuk 1 orang. Dibagi dirinya sendiri: hasilnya 1, karena tiap orang dapat satu.',
    coba: function (k) {
      var n = 5, p = el('div');
      function g() {
        kosongkan(p); p.appendChild(kalimat(n + ' : 1 = ' + n + ' (1 piring dapat semua)')); p.appendChild(kelompok(1, n));
        p.appendChild(kalimat(n + ' : ' + n + ' = 1 (tiap piring dapat 1)')); p.appendChild(kelompok(n, 1));
      }
      k.appendChild(pengatur('Banyak buah', n, 2, 9, function (v) { n = v; g(); })); k.appendChild(p); g();
    },
    soal: function (no) {
      var n = acakInt(2, 50), t = no % 4;
      if (t === 0) return angka('a' + n, n + ' : 1 = …', n, 'Dibagi 1, hasilnya tetap ' + n + '.');
      if (t === 1) return angka('b' + n, n + ' : ' + n + ' = …', 1, 'Dibagi dirinya sendiri, hasilnya 1.');
      if (t === 2) return angka('c' + n, n + ' : … = 1', n, n + ' : ' + n + ' = 1.');
      return angka('d' + n, '… : 1 = ' + n, n, n + ' : 1 = ' + n + '.');
    }
  };
  TOPIK.bersusun = {
    kenal: 'Bilangan besar dibagi sedikit-sedikit. 63 : 3 → pecah 63 jadi 60 dan 3. 60 : 3 = 20, lalu 3 : 3 = 1. Jadi 21.',
    coba: function (k) {
      var d = 3, q = 21, p = el('div');
      function g() {
        var x = d * q, a = d * (q - q % 10), b = x - a; kosongkan(p);
        p.appendChild(kalimat(x + ' : ' + d)); p.appendChild(kalimat('Pecah: ' + x + ' = ' + a + ' + ' + b));
        p.appendChild(kalimat(a + ' : ' + d + ' = ' + a / d)); p.appendChild(kalimat(b + ' : ' + d + ' = ' + b / d));
        p.appendChild(kalimat(x + ' : ' + d + ' = ' + a / d + ' + ' + b / d + ' = ' + q));
      }
      k.appendChild(pengatur('Pembagi', d, 2, 4, function (v) { d = v; g(); }));
      k.appendChild(pengatur('Hasil bagi', q, 11, 24, function (v) { q = v; g(); }));
      k.appendChild(p); g();
    },
    soal: function () {
      var d = acakInt(2, 5), q; do { q = acakInt(11, Math.floor(99 / d)); } while (q % 10 === 0);
      var x = d * q, a = d * (q - q % 10), b = x - a, t = x + ' : ' + d;
      return { id: t, langkah: [
        { tanya: t + '\n' + x + ' = ' + a + ' + ' + b + '\n\nBagi yang besar: ' + a + ' : ' + d + ' = …', jawab: a / d, pj: d + ' × ' + a / d + ' = ' + a + '.' },
        { tanya: t + '\n\nBagi sisanya: ' + b + ' : ' + d + ' = …', jawab: b / d, pj: d + ' × ' + b / d + ' = ' + b + '.', bantu: function () { return susunan(d, b / d); } },
        { tanya: t + '\n\nJumlahkan: ' + a / d + ' + ' + b / d + ' = …', jawab: q, pj: t + ' = ' + q + '.' }
      ] };
    }
  };
  TOPIK.ganjilGenap = {
    kenal: 'Bilangan genap bisa dipasangkan semua (habis dibagi 2). Bilangan ganjil selalu tersisa 1.',
    coba: function (k) {
      var n = 7, p = el('div');
      function g() {
        kosongkan(p); var sisa = n % 2; p.appendChild(kelompok((n - sisa) / 2, 2)); if (sisa) p.appendChild(titik(1, 'mtk-sisa'));
        p.appendChild(kalimat(n + (sisa ? ' ganjil: tersisa 1.' : ' genap: semua punya pasangan.')));
      }
      k.appendChild(pengatur('Bilangan', n, 2, 20, function (v) { n = v; g(); })); k.appendChild(p); g();
    },
    soal: function (no) {
      if (no % 3 === 2) {
        var genap = no % 2 === 0, a = acakInt(1, 8) * 10, semua = [], benar = [];
        for (var i = a + 1; i < a + 7; i++) { semua.push(String(i)); if ((i % 2 === 0) === genap) benar.push(String(i)); }
        return { id: 'r' + a + genap, langkah: [{ tanya: 'Ketuk SEMUA bilangan ' + (genap ? 'genap' : 'ganjil') + ', lalu tekan Periksa.', jawab: benar, banyak: true, pilihan: semua, pj: 'Jawabannya: ' + benar.join(', ') + '.' }] };
      }
      var n = acakInt(11, 100), h = n % 2 ? 'Ganjil' : 'Genap';
      return { id: 'n' + n, langkah: [{ tanya: n + ' termasuk bilangan …', jawab: h, pilihan: ['Ganjil', 'Genap'], bantu: function () { return kalimat('Lihat angka paling belakang: ' + (n % 10) + '. Bisakah ' + (n % 10) + ' benda dipasangkan semua?'); }, pj: n + (n % 2 ? ' : 2 sisa 1, jadi ganjil.' : ' habis dibagi 2, jadi genap.') }] };
    }
  };
  TOPIK.bagiTiga = {
    kenal: 'Membagi tiga bilangan: kerjakan dari kiri. 12 : 2 : 3 → 12 : 2 = 6, lalu 6 : 3 = 2.',
    coba: function (k) {
      var q = 2, b = 2, c = 3, p = el('div');
      function g() { var a = q * b * c; kosongkan(p); p.appendChild(kalimat(a + ' : ' + b + ' : ' + c)); p.appendChild(kalimat(a + ' : ' + b + ' = ' + a / b)); p.appendChild(kalimat(a / b + ' : ' + c + ' = ' + q)); }
      k.appendChild(pengatur('Pembagi pertama', b, 2, 4, function (v) { b = v; g(); }));
      k.appendChild(pengatur('Pembagi kedua', c, 2, 4, function (v) { c = v; g(); }));
      k.appendChild(p); g();
    },
    soal: function () {
      var b = acakInt(2, 6), c = acakInt(2, 4), q = acakInt(1, 4), a = q * b * c, t = a + ' : ' + b + ' : ' + c;
      return { id: t, langkah: [
        { tanya: t + '\n\nDari kiri dulu: ' + a + ' : ' + b + ' = …', jawab: a / b, pj: b + ' × ' + a / b + ' = ' + a + '.' },
        { tanya: t + '\n\nLalu: ' + a / b + ' : ' + c + ' = …', jawab: q, pj: c + ' × ' + q + ' = ' + a / b + '.' }
      ] };
    }
  };
  TOPIK.ceritaDua = {
    kenal: 'Sebagian cerita perlu dua langkah. Cari dulu jumlah seluruhnya atau sisanya, baru hitung yang ditanyakan.',
    coba: function (k) {
      var n = 3, isi = 8, o = 6, p = el('div');
      function g() {
        var t = n * isi; kosongkan(p); p.appendChild(kalimat(n + ' kardus, tiap kardus ' + isi + ' buku, untuk ' + o + ' murid.'));
        p.appendChild(kalimat('Langkah 1: ' + n + ' × ' + isi + ' = ' + t + ' buku'));
        p.appendChild(kalimat('Langkah 2: ' + t + ' : ' + o + ' = ' + (t % o ? Math.floor(t / o) + ' sisa ' + t % o : t / o) + ' buku tiap murid'));
      }
      k.appendChild(pengatur('Kardus', n, 2, 6, function (v) { n = v; g(); }));
      k.appendChild(pengatur('Murid', o, 2, 6, function (v) { o = v; g(); }));
      k.appendChild(p); g();
    },
    soal: function (no) {
      function dua(cr, t1, j1, t2, j2) {
        return { id: cr, langkah: [
          { tanya: cr + '\n\nLangkah 1: ' + t1 + ' = …', jawab: j1, pj: t1 + ' = ' + j1 + '.' },
          { tanya: cr + '\n\nLangkah 2: ' + t2 + ' = …', jawab: j2, pj: t2 + ' = ' + j2 + '.' }
        ] };
      }
      var t = no % 4, n, isi, o, x, q;
      if (t === 0) {
        do { n = acakInt(2, 6); isi = acakInt(4, 12); o = acakInt(2, 6); } while (n * isi % o !== 0 || o === n);
        x = n * isi;
        return dua('Bu Guru membawa ' + n + ' kotak pensil warna. Tiap kotak berisi ' + isi + ' batang. Semuanya dibagi rata kepada ' + o + ' anak. Berapa batang tiap anak?', n + ' × ' + isi, x, x + ' : ' + o, x / o);
      }
      if (t === 1) {
        o = acakInt(2, 5); q = acakInt(2, 8); isi = acakInt(2, 6); x = o * q + isi;
        return dua('Aisyah punya ' + x + ' kartu. Ia menyimpan ' + isi + ' kartu. Sisanya dibagi rata kepada ' + o + ' temannya. Berapa kartu tiap teman?', x + ' − ' + isi, o * q, o * q + ' : ' + o, q);
      }
      if (t === 2) {
        n = acakInt(2, 6); o = acakInt(3, n * 4 - 1);
        return dua('Ada ' + n + ' loyang kue. Tiap loyang dipotong jadi 4. Sudah dimakan ' + o + ' potong. Berapa potong yang belum dimakan?', n + ' × 4', n * 4, n * 4 + ' − ' + o, n * 4 - o);
      }
      x = acakInt(100, 120); isi = acakInt(1, 3); n = acakInt(2, 6);
      return dua('Tinggi Bilal ' + x + ' cm. Tiap bulan bertambah ' + isi + ' cm. Berapa tingginya ' + n + ' bulan lagi?', isi + ' × ' + n, isi * n, x + ' + ' + isi * n, x + isi * n);
    }
  };

  /* ---------- Bangun datar ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, a) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); return e; }
  /* Koordinat di kanvas 100 × 80. Belah ketupat: 4 sisi sama. Layang-layang: 2 sisi pendek + 2 sisi panjang. */
  var BENTUK = {
    'Persegi': { t: [[20, 10], [80, 10], [80, 70], [20, 70]], sisi: 4, sudut: 4 },
    'Persegi panjang': { t: [[8, 20], [92, 20], [92, 60], [8, 60]], sisi: 4, sudut: 4 },
    'Jajaran genjang': { t: [[28, 18], [94, 18], [72, 62], [6, 62]], sisi: 4, sudut: 4 },
    'Belah ketupat': { t: [[50, 4], [74, 40], [50, 76], [26, 40]], sisi: 4, sudut: 4 },
    'Layang-layang': { t: [[50, 4], [76, 28], [50, 76], [24, 28]], sisi: 4, sudut: 4 },
    'Trapesium': { t: [[30, 18], [70, 18], [92, 62], [8, 62]], sisi: 4, sudut: 4 },
    'Segitiga': { t: [[15, 68], [85, 68], [50, 9]], sisi: 3, sudut: 3 },
    'Lingkaran': { bulat: [34, 34], sisi: 1, sudut: 0 },
    'Oval': { bulat: [44, 25], sisi: 1, sudut: 0 }
  };
  /* tanda: garis kecil pada sisi yang sama panjang; siku: kotak kecil di sudut siku-siku */
  var SEGITIGA = {
    'Sama sisi': { t: [[15, 68], [85, 68], [50, 7.4]], tanda: [0, 1, 2] },
    'Sama kaki': { t: [[30, 72], [70, 72], [50, 6]], tanda: [1, 2] },
    'Siku-siku': { t: [[20, 70], [86, 70], [20, 10]], siku: true },
    'Sembarang': { t: [[6, 68], [46, 68], [94, 14]] }
  };
  function svgBentuk(data, label) {
    var w = svgEl('svg', { viewBox: '0 0 100 80', 'class': 'mtk-bentuk', role: 'img', 'aria-label': label || 'Gambar bangun datar' });
    if (data.bulat) w.appendChild(svgEl('ellipse', { cx: 50, cy: 40, rx: data.bulat[0], ry: data.bulat[1] }));
    else w.appendChild(svgEl('polygon', { points: data.t.join(' ') }));
    (data.tanda || []).forEach(function (i) {
      var a = data.t[i], b = data.t[(i + 1) % data.t.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, p = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / p * 5, ny = (b[0] - a[0]) / p * 5;
      w.appendChild(svgEl('line', { x1: mx - nx, y1: my - ny, x2: mx + nx, y2: my + ny }));
    });
    if (data.siku) w.appendChild(svgEl('polyline', { points: '20,60 30,60 30,70', 'class': 'mtk-siku' }));
    return w;
  }
  /* Di latihan, bangun diputar-putar: anak cenderung hanya mengenali bentuk yang alasnya mendatar. */
  function figur(data) {
    var sudut = pilihSatu([0, 15, -15, 90, 180]);
    return function () {
      var w = svgBentuk(data), g = svgEl('g', { transform: 'translate(50 40) rotate(' + sudut + ') scale(.86) translate(-50 -40)' });
      while (w.firstChild) g.appendChild(w.firstChild);
      w.appendChild(g); return w;
    };
  }
  var NAMA_DATAR = ['Persegi', 'Persegi panjang', 'Jajaran genjang', 'Belah ketupat', 'Layang-layang', 'Trapesium', 'Segitiga', 'Lingkaran'];

  TOPIK.bentuk = {
    kenal: 'Bangun datar itu rata, bisa digambar di kertas. Kubus dan bola bukan bangun datar, itu bangun ruang.',
    coba: function (k) {
      var p = el('div'), pil = el('div', 'mtk-pilih');
      function g(n) { kosongkan(p); p.appendChild(svgBentuk(BENTUK[n], n)); p.appendChild(kalimat(n)); }
      NAMA_DATAR.forEach(function (n) { pil.appendChild(tombol('', n, function () { g(n); })); });
      k.appendChild(el('p', 'bb-game-tanya', 'Ketuk namanya, lihat bentuknya.')); k.appendChild(pil); k.appendChild(p); g('Persegi');
    },
    soal: function (no) {
      var n = NAMA_DATAR[(no + sesiKe) % NAMA_DATAR.length], lain = acak(NAMA_DATAR.filter(function (x) { return x !== n; })).slice(0, 3);
      return { id: n, langkah: [{ tanya: 'Apa nama bangun ini?', gambar: figur(BENTUK[n]), jawab: n, pilihan: acak([n].concat(lain)), pj: 'Ini ' + n.toLowerCase() + '.' }] };
    }
  };
  TOPIK.sisiSudut = {
    kenal: 'Sisi adalah garis tepinya. Sudut adalah pojok tempat dua sisi bertemu. Lingkaran punya 1 sisi lengkung dan tidak punya sudut.',
    coba: function (k) {
      var nama = ['Segitiga', 'Persegi', 'Persegi panjang', 'Trapesium'], p = el('div'), pil = el('div', 'mtk-pilih');
      function g(n) {
        var d = BENTUK[n], sisi = 0, w = svgEl('svg', { viewBox: '0 0 100 80', 'class': 'mtk-bentuk mtk-hitung', role: 'group', 'aria-label': n }), ket = kalimat('Ketuk tiap sisinya.');
        kosongkan(p); w.appendChild(svgEl('polygon', { points: d.t.join(' ') }));
        d.t.forEach(function (a, i) {
          var b = d.t[(i + 1) % d.t.length], l = svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], role: 'button', tabindex: 0, 'aria-label': 'Sisi ' + (i + 1) });
          function pilih() {
            if (l.classList.contains('on')) return; l.classList.add('on'); sisi++;
            ket.textContent = sisi < d.sisi ? 'Sisi: ' + sisi : n + ': ' + d.sisi + ' sisi dan ' + d.sudut + ' sudut ✓';
          }
          l.addEventListener('click', pilih); l.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pilih(); } });
          w.appendChild(l);
        });
        p.appendChild(w); p.appendChild(ket);
      }
      nama.forEach(function (n) { pil.appendChild(tombol('', n, function () { g(n); })); });
      k.appendChild(pil); k.appendChild(p); g('Segitiga');
    },
    soal: function (no) {
      var n = NAMA_DATAR[(no + sesiKe) % NAMA_DATAR.length], d = BENTUK[n], nm = n.toLowerCase();
      return { id: n, langkah: [
        { tanya: 'Berapa banyak SISI bangun ini?', gambar: figur(BENTUK[n]), jawab: d.sisi, pj: nm + ' punya ' + d.sisi + (n === 'Lingkaran' ? ' sisi lengkung.' : ' sisi.') },
        { tanya: 'Berapa banyak SUDUT bangun ini?', gambar: figur(BENTUK[n]), jawab: d.sudut, pj: nm + ' punya ' + d.sudut + ' sudut.' }
      ] };
    }
  };
  TOPIK.golong = {
    kenal: 'Bangun bisa dikelompokkan menurut bentuknya: segitiga (3 sisi), segi empat (4 sisi), dan lingkaran (tanpa sudut).',
    coba: function (k) {
      [['Segitiga (3 sisi)', ['Segitiga']], ['Segi empat (4 sisi)', ['Persegi', 'Persegi panjang', 'Jajaran genjang', 'Belah ketupat', 'Layang-layang', 'Trapesium']], ['Lingkaran (tanpa sudut)', ['Lingkaran']]].forEach(function (g) {
        k.appendChild(el('p', 'mtk-kalimat', g[0])); var w = el('div', 'mtk-kelompok');
        g[1].forEach(function (n) { w.appendChild(el('span', 'mtk-piring')).appendChild(svgBentuk(BENTUK[n], n)); });
        k.appendChild(w);
      });
    },
    soal: function (no) {
      var G = [['segitiga', function (d) { return d.sisi === 3; }], ['segi empat', function (d) { return d.sisi === 4; }], ['bangun tanpa sudut', function (d) { return d.sudut === 0; }]], g = G[no % 3];
      var cocok = acak(Object.keys(BENTUK).filter(function (n) { return g[1](BENTUK[n]); })), bukan = acak(Object.keys(BENTUK).filter(function (n) { return !g[1](BENTUK[n]); }));
      var benar = cocok.slice(0, Math.min(cocok.length, 3)), semua = acak(benar.concat(bukan.slice(0, 6 - benar.length)));
      return { id: g[0] + semua.slice().sort().join(), langkah: [{ tanya: 'Ketuk SEMUA ' + g[0] + ', lalu tekan Periksa.', jawab: benar, banyak: true, pilihan: semua, rupa: function (v) { return svgBentuk(BENTUK[v], v); }, pj: 'Jawabannya: ' + benar.join(', ').toLowerCase() + '.' }] };
    }
  };
  TOPIK.jenisSegitiga = {
    kenal: 'Sama sisi: 3 sisi sama panjang. Sama kaki: 2 sisi sama panjang. Siku-siku: ada sudut tegak. Sembarang: semua sisi berbeda. Garis kecil = sisi yang sama panjang.',
    coba: function (k) {
      var p = el('div'), pil = el('div', 'mtk-pilih');
      function g(n) { kosongkan(p); p.appendChild(svgBentuk(SEGITIGA[n], 'Segitiga ' + n)); p.appendChild(kalimat('Segitiga ' + n.toLowerCase())); }
      Object.keys(SEGITIGA).forEach(function (n) { pil.appendChild(tombol('', n, function () { g(n); })); });
      k.appendChild(pil); k.appendChild(p); g('Sama sisi');
    },
    soal: function (no) {
      var K = Object.keys(SEGITIGA), n = K[(no + sesiKe) % K.length], balik = no >= 4;
      return { id: n + balik, langkah: [{ tanya: balik ? 'Segitiga ini jenisnya apa? Perhatikan sisi dan sudutnya.' : 'Apa nama segitiga ini?', gambar: figur(SEGITIGA[n]), jawab: n, pilihan: acak(K), pj: 'Ini segitiga ' + n.toLowerCase() + '.' }] };
    }
  };
  TOPIK.sifat = {
    kenal: 'Persegi: 4 sisi sama panjang, 4 sudut siku-siku. Persegi panjang: sisi yang berhadapan sama panjang, 4 sudut siku-siku.',
    coba: function (k) {
      ['Persegi', 'Persegi panjang'].forEach(function (n) { k.appendChild(svgBentuk(BENTUK[n], n)); k.appendChild(kalimat(n + (n === 'Persegi' ? ': semua sisi sama panjang' : ': panjang dan lebar berbeda'))); });
    },
    soal: function (no) {
      var Q = [
        ['Bangun yang 4 sisinya sama panjang dan 4 sudutnya siku-siku adalah …', 'Persegi', ['Persegi', 'Persegi panjang', 'Segitiga']],
        ['Apa persamaan persegi dan persegi panjang?', 'Sama-sama punya 4 sisi', ['Sama-sama punya 4 sisi', 'Semua sisinya sama panjang', 'Ukurannya selalu sama']],
        ['Permukaan uang logam berbentuk …', 'Lingkaran', ['Lingkaran', 'Persegi', 'Segitiga']],
        ['Papan tulis biasanya berbentuk …', 'Persegi panjang', ['Persegi panjang', 'Lingkaran', 'Segitiga']],
        ['Rambu dilarang parkir berbentuk …', 'Lingkaran', ['Lingkaran', 'Segitiga', 'Persegi panjang']],
        ['Mana yang BUKAN bangun datar?', 'Bola', ['Bola', 'Persegi', 'Lingkaran']],
        ['Pada persegi panjang, sisi yang berhadapan …', 'Sama panjang', ['Sama panjang', 'Selalu berbeda', 'Melengkung']],
        ['Garis keliling lingkaran itu …', 'Lengkung', ['Lengkung', 'Lurus', 'Bersudut']]
      ][no];
      return { id: 'q' + no, langkah: [{ tanya: Q[0], jawab: Q[1], pilihan: acak(Q[2]), pj: 'Jawabannya: ' + Q[1].toLowerCase() + '.' }] };
    }
  };

  /* Kertas berpetak: titik [x, y] dalam satuan petak */
  var PETAK_X = 6, PETAK_Y = 5;
  function cekGambar(syarat, t) {
    if (t.length !== syarat.titik) return false;
    var xs = t.map(function (p) { return p[0]; }), ys = t.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    function pojok() { return t.every(function (p) { return (p[0] === x0 || p[0] === x1) && (p[1] === y0 || p[1] === y1); }); }
    var luas2 = t.length === 3 ? (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]) : 0;
    if (syarat.jenis === 'segitiga') return luas2 !== 0;
    if (syarat.jenis === 'siku') return pojok() && x1 - x0 === syarat.datar && y1 - y0 === syarat.tegak;
    return pojok() && x1 - x0 === syarat.datar && y1 - y0 === syarat.tegak;   /* persegi / persegi panjang */
  }
  function kertas(n, ubah) {
    var S = 40, P = 20, t = [], mati = false;
    var w = svgEl('svg', { viewBox: '0 0 ' + (PETAK_X * S + 2 * P) + ' ' + (PETAK_Y * S + 2 * P), 'class': 'mtk-petak', role: 'group', 'aria-label': 'Kertas berpetak. Ketuk ' + n + ' titik.' });
    var i, j;
    for (i = 0; i <= PETAK_X; i++) w.appendChild(svgEl('line', { x1: P + i * S, y1: P, x2: P + i * S, y2: P + PETAK_Y * S, 'class': 'mtk-kisi' }));
    for (j = 0; j <= PETAK_Y; j++) w.appendChild(svgEl('line', { x1: P, y1: P + j * S, x2: P + PETAK_X * S, y2: P + j * S, 'class': 'mtk-kisi' }));
    var bentukG = w.appendChild(svgEl('polygon', { points: '', 'class': 'mtk-gambar' })), titikG = [];
    function gambar() {
      /* titik diurutkan melingkar supaya garisnya tidak menyilang */
      var cx = 0, cy = 0; t.forEach(function (p) { cx += p[0] / t.length; cy += p[1] / t.length; });
      var urut = t.slice().sort(function (a, b) { return Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx); });
      bentukG.setAttribute('points', t.length === n ? urut.map(function (p) { return (P + p[0] * S) + ',' + (P + p[1] * S); }).join(' ') : '');
    }
    for (i = 0; i <= PETAK_X; i++) for (j = 0; j <= PETAK_Y; j++) (function (x, y) {
      var c = svgEl('circle', { cx: P + x * S, cy: P + y * S, r: 19, 'class': 'mtk-titikpetak', role: 'button', tabindex: 0, 'aria-label': 'Titik kolom ' + (x + 1) + ' baris ' + (y + 1), 'aria-pressed': 'false' });
      function pilih() {
        if (mati) return;
        var k = -1; t.forEach(function (p, idx) { if (p[0] === x && p[1] === y) k = idx; });
        if (k >= 0) t.splice(k, 1); else if (t.length < n) t.push([x, y]); else return;
        c.setAttribute('aria-pressed', String(k < 0)); gambar(); if (ubah) ubah(t);
      }
      c.addEventListener('click', pilih); c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pilih(); } });
      titikG.push(w.appendChild(c));
    })(i, j);
    return { el: w, titik: function () { return t; }, kunci: function () { mati = true; }, hapus: function () { t = []; titikG.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); }); gambar(); } };
  }
  function contohGambar(sy) {
    var t = sy.jenis === 'segitiga' ? [[1, 1], [1, 4], [5, 4]] : sy.jenis === 'siku' ? [[1, 0], [1, sy.tegak], [1 + sy.datar, sy.tegak]] : [[0, 0], [sy.datar, 0], [sy.datar, sy.tegak], [0, sy.tegak]];
    var w = svgEl('svg', { viewBox: '-1 -1 ' + (PETAK_X + 2) + ' ' + (PETAK_Y + 2), 'class': 'mtk-bentuk mtk-contoh', role: 'img', 'aria-label': 'Contoh jawaban' });
    w.appendChild(svgEl('polygon', { points: t.join(' ') }));
    return w;
  }
  TOPIK.gambar = {
    kenal: 'Menggambar di kertas berpetak: letakkan titik di pojok-pojoknya, lalu garisnya tersambung sendiri. Di rumah, coba juga menjiplak uang logam untuk membuat lingkaran.',
    coba: function (k) {
      var ket = kalimat('Ketuk 3 titik untuk membuat segitiga.'), kr = kertas(3, function (t) { ket.textContent = t.length < 3 ? 'Titik: ' + t.length + ' dari 3' : cekGambar({ jenis: 'segitiga', titik: 3 }, t) ? 'Jadi segitiga! ✓' : 'Tiga titiknya segaris. Geser salah satu.'; });
      k.appendChild(ket); k.appendChild(kr.el); k.appendChild(tombol('bb-tombol bb-tombol-abu', 'Hapus', function () { kr.hapus(); ket.textContent = 'Ketuk 3 titik untuk membuat segitiga.'; }));
    },
    soal: function (no) {
      var sy, tanya, a, b;
      if (no === 0) { sy = { jenis: 'segitiga', titik: 3 }; tanya = 'Buat sebuah segitiga.'; }
      else if (no === 1 || no === 4 || no === 6) { a = no === 1 ? 2 : no === 4 ? 3 : acakInt(4, 5); sy = { jenis: 'persegi', titik: 4, datar: a, tegak: a }; tanya = 'Buat persegi dengan sisi ' + a + ' petak.'; }
      else if (no === 2 || no === 5 || no === 7) { a = acakInt(3, 6); do { b = acakInt(2, 5); } while (b === a); sy = { jenis: 'panjang', titik: 4, datar: a, tegak: b }; tanya = 'Buat persegi panjang: mendatar ' + a + ' petak, tegak ' + b + ' petak.'; }
      else { a = acakInt(2, 4); b = acakInt(3, 5); sy = { jenis: 'siku', titik: 3, datar: a, tegak: b }; tanya = 'Buat segitiga siku-siku: sisi datar ' + a + ' petak, sisi tegak ' + b + ' petak.'; }
      return { id: tanya + no, langkah: [{ tanya: tanya, petak: sy, pj: 'Lihat contoh jawabannya.', jawab: true }] };
    }
  };

  /* Daftar pelajaran matematika ditambahkan setelah pelajaran lain */
  if (window.BIMBEL100_DATA) {
    window.BIMBEL100_DATA.pelajaran.push(
      { id: 'm1', mapel: 'mtk', judul: 'Perkalian', seri: 'Matematika Kelas 2', video: '', gambar: '/img/bimbel100-mtk-kali.svg', soal: [],
        mtk: ['kelompok', 'susunan', 'khusus', 'tiga', 'puluh', 'faktor', 'ceritaKali'],
        bagian: ['Kelompok yang Sama', 'Susunan Baris', 'Kali 0, 1, 2, dan 10', 'Kali Tiga Bilangan', 'Bilangan Belasan dan Puluhan', 'Cari Pasangan Faktor', 'Soal Cerita Perkalian'] },
      { id: 'm2', mapel: 'mtk', judul: 'Pembagian dan Hitung Campuran', seri: 'Matematika Kelas 2', video: '', gambar: '/img/bimbel100-mtk-bagi.svg', soal: [],
        mtk: ['bagi', 'kurang', 'keluarga', 'bagiKhusus', 'bersusun', 'ganjilGenap', 'bagiTiga', 'campur', 'ceritaBagi', 'ceritaDua'],
        bagian: ['Bagi Rata', 'Lompat Mundur', 'Kebalikan Perkalian', 'Dibagi 1 dan Dirinya Sendiri', 'Membagi Bilangan Besar', 'Ganjil dan Genap', 'Membagi Tiga Bilangan', 'Hitung Campuran', 'Soal Cerita Pembagian', 'Soal Cerita Dua Langkah'] },
      { id: 'm3', mapel: 'mtk', judul: 'Bangun Datar', seri: 'Matematika Kelas 2', video: '', gambar: '/img/bimbel100-mtk-datar.svg', soal: [],
        mtk: ['bentuk', 'sisiSudut', 'golong', 'jenisSegitiga', 'sifat', 'gambar'],
        bagian: ['Nama Bangun Datar', 'Sisi dan Sudut', 'Mengelompokkan Bangun', 'Jenis Segitiga', 'Persegi, Persegi Panjang, Lingkaran', 'Menggambar di Kertas Berpetak'] }
    );
  }

  function buatSoal(topik) {
    var daftar = [], pakai = {};
    for (var i = 0; i < JML_SOAL; i++) {
      var s, coba = 0;
      do { s = TOPIK[topik].soal(i); coba++; } while (pakai[s.id] && coba < 40);
      pakai[s.id] = true; daftar.push(s);
    }
    return daftar;
  }

  /* Soal pengganti untuk putaran perbaikan: sejenis, tetapi isi atau jawabannya tidak sama dengan soal lama.
   * Sebagian topik (bangun datar) hanya punya 8 variasi, jadi nomor lain dicoba kalau nomor yang sama menghasilkan soal yang sama. */
  function cap(s) { return s.langkah.map(function (L) { return L.tanya + '|' + (Array.isArray(L.jawab) ? L.jawab.slice().sort().join() : L.jawab) + '|' + (L.petak ? JSON.stringify(L.petak) : ''); }).join(';'); }
  function soalBaru(topik, lama) {
    var nomor = [lama.no].concat(acak(ulang(JML_SOAL, 0).map(function (_, i) { return i; })));
    var s;
    for (var i = 0; i < nomor.length; i++) {
      for (var k = 0; k < 6; k++) { s = TOPIK[topik].soal(nomor[i]); if (cap(s) !== cap(lama)) { s.no = lama.no; return s; } }
    }
    s.no = lama.no; return s;
  }

  /* ---------- Layar ---------- */
  function dua(induk) {
    var w = induk.appendChild(el('div', 'mtk-dua'));
    return { kiri: w.appendChild(el('div', 'mtk-kiri')), kanan: w.appendChild(el('div', 'mtk-kanan')) };
  }
  /* Saat latihan judul besar disembunyikan supaya soal dan tombol jawab muat di satu layar HP */
  function mode(latihan) { var v = document.getElementById('vMtk'); if (v) v.classList.toggle('mtk-mode-latihan', latihan); }

  var sesiKe = 0, ketikAktif = null, berjalan = false;   /* berjalan = ada putaran latihan yang belum selesai */
  function buka(topik, hook) {
    var T = TOPIK[topik], isi = document.getElementById('bbMtkIsi'), info = document.getElementById('bbMtkInfo');
    var sesi = ++sesiKe; ketikAktif = null; berjalan = false;
    function bintangUntuk(b, t) { var p = Math.round(b / t * 100); return p >= 90 ? 3 : p >= 60 ? 2 : 1; }   /* sama dengan server (bimbel_simpan) */

    function cobaDulu() {
      sesiKe === sesi && (ketikAktif = null);
      document.getElementById('bbMtkSimpan').hidden = true;
      kosongkan(isi); info.textContent = 'Langkah 1 · Coba dulu';
      mode(false);
      var d = dua(isi), lalu = hook.terbaik;   /* nilai terbaik sebelumnya, null = belum pernah */
      if (lalu != null) d.kiri.appendChild(el('p', 'mtk-semangat', lalu >= 100 ? 'Nilaimu di sini sudah 100 ✓ Latihan lagi supaya makin lancar.' : 'Nilai terbaikmu ' + lalu + '. ' + S.pilih('kembali')));
      d.kiri.appendChild(el('p', 'mtk-kenal', T.kenal));
      var k = el('div', 'bb-kartu bb-pad mtk-lab'); T.coba(k); d.kanan.appendChild(k);
      /* di HP tombol ini tampil di bawah alat coba (lihat urutan di CSS) */
      d.kiri.appendChild(tombol('bb-tombol mtk-mulai', 'Aku siap latihan · ' + JML_SOAL + ' soal', function () { latihan(); }));
      window.scrollTo(0, 0);
    }

    /* ulangi = soal-soal yang belum benar (putaran perbaikan). Nilai = soal yang sudah beres dari JML_SOAL. */
    function latihan(ulangi) {
      var daftar = buatSoal(topik), no = 0, benar = 0, salah = [], meleset = [], beruntun = 0;
      var perbaikan = Array.isArray(ulangi);
      if (perbaikan) daftar = ulangi.map(function (s) { return soalBaru(topik, s); }); else daftar.forEach(function (s, i) { s.no = i; });
      berjalan = true;
      function soal() {
        var s = daftar[no], ke = 0, bersih = true;
        var sapaan = perbaikan && no === 0 ? S.pilih('perbaikan') : S.diSoal(no, daftar.length);
        function langkah() {
          var L = s.langkah[ke], percobaan = 1, terkunci = false, ketik = '';
          kosongkan(isi); info.textContent = 'Langkah 2 · Soal ' + (no + 1) + ' dari ' + daftar.length;
          var bar = el('div', 'bb-bar'), i = el('i'); i.style.width = Math.round(no / daftar.length * 100) + '%'; bar.appendChild(i); isi.appendChild(bar);
          if (perbaikan) info.textContent = 'Perbaikan menuju 100 · Soal ' + (no + 1) + ' dari ' + daftar.length;
          if (sapaan && ke === 0) isi.appendChild(el('p', 'mtk-semangat', sapaan));
          mode(true);
          var d = dua(isi), bagian = L.tanya.split('\n\n'), tanyaAkhir = bagian.pop();
          bagian.forEach(function (t) { d.kiri.appendChild(el('p', t.length > 30 ? 'mtk-cerita' : 'mtk-ekspresi', t)); });
          var h = el('h2', 'bb-soal mtk-soal', tanyaAkhir); h.tabIndex = -1; d.kiri.appendChild(h);
          if (L.gambar) d.kiri.appendChild(L.gambar());
          var bantu = el('div', 'mtk-bantu'), umpan = el('p', 'bb-umpan'); umpan.setAttribute('role', 'status'); umpan.setAttribute('aria-live', 'polite');
          var area = el('div'), lanjut = el('div', 'mtk-lanjut');

          function nilai(cocok, tandai) {
            if (terkunci) return;
            if (cocok) {
              terkunci = true; umpan.className = 'bb-umpan benar'; beruntun = percobaan === 1 ? beruntun + 1 : 0;
              umpan.textContent = S.pilih(percobaan === 2 ? 'bangkit' : beruntun >= 3 ? 'beruntun' : 'benar');
              tandai(true); tutup(); return;
            }
            beruntun = 0;
            if (bersih) { bersih = false; meleset.push(s.no); salah.push({ s: L.tanya, pj: L.pj }); }
            tandai(false); umpan.className = 'bb-umpan salah';
            if (percobaan === 1) {
              percobaan = 2; umpan.textContent = S.pilih('salahPertama') + (L.bantu ? ' Lihat bantuannya.' : '');
              if (L.bantu) bantu.appendChild(L.bantu());
              return;
            }
            terkunci = true; umpan.textContent = S.pilih('salahKedua') + ' ' + L.pj; tutup(true);
          }
          function tutup(tunjuk) {
            [].forEach.call(area.querySelectorAll('.mtk-pad, .mtk-papan, .mtk-aksi'), function (x) { x.hidden = true; });
            [].forEach.call(area.querySelectorAll('button'), function (b) {
              b.disabled = true;
              if (tunjuk && b.dataset.v !== undefined && [].concat(L.jawab).indexOf(b.dataset.v) >= 0) b.classList.add('benar');
            });
            var terakhirLangkah = ke + 1 >= s.langkah.length, terakhir = terakhirLangkah && no + 1 >= daftar.length;
            if (terakhirLangkah && bersih) benar++;
            var nb = tombol('bb-tombol', terakhir ? 'Lihat hasil' : 'Lanjut', function () {
              if (!terakhirLangkah) { ke++; langkah(); } else if (!terakhir) { no++; soal(); } else hasil(meleset, salah, perbaikan, daftar);
            });
            lanjut.appendChild(nb); ketikAktif = null; nb.focus({ preventScroll: false });
          }

          if (L.petak) {
            var kr = kertas(L.petak.titik);
            area.appendChild(kr.el);
            var baris = el('div', 'mtk-pilih mtk-pilih-2 mtk-aksi');
            baris.appendChild(tombol('', 'Hapus', function () { if (!terkunci) kr.hapus(); }));
            baris.appendChild(tombol('', 'Periksa', function () {
              if (kr.titik().length < L.petak.titik) { umpan.textContent = 'Ketuk ' + L.petak.titik + ' titik dulu.'; return; }
              nilai(cekGambar(L.petak, kr.titik()), function () {});
              if (terkunci) { kr.kunci(); if (!cekGambar(L.petak, kr.titik())) bantu.appendChild(contohGambar(L.petak)); }
              else kr.hapus();
            }));
            area.appendChild(baris);
          } else if (L.banyak) {
            var grid = el('div', 'mtk-pilih mtk-pilih-2');
            L.pilihan.forEach(function (v) {
              var b = tombol('', L.rupa ? '' : v, function () { b.classList.remove('salah'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); });
              if (L.rupa) { b.appendChild(L.rupa(v)); b.setAttribute('aria-label', v); }
              b.dataset.v = v; b.setAttribute('aria-pressed', 'false'); grid.appendChild(b);
            });
            area.appendChild(grid);
            area.appendChild(tombol('bb-tombol bb-tombol-abu', 'Periksa', function () {
              var pilih = [].filter.call(grid.children, function (b) { return b.getAttribute('aria-pressed') === 'true'; });
              if (!pilih.length) { umpan.textContent = 'Ketuk dulu pilihanmu.'; return; }
              var cocok = pilih.length === L.jawab.length && pilih.every(function (b) { return L.jawab.indexOf(b.dataset.v) >= 0; });
              nilai(cocok, function (ok) { pilih.forEach(function (b) { if (ok) b.classList.add('benar'); else if (L.jawab.indexOf(b.dataset.v) < 0) b.classList.add('salah'); }); });
            }));
          } else if (L.pilihan) {
            var daftarP = el('div', 'mtk-pilih mtk-pilih-2');
            L.pilihan.forEach(function (v) {
              var b = tombol('', v, function () { nilai(v === L.jawab, function (ok) { b.classList.add(ok ? 'benar' : 'salah'); if (!ok) b.disabled = true; }); });
              b.dataset.v = v; daftarP.appendChild(b);
            });
            area.appendChild(daftarP);
          } else {
            var layar = el('output', 'mtk-layar', '?'); layar.setAttribute('aria-label', 'Jawabanmu');
            var pad = el('div', 'mtk-pad');
            var tekan = function (t) {
              if (terkunci) return;
              if (t === 'hapus') ketik = ketik.slice(0, -1);
              else if (t === 'ok') {
                if (!ketik) { umpan.textContent = 'Ketik angkanya dulu.'; return; }
                var v = Number(ketik);
                nilai(v === L.jawab, function (ok) { layar.className = 'mtk-layar ' + (ok ? 'benar' : 'salah'); });
                if (!terkunci) ketik = '';   /* percobaan kedua mulai dari kosong */
                else if (v !== L.jawab) layar.textContent = String(v);
                return;
              } else if (ketik.length < 3) ketik = (ketik === '0' ? '' : ketik) + t;
              layar.className = 'mtk-layar'; layar.textContent = ketik || '?';
            };
            ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'hapus', '0', 'ok'].forEach(function (t) {
              var b = tombol(t === 'ok' ? 'mtk-ok' : '', t === 'hapus' ? '⌫' : t === 'ok' ? 'Periksa' : t, function (e) { tekan(t); if (e.detail > 0) b.blur(); });   /* klik mouse/sentuh: lepas fokus supaya Enter berarti Periksa */
              if (t === 'hapus') b.setAttribute('aria-label', 'Hapus');
              pad.appendChild(b);
            });
            area.appendChild(layar); area.appendChild(pad);
            area.appendChild(el('p', 'mtk-papan', 'Bisa juga pakai keyboard: angka, lalu Enter.'));
            ketikAktif = tekan;
          }
          if (L.pilihan || L.petak) ketikAktif = null;
          d.kiri.appendChild(bantu); d.kanan.appendChild(area); d.kanan.appendChild(umpan); d.kanan.appendChild(lanjut);
          window.scrollTo(0, 0); h.focus({ preventScroll: true });
        }
        langkah();
      }
      soal();
    }

    function hasil(meleset, salah, perbaikan, putaran) {
      var total = JML_SOAL, benar = total - meleset.length, poin = S.nilai(benar, total), n = bintangUntuk(benar, total);
      berjalan = false;
      ketikAktif = null; kosongkan(isi); info.textContent = 'Hasil'; mode(true);
      var d = salah.length ? dua(isi) : { kiri: isi };
      var angkaBesar = el('p', 'bb-nilai' + (poin === 100 ? ' penuh' : '')); angkaBesar.appendChild(el('small', '', 'Nilaimu')); angkaBesar.appendChild(el('b', '', String(poin)));
      d.kiri.appendChild(angkaBesar);
      var bs = el('div', 'bb-bintang'); bs.setAttribute('role', 'img'); bs.setAttribute('aria-label', n + ' dari 3 bintang');
      for (var i = 1; i <= 3; i++) bs.appendChild(el('span', i <= n ? 'on' : '', '★'));
      d.kiri.appendChild(bs);
      d.kiri.appendChild(el('h2', 'bb-judul bb-judul-s mtk-tengah', (perbaikan && poin < 100 && meleset.length < putaran.length ? S.pilih('naik') : S.pilih(S.kelompokNilai(poin)))));
      d.kiri.appendChild(el('p', 'bb-sapa mtk-tengah', poin === 100 ? benar + ' dari ' + total + ' soal beres.' : benar + ' dari ' + total + ' soal beres. Perbaiki ' + meleset.length + ' soal lagi untuk dapat 100.'));
      var aksi = el('div', 'bb-aksi');
      if (poin < 100) aksi.appendChild(tombol('bb-tombol', 'Perbaiki ' + meleset.length + ' soal · kejar 100', function () { latihan(putaran.filter(function (s) { return meleset.indexOf(s.no) >= 0; })); }));
      else if (hook.berikut) aksi.appendChild(tombol('bb-tombol', 'Bagian berikutnya', hook.berikut));
      aksi.appendChild(tombol('bb-tombol bb-tombol-abu', 'Latihan lagi (soal baru)', function () { latihan(); }));
      aksi.appendChild(tombol('bb-tombol bb-tombol-abu', 'Kembali ke daftar bagian', hook.kembali));
      d.kiri.appendChild(aksi);
      if (salah.length) {
        var box = el('article', 'bb-kartu bb-pad'); box.appendChild(el('h2', 'bb-h3', 'Yuk ulangi yang ini'));
        var ul = el('ul', 'bb-salah'); salah.forEach(function (x) { var li = el('li'); li.appendChild(el('b', 'mtk-baris-baru', x.s)); li.appendChild(el('div', 'v', x.pj)); ul.appendChild(li); });
        box.appendChild(ul); d.kanan.appendChild(box);
      }
      window.scrollTo(0, 0);
      hook.selesai(benar, total, n, perbaikan);
    }

    cobaDulu();
  }

  /* Papan ketik komputer juga bisa dipakai (hanya saat layar latihan terbuka) */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', function (e) {
      var v = document.getElementById('vMtk');
      if (!ketikAktif || !v || v.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) ketikAktif(e.key);
      else if (e.key === 'Backspace') ketikAktif('hapus');
      else if (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON')) ketikAktif('ok');
      else return;
      e.preventDefault();
    });
  }

  window.MTO_MTK = { buka: buka, sedangLatihan: function () { return berjalan; }, _uji: { soalBaru: soalBaru, TOPIK: TOPIK, buatSoal: buatSoal, pasanganFaktor: pasanganFaktor, cekGambar: cekGambar, BENTUK: BENTUK } };
})();
