// Run with: node --test football-battleships/tests/engine.test.js
const test = require('node:test'), assert = require('node:assert'), E = require('../js/engine.js');
const F = Object.keys(E.FORMS);
function good(t) { const all = t.lines.flatMap((l) => l.cells); assert.equal(all.length, 11); assert.equal(new Set(all).size, 11); t.lines.forEach((l, i) => { assert.equal(l.cells.length, E.FORMS[t.form][i]); assert.ok(E.SPOTS[l.n].some((s) => s.join() === l.cells.slice().sort((a, b) => a - b).join()), 'line is broken'); }); }

test('every random team is a legal eleven', () => { const r = E.rng('t'); for (let i = 0; i < 1500; i++) good(E.randomTeam(F[i % 3], r)); });
test('lines cannot run off the pitch or wrap round', () => { assert.equal(E.span(5, 3, false), null); assert.equal(E.span(35, 3, true), null); assert.deepEqual(E.span(4, 3, false), [4, 5, 6]); });
test('a through ball stops at the first player, and beating a line scores', () => {
  const t = { form: '4-4-2', hits: [], lines: [{ n: 1, cells: [24] }, { n: 4, cells: [0, 1, 2, 3] }, { n: 4, cells: [7, 8, 9, 10] }, { n: 2, cells: [47, 48] }] }, v = E.newView('4-4-2');
  assert.deepEqual(E.throughCells(24), [31, 24, 17]); const res = E.receive(t, [31, 24, 17]); assert.deepEqual(res.map((x) => x.hit), [false, true]);
  assert.deepEqual(E.note(v, res), { hit: true, goal: true }); assert.equal(E.goals(v), 1); assert.equal(v.marks[17], undefined);
});
test('a through ball always stays on the pitch', () => { for (let q = 0; q < E.N; q++) for (const c of E.throughCells(q)) assert.ok(c >= 0 && c < E.N && c % 7 === q % 7); });
test('only an untouched line can be moved, once, to free squares', () => {
  const r = E.rng('m'), t = E.randomTeam('4-3-3', r); E.receive(t, [t.lines[1].cells[0]]); assert.throws(() => E.reshape(t, 1, t.lines[1].cells));
  const to = E.SPOTS[3].find((s) => E.fits(t, 2, s)); E.reshape(t, 2, to); good(t); assert.throws(() => E.reshape(t, 3, t.lines[3].cells));
});
test('after a reshape, searched squares can be tried again', () => { const v = E.newView('4-4-2'); E.note(v, [{ q: 5, hit: false, line: null }]); assert.ok(!E.canPass(v, 5)); E.reshaped(v); assert.ok(E.canPass(v, 5)); });
function match(seed, lv) {
  const r = E.rng(seed), t = [0, 1].map(() => E.randomTeam(F[Math.floor(r() * 3)], r)), v = [E.newView(t[1].form), E.newView(t[0].form)]; let w = seed % 2;
  for (let n = 0; n < 400; n++) {
    const m = E.thinkReshape(t[w], v[1 - w], lv[w], r); if (m) { E.reshape(t[w], m.i, m.cells); good(t[w]); E.reshaped(v[1 - w]); }
    for (;;) { const a = E.think(v[w], t[w], lv[w], r); if (a.t === 'through') { assert.ok(t[w].through > 0); t[w].through--; } else assert.ok(E.canPass(v[w], a.q)); const x = E.note(v[w], E.receive(t[1 - w], a.t === 'through' ? E.throughCells(a.q) : [a.q])); if (E.goals(v[w]) === 4) return w; if (!x.hit) break; }
    w = 1 - w;
  }
  assert.fail('match never ends');
}
test('matches always finish and the levels are in order', () => {
  const N = 700, rate = (a, b) => { let n = 0; for (let i = 0; i < N; i++) n += match(i, [a, b]) === 0; return n / N; };
  assert.ok(rate('pro', 'rookie') > 0.56); assert.ok(rate('legend', 'pro') > 0.5); assert.ok(rate('legend', 'rookie') > 0.62);
});
