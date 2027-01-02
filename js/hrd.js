/* Panel HRD: stok guru, daftar pelamar, dan tahap seleksi menurut SOP Koordinator Pengajar.
 * Data diambil lewat fungsi hrd_* di database (memeriksa email login).
 * Bila fungsi tahap belum terpasang, halaman tetap jalan dengan status lamaran saja.
 * Semua teks dimasukkan dengan textContent.
 */
(function () {
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var LINK_LOWONGAN = 'https://mahkotatahfizh.com/lowongan#pengajar';

  var $ = function (id) { return document.getElementById(id); };
  var LABEL_JENIS = { pengajar_1: 'Pengajar · F1', pengajar_2: 'Pengajar · F2', koordinator: 'Koordinator', deal_maker: 'Deal Maker' };
  var LABEL_STATUS = { diproses: 'Sedang diproses', dicek: 'Sedang dicek', tahap2: 'Tahap 2', interview: 'Interview', diterima: 'Diterima', tidak_lolos: 'Belum lolos' };

  // hari = batas waktu menurut SOP Koordinator Pengajar; kerja = apa yang dilakukan di tahap itu.
  var TAHAP = [
    { k: 'seleksi', n: 'Seleksi data & audio', s: 'Seleksi', hari: 3, kerja: 'Periksa audio bacaan, cara mengajar, dan kesediaan mengajar malam.' },
    { k: 'sop', n: 'Persetujuan SOP', s: 'SOP', hari: 5, kerja: 'Kirim SOP Pengajar. Tunggu jawaban setuju tertulis.' },
    { k: 'kontrak', n: 'Formulir kerja sama', s: 'Kontrak', hari: 2, kerja: 'Calon mengisi data diri, rekening, dan pernyataan kerja sama.' },
    { k: 'tes_tulis', n: 'Tes tertulis', s: 'Tes tulis', hari: 3, kerja: 'Soal berbentuk kasus dari SOP Pengajar.' },
    { k: 'tes_lisan', n: 'Tes lisan', s: 'Tes lisan', hari: 3, kerja: 'Calon menjelaskan tugas pengajar dengan bahasanya sendiri.' },
    { k: 'trial', n: 'Trial dengan peserta settingan', s: 'Trial', hari: 7, kerja: 'Satu pekan mengajar peserta settingan, boleh diperpanjang satu pekan.' },
    { k: 'evaluasi', n: 'Evaluasi trial', s: 'Evaluasi', hari: 3, kerja: 'Putuskan lulus atau tidak, sampaikan secara tertulis.' }
  ];
  var AKHIR = { lulus: 'Lulus, belum masuk daftar guru', guru: 'Sudah jadi guru', tidak_lolos: 'Belum lolos', mundur: 'Mundur' };
  var HARI_LAIN = 7;   // posisi selain pengajar: halaman lowongan menjanjikan kabar dalam 7 hari
  var NILAI = [['makhraj', 'Makhraj'], ['tajwid', 'Tajwid'], ['mengajar', 'Cara mengajar dan mengoreksi'], ['adab', 'Adab dan komunikasi']];
  var ALASAN = ['Bacaan belum memenuhi', 'Cara mengajar belum memenuhi', 'Tidak bisa mengajar malam', 'Tidak setuju SOP', 'Tidak membalas sampai batas waktu', 'Lainnya'];
  var LIHAT = [['tindakan', 'Perlu tindakan'], ['proses', 'Proses'], ['lulus', 'Lulus'], ['ditolak', 'Ditolak'], ['semua', 'Semua']];

  var semua = [], proses = null, stok = null, sb = null, pesanTimer = null, terakhir = null, ditolak = false;
  var lihat = 'tindakan', saringTahap = '', batas = 40, dibuka = null;
  var isian = null;   // penilaian dan catatan yang sedang diisi di detail, ikut disimpan saat pindah tahap

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function tombol(cls, teks, fn) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', fn); return b; }
  // Pesan sukses hilang sendiri setelah 5 detik; pesan error tetap tampil.
  function pesan(t, buruk) {
    var p = $('hrdPesan');
    clearTimeout(pesanTimer);
    p.textContent = t || ''; p.className = 'pesan' + (buruk ? ' bad' : '');
    if (t && !buruk) pesanTimer = setTimeout(function () { p.textContent = ''; }, 5000);
  }
  function tgl(s) { return s ? new Date(s).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB' : '-'; }
  function tglPendek(s) { return s ? new Date(s).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }) : '-'; }
  function jam(d) { return d.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }) + ' WIB'; }

  /* ---------- Data turunan ---------- */
  function pengajar(x) { return x.jenis === 'pengajar_1' || x.jenis === 'pengajar_2'; }
  function catatanProses(x) { return (proses && proses[x.id]) || null; }
  function tahapDari(x) {
    var p = catatanProses(x);
    // Status bisa diubah di luar tahap (penolakan otomatis, halaman lama): status akhir selalu menang.
    if (x.status === 'tidak_lolos') return p && p.tahap === 'mundur' ? 'mundur' : 'tidak_lolos';
    if (x.status === 'diterima') return p && p.tahap === 'guru' ? 'guru' : 'lulus';
    if (p && !AKHIR[p.tahap]) return p.tahap;
    return x.status === 'interview' ? 'tes_lisan' : 'seleksi';
  }
  function infoTahap(k) { for (var i = 0; i < TAHAP.length; i++) if (TAHAP[i].k === k) return TAHAP[i]; return null; }
  function namaTahap(x) {
    var k = tahapDari(x), t = infoTahap(k);
    if (!pengajar(x)) return LABEL_STATUS[x.status] || x.status;
    return t ? (proses ? t.s : LABEL_STATUS[x.status]) : AKHIR[k];
  }
  function berjalan(x) { return x.status !== 'tidak_lolos' && x.status !== 'diterima'; }
  function sejak(x) {
    var p = catatanProses(x);
    return (p && p.tahap_sejak) || x.status_diubah_at || x.dibuat_at;
  }
  function umur(x) { return Math.max(0, Math.floor((Date.now() - new Date(sejak(x))) / 86400000)); }
  function batasHari(x) { var t = pengajar(x) && infoTahap(tahapDari(x)); return t ? t.hari : HARI_LAIN; }
  function telat(x) { return berjalan(x) && umur(x) > batasHari(x); }
  function jk(x) { var j = String((x.data || {})['Jenis Kelamin'] || '').toUpperCase(); return j === 'IKHWAN' || j === 'AKHWAT' ? j : ''; }
  function judulKasus(s) { return s ? s.charAt(0) + s.slice(1).toLowerCase() : ''; }

  function nomorWa(wa) {
    var d = String(wa || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.charAt(0) === '0') return '62' + d.slice(1);
    if (d.charAt(0) === '8') return '62' + d;
    return d;
  }
  function pesanWa(x) {
    var sapa = jk(x) === 'IKHWAN' ? 'Ustadz ' : jk(x) === 'AKHWAT' ? 'Ustadzah ' : '';
    var isi = {
      seleksi: x.tahap2_at ? 'Berkas Antum sedang kami periksa. Mohon pastikan rekaman bacaan sudah dikirim ke nomor ini.'
        : 'Terima kasih sudah mendaftar. Mohon kirimkan rekaman bacaan dan rekaman saat menjelaskan tajwid.',
      sop: 'Alhamdulillah, Antum lolos seleksi bacaan. Berikut SOP Pengajar kami. Mohon dibaca dan dijawab paling lambat 3 hari.',
      kontrak: 'Terima kasih sudah menyetujui SOP. Mohon lengkapi formulir kerja sama paling lambat 2 hari.',
      tes_tulis: 'Tahap berikutnya adalah tes tertulis. Kapan Antum bisa mengerjakannya?',
      tes_lisan: 'Tahap berikutnya adalah tes lisan. Mohon kabarkan waktu yang Antum bisa.',
      trial: 'Antum masuk masa trial satu pekan dengan peserta latihan. Berikut jadwalnya:',
      evaluasi: 'Masa trial Antum sudah selesai. Hasil evaluasinya:',
      lulus: 'Alhamdulillah, Antum dinyatakan lulus. Kami akan mendaftarkan Antum sebagai pengajar.'
    }[tahapDari(x)];
    return 'Assalamu\'alaikum, ' + sapa + (x.nama || '') + '. Kami dari Rekrutmen Mahkota Tahfizh Online. ' + (pengajar(x) && isi ? isi : '');
  }
  function tautanWa(x, teks, cls) {
    var d = nomorWa(x.wa);
    if (!d) return null;
    var a = el('a', cls, teks);
    a.href = 'https://wa.me/' + d + '?text=' + encodeURIComponent(pesanWa(x)); a.target = '_blank'; a.rel = 'noopener';
    return a;
  }

  /* ---------- Muat ---------- */
  function muat(cb) {
    var s = document.createElement('script');
    s.src = SUPABASE_JS;
    s.onload = function () { sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); window.MTO_SB = sb; document.dispatchEvent(new CustomEvent('mto-sb')); if (window.MTO_PINDAH_AKUN) window.MTO_PINDAH_AKUN(sb); cb(); };
    s.onerror = function () { pesan('Tidak dapat memuat layanan. Periksa koneksi lalu muat ulang halaman.', true); };
    document.head.appendChild(s);
  }

  // getSession memperbarui token yang kedaluwarsa, supaya tab yang lama di latar belakang tidak mendapat 401.
  function ambilSemua() {
    return sb.auth.getSession().then(function (s) {
      if (!s.data || !s.data.session) return [{ error: { message: 'Sesi login berakhir. Silakan masuk lagi.' } }];
      return Promise.all([
        sb.rpc('hrd_daftar_lamaran', { p_jenis: null }),
        sb.rpc('hrd_proses_daftar'),
        sb.rpc('hrd_stok_guru')
      ]);
    });
  }
  function pasang(h) {
    semua = h[0].data || [];
    if (h[1] && !h[1].error && Array.isArray(h[1].data)) { proses = {}; h[1].data.forEach(function (p) { proses[p.lamaran_id] = p; }); }
    stok = h[2] && !h[2].error && h[2].data && h[2].data.tanpa_murid ? h[2].data : stok;
    terakhir = new Date();
  }

  function ambil() {
    ambilSemua().then(function (h) {
      if (h[0].error) {
        var m = h[0].error.message || '';
        if (m.indexOf('Akses khusus HRD') >= 0) { ditolak = true; $('hrdTidakBerhak').hidden = false; return; }
        pesan('Data belum bisa dimuat: ' + m, true);
        return;
      }
      pasang(h);
      $('hrdIsi').hidden = false;
      tampil();
    });
  }
  // Muat ulang tiap 60 detik tanpa mengganggu filter dan detail yang sedang dibuka.
  function segarkan() {
    if (document.hidden || !sb || ditolak) return;
    ambilSemua().then(function (h) {
      if (h[0].error) return;
      var lama = {}; semua.forEach(function (x) { lama[x.id] = true; });
      var baru = (h[0].data || []).filter(function (x) { return !lama[x.id]; }).length;
      pasang(h);
      tampil();
      if (baru) pesan(baru + ' pelamar baru masuk.');
    });
  }

  /* ---------- Stok guru ---------- */
  function gambarStok() {
    var k = $('hrdStok');
    var terbuka = !!k.querySelector('details[open]');
    k.textContent = ''; k.hidden = !stok;
    if (!stok) return;
    var lulus = semua.filter(function (x) { return pengajar(x) && tahapDari(x) === 'lulus'; });
    var jalan = semua.filter(function (x) { return pengajar(x) && berjalan(x); }).length;
    var daftar = stok.tanpa_murid || [];
    // Angka utama hanya dari daftar guru. Yang lulus tapi belum terdaftar ditampilkan terpisah, supaya tidak terhitung dua kali.
    var siap = daftar.length, target = stok.target, kurang = Math.max(0, target - siap);
    function hit(kode) { return daftar.filter(function (g) { return g.jk === kode; }).length; }

    k.appendChild(el('p', 'stok-judul', 'Guru siap, belum punya murid'));
    var baris = el('div', 'stok-angka');
    var angka = el('p', 'stok-besar'); angka.appendChild(el('b', null, String(siap))); angka.appendChild(el('span', null, ' dari target ' + target));
    baris.appendChild(angka);
    baris.appendChild(el('span', 'stok-tanda ' + (kurang ? 'kurang' : 'cukup'), kurang ? 'Iklan harus jalan · kurang ' + kurang : 'Stok cukup'));
    k.appendChild(baris);
    var bar = el('progress', 'stok-bar' + (kurang ? ' kurang' : '')); bar.max = Math.max(1, target); bar.value = Math.min(siap, target); bar.setAttribute('aria-label', 'Stok guru terhadap target');
    k.appendChild(bar);

    var kotak = el('div', 'stok-kotak');
    [['Ikhwan siap', hit('L'), 'L'], ['Akhwat siap', hit('P'), 'P'], ['Calon diproses', jalan], ['Lulus, belum didaftarkan', lulus.length]].forEach(function (d) {
      var c = d[2] ? tombol('stok-buka', null, function () { window.MTO_GURU.buka({ status: 'siap', jk: d[2] }); }) : el('div');
      c.appendChild(el('b', null, String(d[1]))); c.appendChild(el('span', null, d[0] + (d[2] ? ' ›' : ''))); kotak.appendChild(c);
    });
    k.appendChild(kotak);
    k.appendChild(tombol('tbl abu stok-semua', 'Lihat semua guru ›', function () { window.MTO_GURU.buka({ status: 'semua' }); }));

    var d = el('details', 'stok-rinci'); d.open = terbuka;
    d.appendChild(el('summary', null, 'Rincian dan tindakan'));
    var ul = el('ul');
    daftar.forEach(function (g) { ul.appendChild(el('li', null, g.nama + ' · ' + (g.slot_malam ? 'punya slot malam' : g.isi_jadwal ? 'tidak ada slot malam' : 'belum isi jadwal'))); });
    lulus.forEach(function (x) { ul.appendChild(el('li', null, x.nama + ' · lulus, belum masuk daftar guru')); });
    if (!siap && !lulus.length) ul.appendChild(el('li', null, 'Belum ada guru yang menunggu murid.'));
    d.appendChild(ul);
    d.appendChild(el('p', 'kecil', 'Guru yang masih punya slot malam (termasuk yang sudah mengajar): ikhwan ' + stok.malam_ikhwan + ', akhwat ' + stok.malam_akhwat + '. ' + stok.belum_isi_jadwal + ' dari ' + stok.aktif + ' guru belum mengisi jadwal, jadi angka ini bisa lebih rendah dari kenyataan.'));
    var aksi = el('div', 'aksi-baris');
    aksi.appendChild(tombol('tbl abu', 'Salin tautan lowongan', function () {
      (navigator.clipboard ? navigator.clipboard.writeText(LINK_LOWONGAN) : Promise.reject()).then(function () { pesan('Tautan lowongan disalin.'); }, function () { window.prompt('Salin tautan ini:', LINK_LOWONGAN); });
    }));
    if (stok.bisa_ubah_target) aksi.appendChild(tombol('tbl abu', 'Ubah target', function () {
      var v = window.prompt('Target guru siap yang belum punya murid:', String(stok.target));
      if (v == null) return;
      var n = Number(v);
      if (!/^\d{1,3}$/.test(v.trim()) || n > 500) { window.alert('Isi angka 0 sampai 500.'); return; }
      sb.rpc('hrd_target_set', { p_n: n }).then(function (r) {
        if (r.error) { window.alert('Target belum berubah: ' + r.error.message); return; }
        stok.target = n; gambarStok(); pesan('Target diubah menjadi ' + n + '.');
      });
    }));
    d.appendChild(aksi);
    k.appendChild(d);
  }

  /* ---------- Daftar ---------- */
  function masuk(x, kode) {
    if (kode === 'tindakan') return telat(x) || (pengajar(x) && tahapDari(x) === 'lulus' && !!proses);
    if (kode === 'proses') return berjalan(x);
    if (kode === 'lulus') return x.status === 'diterima';
    if (kode === 'ditolak') return x.status === 'tidak_lolos';
    return true;
  }
  function chip(teks, aktif, fn) { var c = tombol('chip', teks, fn); c.setAttribute('aria-pressed', String(aktif)); return c; }

  function tampil() {
    gambarStok();
    var fp = $('filterPosisi').value, fj = $('filterJk').value;
    var qt = $('cariNama').value.trim().toLowerCase(), q = qt.replace(/\D/g, '');
    var cocok = semua.filter(function (x) {
      if (fp === 'pengajar' ? !pengajar(x) : fp && x.jenis !== fp) return false;
      if (fj && jk(x) !== fj) return false;
      if (!qt) return true;
      return (x.nama || '').toLowerCase().indexOf(qt) >= 0 || (!!q && (x.wa || '').indexOf(q) >= 0);
    });

    var seg = $('hrdLihat'); seg.textContent = '';
    LIHAT.forEach(function (v) {
      var n = cocok.filter(function (x) { return masuk(x, v[0]); }).length;
      var b = tombol('seg', null, function () { lihat = v[0]; saringTahap = ''; batas = 40; tampil(); });
      b.setAttribute('aria-pressed', String(lihat === v[0]));
      b.appendChild(el('b', null, String(n))); b.appendChild(el('span', null, v[1]));
      seg.appendChild(b);
    });

    var hasil = cocok.filter(function (x) { return masuk(x, lihat); });
    var chips = $('ringkas'); chips.textContent = ''; chips.hidden = !(lihat === 'proses' && proses);
    if (!chips.hidden) {
      chips.appendChild(chip('Semua tahap', !saringTahap, function () { saringTahap = ''; batas = 40; tampil(); }));
      TAHAP.forEach(function (t) {
        var n = hasil.filter(function (x) { return pengajar(x) && tahapDari(x) === t.k; }).length;
        chips.appendChild(chip(t.s + ' ' + n, saringTahap === t.k, function () { saringTahap = t.k; batas = 40; tampil(); }));
      });
      if (saringTahap) hasil = hasil.filter(function (x) { return pengajar(x) && tahapDari(x) === saringTahap; });
    }
    // Yang paling lama melewati batas ada di atas; daftar lain: terbaru dulu.
    hasil.sort(lihat === 'tindakan' || lihat === 'proses'
      ? function (a, b) { return (umur(b) - batasHari(b)) - (umur(a) - batasHari(a)); }
      : function (a, b) { return new Date(b.dibuat_at) - new Date(a.dibuat_at); });

    var body = $('hrdBody'); body.textContent = '';
    $('hrdKet').textContent = terakhir ? 'Diperbarui ' + jam(terakhir) : '';
    if (!hasil.length) {
      body.appendChild(el('li', 'kosong', lihat === 'tindakan' && !qt ? 'Tidak ada yang melewati batas waktu.' : 'Tidak ada pelamar yang cocok.'));
      return;
    }
    hasil.slice(0, batas).forEach(function (x) { body.appendChild(kartu(x)); });
    if (hasil.length > batas) {
      var li = el('li', 'lagi');
      li.appendChild(tombol('tbl abu', 'Tampilkan ' + Math.min(40, hasil.length - batas) + ' lagi', function () { batas += 40; tampil(); }));
      body.appendChild(li);
    }
  }

  function kartu(x) {
    var li = el('li', 'baris' + (telat(x) ? ' telat' : ''));
    var b = tombol('buka', null, function () { buka(x); });
    var ava = el('span', 'ava', (String(x.nama || '').trim().charAt(0) || '?').toUpperCase()); ava.setAttribute('aria-hidden', 'true');
    var isi = el('span', 'isi');
    isi.appendChild(el('span', 'nama', x.nama));
    isi.appendChild(el('span', 'meta', [LABEL_JENIS[x.jenis] || x.jenis, judulKasus(jk(x)), 'daftar ' + tglPendek(x.dibuat_at)].filter(Boolean).join(' · ')));
    var tanda = el('span', 'tanda');
    tanda.appendChild(el('span', 'status s-' + x.status, namaTahap(x)));
    if (berjalan(x)) tanda.appendChild(el('span', 'umur', umur(x) + ' hari' + (telat(x) ? ' · batas ' + batasHari(x) : '')));
    if (berjalan(x) && pengajar(x) && x.status === 'tahap2') tanda.appendChild(el('span', 'ket-t2', x.tahap2_at ? 'Formulir 2 terisi' : 'Belum isi Formulir 2'));
    isi.appendChild(tanda);
    b.appendChild(ava); b.appendChild(isi);
    li.appendChild(b);
    var a = tautanWa(x, 'WA', 'wa-bulat');
    if (a) { a.setAttribute('aria-label', 'WhatsApp ' + (x.nama || '')); li.appendChild(a); }
    return li;
  }

  /* ---------- Detail ---------- */
  function buka(x) {
    var panel = $('hrdDetail');
    dibuka = x.id;
    $('detailJudul').textContent = x.nama;
    $('detailSub').textContent = [LABEL_JENIS[x.jenis] || x.jenis, judulKasus(jk(x)), 'dikirim ' + tgl(x.dibuat_at)].filter(Boolean).join(' · ');
    var wa = $('detailWa'); wa.textContent = '';
    var tw = tautanWa(x, 'Chat WhatsApp ' + x.wa, 'wa-besar'); if (tw) wa.appendChild(tw);
    var aksi = $('detailAksi'); aksi.textContent = '';
    isian = null;
    if (pengajar(x) && proses) gambarProses(aksi, x); else gambarStatus(aksi, x);
    gambarJawaban(x, !(pengajar(x) && proses), !tw);
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
  }

  function gambarProses(wadah, x) {
    var k = tahapDari(x), t = infoTahap(k), p = catatanProses(x) || {};
    var urut = t ? TAHAP.indexOf(t) : -1;

    var kartuTahap = el('section', 'blok');
    var langkah = el('div', 'langkah'); langkah.setAttribute('aria-hidden', 'true');
    TAHAP.forEach(function (_, i) { langkah.appendChild(el('i', k === 'lulus' || k === 'guru' || i < urut ? 'lewat' : i === urut ? 'kini' : '')); });
    kartuTahap.appendChild(langkah);
    kartuTahap.appendChild(el('h3', null, t ? 'Tahap ' + (urut + 1) + ' dari ' + TAHAP.length + ': ' + t.n : AKHIR[k]));
    if (t) {
      kartuTahap.appendChild(el('p', telat(x) ? 'kecil merah' : 'kecil', 'Sudah ' + umur(x) + ' hari di tahap ini · batas ' + t.hari + ' hari'));
      kartuTahap.appendChild(el('p', 'kecil', t.kerja));
    } else if (p.alasan) kartuTahap.appendChild(el('p', 'kecil', 'Alasan: ' + p.alasan));

    if (t) {
      var lanjut = TAHAP[urut + 1];
      kartuTahap.appendChild(tombol('tbl utama', lanjut ? 'Lanjut ke: ' + lanjut.n : 'Nyatakan LULUS', function () { pindahTahap(x, lanjut ? lanjut.k : 'lulus', null, this); }));
      if (k === 'seleksi' && x.status !== 'tahap2' && !x.tahap2_at) kartuTahap.appendChild(tombol('tbl abu', 'Minta isi Formulir Tahap 2', function () {
        var b = this, a = isian ? isian() : { p_id: x.id };
        if (Object.keys(a).length === 1) ubahStatus(x, 'tahap2', b);
        else simpan(x, a, b, function () { ubahStatus(x, 'tahap2', b); });
      }));
      var baris = el('div', 'aksi-baris');
      var form = el('div', 'form-alasan'); form.hidden = true;
      var sel = el('select'); sel.setAttribute('aria-label', 'Alasan');
      ALASAN.forEach(function (a) { var o = el('option', null, a); o.value = a; sel.appendChild(o); });
      var ket = el('input'); ket.type = 'text'; ket.maxLength = 200; ket.placeholder = 'Keterangan (opsional)'; ket.setAttribute('aria-label', 'Keterangan alasan');
      var akhir = 'tidak_lolos';
      var kirim = tombol('tbl bahaya', 'Simpan', function () { pindahTahap(x, akhir, sel.value + (ket.value.trim() ? ': ' + ket.value.trim() : ''), this); });
      form.appendChild(sel); form.appendChild(ket); form.appendChild(kirim);
      [['tidak_lolos', 'Tidak lolos', 'tbl tipis merah'], ['mundur', 'Calon mundur', 'tbl tipis']].forEach(function (a) {
        baris.appendChild(tombol(a[2], a[1], function () { akhir = a[0]; form.hidden = false; kirim.textContent = 'Simpan: ' + a[1]; sel.focus(); }));
      });
      kartuTahap.appendChild(baris); kartuTahap.appendChild(form);
    } else if (k === 'lulus') {
      kartuTahap.appendChild(el('p', 'kecil', 'Daftarkan lewat link guru (halaman Tim), lalu tekan tombol di bawah supaya tidak terhitung dua kali.'));
      kartuTahap.appendChild(tombol('tbl utama', 'Sudah masuk daftar guru', function () { pindahTahap(x, 'guru', null, this); }));
    }

    var lain = el('label', 'ubah', 'Koreksi tahap');
    var pilih = el('select');
    var kosong = el('option', null, 'Pilih…'); kosong.value = ''; pilih.appendChild(kosong);
    TAHAP.map(function (a) { return [a.k, a.n]; }).concat([['lulus', AKHIR.lulus], ['guru', AKHIR.guru]]).forEach(function (a) {
      if (a[0] === k) return;
      var o = el('option', null, a[1]); o.value = a[0]; pilih.appendChild(o);
    });
    pilih.onchange = function () { if (pilih.value) pindahTahap(x, pilih.value, null, pilih); };
    lain.appendChild(pilih); kartuTahap.appendChild(lain);
    wadah.appendChild(kartuTahap);

    var nilai = {}; Object.keys(p.nilai || {}).forEach(function (n) { nilai[n] = p.nilai[n]; });
    var blokNilai = el('section', 'blok');
    blokNilai.appendChild(el('h3', null, 'Penilaian (1 kurang, 5 sangat baik)'));
    NILAI.forEach(function (n) {
      var r = el('div', 'nilai'); r.setAttribute('role', 'group'); r.setAttribute('aria-label', n[1]);
      r.appendChild(el('span', null, n[1]));
      var tbl = el('div');
      [1, 2, 3, 4, 5].forEach(function (v) {
        var b = tombol(null, String(v), function () {
          nilai[n[0]] = v;
          Array.prototype.forEach.call(tbl.children, function (c, i) { c.setAttribute('aria-pressed', String(i + 1 === v)); });
        });
        b.setAttribute('aria-pressed', String(nilai[n[0]] === v));
        tbl.appendChild(b);
      });
      r.appendChild(tbl); blokNilai.appendChild(r);
    });
    var pj = el('input'); pj.type = 'text'; pj.maxLength = 80; pj.value = p.pj || ''; pj.placeholder = 'Nama penanggung jawab';
    var cat = el('textarea'); cat.rows = 3; cat.maxLength = 2000; cat.value = p.catatan || ''; cat.placeholder = 'Hasil tes, janji, atau hal yang perlu ditindaklanjuti';
    var l1 = el('label', 'isian', 'Penanggung jawab'); l1.appendChild(pj);
    var l2 = el('label', 'isian', 'Catatan'); l2.appendChild(cat);
    blokNilai.appendChild(l1); blokNilai.appendChild(l2);
    blokNilai.appendChild(tombol('tbl abu', 'Simpan penilaian dan catatan', function () {
      var a = isian();
      if (Object.keys(a).length === 1) { pesan('Belum ada yang diubah.'); return; }
      simpan(x, a, this, function () { pesan('Penilaian ' + x.nama + ' disimpan.'); });
    }));
    wadah.appendChild(blokNilai);
    var awal = { nilai: JSON.stringify(nilai), catatan: cat.value, pj: pj.value };
    // Hanya yang diubah yang dikirim, supaya isian HRD lain tidak tertimpa.
    isian = function () {
      var a = { p_id: x.id };
      if (cat.value !== awal.catatan) a.p_catatan = cat.value;
      if (pj.value !== awal.pj) a.p_pj = pj.value;
      if (JSON.stringify(nilai) !== awal.nilai) a.p_nilai = nilai;
      return a;
    };
  }

  // Posisi selain pengajar (atau sebelum tahap terpasang): ubah status lamaran saja.
  function gambarStatus(wadah, x) {
    var l = el('label', 'ubah', 'Status');
    var sel = el('select');
    Object.keys(LABEL_STATUS).forEach(function (k) { var o = el('option', null, LABEL_STATUS[k]); o.value = k; if (k === x.status) o.selected = true; sel.appendChild(o); });
    sel.onchange = function () { ubahStatus(x, sel.value, sel); };
    l.appendChild(sel); wadah.appendChild(l);
  }

  function gambarJawaban(x, terbuka, tanpaWa) {
    var d = $('detailJawaban'); d.open = terbuka;
    var dl = $('detailIsi'); dl.textContent = '';
    function baris(k, v) { dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v == null || v === '' ? '-' : String(v))); }
    function label(k) {
      if (k.indexOf('Penyaring:') !== 0) return k;
      var t = k.toLowerCase();
      return t.indexOf('musik') >= 0 ? 'Kuis 1 (hukum musik)' : t.indexOf('ilmu') >= 0 ? 'Kuis 2 (mengambil ilmu)' : k;
    }
    if (tanpaWa) baris('WhatsApp', x.wa);
    if (x.status_diubah_at) baris('Status diubah', tgl(x.status_diubah_at));
    Object.keys(x.data || {}).forEach(function (k) { baris(label(k), x.data[k]); });
    if (x.tahap2) {
      dl.appendChild(el('dt', 'judul-t2', 'Formulir Tahap 2 · dikirim ' + tgl(x.tahap2_at)));
      dl.appendChild(el('dd', 'judul-t2', 'Berkas dan rekaman dikirim pelamar lewat WhatsApp admin rekrutmen.'));
      Object.keys(x.tahap2).forEach(function (k) { baris(k, x.tahap2[k]); });
    } else if (x.status === 'tahap2') baris('Formulir Tahap 2', 'Belum diisi');
  }

  /* ---------- Simpan ---------- */
  function terkini(x) { return semua.filter(function (y) { return y.id === x.id; })[0] || x; }   // daftar bisa sudah dimuat ulang
  function selesai(x) {
    tampil();
    if ($('hrdDetail').open && dibuka === x.id) buka(terkini(x));
  }
  var LABEL_PUBLIK = { sop: 'interview', kontrak: 'interview', tes_tulis: 'interview', tes_lisan: 'interview', trial: 'interview', evaluasi: 'interview', lulus: 'diterima', guru: 'diterima', tidak_lolos: 'tidak_lolos', mundur: 'tidak_lolos' };

  function pindahTahap(x, tahap, alasan, asal) {
    var nama = AKHIR[tahap] || infoTahap(tahap).n;
    var publik = tahap === 'seleksi' ? (['diproses', 'dicek', 'tahap2'].indexOf(x.status) >= 0 ? x.status : 'diproses') : LABEL_PUBLIK[tahap];
    // Pelamar bisa melihat statusnya sendiri, jadi perubahan yang terlihat olehnya disebut di konfirmasi.
    var teks = 'Pindahkan ' + x.nama + ' ke "' + nama + '"?' + (publik && publik !== x.status ? '\n\nPelamar akan melihat status "' + LABEL_STATUS[publik] + '" di halaman lowongan.' : '');
    if (!window.confirm(teks)) { if (asal.tagName === 'SELECT') asal.value = ''; return; }
    var args = isian ? isian() : { p_id: x.id };
    args.p_tahap = tahap; args.p_alasan = alasan;
    simpan(x, args, asal, function () { pesan(x.nama + ' dipindahkan ke "' + nama + '".'); });
  }
  function simpan(x, args, asal, sesudah) {
    asal.disabled = true;
    sb.rpc('hrd_proses_simpan', args).then(function (r) {
      asal.disabled = false;
      if (r.error) { if (asal.tagName === 'SELECT') asal.value = ''; window.alert('Belum tersimpan: ' + (r.error.message || '')); return; }
      // Mode trial tidak mengirim apa pun, jadi jawabannya kosong: tampilan dibiarkan.
      if (r.data && r.data.proses) {
        var kini = terkini(x);
        proses[x.id] = r.data.proses;
        if (r.data.status !== kini.status) kini.status_diubah_at = x.status_diubah_at = new Date().toISOString();
        kini.status = x.status = r.data.status;
        selesai(x);
      }
      sesudah();
    });
  }
  function ubahStatus(x, status, asal) {
    if (!window.confirm('Ubah status ' + x.nama + ' menjadi "' + LABEL_STATUS[status] + '"?\n\nPelamar bisa langsung melihat status ini di halaman lowongan.')) {
      if (asal.tagName === 'SELECT') asal.value = x.status;
      return;
    }
    asal.disabled = true;
    sb.rpc('hrd_ubah_status', { p_id: x.id, p_status: status }).then(function (r) {
      asal.disabled = false;
      if (r.error) { if (asal.tagName === 'SELECT') asal.value = x.status; window.alert('Status belum berubah: ' + (r.error.message || '')); return; }
      var kini = terkini(x);
      kini.status = x.status = status; kini.status_diubah_at = x.status_diubah_at = new Date().toISOString();
      pesan('Status ' + x.nama + ' diubah menjadi "' + LABEL_STATUS[status] + '".');
      selesai(x);
    });
  }

  function mulai() {
    ['filterPosisi', 'filterJk'].forEach(function (id) { $(id).addEventListener('change', function () { batas = 40; tampil(); }); });
    $('cariNama').addEventListener('input', function () {
      batas = 40;
      if (this.value.trim() && lihat === 'tindakan') lihat = 'semua';   // mencari nama = cari di semua pelamar
      tampil();
    });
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
  window.MTO_HRD_SEGARKAN = segarkan;
  mulai();
})();
