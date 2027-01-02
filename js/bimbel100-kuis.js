/* Mesin Bimbel 100: Beranda (daftar pelajaran) -> Pelajaran (video + daftar bagian) -> Kuis per bagian -> Hasil (bintang).
 * Data dari window.BIMBEL100_DATA.pelajaran. Soal tanpa kunci jawaban (k == null) tidak ditampilkan.
 * Fitur:
 *  - Kuis per bagian (mini-kuis), bintang 1-3 per bagian, dengan riwayat percobaan.
 *  - Klip video di menit jawabannya: dari pelajaran.klip = [{no, mulai, selesai, yakin}] (lihat bimbel100-data.js).
 *    Soal yang punya klip: bila salah, anak diberi kesempatan kedua setelah menonton klip.
 *  - "Dengarkan soal": suara bawaan perangkat (Web Speech), hanya muncul bila perangkat punya suara bahasa Indonesia.
 *  - Umpan balik ramah anak: pujian bervariasi, jawaban salah berwarna jingga lembut (bukan merah).
 * Riwayat: setiap kuis yang selesai dicatat ke server lewat rpc bimbel_simpan, dibaca lewat bimbel_riwayat (supabase/migrations/20261226120000_bimbel_riwayat.sql).
 *   Jika server tidak bisa dihubungi, halaman tetap jalan dan riwayat sesi ini hanya ada di memori.
 * Semua teks dipasang lewat textContent. */
(function () {
  'use strict';
  var D = window.BIMBEL100_DATA;
  var $ = function (id) { return document.getElementById(id); };
  var HURUF = ['A', 'B', 'C', 'D'];
  var S = window.MTO_SEMANGAT;   /* js/bimbel100-motivasi.js */
  var penuh = 0, perbaikan = false, beruntun = 0;   /* penuh = jumlah soal bagian ini; nilai dihitung terhadap penuh */
  var P = null;                 /* pelajaran yang sedang dibuka */
  var bi = 0;                   /* indeks bagian yang sedang dikerjakan */
  var daftar = [], idx = 0, benar = 0, salah = [], terkunci = false, urut = [], kunciPos = 0, percobaan = 1;
  var sb = null;                /* klien Supabase (dari bimbel100.js); null = tanpa server */
  var rw = [];                  /* riwayat akun ini, terbaru dulu: {pelajaran,bagian,jenis,benar,total,bintang,dibuat} */

  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  /* Teks yang isinya huruf Arab saja (bacaan shalat) ditampilkan kanan-ke-kiri dan lebih besar. ﷺ sendiri di kalimat Indonesia tidak dihitung. */
  function arab(t) { return /[\u0621-\u064A]/.test(t) && !/[A-Za-z]/.test(t); }
  function tandaArab(e, t) { if (arab(t)) { e.classList.add('bb-arab'); e.lang = 'ar'; e.dir = 'rtl'; } return e; }
  function tampil(nama) {
    document.body.setAttribute('data-bbview', nama); /* dipakai CSS untuk tata letak layar lebar */
    if (nama !== 'harta') window.MTO_HARTA.tutup();   /* kunci jawaban dan hitung mundur tidak tertinggal di balik layar lain */
    berhenti(); hapusKlip();   /* suara dan klip tidak boleh lanjut berbunyi di layar lain */
    ['Beranda', 'Materi', 'Baca', 'Game', 'Mtk', 'Kuis', 'Hasil', 'Riwayat', 'Harta'].forEach(function (n) { var v = $('v' + n); if (v) v.hidden = (n.toLowerCase() !== nama); });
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
  function segarkanDengar() {
    suaraId = cariSuara();
    var s = daftar[idx], adaArab = !!s && /[\u0621-\u064A]/.test(s.q + s.o.join(''));   /* suara Indonesia tidak bisa membaca huruf Arab */
    $('btnDengar').hidden = !suaraId || $('vKuis').hidden || adaArab;
  }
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
    $('bbHitung').textContent = (perbaikan ? 'Perbaikan ' : '') + (i + 1) + ' dari ' + daftar.length;
    var sapa = perbaikan && i === 0 ? S.pilih('perbaikan') : S.diSoal(i, daftar.length);
    $('bbSemangat').textContent = sapa; $('bbSemangat').hidden = !sapa;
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
      b.appendChild(el('span', 'bb-h', HURUF[n])); b.appendChild(tandaArab(el('span', '', s.o[asli]), s.o[asli]));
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
      if (percobaan === 1) { benar++; beruntun++; } else beruntun = 0;
      tombol[n].classList.add('benar');
      u.textContent = S.pilih(percobaan === 2 ? 'bangkit' : beruntun >= 3 ? 'beruntun' : 'benar');
      u.className = 'bb-umpan benar';
      if (percobaan === 2) tampilPenjelasan(s);   /* benar di percobaan kedua (setelah klip): tetap beri penjelasan */
      tampilKlip(klip, 'Mau lihat lagi di video?');
      selesaiSoal(); return;
    }
    tombol[n].classList.add('salah'); tombol[n].disabled = true;
    beruntun = 0;
    if (percobaan === 1) salah.push({ s: s, jawab: s.o[urut[n]] });
    if (percobaan === 1 && klip) {
      /* Ada klip: jangan buka jawabannya dulu. Tonton klip, lalu coba lagi. */
      percobaan = 2;
      u.textContent = S.pilih('salahPertama') + ' Tonton klipnya dulu.'; u.className = 'bb-umpan salah';
      tampilKlip(klip, 'Yuk lihat jawabannya di video');
      return;
    }
    tombol[kunciPos].classList.add('benar');
    u.textContent = S.pilih('salahKedua') + ' Jawaban yang benar ditandai hijau.'; u.className = 'bb-umpan salah';
    tampilPenjelasan(s);
    tampilKlip(klip, 'Yuk lihat jawabannya di video');
    selesaiSoal();
  }

  function lanjut() { if (idx + 1 < daftar.length) soalKe(idx + 1); else hasil(); }

  function bintangUntuk(persen) { return persen >= 90 ? 3 : persen >= 60 ? 2 : 1; }

  /* ---------- Riwayat ---------- */
  /* 'kuis' = percobaan penuh; 'perbaikan' = mengulang yang salah. terbaik = nilai 0-100 tertinggi. */
  function statBagian(id, i) {
    var kali = 0, terbaik = 0, terakhir = null;
    rw.forEach(function (r) { if (r.pelajaran === id && r.bagian === i && (r.jenis === 'kuis' || r.jenis === 'perbaikan')) { kali++; var v = S.nilai(r.benar, r.total); if (v > terbaik) terbaik = v; if (!terakhir) terakhir = r.dibuat; } });
    return { kali: kali, terbaik: terbaik, terakhir: terakhir };
  }
  function jumlah100(pel) { var n = 0; pel.bagian.forEach(function (_, i) { if (statBagian(pel.id, i).terbaik === 100) n++; }); return n; }
  var noSimpan = 0, noMuat = 0, noBuka = 0, emailSaya = '', lihatLain = false;
  function pesanSimpan(teks) { ['bbSimpanInfo', 'bbGameSimpan', 'bbMtkSimpan'].forEach(function (id) { $(id).textContent = teks; $(id).hidden = false; }); }
  /* Kirim satu percobaan ke server. Yang gagal tetap di memori (_blm) dan dicoba lagi nanti. */
  function kirim(r, tampilkan) {
    if (!sb || r._kirim) return;
    r._kirim = true; r._gagal = false;
    var no = tampilkan ? ++noSimpan : 0;
    function selesai(ok) {
      r._kirim = false; r._gagal = !ok; if (ok) r._blm = false;
      if (no && no === noSimpan) pesanSimpan(ok ? 'Riwayat tersimpan ✓' : 'Riwayat belum tersimpan (sambungan bermasalah). Nilai di layar ini tetap benar; akan dicoba lagi.');
      if (ok) segarkan(segarkanLayar);
    }
    sb.rpc('bimbel_simpan', { p_pelajaran: r.pelajaran, p_bagian: r.bagian, p_jenis: r.jenis, p_benar: r.benar, p_total: r.total, p_bintang: r.bintang })
      .then(function (x) { selesai(!(x && x.error)); }, function () { selesai(false); });
  }
  function kirimUlang() { rw.forEach(function (r) { if (r._blm && r._gagal) kirim(r, false); }); }
  function catatRiwayat(jenis, b, total, n) {
    var r = { pelajaran: P.id, bagian: bi, jenis: jenis, benar: b, total: total, bintang: n, dibuat: new Date().toISOString(), _blm: !!sb };
    rw.unshift(r);
    $('bbSimpanInfo').hidden = true; $('bbGameSimpan').hidden = true; $('bbMtkSimpan').hidden = true;
    if (!sb) return;
    pesanSimpan('Menyimpan riwayat…');
    kirim(r, true); kirimUlang();
  }
  /* Gabungkan data server dengan percobaan yang belum terkonfirmasi, supaya tidak ada yang hilang. */
  function gabung(baris) { return rw.filter(function (r) { return r._blm; }).concat(baris || []); }
  /* Perbarui layar yang sedang terbuka setelah data di memori berubah (riwayat akun lain tidak ditimpa). */
  function segarkanLayar() {
    if (!$('vRiwayat').hidden && !lihatLain) isiRiwayat(rw);
    if (P && !$('vMateri').hidden) isiBagian();
    if (!$('vBeranda').hidden) isiBeranda();
    if (P && !$('vBaca').hidden) aturKunci(bi);
  }
  function segarkan(sesudah) {
    var n = ++noMuat;
    muatRiwayat().then(function (d) {
      if (n !== noMuat || !d || !d.baris) return;   /* jawaban lama atau gagal: abaikan */
      rw = gabung(d.baris);
      if (sesudah) sesudah(d);
    });
  }
  function muatRiwayat(email) {
    if (!sb) return Promise.resolve({ email: '', akun: null, baris: rw });
    return sb.rpc('bimbel_riwayat', { p_email: email || null }).then(function (r) { return r && !r.error && r.data ? r.data : null; }, function () { return null; });
  }
  function tglPendek(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }); }
  function tglPanjang(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
  function jam(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':'); }
  function bintangEl(n) { var bs = el('span', 'bb-bint'); bs.setAttribute('aria-label', n + ' bintang'); for (var k = 1; k <= 3; k++) bs.appendChild(el('span', k <= n ? '' : 'k', '★')); return bs; }
  function isiRiwayat(baris) {
    var ul = $('bbRwDaftar'); kosongkan(ul);
    var ring = $('bbRwRingkas');
    if (!baris.length) { ring.textContent = 'Belum ada riwayat. Kerjakan satu kuis, nanti catatannya muncul di sini.'; return; }
    var hari = {}; baris.forEach(function (r) { hari[tglPanjang(r.dibuat)] = 1; });
    ring.textContent = baris.length + ' kali mengerjakan · ' + Object.keys(hari).length + ' hari belajar';
    /* percobaan ke-N per (pelajaran, bagian): hitung dari yang paling lama */
    var urutLama = baris.slice().reverse(), hitung = {}, ke = new Map();
    urutLama.forEach(function (r) { var k = r.pelajaran + ':' + r.bagian + ':' + r.jenis; hitung[k] = (hitung[k] || 0) + 1; ke.set(r, hitung[k]); });
    var terakhirHari = null;
    baris.forEach(function (r) {
      var h = tglPanjang(r.dibuat);
      if (h !== terakhirHari) { ul.appendChild(el('li', 'bb-rw-hari', h)); terakhirHari = h; }
      var pel = null; D.pelajaran.forEach(function (x) { if (x.id === r.pelajaran) pel = x; });
      var nama = pel && pel.bagian[r.bagian] ? pel.bagian[r.bagian] : 'Bagian ' + (r.bagian + 1);
      var li = el('li', 'bb-rw-baris');
      li.appendChild(el('b', '', (pel ? pel.judul + ' · ' : '') + (pel && adaBacaPel(pel) ? 'Materi ' : 'Bagian ') + (r.bagian + 1) + ' · ' + nama));
      var game = String(r.jenis).indexOf('game:') === 0;
      var k = el('small', '', (JENIS_NAMA[r.jenis] || r.jenis) + ' · percobaan ke-' + ke.get(r) + ' · ' + 'nilai ' + S.nilai(r.benar, r.total) + ' · ' + (game ? (r.jenis === 'game:pasang' ? r.benar + ' pasangan ketemu' : r.benar + ' ketukan benar, ' + (r.total - r.benar) + ' salah ketuk') : r.benar + ' dari ' + r.total + ' benar') + ' · ');
      k.appendChild(bintangEl(r.bintang)); k.appendChild(document.createTextNode(' · pukul ' + jam(r.dibuat) + (r._blm ? ' · belum tersimpan' : '')));
      li.appendChild(k); ul.appendChild(li);
    });
  }
  var JENIS_NAMA = { kuis: 'Kuis', perbaikan: 'Perbaikan kuis', 'game:cari': 'Game Cari Nama', 'game:urut': 'Game Susun Cerita', 'game:kata': 'Game Kata yang Hilang', 'game:tebak': 'Game Siapa Aku?', 'game:pasang': 'Game Kartu Pasangan' };
  function adaBacaPel(pel) { return !pel.video && !!(pel.materi && pel.materi.some(function (t) { return t && t.length; })); }
  function bukaRiwayat() {
    $('bbRwRingkas').textContent = 'Memuat…'; kosongkan($('bbRwDaftar')); $('bbRwAkunBox').hidden = true;
    lihatLain = false; tampil('riwayat'); kirimUlang();
    var n = ++noBuka;
    muatRiwayat().then(function (d) {
      if (n !== noBuka) return;   /* dibuka lagi atau ditutup: abaikan */
      if (!d || !d.baris) { isiRiwayat(rw); $('bbRwRingkas').textContent += ' (Belum bisa memuat dari server; ini hanya yang dikerjakan sejak halaman dibuka.)'; return; }
      rw = gabung(d.baris); emailSaya = d.email || '';
      isiRiwayat(rw);
      var sel = $('bbRwAkun'), akun = d.akun;
      if (akun && akun.length) {   /* hanya Owner yang menerima daftar akun */
        kosongkan(sel);
        akun.forEach(function (e) { var o = el('option', '', e); o.value = e; if (e === d.email) o.selected = true; sel.appendChild(o); });
        $('bbRwAkunBox').hidden = false;
      }
    });
  }

  function hasil() {
    var total = penuh, beres = penuh - salah.length, poin = S.nilai(beres, total), n = bintangUntuk(poin);
    catatRiwayat(perbaikan ? 'perbaikan' : 'kuis', beres, total, n);
    $('bbNilai').textContent = poin; $('bbNilaiBox').classList.toggle('penuh', poin === 100);
    $('bbBarIsi').style.width = '100%';
    $('bbHasilBagian').textContent = 'Bagian ' + (bi + 1) + ' · ' + P.bagian[bi];
    var b = $('bbBintang'); kosongkan(b); b.setAttribute('aria-label', n + ' dari 3 bintang');
    for (var i = 1; i <= 3; i++) b.appendChild(el('span', i <= n ? 'on' : '', '★'));
    $('bbSkorPesan').textContent = perbaikan && poin < 100 && salah.length < daftar.length ? S.pilih('naik') : S.pilih(S.kelompokNilai(poin));
    $('bbSkorRinci').textContent = beres + ' dari ' + total + ' soal beres.' + (poin < 100 ? ' Perbaiki ' + salah.length + ' soal lagi untuk dapat 100.' + (n === 1 ? (P.video ? ' Tonton videonya sekali lagi juga boleh.' : ' Baca materinya sekali lagi juga boleh.') : '') : '');
    var bp = $('btnPerbaiki'); bp.hidden = poin === 100; bp.textContent = 'Perbaiki ' + salah.length + ' soal · kejar 100';
    ulangSoal = salah.map(function (x) { return x.s; });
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
    /* tombol utama: perbaiki dulu kalau belum 100 */
    bt.className = poin === 100 ? 'bb-tombol' : 'bb-tombol bb-tombol-abu';
    $('btnUlang').className = next < 0 && poin === 100 ? 'bb-tombol' : 'bb-tombol bb-tombol-abu';
    tampil('hasil');
  }

  function mulaiBagian(i) {
    if (gameBagian(i) && !gameSelesai(P.id, i)) { bukaGame(i); return; }   /* kuis baru terbuka setelah latihan */
    bi = i; daftar = soalBagian(P, i); benar = 0; salah = []; penuh = daftar.length; perbaikan = false; beruntun = 0;
    if (!daftar.length) return;
    hentikanVideo(); tampil('kuis'); soalKe(0);
  }

  var ulangSoal = [];
  function mulaiPerbaikan() {
    if (!ulangSoal.length) return;
    daftar = ulangSoal.slice(); benar = 0; salah = []; perbaikan = true; beruntun = 0;
    hentikanVideo(); tampil('kuis'); soalKe(0);
  }

  /* ---------- Halaman pelajaran dan beranda ---------- */
  function isiBagian() {
    var ul = $('bbBagian'); kosongkan(ul);
    ul.classList.toggle('mtk-daftar', !!P.mtk); /* dua kolom di layar lebar */
    var mulai = P.mulaiBagian || [];
    P.bagian.forEach(function (nama, i) {
      var jml = P.mtk ? 1 : soalBagian(P, i).length, li = el('li', 'bb-bg');
      var punyaTeks = adaBaca(P) && teksBagian(i).length > 0;
      var b = el('button', 'bb-bg-main'); b.type = 'button'; b.disabled = !jml && !punyaTeks;
      b.appendChild(el('span', 'bb-bg-no', String(i + 1)));
      var t = el('span', 'bb-bg-t'); t.appendChild(el('b', '', nama));
      var st = statBagian(P.id, i);
      var kecil = el('small', '', P.mtk ? 'Coba, lalu latihan' : jml ? jml + ' soal' : punyaTeks ? 'Baca materi' : 'Segera hadir');
      if (st.kali) {
        kecil.appendChild(document.createTextNode(' · sudah ' + st.kali + ' kali coba' + (st.terakhir ? ', terakhir ' + tglPendek(st.terakhir) : '')));
      }
      if (gameBagian(i)) kecil.appendChild(document.createTextNode(' · latihan ' + (gameSelesai(P.id, i) ? '✓' : 'belum')));
      t.appendChild(kecil);
      if (st.kali) t.appendChild(el('span', 'bb-capai' + (st.terbaik === 100 ? ' penuh' : ''), st.terbaik === 100 ? 'Nilai 100 ✓' : 'Nilai ' + st.terbaik + ' · ayo kejar 100'));
      b.appendChild(t); b.appendChild(el('span', 'bb-panah', '›'));
      b.addEventListener('click', function () { if (P.mtk) bukaMtk(i); else if (punyaTeks) bukaBaca(i); else mulaiBagian(i); });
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
  /* ---------- Matematika ---------- */
  function bukaMtk(i) {
    if (!window.MTO_MTK) return;
    bi = i; hentikanVideo(); tampil('mtk');
    $('bbMtkJudul').textContent = P.bagian[i];
    var st = statBagian(P.id, i);
    window.MTO_MTK.buka(P.mtk[i], {
      terbaik: st.kali ? st.terbaik : null,
      selesai: function (b, total, n, ulang) { catatRiwayat(ulang ? 'perbaikan' : 'kuis', b, total, n); },
      kembali: bukaDaftar,
      berikut: i + 1 < P.bagian.length ? function () { bukaMtk(i + 1); } : null
    });
  }
  /* ---------- Game latihan ---------- */
  function gameBagian(i) { return (P.game && P.game[i]) || null; }
  function gameSelesai(id, i) { return rw.some(function (r) { return r.pelajaran === id && r.bagian === i && String(r.jenis).indexOf('game:') === 0; }); }
  function bukaGame(i) {
    var g = gameBagian(i); if (!g || !window.MTO_GAME || !window.MTO_GAME[g.jenis]) return;
    bi = i; hentikanVideo(); tampil('game');
    window.MTO_GAME[g.jenis](g, {
      selesai: function (b, total, n) { catatRiwayat('game:' + g.jenis, b, total, n); },
      kuis: function () { mulaiBagian(i); },
      ulang: function () { bukaGame(i); },
      kembali: function () { bukaBaca(i); }
    });
  }
  function gambarMateri(f) {
    var w = el('figure', 'bb-foto'), g = el('img');
    g.src = '/img/fikih/' + f.f + '.png'; g.alt = f.ket;
    w.appendChild(g); w.appendChild(el('figcaption', '', f.ket));
    return w;
  }
  function bukaBaca(i) {
    bi = i; hentikanVideo();
    $('bbBacaNo').textContent = 'Materi ' + (i + 1) + ' dari ' + P.bagian.length;
    $('bbBacaJudul').textContent = P.bagian[i];
    var h = $('bbBacaIsi'); kosongkan(h);
    var no = 0, foto = (P.foto && P.foto[i]) || [];
    bagiKotak(teksBagian(i)).forEach(function (kotak) {
      var k = el('article', 'bb-kartu bb-pad');
      kotak.forEach(function (p) {
        k.appendChild(tandaArab(el('p', '', p), p));
        foto.forEach(function (f) { if (f.setelah === no) k.appendChild(gambarMateri(f)); });
        no++;
      });
      h.appendChild(k);
    });
    var ing = (P.ingat && P.ingat[i]) || [], kIng = $('bbIngat'); kosongkan($('bbIngatIsi'));
    ing.forEach(function (t) { $('bbIngatIsi').appendChild(el('p', '', t)); }); kIng.hidden = !ing.length;
    aturKunci(i);
    tampil('baca');
  }
  /* Tombol latihan/kuis di halaman baca. Dipanggil lagi saat riwayat dari server tiba, supaya kunci tidak salah. */
  function aturKunci(i) {
    var jml = soalBagian(P, i).length, b = $('btnBacaKuis'), g = gameBagian(i), bg = $('btnBacaGame');
    var terkunci = !!g && !gameSelesai(P.id, i);
    bg.hidden = !g; if (g) bg.textContent = (terkunci ? 'Latihan dulu · ' : 'Main lagi · ') + g.judul;
    bg.className = terkunci ? 'bb-tombol' : 'bb-tombol bb-tombol-abu';
    b.textContent = terkunci ? 'Kuis terbuka setelah latihan' : 'Kerjakan kuis · ' + jml + ' soal'; b.hidden = !jml; b.disabled = terkunci;
    b.className = terkunci ? 'bb-tombol bb-tombol-abu' : 'bb-tombol';
  }
  function bukaDaftar() {
    hentikanVideo();
    var adaVideo = !!P.video, baca = adaBaca(P);
    $('bbVideo').hidden = !adaVideo;
    if (adaVideo) pasangVideo();
    $('bbSeksiBagian').textContent = baca ? 'Pilih materi' : 'Kuis per bagian';
    if (P.mtk) $('bbSeksiBagian').textContent = 'Pilih bagian';
    $('bbCatatan').textContent = P.mtk
      ? 'Pilih satu bagian. Coba dulu dengan gambar, lalu kerjakan 8 soal latihan. Setiap diulang, latihannya dibuat lagi.'
      : adaVideo
      ? 'Tonton videonya dulu. Lalu pilih satu bagian di bawah untuk mengerjakan kuisnya. Videonya boleh ditonton lagi kapan saja.'
      : baca
        ? 'Pilih satu materi. Baca dulu, lalu kerjakan kuisnya. Materinya boleh dibaca lagi kapan saja.'
        : 'Pilih satu bagian di bawah untuk mengerjakan kuisnya.';
    isiBagian(); tampil('materi');
  }
  function bukaPelajaran(pel) { P = pel; $('bbJudulVideo').textContent = pel.judul; bukaDaftar(); }

  /* Mata pelajaran di beranda. Pelajaran baru cukup diberi `mapel` yang sama dengan id di sini; kelompok tanpa pelajaran tampil "Segera hadir". */
  var MAPEL = [
    { id: 'alam', nama: 'Pengetahuan Alam', ikon: '🌿' },
    { id: 'fikih', nama: 'Fikih', ikon: '🕌' },
    { id: 'sirah', nama: 'Sirah Nabi', ikon: '📜' },
    { id: 'tajwid', nama: 'Tajwid', ikon: '📖' },
    { id: 'mtk', nama: 'Matematika', ikon: '🔢' }
  ];
  var mapel = null;   /* null = daftar mata pelajaran; selain itu daftar pelajaran di dalamnya */
  function pelajaranMapel(id) { return D.pelajaran.filter(function (pel) { return pel.mapel === id && (pel.mtk || soalAktif(pel).length); }); }
  function pilihMapel(m) { mapel = m; isiBeranda(); window.scrollTo(0, 0); }

  function kartuMapel(m) {
    var isiPel = pelajaranMapel(m.id), bagian = 0, tuntas = 0;
    isiPel.forEach(function (pel) { bagian += pel.bagian.length; tuntas += jumlah100(pel); });
    var li = el('li'), b = el('button', 'bb-mapel'); b.type = 'button'; b.disabled = !isiPel.length;
    var isi = el('div', 'bb-isi'), ikon = el('span', 'hk-ikon', m.ikon), teks = el('div', 'bb-teks'); ikon.setAttribute('aria-hidden', 'true');
    teks.appendChild(el('h3', '', m.nama));
    teks.appendChild(el('p', 'bb-meta', isiPel.length ? isiPel.length + ' pelajaran · ' + bagian + ' bagian' : 'Segera hadir'));
    if (tuntas) teks.appendChild(el('span', 'bb-capai' + (tuntas === bagian ? ' penuh' : ''), tuntas + ' dari ' + bagian + ' bagian sudah 100'));
    isi.appendChild(ikon); isi.appendChild(teks); if (isiPel.length) isi.appendChild(el('span', 'bb-panah', '›'));
    b.appendChild(isi); b.addEventListener('click', function () { pilihMapel(m); }); li.appendChild(b); return li;
  }

  function isiBeranda() {
    $('bbHartaStatus').textContent = window.MTO_HARTA.berjalan() ? 'Sedang berjalan. Lanjutkan mencari!' : 'Ikuti petunjuk, kumpulkan 6 kode di rumah';
    var ul = $('bbPelajaran'); kosongkan(ul);
    ['bbCara', 'btnHarta', 'btnRiwayat', 'bbKeAkun', 'bbSapa'].forEach(function (id) { $(id).hidden = !!mapel; });
    $('btnSemua').hidden = !mapel;
    $('bbJudulBeranda').textContent = mapel ? mapel.nama : 'Bimbel 100';
    $('bbSeksiPel').textContent = mapel ? 'Pilih pelajaran' : 'Mata pelajaran';
    if (!mapel) { MAPEL.forEach(function (m) { ul.appendChild(kartuMapel(m)); }); return; }
    pelajaranMapel(mapel.id).forEach(function (pel, n) {
      var jml = soalAktif(pel).length;
      var li = el('li'), b = el('button'); b.type = 'button';
      var isi = el('div', 'bb-isi'), teks = el('div', 'bb-teks');
      teks.appendChild(el('p', 'bb-label', 'Pelajaran ' + (n + 1) + ' · ' + pel.seri));
      teks.appendChild(el('h3', '', pel.judul));
      teks.appendChild(el('p', 'bb-meta', pel.mtk ? 'Praktik angka · ' + pel.bagian.length + ' bagian · soal selalu baru' : (pel.video ? 'Video ' + pel.durasi : 'Materi bacaan') + ' · ' + pel.bagian.length + ' bagian · ' + jml + ' soal'));
      var tuntas = jumlah100(pel);
      if (tuntas) teks.appendChild(el('span', 'bb-capai' + (tuntas === pel.bagian.length ? ' penuh' : ''), tuntas + ' dari ' + pel.bagian.length + ' bagian sudah 100'));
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

  function init(nama, klien) {
    sb = klien || null;
    D.pelajaran.forEach(function (pel) { pel.soal.forEach(function (s, i) { s.no = i + 1; }); }); /* nomor soal = urutan di dokumen */
    $('bbSapa').textContent = nama ? 'Halo, ' + nama + '! Ayo belajar hari ini.' : 'Ayo belajar hari ini.';
    isiBeranda();
    segarkan(segarkanLayar);   /* dimuat di latar belakang */
    $('btnRiwayat').addEventListener('click', bukaRiwayat);
    $('btnSemua').addEventListener('click', function () { pilihMapel(null); });
    $('btnHarta').addEventListener('click', function () { tampil('harta'); window.MTO_HARTA.buka(); });
    $('bbRwAkun').addEventListener('change', function () {
      var e = $('bbRwAkun').value; lihatLain = !!emailSaya && e !== emailSaya; $('bbRwRingkas').textContent = 'Memuat…'; kosongkan($('bbRwDaftar'));
      muatRiwayat(e).then(function (d) { if (d) isiRiwayat(d.baris || []); else $('bbRwRingkas').textContent = 'Riwayat belum bisa dimuat.'; });
    });
    [].forEach.call(document.querySelectorAll('[data-ke="beranda"]'), function (b) { b.addEventListener('click', function () { hentikanVideo(); isiBeranda(); tampil('beranda'); }); });
    $('btnLanjut').addEventListener('click', lanjut);
    $('btnKlip').addEventListener('click', putarKlip);
    $('btnDengar').addEventListener('click', bacakan);
    $('btnKeluar').addEventListener('click', function () { if (confirm(S.pilih('keluar') + '\n\nKeluar dari kuis? Nilai putaran ini belum disimpan.')) bukaDaftar(); });
    $('btnPerbaiki').addEventListener('click', mulaiPerbaikan);
    $('btnUlang').addEventListener('click', function () { mulaiBagian(bi); });
    $('btnBerikut').addEventListener('click', function () {
      var k = Number($('btnBerikut').dataset.ke);
      if (adaBaca(P) && teksBagian(k).length) bukaBaca(k); else mulaiBagian(k);
    });
    $('btnBacaKuis').addEventListener('click', function () { mulaiBagian(bi); });
    $('btnBacaGame').addEventListener('click', function () { bukaGame(bi); });
    $('btnGameKembali').addEventListener('click', function () { bukaBaca(bi); });
    $('btnBacaKembali').addEventListener('click', bukaDaftar);
    $('btnMtkKembali').addEventListener('click', function () {
      if (window.MTO_MTK.sedangLatihan() && !confirm(S.pilih('keluar') + '\n\nKeluar dari latihan? Nilai putaran ini belum disimpan.')) return;
      bukaDaftar();
    });
    $('btnDaftar').addEventListener('click', bukaDaftar);
    if (tts) { segarkanDengar(); if (tts.addEventListener) tts.addEventListener('voiceschanged', segarkanDengar); }
    tampil('beranda');
  }
  window.MTO_BIMBEL = { init: init };
})();
