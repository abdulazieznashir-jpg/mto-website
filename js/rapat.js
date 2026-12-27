/* Rapat pengajar dan daftar keluhan. Hak akses diperiksa di database (rapat_akses); semua teks lewat textContent. */
(function () {
  'use strict';
  var URL_SB = 'https://bvltmjurkgnzmwtgdaic.supabase.co', KUNCI = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var KELOMPOK = { P: 'Akhwat', L: 'Ikhwan' }, SUMBER = { pengajar: 'Pengajar', peserta: 'Peserta', wali: 'Wali', admin: 'Admin' };
  var STATUS = { baru: 'Baru', proses: 'Ditangani', selesai: 'Selesai' };
  var sb, D = null, REKAP = '', TAB = 'rapat', ISI = false; /* ISI: form sudah diisi dan belum disimpan */
  var $ = function (id) { return document.getElementById(id); };
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function tombol(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
  function pesan(t, buruk) { var p = $('pesan'); p.textContent = t || ''; p.className = buruk ? 'buruk' : ''; if (t) p.scrollIntoView({ block: 'nearest' }); }
  function rp(n) { return 'Rp' + Number(n).toLocaleString('id-ID'); }
  function hariIni() { return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10); }
  function tgl(s) { return s ? new Date(s + 'T00:00:00Z').toLocaleDateString('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function nama(email) { var g = D.pengajar.filter(function (x) { return x.email === email; })[0]; return g ? g.nama : email; }
  function uji() { var t = window.MTO_TRIAL; return !!t && t.aktif(); }
  function kirim(fn, args, sukses, b) {
    if (b) b.disabled = true;
    return sb.rpc(fn, args).then(function (r) {
      if (r.error) { if (b) b.disabled = false; pesan(r.error.message, true); return; }
      ISI = false;
      return muat().then(function (ok) { pesan(uji() ? 'Mode uji coba: tidak disimpan.' : sukses + (ok ? '' : ' Muat ulang halaman untuk melihatnya.'), !ok); });
    }, function () { if (b) b.disabled = false; pesan('Gagal terhubung. Periksa internet lalu coba lagi.', true); });
  }
  function muat() {
    return sb.rpc('rapat_data').then(function (r) {
      if (r.error) { pesan('Data belum bisa dimuat: ' + r.error.message, true); return false; }
      D = r.data; $('isi').hidden = false; pesan(''); gambar(); return true;
    });
  }
  function kolom(w, label, e, nilai) { var l = el('label', 'kolom', label); if (nilai != null) e.value = nilai; l.appendChild(e); w.appendChild(l); return e; }
  function pilih(isi) { var s = el('select'); Object.keys(isi).forEach(function (k) { var o = el('option', '', isi[k]); o.value = k; s.appendChild(o); }); return s; }
  function isian(tipe) { var i = el('input'); i.type = tipe; return i; }
  function segmen(isi, nilai, ubah, label) {
    var w = el('div', 'seg'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', label); w.value = nilai;
    Object.keys(isi).forEach(function (k) {
      var b = tombol('', isi[k], function () { if (w.value === k) return; w.value = k; tandai(); ubah(); }); b.dataset.k = k; w.appendChild(b);
    });
    function tandai() { Array.prototype.forEach.call(w.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === w.value)); }); }
    tandai(); return w;
  }
  function baris(w, label, e) { var l = el('div', 'isian'); l.appendChild(el('span', '', label)); l.appendChild(e); w.appendChild(l); return e; }
  function judul(w, t) { w.appendChild(el('p', 'judul', t)); var b = el('div', 'bidang'); w.appendChild(b); return b; }
  function kelompokSaya() { var o = {}; D.akses.split('').forEach(function (k) { o[k] = KELOMPOK[k]; }); return o; }

  /* ---------- Rapat ---------- */
  function batal() { if (ISI && !confirm('Buang isian yang belum disimpan?')) return false; ISI = false; pesan(''); gambar(); return true; }
  function kartuRapat(r) {
    var k = el('section', 'kartu'), total = r.tarif * r.hadir.length, atas = el('div', 'baris-atas');
    var kiri = el('div'); kiri.appendChild(el('h2', '', tgl(r.tanggal))); kiri.appendChild(el('div', 'ket', 'Gelombang ' + r.gelombang.slice(1) + ' · ' + KELOMPOK[r.kelompok]));
    kiri.appendChild(el('span', 'tanda' + (r.status === 'disetujui' ? ' ok' : ''), r.status === 'disetujui' ? 'Disetujui' : 'Menunggu persetujuan'));
    if (r.dibayar_tgl) kiri.appendChild(el('span', 'tanda ok', 'Dibayar ' + tgl(r.dibayar_tgl)));
    var kanan = el('div', 'angka', rp(total)); kanan.appendChild(el('small', '', r.hadir.length + ' hadir'));
    atas.appendChild(kiri); atas.appendChild(kanan); k.appendChild(atas);
    [['Daftar hadir', r.hadir.map(nama).sort().map(function (n, i) { return (i + 1) + '. ' + n; }).join('\n')], ['Evaluasi', r.evaluasi], ['Kendala halaqah (hanya HRD dan Pembina)', r.kendala]].forEach(function (b) {
      if (!b[1]) return; var d = el('details'); d.appendChild(el('summary', '', b[0])); d.appendChild(el('p', 'teks', b[1])); k.appendChild(d);
    });
    var a = el('div', 'aksi');
    if (r.status === 'draf') {
      a.appendChild(tombol('', 'Ubah', function () { formRapat(r); }));
      a.appendChild(tombol('', 'Hapus', function () { if (confirm('Hapus rapat ini beserta daftar hadirnya?')) kirim('rapat_hapus', { p_id: r.id }, 'Rapat dihapus.', this); }));
      if (D.pembina) a.appendChild(tombol('utama', 'Setujui', function () {
        if (confirm('Setujui ' + r.hadir.length + ' orang, total ' + rp(total) + '? Sesudah disetujui, HRD tidak bisa mengubahnya.')) kirim('rapat_setujui', { p_id: r.id, p_ya: true, p_diubah: r.diubah_at }, 'Disetujui.', this);
      }));
    } else if (D.pembina) {
      if (r.dibayar_tgl) a.appendChild(tombol('', 'Batalkan tanda bayar', function () { kirim('rapat_bayar', { p_id: r.id, p_tgl: null }, 'Tanda bayar dibatalkan.', this); }));
      else {
        a.appendChild(tombol('', 'Batalkan persetujuan', function () { kirim('rapat_setujui', { p_id: r.id, p_ya: false }, 'Kembali menjadi draf.', this); }));
        a.appendChild(tombol('utama', 'Sudah ditransfer', function () { if (confirm('Sudah mentransfer ' + rp(total) + '? Tanggal dicatat hari ini.')) kirim('rapat_bayar', { p_id: r.id, p_tgl: hariIni() }, 'Ditandai dibayar.', this); }));
      }
    }
    if (a.childNodes.length) k.appendChild(a);
    return k;
  }
  function formRapat(r) {
    var w = $('daftar'); w.textContent = ''; pesan(''); document.body.classList.add('mengisi');
    w.appendChild(el('h2', '', r ? 'Ubah rapat' : 'Isi rapat'));
    var info = judul(w, 'Rapat');
    var t = baris(info, 'Tanggal', isian('date')); t.value = r ? r.tanggal : hariIni(); t.max = hariIni();
    var g = baris(info, 'Gelombang', segmen({ G1: 'G1', G2: 'G2' }, r ? r.gelombang : '', function () { ISI = true; }, 'Gelombang'));
    var kl = D.akses.length > 1 ? baris(info, 'Kelompok', segmen(kelompokSaya(), r ? r.kelompok : D.akses.charAt(0), function () { ISI = true; isiDaftar(); }, 'Kelompok')) : { value: D.akses };

    var kepala = el('div', 'kepala-absen'), hitung = el('strong'), aksi = el('div');
    kepala.appendChild(hitung); kepala.appendChild(aksi); w.appendChild(kepala);
    var cari = isian('search'); cari.className = 'cari'; cari.placeholder = 'Cari nama'; cari.setAttribute('aria-label', 'Cari nama'); w.appendChild(cari);
    var saring = 'semua', seg = segmen({ semua: 'Semua', ya: 'Hadir', belum: 'Belum' }, 'semua', function () { saring = seg.value; isiDaftar(); }, 'Tampilkan');
    w.appendChild(seg);
    var daftar = el('div', 'bidang absen'), pilihan = {};
    (r ? r.hadir : []).forEach(function (e) { pilihan[e] = true; });
    w.appendChild(daftar);

    var lain = judul(w, 'Catatan rapat');
    var ev = kolom(lain, 'Poin evaluasi (bisa dibaca pengajar)', el('textarea'), r ? r.evaluasi : '');
    var kd = kolom(lain, 'Kendala halaqah (hanya HRD dan Pembina)', el('textarea'), r ? r.kendala : '');
    w.appendChild(el('p', 'ket', 'Jangan menulis nama peserta atau urusan pribadinya di poin evaluasi.'));

    var tarif = r ? r.tarif : 30000, bilah = el('div', 'bilah'), isi = el('div'), total = el('p'), tb = el('b'), ts = el('small');
    total.appendChild(tb); total.appendChild(ts); isi.appendChild(total); isi.appendChild(tombol('', 'Batal', batal));
    isi.appendChild(tombol('utama', 'Simpan', function () {
      if (!g.value) { pesan('Pilih gelombangnya dulu (G1 atau G2).', true); window.scrollTo(0, 0); return; }
      if (!terpilih().length && !confirm('Belum ada yang ditandai hadir. Tetap simpan?')) return;
      kirim('rapat_simpan', { p_id: r ? r.id : null, p_tanggal: t.value || null, p_gel: g.value, p_kelompok: kl.value, p_evaluasi: ev.value.trim(), p_kendala: kd.value.trim(), p_hadir: terpilih() }, 'Tersimpan. Menunggu persetujuan Pembina.', this);
    }));
    bilah.appendChild(isi); w.appendChild(bilah);

    function anggota() { return D.pengajar.filter(function (x) { return x.kelompok === kl.value && (x.aktif !== false || pilihan[x.email]); }); }
    function terpilih() { return anggota().filter(function (x) { return pilihan[x.email]; }).map(function (x) { return x.email; }); }
    function jumlah() {
      var n = terpilih().length;
      hitung.textContent = 'Hadir ' + n + ' dari ' + anggota().length;
      tb.textContent = rp(n * tarif); ts.textContent = n + ' orang × ' + rp(tarif);
    }
    function semua(ya) {
      if (!confirm(ya ? 'Tandai semua hadir?' : 'Kosongkan semua tanda hadir?')) return;
      anggota().forEach(function (x) { pilihan[x.email] = ya; }); ISI = true; isiDaftar();
    }
    aksi.appendChild(tombol('teks-tombol', 'Semua hadir', function () { semua(true); }));
    aksi.appendChild(tombol('teks-tombol', 'Kosongkan', function () { semua(false); }));
    function isiDaftar() {
      daftar.textContent = '';
      anggota().forEach(function (x, i) { /* nomor urut tetap, walau disaring */
        if (x.nama.toLowerCase().indexOf(cari.value.toLowerCase()) === -1 || (saring === 'ya' && !pilihan[x.email]) || (saring === 'belum' && pilihan[x.email])) return;
        var l = el('label', pilihan[x.email] ? 'ya' : ''), c = isian('checkbox'); c.checked = !!pilihan[x.email];
        c.addEventListener('change', function () { pilihan[x.email] = c.checked; l.className = c.checked ? 'ya' : ''; jumlah(); });
        l.appendChild(el('span', 'no', String(i + 1))); l.appendChild(el('span', 'nama', x.nama + (x.aktif === false ? ' (nonaktif)' : ''))); l.appendChild(c); daftar.appendChild(l);
      });
      if (!daftar.childNodes.length) daftar.appendChild(el('p', 'isian ket', 'Tidak ada nama di saringan ini.'));
      jumlah();
    }
    cari.addEventListener('input', isiDaftar); isiDaftar();
    window.scrollTo(0, 0);
  }

  /* ---------- Rekap: seperti buku absen, baris pengajar × kolom rapat ---------- */
  function rekap(w) {
    var kel = REKAP && D.akses.indexOf(REKAP) >= 0 ? REKAP : D.akses.charAt(0);
    if (D.akses.length > 1) {
      var sg = segmen(kelompokSaya(), kel, function () { REKAP = sg.value; ISI = false; gambar(); }, 'Kelompok'); w.appendChild(sg);
    }
    var rapat = D.rapat.filter(function (r) { return r.kelompok === kel; }).slice(0, 6).reverse();
    if (!rapat.length) { w.appendChild(el('p', 'ket', 'Belum ada rapat untuk direkap.')); return; }
    var bungkus = el('div', 'gulir'), tbl = el('table', 'rekap'), h = el('tr');
    h.appendChild(el('th', '', 'Pengajar'));
    rapat.forEach(function (r) { h.appendChild(el('th', '', tgl(r.tanggal).replace(/ \d{4}$/, '') + ' ' + r.gelombang + (r.status === 'draf' ? ' (draf)' : ''))); });
    h.appendChild(el('th', '', 'Hadir')); tbl.appendChild(h);
    D.pengajar.filter(function (x) { return x.kelompok === kel && (x.aktif !== false || rapat.some(function (r) { return r.hadir.indexOf(x.email) >= 0; })); }).forEach(function (x) {
      var tr = el('tr'), n = 0; var nm = el('td', '', x.nama); nm.title = x.nama; tr.appendChild(nm);
      rapat.forEach(function (r) { var ya = r.hadir.indexOf(x.email) >= 0; if (ya) n++; var td = el('td', ya ? 'ya' : 'tidak', ya ? '✓' : '–'); td.setAttribute('aria-label', ya ? 'hadir' : 'tidak tercatat'); tr.appendChild(td); });
      tr.appendChild(el('td', '', n + '/' + rapat.length)); tbl.appendChild(tr);
    });
    bungkus.appendChild(tbl); w.appendChild(bungkus);
    w.appendChild(el('p', 'ket', 'Menampilkan paling banyak 6 rapat terakhir. Geser ke samping bila tidak muat.'));
  }

  /* ---------- Keluhan ---------- */
  function lewat(k) { return k.status !== 'selesai' && k.tenggat && k.tenggat < hariIni(); }
  function kartuKeluhan(k) {
    var c = el('section', 'kartu'), s = el('p');
    s.appendChild(el('span', 'tanda' + (k.status === 'selesai' ? ' ok' : ''), STATUS[k.status]));
    if (lewat(k)) s.appendChild(el('span', 'tanda merah', 'Lewat tenggat'));
    c.appendChild(s);
    c.appendChild(el('p', 'teks', k.masalah));
    c.appendChild(el('p', 'ket', [tgl(k.tanggal), 'dari ' + SUMBER[k.sumber].toLowerCase(), k.pengajar_email && 'pengajar ' + nama(k.pengajar_email), k.murid && 'peserta ' + k.murid].filter(Boolean).join(' · ')));
    if (k.tindak_lanjut) c.appendChild(el('p', 'teks', 'Tindak lanjut: ' + k.tindak_lanjut));
    if (k.pj || k.tenggat) c.appendChild(el('p', 'ket', [k.pj && 'Penanggung jawab: ' + k.pj, k.tenggat && 'tenggat ' + tgl(k.tenggat)].filter(Boolean).join(' · ')));
    var a = el('div', 'aksi'); a.appendChild(tombol('', k.status === 'selesai' ? 'Ubah' : 'Tindak lanjuti', function () { formKeluhan(k); })); c.appendChild(a);
    return c;
  }
  function formKeluhan(k) {
    var w = $('daftar'); w.textContent = ''; pesan(''); document.body.classList.add('mengisi');
    w.appendChild(el('h2', '', k ? 'Tindak lanjut' : 'Catat keluhan'));
    var a = judul(w, 'Keluhan');
    var kl = kolom(a, 'Kelompok', pilih(kelompokSaya()), k ? k.kelompok : D.akses.charAt(0));
    var t = kolom(a, 'Tanggal keluhan', isian('date'), k ? k.tanggal : hariIni());
    var su = kolom(a, 'Dari siapa', pilih(SUMBER), k ? k.sumber : 'pengajar');
    var pg = el('select'); function isiGuru() {
      var lama = pg.value; pg.textContent = ''; var o0 = el('option', '', 'Tidak terkait pengajar tertentu'); o0.value = ''; pg.appendChild(o0);
      D.pengajar.filter(function (x) { return x.kelompok === kl.value; }).forEach(function (x) { var o = el('option', '', x.nama); o.value = x.email; pg.appendChild(o); });
      pg.value = lama;
    }
    kolom(a, 'Pengajar terkait', pg); isiGuru(); pg.value = k && k.pengajar_email || ''; kl.addEventListener('change', isiGuru);
    var mu = kolom(a, 'Nama peserta (boleh kosong)', isian('text'), k ? k.murid : '');
    var ms = kolom(a, 'Masalahnya', el('textarea'), k ? k.masalah : '');
    var b = judul(w, 'Tindak lanjut');
    var tl = kolom(b, 'Apa yang dilakukan', el('textarea'), k ? k.tindak_lanjut : '');
    var pj = kolom(b, 'Penanggung jawab', isian('text'), k ? k.pj : '');
    var tg = kolom(b, 'Tenggat', isian('date'), k ? k.tenggat : '');
    var st = kolom(b, 'Status', pilih(STATUS), k ? k.status : 'baru');
    w.appendChild(tombol('utama penuh', 'Simpan', function () {
      kirim('keluhan_simpan', { p_id: k ? k.id : null, p_kelompok: kl.value, p_tanggal: t.value || null, p_sumber: su.value, p_pengajar: pg.value, p_murid: mu.value.trim(),
        p_masalah: ms.value.trim(), p_tindak: tl.value.trim(), p_pj: pj.value.trim(), p_tenggat: tg.value || null, p_status: st.value, p_diubah: k ? k.diubah_at || null : null }, 'Keluhan tersimpan.', this);
    }));
    w.appendChild(tombol('penuh', 'Batal', batal));
    window.scrollTo(0, 0);
  }

  function gambar() {
    var w = $('daftar'); w.textContent = ''; document.body.classList.remove('mengisi');
    var buka = D.keluhan.filter(function (k) { return k.status !== 'selesai'; }).length;
    $('jmlKeluhan').textContent = buka ? '(' + buka + ')' : '';
    Array.prototype.forEach.call(document.querySelectorAll('#tab button'), function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === TAB)); });
    if (TAB === 'rapat') {
      w.appendChild(tombol('utama penuh', '+ Isi rapat', function () { formRapat(null); }));
      if (D.pembina) {
        var belum = D.rapat.filter(function (r) { return r.status === 'disetujui' && !r.dibayar_tgl; }).reduce(function (n, r) { return n + r.tarif * r.hadir.length; }, 0);
        if (belum) w.appendChild(el('p', 'kartu', 'Disetujui tetapi belum ditransfer: ' + rp(belum)));
      }
      D.rapat.forEach(function (r) { w.appendChild(kartuRapat(r)); });
      if (!D.rapat.length) w.appendChild(el('p', 'ket', 'Belum ada rapat yang diisi.'));
    } else if (TAB === 'rekap') rekap(w);
    else {
      w.appendChild(tombol('utama penuh', '+ Catat keluhan', function () { formKeluhan(null); }));
      D.keluhan.forEach(function (k) { w.appendChild(kartuKeluhan(k)); });
      if (!D.keluhan.length) w.appendChild(el('p', 'ket', 'Belum ada keluhan yang dicatat.'));
    }
  }

  $('tab').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || !D) return; var lama = TAB; TAB = b.dataset.tab; if (!batal()) TAB = lama; });
  $('daftar').addEventListener('input', function (e) { if (e.target.type !== 'search' && document.body.classList.contains('mengisi')) ISI = true; });
  var s = document.createElement('script'); s.src = LIB;
  s.onload = function () {
    sb = window.supabase.createClient(URL_SB, KUNCI);
    sb.auth.getSession().then(function (r) {
      if (!r.data || !r.data.session) { window.location.replace('login.html'); return; }
      muat();
    });
  };
  s.onerror = function () { pesan('Tidak dapat memuat halaman. Periksa koneksi lalu muat ulang.', true); };
  document.head.appendChild(s);
})();
