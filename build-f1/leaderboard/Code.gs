/**
 * Build Your F1 Team – leaderboard and sign-up backend (Google Apps Script).
 *
 * Setup:
 * 1. Create a new Google Sheet (e.g. "Build F1 leaderboard").
 * 2. Extensions → Apps Script. Replace the contents of Code.gs with this file. Save.
 * 3. Deploy → New deployment → type "Web app".
 *      Execute as: Me
 *      Who has access: Anyone
 *    Click Deploy, authorise, and copy the Web app URL (ends in /exec).
 * 4. Put that URL in LB_URL at the top of js/app.js.
 *
 * Scores land in a "Scores" tab. Delete a row there to remove a score.
 * Player sign-ups (name, country, X, email) land in a private "Players" tab.
 * Emails are never returned by the web app.
 *
 * After editing: Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy.
 * That keeps the same URL. Tests: `node --test tests/` from the repo root.
 */

const SHEET_NAME = 'Scores';
const TOP_N = 50;
const TOP_CACHE_SECONDS = 30;
// Most points a team can score: 24 Grands Prix (25 + 18) and 10 Sprints (8 + 7).
const MAX_POINTS = 24 * 43 + 10 * 15;
const HEADERS = ['time', 'name', 'country', 'x', 'board', 'day', 'points', 'position', 'wins', 'podiums', 'team', 'pu', 'drivers'];
const PLAYERS_SHEET = 'Players';
const PLAYER_HEADERS = ['time', 'name', 'country', 'x', 'email'];
const PUS = ['pu-mer', 'pu-fer', 'pu-rbf', 'pu-aud', 'pu-hon'];

function sheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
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
function cleanTeam_(v) { return String(v || '').replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22); }
function cleanCountry_(v) { const c = String(v || '').replace(/[<>"`]/g, '').trim().slice(0, 40); return /^[A-Za-zÀ-ÿ .,&()'’-]{2,40}$/.test(c) ? c : ''; }
function cleanX_(v) { const x = String(v || '').trim().replace(/^@+/, ''); return /^[A-Za-z0-9_]{1,15}$/.test(x) ? x : ''; }
function day_(offset) { return new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10); }

// Rude-word filter (same list as the game). Catches leetspeak, separators and stretched letters.
const VULGAR_WORDS_ = ['fuk', 'fck', 'sht', 'ass', 'cunt', 'cock', 'dick', 'piss', 'prick', 'tit', 'wank', 'bloody'];
const VULGAR_PARTS_ = ['fuck', 'shit', 'bitch', 'bastard', 'pussy', 'asshole', 'motherfuck', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'wanker', 'twat', 'bollocks'];
function isVulgar_(s) {
  if (!s) return false;
  const map = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };
  const t = String(s).toLowerCase().replace(/[013457@$!]/g, c => map[c]);
  if (t.split(/[^a-z]+/).some(w => VULGAR_WORDS_.indexOf(w) > -1)) return true;
  const flat = t.replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
  return VULGAR_PARTS_.some(w => flat.indexOf(w.replace(/(.)\1+/g, '$1')) > -1);
}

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
  if (isVulgar_(name) || isVulgar_(x) || isVulgar_(email)) return json_({ ok: false, error: 'rude words not allowed' });
  const cache = CacheService.getScriptCache();
  const key = 'p:' + name.toLowerCase() + ':' + email.toLowerCase();
  if (cache.get(key)) return json_({ ok: true });
  if (!append_(playersSheet_(), [new Date(), safe_(name), safe_(country), x, safe_(email)])) return json_({ ok: false, error: 'busy' });
  cache.put(key, '1', 60);
  return json_({ ok: true });
}

function rows_() {
  return sheet_().getDataRange().getValues().slice(1)
    .filter(r => r[1] !== '')
    .map(r => ({
      t: new Date(r[0]).getTime(), name: String(r[1]), country: String(r[2] || ''), x: String(r[3] || ''),
      board: String(r[4]), day: String(r[5] || ''), points: Number(r[6]), position: Number(r[7]),
      wins: Number(r[8]), podiums: Number(r[9]), team: String(r[10] || ''), pu: String(r[11] || ''), drivers: String(r[12] || ''),
    }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.t - b.t);
}
function strip_(r) { return { name: r.name, country: r.country, x: r.x, points: r.points, position: r.position, wins: r.wins, podiums: r.podiums, team: r.team, pu: r.pu, drivers: r.drivers }; }
// One line per player: their best result on that board.
function best_(rows) {
  const seen = {};
  return rows.filter(r => { const k = (r.name + '|' + r.country).toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; });
}
function select_(all, board, period, day) {
  const weekAgo = Date.now() - 7 * 864e5;
  return best_(all.filter(r => board === 'daily' ? r.board === 'daily' && r.day === day : r.board === 'season' && (period !== 'week' || r.t >= weekAgo)));
}
function key_(board, period, day) { return board === 'daily' ? 'top:d:' + day : 'top:s:' + (period === 'week' ? 'week' : 'all'); }

// Top 50 for one board, cached briefly so busy moments don't read the whole Sheet on every view.
function top_(board, period, day, all) {
  const cache = CacheService.getScriptCache(), key = key_(board, period, day);
  if (!all) {
    const hit = cache.get(key);
    if (hit) return JSON.parse(hit);
    all = rows_();
  }
  const top = select_(all, board, period, day).slice(0, TOP_N).map(strip_);
  cache.put(key, JSON.stringify(top), TOP_CACHE_SECONDS);
  return top;
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const board = p.board === 'daily' ? 'daily' : 'season';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(p.day || '') ? p.day : day_(0);
  return json_(top_(board, p.period === 'week' ? 'week' : 'all', day));
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad json' }); }
  if (d.type === 'player') return savePlayer_(d);

  // Validate everything; the game can never produce values outside these ranges.
  const name = cleanName_(d.name), country = cleanCountry_(d.country), x = cleanX_(d.x), team = cleanTeam_(d.team);
  const board = d.board === 'daily' ? 'daily' : d.board === 'season' ? 'season' : '';
  const day = board === 'daily' ? String(d.day || '') : '';
  const points = Math.round(Number(d.points)), position = Math.round(Number(d.position));
  const wins = Math.round(Number(d.wins)), podiums = Math.round(Number(d.podiums));
  const pu = String(d.pu || ''), drivers = String(d.drivers || '');

  const valid =
    name.length >= 1 && !isVulgar_(name) && !isVulgar_(team) && board !== '' &&
    (board === 'season' || day === day_(0) || day === day_(-1) || day === day_(1)) &&
    points >= 0 && points <= MAX_POINTS &&
    position >= 1 && position <= 12 &&
    wins >= 0 && wins <= 24 && podiums >= wins && podiums <= 48 &&
    points >= wins * 25 + (podiums - wins) * 15 &&
    (position !== 1 || points > 0) &&
    PUS.indexOf(pu) > -1 &&
    /^[A-Z]{3}\d?,[A-Z]{3}\d?$/.test(drivers);
  if (!valid) return json_({ ok: false, error: 'invalid score' });

  // Light spam protection: the same result from the same name only once per 20 seconds.
  const cache = CacheService.getScriptCache();
  const key = 'n:' + name.toLowerCase() + ':' + board + ':' + points + ':' + wins;
  if (cache.get(key)) return json_({ ok: false, error: 'too fast' });

  const now = new Date();
  if (!append_(sheet_(), [now, safe_(name), safe_(country), x, board, day, points, position, wins, podiums, safe_(team), pu, drivers])) {
    return json_({ ok: false, error: 'busy' });
  }
  cache.put(key, '1', 20);

  const all = rows_();
  const list = select_(all, board, 'all', day || day_(0));
  const rank = list.findIndex(r => r.name === name && r.country === country) + 1;
  const mine = list[rank - 1];
  return json_({ ok: true, rank: rank || null, best: mine ? mine.points : null, top: top_(board, 'all', day || day_(0), all) });
}
