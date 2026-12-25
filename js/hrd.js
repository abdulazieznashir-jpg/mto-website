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
  var URUTAN_STATUS = Object.keys(LABEL_STATUS);
  var semua = [], sb = null, pesanTimer = null, terakhir = null, saringStatus = '', ditolak = false;

  // Pesan sukses hilang sendiri setelah 5 detik; pesan error tetap tampil.
  function pesan(t, buruk) {
    var p = $('hrdPesan');
    clearTimeout(pesanTimer);
    p.textContent = t || ''; p.className = 'pesan' + (buruk ? ' bad' : '');
    if (t && !buruk) pesanTimer = setTimeout(function () { p.textContent = ''; }, 5000);
  }
  function tgl(s) { return s ? new Date(s).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB' : '-'; }
  function jam(d) { return d.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }) + ' WIB'; }

  // Nomor WhatsApp jadi tautan chat (08xx -> 628xx).
  function tautanWa(wa) {
    var d = String(wa || '').replace(/\D/g, '');
    if (!d) return null;
    if (d.charAt(0) === '0') d = '62' + d.slice(1);
    else if (d.charAt(0) === '8') d = '62' + d;
    var a = el('a', 'wa', wa);
    a.href = 'https://wa.me/' + d; a.target = '_blank'; a.rel = 'noopener';
    a.addEventListener('click', function (e) { e.stopPropagation(); });
    a.addEventListener('keydown', function (e) { e.stopPropagation(); });
    return a;
  }
  function badgeStatus(st) { return el('span', 'status s-' + st, LABEL_STATUS[st] || st); }

  function labelIsian(k) {
    if (k.indexOf('Penyaring:') !== 0) return k;
    var t = k.toLowerCase();
    if (t.indexOf('musik') >= 0) return 'Kuis 1 (hukum musik)';
    if (t.indexOf('ilmu') >= 0) return 'Kuis 2 (mengambil ilmu)';
    return k;
  }

  function muat(cb) {
    var s = document.createElement('script');
    s.src = SUPABASE_JS;
    s.onload = function () { sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); window.MTO_SB = sb; document.dispatchEvent(new CustomEvent('mto-sb')); if (window.MTO_PINDAH_AKUN) window.MTO_PINDAH_AKUN(sb); cb(); };
    s.onerror = function () { pesan('Tidak dapat memuat layanan. Periksa koneksi lalu muat ulang halaman.', true); };
    document.head.appendChild(s);
  }

  // Pastikan token login masih berlaku (getSession memperbarui token yang kedaluwarsa) sebelum memanggil database.
  // Tanpa ini, tab yang lama di latar belakang memanggil dengan token basi dan mendapat 401 (JWT expired).
  function panggilDaftar() {
    return sb.auth.getSession().then(function (s) {
      if (!s.data || !s.data.session) return { error: { message: 'Sesi login berakhir. Silakan masuk lagi.' } };
      return sb.rpc('hrd_daftar_lamaran', { p_jenis: null });
    });
  }

  function ambil() {
    panggilDaftar().then(function (r) {
      if (r.error) {
        var m = r.error.message || '';
        if (m.indexOf('Akses khusus HRD') >= 0) { ditolak = true; $('hrdTidakBerhak').hidden = false; return; }
        pesan('Data belum bisa dimuat: ' + m, true);
        return;
      }
      semua = r.data || [];
      terakhir = new Date();
      $('hrdIsi').hidden = false;
      tampil();
    });
  }

  // Muat ulang data tiap 60 detik selama tab terbuka, tanpa mengganggu filter dan detail yang sedang dibuka.
  function segarkan() {
    if (document.hidden || !sb || ditolak) return;   // akun tanpa akses HRD tidak perlu mencoba terus
    panggilDaftar().then(function (r) {
      if (r.error) return;
      var lama = {}; semua.forEach(function (x) { lama[x.id] = true; });
      var baru = (r.data || []).filter(function (x) { return !lama[x.id]; }).length;
      semua = r.data || [];
      terakhir = new Date();
      tampil();
      if (baru) pesan(baru + ' pelamar baru masuk.');
    });
  }

  function bandingkan(a, b) {
    var k = $('urutkan').value;
    if (k === 'nama') return String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { sensitivity: 'base' });
    var h = new Date(a.dibuat_at || 0) - new Date(b.dibuat_at || 0);
    return k === 'lama' ? h : -h;
  }

  function posisiCocok(x, f) {
    if (!f) return true;
    if (f === 'pengajar') return x.jenis === 'pengajar_1' || x.jenis === 'pengajar_2';
    return x.jenis === f;
  }
  function tglPendek(s) { return s ? new Date(s).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }) : '-'; }

  function tampil() {
    var fp = $('filterPosisi').value;
    var qt = $('cariNama').value.trim().toLowerCase(), q = qt.replace(/\D/g, '');
    var body = $('hrdBody'); body.textContent = '';

    // Angka di tombol status mengikuti posisi dan pencarian.
    var cocok = semua.filter(function (x) {
      if (!posisiCocok(x, fp)) return false;
      if (!qt) return true;
      return (x.nama || '').toLowerCase().indexOf(qt) >= 0 || (!!q && (x.wa || '').indexOf(q) >= 0);
    });
    var hitung = {};
    cocok.forEach(function (x) { hitung[x.status] = (hitung[x.status] || 0) + 1; });
    var ringkas = $('ringkas'), geser = ringkas.scrollLeft; ringkas.textContent = '';
    ringkas.appendChild(chip('', 'Semua ' + cocok.length));
    URUTAN_STATUS.forEach(function (k) { if (hitung[k] || saringStatus === k) ringkas.appendChild(chip(k, LABEL_STATUS[k] + ' ' + (hitung[k] || 0))); });
    ringkas.scrollLeft = geser;
    $('hrdKet').textContent = terakhir ? 'Diperbarui ' + jam(terakhir) : '';

    var hasil = cocok.filter(function (x) { return !saringStatus || x.status === saringStatus; });
    hasil.sort(bandingkan);
    if (!hasil.length) { body.appendChild(el('li', 'kosong', 'Tidak ada pelamar yang cocok.')); return; }
    hasil.forEach(function (x) {
      var li = el('li', 'baris');
      var b = el('button', 'buka'); b.type = 'button';
      var ava = el('span', 'ava', (String(x.nama || '').trim().charAt(0) || '?').toUpperCase()); ava.setAttribute('aria-hidden', 'true');
      var isi = el('span', 'isi');
      isi.appendChild(el('span', 'nama', x.nama));
      isi.appendChild(el('span', 'meta', (LABEL_JENIS[x.jenis] || x.jenis) + ' · ' + tglPendek(x.dibuat_at)));
      var tanda = el('span', 'tanda'); tanda.appendChild(badgeStatus(x.status));
      if (x.tahap2_at) tanda.appendChild(el('span', 'tanda-t2', 'Formulir Tahap 2 terisi'));
      isi.appendChild(tanda);
      b.appendChild(ava); b.appendChild(isi);
      b.addEventListener('click', function () { buka(x); });
      li.appendChild(b);
      var a = tautanWa(x.wa);
      if (a) { a.className = 'wa-bulat'; a.textContent = 'WA'; a.setAttribute('aria-label', 'WhatsApp ' + (x.nama || '')); li.appendChild(a); }
      body.appendChild(li);
    });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function chip(k, t) {
    var c = el('button', 'chip', t); c.type = 'button'; c.setAttribute('aria-pressed', String(saringStatus === k));
    c.addEventListener('click', function () { saringStatus = k; tampil(); });
    return c;
  }

  function buka(x) {
    var panel = $('hrdDetail');
    $('detailJudul').textContent = x.nama;
    $('detailSub').textContent = (LABEL_JENIS[x.jenis] || x.jenis) + ' · dikirim ' + tgl(x.dibuat_at);
    var wa = $('detailWa'); wa.textContent = '';
    var tw = tautanWa(x.wa); if (tw) { tw.className = 'wa-besar'; tw.textContent = 'Chat WhatsApp ' + x.wa; wa.appendChild(tw); }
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
    function baris(k, v) {
      dl.appendChild(el('dt', null, k));
      if (v && v.nodeType) { var dd = el('dd'); dd.appendChild(v); dl.appendChild(dd); return; }
      dl.appendChild(el('dd', null, v == null || v === '' ? '-' : String(v)));
    }
    if (!tw) baris('WhatsApp', x.wa);
    if (x.status_diubah_at) baris('Status diubah', tgl(x.status_diubah_at));
    Object.keys(x.data || {}).forEach(function (k) { baris(labelIsian(k), x.data[k]); });
    if (x.tahap2) {
      var hd = el('dt', 'judul-t2', 'Formulir Tahap 2 · dikirim ' + tgl(x.tahap2_at));
      dl.appendChild(hd); dl.appendChild(el('dd', 'judul-t2', 'Berkas dan rekaman dikirim pelamar lewat WhatsApp admin rekrutmen.'));
      Object.keys(x.tahap2).forEach(function (k) { baris(k, x.tahap2[k]); });
    } else if (x.status === 'tahap2') {
      baris('Formulir Tahap 2', 'Belum diisi');
    }
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
  }

  function ubahStatus(x, status, sel) {
    sel.disabled = true;
    sb.rpc('hrd_ubah_status', { p_id: x.id, p_status: status }).then(function (r) {
      sel.disabled = false;
      if (r.error) { sel.value = x.status; window.alert('Status belum berubah: ' + (r.error.message || '')); return; }
      var kini = semua.filter(function (y) { return y.id === x.id; })[0] || x;   // daftar bisa sudah dimuat ulang
      x.status = kini.status = status; x.status_diubah_at = kini.status_diubah_at = new Date().toISOString();
      $('hrdDetail').close();
      pesan('Status ' + x.nama + ' diubah menjadi "' + LABEL_STATUS[status] + '".');
      tampil();
    });
  }

  function mulai() {
    ['filterPosisi', 'urutkan'].forEach(function (id) { $(id).addEventListener('change', tampil); });
    $('cariNama').addEventListener('input', tampil);
    $('detailTutup').addEventListener('click', function () { $('hrdDetail').close(); });
    $('hrdDetail').addEventListener('click', function (e) { if (e.target === this) this.close(); });   // ketuk area gelap = tutup
    setInterval(segarkan, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) segarkan(); });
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
