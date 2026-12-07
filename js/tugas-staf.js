/* Absen dan tugas harian staf admin (Tahap 1).
 * Sumber daftar tugas: Logbook Admin MTO v2 › Task Master (tabel tugas_master).
 * Staf (Idris dan Deal Maker): strip absen di atas setiap halaman admin + halaman #tugas.
 * Owner: tidak absen; halaman #tugas berisi rekap tim per tanggal.
 * Semua data lewat fungsi database: absen_status_saya, absen_masuk, absen_pulang,
 * tugas_saya, tugas_set_status, rekap_tim. */
(function () {
  'use strict';
  var ST = { status: null, tugas: [], rekap: null, tanggalRekap: '', buka: {}, menu: null, alasanUntuk: null, sibuk: false, siap: false };
  var LABEL = { 'Done': 'Selesai', 'On Progress': 'Sedang dikerjakan', 'Pending': 'Tertunda', 'Blocked': 'Terhambat', 'Skip': 'Dilewati' };
  var KELAS = { 'Done': 'ok', 'On Progress': 'jalan', 'Pending': 'tunda', 'Blocked': 'hambat', 'Skip': 'lewat' };
  var SIKLUS = [
    ['awal_periode', 'Awal periode'], ['pertengahan_periode', 'Pertengahan periode'], ['akhir_periode', 'Akhir periode'],
    ['mingguan', 'Mingguan'], ['insidental', 'Insidental']
  ];
  var PERAN = { aftersales: 'After Sales', dealmaker: 'Deal Maker', koordinator: 'Koordinator Pengajar', medsos: 'Media Sosial', lainnya: 'Staf' };
  /* Isian cepat untuk staf yang tugasnya sudah ada di logbook/jobdesk; email tetap diisi Owner */
  var CONTOH_STAF = [
    { label: 'Ustadz Fauzan', nama: 'Fauzan', peran: 'koordinator', kunci: 'Fauzan', ket: 'Koordinator & QC Pengajar' },
    { label: 'Ustadzah Arifah', nama: 'Arifah', peran: 'koordinator', kunci: 'Arifah', ket: 'Koordinator Pengajar' },
    { label: 'Ustadz Harits', nama: 'Harits', peran: 'medsos', kunci: 'Harits', ket: 'Media Sosial' }
  ];
  var JAM = (function () {
    try { return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) { return null; }
  })();

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function jam(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return (JAM ? JAM.format(d) : d.toTimeString().slice(0, 5)).replace(':', '.');
  }
  function lama(dari, sampai) {
    if (!dari) return '';
    var m = Math.max(0, Math.round(((sampai ? new Date(sampai) : new Date()) - new Date(dari)) / 60000));
    if (m < 60) return m + ' mnt';
    return Math.floor(m / 60) + ' j' + (m % 60 ? ' ' + (m % 60) + ' mnt' : '');
  }
  function tglPanjang(ymd) {
    var p = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
    if (!p) return '';
    var d = new Date(Date.UTC(+p[1], +p[2] - 1, +p[3]));
    try { return d.toLocaleDateString('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return ymd; }
  }
  function sb() { return window.MTO_ADMIN && window.MTO_ADMIN.sb; }
  function rpc(nama, args) {
    var k = sb();
    if (!k) return Promise.reject(new Error('Belum tersambung ke server'));
    return Promise.resolve(k.rpc(nama, args || {})).then(function (r) {
      if (r && r.error) throw new Error(r.error.message || 'Gagal');
      return r ? r.data : null;
    });
  }
  function adalahOwner() { return !!(window.MTO_ADMIN && window.MTO_ADMIN.peran === 'owner'); }
  function diHalamanTugas() { return (location.hash || '') === '#tugas'; }
  function pesan(teks, buruk) {
    var el = $('tsPesan');
    if (!el) return;
    el.textContent = teks || '';
    el.className = 'ts-pesan' + (buruk ? ' ts-pesan-buruk' : '');
    el.hidden = !teks;
    if (teks && !buruk) setTimeout(function () { if (el.textContent === teks) { el.hidden = true; el.textContent = ''; } }, 3500);
  }
  function harian() { return ST.tugas.filter(function (t) { return t.siklus === 'harian'; }); }
  function hitung(daftar) {
    var n = { total: daftar.length, Done: 0, 'On Progress': 0, Pending: 0, Blocked: 0, Skip: 0 };
    daftar.forEach(function (t) { if (t.status && n[t.status] != null) n[t.status]++; });
    return n;
  }

  /* ---------- Strip absen di atas setiap halaman (staf saja) ---------- */
  function pasangStrip() {
    if ($('tsStrip')) return $('tsStrip');
    var kerangka = $('admKerangka');
    var main = document.getElementById('konten');
    if (!main) return null;
    var el = document.createElement('div');
    el.id = 'tsStrip';
    el.className = 'ts-strip';
    el.setAttribute('role', 'status');
    el.hidden = true;
    if (kerangka && kerangka.parentNode === main) main.insertBefore(el, kerangka.nextSibling);
    else main.insertBefore(el, main.firstChild);
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-ts-masuk]')) absenMasuk(e.target.closest('button'));
    });
    return el;
  }
  function renderStrip() {
    var el = pasangStrip();
    if (!el) return;
    var s = ST.status;
    if (!s || !s.staf || diHalamanTugas()) { el.hidden = true; return; }
    var a = s.absen;
    var n = hitung(harian());
    var progres = ST.tugas.length ? ' · Tugas harian ' + n.Done + '/' + n.total : '';
    if (!a || !a.masuk_at) {
      el.className = 'ts-strip ts-strip-belum';
      el.innerHTML = '<span class="ts-strip-teks"><b>Belum absen hari ini.</b> Absen dulu sebelum mulai kerja.</span>' +
        '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-masuk>Absen masuk</button>';
    } else {
      el.className = 'ts-strip';
      el.innerHTML = '<span class="ts-strip-teks">' + (a.pulang_at
          ? 'Selesai kerja ' + esc(jam(a.pulang_at))
          : 'Hadir sejak ' + esc(jam(a.masuk_at))) + esc(progres) + '</span>' +
        '<a class="ts-tautan" href="#tugas">Buka tugas</a>';
    }
    el.hidden = false;
  }

  /* ---------- Aksi absen ---------- */
  function absenMasuk(tombol) {
    if (ST.sibuk) return;
    ST.sibuk = true;
    if (tombol) { tombol.disabled = true; tombol.textContent = 'Menyimpan…'; }
    rpc('absen_masuk').then(function (d) {
      ST.status = d;
      pesan('Absen masuk tercatat pukul ' + jam(d && d.absen && d.absen.masuk_at) + '.');
    }).catch(function (e) { pesan(e.message, true); })
      .then(function () { ST.sibuk = false; renderStrip(); if (diHalamanTugas()) renderHalaman(); });
  }
  function absenPulang(tombol) {
    if (ST.sibuk) return;
    if (!window.confirm('Selesai kerja sekarang? Jam selesai kerja tidak bisa diubah lagi hari ini.')) return;
    ST.sibuk = true;
    if (tombol) { tombol.disabled = true; tombol.textContent = 'Menyimpan…'; }
    rpc('absen_pulang').then(function (d) {
      ST.status = d;
      pesan('Selesai kerja tercatat pukul ' + jam(d && d.absen && d.absen.pulang_at) + '. Terima kasih.');
    }).catch(function (e) { pesan(e.message, true); })
      .then(function () { ST.sibuk = false; renderStrip(); if (diHalamanTugas()) renderHalaman(); });
  }

  /* ---------- Aksi tugas ---------- */
  function ubahStatus(id, status, alasan, tombol) {
    if (ST.sibuk) return;
    ST.sibuk = true;
    if (tombol) tombol.disabled = true;
    rpc('tugas_set_status', { p_tugas: id, p_status: status, p_alasan: alasan || null }).then(function (d) {
      ST.tugas.forEach(function (t) {
        if (t.id === id) { t.status = d.status; t.mulai_at = d.mulai_at || null; t.selesai_at = d.selesai_at || null; t.alasan = d.alasan || null; }
      });
      ST.menu = null; ST.alasanUntuk = null;
      if (status === 'Done') pesan('Tugas ditandai selesai.');
      else if (status === 'reset') pesan('Status tugas dibatalkan.');
    }).catch(function (e) { pesan(e.message, true); })
      .then(function () { ST.sibuk = false; renderHalaman(); renderStrip(); });
  }

  /* ---------- Halaman #tugas ---------- */
  function wadah() { return $('tsHalaman'); }
  function muatHalaman() {
    var w = wadah();
    if (!w || !ST.siap) return;
    if (adalahOwner()) return muatRekap(ST.tanggalRekap || '');
    if (!ST.status || !ST.status.staf) {
      w.innerHTML = '<h1 class="adm-dash-judul">Tugas</h1><p class="adm-dash-sub">Akun ini belum terdaftar sebagai staf yang punya tugas harian.</p>';
      return;
    }
    if (!w.getAttribute('data-ts-isi')) w.innerHTML = '<h1 class="adm-dash-judul">Tugas Saya</h1><p class="adm-dash-sub">Memuat tugas…</p>';
    rpc('tugas_saya').then(function (d) {
      ST.tugas = (d && d.tugas) || [];
      renderHalaman(); renderStrip();
    }).catch(function (e) {
      w.innerHTML = '<h1 class="adm-dash-judul">Tugas Saya</h1><p class="ts-pesan ts-pesan-buruk">Tugas belum bisa dimuat: ' + esc(e.message) + '</p>';
    });
  }
  function tombolUtama(t) {
    if (t.status === 'Done') return '';
    if (t.status === 'On Progress') return '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-status="Done" data-ts-id="' + t.id + '">Selesai</button>';
    if (t.jenis === 'durasi') return '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-status="On Progress" data-ts-id="' + t.id + '">Mulai</button>';
    return '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-status="Done" data-ts-id="' + t.id + '">Selesai</button>';
  }
  function keteranganStatus(t) {
    if (!t.status) return '<span class="ts-chip ts-chip-kosong">Belum</span>';
    var x = '<span class="ts-chip ts-chip-' + KELAS[t.status] + '">' + esc(LABEL[t.status]) + '</span>';
    if (t.status === 'Done') x += '<span class="ts-waktu">' + esc(jam(t.selesai_at)) + (t.mulai_at ? ' · ' + esc(lama(t.mulai_at, t.selesai_at)) : '') + '</span>';
    if (t.status === 'On Progress') x += '<span class="ts-waktu" data-ts-mulai="' + esc(t.mulai_at) + '">sejak ' + esc(jam(t.mulai_at)) + ' · ' + esc(lama(t.mulai_at)) + '</span>';
    return x;
  }
  function itemTugas(t) {
    var id = t.id, menuBuka = ST.menu === id, detailBuka = !!ST.buka[id];
    var h = '<li class="ts-item" data-status="' + esc(t.status || '') + '">' +
      '<div class="ts-item-baris">' +
        '<div class="ts-item-teks">' +
          '<button type="button" class="ts-nama" data-ts-detail="' + id + '" aria-expanded="' + detailBuka + '">' + esc(t.nama) + '</button>' +
          '<div class="ts-meta">' + keteranganStatus(t) + '</div>' +
          (t.alasan ? '<p class="ts-alasan">Alasan: ' + esc(t.alasan) + '</p>' : '') +
        '</div>' +
        '<div class="ts-item-aksi">' + tombolUtama(t) +
          '<button type="button" class="ts-tombol ts-tombol-lain" data-ts-menu="' + id + '" aria-expanded="' + menuBuka + '" aria-label="Pilihan lain untuk ' + esc(t.nama) + '">⋯</button>' +
        '</div>' +
      '</div>';
    if (menuBuka) {
      h += '<div class="ts-menu">';
      if (t.status !== 'On Progress' && t.status !== 'Done') h += '<button type="button" data-ts-status="On Progress" data-ts-id="' + id + '">Mulai kerjakan</button>';
      h += '<button type="button" data-ts-alasan="Pending" data-ts-id="' + id + '">Tertunda…</button>' +
        '<button type="button" data-ts-alasan="Blocked" data-ts-id="' + id + '">Terhambat…</button>' +
        '<button type="button" data-ts-status="Skip" data-ts-id="' + id + '">Lewati hari ini</button>';
      if (t.status) h += '<button type="button" data-ts-status="reset" data-ts-id="' + id + '">Batalkan status</button>';
      h += '</div>';
      if (ST.alasanUntuk && ST.alasanUntuk.id === id) {
        h += '<form class="ts-form-alasan" data-ts-form="' + id + '" data-ts-jenis="' + ST.alasanUntuk.status + '">' +
          '<label for="tsAlasan' + id + '">' + (ST.alasanUntuk.status === 'Blocked' ? 'Apa yang menghambat?' : 'Kenapa tertunda?') + '</label>' +
          '<textarea id="tsAlasan' + id + '" rows="2" required maxlength="300" placeholder="Tulis singkat alasannya"></textarea>' +
          '<button type="submit" class="ts-tombol ts-tombol-utama">Simpan</button></form>';
      }
    }
    if (detailBuka) {
      h += '<dl class="ts-detail">' +
        (t.keterangan ? '<dt>Keterangan</dt><dd>' + esc(t.keterangan) + '</dd>' : '') +
        (t.sop ? '<dt>SOP rujukan</dt><dd>' + esc(t.sop) + '</dd>' : '') +
        (t.bukti ? '<dt>Bukti / cara cek</dt><dd>' + esc(t.bukti) + '</dd>' : '') +
        '</dl>';
    }
    return h + '</li>';
  }
  function kartuAbsen() {
    var a = ST.status && ST.status.absen;
    var isi, tombol = '';
    if (!a || !a.masuk_at) {
      isi = '<b>Belum absen</b><span>Tekan absen masuk saat mulai kerja.</span>';
      tombol = '<button type="button" class="ts-tombol ts-tombol-utama ts-tombol-besar" data-ts-masuk>Absen masuk</button>';
    } else if (!a.pulang_at) {
      isi = '<b>Hadir sejak ' + esc(jam(a.masuk_at)) + '</b><span>Sudah ' + esc(lama(a.masuk_at)) + ' bekerja hari ini.</span>';
      tombol = '<button type="button" class="ts-tombol ts-tombol-kedua ts-tombol-besar" data-ts-pulang>Selesai kerja</button>';
    } else {
      isi = '<b>Selesai kerja ' + esc(jam(a.pulang_at)) + '</b><span>Masuk ' + esc(jam(a.masuk_at)) + ' · ' + esc(lama(a.masuk_at, a.pulang_at)) + '</span>';
    }
    return '<section class="bd-kartu ts-absen" aria-label="Absen hari ini"><div class="ts-absen-teks">' + isi + '</div>' + tombol + '</section>';
  }
  function renderHalaman() {
    var w = wadah();
    if (!w || adalahOwner()) return;
    if (!ST.status || !ST.status.staf) return;
    var daftarHarian = harian();
    var n = hitung(daftarHarian);
    var persen = n.total ? Math.round(n.Done / n.total * 100) : 0;
    var lain = ST.tugas.filter(function (t) { return t.siklus !== 'harian'; });
    var h = '<h1 class="adm-dash-judul">Tugas Saya</h1>' +
      '<p class="adm-dash-sub">' + esc(tglPanjang(ST.status.tanggal)) + ' · ' + esc(ST.status.staf.nama) + ' (' + esc(PERAN[ST.status.staf.peran] || 'Staf') + ')</p>' +
      '<p class="ts-pesan" id="tsPesan" role="status" aria-live="polite" hidden></p>' +
      kartuAbsen() +
      '<section class="bd-kartu ts-blok" aria-labelledby="tsJudulHarian">' +
        '<div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulHarian">Tugas harian</h2><span class="ts-angka">' + n.Done + '/' + n.total + ' selesai</span></div>' +
        '<div class="ts-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + n.total + '" aria-valuenow="' + n.Done + '" aria-label="Tugas harian selesai"><span style="width:' + persen + '%"></span></div>' +
        (n.Pending + n.Blocked ? '<p class="ts-catatan-kecil">' + (n.Pending ? n.Pending + ' tertunda' : '') + (n.Pending && n.Blocked ? ', ' : '') + (n.Blocked ? n.Blocked + ' terhambat' : '') + '</p>' : '') +
        (daftarHarian.length ? '<ul class="ts-daftar">' + daftarHarian.map(itemTugas).join('') + '</ul>' : '<p class="bd-kosong">Tidak ada tugas harian.</p>') +
      '</section>';
    if (lain.length) {
      h += '<details class="bd-kartu ts-blok ts-lain"' + (ST.lainBuka ? ' open' : '') + '><summary><span class="bd-judul">Tugas periodik &amp; insidental</span><span class="ts-angka">' + lain.length + ' tugas</span></summary>' +
        '<p class="ts-catatan-kecil">Kerjakan sesuai jadwalnya di Kalender Ops. Tandai di hari Anda mengerjakannya.</p>';
      SIKLUS.forEach(function (s) {
        var grup = lain.filter(function (t) { return t.siklus === s[0]; });
        if (!grup.length) return;
        h += '<h3 class="ts-subjudul">' + esc(s[1]) + '</h3><ul class="ts-daftar">' + grup.map(itemTugas).join('') + '</ul>';
      });
      h += '</details>';
    }
    h += '<p class="ts-sumber">Daftar tugas dari Logbook Admin MTO v2 (Task Master) dan Jobdesk per Posisi MTO (DRAFT). Status sama dengan logbook: Selesai = Done, Sedang dikerjakan = On Progress, Tertunda = Pending, Terhambat = Blocked, Dilewati = Skip.</p>';
    w.innerHTML = h;
    w.setAttribute('data-ts-isi', '1');
    var form = w.querySelector('.ts-form-alasan textarea');
    if (form) form.focus();
  }

  /* ---------- Rekap Owner ---------- */
  function muatRekap(tgl) {
    var w = wadah();
    if (!w) return;
    if (!w.getAttribute('data-ts-isi')) w.innerHTML = '<h1 class="adm-dash-judul">Tim Hari Ini</h1><p class="adm-dash-sub">Memuat rekap…</p>';
    rpc('staf_daftar').then(function (d) { ST.stafDaftar = d || []; renderKelola(); }).catch(function () { /* belum tersedia */ });
    rpc('rekap_tim', tgl ? { p_tanggal: tgl } : {}).then(function (d) {
      ST.rekap = d;
      ST.tanggalRekap = d && d.tanggal;
      renderRekap();
    }).catch(function (e) {
      w.innerHTML = '<h1 class="adm-dash-judul">Tim Hari Ini</h1><p class="ts-pesan ts-pesan-buruk">Rekap belum bisa dimuat: ' + esc(e.message) + '</p>';
    });
  }
  function chipAbsen(a) {
    if (!a || !a.masuk_at) return '<span class="ts-chip ts-chip-tunda">Belum absen</span>';
    if (!a.pulang_at) return '<span class="ts-chip ts-chip-ok">Hadir ' + esc(jam(a.masuk_at)) + '</span>';
    return '<span class="ts-chip ts-chip-lewat">' + esc(jam(a.masuk_at)) + '–' + esc(jam(a.pulang_at)) + ' · ' + esc(lama(a.masuk_at, a.pulang_at)) + '</span>';
  }
  function renderRekap() {
    var w = wadah();
    var d = ST.rekap;
    if (!w || !d) return;
    var hariIni = (ST.status && ST.status.tanggal) || d.tanggal;
    var staf = d.staf || [];
    var hadir = 0, totalH = 0, doneH = 0, masalah = 0;
    staf.forEach(function (s) {
      if (s.absen && s.absen.masuk_at) hadir++;
      (s.tugas || []).forEach(function (t) {
        if (t.siklus === 'harian') { totalH++; if (t.status === 'Done') doneH++; }
        if (t.status === 'Pending' || t.status === 'Blocked') masalah++;
      });
    });
    var h = '<h1 class="adm-dash-judul">' + (d.tanggal === hariIni ? 'Tim Hari Ini' : 'Rekap Tim') + '</h1>' +
      '<p class="adm-dash-sub">Absen dan tugas staf. Owner tidak absen.</p>' +
      '<div class="ts-rekap-alat"><label for="tsTanggal">Tanggal</label><input type="date" id="tsTanggal" value="' + esc(d.tanggal) + '" max="' + esc(hariIni) + '">' +
      (d.tanggal !== hariIni ? '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-hariini>Hari ini</button>' : '') + '</div>' +
      '<div class="ts-ringkas">' +
        '<div><b>' + hadir + '/' + staf.length + '</b><span>hadir</span></div>' +
        '<div><b>' + doneH + '/' + totalH + '</b><span>tugas harian selesai</span></div>' +
        '<div class="' + (masalah ? 'ts-ringkas-awas' : '') + '"><b>' + masalah + '</b><span>tertunda / terhambat</span></div>' +
      '</div>';
    staf.forEach(function (s) {
      var th = (s.tugas || []).filter(function (t) { return t.siklus === 'harian'; });
      var n = hitung(th);
      var persen = n.total ? Math.round(n.Done / n.total * 100) : 0;
      var perhatian = (s.tugas || []).filter(function (t) { return t.status === 'Pending' || t.status === 'Blocked' || t.status === 'On Progress'; });
      var lainDikerjakan = (s.tugas || []).filter(function (t) { return t.siklus !== 'harian' && t.status; });
      h += '<section class="bd-kartu ts-orang" aria-label="' + esc(s.nama) + '">' +
        '<div class="ts-orang-kepala"><div><b>' + esc(s.nama) + '</b><span>' + esc(PERAN[s.peran] || 'Staf') + '</span></div>' + chipAbsen(s.absen) + '</div>' +
        '<div class="ts-blok-kepala"><span class="ts-catatan-kecil">Tugas harian</span><span class="ts-angka">' + n.Done + '/' + n.total + '</span></div>' +
        '<div class="ts-bar"><span style="width:' + persen + '%"></span></div>';
      if (perhatian.length) {
        h += '<ul class="ts-perhatian">' + perhatian.map(function (t) {
          return '<li><span class="ts-chip ts-chip-' + KELAS[t.status] + '">' + esc(LABEL[t.status]) + '</span> ' + esc(t.nama) +
            (t.status === 'On Progress' && t.mulai_at ? ' <span class="ts-waktu">sejak ' + esc(jam(t.mulai_at)) + '</span>' : '') +
            (t.alasan ? '<br><small>Alasan: ' + esc(t.alasan) + '</small>' : '') + '</li>';
        }).join('') + '</ul>';
      }
      var bukaDetail = !!ST.buka['o:' + s.email];
      h += '<button type="button" class="ts-tautan ts-tautan-tombol" data-ts-orang="' + esc(s.email) + '" aria-expanded="' + bukaDetail + '">' + (bukaDetail ? 'Tutup rincian' : 'Lihat semua tugas') + '</button>';
      if (bukaDetail) {
        h += '<ul class="ts-daftar ts-daftar-baca">' + th.concat(lainDikerjakan).map(function (t) {
          return '<li class="ts-item" data-status="' + esc(t.status || '') + '"><div class="ts-item-baris"><div class="ts-item-teks"><span class="ts-nama ts-nama-baca">' + esc(t.nama) + '</span><div class="ts-meta">' + keteranganStatus(t) + '</div>' +
            (t.alasan ? '<p class="ts-alasan">Alasan: ' + esc(t.alasan) + '</p>' : '') + '</div></div></li>';
        }).join('') + '</ul>';
      }
      h += '</section>';
    });
    h += '<section class="bd-kartu ts-kelola" id="tsKelola" aria-labelledby="tsJudulKelola"></section>';
    w.innerHTML = h;
    w.setAttribute('data-ts-isi', '1');
    renderKelola();
  }

  /* ---------- Kelola staf (Owner) ---------- */
  function renderKelola() {
    var el = $('tsKelola');
    if (!el || !adalahOwner()) return;
    var daftar = ST.stafDaftar || [];
    var ada = {};
    daftar.forEach(function (s) { ada[s.nama.toLowerCase()] = s; });
    var belum = CONTOH_STAF.filter(function (c) { return !ada[c.nama.toLowerCase()]; });
    var h = '<div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulKelola">Kelola staf</h2><span class="ts-angka">' + daftar.filter(function (s) { return s.aktif; }).length + ' aktif</span></div>' +
      '<p class="ts-catatan-kecil">Staf yang terdaftar di sini bisa absen dan melihat tugasnya. Setelah ditambahkan, minta staf membuat akun di halaman Masuk (tab Daftar) dengan email yang sama. Staf selain After Sales dan Deal Maker hanya bisa membuka halaman Tugas.</p>' +
      '<p class="ts-pesan' + (ST.pesanKelola && ST.pesanKelola.buruk ? ' ts-pesan-buruk' : '') + '" id="tsPesanKelola" role="status" aria-live="polite"' + (ST.pesanKelola ? '' : ' hidden') + '>' + esc(ST.pesanKelola ? ST.pesanKelola.teks : '') + '</p>';
    if (belum.length) {
      h += '<p class="ts-subjudul">Belum terdaftar</p><div class="ts-contoh">' + belum.map(function (c) {
        return '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-contoh="' + esc(c.nama) + '">+ ' + esc(c.label) + '<small>' + esc(c.ket) + '</small></button>';
      }).join('') + '</div>';
    }
    h += '<form class="ts-form-staf" id="tsFormStaf" novalidate>' +
      '<label>Email<input type="email" name="email" required inputmode="email" autocomplete="off" placeholder="nama@gmail.com"></label>' +
      '<label>Nama<input type="text" name="nama" required maxlength="60" placeholder="Nama panggilan"></label>' +
      '<label>Peran<select name="peran">' + Object.keys(PERAN).map(function (k) { return '<option value="' + k + '">' + esc(PERAN[k]) + '</option>'; }).join('') + '</select></label>' +
      '<label>Ambil tugas dari logbook untuk<select name="kunci"><option value="">(tidak ada)</option>' + CONTOH_STAF.map(function (c) { return '<option value="' + esc(c.kunci) + '">' + esc(c.label) + '</option>'; }).join('') + '</select></label>' +
      '<button type="submit" class="ts-tombol ts-tombol-utama">Simpan staf</button></form>';
    h += '<ul class="ts-staf-daftar">' + daftar.map(function (s) {
      return '<li class="' + (s.aktif ? '' : 'ts-staf-nonaktif') + '"><div><b>' + esc(s.nama) + '</b><span>' + esc(PERAN[s.peran] || s.peran) + ' · ' + esc(s.email) + ' · ' + s.jumlah_tugas + ' tugas</span></div>' +
        '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-aktif="' + esc(s.email) + '" data-ts-nilai="' + (s.aktif ? '0' : '1') + '">' + (s.aktif ? 'Nonaktifkan' : 'Aktifkan') + '</button></li>';
    }).join('') + '</ul>';
    el.innerHTML = h;
  }
  function pesanKelola(t, buruk) {
    ST.pesanKelola = t ? { teks: t, buruk: !!buruk } : null;
    var el = $('tsPesanKelola');
    if (!el) return;
    el.textContent = t || '';
    el.className = 'ts-pesan' + (buruk ? ' ts-pesan-buruk' : '');
    el.hidden = !t;
  }
  function simpanStaf(f) {
    var email = (f.email.value || '').trim(), nama = (f.nama.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { pesanKelola('Tulis email yang benar.', true); f.email.focus(); return; }
    if (!nama) { pesanKelola('Tulis nama staf.', true); f.nama.focus(); return; }
    var tombol = f.querySelector('button[type=submit]');
    tombol.disabled = true;
    rpc('staf_tambah', { p_email: email, p_nama: nama, p_peran: f.peran.value, p_tugas_dari: f.kunci.value || null }).then(function (d) {
      ST.stafDaftar = d || [];
      renderKelola();
      pesanKelola(nama + ' tersimpan. Minta ' + nama + ' membuat akun di halaman Masuk dengan email ' + email + '.');
      muatRekap(ST.tanggalRekap || '');
    }).catch(function (e) { tombol.disabled = false; pesanKelola(e.message, true); });
  }
  function aturAktif(email, aktif, tombol) {
    if (!aktif && !window.confirm('Nonaktifkan staf ini? Ia tidak bisa absen dan tidak muncul di rekap sampai diaktifkan lagi.')) return;
    tombol.disabled = true;
    rpc('staf_atur_aktif', { p_email: email, p_aktif: aktif }).then(function (d) {
      ST.stafDaftar = d || [];
      renderKelola();
      muatRekap(ST.tanggalRekap || '');
    }).catch(function (e) { tombol.disabled = false; pesanKelola(e.message, true); });
  }

  /* ---------- Navigasi: menu bawah "Tugas" hanya untuk tampilan Deal Maker (menunya sedikit).
     Owner dan After Sales membuka halaman ini lewat strip absen / kartu di Beranda, dan menu samping di desktop. ---------- */
  function aturNav() {
    var t = document.body.getAttribute('data-tampilan');
    var peran = window.MTO_ADMIN && window.MTO_ADMIN.peran;
    var dm = peran === 'dealmaker' || t === 'dealmaker' || peran === 'staf';
    var hp = $('navTugasHp');
    if (hp) hp.classList.toggle('ts-sembunyi', !dm);
    var sisi = document.querySelector('#navTugas a');
    if (sisi && sisi.lastChild && sisi.lastChild.nodeType === 3) sisi.lastChild.textContent = adalahOwner() && !dm ? 'Tim' : 'Tugas';
  }
  /* Kartu ringkas di Beranda Owner: hadir, tugas harian selesai, dan yang tertunda/terhambat. */
  function kartuBerandaOwner() {
    if (!adalahOwner()) return;
    var induk = $('obBeranda');
    if (!induk) return;
    rpc('rekap_tim').then(function (d) {
      var staf = (d && d.staf) || [];
      var hadir = 0, total = 0, selesai = 0, masalah = 0;
      staf.forEach(function (s) {
        if (s.absen && s.absen.masuk_at) hadir++;
        (s.tugas || []).forEach(function (t) {
          if (t.siklus === 'harian') { total++; if (t.status === 'Done') selesai++; }
          if (t.status === 'Pending' || t.status === 'Blocked') masalah++;
        });
      });
      var el = $('tsOb');
      if (!el) {
        el = document.createElement('a');
        el.id = 'tsOb';
        el.href = '#tugas';
        el.className = 'bd-kartu ts-ob';
        var sub = $('obSub');
        if (sub && sub.parentNode === induk) induk.insertBefore(el, sub.nextSibling); else induk.insertBefore(el, induk.firstChild);
      }
      el.innerHTML = '<span class="ts-ob-judul">Tim hari ini</span>' +
        '<span class="ts-ob-isi"><b>' + hadir + '/' + staf.length + '</b> hadir · <b>' + selesai + '/' + total + '</b> tugas harian selesai' +
        (masalah ? ' · <b class="ts-ob-awas">' + masalah + '</b> tertunda/terhambat' : '') + '</span><span class="ts-ob-panah" aria-hidden="true">›</span>';
    }).catch(function () { /* rekap belum tersedia: kartu tidak ditampilkan */ });
  }

  /* ---------- Event ---------- */
  function pasangEvent() {
    var w = wadah();
    if (!w || w.getAttribute('data-ts-event')) return;
    w.setAttribute('data-ts-event', '1');
    w.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-ts-masuk]'))) return absenMasuk(b);
      if ((b = e.target.closest('[data-ts-pulang]'))) return absenPulang(b);
      if ((b = e.target.closest('[data-ts-detail]'))) { var i = +b.getAttribute('data-ts-detail'); ST.buka[i] = !ST.buka[i]; return renderHalaman(); }
      if ((b = e.target.closest('[data-ts-menu]'))) { var m = +b.getAttribute('data-ts-menu'); ST.menu = ST.menu === m ? null : m; ST.alasanUntuk = null; return renderHalaman(); }
      if ((b = e.target.closest('[data-ts-alasan]'))) { ST.alasanUntuk = { id: +b.getAttribute('data-ts-id'), status: b.getAttribute('data-ts-alasan') }; return renderHalaman(); }
      if ((b = e.target.closest('[data-ts-status]'))) return ubahStatus(+b.getAttribute('data-ts-id'), b.getAttribute('data-ts-status'), null, b);
      if ((b = e.target.closest('[data-ts-orang]'))) { var k = 'o:' + b.getAttribute('data-ts-orang'); ST.buka[k] = !ST.buka[k]; return renderRekap(); }
      if (e.target.closest('[data-ts-hariini]')) { ST.tanggalRekap = ''; return muatRekap(''); }
      if ((b = e.target.closest('[data-ts-contoh]'))) {
        var c = CONTOH_STAF.filter(function (x) { return x.nama === b.getAttribute('data-ts-contoh'); })[0], f2 = $('tsFormStaf');
        if (c && f2) { f2.nama.value = c.nama; f2.peran.value = c.peran; f2.kunci.value = c.kunci; f2.email.focus(); pesanKelola('Isi email ' + c.label + ', lalu Simpan staf.'); }
        return;
      }
      if ((b = e.target.closest('[data-ts-aktif]'))) return aturAktif(b.getAttribute('data-ts-aktif'), b.getAttribute('data-ts-nilai') === '1', b);
    });
    w.addEventListener('submit', function (e) {
      if (e.target.id === 'tsFormStaf') { e.preventDefault(); return simpanStaf(e.target); }
      var f = e.target.closest('[data-ts-form]');
      if (!f) return;
      e.preventDefault();
      var teks = (f.querySelector('textarea').value || '').trim();
      if (!teks) { pesan('Tulis alasannya dulu.', true); return; }
      ubahStatus(+f.getAttribute('data-ts-form'), f.getAttribute('data-ts-jenis'), teks, f.querySelector('button'));
    });
    w.addEventListener('change', function (e) {
      if (e.target.id === 'tsTanggal' && e.target.value) muatRekap(e.target.value);
    });
    w.addEventListener('toggle', function (e) {
      if (e.target.classList && e.target.classList.contains('ts-lain')) ST.lainBuka = e.target.open;
    }, true);
  }

  /* Perbarui keterangan "sejak … · x mnt" setiap menit tanpa memuat ulang. */
  setInterval(function () {
    if (!diHalamanTugas() || document.hidden) return;
    var semua = document.querySelectorAll('[data-ts-mulai]');
    for (var i = 0; i < semua.length; i++) {
      var iso = semua[i].getAttribute('data-ts-mulai');
      semua[i].textContent = 'sejak ' + jam(iso) + ' · ' + lama(iso);
    }
  }, 60000);

  function mulai() {
    ST.siap = true;
    pasangEvent();
    aturNav();
    try { new MutationObserver(aturNav).observe(document.body, { attributes: true, attributeFilter: ['data-tampilan'] }); } catch (e) { /* abaikan */ }
    kartuBerandaOwner();
    rpc('absen_status_saya').then(function (d) {
      ST.status = d;
      renderStrip();
      if (d && d.staf) {
        /* Muat tugas sekali agar strip bisa menampilkan progres harian */
        return rpc('tugas_saya').then(function (t) { ST.tugas = (t && t.tugas) || []; renderStrip(); });
      }
    }).catch(function () { /* fungsi belum tersedia: strip tidak ditampilkan */ })
      .then(function () { if (diHalamanTugas()) muatHalaman(); });
    window.addEventListener('hashchange', function () {
      aturNav();
      renderStrip();
      if ((location.hash || '') === '#dashboard') kartuBerandaOwner();
      if (diHalamanTugas()) muatHalaman();
    });
  }

  /* Tunggu halaman admin selesai menentukan sesi dan peran (window.MTO_ADMIN). */
  var coba = 0;
  (function tunggu() {
    if (window.MTO_ADMIN && window.MTO_ADMIN.sb) return mulai();
    if (++coba > 150) return;
    setTimeout(tunggu, 200);
  })();

  window.MTO_TUGAS = { muat: function () { muatHalaman(); }, segarkan: function () { renderStrip(); } };
})();
