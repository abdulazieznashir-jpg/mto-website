/* Testimoni peserta.
 * - [data-testi-dinding] : dinding lengkap dari data/testimoni.json, dengan filter program, filter tema yang sering disebut,
 *                           pencarian, dan "tampilkan lebih banyak"
 * - data/testimoni-video.json : testimoni video (v = alamat video, b = gambar sampul, j = kutipan pendek, t = isi ucapan untuk pencarian).
 *   Hosting menolak berkas .mp4, jadi v harus alamat jsDelivr (lihat contoh Afaf).
 * Semua teks dimasukkan dengan textContent. Bila data gagal dimuat, isi statis di halaman tetap tampil.
 */
(function () {
  var LABEL = { video: 'Video', tahsin: 'Tahsin', ziyadah: 'Ziyadah', "muroja'ah": "Muroja'ah", doa: 'Doa & harapan', umum: 'Kesan umum' };

  /* Tema yang paling sering disebut peserta. Pola disusun dari analisis frekuensi kata di ribuan testimoni.
     "Doa untuk program" menampilkan siapa saja yang menulis doa (doa digabung dengan kesan dari orang yang sama). Setiap tema memuat variasi ejaan yang dipakai peserta. */
  var TEMA = [
    { id: 'doa',       label: 'Doa untuk program',       re: null },
    { id: 'semangat',  label: 'Semangat & termotivasi',  re: /semangat|termotivasi|motivasi|bersemangat|memotivasi/i },
    { id: 'manfaat',   label: 'Bermanfaat & membantu',   re: /bermanfaat|membantu|terbantu|berfaedah|sangat berguna/i },
    { id: 'istiqomah', label: 'Istiqomah & rutin',       re: /istiqomah|istiqamah|konsisten|rutin|teratur|disiplin|terjadwal/i },
    { id: 'syukur',    label: 'Bersyukur & senang',      re: /bersyukur|syukur|bahagia|senang|puas/i },
    { id: 'sabar',     label: 'Ustadzah sabar & ramah',  re: /sabar|ramah|lembut|telaten|perhatian|friendly|penyayang|(ustad\w*|ustaz\w*|guru|pengampu|musyrifah|pembimbing)\W+(\w+\W+){0,3}(baik|bagus|keren)/i },
    { id: 'bacaan',    label: 'Bacaan & tajwid membaik', re: /memperbaiki bacaan|perbaiki bacaan|bacaan\w*\W+(\w+\W+){0,3}(baik|benar|lancar|tartil|membaik)|tajwid|makhraj|makharij|mahkorij|makhroj|tartil/i },
    { id: 'tambah',    label: 'Hafalan bertambah',       re: /menambah\W+(\w+\W+){0,2}hafal|hafalan\W+(\w+\W+){0,2}(bertambah|nambah)|nambah hafal|menambah hapal|hapalan\W+bertambah/i },
    { id: 'teman',     label: 'Teman baru & ukhuwah',    re: /teman|sahabat|saudara|silaturahmi|keluarga baru|komunitas|ukhuwah|persaudaraan/i },
    { id: 'nyaman',    label: 'Mudah & nyaman',          re: /nyaman|\bmudah\b|memudahkan|praktis|enak|dari rumah|di rumah|tanpa beban|tidak malu|gak malu|ga malu/i },
    { id: 'bimbing',   label: 'Dibimbing & dikoreksi',   re: /dibimbing|membimbing|bimbingan|dikoreksi|koreksi|disimak|menyimak|diarahkan|arahan|mengarahkan/i },
    { id: 'fleksibel', label: 'Waktu fleksibel',         re: /fleksib|flexib|fleksi|waktu\w*\W+(\w+\W+){0,4}(sesuai|bebas|diatur|mengatur|disesuaikan|cocok|nyaman|longgar)|mengatur\W+waktu|(kapan|dimana|di mana|di mna)\W+(saja|pun)|tidak terikat|tanpa terikat|menyesuaikan\W+(waktu|jadwal)|jadwal\W+(\w+\W+){0,2}(sesuai|menyesuaikan|bebas|nyaman)|bisa nego/i }
  ];

  function el(tag, cls, teks) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (teks != null) e.textContent = teks;
    return e;
  }

  /* Kartu dinding memakai susunan dan kelas yang sama dengan kartu testimoni di beranda:
     kutipan, (doa), nama, kota, bintang. Kartu yang hanya berisi doa menampilkan doanya sebagai kutipan. */
  function isiKutipan(p, teks, sorot) {
    var m = sorot ? sorot.exec(teks) : null;
    p.appendChild(document.createTextNode('"'));
    if (m && m[0]) {
      p.appendChild(document.createTextNode(teks.slice(0, m.index)));
      p.appendChild(el('mark', 'tk-sorot', m[0]));
      p.appendChild(document.createTextNode(teks.slice(m.index + m[0].length)));
    } else p.appendChild(document.createTextNode(teks));
    p.appendChild(document.createTextNode('"'));
  }
  function kartuVideo(x) {
    var k = el('div', 'testi-single testi-single-video');
    var v = el('video');
    v.controls = true; v.preload = 'none'; v.width = 720; v.height = 1280;
    v.setAttribute('playsinline', '');
    v.setAttribute('aria-label', 'Video testimoni ' + x.n + (x.k ? ', ' + x.k : ''));
    if (x.b) v.poster = x.b;
    v.src = x.v;
    k.appendChild(v);
    var q = el('p', 'testi-quote');
    isiKutipan(q, x.j || x.t, null);
    k.appendChild(q);
    k.appendChild(el('div', 'testi-name', x.n));
    if (x.k) k.appendChild(el('div', 'testi-city', x.k));
    return k;
  }
  function kartu(x, sorot) {
    if (x.v) return kartuVideo(x);
    var k = el('div', 'testi-single');
    var q = el('p', 'testi-quote');
    isiKutipan(q, x.t || x.d, x.t ? sorot : null);
    k.appendChild(q);
    if (x.t && x.d) {
      var dd = el('p', 'testi-doa');
      dd.appendChild(el('span', 'testi-doa-judul', 'Doanya: '));
      dd.appendChild(document.createTextNode(x.d));
      k.appendChild(dd);
    }
    k.appendChild(el('div', 'testi-name', x.n));
    if (x.k) k.appendChild(el('div', 'testi-city', x.k));
    k.appendChild(el('div', 'testimonial-stars', '★★★★★'));
    return k;
  }

  function ambil(url, ok, gagal) {
    fetch(url, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(ok).catch(function () { if (gagal) gagal(); });
  }

  function ribuan(n) { return Number(n).toLocaleString('id-ID'); }

  /* ---------- dinding lengkap ---------- */
  function mulaiDinding(root) {
    var sumber = root.getAttribute('data-testi-dinding') || 'data/testimoni.json';
    var UKURAN = 24;
    // video dimuat lebih dulu; bila gagal, dinding tetap tampil tanpa video
    ambil('data/testimoni-video.json', function (v) { muat(Array.isArray(v) ? v : []); }, function () { muat([]); });
    function muat(video) { ambil(sumber, function (data) {
      // video diselipkan di antara testimoni tulisan: urutan ke-4, lalu tiap 5 kartu
      video.forEach(function (x, i) { data.splice(Math.min(3 + i * 5, data.length), 0, x); });
      var grid = root.querySelector('.dinding-grid');
      var info = root.querySelector('.dinding-info');
      var lebih = root.querySelector('.dinding-lebih button');
      var cari = root.querySelector('.dinding-cari');
      var chip = root.querySelector('.dinding-chip');
      var cadangan = root.parentNode.querySelector('.testi-fallback');
      var urutan = ['semua', 'video', 'tahsin', 'ziyadah', "muroja'ah", 'umum'];
      var cacah = { semua: data.length };
      data.forEach(function (x) { cacah[x.p] = (cacah[x.p] || 0) + 1; if (x.v) cacah.video = (cacah.video || 0) + 1; });
      var filter = 'semua', temaAktif = '', kata = '', tampil = 0, hasil = [];
      var alat = root.querySelector('.dinding-alat');
      var kotakTema = el('div', 'dinding-tema');
      kotakTema.setAttribute('role', 'group'); kotakTema.setAttribute('aria-label', 'Filter berdasarkan tema yang sering disebut');
      var judulTema = el('div', 'dinding-tema-judul', 'Yang paling sering disebut peserta:');
      alat.appendChild(judulTema); alat.appendChild(kotakTema);
      // tiap testimoni diberi penanda tema sekali saja (bitmask) supaya penyaringan dan penghitungan cepat
      data.forEach(function (x) { x.m = 0; TEMA.forEach(function (t, i) { if (t.re ? (x.t && t.re.test(x.t)) : !!x.d) x.m |= (1 << i); }); });
      var tombolTema = {};
      TEMA.forEach(function (t, i) {
        var b = el('button', null, t.label);
        b.type = 'button'; b.setAttribute('data-t', t.id); b.setAttribute('aria-pressed', 'false');
        tombolTema[t.id] = { el: b, bit: 1 << i };
        kotakTema.appendChild(b);
      });
      function cocokProgram(x) { return filter === 'semua' || (filter === 'video' ? !!x.v : x.p === filter); }
      function cocokKata(x, q) { return !q || ((x.t || '') + ' ' + (x.d || '') + ' ' + x.n + ' ' + x.k).toLowerCase().indexOf(q) >= 0; }
      function hitungTema() {
        var q = kata.trim().toLowerCase(), cacahT = {};
        TEMA.forEach(function (t) { cacahT[t.id] = 0; });
        data.forEach(function (x) {
          if (!x.m || !cocokProgram(x) || !cocokKata(x, q)) return;
          TEMA.forEach(function (t, i) { if (x.m & (1 << i)) cacahT[t.id]++; });
        });
        var urut = TEMA.slice().sort(function (a, b) { return cacahT[b.id] - cacahT[a.id]; });
        urut.forEach(function (t) {
          var tb = tombolTema[t.id];
          tb.el.textContent = t.label + ' (' + ribuan(cacahT[t.id]) + ')';
          tb.el.disabled = !cacahT[t.id] && temaAktif !== t.id;
          kotakTema.appendChild(tb.el);
        });
      }

      chip.textContent = '';
      urutan.forEach(function (k) {
        if (k !== 'semua' && !cacah[k]) return;
        var b = el('button', null, (k === 'semua' ? 'Semua' : LABEL[k]) + ' (' + ribuan(cacah[k]) + ')');
        b.type = 'button'; b.setAttribute('data-k', k); b.setAttribute('aria-pressed', k === 'semua' ? 'true' : 'false');
        chip.appendChild(b);
      });

      function saring() {
        var q = kata.trim().toLowerCase();
        var bit = temaAktif ? tombolTema[temaAktif].bit : 0;
        hasil = data.filter(function (x) {
          if (!cocokProgram(x)) return false;
          if (bit && !(x.m & bit)) return false;
          return cocokKata(x, q);
        });
        hitungTema();
        grid.textContent = '';
        tampil = 0;
        tambah();
      }
      function tambah() {
        var akhir = Math.min(hasil.length, tampil + UKURAN);
        var frag = document.createDocumentFragment();
        var sorot = temaAktif ? TEMA.filter(function (t) { return t.id === temaAktif; })[0].re : null;
        for (var i = tampil; i < akhir; i++) frag.appendChild(kartu(hasil[i], sorot));
        grid.appendChild(frag);
        tampil = akhir;
        if (!hasil.length) { var kosong = el('p', 'dinding-kosong', 'Tidak ada testimoni yang cocok. Coba lepas filter atau pakai kata lain.'); grid.appendChild(kosong); }
        info.textContent = hasil.length ? 'Menampilkan ' + ribuan(tampil) + ' dari ' + ribuan(hasil.length) + ' testimoni' : '';
        lebih.parentNode.hidden = tampil >= hasil.length;
        var sisa = root.querySelector('.dinding-lebih-info');
        if (sisa) sisa.textContent = info.textContent;
      }

      chip.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button[data-k]') : null;
        if (!b) return;
        filter = b.getAttribute('data-k');
        Array.prototype.forEach.call(chip.children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
        saring();
      });
      kotakTema.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button[data-t]') : null;
        if (!b || b.disabled) return;
        temaAktif = temaAktif === b.getAttribute('data-t') ? '' : b.getAttribute('data-t');   // klik lagi = batal
        Object.keys(tombolTema).forEach(function (id) { tombolTema[id].el.setAttribute('aria-pressed', String(id === temaAktif)); });
        saring();
        grid.scrollIntoView({ block: 'nearest' });
      });
      var t;
      cari.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { kata = cari.value; saring(); }, 180); });
      lebih.addEventListener('click', tambah);

      if (cadangan) cadangan.hidden = true;
      root.hidden = false;
      saring();
    }, function () { var c = root.parentNode.querySelector('.testi-fallback'); if (c) c.hidden = false; root.hidden = true; }); }
  }

  /* ---------- mulai ---------- */
  function jalankan() {
    var dinding = document.querySelector('[data-testi-dinding]');
    if (dinding) mulaiDinding(dinding);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', jalankan); else jalankan();
})();
