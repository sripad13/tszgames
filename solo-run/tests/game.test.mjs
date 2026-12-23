// node --test solo-run/tests/game.test.mjs
import test from 'node:test';
import assert from 'node:assert';
import { createRun, encode, decode, dailySeed, defendersFor, rnd, laneAt } from '../js/game.js';
// a player who sees the next defender and reacts at the last moment, and sometimes gets it wrong
export function bot(seed, skill = 1, cap = 60 * 240) {
  const s = createRun(seed); let tx = 0, n = 0;
  while (!s.over && n++ < cap) {
    const near = s.defs.filter(o => !o.done && o.D > s.D && o.D - s.D < 26).sort((a, b) => a.D - b.D), o = near[0]; let jump = false;
    if (o) { const dz = o.D - s.D, slip = rnd(seed, 5000 + Math.floor(o.D)) > skill;
      if (o.kind === 'slide') jump = dz < 3 && !slip; else if (dz < o.commit + 1 && !slip) { const pack = near.filter(q => q.D - o.D < 3 && q.kind !== 'slide').map(q => q.x), L = laneAt(o.D); let best = -1, bx = 0;
        for (let x = -L; x <= L; x += .25) { const g = Math.min(...pack.map(p => Math.abs(p - x))), r = Math.min(g, 2.3) - Math.abs(x - s.x) * .22; if (r > best) { best = r; bx = x; } } tx = bx; } }
    s.step(tx, jump);
  } return s;
}
test('same seed, same defenders', () => { assert.deepEqual(defendersFor(42, 3), defendersFor(42, 3)); assert.notDeepEqual(defendersFor(42, 3), defendersFor(43, 3)); });
test('standing still loses the ball early', () => { for (let i = 1; i < 30; i++) { const s = createRun(i * 999); while (!s.over) s.step(0, false); assert.ok(s.goals < 1, 'seed ' + i); } });
test('runs can be beaten, and better players go further', () => {
  const avg = k => { let t = 0; for (let i = 1; i <= 60; i++) t += bot(i * 7919, k).D; return t / 60; }; const [a, b, c] = [avg(.8), avg(.95), avg(1)];
  console.log('average metres', a | 0, b | 0, c | 0); assert.ok(a < b && b < c && c > 210, [a, b, c].join());
});
test('challenge codes survive the round trip and reject edits', () => {
  const s = bot(dailySeed(20800)), code = encode({ ...s, kit: 3, name: 'Zoë 9!' }), r = decode('https://x.y/#' + code + ' hi');
  assert.match(code, /^[a-z0-9-]+$/); assert.equal(r.score, s.score); assert.equal(r.seed, s.seed); assert.equal(r.name, 'Zoe9'); assert.equal(r.kit, 3);
  r.path.forEach((x, i) => assert.ok(Math.abs(x - s.path[i]) < .21)); assert.equal(decode(code.replace(/^run-(\w+)-\w+/, 'run-$1-zz')), null); console.log('code length', code.length);
});
