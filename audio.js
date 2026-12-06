/* Suono del motore: SOLO registrazioni reali di 911 GT3 (3 loop: minimo, medio, alto), niente sintesi.
   I tre livelli si mescolano in base ai giri; il tono si sposta di pochi punti con i giri per renderlo continuo.
   Si sente solo nelle sezioni 3D e contagiri, a volume moderato, e solo dopo un tocco su «Suono» (obbligo iOS).
   Nessun requestAnimationFrame: usa il ticker GSAP. */
export function createEngineAudio({ gsap, base = 'assets/audio/' }) {
  const LAYERS = [{ n: 'idle', lo: 0, pk: 0, hi: 0.5 }, { n: 'mid', lo: 0.1, pk: 0.45, hi: 0.9 }, { n: 'high', lo: 0.4, pk: 1, hi: 1.01 }];
  const VOL = 0.55; // volume massimo: moderato
  let ctx = null, master = null, on = false, built = null, active = false, tick = null;
  let rpm = 900, target = 900, gaugeRpm = null, vel = 0;
  const IDLE = 900, MAX = 9000;

  const level = (k, L) => { if (k <= L.lo || k >= L.hi) return L.pk === 0 && k <= 0 ? 1 : 0; return k < L.pk ? (k - L.lo) / (L.pk - L.lo) : (L.hi - k) / (L.hi - L.pk); };

  let comp = null;
  /* parte SINCRONA, dentro il tocco: iOS sblocca l'audio solo se il contesto nasce e riparte nello stesso gesto */
  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ignora */ } // suona anche con l'interruttore silenzioso
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0;
      comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(master); master.connect(ctx.destination);
    }
    ctx.resume();
    const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
    return true;
  }

  async function build() {
    const bufs = await Promise.all(LAYERS.map(async (L) => { try { const r = await fetch(`${base}${L.n}.m4a`); return await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { return null; } }));
    if (bufs.some((b) => !b)) return false;
    LAYERS.forEach((L, i) => { L.g = ctx.createGain(); L.g.gain.value = 0; L.g.connect(comp); L.src = ctx.createBufferSource(); L.src.buffer = bufs[i]; L.src.loop = true; L.src.connect(L.g); L.src.start(); });
    return true;
  }

  function step(_, dtMs) {
    if (!on || !built) return;
    const dt = Math.min(0.1, (dtMs || 16) / 1000);
    vel *= Math.pow(0.001, dt);
    target = gaugeRpm != null ? gaugeRpm : IDLE + Math.min(1, vel / 3000) * (MAX * 0.8 - IDLE);
    rpm += (target - rpm) * Math.min(1, dt * (target > rpm ? 4.5 : 2));
    const k = Math.min(1, Math.max(0, (rpm - IDLE) / (MAX - IDLE))), now = ctx.currentTime;
    let sum = 0; const w = LAYERS.map((L) => { const v = level(k, L); sum += v; return v; });
    LAYERS.forEach((L, i) => {
      L.g.gain.setTargetAtTime(sum ? w[i] / sum : 0, now, 0.08);
      L.src.playbackRate.setTargetAtTime(i === 0 ? 0.92 + 0.3 * k : i === 1 ? 0.85 + 0.35 * (k - 0.1) : 0.88 + 0.3 * k, now, 0.15);
    });
  }

  function apply() { if (!ctx) return; const live = on && active; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(live ? VOL : 0, ctx.currentTime, live ? 0.5 : 0.35); }

  return {
    get on() { return on; },
    async enable() {
      if (!unlock()) return false; // sincrono: nessun await prima
      if (!built) { built = await build(); if (!built) return false; }
      if (ctx.state !== 'running') await ctx.resume();
      on = true; if (!tick) { tick = step; gsap.ticker.add(tick); }
      vel = 1500; apply(); return true;
    },
    disable() { on = false; apply(); },
    active(v) { active = v; apply(); },
    scroll(v) { vel = Math.max(vel * 0.7, Math.abs(v) * 80); },
    gauge(r) { gaugeRpm = r; }, gaugeOff() { gaugeRpm = null; },
    pauseHidden(h) { if (!ctx || !on) return; h ? ctx.suspend() : ctx.resume(); },
  };
}
