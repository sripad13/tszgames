// Run with: node --test football-poker/tests/engine.test.js
const test = require('node:test');
const assert = require('node:assert');
const E = require('../js/engine.js');

const C = (t) => t.split(' ').map((x) => E.RANKS.indexOf(x.slice(0, -1)) * 4 + 'shdc'.indexOf(x.slice(-1)));
const kind = (t) => E.NAMES[E.kindOf(E.rank(C(t)))];
const beats = (a, b) => assert.ok(E.rank(C(a)) > E.rank(C(b)), `${a} should beat ${b}`);

function play(seed, a, b) {
  const s = E.newMatch({ seed });
  for (let i = 0; s.phase !== 'over'; i++) {
    assert.ok(i < 5000, 'match never ends');
    if (s.phase === 'ready') E.startHand(s);
    else if (s.phase === 'runout') E.runout(s);
    else {
      const who = s.turn, p = who ? b : a;
      s.level = typeof p === 'string' ? p : 'pro';
      E.act(s, who, typeof p === 'string' ? E.think(s, who) : p(s, who));
    }
    assert.ok(s.ball > 0 && s.ball < 100, 'ball off the pitch');
    if (s.holes) assert.equal(new Set([...s.holes.flat(), ...s.board]).size, 4 + s.board.length, 'same card twice');
  }
  return s;
}
// A random legal move, to reach states a sensible player would not.
const wild = (rand) => (s, who) => {
  const o = E.options(s, who), l = [{ t: 'match' }, ...o.pushes.map((by) => ({ t: 'push', by }))];
  if (o.fold) l.push({ t: 'fold' }); if (o.shoot) l.push({ t: 'shoot' }); if (o.sub) l.push({ t: 'sub', i: rand() < 0.5 ? 0 : 1 });
  return l[Math.floor(rand() * l.length)];
};

test('hands are named correctly from seven cards', () => {
  assert.equal(kind('9h 8h 7h 6h 5h Ks Kd'), 'Straight flush');
  assert.equal(kind('Ah 2h 3h 4h 5h Ks Kd'), 'Straight flush');
  assert.equal(kind('Ks Kh Kd Kc 4s 4h 4d'), 'Four of a kind');
  assert.equal(kind('Js Jh Jd 8c 8s 8d 2h'), 'Full house');
  assert.equal(kind('Ad Jd 9d 6d 3d As Ac'), 'Flush');
  assert.equal(kind('As 2h 3c 4d 5s Kh Kd'), 'Straight');
  assert.equal(kind('Qs Kh Ac 2d 3s 9h 7d'), 'High card');
  assert.equal(kind('Qs Qh 5c 5d 9s 9h 2d'), 'Two pair');
});

test('better hands and kickers win', () => {
  beats('6s 5h 4c 3d 2s', 'As 2h 3c 4d 5s');
  beats('As Ah Kc 7d 2s', 'Ad Ac Qc 7h 2h');
  beats('3s 3h 3d 2c 2s', 'As Ks Qs Js 9s');
  beats('Qs Qh 5c 5d Ks', 'Qd Qc 5s 5h Js');
  beats('Ks Kh Kd 2c 2s', 'Qs Qh Qd Ac As');
  assert.equal(E.rank(C('As Kh Qc Jd 10s 2h 3h')), E.rank(C('Ah Kd Qs Jc 10h 4d 5c')));
});

test('best5 picks the cards that make the hand', () => {
  const all = C('Ad Jd 9d 6d 3d As Ac');
  assert.deepEqual(E.best5(all).sort(), C('Ad Jd 9d 6d 3d').sort());
});

test('known odds come out right', () => {
  const e = E.chance(C('As Ah'), [], 20000, E.rng('odds'), 1);
  assert.ok(Math.abs(e - 0.852) < 0.012, `aces won ${e}, expected about 0.852`);
});

test('winning moves the ball by the stake, folding by what you put in', () => {
  const s = E.startHand(E.newMatch({ seed: 'a' }));
  E.act(s, 0, { t: 'push', by: 20 }); E.act(s, 1, { t: 'fold' });
  assert.equal(s.ball, 55);
  E.startHand(s); // side 1 moves first
  E.act(s, 1, { t: 'push', by: 10 }); E.act(s, 0, { t: 'push', by: 10 }); E.act(s, 1, { t: 'fold' });
  assert.equal(s.ball, 70);
});

test('a called shot is always a goal for the attacker or safe ground for the defender', () => {
  for (let i = 0; i < 60; i++) {
    const s = E.newMatch({ seed: 'shot' + i }); s.ball = 80; E.startHand(s);
    E.act(s, 0, { t: 'shoot' }); assert.equal(s.stake[0], 20);
    E.act(s, 1, { t: 'match' }); while (s.phase === 'runout') E.runout(s);
    if (s.result.winner === 0) assert.deepEqual([s.score[0], s.ball], [1, 50]);
    else assert.equal(s.ball, s.result.winner === 1 ? 60 : 80);
  }
});

test('subs: one a hand, three a match, none after the last card', () => {
  const s = E.startHand(E.newMatch({ seed: 'subs' })), before = s.holes[0].slice();
  E.act(s, 0, { t: 'sub', i: 1 });
  assert.equal(s.holes[0][0], before[0]); assert.notEqual(s.holes[0][1], before[1]); assert.equal(s.subs[0], 2);
  assert.throws(() => E.act(s, 0, { t: 'sub', i: 0 }));
  s.subbed = [false, false]; s.street = 3; assert.equal(E.options(s, 0).sub, false);
});

test('the same seed deals the same cards whatever the players do', () => {
  const a = E.startHand(E.newMatch({ seed: 'daily-1' })), b = E.startHand(E.newMatch({ seed: 'daily-1' }));
  E.act(a, 0, { t: 'sub', i: 0 }); E.act(a, 0, { t: 'push', by: 20 }); E.act(a, 1, { t: 'fold' });
  E.act(b, 0, { t: 'match' }); E.act(b, 1, { t: 'match' }); while (b.phase === 'act') E.act(b, b.turn, { t: 'match' });
  while (b.phase === 'runout') E.runout(b);
  E.startHand(a); E.startHand(b);
  assert.deepEqual(a.holes, b.holes); assert.deepEqual(a.next, b.next);
});

test('the AI cannot see the other side\'s cards', () => {
  for (let i = 0; i < 25; i++) {
    const s = E.startHand(E.newMatch({ seed: 'peek' + i })); E.act(s, 0, { t: 'push', by: 10 });
    const move = E.think(s, 1), hidden = JSON.parse(JSON.stringify(s));
    hidden.holes[0] = [null, null]; hidden.next = null; hidden.bench = null;
    assert.deepEqual(E.think(hidden, 1), move);
  }
});

test('a saved match carries on the same after a reload', () => {
  const s = E.startHand(E.newMatch({ seed: 'save' })); E.act(s, 0, { t: 'match' });
  assert.deepEqual(E.think(JSON.parse(JSON.stringify(s)), 1), E.think(s, 1));
});

test('random play always ends with a winner', () => {
  const rand = E.rng('wild');
  for (let i = 0; i < 1500; i++) { const s = play('w' + i, wild(rand), wild(rand)); assert.notEqual(s.score[0], s.score[1]); }
});

test('the levels are in order, and shooting every hand does not pay', () => {
  const N = 300, rate = (a, b) => { let w = 0; for (let i = 0; i < N; i++) { const s = play('x' + i, a, b); w += s.score[0] > s.score[1]; } return w / N; };
  assert.ok(rate('legend', 'rookie') > 0.57);
  const shove = (s, who) => E.options(s, who).shoot ? { t: 'shoot' } : { t: 'match' };
  assert.ok(rate(shove, 'legend') < 0.55);
});
