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
    pasang: function (sb, wadah, sebelum) {
      var data = [], lihat = 'belum', kotak = el('section', 'thn'), saring = el('div', 'thn-saring'), cari = el('input'), info = el('p', 'thn-ket'), daftar = el('div');
      cari.type = 'search'; cari.placeholder = 'Cari nama murid atau guru'; cari.setAttribute('aria-label', 'Cari murid');
      cari.addEventListener('input', gambar);
      var pilihan = [['belum', 'Belum diposting'], ['sudah', 'Sudah'], ['cek', 'Perlu dicek']].map(function (p) {
        var b = tombol(p[1], function () { lihat = p[0]; gambar(); }); b.dataset.v = p[0]; saring.appendChild(b); return b;
      });
      kotak.append(el('h2', '', 'Tahniah hafalan'), saring, cari, info, daftar);
      wadah.insertBefore(kotak, sebelum || null);

      function masuk(k) {
        if (lihat === 'cek') return k.baris[0].status === 'cek';
        if (k.baris[0].status === 'cek') return false;
        return (lihat === 'sudah') === k.baris.every(function (r) { return r.diposting; });
      }
      function kartu(k) {
        var d = el('div', 'thn-kartu'), r0 = k.baris[0];
        d.appendChild(el('b', '', k.nama + (r0.jk ? (r0.jk === 'L' ? ' · Ikhwan' : ' · Akhwat') : '')));
        if (r0.status === 'siap') d.appendChild(el('span', '', k.baris.map(function (r) { return 'Juz ' + r.juz + ' · ' + r.predikat; }).join(' | ')));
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
        semua.forEach(function (k) { daftar.appendChild(kartu(k)); });
      }
      sb.rpc('tahniah_daftar').then(function (r) {
        if (r.error) { info.textContent = 'Daftar tahniah belum bisa dimuat: ' + r.error.message; return; }
        data = Array.isArray(r.data) ? r.data : []; gambar();
      });
    }
  };
})();
