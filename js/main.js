// Mahkota Tahfizh Online — Shared JavaScript

// Mobile menu toggle
const navToggle = document.getElementById('navToggle');
const mobileMenu = document.getElementById('mobileMenu');
if (navToggle && mobileMenu) {
  navToggle.addEventListener('click', () => mobileMenu.classList.toggle('open'));
  document.querySelectorAll('.mobile-menu a').forEach(a => {
    a.addEventListener('click', () => mobileMenu.classList.remove('open'));
  });
}

// FAQ accordion
document.querySelectorAll('.faq-question').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const wasOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
    if (!wasOpen) item.classList.add('open');
  });
});

// Muncul halus saat digulir: hanya bagian yang masih di bawah layar; yang sudah terlihat dibiarkan apa adanya
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) {
        entry.target.classList.remove('tunggu');
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px 80px 0px' });
  const bawah = [...document.querySelectorAll('.reveal')].filter(el => el.getBoundingClientRect().top > window.innerHeight);
  bawah.forEach(el => { el.classList.add('tunggu'); observer.observe(el); });
}

// Nav background on scroll
const nav = document.getElementById('nav');
if (nav) {
  window.addEventListener('scroll', () => {
    nav.style.background = window.scrollY > 20
      ? 'rgba(251, 251, 253, 0.95)'
      : 'rgba(251, 251, 253, 0.85)';
  });
}

// Smooth scroll with offset (untuk anchor internal)
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener('click', function (e) {
    const href = this.getAttribute('href');
    if (href === '#') return;
    const target = document.querySelector(href);
    if (target) {
      e.preventDefault();
      const offsetTop = target.offsetTop - 52;
      window.scrollTo({ top: offsetTop, behavior: 'smooth' });
    }
  });
});

// "Al-Qur'an" dan "1-on-1" tidak boleh terpenggal di ujung baris ("Al-" / "Qur'an")
(function () {
  const pola = /Al-Qur['’]an|\d-on-\d/g;
  const jalan = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.nodeValue.includes('-') && !n.parentElement.closest('script,style,textarea,select,option,title,svg,.nowrap'))
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  const daftar = [];
  while (jalan.nextNode()) if (jalan.currentNode.nodeValue.search(pola) >= 0) daftar.push(jalan.currentNode);
  daftar.forEach(n => {
    // Induk flex/grid menjadikan setiap potongan teks sebagai kotak sendiri, jadi dilewati
    if (/flex|grid/.test(getComputedStyle(n.parentElement).display)) return;
    const potongan = document.createDocumentFragment();
    let akhir = 0;
    n.nodeValue.replace(pola, (kata, mulai) => {
      potongan.append(n.nodeValue.slice(akhir, mulai));
      const s = document.createElement('span');
      s.style.whiteSpace = 'nowrap';
      s.textContent = kata;
      potongan.append(s);
      akhir = mulai + kata.length;
    });
    potongan.append(n.nodeValue.slice(akhir));
    n.replaceWith(potongan);
  });
})();
