// The view from above: the ball starts on the goal line and is moved further back with every answer, 1 metre a point.
window.SCENE = (() => {
  const MARKS = [[11, 'Penalty spot'], [52.5, 'Halfway line'], [105, 'The other goal line'], [132, 'Back row of the stand'], [190, 'Car park'], [244, 'The ring road'], [300, 'Back gardens'], [352, 'The Red Lion'], [398, 'Railway line'], [446, 'The canal'], [505, 'Allotments'], [575, 'Training ground'], [640, "Rivals' halfway line"], [692, "Rivals' goal"]];
  const rnd = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  function pitch(c, Y, X, m, a, len, fill, alt) {
    for (let i = 0; i * 7.5 < len; i++) { c.fillStyle = i % 2 ? fill : alt; c.fillRect(X(-34), Y(a + i * 7.5), 68 * m, Math.min(7.5, len - i * 7.5) * m + 0.6); }
    c.strokeStyle = '#ffffffd9'; c.lineWidth = Math.max(1.5, 0.28 * m); c.strokeRect(X(-34), Y(a), 68 * m, len * m);
    c.beginPath(); c.moveTo(X(-34), Y(a + len / 2)); c.lineTo(X(34), Y(a + len / 2)); c.stroke(); c.beginPath(); c.arc(X(0), Y(a + len / 2), 9.15 * m, 0, 7); c.stroke();
    for (const s of [0, 1]) {
      const y = (d) => Y(a + (s ? len - d : d)); const box = (w, d) => { c.beginPath(); c.moveTo(X(-w), y(0)); c.lineTo(X(-w), y(d)); c.lineTo(X(w), y(d)); c.lineTo(X(w), y(0)); c.stroke(); }; box(20.16, 16.5); box(9.16, 5.5);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(X(0), y(11), 0.4 * m, 0, 7); c.fill(); c.beginPath(); s ? c.arc(X(0), y(11), 9.15 * m, Math.PI * 1.205, Math.PI * 1.795) : c.arc(X(0), y(11), 9.15 * m, Math.PI * 0.205, Math.PI * 0.795); c.stroke();
      c.fillStyle = '#ffffff30'; c.fillRect(X(-3.66), Math.min(y(0), y(-2.4)), 7.32 * m, 2.4 * m); c.lineWidth *= 1.5; c.strokeRect(X(-3.66), Math.min(y(0), y(-2.4)), 7.32 * m, 2.4 * m); c.lineWidth /= 1.5;
    }
  }
  function draw(c, w, h, s) {
    const free = h - s.top, m = Math.min(5.2, Math.max(3.6, w / 96)), at = s.pos, base = s.top + free * (0.34 + 0.3 * Math.min(1, at / 40)), Y = (d) => base + (d - at) * m, X = (x) => w / 2 + x * m, W = w / m / 2 + 2;
    const lo = at - (base - s.top) / m - 30, hi = at + (h - base) / m + 30, band = (a, b, col) => { if (b > lo && a < hi) { c.fillStyle = col; c.fillRect(0, Y(a), w, (b - a) * m + 1); } }, near = (d, pad = 20) => d > lo - pad && d < hi + pad;
    c.fillStyle = '#2b3140'; c.fillRect(0, 0, w, h);
    band(-60, -6, '#1c2230'); band(-6, 111, '#1f7d43');
    for (let r = 0; r < 14; r++) for (const y of [-9 - r * 2, 113 + r * 1.7]) if (near(y)) for (let x = -Math.ceil(W); x < W; x += 1.8) { const q = rnd(r * 91 + x * 7 + (y > 0 ? 5 : 0)); c.fillStyle = q > 0.7 ? '#ff6a1f' : q > 0.4 ? '#e9edf5' : q > 0.2 ? '#3a4460' : '#ffd52e'; c.fillRect(X(x), Y(y), 0.95 * m, 0.95 * m); }
    if (near(50, 80)) pitch(c, Y, X, m, 0, 105, '#268c4c', '#2a9853');
    band(138, 143, '#12161f'); band(143, 236, '#474f60');
    for (let r = 0; r < 7; r++) { const y = 150 + r * 12; if (near(y)) for (let x = -Math.ceil(W / 3.2) * 3.2; x < W; x += 3.2) { c.fillStyle = '#ffffff55'; c.fillRect(X(x), Y(y), 0.25 * m, 5.4 * m); const q = rnd(r * 31 + x * 3); if (q > 0.25) { c.fillStyle = ['#d9413b', '#e7eaf0', '#2f6fd0', '#14181f', '#8d97a8', '#e2b23a'][Math.floor(q * 97) % 6]; c.beginPath(); c.roundRect(X(x + 0.7), Y(y + 0.5), 2 * m, 4.3 * m, 0.6 * m); c.fill(); c.fillStyle = '#0d1017aa'; c.fillRect(X(x + 0.95), Y(y + 1.5), 1.5 * m, 0.9 * m); } } }
    band(236, 239, '#8b93a3'); band(239, 251, '#2a2e38'); band(251, 254, '#8b93a3');
    if (near(245)) { for (let x = -Math.ceil(W); x < W; x += 6) { c.fillStyle = '#fff'; c.fillRect(X(x), Y(244.8), 3 * m, 0.35 * m); } const bx = ((s.now / 45) % (W * 2 + 24)) - W - 12; c.fillStyle = '#d9322c'; c.beginPath(); c.roundRect(X(bx), Y(240.4), 11 * m, 2.7 * m, 0.4 * m); c.fill(); c.fillStyle = '#fff8'; c.fillRect(X(bx + 1), Y(241.4), 9 * m, 0.7 * m); }
    band(254, 392, '#4f9a55');
    for (let r = 0; r < 4; r++) { const y = 262 + r * 21; if (near(y)) for (let x = -Math.ceil(W / 9) * 9; x < W; x += 9) { c.fillStyle = '#7b8b63'; c.fillRect(X(x), Y(y - 4), 0.3 * m, 17 * m); c.fillStyle = r % 2 ? '#a8503a' : '#8f4634'; c.fillRect(X(x + 0.8), Y(y), 7.4 * m, 7.5 * m); c.fillStyle = '#0002'; c.fillRect(X(x + 0.8), Y(y + 3.7), 7.4 * m, 3.8 * m); c.fillStyle = '#5c2e23'; c.fillRect(X(x + 5.8), Y(y + 3), 1.3 * m, 1.5 * m); if (rnd(x + r) > 0.6) { c.fillStyle = '#4cc3e8'; c.beginPath(); c.arc(X(x + 4.5), Y(y - 2), 1.4 * m, 0, 7); c.fill(); } } }
    if (near(352, 30)) { c.fillStyle = '#6d7480'; c.fillRect(0, Y(343), w, 28 * m); c.fillStyle = '#7d2f26'; c.fillRect(X(-13), Y(347), 26 * m, 12 * m); c.fillStyle = '#5e211a'; c.fillRect(X(-13), Y(353), 26 * m, 6 * m); for (let i = -2; i < 3; i++) { c.fillStyle = '#ffd52e'; c.beginPath(); c.arc(X(i * 5), Y(364), 1.5 * m, 0, 7); c.fill(); } }
    band(392, 404, '#6b6259'); if (near(398)) { for (let x = -Math.ceil(W); x < W; x += 1.6) { c.fillStyle = '#3e362f'; c.fillRect(X(x), Y(394), 0.6 * m, 3.4 * m); c.fillRect(X(x), Y(399), 0.6 * m, 3.4 * m); } c.fillStyle = '#d5dae2'; for (const y of [394.7, 396.4, 399.7, 401.4]) c.fillRect(0, Y(y), w, 0.3 * m); }
    band(404, 438, '#5aa35c'); band(438, 454, '#2f7fae'); if (near(446)) for (let i = 0; i < 9; i++) { c.fillStyle = '#ffffff30'; c.fillRect(((rnd(i) * w * 1.3 + s.now / 60) % (w + 40)) - 40, Y(440 + i * 1.5), 5 * m, 0.3 * m); }
    band(454, 476, '#5aa35c'); band(476, 536, '#6a8b4a');
    for (let r = 0; r < 5; r++) { const y = 478 + r * 11.5; if (near(y)) for (let x = -Math.ceil(W / 11) * 11; x < W; x += 11) { c.fillStyle = '#6b4a31'; c.fillRect(X(x), Y(y), 9.6 * m, 9.6 * m); for (let k = 0; k < 5; k++) { c.fillStyle = ['#7ec850', '#3f8f3a', '#d9a53a', '#b8437a'][Math.floor(rnd(x + r * 5 + k) * 4)]; c.fillRect(X(x + 0.7 + k * 1.75), Y(y + 0.8), 1 * m, 8 * m); } } }
    band(536, 588, '#3f9b54'); if (near(560)) { c.strokeStyle = '#fff9'; c.lineWidth = 0.25 * m; for (let x = -Math.ceil(W / 26) * 26; x < W; x += 26) { c.strokeRect(X(x), Y(545), 24 * m, 36 * m); c.beginPath(); c.moveTo(X(x), Y(563)); c.lineTo(X(x + 24), Y(563)); c.stroke(); for (let k = 0; k < 4; k++) { c.fillStyle = '#ff6a1f'; c.beginPath(); c.arc(X(x + 5 + k * 4.5), Y(553 + (k % 2) * 3), 0.6 * m, 0, 7); c.fill(); } } }
    band(588, 720, '#1f6f63'); if (near(640, 80)) pitch(c, Y, X, m, 588, 104.5, '#1f8a72', '#23957c'); band(696, 760, '#1c2230');
    // route and signs
    c.setLineDash([2, 9]); c.lineCap = 'round'; c.strokeStyle = '#ffd52e'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(0), Y(at)); c.stroke(); c.setLineDash([]);
    c.font = '600 15px Azetica, sans-serif'; c.textBaseline = 'middle';
    for (const [d, t] of MARKS) { const y = Y(d); if (y < s.top - 20 || y > h + 20) continue; const l = `${Math.round(d)} m  ${t}`, tw = c.measureText(l).width + 20, on = at >= d - 0.5; c.fillStyle = '#0d1017'; c.fillRect(0, y - 1, w, 2); c.fillStyle = on ? '#ffd52e' : '#0d1017'; c.beginPath(); c.moveTo(0, y - 14); c.lineTo(tw + 6, y - 14); c.lineTo(tw, y + 14); c.lineTo(0, y + 14); c.fill(); c.fillStyle = on ? '#0d1017' : '#fff'; c.fillText(l, 10, y + 1); }
    // ball
    const up = s.fly ? Math.sin(s.fly * Math.PI) : 0, r = 11 + up * 13, by = Y(at) - up * 26; c.fillStyle = '#0005'; c.beginPath(); c.ellipse(X(0) + up * 22, Y(at) + 6 + up * 10, 11, 6, 0, 0, 7); c.fill();
    c.save(); c.translate(X(0), by); c.rotate(at / 9); c.fillStyle = '#fff'; c.strokeStyle = '#0d1017'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#0d1017'; const pent = (x, y, q, o) => { c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(x + Math.cos(o + i * 1.2566) * q, y + Math.sin(o + i * 1.2566) * q); c.fill(); }; pent(0, 0, r * 0.38, -1.57); c.clip(); for (let i = 0; i < 5; i++) pent(Math.cos(-1.57 + i * 1.2566) * r * 0.98, Math.sin(-1.57 + i * 1.2566) * r * 0.98, r * 0.34, 1.57); c.restore();
  }
  return { draw };
})();
