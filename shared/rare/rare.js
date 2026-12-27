// Page of the rare-answer games. Each game's index.html sets window.GAME (words and units) and loads data.js, scene.js and core.js first.
import { showEndAd, clearEndAd } from '/shared/end-ad.js';
const R = window.Rare, D = window.RARE, G = window.GAME, ix = R.index(D);
const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get(k) { try { return JSON.parse(localStorage.getItem(G.id + '-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(G.id + '-' + k, JSON.stringify(v)); } catch { /* private window: play on without saving */ } } };
const tell = (n, more) => { try { window.gtag('event', `${G.id.replace(/-/g, '_')}_${n}`, more || {}); } catch { /* no analytics */ } };
const far = (p) => (p * G.per).toLocaleString('en-GB') + ' m', who = (i) => D.people[i][0];
const icon = { back: '<path d="M15 5l-7 7 7 7"/>', sound: '<path d="M4 9.500v5h4l5 4v-13l-5 4z"/><path class="on" d="M16.500 9a4.500 4.500 0 0 1 0 6"/><path class="off" d="M16.500 9.500l5 5m0-5l-5 5"/>' };

document.body.insertAdjacentHTML('beforeend', `
<div id="game" hidden><canvas id="view" aria-hidden="true"></canvas><section id="top">
  <header id="bar"><button class="ico" id="quit" aria-label="Back to the menu"><svg viewBox="0 0 24 24">${icon.back}</svg></button>
    <div id="tally"><span id="num"></span><b id="dist"></b><span id="lives" role="img"></span></div>
    <button class="ico" id="sound" aria-label="Sound"><svg viewBox="0 0 24 24">${icon.sound}</svg></button></header>
  <div id="ask"><p id="q" aria-live="polite"></p><div id="time"><i></i></div>
    <form id="form"><input id="say" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" aria-label="Your answer"><button class="btn go">${G.go}</button></form><p id="note" aria-live="polite"></p></div>
  <div id="got" hidden aria-live="polite"></div></section></div>
<div id="end" hidden><div class="sheet" role="dialog" aria-labelledby="eh"><h2 id="eh"></h2><p class="big" id="et"></p><p class="sum" id="es"></p>
  <button class="btn go" id="share">Share result</button><div class="two"><button class="btn" id="again">Practice</button><button class="btn dark" id="home">Menu</button></div><ul id="rows"></ul></div></div>
<dialog id="rules" aria-labelledby="rt"><h2 id="rt">How to play</h2><p>${G.intro}</p><ol>
  <li><b>Seven prompts, one answer each.</b> The clock starts at 15 seconds and loses one every prompt. The last gives you nine.</li>
  <li><b>The less known the answer, the more it's worth.</b> One answer per prompt is worth 100.</li>
  <li><b>A wrong answer costs three seconds and a strike.</b> So does running out of time. Three strikes and you're out.</li>
  <li><b>Surnames are enough.</b> A shared surname counts as the best known player with it. One slipped letter is forgiven in longer names.</li>
  <li><b>No name twice</b> in the same game.</li></ol>
  <div id="tiers">${R.POINTS.map((p, i) => `<div class="t${i}"><i>${p}</i>${G.tiers[i]}</div>`).join('')}</div><p class="fine">${G.source}</p><button class="btn go" id="rulesOk">Got it</button></dialog>`);

// ---------- Sound ----------
let ac, mute = store.get('mute') === true;
function beep(f, len = 0.12, type = 'triangle', vol = 0.12, to = f, wait = 0) {
  if (mute) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
  } catch { /* no sound here */ }
}
const setMute = () => { $('sound').classList.toggle('mute', mute); $('sound').setAttribute('aria-pressed', mute); };
$('sound').onclick = () => { mute = !mute; store.set('mute', mute); setMute(); }; setMute();

// ---------- Scene ----------
const cv = $('view'), cx = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let pos = 0, from = 0, goal = 0, moved = 0, raf = 0;
function frame(now) {
  raf = requestAnimationFrame(frame);
  const k = Math.min(1, (now - moved) / G.move), e = calm ? 1 : k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; pos = from + (goal - from) * e;
  const dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
  window.SCENE.draw(cx, w, h, { pos, top: $('top').offsetHeight, now: calm ? 0 : now, fly: k < 1 && goal !== from ? k : 0 });
  tick(now);
}
function travel(p, jump) { from = jump ? p : pos; goal = p; moved = performance.now() + (jump ? -1e6 : 250); if (jump) pos = p; }

// ---------- A game ----------
let S = null, ends = 0, live = false, lastBeep = 0;
const total = (s) => s.res.reduce((a, r) => a + r.p, 0);
const save = () => { if (S.kind === 'daily') store.set('daily', { day: S.day, res: S.res, strikes: S.strikes, live, over: S.over }); };
function begin(kind, seed, beat) {
  const day = R.day(), old = kind === 'daily' ? store.get('daily') : null;
  if (old && old.day === day && old.over) { S = { kind, day, set: R.daily(D, day), ...old }; open(); travel(total(S), true); return finish(true); }
  S = { kind, day, seed, beat, set: kind === 'daily' ? R.daily(D, day) : R.pick(D, seed), res: [], strikes: 0, over: false };
  if (old && old.day === day) {
    S.res = old.res; S.strikes = old.strikes;
    if (old.live) { S.res.push({ p: 0, a: null }); S.strikes++; } // the prompt was already seen
  } else tell('start', { mode: kind });
  open(); travel(total(S), true); if (S.strikes >= R.STRIKES || S.res.length >= R.PROMPTS) return finish(); next();
}
function open() { clearEndAd(); $('menu').hidden = true; $('end').hidden = true; $('game').hidden = false; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); hud(); }
function hud() {
  $('num').textContent = `${Math.max(1, S.res.length + (live ? 1 : 0))}/${R.PROMPTS}`; $('dist').textContent = far(total(S));
  const left = Math.max(0, R.STRIKES - S.strikes); $('lives').innerHTML = [0, 1, 2].map((i) => `<i class="${i < left ? '' : 'gone'}"></i>`).join(''); $('lives').setAttribute('aria-label', `${left} of 3 strikes left`);
}
const prompt = () => D.prompts[S.set[S.res.length]];
function next() {
  const p = prompt(); $('got').hidden = true; $('ask').hidden = false; $('q').textContent = p[1]; $('say').value = ''; $('say').placeholder = G.hint(p[0]);
  note(`${p[2].length} right answers`); live = true; save(); hud(); $('say').focus(); ends = performance.now() + R.CLOCK[S.res.length] * 1000; lastBeep = 0;
}
function note(t, bad) { $('note').textContent = t; $('note').className = bad ? 'bad' : ''; }
function tick(now) {
  if (!live) return;
  const left = (ends - now) / 1000, all = R.CLOCK[S.res.length]; $('time').firstChild.style.transform = `scaleX(${Math.max(0, left / all)})`; $('time').classList.toggle('low', left < 4);
  if (left < 4 && left > 0 && Math.ceil(left) !== lastBeep) { lastBeep = Math.ceil(left); beep(880, 0.06, 'square', 0.05); }
  if (left <= 0) { S.strikes++; land(null); }
}
$('form').onsubmit = (e) => {
  e.preventDefault(); if (!live) return;
  const text = $('say').value.trim(); if (!text) return;
  if (performance.now() >= ends) return;
  const p = prompt(), a = R.find(ix, p[2], text);
  if (a >= 0 && S.res.some((r) => r.a === a)) { note(`You've already used ${who(a)}.`, true); $('say').select(); return; }
  if (a >= 0) return land(a);
  S.strikes++; ends -= R.PENALTY * 1000; beep(190, 0.22, 'sawtooth', 0.09, 90); $('ask').classList.remove('bad'); void $('ask').offsetWidth; $('ask').classList.add('bad'); $('say').value = ''; $('say').focus();
  note(`Not ${text.slice(0, 30)}. Three seconds gone.`, true); save(); hud(); if (S.strikes >= R.STRIKES) land(null);
};
function land(a) {
  const p = prompt(), t = a === null ? -1 : R.tier(p, a), pts = t < 0 ? 0 : R.POINTS[t], g = R.gem(p); live = false; S.res.push({ p: pts, a, t });
  const out = S.strikes >= R.STRIKES, done = out || S.res.length >= R.PROMPTS; if (done) S.over = true; save();
  const rare = p[2].slice(-9).filter((x) => x !== g && x !== a).slice(-3).map(who), first = who(p[2][0]);
  $('got').innerHTML = `<div class="hit ${t < 0 ? 'tx' : 't' + t}"><span class="pts">${pts ? '+' + pts * G.per : 0}</span><div><b>${a === null ? (out ? "You're out" : "Time's up") : esc(who(a))}</b><span>${a === null ? (out ? 'Three strikes' : 'That is a strike') : G.tiers[t]}</span></div></div>
    <p>${a === g ? 'You found the 100-point answer.' : `The 100-point answer was <b>${esc(who(g))}</b>.`} ${rare.length ? `Also worth a lot: ${esc(rare.join(', '))}. ` : ''}${a === p[2][0] ? 'Yours was the best known of the lot.' : `The best known was ${esc(first)}.`}</p>
    <button class="btn go" id="next">${done ? 'See the result' : `Next: ${R.CLOCK[S.res.length]} seconds`}</button>`;
  $('ask').hidden = true; $('got').hidden = false; $('next').onclick = () => (done ? finish() : next()); hud(); travel(total(S));
  if (!matchMedia('(pointer:coarse)').matches) $('next').focus({ preventScroll: true });
  if (t < 0) beep(220, 0.4, 'sawtooth', 0.08, 70); else for (let i = 0; i <= t; i++) beep(330 * Math.pow(1.19, i), 0.16, 'triangle', 0.12, 330 * Math.pow(1.19, i), i * 0.08);
}

// ---------- Result ----------
function finish(seen) {
  live = false; S.over = true; save(); const n = total(S), best = store.get('best') || 0, out = S.strikes >= R.STRIKES;
  if (!seen) {
    tell('end', { mode: S.kind, score: n }); if (n > best) store.set('best', n);
    if (S.kind === 'daily') { const st = store.get('streak') || { d: 0, n: 0 }; if (st.d !== S.day) store.set('streak', { d: S.day, n: st.d === S.day - 1 ? st.n + 1 : 1 }); }
  }
  $('eh').textContent = S.kind === 'daily' ? `Daily ${S.day}` : S.beat === undefined ? 'Practice' : n > S.beat ? 'You beat your friend' : n === S.beat ? 'Level with your friend' : 'Your friend stays ahead';
  $('et').textContent = far(n);
  $('es').textContent = [out ? `Out after ${S.res.length} of 7.` : G.verdict(n), S.beat === undefined ? '' : `They made ${far(S.beat)}.`, !seen && n > best && best ? `Your best yet.` : '', S.kind === 'daily' ? 'A new set at midnight UTC.' : ''].filter(Boolean).join(' ');
  $('rows').innerHTML = S.set.map((i, k) => { const p = D.prompts[i], r = S.res[k], g = R.gem(p); if (!r) return ''; const t = r.a === null ? -1 : R.tier(p, r.a);
    return `<li class="${t < 0 ? 'tx' : 't' + t}"><em>${r.p}</em><div><b>${r.a === null ? 'No answer' : esc(who(r.a))}</b><span>${esc(p[1])}${r.a === g ? '' : `. For 100: ${esc(who(g))}`}</span></div></li>`; }).join('');
  $('got').hidden = true; $('ask').hidden = true; $('end').hidden = false; $('end').querySelector('.sheet').scrollTop = 0; showEndAd($('end'));
}
$('share').onclick = async () => {
  const n = total(S), box = ['⬛', '⬜', '🟦', '🟪', '🟧', '🟨'], url = `https://games.thesportzine.com/${G.id}/` + (S.kind === 'daily' ? '' : `#set-${S.seed}-${n}`);
  const text = `${G.name} ${S.kind === 'daily' ? 'daily ' + S.day : 'practice'}: ${far(n)}\n${Array.from({ length: 7 }, (_, i) => { const r = S.res[i]; return !r || r.a === null ? '🟥' : box[R.POINTS.indexOf(r.p)]; }).join('')}\n${S.kind === 'daily' ? 'Can you beat it?' : 'Same seven prompts. Beat it.'}`;
  tell('share');
  try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(text + '\n' + url); $('share').textContent = 'Copied'; setTimeout(() => { $('share').textContent = 'Share result'; }, 1600); } } catch { /* closed the share sheet */ }
};

// ---------- Menu ----------
function menu() {
  live = false; clearEndAd(); cancelAnimationFrame(raf); $('game').hidden = true; $('end').hidden = true; $('menu').hidden = false;
  const day = R.day(), d = store.get('daily'), mine = d && d.day === day, best = store.get('best'), st = store.get('streak');
  $('daily').innerHTML = `Daily ${day}<small>${mine && d.over ? `You made ${far(total(d))}. See the answers` : mine ? 'Carry on where you left off' : 'Same seven for everyone, one go'}</small>`;
  $('record').textContent = [best ? `Best: ${far(best)}` : '', st && st.d >= day - 1 && st.n > 1 ? `${st.n} days in a row` : ''].filter(Boolean).join('. ');
}
const fresh = () => Math.random().toString(36).slice(2, 8), challenge = () => { const m = location.hash.match(/^#set-([a-z0-9]{1,12})-(\d{1,3})$/); return m && { seed: m[1], beat: Math.min(700, +m[2]) }; };
$('daily').onclick = () => begin('daily'); $('play').onclick = () => begin('practice', fresh());
$('again').onclick = () => begin('practice', fresh()); $('home').onclick = menu; $('quit').onclick = () => { if (S && live) { S.strikes++; S.res.push({ p: 0, a: null }); live = false; if (S.strikes >= R.STRIKES || S.res.length >= 7) S.over = true; save(); } menu(); };
$('how').onclick = () => $('rules').showModal(); $('rulesOk').onclick = () => $('rules').close();
function invite() { const c = challenge(); $('friend').hidden = !c; if (c) { $('friend').innerHTML = `Play your friend's set<small>They made ${far(c.beat)}</small>`; $('friend').onclick = () => begin('practice', c.seed, c.beat); } }
addEventListener('hashchange', () => { invite(); menu(); });
document.fonts.load('600 20px Azetica').catch(() => {}); invite(); menu();
