/* 911 GT3 RS — Alessio Nichetti
   Un solo ticker (GSAP) guida: Lenis (scroll), ScrollTrigger, rendering 3D. Nessun altro requestAnimationFrame. */
import { createEngineAudio } from './audio.js';
const gsap = window.gsap, ST = window.ScrollTrigger, SplitText = window.SplitText, Lenis = window.Lenis;
const $ = (id) => document.getElementById(id);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const thou = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const root = document.documentElement;

const COLORS = [
  { n: 'Ice Grey', it: 'Grigio ghiaccio · come quella dell’apertura', c: '#7f8c99', bg: '#7d8a96' },
  { n: 'Guards Red', it: 'Rosso Indiano', c: '#b5121b', bg: '#8a1c1f' },
  { n: 'Shark Blue', it: 'Blu Squalo', c: '#1d4fa3', bg: '#2a4c8a' },
  { n: 'Python Green', it: 'Verde Python', c: '#62b32a', bg: '#4e8a2a' },
  { n: 'Lava Orange', it: 'Arancio Lava', c: '#ef6a17', bg: '#c4601f' },
  { n: 'Racing Yellow', it: 'Giallo Racing', c: '#f0c010', bg: '#c9a126' },
  { n: 'Chalk', it: 'Gesso', c: '#b8b2a5', bg: '#a8a395' },
  { n: 'GT Silver', it: 'Argento GT', c: '#a8aaac', bg: '#8e9092' },
  { n: 'White', it: 'Bianco', c: '#ecebe6', bg: '#c4c3be' },
  { n: 'Black', it: 'Nero', c: '#141414', bg: '#43474c' },
];
const SHOTS = [
  { t: 'Il muso.', p: "Fari a quattro punti, radiatore centrale e cofano in carbonio con le prese d'aria." },
  { t: 'Il profilo.', p: 'Passaruota allargati, prese sulle portiere e la linea del tetto che scende verso il motore.' },
  { t: 'Le ruote.', p: 'Cerchi forgiati con dado centrale e pinze gialle in ceramica. 408 mm davanti.' },
  { t: "L'ala.", p: 'Collo di cigno con DRS: si apre in rettilineo, si chiude in frenata.' },
  { t: "Dall'alto.", p: 'Carreggiate larghe, abitacolo stretto. La forma di sempre, tirata al limite.' },
  { t: 'Il giro.', p: 'Un giro completo intorno alla macchina, alla luce dello studio.' },
];

/* ======================================================================
   Se GSAP non arriva (CDN bloccata) il sito resta leggibile, senza animazioni.
   ====================================================================== */
if (!gsap || !ST) {
  $('loader')?.remove(); $('cursor')?.remove();
  document.body.insertAdjacentHTML('afterbegin', '<p style="position:fixed;z-index:999;bottom:8px;left:8px;font:12px sans-serif;color:#999">Animazioni non disponibili</p>');
} else boot();

function boot() {
  gsap.registerPlugin(ST, ...(SplitText ? [SplitText] : []));
  ST.config({ ignoreMobileResize: true });
  root.classList.add('gx');
  if (reduce) root.classList.add('rm');
  gsap.ticker.lagSmoothing(0);

  /* ---------- scroll fluido: Lenis nello stesso ticker di GSAP ---------- */
  let lenis = null, audio = null; const zones = new Set(); const zone = (n, v) => { v ? zones.add(n) : zones.delete(n); audio?.active(zones.size > 0); };
  if (Lenis && !reduce) {
    lenis = new Lenis({ lerp: 0.078, smoothWheel: true, wheelMultiplier: 0.9 });
    lenis.on('scroll', (e) => { ST.update(); audio?.scroll(e.velocity); });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    lenis.stop();
  }
  if (!lenis) document.body.classList.add('locked');
  const scrollToEl = (target, opts = {}) => {
    const el = typeof target === 'string' ? document.querySelector(target) : target; if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.6, easing: (x) => 1 - Math.pow(1 - x, 4), offset: 0, ...opts });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };


  /* ---------- suono motore (opzionale, si attiva con un tocco) ---------- */
  const sndBtn = $('snd');
  if (sndBtn) {
    audio = createEngineAudio({ gsap });
    sndBtn.addEventListener('click', () => {
      const turnOn = !audio.on;
      const p = turnOn ? audio.enable() : (audio.disable(), Promise.resolve(true)); // enable() parte subito, dentro il tocco
      sndBtn.setAttribute('aria-pressed', String(turnOn));
      sndBtn.querySelector('b').textContent = turnOn ? 'on' : 'off'; sndBtn.setAttribute('aria-label', turnOn ? 'Disattiva il suono del motore' : 'Attiva il suono del motore');
      p.then((ok) => { if (turnOn) { if (ok) audio.active(zones.size > 0); else { sndBtn.setAttribute('aria-pressed', 'false'); sndBtn.querySelector('b').textContent = 'off'; } } });
    });
  }
  document.addEventListener('visibilitychange', () => audio?.pauseHidden(document.hidden));

  /* ---------- hero 4K (immagine Higgsfield) ---------- */
  const hv = $('heroVideo');

  /* ======================================================================
     LOADER con avanzamento reale: modello 3D + HDRI + video + font
     ====================================================================== */
  const W = { fonts: 0.05, video: 0.2, glb: 0.55, hdr: 0.2 }, got = { fonts: 0, video: 0, glb: 0, hdr: 0 };
  let shown = 0, loaded = false, introDone = false;
  const target = () => Object.keys(W).reduce((a, k) => a + W[k] * got[k], 0) * 100;
  const mark = (k, v) => { got[k] = Math.max(got[k], Math.min(1, v)); };
  document.fonts.ready.then(() => mark('fonts', 1));
  const himg = $('heroImg'), clip = $('heroClip');
  const imgDone = () => mark('video', 1);
  if (himg.complete && himg.naturalWidth) imgDone(); else { himg.addEventListener('load', imgDone); himg.addEventListener('error', imgDone); }
  setTimeout(imgDone, 9000);

  const pctEl = $('pct'), lineEl = $('ldLine'), subEl = $('ldSub');
  const subs = [[0, 'Carico il modello 3D'], [55, 'Studio le luci'], [85, 'Accendo i fari'], [99, 'Pronto']];
  const loaderTick = (t, dtMs) => {
    if (introDone) return;
    const goal = (got.video >= 1 && got.fonts >= 1 && performance.now() > 3500) ? Math.max(target(), 100) : target(); // video+font pronti e >3,5 s: non aspettare oltre il 3D
    shown += (goal - shown) * Math.min(1, dtMs / 1000 * 5) + 0.02;
    shown = Math.min(shown, goal + 0.0001 >= 99.9 ? 100 : goal);
    pctEl.textContent = Math.floor(shown);
    lineEl.style.transform = `scaleX(${clamp01(shown / 100)})`;
    subEl.textContent = [...subs].reverse().find(([v]) => shown >= v)[1];
    if (shown >= 99.5 && !loaded) { loaded = true; intro(); }
  };
  gsap.ticker.add(loaderTick);
  setTimeout(() => { mark('glb', 1); mark('hdr', 1); }, 7000); // connessione lenta: il sito parte, il 3D finisce di caricarsi in background
  setTimeout(() => { if (!loaded) { Object.keys(got).forEach((k) => mark(k, 1)); } }, 16000); // rete lentissima: non bloccare per sempre


  /* ======================================================================
     AL VOLANTE: tieni premuto «Gas» → giri su fino al limitatore, lancetta e pedale nel 3D, suono reale
     ====================================================================== */
  const ck = { rpm: 900, thr: 0, lim: 0, shown: -1 };
  const ckRpm = $('ckRpm'), ckLeds = $('ckLeds'), ckGas = $('ckGas'), leds = ckLeds ? [...ckLeds.children] : [];
  function cockpitTick(dt) {
    if (!ckGas) return;
    if (ck.thr) {
      ck.rpm += (2600 + (9300 - ck.rpm) * 1.9) * dt;               // sale veloce, poi tira fino in fondo
      if (ck.rpm >= 9000) { ck.rpm = 8550; ck.lim = 0.12; }         // limitatore: rimbalzo
    } else ck.rpm += (900 - ck.rpm) * Math.min(1, dt * 1.7);        // rilascio: scende con inerzia
    ck.lim = Math.max(0, ck.lim - dt);
    if (!vis.cockpit) return;
    scene3d?.setRpm(ck.rpm, ck.thr);
    if (audio?.on) audio.gauge(ck.rpm);
    const r = Math.round(ck.rpm / 10) * 10;
    if (r !== ck.shown) { ck.shown = r; ckRpm.textContent = thou(r); }
    const lit = Math.max(0, Math.min(10, Math.round((ck.rpm - 5500) / 330)));
    leds.forEach((l, i) => { l.className = i < lit ? (i < 4 ? 'g' : i < 7 ? 'y' : 'r') : ''; });
    ckLeds.classList.toggle('lim', ck.lim > 0 && Math.sin(performance.now() / 40) > 0);
  }
  if (ckGas) {
    const press = (e) => {
      if (e) e.preventDefault();
      if (audio && !audio.on) sndBtn?.click(); // il primo colpo di gas accende anche il suono (stesso tocco: va bene per iOS)
      ck.thr = 1; ckGas.classList.add('on');
      if (e && e.pointerId != null) ckGas.setPointerCapture?.(e.pointerId);
    };
    const release = () => { ck.thr = 0; ckGas.classList.remove('on'); };
    ckGas.addEventListener('pointerdown', press);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => ckGas.addEventListener(t, release));
    ckGas.addEventListener('contextmenu', (e) => e.preventDefault());
    ckGas.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(e); });
    ckGas.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });
    addEventListener('blur', release);
    ST.create({ trigger: '#volante', start: 'top bottom', end: 'bottom top', onToggle: (s) => { vis.cockpit = s.isActive; applyMode(); if (!s.isActive) { release(); audio?.gaugeOff(); } } });
    ST.create({ trigger: '#volante', start: 'top 60%', end: 'bottom 40%', onToggle: (s) => { zone('cockpit', s.isActive); document.body.classList.toggle('on3d', s.isActive || document.body.classList.contains('in-cams')); } });
  }

  /* ======================================================================
     3D (un solo renderer condiviso). Import dinamico: se Three non carica, il sito vive lo stesso.
     ====================================================================== */
  const camsEl = $('camsCanvas'), studioEl = $('studioCanvas'), ckEl = $('ckCanvas');
  let scene3d = null;
  const vis = { cams: false, studio: false, cockpit: false }; let curMode = null;
  const applyMode = () => {
    if (!scene3d) return;
    const m = vis.cams ? 'cams' : vis.cockpit ? 'cockpit' : vis.studio ? 'studio' : null;
    if (m === curMode) return; curMode = m;
    scene3d.setMode(m, m === 'cams' ? camsEl : m === 'cockpit' ? ckEl : studioEl);
  };
  (async () => {
    try {
      const { createScene } = await import('./scene.js');
      scene3d = await createScene({ camsEl, studioEl, cockpitEl: ckEl, reduce, onProgress: (p) => { mark('glb', p.glb); mark('hdr', p.hdr); } });
      mark('glb', 1); mark('hdr', 1);
      $('camsLoading').classList.add('done');
      scene3d.setPaint(COLORS[currentColor].c, 0);
      applyMode(); ST.refresh();
      gsap.ticker.add((time, dt) => { cockpitTick(dt / 1000); scene3d.render(time, dt / 1000); });
    } catch (e) {
      console.warn('3D non disponibile:', e && e.message);
      $('camsLoading').textContent = 'Il modello 3D non è disponibile su questo dispositivo.';
      mark('glb', 1); mark('hdr', 1);
    }
  })();

  /* ======================================================================
     INTRO: la linea esplode, le due metà si aprono, il titolo entra lettera per lettera
     ====================================================================== */
  const mega = $('mega');
  const splitMega = SplitText ? SplitText.create(mega, { type: 'chars', mask: 'chars' }) : null;
  mega.style.visibility = 'visible';
  if (splitMega) gsap.set(splitMega.chars, { yPercent: 118, rotate: 5, transformOrigin: '0% 100%' });
  gsap.set(hv, { scale: 1.3 });

  /* deriva lenta tipo «camera operator» sull'immagine hero */
  let clipOn = false;
  /* la clip hero si ferma quando non si vede: meno lavoro mentre si scorre */
  if (clip && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => { if (!clipOn) return; e.isIntersecting ? clip.play().catch(() => {}) : clip.pause(); }).observe($('top'));
  /* clip Higgsfield: parte dopo l'intro e sfuma sopra il 4K; se non parte resta la deriva lenta */
  function heroClip() {
    if (reduce) return;
    if (navigator.connection && navigator.connection.saveData) return heroDrift();
    clip.src = innerWidth <= 760 ? 'assets/video/hero-720.mp4' : 'assets/video/hero-1080.mp4';
    clip.addEventListener('playing', () => { clipOn = true; clip.classList.add('on'); }, { once: true });
    clip.play().catch(() => {});
    setTimeout(() => { if (!clipOn) heroDrift(); }, 3500);
  }
  function heroDrift() { gsap.to(hv, { scale: innerWidth<=760 ? 1.05 : 1.12, xPercent: -1.2, duration: 18, ease: 'sine.inOut', yoyo: true, repeat: -1 }); }

  function intro() {
    const tl = gsap.timeline({ onComplete: () => { introDone = true; $('loader').remove(); lenis?.start(); document.body.classList.remove('locked'); ST.refresh(); heroClip(); } });
    $('loader').querySelector('.ld-ui').style.mixBlendMode = 'normal';
    tl.to(lineEl, { boxShadow: '0 0 60px 8px rgba(255,255,255,.9)', duration: 0.35, ease: 'power2.out' })
      .to('.ld-ui', { opacity: 0, duration: 0.4, ease: 'power2.in' }, '<')
      .to('.ld-top', { yPercent: -100, duration: 1.25, ease: 'expo.inOut' }, '>-0.05')
      .to('.ld-bot', { yPercent: 100, duration: 1.25, ease: 'expo.inOut' }, '<')
      .to('.ld-line', { opacity: 0, duration: 0.5 }, '<0.1')
      .to(hv, { scale: 1.06, duration: 2.4, ease: 'expo.out' }, '<0.1')
      .to(splitMega ? splitMega.chars : mega, { yPercent: 0, rotate: 0, duration: 1.5, ease: 'expo.out', stagger: 0.055 }, '<0.35')
      .to('[data-fade]', { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out', stagger: 0.15 }, '<0.5');
    if (reduce) tl.progress(1);
  }

  /* ======================================================================
     TITOLI: righe + lettere con maschera
     ====================================================================== */
  gsap.set('[data-fade]', { y: 16 });
  $$('[data-split]').forEach((el) => {
    if (!SplitText || reduce) { el.style.visibility = 'visible'; return; }
    // divisione in righe/lettere solo quando il titolo si avvicina (avvio più leggero)
    ST.create({ trigger: el, start: 'top 140%', once: true, onEnter: () => SplitText.create(el, {
      type: 'lines,chars', mask: 'lines', autoSplit: true,
      onSplit: (self) => {
        const tw = gsap.from(self.chars, { yPercent: 115, rotate: 4, transformOrigin: '0% 100%', duration: 1.35, ease: 'expo.out', stagger: { each: 0.018, from: 'start' }, scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
        el.style.visibility = 'visible';
        return tw;
      },
    }) });
  });
  if (!reduce) $$('[data-up]').forEach((el) => gsap.fromTo(el, { y: 36, opacity: 0 }, { y: 0, opacity: 1, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
  else gsap.set('[data-up],[data-fade]', { opacity: 1, y: 0 });

  /* ======================================================================
     HERO: parallasse in uscita
     ====================================================================== */
  if (!reduce) {
    gsap.to(hv, { yPercent: 10, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-copy', { yPercent: -18, opacity: 0.0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '70% top', scrub: true } });
  }

  /* ======================================================================
     SILHOUETTE: la foto si apre da una fessura, la banda attraversa lo schermo
     ====================================================================== */
  {
    const photo = $('silPhoto'), img = photo.querySelector('img'), band = $('silBand');
    gsap.set(band, { yPercent: -50, x: () => innerWidth });
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#silhouette', start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true } });
    tl.fromTo(photo, { clipPath: 'inset(46% 0% 46% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.3, ease: 'power2.inOut' }, 0)
      .fromTo(img, { scale: 1.45 }, { scale: 1.02, duration: 1 }, 0)
      .to(band, { x: () => -band.offsetWidth - 40, duration: 0.7 }, 0.25);
  }

  /* ======================================================================
     MANIFESTO parola per parola + marquee sensibile alla velocità
     ====================================================================== */
  {
    const man = $('manifesto');
    man.innerHTML = man.textContent.trim().split(/\s+/).map((w) => `<span class="wd">${w}</span>`).join(' ');
    if (reduce) gsap.set('.wd', { opacity: 1 });
    else gsap.fromTo('.wd', { opacity: 0.5 }, { opacity: 1, stagger: 0.12, ease: 'none', scrollTrigger: { trigger: man, start: 'top 78%', end: 'bottom 52%', scrub: true } });
    const track = $('marquee');
    if (!reduce) {
      const mq = gsap.to(track, { xPercent: -50, duration: 36, ease: 'none', repeat: -1 });
      ST.create({ trigger: '.marquee', start: 'top bottom', end: 'bottom top', onToggle: (s) => (s.isActive ? mq.play() : mq.pause()), onUpdate: (s) => gsap.to(mq, { timeScale: s.direction * Math.min(5, 1 + Math.abs(s.getVelocity()) / 600), duration: 0.4, overwrite: true }) });
    }
  }

  /* ======================================================================
     NUMERI: contatori sincronizzati allo scroll
     ====================================================================== */
  const fmt = (v, d, sep) => (sep ? thou(v) : d ? v.toFixed(d).replace('.', ',') : String(Math.round(v)));
  $$('[data-to]').forEach((b) => {
    const to = +b.dataset.to, d = +(b.dataset.dec || 0), sep = !!b.dataset.sep;
    if (reduce) return;
    const o = { v: 0 }; b.textContent = fmt(0, d, sep);
    gsap.to(o, { v: to, ease: 'power1.out', onUpdate: () => { b.textContent = fmt(o.v, d, sep); }, scrollTrigger: { trigger: b, start: 'top 92%', end: 'top 60%', scrub: true } });
  });

  /* ======================================================================
     CONTAGIRI: lancetta e numero guidati dallo scroll
     ====================================================================== */
  {
    const NS = 'http://www.w3.org/2000/svg', R = 160, C = 200, SWEEP = 270, START = -135;
    const pt = (deg, r) => { const a = deg * Math.PI / 180; return [C + r * Math.sin(a), C - r * Math.cos(a)]; };
    const arc = (a0, a1, r) => { const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
    const deg = (rpm) => START + rpm / 9000 * SWEEP;
    const g = $('dialTicks'); let html = '';
    for (let rpm = 0; rpm <= 9000; rpm += 500) {
      const major = rpm % 1000 === 0, a = deg(rpm), [x0, y0] = pt(a, R - (major ? 22 : 12)), [x1, y1] = pt(a, R - 2);
      html += `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${rpm >= 8500 ? '#e3202c' : '#8b939b'}" stroke-width="${major ? 2.2 : 1}"/>`;
      if (major) { const [tx, ty] = pt(a, R - 46); html += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}">${rpm / 1000}</text>`; }
    }
    g.innerHTML = html;
    $('dialRed').setAttribute('d', arc(deg(8500), deg(9000), R + 8));
    const fill = $('dialFill'); fill.setAttribute('d', arc(START, START + SWEEP, R + 8));
    const L = fill.getTotalLength(); fill.style.strokeDasharray = L;
    const needle = $('needle'), num = $('revNum');
    const set = (p) => { const k = clamp01((p - 0.06) / 0.78), rpm = 9000 * k, jit = p > 0.9 && !reduce ? Math.sin(p * 900) * 0.8 : 0; gsap.set(needle, { rotation: deg(rpm) + jit, svgOrigin: '200 200' }); fill.style.strokeDashoffset = L * (1 - k); num.textContent = thou(rpm); };
    set(reduce ? 1 : 0);
    ST.create({ trigger: '#contagiri', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: (s) => { set(s.progress); const k = clamp01((s.progress - 0.06) / 0.78); s.progress > 0 && s.progress < 1 ? audio?.gauge(900 + 8100 * k) : audio?.gaugeOff(); }, onLeave: () => audio?.gaugeOff(), onLeaveBack: () => audio?.gaugeOff(), onToggle: (s) => zone('gauge', s.isActive) });
    ST.create({ trigger: '#contagiri', start: 'top 70%', end: 'bottom 30%', onToggle: (s) => zone('gaugeV', s.isActive) });
  }

  /* barre di accelerazione */
  $$('.abar i').forEach((i, n) => { if (!reduce) gsap.from(i, { scaleX: 0, ease: 'none', scrollTrigger: { trigger: i, start: 'top 92%', end: 'top 55%', scrub: true } }); });

  /* ======================================================================
     3D CAMERE: percorso di camera sincronizzato allo scroll
     ====================================================================== */
  {
    const sec = $('camere'), dots = $('camDots'), prog = $('camProg'), title = $('camTitle'), text = $('camText'), idxEl = $('camIdx');
    title.innerHTML = `<span>${title.textContent}</span>`;
    dots.innerHTML = SHOTS.map((s, i) => `<button type="button" aria-label="Inquadratura ${i + 1}: ${s.t.replace('.', '')}" data-i="${i}"></button>`).join('');
    const btns = $$('button', dots); let cur = -1;
    const setShot = (i) => {
      if (i === cur) return; const first = cur < 0; cur = i;
      btns.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
      const span = title.firstElementChild;
      const put = () => { span.textContent = SHOTS[i].t; text.textContent = SHOTS[i].p; idxEl.textContent = String(i + 1).padStart(2, '0'); };
      if (first || reduce) { put(); return; }
      gsap.timeline().to(span, { yPercent: -115, duration: 0.35, ease: 'power3.in' }).to(text, { opacity: 0, y: -8, duration: 0.25 }, 0)
        .add(put).set(span, { yPercent: 115 }).to(span, { yPercent: 0, duration: 0.8, ease: 'expo.out' }).to(text, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, '<0.1');
    };
    setShot(0);
    dots.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; const y = sec.offsetTop + (sec.offsetHeight - innerHeight) * ((i + 0.45) / SHOTS.length); lenis ? lenis.scrollTo(y, { duration: 1.8 }) : scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); });
    ST.create({ trigger: sec, start: 'top 60%', end: 'bottom 40%', onToggle: (s) => { zone('cams', s.isActive); document.body.classList.toggle('in-cams', s.isActive); document.body.classList.toggle('on3d', s.isActive); } });
    ST.create({ trigger: sec, start: 'top top', end: 'bottom bottom', onUpdate: (s) => { prog.style.transform = `scaleX(${s.progress})`; scene3d?.setProgress(s.progress); scene3d?.setVelocity(s.getVelocity()); setShot(Math.min(SHOTS.length - 1, Math.floor(s.progress * SHOTS.length))); } });
    ST.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onToggle: (s) => { vis.cams = s.isActive; applyMode(); } });
    ST.create({ trigger: '#colori', start: 'top bottom', end: 'bottom top', onToggle: (s) => { vis.studio = s.isActive; applyMode(); } });
  }

  /* ======================================================================
     DETTAGLI: galleria orizzontale bloccata, guidata dallo scroll
     ====================================================================== */
  {
    const sec = $('dettagli'), track = $('detTrack'), cards = $$('.det-card'), count = $('detCount'), bar = $('detProg');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    const layout = () => { sec.style.height = `calc(100svh + ${dist()}px)`; };
    layout(); ST.addEventListener('refreshInit', layout);
    const tw = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true, onUpdate: (s) => { bar.style.transform = `scaleX(${s.progress})`; const i = Math.min(cards.length - 1, Math.round(s.progress * (cards.length - 1))); count.textContent = `${String(i + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`; } } });
    if (!reduce) cards.forEach((c) => {
      const inn = $$('.rv-in', c)[0];
      gsap.fromTo(inn, { xPercent: -5, scale: 1.16 }, { xPercent: 5, scale: 1.16, ease: 'none', scrollTrigger: { trigger: c, containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } });
      gsap.fromTo($$('.rv', c)[0], { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: c, containerAnimation: tw, start: 'left 96%', once: true } });
    });
  }

  /* ======================================================================
     IMMAGINI con maschera + parallasse leggero
     ====================================================================== */
  $$('.rv').forEach((rv) => {
    if (rv.closest('.det-card') || reduce) return;
    const inn = rv.firstElementChild;
    gsap.fromTo(rv, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: rv, start: 'top 86%', once: true } });
    gsap.fromTo(inn, { scale: 1.3 }, { scale: 1.02, duration: 2.2, ease: 'expo.out', scrollTrigger: { trigger: rv, start: 'top 86%', once: true } });
    gsap.fromTo(inn, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: rv, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* ======================================================================
     CONFIGURATORE: vernice, sfondo e nome cambiano insieme
     ====================================================================== */
  let currentColor = 0;
  {
    const sec = $('colori'), sws = $('swatches'), nameEl = $('colorName');
    const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const stops = (i) => { const b = hex(COLORS[i].bg); return [mix(b, [255, 255, 255], 0.5), mix(b, [0, 0, 0], 0.3)]; };
    sws.innerHTML = COLORS.map((c, i) => `<button type="button" class="sw" style="--c:${c.c}" aria-label="${c.n}" aria-pressed="${i === 0}" data-i="${i}"></button>`).join('');
    const bgState = {}; const writeBg = (a, b) => { [bgState.r1, bgState.g1, bgState.b1] = a; [bgState.r2, bgState.g2, bgState.b2] = b; };
    writeBg(...stops(0));
    const paintBg = () => { const f = (r, g, b) => `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`; sec.style.setProperty('--bg1', f(bgState.r1, bgState.g1, bgState.b1)); sec.style.setProperty('--bg2', f(bgState.r2, bgState.g2, bgState.b2)); };
    paintBg();
    let bgTween = null;
    function setColor(i, scroll) {
      const c = COLORS[i], [a, b] = stops(i), changed = i !== currentColor; currentColor = i;
      $$('.sw', sws).forEach((s) => s.setAttribute('aria-pressed', String(+s.dataset.i === i)));
      sec.classList.toggle('on-dark', lum(mix(a, b, 0.5)) < 0.42);
      scene3d?.setPaint(c.c, reduce ? 0 : 1.1);
      bgTween?.kill();
      if (reduce) { writeBg(a, b); paintBg(); }
      else bgTween = gsap.to(bgState, { r1: a[0], g1: a[1], b1: a[2], r2: b[0], g2: b[1], b2: b[2], duration: 1.3, ease: 'power2.inOut', onUpdate: paintBg });
      const txt = `${c.n} · ${c.it}`;
      if (changed && !reduce) gsap.timeline().to(nameEl, { yPercent: -60, opacity: 0, duration: 0.25, ease: 'power2.in' }).add(() => { nameEl.textContent = txt; }).set(nameEl, { yPercent: 60 }).to(nameEl, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'expo.out' });
      else nameEl.textContent = txt;
      if (scroll) scrollToEl(sec);
    }
    sws.addEventListener('click', (e) => { const b = e.target.closest('.sw'); if (b) setColor(+b.dataset.i); });
    if (!reduce) gsap.fromTo('.ghost', { xPercent: -7 }, { xPercent: 7, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true } });

    const lu = $('luList');
    lu.innerHTML = COLORS.map((c, i) => `<li tabindex="0" class="${lum(hex(c.c)) < 0.55 ? 'lt' : ''}" style="--c:${c.c}" data-i="${i}"><span class="n">911 GT3 RS<em>${c.n} · ${c.it}</em></span><span class="s">525 CV · 3,2 s · 296 km/h</span><span class="d"></span></li>`).join('');
    lu.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) setColor(+li.dataset.i, true); });
    lu.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const li = e.target.closest('li'); if (li) { e.preventDefault(); setColor(+li.dataset.i, true); } } });
    if (!reduce) gsap.from('.lu-list li', { opacity: 0, y: 30, duration: 1, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: lu, start: 'top 85%', once: true } });
  }

  /* ======================================================================
     FOOTER: il grande GT3 RS si rivela allo scroll
     ====================================================================== */
  {
    const m = $('footMark'); const txt = m.textContent;
    m.innerHTML = [...txt].map((ch) => `<span class="ch">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
    if (!reduce) gsap.fromTo($$('.ch', m), { yPercent: 108 }, { yPercent: 0, ease: 'none', stagger: 0.12, scrollTrigger: { trigger: '.foot', start: 'top 100%', end: 'bottom bottom', scrub: true } });
  }

  /* ======================================================================
     NAVIGAZIONE: indicatore sezione attiva, barra di avanzamento, menu a schermo intero
     ====================================================================== */
  {
    const links = $$('#navLinks a'), ind = $('navInd');
    const place = (a) => { if (!a) { ind.style.opacity = 0; return; } ind.style.opacity = 1; ind.style.width = a.offsetWidth + 'px'; ind.style.transform = `translateX(${a.offsetLeft}px)`; };
    const setActive = (id) => { let on = null; links.forEach((a) => { const is = a.dataset.nav === id; a.classList.toggle('on', is); if (is) on = a; }); place(on); };
    links.forEach((a) => { const id = a.dataset.nav; ST.create({ trigger: '#' + id, start: 'top 55%', end: 'bottom 55%', onToggle: (s) => { if (s.isActive) setActive(id); else if (links.find((l) => l.classList.contains('on') && l.dataset.nav === id)) setActive(null); } }); });
    addEventListener('resize', () => place(links.find((a) => a.classList.contains('on'))));
    const tp = $('topProg'); ST.create({ start: 0, end: 'max', onUpdate: (s) => { tp.style.transform = `scaleX(${s.progress})`; } });

    const burger = $('burger'), menu = $('menu'), mlinks = $$('a', menu); let open = false;
    menu.inert = true;
    const toggle = (v) => {
      if (v === open) return; open = v;
      burger.setAttribute('aria-expanded', String(v)); burger.setAttribute('aria-label', v ? 'Chiudi il menu' : 'Apri il menu');
      menu.inert = !v;
      if (v) {
        lenis?.stop(); document.body.classList.add('locked'); menu.classList.add('open');
        gsap.fromTo(menu, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: reduce ? 0 : 0.9, ease: 'expo.inOut' });
        gsap.fromTo(mlinks.map((a) => a.lastElementChild), { yPercent: 110 }, { yPercent: 0, duration: reduce ? 0 : 1.1, ease: 'expo.out', stagger: 0.06, delay: reduce ? 0 : 0.25 });
        mlinks[0].focus({ preventScroll: true });
      } else {
        gsap.to(menu, { clipPath: 'inset(0 0 100% 0)', duration: reduce ? 0 : 0.7, ease: 'expo.inOut', onComplete: () => { menu.classList.remove('open'); lenis?.start(); document.body.classList.remove('locked'); } });
        burger.focus({ preventScroll: true });
      }
    };
    burger.addEventListener('click', () => toggle(!open));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
    mlinks.forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const h = a.getAttribute('href'); toggle(false); setTimeout(() => scrollToEl(h), reduce ? 0 : 450); }));
  }
  // tutti gli altri ancoraggi: scorrimento morbido
  $$('a[href^="#"]').forEach((a) => { if (a.closest('#menu')) return; a.addEventListener('click', (e) => { const h = a.getAttribute('href'); if (h.length < 2) return; e.preventDefault(); scrollToEl(h); }); });

  /* ======================================================================
     CURSORE e pulsanti magnetici (solo desktop)
     ====================================================================== */
  if (fine && !reduce) {
    root.classList.add('has-cursor');
    const cur = $('cursor'), label = cur.querySelector('em');
    const xTo = gsap.quickTo(cur.querySelector('.c-dot'), 'x', { duration: 0.12, ease: 'power3' }), yTo = gsap.quickTo(cur.querySelector('.c-dot'), 'y', { duration: 0.12, ease: 'power3' });
    const rx = gsap.quickTo(cur.querySelector('.c-ring'), 'x', { duration: 0.55, ease: 'power3' }), ry = gsap.quickTo(cur.querySelector('.c-ring'), 'y', { duration: 0.55, ease: 'power3' });
    let seen = false;
    addEventListener('pointermove', (e) => { if (!seen) { seen = true; gsap.set([cur.querySelector('.c-dot'), cur.querySelector('.c-ring')], { x: e.clientX, y: e.clientY }); gsap.to(cur, { opacity: 1, duration: 0.4 }); } xTo(e.clientX); yTo(e.clientY); rx(e.clientX); ry(e.clientY); }, { passive: true });
    document.addEventListener('pointerover', (e) => {
      const t = e.target;
      const link = t.closest('a,button,.lu-list li,.sw');
      const drag = t.closest('.studio-canvas');
      cur.classList.toggle('is-link', !!link && !drag);
      cur.classList.toggle('is-drag', !!drag); label.textContent = drag ? 'Trascina' : '';
    });
    addEventListener('pointerdown', () => cur.classList.add('is-down')); addEventListener('pointerup', () => cur.classList.remove('is-down'));
    document.addEventListener('mouseleave', () => gsap.to(cur, { opacity: 0, duration: 0.3 })); document.addEventListener('mouseenter', () => gsap.to(cur, { opacity: 1, duration: 0.3 }));

    $$('.magnetic, .burger, .brand').forEach((el) => {
      const inner = el.firstElementChild && el.classList.contains('magnetic') ? el.firstElementChild : null;
      const mx = gsap.quickTo(el, 'x', { duration: 0.7, ease: 'elastic.out(1,0.5)' }), my = gsap.quickTo(el, 'y', { duration: 0.7, ease: 'elastic.out(1,0.5)' });
      el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); mx((e.clientX - (r.left + r.width / 2)) * 0.35); my((e.clientY - (r.top + r.height / 2)) * 0.35); });
      el.addEventListener('pointerleave', () => { mx(0); my(0); });
    });
  }

  addEventListener('load', () => ST.refresh());
}
