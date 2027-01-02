/* Halaman guru: murid aktif, murid lama (bisa diajak lagi), detail, edit, dan absen + progres per sesi.
 * Data dari RPC guru_kelas_saya / guru_kelas_detail (lihat supabase/migrations/20261214120000_kelas_murid_riwayat.sql).
 * Pola UI: daftar + panel detail bertab, absen cepat dengan "Semua hadir" + konfirmasi, murid lama diurutkan dari yang terbaru.
 */
(function () {
  var sb = null, LIHAT = '', wadah = null;
  var DATA = { aktif: [], lama: [], guru: {}, periode: '' };
  var TAB = 'aktif', CARI = '', LAMA_BUKA = false;
  var KH = { H: 'Hadir', I: 'Izin', S: 'Sakit', A: 'Alpa', G: 'Guru izin' };
  var PROGRAM = ['Pra Tahsin', 'Tahsin', 'Ziyadah', "Muroja'ah"];
  var KELAS = ['silver', 'gold', 'platinum'];
  var LINK_MEET_RE = /^https:\/\/meet\.google\.com\/[a-z0-9-]+/i;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function arg(x) { x = x || {}; if (LIHAT) x.p_lihat = LIHAT; return x; }
  function hariIni() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function tgl(iso, panjang) {
    if (!iso) return '';
    try { return new Date(String(iso).slice(0, 10) + 'T00:00:00').toLocaleDateString('id-ID', panjang ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }); }
    catch (e) { return iso; }
  }
  function kelasLabel(k) { k = String(k || ''); return k ? k.charAt(0).toUpperCase() + k.slice(1) : ''; }
  function inisial(n) { return String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (k) { return k.charAt(0).toUpperCase(); }).join(''); }
  function namaRapi(n) { return String(n || '').toLowerCase().replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); }); }
  function persenHadir(k) { var t = (k.h || 0) + (k.i || 0) + (k.s || 0) + (k.a || 0); return t ? Math.round(k.h / t * 100) : null; }
  /* [{hari, jam}] -> [{hari: 'Senin–Jumat', jam: '19:00'}]; hari dengan jam yang sama digabung. */
  function grupSesi(arr) {
    var g = [];
    arr.forEach(function (x) {
      var t = g.filter(function (y) { return y.jam === x.jam; })[0];
      if (t) t.h.push(Number(x.hari)); else g.push({ jam: x.jam, h: [Number(x.hari)] });
    });
    return g.map(function (x) {
      var n = x.h.length, urut = n > 2 && x.h[n - 1] - x.h[0] === n - 1;
      return { hari: urut ? HARI_NAMA[x.h[0]] + '–' + HARI_NAMA[x.h[n - 1]] : x.h.map(function (h) { return HARI_NAMA[h]; }).join(', '), jam: x.jam };
    });
  }
  function jadwalTeks(m) {
    if (!m.jadwal_pasti) return 'Jam belum diisi';
    if ((m.sesi || []).length) return grupSesi(m.sesi).map(function (x) { return x.hari + ' ' + x.jam.replace(':', '.'); }).join('; ') + ' WIB';
    var hari = m.hari === 'weekend' ? 'Weekend' : (m.hari === 'weekday' ? 'Weekdays' : '');
    var jam = m.jam ? m.jam + ' WIB' : '';
    var t = [hari, jam].filter(Boolean).join(' · ');
    return t || 'Jam belum diisi';
  }
  function waLink(wa, pesan) {
    var n = String(wa || '').replace(/\D/g, '');
    if (n.charAt(0) === '0') n = '62' + n.slice(1);
    return n ? 'https://wa.me/' + n + (pesan ? '?text=' + encodeURIComponent(pesan) : '') : '';
  }
  function toast(msg, buruk) {
    var t = el('div', 'gk-toast' + (buruk ? ' buruk' : ''), esc(msg));
    t.setAttribute('role', 'status');
    /* Ditunda sebentar: pemanggil sering menutup panel tepat setelah toast(). */
    setTimeout(function () { (document.querySelector('dialog.gk-panel[open]') || document.body).appendChild(t); }, 0);
    setTimeout(function () { t.classList.add('pergi'); }, 2600);
    setTimeout(function () { t.remove(); }, 3100);
  }
  function rpc(nama, args) {
    return sb.rpc(nama, args).then(function (r) {
      if (r.error) throw new Error(r.error.message || 'Gagal');
      return r.data;
    });
  }

  /* ---------- Daftar ---------- */
  function muat() {
    if (!wadah) return;
    rpc('guru_kelas_saya', arg()).then(function (d) {
      DATA = d || DATA;
      render(); muatKonfirmasi();
    }).catch(function () {
      wadah.innerHTML = '<p class="mr-kosong">Daftar murid belum bisa dimuat. Muat ulang halaman.</p>';
    });
  }

  /* Murid yang masa sekarangnya belum habis tapi sudah punya kelas lanjutan tampil satu kartu; kelas lanjutan jadi keterangan. */
  function gabungLanjut(arr) {
    var per = {}, urut = [];
    arr.forEach(function (m) {
      var e = String(m.email || '').toLowerCase();
      if (!per[e]) { per[e] = []; urut.push(e); }
      per[e].push(m);
    });
    return urut.map(function (e) {
      var g = per[e].slice().sort(function (a, b) { return String(((a.kelas || {}).masa || {}).mulai || '').localeCompare(String(((b.kelas || {}).masa || {}).mulai || '')); });
      var i = 0; while (i < g.length - 1 && sudahHabis(g[i])) i++;   /* periode lama yang sudah habis tidak jadi kartu utama */
      var utama = g[i]; utama.lanjut = g.slice(i + 1).map(function (x) { return x.kelas || {}; });
      return utama;
    });
  }
  function sudahHabis(m) { var ms = (m.kelas || {}).masa; return !!ms && Number(ms.sisa) < 0; }
  function noPeriode(k) { return Number(String(k.periode || '').replace(/\D/g, '')) || 0; }
  /* jalan = masih dalam masa belajar; du = masa habis tetapi periode berikutnya sudah dibayar; tunggu = belum tercatat daftar ulang */
  function keadaan(m) { if (!sudahHabis(m)) return 'jalan'; var k = m.kelas || {}; return Number(k.du_sampai) > noPeriode(k) ? 'du' : 'tunggu'; }
  function lanjutHtml(m) {
    return (m.lanjut || []).map(function (k) {
      var ms = k.masa || {};
      return '<p class="gk-lanjut">Lanjut <b>' + esc(k.periode || '') + ' · Gel. ' + esc(String(ms.gelombang || '').replace(/\D/g, '')) + '</b> mulai ' + esc(tglPendek(ms.mulai)) +
        (k.fee ? ' · fee ' + rp(k.fee.tarif) : '') + '</p>';
    }).join('');
  }

  function render() {
    var aktif = gabungLanjut(DATA.aktif || []), lama = DATA.lama || [];
    var habis = aktif.filter(function (m) { return keadaan(m) === 'tunggu'; });
    var pctList = aktif.map(function (m) { return persenHadir(m.kelas || {}); }).filter(function (x) { return x !== null; });
    var rataHadir = pctList.length ? Math.round(pctList.reduce(function (a, b) { return a + b; }, 0) / pctList.length) + '%' : '—';
    var petunjukPush = (!LIHAT) /* iPhone di Safari biasa tidak punya Notification: tetap diajak */
      ? '<button type="button" class="gk-push" data-notif><b>Nyalakan notifikasi</b><span>Dapat pengingat sesi dan kabar penting langsung di HP. Ketuk di sini.</span></button>' : '';
    /* Fitur baru: ajakan berlatih tampil sampai guru lulus "coba sendiri" (tanda yang sama dengan daftar misi di Panduan). */
    var belumLatih = false;
    try { belumLatih = !LIHAT && !!window.MTO_CONTOH && !window.MTO_CONTOH.aktif() && !document.body.classList.contains('gk-baca') && !localStorage.getItem('mto_misi:guru:sertifikat'); } catch (er) { /* abaikan */ }
    var ajakLatih = belumLatih ? '<button type="button" class="gk-push" data-latih-sertifikat><b>Baru: cetak sertifikat juz</b><span>Murid lulus ujian 1 juz? Sertifikatnya bisa langsung diunduh di sini. Ketuk untuk latihan dulu dengan murid contoh.</span></button>' : '';
    wadah.innerHTML = petunjukPush + '<div class="gk-kj-tempat"></div>' + ajakLatih +
      '<div class="gk-stat">' +
        '<div><b>' + (aktif.length - habis.length) + '</b><span>Murid aktif</span></div>' +
        '<div><b>' + habis.length + '</b><span>Belum daftar ulang</span></div>' +
        '<div><b>' + rataHadir + '</b><span>Rata-rata hadir</span></div>' +
      '</div>' +
      '<div class="gk-seg" role="tablist" aria-label="Jenis murid">' +
        '<button type="button" role="tab" data-tab="aktif" aria-selected="' + (TAB === 'aktif') + '">Murid saya <small>' + aktif.length + '</small></button>' +
        '<button type="button" role="tab" data-tab="jadwal" aria-selected="' + (TAB === 'jadwal') + '">Jadwal</button>' +
        '<button type="button" role="tab" data-tab="mukafaah" aria-selected="' + (TAB === 'mukafaah') + '">Mukafaah</button>' +
      '</div>' +
      '<div class="gk-alat">' +
        '<input type="search" class="gk-cari" placeholder="Cari nama murid" value="' + esc(CARI) + '" aria-label="Cari nama murid">' +
        (TAB === 'aktif' && aktif.length ? '<button type="button" class="mr-btn gk-absen-btn" data-aksi="absen">Absen semua murid</button>' : '') +
      '</div>' +
      '<p class="gk-ket">Periode ' + esc(DATA.periode || '-') + '. Ketuk Detail untuk riwayat sesi, Isi jam atau Ubah waktu untuk mengatur hari dan jam belajar, Catatan untuk data murid.</p>' +
      '<div class="gk-daftar"></div>';
    gambarKonfirmasi();
    var daftar = wadah.querySelector('.gk-daftar');
    if (TAB === 'mukafaah') {
      var al2 = wadah.querySelector('.gk-alat'); if (al2) al2.remove();
      var kt2 = wadah.querySelector('.gk-ket'); if (kt2) kt2.remove();
      muatMukafaah(daftar);
      return;
    }
    if (TAB === 'jadwal') {
      var al = wadah.querySelector('.gk-alat'); if (al) al.remove();
      var kt = wadah.querySelector('.gk-ket'); if (kt) kt.remove();
      muatJadwal(daftar);
      return;
    }
    var cocok = function (m) { return !CARI || String(m.nama || '').toLowerCase().indexOf(CARI.toLowerCase()) !== -1; };
    var list = aktif.filter(cocok);
    if (!list.length) {
      daftar.innerHTML = '<p class="mr-kosong">' + (CARI ? 'Tidak ada murid aktif dengan nama itu.' : 'Belum ada murid aktif di periode ini.') + '</p>';
    }
    [['jalan', 'Sedang belajar', ''],
     ['du', 'Sudah daftar ulang', 'Pembayaran periode baru sudah tercatat. Kelasnya menunggu dibuka admin, jadi tidak perlu diajak lagi.'],
     ['tunggu', 'Belum daftar ulang', 'Periode lalunya sudah selesai dan daftar ulangnya belum tercatat. Ajak dengan lembut, ya.']].forEach(function (g) {
      var isi = list.filter(function (m) { return keadaan(m) === g[0]; });
      if (!isi.length) return;
      daftar.appendChild(el('div', 'gk-kel', '<h3>' + g[1] + ' <small>' + isi.length + '</small></h3>' + (g[2] ? '<p>' + g[2] + '</p>' : '')));
      isi.forEach(function (m) { daftar.appendChild(g[0] === 'tunggu' ? kartuLama(m) : kartuAktif(m)); });   /* periode lama cukup jadi riwayat ringkas */
    });
    /* Murid lama: di bawah daftar murid aktif, tertutup sampai ditekan */
    var listLama = lama.filter(cocok);
    if (lama.length) {
      var seksi = el('section', 'gk-lama-seksi',
        '<button type="button" class="gk-lama-tog" data-aksi="lama" aria-expanded="' + LAMA_BUKA + '"><span>Murid lama <small>' + (CARI ? listLama.length + ' dari ' + lama.length : lama.length) + '</small></span><i aria-hidden="true">' + (LAMA_BUKA ? '▴' : '▾') + '</i></button>');
      if (LAMA_BUKA) {
        seksi.appendChild(el('p', 'gk-ket', 'Murid yang pernah belajar dengan Anda dan belum ikut lagi. Yang paling baru selesai tampil paling atas, karena paling mudah diajak kembali.'));
        var dl = el('div', 'gk-daftar gk-daftar-lama');
        if (!listLama.length) dl.innerHTML = '<p class="mr-kosong">Tidak ada murid lama dengan nama itu.</p>';
        listLama.forEach(function (m) { dl.appendChild(kartuLama(m)); });
        seksi.appendChild(dl);
      }
      wadah.appendChild(seksi);
    }
  }

  function tglPendek(iso) { var p = String(iso || '').split('-'); var B = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']; return p.length === 3 ? Number(p[2]) + ' ' + B[Number(p[1]) - 1] : ''; }
  function masaHtml(k) {
    var ms = k.masa; if (!ms) return '';
    var sisa = Number(ms.sisa), total = Math.max(1, Number(ms.total) || 1), lewat = Math.max(0, Math.min(total, Number(ms.lewat) || 0));
    var belum = Number(ms.lewat) <= 0 && String(ms.mulai) > hariIni();
    var st = belum ? 'belum' : sisa < 0 ? 'habis' : sisa <= 3 ? 'merah' : sisa <= 7 ? 'kuning' : 'hijau';
    var besar = belum ? 'Mulai ' + tglPendek(ms.mulai) : sisa < 0 ? 'Sudah berakhir' : sisa === 0 ? 'Hari terakhir' : sisa + ' hari lagi';
    return '<div class="gk-masa gk-masa-' + st + '" role="group" aria-label="Masa belajar">' +
      '<div class="gk-masa-atas"><span class="gk-masa-per">' + esc(k.periode || '') + ' · Gel. ' + esc(String(ms.gelombang || 'G1').replace(/\D/g, '')) + '</span><b>' + esc(besar) + '</b></div>' +
      '<div class="gk-masa-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + lewat + '"><span style="width:' + Math.round(lewat / total * 100) + '%"></span></div>' +
      '<div class="gk-masa-bawah"><span>' + esc(tglPendek(ms.mulai)) + '</span><span>Hari ke-' + lewat + ' dari ' + total + '</span><span>' + esc(tglPendek(ms.berakhir)) + '</span></div></div>';
  }
  function feeHtml(k) {
    var f = k.fee; if (!f) return '';
    return '<div><dt>Fee periode ini</dt><dd>' + rp(f.tarif) +
      '<small>' + esc(kelasLabel(k.kelas) + ' · ' + (f.jadwal === 'weekend' ? 'Weekend' : 'Weekday') + ' · ' + (f.tipe === 'PB' ? 'Peserta baru' : 'Peserta lanjut')) + '</small>' +
      '<button type="button" class="gk-fee-salah" data-aksi="fee">Ada yang keliru?</button></dd></div>';
  }
  var IKON_WA = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>';
  function kelasKey(k) { k = String(k || '').toLowerCase(); return KELAS.indexOf(k) >= 0 ? k : 'silver'; }
  function bolehKirim() {
    if (LIHAT && !(window.MTO_TRIAL && window.MTO_TRIAL.aktif())) { toast('Mode lihat: hanya pengajarnya sendiri yang bisa mengirim.'); return false; }
    return true;
  }
  /* Lembar isian ala iOS: naik dari bawah di HP, di tengah layar di komputer. kirim(form) mengembalikan Promise. */
  function lembar(judul, sub, isi, labelKirim, kirim) {
    var dlg = el('dialog', 'gk-panel gk-lembar');
    dlg.setAttribute('aria-label', judul);
    dlg.innerHTML = '<form class="gk-panel-isi"><div class="gk-panel-kepala"><div class="gk-nama"><b>' + esc(judul) + '</b><span>' + esc(sub) + '</span></div>' +
      '<button type="button" class="gk-tutup" aria-label="Tutup">×</button></div><div class="gk-form-edit">' + isi +
      '<p class="gk-salah" role="alert" hidden></p><button type="submit" class="mr-btn">' + esc(labelKirim) + '</button></div></form>';
    var f = dlg.querySelector('form'), salah = f.querySelector('.gk-salah'), tbl = f.querySelector('[type="submit"]');
    function galat(t) { salah.textContent = t; salah.hidden = !t; }
    function tutup() { dlg.close(); dlg.remove(); }
    dlg.querySelector('.gk-tutup').addEventListener('click', tutup);
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.remove(); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); galat('');
      var j;
      try { j = kirim(f); } catch (er) { galat(er.message); return; }
      tbl.disabled = true; tbl.textContent = 'Mengirim…';
      j.then(tutup).catch(function (er) { tbl.disabled = false; tbl.textContent = labelKirim; if (dlg.isConnected) galat(er.message || 'Gagal mengirim.'); else toast(er.message, true); });
    });
    f.addEventListener('input', function () { if (!tbl.disabled) galat(''); }); /* pesan salah hilang begitu isiannya dibetulkan */
    document.body.appendChild(dlg);
    dlg.showModal();
    return dlg;
  }
  function pilihanHtml(nama, daftar) {
    return '<div class="gk-pilih">' + daftar.map(function (x, i) { return '<label><input type="radio" name="' + nama + '" value="' + esc(x[0]) + '"' + (i ? '' : ' checked') + '><span>' + esc(x[1]) + '</span></label>'; }).join('') + '</div>';
  }
  function laporFee(k, m) {
    if (!bolehKirim()) return;
    var f = k.fee || {};
    var baris = [['Kelas', kelasLabel(k.kelas)], ['Jadwal', f.jadwal === 'weekend' ? 'Weekend' : 'Weekday'], ['Jenis peserta', f.tipe === 'PB' ? 'Peserta baru' : 'Peserta lanjut'], ['Mukafaah periode ini', rp(f.tarif)]];
    lembar('Ajukan perbaikan data', namaRapi(m.nama) + ' · ' + (k.periode || ''),
      '<p class="gk-judul-kecil">Yang tercatat sekarang</p><div class="gk-catat">' + baris.map(function (x) { return '<div><span>' + x[0] + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') + '</div>' +
      '<p class="gk-judul-kecil">Bagian mana yang belum sesuai?</p>' + pilihanHtml('bagian', [['Kelas', 'Kelas'], ['Jadwal', 'Jadwal'], ['Jenis peserta', 'Jenis peserta'], ['Nominal', 'Nominal']]) +
      '<label>Seharusnya bagaimana?<textarea name="cat" rows="3" maxlength="400" placeholder="contoh: Ananda peserta baru, bukan peserta lanjut"></textarea></label>' +
      '<p class="gk-ket">Pembina akan memeriksa dan memperbarui datanya. Terima kasih sudah teliti.</p>',
      'Kirim ke Pembina', function (form) {
        var cat = form.cat.value.trim();
        if (cat.length < 3) throw new Error('Tuliskan dulu yang seharusnya.');
        return rpc('guru_lapor_fee', { p_kelas_id: k.kelas_id, p_catatan: form.bagian.value + ': ' + cat }).then(function () { toast('Terkirim ke Pembina. Jazakumullahu khairan.'); });
      });
  }

  function kartuAktif(m) {
    var k = m.kelas || {}, pct = persenHadir(k), t = k.terakhir, kk = kelasKey(k.kelas);
    var c = el('article', 'gk-kartu k-' + kk);
    var sesiHadir = k.sesi ? k.h + '/' + (k.sesi - (k.g || 0)) : '0';
    c.innerHTML =
      '<div class="gk-kepala"><span class="gk-ava" aria-hidden="true">' + esc(inisial(m.nama)) + '</span>' +
        '<div class="gk-nama"><b>' + esc(namaRapi(m.nama)) + '</b><span>' + esc(k.program || 'Program belum diisi') + '</span></div>' +
        '<span class="gk-kls kls-' + kk + '">' + esc(kelasLabel(k.kelas)) + '</span></div>' +
      masaHtml(k) + lanjutHtml(m) +
      '<div class="gk-ringkas">' +
        '<div><b>' + (pct !== null ? pct + '%' : '—') + '</b><span>Hadir ' + sesiHadir + '</span></div>' +
        '<div><b>' + (k.rata_nilai != null ? k.rata_nilai : '—') + '</b><span>Rata nilai</span></div>' +
        '<div><b>' + (m.pertemuan || 0) + '/' + (((k.fee || {}).jadwal || m.hari) === 'weekend' ? 8 : 15) + '</b><span>Pertemuan</span></div>' +
      '</div>' +
      '<dl class="gk-rinci">' +
        '<div><dt>Jadwal</dt><dd>' + esc(jadwalTeks(m)) + '</dd></div>' +
        feeHtml(k) +
        '<div><dt>Terakhir</dt><dd>' + (t ? esc(tgl(t.tanggal)) + '<small>' + (t.kehadiran === 'H' ? esc(t.capaian || 'Hadir') : esc(KH[t.kehadiran])) + '</small>' : 'Belum ada catatan sesi') + '</dd></div>' +
      '</dl>' +
      (k.utang_pengganti > 0 ? '<p class="gk-utang">Utang pertemuan pengganti: <b>' + k.utang_pengganti + '</b></p>' : '') +
      (keadaan(m) === 'du' ? '<p class="gk-du">✓ Sudah daftar ulang · menunggu kelas baru dibuka</p>' : '') +
      '<div class="gk-aksi-utama">' +
        '<button type="button" class="gk-tbl gk-utama" data-aksi="lapor">Lapor sesi</button>' +
        (m.wa ? '<a class="gk-tbl gk-wa gk-ikon" href="' + esc(waLink(m.wa)) + '" target="_blank" rel="noopener" aria-label="Kirim WhatsApp ke ' + esc(namaRapi(m.nama)) + '">' + IKON_WA + '</a>' : '') +
      '</div>' +
      '<div class="gk-aksi-sek">' +
        '<button type="button" class="gk-tbl" data-aksi="detail">Detail</button>' +
        '<button type="button" class="gk-tbl gk-tulis" data-aksi="waktu">' + (m.jadwal_pasti ? 'Ubah waktu' : 'Isi jam') + '</button>' +
        '<button type="button" class="gk-tbl" data-aksi="edit">Catatan</button>' +
        (adaHafalan(k) ? '<button type="button" class="gk-tbl gk-lebar" data-aksi="sertifikat">Sertifikat juz</button>' : '') +
      '</div>';
    c.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-aksi]');
      if (!b || b.disabled) return;
      var a = b.getAttribute('data-aksi');
      if (a === 'fee') laporFee(k, m);
      else if (a === 'lapor') bukaLapor(m);
      else if (a === 'waktu') bukaAturWaktu(m.email, muat);
      else if (a === 'sertifikat') bukaSertifikat(m, k);
      else bukaDetail(m, a === 'edit' ? 'edit' : (a === 'sesi' ? 'sesi' : 'ringkas'));
    });
    return c;
  }

  function pesanAjak(m) {
    var k = m.kelas || {}, t = k.terakhir;
    var capaian = '';
    if (t && t.capaian) capaian = ' dan terakhir sudah sampai "' + t.capaian + '"';
    else if (k.level_awal) capaian = ' (' + k.level_awal + ')';
    return 'Assalamu\'alaikum warahmatullah. Saya ' + (DATA.guru && DATA.guru.nama ? DATA.guru.nama : 'pengajar') +
      ', pengajar ' + namaRapi(m.nama) + ' di Mahkota Tahfizh Online. Alhamdulillah, di periode ' + (k.periode || 'lalu') + ' kemarin ' +
      namaRapi(m.nama) + ' belajar ' + (k.program || 'Al-Qur\'an') + capaian + '. Periode baru sudah dibuka, insyaAllah kita bisa lanjutkan lagi bersama. Apakah berkenan ikut kembali?';
  }

  function kartuLama(m) {
    var k = m.kelas || {}, pct = persenHadir(k), t = k.terakhir;
    var c = el('article', 'gk-kartu gk-lama k-' + kelasKey(k.kelas));
    var capaian = '';
    (function () { /* capaian terakhir yang hadir */
      if (t && t.kehadiran === 'H' && t.capaian) capaian = t.capaian;
    })();
    c.innerHTML =
      '<div class="gk-kepala"><span class="gk-ava" aria-hidden="true">' + esc(inisial(m.nama)) + '</span>' +
        '<div class="gk-nama"><b>' + esc(namaRapi(m.nama)) + '</b><span>Terakhir ' + esc(k.periode || '-') + ' · ' + esc([k.program, kelasLabel(k.kelas)].filter(Boolean).join(' · ')) +
        (m.jumlah_periode > 1 ? ' · ' + m.jumlah_periode + ' periode' : '') + '</span></div>' +
        (k.predikat ? '<span class="mr-paket">' + esc(k.predikat) + '</span>' : '') + '</div>' +
      '<div class="gk-angka">' +
        '<span><b>' + (pct !== null ? pct + '%' : '—') + '</b> hadir</span>' +
        '<span><b>' + (k.rata_nilai != null ? k.rata_nilai : '—') + '</b> rata nilai</span>' +
        '<span><b>' + (k.sesi || 0) + '</b> sesi</span>' +
      '</div>' +
      (k.utang_pengganti > 0 ? '<p class="gk-utang">Utang pertemuan pengganti: <b>' + k.utang_pengganti + '</b></p>' : '') +
      '<p class="gk-terakhir">' + (capaian ? 'Capaian terakhir: ' + esc(capaian) : (k.level_awal ? 'Level awal: ' + esc(k.level_awal) : 'Belum ada catatan capaian.')) + '</p>' +
      '<p class="gk-hubungi">' + (k.dihubungi_at ? 'Sudah dihubungi ' + esc(tgl(k.dihubungi_at)) : 'Belum dihubungi untuk periode baru') + '</p>' +
      '<div class="gk-aksi">' +
        (m.wa ? '<a class="gk-tbl gk-utama" data-aksi="ajak" href="' + esc(waLink(m.wa, pesanAjak(m))) + '" target="_blank" rel="noopener">Ajak lagi via WA</a>' : '<span class="gk-ket">Nomor WA belum ada</span>') +
        '<button type="button" class="gk-tbl" data-aksi="hubungi">' + (k.dihubungi_at ? 'Tandai lagi' : 'Tandai sudah dihubungi') + '</button>' +
        '<button type="button" class="gk-tbl" data-aksi="detail">Detail</button>' +
      '</div>';
    c.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-aksi]');
      if (!b || b.disabled) return;
      var a = b.getAttribute('data-aksi');
      if (a === 'detail') { bukaDetail(m, 'ringkas'); return; }
      if (a === 'ajak') {
        /* Buka WA lalu catat bahwa murid sudah dihubungi */
        if (LIHAT && !(window.MTO_TRIAL && window.MTO_TRIAL.aktif())) return;   /* mode lihat tidak mencatat atas nama pengajar */
        rpc('guru_tandai_dihubungi', { p_kelas_id: k.kelas_id }).then(function () { muat(); }).catch(function () { /* tetap buka WA */ });
        return;
      }
      if (a === 'hubungi') {
        b.disabled = true;
        rpc('guru_tandai_dihubungi', { p_kelas_id: k.kelas_id }).then(function () { toast('Ditandai sudah dihubungi.'); muat(); })
          .catch(function (er) { b.disabled = false; toast(er.message, true); });
      }
    });
    return c;
  }

  /* ---------- Panel detail (Ringkasan · Sesi · Edit) ---------- */
  function bukaDetail(m, tabAwal) {
    var dlg = el('dialog', 'gk-panel');
    dlg.setAttribute('aria-label', 'Detail ' + (m.nama || 'murid'));
    dlg.innerHTML = '<div class="gk-panel-isi"><div class="gk-panel-kepala"><div class="gk-kepala"><span class="gk-ava">' + esc(inisial(m.nama)) + '</span>' +
      '<div class="gk-nama"><b>' + esc(namaRapi(m.nama)) + '</b><span>' + esc((m.kelas && m.kelas.status === 'selesai') ? 'Murid lama' : 'Murid aktif · ' + (DATA.periode || '')) + '</span></div></div>' +
      '<button type="button" class="gk-tutup" aria-label="Tutup">×</button></div>' +
      '<div class="gk-seg gk-seg-kecil" role="tablist">' +
        '<button type="button" role="tab" data-t="ringkas">Ringkasan</button>' +
        '<button type="button" role="tab" data-t="sesi">Sesi &amp; progres</button>' +
        '<button type="button" role="tab" data-t="edit">Edit catatan</button>' +
      '</div><div class="gk-panel-badan"><p class="mr-kosong">Memuat…</p></div></div>';
    document.body.appendChild(dlg);
    function tutup() { dlg.close(); dlg.remove(); }
    dlg.querySelector('.gk-tutup').addEventListener('click', tutup);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) tutup(); });
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.remove(); });
    dlg.showModal();
    var badan = dlg.querySelector('.gk-panel-badan'), D = null, tab = tabAwal;
    function pilihTab(t) {
      tab = t;
      dlg.querySelectorAll('[data-t]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-t') === t)); });
      if (!D) return;
      badan.innerHTML = '';
      if (t === 'ringkas') tabRingkas(badan, D, m, tutup);
      else if (t === 'sesi') tabSesi(badan, D, muatUlang);
      else tabEdit(badan, D, function () { muatUlang(); muat(); });
    }
    dlg.querySelectorAll('[data-t]').forEach(function (b) { b.addEventListener('click', function () { pilihTab(b.getAttribute('data-t')); }); });
    function muatUlang() {
      return rpc('guru_kelas_detail', arg({ p_peserta: m.email })).then(function (d) { D = d; pilihTab(tab); })
        .catch(function (er) { badan.innerHTML = '<p class="mr-kosong">' + esc(er.message || 'Detail belum bisa dimuat.') + '</p>'; });
    }
    pilihTab(tab);
    muatUlang();
  }

  /* ---------- Sertifikat juz: guru memilih juz dan predikat ujian, sertifikat langsung jadi (js/sertifikat.js) ---------- */
  function adaHafalan(k) { return !k.program || /ziyad|muroja|tahfi/i.test(k.program); } /* murid tahsin saja: tombolnya tetap ada di Detail */
  function bukaSertifikat(m, k) {
    var S = window.MTO_SERTIFIKAT;
    if (!S) { toast('Sertifikat belum bisa dibuka. Muat ulang halaman.', true); return; }
    S.siapkan().catch(function () { /* dicoba lagi saat menggambar */ });
    rpc('guru_sertifikat_murid', arg({ p_kelas_id: k.kelas_id })).then(function (d) { formSertifikat(m, k, d || {}, S); }).catch(function (er) { toast(er.message, true); });
  }
  function formSertifikat(m, k, d, S) {
    var punya = d.daftar || [], opsi = '', pad = null;
    for (var n = 30; n >= 1; n--) if (!punya.some(function (s) { return s.juz === n; })) opsi += '<option value="' + n + '">Juz ' + n + '</option>';
    var wa = function (teks) { return waLink(m.wa, teks); };
    var dlg = lembar('Sertifikat juz', namaRapi(m.nama) + ' · ' + (k.periode || ''),
      (punya.length ? '<p class="gk-judul-kecil">Sudah terbit</p><div class="gk-catat">' + punya.map(function (s) {
        return '<div><span>Juz ' + s.juz + ' · ' + esc(s.predikat) + '</span>' + (s.milik ? '<button type="button" class="gk-tbl" data-buka="' + s.id + '">Unduh</button>' : '<b>' + esc(s.guru) + '</b>') + '</div>'; }).join('') + '</div>' : '') +
      '<label>Juz yang lulus ujian<select name="juz"><option value="">Pilih juz</option>' + opsi + '</select></label>' +
      '<p class="gk-judul-kecil">Predikat ujian</p><div class="gk-pilih">' + ['Mumtaz', 'Jayyid Jiddan', 'Jayyid'].map(function (p) { return '<label><input type="radio" name="predikat" value="' + p + '"><span>' + p + '</span></label>'; }).join('') + '</div>' +
      '<p class="gk-ket">Maqbul atau Dho\'if belum bisa dicetak: murid mengulang ujian dulu.</p>' +
      '<label>Nama lengkap di sertifikat<input name="nama" maxlength="60" autocomplete="off" value="' + esc(namaRapi(m.nama)) + '"></label>' +
      (d.ttd ? '<button type="button" class="gk-tbl" data-ganti-ttd>Ganti tanda tangan saya</button>' : '') +
      '<div class="gk-ttd"' + (d.ttd ? ' hidden' : '') + '><p class="gk-judul-kecil">Tanda tangan Anda (cukup sekali)</p><canvas width="900" height="360" aria-label="Kotak tanda tangan. Gambar dengan jari."></canvas><button type="button" class="gk-tbl" data-hapus-ttd>Hapus, ulangi</button></div>',
      'Buat sertifikat', function (f) {
        if (!bolehKirim()) throw new Error('Mode lihat: hanya pengajarnya sendiri yang bisa membuat sertifikat.');
        var juz = Number(f.juz.value), pr = f.querySelector('[name="predikat"]:checked'), nama = f.nama.value.replace(/\s+/g, ' ').trim(), ttd = '';
        if (!juz) throw new Error('Pilih juznya dulu.');
        if (!pr) throw new Error('Pilih predikat ujiannya dulu.');
        if (nama.length < 3) throw new Error('Isi nama lengkap murid.');
        if (!f.querySelector('.gk-ttd').hidden) { ttd = pad.hasil(); if (!ttd) throw new Error('Tanda tangani dulu di kotak yang tersedia.'); }
        if (!window.confirm('Buat sertifikat Juz ' + juz + ' untuk ' + nama + ' dengan predikat ' + pr.value + '? Pastikan sudah benar.')) throw new Error('Belum dibuat. Periksa lagi isinya.');
        return rpc('guru_sertifikat_buat', { p_kelas_id: k.kelas_id, p_juz: juz, p_predikat: pr.value, p_nama: nama, p_ttd: ttd || null }).then(function (s) {
          /* Latihan dan trial: tidak ada yang tersimpan, jadi yang digambar adalah contoh. */
          if (!s || !s.nomor) s = { contoh: true, nomor: 'MTO/TFZ/' + ('0' + juz).slice(-2) + '/CONTOH', nama: nama, juz: juz, predikat: pr.value, guru: d.guru || (DATA.guru || {}).nama || '', tanggal: hariIni(), ttd_guru: ttd };
          S.lihat(s, { wa: m.wa ? wa : null });
        });
      });
    pad = S.kotakTtd(dlg.querySelector('.gk-ttd canvas'));
    dlg.querySelector('[data-hapus-ttd]').addEventListener('click', pad.hapus);
    var ganti = dlg.querySelector('[data-ganti-ttd]');
    if (ganti) ganti.addEventListener('click', function () { var t = dlg.querySelector('.gk-ttd'); t.hidden = !t.hidden; ganti.textContent = t.hidden ? 'Ganti tanda tangan saya' : 'Pakai tanda tangan lama'; });
    dlg.querySelectorAll('[data-buka]').forEach(function (b) { b.addEventListener('click', function () {
      b.disabled = true;
      S.ambil(sb, Number(b.getAttribute('data-buka'))).then(function (s) { S.lihat(s, { judul: 'Sertifikat Juz ' + s.juz, wa: m.wa ? wa : null }); }).catch(function (er) { toast(er.message, true); }).then(function () { b.disabled = false; });
    }); });
  }

  function kelasSekarang(D) {
    var r = D.riwayat || [];
    for (var i = 0; i < r.length; i++) if (r[i].status === 'aktif') return r[i];
    return r[0] || {};
  }

  function tabRingkas(badan, D, m, tutup) {
    var k = kelasSekarang(D), pct = persenHadir(k);
    var dl = el('dl', 'gk-info');
    [
      ['WhatsApp', D.wa ? '+' + D.wa : '—'],
      ['Domisili', D.domisili || '—'],
      ['Program', [k.program, kelasLabel(k.kelas)].filter(Boolean).join(' · ') || '—'],
      ['Periode', (k.periode || '—') + (k.periode_label && k.periode_label !== k.periode ? ' (' + k.periode_label + ')' : '')],
      ['Jadwal', jadwalTeks(D)],
      ['Level awal', k.level_awal || '—'],
      ['Target', k.target || '—'],
      ['Predikat', k.predikat || '—'],
      ['Kehadiran', k.sesi ? k.h + ' hadir, ' + k.i + ' izin, ' + k.s + ' sakit, ' + k.a + ' alpa' + (pct !== null ? ' (' + pct + '%)' : '') : 'Belum ada sesi'],
      ['Rata-rata nilai', k.rata_nilai != null ? String(k.rata_nilai) : '—'],
      ['Catatan guru', k.catatan || '—']
    ].forEach(function (p) { dl.appendChild(el('dt', '', esc(p[0]))); dl.appendChild(el('dd', '', esc(p[1]))); });
    badan.appendChild(dl);
    if ((D.riwayat || []).length > 1) {
      var rw = el('div', 'gk-riwayat-ringkas', '<b>Riwayat periode</b>');
      D.riwayat.forEach(function (r) {
        var p = persenHadir(r);
        rw.appendChild(el('p', '', esc(r.periode + ' · ' + [r.program, kelasLabel(r.kelas)].filter(Boolean).join(' ') + ' · ' + (r.status === 'aktif' ? 'berjalan' : 'selesai') +
          (r.sesi ? ' · hadir ' + p + '% · nilai ' + (r.rata_nilai != null ? r.rata_nilai : '—') : ''))));
      });
      badan.appendChild(rw);
    }
    var aksi = el('div', 'gk-aksi');
    if (D.wa) aksi.appendChild(el('a', 'gk-tbl gk-wa', 'Chat WhatsApp')).href = waLink(D.wa);
    aksi.querySelectorAll('a').forEach(function (a) { a.target = '_blank'; a.rel = 'noopener'; });
    if (k.kelas_id) {
      var bs = el('button', 'gk-tbl', 'Sertifikat juz'); bs.type = 'button';
      bs.addEventListener('click', function () { bukaSertifikat({ nama: D.nama, wa: D.wa }, k); });
      aksi.appendChild(bs);
    }
    badan.appendChild(aksi);
    if (k.status === 'aktif') {
      /* Link Google Meet + keluarkan murid (fitur lama tetap ada) */
      var meet = el('div', 'gk-meet', '<label>Link Google Meet<input type="url" placeholder="https://meet.google.com/..." value="' + esc(D.link_meet || '') + '"></label>' +
        '<button type="button" class="gk-tbl">Simpan link</button>');
      meet.querySelector('button').addEventListener('click', function () {
        if (LIHAT && !(window.MTO_TRIAL && window.MTO_TRIAL.aktif())) { toast('Mode lihat: link Meet hanya bisa diubah oleh pengajarnya sendiri.'); return; }
        var link = (meet.querySelector('input').value || '').trim();
        if (link && !LINK_MEET_RE.test(link)) { toast('Link harus tautan Google Meet, contoh https://meet.google.com/abc-defg-hij', true); return; }
        rpc('atur_link_meet', { p_peserta_email: D.email, p_link: link || null }).then(function () { toast(link ? 'Link Meet tersimpan.' : 'Link Meet dihapus.'); })
          .catch(function (er) { toast(er.message, true); });
      });
      badan.appendChild(meet);
      var kel = el('div', 'gk-aksi gk-bahaya');
      if (D.keluar_status === 'menunggu') kel.appendChild(el('span', 'mr-tunggu', 'Permintaan keluarkan murid menunggu persetujuan admin'));
      else {
        var bk = el('button', 'gk-tbl gk-merah', 'Keluarkan dari murid');
        bk.type = 'button';
        bk.addEventListener('click', function () {
          if (LIHAT && !(window.MTO_TRIAL && window.MTO_TRIAL.aktif())) { toast('Mode lihat: hanya pengajarnya sendiri yang bisa mengajukan ini.'); return; }
          if (!window.confirm('Ajukan agar ' + namaRapi(D.nama) + ' dikeluarkan dari daftar murid Anda? Admin harus menyetujui terlebih dahulu.')) return;
          bk.disabled = true;
          rpc('minta_keluar_murid', { p_peserta: D.email }).then(function () { toast('Permintaan dikirim ke admin.'); tutup(); muat(); })
            .catch(function (er) { bk.disabled = false; toast(er.message, true); });
        });
        kel.appendChild(bk);
      }
      badan.appendChild(kel);
    }
  }

  /* 114 surat: nama dan jumlah ayat (untuk pilihan surat dan batas ayat) */
  var SURAT = [['Al-Fatihah',7],['Al-Baqarah',286],['Ali Imran',200],['An-Nisa',176],['Al-Maidah',120],['Al-Anam',165],['Al-Araf',206],['Al-Anfal',75],['At-Taubah',129],['Yunus',109],['Hud',123],['Yusuf',111],['Ar-Rad',43],['Ibrahim',52],['Al-Hijr',99],['An-Nahl',128],['Al-Isra',111],['Al-Kahfi',110],['Maryam',98],['Thaha',135],['Al-Anbiya',112],['Al-Hajj',78],['Al-Muminun',118],['An-Nur',64],['Al-Furqan',77],['Asy-Syuara',227],['An-Naml',93],['Al-Qashash',88],['Al-Ankabut',69],['Ar-Rum',60],['Luqman',34],['As-Sajdah',30],['Al-Ahzab',73],['Saba',54],['Fathir',45],['Yasin',83],['Ash-Shaffat',182],['Shad',88],['Az-Zumar',75],['Ghafir',85],['Fushshilat',54],['Asy-Syura',53],['Az-Zukhruf',89],['Ad-Dukhan',59],['Al-Jatsiyah',37],['Al-Ahqaf',35],['Muhammad',38],['Al-Fath',29],['Al-Hujurat',18],['Qaf',45],['Adz-Dzariyat',60],['Ath-Thur',49],['An-Najm',62],['Al-Qamar',55],['Ar-Rahman',78],['Al-Waqiah',96],['Al-Hadid',29],['Al-Mujadilah',22],['Al-Hasyr',24],['Al-Mumtahanah',13],['Ash-Shaff',14],['Al-Jumuah',11],['Al-Munafiqun',11],['At-Taghabun',18],['Ath-Thalaq',12],['At-Tahrim',12],['Al-Mulk',30],['Al-Qalam',52],['Al-Haqqah',52],['Al-Maarij',44],['Nuh',28],['Al-Jinn',28],['Al-Muzzammil',20],['Al-Muddatstsir',56],['Al-Qiyamah',40],['Al-Insan',31],['Al-Mursalat',50],['An-Naba',40],['An-Naziat',46],['Abasa',42],['At-Takwir',29],['Al-Infithar',19],['Al-Muthaffifin',36],['Al-Insyiqaq',25],['Al-Buruj',22],['Ath-Thariq',17],['Al-Ala',19],['Al-Ghasyiyah',26],['Al-Fajr',30],['Al-Balad',20],['Asy-Syams',15],['Al-Lail',21],['Adh-Dhuha',11],['Asy-Syarh',8],['At-Tin',8],['Al-Alaq',19],['Al-Qadr',5],['Al-Bayyinah',8],['Az-Zalzalah',8],['Al-Adiyat',11],['Al-Qariah',11],['At-Takatsur',8],['Al-Ashr',3],['Al-Humazah',9],['Al-Fil',5],['Quraisy',4],['Al-Maun',7],['Al-Kautsar',3],['Al-Kafirun',6],['An-Nashr',3],['Al-Lahab',5],['Al-Ikhlas',4],['Al-Falaq',5],['An-Nas',6]];
  var ASPEK = [['n_kelancaran', 'Kelancaran'], ['n_makhraj', 'Makhraj'], ['n_tajwid', 'Tajwid'], ['n_adab', 'Adab & fokus']];
  function jenisAwal(program) {
    var p = String(program || '').toLowerCase();
    if (p.indexOf('+') !== -1 || p.indexOf('&') !== -1) return '';
    if (p.indexOf('pra') !== -1) return 'Pra Tahsin';
    if (p.indexOf('tahsin') !== -1) return 'Tahsin';
    if (p.indexOf('ziyadah') !== -1) return 'Ziyadah';
    if (p.indexOf('muroja') !== -1) return "Muroja'ah";
    return '';
  }
  function formSesi(k, awal, selesai) {
    awal = awal || {};
    var f = el('form', 'gk-form-sesi');
    var jenisPilih = awal.jenis_setoran || (awal.id ? '' : jenisAwal(k.program));
    f.innerHTML =
      '<b>' + (awal.id ? 'Ubah jurnal ' + esc(tgl(awal.tanggal, true)) : 'Isi jurnal sesi') + '</b>' +
      '<label>Tanggal<input type="date" name="tanggal" required value="' + esc(awal.tanggal || hariIni()) + '" max="' + hariIni() + '"' + (awal.id ? ' readonly' : '') + '></label>' +
      '<div class="gk-kh" role="radiogroup" aria-label="Kehadiran">' + ['H', 'I', 'S', 'A', 'G'].map(function (x) {
        return '<label><input type="radio" name="kehadiran" value="' + x + '"' + ((awal.kehadiran || 'H') === x ? ' checked' : '') + '><span>' + KH[x] + '</span></label>';
      }).join('') + '</div>' +
      '<div class="gk-isi-hadir">' +
        '<label class="gk-cek"><input type="checkbox" name="pengganti" value="1"' + (awal.pengganti ? ' checked' : '') + '> Sesi pengganti (menggantikan pertemuan guru izin)</label>' +
        '<small class="gk-ket">Disimpan terpisah dari sesi biasa. Di tanggal yang sama, isi dua kali: sekali tanpa centang, sekali dengan centang. Pengganti hanya diisi kalau murid hadir.</small>' +
        '<div class="gk-sub">Setoran</div>' +
        '<div class="gk-chip" role="radiogroup" aria-label="Jenis setoran">' + PROGRAM.map(function (x) {
          return '<label><input type="radio" name="jenis_setoran" value="' + esc(x) + '"' + (jenisPilih === x ? ' checked' : '') + '><span>' + esc(x) + '</span></label>';
        }).join('') + '</div>' +
        '<label>Surat<select name="surat"><option value="">Pilih surat (bila ada)</option>' + SURAT.map(function (x, i) {
          return '<option value="' + esc(x[0]) + '"' + (awal.surat === x[0] ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(x[0]) + '</option>';
        }).join('') + '</select></label>' +
        '<div class="gk-dua"><label>Ayat dari<input type="number" name="ayat_dari" min="1" max="286" inputmode="numeric" value="' + esc(awal.ayat_dari || '') + '"></label>' +
        '<label>Ayat sampai<input type="number" name="ayat_sampai" min="1" max="286" inputmode="numeric" value="' + esc(awal.ayat_sampai || '') + '"></label></div>' +
        '<div class="gk-dua"><label>Jumlah salah<input type="number" name="jumlah_salah" min="0" max="500" inputmode="numeric" value="' + esc(awal.jumlah_salah == null ? '' : awal.jumlah_salah) + '"></label>' +
        '<label>Capaian / materi lain<input type="text" name="capaian" maxlength="200" placeholder="' + esc(contohCapaian(k.program)) + '" value="' + esc(awal.capaian || '') + '"></label></div>' +
        '<div class="gk-sub">Penilaian (1–5)</div>' +
        ASPEK.map(function (a) {
          return '<div class="gk-aspek"><span>' + a[1] + '</span><div class="gk-skala" role="radiogroup" aria-label="' + a[1] + '">' + [1, 2, 3, 4, 5].map(function (n) {
            return '<label><input type="radio" name="' + a[0] + '" value="' + n + '"' + (Number(awal[a[0]]) === n ? ' checked' : '') + '><span>' + n + '</span></label>';
          }).join('') + '</div></div>';
        }).join('') +
        '<label>Nilai akhir (1–100) <small class="gk-oto"></small><input type="number" name="nilai" min="1" max="100" inputmode="numeric" value="' + esc(awal.nilai || '') + '"></label>' +
        '<div class="gk-dua"><label>Jam mulai<input type="time" name="jam_mulai" value="' + esc(awal.jam_mulai || '') + '"></label>' +
        '<label>Durasi (menit)<input type="number" name="durasi_menit" min="1" max="180" inputmode="numeric" value="' + esc(awal.durasi_menit || '') + '"></label></div>' +
        '<label>Target / PR pertemuan berikutnya<textarea name="target_pr" rows="2" maxlength="500">' + esc(awal.target_pr || '') + '</textarea></label>' +
        '<details class="gk-trial"' + (awal.hasil_trial ? ' open' : '') + '><summary>Hasil trial (kelas Gold / Platinum)</summary><div class="gk-chip">' +
          [['lanjut', 'Cocok, lanjut'], ['ragu', 'Masih ragu'], ['tidak_cocok', 'Tidak cocok']].map(function (x) {
            return '<label><input type="radio" name="hasil_trial" value="' + x[0] + '"' + (awal.hasil_trial === x[0] ? ' checked' : '') + '><span>' + x[1] + '</span></label>';
          }).join('') + '</div></details>' +
      '</div>' +
      '<label><span class="gk-lab-cat">Catatan perbaikan</span><textarea name="catatan_perbaikan" rows="2" maxlength="500" placeholder="Hal yang perlu diperbaiki murid">' + esc(awal.catatan_perbaikan || '') + '</textarea></label>' +
      '<div class="gk-aksi"><button type="submit" class="mr-btn">Simpan jurnal</button>' + (awal.id ? '<button type="button" class="gk-tbl" data-batal>Batal</button>' : '') + '</div>';
    function nilaiOto() {
      var v = ASPEK.map(function (a) { var c = f.querySelector('[name="' + a[0] + '"]:checked'); return c ? Number(c.value) : null; });
      var lengkap = v.every(function (x) { return x != null; });
      var o = lengkap ? Math.round(v.reduce(function (a, b) { return a + b; }, 0) / 4 * 20) : null;
      var n = f.querySelector('[name="nilai"]');
      f.querySelector('.gk-oto').textContent = o != null ? '(otomatis ' + o + ' bila dikosongkan)' : '';
      n.placeholder = o != null ? String(o) : '';
    }
    function segarkan() {
      var h = f.querySelector('[name="kehadiran"]:checked').value === 'H';
      f.querySelector('.gk-isi-hadir').hidden = !h;
      f.querySelector('.gk-lab-cat').textContent = h ? 'Catatan perbaikan' : (f.querySelector('[name="kehadiran"]:checked').value === 'G' ? 'Keterangan (alasan guru izin; wajib diganti dengan sesi pengganti)' : 'Keterangan (alasan tidak hadir)');
      nilaiOto();
    }
    f.addEventListener('change', function (e) {
      if (e.target.name === 'surat') {
        var x = SURAT.filter(function (y) { return y[0] === e.target.value; })[0];
        ['ayat_dari', 'ayat_sampai'].forEach(function (n) { var i = f.querySelector('[name="' + n + '"]'); i.max = x ? x[1] : 286; });
      }
      segarkan();
    });
    segarkan();
    var batal = f.querySelector('[data-batal]');
    if (batal) batal.addEventListener('click', function () { selesai(false); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!f.reportValidity()) return;
      var fd = new FormData(f), b = f.querySelector('[type="submit"]'), h = fd.get('kehadiran') === 'H';
      var data = { catatan_perbaikan: fd.get('catatan_perbaikan') || '' };
      if (awal.id) data.id = String(awal.id); /* Ubah: catatan ini yang diubah, bukan membuat catatan baru */
      if (h) {
        ['jenis_setoran', 'surat', 'ayat_dari', 'ayat_sampai', 'jumlah_salah', 'capaian', 'nilai', 'jam_mulai', 'durasi_menit', 'target_pr', 'hasil_trial', 'pengganti']
          .concat(ASPEK.map(function (a) { return a[0]; })).forEach(function (n) { var v = fd.get(n); if (v != null && v !== '') data[n] = String(v); });
        if (data.surat && !data.ayat_dari && data.ayat_sampai) data.ayat_dari = '1';
      }
      b.disabled = true;
      rpc('guru_sesi_lengkap', { p_kelas_id: k.kelas_id, p_tanggal: fd.get('tanggal'), p_kehadiran: fd.get('kehadiran'), p_data: data })
        .then(function () { toast('Jurnal sesi tersimpan.'); selesai(true); })
        .catch(function (er) { b.disabled = false; toast(er.message, true); });
    });
    return f;
  }
  function contohCapaian(p) {
    p = String(p || '').toLowerCase();
    if (p.indexOf('pra') !== -1) return "Contoh: Iqro' 3 hal 12";
    if (p.indexOf('tahsin') !== -1) return 'Contoh: Tahsin Al-Muthaffifin 1-6';
    if (p.indexOf('muroja') !== -1) return 'Contoh: Murojaah juz 30 hal 2-3';
    return 'Contoh: Setoran Al-Baqarah 1-8';
  }

  function detailSesi(s) {
    var bag = [];
    if (s.jenis_setoran) bag.push(esc(s.jenis_setoran));
    if (s.surat) bag.push(esc(s.surat) + (s.ayat_dari ? ' ' + esc(s.ayat_dari) + (s.ayat_sampai && s.ayat_sampai !== s.ayat_dari ? '–' + esc(s.ayat_sampai) : '') : ''));
    if (s.jumlah_salah != null) bag.push('salah ' + esc(s.jumlah_salah));
    var asp = ASPEK.filter(function (a) { return s[a[0]] != null; }).map(function (a) { return a[1].charAt(0) + esc(s[a[0]]); });
    if (asp.length) bag.push(asp.join(' · '));
    if (s.durasi_menit) bag.push(esc(s.durasi_menit) + ' mnt');
    if (s.jam_mulai) bag.push('pukul ' + esc(String(s.jam_mulai).replace(':', '.')));
    var h = '';
    if (bag.length) h += '<span class="gk-sesi-det">' + bag.join(' · ') + '</span>';
    if (s.catatan_perbaikan) h += '<span class="gk-sesi-cat"><b>Perbaikan:</b> ' + esc(s.catatan_perbaikan) + '</span>';
    if (s.target_pr) h += '<span class="gk-sesi-cat"><b>PR:</b> ' + esc(s.target_pr) + '</span>';
    if (s.hasil_trial) h += '<span class="gk-sesi-cat"><b>Trial:</b> ' + esc({ lanjut: 'cocok, lanjut', ragu: 'masih ragu', tidak_cocok: 'tidak cocok' }[s.hasil_trial] || s.hasil_trial) + '</span>';
    return h;
  }

  function tabSesi(badan, D, muatUlang) {
    var riw = D.riwayat || [];
    var akt = kelasSekarang(D);
    if (akt.kelas_id) badan.appendChild(formSesi(akt, null, function (ok) { if (ok) { muatUlang(); muat(); } }));
    if (riw.length) badan.appendChild(kotakImpor(riw, muatUlang));
    if (!riw.length) { badan.appendChild(el('p', 'mr-kosong', 'Belum ada catatan.')); return; }
    riw.forEach(function (r) {
      var p = persenHadir(r);
      var g = el('section', 'gk-periode');
      g.innerHTML = '<div class="gk-periode-kepala"><b>' + esc(r.periode) + '</b><span>' + esc([r.program, kelasLabel(r.kelas)].filter(Boolean).join(' · ')) +
        (r.sesi ? ' · Hadir ' + r.h + '/' + (r.sesi - (r.g || 0)) + ' (' + p + '%) · Nilai ' + (r.rata_nilai != null ? r.rata_nilai : '—') : '') + '</span>' + (r.r_tajwid != null ? '<small class="gk-rata">Rata-rata: K ' + r.r_kelancaran + ' · M ' + r.r_makhraj + ' · T ' + r.r_tajwid + ' · A ' + r.r_adab + '</small>' : '') + '</div>';
      var ul = el('ul', 'gk-sesi');
      (r.catatan_sesi || []).forEach(function (s) {
        var li = el('li', 'gk-sesi-baris');
        li.innerHTML = '<span class="gk-tgl">' + esc(tgl(s.tanggal)) + '</span>' +
          '<span class="gk-kh-tanda kh-' + esc(s.kehadiran) + '" title="' + esc(KH[s.kehadiran]) + '">' + esc(s.kehadiran) + '</span>' +
          '<span class="gk-cap">' + esc(s.capaian || (s.kehadiran === 'H' ? '—' : KH[s.kehadiran])) + '</span>' +
          '<span class="gk-nilai">' + (s.nilai != null ? esc(s.nilai) : '') + '</span>' +
          (s.pengganti ? '<span class="gk-pgt">Pengganti</span>' : '') + detailSesi(s) +
          '<span class="gk-sesi-aksi"><button type="button" data-ubah aria-label="Ubah">Ubah</button><button type="button" data-hapus aria-label="Hapus">Hapus</button></span>';
        {
          li.querySelector('[data-ubah]').addEventListener('click', function () {
            var f = formSesi(r, s, function (ok) { if (ok) { muatUlang(); muat(); } else f.replaceWith(li); });
            li.replaceWith(f);
          });
          li.querySelector('[data-hapus]').addEventListener('click', function () {
            if (!window.confirm('Hapus catatan ' + tgl(s.tanggal, true) + '?')) return;
            rpc('guru_sesi_hapus', { p_id: s.id }).then(function () { toast('Catatan dihapus.'); muatUlang(); muat(); }).catch(function (er) { toast(er.message, true); });
          });
        }
        ul.appendChild(li);
      });
      if (!(r.catatan_sesi || []).length) ul.appendChild(el('li', 'mr-kosong', 'Belum ada catatan sesi di periode ini.'));
      g.appendChild(ul);
      badan.appendChild(g);
    });
  }

  function tabEdit(badan, D, selesai) {
    var k = kelasSekarang(D);
    var f = el('form', 'gk-form-edit');
    function pilihan(nama, nilai, opsi, label) {
      return '<label>' + label + '<select name="' + nama + '"><option value="">Pilih</option>' + opsi.map(function (o) {
        var v = o[0] !== undefined && Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
        return '<option value="' + esc(v) + '"' + (String(nilai || '').toLowerCase() === String(v).toLowerCase() ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('') + '</select></label>';
    }
    f.innerHTML =
      '<p class="gk-ket">Mengubah data murid untuk periode ' + esc(k.periode || '') + '.</p>' +
      pilihan('program', k.program, PROGRAM, 'Program') +
      pilihan('kelas', k.kelas, KELAS.map(function (x) { return [x, kelasLabel(x)]; }), 'Kelas') +
      '<label>Nomor WhatsApp<input type="tel" name="wa" inputmode="tel" value="' + esc(D.wa || '') + '"></label>' +
      '<label>Level awal / capaian saat mulai<input type="text" name="level_awal" maxlength="200" value="' + esc(k.level_awal || '') + '" placeholder="Contoh: Selesai Juz 30"></label>' +
      '<label>Target periode ini<input type="text" name="target" maxlength="200" value="' + esc(k.target || '') + '" placeholder="Contoh: Selesai Juz 29 hal 1-10"></label>' +
      pilihan('predikat', k.predikat, ['Mumtaz', 'Jayyid Jiddan', 'Jayyid', 'Maqbul'], 'Predikat') +
      '<label>Catatan guru<textarea name="catatan" rows="3" maxlength="1000">' + esc(k.catatan || '') + '</textarea></label>' +
      pilihan('status', k.status, [['aktif', 'Aktif (sedang belajar)'], ['selesai', 'Selesai (jadi murid lama)']], 'Status periode') +
      '<div class="gk-aksi"><button type="submit" class="mr-btn">Simpan perubahan</button></div>';
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(f), data = {};
      ['program', 'kelas', 'wa', 'level_awal', 'target', 'predikat', 'catatan', 'status'].forEach(function (n) { data[n] = fd.get(n) || ''; });
      if (data.status === 'selesai' && k.status === 'aktif' &&
          !window.confirm('Selesaikan periode ' + (k.periode || '') + ' untuk ' + namaRapi(D.nama) + '? Murid pindah ke daftar Murid lama.')) return;
      var b = f.querySelector('[type="submit"]'); b.disabled = true;
      rpc('guru_kelas_ubah', { p_kelas_id: k.kelas_id, p_data: data }).then(function () { toast('Data murid tersimpan.'); selesai(); })
        .catch(function (er) { b.disabled = false; toast(er.message, true); });
    });
    badan.appendChild(f);
  }

  /* ---------- Jadwal mingguan: sesi murid, jam kosong, kapasitas (data sama dengan After Sales) ---------- */
  var JD = null, HARI_PILIH = 0;
  var HARI_NAMA = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  function mnt(j) { var p = String(j).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function jamStr(m) { return ('0' + Math.floor(m / 60)).slice(-2) + '.' + ('0' + (m % 60)).slice(-2); }
  function kurangi(rentang, sesi) {
    var hasil = [rentang];
    sesi.forEach(function (x) {
      var baru = [];
      hasil.forEach(function (r) {
        if (x.selesai <= r[0] || x.mulai >= r[1]) { baru.push(r); return; }
        if (x.mulai > r[0]) baru.push([r[0], x.mulai]);
        if (x.selesai < r[1]) baru.push([x.selesai, r[1]]);
      });
      hasil = baru;
    });
    return hasil;
  }
  /* Database menulis akhir rentang tengah malam sebagai 00:00; di layar dan saat simpan harus 24:00. */
  function kosongHari(d, hari) {
    return d.kosong.filter(function (x) { return Number(x.hari) === hari; }).map(function (x) {
      return { mulai: x.mulai, selesai: x.selesai === '00:00' ? '24:00' : x.selesai };
    });
  }
  function hariIniNomor() { return (new Date().getDay() + 6) % 7 + 1; }
  function muatJadwal(tempat) {
    tempat.innerHTML = '<p class="mr-kosong">Memuat jadwal…</p>';
    rpc('guru_jadwal_mingguan', arg()).then(function (d) { JD = d; if (!HARI_PILIH) HARI_PILIH = hariIniNomor(); gambarJadwal(tempat); })
      .catch(function (er) { tempat.innerHTML = '<p class="mr-kosong">' + esc(er.message || 'Jadwal belum bisa dimuat.') + '</p>'; });
  }
  function gambarJadwal(tempat) {
    var d = JD || { sesi: [], kosong: [], menunggu: [], log: [] };
    var kap = Number(d.kapasitas_menit) || 420, isi = Number(d.terisi_menit) || 0, pct = Math.min(100, Math.round(isi / kap * 100));
    var status = pct >= 90 ? ['Penuh', 'penuh'] : (pct >= 70 ? ['Hampir penuh', 'hampir'] : ['Masih bisa tambah murid', 'bisa']);
    var murid = {}; d.sesi.forEach(function (x) { murid[x.peserta_email] = 1; });
    tempat.innerHTML = '';
    var ring = el('section', 'gk-kap');
    ring.innerHTML = '<div class="gk-kap-atas"><b>Kapasitas mengajar</b><span class="gk-kap-tag ' + status[1] + '">' + status[0] + '</span></div>' +
      '<div class="mr-bar"><span style="width:' + pct + '%"></span></div>' +
      '<p class="gk-ket">' + Object.keys(murid).length + ' murid terjadwal. Terisi ' + isi + ' dari ' + kap + ' menit per hari kerja.</p>';
    tempat.appendChild(ring);

    if ((d.menunggu || []).length) {
      var mt = el('section', 'gk-menunggu', '<b>Belum diisi jam (' + d.menunggu.length + ')</b><p class="gk-ket">Tanyakan hari dan jam belajar ke murid, lalu isi di sini. Tidak perlu menunggu After Sales.</p>');
      d.menunggu.forEach(function (m) {
        var br = el('div', 'gk-isi-baris', '<div><span>' + esc(namaRapi(m.nama)) + '</span><small>' + esc([kelasLabel(m.kelas), petunjukWaktu(m)].filter(Boolean).join(' · ')) + '</small></div>');
        var bi = el('button', 'gk-tbl gk-tulis', 'Isi jam'); bi.type = 'button';
        bi.setAttribute('aria-label', 'Isi jam ' + namaRapi(m.nama));
        bi.addEventListener('click', function () { bukaAturWaktu(m.email, function () { muat(); }); });
        br.appendChild(bi); mt.appendChild(br);
      });
      tempat.appendChild(mt);
    }

    var tab = el('div', 'gk-hari-tab'); tab.setAttribute('role', 'tablist');
    for (var h = 1; h <= 7; h++) {
      (function (hh) {
        var n = d.sesi.filter(function (x) { return Number(x.hari) === hh; }).length;
        var ada = kosongHari(d, hh).length > 0;
        var b = el('button', ada ? 'ada' : '', esc(HARI_NAMA[hh].slice(0, 3)) + '<small>' + (n || '–') + '</small>');
        b.setAttribute('aria-label', HARI_NAMA[hh] + ', ' + n + ' sesi' + (ada ? ', ada jam kosong' : ''));
        b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(hh === HARI_PILIH));
        if (hh === hariIniNomor()) b.classList.add('ini');
        b.addEventListener('click', function () { HARI_PILIH = hh; gambarJadwal(tempat); });
        tab.appendChild(b);
      })(h);
    }
    tempat.appendChild(tab);

    var hr = HARI_PILIH;
    var sh = d.sesi.filter(function (x) { return Number(x.hari) === hr; }).map(function (x) {
      var a = mnt(x.jam), m = Number(x.menit) || 10;
      return { mulai: a, selesai: a + m, menit: m, nama: x.nama, kelas: x.kelas, email: x.peserta_email, jam: x.jam };
    });
    var kh = kosongHari(d, hr);
    var kolom = el('section', 'gk-hari');
    var kepala = el('div', 'gk-hari-kepala', '<b>' + esc(HARI_NAMA[hr]) + (hr === hariIniNomor() ? ' · hari ini' : '') + '</b><span>' + (sh.length ? sh.length + ' sesi' : 'belum ada sesi') + '</span>');
    var atur = el('button', 'gk-tbl gk-tulis', 'Atur jam kosong'); atur.type = 'button';
    atur.addEventListener('click', function () { editorKosong(hr, function () { muatJadwal(tempat); muatKonfirmasi(); }); });
    kepala.appendChild(atur);
    kolom.appendChild(kepala);
    var baris = sh.map(function (x) { return { jenis: 'sesi', mulai: x.mulai, selesai: x.selesai, o: x }; });
    kh.forEach(function (r) {
      kurangi([mnt(r.mulai), mnt(r.selesai)], sh).forEach(function (f) { if (f[1] - f[0] >= 10) baris.push({ jenis: 'kosong', mulai: f[0], selesai: f[1] }); });
    });
    baris.sort(function (a, b) { return a.mulai - b.mulai; });
    if (!baris.length) kolom.appendChild(el('p', 'mr-kosong', 'Belum ada sesi maupun jam kosong di hari ini. Tekan "Atur jam kosong" untuk menandai jam Anda tersedia.'));
    var akhirSebelum = -1;
    baris.forEach(function (b) {
      var bentrok = b.jenis === 'sesi' && b.mulai < akhirSebelum;
      if (b.jenis === 'sesi' && b.selesai > akhirSebelum) akhirSebelum = b.selesai;
      var r = el('div', 'gk-slot ' + (b.jenis === 'sesi' ? 'sesi k-' + (['silver', 'gold', 'platinum'].indexOf(b.o.kelas) >= 0 ? b.o.kelas : 'silver') : 'kosong') + (bentrok ? ' bentrok' : ''));
      r.appendChild(el('span', 'gk-slot-jam', esc(jamStr(b.mulai) + '–' + jamStr(b.selesai))));
      if (b.jenis === 'sesi') {
        r.appendChild(el('span', 'gk-slot-isi', '<b>' + esc(namaRapi(b.o.nama)) + '</b><small>' + esc(kelasLabel(b.o.kelas)) + ' · ' + b.o.menit + ' menit' + (bentrok ? ' · BENTROK' : '') + '</small>'));
        var kb = el('button', 'gk-tbl gk-tulis', 'Ubah jam'); kb.type = 'button';
        kb.addEventListener('click', function () { bukaAturWaktu(b.o.email, function () { muat(); }); });
        r.appendChild(kb);
      } else {
        r.appendChild(el('span', 'gk-slot-isi', '<b>Kosong</b><small>' + (b.selesai - b.mulai) + ' menit, bisa diisi murid</small>'));
      }
      kolom.appendChild(r);
    });
    kolom.appendChild(el('p', 'gk-ket', 'Garis hijau = jam kosong, bisa diisi murid baru oleh tim After Sales.'));
    tempat.appendChild(kolom);

    if ((d.log || []).length) {
      var lg = el('section', 'gk-log', '<b>Perubahan jadwal terakhir</b>');
      var gu = String((DATA.guru && DATA.guru.email) || '').toLowerCase();
      d.log.slice(0, 8).forEach(function (x) {
        lg.appendChild(el('p', 'gk-menunggu-baris', '<span>' + esc(x.detail) + '</span><small>' + esc(tgl(x.dibuat_at)) + ' · ' + (String(x.oleh).toLowerCase() === gu ? 'Guru' : 'Pembina') + '</small>'));
      });
      tempat.appendChild(lg);
    }
  }

  var CEPAT = [['Subuh', '05:00', '06:00'], ['Pagi', '08:00', '10:00'], ['Siang', '13:00', '15:00'], ['Sore', '16:00', '18:00'], ['Malam', '19:00', '21:00']];
  function hm(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  /* Pilihan jam per 30 menit (04.00–24.00); jam tersimpan yang tidak pas 30 menit tetap ikut tampil. */
  function opsiJam(nilai, dari, sampai) {
    var daftar = [];
    for (var m = dari; m <= sampai; m += 30) daftar.push(m);
    if (nilai && daftar.indexOf(mnt(nilai)) < 0) { daftar.push(mnt(nilai)); daftar.sort(function (a, b) { return a - b; }); }
    return daftar.map(function (m) { var v = hm(m); return '<option value="' + v + '"' + (v === nilai ? ' selected' : '') + '>' + jamStr(m) + '</option>'; }).join('');
  }
  /* Rentang yang bertumpuk atau menempel digabung, sama seperti cara database membacanya kembali. */
  function gabungRentang(arr) {
    var hasil = [];
    arr.map(function (r) { return [mnt(r.mulai), mnt(r.selesai)]; }).sort(function (a, b) { return a[0] - b[0]; }).forEach(function (r) {
      var t = hasil[hasil.length - 1];
      if (t && r[0] <= t[1]) t[1] = Math.max(t[1], r[1]); else hasil.push(r);
    });
    return hasil.map(function (r) { return { mulai: hm(r[0]), selesai: hm(r[1]) }; });
  }

  function editorKosong(hari, sesudah) {
    var dlg = el('dialog', 'gk-panel');
    dlg.setAttribute('aria-label', 'Atur jam kosong hari ' + HARI_NAMA[hari]);
    var sesi = JD.sesi.filter(function (x) { return Number(x.hari) === hari; });
    dlg.innerHTML = '<form class="gk-panel-isi gk-jam" novalidate><div class="gk-panel-kepala"><div class="gk-nama"><b>Jam kosong ' + esc(HARI_NAMA[hari]) + '</b><span>Jam Anda siap menerima murid (WIB)</span></div>' +
      '<button type="button" class="gk-tutup" aria-label="Tutup">×</button></div>' +
      (sesi.length ? '<p class="gk-terpakai">Sudah dipakai murid: ' + sesi.map(function (x) { return '<b>' + esc(jamStr(mnt(x.jam)) + '–' + jamStr(mnt(x.jam) + (Number(x.menit) || 10))) + '</b> ' + esc(namaRapi(x.nama)); }).join(', ') + '</p>' : '') +
      '<p class="gk-judul-kecil">Tambah cepat</p><div class="gk-cepat">' + CEPAT.map(function (c, i) { return '<button type="button" data-cepat="' + i + '"><b>+ ' + c[0] + '</b><small>' + c[1].replace(':', '.') + '–' + c[2].replace(':', '.') + '</small></button>'; }).join('') + '</div>' +
      '<p class="gk-judul-kecil">Jam kosong di hari ini</p><div class="gk-rentang"></div>' +
      '<button type="button" class="gk-tbl" data-tambah>+ Tambah jam lain</button>' +
      '<p class="gk-judul-kecil">Pakai jam ini juga untuk (opsional)</p><div class="gk-salin-hari">' +
      [1, 2, 3, 4, 5, 6, 7].filter(function (h) { return h !== hari; }).map(function (h) { return '<button type="button" aria-pressed="false" data-hari="' + h + '">' + HARI_NAMA[h].slice(0, 3) + '</button>'; }).join('') +
      '</div><p class="gk-ket gk-ganti" hidden>Jam kosong di hari yang dipilih akan diganti dengan daftar di atas.</p>' +
      '<div class="gk-kaki"><p class="gk-salah" role="alert" hidden></p><p class="gk-jam-ringkas" aria-live="polite"></p><button type="submit" class="mr-btn gk-utama">Simpan</button></div></form>';
    var f = dlg.querySelector('form'), daftar = f.querySelector('.gk-rentang'), salah = f.querySelector('.gk-salah'), ringkas = f.querySelector('.gk-jam-ringkas'), kirim = f.querySelector('[type="submit"]');

    function isiBaris() { return [].map.call(daftar.querySelectorAll('.gk-rentang-baris'), function (r) { var v = r.querySelectorAll('select'); return { mulai: v[0].value, selesai: v[1].value }; }); }
    function galat(t) { salah.textContent = t || ''; salah.hidden = !t; }
    function hitung() {
      var v = isiBaris(), baik = v.filter(function (r) { return mnt(r.selesai) > mnt(r.mulai); });
      galat(baik.length < v.length ? 'Jam selesai harus lebih besar dari jam mulai.' : '');
      var g = gabungRentang(baik);
      ringkas.textContent = !v.length ? 'Tanpa jam kosong: tidak menerima murid baru di hari ini.'
        : HARI_NAMA[hari] + ': ' + g.map(function (r) { return jamStr(mnt(r.mulai)) + '–' + jamStr(mnt(r.selesai)); }).join(', ');
    }
    function baris(a, b) {
      var r = el('div', 'gk-rentang-baris');
      r.innerHTML = '<label>Mulai<select>' + opsiJam(a, 240, 1410) + '</select></label><label>Selesai<select>' + opsiJam(b, 270, 1410) + '</select></label>' +
        '<button type="button" class="gk-x" aria-label="Hapus jam ini">×</button>';
      var v = r.querySelectorAll('select');
      v[0].addEventListener('change', function () {
        if (mnt(v[1].value) <= mnt(v[0].value)) v[1].value = hm(Math.min(1410, (Math.floor(mnt(v[0].value) / 30) + 2) * 30));
        hitung();
      });
      v[1].addEventListener('change', hitung);
      r.querySelector('.gk-x').addEventListener('click', function () { r.remove(); hitung(); });
      daftar.appendChild(r);
    }

    kosongHari(JD, hari).forEach(function (r) { baris(r.mulai, r.selesai); });
    f.querySelector('[data-tambah]').addEventListener('click', function () {
      var v = isiBaris(), mulai = v.length ? Math.ceil(Math.max.apply(null, v.map(function (r) { return mnt(r.selesai); })) / 30) * 30 : 1140;
      if (mulai >= 1410) { galat('Tidak ada jam lagi setelah jam terakhir. Ubah jam yang sudah ada.'); return; }
      baris(hm(mulai), hm(Math.min(1410, mulai + 60))); hitung();
    });
    f.querySelectorAll('[data-cepat]').forEach(function (t) {
      t.addEventListener('click', function () { var c = CEPAT[+t.dataset.cepat]; baris(c[1], c[2]); hitung(); daftar.lastChild.scrollIntoView({ block: 'nearest' }); });
    });
    f.querySelectorAll('[data-hari]').forEach(function (t) {
      t.addEventListener('click', function () {
        t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true'));
        f.querySelector('.gk-ganti').hidden = !f.querySelector('[data-hari][aria-pressed="true"]');
      });
    });

    function tutup() { dlg.close(); dlg.remove(); }
    f.querySelector('.gk-tutup').addEventListener('click', tutup);
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.remove(); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = isiBaris();
      if (v.some(function (r) { return mnt(r.selesai) <= mnt(r.mulai); })) { galat('Jam selesai harus lebih besar dari jam mulai.'); return; }
      var rentang = gabungRentang(v);
      var target = [hari].concat([].map.call(f.querySelectorAll('[data-hari][aria-pressed="true"]'), function (t) { return +t.dataset.hari; }));
      kirim.disabled = true; kirim.textContent = 'Menyimpan…'; galat('');
      var sudah = [], proses = 0, rantai = Promise.resolve();
      target.forEach(function (h) { rantai = rantai.then(function () { proses = h; return rpc('guru_set_jam_kosong', arg({ p_hari: h, p_rentang: rentang })).then(function () { sudah.push(HARI_NAMA[h]); }); }); });
      rantai.then(function () {
        var trial = window.MTO_TRIAL && window.MTO_TRIAL.aktif();
        tutup(); sesudah();
        toast(trial ? 'Uji coba: tampil sementara, TIDAK tersimpan.' : 'Jam kosong tersimpan.');
      }).catch(function (er) {
        kirim.disabled = false; kirim.textContent = 'Simpan';
        var pesan = 'Gagal menyimpan ' + HARI_NAMA[proses] + ': ' + er.message + (sudah.length ? ' (Sudah tersimpan: ' + sudah.join(', ') + '.)' : '');
        if (dlg.isConnected) galat(pesan); else toast(pesan, true);
        if (sudah.length) sesudah();
      });
    });
    document.body.appendChild(dlg);
    dlg.showModal();
    hitung();
  }

  /* ---------- Konfirmasi jadwal bulanan: cocokkan jam murid dan jam kosong, sekali sebulan ----------
   * Syaratnya diperiksa lagi di server (guru_konfirmasi_jadwal, migrasi 20270103110000). */
  var KJ = null;
  function namaBulan(iso) { return new Date(String(iso).slice(0, 10) + 'T12:00:00').toLocaleDateString('id-ID', { month: 'long' }); }
  function muatKonfirmasi() {
    rpc('guru_konfirmasi_status', arg()).then(function (d) { KJ = d && d.bulan ? d : null; gambarKonfirmasi(); }).catch(function () { /* kartu tidak tampil; daftar murid tetap jalan */ });
  }
  function gambarKonfirmasi() {
    var t = wadah && wadah.querySelector('.gk-kj-tempat'), tj = wadah && wadah.querySelector('.gk-seg [data-tab="jadwal"]'); if (!t || !KJ) return;
    if (tj) tj.classList.toggle('gk-titik', !KJ.sudah);
    if (KJ.sudah && TAB !== 'jadwal') { t.innerHTML = ''; return; }
    var n = (KJ.belum_jam || []).length, latih = false;
    try { latih = !LIHAT && !!window.MTO_CONTOH && !window.MTO_CONTOH.aktif() && !localStorage.getItem('mto_misi:guru:konfirmasi'); } catch (er) { /* abaikan */ }
    t.innerHTML = KJ.sudah
      ? '<p class="gk-kj-beres">✓ Jadwal ' + esc(namaBulan(KJ.bulan)) + ' sudah dikonfirmasi ' + esc(tgl(KJ.sudah)) + '. Kalau ada yang berubah, langsung ubah di bawah.</p>'
      : '<section class="gk-kj"><div class="gk-kj-atas"><b>Konfirmasi jadwal ' + esc(namaBulan(KJ.bulan)) + '</b><span>+100 XP</span></div>' +
        '<p>Kami mencarikan murid baru dari jam kosong Anda. Kalau jamnya belum tercatat atau sudah berubah, kami tidak tahu kapan Anda bisa mengajar.</p>' +
        (n ? '<p class="gk-kj-kurang">' + n + ' murid belum punya jam</p>' : '') +
        '<button type="button" class="mr-btn" data-konfirmasi>Cocokkan sekarang</button>' + (latih ? '<button type="button" class="gk-tbl" data-latih-konfirmasi>Belum tahu caranya? Latihan dulu</button>' : '') + '</section>';
  }
  function bukaKonfirmasi() {
    var dlg = el('dialog', 'gk-panel'), cek = { murid: false, kosong: false }, nomor = 0;
    dlg.setAttribute('aria-label', 'Konfirmasi jadwal');
    dlg.innerHTML = '<div class="gk-panel-isi gk-jam"><div class="gk-panel-kepala"><div class="gk-nama"><b>Konfirmasi jadwal</b><span>Sekali sebulan · +100 XP</span></div>' +
      '<button type="button" class="gk-tutup" aria-label="Tutup">×</button></div><div class="gk-kj-badan"></div>' +
      '<div class="gk-kaki"><p class="gk-salah" role="alert" hidden></p><p class="gk-kj-sisa" aria-live="polite"></p><button type="button" class="mr-btn gk-utama" data-kj-kirim disabled>Konfirmasi jadwal</button></div></div>';
    var badan = dlg.querySelector('.gk-kj-badan'), kirim = dlg.querySelector('[data-kj-kirim]'), salah = dlg.querySelector('.gk-salah'), sisa = dlg.querySelector('.gk-kj-sisa'), penuh = false;
    function galat(t) { salah.textContent = t || ''; salah.hidden = !t; }
    function tutup() { dlg.close(); }
    dlg.querySelector('.gk-tutup').addEventListener('click', tutup);
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.remove(); muat(); });
    function tombol(teks, label, klik) { var b = el('button', 'gk-tbl gk-tulis', teks); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', klik); return b; }
    function centang(kunci, teks, mati) {
      var l = el('label', 'gk-kj-cek' + (mati ? ' mati' : ''), '<input type="checkbox" name="kj_' + kunci + '"' + (cek[kunci] && !mati ? ' checked' : '') + (mati ? ' disabled' : '') + '><span>' + esc(teks) + '</span>');
      if (mati) cek[kunci] = false;
      l.querySelector('input').addEventListener('change', function (e) { cek[kunci] = e.target.checked; tombolAkhir(); }); return l;
    }
    function tombolAkhir() {
      kirim.disabled = !(cek.murid && cek.kosong);
      sisa.textContent = kirim.disabled ? 'Centang keduanya setelah isinya cocok.' : 'Siap dikonfirmasi.';
    }
    function gambar(st) {
      var d = JD, wajib = (d.menunggu || []).filter(function (m) { return (st.belum_jam || []).indexOf(String(m.email).toLowerCase()) >= 0; });
      var kurang = (st.belum_jam || []).length, bebas = 0, per = {}, urut = [];
      badan.textContent = '';
      /* Hilang sendiri bila notifikasi sudah menyala di perangkat ini (body.notif-aktif, css .gk-push) */
      if (!LIHAT) { var nf = el('button', 'gk-push', '<b>Nyalakan notifikasi dulu</b><span>Supaya pengingat sesi dan kabar penting langsung sampai di HP Anda. Ketuk di sini.</span>'); nf.type = 'button'; nf.setAttribute('data-notif', ''); badan.appendChild(nf); }
      var a = el('section', 'gk-kj-bagian', '<h3>1. Jam belajar murid</h3>');
      wajib.forEach(function (m) {
        var b = el('div', 'gk-isi-baris', '<div><span>' + esc(namaRapi(m.nama)) + '</span><small class="gk-kj-kurang">Belum ada jam</small></div>');
        b.appendChild(tombol('Isi jam', 'Isi jam ' + namaRapi(m.nama), function () { bukaAturWaktu(m.email, function () { cek.murid = false; segar(); }); })); a.appendChild(b);
      });
      d.sesi.forEach(function (x) { if (!per[x.peserta_email]) { per[x.peserta_email] = { nama: x.nama, email: x.peserta_email, sesi: [] }; urut.push(x.peserta_email); } per[x.peserta_email].sesi.push({ hari: x.hari, jam: x.jam }); });
      urut.map(function (e) { return per[e]; }).sort(function (x, y) { return String(x.nama).localeCompare(String(y.nama)); }).forEach(function (m) {
        var b = el('div', 'gk-isi-baris', '<div><span>' + esc(namaRapi(m.nama)) + '</span><small>' + esc(grupSesi(m.sesi).map(function (x) { return x.hari + ' ' + x.jam.replace(':', '.'); }).join('; ')) + '</small></div>');
        b.appendChild(tombol('Ubah', 'Ubah jam ' + namaRapi(m.nama), function () { bukaAturWaktu(m.email, function () { cek.murid = false; segar(); }); })); a.appendChild(b);
      });
      if (!urut.length && !wajib.length) a.appendChild(el('p', 'gk-ket', 'Belum ada murid yang terjadwal.'));
      if (kurang) a.appendChild(el('p', 'gk-ket', 'Ada yang sudah berhenti? Tutup layar ini, buka Detail di kartunya, lalu tekan Keluarkan dari murid.'));
      a.appendChild(centang('murid', kurang ? 'Isi dulu jam ' + kurang + ' murid di atas' : 'Jam semua murid sudah cocok', !!kurang)); badan.appendChild(a);

      var c = el('section', 'gk-kj-bagian gk-kj-hari', '<h3>2. Jam kosong untuk murid baru</h3>');
      [1, 2, 3, 4, 5, 6, 7].forEach(function (h) {
        var sh = d.sesi.filter(function (x) { return Number(x.hari) === h; }).map(function (x) { return { mulai: mnt(x.jam), selesai: mnt(x.jam) + (Number(x.menit) || 10) }; }), sela = [];
        kosongHari(d, h).forEach(function (r) { kurangi([mnt(r.mulai), mnt(r.selesai)], sh).forEach(function (f) { if (f[1] - f[0] >= 10) { sela.push(jamStr(f[0]) + '–' + jamStr(f[1])); bebas += f[1] - f[0]; } }); });
        var b = el('div', 'gk-isi-baris' + (sela.length ? ' ada' : ''), '<div><span>' + HARI_NAMA[h] + '</span><small>' + (sela.join(', ') || 'Tidak ada jam kosong') + '</small></div>'); b.setAttribute('data-h', h);
        b.appendChild(tombol(sela.length ? 'Ubah' : 'Isi', 'Atur jam kosong ' + HARI_NAMA[h], function () { editorKosong(h, function () { cek.kosong = false; segar(); }); })); c.appendChild(b);
      });
      /* Hitungan server yang dipakai saat konfirmasi; mode latihan dan uji coba tidak punya, jadi dihitung dari layar. */
      var kini = st.kosong_menit == null ? !bebas : !st.kosong_menit;
      if (penuh !== kini) cek.kosong = false;
      penuh = kini;
      c.appendChild(centang('kosong', penuh ? 'Saya sedang penuh, belum bisa menerima murid baru bulan ini' : 'Jam kosong di atas sudah cocok', false)); badan.appendChild(c);
      tombolAkhir();
    }
    function segar() {
      var n = ++nomor; galat(''); kirim.disabled = true;
      Promise.all([rpc('guru_jadwal_mingguan', arg()), rpc('guru_konfirmasi_status', arg())]).then(function (h) {
        if (n !== nomor || !dlg.isConnected) return; JD = h[0]; gambar(h[1] || {});
      }).catch(function (er) { if (n !== nomor || !dlg.isConnected) return; badan.innerHTML = '<p class="mr-kosong">Jadwal belum bisa dimuat. Tutup lalu buka lagi.</p>'; kirim.disabled = true; galat(er.message); });
    }
    kirim.addEventListener('click', function () {
      if (!bolehKirim()) return;
      kirim.disabled = true; kirim.textContent = 'Mengirim…'; galat('');
      rpc('guru_konfirmasi_jadwal', { p_penuh: penuh }).then(function () { tutup(); toast(window.MTO_TRIAL && window.MTO_TRIAL.aktif() ? 'Uji coba: TIDAK tersimpan.' : 'Jadwal dikonfirmasi. +100 XP'); if (window.MTO_PERINGKAT) window.MTO_PERINGKAT.muat(); })
        .catch(function (er) { kirim.textContent = 'Konfirmasi jadwal'; tombolAkhir(); galat(er.message); });
    });
    badan.innerHTML = '<p class="mr-kosong">Memuat jadwal…</p>';
    document.body.appendChild(dlg); dlg.showModal(); segar();
  }

  /* ---------- Atur hari dan jam belajar satu murid: isi pertama kali maupun mengganti ---------- */
  function petunjukWaktu(m) {
    return [m.hari_diminta === 'weekend' ? 'Weekend' : (m.hari_diminta === 'weekday' ? 'Weekdays' : ''),
      m.jam_diminta ? 'sekitar ' + m.jam_diminta.replace(':', '.') : '', m.opsi_waktu || ''].filter(Boolean).join(' · ');
  }
  function bukaAturWaktu(email, selesai) {
    var dlg = el('dialog', 'gk-panel');
    dlg.setAttribute('aria-label', 'Atur waktu belajar');
    dlg.innerHTML = '<form class="gk-panel-isi gk-jam" novalidate><div class="gk-panel-kepala"><div class="gk-nama"><b>Waktu belajar</b><span></span></div>' +
      '<button type="button" class="gk-tutup" aria-label="Tutup">×</button></div><div class="gk-aw"><p class="mr-kosong">Memuat jadwal…</p></div></form>';
    document.body.appendChild(dlg);
    function tutup() { dlg.close(); dlg.remove(); }
    dlg.querySelector('.gk-tutup').addEventListener('click', tutup);
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.remove(); });
    dlg.showModal();
    rpc('guru_jadwal_mingguan', arg()).then(function (d) { if (dlg.isConnected) isiAturWaktu(dlg, d, email, tutup, selesai); })
      .catch(function (er) { dlg.querySelector('.gk-aw').innerHTML = '<p class="mr-kosong">' + esc(er.message || 'Jadwal belum bisa dimuat.') + '</p>'; });
  }
  function isiAturWaktu(dlg, d, email, tutup, selesai) {
    var sama = function (x) { return String(x || '').toLowerCase() === String(email || '').toLowerCase(); };
    var lama = d.sesi.filter(function (x) { return sama(x.peserta_email); }), lain = d.sesi.filter(function (x) { return !sama(x.peserta_email); });
    var m = lama[0] || (d.menunggu || []).filter(function (x) { return sama(x.email); })[0];
    var aw = dlg.querySelector('.gk-aw'), f = dlg.querySelector('form');
    if (!m) { aw.innerHTML = '<p class="mr-kosong">Murid ini tidak ada di daftar murid aktif Anda.</p>'; return; }
    var menit = lama.length ? Math.max.apply(null, lama.map(function (x) { return Number(x.menit) || 10; })) : ({ gold: 20, platinum: 30 }[m.kelas] || 10);
    var jamHari = {}, asal = '', sibuk = false;
    lama.forEach(function (x) { jamHari[Number(x.hari)] = x.jam; });
    var beda = lama.some(function (x) { return x.jam !== lama[0].jam; });
    var jamSama = lama.length ? lama[0].jam : '';
    if (!lama.length) (m.hari_diminta === 'weekend' ? [6, 7] : (m.hari_diminta === 'weekday' ? [1, 2, 3, 4, 5] : [])).forEach(function (h) { jamHari[h] = ''; });
    dlg.querySelector('.gk-nama b').textContent = lama.length ? 'Ubah waktu belajar' : 'Isi waktu belajar';
    dlg.querySelector('.gk-nama span').textContent = namaRapi(m.nama) + ' · ' + kelasLabel(m.kelas) + ' · ' + menit + ' menit per sesi';
    var pt = lama.length ? '' : petunjukWaktu(m);

    function dipilih() { return [1, 2, 3, 4, 5, 6, 7].filter(function (h) { return jamHari[h] !== undefined; }); }
    function jamDi(h) { return beda ? jamHari[h] : jamSama; }
    function hasil() { return dipilih().map(function (h) { return { hari: h, jam: jamDi(h) }; }); }
    function bentrok(h, jam) {
      var a = mnt(jam);
      return lain.filter(function (x) { return Number(x.hari) === h && mnt(x.jam) < a + menit && a < mnt(x.jam) + (Number(x.menit) || 10); })[0];
    }
    /* Pilihan jam sengaja mulai kosong: jam bawaan HP pernah tersimpan sebagai jam belajar. */
    function pilihJam(nilai, kunci, nama) {
      var j = nilai ? nilai.split(':') : ['', ''], jam = [], mt = [];
      for (var i = 4; i <= 23; i++) jam.push(('0' + i).slice(-2));
      for (var k = 0; k < 60; k += 5) mt.push(('0' + k).slice(-2));
      if (j[1] && mt.indexOf(j[1]) < 0) { mt.push(j[1]); mt.sort(); }
      function ops(a, v) { return '<option value="">--</option>' + a.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + x + '</option>'; }).join(''); }
      return '<span class="gk-aw-jam" data-k="' + kunci + '"><select aria-label="Jam ' + nama + '">' + ops(jam, j[0]) + '</select><i>.</i><select aria-label="Menit ' + nama + '">' + ops(mt, j[1]) + '</select></span>';
    }
    function saran() {
      var hr = dipilih(); if (!hr.length) return [];
      var h0 = hr[0], a = [];
      kosongHari(d, h0).forEach(function (r) { for (var t = mnt(r.mulai); t + menit <= mnt(r.selesai); t += 10) a.push(t); });
      a = a.filter(function (t) {
        return hr.every(function (h) {
          return !bentrok(h, hm(t)) && kosongHari(d, h).some(function (r) { return mnt(r.mulai) <= t && t + menit <= mnt(r.selesai); });
        });
      });
      /* Tanpa tumpang tindih, lalu diambil merata supaya pagi sampai malam ikut terlihat. */
      var rapat = [], akhir = -1; a.forEach(function (t) { if (t >= akhir) { rapat.push(t); akhir = t + menit; } });
      if (rapat.length <= 8) return rapat;
      return [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return rapat[Math.round(i * (rapat.length - 1) / 7)]; });
    }
    function gambar() {
      var hr = dipilih(), sr = beda ? [] : saran();
      aw.innerHTML = (pt ? '<p class="gk-ket">Catatan saat mendaftar: <b>' + esc(pt) + '</b>. Pastikan lagi ke murid.</p>' : '') +
        '<p class="gk-judul-kecil">Hari belajar</p><div class="gk-aw-paket"><button type="button" data-paket="1,2,3,4,5">Senin–Jumat</button><button type="button" data-paket="6,7">Sabtu–Minggu</button></div>' +
        '<div class="gk-salin-hari gk-aw-hari">' + [1, 2, 3, 4, 5, 6, 7].map(function (h) { return '<button type="button" data-h="' + h + '" aria-label="' + HARI_NAMA[h] + '" aria-pressed="' + (hr.indexOf(h) >= 0) + '">' + HARI_NAMA[h].slice(0, 3) + '</button>'; }).join('') + '</div>' +
        '<p class="gk-judul-kecil">Jam mulai (WIB)</p>' +
        (beda ? '<div class="gk-aw-per">' + (hr.map(function (h) { return '<div class="gk-aw-baris"><b>' + HARI_NAMA[h] + '</b>' + pilihJam(jamHari[h], h, HARI_NAMA[h]) + '</div>'; }).join('') || '<p class="gk-ket">Pilih hari dulu.</p>') + '</div>' : pilihJam(jamSama, 's', 'mulai')) +
        (hr.length > 1 ? '<label class="gk-salin"><input type="checkbox" data-beda' + (beda ? ' checked' : '') + '> Jam berbeda tiap hari</label>' : '') +
        (sr.length ? '<p class="gk-judul-kecil">Jam kosong Anda di hari itu</p><div class="gk-aw-saran">' + sr.map(function (t) { return '<button type="button" data-saran="' + hm(t) + '" aria-pressed="' + (hm(t) === jamSama) + '">' + jamStr(t) + '</button>'; }).join('') + '</div>' : '') +
        '<p class="gk-ket">Setelah disimpan, jadwal di halaman murid ikut berubah dan pengingat sesi memakai jam ini. Fee bisa berubah bila pindah antara hari kerja dan akhir pekan; Owner diberi tahu.</p>' +
        '<div class="gk-kaki"><p class="gk-salah" role="alert" hidden></p><p class="gk-jam-ringkas" aria-live="polite"></p><button type="submit" class="mr-btn gk-utama">Simpan</button></div>';
      hitung();
    }
    function periksa() {
      var v = hasil();
      if (!v.length) return ['Pilih hari belajar dulu.', false];
      if (v.some(function (x) { return !/^\d\d:\d\d$/.test(x.jam || ''); })) return ['Pilih jam dan menitnya dulu.', false];
      if (v.some(function (x) { return mnt(x.jam) + menit > 1440; })) return ['Sesi melewati tengah malam. Pilih jam lebih awal.', true];
      var b = null; v.some(function (x) { var o = bentrok(x.hari, x.jam); if (o) b = HARI_NAMA[x.hari] + ' bentrok dengan ' + namaRapi(o.nama) + ' (' + jamStr(mnt(o.jam)) + '–' + jamStr(mnt(o.jam) + (Number(o.menit) || 10)) + ').'; return !!b; });
      return b ? [b, true] : null;
    }
    function galat(t) { var s = aw.querySelector('.gk-salah'); s.textContent = t || ''; s.hidden = !t; }
    function hitung() {
      var v = hasil(), g = periksa();
      galat(g && g[1] ? g[0] : '');
      aw.querySelector('.gk-jam-ringkas').textContent = g ? (g[1] ? '' : g[0]) : grupSesi(v).map(function (x) { return x.hari + ' ' + jamStr(mnt(x.jam)) + '–' + jamStr(mnt(x.jam) + menit); }).join('; ');
    }
    aw.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('button'); if (!t || sibuk) return;
      var h = Number(t.dataset.h), fokus = t.dataset.h ? '[data-h="' + h + '"]' : (t.dataset.paket ? '[data-paket="' + t.dataset.paket + '"]' : (t.dataset.saran ? '[data-saran="' + t.dataset.saran + '"]' : ''));
      if (t.dataset.h) { if (jamHari[h] !== undefined) delete jamHari[h]; else jamHari[h] = jamSama; }
      else if (t.dataset.paket) { var p = t.dataset.paket.split(',').map(Number), simpan = jamHari; jamHari = {}; p.forEach(function (x) { jamHari[x] = simpan[x] || jamSama; }); }
      else if (t.dataset.saran) jamSama = t.dataset.saran;
      else return;
      if (beda && dipilih().length < 2) { beda = false; var satu = dipilih()[0]; if (satu && jamHari[satu]) jamSama = jamHari[satu]; }
      gambar();
      var k = fokus && aw.querySelector(fokus); if (k) k.focus({ preventScroll: true });
    });
    aw.addEventListener('change', function (e) {
      if (e.target.hasAttribute('data-beda')) {
        beda = e.target.checked;
        if (beda) dipilih().forEach(function (h) { jamHari[h] = jamSama; }); else jamSama = jamHari[dipilih()[0]] || jamSama;
        gambar(); aw.querySelector('[data-beda]').focus({ preventScroll: true }); return;
      }
      var w = e.target.closest('.gk-aw-jam'); if (!w) return;
      var s = w.querySelectorAll('select');
      if (e.target === s[0] && s[0].value && !s[1].value) s[1].value = '00';
      var v = s[0].value && s[1].value ? s[0].value + ':' + s[1].value : '';
      if (w.dataset.k === 's') { jamSama = v; aw.querySelectorAll('[data-saran]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.saran === v)); }); }
      else jamHari[w.dataset.k] = v;
      hitung();
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sibuk) return;
      var g = periksa(); if (g) { galat(g[0]); return; }
      var v = hasil();
      if (JSON.stringify(v) === asal) { galat('Belum ada yang diubah.'); return; }
      var b = aw.querySelector('[type="submit"]'), kunci = function (x) { sibuk = x; aw.querySelectorAll('button, select, input').forEach(function (y) { y.disabled = x; }); b.textContent = x ? 'Menyimpan…' : 'Simpan'; };
      kunci(true); galat('');
      rpc('guru_atur_jadwal', arg({ p_peserta: email, p_sesi: v })).then(function (r) {
        var trial = window.MTO_TRIAL && window.MTO_TRIAL.aktif();
        tutup(); if (selesai) selesai();
        toast(trial ? 'Uji coba: tampil sementara, TIDAK tersimpan.' : 'Waktu belajar tersimpan.' + (r && r.di_luar_jam_kosong ? ' Jam ini di luar jam kosong Anda.' : ''));
      }).catch(function (er) { kunci(false); if (dlg.isConnected) galat(er.message); else toast(er.message, true); });
    });
    if (lama.length) asal = JSON.stringify(hasil());
    gambar();
  }

  /* ---------- Lapor sesi cepat dari kartu murid ---------- */
  function bukaLapor(m) {
    var k = m.kelas || {};
    var dlg = el('dialog', 'gk-panel');
    dlg.setAttribute('aria-label', 'Lapor sesi ' + (m.nama || ''));
    dlg.innerHTML = '<div class="gk-panel-isi"><div class="gk-panel-kepala"><div class="gk-kepala"><span class="gk-ava">' + esc(inisial(m.nama)) + '</span>' +
      '<div class="gk-nama"><b>' + esc(namaRapi(m.nama)) + '</b><span>' + esc([k.program, kelasLabel(k.kelas)].filter(Boolean).join(' · ')) + '</span></div></div>' +
      '<button type="button" class="gk-tutup" aria-label="Tutup">×</button></div><div class="gk-panel-badan"></div></div>';
    document.body.appendChild(dlg);
    function tutup() { dlg.close(); dlg.remove(); }
    dlg.querySelector('.gk-tutup').addEventListener('click', tutup);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) tutup(); });
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.remove(); });
    var f = formSesi(k, null, function (ok) { if (ok) { tutup(); muat(); } });
    f.style.marginBottom = '0';
    dlg.querySelector('.gk-panel-badan').appendChild(f);
    dlg.showModal();
  }

  /* ---------- Tempel banyak sesi sekaligus (mis. dari sheet absensi) ---------- */
  function parseTgl(t) {
    t = String(t || '').trim();
    var y, mo, d, m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else {
      m = t.match(/^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?$/);
      if (!m) return null;
      d = +m[1]; mo = +m[2]; y = m[3] ? +m[3] : new Date().getFullYear(); if (y < 100) y += 2000;
    }
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    var iso = dt.toISOString().slice(0, 10);
    return iso > hariIni() ? null : iso;
  }
  function parseBaris(teks) {
    var out = [], baris = String(teks || '').split(/\r?\n/);
    for (var i = 0; i < baris.length; i++) {
      var b = baris[i].trim(); if (!b) continue;
      var c = b.split(/\s*\|\s*|\t/);
      var tg = parseTgl(c[0]), kh = String(c[1] || '').trim().toUpperCase().charAt(0);
      if (!tg) throw new Error('Baris ' + (i + 1) + ': tanggal tidak valid atau di masa depan.');
      if (!KH[kh]) throw new Error('Baris ' + (i + 1) + ': kehadiran harus H, I, S, A, atau G.');
      var nil = c[3] ? parseInt(c[3], 10) : null;
      if (nil !== null && (isNaN(nil) || nil < 1 || nil > 100)) throw new Error('Baris ' + (i + 1) + ': nilai harus 1 sampai 100.');
      out.push({ tanggal: tg, kehadiran: kh, capaian: (c[2] || '').trim() || null, nilai: kh === 'H' ? nil : null });
    }
    if (!out.length) throw new Error('Belum ada baris yang diisi.');
    return out;
  }
  function kotakImpor(riw, muatUlang) {
    var box = el('details', 'gk-impor');
    box.innerHTML = '<summary>Tempel banyak sesi sekaligus</summary>' +
      '<p class="gk-ket">Satu baris satu sesi: <b>tanggal | H/I/S/A | capaian | nilai</b>. Contoh:<br><code>2/11/2026 | H | Melancarkan juz 2 hal 33 | 80</code><br><code>5/11/2026 | I</code><br>Berguna untuk memasukkan laporan lama dari sheet.</p>' +
      '<label>Masuk ke periode<select name="kelas">' + riw.map(function (r) {
        return '<option value="' + esc(r.kelas_id) + '">' + esc(r.periode + (r.status === 'aktif' ? ' (berjalan)' : ' (selesai)')) + '</option>';
      }).join('') + '</select></label>' +
      '<textarea rows="6" placeholder="2/11/2026 | H | Murojaah juz 30 | 75"></textarea>' +
      '<div class="gk-aksi"><button type="button" class="mr-btn">Simpan semua</button></div>';
    var btn = box.querySelector('button');
    btn.addEventListener('click', function () {
      var data;
      try { data = parseBaris(box.querySelector('textarea').value); } catch (er) { toast(er.message, true); return; }
      var kid = Number(box.querySelector('select').value);
      if (!window.confirm('Simpan ' + data.length + ' catatan sesi? Catatan di tanggal yang sama akan diganti.')) return;
      btn.disabled = true;
      var rantai = Promise.resolve();
      data.forEach(function (d) {
        rantai = rantai.then(function () { return rpc('guru_sesi_simpan', { p_kelas_id: kid, p_tanggal: d.tanggal, p_kehadiran: d.kehadiran, p_capaian: d.capaian, p_nilai: d.nilai }); });
      });
      rantai.then(function () { toast(data.length + ' catatan sesi tersimpan.'); muatUlang(); muat(); })
        .catch(function (er) { btn.disabled = false; toast(er.message + ' (sebagian baris mungkin sudah tersimpan)', true); muatUlang(); });
    });
    return box;
  }

  /* ---------- Absen sesi untuk semua murid aktif ---------- */
  function bukaAbsen() {
    var semua = gabungLanjut(DATA.aktif || []).filter(function (m) { return keadaan(m) !== 'tunggu'; });
    /* Murid yang masa belajarnya belum mulai (misalnya sedang cuti) tidak ikut, supaya "Semua hadir" tidak mencatatnya. */
    var aktif = semua.filter(function (m) { var ms = (m.kelas || {}).masa; return !(ms && Number(ms.lewat) <= 0 && String(ms.mulai) > hariIni()); });
    var nanti = semua.length - aktif.length;
    var dlg = el('dialog', 'gk-panel');
    dlg.setAttribute('aria-label', 'Absen sesi');
    dlg.innerHTML = '<form class="gk-panel-isi"><div class="gk-panel-kepala"><div class="gk-nama"><b>Absen sesi</b><span>Pilih kehadiran tiap murid, isi capaian dan nilai.</span></div>' +
      '<button type="button" class="gk-tutup" aria-label="Tutup">×</button></div>' +
      '<div class="gk-alat"><label class="gk-tgl-absen">Tanggal<input type="date" name="tanggal" required value="' + hariIni() + '" max="' + hariIni() + '"></label>' +
      '<button type="button" class="gk-tbl" data-semua>Semua hadir</button></div>' +
      '<div class="gk-absen-list">' + aktif.map(function (m, i) {
        var k = m.kelas || {};
        return '<div class="gk-absen-baris" data-i="' + i + '"><b>' + esc(namaRapi(m.nama)) + '</b><small>' + esc([k.program, kelasLabel(k.kelas)].filter(Boolean).join(' · ')) + '</small>' +
          '<div class="gk-kh" role="radiogroup" aria-label="Kehadiran ' + esc(m.nama) + '">' + ['H', 'I', 'S', 'A', 'G'].map(function (x) {
            return '<label><input type="radio" name="kh' + i + '" value="' + x + '"><span>' + KH[x] + '</span></label>';
          }).join('') + '</div>' +
          '<div class="gk-absen-isi"><input type="text" name="cap' + i + '" maxlength="200" placeholder="' + esc(contohCapaian(k.program)) + '" aria-label="Capaian">' +
          '<input type="number" name="nil' + i + '" min="1" max="100" inputmode="numeric" placeholder="Nilai" aria-label="Nilai"></div></div>';
      }).join('') + '</div>' +
      '<p class="gk-ket">Murid yang tidak dipilih kehadirannya tidak dicatat.' + (nanti ? ' ' + nanti + ' murid belum masuk masa belajarnya, jadi tidak ditampilkan. Kalau ternyata sudah belajar, pakai Lapor sesi.' : '') + '</p>' +
      '<div class="gk-aksi gk-kaki"><button type="submit" class="mr-btn">Simpan absen</button></div></form>';
    document.body.appendChild(dlg);
    var f = dlg.querySelector('form');
    function tutup() { dlg.close(); dlg.remove(); }
    dlg.querySelector('.gk-tutup').addEventListener('click', tutup);
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.remove(); });
    dlg.querySelector('[data-semua]').addEventListener('click', function () {
      aktif.forEach(function (m, i) { var r = f.querySelector('[name="kh' + i + '"][value="H"]'); if (r && !f.querySelector('[name="kh' + i + '"]:checked')) r.checked = true; });
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!f.reportValidity()) return;
      var fd = new FormData(f), data = [];
      aktif.forEach(function (m, i) {
        var kh = fd.get('kh' + i);
        if (!kh) return;
        data.push({ kelas_id: m.kelas.kelas_id, kehadiran: kh, capaian: fd.get('cap' + i) || null, nilai: kh === 'H' ? (fd.get('nil' + i) || null) : null });
      });
      if (!data.length) { toast('Pilih kehadiran minimal satu murid.', true); return; }
      if (!window.confirm('Simpan absen ' + tgl(fd.get('tanggal'), true) + ' untuk ' + data.length + ' murid?')) return;
      var b = f.querySelector('[type="submit"]'); b.disabled = true;
      rpc('guru_absen_massal', { p_tanggal: fd.get('tanggal'), p_data: data }).then(function () { toast('Absen ' + data.length + ' murid tersimpan.'); tutup(); muat(); })
        .catch(function (er) { b.disabled = false; toast(er.message, true); });
    });
    dlg.showModal();
  }

  /* ---------- Mukafaah (gaji) ---------- */
  var MK = null;
  function rp(n) { return 'Rp' + Number(n || 0).toLocaleString('id-ID'); }
  function muatMukafaah(tempat) {
    tempat.innerHTML = '<p class="mr-kosong">Memuat mukafaah…</p>';
    Promise.all([rpc('guru_mukafaah', arg()), muatGajiTambahan()]).then(function (x) { MK = x[0]; gambarMukafaah(tempat); })
      .catch(function (er) { tempat.innerHTML = '<p class="mr-kosong">' + esc(er.message || 'Mukafaah belum bisa dimuat.') + '</p>'; });
  }
  /* Status periode ditentukan dari tanggal, bukan dari kolom server:
     selesai (tanggal berakhir sudah lewat) / berjalan (hari ini di dalam periode) / akan datang (belum mulai). */
  function hariIni() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fase(p) { var h = hariIni(); return p.berakhir < h ? 'selesai' : (p.mulai > h ? 'depan' : 'jalan'); }
  function labelBayar(p, f) {
    var b = p.bayar;
    if (b && b.status === 'lunas') return ['Sudah dibayar' + (b.dibayar_tgl ? ' ' + tgl(b.dibayar_tgl) : ''), 'lunas'];
    if (f === 'jalan') return ['Sedang berjalan', 'jalan'];
    if (f === 'depan') return ['Akan datang', 'depan'];
    if (b && b.status === 'dijadwalkan') return ['Dijadwalkan ' + tgl(p.cair), 'jadwal'];
    return ['Menunggu pembayaran', 'tunggu'];
  }
  /* Koreksi gaji dan bukti transfer. Bila gagal dimuat, rincian mukafaah tetap tampil. */
  var TAMBAH = null;
  var KATEGORI = [['murid_kurang', 'Ada murid yang belum masuk hitungan'], ['tarif_salah', 'Tarif atau jenis peserta keliru'], ['pertemuan', 'Jumlah pertemuan / prorata'], ['bonus', 'Bonus belum masuk'], ['belum_masuk', 'Transfer belum masuk ke rekening'], ['lainnya', 'Lainnya']];
  function muatGajiTambahan() {
    return rpc('guru_gaji_tambahan', arg()).then(function (d) {
      TAMBAH = d || { koreksi: [], bukti: [] }; TAMBAH.url = {};
      var paths = TAMBAH.bukti.concat(TAMBAH.kembali || []).map(function (b) { return b.path; });
      if (!paths.length) return null;
      return sb.storage.from('bukti-gaji').createSignedUrls(paths, 3600).then(function (r) { (r.data || []).forEach(function (x) { if (x.signedUrl) TAMBAH.url[x.path] = x.signedUrl; }); })
        .catch(function () { /* gambar tidak bisa dibuka; daftar koreksi tetap tampil */ });
    }).catch(function () { TAMBAH = null; });
  }
  function fotoBukti(daftar) {
    var h = daftar.map(function (b) {
      var u = TAMBAH.url[b.path]; if (!u) return '';
      return '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + (/\.pdf$/i.test(b.path) ? '<span class="gk-mk-pdf">PDF</span>' : '<img src="' + esc(u) + '" alt="Bukti transfer" loading="lazy">') + '</a>';
    }).join('');
    return h ? '<div class="gk-mk-foto">' + h + '</div>' : '';
  }
  function tambahanPeriode(k, p, f) {
    if (!TAMBAH) return;
    var sama = function (x) { return x.periode === p.periode && String(x.gelombang).toUpperCase() === String(p.gelombang).toUpperCase(); };
    var pokok = fotoBukti(TAMBAH.bukti.filter(function (b) { return sama(b) && !b.koreksi_id; }));
    if (pokok) k.appendChild(el('div', 'gk-mk-bukti', '<small>Bukti transfer (ketuk untuk memperbesar)</small>' + pokok));
    TAMBAH.koreksi.filter(sama).forEach(function (c) {
      var jenis = (KATEGORI.filter(function (x) { return x[0] === c.kategori; })[0] || ['', 'Lainnya'])[1];
      var st = c.status === 'dibayar' ? ['Sudah ditransfer' + (c.dibayar_tgl ? ' ' + tgl(c.dibayar_tgl) : ''), 'lunas'] : c.status === 'disetujui' ? ['Disetujui, masuk total', 'lunas'] : c.status === 'diperbaiki' ? ['Data sudah dibetulkan', 'lunas'] : (c.status === 'ditolak' ? ['Sudah dijawab', 'depan'] : ['Sedang dicek Finance', 'jadwal']);
      k.appendChild(el('div', 'gk-mk-koreksi', '<div class="gk-mk-koreksi-atas"><b>Koreksi' + (c.selisih ? (c.status === 'disetujui' ? ' · +' : ' · kurang ') + rp(c.selisih) : '') + '</b><span class="gk-mk-tag ' + st[1] + '">' + esc(st[0]) + '</span></div>' +
        '<small>' + esc(jenis) + '</small><p>' + (c.nama_murid ? '<b>' + esc(c.nama_murid) + '</b>. ' : '') + esc(c.alasan) + '</p>' + (c.jawaban ? '<p><b>Jawaban:</b> ' + esc(c.jawaban) + '</p>' : '') +
        fotoBukti(TAMBAH.bukti.filter(function (b) { return b.koreksi_id === c.id; }))));
    });
    if (f === 'depan') return;
    var aksi = el('div', 'gk-mk-aksi', '<p>Ada yang belum sesuai?</p>');
    var buka = el('button', 'gk-mk-item', '<span><b>Ajukan koreksi</b><small>Nominal kurang atau data belum tepat</small></span><i aria-hidden="true">›</i>');
    buka.type = 'button';
    buka.addEventListener('click', function () { if (bolehKirim()) bukaKoreksi(p, k); });
    aksi.appendChild(buka); k.appendChild(aksi);
    kembaliDana(aksi, p);
  }
  function bukaKoreksi(p, kartu) {
    var lunas = !!(p.bayar && p.bayar.status === 'lunas'), dlg = lembar('Ajukan koreksi mukafaah', p.periode + ' · ' + p.gelombang,
      '<label>Bagian yang belum sesuai<select name="kategori">' + KATEGORI.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') + '</select></label>' +
      '<label data-murid>Nama lengkap murid<input name="murid" maxlength="120" autocomplete="off" placeholder="contoh: Fulanah binti Fulan"></label>' +
      '<label data-nominal><span data-lb-selisih></span><span class="gk-rp"><i aria-hidden="true">Rp</i><input name="selisih" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="contoh: 200000"></span></label>' +
      '<p class="gk-mk-jumlah" data-jumlah role="status"></p>' +
      '<label><span data-lb-alasan></span><textarea name="alasan" rows="3" maxlength="600" placeholder="contoh: Kelas Platinum, peserta lanjut, mulai 12 Desember"></textarea></label>' +
      '<p class="gk-ket">' + (p.bayar && p.bayar.status === 'lunas' ? 'Periode ini sudah ditransfer. Bila memang kurang, Finance mentransfer selisihnya dan buktinya tampil di kartu ini.' : 'Periode ini belum ditransfer. Bila disetujui, nominalnya langsung masuk total periode ini.') + '</p>',
      'Kirim ke Finance', function (form) {
        var n = angka(form), kurang = form.kategori.value === 'murid_kurang', murid = form.murid.value.trim();
        if (kurang && murid.length < 3) throw new Error('Tulis nama lengkap muridnya dulu, ya.');
        if (kurang && (p.rincian || []).some(function (r) { return String(r.nama || '').trim().toLowerCase() === murid.toLowerCase(); })) throw new Error(murid + ' sudah tercantum di periode ini. Bila tarifnya keliru, pilih "Tarif atau jenis peserta keliru".');
        if (kurang && !(n > 0)) throw new Error('Isi berapa yang harus dibayar untuk murid ini.');
        if (!kurang && form.alasan.value.trim().length < 5) throw new Error('Tuliskan penjelasannya dulu, ya.');
        return rpc('guru_koreksi_ajukan', { p_periode: p.periode, p_gel: p.gelombang, p_kategori: form.kategori.value, p_selisih: n > 0 ? n : null, p_alasan: form.alasan.value.trim(), p_nama: kurang ? murid : null })
          .then(function () { toast('Koreksi terkirim ke Finance. Jazakumullahu khairan.'); muatGajiTambahan().then(function () { var t = kartu.closest('.gk-mk-wadah'); if (t) gambarMukafaah(t); }); });
      });
    /* Total langsung terlihat saat nominal diketik; kolom nama hanya untuk murid yang belum tercantum. */
    var f = dlg.querySelector('form');
    function angka(form) { return parseInt(form.selisih.value.trim().replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''), 10); } /* "200.000,00" terbaca 200000 */
    function segarkan() {
      var kurang = f.kategori.value === 'murid_kurang', n = angka(f), belum = f.kategori.value === 'belum_masuk';
      f.querySelector('[data-murid]').hidden = !kurang; f.querySelector('[data-nominal]').hidden = belum;
      f.querySelector('[data-lb-selisih]').textContent = kurang ? 'Berapa yang harus dibayar untuk murid ini' : 'Perkiraan kekurangan (boleh dikosongkan)';
      f.querySelector('[data-lb-alasan]').textContent = kurang ? 'Keterangan (boleh dikosongkan)' : 'Penjelasan';
      f.querySelector('[data-jumlah]').innerHTML = belum || !(n > 0) ? '' : lunas ? 'Kekurangan yang akan ditransfer: <b>' + rp(n) + '</b>'
        : 'Total sekarang ' + rp(p.total) + ' + ' + rp(n) + ' = <b>' + rp((p.total || 0) + n) + '</b>';
    }
    f.addEventListener('input', segarkan); f.addEventListener('change', segarkan); segarkan();
  }

  /* ---------- Pengembalian kelebihan transfer ---------- */
  /* Rekening resmi: sama dengan rekening bank di halaman pembayaran.html. Ubah di dua tempat bila berganti. */
  var REK_KEMBALI = [['BSI', '7103439840'], ['BCA Syariah', '0552004772'], ['Mandiri', '1370022421529'], ['CIMB Niaga', '763163454100'], ['BRI', '307001011600508']];
  var REK_NAMA = 'Abdul Aziez';
  function kembaliDana(aksi, p) {
    var k = aksi.parentNode;
    if (!TAMBAH.kembali) return; /* fitur belum dipasang di database */
    var sama = function (x) { return x.periode === p.periode && String(x.gelombang).toUpperCase() === String(p.gelombang).toUpperCase(); };
    TAMBAH.kembali.filter(sama).forEach(function (r) {
      var st = r.status === 'diterima' ? ['Sudah diterima', 'lunas'] : (r.status === 'ditolak' ? ['Belum cocok', 'depan'] : ['Sedang dicek Finance', 'jadwal']);
      k.insertBefore(el('div', 'gk-mk-koreksi', '<div class="gk-mk-koreksi-atas"><b>Pengembalian ' + rp(r.jumlah) + '</b><span class="gk-mk-tag ' + st[1] + '">' + st[0] + '</span></div>' +
        '<p>' + esc(r.alasan) + '</p>' + (r.jawaban ? '<p><b>Jawaban:</b> ' + esc(r.jawaban) + '</p>' : '') + fotoBukti([r])), aksi);
    });
    var t = el('button', 'gk-mk-item', '<span><b>Kembalikan kelebihan dana</b><small>Jika yang diterima lebih dari seharusnya</small></span><i aria-hidden="true">›</i>'); t.type = 'button';
    t.addEventListener('click', function () {
      if (LIHAT && !(window.MTO_TRIAL && window.MTO_TRIAL.aktif())) { toast('Mode lihat: pengembalian hanya bisa dikirim oleh pengajarnya sendiri.'); return; }
      bukaKembali(p, k);
    });
    aksi.appendChild(t);
  }
  function bukaKembali(p, kartu) {
    var dlg = el('dialog', 'gk-panel');
    dlg.setAttribute('aria-label', 'Kembalikan kelebihan dana');
    dlg.innerHTML = '<form class="gk-panel-isi"><div class="gk-panel-kepala"><div class="gk-nama"><b>Kembalikan kelebihan dana</b><span>' + esc(p.periode + ' · ' + p.gelombang) + '</span></div>' +
      '<button type="button" class="gk-tutup" aria-label="Tutup">×</button></div><div class="gk-form-edit">' +
      '<p class="gk-ket">Jazakumullahu khairan atas amanahnya. Jika mukafaah yang diterima melebihi yang seharusnya, silakan kembalikan selisihnya lewat dua langkah berikut.</p>' +
      '<p class="gk-judul-kecil">1. Transfer ke salah satu rekening resmi a.n. ' + esc(REK_NAMA) + '</p><div class="gk-rek">' +
      REK_KEMBALI.map(function (r) { return '<div><span><small>' + esc(r[0]) + '</small><b>' + esc(r[1]) + '</b></span><button type="button" class="gk-tbl" data-salin="' + esc(r[1]) + '">Salin</button></div>'; }).join('') + '</div>' +
      '<p class="gk-judul-kecil">2. Konfirmasi ke Finance</p>' +
      '<label>Jumlah yang dikembalikan (Rp)<input name="jumlah" inputmode="numeric" required maxlength="12" placeholder="contoh: 120000"></label>' +
      '<label>Keterangan<textarea name="alasan" rows="3" required minlength="5" maxlength="600" placeholder="contoh: Ananda Fulanah sudah pindah pengajar, tetapi masih terhitung"></textarea></label>' +
      '<label>Foto atau PDF bukti transfer (maksimal 6 MB)<input type="file" name="bukti" required accept="image/jpeg,image/png,image/webp,application/pdf"></label>' +
      '<p class="gk-salah" role="alert" hidden></p><button type="submit" class="mr-btn">Kirim ke Finance</button></div></form>';
    var f = dlg.querySelector('form'), salah = f.querySelector('.gk-salah'), kirim = f.querySelector('[type="submit"]');
    function galat(t) { salah.textContent = t; salah.hidden = !t; }
    function tutup() { dlg.close(); dlg.remove(); }
    dlg.querySelector('.gk-tutup').addEventListener('click', tutup);
    dlg.addEventListener('close', function () { if (dlg.parentNode) dlg.remove(); });
    f.querySelectorAll('[data-salin]').forEach(function (b) {
      b.addEventListener('click', function () {
        Promise.resolve(navigator.clipboard && navigator.clipboard.writeText(b.dataset.salin))
          .then(function () { toast(navigator.clipboard ? 'Nomor rekening disalin' : 'Tekan lama nomornya untuk menyalin'); })
          .catch(function () { toast('Salin gagal. Tekan lama nomor rekening.', true); });
      });
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); galat('');
      var n = parseInt(f.jumlah.value.trim().replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''), 10), file = f.bukti.files[0];
      if (!(n > 0 && n <= 20000000)) { galat('Isi jumlah yang benar.'); return; }
      if (!file) { galat('Pilih bukti transfer.'); return; }
      if (file.size > 6291456) { galat('Berkas lebih dari 6 MB.'); return; }
      var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[file.type];
      if (!ext) { galat('Hanya foto (JPG, PNG, WEBP) atau PDF.'); return; }
      kirim.disabled = true; kirim.textContent = 'Mengirim…';
      var trial = window.MTO_TRIAL && window.MTO_TRIAL.aktif();
      var email = String((DATA.guru && DATA.guru.email) || '').toLowerCase();
      var path = 'kembali/' + email + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
      sb.storage.from('bukti-gaji').upload(path, file, { contentType: file.type }).then(function (r) {
        if (r.error) throw new Error('Bukti gagal diunggah: ' + r.error.message);
        return rpc('guru_kembali_ajukan', { p_periode: p.periode, p_gel: p.gelombang, p_jumlah: n, p_alasan: f.alasan.value, p_path: path });
      }).then(function () {
        tutup(); toast(trial ? 'Uji coba: TIDAK terkirim.' : 'Terkirim. Finance akan mengecek uang masuk.');
        return muatGajiTambahan().then(function () { var t = kartu.closest('.gk-mk-wadah'); if (t) gambarMukafaah(t); });
      }).catch(function (er) { kirim.disabled = false; kirim.textContent = 'Kirim ke Finance'; if (dlg.isConnected) galat(er.message); else toast(er.message, true); });
    });
    document.body.appendChild(dlg);
    dlg.showModal();
  }
  function kartuPeriode(p, f) {
    var lb = labelBayar(p, f);
    var k = el('section', 'gk-mk-kartu gk-mk-' + f);
    k.innerHTML = '<div class="gk-mk-kepala"><div><b>' + esc(p.periode) + ' · ' + esc(p.gelombang) + '</b><small>' + esc(tgl(p.mulai)) + ' – ' + esc(tgl(p.berakhir)) + ' · cair ' + esc(tgl(p.cair)) + '</small></div>' +
      '<span class="gk-mk-tag ' + lb[1] + '">' + esc(lb[0]) + '</span></div>';
    (p.rincian || []).forEach(function (r) {
      k.appendChild(el('div', 'gk-mk-baris', '<div><span>' + esc(namaRapi(r.nama)) + '</span><small>' + esc(kelasLabel(r.kelas) + ' · ' + (r.jadwal === 'weekend' ? 'Weekend' : 'Weekday') + ' · ' + (r.tipe === 'PB' ? 'Peserta baru' : 'Peserta lanjut')) + '</small></div><b>' + rp(r.tarif) + '</b>'));
    });
    /* Koreksi yang sudah disetujui Finance: bagian dari total periode ini. */
    (p.koreksi || []).forEach(function (c) {
      var jenis = (KATEGORI.filter(function (x) { return x[0] === c.kategori; })[0] || ['', 'Lainnya'])[1];
      k.appendChild(el('div', 'gk-mk-baris', '<div><span>' + esc(c.murid ? namaRapi(c.murid) : 'Koreksi disetujui') + '</span><small>' + esc((c.murid ? 'Koreksi disetujui · ' : '') + jenis) + '</small></div><b>+' + rp(c.jumlah) + '</b>'));
    });
    k.appendChild(el('div', 'gk-mk-total', '<span>Total' + (f === 'selesai' ? '' : ' (estimasi)') + '</span><b>' + rp(p.total) + '</b>'));
    if (f !== 'depan' && window.MTO_INVOICE) {
      var iv = el('button', 'gk-mk-item gk-mk-invoice', '<span><b>Invoice</b><small>Lihat, cetak, atau simpan PDF</small></span><i aria-hidden="true">›</i>'); iv.type = 'button';
      iv.addEventListener('click', function () {
        window.MTO_INVOICE(p, { nama: (DATA.guru && DATA.guru.nama) || '', email: (DATA.guru && DATA.guru.email) || '' }, {
          selesai: f === 'selesai',
          /* Koreksi yang ditransfer terpisah setelah periodenya dibayar, dan kelebihan yang sudah dikembalikan. */
          susulan: TAMBAH ? TAMBAH.koreksi.filter(function (c) { return c.status === 'dibayar' && c.selisih && c.periode === p.periode && String(c.gelombang).toUpperCase() === String(p.gelombang).toUpperCase(); }) : [],
          kembali: TAMBAH ? (TAMBAH.kembali || []).filter(function (r) { return r.status === 'diterima' && r.periode === p.periode && String(r.gelombang).toUpperCase() === String(p.gelombang).toUpperCase(); }) : [],
          jenisKoreksi: function (kode) { return (KATEGORI.filter(function (x) { return x[0] === kode; })[0] || ['', 'Lainnya'])[1]; },
          /* Latihan: pilihannya dicatat Mode Latihan (tidak sampai ke database), menu cetak tidak dibuka. */
          cetak: function (q) { var T = window.MTO_TRIAL; if (!(T && T.latihan && T.latihan())) return true; rpc('guru_invoice_cetak', { p_periode: q.periode }); return false; }
        });
      });
      k.appendChild(iv);
    }
    tambahanPeriode(k, p, f);
    return k;
  }
  function gambarMukafaah(tempat) {
    var d = MK || { periode: [], tarif: [] };
    tempat.innerHTML = ''; tempat.className = 'gk-mk-wadah';
    var skemaTeks = d.skema === 'baru' ? 'Skema fee baru' : (d.skema === 'lama' ? 'Skema fee lama' : 'Skema fee belum ditetapkan');
    var urut = function (a, b) { return a.mulai < b.mulai ? 1 : -1; };
    var jalan = [], depan = [], tunggu = [], riwayat = [];
    d.periode.slice().sort(urut).forEach(function (p) {
      var f = fase(p), lunas = p.bayar && p.bayar.status === 'lunas';
      if (f === 'jalan') jalan.push(p); else if (f === 'depan') depan.push(p); else if (lunas) riwayat.push(p); else tunggu.push(p);
    });
    /* Satu sorotan: periode yang sedang berjalan; bila tidak ada, periode terdekat yang akan datang. */
    var sorot = jalan[0] || depan[depan.length - 1] || null;
    var hero = el('section', 'gk-mk-hero');
    var sisa = tunggu.reduce(function (a, p) { return a + (p.total || 0); }, 0);
    if (sorot) {
      var fs = fase(sorot);
      hero.innerHTML = '<div><span class="gk-mk-skema">' + esc(skemaTeks) + '</span>' +
        '<small>' + (fs === 'jalan' ? 'Periode berjalan' : 'Periode berikutnya') + ' · ' + esc(sorot.periode) + ' · ' + esc(sorot.gelombang) + ' (estimasi)</small>' +
        '<b>' + rp(sorot.total) + '</b>' +
        '<small>' + (sorot.rincian || []).length + ' murid · cair ' + esc(tgl(sorot.cair, true)) + '</small></div>' +
        (tunggu.length ? '<div class="gk-mk-sisa"><small>Menunggu pembayaran</small><b>' + rp(sisa) + '</b><small>' + tunggu.length + ' periode sudah selesai</small></div>' : '');
    } else if (tunggu.length) {
      hero.innerHTML = '<div><span class="gk-mk-skema">' + esc(skemaTeks) + '</span><small>Menunggu pembayaran</small><b>' + rp(sisa) + '</b><small>' + tunggu.length + ' periode sudah selesai</small></div>';
    } else if (riwayat.length) {
      hero.innerHTML = '<div><span class="gk-mk-skema">' + esc(skemaTeks) + '</span><small>Tidak ada periode berjalan. Semua periode sebelumnya sudah dibayar.</small></div>';
    } else {
      hero.innerHTML = '<div><span class="gk-mk-skema">' + esc(skemaTeks) + '</span><small>Belum ada murid yang tercatat, jadi belum ada mukafaah yang dihitung.</small></div>';
    }
    tempat.appendChild(hero);
    if (!TAMBAH) tempat.appendChild(el('p', 'gk-ket', 'Bukti transfer dan koreksi gagal dimuat. Koreksi yang sudah terkirim tetap tersimpan; muat ulang halaman untuk melihatnya.'));
    [['Sedang berjalan', jalan, 'jalan'], ['Akan datang', depan, 'depan'], ['Menunggu pembayaran', tunggu, 'selesai'], ['Sudah dibayar', riwayat, 'selesai']].forEach(function (g) {
      if (!g[1].length) return;
      var sec = el('div', 'gk-mk-grup', '<h3>' + g[0] + '</h3>');
      var gr = el('div', 'gk-mk-grid');
      g[1].forEach(function (p) { gr.appendChild(kartuPeriode(p, g[2])); });
      sec.appendChild(gr); tempat.appendChild(sec);
    });
    var tb = el('details', 'gk-mk-tarif');
    var baris = (d.tarif || []).map(function (t) {
      return '<div class="gk-mk-baris"><div><span>' + esc(kelasLabel(t.kelas)) + ' · ' + (t.jadwal === 'weekend' ? 'Weekend' : 'Weekday') + '</span><small>' + (t.tipe === 'PB' ? 'Peserta baru' : 'Peserta lanjut') + '</small></div><b>' + rp(t.tarif) + '</b></div>';
    }).join('');
    tb.innerHTML = '<summary>Tarif per murid per periode (' + esc(skemaTeks.toLowerCase()) + ')</summary>' + baris;
    tempat.appendChild(tb);
    var kotakRapat = el('div', 'gk-mk-grup'); tempat.appendChild(kotakRapat); muatRapat(kotakRapat);
    tempat.appendChild(el('p', 'gk-ket', 'Mukafaah dihitung per murid per periode, dibayarkan sehari setelah periode berakhir. Angka ini belum termasuk bonus kehadiran rapat dan bonus testimoni yang dicatat Pembina. Tipe murid baru atau lanjut dan hasil akhir dikonfirmasi Pembina; bila ada yang keliru, ajukan koreksi dari kartu periodenya.'));
  }

  /* Rapat pengajar yang sudah disetujui Pembina: kehadiran, bonus, dan poin evaluasi. */
  function muatRapat(tempat) {
    sb.rpc('guru_rapat', LIHAT ? { p_lihat: LIHAT } : {}).then(function (r) {
      if (!r || r.error || !r.data || !r.data.length) return;
      tempat.appendChild(el('h3', '', 'Rapat pengajar'));
      r.data.forEach(function (x) {
        var d = el('details', 'gk-mk-tarif');
        var s = el('summary'); s.textContent = new Date(x.tanggal + 'T00:00:00Z').toLocaleDateString('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + x.gelombang + ' · ' +
          (x.hadir ? 'Hadir, ' + rp(x.tarif) + (x.dibayar_tgl ? ' (sudah dibayar)' : ' (belum dibayar)') : 'Tidak tercatat hadir');
        var p = el('p'); p.style.whiteSpace = 'pre-wrap'; p.textContent = x.evaluasi || 'Tidak ada catatan evaluasi.';
        d.appendChild(s); d.appendChild(p); tempat.appendChild(d);
      });
    });
  }

  function init(client, opsi) {
    sb = client; LIHAT = (opsi && opsi.lihat) || '';
    wadah = document.getElementById('gkApp');
    if (!wadah) return;
    if (!wadah.dataset.ikat) {
      wadah.dataset.ikat = '1';
      /* Akun lihat-saja: tombol tampil seperti milik pengajar, tetapi ditahan saat ditekan. */
      wadah.addEventListener('click', function (e) {
        if (!document.body.classList.contains('gk-baca') || (window.MTO_TRIAL && window.MTO_TRIAL.aktif())) return;
        if (!e.target.closest('[data-aksi="absen"], [data-aksi="lapor"], [data-aksi="edit"], [data-aksi="waktu"], [data-aksi="hubungi"], [data-aksi="fee"], [data-aksi="sertifikat"], .gk-tulis')) return;
        e.stopPropagation(); e.preventDefault();
        toast('Mode lihat: tombol ini hanya bisa ditekan oleh pengajarnya sendiri.');
      }, true);
      wadah.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('[data-latih-sertifikat]')) { window.MTO_CONTOH.mulai('sertifikat'); return; }
        if (e.target.closest && e.target.closest('[data-konfirmasi]')) { bukaKonfirmasi(); return; }
        if (e.target.closest && e.target.closest('[data-latih-konfirmasi]')) { window.MTO_CONTOH.mulai('konfirmasi'); return; }
        var t = e.target.closest && e.target.closest('[data-tab]');
        if (t) { TAB = t.getAttribute('data-tab'); render(); return; }
        var lm = e.target.closest && e.target.closest('[data-aksi="lama"]');
        if (lm) { LAMA_BUKA = !LAMA_BUKA; render(); return; }
        var a = e.target.closest && e.target.closest('[data-aksi="absen"]');
        if (a && !a.disabled) bukaAbsen();
      });
      wadah.addEventListener('input', function (e) {
        if (!e.target.classList.contains('gk-cari')) return;
        CARI = e.target.value; var pos = e.target.selectionStart;
        render();
        var c = wadah.querySelector('.gk-cari'); if (c) { c.focus(); try { c.setSelectionRange(pos, pos); } catch (er) { /* abaikan */ } }
      });
    }
    muat();
  }

  window.MTO_GURU_KELAS = { init: init, muat: function () { muat(); } };
})();
