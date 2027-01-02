/* Switch Account yang sama di semua panel (profil/pengajar, HRD, Keuangan).
 * Tampilan dan letaknya mengikuti Switch Account di halaman admin: tombol di pojok kanan atas, menu berkelompok, lembar dari bawah di HP.
 *  - Owner: daftar lengkap (Owner, tim admin, HRD, Finance, pengajar, peserta).
 *  - Akun lain: hanya panel yang berhak dibuka (dari akses_saya), dengan gaya yang sama.
 * Hak akses data tetap dijaga server; menu ini hanya pengarah. */
(function () {
  'use strict';
  var OWNER = 'abdulaziez.nashir@gmail.com';
  var TIM = [
    { kunci: 'aftersales', nama: 'Idris', sub: 'After Sales', ava: 'I', tampilan: 'aftersales' },
    { kunci: 'dm-rahadi', nama: 'Rahadi', sub: 'Deal Maker', ava: 'R', tampilan: 'dealmaker', pic: 'mahkota.to15@gmail.com' },
    { kunci: 'dm-nuru', nama: 'Nuru', sub: 'Deal Maker', ava: 'N', tampilan: 'dealmaker', pic: 'nurushofwilcans@gmail.com' },
    { kunci: 'dm-nafa', nama: 'Nafa', sub: 'Deal Maker', ava: 'N', tampilan: 'dealmaker', pic: 'nafaaliffauziah@gmail.com' },
    { kunci: 'dm-zikri', nama: 'Zikri', sub: 'Deal Maker', ava: 'Z', tampilan: 'dealmaker', pic: 'dzikrymaoelana@gmail.com' },
    { kunci: 'hrd-fauzan', nama: 'Ustadz Fauzan', sub: 'HRD · juga pengajar', ava: 'F', tampilan: 'hrd', hrd: 'fauzanzuh4@gmail.com', url: 'hrd.html' },
    { kunci: 'hrd-arifah', nama: 'Ustadzah Arifah', sub: 'HRD · fokus rekrutmen', ava: 'A', tampilan: 'hrd', hrd: 'arifahharuskerja@gmail.com', url: 'hrd.html' },
    { kunci: 'finance', nama: 'Fisti Nurrahmi', sub: 'Finance', ava: 'F', tampilan: 'finance', url: 'keuangan.html' }
  ];
  var LABEL_PANEL = { guru: 'Pengajar', hrd: 'HRD', finance: 'Finance', peserta: 'Akun saya', bimbel: 'Bimbel 100' };
  /* Bimbel 100 (materi + kuis) baru dibuka untuk akun ini saja. Owner selalu boleh (untuk uji coba).
     Ini hanya pengarah menu; kalau nanti ada data nilai/kuis yang perlu dilindungi, aturannya harus dipasang di server (RLS). */
  /* PENTING: daftar akun ini juga ada di database (fungsi bimbel_boleh dan bimbel_riwayat, supabase/migrations/20270102130000_bimbel_akses_hurin.sql).
     Menambah akun Bimbel = ubah di sini DAN di fungsi database itu, kalau tidak riwayatnya tidak akan tersimpan. */
  var BIMBEL_EMAIL = ['azieznashir1@gmail.com', 'azieznashir@gmail.com'];
  var BIMBEL_URL = 'bimbel100.html';
  /* Akun anak yang hanya memakai Bimbel 100: langsung ke sana, tanpa halaman peserta dan tanpa Switch Account.
     Harus juga ada di BIMBEL_EMAIL di atas. */
  var KHUSUS_BIMBEL = ['azieznashir@gmail.com'];
  function khususBimbel(email) { return KHUSUS_BIMBEL.indexOf(String(email || '').toLowerCase()) !== -1; }
  function bolehBimbel(email) { email = String(email || '').toLowerCase(); return email === OWNER || BIMBEL_EMAIL.indexOf(email) !== -1; }
  /* Tim admin yang juga memakai panel lain: selalu diberi jalan kembali ke halaman admin. */
  var TIM_ADMIN = ['mahkota.to15@gmail.com', 'muhidris632@gmail.com'];
  var SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M3 21v-5h5"/></svg>';

  function simpan(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
  function baca(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function el(tag, kelas, teks) { var e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; }
  function item(nama, sub, ava, aktif, kelasAva, onKlik, dataNama) {
    var b = el('button', 'sw-item'); b.type = 'button'; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', aktif ? 'true' : 'false');
    if (dataNama) b.setAttribute('data-nama', dataNama);
    var a = el('span', 'sw-ava' + (kelasAva ? ' ' + kelasAva : ''), ava); a.setAttribute('aria-hidden', 'true');
    var t = el('span', 'sw-teks'); t.appendChild(el('b', '', nama)); t.appendChild(el('small', '', sub));
    var c = el('span', 'sw-cek', '✓'); c.setAttribute('aria-hidden', 'true');
    b.appendChild(a); b.appendChild(t); b.appendChild(c);
    b.addEventListener('click', onKlik);
    return b;
  }
  function grup(judul) { var g = el('div', 'sw-grup'); g.appendChild(el('p', 'sw-judul', judul)); return g; }

  /* Panel yang sedang terbuka: dibaca dari halaman dan sessionStorage */
  function posisiSekarang(opsi) {
    var hal = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
    if (hal === 'hrd') return { kunci: 'hrd', hrd: baca('mto_hrd') };
    if (hal === 'keuangan') return { kunci: 'finance' };
    if (hal === 'bimbel100') return { kunci: 'bimbel' };
    if (baca('mto_tampilan') === 'guru' && baca('mto_guru')) return { kunci: 'guru-lihat', guru: baca('mto_guru') };
    if (opsi && opsi.owner && baca('mto_tampilan') !== 'peserta') return { kunci: 'peserta' };
    return { kunci: opsi && opsi.owner ? 'peserta' : 'guru' };
  }

  function bangun(sb, opsi) {
    opsi = opsi || {};
    if (document.getElementById('admSwitch')) return;
    var host = opsi.host || document.body;
    var w = el('div', 'adm-switch' + (opsi.host ? '' : ' sw-pojok')); w.id = 'admSwitch';
    var tombol = el('button', 'adm-switch-btn'); tombol.type = 'button'; tombol.id = 'admSwitchBtn';
    tombol.setAttribute('aria-haspopup', 'menu'); tombol.setAttribute('aria-expanded', 'false'); tombol.setAttribute('aria-controls', 'admSwitchMenu');
    tombol.setAttribute('aria-label', 'Switch Account'); tombol.title = 'Switch Account';
    tombol.innerHTML = SVG; var lbl = el('span', 'sw-label', opsi.label || 'Switch Account'); lbl.id = 'admSwitchLabel'; tombol.appendChild(lbl);
    var latar = el('div', 'sw-latar'); latar.id = 'admSwitchLatar'; latar.hidden = true;
    var menu = el('div', 'adm-switch-menu'); menu.id = 'admSwitchMenu'; menu.setAttribute('role', 'menu'); menu.hidden = true;
    var kepala = el('div', 'sw-kepala'); kepala.appendChild(el('b', '', opsi.owner ? 'Pindah tampilan' : 'Pindah akun'));
    kepala.appendChild(el('small', '', opsi.owner ? 'Lihat Mahkota seperti yang dilihat tiap orang. Hak akses data tetap dijaga server.' : 'Buka panel lain yang Anda punya akses.'));
    menu.appendChild(kepala);
    var pos = posisiSekarang(opsi);

    function pergi(tampilan, o) {
      o = o || {};
      simpan('mto_tampilan', tampilan);
      simpan('mto_guru', o.guru || null); simpan('mto_pic', o.pic || null); simpan('mto_hrd', o.hrd || null);
      window.location.href = o.url || 'admin';
    }

    if (opsi.owner) {
      var g1 = grup('Akun saya');
      g1.appendChild(item('Owner (Pembina)', 'Semua panel dan data usaha', 'O', false, '', function () { pergi('owner'); }));
      menu.appendChild(g1);
      var g2 = grup('Tim admin');
      TIM.forEach(function (t) {
        var aktif = (t.kunci.indexOf('hrd-') === 0 && pos.kunci === 'hrd' && pos.hrd === t.hrd) || (t.kunci === 'finance' && pos.kunci === 'finance');
        g2.appendChild(item(t.nama, t.sub, t.ava, aktif, '', function () { pergi(t.tampilan, { pic: t.pic, hrd: t.hrd, url: t.url }); }));
      });
      menu.appendChild(g2);
      /* Admin Medsos: diambil dari data staf, jadi yang baru daftar lewat link langsung muncul */
      Promise.resolve(sb.rpc('staf_daftar')).then(function (r) {
        var lst = (!r.error && Array.isArray(r.data)) ? r.data : [];
        lst.filter(function (x) { return x.peran === 'medsos' && x.aktif; }).forEach(function (x) {
          var em = String(x.email || '').toLowerCase();
          g2.appendChild(item(x.nama || em, 'Admin Medsos · jadwal fleksibel', String(x.nama || '?').replace(/^(Ustadzah|Ustadz)\s+/i, '').charAt(0).toUpperCase(), pos.kunci === 'hrd' && pos.hrd === em, '',
            function () { pergi('hrd', { hrd: em, url: 'hrd.html' }); }));
        });
      }).catch(function () { /* menu tetap jalan tanpa daftar medsos */ });
      var g3 = grup('Pengajar'); var jml = el('span', '', ''); g3.firstChild.appendChild(jml);
      var cari = el('input', 'sw-cari'); cari.type = 'search'; cari.placeholder = 'Cari nama pengajar'; cari.setAttribute('aria-label', 'Cari pengajar'); cari.autocomplete = 'off';
      var daftar = el('div', 'sw-daftar-guru'); daftar.setAttribute('role', 'group'); daftar.appendChild(el('p', 'sw-kosong', 'Memuat pengajar…'));
      g3.appendChild(cari); g3.appendChild(daftar); menu.appendChild(g3);
      var terisi = false;
      function isiGuru() {
        if (terisi) return; terisi = true;
        Promise.resolve(sb.rpc('admin_daftar_pengajar')).then(function (r) {
          daftar.textContent = '';
          var data = (!r.error && Array.isArray(r.data)) ? r.data.filter(function (g) { return g.aktif !== false; }) : [];
          if (!data.length) { terisi = false; daftar.appendChild(el('p', 'sw-kosong', 'Daftar pengajar belum bisa dimuat.')); return; }
          function punya(g) { return !(/^pending\+/.test(g.email) || /@pengajar\.mto\.local$/.test(g.email)); }
          data.sort(function (x, y) { return (punya(y) - punya(x)) || String(x.nama).localeCompare(String(y.nama), 'id'); });
          var n = 0;
          data.forEach(function (g) {
            var ak = punya(g); if (ak) n++;
            var nm = String(g.nama || '').replace(/^(Ustadzah|Ustadz)\s+/i, '');
            var aktif = pos.kunci === 'guru-lihat' && pos.guru === g.email;
            daftar.appendChild(item(g.nama || g.email, ak ? 'Sudah punya akun' : 'Belum daftar akun', nm.charAt(0).toUpperCase() || 'G', aktif, ak ? 'sw-ava-g' : 'sw-ava-n',
              function () { pergi('guru', { guru: g.email, url: 'profil.html' }); }, String(g.nama || '').toLowerCase()));
          });
          jml.textContent = '· ' + n + ' dari ' + data.length + ' sudah punya akun';
        }).catch(function () { terisi = false; });
      }
      cari.addEventListener('input', function () {
        var q = cari.value.trim().toLowerCase();
        [].forEach.call(daftar.querySelectorAll('.sw-item'), function (b) { b.hidden = !!q && (b.getAttribute('data-nama') || '').indexOf(q) === -1; });
      });
      var g4 = grup('Panel lain');
      g4.appendChild(item('Peserta', 'Untuk uji coba tampilan murid', 'P', pos.kunci === 'peserta', 'sw-ava-n', function () { pergi('peserta', { url: 'profil.html' }); }));
      g4.appendChild(item('Bimbel 100', 'Materi dan kuis untuk anak', 'B', pos.kunci === 'bimbel', 'sw-ava-n', function () { pergi('peserta', { url: BIMBEL_URL }); }));
      menu.appendChild(g4);
      tombol.addEventListener('click', isiGuru);
      var teksAktif = pos.kunci === 'hrd' ? 'HRD' : pos.kunci === 'finance' ? 'Finance' : pos.kunci === 'guru-lihat' ? 'Pengajar' : pos.kunci === 'bimbel' ? 'Bimbel 100' : 'Peserta';
      lbl.textContent = teksAktif; tombol.setAttribute('data-lain', '1');
    } else {
      var gp = grup('Panel saya');
      var selesai = function (daftarAkses) {
        var daftar = daftarAkses.slice();
        if (TIM_ADMIN.indexOf(opsi.email) !== -1) daftar.unshift({ kunci: 'admin', label: 'Admin', sub: 'Halaman admin', url: 'admin.html' });
        if (opsi.bimbel) {
          /* Pastikan selalu ada jalan kembali ke profil (murid biasa tidak punya panel lain) */
          if (!daftar.some(function (d) { return String(d.url || '').replace(/\.html$/, '') === 'profil'; })) daftar.unshift({ kunci: 'peserta', label: 'Akun saya', sub: 'Profil dan paket belajar', url: 'profil.html' });
          daftar.push({ kunci: 'bimbel', label: 'Bimbel 100', sub: 'Materi dan kuis', url: BIMBEL_URL });
        }
        if (daftar.length < 2) { w.remove(); return; }
        var sini = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
        daftar.forEach(function (d) {
          var aktif = String(d.url || '').replace(/\.html$/, '') === sini;
          if (aktif) lbl.textContent = LABEL_PANEL[d.kunci] || d.label;
          gp.appendChild(item(d.label, aktif ? 'Sedang dibuka' : (d.sub || 'Buka panel ' + d.label), String(d.label || '?').charAt(0), aktif, '', function () { window.location.href = d.url; }));
        });
        menu.appendChild(gp);
      };
      Promise.resolve(sb.rpc('akses_saya')).then(function (r) { selesai(Array.isArray(r && r.data) ? r.data : []); }, function () { selesai([]); }).catch(function () { w.remove(); });
    }

    function tutup() { document.body.classList.remove('sw-terbuka'); menu.hidden = true; latar.hidden = true; tombol.setAttribute('aria-expanded', 'false'); }
    function buka() { document.body.classList.add('sw-terbuka'); menu.hidden = false; latar.hidden = false; tombol.setAttribute('aria-expanded', 'true'); var a = menu.querySelector('.sw-item[aria-checked="true"]'); if (a && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' }); }
    tombol.addEventListener('click', function () { if (menu.hidden) buka(); else tutup(); });
    latar.addEventListener('click', tutup);
    document.addEventListener('click', function (e) { if (!menu.hidden && !w.contains(e.target)) tutup(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { tutup(); tombol.focus(); } });
    w.appendChild(tombol); w.appendChild(latar); w.appendChild(menu);
    if (opsi.awal && host.firstChild) host.insertBefore(w, host.firstChild); else host.appendChild(w);
  }

  /* Pasang: Owner (dikenali dari email sesi) mendapat menu lengkap; akun lain menu panel saya. */
  function pasang(sb, opsi) {
    if (!sb || document.getElementById('admSwitch') || window.__swJalan) return;
    window.__swJalan = true;
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      var email = ((s && s.user && s.user.email) || '').toLowerCase();
      if (khususBimbel(email)) return;
      var o = {}; for (var k in (opsi || {})) o[k] = opsi[k];
      o.owner = email === OWNER;
      o.email = email;
      o.bimbel = bolehBimbel(email);
      bangun(sb, o);
    }, function () { /* tanpa sesi: tanpa menu */ });
  }
  window.MTO_SWITCH = { pasang: pasang, OWNER: OWNER, bolehBimbel: bolehBimbel, khususBimbel: khususBimbel };
  /* Kompatibel dengan pemanggilan lama (pindah-akun) */
  window.MTO_PINDAH_AKUN = function (sb, host) { pasang(sb, { host: host || null }); };
})();
