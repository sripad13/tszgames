// Football Poker: rules, hand ranking and the AI. No page code in here, so Node can test it.
//
// Side 0 is the player and attacks yard 100. Side 1 is the AI and attacks yard 0.
// A card is a number 0-51: rank = card >> 2 (0 is a two, 12 is an ace), suit = card & 3.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const RULES = { hands: 10, ante: 5, extraAnte: 10, pushes: [10, 20], maxRaises: 3, subs: 3 };
  const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const NAMES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
  const LEVELS = {
    rookie: { noise: 0.16, bluff: 0.03, sims: 120, value: 0.62, shoot: 0.90, loose: 0.12, reads: 0, sub: 0.32 },
    pro: { noise: 0.08, bluff: 0.12, sims: 260, value: 0.60, shoot: 0.84, loose: 0.03, reads: 0.5, sub: 0.42 },
    legend: { noise: 0, bluff: 0.10, sims: 420, value: 0.56, shoot: 0.74, loose: 0, reads: 1, sub: 0.47 },
  };

  /* ---------- Seeded random numbers ---------- */
  function hash(s) {
    let h = 2166136261;
    for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    let a = hash(seed);
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(rand) {
    const d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }

  /* ---------- Hand ranking: any 2 to 7 cards to one comparable number ---------- */
  function straightTop(mask) {
    for (let t = 12; t >= 4; t--) if (((mask >> (t - 4)) & 31) === 31) return t;
    return (mask & 0x100F) === 0x100F ? 3 : -1; // A-2-3-4-5
  }
  const counts = new Int8Array(13), suitN = new Int8Array(4), suitMask = new Int32Array(4);
  function rank(cards) {
    counts.fill(0); suitN.fill(0); suitMask.fill(0);
    let mask = 0;
    for (let i = 0; i < cards.length; i++) {
      const r = cards[i] >> 2, s = cards[i] & 3;
      counts[r]++; suitN[s]++; suitMask[s] |= 1 << r; mask |= 1 << r;
    }
    let flush = -1;
    for (let s = 0; s < 4; s++) if (suitN[s] >= 5) flush = s;
    if (flush >= 0) { const t = straightTop(suitMask[flush]); if (t >= 0) return pack(8, [t]); }
    let quad = -1, trip = -1, p1 = -1, p2 = -1;
    for (let r = 12; r >= 0; r--) {
      const n = counts[r];
      if (n === 4 && quad < 0) quad = r;
      else if (n === 3 && trip < 0) trip = r;
      else if (n >= 2) { if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r; }
    }
    if (quad >= 0) return pack(7, [quad, ...tops(mask & ~(1 << quad), 1)]);
    if (trip >= 0 && p1 >= 0) return pack(6, [trip, p1]);
    if (flush >= 0) return pack(5, tops(suitMask[flush], 5));
    const st = straightTop(mask);
    if (st >= 0) return pack(4, [st]);
    if (trip >= 0) return pack(3, [trip, ...tops(mask & ~(1 << trip), 2)]);
    if (p2 >= 0) return pack(2, [p1, p2, ...tops(mask & ~(1 << p1) & ~(1 << p2), 1)]);
    if (p1 >= 0) return pack(1, [p1, ...tops(mask & ~(1 << p1), 3)]);
    return pack(0, tops(mask, 5));
  }
  function tops(mask, n) {
    const out = [];
    for (let r = 12; r >= 0 && out.length < n; r--) if (mask & (1 << r)) out.push(r);
    return out;
  }
  function pack(kind, ks) {
    let v = kind;
    for (let i = 0; i < 5; i++) v = v * 16 + (ks[i] === undefined ? 0 : ks[i] + 1);
    return v;
  }
  const kindOf = (v) => Math.floor(v / 1048576);
  const word = (r) => ({ 9: 'jack', 10: 'queen', 11: 'king', 12: 'ace' }[r] || RANKS[r]);
  function describe(cards) {
    const v = rank(cards), k = kindOf(v), a = (Math.floor(v / 65536) % 16) - 1, b = (Math.floor(v / 4096) % 16) - 1;
    const many = (r) => word(r) + 's';
    if (k === 0) return word(a) + ' high';
    if (k === 1) return 'a pair of ' + many(a);
    if (k === 2) return many(a) + ' and ' + many(b);
    if (k === 3) return 'three ' + many(a);
    if (k === 6) return 'a full house';
    if (k === 7) return 'four ' + many(a);
    if (k === 8 && a === 12) return 'a royal flush';
    return 'a ' + NAMES[k].toLowerCase();
  }
  // The five cards that make the hand, so the page can light them up.
  function best5(cards) {
    if (cards.length <= 5) return cards.slice();
    let best = null, top = -1;
    for (let i = 0; i < cards.length; i++) {
      const rest = cards.filter((_, j) => j !== i);
      const five = rest.length > 5 ? best5(rest) : rest, v = rank(five);
      if (v > top) { top = v; best = five; }
    }
    return best;
  }

  /* ---------- Win chance by dealing the rest of the hand many times ---------- */
  function preflop(h) { // rough strength of two cards
    const a = Math.max(h[0] >> 2, h[1] >> 2), b = Math.min(h[0] >> 2, h[1] >> 2);
    return a === b ? 26 + a * 2 : a * 1.6 + b * 0.8 + ((h[0] & 3) === (h[1] & 3) ? 3 : 0) + (a - b < 3 ? 2 : 0);
  }
  // `reads` is how many hands the other side picks its best from: 1 is any two cards.
  function chance(hole, board, sims, rand, reads) {
    const used = new Set([...hole, ...board]);
    const deck = []; for (let c = 0; c < 52; c++) if (!used.has(c)) deck.push(c);
    let won = 0;
    const need = 5 - board.length, k = Math.max(1, Math.round(reads || 1));
    for (let s = 0; s < sims; s++) {
      const n = 2 * k + need;
      for (let i = 0; i < n; i++) { const j = i + Math.floor(rand() * (deck.length - i)); const t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
      let opp = [deck[0], deck[1]];
      if (k > 1) {
        let top = -1;
        for (let q = 0; q < k; q++) {
          const h = [deck[2 * q], deck[2 * q + 1]], v = board.length ? rank([...h, ...board]) : preflop(h);
          if (v > top) { top = v; opp = h; }
        }
      }
      const full = board.concat(deck.slice(2 * k, 2 * k + need));
      const a = rank([...hole, ...full]), b = rank([...opp, ...full]);
      won += a > b ? 1 : a === b ? 0.5 : 0;
    }
    return won / sims;
  }

  /* ---------- The match ---------- */
  function newMatch(opts) {
    const s = {
      v: 1, seed: String(opts.seed), level: opts.level || 'pro', daily: opts.daily ?? null,
      ball: 50, score: [0, 0], hand: 0, extra: false, subs: [RULES.subs, RULES.subs],
      phase: 'ready', trail: [], steps: 0,
      bold: [0, 0], // hands in which each side pushed or shot; the AI learns from this
    };
    return s;
  }
  const cap = (s) => Math.min(s.ball, 100 - s.ball);
  function startHand(s) {
    if (s.phase !== 'ready') throw new Error('hand already running');
    s.hand++;
    const d = shuffled(rng(s.seed + ':deck:' + s.hand));
    s.holes = [[d[0], d[2]], [d[1], d[3]]];
    s.next = d.slice(4, 9); s.bench = [d[9], d[10]];
    s.board = []; s.street = 0; s.first = (s.hand + 1) % 2; s.turn = s.first;
    const a = Math.min(s.extra ? RULES.extraAnte : RULES.ante, cap(s));
    s.stake = [a, a]; s.raises = 0; s.heat = [0, 0]; s.acted = [false, false]; s.subbed = [false, false];
    s.phase = 'act'; s.result = null;
    if (a >= cap(s)) s.phase = 'runout'; // right on the goal line: no room left to push
    return s;
  }
  function options(s, who) {
    const me = s.stake[who], them = s.stake[1 - who], c = cap(s), out = { toMatch: them - me };
    out.fold = them > me;
    out.pushes = s.raises >= RULES.maxRaises ? [] : RULES.pushes.filter((p) => them + p < c);
    out.shoot = s.raises < RULES.maxRaises && them < c;
    out.sub = s.subs[who] > 0 && !s.subbed[who] && s.street < 3;
    return out;
  }
  // action: {t:'match'} (hold or match), {t:'push', by}, {t:'shoot'}, {t:'fold'}, {t:'sub', i}
  function act(s, who, a) {
    if (s.phase !== 'act' || s.turn !== who) throw new Error('not your turn');
    const o = options(s, who); s.steps++;
    if (a.t === 'sub') {
      if (!o.sub || !(a.i === 0 || a.i === 1)) throw new Error('no substitution now');
      s.holes[who][a.i] = s.bench[who]; s.subs[who]--; s.subbed[who] = true;
      return s;
    }
    if (a.t === 'fold') {
      if (!o.fold) throw new Error('nothing to drop back from');
      settle(s, 1 - who, s.stake[who], 'fold'); return s;
    }
    if (a.t === 'push' || a.t === 'shoot') {
      if (a.t === 'push' ? !o.pushes.includes(a.by) : !o.shoot) throw new Error('that push is not allowed');
      s.stake[who] = a.t === 'shoot' ? cap(s) : s.stake[1 - who] + a.by;
      if (!s.heat[who]) s.bold[who]++;
      s.raises++; s.heat[who] += a.t === 'shoot' ? 2 : a.by / 10;
      s.acted = [false, false]; s.acted[who] = true; s.turn = 1 - who;
      return s;
    }
    if (a.t !== 'match') throw new Error('unknown action');
    s.stake[who] = s.stake[1 - who]; s.acted[who] = true;
    if (!s.acted[1 - who]) { s.turn = 1 - who; return s; }
    if (s.stake[0] >= cap(s) || s.street === 3) { s.phase = 'runout'; return s; }
    nextStreet(s);
    return s;
  }
  function deal(s) { s.board.push(...(s.street === 0 ? s.next.slice(0, 3) : [s.next[s.street + 2]])); s.street++; }
  function nextStreet(s) { deal(s); s.raises = 0; s.acted = [false, false]; s.turn = s.first; }
  // One step of the run-out: deals the next shared card(s), then the showdown.
  function runout(s) {
    if (s.phase !== 'runout') throw new Error('not a run-out');
    if (s.street < 3) { deal(s); return s; }
    const a = rank([...s.holes[0], ...s.board]), b = rank([...s.holes[1], ...s.board]);
    settle(s, a > b ? 0 : b > a ? 1 : -1, s.stake[0], 'show');
    return s;
  }
  function settle(s, winner, yards, how) {
    const from = s.ball, dir = winner === 0 ? 1 : winner === 1 ? -1 : 0;
    let to = Math.max(0, Math.min(100, from + dir * yards));
    const goal = to >= 100 ? 0 : to <= 0 ? 1 : -1;
    s.result = { winner, yards: Math.abs(to - from), from, to, goal, how, shot: yards >= cap(s) };
    s.trail.push(goal >= 0 ? (goal === 0 ? 'G' : 'g') : winner === 0 ? 'w' : winner === 1 ? 'l' : 'd');
    if (goal >= 0) { s.score[goal]++; to = 50; }
    s.ball = to; s.phase = 'ready';
    const level = s.score[0] === s.score[1];
    if (s.extra ? goal >= 0 : s.hand >= RULES.hands && !level) s.phase = 'over';
    else if (s.hand >= RULES.hands && !s.extra) { s.extra = true; s.ball = 50; s.result.toExtra = true; }
  }
  const minute = (s) => s.extra ? Math.min(120, 90 + (s.hand - RULES.hands) * 3) : Math.min(90, (s.hand - 1) * 9 + (s.street || 0) * 2 + 1);

  /* ---------- The AI. It reads its own cards, the board and the stakes, never the player's cards. ---------- */
  function think(s, who) {
    who = who === undefined ? 1 : who;
    const L = LEVELS[s.level], rand = rng(s.seed + ':ai' + who + ':' + s.hand + ':' + s.steps);
    const o = options(s, who), hole = s.holes[who], heat = s.heat[1 - who];
    // A push from someone who pushes every hand says little about their cards.
    const before = s.hand - 1, often = (s.bold[1 - who] - (heat ? 1 : 0) + 1.2) / (before + 3);
    const trust = Math.max(0, Math.min(1, 1.55 - often * 2));
    const reads = 1 + (heat ? L.reads * trust * Math.min(1.6, 0.4 + heat * 0.5) : 0);
    // Between whole numbers, pick one or the other in proportion.
    const k = Math.floor(reads) + (rand() < reads % 1 ? 1 : 0);
    const e = chance(hole, s.board, L.sims, rand, k) + (rand() - 0.5) * 2 * L.noise;
    if (o.sub && e < L.sub && s.street >= 1 && rand() < 0.8) {
      const b = s.board.map((c) => c >> 2), lone = [0, 1].filter((i) => !b.includes(hole[i] >> 2));
      const flushy = [0, 1, 2, 3].some((q) => [...hole, ...s.board].filter((c) => (c & 3) === q).length >= 4);
      if (lone.length && !flushy && hole[0] >> 2 !== hole[1] >> 2) {
        lone.sort((x, y) => hole[x] - hole[y]);
        return { t: 'sub', i: lone[0] };
      }
    }
    const them = s.stake[1 - who], me = s.stake[who], roll = rand();
    const big = o.pushes[o.pushes.length - 1], small = o.pushes[0];
    const push = (n) => n ? { t: 'push', by: n } : o.shoot ? { t: 'shoot' } : { t: 'match' };
    if (them > me) {
      const price = (them - me) / (2 * them);
      if (e > L.shoot && o.shoot && roll < 0.7) return { t: 'shoot' };
      if (e > L.value + 0.13 && roll < 0.55 && (o.pushes.length || o.shoot)) return push(roll < 0.25 ? big : small);
      if (e + L.loose > price + 0.015) return { t: 'match' };
      if (o.pushes.length && roll < L.bluff * 0.4) return push(big);
      return { t: 'fold' };
    }
    if (e > L.shoot) return roll < 0.3 && s.street < 3 ? { t: 'match' } : roll < 0.6 && o.shoot ? { t: 'shoot' } : push(big);
    if (e > L.value) return roll < 0.75 ? push(e > L.value + 0.1 ? big : small) : { t: 'match' };
    if (e < 0.4 && roll < L.bluff && o.pushes.length) return push(roll < L.bluff * 0.5 ? big : small);
    return { t: 'match' };
  }

  return { RULES, RANKS, NAMES, LEVELS, rng, hash, rank, kindOf, describe, best5, chance, cap, newMatch, startHand, options, act, runout, minute, think };
});
