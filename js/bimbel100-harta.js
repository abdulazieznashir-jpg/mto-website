/* Pencarian Harta Karun (Bimbel 100): orang tua menulis 6 kode di kertas, menggunting, lalu menyembunyikannya.
 * Anak membaca petunjuk -> mencari kertas -> mengetik kodenya -> petunjuk berikutnya terbuka, sampai petunjuk hadiah.
 * Dasar rancangan dan sumbernya: design/referensi-harta-karun.md
 *
 * Permainan disimpan di browser ini saja (localStorage), jadi disiapkan dan dimainkan di HP yang SAMA.
 * Menambah tempat: satu baris di TEMPAT. Syarat tempat: terjangkau anak sambil berdiri di lantai, bukan di dekat kompor,
 * listrik, obat, kaca, atau air, dan bukan di dalam mushaf. Petunjuk memakai kata yang bisa dibaca anak kelas 2. */
(function () {
  'use strict';
  var KUNCI = 'mto_harta', KUNCI_TIDAK_ADA = 'mto_harta_tidakada', KUNCI_LALU = 'mto_harta_lalu';
  var JEDA = 60 * 1000;   /* bantuan baru boleh dibuka setelah anak mencari selama ini */
  var JUMLAH = 6;

  /* r = ruangan (dua kode berurutan tidak ditaruh di ruangan yang sama), s = cara menyembunyikan (untuk orang tua),
     p = petunjuk, b = [bantuan 1, bantuan 2] */
  var TEMPAT = [
    { id: 'bantal', n: 'Bantal anak', r: 'kamar', s: 'Selipkan di dalam sarung bantal anak, di antara sarung dan bantalnya.',
      p: 'Aku empuk dan diam di atas kasur. Setiap malam kepalamu bersandar padaku. Intip ke dalam bajuku!', b: ['Cari di kamar tidur. Bajuku disebut sarung.', 'Masukkan tanganmu ke dalam sarung bantalmu.'] },
    { id: 'selimut', n: 'Selimut', r: 'kamar', s: 'Lipat selimut, lalu selipkan kertas di tengah lipatannya. Taruh di atas kasur.',
      p: 'Aku membuatmu hangat saat tidur. Pagi hari aku dilipat rapi. Buka lipatanku pelan-pelan!', b: ['Cari di atas kasur. Aku dari kain yang lebar.', 'Buka lipatan selimut, kertasnya ada di tengah.'] },
    { id: 'jaket', n: 'Jaket anak', r: 'kamar', s: 'Masukkan ke kantong jaket. Gantung jaketnya di tempat yang bisa diraih anak tanpa memanjat.',
      p: 'Kamu memakaiku saat udara dingin. Aku punya dua tangan, tapi tidak punya jari. Periksa kantongku!', b: ['Aku sejenis baju. Aku dipakai di luar bajumu.', 'Cari jaketmu, lalu rogoh kantongnya.'] },
    { id: 'sepatu', n: 'Sepatu anak', r: 'depan', s: 'Masukkan ke dalam sepatu anak yang sebelah kanan, dorong sampai ke ujung.',
      p: 'Kami selalu berdua, kiri dan kanan. Kami ikut kamu pergi, tapi selalu diinjak. Lihat ke dalam yang kanan!', b: ['Cari di tempat alas kaki.', 'Rogoh bagian dalam sepatumu yang kanan, sampai ke ujungnya.'] },
    { id: 'keset', n: 'Keset pintu depan', r: 'depan', s: 'Taruh di bawah keset pintu depan. Ratakan lagi kesetnya supaya tidak membuat terpeleset.',
      p: 'Semua kaki menginjakku sebelum masuk rumah, tapi aku tidak pernah marah. Lihat ke bawahku!', b: ['Cari di lantai, dekat pintu depan.', 'Angkat kesetnya. Setelah itu rapikan lagi, ya.'] },
    { id: 'payung', n: 'Payung', r: 'depan', s: 'Gulung kertas, lalu selipkan di lipatan payung yang tertutup. Sandarkan payungnya di lantai.',
      p: 'Aku mekar saat hujan dan kuncup saat hujan berhenti. Tapi aku bukan bunga. Cari di lipatanku!', b: ['Aku melindungimu supaya tidak basah.', 'Cari payung, lalu raba lipatan kainnya.'] },
    { id: 'sepeda', n: 'Sepeda anak', r: 'depan', s: 'Ikat atau tempel dengan selotip di bawah tempat duduk sepeda. Sepeda harus berdiri kokoh dengan standarnya.',
      p: 'Aku punya dua roda dan dua pedal. Aku jalan kalau kakimu mengayuh. Lihat ke bawah tempat dudukku!', b: ['Aku kendaraan tanpa bensin.', 'Lihat bagian bawah sadel sepedamu.'] },
    { id: 'pot', n: 'Pot tanaman di lantai', r: 'depan', s: 'Selipkan di belakang pot yang ada di lantai. Bungkus plastik bila potnya basah.',
      p: 'Aku minum air setiap hari, tapi tidak punya mulut. Bajuku hijau. Lihat ke belakang rumah tanahku!', b: ['Aku makhluk hidup, tapi bukan hewan.', 'Lihat di belakang pot tanaman. Potnya tidak usah diangkat.'] },
    { id: 'sofa', n: 'Sofa atau kursi tamu', r: 'tamu', s: 'Selipkan di sela antara alas duduk dan sandaran tangan.',
      p: 'Tamu suka duduk di atasku. Aku empuk dan punya sela yang sempit. Raba selaku!', b: ['Cari di ruang tamu.', 'Masukkan tanganmu ke sela di samping alas duduk sofa.'] },
    { id: 'buku', n: 'Buku cerita di rak bawah', r: 'tamu', s: 'Selipkan di tengah satu buku cerita di rak paling bawah. Biarkan ujung kertas terlihat sedikit. Jangan pakai mushaf.',
      p: 'Aku penuh cerita, tapi tidak bersuara. Aku berdiri bersama teman-temanku di tempat paling bawah. Cari yang punya ekor kertas!', b: ['Cari di rak buku, di baris paling bawah.', 'Lihat buku cerita yang ada kertas keluar sedikit. Buka buku itu.'] },
    { id: 'mainan', n: 'Kotak mainan', r: 'tamu', s: 'Taruh di dasar kotak mainan, tertutup beberapa mainan.',
      p: 'Perutku penuh teman bermainmu. Kalau kamu selesai bermain, mereka pulang kepadaku. Cari sampai ke dasar perutku!', b: ['Aku kotak tempat menyimpan mainan.', 'Keluarkan mainannya satu-satu, lalu lihat dasar kotaknya.'] },
    { id: 'mejamakan', n: 'Meja makan', r: 'makan', s: 'Tempel dengan selotip di bawah papan meja, di tepi yang mudah dilihat anak bila berjongkok.',
      p: 'Aku punya kaki, tapi tidak bisa berjalan. Piring dan gelas suka berdiri di atasku. Lihat ke bawahku!', b: ['Cari di tempat keluarga makan.', 'Jongkok di samping meja makan, lalu lihat ke atas. Awas kepalamu!'] },
    { id: 'kulkas', n: 'Pintu kulkas (bagian luar)', r: 'makan', s: 'Tempel dengan selotip di sisi LUAR kulkas, setinggi perut anak. Jangan di dalam atau di belakangnya.',
      p: 'Badanku selalu dingin, tapi aku tidak sakit. Aku menjaga makanan tetap segar. Jangan buka pintuku, lihat sisi badanku!', b: ['Aku kotak besar yang dingin.', 'Lihat sisi luar kulkas, setinggi perutmu.'] },
    { id: 'tas', n: 'Tas sekolah', r: 'belajar', s: 'Masukkan ke kantong depan tas sekolah anak.',
      p: 'Aku suka menelan buku dan pensil, lalu naik ke punggungmu. Periksa kantong depanku!', b: ['Aku ikut kamu ke sekolah setiap hari.', 'Buka kantong depan tas sekolahmu.'] },
    { id: 'pensil', n: 'Tempat pensil', r: 'belajar', s: 'Gulung kecil, lalu masukkan ke dalam tempat pensil. Taruh tempat pensilnya di meja belajar.',
      p: 'Aku rumah kecil untuk pensil dan penghapus. Buka rumahku dan cari tamu dari kertas!', b: ['Aku kecil dan biasanya ada di dekat buku tulismu.', 'Buka tempat pensilmu.'] },
    { id: 'kursi', n: 'Kursi belajar', r: 'belajar', s: 'Tempel dengan selotip di bawah dudukan kursi. Pilih kursi yang kokoh, bukan yang beroda.',
      p: 'Aku menemanimu saat menulis dan membaca. Kamu duduk di atasku. Sekarang lihat ke bawahku!', b: ['Cari di tempat kamu belajar.', 'Jongkok, lalu lihat bagian bawah kursi belajarmu.'] },
    { id: 'sajadah', n: 'Sajadah', r: 'shalat', s: 'Lipat sajadah, lalu selipkan kertas di tengah lipatannya.',
      p: 'Aku dibentangkan saat kamu mau shalat, lalu dilipat lagi. Buka lipatanku dengan rapi!', b: ['Aku alas untuk shalat.', 'Buka lipatan sajadah, kertasnya ada di tengah.'] },
    { id: 'peci', n: 'Peci', r: 'shalat', s: 'Taruh di dalam peci, lalu telungkupkan pecinya di tempat yang rendah.',
      p: 'Aku duduk di atas kepalamu saat kamu shalat. Sekarang aku sedang telungkup. Balikkan aku!', b: ['Aku penutup kepala.', 'Cari pecimu, lalu lihat bagian dalamnya.'] }
  ];
  var HADIAH = [
    { id: 'kolong', n: 'Kolong tempat tidur', s: 'Taruh hadiah di lantai, di bawah tempat tidur, dekat tepi.',
      p: 'Harta itu bersembunyi di tempat yang agak gelap. Di atasnya kamu tidur setiap malam!', b: ['Cari di kamar tidur, di dekat lantai.', 'Lihat ke kolong tempat tidur.'] },
    { id: 'gorden', n: 'Balik gorden', s: 'Taruh hadiah di lantai, di balik gorden yang panjang.',
      p: 'Aku kain panjang yang menutup jendela. Harta itu berdiri di belakangku!', b: ['Cari di dekat jendela.', 'Geser gordennya pelan-pelan, lalu lihat ke lantai.'] },
    { id: 'belakangsofa', n: 'Belakang sofa', s: 'Taruh hadiah di lantai, di belakang atau di samping sofa.',
      p: 'Tamu duduk dan bersandar padaku. Mereka tidak tahu ada harta di belakang punggungku!', b: ['Cari di ruang tamu.', 'Lihat ke lantai di belakang atau di samping sofa.'] },
    { id: 'koper', n: 'Koper atau tas besar', s: 'Masukkan hadiah ke koper atau tas besar yang terletak di lantai. Jangan dikunci.',
      p: 'Aku ikut kalau keluarga pergi jauh. Aku suka menelan baju. Hari ini aku menelan harta!', b: ['Aku dipakai untuk bepergian dan menginap.', 'Buka koper atau tas besar yang ada di lantai.'] }
  ];
  /* Huruf depan enam kode membentuk satu kata. Semua kata harus tepat 6 huruf. */
  var KATA = [
    ['SYUKUR', 'Syukur artinya berterima kasih kepada Allah atas nikmat-Nya.'],
    ['IKHLAS', 'Ikhlas artinya berbuat baik karena Allah, bukan karena ingin dipuji.'],
    ['AMANAH', 'Amanah artinya bisa dipercaya.'],
    ['TELITI', 'Teliti artinya memeriksa dengan hati-hati, seperti saat kamu mencari kertas tadi.'],
    ['BERANI', 'Berani artinya mau mencoba walaupun sulit.'],
    ['SANTUN', 'Santun artinya halus dan baik dalam berkata dan berbuat.']
  ];
  var ANGKA = '234578';   /* tanpa 0 dan 1 (mirip huruf), tanpa 6 dan 9 (tertukar bila kertas terbalik) */

  var $ = function (id) { return document.getElementById(id); };
  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function tombol(kelas, teks, aksi) { var b = el('button', kelas, teks); b.type = 'button'; b.addEventListener('click', aksi); return b; }
  function kartu(judul) { var k = el('article', 'bb-kartu bb-pad hk-kartu'); if (judul) k.appendChild(el('h2', 'bb-h3', judul)); return k; }
  function acak(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function satu(a) { return a[Math.floor(Math.random() * a.length)]; }
  function cari(daftar, id) { return daftar.filter(function (x) { return x.id === id; })[0]; }
  function baca(k, bawaan) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? bawaan : v; } catch (e) { return bawaan; } }
  var bisaSimpan = true;
  function tulis(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { bisaSimpan = false; } }

  /* g = { kode: ['S47', ...6], t: [id tempat, ...6], h: id tempat hadiah, kata: nomor kata, cek: [sudah disembunyikan, ...7],
           mulai: sudah diserahkan ke anak, ke: kode yang sedang dicari (6 = mencari hadiah, 7 = selesai), b: bantuan terbuka, w: waktu petunjuk/bantuan terakhir dibuka } */
  var g = null, jam = null;
  function sah(x) {
    return !!x && Array.isArray(x.kode) && x.kode.length === JUMLAH && Array.isArray(x.t) && x.t.length === JUMLAH && Array.isArray(x.cek) &&
      x.t.every(function (id) { return !!cari(TEMPAT, id); }) && !!cari(HADIAH, x.h) && !!KATA[x.kata] && x.ke >= 0 && x.ke <= JUMLAH + 1;
  }
  function muat() { if (!bisaSimpan && g) return; var x = baca(KUNCI, null); g = sah(x) ? x : null; }
  function simpan() { tulis(KUNCI, g); }

  /* ---------- Membuat permainan ---------- */
  function tidakAda() { var a = baca(KUNCI_TIDAK_ADA, []); return Array.isArray(a) ? a : []; }
  function tersedia(daftar) { var x = tidakAda(); return daftar.filter(function (t) { return x.indexOf(t.id) < 0; }); }
  function pilihTempat() {
    var lalu = baca(KUNCI_LALU, []), ada = tersedia(TEMPAT), terbaik = null, nilaiTerbaik = Infinity;
    for (var n = 0; n < 300; n++) {
      var c = acak(ada).slice(0, JUMLAH), nilai = 0;
      c.forEach(function (t, i) { if (i && c[i - 1].r === t.r) nilai += 10; if (lalu.indexOf(t.id) >= 0) nilai++; });   /* ruangan berganti-ganti; hindari tempat permainan lalu */
      if (nilai < nilaiTerbaik) { nilaiTerbaik = nilai; terbaik = c; }
      if (!nilai) break;
    }
    return terbaik.map(function (t) { return t.id; });
  }
  function buat() {
    var k = Math.floor(Math.random() * KATA.length), pakai = {};
    var kode = KATA[k][0].split('').map(function (h) { var a; do { a = satu(ANGKA) + satu(ANGKA); } while (pakai[a]); pakai[a] = 1; return h + a; });
    g = { kode: kode, t: pilihTempat(), h: satu(tersedia(HADIAH)).id, kata: k, cek: [], mulai: false, ke: 0, b: 0, w: 0 };
    simpan();
  }
  function ganti(i) {   /* i = JUMLAH berarti tempat hadiah */
    var c;
    if (i === JUMLAH) c = tersedia(HADIAH).filter(function (t) { return t.id !== g.h; });
    else {
      c = tersedia(TEMPAT).filter(function (t) { return g.t.indexOf(t.id) < 0; });
      var tetangga = [g.t[i - 1], g.t[i + 1]].map(function (id) { var t = id && cari(TEMPAT, id); return t ? t.r : ''; });
      var beda = c.filter(function (t) { return tetangga.indexOf(t.r) < 0; }); if (beda.length) c = beda;
    }
    if (!c.length) { alert('Tidak ada tempat lain yang tersisa. Centang lebih banyak benda di langkah 1.'); return; }
    if (i === JUMLAH) g.h = satu(c).id; else g.t[i] = satu(c).id;
    g.cek[i] = false; simpan(); siapkan();
  }

  /* ---------- Layar ---------- */
  function wadah(judul, info) {
    clearInterval(jam); jam = null; diam();
    $('bbHartaJudul').textContent = judul; $('bbHartaInfo').textContent = info;
    var w = $('bbHartaIsi'); w.textContent = ''; return w;
  }

  function awal() {
    var w = wadah('Pencarian Harta Karun', 'Permainan di rumah');
    w.appendChild(el('p', 'bb-sapa', 'Cari 6 kertas berkode yang disembunyikan di rumah. Setiap kode membuka petunjuk berikutnya, sampai hartanya ketemu!'));
    var k = kartu('Untuk orang tua');
    k.appendChild(el('p', 'hk-p', 'Petanya belum dibuat. Menyiapkannya: tulis 6 kode di kertas, gunting, lalu sembunyikan. Tempat dan caranya sudah disiapkan di sini. Minta anak menunggu di ruangan lain dulu.'));
    k.appendChild(tombol('bb-tombol', 'Siapkan permainan', function () { gerbang(awal); }));
    w.appendChild(k);
  }

  /* Pagar sederhana supaya anak tidak membaca tempat persembunyian. Bukan pengaman sungguhan. */
  function gerbang(batal) {
    var a = 12 + Math.floor(Math.random() * 8), b = 6 + Math.floor(Math.random() * 4);
    var w = wadah('Khusus orang tua', 'Kunci jawaban ada di dalam'), f = el('form', 'bb-kartu bb-pad hk-kartu');
    var l = el('label', 'hk-label', 'Berapa ' + a + ' × ' + b + '?'), i = el('input', 'hk-input'), u = el('p', 'bb-umpan'), ok = el('button', 'bb-tombol', 'Buka');
    i.type = 'text'; i.inputMode = 'numeric'; i.autocomplete = 'off'; l.appendChild(i); ok.type = 'submit'; u.setAttribute('role', 'status');
    f.appendChild(l); f.appendChild(u); f.appendChild(ok);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (Number(i.value.trim()) === a * b) { if (!g) buat(); siapkan(); window.scrollTo(0, 0); return; }
      u.className = 'bb-umpan salah'; u.textContent = 'Belum tepat.'; i.value = ''; i.focus();
    });
    w.appendChild(f); w.appendChild(tombol('bb-tombol bb-tombol-abu', 'Batal', batal)); i.focus();
  }

  function siapkan() {
    var w = wadah('Siapkan permainan', g.mulai ? 'Kunci jawaban · sedang dimainkan' : 'Panduan orang tua · sekitar 10 menit');
    if (!bisaSimpan) w.appendChild(el('p', 'hk-awas', 'Browser ini tidak bisa menyimpan permainan. Matikan mode samaran (incognito), atau jangan tutup halaman ini sampai permainan selesai.'));

    if (!g.mulai) {
      var k0 = el('details', 'bb-kartu bb-pad hk-kartu'); k0.open = bukaBenda;
      k0.appendChild(el('summary', 'bb-h3', '1. Cek benda di rumah'));
      k0.addEventListener('toggle', function () { bukaBenda = k0.open; });
      k0.appendChild(el('p', 'hk-p', 'Hapus centang benda yang tidak ada di rumah. Pilihan ini diingat untuk permainan berikutnya.'));
      [TEMPAT, HADIAH].forEach(function (daftar) {
        var minimal = daftar === TEMPAT ? JUMLAH : 1;
        if (daftar === HADIAH) k0.appendChild(el('p', 'hk-p', 'Tempat untuk hadiah:'));
        daftar.forEach(function (t) {
          var l = el('label', 'hk-cek'), c = el('input'); c.type = 'checkbox'; c.checked = tidakAda().indexOf(t.id) < 0;
          c.addEventListener('change', function () {
            var x = tidakAda().filter(function (id) { return id !== t.id; });
            if (!c.checked) {
              if (tersedia(daftar).length <= minimal) { c.checked = true; alert('Minimal ' + minimal + ' benda harus tercentang.'); return; }
              x.push(t.id);
            }
            tulis(KUNCI_TIDAK_ADA, x);
            if (!c.checked) { var i = daftar === HADIAH ? (g.h === t.id ? JUMLAH : -1) : g.t.indexOf(t.id); if (i >= 0) { var y = window.scrollY; ganti(i); window.scrollTo(0, y); } }
          });
          l.appendChild(c); l.appendChild(el('span', '', t.n)); k0.appendChild(l);
        });
      });
      w.appendChild(k0);
    }

    var k1 = kartu('2. Tulis kode di kertas, lalu gunting');
    k1.appendChild(el('p', 'hk-p', 'Siapkan 1 lembar kertas, spidol, gunting, dan selotip. Bagi kertas menjadi 6 kotak. Salin persis seperti ini, lalu gunting menjadi 6 potong.'));
    var kisi = el('ol', 'hk-kertas');
    g.kode.forEach(function (kd, i) { var li = el('li'); li.appendChild(el('small', '', 'Nomor ' + (i + 1))); li.appendChild(el('b', '', kd)); kisi.appendChild(li); });
    k1.appendChild(kisi); w.appendChild(k1);

    var k2 = kartu('3. Sembunyikan sesuai nomornya');
    k2.appendChild(el('p', 'hk-p', 'Nomornya jangan tertukar. Centang setiap kali selesai. Bendanya tidak ada? Tekan "Ganti tempat"; kodenya tetap sama.'));
    var ul = el('ul', 'hk-tempat');
    for (var i = 0; i <= JUMLAH; i++) (function (i) {
      var t = i < JUMLAH ? cari(TEMPAT, g.t[i]) : cari(HADIAH, g.h), li = el('li'), l = el('label', 'hk-cek'), c = el('input'), s = el('span');
      c.type = 'checkbox'; c.checked = !!g.cek[i];
      c.addEventListener('change', function () { g.cek[i] = c.checked; simpan(); aturMulai(); });
      s.appendChild(el('b', '', (i < JUMLAH ? 'Nomor ' + (i + 1) + ' (' + g.kode[i] + ')' : 'Hadiah') + ': ' + t.n)); s.appendChild(el('small', '', t.s));
      l.appendChild(c); l.appendChild(s); li.appendChild(l);
      var d = el('details', 'hk-intip'); d.appendChild(el('summary', '', 'Lihat petunjuk untuk anak'));
      d.appendChild(el('p', '', t.p)); d.appendChild(el('p', '', 'Bantuan 1: ' + t.b[0])); d.appendChild(el('p', '', 'Bantuan 2: ' + t.b[1])); li.appendChild(d);
      if (!g.mulai) li.appendChild(tombol('hk-kecil', 'Ganti tempat', function () { var y = window.scrollY; ganti(i); window.scrollTo(0, y); }));
      ul.appendChild(li);
    })(i);
    k2.appendChild(ul);
    k2.appendChild(el('p', 'hk-p', 'Ide hadiah: buku cerita, alat gambar, camilan, atau kupon tulisan tangan seperti "main bola bareng Ayah".'));
    w.appendChild(k2);

    var k3 = kartu('4. Sebelum anak mulai');
    var atur = el('ul', 'hk-aturan');
    ['Semua kertas terjangkau sambil berdiri di lantai. Tidak ada yang perlu dipanjat.', 'Beri tahu anak tempat yang TIDAK dipakai: kompor, stopkontak, kotak obat, kamar mandi, dan atas lemari.',
      'Aturan anak: jalan, jangan lari sambil memegang HP. Yang sudah dibuka dirapikan lagi.', 'Temani anak, tapi biarkan ia mencari dulu. Tombol bantuan terbuka setelah 1 menit.',
      'Lebih dari satu anak? Bergiliran: satu membaca petunjuk, satu mengetik kode.', 'Mainkan di HP dan browser ini juga. Permainan tidak pindah ke HP lain.'].forEach(function (t) { atur.appendChild(el('li', '', t)); });
    k3.appendChild(atur); w.appendChild(k3);

    var aksi = el('div', 'bb-aksi hk-aksi'), info = el('p', 'bb-catatan'), mulai = null;
    function aturMulai() {
      if (!mulai) return;
      var n = 0; for (var j = 0; j <= JUMLAH; j++) if (g.cek[j]) n++;
      mulai.disabled = n <= JUMLAH; info.textContent = n > JUMLAH ? 'Semua sudah disembunyikan. Serahkan HP ini ke anak.' : n + ' dari ' + (JUMLAH + 1) + ' sudah dicentang. Centang semua dulu.';
    }
    if (g.mulai) aksi.appendChild(tombol('bb-tombol', 'Kembali ke permainan', function () { main(); window.scrollTo(0, 0); }));
    else {
      mulai = tombol('bb-tombol', 'Mulai! Serahkan ke anak', function () { g.mulai = true; g.w = Date.now(); simpan(); tulis(KUNCI_LALU, g.t); main(); window.scrollTo(0, 0); });
      aksi.appendChild(info); aksi.appendChild(mulai); aturMulai();
    }
    aksi.appendChild(tombol('bb-tombol bb-tombol-abu', g.mulai ? 'Hentikan permainan ini' : 'Acak ulang semuanya', function () {
      if (!confirm(g.mulai ? 'Hentikan permainan? Kode yang sudah ditemukan akan hilang.' : 'Acak ulang? Kode dan tempatnya berubah semua, jadi kertas yang sudah ditulis tidak berlaku.')) return;
      if (g.mulai) { g = null; simpan(); awal(); } else { buat(); siapkan(); }
      window.scrollTo(0, 0);
    }));
    w.appendChild(aksi);
  }
  var bukaBenda = true;

  /* ---------- Dengarkan petunjuk (hanya bila HP punya suara Indonesia) ---------- */
  var tts = window.speechSynthesis || null, ucapan = null;
  function suara() { return ((tts && tts.getVoices && tts.getVoices()) || []).filter(function (v) { return /^id([-_]|$)/i.test(v.lang || ''); })[0] || null; }
  function diam() { ucapan = null; if (tts) { try { tts.cancel(); } catch (e) { /* abaikan */ } } }
  function bacakan(teks) {
    var v = suara(); if (!v) return;
    diam(); ucapan = new SpeechSynthesisUtterance(teks); ucapan.lang = v.lang; ucapan.rate = 0.85; ucapan.voice = v; tts.speak(ucapan);
  }

  /* Ketikan anak dimaafkan: huruf kecil, spasi, tanda hubung */
  function rapikan(t) { return String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function main() {
    if (g.ke > JUMLAH) { selesai(); return; }
    var akhir = g.ke === JUMLAH, t = akhir ? cari(HADIAH, g.h) : cari(TEMPAT, g.t[g.ke]);
    var w = wadah(akhir ? 'Petunjuk terakhir!' : 'Cari kertas nomor ' + (g.ke + 1), akhir ? 'Semua kode sudah ketemu' : g.ke + ' dari ' + JUMLAH + ' kode sudah ketemu');
    var hr = el('div', 'hk-huruf'); hr.setAttribute('role', 'img'); hr.setAttribute('aria-label', 'Huruf rahasia yang sudah terbuka: ' + (g.ke ? KATA[g.kata][0].slice(0, g.ke).split('').join(', ') : 'belum ada'));
    KATA[g.kata][0].split('').forEach(function (h, i) { hr.appendChild(el('span', i < g.ke ? 'on' : '', i < g.ke ? h : '?')); });
    w.appendChild(hr);

    var k = kartu(akhir ? 'Di mana hartanya?' : 'Petunjuk'); k.appendChild(el('p', 'hk-petunjuk', t.p));
    var bantu = el('div'); bantu.setAttribute('aria-live', 'polite'); k.appendChild(bantu);
    if (suara()) k.appendChild(tombol('bb-dengar hk-dengar', '🔊 Dengarkan', function () { bacakan([t.p].concat(t.b.slice(0, g.b)).join(' ')); }));
    var tb = tombol('bb-tombol bb-tombol-abu', '', function () { if (sisa() > 0 || g.b >= 2) return; g.b++; g.w = Date.now(); simpan(); gambarBantuan(); });
    k.appendChild(tb); w.appendChild(k);
    function sisa() { if (g.w > Date.now()) { g.w = Date.now(); simpan(); } return g.w + JEDA - Date.now(); }   /* jam HP dimundurkan: hitung ulang dari sekarang */
    function detak() {
      if (g.b >= 2) { tb.hidden = true; clearInterval(jam); return; }
      var s = Math.ceil(sisa() / 1000); tb.disabled = s > 0;
      tb.textContent = s > 0 ? 'Cari dulu, ya. Bantuan terbuka ' + s + ' detik lagi' : g.b ? 'Minta bantuan lagi' : 'Minta bantuan';
    }
    function gambarBantuan() {
      bantu.textContent = ''; for (var i = 0; i < g.b; i++) { var p = el('p', 'hk-bantu'); p.appendChild(el('b', '', 'Bantuan ' + (i + 1) + ': ')); p.appendChild(document.createTextNode(t.b[i])); bantu.appendChild(p); }
      if (g.b >= 2) bantu.appendChild(el('p', 'hk-p', 'Masih belum ketemu? Ajak orang tua mencari bersama.'));
      detak();
    }
    gambarBantuan(); clearInterval(jam); if (g.b < 2) jam = setInterval(detak, 1000);

    if (akhir) w.appendChild(tombol('bb-tombol', 'Hartanya ketemu!', function () { if (!confirm('Hartanya sudah ada di tanganmu?')) return; g.ke++; simpan(); selesai(); window.scrollTo(0, 0); }));
    else {
      var f = el('form', 'bb-kartu bb-pad hk-kartu'), l = el('label', 'hk-label', 'Sudah ketemu? Ketik kodenya'), i = el('input', 'hk-input'), u = el('p', 'bb-umpan'), ok = el('button', 'bb-tombol', 'Buka petunjuk berikutnya');
      i.type = 'text'; i.maxLength = 8; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocapitalize', 'characters'); l.appendChild(i); u.setAttribute('role', 'status'); ok.type = 'submit';
      f.appendChild(l); f.appendChild(u); f.appendChild(ok);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = rapikan(i.value), n = g.kode.indexOf(v);
        if (n === g.ke) { g.ke++; g.b = 0; g.w = Date.now(); simpan(); main(); window.scrollTo(0, 0); return; }
        u.className = 'bb-umpan salah';
        u.textContent = !v ? 'Tulis dulu kode yang ada di kertas.' : n > g.ke ? 'Wah, itu kertas nomor ' + (n + 1) + '! Simpan dulu. Sekarang cari nomor ' + (g.ke + 1) + '.' :
          n >= 0 ? 'Kode itu sudah kamu pakai. Cari kertas nomor ' + (g.ke + 1) + ', ya.' : 'Belum cocok. Lihat kertasnya lagi: satu huruf, lalu dua angka.';
        i.select();
      });
      w.appendChild(f);
    }
    w.appendChild(tombol('hk-kecil hk-ortu', 'Untuk orang tua: lihat kunci', function () { gerbang(main); }));
  }

  function selesai() {
    var w = wadah('Alhamdulillah, hartanya ketemu!', 'Pencarian selesai'), x = KATA[g.kata];
    var hr = el('div', 'hk-huruf'); hr.setAttribute('role', 'img'); hr.setAttribute('aria-label', 'Kata rahasia: ' + x[0]); x[0].split('').forEach(function (h) { hr.appendChild(el('span', 'on', h)); }); w.appendChild(hr);
    var k = kartu('Kata rahasiamu: ' + x[0]);
    k.appendChild(el('p', 'hk-petunjuk', x[1])); k.appendChild(el('p', 'hk-p', 'Kamu membaca petunjuk dengan teliti dan terus mencari sampai ketemu. Sekarang rapikan lagi tempat yang tadi kamu buka, ya!')); w.appendChild(k);
    w.appendChild(tombol('bb-tombol', 'Main lagi dengan kode baru', function () { g = null; simpan(); awal(); window.scrollTo(0, 0); }));
  }

  window.MTO_HARTA = {
    buka: function () { muat(); if (g && g.mulai) main(); else awal(); },
    tutup: function () { clearInterval(jam); jam = null; diam(); $('bbHartaIsi').textContent = ''; },
    berjalan: function () { muat(); return !!(g && g.mulai && g.ke <= JUMLAH); }
  };
})();
