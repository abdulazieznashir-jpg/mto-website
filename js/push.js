/* Notifikasi push untuk admin: kartu "Notifikasi di HP dan laptop" dengan tombol nyalakan, tes, matikan, dan tutorial. */
(function () {
  var URL_SW = '/sw.js';
  function el(t, k, x) { var e = document.createElement(t); if (k) e.className = k; if (x !== undefined) e.textContent = x; return e; }
  function b64(s) { var p = '='.repeat((4 - s.length % 4) % 4), r = (s + p).replace(/-/g, '+').replace(/_/g, '/'), raw = atob(r), a = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i); return a; }
  function ke64(buf) { var a = new Uint8Array(buf), s = ''; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  var ua = navigator.userAgent || '';
  var iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var mandiri = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var mendukung = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function namaPerangkat() {
    var os = iOS ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Perangkat';
    var br = /Edg\//.test(ua) ? 'Edge' : /Firefox/.test(ua) ? 'Firefox' : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
    return os + (br ? ' · ' + br : '');
  }
  var URL_BUKA = '/admin';
  function bangun(sb, indukPilih, sebelumPilih, urlBuka) {
    var induk = indukPilih ? document.querySelector(indukPilih) : document.querySelector('[data-view="notifikasi"] .nt-wrap');
    if (!induk || document.getElementById('puKartu')) return;
    if (urlBuka) URL_BUKA = urlBuka;
    var kartu = el('section', 'pu-kartu'); kartu.id = 'puKartu';
    kartu.appendChild(el('h2', '', 'Notifikasi di HP dan laptop'));
    kartu.appendChild(el('p', '', 'Nyalakan agar kabar penting (pembayaran masuk, peserta baru, masalah) muncul di perangkat ini walaupun situs sedang tidak dibuka.'));
    var status = el('span', 'pu-status', 'Memeriksa…');
    var aksi = el('div', 'pu-aksi');
    var bNyala = el('button', 'pu-utama', 'Nyalakan notifikasi'); bNyala.type = 'button';
    var bTes = el('button', '', 'Kirim tes'); bTes.type = 'button';
    var bMati = el('button', '', 'Matikan di perangkat ini'); bMati.type = 'button';
    aksi.appendChild(bNyala); aksi.appendChild(bTes); aksi.appendChild(bMati);
    var pesan = el('p', 'pu-pesan'); pesan.setAttribute('role', 'status');
    kartu.appendChild(status); kartu.appendChild(aksi); kartu.appendChild(pesan);
    /* tutorial */
    var tab = el('div', 'pu-tab'); tab.setAttribute('role', 'tablist');
    var isi = el('div', '');
    var alamat = 'mahkotatahfizh.com' + (indukPilih ? '/keuangan' : '/admin');
    var panduan = {
      Android: { l: ['Buka situs di <b>Chrome</b>: ' + alamat + ', lalu masuk.', 'Buka menu <b>Notifikasi</b> di admin, tekan <b>Nyalakan notifikasi</b>.', 'Saat muncul pertanyaan "Izinkan notifikasi?", pilih <b>Izinkan</b>.', 'Tekan <b>Kirim tes</b>. Notifikasi akan muncul di bagian atas layar.', 'Agar lebih rapi: menu titik tiga di Chrome → <b>Tambahkan ke layar utama</b>.'], c: 'Kalau tidak muncul: Pengaturan HP → Aplikasi → Chrome → Notifikasi, pastikan menyala. Matikan juga mode hemat baterai untuk Chrome.' },
      iPhone: { l: ['Pastikan iPhone memakai <b>iOS 16.4 atau lebih baru</b> (Pengaturan → Umum → Info).', 'Buka situs di <b>Safari</b> (bukan Chrome): ' + alamat + '.', 'Tekan tombol <b>Bagikan</b> (kotak dengan panah ke atas) → <b>Tambah ke Layar Utama</b> → <b>Tambah</b>.', 'Tutup Safari. Buka <b>ikon Mahkota di layar utama</b>, lalu masuk.', 'Di menu <b>Notifikasi</b> (tab Notifikasi), tekan <b>Nyalakan notifikasi</b> dan pilih <b>Izinkan</b>.', 'Tekan <b>Kirim tes</b>.'], c: 'Di iPhone, notifikasi hanya bisa dinyalakan dari ikon di layar utama, bukan dari Safari biasa. Kalau tombol Nyalakan tidak berfungsi, cek langkah 3 dan 4.' },
      Laptop: { l: ['Buka situs di <b>Chrome, Edge, atau Firefox</b>: ' + alamat + ', lalu masuk.', 'Buka menu <b>Notifikasi</b>, tekan <b>Nyalakan notifikasi</b>.', 'Pilih <b>Izinkan</b> pada kotak di dekat bilah alamat.', 'Tekan <b>Kirim tes</b>. Notifikasi muncul di pojok layar.'], c: 'Kalau sudah terlanjur memilih Blokir: klik ikon gembok di bilah alamat → Notifikasi → Izinkan. Pastikan Windows/macOS tidak dalam mode Jangan Ganggu.' }
    };
    function tampil(nama) {
      var btn = tab.querySelectorAll('button'); for (var i = 0; i < btn.length; i++) btn[i].setAttribute('aria-selected', String(btn[i].textContent === nama));
      isi.innerHTML = ''; var ol = el('ol', 'pu-langkah'); panduan[nama].l.forEach(function (t) { var li = el('li'); li.innerHTML = t; ol.appendChild(li); });
      isi.appendChild(ol); isi.appendChild(el('p', 'pu-catatan', panduan[nama].c));
    }
    Object.keys(panduan).forEach(function (n) { var b = el('button', '', n); b.type = 'button'; b.setAttribute('role', 'tab'); b.addEventListener('click', function () { tampil(n); }); tab.appendChild(b); });
    kartu.appendChild(el('p', '', 'Cara menyalakan:')); kartu.appendChild(tab); kartu.appendChild(isi);
    tampil(iOS ? 'iPhone' : /Android/.test(ua) ? 'Android' : 'Laptop');
    var sebelum = induk.querySelector(sebelumPilih || '.nt-bar');
    if (sebelum) induk.insertBefore(kartu, sebelum); else induk.appendChild(kartu);

    function setStatus(teks, kelas) { status.textContent = teks; status.className = 'pu-status' + (kelas ? ' ' + kelas : ''); }
    function lapor(t) { pesan.textContent = t || ''; }
    function ambilSub() { return navigator.serviceWorker.getRegistration(URL_SW).then(function (r) { return r ? r.pushManager.getSubscription() : null; }); }
    function segarkan() {
      if (!mendukung) {
        setStatus(iOS && !mandiri ? 'Belum bisa: pasang dulu ke layar utama' : 'Browser ini belum mendukung', 'pu-off');
        bNyala.hidden = bTes.hidden = bMati.hidden = true;
        lapor(iOS && !mandiri ? 'Di iPhone, tambahkan situs ke layar utama lebih dulu (lihat tab iPhone di bawah), lalu buka dari ikonnya.' : 'Coba buka dengan Chrome, Edge, atau Firefox terbaru.');
        return;
      }
      if (Notification.permission === 'denied') { setStatus('Diblokir di browser ini', 'pu-off'); bNyala.hidden = true; bTes.hidden = true; bMati.hidden = true; lapor('Buka pengaturan situs di browser, ubah Notifikasi menjadi Izinkan, lalu muat ulang halaman.'); return; }
      ambilSub().then(function (s) {
        if (s) { setStatus('Aktif di perangkat ini', 'pu-on'); bNyala.hidden = true; bTes.hidden = false; bMati.hidden = false; }
        else { setStatus('Belum aktif', ''); bNyala.hidden = false; bTes.hidden = true; bMati.hidden = true; }
      });
    }
    bNyala.addEventListener('click', function () {
      bNyala.disabled = true; lapor('Meminta izin…');
      Notification.requestPermission().then(function (izin) {
        if (izin !== 'granted') { bNyala.disabled = false; lapor('Izin tidak diberikan. Tekan lagi lalu pilih Izinkan.'); segarkan(); return; }
        return Promise.all([navigator.serviceWorker.register(URL_SW), sb.rpc('push_kunci_publik')]).then(function (h) {
          var kunci = h[1] && h[1].data; if (!kunci) throw new Error('Kunci belum tersedia');
          return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(kunci) }); });
        }).then(function (s) {
          return sb.rpc('push_simpan', { p_endpoint: s.endpoint, p_p256dh: ke64(s.getKey('p256dh')), p_auth: ke64(s.getKey('auth')), p_perangkat: namaPerangkat() });
        }).then(function (r) {
          bNyala.disabled = false;
          if (r && r.error) { lapor('Gagal menyimpan: ' + r.error.message); return; }
          lapor('Notifikasi aktif. Tekan Kirim tes untuk mencoba.'); segarkan();
        });
      }).catch(function (e) { bNyala.disabled = false; lapor('Gagal menyalakan: ' + (e && e.message ? e.message : 'coba lagi')); });
    });
    bTes.addEventListener('click', function () {
      bTes.disabled = true; lapor('Mengirim tes…');
      sb.functions.invoke('push-kirim', { body: { tes: true, url: URL_BUKA } }).then(function (r) {
        bTes.disabled = false;
        var d = r && r.data;
        if (r && r.error) { lapor('Tes gagal dikirim.'); return; }
        lapor(d && d.terkirim ? 'Tes terkirim ke ' + d.terkirim + ' perangkat. Lihat bagian atas layar.' : 'Tes tidak sampai. Matikan lalu nyalakan lagi di perangkat ini.');
      }).catch(function () { bTes.disabled = false; lapor('Tes gagal dikirim.'); });
    });
    bMati.addEventListener('click', function () {
      bMati.disabled = true;
      ambilSub().then(function (s) {
        if (!s) return;
        var ep = s.endpoint;
        return s.unsubscribe().then(function () { return sb.rpc('push_hapus', { p_endpoint: ep }); });
      }).then(function () { bMati.disabled = false; lapor('Notifikasi dimatikan di perangkat ini.'); segarkan(); })
        .catch(function () { bMati.disabled = false; lapor('Gagal mematikan.'); });
    });
    segarkan();
  }
  window.MTO_PUSH = { bangun: bangun };
  if (!document.querySelector('[data-view="notifikasi"]')) return;
  var coba = 0;
  var t = setInterval(function () {
    coba++;
    if (window.MTO_ADMIN && window.MTO_ADMIN.sb) { clearInterval(t); bangun(window.MTO_ADMIN.sb); }
    else if (coba > 60) clearInterval(t);
  }, 500);
})();
