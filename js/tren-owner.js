/* Tren per siklus (tanggal 10 s.d. 9) untuk Owner. Angka berasal dari rpc owner_tren_siklus,
 * yang memakai hitungan Beranda (owner_periode). Yang datanya belum ada ditulis "—", tidak ditebak. */
(function () {
  'use strict';
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var SIBUK = false;
  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function rp(n) { return n == null ? '—' : 'Rp' + Math.round(n).toLocaleString('id-ID'); }
  function rpS(n) {
    if (n == null) return '—';
    var a = Math.abs(n);
    if (a >= 1e6) return (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt';
    if (a >= 1e3) return Math.round(n / 1e3).toLocaleString('id-ID') + ' rb';
    return String(Math.round(n));
  }
  function angka(n) { return n == null ? '—' : Math.round(n).toLocaleString('id-ID'); }
  function persen(n) { return n == null ? '—' : n.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%'; }
  function tgl(iso) { var p = String(iso).split('-'); return Number(p[2]) + ' ' + BLN[p[1] - 1]; }
  function namaSiklus(s) { return BLN[String(s.mulai).split('-')[1] - 1]; }
  function bagi(a, b) { return a != null && b > 0 ? a / b : null; }

  function olah(s) {
    var u = s.uang || {}, b = s.biaya || {}, man = b.manual || {};
    var omset = Number(u.omset) || 0, lead = Number(s.lead) || 0;
    var guru = man.guru != null ? Number(man.guru) : (Number(b.guru_sistem) || null);
    var tim = man.tim != null ? Number(man.tim) : (Number(b.tim_sistem) || null);
    var mkt = man.marketing != null ? Number(man.marketing) : null;
    var timSebagian = man.tim == null && tim != null && Number(b.tim_gaji_n) < Number(b.tim_staf_n);
    var guruSistem = man.guru == null && guru != null;
    var laba = guru == null ? null : omset - guru - (tim || 0) - (mkt || 0);
    var pct = function (x) { var r = bagi(x, omset); return r == null ? null : r * 100; };
    var konv = bagi(Number(u.closing_baru) || 0, lead);
    return {
      s: s, label: namaSiklus(s), rentang: tgl(s.mulai) + ' – ' + tgl(s.akhir), berjalan: !!s.berjalan,
      omset: omset, baru: Number(u.omset_baru) || 0, du: Number(u.omset_du) || 0, pctDu: pct(Number(u.omset_du) || 0),
      closing: Number(u.closing) || 0, closingBaru: Number(u.closing_baru) || 0,
      lead: lead > 0 ? lead : null, konv: konv == null ? null : konv * 100,
      aov: bagi(omset, Number(u.closing) || 0), mkt: mkt, perLead: bagi(mkt, lead), rasioMkt: mkt == null ? null : pct(mkt),
      guru: guru, guruSistem: guruSistem, tim: tim, timSebagian: timSebagian, laba: laba,
      labaSementara: laba != null && (tim == null || mkt == null || timSebagian || guruSistem || s.berjalan)
    };
  }

  /* Grafik batang: seri = [{k, nama, warna}] (bertumpuk bila lebih dari satu). Ketuk atau arahkan untuk rincian. */
  function grafik(judul, data, seri, format, formatPendek) {
    var kartu = el('section', 'bd-kartu tr-kartu');
    kartu.appendChild(el('h2', 'bd-judul', judul));
    if (seri.length > 1) {
      var lg = el('div', 'tr-legenda');
      seri.forEach(function (x) { var s = el('span'), i = el('i'); i.style.background = x.warna; s.appendChild(i); s.appendChild(document.createTextNode(x.nama)); lg.appendChild(s); });
      kartu.appendChild(lg);
    }
    var total = data.map(function (d) {
      var v = null;
      seri.forEach(function (x) { if (d[x.k] != null) v = (v || 0) + d[x.k]; });
      return v;
    });
    var maks = Math.max.apply(null, total.map(function (v) { return v || 0; })) || 1;
    var rinci = el('p', 'tr-rinci'); rinci.setAttribute('role', 'status');
    var baris = el('div', 'tr-batang');
    function teks(d, i) {
      var t = d.rentang + (d.berjalan ? ' (masih berjalan)' : '') + ': ' + format(total[i]);
      if (seri.length > 1) t += ' · ' + seri.map(function (x) { return x.nama + ' ' + format(d[x.k]); }).join(', ');
      return t;
    }
    data.forEach(function (d, i) {
      var kol = el('button', 'tr-kolom' + (d.berjalan ? ' tr-jalan' : '')); kol.type = 'button';
      kol.setAttribute('aria-label', teks(d, i));
      kol.appendChild(el('b', '', total[i] == null ? '—' : formatPendek(total[i])));
      var tiang = el('span', 'tr-tiang');
      var isi = el('span', 'tr-isi'); isi.style.height = (total[i] ? Math.max(3, total[i] / maks * 100) : 0) + '%';
      seri.forEach(function (x) { if (d[x.k] > 0) { var p = el('i'); p.style.flexGrow = d[x.k]; p.style.background = x.warna; isi.appendChild(p); } });
      tiang.appendChild(isi); kol.appendChild(tiang);
      kol.appendChild(el('span', 'tr-label', d.label));
      function tampil() { rinci.textContent = teks(d, i); }
      kol.addEventListener('click', tampil); kol.addEventListener('mouseenter', tampil); kol.addEventListener('focus', tampil);
      baris.appendChild(kol);
    });
    kartu.appendChild(baris);
    if (data.length) rinci.textContent = teks(data[data.length - 1], data.length - 1);
    kartu.appendChild(rinci);
    return kartu;
  }

  function tabel(data) {
    var kartu = el('section', 'bd-kartu tr-kartu tr-lebar');
    kartu.appendChild(el('h2', 'bd-judul', 'Semua angka'));
    var w = el('div', 'ob-tabel-wrap'), t = el('table', 'ob-tabel tr-tabel');
    var h = el('tr'); h.appendChild(el('th', '', 'Siklus'));
    data.forEach(function (d) { var th = el('th', '', d.label + (d.berjalan ? '*' : '')); th.title = d.rentang; h.appendChild(th); });
    var th = el('thead'); th.appendChild(h); t.appendChild(th);
    var tb = el('tbody');
    [['Omzet', 'omset', rpS], ['Omzet peserta baru', 'baru', rpS], ['Omzet pendaftaran ulang', 'du', rpS], ['% pendaftaran ulang', 'pctDu', persen],
     ['Jumlah transaksi', 'closing', angka], ['Peserta baru', 'closingBaru', angka], ['Calon peserta', 'lead', angka], ['Konversi', 'konv', persen],
     ['Rata-rata per transaksi', 'aov', rpS], ['Biaya pemasaran', 'mkt', rpS], ['Biaya pemasaran per calon peserta', 'perLead', rpS], ['Rasio biaya pemasaran', 'rasioMkt', persen],
     ['Honor pengajar', 'guru', rpS], ['Gaji tim', 'tim', rpS], ['Laba', 'laba', rpS]].forEach(function (r) {
      var tr = el('tr'); tr.appendChild(el('th', '', r[0]));
      data.forEach(function (d) {
        var v = d[r[1]], teks = r[2](v);
        if (v != null && ((r[1] === 'laba' && d.labaSementara) || (r[1] === 'tim' && d.timSebagian) || (r[1] === 'guru' && d.guruSistem))) teks += ' †';
        tr.appendChild(el('td', v == null ? 'ob-redup' : '', teks));
      });
      tb.appendChild(tr);
    });
    t.appendChild(tb); w.appendChild(t); kartu.appendChild(w);
    kartu.appendChild(el('p', 'ob-catatan', '* Siklus masih berjalan. † Sementara: belum semua biaya tercatat. Laba = omzet dikurangi honor pengajar, gaji tim, dan biaya pemasaran. "—" berarti datanya belum ada.'));
    kartu.appendChild(el('p', 'ob-catatan', 'Honor pengajar dihitung dari pembayaran lunas untuk periode yang dimulai pada siklus tersebut (mulai P77). Data sebelum 10 Oktober belum lengkap.'));
    return kartu;
  }

  function gambar(d) {
    var wadah = document.getElementById('trIsi');
    var data = (d.siklus || []).map(olah);
    wadah.textContent = '';
    if (!data.length) { wadah.appendChild(el('p', 'bd-kosong', 'Belum ada data.')); return; }
    var biru = '#12805C', oranye = '#D9A93F', toska = '#34505E';
    wadah.appendChild(grafik('Omzet', data, [{ k: 'baru', nama: 'Peserta baru', warna: biru }, { k: 'du', nama: 'Pendaftaran ulang', warna: oranye }], rp, rpS));
    wadah.appendChild(grafik('Calon peserta', data, [{ k: 'lead', nama: 'Calon peserta', warna: biru }], angka, angka));
    wadah.appendChild(grafik('Tingkat konversi (peserta baru ÷ calon peserta)', data, [{ k: 'konv', nama: 'Konversi', warna: biru }], persen, persen));
    wadah.appendChild(grafik('Porsi pendaftaran ulang dari omzet', data, [{ k: 'pctDu', nama: 'Porsi', warna: biru }], persen, persen));
    wadah.appendChild(grafik('Biaya pemasaran', data, [{ k: 'mkt', nama: 'Pemasaran', warna: biru }], rp, rpS));
    wadah.appendChild(grafik('Biaya pemasaran per calon peserta', data, [{ k: 'perLead', nama: 'Per lead', warna: biru }], rp, rpS));
    wadah.appendChild(grafik('Rata-rata per transaksi', data, [{ k: 'aov', nama: 'Rata-rata', warna: biru }], rp, rpS));
    var paket = (d.paket || []).map(function (p) { return { label: p.periode, rentang: 'Periode ' + p.periode, silver: p.silver, gold: p.gold, platinum: p.platinum }; });
    if (paket.length) wadah.appendChild(grafik('Peserta per paket', paket, [{ k: 'silver', nama: 'Silver', warna: '#8FA3AD' }, { k: 'gold', nama: 'Gold', warna: oranye }, { k: 'platinum', nama: 'Platinum', warna: toska }], angka, angka));
    wadah.appendChild(tabel(data));
  }

  window.MTO_TREN = function () {
    var a = window.MTO_ADMIN, wadah = document.getElementById('trIsi');
    if (!a || a.peran !== 'owner' || !wadah || SIBUK) return;
    SIBUK = true;
    if (!wadah.firstChild) wadah.appendChild(el('p', 'bd-kosong', 'Memuat…'));
    function gagal(e) {
      console.error('Tren gagal dimuat', e);
      SIBUK = false;
      wadah.textContent = '';
      wadah.appendChild(el('p', 'bd-kosong', 'Tren belum bisa dimuat. Muat ulang halaman untuk mencoba lagi.'));
    }
    a.sb.rpc('owner_tren_siklus').then(function (r) {
      if (r.error || !r.data) { gagal(r.error); return; }
      try { gambar(r.data); SIBUK = false; } catch (e) { gagal(e); }
    }, gagal);
  };
})();
