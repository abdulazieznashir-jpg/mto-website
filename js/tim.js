/* Halaman Tim (khusus Pembina): tiga link tetap — guru, HRD, Deal Maker — plus persetujuan guru dan daftar anggota.
 * RPC: tim_kode_daftar / tim_kode_atur / tim_anggota / guru_klaim_daftar / guru_klaim_putus. Teks dari database memakai textContent. */
(function () {
  'use strict';
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var NAMA = { guru: 'Guru', hrd: 'HRD', dealmaker: 'Deal Maker', aftersales: 'After Sales', medsos: 'Admin Medsos' };
  var URUT = ['guru', 'hrd', 'dealmaker', 'aftersales', 'medsos'];
  var KET = {
    guru: 'Guru memilih namanya sendiri; murid dan jadwalnya langsung tersambung ke akunnya.',
    hrd: 'Yang daftar lewat link ini masuk sebagai HRD, bukan murid.',
    dealmaker: 'Yang daftar lewat link ini masuk sebagai Deal Maker. Giliran chat baru jalan setelah Bapak menyalakannya.',
    aftersales: 'Yang daftar lewat link ini masuk sebagai tim After Sales, bukan murid.',
    medsos: 'Yang daftar lewat link ini masuk sebagai Admin Medsos. Jadwal absennya fleksibel (jam kerja diatur sendiri tiap hari), sama seperti Ustadzah Arifah dan Ustadz Fauzan.'
  };
  var sb = null;
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function tombol(teks, cls, fn) { var b = el('button', 'btn' + (cls ? ' ' + cls : ''), teks); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function tgl(s) { try { return new Date(s).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' }); } catch (e) { return ''; } }
  function pesan(id, t, buruk) { var p = $(id); p.textContent = t || ''; p.className = 'pesan' + (buruk ? ' buruk' : ''); }
  function rpc(n, a) { return sb.rpc(n, a || {}).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; }); }

  function url(x) { return window.location.origin + '/login-' + x.peran + '?kode=' + x.kode; }
  function teksWa(x) {
    return 'Assalamu’alaikum.\n\nSilakan buat akun ' + (x.peran === 'guru' ? 'guru' : 'tim ' + NAMA[x.peran]) + ' Mahkota Tahfizh Online lewat link ini:\n\n' + url(x) +
      '\n\nMohon link ini tidak dibagikan ke orang di luar tim.';
  }
  function salin(teks, b) {
    var ok = function () { var a = b.textContent; b.textContent = 'Tersalin'; setTimeout(function () { b.textContent = a; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(teks).then(ok, function () { window.prompt('Salin link ini:', teks); });
    else window.prompt('Salin link ini:', teks);
  }

  function renderLink(list) {
    var w = $('tmLink'); w.textContent = '';
    URUT.forEach(function (p) {
      var x = list.filter(function (y) { return y.peran === p; })[0];
      if (!x) return;
      var k = el('section', 'k');
      k.appendChild(el('h2', '', 'Link ' + NAMA[p]));
      k.appendChild(el('p', '', KET[p]));
      k.appendChild(el('code', 'url', url(x)));
      if (!x.aktif) k.appendChild(el('p', 'pesan buruk', 'Link ini sedang dimatikan; tidak ada yang bisa daftar.'));
      var a = el('div', 'aksi');
      a.appendChild(tombol('Salin link', 'u', function (e) { salin(url(x), e.currentTarget); }));
      var wa = el('a', 'btn wa', 'Kirim via WA');
      wa.href = 'https://wa.me/?text=' + encodeURIComponent(teksWa(x)); wa.target = '_blank'; wa.rel = 'noopener';
      a.appendChild(wa);
      a.appendChild(tombol(x.aktif ? 'Matikan' : 'Nyalakan', '', function () {
        rpc('tim_kode_atur', { p_peran: p, p_aktif: !x.aktif }).then(function (d) { renderLink(d); }, function (er) { window.alert(er.message); });
      }));
      a.appendChild(tombol('Ganti link', '', function () {
        if (!window.confirm('Ganti link ' + NAMA[p] + '? Link lama langsung tidak berlaku.')) return;
        rpc('tim_kode_atur', { p_peran: p, p_ganti: true }).then(function (d) { renderLink(d); }, function (er) { window.alert(er.message); });
      }));
      k.appendChild(a);
      k.appendChild(el('p', 'catat', (p === 'guru' ? (x.jumlah + ' dari ' + x.total + ' guru sudah punya akun') : (x.jumlah + ' orang sudah daftar')) + ' · dibuat ' + tgl(x.dibuat_at)));
      w.appendChild(k);
    });
  }
  function renderAnggota(a) {
    var w = $('tmAnggota'); w.textContent = '';
    [['guru', 'Guru', (a.guru || []).length + ' dari ' + (a.guru_total || 0) + ' sudah punya akun'],
     ['dealmaker', 'Deal Maker', (a.dealmaker || []).length + ' orang'],
     ['aftersales', 'After Sales', (a.aftersales || []).length + ' orang'],
     ['hrd', 'HRD', (a.hrd || []).length + ' orang'],
     ['medsos', 'Admin Medsos', (a.medsos || []).length + ' orang']].forEach(function (r) {
      var d = el('details', 'ag'), s = el('summary');
      s.appendChild(el('span', '', r[1])); s.appendChild(el('small', '', r[2]));
      d.appendChild(s);
      var nama = a[r[0]] || [];
      if (nama.length) { var ul = el('ul'); nama.forEach(function (n) { ul.appendChild(el('li', '', n)); }); d.appendChild(ul); }
      else d.appendChild(el('p', 'kosong', 'Belum ada.'));
      w.appendChild(d);
    });
  }
  function renderKlaim(list) {
    var kartu = $('tmKlaimKartu'), w = $('tmKlaim'); w.textContent = '';
    kartu.classList.toggle('hidden', !list.length);
    list.forEach(function (x) {
      var it = el('div', 'it'), kepala = el('div', 'it-kepala'), kiri = el('div');
      kiri.appendChild(el('b', '', x.nama));
      kiri.appendChild(el('small', '', x.email + ' · ' + tgl(x.dibuat_at)));
      kepala.appendChild(kiri); kepala.appendChild(el('span', 'tag', 'Menunggu'));
      it.appendChild(kepala);
      var a = el('div', 'aksi');
      var putus = function (setuju) {
        var tanya = setuju ? 'Sambungkan akun ' + x.email + ' ke data guru ' + x.nama + '? Murid dan jadwalnya ikut pindah ke akun ini.' : 'Tolak permintaan ' + x.email + ' sebagai ' + x.nama + '?';
        if (!window.confirm(tanya)) return;
        rpc('guru_klaim_putus', { p_email: x.email, p_setuju: setuju }).then(muat, function (er) { window.alert(er.message); });
      };
      a.appendChild(tombol('Setujui', 'u', function () { putus(true); }));
      a.appendChild(tombol('Tolak', '', function () { putus(false); }));
      it.appendChild(a);
      w.appendChild(it);
    });
  }
  function muat() {
    rpc('guru_klaim_daftar').then(renderKlaim, function () { /* belum tersedia */ });
    return Promise.all([rpc('tim_kode_daftar'), rpc('tim_anggota')]).then(function (r) {
      $('tmIsi').classList.remove('hidden'); pesan('tmStatus', '');
      renderLink(r[0] || []); renderAnggota(r[1] || {});
    });
  }
  function mulai() {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    sb.auth.getSession().then(function (r) {
      if (!r.data || !r.data.session) { window.location.replace('login'); return; }
      muat().catch(function (er) {
        pesan('tmStatus', /Owner|Pembina/.test(er.message) ? 'Halaman ini khusus Pembina.' : 'Data belum bisa dimuat: ' + er.message, true);
      });
    });
  }
  var s = document.createElement('script');
  s.src = SUPABASE_JS; s.onload = mulai;
  s.onerror = function () { pesan('tmStatus', 'Layanan belum bisa dimuat. Periksa koneksi lalu muat ulang.', true); };
  document.head.appendChild(s);
})();
