/* Peringkat pengajar: XP dihitung server dari riwayat (migrasi 20270102090000_peringkat_guru.sql). Aturan XP di JENIS harus sama dengan di sana.
 * Guru melihat posisinya, 10 teratas, dan tetangga terdekat. Daftar lengkap sampai yang belum aktif hanya untuk Pembina (js/peringkat-owner.js). */
(function () {
  'use strict';
  var JENIS = {
    jadwal: { nama: 'Konfirmasi jadwal bulanan', xp: '100', ket: 'Sekali sebulan. Cocokkan jam semua murid dan jam kosong Anda di menu Saya.' },
    sesi: { nama: 'Lapor sesi', xp: '10–20', ket: '10 XP per sesi, hadir atau izin sama. Tambah 5 bila dilaporkan paling lambat besoknya, tambah 5 bila capaiannya diisi.' },
    daftar_ulang: { nama: 'Murid daftar ulang', xp: '40', ket: 'Lewat website atau bukti transfer ke admin, setelah pembayarannya tercatat lunas.' },
    latihan: { nama: 'Lulus latihan', xp: '25', ket: 'Sekali untuk tiap misi di Panduan.' },
    buka: { nama: 'Buka website', xp: '5', ket: 'Sekali sehari.' },
    hubungi: { nama: 'Hubungi murid lama', xp: '5', ket: 'Sekali per murid.' }
  };
  var sb = null, LIHAT = '', RENTANG = 'bulan', TAB = 'papan', DATA = null, GALAT = '', nomor = 0;
  function kotak() { return document.getElementById('prApp'); }
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function latihan() { return !!(window.MTO_TRIAL && window.MTO_TRIAL.latihan()); }
  function angka(n) { return Number(n || 0).toLocaleString('id-ID'); }
  function tgl(iso) { return new Date(iso + 'T12:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }); }
  function segmen(label, atribut, isi, kini) {
    var s = el('div', 'gk-seg'); s.setAttribute('role', 'tablist'); s.setAttribute('aria-label', label);
    isi.forEach(function (v) { var b = el('button', '', v[1]); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute(atribut, v[0]); b.setAttribute('aria-selected', String(v[0] === kini)); s.appendChild(b); });
    return s;
  }
  function inisial(n) { return String(n || '').replace(/^(ustadzah|ustadz|ustazah|ustaz)\s+/i, '').split(/\s+/).slice(0, 2).map(function (x) { return x.charAt(0); }).join('').toUpperCase(); }

  function kartuSaya() {
    var s = DATA.saya || {}, k = el('div', 'pr-saya'), a = el('div'), b = el('div');
    a.append(el('span', '', 'Posisi'), el('b', '', s.posisi ? String(s.posisi) : '–'), el('small', '', DATA.aktif ? 'dari ' + DATA.aktif + ' pengajar aktif' : 'belum ada yang aktif'));
    b.append(el('span', '', RENTANG === 'bulan' ? 'XP bulan ini' : 'Total XP'), el('b', '', angka(s.xp)), el('small', '', !s.xp ? 'Lapor satu sesi untuk mulai' : s.kurang ? angka(s.kurang) + ' XP lagi untuk menyamai posisi di atas' : 'Teratas saat ini'));
    k.append(a, b); return k;
  }
  function papan() {
    var d = DATA.papan || [], w = el('div'), ul = el('ol', 'pr-daftar');
    if (!d.length) { w.appendChild(el('p', 'pr-kosong', 'Belum ada XP bulan ini. Yang pertama melapor sesi langsung di posisi 1.')); return w; }
    d.forEach(function (p, i) {
      if (i === 10) ul.appendChild(el('li', 'pr-sela', '···')); /* melompat ke sekitar posisi Anda */
      var li = el('li', (p.saya ? 'pr-aku' : '') + (p.posisi <= 3 ? ' pr-tiga' : ''));
      li.append(el('span', 'pr-no', String(p.posisi)), el('span', 'pr-ava', inisial(p.nama)), el('span', 'pr-nama', p.nama + (p.saya ? ' (Anda)' : '')), el('span', 'pr-xp', angka(p.xp) + ' XP'));
      ul.appendChild(li);
    });
    w.appendChild(ul); return w;
  }
  function cara() {
    var w = el('div'), ul = el('ul', 'pr-daftar pr-cara');
    Object.keys(JENIS).forEach(function (j) {
      var v = JENIS[j], r = (DATA.rinci || {})[j], li = el('li'), t = el('span', 'pr-nama');
      t.append(el('b', '', v.nama), el('small', '', v.ket), el('small', r ? 'pr-dapat' : '', r ? r.kali + ' kali · ' + angka(r.xp) + ' XP' : 'Belum ada'));
      li.append(t, el('span', 'pr-xp', '+' + v.xp)); ul.appendChild(li);
    });
    w.append(ul, el('p', 'gk-ket', 'Paling banyak 5 sesi per hari yang diberi XP, dan sesi harus dilaporkan dalam 7 hari. XP tidak memengaruhi mukafaah.'));
    return w;
  }
  function riwayat() {
    var w = el('div'), d = DATA.riwayat || [], hari = '', ul = null;
    if (!d.length) { w.appendChild(el('p', 'pr-kosong', 'Belum ada XP yang tercatat.')); return w; }
    d.forEach(function (x) {
      if (x.tanggal !== hari) { hari = x.tanggal; w.appendChild(el('h3', 'pr-hari', tgl(hari))); ul = el('ul', 'pr-daftar'); w.appendChild(ul); }
      var li = el('li'), t = el('span', 'pr-nama'), ket = x.jenis === 'latihan' && window.MTO_CONTOH ? (window.MTO_CONTOH.daftar.filter(function (m) { return m.id === x.ket; })[0] || {}).judul : x.ket;
      t.appendChild(el('b', '', (JENIS[x.jenis] || {}).nama || x.jenis)); if (ket) t.appendChild(el('small', '', ket));
      li.append(t, el('span', 'pr-xp', '+' + x.xp)); ul.appendChild(li);
    });
    if (d.length === 60) w.appendChild(el('p', 'gk-ket', 'Menampilkan 60 catatan terbaru.'));
    return w;
  }
  /* Hanya di mode latihan: pertanyaan penutup misi "Baca XP saya". Jawabannya ditahan js/mode-trial.js, tidak pernah sampai ke server. */
  function soal() {
    var w = el('div', 'pr-soal'); w.appendChild(el('b', '', DATA.soal.tanya));
    DATA.soal.pilihan.forEach(function (n) { var b = el('button', 'gk-tbl', n + ' XP'); b.type = 'button'; b.setAttribute('data-pr-jawab', n); w.appendChild(b); });
    return w;
  }
  function gambar() {
    var w = kotak(); if (!w) return; w.textContent = '';
    if (!DATA) {
      w.appendChild(el('p', 'pr-kosong', GALAT || 'Memuat…'));
      if (GALAT) { var u = el('button', 'gk-tbl', 'Coba lagi'); u.type = 'button'; u.addEventListener('click', muat); w.appendChild(u); }
      return;
    }
    if (!LIHAT && !latihan() && window.MTO_CONTOH && !lulus('peringkat')) {
      var a = el('button', 'gk-push'); a.type = 'button'; a.setAttribute('data-pr-latih', ''); a.append(el('b', '', 'Baru: peringkat pengajar'), el('span', '', 'Latihan singkat membaca XP. Lulus langsung dapat 25 XP.')); w.appendChild(a);
    }
    w.append(segmen('Rentang waktu', 'data-pr-rentang', [['bulan', 'Bulan ini'], ['semua', 'Semua waktu']], RENTANG), kartuSaya(),
      segmen('Bagian', 'data-pr-tab', [['papan', 'Peringkat'], ['cara', 'Cara dapat XP'], ['riwayat', 'Riwayat']], TAB), TAB === 'cara' ? cara() : TAB === 'riwayat' ? riwayat() : papan());
    if (latihan() && DATA.soal && TAB === 'riwayat') w.appendChild(soal());
  }
  function muat() {
    if (!sb || !kotak()) return;
    var n = ++nomor, a = { p_rentang: RENTANG }; if (LIHAT) a.p_lihat = LIHAT;
    GALAT = ''; if (!DATA) gambar();
    Promise.resolve(sb.rpc('guru_peringkat', a)).then(function (r) {
      if (n !== nomor) return; if (r.error || !r.data || !r.data.papan) throw new Error();
      DATA = r.data; gambar();
    }).catch(function () { if (n !== nomor) return; DATA = null; GALAT = 'Peringkat belum bisa dimuat. Periksa internet Anda.'; gambar(); });
  }
  function lulus(id) { try { return !!localStorage.getItem('mto_misi:guru:' + id); } catch (e) { return true; } }
  /* Misi yang lulus diantrekan per akun oleh js/contoh.js dan dikirim setelah latihan ditutup (saat latihan semua kiriman ditahan). */
  function kirimLulus() {
    if (LIHAT || latihan()) return Promise.resolve();
    return Promise.resolve(sb.auth.getSession()).then(function (r) {
      var u = r.data && r.data.session && r.data.session.user, k = 'mto_lulus:' + String((u && u.email) || '').toLowerCase(), m = JSON.parse(localStorage.getItem(k) || '[]');
      if (!m.length) return;
      return sb.rpc('guru_latihan_lulus', { p_misi: m }).then(function (h) { if (!h.error && h.data === true) localStorage.removeItem(k); });
    }).catch(function () { /* dicoba lagi saat halaman dibuka berikutnya */ });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pr-rentang], [data-pr-tab], [data-pr-latih], [data-pr-jawab], [data-tab="peringkat"]'); if (!b) return;
    if (b.hasAttribute('data-pr-rentang')) { RENTANG = b.getAttribute('data-pr-rentang'); muat(); }
    else if (b.hasAttribute('data-pr-tab')) { TAB = b.getAttribute('data-pr-tab'); gambar(); }
    else if (b.hasAttribute('data-pr-latih')) window.MTO_CONTOH.mulai('peringkat');
    else if (b.hasAttribute('data-pr-jawab')) { if (latihan()) sb.rpc('guru_xp_jawab', { p_jawab: Number(b.getAttribute('data-pr-jawab')) }).then(function () {}, function () {}); }
    else muat();
  });
  window.MTO_PERINGKAT = {
    init: function (client, lihat) { sb = client; LIHAT = lihat || ''; kirimLulus().then(muat); },
    muat: function () { muat(); },
    awal: function () { TAB = 'papan'; RENTANG = 'bulan'; muat(); }
  };
})();
