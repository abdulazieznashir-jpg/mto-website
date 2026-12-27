/* Halaman Keuangan (Finance + Pembina): mukafaah pengajar, gaji tim, rekening, dan centang transfer.
 * Semua data lewat RPC SECURITY DEFINER yang memeriksa akses di database (_boleh_keuangan). */
(function () {
  var URL_SB = 'https://bvltmjurkgnzmwtgdaic.supabase.co';
  var KUNCI = 'sb_publishable_F4qsCGTEYFcxgJmqJd0TZg_yas0Ho1g';
  var JS_SB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js';
  var $ = function (id) { return document.getElementById(id); };
  var sb, REK = {}, MK = [], GJ = [], PER = null, BULAN = '', OWNER = false, BK = [], KR = [], UP = null, SIBUK = false, FMK = 'semua', FGJ = 'semua';
  var SARING = { semua: '', lunas: 'sudah ditransfer', belum: 'belum ditransfer' };
  var KATEGORI = { murid_kurang: 'Murid belum masuk hitungan', tarif_salah: 'Tarif / jenis peserta keliru', pertemuan: 'Jumlah pertemuan / prorata', bonus: 'Bonus belum masuk', belum_masuk: 'Transfer belum masuk', lainnya: 'Lainnya' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rp(n) { return n == null ? '—' : Number(n).toLocaleString('id-ID'); }
  function tgl(s) { try { return new Date(s + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return s || ''; } }
  function pesan(t, buruk) { var p = $('kgPesan'); p.hidden = !t; p.textContent = t || ''; p.className = 'kg-pesan' + (buruk ? ' bad' : ''); }
  function rpc(n, a) { return sb.rpc(n, a || {}).then(function (r) { if (r.error) throw new Error(r.error.message); return r.data; }); }
  function hariIni() { var d = new Date(Date.now() + 7 * 3600e3); return d.toISOString().slice(0, 10); }

  function rekCell(email, nama) {
    var r = REK[email];
    return (r ? '<td data-label="Bank">' + esc(r.bank) + '</td><td data-label="No. rekening" class="kg-rek">' + esc(r.no_rek) + ' <button type="button" class="kg-mini" data-rek="' + esc(email) + '" data-nama="' + esc(nama) + '">Ubah</button></td>'
      : '<td data-label="Bank"><span class="kg-kosong">⚠ Kosong</span></td><td data-label="No. rekening"><button type="button" class="kg-mini" data-rek="' + esc(email) + '" data-nama="' + esc(nama) + '">Isi rekening</button></td>');
  }

  /* Kartu rekap sekaligus tombol saring: semua, sudah ditransfer, atau belum. */
  function kartu(f, aktif, kelas, judul, nilai) {
    return '<button type="button" class="' + kelas + '" data-f="' + f + '" aria-pressed="' + (aktif === f) + '"><small>' + judul + '</small><b>Rp' + rp(nilai) + '</b></button>';
  }
  function ketSaring(el, f, n, sebutan) {
    el.hidden = f === 'semua';
    el.innerHTML = f === 'semua' ? '' : 'Menampilkan ' + n + ' ' + sebutan + ' yang ' + SARING[f] + '. <button type="button" class="kg-mini" data-f="semua">Tampilkan semua</button>';
  }
  function pasangSaring(idRekap, idKet, ambil, atur) {
    [idRekap, idKet].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        var t = e.target.closest('[data-f]'); if (!t) return;
        var f = t.getAttribute('data-f');
        atur(ambil() === f ? 'semua' : f);
        var b = $(idRekap).querySelector('[data-f="' + ambil() + '"]'); if (b) b.focus({ preventScroll: true });
      });
    });
  }
  /* Yang sudah diterima pengajar = transfer periode itu + koreksi yang sudah dibayar. Hanya koreksi yang memang bagian dari
     hitungan gaji (bonus, prorata, dsb. di luar total), dan jumlahnya tidak boleh melebihi total. */
  function hitungBayar(g) {
    var d = g.data || {}, b = d.bayar, total = d.total || 0, ok = !!(b && b.status === 'lunas');
    var transfer = ok ? (b.jumlah == null ? total : Number(b.jumlah)) : 0;
    var koreksi = KR.reduce(function (a, k) { return a + (k.status === 'dibayar' && (k.kategori === 'murid_kurang' || k.kategori === 'tarif_salah') && k.email === g.email && k.periode === PER.periode && k.gelombang === PER.gelombang ? (k.selisih || 0) : 0); }, 0);
    var dibayar = transfer >= total ? transfer : Math.min(total, transfer + Math.max(0, koreksi));
    return { total: total, ok: ok, dibayar: dibayar, kurang: Math.max(0, total - dibayar) };
  }

  /* ---------- Mukafaah ---------- */
  function muatMk() {
    if (!PER) return;
    $('kgMkBody').innerHTML = '<tr><td colspan="10">Memuat…</td></tr>';
    Promise.all([rpc('admin_mukafaah', { p_periode: PER.periode, p_gel: PER.gelombang }), rpc('keu_rekening_daftar'), rpc('keu_bukti_daftar', { p_periode: PER.periode, p_gel: PER.gelombang })]).then(function (x) {
      MK = x[0] || []; REK = x[1] || {}; BK = x[2] || []; gambarMk();
    }).catch(function (e) { $('kgMkBody').innerHTML = '<tr><td colspan="10" class="kg-kosong">' + esc(e.message) + '</td></tr>'; });
  }
  function gambarMk() {
    var q = ($('kgCari').value || '').toLowerCase();
    var tot = 0, lunas = 0, sisa = 0, peserta = 0, n = 0;
    MK.forEach(function (g) { var h = hitungBayar(g); tot += h.total; lunas += h.dibayar; sisa += h.kurang; peserta += ((g.data || {}).rincian || []).length; n++; });
    $('kgRekap').innerHTML = '<div><small>Jumlah pengajar</small><b>' + n + '</b></div><div><small>Total peserta</small><b>' + peserta + '</b></div>' +
      kartu('semua', FMK, 'total', 'Total gaji yang harus dibayar', tot) + kartu('lunas', FMK, 'ok', 'Sudah disalurkan', lunas) + kartu('belum', FMK, 'belum', 'Belum disalurkan', sisa);
    var tampil = MK.filter(function (g) {
      var h = hitungBayar(g);
      if (FMK === 'lunas' && !h.dibayar) return false;
      if (FMK === 'belum' && !h.kurang) return false;
      return !q || (g.nama || '').toLowerCase().indexOf(q) !== -1;
    });
    ketSaring($('kgSaringMk'), FMK, tampil.length, 'pengajar');
    var no = 0;
    $('kgMkBody').innerHTML = tampil.map(function (g) {
      var d = g.data || {}, b = d.bayar, h = hitungBayar(g), ok = h.ok;
      no++;
      return '<tr class="' + (ok ? 'lunas' : '') + ((d.total || 0) === 0 ? ' nol' : '') + '"><td class="k-no" data-label="No">' + no + '</td><td class="k-nama" data-label="Nama">' + esc(g.nama) + '</td>' +
        '<td data-label="Kategori">' + (/^l/i.test(g.jk || '') ? 'Ikhwan' : (/^p/i.test(g.jk || '') ? 'Akhwat' : '—')) + '</td>' +
        '<td data-label="Skema">' + (g.skema ? '<span class="kg-skema ' + esc(g.skema) + '">' + (g.skema === 'baru' ? 'Baru' : 'Lama') + '</span>' : '—') + '</td>' +
        '<td class="k-n" data-label="Peserta">' + (d.rincian || []).length + '</td><td class="k-n" data-label="Total gaji">Rp' + rp(d.total || 0) + '</td>' +
        rekCell(g.email, g.nama) +
        '<td class="k-stat" data-label="Status penyaluran"><label class="kg-cek"><input type="checkbox" data-bayar="' + esc(g.email) + '"' + (ok ? ' checked' : '') + ((d.total || 0) === 0 ? ' disabled' : '') + '> ' + (ok ? 'Sudah ditransfer' : 'Belum') + '</label>' + (ok && h.kurang ? '<button type="button" class="kg-mini" data-ke-koreksi>Kurang Rp' + rp(h.kurang) + ' · lihat di Koreksi</button>' : '') + tombolBukti(g) + '</td>' +
        '<td data-label="Tanggal">' + (ok && b.dibayar_tgl ? esc(tgl(b.dibayar_tgl)) : '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="10">' + (MK.length ? 'Tidak ada pengajar yang cocok.' : 'Belum ada pengajar di periode ini.') + '</td></tr>';
    gambarKurang();
  }
  /* Sudah ditransfer tetapi jumlahnya kurang dari hitungan sekarang: tampil di tab Koreksi sampai dilunasi. */
  function daftarKurang() {
    return MK.filter(function (g) {
      var h = hitungBayar(g);
      return h.ok && h.kurang && !KR.some(function (k) { return k.status === 'diajukan' && (k.kategori === 'murid_kurang' || k.kategori === 'tarif_salah') && k.email === g.email && k.periode === PER.periode && k.gelombang === PER.gelombang; });
    });
  }
  function gambarKurang() {
    var d = PER && MK.length ? daftarKurang() : [];
    $('kgKurang').innerHTML = d.map(function (g) {
      var h = hitungBayar(g);
      return '<article class="kg-kr diajukan"><header><div><b>' + esc(g.nama) + '</b><small>' + esc(PER.periode + ' · ' + PER.gelombang) + ' · terhitung otomatis</small></div><span class="kg-kr-tag">Kurang transfer</span></header>' +
        '<p class="kg-kr-nom">Kurang Rp' + rp(h.kurang) + '</p><p>Sudah ditransfer Rp' + rp(h.dibayar) + ' dari Rp' + rp(h.total) + '.</p>' +
        '<div class="kg-kr-aksi"><button type="button" class="kg-pri" data-kurang="' + esc(g.email) + '">Sudah ditransfer: unggah bukti</button></div></article>';
    }).join('');
    lencanaKr();
  }
  $('kgKurang').addEventListener('click', function (e) {
    var t = e.target.closest('[data-kurang]'); if (!t || SIBUK) return;
    var g = MK.filter(function (x) { return x.email === t.getAttribute('data-kurang'); })[0]; if (!g) return;
    var h = hitungBayar(g), per = PER;
    t.disabled = true;
    rpc('keu_koreksi_catat', { p_email: g.email, p_periode: per.periode, p_gel: per.gelombang, p_kategori: 'murid_kurang', p_selisih: h.kurang,
      p_alasan: 'Sudah ditransfer Rp' + rp(h.dibayar) + ', hitungan sekarang Rp' + rp(h.total) + '.' })
      .then(function (id) { pesan(''); muatKr(); bukaUnggah({ email: g.email, nama: g.nama, periode: per.periode, gelombang: per.gelombang, koreksi: id }); })
      .catch(function (er) { t.disabled = false; pesan(er.message, true); });
  });
  $('kgMkBody').addEventListener('click', function (e) { if (e.target.closest('[data-ke-koreksi]')) document.querySelector('.kg-tabs [data-t="kr"]').click(); });
  $('kgMkBody').addEventListener('change', function (e) {
    var c = e.target.closest('[data-bayar]'); if (!c) return;
    var email = c.getAttribute('data-bayar'), g = MK.filter(function (x) { return x.email === email; })[0]; if (!g) return;
    c.disabled = true;
    rpc('admin_mukafaah_bayar', { p_email: email, p_periode: PER.periode, p_gel: PER.gelombang, p_status: c.checked ? 'lunas' : 'dijadwalkan', p_jumlah: g.data.total, p_tgl: c.checked ? hariIni() : null, p_catatan: null })
      .then(function () { pesan(''); muatMk(); }).catch(function (er) { c.checked = !c.checked; c.disabled = false; pesan(er.message, true); });
  });

  /* ---------- Bukti transfer ---------- */
  function buktiGuru(email) { return BK.filter(function (b) { return b.email === email && !b.koreksi_id; }); }
  function tombolBukti(g) {
    var n = buktiGuru(g.email).length;
    return '<span class="kg-bukti-aksi">' + (n ? '<button type="button" class="kg-mini" data-lihat="' + esc(g.email) + '">Lihat bukti (' + n + ')</button>' : '') +
      ((g.data || {}).total ? '<button type="button" class="kg-mini" data-unggah="' + esc(g.email) + '">+ Bukti</button>' : '') + '</span>';
  }
  function tautan(paths) {
    if (!paths.length) return Promise.resolve({});
    return sb.storage.from('bukti-gaji').createSignedUrls(paths, 3600).then(function (r) {
      var m = {}; (r.data || []).forEach(function (x) { if (x.signedUrl) m[x.path] = x.signedUrl; }); return m;
    });
  }
  function gambarBukti(url, path) {
    if (!url) return '<span class="kg-file">Berkas tidak bisa dibuka</span>';
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + (/\.pdf$/i.test(path) ? '<span class="kg-file">PDF</span>' : '<img src="' + esc(url) + '" alt="Bukti transfer" loading="lazy">') + '</a>';
  }
  function bukaLihat(email) {
    var g = MK.filter(function (x) { return x.email === email; })[0], daftar = buktiGuru(email);
    tautan(daftar.map(function (b) { return b.path; })).then(function (u) {
      $('kgLihatJudul').textContent = 'Bukti transfer ' + (g ? g.nama : '') + ' · ' + PER.periode + ' ' + PER.gelombang;
      $('kgLihatIsi').innerHTML = daftar.map(function (b) { return '<figure>' + gambarBukti(u[b.path], b.path) + '<button type="button" class="kg-mini" data-hapus="' + b.id + '">Hapus</button></figure>'; }).join('');
      $('kgLihat').showModal();
    });
  }
  $('kgLihatTutup').addEventListener('click', function () { $('kgLihat').close(); });
  function hapusBukti(t) {
    if (!window.confirm('Hapus bukti ini? Pengajar tidak bisa melihatnya lagi.')) return;
    t.disabled = true;
    rpc('keu_bukti_hapus', { p_id: Number(t.getAttribute('data-hapus')) }).then(function (path) { return path ? sb.storage.from('bukti-gaji').remove([path]) : null; })
      .then(function (r) {
        if (r && r.error) throw new Error('Bukti sudah dilepas dari akun pengajar, tetapi berkasnya gagal dihapus: ' + r.error.message);
        pesan('');
      }).catch(function (er) { pesan(er.message, true); }).then(function () { $('kgLihat').close(); muatMk(); muatKr(); });
  }
  $('kgLihatIsi').addEventListener('click', function (e) { var t = e.target.closest('[data-hapus]'); if (t) hapusBukti(t); });

  /* Tebakan pengajar dari nama berkas. Hanya dipakai bila tepat satu nama cocok; selebihnya dipilih manual. */
  function tebak(namaBerkas, daftar) {
    var f = namaBerkas.toLowerCase().replace(/[^a-z]+/g, ' '), cocok = [], terbaik = 0;
    daftar.forEach(function (g) {
      var n = String(g.nama || '').toLowerCase().replace(/ustadzah|ustadz/g, '').split(/[^a-z]+/).filter(function (w) { return w.length >= 4 && f.indexOf(w) !== -1; }).length;
      if (n > terbaik) { terbaik = n; cocok = [g.email]; } else if (n && n === terbaik) cocok.push(g.email);
    });
    return cocok.length === 1 ? cocok[0] : '';
  }
  /* opsi: {email, nama, periode, gelombang, koreksi}. Tanpa email = unggah massal, pengajar dipilih per berkas. */
  function bukaUnggah(opsi) {
    if (SIBUK) return;
    UP = { opsi: opsi, berkas: [] };
    var massal = !opsi.email;
    $('kgUpJudul').textContent = (massal ? 'Unggah semua bukti transfer' : 'Bukti transfer ' + opsi.nama) + ' · ' + opsi.periode + ' ' + opsi.gelombang;
    $('kgUpKet').textContent = massal ? 'Pilih semua tangkapan layar sekaligus, lalu cocokkan tiap gambar dengan pengajarnya. Setiap pengajar hanya melihat bukti miliknya.' : 'Pilih tangkapan layar atau PDF bukti transfer.';
    $('kgUpTandaiBaris').hidden = !!opsi.koreksi;
    $('kgUpFile').value = ''; $('kgUpInfo').textContent = ''; $('kgUpList').innerHTML = ''; $('kgUpKirim').disabled = true; $('kgUpKirim').textContent = 'Kirim';
    $('kgUp').showModal();
  }
  function cekSiap() {
    var n = UP.berkas.length, kosong = UP.berkas.filter(function (b) { return !b.email; }).length;
    $('kgUpKirim').disabled = SIBUK || !n || !!kosong;
    $('kgUpKirim').textContent = n ? 'Kirim ' + n + ' bukti' : 'Kirim';
    $('kgUpInfo').textContent = kosong ? kosong + ' gambar belum dipilih pengajarnya.' : '';
  }
  function gambarUnggah() {
    var daftar = MK.filter(function (g) { return (g.data || {}).total; });
    $('kgUpList').innerHTML = UP.berkas.map(function (b, i) {
      var pilih = UP.opsi.email ? '<b>' + esc(UP.opsi.nama) + '</b>' : '<select data-i="' + i + '" aria-label="Pengajar"><option value="">Pilih pengajar…</option>' + daftar.map(function (g) {
        var r = REK[g.email];
        return '<option value="' + esc(g.email) + '"' + (g.email === b.email ? ' selected' : '') + '>' + esc(g.nama + ' · Rp' + rp(g.data.total) + (r ? ' · ' + r.bank + ' ' + String(r.no_rek).slice(-4) : '')) + '</option>';
      }).join('') + '</select>';
      return '<div class="kg-up-item">' + (b.file.type === 'application/pdf' ? '<span class="kg-file">PDF</span>' : '<img src="' + b.url + '" alt="">') +
        '<div><small>' + esc(b.file.name) + '</small>' + pilih + '</div><button type="button" class="kg-mini" data-buang="' + i + '">Buang</button></div>';
    }).join('');
    cekSiap();
  }
  $('kgUpFile').addEventListener('change', function () {
    var tolak = 0;
    Array.prototype.forEach.call(this.files || [], function (f) {
      if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type) || f.size > 6 * 1048576 || UP.berkas.length >= 80) { tolak++; return; }
      UP.berkas.push({ file: f, url: URL.createObjectURL(f), email: UP.opsi.email || tebak(f.name, MK.filter(function (g) { return (g.data || {}).total; })) });
    });
    this.value = ''; gambarUnggah();
    if (tolak) $('kgUpInfo').textContent = tolak + ' berkas dilewati (hanya JPG, PNG, WEBP, atau PDF, maksimal 6 MB).';
  });
  $('kgUpList').addEventListener('change', function (e) { var s = e.target.closest('select[data-i]'); if (s) { UP.berkas[+s.getAttribute('data-i')].email = s.value; cekSiap(); } });
  $('kgUpList').addEventListener('click', function (e) { var t = e.target.closest('[data-buang]'); if (t) { UP.berkas.splice(+t.getAttribute('data-buang'), 1); gambarUnggah(); } });
  $('kgUpBatal').addEventListener('click', function () { $('kgUp').close(); });
  /* Selama mengunggah, seluruh isi dialog terkunci dan tombol Escape diabaikan. */
  function kunci(ya) {
    SIBUK = ya;
    Array.prototype.forEach.call($('kgUpForm').querySelectorAll('input, select, button'), function (x) { x.disabled = ya; });
  }
  $('kgUp').addEventListener('cancel', function (e) { if (SIBUK) e.preventDefault(); });
  function idAcak() { return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2); }
  $('kgUpForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (SIBUK) return;
    var o = UP.opsi, berkas = UP.berkas.slice(), naik = [], items = [], tandai = !o.koreksi && $('kgUpTandai').checked, dikirim = false;
    var tombol = $('kgUpKirim'); kunci(true);
    var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
    berkas.reduce(function (p, b, i) {
      return p.then(function () {
        tombol.textContent = 'Mengunggah ' + (i + 1) + '/' + berkas.length + '…';
        var path = o.periode + '-' + o.gelombang + '/' + idAcak() + '.' + ext[b.file.type];
        return sb.storage.from('bukti-gaji').upload(path, b.file, { contentType: b.file.type }).then(function (r) {
          if (r.error) throw new Error(r.error.message);
          naik.push(path); items.push({ email: b.email, periode: o.periode, gelombang: o.gelombang, path: path, koreksi_id: o.koreksi || null });
        });
      });
    }, Promise.resolve()).then(function () {
      dikirim = true;
      return sb.rpc('keu_bukti_simpan', { p_items: items, p_tandai: tandai }).then(function (r) {
        if (!r.error) return;
        var er = new Error(r.error.message); er.ditolak = !!r.error.code; throw er;
      });
    }).then(function () {
      kunci(false); $('kgUp').close(); pesan(items.length + ' bukti terkirim ke akun pengajar.'); muatMk(); muatKr();
    }).catch(function (er) {
      kunci(false);
      /* Berkas hanya dihapus bila pasti tidak tersimpan. Bila jawaban server hilang di jalan, berkas dibiarkan. */
      if (dikirim && !er.ditolak) { $('kgUp').close(); pesan('Sambungan terputus. Periksa dulu apakah buktinya sudah masuk sebelum mengunggah lagi.', true); muatMk(); muatKr(); return; }
      if (naik.length) sb.storage.from('bukti-gaji').remove(naik);
      cekSiap(); $('kgUpInfo').textContent = er.message;
    });
  });
  $('kgUpSemua').addEventListener('click', function () { if (PER) bukaUnggah({ periode: PER.periode, gelombang: PER.gelombang }); });
  $('kgMkBody').addEventListener('click', function (e) {
    var l = e.target.closest('[data-lihat]'); if (l) { bukaLihat(l.getAttribute('data-lihat')); return; }
    var u = e.target.closest('[data-unggah]'); if (!u) return;
    var g = MK.filter(function (x) { return x.email === u.getAttribute('data-unggah'); })[0];
    if (g) bukaUnggah({ email: g.email, nama: g.nama, periode: PER.periode, gelombang: PER.gelombang });
  });

  /* ---------- Koreksi gaji ---------- */
  function angkaRp(s) { return parseInt(String(s).trim().replace(/[.,]\d{1,2}$/, '').replace(/\D/g, ''), 10); }
  function lencanaKr() { var n = KR.filter(function (k) { return k.status === 'diajukan'; }).length + (PER && MK.length ? daftarKurang().length : 0), l = $('kgLencanaKr'); l.hidden = !n; l.textContent = String(n); }
  function muatKr() {
    rpc('keu_koreksi_daftar').then(function (r) {
      KR = r || []; lencanaKr(); if (PER && MK.length) gambarMk();
      var paths = []; KR.forEach(function (k) { (k.bukti || []).forEach(function (b) { paths.push(b.path); }); });
      return tautan(paths).then(gambarKr);
    }).catch(function (e) { $('kgKrDaftar').innerHTML = '<p class="kg-kosong">' + esc(e.message) + '</p>'; });
  }
  function gambarKr(u) {
    $('kgKrDaftar').innerHTML = KR.map(function (k) {
      var buka = k.status === 'diajukan', lb = buka ? 'Menunggu' : (k.status === 'dibayar' ? 'Sudah ditransfer' : 'Dijawab, tidak dibayar');
      return '<article class="kg-kr ' + esc(k.status) + '"><header><div><b>' + esc(k.nama) + '</b><small>' + esc(k.periode + ' · ' + k.gelombang + ' · ' + (KATEGORI[k.kategori] || k.kategori)) + ' · ' + esc(waktuRelatif(k.dibuat_at)) + (k.sendiri ? '' : ' · dicatat admin') + '</small></div><span class="kg-kr-tag">' + lb + '</span></header>' +
        (k.selisih ? '<p class="kg-kr-nom">Kurang Rp' + rp(k.selisih) + '</p>' : '') + '<p>' + esc(k.alasan) + '</p>' +
        (k.jawaban ? '<p class="kg-kr-jawab">Jawaban: ' + esc(k.jawaban) + '</p>' : '') +
        ((k.bukti || []).length ? '<div class="kg-thumbs">' + k.bukti.map(function (b) { return '<figure>' + gambarBukti(u[b.path], b.path) + '<button type="button" class="kg-mini" data-hapus="' + b.id + '">Hapus</button></figure>'; }).join('') + '</div>' : '') +
        (buka ? '<div class="kg-kr-aksi"><button type="button" class="kg-pri" data-kr-bayar="' + k.id + '">Sudah ditransfer: unggah bukti</button><button type="button" class="kg-sek" data-kr-tolak="' + k.id + '">Tidak dibayar</button></div>' : '') +
        '</article>';
    }).join('') || '<p class="kg-sub">Belum ada koreksi yang diajukan.</p>';
  }
  $('kgKrDaftar').addEventListener('click', function (e) {
    var h = e.target.closest('[data-hapus]'); if (h) { hapusBukti(h); return; }
    var b = e.target.closest('[data-kr-bayar]'), t = e.target.closest('[data-kr-tolak]'); if (!b && !t) return;
    var id = Number((b || t).getAttribute(b ? 'data-kr-bayar' : 'data-kr-tolak')), k = KR.filter(function (x) { return x.id === id; })[0]; if (!k) return;
    if (b) { bukaUnggah({ email: k.email, nama: k.nama, periode: k.periode, gelombang: k.gelombang, koreksi: k.id }); return; }
    var alasan = window.prompt('Alasan tidak dibayar (akan dibaca pengajar):', '');
    if (alasan === null) return;
    rpc('keu_koreksi_selesai', { p_id: id, p_status: 'ditolak', p_jawaban: alasan }).then(function () { pesan(''); muatKr(); }).catch(function (er) { pesan(er.message, true); });
  });
  $('kgKrCatat').addEventListener('click', function () {
    if (!PER) return;
    var f = $('kgKrForm'); f.reset();
    $('kgKrJudul').textContent = 'Catat koreksi · ' + PER.periode + ' ' + PER.gelombang;
    f.email.innerHTML = '<option value="">Pilih pengajar…</option>' + MK.map(function (g) { return '<option value="' + esc(g.email) + '">' + esc(g.nama) + '</option>'; }).join('');
    f.kategori.innerHTML = Object.keys(KATEGORI).map(function (x) { return '<option value="' + x + '">' + esc(KATEGORI[x]) + '</option>'; }).join('');
    $('kgKrInfo').textContent = '';
    $('kgKrDlg').showModal();
  });
  $('kgKrBatal').addEventListener('click', function () { $('kgKrDlg').close(); });
  $('kgKrForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    var n = angkaRp(f.selisih.value);
    rpc('keu_koreksi_catat', { p_email: f.email.value, p_periode: PER.periode, p_gel: PER.gelombang, p_kategori: f.kategori.value, p_selisih: n > 0 ? n : null, p_alasan: f.alasan.value })
      .then(function () { $('kgKrDlg').close(); muatKr(); }).catch(function (er) { $('kgKrInfo').textContent = er.message; });
  });

  /* ---------- Gaji tim ---------- */
  var PERAN = { aftersales: 'After Sales', dealmaker: 'Deal Maker', hrd: 'HRD', koordinator: 'Koordinator', medsos: 'Media Sosial', lainnya: 'Lainnya' };
  function muatGj() {
    if (!BULAN) return;
    $('kgGjBody').innerHTML = '<tr><td colspan="8">Memuat…</td></tr>';
    Promise.all([rpc('keu_gaji_daftar', { p_bulan: BULAN }), rpc('keu_rekening_daftar')]).then(function (x) { GJ = x[0] || []; REK = x[1] || {}; gambarGj(); })
      .catch(function (e) { $('kgGjBody').innerHTML = '<tr><td colspan="8" class="kg-kosong">' + esc(e.message) + '</td></tr>'; });
  }
  function gambarGj() {
    var tot = 0, lunas = 0;
    GJ.forEach(function (s) { tot += s.gaji || 0; if (s.bayar && s.bayar.status === 'lunas') lunas += s.gaji || 0; });
    $('kgGjRekap').innerHTML = '<div><small>Jumlah tim</small><b>' + GJ.length + '</b></div>' + kartu('semua', FGJ, 'total', 'Total gaji bulan ini', tot) + kartu('lunas', FGJ, 'ok', 'Sudah disalurkan', lunas) + kartu('belum', FGJ, 'belum', 'Belum disalurkan', tot - lunas);
    var tampil = GJ.filter(function (s) {
      var ok = !!(s.bayar && s.bayar.status === 'lunas');
      return FGJ === 'lunas' ? ok : (FGJ === 'belum' ? !ok && !!s.gaji : true);
    });
    ketSaring($('kgSaringGj'), FGJ, tampil.length, 'anggota tim');
    $('kgGjBody').innerHTML = tampil.map(function (s, i) {
      var b = s.bayar, ok = b && b.status === 'lunas';
      return '<tr class="' + (ok ? 'lunas' : '') + '"><td class="k-no" data-label="No">' + (i + 1) + '</td><td class="k-nama" data-label="Nama">' + esc(s.nama) + '</td><td data-label="Peran">' + esc(PERAN[s.peran] || s.peran) + '</td>' +
        '<td class="k-n" data-label="Gaji bulanan">' + (s.gaji == null ? '<span class="kg-kosong">Belum diatur</span>' : 'Rp' + rp(s.gaji)) + (OWNER ? ' <button type="button" class="kg-mini" data-gaji="' + esc(s.email) + '">Atur</button>' : '') + '</td>' +
        rekCell(s.email, s.nama) +
        '<td class="k-stat" data-label="Status penyaluran"><label class="kg-cek"><input type="checkbox" data-gj="' + esc(s.email) + '"' + (ok ? ' checked' : '') + (s.gaji ? '' : ' disabled') + '> ' + (ok ? 'Sudah ditransfer' : 'Belum') + '</label></td>' +
        '<td data-label="Tanggal">' + (ok && b.dibayar_tgl ? esc(tgl(b.dibayar_tgl)) : '—') + '</td></tr>';
    }).join('') || '<tr><td colspan="8">' + (GJ.length ? 'Tidak ada anggota tim yang cocok.' : 'Belum ada anggota tim.') + '</td></tr>';
  }
  $('kgGjBody').addEventListener('change', function (e) {
    var c = e.target.closest('[data-gj]'); if (!c) return; c.disabled = true;
    rpc('keu_gaji_bayar', { p_email: c.getAttribute('data-gj'), p_bulan: BULAN, p_status: c.checked ? 'lunas' : 'dijadwalkan', p_tgl: c.checked ? hariIni() : null })
      .then(function () { pesan(''); muatGj(); }).catch(function (er) { c.checked = !c.checked; c.disabled = false; pesan(er.message, true); });
  });
  $('kgGjBody').addEventListener('click', function (e) {
    var t = e.target.closest('[data-gaji]'); if (!t) return;
    var v = window.prompt('Gaji bulanan (Rp, angka saja). Kosongkan untuk menghapus.', '');
    if (v === null) return;
    var n = v.trim() === '' ? null : parseInt(v.replace(/\D/g, ''), 10);
    rpc('keu_gaji_atur', { p_email: t.getAttribute('data-gaji'), p_jumlah: n }).then(muatGj).catch(function (er) { pesan(er.message, true); });
  });

  /* ---------- Rekening ---------- */
  var rekEmail = '';
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-rek]'); if (!t) return;
    rekEmail = t.getAttribute('data-rek');
    var f = $('kgRekForm'), r = REK[rekEmail] || {};
    $('kgRekJudul').textContent = 'Rekening ' + t.getAttribute('data-nama');
    f.bank.value = r.bank || ''; f.no.value = r.no_rek || ''; f.nama.value = r.atas_nama || t.getAttribute('data-nama');
    $('kgRek').showModal();
  });
  $('kgRekBatal').addEventListener('click', function () { $('kgRek').close(); });
  $('kgRekForm').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    rpc('rekening_atur', { p_email: rekEmail, p_bank: f.bank.value, p_no: f.no.value, p_nama: f.nama.value })
      .then(function () { $('kgRek').close(); (document.querySelector('.kg-tabs [aria-selected="true"]').getAttribute('data-t') === 'mk' ? muatMk : muatGj)(); })
      .catch(function (er) { pesan(er.message, true); $('kgRek').close(); });
  });


  /* ---------- Notifikasi ---------- */
  function waktuRelatif(iso) {
    try { var d = new Date(iso), m = Math.round((Date.now() - d.getTime()) / 60000); if (m < 1) return 'baru saja'; if (m < 60) return m + ' menit lalu'; if (m < 1440) return Math.round(m / 60) + ' jam lalu'; return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }); } catch (e) { return ''; }
  }
  function muatLencana() {
    rpc('keu_notifikasi_saya').then(function (r) {
      var n = (r || []).filter(function (x) { return !x.dibaca_at; }).length, l = $('kgLencana');
      l.hidden = !n; l.textContent = String(n);
    }).catch(function () { /* lencana tidak wajib */ });
  }
  function muatNt() {
    rpc('keu_notifikasi_saya').then(function (r) {
      r = r || []; var belum = r.filter(function (x) { return !x.dibaca_at; }).length;
      $('kgNtRingkas').textContent = r.length ? belum + ' belum dibaca dari ' + r.length + ' notifikasi' : 'Belum ada notifikasi.';
      $('kgNtSemua').disabled = !belum;
      $('kgNtDaftar').innerHTML = r.map(function (x) {
        return '<div class="kg-nt-item' + (x.dibaca_at ? '' : ' baru') + '"><b>' + esc(x.judul) + '</b><span>' + esc(x.isi || '') + '</span><small>' + esc(waktuRelatif(x.dibuat_at)) + '</small></div>';
      }).join('');
      var l = $('kgLencana'); l.hidden = !belum; l.textContent = String(belum);
    }).catch(function (e) { $('kgNtRingkas').textContent = e.message; });
  }
  $('kgNtSemua').addEventListener('click', function () { rpc('keu_notifikasi_baca').then(muatNt).catch(function (e) { pesan(e.message, true); }); });

  /* ---------- Tab dan mulai ---------- */
  document.querySelector('.kg-tabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-t]'); if (!b) return;
    document.querySelectorAll('.kg-tabs button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
    var tt = b.getAttribute('data-t'); $('kgMk').hidden = tt !== 'mk'; $('kgKr').hidden = tt !== 'kr'; $('kgGj').hidden = tt !== 'gj'; $('kgNt').hidden = tt !== 'nt';
    if (tt === 'kr') muatKr();
    if (tt === 'gj') muatGj();
    if (tt === 'nt') muatNt();
  });
  $('kgPeriode').addEventListener('change', function () { PER = JSON.parse(this.value); FMK = 'semua'; MK = []; $('kgRekap').innerHTML = ''; $('kgKurang').innerHTML = ''; lencanaKr(); $('kgSaringMk').hidden = true; muatMk(); });
  $('kgCari').addEventListener('input', gambarMk);
  $('kgBulan').addEventListener('change', function () { BULAN = this.value; FGJ = 'semua'; muatGj(); });
  pasangSaring('kgRekap', 'kgSaringMk', function () { return FMK; }, function (f) { FMK = f; gambarMk(); });
  pasangSaring('kgGjRekap', 'kgSaringGj', function () { return FGJ; }, function (f) { FGJ = f; gambarGj(); });

  function mulai() {
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      if (!s) { pesan('Anda belum masuk. Masuk dengan akun Finance atau Pembina, lalu buka halaman ini lagi.', true); return; }
      OWNER = false;
      return rpc('akses_saya').then(function (a) {
        if (!a.some(function (x) { return x.kunci === 'finance'; })) { pesan('Akun ini tidak punya akses Keuangan.', true); return; }
        if (window.MTO_PINDAH_AKUN) window.MTO_PINDAH_AKUN(sb, $('kgAksi'));
        if (window.MTO_PUSH) window.MTO_PUSH.bangun(sb, '#kgNtKartu', '.none', '/keuangan');
        muatLencana();
        return rpc('keu_saya').then(function (k) { OWNER = !!(k && k.owner); })
          .then(function () { return rpc('keu_periode_daftar'); }).then(function (p) {
          $('kgPeriode').innerHTML = (p || []).map(function (x) { return '<option value="' + esc(JSON.stringify(x)) + '">' + esc(x.periode + ' · ' + x.gelombang) + '</option>'; }).join('');
          PER = p && p[0] ? p[0] : null;
          var d = new Date(Date.now() + 7 * 3600e3); BULAN = d.toISOString().slice(0, 7); $('kgBulan').value = BULAN;
          pesan(''); $('kgPanel').hidden = false; muatMk(); muatKr();
          if (location.hash === '#koreksi') document.querySelector('.kg-tabs [data-t="kr"]').click();
        });
      });
    }).catch(function (e) { pesan(e.message, true); });
  }
  $('kgKeluar').addEventListener('click', function () { sb.auth.signOut().then(function () { location.replace('login'); }, function () { location.replace('login'); }); });

  var sc = document.createElement('script'); sc.src = JS_SB;
  sc.onload = function () { sb = window.supabase.createClient(URL_SB, KUNCI); mulai(); };
  sc.onerror = function () { pesan('Gagal memuat. Periksa koneksi lalu muat ulang.', true); };
  document.head.appendChild(sc);
})();
