/**
 * Win the Champions League with Arsenal – leaderboard backend (Google Apps Script).
 *
 * Setup:
 * 1. Create a new Google Sheet (e.g. "Arsenal UCL leaderboard").
 * 2. Extensions → Apps Script. Replace the contents of Code.gs with this file. Save.
 * 3. Deploy → New deployment → type "Web app".
 *      Execute as: Me
 *      Who has access: Anyone
 *    Click Deploy, authorise, and copy the Web app URL (ends in /exec).
 * 4. Put that URL in LB_URL in index.html.
 *
 * Scores land in a "Scores" tab. Delete a row there to remove a score.
 * Player sign-ups (name, country, X, email) land in a private "Players" tab.
 * Emails are never returned by the web app.
 *
 * After editing: Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy.
 * That keeps the same URL. Tests: `node --test tests/code.test.js` from the repo root.
 */

const SHEET_NAME = 'Scores';
const TOP_N = 50;
const TOP_CACHE_SECONDS = 30;
const START_POINTS = 11; // Arsenal's league phase points on 4 Dec 2026 (after matchday 5)
const HEADERS = ['time', 'name', 'stage', 'points', 'position', 'outcome', 'gd', 'bestWin', 'played', 'country', 'x'];
// stage reached: 0 league phase, 1 play-offs, 2 round of 16, 3 quarter-finals, 4 semi-finals, 5 final, 6 champions
const OUTCOME_STAGE = { league: 0, po: 1, r16: 2, qf: 3, sf: 4, final: 5, champions: 6 };
// fewest games a run can have managed when it ends at each stage (3 league games, then two legs a round)
const MIN_PLAYED = [3, 5, 5, 7, 9, 10, 10];
const PLAYERS_SHEET = 'Players';
const PLAYER_HEADERS = ['time', 'name', 'country', 'x', 'email'];

function sheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < HEADERS.length) {
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  return sh;
}

function playersSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(PLAYERS_SHEET);
  if (!sh) {
    sh = ss.insertSheet(PLAYERS_SHEET);
    sh.appendRow(PLAYER_HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

// Sheets runs any cell text starting with = + - @ as a formula. A leading ' stores it as plain text.
function safe_(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; }
function cleanName_(v) { return String(v || '').replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20); }
function cleanCountry_(v) { const c = String(v || '').replace(/[<>"`]/g, '').trim().slice(0, 40); return /^[A-Za-zÀ-ÿ .,&()'’-]{2,40}$/.test(c) ? c : ''; }
function cleanX_(v) { const x = String(v || '').trim().replace(/^@+/, ''); return /^[A-Za-z0-9_]{1,15}$/.test(x) ? x : ''; }

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Short lock: only the append runs while holding it. Returns false if the Sheet is busy.
function append_(sh, row) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return false;
  try { sh.appendRow(row); } finally { lock.releaseLock(); }
  return true;
}

function savePlayer_(d) {
  const name = cleanName_(d.name), country = cleanCountry_(d.country), x = cleanX_(d.x);
  const email = String(d.email || '').trim().slice(0, 80);
  if (!name || !country) return json_({ ok: false, error: 'invalid player' });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json_({ ok: false, error: 'invalid email' });
  const cache = CacheService.getScriptCache();
  const key = 'p:' + name.toLowerCase() + ':' + email.toLowerCase();
  if (cache.get(key)) return json_({ ok: true });
  if (!append_(playersSheet_(), [new Date(), safe_(name), safe_(country), x, safe_(email)])) return json_({ ok: false, error: 'busy' });
  cache.put(key, '1', 60);
  return json_({ ok: true });
}

function rows_() {
  const values = sheet_().getDataRange().getValues().slice(1);
  return values
    .filter(r => r[1] !== '')
    .map(r => ({
      t: new Date(r[0]).getTime(),
      name: String(r[1]),
      stage: Number(r[2]),
      points: Number(r[3]),
      position: Number(r[4]),
      outcome: String(r[5]),
      gd: Number(r[6]),
      bestWin: String(r[7] || ''),
      played: Number(r[8]),
      country: String(r[9] || ''),
      x: String(r[10] || '')
    }))
    .sort((a, b) => b.stage - a.stage || a.position - b.position || b.points - a.points || a.t - b.t);
}

function strip_(r) {
  return { name: r.name, country: r.country, x: r.x, stage: r.stage, points: r.points, position: r.position, outcome: r.outcome, gd: r.gd, bestWin: r.bestWin, played: r.played };
}

// Top 50, cached briefly so busy moments don't read the whole Sheet on every view.
function top_(all) {
  const cache = CacheService.getScriptCache();
  if (!all) {
    const hit = cache.get('top');
    if (hit) return JSON.parse(hit);
    all = rows_();
  }
  const top = all.slice(0, TOP_N).map(strip_);
  cache.put('top', JSON.stringify(top), TOP_CACHE_SECONDS);
  return top;
}

function doGet() {
  return json_(top_());
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad json' }); }
  if (d.type === 'player') return savePlayer_(d);

  // Validate everything; the game can never produce values outside these ranges.
  const name = cleanName_(d.name);
  const country = cleanCountry_(d.country);
  const x = cleanX_(d.x);
  const stage = Math.round(Number(d.stage));
  const points = Math.round(Number(d.points));
  const position = Math.round(Number(d.position));
  const gd = Math.round(Number(d.gd));
  const played = Math.round(Number(d.played));
  const outcome = String(d.outcome);
  const bestWin = String(d.bestWin || '').slice(0, 40);

  const finished = outcome in OUTCOME_STAGE;
  const valid =
    name.length >= 1 &&
    (finished || outcome === 'left') &&
    stage >= 0 && stage <= 6 &&
    (!finished || stage === OUTCOME_STAGE[outcome]) &&
    (outcome !== 'left' || stage <= 5) &&
    played >= 1 && played <= 12 &&
    (!finished || played >= MIN_PLAYED[stage]) &&
    points >= START_POINTS && points <= START_POINTS + 3 * Math.min(played, 3) &&
    position >= 1 && position <= 36 &&
    (outcome !== 'league' || position >= 25) &&
    (stage === 0 || position <= 24) &&
    (stage !== 1 || position >= 9) &&
    gd >= -40 && gd <= 60 &&
    (bestWin === '' || /^\d{1,2}–\d{1,2} vs [A-Za-zÀ-ÿ .&'\/-]{3,25} \((H|A|N)\)$/.test(bestWin));
  if (!valid) return json_({ ok: false, error: 'invalid score' });

  // Light spam protection: the same result from the same name only once per 20 seconds.
  const cache = CacheService.getScriptCache();
  const key = 'n:' + name.toLowerCase() + ':' + stage + ':' + gd + ':' + played + ':' + outcome;
  if (cache.get(key)) return json_({ ok: false, error: 'too fast' });

  const now = new Date();
  if (!append_(sheet_(), [now, safe_(name), stage, points, position, outcome, gd, bestWin, played, safe_(country), x])) {
    return json_({ ok: false, error: 'busy' });
  }
  cache.put(key, '1', 20);

  const all = rows_();
  const rank = all.findIndex(r => r.stage === stage && r.position === position && r.name === name && Math.abs(r.t - now.getTime()) < 2000) + 1;
  return json_({ ok: true, rank: rank || null, top: top_(all) });
}
