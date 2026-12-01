// Tes regresi: gaya harus mengenai elemen DINAMIS (buatan JS) di bawah scoping Angular milik ThingsBoard.
//
//   cd thingsboard/nismara-dashboard-v4 && node dashboard_tests/tb_encapsulation.test.js
//   (butuh Playwright: npm i -g playwright  atau  require('playwright') tersedia)
//
// Cara meniru ThingsBoard: CSS di <style> template di-scope Angular -> setiap selector diberi [_ngc] pada compound
// terakhir, dan HANYA elemen statis template yang diberi atribut _ngc (elemen buatan JS tidak).
const { chromium } = require('playwright');
const { scopeCss, readSources, prepare } = require('../lib_build');

const src = readSources(), built = prepare();
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ok:   ' : '  FAIL: ') + m); if (!c) fails++; };

async function mount(page, { template, script, style, ngAttr }) {
  await page.setContent('<!doctype html><html><head>' + (style ? '<style>' + style + '</style>' : '') + '</head><body style="margin:0">' +
    '<div class="card" id="outside" style="display:none">di luar widget</div><div id="c" style="height:860px;width:1440px">' + template + '</div></body></html>');
  if (ngAttr) await page.evaluate(() => document.querySelectorAll('#c *').forEach(e => e.setAttribute('_ngc', '')));   // hanya elemen statis
  await page.evaluate(({ js }) => {
    const ctx = { $container: [document.getElementById('c')], settings: { dataMode: 'demo', view: 'full' }, data: [] };
    const s = { ctx }; new Function('self', js)(s); s.onInit(); window.__s = s;
  }, { js: script });
  await page.waitForTimeout(900);
}
const cs = (page, sel, prop) => page.evaluate(({ sel, prop }) => { const e = document.querySelector(sel); return e ? getComputedStyle(e)[prop] : null; }, { sel, prop });

(async () => {
  const b = await chromium.launch();
  const errs = [];

  // 1) BUKTI BUG LAMA: <style> di template + scoping Angular -> elemen SVG dinamis tanpa gaya
  console.log('1) Perilaku LAMA (CSS di template, di-scope Angular):');
  let p = await b.newPage({ viewport: { width: 1440, height: 860 } });
  await mount(p, { template: src.body, script: src.js, style: scopeCss(src.css, 'ngsim'), ngAttr: true });
  const oldFill = await cs(p, '#c .sc-panel', 'fill');
  ok(oldFill === 'rgb(0, 0, 0)', 'bug lama TEREPRODUKSI: panel SCADA berwarna hitam default (fill=' + oldFill + ')');
  await p.close();

  // 2) VERSI BARU: CSS disuntik JS, template tanpa <style>
  console.log('2) Perilaku BARU (CSS disuntik JS, template tanpa <style>):');
  p = await b.newPage({ viewport: { width: 1440, height: 860 } });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await mount(p, { template: built.templateHtml, script: built.controllerScript, style: '', ngAttr: true });
  ok(!/<style/i.test(built.templateHtml), 'templateHtml tidak mengandung <style>');
  const fills = {
    panel: await cs(p, '#c .sc-panel', 'fill'), bg: await cs(p, '#c .sc-bg', 'fill'), title: await cs(p, '#c .sc-title', 'fill'),
    zone: await cs(p, '#c .sc-zt', 'fill'), pipe: await cs(p, '#c .sc-pipe-o', 'stroke'), alarm: await cs(p, '#c .sc-hline', 'stroke')
  };
  console.log('     ', JSON.stringify(fills));
  ok(fills.panel !== 'rgb(0, 0, 0)' && fills.bg !== 'rgb(0, 0, 0)', 'panel & latar SCADA tidak hitam default');
  ok(fills.title === 'rgb(241, 245, 249)', 'teks judul SCADA memakai warna tema (--text-1)');
  ok(fills.zone === 'rgb(255, 255, 255)', 'teks zona irigasi putih');
  ok(fills.pipe !== 'none' && fills.pipe !== 'rgb(0, 0, 0)', 'pipa memakai gaya (stroke=' + fills.pipe + ')');
  ok((await cs(p, '#c .scada-frame', 'borderTopLeftRadius')) !== '0px', 'frame SCADA (HTML statis) tetap bergaya');
  // elemen dinamis HTML: kartu zona irigasi & panel alarm
  ok((await cs(p, '#c .wtr-zone', 'borderTopLeftRadius')) !== '0px', 'kartu zona irigasi (dibuat JS) bergaya');
  ok((await cs(p, '#c .zn-gauge', 'width')) === '118px', 'gauge zona (dibuat JS) memakai ukuran dari CSS');
  // tidak bocor ke luar widget
  await p.evaluate(() => { document.getElementById('outside').style.display = 'block'; });
  ok((await cs(p, '#outside', 'backgroundColor')) === 'rgba(0, 0, 0, 0)', 'gaya TIDAK bocor ke elemen di luar widget (.card di luar)');
  ok(await p.evaluate(() => document.querySelectorAll('style[data-wtr-style]').length === 1), 'tepat satu <style data-wtr-style> disuntik');

  // 3) PARITAS: tampilan sama dengan mode tanpa scoping (dev) untuk sampel semua class yang ada
  console.log('3) Paritas gaya terhadap mode dev (tanpa scoping):');
  // width/height ikut berubah bila isi berubah; <button> dikecualikan karena di mode dev aturan `.wtr-root button{background:none;border:none}`
  // (spesifisitas lebih tinggi) justru menimpa gaya tombol yang dirancang (.nv-theme, .zn-btn, ...). Versi baru memberi awalan pada
  // semua selector sehingga gaya rancangan itu berlaku — diperiksa eksplisit di bawah.
  const props = ['color', 'backgroundColor', 'fill', 'stroke', 'display', 'fontSize', 'fontWeight', 'borderTopWidth', 'borderTopLeftRadius', 'paddingTop', 'position'];
  const sample = pg => pg.evaluate(props => {
    const seen = {}, out = {};
    document.querySelectorAll('#c *').forEach(e => { if (e.tagName === 'BUTTON') return; (e.getAttribute('class') || '').split(/\s+/).filter(Boolean).forEach(c => { if (!seen[c]) { seen[c] = 1; const s = getComputedStyle(e); out[c] = props.map(k => s[k]).join('|'); } }); });
    return out;
  }, props);
  ok((await cs(p, '#c .nv-theme', 'borderTopWidth')) === '1px' && (await cs(p, '#c .nv-theme', 'borderTopLeftRadius')) === '10px', 'tombol bergaya sesuai rancangan (.nv-theme: border 1px, radius 10px)');
  const sNew = await sample(p);
  const q = await b.newPage({ viewport: { width: 1440, height: 860 } });
  await mount(q, { template: src.html, script: src.js, style: '', ngAttr: false });      // dev: <style> inline di template, tanpa scoping
  const sDev = await sample(q);
  const common = Object.keys(sNew).filter(k => k in sDev && !/^(wtr-(spin|rip|spray)|sc-blink)$/.test(k));
  const diff = common.filter(k => sNew[k] !== sDev[k]);
  console.log('     class dibandingkan:', common.length, '| berbeda:', diff.length, diff.slice(0, 8).join(', '));
  ok(common.length > 150, 'cukup banyak class dibandingkan (' + common.length + ')');
  ok(diff.length <= Math.ceil(common.length * 0.03), 'tampilan setara mode dev (selisih ≤ 3%)');
  await q.close(); await p.close();

  ok(errs.length === 0, 'tanpa error JS' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  console.log(fails ? '\nADA YANG GAGAL (' + fails + ')' : '\nSEMUA TES LULUS');
  process.exit(fails ? 1 : 0);
})();
