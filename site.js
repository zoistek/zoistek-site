// Sound effects, generated in the browser (no audio files, ~1KB). Browsers only allow sound after the first click/tap.
(() => {
  let ctx = null, muted = false; // sound on by default; visitors can turn it off
  try { muted = localStorage.getItem('zMute') === '1'; } catch {}
  const unlock = () => { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } ctx?.resume?.(); };
  // phones only grant audio on a finished tap (touchend/click), desktops on mousedown/keydown: listen to all, keep trying until it runs
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((e) => addEventListener(e, unlock, { capture: true, passive: true }));
  // modern UI palette: soft attack, short glassy sines, a touch of filtering; master bus keeps it gentle
  let bus = null;
  const out = () => { if (!bus) { const comp = ctx.createDynamicsCompressor(), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180; bus = hp; hp.connect(comp).connect(ctx.destination); } return bus; };
  const ok = () => { if (muted || !ctx || ctx.state === 'closed') return false; if (ctx.state !== 'running') ctx.resume?.(); return true; }; // sounds queued while resuming play right after
  const note = (freq, at, dur, vol, glide = 1) => {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(freq, t); if (glide !== 1) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out()); o.start(t); o.stop(t + dur + 0.03);
  };
  const air = (dur, vol, from, to) => {
    const t = ctx.currentTime, b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = b; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(out()); n.start(t);
  };
  // app-style taps (think iOS keyboard / toggles): tiny filtered noise transients + a short muted body, no melody
  const burst = (dur, vol, type, freq, q = 0.7) => {
    const t = ctx.currentTime, b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = b; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
    n.connect(f).connect(g).connect(out()); n.start(t);
  };
  let lastTick = 0;
  window.zSound = {
    tick: () => { if (!ok()) return; const n = performance.now(); if (n - lastTick < 60) return; lastTick = n; burst(0.006, 0.05, 'highpass', 5000); },
    blip: () => { if (!ok()) return; burst(0.01, 0.09, 'bandpass', 1800, 1); note(420, 0, 0.035, 0.05); },
    click: () => { if (!ok()) return; burst(0.008, 0.14, 'bandpass', 2600, 1.2); note(640, 0, 0.025, 0.04); },
    whoosh: () => { if (!ok()) return; air(0.16, 0.018, 1400, 3200); },
  };
  document.addEventListener('click', (e) => { if (e.target.closest('a, button, summary, .btn') && !e.target.closest('.sound-toggle')) window.zSound.click(); });
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'sound-toggle';
  const show = () => { btn.textContent = muted ? '🔇' : '🔊'; btn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); btn.setAttribute('aria-pressed', String(!muted)); };
  btn.addEventListener('click', () => { muted = !muted; try { localStorage.setItem('zMute', muted ? '1' : '0'); } catch {} show(); if (!muted) { unlock(); setTimeout(() => window.zSound.blip(), 30); } });
  show();
  const add = () => document.body.appendChild(btn);
  document.body ? add() : addEventListener('DOMContentLoaded', add);
})();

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

  window.zHideLoader = () => {}; // no blocking loader any more; kept so the 3D scene's call is harmless

  // services: which of the five is active, from scroll position inside the tall section
  const svcs = $$('.svc'), mocks = $$('.mock');
  let lastSvc = -1;
  const setActive = (i) => {
    if (i !== lastSvc) { if (lastSvc !== -1) window.zSound?.blip(); lastSvc = i; }
    svcs.forEach((el, k) => el.classList.toggle('is-active', k === i));
    mocks.forEach((el, k) => el.classList.toggle('is-active', k === i));
  };
  const services = $('.services');
  if (services) {
    services.classList.add('ready'); // CSS hides inactive descriptions only from here on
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
    gsap.from('.hero h1 .line', { yPercent: 25, duration: 1, stagger: 0.1, ease: 'power4.out' }); // no fade: the headline must be visible on first paint
    gsap.from('.hero .actions, .hero-meta', { y: 20, opacity: 0, duration: 0.8, stagger: 0.1, delay: 0.2, ease: 'power3.out' });
  }

  if (!hasGsap) return;
  document.documentElement.classList.add('js');
  intro();
  gsap.registerPlugin(ScrollTrigger);

  // smooth scroll (skipped for reduced motion)
  if (!reduce && window.Lenis) {
    const lenis = new Lenis({ lerp: 0.09 });
    window.zLenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]:not(.skip)').forEach((a) => a.addEventListener('click', (e) => {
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
    const ws = $$('.w', words); let lastN = 0;
    ScrollTrigger.create({
      trigger: words, start: 'top 80%', end: 'bottom 45%', scrub: true,
      onUpdate: (s) => { const n = Math.round(s.progress * ws.length); if (n !== lastN) { window.zSound?.tick(); lastN = n; } ws.forEach((w, i) => (w.style.opacity = i < n ? 1 : '')); },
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

  // step player: auto-advances while visible; stops on hover, when a tab gets keyboard focus, or via Pause
  const player = $('.player');
  if (player) {
    const tabs = $$('.tab', player), panes = $$('.pane', player);
    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button'; pauseBtn.className = 'player-pause';
    // pause sits beside the tablist, not inside it (a tablist may only hold tabs)
    const tabList = $('.player-tabs', player), side = document.createElement('div');
    side.className = 'player-side'; tabList.before(side); side.append(tabList);
    if (!reduce) side.append(pauseBtn); // reduced motion: steps never auto-play, so no play button
    let cur = 0, visible = false, hovering = false, stopped = reduce;
    const sync = () => {
      player.classList.toggle('paused', !visible || hovering || stopped);
      pauseBtn.textContent = stopped ? 'Play steps' : 'Pause steps';
      pauseBtn.setAttribute('aria-pressed', String(stopped));
    };
    tabs.forEach((t, k) => {
      t.id = 'step-tab-' + k; panes[k].id = 'step-pane-' + k;
      t.setAttribute('aria-controls', panes[k].id); panes[k].setAttribute('aria-labelledby', t.id);
    });
    const go = (i) => {
      if ((i + tabs.length) % tabs.length !== cur) window.zSound?.whoosh();
      cur = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => { const on = k === cur; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
      panes.forEach((p, k) => { const on = k === cur; p.classList.toggle('is-on', on); p.toggleAttribute('inert', !on); p.setAttribute('aria-hidden', String(!on)); });
      // restart the progress bar on the active tab
      const bar = tabs[cur].querySelector('i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => go(i));
      t.querySelector('i').addEventListener('animationend', () => { if (!stopped) go(cur + 1); });
      t.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return;
        e.preventDefault(); go(i + d); tabs[cur].focus(); // move from the focused tab, not the auto-advanced one
      });
    });
    player.addEventListener('focusin', (e) => { if (e.target !== pauseBtn) { stopped = true; sync(); } });
    pauseBtn.addEventListener('click', () => { stopped = !stopped; sync(); });
    player.addEventListener('pointerenter', () => { hovering = true; sync(); });
    player.addEventListener('pointerleave', () => { hovering = false; sync(); });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(player);
    go(0); sync();
  }

  // FAQ: smooth open/close, one open at a time. A newer animation cancels the older one,
  // and only the latest close animation may set open = false.
  const ease = 'cubic-bezier(.2,.8,.2,1)';
  const animateFaq = (d, open) => {
    const a = d.querySelector('.ans');
    d._want = open;
    d._anim?.cancel();
    if (open) {
      d.open = true;
      d._anim = a.animate([{ height: '0px' }, { height: a.scrollHeight + 'px' }], { duration: 380, easing: ease });
    } else {
      const anim = a.animate([{ height: a.offsetHeight + 'px' }, { height: '0px' }], { duration: 300, easing: ease });
      d._anim = anim;
      anim.onfinish = () => { if (d._anim === anim) d.open = false; };
    }
  };
  $$('.faq details').forEach((d) => {
    d.querySelector('summary').addEventListener('click', (e) => {
      if (reduce || !d.animate) return;
      e.preventDefault();
      const want = !(d._want ?? d.open);
      if (want) $$('.faq details').forEach((o) => { if (o !== d && (o._want ?? o.open)) animateFaq(o, false); });
      animateFaq(d, want);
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
      el.addEventListener('input', () => {
        el.parentElement.classList.remove('bad');
        el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby');
      });
    });
    form.addEventListener('submit', (e) => {
      let first = null;
      checks.forEach(([id, ok]) => {
        const el = document.getElementById(id), bad = !ok(el.value);
        el.parentElement.classList.toggle('bad', bad);
        if (bad) { el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'e-' + id.slice(2)); }
        else { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); }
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
    const show = (text) => { toast.textContent = text; toast.classList.add('on'); clearTimeout(hide); hide = setTimeout(() => toast.classList.remove('on'), 3200); };
    const failed = () => show('Our email: ' + email); // clipboard blocked: show the address to copy by hand
    if (navigator.clipboard) navigator.clipboard.writeText(email).then(() => show('Email copied: ' + email), failed); else failed();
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
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal })
        .finally(() => clearTimeout(timer));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      location.href = 'thanks.html';
    } catch (err) {
      btn.disabled = false; label.textContent = 'Send message';
      // a timeout may still have arrived, so we say so instead of resending; the form keeps what they typed
      msg.innerHTML = err.name === 'AbortError'
        ? 'We couldn\'t confirm your message was sent. Please email <a href="mailto:info@zoistek.com">info@zoistek.com</a> to be sure.'
        : 'Sorry, that didn\'t send. Please try again or email <a href="mailto:info@zoistek.com">info@zoistek.com</a>.';
    }
  });
})();

// Chat widget loads on the first interaction, so it doesn't slow the first paint. Cookie notice shows once.
(() => {
  const evs = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown'];
  const go = () => {
    evs.forEach((e) => removeEventListener(e, go));
    const c = document.createElement('script');
    c.src = 'https://widgets.leadconnectorhq.com/loader.js';
    c.dataset.resourcesUrl = 'https://widgets.leadconnectorhq.com/chat-widget/loader.js';
    c.dataset.widgetId = '6ac9f2dbb17ff091c69a9a42';
    document.body.appendChild(c);
  };
  evs.forEach((e) => addEventListener(e, go, { once: true, passive: true }));

  let seen = false;
  try { seen = localStorage.getItem('zCookies') === '1'; } catch {}
  if (seen) return;
  const bar = document.createElement('div');
  bar.className = 'cookie';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Cookie notice');
  bar.innerHTML = '<p>We only use essential cookies. <a href="cookies.html">Cookie Policy</a></p><button type="button" class="btn btn-sm">OK</button>';
  bar.querySelector('button').addEventListener('click', () => { try { localStorage.setItem('zCookies', '1'); } catch {} bar.remove(); });
  document.body.appendChild(bar);
})();
