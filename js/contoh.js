/* Contoh soal terpandu untuk guru: berjalan di halaman ASLI dengan MURID CONTOH (bukan murid sungguhan).
 * Alur: soal -> tombol yang harus ditekan disorot satu per satu -> "contoh lain" (sampai 10) atau "coba sendiri".
 * Data contoh disuapkan ke js/mode-trial.js lewat data(); selama latihan tidak ada yang terkirim ke database.
 * Menambah soal: tambah baris di SOAL. Dimuat setelah mode-trial.js dan sebelum halaman mengambil data. */
(function () {
  'use strict';
  var HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  var MENIT = { silver: 10, gold: 20, platinum: 30 }, KJ = [1, 2, 3, 4, 5], AP = [6, 7];
  var CEPAT = ['Subuh', 'Pagi', 'Siang', 'Sore', 'Malam'];
  var KH = { H: 'Hadir', I: 'Izin', S: 'Sakit', A: 'Alpa', G: 'Guru izin' };
  var LABEL = { target: 'Target periode ini', level_awal: 'Level awal', catatan: 'Catatan guru', predikat: 'Predikat' };
  var ASPEK = [['n_kelancaran', 'Kelancaran'], ['n_makhraj', 'Makhraj'], ['n_tajwid', 'Tajwid'], ['n_adab', 'Adab & fokus']];
  var FULAN = 'Ustadz Fulan', FULANAH = 'Ustadzah Fulanah';

  /* hari = daftar hari; jam = satu jam untuk semua hari, atau {hari: jam} bila berbeda. */
  var SOAL = {
    waktu: [
      { g: FULAN, m: 'Hasan', k: 'gold', hari: KJ, jam: '19:00' },
      { g: FULANAH, m: 'Aisyah', k: 'silver', hari: AP, jam: '08:00' },
      { g: FULAN, m: 'Umar', k: 'platinum', hari: KJ, jam: '05:00' },
      { g: FULANAH, m: 'Khadijah', k: 'gold', hari: KJ, jam: '20:30' },
      { g: FULAN, m: 'Zaid', k: 'silver', hari: [1, 3, 5], jam: '16:00' },
      { g: FULANAH, m: 'Maryam', k: 'platinum', hari: AP, jam: '09:15' },
      { g: FULAN, m: 'Bilal', k: 'gold', hari: [2, 4], jam: '18:45' },
      { g: FULANAH, m: 'Fatimah', k: 'silver', hari: KJ, jam: '13:10' },
      { g: FULAN, m: 'Ali', k: 'platinum', hari: [1, 6], jam: { 1: '19:00', 6: '08:00' } },
      { g: FULANAH, m: 'Hafshah', k: 'gold', hari: [2, 4], jam: { 2: '17:00', 4: '20:00' } }
    ],
    ubah: [
      { g: FULAN, m: 'Hasan', k: 'gold', dari: KJ, jamDari: '16:00', hari: KJ, jam: '19:00' },
      { g: FULANAH, m: 'Aisyah', k: 'silver', dari: KJ, jamDari: '19:00', hari: KJ, jam: '20:30' },
      { g: FULAN, m: 'Umar', k: 'platinum', dari: [6], jamDari: '08:00', hari: [7], jam: '08:00' },
      { g: FULANAH, m: 'Khadijah', k: 'gold', dari: [1, 3], jamDari: '17:00', hari: [2, 4], jam: '17:00' },
      { g: FULAN, m: 'Zaid', k: 'silver', dari: [1, 3], jamDari: '16:00', hari: [1, 3, 5], jam: '16:00' },
      { g: FULANAH, m: 'Maryam', k: 'gold', dari: KJ, jamDari: '20:00', hari: KJ, jam: '20:15' },
      { g: FULAN, m: 'Bilal', k: 'platinum', dari: KJ, jamDari: '19:00', hari: AP, jam: '09:00' },
      { g: FULANAH, m: 'Fatimah', k: 'silver', dari: AP, jamDari: '08:00', hari: [6], jam: '08:00' },
      { g: FULAN, m: 'Ali', k: 'platinum', dari: KJ, jamDari: '05:00', hari: KJ, jam: '05:30' },
      { g: FULANAH, m: 'Hafshah', k: 'gold', dari: [2, 4], jamDari: '18:00', hari: [2, 4, 6], jam: '19:00' }
    ],
    /* cepat = nomor tombol "Tambah cepat"; tanpa itu memakai "Tambah jam lain". hari[0] = hari yang dibuka, sisanya disalin. */
    jam: [
      { g: FULAN, hari: [1], a: '19:00', b: '21:00', cepat: 4 },
      { g: FULANAH, hari: [2], a: '16:00', b: '18:00', cepat: 3 },
      { g: FULAN, hari: [3], a: '05:00', b: '06:00', cepat: 0 },
      { g: FULANAH, hari: [4], a: '19:00', b: '21:30' },
      { g: FULAN, hari: [5], a: '13:00', b: '15:00', cepat: 2 },
      { g: FULANAH, hari: [6], a: '08:00', b: '10:00', cepat: 1 },
      { g: FULAN, hari: [1], a: '20:00', b: '22:00' },
      { g: FULANAH, hari: [2], a: '09:00', b: '11:30' },
      { g: FULAN, hari: [1, 2, 3], a: '19:00', b: '21:00', cepat: 4 },
      { g: FULANAH, hari: [7, 6], a: '07:00', b: '09:00' }
    ],
    lapor: [
      { g: FULAN, m: 'Hasan', k: 'gold', p: 'Ziyadah', kh: 'H', surat: 'An-Naba', dari: '1', sampai: '10', n: [5, 4, 4, 5] },
      { g: FULANAH, m: 'Aisyah', k: 'silver', p: "Muroja'ah", kh: 'H', surat: 'An-Naziat', dari: '1', sampai: '20', n: [4, 4, 3, 5] },
      { g: FULAN, m: 'Umar', k: 'platinum', p: 'Tahsin', kh: 'H', surat: 'Al-Muthaffifin', dari: '1', sampai: '6', n: [3, 3, 3, 4] },
      { g: FULANAH, m: 'Khadijah', k: 'gold', p: 'Ziyadah', kh: 'I', cat: 'Acara keluarga' },
      { g: FULAN, m: 'Zaid', k: 'silver', p: 'Ziyadah', kh: 'S', cat: 'Demam' },
      { g: FULANAH, m: 'Maryam', k: 'platinum', p: 'Ziyadah', kh: 'H', surat: 'Abasa', dari: '11', sampai: '20', n: [5, 5, 4, 5] },
      { g: FULAN, m: 'Bilal', k: 'gold', p: 'Tahsin', kh: 'A', cat: 'Tidak ada kabar' },
      { g: FULANAH, m: 'Fatimah', k: 'silver', p: 'Ziyadah', kh: 'G', cat: 'Ustadzah sakit' },
      { g: FULAN, m: 'Ali', k: 'platinum', p: 'Ziyadah', kh: 'H', surat: 'Al-Mulk', dari: '1', sampai: '5', n: [4, 4, 4, 4], pr: 'Al-Mulk ayat 6' },
      { g: FULANAH, m: 'Hafshah', k: 'gold', p: "Muroja'ah", kh: 'H', surat: 'Ar-Rahman', dari: '1', sampai: '13', n: [5, 4, 5, 5], pr: 'Lancarkan ayat 1' }
    ],
    catatan: [
      { g: FULAN, m: 'Hasan', k: 'gold', isi: { target: 'Selesai juz 30' } },
      { g: FULANAH, m: 'Aisyah', k: 'silver', isi: { level_awal: 'Iqro 4' } },
      { g: FULAN, m: 'Umar', k: 'platinum', isi: { catatan: 'Perlu latihan makhraj' } },
      { g: FULANAH, m: 'Khadijah', k: 'gold', isi: { target: 'Hafal Al-Mulk' } },
      { g: FULAN, m: 'Zaid', k: 'silver', isi: { predikat: 'Jayyid' } },
      { g: FULANAH, m: 'Maryam', k: 'platinum', isi: { level_awal: 'Juz 30', target: 'Juz 29' } },
      { g: FULAN, m: 'Bilal', k: 'gold', isi: { catatan: 'Lebih fokus pagi hari' } },
      { g: FULANAH, m: 'Fatimah', k: 'silver', isi: { target: 'Lancar Iqro 6', catatan: 'Sering salah panjang pendek' } },
      { g: FULAN, m: 'Ali', k: 'platinum', isi: { predikat: 'Mumtaz', catatan: 'Hafalan lancar' } },
      { g: FULANAH, m: 'Hafshah', k: 'gold', isi: { level_awal: 'Juz 1', target: 'Juz 2', catatan: 'Ulangi juz 1' } }
    ]
  };
  var MISI = [
    { id: 'waktu', judul: 'Isi jam belajar murid', ket: 'Untuk murid yang belum punya jam.', aksi: 'guru_atur_jadwal' },
    { id: 'ubah', judul: 'Ganti jam belajar murid', ket: 'Untuk murid yang pindah hari atau jam.', aksi: 'guru_atur_jadwal' },
    { id: 'lapor', judul: 'Lapor sesi', ket: 'Mencatat kehadiran dan setoran setelah mengajar.', aksi: 'guru_sesi_lengkap' },
    { id: 'jam', judul: 'Isi jam kosong', ket: 'Memberi tahu kapan Anda siap menerima murid baru.', aksi: 'guru_set_jam_kosong' },
    { id: 'catatan', judul: 'Isi catatan murid', ket: 'Target, level awal, predikat, dan catatan guru.', aksi: 'guru_kelas_ubah' }
  ];
  function misi(id) { return MISI.filter(function (x) { return x.id === id; })[0]; }

  /* ---------- Bantu ---------- */
  function T() { return window.MTO_TRIAL; }
  function baca() { try { return JSON.parse(sessionStorage.getItem('mto_contoh')) || null; } catch (e) { return null; } }
  function tulis(v) { try { if (v) sessionStorage.setItem('mto_contoh', JSON.stringify(v)); else sessionStorage.removeItem('mto_contoh'); } catch (e) { /* abaikan */ } }
  function soal(s) { return s && SOAL[s.m] && SOAL[s.m][s.n]; }
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function tombol(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', klik); return b; }
  /* "Pilih **19**" -> 19 dicetak tebal. */
  function tebal(wadah, teks) { wadah.textContent = ''; String(teks).split('**').forEach(function (t, i) { wadah.appendChild(i % 2 ? el('b', '', t) : document.createTextNode(t)); }); }
  function titik(j) { return j.replace(':', '.'); }
  function tambahMenit(j, n) { var p = j.split(':'), t = +p[0] * 60 + +p[1] + n; return ('0' + Math.floor(t / 60)).slice(-2) + '.' + ('0' + t % 60).slice(-2); }
  function sama(a, b) { return a.join() === b.join(); }
  function namaHari(h) { return sama(h, KJ) ? 'Senin sampai Jumat' : h.map(function (x) { return HARI[x]; }).join(' dan ').replace(/ dan (?=.* dan )/g, ', '); }
  function jamDi(x, h) { return typeof x.jam === 'string' ? x.jam : x.jam[h]; }
  function rentang(x, h) { return titik(jamDi(x, h)) + ' sampai ' + tambahMenit(jamDi(x, h), MENIT[x.k]); }
  function waktuTeks(x) { return typeof x.jam === 'string' ? namaHari(x.hari) + ', jam ' + rentang(x) : x.hari.map(function (h) { return HARI[h] + ' jam ' + rentang(x, h); }).join(', '); }
  function murid(x) { return x.m + ' (contoh)'; }
  function polos(t) { return String(t == null ? '' : t).toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  function terlihat(e) { if (!e || !e.isConnected) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }

  /* ---------- Cerita dan daftar isian ---------- */
  function cerita(id, x) {
    if (id === 'waktu') return x.g + ' punya murid baru bernama ' + x.m + '. ' + x.m + ' bisa belajar ' + waktuTeks(x) + '. Isi jam belajarnya.';
    if (id === 'ubah') return x.m + ', murid ' + x.g + ', tadinya belajar ' + namaHari(x.dari) + ' jam ' + titik(x.jamDari) + '. Sekarang ' + x.m + ' minta ' + waktuTeks(x) + '. Ganti jadwalnya.';
    if (id === 'jam') return x.g + ' punya waktu kosong hari ' + namaHari(x.hari) + ', jam ' + titik(x.a) + ' sampai ' + titik(x.b) + ', dan siap menerima murid baru. Isi jam kosongnya.';
    if (id === 'catatan') return x.g + ' ingin mencatat data ' + x.m + '. Isi catatannya.';
    if (x.kh === 'H') return x.g + ' baru selesai mengajar ' + x.m + '. ' + x.m + ' hadir dan menyetor surat ' + x.surat + ' ayat ' + x.dari + ' sampai ' + x.sampai + '. Laporkan sesinya.';
    return x.kh === 'G' ? x.g + ' tidak bisa mengajar ' + x.m + ' hari ini. Laporkan sebagai Guru izin.' : 'Hari ini ' + x.m + ', murid ' + x.g + ', tidak ikut belajar. Laporkan sesinya.';
  }
  function isian(id, x) {
    if (id === 'waktu' || id === 'ubah') return [['Murid', murid(x)]].concat(typeof x.jam === 'string' ? [['Hari', namaHari(x.hari)], ['Jam mulai', titik(x.jam)]] : x.hari.map(function (h) { return [HARI[h], titik(x.jam[h])]; }));
    if (id === 'jam') return [['Hari', namaHari(x.hari)], ['Mulai', titik(x.a)], ['Selesai', titik(x.b)]];
    if (id === 'catatan') return [['Murid', murid(x)]].concat(Object.keys(x.isi).map(function (f) { return [LABEL[f], x.isi[f]]; }));
    var r = [['Murid', murid(x)], ['Kehadiran', KH[x.kh]]];
    if (x.kh !== 'H') return r.concat([['Keterangan', x.cat]]);
    r.push(['Surat', x.surat], ['Ayat', x.dari + ' sampai ' + x.sampai], ['Penilaian', ASPEK.map(function (a, i) { return a[1] + ' ' + x.n[i]; }).join(', ')]);
    if (x.pr) r.push(['PR berikutnya', x.pr]);
    return r;
  }

  /* ---------- Kunci jawaban: null = benar, teks = yang belum sama ---------- */
  function periksa(id, x, rec) {
    var a = (rec[rec.length - 1] || {}).a || {}, d = a.p_data || {};
    if (id === 'waktu' || id === 'ubah') {
      if (polos(a.p_peserta) !== polos(emailMurid)) return 'Murid yang dipilih belum benar. Yang diminta: ' + murid(x) + '.';
      var s = (a.p_sesi || []).slice().sort(function (p, q) { return p.hari - q.hari; });
      var ok = sama(s.map(function (v) { return v.hari + '=' + v.jam; }), x.hari.slice().sort().map(function (h) { return h + '=' + jamDi(x, h); }));
      return ok ? null : 'Anda mengisi: ' + s.map(function (v) { return HARI[v.hari] + ' ' + titik(v.jam); }).join(', ') + '. Yang diminta: ' + x.hari.map(function (h) { return HARI[h] + ' ' + titik(jamDi(x, h)); }).join(', ') + '.';
    }
    if (id === 'jam') {
      var per = {}; rec.forEach(function (r) { per[r.a.p_hari] = (r.a.p_rentang || []).map(function (v) { return v.mulai + '-' + v.selesai; }).join(); });
      var benar = Object.keys(per).length === x.hari.length && x.hari.every(function (h) { return per[h] === x.a + '-' + x.b; });
      return benar ? null : 'Anda mengisi: ' + (Object.keys(per).map(function (h) { return HARI[h] + ' ' + (per[h].replace(/:/g, '.') || 'tanpa jam'); }).join('; ')) + '. Yang diminta: ' + namaHari(x.hari) + ' ' + titik(x.a) + '-' + titik(x.b) + '.';
    }
    if (a.p_kelas_id !== ID_KELAS) return 'Murid yang dipilih belum benar. Yang diminta: ' + murid(x) + '.';
    var mau = {}, salah = [];
    if (id === 'catatan') Object.keys(x.isi).forEach(function (f) { mau[f] = [LABEL[f], x.isi[f]]; });
    else {
      if (a.p_kehadiran !== x.kh) return 'Kehadiran yang diminta: ' + KH[x.kh] + '. Yang terpilih: ' + (KH[a.p_kehadiran] || '-') + '.';
      if (x.kh !== 'H') mau.catatan_perbaikan = ['Keterangan', x.cat];
      else {
        mau = { surat: ['Surat', x.surat], ayat_dari: ['Ayat dari', x.dari], ayat_sampai: ['Ayat sampai', x.sampai] };
        ASPEK.forEach(function (p, i) { mau[p[0]] = [p[1], x.n[i]]; });
        if (x.pr) mau.target_pr = ['Target / PR', x.pr];
      }
    }
    Object.keys(mau).forEach(function (f) { if (polos(d[f]) !== polos(mau[f][1])) salah.push(mau[f][0] + ' seharusnya ' + mau[f][1] + (d[f] ? ', terisi ' + d[f] : ', masih kosong')); });
    return salah.length ? salah.join('. ') + '.' : null;
  }

  /* ---------- Data murid contoh, bentuknya sama dengan jawaban database ---------- */
  var ID_KELAS = -1, emailMurid = 'murid@contoh.invalid', LAIN = 'lain@contoh.invalid';
  function data(fn, args) {
    var s = baca(), x = soal(s);
    if (!x || !T() || !T().latihan()) return null;
    var id = s.m, ubah = id === 'ubah', adaJam = id !== 'waktu';
    var sesi = (ubah ? x.dari : [1, 3]).map(function (h) { return { hari: h, jam: ubah ? x.jamDari : '15:00' }; });
    var kelas = { kelas_id: ID_KELAS, status: 'aktif', periode: 'Contoh', program: x.p || 'Ziyadah', kelas: x.k, sesi: 0, h: 0, i: 0, s: 0, a: 0, g: 0, catatan_sesi: [] };
    if (fn === 'guru_kelas_saya') {
      var aktif = [{ email: LAIN, nama: 'Salman (contoh)', jadwal_pasti: true, sesi: [{ hari: 7, jam: '22:00' }], pertemuan: 0, kelas: { kelas_id: -2, status: 'aktif', periode: 'Contoh', program: 'Tahsin', kelas: 'silver' } }];
      if (x.m) aktif.unshift({ email: emailMurid, nama: murid(x), jadwal_pasti: adaJam, sesi: adaJam ? sesi : [], pertemuan: 0, kelas: kelas });
      return { guru: { email: 'guru@contoh.invalid', nama: x.g }, periode: 'Contoh', aktif: aktif, lama: [] };
    }
    if (fn === 'guru_jadwal_mingguan') {
      var js = [{ hari: 7, jam: '22:00', menit: 10, peserta_email: LAIN, nama: 'Salman (contoh)', kelas: 'silver' }];
      if (x.m && adaJam) js = js.concat(sesi.map(function (v) { return { hari: v.hari, jam: v.jam, menit: MENIT[x.k], peserta_email: emailMurid, nama: murid(x), kelas: x.k }; }));
      return { kapasitas_menit: 420, terisi_menit: 0, sesi: js, kosong: [], log: [], menunggu: id === 'waktu' ? [{ email: emailMurid, nama: murid(x), kelas: x.k }] : [] };
    }
    if (fn === 'guru_kelas_detail' && args && args.p_peserta === LAIN) return { email: LAIN, nama: 'Salman (contoh)', wa: '', jadwal_pasti: true, sesi: [{ hari: 7, jam: '22:00' }], riwayat: [{ kelas_id: -2, status: 'aktif', periode: 'Contoh', program: 'Tahsin', kelas: 'silver', catatan_sesi: [] }] };
    if (fn === 'guru_kelas_detail') return { email: emailMurid, nama: murid(x), wa: '', jadwal_pasti: true, sesi: sesi, riwayat: [kelas] };
    return null;
  }

  /* ---------- Langkah: s = unsur yang ditekan, ok = sudah benar?, t = perintah, mau = nilai yang diminta ---------- */
  function q(s) { return document.querySelector(s); }
  function panel(s) { return q('dialog.gk-panel[open] ' + s); }
  function kartu(x) { return [].filter.call(document.querySelectorAll('#gkApp .gk-kartu'), function (c) { return c.querySelector('.gk-nama b').textContent === murid(x); })[0]; }
  function tab(nama, label) { return { s: function () { return q('.gk-seg [data-tab="' + nama + '"]'); }, t: 'Tekan tulisan **' + label + '**.', ok: function () { return !!panel('form') || (q('.gk-seg [data-tab="' + nama + '"]') || { getAttribute: function () {} }).getAttribute('aria-selected') === 'true'; } }; }
  function dariKartu(x, aksi, label, siap) { return { s: function () { var c = kartu(x); return c && c.querySelector('[data-aksi="' + aksi + '"]'); }, t: 'Cari nama **' + murid(x) + '**, lalu tekan **' + label + '**.', ok: function () { return !!panel(siap); } }; }
  function nilai(sel, mau, t, tulisan) { return { s: function () { return panel(sel); }, t: t, mau: mau, ketik: !!tulisan, ok: function () { var e = panel(sel); return !!e && (tulisan ? polos(e.value) === polos(mau) : e.value === mau); } }; }
  function radio(nama, v, t) { return { s: function () { var e = panel('[name="' + nama + '"][value="' + v + '"]'); return e && e.closest('label'); }, t: t, ok: function () { var e = panel('[name="' + nama + '"][value="' + v + '"]'); return !!e && e.checked; } }; }
  function simpan(label, t) { return { s: function () { return panel('[type="submit"]'); }, t: (t ? t + ' ' : '') + 'Terakhir, tekan **' + label + '**.', ok: function () { return false; }, akhir: true }; }
  function tekan(h) { var b = panel('.gk-aw-hari [data-h="' + h + '"]'); return !!b && b.getAttribute('aria-pressed') === 'true'; }

  function langkahWaktu(x) {
    var a = [], paket = sama(x.hari, KJ) ? 'Senin–Jumat' : (sama(x.hari, AP) ? 'Sabtu–Minggu' : ''), beda = typeof x.jam !== 'string';
    if (paket) a.push({ s: function () { return panel('[data-paket="' + x.hari.join() + '"]'); }, t: 'Hari belajarnya ' + namaHari(x.hari) + '. Tekan **' + paket + '**.', ok: function () { return !!panel('.gk-aw-hari') && [1, 2, 3, 4, 5, 6, 7].every(function (h) { return tekan(h) === (x.hari.indexOf(h) >= 0); }); } });
    else {
      x.hari.forEach(function (h) { a.push({ s: function () { return panel('.gk-aw-hari [data-h="' + h + '"]'); }, t: 'Tekan hari **' + HARI[h].slice(0, 3) + '** (' + HARI[h] + ').', ok: function () { return tekan(h); } }); });
      [1, 2, 3, 4, 5, 6, 7].forEach(function (h) { if (x.hari.indexOf(h) < 0) a.push({ s: function () { return panel('.gk-aw-hari [data-h="' + h + '"]'); }, t: HARI[h] + ' tidak dipakai. Tekan **' + HARI[h].slice(0, 3) + '** supaya tidak terpilih.', ok: function () { return !!panel('.gk-aw-hari') && !tekan(h); } }); });
    }
    a.push({
      s: function () { var c = panel('[data-beda]'); return c && c.closest('label'); }, t: beda ? 'Jam tiap harinya tidak sama. Centang **Jam berbeda tiap hari**.' : 'Jamnya sama setiap hari. Hilangkan centang **Jam berbeda tiap hari**.',
      ok: function () { var c = panel('[data-beda]'); return !!panel('.gk-aw-hari') && (c ? c.checked === beda : !beda); }
    });
    (beda ? x.hari : ['s']).forEach(function (h) {
      var j = jamDi(x, h).split(':'), w = '.gk-aw-jam[data-k="' + h + '"] select:nth-of-type(', un = beda ? ' untuk ' + HARI[h] : '';
      a.push(nilai(w + '1)', j[0], 'Tekan kotak **jam**' + un + ', lalu pilih angka **' + j[0] + '**.'), nilai(w + '2)', j[1], 'Tekan kotak **menit**' + un + ', lalu pilih angka **' + j[1] + '**.'));
    });
    a.push(simpan('Simpan', 'Sudah benar: ' + waktuTeks(x) + '.'));
    return a;
  }
  function langkah(id, x) {
    if (id === 'waktu') return [tab('jadwal', 'Jadwal'), { s: function () { return q('#gkApp [aria-label="Isi jam ' + murid(x) + '"]'); }, t: 'Ini daftar murid yang belum punya jam. Di sebelah nama **' + murid(x) + '**, tekan **Isi jam**.', ok: function () { return !!panel('.gk-aw-hari'); } }].concat(langkahWaktu(x));
    if (id === 'ubah') return [tab('aktif', 'Murid aktif'), dariKartu(x, 'waktu', 'Ubah waktu', '.gk-aw-hari')].concat(langkahWaktu(x));
    if (id === 'catatan') return [tab('aktif', 'Murid aktif'), dariKartu(x, 'edit', 'Catatan', '.gk-form-edit [name="target"]')].concat(Object.keys(x.isi).map(function (f) {
      return f === 'predikat' ? nilai('.gk-form-edit [name="predikat"]', x.isi[f], 'Tekan kotak **Predikat**, lalu pilih **' + x.isi[f] + '**.')
        : nilai('.gk-form-edit [name="' + f + '"]', x.isi[f], 'Tekan kotak **' + LABEL[f] + '**, lalu ketik: **' + x.isi[f] + '**', true);
    }), [simpan('Simpan perubahan')]);
    if (id === 'jam') {
      var h0 = x.hari[0], brs = '.gk-rentang-baris:last-child label:nth-of-type(', adaBaris = function () { return !!panel('.gk-rentang-baris'); };
      var a = [tab('jadwal', 'Jadwal'),
        { s: function () { return q('#gkApp .gk-hari-tab button:nth-child(' + h0 + ')'); }, t: 'Pilih hari. Tekan **' + HARI[h0].slice(0, 3) + '** (' + HARI[h0] + ').', ok: function () { var b = q('#gkApp .gk-hari-tab button:nth-child(' + h0 + ')'); return !!b && b.getAttribute('aria-selected') === 'true'; } },
        { s: function () { return q('#gkApp .gk-hari-kepala .gk-tulis'); }, t: 'Tekan **Atur jam kosong**.', ok: function () { return !!panel('.gk-rentang'); } }];
      if (x.cepat != null) a.push({ s: function () { return panel('[data-cepat="' + x.cepat + '"]'); }, t: 'Jam ' + titik(x.a) + ' sampai ' + titik(x.b) + ' sudah ada tombolnya. Tekan **+ ' + CEPAT[x.cepat] + '**.', ok: adaBaris });
      else a.push({ s: function () { return panel('[data-tambah]'); }, t: 'Tekan **+ Tambah jam lain**.', ok: adaBaris });
      a.push(nilai(brs + '1) select', x.a, 'Tekan kotak **Mulai**, lalu pilih **' + titik(x.a) + '**.'), nilai(brs + '2) select', x.b, 'Tekan kotak **Selesai**, lalu pilih **' + titik(x.b) + '**.'));
      x.hari.slice(1).forEach(function (h) { a.push({ s: function () { return panel('.gk-salin-hari [data-hari="' + h + '"]'); }, t: 'Hari ' + HARI[h] + ' jamnya sama. Tekan **' + HARI[h].slice(0, 3) + '** supaya ikut terisi.', ok: function () { var b = panel('.gk-salin-hari [data-hari="' + h + '"]'); return !!b && b.getAttribute('aria-pressed') === 'true'; } }); });
      return a.concat([simpan('Simpan')]);
    }
    var l = [tab('aktif', 'Murid aktif'), dariKartu(x, 'lapor', 'Lapor sesi', '.gk-form-sesi'), radio('kehadiran', x.kh, 'Tekan **' + KH[x.kh] + '**.')];
    if (x.kh !== 'H') return l.concat([nilai('[name="catatan_perbaikan"]', x.cat, 'Tekan kotak **Keterangan**, lalu ketik alasannya: **' + x.cat + '**', true), simpan('Simpan jurnal')]);
    l.push(nilai('[name="surat"]', x.surat, x.m + ' hadir, jadi pilihan **Hadir** dibiarkan. Tekan kotak **Surat**, lalu cari dan pilih **' + x.surat + '**.'),
      nilai('[name="ayat_dari"]', x.dari, 'Tekan kotak **Ayat dari**, lalu ketik **' + x.dari + '**', true), nilai('[name="ayat_sampai"]', x.sampai, 'Tekan kotak **Ayat sampai**, lalu ketik **' + x.sampai + '**', true));
    ASPEK.forEach(function (p, i) { l.push(radio(p[0], x.n[i], 'Beri nilai **' + p[1] + '**. Tekan angka **' + x.n[i] + '**.' + (i ? '' : ' Angka 5 paling bagus.'))); });
    if (x.pr) l.push(nilai('[name="target_pr"]', x.pr, 'Tekan kotak **Target / PR**, lalu ketik: **' + x.pr + '**', true));
    return l.concat([simpan('Simpan jurnal')]);
  }

  /* ---------- Lapisan pemandu ---------- */
  var jalan = null, dlgAktif = null; /* jalan = {s, x, daftar, i, ...} */
  function hentikan() {
    if (jalan) { clearInterval(jalan.jam); jalan.lapis.remove(); window.removeEventListener('scroll', letak, true); window.removeEventListener('resize', letak); }
    jalan = null; document.body.classList.remove('mto-contoh', 'mto-mandiri');
  }
  function buatLapis(s, x, mandiri) {
    var lapis = el('div', 'ct' + (mandiri ? ' ct-mandiri' : '')), kt = el('div', 'ct-kartu');
    jalan = { s: s, x: x, lapis: lapis, kartu: kt, mandiri: mandiri, daftar: langkah(s.m, x), i: 0, no: 0 };
    lapis.appendChild(kt);
    document.body.classList.add('mto-contoh');
    document.body.classList.toggle('mto-mandiri', mandiri);
  }
  /* Lapisan harus berada di dalam dialog yang terbuka; di luar dialog tombolnya tidak bisa ditekan. */
  function tempel() {
    var d = document.querySelectorAll('dialog[open]'), induk = d[d.length - 1] || document.body;
    if (jalan.lapis.parentNode !== induk) induk.appendChild(jalan.lapis);
  }
  function mulaiPandu(s, x) {
    hentikan(); buatLapis(s, x, false);
    var J = jalan, kt = J.kartu;
    J.tutup = [0, 1, 2, 3].map(function () { var d = el('div', 'ct-tutup'); d.addEventListener('click', function () { salah('Bukan di situ. Tekan yang bergaris kuning.'); }); J.lapis.insertBefore(d, kt); return d; });
    J.cincin = el('div', 'ct-cincin'); J.jari = el('div', 'ct-jari', '👆'); J.lapis.insertBefore(J.cincin, kt); J.lapis.insertBefore(J.jari, kt);
    J.atas = el('p', 'ct-atas'); J.teks = el('p', 'ct-teks'); J.salah = el('p', 'ct-salah'); J.salah.hidden = true;
    J.teks.setAttribute('aria-live', 'polite'); J.salah.setAttribute('role', 'alert');
    J.ketik = tombol('ct-ketik', 'Ketikkan untuk saya', function () {
      var l = J.daftar[J.i], e = l && l.s(); if (!e) return;
      e.value = l.mau; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); J.isiAt = 0;
    });
    var aksi = el('div', 'ct-aksi');
    aksi.append(tombol('ct-kecil', 'Lihat soal', function () { bukaSoal(s, true); }), J.ketik, tombol('ct-kecil', 'Keluar', keluar));
    kt.append(J.atas, J.teks, J.salah, aksi);
    window.addEventListener('scroll', letak, true); window.addEventListener('resize', letak);
    masuk(0); J.jam = setInterval(detak, 150); detak();
  }
  function salah(t) { if (!jalan || jalan.mandiri) return; jalan.salah.textContent = t || ''; jalan.salah.hidden = !t; if (t) letak(); }
  function masuk(i) {
    var J = jalan; J.i = i; J.sejak = Date.now(); J.awal = undefined; J.gulir = null; J.baru = true; J.isiAt = 0; J.nilaiLalu = undefined; J.tempat = ''; J.lapis.classList.add('ct-sembunyi'); salah('');
  }
  function detak() {
    var J = jalan; if (!J || J.mandiri || J.selesai) return;
    if (dlgAktif) return;
    tempel();
    var l = J.daftar[J.i], e = l.s();
    if (e && J.awal === undefined) J.awal = e.value || '';
    if (e && l.mau != null && e.value !== J.nilaiLalu) { J.nilaiLalu = e.value; if (!J.baru) J.isiAt = Date.now(); }
    if (l.ok()) {
      /* Ketikan: tunggu berhenti sebentar, supaya "10" tidak dianggap selesai di angka "1". */
      if (l.ketik && Date.now() - J.isiAt < 900) return;
      if (l.ketik && document.activeElement === e) e.blur();
      if (J.i + 1 < J.daftar.length) { masuk(J.i + 1); detak(); }
      return;
    }
    if (l.mau != null && e && e.value && e.value !== J.awal && (!l.ketik || Date.now() - J.isiAt > 2500)) salah((l.ketik ? 'Tertulis "' : 'Terpilih "') + titik(e.value) + '". Yang diminta "' + titik(l.mau) + '". Coba lagi.');
    if (!terlihat(e)) {
      J.lapis.classList.add('ct-sembunyi');
      if (Date.now() - J.sejak > 6000) { bukaSoal(J.s); return; } /* tersesat (panel ditutup, dsb.): mulai lagi dari soal */
      return;
    }
    if (J.baru) {
      J.baru = false; J.no++;
      J.atas.textContent = 'Contoh ' + (J.s.n + 1) + ' · Langkah ' + J.no; tebal(J.teks, l.t); J.ketik.hidden = !l.ketik;
    }
    J.sejak = Date.now();
    var kr = e.getBoundingClientRect();
    if (J.gulir !== e || kr.bottom < 10 || kr.top > window.innerHeight - 10) { J.gulir = e; e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); }
    /* Panel yang baru dibuka masih bergerak: sorotan baru tampil setelah tombolnya diam. */
    var r = e.getBoundingClientRect(), tempat = Math.round(r.left) + ',' + Math.round(r.top), diam = tempat === J.tempat && !bergerak();
    J.tempat = tempat;
    if (!diam && J.lapis.classList.contains('ct-sembunyi')) return;
    J.lapis.classList.remove('ct-sembunyi');
    letak();
  }
  function bergerak() {
    var d = dialogInduk(); return !!d && !!d.getAnimations && d.getAnimations().some(function (a) { return a.playState === 'running'; });
  }
  function dialogInduk() { var i = jalan && jalan.lapis.parentNode; return i && i.tagName === 'DIALOG' ? i : null; }
  function letak() {
    var J = jalan; if (!J || J.mandiri || !J.cincin) return;
    var e = J.daftar[J.i].s(); if (!terlihat(e)) return;
    var v = window.visualViewport, W = window.innerWidth, H = window.innerHeight, atas = v ? v.offsetTop : 0, tinggi = v ? v.height : H;
    var r = e.getBoundingClientRect(), a = Math.max(0, r.top - 5), b = Math.min(H, r.bottom + 5), ki = Math.max(0, r.left - 5), ka = Math.min(W, r.right + 5);
    function kotak(d, x, y, w, h) { d.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + Math.max(0, w) + 'px;height:' + Math.max(0, h) + 'px'; }
    kotak(J.tutup[0], 0, 0, W, a); kotak(J.tutup[1], 0, b, W, H - b); kotak(J.tutup[2], 0, a, ki, b - a); kotak(J.tutup[3], ka, a, W - ka, b - a);
    kotak(J.cincin, ki, a, ka - ki, b - a);
    J.jari.style.left = Math.min(W - 40, (ki + ka) / 2 - 6) + 'px'; J.jari.style.top = (b - 14) + 'px';
    var k = J.kartu.getBoundingClientRect(), bawah = b + 30, naik = a - k.height - 14, dasar = atas + tinggi;
    var y = bawah + k.height <= dasar - 8 ? bawah : (naik >= atas + 8 ? naik : (a - atas > dasar - b ? atas + 8 : dasar - k.height - 8));
    J.kartu.style.top = y + 'px'; J.kartu.style.left = Math.min(Math.max(12, (ki + ka) / 2 - k.width / 2), W - k.width - 12) + 'px';
  }

  /* ---------- Coba sendiri: hanya soal di atas layar, tanpa sorotan ---------- */
  function mulaiSendiri(s, x) {
    hentikan(); buatLapis(s, x, true);
    var kt = jalan.kartu, p = el('p', 'ct-teks'), aksi = el('div', 'ct-aksi');
    tebal(p, isian(s.m, x).map(function (v) { return v[0] + ': **' + v[1] + '**'; }).join(' · '));
    aksi.append(tombol('ct-ketik', 'Bantu saya', function () { hentikan(); siapkan({ m: s.m, n: s.n }, x); }), tombol('ct-kecil', 'Lihat soal', function () { bukaSoal(s, true); }), tombol('ct-kecil', 'Keluar', keluar));
    kt.append(el('p', 'ct-atas', 'Coba sendiri: ' + misi(s.m).judul), p, aksi);
    tempel(); jalan.jam = setInterval(function () { if (jalan && !dlgAktif) tempel(); }, 150);
  }

  /* ---------- Layar soal dan hasil ---------- */
  function tutupDialog() { if (dlgAktif) { var d = dlgAktif; dlgAktif = null; if (d.open) d.close(); d.remove(); } }
  function layar(judul, isi, tbl, saatBatal) {
    tutupDialog();
    var d = el('dialog', 'tur-misi ct-layar'), w = el('div', 'tur-misi-isi'), h = el('h2', '', judul);
    w.appendChild(h); isi.concat(tbl).forEach(function (n) { if (n) w.appendChild(n); });
    d.setAttribute('aria-label', judul); d.appendChild(w); document.body.appendChild(d); dlgAktif = d;
    d.addEventListener('cancel', function (e) { e.preventDefault(); if (saatBatal) saatBatal(); });
    d.showModal();
  }
  function tabel(id, x) {
    var dl = el('dl', 'ct-isian');
    isian(id, x).forEach(function (v) { var r = el('div'); r.append(el('dt', '', v[0]), el('dd', '', v[1])); dl.appendChild(r); });
    return dl;
  }
  function bukaSoal(s, sedang) {
    var x = soal(s); if (!x) { keluar(); return; }
    if (!sedang) hentikan();
    layar((s.sendiri ? 'Coba sendiri' : 'Contoh ' + (s.n + 1) + ' dari ' + SOAL[s.m].length), [
      el('p', 'tur-misi-ket', misi(s.m).judul), el('p', 'ct-cerita', cerita(s.m, x)), el('b', 'ct-sub', 'Yang harus diisi'), tabel(s.m, x),
      sedang ? null : el('p', 'tur-misi-ket', s.sendiri ? 'Kali ini tanpa penunjuk. Kalau bingung, tekan "Bantu saya".' : 'Nanti tombol yang harus ditekan diberi garis kuning. Ikuti satu per satu. Ini murid contoh, jadi tidak ada data asli yang berubah.')
    ], sedang ? [tombol('tur-lanjut', 'Lanjutkan', tutupDialog)] : [
      tombol('tur-lanjut', s.sendiri ? 'Mulai' : 'Mulai, tunjukkan caranya', function () { siapkan(s, x); }), tombol('tur-lewati', 'Keluar latihan', keluar)
    ], sedang ? tutupDialog : keluar);
  }
  /* Bersihkan hasil soal sebelumnya, muat murid contoh, lalu mulai saat kartunya sudah tampil. */
  var menyiapkan = false;
  function siapkan(s, x) {
    menyiapkan = true; tutupDialog();
    document.querySelectorAll('dialog.gk-panel[open]').forEach(function (d) { d.close(); });
    T().bersih(); tulis(s);
    var tb = q('.gk-seg [data-tab="aktif"]'); if (tb) tb.click(); /* kotak cari hanya ada di tab ini */
    var c = q('#gkApp .gk-cari'); if (c && c.value) { c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true })); }
    if (window.MTO_GURU_KELAS) window.MTO_GURU_KELAS.muat();
    var coba = 0, nama = x.m ? murid(x) : 'Salman (contoh)', tunggu = setInterval(function () {
      var siap = !!kartu({ m: nama.replace(' (contoh)', '') }) && (q('#gkApp .gk-daftar') || {}).childElementCount === (x.m ? 2 : 1);
      if (!siap && coba++ < 40) return;
      clearInterval(tunggu); menyiapkan = false;
      if (!siap) { layar('Contoh belum bisa dibuka', [el('p', 'ct-cerita', 'Periksa internet Anda, lalu coba lagi.')], [tombol('tur-lanjut', 'Coba lagi', function () { siapkan(s, x); }), tombol('tur-lewati', 'Keluar latihan', keluar)], keluar); return; }
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (s.sendiri) mulaiSendiri(s, x); else mulaiPandu(s, x);
    }, 150);
  }
  function tandaSelesai(id) { try { localStorage.setItem('mto_misi:guru:' + id, '1'); } catch (e) { /* abaikan */ } }
  function sudah(id) { try { return !!localStorage.getItem('mto_misi:guru:' + id); } catch (e) { return false; } }
  function lanjutKe(m, n, sendiri) { var s = { m: m, n: n }; if (sendiri) s.sendiri = 1; tulis(s); bukaSoal(s); }

  function hasil() {
    var J = jalan; if (!J || J.selesai) return;
    var M = misi(J.s.m), rec = T().daftar().filter(function (r) { return r.f === M.aksi; }).sort(function (a, b) { return a.w - b.w; });
    if (!rec.length) return;
    J.selesai = true;
    var s = J.s, x = J.x, beda = periksa(s.m, x, rec), jml = SOAL[s.m].length, brk = (s.n + 1) % jml, habis = s.n + 1 >= jml;
    hentikan();
    if (beda) {
      layar('Belum sama dengan soal', [el('p', 'ct-cerita', beda), el('p', 'tur-misi-ket', 'Tidak apa-apa, ini latihan. Tidak ada data asli yang berubah.')], [
        tombol('tur-lanjut', 'Tunjukkan caranya', function () { lanjutKe(s.m, s.n); }), tombol('tur-balik', 'Coba lagi sendiri', function () { lanjutKe(s.m, s.n, 1); }), tombol('tur-lewati', 'Keluar latihan', keluar)], keluar);
      return;
    }
    if (s.sendiri) {
      tandaSelesai(s.m);
      var lain = MISI.filter(function (m) { return !sudah(m.id); })[0];
      layar('Misi selesai ✓', [el('p', 'ct-cerita', 'Anda sudah bisa: ' + M.judul + '. Cara di data asli sama persis.')], [
        lain ? tombol('tur-lanjut', 'Misi berikutnya: ' + lain.judul, function () { lanjutKe(lain.id, 0); }) : el('p', 'tur-misi-ket', 'Semua misi sudah selesai.'),
        tombol('tur-balik', 'Latihan lagi (contoh ' + (brk + 1) + ')', function () { lanjutKe(s.m, brk); }), tombol(lain ? 'tur-lewati' : 'tur-lanjut', 'Selesai, kembali ke data asli', keluar)], keluar);
      return;
    }
    layar('Benar ✓', [el('p', 'ct-cerita', (habis ? 'Anda sudah mengerjakan ' + jml + ' contoh. ' : '') + 'Sudah paham caranya?')], [
      tombol('tur-lanjut', 'Sudah, saya coba sendiri', function () { lanjutKe(s.m, brk, 1); }),
      tombol('tur-balik', habis ? 'Belum, ulangi dari contoh 1' : 'Belum, beri contoh lain (' + (s.n + 2) + ' dari ' + jml + ')', function () { lanjutKe(s.m, brk); }),
      tombol('tur-lewati', 'Keluar latihan', keluar)], keluar);
  }
  /* Enter/Go di keyboard HP akan mengirim formulir sebelum semua langkah selesai: saat dipandu cukup menutup keyboard. */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || !jalan || jalan.mandiri || !/^(INPUT|SELECT)$/.test(e.target.tagName)) return;
    e.preventDefault(); e.stopPropagation(); if (e.target.tagName === 'INPUT') e.target.blur();
  }, true);
  /* Satu kali Simpan bisa mengirim beberapa hari berurutan: dinilai setelah tenang. */
  var tundaNilai = 0;
  window.addEventListener('mto:aksi', function () { clearTimeout(tundaNilai); tundaNilai = setTimeout(hasil, 800); });

  function mulai(id) { if (!T() || !misi(id)) return; T().nyalakan(); lanjutKe(id, 0); }
  function keluar() { hentikan(); tutupDialog(); tulis(null); T().akhiri(); }

  /* Halaman dimuat ulang di tengah latihan: tampilkan lagi soalnya. */
  setInterval(function () {
    if (jalan || dlgAktif || menyiapkan || !T() || !T().latihan() || !baca() || q('dialog[open]') || !terlihat(q('#gkApp .gk-stat'))) return;
    bukaSoal(baca());
  }, 500);

  window.MTO_CONTOH = { data: data, mulai: mulai, aktif: function () { return !!baca() && !!T() && T().latihan(); }, tampil: function () { return !!jalan || !!dlgAktif || menyiapkan; }, daftar: MISI, jumlah: function (id) { return SOAL[id].length; } };
})();
