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

const score = o => Object.assign({ name: 'Sam', country: 'India', x: '', stage: 3, points: 17, position: 6, outcome: 'qf', gd: 8, bestWin: '2–0 vs Real Madrid (H)', played: 7 }, o);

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
  assert.strictEqual(g.post(score({ points: 10 })).error, 'invalid score'); // below Arsenal's starting 11
  assert.strictEqual(g.post(score({ points: 21 })).error, 'invalid score'); // 11 + 3*3 = 20 max
  assert.strictEqual(g.post(score({ points: 15, played: 1 })).error, 'invalid score'); // 11 + 3 = 14 after one game
  assert.strictEqual(g.post(score({ outcome: 'top4' })).error, 'invalid score');
  assert.strictEqual(g.post(score({ stage: 6 })).error, 'invalid score'); // stage must match the outcome
  assert.strictEqual(g.post(score({ name: 'Fast', stage: 6, outcome: 'champions', played: 8 })).error, 'invalid score'); // too few games to win it
  assert.strictEqual(g.post(score({ name: 'Out', stage: 0, outcome: 'league', position: 12, played: 3 })).error, 'invalid score');
  assert.strictEqual(g.post(score({ name: 'Po', stage: 1, outcome: 'po', position: 5, played: 5 })).error, 'invalid score');
  assert.strictEqual(g.post(score({ played: 13 })).error, 'invalid score');
  assert.strictEqual(g.post(score({ bestWin: '<b>' })).error, 'invalid score');
  assert.strictEqual(g.post(score()).ok, true);
  assert.strictEqual(g.post(score({ name: 'Champ', stage: 6, outcome: 'champions', position: 3, played: 10, bestWin: '3–1 vs Bodø/Glimt (A)' })).ok, true);
  assert.strictEqual(g.post(score({ name: 'Madrid', stage: 5, outcome: 'final', position: 14, played: 12, bestWin: '1–0 vs Atlético Madrid (N)' })).ok, true);
  assert.strictEqual(g.post(score({ name: 'Leaver', stage: 0, outcome: 'left', points: 14, position: 7, played: 2 })).ok, true);
});

test("countries with apostrophes are accepted (Côte d’Ivoire)", () => {
  const g = load();
  assert.strictEqual(g.post({ type: 'player', name: 'Didier', country: 'Côte d’Ivoire' }).ok, true);
  assert.strictEqual(g.sheets.Players.rows[1][2], 'Côte d’Ivoire');
});

test('two players with the same name can save different results back to back', () => {
  const g = load();
  assert.strictEqual(g.post(score({ name: 'Rahul', gd: 3 })).ok, true);
  assert.strictEqual(g.post(score({ name: 'Rahul', gd: 6 })).ok, true);
  assert.strictEqual(g.post(score({ name: 'Rahul', gd: 6 })).error, 'too fast');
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

test('leaderboard is ranked by furthest round, then league phase finish, and rank is returned', () => {
  const g = load();
  g.post(score({ name: 'A', position: 9 }));
  g.post(score({ name: 'B', stage: 4, outcome: 'sf', played: 9, position: 20 }));
  const r = g.post(score({ name: 'C', position: 3 }));
  assert.strictEqual(r.rank, 2);
  g.clearCache();
  assert.deepStrictEqual(g.get().map(x => x.name), ['B', 'C', 'A']);
});
