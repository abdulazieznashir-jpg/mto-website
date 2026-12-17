/* Menu "Pindah akun" untuk orang yang punya lebih dari satu panel (mis. Pengajar + HRD, HRD + Finance).
 * Daftar panel dari RPC akses_saya; menu hanya muncul bila ada 2 panel atau lebih. */
(function () {
  function pasang(sb, host) {
    if (!sb || document.getElementById('pdMenu')) return;
    sb.rpc('akses_saya').then(function (r) {
      var daftar = (r && r.data) || [];
      if (!Array.isArray(daftar) || daftar.length < 2) return;
      var sini = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
      var w = document.createElement('div'); w.id = 'pdMenu'; w.className = 'pd-menu';
      var b = document.createElement('button'); b.type = 'button'; b.className = 'pd-btn'; b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false');
      b.textContent = 'Pindah akun';
      var u = document.createElement('div'); u.className = 'pd-list'; u.setAttribute('role', 'menu'); u.hidden = true;
      daftar.forEach(function (d) {
        var a = document.createElement('a'); a.href = d.url; a.setAttribute('role', 'menuitem'); a.textContent = d.label;
        if (d.url.replace(/\.html$/, '') === sini) a.setAttribute('aria-current', 'page');
        u.appendChild(a);
      });
      b.addEventListener('click', function () { u.hidden = !u.hidden; b.setAttribute('aria-expanded', String(!u.hidden)); });
      document.addEventListener('click', function (e) { if (!w.contains(e.target)) { u.hidden = true; b.setAttribute('aria-expanded', 'false'); } });
      w.appendChild(b); w.appendChild(u);
      if (host) { w.classList.add('pd-inline'); host.insertBefore(w, host.firstChild); } else document.body.appendChild(w);
    }, function () {});
  }
  window.MTO_PINDAH_AKUN = pasang;
})();
