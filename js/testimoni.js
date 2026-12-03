/* Testimoni peserta.
 * - [data-testi-marquee] : pita bergulir dari data/testimoni-pilihan.json (dimuat saat terlihat di layar)
 * - [data-testi-dinding] : dinding lengkap dari data/testimoni.json, dengan filter, pencarian, dan "tampilkan lebih banyak"
 * Semua teks dimasukkan dengan textContent. Bila data gagal dimuat, isi statis di halaman tetap tampil.
 */
(function () {
  var LABEL = { tahsin: 'Tahsin', ziyadah: 'Ziyadah', "muroja'ah": "Muroja'ah", doa: 'Doa & harapan', umum: 'Kesan umum' };

  function el(tag, cls, teks) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (teks != null) e.textContent = teks;
    return e;
  }

  function kartu(x, tampilLabel) {
    var k = el('figure', 'tk');
    k.style.margin = '0';
    k.appendChild(el('div', 'tk-bintang', '★★★★★'));
    if (tampilLabel && LABEL[x.p]) k.appendChild(el('span', 'tk-label', LABEL[x.p]));
    var q = el('blockquote', 'tk-isi', x.t);
    q.style.margin = '0';
    k.appendChild(q);
    var pem = el('figcaption', 'tk-pemberi');
    pem.appendChild(el('span', 'tk-nama', x.n));
    if (x.k) pem.appendChild(el('span', 'tk-kota', x.k));
    k.appendChild(pem);
    return k;
  }

  function ambil(url, ok, gagal) {
    fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(ok).catch(function () { if (gagal) gagal(); });
  }

  function ribuan(n) { return Number(n).toLocaleString('id-ID'); }

  /* ---------- pita bergulir ---------- */
  function mulaiPita(root) {
    var sumber = root.getAttribute('data-testi-marquee') || 'data/testimoni-pilihan.json';
    var total = Number(root.getAttribute('data-total') || 0);
    ambil(sumber, function (data) {
      if (!data.length) return;
      var hitung = root.querySelector('[data-testi-hitung]');
      if (hitung && total) {
        hitung.textContent = '';
        hitung.appendChild(el('strong', null, ribuan(total) + '+'));
        hitung.appendChild(el('span', null, 'testimoni dari peserta di seluruh Indonesia'));
      }
      var baris = root.querySelectorAll('.testi-baris');
      var tengah = Math.ceil(data.length / baris.length);
      Array.prototype.forEach.call(baris, function (b, i) {
        var bagian = data.slice(i * tengah, (i + 1) * tengah);
        var jalur = el('div', 'testi-jalur');
        // dua salinan berurutan agar gulirannya mulus tanpa putus; salinan kedua disembunyikan dari pembaca layar
        [0, 1].forEach(function (salinan) {
          bagian.forEach(function (x) {
            var k = kartu(x, false);
            if (salinan) k.setAttribute('aria-hidden', 'true');
            jalur.appendChild(k);
          });
        });
        jalur.style.setProperty('--lama', Math.max(50, bagian.length * 7) + 's');
        b.textContent = '';
        b.appendChild(jalur);
      });
      var cadangan = root.parentNode.querySelector('.testi-fallback');
      if (cadangan) cadangan.hidden = true;
      // sentuhan di layar menjeda gulir supaya kartu bisa dibaca
      root.addEventListener('touchstart', function () { root.classList.add('jeda'); }, { passive: true });
      root.addEventListener('touchend', function () { setTimeout(function () { root.classList.remove('jeda'); }, 4000); }, { passive: true });
      root.hidden = false;
    }, function () { var c = root.parentNode.querySelector('.testi-fallback'); if (c) c.hidden = false; root.hidden = true; });
  }

  /* ---------- dinding lengkap ---------- */
  function mulaiDinding(root) {
    var sumber = root.getAttribute('data-testi-dinding') || 'data/testimoni.json';
    var UKURAN = 24;
    ambil(sumber, function (data) {
      var grid = root.querySelector('.dinding-grid');
      var info = root.querySelector('.dinding-info');
      var lebih = root.querySelector('.dinding-lebih button');
      var cari = root.querySelector('.dinding-cari');
      var chip = root.querySelector('.dinding-chip');
      var cadangan = root.parentNode.querySelector('.testi-fallback');
      var urutan = ['semua', 'tahsin', 'ziyadah', "muroja'ah", 'doa', 'umum'];
      var cacah = { semua: data.length };
      data.forEach(function (x) { cacah[x.p] = (cacah[x.p] || 0) + 1; });
      var filter = 'semua', kata = '', tampil = 0, hasil = [];

      chip.textContent = '';
      urutan.forEach(function (k) {
        if (k !== 'semua' && !cacah[k]) return;
        var b = el('button', null, (k === 'semua' ? 'Semua' : LABEL[k]) + ' (' + ribuan(cacah[k]) + ')');
        b.type = 'button'; b.setAttribute('data-k', k); b.setAttribute('aria-pressed', k === 'semua' ? 'true' : 'false');
        chip.appendChild(b);
      });

      function saring() {
        var q = kata.trim().toLowerCase();
        hasil = data.filter(function (x) {
          if (filter !== 'semua' && x.p !== filter) return false;
          return !q || (x.t + ' ' + x.n + ' ' + x.k).toLowerCase().indexOf(q) >= 0;
        });
        grid.textContent = '';
        tampil = 0;
        tambah();
      }
      function tambah() {
        var akhir = Math.min(hasil.length, tampil + UKURAN);
        var frag = document.createDocumentFragment();
        for (var i = tampil; i < akhir; i++) frag.appendChild(kartu(hasil[i], filter === 'semua'));
        grid.appendChild(frag);
        tampil = akhir;
        if (!hasil.length) { var kosong = el('p', 'dinding-kosong', 'Tidak ada testimoni yang cocok. Coba kata lain.'); grid.appendChild(kosong); }
        info.textContent = hasil.length ? 'Menampilkan ' + ribuan(tampil) + ' dari ' + ribuan(hasil.length) + ' testimoni' : '';
        lebih.parentNode.hidden = tampil >= hasil.length;
      }

      chip.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button[data-k]') : null;
        if (!b) return;
        filter = b.getAttribute('data-k');
        Array.prototype.forEach.call(chip.children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
        saring();
      });
      var t;
      cari.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { kata = cari.value; saring(); }, 180); });
      lebih.addEventListener('click', tambah);

      if (cadangan) cadangan.hidden = true;
      root.hidden = false;
      saring();
    }, function () { var c = root.parentNode.querySelector('.testi-fallback'); if (c) c.hidden = false; root.hidden = true; });
  }

  /* ---------- mulai: dinding langsung, pita saat dekat dengan layar ---------- */
  function jalankan() {
    var dinding = document.querySelector('[data-testi-dinding]');
    if (dinding) mulaiDinding(dinding);
    var pita = document.querySelector('[data-testi-marquee]');
    if (!pita) return;
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (e) {
        if (e[0].isIntersecting) { io.disconnect(); mulaiPita(pita); }
      }, { rootMargin: '600px 0px' });
      io.observe(pita.parentNode); // pita sendiri disembunyikan sampai data siap
    } else mulaiPita(pita);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', jalankan); else jalankan();
})();
