const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
// Uji tab Koreksi di keuangan.html dengan data contoh. Pemakaian: NODE_PATH=$(npm root -g) node tests/koreksi-acc.cjs [folder-foto]
const W=path.resolve(__dirname,'..');const O=(process.argv[2]||require('os').tmpdir())+'/';
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
const R=[{nama:'Budi (contoh)',tarif:70000},{nama:'Umar (contoh)',tarif:120000}];
const H={total:190000,rincian:R,koreksi:[]};
const kor=[
 {id:1,email:'a@x.id',nama:'Ustadz Contoh',periode:'P78',gelombang:'G1',kategori:'murid_kurang',selisih:120000,murid:'Zaid bin Umar (contoh)',alasan:'Belum tercantum <i>x</i>',status:'diajukan',lunas:false,hitung:H,sendiri:true,dibuat_at:new Date().toISOString(),bukti:[]},
 {id:2,email:'b@x.id',nama:'Ustadzah Contoh',periode:'P77',gelombang:'G2',kategori:'tarif_salah',selisih:75000,alasan:'Tarif kurang',status:'diajukan',lunas:true,hitung:H,sendiri:true,dibuat_at:new Date().toISOString(),bukti:[]}];
const stub=`window.PANGGIL=[];window.KOR=${JSON.stringify(kor)};window.MKK=[{email:'a@x.id',nama:'Ustadz Contoh',jk:'L',skema:'lama',data:Object.assign({mulai:'2026-12-12',berakhir:'2027-01-10',cair:'2027-01-11',berjalan:true,bayar:null},${JSON.stringify(H)})}];
window.supabase={createClient:function(){var F={akses_saya:function(){return[{kunci:'finance',label:'Finance',url:'keuangan.html'}]},keu_saya:function(){return{owner:true}},keu_periode_daftar:function(){return[{periode:'P78',gelombang:'G1'}]},
admin_mukafaah:function(){return JSON.parse(JSON.stringify(MKK))},keu_rekening_daftar:function(){return{}},keu_koreksi_daftar:function(){return JSON.parse(JSON.stringify(KOR))},
keu_koreksi_acc:function(a){if(window.GAGAL){window.GAGAL=0;throw new Error('Total periode ini baru saja berubah.')}var k=KOR.find(function(x){return x.id===a.p_id});k.status='disetujui';k.selisih=a.p_selisih;MKK[0].data.total+=a.p_selisih;MKK[0].data.koreksi=[{id:1,kategori:k.kategori,jumlah:a.p_selisih}];return MKK[0].data.total},
keu_koreksi_selesai:function(a){var k=KOR.find(function(x){return x.id===a.p_id});if(k.status==='disetujui'){MKK[0].data.total-=k.selisih;MKK[0].data.koreksi=[]}k.status=a.p_status;k.jawaban=a.p_jawaban;return null}};
return{rpc:function(n,a){PANGGIL.push([n,a]);try{return Promise.resolve({data:F[n]?F[n](a):[],error:null})}catch(e){return Promise.resolve({data:null,error:{message:e.message}})}},auth:{getSession:function(){return Promise.resolve({data:{session:{user:{email:'o@x.id'}}}})},onAuthStateChange:function(){return{data:{subscription:{unsubscribe:function(){}}}}},signOut:function(){return Promise.resolve({})}},storage:{from:function(){return{createSignedUrls:function(){return Promise.resolve({data:[]})}}}}}}};`;
(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log(c?'OK ':'GAGAL',t)};
for(const [w,h] of [[390,844],[1280,900]]){const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2});const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));
await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='t.local'){if(/supabase/.test(u.href)&&/\.js/.test(u.pathname))return r.fulfill({contentType:'text/javascript',body:stub});return r.abort()}
 let f=path.join(W,u.pathname);if(!fs.existsSync(f))return r.fulfill({status:404,body:''});r.fulfill({contentType:MIME[path.extname(f)]||'text/plain',body:fs.readFileSync(f)})});
await p.goto('http://t.local/keuangan.html#koreksi');await p.waitForSelector('[data-kr-acc]');
ok(await p.locator('[data-kr-bayar]').count()===1&&await p.locator('[data-kr-acc]').count()===1,w+' tombol sesuai keadaan periode');
ok(!(await p.locator('#kgKrDaftar p i').count()),w+' alasan di-escape');
await p.screenshot({path:O+'acc-'+w+'-1.png',fullPage:true});
await p.click('[data-kr-acc]');await p.waitForSelector('#kgAccDlg[open]');
ok((await p.textContent('#kgAccTotal')).includes('Rp190.000 → Rp310.000'),w+' total baru');
await p.fill('#kgAccForm [name=selisih]','');ok(await p.isDisabled('#kgAccKirim'),w+' kosong terkunci');
await p.fill('#kgAccForm [name=selisih]','120.000');await p.screenshot({path:O+'acc-'+w+'-2.png'});
await p.evaluate(()=>{window.GAGAL=1});await p.click('#kgAccKirim');await p.waitForTimeout(150);ok((await p.textContent('#kgAccInfo')).includes('berubah')&&await p.isEnabled('#kgAccKirim'),w+' galat tampil, bisa diulang');
await p.click('#kgAccKirim');await p.waitForSelector('[data-kr-tarik]');
const a=await p.evaluate(()=>PANGGIL.filter(x=>x[0]==='keu_koreksi_acc').pop()[1]);ok(a.p_selisih===120000&&a.p_total===190000,w+' argumen '+JSON.stringify(a));
await p.click('.kg-tabs [data-t=mk]');ok((await p.textContent('#kgMkBody')).includes('Total sudah termasuk koreksi yang di-ACC: +Rp120.000')&&(await p.textContent('#kgMkBody')).includes('Rp310.000'),w+' total tab Pengajar');
await p.screenshot({path:O+'acc-'+w+'-3.png',fullPage:true});
await p.click('.kg-tabs [data-t=kr]');p.on('dialog',d=>d.type()==='prompt'?d.accept('Zaid sudah ditambahkan'):d.accept());
await p.click('[data-kr-tarik]');await p.waitForSelector('[data-kr-data]');await p.click('[data-kr-data]');await p.waitForFunction(()=>/Data dibetulkan/.test(document.getElementById('kgKrDaftar').textContent));ok(1,w+' tarik ACC lalu data dibetulkan');
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),w+' tidak melebar');ok(!er.length,w+' tanpa galat '+er.join());await c.close()}
await b.close();console.log('gagal:',bad)})();
