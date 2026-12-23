// Draws the pitch, both teams, the ball and the yards at stake.
// Yards run 0 (your line) to 100 (their line). `across` runs 0 to 1 over the pitch.
(function (w) {
  const cv = document.getElementById('cv'), g = cv.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const YOU = '#ff6a1f', INK = '#0d1017';
  // Goalkeeper, four defenders, three midfielders, three forwards: [yards, across]
  const SHAPE = [[3, .5], [21, .16], [17, .38], [17, .62], [21, .84], [38, .27], [35, .5], [38, .73], [56, .2], [60, .5], [56, .8]];
  const view = { ball: 50, across: null, size: 1, stake: 0, net: 0, netSide: 0, spin: 0 };
  let W = 0, H = 0, flat = false, box, bits = [], tweens = [], raf = 0, turf = null;

  const lane = () => flat ? .93 : .035;
  function at(y, a) {
    return flat ? [box.l + y / 100 * (box.r - box.l), box.t + a * (box.b - box.t)]
      : [box.l + a * (box.r - box.l), box.b - y / 100 * (box.b - box.t)];
  }
  function size() {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (!r.width) return;
    W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    flat = matchMedia('(min-aspect-ratio:1/1) and (min-width:700px)').matches;
    box = flat ? { l: 34, r: W - 34, t: 12, b: H - 12 } : { l: 12, r: W - 12, t: 22, b: H - 22 };
    turf = document.createElement('canvas'); turf.width = cv.width; turf.height = cv.height;
    const t = turf.getContext('2d'); t.setTransform(d, 0, 0, d, 0, 0); ground(t);
    draw();
  }
  function rect(c, y1, a1, y2, a2) { const [p, q] = at(y1, a1), [r, s] = at(y2, a2); c.rect(Math.min(p, r), Math.min(q, s), Math.abs(r - p), Math.abs(s - q)); }
  function ground(c) {
    c.fillStyle = '#17693a'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 10; i += 2) { c.beginPath(); rect(c, i * 10, -.2, i * 10 + 10, 1.2); c.fillStyle = '#1c7843'; c.fill(); }
    const glow = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * .62);
    glow.addColorStop(0, '#b8ff9a24'); glow.addColorStop(1, '#03140a70'); c.fillStyle = glow; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#ffffffb0'; c.fillStyle = '#ffffffb0'; c.lineWidth = 2; c.beginPath();
    rect(c, 0, 0, 100, 1); rect(c, 0, .2, 16, .8); rect(c, 84, .2, 100, .8); rect(c, 0, .35, 6, .65); rect(c, 94, .35, 100, .65);
    let [a, b] = at(50, 0); c.moveTo(a, b); [a, b] = at(50, 1); c.lineTo(a, b);
    const [x, y] = at(50, .5), R = Math.min(W, H) * .15; c.moveTo(x + R, y); c.arc(x, y, R, 0, 7); c.stroke();
    for (const s of [[50, .5], [11, .5], [89, .5]]) { const p = at(...s); c.beginPath(); c.arc(p[0], p[1], 3, 0, 7); c.fill(); }
  }
  function goal(side) {
    const out = flat ? 26 : 17, y = side ? 100 : 0, [x1, y1] = at(y, .37), [x2, y2] = at(y, .63);
    const dir = (side ? 1 : -1) * (flat ? 1 : -1), bulge = view.netSide === side ? view.net * 12 : 0, n = 12;
    const live = Math.abs(view.stake) > 0 && (side ? view.ball + view.stake >= 100 : view.ball - view.stake <= 0);
    g.beginPath(); flat ? g.rect(Math.min(x1, x1 + dir * out), y1, out, y2 - y1) : g.rect(x1, Math.min(y1, y1 + dir * out), x2 - x1, out);
    g.fillStyle = live ? (side ? YOU : '#ffffff') : '#0d101766'; g.fill();
    g.strokeStyle = live && !side ? '#0d101770' : '#ffffff8c'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= n; i++) {
      const f = i / n, b = Math.sin(f * Math.PI) * bulge;
      if (flat) { const v = y1 + f * (y2 - y1); g.moveTo(x1, v); g.lineTo(x1 + dir * (out + b), v); }
      else { const v = x1 + f * (x2 - x1); g.moveTo(v, y1); g.lineTo(v, y1 + dir * (out + b)); }
    }
    for (let k = 1; k <= 3; k++) for (let i = 0; i <= n; i++) {
      const f = i / n, o = dir * k / 3 * (out + Math.sin(f * Math.PI) * bulge);
      const p = flat ? [x1 + o, y1 + f * (y2 - y1)] : [x1 + f * (x2 - x1), y1 + o];
      i ? g.lineTo(...p) : g.moveTo(...p);
    }
    g.stroke(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.beginPath();
    if (flat) { g.moveTo(x1 + dir * out, y1); g.lineTo(x1, y1); g.moveTo(x2, y2); g.lineTo(x1 + dir * out, y2); }
    else { g.moveTo(x1, y1 + dir * out); g.lineTo(x1, y1); g.moveTo(x2, y1); g.lineTo(x2, y1 + dir * out); }
    g.stroke();
  }
  function line(y, col, dash, wide) {
    g.beginPath(); g.moveTo(...at(y, 0)); g.lineTo(...at(y, 1)); g.setLineDash(dash || []); g.strokeStyle = col; g.lineWidth = wide; g.stroke(); g.setLineDash([]);
  }
  function tag(y, text, back, ink) {
    g.font = '600 13px Newzine, sans-serif';
    const w2 = g.measureText(text).width + 16; let [x, v] = at(y, flat ? .045 : 1);
    x = flat ? Math.max(4, Math.min(W - w2 - 4, x - w2 / 2)) : W - w2 - 6; if (!flat) { const [, m] = at(view.ball, 0); v = y > view.ball ? Math.min(v, m - 13) : Math.max(v, m + 13); }
    v = Math.max(14, Math.min(H - 14, v));
    g.beginPath(); g.moveTo(x + 4, v - 11); g.lineTo(x + w2, v - 11); g.lineTo(x + w2 - 4, v + 11); g.lineTo(x, v + 11); g.fillStyle = back; g.fill();
    g.fillStyle = ink; g.textBaseline = 'middle'; g.fillText(text, x + 8, v + 1);
  }
  function ball(x, y, r) {
    g.beginPath(); g.ellipse(x + r * .25, y + r * .55 * (view.size * 1.4), r, r * .7, 0, 0, 7); g.fillStyle = '#0006'; g.fill();
    g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); g.clip(); g.rotate(view.spin);
    g.fillStyle = INK; penta(0, 0, r * .4, -Math.PI / 2);
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 1.2566; penta(Math.cos(a) * r, Math.sin(a) * r, r * .36, a); g.beginPath(); g.moveTo(Math.cos(a) * r * .4, Math.sin(a) * r * .4); g.lineTo(Math.cos(a) * r * .7, Math.sin(a) * r * .7); g.stroke(); }
    g.restore();
  }
  function penta(x, y, r, a) { g.beginPath(); for (let i = 0; i < 5; i++) g.lineTo(x + Math.cos(a + i * 1.2566) * r, y + Math.sin(a + i * 1.2566) * r); g.fill(); }
  function team(side) {
    const r = Math.max(5, Math.min(W, H) * .014);
    SHAPE.forEach(([y, a], i) => {
      const push = (view.ball - 50) * (i ? .42 : .04), own = side ? 100 - y : y;
      const [x, v] = at(Math.max(2, Math.min(98, own + push)), (side ? 1 - a : a) + (side ? .035 : -.035) * (i ? 1 : 0));
      g.beginPath(); g.arc(x + 1.5, v + 2.5, r, 0, 7); g.fillStyle = '#0005'; g.fill();
      g.beginPath(); g.arc(x, v, r, 0, 7); g.fillStyle = side ? (i ? '#fff' : '#7fd3ff') : (i ? YOU : '#ffd52e'); g.fill();
      g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
    });
  }
  function draw() {
    if (!turf) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(turf, 0, 0); g.restore();
    const b = view.ball, s = view.stake;
    if (s > 0) {
      g.beginPath(); rect(g, b, 0, Math.min(100, b + s), 1); g.fillStyle = '#ff6a1f3d'; g.fill();
      g.beginPath(); rect(g, Math.max(0, b - s), 0, b, 1); g.fillStyle = '#ffffff2e'; g.fill();
    }
    goal(0); goal(1); team(1); team(0);
    if (view.across === null) line(b, '#ffd52e', null, 3);
    if (s > 0) {
      if (b + s < 100) line(b + s, YOU, [7, 6], 2);
      if (b - s > 0) line(b - s, '#fff', [7, 6], 2);
      tag(b + s, b + s >= 100 ? 'Win: goal!' : 'Win: +' + Math.round(s), YOU, INK);
      tag(b - s, b - s <= 0 ? 'Lose: concede' : 'Lose: -' + Math.round(s), '#fff', INK);
    }
    const [x, y] = at(b, view.across === null ? lane() : view.across);
    ball(view.across === null && !flat ? Math.max(18, x) : x, y, Math.max(11, Math.min(W, H) * .03) * view.size);
    for (const p of bits) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); g.restore(); }
  }
  let last = 0;
  function frame(t) {
    const dt = Math.min(.04, (t - (last || t)) / 1000); last = t; raf = 0;
    for (const q of tweens.slice()) {
      q.start = q.start || t; const f = Math.min(1, (t - q.start) / q.ms); q.step(f);
      if (f >= 1) { tweens.splice(tweens.indexOf(q), 1); q.done(); }
    }
    for (const p of bits) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.vx *= .99; p.r += p.vr * dt; }
    bits = bits.filter((p) => p.y < H + 20);
    draw(); if (tweens.length || bits.length) wake(); else last = 0;
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  function tween(ms, step) {
    if (still || document.hidden) { step(1); draw(); return Promise.resolve(); }
    return new Promise((done) => { tweens.push({ ms, step, done }); wake(); });
  }
  const ease = (f) => f < .5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2, out = (f) => 1 - Math.pow(1 - f, 3);

  w.Pitch = {
    size, view,
    set(ball) { tweens = []; bits = []; Object.assign(view, { ball, across: null, size: 1, stake: 0, net: 0 }); draw(); },
    stake(n) { const from = view.stake; return tween(260, (f) => { view.stake = from + (n - from) * out(f); }); },
    move(to) { const from = view.ball; view.stake = 0; return tween(300 + Math.abs(to - from) * 14, (f) => { view.ball = from + (to - from) * ease(f); view.spin = (view.ball - from) * .25; }); },
    async goal(side) {
      const from = view.ball, a = lane(), to = side === 0 ? 103 : -3; view.stake = 0;
      await tween(620, (f) => { const e = f * f * (3 - 2 * f); view.ball = from + (to - from) * e; view.across = a + (.5 - a) * Math.sin(e * Math.PI / 2); view.size = 1 + Math.sin(f * Math.PI) * 1.1; view.spin = f * 14; });
      view.netSide = side === 0 ? 1 : 0;
      tween(900, (f) => { view.net = Math.sin(f * 16) * (1 - f) + (1 - f); });
      if (!still) {
        const [x, y] = at(side === 0 ? 96 : 4, .5), cols = side === 0 ? [YOU, '#ffd52e', '#fff'] : ['#fff', '#7fd3ff', '#b4bccb'];
        for (let i = 0; i < 90; i++) { const q = Math.random() * 6.28, v = 120 + Math.random() * 520; bits.push({ x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v - 160, r: q, vr: Math.random() * 12 - 6, s: 6 + Math.random() * 7, c: cols[i % 3] }); }
        wake();
      }
    },
  };
  new ResizeObserver(size).observe(cv);
  if (document.fonts) document.fonts.ready.then(draw);
})(window);
