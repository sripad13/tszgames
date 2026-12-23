// Run with: node --test football-blackjack/tests/engine.test.js
const test = require('node:test'), assert = require('node:assert'), E = require('../js/engine.js');
const C = (t) => t.split(' ').map((x) => E.RANKS.indexOf(x) * 4);
const at = (n) => (s) => s.phase === 'over21' ? (s.var[E.actor(s)] ? 'var' : 'accept') : E.total(s.phase === 'attack' ? s.att : s.keep) < n ? 'draw' : 'stop';
function play(seed, a, b) {
  const s = E.newMatch({ seed });
  for (let i = 0; s.phase !== 'over'; i++) {
    assert.ok(i < 5000); if (s.phase === 'ready') { E.start(s); continue; }
    const p = E.actor(s) ? b : a; s.level = typeof p === 'string' ? p : 'pro'; E.act(s, typeof p === 'string' ? E.think(s) : p(s));
    assert.equal(new Set([...s.att, ...s.keep]).size, s.att.length + s.keep.length);
  }
  return s;
}
const set = (att, keep, by) => Object.assign(E.start(E.newMatch({ seed: 't' })), { att: C(att), keep: C(keep), by: by || 0, phase: 'attack', score: [0, 0], round: 1, piles: [C('10 10 10'), C('10 10 10')] });

test('aces count 1 or 11', () => { assert.equal(E.total(C('A K')), 21); assert.equal(E.total(C('A A 9')), 21); assert.equal(E.total(C('A 6 K')), 17); assert.equal(E.total(C('K Q 5')), 25); });
test('higher total scores, a tie is a save', () => {
  let s = set('10 9', '10 8'); E.act(s, 'stop'); E.act(s, 'stop'); assert.equal(s.result.goal, true);
  s = set('10 9', '10 9'); E.act(s, 'stop'); E.act(s, 'stop'); assert.equal(s.result.goal, false);
});
test('over 21 is offside, unless VAR takes the card back', () => {
  let s = set('10 6', '10 5'); E.act(s, 'draw'); assert.equal(s.phase, 'over21'); E.act(s, 'accept'); assert.deepEqual([s.result.how, s.result.goal], ['offside', false]);
  s = set('10 6', '10 5'); E.act(s, 'draw'); E.act(s, 'var'); assert.equal(s.phase, 'keep'); E.act(s, 'stop'); assert.deepEqual([s.result.goal, s.result.att, s.var[0]], [true, 16, 0]);
});
test('five cards without going over is a goal', () => { const s = set('2 2 3 A', '10 10'); s.piles[0] = C('2'); E.act(s, 'draw'); assert.deepEqual([s.result.how, s.result.goal], ['five', true]); });
test('the same seed deals the same cards whatever happens', () => {
  const a = E.newMatch({ seed: 'd' }), b = E.newMatch({ seed: 'd' });
  const deal = (s, p) => { const out = []; while (s.round < 6) { if (s.phase === 'ready') { E.start(s); out.push([s.att.slice(0, 2), s.keep.slice(0, 2)]); } else E.act(s, p(s)); } return out; };
  assert.deepEqual(deal(a, at(12)), deal(b, at(18)));
});
test('the AI does not use the player\'s hidden card', () => {
  for (let i = 0; i < 40; i++) {
    const s = E.newMatch({ seed: 'h' + i, level: 'legend' }); E.start(s); if (s.phase !== 'attack') continue; E.act(s, 'stop'); // player shot, AI in goal
    const x = JSON.parse(JSON.stringify(s)); x.att[0] = null; assert.equal(E.think(x), E.think(s));
    const k = E.newMatch({ seed: 'k' + i, level: 'legend' }); k.round = 1; E.start(k); if (k.phase !== 'attack') continue; // AI attacks
    const y = JSON.parse(JSON.stringify(k)); y.keep[0] = null; assert.equal(E.think(y), E.think(k));
  }
});
test('the odds shown match what happens', () => {
  let said = 0, got = 0, n = 0;
  for (let i = 0; i < 6000; i++) { const s = E.newMatch({ seed: 'o' + i, level: 'legend' }); E.start(s); if (s.phase !== 'attack') continue; said += E.odds(s).stop; s.var = [0, 0]; E.act(s, 'stop'); while (s.phase === 'keep') E.act(s, E.think(s)); got += s.result.goal; n++; }
  assert.ok(Math.abs(said - got) / n < 0.03, `said ${said / n}, got ${got / n}`);
});
test('levels are in order and simple habits do not beat Legend', () => {
  const N = 2500, rate = (a, b) => { let w = 0; for (let i = 0; i < N; i++) { const s = play('q' + i, a, b); w += s.score[0] > s.score[1]; } return w / N; };
  assert.ok(rate('legend', 'rookie') > 0.56); for (const n of [12, 15, 17, 19]) assert.ok(rate(at(n), 'legend') < 0.52, 'stops at ' + n);
});
