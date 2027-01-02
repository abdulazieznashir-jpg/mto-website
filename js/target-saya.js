/* Target tiap admin: pecahan dari target besar Pembina. Setiap orang hanya menerima targetnya sendiri (RPC target_saya).
 * Dipakai di admin.html (di atas halaman Tugas) dan hrd.html (tab Tugas). MTO_KPI juga dipakai js/arah.js. */
(function () {
  'use strict';
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function btn(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; if (klik) b.addEventListener('click', klik); return b; }
  function angka(n) { return Number(n).toLocaleString('id-ID', { maximumFractionDigits: 1 }); }
  function rp(n) { return 'Rp' + Math.round(Number(n)).toLocaleString('id-ID'); }
  /* Ringkas untuk kolom sempit: 47,2 jt. */
  function jt(n) { n = Number(n); var a = Math.abs(n); return a >= 1e9 ? angka(Math.round(n / 1e7) / 100) + ' M' : a >= 1e6 ? angka(Math.round(n / 1e5) / 10) + ' jt' : a >= 1e3 ? angka(Math.round(n / 1e3)) + ' rb' : angka(n); }
  function nilai(n, s) { return s === 'rupiah' ? 'Rp' + jt(n) : s === 'persen' ? angka(n) + '%' : angka(n); }
  function tgl(s, tahun) { var p = String(s).slice(0, 10).split('-'); return +p[2] + ' ' + BLN[+p[1] - 1] + (tahun ? ' ' + p[0] : ''); }
  function toast(teks, salah) { var t = el('div', 'ar-toast' + (salah ? ' salah' : ''), teks); t.setAttribute('role', 'status'); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500); }

  /* Keadaan satu target dibanding waktu yang sudah berjalan. beda < 0 = tertinggal (dipakai untuk mengurutkan). */
  function keadaan(k, w) {
    if (k.nilai == null) return { kelas: '', teks: 'Belum ada data', beda: 0 };
    if (k.target == null) return { kelas: '', teks: 'Target belum diisi', beda: 0 };
    var n = Number(k.nilai), t = Number(k.target), lalu = w.hari_ke / w.hari_total, sisa = Math.max(1, w.hari_total - w.hari_ke + 1), r = t ? n / t : 1;
    if (k.arah === 'turun') {
      if (n <= t) return { kelas: 'ok', teks: k.kumulatif ? 'Masih dalam batas. Sisa ' + nilai(t - n, k.satuan) : 'Sudah sesuai', beda: 1, r: t ? r : 0 };
      return { kelas: 'salah', teks: t === 0 ? 'Perlu dibereskan' : 'Lewat ' + nilai(n - t, k.satuan) + ' dari batas', beda: t ? -Math.min(1, r - 1) : -.5, r: 1 };
    }
    if (n >= t) return { kelas: 'ok', teks: 'Tercapai', beda: 1, r: 1 };
    if (!k.kumulatif) return { kelas: r >= .85 ? '' : 'salah', teks: 'Kurang ' + nilai(t - n, k.satuan === 'persen' ? 'angka' : k.satuan) + (k.satuan === 'persen' ? ' poin' : ''), beda: r - 1, r: r };
    var per = (t - n) / sisa, perTeks = k.satuan === 'rupiah' ? 'Rp' + jt(per) : per < 1 ? null : angka(Math.ceil(per));
    var kurang = 'Kurang ' + nilai(t - n, k.satuan) + (perTeks ? ', perlu ' + perTeks + ' per hari' : ' dalam ' + sisa + ' hari');
    return { kelas: r >= lalu ? 'ok' : 'salah', awal: r >= lalu ? 'Sesuai jadwal' : 'Tertinggal', teks: kurang, beda: r - lalu, r: r, waktu: lalu };
  }
  function baris(k, w) {
    var s = keadaan(k, w), d = el('div', 'ar-kpi'), atas = el('div', 'ar-kpi-atas'), b = el('b', '', k.nilai == null ? '–' : nilai(k.nilai, k.satuan));
    d.setAttribute('data-kpi', k.kode || '');
    if (k.target != null) b.appendChild(el('small', '', (k.arah === 'turun' ? ' / maks ' : ' / ') + nilai(k.target, k.satuan)));
    atas.append(el('span', '', k.nama), b); d.appendChild(atas);
    if (s.r != null) {
      var g = el('div', 'ar-batang'), i = el('i', s.kelas); i.style.width = Math.max(2, Math.min(100, s.r * 100)) + '%'; g.appendChild(i);
      if (s.waktu) { var u = el('u'); u.style.left = s.waktu * 100 + '%'; u.title = 'Seharusnya sudah sampai sini'; g.appendChild(u); }
      g.setAttribute('aria-hidden', 'true'); d.appendChild(g);
    }
    var p = el('p', 'ar-nilai');
    if (s.awal) { p.append(el('b', s.kelas, s.awal + '. '), document.createTextNode(s.teks)); } else p.appendChild(el('b', s.kelas, s.teks));
    d.appendChild(p);
    if (k.ket) d.appendChild(el('p', 'ar-ket', k.ket));
    return d;
  }
  function standar(daftar) {
    var s = daftar.filter(function (k) { return k.standar; });
    if (!s.length) return null;
    var w = el('div', 'ar-standar'), u = el('ul'); w.append(el('b', '', 'Standar kerja (belum dihitung otomatis)'), u);
    s.forEach(function (k) { u.appendChild(el('li', '', k.nama)); });
    return w;
  }
  /* Formulir mencatat satu hasil (konten, testimoni, observasi, rapat). selesai() dipanggil setelah tersimpan. */
  function formCatat(sb, k, w, selesai) {
    var f = el('form', 'ar-form'), t = el('input'), c = el('input'), l1 = el('label', '', 'Tanggal'), l2 = el('label', '', { md_konten: 'Tautan atau judul konten', md_testi: 'Nama pemberi testimoni', hr_observasi: 'Nama pengajar yang diobservasi' }[k.kode] || 'Keterangan');
    var salah = el('p', 'ar-salah'), b = el('button', 'ar-tbl utama', 'Simpan');
    t.type = 'date'; t.required = true; t.min = w.mulai; t.max = w.hari_ini; t.value = w.hari_ini; c.required = true; c.maxLength = 500; salah.setAttribute('role', 'alert'); b.type = 'submit';
    l1.appendChild(t); l2.appendChild(c); f.append(l2, l1, salah, b);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); salah.textContent = ''; b.disabled = true;
      Promise.resolve(sb.rpc('kpi_catat_tambah', { p_kpi: k.id, p_tanggal: t.value, p_catatan: c.value })).then(function (r) {
        b.disabled = false; if (r.error) { salah.textContent = r.error.message; return; }
        toast(window.MTO_TRIAL && window.MTO_TRIAL.aktif && window.MTO_TRIAL.aktif() ? 'Uji coba: tidak disimpan.' : 'Tercatat.'); selesai();
      }, function () { b.disabled = false; salah.textContent = 'Internet bermasalah. Coba lagi.'; });
    });
    return f;
  }
  window.MTO_KPI = { el: el, btn: btn, angka: angka, rp: rp, jt: jt, nilai: nilai, tgl: tgl, toast: toast, keadaan: keadaan, baris: baris, standar: standar, formCatat: formCatat };

  var NOMOR = 0;
  function gambar(wadah, d, sb, hanyaLihat, lagi, berhenti) {
    var k = el('section', 'ar-kartu'), sisa = d.hari_total - d.hari_ke + 1; wadah.textContent = '';
    k.append(el('h2', '', 'Target siklus ini'), el('p', 'ar-ket', tgl(d.mulai) + ' sampai ' + tgl(d.akhir) + ' · hari ke-' + d.hari_ke + ' dari ' + d.hari_total + ', sisa ' + sisa + ' hari'));
    var isi = el('div'); k.appendChild(isi);
    d.kpi.filter(function (x) { return !x.standar; }).forEach(function (x) {
      var b = baris(x, d); isi.appendChild(b);
      if (x.manual) {
        var punya = d.catatan.filter(function (c) { return c.kpi_id === x.id; }), aksi = el('div', 'ar-aksi');
        if (!hanyaLihat) { var tb = btn('ar-tbl', 'Catat', function () { if (b.querySelector('form')) { b.querySelector('form').remove(); return; } var f = formCatat(sb, x, d, lagi); aksi.after(f); f.querySelector('input').focus(); }); tb.setAttribute('aria-label', 'Catat ' + x.nama); aksi.appendChild(tb); }
        b.appendChild(aksi);
        if (punya.length) {
          var det = el('details'); det.appendChild(el('summary', '', 'Lihat ' + punya.length + ' catatan')); b.appendChild(det);
          punya.forEach(function (c) {
            var r = el('div', 'ar-baris'), kiri = el('div'); kiri.append(el('span', '', c.catatan), el('small', '', tgl(c.tanggal))); r.appendChild(kiri);
            if (c.milik && !hanyaLihat) r.appendChild(btn('ar-tbl merah', 'Hapus', function (e) {
              var h = e.currentTarget; if (h.dataset.yakin !== '1') { h.dataset.yakin = '1'; h.textContent = 'Yakin hapus?'; return; }
              h.disabled = true; Promise.resolve(sb.rpc('kpi_catat_hapus', { p_id: c.id })).then(function (x) { if (x.error) { h.disabled = false; toast(x.error.message, true); } else lagi(); }, function () { h.disabled = false; toast('Internet bermasalah. Coba lagi.', true); });
            }));
            det.appendChild(r);
          });
        }
      }
      if (x.kode === 'as_alasan' && berhenti && berhenti.some(function (o) { return !o.tercatat; })) b.appendChild(daftarBerhenti(berhenti, hanyaLihat));
    });
    if (d.peran === 'dealmaker' && !hanyaLihat) { var ab = el('div', 'ar-aksi'); ab.appendChild(btn('ar-tbl', 'Catat calon yang batal', function () { if (window.MTO_LAPOR && window.MTO_LAPOR.alasan) window.MTO_LAPOR.alasan('batal'); })); k.appendChild(ab); }
    var s = standar(d.kpi); if (s) k.appendChild(s);
    wadah.appendChild(k); wadah.hidden = false;
  }
  /* Peserta yang belum ada di periode berikutnya: ditanya alasannya, lalu dicatat. */
  function daftarBerhenti(daftar, hanyaLihat) {
    var belum = daftar.filter(function (x) { return !x.tercatat; }), det = el('details'), n = 0, lagi;
    det.appendChild(el('summary', '', belum.length + ' peserta belum lanjut dan belum ditanya alasannya'));
    function tambah() {
      belum.slice(n, n + 10).forEach(function (x) {
        var r = el('div', 'ar-item'), a = el('div', 'ar-aksi'), wa = String(x.wa || '').replace(/\D/g, '').replace(/^0/, '62');
        r.append(el('b', '', x.nama), el('p', 'ar-ket', x.periode + ' ' + x.gelombang + ', berakhir ' + tgl(x.berakhir)), a);
        if (wa) { var l = el('a', 'ar-tbl', 'Tanya lewat WhatsApp'); l.target = '_blank'; l.rel = 'noopener'; l.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent('Assalamu\'alaikum, Kak. Periode belajar ' + x.nama + ' di Mahkota Tahfizh Online sudah selesai tanggal ' + tgl(x.berakhir) + '. Apakah ingin melanjutkan? Kalau belum, boleh tahu alasannya, supaya kami bisa memperbaiki layanan?'); a.appendChild(l); }
        if (!hanyaLihat) a.appendChild(btn('ar-tbl', 'Catat alasan', function () { if (window.MTO_LAPOR && window.MTO_LAPOR.alasan) window.MTO_LAPOR.alasan('berhenti', x.nama, { email: x.email, periode: x.periode }); }));
        det.insertBefore(r, lagi);
      });
      n += 10; lagi.hidden = n >= belum.length;
    }
    lagi = btn('ar-tbl', 'Tampilkan 10 lagi', tambah); det.appendChild(lagi); tambah();
    return det;
  }
  /* lihat: email staf yang dilihat Pembina, atau kosong untuk diri sendiri. */
  function pasang(sb, wadah, lihat) {
    if (!sb || !wadah) return;
    var no = ++NOMOR, T = window.MTO_TRIAL;
    wadah.classList.add('ar');
    /* Selama latihan halaman lain, kartu ini disembunyikan; latihannya sendiri menyuapkan data contoh. */
    if (T && T.latihan && T.latihan() && !(window.MTO_CONTOH && window.MTO_CONTOH.target && window.MTO_CONTOH.target())) { wadah.hidden = true; return; }
    function gagal(e) { if (no !== NOMOR) return; console.error('Target gagal dimuat', e); wadah.textContent = ''; var k = el('section', 'ar-kartu'); k.append(el('h2', '', 'Target siklus ini'), el('p', 'ar-kosong', 'Target belum bisa dimuat.'), btn('ar-tbl', 'Coba lagi', function () { pasang(sb, wadah, lihat); })); wadah.appendChild(k); wadah.hidden = false; }
    Promise.resolve(sb.rpc('target_saya', lihat ? { p_lihat: lihat } : {})).then(function (r) {
      if (r.error) throw r.error;
      var d = r.data; if (no !== NOMOR) return;
      if (!d || !d.kpi || !d.kpi.length) { wadah.textContent = ''; wadah.hidden = true; return; }
      return (d.peran === 'aftersales' ? Promise.resolve(sb.rpc('berhenti_daftar')) : Promise.resolve({})).then(function (b) {
        if (no === NOMOR) gambar(wadah, d, sb, !!lihat, function () { pasang(sb, wadah, lihat); }, b.data);
      });
    }).catch(gagal);
  }
  window.MTO_TARGET_SAYA = { pasang: pasang };
  /* admin.html: muat saat halaman Tugas dibuka, dan saat Pembina berganti akun yang dilihat. */
  function muatAdmin() {
    var w = document.getElementById('tsTarget'), a = window.MTO_ADMIN;
    if (w && a && a.sb) pasang(a.sb, w, (window.MTO_LIHAT_SEBAGAI && window.MTO_LIHAT_SEBAGAI()) || null);
  }
  window.MTO_TARGET_SAYA.admin = muatAdmin;
  document.addEventListener('mto-lihat-ganti', muatAdmin);
  document.addEventListener('mto-alasan-tercatat', function () { if (location.hash === '#tugas') muatAdmin(); });
})();
