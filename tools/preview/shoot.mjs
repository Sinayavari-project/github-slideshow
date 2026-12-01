// Screenshots of the rendered preview pages.
//   node shoot.mjs [page=index] [widths=1440,390] [--full]
// Writes out/shots/<page>-<width>.png (first screen) and, with --full, the whole page.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { build } from './render.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
export const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };

export function serve(port = 0) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (u === '/') u = '/index.html';
      if (u.startsWith('/products/')) u = u.includes('couples') ? '/couples.html' : '/product.html';
      const f = path.join(OUT, u);
      if (req.method === 'POST' || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = req.method === 'POST' ? 200 : 404; res.setHeader('content-type', 'application/json'); return res.end(req.method === 'POST' ? '{"items":[]}' : '{}'); }
      res.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream');
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(port, '127.0.0.1', () => resolve(srv));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [pg = 'index', w = '1440,390'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const full = process.argv.includes('--full');
  await build();
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ executablePath: CHROME });
  fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
  const errors = [];
  for (const width of w.split(',').map(Number)) {
    const p = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 }, deviceScaleFactor: 1 });
    p.on('pageerror', (e) => errors.push(`${width}: ${e.message}`));
    p.on('console', (m) => m.type() === 'error' && errors.push(`${width}: ${m.text()}`));
    await p.goto(`${base}/${pg === 'index' ? '' : pg + '.html'}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1600);
    // walk the page so lazy pictures load, then come back up
    await p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); });
    await p.waitForLoadState('networkidle'); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, 'shots', `${pg}-${width}.png`) });
    if (full) {
      // one picture per two screens, small enough to read
      const H = await p.evaluate(() => document.documentElement.scrollHeight); const vh = width < 600 ? 844 : 900;
      for (let y = 0, i = 0; y < H; y += vh * 2, i++) await p.screenshot({ path: path.join(OUT, 'shots', `${pg}-${width}-s${i}.png`), fullPage: true, clip: { x: 0, y, width, height: Math.min(vh * 2, H - y) }, scale: 'css' });
    }
    console.log(pg, width, 'height', await p.evaluate(() => document.documentElement.scrollHeight), 'scrollW', await p.evaluate(() => document.documentElement.scrollWidth));
    await p.close();
  }
  console.log('errors', errors);
  await browser.close(); srv.close();
}
