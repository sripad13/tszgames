// Run with: node --test motocross/tests/race.test.mjs
import test from 'node:test'; import assert from 'node:assert';
import { TRACKS, buildTrack, RIBBON } from '../js/track.js'; import { createRace, DT, EVENTS, SHARE, BIKES, spec } from '../js/race.js';
const tracks = TRACKS.map(buildTrack), gulch = tracks.find((t) => t.id === 'gulch'), road = tracks.find((t) => t.id === 'saltline'), dirtTracks = tracks.filter((t) => !t.road);
const run = (track, opts, until) => { const r = createRace(track, opts), log = []; while (!until(r) && r.t < 500) { r.step(); r.bikes.forEach((b) => log.push(...b.events.splice(0).map((e) => ({ ...e, i: b.i })))); } return { r, log }; };

test('tracks close up, never cross themselves, and put jumps on the ground they shape', () => {
  for (const t of tracks) {
    assert.ok(t.length > 900 && t.length < 2600, t.id); assert.ok(t.feats.length >= (t.road ? 4 : 6), `${t.id}: ${t.feats.length} jumps`);
    for (let i = 0; i < t.n; i += 3) for (let j = i + 60; j < Math.min(t.n, i + t.n - 60); j += 3) assert.ok(Math.hypot(t.cx[i] - t.cx[j], t.cz[i] - t.cz[j]) > RIBBON * 2 + 4, `${t.id} at ${i} and ${j}`);
    t.feats.forEach((f, i) => { const n = t.feats[i + 1]; if (n) assert.ok(f.s + f.len < n.s); assert.ok(f.s >= 60); });
  }
});
test('a place on the track and the nearest point agree', () => { for (const t of tracks) for (let s = 0; s < t.n; s += 37) for (const d of [-6, 0, 6]) { const p = t.place(s, d), q = t.near(p.x, p.z, null); assert.ok(Math.abs(q.s - s) < 0.6 || Math.abs(q.s - s) > t.n - 1, `${t.id} ${s}`); assert.ok(Math.abs(q.d - d) < 0.3); } });
test('full races finish on every track and level, with real air', () => {
  for (const t of dirtTracks) for (const level of ['rookie', 'pro', 'factory']) { const { r, log } = run(t, { laps: 2, fight: false, level, seed: 4, auto: true }, (x) => x.over); assert.ok(r.over && r.bikes[0].laps.length === 2, `${t.id} ${level}`); assert.ok(Math.max(...log.filter((e) => e.type === 'land').map((e) => e.air)) > 1); assert.ok(log.filter((e) => e.type === 'crash').length < 6); }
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

// two bikes side by side on a straight road, both rolling along
const duel = (them = {}, us = {}) => { const r = createRace(road, { bots: 1, seed: 3 }), [a, b] = r.bikes; r.t = 10; a.weapon = us.weapon || 0; const pair = () => { const p = road.place(40, 2), q = road.place(40, 3.6); Object.assign(a, { x: p.x, y: p.y, z: p.z, a: p.a, s: 40, d: 2, vx: 0, vz: 0, vy: 0 }); Object.assign(b, { x: q.x, y: q.y, z: q.z, a: q.a, s: 40, d: 3.6, vx: 0, vz: 0, vy: 0, ...them }); }; return { r, a, b, pair, log: [] }; };
const beat = (d, n, input) => { for (let i = 0; i < n; i++) { if (!d.b.down) d.pair(); d.b.cool = 9; d.r.step(input(i)); d.log.push(...d.a.events.splice(0)); } };
test('punches wear a rival down, the last one pays', () => { const d = duel(); beat(d, 120 * 6, (i) => ({ punch: i % 70 === 0 })); const ko = d.log.find((e) => e.type === 'ko'); assert.ok(ko && ko.cash === 100 && d.a.cash >= 100); });
test('a pipe hits harder than a fist, and wears out', () => { const d = duel({}, { weapon: 2 }); beat(d, 60, (i) => ({ punch: i === 0 })); assert.ok(d.b.hp < 75); assert.equal(d.a.weapon, 1); });
test('punching a rider mid-swing takes the pipe', () => { const d = duel(); d.b.weapon = 5; d.b.atk = { kind: 'pipe', side: -1, t: 0, wind: 9, hit: false }; beat(d, 40, (i) => ({ punch: i === 0 })); assert.ok(d.a.weapon > 0 && d.b.weapon === 0); });
test('head-on into traffic is a crash, the barrier keeps you on the road', () => {
  const r = createRace(road, { mode: 'time', traffic: 1 }), b = r.bikes[0], c = r.cars[0]; r.t = 5; const p = road.place(c.s - 14, c.d); Object.assign(b, { x: p.x, y: p.y, z: p.z, a: p.a, s: c.s - 14, d: c.d, vx: Math.sin(p.a) * 38, vz: Math.cos(p.a) * 38 }); let hit = false; for (let i = 0; i < 400 && !hit; i++) { r.step({ steer: 0, gas: 1, brake: 0 }); hit = b.events.splice(0).some((e) => e.type === 'crash' && e.why === 'car'); } assert.ok(hit);
  const q = createRace(road, { mode: 'time' }), m = q.bikes[0]; for (let i = 0; i < 120 * 20; i++) { q.step({ steer: 0.3, gas: 1, brake: 0 }); assert.ok(Math.abs(m.d) < 9.6); } });
test('a patrol that catches you stopped busts you', () => { const { r } = run(road, { mode: 'race', cops: 1, bots: 0, seed: 5 }, (x) => x.over || x.t > 80 || (x.t > 20 ? (x.bikes[0].ai = null) && false : (x.bikes[0].ai ??= { lane: 3, next: 1e9, skill: 0.9, react: 0, pace: 0.9 }) && false)); assert.ok(r.busted); });
test('every upgrade helps, better bikes are better, and faster parts give faster laps', () => {
  const base = spec(0); for (const [k, v] of [['engine', 'top'], ['gearbox', 'acc'], ['tyres', 'grip'], ['brakes', 'brake'], ['nitro', 'nitro']]) assert.ok(spec(0, { [k]: 1 })[v] > base[v]); assert.ok(spec(0, { armour: 2 }).armour < base.armour); assert.ok(spec(2).top > spec(1).top && spec(1).top > base.top);
  const lap = (sp) => run(road, { mode: 'time', laps: 1, auto: true, spec: sp, pace: 1, level: 'pro' }, (x) => x.over).r.bikes[0].best; assert.ok(lap(spec(0, { engine: 4, tyres: 4, gearbox: 4 })) < lap(base) - 3); });
test('the career uses real tracks, gets harder, and can pay for the garage', () => { const ids = new Set(tracks.map((t) => t.id)); EVENTS.forEach((e) => assert.ok(ids.has(e.track))); assert.ok(EVENTS.at(-1).pace > EVENTS[0].pace && EVENTS.at(-1).prize > EVENTS[0].prize); assert.equal(SHARE.length, 6); assert.ok(EVENTS.reduce((a, e) => a + e.prize, 0) > BIKES[2].price); });
