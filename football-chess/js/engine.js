// Football Chess: rules, AI and puzzle solver. No page code in here, so Node can test it.
//
// The board is 7 by 7. Square = row * 7 + column, row 0 is the rival's goal line.
// Players 0-4 are yours and 5-9 the rival's, each in the order king, rook, bishop, knight, queen.
// Your goal target squares are 63 + column (above row 0); the rival's are 70 + column (below row 6).
// A move is a number: player * 100 + square to move, or 1000 + square to kick the ball.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const W = 7, H = 7, GL = 2, GR = 4, // the goal is the three middle columns
    N = W * H, KINDS = ['king', 'rook', 'bishop', 'knight', 'queen'];
  const HOME = [[1, 3], [2, 0], [2, 2], [3, 5], [3, 3]].map(([r, c]) => (H - r) * W + c);
  const START = HOME.concat(HOME.map((q) => N - 1 - q)); // the rival's side is yours turned half round
  const RULES = { goals: 2, turns: 60 };
  const LEVELS = { rookie: { depth: 1, nodes: 4000, noise: 90 }, pro: { depth: 2, nodes: 20000, noise: 14 }, legend: { depth: 5, nodes: 30000, noise: 0 } };

  const S = [[-1, 0], [1, 0], [0, -1], [0, 1]], D = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ALL = S.concat(D);
  const L = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const DIRS = [ALL, S, D, L, ALL], FAR = [1, 9, 9, 1, 9];
  // RAYS[kind][square] is a list of lines; each line is the squares in order, ending in a goal target if it leaves through one.
  const RAYS = DIRS.map((dirs, k) => Array.from({ length: N }, (_, q) => dirs.map(([dr, dc]) => {
    const out = []; let r = Math.floor(q / W), c = q % W;
    for (let i = 0; i < FAR[k]; i++) {
      r += dr; c += dc;
      if ((r === -1 || r === H) && c >= GL && c <= GR) { out.push((r < 0 ? 63 : 70) + c); break; }
      if (r < 0 || r >= H || c < 0 || c >= W) break;
      out.push(r * W + c);
    }
    return out;
  }).filter((l) => l.length)));

  /* ---------- A position: where everyone is, the ball, whose turn, and who has just been tackled ---------- */
  function position(turn, pos, ball) {
    const p = { pos: (pos || START).slice(), ball: ball === undefined ? (N - 1) / 2 : ball, turn: turn || 0, down: -1 };
    p.occ = new Int8Array(N).fill(-1); p.pos.forEach((q, i) => { p.occ[q] = i; });
    return p;
  }
  const plain = (p) => ({ pos: p.pos.slice(), ball: p.ball, turn: p.turn, down: p.down });
  function revive(o) { const p = position(o.turn, o.pos, o.ball); p.down = o.down; return p; }
  const side = (i) => (i < 5 ? 0 : 1), kind = (i) => i % 5;
  const holder = (p) => p.occ[p.ball];
  const isGoal = (m) => m % 10000 >= 1063;

  // One free pass to a team-mate may come before the move or kick: add (square + 1) * 10000 to the number.
  const pre = (m) => Math.floor(m / 10000) - 1, bare = (m) => m % 10000;
  function passes(p) { // squares of the team-mates the player on the ball can reach
    const h = holder(p), out = []; if (h < 0) return out;
    for (const line of RAYS[kind(h)][p.ball]) for (const q of line) {
      if (q >= N) break;
      const o = p.occ[q]; if (o >= 0) { if (side(o) === side(h)) out.push(q); break; }
    }
    return out;
  }
  function open(p, q, who, add, out) { // clear lines from square q into the goal `who` attacks
    for (const line of RAYS[kind(p.occ[q])][q]) for (const t of line) {
      if (t >= N) { if ((t < 70) === (who === 0)) out.push(add + 1000 + t); break; }
      if (p.occ[t] >= 0) break;
    }
  }
  function shots(p, who) { // ways `who` could score with one turn, whoever's turn it is
    const h = holder(p), out = []; if (h < 0 || side(h) !== who) return out;
    open(p, p.ball, who, 0, out); for (const q of passes(p)) open(p, q, who, (q + 1) * 10000, out);
    return out;
  }
  function moves(p) {
    const out = [], h = holder(p); after(p, 0, out);
    if (h >= 0 && side(h) === p.turn) { const b = p.ball; for (const q of passes(p)) { out.push(1000 + q); p.ball = q; after(p, (q + 1) * 10000, out); p.ball = b; } }
    return out;
  }
  function after(p, add, out) { // every move or kick from here, leaving out passes to a team-mate
    const me = p.turn, h = holder(p);
    if (h >= 0 && side(h) === me) {
      open(p, p.ball, me, add, out);
      for (const line of RAYS[kind(h)][p.ball]) for (const q of line) { if (q >= N || p.occ[q] >= 0) break; out.push(add + 1000 + q); }
    }
    for (let i = me * 5; i < me * 5 + 5; i++) {
      if (i === h) { for (const line of RAYS[0][p.pos[i]]) if (line[0] < N && p.occ[line[0]] < 0) out.push(add + i * 100 + line[0]); continue; }
      for (const line of RAYS[kind(i)][p.pos[i]]) for (const q of line) {
        if (q >= N) break;
        const o = p.occ[q];
        if (o < 0) out.push(add + i * 100 + q);
        else { if (o === h && side(o) !== me && i !== p.down) out.push(add + i * 100 + q); break; }
      }
    }
  }
  // Plays a move and returns what is needed to take it back.
  function make(p, m) {
    const undo = { m, ball: p.ball, down: p.down, from: -1, hit: -1 };
    p.down = -1; if (m >= 10000) { p.ball = pre(m); m = bare(m); }
    if (m >= 1000) { p.ball = m - 1000; p.turn = 1 - p.turn; return undo; }
    const i = Math.floor(m / 100), to = m % 100, from = p.pos[i], o = p.occ[to];
    undo.from = from; undo.hit = o;
    if (p.ball === from) p.ball = to;
    p.occ[from] = o; p.occ[to] = i; p.pos[i] = to;
    if (o >= 0) { p.pos[o] = from; p.down = o; } // tackled: they swap places and he can't tackle straight back
    p.turn = 1 - p.turn;
    return undo;
  }
  function unmake(p, u) {
    const m = bare(u.m); p.turn = 1 - p.turn; p.ball = u.ball; p.down = u.down;
    if (m >= 1000) return;
    const i = Math.floor(m / 100), to = m % 100;
    p.occ[to] = u.hit; p.occ[u.from] = i; p.pos[i] = u.from; if (u.hit >= 0) p.pos[u.hit] = to;
  }

  /* ---------- The AI: looks ahead, move by move ---------- */
  function judge(p) { // for the side to move
    const h = holder(p), row = Math.floor(p.ball / W), col = Math.abs(p.ball % W - 3); let v = 0;
    v += ((H - 1) / 2 - row) * 6; // for side 0: ball up the pitch
    if (h >= 0) { const s = side(h) ? -1 : 1; v += s * (34 - col * 2 + (kind(h) === 4 ? 6 : 0)); }
    for (let i = 0; i < 10; i++) {
      const q = p.pos[i], r = Math.floor(q / W), c = Math.abs(q % W - 3), k = kind(i), s = i < 5 ? 1 : -1, home = i < 5 ? H - 1 - r : r;
      v += s * (k === 0 ? -(home * 5 + c * 4) : (3 - c) * 2 + Math.min(home, 5));
      if (k && i !== h) { let n = 0; for (const line of RAYS[k][q]) for (const t of line) { if (t >= N) break; n++; if (t === p.ball && h >= 0 && side(h) === side(i)) v += s * 5; if (t === p.ball && (h < 0 || side(h) !== side(i))) v += s * 7; if (p.occ[t] >= 0) break; } v += s * n * 0.7; }
    }
    return p.turn ? -v : v;
  }
  const WIN = 10000;
  function think(p, level, rand) {
    const Lv = LEVELS[level] || LEVELS.pro; let nodes = 0;
    rand = rand || Math.random;
    function search(depth, a, b, ply) {
      if (shots(p, p.turn).length) return WIN - ply;
      if (depth <= 0) return judge(p);
      if (++nodes > Lv.nodes) throw 0;
      const list = moves(p), h = holder(p);
      if (list.length === 0) return 0;
      const danger = h >= 0 && side(h) !== p.turn && shots(p, 1 - p.turn).length;
      let best = -Infinity;
      for (const m of list) {
        const u = make(p, m); let v;
        if (danger && shots(p, p.turn).length) v = -(WIN - ply - 1);
        else { try { v = -search(depth - 1, -b, -a, ply + 1); } catch (e) { unmake(p, u); throw e; } }
        unmake(p, u);
        if (v > best) best = v; if (v > a) a = v; if (a >= b) break;
      }
      return best;
    }
    const now = shots(p, p.turn); if (now.length) return now[Math.floor(rand() * now.length)];
    let order = moves(p).map((m) => ({ m, v: 0, n: (rand() - 0.5) * 2 * Lv.noise + rand() })), pick = order[0].m;
    for (let d = 1; d <= Lv.depth; d++) {
      let a = -Infinity; const done = [];
      try {
        for (const o of order) {
          const u = make(p, o.m); let v;
          try { v = -search(d - 1, -Infinity, a === -Infinity ? Infinity : -(a - 2 * Lv.noise - 2), 1); } finally { unmake(p, u); }
          done.push({ m: o.m, v, n: o.n }); if (v > a) a = v;
        }
      } catch (e) { if (e !== 0) throw e; break; }
      done.sort((x, y) => (y.v + y.n) - (x.v + x.n)); order = done; pick = done[0].m;
      if (Math.abs(a) > WIN - 100) break;
    }
    return pick;
  }

  /* ---------- Puzzles: can the side to move force a goal in n of its own moves? ---------- */
  function forced(p, n) {
    if (shots(p, p.turn).length) return true;
    if (n <= 1) return false;
    return moves(p).some((m) => wins(p, m, n));
  }
  // Does move m force a goal in n moves, counting m? Only moves that threaten a goal are tried.
  function wins(p, m, n) {
    if (isGoal(m)) return true;
    if (n <= 1) return false;
    const me = p.turn, u = make(p, m); let ok = shots(p, me).length > 0 && !shots(p, 1 - me).length;
    if (ok) for (const r of moves(p)) { const w = make(p, r); const f = forced(p, n - 1); unmake(p, w); if (!f) { ok = false; break; } }
    unmake(p, u); return ok;
  }
  function reply(p, left) { // the defence that holds out longest, given the attacker's moves left
    if (shots(p, p.turn).length) return shots(p, p.turn)[0];
    let best = null, top = -1;
    for (const m of moves(p)) {
      const u = make(p, m); let n = 1; while (n <= left && !forced(p, n)) n++; const v = n * 1000 + (holder(p) >= 0 && side(holder(p)) === 1 - p.turn ? 50 : 0) - judge(p) / 100; unmake(p, u);
      if (v > top) { top = v; best = m; }
    }
    return best;
  }

  /* ---------- Whole match: first to two goals, or most after 60 turns ---------- */
  const newMatch = (o) => ({ v: 1, level: o.level, mode: o.mode || 'ai', score: [0, 0], turns: 0, p: plain(position(0)), over: false, last: null });
  function play(s, m) {
    const p = revive(s.p); if (s.over || !moves(p).includes(m)) throw new Error('move not allowed');
    const who = p.turn, via = pre(m), b = bare(m), ball = p.ball, spot = via >= 0 ? via : ball, kick = b >= 1000, to = kick ? b - 1000 : b % 100;
    const by = kick ? p.occ[spot] : Math.floor(b / 100), from = kick ? spot : p.pos[by], tackle = !kick && p.occ[to] >= 0;
    make(p, m); s.turns++;
    s.last = { who, ball, via, by, from, to, kick, tackle, goal: isGoal(m) };
    s.p = plain(p);
    if (isGoal(m)) { s.score[who]++; if (s.score[who] >= RULES.goals) s.over = true; s.p = plain(position(1 - who)); }
    if (s.turns >= RULES.turns) s.over = true;
    return s;
  }
  return { W, H, N, KINDS, START, RULES, LEVELS, position, plain, revive, side, kind, holder, isGoal, shots, moves, passes, pre, bare, make, unmake, think, forced, wins, reply, newMatch, play };
});
