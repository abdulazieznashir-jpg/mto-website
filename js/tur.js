/* Tutorial pengenalan untuk guru dan admin: sorot satu bagian, jelaskan, Lanjut / Kembali / Lewati.
 * Otomatis sekali per perangkat; bisa diputar lagi lewat tombol "Panduan".
 * Langkah yang targetnya tidak terlihat (misalnya menu di luar peran orang itu) dilewati otomatis.
 * Setelah tutorial ada MISI LATIHAN: praktek langsung di Mode Latihan (js/mode-trial.js), tidak ada yang tersimpan.
 * Menambah atau mengubah penjelasan cukup di daftar GURU / ADMIN di bawah; naikkan VERSI agar tampil lagi ke semua orang. */
(function () {
  'use strict';
  var VERSI = '2';

  function menu(h) { return '.adm-nav a[href="#' + h + '"], .adm-bottomnav a[href="#' + h + '"], .adm-bottomnav a.nb-lebih[href="#' + h + '"] ~ #btnLainnya'; }
  var LAPOR = { sel: '#mtoLapor', judul: 'Ada yang salah? Lapor di sini', teks: 'Tekan di halaman yang bermasalah: gambar layar diambil otomatis, lingkari bagiannya, tulis catatan, lalu kirim. Tidak perlu lewat WhatsApp. Tombolnya bisa digeser naik-turun.' };
  var TUTUP = { judul: 'Panduan lengkap', teks: 'Tombol ini membuka panduan dan latihan praktik kapan saja.', sel: '#mtoPanduan' };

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
    guru_kelas_ubah: 'Catatan murid diubah', guru_koreksi_sesi: 'Koreksi jam', guru_ubah_waktu: 'Waktu belajar diubah', guru_atur_jadwal: 'Waktu belajar murid disimpan', sesi_masuk: 'Absen masuk', absen_masuk: 'Absen masuk',
    tugas_set_status: 'Status tugas diubah', tambahan_status: 'Status tugas diubah', tambahan_buat: 'Tugas tambahan dibuat', buat_draf_peserta: 'Data peserta ditambah',
    dm_simpan_draf_sheet: 'Data peserta disimpan', admin_buat_isu: 'Masalah dicatat'
  };
  function trial() { return window.MTO_TRIAL; }
  function contoh() { return window.MTO_CONTOH; }
  if (contoh()) MISI.guru = contoh().daftar.map(function (m) { return { id: m.id, judul: m.judul, cara: m.ket, aksi: [m.aksi] }; });
  function daftarMisi(h) { return MISI[h.kunci === 'guru' ? 'guru' : 'admin'].filter(function (m) { return h.kunci === 'guru' || cari(m.ada); }); }
  function kunciMisi(h, m) { return 'mto_misi:' + h.kunci + ':' + m.id; }
  function misiSelesai(h, m) { try { return !!localStorage.getItem(kunciMisi(h, m)); } catch (e) { return false; } }

  /* Guru memakai pusat panduan berfolder (js/panduan-guru.js); "bebas" = latihan bebas dan hasilnya. */
  function bukaMisi(h, bebas, dasar) {
    if (document.querySelector('dialog.tur')) return;
    /* After Sales dan Deal Maker: latihan praktik di js/latihan-admin.js; misi lama tetap bisa dibuka dari sana. */
    if (h.kunci !== 'guru' && !bebas && !dasar && !(trial() && trial().latihan()) && window.MTO_AKADEMI && window.MTO_AKADEMI.ada()) {
      window.MTO_AKADEMI.buka({ misi: function () { bukaMisi(h, false, true); }, tur: function () { mulai(h); } });
      return;
    }
    if (h.kunci === 'guru' && !bebas && window.MTO_PANDUAN) {
      window.MTO_PANDUAN.buka({
        bebas: function () { bukaMisi(h, true); },
        tur: function () { mulai(h); },
        sorot: function (langkah, kembali) {
          var saya = document.querySelector('.pf-tab[data-tab="saya"]'); if (saya) saya.click();
          mulai({ kunci: h.kunci, langkah: [langkah], tunggal: kembali });
        }
      });
      return;
    }
    var dlg = el('dialog', 'tur-misi'), isi = el('div', 'tur-misi-isi'), t = trial(), jalan = !!(t && t.latihan());
    var daftar = h.kunci === 'guru' && window.MTO_PANDUAN ? [] : daftarMisi(h), beres = daftar.filter(function (m) { return misiSelesai(h, m); }).length;
    function tombol(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', klik); return b; }
    function tutup() { if (dlg.open) dlg.close(); dlg.remove(); }
    if (bebas) isi.append(el('h2', '', 'Latihan bebas'), el('p', 'tur-misi-ket', 'Semua tombol boleh dicoba dengan murid Anda sendiri. Selama latihan tidak ada yang disimpan.'),
      tombol('tur-balik', '‹ Kembali ke Panduan', function () { tutup(); bukaMisi(h); }));
    else isi.append(el('h2', '', beres === daftar.length && daftar.length ? 'Semua misi selesai 🎉' : 'Misi latihan'),
      el('p', 'tur-misi-ket', beres + ' dari ' + daftar.length + ' selesai. ' + (h.kunci === 'guru' ? 'Setiap misi punya contoh soal; tombol yang harus ditekan ditunjukkan satu per satu. ' : '') + 'Latihan tidak disimpan dan tidak mengubah data asli.'));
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
    if (!bebas) isi.append(tombol('tur-balik', 'Putar ulang tutorial', function () { tutup(); mulai(h); }));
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

  var GURU = [
    { judul: 'Selamat datang, Ustadz/Ustadzah', teks: 'Kami tunjukkan cara memakai halaman ini. Kurang lebih satu menit.' },
    { sel: '.gk-stat', judul: 'Ringkasan', teks: 'Jumlah murid aktif, rata-rata kehadiran, dan murid lama Anda.' },
    { sel: '.gk-seg [data-tab="aktif"]', buka: '.gk-seg [data-tab="aktif"]', judul: 'Murid aktif', teks: 'Daftar murid yang sedang Anda ajar di periode ini.' },
    { sel: '.gk-kartu [data-aksi="lapor"]', judul: 'Lapor sesi', teks: 'Selesai mengajar, ketuk ini untuk mencatat kehadiran dan capaian murid.' },
    { sel: '.gk-kartu .gk-aksi-sek', judul: 'Detail, waktu, catatan', teks: 'Detail: riwayat sesi. Isi jam atau Ubah waktu: atur hari dan jam belajar. Catatan: data dan target murid.' },
    { sel: '.gk-absen-btn', judul: 'Absen semua murid', teks: 'Mencatat kehadiran beberapa murid sekaligus.' },
    { sel: '.gk-seg [data-tab="jadwal"]', judul: 'Jadwal', teks: 'Jadwal mengajar mingguan dan jam kosong Anda.' },
    { sel: '.gk-hari-tab', buka: '.gk-seg [data-tab="jadwal"]', judul: 'Pilih hari', teks: 'Angka = jumlah sesi. Titik hijau = ada jam kosong.' },
    { sel: '.gk-hari-kepala .gk-tbl', judul: 'Atur jam kosong', teks: 'Isi jam Anda siap menerima murid baru, lalu ketuk Simpan. Tim After Sales menempatkan murid di jam itu.' },
    { sel: '.gk-seg [data-tab="mukafaah"]', judul: 'Mukafaah', teks: 'Rincian mukafaah Anda.' },
    { sel: '.pf-tab[data-tab="notifikasi"]', judul: 'Notifikasi', teks: 'Kabar dan pengingat penting. Angka merah berarti ada yang belum dibaca.' },
    LAPOR,
    TUTUP
  ];

  var ADMIN = [
    { judul: 'Selamat datang', teks: 'Kami tunjukkan menu yang bisa Anda pakai. Kurang lebih satu menit.' },
    { sel: menu('dashboard'), judul: 'Beranda', teks: 'Ringkasan pekerjaan dan angka terbaru.' },
    { sel: menu('dealmaker'), judul: 'Deal Maker', teks: 'Tambah data peserta dan kerjakan antrean: Verifikasi, Follow up, Closing.' },
    { sel: menu('followup'), judul: 'Follow Up', teks: 'Calon peserta yang perlu dihubungi, dikelompokkan per tahap.' },
    { sel: menu('tugas'), judul: 'Tugas', teks: 'Tugas harian dan absensi Anda.' },
    { sel: menu('murid'), judul: 'Peserta', teks: 'Peserta yang sudah masuk grup dan menunggu pengajar.' },
    { sel: menu('pengajar'), judul: 'Halaqoh', teks: 'Kapasitas, retensi, dan perubahan penting tiap pengajar.' },
    { sel: menu('transkrip'), judul: 'Transkrip', teks: 'Transkrip chat dan hasil bacaannya.' },
    { sel: menu('masalah'), judul: 'Masalah', teks: 'Data yang belum sesuai. Perbaiki datanya, lalu tandai selesai.' },
    { sel: menu('notifikasi'), judul: 'Notifikasi', teks: 'Kabar terbaru yang perlu ditindaklanjuti.' },
    { sel: '#topCari', judul: 'Cari murid', teks: 'Cari data seorang murid dengan cepat.' },
    { sel: '#admSwitchBtn', judul: 'Pindah tampilan', teks: 'Melihat halaman seperti yang dilihat anggota tim.' },
    LAPOR,
    TUTUP
  ];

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
      return { kunci: 'guru', langkah: GURU, tempat: '.pf-top-in', siap: cari('.gk-stat') };
    }
    var a = window.MTO_ADMIN;
    if (!a) return null;
    return {
      kunci: 'admin-' + (b.getAttribute('data-tampilan') || a.peran), langkah: ADMIN, tempat: '.adm-topbar-aksi',
      siap: cari(menu('tugas') + ', ' + menu('dealmaker') + ', ' + menu('dashboard'))
    };
  }
  function kunciSimpan(h) { return 'mto_tur:' + h.kunci + ':' + (h.kunci === 'guru' ? VERSI : '3'); }
  function sudah(h) { try { return !!localStorage.getItem(kunciSimpan(h)); } catch (e) { return true; } }
  function tandai(h) { try { localStorage.setItem(kunciSimpan(h), '1'); } catch (e) { /* abaikan */ } }

  var aktif = null;
  function mulai(h) {
    if (aktif) return;
    var tabAwal = document.querySelector('.gk-seg [aria-selected="true"]');
    tabAwal = tabAwal && tabAwal.getAttribute('data-tab');
    var dlg = el('dialog', 'tur'), sorot = el('div', 'tur-sorot'), kartu = el('div', 'tur-kartu');
    var urutan = el('p', 'tur-urutan'), judul = el('h2', 'tur-judul'), teks = el('p', 'tur-teks'), aksi = el('div', 'tur-aksi');
    var lewati = el('button', 'tur-lewati', 'Lewati'), balik = el('button', 'tur-balik', 'Kembali'), lanjut = el('button', 'tur-lanjut');
    lewati.type = balik.type = lanjut.type = 'button';
    judul.id = 'turJudul'; dlg.setAttribute('aria-labelledby', 'turJudul'); kartu.setAttribute('aria-live', 'polite');
    aksi.append(lewati, balik, lanjut); kartu.append(urutan, judul, teks, aksi); dlg.append(sorot, kartu);
    document.body.appendChild(dlg);

    var tabAktif = cari('.gk-seg [data-tab="aktif"]');
    if (tabAktif && tabAwal !== 'aktif') tabAktif.click(); /* kartu murid hanya ada di tab ini */
    /* Langkah di tab lain (ada "buka") tetap dihitung; sisanya hanya bila targetnya ada sekarang. */
    var tabLain = false;
    var daftar = h.langkah.filter(function (s) {
      if (s.buka && !cari(s.buka)) return false;
      if (s.buka) tabLain = s.buka.indexOf('jadwal') >= 0;
      return h.tunggal || !s.sel || s === TUTUP || tabLain || !!cari(s.sel);
    });
    var i = 0, target = null, tunggu = 0, ketemu = false;
    if (!daftar.length) { dlg.remove(); if (h.tunggal) h.tunggal(false); return; } /* tabnya belum ada */

    function letakkan() {
      var tinggi = window.innerHeight, lebar = window.innerWidth;
      var k = kartu.getBoundingClientRect();
      if (!target) {
        sorot.style.cssText = 'left:50%;top:50%;width:0;height:0';
        kartu.style.left = Math.max(12, (lebar - k.width) / 2) + 'px'; kartu.style.top = Math.max(12, (tinggi - k.height) / 2) + 'px';
        return;
      }
      var r = target.getBoundingClientRect();
      sorot.style.cssText = 'left:' + (r.left - 6) + 'px;top:' + (r.top - 6) + 'px;width:' + (r.width + 12) + 'px;height:' + (r.height + 12) + 'px';
      var bawah = r.bottom + 18, atas = r.top - k.height - 18;
      var y = bawah + k.height <= tinggi - 8 ? bawah : (atas >= 8 ? atas : tinggi - k.height - 8);
      /* Menu samping (PC): kartu di sebelah kanan supaya tidak menutupi menu lain. */
      var x = r.left + r.width / 2 - k.width / 2;
      if (lebar >= 900 && r.right < 300) { x = r.right + 18; y = Math.min(Math.max(8, r.top), tinggi - k.height - 8); }
      kartu.style.left = Math.min(Math.max(12, x), lebar - k.width - 12) + 'px';
      kartu.style.top = Math.min(Math.max(8, y), Math.max(8, tinggi - k.height - 8)) + 'px';
    }

    function tampil(arah) {
      clearTimeout(tunggu);
      var s = daftar[i];
      if (s.buka) { var t = cari(s.buka); if (t && t.getAttribute('aria-selected') !== 'true') t.click(); }
      else if (s.sel && s.sel.indexOf('.gk-seg') !== 0 && /gk-(kartu|absen)/.test(s.sel)) { var t2 = cari('.gk-seg [data-tab="aktif"]'); if (t2 && t2.getAttribute('aria-selected') !== 'true') t2.click(); }
      else if (s.sel && /gk-hari/.test(s.sel)) { var t3 = cari('.gk-seg [data-tab="jadwal"]'); if (t3 && t3.getAttribute('aria-selected') !== 'true') t3.click(); }
      var coba = 0;
      (function temukan() {
        target = s.sel ? cari(s.sel) : null;
        if (s.sel && !target && coba++ < 20) { tunggu = setTimeout(temukan, 150); return; }
        if (s.sel && !target && h.tunggal) { tutup(); return; }
        if (s.sel && !target) { daftar.splice(i, 1); if (arah < 0 || i >= daftar.length) i--; tampil(arah); return; }
        if (target) target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        urutan.textContent = (i + 1) + ' dari ' + daftar.length;
        judul.textContent = s.judul; teks.textContent = s.teks;
        balik.hidden = i === 0; lewati.hidden = i === daftar.length - 1;
        if (h.tunggal) { ketemu = true; urutan.textContent = ''; lewati.hidden = true; }
        lanjut.textContent = h.tunggal ? 'Mengerti' : i === daftar.length - 1 ? (h.kunci === 'guru' ? 'Buka panduan' : 'Lihat misi') : (i === 0 ? 'Mulai' : 'Paham, lanjut');
        letakkan(); lanjut.focus({ preventScroll: true });
      })();
    }

    function tutup(keMisi) {
      if (!aktif) return;
      aktif = null; clearTimeout(tunggu); if (!h.tunggal) tandai(h);
      window.removeEventListener('resize', letakkan);
      window.removeEventListener('scroll', letakkan, true);
      if (dlg.open) dlg.close();
      dlg.remove();
      if (tabAwal) { var t = cari('.gk-seg [data-tab="' + tabAwal + '"]'); if (t) t.click(); }
      window.scrollTo(0, 0);
      if (h.tunggal) { var k = h.tunggal; setTimeout(function () { k(ketemu); }, 0); }
      else if (keMisi === true) bukaMisi(h);
    }
    lanjut.addEventListener('click', function () { if (i >= daftar.length - 1) tutup(true); else { i++; tampil(1); } });
    balik.addEventListener('click', function () { if (i > 0) { i--; tampil(-1); } });
    lewati.addEventListener('click', tutup);
    dlg.addEventListener('close', tutup);
    window.addEventListener('resize', letakkan);
    window.addEventListener('scroll', letakkan, true);
    aktif = dlg;
    dlg.showModal();
    tampil(1);
  }

  /* Tombol "Panduan" dipasang begitu halaman guru/admin siap; tutorial pertama dibuka bila tidak ada lapisan lain di atasnya. */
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
    if (h.kunci === 'admin-owner') return; /* Pembina tidak diberi tutorial otomatis; tampilan After Sales/Deal Maker tetap */
    if (aktif || sudah(h) || (trial() && trial().latihan()) || document.querySelector('dialog[open]')) return;
    var r = h.siap.getBoundingClientRect(), atas = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (atas && (h.siap === atas || h.siap.contains(atas))) mulai(h);
  }
  setInterval(periksa, 1000);
})();
