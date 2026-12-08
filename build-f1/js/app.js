(() => {
  const D = window.F1DATA, E = window.F1Engine;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const money = m => '$' + (Math.round(m * 10) / 10) + 'M';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const SITE_URL = 'https://buildf1.thesportzine.com/';
  const LIVERIES = ['#e10600', '#ff8000', '#ffd400', '#00d26a', '#00b8d9', '#2f6bff', '#8b5cf6', '#ff4fa3', '#f5f5f5', '#222831'];
  const KEY = 'f1tb27';
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} } };

  const saved = store.get();
  const build = Object.assign({ name: '', num: '27', color: LIVERIES[0], pu: null, chassis: null, aero: null, crew: null, drivers: [] }, saved.build || {});
  build.drivers = (build.drivers || []).filter(id => E.byDriver[id]).slice(0, 2);
  let speed = saved.speed || 1;
  let strat = saved.strat || 'balanced';

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2400);
  }
  function save() { store.set({ build, speed, strat }); }
  function show(screen) {
    document.body.dataset.screen = screen;
    document.querySelectorAll('[data-view]').forEach(v => { v.hidden = v.dataset.view !== screen; });
    document.querySelectorAll('[data-step]').forEach(s => s.classList.toggle('on', s.dataset.step === screen));
    window.scrollTo(0, 0);
  }
  const teamOf = Object.fromEntries(D.teams.flatMap(t => t.drivers.map(d => [d, t])));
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
      <text x="430" y="126" font-size="26" font-weight="900" font-style="italic" fill="${ink}" font-family="Titillium Web, sans-serif" text-anchor="middle">${esc(num)}</text>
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
          <span class="drv-code">${d.id}</span>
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
    const left = D.budget - E.cost(build);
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
      ${left > 0 && complete() ? `<p class="dev">+${E.devGain(build).toFixed(1)} pace by Abu Dhabi from ${money(left)} unspent</p>` : ''}
      <div class="quick"><button class="btn sm" id="randomBtn">Surprise me</button><button class="btn sm ghost" id="clearBtn">Clear</button></div>`;
    const spent = E.cost(build);
    $('#bbLeft').textContent = money(left);
    $('#bbLeft').classList.toggle('over', left < 0);
    $('#bbFill').style.width = Math.min(100, spent / D.budget * 100) + '%';
    $('#bbFill').classList.toggle('over', left < 0);
    $('#startBtn').disabled = !complete() || left < 0;
    project();
  }
  let projT;
  function project() {
    clearTimeout(projT);
    const el = $('#bbProj');
    if (!complete()) { el.innerHTML = `Pick ${['pu', 'chassis', 'aero', 'crew'].filter(k => !build[k]).length + 2 - build.drivers.length} more`; return; }
    if (E.cost(build) > D.budget) { el.innerHTML = '<span class="bad">Over budget by ' + money(E.cost(build) - D.budget) + '</span>'; return; }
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
      if (E.cost(build) > D.budget) toast('Over budget: swap something cheaper');
      return;
    }
    const drv = e.target.closest('.drv');
    if (drv) {
      const id = drv.dataset.driver;
      if (build.drivers.includes(id)) build.drivers = build.drivers.filter(x => x !== id);
      else if (build.drivers.length >= 2) { toast('You already have two drivers. Tap one to release him.'); return; }
      else { build.drivers.push(id); SFX.sign(); toast(`${E.byDriver[id].name} signs for ${build.name || 'your team'}!`); }
      save(); renderDrivers(); renderRatings();
      if (E.cost(build) > D.budget) toast('Over budget: swap something cheaper');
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
  $('#teamName').addEventListener('input', e => { build.name = e.target.value.trim(); save(); renderCar(); });
  $('#carNum').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 2); build.num = e.target.value; save(); renderCar(); });
  $('#driverSort').addEventListener('change', renderDrivers);

  function randomBuild() {
    const pick = a => a[Math.floor(Math.random() * a.length)];
    for (let tries = 0; tries < 500; tries++) {
      const b = { pu: pick(D.parts.pu.options).id, chassis: pick(D.parts.chassis.options).id, aero: pick(D.parts.aero.options).id, crew: pick(D.parts.crew.options).id };
      const ds = D.drivers.slice().sort(() => Math.random() - 0.5).slice(0, 2).map(d => d.id);
      const c = E.cost({ ...b, drivers: ds });
      if (c <= D.budget && c >= D.budget - 25) { Object.assign(build, b, { drivers: ds }); save(); renderBuild(); toast('Random build within budget'); return; }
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
  const SPEEDS = { 1: 1, 2: 0.45, 3: 0 };
  let timers = [];
  const anim = { raf: 0 };
  const wait = ms => new Promise(r => { timers.push(setTimeout(r, ms * SPEEDS[speed])); });
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(anim.raf); SFX.engineStop(); };
  const nameOf = id => id === 'YOU' ? (build.name || 'Your team') : (D.teams.find(t => t.id === id)?.name || id);
  const colorOf = id => id === 'YOU' ? build.color : (D.teams.find(t => t.id === id)?.color || '#888');
  const surname = n => n.endsWith(' reserve') ? n : n.split(' ').slice(-1)[0];
  const code = id => id.endsWith('-R') ? id.slice(0, 3) + '*' : id;
  const TYRE = { S: ['Soft', '#ff2a2a'], M: ['Medium', '#ffd400'], H: ['Hard', '#f2f2f2'], I: ['Inter', '#2ecc71'] };
  const tyre = c => `<i class="tyre" style="--t:${TYRE[c][1]}" title="${TYRE[c][0]}">${c}</i>`;
  const nextIdx = () => S.rounds.length;
  const teamOfEntry = id => S.dStats[id]?.team;

  function startSeason(seed) {
    save();
    gen++; clearTimers(); playing = false; auto = false;
    S = E.newSeason(build, seed ?? (Date.now() & 0xffffff));
    show('season');
    $('#autoBtn').classList.remove('on'); $('#autoBtn').textContent = 'Auto-play';
    $('#speedVal').textContent = ({ 1: '1×', 2: '2×', 3: 'Instant' })[speed];
    prevTeamPos = {};
    renderDots(); renderStandings(null); preRace();
  }
  function renderDots() {
    $('#roundDots').innerHTML = D.races.map((r, i) => {
      let cls = i < nextIdx() ? 'done' : i === nextIdx() ? 'now' : '';
      if (i < nextIdx()) { const best = Math.min(...S.rounds[i].main.order.filter(e => e.team === 'YOU' && e.pos).map(e => e.pos), 99); if (best === 1) cls += ' win'; else if (best <= 3) cls += ' pod'; }
      return `<i class="${cls}" title="R${r.round} ${esc(r.name)}"><span>${r.flag}</span></i>`;
    }).join('');
  }
  function bcTop(race, lap, extra = '') {
    $('#bcTop').innerHTML = `<span class="bc-logo">F1</span><span class="bc-flag">${race.flag}</span><b>${esc(race.name.toUpperCase())} GP</b><span class="bc-rd">R${race.round}</span>${extra}<span class="bc-lap">${lap}</span>`;
  }
  const STRAT_INFO = {
    push: ['Push', 'More pace, more failures'],
    balanced: ['Balanced', 'The standard plan'],
    save: ['Save the car', 'Slower, fewer retirements'],
  };
  function preRace() {
    const race = D.races[nextIdx()];
    drawTrack(race, false);
    bcTop(race, `${race.laps} LAPS`, race.sprint ? '<span class="bc-tag">SPRINT WEEKEND</span>' : '');
    $('#towerHead').textContent = 'Drivers';
    const entries = S.rounds.length ? S.final.drivers.map(d => ({ driver: d.id, team: teamOfEntry(d.id) })) : S.teams.flatMap(t => t.cars.map(c => ({ driver: c.id, team: t.id })));
    renderTowerStatic(entries, S.rounds.length ? S.final.drivers.map(d => d.pts + ' pts') : null);
    ['#lightsOv', '#flagOv', '#podiumOv', '#scBanner'].forEach(s => { $(s).hidden = true; });
    $('#ticker').innerHTML = `<span>${race.date} · ${esc(race.circuit)} · ${race.sprint ? 'Sprint weekend' : 'Grand Prix weekend'}</span>`;
    const forecast = race.wet >= 0.25 ? '🌧️ Rain likely' : race.wet >= 0.1 ? '🌦️ Chance of rain' : '☀️ Dry';
    $('#weekend').innerHTML = `
      <div class="wk-info">
        <div><small>Laps</small><b>${race.laps}</b></div>
        <div><small>Track</small><b>${TYPE[race.type]}</b></div>
        <div><small>Forecast</small><b>${forecast}</b></div>
        <div><small>Your pace here</small><b>${carOnTrack(race)}</b></div>
      </div>
      <div class="strat"><small>Race strategy</small><div class="seg">${Object.entries(STRAT_INFO).map(([k, [l, h]]) => `<button data-strat="${k}" class="${strat === k ? 'on' : ''}"><b>${l}</b><span>${h}</span></button>`).join('')}</div></div>`;
    $('#nextBtn').textContent = race.sprint ? 'Start the Sprint weekend' : 'Go to qualifying';
    $('#nextBtn').disabled = false;
    placeCars(null);
  }
  $('#weekend').addEventListener('click', e => {
    const b = e.target.closest('[data-strat]'); if (!b || playing) return;
    strat = b.dataset.strat; save();
    $('#weekend').querySelectorAll('[data-strat]').forEach(x => x.classList.toggle('on', x === b));
  });
  const carOnTrack = race => Math.round(E.carRating(build, race.type) + E.devGain(build) * (race.round - 1) / (D.races.length - 1));

  // Timing tower
  const ROW_H = () => (matchMedia('(max-width: 760px)').matches ? 19 : 17);
  function renderTowerStatic(entries, labels) {
    const h = ROW_H();
    $('#towerRows').style.height = entries.length * h + 'px';
    $('#towerRows').innerHTML = entries.map((e, i) => `<div class="tr${e.team === 'YOU' ? ' mine' : ''}" data-d="${e.driver}" style="--tc:${colorOf(e.team)};transform:translateY(${i * h}px)"><span class="tp">${i + 1}</span><span class="tc">${code(e.driver)}</span><span class="tg">${labels ? labels[i] || '' : ''}</span><span class="tt"></span></div>`).join('');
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
        const me = p.team === 'YOU', k = me ? 1.35 : 1, c = colorOf(p.team);
        return `<g class="car${me ? ' me' : ''}" data-d="${p.driver}"><g class="body">${me ? `<ellipse rx="10" ry="6" fill="${c}" opacity=".55" filter="url(#carGlow)"/>` : ''}
          <path d="M${-6 * k} ${-2.6 * k} L${3 * k} ${-2.2 * k} L${7 * k} 0 L${3 * k} ${2.2 * k} L${-6 * k} ${2.6 * k} Z" fill="${c}" stroke="${me ? '#fff' : '#0b0c10'}" stroke-width="${me ? 1.2 : 0.8}"/>
          <rect x="${-7 * k}" y="${-3.4 * k}" width="${2 * k}" height="${6.8 * k}" fill="#111"/><rect x="${6 * k}" y="${-3 * k}" width="${1.4 * k}" height="${6 * k}" fill="#111"/></g>
          ${me ? `<text y="-10" text-anchor="middle">${code(p.driver)}</text>` : ''}</g>`;
      }).join('');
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

  // Animate one session from the grid to the flag.
  function sessionModel(sess) {
    const fin = sess.order.filter(e => !e.dnf);
    const gapF = {}; let acc = 0;
    fin.forEach((e, i) => { if (i) acc += Math.max(0.4, Math.min(14, (fin[i - 1].score - e.score) * 2.4)); gapF[e.driver] = acc; });
    sess.order.filter(e => e.dnf).forEach(e => { gapF[e.driver] = acc + 5; });
    const seedR = E.rng(Math.floor(Math.abs(sess.order[0].score) * 1000));
    const wob = {}; sess.order.forEach(e => { wob[e.driver] = [seedR() * 6.28, 1 + seedR() * 1.5, 0.15 + seedR() * 0.45]; });
    return { gapF, wob };
  }
  function gapsAt(sess, M, t, sprint) {
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const rows = [];
    for (const e of sess.order) {
      const out = e.dnf && t >= e.dnfAt;
      const g0 = (e.gridPos - 1) * 0.28;
      const [ph, fr, amp] = M.wob[e.driver];
      let g = g0 + (M.gapF[e.driver] - g0) * ease + Math.sin(t * Math.PI * 2 * fr + ph) * amp * 4 * t * (1 - t);
      const pitted = !sprint && t >= e.pitAt;
      const inPit = !sprint && t >= e.pitAt && t < e.pitAt + 0.025;
      if (pitted) g += 21;
      rows.push({ e, g, out, pitted, inPit });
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
  function playSession(sess, race, sprint, durMs) {
    return new Promise(resolve => {
      const M = sessionModel(sess);
      const laps = sprint ? Math.round(race.laps / 3) : race.laps;
      const my = gen;
      const t0 = performance.now();
      let lastTxt = 0, prevPos = {}, scOn = false, lastLap = 0;
      const dnfSeen = new Set(), pitTold = new Set(), told = {};
      renderTowerStatic(sess.grid.map(id => sess.order.find(e => e.driver === id)), null);
      $('#towerHead').textContent = sprint ? 'Sprint' : 'Race';
      SFX.engineStart(); SFX.engineRev(0.8);
      const frame = now => {
        if (my !== gen) return;
        const t = Math.min(1, (now - t0) / durMs);
        const { live, dead } = gapsAt(sess, M, t, sprint);
        const sc = sess.sc != null && t >= sess.sc && t < sess.sc + 0.1;
        const leadG = live[0]?.g || 0;
        const leadProg = laps * t;
        placeCars([...live.map((r, i) => ({ driver: r.e.driver, team: r.e.team, prog: leadProg - (r.g - leadG) / 90, lead: i === 0 })), ...dead.map(r => ({ driver: r.e.driver, team: r.e.team, hidden: true }))]);
        const lap = Math.min(laps, Math.max(1, Math.ceil(leadProg)));
        if (lap !== lastLap) { if (lastLap && !sc) { SFX.whoosh(); SFX.engineRev(0.45 + Math.random() * 0.5); } lastLap = lap; bcTop(race, `LAP ${lap}/${laps}`, sprint ? '<span class="bc-tag">SPRINT</span>' : sess.wet ? '<span class="bc-tag wet">WET</span>' : ''); }
        if (sc !== scOn) { scOn = sc; $('#scBanner').hidden = !sc; if (sc) SFX.sc(); SFX.engineRev(sc ? 0.1 : 0.7); tick(sc ? `🟨 Lap ${lap}: Safety car deployed` : `🟢 Lap ${lap}: Green flag, racing resumes`); }
        for (const r of dead) if (!dnfSeen.has(r.e.driver)) { dnfSeen.add(r.e.driver); if (r.e.team === 'YOU' || r.e.dnf === 'Crash' || r.e.dnf === 'Collision') SFX.crash(); tick(`${r.e.team === 'YOU' ? '🔴' : '⚠️'} Lap ${lap}: ${esc(surname(r.e.name))} retires (${r.e.dnf})`, r.e.team === 'YOU'); }
        if (now - lastTxt > 110 || t === 1) {
          lastTxt = now;
          const rows = live.map((r, i) => {
            const was = prevPos[r.e.driver];
            if (t > 0.04 && was != null && r.e.team === 'YOU' && i < was && !live.some(x => x.inPit) && now - (told[r.e.driver] || 0) > 1800 / Math.max(0.3, SPEEDS[speed]) && (told[r.e.driver] = now) && (SFX.pass(), 1)) tick(`⚡ Lap ${lap}: ${esc(surname(r.e.name))} uses Overtake Mode, up to P${i + 1}`, true);
            if (t > 0.04 && i === 0 && was != null && was !== 0) tick(`🏁 Lap ${lap}: ${esc(surname(r.e.name))} takes the lead`, r.e.team === 'YOU');
            prevPos[r.e.driver] = i;
            if (r.inPit && r.e.team === 'YOU' && !pitTold.has(r.e.driver)) { pitTold.add(r.e.driver); SFX.pit(); tick(`🔧 Lap ${lap}: ${esc(surname(r.e.name))} pits for ${TYRE[r.e.end][0]}s${r.e.note ? ' — slow stop!' : ''}`, true); }
            return { driver: r.e.driver, gap: i === 0 ? (t === 1 ? 'WINNER' : 'LEADER') : r.inPit ? 'PIT' : '+' + (r.g - leadG).toFixed(1), tyre: sprint ? r.e.start : r.pitted ? r.e.end : r.e.start, pit: r.inPit, fl: t === 1 && r.e.driver === sess.fastest, ovt: i > 0 && !sc && r.g - live[i - 1].g < 1 && t > 0.05, flash: !live.some(x => x.inPit) };
          });
          dead.forEach(r => rows.push({ driver: r.e.driver, gap: 'OUT', out: true }));
          updateTower(rows);
        }
        if (t < 1) anim.raf = requestAnimationFrame(frame); else { SFX.engineStop(); resolve(); }
      };
      anim.raf = requestAnimationFrame(frame);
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
    updateTower(sess.order.map(e => ({ driver: e.driver, gap: e.dnf ? 'OUT' : e.pts ? '+' + e.pts : '', tyre: e.dnf ? null : e.end || e.start, out: !!e.dnf, fl: e.driver === sess.fastest })));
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
    $('#podiumOv').innerHTML = `<div class="pod">${ord.map(e => `<div class="step s${e.pos}${e.team === 'YOU' ? ' mine' : ''}" style="--tc:${colorOf(e.team)}">
      ${helmet(colorOf(e.team))}<b>${esc(surname(e.name))}</b><small>${esc(nameOf(e.team))}</small><div class="block-s"><span>${e.pos}</span></div></div>`).join('')}</div><button class="pod-x" aria-label="Show the track">✕</button>`;
    $('#podiumOv').hidden = false;
    champagne($('#podiumOv'));
    if (top.some(e => e.team === 'YOU')) { celebrate($('#podiumOv'), 70); SFX.fanfare(); } else SFX.cheer();
  }
  $('#podiumOv').addEventListener('click', e => { if (e.target.closest('.pod-x')) $('#podiumOv').hidden = true; });

  async function runWeekend() {
    if (playing || !S || nextIdx() >= D.races.length) return;
    playing = true; $('#nextBtn').disabled = true; $('#nextBtn').textContent = 'Race weekend in progress…';
    const my = gen, stale = () => my !== gen;
    const R = E.runRound(S, strat), race = R.race;
    $('#weekend').innerHTML = `<div class="wk-run"><span class="live-dot"></span>Live · Strategy: <b>${STRAT_INFO[strat][0]}</b></div>`;
    drawTrack(race, R.main.wet);
    placeCars(null);
    ['#flagOv', '#podiumOv', '#scBanner'].forEach(s => { $(s).hidden = true; });
    $('#ticker').innerHTML = '';
    const instant = speed === 3 || calm.matches;
    if (R.sprint) {
      tick('🏎️ Sprint race: ' + Math.round(race.laps / 3) + ' laps, points for the top 8');
      if (!instant) { await lightsOut(); if (stale()) return; await playSession(R.sprint, race, true, 6500 * SPEEDS[speed]); if (stale()) return; await chequered(); if (stale()) return; }
      const sw = R.sprint.order[0];
      finalTower(R.sprint, 'Sprint result');
      tick(`🏁 Sprint won by ${esc(surname(sw.name))}`, sw.team === 'YOU');
      await wait(instant ? 0 : 1600); if (stale()) return;
    }
    bcTop(race, 'QUALIFYING', R.main.wet ? '<span class="bc-tag wet">WET</span>' : '');
    $('#towerHead').textContent = 'Qualifying';
    renderTowerStatic(R.main.grid.map(id => R.main.order.find(e => e.driver === id)), R.main.grid.map((_, i) => i === 0 ? 'POLE' : i < 10 ? 'Q3' : i < 16 ? 'Q2' : 'Q1'));
    const pole = R.main.order.find(e => e.driver === R.main.grid[0]);
    tick(`⏱️ Pole position: ${esc(surname(pole.name))} (${esc(nameOf(pole.team))})`, pole.team === 'YOU');
    tick(`Your grid: ${R.main.grid.map((id, i) => [id, i + 1]).filter(([id]) => R.main.order.find(e => e.driver === id).team === 'YOU').map(([id, p]) => code(id) + ' P' + p).join(' · ')}`, true);
    if (R.main.wet) tick('🌧️ Rain! Everyone starts on intermediates');
    await wait(instant ? 0 : 2000); if (stale()) return;
    if (!instant) { await lightsOut(); if (stale()) return; await playSession(R.main, race, false, 15000 * SPEEDS[speed]); if (stale()) return; await chequered(); if (stale()) return; }
    finalTower(R.main, 'Race result');
    const mine = R.main.order.filter(e => e.team === 'YOU');
    const got = mine.reduce((s, e) => s + e.pts, 0) + (R.sprint ? R.sprint.order.filter(e => e.team === 'YOU').reduce((s, e) => s + e.pts, 0) : 0);
    const fl = R.main.order.find(e => e.driver === R.main.fastest);
    if (fl) tick(`🟣 Fastest lap: ${esc(surname(fl.name))}`, fl.team === 'YOU');
    tick(`<b>${esc(nameOf('YOU'))}: ${mine.map(e => `${code(e.driver)} ${e.pos ? 'P' + e.pos : 'DNF'}`).join(' · ')} · +${got} pts</b>`, true);
    if (!instant) podium(R.main);
    renderStandings(nextIdx() - 1);
    renderDots();
    playing = false;
    $('#weekend').innerHTML = weekendSummary(R, got);
    if (nextIdx() >= D.races.length) { $('#nextBtn').textContent = 'See the final standings'; $('#nextBtn').disabled = false; if (auto) { await wait(2200); if (!stale()) finish(); } return; }
    $('#nextBtn').textContent = `Next: ${D.races[nextIdx()].flag} ${D.races[nextIdx()].name}`;
    $('#nextBtn').disabled = false;
    if (auto) { await wait(2600); if (auto && !stale()) { preRace(); await wait(700); if (auto && !stale()) runWeekend(); } }
  }
  function weekendSummary(R, got) {
    const pos = R.teams.findIndex(t => t.id === 'YOU') + 1;
    const lead = R.teams[0];
    const gap = pos === 1 ? `${lead.pts - R.teams[1].pts} pts clear` : `${lead.pts - R.teams[pos - 1].pts} pts behind ${esc(nameOf(lead.id))}`;
    return `<div class="wk-sum"><div><small>This weekend</small><b>+${got} pts</b></div><div><small>Constructors</small><b>P${pos}</b></div><div><small>Title fight</small><b>${gap}</b></div><div><small>Rounds left</small><b>${D.races.length - nextIdx()}</b></div></div>`;
  }

  let prevTeamPos = {};
  function renderStandings(idx) {
    const st = idx == null ? { teams: S.teams.map(t => ({ id: t.id, pts: 0 })), drivers: [] } : S.rounds[idx];
    $('#teamStand').innerHTML = st.teams.map((t, i) => {
      const was = prevTeamPos[t.id], mv = idx == null || was == null ? '' : was > i ? '<em class="up">▲</em>' : was < i ? '<em class="down">▼</em>' : '';
      return `<li class="${t.id === 'YOU' ? 'mine' : ''}" style="--tc:${colorOf(t.id)}"><span class="p">${i + 1}</span><span class="n">${esc(nameOf(t.id))}</span>${mv}<span class="pts">${t.pts}</span></li>`;
    }).join('');
    prevTeamPos = Object.fromEntries(st.teams.map((t, i) => [t.id, i]));
    const ds = S.dStats;
    $('#driverStand').innerHTML = st.drivers.slice(0, 10).map((d, i) => `<li class="${ds[d.id]?.team === 'YOU' ? 'mine' : ''}" style="--tc:${colorOf(ds[d.id]?.team)}"><span class="p">${i + 1}</span><span class="n">${esc(surname(ds[d.id]?.name || d.id))}</span><span class="pts">${d.pts}</span></li>`).join('')
      || '<li class="empty">Standings appear after round 1</li>';
  }
  // Champagne spray from the top step.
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

  $('#nextBtn').onclick = () => {
    if (playing) return;
    if (nextIdx() >= D.races.length) return finish();
    if ($('#nextBtn').textContent.startsWith('Next')) { preRace(); return; }
    runWeekend();
  };
  $('#autoBtn').onclick = () => {
    auto = !auto;
    $('#autoBtn').classList.toggle('on', auto); $('#autoBtn').textContent = auto ? 'Pause' : 'Auto-play';
    if (auto && !playing) { if (nextIdx() >= D.races.length) finish(); else { if ($('#nextBtn').textContent.startsWith('Next')) preRace(); runWeekend(); } }
  };
  $('#speedBtn').onclick = () => { speed = speed % 3 + 1; $('#speedVal').textContent = ({ 1: '1×', 2: '2×', 3: 'Instant' })[speed]; save(); };
  $('#skipBtn').onclick = () => finish();
  $('#startBtn').onclick = () => {
    SFX.unlock(); SFX.rev();
    const c = $('#carSvg');
    if (calm.matches) return startSeason();
    c.querySelectorAll('.wheel').forEach(w => w.classList.add('spin'));
    c.classList.remove('drive-in'); c.classList.add('drive-out');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => { c.classList.remove('drive-out'); startSeason(); track('season_start', { pu: build.pu, drivers: build.drivers.join(',') }); }, 900);
  };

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
    auto = false; gen++; clearTimers(); playing = false;
    while (S.rounds.length < D.races.length) E.runRound(S, strat);
    const fin = S.final;
    const pos = fin.teams.findIndex(t => t.id === 'YOU') + 1;
    const pts = fin.teams[pos - 1].pts;
    const st = S.tStats.YOU;
    const drv = build.drivers.map(id => ({ id, name: E.byDriver[id].name, pos: fin.drivers.findIndex(d => d.id === id) + 1, pts: fin.drivers.find(d => d.id === id).pts, wins: S.dStats[id].wins }));
    const [title, line] = verdict(pos);
    const champ = fin.drivers[0];
    const dChamp = build.drivers.includes(champ.id);
    F = { pos, pts, st, drv, title, dChamp };
    show('results');
    $('#finalBox').style.setProperty('--tc', build.color);
    $('#finalBox').innerHTML = `
      <div class="final-pos">${pos === 1 ? trophy() : `<span>P${pos}</span>`}<small>Constructors</small></div>
      <div class="final-main">
        <h1>${esc(title)}</h1>
        <p class="lead">${esc(nameOf('YOU'))} ${pos === 1 ? 'win' : 'finish P' + pos + ' in'} the 2027 Constructors' Championship with ${pts} points. ${dChamp ? `<b>${esc(E.byDriver[champ.id].name)} is World Champion!</b>` : esc(line)}</p>
        <div class="stats"><div><b>${st.wins}</b><span>Wins</span></div><div><b>${st.podiums}</b><span>Podiums</span></div><div><b>${st.poles}</b><span>Poles</span></div><div><b>${st.dnfs}</b><span>Retirements</span></div></div>
        <div class="final-drivers">${drv.map(d => `<div>${helmet(build.color)}<span><b>${esc(d.name)}</b><span>P${d.pos} in the drivers' standings · ${d.pts} pts${d.wins ? ' · ' + d.wins + ' win' + (d.wins > 1 ? 's' : '') : ''}</span></span></div>`).join('')}</div>
      </div>`;
    $('#finalTeams').innerHTML = fin.teams.map((t, i) => `<li class="${t.id === 'YOU' ? 'mine' : ''}" style="--tc:${colorOf(t.id)}"><span class="p">${i + 1}</span><span class="n">${esc(nameOf(t.id))}</span><span class="w">${S.tStats[t.id].wins} W</span><span class="pts">${t.pts}</span></li>`).join('');
    $('#finalDrivers').innerHTML = fin.drivers.map((d, i) => { const s = S.dStats[d.id]; return `<li class="${s.team === 'YOU' ? 'mine' : ''}" style="--tc:${colorOf(s.team)}"><span class="p">${i + 1}</span><span class="n">${esc(s.name)}</span><span class="w">${s.wins} W</span><span class="pts">${d.pts}</span></li>`; }).join('');
    drawChart();
    drawCard();
    if (pos === 1) { setTimeout(() => celebrate($('#finalBox'), 100), 200); SFX.fanfare(); setTimeout(() => SFX.cheer(), 500); } else if (pos <= 3) SFX.cheer();
    track('season_complete', { position: pos, points: pts, wins: st.wins });
    countUp();
    fillAds();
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
    if (!top.includes('YOU')) top.push('YOU');
    const max = S.final.teams[0].pts || 1;
    const L = 46, B = 286, T = 16, Rr = 884;
    const x = i => L + (Rr - L) * (i / (D.races.length - 1));
    const y = v => B - (B - T) * (v / max);
    const series = top.slice().reverse().map(id => {
      const pts = S.rounds.map(R => R.teams.find(t => t.id === id).pts);
      return `<path d="${pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${colorOf(id)}" stroke-width="${id === 'YOU' ? 4.5 : 2.5}" ${id === 'YOU' ? '' : 'opacity=".8"'} stroke-linejoin="round"/>
        <circle cx="${x(pts.length - 1)}" cy="${y(pts[pts.length - 1])}" r="${id === 'YOU' ? 6 : 4}" fill="${colorOf(id)}"/>`;
    }).join('');
    const grid = [0, 0.25, 0.5, 0.75, 1].map(k => `<line x1="${L}" x2="${Rr}" y1="${y(max * k)}" y2="${y(max * k)}" stroke="rgba(255,255,255,.08)"/><text x="${L - 8}" y="${y(max * k) + 4}" text-anchor="end" class="ax">${Math.round(max * k)}</text>`).join('');
    const xl = D.races.map((r, i) => i % 3 === 0 || i === D.races.length - 1 ? `<text x="${x(i)}" y="${B + 24}" text-anchor="middle" class="ax">${r.flag}</text>` : '').join('');
    $('#ptsChart').innerHTML = grid + xl + series;
    $('#chartLegend').innerHTML = top.map(id => `<span style="--tc:${colorOf(id)}" class="${id === 'YOU' ? 'mine' : ''}"><i></i>${esc(nameOf(id))}</span>`).join('');
  }
  $('#againBtn').onclick = () => startSeason();
  $('#rebuildBtn').onclick = () => { show('build'); renderBuild(); driveIn(); fillAds(); };
  $('#homeLink').onclick = e => { e.preventDefault(); auto = false; gen++; clearTimers(); playing = false; show('build'); renderBuild(); };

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
    const font = (w, s) => `${w} ${s}px "Titillium Web", "Segoe UI", system-ui, sans-serif`;
    x.fillStyle = '#fff'; x.font = font(700, 32); x.fillText('F1 TEAM BUILDER · 2027 SEASON', 70, 90);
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
  const shareText = () => !F ? 'Build your own F1 team for the 2027 season:' : `My ${build.name || 'F1 team'} finished P${F.pos} in the 2027 F1 season with ${F.pts} points and ${F.st.wins} wins. Build your car and beat me:`;
  const blob = () => new Promise(r => $('#card').toBlob(r, 'image/png'));
  async function download() {
    const b = await blob();
    try { if (window.claude?.use) { await window.claude.use('downloads').save({ name: 'my-f1-2027-season.png', data: b }); return; } } catch {}
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-f1-2027-season.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  $('#dlBtn').onclick = download;
  $('#shareBtn').onclick = async () => {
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

  show('build'); renderBuild(); renderCalendar(); renderMute(); intent(); driveIn(); fillAds();
})();
