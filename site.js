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

  // section headings rise in
  if (!reduce) $$('.how h2, .packages h2, .faq h2, .contact h2, .services-list h2').forEach((h) =>
    gsap.from(h, { y: 50, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 90%' } }));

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
