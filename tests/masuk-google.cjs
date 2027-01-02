// Uji tombol "Lanjutkan dengan Google" di halaman login peserta dan tim (Supabase dan Google ditiru, tidak menyentuh data asli).
// Pemakaian: NODE_PATH=$(npm root -g) node tests/masuk-google.cjs [folder-gambar]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const AKAR = path.resolve(__dirname, '..'), GBR = process.argv[2], ASAL = 'https://mahkotatahfizh.com';
if (GBR) fs.mkdirSync(GBR, { recursive: true });
let gagal = 0;
const cek = (nama, ok, info) => { if (!ok) gagal++; console.log((ok ? 'LULUS ' : 'GAGAL ') + nama + (ok ? '' : '  ' + JSON.stringify(info))); };

/* cfg: { google, user, peserta, rpc, galatPeserta } */
const stub = (cfg) => `window.supabase={createClient:function(){
  var C=${JSON.stringify(cfg)};window.LOG=window.LOG||[];
  var L=function(){var a=[].slice.call(arguments);var s=JSON.parse(sessionStorage.getItem('LOG')||'[]');s.push(a);sessionStorage.setItem('LOG',JSON.stringify(s));};
  var P=function(v){return Promise.resolve(v);};
  var dengar=null;
  return {auth:{
    getSession:function(){return P({data:{session:C.user?{user:C.user}:null}});},
    signInWithIdToken:function(o){L('idtoken',o);if(C.idMasuk){C.user=C.idMasuk;dengar&&dengar('SIGNED_IN',{user:C.user});}return P({data:{},error:null});},
    onAuthStateChange:function(f){dengar=f;var s=C.user?{user:C.user}:null;setTimeout(function(){if(s&&/access_token/.test(location.hash))f('SIGNED_IN',s);f('INITIAL_SESSION',s);},20);return{};},
    signInWithOAuth:function(o){L('oauth',o);return P({data:{},error:C.oauthGalat?{message:'x'}:null});},
    updateUser:function(o){L('update',o);C.user.user_metadata=Object.assign({},C.user.user_metadata,o.data);return P({data:{user:C.user},error:null});},
    signUp:function(o){L('signup',o);return P({data:{user:{identities:[1]}},error:null});},
    signInWithPassword:function(o){L('masuk',o);return P({data:{},error:null});},
    signOut:function(){L('keluar');C.user=null;return P({});}},
   rpc:function(n,a){L('rpc',n,a||null);var r=(C.rpc||{})[n];return P({data:r===undefined?null:r,error:null});},
   from:function(t){return{select:function(){return{eq:function(){return{maybeSingle:function(){return P({data:C.peserta||null,error:C.galatPeserta?{message:'x'}:null});}};}};},upsert:function(b,o){L('upsert',t,b);return P({error:null});}};}};
}};`;

(async () => {
  const br = await chromium.launch();
  const buka = async (alamat, cfg, opsi, gsi) => {
    const ctx = await br.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, opsi));
    const p = await ctx.newPage(); p.galat = []; p.setDefaultTimeout(6000);
    p.on('pageerror', (e) => p.galat.push(e.message));
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (/supabase\.js$/.test(u.pathname)) return r.fulfill({ contentType: 'text/javascript', body: stub(cfg) });
      if (u.pathname === '/auth/v1/settings') return cfg.settingsMati ? r.abort() : r.fulfill({ json: { external: { google: !!cfg.google } }, headers: { 'access-control-allow-origin': '*' } });
      if (gsi && u.pathname === '/gsi/client') return r.fulfill({ contentType: 'text/javascript', body: gsi });
      if (u.origin !== ASAL) return r.abort();
      let f = path.join(AKAR, u.pathname);
      if (!path.extname(f)) f += '.html';
      if (!(cfg.profilAsli && /\/profil\.html$/.test(f)) && /\/(profil|admin|hrd)\.html$/.test(f)) return r.fulfill({ contentType: 'text/html', body: '<h1>tujuan</h1>' });
      return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' });
    });
    if (cfg.titip) await p.addInitScript((d) => { if (!sessionStorage.getItem('sudah')) { sessionStorage.setItem('sudah', '1'); sessionStorage.setItem('mto_google_titip', JSON.stringify({ t: Date.now(), d })); } }, cfg.titip);
    await p.goto(ASAL + alamat); await p.waitForTimeout(350);
    p.log = () => p.evaluate(() => JSON.parse(sessionStorage.getItem('LOG') || '[]'));
    return p;
  };
  const foto = async (p, n) => { if (GBR) await p.screenshot({ path: path.join(GBR, n + '.png'), fullPage: true }); };
  const teks = (p, s) => p.textContent(s);
  const G = (x) => Object.assign({ email: 'baru@gmail.com', app_metadata: { provider: 'google', providers: ['google'] }, user_metadata: { full_name: 'Siti Aminah' } }, x);
  const uji = [];

  uji.push(async () => {
    const p = await buka('/login', { google: false });
    cek('Google belum aktif: tombol tidak tampil', await p.locator('#kotakGoogle').count() === 0);
    cek('Google belum aktif: formulir tetap tampil', await p.locator('#btnKirim').isVisible());
    cek('Google belum aktif: tulisan tetap', /email dan password/.test(await teks(p, '#lgSub')));
    const q = await buka('/login', { settingsMati: true });
    cek('Pengaturan gagal dibaca: halaman tetap jalan', await q.locator('#btnKirim').isVisible() && !q.galat.length, q.galat);
  });
  uji.push(async () => {
    const p = await buka('/login?ref=AB12', { google: true });
    await foto(p, 'login');
    cek('Daftar ringkas: dua tombol, formulir tertutup', await p.locator('#btnGoogle').isVisible() && await p.locator('#btnDaftarEmail').isVisible() && !await p.locator('#formAuth').isVisible());
    await p.click('#tabMasuk');
    cek('Tab masuk: email dan password langsung tampil', await p.locator('#password').isVisible() && !await p.locator('#btnDaftarEmail').isVisible());
    await p.click('#tabDaftar');
    cek('Kembali ke Daftar: ringkas lagi', !await p.locator('#formAuth').isVisible());
    await p.click('#btnGoogle'); await p.waitForTimeout(80);
    const o = (await p.log()).find((x) => x[0] === 'oauth');
    cek('Tombol membuka Google', o && o[1].provider === 'google' && o[1].options.redirectTo === ASAL + '/login', o);
    cek('Kode rujukan dititipkan', /AB12/.test(await p.evaluate(() => sessionStorage.getItem('mto_google_titip'))));
    const q = await buka('/login', { google: true, oauthGalat: true });
    await q.click('#btnGoogle'); await q.waitForTimeout(80);
    cek('Google gagal dibuka: ada pesan, tombol aktif lagi', /belum bisa dibuka/.test(await teks(q, '#notice')) && await q.locator('#btnGoogle').isEnabled());
  });
  uji.push(async () => {
    const p = await buka('/login#access_token=x', { google: true, user: G(), titip: { ref: 'AB12' } });
    cek('Akun baru: diminta melengkapi data', (await teks(p, '#viewAuth h1')) === 'Lengkapi data' && !await p.locator('#password').isVisible() && !await p.locator('#kotakGoogle').isVisible());
    cek('Nama dari Google terisi', await p.inputValue('[name=nama]') === 'Siti Aminah');
    await foto(p, 'lengkapi');
    await p.click('#btnKirim');
    cek('Tanggal lahir wajib', /tanggal lahir/i.test(await teks(p, '#notice')));
    cek('Belum ada data dibuat', !(await p.log()).some((x) => x[0] === 'upsert'));
    await p.fill('#tglInput', '2000-05-01'); await p.click('text=Perempuan'); await p.click('#btnKirim'); await p.waitForURL('**/profil*');
    const l = await p.log(), up = l.find((x) => x[0] === 'upsert'), ud = l.find((x) => x[0] === 'update');
    cek('Data peserta dibuat lengkap', up && up[2].email === 'baru@gmail.com' && up[2].nama === 'Siti Aminah' && up[2].tanggal_lahir === '2000-05-01' && up[2].jenis_kelamin === 'P' && up[2].status === 'terdaftar', up);
    cek('Kode rujukan ikut tersimpan', ud && ud[1].data.ref === 'AB12', ud);
  });
  uji.push(async () => {
    const p = await buka('/login#access_token=x', { google: true, user: G() });
    await p.click('text=Anak saya');
    cek('Nama Google pindah ke kolom wali', await p.inputValue('[name=nama]') === '' && await p.inputValue('[name=wali_nama]') === 'Siti Aminah');
    await p.fill('[name=nama]', 'Ali'); await p.fill('#tglInput', '2018-05-01'); await p.click('text=Laki-laki');
    await p.click('#fldHub >> text=Ibu'); await p.click('#btnKirim'); await p.waitForURL('**/profil*');
    const up = (await p.log()).find((x) => x[0] === 'upsert');
    cek('Orang tua mendaftarkan anak lewat Google', up && up[2].nama === 'Ali' && up[2].wali_nama === 'Siti Aminah' && up[2].wali_hubungan === 'ibu', up);
  });
  uji.push(async () => {
    const p = await buka('/login#access_token=x', { google: true, user: G(), peserta: { email: 'baru@gmail.com' } }); await p.waitForTimeout(150);
    cek('Peserta lama: langsung ke profil, data tidak ditimpa', /profil/.test(p.url()) && !(await p.log()).some((x) => x[0] === 'upsert'), p.url());
    const q = await buka('/login#access_token=x', { google: true, user: G(), galatPeserta: true }); await q.waitForTimeout(150);
    cek('Data gagal dibaca: tidak membuat data kosong', /profil/.test(q.url()) && !(await q.log()).some((x) => x[0] === 'upsert'));
    const g = await buka('/login#access_token=x', { google: true, user: G(), rpc: { profil_pengajar_saya: { is_pengajar: true } } }); await g.waitForTimeout(150);
    cek('Guru: tidak dijadikan peserta', /profil/.test(g.url()) && !(await g.log()).some((x) => x[0] === 'upsert'));
  });
  uji.push(async () => {
    const p = await buka('/login#error=access_denied&error_description=x', { google: true });
    cek('Batal di Google: ada pesan', /dibatalkan/.test(await teks(p, '#notice')));
    const r = await buka('/login#error=access_denied', { google: true, titip: { ref: 'AB12' } });
    await r.click('#btnGoogle'); await r.waitForTimeout(80);
    cek('Batal lalu coba lagi: rujukan tidak hilang', /ref=AB12/.test(r.url()) && /AB12/.test(await r.evaluate(() => sessionStorage.getItem('mto_google_titip'))), r.url());
    const q = await buka('/login', { google: true }, { userAgent: 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/120 Mobile Instagram 300.0' });
    cek('Browser Instagram: petunjuk, bukan tombol', await q.locator('#btnGoogle').count() === 0 && /Chrome atau Safari/.test(await teks(q, '#kotakGoogle')));
    cek('Browser Instagram: formulir langsung tampil', await q.locator('#formAuth').isVisible() && await q.locator('#btnDaftarEmail').count() === 0);
    await foto(q, 'instagram');
  });
  uji.push(async () => {
    const p = await buka('/login', { google: true });
    await p.click('#btnDaftarEmail'); await foto(p, 'daftar-email');
    await p.fill('[name=nama]', 'Budi'); await p.fill('#tglInput', '2000-05-01'); await p.click('text=Laki-laki'); await p.fill('#formAuth [name=email]', 'budi@gmail.com'); await p.fill('#password', 'rahasia123'); await p.click('#btnKirim'); await p.waitForTimeout(80);
    const s = (await p.log()).find((x) => x[0] === 'signup');
    cek('Daftar dengan email tetap jalan', s && s[1].email === 'budi@gmail.com' && s[1].options.data.tgl === '2000-05-01' && await p.locator('#viewCek').isVisible(), s);
    const q = await buka('/login', { google: true }); await q.click('#tabMasuk'); await q.fill('#formAuth [name=email]', 'a@gmail.com'); await q.fill('#password', 'rahasia123'); await q.click('#btnKirim'); await q.waitForTimeout(80);
    cek('Masuk dengan password tetap jalan', (await q.log()).some((x) => x[0] === 'masuk'));
  });
  uji.push(async () => {
    const p = await buka('/login-guru', { google: true, rpc: { guru_nama_daftar: [] } });
    await foto(p, 'guru');
    await p.click('#btnGoogle');
    cek('Guru daftar: nama wajib diisi dulu', /Tulis nama/.test(await teks(p, '#notice')) && !(await p.log()).some((x) => x[0] === 'oauth'));
    await p.fill('[name=nama]', 'Ustadzah Salma'); await p.click('#btnGoogle'); await p.waitForTimeout(80);
    cek('Guru daftar: lanjut ke Google', (await p.log()).some((x) => x[0] === 'oauth'));
    const q = await buka('/login-guru#access_token=x', { google: true, user: G(), titip: { nama: 'Ustadzah Salma' }, rpc: { guru_nama_daftar: [], guru_klaim_otomatis: { status: 'menunggu', nama: 'Salma' } } });
    const k = (await q.log()).filter((x) => x[1] === 'guru_klaim_otomatis');
    cek('Guru kembali dari Google: menunggu persetujuan', k.length === 1 && k[0][2].p_nama === 'Ustadzah Salma' && /Menunggu persetujuan/.test(await teks(q, '#infoJudul')), k);
  });
  uji.push(async () => {
    const p = await buka('/login-dealmaker#access_token=x', { google: true, user: G(), titip: { nama: 'Nafa', wa: '081234567890', kode: 'KODE1' }, rpc: { tim_cek_kode: true, tim_gabung: { tujuan: 'admin.html' } } }); await p.waitForTimeout(200);
    const g = (await p.log()).filter((x) => x[1] === 'tim_gabung');
    cek('Tim: kode undangan selamat melewati Google', g.length === 1 && g[0][2].p_kode === 'KODE1' && g[0][2].p_nama === 'Nafa' && g[0][2].p_wa === '081234567890' && /admin/.test(p.url()), g);
    const t = await buka('/login-dealmaker#access_token=x', { google: true, user: G({ user_metadata: { nama: 'Nama Anak' } }), titip: { nama: 'Nafa', wa: '081234567890', u: 'ab12' }, rpc: { tim_undang_cek: { valid: true, peran: 'dealmaker', nama: 'Nafa' }, tim_undang_pakai: { tujuan: 'admin.html' } } }); await t.waitForTimeout(200);
    const tl = await t.log(), tp = tl.find((x) => x[1] === 'tim_undang_pakai');
    cek('Akun lama: WA yang diketik terpakai, nama akun tidak ditimpa', tp && tp[2].p_wa === '081234567890' && !tl.some((x) => x[0] === 'update'), tl);
    const c = await buka('/login-dealmaker?kode=KODE1', { google: true, rpc: { tim_cek_kode: null } });
    await c.click('#btnGoogle'); await c.waitForTimeout(80);
    cek('Undangan dibawa walau belum selesai diperiksa', /KODE1/.test(await c.evaluate(() => sessionStorage.getItem('mto_google_titip'))));
    const m = await buka('/login-guru#access_token=x', { google: true, user: G(), titip: {}, rpc: { guru_nama_daftar: [] } });
    cek('Guru salah pilih akun Google: tidak mengajukan apa pun', !(await m.log()).some((x) => x[1] === 'guru_klaim_otomatis') && /belum terdaftar sebagai guru/.test(await teks(m, '#infoTeks')));
    const q = await buka('/login-hrd#access_token=x', { google: true, user: G(), rpc: {} });
    cek('Orang luar lewat halaman tim: ditolak', /belum terdaftar sebagai/.test(await teks(q, '#infoTeks')));
    const s = await buka('/login-hrd', { google: true, user: null, titip: { kode: 'KODE1' }, rpc: { tim_cek_kode: true } });
    cek('Titipan tidak dipakai bila bukan dari Google', !(await s.log()).some((x) => x[1] === 'tim_cek_kode'));
  });
  uji.push(async () => {
    const coba = async (x) => { const p = await buka('/profil', Object.assign({ google: true, profilAsli: true, rpc: {} }, x)); await p.waitForTimeout(500); return new URL(p.url()).pathname; };
    const own = await buka('/profil', { google: true, profilAsli: true, rpc: {}, user: G({ email: 'mahkota.to15@gmail.com' }) }); await own.waitForTimeout(400);
    cek('Profil: admin tidak dikembalikan ke login', !/login/.test(own.url()), own.url());
    const [baru, lama, guru, sandi, galat] = await Promise.all([
      coba({ user: G() }), coba({ user: G(), peserta: { email: 'baru@gmail.com' } }), coba({ user: G(), rpc: { profil_pengajar_saya: { is_pengajar: true } } }),
      coba({ user: G({ app_metadata: { provider: 'email', providers: ['email'] } }) }), coba({ user: G(), galatPeserta: true })]);
    cek('Profil: akun Google tanpa data dikembalikan ke Lengkapi data', baru === '/login', baru);
    cek('Profil: peserta lama, guru, akun email, dan galat tetap di profil', [lama, guru, sandi, galat].every((x) => x === '/profil'), [lama, guru, sandi, galat]);
  });
  uji.push(async () => {
    /* Tombol resmi Google: skrip Google ditiru. Menekan tombol tiruan memanggil callback dengan token. */
    const gsi = `window.google={accounts:{id:{initialize:function(c){window.GSI=c;},renderButton:function(el,o){var b=document.createElement('button');b.type='button';b.id='btnResmi';b.textContent='Resmi';b.onclick=function(){window.GSI.callback({credential:'TOKEN'});};el.appendChild(b);}}}};`;
    const resmi = async (alamat, cfg) => {
      const p = await buka(alamat, cfg, {}, gsi); await p.waitForSelector('#btnResmi'); return p;
    };
    const p = await resmi('/login?ref=AB12', { google: true, user: null });
    cek('Tombol resmi menggantikan cadangan', await p.locator('button#btnGoogle').count() === 0 && await p.locator('#btnDaftarEmail').isVisible());
    const c = await p.evaluate(() => ({ id: window.GSI.client_id, nonce: window.GSI.nonce }));
    cek('Client ID dan sidik nonce terpasang', /apps\.googleusercontent\.com$/.test(c.id) && /^[0-9a-f]{64}$/.test(c.nonce), c);
    await p.click('#btnResmi'); await p.waitForTimeout(100);
    const t = (await p.log()).find((x) => x[0] === 'idtoken');
    const sidik = t && require('crypto').createHash('sha256').update(t[1].nonce).digest('hex');
    cek('Token dikirim ke Supabase dengan nonce yang cocok', t && t[1].provider === 'google' && t[1].token === 'TOKEN' && sidik === c.nonce, t);
    const g = await resmi('/login-guru', { google: true, rpc: { guru_nama_daftar: [] } });
    await g.click('#btnResmi'); await g.waitForTimeout(100);
    cek('Guru (tombol resmi): nama wajib dulu', /Tulis nama/.test(await teks(g, '#notice')) && !(await g.log()).some((x) => x[0] === 'idtoken'));
    const d = await resmi('/login-dealmaker?kode=KODE1', { google: true, idMasuk: G(), rpc: { tim_cek_kode: true, tim_gabung: { tujuan: 'admin.html' } } });
    await d.fill('[name=nama]', 'Nafa'); await d.fill('[name=wa]', '081234567890'); await d.click('#btnResmi'); await d.waitForURL('**/admin*');
    const gb = (await d.log()).find((x) => x[1] === 'tim_gabung');
    cek('Tim (tombol resmi): nama, WA, kode terpakai', gb && gb[2].p_nama === 'Nafa' && gb[2].p_wa === '081234567890' && gb[2].p_kode === 'KODE1', gb);
  });
  await Promise.all(uji.map((f) => f().catch((e) => { gagal++; console.log('GAGAL', e.message.split('\n')[0]); })));
  await br.close();
  console.log(gagal ? gagal + ' GAGAL' : 'SEMUA LULUS'); process.exit(gagal ? 1 : 0);
})();
