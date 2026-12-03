// The icy world behind the page. One fixed canvas; the camera flies a path as you scroll:
// hero (glass Z) → around the Z → through a field of ice → through an ice ring → down to a second Z at the end.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('world');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 760;
const GREEN = 0x00a025;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
} catch {
  canvas.remove();
  window.zHideLoader?.();
}

if (renderer) init();

function init() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.045);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(small ? 50 : 38, 1, 0.1, 200);

  // ---------- materials ----------
  const zMat = new THREE.MeshPhysicalMaterial({
    color: GREEN, metalness: 0.15, roughness: 0.05, transmission: 0.45, thickness: 1.6, ior: 1.31,
    clearcoat: 1, clearcoatRoughness: 0.05, attenuationColor: 0x005c15, attenuationDistance: 0.9,
    iridescence: 0.25, iridescenceIOR: 1.3,
  });
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2fff6, metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.9, ior: 1.31,
    flatShading: true, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2,
    attenuationColor: 0xa8f0c0, attenuationDistance: 2.5, iridescence: 0.4, iridescenceIOR: 1.25,
  });
  const iceEdge = new THREE.LineBasicMaterial({ color: 0xeafff1, transparent: true, opacity: 0.35 });
  const iceGreen = iceMat.clone(); iceGreen.color.set(0x5fd47e); iceGreen.attenuationColor.set(GREEN);
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x3dff6e, transparent: true, opacity: 0.55 });

  // ---------- the Z ----------
  const shape = new THREE.Shape();
  [[-1.5, 1.6], [1.5, 1.6], [1.5, 0.95], [-0.45, -0.95], [1.5, -0.95], [1.5, -1.6],
   [-1.5, -1.6], [-1.5, -0.95], [0.45, 0.95], [-1.5, 0.95]].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const zGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.75, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 5 });
  zGeo.center();
  const makeZ = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(zGeo, zMat));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(zGeo, 30), edgeMat));
    return g;
  };
  const z = makeZ();
  scene.add(z);
  const zEnd = makeZ();
  zEnd.position.set(0, 0.6, -62); // far back, so it sits behind the contact section rather than over it
  zEnd.scale.setScalar(1.4);
  scene.add(zEnd);

  // ---------- ice crystals ----------
  const crystalGeo = (() => {
    // six-sided spike: a short prism capped by a point, like a quartz/ice crystal
    const g = new THREE.CylinderGeometry(0, 0.5, 1, 6, 1); g.translate(0, 0.5, 0);
    const b = new THREE.CylinderGeometry(0.5, 0.42, 1.4, 6, 1); b.translate(0, -0.7, 0);
    const pos = [...b.toNonIndexed().attributes.position.array, ...g.toNonIndexed().attributes.position.array];
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    m.computeVertexNormals(); return m;
  })();
  const crystalEdges = new THREE.EdgesGeometry(crystalGeo, 20);
  const withEdges = (mesh) => { mesh.add(new THREE.LineSegments(crystalEdges, iceEdge)); return mesh; };
  const rand = (a, b) => a + Math.random() * (b - a);
  const crystals = [];
  const addCrystal = (x, y, zz, s, mat, tilt = 0.5) => {
    const c = withEdges(new THREE.Mesh(crystalGeo, mat));
    c.position.set(x, y, zz);
    c.scale.set(s, s * rand(1.2, 2.4), s);
    c.rotation.set(rand(-tilt, tilt), rand(0, Math.PI), rand(-tilt, tilt));
    c.userData = { spin: rand(-0.2, 0.2), bob: rand(0, 6) , y };
    scene.add(c); crystals.push(c);
  };
  // cluster under the hero Z
  for (let i = 0; i < (small ? 7 : 12); i++) {
    const a = (i / 12) * Math.PI * 2;
    addCrystal(2.6 + Math.cos(a) * rand(1.6, 3.4), -2.6, Math.sin(a) * rand(1.4, 3), rand(0.35, 0.8), i % 3 ? iceMat : iceGreen, 0.35);
  }
  // floating field along the flight path
  for (let i = 0; i < (small ? 22 : 40); i++) {
    const zz = rand(-6, -46), side = Math.random() < 0.5 ? -1 : 1;
    addCrystal(side * rand(2.2, 9), rand(-3.5, 4.5), zz, rand(0.25, 0.9), i % 4 ? iceMat : iceGreen, Math.PI);
  }
  // ice ring the camera flies through
  const ringZ = -32;
  for (let i = 0; i < (small ? 16 : 26); i++) {
    const a = (i / (small ? 16 : 26)) * Math.PI * 2, r = 4.2;
    const c = withEdges(new THREE.Mesh(crystalGeo, i % 2 ? iceMat : iceGreen));
    c.position.set(Math.cos(a) * r, Math.sin(a) * r, ringZ + rand(-0.4, 0.4));
    c.scale.set(0.45, rand(0.8, 1.4), 0.45);
    c.lookAt(0, 0, ringZ); c.rotateX(Math.PI / 2); // point outward from the ring's centre
    c.userData = { spin: 0, bob: rand(0, 6), y: c.position.y, ring: true };
    scene.add(c); crystals.push(c);
  }

  // ground: dark glossy ice
  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 48),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, metalness: 0 })); // pure black floor, no grey haze
  ground.rotation.x = -Math.PI / 2; ground.position.y = -3.6; ground.position.z = -25;
  scene.add(ground);

  // snow
  const SNOW = small ? 700 : 1800;
  const snowPos = new Float32Array(SNOW * 3), snowVel = new Float32Array(SNOW);
  for (let i = 0; i < SNOW; i++) {
    snowPos.set([rand(-18, 18), rand(-4, 10), rand(12, -60)], i * 3);
    snowVel[i] = rand(0.004, 0.016);
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dctx = dot.getContext('2d'); const grd = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  dctx.fillStyle = grd; dctx.fillRect(0, 0, 32, 32);
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    size: small ? 0.09 : 0.07, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, color: 0xe6fff0, opacity: 0.85,
  }));
  scene.add(snow);

  // ---------- lights ----------
  scene.add(new THREE.AmbientLight(0xffffff, 0.15));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 6, 6); scene.add(key);
  const glowA = new THREE.PointLight(GREEN, 60, 14); glowA.position.set(4, -1, 2); scene.add(glowA);
  const glowB = new THREE.PointLight(0x7dffa0, 30, 12); glowB.position.set(-1, 2, -2); scene.add(glowB);
  const glowEnd = new THREE.PointLight(GREEN, 120, 20); glowEnd.position.set(0, 1.5, -57); scene.add(glowEnd);
  const glowRing = new THREE.PointLight(0x9dffb8, 50, 14); glowRing.position.set(0, 0, ringZ + 2); scene.add(glowRing);

  // ---------- camera path, sampled by scroll progress ----------
  const zHome = small ? new THREE.Vector3(0, 2.6, 0) : new THREE.Vector3(2.6, 0, 0); // phone: above the headline
  z.position.copy(zHome);
  z.scale.setScalar(small ? 0.5 : 1);
  const V = (x, y, zz) => new THREE.Vector3(x, y, zz);
  const posPath = new THREE.CatmullRomCurve3([
    V(0, 0.3, 9.5),        // hero
    V(5.5, 1.4, 7),        // statement: around the Z, which drifts to the right edge
    V(7, 0.2, -3),         // services begin: wide past the Z so it doesn't cover the panels
    V(-1.5, 0.8, -13),     // services: through the ice field
    V(1.5, -0.4, -22),     // how we work
    V(0, 0, -29),          // packages: approaching the ring
    V(0, 0, -36),          // faq: through the ring
    V(0, 1.8, -45),        // contact: the end Z, far ahead
  ], false, 'centripetal');
  const lookPath = new THREE.CatmullRomCurve3([
    V(0, 0, 0), V(-1.2, 0.2, 0), V(1, -0.3, -12), V(0, 0, -22), V(0, 0, -30), V(0, 0, ringZ), V(0, 0, -50), V(0, 0.6, -62),
  ], false, 'centripetal');

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  let progress = 0, smooth = 0;
  const readScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress = max > 0 ? Math.min(Math.max(scrollY / max, 0), 1) : 0;
  };
  addEventListener('scroll', readScroll, { passive: true });
  readScroll(); smooth = progress;

  const tmpLook = new THREE.Vector3();
  const clock = new THREE.Clock();
  let first = true;

  function frame() {
    const t = clock.getElapsedTime();
    smooth += (progress - smooth) * (reduce ? 1 : 0.08);
    pointer.sx += (pointer.x - pointer.sx) * 0.05;
    pointer.sy += (pointer.y - pointer.sy) * 0.05;

    posPath.getPoint(smooth, camera.position);
    camera.position.x += pointer.sx * 0.8;
    camera.position.y -= pointer.sy * 0.5;
    lookPath.getPoint(smooth, tmpLook);
    camera.lookAt(tmpLook);

    // Z: idle turn + turns further as you scroll past it
    z.rotation.y = -0.45 + Math.sin(t * 0.4) * 0.12 + smooth * 5 + pointer.sx * 0.5;
    z.rotation.x = 0.12 + Math.sin(t * 0.6) * 0.05 + pointer.sy * 0.3;
    z.position.y = zHome.y + Math.sin(t * 0.8) * 0.08;
    zEnd.rotation.y = Math.sin(t * 0.3) * 0.35;

    if (!reduce) {
      for (const c of crystals) {
        c.rotation.y += c.userData.spin * 0.01;
        c.position.y = c.userData.y + Math.sin(t * 0.7 + c.userData.bob) * (c.userData.ring ? 0.05 : 0.12);
      }
      for (let i = 0; i < SNOW; i++) {
        let yy = snowPos[i * 3 + 1] - snowVel[i];
        if (yy < -4) yy = 10;
        snowPos[i * 3 + 1] = yy;
        snowPos[i * 3] += Math.sin(t + i) * 0.002;
      }
      snowGeo.attributes.position.needsUpdate = true;
      glowA.position.x = 4 + Math.sin(t * 0.5) * 1.5;
      glowB.intensity = 30 + Math.sin(t * 1.3) * 10;
    }

    renderer.render(scene, camera);
    if (first) { first = false; window.zHideLoader?.(); }
  }

  renderer.compileAsync?.(scene, camera).catch(() => {});
  if (reduce) {
    // no idle animation: draw only when the scroll position changes
    frame();
    addEventListener('scroll', () => requestAnimationFrame(frame), { passive: true });
    addEventListener('resize', () => requestAnimationFrame(frame));
  } else {
    renderer.setAnimationLoop(frame);
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); renderer.setAnimationLoop(null); });
}
