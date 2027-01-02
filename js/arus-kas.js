/* Halaman Arus Kas (khusus Pembina): uang yang ada, yang harus dibayar, kekurangan, utang, dan saran.
 * Saldo per rekening, transaksi, dan gaji owner tetap digambar js/saldo-kas.js (#obSaldo). */
(function () {
  'use strict';
  var sb, S = null, H = null, buka = null, minta = 0, gagal = false, basi = false;
  function el(t, k, x) { var e = document.createElement(t); if (k) e.className = k; if (x != null) e.textContent = x; return e; }
  function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '−' : '') + 'Rp' + Math.abs(n).toLocaleString('id-ID'); }
  /* Ringkas untuk kalimat: Rp16,9 jt. Angka lengkap tetap ada di barisnya. */
  function rpj(n) { n = Number(n) || 0; var a = Math.abs(n); return a < 1e6 ? (n < 0 ? '−' : '') + 'Rp' + Math.round(a / 1e3).toLocaleString('id-ID') + ' rb' : (n < 0 ? '−' : '') + 'Rp' + (a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'; }
  function tgl(s) { return new Date(s + 'T12:00:00+07:00').toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }); }
  function hari(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
  function angka(s) { var t = String(s).trim().replace(/[.,]\d{1,2}$/, '').replace(/[^0-9]/g, ''); return t ? Number(t) : null; }
  function jml(d, f) { return d.reduce(function (t, x) { return t + Number(f ? f(x) : x.jumlah); }, 0); }

  /* Semua angka kunci dihitung di satu tempat, dipakai halaman ini dan kartu kecil di Beranda. */
  function hitung() {
    var rek = S.rekening || [], isi = rek.filter(function (r) { return r.saldo != null; });
    var j = (H.jadwal || []).slice().sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : a.tanggal > b.tanggal ? 1 : 0; });
    var wajib = j.filter(function (x) { return x.wajib; }), honor = wajib.filter(function (x) { return x.jenis === 'honor' && x.tanggal >= H.hari_ini; })[0];
    var sampai = honor ? honor.tanggal : H.batas, dekat = wajib.filter(function (x) { return x.tanggal <= sampai; });
    var uang = jml(isi, function (r) { return r.saldo; }), harus = jml(dekat), sisaHari = Math.max(1, hari(H.hari_ini, sampai));
    return { uang: uang, adaSaldo: isi.length > 0, kosong: rek.length - isi.length, rek: rek, wajib: wajib, rencana: j.filter(function (x) { return !x.wajib; }), sampai: sampai, harus: harus,
      sisa: uang - harus, hari: sisaHari, perHari: Math.max(0, harus - uang) / sisaHari, rata: Number(H.masuk30) / 30, titipan: Number((S.kewajiban || {}).titipan) || 0 };
  }
  function kv(judul, ket, nilai, kelas) {
    var d = el('div', 'ak-baris' + (kelas ? ' ' + kelas : '')), k = el('span', null, judul); if (ket) k.appendChild(el('small', null, ket)); d.appendChild(k); d.appendChild(el('b', null, nilai)); return d;
  }
  function kartu(judul, ket) { var s = el('section', 'ar-kartu'); s.appendChild(el('h2', null, judul)); if (ket) s.appendChild(el('p', 'ar-ket', ket)); return s; }
  function tbl(teks, fn, utama) { var b = el('button', 'ar-tbl' + (utama ? ' utama' : ''), teks); b.type = 'button'; b.onclick = fn; return b; }

  function utama(a) {
    var s = el('section', 'ar-kartu ak-utama' + (a.sisa < 0 ? ' ak-minus' : ''));
    s.appendChild(el('p', 'ak-label', a.sisa < 0 ? 'Kurang sampai ' + tgl(a.sampai) : 'Lebih setelah semua dibayar sampai ' + tgl(a.sampai)));
    s.appendChild(el('p', 'ak-besar', a.adaSaldo ? rp(a.sisa) : 'Isi saldo dulu'));
    s.appendChild(kv('Uang di rekening sekarang', a.kosong ? a.kosong + ' rekening belum diisi' : '', a.adaSaldo ? rp(a.uang) : '—'));
    s.appendChild(kv('Harus dibayar sampai ' + tgl(a.sampai), 'honor, gaji, bonus, langganan, utang', rp(a.harus)));
    if (a.adaSaldo && a.sisa < 0) {
      var cukup = a.rata >= a.perHari;
      s.appendChild(el('p', 'ak-kalimat', 'Perlu uang masuk ' + rpj(a.perHari) + ' per hari selama ' + a.hari + ' hari. Rata-rata 30 hari terakhir ' + rpj(a.rata) + ' per hari: ' +
        (!cukup ? 'belum cukup.' : a.rata < a.perHari * 1.25 ? 'pas-pasan, hampir tidak ada sisa untuk iklan dan gaji owner.' : 'cukup bila pemasukan tetap seperti itu.')));
    }
    return s;
  }
  /* Saran hanya dari aturan yang bisa diperiksa terhadap angkanya; tidak ada tebakan. */
  function saran(a) {
    var d = [], r = H.arus || {}, hb = H.habis, kurang = Math.max(0, -a.sisa), rata = Number(H.du_rata) || 0, beda = H.selisih || [], sel = jml(beda);
    if (!a.adaSaldo || a.kosong) d.push(['Isi saldo ' + a.rek.filter(function (x) { return x.saldo == null; }).map(function (x) { return x.nama; }).join(', '), 'Tanpa itu, angka di halaman ini belum lengkap.', 'obSaldo']);
    if (hb && hb.belum > 0) d.push([hb.belum + ' dari ' + hb.murid + ' murid ' + hb.periode + ' gelombang ' + hb.gelombang + ' belum tercatat daftar ulang',
      'Gelombangnya selesai ' + tgl(hb.berakhir) + '.' + (rata ? ' Rata-rata daftar ulang ' + rp(rata) + (kurang ? ', jadi kekurangan di atas setara ' + Math.ceil(kurang / rata) + ' orang.' : '.') : '') + ' Minta After Sales menghubungi mereka dulu.']);
    if (Number(r.owner) > 0 && r.laba != null && Number(r.owner) > Math.max(0, Number(r.laba))) d.push(['Gaji owner lebih besar daripada laba siklus ini', 'Diambil ' + rp(r.owner) + ', laba berjalan ' + rp(r.laba) + '. Selisihnya memakai uang untuk kewajiban lain.' + (a.sisa < 0 ? ' Tunda pengambilan berikutnya sampai pembayaran ' + tgl(a.sampai) + ' aman.' : ''), 'obAmbil']);
    if (Math.abs(sel) >= 100000) d.push([rp(Math.abs(sel)) + (sel < 0 ? ' keluar' : ' masuk') + ' tanpa catatan', 'Saldo yang dicocokkan berbeda dari transaksi yang tercatat. Ingat-ingat untuk apa, lalu catat. Bila hanya pindah antar rekening, pilih "Pindah antar rekening".', null, beda.filter(function (x) { return Math.abs(x.jumlah) >= 10000; })]);
    if ((H.tagih || {}).n > 0) d.push([H.tagih.n + ' pendaftar baru belum membayar, senilai ' + rp(H.tagih.jumlah), 'Mendaftar dalam 14 hari terakhir. Ingatkan lewat WhatsApp.']);
    var lama = a.rek.filter(function (x) { return x.saldo != null && hari(x.tanggal, H.hari_ini) > 7; });
    if (lama.length) d.push(['Cocokkan saldo ' + lama.map(function (x) { return x.nama; }).join(', '), 'Sudah lebih dari 7 hari tidak dicocokkan dengan aplikasi bank.', 'obSaldo']);
    var s = kartu('Yang perlu dilakukan'); if (!d.length) { s.appendChild(el('p', 'ar-ket', 'Tidak ada yang mendesak dari data hari ini.')); return s; }
    var o = el('ol', 'ak-saran');
    d.forEach(function (x) { var l = el('li'); l.appendChild(el('b', null, x[0])); l.appendChild(el('p', null, x[1])); if (x[2]) l.appendChild(tbl(x[2] === 'obAmbil' ? 'Lihat gaji owner' : 'Buka rekening', function () { var t = document.getElementById(x[2]); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); })); (x[3] || []).forEach(function (b) { var p = el('div', 'ak-beda'); p.appendChild(el('span', null, b.nama + ' ' + (b.jumlah > 0 ? '+' : '') + rp(b.jumlah) + ', ' + tgl(b.dari) + ' – ' + tgl(b.sampai))); p.appendChild(tbl('Catat', function () { window.MTO_SALDO.catat(b); })); l.appendChild(p); }); o.appendChild(l); });
    s.appendChild(o); return s;
  }
  function jadwal(a) {
    var s = kartu('Yang harus dibayar, 30 hari ke depan', 'Sisa dihitung dari uang di rekening sekarang, tanpa menebak pemasukan baru.'), sisa = a.uang;
    var t = el('table', 'ak-tabel'), th = el('tr'); ['Tanggal', 'Untuk', 'Jumlah', 'Sisa uang'].forEach(function (x) { var c = el('th', null, x); c.scope = 'col'; th.appendChild(c); }); var hd = el('thead'); hd.appendChild(th); t.appendChild(hd);
    var b = el('tbody');
    a.wajib.forEach(function (x) {
      sisa -= Number(x.jumlah); var r = el('tr'), lewat = x.tanggal < H.hari_ini, tk = /belum tercatat/.test(x.ket);
      r.appendChild(el('td', lewat ? 'ak-merah' : '', tk ? '—' : tgl(x.tanggal))); var n = el('td', null, x.nama); var ket = [lewat ? 'lewat tempo' : '', x.ket].filter(Boolean).join(' · '); if (ket) n.appendChild(el('small', null, ket)); r.appendChild(n);
      r.appendChild(el('td', 'ak-n', rp(x.jumlah))); r.appendChild(el('td', 'ak-n' + (sisa < 0 ? ' ak-merah' : ''), a.adaSaldo ? rp(sisa) : '—')); b.appendChild(r);
    });
    t.appendChild(b); s.appendChild(t); s.appendChild(kv('Total harus dibayar', '', rp(jml(a.wajib)), 'ak-total'));
    if (a.rencana.length) { s.appendChild(el('h3', 'ak-sub', 'Rencana, masih bisa diatur')); a.rencana.forEach(function (x) { s.appendChild(kv(x.nama, x.ket, rp(x.jumlah))); }); }
    s.appendChild(el('p', 'ar-ket', 'Langganan yang tanggal tagihannya sudah lewat dianggap terpotong otomatis.'));
    if ((H.koreksi || {}).n > 0) s.appendChild(el('p', 'ar-ket', 'Belum termasuk ' + H.koreksi.n + ' permintaan koreksi honor (' + rp(H.koreksi.jumlah) + ') yang menunggu persetujuan.'));
    return s;
  }
  function arus() {
    var r = H.arus || {}, n = function (k) { return Number(r[k]) || 0; }, masuk = n('masuk_baru') + n('masuk_du') + n('masuk_lain');
    var luar = [['Honor pengajar', 'honor'], ['Gaji dan bonus tim', 'tim'], ['Iklan', 'iklan'], ['Langganan', 'langganan'], ['Bayar utang', 'utang'], ['Lain-lain', 'lain'], ['Gaji owner', 'owner']].filter(function (x) { return n(x[1]); });
    var keluar = jml(luar, function (x) { return n(x[1]); }), bersih = masuk - keluar, maks = Math.max(masuk, keluar, 1);
    var s = kartu('Uang masuk dan keluar', 'Siklus ' + tgl(H.mulai) + ' – ' + tgl(H.akhir) + ', sampai hari ini.');
    [['Uang masuk', masuk, 'ok'], ['Uang keluar', keluar, 'salah']].forEach(function (x) { s.appendChild(kv(x[0], '', rp(x[1]), 'ak-tebal')); var b = el('div', 'ar-batang'), i = el('i', x[2]); i.style.width = (x[1] / maks * 100) + '%'; b.appendChild(i); s.appendChild(b); });
    s.appendChild(kv('Arus kas bersih', bersih < 0 ? 'lebih banyak keluar daripada masuk' : 'lebih banyak masuk daripada keluar', rp(bersih), 'ak-total' + (bersih < 0 ? ' ak-minusb' : '')));
    s.appendChild(kv('Laba berjalan', 'honor dan gaji siklus ini sudah dihitung walau belum ditransfer, sebelum gaji owner', r.laba == null ? 'Belum ada' : rp(r.laba), n('laba') < 0 ? 'ak-minusb' : ''));
    var d = el('details'); d.appendChild(el('summary', null, 'Rincian'));
    [['Peserta baru', 'masuk_baru'], ['Daftar ulang', 'masuk_du'], ['Pemasukan lain', 'masuk_lain']].forEach(function (x) { if (n(x[1])) d.appendChild(kv(x[0], 'masuk', rp(n(x[1])))); });
    luar.forEach(function (x) { d.appendChild(kv(x[0], 'keluar', rp(-n(x[1])))); });
    d.appendChild(el('p', 'ar-ket', 'Iklan dan langganan memakai angka tagihannya, belum tentu sudah terpotong dari rekening. Honor lama tanpa tanggal transfer dihitung pada tanggal cairnya.'));
    s.appendChild(d); return s;
  }
  function titipan(a) {
    var pakai = a.titipan - a.uang, s = kartu('Uang peserta yang belajarnya belum selesai', 'Peserta sudah membayar, tetapi belajarnya belum kita berikan penuh. Jadi belum sepenuhnya milik kita.');
    s.appendChild(kv('Seharusnya masih tersedia', 'perkiraan dari tanggal bayar dan lama paket', rp(a.titipan)));
    s.appendChild(kv('Uang di rekening sekarang', '', a.adaSaldo ? rp(a.uang) : '—'));
    if (a.adaSaldo) s.appendChild(kv(pakai > 0 ? 'Sudah terpakai' : 'Masih utuh, dengan lebih', '', rp(Math.abs(pakai)), 'ak-total' + (pakai > 0 ? ' ak-minusb' : '')));
    s.appendChild(el('p', 'ar-ket', 'Jangan dijumlahkan dengan daftar yang harus dibayar di atas: honor pengajar dibayar dari uang yang sama.'));
    return s;
  }
  /* Tombol dimatikan selama menyimpan, supaya tekan dua kali tidak tercatat dua kali. */
  function kirim(nama, arg, p) {
    var t = p.parentNode.querySelectorAll('button'), mati = function (v) { t.forEach(function (b) { b.disabled = v; }); };
    if (t.length && t[0].disabled) return; mati(true); p.textContent = 'Menyimpan…';
    function batal(pesan) { mati(false); p.textContent = pesan; }
    sb.rpc(nama, arg).then(function (x) { if (x.error) { batal('Belum tersimpan: ' + x.error.message); return; } buka = null; basi = true; gambar(); window.MTO_SALDO(sb); },
      function () { batal('Koneksi terputus. Muat ulang halaman dan periksa dulu sebelum menyimpan lagi.'); });
  }
  function form(bidang, simpan) {
    var f = el('form', 'sk-form'), p = el('p', 'sk-pesan'), v = {}; p.setAttribute('role', 'status');
    bidang.forEach(function (b) {
      var l = el('label', null, b[1]), i = el(b[2] === 'pilih' ? 'select' : 'input');
      if (b[2] === 'pilih') { b[3].forEach(function (o) { i.appendChild(new Option(o[1], o[0])); }); if (b[4] != null) i.value = b[4]; } else { i.type = b[2] === 'angka' ? 'text' : b[2]; if (b[2] === 'angka') i.inputMode = 'numeric'; if (b[3] != null) i.value = b[3]; if (b[4]) i.max = b[4]; }
      v[b[0]] = i; l.appendChild(i); f.appendChild(l);
    });
    var k = el('div', 'ar-aksi'), s = el('button', 'ar-tbl utama', 'Simpan'); s.type = 'submit'; k.appendChild(s); k.appendChild(tbl('Batal', function () { buka = null; gambar(); })); f.appendChild(k); f.appendChild(p);
    f.onsubmit = function (e) { e.preventDefault(); simpan(v, p); }; return f;
  }
  function formUtang(u) {
    return form([['n', 'Utang ke siapa atau untuk apa', 'text', u && u.nama], ['j', 'Jumlah utang (Rp)', 'angka', u && u.jumlah], ['t', 'Jatuh tempo (kosongkan bila tidak ada)', 'date', u && u.jatuh_tempo], ['c', 'Catatan', 'text', u && u.catatan], ['i', 'Jenis', 'pilih', [['', 'Pinjaman atau utang lain'], ['1', 'Tagihan iklan']], u && u.iklan ? '1' : '']], function (v, p) {
      var j = angka(v.j.value); if (!v.n.value.trim() || !j) { p.textContent = 'Isi nama dan jumlahnya dulu.'; return; }
      kirim('kas_utang_simpan', { p_id: u ? u.id : null, p_nama: v.n.value, p_jumlah: j, p_tempo: v.t.value || null, p_catatan: v.c.value, p_iklan: !!v.i.value }, p);
    });
  }
  function riwayat(u) {
    var d = el('details'); d.appendChild(el('summary', null, 'Pembayaran ' + u.nama + ' (' + u.riwayat.length + ')'));
    u.riwayat.forEach(function (x) {
      var r = el('div', 'ak-beda'), p = el('p', 'sk-pesan'); r.appendChild(el('span', null, tgl(x.tanggal) + ' · ' + rp(x.jumlah)));
      r.appendChild(tbl('Batalkan', function () { if (window.confirm('Batalkan catatan pembayaran ' + rp(x.jumlah) + '?')) kirim('kas_catat_hapus', { p_id: x.id }, p); })); r.appendChild(p); d.appendChild(r);
    }); return d;
  }
  function utang(a) {
    var semua = H.utang || [], d = semua.filter(function (u) { return Number(u.sisa) > 0; }), s = kartu('Utang', d.length ? 'Sisa utang ' + rp(jml(d, function (x) { return x.sisa; })) + '.' : 'Belum ada utang yang dicatat. Catat pinjaman atau tagihan yang belum dibayar, supaya ikut dihitung di atas.');
    d.forEach(function (u) {
      s.appendChild(kv(u.nama, [u.jatuh_tempo ? 'jatuh tempo ' + tgl(u.jatuh_tempo) : 'tanpa jatuh tempo, jadi belum masuk jadwal bayar', Number(u.terbayar) ? 'sudah dibayar ' + rp(u.terbayar) + ' dari ' + rp(u.jumlah) : '', u.catatan].filter(Boolean).join(' · '), rp(u.sisa)));
      if (buka === 'b' + u.id) s.appendChild(form([['j', 'Dibayar (Rp)', 'angka', u.sisa], ['t', 'Tanggal', 'date', H.hari_ini, H.hari_ini], ['r', 'Dari rekening', 'pilih', a.rek.map(function (r) { return [r.id, r.nama]; })]], function (v, p) {
        var j = angka(v.j.value); if (!j) { p.textContent = 'Isi jumlahnya dulu.'; return; } kirim('kas_utang_bayar', { p_id: u.id, p_jumlah: j, p_tanggal: v.t.value || null, p_rekening: Number(v.r.value) }, p);
      }));
      else if (buka === 'e' + u.id) s.appendChild(formUtang(u));
      else {
        var k = el('div', 'ar-aksi'), p = el('p', 'sk-pesan');
        k.appendChild(tbl('Bayar', function () { buka = 'b' + u.id; gambar(); }, true)); k.appendChild(tbl('Ubah', function () { buka = 'e' + u.id; gambar(); }));
        if (!Number(u.terbayar)) k.appendChild(tbl('Hapus', function () { if (window.confirm('Hapus catatan utang ' + u.nama + '?')) kirim('kas_utang_hapus', { p_id: u.id }, p); }));
        k.appendChild(p); s.appendChild(k);
      }
    });
    semua.forEach(function (u) { if ((u.riwayat || []).length) s.appendChild(riwayat(u)); });
    if (basi) s.querySelectorAll('button').forEach(function (b) { b.disabled = true; }); /* tunggu angka terbaru dulu */
    if (buka === 'baru') s.appendChild(formUtang(null)); else { var t = el('div', 'ar-aksi'); t.appendChild(tbl('Catat utang', function () { buka = 'baru'; gambar(); }, !d.length)); s.appendChild(t); }
    return s;
  }
  function gambar() {
    var w = document.getElementById('akIsi'); if (!w) return;
    if (!H || !S) { w.textContent = ''; w.appendChild(el('p', 'ar-ket', gagal ? 'Arus kas belum dapat dimuat.' : 'Menghitung arus kas…')); if (gagal) w.appendChild(tbl('Coba lagi', function () { window.MTO_SALDO(sb); })); return; }
    var a = hitung(), kiri = el('div', 'ak-kolom'), kanan = el('div', 'ak-kolom'); w.textContent = '';
    if (gagal) { var q = el('section', 'ar-kartu ak-awas'); q.setAttribute('role', 'alert'); q.appendChild(el('p', null, (basi ? 'Sudah tersimpan, tetapi a' : 'A') + 'ngka terbaru belum dapat dimuat. Yang tampil di bawah adalah angka lama.')); q.appendChild(tbl('Coba lagi', function () { window.MTO_SALDO(sb); })); w.appendChild(q); }
    w.appendChild(utama(a)); kiri.appendChild(saran(a)); kiri.appendChild(jadwal(a)); kanan.appendChild(arus()); kanan.appendChild(titipan(a)); kanan.appendChild(utang(a));
    var g = el('div', 'ak-kisi'); g.appendChild(kiri); g.appendChild(kanan); w.appendChild(g);
    var f = w.querySelector('.sk-form input'); if (f && buka) f.focus();
    if (basi && !gagal) w.setAttribute('aria-busy', 'true'); else w.removeAttribute('aria-busy');
  }
  function kecil() {
    var k = document.getElementById('obKasRingkas'); if (!k || (!S && !gagal)) return; k.textContent = '';
    if (!S) { k.appendChild(el('p', 'ob-catatan', 'Saldo kas belum dapat dimuat.')); return; }
    if (!H) { k.appendChild(kv('Uang di rekening', '', rp(jml((S.rekening || []).filter(function (r) { return r.saldo != null; }), function (r) { return r.saldo; })))); if (gagal) k.appendChild(el('p', 'ob-catatan', 'Daftar yang harus dibayar belum dapat dimuat.')); return; }
    var a = hitung();
    k.appendChild(kv('Uang di rekening', a.kosong ? a.kosong + ' rekening belum diisi' : '', a.adaSaldo ? rp(a.uang) : '—')); k.appendChild(kv('Harus dibayar sampai ' + tgl(a.sampai), '', rp(a.harus)));
    if (a.adaSaldo) k.appendChild(kv(a.sisa < 0 ? 'Kurang' : 'Lebih', '', rp(a.sisa), 'ak-total' + (a.sisa < 0 ? ' ak-minusb' : '')));
  }
  /* Dipanggil js/saldo-kas.js setiap saldo selesai dimuat; baru sesudahnya hitungan berat diminta, supaya Beranda tidak terbebani sekaligus. */
  window.MTO_ARUS = function (klien, data) {
    sb = klien; var ini = ++minta; function tampil() { kecil(); if (!buka) gambar(); }
    if (!data) { gagal = true; tampil(); return; }
    S = data; gagal = false; tampil();
    sb.rpc('kas_halaman').then(function (x) { if (ini !== minta) return; if (x.error || !x.data || !x.data.jadwal) gagal = true; else { H = x.data; basi = false; } tampil(); }, function () { if (ini !== minta) return; gagal = true; tampil(); });
  };
  window.MTO_ARUS.rutin = function () { return (H && H.rutin) || []; };
})();
