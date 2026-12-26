// Run with: node --test motocross/tests/race.test.mjs
import test from 'node:test'; import assert from 'node:assert';
import { TRACKS, buildTrack, RIBBON } from '../js/track.js'; import { createRace, DT } from '../js/race.js';
const tracks = TRACKS.map(buildTrack), gulch = tracks[0];
const run = (track, opts, until) => { const r = createRace(track, opts), log = []; while (!until(r) && r.t < 500) { r.step(); r.bikes.forEach((b) => log.push(...b.events.splice(0).map((e) => ({ ...e, i: b.i })))); } return { r, log }; };

test('tracks close up, never cross themselves, and put jumps on the ground they shape', () => {
  for (const t of tracks) {
    assert.ok(t.length > 900 && t.length < 1500, t.id); assert.ok(t.feats.length >= 6, `${t.id}: ${t.feats.length} jumps`);
    for (let i = 0; i < t.n; i += 3) for (let j = i + 60; j < Math.min(t.n, i + t.n - 60); j += 3) assert.ok(Math.hypot(t.cx[i] - t.cx[j], t.cz[i] - t.cz[j]) > RIBBON * 2 + 4, `${t.id} at ${i} and ${j}`);
    t.feats.forEach((f, i) => { const n = t.feats[i + 1]; if (n) assert.ok(f.s + f.len < n.s); assert.ok(f.s >= 60); });
  }
});
test('a place on the track and the nearest point agree', () => { for (const t of tracks) for (let s = 0; s < t.n; s += 37) for (const d of [-6, 0, 6]) { const p = t.place(s, d), q = t.near(p.x, p.z, null); assert.ok(Math.abs(q.s - s) < 0.6 || Math.abs(q.s - s) > t.n - 1, `${t.id} ${s}`); assert.ok(Math.abs(q.d - d) < 0.3); } });
test('full races finish on every track and level, with real air', () => {
  for (const t of tracks) for (const level of ['rookie', 'pro', 'factory']) { const { r, log } = run(t, { laps: 2, level, seed: 4, auto: true }, (x) => x.over); assert.ok(r.over && r.bikes[0].laps.length === 2, `${t.id} ${level}`); assert.ok(Math.max(...log.filter((e) => e.type === 'land').map((e) => e.air)) > 1); assert.ok(log.filter((e) => e.type === 'crash').length < 6); }
});
test('harder rivals are quicker', () => { const lap = (level) => { const { r } = run(gulch, { laps: 2, level, seed: 8, auto: true }, (x) => x.over); return r.order()[0].done; }; assert.ok(lap('factory') < lap('pro') && lap('pro') < lap('rookie')); });
test('the same seed gives the same race', () => { const go = () => run(gulch, { seed: 21, auto: true }, (r) => r.t > 30).r.bikes.map((b) => [b.x, b.z, b.score]); assert.deepEqual(go(), go()); });

// throw a bike in the air over flat ground and play with the controls
const fly = (vy, hand) => { const t = { ...gulch, ground: () => 0, near: (x, z, h, o = {}) => ((o.s = 30), (o.d = 0), o), heightAt: () => 0 }, r = createRace(t, { mode: 'stunt' }), b = r.bikes[0]; r.t = 0; Object.assign(b, { y: 0.2, vy, vz: 18 * Math.cos(b.a), vx: 18 * Math.sin(b.a), contact: false, pitch: 0.2, takePitch: 0.2 }); const ev = []; for (let i = 0; i < 400 && !ev.some((e) => e.type === 'land' || e.type === 'crash'); i++) { r.step({ steer: 0, gas: 1, brake: 0, hop: false, ...hand(b) }); ev.push(...b.events.splice(0)); } return { b, end: ev.find((e) => e.type === 'land' || e.type === 'crash') }; };
test('a backflip let go in time lands and scores', () => { const { end } = fly(11, (b) => ({ brake: b.air > 0.1 && b.pitch < 5 ? 1 : 0 })); assert.equal(end.type, 'land'); assert.ok(end.names.includes('Backflip') && end.pts >= 500); });
test('a backflip held into the ground crashes', () => { const half = fly(5.2, (b) => ({ brake: b.air > 0.1 ? 1 : 0 })).end; assert.equal(half.type, 'crash'); });
test('hands off the bars on landing is a crash, hands back on scores', () => { const held = fly(8, (b) => ({ hop: b.air > 0.1 })).end, back = fly(8, (b) => ({ hop: b.air > 0.1 && b.vy > -3 })).end; assert.deepEqual([held.type, held.why], ['crash', 'hands']); assert.ok(back.names.includes('No-hander')); });
test('braking for a corner never starts a flip', () => { const { end, b } = fly(9, () => ({ brake: 0 })); assert.equal(end.type, 'land'); const r = createRace(gulch, { mode: 'stunt' }), m = r.bikes[0]; for (let i = 0; i < 120 * 40; i++) { r.step({ steer: 0, gas: 1, brake: 1 }); assert.equal(m.flipping, false); } });
test('leaving the track puts you back on it, and cutting across does not count as progress', () => { const r = createRace(gulch, { mode: 'stunt' }), b = r.bikes[0]; let reset = 0; for (let i = 0; i < 120 * 25; i++) { r.step({ steer: r.t > 1 ? 0.12 : 0, gas: 1, brake: 0 }); reset += b.events.splice(0).filter((e) => e.type === 'reset').length; } assert.ok(reset > 0); assert.ok(Math.abs(b.d) < 26); assert.ok(b.prog < 25 * 36); });
test('riding behind someone muddies your goggles, a clean lens clears them', () => { const r = createRace(gulch, { seed: 2 }), me = r.bikes[0]; while (r.t < 8) { r.step(); const o = r.bikes[1]; Object.assign(me, { x: o.x - Math.sin(o.a) * 3, z: o.z - Math.cos(o.a) * 3, a: o.a, y: o.y, s: o.s }); } assert.ok(me.mud > 0.3); r.wipe(); assert.equal(me.mud, 0); });
