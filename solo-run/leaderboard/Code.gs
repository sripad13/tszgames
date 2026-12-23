/**
 * Solo Run: sign-ups, daily / weekly / monthly leaderboards and the monthly lucky draw (Google Apps Script).
 *
 * Setup:
 * 1. New Google Sheet (e.g. "Solo Run"). Extensions → Apps Script. Replace Code.gs with this file. Save.
 * 2. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the address ending in /exec.
 * 3. Put that address in LB_URL in solo-run/index.html.
 * After editing: Deploy → Manage deployments → Edit → Version: New version. That keeps the same address.
 *
 * Tabs: Scores (delete a row to remove a score), Players (private: sign-ups and newsletter emails),
 * Entries (private: people who joined the lucky draw), and one "Draw YYYY-MM" tab per month.
 * Emails and Instagram names are never sent back by the web app.
 *
 * Every day has its own pitch. Daily = best run of the day. Weekly (Monday to Sunday) and monthly = the best run of
 * each day added up. Days are UTC, as in the game. Three ranked runs per player per day.
 *
 * Lucky draw, once a month is over: Lucky draw menu → Prepare last month. That lists everyone who joined and
 * finished in the top 10 of that month or of a week ending in it. Check by hand that each one follows @TheSportzine
 * on X and Instagram, open their run link to look for fake scores, and type yes in the three yellow columns.
 * Then Lucky draw → Pick the winner. The pick is random among the rows with three yeses.
 */
const TRIES = 3, TOP_SHOWN = 50, TOP_DRAW = 10, SITE = 'https://games.thesportzine.com/solo-run/';
const TABS = {
  Scores: ['time', 'day', 'player id', 'name', 'country', 'x', 'creator board', 'score', 'metres', 'goals', 'run'],
  Players: ['time', 'player id', 'name', 'country', 'x', 'newsletter email'],
  Entries: ['time', 'player id', 'name', 'country', 'x', 'instagram', 'contact email'],
};
const DRAW = ['player id', 'name', 'country', 'x', 'instagram', 'contact email', 'top 10 in', 'best run', 'follows on X?', 'follows on Instagram?', 'scores look real?', 'winner'];

function onOpen() { SpreadsheetApp.getUi().createMenu('Lucky draw').addItem('Prepare last month', 'prepareDraw').addItem('Pick the winner', 'pickWinner').addToUi(); }

/* ───────── cleaning ───────── */
const VULGAR_WORDS_ = ['fuk', 'fck', 'sht', 'ass', 'cunt', 'cock', 'dick', 'piss', 'prick', 'tit', 'wank', 'bloody'];
const VULGAR_PARTS_ = ['fuck', 'shit', 'bitch', 'bastard', 'pussy', 'asshole', 'motherfuck', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'wanker', 'twat', 'bollocks'];
function isVulgar_(s) {
  if (!s) return false; const map = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' }, t = String(s).toLowerCase().replace(/[013457@$!]/g, c => map[c]);
  if (t.split(/[^a-z]+/).some(w => VULGAR_WORDS_.indexOf(w) > -1)) return true;
  const flat = t.replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1'); return VULGAR_PARTS_.some(w => flat.indexOf(w.replace(/(.)\1+/g, '$1')) > -1);
}
function safe_(v) { return /^[=+\-@]/.test(v) ? "'" + v : v; } // Sheets would run these as formulas
function name_(v) { return String(v || '').replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20); }
function country_(v) { const c = String(v || '').trim().slice(0, 40); return /^[A-Za-zÀ-ÿ .,&()'’-]{2,40}$/.test(c) ? c : ''; }
function x_(v) { const s = String(v || '').trim().replace(/^@+/, ''); return /^[A-Za-z0-9_]{1,15}$/.test(s) ? s : ''; }
function insta_(v) { const s = String(v || '').trim().replace(/^@+/, ''); return /^[A-Za-z0-9_.]{1,30}$/.test(s) ? s : ''; }
function email_(v) { const s = String(v || '').trim().slice(0, 80); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s : ''; }
function uid_(v) { return /^[a-z0-9]{16}$/.test(v || '') ? v : ''; }
function crew_(v) { return String(v || '').replace(/[^a-z0-9]/gi, '').slice(0, 16).toLowerCase(); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ───────── sheet ───────── */
function tab_(name, head) { const ss = SpreadsheetApp.getActive(); let sh = ss.getSheetByName(name); if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head || TABS[name]); sh.setFrozenRows(1); } return sh; }
function read_(name, most) { const sh = tab_(name), last = sh.getLastRow(), n = Math.min(most || 30000, last - 1); return n > 0 ? sh.getRange(last - n + 1, 1, n, TABS[name].length).getValues() : []; }
function scores_() { return read_('Scores').map(r => ({ t: new Date(r[0]).getTime(), day: Number(r[1]), uid: String(r[2]), name: String(r[3]), country: String(r[4]), x: String(r[5]), crew: String(r[6]), score: Number(r[7]), run: String(r[10]) })); }
function locked_(fn) { const l = LockService.getScriptLock(); if (!l.tryLock(8000)) return json_({ ok: false, error: 'busy' }); try { return fn(); } finally { l.releaseLock(); } }

/* ───────── periods, as day numbers since 1 January 1970 ───────── */
function today_() { return Math.floor(Date.now() / 864e5); }
function monday_(day) { return day - ((day + 3) % 7); }
function month_(y, m) { return [Date.UTC(y, m, 1) / 864e5, Date.UTC(y, m + 1, 1) / 864e5 - 1]; } // m from 0
function range_(period, day) { if (period === 'week') return [monday_(day), monday_(day) + 6]; if (period === 'month') { const d = new Date(day * 864e5); return month_(d.getUTCFullYear(), d.getUTCMonth()); } return [day, day]; }

// best run of each day, added up per player; earlier finish wins a tie
function rank_(rows, range, crew) {
  const who = {};
  rows.forEach(r => { if (r.day < range[0] || r.day > range[1] || (crew && r.crew !== crew)) return; const p = who[r.uid] = who[r.uid] || { uid: r.uid, days: {}, t: 0, top: r }; p.name = r.name; p.country = r.country; p.x = r.x; if (r.score > (p.days[r.day] || -1)) { p.days[r.day] = r.score; p.t = Math.max(p.t, r.t); } if (r.score > p.top.score) p.top = r; });
  return Object.keys(who).map(k => { const p = who[k]; p.score = Object.keys(p.days).reduce((a, d) => a + p.days[d], 0); return p; }).sort((a, b) => b.score - a.score || a.t - b.t);
}

function doGet(e) {
  const p = (e && e.parameter) || {}, period = ['week', 'month'].indexOf(p.period) > -1 ? p.period : 'day', crew = crew_(p.crew), me = uid_(p.me), day = today_();
  const cache = CacheService.getScriptCache(), key = ['top', period, crew, day].join(':'); let top = JSON.parse(cache.get(key) || 'null');
  if (!top) { top = rank_(scores_(), range_(period, day), crew).slice(0, TOP_SHOWN).map(r => ({ u: r.uid, name: r.name, country: r.country, x: r.x, score: r.score })); cache.put(key, JSON.stringify(top), 30); }
  return json_({ ok: true, period: period, top: top.map(r => ({ name: r.name, country: r.country, x: r.x, score: r.score, me: !!me && r.u === me })) });
}

function doPost(e) {
  let d; try { d = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'json' }); }
  const uid = uid_(d.uid), name = name_(d.name), country = country_(d.country), x = x_(d.x);
  if (!uid || !name || !country) return json_({ ok: false, error: 'player' });
  if (isVulgar_(name) || isVulgar_(x)) return json_({ ok: false, error: 'rude' });
  if (d.type === 'player') return locked_(() => { tab_('Players').appendRow([new Date(), uid, safe_(name), safe_(country), x, safe_(email_(d.email))]); return json_({ ok: true }); });
  if (d.type === 'entry') { const ig = insta_(d.instagram), mail = email_(d.email); if (!x || !ig || !mail || d.agreed !== true) return json_({ ok: false, error: 'entry' }); return locked_(() => { tab_('Entries').appendRow([new Date(), uid, safe_(name), safe_(country), x, ig, safe_(mail)]); return json_({ ok: true }); }); }

  const day = Math.floor(d.day), score = Math.floor(d.score), m = Math.floor(d.metres), g = Math.floor(d.goals), run = String(d.run || ''), now = today_();
  const fits = m >= 0 && m < 5000 && g === Math.floor((m + 4) / 105) && score >= m + g * 100 && score <= m + g * 100 + Math.ceil(m / 11 + 4) * 150;
  if (!(day === now || day === now - 1) || !fits || !/^run-[a-z0-9-]{10,460}$/.test(run)) return json_({ ok: false, error: 'score' });
  return locked_(() => {
    const rows = scores_(), mine = rows.filter(r => r.uid === uid && r.day === day);
    if (!mine.some(r => r.run === run)) { // a repeat of a run we already have is a retry after a lost answer
      if (mine.length >= TRIES) return json_({ ok: false, error: 'limit' });
      const row = [new Date(), day, uid, safe_(name), safe_(country), x, crew_(d.crew), score, m, g, run]; tab_('Scores').appendRow(row);
      rows.push({ t: Date.now(), day: day, uid: uid, name: name, country: country, x: x, crew: crew_(d.crew), score: score, run: run });
    }
    const at = {}; ['day', 'week', 'month'].forEach(k => { at[k] = rank_(rows, range_(k, day)).findIndex(r => r.uid === uid) + 1; });
    return json_({ ok: true, rank: at });
  });
}

/* ───────── lucky draw ───────── */
function eligible_(y, m) {
  const rows = scores_(), r = month_(y, m), why = {}, note = (range, label) => rank_(rows, range).slice(0, TOP_DRAW).forEach((p, i) => { (why[p.uid] = why[p.uid] || { list: [], run: p.top.run }).list.push(label + ' #' + (i + 1)); });
  note(r, 'Month'); for (let sun = monday_(r[0]) + 6; sun <= r[1]; sun += 7) note([sun - 6, sun], 'Week to ' + new Date(sun * 864e5).toISOString().slice(0, 10));
  const entry = {}; read_('Entries').forEach(q => { if (Math.floor(new Date(q[0]).getTime() / 864e5) <= r[1] + 3) entry[String(q[1])] = q; }); // joining stays open three days after the month
  return Object.keys(why).filter(u => entry[u]).map(u => { const q = entry[u]; return [u, q[2], q[3], q[4], q[5], q[6], why[u].list.join(', '), SITE + '#' + why[u].run]; });
}
function last_() { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)); }
function drawName_(d) { return 'Draw ' + d.toISOString().slice(0, 7); }
function prepareDraw() {
  const d = last_(), name = drawName_(d), ui = SpreadsheetApp.getUi(); if (SpreadsheetApp.getActive().getSheetByName(name)) return ui.alert(name + ' is already there. Delete that tab first to build it again.');
  const list = eligible_(d.getUTCFullYear(), d.getUTCMonth()), sh = tab_(name, DRAW); list.forEach(r => sh.appendRow(r.map(v => safe_(String(v))).concat(['', '', '', '']))); if (list.length) sh.getRange(2, 9, list.length, 3).setBackground('#fff2a8');
  ui.alert(list.length + ' eligible. Type yes in the yellow columns once you have checked each one, then choose Pick the winner.');
}
function pickWinner() {
  const sh = SpreadsheetApp.getActive().getSheetByName(drawName_(last_())), ui = SpreadsheetApp.getUi(); if (!sh) return ui.alert('Choose Prepare last month first.');
  const v = sh.getDataRange().getValues(), done = v.slice(1).find(r => String(r[11]) !== ''); if (done) return ui.alert('Already drawn: ' + done[1] + '.');
  const ok = []; v.forEach((r, i) => { if (i && [8, 9, 10].every(c => /^y(es)?$/i.test(String(r[c]).trim()))) ok.push(i); }); if (!ok.length) return ui.alert('No row has three yeses yet.');
  const i = ok[Math.floor(Math.random() * ok.length)]; sh.getRange(i + 1, 12).setValue('Winner, drawn ' + new Date().toISOString() + ' from ' + ok.length); ui.alert('Winner: ' + v[i][1] + ' (' + v[i][5] + ')');
}
