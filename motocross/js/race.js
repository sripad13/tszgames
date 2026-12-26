// The rules: bike physics, rivals, laps, tricks, mud. No page or 3D code, and no Math.random,
// so a race with the same seed and the same inputs always ends the same way.
import { clamp, smooth, rng } from './track.js';
export const DT = 1 / 120, G = 14, TOP = 28, RIDERS = 6;
export const LEVELS = { rookie: { name: 'Rookie', pace: 0.84 }, pro: { name: 'Pro', pace: 0.93 }, factory: { name: 'Factory', pace: 1.01 } };
export const RIVALS = ['Okafor', 'Lindqvist', 'Marsh', 'Tanaka', 'Duarte'];
const IDLE = { steer: 0, gas: 0, brake: 0, hop: false, boost: false };
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export function newBike(i) {
  return { i, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, pitch: 0, pr: 0, lean: 0, steer: 0, whip: 0, s: 0, d: 0, prog: 0, lap: 0, lapT: 0, best: 0, laps: [], done: 0,
    contact: true, gap: 0, air: 0, top: 0, load: 0, held: false, trick: null, pose: 0, trickT: 0, flipping: false, brakeHeld: false, takePitch: 0, whipMax: 0,
    boost: 0.35, boosting: false, score: 0, mud: 0, down: 0, off: 0, squash: 0, speed: 0, gas: 0, brake: 0, slip: 0, wheel: 0, events: [] };
}

export function createRace(track, { mode = 'race', laps = 2, level = 'pro', seed = 1, bots = mode === 'race' ? RIDERS - 1 : 0, auto = false, limit = 90 } = {}) {
  const L = track.length, rand = rng(seed), near = {}, bikes = [];
  const R = { track, mode, laps, level, seed, bikes, t: -3.4, over: false, limit };
  const place = (b, s, d, v = 0) => { const p = track.place(s, d); Object.assign(b, { x: p.x, y: p.y, z: p.z, a: p.a, vx: Math.sin(p.a) * v, vz: Math.cos(p.a) * v, vy: 0, s: ((s % L) + L) % L, d, pitch: 0, pr: 0, lean: 0, whip: 0, steer: 0, contact: true, gap: 0, air: 0, trick: null, pose: 0, flipping: false, load: 0, off: 0, slip: 0 }); };
  const gates = [0, 1, 2, 3, 4, 5].map((g) => -5 + g * 2);
  for (let i = 0; i <= bots; i++) { const b = newBike(i); place(b, -5, bots ? gates[(i + 2) % 6] : 0); b.prog = -5;
    b.ai = i || auto ? { lane: (rand() - 0.5) * 6, next: 0, skill: LEVELS[level].pace + (rand() - 0.5) * 0.05, react: rand() * 0.25 } : null; bikes.push(b); }

  // where a clean restart is possible: flat ground, with nothing in the next few metres
  const safe = (prog) => { let s = prog - 3; for (let i = 0; i < 90; i++, s--) { let ok = true; for (let j = -2; j < 7; j++) if (track.jumpAt(s + j) > 0.02) { ok = false; break; } if (ok) return s; } return prog; };
  const emit = (b, type, data = {}) => { if (b.events.length < 40) b.events.push({ type, ...data }); };
  function crash(b, why) { if (b.down) return; b.down = 1.7; b.trick = null; b.flipping = false; b.boosting = false; b.load = 0; emit(b, 'crash', { why }); }
  function respawn(b) { b.down = 0; const p = safe(b.prog); b.prog = p; place(b, p, clamp(b.d, -4, 4), 9); emit(b, 'back'); }

  function land(b, slope, slopeV) {
    const v = Math.hypot(b.vx, b.vz), impact = (slopeV - b.vy) / Math.sqrt(1 + slopeV * slopeV / Math.max(1, v * v)), err = Math.abs(wrap(b.pitch - Math.atan(slope))), air = b.air, soft = b.ai ? 1.35 : 1;
    if (air > 0.25) {
      const flips = Math.max(0, Math.round((b.pitch - b.takePitch) / (2 * Math.PI)));
      if (err > 1.0 * soft) crash(b, 'angle'); else if (impact > 15.5 * soft) crash(b, 'hard'); else if (b.pose > 0.55) crash(b, 'hands');
      else {
        let pts = 0; const names = [];
        if (flips) { pts += 500 * flips * flips; names.push(flips > 1 ? 'Double backflip' : 'Backflip'); }
        if (b.tricks) for (const [n, t] of Object.entries(b.tricks)) { pts += Math.round((n === 'Superman' ? 150 : 100) + t * 220); names.push(n); }
        if (b.whipMax > 0.42) { pts += Math.round(b.whipMax * 160); names.push('Whip'); }
        if (air > 0.9) { pts += Math.round((air - 0.9) * 120); if (!names.length) names.push('Big air'); }
        pts = Math.round((pts * (1 + 0.25 * Math.max(0, names.length - 1))) / 10) * 10;
        const clean = err < 0.3 && impact < 7.5; if (clean && pts) pts = Math.round((pts * 1.2) / 10) * 10;
        if (Math.abs(b.whip) > 0.6) { b.vx *= 0.75; b.vz *= 0.75; }
        if (impact > 9) { const k = 1 - (impact - 9) * 0.05; b.vx *= k; b.vz *= k; }
        else if (clean && air > 0.6) b.boost = Math.min(1, b.boost + 0.05);
        if (pts) { b.score += pts; b.boost = Math.min(1, b.boost + pts / 1500); }
        emit(b, 'land', { impact, air, pts, names, clean });
      }
    }
    b.squash = Math.min(1, Math.max(b.squash, impact / 11)); b.pitch = Math.atan(slope) + clamp(wrap(b.pitch - Math.atan(slope)), -1.2, 1.2); b.pr = 0; b.air = 0; b.flipping = false; b.tricks = null; b.trick = null; b.whipMax = 0; b.top = 0;
  }

  function ride(b, inp) {
    if (b.down) { b.down -= DT; const k = Math.exp(-1.6 * DT); b.vx *= k; b.vz *= k; b.vy -= G * DT; b.x += b.vx * DT; b.z += b.vz * DT; b.y += b.vy * DT; track.near(b.x, b.z, b.s, near); b.s = near.s; b.d = near.d; const h = track.heightAt(near.s, near.d, b.x, b.z); if (b.y < h) { b.y = h; b.vy = Math.max(0, -b.vy * 0.25); } b.gap = b.y - h; b.speed = Math.hypot(b.vx, b.vz); if (b.down <= 0) respawn(b); return; }
    const fx = Math.sin(b.a), fz = Math.cos(b.a), rx = -fz, rz = fx, H = (x, z) => { track.near(x, z, b.s, near); return track.heightAt(near.s, near.d, x, z); };
    const slope = (H(b.x + fx * 0.75, b.z + fz * 0.75) - H(b.x - fx * 0.75, b.z - fz * 0.75)) / 1.5;
    let vf = b.vx * fx + b.vz * fz, vl = b.vx * rx + b.vz * rz; const off = Math.abs(b.d) > 8.4;
    b.steer += (clamp(inp.steer, -1, 1) - b.steer) * Math.min(1, 10 * DT); b.gas = inp.gas; b.brake = inp.brake; b.squash *= Math.exp(-5 * DT);
    b.boosting = !!inp.boost && b.boost > 0 && inp.gas > 0; if (b.boosting) b.boost = Math.max(0, b.boost - 0.34 * DT);
    if (b.contact) {
      const pace = b.ai ? b.ai.pace : 1, top = (off ? 15 : TOP) * pace + (b.boosting ? 7 : 0);
      if (inp.gas) { const push = (b.boosting ? 25 : 15) * inp.gas; vf += push * (1 - vf / top) * DT * (vf > top ? 0.35 : 1); } else vf -= (0.35 * vf + (vf > 0.2 ? 0.8 : 0)) * DT;
      if (inp.brake) vf = vf > 0.3 ? Math.max(0, vf - 21 * inp.brake * DT) : Math.max(-3, vf - 6 * DT);
      vf -= (G * slope * DT) / (1 + slope * slope);
      const side = (H(b.x + rx * 0.5, b.z + rz * 0.5) - H(b.x - rx * 0.5, b.z - rz * 0.5)); vl -= G * side * 0.8 * DT;
      const sp = Math.abs(vf), help = 1 + Math.min(0.35, Math.max(0, -side * b.steer) * 0.9), slide = inp.brake && sp > 6;
      const yaw = b.steer * Math.min(2.4, 23 / Math.max(sp, 1)) * Math.min(1, sp / 4) * help * (slide ? 1.3 : 1) * (vf < 0 ? -1 : 1); b.a -= yaw * DT;
      vl *= Math.exp(-(off ? 4 : slide ? 3 : 7.5) * DT); b.slip = vl; b.lean += (clamp(yaw * sp * 0.034, -0.75, 0.75) - b.lean) * Math.min(1, 9 * DT);
      b.vx = fx * vf + rx * vl; b.vz = fz * vf + rz * vl; b.whip *= Math.exp(-8 * DT);
      b.pitch += (Math.atan(slope) + (b.boosting ? 0.07 : 0) - b.pitch) * Math.min(1, 16 * DT);
      if (inp.hop && !b.held) b.arm = true;
      if (inp.hop && b.arm) b.load = Math.min(1, b.load + 2.4 * DT);
      else if (b.load > 0) { if (b.load > 0.15) { b.vy += 3.6 * b.load; b.contact = false; emit(b, 'hop', { load: b.load }); } b.load = 0; b.arm = false; }
    } else {
      const g = b.gap, ttg = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * G * g))) / G;
      if (b.load > 0 && b.air > 0.03) { b.vy += 2.1 * b.load; b.load = 0; b.arm = false; }
      b.lean += (b.steer * 0.12 - b.lean) * Math.min(1, 4 * DT);
      const aim = ttg > 0.4 ? b.steer * 0.95 : 0; b.whip += (aim - b.whip) * Math.min(1, (aim ? 2.6 : 5) * DT); b.whipMax = Math.max(b.whipMax, Math.abs(b.whip)); b.a -= b.steer * 0.22 * DT;
      if (inp.brake && !b.brakeHeld && b.air > 0.08 && ttg > 0.6) b.flipping = true; if (!inp.brake) b.flipping = false;
      if (b.flipping) { b.pr += (6.6 - b.pr) * Math.min(1, 7 * DT); b.pitch += b.pr * DT; }
      else { b.pr *= Math.exp(-6 * DT); const want = clamp(Math.atan2(b.vy, Math.max(6, vf)) * 0.85, -0.6, 0.6), full = want + Math.round((b.pitch - want) / (2 * Math.PI)) * 2 * Math.PI; b.pitch += b.pr * DT + (full - b.pitch) * (1 - Math.exp(-3.4 * DT)); }
      if (inp.hop && !b.held && b.air > 0.06 && ttg > 0.35) { b.trick = Math.abs(inp.steer) > 0.4 ? 'Superman' : 'No-hander'; emit(b, 'trick', { name: b.trick }); }
      if (!inp.hop) b.trick = null;
      if (b.trick && b.pose > 0.6) { b.tricks = b.tricks || {}; b.tricks[b.trick] = (b.tricks[b.trick] || 0) + DT; }
    }
    if (b.trick) b.kind = b.trick; b.pose = clamp(b.pose + (b.trick ? 6 : -6.5) * DT, 0, 1); b.held = !!inp.hop; b.brakeHeld = !!inp.brake;

    // move, then find the ground. Off a lip the bike simply keeps the speed it had going up.
    const was = b.contact; b.vy -= (was ? 30 : G) * DT; const sOld = b.s; b.x += b.vx * DT; b.z += b.vz * DT; b.y += b.vy * DT;
    track.near(b.x, b.z, b.s, near); b.s = near.s; b.d = near.d; const h = track.heightAt(near.s, near.d, b.x, b.z);
    if (b.y <= h) { const e = 0.03, up = (H(b.x + b.vx * e, b.z + b.vz * e) - H(b.x - b.vx * e, b.z - b.vz * e)) / (2 * e); if (!was) land(b, slope, up); b.y = h; b.vy = Math.max(b.vy, up); b.contact = true; b.gap = 0; b.air = 0; }
    else { b.gap = b.y - h; if (b.gap > 0.05) { if (b.contact) { b.contact = false; b.takePitch = b.pitch; b.air = 0; } } }
    if (!b.contact) { b.air += DT; b.top = Math.max(b.top, b.gap); }
    b.speed = Math.hypot(b.vx, b.vz); b.wheel += (vf / 0.34) * DT;

    let ds = b.s - sOld; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; b.prog += ds;
    b.off = Math.abs(b.d) > 15 ? b.off + DT : 0; if (b.off > 0.9 || Math.abs(b.d) > 26) { emit(b, 'reset'); respawn(b); }
    if (inp.reset) respawn(b);
  }

  function drive(b) {
    const ai = b.ai, me = bikes[0]; if (R.t > ai.next) { ai.next = R.t + 1.5 + rand() * 3; ai.lane = clamp(ai.lane + (rand() - 0.5) * 5, -4.2, 4.2); }
    const lead = !me.ai ? b.prog - me.prog : 0; ai.pace = ai.skill * (1 - clamp(lead / 400, -0.05, 0.05));
    const look = 5 + b.speed * 0.42, p = track.place(b.s + look, ai.lane), err = wrap(Math.atan2(p.x - b.x, p.z - b.z) - b.a);
    let kk = 0; for (let j = 4; j < 34; j += 5) kk = Math.max(kk, Math.abs(track.curve(b.s + j)) * (j > 22 ? 0.85 : 1)); const want = Math.min(40, Math.sqrt((22 * ai.skill) / Math.max(kk, 0.004)));
    if (R.t < ai.react) return IDLE; return { steer: clamp(-err * 2.8, -1, 1), gas: b.speed < want ? 1 : 0, brake: b.contact && b.speed > want + 2.5 ? 0.7 : 0, hop: false, boost: false };
  }

  function bump() {
    for (let i = 0; i < bikes.length; i++) for (let j = i + 1; j < bikes.length; j++) { const a = bikes[i], b = bikes[j]; if (a.down || b.down) continue; const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz; if (q > 1.1 || q < 1e-6 || Math.abs(a.y - b.y) > 1.3) continue;
      const l = Math.sqrt(q), nx = dx / l, nz = dz / l, push = (1.05 - l) / 2; a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push; const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rel < 0) { const m = rel * 0.55; a.vx += nx * m; a.vz += nz * m; b.vx -= nx * m; b.vz -= nz * m; if (!(a.bumpT > R.t)) { a.bumpT = R.t + 0.5; emit(a, 'bump', { hit: -rel }); } } }
  }

  // dirt from a rear wheel in front of you lands on your goggles
  function roost(me) {
    if (me.down) return; const fx = Math.sin(me.a), fz = Math.cos(me.a); let rate = 0;
    for (const b of bikes) { if (b === me || !b.contact || !b.gas || b.down) continue; const dx = b.x - me.x, dz = b.z - me.z, f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (f > 1 && f < 10 && side < 0.8 + f * 0.13) rate += 0.42 * (1 - f / 12); }
    if (me.contact && Math.abs(me.d) > 8.4 && me.speed > 9) rate += 0.05;
    const old = Math.floor(me.mud * 14); me.mud = Math.min(1, me.mud + rate * DT); if (Math.floor(me.mud * 14) > old) emit(me, 'mud');
  }

  R.order = () => [...bikes].sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog));
  R.wipe = () => { bikes[0].mud = 0; };
  R.step = (input = IDLE) => {
    if (R.over) return; const before = R.t; R.t += DT; const me = bikes[0];
    for (const n of [3, 2, 1]) if (before < -n && R.t >= -n) emit(me, 'light', { n }); if (before < 0 && R.t >= 0) emit(me, 'go');
    if (R.t < 0) { me.gas = input.gas; return; }
    for (const b of bikes) {
      ride(b, b.done ? { ...drive2(b), gas: 0.4 } : b.ai ? drive(b) : input);
      if (!b.done) b.lapT += DT;
      if (b.prog >= L * (b.lap + 1) && !b.done) { const time = b.lapT; b.lapT = 0; b.lap++; b.laps.push(time); const best = !b.best || time < b.best; if (best) b.best = time; emit(b, 'lap', { n: b.lap, time, best }); if (mode !== 'stunt' && b.lap >= laps) { b.done = R.t; emit(b, 'finish'); } }
    }
    if (bikes.length > 1) { bump(); roost(me); } else roost(me);
    if (mode !== 'stunt' && me.done && R.t > me.done + 2.2) R.over = true;
    if (mode === 'stunt' && R.t >= limit && (me.contact || R.t > limit + 4)) { R.over = true; emit(me, 'finish'); }
  };
  function drive2(b) { if (!b.ai) b.ai = { lane: 0, next: 1e9, skill: 0.6, react: 0, pace: 0.6 }; return drive(b); }
  return R;
}
