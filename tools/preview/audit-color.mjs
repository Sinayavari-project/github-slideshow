// Colour audit of the rendered pages (color-expert skill: verify every text/background pair
// with WCAG 2 and APCA). Reads each visible text node's painted colour, flattens opacity
// against the real background behind it, and lists the pairs that fall short.
//   node audit-color.mjs [page=index] [width=1440]
import { chromium } from 'playwright-core';
import { APCAcontrast, sRGBtoY } from 'apca-w3';
import { build } from './render.mjs';
import { serve, CHROME } from './shoot.mjs';

const [pg = 'index', width = '1440'] = process.argv.slice(2);
await build();
const srv = await serve();
const b = await chromium.launch({ executablePath: CHROME });
const p = await b.newPage({ viewport: { width: Number(width), height: 900 } });
await p.goto(`http://127.0.0.1:${srv.address().port}/${pg === 'index' ? '' : pg + '.html'}`, { waitUntil: 'networkidle' });
const rows = await p.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const parse = (c) => { if (!c || c === 'transparent') return [0, 0, 0, 0]; cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const parseOld = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return [0, 0, 0, 0]; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; };
  const over = (top, bot) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + bot[i] * (1 - a)).concat(1); };
  const bgOf = (el) => { const stack = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c[3] > 0) stack.push(c); if (c[3] >= 1) break; } let bg = [255, 255, 255, 1]; for (const c of stack.reverse()) bg = over(c, bg); return bg; };
  const opa = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  const out = [];
  const walk = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement; if (!el || seen.has(el) || !n.textContent.trim()) continue; seen.add(el);
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    if (cs.visibility === 'hidden' || cs.display === 'none' || r.width === 0 || el.closest('[hidden],noscript,script,style,svg')) continue;
    const bg = bgOf(el); const fg = parse(cs.color); fg[3] *= opa(el);
    out.push({ text: n.textContent.trim().slice(0, 48), sel: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : ''), size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), fg: over(fg, bg), bg });
  }
  return out;
});
const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const wcag = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const pairs = new Map();
for (const r of rows) {
  const k = `${hex(r.fg)} on ${hex(r.bg)}`;
  const large = r.size >= 24 || (r.size >= 18.66 && r.weight >= 700);
  const ratio = wcag(r.fg, r.bg);
  const lc = Math.abs(APCAcontrast(sRGBtoY(r.fg.slice(0, 3)), sRGBtoY(r.bg.slice(0, 3))));
  // APCA bronze: body text (16px/400) wants Lc 75, 14px wants 90-ish; use 75 for <=16px, 60 for >=24px, 45 for large bold display
  const lcNeed = r.size >= 32 ? 45 : r.size >= 24 ? 60 : r.size >= 18 ? 70 : r.size >= 16 ? 75 : 90;
  const e = pairs.get(k) || { k, ratio, lcMin: lc, need: large ? 3 : 4.5, lcNeed, n: 0, ex: r.text, sel: r.sel, size: r.size };
  e.n++; e.lcMin = Math.min(e.lcMin, lc); e.lcNeed = Math.max(e.lcNeed, lcNeed); if (r.size < e.size) { e.size = r.size; e.ex = r.text; e.sel = r.sel; }
  pairs.set(k, e);
}
const list = [...pairs.values()].sort((a, b) => a.ratio - b.ratio);
console.log(`${pg} @${width}: ${rows.length} text elements, ${list.length} colour pairs`);
for (const e of list) {
  const flag = e.ratio < e.need ? 'FAIL wcag' : e.lcMin < e.lcNeed ? 'WARN apca' : 'ok';
  console.log(`${flag.padEnd(9)} ${e.k}  ${e.ratio.toFixed(2)}:1  Lc ${e.lcMin.toFixed(0)}/${e.lcNeed}  x${e.n}  smallest ${e.size}px ${e.sel} "${e.ex}"`);
}
await b.close(); srv.close();
