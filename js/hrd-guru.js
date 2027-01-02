/* Daftar guru untuk HRD: dibuka dari angka stok di panel Pelamar. Rincian, ubah data, nonaktifkan / aktifkan.
 * Data lewat fungsi hrd_guru_* di database (memeriksa email login). Semua teks dimasukkan dengan textContent. */
(function () {
  'use strict';
  var HARI = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad'];
  var ALASAN = ['Tidak jadi ikut', 'Mengundurkan diri', 'Tidak bisa dihubungi', 'Tidak bisa mengajar malam', 'Melanggar SOP', 'Lainnya'];
  var STATUS = [['siap', 'Siap'], ['mengajar', 'Mengajar'], ['nonaktif', 'Nonaktif'], ['semua', 'Semua']];
  var semua = [], status = 'siap', jk = '', cari = '', dibuka = '', pesanT;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function tombol(cls, teks, fn) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function pesan(t, buruk) {
    var p = $('guruPesan'); clearTimeout(pesanT);
    p.textContent = t || ''; p.className = 'pesan' + (buruk ? ' bad' : '');
    if (t && !buruk) pesanT = setTimeout(function () { p.textContent = ''; }, 5000);
  }
  function rpc(fn, args) {
    return window.MTO_SB.rpc(fn, args || {}).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; });
  }
  function namaJk(k) { return k === 'L' ? 'Ikhwan' : k === 'P' ? 'Akhwat' : 'Jenis kelamin belum diisi'; }
  function cocokStatus(g, k) { return k === 'siap' ? g.aktif && !g.murid : k === 'mengajar' ? g.aktif && g.murid > 0 : k === 'nonaktif' ? !g.aktif : true; }
  function label(g) { return !g.aktif ? ['Nonaktif', 's-tidak_lolos'] : g.murid ? [g.murid + ' murid', 's-dicek'] : ['Siap mengajar', 's-diterima']; }
  function waktu(g) { return g.slot_malam ? 'punya slot malam' : g.isi_jadwal ? 'tidak ada slot malam' : 'belum isi jadwal'; }
  function tautanWa(wa) {
    var d = String(wa || '').replace(/\D/g, '');
    if (!d) return null;
    if (d.charAt(0) === '0') d = '62' + d.slice(1); else if (d.charAt(0) === '8') d = '62' + d;
    return 'https://wa.me/' + d;
  }

  /* ---------- Daftar ---------- */
  function muat() {
    return rpc('hrd_guru_daftar').then(function (d) { semua = Array.isArray(d) ? d : []; gambar(); })
      .catch(function (e) { pesan('Daftar guru belum bisa dimuat: ' + e.message, true); });
  }
  function gambar() {
    var q = cari.trim().toLowerCase();
    var cocok = semua.filter(function (g) { return (!jk || g.jk === jk) && (!q || String(g.nama || '').toLowerCase().indexOf(q) >= 0); });
    var seg = $('guruLihat'); seg.textContent = '';
    STATUS.forEach(function (s) {
      var b = tombol('seg', null, function () { status = s[0]; gambar(); });
      b.setAttribute('aria-pressed', String(status === s[0]));
      b.appendChild(el('b', null, String(cocok.filter(function (g) { return cocokStatus(g, s[0]); }).length))); b.appendChild(el('span', null, s[1]));
      seg.appendChild(b);
    });
    var ul = $('guruBody'); ul.textContent = '';
    var hasil = cocok.filter(function (g) { return cocokStatus(g, status); });
    if (!hasil.length) { ul.appendChild(el('li', 'kosong', 'Tidak ada guru yang cocok.')); return; }
    hasil.forEach(function (g) {
      var li = el('li', 'baris'), b = tombol('buka', null, function () { buka(g.email); });
      var ava = el('span', 'ava', (String(g.nama || '').replace(/^(Ustadz|Ustadzah)\s+/i, '').charAt(0) || '?').toUpperCase()); ava.setAttribute('aria-hidden', 'true');
      var isi = el('span', 'isi'), tanda = el('span', 'tanda'), L = label(g);
      isi.appendChild(el('span', 'nama', g.nama));
      isi.appendChild(el('span', 'meta', namaJk(g.jk) + ' · ' + (g.aktif ? waktu(g) : g.alasan_nonaktif || 'tanpa catatan alasan')));
      tanda.appendChild(el('span', 'status ' + L[1], L[0])); isi.appendChild(tanda);
      b.appendChild(ava); b.appendChild(isi); li.appendChild(b);
      var w = tautanWa(g.wa);
      if (w) { var a = el('a', 'wa-bulat', 'WA'); a.href = w; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', 'WhatsApp ' + g.nama); li.appendChild(a); }
      ul.appendChild(li);
    });
  }

  /* ---------- Rincian ---------- */
  function blok(judul) { var s = el('section', 'blok'); s.appendChild(el('h3', null, judul)); return s; }
  function baris(dl, k, v) { dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v == null || v === '' ? '-' : String(v))); }
  function perHari(daftar, teks) {
    var h = {}; daftar.forEach(function (x) { (h[x.hari] = h[x.hari] || []).push(teks(x)); });
    return Object.keys(h).sort().map(function (k) { return [HARI[k] || 'Hari ' + k, h[k].join(', ')]; });
  }
  function daftarDl(wadah, pasangan, kosong) {
    if (!pasangan.length) { wadah.appendChild(el('p', 'kecil', kosong)); return; }
    var dl = el('dl'); pasangan.forEach(function (p) { baris(dl, p[0], p[1]); }); wadah.appendChild(dl);
  }
  function buka(email) {
    dibuka = email;
    rpc('hrd_guru_detail', { p_email: email }).then(function (g) {
      if (dibuka !== email || !g) return;
      tampilDetail(g);
    }).catch(function (e) { pesan(e.message, true); });
  }
  function tampilDetail(g) {
    var d = $('guruDetail'), isi = $('guruIsi'), murid = g.murid || [];
    $('guruJudul').textContent = g.nama;
    $('guruSub').textContent = namaJk(g.jk) + ' · ' + (!g.aktif ? 'Nonaktif' : murid.length ? 'Mengajar ' + murid.length + ' murid' : 'Siap, belum punya murid');
    isi.textContent = '';
    var w = tautanWa(g.wa);
    if (w) { var a = el('a', 'wa-besar', 'Chat WhatsApp ' + g.wa); a.href = w; a.target = '_blank'; a.rel = 'noopener'; isi.appendChild(a); }
    if (!g.aktif) { var mati = blok('Guru ini nonaktif'); mati.appendChild(el('p', 'kecil', 'Alasan: ' + (g.alasan_nonaktif || 'tidak tercatat') + (g.status_diubah_oleh ? ' · oleh ' + g.status_diubah_oleh : ''))); isi.appendChild(mati); }

    var info = blok('Data guru'), dl = el('dl');
    baris(dl, 'Email', g.email); baris(dl, 'Nomor WhatsApp', g.wa);
    baris(dl, 'Gelombang', (g.gelombang || []).map(function (x) { return x.replace('gelombang_', 'Gelombang '); }).join(', '));
    baris(dl, 'Kapasitas', g.kapasitas_menit == null ? 'belum diatur' : g.kapasitas_menit + ' menit');
    baris(dl, 'Murid yang sudah selesai', g.selesai);
    baris(dl, 'Catatan HRD', g.catatan);
    info.appendChild(dl); isi.appendChild(info);

    var m = blok('Murid sekarang (' + murid.length + ')');
    daftarDl(m, murid.map(function (x) { return [x.nama, [x.program, x.kelas].filter(Boolean).join(' · ')]; }), 'Belum ada murid.'); isi.appendChild(m);
    var j = blok('Jadwal mengajar');
    daftarDl(j, perHari(g.jadwal || [], function (x) { return x.jam + ' ' + x.nama; }), 'Belum ada jadwal terpasang.'); isi.appendChild(j);
    var k = blok('Jam kosong yang diisi guru');
    daftarDl(k, perHari(g.kosong || [], function (x) { return x.mulai + '–' + x.selesai; }), 'Guru belum mengisi jam kosong.'); isi.appendChild(k);
    isi.appendChild(formUbah(g));
    isi.appendChild(formStatus(g));
    if (!d.open) d.showModal();
    d.scrollTop = 0;
  }
  function formUbah(g) {
    var d = el('details', 'blok guru-ubah'); d.appendChild(el('summary', null, 'Edit data'));
    function isian(judul, e) { var l = el('label', 'isian', judul); l.appendChild(e); d.appendChild(l); return e; }
    var sel = el('select'); sel.name = 'jk';
    (g.jk ? [] : [['', 'Belum diisi']]).concat([['L', 'Ikhwan'], ['P', 'Akhwat']]).forEach(function (o) { var x = el('option', null, o[1]); x.value = o[0]; if ((g.jk || '') === o[0]) x.selected = true; sel.appendChild(x); });
    isian('Jenis kelamin', sel);
    var wa = el('input'); wa.type = 'text'; wa.name = 'wa'; wa.inputMode = 'tel'; wa.maxLength = 20; wa.value = g.wa || ''; isian('Nomor WhatsApp', wa);
    var kap = el('input'); kap.type = 'text'; kap.name = 'kapasitas'; kap.inputMode = 'numeric'; kap.maxLength = 5; kap.value = g.kapasitas_menit == null ? '' : g.kapasitas_menit; isian('Kapasitas mengajar (menit per hari)', kap);
    var gel = el('div', 'guru-gel'), kotak = ['gelombang_1', 'gelombang_2'].map(function (n, i) {
      var l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = n; c.checked = (g.gelombang || []).indexOf(n) >= 0;
      l.appendChild(c); l.appendChild(document.createTextNode(' Gelombang ' + (i + 1))); gel.appendChild(l); return c;
    });
    d.appendChild(gel);
    var cat = el('textarea'); cat.name = 'catatan'; cat.rows = 3; cat.maxLength = 2000; cat.value = g.catatan || ''; isian('Catatan HRD', cat);
    d.appendChild(el('p', 'kecil', 'Nama dan email tidak bisa diubah di sini karena dipakai menautkan murid. Minta Owner bila salah.'));
    d.appendChild(tombol('tbl utama', 'Simpan perubahan', function () {
      var b = this, n = kap.value.trim();
      if (n && !/^\d{1,5}$/.test(n)) { window.alert('Kapasitas diisi angka saja.'); return; }
      b.disabled = true;
      rpc('hrd_guru_simpan', { p_email: g.email, p_jk: sel.value || null, p_kapasitas: n === '' ? null : Number(n), p_gelombang: kotak.filter(function (c) { return c.checked; }).map(function (c) { return c.value; }), p_wa: wa.value, p_catatan: cat.value })
        .then(function () { pesan('Data ' + g.nama + ' disimpan.'); sesudah(g.email); })
        .catch(function (e) { b.disabled = false; window.alert('Belum tersimpan: ' + e.message); });
    }));
    return d;
  }
  function formStatus(g) {
    var s = el('section', 'blok guru-status'), n = (g.murid || []).length;
    function ubah(aktif, alasan, b, teks) {
      if (!window.confirm(teks)) return;
      b.disabled = true;
      rpc('hrd_guru_aktif', { p_email: g.email, p_aktif: aktif, p_alasan: alasan })
        .then(function () { pesan(g.nama + (aktif ? ' diaktifkan lagi.' : ' dinonaktifkan.')); sesudah(g.email); })
        .catch(function (e) { b.disabled = false; window.alert('Belum berubah: ' + e.message); });
    }
    if (!g.aktif) {
      s.appendChild(tombol('tbl utama', 'Aktifkan lagi', function () { ubah(true, null, this, 'Aktifkan lagi ' + g.nama + '? Akses panel gurunya kembali.'); }));
      return s;
    }
    if (n && !g.owner) {
      s.appendChild(el('p', 'kecil', 'Tidak bisa dinonaktifkan: masih punya ' + n + ' murid. Minta After Sales memindahkan muridnya dulu, atau minta Owner.'));
      return s;
    }
    var form = el('div', 'form-alasan'); form.hidden = true;
    var sel = el('select'); sel.setAttribute('aria-label', 'Alasan');
    ALASAN.forEach(function (a) { var o = el('option', null, a); o.value = a; sel.appendChild(o); });
    var ket = el('input'); ket.type = 'text'; ket.maxLength = 200; ket.placeholder = 'Keterangan (opsional)';
    form.appendChild(sel); form.appendChild(ket);
    form.appendChild(tombol('tbl bahaya', 'Ya, nonaktifkan', function () {
      ubah(false, sel.value + (ket.value.trim() ? ': ' + ket.value.trim() : ''), this,
        'Nonaktifkan ' + g.nama + '?\n\nIa tidak bisa membuka panel guru dan tidak bisa diberi murid. Bisa diaktifkan lagi.' + (n ? '\n\nPERHATIAN: masih punya ' + n + ' murid. Pindahkan muridnya.' : ''));
    }));
    s.appendChild(tombol('tbl tipis merah guru-off', 'Nonaktifkan pengajar', function () { form.hidden = false; this.hidden = true; }));
    s.appendChild(form);
    return s;
  }
  function sesudah(email) {
    muat().then(function () { if ($('guruDetail').open && dibuka === email) buka(email); });
    if (window.MTO_HRD_SEGARKAN) window.MTO_HRD_SEGARKAN();
  }

  /* ---------- Halaman ---------- */
  function tampil(ya) {
    $('hrdGuru').hidden = !ya; $('hrdIsi').hidden = ya;
    if (!ya && $('guruDetail').open) $('guruDetail').close();
  }
  function bukaHalaman(o) {
    o = o || {}; status = o.status || 'siap'; jk = o.jk || ''; cari = ''; $('guruCari').value = ''; $('guruJk').value = jk;
    history.pushState({ guru: 1 }, '', '#guru');
    tampil(true); $('guruBody').textContent = ''; pesan('');
    $('hrdGuru').scrollIntoView({ block: 'start' });
    muat();
  }
  if (location.hash === '#guru') history.replaceState(null, '', location.pathname + location.search);   // sisa sebelum dimuat ulang
  window.MTO_GURU = { buka: bukaHalaman };
  window.addEventListener('popstate', function () { tampil(location.hash === '#guru'); });
  $('guruKembali').addEventListener('click', function () { history.back(); });
  $('guruCari').addEventListener('input', function () { cari = this.value; if (cari && status === 'siap') status = 'semua'; gambar(); });
  $('guruJk').addEventListener('change', function () { jk = this.value; gambar(); });
  $('guruTutup').addEventListener('click', function () { $('guruDetail').close(); });
  $('guruDetail').addEventListener('click', function (e) { if (e.target === this) this.close(); });
})();
