// Shared parts of Football Chess, Football Blackjack and Football Battleships:
// saving on the device, sound, messages, buttons, sharing, the menu and the card pictures.
(function (w) {
  const $ = (id) => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  w.Match = function (o) { // {id, name, url, launch: day 1 as a UTC date, onHome, onLevel}
    const store = {
      get(k, d) { try { const v = JSON.parse(localStorage.getItem(o.id + '-' + k)); return v === null ? d : v; } catch (e) { return d; } },
      set(k, v) { try { v === null ? localStorage.removeItem(o.id + '-' + k) : localStorage.setItem(o.id + '-' + k, JSON.stringify(v)); } catch (e) { /* private mode: play without saving */ } },
    };
    const day = () => Math.max(1, Math.floor((Date.now() - o.launch) / 86400000) + 1);
    const track = (name, data) => { try { w.gtag && w.gtag('event', name, data); } catch (e) { /* no analytics */ } };

    /* ---------- Sound, made in the browser ---------- */
    let ac = null, mute = store.get('mute', false);
    function audio() { if (mute) return null; try { ac = ac || new (w.AudioContext || w.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (e) { return null; } }
    function tone(type, f1, f2, len, vol, when) {
      const a = audio(); if (!a) return; const t = a.currentTime + (when || 0), s = a.createOscillator(), v = a.createGain();
      s.type = type; s.frequency.setValueAtTime(f1, t); s.frequency.exponentialRampToValueAtTime(f2, t + len);
      v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(v).connect(a.destination); s.start(t); s.stop(t + len);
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
      card: () => noise(2600, .07, .22, .005), tap: () => tone('triangle', 240, 150, .07, .16), kick: () => tone('sine', 170, 50, .16, .5), thud: () => tone('sine', 110, 60, .12, .4),
      whistle(n) { for (let i = 0; i < (n || 1); i++) for (let k = 0; k < 6; k++) tone('square', 2350 + (k % 2) * 130, 2350, .06, .035, i * .42 + k * .05); },
      roar: () => noise(750, 2.600, .5, .25), groan: () => noise(300, 1.300, .35, .2),
    };
    const loud = () => { $('sound').classList.toggle('mute', mute); $('sound').setAttribute('aria-pressed', !mute); };
    $('sound').onclick = () => { mute = !mute; store.set('mute', mute); loud(); if (!mute) snd.tap(); }; loud();

    /* ---------- Messages and buttons ---------- */
    const wait = (ms) => new Promise((r) => setTimeout(r, still ? Math.min(ms, 500) : ms));
    const msg = (t, sub) => { $('msg').textContent = t; if (sub !== undefined) $('have').textContent = sub; };
    function shout(big, small, cls) { $('shout').className = cls || ''; $('shout').replaceChildren(...[big && ['b', big], big && small && ['i', small]].filter(Boolean).map(([tag, t]) => Object.assign(document.createElement(tag), { textContent: t }))); }
    function buttons(list) { // [{label, sub, cls, go, off, id}]
      $('acts').replaceChildren(...list.map((b) => {
        const e = document.createElement('button'); e.className = b.cls || ''; e.textContent = b.label; if (b.id) e.id = b.id; e.disabled = !!b.off;
        if (b.sub) e.append(Object.assign(document.createElement('small'), { textContent: b.sub }));
        e.onclick = () => { snd.tap(); b.go(); }; return e;
      }));
    }
    const press = (label, sub) => new Promise((go) => buttons([{ label, sub, cls: 'main', go, id: 'next' }]));
    function bar(a, clock, b, them) { $('s0').textContent = a; $('s1').textContent = b; $('clock').textContent = clock; if (them) $('them').textContent = them; }

    /* ---------- Full time and sharing ---------- */
    let shareText = '';
    function full({ title, big, text, trail, share, again }) {
      $('ft').textContent = title; $('fs').textContent = big; $('fmsg').textContent = text; $('trail').innerHTML = trail || ''; shareText = share + '\n' + o.url;
      $('share').textContent = 'Share result'; $('again').textContent = again || 'Play again'; if (!$('full').open) $('full').showModal();
    }
    $('share').onclick = async () => {
      track('share', { method: o.id });
      if (navigator.share) { try { await navigator.share({ text: shareText }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(shareText); $('share').textContent = 'Copied. Paste it anywhere.'; } catch (e) { $('share').textContent = 'Copying is blocked in this browser'; }
    };

    /* ---------- Menu ---------- */
    let level = store.get('level', 'rookie');
    const picks = document.querySelectorAll('.levels [data-l]');
    const show = () => picks.forEach((b) => b.setAttribute('aria-checked', b.dataset.l === level));
    picks.forEach((b) => { b.onclick = () => { level = b.dataset.l; store.set('level', level); show(); }; }); show();
    function home() { $('menu').hidden = false; $('game').inert = true; if ($('full').open) $('full').close(); o.onHome(); }
    function enter() { $('menu').hidden = true; $('game').inert = false; if ($('full').open) $('full').close(); audio(); }
    $('quit').onclick = $('toMenu').onclick = home; $('full').oncancel = (e) => { e.preventDefault(); home(); };
    $('how').onclick = $('help').onclick = () => $('rules').showModal(); $('rulesOk').onclick = () => $('rules').close();

    // Wins, losses and a run of daily wins. Returns the updated record.
    function record(won, daily) {
      const r = store.get('record', { w: 0, l: 0, d: 0, streak: 0, last: 0 }); r[won === null ? 'd' : won ? 'w' : 'l']++;
      if (daily) { r.streak = won ? (r.last === daily - 1 ? r.streak + 1 : 1) : 0; r.last = daily; }
      store.set('record', r); return r;
    }
    return { $, store, day, track, snd, wait, msg, shout, buttons, press, bar, full, home, enter, record, still, level: () => level, NAME: { rookie: 'Rookie', pro: 'Pro', legend: 'Legend' } };
  };

  /* ---------- Cards: squad shirts, with the rank as the number. Suits: 0 spades, 1 hearts, 2 diamonds, 3 clubs ---------- */
  const SUIT = [
    { n: 'spades', c: '#171b26', p: 'M50 8c14 18 34 28 34 48a18 18 0 0 1-29 14c1 9 4 15 9 20H36c5-5 8-11 9-20a18 18 0 0 1-29-14C16 36 36 26 50 8z', kit: '<path d="M38 20v90M50 20v90M62 20v90" stroke="#fff" stroke-opacity=".2" stroke-width="5"/>' },
    { n: 'hearts', c: '#d6202b', p: 'M50 90C20 66 10 52 10 35a20 20 0 0 1 40-6 20 20 0 0 1 40 6c0 17-10 31-40 55z', kit: '<path d="M10 58h80M10 78h80M10 98h80" stroke="#fff" stroke-opacity=".22" stroke-width="8"/>' },
    { n: 'diamonds', c: '#1a5fe0', p: 'M50 6l32 44-32 44L18 50z', kit: '<path d="M22 34L82 108" stroke="#fff" stroke-opacity=".25" stroke-width="16"/>' },
    { n: 'clubs', c: '#0a7a3c', p: 'M50 8a20 20 0 0 1 17 31 20 20 0 1 1-12 31c1 9 4 15 9 20H36c5-5 8-11 9-20a20 20 0 1 1-12-31A20 20 0 0 1 50 8z', kit: '<path d="M50 20h40v95H50z" fill="#fff" fill-opacity=".17"/>' },
  ];
  const SHIRT = 'M34 36q16 12 32 0l14 5 14 21-14 10-5-6v44H25V66l-5 6L6 62l14-21z';
  const BACK = '<svg viewBox="0 0 100 140" aria-hidden="true"><rect x="6" y="6" width="88" height="128" rx="8" fill="#0d1017"/><path d="M6 40L94 14v24L6 64zM6 100l88-26v24L6 124z" fill="var(--brand)"/><circle cx="50" cy="70" r="21" fill="#fff"/><path d="M50 60l9.500 7-3.600 11H44.100L40.500 67z" fill="#0d1017"/><path d="M50 60V50M59.500 67l9-3M56 78l6 8M44 78l-6 8M40.500 67l-9-3" stroke="#0d1017" stroke-width="2.500"/></svg>';
  let uid = 0;
  w.Card = {
    html(rank, suit, cls) {
      const back = rank === null, s = SUIT[suit], id = 'k' + uid++, name = back ? 'Face-down card' : ({ J: 'jack', Q: 'queen', K: 'king', A: 'ace' }[rank] || rank) + ' of ' + s.n;
      return `<div class="card ${cls || ''}" role="img" aria-label="${name}">` + (back ? BACK : `<svg viewBox="0 0 100 140" aria-hidden="true"><path transform="translate(7 6) scale(.27)" d="${s.p}" fill="${s.c}"/><path transform="translate(93 134) rotate(180) scale(.27)" d="${s.p}" fill="${s.c}"/><g transform="translate(0 -1)"><clipPath id="${id}"><path d="${SHIRT}"/></clipPath><path d="${SHIRT}" fill="${s.c}"/><g clip-path="url(#${id})" fill="none">${s.kit}</g><text x="50" y="91" text-anchor="middle" font-family="Newzine,Arial Narrow,sans-serif" font-weight="600" font-size="${rank === '10' ? 45 : 50}" fill="#fff" letter-spacing="-1">${rank}</text></g></svg>`) + '</div>';
    },
  };
  w.BALL = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#fff" stroke="#0d1017" stroke-width="2.500"/><path d="M20 12l7.500 5.500-2.900 8.900h-9.200l-2.900-8.900z" fill="#0d1017"/><path d="M20 12V3M27.500 17.500l8.500-3M24.600 26.400l5.400 7.600M15.400 26.400L10 34M12.500 17.500L4 14.500" stroke="#0d1017" stroke-width="2.200"/></svg>';
})(window);
