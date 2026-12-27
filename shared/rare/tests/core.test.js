// Run with: node --test shared/rare/tests/core.test.js
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const C = require('../core.js');
const load = (g) => { const w = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../..', g, 'data.js'), 'utf8'), { window: w }); return w.RARE; };
const GAMES = Object.fromEntries(['long-shot', 'full-lap', 'sky-high'].map((g) => { const d = load(g); return [g, { d, ix: C.index(d) }]; }));
const ask = (g, text, said) => { const { d, ix } = GAMES[g], p = d.prompts.find((x) => x[1] === text); assert.ok(p, text); const i = C.find(ix, p[2], said); return i < 0 ? null : d.people[i][0]; };

test('every prompt can be answered, and its 100-point answer can be typed', () => {
  for (const { d, ix } of Object.values(GAMES)) for (const p of d.prompts) {
    assert.ok(p[2].length >= 5, p[1]); assert.strictEqual(new Set(p[2]).size, p[2].length);
    const g = C.gem(p); assert.strictEqual(C.tier(p, g), 5); assert.strictEqual(C.find(ix, p[2], d.people[g][0]), g, `${p[1]}: ${d.people[g][0]}`);
    assert.strictEqual(C.tier(p, p[2][0]), 0, p[1]);
  }
});
test('names: accents, surnames, shared surnames, slips and wrong answers', () => {
  const wc = 'Scored five or more World Cup goals';
  assert.strictEqual(ask('long-shot', wc, 'mbappe'), 'Kylian Mbappé'); assert.strictEqual(ask('long-shot', wc, 'van persie'), 'Robin van Persie');
  assert.strictEqual(ask('long-shot', wc, 'Lewandowsky'), null); assert.strictEqual(ask('long-shot', wc, 'griezman'), ask('long-shot', wc, 'griezmann'));
  assert.strictEqual(ask('sky-high', 'Scored an IPL hundred', 'devilliers'), 'AB de Villiers'); assert.strictEqual(ask('sky-high', 'Scored an IPL hundred', 'Bumrah'), null);
  assert.strictEqual(ask('full-lap', 'Won a Grand Prix in the 1980s', 'Hamilton'), null); assert.strictEqual(ask('full-lap', 'Won a Grand Prix in the 1980s', 'x'), null);
});
test('the daily set is the same for everyone and has seven kinds of prompt', () => {
  for (const { d } of Object.values(GAMES)) for (let n = 1; n < 400; n++) { const a = C.daily(d, n); assert.deepStrictEqual(a, C.daily(d, n)); assert.strictEqual(new Set(a.map((i) => d.prompts[i][0])).size, 7); }
});
