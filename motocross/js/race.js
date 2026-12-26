// The rules: bike physics, rivals, laps, tricks, mud. No page or 3D code, and no Math.random,
// so a race with the same seed and the same inputs always ends the same way.
import { clamp, smooth, rng } from './track.js';
export const DT = 1 / 120, G = 14, TOP = 28, ROAD_TOP = 42, RIDERS = 6, RAIL = 8.9;
export const LEVELS = { rookie: { name: 'Rookie', pace: 0.84 }, pro: { name: 'Pro', pace: 0.93 }, factory: { name: 'Factory', pace: 1.01 } };
export const RIVALS = ['Okafor', 'Lindqvist', 'Marsh', 'Tanaka', 'Duarte'];
export const HITS = { punch: { dmg: 15, reach: 2.3, shove: 1.6 }, kick: { dmg: 9, reach: 2.6, shove: 5.5 }, pipe: { dmg: 30, reach: 2.8, shove: 2.6 } };

/* What the garage sells. Every part has four steps; spec() turns a bike and its parts into numbers for the physics. */
export const BIKES = [
  { name: 'Mongrel 250', about: 'Rusty, honest, yours', price: 0, top: 0.97, acc: 0.95, grip: 1, brake: 1, armour: 1 },
  { name: 'Vandal 600', about: 'Quick off the line', price: 4500, top: 1.06, acc: 1.16, grip: 1.05, brake: 1.1, armour: 0.95 },
  { name: 'Comet RS', about: 'Built for flat out', price: 12000, top: 1.16, acc: 1.28, grip: 1.12, brake: 1.2, armour: 0.9 }];
export const PARTS = [
  { id: 'engine', name: 'Engine', about: 'Top speed' }, { id: 'gearbox', name: 'Gearbox', about: 'Acceleration' }, { id: 'tyres', name: 'Tyres', about: 'Cornering' },
  { id: 'brakes', name: 'Brakes', about: 'Stopping' }, { id: 'nitro', name: 'Nitro', about: 'Longer, harder boost' }, { id: 'armour', name: 'Armour', about: 'Take less damage' }];
export const PART_PRICE = [350, 800, 1600, 3000];
export function spec(bike = 0, parts = {}) { const b = BIKES[bike], n = (k) => parts[k] || 0; return { top: b.top + 0.035 * n('engine'), acc: b.acc + 0.1 * n('gearbox'), grip: b.grip + 0.055 * n('tyres'), brake: b.brake + 0.14 * n('brakes'), nitro: 1 + 0.25 * n('nitro'), armour: b.armour * (1 - 0.12 * n('armour')) }; }

/* The career, in order. A top-three finish opens the next one. */
export const EVENTS = [
  { track: 'saltline', name: 'First blood', laps: 1, pace: 0.84, prize: 700, traffic: 14, cops: 0, pipes: 1 },
  { track: 'gulch', name: 'Dust up', laps: 1, pace: 0.86, prize: 700, pipes: 1 },
  { track: 'timber', name: 'Log run', laps: 1, pace: 0.89, prize: 900, traffic: 14, cops: 0, pipes: 1 },
  { track: 'docks', name: 'Night shift', laps: 1, pace: 0.92, prize: 1200, traffic: 20, cops: 1, pipes: 1 },
  { track: 'nightjar', name: 'Cage match', laps: 2, pace: 0.93, prize: 1200, pipes: 2 },
  { track: 'saltline', name: 'Heat haze', laps: 2, pace: 0.98, prize: 1700, traffic: 18, cops: 1, pipes: 2 },
  { track: 'pines', name: 'Roots and teeth', laps: 2, pace: 0.96, prize: 1700, pipes: 2 },
  { track: 'timber', name: 'No brakes', laps: 2, pace: 1.04, prize: 2200, traffic: 18, cops: 1, pipes: 2 },
  { track: 'gulch', name: 'Canyon war', laps: 2, pace: 1.0, prize: 2200, pipes: 3 },
  { track: 'docks', name: 'Curfew', laps: 2, pace: 1.1, prize: 3000, traffic: 26, cops: 2, pipes: 2 },
  { track: 'saltline', name: 'Terminal speed', laps: 2, pace: 1.17, prize: 4000, traffic: 22, cops: 2, pipes: 3 },
  { track: 'docks', name: 'Last light', laps: 3, pace: 1.22, prize: 7000, traffic: 28, cops: 2, pipes: 3 }];
export const SHARE = [1, 0.6, 0.4, 0.2, 0.1, 0.05];
const IDLE = { steer: 0, gas: 0, brake: 0, hop: false, boost: false };
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export function newBike(i) {
  return { i, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, pitch: 0, pr: 0, lean: 0, steer: 0, whip: 0, s: 0, d: 0, prog: 0, lap: 0, lapT: 0, best: 0, laps: [], done: 0,
    contact: true, gap: 0, air: 0, top: 0, load: 0, held: false, trick: null, pose: 0, trickT: 0, flipping: false, brakeHeld: false, takePitch: 0, whipMax: 0,
    boost: 0.35, boosting: false, score: 0, mud: 0, down: 0, off: 0, squash: 0, speed: 0, gas: 0, brake: 0, slip: 0, wheel: 0, events: [],
    spec: { top: 1, acc: 1, grip: 1, brake: 1, nitro: 1, armour: 1 }, hp: 100, hurtT: 0, safeT: 0, atk: null, cool: 0, side: 1, weapon: 0, kos: 0, cash: 0, cop: false, idle: false, bust: 0 };
}

export function createRace(track, { mode = 'race', laps = 2, level = 'pro', seed = 1, bots = mode === 'race' ? RIDERS - 1 : 0, auto = false, limit = 90, pace = null, traffic = 0, cops = 0, pipes = 0, fight = mode === 'race', spec: mine = null } = {}) {
  const road = !!track.road, base = road ? ROAD_TOP : TOP, L = track.length, rand = rng(seed), near = {}, bikes = [];
  const R = { track, mode, laps, level, seed, bikes, cars: [], t: -3.4, over: false, limit, busted: false };
  const place = (b, s, d, v = 0) => { const p = track.place(s, d); Object.assign(b, { x: p.x, y: p.y, z: p.z, a: p.a, vx: Math.sin(p.a) * v, vz: Math.cos(p.a) * v, vy: 0, s: ((s % L) + L) % L, d, pitch: 0, pr: 0, lean: 0, whip: 0, steer: 0, contact: true, gap: 0, air: 0, trick: null, pose: 0, flipping: false, load: 0, off: 0, slip: 0, atk: null }); };
  const gates = [0, 1, 2, 3, 4, 5].map((g) => -5 + g * 2);
  for (let i = 0; i <= bots; i++) { const b = newBike(i); place(b, -5, bots ? gates[(i + 2) % 6] : 0); b.prog = -5;
    b.ai = i || auto ? { lane: (rand() - 0.5) * 6, next: 0, skill: (pace ?? LEVELS[level].pace) + (rand() - 0.5) * 0.05, react: rand() * 0.25, mean: 0.35 + rand() * 0.6 } : null;
    if (b.ai) b.spec = { ...b.spec, grip: Math.max(1, b.ai.skill * 1.04), acc: Math.max(1, b.ai.skill) }; if (!i && mine) b.spec = mine; if (fight && i > bots - pipes && i) b.weapon = 7; bikes.push(b); }
  for (let i = 0; i < cops; i++) { const b = newBike(bots + 1 + i); b.cop = b.idle = true; b.hp = 120; b.wake = 16 + i * 22 + rand() * 8; b.spec = { ...b.spec, grip: 1.4, acc: 1.6 }; b.ai = { lane: 0, next: 0, skill: 1.3, react: 0, mean: 0.8 }; bikes.push(b); }
  // traffic keeps to the right: two lanes with us, two against
  for (let i = 0; i < traffic; i++) { const back = i % 2, lane = rand() < 0.5 ? 1.55 : 4.5, s = 190 + ((i + 0.2 + rand() * 0.6) / traffic) * (L - 420), kind = Math.floor(rand() * 4); R.cars.push({ s, d: back ? -lane : lane, v: back ? -(lane < 2 ? 17 : 14) : lane < 2 ? 18 : 14, kind, look: Math.floor(rand() * 5), len: [4.3, 4.6, 5.4, 8.6][kind], w: [1.8, 1.8, 2, 2.4][kind], tall: [1.4, 1.6, 2.2, 3.1][kind], x: 0, y: 0, z: 0, a: 0, near: {} }); }
  const seat = (c) => { const p = track.place(c.s, c.d), q = track.place(c.s + 1.5, c.d), o = track.place(c.s - 1.5, c.d); c.x = p.x; c.y = p.y; c.z = p.z; c.a = p.a + (c.v < 0 ? Math.PI : 0); c.pitch = Math.atan2(q.y - o.y, 3) * (c.v < 0 ? -1 : 1); }; R.cars.forEach(seat);

  // where a clean restart is possible: flat ground, with nothing in the next few metres
  const safe = (prog) => { let s = prog - 3; for (let i = 0; i < 90; i++, s--) { let ok = true; for (let j = -2; j < 7; j++) if (track.jumpAt(s + j) > 0.02) { ok = false; break; } if (ok) return s; } return prog; };
  const emit = (b, type, data = {}) => { if (b.events.length < 40) b.events.push({ type, ...data }); };
  function crash(b, why) { if (b.down) return; b.down = 1.7; b.atk = null; b.trick = null; b.flipping = false; b.boosting = false; b.load = 0; emit(b, 'crash', { why }); }
  function respawn(b) { b.down = 0; const p = safe(b.prog); b.prog = p; place(b, p, road ? 4.4 : clamp(b.d, -4, 4), road ? 15 : 9); b.hp = Math.max(b.hp, 60); b.safeT = R.t + 1.8; if (b.cop) { b.idle = true; b.wake = R.t + 9; } emit(b, 'back'); }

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
    b.boosting = !!inp.boost && b.boost > 0 && inp.gas > 0; if (b.boosting) b.boost = Math.max(0, b.boost - (0.34 / b.spec.nitro) * DT);
    if (b.contact) {
      const pace = b.ai ? b.ai.pace : 1, top = (off ? 15 : base * (road ? b.spec.top : 1 + (b.spec.top - 1) * 0.45)) * pace + (b.boosting ? (road ? 9 : 6) + b.spec.nitro : 0);
      if (inp.gas) { const push = (b.boosting ? 25 : 15) * b.spec.acc * inp.gas; vf += push * (1 - vf / top) * DT * (vf > top ? 0.35 : 1); } else vf -= (0.35 * vf + (vf > 0.2 ? 0.8 : 0)) * DT;
      if (inp.brake) vf = vf > 0.3 ? Math.max(0, vf - 21 * b.spec.brake * inp.brake * DT) : Math.max(-3, vf - 6 * DT);
      vf -= (G * slope * DT) / (1 + slope * slope);
      const side = (H(b.x + rx * 0.5, b.z + rz * 0.5) - H(b.x - rx * 0.5, b.z - rz * 0.5)); vl -= G * side * 0.8 * DT;
      const sp = Math.abs(vf), help = 1 + Math.min(0.35, Math.max(0, -side * b.steer) * 0.9), slide = inp.brake && sp > 6;
      const yaw = b.steer * Math.min(2.4, (23 * b.spec.grip) / Math.max(sp, 1)) * Math.min(1, sp / 4) * help * (slide ? 1.3 : 1) * (vf < 0 ? -1 : 1); b.a -= yaw * DT;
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
    const was = b.contact; b.vy -= (was ? (road ? 17 : 30) : G) * DT; const sOld = b.s; b.x += b.vx * DT; b.z += b.vz * DT; b.y += b.vy * DT;
    track.near(b.x, b.z, b.s, near); b.s = near.s; b.d = near.d; const h = track.heightAt(near.s, near.d, b.x, b.z);
    if (b.y <= h) { const e = 0.03, up = (H(b.x + b.vx * e, b.z + b.vz * e) - H(b.x - b.vx * e, b.z - b.vz * e)) / (2 * e); if (!was) land(b, slope, up); b.y = h; b.vy = Math.max(b.vy, up); b.contact = true; b.gap = 0; b.air = 0; }
    else { b.gap = b.y - h; if (b.gap > 0.05) { if (b.contact) { b.contact = false; b.takePitch = b.pitch; b.air = 0; } } }
    if (!b.contact) { b.air += DT; b.top = Math.max(b.top, b.gap); }
    b.speed = Math.hypot(b.vx, b.vz); b.wheel += (vf / 0.34) * DT;

    let ds = b.s - sOld; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; b.prog += ds;
    if (road && Math.abs(b.d) > RAIL) { // crash barrier
      const e = Math.sign(b.d), c = track.place(b.s, e * RAIL), ta = c.a, nx = -Math.cos(ta) * e, nz = Math.sin(ta) * e, out = b.vx * nx + b.vz * nz; b.x = c.x; b.z = c.z; b.d = e * RAIL;
      if (out > 0) { b.vx -= nx * out * 1.25; b.vz -= nz * out * 1.25; b.vx *= 1 - Math.min(0.3, out * 0.03); b.vz *= 1 - Math.min(0.3, out * 0.03); b.a += clamp(wrap(ta - b.a), -0.12, 0.12); if (out > 13 && !b.ai) crash(b, 'rail'); else if (out > 2.5) emit(b, 'rail', { hit: out }); } }
    b.off = Math.abs(b.d) > 15 ? b.off + DT : 0; if (b.off > 0.9 || Math.abs(b.d) > 26) { emit(b, 'reset'); respawn(b); }
    if (inp.reset) respawn(b);
  }

  function drive(b) {
    const ai = b.ai, me = bikes[0]; if (R.t > ai.next) { ai.next = R.t + 1.5 + rand() * 3; ai.lane = clamp(ai.lane + (rand() - 0.5) * 5, -4.2, 4.2); }
    const lead = !me.ai ? b.prog - me.prog : 0; ai.pace = ai.skill * (1 - clamp(lead / 400, -0.05, 0.05));
    if (b.cop) { const gapS = me.prog - b.prog; ai.pace = clamp((me.speed + clamp(gapS * 0.3, -5, 10)) / base, 0.25, 1.6); if (Math.abs(gapS) < 26) ai.lane = clamp(me.d + (b.d > me.d ? 1.5 : -1.5), -6, 6); }
    else if (road && R.t > ai.next - 0.02) ai.lane = clamp(rand() < 0.72 ? 1 + rand() * 4.5 : -1 - rand() * 4, -5.5, 5.5);
    if (fight && !b.cop && !me.down && Math.abs(me.prog - b.prog) < 7 && ai.mean > 0.55 && R.t > 6) ai.lane = clamp(me.d + (b.d > me.d ? 1.6 : -1.6), -6, 6);
    if (R.cars.length) { // pick the clearest lane when something is in the way
      const block = (d) => { let worst = 0; for (const c of R.cars) { let q = c.s - b.s; if (q > L / 2) q -= L; if (q < -L / 2) q += L; if (q < -4 || q > 90 || Math.abs(c.d - d) > c.w / 2 + 0.95) continue; const close = b.speed - c.v; if (close <= 1 && q > 4) continue; worst = Math.max(worst, 3.4 - Math.max(0, q - c.len / 2) / Math.max(1, close)); } return worst; };
      if (block(ai.lane) > 0.4) { let best = ai.lane, cost = block(ai.lane) * 4; for (const d of [-7, -5.6, -3, 0, 3, 5.8, 7.4]) { const k = block(d) * 4 + Math.abs(d - b.d) * 0.22 + (d < 0 ? 0.5 : 0); if (k < cost) { cost = k; best = d; } } ai.dodge = best; ai.dodgeT = R.t + 0.35; } }
    const lane = ai.dodgeT > R.t ? ai.dodge : ai.lane, look = 5 + b.speed * 0.42, p = track.place(b.s + look, lane), err = wrap(Math.atan2(p.x - b.x, p.z - b.z) - b.a);
    let kk = 0; for (let j = 4; j < (road ? 52 : 34); j += 5) kk = Math.max(kk, Math.abs(track.curve(b.s + j)) * (j > 22 ? 0.85 : 1)); const want = Math.min(60, Math.sqrt((22 * (road ? b.spec.grip * 0.96 : ai.skill)) / Math.max(kk, 0.004)));
    if (R.t < ai.react) return IDLE; return { steer: clamp(-err * 2.8, -1, 1), gas: b.speed < want ? 1 : 0, brake: b.contact && b.speed > want + 2.5 ? 0.7 : 0, hop: false, boost: false };
  }

  function bump() {
    for (let i = 0; i < bikes.length; i++) for (let j = i + 1; j < bikes.length; j++) { const a = bikes[i], b = bikes[j]; if (a.down || b.down || a.idle || b.idle) continue; const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz; if (q > 1.1 || q < 1e-6 || Math.abs(a.y - b.y) > 1.3) continue;
      const l = Math.sqrt(q), nx = dx / l, nz = dz / l, push = (1.05 - l) / 2; a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push; const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rel < 0) { const m = rel * 0.55; a.vx += nx * m; a.vz += nz * m; b.vx -= nx * m; b.vz -= nz * m; if (!(a.bumpT > R.t)) { a.bumpT = R.t + 0.5; emit(a, 'bump', { hit: -rel }); } } }
  }

  /* ── Fighting: throw a hit, it connects a beat later if someone is there ── */
  const beside = (a, o) => { const dx = o.x - a.x, dz = o.z - a.z, fx = Math.sin(a.a), fz = Math.cos(a.a); return { f: dx * fx + dz * fz, r: dx * -fz + dz * fx, up: Math.abs(o.y - a.y) }; };
  const target = (a, reach, side) => { let best = null, q = 9; for (const o of bikes) { if (o === a || o.down || o.idle || R.t < o.safeT) continue; const p = beside(a, o); if (Math.abs(p.f) > 1.9 || Math.abs(p.r) > reach || p.up > 1.4 || (side && p.r * side < -0.2)) continue; const d = Math.abs(p.r) + Math.abs(p.f) * 0.4; if (d < q) { q = d; best = { o, side: p.r < 0 ? -1 : 1 }; } } return best; };
  function swing(b, kind, lean = 0) { if (b.atk || b.cool > 0 || b.down || b.trick) return; const t = target(b, 3.4); b.side = t ? t.side : lean ? Math.sign(lean) : b.side; b.atk = { kind: kind === 'punch' && b.weapon ? 'pipe' : kind, side: b.side, t: 0, wind: b.ai ? 0.34 : 0.13, hit: false }; b.cool = b.ai ? 0.9 + rand() * 1.5 : 0.5; emit(b, 'swing', { kind: b.atk.kind }); }
  function connect(a) {
    const k = a.atk, h = HITS[k.kind], t = target(a, h.reach, k.side); if (!t) return; const o = t.o, me = bikes[0], rx = -Math.cos(a.a) * k.side, rz = Math.sin(a.a) * k.side;
    const dmg = h.dmg * o.spec.armour * (a.ai && o.ai ? 0.35 : a.ai ? 0.75 : 1); o.hp -= dmg; o.hurtT = R.t + 4; o.jolt = k.side; o.vx += rx * h.shove; o.vz += rz * h.shove;
    let took = false; if (k.kind === 'pipe') { a.weapon--; if (!a.weapon) emit(a, 'broke'); } else if (k.kind === 'punch' && o.weapon && o.atk && o.atk.kind === 'pipe' && !o.atk.hit) { a.weapon = o.weapon; o.weapon = 0; o.atk = null; took = true; }
    if (a === me) emit(me, 'hit', { on: o.i, kind: k.kind, took }); if (o === me) emit(me, 'hurt', { by: a.i, kind: k.kind, side: -k.side });
    if (o.hp <= 0) { o.hp = 0; crash(o, 'ko'); a.kos++; if (a === me) { const cash = o.cop ? 250 : 100; me.cash += cash; me.boost = Math.min(1, me.boost + 0.25); emit(me, 'ko', { on: o.i, cop: o.cop, cash }); } }
  }
  function brawl(input) {
    const me = bikes[0]; if (input.punch && !me.ai) swing(me, 'punch', input.steer); else if (input.kick && !me.ai) swing(me, 'kick', input.steer);
    for (const b of bikes) { if (b.idle) continue; b.cool -= DT; if (R.t > b.hurtT && !b.down) b.hp = Math.min(b.cop ? 120 : 100, b.hp + 3 * DT);
      if (b.ai && !b.done && b.cool <= 0 && !b.atk && b.contact && R.t > 5) { const t = target(b, 2.4); if (t && (t.o === me || rand() < 0.2) && !(b.cop && t.o !== me)) { if (rand() < b.ai.mean) swing(b, rand() < 0.68 ? 'punch' : 'kick'); else b.cool = 0.5; } }
      if (b.atk) { b.atk.t += DT; if (!b.atk.hit && b.atk.t >= b.atk.wind) { b.atk.hit = true; connect(b); } if (b.atk && b.atk.t > b.atk.wind + 0.3) b.atk = null; } }
  }

  /* ── Traffic ── */
  function drivers() {
    for (const c of R.cars) { c.s = (((c.s + c.v * DT) % L) + L) % L; seat(c); }
    for (const b of bikes) { if (b.down || b.idle || b.done) continue;
      for (const c of R.cars) { let q = c.s - b.s; if (q > L / 2) q -= L; if (q < -L / 2) q += L; if (Math.abs(q) > 12) { if (c.near[b.i]) c.near[b.i] = 0; continue; } const dd = b.d - c.d, wide = c.w / 2 + 0.36, long = c.len / 2 + 0.75, fwd = b.vx * Math.sin(c.a) + b.vz * Math.cos(c.a), rel = Math.abs(fwd - Math.abs(c.v)); const inS = Math.abs(q) < long, inD = Math.abs(dd) < wide;
        if (inS && inD && b.gap < c.tall && R.t > b.safeT) {
          if (wide - Math.abs(dd) < 0.45 || Math.abs(q) < long - 1.4) { const e = Math.sign(dd) || 1, p = track.place(b.s, c.d + e * (wide + 0.02)), ta = track.place(b.s).a; b.x = p.x; b.z = p.z; b.d = c.d + e * wide; const out = (b.vx * -Math.cos(ta) + b.vz * Math.sin(ta)) * e; if (out < 0) { b.vx += Math.cos(ta) * e * out * 1.4; b.vz -= Math.sin(ta) * e * out * 1.4; } if (!(b.scrape > R.t)) { b.scrape = R.t + 0.6; b.hp -= 7 * b.spec.armour; b.hurtT = R.t + 3; b.vx *= 0.93; b.vz *= 0.93; emit(b, 'scrape'); if (b.hp <= 0) { b.hp = 0; crash(b, 'car'); } } c.near[b.i] = 2; }
          else if (rel > 9) { crash(b, 'car'); b.vx *= 0.35; b.vz *= 0.35; b.vy += 5; c.near[b.i] = 2; } else { b.vx = Math.sin(c.a) * Math.abs(c.v) * 0.8; b.vz = Math.cos(c.a) * Math.abs(c.v) * 0.8; }
        } else if (b === bikes[0] && !c.near[b.i] && inS && Math.abs(dd) < wide + 1.05 && rel > 13 && b.gap < c.tall) { c.near[b.i] = 1; b.cash += 20; b.boost = Math.min(1, b.boost + 0.09); emit(b, 'miss', { cash: 20 }); } } }
  }
  /* ── Patrol: wakes behind you, busts you if it is close while you are down or crawling ── */
  function patrol() {
    const me = bikes[0]; if (me.done || R.busted) return;
    for (const b of bikes) { if (!b.cop) continue; if (b.idle) { if (R.t > b.wake && !me.down && me.prog > 120) { b.idle = false; place(b, me.prog - 65, clamp(me.d, -4, 4), me.speed); b.prog = me.prog - 65; b.hp = 120; b.down = 0; emit(me, 'siren'); } continue; }
      const far = Math.hypot(b.x - me.x, b.z - me.z); if (me.prog - b.prog > 230) { b.idle = true; b.wake = R.t + 12; emit(me, 'lost'); continue; }
      if (!b.down && far < 11 && (me.down || me.speed < 5)) { me.bust += DT; if (me.bust > 0.85) { R.busted = true; R.endAt = R.t + 2.4; me.done = 0; emit(me, 'busted'); return; } } }
    if (!me.down && me.speed > 6) me.bust = 0;
  }

  // dirt from a rear wheel in front of you lands on your goggles
  function roost(me) {
    if (me.down || road) return; const fx = Math.sin(me.a), fz = Math.cos(me.a); let rate = 0;
    for (const b of bikes) { if (b === me || b.idle || !b.contact || !b.gas || b.down) continue; const dx = b.x - me.x, dz = b.z - me.z, f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx); if (f > 1 && f < 10 && side < 0.8 + f * 0.13) rate += 0.42 * (1 - f / 12); }
    if (me.contact && Math.abs(me.d) > 8.4 && me.speed > 9) rate += 0.05;
    const old = Math.floor(me.mud * 14); me.mud = Math.min(1, me.mud + rate * DT); if (Math.floor(me.mud * 14) > old) emit(me, 'mud');
  }

  R.order = () => bikes.filter((b) => !b.cop).sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog));
  R.wipe = () => { bikes[0].mud = 0; };
  R.step = (input = IDLE) => {
    if (R.over) return; const before = R.t; R.t += DT; const me = bikes[0];
    for (const n of [3, 2, 1]) if (before < -n && R.t >= -n) emit(me, 'light', { n }); if (before < 0 && R.t >= 0) emit(me, 'go');
    if (R.t < 0) { me.gas = input.gas; return; }
    if (fight) brawl(input); if (R.cars.length) drivers(); if (cops) patrol();
    for (const b of bikes) {
      if (b.idle) continue;
      ride(b, b === me && R.busted ? { ...IDLE, brake: 1 } : b.done ? { ...drive2(b), gas: 0.4 } : b.ai ? drive(b) : input);
      if (!b.done) b.lapT += DT;
      if (b.prog >= L * (b.lap + 1) && !b.done && !b.cop && !R.busted) { const time = b.lapT; b.lapT = 0; b.lap++; b.laps.push(time); const best = !b.best || time < b.best; if (best) b.best = time; emit(b, 'lap', { n: b.lap, time, best }); if (mode !== 'stunt' && b.lap >= laps) { b.done = R.t; emit(b, 'finish'); } }
    }
    if (bikes.length > 1) bump(); roost(me); if (R.busted && R.t > R.endAt) R.over = true;
    if (mode !== 'stunt' && me.done && R.t > me.done + 2.2) R.over = true;
    if (mode === 'stunt' && R.t >= limit && (me.contact || R.t > limit + 4)) { R.over = true; emit(me, 'finish'); }
  };
  function drive2(b) { if (!b.ai) b.ai = { lane: 0, next: 1e9, skill: 0.6, react: 0, pace: 0.6 }; return drive(b); }
  return R;
}
