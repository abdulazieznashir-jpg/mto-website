/* Tombol "Masuk dengan Google" untuk login.html dan halaman login tim/guru.
 * Tombol hanya muncul bila Google sudah diaktifkan di Supabase (Authentication > Providers > Google). Sebelum itu halaman tetap seperti biasa.
 * Google menolak login dari browser bawaan Instagram/Facebook/TikTok, jadi di sana diganti petunjuk membuka Chrome atau Safari.
 * Di mahkotatahfizh.com dipakai tombol resmi Google (Google Identity Services): jendela Google menyebut domain kita, bukan alamat Supabase.
 * Tombol lama (lewat Supabase) tetap jadi cadangan bila skrip Google tidak termuat atau alamatnya lain.
 * Isian yang perlu dibawa melewati halaman Google (nama, kode undangan) dititipkan di sessionStorage, paling lama 15 menit. */
(function () {
  'use strict';
  var KUNCI = 'mto_google_titip', UMUR = 15 * 60 * 1000;
  /* Client ID bukan rahasia. Alamat yang boleh memakainya didaftarkan di Google Cloud (Authorized JavaScript origins). */
  var KLIEN = '654604385244-7trenbl5uujsbjgf52uev8uslh8jdokv.apps.googleusercontent.com';
  var ASAL_RESMI = /^https:\/\/(www\.)?mahkotatahfizh\.com$/;
  var LOGO = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">' +
    '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>' +
    '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>' +
    '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>' +
    '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  var alamatAwal = window.location.hash + '&' + window.location.search;

  function dalamAplikasi() { return /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview|\bLine\/|; wv\)/i.test(navigator.userAgent || ''); }
  function titip(data) {
    try { sessionStorage.setItem(KUNCI, JSON.stringify({ t: Date.now(), d: data || {} })); } catch (e) { /* abaikan */ }
  }
  /* Hanya berlaku saat benar-benar kembali dari Google, sekali pakai */
  function ambilTitipan() {
    var x = null;
    try { x = JSON.parse(sessionStorage.getItem(KUNCI) || 'null'); sessionStorage.removeItem(KUNCI); } catch (e) { /* abaikan */ }
    if (!x || !x.d || Date.now() - x.t >= UMUR || !/(access_token|[#&?]code|[#&?]error)=/.test(alamatAwal)) return null;
    /* Kode undangan/rujukan dikembalikan ke alamat, supaya tidak hilang bila halaman dimuat ulang atau ganti akun */
    var q = new URLSearchParams(window.location.search);
    ['kode', 'u', 'ref'].forEach(function (k) { if (x.d[k] && !q.get(k)) q.set(k, x.d[k]); });
    if (String(q)) try { history.replaceState(null, '', window.location.pathname + '?' + q + window.location.hash); } catch (e) { /* abaikan */ }
    return x.d;
  }
  function galat() {
    if (!/[#&?]error(_code)?=/.test(alamatAwal) || /otp_expired/.test(alamatAwal)) return '';
    return /access_denied/.test(alamatAwal) ? 'Masuk dengan Google dibatalkan. Coba lagi atau pakai email dan password.' : 'Masuk dengan Google belum berhasil. Coba lagi atau pakai email dan password.';
  }

  /* o: { url, kunci, klien(), sebelum() -> data titipan atau false, langsung(data) -> masuk tanpa pindah halaman, pesan(teks, buruk), bawah, siap(), selesai() -> dipanggil sekali, Google ada maupun tidak } */
  function pasang(o) {
    var form = document.getElementById('formAuth');
    var selesai = function () { if (o.selesai) o.selesai(); };
    if (!form || !window.fetch) { selesai(); return; }
    fetch(o.url + '/auth/v1/settings', { headers: { apikey: o.kunci } }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.external || j.external.google !== true || document.getElementById('kotakGoogle')) return;
      var kotak = document.createElement('div');
      kotak.id = 'kotakGoogle'; kotak.className = 'mg-kotak' + (o.bawah ? ' bawah' : '');
      var isi = dalamAplikasi()
        ? '<p class="mg-petunjuk">Ingin masuk dengan Google? Buka halaman ini di Chrome atau Safari.</p>'
        : '<button type="button" class="mg-tombol" id="btnGoogle">' + LOGO + '<span>Lanjutkan dengan Google</span></button>';
      var atau = '<div class="mg-atau"><span>atau</span></div>';
      kotak.innerHTML = o.bawah ? atau + isi : isi + atau;
      form.parentNode.insertBefore(kotak, o.bawah ? form.nextSibling : form);
      var btn = document.getElementById('btnGoogle');
      if (btn) btn.addEventListener('click', function () { mulai(o, btn); });
      if (btn && ASAL_RESMI.test(window.location.origin)) tombolResmi(o, btn);
      if (o.siap) o.siap();
    }).catch(function () { /* tanpa tombol Google: email dan password tetap bisa dipakai */ }).then(selesai);
  }
  function mulai(o, btn) {
    var sb = o.klien();
    if (!sb) { o.pesan('Layanan masuk belum siap. Tunggu sebentar lalu coba lagi.', true); return; }
    var data = o.sebelum ? o.sebelum() : {};
    if (data === false) return;
    titip(data);
    btn.disabled = true; o.pesan('');
    var gagal = function () { btn.disabled = false; o.pesan('Google belum bisa dibuka. Coba lagi atau pakai email dan password.', true); };
    sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname, queryParams: { prompt: 'select_account' } }
    }).then(function (r) { if (r && r.error) gagal(); }, gagal);
  }
  function heks(isi) { return Array.prototype.map.call(isi, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  /* Ganti tombol cadangan dengan tombol resmi Google. Gagal di langkah mana pun: tombol cadangan dibiarkan. */
  function tombolResmi(o, cadangan) {
    if (!window.crypto || !crypto.subtle || !window.TextEncoder) return;
    /* Nonce: Google menerima sidik jarinya, Supabase menerima aslinya, supaya token curian tidak bisa dipakai ulang */
    var nonce = heks(crypto.getRandomValues(new Uint8Array(16)));
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce)).then(function (sidik) {
      var s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = function () {
        var id = window.google && window.google.accounts && window.google.accounts.id;
        if (!id || !cadangan.parentNode) return;
        id.initialize({ client_id: KLIEN, nonce: heks(new Uint8Array(sidik)), callback: function (r) { terima(o, nonce, r); } });
        var wadah = document.createElement('div');
        wadah.id = 'btnGoogle'; wadah.className = 'mg-resmi';
        cadangan.parentNode.replaceChild(wadah, cadangan);
        id.renderButton(wadah, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'center', locale: 'id', width: Math.max(200, Math.min(400, wadah.offsetWidth || 320)) });
      };
      document.head.appendChild(s);
    }).catch(function () { /* tombol cadangan tetap ada */ });
  }
  function terima(o, nonce, r) {
    var sb = o.klien();
    if (!sb) { o.pesan('Layanan masuk belum siap. Tunggu sebentar lalu coba lagi.', true); return; }
    var data = o.sebelum ? o.sebelum() : {};
    if (data === false) return;
    if (o.langsung) o.langsung(data);
    o.pesan('Memproses…');
    var gagal = function () { o.pesan('Masuk dengan Google belum berhasil. Coba lagi atau pakai email dan password.', true); };
    /* Berhasil: onAuthStateChange di halaman yang memakai yang melanjutkan */
    sb.auth.signInWithIdToken({ provider: 'google', token: r.credential, nonce: nonce }).then(function (x) { if (x && x.error) gagal(); }, gagal);
  }
  /* Kembali dengan tombol "back" dari halaman Google: tombol harus bisa ditekan lagi */
  window.addEventListener('pageshow', function () { var b = document.getElementById('btnGoogle'); if (b) b.disabled = false; });

  function pakaiGoogle(user) {
    var m = (user && user.app_metadata) || {};
    return m.provider === 'google' || (m.providers || []).indexOf('google') !== -1;
  }
  window.MTO_GOOGLE = { pasang: pasang, ambilTitipan: ambilTitipan, galat: galat, pakaiGoogle: pakaiGoogle };
})();
