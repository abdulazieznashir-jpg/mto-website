/* Modul pengajar. Isi modul TIDAK ada di repo: disimpan di Supabase Storage (bucket privat "modul"),
 * dan hanya bisa diunduh akun yang diizinkan oleh policy di database. */
(function () {
  var SUPABASE_URL = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var isi = document.getElementById('isi');
  var kembali = document.getElementById('kembali');
  /* modul.html = daftar pilihan; ?bab=3 = Modul Tahsin bab 3; ?m=ziyadah = modul satu halaman */
  var NAMA = { ziyadah: 'Modul Ziyadah', murojaah: 'Modul Murojaah', pengajar: 'Modul Pengajar' };
  var m = (/[?&]m=(ziyadah|murojaah|pengajar)(&|$)/.exec(location.search) || [])[1];
  var cocok = /[?&]bab=([0-9a-z]+)(&|$)/.exec(location.search);
  var tautanBab = !m && cocok && document.querySelector('[data-bab="' + cocok[1] + '"]');
  var BERKAS = m ? m + '.html' : tautanBab ? 'bab' + cocok[1] + '.html' : '';
  if (tautanBab) {
    tautanBab.parentNode.hidden = false;
    tautanBab.setAttribute('aria-current', 'page');
    tautanBab.parentNode.scrollLeft = tautanBab.offsetLeft - tautanBab.parentNode.offsetLeft - 20;
  }
  function tambahLanjut() {
    var n = tautanBab && tautanBab.nextElementSibling; if (!n) return;
    var a = document.createElement('a');
    a.href = n.getAttribute('href'); a.className = 'lanjut'; a.textContent = 'Lanjut ke ' + n.textContent + ' ›';
    isi.appendChild(a);
  }
  /* Ingat asal dari panel HRD, karena pindah bab mengubah referrer */
  var dariHrd = /\/hrd(\.html)?($|\?)/.test(document.referrer);
  try {
    if (!/\/modul(\.html)?($|\?)/.test(document.referrer)) sessionStorage.setItem('mto_modul_hrd', dariHrd ? '1' : '');
    else dariHrd = sessionStorage.getItem('mto_modul_hrd') === '1';
  } catch (e) { /* abaikan */ }
  if (dariHrd) kembali.href = 'hrd.html';
  if (!BERKAS) return;
  kembali.href = 'modul.html'; kembali.textContent = '‹ Semua modul';
  document.getElementById('judulAtas').textContent = m ? NAMA[m] : 'Modul Tahsin';
  /* Sumber per bab dipindah ke akhir, seperti catatan di buku */
  function kumpulkanRujukan() {
    var akhir = null;
    isi.querySelectorAll('section').forEach(function (s) { var h = s.querySelector('h2'); if (h && h.textContent === 'Rujukan') akhir = s; });
    if (!akhir) return;
    var kotak = document.createElement('div'); kotak.className = 'kartu';
    isi.querySelectorAll('section p.kecil').forEach(function (p) {
      var teks = p.textContent.trim(); if (!/^\(?Rujukan:/.test(teks)) return;
      var label = p.closest('section').querySelector('h2').textContent.split('.')[0] + ': ';
      var rujuk = teks.replace(/^\(?Rujukan:\s*/, '');
      if (teks.charAt(0) === '(') rujuk = rujuk.replace(/\)$/, '');
      var lalu = kotak.lastElementChild;
      if (lalu && lalu.firstChild.textContent === label) lalu.appendChild(document.createTextNode(' ' + rujuk));
      else {
        var baris = document.createElement('p'), judul = document.createElement('b');
        baris.className = 'kecil'; judul.textContent = label;
        baris.appendChild(judul); baris.appendChild(document.createTextNode(rujuk)); kotak.appendChild(baris);
      }
      var induk = p.parentNode; p.remove(); if (!induk.children.length) induk.remove();
    });
    if (kotak.children.length) akhir.appendChild(kotak);
  }
  /* Tombol mengambang "Daftar isi" supaya bisa pindah bab dari mana saja */
  function pasangDaftarIsi() {
    var judul = isi.querySelectorAll('section > h2'); if (judul.length < 3) return;
    var tombol = document.createElement('button'), lembar = document.createElement('dialog'), kepala = document.createElement('b');
    tombol.type = 'button'; tombol.className = 'tombol-daftar'; tombol.textContent = '☰ Daftar isi';
    lembar.className = 'lembar-daftar'; kepala.textContent = 'Daftar isi'; lembar.appendChild(kepala);
    judul.forEach(function (h) {
      var a = document.createElement('button'); a.type = 'button'; a.textContent = h.textContent;
      a.onclick = function () { lembar.close(); h.scrollIntoView(); };
      lembar.appendChild(a);
    });
    var tutup = document.createElement('button'); tutup.type = 'button'; tutup.className = 'tutup'; tutup.textContent = 'Tutup'; lembar.appendChild(tutup);
    tutup.onclick = function () { lembar.close(); };
    lembar.onclick = function (e) {
      var k = lembar.getBoundingClientRect();
      if (e.target === lembar && (e.clientX < k.left || e.clientX > k.right || e.clientY < k.top || e.clientY > k.bottom)) lembar.close();
    };
    tombol.onclick = function () {
      var kini = 0; judul.forEach(function (h, i) { if (h.getBoundingClientRect().top < 120) kini = i; });
      lembar.showModal();
      lembar.querySelectorAll('button').forEach(function (x, i) { if (i === kini) { x.setAttribute('aria-current', 'true'); x.focus(); } else x.removeAttribute('aria-current'); });
    };
    isi.appendChild(tombol); isi.appendChild(lembar);
  }
  /* Alat baca: lama baca, ukuran huruf, garis kemajuan, gambar bisa diperbesar */
  function pasangAlatBaca() {
    var judul = isi.querySelector('h1');
    if (judul) {
      var info = document.createElement('div'); info.className = 'alat';
      var lama = document.createElement('span');
      lama.textContent = '\u00B1 ' + Math.max(1, Math.round(isi.textContent.trim().split(/\s+/).length / 180)) + ' menit baca';
      info.appendChild(lama);
      var UKURAN = [1, 1.15, 1.3], ke = 0;
      try { ke = +localStorage.getItem('mto_modul_huruf') || 0; } catch (e) { /* abaikan */ }
      var huruf = document.createElement('button'); huruf.type = 'button';
      var pakai = function () {
        if (!UKURAN[ke]) ke = 0;
        var SASARAN = '.kartu, details, figure, .lead, .draf';
        isi.querySelectorAll(SASARAN).forEach(function (x) { if (!x.parentElement.closest(SASARAN)) x.style.zoom = UKURAN[ke]; });
        huruf.textContent = 'Ukuran huruf: ' + ['biasa', 'besar', 'sangat besar'][ke];
      };
      huruf.onclick = function () { ke = (ke + 1) % UKURAN.length; try { localStorage.setItem('mto_modul_huruf', ke); } catch (e) { /* abaikan */ } pakai(); };
      info.appendChild(huruf); judul.insertAdjacentElement('afterend', info); pakai();
    }
    var garis = document.createElement('div'); garis.className = 'kemajuan'; document.body.appendChild(garis);
    var geser = function () {
      var sisa = document.documentElement.scrollHeight - innerHeight;
      garis.style.transform = 'scaleX(' + (sisa > 0 ? Math.min(1, scrollY / sisa) : 0) + ')';
      var tombol = isi.querySelector('.tombol-daftar'); if (tombol) tombol.hidden = scrollY < innerHeight / 2;
    };
    addEventListener('scroll', geser, { passive: true }); geser();
    var besar = document.createElement('dialog'), gambar = document.createElement('img');
    besar.className = 'lembar-gambar'; besar.appendChild(gambar); besar.onclick = function () { besar.close(); };
    isi.appendChild(besar);
    isi.querySelectorAll('figure img').forEach(function (img) {
      img.tabIndex = 0; img.setAttribute('role', 'button'); img.title = 'Ketuk untuk memperbesar';
      img.onclick = function () { gambar.src = img.src; gambar.alt = img.alt; besar.showModal(); };
      img.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); img.onclick(); } };
    });
  }
  function pesan(teks, masuk) {
    var p = document.createElement('p');
    p.className = 'pesan'; p.textContent = teks + ' ';
    if (masuk) { var a = document.createElement('a'); a.href = 'login.html'; a.textContent = 'Masuk'; p.appendChild(a); }
    isi.textContent = ''; isi.appendChild(p);
  }
  pesan('Memuat modul…');
  var s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  s.onerror = function () { pesan('Tidak dapat memuat layanan. Periksa koneksi lalu muat ulang.'); };
  s.onload = function () {
    var sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    sb.auth.getSession().then(function (r) {
      if (!r.data || !r.data.session) { pesan('Anda belum masuk.', true); return; }
      return sb.storage.from('modul').download(BERKAS).then(function (x) {
        if (x.error) { pesan('Modul tidak tersedia untuk akun ini.'); return; }
        return x.data.text().then(function (html) { isi.innerHTML = html; kumpulkanRujukan(); pasangDaftarIsi(); tambahLanjut(); pasangAlatBaca(); });
      });
    }).catch(function () { pesan('Gagal memuat modul. Coba muat ulang halaman.'); });
  };
  document.head.appendChild(s);
})();
