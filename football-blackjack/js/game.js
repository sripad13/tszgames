// Football Blackjack: the page. Runs the match and draws the attack.
(function () {
  const E = window.Engine;
  const M = Match({ id: 'fbj', name: 'Football Blackjack', url: 'https://games.thesportzine.com/football-blackjack/', launch: Date.UTC(2026, 11, 24), onHome: home });
  const { $, store, snd, wait, msg, buttons } = M;
  let s = null, run = 0;
  const pick = (l) => l[Math.floor(Math.random() * l.length)], rival = () => M.NAME[s.level], save = () => store.set(s.daily ? 'daily' : 'match', s);
  $('ball').innerHTML = BALL;

  /* ---------- The pitch. The goal is at the top when you attack and at the bottom when you defend. ---------- */
  const mineHand = () => s.by === 0 ? s.att : s.keep, theirHand = () => s.by === 0 ? s.keep : s.att;
  const yard = (n) => { const f = 16 + 68 * Math.min(23, n) / 23; return (s.by === 0 ? 100 - f : f) + '%'; }; // 0 to 23 along the lane
  function ballAt(n) { const l = $('lane').getBoundingClientRect(), p = $('pitch').getBoundingClientRect(); $('ball').classList.remove('fly'); $('ball').style.left = l.left - p.left + l.width / 2 + 'px'; $('ball').style.top = yard(n); }
  function pitch() {
    const up = s.by === 0; $('goal').className = 'goal ' + (up ? 'up' : 'down'); $('flag').style.top = yard(21.6);
    $('lane').innerHTML = [5, 10, 15, 20].map((n) => `<i style="top:${up ? 100 - n / 23 * 100 : n / 23 * 100}%">${n}</i>`).join('');
    $('role').innerHTML = `<span>${up ? 'Your attack' : 'You\'re in goal'}</span>`;
  }
  function hand(where, cards, hide, fresh) {
    const h = $(where).querySelector('.hand'); h.dataset.n = cards.length;
    h.innerHTML = cards.map((c, i) => Card.html(i === 0 && hide ? null : E.RANKS[c >> 2], c & 3, i >= cards.length - (fresh || 0) ? 'in' : '')).join('');
  }
  const label = (cards) => { const t = E.total(cards); return t > 21 ? `${t}, over` : String(t); };
  function draw(o) { // {mine: new cards, opp: new cards, open: rival's hidden card is up}
    o = o || {}; const open = o.open || s.phase === 'ready' || s.phase === 'over', them = theirHand();
    if (o.mine !== undefined || !o.opp) hand('mine', mineHand(), false, o.mine); if (o.opp !== undefined || !o.mine) hand('opp', them, !open, o.opp);
    $('mine').querySelector('.tot').textContent = label(mineHand());
    $('opp').querySelector('.tot').textContent = open ? label(them) : `${E.total(them.slice(1))} + hidden card`;
    document.querySelectorAll('.tot').forEach((e) => e.classList.remove('win'));
    ballAt(s.by === 0 || open ? E.total(s.att) : E.total(s.att.slice(1)));
  }
  const bar = () => M.bar(s.score[0], s.round ? E.minute(s) + '\'' : '0\'', s.score[1], rival());

  /* ---------- Your turn ---------- */
  const pc = (n) => Math.round(n * 20) * 5 + '%';
  function ask() {
    const atk = s.phase === 'attack', t = E.total(mineHand());
    return new Promise((go) => {
      if (s.phase === 'over21') {
        const back = E.total(mineHand().slice(0, -1)); msg(s.by === 0 ? `${t}. The flag is up!` : `${t}. You've gone too far.`, 'VAR takes that card back. You only get one.');
        return buttons([{ label: 'Ask VAR', sub: s.by === 0 ? `shoot with ${back}` : `stay on ${back}`, cls: 'main', id: 'var', go: () => go('var') }, { label: 'Accept it', sub: 'save your check', id: 'accept', go: () => go('accept') }]);
      }
      const o = s.level === 'rookie' ? E.odds(s) : null, first = !store.get('played', 0);
      msg(atk ? (first && s.round === 1 ? `You have ${t}. Get near 21, but not over.` : `You have ${t}. Shoot, or one more?`) : `You have ${t}. They show ${E.total(s.att.slice(1))}, plus one hidden.`, atk ? (first ? 'Your rival needs to match your total to save it.' : `${rival()} shows a ${E.RANKS[s.keep[1] >> 2]}.`) : 'Match or beat their total to save it.');
      const five = atk && s.att.length === 4;
      buttons([{ label: 'Draw', sub: o ? `about ${pc(o.draw)}` : five ? 'fifth card scores' : atk ? 'one more pass' : 'one more card', id: 'draw', cls: 'main', go: () => go('draw') }, { label: atk ? 'Shoot' : 'Stay', sub: o ? `about ${pc(o.stop)}` : `on ${t}`, cls: 'shoot', id: 'stop', go: () => go('stop') }]);
    });
  }

  /* ---------- The match ---------- */
  async function play() {
    const me = ++run, gone = () => me !== run; M.enter(); M.shout(''); bar();
    if (s.phase === 'ready' && !s.round) { s.by = 0; pitch(); $('ball').style.transition = 'none'; ballAt(0); void $('ball').offsetWidth; $('ball').style.transition = ''; ['mine', 'opp'].forEach((x) => { $(x).querySelector('.hand').innerHTML = ''; $(x).querySelector('.tot').textContent = ''; }); msg('Ten attacks, five each. You go first.', 'Orange is you, white is them.'); await M.press('Kick off'); if (gone()) return; snd.whistle(); }
    else if (s.phase !== 'ready' && s.phase !== 'over') { pitch(); draw(); }
    while (s.phase !== 'over') {
      if (s.phase === 'ready') {
        E.start(s); M.shout(''); $('goal').classList.remove('hit'); bar(); pitch(); buttons([]); ballAt(0);
        const now = s.phase === 'ready' || s.phase === 'over'; save();
        const keepPhase = s.phase; if (now) s.phase = 'attack'; draw({ mine: 2, opp: 2 }); s.phase = keepPhase; snd.card(); setTimeout(snd.card, 140);
        msg(s.by === 0 ? 'Your attack.' : `${rival()} attacks. You're in goal.`, ''); await wait(1000); if (gone()) return;
        if (now) { await finish(gone); if (gone()) return; } continue;
      }
      const who = E.actor(s), was = s.phase, att = s.att.length, keep = s.keep.length; let a;
      if (who === 0) { a = await ask(); if (gone()) return; }
      else { buttons([]); msg(`${rival()} is ${s.phase === 'over21' ? 'checking with VAR' : s.phase === 'attack' ? 'on the ball' : 'in goal'}.`, ''); await wait(800); if (gone()) return; a = E.think(s); }
      const over = E.total(who === s.by ? s.att : s.keep); E.act(s, a); save();
      if (a === 'draw') {
        snd.card(); const done = s.phase === 'ready' || s.phase === 'over', ph = s.phase; if (done) s.phase = was; draw(who === 0 ? { mine: 1 } : { opp: 1 }); s.phase = ph; await wait(650); if (gone()) return;
      } else if (a === 'var') { snd.whistle(); draw(); M.shout('VAR', 'Card taken back', 'small'); msg(who === 0 ? 'The check goes your way.' : `VAR helps ${rival()} out.`, ''); await wait(1400); if (gone()) return; M.shout(''); }
      else if (a === 'stop' && was === 'attack') { snd.tap(); msg(who === 0 ? `You shoot with ${over}.` : `${rival()} shoots!`, who === 0 ? 'Can they match it?' : ''); await wait(800); if (gone()) return; }
      if (s.phase === 'ready' || s.phase === 'over') { await finish(gone); if (gone()) return; }
    }
    fullTime();
  }
  async function finish(gone) {
    const r = s.result, mine = r.by === 0; buttons([]); draw({ open: true }); $('opp').querySelector('.card').classList.add('flip'); snd.card(); await wait(700); if (gone()) return;
    const off = r.how === 'offside';
    if (!off) { snd.kick(); const g = $('goal').getBoundingClientRect(), p = $('pitch').getBoundingClientRect(); $('ball').classList.add('fly'); $('ball').style.left = g.left - p.left + g.width * (r.goal ? .72 : .5) + 'px'; $('ball').style.top = g.top - p.top + g.height * (r.goal ? .5 : mine ? 1.7 : -.7) + 'px'; await wait(430); if (gone()) return; }
    if (r.goal) { $('goal').classList.add('hit'); mine ? snd.roar() : snd.groan(); } else off ? snd.whistle() : snd.thud();
    if (!off) (r.goal === mine ? $('mine') : $('opp')).querySelector('.tot').classList.add('win');
    bar(); M.shout(r.goal ? 'Goal!' : off ? 'Offside!' : 'Saved!', r.goal ? `${s.score[0]}-${s.score[1]}` : '', r.goal && !mine ? 'them' : r.goal ? '' : 'small');
    const you = mine ? 'You' : rival(), keep = mine ? rival() : 'You';
    msg(off ? `${you} went over with ${r.att}.` : r.how === 'top' ? '21 in two cards. Top corner!' : r.how === 'five' ? 'Five cards, one team goal.' : r.how === 'beaten' ? (mine ? `${keep} went over with ${r.keep}. It's in!` : `You went over with ${r.keep}. They score.`) : r.goal ? `${r.att} beats ${r.keep}.${mine ? ' It\'s in!' : ' They score.'}` : r.att === r.keep ? `${r.att} each, so it's a save.` : `${r.keep} beats ${r.att}. ${mine ? 'They save it.' : 'You save it!'}`, '');
    await wait(1100); if (gone()) return;
    if (s.phase === 'over') { await wait(900); return; }
    const left = E.RULES.attacks - s.round;
    if (s.round === 5) snd.whistle(2);
    if (s.round === E.RULES.attacks) { snd.whistle(2); M.shout('Extra time', 'One attack each', 'small'); }
    await M.press(s.by === 0 ? 'Defend the next one' : 'Next attack', s.round === 5 ? 'half-time' : left > 0 ? `${left} left` : 'extra time');
  }
  function fullTime() {
    if (!s.counted) { s.counted = true; M.record(s.score[0] > s.score[1], s.daily); store.set('played', 1); M.track('football_blackjack_end', { level: s.level, daily: !!s.daily, goals_for: s.score[0], goals_against: s.score[1] }); snd.whistle(3); }
    s.daily ? save() : store.set('match', null);
    const won = s.score[0] > s.score[1], r = store.get('record', { streak: 0 }), extra = s.round > E.RULES.attacks;
    M.full({ title: won ? 'You win' : extra ? 'Beaten in extra time' : 'Full time', big: `${s.score[0]}-${s.score[1]}`, text: s.daily ? `Daily match ${s.daily}. ${won && r.streak > 1 ? r.streak + ' daily wins in a row. ' : ''}New cards at midnight UTC.` : won ? `You beat ${rival()}.${s.level === 'legend' ? '' : ' Try the next level up.'}` : `${rival()} takes this one.`,
      trail: s.trail.map((t) => `<i class="${t}">${t === 'G' || t === 'g' ? BALL : ''}</i>`).join(''), share: `Football Blackjack${s.daily ? ' #' + s.daily : ` v ${rival()}`}: ${s.score[0]}-${s.score[1]}\n${[0, 1].map((k) => (k ? 'Them ' : 'You ') + s.trail.filter((t, i) => i % 2 === k).map((t) => t === 'G' || t === 'g' ? '⚽' : '❌').join('')).join('\n')}`, again: s.daily ? 'Play the AI' : '' });
  }

  /* ---------- Menu ---------- */
  function home() {
    run++; const d = M.day(), t = store.get('daily', null), m = store.get('match', null), r = store.get('record', null), today = t && t.daily === d;
    $('daily').innerHTML = `Daily match ${d}<small>${today ? (t.phase === 'over' ? `Played: ${t.score[0]}-${t.score[1]}. See your result` : 'In progress. Carry on') : 'Same cards for everyone, one go'}</small>`;
    $('resume').hidden = !(m && m.phase !== 'over'); if (m) $('resume').textContent = `Carry on v ${M.NAME[m.level]}, ${m.score[0]}-${m.score[1]}`;
    $('record').textContent = r ? `Won ${r.w}, lost ${r.l}${r.streak > 1 ? `, ${r.streak} daily wins in a row` : ''}` : '';
  }
  function start(m) { s = m; if (s.phase === 'over') { M.enter(); M.shout(''); buttons([]); msg('', ''); bar(); pitch(); draw(); fullTime(); } else play(); }
  const fresh = () => { M.track('football_blackjack_start', { level: M.level() }); start(E.newMatch({ seed: Date.now() + '-' + Math.random(), level: M.level() })); };
  $('daily').onclick = () => { const d = store.get('daily', null); if (d && d.daily === M.day()) return start(d); start(E.newMatch({ seed: 'daily-' + M.day(), level: 'pro', daily: M.day() })); };
  $('play').onclick = $('again').onclick = fresh; $('resume').onclick = () => start(store.get('match'));
  addEventListener('resize', () => { if (s && s.att && $('menu').hidden) { const b = s.by === 0 || s.phase === 'ready' ? E.total(s.att) : E.total(s.att.slice(1)); ballAt(b); } });
  $('art').innerHTML = Card.html('A', 1) + Card.html('8', 0) + Card.html('2', 2);
  M.home();
})();
