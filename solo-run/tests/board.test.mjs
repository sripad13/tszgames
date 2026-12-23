// The Google Sheet backend, run against a pretend Sheet.
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs'; import vm from 'node:vm';
const tabs = {}, alerts = [];
const mk = n => { const rows = []; return tabs[n] = { rows, appendRow: r => rows.push(r.map(v => typeof v === 'string' ? v.replace(/^'/, '') : v)), setFrozenRows() {}, getLastRow: () => rows.length, getDataRange: () => ({ getValues: () => rows }), getRange: (r, c, n) => ({ getValues: () => rows.slice(r - 1, r - 1 + n), setBackground() {}, setValue: v => { rows[r - 1][c - 1] = v; } }) }; };
class Clock extends Date { constructor(...a) { a.length ? super(...a) : super(Clock.t); } static now() { return Clock.t; } } Clock.t = Date.UTC(2026, 11, 24, 10);
const box = { Date: Clock, SpreadsheetApp: { getActive: () => ({ getSheetByName: n => tabs[n] || null, insertSheet: mk }), getUi: () => ({ alert: t => alerts.push(t) }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, ContentService: { MimeType: {}, createTextOutput: t => ({ setMimeType: () => JSON.parse(t) }) } };
vm.createContext(box); vm.runInContext(fs.readFileSync(new URL('../leaderboard/Code.gs', import.meta.url), 'utf8'), box);
const day = () => Math.floor(Clock.t / 864e5), id = n => String(n).padStart(16, 'a'); let k = 0;
const post = o => box.doPost({ postData: { contents: JSON.stringify({ type: 'score', uid: id(1), name: 'Asha', country: 'India', x: 'asha', day: day(), score: 315, metres: 196, goals: 1, run: 'run-abc-def-ghi-' + ++k, ...o }) } }), get = (period, q = {}) => box.doGet({ parameter: { period, ...q } });
const line = g => [...g.top].map(t => t.name + t.score).join();
test('three tries a day, and a resend is not a second try', () => {
  assert.equal(post({ run: 'run-same-same-1' }).rank.day, 1); assert.ok(post({ run: 'run-same-same-1' }).ok); post({ score: 330 }); post({ score: 300 }); assert.equal(post({}).error, 'limit'); assert.equal(line(get('day')), 'Asha330'); });
test('week and month add up the best of each day', () => {
  post({ uid: id(2), name: 'Ravi', score: 400, crew: 'Zed' }); assert.equal(line(get('day')), 'Ravi400,Asha330'); Clock.t += 864e5; const r = post({ score: 350 }); assert.deepEqual({ ...r.rank }, { day: 1, week: 1, month: 1 }); assert.equal(line(get('week', { me: id(1) })), 'Asha680,Ravi400'); assert.equal(get('week', { me: id(1) }).top[0].me, true); assert.equal(line(get('month', { crew: 'zed' })), 'Ravi400');
  Clock.t = Date.UTC(2026, 11, 28, 1); assert.equal(line(get('week')), ''); assert.equal(line(get('month')), 'Asha680,Ravi400'); });
test('refuses impossible scores, rude names and old days', () => { for (const o of [{ score: 99999 }, { goals: 9 }, { score: 'x' }, { name: 'shithead' }, { country: '' }, { uid: 'x' }, { day: day() - 9 }, { day: day() + 1 }, { run: 'nope' }]) assert.equal(post({ uid: id(9), ...o }).ok, false, JSON.stringify(o)); });
test('private details are never sent back', () => { assert.ok(post({ type: 'player', email: 'a@b.co' }).ok); assert.equal(tabs.Players.rows[1][5], 'a@b.co'); assert.ok(!/a@b\.co|aaaa/.test(JSON.stringify(get('month')))); });
test('the draw: top 10, joined, checked by hand, one winner', () => {
  assert.equal(post({ type: 'entry', instagram: 'asha', email: 'a@b.co' }).ok, false, 'must accept the rules'); assert.ok(post({ type: 'entry', instagram: '@asha.k', email: 'a@b.co', agreed: true }).ok);
  assert.ok(post({ type: 'entry', uid: id(7), name: 'Never', x: 'n', instagram: 'n', email: 'n@b.co', agreed: true }).ok); Clock.t = Date.UTC(2027, 0, 5); box.prepareDraw(); const d = tabs['Draw 2026-12'].rows; assert.equal(d.length, 2); assert.equal(d[1][1], 'Asha'); assert.match(d[1][6], /Month #1, Week to 2026-12-27 #1/);
  box.pickWinner(); assert.match(alerts.at(-1), /three yeses/); d[1][8] = d[1][9] = d[1][10] = 'Yes'; box.pickWinner(); assert.match(alerts.at(-1), /Winner: Asha/); box.pickWinner(); assert.match(alerts.at(-1), /Already drawn/); });
