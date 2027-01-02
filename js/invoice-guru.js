/* Invoice mukafaah guru per periode: dilihat, dicetak, atau disimpan sebagai PDF lewat menu cetak browser.
 * Angkanya sama dengan kartu Mukafaah (RPC guru_mukafaah). Tidak menyimpan apa pun ke database. */
(function () {
  'use strict';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function rp(n) { return 'Rp' + Number(n || 0).toLocaleString('id-ID'); }
  function tgl(s) { var p = String(s).slice(0, 10).split('-'); return +p[2] + ' ' + BULAN[+p[1] - 1] + ' ' + p[0]; }
  function kelas(k) { k = String(k || ''); return k.charAt(0).toUpperCase() + k.slice(1).toLowerCase(); }
  /* Nomor tetap: guru dan periode yang sama selalu mendapat nomor yang sama. */
  function nomor(p, guru) { var t = String(guru.email || guru.nama || ''), h = 7, i; for (i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1679616; return 'INV/' + p.periode + '-' + p.gelombang + '/' + ('0000' + h.toString(36).toUpperCase()).slice(-4); }
  function baris(a, b, cls) { var r = el('div', 'iv-baris' + (cls ? ' ' + cls : '')); r.append(el('span', '', a), el('b', '', b)); return r; }

  /* p = satu periode dari guru_mukafaah; guru = {nama, email}; opsi = {selesai, jenisKoreksi(kode), cetak()} */
  window.MTO_INVOICE = function (p, guru, opsi) {
    var lunas = !!(p.bayar && p.bayar.status === 'lunas'), status = lunas ? 'Sudah dibayar' : opsi.selesai ? 'Menunggu pembayaran' : 'Estimasi';
    var d = el('dialog', 'iv'), alat = el('div', 'iv-alat'), isi = el('article', 'iv-isi'), no = nomor(p, guru);
    d.setAttribute('aria-label', 'Invoice ' + p.periode + ' ' + p.gelombang);
    var tutup = el('button', 'iv-tbl', 'Tutup'), cetak = el('button', 'iv-tbl utama', 'Unduh PDF / cetak'); tutup.type = cetak.type = 'button';
    tutup.addEventListener('click', function () { d.close(); }); d.addEventListener('close', function () { d.remove(); });
    cetak.addEventListener('click', function () { var judul = document.title; document.title = 'Invoice ' + p.periode + '-' + p.gelombang + ' ' + (guru.nama || ''); if (!opsi.cetak || opsi.cetak(p) !== false) window.print(); document.title = judul; });
    alat.append(tutup, cetak);

    var kepala = el('header', 'iv-kepala'), logo = el('img'), kiri = el('div'), kanan = el('div', 'iv-kanan'); logo.src = 'img/logo-mahkota.png'; logo.alt = ''; logo.width = 52;
    kiri.append(el('b', '', 'Mahkota Tahfizh Online'), el('small', '', 'mahkotatahfizh.com')); kanan.append(el('h2', '', 'Invoice'), el('small', '', no)); kepala.append(logo, kiri, kanan); isi.appendChild(kepala);
    var info = el('div', 'iv-info');
    [['Untuk', guru.nama || '-'], ['Periode', p.periode + ' gelombang ' + p.gelombang], ['Masa belajar', tgl(p.mulai) + ' sampai ' + tgl(p.berakhir)], [lunas && p.bayar.dibayar_tgl ? 'Dibayar' : 'Jadwal cair', tgl(lunas && p.bayar.dibayar_tgl ? p.bayar.dibayar_tgl : p.cair)]].forEach(function (x) { var k = el('div'); k.append(el('small', '', x[0]), el('b', '', x[1])); info.appendChild(k); });
    isi.append(info, el('p', 'iv-status' + (lunas ? ' lunas' : ''), status));

    /* Ringkasan: paket x jadwal x jenis peserta x tarif */
    var grup = {}, urut = [];
    (p.rincian || []).forEach(function (r) { var k = [r.kelas, r.jadwal, r.tipe, r.tarif].join('|'); if (!grup[k]) { grup[k] = { r: r, n: 0, jml: 0 }; urut.push(k); } grup[k].n++; grup[k].jml += Number(r.tarif || 0); });
    isi.appendChild(el('h3', '', 'Ringkasan'));
    if (!urut.length) isi.appendChild(el('p', 'iv-ket', 'Belum ada murid yang tercatat di periode ini.'));
    urut.forEach(function (k) { var g = grup[k]; isi.appendChild(baris(kelas(g.r.kelas) + ', ' + (g.r.jadwal === 'weekend' ? 'weekend' : 'weekday') + ', peserta ' + (g.r.tipe === 'PB' ? 'baru' : 'lanjut') + ': ' + g.n + ' × ' + rp(g.r.tarif), rp(g.jml))); });
    (p.koreksi || []).forEach(function (c) { isi.appendChild(baris('Koreksi disetujui: ' + (c.murid || opsi.jenisKoreksi(c.kategori)), '+' + rp(c.jumlah))); });
    if (!lunas) isi.appendChild(baris('Total' + (status === 'Estimasi' ? ' (estimasi)' : ''), rp(p.total), 'iv-total'));
    else {
      /* Yang dibayar diambil dari catatan transfer, bukan dari hitungan sekarang (data murid bisa berubah sesudahnya). */
      var dasar = p.bayar.jumlah == null ? Number(p.total || 0) : Number(p.bayar.jumlah), terima = dasar;
      isi.append(baris('Jumlah menurut data murid sekarang', rp(p.total)), el('h3', '', 'Pembayaran'), baris('Ditransfer' + (p.bayar.dibayar_tgl ? ' ' + tgl(p.bayar.dibayar_tgl) : ''), rp(dasar)));
      (opsi.susulan || []).forEach(function (c) { terima += Number(c.selisih); isi.appendChild(baris('Kekurangan ditransfer' + (c.dibayar_tgl ? ' ' + tgl(c.dibayar_tgl) : ''), '+' + rp(c.selisih))); });
      (opsi.kembali || []).forEach(function (r) { terima -= Number(r.jumlah); isi.appendChild(baris('Kelebihan dikembalikan', '-' + rp(r.jumlah))); });
      isi.appendChild(baris('Total diterima', rp(terima), 'iv-total'));
      if (Number(p.total || 0) > terima) isi.appendChild(el('p', 'iv-ket', 'Hitungan sekarang lebih besar ' + rp(p.total - terima) + ' dari yang sudah ditransfer. Ajukan koreksi bila memang kurang.'));
    }

    if ((p.rincian || []).length) {
      isi.appendChild(el('h3', '', 'Daftar murid')); var ol = el('ol', 'iv-murid');
      p.rincian.forEach(function (r) { var li = el('li'); li.append(el('span', '', r.nama), el('small', '', kelas(r.kelas) + ' · ' + (r.jadwal === 'weekend' ? 'weekend' : 'weekday') + ' · peserta ' + (r.tipe === 'PB' ? 'baru' : 'lanjut')), el('b', '', rp(r.tarif))); ol.appendChild(li); });
      isi.appendChild(ol);
    }
    isi.appendChild(el('p', 'iv-ket', 'Belum termasuk bonus rapat dan bonus testimoni. ' + (status === 'Estimasi' ? 'Periode masih berjalan, jadi angkanya bisa berubah. ' : '') + 'Ada yang tidak sesuai? Ajukan koreksi dari kartu Mukafaah.'));
    var ttd = el('div', 'iv-ttd'); [['Penerima', guru.nama || ''], ['Mengetahui', 'Abdul Aziez Nashir']].forEach(function (x) { var k = el('div'); k.append(el('small', '', x[0]), el('b', '', x[1])); ttd.appendChild(k); }); isi.appendChild(ttd);
    isi.appendChild(el('p', 'iv-ket iv-layar', 'Di menu cetak, pilih "Simpan sebagai PDF". Bila menunya tidak muncul, buka halaman ini lewat Chrome.'));
    d.append(alat, isi); document.body.appendChild(d); d.showModal(); d.scrollTop = 0;
  };
})();
