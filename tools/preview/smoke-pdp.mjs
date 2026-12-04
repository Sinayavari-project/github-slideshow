// Product page smoke test on the rendered preview: options, add to cart, sticky bar, pair saving, sheet, errors.
import { chromium } from 'playwright-core';
import { build } from './render.mjs';
import { serve, CHROME } from './shoot.mjs';
await build();
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const b = await chromium.launch({ executablePath: CHROME });
for (const [pg, w] of [['product', 1440], ['product', 390], ['couples', 390]]) {
  const p = await b.newPage({ viewport: { width: w, height: w < 600 ? 844 : 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(base + pg + '.html', { waitUntil: 'networkidle' });
  const q = (s) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, s);
  const out = { pg, w, price: await q('[data-price]'), pair: await q('[data-pair-save]'), timeline: await p.locator('.uscode-pdp__tlsteps li').count() };
  await p.locator('label.uscode-pdp__topt:has-text("Signature")').click();
  out.sig = await q('[data-price]'); out.pairSig = await q('[data-pair-save]');
  const sizes = p.locator('label.uscode-pdp__sopt'); const n = await sizes.count();
  if (pg === 'couples') { await p.locator('label[for$="-1-1"]').click(); await p.locator('label[for$="-2-2"]').click(); } else await sizes.nth(1).click();
  out.atc = await q('[data-atc-label]');
  out.tierAboveTitle = await p.evaluate(() => document.querySelector('.uscode-pdp__fieldset--tier').getBoundingClientRect().top < document.querySelector('.uscode-pdp__ptitle').getBoundingClientRect().top);
  if (w < 600) {
    await p.evaluate(() => scrollTo(0, document.querySelector('[data-atc]').getBoundingClientRect().bottom + scrollY + 300)); await p.waitForTimeout(500);
    out.stickyMid = await p.evaluate(() => document.querySelector('[data-sticky]').classList.contains('is-on'));
    out.stickyBg = await p.evaluate(() => getComputedStyle(document.querySelector('[data-sticky]')).backdropFilter);
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(500);
    out.stickyAtFooter = await p.evaluate(() => document.querySelector('[data-sticky]').classList.contains('is-on'));
  }
  const g = p.locator('[data-guide-open]').first();
  if (await g.count()) { await p.evaluate(() => scrollTo(0, 0)); await g.scrollIntoViewIfNeeded(); await g.click(); await p.waitForTimeout(350); out.guide = await p.evaluate(() => { const d = document.querySelector('[data-guide]'); return d.open && getComputedStyle(d).opacity; }); await p.keyboard.press('Escape'); }
  out.errors = errs;
  console.log(JSON.stringify(out));
  await p.close();
}
await b.close(); srv.close();
