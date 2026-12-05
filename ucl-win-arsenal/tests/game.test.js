// Engine tests: real data integrity, bracket rules and full simulated campaigns. Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const E = require('../engine.js');

test('starting table matches the real one after matchday 5', () => {
  const U = E.newState(), tb = E.table(U);
  assert.strictEqual(tb.length, 36);
  assert.deepStrictEqual(tb.slice(0, 8).map(x => x.t), ['Real Madrid', 'Paris Saint-Germain', 'Como', 'Barcelona', 'Liverpool', 'Real Betis', 'Arsenal', 'Manchester City']);
  assert.strictEqual(tb[6].pts, 11);
  assert.strictEqual(tb[35].t, 'Slovan Bratislava');
  const sum = i => Object.values(E.TAB0).reduce((s, r) => s + r[i], 0);
  assert.strictEqual(sum(0), sum(2), 'wins equal losses');
  assert.strictEqual(sum(3), sum(4), 'goals for equal goals against');
  for (const r of Object.values(E.TAB0)) assert.strictEqual(r[0] + r[1] + r[2], 5);
});

test('every team plays exactly once on each remaining matchday, with known teams only', () => {
  for (const md of E.FIX) {
    const seen = md.flat();
    assert.strictEqual(seen.length, 36);
    assert.strictEqual(new Set(seen).size, 36);
    for (const t of seen) assert.ok(t in E.TEAMS && t in E.TAB0, t);
  }
  const ars = E.FIX.map(md => md.find(f => f.includes('Arsenal')));
  assert.deepStrictEqual(ars, [['Arsenal', 'Real Madrid'], ['Real Betis', 'Arsenal'], ['Arsenal', 'Sabah']]);
});

test('Saka and Zubimendi miss Real Madrid but are back for Betis', () => {
  const U = E.newState(), d = E.LEAGUE_DATES;
  const p = n => U.pl.find(x => x.n === n);
  assert.ok(!E.avail(p('Bukayo Saka'), d[0]) && E.avail(p('Bukayo Saka'), d[1]));
  assert.ok(!E.avail(p('Martín Zubimendi'), d[0]));
  assert.ok(!U.xi.some(id => ['Bukayo Saka', 'Martín Zubimendi'].includes(U.pl[id].n)));
});

function run(U) {
  for (let i = 0; i < 40 && !U.over; i++) {
    if (U.pend) { E.choose(U, i % 2); continue; }
    E.autoPick(U);
    const r = E.play(U);
    assert.ok(r && !r.error, 'game plays');
    assert.ok(Math.abs(r.a - r.b) <= 3, 'margin ' + r.a + '-' + r.b);
  }
  return U;
}

test('a full campaign always ends, and the bracket follows UEFA rules', () => {
  for (let n = 0; n < 300; n++) {
    const U = run(E.newState());
    assert.ok(['league', 'po', 'r16', 'qf', 'sf', 'final', 'champions'].includes(U.over), U.over);
    assert.ok(U.gp >= 3 && U.gp <= 12);
    const K = U.ko, pos = U.lpos;
    if (!K) continue;
    assert.strictEqual(K.po.length, 8);
    for (const t of K.po) { assert.ok(pos[t.b] >= 9 && pos[t.b] <= 16 && pos[t.a] >= 17 && pos[t.a] <= 24, 'seeded team hosts the second leg'); assert.ok(pos[t.a] + pos[t.b] >= 31 && pos[t.a] + pos[t.b] <= 35, 'right section'); }
    assert.strictEqual(K.r16.length, 8);
    for (const t of K.r16) assert.ok(pos[t.b] <= 8, 'top eight host the second leg');
    for (let h = 0; h < 2; h++) { const top = K.r16.filter(t => t.half === h).map(t => pos[t.b]).sort((a, b) => a - b); assert.deepStrictEqual(top.map(p => Math.ceil(p / 2)), [1, 2, 3, 4], 'one team from each seeded pair per half'); }
    assert.ok(K.champ, 'the competition always finishes with a winner');
    if (U.over === 'champions') assert.strictEqual(K.champ, 'Arsenal');
    for (const rd of ['qf', 'sf']) for (const t of K[rd]) assert.ok(pos[t.b] < pos[t.a], 'better league position hosts the second leg');
  }
});

test('difficulty: autopilot wins it about 2% of the time, and no game is won by more than three goals', () => {
  let wins = 0; const N = 3000;
  for (let n = 0; n < N; n++) if (run(E.newState()).over === 'champions') wins++;
  const r = wins / N;
  assert.ok(r > .005 && r < .04, 'win rate ' + r);
});

test('about 90% of knockout exits come from a penalty: a late foul or a lost shootout with 1-3 named misses', () => {
  let exits = 0, pen = 0;
  for (let n = 0; n < 3000; n++) {
    const U = run(E.newState());
    if (!['po', 'r16', 'qf', 'sf', 'final'].includes(U.over)) continue;
    exits++; const L = U.last;
    assert.strictEqual(L.through, false);
    assert.ok(Math.abs(L.a - L.b) <= 3);
    if (L.foul) { pen++; assert.strictEqual(L.agg[1] - L.agg[0], 1, 'foul decides it by one goal'); assert.ok(!L.pens && L.b >= 1); }
    else if (L.pens) { pen++; assert.strictEqual(L.agg[0], L.agg[1], 'level before the shootout'); assert.ok(L.pens[0] < L.pens[1] && L.miss.length >= 1 && L.miss.length <= 3); }
  }
  const r = pen / exits;
  assert.ok(r > .86 && r < .95, 'penalty exit rate ' + r);
});

test('a game decided in extra time shows the full score and counts as a win or loss', () => {
  let seen = 0;
  for (let n = 0; n < 4000 && seen < 20; n++) {
    const U = E.newState();
    for (let i = 0; i < 40 && !U.over; i++) {
      if (U.pend) { E.choose(U, 0); continue; }
      E.autoPick(U); const L = E.play(U);
      if (L.etA != null) {
        seen++;
        assert.strictEqual(L.fa, L.a + L.etA); assert.strictEqual(L.fb, L.b + L.etB);
        assert.strictEqual(L.r, L.fa > L.fb ? 'W' : L.fa === L.fb ? 'D' : 'L');
        assert.strictEqual(L.goals.length, L.fa, 'every Arsenal goal in the list is in the score');
      }
    }
  }
  assert.ok(seen > 0);
});

test('auto-pick ignores fitness; the rotating pick does not', () => {
  const U = E.newState();
  const saka = U.pl.find(p => p.n === 'Bukayo Saka'); saka.back = null; saka.fit = 40;
  E.autoPick(U); assert.ok(U.xi.includes(saka.id), 'auto-pick keeps an exhausted star');
  E.autoPick(U, true); assert.ok(!U.xi.includes(saka.id), 'rotating pick rests him');
});
