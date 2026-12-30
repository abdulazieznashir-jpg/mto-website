/* Absen dan tugas harian staf admin (Tahap 1).
 * Sumber daftar tugas: Logbook Admin MTO v2 › Task Master (tabel tugas_master).
 * Staf (Idris dan Deal Maker): strip absen di atas setiap halaman admin + halaman #tugas.
 * Owner: tidak absen; halaman #tugas berisi rekap tim per tanggal.
 * Semua data lewat fungsi database: absen_status_saya, absen_masuk, absen_pulang,
 * tugas_saya, tugas_set_status, rekap_tim. */
(function () {
  'use strict';
  var ST = { status: null, tugas: [], tugasHariIni: null, tambahan: [], tertunda: [], lihat: '', tglTugas: '', hariIniTugas: '', bisaUbah: true, catatanUntuk: null, formTambah: false, rekap: null, tanggalRekap: '', buka: {}, menu: null, alasanUntuk: null, sibuk: false, siap: false };
  var LABEL = { 'Done': 'Selesai', 'On Progress': 'Sedang dikerjakan', 'Pending': 'Tertunda', 'Blocked': 'Terhambat', 'Skip': 'Dilewati' };
  var KELAS = { 'Done': 'ok', 'On Progress': 'jalan', 'Pending': 'tunda', 'Blocked': 'hambat', 'Skip': 'lewat' };
  var SIKLUS = [
    ['awal_periode', 'Awal periode'], ['pertengahan_periode', 'Pertengahan periode'], ['akhir_periode', 'Akhir periode'],
    ['mingguan', 'Mingguan'], ['bulanan', 'Bulanan'], ['insidental', 'Insidental']
  ];
  var PERAN = { aftersales: 'After Sales', dealmaker: 'Deal Maker', koordinator: 'Koordinator Pengajar', medsos: 'Media Sosial', hrd: 'HRD', qc: 'Quality Control', lainnya: 'Staf' };
  /* Isian cepat untuk staf yang tugasnya sudah ada di logbook/jobdesk; email tetap diisi Owner */
  var CONTOH_STAF = [
    { label: 'Ustadz Fauzan', nama: 'Fauzan', peran: 'koordinator', kunci: 'Fauzan', ket: 'Koordinator & QC Pengajar' },
    { label: 'Ustadzah Arifah', nama: 'Arifah', peran: 'koordinator', kunci: 'Arifah', ket: 'Koordinator Pengajar' },
    { label: 'Ustadz Harits', nama: 'Harits', peran: 'medsos', kunci: 'Harits', ket: 'Media Sosial' }
  ];
  var JAM = (function () {
    try { return new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }); } catch (e) { return null; }
  })();

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* Waktu dari server bisa membawa 6 angka pecahan detik (…26.774673+00:00); Safari lama gagal membacanya. Potong ke 3 angka. */
  function waktu(iso) {
    if (!iso) return null;
    var d = new Date(String(iso).replace(/(\.\d{3})\d+/, '$1').replace(' ', 'T'));
    return isNaN(d) ? null : d;
  }
  function jam(iso) {
    if (!iso) return '';
    var d = waktu(iso);
    if (!d) return '';
    return (JAM ? JAM.format(d) : d.toTimeString().slice(0, 5)).replace(':', '.');
  }
  function lama(dari, sampai) {
    if (!dari) return '';
    var a = waktu(dari), b = sampai ? waktu(sampai) : new Date();
    if (!a || !b) return '';
    var m = Math.max(0, Math.round((b - a) / 60000));
    if (m < 60) return m + ' mnt';
    return Math.floor(m / 60) + ' j' + (m % 60 ? ' ' + (m % 60) + ' mnt' : '');
  }
  function tglPanjang(ymd) {
    var p = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
    if (!p) return '';
    var d = new Date(Date.UTC(+p[1], +p[2] - 1, +p[3]));
    try { return d.toLocaleDateString('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return ymd; }
  }
  function sb() { return window.MTO_ADMIN && window.MTO_ADMIN.sb; }
  /* Mode "lihat sebagai": Owner switch ke admin lain. Data dibaca atas nama admin itu (owner_lihat_sebagai), tombol aksi mati. */
  var BACA_SAJA = ['absen_status_saya', 'tugas_saya', 'sesi_hari_ini', 'absensi_bulan', 'pengajuan_saya', 'ks_saya'];
  function lihatSebagai() { return (window.MTO_LIHAT_SEBAGAI && window.MTO_LIHAT_SEBAGAI()) || null; }
  function rpc(nama, args) {
    var k = sb();
    if (!k) return Promise.reject(new Error('Belum tersambung ke server'));
    var lihat = lihatSebagai();
    /* Mode trial: aksi dipanggil biasa, lalu ditahan dan disimulasikan oleh js/mode-trial.js. */
    if (lihat && !(BACA_SAJA.indexOf(nama) === -1 && (window.MTO_TRIAL && window.MTO_TRIAL.aktif()))) {
      if (BACA_SAJA.indexOf(nama) === -1) return Promise.reject(new Error('Mode lihat: tombol hanya bisa ditekan oleh admin itu sendiri.'));
      args = { p_email: lihat, p_fungsi: nama, p_args: args || {} };
      nama = 'owner_lihat_sebagai';
    }
    return Promise.resolve(k.rpc(nama, args || {})).then(function (r) {
      if (r && r.error) throw new Error(r.error.message || 'Gagal');
      return r ? r.data : null;
    });
  }
  function adalahOwner() { return !!(window.MTO_ADMIN && window.MTO_ADMIN.peran === 'owner') && !lihatSebagai(); }
  function diHalamanTugas() { return (location.hash || '') === '#tugas'; }
  function pesan(teks, buruk) {
    ST.pesan = teks ? { teks: teks, buruk: !!buruk } : null;
    tampilPesan();
    if (teks && !buruk) setTimeout(function () { if (ST.pesan && ST.pesan.teks === teks) { ST.pesan = null; tampilPesan(); } }, 4000);
  }
  function htmlPesan(id) {
    var p = ST.pesan;
    return '<p class="ts-pesan' + (p && p.buruk ? ' ts-pesan-buruk' : '') + '" id="' + id + '" role="status" aria-live="polite"' + (p ? '' : ' hidden') + '>' + esc(p ? p.teks : '') + '</p>';
  }
  function tampilPesan() {
    ['tsPesan', 'tsPesanStrip', 'tsPesanAju'].forEach(function (id) {
      var el = $(id), p = ST.pesan;
      if (!el) return;
      el.textContent = p ? p.teks : '';
      el.className = 'ts-pesan' + (p && p.buruk ? ' ts-pesan-buruk' : '');
      el.hidden = !p;
    });
  }

  /* ---------- Jadwal dan ketepatan waktu absen ---------- */
  var HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  function durasiTeks(m) {
    m = Math.abs(Math.round(m || 0));
    if (m < 60) return m + ' mnt';
    return Math.floor(m / 60) + ' j' + (m % 60 ? ' ' + (m % 60) + ' mnt' : '');
  }
  function jamTitik(hhmm) { return hhmm ? String(hhmm).replace(':', '.') : ''; }
  function infoMasuk(a) {
    if (!a || a.selisih_masuk == null) return null;
    var m = a.selisih_masuk;
    if (a.kategori_masuk === 'awal') return { teks: 'Lebih awal ' + durasiTeks(m), kelas: 'awal' };
    if (a.kategori_masuk === 'telat') return { teks: 'Terlambat ' + durasiTeks(m), kelas: 'hambat' };
    return { teks: 'Tepat waktu' + (m < 0 ? ' (' + durasiTeks(m) + ' lebih awal)' : (m > 0 ? ' (' + durasiTeks(m) + ' setelah jadwal)' : '')), kelas: 'ok' };
  }
  function infoPulang(a) {
    if (!a || a.selisih_pulang == null) return null;
    var m = a.selisih_pulang;
    if (a.kategori_pulang === 'awal') return { teks: 'Pulang lebih awal ' + durasiTeks(m), kelas: 'tunda' };
    if (a.kategori_pulang === 'lewat') return { teks: 'Lewat ' + durasiTeks(m) + ' dari jadwal pulang', kelas: 'awal' };
    return { teks: 'Pulang tepat waktu', kelas: 'ok' };
  }
  function chip(info) { return info ? '<span class="ts-chip ts-chip-' + info.kelas + '">' + esc(info.teks) + '</span>' : ''; }
  function teksJadwal(j) {
    if (!j || !j.jam_masuk) return adaShift(j) ? 'Hanya shift per hari' : 'Jadwal belum diatur';
    return 'Jadwal ' + jamTitik(j.jam_masuk) + (j.jam_pulang ? '–' + jamTitik(j.jam_pulang) : '') + (adaShift(j) ? ' · ada shift per hari' : '');
  }
  function adaShift(j) { return !!(j && j.per_hari && Object.keys(j.per_hari).length); }
  function teksLibur(arr) {
    return arr && arr.length ? 'libur ' + arr.map(function (x) { return HARI[x]; }).join(', ') : 'tanpa libur rutin';
  }
  /* Menit sejak jadwal masuk pada tanggal itu (WIB). Negatif = belum waktunya. */
  function menitDariJadwal(tanggal, hhmm) {
    if (!tanggal || !hhmm) return null;
    var target = new Date(tanggal + 'T' + String(hhmm).slice(0, 5) + ':00+07:00');
    if (isNaN(target)) return null;
    return Math.round((Date.now() - target) / 60000);
  }
  function tglPendek(ymd) {
    var p = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || '');
    if (!p) return ymd || '';
    try { return new Date(Date.UTC(+p[1], +p[2] - 1, +p[3])).toLocaleDateString('id-ID', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }); }
    catch (e) { return ymd; }
  }
  var KODE_IZIN = { I: 'Izin', S: 'Sakit', C: 'Cuti' };
  var JENIS_AJU = { izin: 'Izin', sakit: 'Sakit', cuti: 'Cuti', koreksi_masuk: 'Koreksi absen masuk', koreksi_pulang: 'Koreksi absen pulang', izin_sesi: 'Izin tidak hadir sesi', izin_telat: 'Izin terlambat', koreksi_sesi: 'Koreksi sesi lupa dimulai' };
  var STATUS_AJU = { menunggu: ['tunda', 'Menunggu'], disetujui: ['ok', 'Disetujui'], ditolak: ['hambat', 'Ditolak'], dibatalkan: ['lewat', 'Dibatalkan'] };
  /* Hari-hari dalam bulan (sampai hari ini) untuk satu staf: hadir / izin / libur / tidak absen. */
  function hariHari(b, s) {
    var out = [], peta = {};
    (s.absen || []).forEach(function (a) { if (a) peta[a.tanggal] = a; });
    var libur = (s.jadwal && s.jadwal.libur_rutin) || [];
    var menunggu = (s.menunggu || []).filter(function (p) { return p.jenis === 'izin' || p.jenis === 'sakit' || p.jenis === 'cuti'; });
    var akhir = b.akhir < b.hari_ini ? b.akhir : b.hari_ini;
    var d = new Date(b.awal + 'T00:00:00Z');
    for (var i = 0; i < 31; i++) {
      var ymd = d.toISOString().slice(0, 10);
      if (ymd > akhir) break;
      if (s.mulai_absen && ymd < s.mulai_absen && !peta[ymd]) { d.setUTCDate(d.getUTCDate() + 1); continue; }
      var tunggu = null;
      for (var k = 0; k < menunggu.length; k++) { if (menunggu[k].tanggal_mulai <= ymd && menunggu[k].tanggal_selesai >= ymd) { tunggu = menunggu[k]; break; } }
      out.push({ tanggal: ymd, absen: peta[ymd] || null, libur: libur.indexOf(d.getUTCDay() || 7) > -1, hariIni: ymd === b.hari_ini, menunggu: tunggu });
      d.setUTCDate(d.getUTCDate() + 1);
    }
    return out;
  }
  function teksBersih(a) {
    if (!a || !a.masuk_at || !a.pulang_at) return '';
    var m = Math.round((Date.parse(a.pulang_at) - Date.parse(a.masuk_at)) / 60000) - ((a.jeda && a.jeda.menit) || 0);
    if (m < 0) m = 0;
    return 'kerja bersih ' + Math.floor(m / 60) + ' jam ' + (m % 60) + ' menit';
  }
  function ringkasJeda(a) {
    var jd = a && a.jeda; if (!jd || (!jd.menit && !jd.aktif)) return '';
    var per = {}; (jd.daftar || []).forEach(function (j) {
      var m = Math.max(0, Math.round(((j.selesai_at ? Date.parse(j.selesai_at) : Date.now()) - Date.parse(j.mulai_at)) / 60000));
      per[j.alasan] = (per[j.alasan] || 0) + m;
    });
    var rinci = Object.keys(per).map(function (k) { return (k === 'selang' ? 'Antar sesi' : ALASAN_JEDA[k] || k) + ' ' + per[k] + 'm'; }).join(', ');
    return (jd.aktif ? '<span class="ts-chip ts-chip-tunda">Sedang jeda (' + esc((ALASAN_JEDA[jd.aktif.alasan] || jd.aktif.alasan).toLowerCase()) + ')</span> ' : '') +
      '<span class="ts-waktu">Jeda ' + (jd.menit || 0) + ' menit' + (rinci ? ' (' + esc(rinci) + ')' : '') + (teksBersih(a) ? ' · ' + teksBersih(a) : '') + '</span>';
  }
  function hadir(a) { return !!(a && a.masuk_at); }
  function kodeIzin(a) { return a && !a.masuk_at && KODE_IZIN[a.kode] ? a.kode : null; }
  function ringkasBulan(hari) {
    var r = { hadir: 0, awal: 0, tepat: 0, telat: 0, tidak: 0, libur: 0, tanpaJadwal: 0, menitTelat: 0, I: 0, S: 0, C: 0, menunggu: 0, lupa: 0, koreksi: 0 };
    hari.forEach(function (x) {
      var a = x.absen;
      if (hadir(a)) {
        r.hadir++;
        if (a.lupa_pulang) r.lupa++;
        if (a.dikoreksi) r.koreksi++;
        var k = a.kategori_masuk;
        if (k === 'awal') r.awal++;
        else if (k === 'telat') { r.telat++; r.menitTelat += a.selisih_masuk || 0; }
        else if (k === 'tepat') r.tepat++;
        else r.tanpaJadwal++;
      } else if (kodeIzin(a)) r[a.kode]++;
      else if (x.menunggu) r.menunggu++;
      else if (x.libur) r.libur++;
      else if (!x.hariIni) r.tidak++;
    });
    return r;
  }
  function daftarHari(hari, bolehKoreksi) {
    if (!hari.length) return '<p class="bd-kosong">Belum ada hari di bulan ini.</p>';
    return '<ul class="ts-hari">' + hari.slice().reverse().map(function (x) {
      var a = x.absen, isi;
      if (hadir(a)) {
        isi = 'Masuk <b>' + esc(jam(a.masuk_at)) + '</b> ' + chip(infoMasuk(a)) +
          (a.pulang_at ? ' · Pulang <b>' + esc(jam(a.pulang_at)) + '</b> ' + chip(infoPulang(a))
            : (a.lupa_pulang ? ' <span class="ts-chip ts-chip-hambat">Lupa absen pulang</span>' : ' · <span class="ts-waktu">belum absen pulang</span>'));
        if (a.selisih_masuk == null) isi += ' <span class="ts-waktu">(jadwal belum diatur)</span>';
        if (ringkasJeda(a)) isi += ' · ' + ringkasJeda(a);
        if (a.dikoreksi) isi += ' <span class="ts-chip ts-chip-kosong">Dikoreksi</span>';
        if (bolehKoreksi && !a.pulang_at && a.lupa_pulang) isi += ' <button type="button" class="ts-tautan ts-tautan-tombol" data-ts-koreksi="koreksi_pulang" data-ts-tgl="' + esc(x.tanggal) + '">Ajukan koreksi jam pulang</button>';
      } else if (kodeIzin(a)) isi = '<span class="ts-chip ts-chip-awal">' + esc(KODE_IZIN[a.kode]) + ' (disetujui)</span>';
      else if (x.menunggu) isi = '<span class="ts-chip ts-chip-tunda">' + esc(JENIS_AJU[x.menunggu.jenis]) + ' menunggu persetujuan</span>';
      else if (x.libur) isi = '<span class="ts-chip ts-chip-lewat">Libur</span>';
      else if (x.hariIni) isi = '<span class="ts-chip ts-chip-kosong">Belum absen</span>';
      else {
        isi = '<span class="ts-chip ts-chip-hambat">Tidak absen</span>';
        if (bolehKoreksi) isi += ' <button type="button" class="ts-tautan ts-tautan-tombol" data-ts-koreksi="koreksi_masuk" data-ts-tgl="' + esc(x.tanggal) + '">Ajukan koreksi</button>';
      }
      return '<li><span class="ts-hari-tgl">' + esc(tglPendek(x.tanggal)) + '</span><span class="ts-hari-isi">' + isi + '</span></li>';
    }).join('') + '</ul>';
  }
  function chipRingkas(r) {
    return '<div class="ts-meta">' +
      '<span class="ts-chip ts-chip-ok">Hadir ' + r.hadir + '</span>' +
      (r.awal ? '<span class="ts-chip ts-chip-awal">Lebih awal ' + r.awal + '</span>' : '') +
      (r.tepat ? '<span class="ts-chip ts-chip-ok">Tepat ' + r.tepat + '</span>' : '') +
      (r.telat ? '<span class="ts-chip ts-chip-hambat">Terlambat ' + r.telat + ' (total ' + esc(durasiTeks(r.menitTelat)) + ')</span>' : '') +
      (r.I ? '<span class="ts-chip ts-chip-awal">Izin ' + r.I + '</span>' : '') +
      (r.S ? '<span class="ts-chip ts-chip-awal">Sakit ' + r.S + '</span>' : '') +
      (r.C ? '<span class="ts-chip ts-chip-awal">Cuti ' + r.C + '</span>' : '') +
      (r.menunggu ? '<span class="ts-chip ts-chip-tunda">Izin menunggu ' + r.menunggu + '</span>' : '') +
      (r.tidak ? '<span class="ts-chip ts-chip-hambat">Tidak absen ' + r.tidak + '</span>' : '') +
      (r.lupa ? '<span class="ts-chip ts-chip-hambat">Lupa absen pulang ' + r.lupa + '</span>' : '') +
      (r.libur ? '<span class="ts-chip ts-chip-lewat">Libur ' + r.libur + '</span>' : '') +
      (r.koreksi ? '<span class="ts-chip ts-chip-kosong">Dikoreksi ' + r.koreksi + '</span>' : '') +
      (r.tanpaJadwal ? '<span class="ts-chip ts-chip-kosong">Tanpa jadwal ' + r.tanpaJadwal + '</span>' : '') + '</div>';
  }
  function teksTanggalAju(p) {
    var t = tglPendek(p.tanggal_mulai);
    if (p.tanggal_selesai && p.tanggal_selesai !== p.tanggal_mulai) t += ' – ' + tglPendek(p.tanggal_selesai);
    if (p.jam) t += ', jam ' + jamTitik(p.jam);
    if (p.sesi_nama) t += ', sesi ' + p.sesi_nama;
    return t;
  }

  function harian(daftar) { return (daftar || ST.tugas).filter(function (t) { return t.siklus === 'harian'; }); }
  /* Simpan hasil tugas_saya. Strip selalu memakai daftar hari ini. */
  function aturData(d) {
    d = d || {};
    ST.tugas = d.tugas || [];
    ST.tambahan = d.tambahan || [];
    ST.tertunda = d.tertunda || [];
    ST.tglTugas = d.tanggal || '';
    ST.hariIniTugas = d.hari_ini || d.tanggal || '';
    ST.bisaUbah = d.bisa_ubah !== false;
    if (!d.hari_ini || d.tanggal === d.hari_ini) ST.tugasHariIni = ST.tugas;
  }
  function geserTanggal(ymd, n) { var x = new Date(ymd + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function selisihHari(a, b) { return Math.round((new Date(a + 'T00:00:00Z') - new Date(b + 'T00:00:00Z')) / 86400000); }
  function hitung(daftar) {
    var n = { total: daftar.length, Done: 0, 'On Progress': 0, Pending: 0, Blocked: 0, Skip: 0 };
    daftar.forEach(function (t) { if (t.status && n[t.status] != null) n[t.status]++; });
    return n;
  }

  /* ---------- Strip absen di atas setiap halaman (staf saja) ---------- */
  function pasangStrip() {
    if ($('tsStrip')) return $('tsStrip');
    var kerangka = $('admKerangka');
    var main = document.getElementById('konten');
    if (!main) return null;
    var el = document.createElement('div');
    el.id = 'tsStrip';
    el.className = 'ts-strip';
    el.setAttribute('role', 'status');
    el.hidden = true;
    if (kerangka && kerangka.parentNode === main) main.insertBefore(el, kerangka.nextSibling);
    else main.insertBefore(el, main.firstChild);
    el.addEventListener('click', function (e) {
      if (klikSesi(e) || klikJeda(e)) return;
      if (e.target.closest('[data-ts-masuk]')) absenMasuk(e.target.closest('button'));
    });
    return el;
  }
  function renderStrip() {
    var el = pasangStrip();
    if (!el) return;
    var s = ST.status;
    if (!s || !s.staf || diHalamanTugas()) { el.hidden = true; return; }
    if (ST.sesi) return stripSesi(el);
    var a = s.absen, j = s.jadwal;
    var dh = ST.tugasHariIni || [];
    var n = hitung(harian(dh));
    var progres = dh.length ? ' · Tugas harian ' + n.Done + '/' + n.total : '';
    if (!a || !a.masuk_at) {
      var ket = 'Absen dulu sebelum mulai kerja.';
      if (s.libur_hari_ini) ket = 'Hari ini jadwal libur Anda.';
      else if (j && j.jam_masuk) {
        var m = menitDariJadwal(s.tanggal, j.jam_masuk), tol = j.toleransi == null ? 5 : j.toleransi;
        ket = 'Jadwal masuk ' + jamTitik(j.jam_masuk) + (m < -tol ? ', ' + durasiTeks(m) + ' lagi.' : (m > tol ? ', sudah lewat ' + durasiTeks(m) + '.' : ', sekarang waktunya.'));
      }
      el.className = 'ts-strip ts-strip-belum';
      el.innerHTML = '<span class="ts-strip-teks"><b>Belum absen hari ini.</b> ' + esc(ket) + '</span>' +
        '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-masuk>Absen masuk</button>' + htmlPesan('tsPesanStrip');
    } else {
      var ja = !a.pulang_at && a.jeda && a.jeda.aktif;
      el.className = 'ts-strip' + (ja ? ' ts-strip-jeda' : '');
      el.innerHTML = '<span class="ts-strip-teks">' + (ja ? '<b data-ts-jeda-teks>' + esc(teksJedaAktif(ja)) + '</b>' : (a.pulang_at
          ? 'Selesai kerja ' + esc(jam(a.pulang_at))
          : 'Hadir ' + esc(jam(a.masuk_at)) + ' ' + chip(infoMasuk(a)) + esc(progres))) + '</span>' +
        (ja ? '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-lanjut>Lanjut kerja</button>'
          : (a.pulang_at ? '' : '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-jeda>Jeda</button>') + '<a class="ts-tautan" href="#tugas">Buka tugas</a>') +
        htmlPilihJeda() + htmlPesan('tsPesanStrip');
    }
    el.hidden = false;
  }

  /* ---------- Aksi absen ---------- */
  function absenMasuk(tombol) {
    if (ST.sibuk) return;
    ST.sibuk = true;
    if (tombol) { tombol.disabled = true; tombol.textContent = 'Menyimpan…'; }
    rpc('absen_masuk').then(function (d) {
      ST.status = d;
      ST.bulanSaya = null;
      if (ST.riwayatBuka) rpc('absensi_bulan').then(function (x) { ST.bulanSaya = x; if (diHalamanTugas()) renderHalaman(); });
      var im = infoMasuk(d && d.absen);
      pesan('Absen masuk tercatat pukul ' + jam(d && d.absen && d.absen.masuk_at) + (im ? ' · ' + im.teks : '') + '.');
    }).catch(function (e) { pesan(e.message, true); })
      .then(function () { ST.sibuk = false; renderStrip(); if (diHalamanTugas()) renderHalaman(); });
  }
  function absenPulang(tombol) {
    if (ST.sibuk) return;
    if (!window.confirm('Selesai kerja sekarang? Jam selesai kerja tidak bisa diubah lagi hari ini.')) return;
    ST.sibuk = true;
    if (tombol) { tombol.disabled = true; tombol.textContent = 'Menyimpan…'; }
    rpc('absen_pulang').then(function (d) {
      ST.status = d;
      ST.bulanSaya = null;
      var ip = infoPulang(d && d.absen);
      pesan('Selesai kerja tercatat pukul ' + jam(d && d.absen && d.absen.pulang_at) + (ip ? ' · ' + ip.teks : '') + '. Terima kasih.');
    }).catch(function (e) { pesan(e.message, true); })
      .then(function () { ST.sibuk = false; renderStrip(); if (diHalamanTugas()) renderHalaman(); });
  }

  /* ---------- Jeda kerja (toilet, ibadah, makan, keperluan) ---------- */
  var ALASAN_JEDA = { toilet: 'Toilet', ibadah: 'Ibadah', makan: 'Makan', keperluan: 'Keperluan lain' };
  function jedaAktif() { var a = ST.status && ST.status.absen; return a && a.jeda && a.jeda.aktif ? a.jeda.aktif : null; }
  function jedaMulai(alasan, tombol) {
    if (ST.sibuk) return;
    ST.sibuk = true; ST.pilihJeda = false;
    if (tombol) { tombol.disabled = true; }
    rpc('jeda_mulai', { p_alasan: alasan }).then(function (d) {
      ST.status = d; pesan('Jeda dimulai (' + ALASAN_JEDA[alasan].toLowerCase() + '). Tekan Lanjut kerja saat sudah kembali.');
    }).catch(function (e) { pesan(e.message, true); })
      .then(function () { ST.sibuk = false; renderStrip(); if (diHalamanTugas()) renderHalaman(); });
  }
  function jedaSelesai(tombol) {
    if (ST.sibuk) return;
    ST.sibuk = true;
    if (tombol) { tombol.disabled = true; tombol.textContent = 'Menyimpan…'; }
    rpc('jeda_selesai').then(function (d) { ST.status = d; pesan('Selamat bekerja kembali.'); })
      .catch(function (e) { pesan(e.message, true); })
      .then(function () { ST.sibuk = false; renderStrip(); if (diHalamanTugas()) renderHalaman(); });
  }
  function klikJeda(e) {
    var b = e.target.closest('[data-ts-jeda]');
    if (b) { ST.pilihJeda = !ST.pilihJeda; renderStrip(); if (diHalamanTugas()) renderHalaman(); return true; }
    b = e.target.closest('[data-ts-jeda-alasan]');
    if (b) { jedaMulai(b.getAttribute('data-ts-jeda-alasan'), b); return true; }
    b = e.target.closest('[data-ts-lanjut]');
    if (b) { jedaSelesai(b); return true; }
    return false;
  }
  function htmlPilihJeda() {
    if (!ST.pilihJeda) return '';
    return '<div class="ts-jeda-pilih" role="group" aria-label="Alasan jeda"><small>Jeda untuk apa?</small>' +
      Object.keys(ALASAN_JEDA).map(function (k) { return '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-jeda-alasan="' + k + '">' + ALASAN_JEDA[k] + '</button>'; }).join('') + '</div>';
  }
  function teksJedaAktif(ja) {
    var m = Math.max(0, Math.round((kini() - Date.parse(ja.mulai_at)) / 60000));
    return 'Sedang jeda (' + (ALASAN_JEDA[ja.alasan] || ja.alasan).toLowerCase() + ') sejak ' + jam(ja.mulai_at) + ' · ' + m + ' menit' + (m >= 30 ? '. Sudah lama, kalau sudah siap tekan Lanjut kerja.' : '.');
  }
  setInterval(function () {
    var ja = jedaAktif(); if (!ja || document.hidden) return;
    var t = document.querySelectorAll('[data-ts-jeda-teks]');
    for (var i = 0; i < t.length; i++) t[i].textContent = teksJedaAktif(ja);
  }, 30000);

  /* ---------- Aksi tugas ---------- */
  function cariTambahan(id) {
    return ST.tambahan.concat(ST.tertunda).filter(function (t) { return t.id === id; })[0];
  }
  function ubahStatus(key, status, alasan, tombol) {
    if (ST.sibuk) return;
    key = String(key);
    var tb = key.charAt(0) === 't', id = +key.slice(1);
    ST.sibuk = true;
    if (tombol) tombol.disabled = true;
    var panggil = tb ? rpc('tambahan_status', { p_id: id, p_status: status, p_catatan: alasan || null })
      : rpc('tugas_set_status', { p_tugas: id, p_status: status, p_alasan: alasan || null });
    panggil.then(function (d) {
      if (tb) {
        var x = cariTambahan(id);
        if (x) { x.status = d.status; x.mulai_at = d.mulai_at || null; x.selesai_at = d.selesai_at || null; x.catatan = d.catatan || null; }
        if (d.status === 'Done' || d.status === 'Skip') ST.tertunda = ST.tertunda.filter(function (t) { return t.id !== id; });
      } else {
        ST.tugas.forEach(function (t) {
          if (t.id === id) { t.status = d.status; t.mulai_at = d.mulai_at || null; t.selesai_at = d.selesai_at || null; t.alasan = d.alasan || null; if (d.status === 'Done' || d.status === 'Skip') t.lewat = false; }
        });
      }
      ST.menu = null; ST.alasanUntuk = null;
      if (status === 'Done') pesan('Tugas ditandai selesai.');
      else if (status === 'reset') pesan('Status tugas dibatalkan.');
    }).catch(function (e) { pesan(e.message, true); })
      .then(function () { ST.sibuk = false; renderHalaman(); renderStrip(); });
  }

  /* ---------- Halaman #tugas ---------- */
  function wadah() { return $('tsHalaman'); }
  function muatHalaman() {
    var w = wadah();
    if (!w || !ST.siap) return;
    if (adalahOwner()) return muatRekap(ST.tanggalRekap || '');
    if (!ST.status || !ST.status.staf) {
      w.innerHTML = '<h1 class="adm-dash-judul">Tugas</h1><p class="adm-dash-sub">Akun ini belum terdaftar sebagai staf yang punya tugas harian.</p>';
      return;
    }
    if (!w.getAttribute('data-ts-isi')) w.innerHTML = '<h1 class="adm-dash-judul">Tugas Saya</h1><p class="adm-dash-sub">Memuat tugas…</p>';
    if (!ST.pengajuanSaya) muatPengajuanSaya();
    rpc('tugas_saya', ST.lihat ? { p_tanggal: ST.lihat } : {}).then(function (d) {
      aturData(d);
      renderHalaman(); renderStrip();
    }).catch(function (e) {
      w.innerHTML = '<h1 class="adm-dash-judul">Tugas Saya</h1><p class="ts-pesan ts-pesan-buruk">Tugas belum bisa dimuat: ' + esc(e.message) + '</p>';
    });
  }
  function tombolUtama(t, key) {
    if (t.status === 'Done') return '';
    if (t.status === 'On Progress') return '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-status="Done" data-ts-id="' + key + '">Selesai</button>';
    if (t.jenis === 'durasi') return '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-status="On Progress" data-ts-id="' + key + '">Mulai</button>';
    return '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-status="Done" data-ts-id="' + key + '">Selesai</button>';
  }
  function chipTenggat(t) {
    if (!t.tenggat) return '';
    return '<span class="ts-chip ' + (t.lewat ? 'ts-chip-hambat' : 'ts-chip-kosong') + '">' + (t.kelompok ? esc(t.kelompok) + ' · ' : '') +
      (t.lewat ? 'lewat tenggat ' : 'tenggat ') + esc(tglPendek(t.tenggat)) + '</span>';
  }
  function keteranganStatus(t) {
    if (!t.status) return '<span class="ts-chip ts-chip-kosong">Belum</span>' + chipTenggat(t);
    var x = '<span class="ts-chip ts-chip-' + KELAS[t.status] + '">' + esc(LABEL[t.status]) + '</span>' + (t.status === 'Done' ? '' : chipTenggat(t));
    if (t.status === 'Done') x += '<span class="ts-waktu">' + esc(jam(t.selesai_at)) + (t.mulai_at ? ' · ' + esc(lama(t.mulai_at, t.selesai_at)) : '') + '</span>';
    if (t.status === 'On Progress') x += '<span class="ts-waktu" data-ts-mulai="' + esc(t.mulai_at) + '">sejak ' + esc(jam(t.mulai_at)) + ' · ' + esc(lama(t.mulai_at)) + '</span>';
    return x;
  }
  /* Satu baris tugas. tb = tugas tambahan (ditulis staf sendiri). Kunci: 'm80' (rutin) atau 't12' (tambahan). */
  function itemTugas(t, tb) {
    var key = (tb ? 't' : 'm') + t.id, menuBuka = ST.menu === key, detailBuka = !!ST.buka[key];
    var ubah = ST.bisaUbah || (tb && t.tanggal < ST.hariIniTugas);
    var depan = tb && ST.hariIniTugas && t.tanggal > ST.hariIniTugas;
    var meta = keteranganStatus(t) + (tb && t.prioritas === 'urgent' ? '<span class="ts-chip ts-chip-hambat">Urgent</span>' : '') +
      (tb && t.tanggal < ST.tglTugas ? '<span class="ts-chip ts-chip-kosong">dari ' + esc(tglPendek(t.tanggal)) + '</span>' : '');
    var h = '<li class="ts-item" data-status="' + esc(t.status || '') + '">' +
      '<div class="ts-item-baris">' +
        '<div class="ts-item-teks">' +
          (tb ? '<span class="ts-nama ts-nama-baca">' + esc(t.nama) + '</span>'
              : '<button type="button" class="ts-nama" data-ts-detail="' + key + '" aria-expanded="' + detailBuka + '">' + esc(t.nama) + '</button>') +
          '<div class="ts-meta">' + meta + '</div>' +
          (t.alasan ? '<p class="ts-alasan">Alasan: ' + esc(t.alasan) + '</p>' : '') +
          (t.catatan ? '<p class="ts-catatan-isi">' + esc(t.catatan) + '</p>' : '') +
        '</div>' +
        ((ubah && !depan) || (tb && depan) ? '<div class="ts-item-aksi">' + (ubah && !depan ? tombolUtama(t, key) : '') +
          '<button type="button" class="ts-tombol ts-tombol-lain" data-ts-menu="' + key + '" aria-expanded="' + menuBuka + '" aria-label="Pilihan lain untuk ' + esc(t.nama) + '">⋯</button>' +
        '</div>' : '') +
      '</div>';
    if (menuBuka) {
      h += '<div class="ts-menu">';
      if (ubah && !depan) {
        if (t.status !== 'On Progress' && t.status !== 'Done') h += '<button type="button" data-ts-status="On Progress" data-ts-id="' + key + '">Mulai kerjakan</button>';
        h += '<button type="button" data-ts-alasan="Pending" data-ts-id="' + key + '">Tertunda…</button>' +
          '<button type="button" data-ts-alasan="Blocked" data-ts-id="' + key + '">Terhambat…</button>' +
          '<button type="button" data-ts-status="Skip" data-ts-id="' + key + '">' + (tb || t.siklus === 'harian' || t.siklus === 'insidental' ? 'Lewati hari ini' : 'Lewati (tidak perlu periode ini)') + '</button>' +
          '<button type="button" data-ts-catat="' + key + '">' + (t.catatan ? 'Ubah catatan…' : 'Tulis catatan / laporan…') + '</button>';
        if (t.status) h += '<button type="button" data-ts-status="reset" data-ts-id="' + key + '">Batalkan status</button>';
      }
      if (tb && t.status !== 'Done') {
        if (t.tanggal !== ST.hariIniTugas) h += '<button type="button" data-ts-pindah="' + t.id + '" data-ts-ke="0">Pindah ke hari ini</button>';
        h += '<button type="button" data-ts-pindah="' + t.id + '" data-ts-ke="1">Pindah ke besok</button>';
      }
      if (tb) h += '<button type="button" data-ts-hapus-tb="' + t.id + '">Hapus</button>';
      h += '</div>';
      if (ST.alasanUntuk && ST.alasanUntuk.id === key) {
        h += '<form class="ts-form-alasan" data-ts-form="' + key + '" data-ts-jenis="' + ST.alasanUntuk.status + '">' +
          '<label for="tsAlasan' + key + '">' + (ST.alasanUntuk.status === 'Blocked' ? 'Apa yang menghambat?' : 'Kenapa tertunda?') + '</label>' +
          '<textarea id="tsAlasan' + key + '" rows="2" required maxlength="300" placeholder="Tulis singkat alasannya"></textarea>' +
          '<button type="submit" class="ts-tombol ts-tombol-utama">Simpan</button></form>';
      }
      if (ST.catatanUntuk === key) {
        h += '<form class="ts-form-alasan" data-ts-form-catat="' + key + '">' +
          '<label for="tsCatat' + key + '">Catatan / laporan</label>' +
          '<textarea id="tsCatat' + key + '" rows="4" maxlength="2000" placeholder="Misalnya ringkasan laporan, jumlah chat, kendala">' + esc(t.catatan || '') + '</textarea>' +
          '<button type="submit" class="ts-tombol ts-tombol-utama">Simpan catatan</button></form>';
      }
    }
    if (detailBuka && !tb) {
      h += '<dl class="ts-detail">' +
        (t.keterangan ? '<dt>Keterangan</dt><dd>' + esc(t.keterangan) + '</dd>' : '') +
        (t.sop ? '<dt>SOP rujukan</dt><dd>' + esc(t.sop) + '</dd>' : '') +
        (t.bukti ? '<dt>Bukti / cara cek</dt><dd>' + esc(t.bukti) + '</dd>' : '') +
        '</dl>';
    }
    return h + '</li>';
  }
  function itemTambahan(t) { return itemTugas(t, true); }
  function itemRutin(t) { return itemTugas(t, false); }
  /* ---------- Absen per sesi (WFH): mulai/selesai tiap sesi, timer berjalan ---------- */
  var SELISIH_JAM = 0;
  function aturSesi(d) {
    ST.sesi = d || null;
    if (d && d.sekarang) SELISIH_JAM = Date.parse(d.sekarang) - Date.now();
  }
  function kini() { return Date.now() + SELISIH_JAM; }
  function tsJadwal(tgl, hhmm) { return Date.parse(tgl + 'T' + hhmm + ':00+07:00'); }
  function jamDigital(ms) {
    var t = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), d = t % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (d < 10 ? '0' : '') + d;
  }
  function keadaanSesi(x, tgl) {
    var now = kini(), mulai = tsJadwal(tgl, x.mulai), selesai = tsJadwal(tgl, x.selesai);
    if (x.masuk_at && !x.keluar_at) return 'jalan';
    if (x.masuk_at) return 'selesai';
    if (now > selesai) return 'lewat';
    if (now >= mulai - 10 * 60000) return 'buka';
    return 'nanti';
  }
  function sesiBerjalan() {
    var d = ST.sesi; if (!d) return null;
    return (d.sesi || []).filter(function (x) { return x.masuk_at && !x.keluar_at; })[0] || null;
  }
  function sesiBuka() {
    var d = ST.sesi; if (!d) return null;
    return (d.sesi || []).filter(function (x) { return keadaanSesi(x, d.tanggal) === 'buka'; })[0] || null;
  }
  function totalMsSesi() {
    var d = ST.sesi, ms = 0; if (!d) return 0;
    (d.sesi || []).forEach(function (x) {
      if (x.masuk_at) ms += (x.keluar_at ? Date.parse(x.keluar_at) : kini()) - Date.parse(x.masuk_at);
    });
    return ms;
  }
  var CHIP_SESI = {
    tepat: ['ok', 'Tepat waktu'], awal: ['ok', 'Lebih awal'], telat: ['hambat', 'Terlambat tanpa izin'], telat_izin: ['tunda', 'Terlambat, izin disetujui'],
    izin: ['ok', 'Izin disetujui'], izin_menunggu: ['tunda', 'Izin menunggu'], alpa: ['hambat', 'Tidak hadir tanpa izin'], tambahan: ['kosong', 'Kerja tambahan']
  };
  function chipTelatSesi(x) {
    var m = x.selisih_masuk_menit, st = x.status;
    if (m == null) return '';
    if (!st) st = m > 5 ? 'telat' : 'tepat';
    var c = CHIP_SESI[st] || ['kosong', st], t = c[1];
    if (st === 'awal') t += ' ' + durasiTeks(-m);
    else if (st === 'telat' || st === 'telat_izin') t = 'Terlambat ' + durasiTeks(m) + (st === 'telat' ? ' · tanpa izin' : ' · izin disetujui');
    return '<span class="ts-chip ts-chip-' + c[0] + '">' + esc(t) + '</span>';
  }
  function kartuSesi() {
    var d = ST.sesi, tgl = d.tanggal;
    var jalan = sesiBerjalan();
    var h = '<section class="bd-kartu ts-sesi" aria-label="Absen per sesi"><div class="ts-blok-kepala"><h2 class="bd-judul">Absen per sesi</h2>' +
      '<span class="ts-angka">Total hari ini <b data-ts-total>' + jamDigital(totalMsSesi()) + '</b></span></div>';
    if (jalan) {
      h += '<div class="ts-sesi-aktif"><span>Sesi ' + esc(jalan.nama) + ' sedang berjalan</span>' +
        '<b class="ts-timer" data-ts-timer="' + esc(jalan.masuk_at) + '">' + jamDigital(kini() - Date.parse(jalan.masuk_at)) + '</b>' +
        '<small data-ts-sisa="' + esc(tgl + 'T' + jalan.selesai) + '"></small>' +
        '<button type="button" class="ts-tombol ts-tombol-utama ts-tombol-besar" data-ts-sesi-keluar="' + jalan.no + '">Selesai sesi ' + esc(jalan.nama) + '</button></div>';
    }
    h += '<ul class="ts-sesi-daftar">' + (d.sesi || []).map(function (x) {
      var k = keadaanSesi(x, tgl), kanan = '', ket = '';
      var rentang = jamTitik(x.mulai) + '–' + jamTitik(x.selesai);
      if (k === 'jalan') { ket = 'Mulai ' + esc(jam(x.masuk_at)) + ' ' + chipTelatSesi(x); kanan = '<span class="ts-chip ts-chip-jalan">Berjalan</span>'; }
      else if (k === 'selesai') {
        ket = esc(jam(x.masuk_at)) + '–' + esc(jam(x.keluar_at)) + ' · ' + esc(lama(x.masuk_at, x.keluar_at)) + ' ' + chipTelatSesi(x) +
          (x.keluar_otomatis ? ' <span class="ts-chip ts-chip-kosong">Selesai sesuai jadwal</span>' : '');
        kanan = '<span class="ts-chip ts-chip-ok">✓ Selesai</span>';
      }
      else if (k === 'buka') { ket = 'Sudah waktunya'; kanan = '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-sesi-masuk="' + x.no + '">Mulai sesi</button>'; }
      else if (k === 'lewat') {
        var c2 = CHIP_SESI[x.status];
        if (x.wajib === false && !x.status) { ket = 'Bukan jam paten'; kanan = '<span class="ts-chip ts-chip-kosong">Bukan jam paten</span>'; }
        else if (c2) { ket = x.status === 'alpa' ? 'Tidak diabsen dan tidak ada izin' : (x.status === 'izin' ? 'Tidak hadir dengan izin' : ''); kanan = '<span class="ts-chip ts-chip-' + c2[0] + '">' + esc(c2[1]) + '</span>'; }
        else { ket = 'Tidak diabsen'; kanan = d.punya_paten ? '<span class="ts-chip ts-chip-hambat">Terlewat</span>' : '<span class="ts-chip ts-chip-kosong">Terlewat</span>'; }
        /* Lupa menekan Mulai sesi: ajukan jam mulai yang benar (berlaku setelah disetujui Pembina). */
        if (!x.masuk_at && x.status !== 'izin' && !(x.wajib === false && !x.status))
          ket += '<br><button type="button" class="ts-tautan ts-tautan-tombol" data-ts-koreksi="koreksi_sesi" data-ts-tgl="' + esc(tgl) + '" data-ts-sesi="' + x.no + '">Lupa menekan Mulai? Ajukan koreksi</button>';
      }
      else { ket = 'Bisa dimulai 10 menit sebelumnya'; kanan = '<span class="ts-chip ts-chip-kosong">Mulai ' + esc(jamTitik(x.mulai)) + '</span>'; }
      if ((k === 'nanti' || k === 'buka') && x.wajib !== false && !x.izin_sesi && !x.izin_hari) {
        var telatMulai = tsJadwal(tgl, x.mulai) < kini();
        ket += (ket ? '<br>' : '') + '<button type="button" class="ts-tautan ts-tautan-tombol" data-ts-izin-sesi="' + x.no + '" data-ts-tgl="' + esc(tgl) + '">' + (k === 'buka' ? 'Terlambat / tidak bisa hadir? Ajukan izin' : 'Tidak bisa hadir / akan terlambat? Ajukan izin') + '</button>';
      }
      if (x.izin_sesi || x.izin_telat) ket += (ket ? ' · ' : '') + esc((x.izin_sesi ? 'Izin tidak hadir ' : 'Izin terlambat ') + ((x.izin_sesi || x.izin_telat) === 'disetujui' ? 'disetujui' : 'menunggu persetujuan'));
      var label = d.punya_paten ? (x.paten ? ' <span class="ts-chip ts-chip-jalan">Jam paten</span>' : ' <span class="ts-chip ts-chip-kosong">Tambahan, bukan lembur</span>') : '';
      return '<li class="ts-sesi-item ts-sesi-' + k + '"><div><b>' + esc(x.nama) + '</b> <span class="ts-waktu">' + esc(rentang) + '</span>' + label + '<small>' + ket + '</small></div>' + kanan + '</li>';
    }).join('') + '</ul>' + (d.sholat ? '<p class="ts-catatan-kecil">Jam sesi Siang dan Ba\'da Maghrib menyesuaikan waktu sholat setiap hari. Hari ini (Sleman): Ashar ' +
      esc(jamTitik(d.sholat.ashar)) + ', Maghrib ' + esc(jamTitik(d.sholat.maghrib)) + ', Isya ' + esc(jamTitik(d.sholat.isya)) + '.</p>' : '') + ATURAN_SESI + '</section>';
    return h;
  }
  function stripSesi(el) {
    var d = ST.sesi, jalan = sesiBerjalan(), buka = sesiBuka();
    if (jalan) {
      el.className = 'ts-strip ts-strip-jalan';
      el.innerHTML = '<span class="ts-strip-teks">Sesi <b>' + esc(jalan.nama) + '</b> berjalan <b class="ts-timer-kecil" data-ts-timer="' + esc(jalan.masuk_at) + '">' + jamDigital(kini() - Date.parse(jalan.masuk_at)) + '</b></span>' +
        '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-sesi-keluar="' + jalan.no + '">Selesai sesi</button>' + htmlPesan('tsPesanStrip');
    } else if (buka) {
      el.className = 'ts-strip ts-strip-belum';
      el.innerHTML = '<span class="ts-strip-teks"><b>Sesi ' + esc(buka.nama) + ' (' + esc(jamTitik(buka.mulai)) + '–' + esc(jamTitik(buka.selesai)) + ')</b> belum dimulai.</span>' +
        '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-sesi-masuk="' + buka.no + '">Mulai sesi</button>' + htmlPesan('tsPesanStrip');
    } else {
      var berikut = (d.sesi || []).filter(function (x) { return keadaanSesi(x, d.tanggal) === 'nanti'; })[0];
      el.className = 'ts-strip';
      el.innerHTML = '<span class="ts-strip-teks">Kerja hari ini <b data-ts-total>' + jamDigital(totalMsSesi()) + '</b>' +
        (berikut ? ' · sesi berikutnya ' + esc(berikut.nama) + ' ' + esc(jamTitik(berikut.mulai)) : ' · semua sesi hari ini sudah lewat') + '</span>' +
        '<a class="ts-tautan" href="#tugas">Buka tugas</a>' + htmlPesan('tsPesanStrip');
    }
    el.hidden = false;
  }
  function sesiAksi(jenis, no, tombol) {
    if (ST.sibuk || !ST.sesi) return;
    var x = (ST.sesi.sesi || []).filter(function (y) { return y.no === no; })[0];
    var nama = x ? x.nama : '';
    if (jenis === 'keluar' && !window.confirm('Selesaikan sesi ' + nama + ' sekarang?')) return;
    ST.sibuk = true;
    if (tombol) { tombol.disabled = true; tombol.textContent = 'Menyimpan…'; }
    rpc(jenis === 'masuk' ? 'sesi_masuk' : 'sesi_keluar', { p_no: no }).then(function (d) {
      aturSesi(d);
      pesan(jenis === 'masuk' ? 'Sesi ' + nama + ' dimulai. Timer berjalan.' : 'Sesi ' + nama + ' selesai. Terima kasih.');
      return rpc('absen_status_saya').then(function (s) { ST.status = s; }).catch(function () { /* abaikan */ });
    }).catch(function (e) { pesan(e.message, true); })
      .then(function () { ST.sibuk = false; renderStrip(); if (diHalamanTugas()) renderHalaman(); });
  }
  function klikSesi(e) {
    var b = e.target.closest('[data-ts-sesi-masuk]');
    if (b) { sesiAksi('masuk', Number(b.getAttribute('data-ts-sesi-masuk')), b); return true; }
    b = e.target.closest('[data-ts-sesi-keluar]');
    if (b) { sesiAksi('keluar', Number(b.getAttribute('data-ts-sesi-keluar')), b); return true; }
    return false;
  }
  /* Timer berjalan tiap detik; tiap 30 detik cek pergantian sesi (mis. sesi baru terbuka). */
  var ketukan = 0, polaSesi = '';
  setInterval(function () {
    if (document.hidden || !ST.sesi) return;
    var t = document.querySelectorAll('[data-ts-timer]');
    for (var i = 0; i < t.length; i++) t[i].textContent = jamDigital(kini() - Date.parse(t[i].getAttribute('data-ts-timer')));
    var tot = document.querySelectorAll('[data-ts-total]');
    for (var j = 0; j < tot.length; j++) tot[j].textContent = jamDigital(totalMsSesi());
    var sisa = document.querySelectorAll('[data-ts-sisa]');
    for (var k = 0; k < sisa.length; k++) {
      var v = sisa[k].getAttribute('data-ts-sisa'), ms = Date.parse(v + ':00+07:00') - kini();
      sisa[k].textContent = ms > 0 ? 'Jadwal selesai ' + jamTitik(v.slice(11)) + ' · sisa ' + durasiTeks(Math.ceil(ms / 60000)) : 'Jadwal sesi sudah selesai. Tekan Selesai sesi.';
    }
    if (++ketukan % 30 === 0) {
      var pola = (ST.sesi.sesi || []).map(function (x) { return keadaanSesi(x, ST.sesi.tanggal); }).join(',');
      if (pola !== polaSesi) { polaSesi = pola; renderStrip(); if (diHalamanTugas()) renderHalaman(); }
    }
  }, 1000);

  /* Pengingat aturan kerja online: status Online hanya selama halaman terbuka dan internet menyala. */
  var ATURAN_ONLINE = '<span class="ts-aturan-online">Kami bekerja online dan status harus sesuai kenyataan. Selama jam kerja, biarkan halaman ini <b>tetap terbuka</b> dan <b>internet menyala</b>. Jika halaman ditutup atau internet mati, status Anda tampil <b>Offline</b>. Tekan <b>Jeda</b> saat berhenti bekerja sementara, dan <b>Selesai kerja</b> saat benar-benar selesai.</span>';
  /* Riwayat online/offline hari ini (rincian dibuka dengan menekan judulnya; diperbarui tiap menit selama terbuka) */
  function blokRiwayatOnline() {
    var a = ST.status && ST.status.absen;
    if (!a || !a.masuk_at) return '';
    var r = ST.riwayatOnline || {};
    return '<details class="ts-riw bd-kartu" data-ts-riw' + (r.buka ? ' open' : '') + '><summary>Riwayat online hari ini</summary>' +
      '<div class="ts-riw-isi" data-ts-riw-isi>' + (r.html || 'Memuat…') + '</div></details>';
  }
  function muatRiwayatOnline() {
    var k = sb(); if (!k || !ST.riwayatOnline) return;
    var lihat = lihatSebagai();
    Promise.resolve(k.rpc('staf_online_riwayat', lihat ? { p_email: lihat } : {})).then(function (r) {
      var h = (window.MTO_RIWAYAT_ONLINE && r && !r.error) ? window.MTO_RIWAYAT_ONLINE.html(r.data) : '<p class="riw-kosong">Riwayat belum bisa dimuat.</p>';
      ST.riwayatOnline.html = h;
      document.querySelectorAll('[data-ts-riw-isi]').forEach(function (x) { x.innerHTML = h; });
    }).catch(function () { /* biarkan tampilan lama */ });
  }
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (!d || !d.matches || !d.matches('details[data-ts-riw]')) return;
    ST.riwayatOnline = ST.riwayatOnline || {};
    ST.riwayatOnline.buka = d.open;
    if (d.open) muatRiwayatOnline();
  }, true);
  setInterval(function () { if (!document.hidden && ST.riwayatOnline && ST.riwayatOnline.buka) muatRiwayatOnline(); }, 60000);
  /* Aturan untuk staf berjadwal sesi: status kerja harus sesuai kenyataan, tiap sesi ditutup saat selesai. */
  var ATURAN_SESI = '<p class="ts-aturan-online">Kami bekerja online dan status harus sesuai kenyataan. <b>Mulai sesi</b> hanya saat benar-benar mulai bekerja. Sesi <b>ditutup otomatis tepat saat jamnya berakhir</b>, jadi bila Anda selesai lebih awal, tekan <b>Selesai sesi</b> saat itu juga. Kalau masih bekerja setelah sesi tertutup, ajukan koreksi. Selama sesi berjalan, biarkan halaman ini <b>tetap terbuka</b> dan <b>internet menyala</b>. Jika tidak, status Anda tampil <b>Offline</b>.</p>';
  function kartuAbsen() {
    var s = ST.status, a = s && s.absen, j = s && s.jadwal;
    var info = '<span class="ts-absen-jadwal">' + esc(teksJadwal(j)) + (j ? ' · ' + esc(teksLibur(j.libur_rutin)) : '') + '</span>';
    var isi, tombol = '';
    if (!a || !a.masuk_at) {
      var ket = 'Jadwal masuk belum diatur Pembina. Jam absen tetap tercatat.';
      if (s && s.libur_hari_ini) ket = 'Hari ini jadwal libur Anda. Kalau tetap bekerja, absen tetap dicatat.';
      else if (j && j.jam_masuk) {
        var m = menitDariJadwal(s.tanggal, j.jam_masuk), tol = j.toleransi == null ? 5 : j.toleransi;
        ket = m < -tol ? 'Masih ' + durasiTeks(m) + ' sebelum jadwal masuk. Absen sekarang tercatat lebih awal ' + durasiTeks(m) + '.'
          : (m > tol ? 'Jadwal masuk sudah lewat ' + durasiTeks(m) + '. Absen sekarang tercatat terlambat.' : 'Sekarang waktunya masuk. Absen sekarang tercatat tepat waktu.');
      }
      if (a && KODE_IZIN[a.kode]) ket = 'Hari ini tercatat ' + KODE_IZIN[a.kode].toLowerCase() + ' (disetujui Pembina). Kalau tetap bekerja, absen masuk tetap bisa dicatat.';
      isi = '<b>Belum absen</b><span>' + esc(ket) + '</span>' + info + ATURAN_ONLINE;
      tombol = '<button type="button" class="ts-tombol ts-tombol-utama ts-tombol-besar" data-ts-masuk>Absen masuk</button>';
    } else if (!a.pulang_at && a.lupa_pulang) {
      isi = '<b>Belum absen pulang sejak ' + esc(tglPendek(a.tanggal)) + ' ' + esc(jam(a.masuk_at)) + '</b>' +
        '<span>Tekan Selesai kerja sekarang kalau memang baru selesai, atau ajukan koreksi jam pulang yang benar.</span>' + info;
      tombol = '<div class="ts-tombol-grup"><button type="button" class="ts-tombol ts-tombol-kedua ts-tombol-besar" data-ts-pulang>Selesai kerja</button>' +
        '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-koreksi="koreksi_pulang" data-ts-tgl="' + esc(a.tanggal) + '">Ajukan koreksi</button></div>';
    } else if (!a.pulang_at) {
      var jd = a.jeda || {}, jm = jd.menit || 0;
      if (jd.aktif) {
        isi = '<b data-ts-jeda-teks>' + esc(teksJedaAktif(jd.aktif)) + '</b><span>Hadir ' + esc(jam(a.masuk_at)) + ' · total jeda hari ini ' + jm + ' menit.</span>' + info;
        tombol = '<div class="ts-tombol-grup"><button type="button" class="ts-tombol ts-tombol-utama ts-tombol-besar" data-ts-lanjut>Lanjut kerja</button>' +
          '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-pulang>Selesai kerja</button></div>';
      } else {
        isi = '<b>Hadir ' + esc(jam(a.masuk_at)) + '</b><div class="ts-meta">' + (chip(infoMasuk(a)) || '<span class="ts-chip ts-chip-kosong">Tanpa jadwal</span>') + '</div>' +
          '<span>Sudah ' + esc(lama(a.masuk_at)) + ' bekerja' + (jm ? ' (jeda ' + jm + ' menit)' : '') + (a.jadwal_pulang ? ' · jadwal pulang ' + esc(jamTitik(a.jadwal_pulang)) : '') + '</span>' + info + ATURAN_ONLINE;
        tombol = '<div class="ts-tombol-grup"><button type="button" class="ts-tombol ts-tombol-kedua ts-tombol-besar" data-ts-jeda>Jeda</button>' +
          '<button type="button" class="ts-tombol ts-tombol-kedua ts-tombol-besar" data-ts-pulang>Selesai kerja</button></div>' + htmlPilihJeda();
      }
    } else {
      var jmS = (a.jeda && a.jeda.menit) || 0;
      isi = '<b>Selesai kerja ' + esc(jam(a.pulang_at)) + '</b><div class="ts-meta">' + chip(infoMasuk(a)) + chip(infoPulang(a)) + '</div>' +
        '<span>Masuk ' + esc(jam(a.masuk_at)) + ' · total ' + esc(lama(a.masuk_at, a.pulang_at)) + (jmS ? ' · jeda ' + jmS + ' menit' : '') + ' · ' + esc(teksBersih(a)) + '</span>' + info;
    }
    return '<section class="bd-kartu ts-absen" aria-label="Absen hari ini"><div class="ts-absen-teks">' + isi + '</div>' + tombol + '</section>';
  }
  /* Pilihan bersegmen: semua opsi terlihat, sekali ketuk. form.jenis.value tetap bekerja. */
  function segmen(label, opsi, terpilih) {
    return '<fieldset class="ts-segmen ts-penuh"><legend>' + label + '</legend><div>' + opsi.map(function (o) {
      return '<label><input type="radio" name="jenis" value="' + o[0] + '"' + (o[0] === terpilih ? ' checked' : '') + '><span>' + o[1] + '</span></label>';
    }).join('') + '</div></fieldset>';
  }
  function tombolAju(jenis, judul, ket) {
    return '<button type="button" class="ts-pilihan" data-ts-aju="' + jenis + '"><span><b>' + judul + '</b><small>' + ket + '</small></span><i aria-hidden="true">›</i></button>';
  }
  function blokPengajuan() {
    var f = ST.formAju, isi = '';
    var pre = ST.prefillAju || {};
    var hariIni = ST.status && ST.status.tanggal;
    var minTgl = '';
    if (hariIni) { var dm = new Date(hariIni + 'T00:00:00Z'); dm.setUTCDate(dm.getUTCDate() - 7); minTgl = dm.toISOString().slice(0, 10); }
    if (f === 'izin') {
      isi = '<form class="ts-form-staf ts-form-aju" id="tsFormIzin" novalidate>' +
        '<p class="ts-catatan-kecil ts-penuh">Izin dan cuti diajukan paling lambat H-1. Sakit dan mendadak boleh hari ini. Izin sah setelah disetujui Owner.' +
        (ST.status && ST.status.staf && ST.status.staf.peran === 'aftersales' ? ' Tanggal 10&ndash;12 dan 25&ndash;27: ajukan paling lambat H-2.' : '') + '</p>' +
        segmen('Jenis', [['izin', 'Izin'], ['sakit', 'Sakit'], ['mendadak', 'Mendadak'], ['cuti', 'Cuti']], 'izin') +
        '<label>Mulai tanggal<input type="date" name="mulai" required min="' + esc(minTgl) + '"></label>' +
        '<label>Pukul (WIB)<input type="time" name="jam_mulai" required></label>' +
        '<label>Sampai tanggal<input type="date" name="selesai" required min="' + esc(minTgl) + '"></label>' +
        '<label>Pukul (WIB)<input type="time" name="jam_selesai" required></label>' +
        '<label class="ts-penuh">Alasan<textarea name="alasan" rows="2" required maxlength="300" placeholder="Alasan singkat"></textarea></label>' +
        '<label class="ts-penuh">Pengganti<input type="text" name="pengganti" required maxlength="60" placeholder="Siapa yang mengambil alih"></label>' +
        '<label class="ts-penuh">Tugas diserahkan<textarea name="tugas" rows="4" required maxlength="500" placeholder="1. Tugas - status (belum / sedang / tinggal finalisasi)\nUrgent hari ini: ..."></textarea></label>' +
        '<label class="ts-penuh">Bisa dihubungi?<select name="kontak"><option>Ya, via WhatsApp</option><option>Tidak</option></select></label>' +
        '<div class="ts-penuh ts-tombol-grup"><button type="submit" class="ts-tombol ts-tombol-utama">Kirim pengajuan</button><button type="button" class="ts-tombol ts-tombol-kedua" data-ts-aju="">Batal</button></div></form>';
    } else if (f === 'koreksi') {
      /* Staf absen per sesi: koreksi sesi yang lupa dimulai. Jenis harian tetap ada untuk tanggal sebelum absen per sesi. */
      var pakaiSesi = !!ST.sesi, jenisK = pre.jenis || (pakaiSesi ? 'koreksi_sesi' : 'koreksi_masuk');
      var opsiK = (pakaiSesi ? [['koreksi_sesi', 'Sesi lupa dimulai']] : []).concat([['koreksi_masuk', 'Jam absen masuk'], ['koreksi_pulang', 'Jam absen pulang']]).map(function (o) {
        return '<option value="' + o[0] + '"' + (jenisK === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('');
      var opsiSesiK = pakaiSesi ? (ST.sesi.sesi || []).map(function (x) {
        return '<option value="' + x.no + '"' + (String(pre.sesi) === String(x.no) ? ' selected' : '') + '>' + esc(x.nama) + ' (' + esc(jamTitik(x.mulai)) + '–' + esc(jamTitik(x.selesai)) + ')</option>';
      }).join('') : '';
      isi = '<form class="ts-form-staf ts-form-aju" id="tsFormKoreksi" novalidate>' +
        '<p class="ts-catatan-kecil ts-penuh">Untuk lupa absen atau jam yang salah, paling jauh 7 hari ke belakang. Jam baru berlaku setelah disetujui Pembina.' +
        (pakaiSesi ? ' Sesi lupa dimulai: isi jam Anda mulai bekerja; keterlambatan tetap dihitung dari jam itu.' : '') + '</p>' +
        '<label>Yang dikoreksi<select name="jenis">' + opsiK + '</select></label>' +
        (pakaiSesi ? '<label>Sesi<select name="sesi">' + opsiSesiK + '</select></label>' : '') +
        '<label>Tanggal<input type="date" name="tanggal" required min="' + esc(minTgl) + '" max="' + esc(hariIni || '') + '" value="' + esc(pre.tanggal || hariIni || '') + '"></label>' +
        '<label>Jam yang benar<input type="time" name="jam" required></label>' +
        '<label class="ts-penuh">Alasan<textarea name="alasan" rows="2" required maxlength="300" placeholder="Misalnya: lupa menekan Selesai kerja, sinyal hilang"></textarea></label>' +
        '<div class="ts-penuh ts-tombol-grup"><button type="submit" class="ts-tombol ts-tombol-utama">Kirim koreksi</button><button type="button" class="ts-tombol ts-tombol-kedua" data-ts-aju="">Batal</button></div></form>';
    }
    if (f === 'sesi') {
      var sesiList = (ST.sesi && ST.sesi.sesi) || [];
      var opsi = sesiList.filter(function (x) { return x.wajib !== false; }).map(function (x) {
        return '<option value="' + x.no + '"' + (String(pre.sesi) === String(x.no) ? ' selected' : '') + '>' + esc(x.nama) + ' (' + esc(jamTitik(x.mulai)) + '–' + esc(jamTitik(x.selesai)) + ')</option>';
      }).join('');
      isi = '<form class="ts-form-staf ts-form-aju" id="tsFormSesi" novalidate>' +
        '<p class="ts-catatan-kecil ts-penuh">Jam paten wajib dihadiri. Tidak bisa hadir atau akan terlambat: ajukan izin sebelum sesi dimulai. Terlambat tetap tercatat; izin yang disetujui menandai alasannya sah. Pengajuan setelah sesi dimulai ditandai &ldquo;menyusul&rdquo;.</p>' +
        segmen('Kendalanya', [['izin_telat', 'Akan terlambat'], ['izin_sesi', 'Tidak bisa hadir']], pre.jenis === 'izin_sesi' ? 'izin_sesi' : 'izin_telat') +
        '<label>Sesi<select name="sesi">' + opsi + '</select></label>' +
        '<label>Tanggal<input type="date" name="tanggal" required min="' + esc(hariIni || '') + '" value="' + esc(pre.tanggal || hariIni || '') + '"></label>' +
        '<label class="ts-penuh">Alasan<textarea name="alasan" rows="2" required maxlength="300" placeholder="Alasan singkat"></textarea></label>' +
        '<div class="ts-penuh ts-tombol-grup"><button type="submit" class="ts-tombol ts-tombol-utama">Kirim izin</button><button type="button" class="ts-tombol ts-tombol-kedua" data-ts-aju="">Batal</button></div></form>';
    }
    var daftar = ST.pengajuanSaya || [];
    var daftarHtml = daftar.length ? '<ul class="ts-aju-daftar">' + daftar.slice(0, 10).map(function (p) {
      var st = STATUS_AJU[p.status] || ['kosong', p.status];
      return '<li><div><b>' + esc(JENIS_AJU[p.jenis] || p.jenis) + '</b> · ' + esc(teksTanggalAju(p)) + ' <span class="ts-chip ts-chip-' + st[0] + '">' + esc(st[1]) + '</span>' +
        '<br><small>' + esc(p.alasan) + (p.catatan_owner ? ' · Catatan Pembina: ' + esc(p.catatan_owner) : '') + '</small></div>' +
        (p.status === 'menunggu' ? '<span class="ts-aju-aksi">' + (p.jenis.indexOf('koreksi') === 0 ? '' : tombolWA(p, 'Kirim WA')) + '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-batal-aju="' + p.id + '">Batalkan</button></span>' : '') + '</li>';
    }).join('') + '</ul>' : '';
    return '<section class="bd-kartu ts-blok" aria-labelledby="tsJudulAju"><div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulAju">Izin &amp; koreksi absen</h2></div>' +
      (f ? '' : '<div class="ts-pilihan-daftar">' +
        (ST.sesi ? tombolAju('sesi', 'Terlambat atau absen satu sesi', 'Khusus sesi jam paten. Ajukan sebelum sesi mulai.') : '') +
        tombolAju('izin', 'Izin, sakit, atau cuti', 'Satu hari atau lebih.') +
        tombolAju('koreksi', 'Perbaiki absen', 'Lupa menekan tombol atau jam salah, maksimal 7 hari ke belakang.') + '</div>') +
      isi + htmlPesan('tsPesanAju') +
      (ST.kirimWA && !f ? '<div class="ts-wa-langkah"><b>Langkah terakhir</b><span>Kirim format izin ke Owner. Pilih kontak Owner di WhatsApp.</span>' + tombolWA(ST.kirimWA, 'Kirim ke Owner via WhatsApp') + '</div>' : '') +
      daftarHtml + '</section>';
  }
  /* Format "PERMOHONAN IZIN" dari SOP Ketidakhadiran. Tanpa nomor tujuan: staf memilih kontak Owner di WhatsApp. */
  function tautanWA(p) {
    var st = (ST.status && ST.status.staf) || {};
    var hari = function (t) { return tglPanjang(t); };
    var sesi = p.jenis === 'izin_sesi' || p.jenis === 'izin_telat';
    var baris = ['PERMOHONAN IZIN', '', 'Nama: ' + (st.nama || ''), 'Jabatan: ' + (PERAN[st.peran] || 'Staf'), 'Jenis: ' + (JENIS_AJU[p.jenis] || p.jenis)];
    if (sesi) baris.push('Tanggal: ' + hari(p.tanggal_mulai), 'Sesi: ' + (p.sesi_nama || '-'), 'Alasan: ' + p.alasan);
    else baris.push('Mulai: ' + hari(p.tanggal_mulai), 'Sampai: ' + hari(p.tanggal_selesai || p.tanggal_mulai), 'Alasan: ' + p.alasan,
      'Pengganti: ' + (p.pengganti || '-'), 'Tugas diserahkan: ' + (p.tugas_diserahkan || '-'));
    baris.push('', 'Sudah diajukan di website. Mohon izin, jazakumullahu khairan.');
    return 'https://wa.me/?text=' + encodeURIComponent(baris.join('\n'));
  }
  function tombolWA(p, teks) { return '<a class="ts-tombol ts-tombol-wa" target="_blank" rel="noopener" href="' + esc(tautanWA(p)) + '">' + teks + '</a>'; }
  /* Aturan waktu dari SOP. Mengembalikan teks galat, atau '' bila sah. */
  function cekWaktuIzin(form, jenis) {
    var hi = ST.status && ST.status.tanggal, m = form.mulai.value, sl = form.selesai.value;
    if (!m || !sl || !form.jam_mulai.value || !form.jam_selesai.value) return 'Isi tanggal dan jam mulai sampai selesai.';
    if (sl < m || (sl === m && form.jam_selesai.value <= form.jam_mulai.value)) return 'Waktu sampai harus setelah waktu mulai.';
    if (!hi || (jenis !== 'izin' && jenis !== 'cuti')) return '';
    var min = 1;
    if (ST.status.staf.peran === 'aftersales') {
      for (var t = m, i = 0; t <= sl && i < 31; t = geserTanggal(t, 1), i++) {
        var tg = +t.slice(8); if ((tg >= 10 && tg <= 12) || (tg >= 25 && tg <= 27)) { min = 2; break; }
      }
    }
    return selisihHari(m, hi) < min ? 'Izin dan cuti diajukan paling lambat H-' + min + '. Kalau kejadian tidak terduga, pilih Mendadak atau Sakit.' : '';
  }
  function kirimPengajuan(form) {
    var jenis = form.jenis.value, alasan = (form.alasan.value || '').trim();
    var args;
    if (form.id === 'tsFormSesi') {
      if (!form.tanggal.value || !form.sesi.value) { pesan('Pilih tanggal dan sesi.', true); return; }
      args = { p_jenis: jenis, p_mulai: form.tanggal.value, p_selesai: form.tanggal.value, p_jam: null, p_alasan: alasan, p_pengganti: null, p_tugas: null, p_sesi: parseInt(form.sesi.value, 10) };
    } else if (form.id === 'tsFormIzin') {
      var galat = cekWaktuIzin(form, jenis);
      var pengganti = form.pengganti.value.trim(), tugas = form.tugas.value.trim();
      if (!galat && !alasan) galat = 'Tulis alasannya dulu.';
      if (!galat && !pengganti) galat = 'Isi nama pengganti.';
      if (!galat && !tugas) galat = 'Isi tugas yang diserahkan.';
      if (galat) { pesan(galat, true); return; }
      /* Database belum punya kolom jam, jenis mendadak, dan kontak: dicatat di dalam alasan. */
      var lengkap = (jenis === 'mendadak' ? '[Mendadak] ' : '') + alasan + ' (pukul ' + jamTitik(form.jam_mulai.value) + ' s.d. ' + jamTitik(form.jam_selesai.value) + ' WIB; bisa dihubungi: ' + form.kontak.value + ')';
      args = { p_jenis: jenis === 'mendadak' ? 'izin' : jenis, p_mulai: form.mulai.value, p_selesai: form.selesai.value, p_jam: null, p_alasan: lengkap, p_pengganti: pengganti, p_tugas: tugas };
    } else {
      if (!form.tanggal.value || !form.jam.value) { pesan('Isi tanggal dan jam yang benar.', true); return; }
      args = { p_jenis: jenis, p_mulai: form.tanggal.value, p_selesai: form.tanggal.value, p_jam: form.jam.value, p_alasan: alasan, p_pengganti: null, p_tugas: null };
      if (jenis === 'koreksi_sesi') {
        if (!form.sesi || !form.sesi.value) { pesan('Pilih sesinya.', true); return; }
        args.p_sesi = parseInt(form.sesi.value, 10);
      }
    }
    if (!alasan) { pesan('Tulis alasannya dulu.', true); form.alasan.focus(); return; }
    var tombol = form.querySelector('button[type=submit]');
    tombol.disabled = true;
    rpc('pengajuan_buat', args).then(function () {
      ST.formAju = null; ST.prefillAju = null;
      /* Izin (bukan koreksi): tampilkan tombol kirim ke Owner. */
      var sx = ((ST.sesi && ST.sesi.sesi) || []).filter(function (x) { return x.no === args.p_sesi; })[0];
      ST.kirimWA = jenis.indexOf('koreksi') === 0 ? null : { jenis: args.p_jenis, tanggal_mulai: args.p_mulai, tanggal_selesai: args.p_selesai, alasan: args.p_alasan, pengganti: args.p_pengganti, tugas_diserahkan: args.p_tugas, sesi_nama: sx && sx.nama };
      pesan(ST.kirimWA ? 'Pengajuan tersimpan. Belum selesai: kirim ke Owner lewat WhatsApp.' : 'Pengajuan terkirim. Menunggu persetujuan Owner.');
      return muatPengajuanSaya();
    }).catch(function (e) { tombol.disabled = false; pesan(e.message, true); });
  }
  function muatPengajuanSaya() {
    return rpc('pengajuan_saya').then(function (d) { ST.pengajuanSaya = d || []; ST.bulanSaya = null; if (ST.riwayatBuka) rpc('absensi_bulan').then(function (x) { ST.bulanSaya = x; renderHalaman(); }); renderHalaman(); })
      .catch(function () { /* fungsi belum tersedia */ });
  }
  function riwayatSaya() {
    var b = ST.bulanSaya, isi;
    if (!b) isi = '<p class="bd-kosong">Memuat…</p>';
    else if (!b.staf || !b.staf.length) isi = '<p class="bd-kosong">Belum ada data.</p>';
    else { var hari = hariHari(b, b.staf[0]); isi = chipRingkas(ringkasBulan(hari)) + daftarHari(hari, true); }
    return '<details class="bd-kartu ts-blok ts-riwayat" data-ts-riwayat' + (ST.riwayatBuka ? ' open' : '') + '><summary><span class="bd-judul">Riwayat absen bulan ini</span><span class="ts-angka">lihat</span></summary>' + (ST.riwayatBuka ? isi : '') + '</details>';
  }
  var WAKTU = ['Pagi', 'Siang', 'Sore', 'Malam'];
  function navHari() {
    var d = ST.tglTugas, hi = ST.hariIniTugas;
    if (!d || !hi) return '';
    var beda = selisihHari(d, hi);
    var label = beda === 0 ? 'Hari ini' : beda === -1 ? 'Kemarin' : beda === 1 ? 'Besok' : (beda < 0 ? (-beda) + ' hari lalu' : beda + ' hari lagi');
    return '<nav class="ts-nav-hari" aria-label="Pilih hari">' +
      '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-hari="-1"' + (beda <= -7 ? ' disabled' : '') + ' aria-label="Hari sebelumnya">‹</button>' +
      '<div class="ts-nav-hari-teks"><b>' + esc(label) + '</b><span>' + esc(tglPanjang(d)) + '</span></div>' +
      '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-hari="1"' + (beda >= 7 ? ' disabled' : '') + ' aria-label="Hari berikutnya">›</button>' +
      (beda !== 0 ? '<button type="button" class="ts-tautan ts-tautan-tombol" data-ts-hari="0">Kembali ke hari ini</button>' : '') +
      '</nav>' +
      (beda < 0 ? '<p class="ts-info-hari">Riwayat hari itu, hanya bisa dilihat. Status diubah di harinya.</p>' : '') +
      (beda > 0 ? '<p class="ts-info-hari">Rencana hari itu. Tugas rutin muncul otomatis; Anda bisa menambah tugas untuk hari itu.</p>' : '');
  }
  function blokHarian() {
    var daftar = harian(), n = hitung(daftar);
    var persen = n.total ? Math.round(n.Done / n.total * 100) : 0;
    var h = '<section class="bd-kartu ts-blok" aria-labelledby="tsJudulHarian">' +
      '<div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulHarian">Tugas harian</h2><span class="ts-angka">' + n.Done + '/' + n.total + ' selesai</span></div>' +
      '<div class="ts-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + n.total + '" aria-valuenow="' + n.Done + '" aria-label="Tugas harian selesai"><span style="width:' + persen + '%"></span></div>' +
      (n.Pending + n.Blocked ? '<p class="ts-catatan-kecil">' + (n.Pending ? n.Pending + ' tertunda' : '') + (n.Pending && n.Blocked ? ', ' : '') + (n.Blocked ? n.Blocked + ' terhambat' : '') + '</p>' : '');
    if (!daftar.length) return h + '<p class="bd-kosong">Tidak ada tugas harian.</p></section>';
    var tanpa = daftar.filter(function (t) { return !t.waktu; });
    var adaWaktu = tanpa.length < daftar.length;
    if (tanpa.length) h += (adaWaktu ? '<h3 class="ts-subjudul">Sepanjang hari</h3>' : '') + '<ul class="ts-daftar">' + tanpa.map(itemRutin).join('') + '</ul>';
    WAKTU.forEach(function (w) {
      var g = daftar.filter(function (t) { return t.waktu === w; });
      if (!g.length) return;
      var ng = hitung(g);
      h += '<h3 class="ts-subjudul">' + w + ' <span class="ts-subangka">' + ng.Done + '/' + ng.total + '</span></h3><ul class="ts-daftar">' + g.map(itemRutin).join('') + '</ul>';
    });
    return h + '</section>';
  }
  function blokTambahan() {
    var depan = ST.tglTugas > ST.hariIniTugas, lalu = ST.tglTugas < ST.hariIniTugas;
    var daftar = ST.tambahan, n = hitung(daftar);
    if (lalu && !daftar.length) return '';
    var h = '<section class="bd-kartu ts-blok" aria-labelledby="tsJudulTambahan"><div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulTambahan">Tugas tambahan</h2>' +
      (daftar.length ? '<span class="ts-angka">' + n.Done + '/' + n.total + ' selesai</span>' : '') + '</div>' +
      '<p class="ts-catatan-kecil">Pekerjaan di luar daftar rutin, seperti baris kosong di logbook. Yang belum selesai muncul lagi besok sebagai pengingat.</p>';
    if (ST.tertunda.length) {
      h += '<h3 class="ts-subjudul">Belum selesai dari hari sebelumnya</h3><ul class="ts-daftar">' + ST.tertunda.map(itemTambahan).join('') + '</ul>';
    }
    if (daftar.length) h += (ST.tertunda.length ? '<h3 class="ts-subjudul">' + (depan ? 'Direncanakan' : 'Hari ini') + '</h3>' : '') + '<ul class="ts-daftar">' + daftar.map(itemTambahan).join('') + '</ul>';
    else if (!ST.tertunda.length) h += '<p class="bd-kosong">Belum ada tugas tambahan.</p>';
    if (!lalu) {
      h += ST.formTambah
        ? '<form class="ts-form-tambah" id="tsFormTambah" novalidate><label class="ts-penuh">Nama tugas<input type="text" name="nama" maxlength="200" required placeholder="Misalnya: Membuat invoice untuk bu Sharifah"></label>' +
          '<label class="ts-cek"><input type="checkbox" name="urgent"> Urgent</label>' +
          '<div class="ts-tombol-grup"><button type="submit" class="ts-tombol ts-tombol-utama">Tambah</button><button type="button" class="ts-tombol ts-tombol-kedua" data-ts-tambah-buka="0">Batal</button></div></form>'
        : '<button type="button" class="ts-tombol ts-tombol-kedua ts-penuh" data-ts-tambah-buka="1">+ Tambah tugas ' + (depan ? 'untuk hari itu' : 'hari ini') + '</button>';
    }
    return h + '</section>';
  }
  function bannerLihat() {
    if (!lihatSebagai() || !ST.status || !ST.status.staf) return '';
    return '<div class="ts-lihat-banner" role="note"><b>Mode lihat sebagai ' + esc(ST.status.staf.nama) + '</b>' +
      '<span>Ini halaman ' + esc(ST.status.staf.nama) + ' persis seperti yang ia lihat, dengan datanya yang asli. Tombol tidak bisa ditekan. Diperbarui otomatis tiap 30 detik.</span></div>';
  }
  function renderHalaman() {
    var w = wadah();
    if (!w || adalahOwner()) return;
    if (!ST.status || !ST.status.staf) return;
    var jatuh = ST.tugas.filter(function (t) { return t.siklus !== 'harian' && t.siklus !== 'insidental'; });
    var lain = ST.tugas.filter(function (t) { return t.siklus === 'insidental'; });
    var nj = hitung(jatuh), lewat = jatuh.filter(function (t) { return t.lewat; }).length;
    /* Urutan: absen di atas, tugas di bawahnya, riwayat & izin paling bawah. */
    var h = bannerLihat() + '<h1 class="adm-dash-judul">Tugas Saya</h1>' +
      '<p class="adm-dash-sub">' + esc(ST.status.staf.nama) + ' (' + esc(PERAN[ST.status.staf.peran] || 'Staf') + ')</p>' +
      htmlPesan('tsPesan') +
      (ST.sesi ? kartuSesi() : kartuAbsen()) + blokRiwayatOnline() + navHari() + blokHarian() + blokTambahan();
    if (jatuh.length) {
      h += '<section class="bd-kartu ts-blok" aria-labelledby="tsJudulJatuh"><div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulJatuh">Tugas periode &amp; mingguan</h2><span class="ts-angka">' + nj.Done + '/' + nj.total + ' selesai</span></div>' +
        '<p class="ts-catatan-kecil">Muncul otomatis menjelang tenggatnya (G1 berakhir tgl 10, G2 tgl 25)' + (lewat ? '. <b>' + lewat + ' lewat tenggat</b>, kerjakan dulu.' : '.') + '</p>';
      SIKLUS.forEach(function (sk) {
        var grup = jatuh.filter(function (t) { return t.siklus === sk[0]; });
        if (!grup.length) return;
        h += '<h3 class="ts-subjudul">' + esc(sk[1]) + '</h3><ul class="ts-daftar">' + grup.map(itemRutin).join('') + '</ul>';
      });
      h += '</section>';
    }
    if (lain.length) {
      h += '<details class="bd-kartu ts-blok ts-lain"' + (ST.lainBuka ? ' open' : '') + '><summary><span class="bd-judul">Tugas insidental</span><span class="ts-angka">' + lain.length + ' tugas</span></summary>' +
        '<p class="ts-catatan-kecil">Dikerjakan bila ada kejadiannya. Tandai di hari Anda mengerjakannya.</p><ul class="ts-daftar">' + lain.map(itemRutin).join('') + '</ul></details>';
    }
    h += riwayatSaya() + blokPengajuan();
    h += '<p class="ts-sumber">Daftar tugas dari Logbook Admin MTO v2 (Task Master dan Log harian). Status sama dengan logbook: Selesai = Done, Sedang dikerjakan = On Progress, Tertunda = Pending, Terhambat = Blocked, Dilewati = Skip. Hanya Anda dan Pembina yang bisa melihat tugas dan catatan Anda.</p>';
    w.innerHTML = h;
    w.setAttribute('data-ts-isi', '1');
    var form = w.querySelector('.ts-form-alasan textarea') || w.querySelector('#tsFormTambah input[name=nama]');
    if (form) form.focus();
  }

  /* ---------- Rekap Owner ---------- */
  function muatRekap(tgl) {
    var w = wadah();
    if (!w) return;
    if (!w.getAttribute('data-ts-isi')) w.innerHTML = '<h1 class="adm-dash-judul">Tim Hari Ini</h1><p class="adm-dash-sub">Memuat rekap…</p>';
    rpc('staf_daftar').then(function (d) { ST.stafDaftar = d || []; renderKelola(); }).catch(function () { /* belum tersedia */ });
    if (ST.sinkron === undefined) muatSinkron();
    rpc('pengajuan_daftar', { p_status: 'menunggu' }).then(function (d) { ST.pengajuanMenunggu = d || []; var el = $('tsMenungguWadah'); if (el) el.innerHTML = blokMenunggu(); }).catch(function () { /* belum tersedia */ });
    rpc('pengajuan_daftar', { p_status: 'disetujui' }).then(function (d) { ST.izinSah = d || []; var el = $('tsIzinWadah'); if (el) el.innerHTML = blokSedangIzin(); }).catch(function () { /* belum tersedia */ });
    if (!ST.bulanOwner) muatBulanOwner('');
    rpc('rekap_sesi', tgl ? { p_tanggal: tgl } : {}).then(function (x) { ST.rekapSesi = x || {}; if (ST.rekap) renderRekap(); }).catch(function () { ST.rekapSesi = {}; });
    rpc('rekap_tim', tgl ? { p_tanggal: tgl } : {}).then(function (d) {
      ST.rekap = d;
      ST.tanggalRekap = d && d.tanggal;
      renderRekap();
    }).catch(function (e) {
      w.innerHTML = '<h1 class="adm-dash-judul">Tim Hari Ini</h1><p class="ts-pesan ts-pesan-buruk">Rekap belum bisa dimuat: ' + esc(e.message) + '</p>';
    });
  }
  function absenOrang(s, d) {
    var a = s.absen, j = s.jadwal || {};
    if (a && a.masuk_at) {
      return '<div class="ts-absen-baris"><span>Masuk <b>' + esc(jam(a.masuk_at)) + '</b></span>' + (chip(infoMasuk(a)) || '<span class="ts-chip ts-chip-kosong">Tanpa jadwal</span>') +
        (a.pulang_at ? '<span>Pulang <b>' + esc(jam(a.pulang_at)) + '</b></span>' + chip(infoPulang(a))
          : (a.lupa_pulang ? '<span class="ts-chip ts-chip-hambat">Lupa absen pulang</span>' : '<span class="ts-waktu">belum absen pulang</span>')) +
        (a.dikoreksi ? '<span class="ts-chip ts-chip-kosong">Dikoreksi</span>' : '') + (ringkasJeda(a) ? ringkasJeda(a) : '') + '</div>';
    }
    var c;
    if (kodeIzin(a)) c = '<span class="ts-chip ts-chip-awal">' + esc(KODE_IZIN[a.kode]) + ' (disetujui)</span>';
    else if (s.libur) c = '<span class="ts-chip ts-chip-lewat">Libur</span>';
    else if (d.tanggal < d.hari_ini) c = '<span class="ts-chip ts-chip-hambat">Tidak absen</span>';
    else if (j.jam_masuk) {
      var m = menitDariJadwal(d.tanggal, j.jam_masuk), tol = j.toleransi == null ? 5 : j.toleransi;
      c = m > tol ? '<span class="ts-chip ts-chip-hambat">Belum absen · lewat ' + esc(durasiTeks(m)) + '</span>'
        : '<span class="ts-chip ts-chip-kosong">Belum absen · jadwal ' + esc(jamTitik(j.jam_masuk)) + '</span>';
    } else c = '<span class="ts-chip ts-chip-tunda">Belum absen</span>';
    return '<div class="ts-absen-baris">' + c + '</div>';
  }
  /* Rekap Owner: chip per sesi untuk tiap staf (dari rekap_sesi). */
  function sesiOrang(s) {
    var r = ST.rekapSesi && ST.rekapSesi[String(s.email || '').toLowerCase()];
    if (!r || !r.sesi) return '';
    var ms = 0, now = Date.parse(r.sekarang);
    var isi = r.sesi.map(function (x) {
      if (x.masuk_at) {
        ms += (x.keluar_at ? Date.parse(x.keluar_at) : now) - Date.parse(x.masuk_at);
        var tel = x.status ? (x.status === 'telat' || x.status === 'telat_izin') : (x.selisih_masuk_menit != null && x.selisih_masuk_menit > 5);
        var c = x.keluar_at ? (tel ? 'hambat' : 'ok') : 'jalan';
        return '<span class="ts-chip ts-chip-' + c + '">' + esc(x.nama) + ' ' + esc(jam(x.masuk_at)) + (x.keluar_at ? '–' + esc(jam(x.keluar_at)) : ' · berjalan') +
          (tel ? ' · telat ' + esc(durasiTeks(x.selisih_masuk_menit)) + (x.status === 'telat' ? ' tanpa izin' : ' (izin)') : '') + (x.keluar_otomatis ? ' · selesai sesuai jadwal' : '') + '</span>';
      }
      var lewat = Date.parse(r.tanggal + 'T' + x.selesai + ':00+07:00') < now;
      var cs = x.status && CHIP_SESI[x.status];
      if (cs && x.status !== 'tambahan') return '<span class="ts-chip ts-chip-' + cs[0] + '">' + esc(x.nama) + ' · ' + esc(cs[1].toLowerCase()) + '</span>';
      if (x.wajib === false) return '<span class="ts-chip ts-chip-kosong">' + esc(x.nama) + ' · bukan jam paten</span>';
      return '<span class="ts-chip ts-chip-' + (lewat && r.punya_paten ? 'hambat' : 'kosong') + '">' + esc(x.nama) + (lewat ? ' · tidak absen' : ' ' + esc(jamTitik(x.mulai))) + '</span>';
    }).join('');
    var menit = Math.round(ms / 60000);
    var kunci = 'pv:' + String(s.email || '').toLowerCase(), buka = !!ST.buka[kunci], pv = '';
    if (buka) {
      var simpan = ST.sesi, simpanSel = SELISIH_JAM;
      aturSesi(r);
      pv = '<div class="ts-pratinjau"><span class="ts-pratinjau-label">Pratinjau: yang dilihat ' + esc(s.nama) + ' di akunnya</span>' + kartuSesi() +
        '<p class="ts-catatan-kecil">Tombol Mulai sesi dan Selesai sesi hanya bisa ditekan dari akun ' + esc(s.nama) + ' sendiri, karena absen tercatat atas nama akun yang login.</p></div>';
      ST.sesi = simpan; SELISIH_JAM = simpanSel;
    }
    return '<div class="ts-absen-baris ts-sesi-rekap"><span class="ts-catatan-kecil">Sesi kerja · total ' + esc(menit ? durasiTeks(menit) : '0 mnt') + '</span>' + isi +
      '<button type="button" class="ts-tautan ts-tautan-tombol" data-ts-pv="' + esc(kunci) + '">' + (buka ? 'Tutup pratinjau' : 'Lihat tampilan admin') + '</button></div>' + pv;
  }
  function blokSedangIzin() {
    var hi = (ST.rekap && ST.rekap.hari_ini) || '';
    var daftar = (ST.izinSah || []).filter(function (p) { return /^(izin|sakit|cuti)$/.test(p.jenis) && p.tanggal_selesai >= hi; })
      .sort(function (a, b) { return a.tanggal_mulai < b.tanggal_mulai ? -1 : 1; });
    if (!daftar.length) return '';
    return '<section class="bd-kartu ts-blok" aria-labelledby="tsJudulIzin"><div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulIzin">Sedang &amp; akan izin</h2><span class="ts-angka">' + daftar.length + '</span></div><ul class="ts-aju-daftar">' +
      daftar.map(function (p) {
        return '<li><div><b>' + esc(p.nama || p.email) + '</b> <span class="ts-chip ts-chip-' + (p.tanggal_mulai <= hi ? 'tunda">Sedang izin' : 'awal">Akan izin') + '</span><br>' +
          esc(JENIS_AJU[p.jenis]) + ' · ' + esc(teksTanggalAju(p)) + '<br><small>Pengganti: ' + esc(p.pengganti || 'belum diisi') + (p.tugas_diserahkan ? ' · Tugas: ' + esc(p.tugas_diserahkan) : '') + '</small></div></li>';
      }).join('') + '</ul></section>';
  }
  function blokMenunggu() {
    var daftar = ST.pengajuanMenunggu || [];
    if (!daftar.length) return '';
    return '<section class="bd-kartu ts-blok ts-menunggu" aria-labelledby="tsJudulMenunggu"><div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulMenunggu">Menunggu persetujuan</h2><span class="ts-angka">' + daftar.length + '</span></div>' +
      '<ul class="ts-aju-daftar">' + daftar.map(function (p) {
        return '<li class="ts-aju-owner"><div><b>' + esc(p.nama || p.email) + '</b> · ' + esc(JENIS_AJU[p.jenis] || p.jenis) + ' · ' + esc(teksTanggalAju(p)) + (p.menyusul ? ' <span class="ts-chip ts-chip-hambat">Diajukan setelah sesi dimulai</span>' : '') +
          '<br><small>Alasan: ' + esc(p.alasan) + (p.pengganti ? ' · Pengganti: ' + esc(p.pengganti) : '') + (p.tugas_diserahkan ? '<br>Tugas diserahkan: ' + esc(p.tugas_diserahkan) : '') + '</small></div>' +
          '<div class="ts-aju-aksi"><input type="text" maxlength="200" placeholder="Catatan (opsional)" data-ts-catatan="' + p.id + '" aria-label="Catatan untuk ' + esc(p.nama || '') + '">' +
          '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-putus="' + p.id + '" data-ts-setuju="1">Setujui</button>' +
          '<button type="button" class="ts-tombol ts-tombol-tolak" data-ts-putus="' + p.id + '" data-ts-setuju="0">Tolak</button></div></li>';
      }).join('') + '</ul></section>';
  }
  function putuskan(id, setuju, tombol) {
    if (!setuju && !window.confirm('Tolak pengajuan ini?')) return;
    var inp = document.querySelector('[data-ts-catatan="' + id + '"]');
    tombol.disabled = true;
    rpc('pengajuan_putus', { p_id: id, p_setuju: setuju, p_catatan: inp ? inp.value : null }).then(function (d) {
      ST.pengajuanMenunggu = d || [];
      ST.bulanOwner = null;
      pesan(setuju ? 'Pengajuan disetujui. Absensi sudah diperbarui.' : 'Pengajuan ditolak.');
      muatRekap(ST.tanggalRekap || '');
    }).catch(function (e) { tombol.disabled = false; pesan(e.message, true); });
  }
  function eksporCsv() {
    var b = ST.bulanOwner;
    if (!b) return;
    var kol = ['Nama', 'Tanggal', 'Status', 'Jadwal masuk', 'Masuk', 'Selisih masuk (menit)', 'Ketepatan masuk', 'Jadwal pulang', 'Pulang', 'Selisih pulang (menit)', 'Ketepatan pulang', 'Dikoreksi', 'Catatan', 'Jeda (menit)'];
    var baris = [kol];
    (b.staf || []).forEach(function (s) {
      hariHari(b, s).forEach(function (x) {
        var a = x.absen, status;
        if (hadir(a)) status = a.lupa_pulang ? 'Hadir (lupa absen pulang)' : 'Hadir';
        else if (kodeIzin(a)) status = KODE_IZIN[a.kode];
        else if (x.menunggu) status = JENIS_AJU[x.menunggu.jenis] + ' (menunggu)';
        else if (x.libur) status = 'Libur';
        else if (x.hariIni) status = 'Belum absen';
        else status = 'Tidak absen';
        var im = infoMasuk(a), ip = infoPulang(a);
        baris.push([s.nama, x.tanggal, status, (a && a.jadwal_masuk) || '', hadir(a) ? jam(a.masuk_at) : '', a && a.selisih_masuk != null ? a.selisih_masuk : '',
          im ? im.teks : '', (a && a.jadwal_pulang) || '', a && a.pulang_at ? jam(a.pulang_at) : '', a && a.selisih_pulang != null ? a.selisih_pulang : '',
          ip ? ip.teks : '', a && a.dikoreksi ? 'Ya' : '', (a && a.catatan) || '', a && a.jeda ? a.jeda.menit : '']);
      });
    });
    var csv = '﻿' + baris.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
    var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    var a2 = document.createElement('a');
    a2.href = url; a2.download = 'absensi-' + b.awal.slice(0, 7) + '.csv';
    document.body.appendChild(a2); a2.click(); a2.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function rekapPatenHtml() {
    var r = ST.rekapPaten;
    if (!r || !r.staf || !r.staf.length) return '';
    return '<div class="ts-paten-rekap"><h3 class="ts-subjudul">Rekap jam paten bulan ini</h3>' +
      '<div class="ts-tabel-gulir"><table class="ts-tabel"><thead><tr><th>Staf</th><th>Dinilai</th><th>Tepat/awal</th><th>Telat izin</th><th>Telat tanpa izin</th><th>Izin</th><th>Tidak hadir tanpa izin</th><th>Tambahan</th></tr></thead><tbody>' +
      r.staf.map(function (s) {
        return '<tr><td>' + esc(s.nama) + '</td><td>' + s.wajib_dinilai + '</td><td>' + s.tepat_waktu + '</td><td>' + s.telat_izin + '</td><td' + (s.telat ? ' class="ts-merah"' : '') + '>' + s.telat + '</td><td>' + s.izin + (s.izin_menunggu ? ' (+' + s.izin_menunggu + ' menunggu)' : '') + '</td><td' + (s.alpa ? ' class="ts-merah"' : '') + '>' + s.alpa + '</td><td>' + s.tambahan + (s.menit_tambahan ? ' · ' + esc(durasiTeks(s.menit_tambahan)) : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="ts-catatan-kecil">Hanya sesi jam paten yang sudah lewat. Staf yang belum menandatangani Surat Kesepakatan dianggap wajib di semua sesi.</p></div>';
  }
  function renderBulanOwner() {
    var el = $('tsBulan'), b = ST.bulanOwner;
    if (!el || !adalahOwner()) return;
    var bulanIni = (ST.rekap && ST.rekap.hari_ini ? ST.rekap.hari_ini : '').slice(0, 7);
    var h = '<div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulBulan">Absensi bulanan</h2>' +
      '<input type="month" id="tsBulanPilih" aria-label="Pilih bulan" value="' + esc(b ? b.awal.slice(0, 7) : bulanIni) + '" max="' + esc(bulanIni) + '"></div>' +
      '<p class="ts-catatan-kecil">Lebih awal / tepat / terlambat dihitung dari jadwal masuk saat absen. Toleransi tepat waktu diatur per staf (bawaan 5 menit).</p>' +
      (b ? '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-csv>Unduh CSV bulan ini</button>' : '');
    h += rekapPatenHtml();
    if (!b) h += '<p class="bd-kosong">Memuat…</p>';
    else h += (b.staf || []).map(function (s) {
      var hari = hariHari(b, s), r = ringkasBulan(hari), buka = !!ST.buka['b:' + s.email];
      return '<div class="ts-bulan-orang"><div class="ts-orang-kepala"><div><b>' + esc(s.nama) + '</b><span>' + esc(teksJadwal(s.jadwal)) + ' · ' + esc(teksLibur(s.jadwal && s.jadwal.libur_rutin)) + '</span></div></div>' +
        chipRingkas(r) +
        '<button type="button" class="ts-tautan ts-tautan-tombol" data-ts-bulan-orang="' + esc(s.email) + '" aria-expanded="' + buka + '">' + (buka ? 'Tutup harian' : 'Lihat harian') + '</button>' +
        (buka ? daftarHari(hari, false) : '') + '</div>';
    }).join('');
    el.innerHTML = h;
  }
  function muatBulanOwner(bulan) {
    rpc('rekap_sesi_bulan', bulan ? { p_bulan: bulan + '-01' } : {}).then(function (d) { ST.rekapPaten = d; renderBulanOwner(); }).catch(function () { ST.rekapPaten = null; });
    rpc('absensi_bulan', bulan ? { p_bulan: bulan + '-01' } : {}).then(function (d) { ST.bulanOwner = d; renderBulanOwner(); })
      .catch(function (e) { var el = $('tsBulan'); if (el) el.innerHTML = '<p class="ts-pesan ts-pesan-buruk">Absensi bulanan belum bisa dimuat: ' + esc(e.message) + '</p>'; });
  }
  function renderRekap() {
    var w = wadah();
    var d = ST.rekap;
    if (!w || !d) return;
    var hariIni = (ST.status && ST.status.tanggal) || d.tanggal;
    var staf = d.staf || [];
    var hadir = 0, totalH = 0, doneH = 0, masalah = 0, tepat = 0, telat = 0;
    staf.forEach(function (s) {
      if (s.absen && s.absen.masuk_at) {
        hadir++;
        if (s.absen.kategori_masuk === 'telat') telat++;
        else if (s.absen.kategori_masuk) tepat++;
      }
      (s.tugas || []).forEach(function (t) {
        if (t.siklus === 'harian') { totalH++; if (t.status === 'Done') doneH++; }
        if (t.status === 'Pending' || t.status === 'Blocked' || t.lewat) masalah++;
      });
    });
    var h = '<h1 class="adm-dash-judul">' + (d.tanggal === hariIni ? 'Tim Hari Ini' : 'Rekap Tim') + '</h1>' +
      '<p class="adm-dash-sub">Absen dan tugas staf. Pembina tidak absen.</p>' +
      '<div class="ts-rekap-alat"><label for="tsTanggal">Tanggal</label><input type="date" id="tsTanggal" value="' + esc(d.tanggal) + '" max="' + esc(hariIni) + '">' +
      (d.tanggal !== hariIni ? '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-hariini>Hari ini</button>' : '') + '</div>' +
      '<div class="ts-ringkas">' +
        '<div><b>' + hadir + '/' + staf.length + '</b><span>hadir</span></div>' +
        '<div><b>' + tepat + '</b><span>tepat waktu / lebih awal</span></div>' +
        '<div class="' + (telat ? 'ts-ringkas-awas' : '') + '"><b>' + telat + '</b><span>terlambat</span></div>' +
        '<div class="' + (masalah ? 'ts-ringkas-awas' : '') + '"><b>' + doneH + '/' + totalH + '</b><span>tugas harian selesai' + (masalah ? ' · ' + masalah + ' perlu perhatian' : '') + '</span></div>' +
      '</div>' + htmlPesan('tsPesan') + '<div id="tsMenungguWadah">' + blokMenunggu() + '</div><div id="tsIzinWadah">' + blokSedangIzin() + '</div>';
    staf.forEach(function (s) {
      var th = (s.tugas || []).filter(function (t) { return t.siklus === 'harian'; });
      var n = hitung(th);
      var persen = n.total ? Math.round(n.Done / n.total * 100) : 0;
      var perhatian = (s.tugas || []).filter(function (t) { return t.status === 'Pending' || t.status === 'Blocked' || t.status === 'On Progress' || t.lewat; });
      var lainDikerjakan = (s.tugas || []).filter(function (t) { return t.siklus !== 'harian' && (t.status || t.tenggat); });
      var tambahan = s.tambahan || [];
      perhatian = perhatian.concat(tambahan.filter(function (t) { return t.status === 'Pending' || t.status === 'Blocked' || t.status === 'On Progress'; }));
      h += '<section class="bd-kartu ts-orang" aria-label="' + esc(s.nama) + '">' +
        '<div class="ts-orang-kepala"><div><b>' + esc(s.nama) + '</b><span>' + esc(PERAN[s.peran] || 'Staf') + ' · ' + esc(teksJadwal(s.jadwal)) + '</span></div></div>' +
        absenOrang(s, d) + sesiOrang(s) +
        '<div class="ts-blok-kepala"><span class="ts-catatan-kecil">Tugas harian</span><span class="ts-angka">' + n.Done + '/' + n.total + '</span></div>' +
        '<div class="ts-bar"><span style="width:' + persen + '%"></span></div>' +
        (tambahan.length ? '<p class="ts-catatan-kecil">Tugas tambahan: ' + hitung(tambahan).Done + '/' + tambahan.length + ' selesai</p>' : '');
      if (perhatian.length) {
        h += '<ul class="ts-perhatian">' + perhatian.map(function (t) {
          return '<li>' + (t.status ? '<span class="ts-chip ts-chip-' + KELAS[t.status] + '">' + esc(LABEL[t.status]) + '</span> ' : '') + (t.lewat ? chipTenggat(t) + ' ' : '') + esc(t.nama) +
            (t.status === 'On Progress' && t.mulai_at ? ' <span class="ts-waktu">sejak ' + esc(jam(t.mulai_at)) + '</span>' : '') +
            (t.alasan ? '<br><small>Alasan: ' + esc(t.alasan) + '</small>' : '') + '</li>';
        }).join('') + '</ul>';
      }
      var bukaDetail = !!ST.buka['o:' + s.email];
      h += '<button type="button" class="ts-tautan ts-tautan-tombol" data-ts-orang="' + esc(s.email) + '" aria-expanded="' + bukaDetail + '">' + (bukaDetail ? 'Tutup rincian' : 'Lihat semua tugas') + '</button>';
      if (bukaDetail) {
        h += '<ul class="ts-daftar ts-daftar-baca">' + th.concat(lainDikerjakan).concat(tambahan).map(function (t) {
          return '<li class="ts-item" data-status="' + esc(t.status || '') + '"><div class="ts-item-baris"><div class="ts-item-teks"><span class="ts-nama ts-nama-baca">' + esc(t.nama) + '</span><div class="ts-meta">' + keteranganStatus(t) +
            (t.prioritas ? '<span class="ts-chip ts-chip-' + (t.prioritas === 'urgent' ? 'hambat">Tambahan · urgent' : 'kosong">Tambahan') + '</span>' : '') + '</div>' +
            (t.alasan ? '<p class="ts-alasan">Alasan: ' + esc(t.alasan) + '</p>' : '') +
            (t.catatan ? '<p class="ts-catatan-isi">' + esc(t.catatan) + '</p>' : '') + '</div></div></li>';
        }).join('') + '</ul>';
      }
      h += '</section>';
    });
    h += '<section class="bd-kartu ts-bulan" id="tsBulan" aria-labelledby="tsJudulBulan"></section>';
    h += '<section class="bd-kartu ts-kelola" id="tsKelola" aria-labelledby="tsJudulKelola"></section>';
    w.innerHTML = h;
    w.setAttribute('data-ts-isi', '1');
    renderBulanOwner();
    renderKelola();
  }

  /* ---------- Kelola staf (Owner) ---------- */
  function renderKelola() {
    var el = $('tsKelola');
    if (!el || !adalahOwner()) return;
    var daftar = ST.stafDaftar || [];
    var ada = {};
    daftar.forEach(function (s) { ada[s.nama.toLowerCase()] = s; });
    var belum = CONTOH_STAF.filter(function (c) { return !ada[c.nama.toLowerCase()]; });
    var h = '<div class="ts-blok-kepala"><h2 class="bd-judul" id="tsJudulKelola">Kelola staf</h2><span class="ts-angka">' + daftar.filter(function (s) { return s.aktif; }).length + ' aktif</span></div>' +
      '<p class="ts-catatan-kecil">Staf yang terdaftar di sini bisa absen dan melihat tugasnya. Isi password bila staf belum punya akun: akunnya langsung dibuat dan staf bisa masuk dengan email dan password itu. Untuk staf yang sudah tersimpan, isi lagi email, nama, dan perannya lalu isi password. Staf HRD masuk ke panel HRD; staf lain selain After Sales dan Deal Maker hanya bisa membuka halaman Tugas.</p>' +
      '<p class="ts-pesan' + (ST.pesanKelola && ST.pesanKelola.buruk ? ' ts-pesan-buruk' : '') + '" id="tsPesanKelola" role="status" aria-live="polite"' + (ST.pesanKelola ? '' : ' hidden') + '>' + esc(ST.pesanKelola ? ST.pesanKelola.teks : '') + '</p>';
    if (belum.length) {
      h += '<p class="ts-subjudul">Belum terdaftar</p><div class="ts-contoh">' + belum.map(function (c) {
        return '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-contoh="' + esc(c.nama) + '">+ ' + esc(c.label) + '<small>' + esc(c.ket) + '</small></button>';
      }).join('') + '</div>';
    }
    h += '<form class="ts-form-staf" id="tsFormStaf" novalidate>' +
      '<label>Email<input type="email" name="email" required inputmode="email" autocomplete="off" placeholder="nama@gmail.com"></label>' +
      '<label>Nama<input type="text" name="nama" required maxlength="60" placeholder="Nama panggilan"></label>' +
      '<label>Peran<select name="peran">' + Object.keys(PERAN).map(function (k) { return '<option value="' + k + '">' + esc(PERAN[k]) + '</option>'; }).join('') + '</select></label>' +
      '<label>Ambil tugas dari logbook untuk<select name="kunci"><option value="">(tidak ada)</option>' + CONTOH_STAF.map(function (c) { return '<option value="' + esc(c.kunci) + '">' + esc(c.label) + '</option>'; }).join('') + '</select></label>' +
      '<label>Password akun (opsional, minimal 8 karakter)<input type="text" name="sandi" minlength="8" maxlength="72" autocomplete="new-password" placeholder="Kosongkan bila staf sudah punya akun"></label>' +
      '<button type="submit" class="ts-tombol ts-tombol-utama">Simpan staf</button></form>';
    h += '<ul class="ts-staf-daftar">' + daftar.map(function (s) {
      var j = s.jadwal || {}, buka = ST.aturJadwal === s.email;
      var li = '<li class="' + (s.aktif ? '' : 'ts-staf-nonaktif') + '"><div class="ts-staf-baris"><div><b>' + esc(s.nama) + '</b><span>' + esc(PERAN[s.peran] || s.peran) + ' · ' + esc(s.email) + ' · ' + s.jumlah_tugas + ' tugas</span>' +
        '<span>' + esc(teksJadwal(j)) + ' · ' + esc(teksLibur(j.libur_rutin)) + ' · toleransi ' + (j.toleransi == null ? 5 : j.toleransi) + ' mnt</span></div>' +
        '<div class="ts-staf-aksi"><button type="button" class="ts-tombol ts-tombol-kedua" data-ts-jadwal="' + esc(s.email) + '" aria-expanded="' + buka + '">Atur jadwal</button>' +
        '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-aktif="' + esc(s.email) + '" data-ts-nilai="' + (s.aktif ? '0' : '1') + '">' + (s.aktif ? 'Nonaktifkan' : 'Aktifkan') + '</button></div></div>';
      if (buka) {
        li += '<form class="ts-form-staf ts-form-jadwal" id="tsFormJadwal" data-email="' + esc(s.email) + '" novalidate>' +
          '<label>Jam masuk<input type="time" name="masuk" value="' + esc(j.jam_masuk || '') + '"></label>' +
          '<label>Jam pulang<input type="time" name="pulang" value="' + esc(j.jam_pulang || '') + '"></label>' +
          '<fieldset class="ts-libur"><legend>Libur rutin</legend>' + [1, 2, 3, 4, 5, 6, 7].map(function (x) {
            return '<label><input type="checkbox" name="libur" value="' + x + '"' + ((j.libur_rutin || []).indexOf(x) > -1 ? ' checked' : '') + '> ' + HARI[x] + '</label>';
          }).join('') + '</fieldset>' +
          '<label>Toleransi tepat waktu (menit)<input type="number" name="toleransi" min="0" max="120" step="1" value="' + (j.toleransi == null ? 5 : j.toleransi) + '"></label>' +
          '<details class="ts-penuh ts-shift"' + (adaShift(j) ? ' open' : '') + '><summary>Shift berbeda per hari (opsional)</summary>' +
          '<p class="ts-catatan-kecil">Isi hanya hari yang jamnya beda dari jam di atas. Kosong = ikut jam di atas.</p>' +
          '<div class="ts-shift-grid">' + [1, 2, 3, 4, 5, 6, 7].map(function (x) {
            var sh = (j.per_hari || {})[String(x)] || {};
            return '<span class="ts-shift-hari">' + HARI[x] + '</span>' +
              '<input type="time" name="shift_masuk_' + x + '" aria-label="Masuk ' + HARI[x] + '" value="' + esc(sh.masuk || '') + '">' +
              '<input type="time" name="shift_pulang_' + x + '" aria-label="Pulang ' + HARI[x] + '" value="' + esc(sh.pulang || '') + '">';
          }).join('') + '</div></details>' +
          '<button type="submit" class="ts-tombol ts-tombol-utama">Simpan jadwal</button></form>';
      }
      return li + '</li>';
    }).join('') + '</ul>';
    h += blokSinkron();
    el.innerHTML = h;
  }
  /* Sinkron ke Google Sheet: Owner membuat kunci, lalu memasangnya di Apps Script Logbook (data/sinkron-logbook.gs). */
  function blokSinkron() {
    var st = ST.sinkron, k = ST.kunciBaru;
    var ket = st === undefined ? 'Memuat status…' : !st ? 'Belum diaktifkan.' :
      'Kunci dibuat ' + tglPendek(String(st.dibuat_at).slice(0, 10)) + ' ' + jam(st.dibuat_at) + ' · ' +
      (st.dipakai_at ? 'sinkron terakhir ' + tglPendek(String(st.dipakai_at).slice(0, 10)) + ' ' + jam(st.dipakai_at) : 'belum pernah dipakai Sheet');
    return '<div class="ts-sinkron"><p class="ts-subjudul">Sinkron ke Google Sheet</p>' +
      '<p class="ts-catatan-kecil">Absensi dan status tugas ditulis tiap jam ke Logbook Admin MTO v2, di sheet "🔄 Web Absensi" dan "🔄 Web Tugas". Sheet lain tidak disentuh. ' + esc(ket) + '</p>' +
      (k ? '<label class="ts-penuh">Kunci (hanya tampil sekali, simpan sekarang)<input type="text" id="tsKunci" readonly value="' + esc(k) + '"></label>' +
        '<ol class="ts-langkah"><li>Buka Logbook Admin MTO v2 → Ekstensi → Apps Script.</li><li>Tempel isi <a href="data/sinkron-logbook.gs" target="_blank" rel="noopener">skrip sinkron</a>, lalu Simpan.</li>' +
        '<li>Muat ulang Sheet → menu MTO Sinkron → Masukkan kunci → tempel kunci di atas.</li><li>MTO Sinkron → Aktifkan sinkron tiap jam.</li></ol>' : '') +
      '<div class="ts-tombol-grup">' + (k ? '<button type="button" class="ts-tombol ts-tombol-utama" data-ts-salin-kunci>Salin kunci</button>' : '') +
      '<button type="button" class="ts-tombol ts-tombol-kedua" data-ts-kunci-baru>' + (st ? 'Buat kunci baru' : 'Buat kunci sinkron') + '</button></div></div>';
  }
  function muatSinkron() {
    rpc('sinkron_status').then(function (d) { ST.sinkron = d || null; renderKelola(); }).catch(function () { ST.sinkron = null; renderKelola(); });
  }
  function buatKunci(tombol) {
    if (ST.sinkron && !window.confirm('Buat kunci baru? Kunci lama langsung tidak berlaku, jadi kunci di Apps Script harus diganti.')) return;
    tombol.disabled = true;
    rpc('sinkron_kunci_buat').then(function (k) {
      ST.kunciBaru = k;
      pesanKelola('Kunci sinkron dibuat. Salin dan pasang di Apps Script sekarang; kunci tidak bisa dilihat lagi setelah halaman dimuat ulang.');
      muatSinkron();
    }).catch(function (e) { tombol.disabled = false; pesanKelola(e.message, true); });
  }
  function pesanKelola(t, buruk) {
    ST.pesanKelola = t ? { teks: t, buruk: !!buruk } : null;
    var el = $('tsPesanKelola');
    if (!el) return;
    el.textContent = t || '';
    el.className = 'ts-pesan' + (buruk ? ' ts-pesan-buruk' : '');
    el.hidden = !t;
  }
  function simpanStaf(f) {
    var email = (f.email.value || '').trim(), nama = (f.nama.value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { pesanKelola('Tulis email yang benar.', true); f.email.focus(); return; }
    if (!nama) { pesanKelola('Tulis nama staf.', true); f.nama.focus(); return; }
    var sandi = f.sandi ? f.sandi.value : '';
    if (sandi && sandi.length < 8) { pesanKelola('Password minimal 8 karakter.', true); f.sandi.focus(); return; }
    var tombol = f.querySelector('button[type=submit]');
    tombol.disabled = true;
    rpc('staf_tambah', { p_email: email, p_nama: nama, p_peran: f.peran.value, p_tugas_dari: f.kunci.value || null }).then(function (d) {
      ST.stafDaftar = d || [];
      if (!sandi) {
        renderKelola();
        pesanKelola(nama + ' tersimpan. Bila belum punya akun, isi lagi formulir ini dengan password, atau minta ' + nama + ' membuat akun di halaman Masuk dengan email ' + email + '.');
        muatRekap(ST.tanggalRekap || '');
        return;
      }
      return sb().functions.invoke('staf-akun', { body: { email: email, password: sandi } }).then(function (r) {
        var hasil = r && r.data, gagal = r && r.error;
        renderKelola();
        if (hasil && hasil.status === 'dibuat') pesanKelola(nama + ' tersimpan dan akunnya sudah dibuat. Kirimkan ke ' + nama + ': email ' + email + ' dan password yang tadi Bapak isi, lalu masuk di mahkotatahfizh.com/login.');
        else if (hasil && hasil.status === 'sudah_ada') pesanKelola(nama + ' tersimpan. Email ini sudah punya akun, jadi password tidak diubah. Bila lupa, ' + nama + ' bisa memakai "Lupa password" di halaman Masuk.');
        else pesanKelola(nama + ' tersimpan, tetapi akun belum berhasil dibuat' + (gagal && gagal.message ? ' (' + gagal.message + ')' : '') + '. Coba simpan lagi dengan password.', true);
        muatRekap(ST.tanggalRekap || '');
      });
    }).catch(function (e) { tombol.disabled = false; pesanKelola(e.message, true); });
  }
  function simpanJadwal(f) {
    var libur = [].map.call(f.querySelectorAll('input[name=libur]:checked'), function (x) { return +x.value; });
    var tol = parseInt(f.toleransi.value, 10);
    if (isNaN(tol) || tol < 0 || tol > 120) { pesanKelola('Toleransi harus 0 sampai 120 menit.', true); return; }
    var shift = {}, salahShift = '';
    [1, 2, 3, 4, 5, 6, 7].forEach(function (x) {
      var m = f['shift_masuk_' + x], pl = f['shift_pulang_' + x];
      if (!m) return;
      if (!m.value && pl.value) salahShift = HARI[x];
      if (m.value) shift[String(x)] = { masuk: m.value, pulang: pl.value || '' };
    });
    if (salahShift) { pesanKelola('Shift ' + salahShift + ': isi jam masuknya juga.', true); return; }
    var tombol = f.querySelector('button[type=submit]');
    tombol.disabled = true;
    var email = f.getAttribute('data-email');
    rpc('staf_atur_jadwal', { p_email: email, p_jam_masuk: f.masuk.value || null, p_jam_pulang: f.pulang.value || null, p_libur: libur, p_toleransi: tol }).then(function () {
      return rpc('staf_atur_shift', { p_email: email, p_per_hari: shift });
    }).then(function (d) {
      ST.stafDaftar = d || [];
      ST.aturJadwal = null;
      pesanKelola('Jadwal tersimpan. Berlaku untuk absen berikutnya; absen yang sudah tercatat tidak berubah.');
      ST.bulanOwner = null;
      muatRekap(ST.tanggalRekap || '');
    }).catch(function (e) { tombol.disabled = false; pesanKelola(e.message, true); });
  }
  function aturAktif(email, aktif, tombol) {
    if (!aktif && !window.confirm('Nonaktifkan staf ini? Ia tidak bisa absen dan tidak muncul di rekap sampai diaktifkan lagi.')) return;
    tombol.disabled = true;
    rpc('staf_atur_aktif', { p_email: email, p_aktif: aktif }).then(function (d) {
      ST.stafDaftar = d || [];
      renderKelola();
      muatRekap(ST.tanggalRekap || '');
    }).catch(function (e) { tombol.disabled = false; pesanKelola(e.message, true); });
  }

  /* ---------- Navigasi: menu bawah "Tugas" hanya untuk tampilan Deal Maker (menunya sedikit).
     Owner dan After Sales membuka halaman ini lewat strip absen / kartu di Beranda, dan menu samping di desktop. ---------- */
  function aturNav() {
    var t = document.body.getAttribute('data-tampilan');
    var peran = window.MTO_ADMIN && window.MTO_ADMIN.peran;
    var dm = peran === 'dealmaker' || t === 'dealmaker' || t === 'aftersales' || peran === 'aftersales' || peran === 'staf';
    var hp = $('navTugasHp');
    if (hp) hp.classList.toggle('ts-sembunyi', !dm);
    var sisi = document.querySelector('#navTugas a');
    if (sisi && sisi.lastChild && sisi.lastChild.nodeType === 3) sisi.lastChild.textContent = adalahOwner() && !dm ? 'Tim' : 'Tugas';
  }
  /* Kartu ringkas di Beranda Owner: hadir, tugas harian selesai, dan yang tertunda/terhambat. */
  function kartuBerandaOwner() {
    if (!adalahOwner()) return;
    var induk = $('obBeranda');
    if (!induk) return;
    rpc('pengajuan_daftar', { p_status: 'menunggu' }).then(function (x) { ST.pengajuanMenunggu = x || []; }).catch(function () { /* abaikan */ })
      .then(function () { return rpc('rekap_tim'); }).then(function (d) {
      var staf = (d && d.staf) || [];
      var hadir = 0, total = 0, selesai = 0, masalah = 0;
      staf.forEach(function (s) {
        if (s.absen && s.absen.masuk_at) hadir++;
        (s.tugas || []).forEach(function (t) {
          if (t.siklus === 'harian') { total++; if (t.status === 'Done') selesai++; }
          if (t.status === 'Pending' || t.status === 'Blocked' || t.lewat) masalah++;
        });
      });
      var el = $('tsOb');
      if (!el) {
        el = document.createElement('a');
        el.id = 'tsOb';
        el.href = '#tugas';
        el.className = 'bd-kartu ts-ob';
        var slot = $('obTimSlot'), sub = $('obSub');
        if (slot) slot.appendChild(el);
        else if (sub && sub.parentNode === induk) induk.insertBefore(el, sub.nextSibling); else induk.insertBefore(el, induk.firstChild);
      }
      var tunggu = (ST.pengajuanMenunggu || []).length;
      el.innerHTML = '<span class="ts-ob-judul">Tim hari ini</span>' +
        '<span class="ts-ob-isi"><b>' + hadir + '/' + staf.length + '</b> hadir · <b>' + selesai + '/' + total + '</b> tugas harian selesai' +
        (masalah ? ' · <b class="ts-ob-awas">' + masalah + '</b> perlu perhatian' : '') +
        (tunggu ? ' · <b class="ts-ob-awas">' + tunggu + '</b> pengajuan menunggu' : '') + '</span><span class="ts-ob-panah" aria-hidden="true">›</span>';
    }).catch(function () { /* rekap belum tersedia: kartu tidak ditampilkan */ });
  }

  /* ---------- Event ---------- */
  function pasangEvent() {
    var w = wadah();
    if (!w || w.getAttribute('data-ts-event')) return;
    w.setAttribute('data-ts-event', '1');
    w.addEventListener('click', function (e) {
      var b;
      if ((b = e.target.closest('[data-ts-pv]'))) { var kp = b.getAttribute('data-ts-pv'); ST.buka[kp] = !ST.buka[kp]; return renderRekap(); }
      if (klikSesi(e) || klikJeda(e)) return;
      if ((b = e.target.closest('[data-ts-masuk]'))) return absenMasuk(b);
      if ((b = e.target.closest('[data-ts-pulang]'))) return absenPulang(b);
      if ((b = e.target.closest('[data-ts-detail]'))) { var i = b.getAttribute('data-ts-detail'); ST.buka[i] = !ST.buka[i]; return renderHalaman(); }
      if ((b = e.target.closest('[data-ts-menu]'))) { var m = b.getAttribute('data-ts-menu'); ST.menu = ST.menu === m ? null : m; ST.alasanUntuk = null; ST.catatanUntuk = null; return renderHalaman(); }
      if ((b = e.target.closest('[data-ts-alasan]'))) { ST.alasanUntuk = { id: b.getAttribute('data-ts-id'), status: b.getAttribute('data-ts-alasan') }; ST.catatanUntuk = null; return renderHalaman(); }
      if ((b = e.target.closest('[data-ts-catat]'))) { ST.catatanUntuk = b.getAttribute('data-ts-catat'); ST.alasanUntuk = null; return renderHalaman(); }
      if ((b = e.target.closest('[data-ts-status]'))) return ubahStatus(b.getAttribute('data-ts-id'), b.getAttribute('data-ts-status'), null, b);
      if ((b = e.target.closest('[data-ts-hari]'))) {
        var geser = +b.getAttribute('data-ts-hari');
        ST.lihat = geser === 0 ? '' : geserTanggal(ST.tglTugas || ST.hariIniTugas, geser);
        if (ST.lihat === ST.hariIniTugas) ST.lihat = '';
        ST.menu = null; ST.formTambah = false; ST.catatanUntuk = null; ST.alasanUntuk = null;
        return muatHalaman();
      }
      if ((b = e.target.closest('[data-ts-tambah-buka]'))) { ST.formTambah = b.getAttribute('data-ts-tambah-buka') === '1'; return renderHalaman(); }
      if ((b = e.target.closest('[data-ts-pindah]'))) {
        var ke = b.getAttribute('data-ts-ke') === '1' ? geserTanggal(ST.hariIniTugas, 1) : ST.hariIniTugas;
        b.disabled = true;
        return rpc('tambahan_pindah', { p_id: +b.getAttribute('data-ts-pindah'), p_tanggal: ke }).then(function () {
          ST.menu = null; pesan(ke === ST.hariIniTugas ? 'Tugas dipindah ke hari ini.' : 'Tugas dipindah ke besok.'); muatHalaman();
        }).catch(function (er) { b.disabled = false; pesan(er.message, true); });
      }
      if ((b = e.target.closest('[data-ts-hapus-tb]'))) {
        if (!window.confirm('Hapus tugas tambahan ini?')) return;
        b.disabled = true;
        return rpc('tambahan_hapus', { p_id: +b.getAttribute('data-ts-hapus-tb') }).then(function () { ST.menu = null; pesan('Tugas dihapus.'); muatHalaman(); })
          .catch(function (er) { b.disabled = false; pesan(er.message, true); });
      }
      if ((b = e.target.closest('[data-ts-orang]'))) { var k = 'o:' + b.getAttribute('data-ts-orang'); ST.buka[k] = !ST.buka[k]; return renderRekap(); }
      if (e.target.closest('[data-ts-hariini]')) { ST.tanggalRekap = ''; return muatRekap(''); }
      if ((b = e.target.closest('[data-ts-contoh]'))) {
        var c = CONTOH_STAF.filter(function (x) { return x.nama === b.getAttribute('data-ts-contoh'); })[0], f2 = $('tsFormStaf');
        if (c && f2) { f2.nama.value = c.nama; f2.peran.value = c.peran; f2.kunci.value = c.kunci; f2.email.focus(); pesanKelola('Isi email ' + c.label + ', lalu Simpan staf.'); }
        return;
      }
      if ((b = e.target.closest('[data-ts-aktif]'))) return aturAktif(b.getAttribute('data-ts-aktif'), b.getAttribute('data-ts-nilai') === '1', b);
      if ((b = e.target.closest('[data-ts-izin-sesi]'))) {
        ST.formAju = 'sesi'; ST.prefillAju = { sesi: b.getAttribute('data-ts-izin-sesi'), tanggal: b.getAttribute('data-ts-tgl') };
        renderHalaman();
        var fs = $('tsFormSesi'); if (fs) { fs.scrollIntoView({ behavior: 'smooth', block: 'center' }); fs.alasan.focus(); }
        return;
      }
      if ((b = e.target.closest('[data-ts-aju]'))) { ST.formAju = b.getAttribute('data-ts-aju') || null; ST.prefillAju = null; return renderHalaman(); }
      if ((b = e.target.closest('[data-ts-koreksi]'))) {
        ST.formAju = 'koreksi'; ST.prefillAju = { jenis: b.getAttribute('data-ts-koreksi'), tanggal: b.getAttribute('data-ts-tgl'), sesi: b.getAttribute('data-ts-sesi') };
        renderHalaman();
        var fk = $('tsFormKoreksi'); if (fk) { fk.scrollIntoView({ behavior: 'smooth', block: 'center' }); fk.jam.focus(); }
        return;
      }
      if ((b = e.target.closest('[data-ts-batal-aju]'))) {
        if (!window.confirm('Batalkan pengajuan ini?')) return;
        b.disabled = true;
        return rpc('pengajuan_batal', { p_id: +b.getAttribute('data-ts-batal-aju') }).then(function (d) { ST.pengajuanSaya = d || []; pesan('Pengajuan dibatalkan.'); renderHalaman(); })
          .catch(function (er) { b.disabled = false; pesan(er.message, true); });
      }
      if ((b = e.target.closest('[data-ts-putus]'))) return putuskan(+b.getAttribute('data-ts-putus'), b.getAttribute('data-ts-setuju') === '1', b);
      if (e.target.closest('[data-ts-csv]')) return eksporCsv();
      if ((b = e.target.closest('[data-ts-kunci-baru]'))) return buatKunci(b);
      if ((b = e.target.closest('[data-ts-salin-kunci]'))) {
        var inp = $('tsKunci');
        if (inp) {
          inp.select();
          var ok = function () { pesanKelola('Kunci tersalin.'); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inp.value).then(ok, function () { document.execCommand('copy'); ok(); });
          else { document.execCommand('copy'); ok(); }
        }
        return;
      }
      if ((b = e.target.closest('[data-ts-jadwal]'))) { var em = b.getAttribute('data-ts-jadwal'); ST.aturJadwal = ST.aturJadwal === em ? null : em; return renderKelola(); }
      if ((b = e.target.closest('[data-ts-bulan-orang]'))) { var kb = 'b:' + b.getAttribute('data-ts-bulan-orang'); ST.buka[kb] = !ST.buka[kb]; return renderBulanOwner(); }
    });
    w.addEventListener('submit', function (e) {
      if (e.target.id === 'tsFormStaf') { e.preventDefault(); return simpanStaf(e.target); }
      if (e.target.id === 'tsFormJadwal') { e.preventDefault(); return simpanJadwal(e.target); }
      if (e.target.id === 'tsFormIzin' || e.target.id === 'tsFormKoreksi' || e.target.id === 'tsFormSesi') { e.preventDefault(); return kirimPengajuan(e.target); }
      if (e.target.id === 'tsFormTambah') {
        e.preventDefault();
        var ft = e.target, nama = (ft.nama.value || '').trim();
        if (!nama) { pesan('Tulis nama tugasnya.', true); ft.nama.focus(); return; }
        var tb2 = ft.querySelector('button[type=submit]'); tb2.disabled = true;
        return rpc('tambahan_buat', { p_nama: nama, p_tanggal: ST.tglTugas || null, p_prioritas: ft.urgent.checked ? 'urgent' : 'normal' }).then(function () {
          ST.formTambah = false; pesan('Tugas ditambahkan.'); muatHalaman();
        }).catch(function (er) { tb2.disabled = false; pesan(er.message, true); });
      }
      var fc = e.target.closest('[data-ts-form-catat]');
      if (fc) {
        e.preventDefault();
        var kc = fc.getAttribute('data-ts-form-catat'), isi = (fc.querySelector('textarea').value || '').trim(), tbc = fc.querySelector('button');
        tbc.disabled = true;
        var tbk = kc.charAt(0) === 't', idc = +kc.slice(1);
        return (tbk ? rpc('tambahan_catatan', { p_id: idc, p_catatan: isi }) : rpc('tugas_catatan', { p_tugas: idc, p_catatan: isi })).then(function () {
          (tbk ? ST.tambahan.concat(ST.tertunda) : ST.tugas).forEach(function (t) { if (t.id === idc) t.catatan = isi || null; });
          ST.catatanUntuk = null; ST.menu = null; pesan(isi ? 'Catatan tersimpan.' : 'Catatan dihapus.'); renderHalaman();
        }).catch(function (er) { tbc.disabled = false; pesan(er.message, true); });
      }
      var f = e.target.closest('[data-ts-form]');
      if (!f) return;
      e.preventDefault();
      var teks = (f.querySelector('textarea').value || '').trim();
      if (!teks) { pesan('Tulis alasannya dulu.', true); return; }
      ubahStatus(f.getAttribute('data-ts-form'), f.getAttribute('data-ts-jenis'), teks, f.querySelector('button'));
    });
    w.addEventListener('change', function (e) {
      if (e.target.id === 'tsTanggal' && e.target.value) muatRekap(e.target.value);
      if (e.target.id === 'tsBulanPilih' && e.target.value) { ST.bulanOwner = null; renderBulanOwner(); muatBulanOwner(e.target.value); }
    });
    w.addEventListener('toggle', function (e) {
      if (e.target.classList && e.target.classList.contains('ts-lain')) ST.lainBuka = e.target.open;
      if (e.target.hasAttribute && e.target.hasAttribute('data-ts-riwayat') && e.target.open !== !!ST.riwayatBuka) {
        ST.riwayatBuka = e.target.open;
        if (ST.riwayatBuka && !ST.bulanSaya) rpc('absensi_bulan').then(function (d) { ST.bulanSaya = d; renderHalaman(); }).catch(function (er) { pesan(er.message, true); });
        renderHalaman();
      }
    }, true);
  }

  /* Perbarui keterangan "sejak … · x mnt" setiap menit tanpa memuat ulang. */
  setInterval(function () {
    if (!diHalamanTugas() || document.hidden) return;
    var semua = document.querySelectorAll('[data-ts-mulai]');
    for (var i = 0; i < semua.length; i++) {
      var iso = semua[i].getAttribute('data-ts-mulai');
      semua[i].textContent = 'sejak ' + jam(iso) + ' · ' + lama(iso);
    }
  }, 60000);

  /* Muat data staf (status, sesi, tugas). Dipakai saat mulai dan saat Owner berganti tampilan. */
  function muatDataStaf() {
    return rpc('absen_status_saya').then(function (d) {
      ST.status = d;
      renderStrip();
      if (d && d.staf) {
        rpc('sesi_hari_ini').then(function (x) { aturSesi(x); renderStrip(); if (diHalamanTugas()) renderHalaman(); }).catch(function () { /* belum tersedia */ });
        /* Muat tugas sekali agar strip bisa menampilkan progres harian */
        return rpc('tugas_saya').then(function (t) { if (!ST.lihat) aturData(t); else ST.tugasHariIni = (t && t.tugas) || []; renderStrip(); });
      }
    }).catch(function () { /* fungsi belum tersedia: strip tidak ditampilkan */ });
  }
  function tandaiLihat() {
    var on = !!lihatSebagai() && !(window.MTO_TRIAL && window.MTO_TRIAL.aktif());
    document.body.classList.toggle('mto-mode-lihat', on);
  }
  function gantiLihat() {
    tandaiLihat();
    ST.status = null; ST.sesi = null; ST.tugas = []; ST.tugasHariIni = null; ST.tambahan = []; ST.tertunda = [];
    ST.lihat = ''; ST.tglTugas = ''; ST.pengajuanSaya = null; ST.bulanSaya = null; ST.riwayatBuka = false;
    ST.buka = {}; ST.menu = null; ST.alasanUntuk = null; ST.catatanUntuk = null; ST.formTambah = false;
    var w = wadah(); if (w) { w.removeAttribute('data-ts-isi'); w.innerHTML = ''; }
    renderStrip();
    aturNav();
    muatDataStaf().then(function () { if (diHalamanTugas()) muatHalaman(); });
  }
  /* Penjaga klik di mode lihat: hanya tombol untuk melihat (ganti hari, buka detail/riwayat, buka/tutup/cetak surat) yang jalan. */
  var BOLEH_LIHAT = '[data-ts-hari],[data-ts-detail],[data-ts-riwayat],summary,[data-ks-buka],[data-ks-tutup],[data-ks-cetak]';
  function jagaMode(e) {
    if (!lihatSebagai() || (window.MTO_TRIAL && window.MTO_TRIAL.aktif())) return;
    var t = e.target;
    if (!t || !t.closest) return;
    var area = t.closest('#tsHalaman,#tsStrip,#ksWadah,#ksStrip,#ksLembar');
    if (!area) return;
    if (e.type === 'submit') { e.preventDefault(); e.stopPropagation(); return beriTahuLihat(); }
    var kendali = t.closest('button,input,select,textarea,label,a[href],summary,[role="button"]');
    if (!kendali || !area.contains(kendali)) return;
    if (kendali.matches(BOLEH_LIHAT) || t.closest(BOLEH_LIHAT)) return;
    e.preventDefault(); e.stopPropagation();
    beriTahuLihat();
  }
  function beriTahuLihat() {
    if (diHalamanTugas()) pesan('Mode lihat: tombol ini hanya bisa ditekan oleh admin itu sendiri.', true);
  }
  document.addEventListener('click', jagaMode, true);
  document.addEventListener('submit', jagaMode, true);
  document.addEventListener('change', function (e) { if (lihatSebagai() && !(window.MTO_TRIAL && window.MTO_TRIAL.aktif()) && e.target && e.target.closest && e.target.closest('#tsHalaman,#ksWadah,#ksLembar') && !e.target.closest('[data-ts-riwayat]')) { e.stopPropagation(); } }, true);
  /* Mirroring: segarkan data admin yang sedang dilihat tiap 30 detik */
  setInterval(function () {
    if (!lihatSebagai() || !diHalamanTugas() || document.hidden) return;
    muatDataStaf().then(function () { muatHalaman(); });
  }, 30000);

  function mulai() {
    ST.siap = true;
    tandaiLihat();
    document.addEventListener('mto-lihat-ganti', gantiLihat);
    pasangEvent();
    aturNav();
    try { new MutationObserver(aturNav).observe(document.body, { attributes: true, attributeFilter: ['data-tampilan'] }); } catch (e) { /* abaikan */ }
    kartuBerandaOwner();
    muatDataStaf().then(function () { if (diHalamanTugas()) muatHalaman(); });
    window.addEventListener('hashchange', function () {
      aturNav();
      renderStrip();
      if ((location.hash || '') === '#dashboard') kartuBerandaOwner();
      if (diHalamanTugas()) muatHalaman();
    });
  }

  /* Tunggu halaman admin selesai menentukan sesi dan peran (window.MTO_ADMIN). */
  var coba = 0;
  (function tunggu() {
    if (window.MTO_ADMIN && window.MTO_ADMIN.sb) return mulai();
    if (++coba > 150) return;
    setTimeout(tunggu, 200);
  })();

  window.MTO_TUGAS = { muat: function () { muatHalaman(); }, segarkan: function () { renderStrip(); } };
})();
