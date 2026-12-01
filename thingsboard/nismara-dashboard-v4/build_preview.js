// node build_preview.js -> preview.html  (standalone; memakai MESIN DEMO di dalam widget, bisa dibuka langsung di browser)
const fs = require('fs');
const { templateHtml: html, controllerScript: js } = require('./lib_build').prepare();   // CSS keluar dari template -> disuntik JS (lihat lib_build.js)
const esc = s => JSON.stringify(s).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');

const page = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>NISMARA Water Management System</title>
<style>
html,body{margin:0;height:100%;background:#030712;font-family:-apple-system,BlinkMacSystemFont,Inter,Segoe UI,Roboto,sans-serif}
#bar{position:fixed;z-index:10000;top:0;left:0;right:0;display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:6px 14px;background:rgba(2,6,23,.94);border-bottom:1px solid #1e293b;color:#94a3b8;font-size:12px;backdrop-filter:blur(6px)}
#bar b{color:#22d3ee}#bar select,#bar button{background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:6px;padding:4px 9px;font-size:12px;cursor:pointer}
#bar .hint{margin-left:auto;opacity:.75}
#host{position:absolute;top:0;left:0;right:0;bottom:0}
body.ctl #host{top:40px}
#bar{display:none}body.ctl #bar{display:flex}
</style></head><body>
<div id="bar"><b>PREVIEW</b> mode demo ·
 <label>Tampilan <select id="view"><option value="full">Dashboard lengkap (navigator)</option><option value="scada">SCADA saja (layar kontrol / TV)</option></select></label>
 <label>Skenario <select id="scn"><option value="normal">Normal</option><option value="err">GWT sensor error</option><option value="dry">Tanah kering</option></select></label>
 <button id="rain">🌧 Toggle hujan</button>
 <span class="hint">Klik valve / pompa / tangki di SCADA untuk faceplate · klik alarm untuk ACK · Esc menutup</span></div>
<div id="host"></div>
<script>
const HTML=${esc(html)}, JS=${esc(js)};
const host=document.getElementById('host');
let inst=null;
function mount(view){
  if(inst&&inst.onDestroy) inst.onDestroy();
  host.innerHTML=HTML;
  const ctx={$container:[host],settings:{dataMode:'demo',view:view,showDemoLabel:new URLSearchParams(location.search).has('label')},data:[]};
  const self_={ctx}; new Function('self',JS)(self_); self_.onInit(); inst=self_;
}
// Bar kontrol (skenario / hujan / tampilan) disembunyikan; tampilkan dengan  preview.html?controls=1
// Tampilan SCADA saja:  preview.html?view=scada
const q = new URLSearchParams(location.search);
if (q.has('controls')) document.body.classList.add('ctl');
if (q.get('view') === 'scada') document.getElementById('view').value = 'scada';
mount(q.get('view') === 'scada' ? 'scada' : 'full');
document.getElementById('view').onchange=e=>mount(e.target.value);
document.getElementById('rain').onclick=()=>{inst.ctx.demo.toggleRain();inst.ctx._render();};
document.getElementById('scn').onchange=e=>{inst.ctx.demo.setScenario(e.target.value);inst.ctx._render();};
</script></body></html>`;
fs.writeFileSync(__dirname + '/preview.html', page);
console.log('preview.html', (page.length / 1024).toFixed(0) + ' KB');
