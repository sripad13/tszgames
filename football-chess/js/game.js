// Football Chess: the page. Draws the board, runs matches and the daily puzzle.
(function () {
  const E = window.Engine, N = E.N, W = E.W;
  const M = Match({ id: 'fchess', name: 'Football Chess', url: 'https://games.thesportzine.com/football-chess/', launch: Date.UTC(2026, 11, 24), onHome: home });
  const { $, store, snd, wait, msg, buttons } = M;
  const YOU = '#ff6a1f', INK = '#0d1017';

  /* ---------- Pieces ---------- */
  const SHAPE = [
    '<path d="M46 10h8v8h8v8h-8v7c17-6 30 2 28 16-1 9-9 14-12 23H30c-3-9-11-14-12-23-2-14 11-22 28-16v-7h-8v-8h8z"/><path d="M50 40v26" fill="none"/>',
    '<path d="M27 16h11v9h7v-9h10v9h7v-9h11v20l-8 7v29H35V43l-8-7z"/><path d="M35 45h30" fill="none"/>',
    '<path d="M50 9a6 6 0 0 1 5 9c14 11 19 23 15 34-2 6-5 9-9 12l3 8H36l3-8c-4-3-7-6-9-12-4-11 1-23 15-34a6 6 0 0 1 5-9z"/><path d="M55 27L43 43" fill="none"/>',
    '<path d="M29 72c0-15 15-21 15-32-6 3-10 9-17 9l-7-9 14-17 3-11 9 7c19 0 30 16 28 34l-3 19z"/><circle cx="41" cy="30" r="2.500" fill="#0d1017"/><path d="M56 27c7 5 9 14 8 24" fill="none"/>',
    '<path d="M15 30l15 17 3-27 17 22 17-22 3 27 15-17-9 42H24z"/><circle cx="15" cy="27" r="5"/><circle cx="33" cy="17" r="5"/><circle cx="67" cy="17" r="5"/><circle cx="85" cy="27" r="5"/>',
  ];
  const piece = (k, col) => `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="${col}" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round">${SHAPE[k]}<path d="M24 90v-7q0-9 9-9h34q9 0 9 9v7z"/></g></svg>`;
  const Nm = E.KINDS;

  /* ---------- Board ---------- */
  const board = $('board'), sq = {}, men = [];
  const top = (q) => q >= 70 ? 7.78 : q >= 63 ? .03 : Math.floor(q / W) + .75, left = (q) => q % W;
  const place = (e, q) => { e.style.left = `calc(var(--s)*${left(q)})`; e.style.top = `calc(var(--s)*${top(q)})`; };
  for (let q = 0; q < N; q++) add(q, 'sq' + (q % 2 ? ' alt' : ''));
  for (const g of [65, 66, 67, 72, 73, 74]) add(g, 'sq goalmouth');
  function add(q, cls) { const b = document.createElement('button'); b.className = cls; b.base = cls; place(b, q); b.onclick = () => tap(q); sq[q] = b; board.append(b); }
  board.append(Object.assign(document.createElement('div'), { className: 'lines' }));
  for (let i = 0; i < 10; i++) { const d = document.createElement('div'); d.className = 'man'; d.innerHTML = piece(i % 5, i < 5 ? YOU : '#fff'); men.push(d); board.append(d); }
  const ball = Object.assign(document.createElement('div'), { className: 'ball', innerHTML: BALL }); board.append(ball);

  /* ---------- State ---------- */
  let s = null, p = null, pz = null, sel = -1, via = -1, mode = 'kick', busy = true, run = 0, hint = -1;
  const col = (q) => 'ABCDEFG'[q % W] + (7 - Math.floor(q / W));
  function draw(moving) {
    const h = E.holder(p);
    men.forEach((d, i) => { place(d, p.pos[i]); d.classList.toggle('sel', i === sel); d.classList.toggle('off', i === p.down && E.side(i) === p.turn); });
    place(ball, p.ball); ball.classList.toggle('loose', h < 0);
    const last = s && s.last;
    for (const q in sq) {
      const b = sq[q]; b.className = b.base; const o = q < N ? p.occ[q] : -1;
      if (last && !moving && via < 0 && (+q === last.from || +q === last.to)) b.classList.add('last');
      if (+q === hint) b.classList.add('hint');
      b.setAttribute('aria-label', q >= N ? 'Goal' : `${col(+q)}${o >= 0 ? ', ' + (o < 5 ? 'your ' : 'rival ') + Nm[o % 5] : ''}${+q === p.ball ? ', ball' : ''}`);
    }
    if (busy) return;
    if (sel >= 0) sq[p.pos[sel]].classList.add('from');
    for (const t of targets()) sq[t.q].classList.add(t.kind);
  }
  // Where the selected player can go or kick, given a free pass already made
  function legal() { return E.moves(p).filter((m) => E.pre(m) < 0); }
  function targets() {
    if (sel < 0) return [];
    const h = E.holder(p), out = [], on = sel === h;
    for (const m of legal()) {
      if (m >= 1000) { if (!on) continue; const q = m - 1000; if (q >= N) out.push({ q, m, kind: 'shot' }); else if (p.occ[q] >= 0) { if (via < 0) out.push({ q, m, kind: 'mate' }); } else if (mode === 'kick') out.push({ q, m, kind: 'kick' }); }
      else if (Math.floor(m / 100) === sel && (!on || mode === 'step')) out.push({ q: m % 100, m, kind: p.occ[m % 100] >= 0 ? 'tackle' : 'go' });
    }
    return out;
  }
  const mine = (i) => i >= 0 && E.side(i) === p.turn;
  function tap(q) {
    if (busy) return;
    const t = targets().find((x) => x.q === q);
    if (t) {
      if (t.kind === 'mate') { via = q; const from = p.ball; p.ball = q; p.from = from; sel = p.occ[q]; mode = 'kick'; hint = -1; snd.kick(); draw(true); panel(); return; }
      return commit(via >= 0 ? (via + 1) * 10000 + t.m : t.m);
    }
    const o = q < N ? p.occ[q] : -1;
    if (mine(o)) { if (o !== sel) { sel = o; mode = 'kick'; } else if (o === E.holder(p)) mode = mode === 'kick' ? 'step' : 'kick'; snd.tap(); } else sel = -1;
    draw(via >= 0); panel();
  }
  let commit = () => {};
  function panel() {
    const h = E.holder(p), on = sel >= 0 && sel === h, list = [], goal = E.shots(p, p.turn).length > 0, danger = E.shots(p, 1 - p.turn).length > 0, you = s.mode === 'two' ? (p.turn ? 'White' : 'Orange') : 'You';
    let text = via >= 0 ? 'Free pass played. Now move, or shoot.' : goal ? 'There\'s a goal on!' : danger ? 'They can score next. Block it or tackle.' : mine(h) ? (s.mode === 'two' ? `${you} to play, on the ball.` : 'You\'re on the ball.') : h < 0 ? (s.mode === 'two' ? `${you} to play. The ball is loose.` : 'The ball is loose. Go and get it.') : s.mode === 'two' ? `${you} to play.` : 'They have the ball.';
    if (pz && via < 0) text = `Your turn. Score in ${pz.left === 1 ? 'one' : pz.left === 2 ? 'two' : 'three'}.`;
    const sub = sel < 0 ? mine(h) ? 'Tap the player on the ball to pass or shoot.' : 'Tap a player to see where he can go.' : on ? (mode === 'kick' ? `The ${Nm[sel % 5]} kicks along these lines.` : 'With the ball, one step any way.') : `The ${Nm[sel % 5]} can move here.`;
    if (on) list.push({ label: 'Pass or shoot', cls: mode === 'kick' ? 'on' : '', go() { mode = 'kick'; draw(via >= 0); panel(); } }, { label: 'Dribble', cls: mode === 'step' ? 'on' : '', id: 'step', go() { mode = 'step'; draw(via >= 0); panel(); } });
    if (via >= 0) list.push({ label: 'Take it back', go() { p.ball = p.from; via = -1; sel = -1; draw(); panel(); } }, { label: 'End turn', id: 'end', go() { commit(1000 + via); } });
    else if (pz && pz.tries > 1 && hint < 0) list.push({ label: 'Hint', go() { const m = pz.row[12]; hint = pz.left === pz.row[0] ? (E.pre(m) >= 0 || m >= 1000 ? pz.row[11] : p.pos[Math.floor(m / 100)]) : p.ball; pz.hinted = true; draw(); msg('Start with the player marked in blue.'); } });
    else if (!list.length) list.push({ label: mine(h) ? 'Pick the player on the ball' : 'Pick your nearest player', id: 'pick', go() { sel = mine(h) ? h : nearest(); draw(); panel(); } });
    msg(text, sub); buttons(list);
  }
  function nearest() { // whoever can reach the ball, or else the queen
    const m = legal().find((x) => x < 1000 && x % 100 === p.ball); return m === undefined ? p.turn * 5 + 4 : Math.floor(m / 100);
  }
  function choose() {
    return new Promise((done) => {
      busy = false; via = -1; mode = 'kick'; sel = -1; draw(); panel(); // nobody picked: with the ball picked, a tap on a near team-mate would pass to him
      commit = (m) => { if (via >= 0) p.ball = p.from; busy = true; via = -1; sel = -1; hint = -1; commit = () => {}; buttons([]); done(m); };
    });
  }
  // Shows a move on the board, one part at a time. `m` has not been played on `p` yet.
  async function show(m, quick) {
    const pre = E.pre(m), b = E.bare(m); sel = -1; busy = true;
    if (pre >= 0 && !quick) { snd.kick(); place(ball, pre); ball.classList.remove('loose'); await wait(480); }
    E.make(p, m); draw(true); b >= 1000 ? snd.kick() : p.down >= 0 ? snd.thud() : snd.tap(); await wait(380);
  }

  /* ---------- Matches ---------- */
  const them = () => s.mode === 'two' ? 'White' : M.NAME[s.level];
  const bar = () => { M.bar(s.score[0], pz ? 'Puzzle' : `${E.RULES.turns - s.turns} left`, s.score[1], pz ? 'Them' : them()); document.querySelector('.side.you').textContent = s.mode === 'two' ? 'Orange' : 'You'; };
  async function match(state) {
    const me = ++run, gone = () => me !== run; s = state; pz = null; hint = -1; p = E.revive(s.p); M.enter(); M.shout(''); busy = true; sel = via = -1; bar(); draw();
    if (!s.turns) { msg(s.mode === 'two' ? 'Orange attacks the top goal. White attacks the bottom.' : 'You\'re orange, attacking the top goal.', 'The ball starts loose in the middle.'); await M.press('Kick off'); if (gone()) return; snd.whistle(); }
    while (!s.over) {
      p = E.revive(s.p); bar(); let m, ai = p.turn === 1 && s.mode === 'ai';
      if (ai) { busy = true; draw(); buttons([]); msg(`${them()} is thinking.`, ''); await wait(450); if (gone()) return; m = E.think(p, s.level); }
      else { m = await choose(); if (gone()) return; }
      const who = p.turn; await show(m, !ai); if (gone()) return;
      E.play(s, m); if (s.mode === 'ai' || s.mode === 'two') store.set('match', s);
      if (s.last.goal) {
        bar(); who === 0 || s.mode === 'two' ? snd.roar() : snd.groan(); M.shout('Goal!', `${s.score[0]}-${s.score[1]}`, who ? 'them' : '');
        msg(who === 0 ? `Your ${Nm[s.last.by % 5]} finds the net.`.replace('Your', s.mode === 'two' ? 'Orange\'s' : 'Your') : `Their ${Nm[s.last.by % 5]} scores.`.replace('Their', s.mode === 'two' ? 'White\'s' : 'Their'), s.over ? '' : 'Back to the kick-off.');
        await wait(1700); if (gone()) return;
        if (!s.over) { await M.press('Kick off'); if (gone()) return; } M.shout(''); p = E.revive(s.p); busy = true; draw(true); await wait(300);
      } else if (ai && !s.over) { p = E.revive(s.p); draw(); }
      if (gone()) return;
    }
    snd.whistle(3); store.set('match', null);
    const [a, b] = s.score, won = a === b ? null : a > b; if (s.mode === 'ai') M.record(won); M.track('football_chess_end', { mode: s.mode, level: s.level, goals_for: a, goals_against: b });
    M.full({ title: s.mode === 'two' ? (won === null ? 'All square' : (won ? 'Orange' : 'White') + ' win') : won === null ? 'A draw' : won ? 'You win' : 'Full time', big: `${a}-${b}`, text: s.mode === 'two' ? 'Swap sides and go again?' : won ? `You beat ${them()}.${s.level === 'legend' ? '' : ' Try the next level up.'}` : won === null ? `Honours even with ${them()}.` : `${them()} takes this one.`, share: `Football Chess${s.mode === 'two' ? '' : ` v ${them()}`}: ${a}-${b}` });
  }

  /* ---------- Daily puzzle ---------- */
  async function puzzle() {
    const me = ++run, gone = () => me !== run, d = M.day(), row = PUZZLES[(d - 1) % PUZZLES.length], saved = store.get('daily', null);
    const st = saved && saved.day === d ? saved : { day: d, tries: 0, done: false, hinted: false };
    M.enter(); M.shout('');
    if (st.done) { s = { mode: 'puzzle', score: [1, 0], turns: 0 }; pz = { row, left: row[0], tries: st.tries }; p = E.position(0, row.slice(1, 11), row[11]); busy = true; sel = via = -1; bar(); draw(); msg('', ''); buttons([]); return solved(st, row); }
    for (;;) {
      if (!st.tries) M.track('football_chess_puzzle_start', { day: d }); st.tries++; store.set('daily', st);
      s = { mode: 'puzzle', score: [0, 0], turns: 0, last: null }; p = E.position(0, row.slice(1, 11), row[11]); pz = { row, left: row[0], tries: st.tries, hinted: st.hinted }; hint = -1; bar(); let end = '';
      while (!end) {
        const m = await choose(); if (gone()) return;
        if (pz.hinted) st.hinted = true;
        await show(m, true); if (gone()) return; pz.left--;
        if (E.isGoal(m)) { end = 'goal'; break; }
        if (!pz.left) { end = 'out'; break; }
        busy = true; buttons([]); msg('They reply.', ''); await wait(350); if (gone()) return;
        const r = E.reply(p, pz.left); const at = { from: r % 10000 >= 1000 ? p.ball : p.pos[Math.floor(r % 10000 / 100)], to: r % 10000 >= 1000 ? r % 10000 - 1000 : r % 100 };
        await show(r); if (gone()) return; s.last = at; if (E.isGoal(r)) end = 'lost';
      }
      if (end === 'goal') { s.score[0] = 1; bar(); snd.roar(); M.shout('Goal!', st.tries === 1 ? 'First try' : `Try ${st.tries}`); msg('You found it.', ''); st.done = true; store.set('daily', st); M.record(true, d); M.track('football_chess_puzzle', { day: d, tries: st.tries }); await wait(1700); if (gone()) return; M.shout(''); return solved(st, row); }
      snd.groan(); msg(end === 'lost' ? 'They broke away and scored.' : 'Out of turns. There\'s a quicker way.', 'You can try as often as you like.'); store.set('daily', st);
      await M.press('Try again', `try ${st.tries + 1}`); if (gone()) return;
    }
  }
  function solved(st, row) {
    const r = store.get('record', { streak: 1 }), word = ['', '', 'two', 'three'][row[0]];
    M.full({ title: 'Solved', big: st.tries === 1 ? '1st try' : `${st.tries} tries`, text: `Daily puzzle ${st.day}: score in ${word}.${r.streak > 1 ? ` ${r.streak} days in a row.` : ''} New one at midnight UTC.`, share: `Football Chess puzzle #${st.day}: score in ${word}\n${st.tries > 6 ? '⬜ x' + (st.tries - 1) + ' ' : '⬜'.repeat(st.tries - 1)}⚽${st.hinted ? ' (with a hint)' : ''}`, again: 'Play the AI' });
  }

  /* ---------- Menu ---------- */
  function home() {
    run++; busy = true; const d = M.day(), st = store.get('daily', null), m = store.get('match', null), r = store.get('record', null), n = PUZZLES[(d - 1) % PUZZLES.length][0];
    const sub = st && st.day === d && st.done ? 'Solved. See your result' : `Find the goal in ${n === 2 ? 'two' : 'three'} turns`; $('daily').innerHTML = `Daily puzzle ${d}<small>${sub}</small>`;
    $('resume').hidden = !m; if (m) $('resume').textContent = `Carry on ${m.mode === 'two' ? 'two players' : 'v ' + M.NAME[m.level]}, ${m.score[0]}-${m.score[1]}`;
    $('record').textContent = r && r.streak > 1 ? `${r.streak} daily puzzles in a row` : '';
  }
  const fresh = (mode) => { M.track('football_chess_start', { mode, level: M.level() }); match(E.newMatch({ level: M.level(), mode })); };
  $('daily').onclick = puzzle; $('play').onclick = () => fresh('ai'); $('two').onclick = () => fresh('two'); $('again').onclick = () => fresh(s && s.mode === 'two' ? 'two' : 'ai'); $('resume').onclick = () => match(store.get('match'));
  $('art').innerHTML = [3, 1, 4, 2].map((k, i) => piece(k, i % 2 ? '#fff' : YOU)).join('');
  $('who').innerHTML = Nm.map((n, k) => `<div>${piece(k, YOU)}${n[0].toUpperCase() + n.slice(1)}</div>`).join('');
  p = E.position(0); draw(); M.home();
})();
