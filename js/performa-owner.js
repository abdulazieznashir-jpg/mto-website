/* "Performa perusahaan" di Beranda Owner: susunan mengikuti Dashboard Aliba.
 * Datanya dari owner_periode yang sama dengan kartu lain; yang belum ada ditulis "Belum ada", tidak ditebak. */
(function () {
  'use strict';
  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function rp(n) { return n == null ? null : (n < 0 ? '−' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID'); }
  function angka(n) { return n == null ? null : Math.round(n).toLocaleString('id-ID'); }
  function persen(a, b) { return a != null && b > 0 ? (a / b * 100).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '%' : null; }
  function bagi(a, b) { return a != null && b > 0 ? a / b : null; }

  function petak(judul, nilai, warna, ket) {
    var k = el('div', 'pf-petak pf-' + warna);
    k.appendChild(el('span', 'pf-judul', judul));
    k.appendChild(el('b', 'pf-nilai' + (nilai == null ? ' pf-kosong' : ''), nilai == null ? 'Belum ada' : nilai));
    if (ket) k.appendChild(el('small', '', ket));
    return k;
  }
  function baris(kelas, isi) { var d = el('div', 'pf-baris ' + kelas); isi.forEach(function (x) { d.appendChild(x); }); return d; }

  function tgl(iso) { return new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); }

  window.MTO_PERFORMA = function (p, r) {
    var w = document.getElementById('pfIsi'); if (!w) return;
    var u = (p.uang || {}).ini || {}, by = p.biaya || {}, man = by.manual || {}, siklus = !!r.siklus;
    var omset = Number(u.omset) || 0, closing = Number(u.closing) || 0, lead = Number((p.corong || {}).lead) || 0;
    var guru = !siklus ? null : man.guru != null ? Number(man.guru) : (Number(by.guru_sistem) || null);
    var tim = !siklus ? null : man.tim != null ? Number(man.tim) : (Number(by.tim_sistem) || null);
    var mkt = !siklus || man.marketing == null ? null : Number(man.marketing);
    var timSebagian = tim != null && man.tim == null && Number(by.tim_gaji_n) < Number(by.tim_staf_n);
    var guruSebagian = guru != null && man.guru == null && r.berjalan;
    var semua = guru == null || tim == null ? null : guru + tim;
    var gajiSebagian = semua != null && (timSebagian || guruSebagian);
    var laba = guru == null ? null : omset - guru - (tim || 0) - (mkt || 0);
    var labaSementara = laba != null && (tim == null || mkt == null || timSebagian || r.berjalan);
    var ketSiklus = siklus ? '' : 'Tersedia per siklus';
    var S = 'Angka sementara';
    var paket = siklus ? (by.paket || null) : null;
    function pk(n) { return paket && Number(paket.periode_n) > 0 ? angka(paket[n]) : null; }
    var ketPaket = !siklus ? ketSiklus : (paket && paket.periode ? 'Periode ' + paket.periode : '');

    document.getElementById('pfRentang').textContent = (siklus ? 'Siklus ' : 'Periode ') + (r.rentang || (tgl(r.mulai) + ' – ' + tgl(r.akhir))) + (r.berjalan ? ' · masih berjalan' : '');
    w.textContent = '';
    w.appendChild(baris('pf-2', [
      petak('Omzet', rp(omset), 'utama'),
      petak('Biaya pemasaran', rp(mkt), 'iklan', ketSiklus || (mkt == null ? 'Belum diinput' : ''))
    ]));
    w.appendChild(baris('pf-3', [
      petak('Omzet peserta baru', rp(Number(u.omset_baru) || 0), 'kuning'),
      petak('Omzet pendaftaran ulang', rp(Number(u.omset_du) || 0), 'hijau'),
      petak('Tingkat konversi', persen(Number(u.closing_baru) || 0, lead), 'hijau', 'peserta baru ÷ calon peserta')
    ]));
    w.appendChild(baris('pf-3', [
      petak('Rasio biaya pemasaran', persen(mkt, omset), 'hijau', ketSiklus),
      petak('Jumlah transaksi', angka(closing), 'hijau', 'seluruh pembayaran'),
      petak('Pendaftaran ulang', angka(Number(u.closing_du) || 0), 'hijau')
    ]));
    w.appendChild(baris('pf-3', [
      petak('Biaya per calon peserta', rp(bagi(mkt, lead)), 'kuning', ketSiklus),
      petak('Rata-rata per transaksi', rp(bagi(omset, closing)), 'hijau'),
      petak('Calon peserta', lead > 0 ? angka(lead) : null, 'kuning')
    ]));
    w.appendChild(baris('pf-3', [
      petak('Rasio gaji tim', persen(tim, omset), 'hijau', ketSiklus || (timSebagian ? S : '')),
      petak('Rasio honor pengajar', persen(guru, omset), 'kuning', ketSiklus || (guruSebagian ? S : '')),
      petak('Rasio total SDM', persen(semua, omset), 'hijau', ketSiklus || (gajiSebagian ? S : ''))
    ]));
    w.appendChild(baris('pf-3', [
      petak('Total gaji tim', rp(tim), 'hijau', ketSiklus || (timSebagian ? S : '')),
      petak('Total honor pengajar', rp(guru), 'hijau', ketSiklus || (guruSebagian ? S : '')),
      petak('Total biaya SDM', rp(semua), 'hijau', ketSiklus || (gajiSebagian ? S : ''))
    ]));
    w.appendChild(baris('pf-2', [
      petak('Margin laba', persen(laba, omset), 'hijau', ketSiklus || (labaSementara ? S : '')),
      petak('Laba', rp(laba), 'kuning', ketSiklus || (labaSementara ? S : ''))
    ]));
    w.appendChild(baris('pf-3', [
      petak('Peserta Silver', pk('silver'), 'hijau', ketPaket),
      petak('Peserta Gold', pk('gold'), 'kuning', ketPaket),
      petak('Peserta Platinum', pk('platinum'), 'hijau', ketPaket)
    ]));
  };
})();
