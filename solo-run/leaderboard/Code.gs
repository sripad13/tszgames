/**
 * Solo Run: creator boards (Google Apps Script). Followers of one creator share a board for today's run.
 *
 * Setup: new Google Sheet, Extensions → Apps Script, paste this file, Deploy → New deployment → Web app
 * (Execute as: Me, access: Anyone). Copy the /exec address into LB_URL in index.html.
 * Scores land in a "Scores" tab. Delete a row there to remove a score. Scores come from players' browsers,
 * so check a winning score by hand before you hand out a prize.
 */
const HEADERS = ['time', 'day', 'board', 'name', 'score', 'metres', 'goals'];
const BAD = ['fuck', 'shit', 'cunt', 'bitch', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'wanker', 'pussy', 'dick', 'rape'];

function sheet_() { const ss = SpreadsheetApp.getActive(); let sh = ss.getSheetByName('Scores'); if (!sh) { sh = ss.insertSheet('Scores'); sh.appendRow(HEADERS); sh.setFrozenRows(1); } return sh; }
function word_(v, n) { const s = String(v || '').replace(/[^a-z0-9]/gi, '').slice(0, n); return BAD.some(b => s.toLowerCase().indexOf(b) > -1) ? '' : s; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function day_() { return Math.floor(Date.now() / 864e5); }

function top_(rows, day, board) { // best score per name
  const best = {};
  rows.forEach(r => { if (Number(r[1]) === day && String(r[2]) === board) { const n = String(r[3]), k = n.toLowerCase(), s = Number(r[4]); if (!best[k] || s > best[k].score) best[k] = { name: n, score: s, goals: Number(r[6]) }; } });
  return Object.keys(best).map(k => best[k]).sort((a, b) => b.score - a.score).slice(0, 25);
}
function doGet(e) {
  const board = word_(e.parameter.board, 16).toLowerCase(); if (!board) return json_({ ok: false, error: 'board' });
  const sh = sheet_(), last = sh.getLastRow(), n = Math.min(5000, last - 1);
  return json_({ ok: true, day: day_(), top: n > 0 ? top_(sh.getRange(last - n + 1, 1, n, HEADERS.length).getValues(), day_(), board) : [] });
}
function doPost(e) {
  let d; try { d = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'json' }); }
  const board = word_(d.board, 16).toLowerCase(), name = word_(d.name, 12), score = Math.floor(d.score), m = Math.floor(d.metres), g = Math.floor(d.goals);
  if (!board || !name) return json_({ ok: false, error: 'name' });
  if (Math.abs(d.day - day_()) > 1 || !(m >= 0 && m < 5000) || g !== Math.floor((m + 4) / 105) || !(score >= m && score <= m + g * 100 + Math.ceil(m / 11 + 4) * 150)) return json_({ ok: false, error: 'score' });
  const lock = LockService.getScriptLock(); if (!lock.tryLock(8000)) return json_({ ok: false, error: 'busy' });
  try { sheet_().appendRow([new Date(), Math.floor(d.day), board, "'" + name, score, m, g]); } finally { lock.releaseLock(); }
  return json_({ ok: true });
}
