// Scena 3D: UN solo renderer WebGL condiviso tra sezione "camere" e configuratore.
// Il canvas viene spostato nel contenitore della sezione visibile; si renderizza solo quando serve.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const GLB = 'assets/gt3rs-stemmi.glb';
const HDR = 'assets/hdr/studio_small_09_1k.hdr';
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const yieldMain = () => new Promise((res) => setTimeout(res, 0)); // spezza il lavoro in task brevi (meno blocco del main thread)
const easeIO = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

/* Inquadrature: [posizione, bersaglio]. Telefono = camera più larga e FOV maggiore. */
const SHOTS_D = [
  { p: [5.4, 0.75, 2.1], t: [1.0, 0.45, 0] },      // muso
  { p: [0.2, 0.9, 7.6], t: [0, 0.55, 0] },         // profilo
  { p: [2.7, 0.45, 2.9], t: [1.35, 0.35, 0.7] },   // ruote
  { p: [-4.6, 2.5, 2.6], t: [-1.5, 1.0, 0] },      // ala
  { p: [0.6, 11.0, 0.4], t: [0, 0, 0] },           // dall'alto
];
const SHOTS_M = [
  { p: [6.6, 0.85, 2.5], t: [1.1, 0.5, 0] },
  { p: [0.3, 1.2, 11.2], t: [0, 0.55, 0] },
  { p: [3.9, 0.7, 4.3], t: [1.4, 0.35, 0.7] },
  { p: [-6.6, 3.4, 3.6], t: [-1.5, 1.0, 0] },
  { p: [0.6, 14.5, 0.5], t: [0, 0, 0] },
];
const ORBIT = { a0: 0.38, y: 1.7 };

export async function createScene({ camsEl, studioEl, cockpitEl = null, onProgress = () => {}, reduce = false }) {
  const mobile = matchMedia('(max-width: 760px)').matches || matchMedia('(pointer: coarse)').matches;
  // fascia alta (iPhone Pro, desktop): risoluzione piena + riflessi; la qualità adattiva scala giù se i frame calano
  const hiTier = !mobile || (devicePixelRatio >= 3 && Math.min(screen.width, screen.height) >= 390);
  const MAXDPR = hiTier ? 2 : 1.5;
  let dpr = Math.min(devicePixelRatio || 1, MAXDPR);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const camsCam = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
  const studioCam = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
  const ckCam = new THREE.PerspectiveCamera(62, 1, 0.01, 60); // al posto di guida
  camsCam.position.set(...SHOTS_D[0].p);
  let studioInit = false;
  const controls = new OrbitControls(studioCam, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, enablePan: false, minDistance: 4.6, maxDistance: 12, maxPolarAngle: Math.PI / 2.04, autoRotate: !reduce, autoRotateSpeed: 0.8, enabled: false });
  canvas.style.touchAction = 'auto';
  controls.target.set(0, 0.55, 0); studioCam.position.set(-6.4, 2.1, 6.2);

  /* ---------- HDRI da studio + modello (in parallelo, con avanzamento reale) ---------- */
  const prog = { glb: 0, hdr: 0 };
  const report = () => onProgress({ ...prog });
  const hdrP = new Promise((res, rej) => {
    new RGBELoader().load(HDR, (tex) => {
      const pm = new THREE.PMREMGenerator(renderer);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      scene.environment = pm.fromEquirectangular(tex).texture;
      tex.dispose(); pm.dispose(); prog.hdr = 1; report(); res();
    }, (e) => { if (e.total) { prog.hdr = e.loaded / e.total; report(); } }, rej);
  });
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const glbP = new Promise((res, rej) => loader.load(GLB, res, (e) => { if (e.total) { prog.glb = e.loaded / e.total; report(); } }, rej));
  const [gltf] = await Promise.all([glbP, hdrP.catch(() => {})]);

  await yieldMain();
  /* ---------- materiali ---------- */
  const paintMats = [], headMats = [], tailMats = [], lampMeshes = { head: [], tail: [] };
  const PAINT0 = new THREE.Color('#7f8c99');
  const root = gltf.scene;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const old = o.material, n = (old.name || '').toLowerCase();
    old.envMapIntensity = 1.0;
    if (n.includes('carpaint')) {
      // vernice vera: MeshPhysicalMaterial con clearcoat
      const m = new THREE.MeshPhysicalMaterial();
      THREE.MeshStandardMaterial.prototype.copy.call(m, old);
      m.name = old.name; m.color.copy(PAINT0); m.metalness = 0.55; m.roughness = 0.34;
      m.clearcoat = 1; m.clearcoatRoughness = 0.035; m.envMapIntensity = 1.25;
      o.material = m; paintMats.push(m); old.dispose();
    } else if (n.includes('glass')) {
      old.transparent = true; old.depthWrite = false; old.opacity = n.includes('black') ? 0.94 : (n.includes('int') ? 0.15 : 0.3);
      old.color.set('#0a0c0e'); old.metalness = 0.1; old.roughness = 0.04; old.envMapIntensity = 1.6;
    } else if (n.includes('headlight')) {
      old.emissive = new THREE.Color('#e6eeff'); old.emissiveIntensity = 0; headMats.push(old); lampMeshes.head.push(o);
    } else if (n.includes('brakelight') || n.includes('taillight')) {
      old.emissive = new THREE.Color('#ff1424'); old.emissiveIntensity = 0.15; tailMats.push(old); lampMeshes.tail.push(o);
    }
  });

  await yieldMain();
  /* normalizza: lunghezza 4,57 m, centrata, appoggiata a terra, muso verso +X */
  root.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
  if (size.z > size.x) root.rotation.y = Math.PI / 2;
  root.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(root); size = box.getSize(new THREE.Vector3());
  root.scale.multiplyScalar(4.57 / size.x); root.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(root);
  const c0 = box.getCenter(new THREE.Vector3()); root.position.x -= c0.x; root.position.z -= c0.z; root.position.y -= box.min.y;
  root.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(root);
  { // l'ala è nella parte alta e posteriore: se è verso +X, ruota
    let sum = 0, n = 0; const v = new THREE.Vector3(), yCut = box.min.y + (box.max.y - box.min.y) * 0.82;
    root.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 7) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y > yCut) { sum += v.x; n++; } } });
    if (n && sum / n > 0) root.rotation.y += Math.PI;
  }
  const car = new THREE.Group(); car.add(root); scene.add(car);
  car.updateMatrixWorld(true);

  /* ---------- abitacolo: perni per lancetta del contagiri e pedale dell'acceleratore ---------- */
  const ck = { needle: null, pedal: null, eye: new THREE.Vector3(), base: -0.16, yaw: 0, pitch: 0, yawT: 0, pitchT: 0, rpm: 900, thr: 0 };
  {
    const needles = ['TwiXeR_992_needle_tacho', 'TwiXeR_992_needle_tacho_9000'].map((n) => root.getObjectByName(n)).filter(Boolean);
    if (needles.length) {
      const hub = new THREE.Box3().setFromObject(needles[0].children[1] || needles[0]).getCenter(new THREE.Vector3());
      const pv = new THREE.Group(); pv.position.copy(hub); car.add(pv); pv.updateMatrixWorld(true);
      needles.forEach((nd) => pv.attach(nd)); ck.needle = pv;
    }
    const gp = root.getObjectByName('TwiXeR_992_gaspedal');
    if (gp) {
      const b = new THREE.Box3().setFromObject(gp); const top = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2);
      const pv = new THREE.Group(); pv.position.copy(top); car.add(pv); pv.updateMatrixWorld(true); pv.attach(gp); ck.pedal = pv;
    }
    const seat = root.getObjectByName('TwiXeR_992_seat_FL'), wheel = root.getObjectByName('TwiXeR_992_steer_3');
    const sb = seat ? new THREE.Box3().setFromObject(seat) : null, wc = wheel ? new THREE.Box3().setFromObject(wheel).getCenter(new THREE.Vector3()) : new THREE.Vector3(0.28, 0.85, -0.34);
    ck.eye.set(sb ? sb.min.x + (sb.max.x - sb.min.x) * 0.5 : -0.14, sb ? sb.max.y - 0.13 : 1.09, wc.z);
    ck.wheel = wc;
  }
  const ckLight = new THREE.PointLight(0xfff1e6, 0, 2.4, 1.6); ckLight.position.set(0.05, 1.22, -0.1); scene.add(ckLight);

  await yieldMain();
  /* ---------- luci: chiarore dei fari e dei fanali (sprite additivi) ---------- */
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const glows = [];
  const addGlow = (mesh, color, dir, scale) => {
    const b = new THREE.Box3().setFromObject(mesh), p = b.getCenter(new THREE.Vector3()); p.x += dir * 0.05;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.copy(p); sp.scale.setScalar(scale); scene.add(sp); glows.push({ sp, max: 1, dir });
  };
  lampMeshes.head.forEach((m) => addGlow(m, 0xcfe0ff, 1, 0.3));
  lampMeshes.tail.forEach((m) => addGlow(m, 0xff2030, -1, 0.28));

  await yieldMain();
  /* ---------- pavimento nero riflettente (riflesso = copia specchiata, solo desktop) ---------- */
  const floorTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const r = g.createRadialGradient(128, 128, 20, 128, 128, 128); r.addColorStop(0, '#fff'); r.addColorStop(.38, '#e8e8e8'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(13, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050607, transparent: true, opacity: 0.86, alphaMap: floorTex, depthWrite: false }));
  floor.position.y = -0.002; floor.renderOrder = 2; scene.add(floor);
  const mirror = new THREE.Group();
  let mirrorOn = hiTier;
  if (mirrorOn) { mirror.add(root.clone(true)); mirror.scale.y = -1; scene.add(mirror); }

  await yieldMain();
  /* ---------- ombra a contatto morbida: calcolata UNA volta (la macchina è ferma) ---------- */
  const shadow = (() => {
    const S = 7.4, RES = mobile ? 256 : 512;
    const rtA = new THREE.WebGLRenderTarget(RES, RES), rtB = new THREE.WebGLRenderTarget(RES, RES);
    const cam = new THREE.OrthographicCamera(-S / 2, S / 2, S / 2, -S / 2, 0, 1.8); cam.rotation.x = Math.PI / 2;
    const depth = new THREE.MeshDepthMaterial(); depth.depthTest = false; depth.depthWrite = false;
    depth.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * 1.15 );'); };
    const tmp = new THREE.Scene(); tmp.overrideMaterial = depth;
    const blurMat = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D t;uniform vec2 d;varying vec2 u;void main(){vec4 s=texture2D(t,u)*.2270;s+=(texture2D(t,u+d*1.3846)+texture2D(t,u-d*1.3846))*.3162;s+=(texture2D(t,u+d*3.2308)+texture2D(t,u-d*3.2308))*.0703;gl_FragColor=s;}',
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMat); const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pass = (src, dst, dx, dy) => { blurMat.uniforms.t.value = src.texture; blurMat.uniforms.d.value.set(dx / RES, dy / RES); renderer.setRenderTarget(dst); renderer.clear(); renderer.render(qs, qc); };
    const dummy = root.clone(true); tmp.add(dummy);
    renderer.setRenderTarget(rtA); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(tmp, cam);
    for (const r of [2.6, 1.6, 0.9]) { pass(rtA, rtB, r, 0); pass(rtB, rtA, 0, r); }
    renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 0);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: rtA.texture, transparent: true, depthWrite: false, opacity: 0.9 }));
    plane.position.y = 0.003; plane.renderOrder = 3; scene.add(plane); rtB.dispose();
    return plane;
  })();

  /* luci della scena (l'HDRI fa quasi tutto): un tocco di luce principale e un contro-taglio */
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(4, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xaec4ff, 1.1); rim.position.set(-6, 3, -5); scene.add(rim);

  /* ---------- modalità e dimensionamento ---------- */
  let mode = null, host = null, W = 1, H = 1;
  const activeCam = () => mode === 'studio' ? studioCam : mode === 'cockpit' ? ckCam : camsCam;
  function fit() {
    if (!host) return;
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    W = w; H = h; renderer.setSize(w, h, false);
    if (!studioInit && mode === 'studio') { studioInit = true; const d = w < 700 ? 8.4 : w / h < 1.5 ? 7.6 : 6.5; studioCam.position.set(-0.69 * d, 0.23 * d, 0.67 * d); }
    const narrow = w < 700;
    for (const c of [camsCam, studioCam]) { c.aspect = w / h; c.fov = narrow ? 44 : (w / h < 1.2 ? 38 : 32); c.userData.base = c.fov; c.updateProjectionMatrix(); }
    ckCam.aspect = w / h; ckCam.fov = w / h < 0.8 ? 78 : w / h < 1.3 ? 68 : 58; ckCam.updateProjectionMatrix(); ck.base = w / h < 0.8 ? -0.34 : -0.16;
    shots = narrow || w / h < 0.9 ? SHOTS_M : SHOTS_D; buildPaths();
    needsRender = true;
  }
  function setMode(m, el) {
    mode = m; if (!m) return;
    if (canvas.parentElement !== el) el.prepend(canvas);
    host = el;
    controls.enabled = m === 'studio';
    /* OrbitControls imposta touch-action:none sul canvas: su iPhone bloccava lo scroll della pagina. In 3D scorre sempre; nel configuratore solo il gesto orizzontale ruota. */
    canvas.style.touchAction = m === 'cams' ? 'auto' : 'pan-y';
    canvas.style.pointerEvents = m === 'cams' ? 'none' : 'auto';
    canvas.style.cursor = m === 'cockpit' ? 'grab' : '';
    mirror.visible = m === 'cams' && mirrorOn;
    floor.visible = m === 'cams';
    shadow.visible = m !== 'cockpit';
    shadow.material.opacity = m === 'cams' ? 0.95 : 0.7;
    rim.intensity = m === 'cams' ? 1.1 : m === 'cockpit' ? 0.7 : 0.5;
    ckLight.intensity = m === 'cockpit' ? 1.6 : 0;
    renderer.toneMappingExposure = m === 'cams' ? 1.0 : m === 'cockpit' ? 1.3 : 1.12;
    for (const g of glows) g.sp.visible = m === 'cams';
    fit();
  }
  new ResizeObserver(() => fit()).observe(camsEl); new ResizeObserver(() => fit()).observe(studioEl);
  if (cockpitEl) new ResizeObserver(() => fit()).observe(cockpitEl);

  /* ---------- abitacolo: guardarsi intorno trascinando (con inerzia), giri motore ---------- */
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (mode !== 'cockpit') return; drag = { x: e.clientX, y: e.clientY, yaw: ck.yawT, pitch: ck.pitchT }; canvas.style.cursor = 'grabbing'; });
  addEventListener('pointermove', (e) => {
    if (!drag || mode !== 'cockpit') return;
    const k = 2.2 / Math.max(320, W);
    ck.yawT = Math.max(-1.25, Math.min(1.25, drag.yaw - (e.clientX - drag.x) * k * 1.6));
    ck.pitchT = Math.max(-0.45, Math.min(0.32, drag.pitch - (e.clientY - drag.y) * k));
  }, { passive: true });
  const endDrag = () => { if (drag) { drag = null; if (mode === 'cockpit') canvas.style.cursor = 'grab'; } };
  addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
  /* lancetta: a riposo punta in alto; sul quadrante 992 lo zero è in basso a sinistra, 9.000 in basso a destra */
  const NEEDLE_ZERO = -2.5, NEEDLE_SWEEP = 4.24; // radianti, attorno all'asse X (il quadrante guarda verso il pilota)
  function setRpm(rpm, thr = 0) { ck.rpm = rpm; ck.thr = thr; }

  /* ---------- percorso di camera: CatmullRom, guidato dallo scroll ---------- */
  let shots = SHOTS_D, posCurve, tgtCurve;
  function buildPaths() {
    const orbitStart = orbitPos(0, new THREE.Vector3());
    const P = shots.map((s) => new THREE.Vector3(...s.p)).concat(orbitStart);
    const T = shots.map((s) => new THREE.Vector3(...s.t)).concat(new THREE.Vector3(0, 0.5, 0));
    posCurve = new THREE.CatmullRomCurve3(P, false, 'centripetal'); tgtCurve = new THREE.CatmullRomCurve3(T, false, 'centripetal');
  }
  const orbitR = () => shots === SHOTS_M ? 10.2 : 7.2;
  function orbitPos(local, out) { const a = ORBIT.a0 + local * Math.PI * 2; return out.set(Math.cos(a) * orbitR(), ORBIT.y, Math.sin(a) * orbitR()); }
  buildPaths();
  const N = 6; let camP = 0, needsRender = true;
  const goalP = new THREE.Vector3(), goalT = new THREE.Vector3(), lookAt = new THREE.Vector3(1, 0.45, 0), tmpV = new THREE.Vector3();
  function setProgress(p) { camP = clamp01(p); }
  function currentShot() { return Math.min(N - 1, Math.floor(camP * N)); }
  function pose(p, outP, outT) {
    const f = p * N, i = Math.min(N - 1, Math.floor(f)), local = f - i;
    if (i === N - 1) { orbitPos(local, outP); outT.set(0, 0.5, 0); return; }
    const travel = easeIO(clamp01((local - 0.58) / 0.42)); // 58% fermo sull'inquadratura, 42% di viaggio
    const u = (i + travel) / (N - 1);
    posCurve.getPoint(u, outP); tgtCurve.getPoint(u, outT);
  }

  /* ---------- luci auto in funzione dello scroll ---------- */
  function lamps(p) {
    const head = smooth(0.01, 0.12, p) * (0.9 + 0.1 * Math.sin(p * 40));
    const tail = 0.15 + 0.85 * Math.max(smooth(0.42, 0.56, p), smooth(0.84, 0.95, p));
    headMats.forEach((m) => { m.emissiveIntensity = 2.6 * head; });
    tailMats.forEach((m) => { m.emissiveIntensity = 0.2 + 2.2 * tail; });
    glows.forEach((g) => { const k = g.dir > 0 ? head : tail; g.sp.material.opacity = 0.85 * k; });
  }

  /* ---------- colore vernice ---------- */
  const tmpC = new THREE.Color(), fromC = new THREE.Color(), toC = new THREE.Color();
  const paintNow = new THREE.Color().copy(PAINT0);
  const applyPaint = () => { paintMats.forEach((m) => m.color.copy(paintNow)); needsRender = true; };
  applyPaint();
  let paintTween = null;
  function setPaint(hex, dur = 0.9) {
    toC.set(hex); fromC.copy(paintNow);
    if (paintTween) paintTween.kill();
    if (!dur || !window.gsap) { paintNow.copy(toC); applyPaint(); return; }
    const o = { t: 0 };
    paintTween = window.gsap.to(o, { t: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => { paintNow.copy(fromC).lerp(toC, o.t); applyPaint(); } });
  }

  /* ---------- render: chiamato dal ticker GSAP, solo se una sezione è visibile ---------- */
  let vel = 0, velTarget = 0;
  function setVelocity(v) { velTarget = v; }
  let slow = 0, frames = 0, last = 0, t0 = performance.now();
  function render(time, dt) {
    if (!mode) return;
    if (mode === 'cams') {
      pose(camP, goalP, goalT);
      const k = 1 - Math.exp(-dt * 7);
      camsCam.position.lerp(goalP, k); lookAt.lerp(goalT, k);
      if (!reduce) camsCam.position.y += Math.sin(time * 0.5) * 0.0015;
      camsCam.lookAt(lookAt);
      lamps(camP);
      // luce che scorre sulla carrozzeria mentre la camera si muove
      const a = camP * Math.PI * 2.4; key.position.set(Math.cos(a) * 6, 4.5, Math.sin(a) * 6);
      vel += (velTarget - vel) * (1 - Math.exp(-dt * 6));
      const fovBase = camsCam.userData.base || camsCam.fov; camsCam.userData.base = fovBase;
      const f = fovBase - Math.min(4, Math.abs(vel) * 0.0035); if (Math.abs(camsCam.fov - f) > 0.01) { camsCam.fov = f; camsCam.updateProjectionMatrix(); }
    } else if (mode === 'cockpit') {
      const k = 1 - Math.exp(-dt * 6);
      ck.yaw += (ck.yawT - ck.yaw) * k; ck.pitch += (ck.pitchT - ck.pitch) * k;
      if (!drag) { ck.yawT *= 1 - Math.min(1, dt * 0.25); ck.pitchT *= 1 - Math.min(1, dt * 0.25); } // torna piano davanti
      const r01 = clamp01((ck.rpm - 900) / 8100);
      const shake = reduce ? 0 : 0.0007 + 0.0022 * r01 * r01;
      ckCam.position.copy(ck.eye); ckCam.position.y += Math.sin(time * 61) * shake; ckCam.position.z += Math.sin(time * 47) * shake * 0.6;
      const dir = tmpV.set(Math.cos(ck.pitch + ck.base) * Math.cos(ck.yaw), Math.sin(ck.pitch + ck.base), -Math.cos(ck.pitch + ck.base) * Math.sin(ck.yaw));
      ckCam.lookAt(goalT.copy(ckCam.position).add(dir));
      if (ck.needle) ck.needle.rotation.x = NEEDLE_ZERO + NEEDLE_SWEEP * clamp01(ck.rpm / 9000);
      if (ck.pedal) ck.pedal.rotation.z += ((-0.26 * ck.thr) - ck.pedal.rotation.z) * Math.min(1, dt * 18);
    } else { controls.update(); }
    renderer.render(scene, activeCam());
    // qualità adattiva: se i frame sono lenti scende la risoluzione (mai sotto 1)
    if (dt > 0.021) slow++; else slow = Math.max(0, slow - 1);
    if (++frames > 40 && slow > 20) {
      slow = 0; frames = 0;
      if (mirrorOn && mode === 'cams') { mirrorOn = false; mirror.visible = false; }   // 1° passo: via i riflessi
      else if (dpr > 1.25) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); fit(); }   // 2° passo: meno pixel
    }
  }
  // primo frame subito, così nessun lampo vuoto
  camsCam.position.set(...shots[0].p); lookAt.set(...shots[0].t);

  return { setMode, setProgress, setVelocity, setPaint, setRpm, hasCockpit: !!cockpitEl, render, currentShot, get mobile() { return mobile; }, shotCount: N, canvas, renderer };
}
