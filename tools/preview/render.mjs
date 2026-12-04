// Local renderer for the US CODE theme's own sections.
// Renders templates/<name>.json with LiquidJS and Shopify stand-ins into out/<page>.html,
// so pages can be checked in a browser without store access. Horizon's own header is
// replaced by a small stand-in; everything inside <main> and the footer is the theme's code.
//
//   node render.mjs                 -> out/index.html, out/product.html, out/couples.html
//   node render.mjs --serve 8790    -> also serves out/ on http://127.0.0.1:8790
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { Liquid } from 'liquidjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../..');
const THEME = path.join(REPO, 'shopify-theme');
const BRAND = path.join(REPO, 'brand/photos');
const OUT = path.join(HERE, 'out');

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\s*\/\*[\s\S]*?\*\//, ''));
const schemaOf = (src) => { const m = src.match(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/); return m ? JSON.parse(m[1]) : {}; };

// ---------- store data ----------
const fixture = readJson(path.join(HERE, 'fixture-products.json')).data.products.nodes;
const PHOTOS = {
  white: ['uscode-tee-white-fragment-veil.webp', 'uscode-veil-back.webp', 'uscode-veil-front.webp', 'uscode-fragment-back.webp', 'uscode-fragment-front.webp', 'uscode-torn-back.webp', 'uscode-card-set.webp', 'uscode-packaging-cream.webp'],
  black: ['uscode-tee-torn-black.webp', 'uscode-torn-back.webp', 'uscode-torn-front.webp', 'uscode-packaging-black.webp', 'uscode-card-set.webp', 'uscode-fragment-back.webp'],
};
const cents = (s) => Math.round(Number(s) * 100);
const img = (file, alt = '', w = 1600, h = 2000) => ({ src: `/brand/${file}`, url: `/brand/${file}`, width: w, height: h, alt, aspect_ratio: w / h, preview_image: null, toString() { return `/brand/${file}`; } });
function metaValue(m) {
  if (m.type.startsWith('list.')) { try { return JSON.parse(m.value); } catch { return []; } }
  if (m.type === 'number_integer' || m.type === 'number_decimal') return Number(m.value);
  if (m.type === 'boolean') return m.value === 'true';
  return m.value;
}
function toProduct(p) {
  const set = p.tags.includes('color-black') ? PHOTOS.black : PHOTOS.white;
  const media = p.media.nodes.map((m, i) => {
    const im = img(set[i % set.length], m.alt || '', m.preview?.image?.width || 1360, m.preview?.image?.height || 2048);
    return { id: Number(m.id.split('/').pop()), alt: m.alt || '', media_type: 'image', position: i + 1, preview_image: im, src: im.src, width: im.width, height: im.height, aspect_ratio: im.aspect_ratio };
  });
  const names = p.options.map((o) => o.name);
  const variants = p.variants.nodes.map((v) => {
    const opts = names.map((n) => v.selectedOptions.find((s) => s.name === n)?.value);
    return { id: Number(v.id.split('/').pop()), title: v.title, price: cents(v.price), compare_at_price: v.compareAtPrice ? cents(v.compareAtPrice) : null, sku: v.sku,
      available: v.availableForSale, inventory_quantity: v.inventoryQuantity, inventory_management: 'shopify', inventory_policy: 'deny', options: opts,
      option1: opts[0], option2: opts[1] || null, option3: opts[2] || null, featured_media: null, featured_image: null, requires_selling_plan: false, selling_plan_allocations: [] };
  });
  const custom = {};
  for (const m of p.metafields.nodes) if (m.namespace === 'custom') custom[m.key] = { value: metaValue(m), type: m.type };
  const prices = variants.map((v) => v.price);
  return {
    id: Number(p.id.split('/').pop()), handle: p.handle, title: p.title, url: `/products/${p.handle}`, description: p.descriptionHtml, content: p.descriptionHtml,
    type: p.productType, tags: p.tags, available: variants.some((v) => v.available), 'gift_card?': false,
    price: Math.min(...prices), price_min: Math.min(...prices), price_max: Math.max(...prices), price_varies: new Set(prices).size > 1,
    compare_at_price: null, compare_at_price_max: 0,
    options: names, options_with_values: p.options.map((o, i) => ({ name: o.name, position: i + 1, values: o.values, selected_value: null })),
    has_only_default_variant: names.length === 1 && names[0] === 'Title',
    variants, first_available_variant: variants.find((v) => v.available) || variants[0], selected_or_first_available_variant: variants.find((v) => v.available) || variants[0], selected_variant: null,
    media, images: media.map((m) => m.preview_image), featured_media: media[0] || null, featured_image: media[0]?.preview_image || null,
    metafields: { custom }, collections: p.collections.nodes.map((c) => ({ handle: c.handle, title: c.title })),
  };
}
const products = Object.fromEntries(fixture.map((p) => [p.handle, toProduct(p)]));
const collectionOf = (handle) => {
  const list = Object.values(products).filter((p) => p.collections.some((c) => c.handle === handle) || (handle === 'drop-01' && p.tags.includes('drop-01')));
  return { handle, title: handle === 'drop-01' ? 'Drop 01' : handle, url: `/collections/${handle}`, products: list, products_count: list.length, all_products_count: list.length, description: '', image: null, featured_image: null };
};

// ---------- settings ----------
function resolveSetting(type, v) {
  if (v == null || v === '') return v;
  if (typeof v === 'string' && v.startsWith('shopify://shop_images/')) { const f = v.split('/').pop(); const im = img(f, ''); if (!fs.existsSync(path.join(BRAND, f)) && fs.existsSync(path.join(HERE, 'store-photos', f))) { im.src = im.url = `/store-photos/${f}`; im.toString = () => im.src; } return im; }
  if (type === 'product') return products[v] || null;
  if (type === 'collection') return collectionOf(v);
  if (type === 'url' && typeof v === 'string' && v.startsWith('shopify://')) { const [, kind, h] = v.replace('shopify://', '').match(/^([a-z_]+)\/(.+)$/) || []; return kind === 'collections' ? `/collections/${h}` : kind === 'products' ? `/products/${h}` : kind === 'pages' ? `/pages/${h}` : '/'; }
  return v;
}
function settingsFor(schemaSettings = [], given = {}) {
  const out = {};
  for (const s of schemaSettings) if (s.id) out[s.id] = 'default' in s ? s.default : (s.type === 'checkbox' ? false : '');
  for (const s of schemaSettings) if (s.id && s.id in given) out[s.id] = given[s.id];
  for (const s of schemaSettings) if (s.id) out[s.id] = resolveSetting(s.type, out[s.id]);
  for (const k of Object.keys(given)) if (!(k in out)) out[k] = given[k];
  return out;
}
const settingsSchema = readJson(path.join(THEME, 'config/settings_schema.json')).flatMap((g) => g.settings || []);
const globalSettings = settingsFor(settingsSchema, readJson(path.join(THEME, 'config/settings_data.json')).current || {});

// ---------- liquid ----------
const engine = new Liquid({ root: [path.join(THEME, 'snippets')], extname: '.liquid', strictFilters: true, jsTruthy: false });
const fmt = (c, trim) => { const n = (Number(c) || 0) / 100; let s = n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); if (trim) s = s.replace(/\.00$/, ''); return `Dhs. ${s}`; };
const attrs = (args) => Object.fromEntries(args.filter(Array.isArray));
engine.registerFilter('money', (c) => fmt(c));
engine.registerFilter('money_without_trailing_zeros', (c) => fmt(c, true));
engine.registerFilter('money_without_currency', (c) => ((Number(c) || 0) / 100).toFixed(2));
engine.registerFilter('money_with_currency', (c) => `${fmt(c)} AED`);
engine.registerFilter('image_url', (m) => (m && (m.src || m.url)) || (typeof m === 'string' ? m : ''));
engine.registerFilter('image_tag', function (u, ...a) { const o = attrs(a); const x = Object.entries(o).filter(([k]) => !['widths', 'width', 'height', 'sizes', 'preload'].includes(k) || k === 'sizes').map(([k, v]) => ` ${k}="${String(v).replace(/"/g, '&quot;')}"`).join(''); return `<img src="${u}"${o.alt === undefined ? ' alt=""' : ''}${o.loading ? '' : ' loading="lazy"'}${x}>`; });
engine.registerFilter('placeholder_svg_tag', (n, cls) => `<svg class="${cls || ''}" viewBox="0 0 400 500" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="400" height="500" fill="#E8E7E4"/></svg>`);
engine.registerFilter('asset_url', (s) => `/assets/${s}`);
engine.registerFilter('file_url', (s) => `/assets/${s}`);
engine.registerFilter('stylesheet_tag', (u) => `<link rel="stylesheet" href="${u}">`);
engine.registerFilter('script_tag', (u) => `<script src="${u}"></script>`);
engine.registerFilter('handleize', (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
engine.registerFilter('json', (v) => JSON.stringify(v));
engine.registerFilter('default_errors', () => '');
engine.registerFilter('video_tag', (v, ...a) => `<video${Object.entries(attrs(a)).map(([k, x]) => (x === true ? ` ${k}` : ` ${k}="${x}"`)).join('')}></video>`);
engine.registerFilter('pluralize', (n, one, many) => (Number(n) === 1 ? one : many));
engine.registerFilter('at_most', (a, b) => Math.min(Number(a), Number(b)));
engine.registerFilter('at_least', (a, b) => Math.max(Number(a), Number(b)));
engine.registerFilter('t', (k) => k);
const block = (name, open, close) => engine.registerTag(name, {
  parse(tok, rem) { this.tpl = []; this.args = tok.args; const s = this.liquid.parser.parseStream(rem).on(`tag:end${name}`, () => s.stop()).on('template', (t) => this.tpl.push(t)).on('end', () => { throw new Error(`tag ${name} not closed`); }); s.start(); },
  *render(ctx, emitter) { emitter.write(open(this.args, ctx)); yield this.liquid.renderer.renderTemplates(this.tpl, ctx, emitter); emitter.write(close()); },
});
block('style', () => '<style>', () => '</style>');
block('javascript', () => '<script>', () => '</script>');
engine.registerTag('doc', { parse(t, r) { const s = this.liquid.parser.parseStream(r).on('tag:enddoc', () => s.stop()).on('template', () => {}); s.start(); }, render() { return ''; } });
engine.registerTag('form', {
  parse(tok, rem) { this.tpl = []; this.args = tok.args; const s = this.liquid.parser.parseStream(rem).on('tag:endform', () => s.stop()).on('template', (t) => this.tpl.push(t)); s.start(); },
  *render(ctx, emitter) {
    const type = (this.args.match(/'([a-z_]+)'/) || [])[1] || 'form';
    const kv = Object.fromEntries([...this.args.matchAll(/([a-z-]+):\s*'([^']*)'/g)].map((m) => [m[1], m[2]]));
    const action = type === 'product' ? '/cart/add' : type === 'customer' ? '/contact#newsletter' : '/contact';
    emitter.write(`<form method="post" action="${action}" accept-charset="UTF-8" enctype="multipart/form-data"${Object.entries(kv).map(([k, v]) => ` ${k}="${v}"`).join('')}>`);
    ctx.push({ form: { posted_successfully: false, errors: null } });
    yield this.liquid.renderer.renderTemplates(this.tpl, ctx, emitter);
    ctx.pop(); emitter.write('</form>');
  },
});
engine.registerTag('paginate', { parse(tok, rem) { this.tpl = []; const s = this.liquid.parser.parseStream(rem).on('tag:endpaginate', () => s.stop()).on('template', (t) => this.tpl.push(t)); s.start(); }, *render(ctx, e) { yield this.liquid.renderer.renderTemplates(this.tpl, ctx, e); } });

const shop = { name: 'US CODE', currency: 'AED', money_format: 'Dhs. {{amount}}', url: 'https://theuscode.com', policies: [
  { title: 'Privacy policy', url: '/policies/privacy-policy' }, { title: 'Refund policy', url: '/policies/refund-policy' },
  { title: 'Shipping policy', url: '/policies/shipping-policy' }, { title: 'Terms of service', url: '/policies/terms-of-service' }] };
const routes = { root_url: '/', cart_url: '/cart', cart_add_url: '/cart/add', cart_change_url: '/cart/change', all_products_collection_url: '/collections/all', search_url: '/search' };
const cart = { item_count: 0, items: [], total_price: 0, items_subtotal_price: 0, currency: { iso_code: 'AED' }, cart_level_discount_applications: [] };

async function renderSection(id, s, extra) {
  const file = path.join(THEME, 'sections', `${s.type}.liquid`);
  const raw = fs.readFileSync(file, 'utf8');
  const schema = schemaOf(raw);
  const blocks = (s.block_order || Object.keys(s.blocks || {})).map((b) => {
    const bl = s.blocks[b]; const bs = (schema.blocks || []).find((x) => x.type === bl.type) || {};
    return { id: b, type: bl.type, settings: settingsFor(bs.settings, bl.settings || {}), shopify_attributes: '' };
  });
  const section = { id, settings: settingsFor(schema.settings, s.settings || {}), blocks };
  const src = raw.replace(/{%-?\s*schema\s*-?%}[\s\S]*?{%-?\s*endschema\s*-?%}/, '');
  const globals = { settings: globalSettings, shop, routes, cart, request: { path: extra.path, page_type: extra.pageType }, collections: { all: collectionOf('all') }, all_products: products };
  // Shopify's global objects are visible inside snippets too
  const html = await engine.parseAndRender(src, { section, ...globals, ...extra.scope }, { globals });
  const tag = schema.tag || 'div';
  return `<${tag} id="shopify-section-${id}" class="shopify-section${schema.class ? ' ' + schema.class : ''}">${html}</${tag}>`;
}
async function renderGroup(name, extra) {
  const g = readJson(path.join(THEME, 'sections', `${name}.json`));
  let out = '';
  for (const id of g.order) { const s = g.sections[id]; if (s.disabled || !fs.existsSync(path.join(THEME, 'sections', `${s.type}.liquid`))) continue; if (!s.type.startsWith('uscode')) continue; out += await renderSection(id, s, extra); }
  return { out, g };
}
function stubHeader() {
  const g = readJson(path.join(THEME, 'sections/header-group.json'));
  const ann = Object.values(g.sections).find((s) => s.type === 'header-announcements');
  const texts = ann ? (ann.block_order || Object.keys(ann.blocks)).map((b) => ann.blocks[b].settings?.text).filter(Boolean) : [];
  return `<!-- stand-in for Horizon's header group -->
<div class="pv-ann">${texts.map((t) => `<span>${t}</span>`).join('')}</div>
<header class="pv-header" id="header-component"><a class="pv-logo" href="/"><img src="/brand-logo/uscode-logo-v2-dark.png" alt="US CODE" height="22"></a>
<nav aria-label="Main"><a href="/collections/drop-01">Shop</a><a href="/pages/story">Story</a><a href="/pages/verify">Verify</a><a href="/pages/faq">FAQ</a></nav><a class="pv-cart" href="/cart" aria-label="Cart, 0 items">Cart (0)</a></header>`;
}
async function page(name, { template, pageType, scope = {}, path: p }) {
  const tpl = readJson(path.join(THEME, 'templates', `${template}.json`));
  const extra = { path: p, pageType, scope };
  let main = '';
  for (const id of tpl.order) { const s = tpl.sections[id]; if (s.disabled) continue; main += await renderSection(id, s, extra); }
  const footer = (await renderGroup('footer-group', extra)).out;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>US CODE preview: ${name}</title><meta name="description" content="Local preview of the US CODE theme.">
<link rel="stylesheet" href="/assets/uscode-tokens.css"><link rel="stylesheet" href="/assets/uscode-overrides.css"><link rel="stylesheet" href="/assets/uscode-motion.css"><script>document.documentElement.classList.add('m-enter');setTimeout(function(){document.documentElement.classList.add('m-enter-done')},700)</script><script src="/assets/uscode-motion.js" defer></script>
<style>.pv-ann{background:var(--color-text);color:var(--color-bg);font:500 12px/1 var(--font-body);letter-spacing:.14em;text-transform:uppercase;display:flex;gap:32px;justify-content:center;padding:10px 16px;overflow:hidden;white-space:nowrap}.pv-ann span+span{display:none}
.pv-header{display:flex;align-items:center;gap:24px;padding:0 var(--edge);height:64px;border-bottom:2px solid var(--color-divider);position:sticky;top:0;z-index:50;background:var(--color-bg)}.pv-header nav{display:flex;gap:20px;margin-left:auto}.pv-header a{text-decoration:none;font:500 12px var(--font-body);letter-spacing:.14em;text-transform:uppercase;min-height:44px;display:inline-flex;align-items:center}
@media (max-width:749px){.pv-header nav{display:none}.pv-cart{margin-left:auto}}body{--header-group-height:98px;--header-height:66px}</style></head>
<body><a class="skip-to-content-link" href="#MainContent">Skip to content</a>${stubHeader()}<main id="MainContent">${main}</main>${footer}</body></html>`;
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${name}.html`), html);
  return html;
}

export async function build() {
  for (const [dir, target] of [['assets', path.join(THEME, 'assets')], ['brand', BRAND], ['brand-logo', path.join(REPO, 'brand/logo')], ['store-photos', path.join(HERE, 'store-photos')]]) {
    const link = path.join(OUT, dir); fs.mkdirSync(OUT, { recursive: true }); try { fs.rmSync(link, { recursive: true, force: true }); } catch {}
    fs.symlinkSync(target, link);
  }
  await page('index', { template: 'index', pageType: 'index', path: '/' });
  const single = products['us-code-eyes-only-memory-tee-black-personalized'];
  await page('product', { template: 'product', pageType: 'product', path: single.url, scope: { product: single } });
  const pair = products['us-code-eyes-only-memory-tee-white-couples-personalized'];
  await page('couples', { template: 'product', pageType: 'product', path: pair.url, scope: { product: pair } });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build();
  console.log('rendered', fs.readdirSync(OUT).filter((f) => f.endsWith('.html')).join(', '));
  const i = process.argv.indexOf('--serve');
  if (i > 0) {
    const port = Number(process.argv[i + 1]) || 8790;
    const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
    http.createServer((req, res) => {
      let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (u === '/') u = '/index.html';
      if (u.startsWith('/products/')) u = u.includes('couples') ? '/couples.html' : '/product.html';
      const f = path.join(OUT, u);
      if (!f.startsWith(OUT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
      res.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
    }).listen(port, '127.0.0.1', () => console.log(`serving http://127.0.0.1:${port}/`));
  }
}
