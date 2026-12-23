// Solo Run: the rules, with no page or 3D code, so they run in Node for the tests.
// Everything random comes from the seed, so everyone with the same seed meets the same defenders.
export const LAP = 105, LANE = 7, STEP = 1 / 60, EVERY = 4;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const rnd = (seed, i) => { let t = (seed + i * 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const speedAt = D => { const lap = Math.floor(D / LAP); return Math.min(17, 9.5 + lap * 1.2 + (D % LAP) * .008); };
// the pitch narrows towards the goal, so a run always ends between the posts
export const laneAt = D => { const d = D % LAP; return d < 78 ? LANE : LANE - (LANE - 3) * clamp((d - 78) / 13, 0, 1); };

export function defendersFor(seed, lap) {
  const out = [], gap = Math.max(11.5, 16 - lap * .9), tv = Math.min(5.6, 2.3 + lap * .4), commit = Math.max(3, 4.8 - lap * .22);
  const man = (d, x, k = 1) => out.push({ kind: 'man', D: lap * LAP + d, x: clamp(x, -LANE, LANE), tv: tv * k, commit, reach: .85 });
  for (let i = 0, d = lap ? 18 : 24; d < 84; i++, d += gap) {
    const r = j => rnd(seed, lap * 997 + i * 11 + j), x = r(1) * 9 - 4.5; let k = r(0); if (!lap && i < 2) k = 0; if (!lap && i === 2) k = .5;
    if (k < .4) man(d, x);
    else if (k < .66) out.push({ kind: 'slide', D: lap * LAP + d, x: r(2) < .5 ? -10 : 10, reach: 1.3 });
    else if (k < .86) { man(d, x - 2.6, .55); man(d + 1.2, x + 2.6, .55); }
    else for (const o of [-3.3, 0, 3.3]) man(d + Math.abs(o) * .25, clamp(x, -3, 3) + o, .22);
  }
  out.push({ kind: 'keeper', D: lap * LAP + 95, x: 0, tv: 2.2 + Math.min(2.4, lap * .3), commit: 4.6, reach: 1 });
  return out;
}

export function createRun(seed) {
  const s = { seed, D: 4, x: 0, vx: 0, h: 0, air: -1, t: 0, score: 0, bonus: 0, beaten: 0, goals: 0, combo: 0, over: false, by: null, path: [], defs: [], events: [] };
  let lap = -1;
  s.step = (tx, jump) => {
    if (s.over) return; const dt = STEP, v = speedAt(s.D);
    const L = Math.floor(s.D / LAP); if (L !== lap) { lap = L; s.defs = defendersFor(seed, lap); }
    s.t += dt; const want = clamp((clamp(tx, -LANE, LANE) - s.x) * 11, -9.5, 9.5); s.vx += (want - s.vx) * Math.min(1, dt * 16);
    const lane = laneAt(s.D); s.x = clamp(s.x + s.vx * dt, -lane, lane);
    if (jump && s.air < 0) { s.air = 0; s.events.push({ type: 'jump' }); }
    if (s.air >= 0) { s.air += dt / .62; s.h = s.air >= 1 ? 0 : 3.4 * s.air * (1 - s.air); if (s.air >= 1) s.air = -1; }
    if (s.path.length <= Math.floor(s.D / EVERY)) s.path.push(s.x);
    s.D += v * dt;
    for (const o of s.defs) {
      const dz = o.D - s.D; if (o.done) { if (o.kind === 'slide') { o.x += o.vx * dt; o.vx *= 1 - 2.5 * dt; } continue; } if (dz > 27) continue;
      if (o.kind === 'slide') { if (dz < 14) { if (!o.go) { o.go = true; o.vx = (s.x - o.x) / (dz / v); } o.x += o.vx * dt; } }
      else if (dz > o.commit) { const m = clamp((s.x - o.x) * 6, -o.tv, o.tv); o.vx = m; o.x += m * dt; }
      else { if (!o.go) { o.go = true; o.vx = (Math.sign(s.x - o.x) || 1) * o.tv * 1.25; } o.x += o.vx * dt; }
      if (dz > .3) continue; o.done = true; const gap = Math.abs(s.x - o.x), hop = o.kind === 'slide' && s.h > .28;
      if (gap < o.reach && !hop) { s.over = true; s.by = o; s.events.push({ type: 'tackled', by: o }); break; }
      s.beaten++; const close = gap < o.reach + .9;
      if (close) { s.combo = Math.min(5, s.combo + 1); s.bonus += 10 * s.combo; s.events.push({ type: 'skill', hop, combo: s.combo, pts: 10 * s.combo, keeper: o.kind === 'keeper' }); } else { if (gap > 3.2) s.combo = 0; s.events.push({ type: 'past' }); }
    }
    if (!s.over && Math.floor(s.D / LAP) !== lap) { s.goals++; s.bonus += 100; s.events.push({ type: 'goal', n: s.goals }); }
    s.score = Math.floor(s.D) - 4 + s.bonus;
  };
  return s;
}
export const ghostX = (path, D) => { const f = clamp(D / EVERY, 0, path.length - 1), i = Math.floor(f), a = path[i] ?? 0; return a + ((path[i + 1] ?? a) - a) * (f - i); };

/* Challenge codes: letters, digits and hyphens only, so they pass as a plain #hash everywhere.
   run-SEED-SCORE-METRES-KIT PATH-CHECK-name */
export const clean = s => String(s ?? '').normalize('NFD').replace(/[^a-z0-9]/gi, '').slice(0, 12);
const check = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 46656; return h.toString(36).padStart(3, '0'); };
export function encode(r) {
  const a = [r.seed.toString(36), r.score.toString(36), Math.round(r.D).toString(36), (r.kit % 36).toString(36) + r.path.slice(0, 420).map(x => Math.round((clamp(x, -LANE, LANE) + LANE) / (2 * LANE) * 35).toString(36)).join('')].join('-'), n = (clean(r.name) || 'friend').toLowerCase();
  return `run-${a}-${check(a + n)}-${n}`;
}
export function decode(text) {
  const m = /run-([0-9a-z]{1,7})-([0-9a-z]{1,4})-([0-9a-z]{1,4})-([0-9a-z]{2,421})-([0-9a-z]{3})-([0-9a-z]{1,12})/.exec(String(text).toLowerCase()); if (!m) return null;
  if (check(m.slice(1, 5).join('-') + m[6]) !== m[5]) return null; const n = i => parseInt(m[i], 36);
  return { seed: n(1), score: n(2), D: n(3), kit: parseInt(m[4][0], 36), path: [...m[4].slice(1)].map(c => parseInt(c, 36) / 35 * 2 * LANE - LANE), name: m[6][0].toUpperCase() + m[6].slice(1) };
}
export const today = (now = Date.now()) => Math.floor(now / 864e5);
export const dailySeed = day => 1 + Math.floor(rnd(20261224, day) * 2e9);
