// The 3D stadium: players, ball, crowd, cameras and replays. No game rules in here.
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { loadMotion, makeKeeper, mirror, blend } from './motion.js';

const asset = f => new URL('../assets/' + f, import.meta.url).href;
const V = (x, y, z) => new T.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const rnd = n => Math.floor(Math.random() * n);
export const FONT = '"Newzine","Saira Condensed","Arial Narrow",sans-serif';
export const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d', { willReadFrequently: false }), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

/* ───────── Players: one skinned body (MakeHuman base mesh, CC0) with kit pieces ───────── */
export async function loadPlayers() {
  const buf = await (await fetch(asset('players.bin'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const at = 4 + n + ((4 - ((4 + n) % 4)) % 4), geo = {};
  for (const [k, p] of Object.entries(head.parts)) {
    const g = geo[k] = new T.BufferGeometry(), A = (C, o, s, norm) => new T.BufferAttribute(new C(buf, at + o, p.n * s), s, norm);
    const q = new Int16Array(buf, at + p.p, p.n * 3), pos = new Float32Array(p.n * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = q[i] / 32767 * 2;
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    if (p.x !== undefined) { const d = new Int16Array(buf, at + p.x, p.n * 3), b = new Float32Array(pos); for (let i = 0; i < b.length; i++) b[i] += d[i] / 32767 * .25; g.userData.alt = new T.BufferAttribute(b, 3); }
    g.setAttribute('normal', A(Int8Array, p.nr, 3, true)); g.setAttribute('uv', A(Float32Array, p.uv, 2));
    g.setAttribute('skinIndex', A(Uint8Array, p.si, 4)); g.setAttribute('skinWeight', A(Uint8Array, p.sw, 4, true));
    const c = new Uint8Array(buf, at + p.c, p.n), col = new Float32Array(p.n * 3); for (let i = 0; i < p.n; i++) col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c[i] / 255;
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(buf, at + p.i, p.t), 1));
  }
  const L = new T.TextureLoader(), tex = async (f, srgb) => { const t = await L.loadAsync(asset(f)); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  const [skin, mask, cloth] = await Promise.all([tex('skin.jpg', 1), tex('skinmask.jpg'), tex('cloth.jpg')]);
  cloth.wrapS = cloth.wrapT = T.RepeatWrapping;
  return { head, geo, skin, mask, cloth };
}

const IDENT = new T.Quaternion(), DOWN = V(0, -1, 0);
export function makeFigure(lib, scene, alt) {
  const { head, geo } = lib, bones = [], byName = {}, bind = {};
  for (const [name, parent, p] of head.bones) { const b = new T.Bone(); b.name = name; bind[name] = V(...p); if (parent >= 0) { const q = head.bones[parent]; b.position.copy(bind[name]).sub(V(...q[2])); bones[parent].add(b); } bones.push(b); byName[name] = b; }
  const holder = new T.Group(); holder.add(bones[0]); scene.add(holder);
  bones[0].position.copy(bind.pelvis); holder.updateMatrixWorld(true);
  const skel = new T.Skeleton(bones);
  const S = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .8, vertexColors: true, ...o });
  const bump = (x, y) => { const t = lib.cloth.clone(); t.repeat.set(x, y); return t; };
  const tint = { hair: { value: new T.Color('#1a1210') }, beard: { value: .6 }, scalp: { value: .8 }, mask: { value: lib.mask } };
  const M = {
    skin: S('#d9a27e', { map: lib.skin, roughness: .56 }), hair: S('#1a1210', { roughness: .95, side: T.DoubleSide }),
    shirt: S('#fff', { side: T.DoubleSide, bumpMap: bump(3, 1.6), bumpScale: 2.4, roughness: .72 }), sleeves: S('#fff', { side: T.DoubleSide, bumpMap: bump(3.2, 2.2), bumpScale: 2, roughness: .72 }),
    shorts: S('#fff', { side: T.DoubleSide, bumpMap: bump(2.4, 1.4), bumpScale: 2.2, roughness: .72 }), socks: S('#fff', { bumpMap: bump(4, 5), bumpScale: 1 }),
    boots: S('#e8f13a', { roughness: .32 }), gloves: S('#fff', { roughness: .6, bumpMap: bump(4, 4), bumpScale: 1.2 }) };
  M.skin.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uHair: tint.hair, uBeard: tint.beard, uScalp: tint.scalp, uMask: tint.mask });
    s.fragmentShader = 'uniform vec3 uHair;uniform float uBeard,uScalp;uniform sampler2D uMask;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec3 mk=texture2D(uMask,vMapUv).rgb;diffuseColor.rgb=mix(diffuseColor.rgb,uHair,clamp(mk.g*uBeard+mk.b*uScalp,0.,.96));');
  };
  const mesh = {};
  for (const [k, g0] of Object.entries(geo)) {
    let g = g0; if (alt && g0.userData.alt) { g = g0.clone(); g.setAttribute('position', g0.userData.alt); }
    const m = mesh[k] = new T.SkinnedMesh(g, M[k]); m.bind(skel, new T.Matrix4()); m.frustumCulled = false; m.castShadow = k !== 'hair'; m.receiveShadow = true; holder.add(m);
  }
  // eyes
  const eyeTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#e9e4de'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2c9c2'; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 22, w, 22); for (const [r, c] of [[17, '#2b1a10'], [15, '#4b2d18'], [7, '#070505']]) { g.fillStyle = c; g.beginPath(); g.ellipse(w * .25, h / 2, r, r, 0, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(w * .25 + 5, h / 2 - 5, 2.2, 0, 7); g.fill(); });
  const eyeM = new T.MeshStandardMaterial({ map: eyeTex, roughness: .12 });
  for (const e of head.eyes[alt ? 2 : 0]) { const o = new T.Mesh(new T.SphereGeometry(head.eyes[1] * .985, 20, 14), eyeM); o.position.copy(V(...e)).sub(bind.head); byName.head.add(o); }

  // a light virtual rig that poses are written on; +x is "R" here
  const root = new T.Object3D(); root.rotation.order = 'ZYX'; const j = {};
  const G = (n, p) => { const o = j[n] = new T.Object3D(); p.add(o); return o; };
  G('torso', root); G('head', j.torso); for (const k of 'RL') { G('s' + k, j.torso); G('e' + k, j['s' + k]); G('h' + k, root); G('k' + k, j['h' + k]); G('f' + k, j['k' + k]); }
  const align = {}, dir = (a, b) => bind[b].clone().sub(bind[a]).normalize();
  for (const [k, s] of [['R', 'l'], ['L', 'r']]) { align['s' + k] = new T.Quaternion().setFromUnitVectors(dir('arm_' + s, 'fore_' + s), DOWN); align['e' + k] = new T.Quaternion().setFromUnitVectors(dir('fore_' + s, 'hand_' + s), DOWN); align['h' + k] = new T.Quaternion().setFromUnitVectors(dir('thigh_' + s, 'calf_' + s), DOWN); align['k' + k] = new T.Quaternion().setFromUnitVectors(dir('calf_' + s, 'foot_' + s), DOWN); }
  const wq = {}, tmp = new T.Quaternion(), tq = new T.Quaternion(), v1 = V(), z1 = V(0, 0, 1);
  const setW = (name, parent, q) => { (wq[name] ??= new T.Quaternion()).copy(q); byName[name].quaternion.copy(tmp.copy(parent ? wq[parent] : IDENT).invert().multiply(q)); };
  const shift = V();
  // copy the virtual pose on to the skeleton; ground = keep the lowest foot on the grass
  function drive(ground = 0) {
    root.updateMatrixWorld(true); const W = n => j[n].getWorldQuaternion(new T.Quaternion()), R = root.quaternion, t = W('torso'), h = W('head');
    setW('pelvis', null, R); setW('spine1', 'pelvis', tq.copy(R).slerp(t, .35)); setW('spine2', 'spine1', tq.copy(R).slerp(t, .7)); setW('spine3', 'spine2', t); setW('neck', 'spine3', tq.copy(t).slerp(h, .5)); setW('head', 'neck', h);
    for (const [k, s, sg] of [['R', 'l', 1], ['L', 'r', -1]]) {
      const a = v1.set(0, -1, 0).applyQuaternion(j['s' + k].quaternion), el = Math.acos(clamp(-a.y, -1, 1)), lift = Math.max(0, el - .6) * .24;
      setW('clav_' + s, 'spine3', t.clone().multiply(tq.setFromAxisAngle(z1, sg * lift)));
      setW('arm_' + s, 'clav_' + s, W('s' + k).multiply(align['s' + k])); setW('fore_' + s, 'arm_' + s, W('e' + k).multiply(align['e' + k])); setW('hand_' + s, 'fore_' + s, wq['fore_' + s]);
      setW('thigh_' + s, 'pelvis', W('h' + k).multiply(align['h' + k])); setW('calf_' + s, 'thigh_' + s, W('k' + k).multiply(align['k' + k])); setW('foot_' + s, 'calf_' + s, W('f' + k)); setW('toe_' + s, 'foot_' + s, wq['foot_' + s]);
    }
    const pel = bones[0].position.copy(root.position); pel.y *= bind.pelvis.y / .92; pel.add(shift); holder.updateMatrixWorld(true);
    if (ground) { let low = 9; for (const s of 'lr') { low = Math.min(low, byName['foot_' + s].getWorldPosition(v1).y - bind['foot_' + s].y, byName['toe_' + s].getWorldPosition(v1).y - bind['toe_' + s].y); } pel.y -= low * ground; holder.updateMatrixWorld(true); }
  }
  // copy a solved or captured pose on to the skeleton
  // joints can only turn as fast as real ones: dt is time since the last pose, 0 starts afresh
  let before = null;
  function apply(pose, dt = 0) {
    if (dt > 0 && before) for (const k in pose.q) { const a = before[k], w = a.angleTo(pose.q[k]), most = (k === 'head' || k === 'neck' ? 9 : /hand|toe/.test(k) ? 34 : 24) * dt; if (w > most) pose.q[k] = a.clone().slerp(pose.q[k], most / w); } before = pose.q;
    bones[0].position.copy(pose.p); for (const [name, parent] of head.bones) setW(name, parent >= 0 ? head.bones[parent][0] : null, pose.q[name]); holder.updateMatrixWorld(true); }
  const hands = () => byName.hand_l.getWorldPosition(V()).add(byName.hand_r.getWorldPosition(V())).multiplyScalar(.5).add(V(0, 0, 0));
  const palms = () => { const o = V(); for (const s of 'lr') o.add(V(...bind['hand_' + s].toArray()).sub(bind['fore_' + s]).normalize().multiplyScalar(.09).applyQuaternion(wq['hand_' + s]).add(byName['hand_' + s].getWorldPosition(V()))); return o.multiplyScalar(.5); };
  return { root, j, drive, apply, holder, mesh, M, tint, shift, bones: byName, hands, palms, bind };
}

// shirt art: front on the left half, back on the right (0.84 m across each half)
export function shirtTexture(cloth, { shirt, trim, ink, style, name, num }) {
  return canvasTex(2048, 1024, (g, w, h) => {
    const Y = y => h * (1 - (y - .963) / .84), half = w / 2;
    for (const o of [0, half]) {
      g.save(); g.beginPath(); g.rect(o, 0, half, h); g.clip(); g.fillStyle = shirt; g.fillRect(o, 0, half, h);
      g.fillStyle = trim;
      if (style === 'hoops') { g.globalAlpha = .16; for (let y = 60; y < h; y += 150) g.fillRect(o, y, half, 75); }
      if (style === 'pins') { g.globalAlpha = .5; for (let x = 20; x < half; x += 56) g.fillRect(o + x, 0, 5, h); }
      if (style === 'fade') { const a = g.createLinearGradient(0, Y(1.5), 0, Y(.98)); a.addColorStop(0, 'rgba(0,0,0,0)'); a.addColorStop(1, trim); g.fillStyle = a; g.fillRect(o, 0, half, h); }
      if (style === 'sash') { g.globalAlpha = .9; g.translate(o + half / 2, Y(1.25)); g.rotate(o ? .62 : -.62); g.fillRect(-900, -52, 1800, 104); g.setTransform(1, 0, 0, 1, 0, 0); }
      if (style === 'chevron') { g.strokeStyle = trim; g.lineWidth = 34; g.beginPath(); g.moveTo(o, Y(1.52)); g.lineTo(o + half / 2, Y(1.3)); g.lineTo(o + half, Y(1.52)); g.stroke(); }
      if (style === 'shards') { g.globalAlpha = .14; for (let i = 0; i < 26; i++) { const x = o + (i * 397) % half, y = (i * 211) % h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 190, y + 60); g.lineTo(x + 60, y + 210); g.fill(); } }
      g.globalAlpha = 1; g.fillStyle = trim; g.fillRect(o, Y(.998), half, 26);
      for (const x of [.315, -.315]) { g.save(); g.translate(o + half / 2 + x * half / .84, Y(1.36)); g.rotate(x > 0 ? .86 : -.86); g.fillRect(-14, -120, 28, 240); g.restore(); }
      g.restore();
    }
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 92px ${FONT}`; g.fillText(name.toUpperCase(), half * 1.5, Y(1.425), 330);
    g.font = `600 330px ${FONT}`; g.fillText(num, half * 1.5, Y(1.235), 420);
    g.font = `600 100px ${FONT}`; g.fillText(num, half / 2, Y(1.27), 200);
    g.beginPath(); g.moveTo(half / 2 + 92, Y(1.42)); g.lineTo(half / 2 + 150, Y(1.42)); g.lineTo(half / 2 + 146, Y(1.375)); g.lineTo(half / 2 + 121, Y(1.35)); g.lineTo(half / 2 + 96, Y(1.375)); g.fill();
    // creases, painted softly into the colour
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = .34; g.drawImage(cloth.image, 0, 0, half, h); g.drawImage(cloth.image, half, 0, half, h);
  });
}

/* ───────── Poses (Euler per joint) ───────── */
// Simple joint poses, used for the crowd pictures (tools/crowd.html).
const JN = ['torso', 'head', 'sR', 'eR', 'sL', 'eL', 'hR', 'kR', 'hL', 'kL', 'fR', 'fL'];
const P = o => { const r = {}; for (const k of JN) r[k] = o[k] || [0, 0, 0]; return r; };
export const setPose = (f, a, b = a, t = 0) => { for (const k of JN) { const x = a[k], y = b[k]; f.j[k].rotation.set(mix(x[0], y[0], t), mix(x[1], y[1], t), mix(x[2], y[2], t)); } };
export const POSES = {
  STAND: P({ torso: [.03, 0, 0], sR: [.04, 0, .16], sL: [.04, 0, -.16], eR: [-.28, 0, 0], eL: [-.28, 0, 0], hR: [-.02, 0, .07], hL: [-.02, 0, -.07], kR: [.05, 0, 0], kL: [.05, 0, 0] }),
  JOY: P({ head: [-.4, 0, 0], torso: [-.16, 0, 0], sR: [-.2, 0, 2.45], eR: [-.35, 0, 0], sL: [-.2, 0, -2.45], eL: [-.35, 0, 0], hR: [-.1, 0, .16], hL: [-.1, 0, -.16], kR: [.25, 0, 0], kL: [.25, 0, 0] }),
  FIST: P({ head: [-.25, .2, 0], torso: [.12, -.25, 0], sR: [-1.3, 0, .5], eR: [-1.7, 0, 0], sL: [.35, 0, -.35], eL: [-1.1, 0, 0], hR: [-.45, 0, .15], kR: [.7, 0, 0], hL: [.15, 0, -.12], kL: [.35, 0, 0], fR: [-.2, 0, 0] }),
  WOE: P({ head: [.42, 0, 0], torso: [.24, 0, 0], sR: [-.95, 0, 1.75], eR: [-2.25, 0, 0], sL: [-.95, 0, -1.75], eL: [-2.25, 0, 0], hR: [-.12, 0, .08], kR: [.25, 0, 0], hL: [-.12, 0, -.08], kL: [.25, 0, 0] }),
  CLAP: P({ torso: [.05, 0, 0], sR: [-.85, 0, .12], eR: [-1.35, 0, -.3], sL: [-.85, 0, -.12], eL: [-1.35, 0, .3], hR: [0, 0, .06], hL: [0, 0, -.06] }),
};
const LOOKS = [{ skin: '#d9a27e', hair: '#2a1a12', beard: .55 }, { skin: '#8d5a3c', hair: '#0e0a09', beard: .35 }, { skin: '#e6b696', hair: '#5a3820', beard: .1 }, { skin: '#6b422c', hair: '#0b0808', beard: .8 }];
const TARGET = [[-2.92, 2.02], [0, 2.18], [2.92, 2.02], [-2.92, .36], [0, .42], [2.92, .36]];

export async function build({ canvas, zones, snd, calm, kits, keepers }) {
  const [lib, clips] = await Promise.all([loadPlayers(), loadMotion(asset('motion.bin'))]);
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  const S = new T.Scene(); S.background = new T.Color('#04070d'); S.fog = new T.Fog('#0d1a2b', 40, 135);
  const cam = new T.PerspectiveCamera(40, 1, .1, 260);
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .85, ...o });

  // reflections: banks of floodlights around a dark bowl
  { const e = new T.Scene(), pm = new T.PMREMGenerator(R); e.background = new T.Color('#0a1420'); const L = (x, y, z, w, h, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(i, i, i * 1.05), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) L(x, 8, z, 6, 2.6, 16); L(0, 9, -10, 14, 1, 7); const g = new T.Mesh(new T.CircleGeometry(20, 24), new T.MeshBasicMaterial({ color: '#143a1c' })); g.rotation.x = -Math.PI / 2; g.position.y = -1.5; e.add(g); S.environment = pm.fromScene(e, .03).texture; S.environmentIntensity = .42; }
  S.add(new T.HemisphereLight('#a9c0ea', '#16381b', .42));
  const spot = (x, y, z, i, sh, c = '#f4f7ff') => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z + 6); l.target.position.set(0, 0, 6); S.add(l, l.target); if (sh) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 }); l.shadow.bias = -.0005; l.shadow.normalBias = .025; l.shadow.radius = 3; } return l; };
  spot(-15, 21, 13, 2.0, 1); const key2 = spot(16, 20, 10, 1.25, 1); spot(-12, 15, -18, 1.25); spot(13, 15, -17, 1.25);

  /* pitch */
  const PW = 72, PD = 66, PZ = 18, band = z => Math.floor((z + 22) / 2.75) % 2;
  const grass = canvasTex(2048, 2048, (g, w, h) => {
    const X = x => (x + PW / 2) / PW * w, Y = z => (z + PZ) / PD * h, k = w / PW;
    for (let i = 0; i < 28; i++) { g.fillStyle = i % 2 ? '#28501d' : '#386626'; g.fillRect(0, Y(-22 + i * 2.75), w, 2.75 / PD * h + 1); }
    for (let i = 0; i < 26; i += 2) { g.fillStyle = 'rgba(0,30,0,.07)'; g.fillRect(X(-36 + i * 2.75), 0, 2.75 * k, h); }
    for (let i = 0; i < 120000; i++) { g.fillStyle = Math.random() < .55 ? 'rgba(8,38,8,.2)' : 'rgba(170,215,100,.09)'; g.fillRect(Math.random() * w, Math.random() * h, 1.4, 2.8); }
    for (let i = 0; i < 90; i++) { const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 90, c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, Math.random() < .5 ? 'rgba(12,44,10,.13)' : 'rgba(150,170,70,.07)'); c.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = c; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (const [x, z, r] of [[0, 11, .6], [0, .8, 1.7], [-.7, 12.4, .55], [.7, 12.4, .55]]) { const c = g.createRadialGradient(X(x), Y(z), 0, X(x), Y(z), r * k); c.addColorStop(0, 'rgba(96,84,40,.4)'); c.addColorStop(1, 'rgba(96,84,40,0)'); g.fillStyle = c; g.fillRect(X(x - r), Y(z - r), 2 * r * k, 2 * r * k); }
    g.strokeStyle = g.fillStyle = 'rgba(214,222,208,.92)'; g.lineWidth = .13 * k; const L = (...p) => { g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(z))); g.stroke(); };
    L([-34, 0], [34, 0]); L([-9.16, 0], [-9.16, 5.5], [9.16, 5.5], [9.16, 0]); L([-20.16, 0], [-20.16, 16.5], [20.16, 16.5], [20.16, 0]); L([-34, 0], [-34, 48]); L([34, 0], [34, 48]);
    g.beginPath(); g.ellipse(X(0), Y(11), 9.15 * k, 9.15 * h / PD, 0, .645, Math.PI - .645); g.stroke(); g.beginPath(); g.ellipse(X(0), Y(11), .12 * k, .12 * h / PD, 0, 0, 7); g.fill();
  });
  const gb = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#777'; g.fillRect(0, 0, w, h); for (let i = 0; i < 10000; i++) { const v = rnd(255); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * w, Math.random() * h, 1.3, 4); } }); gb.colorSpace = T.NoColorSpace; gb.wrapS = gb.wrapT = T.RepeatWrapping; gb.repeat.set(40, 36);
  const pitch = new T.Mesh(new T.PlaneGeometry(PW, PD), mat('#fff', { map: grass, bumpMap: gb, bumpScale: 3, roughness: .9 })); pitch.rotation.x = -Math.PI / 2; pitch.position.z = PD / 2 - PZ; pitch.receiveShadow = true; S.add(pitch);
  // real blades where the camera is close
  const BL = 46000, bladeG = new T.BufferGeometry(); bladeG.setAttribute('position', new T.Float32BufferAttribute([-.0055, 0, 0, .0055, 0, 0, .003, .036, .012], 3)); bladeG.setAttribute('normal', new T.Float32BufferAttribute([0, 1, .15, 0, 1, .15, 0, 1, .15], 3));
  const blades = new T.InstancedMesh(bladeG, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .75 }), BL); blades.material.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; blades.receiveShadow = true; blades.frustumCulled = false;
  { const o = new T.Object3D(), c = new T.Color(); for (let i = 0; i < BL; i++) { const z = 7 + 12.2 * Math.sqrt(Math.random()), x = (Math.random() - .5) * 9.5; const line = Math.abs(z - 16.5) < .065 || Math.hypot(x, z - 11) < .12; const worn = Math.exp(-((x / .5) ** 2 + ((z - 11) / .5) ** 2)); o.position.set(x, 0, z); o.rotation.set((Math.random() - .5) * .7, Math.random() * 6.3, (Math.random() - .5) * .7); const s = (.55 + Math.random() * .75) * (1 - worn * .45); o.scale.set(1.1, s, 1); o.updateMatrix(); blades.setMatrixAt(i, o.matrix); if (line) c.set('#cfd8c9'); else c.set(band(z) ? '#2e5a22' : '#40722c').offsetHSL((Math.random() - .5) * .03, 0, (Math.random() - .5) * .07 - worn * .04); blades.setColorAt(i, c); } }
  S.add(blades);

  /* goal */
  const post = mat('#fbfcff', { roughness: .22 }), cyl = (r, h, m) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, h, 20), m); o.castShadow = o.receiveShadow = true; return o; };
  for (const x of [-3.72, 3.72]) { const p = cyl(.06, 2.5, post); p.position.set(x, 1.25, 0); S.add(p); const b = cyl(.025, 2, mat('#c9ced3')); b.rotation.x = Math.PI / 2; b.position.set(x, .03, -1); S.add(b); }
  const bar = cyl(.06, 7.56, post); bar.rotation.z = Math.PI / 2; bar.position.set(0, 2.5, 0); S.add(bar);
  const nets = [], netMat = (rx, ry) => { const t = canvasTex(64, 64, g => { g.clearRect(0, 0, 64, 64); g.strokeStyle = '#fff'; g.lineWidth = 4.5; g.strokeRect(0, 0, 64, 64); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); const nm = new T.MeshLambertMaterial({ map: t, emissive: '#4b535e', emissiveMap: t, transparent: true, opacity: .8, side: T.DoubleSide, depthWrite: false }); nets.push(nm); return nm; };
  const backG = new T.PlaneGeometry(1, 1, 40, 16), bp = backG.attributes.position, base = [];
  for (let i = 0; i < bp.count; i++) { const u = bp.getX(i), v = bp.getY(i) + .5, sag = Math.sin(v * Math.PI) * .14; base.push([u * 7.44, v * 2.5, mix(-2, -1, v) + sag]); bp.setXYZ(i, ...base[i]); }
  const back = new T.Mesh(backG, netMat(56, 20)); back.frustumCulled = false; S.add(back);
  const quad = (p, rx, ry) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); S.add(new T.Mesh(g, netMat(rx, ry))); };
  for (const x of [-3.72, 3.72]) quad([[x, 0, 0], [x, 0, -2], [x, 2.5, -1], [x, 2.5, 0]], 13, 19); quad([[-3.72, 2.5, 0], [3.72, 2.5, 0], [3.72, 2.5, -1], [-3.72, 2.5, -1]], 56, 8);
  let netHit = null;
  function netStep(dt) { if (!netHit) return; netHit.t += dt; const t = netHit.t, a = t < .07 ? t / .07 : Math.exp(-(t - .07) * 3) * Math.cos((t - .07) * 12); for (let i = 0; i < bp.count; i++) { const b = base[i], d = ((b[0] - netHit.x) ** 2 + (b[1] - netHit.y) ** 2) / 1.25, e = Math.min(1, (3.72 - Math.abs(b[0])) * 2) * Math.min(1, b[1] * 2, (2.5 - b[1]) * 3); bp.setZ(i, b[2] - netHit.f * a * Math.exp(-d) * e); } bp.needsUpdate = true; if (t > 2.4) netHit = null; }

  /* LED boards */
  const adTex = canvasTex(2048, 64, (g, w, h) => { const ads = [['SPOT KICK', '#ffd52e', '#10241b'], ['HOLD YOUR NERVE', '#0c1f3f', '#dfe9ff'], ['SEVEN SECONDS', '#f3f5f7', '#c5202b'], ['DAILY CHALLENGE', '#0d5a34', '#ffe36b']]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 44px ${FONT}`; for (let i = 0; i < 4; i++) { const a = ads[i]; g.fillStyle = a[1]; g.fillRect(i * w / 4, 0, w / 4, h); g.fillStyle = a[2]; g.fillText(a[0], (i + .5) * w / 4, h / 2 + 2, w / 4 - 40); } g.fillStyle = 'rgba(0,0,0,.16)'; for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1); });
  const leds = [], led = (x, y, z, ry, len, h, i = .8) => { const t = adTex.clone(); t.wrapS = T.RepeatWrapping; t.repeat.x = len / 32 * (.95 / h); const s = mat('#0c0f13'), m = new T.Mesh(new T.BoxGeometry(len, h, .14), [s, s, s, s, new T.MeshBasicMaterial({ map: t, color: new T.Color(i, i, i) }), s]); m.position.set(x, y, z); m.rotation.y = ry; S.add(m); leds.push(t); };
  led(0, .48, -5.4, 0, 44, .95); led(-25, .48, 15, Math.PI / 2, 40, .95); led(25, .48, 15, -Math.PI / 2, 40, .95);

  /* two-tier bowl with a printed crowd (pictures of the same player model) */
  const TL = new T.TextureLoader(), [cTex, cMask] = await Promise.all(['crowd.webp', 'crowdmask.webp'].map(f => TL.loadAsync(asset(f)).catch(() => null)));
  const seats = [], conc = mat('#353c48'), dark = mat('#141a24'), stripM = new T.MeshBasicMaterial({ color: new T.Color(2.4, 2.5, 2.7) });
  function bowl(cx, cz, ry, len) {
    const G = new T.Group(); G.position.set(cx, 0, cz); G.rotation.y = ry; S.add(G); const box = (w, h, d, x, y, z, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); G.add(o); return o; };
    const tier = (rows, y0, z0, rise) => { for (let r = 0; r < rows; r++) { const y = y0 + r * rise, z = z0 - r * .88; box(len, rise, .92, 0, y - rise / 2, z, conc); for (let x = -len / 2 + .35; x < len / 2 - .3; x += .56) { if (Math.random() < .045 || Math.abs(((x + 200) % 11.2) - 5.6) < .5) continue; seats.push([V(x + (Math.random() - .5) * .14, y, z + .12).applyAxisAngle(V(0, 1, 0), ry).add(G.position), ry]); } } return [y0 + rows * rise, z0 - rows * .88]; };
    box(len, 1.5, .3, 0, .75, .5, dark); const [y1, z1] = tier(10, 1.15, 0, .5); box(len, 2.2, .4, 0, y1 + 1.0, z1 + .5, dark);
    const [y2, z2] = tier(5, y1 + 2.0, z1 + .1, .62); box(len + 2, y2 + 4, .4, 0, (y2 + 4) / 2, z2 - .3, dark); const roof = box(len + 4, .4, 9, 0, y2 + 4.2, z2 + 3.6, dark); roof.rotation.x = -.08; box(len, .12, .12, 0, y2 + 3.8, z2 + 7.9, stripM);
    return { y1, z1, y2, z2, G };
  }
  const B0 = bowl(0, -8.6, 0, 58); bowl(-29, 15, Math.PI / 2, 50); bowl(29, 15, -Math.PI / 2, 50); bowl(0, 50, Math.PI, 62);
  // the corners between the stands, too far away to need real seats
  { const t = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#0a0f18'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const y = Math.random() < .55 ? h * (.62 + Math.random() * .34) : h * (.22 + Math.random() * .22); g.fillStyle = ['#2a3040', '#3a2a2c', '#223152', '#40454f', '#4c3a30'][i % 5]; g.fillRect(Math.random() * w, y, 2.2, 3.6); } g.fillStyle = '#dfe8ff'; g.fillRect(0, h * .1, w, 2); }); t.wrapS = T.RepeatWrapping; t.repeat.x = 5; const m = new T.Mesh(new T.CylinderGeometry(58, 50, 17, 48, 1, true), new T.MeshBasicMaterial({ map: t, side: T.BackSide, fog: false })); m.position.set(0, 7.5, 18); S.add(m); }
  led(0, B0.y1 + 1.0, -8.6 + B0.z1 + .75, 0, 56, .8, .7);
  const hop = { value: 0 }, clock = { value: 0 };
  const cg = new T.PlaneGeometry(.92, 1.38); cg.translate(0, .6, 0); const N = seats.length, aV = new Float32Array(N * 2);
  const cm = new T.MeshBasicMaterial({ map: cTex, alphaTest: .45, side: T.DoubleSide }); cm.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uHop: hop, uT: clock, uMask: { value: cMask } });
    s.vertexShader = 'attribute vec2 aV;uniform float uHop,uT;varying vec2 vC;varying float vSh;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph=fract(aV.y*7.31),up=step(ph*.9+.06,uHop);float beat=abs(sin(uT*(3.6+ph*2.6)+ph*6.28));transformed.y+=beat*(.018+uHop*.24);transformed.x+=sin(uT*1.3+ph*6.28)*.018;
      float row=up>.5?1.:(ph>.78?2.:0.);if(row==1.&&ph<.3)row=2.;vC=vec2((uv.x+aV.x)/8.,1.-(1.-uv.y+row)/3.);vSh=.26+.26*ph;`);
    s.fragmentShader = 'varying vec2 vC;varying float vSh;uniform sampler2D uMask;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx=texture2D(map,vC);float mk=texture2D(uMask,vC).r;diffuseColor=vec4(mix(tx.rgb,tx.rgb*diffuse,1.)*vSh,tx.a);').replace('#include <color_fragment>', '#if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)\ndiffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vColor.rgb*1.15,mk);\n#endif');
  };
  const crowd = new T.InstancedMesh(cg, cm, N); { const o = new T.Object3D(); seats.forEach(([p, ry], i) => { o.position.copy(p); o.rotation.y = ry; o.scale.setScalar(.94 + Math.random() * .12); o.updateMatrix(); crowd.setMatrixAt(i, o.matrix); aV[i * 2] = rnd(8); aV[i * 2 + 1] = Math.random(); }); cg.setAttribute('aV', new T.InstancedBufferAttribute(aV, 2)); } crowd.frustumCulled = false; if (cTex) { cTex.colorSpace = T.SRGBColorSpace; S.add(crowd); }
  function dressCrowd(a, b) { const c = new T.Color(), odd = ['#d9dbe0', '#2d3442', '#6d5a48', '#475166', '#1c2230', '#8b2d2d']; seats.forEach(([p], i) => { const r = (i * 73 % 101) / 101; c.set(r < .36 ? odd[i % 6] : p.x + (((i * 31) % 17) - 8) * .12 < 0 ? a : b); crowd.setColorAt(i, c); }); crowd.instanceColor.needsUpdate = true; }

  /* floodlights, haze, camera flashes */
  const glow = canvasTex(128, 128, g => { const a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(.12, 'rgba(235,243,255,.5)'); a.addColorStop(1, 'rgba(190,215,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); });
  const lampG = new T.CircleGeometry(.24, 10), lampM = new T.MeshBasicMaterial({ color: new T.Color(7, 7.4, 8), fog: false });
  for (const [x, z] of [[-6.4, -24], [6.4, -24], [-19, -23], [19, -23]]) { const y = B0.y2 + 3, G = new T.Group(); G.position.set(x, y, -8.6 + B0.z2 + 8.3); G.rotation.x = .42; const im = new T.InstancedMesh(lampG, lampM, 14), m = new T.Matrix4(); for (let i = 0; i < 14; i++) im.setMatrixAt(i, m.makeTranslation((i % 7 - 3) * .62, (i < 7 ? .33 : -.33), .06)); G.add(im, new T.Mesh(new T.BoxGeometry(4.6, 1.5, .08), dark)); S.add(G);
    const s = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, fog: false, opacity: .2 })); s.scale.set(20, 15, 1); s.position.set(x, y, -8.6 + B0.z2 + 8.8); S.add(s); }
  const beamT = canvasTex(64, 256, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, 'rgba(200,220,255,.5)'); a.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = a; g.beginPath(); g.moveTo(w * .42, 0); g.lineTo(w * .58, 0); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.globalCompositeOperation = 'destination-in'; const b = g.createLinearGradient(0, 0, w, 0); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(.5, '#000'); b.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = b; g.fillRect(0, 0, w, h); });
  for (const [x, r] of [[-6.4, .2], [6.4, -.2], [-19, .42], [19, -.42]]) { const m = new T.Mesh(new T.PlaneGeometry(9, 17), new T.MeshBasicMaterial({ map: beamT, transparent: true, opacity: .08, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide })); m.position.set(x + r * 14, B0.y2 - 4, -15); m.rotation.z = r; S.add(m); }
  const FL = 26, flash = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ map: glow, size: 1.5, transparent: true, blending: T.AdditiveBlending, depthWrite: false, vertexColors: true, fog: false })); { const p = new Float32Array(FL * 3), c = new Float32Array(FL * 3); flash.geometry.setAttribute('position', new T.BufferAttribute(p, 3)); flash.geometry.setAttribute('color', new T.BufferAttribute(c, 3)); flash.frustumCulled = false; S.add(flash); }
  const fl = Array(FL).fill(0);

  /* ball */
  const ballTex = canvasTex(1024, 512, (g, w, h) => { const f = (1 + Math.sqrt(5)) / 2, vs = [], n = a => { const l = Math.hypot(...a); return a.map(v => v / l); }; for (const s of [-1, 1]) for (const t of [-f, f]) vs.push(n([0, s, t]), n([s, t, 0]), n([t, 0, s])); const fs = [], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (dt(vs[i], vs[j]) > .4 && dt(vs[j], vs[k]) > .4 && dt(vs[i], vs[k]) > .4) fs.push(n([0, 1, 2].map(q => vs[i][q] + vs[j][q] + vs[k][q])));
    const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const th = y / h * Math.PI, ph = x / w * 2 * Math.PI, p = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]; let a = -1, b = -1, pent = 0; const t = (q, k) => { const d = dt(q, p); if (d > a) { b = a; a = d; pent = k; } else if (d > b) b = d; }; vs.forEach(q => t(q, 1)); fs.forEach(q => t(q, 0)); const e = a - b, c = e < .009 ? [96, 98, 104] : pent ? (e < .05 ? [255, 206, 40] : [20, 24, 34]) : [246, 247, 249], i = (y * w + x) * 4; im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
  const ball = new T.Mesh(new T.SphereGeometry(.115, 40, 28), mat('#fff', { map: ballTex, roughness: .28 })); ball.castShadow = true; S.add(ball);
  const trail = Array.from({ length: 10 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(.108 * (1 - i / 13), 12, 8), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .17 * (1 - i / 10), depthWrite: false })); m.visible = false; S.add(m); return m; });

  /* players */
  const keeper = makeFigure(lib, S, true), striker = makeFigure(lib, S, false); striker.mesh.gloves.visible = false; striker.mesh.sleeves.visible = false;
  const setMap = (m, t) => { m.map?.dispose(); m.map = t; m.needsUpdate = true; };
  let dressed = '';
  function outfit(f, o, look, seed) {
    setMap(f.M.shirt, shirtTexture(lib.cloth, o)); f.M.shorts.color.set(o.shorts); f.M.socks.color.set(o.socks); f.M.sleeves.color.set(o.shirt); f.M.boots.color.set(o.boots);
    f.M.skin.color.set(look.skin).multiplyScalar(1.12); f.M.hair.color.set(look.hair); f.tint.hair.value.set(look.hair); f.tint.beard.value = look.beard; f.tint.scalp.value = .82;
  }
  function dress(sp, kp, si) {
    const key = JSON.stringify([sp.name, sp.kit, kp.name, si]); if (key === dressed) return; dressed = key; const k = kits[sp.kit], g = keepers[1 - si];
    outfit(striker, { shirt: k.shirt, shorts: k.shorts, socks: k.socks, trim: k.trim, ink: k.ink, style: k.style, name: sp.name, num: '9', boots: si ? '#ff5a36' : '#dff23a' }, LOOKS[si]);
    outfit(keeper, { ...g, style: 'shards', name: kp.name, num: '1', boots: '#f4f6f8' }, LOOKS[3 - si]); keeper.M.gloves.color.set(g.glove);
  }

  /* confetti */
  const CN = 220, conf = new T.InstancedMesh(new T.PlaneGeometry(.07, .11), new T.MeshBasicMaterial({ side: T.DoubleSide }), CN); conf.frustumCulled = false; conf.visible = false; S.add(conf); const cp = Array.from({ length: CN }, () => ({ p: V(), v: V(), r: Math.random() * 6 })); let confT = 0;
  function party(a, b) { if (calm) return; const c = new T.Color(); cp.forEach((q, i) => { const s = i % 2 ? 1 : -1; q.p.set(s * (4.4 + Math.random()), .4, -.5 + Math.random()); q.v.set(-s * (1 + Math.random() * 4), 6 + Math.random() * 5, Math.random() * 4); conf.setColorAt(i, c.set([a, b, '#ffd52e', '#fff'][i % 4])); }); conf.instanceColor.needsUpdate = true; conf.visible = true; confT = 5; }

  /* action */
  const RUN = 1.1, KICK = clips.kick.at / RUN, gk = makeKeeper(keeper.bind); 
  const kickPose = (t, f) => { const c = clips.kick.sample(t < KICK ? t * RUN : clips.kick.at + t - KICK); return f > 0 ? c : mirror(c); };
  let dry = false, shot = null, mood = 'menu', foot = 1, footX = 1, bv = V(), held = false, camP = V(-9, 9, 24), camL = V(0, 3, -8), shake = 0, cut = false;
  const flight = p => mix(.82, .44, clamp(p, 0, 1));
  const act = (s, t) => { if (s.replay) return KICK - .34 + t * .42; const a = s.hitAt - .3; return t < a ? t : t < a + .3 / .42 ? a + (t - a) * .42 : s.hitAt + (t - a - .3 / .42); };
  function rest() { shot = null; held = false; ball.position.set(0, .115, 11); ball.rotation.set(.4, .3, 0); bv.set(0, 0, 0); trail.forEach(m => { m.visible = false; m.userData.p = null; }); }
  function keeperPose(t, now, dt) { // t = seconds since the keeper's first move, null while waiting
    const look = ball.position.clone(), w = calm ? 0 : now / 1000; look.z = Math.max(look.z, 1.3); if (t == null || t < 0) { const set = t == null ? 0 : ease((t + .5) / .45); keeper.apply(gk.idle(w, set, look), dt); } else keeper.apply(shot.plan.pose(t, look), dt); }
  function strikerPose(a, now, res, dt) {
    if (a == null) { const m = (1 - footX) / 2, base = kickPose(0, 1), p = m <= .001 ? base : m >= .999 ? mirror(base) : blend(base, mirror(base), ease(m)); if (!calm) { const b = Math.sin(now / 900), q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), b * .012); for (const k of ['spine2', 'spine3', 'neck', 'head']) p.q[k].premultiply(q); p.p.x += Math.sin(now / 1500) * .006; } striker.apply(p, dt); return; }
    let p = kickPose(a, footX); const from = shot.hitAt + (res ? .16 : .3);
    if (a > from) { const c = res ? clips.joy : clips.woe; shot.spot ??= kickPose(from + .12, footX).p.clone(); const e = c.sample(Math.min(a - from, c.length)); e.p.x += shot.spot.x; e.p.z += shot.spot.z; p = blend(p, e, ease((a - from) / .4)); }
    striker.apply(p, dt);
  }
  const aim = () => { const [x, y] = TARGET[shot.z]; if (shot.miss === 'bar') return [x * .93, 2.5]; if (shot.miss === 'post') return [Math.sign(x) * 3.72, y * .8]; if (shot.miss === 'over') return [x * .95, 3.05 + shot.seed * .5]; if (shot.miss === 'wide') return [Math.sign(x) * (4.15 + shot.seed * .4), y]; return [x, y]; };
  function moveBall(a, dt) {
    const [tx, ty] = shot.aim, s = (a - KICK) / (shot.hitAt - KICK), zc = shot.miss ? 0 : .5; if (s < 0) return;
    if (s < 1) { const curl = ((shot.z % 3 - 1) * -.3 - footX * .22) * (1.1 - shot.p * .6), hi = (shot.z < 3 ? .42 : .16) * (1.3 - shot.p * .6); ball.position.set(tx * s + curl * Math.sin(s * Math.PI), .115 + (ty - .115) * s + Math.sin(s * Math.PI) * hi, mix(11, zc, s)); ball.rotateOnWorldAxis(V(-1, footX * .9, 0).normalize(), dt * mix(14, 34, shot.p)); return; }
    if (!shot.hit) { shot.hit = 1; ball.position.set(tx, ty, zc); const d = shot.z % 3 - 1, sp = 10.5 / (shot.hitAt - KICK) * .8, loud = !shot.replay;
      if (shot.miss === 'bar' || shot.miss === 'post') { loud && snd.post(); shake = .25; bv.set(shot.miss === 'post' ? -d * 3 : d * .8, shot.miss === 'bar' ? 4.5 : 1.5, 8); }
      else if (shot.miss) bv.set(tx * .55, 2.2, -sp);
      else if (shot.goal) { bv.set(tx * .3 + (shot.burst ? d * 1.5 : 0), shot.z < 3 ? -.4 : .25, shot.burst ? -sp * .55 : -sp); if (shot.burst) { loud && snd.glove(); shake = .2; } }
      else { loud && snd.glove(); shake = .16; if (shot.z === 4) held = true; else bv.set(d ? d * (shot.z < 3 ? 3.6 : 4.8) : .9, shot.z < 3 ? 3.4 : 1.9, d ? 1.9 : 3.2); } }
    if (held) { ball.position.lerp(keeper.palms().add(V(0, .02, .06)), .6); return; }
    const p = ball.position; bv.y -= 9.8 * dt; p.addScaledVector(bv, dt);
    if (shot.goal) { const zb = mix(-2, -1, clamp(p.y / 2.5, 0, 1)) - .2 - (shot.net ? 0 : .25 * shot.p); if (p.z < zb) { p.z = zb; if (!shot.net) { shot.net = 1; netHit = { x: p.x, y: p.y, t: 0, f: mix(.4, .85, shot.p) }; shot.replay || snd.net(); shake = Math.max(shake, .12 + .2 * shot.p); } bv.set(bv.x * .12, bv.y * .2, 1.2); } p.x = clamp(p.x, -3.5, 3.5); p.y = Math.min(p.y, 2.3); }
    if (shot.miss && p.z < -7) { p.z = -7; bv.z = 2; bv.x *= .4; }
    if (p.y < .115) { p.y = .115; bv.y = Math.abs(bv.y) * .5; if (bv.y < .5) bv.y = 0; bv.x *= .8; bv.z *= .8; } if (p.y <= .12) { bv.x *= 1 - 1.2 * dt; bv.z *= 1 - 1.2 * dt; }
    ball.rotateOnWorldAxis(V(bv.z, 0, -bv.x + .0001).normalize(), Math.hypot(bv.x, bv.z) * dt / .115);
  }

  /* picture quality: starts high and steps down if the device struggles */
  const forced = new URLSearchParams(location.search).get('quality'), touch = matchMedia('(pointer:coarse)').matches; let Q = forced != null ? +forced : touch && (navigator.hardwareConcurrency || 4) < 6 ? 1 : 2, comp = null, grade, W = 1, H = 1;
  const DPR = [1, 1.35, 2];
  function setQ(q) {
    Q = q; const pr = Math.min(devicePixelRatio, DPR[q]); R.setPixelRatio(pr); key2.castShadow = q > 1; blades.count = [9000, 24000, BL][q]; comp?.dispose(); comp = null;
    if (q > 0) { const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: q > 1 ? 4 : 2 }); comp = new EffectComposer(R, rt); comp.addPass(new RenderPass(S, cam)); comp.addPass(new UnrealBloomPass(new T.Vector2(256, 256), .34, .55, 1.0)); comp.addPass(new OutputPass());
      grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uAsp: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D tDiffuse;uniform float uT,uAsp;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.1);c+=(vec3(.0,.012,.03)*(1.-l))-(vec3(.0,.004,.014)*l);c=mix(c,c*c*(3.-2.*c),.22);vec2 q=(v-.5)*vec2(min(uAsp,1.4),1.1);c*=1.-smoothstep(.38,1.05,length(q))*.42;c+=(fract(sin(dot(v*913.+uT,vec2(12.98,78.23)))*43758.5)-.5)*.018;gl_FragColor=vec4(c,1.);}' }); comp.addPass(grade); }
    size();
  }
  function size() { W = innerWidth; H = innerHeight; R.setSize(W, H, false); if (comp) { comp.setPixelRatio(R.getPixelRatio()); comp.setSize(W, H); grade.uniforms.uAsp.value = W / H; } cam.aspect = W / H; fov(); }
  const fov = () => { const need = 2 * Math.atan((4.35 / 20) / cam.aspect) * 180 / Math.PI; cam.fov = shot?.replay ? (cam.aspect < .9 ? 58 : 40) : clamp(need, 32, 64); cam.updateProjectionMatrix(); };
  addEventListener('resize', size); setQ(Q); rest();

  let last = performance.now(), prevA = 0, slow = 0, seen = 0; const goalP = V(), goalL = V();
  function frame(now) {
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; clock.value = now / 1000; hop.value = Math.max(0, hop.value - dt * .26);
    if (forced == null && !document.hidden && raw < .5) { seen++; slow = slow * .95 + raw * .05; if (seen > 70 && slow > .027 && Q > 0) { seen = 0; slow = 0; setQ(Q - 1); } }
    leds.forEach(t => t.offset.x = calm ? 0 : clock.value * .018); footX += (foot - footX) * Math.min(1, dt * 9); if (shot) footX = foot;
    let a = null;
    if (shot) {
      a = act(shot, (now - shot.t) / 1000); if (!shot.started) { shot.started = 1; prevA = Math.min(a, KICK); } const da = clamp(a - prevA, 0, .06); prevA = a;
      if (a >= KICK && !shot.kicked) { shot.kicked = 1; shot.replay || snd.kick(shot.p); }
      keeperPose(a - shot.hitAt + shot.plan.T, now, shot.posed ? da : 0);
      strikerPose(Math.min(a, 99), now, shot.goal, shot.posed ? da : 0); shot.posed = 1; moveBall(a, da);
      const fly = a > KICK && a < shot.hitAt + .05 && !calm && !shot.replay; if (fly) { for (let i = 9; i > 0; i--) trail[i].userData.p = (trail[i - 1].userData.p || ball.position).clone(); trail[0].userData.p = ball.position.clone(); trail.forEach(m => { m.visible = true; m.position.copy(m.userData.p); }); } else trail.forEach(m => { m.visible = false; m.userData.p = null; });
    } else { keeperPose(null, now, dt); strikerPose(null, now, false, 0); }
    netStep(dt * (shot?.replay ? .4 : 1));
    if (confT > 0) { confT -= dt; const o = new T.Object3D(); cp.forEach((q, i) => { q.v.y -= 5.5 * dt; q.v.multiplyScalar(1 - 1.1 * dt); q.p.addScaledVector(q.v, dt); if (q.p.y < .02) { q.p.y = .02; q.v.set(0, 0, 0); } else q.r += dt * 7; o.position.copy(q.p); o.rotation.set(q.r, q.r * .7, i); o.updateMatrix(); conf.setMatrixAt(i, o.matrix); }); conf.instanceMatrix.needsUpdate = true; if (confT <= 0) conf.visible = false; }
    { const p = flash.geometry.attributes.position, c = flash.geometry.attributes.color; for (let i = 0; i < FL; i++) { fl[i] = Math.max(0, fl[i] - dt * 9); if (!calm && fl[i] === 0 && Math.random() < dt * (shot ? .9 : .16) && seats.length) { const s = seats[rnd(seats.length)][0]; p.setXYZ(i, s.x, s.y + 1, s.z + .3); fl[i] = 1; p.needsUpdate = true; } c.setXYZ(i, fl[i] * 2, fl[i] * 2.1, fl[i] * 2.4); } c.needsUpdate = true; }
    // cameras
    const tall = cam.aspect < .9; let k = 1 - Math.exp(-dt * (shot && a > KICK ? 2.3 : 2.6));
    if (mood === 'menu') { const s = calm ? 0 : Math.sin(now / 5600); goalP.set(s * 3.2, 1.55, tall ? 15.8 : 11.5); goalL.set(tall ? 0 : -2.5, tall ? -.5 : .8, 0); }
    else if (shot?.replay) { const d = shot.z % 3 - 1 || 1, b = ball.position; if (shot.cam === 0) { goalP.set(-d * 1.9, 1.25, -3.7); goalL.set(b.x * .7, b.y * .55 + .55, Math.max(b.z * .4, .6)); } else { goalP.set(d * 5.3, .75, 4.4); goalL.set(d * 1.2 + b.x * .25, 1.05 + b.y * .1, Math.min(b.z * .35, 2.4)); } k = cut ? 1 : 1 - Math.exp(-dt * 7); }
    else if (shot && a > shot.hitAt - .3) { const d = shot.z % 3 - 1; goalP.set(d * 1.1, 2.2, tall ? 16 : 13.8); goalL.set(d * (tall ? .6 : 1.2), tall ? -.5 : .8, 0); }
    else { goalP.set(0, 2.75, 20); goalL.set(0, tall ? -.45 : 1.1, 0); }
    if (!zones.hidden && camP.distanceTo(goalP) > 3) cut = true; // never pick from a moving camera on a slow device
    if (cut) { k = 1; cut = false; } camP.lerp(goalP, k); camL.lerp(goalL, k); shake = Math.max(0, shake - dt * .5); cam.position.copy(camP); if (!calm) { cam.position.x += Math.sin(now / 900) * .015 + (Math.random() - .5) * shake * .5; cam.position.y += Math.sin(now / 1100) * .012 + (Math.random() - .5) * shake * .5; } cam.lookAt(camL);
    if (!zones.hidden) { cam.updateMatrixWorld(); const p = V(-3.66, 2.44, 0).project(cam), q = V(3.66, 0, 0).project(cam), st = zones.style; st.left = (p.x + 1) / 2 * W + 'px'; st.top = (1 - p.y) / 2 * H + 'px'; st.width = (q.x - p.x) / 2 * W + 'px'; st.height = (p.y - q.y) / 2 * H + 'px'; }
    if (dry) return;
    if (comp) { grade.uniforms.uT.value = now % 1000 / 1000; comp.render(); } else R.render(S, cam);
  }
  function begin(o, replay) {
    held = false; bv.set(0, 0, 0); ball.position.set(0, .115, 11); netHit = null; for (let i = 0; i < bp.count; i++) bp.setZ(i, base[i][2]); bp.needsUpdate = true;
    shot = { p: .6, seed: .3, ...o, t: performance.now(), replay }; shot.goal = !!o.goal; shot.hitAt = KICK + flight(shot.p); shot.aim = aim(); foot = o.foot === 'L' ? -1 : 1; footX = foot;
    // the keeper heads for the ball when he has guessed right, otherwise for the middle of his spot
    const right = shot.k === shot.z && !shot.miss, g = right ? shot.aim : TARGET[shot.k]; shot.plan = gk.plan(shot.k, V(g[0], g[1], .5));
    if (replay) { shot.cam = Math.abs(shot.z % 3 - 1) && shot.seed > .5 ? 1 : 0; cut = true; fov(); }
    nets.forEach(m => m.opacity = replay && shot.cam === 0 ? .38 : .8);
  }
  dressCrowd('#d8262f', '#1f55d6');
  R.setAnimationLoop(frame);
  return {
    dress, dressCrowd, party, frame, scene: S, cam, renderer: R, parts: { keeper, striker, lib }, setQ,
    rest() { const was = shot?.replay; rest(); if (was) { cut = true; fov(); } }, mood(m, intro) { mood = m; if (intro && !calm) { camP.set(-10, 7.5, 23); camL.set(3, 4, -9); } }, foot(f) { foot = f === 'L' ? -1 : 1; }, roar(v) { hop.value = calm ? 0 : v; },
    // o: {z, k, p, foot, goal, miss, burst, seed}; returns ms until the ball arrives
    shoot(o) { begin(o); return (shot.hitAt - .3 + .3 / .42) * 1000 + 30; }, replay(o) { begin(o, true); return 2900; },
    dry(v) { dry = v; }, // tests: advance without drawing
    loop(on) { R.setAnimationLoop(on ? frame : null); },
  };
}
