/* Tahniah hafalan di panel Admin Medsos (hrd.html): daftar murid yang capaiannya perlu diberi ucapan selamat.
 * Data dari tabel tahniah lewat fungsi tahniah_daftar / tahniah_tandai. */
(function () {
  'use strict';
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function tombol(teks, klik) { var b = el('button', 'thn-tombol', teks); b.type = 'button'; b.addEventListener('click', klik); return b; }
  function ucapan(nama, capaian) {
    var juz = capaian.map(function (c) { return 'Juz ' + c.juz + ' (' + c.predikat + ')'; }).join(', ');
    return 'Barakallahu fiikum. Tahniah untuk ' + nama + ' atas capaian hafalan Al-Qur\'an: ' + juz +
      '.\n\nSemoga Allah menjaga hafalannya, memberkahinya, dan menjadikannya amal yang berat di timbangan. Aamiin.\n\nMahkota Tahfizh Online';
  }
  /* [1,2,3,29,30] -> "1–3, 29–30" supaya kartu tetap pendek */
  function rentang(angka) {
    var a = angka.slice().sort(function (x, y) { return x - y; }), hasil = [];
    for (var i = 0; i < a.length; i++) {
      var awal = a[i];
      while (a[i + 1] === a[i] + 1) i++;
      hasil.push(awal === a[i] ? String(awal) : awal + '–' + a[i]);
    }
    return hasil.join(', ');
  }
  function capaian(baris) {
    return ['Mumtaz', 'Jayyid Jiddan', 'Jayyid'].map(function (p) {
      var juz = baris.filter(function (r) { return r.predikat === p; }).map(function (r) { return r.juz; });
      return juz.length ? 'Juz ' + rentang(juz) + ' · ' + p : '';
    }).filter(Boolean);
  }
  function kelompok(baris) {
    var peta = {}, urut = [];
    baris.forEach(function (r) {
      var k = r.nama.toLowerCase() + '|' + r.status;
      if (!peta[k]) { peta[k] = { nama: r.nama, baris: [] }; urut.push(peta[k]); }
      peta[k].baris.push(r);
    });
    return urut;
  }
  window.MTO_TAHNIAH = {
    pasang: function (sb, wadah, tab) {
      var SEKALI = 10, batas = SEKALI, data = [], lihat = 'belum', lagi = tombol('', function () { batas += SEKALI; gambar(); }), kotak = el('section', 'thn'), saring = el('div', 'thn-saring'), cari = el('input'), info = el('p', 'thn-ket'), daftar = el('div');
      cari.type = 'search'; cari.placeholder = 'Cari nama murid atau guru'; cari.setAttribute('aria-label', 'Cari murid');
      cari.addEventListener('input', function () { batas = SEKALI; gambar(); });
      lagi.classList.add('thn-lagi'); lagi.hidden = true;
      var pilihan = [['belum', 'Belum diposting'], ['sudah', 'Sudah'], ['cek', 'Perlu dicek']].map(function (p) {
        var b = tombol(p[1], function () { lihat = p[0]; batas = SEKALI; gambar(); }); b.dataset.v = p[0]; saring.appendChild(b); return b;
      });
      kotak.append(el('h2', '', 'Tahniah hafalan'), saring, cari, info, daftar, lagi);
      wadah.appendChild(kotak);

      function masuk(k) {
        if (lihat === 'cek') return k.baris[0].status === 'cek';
        if (k.baris[0].status === 'cek') return false;
        return (lihat === 'sudah') === k.baris.every(function (r) { return r.diposting; });
      }
      function kartu(k) {
        var d = el('div', 'thn-kartu'), r0 = k.baris[0];
        d.appendChild(el('b', '', k.nama + (r0.jk ? (r0.jk === 'L' ? ' · Ikhwan' : ' · Akhwat') : '')));
        if (r0.status === 'siap') capaian(k.baris).forEach(function (t) { d.appendChild(el('span', '', t)); });
        d.appendChild(el('small', '', 'Pengajar: ' + (r0.guru || '-') + ' · data ' + (r0.periode || '-')));
        if (r0.catatan) d.appendChild(el('small', 'thn-cek', r0.catatan));
        if (r0.status === 'cek') return d;
        var aksi = el('div', 'thn-aksi'), baru = k.baris.filter(function (r) { return !r.diposting; });
        var salin = tombol('Salin ucapan', function () {
          var teks = ucapan(k.nama, lihat === 'sudah' ? k.baris : baru);
          navigator.clipboard.writeText(teks).then(function () { salin.textContent = 'Tersalin'; }, function () { window.prompt('Salin teks ini:', teks); });
        });
        var tandai = tombol(lihat === 'sudah' ? 'Batalkan tanda' : 'Tandai sudah diposting', function () {
          tandai.disabled = true;
          var kena = lihat === 'sudah' ? k.baris : baru, nilai = lihat !== 'sudah';
          sb.rpc('tahniah_tandai', { p_ids: kena.map(function (r) { return r.id; }), p_sudah: nilai }).then(function (x) {
            if (x.error) { tandai.disabled = false; info.textContent = x.error.message; return; }
            kena.forEach(function (r) { r.diposting = nilai; }); gambar();
          });
        });
        aksi.append(salin, tandai); d.appendChild(aksi); return d;
      }
      function gambar() {
        var c = cari.value.trim().toLowerCase();
        pilihan.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === lihat)); });
        var semua = kelompok(data).filter(masuk).filter(function (k) { return !c || (k.nama + ' ' + (k.baris[0].guru || '')).toLowerCase().indexOf(c) >= 0; });
        daftar.textContent = '';
        info.textContent = semua.length + ' murid' + (lihat === 'cek' ? '. Tanyakan pengajarnya dulu, jangan diposting.' : '. Pastikan murid atau walinya setuju namanya diposting.');
        semua.slice(0, batas).forEach(function (k) { daftar.appendChild(kartu(k)); });
        var sisa = semua.length - batas;
        lagi.hidden = sisa <= 0;
        if (sisa > 0) lagi.textContent = 'Tampilkan ' + Math.min(SEKALI, sisa) + ' lagi (sisa ' + sisa + ')';
        var antre = kelompok(data).filter(function (k) { return k.baris[0].status !== 'cek' && !k.baris.every(function (r) { return r.diposting; }); }).length;
        tab.textContent = 'Tahniah (' + antre + ')';
      }
      sb.rpc('tahniah_daftar').then(function (r) {
        if (r.error) { info.textContent = 'Daftar tahniah belum bisa dimuat: ' + r.error.message; return; }
        data = Array.isArray(r.data) ? r.data : []; gambar();
      });
    }
  };
})();
