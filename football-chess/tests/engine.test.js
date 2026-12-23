// Run with: node --test football-chess/tests/engine.test.js
const test = require('node:test'), assert = require('node:assert');
const E = require('../js/engine.js'), PUZZLES = require('../js/puzzles.js');
const same = (a, b) => { assert.deepEqual(E.plain(a), b); a.pos.forEach((q, i) => assert.equal(a.occ[q], i)); assert.equal(a.occ.filter((x) => x >= 0).length, 10); };
const rand = (a) => () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };

test('every move can be taken back exactly', () => {
  const r = rand(7);
  for (let g = 0; g < 60; g++) {
    const p = E.position(g % 2);
    for (let n = 0; n < 40; n++) {
      const all = E.moves(p), before = E.plain(p); assert.equal(new Set(all).size, all.length, 'same move twice');
      for (const m of all) { const u = E.make(p, m); if (!E.isGoal(m)) assert.ok(p.ball >= 0 && p.ball < E.N); E.unmake(p, u); same(p, before); }
      const m = all.filter((x) => !E.isGoal(x)); E.make(p, m[Math.floor(r() * m.length)]);
    }
  }
});
test('both sides start with the same choices', () => assert.equal(E.moves(E.position(0)).length, E.moves(E.position(1)).length));
test('a blocked line is no shot, and a free pass can open one', () => {
  // your rook on the ball in column d, rival king in the way; your queen beside him has a clear column
  const p = E.position(0, [45, 24, 42, 48, 25, 3, 0, 7, 13, 6], 24);
  assert.deepEqual(E.shots(p, 0).map(E.pre).filter((x) => x < 0), []);
  assert.ok(E.shots(p, 0).some((m) => E.pre(m) === 25));
});
test('a tackle swaps the two players and he cannot tackle straight back', () => {
  const p = E.position(0, [45, 24, 42, 48, 47, 3, 10, 7, 13, 6], 10); // rival rook has the ball above your rook
  assert.ok(E.moves(p).includes(110)); E.make(p, 110);
  assert.deepEqual([p.pos[1], p.pos[6], p.ball], [10, 24, 10]); assert.ok(!E.moves(p).includes(610));
});
test('the player on the ball moves one step only', () => {
  const p = E.position(0, [45, 24, 42, 48, 47, 3, 0, 7, 13, 6], 24);
  for (const m of E.moves(p)) if (E.pre(m) < 0 && m < 1000 && Math.floor(m / 100) === 1) assert.ok(Math.abs(m % 100 % 7 - 3) <= 1 && Math.abs(Math.floor(m % 100 / 7) - 3) <= 1);
});
test('every puzzle can be forced in its number of turns, no quicker, with one first move', () => {
  assert.equal(PUZZLES.length, 364);
  for (const [n, ...x] of PUZZLES) {
    const p = E.position(0, x.slice(0, 10), x[10]);
    assert.ok(!E.forced(p, n - 1), 'quicker goal'); assert.deepEqual(E.moves(p).filter((m) => E.wins(p, m, n)), [x[11]]);
  }
});
test('playing the winning moves beats the best defence', () => {
  for (const [n, ...x] of PUZZLES) {
    const p = E.position(0, x.slice(0, 10), x[10]); let left = n, done = false;
    while (left) { const m = E.moves(p).find((k) => E.wins(p, k, left)); assert.ok(m); if (E.isGoal(m)) { done = true; break; } E.make(p, m); left--; E.make(p, E.reply(p, left)); }
    assert.ok(done);
  }
});
test('Pro beats Rookie, and the AI only makes legal moves', () => {
  const r = rand(3); let w = 0;
  for (let i = 0; i < 12; i++) { const s = E.newMatch({}); s.p.turn = i % 2; while (!s.over) { const p = E.revive(s.p); E.play(s, E.think(p, p.turn ? 'rookie' : 'pro', r)); } w += s.score[0] > s.score[1]; }
  assert.ok(w >= 9, `won ${w} of 12`);
});
