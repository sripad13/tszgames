(() => {
  const D = window.F1DATA, E = window.F1Engine;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const money = m => '$' + (Math.round(m * 10) / 10) + 'M';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SITE_URL = 'https://games.thesportzine.com/build-f1/';
  // Leaderboard web app URL from leaderboard/Code.gs (Deploy → Web app → URL ending in /exec). Empty = no sign-up form or leaderboard.
  const LB_URL = 'https://script.google.com/macros/s/AKfycbz6oVG0ziHHUBa_6aFnTdQN6lcYgWm27WRPJXfSA0OmWAaK5YJNZe5ZF0RG6LXZeKof/exec';
  const LIVERIES = ['#e10600', '#ff8000', '#ffd400', '#00d26a', '#00b8d9', '#2f6bff', '#8b5cf6', '#ff4fa3', '#f5f5f5', '#222831'];
  const KEY = 'f1tb27';
  // Anything from a link, another player or old storage goes through these before it is used or shown.
  const HEX = /^#[0-9a-f]{6}$/i;
  const cleanName = v => String(v || '').replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 22);
  const intIn = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  function cleanBuild(b) {
    b = b && typeof b === 'object' ? b : {};
    const pick = (cat, id) => D.parts[cat].options.some(o => o.id === id) ? id : null;
    return {
      name: cleanName(b.name), num: /^\d{1,2}$/.test(String(b.num)) ? String(b.num) : '27', color: HEX.test(b.color) ? b.color : LIVERIES[0],
      pu: pick('pu', b.pu), chassis: pick('chassis', b.chassis), aero: pick('aero', b.aero), crew: pick('crew', b.crew),
      drivers: [...new Set(Array.isArray(b.drivers) ? b.drivers : [])].filter(id => E.byDriver[id]).slice(0, 2),
    };
  }
  function cleanFriend(f) {
    if (!f || typeof f !== 'object') return null;
    const b = f.b && typeof f.b === 'object' ? f.b : {};
    return { n: cleanName(f.n) || 'A friend', p: intIn(f.p, 0, 2000, 0), pos: intIn(f.pos, 1, 13, 12), s: Number(f.s) >>> 0, b: { pu: b.pu, ch: b.ch, ae: b.ae, cr: b.cr, d: Array.isArray(b.d) ? b.d : [] } };
  }
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} } };

  const saved = store.get();
  // Long-lived progress: achievements, daily bests, predictions, career.
  const KEY2 = 'bf1-progress';
  const store2 = Object.assign({ ach: {}, daily: {}, pred: {}, career: null, careerActive: false }, (() => { try { return JSON.parse(localStorage.getItem(KEY2)) || {}; } catch { return {}; } })());
  const save2 = () => { try { localStorage.setItem(KEY2, JSON.stringify(store2)); } catch {} };
  let career = store2.career || { history: [] };
  const build = Object.assign({ name: '', num: '27', color: LIVERIES[0], pu: null, chassis: null, aero: null, crew: null, drivers: [] }, saved.build || {});
  delete build.budget;
  let speed = saved.speed || 1;
  const prefs = saved.prefs || {};
  let mode = 'solo';

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2400);
  }
  function save() { store.set({ build, speed, prefs }); if (mode === 'h2h' && net.room && !net.started) net.push(); }
  function show(screen) {
    document.body.dataset.screen = screen;
    document.querySelectorAll('[data-view]').forEach(v => { v.hidden = v.dataset.view !== screen; });
    document.querySelectorAll('[data-step]').forEach(s => s.classList.toggle('on', s.dataset.step === screen));
    window.scrollTo(0, 0);
  }
  let teamOf = {};
  const rebuildTeamOf = () => { teamOf = Object.fromEntries((D.teamsOverride || D.teams).flatMap(t => t.drivers.map(d => [d, t]))); };
  rebuildTeamOf();
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; }
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = c => Math.max(0, Math.min(255, Math.round(c * k))); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(c => f(c).toString(16).padStart(2, '0')).join(''); }

  // ---------- the car (side view, 2026-style) ----------
  function carSide(color, num, opts = {}) {
    const ink = lum(color) > 0.62 ? '#111' : '#fff';
    const dark = shade(color, 0.55), light = shade(color, 1.25);
    const spin = opts.spin ? ' spin' : '';
    const wheel = (cx, cy, r, comp) => `
      <g class="wheel${spin}" style="transform-origin:${cx}px ${cy}px">
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="#121316"/>
        <circle cx="${cx}" cy="${cy}" r="${r - 4}" fill="none" stroke="${comp}" stroke-width="2.4"/>
        <circle cx="${cx}" cy="${cy}" r="${r * 0.56}" fill="#2a2d33"/>
        ${[0, 60, 120, 180, 240, 300].map(a => `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a * Math.PI / 180) * r * 0.52).toFixed(1)}" y2="${(cy + Math.sin(a * Math.PI / 180) * r * 0.52).toFixed(1)}" stroke="#555a63" stroke-width="3"/>`).join('')}
        <circle cx="${cx}" cy="${cy}" r="${r * 0.16}" fill="${color}"/>
      </g>`;
    return `
      <defs>
        <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${color}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
        <linearGradient id="carbon" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2e35"/><stop offset="1" stop-color="#0d0e11"/></linearGradient>
        <radialGradient id="glow"><stop offset="0" stop-color="#ffd400" stop-opacity=".9"/><stop offset="1" stop-color="#ffd400" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse cx="320" cy="182" rx="290" ry="10" fill="#000" opacity=".55"/>
      <g class="p-chassis">
        <path d="M70 160 L560 158 L590 150 L596 162 L560 168 L80 170 Z" fill="url(#carbon)"/>
        <path d="M150 156 L520 152 L520 158 L150 162 Z" fill="${dark}" opacity=".7"/>
      </g>
      <g class="p-aero">
        <path d="M560 70 L612 62 L612 150 L586 152 L574 110 Z" fill="url(#carbon)"/>
        <path d="M548 66 L616 56 L616 70 L548 80 Z" fill="${color}"/>
        <path d="M552 84 L614 76 L614 86 L552 94 Z" fill="${dark}"/>
        <rect x="600" y="58" width="6" height="30" fill="${ink}" opacity=".7"/>
        <path d="M576 94 L580 150" stroke="#444" stroke-width="3"/>
      </g>
      <g class="p-pu">
        <path d="M330 92 Q352 44 392 44 L412 46 Q470 70 560 112 L560 140 L380 140 Z" fill="url(#body)"/>
        <path d="M352 66 Q370 46 398 46 L404 60 Q380 62 366 74 Z" fill="#0d0e11"/>
        <path d="M410 48 Q480 70 560 108 L560 98 Q482 62 410 40 Z" fill="${dark}"/>
      </g>
      <g class="p-chassis">
        <path d="M290 112 Q300 92 340 92 L470 104 Q520 118 540 144 L300 148 Z" fill="url(#body)"/>
        <path d="M300 104 L330 98 L330 116 L300 120 Z" fill="#0d0e11"/>
        <path d="M340 128 L520 134" stroke="${ink}" stroke-width="3" opacity=".55"/>
      </g>
      <text x="430" y="126" font-size="26" font-weight="900" font-style="italic" fill="${ink}" font-family="Azetica, sans-serif" text-anchor="middle">${esc(num)}</text>
      <g class="p-chassis">
        <path d="M74 130 Q130 112 220 104 L300 96 L320 100 L330 150 L110 152 Z" fill="url(#body)"/>
        <path d="M74 130 Q130 120 230 114 L300 112 L300 120 L110 140 Z" fill="${dark}" opacity=".6"/>
      </g>
      <path d="M236 102 Q262 86 300 88 L306 100 L240 106 Z" fill="#0b0c10"/>
      <circle cx="282" cy="86" r="13" fill="#f4f4f4"/><path d="M270 84 Q282 78 295 82 L295 90 L270 90 Z" fill="#111"/><path d="M272 92 Q282 99 294 92" stroke="${color}" stroke-width="3" fill="none"/>
      <path d="M232 104 Q262 64 312 76 L318 80" stroke="#1a1b1f" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M312 76 L322 100" stroke="#1a1b1f" stroke-width="5"/>
      <path d="M220 100 L214 88 L226 86 L230 98" fill="${dark}"/>
      <g class="p-aero">
        <path d="M18 150 L120 144 L124 156 L22 162 Z" fill="${color}"/>
        <path d="M22 140 L112 134 L116 142 L26 148 Z" fill="${dark}"/>
        <path d="M28 132 L100 127 L102 133 L30 138 Z" fill="url(#carbon)"/>
        <path d="M14 126 L32 124 L34 164 L16 166 Z" fill="url(#carbon)"/>
      </g>
      <path d="M150 124 L200 112 M152 132 L206 124 M480 124 L420 118 M482 134 L420 132" stroke="#3b3e46" stroke-width="3"/>
      ${wheel(150, 132, 33, opts.front || '#ff2a2a')}
      ${wheel(490, 130, 37, opts.rear || '#ff2a2a')}
      <g class="hl hl-pu"><ellipse cx="430" cy="88" rx="110" ry="46" fill="url(#glow)"/></g>
      <g class="hl hl-chassis"><ellipse cx="300" cy="140" rx="240" ry="30" fill="url(#glow)"/></g>
      <g class="hl hl-aero"><ellipse cx="70" cy="146" rx="70" ry="26" fill="url(#glow)"/><ellipse cx="584" cy="80" rx="50" ry="36" fill="url(#glow)"/></g>
      <g class="hl hl-crew"><circle cx="150" cy="132" r="44" fill="url(#glow)"/><circle cx="490" cy="130" r="48" fill="url(#glow)"/></g>
    `;
  }

  // ---------- build screen ----------
  const STAT_LABELS = { power: 'Power', eff: 'Energy', rel: 'Reliability', grip: 'Grip', df: 'Downforce', drag: 'Low drag', crew: 'Pit stops' };
  const CAT_ICON = {
    pu: '<svg viewBox="0 0 24 24"><path d="M4 9h3V6h6v3h3l2 2v6h-3v2H7v-2H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    chassis: '<svg viewBox="0 0 24 24"><path d="M2 15h20M5 15l3-5h8l3 5M8 10l2-3h4l2 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    aero: '<svg viewBox="0 0 24 24"><path d="M3 8c5-2 13-2 18 0M5 12c4-1.5 10-1.5 14 0M7 16c3-1 7-1 10 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    crew: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3" stroke="currentColor" stroke-width="1.8"/></svg>',
  };
  const bar = (label, v) => `<div class="sb"><span>${label}</span><i><b style="width:${Math.max(4, (v - 60) / 40 * 100)}%"></b></i><em>${v}</em></div>`;
  function renderParts() {
    $('#partsBox').innerHTML = Object.entries(D.parts).map(([key, cat]) => `
      <section class="block" data-block="${key}">
        <div class="block-head"><div><h2><span class="cat-ic">${CAT_ICON[key]}</span>${cat.label}</h2><p class="hint">${cat.hint}</p></div></div>
        <div class="opt-grid">${cat.options.map((o, i) => `
          <button class="opt${build[key] === o.id ? ' on' : ''}" data-cat="${key}" data-id="${o.id}" aria-pressed="${build[key] === o.id}">
            <span class="tier t${i}">${['S', 'A', 'B', 'C', 'D'][i]}</span>
            <span class="opt-top"><b>${esc(o.name)}</b><span class="price">${money(o.price)}</span></span>
            <span class="note">${esc(o.note)}</span>
            <span class="bars">${Object.keys(STAT_LABELS).filter(s => s in o).map(s => bar(STAT_LABELS[s], o[s])).join('')}</span>
          </button>`).join('')}</div>
      </section>`).join('');
  }
  function helmet(color) {
    return `<svg viewBox="0 0 40 40" class="helm" aria-hidden="true"><path d="M6 24a14 14 0 1 1 28 0v6H12a6 6 0 0 1-6-6z" fill="${color}"/><path d="M14 18h20v8H16a2 2 0 0 1-2-2z" fill="#111"/><path d="M6 27h28" stroke="#fff" stroke-width="2" opacity=".5"/></svg>`;
  }
  function renderDrivers() {
    const sort = $('#driverSort').value;
    const list = D.drivers.slice().sort((a, b) =>
      sort === 'pace' ? b.pace - a.pace : sort === 'name' ? a.name.localeCompare(b.name)
      : sort === 'value' ? (b.pace + b.craft + b.cons) / b.price - (a.pace + a.craft + a.cons) / a.price : b.price - a.price);
    $('#driverGrid').innerHTML = list.map(d => {
      const on = build.drivers.includes(d.id);
      const t = teamOf[d.id];
      const ovr = Math.round(d.pace * 0.5 + d.craft * 0.25 + d.cons * 0.25);
      return `<button class="drv${on ? ' on' : ''}" data-driver="${d.id}" aria-pressed="${on}" style="--tc:${t ? t.color : '#666'}">
        <span class="drv-card">
          <span class="drv-ovr"><b>${ovr}</b><small>OVR</small></span>
          ${helmet(t ? t.color : '#777')}
          <span class="drv-code">${d.id}${d.form ? `<i class="form ${d.form > 0 ? 'up' : 'down'}" title="Real 2027 form">${d.form > 0 ? '▲' : '▼'}</i>` : ''}</span>
        </span>
        <span class="drv-top"><span><b>${esc(d.name)}</b><small>${t ? esc(t.name) : 'Free agent'} · ${d.nat}</small></span><span class="price">${money(d.price)}</span></span>
        <span class="bars">${bar('Pace', d.pace)}${bar('Racecraft', d.craft)}${bar('Consistency', d.cons)}${bar('Wet', d.wet)}</span>
        ${on ? '<span class="signed">Signed</span>' : ''}
      </button>`;
    }).join('');
  }
  function renderCar() {
    $('#carSvg').innerHTML = carSide(build.color, build.num || '27');
    $('#bayName').textContent = (build.name || 'Your team').toUpperCase();
    $('#bay').style.setProperty('--tc', build.color);
    const P = E.partById;
    $('#partTags').innerHTML = [['pu', 'Power unit'], ['aero', 'Aero'], ['chassis', 'Chassis'], ['crew', 'Pit crew']]
      .map(([k, l]) => `<span class="ptag t-${k}${build[k] ? ' set' : ''}"><small>${l}</small>${build[k] ? esc(P[build[k]].name) : 'Not chosen'}</span>`).join('');
  }
  function renderIdentity() {
    $('#swatches').innerHTML = LIVERIES.map(c => `<button class="sw${build.color === c ? ' on' : ''}" data-color="${c}" style="--c:${c}" aria-label="Livery ${c}" aria-pressed="${build.color === c}"></button>`).join('');
    $('#teamName').value = build.name;
    $('#carNum').value = build.num || '';
    renderCar();
  }
  const complete = () => build.pu && build.chassis && build.aero && build.crew && build.drivers.length === 2;
  function renderRatings() {
    const has = build.pu && build.chassis && build.aero;
    const pace = t => has ? E.carRating(build, t) : 0;
    const rel = build.pu && build.chassis ? E.reliability(build) : 0;
    const crew = build.crew ? E.partById[build.crew].crew : 0;
    const drv = build.drivers.map(id => E.byDriver[id]);
    const avg = drv.length ? Math.round(drv.reduce((s, d) => s + d.pace * 0.6 + d.craft * 0.2 + d.cons * 0.2, 0) / drv.length) : 0;
    const left = budget() - E.cost(build);
    const dial = (label, v, sub) => {
      const k = v ? Math.max(0, Math.min(1, (v - 70) / 30)) : 0;
      return `<div class="dial"><svg viewBox="0 0 100 60"><path d="M10 55 A40 40 0 0 1 90 55" class="d-bg"/><path d="M10 55 A40 40 0 0 1 90 55" class="d-fg" style="stroke-dasharray:${(126 * k).toFixed(1)} 200"/></svg><b>${v ? Math.round(v) : '–'}</b><span>${label}</span><small>${sub || '&nbsp;'}</small></div>`;
    };
    $('#ratings').innerHTML = `
      <h3>Telemetry</h3>
      <div class="dials">
        ${dial('Car pace', pace('balanced'), has ? `Fast ${Math.round(pace('power'))} · Twisty ${Math.round(pace('downforce'))}` : '')}
        ${dial('Reliability', rel)}
        ${dial('Pit crew', crew)}
        ${dial('Drivers', avg, drv.length ? drv.map(d => d.id).join(' · ') : '')}
      </div>
      ${left > 0 && complete() ? `<p class="dev">${money(left)} unspent goes into upgrades at the summer break</p>` : ''}
      <div class="quick"><button class="btn sm" id="randomBtn">Surprise me</button><button class="btn sm ghost" id="clearBtn">Clear</button></div>`;
    const spent = E.cost(build);
    $('#bbLeft').textContent = money(left);
    $('#bbLeft').classList.toggle('over', left < 0);
    $('#bbFill').style.width = Math.min(100, spent / budget() * 100) + '%';
    $('#bbFill').classList.toggle('over', left < 0);
    $('#startBtn').disabled = !complete() || left < 0 || !!ruleProblem();
    $('#startBtn').textContent = mode === 'daily' ? 'Start daily challenge' : mode === 'friend' ? 'Take the challenge' : mode === 'career' ? `Start ${D.season}` : mode === 'h2h' ? 'Waiting in room' : 'Start season';
    if (ruleProblem()) $('#bbProj').innerHTML = `<span class="bad">${esc(ruleProblem())}</span>`;
    else
    project();
    if (mode === 'h2h' && typeof net !== 'undefined') renderModeBox();
  }
  let projT;
  function project() {
    clearTimeout(projT);
    const el = $('#bbProj');
    if (!complete()) { el.innerHTML = `Pick ${['pu', 'chassis', 'aero', 'crew'].filter(k => !build[k]).length + 2 - build.drivers.length} more`; return; }
    if (E.cost(build) > budget()) { el.innerHTML = '<span class="bad">Over budget by ' + money(E.cost(build) - budget()) + '</span>'; return; }
    el.innerHTML = '<span class="muted">Running simulations…</span>';
    projT = setTimeout(() => {
      const p = E.project(build, 30);
      const range = p.low === p.high ? 'P' + p.low : `P${p.low}–P${p.high}`;
      el.innerHTML = `Projected <b>${range}</b> <span class="muted">· Title chance</span> <b>${Math.round(p.title * 100)}%</b>`;
    }, 250);
  }
  function renderBuild() { renderIdentity(); renderParts(); renderDrivers(); renderRatings(); }
  function installBadge(name) {
    const b = document.createElement('div'); b.className = 'install'; b.innerHTML = `<span>🔧</span> ${esc(name)} fitted`;
    $('#bay').appendChild(b); setTimeout(() => b.remove(), 1500);
  }
  function bounceCar() { const c = $('#carSvg'); c.classList.remove('bounce'); void c.offsetWidth; c.classList.add('bounce'); }
  function driveIn() {
    const c = $('#carSvg'); if (calm.matches) return;
    c.classList.remove('drive-in', 'drive-out'); void c.offsetWidth; c.classList.add('drive-in');
    c.querySelectorAll('.wheel').forEach(w => w.classList.add('spin'));
    setTimeout(() => c.querySelectorAll('.wheel').forEach(w => w.classList.remove('spin')), 1100);
  }
  function flashPart(cat) {
    const svg = $('#carSvg');
    svg.classList.add('hl-' + cat);
    clearTimeout(flashPart._t); flashPart._t = setTimeout(() => svg.classList.remove('hl-' + cat), 900);
  }

  document.addEventListener('click', e => {
    const opt = e.target.closest('.opt');
    if (opt) {
      const cat = opt.dataset.cat;
      build[cat] = build[cat] === opt.dataset.id ? null : opt.dataset.id;
      save(); renderParts(); renderRatings(); renderCar();
      if (build[cat]) { flashPart(cat); SFX.install(); installBadge(opt.querySelector('b').textContent); }
      if (E.cost(build) > budget()) toast('Over budget: swap something cheaper');
      return;
    }
    const drv = e.target.closest('.drv');
    if (drv) {
      const id = drv.dataset.driver;
      if (build.drivers.includes(id)) build.drivers = build.drivers.filter(x => x !== id);
      else if (build.drivers.length >= 2) { toast('You already have two drivers. Tap one to release him.'); return; }
      else { build.drivers.push(id); SFX.sign(); toast(`${E.byDriver[id].name} signs for ${build.name || 'your team'}!`); }
      save(); renderDrivers(); renderRatings();
      if (E.cost(build) > budget()) toast('Over budget: swap something cheaper');
      return;
    }
    const sw = e.target.closest('.sw');
    if (sw) { build.color = sw.dataset.color; save(); renderIdentity(); SFX.rev(); bounceCar(); return; }
    if (e.target.closest('#randomBtn')) { randomBuild(); return; }
    if (e.target.closest('#clearBtn')) { Object.assign(build, { pu: null, chassis: null, aero: null, crew: null, drivers: [] }); save(); renderBuild(); }
  });
  document.addEventListener('mouseover', e => {
    if (document.body.dataset.screen !== 'build') return;
    const opt = e.target.closest('.opt'); const svg = $('#carSvg');
    ['pu', 'chassis', 'aero', 'crew'].forEach(c => svg.classList.toggle('hl-' + c, !!opt && opt.dataset.cat === c));
  });
  $('#teamName').addEventListener('input', e => { build.name = cleanName(e.target.value); save(); renderCar(); });
  $('#carNum').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 2); build.num = e.target.value; save(); renderCar(); });
  $('#driverSort').addEventListener('change', renderDrivers);

  function randomBuild() {
    const pick = a => a[Math.floor(Math.random() * a.length)];
    for (let tries = 0; tries < 500; tries++) {
      const b = { pu: pick(D.parts.pu.options).id, chassis: pick(D.parts.chassis.options).id, aero: pick(D.parts.aero.options).id, crew: pick(D.parts.crew.options).id };
      const ds = D.drivers.slice().sort(() => Math.random() - 0.5).slice(0, 2).map(d => d.id);
      const c = E.cost({ ...b, drivers: ds });
      if (c <= budget() && c >= budget() - 25 && (!rules || rules.ok({ ...b, drivers: ds }))) { Object.assign(build, b, { drivers: ds }); save(); renderBuild(); toast('Random build within budget'); return; }
    }
  }

  // ---------- track maps (illustrative outlines, one per circuit) ----------
  const TYPE = { power: 'Power track', downforce: 'Twisty track', balanced: 'All-round track' };
  const trackOf = race => window.F1TRACKS[race.round - 1];
  let trackEl = null, trackLen = 0;
  function drawTrack(race, wet) {
    const T = trackOf(race), d = T.d;
    $('#track').innerHTML = `
      <defs>
        <radialGradient id="grass" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="${wet ? '#1b2629' : '#17261b'}"/><stop offset="1" stop-color="#0a0f0c"/></radialGradient>
        <pattern id="chq" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#000"/><rect width="2" height="2" fill="#fff"/><rect x="2" y="2" width="2" height="2" fill="#fff"/></pattern>
        <filter id="carGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
      </defs>
      <rect width="600" height="380" fill="url(#grass)"/>
      <g opacity=".05" stroke="#fff">${Array.from({ length: 12 }, (_, i) => `<line x1="${i * 50}" y1="0" x2="${i * 50}" y2="380"/>`).join('')}${Array.from({ length: 8 }, (_, i) => `<line x1="0" y1="${i * 50}" x2="600" y2="${i * 50}"/>`).join('')}</g>
      <path d="${d}" fill="none" stroke="#273428" stroke-width="22" stroke-linejoin="round"/>
      <path d="${d}" fill="none" stroke="#e10600" stroke-width="13" stroke-dasharray="5 5" stroke-linejoin="round"/>
      <path d="${d}" fill="none" stroke="#f2f2f2" stroke-width="13" stroke-dasharray="5 5" stroke-dashoffset="5" stroke-linejoin="round" opacity=".9"/>
      <path d="${d}" fill="none" stroke="${wet ? '#2e333b' : '#3b3e46'}" stroke-width="9.5" stroke-linejoin="round" id="trackPath"/>
      <g id="aeroZones"></g>
      <path d="${d}" fill="none" stroke="rgba(255,255,255,.22)" stroke-width=".8" stroke-dasharray="2 7"/>
      <g id="sfLine"></g>
      <g id="cars"></g>
      ${wet ? '<g class="rain">' + Array.from({ length: 46 }, (_, i) => `<line x1="${(i * 37) % 600}" y1="${(i * 53) % 380}" x2="${(i * 37) % 600 - 6}" y2="${(i * 53) % 380 + 14}"/>`).join('') + '</g>' : ''}
      <text x="18" y="30" class="trk-name">${esc(race.circuit.toUpperCase())}</text>
      <text x="18" y="48" class="trk-sub">${race.laps} LAPS · ${T.km.toFixed(3)} KM · ${TYPE[race.type].toUpperCase()}</text>
      <text x="584" y="370" text-anchor="end" class="trk-note">Straight Mode zones in blue</text>`;
    trackEl = $('#trackPath');
    trackLen = trackEl.getTotalLength();
    // Active aero: wings open to Straight Mode on the long straights.
    const N = 360, P = Array.from({ length: N }, (_, i) => trackEl.getPointAtLength(trackLen * i / N));
    const head = i => { const a = P[(i + 1) % N], b = P[i]; return Math.atan2(a.y - b.y, a.x - b.x); };
    const turn = i => { let d = head((i + 4) % N) - head((i - 4 + N) % N); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };
    const straight = P.map((_, i) => turn(i) < 0.12);
    const runs = []; let start = -1;
    for (let i = 0; i < N * 2; i++) { const k = i % N; if (straight[k] && start < 0) start = i; if ((!straight[k] || i === N * 2 - 1) && start >= 0) { if (i - start >= N * 0.06 && start < N) runs.push([start, i]); start = -1; } }
    $('#aeroZones').innerHTML = runs.slice(0, 6).map(([a, b]) => `<path d="${Array.from({ length: b - a - 2 }, (_, j) => { const q = P[(a + 1 + j) % N]; return (j ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }).join(' ')}" fill="none" stroke="#3aa0ff" stroke-width="9.5" stroke-linecap="round" opacity=".38"/>`).join('');
    const p0 = trackEl.getPointAtLength(0), p1 = trackEl.getPointAtLength(3);
    const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180 / Math.PI;
    $('#sfLine').innerHTML = `<rect x="-2" y="-8" width="4" height="16" fill="url(#chq)" transform="translate(${p0.x.toFixed(1)} ${p0.y.toFixed(1)}) rotate(${ang.toFixed(1)})"/>`;
  }
  // Mini circuit for the calendar cards.
  const miniTrack = race => `<svg viewBox="30 50 540 320" aria-hidden="true"><path d="${trackOf(race).d}" fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round"/></svg>`;

  // ---------- season ----------
  let S = null, playing = false, auto = false, gen = 0;
  let ME = 'YOU', OPP = null;
  const SPEEDS = { 1: 1, 2: 0.45, 3: 0 };
  let timers = [];
  const anim = { raf: 0, paused: false };
  const wait = ms => new Promise(r => { timers.push(setTimeout(r, ms * SPEEDS[speed])); });
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(anim.raf); SFX.engineStop(); };
  const teamObj = id => S?.teams.find(t => t.id === id);
  const isHuman = id => !!S && S.humans.includes(id);
  const nameOf = id => isHuman(id) ? (teamObj(id).build.name || (id === ME ? 'Your team' : 'Friend')) : (teamObj(id)?.name || D.teams.find(t => t.id === id)?.name || id);
  const colorOf = id => isHuman(id) ? teamObj(id).build.color : (teamObj(id)?.color || D.teams.find(t => t.id === id)?.color || '#888');
  const surname = n => n.endsWith(' reserve') ? n : n.split(' ').slice(-1)[0];
  const code = id => id.endsWith('-R') ? id.slice(0, 3) + '*' : id;
  const TYRE = { S: ['Soft', '#ff2a2a'], M: ['Medium', '#ffd400'], H: ['Hard', '#f2f2f2'], I: ['Inter', '#2ecc71'] };
  const tyre = c => `<i class="tyre" style="--t:${TYRE[c][1]}" title="${TYRE[c][0]}">${c}</i>`;
  const nextIdx = () => S.rounds.length;
  const total = () => S.n;
  const teamOfEntry = id => S.dStats[id]?.team;
  const myBuild = () => teamObj(ME).build;

  // opts: { seed, humans, rounds }
  function startSeason(opts = {}) {
    save();
    gen++; clearTimers(); playing = false; auto = false;
    ME = opts.me || 'YOU'; OPP = opts.opp || null;
    const humans = opts.humans || [{ id: 'YOU', build: JSON.parse(JSON.stringify(build)) }];
    S = E.newSeason({ humans, seed: opts.seed ?? (Date.now() & 0xffffff), rounds: opts.rounds });
    S.mode = mode; S.fund = {}; S.breakDone = false; S.log = []; S.callLog = [];
    show('season');
    $('#autoBtn').classList.remove('on'); $('#autoBtn').textContent = 'Auto-play';
    $('#autoBtn').hidden = $('#skipBtn').hidden = mode === 'h2h';
    $('#speedVal').textContent = ({ 1: '1×', 2: '2×', 3: 'Instant' })[speed];
    prevTeamPos = {};
    renderDots(); renderStandings(null); preRace();
    track('season_start', { mode, pu: myBuild().pu, drivers: myBuild().drivers.join(',') });
  }
  function renderDots() {
    $('#roundDots').style.gridTemplateColumns = `repeat(${Math.min(total(), matchMedia('(max-width: 760px)').matches ? 12 : 24)}, 1fr)`;
    $('#roundDots').innerHTML = D.races.slice(0, total()).map((r, i) => {
      let cls = i < nextIdx() ? 'done' : i === nextIdx() ? 'now' : '';
      if (i < nextIdx()) { const best = Math.min(...S.rounds[i].main.order.filter(e => e.team === ME && e.pos).map(e => e.pos), 99); if (best === 1) cls += ' win'; else if (best <= 3) cls += ' pod'; }
      if (i === E.BREAK_AFTER - 1 && total() > E.BREAK_AFTER) cls += ' brk';
      return `<i class="${cls}" title="R${r.round} ${esc(r.name)}"><span>${r.flag}</span></i>`;
    }).join('');
  }
  function bcTop(race, lap, extra = '') {
    $('#bcTop').innerHTML = `<span class="bc-logo">F1</span><span class="bc-flag">${race.flag}</span><b>${esc(race.name.toUpperCase())} GP</b><span class="bc-rd">R${race.round}</span>${extra}<span class="bc-lap">${lap}</span>`;
  }
  const MODE_INFO = {
    push: ['Push', 'More pace, more failures'],
    balanced: ['Balanced', 'The standard plan'],
    save: ['Save the car', 'Slower, fewer retirements'],
  };

  // ---------- race plan (tyres and pit laps) ----------
  let plan = null;
  const lapOf = (at, race) => Math.max(1, Math.min(race.laps - 1, Math.round(at * race.laps)));
  function freshPlan(race) { const p = JSON.parse(JSON.stringify(E.STANDARD)); return { mode: prefs.mode || 'balanced', start: p.start, stops: p.stops }; }
  function planHTML(race) {
    const v = E.planDelta(plan, race), compounds = new Set([plan.start, ...plan.stops.map(s => s.tyre)]);
    const life = c => Math.round(E.TYRES[c].life / race.deg * race.laps);
    const tyreBtns = (sel, attr) => ['S', 'M', 'H'].map(c => `<button class="tb${sel === c ? ' on' : ''}" ${attr}="${c}" style="--t:${TYRE[c][1]}" title="${TYRE[c][0]}: about ${life(c)} laps here"><i>${c}</i><span>${TYRE[c][0]}</span></button>`).join('');
    return `
      <div class="plan">
        <div class="plan-row"><small>Start on</small><div class="tbs">${tyreBtns(plan.start, 'data-start')}</div></div>
        <div class="plan-row"><small>Stops</small><div class="seg2">${[1, 2].map(n => `<button data-stops="${n}" class="${plan.stops.length === n ? 'on' : ''}">${n}-stop</button>`).join('')}</div></div>
        ${plan.stops.map((st, i) => `<div class="plan-row stop">
          <small>Stop ${i + 1}</small>
          <div class="lap"><input type="range" min="1" max="${race.laps - 1}" value="${lapOf(st.at, race)}" data-lap="${i}" aria-label="Stop ${i + 1} lap"><b>Lap ${lapOf(st.at, race)}</b></div>
          <div class="tbs">${tyreBtns(st.tyre, `data-tyre="${i}" data-t`)}</div>
        </div>`).join('')}
        <div class="plan-foot">
          <span class="life">Tyre life here: ${['S', 'M', 'H'].map(c => `${tyre(c)} ~${life(c)} laps`).join(' ')}</span>
          <span class="pv ${v > 0.05 ? 'good' : v < -0.3 ? 'bad' : ''}">${compounds.size < 2 ? '⚠️ Use two different compounds' : v > 0.05 ? `+${v.toFixed(1)} vs the field's plan` : v < -0.3 ? `${v.toFixed(1)} vs the field's plan` : 'Same as the field'}</span>
          <button class="btn sm" id="engBtn">Engineer's call</button>
        </div>
      </div>`;
  }
  function preRace() {
    const race = E.raceAt(S);
    plan = freshPlan(race);
    drawTrack(race, false);
    bcTop(race, `${race.laps} LAPS`, race.sprint ? '<span class="bc-tag">SPRINT WEEKEND</span>' : '');
    $('#towerHead').textContent = 'Drivers';
    const entries = S.rounds.length ? S.final.drivers.map(d => ({ driver: d.id, team: teamOfEntry(d.id) })) : S.teams.flatMap(t => t.cars.map(c => ({ driver: c.id, team: t.id })));
    renderTowerStatic(entries, S.rounds.length ? S.final.drivers.map(d => d.pts + ' pts') : null);
    ['#lightsOv', '#flagOv', '#podiumOv', '#scBanner', '#callOv'].forEach(s => { $(s).hidden = true; });
    $('#ticker').innerHTML = `<span>${race.date} · ${esc(race.circuit)} · ${race.sprint ? 'Sprint weekend' : 'Grand Prix weekend'}</span>`;
    renderWeekend();
    $('#nextBtn').textContent = race.sprint ? 'Start the Sprint weekend' : 'Go to qualifying';
    $('#nextBtn').disabled = false;
    placeCars(null);
  }
  function renderWeekend() {
    const race = E.raceAt(S);
    const forecast = race.wet >= 0.25 ? '🌧️ Rain likely' : race.wet >= 0.1 ? '🌦️ Chance of rain' : '☀️ Dry';
    $('#weekend').innerHTML = `
      <div class="wk-info">
        <div><small>Laps</small><b>${race.laps}</b></div>
        <div><small>Tyre wear</small><b>${race.deg >= 1.2 ? 'High' : race.deg <= 0.8 ? 'Low' : 'Medium'}</b></div>
        <div><small>Forecast</small><b>${forecast}</b></div>
        <div><small>Your pace here</small><b>${carOnTrack(race)}</b></div>
      </div>
      <div class="strat"><small>Race plan</small>${planHTML(race)}</div>
      <div class="strat"><small>Driving mode</small><div class="seg">${Object.entries(MODE_INFO).map(([k, [l, h]]) => `<button data-mode="${k}" class="${plan.mode === k ? 'on' : ''}"><b>${l}</b><span>${h}</span></button>`).join('')}</div></div>
      ${race.wet >= 0.1 ? '<p class="hint">If it rains, everyone runs intermediates and the tyre plan is skipped.</p>' : ''}`;
  }
  $('#weekend').addEventListener('click', e => {
    if (playing || !plan) return;
    const race = E.raceAt(S); if (!race) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) { plan.mode = b.dataset.mode; prefs.mode = plan.mode; save(); }
    else if (b.dataset.start) plan.start = b.dataset.start;
    else if (b.dataset.stops) {
      const n = +b.dataset.stops;
      if (n === 1) plan.stops = [plan.stops[0]];
      else if (plan.stops.length === 1) { plan.stops = [{ at: 0.3, tyre: plan.stops[0].tyre }, { at: 0.65, tyre: 'M' }]; }
    } else if (b.dataset.tyre != null) plan.stops[+b.dataset.tyre].tyre = b.dataset.t;
    else if (b.id === 'engBtn') { const p = E.bestFor(race); plan.start = p.start; plan.stops = JSON.parse(JSON.stringify(p.stops)); toast('Engineer: "' + describePlan(plan, race) + '"'); }
    else return;
    renderWeekend();
  });
  $('#weekend').addEventListener('input', e => {
    const i = e.target.dataset.lap; if (i == null) return;
    const race = E.raceAt(S), lap = +e.target.value;
    plan.stops[+i].at = lap / race.laps;
    plan.stops.sort((a, b) => a.at - b.at);
    if (plan.stops[1] && plan.stops[1].at - plan.stops[0].at < 3 / race.laps) plan.stops[1].at = plan.stops[0].at + 3 / race.laps;
    e.target.nextElementSibling.textContent = 'Lap ' + lap;
    clearTimeout(renderWeekend._t); renderWeekend._t = setTimeout(renderWeekend, 250);
  });
  const describePlan = (p, race) => `Start on ${TYRE[p.start][0]}s, ${p.stops.map(s => `${TYRE[s.tyre][0]}s on lap ${lapOf(s.at, race)}`).join(', then ')}`;
  const carOnTrack = race => Math.round(E.carRating(myBuild(), race.type, race.round > E.BREAK_AFTER ? S.upg[ME] : null));

  // Timing tower
  const ROW_H = () => (matchMedia('(max-width: 760px)').matches ? 19 : 17);
  function renderTowerStatic(entries, labels) {
    const h = ROW_H();
    $('#towerRows').style.height = entries.length * h + 'px';
    $('#towerRows').innerHTML = entries.map((e, i) => `<div class="tr${e.team === ME ? ' mine' : isHuman(e.team) ? ' opp' : ''}" data-d="${e.driver}" style="--tc:${colorOf(e.team)};transform:translateY(${i * h}px)"><span class="tp">${i + 1}</span><span class="tc">${code(e.driver)}</span><span class="tg">${labels ? labels[i] || '' : ''}</span><span class="tt"></span></div>`).join('');
  }
  function updateTower(rows) {
    const h = ROW_H(), box = $('#towerRows');
    rows.forEach((r, i) => {
      const el = box.querySelector(`[data-d="${CSS.escape(r.driver)}"]`); if (!el) return;
      el.style.transform = `translateY(${i * h}px)`;
      el.children[0].textContent = r.out ? '' : i + 1;
      el.children[2].textContent = r.gap;
      el.children[3].innerHTML = r.tyre ? tyre(r.tyre) : '';
      el.classList.toggle('out', !!r.out); el.classList.toggle('pit', !!r.pit); el.classList.toggle('fl', !!r.fl); el.classList.toggle('ovt', !!r.ovt);
      const was = +el.dataset.i;
      if (!calm.matches && el.dataset.i !== undefined && was !== i && !r.out && r.flash !== false) { const c = i < was ? 'gain' : 'loss'; el.classList.remove('gain', 'loss'); void el.offsetWidth; el.classList.add(c); }
      el.dataset.i = i;
    });
  }

  // Cars on the map
  function placeCars(positions) {
    const g = $('#cars'); if (!g || !trackEl) return;
    if (!positions) { g.innerHTML = ''; g.dataset.n = ''; return; }
    if (g.dataset.n !== String(positions.length)) {
      g.dataset.n = positions.length;
      g.innerHTML = positions.map(p => {
        const me = p.team === ME, hum = isHuman(p.team), k = hum ? 1.35 : 1, c = colorOf(p.team);
        return `<g class="car${me ? ' me' : hum ? ' opp' : ''}" data-d="${p.driver}"><g class="body">${hum ? `<ellipse rx="10" ry="6" fill="${c}" opacity=".55" filter="url(#carGlow)"/>` : ''}
          <path d="M${-6 * k} ${-2.6 * k} L${3 * k} ${-2.2 * k} L${7 * k} 0 L${3 * k} ${2.2 * k} L${-6 * k} ${2.6 * k} Z" fill="${c}" stroke="${me ? '#fff' : hum ? '#ffd400' : '#0b0c10'}" stroke-width="${hum ? 1.2 : 0.8}"/>
          <rect x="${-7 * k}" y="${-3.4 * k}" width="${2 * k}" height="${6.8 * k}" fill="#111"/><rect x="${6 * k}" y="${-3 * k}" width="${1.4 * k}" height="${6 * k}" fill="#111"/></g>
          ${hum ? `<text y="-10" text-anchor="middle">${code(p.driver)}</text>` : ''}</g>`;
      }).join('');
      g.querySelectorAll('.car.opp').forEach(n => g.appendChild(n));
      g.querySelectorAll('.car.me').forEach(n => g.appendChild(n));
    }
    for (const p of positions) {
      const el = g.querySelector(`[data-d="${CSS.escape(p.driver)}"]`); if (!el) continue;
      if (p.hidden) { el.style.display = 'none'; continue; }
      el.style.display = '';
      const f = ((p.prog % 1) + 1) % 1;
      const L = f * trackLen, pt = trackEl.getPointAtLength(L), pn = trackEl.getPointAtLength((L + 2) % trackLen);
      const ang = Math.atan2(pn.y - pt.y, pn.x - pt.x) * 180 / Math.PI;
      el.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
      el.firstElementChild.setAttribute('transform', `rotate(${ang.toFixed(0)})`);
      el.classList.toggle('lead', !!p.lead);
    }
  }

  // Animate one session from the grid to the flag. Calls pause the race until answered.
  function sessionModel(sess) {
    const fin = sess.order.filter(e => !e.dnf);
    const gapF = {}; let acc = 0;
    fin.forEach((e, i) => { if (i) acc += Math.max(0.4, Math.min(14, (fin[i - 1].score - e.score) * 2.4)); gapF[e.driver] = acc; });
    sess.order.filter(e => e.dnf).forEach(e => { gapF[e.driver] = acc + 5; });
    const seedR = E.rng(Math.floor(Math.abs(sess.order[0].base) * 1000));
    const wob = {}; sess.order.forEach(e => { wob[e.driver] = [seedR() * 6.28, 1 + seedR() * 1.5, 0.15 + seedR() * 0.45]; });
    return { gapF, wob };
  }
  const stopsDone = (e, t) => e.tyres.stops.filter(s => s.at <= t);
  function gapsAt(sess, model, t, sprint) {
    const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    const rows = [];
    for (const e of sess.order) {
      const out = e.dnf && t >= e.dnfAt;
      const g0 = (e.gridPos - 1) * 0.28;
      const gapOf = M => { const [ph, fr, amp] = M.wob[e.driver]; return g0 + (M.gapF[e.driver] - g0) * ease(t) + Math.sin(t * Math.PI * 2 * fr + ph) * amp * 4 * t * (1 - t); };
      let g = gapOf(model.cur);
      if (model.prev) { const w = Math.min(1, (t - model.td) / 0.08); g = gapOf(model.prev) * (1 - w) + g * w; }
      let inPit = false;
      if (!sprint) for (const s of e.tyres.stops) { if (t >= s.at) g += 21 * Math.max(0, 1 - (t - s.at) / 0.22); if (t >= s.at && t < s.at + 0.02) inPit = true; }
      rows.push({ e, g, out, inPit, tyre: sprint ? e.tyres.start : (stopsDone(e, t).pop()?.tyre || e.tyres.start) });
    }
    if (sess.sc != null && t >= sess.sc && t < sess.sc + 0.1) {
      const k = 1 - Math.min(1, (t - sess.sc) / 0.03) * 0.85;
      const live = rows.filter(r => !r.out).sort((a, b) => a.g - b.g);
      const lead = live[0]?.g || 0;
      live.forEach((r, i) => { r.g = lead + (r.g - lead) * k + i * 0.3 * (1 - k); });
    }
    const live = rows.filter(r => !r.out).sort((a, b) => a.g - b.g);
    const dead = rows.filter(r => r.out).sort((a, b) => b.e.dnfAt - a.e.dnfAt);
    return { live, dead };
  }
  function playSession(R, sess, race, sprint, durMs, onCall) {
    return new Promise(resolve => {
      const model = { cur: sessionModel(sess), prev: null, td: 0 };
      const laps = sprint ? Math.round(race.laps / 3) : race.laps;
      const my = gen;
      let elapsed = 0, last = performance.now();
      let lastTxt = 0, prevPos = {}, scOn = false, lastLap = 0;
      const dnfSeen = new Set(), pitTold = new Set(), told = {};
      const myCalls = sprint ? [] : sess.calls.filter(c => c.team === ME);
      renderTowerStatic(sess.grid.map(id => sess.order.find(e => e.driver === id)), null);
      $('#towerHead').textContent = sprint ? 'Sprint' : 'Race';
      SFX.engineStart(); SFX.engineRev(0.8);
      const frame = now => {
        if (my !== gen) return;
        if (anim.paused) { last = now; anim.raf = requestAnimationFrame(frame); return; }
        elapsed += now - last; last = now;
        const t = Math.min(1, elapsed / durMs);
        // A call is due: pause and ask.
        const due = myCalls.find(c => !c.choice && !c.asked && t >= c.at);
        if (due && onCall) {
          due.asked = true; anim.paused = true; SFX.engineRev(0.25);
          onCall(due).then(() => { model.prev = model.cur; model.cur = sessionModel(sess); model.td = t; anim.paused = false; SFX.engineRev(0.75); });
          anim.raf = requestAnimationFrame(frame); return;
        }
        const { live, dead } = gapsAt(sess, model, t, sprint);
        const sc = sess.sc != null && t >= sess.sc && t < sess.sc + 0.1;
        const leadG = live[0]?.g || 0;
        const leadProg = laps * t;
        placeCars([...live.map((r, i) => ({ driver: r.e.driver, team: r.e.team, prog: leadProg - (r.g - leadG) / 90, lead: i === 0 })), ...dead.map(r => ({ driver: r.e.driver, team: r.e.team, hidden: true }))]);
        const lap = Math.min(laps, Math.max(1, Math.ceil(leadProg)));
        if (lap !== lastLap) { if (lastLap && !sc) { SFX.whoosh(); SFX.engineRev(0.45 + Math.random() * 0.5); } lastLap = lap; bcTop(race, `LAP ${lap}/${laps}`, sprint ? '<span class="bc-tag">SPRINT</span>' : sess.wet ? '<span class="bc-tag wet">WET</span>' : ''); }
        if (sc !== scOn) { scOn = sc; $('#scBanner').hidden = !sc; if (sc) SFX.sc(); SFX.engineRev(sc ? 0.1 : 0.7); tick(sc ? `🟨 Lap ${lap}: Safety car deployed` : `🟢 Lap ${lap}: Green flag, racing resumes`); }
        for (const r of dead) if (!dnfSeen.has(r.e.driver)) { dnfSeen.add(r.e.driver); if (r.e.team === ME || r.e.dnf === 'Crash' || r.e.dnf === 'Collision') SFX.crash(); tick(`${r.e.team === ME ? '🔴' : '⚠️'} Lap ${lap}: ${esc(surname(r.e.name))} retires (${r.e.dnf})`, r.e.team === ME); }
        if (now - lastTxt > 110 || t === 1) {
          lastTxt = now;
          const anyPit = live.some(x => x.inPit);
          const rows = live.map((r, i) => {
            const was = prevPos[r.e.driver];
            if (t > 0.04 && was != null && r.e.team === ME && i < was && !anyPit && now - (told[r.e.driver] || 0) > 1800 / Math.max(0.3, SPEEDS[speed]) && (told[r.e.driver] = now) && (SFX.pass(), 1)) tick(`⚡ Lap ${lap}: ${esc(surname(r.e.name))} uses Overtake Mode, up to P${i + 1}`, true);
            if (t > 0.04 && i === 0 && was != null && was !== 0) tick(`🏁 Lap ${lap}: ${esc(surname(r.e.name))} takes the lead`, r.e.team === ME);
            prevPos[r.e.driver] = i;
            if (r.inPit && r.e.team === ME) { const k = r.e.driver + ':' + stopsDone(r.e, t).length; if (!pitTold.has(k)) { pitTold.add(k); SFX.pit(); tick(`🔧 Lap ${lap}: ${esc(surname(r.e.name))} pits for ${TYRE[r.tyre][0]}s${r.e.note ? ' (slow stop!)' : ''}`, true); } }
            return { driver: r.e.driver, gap: i === 0 ? (t === 1 ? 'WINNER' : 'LEADER') : r.inPit ? 'PIT' : '+' + (r.g - leadG).toFixed(1), tyre: r.tyre, pit: r.inPit, fl: t === 1 && r.e.driver === sess.fastest, ovt: i > 0 && !sc && r.g - live[i - 1].g < 1 && t > 0.05, flash: !anyPit };
          });
          dead.forEach(r => rows.push({ driver: r.e.driver, gap: 'OUT', out: true }));
          updateTower(rows);
        }
        if (t < 1) anim.raf = requestAnimationFrame(frame); else { SFX.engineStop(); resolve(); }
      };
      anim.raf = requestAnimationFrame(frame);
    });
  }

  // ---------- in-race calls ----------
  const CALLS = {
    pit: (race, R) => {
      const st = R.plans[ME]?.stops[0], lap = st ? lapOf(st.at, race) : 0;
      return { title: 'Pit window open', q: `Your stop is planned for lap ${lap}. What's the call?`, opts: [
        ['A', 'Plan A', `Stick to the plan: box on lap ${lap}`],
        ['B', 'Plan B', `Undercut: box now, around lap ${Math.max(1, lap - 3)}`],
        ['C', 'Plan C', `Overcut: stay out until lap ${Math.min(race.laps - 1, lap + 3)}`],
      ] };
    },
    sc: () => ({ title: 'Safety car!', q: 'The field is bunched up. A stop costs less right now.', opts: [['box', 'Box, box', 'Pit now for fresh tyres'], ['stay', 'Stay out', 'Keep track position']] }),
    ovt: () => ({ title: 'Final laps', q: 'You are in a battle. Use Overtake Mode now?', opts: [['go', 'Attack', 'Deploy Overtake Mode now'], ['hold', 'Hold', 'Keep the battery, hold position']] }),
  };
  function askCall(R, call) {
    return new Promise(res => {
      const race = R.race, C = CALLS[call.kind](race, R);
      const ov = $('#callOv');
      const def = E.DEFAULT_CHOICE[call.kind];
      let left = 10, done = false;
      ov.innerHTML = `<div class="call-card"><div class="call-radio"><span class="live-dot"></span>TEAM RADIO</div><h4>${C.title}</h4><p>${C.q}</p>
        <div class="call-opts">${C.opts.map(([k, l, h]) => `<button data-c="${k}" class="${k === def ? 'def' : ''}"><b>${l}</b><span>${h}</span></button>`).join('')}</div>
        <div class="call-timer"><i></i><span id="callLeft">${left}s</span></div></div>`;
      ov.hidden = false; SFX.sc();
      ov.querySelector('.call-timer i').style.animationDuration = '10s';
      const finishCall = choice => {
        if (done) return; done = true; clearInterval(iv); ov.hidden = true;
        const eff = E.decide(S, R, call, choice);
        S.callLog.push({ round: race.round, kind: call.kind, choice, ok: eff.delta > 0 });
        tick(`📻 ${C.opts.find(o => o[0] === choice)[1]}: ${eff.text}`, true);
        if (eff.delta > 0) SFX.fanfare(); else if (eff.delta < 0) SFX.crash();
        if (call.kind === 'sc' && choice === 'box') SFX.pit();
        res();
      };
      ov.onclick = e => { const b = e.target.closest('[data-c]'); if (b) finishCall(b.dataset.c); };
      const iv = setInterval(() => { left--; const l = $('#callLeft'); if (l) l.textContent = left + 's'; if (left <= 0) finishCall(def); }, 1000);
    });
  }
  function tick(html, mine) {
    const el = $('#ticker');
    const d = document.createElement('span'); d.className = mine ? 'mine' : ''; d.innerHTML = html;
    el.prepend(d);
    while (el.childElementCount > 4) el.lastChild.remove();
  }
  function finalTower(sess, title) {
    $('#towerHead').textContent = title;
    renderTowerStatic(sess.order, null);
    updateTower(sess.order.map(e => ({ driver: e.driver, gap: e.dnf ? 'OUT' : e.pts ? '+' + e.pts : '', tyre: e.dnf ? null : (e.tyres.stops.at(-1)?.tyre || e.tyres.start), out: !!e.dnf, fl: e.driver === sess.fastest, flash: false })));
  }
  async function lightsOut() {
    const ov = $('#lightsOv'), L = $('#lights');
    ov.hidden = false; L.className = 'lights'; L.dataset.n = 0; $('#lightsMsg').textContent = '';
    for (let i = 1; i <= 5; i++) { L.dataset.n = i; L.className = 'lights on'; SFX.light(); await wait(320); }
    await wait(400 + Math.random() * 500);
    L.className = 'lights out'; $('#lightsMsg').textContent = "IT'S LIGHTS OUT AND AWAY WE GO!"; SFX.lightsOut();
    await wait(700);
    ov.hidden = true;
  }
  async function chequered() {
    SFX.flag();
    const f = $('#flagOv'); f.hidden = false; f.classList.remove('wave'); void f.offsetWidth; f.classList.add('wave');
    await wait(1200); f.hidden = true;
  }
  function podium(sess) {
    const top = sess.order.filter(e => e.pos && e.pos <= 3);
    const ord = [top[1], top[0], top[2]].filter(Boolean);
    $('#podiumOv').innerHTML = `<div class="pod">${ord.map(e => `<div class="step s${e.pos}${e.team === ME ? ' mine' : ''}" style="--tc:${colorOf(e.team)}">
      ${helmet(colorOf(e.team))}<b>${esc(surname(e.name))}</b><small>${esc(nameOf(e.team))}</small><div class="block-s"><span>${e.pos}</span></div></div>`).join('')}</div><button class="pod-x" aria-label="Show the track">✕</button>`;
    $('#podiumOv').hidden = false;
    champagne($('#podiumOv'));
    if (top.some(e => e.team === ME)) { celebrate($('#podiumOv'), 70); SFX.fanfare(); } else SFX.cheer();
  }
  $('#podiumOv').addEventListener('click', e => { if (e.target.closest('.pod-x')) $('#podiumOv').hidden = true; });

  async function runWeekend() {
    if (playing || !S || !E.raceAt(S)) return;
    playing = true; $('#nextBtn').disabled = true;
    const my = gen, stale = () => my !== gen;
    const race = E.raceAt(S);
    const plans = { [ME]: JSON.parse(JSON.stringify(plan)) };
    if (OPP) {
      $('#nextBtn').textContent = `Waiting for ${nameOf(OPP)}…`;
      const op = await net.waitFor('plan', race.round); if (stale()) return;
      plans[OPP] = op;
    }
    $('#nextBtn').textContent = 'Race weekend in progress…';
    const R = E.prepareRound(S, plans);
    $('#weekend').innerHTML = `<div class="wk-run"><span class="live-dot"></span>Live · ${esc(describePlan(plan, race))} · <b>${MODE_INFO[plan.mode][0]}</b></div>`;
    drawTrack(race, R.main.wet);
    placeCars(null);
    ['#flagOv', '#podiumOv', '#scBanner', '#callOv'].forEach(s => { $(s).hidden = true; });
    $('#ticker').innerHTML = '';
    const instant = speed === 3 || calm.matches;
    const interactive = !instant && !auto;
    if (R.sprint) {
      tick('🏎️ Sprint race: ' + Math.round(race.laps / 3) + ' laps, points for the top 8');
      if (!instant) { await lightsOut(); if (stale()) return; await playSession(R, R.sprint, race, true, 6500 * SPEEDS[speed]); if (stale()) return; await chequered(); if (stale()) return; }
      const sw = R.sprint.order[0];
      finalTower(R.sprint, 'Sprint result');
      tick(`🏁 Sprint won by ${esc(surname(sw.name))}`, sw.team === ME);
      await wait(instant ? 0 : 1600); if (stale()) return;
    }
    bcTop(race, 'QUALIFYING', R.main.wet ? '<span class="bc-tag wet">WET</span>' : '');
    $('#towerHead').textContent = 'Qualifying';
    renderTowerStatic(R.main.grid.map(id => R.main.order.find(e => e.driver === id)), R.main.grid.map((_, i) => i === 0 ? 'POLE' : i < 10 ? 'Q3' : i < 16 ? 'Q2' : 'Q1'));
    const pole = R.main.order.find(e => e.driver === R.main.grid[0]);
    tick(`⏱️ Pole position: ${esc(surname(pole.name))} (${esc(nameOf(pole.team))})`, pole.team === ME);
    tick(`Your grid: ${R.main.grid.map((id, i) => [id, i + 1]).filter(([id]) => R.main.order.find(e => e.driver === id).team === ME).map(([id, p]) => code(id) + ' P' + p).join(' · ')}`, true);
    if (R.main.wet) tick('🌧️ Rain! Everyone starts on intermediates; the tyre plan is off');
    await wait(instant ? 0 : 2000); if (stale()) return;
    if (!instant) {
      await lightsOut(); if (stale()) return;
      await playSession(R, R.main, race, false, 15000 * SPEEDS[speed], interactive ? call => askCall(R, call) : null); if (stale()) return;
      await chequered(); if (stale()) return;
    }
    // Calls nobody answered take the default; a friend's calls arrive over the network.
    if (OPP) {
      net.sendCalls(race.round, R.main.calls.filter(c => c.team === ME).map(c => ({ kind: c.kind, choice: c.choice || E.DEFAULT_CHOICE[c.kind] })));
      $('#nextBtn').textContent = `Waiting for ${nameOf(OPP)} to finish…`;
      const theirs = await net.waitFor('calls', race.round); if (stale()) return;
      for (const c of R.main.calls.filter(c => c.team === OPP)) { const x = (theirs || []).find(t => t.kind === c.kind); E.decide(S, R, c, x?.choice || E.DEFAULT_CHOICE[c.kind]); }
    }
    for (const c of R.main.calls.filter(c => c.team === ME && !c.choice)) E.decide(S, R, c, E.DEFAULT_CHOICE[c.kind]);
    E.commitRound(S, R);
    finalTower(R.main, 'Race result');
    const mine = R.main.order.filter(e => e.team === ME);
    const got = mine.reduce((s, e) => s + e.pts, 0) + (R.sprint ? R.sprint.order.filter(e => e.team === ME).reduce((s, e) => s + e.pts, 0) : 0);
    const fl = R.main.order.find(e => e.driver === R.main.fastest);
    if (fl) tick(`🟣 Fastest lap: ${esc(surname(fl.name))}`, fl.team === ME);
    tick(`<b>${esc(nameOf(ME))}: ${mine.map(e => `${code(e.driver)} ${e.pos ? 'P' + e.pos : 'DNF'}`).join(' · ')} · +${got} pts</b>`, true);
    if (!instant) podium(R.main);
    checkRaceAchievements(R);
    renderStandings(nextIdx() - 1);
    renderDots();
    playing = false;
    $('#weekend').innerHTML = weekendSummary(R, got);
    if (!E.raceAt(S)) { $('#nextBtn').textContent = 'See the final standings'; $('#nextBtn').disabled = false; if (auto) { await wait(2200); if (!stale()) finish(); } return; }
    const breakNow = nextIdx() === E.BREAK_AFTER && !S.breakDone && total() > E.BREAK_AFTER;
    $('#nextBtn').textContent = breakNow ? '☀️ Summer break' : `Next: ${E.raceAt(S).flag} ${E.raceAt(S).name}`;
    $('#nextBtn').disabled = false;
    if (auto) { await wait(2600); if (auto && !stale()) { if (breakNow) autoBreak(); preRace(); await wait(700); if (auto && !stale()) runWeekend(); } }
  }
  function weekendSummary(R, got) {
    const pos = R.teams.findIndex(t => t.id === ME) + 1;
    const lead = R.teams[0];
    const gap = pos === 1 ? `${lead.pts - R.teams[1].pts} pts clear` : `${lead.pts - R.teams[pos - 1].pts} pts behind ${esc(nameOf(lead.id))}`;
    const calls = R.main.calls.filter(c => c.team === ME && c.result);
    return `<div class="wk-sum"><div><small>This weekend</small><b>+${got} pts</b></div><div><small>Constructors</small><b>P${pos}</b></div><div><small>Title fight</small><b>${gap}</b></div><div><small>Rounds left</small><b>${total() - nextIdx()}</b></div></div>
      ${calls.length ? `<p class="calls-sum">${calls.map(c => `📻 ${esc(c.result.text)}`).join(' · ')}</p>` : ''}`;
  }

  let prevTeamPos = {};
  function renderStandings(idx) {
    const st = idx == null ? { teams: S.teams.map(t => ({ id: t.id, pts: 0 })), drivers: [] } : S.rounds[idx];
    $('#teamStand').innerHTML = st.teams.map((t, i) => {
      const was = prevTeamPos[t.id], mv = idx == null || was == null ? '' : was > i ? '<em class="up">▲</em>' : was < i ? '<em class="down">▼</em>' : '';
      return `<li class="${t.id === ME ? 'mine' : isHuman(t.id) ? 'opp' : ''}" style="--tc:${colorOf(t.id)}"><span class="p">${i + 1}</span><span class="n">${esc(nameOf(t.id))}</span>${mv}<span class="pts">${t.pts}</span></li>`;
    }).join('');
    prevTeamPos = Object.fromEntries(st.teams.map((t, i) => [t.id, i]));
    const ds = S.dStats;
    $('#driverStand').innerHTML = st.drivers.slice(0, 10).map((d, i) => `<li class="${ds[d.id]?.team === ME ? 'mine' : isHuman(ds[d.id]?.team) ? 'opp' : ''}" style="--tc:${colorOf(ds[d.id]?.team)}"><span class="p">${i + 1}</span><span class="n">${esc(surname(ds[d.id]?.name || d.id))}</span><span class="pts">${d.pts}</span></li>`).join('')
      || '<li class="empty">Standings appear after round 1</li>';
  }
  function champagne(host) {
    if (calm.matches) return;
    const box = document.createElement('div'); box.className = 'spray';
    box.innerHTML = Array.from({ length: 60 }, () => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, d = 80 + Math.random() * 220;
      return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px;--dl:${(Math.random() * 0.9).toFixed(2)}s"></i>`;
    }).join('');
    host.appendChild(box); setTimeout(() => box.remove(), 2600);
  }
  function celebrate(host, n = 50) {
    if (calm.matches) return;
    const box = document.createElement('div'); box.className = 'confetti';
    const cols = [build.color, '#fff', '#e10600', '#ffd400'];
    box.innerHTML = Array.from({ length: n }, (_, i) => {
      const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 300;
      return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d * 0.7 - 80)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;background:${cols[i % 4]}"></i>`;
    }).join('');
    host.appendChild(box); setTimeout(() => box.remove(), 1700);
  }

  // ---------- summer break: upgrades and driver market ----------
  const UPG = [['aero', 'Aero package', 'Downforce and drag: faster everywhere, most at twisty tracks'], ['power', 'Power unit', 'More power: most gain at fast tracks'], ['rel', 'Reliability', 'Fewer failures'], ['crew', 'Pit crew training', 'Faster, safer stops']];
  function openBreak() {
    if (!S.fund[ME]) S.fund[ME] = E.fund(myBuild());
    const alloc = { aero: 0, power: 0, rel: 0, crew: 0 };
    const offer = mode === 'h2h' ? null : E.rivalOffer(S, ME);
    let offerState = offer ? 'open' : null;
    SFX.fanfare();
    const render = () => {
      const left = S.fund[ME] - Object.values(alloc).reduce((a, b) => a + b, 0);
      const me = teamObj(ME);
      $('#modalIn').innerHTML = `
        <div class="m-head"><span class="m-ic">☀️</span><div><h3>Summer break</h3><p>13 rounds down, ${total() - E.BREAK_AFTER} to go. Upgrades arrive at round ${E.BREAK_AFTER + 1}.</p></div></div>
        <div class="m-fund"><small>Development fund</small><b class="${left < 0 ? 'over' : ''}">${money(left)}</b><span>of ${money(S.fund[ME])}</span></div>
        <div class="upg">${UPG.map(([k, l, h]) => `<div class="upg-row"><div><b>${l}</b><small>${h}</small></div><div class="upg-ctl"><button data-u="${k}" data-d="-5" ${alloc[k] <= 0 ? 'disabled' : ''}>−</button><span>${money(alloc[k])}</span><button data-u="${k}" data-d="5" ${left < 5 ? 'disabled' : ''}>+</button></div></div>`).join('')}</div>
        ${mode === 'h2h' ? '' : `<h4 class="m-sub">Driver market</h4>
        ${offer && offerState === 'open' ? `<div class="offer"><p><b>${esc(nameOf(offer.team))}</b> bid <b>${money(offer.amount)}</b> for <b>${esc(E.byDriver[offer.driver].name)}</b>. Accept and the money goes into your fund; you sign a replacement.</p><div class="offer-btns"><button class="btn primary sm" id="offAcc">Accept and sign a replacement</button><button class="btn sm" id="offDec">Decline</button></div></div>`
          : offerState === 'accepted' ? '<p class="hint">Offer accepted. Pick a replacement below.</p>' : offerState === 'done' ? '<p class="hint">Transfer complete.</p>' : offer ? '<p class="hint">You turned down the offer.</p>' : '<p class="hint">No offers for your drivers this summer.</p>'}
        <div class="market"><label class="lbl" for="mkOut">Replace a driver</label>
          <div class="mk-row"><select id="mkOut">${me.cars.map(c => `<option value="${c.id}">${esc(c.name)} (${S.dPts[c.id] || 0} pts)</option>`).join('')}</select>
          <span>with</span>
          <select id="mkIn"><option value="">Choose a driver…</option>${D.drivers.filter(d => !me.cars.some(c => c.id === d.id)).sort((a, b) => b.price - a.price).map(d => `<option value="${d.id}">${esc(d.name)} · ${money(d.price)}</option>`).join('')}</select>
          <button class="btn sm" id="mkGo">Sign</button></div>
          <p class="hint">Signing costs the new driver's price; the driver you release refunds half of his. If the new driver races for another team, they use a reserve.</p></div>`}
        <div class="m-foot"><button class="btn primary lg" id="brkDone" ${left < 0 ? 'disabled' : ''}>Back to racing</button></div>`;
    };
    render();
    $('#modal').hidden = false;
    $('#modalIn').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.u) { alloc[b.dataset.u] = Math.max(0, alloc[b.dataset.u] + +b.dataset.d); SFX.install(); render(); return; }
      if (b.id === 'offAcc') { offerState = 'accepted'; S.fund[ME] += offer.amount; const t = offer.team; const out = offer.driver; S.pendingOut = { out, to: t }; SFX.sign(); toast(`${E.byDriver[out].name} joins ${nameOf(t)} for ${money(offer.amount)}`); render(); $('#mkOut').value = out; $('#mkOut').disabled = true; return; }
      if (b.id === 'offDec') { offerState = 'declined'; render(); return; }
      if (b.id === 'mkGo') {
        const out = $('#mkOut').value, inn = $('#mkIn').value; if (!inn) return toast('Choose a driver to sign');
        const accepted = S.pendingOut?.out === out;
        const costIn = E.byDriver[inn].price, refund = accepted ? 0 : Math.round(E.byDriver[out].price / 2);
        const left = S.fund[ME] - Object.values(alloc).reduce((a, b) => a + b, 0);
        if (costIn - refund > left) return toast(`Not enough in the fund: need ${money(costIn - refund)}`);
        S.fund[ME] += refund - costIn;
        E.swapDriver(S, ME, out, inn, accepted ? S.pendingOut.to : null);
        S.pendingOut = null; offerState = offerState === 'accepted' ? 'done' : offerState;
        SFX.sign(); toast(`${E.byDriver[inn].name} signs for ${nameOf(ME)}!`);
        unlock('market');
        render(); return;
      }
      if (b.id === 'brkDone') {
        if (S.pendingOut) return toast('Sign a replacement first');
        S.upg[ME] = alloc; S.breakDone = true; $('#modal').hidden = true;
        if (OPP) net.sendUpg(alloc);
        const finishBreak = async () => {
          if (OPP) { $('#nextBtn').textContent = `Waiting for ${nameOf(OPP)}…`; $('#nextBtn').disabled = true; S.upg[OPP] = await net.waitFor('upg', 0); }
          preRace();
        };
        finishBreak();
      }
    };
  }
  function autoBreak() { if (!S.breakDone) { S.upg[ME] = E.autoUpgrade(myBuild()); S.breakDone = true; if (OPP) net.sendUpg(S.upg[ME]); } }

  $('#nextBtn').onclick = () => {
    if (playing) return;
    if (!E.raceAt(S)) return finish();
    const t = $('#nextBtn').textContent;
    if (t.startsWith('☀️')) { openBreak(); return; }
    if (t.startsWith('Next')) { preRace(); return; }
    if (OPP) net.sendPlan(E.raceAt(S).round, plan);
    runWeekend();
  };
  $('#autoBtn').onclick = () => {
    auto = !auto;
    $('#autoBtn').classList.toggle('on', auto); $('#autoBtn').textContent = auto ? 'Pause' : 'Auto-play';
    if (auto && !playing) {
      if (!E.raceAt(S)) return finish();
      const t = $('#nextBtn').textContent;
      if (t.startsWith('☀️')) autoBreak();
      if (t.startsWith('Next') || t.startsWith('☀️')) preRace();
      runWeekend();
    }
  };
  $('#speedBtn').onclick = () => { speed = speed % 3 + 1; $('#speedVal').textContent = ({ 1: '1×', 2: '2×', 3: 'Instant' })[speed]; save(); };
  $('#skipBtn').onclick = () => finish();

  // ---------- results ----------
  function verdict(pos) {
    return pos === 1 ? ['World Champions', 'You built a title winner.'] : pos <= 3 ? ['Title contenders', 'A podium finish in the Constructors\' Championship.']
      : pos <= 6 ? ['Best of the rest', 'A strong midfield season.'] : pos <= 9 ? ['Midfield battler', 'Points, but no trophies.'] : ['Back to the drawing board', 'The car needs a rethink.'];
  }
  const trophy = () => `<svg viewBox="0 0 120 160" class="trophy" aria-hidden="true"><defs><linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#9c7a12"/><stop offset=".45" stop-color="#ffe27a"/><stop offset="1" stop-color="#b08a1a"/></linearGradient></defs>
    <path d="M30 14h60v26a30 30 0 0 1-60 0z" fill="url(#gold)"/><path d="M30 22H14a16 16 0 0 0 18 22M90 22h16a16 16 0 0 1-18 22" fill="none" stroke="url(#gold)" stroke-width="6"/>
    <path d="M54 68h12v26H54z" fill="url(#gold)"/><path d="M40 94h40l6 14H34z" fill="url(#gold)"/><rect x="28" y="108" width="64" height="30" rx="4" fill="#1a1b20"/><rect x="40" y="116" width="40" height="12" rx="2" fill="url(#gold)"/></svg>`;
  let F = null;
  function finish() {
    auto = false; gen++; clearTimers(); playing = false; $('#modal').hidden = true; $('#callOv').hidden = true;
    if (OPP) { if (E.raceAt(S)) return toast('Head-to-head seasons are raced to the end'); }
    while (E.raceAt(S)) { if (nextIdx() === E.BREAK_AFTER) autoBreak(); E.runRound(S); }
    const fin = S.final;
    const pos = fin.teams.findIndex(t => t.id === ME) + 1;
    const pts = fin.teams[pos - 1].pts;
    const st = S.tStats[ME];
    const me = teamObj(ME);
    const drv = me.cars.map(c => ({ id: c.id, name: c.name, pos: fin.drivers.findIndex(d => d.id === c.id) + 1, pts: S.dPts[c.id] || 0, wins: S.dStats[c.id].wins }));
    const [title, line] = verdict(pos);
    const champ = fin.drivers[0];
    const dChamp = me.cars.some(c => c.id === champ.id);
    const perRound = S.rounds.map(R => { const b = Math.min(...R.main.order.filter(e => e.team === ME && e.pos).map(e => e.pos), 99); const p = R.main.order.filter(e => e.team === ME).reduce((s, e) => s + e.pts, 0); return b === 1 ? '🟩' : b <= 3 ? '🟨' : p ? '🟦' : '⬛'; });
    F = { pos, pts, st, drv, title, dChamp, perRound, build: me.build, seed: S.seed, mode, rounds: total() };
    show('results');
    $('#finalBox').style.setProperty('--tc', me.build.color);
    $('#finalBox').innerHTML = `
      <div class="final-pos">${pos === 1 ? trophy() : `<span>P${pos}</span>`}<small>Constructors</small></div>
      <div class="final-main">
        <div class="final-tag">${{ solo: `${D.season} season`, daily: `Daily challenge #${dailyNo()}`, career: `Career · ${D.season}`, friend: 'Friend challenge', h2h: 'Head-to-head' }[mode]}</div>
        <h1>${esc(title)}</h1>
        <p class="lead">${esc(nameOf(ME))} ${pos === 1 ? 'win' : 'finish P' + pos + ' in'} the ${D.season} Constructors' Championship with ${pts} points. ${dChamp ? `<b>${esc(champ && S.dStats[champ.id].name)} is World Champion!</b>` : esc(line)}</p>
        <div class="stats"><div><b>${st.wins}</b><span>Wins</span></div><div><b>${st.podiums}</b><span>Podiums</span></div><div><b>${st.poles}</b><span>Poles</span></div><div><b>${st.dnfs}</b><span>Retirements</span></div></div>
        <div class="final-drivers">${drv.map(d => `<div>${helmet(me.build.color)}<span><b>${esc(d.name)}</b><span>P${d.pos} in the drivers' standings · ${d.pts} pts${d.wins ? ' · ' + d.wins + ' win' + (d.wins > 1 ? 's' : '') : ''}</span></span></div>`).join('')}</div>
      </div>`;
    $('#finalTeams').innerHTML = fin.teams.map((t, i) => `<li class="${t.id === ME ? 'mine' : isHuman(t.id) ? 'opp' : ''}" style="--tc:${colorOf(t.id)}"><span class="p">${i + 1}</span><span class="n">${esc(nameOf(t.id))}</span><span class="w">${S.tStats[t.id].wins} W</span><span class="pts">${t.pts}</span></li>`).join('');
    $('#finalDrivers').innerHTML = fin.drivers.map((d, i) => { const s = S.dStats[d.id]; return `<li class="${s.team === ME ? 'mine' : isHuman(s.team) ? 'opp' : ''}" style="--tc:${colorOf(s.team)}"><span class="p">${i + 1}</span><span class="n">${esc(s.name)}</span><span class="w">${s.wins} W</span><span class="pts">${d.pts}</span></li>`; }).join('');
    drawChart();
    drawCard();
    LB.status = ''; renderExtras(); lbSubmit();
    checkSeasonAchievements();
    if (pos === 1) { setTimeout(() => celebrate($('#finalBox'), 100), 200); SFX.fanfare(); setTimeout(() => SFX.cheer(), 500); } else if (pos <= 3) SFX.cheer();
    track('season_complete', { mode, position: pos, points: pts, wins: st.wins });
    countUp();
    fillAds();
    $('#againBtn').hidden = mode === 'h2h' || mode === 'daily';
  }
  function countUp() {
    if (calm.matches) return;
    document.querySelectorAll('#finalBox .stats b').forEach(b => {
      const to = +b.textContent; if (!to) return;
      const t0 = performance.now();
      const step = n => { const k = Math.min(1, (n - t0) / 900); b.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      b.textContent = '0'; requestAnimationFrame(step);
    });
  }
  function drawChart() {
    const top = S.final.teams.slice(0, 5).map(t => t.id);
    for (const h of S.humans) if (!top.includes(h)) top.push(h);
    const max = S.final.teams[0].pts || 1, n = S.rounds.length;
    const L = 46, B = 286, T = 16, Rr = 884;
    const x = i => L + (Rr - L) * (i / Math.max(1, n - 1));
    const y = v => B - (B - T) * (v / max);
    const series = top.slice().reverse().map(id => {
      const pts = S.rounds.map(R => R.teams.find(t => t.id === id).pts);
      return `<path d="${pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${colorOf(id)}" stroke-width="${isHuman(id) ? 4.5 : 2.5}" ${isHuman(id) ? '' : 'opacity=".8"'} stroke-linejoin="round"/>
        <circle cx="${x(pts.length - 1)}" cy="${y(pts[pts.length - 1])}" r="${isHuman(id) ? 6 : 4}" fill="${colorOf(id)}"/>`;
    }).join('');
    const grid = [0, 0.25, 0.5, 0.75, 1].map(k => `<line x1="${L}" x2="${Rr}" y1="${y(max * k)}" y2="${y(max * k)}" stroke="rgba(255,255,255,.08)"/><text x="${L - 8}" y="${y(max * k) + 4}" text-anchor="end" class="ax">${Math.round(max * k)}</text>`).join('');
    const step = n > 12 ? 3 : 1;
    const xl = D.races.slice(0, n).map((r, i) => i % step === 0 || i === n - 1 ? `<text x="${x(i)}" y="${B + 24}" text-anchor="middle" class="ax">${r.flag}</text>` : '').join('');
    $('#ptsChart').innerHTML = grid + xl + series;
    $('#chartLegend').innerHTML = top.map(id => `<span style="--tc:${colorOf(id)}" class="${id === ME ? 'mine' : ''}"><i></i>${esc(nameOf(id))}</span>`).join('');
  }
  $('#againBtn').onclick = () => startSeason({ rounds: S?.n });
  $('#rebuildBtn').onclick = () => { if (OPP) net.leave(); setMode(mode === 'daily' || mode === 'h2h' || mode === 'friend' ? 'solo' : mode); show('build'); renderBuild(); driveIn(); fillAds(); };
  $('#homeLink').onclick = e => { e.preventDefault(); auto = false; gen++; clearTimers(); playing = false; $('#modal').hidden = true; show('build'); renderBuild(); renderModeBox(); };

  // ---------- share card ----------
  function carImage() {
    return new Promise(res => {
      const inner = carSide(build.color, build.num || '27').replace(/<g class="hl[\s\S]*$/, '');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 200" width="1280" height="400">${inner}</svg>`;
      const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }
  async function drawCard() {
    const c = $('#card'), x = c.getContext('2d'), W = 1080, H = 1350;
    const col = build.color, ink = lum(col) > 0.6 ? '#111' : '#fff';
    x.textAlign = 'left';
    x.fillStyle = '#0b0c10'; x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, col); g.addColorStop(0.55, '#0b0c10');
    x.globalAlpha = 0.5; x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    for (let i = 0; i < W / 40; i++) { x.fillStyle = i % 2 ? '#fff' : '#e10600'; x.fillRect(i * 40, 0, 40, 16); }
    const font = (w, s) => `${w} ${s}px "Azetica", "Segoe UI", system-ui, sans-serif`;
    x.fillStyle = '#fff'; x.font = font(700, 32); x.fillText(`BUILD YOUR F1 TEAM · ${D.season} SEASON`, 70, 90);
    let size = 92; x.font = font(900, size);
    const name = (build.name || 'My team').toUpperCase();
    while (x.measureText(name).width > 940 && size > 40) { size -= 4; x.font = font(900, size); }
    x.fillText(name, 70, 190);
    const img = await carImage();
    if (img) x.drawImage(img, 60, 215, 960, 300);
    x.fillStyle = col; roundRect(x, 70, 540, 260, 260, 26); x.fill();
    x.fillStyle = ink; x.font = font(900, 150); x.textAlign = 'center'; x.fillText('P' + F.pos, 200, 720);
    x.font = font(700, 26); x.fillText('CONSTRUCTORS', 200, 770); x.textAlign = 'left';
    x.fillStyle = '#fff'; x.font = font(900, 60); wrapText(x, F.title.toUpperCase(), 370, 610, 640, 64);
    x.font = font(600, 40); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText(F.pts + ' points', 370, 760);
    [['WINS', F.st.wins], ['PODIUMS', F.st.podiums], ['POLES', F.st.poles]].forEach(([l, v], i) => {
      const sx = 70 + i * 320;
      x.fillStyle = 'rgba(255,255,255,.08)'; roundRect(x, sx, 830, 300, 150, 20); x.fill();
      x.fillStyle = '#fff'; x.font = font(900, 80); x.fillText(String(v), sx + 30, 925);
      x.font = font(700, 26); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillText(l, sx + 30, 960);
    });
    F.drv.forEach((d, i) => {
      const y = 1010 + i * 110;
      x.fillStyle = 'rgba(255,255,255,.08)'; roundRect(x, 70, y, 940, 94, 18); x.fill();
      x.fillStyle = col; x.fillRect(70, y, 12, 94);
      x.fillStyle = '#fff'; x.font = font(700, 46); x.fillText(d.name, 110, y + 62);
      x.textAlign = 'right'; x.font = font(900, 46); x.fillText('P' + d.pos, 990, y + 62); x.textAlign = 'left';
    });
    x.fillStyle = '#fff'; x.font = font(700, 32); x.fillText('Build yours: ' + SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), 70, 1300);
  }
  function roundRect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  function wrapText(x, text, X, Y, max, lh) {
    const words = text.split(' '); let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > max && line) { x.fillText(line, X, Y); Y += lh; line = w; } else line = t; }
    x.fillText(line, X, Y);
  }
  const shareText = () => !F ? 'Build your own F1 team for the 2027 season:' : `My ${build.name || 'F1 team'} finished P${F.pos} in the ${D.season} F1 season with ${F.pts} points and ${F.st.wins} wins. Build your car and beat me:`;
  const blob = () => new Promise(r => $('#card').toBlob(r, 'image/png'));
  async function download() {
    const b = await blob();
    try { if (window.claude?.use) { await window.claude.use('downloads').save({ name: 'my-f1-2027-season.png', data: b }); return; } } catch {}
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-f1-2027-season.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  $('#dlBtn').onclick = download;
  $('#shareBtn').onclick = async () => {
    track('share', { method: 'image' });
    const b = await blob(); const file = new File([b], 'my-f1-2027-season.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: shareText() + ' ' + SITE_URL }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    download(); toast('Image saved. Attach it to your post.');
  };
  const intent = () => {
    $('#xBtn').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText()) + '&url=' + encodeURIComponent(SITE_URL);
    $('#waBtn').href = 'https://wa.me/?text=' + encodeURIComponent(shareText() + ' ' + SITE_URL);
  };
  ['#xBtn', '#waBtn'].forEach(s => $(s).addEventListener('click', () => { intent(); download(); }));
  $('#xBtn').addEventListener('mouseenter', intent); $('#waBtn').addEventListener('touchstart', intent, { passive: true });

  document.addEventListener('keydown', e => {
    if (document.body.dataset.screen !== 'season' || e.target.matches('input,select')) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('#nextBtn').click(); }
  });

  // ---------- calendar ----------
  function renderCalendar() {
    $('#calendar').innerHTML = D.races.map(r => `<div class="cal${r.sprint ? ' sprint' : ''}"><div class="cal-top"><span class="cal-flag">${r.flag}</span><span><b>${esc(r.circuit.toUpperCase())}</b><small>${r.date} · ${esc(r.name)}</small></span><span class="cal-rd">R${r.round}</span></div>${miniTrack(r)}<div class="cal-foot"><span>${r.laps} laps</span><span>${trackOf(r).km.toFixed(3)} km</span>${r.sprint ? '<span class="cal-s">Sprint</span>' : ''}</div></div>`).join('');
  }

  // ---------- sound toggle, analytics, ads ----------
  function renderMute() { $('#muteBtn').innerHTML = SFX.muted ? '🔇' : '🔊'; $('#muteBtn').setAttribute('aria-label', SFX.muted ? 'Sound off' : 'Sound on'); }
  $('#muteBtn').onclick = () => { SFX.unlock(); SFX.setMuted(!SFX.muted); renderMute(); if (!SFX.muted) SFX.rev(); };
  document.addEventListener('click', e => { if (e.target.closest('.btn, .seg button, .sw')) { SFX.unlock(); SFX.click(); } }, true);
  function track(name, params) { try { if (window.BF1_SITE && typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch {} }
  function fillAds() {
    if (!window.BF1_SITE) return;
    document.querySelectorAll('[data-view]:not([hidden]) .ad-slot:not(.filled)').forEach(slot => {
      if (slot.offsetWidth < 250) return;
      slot.classList.add('filled');
      slot.innerHTML = '<span class="ad-label">Advertisement</span><ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-5258499980991150" data-ad-slot="1466607799" data-ad-format="auto" data-full-width-responsive="true"></ins>';
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
    });
  }

  // =====================================================================
  // Game modes: solo, daily challenge, career, friend challenge, head-to-head
  // =====================================================================
  // The daily challenge changes at midnight UTC (5:30 am in India) so everyone shares the same day.
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const dailyNo = () => Math.round((Date.parse(todayStr()) - Date.parse('2026-12-08')) / 864e5) + 1;
  // Today's rules: a budget and one twist, the same for everyone.
  function dailyRules() {
    const r = E.rng(E.hash('daily', todayStr()));
    const budget = 180 + Math.floor(r() * 11) * 5;
    const pus = D.parts.pu.options;
    const twists = [
      () => { const pu = pus[Math.floor(r() * pus.length)]; return { text: `${pu.name} power only`, ok: b => b.pu === pu.id, pu: pu.id }; },
      () => ({ text: 'No driver over $30M', ok: b => b.drivers.every(id => E.byDriver[id].price <= 30) }),
      () => ({ text: 'At least one driver aged 23 or under', ok: b => b.drivers.some(id => E.byDriver[id].age <= 23) }),
      () => ({ text: 'Rookie or average pit crew', ok: b => ['cr-rk', 'cr-av'].includes(b.crew) }),
      () => ({ text: 'No S-tier parts', ok: b => !['pu-mer', 'ch-a', 'ae-hd', 'cr-el'].includes(b.pu) && b.chassis !== 'ch-a' && b.aero !== 'ae-hd' && b.crew !== 'cr-el' }),
      () => ({ text: 'Mid-spec or Basic aero', ok: b => ['ae-md', 'ae-bs'].includes(b.aero) }),
    ];
    const tw = twists[Math.floor(r() * twists.length)]();
    return { no: dailyNo(), date: todayStr(), budget, seed: E.hash('daily-season', todayStr()), ...tw };
  }
  let rules = null;   // daily rules when in daily mode
  let friend = null;  // incoming challenge link data
  function setMode(m) {
    mode = m;
    rules = m === 'daily' ? dailyRules() : null;
    build.budget = m === 'daily' ? rules.budget : m === 'career' ? career.budget : undefined;
    if (build.budget === undefined) delete build.budget;
    save(); renderModeBox(); renderRatings();
    document.body.dataset.mode = m;
  }
  const budget = () => E.budgetOf(build);
  function ruleProblem() {
    if (mode === 'daily' && rules && complete() && !rules.ok(build)) return `Today's rule: ${rules.text}`;
    return null;
  }

  function renderModeBox() {
    const best = store2.daily[todayStr()];
    const cards = [];
    if (friend) cards.push(`<div class="mcard friend"><div class="mc-ic">⚔️</div><div class="mc-body"><b>${esc(friend.n || 'A friend')} challenges you</b><p>They finished <b>P${friend.pos}</b> with <b>${friend.p} pts</b>. Same season, same weather, same luck. Beat it with your own build or theirs.</p>
      <div class="mc-btns"><button class="btn primary sm" id="frUse">Use their car</button><button class="btn sm" id="frOwn">Build my own</button>${mode === 'friend' ? '<button class="btn sm ghost" id="frExit">Leave challenge</button>' : ''}</div></div></div>`);
    if (mode === 'daily') {
      cards.push(`<div class="mcard daily on"><div class="mc-ic">📅</div><div class="mc-body"><b>Daily challenge #${rules.no}</b><p>Budget <b>${money(rules.budget)}</b> · <b>${esc(rules.text)}</b> · same season for everyone today.${best ? ` Your best today: <b>${best.pts} pts (P${best.pos})</b>.` : ''}</p><div class="mc-btns"><button class="btn sm ghost" id="dExit">Back to free play</button></div></div></div>`);
    } else if (mode === 'career') {
      cards.push(`<div class="mcard career on"><div class="mc-ic">📈</div><div class="mc-body"><b>Career · ${D.season} season</b><p>Budget <b>${money(career.budget)}</b> from last year's finish. Drivers have aged a year and their ratings have moved. ${career.history.length ? 'Last: ' + career.history.slice(-3).map(h => `${h.year} P${h.pos}`).join(' · ') : ''}</p><div class="mc-btns"><button class="btn sm ghost" id="cExit">Leave career</button></div></div></div>`);
    } else if (mode !== 'h2h' && mode !== 'friend') {
      const r = dailyRules();
      cards.push(`<div class="mcard daily"><div class="mc-ic">📅</div><div class="mc-body"><b>Daily challenge #${r.no}</b><p>${money(r.budget)} · ${esc(r.text)}${best ? ` · Best today: ${best.pts} pts` : ''}</p><div class="mc-btns"><button class="btn primary sm" id="dPlay">Play today's</button></div></div></div>`);
      cards.push(`<div class="mcard h2h"><div class="mc-ic">🆚</div><div class="mc-body"><b>Race a friend live</b><p>Two teams, one season, in real time. Create a room and send the code.</p><div class="mc-btns"><button class="btn sm" id="hCreate">Create room</button><span class="or">or</span><input id="hCode" maxlength="5" placeholder="CODE" autocapitalize="characters" aria-label="Room code"><button class="btn sm" id="hJoin">Join</button></div></div></div>`);
      if (career.year) cards.push(`<div class="mcard career"><div class="mc-ic">📈</div><div class="mc-body"><b>Career: ${career.year} season waiting</b><p>${career.history.map(h => `${h.year} P${h.pos}`).join(' · ')}</p><div class="mc-btns"><button class="btn sm" id="cResume">Continue career</button></div></div></div>`);
    }
    if (mode === 'h2h') cards.push(lobbyHTML());
    $('#modeBox').innerHTML = cards.join('');
  }
  $('#modeBox').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'dPlay') { setMode('daily'); if (rules.pu) { build.pu = rules.pu; save(); renderBuild(); } toast(`Daily challenge: ${money(rules.budget)}, ${rules.text}`); }
    if (b.id === 'dExit') setMode('solo');
    if (b.id === 'cExit') { store2.careerActive = false; save2(); location.reload(); }
    if (b.id === 'cResume') { store2.careerActive = true; save2(); location.reload(); }
    if (b.id === 'frUse') { Object.assign(build, cleanBuild({ ...build, pu: friend.b.pu, chassis: friend.b.ch, aero: friend.b.ae, crew: friend.b.cr, drivers: friend.b.d })); setMode('friend'); renderBuild(); toast('Their car is loaded. Same season, same luck.'); }
    if (b.id === 'frOwn') { setMode('friend'); toast('Build your car. You race their exact season.'); }
    if (b.id === 'frExit') { friend = null; history.replaceState(null, '', location.pathname); setMode('solo'); }
    if (b.id === 'hCreate') net.create();
    if (b.id === 'hJoin') net.join(($('#hCode').value || '').trim().toUpperCase());
    if (b.id === 'hLeave') { net.leave(); setMode('solo'); }
    if (b.id === 'hStart') net.start();
    if (b.id === 'hCopy') { const link = SITE_URL + '?room=' + net.code; navigator.clipboard?.writeText(link).then(() => toast('Invite link copied'), () => toast(link)); }
    if (b.dataset.len) { net.len = +b.dataset.len; net.push(); renderModeBox(); }
  });

  $('#startBtn').onclick = () => {
    const prob = ruleProblem(); if (prob) return toast(prob);
    if (mode === 'h2h') return toast(net.role === 'host' ? 'Start the head-to-head from the room panel' : 'Waiting for the host to start');
    if (LB_URL && !PROFILE) return gateOpen(() => $('#startBtn').click());
    SFX.unlock(); SFX.rev();
    const go = () => startSeason(mode === 'daily' ? { seed: rules.seed } : mode === 'friend' ? { seed: friend.s } : {});
    const c = $('#carSvg');
    if (calm.matches) return go();
    c.querySelectorAll('.wheel').forEach(w => w.classList.add('spin'));
    c.classList.remove('drive-in'); c.classList.add('drive-out');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => { c.classList.remove('drive-out'); go(); }, 900);
  };

  // ---------- career ----------
  const PRIZE = [45, 38, 32, 27, 23, 20, 17, 14, 11, 8, 5, 0];
  const ROOKIES = ['Luca Moretti', 'Jonas Berg', 'Mateo Ruiz', 'Kenji Arai', 'Theo Laurent', 'Oliver Grant', 'Rafael Costa', 'Nikolai Petrov', 'Sami Virtanen', 'Diego Herrera'];
  const ovr = d => d.pace * 0.5 + d.craft * 0.25 + d.cons * 0.25;
  const priceOf = d => Math.max(4, Math.round((ovr(d) - 80) * 3.4 + 5));
  function nextCareerYear(pos) {
    const r = E.rng(E.hash('career', career.year || D.season, pos, Date.now() & 0xffff));
    const drivers = (career.drivers || D.drivers).map(d => ({ ...d }));
    const teams = (career.teams || D.teams).map(t => ({ ...t, drivers: t.drivers.slice() }));
    const retired = [];
    for (const d of drivers) {
      d.age++;
      const k = d.age <= 23 ? 1.8 : d.age <= 27 ? 0.8 : d.age <= 32 ? 0 : d.age <= 36 ? -1 : -2;
      for (const s of ['pace', 'craft', 'cons', 'wet']) d[s] = Math.max(70, Math.min(99, Math.round(d[s] + k + (r() - 0.5) * 2.4)));
      d.price = priceOf(d);
      if (d.age >= 38 && r() < 0.35 + (d.age - 38) * 0.1) retired.push(d.id);
    }
    let next = drivers.filter(d => !retired.includes(d.id));
    for (const id of retired) {
      const nm = ROOKIES[Math.floor(r() * ROOKIES.length)];
      const used = new Set(next.map(d => d.id));
      let rid = nm.split(' ')[1].slice(0, 3).toUpperCase() + (career.year || 0) % 10, k = 0;
      while (used.has(rid)) rid = nm.split(' ')[1].slice(0, 2).toUpperCase() + String.fromCharCode(65 + k++) + (career.year || 0) % 10;
      const nd = { id: rid, name: nm, nat: '', pace: 80 + Math.floor(r() * 6), craft: 76 + Math.floor(r() * 6), cons: 76 + Math.floor(r() * 6), wet: 76 + Math.floor(r() * 6), age: 19 + Math.floor(r() * 3) };
      nd.price = priceOf(nd); next.push(nd);
      teams.forEach(t => { t.drivers = t.drivers.map(x => x === id ? nd.id : x); });
    }
    teams.forEach(t => { t.car = Math.max(72, Math.min(96, +(t.car + (r() - 0.5) * 4).toFixed(1))); });
    career.history.push({ year: career.year || D.season, pos, pts: F.pts, wins: F.st.wins });
    Object.assign(career, { year: (career.year || D.season) + 1, budget: 200 + PRIZE[Math.min(11, pos - 1)], drivers: next, teams });
    store2.career = career; store2.careerActive = true; save2();
    if (career.history.length >= 2) unlock('career3');
  }
  function applyCareer() {
    if (!store2.careerActive || !career.year) return false;
    D.drivers.length = 0; career.drivers.forEach(d => D.drivers.push(d));
    D.teamsOverride = career.teams; D.season = career.year;
    E.reindex();
    return true;
  }

  // ---------- friend challenge links ----------
  const b64e = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64d = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
  function challengeLink() {
    const b = F.build;
    return SITE_URL + '?c=' + b64e({ v: 1, n: b.name || 'A friend', col: b.color, b: { pu: b.pu, ch: b.chassis, ae: b.aero, cr: b.crew, d: b.drivers }, s: F.seed, p: F.pts, pos: F.pos });
  }
  $('#chBtn').onclick = async () => {
    if (!F) return;
    track('share', { method: 'challenge' });
    const link = challengeLink(), text = `I scored ${F.pts} pts (P${F.pos}) in Build Your F1 Team. Same season, same luck: can you beat me?`;
    if (navigator.share) { try { await navigator.share({ text, url: link }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text + ' ' + link); toast('Challenge link copied'); } catch { toast(link); }
  };

  // ---------- results extras ----------
  function renderExtras() {
    const parts = [];
    if (mode === 'daily') {
      const prev = store2.daily[rules.date];
      if (!prev || F.pts > prev.pts) { store2.daily[rules.date] = { pts: F.pts, pos: F.pos }; save2(); }
      unlock('daily');
      const grid = F.perRound.join('');
      const share = `Build F1 Daily #${rules.no} 🏎️\n${F.pts} pts · P${F.pos}\n${grid.slice(0, 12)}\n${grid.slice(12)}\n${SITE_URL}`;
      parts.push(`<div class="panel daily-res"><h3>Daily challenge #${rules.no}</h3><div class="dgrid">${F.perRound.map(x => `<i>${x}</i>`).join('')}</div><p class="hint">🟩 win · 🟨 podium · 🟦 points · ⬛ no points. Best today: ${store2.daily[rules.date].pts} pts.</p><button class="btn primary sm" id="dShare">Share today's result</button></div>`);
      setTimeout(() => { const b = $('#dShare'); if (b) b.onclick = async () => { track('share', { method: 'daily' }); if (navigator.share) { try { await navigator.share({ text: share }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(share); toast('Copied, paste it anywhere'); } catch { toast(share); } }; }, 0);
    }
    if (mode === 'friend' && friend) {
      const diff = F.pts - friend.p;
      if (diff > 0) unlock('friend');
      parts.push(`<div class="panel vs ${diff > 0 ? 'won' : 'lost'}"><h3>Friend challenge</h3><p class="vs-big">${diff > 0 ? `You beat ${esc(friend.n)} by ${diff} pts! 🏆` : diff === 0 ? `Dead heat with ${esc(friend.n)}!` : `${esc(friend.n)} wins by ${-diff} pts`}</p><p class="hint">You: ${F.pts} pts (P${F.pos}) · ${esc(friend.n)}: ${friend.p} pts (P${friend.pos})</p></div>`);
    }
    if (mode === 'h2h' && OPP) {
      const op = S.final.teams.find(t => t.id === OPP), oi = S.final.teams.indexOf(op) + 1, won = F.pts > op.pts;
      if (won) unlock('h2h');
      parts.push(`<div class="panel vs ${won ? 'won' : 'lost'}"><h3>Head-to-head</h3><p class="vs-big">${won ? `You beat ${esc(nameOf(OPP))}! 🏆` : F.pts === op.pts ? 'Dead heat!' : `${esc(nameOf(OPP))} wins this one`}</p><p class="hint">You: ${F.pts} pts (P${F.pos}) · ${esc(nameOf(OPP))}: ${op.pts} pts (P${oi})</p></div>`);
    }
    if (mode === 'solo' || mode === 'career') parts.push(`<div class="panel career-next"><h3>${mode === 'career' ? 'Career' : 'Start a career'}</h3><p>Take ${esc(nameOf(ME))} into <b>${D.season + 1}</b>. Prize money for P${F.pos}: <b>${money(200 + PRIZE[Math.min(11, F.pos - 1)])}</b> budget. Drivers age, young ones improve, veterans fade or retire.</p><button class="btn primary sm" id="cNext">Race the ${D.season + 1} season</button></div>`);
    parts.unshift(lbPanel());
    parts.push(`<div class="panel"><h3>Achievements <small>${Object.keys(store2.ach).length}/${ACH.length}</small></h3><div class="ach-grid sm">${achHTML()}</div></div>`);
    $('#resultExtras').innerHTML = `<div class="extras">${parts.join('')}</div>`;
    const cn = $('#cNext'); if (cn) cn.onclick = () => { if (mode !== 'career') { career = { history: [], budget: D.budget }; } nextCareerYear(F.pos); location.reload(); };
  }

  // ---------- achievements ----------
  const ACH = [
    ['first', '🏁', 'Lights out', 'Finish a season'],
    ['champ', '🏆', 'World Champions', 'Win the Constructors\' title'],
    ['double', '👑', 'The double', 'Win both titles in one season'],
    ['win', '🥇', 'First win', 'Win a Grand Prix'],
    ['onetwo', '✌️', 'One-two', 'Finish first and second in a Grand Prix'],
    ['perfect', '💎', 'Perfect weekend', 'Pole, win and fastest lap in one race'],
    ['monaco', '🇲🇨', 'Jewel in the crown', 'Win in Monaco'],
    ['honda', '🔧', 'Underdog engine', 'Win a race with Honda power'],
    ['underdog', '🐎', 'Giant killer', 'Win a race with car pace under 88'],
    ['youth', '🌱', 'Next generation', 'Win with a driver aged 23 or under'],
    ['undercut', '✂️', 'Undercut master', 'Make a successful undercut'],
    ['scbox', '🟨', 'Safety car gamble', 'Gain from a safety car stop'],
    ['bulletproof', '🛡️', 'Bulletproof', 'A full season without a retirement'],
    ['frugal', '💰', 'Moneyball', 'Win the title spending under $200M'],
    ['market', '✍️', 'Silly season', 'Sign a driver at the summer break'],
    ['daily', '📅', 'Daily driver', 'Complete a daily challenge'],
    ['friend', '⚔️', 'Bragging rights', 'Beat a friend\'s challenge'],
    ['h2h', '🆚', 'Head-to-head winner', 'Beat a friend live'],
    ['career3', '📈', 'Dynasty', 'Reach a third career season'],
    ['predict', '🔮', 'Oracle', 'Score 20 prediction points'],
  ].map(([id, icon, title, desc]) => ({ id, icon, title, desc }));
  function unlock(id) {
    if (store2.ach[id]) return;
    store2.ach[id] = Date.now(); save2();
    const a = ACH.find(x => x.id === id); if (!a) return;
    const el = document.createElement('div'); el.className = 'ach-pop'; el.innerHTML = `<span>${a.icon}</span><div><small>Achievement unlocked</small><b>${esc(a.title)}</b></div>`;
    document.body.appendChild(el); setTimeout(() => el.remove(), 3600);
    SFX.fanfare(); renderAch(); track('achievement', { id });
  }
  const achHTML = () => ACH.map(a => `<div class="ach${store2.ach[a.id] ? ' got' : ''}" title="${esc(a.desc)}"><span>${a.icon}</span><b>${esc(a.title)}</b><small>${esc(a.desc)}</small></div>`).join('');
  function renderAch() { $('#achGrid').innerHTML = achHTML(); $('#achCount').textContent = `${Object.keys(store2.ach).length}/${ACH.length}`; }
  function checkRaceAchievements(R) {
    const m = R.main.order, mine = m.filter(e => e.team === ME), win = mine.find(e => e.pos === 1);
    const b = myBuild();
    if (win) {
      unlock('win');
      if (R.race.name === 'Monaco') unlock('monaco');
      if (b.pu === 'pu-hon') unlock('honda');
      if (E.carRating(b, R.race.type) < 88) unlock('underdog');
      if ((E.byDriver[win.driver]?.age || 99) <= 23) unlock('youth');
      if (R.main.grid[0] === win.driver && R.main.fastest === win.driver) unlock('perfect');
    }
    if (m[0]?.team === ME && m[1]?.team === ME) unlock('onetwo');
    for (const c of R.main.calls.filter(c => c.team === ME && c.result)) {
      if (c.kind === 'pit' && c.choice === 'B' && c.result.delta > 0) unlock('undercut');
      if (c.kind === 'sc' && c.choice === 'box' && c.result.delta > 0) unlock('scbox');
    }
  }
  function checkSeasonAchievements() {
    if (S.n < D.races.length && mode !== 'h2h') return;
    unlock('first');
    if (F.pos === 1) { unlock('champ'); if (E.cost(F.build) < 200) unlock('frugal'); if (F.dChamp) unlock('double'); }
    if (F.st.dnfs === 0) unlock('bulletproof');
  }

  // ---------- predictions (real 2027 season) ----------
  let REAL = { rounds: {} };
  function predScore(round) {
    const p = store2.pred[round], res = REAL.rounds[round]; if (!p || !res) return null;
    let s = 0;
    if (p.pole && p.pole === res.pole) s += 3;
    ['p1', 'p2', 'p3'].forEach((k, i) => { if (!p[k]) return; if (res.order[i] === p[k]) s += 5; else if (res.order.slice(0, 3).includes(p[k])) s += 2; });
    return s;
  }
  function renderPredict() {
    const today = todayStr();
    const grid = (D.teamsOverride || D.teams).flatMap(t => t.drivers).filter(id => E.byDriver[id]);
    const total = D.races.reduce((s, r) => s + (predScore(r.round) || 0), 0);
    if (total >= 20) unlock('predict');
    $('#predScore').innerHTML = `<div><small>Your prediction points</small><b>${total}</b></div><div><small>Races scored</small><b>${Object.keys(REAL.rounds).length}</b></div><div><small>Next race</small><b>${(D.races.find(r => r.iso >= today) || {}).name || 'Season over'}</b></div>`;
    $('#predList').innerHTML = D.races.map(r => {
      const p = store2.pred[r.round] || {}, res = REAL.rounds[r.round], locked = r.iso <= today || !!res, sc = predScore(r.round);
      const sel = (k, label) => `<label><small>${label}</small><select data-r="${r.round}" data-k="${k}" ${locked ? 'disabled' : ''}><option value="">–</option>${grid.map(id => `<option value="${id}" ${p[k] === id ? 'selected' : ''}>${esc(E.byDriver[id].name)}</option>`).join('')}</select></label>`;
      return `<div class="pred${locked ? ' locked' : ''}" data-round="${r.round}">
        <div class="pred-head"><span class="cal-flag">${r.flag}</span><div><b>${esc(r.name)} GP</b><small>R${r.round} · ${r.date} · ${esc(r.circuit)}</small></div>${miniTrack(r)}</div>
        <div class="pred-sel">${sel('pole', 'Pole')}${sel('p1', 'Winner')}${sel('p2', '2nd')}${sel('p3', '3rd')}</div>
        <div class="pred-foot">${res ? `<span>Result: ${res.order.slice(0, 3).map(id => code(id)).join(' · ')} · pole ${code(res.pole)}</span><b class="pts">+${sc} pts</b>` : locked ? '<span class="muted">Locked, waiting for the result</span>' : `<button class="btn sm ghost" data-odds="${r.round}">Show the odds</button><span class="odds" id="odds${r.round}"></span>`}</div>
      </div>`;
    }).join('');
  }
  $('#predList').addEventListener('change', e => {
    const s = e.target.closest('select'); if (!s) return;
    const r = s.dataset.r; store2.pred[r] = store2.pred[r] || {}; store2.pred[r][s.dataset.k] = s.value; save2(); SFX.click();
  });
  $('#predList').addEventListener('click', e => {
    const b = e.target.closest('[data-odds]'); if (!b) return;
    const o = E.raceOdds(+b.dataset.odds, 200);
    $('#odds' + b.dataset.odds).innerHTML = `Win: ${o.win.slice(0, 4).map(x => `${code(x.id)} ${Math.round(x.p * 100)}%`).join(' · ')} — Pole: ${o.pole.slice(0, 3).map(x => `${code(x.id)} ${Math.round(x.p * 100)}%`).join(' · ')}`;
  });
  $('#predictTab').onclick = () => { if (playing) return toast('Finish the race first'); show('predict'); renderPredict(); fillAds(); track('predict_open'); };

  // Real results move ratings: drivers who beat their expected finish gain pace, and their price follows.
  function applyRealForm() {
    const rounds = Object.values(REAL.rounds || {}); if (!rounds.length) return;
    const ranked = D.drivers.slice().sort((a, b) => ovr(b) - ovr(a)).map(d => d.id);
    const adj = {};
    for (const res of rounds) (res.order || []).forEach((id, i) => {
      const exp = ranked.indexOf(id); if (exp < 0) return;
      adj[id] = Math.max(-4, Math.min(4, (adj[id] || 0) + Math.max(-1, Math.min(1, (exp - i) / 8))));
    });
    for (const d of D.drivers) if (adj[d.id]) { d.pace = Math.round(d.pace + adj[d.id]); d.form = adj[d.id]; d.price = Math.max(4, Math.round(d.price * (1 + adj[d.id] * 0.04))); }
    E.reindex();
  }
  // ---------- live head-to-head (MQTT room, same transport as the IPL game) ----------
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const net = {
    role: null, code: '', room: null, conn: null, len: 12, opp: null, oppPeer: null, started: false, status: '', waiters: [],
    compact(b) { return { name: b.name || '', color: b.color, num: b.num, pu: b.pu, chassis: b.chassis, aero: b.aero, crew: b.crew, drivers: b.drivers }; },
    mine: {},
    push(patch = {}) {
      Object.assign(net.mine, { host: net.role === 'host', build: net.compact(build), len: net.len, dh: dataHash() }, patch);
      if (net.room) net.room.presence(net.mine).catch(() => {});
    },
    async open(role, code) {
      if (!window.MqttRoom) return toast('Live rooms need the website version');
      if (store2.careerActive) return toast('Leave career mode to race a friend');
      net.role = role; net.code = code; net.status = 'Connecting…'; net.started = false; net.opp = null; net.mine = {};
      setMode('h2h');
      try {
        if (!window.MqttRoom) throw new Error('no rooms');
        const count = window.MqttRoom.brokers().length;
        net.conn = await window.MqttRoom.open(role === 'host' ? {} : { index: CODE_CHARS.indexOf(code[0]) % count });
        if (role === 'host') { // the first character records which broker worked
          const firsts = [...CODE_CHARS].filter((_, i) => i % count === net.conn.index);
          net.code = code = firsts[Math.floor(Math.random() * firsts.length)] + code.slice(1);
        }
        net.room = net.conn.room('bf1-' + code);
        net.room.onPeers(({ peers }) => {
          const other = peers.filter(p => !p.isMe && p.presence && p.presence.build).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
          net.opp = other ? cleanPresence(other.presence) : null;
          if (net.opp?.ghost && net.started && !net.ghost) { net.ghost = true; toast(`${nameOf(OPP)} carried on without you; you're now racing on your own`); }
          net.status = other ? '' : 'Waiting for your friend to join…';
          if (net.opp?.start && !net.started && net.role === 'guest') net.begin(net.opp.start);
          net.waiters = net.waiters.filter(w => !w.check());
          if (document.body.dataset.screen === 'build') renderModeBox();
        });
        net.status = 'Waiting for your friend to join…';
        net.push();
        try { history.replaceState(null, '', '?room=' + net.code); } catch {}
        track(role === 'host' ? 'h2h_create' : 'h2h_join');
      } catch (e) { net.status = 'Could not reach the room server. Check your connection and try again.'; }
      renderModeBox();
    },
    create() { net.open('host', Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')); },
    join(code) { if (!/^[A-Z2-9]{5}$/.test(code)) return toast('Enter the 5-character room code'); net.open('guest', code); },
    async leave() { try { await net.room?.leave(); net.conn?.close(); } catch {} Object.assign(net, { role: null, room: null, conn: null, opp: null, started: false }); try { history.replaceState(null, '', location.pathname); } catch {} },
    start() {
      if (!net.opp) return toast('Your friend has not joined yet');
      if (net.opp.dh !== dataHash()) return toast('Your games have different data. Both of you reload the page, then try again.');
      const ob = net.opp.build;
      if (!(ob.pu && ob.chassis && ob.aero && ob.crew && ob.drivers?.length === 2)) return toast(`${ob.name || 'Your friend'} hasn't finished their car`);
      if (E.cost(ob) > D.budget) return toast(`${ob.name || 'Your friend'} is over budget`);
      if (!complete() || E.cost(build) > D.budget) return toast('Finish your own car within budget first');
      if (build.drivers.some(id => ob.drivers.includes(id))) return toast('You both signed the same driver: one of you must swap');
      const st = { seed: (Math.random() * 2 ** 31) >>> 0, len: net.len, H: net.compact(build), G: ob, dh: dataHash() };
      net.push({ start: st });
      net.begin(st);
    },
    begin(st) {
      const ok = b => b.pu && b.chassis && b.aero && b.crew && b.drivers.length === 2 && E.cost(b) <= D.budget;
      if (st.dh !== dataHash()) { net.started = true; return toast('Your games have different data. Both of you reload the page and make a new room.'); }
      if (!ok(st.H) || !ok(st.G) || st.H.drivers.some(id => st.G.drivers.includes(id))) { net.started = true; return toast("The host's season isn't valid. Make a new room."); }
      net.started = true; net.ghost = false;
      const me = net.role === 'host' ? 'H' : 'G', opp = me === 'H' ? 'G' : 'H';
      Object.assign(build, net.compact(st[me])); save();
      SFX.unlock(); SFX.rev();
      startSeason({ me, opp, seed: st.seed, rounds: st.len, humans: [{ id: 'H', build: JSON.parse(JSON.stringify(st.H)) }, { id: 'G', build: JSON.parse(JSON.stringify(st.G)) }] });
    },
    sendPlan(r, p) { net.push({ plan: { r, p } }); },
    sendCalls(r, l) { net.push({ calls: { r, l } }); },
    sendUpg(u) { net.push({ upg: u }); },
    // If the friend stops answering, offer to carry on alone. Both sides then race the friend's team on defaults.
    goGhost() { net.ghost = true; net.push({ ghost: true }); net.waiters.splice(0).forEach(w => w.fallback()); toast('Racing on: your friend\'s team now runs on default plans'); },
    // Wait for the friend's plan / calls for a round (or upgrades). After 90 s, carry on with defaults.
    waitFor(kind, r) {
      return new Promise(res => {
        const ob = () => teamObj(OPP).build;
        const fallback = () => kind === 'plan' ? { mode: 'balanced', ...JSON.parse(JSON.stringify(E.STANDARD)) } : kind === 'upg' ? E.autoUpgrade(ob()) : [];
        const read = () => { const o = net.opp; if (!o) return undefined; if (kind === 'upg') return o.upg ? cleanUpg(o.upg, ob()) : undefined; const v = o[kind]; return v && v.r === r ? (kind === 'plan' ? v.p : (Array.isArray(v.l) ? v.l : [])) : undefined; };
        const w = { check: () => { const v = read(); if (v !== undefined) { done(v); return true; } return false; }, fallback: () => done(fallback()) };
        let finished = false;
        const done = v => { if (finished) return; finished = true; clearTimeout(w.t); $('#ghostBtn')?.remove(); net.waiters = net.waiters.filter(x => x !== w); res(v); };
        if (net.ghost) return done(fallback());
        if (w.check()) return;
        net.waiters.push(w);
        w.t = setTimeout(() => {
          if (finished || $('#ghostBtn')) return;
          const b = document.createElement('button'); b.className = 'btn'; b.id = 'ghostBtn'; b.textContent = `Continue without ${nameOf(OPP)}`;
          b.onclick = () => net.goGhost();
          $('.season-ctrl').appendChild(b);
        }, 45000);
      });
    },
  };
  // Same driver ratings and cars on both sides, or the two seasons would differ.
  const dataHash = () => String(E.hash(JSON.stringify([D.drivers.map(d => [d.id, d.pace, d.craft, d.cons, d.wet, d.price]), (D.teamsOverride || D.teams).map(t => [t.id, t.car, t.rel, t.drivers])])));
  function cleanPresence(p) {
    const st = p.start && typeof p.start === 'object' ? { seed: Number(p.start.seed) >>> 0, len: [6, 12, 24].includes(p.start.len) ? p.start.len : 12, H: cleanBuild(p.start.H), G: cleanBuild(p.start.G), dh: String(p.start.dh || '') } : null;
    return { host: !!p.host, build: cleanBuild(p.build), len: [6, 12, 24].includes(p.len) ? p.len : 12, dh: String(p.dh || ''), start: st, plan: p.plan, calls: p.calls, upg: p.upg, ghost: !!p.ghost };
  }
  // Upgrades from the friend: never more than the money they had left.
  function cleanUpg(u, b) {
    const k = ['aero', 'power', 'rel', 'crew'], v = Object.fromEntries(k.map(x => [x, Math.max(0, Number(u && u[x]) || 0)]));
    const sum = k.reduce((a, x) => a + v[x], 0), f = E.fund(b);
    if (sum > f) k.forEach(x => { v[x] = sum ? v[x] * f / sum : 0; });
    return v;
  }
  function lobbyHTML() {
    const o = net.opp?.build, ok = b => b && b.pu && b.chassis && b.aero && b.crew && b.drivers?.length === 2;
    const team = (b, who) => b ? `<div class="lob-team" style="--tc:${b.color}"><b>${esc(b.name || who)}</b><small>${ok(b) ? `${money(E.cost(b))} · ${b.drivers.map(id => E.byDriver[id]?.name.split(' ').slice(-1)[0]).join(' & ')}` : 'Still building…'}</small>${ok(b) && E.cost(b) > D.budget ? '<em>Over budget</em>' : ok(b) ? '<em class="ok">Ready</em>' : ''}</div>` : `<div class="lob-team empty"><b>${who}</b><small>Not here yet</small></div>`;
    return `<div class="mcard h2h on"><div class="mc-ic">🆚</div><div class="mc-body">
      <b>Head-to-head room <span class="code">${esc(net.code)}</span></b>
      <p>${net.status || (net.opp && net.opp.dh !== dataHash() ? 'Your games have different data: both of you reload the page.' : net.role === 'host' ? 'Both cars ready? Pick a season length and start.' : 'The host starts the season when both cars are ready.')}</p>
      <div class="lob">${team(build, 'You')}<span class="vs">VS</span>${team(o, 'Friend')}</div>
      <div class="mc-btns">
        ${net.role === 'host' ? `<span class="lbl" style="margin:0">Season</span>${[6, 12, 24].map(n => `<button class="btn sm ${net.len === n ? 'on' : ''}" data-len="${n}">${n} races</button>`).join('')}<button class="btn primary sm" id="hStart">Start head-to-head</button>` : `<span class="hint" style="margin:0">Season: ${net.opp?.len || '?'} races</span>`}
        <button class="btn sm" id="hCopy">Copy invite link</button><button class="btn sm ghost" id="hLeave">Leave</button>
      </div><p class="fine">Anyone with the room code can join and see your team name.</p></div></div>`;
  }


  // =====================================================================
  // Sign-up form and leaderboard (Google Apps Script backend in leaderboard/Code.gs)
  // =====================================================================
  const ISO='AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI XK KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT PR QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');
  const FLAG_SPECIAL = { England: '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}', Scotland: '🏴\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}', Wales: '🏴\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}', 'Northern Ireland': '🇬🇧' };
  let FLAGS = null;
  function flag(country) {
    if (!country) return ''; if (FLAG_SPECIAL[country]) return FLAG_SPECIAL[country];
    if (!FLAGS) { FLAGS = {}; try { const dn = new Intl.DisplayNames(['en'], { type: 'region' }); ISO.forEach(c => { FLAGS[dn.of(c)] = c; }); } catch {} }
    const c = FLAGS[country]; return c ? String.fromCodePoint(...[...c].map(x => 127397 + x.charCodeAt(0))) : '';
  }
  const COUNTRIES = (() => { let dn = null; try { dn = new Intl.DisplayNames(['en'], { type: 'region' }); } catch {} return [...new Set(ISO.map(c => dn ? dn.of(c) : c).concat(['England', 'Scotland', 'Wales', 'Northern Ireland']))].sort((a, b) => a.localeCompare(b)); })();
  // Blocks rude words in sign-up fields (same list as the Sheet). Matches leetspeak, separators and stretched letters.
  const VULGAR_WORDS = ['fuk', 'fck', 'sht', 'ass', 'cunt', 'cock', 'dick', 'piss', 'prick', 'tit', 'wank', 'bloody'];
  const VULGAR_PARTS = ['fuck', 'shit', 'bitch', 'bastard', 'pussy', 'asshole', 'motherfuck', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'wanker', 'twat', 'bollocks'];
  function isVulgar(s) {
    if (!s) return false;
    const t = String(s).toLowerCase().replace(/[013457@$!]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' })[c]);
    if (t.split(/[^a-z]+/).some(w => VULGAR_WORDS.includes(w))) return true;
    const flat = t.replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
    return VULGAR_PARTS.some(w => flat.includes(w.replace(/(.)\1+/g, '$1')));
  }
  let PROFILE = null; try { PROFILE = JSON.parse(localStorage.getItem('bf1-profile') || 'null'); } catch {}
  if (PROFILE && (typeof PROFILE !== 'object' || !PROFILE.name)) PROFILE = null;
  const profileSave = () => { try { localStorage.setItem('bf1-profile', JSON.stringify(PROFILE)); } catch {} };
  const post = body => fetch(LB_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(r => r.json());
  // Send the sign-up to the Sheet; retried on later visits until the Sheet confirms it.
  function profileSync() {
    if (!LB_URL || !PROFILE || PROFILE.synced) return;
    const P = PROFILE;
    post({ type: 'player', name: P.name, country: P.country, x: P.x || '', email: P.email || '' })
      .then(d => { if (d && d.ok && PROFILE === P) { P.synced = true; delete P.email; profileSave(); } }).catch(() => {});
  }
  $('#gC').insertAdjacentHTML('beforeend', COUNTRIES.map(c => `<option>${esc(c)}</option>`).join(''));
  let gateThen = null;
  function gateOpen(then) {
    gateThen = then || null;
    if (PROFILE) { $('#gN').value = PROFILE.name; $('#gC').value = PROFILE.country; $('#gX').value = PROFILE.x || ''; $('#gE').value = PROFILE.email || ''; }
    $('#gErr').textContent = ''; $('#gate').hidden = false; setTimeout(() => $('#gN').focus(), 30);
  }
  $('#gate').addEventListener('click', e => { if (e.target.id === 'gate') { $('#gate').hidden = true; gateThen = null; } });
  $('#gateF').onsubmit = e => {
    e.preventDefault();
    const name = $('#gN').value.replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20), country = $('#gC').value, x = $('#gX').value.trim().replace(/^@+/, ''), email = $('#gE').value.trim();
    const err = !name ? 'Please enter your name.' : !country ? 'Please choose your country.' : (x && !/^[A-Za-z0-9_]{1,15}$/.test(x)) ? 'X usernames use only letters, numbers and _ (up to 15).'
      : (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) ? 'That email address doesn’t look right.' : (isVulgar(name) || isVulgar(x) || isVulgar(email)) ? 'Please keep rude words out of your name, X handle and email.' : '';
    if (err) { $('#gErr').textContent = err; return; }
    const isNew = !PROFILE;
    PROFILE = { name, country, x, email, synced: false }; profileSave(); profileSync();
    track(isNew ? 'profile_created' : 'profile_updated', { has_email: !!email, has_x: !!x });
    $('#gate').hidden = true;
    const t = gateThen; gateThen = null; if (t) t();
  };

  // Scores go to the board only for standard full seasons: free play, friend challenges and the daily challenge.
  const LB = { cache: {}, status: '' };
  const lbBoard = () => mode === 'daily' ? 'daily' : (mode === 'solo' || mode === 'friend') ? 'season' : null;
  function lbSubmit() {
    const board = lbBoard();
    if (!LB_URL || !PROFILE || !F || !board || S.n !== D.races.length || F.sent) return;
    F.sent = 'saving'; LB.status = 'Saving your score to the leaderboard…'; renderLbStatus();
    post({ name: PROFILE.name, country: PROFILE.country, x: PROFILE.x || '', board, day: board === 'daily' ? rules.date : '', points: F.pts, position: F.pos, wins: F.st.wins, podiums: F.st.podiums, team: F.build.name || 'My team', pu: F.build.pu, drivers: F.build.drivers.join(',') })
      .then(d => {
        if (!d || !d.ok) throw new Error(d && d.error === 'busy' ? 'The leaderboard is busy.' : 'This score could not be saved.');
        F.sent = true; LB.cache = {};
        LB.status = d.rank ? `You're <b>#${d.rank}</b> on the ${board === 'daily' ? 'daily challenge board' : 'all-time board'}${d.best > F.pts ? ` (your best is ${d.best} pts)` : ''}.` : 'Your score is on the leaderboard.';
        track('leaderboard_submit', { board, rank: d.rank || 0 });
      })
      .catch(err => { F.sent = false; LB.status = `${esc(err.message || 'Could not reach the leaderboard.')} <button class="btn sm" id="lbRetry">Retry</button>`; })
      .finally(renderLbStatus);
  }
  function renderLbStatus() { const el = $('#lbStatus'); if (el) el.innerHTML = LB.status; const b = $('#lbRetry'); if (b) b.onclick = lbSubmit; }
  function lbPanel() {
    if (!LB_URL || !lbBoard() || S.n !== D.races.length) return '';
    return `<div class="panel lb-panel"><h3>Leaderboard</h3><p id="lbStatus">${PROFILE ? LB.status : 'Sign up to put this score on the leaderboard.'}</p>
      <div class="mc-btns">${PROFILE ? '' : '<button class="btn primary sm" id="lbSign">Sign up and save</button>'}<button class="btn sm" id="lbSee">See the leaderboard</button>${PROFILE ? `<button class="btn sm ghost" id="lbEdit">Edit ${esc(PROFILE.name)}</button>` : ''}</div></div>`;
  }
  document.addEventListener('click', e => {
    const id = e.target.closest('button')?.id;
    if (id === 'lbSign') gateOpen(() => { renderExtras(); lbSubmit(); });
    if (id === 'lbSee') openLb(lbBoard() === 'daily' ? 'daily' : 'all');
    if (id === 'lbEdit') gateOpen(() => renderExtras());
  });

  let lbTabNow = 'week';
  function openLb(tab) {
    if (playing) return toast('Finish the race first');
    lbTabNow = tab || lbTabNow; show('leaderboard'); renderLb(); fillAds(); track('leaderboard_open');
  }
  function renderLb() {
    const tabs = [['week', 'This week'], ['all', 'All time'], ['daily', `Daily #${dailyNo()}`]];
    $('#lbTabs').innerHTML = tabs.map(([k, l]) => `<button data-lb="${k}" class="${lbTabNow === k ? 'on' : ''}">${l}</button>`).join('');
    const url = LB_URL + (lbTabNow === 'daily' ? `?board=daily&day=${todayStr()}` : `?board=season&period=${lbTabNow}`);
    const c = LB.cache[url];
    if (c && Date.now() - c.t < 30000) return drawLb(c.rows);
    $('#lbBox').innerHTML = '<p class="hint">Loading…</p>';
    fetch(url).then(r => r.json()).then(rows => { rows = Array.isArray(rows) ? rows : []; LB.cache[url] = { t: Date.now(), rows }; if (document.body.dataset.screen === 'leaderboard') drawLb(rows); })
      .catch(() => { $('#lbBox').innerHTML = '<p class="hint">Could not load the leaderboard. Try again in a moment.</p>'; });
  }
  function drawLb(rows) {
    const P = E.partById;
    if (!rows.length) { $('#lbBox').innerHTML = `<p class="hint">${lbTabNow === 'daily' ? 'No scores yet today. Be the first!' : 'No scores yet. Be the first!'}</p>`; return; }
    const me = PROFILE && (PROFILE.name + '|' + PROFILE.country).toLowerCase();
    $('#lbBox').innerHTML = `<ol class="lb-list">${rows.map((r, i) => {
      const f = flag(r.country), x = /^[A-Za-z0-9_]{1,15}$/.test(r.x || '') ? r.x : '';
      const drv = String(r.drivers || '').split(',').filter(Boolean).map(id => E.byDriver[id] ? E.byDriver[id].name.split(' ').slice(-1)[0] : id).join(' & ');
      return `<li class="${me === (String(r.name) + '|' + String(r.country)).toLowerCase() ? 'mine' : ''} ${i < 3 ? 'top' + (i + 1) : ''}">
        <span class="lb-r">${i + 1}</span>
        <span class="lb-who"><b>${esc(r.name)}</b><small>${f ? f + ' ' : ''}${esc(r.country || '')}${x ? ` · <a href="https://x.com/${encodeURIComponent(x)}" target="_blank" rel="noopener nofollow">@${esc(x)}</a>` : ''}</small></span>
        <span class="lb-team"><b>${esc(r.team || '')}</b><small>${esc(P[r.pu]?.name || '')} · ${esc(drv)}</small></span>
        <span class="lb-pos">P${intIn(r.position, 1, 13, 12)}<small>${intIn(r.wins, 0, 24, 0)} wins</small></span>
        <span class="lb-pts">${intIn(r.points, 0, 2000, 0)}<small>pts</small></span></li>`;
    }).join('')}</ol>`;
  }
  $('#lbTabs').addEventListener('click', e => { const b = e.target.closest('[data-lb]'); if (b) { lbTabNow = b.dataset.lb; renderLb(); } });
  $('#lbTab').onclick = () => openLb();
  $('#lbTab').hidden = !LB_URL;

  // ---------- start-up ----------
  const careerOn = applyCareer();
  rebuildTeamOf();
  Object.assign(build, cleanBuild(build));
  if (careerOn) mode = 'career';
  const q = new URLSearchParams(location.search);
  try { if (q.get('c')) { friend = cleanFriend(b64d(q.get('c'))); if (friend) mode = 'friend'; } } catch { friend = null; }
  setMode(mode);
  profileSync();
  document.querySelectorAll('.brand .yr, .yr-now').forEach(el => { el.textContent = D.season; });
  show('build'); renderBuild(); renderCalendar(); renderMute(); renderAch(); intent(); driveIn(); fillAds();
  if (q.get('room')) { $('#hCode') && ($('#hCode').value = q.get('room').toUpperCase()); net.join(q.get('room').toUpperCase()); }
  fetch('data/results-2027.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j || !j.rounds || careerOn) return;
    REAL = j;
    if (Object.keys(j.rounds).length) { applyRealForm(); renderDrivers(); renderRatings(); }
  }).catch(() => {});
})();
