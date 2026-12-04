/* US CODE: motion layer script (see uscode-motion.css).
   - iOS Safari only paints :active when the page listens for touches; a passive no-op listener
     turns on the press feedback for every control.
   - The hero's entrance, once on load: the h1 rises line by line out of word masks (700ms each,
     lines 80ms apart), then the blocks marked data-enter-text fade up 12px, 60ms apart, while the
     photograph marked data-enter-media settles from 1.05 (CSS). About 1.1 s, transform and opacity
     only. Adapted from the taste-skill motion layer (MIT, Leonxlnx). */
(() => {
  document.addEventListener('touchstart', () => {}, { passive: true });

  const html = document.documentElement;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.22, 1, .36, 1)';

  function maskWords(h1) {
    const own = document.createDocumentFragment();
    own.append(...h1.childNodes);
    const copy = own.cloneNode(true);
    const words = [];
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 1) return walk(n);
      if (n.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(part); return; }
        const w = document.createElement('span');
        const i = document.createElement('span');
        w.className = 'm-w'; i.className = 'm-w__in'; i.textContent = part;
        w.append(i); frag.append(w); words.push(w);
      });
      n.replaceWith(frag);
    });
    walk(copy);
    const labelled = h1.hasAttribute('aria-label');
    if (!labelled) h1.setAttribute('aria-label', own.textContent.replace(/\s+/g, ' ').trim());
    h1.append(copy);
    h1.querySelectorAll('.m-w').forEach((w) => w.setAttribute('aria-hidden', 'true'));
    const lines = [];
    let top = null;
    words.forEach((w) => {
      const t = w.getBoundingClientRect().top;
      if (top === null || Math.abs(t - top) > 3) { lines.push([]); top = t; }
      lines[lines.length - 1].push(w.firstChild);
    });
    return { lines, restore() { h1.replaceChildren(own); if (!labelled) h1.removeAttribute('aria-label'); } };
  }

  function enter() {
    const hero = document.querySelector('[data-enter]');
    if (!hero || hero.classList.contains('is-entering') || hero.classList.contains('is-entered')) return;
    const done = (still) => { if (still) hero.classList.add('is-still'); hero.classList.add('is-entered'); };
    if (!html.classList.contains('m-enter') || reduced() || hero.getBoundingClientRect().bottom < 0 || navigator.webdriver) return done(true);
    if (html.classList.contains('m-enter-done')) return setTimeout(done, 1150);
    const h1 = hero.querySelector('h1');
    if (!h1) return done(true);
    const steps = [...hero.querySelectorAll('[data-enter-text]')];
    const anims = [];
    let masks = null;
    let over = false;
    const finish = () => {
      if (over) return;
      over = true;
      anims.forEach((a) => { try { a.cancel(); } catch (_) { /* gone */ } });
      if (masks) masks.restore();
      hero.classList.remove('is-entering');
      done();
    };
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 250))]).then(() => {
      if (html.classList.contains('m-enter-done') && !hero.classList.contains('is-entering')) { over = true; return setTimeout(done, 1150); }
      masks = maskWords(h1);
      hero.classList.add('is-entering');
      const lines = masks.lines;
      const lineStep = Math.min(80, 240 / Math.max(1, lines.length - 1));
      lines.forEach((ws, k) => ws.forEach((w) => anims.push(w.animate(
        [{ transform: 'translateY(calc(100% + .2em))' }, { transform: 'none' }],
        { duration: 700, delay: 80 + k * lineStep, easing: EASE, fill: 'both' },
      ))));
      const after = 80 + (lines.length - 1) * lineStep + 220;
      steps.forEach((el, k) => {
        const above = !!(el.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING);
        const t = { duration: 520, delay: above ? 40 : after + Math.min(k, 6) * 60, easing: EASE, fill: 'both' };
        anims.push(el.animate([{ opacity: 0 }, { opacity: 1 }], t));
        anims.push(el.animate([{ transform: 'translateY(12px)' }, { transform: 'none' }], { ...t, composite: 'add' }));
      });
      anims.push({ finished: new Promise((r) => setTimeout(r, 1150)), cancel() {} });
      Promise.all(anims.map((a) => a.finished)).then(finish, finish);
    }).catch(finish);
    setTimeout(finish, 2400); // whatever stalls (a hidden tab), the hero stands after 2.4 s
  }

  const start = () => { try { enter(); } catch (_) { const h = document.querySelector('[data-enter]'); if (h) h.classList.add('is-entered'); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
