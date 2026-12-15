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
    JSON, Date, Math, String, Number, Object
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'leaderboard', 'Code.gs'), 'utf8'), ctx);
  const post = d => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(d) } }).t);
  const get = (p = {}) => JSON.parse(ctx.doGet({ parameter: p }).t);
  const clearCache = () => { for (const k in cache) delete cache[k]; };
  return { post, get, sheets, clearCache, setLock: v => { lockFree = v; } };
}

const today = () => new Date().toISOString().slice(0, 10);
const score = o => Object.assign({ name: 'Sam', country: 'India', x: '', board: 'season', points: 600, position: 2, wins: 6, podiums: 14, team: 'Sam Racing', pu: 'pu-mer', drivers: 'VER,ALB' }, o);

test('formulas in names and teams are stored as plain text', () => {
  const g = load();
  assert.strictEqual(g.post({ type: 'player', name: '=Players!E2', country: 'India', email: '=HYPERLINK(E3)@a.bc' }).ok, true);
  assert.strictEqual(g.post(score({ name: '=A1', team: '+cmd' })).ok, true);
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
  for (const bad of [{ points: 5000 }, { points: -1 }, { position: 13 }, { wins: 30 }, { podiums: 2, wins: 6 }, { points: 100, wins: 6 },
    { pu: 'pu-x' }, { drivers: '<b>,VER' }, { board: 'career' }, { board: 'daily', day: '2020-01-01' }]) {
    assert.strictEqual(g.post(score(bad)).error, 'invalid score', JSON.stringify(bad));
  }
  assert.strictEqual(g.post(score()).ok, true);
  assert.strictEqual(g.post(score({ name: 'Daily', board: 'daily', day: today() })).ok, true);
});

test('same result twice in a row is blocked as spam, a different one is not', () => {
  const g = load();
  assert.strictEqual(g.post(score({ points: 500 })).ok, true);
  assert.strictEqual(g.post(score({ points: 500 })).error, 'too fast');
  assert.strictEqual(g.post(score({ points: 520 })).ok, true);
});

test('a busy Sheet returns a clear error instead of crashing', () => {
  const g = load();
  g.get();
  g.setLock(false);
  assert.strictEqual(g.post(score()).error, 'busy');
  g.setLock(true);
  assert.strictEqual(g.post(score()).ok, true);
});

test('each player appears once with their best score, ranked by points then wins', () => {
  const g = load();
  g.post(score({ name: 'A', points: 400, wins: 2, podiums: 5 }));
  g.post(score({ name: 'A', points: 700, wins: 8, podiums: 16 }));
  g.post(score({ name: 'B', points: 700, wins: 9, podiums: 16 }));
  const r = g.post(score({ name: 'C', points: 300, wins: 1, podiums: 3 }));
  assert.strictEqual(r.rank, 3);
  g.clearCache();
  assert.deepStrictEqual(g.get().map(x => x.name), ['B', 'A', 'C']);
  assert.strictEqual(g.get()[1].points, 700);
});

test('daily and season boards are separate', () => {
  const g = load();
  g.post(score({ name: 'S' }));
  g.post(score({ name: 'D', board: 'daily', day: today() }));
  g.clearCache();
  assert.deepStrictEqual(g.get().map(x => x.name), ['S']);
});

test('rude words are rejected in names and team names', () => {
  const g = load();
  assert.strictEqual(g.post({ type: 'player', name: 'F.u.c.k', country: 'India' }).ok, false);
  assert.strictEqual(g.post(score({ name: 'Sam', team: 'Sh1t Racing' })).ok, false);
  assert.strictEqual(g.post(score({ name: 'Cassidy' })).ok, true);
});
