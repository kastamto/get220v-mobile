// Pembantu build bersama (bundle + preview + test).
//
// MASALAH YANG DISELESAIKAN: ThingsBoard mengompilasi templateHtml sebagai template Angular. CSS di dalam <style>
// otomatis di-scope dengan atribut [_ngcontent-xxx] yang HANYA dipasang pada elemen statis template. Elemen yang
// dibuat JavaScript (innerHTML: SVG SCADA, kartu zona, alarm, dst) tidak punya atribut itu -> tampil tanpa gaya.
//
// SOLUSI: CSS dikeluarkan dari template dan disuntikkan oleh JS sebagai <style> biasa (tidak di-scope Angular),
// dengan setiap selector diberi awalan ".wtr-root" supaya tidak bocor ke halaman ThingsBoard.
const fs = require('fs');
const path = require('path');

function stripComments(css) { return css.replace(/\/\*[\s\S]*?\*\//g, ''); }

function splitTop(str, sep) {              // pisah pada sep di level atas (abaikan di dalam () dan [])
  const out = []; let depth = 0, cur = '';
  for (const ch of str) {
    if (ch === '(' || ch === '[') depth++; else if (ch === ')' || ch === ']') depth--;
    if (ch === sep && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

// mode 'prefix': ".wtr-root " + selector (kecuali sudah diawali .wtr-root)
// mode 'ngsim' : TIRUAN scoping Angular utk TEST (menambah [_ngc] pada compound terakhir tiap selector)
function scopeCss(css, mode) {
  css = stripComments(css);
  let i = 0, out = '';
  while (i < css.length) {
    const open = css.indexOf('{', i); if (open < 0) { out += css.slice(i); break; }
    const prelude = css.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (j < css.length && depth > 0) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
    const body = css.slice(open + 1, j - 1);
    if (prelude.startsWith('@')) {
      const name = prelude.slice(1).split(/[\s({]/)[0];
      out += /^(media|container|supports|layer)$/.test(name) ? prelude + '{' + scopeCss(body, mode) + '}' : prelude + '{' + body + '}';
    } else {
      const sels = splitTop(prelude, ',').map(s => s.trim()).filter(Boolean).map(s => {
        if (mode === 'ngsim') return s.replace(/((?:::?[\w-]+(?:\([^)]*\))?)*)\s*$/, '[_ngc]$1');
        return s.startsWith('.wtr-root') ? s : '.wtr-root ' + s;
      });
      out += sels.join(',') + '{' + body + '}';
    }
    i = j;
  }
  return out;
}

function readSources() {
  const html = fs.readFileSync(path.join(__dirname, 'widget.html'), 'utf8');
  const js = fs.readFileSync(path.join(__dirname, 'widget.js'), 'utf8');
  const m = html.match(/<style>([\s\S]*?)<\/style>/);
  if (!m) throw new Error('widget.html: <style> tidak ditemukan');
  return { html, js, css: m[1], body: html.replace(m[0], '') };
}

// Hasil siap-ThingsBoard: template TANPA <style>, CSS (ter-scope) masuk ke controllerScript
function prepare() {
  const { js, css, body } = readSources();
  const scoped = scopeCss(css, 'prefix').replace(/\s+/g, ' ');
  return {
    templateHtml: body,
    controllerScript: 'var WTR_CSS = ' + JSON.stringify(scoped).replace(/<\/(style|script)/gi, '<\\/$1') + ';\n' + js,
    scopedCss: scoped
  };
}

module.exports = { scopeCss, readSources, prepare };
