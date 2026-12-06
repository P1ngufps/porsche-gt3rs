import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const COLORS = [
  { n: 'Chalk', it: 'Gesso · Pacchetto Weissach', c: '#b8b2a5', bg: '#b8b2a5' },
  { n: 'Guards Red', it: 'Rosso Indiano', c: '#b5121b', bg: '#7a1a1a' },
  { n: 'Shark Blue', it: 'Blu Squalo', c: '#1d4fa3', bg: '#24407a' },
  { n: 'Python Green', it: 'Verde Python', c: '#62b32a', bg: '#4e7a2a' },
  { n: 'Lava Orange', it: 'Arancio Lava', c: '#ef6a17', bg: '#b4561c' },
  { n: 'Racing Yellow', it: 'Giallo Racing', c: '#f0c010', bg: '#b8962a' },
  { n: 'GT Silver', it: 'Argento GT metallizzato', c: '#a8aaac', bg: '#8e9092' },
  { n: 'Arctic Grey', it: 'Grigio Artico', c: '#8c9196', bg: '#6f7378' },
  { n: 'White', it: 'Bianco', c: '#ecebe6', bg: '#c9c8c3' },
  { n: 'Black', it: 'Nero', c: '#141414', bg: '#3a3a3a' },
];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 3D car (procedural, generic 911-shaped silhouette) ---------- */
function makeCar(bodyHex) {
  const car = new THREE.Group();
  const L = 4.57, cx = L / 2, F = 0.95, R = 3.40, ay = 0.33, ar = 0.42;
  const curve = (pts) => { const sp = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))); const tab = sp.getSpacedPoints(600);
    return (x) => { let i = tab.findIndex(v => v.x >= x); if (i <= 0) return tab[Math.max(0, i)].y; const p0 = tab[i - 1], p1 = tab[i]; return p0.y + (p1.y - p0.y) * ((x - p0.x) / (p1.x - p0.x || 1)); }; };
  const top = curve([[0, .50], [.15, .63], [.5, .74], [1.0, .80], [1.45, .90], [1.78, 1.16], [2.1, 1.30], [2.5, 1.30], [3.0, 1.17], [3.6, .99], [4.2, .90], [4.48, .84], [4.57, .70]]);
  const half = curve([[0, .66], [.3, .84], [.9, .91], [1.8, .89], [2.8, .95], [3.4, .97], [4.2, .93], [4.57, .80]]);
  const bottom = (x) => { let y = 0.20 + 0.10 * Math.max(0, 1 - x / 0.35) + 0.06 * Math.max(0, (x - 4.25) / 0.32);
    for (const c of [F, R]) { const d = x - c; if (Math.abs(d) < ar) y = Math.max(y, ay + Math.sqrt(ar * ar - d * d) * 0.95); } return y; };
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const NS = 160, NR = 72, pos = [], idx = [];
  for (let i = 0; i <= NS; i++) {
    const u = i / NS, x = u * L, tp = top(x), bt = Math.min(bottom(x), tp - 0.1), mid = (tp + bt) / 2, hh = (tp - bt) / 2, hw = half(x);
    const cap = Math.min(1, Math.sin(Math.min(1, u / 0.012, (1 - u) / 0.012) * Math.PI / 2) * 0.85 + 0.15);
    for (let j = 0; j < NR; j++) {
      const ph = (j / NR) * Math.PI * 2, c = Math.cos(ph), sn = Math.sin(ph), n = 3.2;
      let z = hw * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), y = mid + hh * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n);
      z *= 1 - 0.36 * sm(0.93, 1.32, y);
      y = mid + (y - mid) * cap; z *= cap;
      pos.push(x - cx, y, z);
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = i * NR + j, b = i * NR + (j + 1) % NR, c = a + NR, d = b + NR; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  car.userData.top = top; car.userData.half = half;
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: bodyHex, metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  bodyMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <color_fragment>', `#include <color_fragment>
      float glass = step(0.995, vP.y) * step(-0.85, vP.x) * step(vP.x, 1.30);
      float hood = step(vP.x, -0.88) * step(0.64, vP.y) * step(abs(vP.z), 0.52);
      float weave = 0.85 + 0.15 * step(0.5, fract((vP.x + vP.z) * 18.0)) ;
      float skirt = step(vP.y, 0.255);
      vec3 carbon = vec3(0.045) * weave;
      diffuseColor.rgb = mix(diffuseColor.rgb, carbon, max(hood, glass));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06), skirt);`);
  };
  const body = new THREE.Mesh(g, bodyMat); body.castShadow = true; car.add(body);
  car.userData.bodyMat = bodyMat;

  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.5 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.35, metalness: 0.3 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8c6a45, metalness: 0.9, roughness: 0.3 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; car.add(m); return m; };

  // wheels
  const wheel = (x, z, r, w) => {
    const wg = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 40), tyre); t.rotation.x = Math.PI / 2; wg.add(t);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, w + 0.01, 40), black); rim.rotation.x = Math.PI / 2; wg.add(rim);
    const side = Math.sign(z);
    for (let k = 0; k < 10; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.035, r * 0.66, 0.03), bronze);
      sp.position.set(0, 0, side * (w / 2 + 0.005)); sp.rotation.z = (k / 10) * Math.PI * 2; sp.translateY(r * 0.33); wg.add(sp);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.7, 0.018, 8, 40), bronze); ring.position.z = side * (w / 2 + 0.005); wg.add(ring);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, w + 0.04, 6), bronze); hub.rotation.x = Math.PI / 2; wg.add(hub);
    wg.position.set(x - cx, r, z); wg.traverse(o => o.castShadow = true); car.add(wg); return wg;
  };
  car.userData.wheels = [wheel(F, 0.76, 0.335, 0.28), wheel(F, -0.76, 0.335, 0.28), wheel(R, 0.78, 0.345, 0.34), wheel(R, -0.78, 0.345, 0.34)];

  // swan-neck wing + DRS flap + endplates
  add(new THREE.BoxGeometry(0.42, 0.035, 1.78), carbon, 1.95, 1.42, 0, 0, 0, 0.08);
  add(new THREE.BoxGeometry(0.22, 0.025, 1.74), carbon, 1.86, 1.49, 0, 0, 0, -0.15);
  for (const z of [0.9, -0.9]) add(new THREE.BoxGeometry(0.55, 0.26, 0.02), carbon, 1.93, 1.42, z);
  for (const z of [0.34, -0.34]) add(new THREE.BoxGeometry(0.05, 0.56, 0.03), carbon, 1.78, 1.17, z, 0, 0, 0.5);
  // splitter, diffuser, front-wheel vents, mirrors
  add(new THREE.BoxGeometry(0.28, 0.03, 1.36), black, -2.02, 0.21, 0);
  add(new THREE.BoxGeometry(0.3, 0.1, 1.4), black, 2.2, 0.26, 0);
  for (const z of [1, -1]) {
    add(new THREE.BoxGeometry(0.34, 0.03, 0.16), black, -1.25, 0.81, z * 0.42, 0, 0, 0.06);
    add(new THREE.BoxGeometry(0.14, 0.07, 0.1), black, -0.66, 0.96, z * 0.83);
  }
  // headlights (round) + rear light bar
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfe8ff, emissiveIntensity: 1.6, roughness: 0.2 });
  const ringM = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.3 });
  for (const z of [0.56, -0.56]) {
    add(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 32), ringM, -1.98, 0.70, z, 0, 0, Math.PI / 2 - 0.7);
    add(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 32), lamp, -1.99, 0.705, z, 0, 0, Math.PI / 2 - 0.7);
  }
  const red = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1020, emissiveIntensity: 2.2 });
  add(new THREE.BoxGeometry(0.04, 0.035, 1.5), red, 2.24, 0.80, 0);
  car.userData.redMat = red;
  return car;
}

function makeStage(el, { orbit = false, camPos = [5.6, 1.8, 5.6], fov = 32 } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(r.domElement);
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 100); cam.position.set(...camPos);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 8, 3); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.6));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const car = makeCar(COLORS[0].c); scene.add(car);
  let ctl = null;
  if (orbit) {
    ctl = new OrbitControls(cam, r.domElement);
    Object.assign(ctl, { enableDamping: true, enablePan: false, minDistance: 4.5, maxDistance: 11, maxPolarAngle: Math.PI / 2.05, autoRotate: !reduce, autoRotateSpeed: 0.8 });
    ctl.target.set(0, 0.55, 0);
  } else cam.lookAt(0, 0.6, 0);
  const size = () => { const w = el.clientWidth, h = el.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(el); size();
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);
  return { r, scene, cam, car, ctl, get visible() { return visible; } };
}

/* ---------- boot ---------- */
let hero, studio, webgl = true;
try {
  hero = makeStage(document.getElementById('heroCanvas'), { camPos: [-6.5, 1.6, 5.2], fov: 30 });
  studio = makeStage(document.getElementById('studioCanvas'), { orbit: true, camPos: [-5.8, 1.9, 5.6] });
} catch (e) { webgl = false; console.warn('WebGL non disponibile', e); }

const clock = new THREE.Clock();
let scrollP = 0;
function loop() {
  const t = clock.getElapsedTime();
  if (webgl) {
    if (hero.visible) {
      const rot = 0.25 - scrollP * 1.4 + (reduce ? 0 : Math.sin(t * 0.3) * 0.05);
      hero.car.rotation.y += (rot - hero.car.rotation.y) * 0.08;
      const isPhone = innerWidth < 700;
      hero.cam.position.set(isPhone ? -11.5 : -6.8, isPhone ? 3.2 : 1.6, isPhone ? 9.5 : 5.4); hero.cam.lookAt(0, isPhone ? -0.9 : 0.15, 0);
      hero.r.render(hero.scene, hero.cam);
    }
    if (studio.visible) { studio.ctl.update(); studio.r.render(studio.scene, studio.cam); }
  }
  requestAnimationFrame(loop);
}
loop();

/* loader + hero title */
addEventListener('load', () => setTimeout(() => {
  document.getElementById('loader').classList.add('out');
  document.querySelectorAll('#mega span').forEach((s, i) => s.style.transitionDelay = (i * 0.06) + 's');
  document.getElementById('mega').classList.add('in');
}, reduce ? 0 : 1500));

/* scroll-linked: hero rotation, manifesto words, rev counter */
const man = document.getElementById('manifesto');
man.innerHTML = man.textContent.trim().split(/\s+/).map(w => `<span class="wd">${w}</span>`).join(' ');
const words = [...man.querySelectorAll('.wd')];
const revFill = document.getElementById('revFill'), revNum = document.getElementById('revNum'), revBox = document.querySelector('.rev');
function onScroll() {
  const h = innerHeight;
  scrollP = Math.min(1, Math.max(0, scrollY / h));
  const mr = man.getBoundingClientRect();
  const mp = Math.min(1, Math.max(0, (h * 0.85 - mr.top) / (mr.height + h * 0.35)));
  const on = Math.round(mp * words.length);
  words.forEach((w, i) => w.classList.toggle('on', i < on));
  const rr = revBox.getBoundingClientRect();
  const rp = Math.min(1, Math.max(0, (h - rr.top) / (h * 0.7)));
  revFill.style.width = (rp * 100) + '%';
  revNum.textContent = String(Math.round(rp * 9000)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' giri/min';
}
addEventListener('scroll', onScroll, { passive: true }); onScroll();

/* counters + reveal */
const thou = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const fmt = (v, d, sep) => sep ? thou(v) : v.toFixed(d).replace('.', ',');
const countIO = new IntersectionObserver((es) => es.forEach(e => {
  if (!e.isIntersecting) return; countIO.unobserve(e.target);
  const b = e.target, to = +b.dataset.to, d = +(b.dataset.dec || 0), sep = !!b.dataset.sep, t0 = performance.now(), dur = reduce ? 1 : 1600;
  const step = (now) => { const k = Math.min(1, (now - t0) / dur), e2 = 1 - Math.pow(1 - k, 4); b.textContent = fmt(to * e2, d, sep); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), { threshold: 0.5 });
document.querySelectorAll('.stat b').forEach(b => countIO.observe(b));
const upIO = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); upIO.unobserve(e.target); } }), { threshold: 0.2 });
document.querySelectorAll('.perf-head,.studio-head,.aero-copy,.aero-fig,.int-copy,.lineup h2,.cta h2').forEach(el => { el.classList.add('up'); upIO.observe(el); });
upIO.observe(document.querySelector('.accel'));

/* colour picker */
const studioEl = document.getElementById('studio'), sws = document.getElementById('swatches'), cName = document.getElementById('colorName');
sws.innerHTML = COLORS.map((c, i) => `<button class="sw" style="background:${c.c}" aria-label="${c.n}" aria-pressed="${i === 0}" data-i="${i}"></button>`).join('');
function setColor(i) {
  const c = COLORS[i];
  sws.querySelectorAll('.sw').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i === i)));
  studioEl.style.setProperty('--tint', c.bg);
  cName.textContent = `${c.n} · ${c.it}`;
  if (webgl) [studio, hero].forEach(s => s.car.userData.bodyMat.color.set(c.c));
}
sws.addEventListener('click', e => { const b = e.target.closest('.sw'); if (b) setColor(+b.dataset.i); });

/* lineup list */
const lu = document.getElementById('luList');
lu.innerHTML = COLORS.map((c, i) => `<li tabindex="0" data-i="${i}"><span class="n">911 GT3 RS<em>${c.n} · ${c.it}</em></span><span class="s">525 CV · 3,2 s · 296 km/h</span><span class="d" style="background:${c.c}"></span></li>`).join('');
const pick = (li) => { setColor(+li.dataset.i); studioEl.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
lu.addEventListener('click', e => { const li = e.target.closest('li'); if (li) pick(li); });
lu.addEventListener('keydown', e => { if (e.key === 'Enter') { const li = e.target.closest('li'); if (li) pick(li); } });

/* optional gallery: put your own photos in assets/foto/1.jpg ... 6.jpg */
const gal = document.getElementById('galleria'), track = document.getElementById('galTrack');
for (let i = 1; i <= 6; i++) {
  const img = new Image(); img.alt = `911 GT3 RS foto ${i}`; img.loading = 'lazy';
  img.onload = () => { gal.hidden = false; };
  img.onerror = () => img.remove();
  img.src = `assets/foto/${i}.jpg`; track.appendChild(img);
}
