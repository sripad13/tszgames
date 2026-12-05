/* Win the Champions League with Arsenal: match and competition engine.
   No DOM access here, so tests can run it in Node (see tests/game.test.js). */
var ENG = (function () {
'use strict';
let rnd = Math.random;
const pick = a => a[Math.floor(rnd() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cl = v => Math.max(0, Math.min(100, v));
function poi(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; }
const GC = 3, soft = l => GC * Math.tanh(l / GC);
// Games stay close: no side wins by more than three goals.
const MAXM = 3, close = (x, y) => { while (x - y > MAXM) x--; while (y - x > MAXM) y--; return [x, y]; };
const ME = 'Arsenal';

/* ---------- REAL DATA (4 December 2026, after league phase matchday 5) ---------- */
// Team strength on the same scale as player match ratings. Estimates.
const TEAMS = {
  'Real Madrid': 91, 'Paris Saint-Germain': 91, 'Bayern Munich': 90, 'Barcelona': 89, 'Liverpool': 88.5,
  'Manchester City': 88.5, 'Arsenal': 89, 'Inter': 86, 'Atlético Madrid': 85, 'Como': 84.5,
  'Borussia Dortmund': 84, 'Aston Villa': 84, 'Napoli': 83.5, 'Sporting CP': 82.5, 'Real Betis': 82.5,
  'Manchester United': 82, 'Roma': 82, 'RB Leipzig': 81, 'Villarreal': 81, 'Porto': 81,
  'VfB Stuttgart': 80.5, 'Galatasaray': 80, 'PSV Eindhoven': 80, 'Club Brugge': 79.5, 'Fenerbahçe': 79,
  'Lille': 79, 'Feyenoord': 78, 'Lens': 77.5, 'Shakhtar Donetsk': 77, 'Bodø/Glimt': 77,
  'AEK Athens': 74, 'Slavia Prague': 74, 'LASK': 73, 'Viking': 72, 'Slovan Bratislava': 70, 'Sabah': 69
};
// League phase table after matchday 5: W, D, L, goals for, goals against
const TAB0 = {
  'Real Madrid': [5, 0, 0, 18, 8], 'Paris Saint-Germain': [4, 1, 0, 22, 7], 'Como': [4, 0, 1, 20, 6],
  'Barcelona': [4, 0, 1, 18, 7], 'Liverpool': [4, 0, 1, 17, 10], 'Real Betis': [4, 0, 1, 10, 6],
  'Arsenal': [3, 2, 0, 9, 4], 'Manchester City': [3, 1, 1, 14, 9], 'Sporting CP': [3, 1, 1, 10, 6],
  'Borussia Dortmund': [3, 1, 1, 8, 6], 'Aston Villa': [3, 0, 2, 12, 7], 'Inter': [3, 0, 2, 10, 6],
  'Club Brugge': [3, 0, 2, 11, 10], 'Galatasaray': [3, 0, 2, 9, 9], 'Bayern Munich': [2, 2, 1, 13, 7],
  'Fenerbahçe': [2, 2, 1, 7, 11], 'VfB Stuttgart': [2, 1, 2, 7, 6], 'Atlético Madrid': [2, 1, 2, 6, 5],
  'Manchester United': [2, 1, 2, 10, 10], 'Bodø/Glimt': [2, 1, 2, 5, 9], 'LASK': [2, 0, 3, 10, 10],
  'Porto': [2, 0, 3, 7, 7], 'RB Leipzig': [2, 0, 3, 8, 12], 'Villarreal': [2, 0, 3, 9, 14],
  'Roma': [1, 2, 2, 12, 10], 'Shakhtar Donetsk': [1, 1, 3, 4, 5], 'Viking': [1, 1, 3, 9, 12],
  'Napoli': [1, 1, 3, 8, 13], 'Lille': [1, 1, 3, 6, 11], 'PSV Eindhoven': [1, 1, 3, 4, 9],
  'AEK Athens': [1, 0, 4, 5, 12], 'Feyenoord': [1, 0, 4, 4, 12], 'Sabah': [1, 0, 4, 5, 14],
  'Lens': [1, 0, 4, 5, 19], 'Slavia Prague': [0, 1, 4, 5, 10], 'Slovan Bratislava': [0, 0, 5, 1, 19]
};
// Arsenal's five games so far (for the results log)
const PLAYED = [['MD1', 'Napoli', 'A', 1, 0], ['MD2', 'Lille', 'H', 3, 0], ['MD3', 'Bayern Munich', 'A', 2, 2], ['MD4', 'Slavia Prague', 'A', 2, 1], ['MD5', 'Borussia Dortmund', 'H', 1, 1]];
// Remaining league phase fixtures, home team first
const FIX = [
  [['Viking', 'Feyenoord'], ['Villarreal', 'Sabah'], ['AEK Athens', 'Galatasaray'], ['Roma', 'Sporting CP'], ['Aston Villa', 'Paris Saint-Germain'], ['Barcelona', 'Manchester City'], ['Bayern Munich', 'Slavia Prague'], ['Manchester United', 'RB Leipzig'], ['Napoli', 'Club Brugge'],
   ['Real Betis', 'Como'], ['Slovan Bratislava', 'Shakhtar Donetsk'], ['Arsenal', 'Real Madrid'], ['Borussia Dortmund', 'Inter'], ['LASK', 'Fenerbahçe'], ['Liverpool', 'Porto'], ['PSV Eindhoven', 'Atlético Madrid'], ['Lens', 'Bodø/Glimt'], ['VfB Stuttgart', 'Lille']],
  [['Bodø/Glimt', 'Atlético Madrid'], ['Galatasaray', 'Feyenoord'], ['AEK Athens', 'Roma'], ['Aston Villa', 'Borussia Dortmund'], ['Inter', 'Liverpool'], ['Porto', 'Slavia Prague'], ['Lille', 'Slovan Bratislava'], ['Real Madrid', 'LASK'], ['VfB Stuttgart', 'Club Brugge'],
   ['Fenerbahçe', 'Villarreal'], ['Sabah', 'Napoli'], ['Como', 'Paris Saint-Germain'], ['Manchester United', 'Bayern Munich'], ['RB Leipzig', 'Shakhtar Donetsk'], ['Lens', 'Manchester City'], ['Real Betis', 'Arsenal'], ['Sporting CP', 'Barcelona'], ['Viking', 'PSV Eindhoven']],
  [['Arsenal', 'Sabah'], ['Roma', 'Lille'], ['Atlético Madrid', 'Fenerbahçe'], ['Borussia Dortmund', 'AEK Athens'], ['Club Brugge', 'Bodø/Glimt'], ['Bayern Munich', 'Real Betis'], ['Barcelona', 'Como'], ['Shakhtar Donetsk', 'Real Madrid'], ['Feyenoord', 'RB Leipzig'],
   ['LASK', 'Porto'], ['Liverpool', 'Lens'], ['Manchester City', 'Sporting CP'], ['Paris Saint-Germain', 'Galatasaray'], ['PSV Eindhoven', 'VfB Stuttgart'], ['Slavia Prague', 'Aston Villa'], ['Napoli', 'Viking'], ['Villarreal', 'Manchester United'], ['Slovan Bratislava', 'Inter']]
];
const LEAGUE_DATES = ['2026-12-09', '2027-01-20', '2027-01-27'];
// Knockout dates (UEFA 2026/27 calendar). Arsenal's exact day within each week is a guess.
const KO_DATES = { po: ['2027-02-16', '2027-02-24'], r16: ['2027-03-09', '2027-03-17'], qf: ['2027-04-06', '2027-04-14'], sf: ['2027-04-27', '2027-05-05'], f: ['2027-06-05'] };
const ROUNDS = ['po', 'r16', 'qf', 'sf', 'f'];
const RNAME = { po: 'Knockout play-offs', r16: 'Round of 16', qf: 'Quarter-finals', sf: 'Semi-finals', f: 'Final' };
const RNEXT = { po: 'the round of 16', r16: 'the quarter-finals', qf: 'the semi-finals', sf: 'the final in Madrid' };
const STAGE = { league: 0, po: 1, r16: 2, qf: 3, sf: 4, final: 5, champions: 6 };

// Squad: name, position group, rating (estimates). Senior List A plus List B youngsters.
const SQUAD = [['David Raya', 'GK', 88], ['Kepa Arrizabalaga', 'GK', 80], ['Illan Meslier', 'GK', 77], ['Jack Porter', 'GK', 64],
  ['William Saliba', 'DF', 89], ['Gabriel Magalhães', 'DF', 88], ['Jurriën Timber', 'DF', 86], ['Piero Hincapié', 'DF', 84], ['Ezri Konsa', 'DF', 83], ['Riccardo Calafiori', 'DF', 83], ['Ben White', 'DF', 82], ['Cristhian Mosquera', 'DF', 81], ['Myles Lewis-Skelly', 'DF', 80], ['Marli Salmon', 'DF', 66],
  ['Declan Rice', 'MF', 90], ['Martín Zubimendi', 'MF', 87], ['Martin Ødegaard', 'MF', 87], ['Bruno Guimarães', 'MF', 86], ['Eberechi Eze', 'MF', 86], ['Mikel Merino', 'MF', 83], ['Max Dowman', 'MF', 78],
  ['Bukayo Saka', 'FW', 90], ['Viktor Gyökeres', 'FW', 86], ['Kai Havertz', 'FW', 84], ['Noni Madueke', 'FW', 83], ['Christos Tzolis', 'FW', 81]];
const ROLES = { 'David Raya': ['GK'], 'Kepa Arrizabalaga': ['GK'], 'Illan Meslier': ['GK'], 'Jack Porter': ['GK'],
  'William Saliba': ['CB'], 'Gabriel Magalhães': ['CB'], 'Jurriën Timber': ['RB', 'CB'], 'Piero Hincapié': ['LB', 'CB'], 'Ezri Konsa': ['CB', 'RB'], 'Riccardo Calafiori': ['LB', 'CB'], 'Ben White': ['RB', 'CB'], 'Cristhian Mosquera': ['CB', 'RB'], 'Myles Lewis-Skelly': ['LB', 'CM'], 'Marli Salmon': ['CB'],
  'Declan Rice': ['CM'], 'Martín Zubimendi': ['CM'], 'Martin Ødegaard': ['AM', 'CM'], 'Bruno Guimarães': ['CM'], 'Eberechi Eze': ['AM', 'LW', 'CM'], 'Mikel Merino': ['CM', 'ST'], 'Max Dowman': ['RW', 'AM'],
  'Bukayo Saka': ['RW'], 'Viktor Gyökeres': ['ST'], 'Kai Havertz': ['ST', 'AM'], 'Noni Madueke': ['RW', 'LW'], 'Christos Tzolis': ['LW'] };
const SHORT = { 'Gabriel Magalhães': 'Gabriel', 'Kepa Arrizabalaga': 'Kepa', 'Bruno Guimarães': 'Bruno G.' };
const short = n => SHORT[n] || (p => p.length > 1 ? p.slice(1).join(' ') : n)(n.split(' '));
// On 4 Dec 2026: Saka (quad) and Zubimendi (hamstring) target 20 Dec; Rice is carrying a dead leg; Saliba has just returned from a back injury.
const START = { 'Bukayo Saka': { back: '2026-12-20', fit: 80 }, 'Martín Zubimendi': { back: '2026-12-20', fit: 80 }, 'Declan Rice': { fit: 78 }, 'William Saliba': { fit: 76 } };

const FORM = {
  '4-3-3': [['GK', 50, 90], ['LB', 14, 70], ['CB', 37, 74], ['CB', 63, 74], ['RB', 86, 70], ['CM', 26, 50], ['CM', 50, 54], ['AM', 74, 46], ['LW', 16, 24], ['ST', 50, 17], ['RW', 84, 24]],
  '4-2-3-1': [['GK', 50, 90], ['LB', 14, 70], ['CB', 37, 74], ['CB', 63, 74], ['RB', 86, 70], ['CM', 34, 56], ['CM', 66, 56], ['LW', 16, 35], ['AM', 50, 38], ['RW', 84, 35], ['ST', 50, 15]],
  '4-4-2': [['GK', 50, 90], ['LB', 14, 70], ['CB', 37, 74], ['CB', 63, 74], ['RB', 86, 70], ['LW', 13, 46], ['CM', 37, 50], ['CM', 63, 50], ['RW', 87, 46], ['ST', 37, 20], ['ST', 63, 20]],
  '3-4-3': [['GK', 50, 90], ['CB', 26, 73], ['CB', 50, 76], ['CB', 74, 73], ['LWB', 9, 50], ['CM', 37, 54], ['CM', 63, 54], ['RWB', 91, 50], ['LW', 22, 24], ['ST', 50, 17], ['RW', 78, 24]],
  '5-3-2': [['GK', 50, 90], ['LWB', 9, 62], ['CB', 29, 73], ['CB', 50, 76], ['CB', 71, 73], ['RWB', 91, 62], ['CM', 27, 48], ['CM', 50, 51], ['CM', 73, 48], ['ST', 37, 20], ['ST', 63, 20]]
};
const RG = { GK: 'GK', CB: 'DF', LB: 'DF', RB: 'DF', LWB: 'DF', RWB: 'DF', CM: 'MF', AM: 'MF', LW: 'FW', RW: 'FW', ST: 'FW' };
const FAM = { GK: 'G', CB: 'D', LB: 'D', RB: 'D', LWB: 'D', RWB: 'D', CM: 'M', AM: 'M', LW: 'A', RW: 'A', ST: 'A' };
const MENT = { def: ['Defensive', .68, .66], bal: ['Balanced', 1, 1], att: ['Attacking', 1.35, 1.33] };
const PRESS = { low: ['Low block', .94, .9, 6], mid: ['Mid press', 1, 1, 9], high: ['High press', 1.12, .94, 14] };
// Tuning. FATIGUE scales the fitness a match costs; EASE is taken off the opponent's rating in Arsenal's games.
// Autopilot (auto-pick, default tactics) wins the trophy about 2% of the time. A manager who follows
// each scouting report wins about 6.5%. Every opponent plays 5.8 points above its rating; BASE sets the scoring rate.
const TUNE = { FATIGUE: .5, EASE: -5.8, BASE: 1.0 };

const EVENTS = [
  ['Ghosts of Budapest', 'The papers keep replaying May\'s final and the two skewed penalties against PSG.', ['Practise penalties every day', { pens: 1, fit: -4 }], ['Ban the subject at London Colney', { mo: 5 }]],
  ['The title race', 'Arsenal are top of the Premier League. Some pundits say Europe should come second.', ['Rotate in the league for a month', { fit: 10, fb: -5 }], ['Europe is the dream', { fb: 6, fit: -5 }]],
  ['Warm-weather camp', 'A free week opens up. The sports science team want five days in Dubai.', ['Go', { fit: 12, fb: -3 }], ['Stay at London Colney', { mo: 3 }]],
  ['The 16-year-old', 'Max Dowman is tearing up training and the Emirates wants to see him on a European night.', ['Promise him minutes', { mo: 4, boost: ['Max Dowman', 3] }], ['Protect him', { fb: -3, mo: 1 }]],
  ['Touchline ban talk', 'Another booking for waving an imaginary card has the media asking if you have lost your cool.', ['Apologise publicly', { fb: -2, mo: 3 }], ['Say you would do it again', { fb: 6, mo: -3 }]],
  ['Set-piece season', 'Nicolas Jover has a new batch of corner routines saved for Europe.', ['Unveil them now', { mo: 4, sp: 1 }], ['Save them for later rounds', { fb: 2 }]],
  ['Dressing room leaders', 'Ødegaard wants a players-only meeting after a flat week in the league.', ['Let them talk', { mo: 7, fb: -2 }], ['Run the meeting yourself', { mo: -2, fb: 4 }]]
];
const JANUARY = ['January window', 'The board will fund one more forward. Under UEFA rules a new player can be added to the squad list for the knockout phase from February.', ['Sign a proven striker', { sign: 1, fb: 5, mo: -2 }], ['Trust the squad', { mo: 6 }]];

/* ---------- DATES ---------- */
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtDate = iso => { const d = new Date(iso + 'T12:00:00Z'); return DOW[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };
const shortDate = iso => { const d = new Date(iso + 'T12:00:00Z'); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; };

/* ---------- PLAYERS ---------- */
const avail = (p, date) => !p.back || p.back <= date;
function posPen(p, r) {
  const R = p.roles; if (R.includes(r)) return 0;
  if (r === 'LWB' && R.includes('LB') || r === 'RWB' && R.includes('RB')) return 0;
  if (r === 'LWB' && R.includes('LW') || r === 'RWB' && R.includes('RW')) return 3;
  if (r === 'GK' || R.includes('GK')) return 30;
  const f = FAM[r], pf = new Set(R.map(x => FAM[x]));
  if (r === 'AM' && R.some(x => x === 'LW' || x === 'RW' || x === 'ST')) return 5;
  if ((r === 'LW' || r === 'RW' || r === 'ST') && R.includes('AM')) return 6;
  if (pf.has(f)) return 5;
  if (f === 'D' && pf.has('M') || f === 'M' && (pf.has('D') || pf.has('A')) || f === 'A' && pf.has('M')) return 10;
  return 18;
}
const effR = (U, p, slot) => p.r - posPen(p, slot) + (p.fit - 90) * .22 + (U.mo - 50) / 9;

function newState() {
  const U = {
    pl: SQUAD.map(([n, pos, r], i) => ({ id: i, n, pos, r, roles: ROLES[n], fit: 86 + Math.floor(rnd() * 10), back: null, g: 0, app: 0 })),
    form: '4-3-3', ment: 'bal', press: 'mid', xi: [], mo: 55, fb: 60, pens: 0, sp: 0,
    tab: JSON.parse(JSON.stringify(TAB0)), md: 0, phase: 'league', ko: null, lpos: null,
    date: '2026-12-04', gp: 0, gd: 5, rec: [3, 2, 0], best: null, last: null, sent: false, rank: null,
    ev: shuffle(EVENTS), pend: null, over: null, view: 'match', started: false,
    log: PLAYED.slice().reverse().map(([m, o, v, a, b]) => `${m} ${a > b ? 'W' : a === b ? 'D' : 'L'} ${v === 'H' ? 'Arsenal ' + a + '–' + b + ' ' + o : o + ' ' + b + '–' + a + ' Arsenal'}`)
  };
  U.pl.forEach(p => { const s = START[p.n]; if (s) { if (s.back) p.back = s.back; p.fit = s.fit; } });
  autoPick(U);
  return U;
}

function autoPick(U) {
  const g = nextGame(U), date = g ? g.date : U.date;
  const slots = FORM[U.form], av = U.pl.filter(p => avail(p, date));
  const val = (p, r) => effR(U, p, r) - (posPen(p, r) > 0 ? 8 + posPen(p, r) : 0);
  const nat = r => av.filter(p => posPen(p, r) === 0).length;
  const xi = slots.map(() => null), used = new Set();
  const order = slots.map((x, i) => i).sort((a, b) => (slots[a][0] === 'GK' ? -1 : 0) - (slots[b][0] === 'GK' ? -1 : 0) || nat(slots[a][0]) - nat(slots[b][0]));
  for (const i of order) { const r = slots[i][0]; let best = null, bv = -1e9; for (const p of av) { if (used.has(p.id)) continue; const v = val(p, r); if (v > bv) { bv = v; best = p; } } if (best) { xi[i] = best.id; used.add(best.id); } }
  for (let it = 0, imp = true; imp && it < 40; it++) {
    imp = false;
    for (let i = 0; i < xi.length; i++) for (let j = i + 1; j < xi.length; j++) {
      if (xi[i] == null || xi[j] == null) continue; const a = U.pl[xi[i]], b = U.pl[xi[j]], ri = slots[i][0], rj = slots[j][0];
      if (val(b, ri) + val(a, rj) > val(a, ri) + val(b, rj) + .01) { [xi[i], xi[j]] = [xi[j], xi[i]]; imp = true; }
    }
    for (let i = 0; i < xi.length; i++) { const ri = slots[i][0], cur = xi[i] == null ? -1e9 : val(U.pl[xi[i]], ri); for (const p of av) { if (xi.includes(p.id)) continue; if (val(p, ri) > cur + .01) { xi[i] = p.id; imp = true; break; } } }
  }
  U.xi = xi;
}

function strength(U) {
  const slots = FORM[U.form]; let a = 0, aw = 0, d = 0, dw = 0;
  slots.forEach(([r], i) => { const p = U.pl[U.xi[i]]; const v = p ? effR(U, p, r) : 40; const W = { GK: [0, 1.6], DF: [.25, 1], MF: [.7, .6], FW: [1, .15] }[RG[r]]; a += v * W[0]; aw += W[0]; d += v * W[1]; dw += W[1]; });
  return [a / aw, d / dw];
}

/* ---------- LEAGUE PHASE TABLE ---------- */
function teamRow(U, t) { const [w, d, l, gf, ga] = U.tab[t]; return { t, w, d, l, gf, ga, gd: gf - ga, p: w + d + l, pts: w * 3 + d }; }
// Ranking: points, goal difference, goals scored, wins, then club strength standing in for the UEFA coefficient
function table(U) { return Object.keys(U.tab).map(t => teamRow(U, t)).sort((x, y) => y.pts - x.pts || y.gd - x.gd || y.gf - x.gf || y.w - x.w || TEAMS[y.t] - TEAMS[x.t] || x.t.localeCompare(y.t)); }
const posOf = (U, t) => table(U).findIndex(x => x.t === t) + 1;
function record(U, h, a, gh, ga) {
  const H = U.tab[h], A = U.tab[a]; H[3] += gh; H[4] += ga; A[3] += ga; A[4] += gh;
  if (gh > ga) { H[0]++; A[2]++; } else if (gh === ga) { H[1]++; A[1]++; } else { H[2]++; A[0]++; }
}
// any match not involving Arsenal
function simScore(h, a, neutral) {
  const rh = TEAMS[h], ra = TEAMS[a], hb = neutral ? 1 : 1.12, ab = neutral ? 1 : .9;
  return close(poi(soft(1.15 * Math.exp((rh - ra) / 14) * hb)), poi(soft(1.15 * Math.exp((ra - rh) / 14) * ab)));
}
function simMatchday(U, md) { for (const [h, a] of FIX[md]) { if (h === ME || a === ME) continue; const [x, y] = simScore(h, a); record(U, h, a, x, y); } }

/* ---------- KNOCKOUT BRACKET ----------
   Fixed bracket from league positions (UEFA format since 2024/25):
   play-off sections I 9/10 v 23/24, II 11/12 v 21/22, III 13/14 v 19/20, IV 15/16 v 17/18;
   round of 16: 1/2 v winner IV, 3/4 v winner III, 5/6 v winner II, 7/8 v winner I.
   The two teams in each pair go to opposite halves. Seeded teams host second legs;
   from the quarter-finals the better league position hosts the second leg. Final in Madrid. */
function tie(a, b, rd) { return { a, b, rd, l1: null, l2: null, et: null, pen: null, w: null }; } // a hosts leg 1, b hosts leg 2
function buildKO(U) {
  const pos = table(U).map(x => x.t), P = n => pos[n - 1];
  U.lpos = Object.fromEntries(pos.map((t, i) => [t, i + 1]));
  const halves = [{}, {}];
  [['A', 1], ['B', 3], ['C', 5], ['D', 7]].forEach(([slot, n]) => { const s = shuffle([P(n), P(n + 1)]); halves[0][slot] = s[0]; halves[1][slot] = s[1]; });
  const po = [];
  // section feeds slot: I->D, II->C, III->B, IV->A
  [[9, 23, 'D'], [11, 21, 'C'], [13, 19, 'B'], [15, 17, 'A']].forEach(([s, u, slot]) => {
    const S = shuffle([P(s), P(s + 1)]), Un = shuffle([P(u), P(u + 1)]);
    for (let h = 0; h < 2; h++) { const t = tie(Un[h], S[h], 'po'); t.half = h; t.slot = slot; po.push(t); }
  });
  U.ko = { cur: 'po', halves, po, r16: [], qf: [], sf: [], f: [] };
}
const better = (U, x, y) => U.lpos[x] < U.lpos[y];
function fillNext(U, rd) {
  const K = U.ko;
  if (rd === 'po') {
    for (let h = 0; h < 2; h++) for (const slot of ['A', 'D', 'B', 'C']) { const p = K.po.find(t => t.half === h && t.slot === slot); const t = tie(p.w, K.halves[h][slot], 'r16'); t.half = h; t.slot = slot; K.r16.push(t); }
  } else if (rd === 'r16') {
    for (let h = 0; h < 2; h++) for (const [x, y] of [['A', 'D'], ['B', 'C']]) {
      const w1 = K.r16.find(t => t.half === h && t.slot === x).w, w2 = K.r16.find(t => t.half === h && t.slot === y).w;
      const t = better(U, w1, w2) ? tie(w2, w1, 'qf') : tie(w1, w2, 'qf'); t.half = h; t.slot = x + y; K.qf.push(t);
    }
  } else if (rd === 'qf') {
    for (let h = 0; h < 2; h++) { const [w1, w2] = K.qf.filter(t => t.half === h).map(t => t.w); const t = better(U, w1, w2) ? tie(w2, w1, 'sf') : tie(w1, w2, 'sf'); t.half = h; K.sf.push(t); }
  } else if (rd === 'sf') {
    const t = tie(K.sf[0].w, K.sf[1].w, 'f'); t.neutral = true; K.f.push(t);
  }
}
const agg = t => t.neutral ? [t.l1[0] + (t.et ? t.et[0] : 0), t.l1[1] + (t.et ? t.et[1] : 0)] : [t.l1[0] + (t.l2 ? t.l2[1] : 0) + (t.et ? t.et[1] : 0), t.l1[1] + (t.l2 ? t.l2[0] : 0) + (t.et ? t.et[0] : 0)]; // [a goals, b goals]
// et is stored from the leg-2 host's view ([b, a]) for two-legged ties, [a, b] for the final
function settle(t, etFn, penFn) {
  let [x, y] = agg(t);
  if (x === y) { t.et = etFn(); [x, y] = agg(t); }
  if (x === y) { const aw = penFn(); t.pen = aw ? [4 + Math.floor(rnd() * 2), 3 + Math.floor(rnd() * 2)] : [3 + Math.floor(rnd() * 2), 4 + Math.floor(rnd() * 2)]; if (t.pen[0] === t.pen[1]) t.pen[aw ? 0 : 1]++; t.w = aw ? t.a : t.b; }
  else t.w = x > y ? t.a : t.b;
}
function simTie(t) {
  if (t.neutral) { t.l1 = simScore(t.a, t.b, true); settle(t, () => { const [x, y] = simScore(t.a, t.b, true); return [Math.round(x / 3), Math.round(y / 3)]; }, () => rnd() < .5); return; }
  t.l1 = simScore(t.a, t.b); t.l2 = simScore(t.b, t.a);
  settle(t, () => [poi(.4 * Math.exp((TEAMS[t.b] - TEAMS[t.a]) / 14)), poi(.35 * Math.exp((TEAMS[t.a] - TEAMS[t.b]) / 14))], () => rnd() < .5);
}
const myTie = (U, rd) => U.ko && (U.ko[rd || U.ko.cur] || []).find(t => t.a === ME || t.b === ME);
// finish a round: simulate every tie Arsenal are not in, then draw up the next round
function closeRound(U, rd) { for (const t of U.ko[rd]) if (!t.w) simTie(t); fillNext(U, rd); }

// once Arsenal are out, play the rest of the competition so the bracket shows a winner
function finishAll(U, from) {
  let i = from ? ROUNDS.indexOf(from) : 0;
  if (from && from !== 'f') closeRound(U, from), i++;
  for (; i < ROUNDS.length; i++) { const rd = ROUNDS[i]; U.ko.cur = rd; if (rd === 'f') { simTie(U.ko.f[0]); U.ko.champ = U.ko.f[0].w; } else closeRound(U, rd); }
}
/* ---------- ARSENAL'S NEXT GAME ---------- */
function nextGame(U) {
  if (U.over) return null;
  if (U.phase === 'league') { const [h, a] = FIX[U.md].find(f => f.includes(ME)); const opp = h === ME ? a : h; return { date: LEAGUE_DATES[U.md], opp, venue: h === ME ? 'H' : 'A', rd: 'league', leg: 0, label: 'League phase · Matchday ' + (6 + U.md) }; }
  const rd = U.ko.cur, t = myTie(U, rd); if (!t) return null;
  if (t.neutral) return { date: KO_DATES.f[0], opp: t.a === ME ? t.b : t.a, venue: 'N', rd, leg: 0, tie: t, label: 'Final · Metropolitano, Madrid' };
  const leg = t.l1 ? 2 : 1, host = leg === 1 ? t.a : t.b;
  return { date: KO_DATES[rd][leg - 1], opp: t.a === ME ? t.b : t.a, venue: host === ME ? 'H' : 'A', rd, leg, tie: t, label: RNAME[rd] + ' · ' + (leg === 1 ? 'First' : 'Second') + ' leg' };
}

/* ---------- PLAY ARSENAL'S MATCH ---------- */
/* ---------- SCOUTING REPORT ----------
   Every game has a report that points to one mentality and one press. It never
   recommends the defaults (Balanced, Mid press), so only managers who read it and
   change tactics get the edge. Fixed per opponent and date so it never changes on redraw. */
const SCOUT_TXT = {
  'att|high': opp => `${opp} are shaky playing out from the back and leave gaps behind. Go attacking and press high.`,
  'att|low': opp => `${opp} will have the ball, but their full-backs push on. Sit in a low block, then attack the space.`,
  'def|high': opp => `${opp} are dangerous in transition. Stay defensive, but press high so they never get going.`,
  'def|low': opp => `${opp} are lethal in behind. Stay defensive and sit in a low block.`
};
function scout(g) {
  let h = 0; for (const c of g.opp + g.date) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const ment = h & 1 ? 'att' : 'def', press = h & 2 ? 'high' : 'low';
  return { ment, press, text: SCOUT_TXT[ment + '|' + press](g.opp) };
}
// how much following (or going against) the report matters
const SCOUT_FX = { hit: [1.08, .93], miss: [.96, 1.05] };
function scoutMul(U, g) {
  const s = scout(g); let a = 1, d = 1;
  const opp = { att: 'def', def: 'att', high: 'low', low: 'high' };
  for (const [mine, want] of [[U.ment, s.ment], [U.press, s.press]]) {
    if (mine === want) { a *= SCOUT_FX.hit[0]; d *= SCOUT_FX.hit[1]; }
    else if (mine === opp[want]) { a *= SCOUT_FX.miss[0]; d *= SCOUT_FX.miss[1]; }
  }
  return [a, d];
}
function lambdas(U, g) {
  const R = TEAMS[g.opp] - TUNE.EASE, [att, def] = strength(U), M = MENT[U.ment], P = PRESS[U.press], [sa, sd] = scoutMul(U, g);
  const home = g.venue === 'H', away = g.venue === 'A', crowd = home ? 1 + (U.fb - 50) / 500 : 1, sp = 1 + U.sp * .04;
  const lu = TUNE.BASE * Math.exp((att - R) / 13) * (home ? 1.1 : away ? .9 : 1) * M[1] * P[1] * crowd * sp * sa;
  const lt = TUNE.BASE * Math.exp((R - def) / 13) * (home ? .9 : away ? 1.1 : 1) * M[2] * P[2] * sd;
  return [lu, lt];
}
function scorer(U) { const c = []; FORM[U.form].forEach(([r], i) => { const p = U.pl[U.xi[i]]; if (p) for (let k = 0; k < ({ GK: 0, DF: 1, MF: 3, FW: 6 }[RG[r]]); k++) c.push(p); }); return pick(c); }
function goalList(U, n, from, to) { const out = []; for (let k = 0; k < n; k++) { const s = scorer(U); s.g++; out.push([short(s.n), from + Math.floor(rnd() * (to - from + 1))]); } return out.sort((x, y) => x[1] - y[1]).map(([n, m]) => n + ' ' + m + "'"); }

// How often a knockout exit comes from a penalty: a foul in the box, or a lost shootout.
const PEN_EXIT = .9;
// Arsenal's penalty takers: forwards first, then midfielders, then defenders, best first
function takers(U) {
  const order = { FW: 0, MF: 1, DF: 2 };
  return U.xi.map(id => U.pl[id]).filter(p => p && p.pos !== 'GK').sort((x, y) => order[x.pos] - order[y.pos] || y.r - x.r);
}
// A lost shootout with 1-3 Arsenal misses: [Arsenal score, opponent score, names of the players who missed]
function lostShootout(U) {
  const m = rnd() < .5 ? 1 : rnd() < .7 ? 2 : 3;
  const sd = m === 1 && rnd() < .35; // sudden death
  const kicks = sd ? 6 : 5, tk = takers(U).slice(0, kicks);
  const missIdx = shuffle(tk.map((x, i) => i)).slice(0, m).sort((x, y) => x - y);
  const score = sd ? [5, 6] : m === 1 ? [4, 5] : m === 2 ? [3, 4] : [2, 3];
  return [score[0], score[1], missIdx.map(i => short(tk[i].n))];
}
function play(U) {
  const g = nextGame(U); if (!g || U.pend) return null;
  if (U.xi.some(x => x == null)) return { error: 'Fill every position first.' };
  if (U.xi.some(id => !avail(U.pl[id], g.date))) return { error: 'An injured player is in your XI.' };
  const [lu, lt] = lambdas(U, g);
  let a, b; do { a = poi(soft(lu)); b = poi(soft(lt)); } while (a + b > 7);
  [a, b] = close(a, b);
  let etA = null, etB = null;
  const L = { opp: g.opp, venue: g.venue, rd: g.rd, leg: g.leg, label: g.label, date: g.date, inj: [], subs: [], pl: [], note: '' };
  U.date = g.date;
  if (g.rd === 'league') { if (g.venue === 'H') record(U, ME, g.opp, a, b); else record(U, g.opp, ME, b, a); }
  else {
    const t = g.tie, meA = t.a === ME, decider = g.leg === 2 || t.neutral;
    const setLeg = () => { if (g.leg === 1 || t.neutral) t.l1 = meA ? [a, b] : [b, a]; else t.l2 = meA ? [b, a] : [a, b]; };
    const etStore = () => t.neutral ? (meA ? [etA, etB] : [etB, etA]) : (t.b === ME ? [etA, etB] : [etB, etA]);
    setLeg();
    if (decider) {
      settle(t, () => { etA = poi(soft(lu / 3)); etB = poi(soft(lt / 3)); [etA, etB] = close(etA, etB); return etStore(); },
        () => { const gk = U.pl[U.xi[FORM[U.form].findIndex(s => s[0] === 'GK')]]; const pw = Math.min(.75, Math.max(.3, .5 + U.pens * .07 + ((gk ? gk.r : 75) - 84) / 120)); const me = rnd() < pw; return meA ? me : !me; });
      if (t.w !== ME) {
        // Arsenal's goals and the opponent's in the first leg (none in a final)
        const p1 = t.neutral ? 0 : meA ? t.l1[0] : t.l1[1], o1 = t.neutral ? 0 : meA ? t.l1[1] : t.l1[0];
        let story = t.pen ? 'shootout' : null;
        if (!story && rnd() < PEN_EXIT) {
          const D = o1 - p1 - 1; // the deciding game must end a - b = D for a one-goal exit
          story = Math.abs(D) <= MAXM && rnd() < .45 ? 'foul' : 'shootout';
          if (story === 'foul') {
            let na = a, nb = a - D; if (nb < 1) { nb = 1; na = D + 1; } if (na < 0) { na = 0; nb = -D; }
            a = na; b = nb; etA = etB = null; t.et = null; t.pen = null;
            const fouler = pick(U.xi.map(id => U.pl[id]).filter(p => p && (p.pos === 'DF' || p.roles.includes('CM'))));
            L.foul = { who: short(fouler.n), min: 70 + Math.floor(rnd() * 21) };
          } else {
            const na = Math.max(0, b + o1 - p1); b = na - (o1 - p1); a = na; etA = etB = rnd() < .3 ? 1 : 0;
          }
          setLeg(); if (story === 'foul') t.w = t.a === ME ? t.b : t.a;
        }
        if (story === 'shootout') {
          if (etA == null) { etA = etB = 0; } t.et = etStore();
          const [ours, theirs, miss] = lostShootout(U); t.pen = meA ? [ours, theirs] : [theirs, ours]; t.w = meA ? t.b : t.a; L.miss = miss;
        }
      }
      const [x, y] = agg(t); L.agg = meA ? [x, y] : [y, x]; L.through = t.w === ME; if (t.pen) L.pens = meA ? t.pen : [t.pen[1], t.pen[0]];
    }
  }
  L.a = a; L.b = b;
  // the result counts extra time (a shootout stays a draw)
  const fa = a + (etA || 0), fb = b + (etB || 0); L.fa = fa; L.fb = fb; L.r = fa > fb ? 'W' : fa === fb ? 'D' : 'L';
  L.goals = goalList(U, a, 2, 90);
  if (etA != null) { L.etA = etA; L.etB = etB; L.goals = L.goals.concat(goalList(U, etA, 91, 120)); }
  U.gp++; U.gd += a - b + (etA || 0) - (etB || 0); U.rec[L.r === 'W' ? 0 : L.r === 'D' ? 1 : 2]++;
  if (L.r === 'W' && (!U.best || fa - fb > U.best.a - U.best.b || (fa - fb === U.best.a - U.best.b && fa > U.best.a))) U.best = { a: fa, b: fb, nm: g.opp, v: g.venue };
  // fitness and injuries
  const starters = new Set(U.xi), keepers = new Set(FORM[U.form].map(([r], i) => r === 'GK' ? U.xi[i] : null)), P = PRESS[U.press];
  for (const p of U.pl) {
    if (!avail(p, g.date)) continue;
    if (starters.has(p.id)) {
      p.app++; const keeper = keepers.has(p.id);
      if (!keeper) p.fit = Math.max(30, p.fit - Math.round((P[3] + 4 - Math.floor(rnd() * 4)) * TUNE.FATIGUE));
      if (rnd() < (keeper ? .004 : p.fit < 60 ? .06 : .025)) { p.back = addDays(g.date, 6 + Math.floor(rnd() * 35)); p.fit = Math.min(p.fit, 80); L.inj.push(short(p.n) + ' (back ' + shortDate(p.back) + ')'); }
    } else p.fit = Math.min(100, p.fit + 6);
  }
  U.mo = cl(U.mo + (L.r === 'W' ? 8 : L.r === 'D' ? 1 : -7) + (L.through ? 6 : 0));
  U.fb = cl(U.fb + (L.r === 'W' ? 5 : L.r === 'D' ? 0 : -5) + (L.through ? 4 : 0) + (L.through === false ? -10 : 0));
  U.log.unshift(`${g.rd === 'league' ? 'MD' + (6 + U.md) : g.rd.toUpperCase() + (g.leg ? ' L' + g.leg : '')} ${L.r} ${g.venue === 'A' ? g.opp + ' ' + b + '–' + a + ' Arsenal' : 'Arsenal ' + a + '–' + b + ' ' + g.opp}${L.etA != null ? ' (aet ' + (a + L.etA) + '–' + (b + L.etB) + ')' : ''}${L.pens ? ', ' + L.pens[0] + '–' + L.pens[1] + ' pens' : ''}`);
  U.last = L;
  advance(U, g, L);
  return L;
}

function advance(U, g, L) {
  if (g.rd === 'league') {
    simMatchday(U, U.md); U.md++;
    if (U.md === 3) {
      buildKO(U); const pos = U.lpos[ME]; L.pos = pos;
      if (pos > 24) { U.over = 'league'; finishAll(U, null); return; }
      U.phase = 'ko';
      if (pos <= 8) { closeRound(U, 'po'); U.ko.cur = 'r16'; L.note = 'top8'; } else L.note = 'po';
    } else if (U.md === 2) U.pend = JANUARY; // the one league phase storyline
  } else {
    const t = g.tie;
    if (t.w) {
      if (t.w !== ME) { U.over = g.rd === 'f' ? 'final' : g.rd; finishAll(U, g.rd); return; }
      if (g.rd === 'f') { U.over = 'champions'; U.ko.champ = ME; return; }
      closeRound(U, g.rd); U.ko.cur = ROUNDS[ROUNDS.indexOf(g.rd) + 1];
      if (!U.koEv) { U.koEv = 1; U.pend = U.ev.pop() || null; } // the one knockout storyline, after the first tie won
    }
  }
  betweenGames(U, L);
}
// The weeks between European games: Premier League and cup knocks, recovery, returning players
function betweenGames(U, L) {
  const g = nextGame(U); if (!g) return;
  const days = dayDiff(U.date, g.date), weeks = days / 7;
  for (const p of U.pl) {
    if (p.back && p.back <= g.date) { if (p.back > U.date) p.fit = Math.min(p.fit, 82 + Math.floor(rnd() * 6)); p.back = null; }
    if (!p.back) {
      p.fit = Math.round(p.fit + (90 - p.fit) * Math.min(1, days / 21));
      if (p.pos !== 'GK' && rnd() < .012 * weeks) { const back = addDays(U.date, 3 + Math.floor(rnd() * Math.max(7, days))); if (back > g.date) { p.back = back; L.pl.push(short(p.n) + ' (back ' + shortDate(back) + ')'); } }
    }
  }
  // injured or unregistered players drop out of the XI
  const slots = FORM[U.form];
  U.xi.forEach((id, i) => {
    if (id == null || avail(U.pl[id], g.date)) return; const s = slots[i][0]; let best = null, bv = -1e9;
    for (const p of U.pl) { if (!avail(p, g.date) || U.xi.includes(p.id)) continue; const v = effR(U, p, s) - (posPen(p, s) > 0 ? 8 + posPen(p, s) : 0); if (v > bv) { bv = v; best = p; } }
    U.xi[i] = best ? best.id : null; if (best) L.subs.push(short(U.pl[id].n) + ' → ' + short(best.n));
  });
}

function choose(U, i) {
  const E = U.pend; if (!E) return; const e = E[i + 2][1];
  if (e.mo) U.mo = cl(U.mo + e.mo); if (e.fb) U.fb = cl(U.fb + e.fb);
  if (e.fit) U.pl.forEach(p => { if (!p.back) p.fit = Math.max(40, Math.min(100, p.fit + e.fit)); });
  if (e.pens) U.pens += e.pens; if (e.sp) U.sp += e.sp;
  if (e.boost) { const p = U.pl.find(q => q.n === e.boost[0]); if (p) p.r += e.boost[1]; }
  if (e.sign) U.pl.push({ id: U.pl.length, n: 'January striker', pos: 'FW', roles: ['ST', 'LW'], r: 86, fit: 92, back: '2027-02-01', g: 0, app: 0, reg: 1 });
  U.log.unshift(`Decision: ${E[0]} → ${E[i + 2][0]}`); U.pend = null;
}

function stageOf(U) {
  if (U.over && U.over in STAGE) return STAGE[U.over];
  if (U.over === 'final') return 5;
  if (U.phase === 'league') return 0;
  return U.ko.cur === 'f' ? 5 : STAGE[U.ko.cur];
}

return { TEAMS, TAB0, FIX, PLAYED, LEAGUE_DATES, KO_DATES, ROUNDS, RNAME, RNEXT, STAGE, SQUAD, ROLES, START, FORM, RG, MENT, PRESS, TUNE, EVENTS, JANUARY, ME,
  newState, autoPick, scout, strength, table, posOf, nextGame, play, choose, posPen, effR, avail, agg, myTie, stageOf, short, fmtDate, shortDate, addDays,
  setRandom: f => { rnd = f; } };
})();
if (typeof module !== 'undefined') module.exports = ENG;
