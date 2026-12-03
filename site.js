// Page behaviour: smooth scroll, reveals, word highlight, pinned services, loader.
// Works without the 3D world; if GSAP fails to load, all content simply shows.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const y = $('#year'); if (y) y.textContent = new Date().getFullYear();

  // package buttons preselect the form's service
  $$('[data-service]').forEach((b) => b.addEventListener('click', () => {
    const s = $('#service'); if (s) s.value = b.dataset.service;
  }));

  // nav gets a backing once you leave the hero
  const nav = $('.nav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // loader: world.js calls zHideLoader when the first frame is drawn; fallback after 5s
  const loader = $('#loader'), pct = $('#loader-pct');
  let shown = 0, hidden = false;
  const tick = setInterval(() => { shown = Math.min(shown + Math.ceil((92 - shown) / 8), 92); if (pct) pct.textContent = shown + '%'; }, 80);
  window.zHideLoader = () => {
    if (hidden || !loader) return; hidden = true;
    clearInterval(tick); if (pct) pct.textContent = '100%';
    setTimeout(() => { loader.classList.add('done'); intro(); }, 250);
  };
  setTimeout(window.zHideLoader, 5000);
  if (!$('#world')) window.zHideLoader(); // pages without the 3D world

  // services: which of the five is active, from scroll position inside the tall section
  const svcs = $$('.svc'), mocks = $$('.mock');
  const setActive = (i) => {
    svcs.forEach((el, k) => el.classList.toggle('is-active', k === i));
    mocks.forEach((el, k) => el.classList.toggle('is-active', k === i));
  };
  const services = $('.services');
  if (services) {
    let last = -1;
    const update = () => {
      const r = services.getBoundingClientRect();
      const p = Math.min(Math.max(-r.top / (r.height - innerHeight), 0), 0.9999);
      const i = Math.floor(p * svcs.length);
      if (i !== last) { last = i; setActive(i); }
    };
    addEventListener('scroll', update, { passive: true }); update();
  }

  function intro() {
    if (!hasGsap || reduce) return;
    gsap.from('.hero h1 .line', { yPercent: 60, opacity: 0, duration: 1.2, stagger: 0.12, ease: 'power4.out' });
    gsap.from('.hero .lead, .hero .actions, .hero-meta', { y: 24, opacity: 0, duration: 1, stagger: 0.1, delay: 0.35, ease: 'power3.out' });
  }

  if (!hasGsap) return;
  document.documentElement.classList.add('js');
  gsap.registerPlugin(ScrollTrigger);

  // smooth scroll (skipped for reduced motion)
  if (!reduce && window.Lenis) {
    const lenis = new Lenis({ lerp: 0.09 });
    window.zLenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const t = $(a.getAttribute('href'));
      if (t) { e.preventDefault(); lenis.scrollTo(t, { offset: a.getAttribute('href') === '#top' ? 0 : -20 }); }
    }));
  }

  // reveals: each group staggers in once
  ScrollTrigger.batch('.reveal', {
    start: 'top 88%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: reduce ? 0 : 1, stagger: 0.09, ease: 'power3.out' }),
  });

  // section headings rise word by word out of a mask
  if (!reduce) $$('.how h2, .packages h2, .faq h2, .contact h2, .services-list h2').forEach((h) => {
    const wrap = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) return frag.append(t);
          const o = document.createElement('span'); o.className = 'wd';
          const i = document.createElement('span'); i.textContent = t; o.append(i); frag.append(o);
        });
        n.replaceWith(frag);
      } else wrap(n);
    });
    wrap(h); h.classList.add('rise');
    gsap.from($$('.wd > span', h), { yPercent: 110, duration: 1, stagger: 0.08, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 88%' } });
  });

  // statement: words light up as you scroll through it
  const words = $('.words');
  if (words && !reduce) {
    const split = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) frag.append(t);
          else { const s = document.createElement('span'); s.className = 'w'; s.textContent = t; frag.append(s); }
        });
        n.replaceWith(frag);
      } else split(n);
    });
    split(words);
    const ws = $$('.w', words);
    ScrollTrigger.create({
      trigger: words, start: 'top 80%', end: 'bottom 45%', scrub: true,
      onUpdate: (s) => { const n = Math.round(s.progress * ws.length); ws.forEach((w, i) => (w.style.opacity = i < n ? 1 : '')); },
    });
  }

  // hero copy drifts up and fades as the camera starts to move
  if (!reduce) gsap.to('.hero-copy', { y: -120, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
})();

// Interactions (own code, Bencho-style): magnetic headline, step player, FAQ accordion, price count-up, form checks.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // magnetic headline: letters lean toward the cursor
  const mag = $('.magnetic');
  if (mag && fine && !reduce) {
    const split = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        [...n.textContent].forEach((ch) => {
          if (ch === ' ') return frag.append(' ');
          const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; frag.append(s);
        });
        n.replaceWith(frag);
      } else split(n);
    });
    split(mag);
    mag.setAttribute('aria-label', 'More leads. More sales.');
    const chars = $$('.ch', mag);
    let mx = -9999, my = -9999, queued = false;
    const run = () => {
      queued = false;
      chars.forEach((c) => {
        const r = c.getBoundingClientRect();
        const dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy), R = 180;
        if (d < R) {
          const f = (1 - d / R) * 0.22;
          c.style.transform = `translate(${dx * f}px, ${dy * f}px) rotate(${dx * f * 0.15}deg)`;
        } else c.style.transform = '';
      });
    };
    const hero = $('.hero');
    hero.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; if (!queued) { queued = true; requestAnimationFrame(run); } });
    hero.addEventListener('pointerleave', () => { mx = my = -9999; requestAnimationFrame(run); });
  }

  // step player: auto-advances while on screen, pauses on hover, click to jump
  const player = $('.player');
  if (player) {
    const tabs = $$('.tab', player), panes = $$('.pane', player);
    let cur = 0;
    const go = (i) => {
      cur = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => { t.classList.toggle('is-on', k === cur); t.setAttribute('aria-selected', k === cur); });
      panes.forEach((p, k) => p.classList.toggle('is-on', k === cur));
      // restart the bar animation on the active tab
      const bar = tabs[cur].querySelector('i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => go(i));
      t.querySelector('i').addEventListener('animationend', () => { if (!reduce) go(cur + 1); });
      t.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(cur + 1); tabs[cur].focus(); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(cur - 1); tabs[cur].focus(); }
      });
    });
    player.addEventListener('pointerenter', () => player.classList.add('paused'));
    player.addEventListener('pointerleave', () => player.classList.remove('paused'));
    if (reduce) player.classList.add('paused');
    else new IntersectionObserver(([e]) => player.classList.toggle('paused', !e.isIntersecting)).observe(player);
  }

  // FAQ: smooth open/close, one open at a time
  $$('.faq details').forEach((d) => {
    const s = d.querySelector('summary'), a = d.querySelector('.ans');
    s.addEventListener('click', (e) => {
      if (reduce || !a.animate) return;
      e.preventDefault();
      const close = (el) => {
        const ans = el.querySelector('.ans');
        ans.animate([{ height: ans.offsetHeight + 'px' }, { height: '0px' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => { el.open = false; };
      };
      if (d.open) return close(d);
      $$('.faq details[open]').forEach(close);
      d.open = true;
      a.animate([{ height: '0px' }, { height: a.offsetHeight + 'px' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  });

  // prices count up when the cards come into view
  const counts = $$('.count');
  if (counts.length && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const el = e.target, to = +el.dataset.to, t0 = performance.now(), dur = 1400;
      const step = (now) => {
        const p = Math.min((now - t0) / dur, 1), v = Math.round(to * (1 - Math.pow(1 - p, 4)));
        el.textContent = v.toLocaleString('en-GB');
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }), { threshold: 0.6 });
    counts.forEach((c) => io.observe(c));
  }

  // contact form: friendly inline errors before it is sent
  const form = $('.contact form');
  if (form) {
    const checks = [['f-name', (v) => v.trim().length > 1], ['f-email', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())], ['f-msg', (v) => v.trim().length > 4]];
    checks.forEach(([id]) => {
      const el = document.getElementById(id);
      el.setAttribute('aria-describedby', 'e-' + id.slice(2));
      el.addEventListener('input', () => el.parentElement.classList.remove('bad'));
    });
    form.addEventListener('submit', (e) => {
      let first = null;
      checks.forEach(([id, ok]) => {
        const el = document.getElementById(id), bad = !ok(el.value);
        el.parentElement.classList.toggle('bad', bad);
        el.setAttribute('aria-invalid', bad);
        if (bad && !first) first = el;
      });
      if (first) { e.preventDefault(); first.focus(); }
    });
  }
})();

// Email links: still open the mail app, but also copy the address and confirm,
// because many PCs have no mail app set up and the click would otherwise do nothing.
(() => {
  const toast = document.createElement('div');
  toast.className = 'toast'; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite');
  document.body.append(toast);
  let hide;
  document.querySelectorAll('a[href^="mailto:"]').forEach((a) => a.addEventListener('click', () => {
    const email = a.getAttribute('href').slice(7).split('?')[0];
    const done = () => {
      toast.textContent = 'Email copied: ' + email;
      toast.classList.add('on'); clearTimeout(hide);
      hide = setTimeout(() => toast.classList.remove('on'), 2600);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(email).then(done, done); else done();
  }));
})();

// Contact form → GoHighLevel inbound webhook. A GHL workflow then creates/updates the contact
// and emails the team. Runs after the validation handler above, which cancels bad submissions.
(() => {
  const form = document.querySelector('.contact form');
  const url = form && form.dataset.webhook;
  if (!url) return;
  const msg = document.createElement('p');
  msg.className = 'form-msg'; msg.setAttribute('role', 'alert');
  form.append(msg);
  form.addEventListener('submit', async (e) => {
    if (e.defaultPrevented) return; // failed validation
    e.preventDefault();
    if (form.website.value) { location.href = 'thanks.html'; return; } // honeypot: bots get a fake success
    const btn = form.querySelector('button[type="submit"]'), label = btn.querySelector('span') || btn;
    const f = Object.fromEntries(new FormData(form));
    const name = f.name.trim(), [first, ...rest] = name.split(/\s+/);
    const body = {
      first_name: first, last_name: rest.join(' '), full_name: name,
      email: f.email.trim(), service: f.service, message: f.message.trim(),
      source: 'zoistek.com website form', page: location.href, submitted_at: new Date().toISOString(),
    };
    btn.disabled = true; label.textContent = 'Sending…'; msg.textContent = '';
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      location.href = 'thanks.html';
    } catch {
      btn.disabled = false; label.textContent = 'Send message';
      msg.innerHTML = 'Sorry, that didn\'t send. Please try again or email <a href="mailto:info@zoistek.com">info@zoistek.com</a>.';
    }
  });
})();
