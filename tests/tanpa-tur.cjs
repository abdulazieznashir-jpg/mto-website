// Playwright dengan tur pengenalan dan ajakan notifikasi dianggap sudah pernah ditutup.
// Tanpa ini dialognya menutupi tombol yang sedang diuji dan tes berhenti karena "Timeout".
const { chromium } = require('playwright');
const siap = () => {
  try {
    ['admin-owner', 'admin-aftersales', 'admin-dealmaker', 'admin-staf', 'guru'].forEach((k) => ['1', 'praktik'].forEach((v) => localStorage.setItem('mto_tur:' + k + ':' + v, '1')));
    localStorage.setItem('mto_notif_tunda', String(Date.now() + 7 * 864e5));
  } catch (e) { /* halaman tanpa penyimpanan */ }
};
module.exports = {
  chromium: {
    async launch(o) {
      const b = await chromium.launch(o);
      const konteks = b.newContext.bind(b);
      b.newContext = async (x) => { const c = await konteks(x); await c.addInitScript(siap); return c; };
      b.newPage = async (x) => (await b.newContext(x)).newPage();
      return b;
    }
  }
};
