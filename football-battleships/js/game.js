// Football Battleships: the page. Placing the team, searching, the daily search and online matches.
(function () {
  const E = window.Engine, W = E.W, N = E.N, LINK = 'https://games.thesportzine.com/football-battleships/';
  const M = Match({ id: 'fbs', name: 'Football Battleships', url: LINK, launch: Date.UTC(2026, 11, 24), onHome: home });
  const { $, store, snd, wait, msg, buttons } = M;
  const shirt = (c, t) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M34 14q16 12 32 0l16 6 14 23-15 10-6-7v42H25V46l-6 7L4 43l14-23z" fill="${c}" stroke="#0d1017" stroke-width="5" stroke-linejoin="round"/>${t ? `<text x="50" y="72" text-anchor="middle" font-family="Azetica,sans-serif" font-weight="600" font-size="38" fill="#0d1017">${t}</text>` : ''}</svg>`;
  const YOU = '#ff6a1f', KEEP = '#ffd52e', pick = (l) => l[Math.floor(Math.random() * l.length)];
  // s = {mode: 'ai' | 'daily' | 'friend', level, day, team, theirs, view (mine of them), seen (theirs of me), turn, trail, phase}
  let s = null, run = 0, net = null;
  const rival = () => s.mode === 'friend' ? 'Friend' : M.NAME[s.level], save = () => { if (s.mode !== 'friend') store.set(s.mode === 'daily' ? 'daily' : 'match', s); };
  const at = (q) => 'ABCDEFG'[q % W] + (W - Math.floor(q / W));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : w.endsWith('s') ? 'es' : 's'}`;

  /* ---------- Drawing ---------- */
  const num = (team, q) => { let n = 0; for (const l of team.lines) for (const c of l.cells.slice().sort((a, b) => a - b)) { n++; if (c === q) return n; } return ''; };
  function own(el, team, seen, tag, o) { // your half, with their marks on it
    o = o || {}; el.className = 'grid own'; el.innerHTML = '';
    for (let q = 0; q < N; q++) {
      const b = document.createElement(tag), i = team.lines.findIndex((l) => l.cells.includes(q)), hit = team.hits.includes(q);
      if (i >= 0) b.innerHTML = shirt(i === 0 ? KEEP : YOU, num(team, q));
      b.className = hit ? 'hitme' : seen && seen.marks[q] === 'm' && i < 0 ? (seen.old[q] ? 'old' : 'miss') : ''; if (o.sel === i && i >= 0) b.classList.add('pick'); if (o.now === q) b.classList.add('now');
      if (tag === 'button') { b.setAttribute('aria-label', at(q) + (i >= 0 ? ', ' + E.NAMES[i].toLowerCase() : '')); b.onclick = () => o.tap(q); }
      el.append(b);
    }
    el.append(Object.assign(document.createElement('div'), { className: 'goalbar' }));
  }
  function search(o) { // their half, as far as you know it
    o = o || {}; const el = $('big'), v = s.view; el.className = 'grid'; el.innerHTML = '';
    for (let q = 0; q < N; q++) {
      const b = document.createElement('button'), m = v.marks[q], show = o.reveal && s.theirs && s.theirs.lines.some((l) => l.cells.includes(q));
      b.className = m === 'h' ? 'h' : m === 's' ? 'beat' : m === 'm' ? (v.old[q] ? 'fog old' : 'miss') : 'fog'; if (m === 'h' || m === 's') b.innerHTML = shirt('#fff'); else if (show) { b.className = ''; b.innerHTML = shirt('#fff'); b.style.opacity = .75; }
      if ((o.pop || []).includes(q)) b.classList.add('pop'); if ((o.aim || []).includes(q)) b.classList.add('aim');
      b.disabled = !o.tap; if (o.tap) b.onclick = () => o.tap(q);
      b.setAttribute('aria-label', at(q) + (m === 'h' ? ', player found' : m === 's' ? ', line beaten' : m === 'm' ? ', nobody there' : '')); el.append(b);
    }
    el.append(Object.assign(document.createElement('div'), { className: 'goalbar' }));
  }
  function notes() {
    const left = s.view.left.slice(), rows = E.FORMS[s.view.form].map((n, i) => { const k = left.indexOf(n); if (k >= 0) left.splice(k, 1); return `<li class="${k < 0 ? 'done' : ''}">${'<i></i>'.repeat(n)}<span style="margin-left:6px">${E.NAMES[i]}${k < 0 ? ', beaten' : ''}</span></li>`; });
    $('notes').innerHTML = `<p>${s.mode === 'daily' ? 'They' : rival()} play${s.mode === 'daily' ? '' : 's'} ${s.view.form}</p><ul>${rows.join('')}</ul>`;
  }
  function draw(o) { $('pitch').classList.remove('place'); search(o); if (s.mode === 'daily') { $('mini').innerHTML = ''; $('mini').hidden = true; } else { $('mini').hidden = false; own($('mini'), s.team, s.seen, 'span', { now: o && o.now }); } notes(); }
  const bar = () => { s.mode === 'daily' ? M.bar(E.goals(s.view), plural(s.trail.length, 'pass'), 4, 'To find') : M.bar(E.goals(s.view), s.turn === 0 ? 'Your ball' : 'Their ball', E.goals(s.seen || { found: [] }), rival()); };

  /* ---------- Placing the team, and moving one line in a reshape ---------- */
  function place(first) {
    return new Promise((done) => {
      const back = JSON.stringify(s.team), can = (i) => first || (E.whole(s.team, i) && (moved < 0 || moved === i)); let sel = -1, moved = -1;
      const down = (i) => { const c = s.team.lines[i].cells; return c.length > 1 && c[1] - c[0] === W; };
      function set(i, q, dn) { // nearest place that fits, starting from the tapped square
        const n = s.team.lines[i].n; let r = Math.floor(q / W), c = q % W; if (dn) r = Math.min(r, W - n); else c = Math.min(c, W - n);
        const cells = E.span(r * W + c, n, dn); if (!E.fits(s.team, i, cells)) return false; s.team.lines[i].cells = cells; if (!first) moved = i; return true;
      }
      function tap(q) {
        const i = s.team.lines.findIndex((l) => l.cells.includes(q));
        if (i >= 0 && i !== sel) { if (can(i)) { sel = i; snd.tap(); } else msg(E.whole(s.team, i) ? 'Only one line can move.' : 'They\'ve found that line. It has to stay.'); }
        else if (sel >= 0) { const ok = i === sel ? s.team.lines[sel].n > 1 && set(sel, s.team.lines[sel].cells[0], !down(sel)) : set(sel, q, down(sel)); ok ? snd.kick() : msg('No room for it there.'); if (!ok) { show(true); return; } }
        show();
      }
      function show(keep) {
        $('pitch').classList.add('place'); own($('big'), s.team, s.seen, 'button', { sel, tap });
        if (!keep) msg(first ? 'Hide your eleven.' : 'Move one line they haven\'t found.', sel < 0 ? 'Tap a line to pick it up.' : `Tap a square to move it${s.team.lines[sel].n > 1 ? ', or again to turn it' : ''}.`);
        const forms = first ? Object.keys(E.FORMS).map((f) => ({ label: f, cls: s.team.form === f ? 'on' : '', go() { s.team = E.randomTeam(f, Math.random); sel = -1; show(); } })) : [];
        buttons(first ? [...forms, { label: 'Shuffle', go() { s.team = E.randomTeam(s.team.form, Math.random); sel = -1; show(); } }, { label: 'Ready', cls: 'main', id: 'ready', go: () => done(true) }]
          : [{ label: 'Cancel', go() { s.team = JSON.parse(back); done(false); } }, { label: 'Move them', cls: 'main', off: moved < 0 || JSON.stringify(s.team) === back, go() { s.team.reshape--; done(true); } }]);
      }
      show();
    });
  }

  /* ---------- Your turn ---------- */
  function ask(again) {
    return new Promise((done) => {
      let long = false, aim = [];
      function show() {
        draw({ tap, aim }); const t = s.team && s.mode !== 'daily';
        msg(long ? (aim.length ? 'Tap again to play it up these three.' : 'Through ball: pick where it runs.') : again || (s.mode === 'daily' ? 'Find all eleven in as few passes as you can.' : 'Your ball. Pass into a square.'), s.mode === 'daily' ? (s.trail.length ? '' : 'Tap any square to start.') : long ? 'It stops at the first player it finds.' : '');
        buttons(t ? [{ label: 'Through ball', sub: `${s.team.through} left`, cls: long ? 'on' : '', off: !s.team.through, id: 'through', go() { long = !long; aim = []; show(); } },
          { label: 'Reshape', sub: `${s.team.reshape} left`, off: !s.team.reshape || !s.team.lines.some((l, i) => E.whole(s.team, i)), id: 'reshape', go: () => done({ t: 'reshape' }) }] : []);
      }
      function tap(q) {
        if (long) { const c = E.throughCells(q); if (aim.length && c.join() === aim.join()) return done({ t: 'through', cells: c }); aim = c; snd.tap(); return show(); }
        if (!E.canPass(s.view, q)) return msg('You\'ve already looked there.'); done({ t: 'pass', cells: [q] });
      }
      show();
    });
  }
  async function outcome(res, gone) { // show what your pass found
    const r = E.note(s.view, res); s.trail.push(r.goal ? 'b' : r.hit ? 'h' : 'm'); snd.kick(); draw({ pop: res.map((x) => x.q) }); buttons([]); bar();
    if (r.goal) { snd.roar(); const n = E.goals(s.view); M.shout('Goal!', s.mode === 'daily' ? `${n} of 4 lines` : `${n}-${E.goals(s.seen)}`); msg('That\'s the whole line beaten.', ''); await wait(1500); if (gone()) return r; M.shout(''); }
    else { msg(r.hit ? pick(['Found one!', 'There he is!', 'Got him.']) : pick(['Nobody there.', 'Empty space.', 'Runs out for a goal kick.']), ''); if (!r.hit) snd.thud(); await wait(r.hit ? 350 : s.mode === 'daily' ? 150 : 800); }
    return r;
  }

  /* ---------- Matches: against the AI, or a friend whose moves arrive over the room ---------- */
  async function play() {
    const me = ++run, gone = () => me !== run; M.enter(); M.shout('');
    if (s.phase === 'place') {
      bar0(); await place(true); if (gone()) return;
      if (s.mode === 'friend') { net.say({ form: s.team.form }); buttons([]); msg('Waiting for your friend to get ready.', `Code ${net.code}`); const f = await net.form(); if (gone()) return; s.view = E.newView(f); }
      else { s.theirs = E.randomTeam(pick(Object.keys(E.FORMS)), Math.random); s.view = E.newView(s.theirs.form); }
      s.seen = E.newView(s.team.form); s.phase = 'play'; snd.whistle(); save();
    }
    let again = '';
    while (s.phase === 'play') {
      bar();
      if (s.turn === 0) {
        const a = await ask(again); if (gone()) return; again = '';
        if (a.t === 'reshape') { const ok = await place(false); if (gone()) return; if (ok) { E.reshaped(s.seen); if (net) net.send({ r: 1 }); save(); again = 'Reshaped. Now pass into a square.'; } continue; }
        if (a.t === 'through') s.team.through--;
        let res; if (s.mode === 'friend') { buttons([]); draw({ aim: a.cells }); msg('Pass on its way.', ''); net.send({ p: a.cells }); res = await net.answer(); if (gone()) return; } else res = E.receive(s.theirs, a.cells);
        const r = await outcome(res, gone); if (gone()) return;
        if (E.goals(s.view) === 4) s.phase = 'over'; else if (s.mode === 'daily') again = ''; else if (!r.hit) s.turn = 1; else again = 'You keep the ball. Go again.'; save();
      } else {
        draw(); buttons([]); let cells, moved = false;
        if (s.mode === 'friend') {
          msg('Your friend is on the ball.', `Code ${net.code}`); const m = await net.move(); if (gone()) return; if (m.r) moved = true; else cells = m.p;
        } else {
          msg(`${rival()} is on the ball.`, ''); await wait(750); if (gone()) return;
          const rs = E.thinkReshape(s.theirs, s.view, s.level, Math.random); if (rs) { E.reshape(s.theirs, rs.i, rs.cells); moved = true; }
          else { const m = E.think(s.seen, s.theirs, s.level, Math.random); if (m.t === 'through') s.theirs.through--; cells = m.t === 'through' ? E.throughCells(m.q) : [m.q]; }
        }
        if (moved) { E.reshaped(s.view); save(); draw(); snd.whistle(); M.shout('Reshape', 'They\'ve moved a line', 'small'); msg('One line they\'d kept hidden has moved.', 'Squares you\'ve searched may not be empty now.'); await wait(2000); if (gone()) return; M.shout(''); continue; }
        const res = E.receive(s.team, cells); if (net) net.send({ a: res.map((x) => [x.q, x.hit ? 1 : 0, x.line]) });
        const r = E.note(s.seen, res), q = res[res.length - 1].q; snd.kick(); draw({ now: q }); bar();
        const long = cells.length > 1 ? 'Through ball! ' : '';
        if (r.goal) { snd.groan(); M.shout('Goal!', `${E.goals(s.view)}-${E.goals(s.seen)}`, 'them'); msg(`${long}They've beaten a whole line.`, ''); await wait(1600); if (gone()) return; M.shout(''); }
        else { msg(long + (r.hit ? `They found one of yours at ${at(q)}.` : `They miss at ${at(q)}.`), ''); await wait(r.hit ? 1000 : 900); if (gone()) return; }
        if (E.goals(s.seen) === 4) s.phase = 'over'; else if (!r.hit) s.turn = 0; save();
      }
    }
    if (gone()) return;
    if (s.mode === 'friend') { net.say({ team: s.team.lines.map((l) => l.cells) }); const t = await Promise.race([net.team(), wait(2500)]); if (gone()) return; if (t) s.theirs = { lines: t.map((cells) => ({ cells })) }; }
    if (s.mode === 'daily') return dailyEnd();
    const won = E.goals(s.view) === 4; draw({ reveal: true }); bar(); snd.whistle(3); if (s.mode === 'ai') store.set('match', null); if (s.mode === 'ai') M.record(won); M.track('football_battleships_end', { mode: s.mode, level: s.level, won });
    msg(won ? 'All four lines beaten.' : 'They found your last line.', won ? '' : 'Here\'s where the rest were hiding.'); await wait(won ? 900 : 2200); if (gone()) return;
    const sc = `${E.goals(s.view)}-${E.goals(s.seen)}`;
    M.full({ title: won ? 'You win' : 'Full time', big: sc, text: won ? `You beat ${s.mode === 'friend' ? 'your friend' : rival()}.${s.mode === 'friend' || s.level === 'legend' ? '' : ' Try the next level up.'}` : `${s.mode === 'friend' ? 'Your friend' : rival()} takes this one.`, share: `Football Battleships v ${s.mode === 'friend' ? 'a friend' : rival()}: ${sc}`, again: s.mode === 'friend' ? 'Play them again' : '' });
  }
  const bar0 = () => M.bar(0, 'Line up', 0, rival());

  /* ---------- Daily search ---------- */
  function daily() {
    const d = M.day(), t = store.get('daily', null); if (t && t.day === d) s = t;
    else { M.track('football_battleships_daily_start', { day: d }); const r = E.rng('daily-' + d), team = E.randomTeam(Object.keys(E.FORMS)[d % 3], r); s = { mode: 'daily', day: d, theirs: team, view: E.newView(team.form), turn: 0, trail: [], phase: 'play' }; }
    if (s.phase === 'over') { run++; M.enter(); M.shout(''); draw(); bar(); buttons([]); msg('', ''); dailyEnd(); } else play();
  }
  function rate(n) { return n <= 20 ? 'World class' : n <= 26 ? 'Top scout' : n <= 32 ? 'Good eye' : n <= 40 ? 'Got there' : 'Long afternoon'; }
  function dailyEnd() {
    const n = s.trail.length; draw(); if (!s.counted) { s.counted = true; M.record(true, s.day); snd.whistle(3); M.track('football_battleships_daily', { day: s.day, passes: n }); save(); } const r = store.get('record', { streak: 1 });
    M.full({ title: rate(n), big: String(n), text: `passes to find all eleven in daily search ${s.day}.${r.streak > 1 ? ` ${r.streak} days in a row.` : ''} New one at midnight UTC.`, trail: s.trail.map((t) => `<i class="${t}"></i>`).join(''), share: `Football Battleships #${s.day}: ${plural(n, 'pass')}\n${s.trail.map((t) => ({ b: '⚽', h: '🟧', m: '⬛' }[t])).join('').replace(/(\p{Extended_Pictographic}{10})/gu, '$1\n').trim()}`, again: 'Play the AI' });
  }

  /* ---------- Online. Each side keeps a list of what it has done; the other reads it from where it left off. ---------- */
  const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  async function connect(code) {
    const host = !code, n = MqttRoom.brokers().length, conn = await MqttRoom.open(host ? {} : { index: CODE.indexOf(code[0]) % n });
    if (host) { const r = () => CODE[Math.floor(Math.random() * CODE.length)], spots = []; for (let i = conn.index; i < CODE.length; i += n) spots.push(CODE[i]); code = pick(spots) + r() + r() + r() + r(); }
    const room = conn.room(code), role = host ? 'host' : 'guest'; let g = 1, log = [], read = 0, peer = null, waits = [], left = false;
    const facts = () => peer && peer.g === g ? peer : null;
    const check = () => { waits = waits.filter((w) => { const v = w.get(); if (v === undefined) return true; w.ok(v); return false; }); };
    const need = (get) => new Promise((ok) => { waits.push({ get, ok }); check(); });
    const next = (want) => need(() => { const f = facts(); if (!f || read >= f.log.length || !want(f.log[read])) return undefined; return f.log[read++]; });
    const api = {
      code, host, say: (x) => room.presence(x), send(x) { log.push(x); room.presence({ log: log.slice() }); },
      peer: () => need(() => (peer ? true : undefined)), form: () => need(() => { const f = facts(); return f && E.FORMS[f.form] ? f.form : undefined; }),
      team: () => need(() => { const f = facts(); return f && Array.isArray(f.team) ? f.team : undefined; }),
      move: () => next((e) => e.p || e.r).then((e) => e.r ? e : { p: e.p.filter((q) => Number.isInteger(q) && q >= 0 && q < N).slice(0, 3) }),
      answer: () => next((e) => e.a).then((e) => e.a.map(([q, h, line]) => ({ q, hit: !!h, line: Array.isArray(line) ? line : null }))),
      again() { g++; log = []; read = 0; room.presence({ g, log: [], form: null, team: null }); },
      close() { left = true; waits = []; room.leave(); }, game: () => g,
    };
    room.onPeers(({ peers }) => {
      if (left) return; const other = peers.find((x) => !x.isMe && x.presence.role && x.presence.role !== role), was = !!peer;
      if (other) { const d = other.presence; peer = { g: d.g, log: Array.isArray(d.log) ? d.log : [], form: d.form, team: d.team }; if (api.gone) { api.gone = false; msg('Your friend is back.'); } check(); }
      else if (was && !api.gone && s && s.phase !== 'over') { api.gone = true; msg('Your friend has dropped out. Waiting for them.', `Code ${code}`); }
    });
    room.presence({ v: 1, role, g, log: [] });
    return api;
  }
  const hang = () => { if (net) net.close(); net = null; };
  let trying = 0;
  function online(code) {
    hang(); const mine = ++trying; $('code').hidden = $('invite').hidden = true; $('host').hidden = $('join').hidden = false; $('jcode').value = code || ''; $('omsg').textContent = code ? 'Your friend sent you this code. Tap Join.' : 'One of you makes a code. The other types it in.'; if (!$('online').open) $('online').showModal(); return mine;
  }
  async function link(code) {
    const mine = ++trying; $('host').hidden = $('join').hidden = true; $('omsg').textContent = 'Connecting.';
    try {
      const c = await connect(code); if (mine !== trying) return c.close(); net = c;
      if (!code) { $('code').textContent = c.code; $('code').hidden = $('invite').hidden = false; $('omsg').textContent = 'Send your friend this code. Keep this open until they join.'; } else $('omsg').textContent = `Looking for your friend in ${code}.`;
      const slow = code && setTimeout(() => { if (mine === trying) $('omsg').textContent = `Nobody in ${code} yet. Check the code, or wait for your friend.`; }, 9000);
      await c.peer(); clearTimeout(slow); if (mine !== trying) return; $('online').close(); M.track('football_battleships_start', { mode: 'friend' }); friendly();
    } catch (e) { if (mine !== trying) return; online(code); $('omsg').textContent = 'Couldn\'t reach the match server. Check your connection and try again.'; }
  }
  function friendly() { s = { mode: 'friend', team: E.randomTeam('4-4-2', Math.random), theirs: null, view: null, seen: null, turn: (net.game() % 2 === 1) === net.host ? 0 : 1, trail: [], phase: 'place' }; play(); }
  const invite = () => `${location.protocol === 'https:' ? location.origin + location.pathname : LINK}#join-${net.code}`;
  $('friend').onclick = () => online(); $('host').onclick = () => link();
  $('join').onsubmit = (e) => { e.preventDefault(); const c = $('jcode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 5 || !CODE.includes(c[0])) { $('omsg').textContent = 'Codes are five letters and numbers.'; return; } link(c); };
  $('invite').onclick = async () => { const text = `Play me at Football Battleships. Code ${net.code}`; if (navigator.share) { try { await navigator.share({ text, url: invite() }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(text + '\n' + invite()); $('invite').textContent = 'Copied. Paste it to your friend.'; } catch (e) { $('invite').textContent = 'Copying is blocked. Read out the code.'; } };
  const cancel = () => { trying++; hang(); $('online').close(); }; $('oquit').onclick = cancel; $('online').oncancel = (e) => { e.preventDefault(); cancel(); };

  /* ---------- Menu ---------- */
  function home() {
    run++; hang(); const d = M.day(), t = store.get('daily', null), m = store.get('match', null), r = store.get('record', null), today = t && t.day === d;
    $('daily').innerHTML = `Daily search ${d}<small>${today ? (t.phase === 'over' ? `Done in ${plural(t.trail.length, 'pass')}. See your result` : 'In progress. Carry on') : 'Find all eleven in the fewest passes'}</small>`;
    $('resume').hidden = !(m && m.phase === 'play'); if (m && m.view) $('resume').textContent = `Carry on v ${M.NAME[m.level]}, ${E.goals(m.view)}-${E.goals(m.seen)}`;
    $('record').textContent = r && r.streak > 1 ? `${r.streak} daily searches in a row` : '';
  }
  const fresh = () => { M.track('football_battleships_start', { mode: 'ai', level: M.level() }); s = { mode: 'ai', level: M.level(), team: E.randomTeam('4-4-2', Math.random), turn: 0, trail: [], phase: 'place' }; play(); };
  $('daily').onclick = daily; $('play').onclick = fresh; $('resume').onclick = () => { s = store.get('match'); play(); };
  $('again').onclick = () => { if (s && s.mode === 'friend' && net) { net.again(); friendly(); } else fresh(); };
  $('art').innerHTML = [0, 1, 0, 0, 0, 0, 0, 2, 2, 2, 0, 0, 0, 0, 1].map((k) => `<span class="${k ? 'g' : ''}">${k === 2 ? shirt(YOU) : k ? BALL.replace('<svg', '<svg style="width:46%"') : ''}</span>`).join('');
  M.home(); const j = location.hash.match(/^#join-([A-Za-z0-9]{5})$/); if (j) { history.replaceState(null, '', location.pathname + location.search); online(j[1].toUpperCase()); }
})();
