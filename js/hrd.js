/* Panel HRD: daftar lamaran dan perubahan status.
 * Data diambil lewat hrd_daftar_lamaran; database memeriksa email login (lihat supabase/lowongan-status.sql).
 * Semua teks dimasukkan dengan textContent.
 */
(function () {
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';

  var $ = function (id) { return document.getElementById(id); };
  var LABEL_JENIS = { pengajar_1: 'Pengajar · Formulir 1', pengajar_2: 'Pengajar · Formulir 2', koordinator: 'Koordinator Pengajar', deal_maker: 'Deal Maker' };
  var LABEL_STATUS = { diproses: 'Sedang diproses', dicek: 'Sedang dicek', tahap2: 'Tahap 2', interview: 'Interview', diterima: 'Diterima', tidak_lolos: 'Belum lolos' };
  var semua = [], sb = null;

  function pesan(t, buruk) { var p = $('hrdPesan'); p.textContent = t || ''; p.className = 'pesan' + (buruk ? ' bad' : ''); }
  function tgl(s) { return s ? new Date(s).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'; }

  function muat(cb) {
    var s = document.createElement('script');
    s.src = SUPABASE_JS;
    s.onload = function () { sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); cb(); };
    s.onerror = function () { pesan('Tidak dapat memuat layanan. Periksa koneksi lalu muat ulang halaman.', true); };
    document.head.appendChild(s);
  }

  function ambil() {
    sb.rpc('hrd_daftar_lamaran', { p_jenis: null }).then(function (r) {
      if (r.error) {
        var m = r.error.message || '';
        if (m.indexOf('Akses khusus HRD') >= 0) { $('hrdTidakBerhak').hidden = false; return; }
        pesan('Data belum bisa dimuat: ' + m, true);
        return;
      }
      semua = r.data || [];
      $('hrdIsi').hidden = false;
      tampil();
    });
  }

  function posisiCocok(x, f) {
    if (!f) return true;
    if (f === 'pengajar') return x.jenis === 'pengajar_1' || x.jenis === 'pengajar_2';
    return x.jenis === f;
  }

  function tampil() {
    var fp = $('filterPosisi').value, fs = $('filterStatus').value;
    var q = $('cariNama').value.trim().toLowerCase().replace(/\D/g, '');
    var qt = $('cariNama').value.trim().toLowerCase();
    var body = $('hrdBody'); body.textContent = '';

    var hasil = semua.filter(function (x) {
      if (!posisiCocok(x, fp)) return false;
      if (fs && x.status !== fs) return false;
      if (qt) {
        var nama = (x.nama || '').toLowerCase();
        var wa = (x.wa || '');
        if (nama.indexOf(qt) < 0 && (!q || wa.indexOf(q) < 0)) return false;
      }
      return true;
    });

    // Angka ringkasan mengikuti filter yang sedang dipakai.
    var hitung = {};
    hasil.forEach(function (x) { hitung[x.status] = (hitung[x.status] || 0) + 1; });
    var ringkas = $('ringkas'); ringkas.textContent = '';
    var difilter = !!(fp || fs || qt);
    ringkas.appendChild(chip(difilter ? 'Ditampilkan ' + hasil.length + ' dari ' + semua.length : 'Total ' + semua.length));
    Object.keys(LABEL_STATUS).forEach(function (k) { if (hitung[k]) ringkas.appendChild(chip(LABEL_STATUS[k] + ': ' + hitung[k])); });

    if (!hasil.length) { var tr0 = el('tr'); var td0 = el('td', null, 'Tidak ada data yang cocok.'); td0.colSpan = 5; tr0.appendChild(td0); body.appendChild(tr0); }
    hasil.forEach(function (x) {
      var tr = el('tr', 'klik');
      tr.tabIndex = 0;
      tr.appendChild(el('td', null, x.nama));
      tr.appendChild(el('td', null, x.wa));
      tr.appendChild(el('td', null, LABEL_JENIS[x.jenis] || x.jenis));
      tr.appendChild(el('td', null, tgl(x.dibuat_at)));
      tr.appendChild(el('td', null, LABEL_STATUS[x.status] || x.status));
      tr.addEventListener('click', function () { buka(x); });
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') buka(x); });
      body.appendChild(tr);
    });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function chip(t) { return el('span', 'chip', t); }

  function buka(x) {
    var panel = $('hrdDetail');
    panel.hidden = false;
    $('detailJudul').textContent = x.nama + ' · ' + (LABEL_JENIS[x.jenis] || x.jenis);
    var sel = $('detailStatus'); sel.textContent = '';
    Object.keys(LABEL_STATUS).forEach(function (k) {
      var o = el('option', null, LABEL_STATUS[k]); o.value = k; if (k === x.status) o.selected = true; sel.appendChild(o);
    });
    sel.onchange = function () {
      // Pelamar bisa melihat statusnya sendiri, jadi setiap perubahan dikonfirmasi dulu.
      var ok = window.confirm('Ubah status ' + x.nama + ' menjadi "' + LABEL_STATUS[sel.value] + '"?\n\nPelamar bisa langsung melihat status ini di halaman lowongan.');
      if (!ok) { sel.value = x.status; return; }
      ubahStatus(x, sel.value, sel);
    };
    var dl = $('detailIsi'); dl.textContent = '';
    function baris(k, v) { dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v == null || v === '' ? '-' : String(v))); }
    baris('Nama', x.nama);
    baris('WhatsApp', x.wa);
    baris('Dikirim', tgl(x.dibuat_at));
    baris('Status diubah', tgl(x.status_diubah_at));
    Object.keys(x.data || {}).forEach(function (k) { baris(k, x.data[k]); });
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function ubahStatus(x, status, sel) {
    sel.disabled = true;
    sb.rpc('hrd_ubah_status', { p_id: x.id, p_status: status }).then(function (r) {
      sel.disabled = false;
      if (r.error) { pesan('Status belum berubah: ' + (r.error.message || ''), true); return; }
      x.status = status; x.status_diubah_at = new Date().toISOString();
      pesan('Status ' + x.nama + ' diubah menjadi "' + LABEL_STATUS[status] + '".');
      tampil();
    });
  }

  function mulai() {
    ['filterPosisi', 'filterStatus'].forEach(function (id) { $(id).addEventListener('change', tampil); });
    $('cariNama').addEventListener('input', tampil);
    muat(function () {
      sb.auth.getSession().then(function (r) {
        var sesi = r.data && r.data.session;
        if (!sesi) { $('hrdMasuk').hidden = false; return; }
        ambil();
      });
    });
  }
  mulai();
})();
