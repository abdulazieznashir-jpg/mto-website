/* Daftar sertifikat untuk After Sales dan Pembina (admin.html, menu Peserta): cari, unduh ulang, batalkan. */
(function () {
  'use strict';
  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function tombol(cls, teks, klik) { var b = el('button', cls, teks); b.type = 'button'; b.addEventListener('click', klik); return b; }
  function buka() {
    var S = window.MTO_SERTIFIKAT, sb = window.MTO_ADMIN && window.MTO_ADMIN.sb; if (!S || !sb) return;
    var dlg = S.dialog('Sertifikat murid'), cari = el('input'), daftar = el('div'), tunda = 0, urut = 0;
    cari.type = 'search'; cari.placeholder = 'Cari nama murid, guru, atau nomor'; cari.setAttribute('aria-label', 'Cari sertifikat');
    cari.addEventListener('input', function () { clearTimeout(tunda); tunda = setTimeout(muat, 350); });
    dlg.append(el('p', '', 'Dibuat oleh guru setelah murid lulus ujian juz. Salah juz, nama, atau predikat? Batalkan, lalu minta guru membuat ulang.'), cari, daftar, tombol('', 'Tutup', function () { dlg.close(); }));
    function muat() {
      var ini = ++urut;
      sb.rpc('sertifikat_daftar', { p_cari: cari.value }).then(function (r) {
        if (ini !== urut) return; /* jawaban pencarian lama jangan menimpa yang baru */
        daftar.textContent = '';
        if (r.error) { daftar.appendChild(el('p', 'srt-salah', r.error.message)); return; }
        var d = Array.isArray(r.data) ? r.data : [];
        if (!d.length) daftar.appendChild(el('p', '', cari.value ? 'Tidak ada yang cocok.' : 'Belum ada sertifikat yang terbit.'));
        d.forEach(function (s) { daftar.appendChild(baris(s)); });
        if (d.length === 100) daftar.appendChild(el('p', '', 'Hanya 100 terbaru yang tampil. Pakai pencarian untuk yang lebih lama.'));
      });
    }
    function baris(s) {
      var b = el('div', 'srt-baris' + (s.status === 'batal' ? ' batal' : '')), salah = el('p', 'srt-salah'), aksi = el('div', 'srt-aksi'); salah.hidden = true;
      b.append(el('b', '', s.nama), el('small', '', 'Juz ' + s.juz + ' · ' + s.predikat + ' · ' + s.guru + ' · ' + S.tanggal(s.tanggal) + ' · ' + s.nomor));
      if (s.status === 'batal') { b.appendChild(el('small', 'srt-merah', 'Dibatalkan: ' + (s.batal_alasan || '-'))); return b; }
      function galat(e) { salah.textContent = e.message; salah.hidden = false; }
      var unduh = tombol('', 'Unduh', function () { unduh.disabled = true; S.ambil(sb, s.id).then(function (d) { return S.lihat(d, { judul: 'Sertifikat Juz ' + d.juz }); }).catch(galat).then(function () { unduh.disabled = false; }); });
      var batal = tombol('srt-merah srt-batal', 'Batalkan', function () {
        aksi.hidden = true;
        var f = el('div'), al = el('input'), ya, dua = el('div', 'srt-aksi'); al.name = 'alasan'; al.maxLength = 300; al.placeholder = 'Alasan, contoh: salah juz'; al.setAttribute('aria-label', 'Alasan pembatalan');
        ya = tombol('srt-merah srt-ya', 'Ya, batalkan', function () {
          if (al.value.trim().length < 3) { galat(new Error('Tuliskan alasannya dulu.')); return; }
          ya.disabled = true;
          sb.rpc('sertifikat_batal', { p_id: s.id, p_alasan: al.value }).then(function (r) { if (r.error) { ya.disabled = false; galat(r.error); } else muat(); });
        });
        dua.append(ya, tombol('', 'Tidak jadi', function () { f.remove(); salah.hidden = true; aksi.hidden = false; }));
        f.append(al, dua); b.insertBefore(f, salah); al.focus();
      });
      aksi.append(unduh, batal); b.append(aksi, salah); return b;
    }
    muat();
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#srtBuka')) buka(); });
})();
