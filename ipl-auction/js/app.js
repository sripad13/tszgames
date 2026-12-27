/* IPL 2027 Mock Auction — UI */
(function () {
  const DATA = window.IPL_DATA;
  const E = window.AuctionEngine.create(DATA);
  const TEAM = Object.fromEntries(DATA.teams.map(t => [t.id, t]));
  const byId = E.byId;
  const ROLE_NAME = { BAT: 'Batters', WK: 'Wicketkeepers', AR: 'All-rounders', PACE: 'Pace', SPIN: 'Spin' };
  const ROLE_ONE = { BAT: 'Batter', WK: 'Wicketkeeper', AR: 'All-rounder', PACE: 'Pace bowler', SPIN: 'Spinner' };
  const KEY = 'ipl27-mock-auction-v1';
  const PREF = 'ipl27-mock-prefs';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fmt(l) {
    if (l == null) return '—';
    if (l >= 100) return '₹' + (l / 100).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
    return '₹' + l + ' L';
  }
  const PADDLE_NO = Object.fromEntries(DATA.teams.map((t, i) => [t.id, String(i + 1).padStart(2, '0')]));
  const paddle = id => `<span class="paddle" style="--c:${TEAM[id].color};--ink:${TEAM[id].ink}"><span class="head"><b>${id}</b><small>${PADDLE_NO[id]}</small></span><span class="stick"></span></span>`;
  const swatch = id => `<span class="swatch" style="background:${TEAM[id].color};color:${TEAM[id].ink}">${id}</span>`;

  // ---------- state ----------
  let prefs = Object.assign({ speed: 1, sound: false, sort: 'az' }, (() => { try { return safeParse(localStorage.getItem(PREF)); } catch { return {}; } })());
  let picked = [];
  let paused = false;
  let timer = null;
  let route = 'teams';
  let shownLot = null; // the lot on the card (kept after the hammer for display)
  let lastEvent = null;
  let squadTeam = null;
  // Private room state (see the "private rooms" section).
  const net = { role: null, code: null, ch: null, filter: false, name: '', myTeam: null, lastSeq: {}, teamOf: {}, seq: 0, unsub: [], lastSnap: '', hostSeen: 0 };
  const G = window.AuctionGrades;
  let game = load();

  function safeParse(s) { try { return JSON.parse(s) || {}; } catch { return {}; } }
  function load() {
    let raw = null; try { raw = localStorage.getItem(KEY); } catch {}
    const g = safeParse(raw);
    if (g && g.v === 1 && g.queue && g.net) { g.humans = g.proxyTeam ? [g.proxyTeam] : []; delete g.net; } // a room cannot be resumed alone
    return g && g.v === 1 && g.queue ? g : null;
  }
  function save() {
    if (net.role === 'client') return; // a room guest only mirrors the host's game
    try { game ? localStorage.setItem(KEY, JSON.stringify(game)) : localStorage.removeItem(KEY); } catch {}
  }
  function savePrefs() { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch {} }

  // In-page confirm (native dialogs are blocked in some embeds).
  function ask(msg, yes = 'Yes') {
    return new Promise(res => {
      const d = $('#dialog');
      $('#dialogMsg').textContent = msg;
      $('#dialogYes').textContent = yes;
      d.hidden = false;
      $('#dialogYes').focus();
      const done = v => { d.hidden = true; $('#dialogYes').onclick = $('#dialogNo').onclick = null; res(v); };
      $('#dialogYes').onclick = () => done(true);
      $('#dialogNo').onclick = () => done(false);
    });
  }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2200);
  }



  // ---------- sound ----------
  let audio;
  function beep(freq = 660, dur = 0.06, vol = 0.05) {
    if (!prefs.sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; g.gain.value = vol;
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + dur);
    } catch {}
  }

  // ---------- routing ----------
  // Real addresses on the website (/auction, /room-x4zbf); #names inside claude.ai, which allows only those.
  const PATH_MODE = /(^|\.)thesportzine\.com$|\.github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname) && !/\/_f\//.test(location.pathname);
  const BASE = PATH_MODE ? (document.querySelector('base')?.getAttribute('href') || location.pathname.replace(/[^/]*$/, '')) : '';
  const PATHS = { teams: '', room: 'auction', squad: 'squads', players: 'players', results: 'results', how: 'how-to-play', recall: 'final-round' };
  const ROUTES = Object.fromEntries(Object.entries(PATHS).map(([r, p]) => [p, r]));
  let linkCode = null; // a room code from an invite link
  function pathFor(r) {
    if (net.code && ['room', 'lobby', 'recall'].includes(r)) return 'room-' + net.code.toLowerCase();
    return PATHS[r] ?? '';
  }
  function currentSlug() {
    if (PATH_MODE) return decodeURIComponent(location.pathname.slice(BASE.length)).replace(/\/+$/, '').replace(/\.html$/, '').replace(/^index$/, '');
    return (location.hash || '').slice(1);
  }
  function go(r, replace) {
    const slug = pathFor(r);
    if (PATH_MODE) {
      if (currentSlug() !== slug) history[replace ? 'replaceState' : 'pushState']({}, '', BASE + slug + location.search);
      onRoute();
    } else {
      const h = slug || 'teams';
      if (location.hash !== '#' + h) location.hash = h; else onRoute();
    }
  }
  // Links carry data-go with the route name; the click goes through the router.
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-go]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    go(a.dataset.go);
  });
  const link = (r, label, cls = 'btn primary') => `<a class="${cls}" href="${PATH_MODE ? BASE + pathFor(r) : '#' + (pathFor(r) || 'teams')}" data-go="${r}">${label}</a>`;
  function onRoute() {
    let slug = currentSlug();
    let r;
    const m = /^room-([a-z0-9]{5})$/i.exec(slug);
    if (m) {
      const code = m[1].toUpperCase();
      if (net.code === code) r = !net.started ? 'lobby' : game && game.phase === 'recall' ? 'recall' : 'room';
      else { linkCode = code; r = 'teams'; }
    } else r = slug in ROUTES ? ROUTES[slug] : ({ room: 'room', lobby: 'lobby', squad: 'squad', recall: 'recall', 'how-it-works': 'how', how: 'how' })[slug] || 'teams';
    route = r;
    if ((route === 'lobby' || route === 'recall') && !net.role && !(game && game.phase === 'recall')) route = 'teams';
    const view = route === 'how' ? 'teams' : route;
    $$('[data-view]').forEach(s => (s.hidden = s.dataset.view !== view));
    // The final round picker shows under the Auction tab.
    const tabFor = view === 'recall' || view === 'lobby' ? 'room' : view;
    $$('.tabs a').forEach(a => a.dataset.tab === tabFor ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (view === 'teams') renderTeams();
    if (view === 'room') { renderRoom(); schedule(400); }
    else if (net.role !== 'host') clearTimeout(timer); // solo: the clock only runs while you are in the room
    if (view === 'lobby') renderLobby();
    if (view === 'recall') renderRecall();
    updateFab();
    if (view === 'squad') renderSquad();
    if (view === 'players') renderPlayers();
    if (view === 'results') renderResults();
    if (route === 'how') $('#how').scrollIntoView();
    else window.scrollTo(0, 0);
    setTimeout(fillAds, 300);
  }

  // ---------- ads and analytics (website only) ----------
  // Ad units are created only once their spot is on screen and wide enough, the same
  // "TheSportzine New" responsive unit as the other Sportzine sites.
  function fillAds() {
    if (!window.IPL_ADS) return;
    $$('section:not([hidden]) .ad-slot:not(.filled)').forEach(slot => {
      if (slot.offsetWidth < 250) return;
      slot.classList.add('filled');
      slot.innerHTML = '<span class="ad-label">Advertisement</span><ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-5258499980991150" data-ad-slot="1466607799" data-ad-format="auto" data-full-width-responsive="true"></ins>';
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
    });
  }
  function track(name, params) {
    try { if (window.IPL_ADS && typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch {}
  }
  window.addEventListener(PATH_MODE ? 'popstate' : 'hashchange', onRoute);

  // ---------- team picker ----------
  function renderTeams() {
    renderNetBox();
    const box = $('#resumeBox');
    if (game) {
      const who = game.humans.join(', ') || 'Spectator';
      const done = game.phase === 'done';
      box.innerHTML = `<div class="card resume">
        <div><b>${done ? 'Auction finished' : 'Auction in progress'}</b><div class="hint" style="margin:2px 0 0">${esc(who)} · ${progressText()}</div></div>
        <div class="row gap-s">${done ? link('results', 'See results') : link('room', 'Resume')}</div>
      </div>`;
    } else box.innerHTML = '';

    const multi = $('#multiToggle').checked;
    $('#pickHint').textContent = multi ? 'Pick two or more teams to pass one device around. Leave all unpicked to just watch.' : 'Tap one team.';
    const list = DATA.teams.slice().sort((a, b) =>
      prefs.sort === 'purse' ? b.purse - a.purse : prefs.sort === 'slots' ? b.slots - a.slots : a.name.localeCompare(b.name));
    $('#teamSort').value = prefs.sort;
    $('#teamGrid').innerHTML = list.map(t => {
      const r = DATA.retained[t.id];
      return `<button class="team-card" style="--c:${t.color}" data-team="${t.id}" aria-pressed="${picked.includes(t.id)}">
        <span class="check" aria-hidden="true">${picked.includes(t.id) ? '✓' : ''}</span>
        <div class="tc-head">${paddle(t.id)}<div><div class="tc-id">${t.id}</div><div class="tc-name">${esc(t.name)}</div></div></div>
        <dl>
          <dt>Purse</dt><dd>${fmt(t.purse)}</dd>
          <dt>Open slots</dt><dd>${t.slots}</dd>
          <dt>Overseas slots</dt><dd>${t.osSlots}</dd>
          <dt>Retained</dt><dd>${r.length}</dd>
        </dl>
      </button>`;
    }).join('');
    $('#startBtn').disabled = !multi && picked.length !== 1;
    updateFab();
    $('#startBtn').textContent = picked.length ? `Start as ${picked.join(' + ')}` : (multi ? 'Watch the auction' : 'Start auction');
  }
  $('#teamGrid').addEventListener('click', e => {
    const card = e.target.closest('[data-team]');
    if (!card) return;
    const id = card.dataset.team;
    if ($('#multiToggle').checked) picked = picked.includes(id) ? picked.filter(x => x !== id) : picked.concat(id);
    else picked = picked[0] === id ? [] : [id];
    renderTeams();
  });
  $('#multiToggle').onchange = () => { if (!$('#multiToggle').checked) picked = picked.slice(0, 1); renderTeams(); };
  $('#teamSort').onchange = e => { prefs.sort = e.target.value; savePrefs(); renderTeams(); };
  $('#startBtn').onclick = async () => {
    if (game && game.phase !== 'done' && !(await ask('Start a new auction? Your current one will be lost.', 'Start new'))) return;
    game = E.newGame({ humans: picked.slice() });
    track('auction_start', { mode: picked.length > 1 ? 'same_device' : picked.length ? 'solo' : 'watch', team: picked.join('+') || 'none' });
    shownLot = null; lastEvent = null; paused = false;
    save();
    go('room');
  };

  // ---------- auction loop ----------
  const DELAY = { 1: 1100, 2: 520, 3: 260 };
  const GOING = { 1: 1100, 2: 800, 3: 700 }; // the auctioneer's call always gets time on screen
  function schedule(ms) {
    clearTimeout(timer);
    if (!game || game.phase === 'done' || paused || net.role === 'client') return;
    if (route !== 'room' && net.role !== 'host') return;
    timer = setTimeout(tick, ms);
  }
  function humansIn() { return game.lot ? E.activeHumans(game).length > 0 : false; }

  function tick() {
    if (!game || paused || net.role === 'client') return;
    if (route !== 'room' && net.role !== 'host') return;
    if (!game.lot) {
      const ev = E.startLot(game);
      if (ev.type === 'done') { finish(); return; }
      if (ev.type === 'recall') { save(); broadcast(); toast('Final round: choose who to call back'); go('recall'); return; }
      shownLot = game.lot; lastEvent = ev;
      renderRoom();
      schedule(prefs.speed === 3 ? 120 : DELAY[prefs.speed] * 0.8);
      return;
    }
    const lotRef = game.lot;
    let ev;
    if (prefs.speed === 3) {
      let n = 0;
      do { ev = E.step(game, Math.random, 'turn'); } while (!['wait', 'going', 'sold', 'unsold'].includes(ev.type) && n++ < 1000);
    } else {
      ev = E.step(game, Math.random, 'timed');
    }
    shownLot = lotRef; lastEvent = ev;
    if (ev.type === 'bid') beep(ev.auto ? 520 : 660);
    if (ev.type === 'sold') beep(330, 0.18, 0.08);
    if (ev.type === 'sold' || ev.type === 'unsold') {
      save();
      renderRoom(true);
      schedule(prefs.speed === 1 ? 2000 : prefs.speed === 2 ? 1400 : 1100);
      return;
    }
    renderRoom();
    if (ev.type === 'wait') return; // turn mode: your call, no clock
    if (ev.type === 'going') { beep(440, 0.08, 0.06); schedule(GOING[prefs.speed]); return; }
    const fast = !humansIn() && !(game.lot && game.humans.includes(game.lot.leader));
    schedule(fast ? DELAY[prefs.speed] * 0.45 : DELAY[prefs.speed]);
  }

  function finish() {
    clearTimeout(timer);
    try {
      const me = myTeams()[0];
      const g = me ? G.gradeAll(game, E, DATA.teams).find(x => x.id === me) : null;
      track('auction_complete', { team: me || 'none', grade: g ? g.grade : 'n/a', early: game.endedEarly ? 1 : 0 });
    } catch {}
    save();
    broadcast();
    toast('Auction complete');
    go('results');
  }

  function doBid(team) {
    if (!game || !game.lot) return;
    const ev = E.humanBid(game, team);
    if (ev.error) { toast(ev.error); return; }
    beep(760);
    lastEvent = ev; shownLot = game.lot;
    renderRoom();
    if (paused) return;
    schedule(prefs.speed === 3 ? 350 : DELAY[prefs.speed]);
  }
  function doPass(team) {
    if (!game || !game.lot) return;
    E.humanPass(game, team);
    renderRoom();
    schedule(prefs.speed === 3 ? 60 : DELAY[prefs.speed] * 0.45);
  }

  function fastForward(stop, label) {
    if (!game || game.phase === 'done') return;
    clearTimeout(timer);
    if (game.lot && !game.starred[game.lot.pid]) game.humans.forEach(h => E.humanPass(game, h));
    E.fastForward(game, stop);
    shownLot = game.lot; lastEvent = game.lot ? { type: 'lot' } : null;
    save();
    if (game.phase === 'done') { finish(); return; }
    if (game.phase === 'recall') { broadcast(); go('recall'); return; }
    if (label) toast(label);
    renderRoom();
    schedule(DELAY[prefs.speed]);
  }

  // ---------- room render ----------
  function progressText() {
    if (!game) return '';
    if (game.phase === 'done') return 'Finished';
    const n = Math.max(1, Math.min(game.lot || !shownLot ? game.idx + 1 : game.idx, game.queue.length));
    if (game.phase === 'recall') return 'Final round: choosing players';
    return game.phase === 'accelerated' ? `Final round · ${n} of ${game.queue.length}` : `Lot ${n} of ${game.queue.length}`;
  }

  function renderRoom(hammered) {
    if (game && game.phase === 'recall') { if (route === 'room') go('recall'); broadcast(); return; }
    const has = !!game && game.phase !== 'done';
    $('#roomEmpty').hidden = has;
    $('#roomLive').hidden = !has;
    if (!has) {
      if (game && game.phase === 'done') $('#roomEmpty').innerHTML = '<p>The auction is over.</p>' + link('results', 'See results');
      return;
    }
    const lot = shownLot || game.lot;
    const p = lot ? byId[lot.pid] : byId[game.queue[game.idx]];
    const setIdx = DATA.sets.indexOf(p.set) + 1;
    $('#lotMeta').textContent = `${progressText()} · Set ${setIdx} of ${DATA.sets.length} · ${paused ? 'Paused' : speedName()}`;
    $('#progressBar').style.width = (100 * game.idx / game.queue.length) + '%';
    const nameEl = $('#lotName');
    if (nameEl.dataset.pid !== p.id) {
      nameEl.dataset.pid = p.id; nameEl.classList.remove('deal'); void nameEl.offsetWidth; nameEl.classList.add('deal');
      const scr = $('#lotCard'); scr.classList.remove('reveal'); void scr.offsetWidth; scr.classList.add('reveal');
    }
    nameEl.textContent = p.name;
    nameEl.dataset.profile = p.id;
    // Long names step down a size instead of breaking inside a word.
    const longest = Math.max(...p.name.split(/[\s-]/).map(w => w.length));
    nameEl.parentElement.dataset.len = longest >= 11 ? 'xl' : longest >= 9 ? 'l' : '';
    $('#lotCard').style.setProperty('--rc', ROLE_TINT[p.role]);
    renderCard(p);
    renderSeats(p, lot, hammered);
    $('#lotChips').innerHTML = [p.country, `Base ${fmt(p.base)}`].map(c => `<span class="chip">${esc(c)}</span>`).join('');

    const star = $('#starBtn');
    const starred = p.id in game.starred;
    star.setAttribute('aria-pressed', starred);
    star.textContent = starred ? '★' : '☆';

    const bidEl = $('#bidAmt');
    const res = game.results[p.id];
    const leader = lot?.leader;
    $('#bidLabel').textContent = hammered && res?.status === 'sold' ? 'Sold for' : leader ? 'Current bid' : 'Base price';
    const shown = leader ? lot.bid : p.base;
    bidEl.textContent = fmt(shown);
    $('#leader').innerHTML = leader ? `${paddle(leader)}<span>${myTeams().includes(leader) ? 'Your paddle' : esc(TEAM[leader].name) + (netName(leader) ? ' · ' + esc(netName(leader)) : '')}</span>` : '<span class="muted">No paddles up yet</span>';

    const call = $('#callLine');
    const bar = $('#callBar');
    const stamp = $('#stamp');
    const card = $('#lotCard');
    bar.className = 'callbar';
    bar.dataset.n = '0';
    const clock = $('#clock');
    const going = !hammered && lastEvent?.type === 'going';
    if (!going) { clock.classList.remove('run'); clock.dataset.lot = ''; }
    else if (lastEvent.n === 1 || clock.dataset.lot !== (lot?.pid + ':' + lot?.bid)) {
      // One clock across "going once" and "going twice": it runs out as the hammer falls.
      const sp = net.role === 'client' ? net.hostSpeed || 1 : prefs.speed;
      const ms = GOING[sp] * (lastEvent.n === 1 ? 2 : 1);
      clock.dataset.lot = lot?.pid + ':' + lot?.bid;
      clock.classList.remove('run'); void clock.offsetWidth;
      clock.style.setProperty('--ms', ms + 'ms');
      clock.classList.add('run');
    }
    stamp.hidden = true;
    card.classList.remove('flash-sold');
    if (hammered && res) {
      bar.dataset.n = '3';
      if (res.status === 'sold') {
        bar.classList.add('sold');
        const capped = p.overseas && res.price > 1800 ? ' · salary capped at ₹18 Cr' : '';
        call.textContent = `Sold! to ${TEAM[res.team].name} for ${fmt(res.price)}${capped}`;
        stamp.className = 'stamp';
        stamp.innerHTML = `SOLD!<small>${esc(res.team)} · ${fmt(res.price)}</small>`;
        void card.offsetWidth; card.classList.add('flash-sold');
        if (stamp.dataset.pid !== p.id) {
          stamp.dataset.pid = p.id;
          const mine = myTeams().includes(res.team);
          card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
          card.style.setProperty('--buyer', TEAM[res.team].color);
          const sw = $('#shock'); sw.classList.remove('go'); void sw.offsetWidth; sw.classList.add('go');
          celebrate(res.team, mine);
          if (mine) toast(`Yours! ${p.name} joins ${TEAM[res.team].name}`);
        }
      } else {
        bar.classList.add('unsold');
        call.textContent = game.phase === 'accelerated' ? 'Unsold' : 'Unsold · can be called back in the final round';
        stamp.className = 'stamp unsold';
        stamp.innerHTML = 'UNSOLD';
        stamp.dataset.pid = p.id;
      }
      stamp.hidden = false;
    } else if (lastEvent?.type === 'going') {
      bar.dataset.n = String(lastEvent.n);
      bar.classList.add('going');
      call.textContent = lastEvent.n === 1 ? (leader ? `Going once… ${fmt(lot.bid)} to ${leader}` : 'Any bids? Going once…') : (leader ? `Going twice… ${fmt(lot.bid)} to ${leader}` : 'Last call… going twice…');
    } else if (lastEvent?.type === 'wait') {
      call.textContent = net.role ? 'Waiting on the players still in…' : leader ? 'Your call: bid or pass' : 'Your call: open the bidding or pass';
    } else if (lastEvent?.type === 'bid') {
      call.textContent = `${TEAM[lastEvent.team].name}${netName(lastEvent.team) ? ' (' + netName(lastEvent.team) + ')' : ''} ${lastEvent.auto ? 'auto-bids' : 'bids'} ${fmt(lastEvent.amt)}`;
    } else if (lot && !leader) {
      call.textContent = `Opening at base price ${fmt(p.base)}…`;
    } else call.innerHTML = '&nbsp;';

    renderControls(p, lot, hammered);
    renderHistory(lot);
    renderUpNext();
    renderLog();
    $('#pauseBtn').textContent = paused ? 'Resume' : 'Pause';
    // In a private room only the host runs the clock, and nobody can skip ahead for everyone.
    $('.toolbar').hidden = false;
    $$('#speedBtn, #pauseBtn').forEach(el => { el.hidden = net.role === 'client'; });
    $('#skipSetBtn').hidden = !!net.role;
    $('#moreBtn').parentElement.hidden = net.role === 'client';
    $$('#starSkipBtn, #toAccelBtn, #toEndBtn').forEach(b => { b.hidden = !!net.role; });
    if (!net.role) {
      const ahead = game.queue.slice(game.idx + (game.lot ? 1 : 0)).filter(id => id in game.starred).length;
      $('#starSkipBtn').textContent = ahead ? `Next ★ (${ahead})` : 'Next ★';
    }
    $('#roomTag').hidden = !net.role;
    if (net.role) $('#roomTag').textContent = `Room ${net.code} · ${roomPeers().length} here`;
    broadcast();
    $('#speedVal').textContent = ({ 1: '1×', 2: '2×', 3: 'Instant' })[prefs.speed];
    $('#sound').textContent = 'Sound: ' + (prefs.sound ? 'on' : 'off');
  }
  // Simple line icons for each role, drawn in the player tile.
  const ICON = {
    BAT: '<path d="M44 8l12 12-26 26-8 2 2-8z" fill="#fff" fill-opacity=".9"/><path d="M16 48l-8 8" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
    WK: '<g stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M20 22v34M32 22v34M44 22v34"/><path d="M18 16h12M34 16h12"/></g>',
    AR: '<path d="M40 6l10 10-22 22-7 2 2-7z" fill="#fff" fill-opacity=".9"/><path d="M17 41l-7 7" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><circle cx="46" cy="46" r="10" fill="#fff"/><path d="M39 40q7 6 14 0M39 52q7-6 14 0" stroke="#c0262d" stroke-width="2" fill="none"/>',
    PACE: '<circle cx="38" cy="32" r="16" fill="#fff"/><path d="M27 22q11 10 22 0M27 42q11-10 22 0" stroke="#c0262d" stroke-width="2.5" fill="none"/><g stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".8"><path d="M6 24h10M2 32h12M6 40h10"/></g>',
    SPIN: '<circle cx="32" cy="32" r="15" fill="#fff"/><path d="M21 23q11 9 22 0M21 41q11-9 22 0" stroke="#c0262d" stroke-width="2.5" fill="none"/><path d="M52 18a24 24 0 0 1-4 30" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M44 46l4 3 3-5" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  };
  const ROLE_TINT = { BAT: '#2f6bff', WK: '#7a4dff', AR: '#00a07a', PACE: '#e0532a', SPIN: '#c48a00' };
  const ROLE_SHORT = { BAT: 'BATTER', WK: 'KEEPER', AR: 'ALL-ROUNDER', PACE: 'PACE', SPIN: 'SPIN' };
  // Header line above the name: role · number · capped · set · overseas.
  function renderCard(p) {
    const el = $('#scrHead');
    if (el.dataset.pid === p.id) return;
    el.dataset.pid = p.id;
    const cap = p.cap === 'C' ? 'Capped' : p.cap === 'A' ? 'Associate' : 'Uncapped';
    el.innerHTML = `<span class="hd-role" style="--rc:${ROLE_TINT[p.role]}">${ROLE_SHORT[p.role]}</span><span class="hd-no">#${p.sr}</span><span>${cap}</span><span>Age ${p.age}</span><span>Set ${esc(p.set)}</span>${p.overseas ? '<span class="hd-os">✈ Overseas</span>' : ''}`;
    el.classList.remove('deal'); void el.offsetWidth; el.classList.add('deal');
  }

  // Per-lot memory for the desk animations: who has dropped out (and at what bid), which price marks were passed.
  const lotFx = { pid: null, was: null, outs: {}, mark: 0, bannerUntil: 0 };
  const MARKS = [500, 1000, 1500, 2000, 2500, 3000];
  function renderSeats(p, lot, hammered) {
    const live = lot && game.lot === lot && !hammered;
    const amt = live ? E.nextAmount(game) : p.base;
    if (lotFx.pid !== p.id) Object.assign(lotFx, { pid: p.id, was: null, outs: {}, mark: 0 });
    const rows = DATA.teams.map(t => {
      const human = game.humans.includes(t.id);
      const lead = lot && lot.leader === t.id && !(hammered && game.results[p.id]?.status !== 'sold');
      const why = E.eligible(game, t.id, p);
      const mb = Math.max(0, E.maxBid(game, t.id));
      let inHand;
      if (!live) inHand = !why;
      else if (lead) inHand = true;
      else if (why || mb < amt) inHand = false;
      else inHand = human ? !lot.passed.includes(t.id) : (lot.vals[t.id] || 0) >= amt;
      return { t, human, lead, why, mb, inHand };
    });
    // Teams that were in and have just dropped out: "Out at ₹X".
    const fresh = new Set();
    if (live) {
      if (lotFx.was) rows.forEach(r => { if (lotFx.was.has(r.t.id) && !r.inHand && !lotFx.outs[r.t.id]) { lotFx.outs[r.t.id] = lot.bid || p.base; fresh.add(r.t.id); } });
      lotFx.was = new Set(rows.filter(r => r.inHand).map(r => r.t.id));
    }
    const inIds = rows.filter(r => r.inHand).map(r => r.t.id);
    const duel = live && inIds.length === 2 && lot.history.length >= 2 ? inIds : null;
    const bidKey = lot && lastEvent?.type === 'bid' ? lot.pid + ':' + lastEvent.amt : '';
    $('#seats').classList.toggle('duel', !!duel);
    $('#seats').innerHTML = rows.map(({ t, human, lead, why, mb, inHand }) => {
      const s = game.teams[t.id];
      const raised = lead && lastEvent?.type === 'bid' && lastEvent.team === t.id && bidKey !== renderSeats.lastKey;
      const mineT = myTeams().includes(t.id);
      const friend = human && !mineT ? (netName(t.id) || 'Friend') : '';
      const out = live && lotFx.outs[t.id];
      const duelist = duel && duel.includes(t.id);
      const cls = ['desk', lead ? 'lead' : '', raised ? 'raised' : '', inHand ? '' : 'folded', mineT ? 'me' : '', friend ? 'friend' : '', duelist ? 'duelist' : '', fresh.has(t.id) ? 'just-out' : ''].join(' ');
      const open = 25 - E.count(game, t.id), os = 8 - E.overseasCount(game, t.id);
      return `<div class="${cls}" data-team="${t.id}" style="--c:${t.color}" title="${esc(t.name)} · ${lead ? 'highest bid' : inHand ? 'still in' : 'out for this player'}">
        ${paddle(t.id)}${raised ? `<span class="bid-pop">${fmt(lastEvent.amt)}</span>` : ''}${out ? `<span class="out-tag">Out at ${fmt(out)}</span>` : ''}${duelist ? '<span class="duel-tag">Duel</span>' : ''}
        <div class="desk-info"><b>${t.id}</b>${friend ? `<span class="fr">${esc(friend)}</span>` : ''}<span class="p">${fmt(s.purse)}</span><small>${open} slots · ${os} OS</small><small>${why ? esc(why.split(' (')[0]) : 'max ' + fmt(mb)}</small></div>
      </div>`;
    }).join('');
    // The beam survives re-renders so it glides between desks instead of flickering.
    $('#seats').append(beamEl);
    if (lot && lastEvent?.type === 'bid') renderSeats.lastKey = lot.pid + ':' + lastEvent.amt;
    aimBeam(live || (hammered && game.results[p.id]?.status === 'sold') ? lot.leader : null);
    // Banner across the top of the screen: price milestones, then the duel.
    const bid = live ? lot.bid || 0 : 0;
    const passed = MARKS.filter(m => bid >= m).pop() || 0;
    if (passed > lotFx.mark) { lotFx.mark = passed; if (lot.history.length > 1) showBanner(`Crosses ${fmt(passed)}!`, 'mark', 1700); }
    if (Date.now() > lotFx.bannerUntil) showBanner(duel ? `Bidding war · ${duel[0]} vs ${duel[1]}` : '', 'duel');
  }
  // A spotlight from the screen down to the desk holding the highest bid.
  const beamEl = Object.assign(document.createElement('div'), { className: 'beam' });
  beamEl.setAttribute('aria-hidden', 'true');
  function aimBeam(team) {
    const box = $('#seats'), beam = beamEl;
    const desk = team && box.querySelector(`.desk[data-team="${team}"] .paddle`);
    if (!beam || !desk) { if (beam) beam.style.opacity = '0'; return; }
    const card = desk.closest('.desk').getBoundingClientRect();
    const b = box.getBoundingClientRect(), d = desk.getBoundingClientRect();
    const x = d.left + d.width / 2 - b.left, top = Math.max(0, d.top - b.top - 40), h = card.bottom - b.top - top;
    beam.style.cssText = `--bc:${TEAM[team].color};top:${top}px;height:${h}px;clip-path:polygon(${x - 16}px 0, ${x + 16}px 0, ${x + card.width / 2 + 6}px 100%, ${x - card.width / 2 - 6}px 100%);opacity:1`;
  }
  function showBanner(text, kind, ms) {
    const el = $('#scrBanner');
    if (!text) { el.hidden = true; el.dataset.t = ''; return; }
    if (ms) lotFx.bannerUntil = Date.now() + ms;
    if (el.dataset.t === text && !el.hidden) return;
    el.dataset.t = text; el.className = 'scr-banner ' + kind; el.textContent = text; el.hidden = false;
    void el.offsetWidth; el.classList.add('in');
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // Confetti in the buyer's colours when the hammer falls.
  function celebrate(team, mine) {
    if (calm.matches) return;
    const box = $('#confetti');
    const cols = [TEAM[team].color, '#f2c14e', '#ffffff', mine ? '#ff8a1f' : TEAM[team].color];
    const n = mine ? 70 : 34;
    let html = '';
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, dist = 120 + Math.random() * (mine ? 360 : 240);
      html += `<i style="--x:${Math.round(Math.cos(ang) * dist)}px;--y:${Math.round(Math.sin(ang) * dist * 0.7 - 60)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;--d:${(0.7 + Math.random() * 0.6).toFixed(2)}s;--w:${6 + Math.round(Math.random() * 6)}px;background:${cols[i % cols.length]}"></i>`;
    }
    box.innerHTML = html;
    clearTimeout(celebrate._t); celebrate._t = setTimeout(() => { box.innerHTML = ''; }, 1600);
  }

  const speedName = () => ({ 1: '1× speed', 2: '2× speed', 3: 'Instant' })[net.role === 'client' ? net.hostSpeed || 1 : prefs.speed];

  // The teams this screen controls: all humans on one device, or just your own in a private room.
  function myTeams() {
    if (!game) return [];
    if (net.role) return game.humans.includes(net.myTeam) ? [net.myTeam] : [];
    return game.humans;
  }
  function renderControls(p, lot, hammered) {
    const box = $('#humanControls');
    const mine = myTeams();
    if (!mine.length) { box.innerHTML = `<p class="hint">${net.role ? 'You are watching this room.' : 'You are watching. Computer teams bid on everyone.'}</p>`; return; }
    const live = lot && game.lot === lot && !hammered;
    const amt = live ? E.nextAmount(game) : p.base;
    box.innerHTML = mine.map(h => {
      const why = E.eligible(game, h, p);
      const max = E.maxBid(game, h);
      const leading = live && lot.leader === h;
      const passed = live && lot.passed.includes(h);
      const sent = net.role === 'client' && net.pending && net.pending.l === p.sr && net.pending.m === amt;
      const disabled = !live || leading || !!why || max < amt || sent;
      const label = sent ? 'Paddle up…' : leading ? 'Your paddle is up' : why ? why : max < amt ? 'Over your max' : passed ? `Back in at ${fmt(amt)}` : `Bid ${fmt(amt)}`;
      // What this team would be left with if it wins at the price on the button (or the current bid when leading).
      const at = leading ? lot.bid : amt;
      const leftPurse = game.teams[h].purse - at;
      const leftSlots = 25 - E.count(game, h) - 1;
      const leftOS = 8 - E.overseasCount(game, h) - (p.overseas ? 1 : 0);
      const after = !why && max >= at ? `<small title="${leading ? 'If your bid holds' : 'If this bid wins'}">Leaves ${fmt(Math.max(0, leftPurse))} · ${leftSlots} ${leftSlots === 1 ? 'slot' : 'slots'} · ${leftOS} OS</small>` : '<small>&nbsp;</small>';
      return `<div class="human-row">
        ${mine.length > 1 ? `<span class="who">${swatch(h)}</span>` : ''}
        <button class="btn primary bid-btn" data-bid="${h}" ${disabled ? 'disabled' : ''}><span>${label}</span>${after}</button>
        <button class="btn pass-btn" data-pass="${h}" ${!live || passed || leading ? 'disabled' : ''}>${passed ? 'Passed' : 'Pass'}</button>
      </div>`;
    }).join('');
  }
  $('#humanControls').addEventListener('click', e => {
    const b = e.target.closest('[data-bid]');
    const p = e.target.closest('[data-pass]');
    if (net.role === 'client') {
      if (b) sendAct('bid');
      if (p) sendAct('pass');
      return;
    }
    if (b) return doBid(b.dataset.bid);
    if (p) return doPass(p.dataset.pass);
  });

  function renderHistory(lot) {
    const h = lot ? lot.history.slice().reverse() : [];
    const key = lot && h.length ? lot.pid + ':' + h[0].amt : '';
    const fresh = key && key !== renderHistory.last; renderHistory.last = key;
    $('#history').innerHTML = h.length ? h.map((x, i) => `<li class="${i === 0 && fresh ? 'new' : ''}"><span class="row gap-s center">${swatch(x.team)}${x.auto ? '<span class="chip">auto</span>' : ''}</span><span class="amt">${fmt(x.amt)}</span></li>`).join('')
      : '<li class="empty-li">No bids yet.</li>';
  }
  function renderUpNext() {
    const start = game.lot ? game.idx + 1 : game.idx + (shownLot && game.results[shownLot.pid] ? 0 : 1);
    const next = game.queue.slice(start, start + 6).map(id => byId[id]);
    $('#upNext').innerHTML = next.length ? next.map(p => `<li><span class="name"><button class="link" data-profile="${p.id}">${p.id in game.starred ? '★ ' : ''}${esc(p.name)}</button></span><span class="chip">${p.set}</span><span class="muted">${fmt(p.base)}</span></li>`).join('')
      : '<li class="empty-li">Last player of this round.</li>';
  }
  function renderLog() {
    const items = game.log.slice(0, 40);
    const key = items[0] ? items[0].pid + ':' + items[0].phase : '';
    const fresh = key && key !== renderLog.last; renderLog.last = key;
    $('#hammerLog').innerHTML = items.length ? items.map((x, i) => `<li class="${x.status === 'sold' && myTeams().includes(x.team) ? 'mine' : ''}${i === 0 && fresh ? ' new' : ''}"><span class="name">${esc(byId[x.pid].name)}</span>${x.status === 'sold' ? `${swatch(x.team)}<span class="amt">${fmt(x.price)}</span>` : '<span class="st-unsold">Unsold</span>'}</li>`).join('')
      : '<li class="empty-li">Nothing sold yet.</li>';
  }

  // ---------- room controls ----------
  // One button: 1× → 2× → Instant → 1×.
  $('#speedBtn').onclick = () => { setSpeed(prefs.speed % 3 + 1); toast(`Speed: ${({ 1: '1×', 2: '2×', 3: 'Instant' })[prefs.speed]}`); };
  function setSpeed(s) { prefs.speed = s; savePrefs(); renderRoom(); schedule(150); }
  $('#pauseBtn').onclick = togglePause;
  function togglePause() { paused = !paused; renderRoom(); if (!paused) schedule(200); else clearTimeout(timer); }
  $('#skipSetBtn').onclick = () => {
    if (!game?.lot && !game?.queue[game.idx]) return;
    const set = byId[(game.lot || { pid: game.queue[game.idx] }).pid].set;
    const phase = game.phase;
    game.sitOutSet = set;
    fastForward(s => byId[s.queue[s.idx]].set !== set || s.phase !== phase, `Skipped set ${set}`);
  };
  $('#starBtn').onclick = () => toggleStar(currentPid());
  const currentPid = () => (shownLot || game.lot)?.pid || game.queue[game.idx];
  function toggleStar(pid) {
    if (!game || !pid) return;
    if (pid in game.starred) delete game.starred[pid]; else game.starred[pid] = 0;
    if (net.role === 'client') net.stars = game.starred;
    save(); if (route === 'room') renderRoom(); if (route === 'players') renderPlayers();
  }

  const menu = $('#moreMenu');
  $('#moreBtn').onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; $('#moreBtn').setAttribute('aria-expanded', String(!menu.hidden)); };
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true; });
  $('#starSkipBtn').onclick = () => {
    const upcoming = game.queue.slice(game.idx + 1).some(id => id in game.starred);
    if (!upcoming) { toast('No starred players coming up. Tap ☆ next to a name, or star players on the Players page or in the scout report.'); return; }
    fastForward(s => s.queue[s.idx] in s.starred, 'Skipped to your next starred player');
  };
  $('#toAccelBtn').onclick = () => { menu.hidden = true; fastForward(s => s.phase === 'recall' || s.phase === 'accelerated', 'Final round'); };
  $('#toEndBtn').onclick = () => { menu.hidden = true; fastForward(null); };
  $('#endNowBtn').onclick = async () => {
    menu.hidden = true;
    if (!game || game.phase === 'done') return;
    if (!(await ask('End the auction now? Players not yet called are left out, and grades use what each team has bought.', 'End now'))) return;
    endEarly();
  };
  function endEarly() {
    clearTimeout(timer);
    const reached = game.phase === 'live' ? game.idx : DATA.players.length;
    game.endedEarly = { ph: game.phase, i: game.idx, reached };
    if (game.lot) game.lot = null;
    shownLot = null; lastEvent = null;
    game.phase = 'done';
    game.recall = null;
    finish();
  }
  $('#sound').onclick = () => { prefs.sound = !prefs.sound; savePrefs(); renderRoom(); beep(); };
  $('#restartBtn').onclick = async () => {
    menu.hidden = true;
    if (!(await ask('Throw away this auction and pick again?', 'Restart'))) return;
    if (net.role) { leaveRoom(); return; }
    clearTimeout(timer); game = null; save(); picked = []; go('teams');
  };

  document.addEventListener('keydown', e => {
    if (route !== 'room' || !game || e.target.matches('input, select, textarea') || e.metaKey || e.ctrlKey) return;
    const me = myTeams()[0];
    if (net.role === 'client') {
      if (e.key === 'b' && me) sendAct('bid');
      else if (e.key === 'p' && me) sendAct('pass');
      else if (e.key === 's') toggleStar(currentPid());
      return;
    }
    if (e.key === 'b' && me) doBid(me);
    else if (e.key === 'p' && me) doPass(me);
    else if (e.key === ' ') { e.preventDefault(); togglePause(); }
    else if (['1', '2', '3'].includes(e.key)) setSpeed(+e.key);
    else if (e.key === 's') toggleStar(currentPid());
  });
  document.addEventListener('visibilitychange', () => { if (net.role === 'host') return; if (document.hidden) clearTimeout(timer); else if (route === 'room') schedule(500); });

  // ---------- player profile ----------
  function openProfile(pid) {
    const p = byId[pid]; if (!p) return;
    profPid = pid;
    $('#profile').hidden = false;
    renderProfile();
    updateFab();
    $('#profClose').focus();
  }
  let profPid = null;
  function renderProfile() {
    const p = byId[profPid];
    const cap = p.cap === 'C' ? 'Capped' : p.cap === 'A' ? 'Associate' : 'Uncapped';
    const fair = E.fairValue(p);
    const r = v => v >= 100 ? Math.round(v / 25) * 25 : Math.round(v / 5) * 5;
    const lo = Math.max(p.base, r(fair * 0.8)), hi = Math.max(p.base, r(fair * 1.25));
    const res = game?.results[p.id];
    let status = 'Not yet called';
    if (res?.status === 'sold') status = `Sold to ${TEAM[res.team].name} for ${fmt(res.price)}${p.overseas && res.price > 1800 ? ' (salary capped at ₹18 Cr)' : ''}`;
    else if (game?.lot?.pid === p.id) status = 'On the block right now';
    else if (res?.status === 'unsold') status = game.phase === 'recall' ? 'Unsold · can be called back in the final round' : 'Unsold';
    else if (game && game.phase === 'done') status = 'Not reached';
    else if (game) {
      const at = game.queue.indexOf(p.id);
      if (at > game.idx) status = `Comes up in ${at - game.idx} ${at - game.idx === 1 ? 'lot' : 'lots'} (set ${esc(p.set)})`;
    }
    // Teams that need this role most and could still afford him.
    const fits = DATA.teams.map(t => {
      const roles = game ? E.roleCounts(game, t.id) : DATA.retained[t.id].reduce((a, x) => (a[x.role]++, a), { BAT: 0, WK: 0, AR: 0, PACE: 0, SPIN: 0 });
      const gap = E.constants.TARGET[p.role] - roles[p.role];
      const purse = game ? game.teams[t.id].purse : t.purse;
      const os = game ? 8 - E.overseasCount(game, t.id) : t.osSlots;
      const full = game ? E.count(game, t.id) >= 25 : false;
      return { t, gap, purse, ok: !full && purse >= p.base && (!p.overseas || os > 0) };
    }).filter(x => x.ok && x.gap > 0).sort((a, b) => b.gap - a.gap || b.purse - a.purse).slice(0, 4);
    const starred = game && p.id in game.starred;
    const canProxy = game && starred && game.proxyTeam && !res && game.phase !== 'done' && net.role !== 'client';
    $('#profBody').innerHTML = `
      <div class="prof-head" style="--rc:${ROLE_TINT[p.role]}">
        <div class="scr-head"><span class="hd-role">${ROLE_SHORT[p.role]}</span><span class="hd-no">#${p.sr}</span><span>${cap}</span><span>Set ${esc(p.set)}</span>${p.overseas ? '<span class="hd-os">✈ Overseas</span>' : ''}</div>
        <h2 class="prof-name" id="profName">${esc(p.name)}</h2>
      </div>
      <div class="stats prof-stats">
        <div class="stat"><b>${p.age}</b><span>age</span></div>
        <div class="stat"><b>${esc(p.country)}</b><span>country</span></div>
        <div class="stat"><b>${fmt(p.base)}</b><span>base price</span></div>
        <div class="stat"><b>${lo === hi ? fmt(lo) : range(lo, hi)}</b><span>scouts' estimate</span></div>
      </div>
      <p class="prof-status"><b>Status</b> ${status}</p>
      <div class="prof-fit"><b>Who needs a ${ROLE_ONE[p.role].toLowerCase()}</b>
        ${fits.length ? `<ul>${fits.map(f => `<li>${swatch(f.t.id)} <span>short by ${f.gap} · ${fmt(f.purse)} in hand</span></li>`).join('')}</ul>` : '<p class="hint">No team with room is short in this role.</p>'}
      </div>
      <p class="hint">Base price, age, set and capped status are from the BCCI auction register. The estimate is this game's scouts, not a prediction.</p>
      <div class="actions">
        ${game ? `<button class="btn" id="profStar">${starred ? '★ Starred' : '☆ Star this player'}</button>` : ''}
        ${canProxy ? `<label class="prof-max">Auto-bid up to <input type="number" id="profMax" min="0" step="0.05" inputmode="decimal" placeholder="Cr" value="${game.starred[p.id] ? game.starred[p.id] / 100 : ''}"> Cr</label>` : ''}
      </div>`;
    const st = $('#profStar');
    if (st) st.onclick = () => { toggleStar(p.id); renderProfile(); };
    const mx = $('#profMax');
    if (mx) mx.onchange = () => {
      const cr = parseFloat(mx.value);
      const lakh = isFinite(cr) && cr > 0 ? Math.round(cr * 100) : 0;
      if (lakh && lakh < p.base) { toast(`Max bid must be at least ${fmt(p.base)}`); mx.value = ''; game.starred[p.id] = 0; }
      else { game.starred[p.id] = lakh; if (lakh) toast(`Will bid up to ${fmt(lakh)} for ${p.name}`); }
      save();
    };
  }
  const closeProfile = () => { $('#profile').hidden = true; updateFab(); };
  $('#profClose').onclick = closeProfile;
  $('#profile').addEventListener('click', e => { if (e.target.id === 'profile') closeProfile(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#profile').hidden) closeProfile(); });
  // Any player name marked with data-profile opens the profile.
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-profile]');
    if (!b || e.target.closest('#profile')) return;
    e.preventDefault();
    openProfile(b.dataset.profile);
  });

  // ---------- final round: call back unsold players ----------
  let recallPicks = new Set();
  let recallRole = '';
  function renderRecall() {
    const box = $('#recallBody');
    if (!game || game.phase !== 'recall') {
      if (game && game.phase !== 'done') { go('room'); return; }
      box.innerHTML = '<div class="empty"><p>No final round right now.</p>' + link('room', 'Back to the auction') + '</div>';
      return;
    }
    const ai = (game.recall && game.recall.ai) || {};
    // Friends in a private room tick players too; the host sees their picks.
    const friendPicks = {};
    if (net.role) roomPeers().forEach(p => (Array.isArray(p.presence.rp) ? p.presence.rp : []).slice(0, 60).forEach(n => {
      const pid = 'p' + n; if (!byId[pid] || p.isMe) return;
      (friendPicks[pid] ||= []).push(cleanName(p.presence.nm) || 'Friend');
    }));
    if (!recallPicks.size && !renderRecall.seeded) {
      renderRecall.seeded = true;
      Object.keys(game.starred).forEach(id => { if (game.results[id]?.status === 'unsold') recallPicks.add(id); });
    }
    const unsold = game.queue.filter(id => game.results[id]?.status === 'unsold').map(id => byId[id])
      .filter(p => !recallRole || p.role === recallRole)
      .sort((a, b) => (ai[b.id] ? 1 : 0) - (ai[a.id] ? 1 : 0) || b.rating - a.rating);
    const total = new Set(Object.keys(ai).concat([...recallPicks], Object.keys(friendPicks))).size;
    const mine = myTeams();
    const host = net.role !== 'client';
    const me = mine[0];
    const meLine = me ? `${TEAM[me].name}: ${25 - E.count(game, me)} open slots · ${8 - E.overseasCount(game, me)} overseas · ${fmt(game.teams[me].purse)} left` : 'You are watching.';
    box.innerHTML = `
      <div class="card recall-head">
        <div>
          <div class="h3">Final round</div>
          <h2 class="h2">Call back unsold players</h2>
          <p class="hint" style="margin:6px 0 0">Computer teams have named ${Object.keys(ai).length} players they want called again. Tick anyone else you need. Only these players come back, in a quick final round.</p>
          <p class="recall-me">${esc(meLine)}</p>
        </div>
        <div class="recall-actions">
          ${host ? `<button class="btn primary lg" id="recallGo">Start final round · ${total}</button><button class="btn ghost" id="recallEnd">End the auction instead</button>` : '<p class="hint">The host starts the final round. Your ticks are shown to them.</p>'}
        </div>
      </div>
      <div class="filters" style="margin:14px 0 8px">
        <select id="recallRole" aria-label="Role"><option value="">All roles</option>${Object.keys(ROLE_NAME).map(r => `<option value="${r}" ${recallRole === r ? 'selected' : ''}>${ROLE_NAME[r]}</option>`).join('')}</select>
        <span class="hint" style="align-self:center">${unsold.length} unsold players shown</span>
      </div>
      <div class="table-wrap"><table class="players recall">
        <thead><tr><th></th><th>Player</th><th>Role</th><th class="num">Base</th><th>Asked for by</th></tr></thead>
        <tbody>${unsold.map(p => {
          const by = (ai[p.id] || []).map(t => swatch(t)).join(' ');
          const fr = (friendPicks[p.id] || []).map(n => `<span class="chip">${esc(n)}</span>`).join(' ');
          const locked = !!ai[p.id];
          const on = locked || recallPicks.has(p.id) || (host && friendPicks[p.id]);
          return `<tr class="${on ? 'on' : ''}">
            <td><input type="checkbox" data-recall="${p.id}" ${on ? 'checked' : ''} ${locked || (host && friendPicks[p.id] && !recallPicks.has(p.id)) ? 'disabled' : ''} aria-label="Call back ${esc(p.name)}"></td>
            <td><div class="pname"><button class="link" data-profile="${p.id}">${p.id in game.starred ? '★ ' : ''}${esc(p.name)}</button>${p.overseas ? '<span class="os"> ✈</span>' : ''}</div><div class="sub">${esc(p.country)} · ${p.cap === 'C' ? 'Capped' : p.cap === 'A' ? 'Associate' : 'Uncapped'} · Age ${p.age} · Set ${esc(p.set)}</div></td>
            <td>${ROLE_ONE[p.role]}</td>
            <td class="num">${fmt(p.base)}</td>
            <td>${by}${fr}${recallPicks.has(p.id) ? ' <span class="chip">You</span>' : ''}${!by && !fr && !recallPicks.has(p.id) ? '<span class="muted">—</span>' : ''}</td>
          </tr>`;
        }).join('') || '<tr><td colspan="5" class="empty-li">No unsold players in this role.</td></tr>'}</tbody>
      </table></div>`;
    $('#recallRole').onchange = e => { recallRole = e.target.value; renderRecall(); };
    $$('[data-recall]', box).forEach(c => c.onchange = () => {
      if (c.checked) recallPicks.add(c.dataset.recall); else recallPicks.delete(c.dataset.recall);
      if (net.role === 'client') net.ch.presence({ rp: [...recallPicks].map(id => +id.slice(1)).slice(0, 60) }).catch(() => {});
      renderRecall();
    });
    if (host) {
      $('#recallGo').onclick = () => {
        const extra = [...recallPicks].concat(Object.keys(friendPicks));
        recallPicks = new Set(); renderRecall.seeded = false;
        const ev = E.startAccelerated(game, extra);
        save();
        if (ev.type === 'done') { finish(); return; }
        shownLot = game.lot; lastEvent = ev;
        go('room');
        schedule(600);
      };
      $('#recallEnd').onclick = async () => {
        if (!(await ask('End the auction without a final round?', 'End auction'))) return;
        game.recall = { ai: {} };
        E.startAccelerated(game, []);
        recallPicks = new Set();
        finish();
      };
    }
  }

  // ---------- private rooms (2 to 10 players online) ----------
  /*
   * Uses the page's live "room" capability when it is hosted on claude.ai.
   * Presence only: each person publishes one small object. The host's object
   * carries the whole auction (st); a player's carries their name, team and
   * their latest action (a). The host runs the engine and applies actions;
   * guests rebuild the game from the host's snapshot (the queue comes from the seed).
   */
  let roomApi = null, roomChecked = false, roomTries = 0;
  // What happened while connecting, shown in plain words so problems can be reported.
  const roomDiag = { hosted: null, use: 'not tried', link: null, join: null, err: null };
  function diagText() {
    const parts = [
      'page on claude.ai: ' + (roomDiag.hosted === null ? 'checking' : roomDiag.hosted ? 'yes' : 'no'),
      'room service: ' + roomDiag.use,
      roomDiag.link === null ? null : 'connected: ' + (roomDiag.link ? 'yes' : 'no'),
      roomDiag.join ? 'joining: ' + roomDiag.join : null,
      roomDiag.err ? 'error: ' + roomDiag.err : null,
    ].filter(Boolean);
    return parts.join(' · ');
  }
  // claude.ai may attach window.claude a moment after this script runs, and use() can take a while
  // to answer, so wait for it rather than deciding on the first check.
  function waitForClaude(ms) {
    return new Promise(resolve => {
      const t0 = Date.now();
      (function poll() {
        if (window.claude && typeof window.claude.use === 'function') return resolve(window.claude);
        if (Date.now() - t0 > ms) return resolve(null);
        setTimeout(poll, 200);
      })();
    });
  }
  async function connectRoomApi() {
    roomChecked = false; roomTries++;
    if (route === 'teams') renderNetBox();
    // On the website there is no claude.ai to wait for: go straight to the relay.
    const c = PATH_MODE ? null : await waitForClaude(roomTries > 1 ? 4000 : 10000);
    roomDiag.hosted = !!c;
    let r = null;
    if (c) {
      roomDiag.use = 'asking';
      try {
        r = await Promise.race([c.use('room'), new Promise(res => setTimeout(() => res(undefined), 70000))]);
        roomDiag.use = r ? 'available' : r === undefined ? 'no answer after 70 s' : 'not offered in this view';
      } catch (e) { r = null; roomDiag.use = 'failed (' + String(e && (e.code || e.message) || e).slice(0, 60) + ')'; }
    } else roomDiag.use = 'not on claude.ai';
    roomApi = r || null;
    // Off claude.ai (GitHub Pages, the custom domain): use the public relay instead.
    if (!c && window.MqttRoom && typeof WebSocket !== 'undefined') {
      roomApi = { transport: 'relay' };
      roomDiag.use = 'online relay';
    }
    if (roomApi && roomApi.transport !== 'relay') {
      try {
        roomApi.onConnection(ok => { roomDiag.link = ok; if (route === 'lobby') renderLobby(); if (route === 'teams') renderNetBox(); },
          e => { roomDiag.err = e && e.code; roomDiag.link = false; if (route === 'lobby') renderLobby(); if (route === 'teams') renderNetBox(); });
      } catch {}
    }
    roomChecked = true;
    if (route === 'teams') renderNetBox();
  }
  connectRoomApi();

  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  const cleanName = v => String(v || '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 18);

  function roomPeers() {
    if (!net.ch) return [];
    return net.ch.peers().filter(p => p.presence && p.presence.g === 'ipl27' && (!net.filter || p.presence.rc === net.code));
  }
  // Display name of the person playing a team in this room (untrusted text: always escape).
  function netName(team) {
    if (!net.role) return '';
    const p = roomPeers().find(x => (net.teamOf[x.peer] || x.presence.tm) === team && !x.isMe);
    return p ? cleanName(p.presence.nm) : '';
  }

  function renderNetBox() {
    const box = $('#netBox');
    if (!box) return;
    if (net.role) {
      box.innerHTML = `<div class="card net-card"><div><b>You are in room ${esc(net.code)}</b><div class="hint" style="margin:2px 0 0">${net.role === 'host' ? 'You are the host.' : 'Waiting for the host.'}</div></div>${link(game && net.started ? 'room' : 'lobby', 'Back to the room')}</div>`;
      return;
    }
    if (!roomChecked) { box.innerHTML = '<div class="card net-card"><div><b>Private room</b><div class="hint" style="margin:2px 0 0">Connecting to the room service…</div></div></div>'; return; }
    if (!roomApi) {
      const hosted = !!(window.claude && typeof window.claude.use === 'function');
      box.innerHTML = `<div class="card net-card"><div><b>Private room</b><div class="hint" style="margin:2px 0 0">${hosted
        ? 'Online rooms could not connect in this view. Open the game in its own browser tab on claude.ai while signed in (not the chat side panel), then try again. Friends need access to the page too.'
        : 'Online rooms work only in the copy of this game hosted on claude.ai. Here you can still play on one device with "Same device".'}</div></div>${hosted ? '<button class="btn" id="netRetry">Try again</button>' : ''}</div>`;
      const rt = $('#netRetry'); if (rt) rt.onclick = () => connectRoomApi();
      return;
    }
    box.innerHTML = `<div class="card net-card">
      <div class="net-intro"><b>${linkCode ? `You're invited to room ${esc(linkCode)}` : 'Play with friends online'}</b><div class="hint" style="margin:2px 0 0">${linkCode ? 'Enter your name and join.' : 'Create a private room for 2 to 10 players, or join one with its code.'}</div></div>
      <div class="net-form">
        <input id="netName" maxlength="18" placeholder="Your name" aria-label="Your name" value="${esc(net.name || prefs.name || '')}">
        <button class="btn primary" id="netCreate">Create room</button>
        <span class="or" aria-hidden="true">or</span>
        <input id="netCode" maxlength="5" placeholder="CODE" aria-label="Room code" autocapitalize="characters" value="${esc(linkCode || '')}">
        <button class="btn${linkCode ? ' primary' : ''}" id="netJoin">${linkCode ? 'Join room ' + esc(linkCode) : 'Join'}</button>
      </div>
    </div>`;
    $('#netCreate').onclick = () => enterRoom(newCode(), 'host');
    $('#netJoin').onclick = () => {
      const code = $('#netCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 5) { toast('Room codes have 5 letters or digits'); return; }
      enterRoom(code, 'player');
    };
  }

  async function enterRoom(code, role) {
    const name = cleanName($('#netName')?.value);
    if (!name) { toast('Add your name first'); $('#netName')?.focus(); return; }
    prefs.name = name; savePrefs();
    if (role === 'host' && game && game.phase !== 'done' && !(await ask('Hosting a room ends the auction you have in progress here. Continue?', 'Host room'))) return;
    let ch = null, filter = false;
    const btns = $$('#netCreate, #netJoin'); btns.forEach(b => { b.disabled = true; });
    if (roomApi.transport === 'relay') toast('Connecting to the room…');
    try {
      if (roomApi.transport === 'relay') {
        // The host takes the first relay that echoes back, and writes it into the code's first
        // character; guests read it from there, so a room never splits across relays.
        const count = window.MqttRoom.brokers().length;
        const conn = await window.MqttRoom.open(role === 'host' ? {} : { index: CODE_CHARS.indexOf(code[0]) % count });
        if (role === 'host') {
          const firsts = [...CODE_CHARS].filter((ch0, i) => i % count === conn.index);
          code = firsts[Math.floor(Math.random() * firsts.length)] + code.slice(1);
        }
        ch = conn.room('ipl27-' + code.toLowerCase());
        roomDiag.join = 'relay ' + conn.server;
      } else {
        ch = await roomApi.join('ipl27-' + code.toLowerCase());
        roomDiag.join = 'own room';
      }
    }
    catch (e) {
      if (roomApi.transport === 'relay') {
        roomDiag.err = String(e && (e.code || e.message) || 'failed');
        btns.forEach(b => { b.disabled = false; });
        renderNetBox();
        toast('Could not reach the room server. Check your connection and try again.');
        return;
      }
      ch = roomApi; filter = true; roomDiag.join = 'shared lobby (' + String(e && e.code || 'refused') + ')'; // fall back to the shared lobby, filtered by code
    }
    btns.forEach(b => { b.disabled = false; });
    try { console.info('[room]', diagText(), '· code', code); } catch {}
    if (ch.onConnection) { try { ch.onConnection(ok => { roomDiag.link = ok; if (route === 'lobby') renderLobby(); }); } catch {} }
    Object.assign(net, { role, code, ch, filter, name, myTeam: null, lastSeq: {}, teamOf: {}, seq: 0, lastSnap: '', started: false, hostSeen: Date.now(), pending: null, stars: {} });
    clearTimeout(timer);
    if (role === 'client' || role === 'player') net.role = 'client';
    await ch.presence({ g: 'ipl27', rc: code, nm: name, rl: role === 'host' ? 'host' : 'player', tm: null, a: null, st: null }).catch(e => { roomDiag.err = 'presence ' + (e && e.code || 'failed'); });
    net.unsub.push(ch.onPeers(onPeersChange, () => { toast('Lost the connection to the room'); }));
    track(role === 'host' ? 'room_create' : 'room_join', { relay: roomApi.transport === 'relay' ? 'mqtt' : 'claude' });
    linkCode = null;
    go('lobby', true);
  }

  async function leaveRoom(silent) {
    net.unsub.forEach(u => { try { u(); } catch {} });
    net.unsub = [];
    try { if (net.filter) await net.ch.presence({ g: null, rc: null, nm: null, rl: null, tm: null, a: null, st: null }); else await net.ch.leave(); } catch {}
    const wasClient = net.role === 'client';
    Object.assign(net, { role: null, code: null, ch: null, started: false, myTeam: null });
    clearTimeout(timer);
    if (wasClient) { game = load(); shownLot = null; lastEvent = null; }
    else if (game && game.net) { delete game.net; game.humans = game.proxyTeam ? [game.proxyTeam] : []; save(); }
    if (!silent) toast('You left the room');
    go('teams');
  }

  function renderLobby() {
    const box = $('#lobbyBody');
    if (!net.role) { go('teams'); return; }
    const peers = roomPeers();
    const host = peers.find(p => p.presence.rl === 'host');
    const taken = {};
    peers.forEach(p => { if (p.presence.tm && !p.isMe) taken[p.presence.tm] = cleanName(p.presence.nm) || 'Someone'; });
    const players = peers.filter(p => p.presence.rl);
    const picked = players.filter(p => p.presence.tm);
    const dupes = picked.length !== new Set(picked.map(p => p.presence.tm)).size;
    const ready = players.length >= 2 && players.length <= 10 && picked.length === players.length && !dupes;
    const why = players.length < 2 ? 'Waiting for at least one friend to join' : players.length > 10 ? 'Rooms hold at most 10 players' : picked.length < players.length ? 'Waiting for everyone to pick a franchise' : dupes ? 'Two players picked the same franchise' : 'Everyone is ready';
    box.innerHTML = `
      <div class="lobby-head card">
        <div>
          <div class="h3">Private room</div>
          <div class="room-code">${esc(net.code)}</div>
          <div class="hint">Friends open this page, choose Join and enter this code. 2 to 10 players; the computer plays every franchise nobody picks.</div>
        </div>
        <div class="row gap-s"><button class="btn primary" id="copyLink">Share invite link</button><button class="btn" id="copyCode">Copy code</button><button class="btn ghost danger" id="leaveRoom">Leave room</button></div>
      </div>
      <div class="lobby-grid">
        <div class="card">
          <h3 class="h3">Players · ${players.length}/10</h3>
          <ol class="log">${players.map(p => `<li><span class="name">${esc(cleanName(p.presence.nm) || 'Someone')}${p.isMe ? ' <span class="muted">(you)</span>' : ''}${p.presence.rl === 'host' ? ' <span class="chip">Host</span>' : ''}</span>${p.presence.tm && TEAM[p.presence.tm] ? swatch(p.presence.tm) : '<span class="muted">picking…</span>'}</li>`).join('')}</ol>
          ${!host && net.role === 'client' ? '<p class="hint">No host in this room yet. Check the code with whoever created it.</p>' : ''}
        </div>
        <div class="card">
          <h3 class="h3">Pick your franchise</h3>
          <div class="pick-grid">${DATA.teams.map(t => `<button class="pick${net.myTeam === t.id ? ' on' : ''}" data-pick="${t.id}" ${taken[t.id] ? 'disabled' : ''} title="${esc(t.name)}">${paddle(t.id)}<span>${taken[t.id] ? esc(taken[t.id]) : fmt(t.purse)}</span></button>`).join('')}</div>
        </div>
      </div>
      ${net.role === 'host' ? `<div class="start-bar"><button class="btn primary lg" id="roomStart" ${ready ? '' : 'disabled'}>Start auction</button></div><p class="hint" style="text-align:center">${why}</p>` : `<p class="hint" style="text-align:center">${net.myTeam ? 'Ready. The host will start the auction.' : 'Pick a franchise, then wait for the host to start.'}</p>`}`;
    $('#copyLink').onclick = async () => {
      const url = PATH_MODE ? location.origin + BASE + 'room-' + net.code.toLowerCase() : null;
      const text = url ? `Join my IPL 2027 mock auction: ${url}` : `Join my IPL 2027 mock auction. Room code: ${net.code}`;
      if (navigator.share) { try { await navigator.share({ title: 'Play IPL Auction 2027 FREE [Mock Draft]', text, url: url || undefined }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(url || net.code); toast(url ? 'Invite link copied' : 'Code copied'); } catch { toast(url || `The code is ${net.code}`); }
    };
    $('#copyCode').onclick = async () => { try { await navigator.clipboard.writeText(net.code); toast('Code copied'); } catch { toast(`The code is ${net.code}`); } };
    $('#leaveRoom').onclick = () => leaveRoom();
    $$('[data-pick]', box).forEach(b => b.onclick = () => {
      net.myTeam = b.dataset.pick;
      net.ch.presence({ tm: net.myTeam }).catch(() => {});
      renderLobby();
    });
    const st = $('#roomStart');
    if (st) st.onclick = startRoomGame;
  }

  function startRoomGame() {
    const players = roomPeers().filter(p => p.presence.rl && p.presence.tm && TEAM[p.presence.tm]);
    net.teamOf = {};
    players.forEach(p => { net.teamOf[p.peer] = p.presence.tm; });
    const humans = [...new Set(players.map(p => p.presence.tm))];
    game = E.newGame({ humans, proxyTeam: net.myTeam });
    game.net = true;
    track('room_auction_start', { players: humans.length });
    shownLot = null; lastEvent = null; paused = false; net.started = true;
    save();
    go('room');
    schedule(600);
  }

  // Host → everyone: the whole auction in one small object.
  let bcPending = false;
  function broadcast() {
    if (net.role !== 'host' || !net.started || !game || bcPending) return;
    bcPending = true;
    setTimeout(() => {
      bcPending = false;
      if (net.role !== 'host' || !game) return;
      let st = snapshot(10);
      let json = JSON.stringify(st);
      if (json.length > 3500) { st = snapshot(3); json = JSON.stringify(st); }
      if (json === net.lastSnap) return;
      net.lastSnap = json;
      net.ch.presence({ st }).catch(() => {});
    }, 30);
  }
  function snapshot(histN) {
    const lot = shownLot || game.lot;
    const hm = !!(lot && !game.lot && game.results[lot.pid]);
    const so = [];
    for (let i = game.log.length - 1; i >= 0; i--) {
      const e = game.log[i];
      if (e.status === 'sold') so.push([+e.pid.slice(1), e.team, e.price, e.phase === 'accelerated' ? 1 : 0, e.bids || 0]);
    }
    let L = null;
    if (lot) {
      const amt = game.lot === lot ? E.nextAmount(game) : 0;
      L = { p: +lot.pid.slice(1), b: lot.bid, l: lot.leader, ps: lot.passed, h: lot.history.slice(-histN).map(x => [x.team, x.amt, x.auto ? 1 : 0]), i: Object.keys(lot.vals).filter(t => (lot.vals[t] || 0) >= amt) };
    }
    const ev = lastEvent ? { t: lastEvent.type, n: lastEvent.n || 0, tm: lastEvent.team || null, a: lastEvent.amt || 0, au: lastEvent.auto ? 1 : 0 } : null;
    const rc = game.phase === 'recall' && game.recall ? Object.fromEntries(Object.entries(game.recall.ai).map(([pid, t]) => [pid.slice(1), t])) : undefined;
    const aq = game.accQueue ? game.accQueue.map(id => +id.slice(1)) : undefined;
    const ee = game.endedEarly ? { ph: game.endedEarly.ph, i: game.endedEarly.i } : undefined;
    return { s: game.seed, hu: game.humans, ph: game.phase, i: game.idx, so, lot: L, hm, ev, sp: prefs.speed, pa: paused ? 1 : 0, rc, aq, ee };
  }

  // Guest: rebuild a full game from the host's snapshot.
  function mirror(st) {
    const g = E.newGame({ humans: (st.hu || []).filter(t => TEAM[t]), seed: st.s });
    g.proxyTeam = null;
    const liveQ = g.queue.slice();
    const soldLive = {}, soldAcc = {};
    for (const row of st.so || []) {
      const [n, team, price, acc, bids] = row;
      const pid = 'p' + n;
      if (!byId[pid] || !TEAM[team]) continue;
      g.teams[team].bought.push({ pid, price, round: acc ? 'accelerated' : 'live' });
      g.teams[team].purse -= price;
      (acc ? soldAcc : soldLive)[pid] = { status: 'sold', team, price, bids };
    }
    const results = {}, log = [];
    const ee = st.ee && typeof st.ee.i === 'number' ? st.ee : null;
    const liveDone = st.ph === 'live' ? st.i : ee && ee.ph === 'live' ? ee.i : liveQ.length;
    for (let k = 0; k < liveDone; k++) {
      const pid = liveQ[k];
      results[pid] = soldLive[pid] || { status: 'unsold' };
      log.unshift({ pid, ...results[pid], phase: 'live' });
    }
    const accQ = (st.aq || []).map(n => 'p' + n).filter(pid => byId[pid]);
    const accDone = st.ph === 'accelerated' ? st.i : ee ? (ee.ph === 'accelerated' ? ee.i : 0) : st.ph === 'done' ? accQ.length : 0;
    for (let k = 0; k < accDone; k++) {
      const pid = accQ[k];
      if (soldAcc[pid]) results[pid] = soldAcc[pid];
      if (soldAcc[pid] || st.ph === 'accelerated') log.unshift({ pid, ...(soldAcc[pid] || { status: 'unsold' }), phase: 'accelerated' });
    }
    g.queue = st.ph === 'accelerated' ? accQ : liveQ;
    if (st.aq) g.accQueue = accQ;
    if (st.ph === 'recall') g.recall = { ai: Object.fromEntries(Object.entries(st.rc || {}).map(([n, t]) => ['p' + n, (t || []).filter(x => TEAM[x])])) };
    g.phase = st.ph; g.idx = st.i; g.results = results; g.log = log;
    if (ee) g.endedEarly = { ph: ee.ph, i: ee.i, reached: ee.ph === 'live' ? ee.i : DATA.players.length };
    g.starred = net.stars;
    let L = null;
    if (st.lot && byId['p' + st.lot.p]) {
      const vals = {};
      DATA.teams.forEach(t => { if (!g.humans.includes(t.id)) vals[t.id] = (st.lot.i || []).includes(t.id) ? 1e9 : 0; });
      L = { pid: 'p' + st.lot.p, bid: st.lot.b, leader: st.lot.l, passed: st.lot.ps || [], history: (st.lot.h || []).map(([team, amt, au]) => ({ team, amt, auto: !!au })), idle: 0, vals };
    }
    g.lot = st.hm ? null : L;
    return { g, L };
  }

  function onPeersChange(change) {
    const peers = roomPeers();
    if (net.role === 'host') {
      // Apply each player's newest action once.
      for (const p of peers) {
        const a = p.presence.a;
        if (p.isMe || !a || typeof a.s !== 'number' || a.s <= (net.lastSeq[p.peer] || 0)) continue;
        net.lastSeq[p.peer] = a.s;
        const team = net.teamOf[p.peer];
        if (!game || !game.lot || !team || !game.humans.includes(team) || +game.lot.pid.slice(1) !== a.l) continue;
        if (a.k === 'bid' && a.m === E.nextAmount(game)) doBid(team);
        else if (a.k === 'pass') doPass(team);
      }
      // A player who reconnects (phone woke up) gets their franchise back.
      if (net.started && game) {
        for (const j of change.joined || []) {
          const team = net.teamOf[j.peer];
          if (team && !game.humans.includes(team) && game.phase !== 'done') {
            game.humans = game.humans.concat(team);
            if (game.lot) delete game.lot.vals[team];
            toast(`${TEAM[team].name}'s player is back.`);
          }
        }
      }
      // A player who leaves mid-auction hands their franchise to the computer.
      if (net.started && game) {
        for (const left of change.left || []) {
          const team = net.teamOf[left.peer];
          if (team && game.humans.includes(team)) {
            game.humans = game.humans.filter(t => t !== team);
            if (game.lot) game.lot.vals[team] = 0;
            toast(`${TEAM[team].name}'s player left. The computer takes over until they are back.`);
          }
        }
      }
      if (!net.started && route === 'lobby') renderLobby();
      if (net.started && route === 'room') renderRoom();
      if (route === 'recall') renderRecall();
      return;
    }
    // Guest
    const host = peers.find(p => p.presence.rl === 'host');
    if (host) net.hostSeen = Date.now();
    const st = host && host.presence.st;
    if (st && typeof st.s === 'number') {
      const json = JSON.stringify(st);
      if (json !== net.lastSnap) {
        net.lastSnap = json;
        const firstStart = !net.started;
        net.started = true;
        const { g, L } = mirror(st);
        game = g; shownLot = L; net.hostSpeed = st.sp; paused = !!st.pa;
        lastEvent = st.ev ? { type: st.ev.t, n: st.ev.n, team: st.ev.tm, amt: st.ev.a, auto: !!st.ev.au } : null;
        if (net.pending && (!L || L.pid !== 'p' + net.pending.l || (L.leader && L.bid >= net.pending.m))) net.pending = null;
        if (firstStart) { go(game.phase === 'recall' ? 'recall' : 'room'); return; }
        if (game.phase === 'recall') { if (route !== 'recall' && route === 'room') go('recall'); else if (route === 'recall') renderRecall(); return; }
        if (route === 'recall') { go('room'); return; }
        if (game.phase === 'done' && route === 'room') { toast('Auction complete'); go('results'); return; }
        if (route === 'room') renderRoom(!!st.hm);
        else if (route === 'squad') renderSquad();
        else if (route === 'results') renderResults();
      }
    } else if (!net.started && route === 'lobby') renderLobby();
    checkHost();
  }

  // Guest: if the host goes quiet (a locked phone), wait up to two minutes before ending the room.
  let hostTimer = 0, hostWarned = false;
  function checkHost() {
    if (net.role !== 'client' || !net.started) return;
    const host = roomPeers().find(p => p.presence.rl === 'host');
    if (host) { net.hostSeen = Date.now(); if (hostWarned) { hostWarned = false; toast('The host is back'); } return; }
    const gone = Date.now() - net.hostSeen;
    if (gone > 120000) { toast('The host did not come back. The room has ended.'); leaveRoom(true); return; }
    if (gone > 6000 && !hostWarned) { hostWarned = true; toast('The host has disconnected. Waiting for them to come back…'); }
    clearTimeout(hostTimer); hostTimer = setTimeout(checkHost, 5000);
  }

  // Guest → host: my bid or pass, for the player on the block right now.
  function sendAct(kind) {
    if (!game || !game.lot || !myTeams().length) return;
    const amt = E.nextAmount(game);
    net.seq++;
    const a = { s: net.seq, l: +game.lot.pid.slice(1), k: kind, m: amt };
    if (kind === 'bid') { net.pending = a; beep(760); }
    net.ch.presence({ a }).catch(() => toast('Could not reach the room'));
    renderRoom();
  }

  // ---------- scout report ----------
  // What a franchise needed walking into the auction, what is still open, and who the scouts like.
  const ROLE_WANT = { BAT: 'Batters', WK: 'Wicketkeepers', AR: 'All-rounders', PACE: 'Pace bowlers', SPIN: 'Spinners' };
  let scoutTeam = null;
  function scoutNeeds(roles, open, osOpen) {
    const T = E.constants.TARGET;
    // Share the open slots out by how far each role is below a balanced 25.
    const gaps = Object.keys(T).map(r => ({ r, have: roles[r], want: T[r], gap: Math.max(0, T[r] - roles[r]) }));
    const total = gaps.reduce((a, g) => a + g.gap, 0) || 1;
    gaps.forEach(g => {
      g.need = g.gap === 0 ? 0 : Math.max(1, Math.round(g.gap / total * open));
      g.level = g.gap >= 3 ? 'High' : g.gap === 2 ? 'Medium' : g.gap === 1 ? 'Low' : '—';
    });
    return gaps.sort((a, b) => b.gap - a.gap);
  }
  function scoutReport(teamId) {
    const t = TEAM[teamId];
    const startRoles = { BAT: 0, WK: 0, AR: 0, PACE: 0, SPIN: 0 };
    DATA.retained[teamId].forEach(r => startRoles[r.role]++);
    const startOS = DATA.retained[teamId].filter(r => r.overseas).length;
    const startSize = DATA.retained[teamId].length;
    const live = game && game.teams[teamId];
    const roles = live ? E.roleCounts(game, teamId) : startRoles;
    const purse = live ? game.teams[teamId].purse : t.purse;
    const size = live ? E.count(game, teamId) : startSize;
    const os = live ? E.overseasCount(game, teamId) : startOS;
    const open = 25 - size, osOpen = 8 - os;
    const startNeeds = scoutNeeds(startRoles, t.slots, t.osSlots);
    const nowNeeds = scoutNeeds(roles, open, osOpen);
    const nowBy = Object.fromEntries(nowNeeds.map(n => [n.r, n]));
    const progressed = live && (game.idx > 0 || game.phase !== 'live');

    // Recommendations: players still to come, in the roles this team needs, that it can afford.
    const wanted = new Set(nowNeeds.filter(n => n.gap > 0).map(n => n.r));
    const weight = r => (nowBy[r]?.gap || 0);
    const maxBid = Math.max(0, purse - 30 * Math.max(0, 17 - size));
    const pool = DATA.players.filter(p => {
      if (game && game.results[p.id]?.status === 'sold') return false;
      if (p.overseas && osOpen <= 0) return false;
      return wanted.has(p.role) || !wanted.size;
    }).map(p => {
      const fair = E.fairValue(p);
      const r = v => v >= 100 ? Math.round(v / 25) * 25 : Math.round(v / 5) * 5;
      const lo = Math.max(p.base, r(fair * 0.8)), hi = Math.max(p.base, r(fair * 1.25));
      return { p, fair, lo, hi, score: p.rating + weight(p.role) * 4 };
    }).filter(x => x.lo <= maxBid);
    const marquee = pool.filter(x => x.p.rating >= 74 && x.lo <= purse * 0.7).sort((a, b) => b.score - a.score).slice(0, 4);
    const used = new Set(marquee.map(x => x.p.id));
    const value = pool.filter(x => !used.has(x.p.id) && x.p.rating >= 60 && x.hi <= Math.max(200, purse * 0.2)).sort((a, b) => (b.p.rating / b.hi) - (a.p.rating / a.hi) || b.score - a.score).slice(0, 4);
    value.forEach(x => used.add(x.p.id));
    const backup = pool.filter(x => !used.has(x.p.id) && x.p.base <= 50 && x.hi <= 150).sort((a, b) => b.score - a.score).slice(0, 4);
    const top = nowNeeds.filter(n => n.gap > 0).slice(0, 2).map(n => ROLE_WANT[n.r].toLowerCase());
    const plan = open <= 0 ? 'Squad is full. Nothing more to buy.'
      : `${fmt(purse)} for ${open} open ${open === 1 ? 'slot' : 'slots'} (${fmt(Math.floor(purse / Math.max(1, open)))} a slot on average). ` +
        (marquee[0] && purse >= 1200 ? `There is room for one big signing up to about ${fmt(Math.round(purse * 0.55 / 25) * 25)}, keeping the rest for depth. ` : purse < 1000 ? 'Money is tight: go for value and uncapped depth rather than a bidding war. ' : '') +
        (top.length ? `Priority: ${top.join(', then ')}.` : 'The squad is balanced; buy the best available.') +
        (osOpen <= 0 ? ' No overseas slots left.' : ` ${osOpen} overseas ${osOpen === 1 ? 'slot' : 'slots'} open.`);
    const row = x => `<li><span class="name"><button class="link" data-profile="${x.p.id}">${x.p.id in (game?.starred || {}) ? '★ ' : ''}${esc(x.p.name)}</button>${x.p.overseas ? '<span class="os"> ✈</span>' : ''}<span class="sub">${ROLE_ONE[x.p.role]} · Set&nbsp;${esc(x.p.set)} · <span style="white-space:nowrap">base ${fmt(x.p.base)}</span></span></span><span class="amt">${range(x.lo, x.hi)}</span>${game ? `<button class="icon-btn star sm" data-sstar="${x.p.id}" aria-pressed="${x.p.id in game.starred}" aria-label="Star ${esc(x.p.name)}">${x.p.id in game.starred ? '★' : '☆'}</button>` : ''}</li>`;
    const group = (title, list, empty) => `<div class="scout-group"><h3 class="h3">${title}</h3><ol class="log scout-list">${list.length ? list.map(row).join('') : `<li class="empty-li">${empty}</li>`}</ol></div>`;
    return `
      <div class="scout-head" style="--c:${t.color}">${paddle(teamId)}<div><b>${esc(t.name)}</b><div class="hint" style="margin:2px 0 0">${progressed ? 'Needs at the start, and what is still open now' : 'Needs going into the auction'}</div></div></div>
      <div class="stats scout-stats">
        <div class="stat"><b>${fmt(t.purse)}</b><span>purse at the start${progressed ? ` · ${fmt(purse)} now` : ''}</span></div>
        <div class="stat"><b>${t.slots}</b><span>open slots at the start${progressed ? ` · ${open} now` : ''}</span></div>
        <div class="stat"><b>${t.osSlots}</b><span>overseas slots at the start${progressed ? ` · ${osOpen} now` : ''}</span></div>
        <div class="stat"><b>${startSize}</b><span>retained players${startSize >= 18 ? ' · minimum 18 met' : ` · needs ${18 - startSize} to reach 18`}</span></div>
      </div>
      <table class="needs"><thead><tr><th>Role</th><th class="num">Retained</th><th class="num">Balanced 25</th><th>Need at start</th>${progressed ? '<th>Still open</th>' : ''}</tr></thead>
        <tbody>${startNeeds.map(n => `<tr><td>${ROLE_WANT[n.r]}</td><td class="num">${n.have}</td><td class="num">${n.want}</td><td><span class="lvl lvl-${n.level.toLowerCase().replace('—', 'none')}">${n.gap ? `${n.level} · ${n.gap}` : 'Covered'}</span></td>${progressed ? `<td>${nowBy[n.r].gap ? `${nowBy[n.r].gap} more` : '<span class="muted">Covered</span>'}</td>` : ''}</tr>`).join('')}</tbody></table>
      <details class="retained"><summary>Retained players · ${startSize}</summary>
        <div class="ret-groups">${Object.keys(ROLE_WANT).map(r => { const list = DATA.retained[teamId].filter(x => x.role === r); return `<div><b>${ROLE_WANT[r]} · ${list.length}</b><span>${list.map(x => esc(x.name) + (x.overseas ? ' ✈' : '')).join(', ') || '—'}</span></div>`; }).join('')}</div>
      </details>
      <div class="scout-plan"><b>Scouts' plan</b><p>${plan}</p></div>
      <div class="scout-groups">
        ${group('Marquee targets', marquee, 'No marquee player fits this purse.')}
        ${group('Value picks', value, 'No value picks left in these roles.')}
        ${group('Cheap depth', backup, 'No cheap options left.')}
      </div>
      <p class="hint">Price ranges are the scouts' estimate of what it will take, not a promise. ${game ? 'Star a player here to be reminded when he comes up.' : 'Start the auction to star players.'}</p>`;
  }
  function range(lo, hi) {
    if (lo === hi) return fmt(lo);
    if (lo >= 100) return `₹${(lo / 100).toFixed(2).replace(/\.?0+$/, '')}–${(hi / 100).toFixed(2).replace(/\.?0+$/, '')} Cr`;
    if (hi < 100) return `₹${lo}–${hi} L`;
    return `${fmt(lo)}–${fmt(hi)}`;
  }
  function openScout(teamId) {
    if (!prefs.scoutSeen) { prefs.scoutSeen = true; savePrefs(); }
    scoutTeam = teamId || myTeams()[0] || net.myTeam || picked[picked.length - 1] || squadTeam || 'CSK';
    $('#scout').hidden = false;
    updateFab();
    renderScout();
    $('#scoutClose').focus();
  }
  function renderScout() {
    $('#scoutTabs').innerHTML = DATA.teams.map(t => `<button role="tab" aria-selected="${t.id === scoutTeam}" data-scout="${t.id}"><span class="dot" style="background:${t.color}"></span>${t.id}</button>`).join('');
    $('#scoutBody').innerHTML = scoutReport(scoutTeam);
  }
  $('#scoutTabs').addEventListener('click', e => { const b = e.target.closest('[data-scout]'); if (b) { scoutTeam = b.dataset.scout; renderScout(); } });
  $('#scoutBody').addEventListener('click', e => { const b = e.target.closest('[data-sstar]'); if (b) { toggleStar(b.dataset.sstar); renderScout(); } });
  const closeScout = () => { $('#scout').hidden = true; updateFab(); };
  $('#scoutClose').onclick = closeScout;
  $('#scout').addEventListener('click', e => { if (e.target.id === 'scout') closeScout(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#scout').hidden) closeScout(); });
  $('#scoutFab').onclick = () => openScout();
  // Rules start folded on phones so the franchise picker stays close.
  if (matchMedia('(max-width: 760px)').matches) document.querySelector('.rules-card')?.removeAttribute('open');
  $('#fabTipX').onclick = () => { prefs.scoutSeen = true; savePrefs(); updateFab(); };
  $('#fabTip').addEventListener('click', e => { if (!e.target.closest('#fabTipX')) openScout(); });
  // The floating scout button is there whenever there is a team to scout for.
  function updateFab() {
    const view = route === 'how' ? 'teams' : route;
    const has = view !== 'teams' || picked.length || myTeams().length;
    $('#scoutFab').hidden = !has || !$('#scout').hidden || !$('#dialog').hidden || !$('#profile').hidden;
    const fresh = !prefs.scoutSeen && !$('#scoutFab').hidden;
    $('#scoutFab').classList.toggle('fab-new', fresh);
    $('#fabTip').hidden = !fresh;
    document.body.dataset.route = view;
  }
  // ---------- squads ----------
  function squadOf(teamId) {
    const t = game ? game.teams[teamId] : null;
    const retained = (t ? t.retained : DATA.retained[teamId]).map(r => ({ ...r }));
    const bought = t ? t.bought.map(b => ({ ...byId[b.pid], price: b.price, round: b.round })) : [];
    return { retained, bought, purse: t ? t.purse : TEAM[teamId].purse };
  }
  function renderSquad() {
    if (!squadTeam) squadTeam = game?.humans[0] || 'CSK';
    $('#squadTabs').innerHTML = DATA.teams.map(t => `<button role="tab" aria-selected="${t.id === squadTeam}" data-sq="${t.id}"><span class="dot" style="background:${t.color}"></span>${t.id}</button>`).join('');
    const team = TEAM[squadTeam];
    const { retained, bought, purse } = squadOf(squadTeam);
    const all = retained.map(r => ({ name: r.name, role: r.role, overseas: r.overseas, retained: true })).concat(bought.map(b => ({ name: b.name, role: b.role, overseas: b.overseas, price: b.price, round: b.round })));
    const size = all.length, os = all.filter(x => x.overseas).length;
    const spent = team.purse - purse;
    const roles = { BAT: [], WK: [], AR: [], PACE: [], SPIN: [] };
    all.forEach(x => roles[x.role].push(x));
    const isMe = game?.humans.includes(squadTeam);
    $('#squadBody').innerHTML = `
      <div class="squad-head" style="--c:${team.color}">
        ${paddle(team.id)}
        <div><div class="h3">${isMe ? 'Your squad' : 'Squad'}</div><h2>${esc(team.name)}</h2></div>
      </div>
      <div class="stats">
        <div class="stat"><b>${size}</b><span>players (18 to 25)</span></div>
        <div class="stat"><b>${os}</b><span>overseas (max 8)</span></div>
        <div class="stat"><b>${bought.length}</b><span>bought at auction</span></div>
        <div class="stat"><b>${fmt(spent)}</b><span>spent of ${fmt(team.purse)}</span></div>
        <div class="stat"><b>${fmt(purse)}</b><span>purse left</span></div>
      </div>
      <ul class="checks">
        <li class="${size >= 18 ? 'ok' : 'no'}">${size >= 18 ? '✓' : '✗'} At least 18 players</li>
        <li class="${size <= 25 ? 'ok' : 'no'}">${size <= 25 ? '✓' : '✗'} At most 25</li>
        <li class="${os <= 8 ? 'ok' : 'no'}">${os <= 8 ? '✓' : '✗'} At most 8 overseas</li>
        ${Object.keys(roles).map(r => `<li>${ROLE_NAME[r]} ${roles[r].length}</li>`).join('')}
      </ul>
      <div class="role-groups">${Object.entries(roles).map(([r, list]) => `
        <div class="card"><h3 class="h3">${ROLE_NAME[r]} · ${list.length}</h3><ul>
          ${list.length ? list.map(x => `<li><span>${esc(x.name)}${x.overseas ? '<span class="os"> ✈</span>' : ''}${x.retained ? '' : '<span class="tag-new">NEW</span>'}</span><span class="muted">${x.retained ? 'Retained' : fmt(x.price) + (x.round === 'accelerated' ? ' · AR' : '')}</span></li>`).join('') : '<li class="empty-li">None</li>'}
        </ul></div>`).join('')}
      </div>`;
  }
  $('#squadTabs').addEventListener('click', e => { const b = e.target.closest('[data-sq]'); if (b) { squadTeam = b.dataset.sq; renderSquad(); } });

  // ---------- players ----------
  ['#pSearch', '#pRole', '#pOrigin', '#pStatus', '#pSort'].forEach(s => $(s).addEventListener('input', renderPlayers));
  function statusOf(p) {
    const r = game?.results[p.id];
    if (r?.status === 'sold') return { key: 'sold', html: myTeams().includes(r.team) ? `<span class="st-mine">In your squad · ${fmt(r.price)}</span>` : `<span class="st-sold">Sold · ${fmt(r.price)}</span> ${swatch(r.team)}` };
    if (r?.status === 'unsold') return { key: 'unsold', html: '<span class="st-unsold">Unsold</span>' };
    if (game?.lot?.pid === p.id) return { key: 'up', html: '<span class="chip">On the block</span>' };
    if (game?.phase === 'done') return { key: 'up', html: '<span class="st-up">Not reached</span>' };
    return { key: 'up', html: '<span class="st-up">Yet to come</span>' };
  }
  function renderPlayers() {
    const q = $('#pSearch').value.trim().toLowerCase();
    const role = $('#pRole').value, origin = $('#pOrigin').value, st = $('#pStatus').value, sort = $('#pSort').value;
    let list = DATA.players.filter(p =>
      (!q || p.name.toLowerCase().includes(q) || p.country.toLowerCase().includes(q) || p.set.toLowerCase() === q) &&
      (!role || p.role === role) &&
      (!origin || (origin === 'os') === p.overseas) &&
      (!st || (st === 'star' ? game && p.id in game.starred : statusOf(p).key === st)));
    const price = p => game?.results[p.id]?.price || 0;
    if (sort === 'price') list.sort((a, b) => price(b) - price(a));
    if (sort === 'base') list.sort((a, b) => b.base - a.base || a.sr - b.sr);
    if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'age') list.sort((a, b) => a.age - b.age);
    $('#pCount').textContent = `${list.length} of ${DATA.players.length} players` + (game ? '' : ' · start an auction to star players and set max bids');
    $('#pBody').innerHTML = list.map(p => {
      const starred = game && p.id in game.starred;
      const s = statusOf(p);
      const canProxy = starred && s.key === 'up' && game.humans.length;
      return `<tr class="${game?.lot?.pid === p.id ? 'current' : ''}">
        <td><button class="icon-btn star" data-star="${p.id}" aria-pressed="${!!starred}" aria-label="Star ${esc(p.name)}" ${game ? '' : 'disabled'}>${starred ? '★' : '☆'}</button></td>
        <td><button class="pname link" data-profile="${p.id}">${esc(p.name)}${p.overseas ? '<span class="os"> ✈</span>' : ''}</button><div class="sub">${esc(p.country)} · ${p.cap === 'C' ? 'Capped' : p.cap === 'A' ? 'Associate' : 'Uncapped'} · ${p.age}</div></td>
        <td><span class="chip">${p.set}</span></td>
        <td>${ROLE_ONE[p.role]}</td>
        <td class="num">${fmt(p.base)}</td>
        <td class="num">${p.rating}</td>
        <td>${s.html}</td>
        <td>${canProxy ? `<input type="number" min="0" step="0.05" inputmode="decimal" placeholder="Cr" aria-label="Max bid in crore for ${esc(p.name)}" data-max="${p.id}" value="${game.starred[p.id] ? game.starred[p.id] / 100 : ''}">` : '<span class="muted">—</span>'}</td>
      </tr>`;
    }).join('');
  }
  $('#pBody').addEventListener('click', e => { const b = e.target.closest('[data-star]'); if (b) toggleStar(b.dataset.star); });
  $('#pBody').addEventListener('change', e => {
    const inp = e.target.closest('[data-max]'); if (!inp) return;
    const cr = parseFloat(inp.value);
    const p = byId[inp.dataset.max];
    const lakh = isFinite(cr) && cr > 0 ? Math.round(cr * 100) : 0;
    if (lakh && lakh < p.base) { toast(`Max bid must be at least the base price, ${fmt(p.base)}`); inp.value = ''; game.starred[p.id] = 0; }
    else { game.starred[p.id] = lakh; if (lakh) toast(`Will bid up to ${fmt(lakh)} for ${p.name}`); }
    save();
  });

  // ---------- results ----------
  function teamScores() { return G.gradeAll(game, E, DATA.teams); }

  function badgesFor(teamId) {
    const s = game.teams[teamId];
    const t = TEAM[teamId];
    const out = [];
    const sold = Object.entries(game.results).filter(([, r]) => r.status === 'sold');
    const top = sold.sort((a, b) => b[1].price - a[1].price)[0];
    if (top && top[1].team === teamId) out.push(['Big fish', `Bought the priciest player, ${byId[top[0]].name}`]);
    const bargain = s.bought.find(b => byId[b.pid].rating >= 62 && b.price <= E.fairValue(byId[b.pid]) * 0.5);
    if (bargain) out.push(['Bargain hunter', `${byId[bargain.pid].name} for ${fmt(bargain.price)}`]);
    const spent = s.startPurse - s.purse;
    if (spent >= s.startPurse * 0.95) out.push(['All in', 'Spent 95% or more of the purse']);
    if (s.purse >= s.startPurse * 0.3 && s.bought.length) out.push(['Penny wise', `Kept ${fmt(s.purse)} in the bank`]);
    if (E.count(game, teamId) === 25) out.push(['Full house', 'Filled all 25 slots']);
    if (E.overseasCount(game, teamId) === 8) out.push(['Passport stamps', 'All 8 overseas slots used']);
    const war = s.bought.find(b => game.results[b.pid]?.bids >= 15);
    if (war) out.push(['Bidding war', `Outlasted the room for ${byId[war.pid].name}`]);
    if (s.bought.filter(b => byId[b.pid].cap === 'U').length >= 3) out.push(['Talent scout', '3 or more uncapped buys']);
    if (s.bought.some(b => b.round === 'accelerated')) out.push(['Patient', 'Picked up a player in the accelerated round']);
    const roles = E.roleCounts(game, teamId);
    if (roles.WK >= 2 && roles.SPIN >= 2 && roles.PACE >= 5 && roles.AR >= 4 && roles.BAT >= 4) out.push(['Balanced', 'Every role covered']);
    if (!s.bought.length) out.push(['Spectator', `${t.id} bought nobody`]);
    return out;
  }

  function renderResults() {
    const box = $('#resultsBody');
    if (!game) { box.innerHTML = '<div class="empty"><p>No auction yet.</p>' + link('teams', 'Pick a team') + '</div>'; return; }
    const ranks = teamScores();
    const sold = Object.entries(game.results).filter(([, r]) => r.status === 'sold').map(([id, r]) => ({ p: byId[id], ...r })).sort((a, b) => b.price - a.price);
    const totalSpent = sold.reduce((a, b) => a + b.price, 0);
    const mine = myTeams();
    const me = mine[0];
    const myRank = me && ranks.find(r => r.id === me);
    const done = game.phase === 'done';
    const topUnsold = DATA.players.filter(p => game.results[p.id]?.status === 'unsold').sort((a, b) => b.rating - a.rating).slice(0, 8);

    box.innerHTML = `
      ${done && game.endedEarly ? `<div class="card resume early"><div><b>Ended early</b><div class="hint" style="margin:2px 0 0">${game.endedEarly.ph === 'live' ? `Stopped after ${game.endedEarly.i} of ${DATA.players.length} players; ${DATA.players.length - game.endedEarly.i} were never called.` : 'Stopped during the final round.'} Grades use what each team bought, so unspent purses and open slots still cost points.</div></div></div>` : ''}
      ${done ? '' : `<div class="card resume"><div><b>Auction in progress</b><div class="hint" style="margin:2px 0 0">${progressText()} · these are results so far</div></div>${link('room', 'Back to the room')}</div>`}
      <div class="stats">
        <div class="stat"><b>${sold.length}</b><span>players sold</span></div>
        <div class="stat"><b>${fmt(totalSpent)}</b><span>spent of ₹297.95 Cr</span></div>
        <div class="stat"><b>${sold[0] ? fmt(sold[0].price) : '—'}</b><span>top price${sold[0] ? ' · ' + esc(sold[0].p.name) : ''}</span></div>
        <div class="stat"><b>${Object.values(game.results).filter(r => r.status === 'unsold').length}</b><span>unsold</span></div>
      </div>
      <div class="res-grid">
        <div style="display:grid;gap:16px">
          ${mine.map(h => myCard(h, ranks.find(r => r.id === h))).join('')}
          <div class="card">
            <h3 class="h3">League table</h3>
            <div class="league">${ranks.map(r => `<div class="lg-row${mine.includes(r.id) ? ' me' : ''}">
              <span class="lg-rank">${r.rank}</span>
              <span class="lg-team">${swatch(r.id)}<span class="lg-who">${mine.includes(r.id) ? 'You' : netName(r.id) ? esc(netName(r.id)) : ''}</span></span>
              <span class="lg-nums">${plural(r.buys, 'buy')} · ${fmt(r.spent)} spent · ${fmt(r.purse)} left · squad ${r.size}</span>
              <span class="lg-grade">${r.grade}<small>${r.score}</small></span>
              <span class="lg-why">${r.reasons.length ? esc(r.reasons[0].text) + ` <b>−${r.reasons[0].pts}</b>` : 'No deductions: a clean auction'}</span>
            </div>`).join('')}</div>
            <p class="hint">Every team starts at 100 and loses points for specific problems; the main one is shown. Good-value buys win a few points back.</p>
          </div>
        </div>
        <div style="display:grid;gap:16px">
          ${me ? `<div class="card"><h3 class="h3">Share card</h3><canvas id="shareCanvas" width="1080" height="1350"></canvas>
            <div class="actions share-actions">
              <a class="btn share-x" id="shareX" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">𝕏</span> Share on X</a>
              <a class="btn share-wa" id="shareWa" target="_blank" rel="noopener noreferrer"><span class="wa-dot" aria-hidden="true"></span> Share on WhatsApp</a>
              <button class="btn" id="shareCard" hidden>Share image</button>
            </div>
            <p class="hint" id="shareHint"></p></div>` : ''}
          <div class="card"><h3 class="h3">Top buys</h3><ol class="log">${sold.slice(0, 12).map(x => `<li><span class="name">${esc(x.p.name)}</span>${swatch(x.team)}<span class="amt">${fmt(x.price)}</span></li>`).join('') || '<li class="empty-li">None yet.</li>'}</ol></div>
          <div class="card"><h3 class="h3">Best of the unsold</h3><ol class="log">${topUnsold.map(p => `<li><span class="name">${esc(p.name)}</span><span class="chip">${ROLE_ONE[p.role]}</span><span class="muted">${fmt(p.base)}</span></li>`).join('') || '<li class="empty-li">None.</li>'}</ol></div>
          <div class="card"><h3 class="h3">Export</h3><div class="actions" style="margin:0"><button class="btn" id="csvBtn">Download CSV</button><button class="btn" id="jsonBtn">Download JSON</button><button class="btn" id="copyCsvBtn">Copy CSV</button><button class="btn ghost" id="newBtn">New auction</button></div></div>
        </div>
      </div>`;

    if (me) {
      drawCard(me); document.fonts?.ready.then(() => drawCard(me));
      const text = shareText(me), url = SITE_URL;
      $('#shareX').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url);
      $('#shareWa').href = 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url);
      // Phones can attach the card image itself through the share sheet.
      const probe = typeof File !== 'undefined' ? new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' }) : null;
      const canFiles = !!(probe && navigator.canShare && navigator.canShare({ files: [probe] }));
      // X and WhatsApp links cannot carry an image. On phones the buttons open the share sheet
      // with the card attached; elsewhere they save the card first, then open X or WhatsApp.
      $('#shareCard').hidden = true;
      const viaApp = app => e => {
        track('share', { method: app });
        if (canFiles && cardFile) {
          e.preventDefault();
          navigator.share({ files: [cardFile], text: text + ' ' + url }).catch(err => {
            if (err && err.name !== 'AbortError') { window.open(e.currentTarget?.href || (app === 'x' ? $('#shareX').href : $('#shareWa').href), '_blank', 'noopener'); }
          });
          return;
        }
        if (cardBlobCache) { download(`mock-auction-${me}.png`, cardBlobCache); toast('Card image saved. Attach it to your post.'); }
      };
      $('#shareX').onclick = viaApp('x');
      $('#shareWa').onclick = viaApp('wa');
      $('#shareHint').textContent = canFiles
        ? 'Pick X or WhatsApp in the share menu: the card image goes with your post.'
        : 'Your card image is saved when you tap, so you can attach it to the post. The game link also shows a preview picture.';
    }
    $('#csvBtn').onclick = exportCSV;
    $('#jsonBtn').onclick = () => download('ipl-2027-mock-auction.json', new Blob([JSON.stringify(exportRows(), null, 2)], { type: 'application/json' }));
    $('#newBtn').onclick = async () => {
      if (game.phase !== 'done' && !(await ask('Start over? This auction will be lost.', 'Start over'))) return;
      game = null; save(); picked = []; go('teams');
    };
    $('#copyCsvBtn').onclick = async () => {
      try { await navigator.clipboard.writeText(csvText()); toast('CSV copied to clipboard'); }
      catch { toast('Copy was blocked here. Try Download CSV.'); }
    };
  }

  function myCard(h, rank) {
    const s = game.teams[h];
    const badges = badgesFor(h);
    const buys = s.bought.slice().sort((a, b) => b.price - a.price);
    const why = rank.reasons.length
      ? rank.reasons.map(r => `<li><span>${esc(r.text)}</span><b>−${r.pts}</b></li>`).join('')
      : '<li><span>No deductions. Nothing to fix.</span><b>0</b></li>';
    return `<div class="card my-card">
      <div class="row between" style="gap:16px">
        <div><div class="h3">${mine1(h)}</div>
          <div class="grade">${rank.grade}<small>${rank.score}/100</small></div>
          <div class="hint" style="margin:6px 0 0">Ranked ${rank.rank} of 10 · ${plural(s.bought.length, 'buy')} · ${fmt(s.startPurse - s.purse)} spent · ${fmt(s.purse)} left</div></div>
        ${paddle(h)}
      </div>
      <div class="why">
        <div class="why-head">${rank.score === 100 ? 'Full marks' : 'Why not full marks'}</div>
        <ol class="why-list">${why}${rank.bonus ? `<li class="plus"><span>Good value: ${esc(rank.steal)}</span><b>+${rank.bonus}</b></li>` : ''}</ol>
      </div>
      <div class="badges">${badges.map(([b, d]) => `<div class="badge"><b>${esc(b)}</b>${esc(d)}</div>`).join('')}</div>
      <ol class="log">${buys.map(b => `<li><span class="name">${esc(byId[b.pid].name)}</span><span class="chip">${ROLE_ONE[byId[b.pid].role]}</span><span class="amt">${fmt(b.price)}</span></li>`).join('') || '<li class="empty-li">No buys yet.</li>'}</ol>
    </div>`;
  }
  const mine1 = h => myTeams().length > 1 ? esc(TEAM[h].name) : 'Your auction';

  // ---------- share card ----------
  // Share card: the team and a big, readable list of its buys.
  let cardBlobCache = null, cardFile = null; // ready before a tap, so sharing starts within the tap
  const cardPrice = l => l >= 100 ? '₹' + ((l / 100) % 1 ? (l / 100).toFixed(2) : String(l / 100)) + ' CRORE' : '₹' + l + ' LAKH';
  const baseShort = l => l >= 100 ? '₹' + String(+(l / 100).toFixed(2)) + ' CR' : '₹' + l + ' L';
  // Colour helpers for the team-coloured card.
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mixC = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  // Same hue, lifted to a bright, saturated tone so dark team colours stay readable on the card.
  function brighten(h) {
    let [r, g, b] = rgb(h).map(v => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let hue = 0;
    if (d) hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hue = (hue * 60 + 360) % 360;
    const S = Math.max(0.65, d ? d / (1 - Math.abs(mx + mn - 1)) : 0), L = 0.68;
    const C = (1 - Math.abs(2 * L - 1)) * S, X = C * (1 - Math.abs((hue / 60) % 2 - 1)), m = L - C / 2;
    const [a1, b1, c1] = hue < 60 ? [C, X, 0] : hue < 120 ? [X, C, 0] : hue < 180 ? [0, C, X] : hue < 240 ? [0, X, C] : hue < 300 ? [X, 0, C] : [C, 0, X];
    return '#' + [a1, b1, c1].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
  }
  // Indian or overseas, drawn in the icon circle.
  function drawOrigin(x, cx, cy, overseas, accent) {
    if (overseas) {
      x.fillStyle = accent; x.font = '600 46px "Azetica", Arial, sans-serif'; x.textAlign = 'center';
      x.fillText('✈', cx + 2, cy + 16); x.textAlign = 'left';
      return;
    }
    x.save(); x.beginPath(); x.arc(cx, cy, 30, 0, Math.PI * 2); x.clip();
    x.fillStyle = '#ff9933'; x.fillRect(cx - 30, cy - 30, 60, 20);
    x.fillStyle = '#ffffff'; x.fillRect(cx - 30, cy - 10, 60, 20);
    x.fillStyle = '#138808'; x.fillRect(cx - 30, cy + 10, 60, 20);
    x.strokeStyle = '#000080'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, 7, 0, Math.PI * 2); x.stroke();
    x.restore();
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, 30, 0, Math.PI * 2); x.stroke();
  }
  async function drawCard(h) {
    const c = $('#shareCanvas'); if (!c) return;
    const t = TEAM[h], s = game.teams[h];
    const all = s.bought.slice().sort((a, b) => b.price - a.price);
    const MAX = 9;
    const rows = all.length > MAX ? all.slice(0, MAX - 1) : all;
    const extra = all.length - rows.length;
    const ROW = 148;
    // Long team names go on two lines rather than shrinking; everything below moves down.
    const NAME_MAX = W => W - 400;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = '700 88px "Azetica", "Arial Narrow", Arial, sans-serif';
    const twoLines = probe.measureText(t.name.toUpperCase()).width > NAME_MAX(1080) * 1.12;
    const dy = twoLines ? 74 : 0;
    const TOP = 410 + dy;
    const nRows = Math.max(1, rows.length + (extra ? 1 : 0));
    const W = 1080, H = TOP + nRows * ROW + 40 + 150;
    c.width = W; c.height = H;
    // Team theme: the team's colour for the background, a readable version of it for accents.
    const tc = t.color;
    const accent = lum(tc) < 0.35 ? brighten(tc) : tc;
    const accentInk = lum(accent) > 0.45 ? '#141005' : '#ffffff';
    const x = c.getContext('2d');
    const cond = (w, px) => `${w} ${px}px "Azetica", "Arial Narrow", Arial, sans-serif`;
    const sans = (w, px) => `${w} ${px}px "Azetica", ui-sans-serif, Arial, sans-serif`;

    // Background
    const bg = x.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, mixC(tc, '#000000', 0.35)); bg.addColorStop(.4, mixC(tc, '#05070d', 0.72)); bg.addColorStop(1, mixC(tc, '#05070d', 0.88));
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.fillStyle = mixC(tc, '#ffffff', 0.2) + '33'; x.beginPath(); x.arc(W - 120, -80, 420, 0, Math.PI * 2); x.fill();

    // Header: event, team, spend
    x.textAlign = 'left';
    x.fillStyle = accent; x.font = cond(700, 36); x.fillText('IPL 2027 MOCK AUCTION', 60, 100);
    x.fillStyle = '#ffffff';
    if (twoLines) {
      const words = t.name.toUpperCase().split(' ');
      const last = words.pop();
      let size = 84; x.font = cond(700, size);
      while (Math.max(x.measureText(words.join(' ')).width, x.measureText(last).width) > NAME_MAX(W) && size > 50) { size -= 4; x.font = cond(700, size); }
      x.fillText(words.join(' '), 60, 186); x.fillText(last, 60, 186 + 76);
    } else {
      let size = 88; x.font = cond(700, size);
      while (x.measureText(t.name.toUpperCase()).width > NAME_MAX(W) && size > 50) { size -= 4; x.font = cond(700, size); }
      x.fillText(t.name.toUpperCase(), 60, 190);
    }
    x.fillStyle = 'rgba(235,238,245,.72)'; x.font = sans(500, 34);
    x.fillText(`${fmt(s.startPurse - s.purse)} spent · ${fmt(s.purse)} left · squad ${E.count(game, h)}`, 60, 248 + dy);
    // The team's paddle
    x.save(); x.translate(W - 150, 150); x.rotate(-0.15);
    x.fillStyle = '#2a2d36'; roundRect(x, -10, 56, 20, 96, 6); x.fill();
    x.fillStyle = t.color; x.beginPath(); x.arc(0, 0, 76, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 68, 0, Math.PI * 2); x.stroke();
    x.fillStyle = t.ink; x.textAlign = 'center'; x.font = cond(700, 46); x.fillText(t.id, 0, 16);
    x.restore(); x.textAlign = 'left';

    // "YOUR BUYS" heading with a count pill
    x.fillStyle = '#ffffff'; x.font = cond(700, 74); x.fillText('YOUR BUYS', 60, 362 + dy);
    const hw = x.measureText('YOUR BUYS').width;
    x.fillStyle = accent; roundRect(x, 60 + hw + 26, 318 + dy, 62, 50, 25); x.fill();
    x.fillStyle = accentInk; x.font = cond(700, 38); x.textAlign = 'center'; x.fillText(String(all.length), 60 + hw + 57, 356 + dy); x.textAlign = 'left';

    // Panel
    const px0 = 36, pw = W - 72, ph = nRows * ROW;
    const pg = x.createLinearGradient(0, TOP, 0, TOP + ph);
    pg.addColorStop(0, 'rgba(10,12,18,.62)'); pg.addColorStop(1, 'rgba(10,12,18,.78)');
    x.fillStyle = pg; roundRect(x, px0, TOP, pw, ph, 36); x.fill();
    x.strokeStyle = accent; x.globalAlpha = .75; x.lineWidth = 3; roundRect(x, px0, TOP, pw, ph, 36); x.stroke(); x.globalAlpha = 1;

    if (!all.length) {
      x.fillStyle = 'rgba(235,238,245,.8)'; x.font = sans(600, 44); x.fillText('No buys this time.', 110, TOP + ROW / 2 + 15);
    }
    rows.forEach((b, i) => {
      const p = byId[b.pid];
      const y0 = TOP + i * ROW, mid = y0 + ROW / 2;
      if (i) { x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px0, y0); x.lineTo(px0 + pw, y0); x.stroke(); }
      // role icon
      x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(110, mid, 44, 0, Math.PI * 2); x.fill();
      drawOrigin(x, 110, mid, p.overseas, accent);
      // price (right)
      const price = cardPrice(b.price);
      // Prices get at most ~31% of the width, so names always have room.
      let ps = 60; x.font = cond(700, ps);
      while (x.measureText(price).width > 330 && ps > 34) { ps -= 2; x.font = cond(700, ps); }
      x.fillStyle = accent; x.textAlign = 'right';
      x.fillText(price, W - 66, mid + ps * 0.36);
      const priceW = x.measureText(price).width;
      x.textAlign = 'left';
      const room = W - 66 - priceW - 40 - 180;
      // name (+ overseas mark) and the details line
      x.font = sans(700, 46); x.fillStyle = '#ffffff';
      x.fillText(trim(x, p.name, room), 180, mid - 6);
      x.font = sans(400, 33); x.fillStyle = 'rgba(200,206,220,.82)';
      x.fillText(trim(x, `${ROLE_ONE[p.role]}, ${p.country}, base ${baseShort(p.base)}`, room), 180, mid + 44);
    });
    if (extra) {
      const y0 = TOP + rows.length * ROW;
      x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px0, y0); x.lineTo(px0 + pw, y0); x.stroke();
      x.fillStyle = 'rgba(235,238,245,.8)'; x.font = sans(600, 40); x.fillText(`+ ${extra} more ${extra === 1 ? 'buy' : 'buys'}`, 180, y0 + ROW / 2 + 14);
    }

    // Footer
    x.fillStyle = accent; x.font = cond(700, 40); x.fillText('games.thesportzine.com', 60, H - 82);
    c.toBlob(blob => {
      if (!blob) return;
      cardBlobCache = blob;
      try { cardFile = new File([blob], `mock-auction-${h}.png`, { type: 'image/png' }); } catch { cardFile = null; }
    }, 'image/png');
    x.fillStyle = 'rgba(235,238,245,.5)'; x.font = sans(400, 24); x.fillText('Unofficial fan game. Not affiliated with the IPL or BCCI.', 60, H - 42);
  }
  function roundRect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  function trim(x, text, max) { let t = text; while (x.measureText(t).width > max && t.length > 3) t = t.slice(0, -2); return t === text ? t : t + '…'; }
  function cardBlob() { return new Promise(r => $('#shareCanvas').toBlob(r, 'image/png')); }
  async function downloadCard(h) { download(`mock-auction-${h}.png`, await cardBlob()); }
  const SITE_URL = 'https://games.thesportzine.com/ipl-auction/';
  function shareText(h) {
    const s = game.teams[h];
    const top = s.bought.slice().sort((a, b) => b.price - a.price).slice(0, 3).map(b => `${byId[b.pid].name} ${fmt(b.price)}`);
    return top.length
      ? `My ${TEAM[h].name} buys in the IPL 2027 mock auction: ${top.join(', ')}${s.bought.length > 3 ? ` and ${s.bought.length - 3} more` : ''}. Can you build a better squad?`
      : `I ran the IPL 2027 mock auction as ${TEAM[h].name}. Can you build a better squad?`;
  }
  async function shareCard(h) {
    track('share', { method: 'image' });
    const blob = await cardBlob();
    const file = new File([blob], `mock-auction-${h}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'My IPL 2027 mock auction', text: shareText(h) + ' ' + SITE_URL }); } catch {}
    } else { download(file.name, blob); toast('Sharing is not supported here, so the image was downloaded'); }
  }
  let dl = null;
  waitForClaude(10000).then(c => { if (c) c.use('downloads').then(d => { dl = d; }).catch(() => {}); });
  function download(name, blob) {
    if (dl) {
      dl.save({ filename: name, data: blob }).then(() => toast('Saved')).catch(e => {
        if (e && e.code !== 'declined') toast('Could not save the file here');
      });
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function exportRows() {
    return DATA.players.map(p => {
      const r = game.results[p.id] || {};
      return { order: p.sr, set: p.set, player: p.name, country: p.country, role: ROLE_ONE[p.role], base_lakh: p.base, status: r.status || 'not reached', team: r.team || '', price_lakh: r.price || '' };
    });
  }
  function exportCSV() { download('ipl-2027-mock-auction.csv', new Blob([csvText()], { type: 'text/csv' })); }
  function csvText() {
    const rows = exportRows();
    const head = Object.keys(rows[0]);
    const csv = [head.join(',')].concat(rows.map(r => head.map(k => /[",]/.test(String(r[k])) ? `"${String(r[k]).replace(/"/g, '""')}"` : r[k]).join(','))).join('\n');
    return csv;
  }

  // ---------- boot ----------
  if (game?.humans) picked = game.humans.slice();
  if (!currentSlug() && game && game.phase !== 'done') go('room', true);
  onRoute();

  try {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  } catch {}
})();
