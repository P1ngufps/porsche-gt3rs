/* Motore audio: campione reale (flat-six aspirato, generato con Higgsfield) + strato sintetico a 6 cilindri.
   Parte solo dopo un tocco su «Suono» (obbligatorio su iPhone). Il regime (giri/min) segue la velocità di scroll;
   nella sezione contagiri segue la lancetta. Nessun requestAnimationFrame: si appoggia al ticker GSAP. */
export function createEngineAudio({ gsap, src = 'assets/audio/rev.mp3' }) {
  let ctx = null, on = false, ready = false, buf = null;
  let master, sampleGain, sampleSrc, osc = [], synthGain, filt, noise, noiseGain;
  let rpm = 900, target = 900, gaugeRpm = null, vel = 0, tickFn = null;
  const IDLE = 900, MAX = 9000;

  async function build() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    // strato sintetico: 3 sega in rapporto armonico (6 cilindri boxer → 3 esplosioni per giro)
    filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 2; filt.frequency.value = 400;
    const shaper = ctx.createWaveShaper(); const c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.2); } shaper.curve = c;
    synthGain = ctx.createGain(); synthGain.gain.value = 0.0;
    [[1, 'sawtooth', 0.55], [2, 'square', 0.22], [0.5, 'sawtooth', 0.35]].forEach(([m, type, g]) => { const o = ctx.createOscillator(); o.type = type; const og = ctx.createGain(); og.gain.value = g; o.connect(og).connect(filt); o._m = m; o.start(); osc.push(o); });
    filt.connect(shaper).connect(synthGain).connect(comp);
    // rumore di aspirazione
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noise = ctx.createBufferSource(); noise.buffer = nb; noise.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1400; nf.Q.value = 0.7; noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
    noise.connect(nf).connect(noiseGain).connect(comp); noise.start();
    // campione reale
    try { const r = await fetch(src); buf = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { buf = null; }
    if (buf) {
      sampleGain = ctx.createGain(); sampleGain.gain.value = 0; sampleGain.connect(comp);
      sampleSrc = ctx.createBufferSource(); sampleSrc.buffer = buf; sampleSrc.loop = true; sampleSrc.loopStart = 1.0; sampleSrc.loopEnd = Math.min(9.0, buf.duration - 0.2);
      sampleSrc.connect(sampleGain); sampleSrc.start(0, 1.0);
    }
    ready = true; return true;
  }

  function apply(dt) {
    const t = gaugeRpm != null ? gaugeRpm : target;
    rpm += (t - rpm) * Math.min(1, dt * (t > rpm ? 5 : 2.2)); // sale svelto, scende con inerzia
    const k = Math.min(1, Math.max(0, (rpm - IDLE) / (MAX - IDLE))), now = ctx.currentTime;
    const f = rpm / 60 * 3; // Hz della frequenza di accensione
    osc.forEach((o) => o.frequency.setTargetAtTime(Math.min(f * o._m, 1100), now, 0.04));
    filt.frequency.setTargetAtTime(300 + k * 2600, now, 0.06);
    synthGain.gain.setTargetAtTime(buf ? 0.05 + 0.2 * k : 0.12 + 0.3 * k, now, 0.08);
    noiseGain.gain.setTargetAtTime(0.01 + 0.07 * k, now, 0.1);
    if (sampleGain) { sampleGain.gain.setTargetAtTime(0.35 + 0.65 * k, now, 0.1); sampleSrc.playbackRate.setTargetAtTime(0.82 + 0.5 * k, now, 0.12); }
  }

  function loop(_, dtMs) {
    if (!on || !ready) return;
    const dt = Math.min(0.1, (dtMs || 16) / 1000);
    vel *= Math.pow(0.0006, dt); // il contributo dello scroll decade da solo
    target = IDLE + Math.min(1, vel / 3200) * (MAX * 0.78 - IDLE);
    apply(dt);
  }

  return {
    get on() { return on; },
    async enable() {
      if (!ctx) { if (!(await build())) return false; }
      if (ctx.state !== 'running') await ctx.resume();
      on = true; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.25);
      if (!tickFn) { tickFn = loop; gsap.ticker.add(tickFn); }
      vel = 2600; // «accensione»: un colpo d'acceleratore all'attivazione
      return true;
    },
    disable() { if (!ctx) return; on = false; master.gain.setTargetAtTime(0, ctx.currentTime, 0.12); setTimeout(() => { if (!on && ctx.state === 'running') ctx.suspend(); }, 600); },
    scroll(v) { vel = Math.max(vel * 0.6, Math.abs(v) * 90); }, // v = velocità Lenis (px/frame)
    gauge(r) { gaugeRpm = r; },
    gaugeOff() { gaugeRpm = null; },
    pauseHidden(h) { if (!ctx || !on) return; h ? ctx.suspend() : ctx.resume(); },
  };
}
