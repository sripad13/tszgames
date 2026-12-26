// Small shapes that everything else is built from.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (c) => new THREE.Color(c);
/* ───────── Little modelling kit ───────── */
export function tint(g, color) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); const c = C(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export const box = (w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return tint(g, c); };
export const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, det = 14) => { const g = new THREE.SphereGeometry(r, det, Math.ceil(det * 0.7)); g.scale(sx, sy, sz); g.translate(x, y, z); return tint(g, c); };
export function limb(a, b, r0, r1, c, seg = 9) { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, seg, 1); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return tint(g, c); }
export const tube = (pts, r, c, seg = 24) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 9), c);
// a curved plastic panel: a side outline (z,y) given some thickness across x
export function panel(outline, width, c, x = 0, taper = 0, bevel = 0.012) { const s = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y))), g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -width / 2); g.rotateY(-Math.PI / 2); if (taper) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + taper * p.getZ(i))); } g.translate(x, 0, 0); g.computeVertexNormals(); return tint(g, c); }
export const join = (list) => mergeGeometries(list, false);
export const plastic = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05, ...o });


/** A smooth skin over cross-sections. Each station is [z, y, halfWidth, up, down, squareness]; rings are eased between them. */
export const detail = { k: 1 }; // phones get fewer slices
export function loft(st, { rings = 34, seg = 30, close = true, from = 0, to = 1 } = {}) {
  rings = Math.max(6, Math.round(rings * detail.k)); seg = Math.max(12, Math.round((seg * detail.k) / 2) * 2);
  const at = (u) => { const f = u * (st.length - 1), i = Math.min(st.length - 2, Math.floor(f)), t = f - i, p = (k) => st[Math.max(0, Math.min(st.length - 1, k))]; return st[0].map((_, j) => { const a = p(i - 1)[j], b = p(i)[j], c = p(i + 1)[j], d = p(i + 2)[j]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }); };
  const P = [], I = [], W = seg + 1; for (let r = 0; r <= rings; r++) { const [z, y, w, up, down, n] = at(r / rings); for (let k = 0; k <= seg; k++) { const a = (from + (to - from) * (k / seg)) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / n; P.push(Math.max(0.001, w) * Math.sign(c) * Math.abs(c) ** e, y + (s > 0 ? up : down) * Math.sign(s) * Math.abs(s) ** e, z); if (r && k) { const v = r * W + k; I.push(v - W - 1, v - W, v - 1, v - W, v, v - 1); } } }
  if (close) for (const r of [0, rings]) { const m = P.length / 3, [z, y] = at(r / rings); P.push(0, y, z); for (let k = 0; k < seg; k++) { const v = r * W + k; r ? I.push(m, v, v + 1) : I.push(m, v + 1, v); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  if (from === 0 && to === 1) { const N = g.attributes.normal; for (let r = 0; r <= rings; r++) { const a = r * W, b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }
  { let out = 0; const N = g.attributes.normal, Q = g.attributes.position; for (let r = 0; r <= rings; r++) { const [, y] = at(r / rings); for (let k = 0; k <= seg; k++) { const v = r * W + k; out += N.getX(v) * Q.getX(v) + N.getY(v) * (Q.getY(v) - y); } }
    if (out < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const t = q[i]; q[i] = q[i + 1]; q[i + 1] = t; } for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); } } // always face outwards
  return g;
}
export const spin = (profile, seg = 40) => { const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg); g.rotateZ(Math.PI / 2); return g; }; // around the x axis: [radius, x]
export const disc = (r, w, c, x, y, z, seg = 24) => { const g = new THREE.CylinderGeometry(r, r, w, seg); g.rotateZ(Math.PI / 2); g.translate(x, y, z); return tint(g, c); };
