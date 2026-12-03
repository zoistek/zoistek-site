// The scene behind the page: a sleek black-and-green robot at a desk, building client work on its monitor.
// The monitor's screen changes with the section you're on (website → funnel → app → social → ads → launched),
// the camera moves between shots, and at the contact section the robot swivels round and waves.
// Source of the inline module in index.html (inlined so the page also works when opened straight from disk).
// three.js is loaded lazily (see boot below) so the page paints and becomes usable first.
let THREE, RoomEnvironment, RoundedBoxGeometry;

const canvas = document.getElementById('world');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 760;
const GREEN = 0x00a025;

let renderer;
async function boot() {
  try {
    [THREE, { RoomEnvironment }, { RoundedBoxGeometry }] = await Promise.all([
      import('three'),
      import('three/addons/environments/RoomEnvironment.js'),
      import('three/addons/geometries/RoundedBoxGeometry.js'),
    ]);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  } catch {
    canvas.remove(); // offline, blocked CDN or no WebGL: the page works without the scene
    return;
  }
  init();
}
// Skip the scene for visitors who asked to save data; otherwise start it once the page has loaded and the browser is idle.
if (!navigator.connection?.saveData) {
  // Start the scene on the first scroll, touch, mouse move or key press, so the page itself loads and responds first.
  const evs = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'scroll', 'keydown'];
  const go = () => { evs.forEach((e) => removeEventListener(e, go)); boot(); };
  evs.forEach((e) => addEventListener(e, go, { once: true, passive: true }));
} else canvas.remove();

function init() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.5));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(0x000000, 9, 26);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  const camera = new THREE.PerspectiveCamera(small ? 46 : 34, 1, 0.1, 100);

  // ---------- materials ----------
  const shell = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0c, metalness: 0.6, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.4, roughness: 0.55 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x020202, metalness: 0.2, roughness: 0.04, clearcoat: 1 });
  const glow = new THREE.MeshStandardMaterial({ color: GREEN, emissive: 0x1bdc4d, emissiveIntensity: 2.2, toneMapped: false });
  const glowSoft = new THREE.MeshStandardMaterial({ color: GREEN, emissive: GREEN, emissiveIntensity: 0.6 });

  const RB = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 4, r);
  const add = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ---------- room ----------
  const floor = add(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x040404, roughness: 0.85 }), scene);
  floor.rotation.x = -Math.PI / 2;
  const grid = new THREE.GridHelper(80, 80, GREEN, GREEN);
  grid.material.transparent = true; grid.material.opacity = 0.1; grid.position.y = 0.003;
  scene.add(grid);

  // ---------- desk, monitor, keyboard ----------
  add(RB(3.2, 0.07, 1.25, 0.03), shell, scene, 0, 1.06, -1.0);
  add(RB(0.06, 1.03, 1.1, 0.02), dark, scene, -1.5, 0.52, -1.0);
  add(RB(0.06, 1.03, 1.1, 0.02), dark, scene, 1.5, 0.52, -1.0);
  add(RB(2.9, 0.02, 0.02, 0.01), glow, scene, 0, 1.03, -0.38); // glowing desk edge

  const monitor = new THREE.Group();
  monitor.position.set(0, 1.86, -1.42);
  monitor.rotation.y = 0.4; // angled toward the camera side so the screen reads well
  scene.add(monitor);
  add(RB(1.96, 1.16, 0.06, 0.035), shell, monitor);
  add(RB(0.07, 0.5, 0.05, 0.02), dark, monitor, 0, -0.6, -0.06);
  add(RB(0.55, 0.025, 0.32, 0.012), shell, monitor, 0, -0.79, 0);

  const sc = document.createElement('canvas');
  sc.width = 1024; sc.height = 600;
  const ctx = sc.getContext('2d');
  const screenTex = new THREE.CanvasTexture(sc);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.09), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
  screen.position.z = 0.032;
  monitor.add(screen);
  const screenLight = new THREE.PointLight(0x7dffa4, 5, 4.5);
  screenLight.position.set(0, 1.85, -1.0);
  scene.add(screenLight);

  add(RB(0.92, 0.035, 0.3, 0.015), shell, scene, 0, 1.11, -0.6);
  const keys = add(new THREE.PlaneGeometry(0.84, 0.23), glowSoft, scene, 0, 1.13, -0.6);
  keys.rotation.x = -Math.PI / 2;
  add(RB(0.2, 0.012, 0.38, 0.02), shell, scene, 1.0, 1.1, -0.75).rotation.y = 0.35; // phone on the desk
  const phoneGlow = add(new THREE.PlaneGeometry(0.17, 0.34), glowSoft, scene, 1.0, 1.108, -0.75);
  phoneGlow.rotation.set(-Math.PI / 2, 0, 0.35);

  // ---------- chair + robot, swivel together ----------
  const swivel = new THREE.Group();
  swivel.position.set(0, 0, 0.25);
  scene.add(swivel);
  add(RB(0.78, 0.1, 0.72, 0.05), dark, swivel, 0, 0.62, 0);
  const back = add(RB(0.74, 0.95, 0.08, 0.04), dark, swivel, 0, 1.18, 0.38);
  back.rotation.x = -0.12;
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12), shell, swivel, 0, 0.33, 0);
  for (let i = 0; i < 5; i++) {
    const leg = add(RB(0.42, 0.04, 0.06, 0.02), shell, swivel, 0, 0.07, 0);
    leg.rotation.y = (i / 5) * Math.PI * 2;
    leg.translateX(0.2);
  }

  const bot = new THREE.Group();
  swivel.add(bot);
  // legs (sitting)
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.09, 0.36, 6, 12), shell, bot, s * 0.17, 0.78, -0.2).rotation.x = Math.PI / 2;
    add(new THREE.CapsuleGeometry(0.08, 0.42, 6, 12), shell, bot, s * 0.17, 0.42, -0.45);
    add(RB(0.16, 0.08, 0.26, 0.03), dark, bot, s * 0.17, 0.08, -0.52);
    add(new THREE.TorusGeometry(0.085, 0.012, 8, 24), glow, bot, s * 0.17, 0.78, -0.42);
  }
  add(RB(0.6, 0.22, 0.44, 0.08), shell, bot, 0, 0.78, 0.0);
  // torso
  add(RB(0.8, 0.86, 0.5, 0.14), shell, bot, 0, 1.33, 0.02);
  add(RB(0.3, 0.035, 0.02, 0.01), glow, bot, 0, 1.52, -0.235);
  add(new THREE.CircleGeometry(0.05, 24), glow, bot, 0, 1.4, -0.236).rotation.y = Math.PI;
  for (const s of [-1, 1]) add(RB(0.025, 0.55, 0.02, 0.01), glow, bot, s * 0.12, 1.33, 0.272); // spine lights
  add(new THREE.CylinderGeometry(0.08, 0.1, 0.16, 16), dark, bot, 0, 1.84, 0.02);
  // head
  const head = new THREE.Group();
  head.position.set(0, 1.92, 0.02);
  bot.add(head);
  add(RB(0.64, 0.5, 0.54, 0.16), shell, head, 0, 0.25, 0);
  add(RB(0.56, 0.21, 0.05, 0.07), glass, head, 0, 0.27, -0.26);
  const eyes = [-1, 1].map((s) => add(RB(0.13, 0.05, 0.02, 0.02), glow, head, s * 0.12, 0.27, -0.29));
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 20), dark, head, s * 0.34, 0.25, 0).rotation.z = Math.PI / 2;
    add(new THREE.TorusGeometry(0.07, 0.012, 8, 24), glow, head, s * 0.37, 0.25, 0).rotation.y = Math.PI / 2;
  }
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), dark, head, 0.16, 0.6, 0.05);
  const tip = add(new THREE.SphereGeometry(0.035, 16, 16), glow, head, 0.16, 0.72, 0.05);

  // arms: shoulder pivot → elbow pivot → hand
  const arms = [-1, 1].map((s) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.5, 1.66, 0.02);
    bot.add(shoulder);
    add(new THREE.SphereGeometry(0.13, 20, 20), shell, shoulder);
    add(new THREE.TorusGeometry(0.1, 0.013, 8, 24), glow, shoulder).rotation.y = Math.PI / 2;
    add(new THREE.CapsuleGeometry(0.07, 0.28, 6, 12), shell, shoulder, 0, -0.22, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.43;
    shoulder.add(elbow);
    add(new THREE.SphereGeometry(0.085, 16, 16), dark, elbow);
    add(new THREE.CapsuleGeometry(0.06, 0.26, 6, 12), shell, elbow, 0, -0.2, 0);
    add(RB(0.13, 0.15, 0.07, 0.03), dark, elbow, 0, -0.42, 0);
    add(RB(0.1, 0.02, 0.075, 0.008), glow, elbow, 0, -0.5, 0);
    return { s, shoulder, elbow };
  });

  // data motes drifting up
  const MOTES = small ? 160 : 360;
  const mp = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i++) mp.set([(Math.random() - 0.5) * 16, Math.random() * 6, (Math.random() - 0.5) * 14 - 2], i * 3);
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  scene.add(new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0x29e05a, size: 0.025, transparent: true, opacity: 0.6, depthWrite: false })));

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0x000000, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 1, far: 20 });
  scene.add(key);
  const rim = new THREE.PointLight(GREEN, 22, 9);
  rim.position.set(-2.5, 2.8, 2.5);
  scene.add(rim);
  const rim2 = new THREE.PointLight(0x7dffa4, 10, 8);
  rim2.position.set(2.8, 1.2, -2.5);
  scene.add(rim2);

  // ---------- the screen: what the robot is building ----------
  const W = 1024, H = 600;
  const HEAD = '"Clash Display", "Work Sans", sans-serif', BODY = '"Work Sans", sans-serif';
  const C = { bg: '#0a0a0a', panel: '#151515', line: '#232323', ink: '#ffffff', muted: '#8a8a8a', g: '#00A025', g2: '#2fe063' };
  const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
  const ease = (x) => 1 - Math.pow(1 - clamp01(x), 3);
  const rr = (x, y, w, h, r, fill) => { if (w <= 0 || h <= 0) return; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); };
  const txt = (s, x, y, size, color, weight = 500, font = BODY, align = 'left') => {
    ctx.font = `${weight} ${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(s, x, y); ctx.textAlign = 'left';
  };
  const chrome = (title) => {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#121212'; ctx.fillRect(0, 0, W, 46);
    ['#333', '#333', '#333'].forEach((c, i) => { ctx.beginPath(); ctx.arc(26 + i * 22, 23, 7, 0, 7); ctx.fillStyle = c; ctx.fill(); });
    rr(110, 11, 420, 24, 12, '#1b1b1b');
    txt(title, 128, 29, 15, C.muted);
  };
  const count = (to, t, dur = 1.4) => Math.round(to * ease(t / dur));

  const screens = {
    web(t) {
      chrome('yourbusiness.co.uk');
      const a = ease(t / 0.4);
      ctx.globalAlpha = a;
      txt('Your brand', 50, 98, 26, C.ink, 600, HEAD);
      [0, 1, 2].forEach((i) => rr(560 + i * 90, 86, 64, 8, 4, '#2a2a2a'));
      rr(850, 72, 124, 38, 19, C.g); txt('Book now', 912, 97, 16, '#000', 600, BODY, 'center');
      ctx.globalAlpha = 1;
      const head = 'Your best offer, said clearly.';
      const n = Math.floor(clamp01((t - 0.4) / 1.5) * head.length);
      const l1 = head.slice(0, Math.min(n, 17)), l2 = n > 17 ? head.slice(17, n) : '';
      txt(l1, 50, 200, 50, C.ink, 600, HEAD);
      txt(l2, 50, 258, 50, C.ink, 600, HEAD);
      if (t < 2.2 && Math.floor(t * 3) % 2 === 0) {
        ctx.font = `600 50px ${HEAD}`;
        const cx = 50 + ctx.measureText(n > 17 ? l2 : l1).width + 4;
        rr(cx, n > 17 ? 220 : 162, 4, 46, 1, C.g2);
      }
      rr(50, 292, 380 * ease((t - 1.9) / 0.5), 12, 6, '#2a2a2a');
      rr(50, 314, 260 * ease((t - 2.0) / 0.5), 12, 6, '#2a2a2a');
      if (t > 2.3) { const p = ease((t - 2.3) / 0.35); rr(50, 350, 180 * p, 50, 25, C.g); if (p > 0.9) txt('Get a quote', 140, 382, 18, '#000', 600, BODY, 'center'); }
      if (t > 2.6) {
        ctx.globalAlpha = ease((t - 2.6) / 0.6);
        const gr = ctx.createRadialGradient(840, 180, 10, 760, 260, 260);
        gr.addColorStop(0, '#19a83a'); gr.addColorStop(1, '#03200a');
        rr(560, 150, 414, 260, 18, gr);
        ctx.globalAlpha = 1;
      }
      [0, 1, 2].forEach((i) => { const p = ease((t - 3 - i * 0.15) / 0.5); if (p > 0) { ctx.globalAlpha = p; rr(50 + i * 312, 450 + (1 - p) * 30, 290, 110, 14, C.panel); ctx.globalAlpha = 1; } });
      if (t > 4) { rr(870, 12, 130, 22, 11, 'rgba(0,160,37,.18)'); txt('● Live', 935, 28, 14, C.g2, 600, BODY, 'center'); }
    },
    funnel(t) {
      chrome('Funnel · yourbusiness.co.uk');
      txt('Funnel overview', 50, 108, 34, C.ink, 600, HEAD);
      txt('Last 30 days', 974, 108, 16, C.muted, 400, BODY, 'right');
      [['Landing page', 2480, 1], ['Lead form', 612, 0.58], ['Call booked', 148, 0.3], ['Became client', 39, 0.14]].forEach(([l, v, w], i) => {
        const y = 175 + i * 88, p = ease((t - 0.3 - i * 0.25) / 0.9);
        txt(l, 50, y + 8, 20, C.muted);
        rr(250, y - 22, 600, 44, 10, '#171717');
        rr(250, y - 22, 600 * w * p, 44, 10, C.g);
        txt(Math.round(v * p).toLocaleString('en-GB'), 974, y + 9, 24, C.ink, 600, BODY, 'right');
      });
      if (t > 2.2) {
        const p = ease((t - 2.2) / 0.5);
        rr(620 + (1 - p) * 420, 520, 354, 54, 27, '#1c1c1c');
        ctx.beginPath(); ctx.arc(652 + (1 - p) * 420, 547, 8, 0, 7); ctx.fillStyle = C.g2; ctx.fill();
        txt('New lead · Sarah K.', 672 + (1 - p) * 420, 554, 18, C.ink, 500);
      }
    },
    app(t) {
      chrome('app.yourproduct.com');
      ctx.fillStyle = '#0e0e0e'; ctx.fillRect(0, 46, 90, H - 46);
      txt('Z', 45, 100, 36, C.g, 700, HEAD, 'center');
      [0, 1, 2, 3].forEach((i) => rr(30, 140 + i * 58, 30, 30, 8, i === 0 ? C.g : '#222'));
      txt('Dashboard', 120, 104, 30, C.ink, 600, HEAD);
      [['Monthly revenue', '£', 12400, '+18%'], ['Active users', '', 1284, '+9%'], ['New signups', '', 312, '+24%']].forEach(([l, pre, v, d], i) => {
        const x = 120 + i * 290;
        rr(x, 128, 270, 120, 14, C.panel);
        txt(l, x + 20, 162, 16, C.muted);
        txt(pre + count(v, t - 0.2).toLocaleString('en-GB'), x + 20, 210, 34, C.ink, 600, HEAD);
        txt(d, x + 20, 236, 15, C.g2, 600);
      });
      rr(120, 268, 850, 300, 14, '#111');
      const pts = [0.8, 0.72, 0.74, 0.6, 0.62, 0.48, 0.5, 0.36, 0.3, 0.22, 0.12];
      const p = ease((t - 0.5) / 1.8) * (pts.length - 1);
      ctx.beginPath();
      for (let i = 0; i <= p; i++) { const x = 150 + (i / (pts.length - 1)) * 790, y = 290 + pts[i] * 250; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      const i0 = Math.floor(p), f = p - i0;
      if (i0 < pts.length - 1) ctx.lineTo(150 + ((i0 + f) / (pts.length - 1)) * 790, 290 + (pts[i0] + (pts[i0 + 1] - pts[i0]) * f) * 250);
      ctx.strokeStyle = C.g2; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke();
    },
    social(t) {
      chrome('Instagram · @yourbrand');
      ctx.beginPath(); ctx.arc(95, 120, 38, 0, 7); ctx.fillStyle = C.g; ctx.fill();
      ctx.beginPath(); ctx.arc(95, 120, 46, 0, 7); ctx.strokeStyle = C.g2; ctx.lineWidth = 3; ctx.stroke();
      txt('yourbrand', 158, 115, 24, C.ink, 600);
      txt('8 posts this month', 158, 142, 16, C.muted);
      const cols = [C.g, '#161616', '#0b3d16', '#161616', C.g, '#161616', '#0b3d16', '#161616', C.g];
      cols.forEach((c, i) => {
        const p = ease((t - 0.3 - i * 0.12) / 0.4);
        if (p <= 0) return;
        const s = 124 * p, x = 50 + (i % 3) * 134 + (124 - s) / 2, y = 190 + Math.floor(i / 3) * 134 + (124 - s) / 2;
        rr(x, y, s, s, 10, c);
      });
      const q = ease((t - 1) / 0.6);
      ctx.globalAlpha = q;
      rr(500, 90, 474, 470, 20, C.panel);
      rr(524, 114, 426, 300, 14, C.g);
      txt('New offer', 548, 330, 48, '#000', 600, HEAD);
      txt('this Friday', 548, 384, 48, '#000', 600, HEAD);
      txt('♥ ' + count(1240, t - 1.2, 2).toLocaleString('en-GB'), 524, 460, 26, C.ink, 600);
      rr(524, 492, 246, 40, 20, '#1f1f1f'); txt('Scheduled · Fri 18:00', 647, 518, 16, C.muted, 500, BODY, 'center');
      ctx.globalAlpha = 1;
    },
    ads(t) {
      chrome('Ads Manager · Meta');
      txt('Campaigns', 50, 108, 34, C.ink, 600, HEAD);
      ['Campaign', 'Spend', 'Leads', 'Cost / lead'].forEach((h, i) => txt(h, [50, 470, 640, 800][i], 158, 16, C.muted));
      [['Spring offer', '£640', '92', '£6.96', true], ['Retargeting', '£210', '41', '£5.12', true], ['Lookalike', '£380', '37', '£10.27', false]].forEach((r, i) => {
        const p = ease((t - 0.3 - i * 0.3) / 0.5);
        if (p <= 0) return;
        ctx.globalAlpha = p;
        const y = 210 + i * 62;
        rr(40, y - 34, 944, 52, 10, i % 2 ? 'transparent' : '#121212');
        txt(r[0], 50, y, 20, C.ink); txt(r[1], 470, y, 20, C.ink); txt(r[2], 640, y, 20, C.ink);
        txt(r[3], 800, y, 20, r[4] ? C.g2 : C.ink, 600);
        ctx.globalAlpha = 1;
      });
      txt('ROAS', 50, 450, 20, C.muted);
      txt((1 + 3.2 * ease((t - 1.2) / 1.6)).toFixed(1) + '×', 50, 545, 96, C.g2, 700, HEAD);
      txt('Leads this month', 520, 450, 20, C.muted);
      txt(String(count(170, t - 1.2, 1.6)), 520, 545, 96, C.ink, 700, HEAD);
    },
    launch(t) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      const p = ease(t / 1);
      ctx.beginPath(); ctx.arc(512, 220, 92, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.strokeStyle = C.g2; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();
      const q = ease((t - 0.8) / 0.5);
      if (q > 0) {
        ctx.beginPath(); ctx.moveTo(468, 222); ctx.lineTo(500, 254); ctx.lineTo(500 + 60 * q, 254 - 60 * q);
        ctx.stroke();
      }
      txt('Live.', 512, 400, 72, C.ink, 700, HEAD, 'center');
      txt('yourbusiness.co.uk', 512, 444, 22, C.muted, 400, BODY, 'center');
      if (t > 1.6) {
        rr(362, 480, 300, 52, 26, 'rgba(0,160,37,.16)');
        txt('New leads today: ' + Math.min(Math.floor((t - 1.6) * 1.4) + 1, 24), 512, 514, 20, C.g2, 600, BODY, 'center');
      }
    },
  };
  const cycle = ['web', 'funnel', 'app', 'social', 'ads'];

  // ---------- which screen + camera shot for each section ----------
  const D = (px, py, pz, lx, ly, lz) => ({ pos: new THREE.Vector3(px, py, pz), look: new THREE.Vector3(lx, ly, lz) });
  const shotsWide = {
    top: D(5.4, 3.0, 5.6, -2.9, 1.25, -0.4),
    about: D(7.5, 3.6, 6.5, -4.2, 1.2, -0.6),
    services: D(3.4, 2.05, 0.15, -1.4, 1.86, -1.3),
    how: D(3.8, 4.2, -3.2, -1.6, 1.0, -0.2), // front-right, high: same side as services so the camera never passes through the robot
    packages: D(3.4, 6.2, 3.6, -1.4, 0.8, -0.8),
    faq: D(5.2, 2.4, -2.4, -1.2, 1.4, -0.4),
    contact: D(0, 2.4, 8.4, 0, 1.6, 0),
  };
  const shotsSmall = {
    top: D(3.8, 3.8, 7.0, 0, -0.3, -0.5), // phone: robot sits between the menu and the headline
    about: D(5.6, 3.4, 2.2, 0, 2.6, -0.6),
    services: D(3.4, 2.8, 5.6, 0, -0.4, -0.6),
    how: D(-4.4, 3.2, 4.4, 0, -0.2, -0.5),
    packages: D(3.6, 7.4, 4.4, 0, 3.4, -0.8),
    faq: D(5.4, 3.0, -3.2, 0, 3.0, -0.5),
    contact: D(0, 2.6, 9.0, 0, -0.4, 0),
  };
  const shots = small ? shotsSmall : shotsWide;
  const sections = ['top', 'about', 'services', 'how', 'packages', 'faq', 'contact'].map((id) => document.getElementById(id)).filter(Boolean);
  let keysY = [];
  const layout = () => {
    // a shot is fully reached when its section's top hits ~35% of the screen; services holds its shot while pinned
    keysY = [];
    sections.forEach((el) => {
      const top = el.getBoundingClientRect().top + scrollY - innerHeight * 0.35;
      keysY.push({ id: el.id, y: Math.max(top, 0) });
      if (el.id === 'services') keysY.push({ id: 'services', y: top + el.offsetHeight - innerHeight * 0.9 });
    });
  };
  const smooth = (x) => x * x * (3 - 2 * x);
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const shotAt = (y, outPos, outLook) => {
    let i = 0;
    while (i < keysY.length - 1 && y >= keysY[i + 1].y) i++;
    const a = keysY[i], b = keysY[Math.min(i + 1, keysY.length - 1)];
    const f = b.y > a.y ? smooth(clamp01((y - a.y) / (b.y - a.y))) : 0;
    outPos.lerpVectors(shots[a.id].pos, shots[b.id].pos, f);
    outLook.lerpVectors(shots[a.id].look, shots[b.id].look, f);
  };
  const sectionNow = () => {
    const mid = innerHeight * 0.5;
    for (const el of sections) { const r = el.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) return el.id; }
    return scrollY < 10 ? 'top' : 'contact';
  };
  const modeFor = (id, t) => {
    if (id === 'services') { const a = document.querySelector('.svc.is-active'); return cycle[a ? +a.dataset.i : 0]; }
    return { top: 'web', about: 'web', how: cycle[Math.floor(t / 3.4) % cycle.length], packages: 'app', faq: 'ads', contact: 'launch' }[id] || 'web';
  };

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    layout();
  }
  addEventListener('resize', resize);
  resize();
  new ResizeObserver(() => layout()).observe(document.body);
  addEventListener('load', layout);
  setTimeout(layout, 1500); // fonts/images can shift section positions after first paint

  shotAt(scrollY, camPos, camLook);
  const curPos = camPos.clone(), curLook = camLook.clone();
  const pointer = { x: 0, y: 0 };
  addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  let mode = '', modeStart = 0, lastDraw = -1, lastMt = 0, sw = 0, first = true, dirty = true;
  const clock = new THREE.Clock();

  function frame() {
    const t = reduce ? 0 : clock.getElapsedTime(); // reduced motion: everything time-based holds still
    const id = sectionNow();

    // screen
    const m = modeFor(id, t);
    if (m !== mode) { mode = m; modeStart = t; dirty = true; }
    const mt = reduce ? 10 : t - modeStart;
    // screens animate for their first few seconds (launch's lead counter runs longer); then the texture is left alone
    const end = mode === 'launch' ? 19 : 6, live = mt < end;
    // draw while animating, plus once more after the cutoff so the finished screen is always shown
    if (dirty || (live && t - lastDraw > 1 / 30) || (!live && lastMt < end)) { screens[mode](mt); screenTex.needsUpdate = true; lastDraw = t; lastMt = mt; dirty = false; }

    // camera
    shotAt(scrollY, camPos, camLook);
    if (reduce) { camPos.copy(shots[id].pos); camLook.copy(shots[id].look); } // jump cut per section, no camera travel
    const k = reduce ? 1 : 0.07;
    curPos.lerp(camPos, k); curLook.lerp(camLook, k);
    camera.position.copy(curPos);
    camera.position.x += pointer.x * 0.35; camera.position.y -= pointer.y * 0.2;
    camera.lookAt(curLook);

    // robot: types while building, swivels round and waves at the contact section
    const target = id === 'contact' ? 1 : 0;
    sw += (target - sw) * (reduce ? 1 : 0.05);
    swivel.rotation.y = sw * Math.PI * 0.92;
    const typing = (1 - sw) * (mt < 3.2 ? 1 : 0.35);
    arms.forEach(({ s, shoulder, elbow }, i) => {
      const tap = reduce ? 0 : Math.sin(t * 17 + i * Math.PI) * 0.05 * typing;
      const waving = s === 1 ? sw : 0;
      shoulder.rotation.set(0.78 + tap - waving * 0.6, 0, -s * 0.32 * (1 - waving) + waving * 2.55);
      elbow.rotation.set(0.42 + tap * 1.5 + waving * -0.3, 0, waving * Math.sin(t * 7) * 0.45);
      if (s === -1) shoulder.rotation.x = 0.78 * (1 - sw) + 0.2 * sw;
    });
    head.rotation.y = reduce ? 0 : Math.sin(t * 0.5) * 0.12 * (1 - sw);
    head.rotation.x = 0.1 * (1 - sw) + (reduce ? 0 : Math.sin(t * 0.8) * 0.03);
    bot.position.y = reduce ? 0 : Math.sin(t * 1.6) * 0.006;
    const blink = !reduce && (t % 3.6) < 0.12 ? 0.15 : 1;
    eyes.forEach((e) => (e.scale.y = blink));
    tip.material.emissiveIntensity = 1.6 + Math.sin(t * 3) * 0.8;

    if (!reduce) {
      for (let i = 0; i < MOTES; i++) { let y = mp[i * 3 + 1] + 0.004; if (y > 6) y = 0; mp[i * 3 + 1] = y; }
      moteGeo.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
    if (first) {
      first = false;
      document.documentElement.classList.add('has-3d');
      window.zHideLoader?.();
    }
  }

  document.fonts?.ready.then(() => { dirty = true; layout(); });
  if (reduce) {
    frame();
    addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true });
    addEventListener('resize', () => requestAnimationFrame(frame));
  } else {
    renderer.setAnimationLoop(frame);
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    renderer.setAnimationLoop(null);
    document.documentElement.classList.remove('has-3d'); // show the HTML service mockups again
  });
  canvas.addEventListener('webglcontextrestored', () => {
    first = true; dirty = true; // has-3d returns after the next successful frame
    if (reduce) frame(); else renderer.setAnimationLoop(frame);
  });
}
