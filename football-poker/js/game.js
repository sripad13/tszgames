// Football Poker: the page. Runs the match, draws the cards and remembers results on the device.
(function () {
  const E = window.Engine, P = window.Pitch, $ = (id) => document.getElementById(id);
  const LAUNCH = Date.UTC(2026, 11, 24), LINK = 'https://games.thesportzine.com/football-poker/';
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const NAME = { rookie: 'Rookie', pro: 'Pro', legend: 'Legend' };
  const day = () => Math.max(1, Math.floor((Date.now() - LAUNCH) / 86400000) + 1);
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('fp-' + k)); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { v === null ? localStorage.removeItem('fp-' + k) : localStorage.setItem('fp-' + k, JSON.stringify(v)); } catch (e) { /* private mode: play without saving */ } },
  };
  const track = (name, data) => { try { window.gtag && window.gtag('event', name, data); } catch (e) { /* no analytics */ } };

  /* ---------- Cards: each one is a squad shirt, with the rank as its number ---------- */
  const SUIT = [
    { n: 'spades', c: '#171b26', p: 'M50 8c14 18 34 28 34 48a18 18 0 0 1-29 14c1 9 4 15 9 20H36c5-5 8-11 9-20a18 18 0 0 1-29-14C16 36 36 26 50 8z', kit: '<path d="M38 20v90M50 20v90M62 20v90" stroke="#fff" stroke-opacity=".2" stroke-width="5"/>' },
    { n: 'hearts', c: '#d6202b', p: 'M50 90C20 66 10 52 10 35a20 20 0 0 1 40-6 20 20 0 0 1 40 6c0 17-10 31-40 55z', kit: '<path d="M10 58h80M10 78h80M10 98h80" stroke="#fff" stroke-opacity=".22" stroke-width="8"/>' },
    { n: 'diamonds', c: '#1a5fe0', p: 'M50 6l32 44-32 44L18 50z', kit: '<path d="M22 34L82 108" stroke="#fff" stroke-opacity=".25" stroke-width="16"/>' },
    { n: 'clubs', c: '#0a7a3c', p: 'M50 8a20 20 0 0 1 17 31 20 20 0 1 1-12 31c1 9 4 15 9 20H36c5-5 8-11 9-20a20 20 0 1 1-12-31A20 20 0 0 1 50 8z', kit: '<path d="M50 20h40v95H50z" fill="#fff" fill-opacity=".17"/>' },
  ];
  const SHIRT = 'M34 36q16 12 32 0l14 5 14 21-14 10-5-6v44H25V66l-5 6L6 62l14-21z';
  let uid = 0;
  function face(c) {
    const s = SUIT[c & 3], r = E.RANKS[c >> 2], id = 'k' + uid++;
    return `<svg viewBox="0 0 100 140" aria-hidden="true"><path transform="translate(7 6) scale(.27)" d="${s.p}" fill="${s.c}"/><path transform="translate(93 134) rotate(180) scale(.27)" d="${s.p}" fill="${s.c}"/><g transform="translate(0 -1)"><clipPath id="${id}"><path d="${SHIRT}"/></clipPath><path d="${SHIRT}" fill="${s.c}"/><g clip-path="url(#${id})" fill="none">${s.kit}</g><text x="50" y="91" text-anchor="middle" font-family="Newzine,Arial Narrow,sans-serif" font-weight="600" font-size="${r === '10' ? 45 : 50}" fill="#fff" letter-spacing="-1">${r}</text></g></svg>`;
  }
  const BACK = '<svg viewBox="0 0 100 140" aria-hidden="true"><rect x="6" y="6" width="88" height="128" rx="8" fill="#0d1017"/><path d="M6 40L94 14v24L6 64zM6 100l88-26v24L6 124z" fill="#ff5a14"/><circle cx="50" cy="70" r="21" fill="#fff"/><path d="M50 60l9.500 7-3.600 11H44.100L40.500 67z" fill="#0d1017"/><path d="M50 60V50M59.500 67l9-3M56 78l6 8M44 78l-6 8M40.500 67l-9-3" stroke="#0d1017" stroke-width="2.500"/></svg>';
  const says = (c) => ({ J: 'jack', Q: 'queen', K: 'king', A: 'ace' }[E.RANKS[c >> 2]] || E.RANKS[c >> 2]) + ' of ' + SUIT[c & 3].n;
  function card(c, cls, tag) {
    const d = document.createElement(tag || 'div'); d.className = 'card ' + (cls || '');
    if (c === null) { d.classList.add('slot'); return d; }
    if (c === 'back') { d.innerHTML = BACK; d.setAttribute('aria-label', 'Face-down card'); } else { d.innerHTML = face(c); d.dataset.c = c; d.setAttribute('aria-label', says(c)); }
    if (!tag) d.setAttribute('role', 'img');
    return d;
  }

  /* ---------- Sound, made in the browser ---------- */
  let ac = null, mute = store.get('mute', false);
  function audio() { if (mute) return null; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (e) { return null; } }
  function tone(type, f1, f2, len, vol, when) {
    const a = audio(); if (!a) return; const t = a.currentTime + (when || 0), o = a.createOscillator(), v = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(v).connect(a.destination); o.start(t); o.stop(t + len);
  }
  function noise(freq, len, vol, rise) {
    const a = audio(); if (!a) return; const b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain(), t = a.currentTime;
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .7;
    v.gain.setValueAtTime(.001, t); v.gain.linearRampToValueAtTime(vol, t + rise); v.gain.exponentialRampToValueAtTime(.001, t + len);
    s.connect(f).connect(v).connect(a.destination); s.start();
  }
  const snd = {
    card: () => noise(2600, .07, .22, .005), tap: () => tone('triangle', 240, 150, .07, .16), kick: () => tone('sine', 170, 50, .16, .5),
    whistle(n) { for (let i = 0; i < (n || 1); i++) for (let k = 0; k < 6; k++) tone('square', 2350 + (k % 2) * 130, 2350, .06, .035, i * .42 + k * .05); },
    roar: () => noise(750, 2.600, .5, .25), groan: () => noise(300, 1.300, .35, .2),
  };

  /* ---------- State ---------- */
  let s = null, run = 0, subbing = false, level = store.get('level', 'rookie');
  const wait = (ms) => new Promise((r) => setTimeout(r, still ? Math.min(ms, 500) : ms));
  const rival = () => NAME[s.level];
  const save = () => s && store.set(s.daily ? 'daily' : 'match', s);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function bar() {
    $('s0').textContent = s.score[0]; $('s1').textContent = s.score[1]; $('them').textContent = rival();
    $('clock').textContent = s.hand ? E.minute(s) + "'" : "0'";
  }
  const msg = (t) => { $('msg').textContent = t; };
  function say(t) { const e = $('say'); if (t) e.textContent = t; e.classList.toggle('on', !!t); }
  function shout(big, small, cls) { $('shout').className = cls || ''; $('shout').innerHTML = big ? `<b>${big}</b>${small ? `<i>${small}</i>` : ''}` : ''; }
  function stakes() {
    const live = s.phase === 'act' || s.phase === 'runout', top = live ? Math.max(...s.stake) : 0;
    $('stake').textContent = live ? (s.stake[0] === s.stake[1] ? `${top} yards at stake` : `You ${s.stake[0]}, ${rival()} ${s.stake[1]}`) : '';
    return P.stake(top);
  }
  function put(where, list) { const h = $(where).querySelector('.hand'); h.replaceChildren(...list); }
  function mine(cls) {
    put('mine', s.holes[0].map((c, i) => {
      const d = card(c, subbing ? 'pick' : cls || '', subbing ? 'button' : ''); d.style.animationDelay = cls === 'in' ? i * .12 + 's' : '';
      if (subbing) { d.setAttribute('aria-label', 'Take off the ' + says(c)); d.onclick = () => decide({ t: 'sub', i }); }
      return d;
    }));
  }
  function board(fresh) {
    const n = s.board.length;
    put('mid', [0, 1, 2, 3, 4].map((i) => { const d = card(i < n ? s.board[i] : null, i < n && i >= n - (fresh || 0) ? 'in' : ''); d.style.animationDelay = Math.max(0, i - (n - (fresh || 0))) * .1 + 's'; return d; }));
  }
  function have() {
    if (!s.holes || s.phase === 'ready') { $('have').textContent = ''; return; }
    let t = s.board.length ? 'You have ' + E.describe([...s.holes[0], ...s.board]) : '';
    if (s.level === 'rookie') t += (t ? ', about ' : 'About ') + Math.round(E.chance(s.holes[0], s.board, 700, E.rng(s.seed + s.hand + ':' + s.steps), 1) * 20) * 5 + '% to win';
    $('have').textContent = t;
  }
  function buttons(list) {
    $('acts').replaceChildren(...list.map((b) => {
      const e = document.createElement('button'); e.className = b.cls || ''; e.innerHTML = b.label + (b.sub ? `<small>${b.sub}</small>` : ''); e.disabled = !!b.off; e.onclick = () => { snd.tap(); b.go(); }; if (b.id) e.id = b.id; return e;
    }));
  }

  /* ---------- Your move ---------- */
  let decide = () => {};
  function ask() {
    return new Promise((done) => {
      decide = (a) => { subbing = false; decide = () => {}; buttons([]); done(a); };
      menu();
    });
  }
  function menu() {
    const o = E.options(s, 0), near = s.ball >= 50, c = E.cap(s), list = [];
    if (subbing) {
      msg('Tap the card to take off.'); mine();
      buttons([{ label: 'Keep both', cls: 'wide', go() { subbing = false; mine(); menu(); } }]); return;
    }
    const tips = store.get('played', 0) ? null : ['Push if you like your cards. Hold if you\'re not sure.', 'Three shared cards, for both sides.', 'One more shared card, then the last.', 'Last card is out. Best five cards wins.'][s.street];
    msg(o.fold ? `${rival()} wants ${s.stake[1]} yards. You're in for ${s.stake[0]}.` : tips || pick([['Your move.', 'Cards are dealt. What\'s the plan?'], ['Three on the pitch.', 'How do you like those three?'], ['One card to come.', 'Fourth card. One more after this.'], ['All five are out.', 'Last chance to push.']][s.street]));
    if (o.fold) list.push({ label: 'Drop back', sub: `fold, lose ${s.stake[0]}`, go: () => decide({ t: 'fold' }), id: 'fold' });
    list.push(o.fold ? { label: `Match ${s.stake[1]}`, sub: s.stake[1] >= c ? 'call the shot' : 'call', cls: 'main', go: () => decide({ t: 'match' }), id: 'hold' }
      : { label: 'Hold', sub: 'check', cls: 'main', go: () => decide({ t: 'match' }), id: 'hold' });
    if (o.sub) list.push({ label: 'Sub', sub: `${s.subs[0]} left`, go() { subbing = true; menu(); }, id: 'sub' });
    o.pushes.forEach((p) => list.push({ label: `Push ${p}`, sub: `${o.fold ? 'raise' : 'bet'} to ${s.stake[1] + p}`, go: () => decide({ t: 'push', by: p }) }));
    if (o.shoot) list.push({ label: near ? 'Shoot' : 'Counter', sub: `all in, ${c} yards`, cls: 'shoot', go: () => decide({ t: 'shoot' }), id: 'shoot' });
    const spare = list.length % 3; // fill the rows of three neatly on phones
    if (list.length === 2 || list.length === 4) list.forEach((b) => { b.cls = (b.cls || '') + ' half'; });
    else if (spare === 2) list.slice(-2).forEach((b) => { b.cls = (b.cls || '') + ' half'; });
    else if (spare === 1) list[list.length - 1].cls = (list[list.length - 1].cls || '') + ' wide';
    buttons(list);
  }
  const press = (label, sub) => new Promise((done) => buttons([{ label, sub, cls: 'main wide', go: done, id: 'next' }]));

  /* ---------- The match loop ---------- */
  async function play() {
    const me = ++run, gone = () => me !== run;
    $('table').classList.remove('away'); shout(''); say(''); P.set(s.ball); bar(); subbing = false;
    if (s.phase === 'act' || s.phase === 'runout') { mine(); board(); put('opp', [card('back'), card('back')]); stakes(); have(); }
    else { put('mine', [null, null].map((c) => card(c))); put('opp', [null, null].map((c) => card(c))); put('mid', [0, 0, 0, 0, 0].map(() => card(null))); $('stake').textContent = ''; $('have').textContent = ''; }
    while (s.phase !== 'over') {
      if (s.phase === 'ready') {
        if (!s.hand) { msg('Orange is you, attacking the far goal.'); await press('Kick off'); if (gone()) return; snd.whistle(); }
        E.startHand(s); save(); bar(); say(''); shout(''); $('table').classList.remove('away');
        board(); put('opp', [0, 1].map((i) => { const d = card('back', 'in'); d.style.setProperty('--dy', '90px'); d.style.animationDelay = i * .12 + .06 + 's'; return d; })); mine('in'); snd.card(); setTimeout(snd.card, 120);
        stakes(); have(); buttons([]);
        if (s.phase === 'runout') { msg(s.ball >= 50 ? 'Right on their goal line. Win this and you score!' : 'Backs to the wall. Lose this and you concede.'); await wait(1700); }
        else { msg(s.first ? `${rival()} has the first move.` : ''); await wait(450); }
        if (gone()) return;
      } else if (s.phase === 'act') {
        const who = s.turn, streetWas = s.street; let a;
        if (who === 0) { a = await ask(); if (gone()) return; say(''); }
        else {
          buttons([]); msg(`${rival()} is thinking.`); await wait(650 + Math.random() * 500); if (gone()) return;
          a = E.think(s, 1);
          const facing = s.stake[0] > s.stake[1];
          say(a.t === 'fold' ? 'Drops back' : a.t === 'sub' ? 'Makes a sub' : a.t === 'shoot' ? (s.ball <= 50 ? 'Shoots!' : 'Counter-attacks!') : a.t === 'push' ? `Pushes ${a.by}` : facing ? 'Matches' : 'Holds');
        }
        const bold = a.t === 'push' || a.t === 'shoot';
        E.act(s, who, a); save();
        if (bold) snd.kick(); else if (a.t === 'sub') snd.card(); else snd.tap();
        if (a.t === 'sub') {
          if (who === 0) { mine(); $('mine').querySelectorAll('.card')[a.i].classList.add('in'); have(); msg('Fresh legs on.'); await wait(500); }
          else { $('opp').querySelectorAll('.card')[a.i].classList.add('in'); await wait(700); }
          if (gone()) return; continue;
        }
        if (s.phase === 'ready' || s.phase === 'over') { await finish(gone); if (gone()) return; continue; }
        stakes(); if (who === 1) await wait(420); if (gone()) return;
        if (s.phase === 'act' && s.street !== streetWas) { bar(); board(s.street === 1 ? 3 : 1); snd.card(); have(); say(''); await wait(480); if (gone()) return; }
      } else { // run-out: nothing left to decide
        buttons([]);
        const all = s.stake[0] >= E.cap(s);
        if (s.street < 3) {
          if (all) { if (!$('opp').querySelector('[data-c]')) { reveal(); msg('Cards up. It\'s all on this.'); await wait(1300); if (gone()) return; } }
          E.runout(s); save(); board(s.street === 1 ? 3 : 1); snd.card(); have(); bar(); await wait(s.street === 3 ? 1300 : 1150); if (gone()) return;
        } else { if (!$('opp').querySelector('[data-c]')) { reveal(); await wait(600); if (gone()) return; } E.runout(s); save(); await finish(gone); if (gone()) return; }
      }
    }
    fullTime();
  }
  function reveal() { put('opp', s.holes[1].map((c) => card(c, 'flip'))); snd.card(); say(''); }
  async function finish(gone) {
    const r = s.result, you = r.winner === 0; $('stake').textContent = '';
    const mineHas = E.describe([...s.holes[0], ...s.board]), theirs = E.describe([...s.holes[1], ...s.board]);
    if (r.how === 'fold') msg(you ? `${rival()} drops back. You gain ${r.yards} yards.` : `You drop back ${r.yards} yards.`);
    else {
      const win = r.winner < 0 ? [] : E.best5([...s.holes[r.winner], ...s.board]);
      if (r.winner >= 0) document.querySelectorAll('#table [data-c]').forEach((d) => d.classList.add(win.includes(+d.dataset.c) ? 'best' : 'dim'));
      say(upper(theirs));
      msg(r.winner < 0 ? `Level: ${mineHas} each. Ball stays put.` : you ? (mineHas === theirs ? `${upper(mineHas)}, but you have the better kicker.` : `${upper(mineHas)} beats ${theirs}. You win it.`) : (mineHas === theirs ? `${upper(theirs)}, but ${rival()} has the better kicker.` : `${rival()} wins it with ${theirs}.`));
      $('have').textContent = 'You had ' + mineHas;
      await wait(1500); if (gone()) return;
    }
    if (r.goal >= 0) {
      await wait(250); $('table').classList.add('away'); say(''); snd.kick();
      await P.goal(r.goal); if (gone()) return;
      r.goal === 0 ? snd.roar() : snd.groan(); bar();
      shout('Goal!', `${s.score[0]}-${s.score[1]} ${r.goal === 0 ? 'to you' : 'on ' + E.minute(s) + ' minutes'}`.replace(/(\d+)-(\d+) to you/, (m, a, b) => +a > +b ? `${a}-${b} to you` : +a === +b ? `${a}-${b}, all square` : `${a}-${b}, one back`), r.goal ? 'them' : '');
      msg(r.goal === 0 ? pick(['Straight in the net!', 'What a finish!', 'The away end has gone quiet.']) : pick(['They\'ve scored. Kick-off to come.', 'Nothing the keeper could do.', 'Heads up. Plenty of time.'].slice(0, s.hand > 7 ? 2 : 3)));
    } else { if (r.winner >= 0) snd.kick(); await P.move(r.to); if (gone()) return; bar(); }
    if (s.phase === 'over') { await wait(r.goal >= 0 ? 1900 : 900); return; }
    if (r.toExtra) {
      await wait(r.goal >= 0 ? 1500 : 700); if (gone()) return; snd.whistle(2); $('table').classList.add('away'); shout('Extra time', 'Next goal wins', 'small'); await P.move(50); P.set(50); msg('Level after 90. Every hand now starts at 10 yards.');
      await press('Play golden goal');
    } else if (s.hand === 5) { snd.whistle(2); msg($('msg').textContent + ' That\'s half-time.'); await press('Start the second half'); }
    else await press('Next hand', `${E.RULES.hands - s.hand > 0 && !s.extra ? (E.RULES.hands - s.hand) + ' left' : 'golden goal'}`);
    if (gone()) return; P.set(s.ball);
  }
  const upper = (t) => t[0].toUpperCase() + t.slice(1);

  /* ---------- Full time ---------- */
  function fullTime() {
    const won = s.score[0] > s.score[1]; snd.whistle(3);
    store.set('played', store.get('played', 0) + (s.counted ? 0 : 1));
    if (!s.counted) {
      const r = store.get('record', { w: 0, l: 0, streak: 0, lastDaily: 0 }); won ? r.w++ : r.l++;
      if (s.daily) { r.streak = won ? (r.lastDaily === s.daily - 1 ? r.streak + 1 : 1) : 0; r.lastDaily = s.daily; }
      store.set('record', r); s.counted = true;
      track('football_poker_end', { level: s.level, daily: !!s.daily, won, goals_for: s.score[0], goals_against: s.score[1] });
    }
    s.daily ? store.set('daily', s) : store.set('match', null);
    result();
  }
  function result() {
    const won = s.score[0] > s.score[1], r = store.get('record', { streak: 0 });
    $('ft').textContent = won ? (s.extra ? 'Golden goal!' : 'You win') : (s.extra ? 'Beaten in extra time' : 'Full time');
    $('fs').textContent = s.score[0] + '-' + s.score[1];
    $('fmsg').textContent = s.daily ? `Daily match ${s.daily}. ${won && r.streak > 1 ? r.streak + ' daily wins in a row. ' : ''}New cards at midnight UTC.` : won ? `You beat ${rival()}.${s.level !== 'legend' ? ' Try the next level up.' : ''}` : `${rival()} takes this one.`;
    $('trail').innerHTML = s.trail.map((t) => `<i class="${t}" title="${{ G: 'You scored', g: 'They scored', w: 'Won ground', l: 'Lost ground', d: 'Level' }[t]}">${t === 'G' || t === 'g' ? '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.500" fill="#fff" stroke="#0d1017" stroke-width="1.500"/><path d="M10 5.500l4.300 3.100-1.600 5H7.300l-1.600-5z" fill="#0d1017"/></svg>' : ''}</i>`).join('');
    $('share').textContent = 'Share result'; $('again').textContent = s.daily ? 'Play the AI' : 'Play again';
    if (!$('full').open) $('full').showModal();
  }
  async function share() {
    const text = `Football Poker${s.daily ? ' #' + s.daily : ` v ${rival()}`}: ${s.score[0]}-${s.score[1]}${s.extra ? ' (golden goal)' : ''}\n${s.trail.map((t) => ({ G: '⚽', g: '🥅', w: '🟧', l: '⬜', d: '➖' }[t])).join('')}\n${LINK}`;
    track('share', { method: 'football_poker' });
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); $('share').textContent = 'Copied. Paste it anywhere.'; } catch (e) { $('share').textContent = 'Copying is blocked in this browser'; }
  }

  /* ---------- Menu ---------- */
  function home() {
    run++; decide = () => {}; $('menu').hidden = false; $('game').inert = true; if ($('full').open) $('full').close();
    const d = store.get('daily', null), today = d && d.daily === day(), m = store.get('match', null), r = store.get('record', null);
    $('daily').innerHTML = `Daily match ${day()}<small>${today ? (d.phase === 'over' ? `Played: ${d.score[0]}-${d.score[1]}. See your result` : 'In progress. Carry on') : 'Same cards for everyone, one go'}</small>`;
    $('resume').hidden = !(m && m.phase !== 'over'); if (m) $('resume').textContent = `Carry on v ${NAME[m.level]}, ${m.score[0]}-${m.score[1]}`;
    $('record').textContent = r ? `Won ${r.w}, lost ${r.l}${r.streak > 1 ? `, ${r.streak} daily wins in a row` : ''}` : '';
    document.querySelectorAll('.levels button').forEach((b) => b.setAttribute('aria-checked', b.dataset.l === level));
  }
  function start(match) {
    s = match; $('menu').hidden = true; $('game').inert = false; if ($('full').open) $('full').close(); P.size(); audio();
    if (s.phase === 'over') { if (!s.counted) { $('table').classList.add('away'); bar(); P.set(50); fullTime(); return; } bar(); P.set(50); msg(''); $('have').textContent = ''; $('stake').textContent = ''; buttons([]); $('table').classList.add('away'); result(); return; }
    play();
  }
  const fresh = () => { track('football_poker_start', { level }); start(E.newMatch({ seed: Date.now() + '-' + Math.random(), level })); };
  $('daily').onclick = () => { const d = store.get('daily', null); if (d && d.daily === day()) return start(d); track('football_poker_start', { level: 'daily' }); start(E.newMatch({ seed: 'daily-' + day(), level: 'pro', daily: day() })); };
  $('play').onclick = fresh; $('again').onclick = fresh;
  $('resume').onclick = () => start(store.get('match'));
  document.querySelectorAll('.levels button').forEach((b) => { b.onclick = () => { level = b.dataset.l; store.set('level', level); home(); }; });
  $('quit').onclick = home; $('toMenu').onclick = home; $('share').onclick = share;
  $('full').oncancel = (e) => { e.preventDefault(); home(); };
  $('how').onclick = $('help').onclick = () => $('rules').showModal(); $('rulesOk').onclick = () => $('rules').close();
  const loud = () => { $('sound').classList.toggle('mute', mute); $('sound').setAttribute('aria-pressed', !mute); };
  $('sound').onclick = () => { mute = !mute; store.set('mute', mute); loud(); if (!mute) snd.tap(); }; loud();

  const C = (t) => t.split(' ').map((x) => E.RANKS.indexOf(x.slice(0, -1)) * 4 + 'shdc'.indexOf(x.slice(-1)));
  $('ranks').innerHTML = [['Straight flush', '9h 8h 7h 6h 5h'], ['Four of a kind', 'Ks Kh Kd Kc 4s'], ['Full house', 'Js Jh Jd 8c 8s'], ['Flush', 'Ad Jd 9d 6d 3d'], ['Straight', '10s 9h 8c 7d 6s'], ['Three of a kind', '7s 7h 7c Kd 2s'], ['Two pair', 'Qs Qd 5h 5c 9s'], ['Pair', '10h 10c As 7d 4c'], ['High card', 'Ah Js 8d 6c 2h']]
    .map(([n, h]) => `<div>${n}<span>${C(h).map((c) => card(c).outerHTML).join('')}</span></div>`).join('');
  $('fan').innerHTML = C('10h Js Ad 7c').map((c) => card(c).outerHTML).join('');
  home();
})();
