// Tracks: a closed centre line, a height profile with jumps, and one height function that
// both the physics and the 3D scene use. No page or 3D code in here.
export const EDGE = 7.2;      // half width of the raked track, metres
export const RIBBON = 13;     // half width of the ground that is shaped around the track

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z, s = 1) {
  const xi = Math.floor(x), zi = Math.floor(z), u = smooth(0, 1, x - xi), v = smooth(0, 1, z - zi);
  return lerp(lerp(hash(xi, zi, s), hash(xi + 1, zi, s), u), lerp(hash(xi, zi + 1, s), hash(xi + 1, zi + 1, s), u), v) * 2 - 1;
}

// Jumps, as height against distance from the start of the feature. Each returns 0 at both ends.
const rampUp = (t) => t * t * (1.45 - 0.45 * t);          // gets steeper towards the lip
const rampDown = (t) => 1 - smooth(0, 1, t);
export const FEATURES = {
  table: { len: 38, name: 'Tabletop', h: (x) => (x < 10 ? 2.5 * rampUp(x / 10) : x < 24 ? 2.5 : 2.5 * rampDown((x - 24) / 14)) },
  double: { len: 42, name: 'Double', h: (x) => (x < 9 ? 2.4 * rampUp(x / 9) : x < 13 ? 2.4 * rampDown((x - 9) / 4) : x < 21 ? 0 : x < 27 ? 2.3 * smooth(21, 27, x) : 2.3 * rampDown((x - 27) / 15)) },
  big: { len: 56, name: 'Big one', h: (x) => (x < 14 ? 4 * rampUp(x / 14) : x < 33 ? 4 - 0.5 * smooth(14, 33, x) : 3.5 * rampDown((x - 33) / 23)) },
  step: { len: 48, name: 'Step-up', h: (x) => (x < 9 ? 2 * rampUp(x / 9) : x < 13 ? 2 - 1.2 * smooth(9, 13, x) : x < 22 ? 0.8 + 2.4 * smooth(15, 22, x) : x < 30 ? 3.2 : 3.2 * rampDown((x - 30) / 18)) },
  whoops: { len: 48, name: 'Whoops', h: (x) => 0.24 * (1 - Math.cos((x / 6) * 2 * Math.PI)) },
  kicker: { len: 22, name: 'Kicker', h: (x) => (x < 8 ? 1.7 * rampUp(x / 8) : x < 11 ? 1.7 : 1.7 * rampDown((x - 11) / 11)) },
  crest: { len: 64, name: 'Crest', h: (x) => 1.75 * (1 - Math.cos((x / 64) * 2 * Math.PI)) },
  rollers: { len: 42, name: 'Rollers', h: (x) => 0.55 * (1 - Math.cos((x / 14) * 2 * Math.PI)) },
};

export const TRACKS = [
  // roads: wider bends, live traffic, crash barriers on both sides
  { id: 'saltline', road: true, scale: 2.3, name: 'Saltline Highway', about: 'Long desert straights, flat out', seed: 61, hill: 9, wave: 260, theme: 'desert', look: 'dusk',
    line: [[-150, -50], [-60, -70], [50, -62], [140, -78], [196, -40], [176, 26], [100, 30], [52, 66], [70, 122], [10, 150], [-70, 118], [-96, 58], [-150, 62], [-200, 20]], jumps: ['crest'] },
  { id: 'timber', road: true, scale: 2.0, name: 'Timber Pass', about: 'Blind bends and big crests in the pines', seed: 83, hill: 20, wave: 230, theme: 'forest',
    line: [[-130, -80], [-60, -104], [0, -70], [66, -92], [140, -74], [150, -10], [96, 16], [120, 70], [84, 122], [20, 106], [4, 46], [-46, 26], [-60, 88], [-120, 116], [-168, 70], [-140, 10], [-172, -40]], jumps: ['crest'] },
  { id: 'docks', road: true, scale: 2.0, name: 'Neon Docks', about: 'Night city, heavy traffic, more patrols', seed: 97, hill: 0, wave: 200, theme: 'city',
    line: [[-140, -90], [-40, -92], [60, -90], [130, -84], [146, -30], [92, -10], [20, -14], [-8, 22], [30, 56], [110, 50], [150, 92], [110, 134], [10, 130], [-70, 134], [-96, 80], [-150, 56], [-170, -20]], jumps: ['crest'] },
  { id: 'gulch', name: 'Copper Gulch', about: 'Fast desert flat-out, with one huge jump', seed: 11, hill: 5, wave: 90, theme: 'desert',
    line: [[-150, -62], [-60, -80], [40, -74], [125, -82], [172, -48], [150, -4], [92, -14], [46, 16], [84, 56], [150, 58], [170, 102], [110, 132], [24, 112], [-18, 58], [-66, 24], [-100, 66], [-92, 118], [-144, 142], [-190, 92], [-196, 0]],
    jumps: ['table', 'big', 'double', 'whoops', 'table', 'step', 'rollers', 'double'] },
  { id: 'pines', name: 'Pinewater', about: 'Rolling loam through tall trees', seed: 29, hill: 11, wave: 120, theme: 'forest',
    line: [[-120, -90], [-30, -98], [30, -62], [92, -88], [152, -70], [158, -16], [98, 2], [70, 46], [122, 82], [96, 132], [20, 128], [0, 74], [14, 14], [-38, -14], [-74, 30], [-54, 88], [-96, 128], [-150, 96], [-140, 32], [-168, -30]],
    jumps: ['double', 'rollers', 'table', 'step', 'whoops', 'double', 'table'] },
  { id: 'nightjar', name: 'Nightjar Arena', about: 'Tight and jumpy, under the lights', seed: 47, hill: 0, wave: 100, theme: 'arena',
    line: [[-105, -66], [-50, -68], [10, -68], [70, -68], [104, -62], [118, -46], [104, -30], [70, -26], [10, -26], [-40, -26], [-62, -18], [-68, -2], [-58, 14], [-30, 20], [30, 20], [84, 20], [108, 30], [114, 46], [102, 62], [70, 68], [10, 68], [-60, 68], [-105, 64], [-124, 40], [-126, 0], [-124, -44]],
    jumps: ['table', 'double', 'whoops', 'double', 'step', 'table', 'rollers'] },
];

function gauss(src, sigma) {
  const n = src.length, r = Math.ceil(sigma * 2.5), w = [], out = new Float64Array(n); let sum = 0;
  for (let j = -r; j <= r; j++) { const g = Math.exp((-j * j) / (2 * sigma * sigma)); w.push(g); sum += g; }
  for (let i = 0; i < n; i++) { let v = 0; for (let j = -r; j <= r; j++) v += src[(i + j + n * 4) % n] * w[j + r]; out[i] = v / sum; }
  return out;
}
// even 1 m spacing around a closed line
function resample(p, step = 1) {
  const n = p.length, at = [0]; for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; at.push(at[i] + Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); }
  const L = at[n], m = Math.round(L / step), out = []; let j = 0;
  for (let i = 0; i < m; i++) { const s = (i / m) * L; while (at[j + 1] < s) j++; const t = (s - at[j]) / (at[j + 1] - at[j]), a = p[j], b = p[(j + 1) % n]; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); }
  return out;
}

export function buildTrack(def) {
  // Catmull-Rom through the points, then relaxed so no corner is too tight to ride
  const road = !!def.road, sc = def.scale || 1, ease = road ? 15 : 8, gap = road ? 210 : 12, lead = road ? 160 : 60;
  let pts = []; const c = def.line.map(([x, z]) => [x * sc, z * sc]), m = c.length;
  for (let i = 0; i < m; i++) { const [p0, p1, p2, p3] = [c[(i + m - 1) % m], c[i], c[(i + 1) % m], c[(i + 2) % m]];
    for (let k = 0; k < 20; k++) { const t = k / 20, f = (a, b, d, e) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]); } }
  pts = resample(pts); const gx = gauss(pts.map((p) => p[0]), ease), gz = gauss(pts.map((p) => p[1]), ease);
  pts = resample(Array.from(gx, (x, i) => [x, gz[i]]));
  const n = pts.length, cx = new Float64Array(n), cz = new Float64Array(n), tx = new Float64Array(n), tz = new Float64Array(n), kr = new Float64Array(n);
  const tangent = () => { for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n, dx = cx[b] - cx[a], dz = cz[b] - cz[a], l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l; }
    for (let i = 0; i < n; i++) { const a = (i + n - 2) % n, b = (i + 2) % n; kr[i] = -Math.asin(clamp(tz[a] * tx[b] - tx[a] * tz[b], -1, 1)) / 4; } };
  pts.forEach((p, i) => { cx[i] = p[0]; cz[i] = p[1]; }); tangent();
  // the start goes on the longest straight
  const straights = () => { const flat = Array.from(gauss(kr, 3), (k) => Math.abs(k) < 1 / 62), runs = []; let first = flat.indexOf(false); if (first < 0) first = 0;
    for (let i = 0, len = 0; i <= n; i++) { if (i < n && flat[(first + i) % n]) len++; else { if (len > 24) runs.push({ at: (first + i - len) % n, len }); len = 0; } } return runs; };
  const longest = straights().sort((a, b) => b.len - a.len)[0], shift = (longest.at + 22) % n;
  pts = pts.map((_, i) => pts[(i + shift) % n]); pts.forEach((p, i) => { cx[i] = p[0]; cz[i] = p[1]; }); tangent();
  const k = gauss(kr, 4), berm = gauss(Array.from(k, (v) => Math.min(2, Math.max(0, Math.abs(v) - 0.012) * (road ? 0 : 48))), 4);

  const ground = (x, z) => def.hill * (noise(x / def.wave, z / def.wave, def.seed) + 0.35 * noise(x / 38, z / 38, def.seed + 5));
  const base = gauss(Array.from(cx, (x, i) => ground(x, cz[i])), road ? 28 : 13);

  // drop the jumps onto the straights in order, leaving room to line up
  const feats = [], jump = new Float64Array(n); let next = 0;
  const runs = straights().flatMap((r) => (r.at + r.len > n ? [{ at: 0, len: r.at + r.len - n }, { at: r.at, len: n - r.at }] : [r])).sort((a, b) => a.at - b.at);
  for (const r of runs) {
    let at = Math.max(lead, r.at + 3); const end = Math.min(r.at + r.len, n - 16);
    for (let guard = 0; guard < 6; guard++) {
      let pick = -1; for (let q = 0; q < def.jumps.length; q++) { const name = def.jumps[(next + q) % def.jumps.length]; if (at + FEATURES[name].len <= end + 5) { pick = (next + q) % def.jumps.length; break; } }
      const small = pick < 0; if (small && (road || at + 22 > end + 5)) break;
      const kind = small ? 'kicker' : def.jumps[pick], f = FEATURES[kind]; feats.push({ kind, s: at, len: f.len, name: f.name });
      for (let i = 0; i < f.len; i++) jump[(at + i) % n] = Math.max(0, f.h(i)); at += f.len + gap; if (!small) next = pick + 1;
    }
  }
  feats.sort((a, b) => a.s - b.s);
  const at = (arr, s) => { const i = Math.floor(s), t = s - i; return arr[((i % n) + n) % n] * (1 - t) + arr[(((i + 1) % n) + n) % n] * t; };
  const jumpAt = (s) => { s = ((s % n) + n) % n; for (const f of feats) if (s >= f.s && s <= f.s + f.len) return Math.max(0, FEATURES[f.kind].h(s - f.s)); return 0; };

  /** Nearest place on the centre line: s metres along it, d metres to the right of it. */
  function near(x, z, hint, out = {}) {
    let bi = 0, bd = Infinity;
    if (hint == null) { for (let i = 0; i < n; i++) { const q = (x - cx[i]) ** 2 + (z - cz[i]) ** 2; if (q < bd) { bd = q; bi = i; } } }
    else { const h = Math.round(hint); for (let j = -7; j <= 7; j++) { const i = (((h + j) % n) + n) % n, q = (x - cx[i]) ** 2 + (z - cz[i]) ** 2; if (q < bd) { bd = q; bi = i; } } }
    let s = bi, d = 0;
    for (let it = 0; it < 3; it++) { const px = x - at(cx, s), pz = z - at(cz, s), ux = at(tx, s), uz = at(tz, s); d = px * -uz + pz * ux; const f = (px * ux + pz * uz) / Math.max(0.3, 1 - d * at(k, s)); s += clamp(f, -2, 2); }
    out.s = ((s % n) + n) % n; out.d = d; return out;
  }
  /** Ground height at a place already found with near(). */
  function heightAt(s, d, x, z) {
    const ad = Math.abs(d), g = ground(x, z), out = smooth(8.6, RIBBON - 0.2, ad); if (out >= 1) return g;
    let h = at(base, s) + jumpAt(s) * (1 - smooth(EDGE + 0.4, 10.6, ad)) + (road ? 0 : 0.22 * smooth(5.8, 7.2, ad));
    if (d * at(k, s) < 0) h += at(berm, s) * smooth(2, 7.4, ad);
    return h + (g - h) * out;
  }
  const tmp = {}, height = (x, z, hint) => { near(x, z, hint, tmp); return heightAt(tmp.s, tmp.d, x, z); };
  const place = (s, d = 0) => { const x = at(cx, s) - at(tz, s) * d, z = at(cz, s) + at(tx, s) * d; return { x, z, a: Math.atan2(at(tx, s), at(tz, s)), y: heightAt(((s % n) + n) % n, d, x, z) }; };
  return { ...def, n, length: n, cx, cz, tx, tz, k, berm, feats, ground, near, height, heightAt, place, jumpAt, curve: (s) => at(k, s) };
}
