/* Mesin Bimbel 100: Beranda (daftar pelajaran) -> Pelajaran (video + daftar bagian) -> Kuis per bagian -> Hasil (bintang).
 * Data dari window.BIMBEL100_DATA.pelajaran. Soal tanpa kunci jawaban (k == null) tidak ditampilkan.
 * Fitur:
 *  - Kuis per bagian (mini-kuis), bintang 1-3 per bagian (hanya selama halaman terbuka).
 *  - Klip video di menit jawabannya: dari pelajaran.klip = [{no, mulai, selesai, yakin}] (lihat bimbel100-data.js).
 *    Soal yang punya klip: bila salah, anak diberi kesempatan kedua setelah menonton klip.
 *  - "Dengarkan soal": suara bawaan perangkat (Web Speech), hanya muncul bila perangkat punya suara bahasa Indonesia.
 *  - Umpan balik ramah anak: pujian bervariasi, jawaban salah berwarna jingga lembut (bukan merah).
 * Nilai TIDAK disimpan ke server. Semua teks dipasang lewat textContent. */
(function () {
  'use strict';
  var D = window.BIMBEL100_DATA;
  var $ = function (id) { return document.getElementById(id); };
  var HURUF = ['A', 'B', 'C', 'D'];
  var PUJI = ['Benar! Hebat!', 'Pintar sekali!', 'Keren, tepat sekali!', 'Betul! Kamu hebat!'];
  var P = null;                 /* pelajaran yang sedang dibuka */
  var bi = 0;                   /* indeks bagian yang sedang dikerjakan */
  var daftar = [], idx = 0, benar = 0, salah = [], terkunci = false, urut = [], kunciPos = 0, percobaan = 1;
  var bintang = {};             /* 'idPelajaran:bagian' -> 1..3, hanya di memori */

  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function tampil(nama) {
    berhenti(); hapusKlip();   /* suara dan klip tidak boleh lanjut berbunyi di layar lain */
    ['Beranda', 'Materi', 'Baca', 'Kuis', 'Hasil'].forEach(function (n) { var v = $('v' + n); if (v) v.hidden = (n.toLowerCase() !== nama); });
    window.scrollTo(0, 0);
  }

  /* ---------- Video ---------- */
  function detik(x) {
    if (typeof x === 'number') return isFinite(x) ? x : null;
    if (typeof x !== 'string') return null;
    var p = x.trim().split(':').map(Number); if (!p.length || p.length > 3 || p.some(isNaN)) return null;
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0];
  }
  function iframeVideo(mulai, selesai, auto) {
    var u = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(P.video) + '?rel=0&modestbranding=1&playsinline=1';
    if (mulai != null) u += '&start=' + Math.max(0, Math.floor(mulai));
    if (selesai != null) u += '&end=' + Math.floor(selesai);
    if (auto) u += '&autoplay=1';
    var f = document.createElement('iframe');
    f.src = u; f.title = P.seri + ': ' + P.judul; f.allowFullscreen = true;
    f.setAttribute('allow', 'autoplay; accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    return f;
  }
  function kosongkan(h) { while (h.firstChild) h.removeChild(h.firstChild); }
  function pasangVideo(mulai, selesai, auto) { var h = $('bbVideo'); kosongkan(h); h.appendChild(iframeVideo(mulai, selesai, auto)); }
  function hentikanVideo() { kosongkan($('bbVideo')); }

  /* ---------- Klip jawaban ---------- */
  function petaKlip(pel) {
    if (pel._klip) return pel._klip;
    var m = {};
    (pel.video ? (pel.klip || []) : []).forEach(function (k) {   /* tanpa video, klip tidak dipakai */
      if (!k || k.yakin === 'rendah') return;             /* menit yang diragukan tidak dipakai */
      var a = detik(k.mulai), b = detik(k.selesai);
      if (a == null || a < 0) return;
      m[k.no] = { a: a, b: (b != null && b > a) ? b : null };
    });
    pel._klip = m; return m;
  }
  function hapusKlip() { $('bbKlip').hidden = true; kosongkan($('bbKlipVideo')); $('bbKlipVideo').hidden = true; $('btnKlip').textContent = '▶ Putar bagian jawabannya'; }
  function tampilKlip(k, judul) {
    if (!k) return;
    $('bbKlipJudul').textContent = judul; $('bbKlip').hidden = false; $('btnKlip').dataset.a = k.a; $('btnKlip').dataset.b = k.b == null ? '' : k.b;
  }
  function putarKlip() {
    var b = $('btnKlip'), v = $('bbKlipVideo');
    kosongkan(v); v.hidden = false;
    v.appendChild(iframeVideo(Number(b.dataset.a), b.dataset.b === '' ? null : Number(b.dataset.b), true));
    b.textContent = '↻ Putar lagi';
  }

  /* ---------- Dengarkan soal ---------- */
  var tts = window.speechSynthesis || null, suaraId = null, ucapanKini = null;
  function cariSuara() {
    if (!tts || !tts.getVoices) return null;
    var v = tts.getVoices() || [];
    for (var i = 0; i < v.length; i++) if (/^id([-_]|$)/i.test(v[i].lang || '')) return v[i];
    return null;
  }
  function segarkanDengar() { suaraId = cariSuara(); $('btnDengar').hidden = !suaraId || $('vKuis').hidden; }
  function berhenti() { ucapanKini = null; if (tts) { try { tts.cancel(); } catch (e) { /* abaikan */ } } var t = $('bbDengarTeks'); if (t) t.textContent = 'Dengarkan soal'; }
  function bacakan() {
    if (!suaraId) return;
    if (tts.speaking) { berhenti(); return; }
    var s = daftar[idx];
    var teks = s.q + '. ' + urut.map(function (asli, n) { return 'Pilihan ' + HURUF[n] + '. ' + s.o[asli]; }).join('. ');
    var u = new SpeechSynthesisUtterance(teks);
    u.lang = suaraId.lang; u.rate = 0.85;
    try { u.voice = suaraId; } catch (e) { /* tetap bicara memakai bahasa (lang) */ }
    ucapanKini = u;
    u.onend = u.onerror = function () { if (ucapanKini === u) { ucapanKini = null; $('bbDengarTeks').textContent = 'Dengarkan soal'; } };   /* callback ucapan lama diabaikan */
    $('bbDengarTeks').textContent = 'Berhenti';
    tts.speak(u);
  }

  /* ---------- Kuis ---------- */
  function soalAktif(pel) { return pel.soal.filter(function (s) { return s.k !== null && s.k !== undefined && (!s.cek || D.TAMPILKAN_CEK); }); }
  function soalBagian(pel, i) { return soalAktif(pel).filter(function (s) { return s.b === i; }); }

  /* Urutan pilihan diacak tiap soal (kecuali pilihan berupa angka, supaya tetap berurutan) */
  function acak(s) {
    var u = s.o.map(function (_, n) { return n; });
    if (s.o.every(function (t) { return /^\d/.test(t); })) return u;
    for (var i = u.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = u[i]; u[i] = u[j]; u[j] = t; }
    return u;
  }
  function soalKe(i) {
    berhenti(); hapusKlip();
    var s = daftar[i]; idx = i; terkunci = false; percobaan = 1;
    urut = acak(s); kunciPos = urut.indexOf(s.k);
    $('bbHitung').textContent = (i + 1) + ' dari ' + daftar.length;
    var p = Math.round(i / daftar.length * 100);
    $('bbBarIsi').style.width = p + '%'; $('bbBar').setAttribute('aria-valuenow', String(p));
    $('bbBagianNama').textContent = 'Bagian ' + (bi + 1) + ' · ' + P.bagian[bi];
    $('bbSoal').textContent = s.q;
    var u = $('bbUmpan'); u.textContent = ''; u.className = 'bb-umpan';
    kosongkan($('bbPenjelasan'));   /* kosong = tidak terlihat; wadah tetap ada supaya pembaca layar membacakan isinya */
    $('btnLanjut').hidden = true;
    $('btnLanjut').textContent = (i === daftar.length - 1) ? 'Lihat hasil' : 'Lanjut';
    var box = $('bbOpsi'); box.textContent = '';
    urut.forEach(function (asli, n) {
      var b = el('button'); b.type = 'button';
      b.appendChild(el('span', 'bb-h', HURUF[n])); b.appendChild(el('span', '', s.o[asli]));
      b.addEventListener('click', function () { jawab(n); });
      box.appendChild(b);
    });
    segarkanDengar();
    $('bbSoal').focus({ preventScroll: true });
  }

  function kunciSemua() { var t = $('bbOpsi').children; for (var i = 0; i < t.length; i++) t[i].disabled = true; }
  function selesaiSoal() { terkunci = true; kunciSemua(); var l = $('btnLanjut'); l.hidden = false; l.focus({ preventScroll: false }); }

  /* Jawaban benar + penjelasan (s.pj, opsional) ditampilkan setelah anak salah dan jawabannya dibuka */
  function tampilPenjelasan(s) {
    var h = $('bbPenjelasan'); kosongkan(h);
    var a = el('p'); a.appendChild(el('b', '', 'Jawaban yang benar: ')); a.appendChild(document.createTextNode(s.o[s.k])); h.appendChild(a);
    if (s.pj) { var b = el('p'); b.appendChild(el('b', '', 'Penjelasan: ')); b.appendChild(document.createTextNode(s.pj)); h.appendChild(b); }
  }

  function jawab(n) {
    if (terkunci) return;
    berhenti();
    var s = daftar[idx], tombol = $('bbOpsi').children, u = $('bbUmpan'), klip = petaKlip(P)[s.no] || null;
    if (n === kunciPos) {
      if (percobaan === 1) benar++;
      tombol[n].classList.add('benar');
      u.textContent = percobaan === 1 ? PUJI[Math.floor(Math.random() * PUJI.length)] : 'Betul! Sekarang kamu sudah tahu jawabannya.';
      u.className = 'bb-umpan benar';
      if (percobaan === 2) tampilPenjelasan(s);   /* benar di percobaan kedua (setelah klip): tetap beri penjelasan */
      tampilKlip(klip, 'Mau lihat lagi di video?');
      selesaiSoal(); return;
    }
    tombol[n].classList.add('salah'); tombol[n].disabled = true;
    if (percobaan === 1) salah.push({ s: s, jawab: s.o[urut[n]] });
    if (percobaan === 1 && klip) {
      /* Ada klip: jangan buka jawabannya dulu. Tonton klip, lalu coba lagi. */
      percobaan = 2;
      u.textContent = 'Belum tepat. Tonton klipnya, lalu coba lagi.'; u.className = 'bb-umpan salah';
      tampilKlip(klip, 'Yuk lihat jawabannya di video');
      return;
    }
    tombol[kunciPos].classList.add('benar');
    u.textContent = 'Belum tepat. Jawaban yang benar sudah ditandai hijau.'; u.className = 'bb-umpan salah';
    tampilPenjelasan(s);
    tampilKlip(klip, 'Yuk lihat jawabannya di video');
    selesaiSoal();
  }

  function lanjut() { if (idx + 1 < daftar.length) soalKe(idx + 1); else hasil(); }

  function bintangUntuk(persen) { return persen >= 90 ? 3 : persen >= 60 ? 2 : 1; }

  function hasil() {
    var total = daftar.length, persen = Math.round(benar / total * 100), n = bintangUntuk(persen);
    var kunci = P.id + ':' + bi; bintang[kunci] = Math.max(bintang[kunci] || 0, n);
    $('bbBarIsi').style.width = '100%';
    $('bbHasilBagian').textContent = 'Bagian ' + (bi + 1) + ' · ' + P.bagian[bi];
    var b = $('bbBintang'); kosongkan(b); b.setAttribute('aria-label', n + ' dari 3 bintang');
    for (var i = 1; i <= 3; i++) b.appendChild(el('span', i <= n ? 'on' : '', '★'));
    $('bbSkorPesan').textContent = n === 3 ? 'Luar biasa!' : n === 2 ? 'Bagus sekali!' : 'Kamu sudah berusaha!';
    $('bbSkorRinci').textContent = benar + ' dari ' + total + ' soal benar di percobaan pertama. ' + (n === 3 ? 'Kamu hebat!' : n === 2 ? 'Sedikit lagi sempurna.' : (P.video ? 'Tonton videonya sekali lagi, lalu coba lagi. Pasti bisa!' : 'Baca materinya sekali lagi, lalu coba lagi. Pasti bisa!'));
    var ul = $('bbSalah'); kosongkan(ul);
    salah.forEach(function (x) {
      var li = el('li'); li.appendChild(el('b', '', x.s.q));
      li.appendChild(el('div', 'x', 'Jawabanmu: ' + x.jawab));
      li.appendChild(el('div', 'v', 'Yang benar: ' + x.s.o[x.s.k]));
      if (x.s.pj) li.appendChild(el('div', 'pj', x.s.pj));
      ul.appendChild(li);
    });
    $('bbSalahBox').hidden = !salah.length;
    var next = -1;
    for (var j = bi + 1; j < P.bagian.length; j++) if (soalBagian(P, j).length || (adaBaca(P) && teksBagian(j).length)) { next = j; break; }
    var bt = $('btnBerikut'); bt.hidden = next < 0; bt.dataset.ke = String(next);
    bt.textContent = (next >= 0 && adaBaca(P) && teksBagian(next).length) ? 'Materi berikutnya' : 'Bagian berikutnya';
    $('btnUlang').className = next < 0 ? 'bb-tombol' : 'bb-tombol bb-tombol-abu';
    tampil('hasil');
  }

  function mulaiBagian(i) {
    bi = i; daftar = soalBagian(P, i); benar = 0; salah = [];
    if (!daftar.length) return;
    hentikanVideo(); tampil('kuis'); soalKe(0);
  }

  /* ---------- Halaman pelajaran dan beranda ---------- */
  function isiBagian() {
    var ul = $('bbBagian'); kosongkan(ul);
    var mulai = P.mulaiBagian || [];
    P.bagian.forEach(function (nama, i) {
      var jml = soalBagian(P, i).length, li = el('li', 'bb-bg');
      var punyaTeks = adaBaca(P) && teksBagian(i).length > 0;
      var b = el('button', 'bb-bg-main'); b.type = 'button'; b.disabled = !jml && !punyaTeks;
      b.appendChild(el('span', 'bb-bg-no', String(i + 1)));
      var t = el('span', 'bb-bg-t'); t.appendChild(el('b', '', nama));
      var st = bintang[P.id + ':' + i];
      var kecil = el('small', '', jml ? jml + ' soal' : punyaTeks ? 'Baca materi' : 'Segera hadir');
      if (st) { var bs = el('span', 'bb-bint'); bs.setAttribute('aria-label', st + ' bintang'); for (var k = 1; k <= 3; k++) bs.appendChild(el('span', k <= st ? '' : 'k', '★')); kecil.appendChild(document.createTextNode(' · ')); kecil.appendChild(bs); }
      t.appendChild(kecil); b.appendChild(t); b.appendChild(el('span', 'bb-panah', '›'));
      b.addEventListener('click', function () { if (punyaTeks) bukaBaca(i); else mulaiBagian(i); });
      li.appendChild(b);
      var a = P.video ? detik(mulai[i]) : null;   /* tombol tonton hanya untuk pelajaran berVideo */
      if (a != null) {
        var tn = el('button', 'bb-bg-tonton', '▶ Tonton bagian ini di video'); tn.type = 'button';
        var akhir = detik(mulai[i + 1]);
        tn.addEventListener('click', function () { pasangVideo(a, akhir != null && akhir > a ? akhir : null, true); window.scrollTo(0, 0); });
        li.appendChild(tn);
      }
      ul.appendChild(li);
    });
  }
  /* ---------- Materi bacaan (pelajaran tanpa video) ----------
   * pelajaran.materi = [[paragraf, ...] per bagian, ...]. Anak memilih satu materi, membacanya, lalu mengerjakan kuis bagian itu.
   * Teks panjang (>= D.BATAS_SATU_KOTAK huruf) ditaruh di 1 kotak. Teks pendek dibagi jadi 2 kotak. */
  function adaBaca(pel) { return !pel.video && !!(pel.materi && pel.materi.some(function (t) { return t && t.length; })); }   /* hanya pelajaran tanpa video */
  function teksBagian(i) { return (P.materi && P.materi[i]) || []; }
  function pecahKalimat(p) { return p.match(/[^.!?]+[.!?]+[”"]?(?:\s+|$)|[^.!?]+$/g) || [p]; }
  function bagiKotak(paras) {
    var jumlah = paras.join(' ').length;
    if (jumlah >= (D.BATAS_SATU_KOTAK || 300)) return [paras];
    var unit = paras.length > 1 ? paras : pecahKalimat(paras[0] || '').map(function (x) { return x.trim(); }).filter(Boolean);
    if (unit.length < 2) return [paras];
    var sudah = 0, titik = 1;
    for (var i = 0; i < unit.length - 1; i++) { sudah += unit[i].length; titik = i + 1; if (sudah >= jumlah / 2) break; }
    return [unit.slice(0, titik), unit.slice(titik)];
  }
  function bukaBaca(i) {
    bi = i; hentikanVideo();
    $('bbBacaNo').textContent = 'Materi ' + (i + 1) + ' dari ' + P.bagian.length;
    $('bbBacaJudul').textContent = P.bagian[i];
    var h = $('bbBacaIsi'); kosongkan(h);
    bagiKotak(teksBagian(i)).forEach(function (kotak) {
      var k = el('article', 'bb-kartu bb-pad');
      kotak.forEach(function (p) { k.appendChild(el('p', '', p)); });
      h.appendChild(k);
    });
    var jml = soalBagian(P, i).length, b = $('btnBacaKuis');
    b.textContent = 'Kerjakan kuis · ' + jml + ' soal'; b.hidden = !jml;
    tampil('baca');
  }
  function bukaDaftar() {
    hentikanVideo();
    var adaVideo = !!P.video, baca = adaBaca(P);
    $('bbVideo').hidden = !adaVideo;
    if (adaVideo) pasangVideo();
    $('bbSeksiBagian').textContent = baca ? 'Pilih materi' : 'Kuis per bagian';
    $('bbCatatan').textContent = adaVideo
      ? 'Tonton videonya dulu. Lalu pilih satu bagian di bawah untuk mengerjakan kuisnya. Videonya boleh ditonton lagi kapan saja.'
      : baca
        ? 'Pilih satu materi. Baca dulu, lalu kerjakan kuisnya. Materinya boleh dibaca lagi kapan saja.'
        : 'Pilih satu bagian di bawah untuk mengerjakan kuisnya.';
    isiBagian(); tampil('materi');
  }
  function bukaPelajaran(pel) { P = pel; $('bbJudulVideo').textContent = pel.judul; bukaDaftar(); }

  function isiBeranda() {
    var ul = $('bbPelajaran'); kosongkan(ul);
    var nomor = 0;
    D.pelajaran.forEach(function (pel) {
      var jml = soalAktif(pel).length;
      if (!jml) return; /* pelajaran tanpa soal siap belum ditampilkan */
      var n = nomor++;
      var li = el('li'), b = el('button'); b.type = 'button';
      var isi = el('div', 'bb-isi'), teks = el('div', 'bb-teks');
      teks.appendChild(el('p', 'bb-label', 'Pelajaran ' + (n + 1) + ' · ' + pel.seri));
      teks.appendChild(el('h3', '', pel.judul));
      teks.appendChild(el('p', 'bb-meta', (pel.video ? 'Video ' + pel.durasi : 'Materi bacaan') + ' · ' + pel.bagian.length + ' bagian · ' + jml + ' soal'));
      isi.appendChild(teks); isi.appendChild(el('span', 'bb-panah', '›'));
      if (pel.gambar) {
        var img = document.createElement('img'); img.className = 'bb-thumb'; img.src = pel.gambar; img.alt = pel.seri + ': ' + pel.judul; img.width = 828; img.height = 443; img.decoding = 'async'; if (n > 0) img.loading = 'lazy';
        b.appendChild(img);
      }
      b.appendChild(isi);
      b.addEventListener('click', function () { bukaPelajaran(pel); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  function init(nama) {
    D.pelajaran.forEach(function (pel) { pel.soal.forEach(function (s, i) { s.no = i + 1; }); }); /* nomor soal = urutan di dokumen */
    $('bbSapa').textContent = nama ? 'Halo, ' + nama + '! Ayo belajar hari ini.' : 'Ayo belajar hari ini.';
    isiBeranda();
    [].forEach.call(document.querySelectorAll('[data-ke="beranda"]'), function (b) { b.addEventListener('click', function () { hentikanVideo(); isiBeranda(); tampil('beranda'); }); });
    $('btnLanjut').addEventListener('click', lanjut);
    $('btnKlip').addEventListener('click', putarKlip);
    $('btnDengar').addEventListener('click', bacakan);
    $('btnKeluar').addEventListener('click', function () { if (confirm('Keluar dari kuis? Bintang bagian ini belum didapat.')) bukaDaftar(); });
    $('btnUlang').addEventListener('click', function () { mulaiBagian(bi); });
    $('btnBerikut').addEventListener('click', function () {
      var k = Number($('btnBerikut').dataset.ke);
      if (adaBaca(P) && teksBagian(k).length) bukaBaca(k); else mulaiBagian(k);
    });
    $('btnBacaKuis').addEventListener('click', function () { mulaiBagian(bi); });
    $('btnBacaKembali').addEventListener('click', bukaDaftar);
    $('btnDaftar').addEventListener('click', bukaDaftar);
    if (tts) { segarkanDengar(); if (tts.addEventListener) tts.addEventListener('voiceschanged', segarkanDengar); }
    tampil('beranda');
  }
  window.MTO_BIMBEL = { init: init };
})();
