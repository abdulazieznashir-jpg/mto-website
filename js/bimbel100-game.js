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
 * SIAPA AKU?: petunjuk dibuka satu per satu, anak memilih tokoh yang dimaksud dari empat nama.
 *   cfg = { judul, soal: [{ petunjuk: ['...', ...], jawab: 'Abu Thalib' }], pilihan: ['semua nama yang boleh jadi pengecoh'] }
 *
 * KARTU PASANGAN: kartu dibaca dulu (terbuka), lalu ditutup; anak membuka dua kartu dan mencocokkan pasangannya.
 *   cfg = { judul, pasangan: [{ a: 'Gua Hira\'', b: 'Wahyu pertama turun' }, ...] }
 *   Salah buka dihitung hanya bila melebihi jumlah pasangan (anak boleh salah sebanyak jumlah pasangan tanpa kehilangan bintang).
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
  /* kata penyemangat dari js/bimbel100-motivasi.js */
  function semangat() { return ' ' + window.MTO_SEMANGAT.pilih('salahGame'); }
  function tampilHasil(isi, info, benar, total, kalimat, hook, tanpaSalah) {
    var n = bintangUntuk(benar, total);   /* sama dengan yang dicatat (total sudah dibatasi) */
    kosongkan(isi); info.textContent = 'Hasil';
    var poin = window.MTO_SEMANGAT.nilai(benar, total);
    var besar = el('p', 'bb-nilai' + (poin === 100 ? ' penuh' : '')); besar.appendChild(el('small', '', 'Nilaimu')); besar.appendChild(el('b', '', String(poin))); isi.appendChild(besar);
    var bs = el('div', 'bb-bintang'); bs.setAttribute('role', 'img'); bs.setAttribute('aria-label', n + ' dari 3 bintang');
    for (var i = 1; i <= 3; i++) bs.appendChild(el('span', i <= n ? 'on' : '', '★'));
    isi.appendChild(bs);
    isi.appendChild(el('h2', 'bb-judul bb-judul-s', window.MTO_SEMANGAT.pilih(window.MTO_SEMANGAT.kelompokNilai(poin))));
    isi.appendChild(el('p', 'bb-sapa', kalimat + (tanpaSalah ? '' : ' Salah ketuk: ' + (total - benar) + ' kali' + (total - benar >= 150 ? ' atau lebih' : '') + '.') + (poin < 100 ? ' Main lagi sampai 100!' : '')));
    var aksi = el('div', 'bb-aksi');
    var k = el('button', 'bb-tombol', 'Kerjakan kuis'); k.type = 'button'; k.addEventListener('click', hook.kuis);
    var u = el('button', 'bb-tombol bb-tombol-abu', poin < 100 ? 'Main lagi · kejar 100' : 'Main lagi'); u.type = 'button'; u.addEventListener('click', hook.ulang);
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
            b.className += ' bukan'; salahRonde++; salahTotal++; pesan.textContent = 'Bukan ' + x + '.' + semangat();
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
            pesan.textContent = 'Apa yang terjadi lebih dulu?' + semangat();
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
            salahTotal++; salahItem++; pesan.textContent = 'Coba kata yang lain.' + semangat();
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

  /* ---- Siapa Aku? ---- */
  function tebak(cfg, hook) {
    var isi = $('bbGameIsi'), info = $('bbGameInfo'), jml = cfg.soal.length, salahTotal = 0, ke = 0;
    $('bbGameJudul').textContent = cfg.judul || 'Siapa Aku?';
    $('bbGameSimpan').hidden = true;

    function mulai() {
      kosongkan(isi);
      info.textContent = jml + ' tebakan';
      isi.appendChild(el('p', 'bb-game-tanya', 'Tebak siapa aku! Petunjuk dibuka satu per satu.'));
      isi.appendChild(el('p', 'bb-catatan', 'Kamu boleh menebak kapan saja. Kalau belum yakin, buka petunjuk berikutnya.'));
      var b = el('button', 'bb-tombol', 'Mulai'); b.type = 'button'; b.addEventListener('click', soal); isi.appendChild(b);
    }
    function soal() {
      kosongkan(isi);
      var s = cfg.soal[ke], terbuka = 1, selesai = false;
      info.textContent = 'Tebakan ' + (ke + 1) + ' dari ' + jml;
      isi.appendChild(el('p', 'bb-game-tanya', 'Siapa aku?'));
      var daftar = el('ol', 'bb-petunjuk');
      var pesan = el('p', 'bb-game-pesan', ''); pesan.setAttribute('role', 'status'); pesan.setAttribute('aria-live', 'polite');
      var lagi = el('button', 'bb-tombol bb-tombol-abu', 'Petunjuk berikutnya'); lagi.type = 'button';
      function gambar() {
        kosongkan(daftar);
        for (var i = 0; i < terbuka; i++) daftar.appendChild(el('li', 'bb-petunjuk-baris', s.petunjuk[i]));
        lagi.hidden = terbuka >= s.petunjuk.length || selesai;
      }
      lagi.addEventListener('click', function () { if (terbuka < s.petunjuk.length) { terbuka++; gambar(); } });
      var lain = acak(cfg.pilihan.filter(function (n) { return n !== s.jawab; })).slice(0, 3);
      var grid = el('div', 'bb-nama-grid');
      acak(lain.concat([s.jawab])).forEach(function (n) {
        var b = el('button', 'bb-nama-tombol', n); b.type = 'button';
        b.addEventListener('click', function () {
          if (b.disabled || selesai) return; b.disabled = true;
          if (n === s.jawab) {
            selesai = true; b.className += ' ketemu'; b.textContent = '✓ ' + n; pesan.textContent = 'Betul! Aku adalah ' + n + '.'; gambar();
            [].forEach.call(grid.querySelectorAll('button'), function (x) { x.disabled = true; });
            var akhir = ke + 1 >= jml, total = akhir ? rekam(jml, salahTotal, hook) : 0;
            var nb = el('button', 'bb-tombol', akhir ? 'Lihat hasil' : 'Tebakan berikutnya'); nb.type = 'button';
            nb.addEventListener('click', function () { if (akhir) tampilHasil(isi, info, jml, total, 'Kamu menebak ' + jml + ' tokoh dengan benar.', hook); else { ke++; soal(); } });
            isi.appendChild(nb); nb.focus();
          } else { b.className += ' bukan'; salahTotal++; pesan.textContent = 'Bukan ' + n + '. Boleh buka petunjuk berikutnya.' + semangat(); }
        });
        grid.appendChild(b);
      });
      isi.appendChild(daftar); isi.appendChild(lagi); isi.appendChild(pesan); isi.appendChild(grid);
      gambar();
      var judulSoal = isi.firstChild; judulSoal.tabIndex = -1; judulSoal.focus();   /* fokus pindah ke soal baru */
    }
    mulai();
  }

  /* ---- Kartu Pasangan ---- */
  function pasang(cfg, hook) {
    var isi = $('bbGameIsi'), info = $('bbGameInfo'), n = cfg.pasangan.length;
    $('bbGameJudul').textContent = cfg.judul || 'Kartu Pasangan';
    $('bbGameSimpan').hidden = true;

    function belajar() {
      kosongkan(isi);
      info.textContent = n + ' pasang kartu';
      isi.appendChild(el('p', 'bb-game-tanya', 'Lihat dulu pasangan-pasangannya.'));
      var ul = el('ul', 'bb-pasang-daftar');
      cfg.pasangan.forEach(function (p) {
        var li = el('li', 'bb-pasang-baris'); li.appendChild(el('b', '', p.a)); li.appendChild(el('span', 'bb-pasang-panah', '↔')); li.appendChild(el('span', '', p.b)); ul.appendChild(li);
      });
      isi.appendChild(ul);
      isi.appendChild(el('p', 'bb-catatan', 'Ucapkan pelan-pelan. Sebentar lagi semua kartu ditutup dan kamu mencari pasangannya.'));
      var b = el('button', 'bb-tombol', 'Aku sudah hafal'); b.type = 'button'; b.addEventListener('click', main); isi.appendChild(b);
    }

    function main() {
      kosongkan(isi);
      var kartu = []; cfg.pasangan.forEach(function (p, i) { kartu.push({ id: i, teks: p.a }); kartu.push({ id: i, teks: p.b }); });
      kartu = acak(kartu);
      var cocok = 0, salah = 0, terbuka = [], kunci = false;
      function judulInfo() { info.textContent = 'Pasangan ketemu ' + cocok + ' dari ' + n; }
      judulInfo();
      isi.appendChild(el('p', 'bb-game-tanya', 'Buka dua kartu. Cari yang berpasangan!'));
      var pesan = el('p', 'bb-game-pesan', ''); pesan.setAttribute('role', 'status'); pesan.setAttribute('aria-live', 'polite');
      var grid = el('div', 'bb-kartu-grid');
      kartu.forEach(function (k) {
        var b = el('button', 'bb-kartu-pasang', '?'); b.type = 'button'; b.setAttribute('aria-label', 'Kartu tertutup');
        function buka() { b.textContent = k.teks; b.removeAttribute('aria-label'); b.className = 'bb-kartu-pasang terbuka'; }
        function tutup() { b.textContent = '?'; b.setAttribute('aria-label', 'Kartu tertutup'); b.className = 'bb-kartu-pasang'; }
        b.addEventListener('click', function () {
          if (kunci || b.disabled || terbuka.some(function (t) { return t.b === b; })) return;
          buka(); terbuka.push({ k: k, b: b, tutup: tutup });
          if (terbuka.length < 2) return;
          var x = terbuka[0], y = terbuka[1];
          if (x.k.id === y.k.id) {
            cocok++; x.b.disabled = y.b.disabled = true; x.b.className = y.b.className = 'bb-kartu-pasang cocok'; terbuka = [];
            pesan.textContent = 'Cocok!'; judulInfo();
            if (cocok === n) {
              var total = rekam(n, Math.max(0, salah - n), hook);   /* boleh salah sebanyak jumlah pasangan tanpa kehilangan bintang */
              var salahBuka = salah;
              var nb = el('button', 'bb-tombol', 'Lihat hasil'); nb.type = 'button';
              nb.addEventListener('click', function () { tampilHasil(isi, info, n, total, 'Kamu menemukan ' + n + ' pasangan. Salah buka kartu: ' + salahBuka + ' kali (sampai ' + n + ' kali tidak mengurangi bintang).', hook, true); });
              isi.appendChild(nb); nb.focus();
            }
          } else {
            salah++; kunci = true; pesan.textContent = 'Belum cocok.' + semangat();
            setTimeout(function () { x.tutup(); y.tutup(); terbuka = []; kunci = false; }, 1100);
          }
        });
        grid.appendChild(b);
      });
      isi.appendChild(pesan); isi.appendChild(grid);
    }
    belajar();
  }

  window.MTO_GAME = { cari: cari, urut: urut, kata: kata, tebak: tebak, pasang: pasang };
})();
