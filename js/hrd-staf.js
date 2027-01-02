/* Panel HRD: absen dengan jam fleksibel dan daftar tugas (tanpa Pagi/Siang/Sore/Malam).
 * Aturan: tentukan jam mulai dan selesai dulu; tombol Absen aktif hanya sejak jam mulai sampai batas toleransi.
 * Tugas berupa ceklis biasa (tanpa jam per tugas). Semua dicek ulang di database.
 * Semua teks dari server dimasukkan lewat textContent.
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ST = { sb: null, status: null, tugas: [], lihat: null, offset: 0, buka: {}, alasan: null, pesanT: null, tick: null };

  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function sekarang() { return new Date(Date.now() + ST.offset); }
  function wib(d) { return new Date(d.getTime() + 7 * 3600000); }
  function hhmm(d) { var w = wib(d); return ('0' + w.getUTCHours()).slice(-2) + '.' + ('0' + w.getUTCMinutes()).slice(-2); }
  function hitung(ms) {
    var t = Math.max(0, Math.round(ms / 1000)), j = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    function p(n) { return ('0' + n).slice(-2); }
    return (j ? j + ':' : '') + p(m) + ':' + p(s);
  }
  function pesan(t, buruk, diam) {
    var p = $('hpPesan'); clearTimeout(ST.pesanT);
    p.textContent = t || ''; p.hidden = !t; p.className = 'hp-pesan' + (buruk ? ' bad' : '');
    if (t && !buruk) ST.pesanT = setTimeout(function () { p.hidden = true; }, 4500);
    if (t && buruk && !diam) p.scrollIntoView({ block: 'center', behavior: 'smooth' });   // galat harus kelihatan walau halaman sedang digulir
  }
  function hanyaLihat() { return !!ST.lihat && !(window.MTO_TRIAL && window.MTO_TRIAL.aktif()); }
  function rpc(nama, args) {
    var BACA = ['absen_status_saya', 'tugas_saya'];
    if (ST.lihat && !(BACA.indexOf(nama) < 0 && (window.MTO_TRIAL && window.MTO_TRIAL.aktif()))) {
      if (BACA.indexOf(nama) < 0) return Promise.reject(new Error('Mode lihat: tombol hanya bisa ditekan oleh orangnya sendiri.'));
      args = { p_email: ST.lihat, p_fungsi: nama, p_args: args || {} }; nama = 'owner_lihat_sebagai';
    }
    return Promise.resolve(ST.sb.rpc(nama, args || {})).then(function (r) {
      if (r && r.error) throw new Error(r.error.message || 'Gagal');
      return r ? r.data : null;
    });
  }

  /* ---------- Absen ---------- */
  function bulatkan(menit) { return Math.ceil(menit / 5) * 5; }
  function usulan() {
    var w = wib(sekarang()), m = bulatkan(w.getUTCHours() * 60 + w.getUTCMinutes() + 10);
    function f(x) { x = Math.min(x, 23 * 60 + 59); return ('0' + Math.floor(x / 60)).slice(-2) + ':' + ('0' + x % 60).slice(-2); }
    return { mulai: f(m), selesai: f(m + 240) };
  }
  function formRencana(kartu, judul, ket) {
    kartu.appendChild(el('h2', '', judul));
    kartu.appendChild(el('p', 'hp-ket', ket));
    var u = usulan(), baris = el('div', 'hp-baris');
    var l1 = el('label', '', 'Mulai kerja'), i1 = el('input'); i1.type = 'time'; i1.value = u.mulai; l1.appendChild(i1);
    var l2 = el('label', '', 'Selesai kerja'), i2 = el('input'); i2.type = 'time'; i2.value = u.selesai; l2.appendChild(i2);
    var b = el('button', 'hp-btn', 'Simpan jam kerja'); b.type = 'button';
    b.disabled = hanyaLihat();
    b.addEventListener('click', function () {
      b.disabled = true;
      rpc('absen_rencana_set', { p_mulai: i1.value, p_selesai: i2.value }).then(function () { pesan(''); return segarkan().then(function () { $('hpAbsen').scrollIntoView({ block: 'start', behavior: 'smooth' }); }); })
        .catch(function (e) { pesan(e.message, true); b.disabled = false; });
    });
    baris.appendChild(l1); baris.appendChild(l2); baris.appendChild(b);
    kartu.appendChild(baris);
  }
  /* Aturan kerja online + riwayat online/offline hari ini (rincian dibuka dengan menekan judulnya) */
  function aturanOnline() {
    return el('p', 'hp-kecil ts-aturan-online', 'Kami bekerja online dan status harus sesuai kenyataan. Selama jam kerja, biarkan halaman ini tetap terbuka dan internet menyala. Jika halaman ditutup atau internet mati, status Anda tampil Offline. Tekan Absen pulang saat benar-benar selesai bekerja.');
  }
  function muatRiwayat(isi) {
    var arg = ST.lihat ? { p_email: ST.lihat } : {};
    Promise.resolve(ST.sb.rpc('staf_online_riwayat', arg)).then(function (r) {
      var h = (window.MTO_RIWAYAT_ONLINE && r && !r.error) ? window.MTO_RIWAYAT_ONLINE.html(r.data) : '<p class="riw-kosong">Riwayat belum bisa dimuat.</p>';
      ST.riwHtml = h; if (isi.isConnected) isi.innerHTML = h;
    }).catch(function () { isi.innerHTML = '<p class="riw-kosong">Riwayat belum bisa dimuat.</p>'; });
  }
  function blokRiwayat(k) {
    var d = el('details', 'ts-riw'); d.open = !!ST.riwBuka;
    d.appendChild(el('summary', '', 'Riwayat online hari ini'));
    var isi = el('div', 'ts-riw-isi'); d.appendChild(isi);
    if (ST.riwHtml) isi.innerHTML = ST.riwHtml; else isi.textContent = 'Memuat…';
    d.addEventListener('toggle', function () { ST.riwBuka = d.open; if (d.open) muatRiwayat(isi); });
    if (d.open) muatRiwayat(isi);
    k.appendChild(d);
  }
  function renderAbsen() {
    var k = $('hpAbsen'); k.textContent = '';
    var s = ST.status, a = s.absen, r = s.rencana, now = sekarang();
    ST.tickFn = null;
    /* Jam kerja baru yang dibuat sesudah pulang = sesi berikutnya di hari yang sama. */
    var lagi = !!(a && a.masuk_at && a.pulang_at && r && new Date(r.buka_at) >= new Date(Math.floor(Date.parse(a.pulang_at) / 60000) * 60000) && now <= new Date(r.tutup_at));
    if (a && a.masuk_at && a.pulang_at && !lagi) {
      var st = el('div', 'hp-status'); st.appendChild(el('span', 'hp-titik')); st.appendChild(el('span', '', 'Kerja hari ini selesai'));
      k.appendChild(st);
      var menit = Math.max(0, Math.round((Date.parse(a.pulang_at) - Date.parse(a.masuk_at)) / 60000) - ((a.jeda && a.jeda.menit) || 0));
      k.appendChild(el('p', 'hp-ket', 'Masuk pertama ' + hhmm(new Date(a.masuk_at)) + ' · pulang terakhir ' + hhmm(new Date(a.pulang_at)) + ' WIB · total kerja ' + Math.floor(menit / 60) + ' jam ' + (menit % 60) + ' menit'));
      if (!hanyaLihat()) {
        var bl = el('button', 'hp-btn besar', 'Kerja lagi hari ini'); bl.type = 'button';
        bl.addEventListener('click', function () { k.textContent = ''; formRencana(k, 'Sesi berikutnya', 'Tentukan jam mulai dan selesai sesi ini. Absen bisa ditekan sejak jam mulai.'); });
        k.appendChild(bl);
      }
      blokRiwayat(k);
      return;
    }
    if (a && a.masuk_at && !lagi) {
      var st2 = el('div', 'hp-status'); st2.appendChild(el('span', 'hp-titik on')); st2.appendChild(el('span', '', 'Sedang bekerja'));
      k.appendChild(st2);
      var ket = 'Absen masuk ' + hhmm(new Date(a.masuk_at)) + ' WIB' + (a.jadwal_pulang ? ' · absen pulang otomatis pukul ' + a.jadwal_pulang.replace(':', '.') : '');
      k.appendChild(el('p', 'hp-ket', ket));
      var cnt = el('div', 'hp-hitung', ''); k.appendChild(cnt);
      var habis = a.jadwal_pulang ? Date.parse(a.tanggal + 'T' + a.jadwal_pulang + ':00+07:00') : 0, dicek = 0;
      ST.tickFn = function () {
        var n = sekarang().getTime();
        cnt.textContent = hitung(n - new Date(a.masuk_at));
        if (habis && n > habis + 65000 && n - dicek > 60000) { dicek = n; segarkan(); }
      };
      var bp = el('button', 'hp-btn merah besar', 'Absen pulang'); bp.type = 'button'; bp.disabled = hanyaLihat();
      bp.addEventListener('click', function () {
        bp.disabled = true;
        rpc('absen_pulang').then(function () { pesan('Absen pulang tercatat. Terima kasih.'); return segarkan(); }).catch(function (e) { pesan(e.message, true); bp.disabled = false; });
      });
      k.appendChild(bp);
      k.appendChild(aturanOnline());
      blokRiwayat(k);
      return;
    }
    if (!r) { formRencana(k, 'Mulai kerja hari ini', 'Tentukan dulu jam mulai dan selesai kerja. Absen baru bisa ditekan sejak jam mulai.'); return; }
    var buka = new Date(r.buka_at), tutup = new Date(r.tutup_at);
    if (now > tutup) {
      var st3 = el('div', 'hp-status'); st3.appendChild(el('span', 'hp-titik bad')); st3.appendChild(el('span', '', 'Waktu absen sudah lewat'));
      k.appendChild(st3);
      formRencana(k, 'Buat jam kerja baru', 'Jam ' + r.mulai.replace(':', '.') + ' sudah terlewat. Pilih jam mulai di depan waktu sekarang.');
      return;
    }
    var dalam = now >= buka;
    var jamBuka = hhmm(buka), jamTutup = hhmm(tutup);
    var kotak = el('div', 'hp-konfirmasi'); kotak.setAttribute('role', 'status');
    var judul = el('strong', ''), isi = el('span', '');
    kotak.appendChild(judul); kotak.appendChild(isi); k.appendChild(kotak);
    var cnt2 = el('p', 'hp-sisa', ''); k.appendChild(cnt2);
    var b = el('button', 'hp-btn hijau besar', 'Absen masuk'); b.type = 'button';
    ST.tickFn = function () {
      var n = sekarang();
      if (n > tutup) { renderAbsen(); return; }
      var tunggu = n < buka;
      kotak.className = 'hp-konfirmasi' + (tunggu ? '' : ' buka');
      var tulisan = judul.textContent;
      var judulBaru = tunggu ? '✓ Jam kerja tersimpan (' + r.mulai.replace(':', '.') + ' – ' + r.selesai.replace(':', '.') + ')' : 'Sekarang tekan Absen masuk';
      var isiBaru = tunggu ? 'Tombol Absen masuk baru bisa ditekan pukul ' + jamBuka + ', paling lambat ' + jamTutup + ' WIB.' : 'Paling lambat pukul ' + jamTutup + ' WIB.';
      if (tulisan !== judulBaru) judul.textContent = judulBaru;   // jangan ditulis ulang tiap detik (pembaca layar)
      if (isi.textContent !== isiBaru) isi.textContent = isiBaru;
      var sisa = Math.max(0, Math.round(((tunggu ? buka : tutup) - n) / 1000)), j = Math.floor(sisa / 3600), m = Math.floor(sisa % 3600 / 60);
      cnt2.textContent = (tunggu ? 'Aktif dalam ' : 'Sisa waktu ') + (j ? j + ' jam ' : '') + (m ? m + ' menit ' : '') + (j ? '' : (sisa % 60) + ' detik');
      b.textContent = tunggu ? 'Absen masuk · aktif pukul ' + jamBuka : 'Absen masuk';
      b.disabled = tunggu || hanyaLihat();
    };
    ST.tickFn();
    if (!kotak.isConnected) return;   // batas waktu lewat saat digambar: kartu sudah diganti
    b.addEventListener('click', function () {
      b.disabled = true;
      rpc('absen_masuk').then(function () { pesan('Absen masuk tercatat. Selamat bekerja.'); return segarkan(); }).catch(function (e) { pesan(e.message, true); b.disabled = false; segarkan(); });
    });
    k.appendChild(b); k.appendChild(aturanOnline());
    if (!dalam && !ST.lihat) {
      var u = el('button', 'hp-link', 'Ubah jam kerja'); u.type = 'button';
      u.addEventListener('click', function () { ST.tickFn = null; k.textContent = ''; formRencana(k, 'Ubah jam kerja', 'Jam mulai harus di depan waktu sekarang.'); });
      k.appendChild(u);
    }
  }

  /* ---------- Tugas ---------- */
  var LABEL = { 'On Progress': ['progress', 'Dikerjakan'], Done: ['done', 'Selesai'], Pending: ['pending', 'Ditunda'], Blocked: ['blocked', 'Terhambat'], Skip: ['skip', 'Dilewati'] };
  var GRUP = { harian: 'Tugas harian', mingguan: 'Tugas mingguan', bulanan: 'Tugas bulanan', insidental: 'Kalau ada kejadian', akhir_periode: 'Akhir periode', awal_periode: 'Awal periode', pertengahan_periode: 'Pertengahan periode' };
  var URUT_GRUP = ['harian', 'mingguan', 'bulanan', 'akhir_periode', 'pertengahan_periode', 'awal_periode', 'insidental'];

  function aksi(t, status, alasan, tombol) {
    if (tombol) tombol.disabled = true;
    rpc('tugas_set_status', { p_tugas: t.id, p_status: status, p_alasan: alasan || null })
      .then(function () { ST.alasan = null; return segarkanTugas(); })
      .catch(function (e) { pesan(e.message, true); if (tombol) tombol.disabled = false; });
  }
  function kartuTugas(t) {
    var sel = t.status === 'Done' || t.status === 'Skip';
    var c = el('div', 'hp-tugas' + (sel ? ' selesai' : ''));
    var ro = hanyaLihat();

    var cek = el('button', 'hp-cek'); cek.type = 'button'; cek.disabled = ro;
    cek.setAttribute('aria-pressed', String(sel));
    cek.setAttribute('aria-label', (sel ? 'Buka lagi: ' : 'Tandai selesai: ') + t.nama);
    cek.appendChild(el('span', '', sel ? '✓' : ''));
    cek.addEventListener('click', function () { aksi(t, sel ? 'reset' : 'Done', null, cek); });
    c.appendChild(cek);

    var isi = el('div', 'hp-tugas-isi');
    var atas = el('div', 'hp-tugas-atas');
    atas.appendChild(el('div', 'hp-tugas-nama', t.nama));
    var L = LABEL[t.status]; if (L && !sel) atas.appendChild(el('span', 'hp-lencana ' + L[0], L[1]));
    isi.appendChild(atas);
    if (t.keterangan && !sel) isi.appendChild(el('p', 'hp-tugas-ket', t.keterangan));

    if (sel) {
      isi.appendChild(el('p', 'hp-tugas-ket', t.status === 'Skip' ? 'Dilewati' : 'Selesai'));
      c.appendChild(isi); return c;
    }
    var bawah = el('div', 'hp-tugas-bawah');
    var lain = el('button', 'hp-link', ST.buka[t.id] ? 'Tutup' : 'Lainnya');
    lain.type = 'button'; lain.setAttribute('aria-expanded', String(!!ST.buka[t.id])); lain.disabled = ro;
    lain.addEventListener('click', function () { if (ST.buka[t.id]) { delete ST.buka[t.id]; ST.alasan = null; } else ST.buka[t.id] = true; renderTugas(); });
    bawah.appendChild(lain);
    isi.appendChild(bawah);

    if (ST.buka[t.id]) {
      var tunda = el('div', 'hp-tugas-bawah');
      [['Pending', 'Tunda'], ['Blocked', 'Terhambat']].forEach(function (x) {
        var b = el('button', 'hp-btn abu kecil', x[1]); b.type = 'button';
        b.addEventListener('click', function () { ST.alasan = { id: t.id, status: x[0] }; renderTugas(); });
        tunda.appendChild(b);
      });
      isi.appendChild(tunda);
    }
    if (ST.alasan && ST.alasan.id === t.id) {
      var w = el('div', 'hp-alasan'), inp = el('input'); inp.type = 'text'; inp.placeholder = 'Tulis alasannya'; inp.setAttribute('aria-label', 'Alasan');
      var ok = el('button', 'hp-btn kecil', 'Simpan'); ok.type = 'button';
      ok.addEventListener('click', function () { if (!inp.value.trim()) { pesan('Tulis alasannya dulu', true); return; } aksi(t, ST.alasan.status, inp.value, ok); });
      w.appendChild(inp); w.appendChild(ok); isi.appendChild(w);
      setTimeout(function () { try { inp.focus(); } catch (e) { /* abaikan */ } }, 0);
    }
    c.appendChild(isi);
    return c;
  }
  function renderTugas() {
    var h = $('hpTugas'); h.textContent = '';
    if (!ST.tugas.length) { h.appendChild(el('div', 'hp-kosong', 'Belum ada tugas untuk hari ini.')); return; }
    var beres = ST.tugas.filter(function (t) { return t.status === 'Done' || t.status === 'Skip'; }).length;
    var ring = el('div', 'hp-maju');
    ring.appendChild(el('span', '', beres + ' dari ' + ST.tugas.length + ' tugas selesai'));
    var bar = el('progress'); bar.max = ST.tugas.length; bar.value = beres; bar.setAttribute('aria-label', 'Kemajuan tugas');
    ring.appendChild(bar); h.appendChild(ring);
    var per = {};
    ST.tugas.forEach(function (t) { (per[t.siklus] = per[t.siklus] || []).push(t); });
    URUT_GRUP.forEach(function (g) {
      if (!per[g]) return;
      h.appendChild(el('div', 'hp-grup', GRUP[g] || g));
      var kotak = el('div', 'hp-daftar');
      per[g].forEach(function (t) { kotak.appendChild(kartuTugas(t)); });
      h.appendChild(kotak);
    });
  }

  function segarkanTugas() { return rpc('tugas_saya').then(function (d) { ST.tugas = (d && d.tugas) || []; renderTugas(); }); }
  function segarkan() {
    return rpc('absen_status_saya').then(function (s) {
      ST.status = s; if (s && s.sekarang) ST.offset = new Date(s.sekarang) - Date.now();
      renderAbsen(); return segarkanTugas();
    }).catch(function (e) { pesan(e.message, true, true); });
  }

  function pasangTab() {
    var tabs = [$('hpTabTugas'), $('hpTabPelamar'), $('hpTabTahniah')];
    function pilih(id) {
      tabs.forEach(function (b) { b.setAttribute('aria-selected', String(b.id === id)); });
      $('hpPaneTugas').hidden = id !== 'hpTabTugas';
      $('hpPanePelamar').hidden = id !== 'hpTabPelamar';
      $('hpPaneTahniah').hidden = id !== 'hpTabTahniah';
    }
    tabs.forEach(function (b) { b.addEventListener('click', function () { pilih(b.id); }); });
    pilih('hpTabTugas');
  }
  function awalNama(n) { var m = String(n || '').replace(/^(Ustadz|Ustadzah)\s+/i, '').trim(); return (m.charAt(0) || 'H').toUpperCase(); }

  function mulai(sb) {
    ST.sb = sb;
    $('hpKeluar').addEventListener('click', function (e) { e.preventDefault(); sb.auth.signOut().then(function () { location.href = 'login.html'; }); });
    sb.auth.getSession().then(function (r) {
      if (!r.data || !r.data.session) return;
      return sb.rpc('absen_status_saya').then(function (x) {
        var s = x && x.data;
        if (x && x.error) throw new Error(x.error.message);
        var lihat = null;
        if (!(s && s.staf)) {
          try { lihat = sessionStorage.getItem('mto_hrd') || null; } catch (e) { /* abaikan */ }
          if (!(s && s.owner && lihat)) { ST.bukanStaf = true; return; }   // bukan staf absen: hanya daftar pelamar
          ST.lihat = lihat;
          return rpc('absen_status_saya').then(function (v) { s = v; });
        }
      }).then(function () {
        if (ST.bukanStaf) return;
        window.MTO_LIHAT_SEBAGAI = function () { return ST.lihat; };
        window.MTO_ADMIN = { sb: sb, peran: 'hrd' };   // dipakai js/kesepakatan.js (kartu kontrak kerja sama)
        pasangTab();
        $('hpHariIni').hidden = false;
        return segarkan().then(function () {
          var s = ST.status;
          if (s && s.staf) {
            $('hpNama').textContent = s.staf.nama; $('hpAvatar').textContent = awalNama(s.staf.nama);
            var med = s.staf.peran === 'medsos';
            if (med) { $('hpTabPelamar').hidden = true; $('hpPanePelamar').hidden = true; $('hpTabTahniah').hidden = false; window.MTO_TAHNIAH && window.MTO_TAHNIAH.pasang(sb, $('hpPaneTahniah'), $('hpTabTahniah')); }   // daftar pelamar khusus HRD
            $('hpPeran').textContent = (med ? 'Admin Medsos' : 'HRD') + ' · MTO'; document.title = s.staf.nama + (med ? ' — Panel Admin Medsos' : ' — Panel HRD');
          }
          if (ST.lihat) { var m = el('div', 'hp-lihat', 'Mode lihat: Anda melihat panel ' + (s && s.staf ? s.staf.nama : 'HRD') + '. Tombol hanya bisa ditekan oleh orangnya sendiri.'); $('hpHariIni').insertBefore(m, $('hpTab')); }
          if (s && s.staf && window.MTO_TARGET_SAYA) window.MTO_TARGET_SAYA.pasang(sb, $('hpTarget'), ST.lihat);
          if (s && s.staf && window.MTO_GAJI_MUAT) window.MTO_GAJI_MUAT();
          clearInterval(ST.tick);
          ST.tick = setInterval(function () { if (ST.tickFn) ST.tickFn(); }, 1000);
          if (ST.tickFn) ST.tickFn();
          setInterval(function () {
            var a = document.activeElement;   // jangan gambar ulang saat jam atau alasan sedang diisi
            if (!document.hidden && !(a && a.tagName === 'INPUT' && $('hpHariIni').contains(a))) segarkan();
          }, 60000);
        });
      });
    }).catch(function (e) { pesan(e.message, true); });
  }
  if (window.MTO_SB) mulai(window.MTO_SB); else document.addEventListener('mto-sb', function () { mulai(window.MTO_SB); });
})();
