// Football Battleships: line-ups, searching and the AI. No page code in here, so Node can test it.
//
// Each side hides eleven players in lines on a 7 by 7 half. Square = row * 7 + column.
// A team is {form, lines:[{n, cells}], hits:[cells], through, reshape}. A view is what the other side knows about it.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const W = 7, N = W * W;
  const FORMS = { '4-4-2': [1, 4, 4, 2], '4-3-3': [1, 4, 3, 3], '3-5-2': [1, 3, 5, 2] };
  const NAMES = ['Keeper', 'Defence', 'Midfield', 'Attack'];
  const RULES = { through: 2, reshape: 1 };
  const LEVELS = { rookie: { blind: 0.55, through: 0, reshape: 0 }, pro: { blind: 0.42, through: 0.5, reshape: 0.5 }, legend: { blind: 0, through: 1, reshape: 1 } };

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
  // The squares of a line of n from a top-left square, or null if it runs off the pitch.
  function span(at, n, down) {
    const r = Math.floor(at / W), c = at % W; if ((down ? r : c) + n > W) return null;
    return Array.from({ length: n }, (_, i) => at + i * (down ? W : 1));
  }
  const SPOTS = {}; for (const n of [1, 2, 3, 4, 5]) { SPOTS[n] = []; for (let q = 0; q < N; q++) for (const d of n > 1 ? [false, true] : [false]) { const s = span(q, n, d); if (s) SPOTS[n].push(s); } }
  function randomTeam(form, rand) {
    for (;;) {
      const used = new Set(), lines = [];
      for (const n of FORMS[form].slice().sort((a, b) => b - a)) {
        const free = SPOTS[n].filter((s) => s.every((q) => !used.has(q))), s = free[Math.floor(rand() * free.length)];
        if (!s) break; s.forEach((q) => used.add(q)); lines.push({ n, cells: s.slice() });
      }
      if (lines.length !== 4) continue;
      // back into keeper, defence, midfield, attack order
      const pool = lines.slice(), ordered = FORMS[form].map((n) => pool.splice(pool.findIndex((l) => l.n === n), 1)[0]);
      return { form, lines: ordered, hits: [], through: RULES.through, reshape: RULES.reshape };
    }
  }
  const fits = (team, i, cells) => !!cells && cells.every((q) => !team.hits.includes(q) && !team.lines.some((l, j) => j !== i && l.cells.includes(q)));
  const whole = (team, i) => !team.lines[i].cells.some((q) => team.hits.includes(q));
  const newView = (form) => ({ form, marks: {}, old: {}, left: FORMS[form].slice(), found: [] });

  /* ---------- Passing. A through ball runs three squares up the pitch and stops at the first player. ---------- */
  function throughCells(q) { const r = Math.min(W - 1, Math.max(2, Math.floor(q / W) + 1)), c = q % W; return [r, r - 1, r - 2].map((x) => x * W + c); }
  function receive(team, cells) { // the hiding side works out what happened
    const out = [];
    for (const q of cells) {
      const i = team.lines.findIndex((l) => l.cells.includes(q)), hit = i >= 0 && !team.hits.includes(q);
      if (hit) team.hits.push(q);
      const beaten = hit && team.lines[i].cells.every((x) => team.hits.includes(x));
      out.push({ q, hit, line: beaten ? team.lines[i].cells.slice() : null });
      if (hit) break;
    }
    return out;
  }
  function note(view, results) { // the searching side writes it down
    let hit = false, goal = false;
    for (const r of results) {
      if (view.marks[r.q] !== 'h' && view.marks[r.q] !== 's') view.marks[r.q] = r.hit ? 'h' : 'm';
      delete view.old[r.q]; hit = hit || r.hit;
      if (r.line) { goal = true; r.line.forEach((q) => { view.marks[q] = 's'; }); view.left.splice(view.left.indexOf(r.line.length), 1); view.found.push(r.line); }
    }
    return { hit, goal };
  }
  const reshaped = (view) => { for (const q in view.marks) if (view.marks[q] === 'm') view.old[q] = 1; };
  const goals = (view) => view.found.length;
  const canPass = (view, q) => !view.marks[q] || (view.marks[q] === 'm' && !!view.old[q]);

  /* ---------- The AI. It works only from its view, never the real team. ---------- */
  function heat(view) {
    const h = new Float64Array(N), open = Object.keys(view.marks).filter((q) => view.marks[q] === 'h').map(Number);
    for (const n of view.left) for (const s of SPOTS[n]) {
      let w = 1, on = 0, was = false;
      for (const q of s) { const m = view.marks[q]; if (m === 's' || (m === 'm' && !view.old[q])) { w = 0; break; } if (m === 'm') was = true; if (m === 'h') on++; }
      if (!w) continue;
      if (was) w = 1; // a moved line is as likely to be on searched ground as anywhere
      if (open.length) { if (!on) continue; w *= Math.pow(12, on); }
      for (const q of s) if (view.marks[q] !== 'h') h[q] += w;
    }
    return h;
  }
  function think(view, me, level, rand) { // me: {through} left to use
    const L = LEVELS[level], h = heat(view), can = []; for (let q = 0; q < N; q++) if (canPass(view, q)) can.push(q);
    const open = Object.values(view.marks).includes('h');
    if (rand() < L.blind) {
      const near = can.filter((q) => [q - W, q + W, q % W ? q - 1 : -1, q % W < W - 1 ? q + 1 : -1].some((x) => view.marks[x] === 'h'));
      const list = near.length && rand() < 0.75 ? near : can; return { t: 'pass', q: list[Math.floor(rand() * list.length)] };
    }
    let best = can[0]; for (const q of can) if (h[q] + rand() * 1e-6 > h[best]) best = q;
    if (me.through && !open && rand() < L.through) {
      let bt = -1, top = 0; for (let r = 1; r < W - 1; r++) for (let c = 0; c < W; c++) { const cells = throughCells(r * W + c), v = cells.reduce((a, q) => a + h[q], 0); if (cells.every((q) => canPass(view, q)) && v > top) { top = v; bt = r * W + c; } }
      if (bt >= 0) return { t: 'through', q: bt };
    }
    return { t: 'pass', q: best };
  }
  // When to move a line: it is untouched, the ground round it has been searched, and the match is not nearly won.
  function thinkReshape(team, seen, level, rand) {
    if (!team.reshape || rand() > LEVELS[level].reshape * 0.5) return null;
    const missed = Object.keys(seen.marks).filter((q) => seen.marks[q] === 'm').map(Number); if (missed.length < 10 || Object.values(seen.marks).includes('h')) return null;
    const i = team.lines.map((l, j) => j).filter((j) => whole(team, j)).sort((a, b) => team.lines[b].n - team.lines[a].n)[0]; if (i === undefined) return null;
    const spots = SPOTS[team.lines[i].n].filter((s) => fits(team, i, s)).map((s) => ({ s, v: s.filter((q) => missed.includes(q)).length + rand() })).sort((a, b) => b.v - a.v);
    return spots.length ? { i, cells: spots[Math.floor(rand() * Math.min(5, spots.length))].s } : null;
  }
  function reshape(team, i, cells) {
    if (!team.reshape || !whole(team, i) || !fits(team, i, cells)) throw new Error('that line cannot go there');
    team.lines[i].cells = cells.slice(); team.reshape--;
  }
  return { W, N, FORMS, NAMES, RULES, LEVELS, rng, span, SPOTS, randomTeam, fits, whole, newView, throughCells, receive, note, reshaped, goals, canPass, heat, think, thinkReshape, reshape };
});
