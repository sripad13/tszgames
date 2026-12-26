// Thins rider-raw.bin (from make-rider.py) and packs it as assets/rider.bin. Needs: npm i meshoptimizer
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const { MeshoptSimplifier: S } = await import(pathToFileURL(createRequire(process.cwd() + '/').resolve('meshoptimizer')).href); await S.ready;
const raw = fs.readFileSync((process.env.TMP || '/tmp') + '/rider-raw.bin'), n = raw.readUInt32LE(0), head = JSON.parse(raw.subarray(4, 4 + n)), buf = raw.buffer.slice(raw.byteOffset + 4 + n, raw.byteOffset + raw.length), want = { suit: 5200, boots: 1300, gloves: 1900 }, out = []; let at = 0;
const add = (a) => { const o = at, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4; out.push(b, Buffer.alloc(pad)); at += b.length + pad; return o; };
const H = { bones: head.bones, parts: {} };
for (const [k, h] of Object.entries(head.parts)) {
  const F = (o, s) => new Float32Array(buf, o, h.n * s), P = F(h.p, 3), N = F(h.nr, 3), U = F(h.uv, 2), I = F(h.si, 4), W = F(h.sw, 4), T = new Uint32Array(buf, h.i, h.t), A = new Float32Array(h.n * 3); A.set(N);
  const [idx, err] = S.simplifyWithAttributes(T, P, 3, A, 3, [0.25, 0.25, 0.25], null, want[k] * 3, 0.05, []); const map = new Map(), order = []; const J = Uint16Array.from(idx, (v) => { if (!map.has(v)) { map.set(v, order.length); order.push(v); } return map.get(v); }), m = order.length;
  const g = (C, s, f) => { const a = new C(m * s); order.forEach((v, i) => { for (let j = 0; j < s; j++) a[i * s + j] = f(v, j); }); return a; };
  const sw = g(Uint8Array, 4, (v, j) => Math.round(W[v * 4 + j] * 255)); for (let i = 0; i < m; i++) sw[i * 4] += 255 - (sw[i * 4] + sw[i * 4 + 1] + sw[i * 4 + 2] + sw[i * 4 + 3]);
  H.parts[k] = { n: m, t: J.length, p: add(g(Int16Array, 3, (v, j) => Math.round((P[v * 3 + j] / 2) * 32767))), nr: add(g(Int8Array, 3, (v, j) => Math.round(N[v * 3 + j] * 127))), uv: add(g(Uint16Array, 2, (v, j) => Math.round(Math.min(1, Math.max(0, U[v * 2 + j])) * 65535))), si: add(g(Uint8Array, 4, (v, j) => I[v * 4 + j])), sw: add(sw), i: add(J) }; console.log(k, m, J.length / 3, err.toFixed(4));
}
let j = Buffer.from(JSON.stringify(H)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]); const l = Buffer.alloc(4); l.writeUInt32LE(j.length); const file = new URL('../assets/rider.bin', import.meta.url); fs.writeFileSync(file, Buffer.concat([l, j, ...out])); console.log(fs.statSync(file).size);
