// Body movement. Strikers play motion capture; the keeper is solved each frame from planted feet, a ballistic
// flight path and hands that go to the ball. A pose is { p: pelvis position, q: { bone: world rotation } }.
import * as T from 'three';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t, a = 0, b = 1) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), rx = a => Q().setFromAxisAngle(X, a), ry = a => Q().setFromAxisAngle(Y, a), rz = a => Q().setFromAxisAngle(Z, a);
const mul = (...q) => q.reduce((a, b) => a.multiply(b), Q());

/* ── motion capture (CMU Graphics Lab) ── */
export async function loadMotion(url) {
  const buf = await (await fetch(url)).arrayBuffer(), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = 4 + n + ((4 - ((4 + n) % 4)) % 4), B = H.bones, out = {};
  for (const [k, c] of Object.entries(H.clips)) {
    const q = new Int16Array(buf.slice(at + c.q, at + c.q + c.n * B.length * 8)), p = new Int16Array(buf.slice(at + c.p, at + c.p + c.n * 6));
    out[k] = { dt: c.dt, length: (c.n - 1) * c.dt, at: (c.at || 0) * c.dt, sample(t) { // seconds → pose
      const f = clamp(t / c.dt, 0, c.n - 1.001), i = Math.floor(f), u = f - i, pose = { p: V(), q: {} };
      const P = j => V(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]).multiplyScalar(1 / 2000); pose.p = P(i).lerp(P(i + 1), u);
      B.forEach((b, m) => { const G = j => { const o = (j * B.length + m) * 4; return Q().set(q[o], q[o + 1], q[o + 2], q[o + 3]).normalize(); }; pose.q[b] = G(i).slerp(G(i + 1), u); }); return pose; } };
  }
  return out;
}
export const mirror = a => { const o = { p: V(-a.p.x, a.p.y, a.p.z), q: {} }; for (const [k, q] of Object.entries(a.q)) { const m = k.endsWith('_l') ? k.slice(0, -1) + 'r' : k.endsWith('_r') ? k.slice(0, -1) + 'l' : k; o.q[m] = Q().set(q.x, -q.y, -q.z, q.w); } return o; };
export const blend = (a, b, t) => { if (t <= 0) return a; if (t >= 1) return b; const o = { p: a.p.clone().lerp(b.p, t), q: {} }; for (const k in a.q) o.q[k] = a.q[k].clone().slerp(b.q[k], t); return o; };

/* smooth curve through [time, value] keys that never overshoots */
const curve = keys => {
  const n = keys.length, t = keys.map(k => k[0]), y = keys.map(k => k[1]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (t[i + 1] - t[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => { if (x <= t[0]) return y[0]; if (x >= t[n - 1]) return y[n - 1]; let i = 0; while (x > t[i + 1]) i++; const h = t[i + 1] - t[i], u = (x - t[i]) / h, u2 = u * u, u3 = u2 * u; return y[i] * (2 * u3 - 3 * u2 + 1) + h * m[i] * (u3 - 2 * u2 + u) + y[i + 1] * (3 * u2 - 2 * u3) + h * m[i + 1] * (u3 - u2); };
};
const curve3 = keys => { const c = [0, 1, 2].map(i => curve(keys.map(([t, v]) => [t, v[i]]))); return t => V(c[0](t), c[1](t), c[2](t)); };

/* ── skeleton solver ── */
export function makeSolver(bind) {
  const sub = (a, b) => bind[a].clone().sub(bind[b]), len = (a, b) => sub(a, b).length(), PALM = .085;
  // rotation taking a bone's rest direction and hinge to a new direction and hinge
  const frame = (d, h) => { const y = d.clone().normalize(), x = h.clone().addScaledVector(y, -h.dot(y)).normalize(), z = V().crossVectors(x, y); return new T.Matrix4().makeBasis(x, y, z); };
  const orient = (bd, bh, d, h) => Q().setFromRotationMatrix(frame(d, h).multiply(frame(bd, bh).transpose()));
  const S = {};
  for (const s of 'lr') { const a = 'arm_' + s, f = 'fore_' + s, w = 'hand_' + s, sw = sub(w, a).normalize(), e = sub(f, a), pole = e.clone().addScaledVector(sw, -e.dot(sw)); S[s] = { g: s === 'l' ? 1 : -1, armHinge: V().crossVectors(pole, sw).normalize(), a1: sub(f, a), a2: sub(w, f), A1: len(f, a), A2: len(w, f), t1: sub('calf_' + s, 'thigh_' + s), t2: sub('foot_' + s, 'calf_' + s), L1: len('calf_' + s, 'thigh_' + s), L2: len('foot_' + s, 'calf_' + s), ft: sub('toe_' + s, 'foot_' + s) }; }
  function bones2(root, end, pole, L1, L2) { // two-bone reach; returns the two directions and the hinge
    const d = end.clone().sub(root), D = clamp(d.length(), Math.abs(L1 - L2) + .02, (L1 + L2) * .995), u = d.normalize(), k = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), c = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1);
    const mid = u.clone().multiplyScalar(L1 * c).addScaledVector(k, L1 * Math.sqrt(1 - c * c)); return { d1: mid.clone().normalize(), d2: u.clone().multiplyScalar(D).sub(mid).normalize(), h: V().crossVectors(k, u).normalize() };
  }
  /* o: p, roll, yaw, pitch | lean, bend, twist | look (point) | hands {l,r} (palm points), elbows
        feet {l,r}: {toe, heel, out, w}  w = 1 planted … 0 free | legs {l,r}: {flex, abd, knee, point} */
  return function solve(o) {
    const q = {}, P = {}, at = (b, par) => (P[b] = P[par].clone().add(sub(b, par).applyQuaternion(q[par])));
    q.pelvis = mul(rz(o.roll), ry(o.yaw), rx(o.pitch)); P.pelvis = o.p.clone();
    const chest = mul(q.pelvis, rz(o.bend), ry(o.twist), rx(o.lean - o.pitch)); q.spine1 = q.pelvis.clone().slerp(chest, .35); at('spine1', 'pelvis'); q.spine2 = q.pelvis.clone().slerp(chest, .7); at('spine2', 'spine1'); q.spine3 = chest; at('spine3', 'spine2'); at('neck', 'spine3');
    { const f = o.look.clone().sub(P.neck).normalize(), up = Y.clone().applyQuaternion(chest).multiplyScalar(1.4).add(Y).normalize(), x = V().crossVectors(up, f).normalize(), want = Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, V().crossVectors(f, x), f)), a = chest.angleTo(want), k = Math.min(1, 1.05 / Math.max(a, .01)) * .9; q.head = chest.clone().slerp(want, k); q.neck = chest.clone().slerp(want, k * .45); at('head', 'neck'); }
    for (const s of 'lr') {
      const B = S[s], g = B.g, C = 'clav_' + s, down = V(0, -1, 0).applyQuaternion(chest); q[C] = chest.clone(); at(C, 'spine3');
      const sh0 = P[C].clone().add(sub('arm_' + s, C).applyQuaternion(chest)), h = o.hands[s], ang = down.angleTo(h.clone().sub(sh0)); q[C] = mul(chest, rz(g * clamp((ang - .8) * .3, 0, .55))); at('arm_' + s, C);
      const A = P['arm_' + s], hd = h.clone().sub(A).normalize(), wr = h.clone().addScaledVector(hd, -PALM), r = bones2(A, wr, o.elbows ? o.elbows[s] : V(g * .5, -1, -.35).applyQuaternion(chest), B.A1, B.A2);
      q['arm_' + s] = orient(B.a1, B.armHinge, r.d1, r.h); at('fore_' + s, 'arm_' + s); q['fore_' + s] = orient(B.a2, B.armHinge, r.d2, r.h); at('hand_' + s, 'fore_' + s); q['hand_' + s] = q['fore_' + s].clone().multiply(Q().setFromAxisAngle(B.armHinge, o.wrist ?? 0));
      const t = 'thigh_' + s, c = 'calf_' + s, f = 'foot_' + s; at(t, 'pelvis'); const F = o.feet[s], L = o.legs?.[s], w = F.w ?? 1; let a, b, e;
      if (w > 0) { const fq = mul(ry(g * (F.out ?? .22)), rx(F.heel || 0)), ank = F.toe.clone().sub(B.ft.clone().applyQuaternion(fq)), k = V(g * .32, 0, 1).applyQuaternion(q.pelvis); k.y = Math.max(k.y, -.2); const z = bones2(P[t], ank, k, B.L1, B.L2); a = orient(B.t1, X, z.d1, z.h); b = orient(B.t2, X, z.d2, z.h); e = fq; }
      if (w < 1) { const base = mul(q.pelvis, rz(g * L.abd), rx(-L.flex)), dn = V(0, -1, 0), a2 = base.clone().multiply(orient(B.t1, X, dn, X)), kn = base.clone().multiply(rx(L.knee)), b2 = kn.clone().multiply(orient(B.t2, X, dn, X)), e2 = kn.clone().multiply(rx(L.point ?? .7)); if (w > 0) { a.slerp(a2, 1 - w); b.slerp(b2, 1 - w); e.slerp(e2, 1 - w); } else { a = a2; b = b2; e = e2; } }
      q[t] = a; at(c, t); q[c] = b; at(f, c); q[f] = e; q['toe_' + s] = w > 0 && F.heel ? e.clone().multiply(rx(-F.heel * .75 * w)) : e.clone();
    }
    return { p: P.pelvis, q, at: P };
  };
}

/* ── goalkeeper ── */
export function makeKeeper(bind) {
  const solve = makeSolver(bind), G = 9.8, REACH = ['arm_l', 'fore_l', 'hand_l'].reduce((s, b, i, a) => i ? s + bind[b].distanceTo(bind[a[i - 1]]) : s, .085);
  const Z0 = .3, W = .3, BY = .815;
  // waiting on the line: feet planted, weight shifting, knees and hands alive
  function idle(t, set, look) { const live = 1 - set, a = Math.sin(t * 1.9) * live, b = Math.sin(t * 4.6) * live, y = BY - .045 * set + b * .014; const foot = g => ({ toe: V(g * W, .012, Z0 + .1), heel: Math.max(0, g * a) * .3 + .1 * set, out: .3 });
    return solve({ p: V(a * .05, y, Z0 - .03), roll: -a * .035, yaw: a * .05, pitch: .3, lean: .5 + b * .012, bend: a * .03, twist: -a * .04, look, hands: { l: V(.37 + a * .03, .93 + b * .022, Z0 + .47), r: V(-.37 + a * .03, .93 - b * .022, Z0 + .47) }, elbows: { l: V(.8, -.6, -.6), r: V(-.8, -.6, -.6) }, wrist: -.35, feet: { l: foot(1), r: foot(-1) } }); }

  function dive(z, aim) { // z 0,2,3,5; returns { T: seconds from first move to the ball, pose(t, look) }
    const s = z % 3 - 1, high = z < 3, T0 = high ? .78 : .68, off = high ? .35 : .36, fl = T0 - off, m = k => s > 0 ? k : k === 'l' ? 'r' : 'l', lead = m('l'), far = m('r'), rollC = high ? .95 : 1.47;
    let px = Math.abs(aim.x) - (REACH + .47) * Math.sin(rollC), py = aim.y - (REACH + .47) * Math.cos(rollC), C;
    const oy = high ? .87 : .66, ox = high ? .74 : .66;
    const build = () => { const vy = (py - oy + G / 2 * fl * fl) / fl, vx = (px - ox) / fl, GY = .155, land = off + (vy + Math.sqrt(vy * vy + 2 * G * (oy - GY))) / G, drag = 2.6, past = t => (1 - Math.exp(-drag * Math.max(0, t - T0))) / drag, xl = px + vx * past(land), up = curve([[0, BY - .045], [.13, .73], [.25, high ? .74 : .67], [off, oy]]);
      const slide = clamp(vx * .1, .15, .35);
      C = { land, x: t => t < off ? ox * (t / off) ** 1 * ease(t, -.12, off * 1.02) : t < T0 ? ox + vx * (t - off) : t < land ? px + vx * past(t) : xl + slide * (1 - Math.exp(-(t - land) * vx * .45 / slide)), y: t => t < off ? up(t) : t < land ? oy + vy * (t - off) - G / 2 * (t - off) ** 2 : GY + .035 * Math.exp(-(t - land) * 9) * Math.abs(Math.sin((t - land) * 15)),
        roll: curve([[0, 0], [.13, .07], [off, high ? .46 : .66], [T0, rollC], [Math.max(land, T0 + .06) + .02, 1.52], [land + .6, 1.44]]), yaw: curve([[0, 0], [.2, .22], [off, .36], [T0, .1], [land + .1, -.05], [land + .6, -.3]]),
        pitch: curve([[0, .3], [.2, .34], [T0, .02], [land + .5, .1]]), lean: curve([[0, .5], [.2, .5], [off, .26], [T0, -.06], [land + .06, .1], [land + .5, .42]]), bend: curve([[0, 0], [.16, .2], [off, .12], [T0, high ? -.12 : .02], [land + .05, .1], [land + .5, .02]]), twist: curve([[0, 0], [.25, -.05], [T0, -.12], [land + .5, .15]]),
        lx: curve([[0, W], [.05, W], [.2, .70], [off + .1, .72]]), lf: curve([[off - .06, .15], [T0 - .12, -.22], [T0, -.12], [land + .05, .12], [land + .55, .62]]), lk: curve([[off - .06, .25], [T0 - .12, .5], [T0, .34], [land + .05, .4], [land + .55, 1.05]]), la: curve([[off, .02], [T0, .1], [land + .1, .02]]),
        ff: curve([[.18, -.3], [off + .06, .55], [T0 - .06, 1.12], [land, .8], [land + .55, .85]]), fk: curve([[.18, .35], [off + .06, 1.2], [T0 - .06, 1.6], [land, 1.0], [land + .55, 1.25]]), fa: curve([[.18, .42], [off + .1, .34], [T0, .3], [land + .1, .06]]) };
      const u = V(s * Math.cos(rollC), -Math.sin(rollC), 0), bx = aim.x, by = aim.y, ex = s * (xl + slide), tl = Math.max(land, T0 + .09);
      const H = (k, a, b, e1, e2) => curve3([[0, [k * .37 * s, .92, Z0 + .47]], [.12, a], [off - .02, b], [T0, [bx + u.x * k * .1, by + u.y * k * .1, aim.z - .1]], [T0 + .06, [bx + s * .1 + u.x * k * .12, by + (high ? .06 : 0) + u.y * k * .12, aim.z - .06]], [tl + .06, e1], [tl + .5, e2]]);
      C.hl = H(1, [s * .52, .74, Z0 + .5], [s * (ox + .92), high ? 1.72 : .70, Z0 + .34], [ex - s * slide * .5 + s * .98, .1, Z0 + .16], [ex + s * .8, .07, Z0 + .36]); C.hf = H(-1, [-s * .12, .8, Z0 + .52], [s * (ox + .74), high ? 1.76 : .84, Z0 + .42], [ex - s * slide * .5 + s * .84, .2, Z0 + .34], [ex + s * .6, .1, Z0 + .55]); };
    const pose = (t, look) => { const lift = Math.sin(clamp((t - .05) / .15, 0, 1) * Math.PI) * .07, hl = ease(t, .24, off + .04) * 1.05, hf = ease(t, .08, .25) * 1.1;
      return solve({ p: V(s * C.x(t), C.y(t), Z0 - .03 + .1 * ease(t, .2, T0) + .16 * ease(t, T0, C.land + .1)), roll: -s * C.roll(t), yaw: s * C.yaw(t), pitch: C.pitch(t), lean: C.lean(t), bend: -s * C.bend(t), twist: s * C.twist(t), look, wrist: -.35 * (1 - ease(t, .1, T0)) + .1 * ease(t, .3, T0), hands: { [lead]: C.hl(t), [far]: C.hf(t) },
        elbows: { [lead]: V(s * .2, -1, -.3).lerp(V(-s * .2, -.7, .75), ease(t, .2, T0)), [far]: V(-s * .7, -.8, -.3).lerp(V(-s * .5, .5, .5), ease(t, .2, T0)) },
        feet: { [lead]: { toe: V(s * C.lx(t), .012 + lift, Z0 + .1 + .05 * ease(t, .05, .2)), heel: hl, out: .5 * ease(t, 0, .2) + .22, w: 1 - ease(t, off, off + .1) }, [far]: { toe: V(-s * W, .012, Z0 + .1), heel: hf, out: .22 - .3 * ease(t, .05, .25), w: 1 - ease(t, .22, .35) } },
        legs: { [lead]: { flex: C.lf(t), abd: C.la(t), knee: C.lk(t), point: .75 }, [far]: { flex: C.ff(t), abd: C.fa(t), knee: C.fk(t), point: .6 } } }); };
    for (let i = 0; i < 6; i++) { build(); const a = pose(T0, aim), m2 = a.at.arm_l.clone().add(a.at.arm_r).multiplyScalar(.5), d = aim.clone().sub(m2); d.z = 0; const k = 1 - REACH * .955 / d.length(); px += s * d.x * k; py += d.y * k; } build();
    return { T: T0, pose };
  }
  function jump(aim) { const off = .3, T0 = .58; let py = 1.12, C; const build = () => { const fl = T0 - off, oy = .97, vy = (py - oy + G / 2 * fl * fl) / fl, land = off + (vy + Math.sqrt(vy * vy + 2 * G * (oy - .93))) / G, up = curve([[0, BY - .045], [.16, .62], [off, oy]]), dn = curve([[land, .93], [land + .16, .74], [land + .6, .86]]);
      C = { land, y: t => t < off ? up(t) : t < land ? oy + vy * (t - off) - G / 2 * (t - off) ** 2 : dn(t), lean: curve([[0, .5], [.16, .72], [off, .1], [T0, -.12], [land, .1], [land + .2, .5], [land + .6, .3]]), pitch: curve([[0, .3], [.16, .42], [off, .02], [T0, -.06], [land + .2, .3], [land + .6, .15]]) };
      const H = g => curve3([[0, [g * .37, .92, Z0 + .47]], [.15, [g * .4, .66, Z0 + .25]], [off - .06, [g * .36, 1.62, Z0 + .42]], [off + .08, [g * .2, 2.02, Z0 + .34]], [T0, [aim.x + g * .1, aim.y, aim.z - .1]], [T0 + .08, [g * .13, aim.y + .1, aim.z - .06]], [land + .1, [g * .4, 1.35, Z0 + .45]], [land + .6, [g * .38, .98, Z0 + .4]]]); C.l = H(1); C.r = H(-1); };
    const pose = (t, look) => { const w = t < off ? 1 : t < C.land - .06 ? 1 - ease(t, off, off + .06) : ease(t, C.land - .06, C.land), h = t < C.land ? ease(t, .16, off) * 1.05 : .9 * (1 - ease(t, C.land, C.land + .12)), L = (f, k) => ({ flex: f * ease(t, off, T0) * (1 - ease(t, T0, C.land)) + .06, abd: .12, knee: k * ease(t, off, T0) * (1 - ease(t, T0, C.land)) + .16, point: .8 }), foot = g => ({ toe: V(g * W * .95, .012, Z0 + .1), heel: h, out: .25, w });
      return solve({ p: V(0, C.y(t), Z0 - .03 + .05 * ease(t, .1, T0)), roll: 0, yaw: 0, pitch: C.pitch(t), lean: C.lean(t), bend: 0, twist: 0, look, hands: { l: C.l(t), r: C.r(t) }, elbows: { l: V(.7, -.35, .6), r: V(-.7, -.35, .6) }, feet: { l: foot(1), r: foot(-1) }, legs: { l: L(.12, .4), r: L(.75, 1.25) } }); };
    for (let i = 0; i < 6; i++) { build(); const a = pose(T0, aim), m2 = a.at.arm_l.clone().add(a.at.arm_r).multiplyScalar(.5), d = aim.clone().sub(m2); d.x = 0; py += d.y * (1 - REACH * .95 / d.length()); } build(); return { T: T0, pose }; }
  function block(aim) { const T0 = .46, y = curve([[0, BY - .045], [T0 * .8, .5], [T0 + .15, .47], [T0 + 1, .6]]), lean = curve([[0, .5], [T0, 1.02], [T0 + .2, 1.0], [T0 + 1, .72]]), pit = curve([[0, .3], [T0, .62], [T0 + 1, .42]]);
    const H = g => curve3([[0, [g * .37, .92, Z0 + .47]], [T0 * .5, [g * .26, .62, Z0 + .5]], [T0, [g * .1, aim.y - .02, aim.z - .02]], [T0 + .12, [g * .105, aim.y + .02, aim.z - .06]], [T0 + .7, [g * .11, .74, Z0 + .34]]]), l = H(1), r = H(-1);
    return { T: T0, pose(t, look) { const back = ease(t, .06, T0 * .75); return solve({ p: V(0, y(t), Z0 - .06 - .06 * back), roll: 0, yaw: .06 * back, pitch: pit(t), lean: lean(t), bend: 0, twist: 0, look, hands: { l: l(t), r: r(t) }, elbows: { l: V(.8, -.2, -.6), r: V(-.8, -.2, -.6) }, feet: { l: { toe: V(W * .9, .012, Z0 + .14), heel: .05, out: .3 }, r: { toe: V(-W * .85, .012 + Math.sin(back * Math.PI) * .03, Z0 + .1 - .3 * back), heel: .1 + .75 * back, out: .35 } } }); } }; }
  return { idle, plan: (z, aim) => z === 1 ? jump(aim) : z === 4 ? block(aim) : dive(z, aim) };
}
