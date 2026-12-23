// Run with: node --test solo-run/tests/game.test.mjs
import test from 'node:test'; import assert from 'node:assert';
import { createRun, defendersFor, encode, decode, dailySeed, today, LAP, LANE } from '../js/game.js';
const bot = (seed, steer) => { const s = createRun(seed); for (let i = 0; i < 60 * 240 && !s.over; i++) { const m = steer(s, i); s.step(m[0], m[1]); } return s; };
const dodge = (s) => { const o = s.defs.find((d) => !d.done && d.D > s.D); if (!o) return [0, false]; const dz = o.D - s.D; if (o.kind === 'slide') return [s.x, dz < 3.6 && dz > 2]; return dz < o.commit ? [o.x + (o.vx > 0 ? -4 : 4), false] : [s.x, false]; };
test('the same seed always gives the same defenders and the same run', () => { assert.deepEqual(defendersFor(77, 2), defendersFor(77, 2)); const a = bot(5, dodge), b = bot(5, dodge); assert.deepEqual([a.score, a.path], [b.score, b.path]); });
test('standing still gets you tackled, dodging gets you further', () => { let still = 0, good = 0; for (let i = 1; i < 60; i++) { still += bot(i, () => [0, false]).score; good += bot(i, dodge).score; } assert.ok(good > still * 1.5, `${good} v ${still}`); });
test('challenge links come back whole, and damaged ones are refused', () => {
  const s = bot(9, dodge), code = encode({ ...s, name: 'Sri Pad', kit: 2 }), r = decode('https://x/#' + code); assert.deepEqual([r.seed, r.score, r.kit, r.name], [9, s.score, 2, 'Sripad']);
  r.path.forEach((x, i) => assert.ok(Math.abs(x - s.path[i]) < 0.25)); assert.equal(decode(code.replace(/run-9-/, 'run-8-')), null); assert.equal(decode('hello'), null);
});
test('players stay on the pitch and each day has its own seed', () => { const s = bot(3, (r, i) => [i % 2 ? 99 : -99, false]); s.path.forEach((x) => assert.ok(Math.abs(x) <= LANE)); assert.notEqual(dailySeed(today()), dailySeed(today() + 1)); assert.equal(defendersFor(1, 0).at(-1).D, 95); assert.equal(LAP, 105); });
