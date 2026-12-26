/* Game latihan ingatan Bimbel 100. Dipanggil dari js/bimbel100-kuis.js lewat window.MTO_GAME[jenis](cfg, hook).
 *
 * CARI NAMA: anak menghafal beberapa nama, nama disembunyikan, lalu ia mencari nama-nama itu di antara banyak nama lain.
 *   Tiga level: makin banyak nama pengecoh. Tanpa batas waktu dan tanpa hukuman (salah ketuk hanya mengurangi bintang).
 *   cfg = { judul, target: ['Khadijah', ...], pengecoh: [...urut dari yang mudah...], level: [jumlah pengecoh per level] }
 *   hook = { selesai(benar, total, bintang), kuis(), ulang(), kembali(), bisaKuis }
 * Layar: #vGame (#bbGameJudul, #bbGameInfo, #bbGameIsi, #bbGameSimpan). Semua teks lewat textContent. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function kosongkan(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function acak(a) { var b = a.slice(); for (var i = b.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
  function bintangUntuk(benar, total) { var p = Math.round(benar / total * 100); return p >= 90 ? 3 : p >= 60 ? 2 : 1; }   /* sama dengan server (bimbel_simpan) */

  function cari(cfg, hook) {
    var isi = $('bbGameIsi'), info = $('bbGameInfo');
    var tingkat = cfg.level || [4, 12, 20], jmlT = cfg.target.length;
    var ronde = 0, salahTotal = 0;
    $('bbGameJudul').textContent = cfg.judul || 'Cari Nama';
    $('bbGameSimpan').hidden = true;

    function kartuNama(daftar) {
      var w = el('div', 'bb-nama-baris');
      daftar.forEach(function (n) { w.appendChild(el('span', 'bb-nama-kartu', n)); });
      return w;
    }

    function hafalkan() {
      kosongkan(isi);
      info.textContent = 'Level ' + (ronde + 1) + ' dari ' + tingkat.length;
      isi.appendChild(el('p', 'bb-game-tanya', 'Hafalkan ' + jmlT + ' nama ini dulu.'));
      isi.appendChild(kartuNama(cfg.target));
      isi.appendChild(el('p', 'bb-catatan', 'Ucapkan pelan-pelan, dua kali. Kalau sudah hafal, tekan tombol. Nama-namanya akan disembunyikan.'));
      var b = el('button', 'bb-tombol', 'Aku sudah hafal'); b.type = 'button';
      b.addEventListener('click', mencari); isi.appendChild(b);
    }

    function mencari() {
      kosongkan(isi);
      var ketemu = 0, salahRonde = 0;
      var n = Math.min(tingkat[ronde], cfg.pengecoh.length);
      var nama = acak(cfg.target.concat(cfg.pengecoh.slice(0, n)));
      function judulInfo() { info.textContent = 'Level ' + (ronde + 1) + ' dari ' + tingkat.length + ' · ketemu ' + ketemu + ' dari ' + jmlT; }
      judulInfo();
      isi.appendChild(el('p', 'bb-game-tanya', 'Ketuk ' + jmlT + ' nama yang tadi kamu hafal.'));
      var pesan = el('p', 'bb-game-pesan', ''); pesan.setAttribute('role', 'status'); pesan.setAttribute('aria-live', 'polite');
      var grid = el('div', 'bb-nama-grid');
      nama.forEach(function (x) {
        var b = el('button', 'bb-nama-tombol', x); b.type = 'button';
        b.addEventListener('click', function () {
          if (b.disabled) return;
          b.disabled = true;
          if (cfg.target.indexOf(x) !== -1) {
            b.className += ' ketemu'; b.textContent = '✓ ' + x; ketemu++; pesan.textContent = 'Betul! ' + x + ' ketemu.'; judulInfo();
            if (ketemu === jmlT) selesaiRonde(salahRonde);
          } else {
            b.className += ' bukan'; salahRonde++; salahTotal++; pesan.textContent = 'Bukan ' + x + '. Coba lagi, pasti ketemu!';
          }
        });
        grid.appendChild(b);
      });
      var intip = el('button', 'bb-tombol bb-tombol-abu bb-intip', 'Lihat nama lagi'); intip.type = 'button';
      var kotak = el('div', 'bb-intip-kotak'); kotak.hidden = true; kotak.appendChild(kartuNama(cfg.target));
      intip.addEventListener('click', function () { kotak.hidden = !kotak.hidden; intip.textContent = kotak.hidden ? 'Lihat nama lagi' : 'Sembunyikan lagi'; });
      isi.appendChild(pesan); isi.appendChild(grid); isi.appendChild(kotak); isi.appendChild(intip);
    }

    function selesaiRonde(salahRonde) {
      kosongkan(isi);
      var terakhir = ronde + 1 >= tingkat.length;
      info.textContent = 'Level ' + (ronde + 1) + ' dari ' + tingkat.length + ' selesai';
      isi.appendChild(el('h2', 'bb-judul bb-judul-s', terakhir ? 'Semua level selesai!' : 'Level ' + (ronde + 1) + ' selesai!'));
      isi.appendChild(el('p', 'bb-sapa', salahRonde === 0 ? 'Tidak ada yang salah. Hebat!' : 'Kamu salah ketuk ' + salahRonde + ' kali, tapi akhirnya ketemu semua.'));
      var b = el('button', 'bb-tombol', terakhir ? 'Lihat hasil' : 'Lanjut ke level ' + (ronde + 2)); b.type = 'button';
      b.addEventListener('click', function () { if (terakhir) hasil(); else { ronde++; hafalkan(); } });
      isi.appendChild(b);
    }

    function hasil() {
      var benar = jmlT * tingkat.length, total = benar + salahTotal, n = bintangUntuk(benar, total);
      kosongkan(isi); info.textContent = 'Hasil';
      var bs = el('div', 'bb-bintang'); bs.setAttribute('role', 'img'); bs.setAttribute('aria-label', n + ' dari 3 bintang');
      for (var i = 1; i <= 3; i++) bs.appendChild(el('span', i <= n ? 'on' : '', '★'));
      isi.appendChild(bs);
      isi.appendChild(el('h2', 'bb-judul bb-judul-s', n === 3 ? 'Luar biasa!' : n === 2 ? 'Bagus sekali!' : 'Kamu sudah berusaha!'));
      isi.appendChild(el('p', 'bb-sapa', 'Kamu menemukan ' + benar + ' nama. Salah ketuk: ' + salahTotal + ' kali.' + (n < 3 ? ' Main lagi, pasti makin ingat!' : '')));
      var aksi = el('div', 'bb-aksi');
      var k = el('button', 'bb-tombol', 'Kerjakan kuis'); k.type = 'button'; k.addEventListener('click', hook.kuis);
      var u = el('button', 'bb-tombol bb-tombol-abu', 'Main lagi'); u.type = 'button'; u.addEventListener('click', hook.ulang);
      var m = el('button', 'bb-tombol bb-tombol-abu', 'Kembali ke materi'); m.type = 'button'; m.addEventListener('click', hook.kembali);
      aksi.appendChild(k); aksi.appendChild(u); aksi.appendChild(m); isi.appendChild(aksi);
      hook.selesai(benar, total, n);
    }

    hafalkan();
  }

  window.MTO_GAME = { cari: cari };
})();
