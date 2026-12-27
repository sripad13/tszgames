// What people hide behind, worked out from where the rules put them. No 3D code, so the lines of sight can be tested.
import { STAGES } from './rules.js';
/** Solid boxes for a stage: { kind: 'low'|'tall'|'plinth'|'deck', x, y, z, a, w, h, d }. a turns the box to face the camera; w is across, d is along. */
export function covers(stage) {
  const S = STAGES[stage], out = []; let n = 0;
  S.stops.forEach((s, i) => { const [cx, , cz] = s.cam, put = (x, z, y, side) => { const hx = x - (side || 0), a = Math.atan2(cx - hx, cz - z), k = side ? 0.75 : 0.8, o = { kind: side ? 'tall' : 'low', i, n: n++, x: hx + Math.sin(a) * k, z: z + Math.cos(a) * k, y: y || 0, a, w: side ? 1.5 : 1.75, h: side ? 2.7 : y > 2 ? 0.8 : 1.06, d: side ? 0.7 : 0.72 }; if (!out.some((q) => Math.abs(q.y - o.y) < 0.5 && Math.hypot(q.x - o.x, q.z - o.z) < 1.1 && q.kind === o.kind)) out.push(o); };
    for (const [kind, x, z, , o = {}] of s.who) { if (kind === 'civ') continue; if (o.spots) for (const [a, b, c] of o.spots) put(a, b, c || 0); else put(x, z, o.y, o.side); if (o.y && !o.spots) out.push({ kind: 'deck', i, n: n++, x, z, y: 0, a: 0, w: 3, h: o.y, d: 2.6, face: Math.sign(x) }); if (o.spots) for (const [a, b, c] of o.spots) if (c > 1.2 && !out.some((q) => q.kind === 'deck' && Math.hypot(q.x - a, q.z - b) < 1)) out.push({ kind: 'deck', i, n: n++, x: a, z: b, y: 0, a: 0, w: 3, h: c, d: 2.6, face: 0 }); else if (c && c <= 1.2) out.push({ kind: 'deck', i, n: n++, x: a, z: b, y: 0, a: 0, w: 5, h: c, d: 3, face: 0 }); }
    if (s.gift) out.push({ kind: 'plinth', i, n: n++, x: s.gift[1], z: s.gift[3], y: 0, a: 0, w: 0.9, h: s.gift[2] - 0.12, d: 0.9 }); });
  return out;
}
/** Does the line from p to q pass through the box? */
export function blocks(b, p, q) { const s = Math.sin(b.a), c = Math.cos(b.a), T = ([x, y, z]) => [(x - b.x) * c - (z - b.z) * s, y - b.y, (x - b.x) * s + (z - b.z) * c], P = T(p), Q = T(q), lo = [-b.w / 2, 0, -b.d / 2], hi = [b.w / 2, b.h, b.d / 2]; let t0 = 0, t1 = 1; for (let i = 0; i < 3; i++) { const d = Q[i] - P[i]; if (Math.abs(d) < 1e-9) { if (P[i] < lo[i] || P[i] > hi[i]) return false; continue; } let a = (lo[i] - P[i]) / d, e = (hi[i] - P[i]) / d; if (a > e) [a, e] = [e, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, e); if (t0 > t1) return false; } return true; }
