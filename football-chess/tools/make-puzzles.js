// Finds positions where you can force a goal in exactly two or three turns, and writes js/puzzles.js.
//   node football-chess/tools/make-puzzles.js 120
// Every puzzle has one winning first move, and no quicker goal.
const fs = require('fs'), path = require('path'), E = require('../js/engine.js');
const want = +process.argv[2] || 120; let a = 20261224;
const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const out = { 2: [], 3: [] }, need = { 2: Math.round(want * 3 / 7), 3: want - Math.round(want * 3 / 7) }, seen = new Set();
let tried = 0; const began = Date.now();
while (out[2].length < need[2] || out[3].length < need[3]) {
  tried++;
  // Start from the kick-off shape and shuffle players about with random moves, so positions look like real play.
  const p = E.position(0); for (let i = 0, n = 6 + Math.floor(r() * 22); i < n; i++) { const m = E.moves(p).filter((x) => !E.isGoal(x)); E.make(p, m[Math.floor(r() * m.length)]); }
  if (p.turn === 1) { p.turn = 0; } p.down = -1;
  const h = E.holder(p); if (h < 0 || h > 4 || E.shots(p, 0).length) continue;
  const n = [2, 3].find((k) => E.forced(p, k)); if (!n || out[n].length >= need[n]) continue;
  const first = E.moves(p).filter((m) => E.wins(p, m, n)); if (first.length !== 1) continue;
  const key = p.pos.join() + p.ball; if (seen.has(key)) continue; seen.add(key);
  out[n].push([n, ...p.pos, p.ball, first[0]]);
  if (seen.size % 20 === 0) console.log(seen.size, 'found', tried, 'tried', Math.round((Date.now() - began) / 1000) + 's');
}
// Week order from Thursday 24 December 2026: threes on Thursday to Sunday, twos on Monday to Wednesday.
const list = []; for (let i = 0; out[2].length || out[3].length; i++) { const n = i % 7 < 4 ? 3 : 2; list.push((out[n].length ? out[n] : out[5 - n]).shift()); }
fs.writeFileSync(path.join(__dirname, '../js/puzzles.js'), '// Made by tools/make-puzzles.js. Each row: turns, ten player squares, the ball, the winning first move.\n(function (r, f) { if (typeof module === "object" && module.exports) module.exports = f(); else r.PUZZLES = f(); })(this, function () {\n  return [\n' + list.map((x) => '    ' + JSON.stringify(x)).join(',\n') + ',\n  ];\n});\n');
