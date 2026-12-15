// The live head-to-head runs the same season in two browsers. It only works if the engine gives
// identical results for the same seed, cars, plans and radio calls, in whatever order the calls arrive.
// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function engine() {
  const ctx = { window: {}, Math, JSON, Object, Array, Date, String, Number, Set };
  vm.createContext(ctx);
  for (const f of ['data.js', 'engine.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx);
  return ctx.window.F1Engine;
}
const H = { name: 'Host', color: '#e10600', pu: 'pu-mer', chassis: 'ch-b', aero: 'ae-ar', crew: 'cr-st', drivers: ['LEC', 'ALB'] };
const G = { name: 'Guest', color: '#2f6bff', pu: 'pu-fer', chassis: 'ch-b', aero: 'ae-md', crew: 'cr-av', drivers: ['NOR', 'SAI'] };
const plan = { mode: 'push', start: 'S', stops: [{ at: 0.3, tyre: 'M' }, { at: 0.65, tyre: 'H' }] };

function play(E, reverse) {
  const S = E.newSeason({ humans: [{ id: 'H', build: JSON.parse(JSON.stringify(H)) }, { id: 'G', build: JSON.parse(JSON.stringify(G)) }], seed: 12345, rounds: 8 });
  let R;
  while ((R = E.prepareRound(S, { H: JSON.parse(JSON.stringify(plan)), G: { mode: 'balanced', start: 'M', stops: [{ at: 0.5, tyre: 'H' }] } }))) {
    const calls = R.main.calls.slice();
    if (reverse) calls.reverse();
    for (const c of calls) E.decide(S, R, c, c.kind === 'pit' ? (c.team === 'H' ? 'B' : 'C') : c.kind === 'sc' ? 'box' : 'go');
    E.commitRound(S, R);
  }
  return S.final.teams.map(t => t.id + ':' + t.pts).join(' ');
}

test('same inputs give the same season, whatever order the radio calls arrive in', () => {
  const a = play(engine(), false), b = play(engine(), true);
  assert.strictEqual(a, b);
});

test('an unknown tyre in a plan does not crash the race', () => {
  const E = engine();
  const S = E.newSeason({ humans: [{ id: 'YOU', build: JSON.parse(JSON.stringify(H)) }], seed: 1 });
  assert.ok(E.runRound(S, { YOU: { mode: 'x', start: 'Z', stops: [{ at: 'nope', tyre: 'Q' }] } }));
});
