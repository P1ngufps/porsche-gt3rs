import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ---------- media (Higgsfield CDN) ---------- */
const CDN = 'https://d2ol7oe51mr4n9.cloudfront.net/user_2xbm1Su5fGD14F3ABtJNFxXYriX/';
const MEDIA = window.GT3_MEDIA || {};
const url = (k) => MEDIA[k] ? (MEDIA[k].startsWith('http') ? MEDIA[k] : CDN + MEDIA[k]) : '';

const COLORS = [
  { n: 'Ice Grey', it: 'Grigio ghiaccio · come quella del video', c: '#7d8a96', bg: '#7d8a96', base: true },
  { n: 'Guards Red', it: 'Rosso Indiano', c: '#b5121b', bg: '#7a1a1a' },
  { n: 'Shark Blue', it: 'Blu Squalo', c: '#1d4fa3', bg: '#24407a' },
  { n: 'Python Green', it: 'Verde Python', c: '#62b32a', bg: '#4e7a2a' },
  { n: 'Lava Orange', it: 'Arancio Lava', c: '#ef6a17', bg: '#b4561c' },
  { n: 'Racing Yellow', it: 'Giallo Racing', c: '#f0c010', bg: '#b8962a' },
  { n: 'Chalk', it: 'Gesso', c: '#b8b2a5', bg: '#a8a395' },
  { n: 'GT Silver', it: 'Argento GT', c: '#a8aaac', bg: '#8e9092' },
  { n: 'White', it: 'Bianco', c: '#ecebe6', bg: '#c9c8c3' },
  { n: 'Black', it: 'Nero', c: '#141414', bg: '#3a3a3a' },
];
const SHOTS = [
  { t: 'Il muso.', p: 'Fari a quattro punti, radiatore centrale e cofano nero con le due strisce rosse.', pos: [5.4, 0.7, 2.0], tgt: [1.0, 0.45, 0] },
  { t: 'Il profilo.', p: 'Passaruota allargati, prese sulle portiere e la linea del tetto che scende verso il motore.', pos: [0.2, 0.9, 7.8], tgt: [0, 0.55, 0] },
  { t: 'Le ruote.', p: 'Cerchi forgiati con dado centrale e pinze gialle in ceramica. 408 mm davanti.', pos: [2.7, 0.45, 2.9], tgt: [1.35, 0.35, 0.7] },
  { t: "L'ala.", p: 'Collo di cigno con DRS: si apre in rettilineo, si chiude in frenata.', pos: [-4.6, 2.5, 2.6], tgt: [-1.5, 1.0, 0] },
  { t: "Dall'alto.", p: 'Carreggiate larghe, abitacolo stretto. La forma di sempre, tirata al limite.', pos: [0.6, 9.0, 0.4], tgt: [0, 0, 0] },
  { t: 'Il giro.', p: 'Un giro completo intorno alla macchina, alla luce dello studio.', pos: null, tgt: [0, 0.5, 0] },
];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.getElementById(s);

/* ---------- static media ---------- */
const hv = $('heroVideo');
if (url('heroVideo')) { hv.poster = url('heroPoster'); hv.src = url('heroVideo'); hv.play?.().catch(() => {}); }
$('silImg').src = url('top');
$('aeroImg').src = url('profile');
$('intImg').src = url('interior');
const DETAILS = [
  { k: 'night', t: 'Di notte', s: 'Fari accesi, asfalto bagnato, la livrea rossa e nera sotto le luci.' },
  { k: 'rear', t: 'Posteriore', s: 'Barra LED a tutta larghezza e ala a collo di cigno.' },
  { k: 'studio', t: 'In studio', s: 'Grigio ghiaccio, cofano e tetto neri con strisce rosse, scritta GT3 RS.' },
  { k: 'wheel', t: 'Ruote', s: 'Forgiate nere, dado centrale, pinze gialle.' },
];
$('detTrack').innerHTML = DETAILS.filter(d => url(d.k)).map(d => `<figure class="det-card"><div class="ph"><img loading="lazy" decoding="async" src="${url(d.k)}" alt="${d.t}"></div><figcaption><b>${d.t}</b><span>${d.s}</span></figcaption></figure>`).join('');
const track = $('detTrack');
const stepGal = (dir) => track.scrollBy({ left: dir * (track.firstElementChild?.getBoundingClientRect().width + 18 || 600), behavior: reduce ? 'auto' : 'smooth' });
$('detPrev').onclick = () => stepGal(-1); $('detNext').onclick = () => stepGal(1);
track.tabIndex = 0;
track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') stepGal(1); if (e.key === 'ArrowLeft') stepGal(-1); });

/* ---------- 3D ---------- */
function makeRenderer(el) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 700 ? 1.5 : 2));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = el.id === 'camsCanvas' ? 0.82 : 0.95;
  r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  el.appendChild(r.domElement);
  return r;
}
function makeScene(r, dark) {
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  const key = new THREE.DirectionalLight(0xffffff, dark ? 2.6 : 2.0); key.position.set(3, 7, 4); key.castShadow = true;
  key.shadow.mapSize.set(innerWidth < 700 ? 1024 : 2048, innerWidth < 700 ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(key);
  if (dark) { const rim = new THREE.DirectionalLight(0x9fb4ff, 1.6); rim.position.set(-5, 3, -4); scene.add(rim); const red = new THREE.PointLight(0xff2a3a, 6, 9); red.position.set(-3.2, 0.9, 0); scene.add(red); }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, dark ? 0.35 : 0.7));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(12, 64), new THREE.ShadowMaterial({ opacity: dark ? 0.6 : 0.3 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  if (dark) { const disc = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.42, 128), new THREE.MeshBasicMaterial({ color: 0x3a4148 })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.002; scene.add(disc); }
  return scene;
}

/* body-colour swap: replaces only texels close to the original paint colour */
const paint = { ref: new THREE.Color('#7d8a96'), target: new THREE.Color('#7d8a96'), mats: [] };
function patchPaint(mat) {
  mat.userData.uRef = { value: paint.ref }; mat.userData.uTarget = { value: paint.target }; mat.userData.uOn = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRef = mat.userData.uRef; sh.uniforms.uTarget = mat.userData.uTarget; sh.uniforms.uOn = mat.userData.uOn;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRef; uniform vec3 uTarget; uniform float uOn;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (uOn > 0.5) {
          vec3 c = diffuseColor.rgb; float l = dot(c, vec3(.2126,.7152,.0722)); float lr = dot(uRef, vec3(.2126,.7152,.0722));
          vec3 ch = c / max(l, 1e-3); vec3 chr = uRef / max(lr, 1e-3);
          float m = (1.0 - smoothstep(0.10, 0.28, distance(ch, chr))) * smoothstep(lr * 0.25, lr * 0.5, l) * (1.0 - smoothstep(lr * 2.6, lr * 3.4, l));
          vec3 t = uTarget * (l / max(lr, 1e-3));
          diffuseColor.rgb = mix(c, t, m);
        }`);
  };
  paint.mats.push(mat);
}
function sampleRef(tex) {
  try {
    const img = tex.image, cv = document.createElement('canvas'), S = 128; cv.width = cv.height = S;
    const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, S, S);
    const d = cx.getImageData(0, 0, S, S).data, bins = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx < 60 || mx > 225 || mx - mn > 70) continue;
      const k = (r >> 4) + ',' + (g >> 4) + ',' + (b >> 4); bins.set(k, (bins.get(k) || 0) + 1);
    }
    const best = [...bins.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) { const [r, g, b] = best[0].split(',').map(v => (+v * 16 + 8) / 255); paint.ref.setRGB(r, g, b, THREE.SRGBColorSpace); paint.target.copy(paint.ref); }
  } catch (e) { /* tainted canvas: keep default */ }
}
function normalize(root) {
  root.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
  if (size.z > size.x) root.rotation.y = Math.PI / 2;
  root.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(root); size = box.getSize(new THREE.Vector3());
  const s = 4.57 / size.x; root.scale.multiplyScalar(s);
  root.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(root);
  const c = box.getCenter(new THREE.Vector3()); root.position.x -= c.x; root.position.z -= c.z; root.position.y -= box.min.y;
  root.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(root);
  // wing sits at the rear and is the highest mass of points: make the nose point to +X
  let sum = 0, n = 0; const v = new THREE.Vector3(), yCut = box.min.y + (box.max.y - box.min.y) * 0.82;
  root.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 7) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y > yCut) { sum += v.x; n++; } } });
  if (n && sum / n > 0) root.rotation.y += Math.PI;
  const wrap = new THREE.Group(); wrap.add(root); return wrap;
}

const camsEl = $('camsCanvas'), studioEl = $('studioCanvas');
let A = null, B = null, carProto = null, webgl = true;
try { A = { r: makeRenderer(camsEl) }; B = { r: makeRenderer(studioEl) }; } catch (e) { webgl = false; }
if (webgl) {
  A.scene = makeScene(A.r, true); A.cam = new THREE.PerspectiveCamera(32, 1, 0.05, 100); A.cam.position.set(...SHOTS[0].pos);
  B.scene = makeScene(B.r, false); B.cam = new THREE.PerspectiveCamera(32, 1, 0.05, 100); B.cam.position.set(-6, 2, 6);
  B.ctl = new OrbitControls(B.cam, B.r.domElement);
  Object.assign(B.ctl, { enableDamping: true, enablePan: false, minDistance: 4.5, maxDistance: 12, maxPolarAngle: Math.PI / 2.05, autoRotate: !reduce, autoRotateSpeed: 0.7 });
  B.ctl.target.set(0, 0.55, 0);
  for (const [el, s] of [[camsEl, A], [studioEl, B]]) {
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; s.r.setSize(w, h, false); s.cam.aspect = w / h; s.cam.fov = w < 600 ? 44 : 32; s.cam.updateProjectionMatrix(); };
    new ResizeObserver(fit).observe(el); fit();
    s.visible = false; new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; }).observe(el);
  }
  const mgr = new THREE.LoadingManager();
  mgr.onProgress = (_, a, b) => { $('pct').textContent = Math.round((a / b) * 100) + '%'; };
  new GLTFLoader(mgr).load(url('glb'), (g) => {
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material.envMapIntensity = 1.1; if (o.material.map) { sampleRef(o.material.map); patchPaint(o.material); } } });
    carProto = normalize(g.scene);
    A.car = carProto; A.scene.add(A.car);
    B.car = carProto.clone(true); B.scene.add(B.car);
    $('camsLoading').classList.add('done');
    finishLoad();
  }, (ev) => { if (ev.total) $('pct').textContent = Math.round(ev.loaded / ev.total * 100) + '%'; }, () => { $('camsLoading').textContent = 'Modello 3D non disponibile'; finishLoad(); });
} else { $('camsLoading').textContent = 'WebGL non disponibile su questo dispositivo'; }

/* ---------- loader + title ---------- */
let loaded = false;
function finishLoad() {
  if (loaded) return; loaded = true;
  $('loader').classList.add('out');
  document.querySelectorAll('#mega span').forEach((s, i) => s.style.transitionDelay = (0.2 + i * 0.06) + 's');
  $('mega').classList.add('in');
}
setTimeout(finishLoad, 9000);
if (!webgl) addEventListener('load', finishLoad);

/* ---------- scroll ---------- */
const man = $('manifesto');
man.innerHTML = man.textContent.trim().split(/\s+/).map(w => `<span class="wd">${w}</span>`).join(' ');
const words = [...man.querySelectorAll('.wd')];
const silSec = $('silhouette'), silImg = $('silImg'), silBand = $('silBand');
const camsSec = $('camere'), camUi = document.querySelector('.cams-ui');
const dots = $('camDots');
dots.innerHTML = SHOTS.map((s, i) => `<button aria-label="Inquadratura ${i + 1}: ${s.t}" data-i="${i}"></button>`).join('');
dots.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; const top = camsSec.offsetTop + (camsSec.offsetHeight - innerHeight) * ((i + 0.5) / SHOTS.length); if (lenis) lenis.scrollTo(top, { duration: 1.4 }); else scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' }); });
let camP = 0, curShot = -1;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const thou = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function onScroll() {
  const h = innerHeight;
  // hero zoom
  hv.style.transform = `scale(${1.04 + clamp01(scrollY / h) * 0.12})`;
  // silhouette
  const sr = silSec.getBoundingClientRect(), sp = clamp01(-sr.top / (sr.height - h));
  silImg.style.transform = `scale(${1.25 - sp * 0.25}) rotate(${(1 - sp) * -8}deg)`;
  silBand.style.transform = `translate(${10 - sp * 70}%, -50%)`;
  // manifesto
  const mr = man.getBoundingClientRect(), mp = clamp01((h * 0.85 - mr.top) / (mr.height + h * 0.35));
  const on = Math.round(mp * words.length); words.forEach((w, i) => w.classList.toggle('on', i < on));
  // rev
  const rb = document.querySelector('.rev').getBoundingClientRect(), rp = clamp01((h - rb.top) / (h * 0.7));
  $('revFill').style.width = (rp * 100) + '%'; $('revNum').textContent = thou(rp * 9000) + ' giri/min';
  // cameras
  const cr = camsSec.getBoundingClientRect(); camP = clamp01(-cr.top / (cr.height - h));
  $('camProg').style.width = (camP * 100) + '%';
  const idx = Math.min(SHOTS.length - 1, Math.floor(camP * SHOTS.length));
  if (idx !== curShot) {
    curShot = idx; camUi.classList.add('swap');
    setTimeout(() => { $('camTitle').textContent = SHOTS[idx].t; $('camText').textContent = SHOTS[idx].p; $('camIdx').textContent = String(idx + 1).padStart(2, '0'); camUi.classList.remove('swap'); }, reduce ? 0 : 250);
    dots.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', String(i === idx)));
  }
}
addEventListener('scroll', onScroll, { passive: true }); onScroll();

/* smooth scroll (Lenis) */
let lenis = null;
if (window.Lenis && !reduce) {
  lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true, anchors: true });
  lenis.on('scroll', onScroll);
  const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
  requestAnimationFrame(raf);
}

/* camera rig for the pinned section */
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), tA = new THREE.Vector3(), tB = new THREE.Vector3(), lookT = new THREE.Vector3(0, 0.5, 0);
const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
function shotPos(i, local, out) {
  const s = SHOTS[i];
  if (s.pos) return out.set(...s.pos);
  const a = 0.35 + local * Math.PI * 2; return out.set(Math.cos(a) * 7, 1.6, Math.sin(a) * 7);
}
function rig(t) {
  const f = camP * SHOTS.length, i = Math.min(SHOTS.length - 1, Math.floor(f)), local = f - i;
  // hold each shot for 60% of its slot, travel to the next in the remaining 40%
  const travel = clamp01((local - 0.6) / 0.4), k = ease(travel), j = Math.min(SHOTS.length - 1, i + 1);
  shotPos(i, i === SHOTS.length - 1 ? local : 0, vA); shotPos(j, 0, vB);
  tA.set(...SHOTS[i].tgt); tB.set(...SHOTS[j].tgt);
  const drift = reduce ? 0 : Math.sin(t * 0.4) * 0.08;
  const goal = vA.lerp(vB, i === SHOTS.length - 1 ? 0 : k); goal.y += drift;
  A.cam.position.lerp(goal, 0.08);
  lookT.lerp(tA.lerp(tB, i === SHOTS.length - 1 ? 0 : k), 0.08);
  A.cam.lookAt(lookT);
}

const clock = new THREE.Clock();
(function loop() {
  const t = clock.getElapsedTime();
  if (webgl) {
    if (A.visible && A.car) { rig(t); A.r.render(A.scene, A.cam); }
    if (B.visible && B.car) { B.ctl.update(); B.r.render(B.scene, B.cam); }
  }
  requestAnimationFrame(loop);
})();

/* ---------- counters + reveal ---------- */
const fmt = (v, d, sep) => sep ? thou(v) : v.toFixed(d).replace('.', ',');
const countIO = new IntersectionObserver((es) => es.forEach(e => {
  if (!e.isIntersecting) return; countIO.unobserve(e.target);
  const b = e.target, to = +b.dataset.to, d = +(b.dataset.dec || 0), sep = !!b.dataset.sep, t0 = performance.now(), dur = reduce ? 1 : 1600;
  const step = (now) => { const k = Math.min(1, (now - t0) / dur), e2 = 1 - Math.pow(1 - k, 4); b.textContent = fmt(to * e2, d, sep); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), { threshold: 0.5 });
document.querySelectorAll('.stat b').forEach(b => countIO.observe(b));
const upIO = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); upIO.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll('.perf-head,.det-head,.studio-head,.aero-copy,.aero-fig,.int-copy,.lineup h2,.cta h2').forEach(el => { el.classList.add('up'); upIO.observe(el); });
upIO.observe(document.querySelector('.accel'));

/* ---------- colour configurator ---------- */
const studioSec = $('colori'), sws = $('swatches'), cName = $('colorName');
sws.innerHTML = COLORS.map((c, i) => `<button class="sw" style="background:${c.c}" aria-label="${c.n}" aria-pressed="${i === 0}" data-i="${i}"></button>`).join('');
function setColor(i) {
  const c = COLORS[i];
  sws.querySelectorAll('.sw').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i === i)));
  studioSec.style.setProperty('--tint', c.bg);
  const [r, g, b] = [1, 3, 5].map(k => parseInt(c.bg.slice(k, k + 2), 16) / 255);
  studioSec.classList.toggle('on-dark', 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.35);
  cName.textContent = `${c.n} · ${c.it}`;
  if (c.base) { paint.mats.forEach(m => m.userData.uOn.value = 0); }
  else { paint.target.set(c.c); paint.mats.forEach(m => m.userData.uOn.value = 1); }
}
sws.addEventListener('click', e => { const b = e.target.closest('.sw'); if (b) setColor(+b.dataset.i); });
const lu = $('luList');
lu.innerHTML = COLORS.map((c, i) => `<li tabindex="0" data-i="${i}"><span class="n">911 GT3 RS<em>${c.n} · ${c.it}</em></span><span class="s">525 CV · 3,2 s · 296 km/h</span><span class="d" style="background:${c.c}"></span></li>`).join('');
const pick = (li) => { setColor(+li.dataset.i); if (lenis) lenis.scrollTo(studioSec, { duration: 1.4 }); else studioSec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
lu.addEventListener('click', e => { const li = e.target.closest('li'); if (li) pick(li); });
lu.addEventListener('keydown', e => { if (e.key === 'Enter') { const li = e.target.closest('li'); if (li) pick(li); } });
