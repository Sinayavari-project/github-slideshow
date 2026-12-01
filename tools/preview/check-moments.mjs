// Scrolls through the dealt moments in a real viewport and captures each state.
import { chromium } from 'playwright-core';
import { build } from './render.mjs';
import { serve, CHROME } from './shoot.mjs';
await build();
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch({ executablePath: CHROME });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(base, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(450);
await p.screenshot({ path: 'out/shots/m-hero-entering.png' });
const st = await p.evaluate(() => ({ entering: document.querySelector('[data-enter]').className }));
await p.waitForTimeout(1500);
console.log('hero', st, '->', await p.evaluate(() => document.querySelector('[data-enter]').className), 'h1', await p.evaluate(() => document.querySelector('.uh-h1').textContent));
const top = await p.evaluate(() => document.querySelector('.uh-pc').getBoundingClientRect().top + scrollY);
const live = await p.evaluate(() => document.querySelector('.uh-pc').classList.contains('is-live'));
console.log('chapters live', live, 'section height', await p.evaluate(() => document.querySelector('.uh-pc').offsetHeight));
for (const [i, f] of [[0, 0.05], [1, 0.5], [2, 0.95]]) {
  await p.evaluate(({ top, f }) => { const s = document.querySelector('.uh-pc'); scrollTo(0, top + f * (s.offsetHeight - innerHeight)); }, { top, f });
  await p.waitForTimeout(900);
  console.log('step', i, await p.evaluate(() => [...document.querySelectorAll('.uh-pc__step')].map((s) => s.classList.contains('is-on') ? 1 : 0).join('')));
  await p.screenshot({ path: `out/shots/m-chapter-${i}.png` });
}
const craft = await p.evaluate(() => document.querySelector('[data-uh-develop]').getBoundingClientRect().top + scrollY);
await p.evaluate((y) => scrollTo(0, y - 500), craft);
await p.waitForTimeout(500);
await p.screenshot({ path: 'out/shots/m-develop-start.png' });
await p.waitForTimeout(1900);
console.log('develop', await p.evaluate(() => document.querySelector('[data-uh-develop]').className));
// reduced motion: nothing pinned, the hero stands
const r = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
await r.goto(base, { waitUntil: 'networkidle' });
console.log('reduced: chapters live', await r.evaluate(() => document.querySelector('.uh-pc').classList.contains('is-live')), 'hero', await r.evaluate(() => document.querySelector('[data-enter]').className));
console.log('errors', errs);
await b.close(); srv.close();
