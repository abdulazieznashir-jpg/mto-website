/* Mesin Bimbel 100: Beranda (daftar pelajaran) -> Materi (video) -> Kuis (satu soal per layar) -> Hasil.
 * Data dari window.BIMBEL100_DATA.pelajaran. Soal tanpa kunci jawaban (k == null) tidak ditampilkan.
 * Nilai TIDAK disimpan ke server; hanya tampil di layar. Semua teks dipasang lewat textContent. */
(function () {
  'use strict';
  var D = window.BIMBEL100_DATA;
  var $ = function (id) { return document.getElementById(id); };
  var HURUF = ['A', 'B', 'C', 'D'];
  var P = null; /* pelajaran yang sedang dibuka */
  var daftar = [], idx = 0, benar = 0, salah = [], terkunci = false, urut = [], kunciPos = 0;

  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function tampil(nama) {
    ['Beranda', 'Materi', 'Kuis', 'Hasil'].forEach(function (n) { $('v' + n).hidden = (n.toLowerCase() !== nama); });
    window.scrollTo(0, 0);
  }
  function pasangVideo() {
    var h = $('bbVideo'); if (h.firstChild) return;
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(P.video) + '?rel=0&modestbranding=1&playsinline=1';
    f.title = P.seri + ': ' + P.judul; f.loading = 'lazy'; f.allowFullscreen = true;
    f.setAttribute('allow', 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    h.appendChild(f);
  }
  function hentikanVideo() { var h = $('bbVideo'); while (h.firstChild) h.removeChild(h.firstChild); }

  /* Urutan pilihan diacak tiap soal (kecuali pilihan berupa angka, supaya tetap berurutan) */
  function acak(s) {
    var u = s.o.map(function (_, n) { return n; });
    if (s.o.every(function (t) { return /^\d/.test(t); })) return u;
    for (var i = u.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = u[i]; u[i] = u[j]; u[j] = t; }
    return u;
  }
  function soalKe(i) {
    var s = daftar[i]; idx = i; terkunci = false;
    urut = acak(s); kunciPos = urut.indexOf(s.k);
    $('bbHitung').textContent = (i + 1) + ' dari ' + daftar.length;
    var p = Math.round(i / daftar.length * 100);
    $('bbBarIsi').style.width = p + '%'; $('bbBar').setAttribute('aria-valuenow', String(p));
    $('bbBagianNama').textContent = 'Bagian ' + (s.b + 1) + ' · ' + P.bagian[s.b];
    $('bbSoal').textContent = s.q;
    var u = $('bbUmpan'); u.textContent = ''; u.className = 'bb-umpan';
    $('btnLanjut').hidden = true;
    $('btnLanjut').textContent = (i === daftar.length - 1) ? 'Lihat hasil' : 'Lanjut';
    var box = $('bbOpsi'); box.textContent = '';
    urut.forEach(function (asli, n) {
      var b = el('button'); b.type = 'button';
      b.appendChild(el('span', 'bb-h', HURUF[n])); b.appendChild(el('span', '', s.o[asli]));
      b.addEventListener('click', function () { jawab(n); });
      box.appendChild(b);
    });
    $('bbSoal').focus({ preventScroll: true });
  }

  function jawab(n) {
    if (terkunci) return; terkunci = true;
    var s = daftar[idx], tombol = $('bbOpsi').children, u = $('bbUmpan');
    for (var i = 0; i < tombol.length; i++) tombol[i].disabled = true;
    tombol[kunciPos].classList.add('benar');
    if (n === kunciPos) { benar++; u.textContent = 'Benar! Hebat.'; u.className = 'bb-umpan benar'; }
    else { tombol[n].classList.add('salah'); salah.push({ s: s, jawab: s.o[urut[n]] }); u.textContent = 'Belum tepat. Jawaban yang benar: ' + HURUF[kunciPos] + '.'; u.className = 'bb-umpan salah'; }
    var l = $('btnLanjut'); l.hidden = false; l.focus({ preventScroll: false });
  }

  function lanjut() { if (idx + 1 < daftar.length) soalKe(idx + 1); else hasil(); }

  function hasil() {
    var total = daftar.length, persen = Math.round(benar / total * 100);
    $('bbBarIsi').style.width = '100%';
    $('bbSkorAngka').textContent = String(benar); $('bbSkorDari').textContent = 'dari ' + total + ' soal';
    $('bbCincin').style.setProperty('--p', String(persen));
    $('bbSkorPesan').textContent = persen >= 90 ? 'Luar biasa!' : persen >= 70 ? 'Bagus sekali!' : persen >= 50 ? 'Lumayan, ayo lebih baik lagi' : 'Ayo coba lagi, kamu pasti bisa';
    $('bbSkorRinci').textContent = persen >= 70 ? benar + ' jawaban benar. Terus semangat belajar!' : 'Tonton materinya sekali lagi, lalu ulangi kuisnya.';
    var ul = $('bbSalah'); ul.textContent = '';
    salah.forEach(function (x) {
      var li = el('li'); li.appendChild(el('b', '', x.s.q));
      li.appendChild(el('div', 'x', 'Jawabanmu: ' + x.jawab));
      li.appendChild(el('div', 'v', 'Yang benar: ' + x.s.o[x.s.k]));
      ul.appendChild(li);
    });
    $('bbSalahBox').hidden = !salah.length;
    tampil('hasil');
  }

  function mulaiKuis() { benar = 0; salah = []; hentikanVideo(); tampil('kuis'); soalKe(0); }

  function soalAktif(pel) { return pel.soal.filter(function (s) { return s.k !== null && s.k !== undefined && (!s.cek || D.TAMPILKAN_CEK); }); }

  /* Buka satu pelajaran: isi halaman materi lalu tampilkan videonya */
  function bukaPelajaran(pel) {
    P = pel; daftar = soalAktif(pel); hentikanVideo();
    $('bbJudulVideo').textContent = pel.judul;
    var ul = $('bbBagian'); ul.textContent = '';
    pel.bagian.forEach(function (b, i) { var li = el('li'); li.appendChild(el('i')); li.appendChild(el('span', '', 'Bagian ' + (i + 1) + ': ' + b)); ul.appendChild(li); });
    pasangVideo(); tampil('materi');
  }

  function isiBeranda() {
    var ul = $('bbPelajaran'); ul.textContent = '';
    D.pelajaran.forEach(function (pel, n) {
      var jml = soalAktif(pel).length;
      if (!jml) return; /* pelajaran tanpa soal siap belum ditampilkan */
      var li = el('li'), b = el('button'); b.type = 'button';
      var img = document.createElement('img'); img.className = 'bb-thumb'; img.src = pel.gambar; img.alt = pel.seri + ': ' + pel.judul; img.width = 828; img.height = 443; img.decoding = 'async'; if (n > 0) img.loading = 'lazy';
      var isi = el('div', 'bb-isi'), teks = el('div', 'bb-teks');
      teks.appendChild(el('p', 'bb-label', 'Pelajaran ' + (n + 1) + ' · ' + pel.seri));
      teks.appendChild(el('h3', '', pel.judul));
      teks.appendChild(el('p', 'bb-meta', 'Video ' + pel.durasi + ' · ' + pel.bagian.length + ' bagian · ' + jml + ' soal'));
      isi.appendChild(teks); isi.appendChild(el('span', 'bb-panah', '›'));
      b.appendChild(img); b.appendChild(isi);
      b.addEventListener('click', function () { bukaPelajaran(pel); });
      li.appendChild(b); ul.appendChild(li);
    });
  }

  function init(nama) {
    $('bbSapa').textContent = nama ? 'Halo, ' + nama + '! Ayo belajar hari ini.' : 'Ayo belajar hari ini.';
    isiBeranda();
    [].forEach.call(document.querySelectorAll('[data-ke="beranda"]'), function (b) { b.addEventListener('click', function () { hentikanVideo(); tampil('beranda'); }); });
    $('btnKuis').addEventListener('click', mulaiKuis);
    $('btnLanjut').addEventListener('click', lanjut);
    $('btnKeluar').addEventListener('click', function () { if (confirm('Keluar dari kuis? Jawabanmu belum tersimpan.')) tampil('beranda'); });
    $('btnUlang').addEventListener('click', mulaiKuis);
    $('btnTonton').addEventListener('click', function () { pasangVideo(); tampil('materi'); });
    $('btnLain').addEventListener('click', function () { tampil('beranda'); });
    tampil('beranda');
  }
  window.MTO_BIMBEL = { init: init };
})();
