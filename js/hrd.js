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
  var semua = [], sb = null, pesanTimer = null, terakhir = null;
  var urut = { kolom: 'dibuat_at', arah: -1 };   // bawaan: terbaru di atas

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

  // Ringkasan jawaban kuis penyaring dari isian formulir.
  function ringkasKuis(data) {
    var bagian = [];
    Object.keys(data || {}).forEach(function (k) {
      if (k.indexOf('Penyaring:') !== 0) return;
      var t = k.toLowerCase(), v = String(data[k] || '').toLowerCase();
      if (t.indexOf('musik') >= 0) bagian.push('Musik: ' + (v.indexOf('haram') >= 0 ? 'haram' : 'mubah'));
      else if (t.indexOf('ilmu') >= 0) bagian.push('Guru: ' + (v.indexOf('selektif') >= 0 ? 'selektif' : 'ambil dari semua ustadz'));
    });
    return bagian.join(' · ');
  }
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
        if (m.indexOf('Akses khusus HRD') >= 0) { $('hrdTidakBerhak').hidden = false; return; }
        pesan('Data belum bisa dimuat: ' + m, true);
        return;
      }
      semua = r.data || [];
      terakhir = new Date();
      $('hrdIsi').hidden = false;
      tampil();
    });
    cekKesepakatan();
  }

  // Kesepakatan kerja yang menunggu diisi: tampilkan pengingat yang membuka halaman Tugas di admin.
  function cekKesepakatan() {
    sb.rpc('ks_saya').then(function (r) {
      var n = ((r && r.data && r.data.dokumen) || []).filter(function (d) { return d.status === 'ditawarkan'; }).length;
      if (!n || $('hrdKs')) return;
      var box = el('div', 'pesan', ''); box.id = 'hrdKs';
      box.style.cssText = 'background:#FFF4D6;border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap';
      box.appendChild(el('span', '', n + ' kesepakatan kerja menunggu Anda pilih dan setujui.'));
      var a = el('a', '', 'Buka kesepakatan'); a.href = 'admin.html#tugas';
      a.style.cssText = 'background:#8B6328;color:#fff;padding:8px 14px;border-radius:999px;text-decoration:none;font-weight:600';
      box.appendChild(a);
      var sub = document.querySelector('.hrd .sub'); sub.parentNode.insertBefore(box, sub.nextSibling);
    }, function () { /* bukan staf */ });
  }

  // Muat ulang data tiap 60 detik selama tab terbuka, tanpa mengganggu filter dan detail yang sedang dibuka.
  function segarkan() {
    if (document.hidden || !sb) return;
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
    var k = urut.kolom, h;
    if (k === 'nama') h = String(a.nama || '').localeCompare(String(b.nama || ''), 'id', { sensitivity: 'base' });
    else if (k === 'status') h = URUTAN_STATUS.indexOf(a.status) - URUTAN_STATUS.indexOf(b.status);
    else h = new Date(a.dibuat_at || 0) - new Date(b.dibuat_at || 0);
    return h * urut.arah;
  }
  function tandaiUrut() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-urut]'), function (b) {
      var aktif = b.getAttribute('data-urut') === urut.kolom;
      b.parentNode.setAttribute('aria-sort', aktif ? (urut.arah > 0 ? 'ascending' : 'descending') : 'none');
      b.setAttribute('data-arah', aktif ? (urut.arah > 0 ? '↑' : '↓') : '');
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
    hasil.sort(bandingkan);
    tandaiUrut();

    // Angka ringkasan mengikuti filter yang sedang dipakai.
    var hitung = {};
    hasil.forEach(function (x) { hitung[x.status] = (hitung[x.status] || 0) + 1; });
    var ringkas = $('ringkas'); ringkas.textContent = '';
    var difilter = !!(fp || fs || qt);
    ringkas.appendChild(chip(difilter ? 'Ditampilkan ' + hasil.length + ' dari ' + semua.length : 'Total ' + semua.length));
    Object.keys(LABEL_STATUS).forEach(function (k) { if (hitung[k]) ringkas.appendChild(chip(LABEL_STATUS[k] + ': ' + hitung[k])); });
    if (terakhir) { var c = chip('Diperbarui ' + jam(terakhir)); c.className = 'chip redup'; ringkas.appendChild(c); }

    if (!hasil.length) { var tr0 = el('tr'); var td0 = el('td', null, 'Tidak ada data yang cocok.'); td0.colSpan = 5; tr0.appendChild(td0); body.appendChild(tr0); }
    hasil.forEach(function (x) {
      var tr = el('tr', 'klik');
      tr.tabIndex = 0;
      tr.appendChild(el('td', null, x.nama));
      var tdWa = el('td'); var a = tautanWa(x.wa); if (a) tdWa.appendChild(a); else tdWa.textContent = x.wa || '-';
      tr.appendChild(tdWa);
      tr.appendChild(el('td', null, LABEL_JENIS[x.jenis] || x.jenis));
      tr.appendChild(el('td', null, tgl(x.dibuat_at)));
      var tdSt = el('td'); tdSt.appendChild(badgeStatus(x.status));
      if (x.tahap2_at) tdSt.appendChild(el('span', 'tanda-t2', 'Formulir Tahap 2 terisi'));
      tr.appendChild(tdSt);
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
    function baris(k, v) {
      dl.appendChild(el('dt', null, k));
      if (v && v.nodeType) { var dd = el('dd'); dd.appendChild(v); dl.appendChild(dd); return; }
      dl.appendChild(el('dd', null, v == null || v === '' ? '-' : String(v)));
    }
    baris('Nama', x.nama);
    baris('WhatsApp', tautanWa(x.wa) || x.wa);
    baris('Dikirim', tgl(x.dibuat_at));
    baris('Status diubah', tgl(x.status_diubah_at));
    var kuis = ringkasKuis(x.data);
    if (kuis) baris('Jawaban kuis', kuis);
    Object.keys(x.data || {}).forEach(function (k) { baris(labelIsian(k), x.data[k]); });
    if (x.tahap2) {
      var hd = el('dt', 'judul-t2', 'Formulir Tahap 2 · dikirim ' + tgl(x.tahap2_at));
      dl.appendChild(hd); dl.appendChild(el('dd', 'judul-t2', 'Berkas dan rekaman dikirim pelamar lewat WhatsApp admin rekrutmen.'));
      Object.keys(x.tahap2).forEach(function (k) { baris(k, x.tahap2[k]); });
    } else if (x.status === 'tahap2') {
      baris('Formulir Tahap 2', 'Belum diisi');
    }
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
    Array.prototype.forEach.call(document.querySelectorAll('[data-urut]'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-urut');
        if (urut.kolom === k) urut.arah = -urut.arah;
        else { urut.kolom = k; urut.arah = k === 'dibuat_at' ? -1 : 1; }
        tampil();
      });
    });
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
