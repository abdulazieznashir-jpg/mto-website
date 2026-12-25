/* Panel HRD: absen dengan jam fleksibel dan daftar tugas (tanpa Pagi/Siang/Sore/Malam).
 * Aturan: tentukan jam mulai dan selesai dulu; tombol Absen aktif hanya sejak jam mulai sampai batas toleransi.
 * Tugas boleh diberi jam sendiri; tombol Mulai aktif hanya di dalam jam itu. Semua dicek ulang di database.
 * Semua teks dari server dimasukkan lewat textContent.
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ST = { sb: null, status: null, tugas: [], lihat: null, offset: 0, buka: {}, alasan: null, pesanT: null, tick: null };

  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks != null) e.textContent = teks; return e; }
  function sekarang() { return new Date(Date.now() + ST.offset); }
  function wib(d) { return new Date(d.getTime() + 7 * 3600000); }
  function hhmm(d) { var w = wib(d); return ('0' + w.getUTCHours()).slice(-2) + '.' + ('0' + w.getUTCMinutes()).slice(-2); }
  function nilaiJam(d) { var w = wib(d); return ('0' + w.getUTCHours()).slice(-2) + ':' + ('0' + w.getUTCMinutes()).slice(-2); }
  function hitung(ms) {
    var t = Math.max(0, Math.round(ms / 1000)), j = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    function p(n) { return ('0' + n).slice(-2); }
    return (j ? j + ':' : '') + p(m) + ':' + p(s);
  }
  function pesan(t, buruk) {
    var p = $('hpPesan'); clearTimeout(ST.pesanT);
    p.textContent = t || ''; p.hidden = !t; p.className = 'hp-pesan' + (buruk ? ' bad' : '');
    if (t && !buruk) ST.pesanT = setTimeout(function () { p.hidden = true; }, 4500);
  }
  function rpc(nama, args) {
    var BACA = ['absen_status_saya', 'tugas_saya'];
    if (ST.lihat) {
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
    b.disabled = !!ST.lihat;
    b.addEventListener('click', function () {
      b.disabled = true;
      rpc('absen_rencana_set', { p_mulai: i1.value, p_selesai: i2.value }).then(function () { pesan('Jam kerja disimpan. Absen dibuka pukul ' + i1.value.replace(':', '.') + '.'); return segarkan(); })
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
    if (a && a.masuk_at && a.pulang_at) {
      var st = el('div', 'hp-status'); st.appendChild(el('span', 'hp-titik')); st.appendChild(el('span', '', 'Kerja hari ini selesai'));
      k.appendChild(st);
      k.appendChild(el('p', 'hp-ket', 'Masuk ' + hhmm(new Date(a.masuk_at)) + ' · Pulang ' + hhmm(new Date(a.pulang_at)) + ' WIB'));
      blokRiwayat(k);
      return;
    }
    if (a && a.masuk_at) {
      var st2 = el('div', 'hp-status'); st2.appendChild(el('span', 'hp-titik on')); st2.appendChild(el('span', '', 'Sedang bekerja'));
      k.appendChild(st2);
      var ket = 'Absen masuk ' + hhmm(new Date(a.masuk_at)) + ' WIB' + (a.jadwal_pulang ? ' · rencana selesai ' + a.jadwal_pulang.replace(':', '.') : '');
      k.appendChild(el('p', 'hp-ket', ket));
      var cnt = el('div', 'hp-hitung', ''); k.appendChild(cnt);
      ST.tickFn = function () { cnt.textContent = hitung(sekarang() - new Date(a.masuk_at)); };
      var bp = el('button', 'hp-btn merah besar', 'Absen pulang'); bp.type = 'button'; bp.disabled = !!ST.lihat;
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
    var st4 = el('div', 'hp-status'); st4.appendChild(el('span', 'hp-titik ' + (dalam ? 'on' : 'warn'))); st4.appendChild(el('span', '', dalam ? 'Absen dibuka' : 'Belum waktunya absen'));
    k.appendChild(st4);
    k.appendChild(el('p', 'hp-ket', 'Rencana kerja ' + r.mulai.replace(':', '.') + ' – ' + r.selesai.replace(':', '.') + ' WIB'));
    var cnt2 = el('div', 'hp-hitung', ''); k.appendChild(cnt2);
    var info = el('p', 'hp-kecil', ''); 
    var b = el('button', 'hp-btn hijau besar', 'Absen masuk'); b.type = 'button';
    ST.tickFn = function () {
      var n = sekarang();
      if (n > tutup) { renderAbsen(); return; }
      if (n < buka) { cnt2.textContent = hitung(buka - n); info.textContent = 'Menuju jam mulai. Tombol aktif pukul ' + r.mulai.replace(':', '.') + '.'; b.disabled = true; }
      else { cnt2.textContent = hitung(tutup - n); info.textContent = 'Sisa waktu untuk menekan absen. Setelah itu harus membuat jam baru.'; b.disabled = !!ST.lihat; }
    };
    b.addEventListener('click', function () {
      b.disabled = true;
      rpc('absen_masuk').then(function () { pesan('Absen masuk tercatat. Selamat bekerja.'); return segarkan(); }).catch(function (e) { pesan(e.message, true); b.disabled = false; segarkan(); });
    });
    k.appendChild(info); k.appendChild(b); k.appendChild(aturanOnline());
    if (!dalam && !ST.lihat) {
      var u = el('button', 'hp-link', 'Ubah jam kerja'); u.type = 'button';
      u.addEventListener('click', function () { k.textContent = ''; formRencana(k, 'Ubah jam kerja', 'Jam mulai harus di depan waktu sekarang.'); });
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
    var ro = !!ST.lihat, now = sekarang();
    var rm = t.rencana_mulai ? new Date(t.rencana_mulai) : null, rs = t.rencana_selesai ? new Date(t.rencana_selesai) : null;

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
      isi.appendChild(el('p', 'hp-tugas-ket', (t.status === 'Skip' ? 'Dilewati' : 'Selesai') + (t.selesai_at ? ' ' + hhmm(new Date(t.selesai_at)) + ' WIB' : '')));
      c.appendChild(isi); return c;
    }
    var bawah = el('div', 'hp-tugas-bawah');
    if (rm && rs) {
      bawah.appendChild(el('span', 'hp-jam', hhmm(rm) + ' – ' + hhmm(rs)));
      if (t.status !== 'On Progress') {
        var dalam = now >= rm && now <= rs;
        var mulai = el('button', 'hp-btn hijau kecil', now < rm ? 'Mulai pukul ' + hhmm(rm) : (now > rs ? 'Jam sudah lewat' : 'Mulai'));
        mulai.type = 'button'; mulai.disabled = ro || !dalam;
        mulai.addEventListener('click', function () { aksi(t, 'On Progress', null, mulai); });
        bawah.appendChild(mulai);
      }
    }
    var lain = el('button', 'hp-link', ST.buka[t.id] ? 'Tutup' : (rm && rs ? 'Lainnya' : 'Atur jam & lainnya'));
    lain.type = 'button'; lain.setAttribute('aria-expanded', String(!!ST.buka[t.id])); lain.disabled = ro;
    lain.addEventListener('click', function () { if (ST.buka[t.id]) { delete ST.buka[t.id]; ST.alasan = null; } else ST.buka[t.id] = true; renderTugas(); });
    bawah.appendChild(lain);
    isi.appendChild(bawah);

    if (ST.buka[t.id]) {
      var f = el('div', 'hp-jam-form'), u = usulan();
      var i1 = el('input'); i1.type = 'time'; i1.value = rm ? nilaiJam(rm) : u.mulai; i1.setAttribute('aria-label', 'Jam mulai tugas');
      var i2 = el('input'); i2.type = 'time'; i2.value = rs ? nilaiJam(rs) : u.selesai; i2.setAttribute('aria-label', 'Jam selesai tugas');
      var sm = el('button', 'hp-btn abu kecil', 'Simpan jam'); sm.type = 'button';
      sm.addEventListener('click', function () {
        sm.disabled = true;
        rpc('tugas_rencana_set', { p_tugas: t.id, p_mulai: i1.value, p_selesai: i2.value })
          .then(function () { delete ST.buka[t.id]; return segarkanTugas(); }).catch(function (e) { pesan(e.message, true); sm.disabled = false; });
      });
      f.appendChild(i1); f.appendChild(el('span', 'hp-kecil', 's/d')); f.appendChild(i2); f.appendChild(sm);
      isi.appendChild(f);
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
    }).catch(function (e) { pesan(e.message, true); });
  }

  function pasangTab() {
    var tabs = [$('hpTabTugas'), $('hpTabPelamar')];
    function pilih(id) {
      tabs.forEach(function (b) { b.setAttribute('aria-selected', String(b.id === id)); });
      $('hpPaneTugas').hidden = id !== 'hpTabTugas';
      $('hpPanePelamar').hidden = id !== 'hpTabPelamar';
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
            if (med) { $('hpTab').hidden = true; $('hpTabPelamar').hidden = true; $('hpPanePelamar').hidden = true; }   // daftar pelamar khusus HRD
            $('hpPeran').textContent = (med ? 'Admin Medsos' : 'HRD') + ' · Mahkota Tahfizh Online'; document.title = s.staf.nama + (med ? ' — Panel Admin Medsos' : ' — Panel HRD');
          }
          if (ST.lihat) { var m = el('div', 'hp-lihat', 'Mode lihat: Anda melihat panel ' + (s && s.staf ? s.staf.nama : 'HRD') + '. Tombol hanya bisa ditekan oleh orangnya sendiri.'); $('hpHariIni').insertBefore(m, $('hpAbsen')); }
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
