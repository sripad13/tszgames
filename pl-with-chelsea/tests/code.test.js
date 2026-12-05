// Runs leaderboard/Code.gs against a fake Google Sheet. Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function load() {
  const sheets = {};
  const cache = {};
  let lockFree = true;
  const mkSheet = () => {
    const rows = [];
    return {
      rows,
      appendRow: r => rows.push(r.slice()),
      setFrozenRows() {},
      getLastColumn: () => (rows[0] ? rows[0].length : 0),
      getRange: () => ({ setValues: v => { rows[0] = v[0]; } }),
      // Like Sheets: a leading ' marks plain text and is not part of the value.
      getDataRange: () => ({ getValues: () => rows.map(r => r.map(c => (typeof c === 'string' && c[0] === "'" ? c.slice(1) : c))) })
    };
  };
  const ctx = {
    SpreadsheetApp: { getActive: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => lockFree, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
    JSON, Date, Math, String, Number
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'leaderboard', 'Code.gs'), 'utf8'), ctx);
  const post = d => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(d) } }).t);
  const get = () => JSON.parse(ctx.doGet().t);
  const clearCache = () => { for (const k in cache) delete cache[k]; };
  return { post, get, sheets, clearCache, setLock: v => { lockFree = v; } };
}

const score = o => Object.assign({ name: 'Sam', country: 'India', x: '', points: 70, position: 2, outcome: 'top4', gd: 25, bestWin: '2–0 vs Fulham (H)', played: 25 }, o);

test('formulas in name, email and country are stored as plain text', () => {
  const g = load();
  assert.strictEqual(g.post({ type: 'player', name: '=Players!E2', country: 'India', email: '=HYPERLINK(E3)@a.bc' }).ok, true);
  assert.strictEqual(g.post(score({ name: '=Players!E2' })).ok, true);
  const p = g.sheets.Players.rows[1], s = g.sheets.Scores.rows[1];
  assert.ok(p[1].startsWith("'=") && p[4].startsWith("'="), 'player row escaped');
  assert.ok(s[1].startsWith("'="), 'score name escaped');
  for (const row of [...g.sheets.Players.rows, ...g.sheets.Scores.rows]) for (const c of row) {
    if (typeof c === 'string') assert.ok(!/^[=+\-@]/.test(c), 'no raw formula: ' + c);
  }
});

test('emails never appear in leaderboard responses', () => {
  const g = load();
  g.post({ type: 'player', name: 'Ana', country: 'Spain', email: 'ana@example.com' });
  const r = g.post(score({ name: 'Ana' }));
  assert.ok(!JSON.stringify(r).includes('example.com'));
  assert.ok(!JSON.stringify(g.get()).includes('example.com'));
});

test('impossible scores are rejected, realistic ones accepted', () => {
  const g = load();
  assert.strictEqual(g.post(score({ points: 95 })).error, 'invalid score');
  assert.strictEqual(g.post(score({ points: 81 })).error, 'invalid score');
  assert.strictEqual(g.post(score({ points: 18 })).error, 'invalid score'); // below Chelsea's starting 22
  assert.strictEqual(g.post(score({ points: 40, played: 5 })).error, 'invalid score'); // 22 + 3*5 = 37 max
  assert.strictEqual(g.post(score({ outcome: 'safe' })).error, 'invalid score');
  assert.strictEqual(g.post(score({ bestWin: '<b>' })).error, 'invalid score');
  assert.strictEqual(g.post(score({ points: 80 })).ok, true);
  assert.strictEqual(g.post(score({ name: 'Champ', outcome: 'champions', position: 1, points: 78, bestWin: '3–1 vs Manchester City (H)' })).ok, true);
  assert.strictEqual(g.post(score({ name: 'Leaver', outcome: 'left', points: 25, played: 4 })).ok, true);
});

test("countries with apostrophes are accepted (Côte d’Ivoire)", () => {
  const g = load();
  assert.strictEqual(g.post({ type: 'player', name: 'Didier', country: 'Côte d’Ivoire' }).ok, true);
  assert.strictEqual(g.sheets.Players.rows[1][2], 'Côte d’Ivoire');
});

test('two players with the same name can save different results back to back', () => {
  const g = load();
  assert.strictEqual(g.post(score({ name: 'Rahul', points: 35 })).ok, true);
  assert.strictEqual(g.post(score({ name: 'Rahul', points: 41 })).ok, true);
  assert.strictEqual(g.post(score({ name: 'Rahul', points: 41 })).error, 'too fast');
});

test('a busy Sheet returns a clear error instead of crashing, and nothing is half-saved', () => {
  const g = load();
  g.get(); // creates the Scores sheet
  g.setLock(false);
  assert.strictEqual(g.post(score()).error, 'busy');
  assert.strictEqual(g.post({ type: 'player', name: 'A', country: 'India' }).error, 'busy');
  g.setLock(true);
  assert.strictEqual(g.post(score()).ok, true, 'retry after busy is not blocked by the spam guard');
});

test('leaderboard is ranked by points then goal difference, and rank is returned', () => {
  const g = load();
  g.post(score({ name: 'A', points: 40, gd: 0 }));
  g.post(score({ name: 'B', points: 45, gd: -3 }));
  const r = g.post(score({ name: 'C', points: 40, gd: 5 }));
  assert.strictEqual(r.rank, 2);
  g.clearCache();
  assert.deepStrictEqual(g.get().map(x => x.name), ['B', 'C', 'A']);
});

test('rude words are rejected in sign-up fields and score names', () => {
  const g = load();
  assert.strictEqual(g.post({ type: 'player', name: 'F.u.c.k', country: 'India' }).ok, false);
  assert.strictEqual(g.post({ type: 'player', name: 'Sam', country: 'India', x: 'sh1t_head' }).ok, false);
  assert.strictEqual(g.post({ type: 'player', name: 'Sam', country: 'India', email: 'a@fuuuck.com' }).ok, false);
  assert.strictEqual(g.post(score({ name: 'Bitch' })).ok, false);
  assert.strictEqual(g.post({ type: 'player', name: 'Sam', country: 'India' }).ok, true);
  assert.strictEqual(g.post(score({ name: 'Sam' })).ok, true);
});

test('ordinary names still pass the rude-word filter', () => {
  const g = load();
  assert.strictEqual(g.post({ type: 'player', name: 'Cassidy Classic', country: 'Wales', x: 'assistant_fan' }).ok, true);
  assert.strictEqual(g.post({ type: 'player', name: 'Scunthorpe Fan', country: 'France' }).ok, true);
});

test('index.html client filter matches the same words', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const start = html.indexOf('const VULGAR_WORDS=');
  const end = html.indexOf("$('gateF').onsubmit");
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(html.slice(start, end), ctx);
  const bad = ['cunt', 'F.u.c.k', 'sh1t', 'fuuuck', 'b1tch', 'a$$hole', 'Ass', 'x@fuck.com'];
  const good = ['Cassidy', 'Scunthorpe Fan', 'Classic', 'Hato', 'Ana Lopez'];
  for (const s of bad) assert.strictEqual(vm.runInContext('isVulgar(' + JSON.stringify(s) + ')', ctx), true, s);
  for (const s of good) assert.strictEqual(vm.runInContext('isVulgar(' + JSON.stringify(s) + ')', ctx), false, s);
});
