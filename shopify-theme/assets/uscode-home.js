/* US CODE: home page behaviour: videos and their pause control, sticky bar, tier dots, size guide, gifting ideas,
   memory preview, verify, and the two dealt moments (pinned chapters, picture develops; adapted from the
   taste-skill kit, MIT, Leonxlnx). */
(() => {
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function init(root) {
    if (!root || root.dataset.uhReady) return;
    root.dataset.uhReady = '1';

    // hero inset video: muted loop. Nothing downloads until it is on screen; no autoplay
    // for reduced motion or data saver (the poster stays).
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    root.querySelectorAll('[data-uh-autoplay]').forEach((v) => {
      v.muted = true;
      addPause(v);
      if (reduce() || saveData) { v.pause(); return; }
      const wanted = () => !v.dataset.uhUserPaused && !(v.closest('.uh-pc.is-live') && !v.closest('.uh-pc__visual.is-on'));
      if (!('IntersectionObserver' in window)) { if (wanted()) v.play().catch(() => {}); return; }
      new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting && wanted()) v.play().catch(() => {}); else v.pause(); });
      }, { rootMargin: '100px' }).observe(v);
    });

    // the hero's changing line: one phrase every 2.8 s, a pause button (WCAG 2.2.2), still under
    // reduced motion, stopped while the tab is hidden
    root.querySelectorAll('[data-uh-rot]').forEach((rot) => {
      const list = rot.querySelector('.uh-rot__list');
      const items = list ? [...list.children] : [];
      const btn = rot.querySelector('[data-uh-rot-pause]');
      if (items.length < 2 || reduce()) return;
      let i = 0; let paused = false; let timer = 0;
      const step = () => { i = (i + 1) % items.length; list.style.transform = `translateY(${-i * items[0].offsetHeight}px)`; };
      const run = () => { clearInterval(timer); if (!paused && !document.hidden) timer = setInterval(step, 2800); };
      const paint = () => {
        btn.setAttribute('aria-label', paused ? 'Play the changing line' : 'Pause the changing line');
        btn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
      };
      btn.hidden = false;
      btn.addEventListener('click', () => { paused = !paused; paint(); run(); });
      document.addEventListener('visibilitychange', run);
      paint(); run();
    });

    const pc = root.querySelector('[data-uh-chapters]');
    if (pc) chapters(pc);
    root.querySelectorAll('[data-uh-develop]').forEach(develop);

    // sticky bar once the hero buttons scroll away
    const sticky = root.querySelector('[data-uh-sticky]');
    const anchor = root.querySelector('[data-uh-sticky-anchor]');
    if (sticky && anchor) {
      let queued = false;
      const check = () => {
        queued = false;
        // up once the hero's buttons are gone, away again while the footer is on screen (it never covers the links)
        const foot = document.querySelector('.uscode-footer');
        const on = anchor.getBoundingClientRect().bottom < 0 && !(foot && foot.getBoundingClientRect().top < window.innerHeight);
        if (on === sticky.classList.contains('is-on')) return;
        sticky.classList.toggle('is-on', on);
        sticky.inert = !on;
      };
      window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(check); } }, { passive: true });
      check();
    }

    // tier carousel dots (phones)
    const track = root.querySelector('[data-uh-tiers]');
    if (track) {
      const cards = [...track.children];
      const dots = [...root.querySelectorAll('[data-uh-dot]')];
      const center = (i) => cards[i].offsetLeft - (track.clientWidth - cards[i].clientWidth) / 2;
      const paint = () => {
        const mid = track.scrollLeft + track.clientWidth / 2;
        let best = 0, d = Infinity;
        cards.forEach((c, i) => { const dd = Math.abs(c.offsetLeft + c.clientWidth / 2 - mid); if (dd < d) { d = dd; best = i; } });
        dots.forEach((b, i) => b.setAttribute('aria-current', String(i === best)));
      };
      dots.forEach((b, i) => b.addEventListener('click', () => track.scrollTo({ left: center(i), behavior: reduce() ? 'auto' : 'smooth' })));
      track.addEventListener('scroll', () => requestAnimationFrame(paint), { passive: true });
      const feat = cards.findIndex((c) => c.classList.contains('is-feat'));
      if (feat > 0 && track.scrollWidth > track.clientWidth) track.scrollLeft = center(feat);
      paint();
    }

    // size guide
    const guide = root.querySelector('[data-uh-guide]');
    if (guide) {
      root.querySelectorAll('[data-uh-guide-open]').forEach((b) => b.addEventListener('click', () => guide.showModal()));
      guide.querySelector('[data-uh-guide-close]').addEventListener('click', () => guide.close());
      guide.addEventListener('click', (e) => {
        const r = guide.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) guide.close();
      });
    }

    // gifting occasions
    const chips = [...root.querySelectorAll('[data-uh-occ]')];
    if (chips.length) {
      const lbl = root.querySelector('[data-uh-idea-label]');
      const txt = root.querySelector('[data-uh-idea-text]');
      chips.forEach((c) => c.addEventListener('click', () => {
        chips.forEach((o) => o.setAttribute('aria-pressed', String(o === c)));
        lbl.textContent = c.dataset.label;
        txt.textContent = c.dataset.idea;
      }));
    }

    // memory preview: play the video in place
    root.querySelectorAll('[data-uh-play]').forEach((btn) => btn.addEventListener('click', () => {
      const media = btn.closest('.uh-mp-media');
      const tpl = media.querySelector('template');
      if (!tpl) return;
      media.replaceChildren(tpl.content.cloneNode(true));
      const v = media.querySelector('video');
      if (v) { v.focus(); v.play().catch(() => {}); }
    }));

    // verify a piece: the form posts the number to the Verify page (a plain GET, works without JS);
    // on that page the lookup form finds the print's own page and opens it
    root.querySelectorAll('[data-uh-verify]').forEach((form) => {
      const input = form.querySelector('input');
      input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, '').slice(0, 3); });
      if (!form.hasAttribute('data-uh-lookup')) return;
      const status = form.parentElement.querySelector('[data-uh-lookup-status]');
      const base = form.dataset.base || '/pages/verify/';
      const suffix = form.dataset.suffix || '';
      const lookup = async (raw) => {
        const n = raw.replace(/\D/g, '').slice(0, 3).padStart(3, '0');
        status.textContent = `Checking ${n}…`;
        for (const handle of [n, n + suffix]) {
          try {
            const res = await fetch(base + handle, { method: 'HEAD', credentials: 'same-origin' });
            if (res.ok) { window.location.href = base + handle; return; }
          } catch (_) {}
        }
        status.textContent = `No piece numbered ${n} is on record. Check the number on your tag, or tap the chest logo.`;
      };
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!input.value) { input.focus(); return; }
        const url = new URL(window.location.href);
        url.searchParams.set('number', input.value);
        window.history.replaceState(window.history.state, '', url.toString());
        lookup(input.value);
      });
      const asked = new URLSearchParams(window.location.search).get('number');
      if (asked) { input.value = asked.replace(/\D/g, '').slice(0, 3); if (input.value) lookup(input.value); }
    });
  }

  // a muted looping video always carries its own pause control (WCAG 2.2.2); a pause the visitor
  // chose is kept when the video scrolls away and back
  const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12"/><rect x="9.5" y="2" width="3.5" height="12"/></svg>';
  const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>';
  function addPause(v) {
    const box = v.parentElement;
    if (!box || box.querySelector(':scope > .uh-vpause')) return;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'uh-vpause';
    const paint = () => { const p = v.paused; b.setAttribute('aria-label', p ? 'Play video' : 'Pause video'); b.innerHTML = p ? ICON_PLAY : ICON_PAUSE; };
    b.addEventListener('click', () => {
      if (v.paused) { delete v.dataset.uhUserPaused; v.play().catch(() => {}); } else { v.dataset.uhUserPaused = '1'; v.pause(); }
    });
    v.addEventListener('play', paint);
    v.addEventListener('pause', paint);
    paint();
    box.append(b);
  }

  // pinned chapters: from 1024px on a screen 640px or taller the section holds for one screen of
  // scroll (position: sticky; the page scrolls natively) while its steps open one at a time and their
  // pictures share one frame; otherwise, under reduced motion and without script, every step stands
  // with its picture
  function chapters(sec) {
    const steps = [...sec.querySelectorAll('.uh-pc__step')];
    const frame = sec.querySelector('.uh-pc__visuals');
    const figs = steps.map((st) => st.querySelector('.uh-pc__visual'));
    if (steps.length < 2 || !frame || figs.some((f) => !f)) return;
    steps.forEach((st) => {
      const p = st.querySelector('p');
      if (!p || p.querySelector(':scope > span')) return;
      const w = document.createElement('span');
      while (p.firstChild) w.append(p.firstChild);
      p.append(w);
    });
    let live = false; let k = -1; let raf = 0;
    const fits = () => !reduce() && window.matchMedia('(min-width: 1024px)').matches && window.innerHeight >= 640;
    const show = (i) => {
      if (i === k) return;
      k = i;
      steps.forEach((st, n) => st.classList.toggle('is-on', n === i));
      figs.forEach((f, n) => {
        f.classList.toggle('is-on', n === i);
        f.classList.toggle('is-past', n < i);
        const v = f.querySelector('video');
        if (!v) return;
        if (n === i && !v.dataset.uhUserPaused && !reduce()) v.play().catch(() => {}); else v.pause();
      });
    };
    const tick = () => {
      raf = 0;
      if (!live) return;
      const r = sec.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - window.innerHeight)));
      show(Math.min(steps.length - 1, Math.floor(p * steps.length)));
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const go = () => {
      if (live) return;
      live = true;
      sec.classList.add('is-live');
      figs.forEach((f) => frame.append(f));
      k = -1; show(0);
      window.addEventListener('scroll', req, { passive: true });
      req();
    };
    const rest = () => {
      if (!live) return;
      live = false;
      sec.classList.remove('is-live');
      window.removeEventListener('scroll', req);
      figs.forEach((f, n) => { steps[n].append(f); f.classList.remove('is-on', 'is-past'); });
      steps.forEach((st) => st.classList.remove('is-on'));
      k = -1;
    };
    const sync = () => (fits() ? go() : rest());
    sync();
    let t = 0;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(sync, 120); });
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', sync);
  }

  // picture develops (film look): armed just before it scrolls in, the photograph waits as a faint
  // grey print, then develops once, darks first, then colour, settling from a slight zoom (1.6 s).
  // Already on screen at load, under reduced motion or without an observer, it simply stands.
  function develop(frame) {
    const img = frame.querySelector('img');
    if (!img || reduce() || !('IntersectionObserver' in window)) return;
    const r = frame.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return;
    let ran = false;
    const run = () => {
      if (ran) return;
      ran = true;
      frame.classList.remove('is-armed');
      const a = img.animate([
        { filter: 'grayscale(1) contrast(.55) brightness(1.32)', transform: 'scale(1.06)' },
        { filter: 'grayscale(.8) contrast(.82) brightness(1.14)', offset: 0.3 },
        { filter: 'grayscale(.35) contrast(.95) brightness(1.04)', offset: 0.62 },
        { filter: 'grayscale(0) contrast(1) brightness(1)', transform: 'none' },
      ], { duration: 1600, easing: 'cubic-bezier(.3, .2, .3, 1)', fill: 'both' });
      const end = () => { frame.classList.add('is-done'); a.cancel(); };
      a.finished.then(end, end);
    };
    const near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { near.disconnect(); if (!ran) frame.classList.add('is-armed'); } }, { rootMargin: '0px 0px 25% 0px' });
    const seen = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { seen.disconnect(); run(); } }, { threshold: 0.25 });
    near.observe(frame);
    seen.observe(frame);
  }

  const boot = (scope = document) => scope.querySelectorAll('.uh').forEach(init);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => boot());
  else boot();
  document.addEventListener('shopify:section:load', (e) => boot(e.target));
})();
