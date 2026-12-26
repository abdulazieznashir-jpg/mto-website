/* Game latihan ingatan Bimbel 100. Dipanggil dari js/bimbel100-kuis.js lewat window.MTO_GAME[jenis](cfg, hook).
 *
 * CARI NAMA: anak menghafal beberapa nama, nama disembunyikan, lalu ia mencari nama-nama itu di antara banyak nama lain.
 *   Tiga level: makin banyak nama pengecoh. Tanpa batas waktu dan tanpa hukuman (salah ketuk hanya mengurangi bintang).
 *   cfg = { judul, target: ['Khadijah', ...], pengecoh: [...urut dari yang mudah...], level: [jumlah pengecoh per level] }
 *
 * SUSUN CERITA: anak menghafal urutan beberapa peristiwa (kartu), kartu diacak, lalu ia mengetuk kartu sesuai urutan kejadian.
 *   Level 1 kartu bergambar (ikon), level 2 tanpa ikon. Salah ketuk hanya mengurangi bintang.
 *   cfg = { judul, kartu: [{ ikon, teks }, ...] (urutan BENAR), level: 2 }
 *
 * KATA YANG HILANG: anak membaca beberapa kalimat, lalu sebagian kata hilang (jadi kotak kosong). Ia mengisinya dari kumpulan kata, dari kiri ke kanan.
 *   Tiap level menghilangkan lebih banyak kata. Pengecoh diambil dari kata-kata penting di kalimat lain pada game yang sama.
 *   cfg = { judul, kalimat: ['...', ...], level: [0.3, 0.6] }  (level = bagian kata penting yang dihilangkan; usahakan kecil untuk anak kelas 2)
 *
 *   hook = { selesai(benar, total, bintang), kuis(), ulang(), kembali() }
 * Layar: #vGame (#bbGameJudul, #bbGameInfo, #bbGameIsi, #bbGameSimpan). Semua teks lewat textContent. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function kosongkan(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function acak(a) { var b = a.slice(); for (var i = b.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
  function bintangUntuk(benar, total) { var p = Math.round(benar / total * 100); return p >= 90 ? 3 : p >= 60 ? 2 : 1; }   /* sama dengan server (bimbel_simpan) */

  /* Layar hasil bersama. benar = ketukan benar, total = semua ketukan. */
  function tampilHasil(isi, info, benar, total, kalimat, hook) {
    var n = bintangUntuk(benar, total);   /* sama dengan yang dicatat (total sudah dibatasi) */
    kosongkan(isi); info.textContent = 'Hasil';
    var bs = el('div', 'bb-bintang'); bs.setAttribute('role', 'img'); bs.setAttribute('aria-label', n + ' dari 3 bintang');
    for (var i = 1; i <= 3; i++) bs.appendChild(el('span', i <= n ? 'on' : '', '★'));
    isi.appendChild(bs);
    isi.appendChild(el('h2', 'bb-judul bb-judul-s', n === 3 ? 'Luar biasa!' : n === 2 ? 'Bagus sekali!' : 'Kamu sudah berusaha!'));
    isi.appendChild(el('p', 'bb-sapa', kalimat + ' Salah ketuk: ' + (total - benar) + ' kali' + (total - benar >= 150 ? ' atau lebih' : '') + '.' + (n < 3 ? ' Main lagi, pasti makin ingat!' : '')));
    var aksi = el('div', 'bb-aksi');
    var k = el('button', 'bb-tombol', 'Kerjakan kuis'); k.type = 'button'; k.addEventListener('click', hook.kuis);
    var u = el('button', 'bb-tombol bb-tombol-abu', 'Main lagi'); u.type = 'button'; u.addEventListener('click', hook.ulang);
    var m = el('button', 'bb-tombol bb-tombol-abu', 'Kembali ke materi'); m.type = 'button'; m.addEventListener('click', hook.kembali);
    aksi.appendChild(k); aksi.appendChild(u); aksi.appendChild(m); isi.appendChild(aksi);
  }
  /* Simpan ke riwayat begitu level terakhir selesai (bukan menunggu anak menekan "Lihat hasil").
     Salah ketuk yang dicatat dibatasi 150 supaya total tidak melewati batas di server (200). */
  function rekam(benar, salah, hook) {
    var total = benar + Math.min(salah, 150);
    hook.selesai(benar, total, bintangUntuk(benar, total));
    return total;
  }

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
      intip.addEventListener('click', function () {
        if (kotak.hidden) { salahTotal++; pesan.textContent = 'Mengintip dihitung 1 salah ketuk.'; }   /* mengintip tidak gratis, supaya tetap melatih ingatan */
        kotak.hidden = !kotak.hidden; intip.textContent = kotak.hidden ? 'Lihat nama lagi' : 'Sembunyikan lagi';
      });
      isi.appendChild(pesan); isi.appendChild(grid); isi.appendChild(kotak); isi.appendChild(intip);
    }

    function selesaiRonde(salahRonde) {
      kosongkan(isi);
      var terakhir = ronde + 1 >= tingkat.length;
      info.textContent = 'Level ' + (ronde + 1) + ' dari ' + tingkat.length + ' selesai';
      isi.appendChild(el('h2', 'bb-judul bb-judul-s', terakhir ? 'Semua level selesai!' : 'Level ' + (ronde + 1) + ' selesai!'));
      isi.appendChild(el('p', 'bb-sapa', salahRonde === 0 ? 'Tidak ada yang salah. Hebat!' : 'Kamu salah ketuk ' + salahRonde + ' kali, tapi akhirnya ketemu semua.'));
      var total = terakhir ? rekam(jmlT * tingkat.length, salahTotal, hook) : 0;
      var b = el('button', 'bb-tombol', terakhir ? 'Lihat hasil' : 'Lanjut ke level ' + (ronde + 2)); b.type = 'button';
      b.addEventListener('click', function () { if (terakhir) hasil(total); else { ronde++; hafalkan(); } });
      isi.appendChild(b);
    }

    function hasil(total) {
      var benar = jmlT * tingkat.length;
      tampilHasil(isi, info, benar, total, 'Kamu menemukan ' + benar + ' nama.', hook);
    }

    hafalkan();
  }

  function urut(cfg, hook) {
    var isi = $('bbGameIsi'), info = $('bbGameInfo'), jml = cfg.kartu.length, tingkat = cfg.level || 2;
    var ronde = 0, salahTotal = 0;
    $('bbGameJudul').textContent = cfg.judul || 'Susun Cerita';
    $('bbGameSimpan').hidden = true;

    function isiKartu(k, no, tanpaIkon) {
      var c = el('span', 'bb-urut-isi');
      if (no) c.appendChild(el('span', 'bb-urut-no', String(no)));
      if (k.ikon && !tanpaIkon) c.appendChild(el('span', 'bb-urut-ikon', k.ikon));
      c.appendChild(el('span', 'bb-urut-teks', k.teks));
      return c;
    }
    function daftarUrut(tanpaIkon) {
      var ol = el('ol', 'bb-urut-daftar');
      cfg.kartu.forEach(function (k, i) { var li = el('li', 'bb-urut-kartu'); li.appendChild(isiKartu(k, i + 1, tanpaIkon)); ol.appendChild(li); });
      return ol;
    }

    function hafalkan() {
      kosongkan(isi);
      info.textContent = 'Level ' + (ronde + 1) + ' dari ' + tingkat;
      isi.appendChild(el('p', 'bb-game-tanya', 'Baca ceritanya dari awal sampai akhir.'));
      isi.appendChild(daftarUrut(false));
      isi.appendChild(el('p', 'bb-catatan', 'Ingat urutannya: ' + jml + ' kejadian. Kalau sudah ingat, tekan tombol. Kartunya akan diacak.'));
      var b = el('button', 'bb-tombol', 'Aku sudah ingat'); b.type = 'button'; b.addEventListener('click', menyusun); isi.appendChild(b);
    }

    function menyusun() {
      kosongkan(isi);
      var tanpaIkon = ronde > 0, berikut = 0, salahRonde = 0;
      function judulInfo() { info.textContent = 'Level ' + (ronde + 1) + ' dari ' + tingkat + ' · tersusun ' + berikut + ' dari ' + jml; }
      judulInfo();
      isi.appendChild(el('p', 'bb-game-tanya', 'Ketuk kartu sesuai urutan kejadian. Mana yang terjadi lebih dulu?'));
      var pesan = el('p', 'bb-game-pesan', ''); pesan.setAttribute('role', 'status'); pesan.setAttribute('aria-live', 'polite');
      var susun = el('ol', 'bb-urut-daftar bb-urut-jadi'); susun.setAttribute('aria-label', 'Urutan yang sudah benar');
      var pilih = el('div', 'bb-urut-pilih');
      var urutan = acak(cfg.kartu.map(function (k, i) { return i; }));
      if (urutan.every(function (v, i) { return v === i; })) urutan.reverse();   /* jangan sampai langsung berurutan */
      urutan.forEach(function (idx) {
        var b = el('button', 'bb-urut-tombol'); b.type = 'button'; b.appendChild(isiKartu(cfg.kartu[idx], 0, tanpaIkon));
        b.addEventListener('click', function () {
          if (idx === berikut) {
            berikut++; b.parentNode.removeChild(b);
            var li = el('li', 'bb-urut-kartu ketemu'); li.appendChild(isiKartu(cfg.kartu[idx], berikut, tanpaIkon)); susun.appendChild(li);
            pesan.textContent = 'Betul!'; judulInfo();
            pesan.tabIndex = -1; pesan.focus();   /* fokus tidak hilang saat kartu dipindah */
            if (berikut === jml) selesaiRonde();
          } else {
            salahTotal++; salahRonde++;
            pesan.textContent = 'Belum. Ingat-ingat lagi: apa yang terjadi lebih dulu?';
            b.className += ' goyang'; setTimeout(function () { b.className = 'bb-urut-tombol'; }, 400);
          }
        });
        pilih.appendChild(b);
      });
      function selesaiRonde() {
        kosongkan(isi);
        var terakhir = ronde + 1 >= tingkat;
        info.textContent = 'Level ' + (ronde + 1) + ' dari ' + tingkat + ' selesai';
        isi.appendChild(el('h2', 'bb-judul bb-judul-s', terakhir ? 'Semua level selesai!' : 'Level ' + (ronde + 1) + ' selesai!'));
        isi.appendChild(el('p', 'bb-sapa', salahRonde === 0 ? 'Urutannya benar semua. Hebat!' : 'Kamu salah ketuk ' + salahRonde + ' kali, tapi akhirnya tersusun benar.'));
        var total = terakhir ? rekam(jml * tingkat, salahTotal, hook) : 0;
        var nb = el('button', 'bb-tombol', terakhir ? 'Lihat hasil' : 'Lanjut ke level ' + (ronde + 2)); nb.type = 'button';
        nb.addEventListener('click', function () { if (terakhir) tampilHasil(isi, info, jml * tingkat, total, 'Kamu menyusun ' + jml + ' kejadian dengan benar, ' + tingkat + ' kali.', hook); else { ronde++; hafalkan(); } });
        isi.appendChild(nb);
      }
      var intip = el('button', 'bb-tombol bb-tombol-abu bb-intip', 'Lihat ceritanya lagi'); intip.type = 'button';
      var kotak = el('div', 'bb-intip-kotak'); kotak.hidden = true; kotak.appendChild(daftarUrut(true));
      intip.addEventListener('click', function () {
        if (kotak.hidden) { salahTotal++; salahRonde++; pesan.textContent = 'Mengintip dihitung 1 salah ketuk.'; }   /* mengintip tidak gratis */
        kotak.hidden = !kotak.hidden; intip.textContent = kotak.hidden ? 'Lihat ceritanya lagi' : 'Sembunyikan lagi';
      });
      isi.appendChild(pesan); isi.appendChild(susun); isi.appendChild(pilih); isi.appendChild(kotak); isi.appendChild(intip);
    }

    hafalkan();
  }

  /* ---- Kata yang Hilang ---- */
  var RE_KATA = /^([^\p{L}\p{N}]*)([\p{L}\p{N}](?:[\p{L}\p{N}'’\-]*[\p{L}\p{N}])?)([\s\S]*)$/u;
  var KATA_SAMBUNG = ['yang', 'pada', 'dari', 'untuk', 'agar', 'lalu', 'juga', 'atau'];
  function tokens(kal) {
    return kal.split(/\s+/).filter(Boolean).map(function (t) {
      var m = RE_KATA.exec(t);
      if (!m) return { pre: '', core: '', suf: t, ok: false };
      return { pre: m[1], core: m[2], suf: m[3], ok: m[2].length >= 4 && KATA_SAMBUNG.indexOf(m[2].toLowerCase()) === -1 };   /* kata pendek, kata sambung, dan ﷺ tidak dihilangkan */
    });
  }
  function pilihKosong(tk, frac) {
    var idx = []; tk.forEach(function (x, i) { if (x.ok) idx.push(i); });
    if (!idx.length) return [];
    var m = Math.max(1, Math.round(frac * idx.length)), out = [];
    for (var j = 0; j < m; j++) out.push(idx[Math.min(idx.length - 1, Math.floor((j + 0.5) * idx.length / m))]);
    return out.filter(function (v, i) { return out.indexOf(v) === i; });
  }
  function sama(a, b) { return a.toLowerCase() === b.toLowerCase(); }

  function kata(cfg, hook) {
    var isi = $('bbGameIsi'), info = $('bbGameInfo');
    var tingkat = cfg.level || [0.3, 0.6];
    /* kalimat tanpa kata yang layak dihilangkan dilewati (tidak ada yang bisa diisi) */
    var daftar = cfg.kalimat.map(tokens).filter(function (tk) { return tk.some(function (x) { return x.ok; }); });
    var pool = []; daftar.forEach(function (tk) { tk.forEach(function (x) { if (x.ok && !pool.some(function (p) { return sama(p, x.core); })) pool.push(x.core); }); });
    var rencana = tingkat.map(function (f) { return daftar.map(function (tk) { return pilihKosong(tk, f); }); });
    var jmlBenar = 0; rencana.forEach(function (r) { r.forEach(function (k) { jmlBenar += k.length; }); });
    var ronde = 0, itemKe = 0, salahTotal = 0;
    $('bbGameJudul').textContent = cfg.judul || 'Kata yang Hilang';
    $('bbGameSimpan').hidden = true;

    function barisKalimat(tk, kosong, terisi, aktif) {
      var p = el('p', 'bb-kata-kalimat');
      tk.forEach(function (x, i) {
        if (i) p.appendChild(document.createTextNode(' '));
        var tandai = kosong.indexOf(i) !== -1;
        if (!tandai) { p.appendChild(document.createTextNode(x.pre + x.core + x.suf)); return; }
        p.appendChild(document.createTextNode(x.pre));
        var sp = el('span', 'bb-kosong' + (terisi[i] ? ' isi' : i === aktif ? ' aktif' : ''), terisi[i] ? x.core : '\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0');
        if (!terisi[i]) { sp.setAttribute('role', 'img'); sp.setAttribute('aria-label', 'kata yang hilang'); }
        p.appendChild(sp); p.appendChild(document.createTextNode(x.suf));
      });
      return p;
    }
    function semuaKalimat() {
      var w = el('div', 'bb-kata-semua');
      daftar.forEach(function (tk) { w.appendChild(barisKalimat(tk, [], {}, -1)); });
      return w;
    }

    function hafalkan() {
      kosongkan(isi);
      info.textContent = 'Level ' + (ronde + 1) + ' dari ' + tingkat.length;
      isi.appendChild(el('p', 'bb-game-tanya', 'Baca kalimat ini dengan suara pelan.'));
      isi.appendChild(semuaKalimat());
      isi.appendChild(el('p', 'bb-catatan', 'Ulangi dua kali. Sebentar lagi ada kata yang hilang, kamu yang akan mengisinya.'));
      var b = el('button', 'bb-tombol', 'Aku sudah hafal'); b.type = 'button'; b.addEventListener('click', function () { itemKe = 0; kerjakan(); }); isi.appendChild(b);
    }

    function kerjakan() {
      kosongkan(isi);
      var tk = daftar[itemKe], kosong = rencana[ronde][itemKe], terisi = {}, urutIsi = 0, salahItem = 0;
      info.textContent = 'Level ' + (ronde + 1) + ' dari ' + tingkat.length + ' · kalimat ' + (itemKe + 1) + ' dari ' + daftar.length;
      isi.appendChild(el('p', 'bb-game-tanya', 'Ketuk kata yang pas untuk kotak kosong.'));
      var kal = el('div', 'bb-kata-kotak'); isi.appendChild(kal);
      var pesan = el('p', 'bb-game-pesan', ''); pesan.setAttribute('role', 'status'); pesan.setAttribute('aria-live', 'polite'); pesan.tabIndex = -1;
      var bank = el('div', 'bb-kata-bank');
      function gambar() { kosongkan(kal); kal.appendChild(barisKalimat(tk, kosong, terisi, kosong[urutIsi])); }
      gambar();
      var jawaban = kosong.map(function (i) { return tk[i].core; });
      var lain = pool.filter(function (w) { return !jawaban.some(function (k) { return sama(k, w); }); });
      var pilihan = acak(jawaban.concat(acak(lain).slice(0, 3)));
      pilihan.forEach(function (w) {
        var b = el('button', 'bb-kata-chip', w); b.type = 'button';
        b.addEventListener('click', function () {
          if (urutIsi >= kosong.length) return;
          var target = tk[kosong[urutIsi]].core;
          if (sama(w, target)) {
            terisi[kosong[urutIsi]] = true; urutIsi++; b.parentNode.removeChild(b); gambar();
            pesan.textContent = 'Betul!';
            if (urutIsi === kosong.length) selesaiItem(salahItem);
          } else {
            salahTotal++; salahItem++; pesan.textContent = 'Belum pas. Coba kata yang lain!';
            b.className += ' goyang'; setTimeout(function () { b.className = 'bb-kata-chip'; }, 400);
          }
        });
        bank.appendChild(b);
      });
      var intip = el('button', 'bb-tombol bb-tombol-abu bb-intip', 'Lihat kalimatnya lagi'); intip.type = 'button';
      var kotak = el('div', 'bb-intip-kotak'); kotak.hidden = true; kotak.appendChild(semuaKalimat());
      intip.addEventListener('click', function () {
        if (kotak.hidden) { salahTotal += kosong.length; salahItem += kosong.length; pesan.textContent = 'Mengintip dihitung ' + kosong.length + ' salah ketuk.'; }   /* satu per kotak kosong, supaya menyalin tidak untung */
        kotak.hidden = !kotak.hidden; intip.textContent = kotak.hidden ? 'Lihat kalimatnya lagi' : 'Sembunyikan lagi';
      });
      isi.appendChild(pesan); isi.appendChild(bank); isi.appendChild(kotak); isi.appendChild(intip);
      var slot = el('div', 'bb-kata-lanjut'); isi.appendChild(slot);

      function selesaiItem(salahItemIni) {
        intip.hidden = true; kotak.hidden = true; bank.hidden = true;
        var akhirLevel = itemKe + 1 >= daftar.length, terakhir = akhirLevel && ronde + 1 >= tingkat.length;
        var total = terakhir ? rekam(jmlBenar, salahTotal, hook) : 0;
        var nb = el('button', 'bb-tombol', !akhirLevel ? 'Kalimat berikutnya' : terakhir ? 'Lihat hasil' : 'Level ' + (ronde + 1) + ' selesai · lanjut');
        nb.type = 'button';
        nb.addEventListener('click', function () {
          if (!akhirLevel) { itemKe++; kerjakan(); }
          else if (terakhir) tampilHasil(isi, info, jmlBenar, total, 'Kamu mengisi ' + jmlBenar + ' kata dengan benar.', hook);
          else { ronde++; hafalkan(); }
        });
        slot.appendChild(nb); nb.focus();
      }
    }

    hafalkan();
  }

  window.MTO_GAME = { cari: cari, urut: urut, kata: kata };
})();
