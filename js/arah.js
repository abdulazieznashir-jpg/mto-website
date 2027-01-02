/* Target & Strategi (khusus Pembina): target besar dan pecahannya, KPI tiap orang, tabel iklan, kritik/saran/alasan batal, antrean inovasi.
 * Isinya dari database (RPC arah_data, arah_iklan, arah_suara, inovasi_daftar). Berkas ini publik: jangan menulis angka target di sini. */
(function () {
  'use strict';
  var K = window.MTO_KPI; if (!K) return;
  var el = K.el, btn = K.btn, angka = K.angka, rp = K.rp, jt = K.jt, tgl = K.tgl, toast = K.toast;
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var TAB = [['target', 'Target'], ['tim', 'Tim'], ['iklan', 'Iklan'], ['suara', 'Kritik & saran'], ['inovasi', 'Inovasi']];
  var PERAN = { owner: 'Pembina', dealmaker: 'Deal Maker', aftersales: 'After Sales', medsos: 'Admin Medsos', hrd: 'HRD dan QC' };
  var JENIS = { kritik: 'Kritik', saran: 'Saran', batal: 'Calon batal', berhenti: 'Berhenti' };
  var KATEGORI = ['Marketing', 'Penjualan', 'Peserta & Retensi', 'Produk & Program', 'Operasional', 'Tim & SOP'];
  var aktif = /[?&]tab=suara\b/.test(location.search) ? 'suara' : 'target', DATA = {}, nomor = 0, saring = 'semua', siklusIklan = null, rangka = null;

  function sb() { return window.MTO_ADMIN && window.MTO_ADMIN.sb; }
  function boleh() { var t = document.body.getAttribute('data-tampilan'); return !!(window.MTO_ADMIN && window.MTO_ADMIN.peran === 'owner') && (!t || t === 'owner'); }
  function rpc(n, a) { return Promise.resolve(sb().rpc(n, a || {})).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; }); }
  function kartu(judul, ket, cls) { var k = el('section', 'ar-kartu' + (cls ? ' ' + cls : '')); if (judul) k.appendChild(el('h2', '', judul)); if (ket) k.appendChild(el('p', 'ar-ket', ket)); return k; }
  function lipat(judul, isi) { var d = el('details'); d.append(el('summary', '', judul)); [].concat(isi).forEach(function (x) { if (x) d.appendChild(x); }); return d; }
  function bulanTeks(s) { var p = s.split('-'); return BULAN[+p[1] - 1] + ' ' + p[0]; }
  function bagi(a, b) { return a == null || !Number(b) ? null : Number(a) / Number(b); }
  /* Jalankan simpan: tombol dikunci, pesan salah di dekatnya. */
  function simpan(b, salah, janji, selesai) {
    b.disabled = true; if (salah) salah.textContent = '';
    janji.then(function (d) { b.disabled = false; selesai(d); }, function (e) { b.disabled = false; if (salah) salah.textContent = e.message; else toast(e.message, true); });
  }
  function isian(label, tipe, nilai, lain) {
    var l = el('label', '', label), i = el(tipe === 'area' ? 'textarea' : tipe === 'pilih' ? 'select' : 'input');
    if (tipe === 'pilih') (lain || []).forEach(function (o) { i.appendChild(new Option(o[1], o[0])); }); else if (tipe !== 'area') i.type = tipe; else i.rows = 3;
    if (tipe === 'uang') { i.type = 'text'; i.inputMode = 'numeric'; i.addEventListener('input', function () { var d = i.value.replace(/\D/g, ''); i.value = d ? Number(d).toLocaleString('id-ID') : ''; }); nilai = nilai == null ? '' : Number(nilai).toLocaleString('id-ID'); }
    i.value = nilai == null ? '' : nilai; l.appendChild(i); l.isi = i; return l;
  }
  function digit(i) { return Number(i.value.replace(/\D/g, '')) || null; }
  function formulir(bagian, teks, kirim, batal) {
    var f = el('form', 'ar-form'), s = el('p', 'ar-salah'), a = el('div', 'ar-aksi'), b = el('button', 'ar-tbl utama', teks); b.type = 'submit'; s.setAttribute('role', 'alert'); f.noValidate = true;
    bagian.forEach(function (x) { f.appendChild(x); }); a.appendChild(b); if (batal) a.appendChild(btn('ar-tbl', 'Batal', batal)); f.append(s, a);
    f.addEventListener('submit', function (e) { e.preventDefault(); kirim(b, s); });
    return f;
  }
  function tabel(kepala, baris, kaki) {
    var w = el('div', 'ar-gulir'), t = el('table', 'ar-tabel'), h = el('tr'), b = el('tbody'), th = el('thead'); w.tabIndex = 0; w.setAttribute('role', 'region'); w.setAttribute('aria-label', 'Tabel, geser ke samping');
    kepala.forEach(function (x) { var c = el('th', '', x); c.scope = 'col'; h.appendChild(c); }); th.appendChild(h); t.append(th, b);
    function tr(r) { var e = el('tr', r.kini ? 'kini' : ''); r.sel.forEach(function (c) { var d = el('td', (c && c.cls) || ''); if (c && c.nodeType) d.appendChild(c); else d.textContent = c == null ? '–' : c.teks !== undefined ? (c.teks == null ? '–' : c.teks) : c; e.appendChild(d); }); return e; }
    baris.forEach(function (r) { b.appendChild(tr(r)); }); if (kaki) { var f = el('tfoot'); f.appendChild(tr(kaki)); t.appendChild(f); }
    w.appendChild(t); return w;
  }

  /* ---------- Target ---------- */
  function butirTarget(d) {
    var t = d.target || {}, n = d.nilai;
    return [['omzet', 'Omzet', 'rupiah'], ['omzet_baru', 'Omzet peserta baru', 'rupiah'], ['omzet_du', 'Omzet daftar ulang', 'rupiah'], ['closing_baru', 'Peserta baru', 'angka'], ['leads', 'Calon peserta', 'angka'], ['biaya_iklan', 'Biaya iklan', 'rupiah', 'turun']]
      .map(function (x) { return { kode: x[0], nama: x[1], satuan: x[2], arah: x[3] || 'naik', kumulatif: true, nilai: n[x[0]], target: t[x[0]] }; });
  }
  var KERJA = { omzet: 'Lihat pecahannya di bawah: bagian mana yang paling kurang.', omzet_baru: 'Dikerjakan Deal Maker.', omzet_du: 'Dikerjakan After Sales.', closing_baru: 'Dikerjakan Deal Maker.', leads: 'Dikerjakan iklan dan Admin Medsos.', biaya_iklan: 'Tahan pengeluaran iklan sampai siklus berganti.' };
  function paling(d) { return butirTarget(d).map(function (k) { return { k: k, s: K.keadaan(k, d) }; }).filter(function (x) { return x.k.target != null && x.k.nilai != null; }).sort(function (a, b) { return a.s.beda - b.s.beda; })[0]; }
  function kartuFokus(d, tautan) {
    var x = paling(d), k = el('section', 'ar-kartu ar-fokus ar-lebar');
    if (!x) { k.append(el('small', '', 'Target siklus ini'), el('b', '', 'Belum diisi')); return k; }
    var bahaya = x.s.beda < 0;
    k.append(el('small', '', bahaya ? 'Paling perlu dikejar, sisa ' + (d.hari_total - d.hari_ke + 1) + ' hari' : 'Target siklus ini, sisa ' + (d.hari_total - d.hari_ke + 1) + ' hari'),
      el('b', '', bahaya ? x.k.nama + ': ' + K.nilai(x.k.nilai, x.k.satuan) + ' dari ' + K.nilai(x.k.target, x.k.satuan) : 'Semua sesuai jadwal'),
      el('p', '', bahaya ? x.s.teks + '. ' + (KERJA[x.k.kode] || '') : 'Omzet ' + K.nilai(d.nilai.omzet, 'rupiah') + ' dari ' + K.nilai((d.target || {}).omzet, 'rupiah') + '.'));
    if (tautan) { var a = el('a', 'ar-tbl', 'Buka Target & Strategi'); a.href = '#arah'; k.appendChild(a); }
    return k;
  }
  function tabTarget(w, d) {
    w.appendChild(kartuFokus(d));
    var k1 = kartu('Siklus ini', tgl(d.mulai) + ' sampai ' + tgl(d.akhir, true) + ', hari ke-' + d.hari_ke + ' dari ' + d.hari_total + '. Garis hitam = seharusnya sudah sampai situ hari ini.');
    butirTarget(d).forEach(function (k) { k1.appendChild(K.baris(k, d)); });
    w.appendChild(k1);

    var k2 = kartu('Fokus tiap orang', 'Satu hal yang paling perlu dikejar masing-masing.');
    d.tim.forEach(function (o) {
      var f = o.kpi.filter(function (k) { return !k.standar && k.nilai != null && k.target != null; }).map(function (k) { return { k: k, s: K.keadaan(k, d) }; }).sort(function (a, b) { return a.s.beda - b.s.beda; })[0];
      var r = el('div', 'ar-baris'), kiri = el('div'); kiri.append(el('span', '', o.nama), el('small', '', PERAN[o.peran] + (f ? ' · ' + (f.s.beda < 0 ? f.k.nama + '. ' + f.s.teks : 'sesuai jadwal') : '')));
      r.append(kiri, el('b', '', f && f.s.beda < 0 ? K.nilai(f.k.nilai, f.k.satuan) + ' / ' + K.nilai(f.k.target, f.k.satuan) : '✓')); k2.appendChild(r);
    });
    var a2 = el('div', 'ar-aksi'); a2.appendChild(btn('ar-tbl', 'Lihat target semua orang', function () { buka('tim'); })); k2.appendChild(a2); w.appendChild(k2);

    var k3 = kartu('Target per bulan', 'Setiap bulan dimulai tanggal 10. Tekan omzetnya untuk mengubah; kolom lain ikut menyesuaikan.', 'ar-lebar'), ubah = el('div');
    k3.append(tabel(['Mulai', 'Omzet', 'Hasil', 'Peserta baru', 'Calon peserta', 'Biaya iklan', 'Peserta aktif', 'Pengajar'], d.bulan.map(function (b) {
      var t = btn('', 'Rp' + jt(b.omzet), function () { formBulan(ubah, b); }); t.setAttribute('aria-label', 'Ubah target ' + bulanTeks(b.bulan));
      return { kini: b.bulan.slice(0, 7) === d.mulai.slice(0, 7), sel: [bulanTeks(b.bulan), t, b.nyata == null ? null : { teks: 'Rp' + jt(b.nyata), cls: b.nyata >= b.omzet ? 'ok' : '' }, b.closing_baru, b.leads, 'Rp' + jt(b.biaya_iklan), b.peserta, b.pengajar] };
    })), ubah);
    k3.appendChild(lipat('Cara target dipecah', formRumus(d.asumsi))); w.appendChild(k3);

    if (d.jangka) { var k4 = kartu('Target jangka panjang');
      k4.appendChild(tabel(['Tahun', 'Omzet', 'Peserta', 'Pengajar', 'Tim', 'Laba', 'Beasiswa', "Rumah Qur'an"], d.jangka.map(function (j) { return { kini: String(j.tahun) === d.hari_ini.slice(0, 4), sel: [j.tahun, 'Rp' + jt(j.omzet), j.peserta, j.pengajar, j.tim, j.laba == null ? null : 'Rp' + jt(j.laba), j.beasiswa, j.rumah_quran] }; }))); w.appendChild(k4); }
    if (d.tonggak) { var k5 = kartu('Yang harus dicapai', 'Urut waktu. Ubah statusnya di sini.');
      d.tonggak.forEach(function (t) {
        var r = el('div', 'ar-baris'), kiri = el('div'), s = el('select'); kiri.append(el('span', '', t.isi), el('small', '', t.waktu));
        [['belum', 'Belum'], ['berjalan', 'Berjalan'], ['selesai', 'Selesai']].forEach(function (o) { s.appendChild(new Option(o[1], o[0])); }); s.value = t.status; s.setAttribute('aria-label', 'Status: ' + t.isi);
        s.addEventListener('change', function () { var baru = s.value; s.disabled = true; rpc('arah_tonggak_atur', { p_id: t.id, p_status: baru }).then(function () { t.status = baru; s.disabled = false; toast('Tersimpan.'); }, function (e) { s.value = t.status; s.disabled = false; toast(e.message, true); }); });
        r.append(kiri, s); k5.appendChild(r);
      }); w.appendChild(k5); }
  }
  function formBulan(w, b) {
    var i = isian('Target omzet ' + bulanTeks(b.bulan) + ' (Rp)', 'uang', b.omzet); w.textContent = '';
    w.appendChild(formulir([i], 'Simpan target', function (t, s) { simpan(t, s, rpc('owner_atur_target', { p_bulan: b.bulan, p_omset: digit(i.isi), p_closing: b.closing_total }), function () { toast('Target diubah.'); muat('target'); }); }, function () { w.textContent = ''; }));
    i.isi.focus();
  }
  function formRumus(a) {
    var b = [['porsi_baru', 'Omzet dari peserta baru (%)'], ['rata_baru', 'Rata-rata bayar satu peserta baru (Rp)', 1], ['konversi', 'Calon peserta yang jadi mendaftar (%)'], ['cpl', 'Batas biaya iklan per calon peserta (Rp)', 1], ['organik', 'Calon peserta bukan dari iklan (%)'], ['omzet_peserta', 'Omzet per peserta aktif (Rp)', 1], ['peserta_pengajar', 'Peserta per pengajar']]
      .map(function (x) { var l = isian(x[1], x[2] ? 'uang' : 'number', a[x[0]]); l.kunci = x[0]; l.uang = x[2]; if (!x[2]) { l.isi.step = 'any'; l.isi.inputMode = 'decimal'; } return l; });
    var dua = el('div', 'ar-dua'); b.forEach(function (x) { dua.appendChild(x); });
    return formulir([dua], 'Simpan rumus', function (t, s) { var p = {}; b.forEach(function (x) { p[x.kunci] = x.uang ? digit(x.isi) : x.isi.value === '' ? null : Number(x.isi.value); }); simpan(t, s, rpc('arah_asumsi_atur', { p: p }), function () { toast('Rumus diubah. Semua target menyesuaikan.'); muat('target'); }); });
  }

  /* ---------- Tim ---------- */
  function tabTim(w, d) {
    w.appendChild(kartu('Target setiap orang', 'Siklus ' + tgl(d.mulai) + ' sampai ' + tgl(d.akhir) + '. Masing-masing hanya melihat targetnya sendiri di halaman Tugas.', 'ar-lebar'));
    d.tim.forEach(function (o) {
      var k = kartu(o.nama, PERAN[o.peran]);
      o.kpi.filter(function (x) { return !x.standar; }).forEach(function (x) {
        var b = K.baris(x, d), a = el('div', 'ar-aksi');
        function tukar(f) { var ada = b.querySelector('form'); if (ada) ada.remove(); else { b.appendChild(f()); b.querySelector('input').focus(); } }
        if (o.peran === 'owner' && x.manual) a.appendChild(btn('ar-tbl', 'Catat', function () { tukar(function () { return K.formCatat(sb(), x, d, function () { muat('tim'); }); }); }));
        if (x.target_tetap) { var u = btn('ar-tbl', 'Ubah target', function () { tukar(function () { var i = isian(x.nama + (x.satuan === 'persen' ? ' (%)' : ''), 'number', x.target); return formulir([i], 'Simpan', function (t, s) { simpan(t, s, i.isi.value === '' ? Promise.reject(new Error('Isi angkanya dulu.')) : rpc('kpi_atur', { p_id: x.id, p_target: Number(i.isi.value) }), function () { toast('Target diubah.'); muat('tim'); }); }); }); }); u.setAttribute('aria-label', 'Ubah target ' + x.nama); a.appendChild(u); }
        if (a.firstChild) b.appendChild(a); k.appendChild(b);
      });
      var s = K.standar(o.kpi); if (s) k.appendChild(s); w.appendChild(k);
    });
  }

  /* ---------- Iklan ---------- */
  function barisIklan(x, batas) {
    var cpl = bagi(x.biaya, x.leads), cpa = bagi(x.biaya, x.closing_baru), cr = bagi(x.closing_baru, x.leads), roas = bagi(x.omzet_baru, x.biaya), omzet = Number(x.omzet_baru) + Number(x.omzet_du), rasio = bagi(x.biaya, omzet);
    return [x.biaya == null ? null : 'Rp' + jt(x.biaya), x.leads, x.closing_baru, cr == null ? null : angka(Math.round(cr * 1000) / 10) + '%',
      cpl == null ? null : { teks: 'Rp' + jt(cpl), cls: batas.cpl ? (cpl <= batas.cpl ? 'ok' : 'salah') : '' }, cpa == null ? null : { teks: 'Rp' + jt(cpa), cls: batas.closing_aman ? (cpa <= batas.closing_aman ? 'ok' : cpa <= batas.closing_tahan ? 'awas' : 'salah') : '' },
      'Rp' + jt(x.omzet_baru), 'Rp' + jt(omzet), bagi(x.omzet_baru, x.closing_baru) == null ? null : 'Rp' + jt(x.omzet_baru / x.closing_baru), roas == null ? null : angka(Math.round(roas * 100) / 100) + '×', rasio == null ? null : angka(Math.round(rasio * 1000) / 10) + '%'];
  }
  var KEPALA = ['Biaya iklan', 'Calon peserta', 'Peserta baru', 'Jadi mendaftar', 'Biaya per calon', 'Biaya per peserta baru', 'Omzet baru', 'Omzet total', 'Rata-rata bayar', 'Omzet baru ÷ biaya', 'Biaya dari omzet'];
  function tabIklan(w, d) {
    var batas = (DATA.target && DATA.target.asumsi) || {}, kini = d.siklus.filter(function (s) { return s.mulai === d.mulai; })[0], cpa = kini && bagi(kini.biaya, kini.closing_baru);
    var saran = cpa == null || !batas.closing_aman ? ['Belum bisa dinilai', 'Biaya atau peserta baru siklus ini belum tercatat.'] : cpa <= batas.closing_aman ? ['Aman', 'Anggaran boleh dijalankan seperti sekarang.'] : cpa <= batas.closing_tahan ? ['Tahan dulu', 'Jangan menaikkan anggaran. Perbaiki dulu materi iklan atau cara Deal Maker menutup.'] : ['Kurangi 20%', 'Bila tetap begini 3 hari berturut-turut, kurangi anggaran 20%.'];
    var k0 = el('section', 'ar-kartu ar-fokus ar-lebar'); k0.append(el('small', '', 'Menurut SOP iklan (masih draf), siklus ' + tgl(d.mulai) + ' sampai ' + tgl(d.akhir)), el('b', '', saran[0]), el('p', '', (cpa == null ? '' : 'Biaya per peserta baru ' + rp(cpa) + '. Batas aman ' + rp(batas.closing_aman) + '. ') + saran[1])); w.appendChild(k0);
    var k1 = kartu('Per siklus', 'Tekan tanggalnya untuk melihat hariannya. Data sebelum 10 Oktober 2026 belum lengkap.', 'ar-lebar');
    k1.appendChild(tabel(['Siklus'].concat(KEPALA), d.siklus.map(function (s) { var t = btn('', tgl(s.mulai), function () { siklusIklan = s.mulai; muat('iklan'); }); t.setAttribute('aria-label', 'Lihat harian siklus ' + tgl(s.mulai)); return { kini: s.mulai === d.mulai, sel: [t].concat(barisIklan(s, batas)) }; })));
    if (d.sumber_biaya && /UNSETTLED|tidak terbaca/i.test(d.sumber_biaya)) k1.appendChild(el('p', 'ar-ket', 'Sebagian akun iklan tidak terbaca, jadi biaya sebenarnya bisa lebih tinggi.'));
    w.appendChild(k1);
    var semuaHari = d.hari || [], BARIS = 7, k2 = kartu('Per hari, mulai ' + tgl(d.mulai), 'Biaya harian tercatat otomatis mulai 3 Januari 2027. Hari sebelumnya kosong karena dulu hanya totalnya yang disimpan. Tekan angkanya untuk mengisi dari Ads Manager.', 'ar-lebar'), ubah = el('div');
    function harian(h) { return tabel(['Tanggal'].concat(KEPALA), h.map(function (x) {
      var s = barisIklan(x, batas), b = btn('', x.biaya == null ? 'Isi' : 'Rp' + jt(x.biaya), function () {
        var i = isian('Biaya iklan ' + tgl(x.tgl) + ' (Rp). Kosongkan untuk kembali otomatis.', 'uang', x.manual ? x.biaya : null); ubah.textContent = '';
        ubah.appendChild(formulir([i], 'Simpan biaya', function (t, e) { simpan(t, e, rpc('iklan_harian_atur', { p_tanggal: x.tgl, p_biaya: i.isi.value.trim() === '' ? null : Number(i.isi.value.replace(/\D/g, '')) }), function () { toast('Tersimpan.'); muat('iklan'); }); }, function () { ubah.textContent = ''; })); i.isi.focus(); ubah.scrollIntoView({ block: 'nearest' });
      });
      b.setAttribute('aria-label', 'Ubah biaya ' + tgl(x.tgl)); s[0] = b; return { kini: x.tgl === d.hari_ini, sel: [tgl(x.tgl)].concat(s) };
    }), kini && { sel: ['Total siklus'].concat(barisIklan(kini, batas)) }); }
    var tb = harian(semuaHari.slice(0, BARIS)); k2.append(ubah, tb);
    if (semuaHari.length > BARIS) { var lebih = btn('ar-tbl', 'Tampilkan ' + semuaHari.length + ' hari', function () { tb.replaceWith(harian(semuaHari)); lebih.remove(); }); k2.appendChild(lebih); }
    w.appendChild(k2);
  }

  /* ---------- Kritik & saran ---------- */
  function palang(w, daftar) { var m = Math.max.apply(null, daftar.map(function (x) { return x[1]; }).concat([1])); daftar.forEach(function (x) { var r = el('div', 'ar-alasan'), g = el('div'), i = el('i'); i.style.width = x[1] / m * 100 + '%'; g.appendChild(i); r.append(el('span', '', x[0]), el('b', '', x[1]), g); w.appendChild(r); }); }
  function kelompok(daftar) { var h = {}; daftar.forEach(function (x) { h[x.kategori] = (h[x.kategori] || 0) + 1; }); return Object.keys(h).map(function (k) { return [k, h[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); }
  var ALASAN = ['Belum Ada Dana', 'Keberatan Harga', 'Tangguh ke Periode Depan', 'Diskusi dengan Keluarga', 'Tidak Lanjut', 'Bukan Target', 'Dalam Pertimbangan'];
  function tabSuara(w, d) {
    var baru = d.suara.filter(function (s) { return s.status === 'baru' && (s.jenis === 'kritik' || s.jenis === 'saran'); }).length;
    var k1 = kartu('Kritik dan saran', 'Dikirim peserta, pengajar, dan tim lewat tombol Lapor di tepi layar.'), isi = el('div'), bar = el('div', 'ar-saring');
    if (baru) k1.appendChild(el('p', '', baru + ' belum ditanggapi.'));
    function daftar() {
      isi.textContent = '';
      var s = d.suara.filter(function (x) { return saring === 'semua' || x.jenis === saring; });
      if (!s.length) { isi.appendChild(el('p', 'ar-kosong', saring === 'semua' ? 'Belum ada yang masuk. Ajak tim dan pengajar memakai tombol Lapor, lalu "Kritik / saran".' : 'Belum ada.')); return; }
      var n = 15; s.slice(0, n).forEach(function (x) { isi.appendChild(itemSuara(x)); });
      if (s.length > n) { var b = btn('ar-tbl', 'Tampilkan semua (' + s.length + ')', function () { b.remove(); s.slice(n).forEach(function (x) { isi.appendChild(itemSuara(x)); }); }); isi.appendChild(b); }
    }
    [['semua', 'Semua']].concat(Object.keys(JENIS).map(function (j) { return [j, JENIS[j]]; })).forEach(function (x) {
      var n = x[0] === 'semua' ? d.suara.length : d.suara.filter(function (s) { return s.jenis === x[0]; }).length;
      var b = btn('', x[1] + ' ' + n, function () { saring = x[0]; bar.querySelectorAll('button').forEach(function (z) { z.setAttribute('aria-pressed', String(z === b)); }); daftar(); }); b.setAttribute('aria-pressed', String(saring === x[0])); bar.appendChild(b);
    });
    k1.append(bar, isi); daftar(); w.appendChild(k1);

    var kanan = el('div');
    var k2 = kartu('Kenapa calon peserta belum jadi', 'Dari status terakhir di catatan Deal Maker, semua waktu.'), al = d.leads.filter(function (x) { return ALASAN.indexOf(x.alasan) >= 0; }), diam = d.leads.filter(function (x) { return x.alasan === 'No Respon'; })[0];
    if (al.length) palang(k2, al.map(function (x) { return [x.alasan, x.semua]; })); else k2.appendChild(el('p', 'ar-kosong', 'Belum ada alasan tercatat.'));
    if (diam) k2.appendChild(el('p', 'ar-ket', diam.semua + ' lagi berhenti membalas, jadi alasannya tidak diketahui.'));
    var batal = kelompok(d.suara.filter(function (x) { return x.jenis === 'batal'; })); if (batal.length) { var h = el('div'); palang(h, batal); k2.appendChild(lipat('Alasan yang ditulis tim lewat Lapor', h)); }
    kanan.appendChild(k2);
    var ter = d.berhenti.filter(function (x) { return x.tercatat; }).length, k3 = kartu('Kenapa peserta berhenti', d.berhenti.length + ' peserta belum ada di periode berikutnya (sejak ' + tgl(d.mulai) + ' dan satu siklus sebelumnya). Alasannya tercatat: ' + ter + '.'), hn = kelompok(d.suara.filter(function (x) { return x.jenis === 'berhenti'; }));
    if (hn.length) palang(k3, hn); else k3.appendChild(el('p', 'ar-kosong', 'Belum ada alasan. Daftar yang perlu ditanya sudah muncul di halaman Tugas After Sales.'));
    if (d.berhenti.length) { var dn = el('div'); d.berhenti.forEach(function (x) { var r = el('div', 'ar-baris'), l = el('div'); l.append(el('span', '', x.nama), el('small', '', x.periode + ' ' + x.gelombang + ', berakhir ' + tgl(x.berakhir))); r.append(l, el('b', '', x.tercatat ? '✓' : '')); dn.appendChild(r); }); k3.appendChild(lipat('Lihat namanya', dn)); }
    kanan.appendChild(k3);
    if (d.keluhan.length || d.ganti.length) {
      var k4 = kartu('Keluhan dan permintaan ganti pengajar');
      d.keluhan.forEach(function (x) { var i = el('div', 'ar-item'); i.append(el('span', 'ar-pil', x.status), el('p', '', x.masalah), el('p', 'ar-ket', [x.murid, x.sumber, tgl(x.tanggal), x.pj && 'dipegang ' + x.pj].filter(Boolean).join(' · '))); k4.appendChild(i); });
      d.ganti.forEach(function (x) { var i = el('div', 'ar-item'); i.append(el('span', 'ar-pil', 'Ganti pengajar'), el('p', '', [x.alasan, x.ket].filter(Boolean).join('. ')), el('p', 'ar-ket', tgl(x.tanggal) + ' · ' + x.status)); k4.appendChild(i); });
      kanan.appendChild(k4);
    }
    w.appendChild(kanan);
  }
  function itemSuara(x) {
    var i = el('div', 'ar-item'), a = el('div', 'ar-aksi'), ditulis = x.jenis === 'batal' || x.jenis === 'berhenti'; i.setAttribute('data-suara', x.id);
    i.append(el('span', 'ar-pil ' + x.jenis, JENIS[x.jenis]), el('span', 'ar-pil', x.kategori)); if (!ditulis) i.appendChild(el('span', 'ar-pil ' + x.status, { baru: 'Belum ditanggapi', ditindak: 'Dikerjakan', selesai: 'Selesai', tidak: 'Tidak diambil' }[x.status]));
    if (x.tentang) i.appendChild(el('p', '', x.tentang)); if (x.isi) i.appendChild(el('p', '', x.isi));
    i.appendChild(el('p', 'ar-ket', (x.nama || 'Peserta') + ' (' + { owner: 'Pembina', tim: 'tim', pengajar: 'pengajar', peserta: 'peserta' }[x.dari] + ') · ' + tgl(x.dibuat_at)));
    if (x.tindak) i.appendChild(el('p', 'ar-ket', 'Tanggapan: ' + x.tindak)); if (x.inovasi) i.appendChild(el('p', 'ar-ket', 'Masuk antrean ' + x.inovasi));
    if (!ditulis) a.appendChild(btn('ar-tbl', 'Tanggapi', function () {
      if (i.querySelector('form')) { i.querySelector('form').remove(); return; }
      var s = isian('Status', 'pilih', x.status === 'baru' ? 'ditindak' : x.status, [['ditindak', 'Sedang dikerjakan'], ['selesai', 'Sudah selesai'], ['tidak', 'Tidak diambil']]), t = isian('Tanggapan (dibaca pengirimnya)', 'area', x.tindak);
      i.appendChild(formulir([s, t], 'Simpan', function (b, e) { simpan(b, e, rpc('suara_tindak', { p_id: x.id, p_status: s.isi.value, p_tindak: t.isi.value }), function () { toast('Tersimpan.'); muat('suara'); }); }));
    }));
    if (!x.inovasi_id) a.appendChild(btn('ar-tbl', 'Jadikan inovasi', function () { buka('inovasi', function (w) { formInovasi(w, { judul: (x.isi || x.kategori).slice(0, 120), deskripsi: x.isi, suara_id: x.id, kategori: ditulis ? 'Peserta & Retensi' : 'Operasional' }); }); }));
    i.appendChild(a); return i;
  }

  /* ---------- Inovasi ---------- */
  function formInovasi(wadah, v) {
    var w = wadah.querySelector('#arFormInovasi'), j = isian('Judul', 'text', v.judul), ds = isian('Penjelasan: masalah apa yang diselesaikan?', 'area', v.deskripsi), kt = isian('Bidang', 'pilih', v.kategori || 'Operasional', KATEGORI.concat(v.kategori && KATEGORI.indexOf(v.kategori) < 0 ? [v.kategori] : []).map(function (x) { return [x, x]; })),
      pr = isian('Prioritas', 'pilih', v.prioritas || 'sedang', [['tinggi', 'Tinggi'], ['sedang', 'Sedang'], ['rendah', 'Rendah']]), pj = isian('Penanggung jawab', 'text', v.pj), tg = isian('Target selesai', 'date', v.target_selesai), ct = isian('Catatan', 'area', v.catatan), dua = el('div', 'ar-dua');
    dua.append(kt, pr, pj, tg); w.textContent = '';
    w.appendChild(formulir([j, ds, dua, ct], v.id ? 'Simpan perubahan' : 'Masukkan antrean', function (b, s) {
      simpan(b, s, rpc('inovasi_simpan', { p_data: { id: v.id || null, suara_id: v.suara_id || null, judul: j.isi.value, deskripsi: ds.isi.value, kategori: kt.isi.value, prioritas: pr.isi.value, pj: pj.isi.value, target_selesai: tg.isi.value || null, catatan: ct.isi.value } }), function () { toast(v.id ? 'Tersimpan.' : 'Masuk antrean.'); DATA.suara = null; muat('inovasi'); });
    }, function () { w.textContent = ''; }));
    j.isi.focus(); w.scrollIntoView({ block: 'start' });
  }
  function kartuInovasi(x, w, hari) {
    var i = el('div', 'ar-item'), selesai = x.langkah.filter(function (l) { return l.selesai_tgl; }).length, badan = el('div'); i.setAttribute('data-inovasi', x.kode);
    i.append(el('span', 'ar-pil', x.kode), el('span', 'ar-pil ' + x.prioritas, 'Prioritas ' + x.prioritas), el('h3', '', x.judul));
    if (x.langkah.length) { var g = el('div', 'ar-batang'), f = el('i', 'ok'); f.style.width = selesai / x.langkah.length * 100 + '%'; g.appendChild(f); i.append(el('p', 'ar-nilai', selesai + ' dari ' + x.langkah.length + ' langkah selesai'), g); }
    i.appendChild(el('p', 'ar-ket', [x.pj ? 'Dipegang ' + x.pj : 'Belum ada penanggung jawab', x.target_selesai && 'target ' + tgl(x.target_selesai, true), x.kategori].filter(Boolean).join(' · ')));
    if (x.deskripsi) badan.appendChild(el('p', '', x.deskripsi)); if (x.catatan) badan.appendChild(el('p', 'ar-ket', x.catatan));
    x.suara.forEach(function (s) { badan.appendChild(el('p', 'ar-ket', 'Dari ' + s.jenis + ' ' + (s.nama || '') + ': "' + s.isi + '"')); });
    var ul = el('ul', 'ar-langkah');
    x.langkah.forEach(function (l) {
      var li = el('li'), lb = el('label'), c = el('input'), t = el('span'), lewat = !l.selesai_tgl && l.tenggat && l.tenggat < hari; c.type = 'checkbox'; c.checked = !!l.selesai_tgl;
      t.append(document.createTextNode(l.isi), el('small', lewat ? 'salah' : '', [l.pj || 'tanpa penanggung jawab', l.selesai_tgl ? 'selesai ' + tgl(l.selesai_tgl) : l.tenggat ? (lewat ? 'lewat tenggat ' : 'tenggat ') + tgl(l.tenggat, true) : 'tanpa tenggat'].join(' · ')));
      c.addEventListener('change', function () { c.disabled = true; rpc('inovasi_langkah_centang', { p_id: l.id, p_ya: c.checked }).then(function () { muat('inovasi'); }, function (e) { c.checked = !c.checked; c.disabled = false; toast(e.message, true); }); });
      lb.append(c, t); var u = btn('', '✎', function () { formLangkah(badan, x, l); }); u.setAttribute('aria-label', 'Ubah langkah: ' + l.isi); li.append(lb, u); ul.appendChild(li);
    });
    badan.appendChild(ul);
    var a = el('div', 'ar-aksi'); a.appendChild(btn('ar-tbl', '+ Langkah', function () { formLangkah(badan, x, {}); }));
    function status(teks, ke, cls) { var b = btn('ar-tbl ' + (cls || ''), teks, function () { simpan(b, null, rpc('inovasi_status', { p_id: x.id, p_status: ke }), function () { toast('Status diubah.'); muat('inovasi'); }); }); a.appendChild(b); }
    if (x.status !== 'aktif') status('Mulai kerjakan', 'aktif', 'utama'); if (x.status === 'aktif' || x.status === 'verifikasi') status('Selesai', 'selesai'); if (x.status !== 'antre') status('Kembalikan ke antrean', 'antre'); if (x.status !== 'dihentikan' && x.status !== 'selesai') status('Hentikan', 'dihentikan');
    a.appendChild(btn('ar-tbl', 'Ubah', function () { formInovasi(w, x); })); badan.appendChild(a);
    if (x.status === 'aktif') i.appendChild(badan); else i.appendChild(lipat('Rincian dan langkah', badan));
    return i;
  }
  function formLangkah(badan, x, l) {
    var lama = badan.querySelector('form'); if (lama) lama.remove();
    var i = isian('Langkah', 'text', l.isi), p = isian('Penanggung jawab', 'text', l.pj || x.pj), t = isian('Tenggat', 'date', l.tenggat), dua = el('div', 'ar-dua'); dua.append(p, t);
    var f = formulir([i, dua], l.id ? 'Simpan langkah' : 'Tambah langkah', function (b, s) { simpan(b, s, rpc('inovasi_langkah_simpan', { p_inovasi: x.id, p_id: l.id || null, p_isi: i.isi.value, p_pj: p.isi.value, p_tenggat: t.isi.value || null }), function () { toast('Tersimpan.'); muat('inovasi'); }); }, function () { f.remove(); });
    if (l.id) { var h = btn('ar-tbl merah', 'Hapus langkah', function () { if (h.dataset.yakin !== '1') { h.dataset.yakin = '1'; h.textContent = 'Yakin hapus?'; return; } simpan(h, null, rpc('inovasi_langkah_hapus', { p_id: l.id }), function () { toast('Langkah dihapus.'); muat('inovasi'); }); }); f.querySelector('.ar-aksi').appendChild(h); }
    badan.appendChild(f); i.isi.focus();
  }
  function tabInovasi(w, d) {
    var hari = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10), n = function (s) { return d.filter(function (x) { return x.status === s; }); };
    var k1 = kartu('Sedang dikerjakan', 'Paling banyak dua. Yang lain menunggu di antrean sampai salah satunya selesai.', 'ar-lebar'), a = el('div', 'ar-aksi'), fw = el('div'); fw.id = 'arFormInovasi';
    a.appendChild(btn('ar-tbl utama', '+ Inovasi baru', function () { formInovasi(w, {}); })); k1.append(a, fw);
    if (!n('aktif').length) k1.appendChild(el('p', 'ar-kosong', 'Belum ada. Pilih satu dari antrean.')); n('aktif').forEach(function (x) { k1.appendChild(kartuInovasi(x, w, hari)); }); w.appendChild(k1);
    [['antre', 'Antrean', 'Urut prioritas. Sebelum dimulai, tulis minimal 3 langkah beserta orang dan tenggatnya.'], ['verifikasi', 'Perlu dicek', 'Mungkin sudah selesai. Cek, lalu tekan Selesai atau kembalikan ke antrean.'], ['selesai', 'Selesai'], ['dihentikan', 'Dihentikan']].forEach(function (g) {
      var s = n(g[0]); if (!s.length) return; var k = kartu(g[1] + ' (' + s.length + ')', g[2]); s.forEach(function (x) { k.appendChild(kartuInovasi(x, w, hari)); }); w.appendChild(k);
    });
  }

  /* ---------- Rangka ---------- */
  var GAMBAR = { target: tabTarget, tim: tabTim, iklan: tabIklan, suara: tabSuara, inovasi: tabInovasi };
  function ambil(t) {
    if (t === 'target' || t === 'tim') return rpc('arah_data').then(function (d) { DATA.target = d; return d; });
    if (t === 'iklan') return Promise.all([DATA.target || rpc('arah_data'), rpc('arah_iklan', siklusIklan ? { p_mulai: siklusIklan } : {})]).then(function (r) { DATA.target = r[0]; return r[1]; });
    return rpc(t === 'suara' ? 'arah_suara' : 'inovasi_daftar');
  }
  function muat(t, setelah) {
    var no = ++nomor, isi = rangka.isi; isi.setAttribute('aria-busy', 'true'); if (!isi.firstChild) isi.appendChild(el('p', 'ar-kosong', 'Memuat…'));
    ambil(t).then(function (d) {
      if (no !== nomor || aktif !== t) return; var y = window.scrollY, sama = isi.getAttribute('data-tab') === t;
      isi.textContent = ''; isi.setAttribute('data-tab', t); isi.removeAttribute('aria-busy'); GAMBAR[t](isi, d); if (sama) window.scrollTo(0, y); if (setelah) setelah(isi);
    }).catch(function (e) { if (no !== nomor) return; console.error('Arah gagal dimuat', e); isi.textContent = ''; isi.removeAttribute('aria-busy'); var k = kartu('Belum bisa dimuat', e.message); k.appendChild(btn('ar-tbl', 'Coba lagi', function () { muat(t); })); isi.appendChild(k); });
  }
  function buka(t, setelah) {
    aktif = t; rangka.tab.forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === t)); }); rangka.isi.textContent = ''; rangka.isi.removeAttribute('data-tab'); muat(t, setelah);
  }
  function pasangRangka(w) {
    var bar = el('div', 'ar-tab'), isi = el('div', 'ar-kisi'); bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'Bagian'); isi.id = 'arPanel'; isi.setAttribute('role', 'tabpanel');
    rangka = { isi: isi, tab: TAB.map(function (x) { var b = btn('', x[1], function () { buka(x[0]); b.scrollIntoView({ block: 'nearest', inline: 'center' }); }); b.dataset.tab = x[0]; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'arPanel'); bar.appendChild(b); return b; }) };
    w.textContent = ''; w.append(bar, isi);
  }
  window.MTO_ARAH = function () { var w = document.getElementById('arIsi'); if (!w || !boleh()) return; if (!rangka) pasangRangka(w); buka(aktif); };
  window.MTO_ARAH.tab = function (t) { aktif = t; };

  /* Menu dan kartu ringkas di Beranda: hanya untuk tampilan Pembina. */
  var ringkas = false;
  function menu() {
    var ok = boleh();
    document.querySelectorAll('[data-owner-arah]').forEach(function (e) { var m = ok ? '' : 'none'; if (e.style.display !== m) { e.style.display = m; var a = e.querySelector('a'); if (a) a.style.display = m; } });
    var b = document.getElementById('arBeranda');
    if (ok && b && !ringkas && sb()) { ringkas = true; rpc('arah_data').then(function (d) { if (!d || !d.nilai) return; DATA.target = d; b.textContent = ''; b.appendChild(kartuFokus(d, true)); }, function (e) { console.error('Ringkasan target gagal', e); }); }
  }
  setInterval(menu, 700);
})();
