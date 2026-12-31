/* Panduan = LATIHAN PRAKTIK, bukan bacaan (permintaan Pembina, 30 Des 2026). Jangan tambahkan lagi tur slide atau daftar penjelasan.
 * Guru: contoh soal terpandu di js/contoh.js. After Sales dan Deal Maker: js/latihan-admin.js.
 * Dibuka sekali otomatis per perangkat, dan kapan saja lewat tombol "Panduan". Owner tidak dibukakan otomatis. */
(function () {
  'use strict';
  function menu(h) { return '.adm-nav a[href="#' + h + '"], .adm-bottomnav a[href="#' + h + '"], .adm-bottomnav a.nb-lebih[href="#' + h + '"] ~ #btnLainnya'; }

  /* Misi: selesai bila salah satu fungsi di "aksi" dipanggil saat latihan. "ada" = hanya ditawarkan bila unsur itu ada. */
  var MISI = {
    guru: [], /* diisi dari js/contoh.js: misi guru memakai contoh soal terpandu */
    admin: [
      { id: 'tugas', judul: 'Kerjakan satu tugas', cara: 'Menu Tugas → absen masuk, atau ubah status satu tugas.', aksi: ['sesi_masuk', 'absen_masuk', 'tugas_set_status', 'tambahan_status', 'tambahan_buat'], ada: menu('tugas') },
      { id: 'peserta', judul: 'Tambah satu data peserta', cara: 'Menu Deal Maker → Tambahkan data peserta → isi nama contoh → Simpan.', aksi: ['buat_draf_peserta', 'dm_simpan_draf_sheet'], ada: menu('dealmaker') },
      { id: 'masalah', judul: 'Catat satu masalah', cara: 'Menu Masalah → Catat masalah sendiri → isi → Simpan masalah.', aksi: ['admin_buat_isu'], ada: menu('masalah') }
    ]
  };
  var NAMA_AKSI = {
    guru_set_jam_kosong: 'Jam kosong disimpan', guru_sesi_lengkap: 'Lapor sesi', guru_sesi_simpan: 'Lapor sesi', guru_absen_massal: 'Absen murid',
    guru_kelas_ubah: 'Catatan murid diubah', guru_sertifikat_buat: 'Sertifikat dibuat', guru_xp_jawab: 'XP dijawab', sertifikat_batal: 'Sertifikat dibatalkan', guru_koreksi_sesi: 'Koreksi jam', guru_ubah_waktu: 'Waktu belajar diubah', guru_atur_jadwal: 'Waktu belajar murid disimpan', sesi_masuk: 'Absen masuk', absen_masuk: 'Absen masuk',
    tugas_set_status: 'Status tugas diubah', tambahan_status: 'Status tugas diubah', tambahan_buat: 'Tugas tambahan dibuat', buat_draf_peserta: 'Data peserta ditambah',
    dm_simpan_draf_sheet: 'Data peserta disimpan', admin_buat_isu: 'Masalah dicatat'
  };
  function trial() { return window.MTO_TRIAL; }
  function contoh() { return window.MTO_CONTOH; }
  if (contoh()) MISI.guru = contoh().daftar.map(function (m) { return { id: m.id, judul: m.judul, cara: m.ket, aksi: [].concat(m.aksi) }; });
  function daftarMisi(h) { return MISI[h.kunci === 'guru' ? 'guru' : 'admin'].filter(function (m) { return h.kunci === 'guru' || cari(m.ada); }); }
  function kunciMisi(h, m) { return 'mto_misi:' + h.kunci + ':' + m.id; }
  function misiSelesai(h, m) { try { return !!localStorage.getItem(kunciMisi(h, m)); } catch (e) { return false; } }

  /* "bebas" = latihan bebas dan hasilnya. */
  function bukaMisi(h, bebas, dasar) {
    if (document.querySelector('dialog.tur-misi[open]')) return;
    /* After Sales dan Deal Maker: latihan praktik di js/latihan-admin.js; misi lama tetap bisa dibuka dari sana. */
    if (h.kunci !== 'guru' && !bebas && !dasar && !(trial() && trial().latihan()) && window.MTO_AKADEMI && window.MTO_AKADEMI.ada()) {
      window.MTO_AKADEMI.buka({ misi: function () { bukaMisi(h, false, true); } });
      return;
    }
    var dlg = el('dialog', 'tur-misi'), isi = el('div', 'tur-misi-isi'), t = trial(), jalan = !!(t && t.latihan());
    var daftar = daftarMisi(h), beres = daftar.filter(function (m) { return misiSelesai(h, m); }).length;
    function tombol(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', klik); return b; }
    function tutup() { if (dlg.open) dlg.close(); dlg.remove(); }
    if (bebas) isi.append(el('h2', '', 'Latihan bebas'), el('p', 'tur-misi-ket', 'Semua tombol boleh dicoba dengan murid Anda sendiri. Selama latihan tidak ada yang disimpan.'),
      tombol('tur-balik', '‹ Kembali ke Panduan', function () { tutup(); bukaMisi(h); }));
    else isi.append(el('h2', '', beres === daftar.length && daftar.length ? 'Semua misi selesai 🎉' : 'Misi latihan'),
      el('p', 'tur-misi-ket', beres + ' dari ' + daftar.length + ' selesai. ' + (h.kunci === 'guru' ? 'Setiap misi punya contoh soal; tombol yang harus ditekan ditunjukkan satu per satu. ' : '') + 'Latihan tidak disimpan dan tidak mengubah data asli.'));
    if (!bebas && document.getElementById('mtoLapor')) isi.appendChild(el('p', 'tur-misi-ket', 'Aplikasi bermasalah? Tekan tombol 🐞 Lapor di tepi kanan layar.'));
    if (h.kunci === 'guru' && !bebas && window.MTO_NOTIF) isi.appendChild(tombol('tur-lanjut', '1. Nyalakan notifikasi di HP', function () { tutup(); window.MTO_NOTIF.buka(); }));
    daftar.forEach(function (m) {
      var ok = misiSelesai(h, m), guru = h.kunci === 'guru' && contoh() && !document.body.classList.contains('gk-baca'); /* akun lihat-saja tidak punya tombol isi */
      var k = el('div', 'tur-misi-baris' + (ok ? ' beres' : ''));
      k.append(el('b', '', (ok ? '✓ ' : '') + m.judul), el('span', '', m.cara));
      if (guru) k.appendChild(tombol('tur-contoh', (ok ? 'Latihan lagi' : 'Mulai') + ' · ' + contoh().jumlah(m.id) + ' contoh soal', function () { tutup(); contoh().mulai(m.id); }));
      isi.appendChild(k);
    });
    var hasil = jalan ? t.daftar().filter(function (x) { return NAMA_AKSI[x.f]; }) : []; /* pencatatan otomatis halaman tidak ditampilkan */
    if (hasil.length) {
      isi.appendChild(el('h3', '', 'Hasil latihan Anda'));
      hasil.forEach(function (x) {
        var r = el('div', 'tur-hasil');
        r.append(el('span', '', NAMA_AKSI[x.f] + ' · ' + new Date(x.w).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })), tombol('tur-hapus', 'Hapus', function () { t.hapus(x.w); }));
        isi.appendChild(r);
      });
      isi.appendChild(tombol('tur-balik', 'Hapus semua hasil latihan', function () { t.hapus(); }));
    }
    if (t) isi.appendChild(jalan ? tombol('tur-balik', 'Akhiri latihan', function () { t.akhiri(); }) : tombol(h.kunci === 'guru' ? 'tur-balik' : 'tur-lanjut', h.kunci === 'guru' ? 'Mulai latihan bebas' : 'Mulai latihan', function () { t.mulai(); }));
    isi.append(tombol('tur-lewati', 'Tutup', tutup));
    dlg.appendChild(isi); dlg.setAttribute('aria-label', 'Misi latihan');
    dlg.addEventListener('close', tutup);
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  function cekMisi() {
    var h = halaman(), t = trial();
    if (!h || !t || !t.latihan() || (contoh() && (h.kunci === 'guru' || (contoh().aktif && contoh().aktif())))) return; /* misi guru dinilai oleh contoh soal */
    var sudahAksi = t.daftar().map(function (x) { return x.f; });
    daftarMisi(h).forEach(function (m) {
      if (misiSelesai(h, m) || !m.aksi.some(function (f) { return sudahAksi.indexOf(f) >= 0; })) return;
      try { localStorage.setItem(kunciMisi(h, m), '1'); } catch (e) { return; }
      var n = el('button', 'tur-beres', '✓ Misi selesai: ' + m.judul + '. Ketuk untuk misi berikutnya.'); n.type = 'button';
      n.addEventListener('click', function () { n.remove(); var x = halaman(); if (x) bukaMisi(x); });
      /* Ditunda: panel yang baru dipakai menyimpan biasanya menutup sesaat setelah ini. */
      setTimeout(function () {
        (document.querySelector('dialog[open]') || document.body).appendChild(n);
        setTimeout(function () { n.remove(); }, 8000);
      }, 700);
    });
  }
  window.addEventListener('mto:aksi', cekMisi);
  window.addEventListener('mto:misi', function () { var h = halaman(); if (h) bukaMisi(h); });

  function terlihat(e) {
    if (!e) return false;
    var r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
  }
  function cari(sel) {
    var a = document.querySelectorAll(sel);
    for (var i = 0; i < a.length; i++) if (terlihat(a[i])) return a[i];
    return null;
  }
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks) e.textContent = teks; return e; }

  /* Halaman siapa ini, dan apakah sudah siap dijelaskan. */
  function halaman() {
    var b = document.body;
    if (document.getElementById('gkApp')) {
      if (!b.classList.contains('mode-guru') && !b.classList.contains('lihat-guru')) return null;
      return { kunci: 'guru', tempat: '.pf-top-in', siap: cari('.gk-stat') };
    }
    var a = window.MTO_ADMIN;
    if (!a) return null;
    return {
      kunci: 'admin-' + (b.getAttribute('data-tampilan') || a.peran), tempat: '.adm-topbar-aksi',
      siap: cari(menu('tugas') + ', ' + menu('dealmaker') + ', ' + menu('dashboard'))
    };
  }
  function kunciSimpan(h) { return 'mto_tur:' + h.kunci + ':praktik'; }
  function sudah(h) { try { return !!localStorage.getItem(kunciSimpan(h)); } catch (e) { return true; } }
  function tandai(h) { try { localStorage.setItem(kunciSimpan(h), '1'); } catch (e) { /* abaikan */ } }

  /* Tombol "Panduan" dipasang begitu halaman guru/admin siap; latihan dibuka sekali bila tidak ada lapisan lain di atasnya. */
  function periksa() {
    var h = halaman();
    var tombol = document.getElementById('mtoPanduan');
    if (!h || !h.siap) return;
    if (!tombol) {
      var wadah = document.querySelector(h.tempat);
      if (!wadah) return;
      tombol = el('button', 'tur-panduan', '?'); tombol.appendChild(el('span', '', ' Panduan')); tombol.setAttribute('aria-label', 'Panduan'); tombol.type = 'button'; tombol.id = 'mtoPanduan';
      tombol.addEventListener('click', function () { var x = halaman(); if (x && x.siap) bukaMisi(x); });
      wadah.appendChild(tombol);
    }
    if (h.kunci === 'guru' && window.MTO_NOTIF && window.MTO_NOTIF.perlu() && !document.body.classList.contains('lihat-guru') && !(trial() && trial().aktif())) return; /* notifikasi didahulukan */
    if (h.kunci === 'admin-owner') return; /* Pembina tidak dibukakan otomatis; tampilan After Sales/Deal Maker tetap */
    if (h.kunci === 'guru' && document.body.classList.contains('gk-baca')) return; /* akun lihat-saja tidak punya latihan */
    if (sudah(h) || (trial() && trial().latihan()) || document.querySelector('dialog[open]')) return;
    var r = h.siap.getBoundingClientRect(), atas = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (atas && (h.siap === atas || h.siap.contains(atas))) { tandai(h); bukaMisi(h); }
  }
  setInterval(periksa, 1000);
})();
