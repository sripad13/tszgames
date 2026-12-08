/* Sound effects, synthesised with Web Audio (no audio files). */
window.SFX = (() => {
  let ctx = null, master = null, muted = false, engine = null, noiseBuf = null;
  try { muted = localStorage.getItem('bf1-mute') === '1'; } catch {}

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const now = () => ctx.currentTime;
  function tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, slide = 0, attack = 0.005 } = {}) {
    if (!ac() || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = now() + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, { vol = 0.2, at = 0, type = 'bandpass', freq = 1000, q = 1, to = 0, attack = 0.01 } = {}) {
    if (!ac() || muted) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = now() + at;
    s.buffer = noiseBuf; s.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur + 0.05);
  }

  const api = {
    get muted() { return muted; },
    setMuted(m) {
      muted = m;
      try { localStorage.setItem('bf1-mute', m ? '1' : '0'); } catch {}
      if (ac()) master.gain.setTargetAtTime(m ? 0 : 0.6, now(), 0.05);
      if (m) api.engineStop();
    },
    unlock() { ac(); },
    click() { tone(1400, 0.04, { type: 'square', vol: 0.04 }); },
    install() { [0, 0.07, 0.14].forEach(a => noise(0.05, { at: a, freq: 3500, q: 6, vol: 0.25 })); tone(660, 0.12, { at: 0.2, type: 'triangle', vol: 0.12 }); },
    sign() { tone(1320, 0.12, { type: 'triangle', vol: 0.15 }); tone(1760, 0.25, { at: 0.1, type: 'triangle', vol: 0.15 }); noise(0.2, { freq: 6000, q: 2, vol: 0.06 }); },
    rev() { // engine blip in the garage
      if (!ac() || muted) return;
      const t = now(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      [1, 1.01, 0.5].forEach(k => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(90 * k, t); o.frequency.exponentialRampToValueAtTime(420 * k, t + 0.35); o.frequency.exponentialRampToValueAtTime(120 * k, t + 1.1); o.connect(f); o.start(t); o.stop(t + 1.2); });
      f.connect(g).connect(master);
    },
    light() { tone(620, 0.16, { type: 'square', vol: 0.08 }); },
    lightsOut() { tone(1240, 0.3, { type: 'square', vol: 0.09 }); noise(1.4, { at: 0.05, type: 'lowpass', freq: 300, to: 2200, vol: 0.3, attack: 0.08 }); },
    whoosh(pan) { noise(0.45, { freq: 400, to: 3000, q: 1.5, vol: 0.18, attack: 0.15 }); },
    pass() { noise(0.35, { freq: 800, to: 4000, q: 2, vol: 0.16, attack: 0.08 }); tone(880, 0.1, { at: 0.1, type: 'triangle', vol: 0.06 }); },
    pit() { [0, 0.09, 0.18, 0.27].forEach(a => noise(0.07, { at: a, type: 'highpass', freq: 2500, vol: 0.28 })); },
    crash() { noise(0.6, { type: 'lowpass', freq: 600, to: 80, vol: 0.4, attack: 0.005 }); tone(70, 0.4, { type: 'sine', vol: 0.25, slide: 0.5 }); },
    sc() { tone(988, 0.18, { type: 'square', vol: 0.06 }); tone(784, 0.18, { at: 0.2, type: 'square', vol: 0.06 }); },
    flag() { noise(2.6, { freq: 900, q: 0.6, vol: 0.22, attack: 0.5 }); tone(440, 0.5, { type: 'sawtooth', vol: 0.05 }); tone(554, 0.5, { type: 'sawtooth', vol: 0.05 }); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.7 : 0.18, { at: i * 0.13, type: 'triangle', vol: 0.16 })); },
    cheer() { noise(3, { freq: 1200, q: 0.5, vol: 0.2, attack: 0.6 }); for (let i = 0; i < 6; i++) tone(1800 + Math.random() * 1200, 0.15, { at: 0.4 + Math.random() * 1.6, type: 'sine', vol: 0.03, slide: 1.4 }); },
    // Continuous race engine: rises and falls with the action.
    engineStart() {
      if (!ac() || muted || engine) return;
      const t = now(), g = ctx.createGain(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.6);
      const oscs = [1, 1.007, 2.01].map(k => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 110 * k; o.connect(f); o.start(); return o; });
      lfo.frequency.value = 0.35; lg.gain.value = 30; lfo.connect(lg); oscs.forEach(o => lg.connect(o.frequency)); lfo.start();
      f.connect(g).connect(master);
      engine = { g, oscs, lfo, f };
    },
    engineRev(k) { // k 0..1
      if (!engine) return;
      const t = now();
      engine.oscs.forEach((o, i) => o.frequency.setTargetAtTime((95 + 90 * k) * [1, 1.007, 2.01][i], t, 0.3));
      engine.f.frequency.setTargetAtTime(500 + 900 * k, t, 0.3);
    },
    engineStop() {
      if (!engine) return;
      const e = engine; engine = null;
      const t = now();
      e.g.gain.setTargetAtTime(0.0001, t, 0.25);
      setTimeout(() => { e.oscs.forEach(o => o.stop()); e.lfo.stop(); }, 1200);
    },
  };
  return api;
})();
