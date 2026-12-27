/* Rapat pengajar dan daftar keluhan. Hak akses diperiksa di database (rapat_akses); semua teks lewat textContent. */
(function () {
  'use strict';
  var URL_SB = 'https://bvltmjurkgnzmwtgdaic.supabase.co', KUNCI = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var KELOMPOK = { P: 'Akhwat', L: 'Ikhwan' }, SUMBER = { pengajar: 'Pengajar', peserta: 'Peserta', wali: 'Wali', admin: 'Admin' };
  var STATUS = { baru: 'Baru', proses: 'Ditangani', selesai: 'Selesai' };
  var sb, D = null, TAB = 'rapat', ISI = false; /* ISI: form sudah diisi dan belum disimpan */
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
  function kelompokSaya() { var o = {}; D.akses.split('').forEach(function (k) { o[k] = KELOMPOK[k]; }); return o; }

  /* ---------- Rapat ---------- */
  function batal() { if (ISI && !confirm('Buang isian yang belum disimpan?')) return false; ISI = false; pesan(''); gambar(); return true; }
  function kartuRapat(r) {
    var k = el('section', 'kartu'), total = r.tarif * r.hadir.length;
    k.appendChild(el('h2', '', tgl(r.tanggal) + ' · ' + r.gelombang + ' · ' + KELOMPOK[r.kelompok]));
    var s = el('p'); s.appendChild(el('span', 'tanda' + (r.status === 'disetujui' ? ' ok' : ''), r.status === 'disetujui' ? 'Disetujui' : 'Menunggu persetujuan Pembina'));
    if (r.dibayar_tgl) s.appendChild(el('span', 'tanda ok', 'Dibayar ' + tgl(r.dibayar_tgl))); k.appendChild(s);
    k.appendChild(el('p', '', r.hadir.length + ' hadir × ' + rp(r.tarif) + ' = ' + rp(total)));
    [['Daftar hadir', r.hadir.map(nama).sort().join('\n')], ['Evaluasi', r.evaluasi], ['Kendala halaqah (hanya HRD dan Pembina)', r.kendala]].forEach(function (b) {
      if (!b[1]) return; var d = el('details'); d.appendChild(el('summary', '', b[0])); d.appendChild(el('p', 'teks', b[1])); k.appendChild(d);
    });
    var a = el('div', 'aksi');
    if (r.status === 'draf') {
      a.appendChild(tombol('', 'Ubah', function () { formRapat(r); }));
      a.appendChild(tombol('', 'Hapus', function () { if (confirm('Hapus rapat ini beserta daftar hadirnya?')) kirim('rapat_hapus', { p_id: r.id }, 'Rapat dihapus.', this); }));
      if (D.pembina) a.appendChild(tombol('utama', 'Setujui ' + rp(total), function () {
        if (confirm('Setujui ' + r.hadir.length + ' orang, total ' + rp(total) + '? Sesudah disetujui, HRD tidak bisa mengubahnya.')) kirim('rapat_setujui', { p_id: r.id, p_ya: true, p_diubah: r.diubah_at }, 'Disetujui.', this);
      }));
    } else if (D.pembina) {
      if (r.dibayar_tgl) a.appendChild(tombol('', 'Batalkan tanda bayar', function () { kirim('rapat_bayar', { p_id: r.id, p_tgl: null }, 'Tanda bayar dibatalkan.', this); }));
      else {
        a.appendChild(tombol('', 'Batalkan persetujuan', function () { kirim('rapat_setujui', { p_id: r.id, p_ya: false }, 'Kembali menjadi draf.', this); }));
        a.appendChild(tombol('utama', 'Tandai sudah ditransfer', function () { if (confirm('Sudah mentransfer ' + rp(total) + '? Tanggal dicatat hari ini.')) kirim('rapat_bayar', { p_id: r.id, p_tgl: hariIni() }, 'Ditandai dibayar.', this); }));
      }
    }
    if (a.childNodes.length) k.appendChild(a);
    return k;
  }
  function formRapat(r) {
    var w = $('daftar'); w.textContent = ''; pesan('');
    var f = el('section', 'kartu'); f.appendChild(el('h2', '', r ? 'Ubah rapat' : 'Isi rapat'));
    var t = kolom(f, 'Tanggal rapat', isian('date'), r ? r.tanggal : hariIni()); t.max = hariIni();
    var g = kolom(f, 'Gelombang', pilih({ '': 'Pilih…', G1: 'Gelombang 1', G2: 'Gelombang 2' }), r ? r.gelombang : '');
    var kl = kolom(f, 'Kelompok', pilih(kelompokSaya()), r ? r.kelompok : D.akses.charAt(0));
    f.appendChild(el('p', 'kolom', 'Centang yang hadir'));
    var cari = isian('search'); cari.placeholder = 'Cari nama'; cari.setAttribute('aria-label', 'Cari nama'); f.appendChild(cari);
    var daftar = el('div', 'hadir'), hitung = el('div', 'hitung'), pilihan = {};
    (r ? r.hadir : []).forEach(function (e) { pilihan[e] = true; });
    function terpilih() { return D.pengajar.filter(function (x) { return x.kelompok === kl.value && pilihan[x.email]; }).map(function (x) { return x.email; }); }
    function jumlah() { var n = terpilih().length; hitung.textContent = n + ' hadir × ' + rp(r ? r.tarif : 30000) + ' = ' + rp(n * (r ? r.tarif : 30000)); }
    function isiDaftar() {
      daftar.textContent = '';
      D.pengajar.filter(function (x) { return x.kelompok === kl.value && (x.aktif !== false || pilihan[x.email]) && x.nama.toLowerCase().indexOf(cari.value.toLowerCase()) !== -1; }).forEach(function (x) {
        var l = el('label'), c = isian('checkbox'); c.checked = !!pilihan[x.email];
        c.addEventListener('change', function () { pilihan[x.email] = c.checked; jumlah(); });
        l.appendChild(c); l.appendChild(el('span', '', x.nama + (x.aktif === false ? ' (nonaktif)' : ''))); daftar.appendChild(l);
      });
      jumlah();
    }
    cari.addEventListener('input', isiDaftar); kl.addEventListener('change', isiDaftar);
    f.appendChild(daftar); isiDaftar();
    var ev = kolom(f, 'Poin evaluasi (bisa dibaca pengajar)', el('textarea'), r ? r.evaluasi : '');
    var kd = kolom(f, 'Kendala halaqah (hanya HRD dan Pembina)', el('textarea'), r ? r.kendala : '');
    f.appendChild(el('p', 'ket', 'Jangan menulis nama peserta atau urusan pribadinya di poin evaluasi.'));
    f.appendChild(hitung);
    f.appendChild(tombol('utama', 'Simpan', function () {
      if (!g.value) { pesan('Pilih gelombangnya dulu.', true); return; }
      if (!terpilih().length && !confirm('Belum ada yang dicentang hadir. Tetap simpan?')) return;
      kirim('rapat_simpan', { p_id: r ? r.id : null, p_tanggal: t.value || null, p_gel: g.value, p_kelompok: kl.value, p_evaluasi: ev.value.trim(), p_kendala: kd.value.trim(), p_hadir: terpilih() }, 'Tersimpan. Menunggu persetujuan Pembina.', this);
    }));
    f.appendChild(tombol('', 'Batal', batal));
    w.appendChild(f); window.scrollTo(0, 0);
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
    var w = $('daftar'); w.textContent = ''; pesan('');
    var f = el('section', 'kartu'); f.appendChild(el('h2', '', k ? 'Tindak lanjut' : 'Catat keluhan'));
    var kl = kolom(f, 'Kelompok', pilih(kelompokSaya()), k ? k.kelompok : D.akses.charAt(0));
    var t = kolom(f, 'Tanggal keluhan', isian('date'), k ? k.tanggal : hariIni());
    var su = kolom(f, 'Dari siapa', pilih(SUMBER), k ? k.sumber : 'pengajar');
    var pg = el('select'); function isiGuru() {
      var lama = pg.value; pg.textContent = ''; var o0 = el('option', '', 'Tidak terkait pengajar tertentu'); o0.value = ''; pg.appendChild(o0);
      D.pengajar.filter(function (x) { return x.kelompok === kl.value; }).forEach(function (x) { var o = el('option', '', x.nama); o.value = x.email; pg.appendChild(o); });
      pg.value = lama;
    }
    kolom(f, 'Pengajar terkait', pg); isiGuru(); pg.value = k && k.pengajar_email || ''; kl.addEventListener('change', isiGuru);
    var mu = kolom(f, 'Nama peserta (boleh kosong)', isian('text'), k ? k.murid : '');
    var ms = kolom(f, 'Masalahnya', el('textarea'), k ? k.masalah : '');
    var tl = kolom(f, 'Tindak lanjut', el('textarea'), k ? k.tindak_lanjut : '');
    var pj = kolom(f, 'Penanggung jawab', isian('text'), k ? k.pj : '');
    var tg = kolom(f, 'Tenggat', isian('date'), k ? k.tenggat : '');
    var st = kolom(f, 'Status', pilih(STATUS), k ? k.status : 'baru');
    f.appendChild(tombol('utama', 'Simpan', function () {
      kirim('keluhan_simpan', { p_id: k ? k.id : null, p_kelompok: kl.value, p_tanggal: t.value || null, p_sumber: su.value, p_pengajar: pg.value, p_murid: mu.value.trim(),
        p_masalah: ms.value.trim(), p_tindak: tl.value.trim(), p_pj: pj.value.trim(), p_tenggat: tg.value || null, p_status: st.value, p_diubah: k ? k.diubah_at || null : null }, 'Keluhan tersimpan.', this);
    }));
    f.appendChild(tombol('', 'Batal', batal));
    w.appendChild(f); window.scrollTo(0, 0);
  }

  function gambar() {
    var w = $('daftar'); w.textContent = '';
    var buka = D.keluhan.filter(function (k) { return k.status !== 'selesai'; }).length;
    $('jmlKeluhan').textContent = buka ? '(' + buka + ')' : '';
    Array.prototype.forEach.call(document.querySelectorAll('.tab button'), function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === TAB)); });
    if (TAB === 'rapat') {
      w.appendChild(tombol('utama', '+ Isi rapat', function () { formRapat(null); }));
      if (D.pembina) {
        var belum = D.rapat.filter(function (r) { return r.status === 'disetujui' && !r.dibayar_tgl; }).reduce(function (n, r) { return n + r.tarif * r.hadir.length; }, 0);
        if (belum) w.appendChild(el('p', 'kartu', 'Disetujui tetapi belum ditransfer: ' + rp(belum)));
      }
      D.rapat.forEach(function (r) { w.appendChild(kartuRapat(r)); });
      if (!D.rapat.length) w.appendChild(el('p', 'ket', 'Belum ada rapat yang diisi.'));
    } else {
      w.appendChild(tombol('utama', '+ Catat keluhan', function () { formKeluhan(null); }));
      D.keluhan.forEach(function (k) { w.appendChild(kartuKeluhan(k)); });
      if (!D.keluhan.length) w.appendChild(el('p', 'ket', 'Belum ada keluhan yang dicatat.'));
    }
  }

  document.querySelector('.tab').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || !D) return; var lama = TAB; TAB = b.dataset.tab; if (!batal()) TAB = lama; });
  $('daftar').addEventListener('input', function (e) { if (e.target.type !== 'search') ISI = true; });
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
