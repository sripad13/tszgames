// Football Blackjack: rules, odds and the AI. No page code in here, so Node can test it.
//
// Each attack is one hand. The attacker draws towards 21, then the keeper answers.
// Side 0 is the player, side 1 the AI. A card is 0-51: rank = card >> 2 (0 is an ace, 12 a king), suit = card & 3.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const RULES = { attacks: 10, five: 5 };
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const LEVELS = { rookie: { slip: 0.85 }, pro: { slip: 0.3 }, legend: { slip: 0 } };

  function rng(seed) {
    let a = 2166136261;
    for (const c of String(seed)) { a ^= c.charCodeAt(0); a = Math.imul(a, 16777619); }
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const value = (c) => Math.min(10, (c >> 2) + 1);
  const best = (hard, ace) => (ace && hard <= 11 ? hard + 10 : hard);
  const sum = (cards) => cards.reduce((n, c) => n + value(c), 0), hasAce = (cards) => cards.some((c) => value(c) === 1);
  const total = (cards) => best(sum(cards), hasAce(cards));

  /* ---------- The match ---------- */
  const newMatch = (o) => ({ v: 1, seed: String(o.seed), level: o.level || 'pro', daily: o.daily ?? null, score: [0, 0], round: 0, extra: false, var: [1, 1], phase: 'ready', trail: [], steps: 0, by: 0 });
  function start(s) {
    if (s.phase !== 'ready') throw new Error('attack already running');
    s.round++; s.by = (s.round + 1) % 2; // the player attacks first, then they take turns
    const r = rng(s.seed + ':' + s.round), d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    s.att = [d[0], d[1]]; s.keep = [d[2], d[3]]; // the first card of each hand is face down
    s.piles = [d.slice(4, 16), d.slice(16, 30)]; s.phase = 'attack'; s.result = null; s.checked = false;
    if (total(s.att) === 21) settle(s, true, 'top');
    return s;
  }
  const actor = (s) => (s.phase === 'attack' ? s.by : s.phase === 'keep' ? 1 - s.by : s.phase === 'over21' ? s.who : -1);
  // 'draw', 'stop' (shoot, or stay put as keeper), and after going over 21: 'var' or 'accept'
  function act(s, a) {
    const attack = s.phase === 'attack', hand = attack || (s.phase === 'over21' && s.who === s.by) ? s.att : s.keep; s.steps++;
    if (s.phase === 'over21') {
      if (a === 'var') { if (!s.var[s.who]) throw new Error('no VAR check left'); s.var[s.who]--; s.checked = true; hand.pop(); s.phase = hand === s.att ? 'attack' : 'keep'; return act(s, 'stop'); }
      if (a !== 'accept') throw new Error('unknown action');
      return settle(s, hand === s.keep, hand === s.att ? 'offside' : 'beaten');
    }
    if (!attack && s.phase !== 'keep') throw new Error('nothing to do');
    if (a === 'draw') {
      hand.push(s.piles[attack ? 0 : 1].shift());
      if (total(hand) > 21) { s.who = attack ? s.by : 1 - s.by; s.phase = 'over21'; if (!s.var[s.who]) act(s, 'accept'); }
      else if (attack && hand.length >= RULES.five) settle(s, true, 'five');
      return s;
    }
    if (a !== 'stop') throw new Error('unknown action');
    if (attack) { s.phase = 'keep'; return s; }
    return settle(s, total(s.att) > total(s.keep), 'shot');
  }
  function settle(s, goal, how) {
    s.result = { goal, how, by: s.by, att: total(s.att), keep: total(s.keep) };
    if (goal) s.score[s.by]++;
    s.trail.push(s.by === 0 ? (goal ? 'G' : 'm') : goal ? 'g' : 's');
    s.phase = 'ready';
    const even = s.round % 2 === 0;
    if (even && s.round >= RULES.attacks) { if (s.score[0] !== s.score[1]) s.phase = 'over'; else s.extra = true; }
    return s;
  }
  const minute = (s) => s.round > RULES.attacks ? Math.min(120, 90 + (s.round - RULES.attacks) * 3) : Math.max(1, s.round * 9 - 4);

  /* ---------- Odds. A fresh card is worth 10 four times in thirteen. ---------- */
  const P = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4].map((n) => n / 13);
  // How often an attacker shoots from each total: this is what a shot tells the keeper.
  const SHOOTS = (t) => t > 21 ? 0 : t >= 18 ? 1 : t === 17 ? 0.85 : t === 16 ? 0.5 : t === 15 ? 0.35 : t >= 12 ? 0.15 : 0.03;
  function believe(shown) { // chance the attacker is on each total, from the cards face up
    const out = new Float64Array(22); let all = 0;
    for (let v = 1; v <= 10; v++) { const t = best(sum(shown) + v, v === 1 || hasAce(shown)), w = P[v] * SHOOTS(t); if (t <= 21) { out[t] += w; all += w; } }
    for (let i = 0; i < 22; i++) out[i] /= all || 1;
    return out;
  }
  function keeperPlan(shown) {
    const b = believe(shown), safe = new Float64Array(22); let n = 0;
    for (let t = 0; t < 22; t++) { n += b[t]; safe[t] = n; }
    const memo = {};
    function go(hard, ace) {
      if (hard > 21) return { save: 0, draw: false };
      const k = hard * 2 + (ace ? 1 : 0); if (memo[k]) return memo[k];
      const stay = safe[best(hard, ace)]; let on = 0;
      for (let v = 1; v <= 10; v++) on += P[v] * go(hard + v, ace || v === 1).save;
      return (memo[k] = { save: Math.max(stay, on), stay, on, draw: on > stay });
    }
    return go;
  }
  // The attacker's chance of scoring if they shoot now, knowing their own total and the keeper's face-up card.
  function shotChance(att, up) {
    const plan = keeperPlan(att.slice(1)), T = total(att), memo = {};
    function lose(hard, ace) {
      if (hard > 21) return 1; const k = hard * 2 + (ace ? 1 : 0); if (memo[k] !== undefined) return memo[k];
      if (!plan(hard, ace).draw) return (memo[k] = best(hard, ace) < T ? 1 : 0);
      let n = 0; for (let v = 1; v <= 10; v++) n += P[v] * lose(hard + v, ace || v === 1); return (memo[k] = n);
    }
    let n = 0; for (let v = 1; v <= 10; v++) n += P[v] * lose(value(up) + v, v === 1 || value(up) === 1);
    return n;
  }
  const over = {};
  function drawChance(att, up) {
    const key = value(att[0]) + ':' + att.slice(1).map(value).sort().join() + ':' + value(up); if (over[key] !== undefined) return over[key];
    let n = 0;
    for (let v = 1; v <= 10; v++) { const h = att.concat((v - 1) * 4); if (total(h) > 21) continue; n += P[v] * (h.length >= RULES.five ? 1 : Math.max(shotChance(h, up), drawChance(h, up))); }
    return (over[key] = n);
  }
  // Win chances for whoever is on the ball or in goal, from what they can fairly see.
  function odds(s) {
    if (s.phase === 'attack') return { stop: shotChance(s.att, s.keep[1]), draw: drawChance(s.att, s.keep[1]) };
    const n = keeperPlan(s.att.slice(1))(sum(s.keep), hasAce(s.keep)); return { stop: n.stay, draw: n.on };
  }
  function think(s) {
    const r = rng(s.seed + ':ai:' + s.round + ':' + s.steps), slip = r() < LEVELS[s.level].slip;
    if (s.phase === 'over21') { const h = (s.who === s.by ? s.att : s.keep).slice(0, -1); return s.var[s.who] && (total(h) >= 15 || s.round >= 9) ? 'var' : 'accept'; }
    if (slip) return total(s.phase === 'attack' ? s.att : s.keep) < 11 + Math.floor(r() * 8) ? 'draw' : 'stop';
    const o = odds(s); return o.draw > o.stop ? 'draw' : 'stop';
  }
  return { RULES, RANKS, LEVELS, rng, value, total, newMatch, start, actor, act, minute, odds, think };
});
