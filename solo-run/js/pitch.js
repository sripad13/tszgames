// Solo Run: everything you see in 3D. Players, kits and crowd pictures come from the penalty game's files.
import * as T from 'three';
import { loadPlayers, makeFigure, shirtTexture, canvasTex, FONT } from '../../penalty-shootout/js/stage.js';
import { loadMotion, makeSolver, blend } from '../../penalty-shootout/js/motion.js';
import { LAP, LANE, speedAt, ghostX } from './game.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const asset = f => new URL('../../penalty-shootout/assets/' + f, import.meta.url).href;
const LOOKS = [{ skin: '#d9a27e', hair: '#2a1a12', beard: .55 }, { skin: '#8d5a3c', hair: '#0e0a09', beard: .35 }, { skin: '#e6b696', hair: '#5a3820', beard: .1 }, { skin: '#6b422c', hair: '#0b0808', beard: .8 }];
const RIVALS = [{ shirt: '#f2f3f5', trim: '#20283a', ink: '#20283a', shorts: '#20283a', socks: '#f2f3f5', style: 'pins' }, { shirt: '#1d6fd8', trim: '#ffffff', ink: '#ffffff', shorts: '#ffffff', socks: '#1d6fd8', style: 'hoops' }, { shirt: '#15171c', trim: '#ff7a2f', ink: '#ffffff', shorts: '#15171c', socks: '#15171c', style: 'shards' }];

/* sprint cycle: joint angles over one stride, 0 = this foot lands */
const loop = keys => p => { p = ((p % 1) + 1) % 1; let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++; const [a, x] = keys[i], [b, y] = keys[i + 1]; return x + (y - x) * ease((p - a) / (b - a)); };
const FLEX = loop([[0, .55], [.16, .12], [.34, -.42], [.46, -.3], [.78, 1.12], [.9, .95], [1, .55]]), KNEE = loop([[0, .28], [.13, .55], [.34, .22], [.6, 1.95], [.76, 1.35], [.92, .4], [1, .28]]), POINT = loop([[0, -.05], [.16, -.22], [.36, .65], [.55, .8], [.85, .1], [1, -.05]]);

export async function build({ canvas, calm }) {
  const [lib, clips] = await Promise.all([loadPlayers(), loadMotion(asset('motion.bin'))]);
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 420); S.fog = new T.Fog('#f0b98a', 70, 330);
  const mat = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .85, ...o });

  /* late-afternoon sky */
  const skyT = canvasTex(1024, 512, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); for (const [p, c] of [[0, '#2f6db5'], [.28, '#76a9d6'], [.42, '#f3cf9f'], [.5, '#ffb271'], [1, '#d98d5c']]) a.addColorStop(p, c); g.fillStyle = a; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { const x = (i * 173) % w, y = h * (.2 + ((i * 61) % 100) / 100 * .23), r = 30 + (i * 37) % 80; g.fillStyle = `rgba(255,${214 + i % 30},${178 + i % 40},.13)`; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + (k - 2) * r * .6, y + (k % 2) * 4, r, r * .12, 0, 0, 7); g.fill(); } } });
  const sky = new T.Mesh(new T.SphereGeometry(380, 32, 24), new T.MeshBasicMaterial({ map: skyT, side: T.BackSide, fog: false, toneMapped: false })); S.add(sky);
  { const e = new T.Scene(), pm = new T.PMREMGenerator(R); e.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ map: skyT, side: T.BackSide }))); const g = new T.Mesh(new T.CircleGeometry(19, 24), new T.MeshBasicMaterial({ color: '#3d6b26' })); g.rotation.x = -Math.PI / 2; g.position.y = -1.5; e.add(g); S.environment = pm.fromScene(e, .03).texture; S.environmentIntensity = .55; }
  S.add(new T.HemisphereLight('#cfe2ff', '#4a5a26', .75));
  const sun = new T.DirectionalLight('#ffd3a0', 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 16, bottom: -20, near: 1, far: 90 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; S.add(sun, sun.target);
  const rim = new T.DirectionalLight('#9fc0ff', .8); rim.position.set(20, 14, 30); S.add(rim);

  /* pitch: 60 m wide, goals 105 m apart. The player runs from z = 0 towards the goal at z = -105 */
  const PW = 76, PL = 150, Z0 = 20;
  const grass = canvasTex(1024, 2048, (g, w, h) => { const X = x => (x + PW / 2) / PW * w, Y = z => (z + PL - Z0) / PL * h, kx = w / PW, ky = h / PL;
    for (let i = -8; i < 30; i++) { g.fillStyle = i % 2 ? '#3f7527' : '#548d33'; g.fillRect(0, Y(-i * 5.25 - 5.25), w, 5.25 * ky + 1); }
    for (let i = 0; i < 90000; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(20,50,8,.16)' : 'rgba(205,225,120,.1)'; g.fillRect(Math.random() * w, Math.random() * h, 1.2, 2.4); }
    g.strokeStyle = g.fillStyle = 'rgba(244,246,236,.95)'; const L = (...p) => { g.beginPath(); p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Y(z))); g.stroke(); }, ring = (x, z, r, a = 0, b = 7) => { g.beginPath(); g.ellipse(X(x), Y(z), r * kx, r * ky, 0, a, b); g.stroke(); }; g.lineWidth = 2.2;
    L([-30, 0], [30, 0], [30, -LAP], [-30, -LAP], [-30, 0]); L([-30, -LAP / 2], [30, -LAP / 2]); ring(0, -LAP / 2, 9.15);
    for (const [z, d] of [[0, -1], [-LAP, 1]]) { L([-20.16, z], [-20.16, z + d * 16.5], [20.16, z + d * 16.5], [20.16, z]); L([-9.16, z], [-9.16, z + d * 5.5], [9.16, z + d * 5.5], [9.16, z]); ring(0, z + d * 11, 9.15, d > 0 ? .645 : Math.PI + .645, d > 0 ? Math.PI - .645 : 2 * Math.PI - .645); g.beginPath(); g.arc(X(0), Y(z + d * 11), 2.4, 0, 7); g.fill(); } });
  const bumpT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#777'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * w, Math.random() * h, 1.3, 4); } }); bumpT.colorSpace = T.NoColorSpace; bumpT.wrapS = bumpT.wrapT = T.RepeatWrapping; bumpT.repeat.set(40, 80);
  const pitch = new T.Mesh(new T.PlaneGeometry(PW, PL), mat('#fff', { map: grass, bumpMap: bumpT, bumpScale: 3, roughness: .95, envMapIntensity: .4 })); pitch.rotation.x = -Math.PI / 2; pitch.position.z = Z0 - PL / 2; pitch.receiveShadow = true; S.add(pitch);
  // grass blades travel with the camera, snapped to a grid so they never seem to slide
  const BL = 15000, BZ = 24, bladeG = new T.BufferGeometry(); bladeG.setAttribute('position', new T.Float32BufferAttribute([-.009, 0, 0, .009, 0, 0, .004, .05, .015], 3)); bladeG.setAttribute('normal', new T.Float32BufferAttribute([0, 1, .1, 0, 1, .1, 0, 1, .1], 3));
  const bladeSets = [0, 1].map(() => { const m = new T.InstancedMesh(bladeG, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8, color: '#5f9a38' }), BL / 2), o = new T.Object3D(); m.frustumCulled = false; m.receiveShadow = true; for (let i = 0; i < BL / 2; i++) { o.position.set((Math.random() - .5) * 19, 0, -Math.random() * BZ / 2); o.rotation.set((Math.random() - .5) * .8, Math.random() * 6.3, (Math.random() - .5) * .8); o.scale.setScalar(.5 + Math.random() * .7); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } S.add(m); return m; });

  /* goals */
  const post = mat('#fbfcff', { roughness: .25 }), netT = canvasTex(64, 64, g => { g.clearRect(0, 0, 64, 64); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(0, 0, 64, 64); }); netT.wrapS = netT.wrapT = T.RepeatWrapping;
  const net = (G, p, rx, ry) => { const g = new T.BufferGeometry(), t = netT.clone(); t.repeat.set(rx, ry); g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); G.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false }))); };
  for (const [z, r] of [[-LAP, 0], [0, Math.PI]]) { const G = new T.Group(); G.position.z = z; G.rotation.y = r; const P = (len, x, y, rz) => { const m = new T.Mesh(new T.CylinderGeometry(.065, .065, len, 16), post); m.position.set(x, y, 0); m.rotation.z = rz; m.castShadow = true; G.add(m); }; P(2.5, -3.72, 1.25, 0); P(2.5, 3.72, 1.25, 0); P(7.56, 0, 2.5, Math.PI / 2);
    net(G, [[-3.72, 0, -2.2], [3.72, 0, -2.2], [3.72, 2.5, -1.1], [-3.72, 2.5, -1.1]], 42, 15); net(G, [[-3.72, 2.5, -1.1], [3.72, 2.5, -1.1], [3.72, 2.5, 0], [-3.72, 2.5, 0]], 42, 7); for (const x of [-3.72, 3.72]) net(G, [[x, 0, 0], [x, 0, -2.2], [x, 2.5, -1.1], [x, 2.5, 0]], 12, 15); S.add(G); }

  /* boards, stands and crowd */
  const ads = canvasTex(2048, 64, (g, w, h) => { const A = [['SOLO RUN', '#ffd23f', '#3a1230'], ['THE SPORTZINE', '#3a1230', '#fff'], ['BEAT ONE MORE', '#e4472b', '#fff'], ['TODAY’S RUN', '#fff', '#c2321a']]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 46px ${FONT}`; A.forEach((a, i) => { g.fillStyle = a[1]; g.fillRect(i * w / 4, 0, w / 4, h); g.fillStyle = a[2]; g.fillText(a[0], (i + .5) * w / 4, h / 2 + 2, w / 4 - 40); }); });
  const board = (x, z, ry, len) => { const t = ads.clone(); t.wrapS = T.RepeatWrapping; t.repeat.x = len / 30; const m = new T.Mesh(new T.PlaneGeometry(len, .95), new T.MeshStandardMaterial({ map: t, roughness: .6 })); m.position.set(x, .48, z); m.rotation.y = ry; S.add(m); };
  board(-32, -LAP / 2, Math.PI / 2, 120); board(32, -LAP / 2, -Math.PI / 2, 120); board(0, -LAP - 6, 0, 64); board(0, 12, Math.PI, 64);
  const seats = [], conc = mat('#b89f8c'), dark = mat('#5b3040'), roofM = new T.MeshBasicMaterial({ color: '#c98f6e' });
  const bowl = (cx, cz, ry, len, rows) => { const G = new T.Group(); G.position.set(cx, 0, cz); G.rotation.y = ry; S.add(G); const box = (w, h, d, x, y, z, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); G.add(o); return o; };
    box(len, 1.3, .3, 0, .65, .5, dark); for (let r = 0; r < rows; r++) { const y = 1 + r * .62 + (r > 8 ? 2 : 0), z = -r * 1.05; box(len, .62, 1.1, 0, y - .31, z, conc); for (let x = -len / 2 + .4; x < len / 2 - .3; x += .78) { if (Math.random() < .05 || Math.abs(((x + 200) % 14) - 7) < .55) continue; seats.push([V(x + (Math.random() - .5) * .2, y, z + .15).applyAxisAngle(V(0, 1, 0), ry).add(G.position), ry]); } }
    box(len, 2.6, .4, 0, 7.2, -8.9, dark); const top = 1 + rows * .62 + 2; box(len, top + 7, .4, 0, (top + 7) / 2, -rows * 1.05 - .4, dark); const roof = box(len + 2, .35, 13, 0, top + 6.6, -rows * 1.05 + 5.6, roofM); roof.rotation.x = -.09; };
  bowl(-34, -LAP / 2, Math.PI / 2, 124, 15); bowl(34, -LAP / 2, -Math.PI / 2, 124, 15); bowl(0, -LAP - 9, 0, 70, 17); bowl(0, 15, Math.PI, 70, 12);
  const TL = new T.TextureLoader(), [cT, cM] = await Promise.all(['crowd.webp', 'crowdmask.webp'].map(f => TL.loadAsync(asset(f)).catch(() => null)));
  const hop = { value: 0 }, clock = { value: 0 }, N = seats.length;
  if (cT) { cT.colorSpace = T.SRGBColorSpace; const cg = new T.PlaneGeometry(1.05, 1.55); cg.translate(0, .66, 0); const aV = new Float32Array(N * 2), cm = new T.MeshBasicMaterial({ map: cT, alphaTest: .45, side: T.DoubleSide });
    cm.onBeforeCompile = s => { Object.assign(s.uniforms, { uHop: hop, uT: clock, uMask: { value: cM } }); s.vertexShader = 'attribute vec2 aV;uniform float uHop,uT;varying vec2 vC;varying float vS;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph=fract(aV.y*7.31),up=step(ph*.9+.06,uHop);transformed.y+=abs(sin(uT*(3.6+ph*2.6)+ph*6.28))*(.03+uHop*.28);float row=up>.5?1.:(ph>.78?2.:0.);if(row==1.&&ph<.3)row=2.;vC=vec2((uv.x+aV.x)/8.,1.-(1.-uv.y+row)/3.);vS=.62+.3*ph;`);
      s.fragmentShader = 'varying vec2 vC;varying float vS;uniform sampler2D uMask;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx=texture2D(map,vC);float mk=texture2D(uMask,vC).r;diffuseColor=vec4(tx.rgb*vS*vec3(1.08,.98,.86),tx.a);').replace('#include <color_fragment>', '#if defined(USE_COLOR)||defined(USE_COLOR_ALPHA)\ndiffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vColor.rgb*1.2,mk);\n#endif'); };
    const crowd = new T.InstancedMesh(cg, cm, N), o = new T.Object3D(), c = new T.Color(), cols = ['#e4472b', '#ffd23f', '#e4472b', '#f4efe6', '#7b2350', '#ff8a3c', '#3b5b9a']; seats.forEach(([p, ry], i) => { o.position.copy(p); o.rotation.y = ry; o.updateMatrix(); crowd.setMatrixAt(i, o.matrix); crowd.setColorAt(i, c.set(cols[(i * 73 + (i >> 3)) % 7])); aV[i * 2] = Math.random() * 8 | 0; aV[i * 2 + 1] = Math.random(); }); cg.setAttribute('aV', new T.InstancedBufferAttribute(aV, 2)); crowd.frustumCulled = false; S.add(crowd); }

  /* people */
  const wear = (f, k, look, name, num, boots) => { f.M.shirt.map?.dispose(); f.M.shirt.map = shirtTexture(lib.cloth, { ...k, name, num }); f.M.shirt.needsUpdate = true; f.M.shorts.color.set(k.shorts); f.M.socks.color.set(k.socks); f.M.sleeves.color.set(k.shirt); f.M.boots.color.set(boots); f.M.skin.color.set(look.skin).multiplyScalar(1.1); f.M.hair.color.set(look.hair); f.tint.hair.value.set(look.hair); f.tint.beard.value = look.beard; f.tint.scalp.value = .82; };
  const person = alt => { const f = makeFigure(lib, S, alt); if (!alt) f.mesh.gloves.visible = f.mesh.sleeves.visible = false; return f; };
  const me = person(), keeper = person(true), men = Array.from({ length: 7 }, () => person()), ghost = person(), solve = makeSolver(me.bind);
  const gm = new T.MeshBasicMaterial({ color: '#c9f4ff', transparent: true, opacity: .42 }); for (const m of Object.values(ghost.mesh)) { m.material = gm; m.castShadow = false; } ghost.holder.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.visible = false; }); ghost.holder.visible = false;
  const shirts = RIVALS.map((k, i) => ['4', '5', '6'].map((n, j) => null)); // filled when first needed
  let rivalKit = -1; const names = ['Brick', 'Stopper', 'Wall'];
  function dressRivals(n) { n %= RIVALS.length; if (n === rivalKit) return; rivalKit = n; const k = RIVALS[n]; men.forEach((f, i) => { const j = i % 3, t = shirts[n][j] ??= shirtTexture(lib.cloth, { ...k, name: names[j], num: String(4 + j) }), L = LOOKS[(i + 1) % 4]; f.M.shirt.map = t; f.M.shirt.needsUpdate = true; f.M.shorts.color.set(k.shorts); f.M.socks.color.set(k.socks); f.M.boots.color.set('#f4f6f8'); f.M.skin.color.set(L.skin).multiplyScalar(1.1); f.M.hair.color.set(L.hair); f.tint.hair.value.set(L.hair); f.tint.beard.value = L.beard; f.tint.scalp.value = .82; }); }
  dressRivals(0); wear(keeper, { shirt: '#27c06a', trim: '#0a4a27', ink: '#fff', shorts: '#0a4a27', socks: '#27c06a', style: 'shards' }, LOOKS[2], 'Keeper', '1', '#fff'); keeper.M.gloves.color.set('#fff');
  const ballTex = canvasTex(512, 256, (g, w, h) => { const f = (1 + Math.sqrt(5)) / 2, vs = [], n = a => { const l = Math.hypot(...a); return a.map(v => v / l); }; for (const s of [-1, 1]) for (const t of [-f, f]) vs.push(n([0, s, t]), n([s, t, 0]), n([t, 0, s])); const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const th = y / h * Math.PI, ph = x / w * 2 * Math.PI, p = [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]; let a = -1; for (const q of vs) a = Math.max(a, q[0] * p[0] + q[1] * p[1] + q[2] * p[2]); const c = a > .945 ? [58, 18, 48] : a > .93 ? [255, 170, 40] : [248, 247, 244], i = (y * w + x) * 4; im.data.set([...c, 255], i); } g.putImageData(im, 0, 0); });
  const ball = new T.Mesh(new T.SphereGeometry(.125, 32, 20), mat('#fff', { map: ballTex, roughness: .3 })); ball.castShadow = true; S.add(ball);

  /* poses, in the figure's own space, facing +z */
  const ankle = s => me.bind['foot_' + s].y, toe = {}; for (const s of 'lr') toe[s] = me.bind['toe_' + s].clone().sub(me.bind['foot_' + s]);
  const LOOK = V(0, 1.2, 9);
  function runPose(ph, { side = 0, h = 0, arms = 1 } = {}) {
    const sw = Math.sin(ph * 2 * Math.PI + .5), lean = .2, L = p => ({ flex: FLEX(p), abd: .03, knee: KNEE(p), point: POINT(p) }), hand = (g, k) => { const f = (k + 1) / 2; return V(g * mix(.36, .17, f), mix(.98, 1.22, f), mix(-.24, .4, f)); };
    const o = { p: V(0, .9, 0), roll: -side * .22, yaw: sw * .1, pitch: .1, lean, bend: -side * .05, twist: -sw * .24, look: LOOK, wrist: 0, hands: { l: hand(1, -sw * arms), r: hand(-1, sw * arms) }, elbows: { l: V(.55, -.4, -1), r: V(-.55, -.4, -1) }, feet: { r: { w: 0 }, l: { w: 0 } }, legs: { r: L(ph), l: L(ph + .5) } };
    if (h > 0) { const k = ease(h / .5); o.legs.r = { flex: mix(o.legs.r.flex, 1.25, k), abd: .1, knee: mix(o.legs.r.knee, 1.5, k), point: .3 }; o.legs.l = { flex: mix(o.legs.l.flex, .5, k), abd: .12, knee: mix(o.legs.l.knee, 1.75, k), point: .7 }; o.hands.l.lerp(V(.62, 1.35, .1), k); o.hands.r.lerp(V(-.62, 1.35, .1), k); }
    const r = solve(o); let low = 9; for (const s of 'lr') { const f = r.at['foot_' + s]; low = Math.min(low, f.y - ankle(s), f.y + toe[s].clone().applyQuaternion(r.q['foot_' + s]).y - (ankle(s) + toe[s].y)); }
    r.p.y += (h > 0 ? h : .05 * Math.max(0, Math.sin((ph * 2 - .36) * 2 * Math.PI))) - low; return r;
  }
  function guardPose(t, vx, reachSide, k) { // jockeying, then lunging to one side
    const b = Math.sin(t * 9) * clamp(Math.abs(vx), 0, 1), W = .3, y = mix(.8, .62, k), foot = g => { const lead = g === reachSide ? k : 0; return { toe: V(g * W + reachSide * lead * .75, .012 + Math.max(0, g * b) * .1, .12 + lead * .12), heel: Math.max(0, g * b) * .3 + (g !== reachSide ? k * .7 : 0), out: .3 }; };
    return solve({ p: V(reachSide * k * .32, y, 0), roll: -reachSide * k * .15, yaw: reachSide * k * .25, pitch: .28, lean: .48, bend: 0, twist: 0, look: V(0, .6, 5), wrist: -.2, hands: { l: V(.55 + k * .1, 1 + b * .04, .28), r: V(-.55 - k * .1, 1 - b * .04, .28) }, elbows: { l: V(.8, -.5, -.6), r: V(-.8, -.5, -.6) }, feet: { l: foot(1), r: foot(-1) } }); }
  const slidePose = k => solve({ p: V(0, mix(.72, .21, k), 0), roll: .12 * k, yaw: 0, pitch: mix(.1, -1.0, k), lean: mix(.3, -.75, k), bend: 0, twist: .2, look: V(0, .4, 6), wrist: 0, hands: { l: V(.45, mix(1, .1, k), mix(.2, -.55, k)), r: V(-.6, mix(1.1, .85, k), .1) }, elbows: { l: V(.6, -.2, -1), r: V(-.8, -.4, -.4) }, feet: { l: { w: 0 }, r: { w: 0 } }, legs: { r: { flex: mix(.9, .42, k), abd: .05, knee: mix(1, .05, k), point: .2 }, l: { flex: mix(-.3, 1.0, k), abd: .15, knee: mix(1, 1.75, k), point: .5 } } });
  const fallPose = k => solve({ p: V(.1 * k, mix(.86, .16, k), 0), roll: .5 * Math.sin(k * 3), yaw: 0, pitch: mix(.1, 1.45, k), lean: mix(.2, 1.5, k), bend: 0, twist: .3 * (1 - k), look: V(0, .3, 6), wrist: -.4, hands: { l: V(.35, mix(1.1, .08, k), mix(.3, .95, k)), r: V(-.35, mix(1, .08, k), mix(.4, .85, k)) }, elbows: { l: V(.8, .2, -.3), r: V(-.8, .2, -.3) }, feet: { l: { w: 0 }, r: { w: 0 } }, legs: { l: { flex: .1, abd: .1, knee: .5 + .3 * Math.sin(k * 5), point: .7 }, r: { flex: .2, abd: .1, knee: .3, point: .7 } } });

  /* confetti */
  const CN = 240, conf = new T.InstancedMesh(new T.PlaneGeometry(.09, .14), new T.MeshBasicMaterial({ side: T.DoubleSide }), CN), cp = Array.from({ length: CN }, () => ({ p: V(), v: V(), r: 0 })); conf.frustumCulled = conf.visible = false; S.add(conf); let confT = 0; const O = new T.Object3D();
  function party(z) { if (calm) return; const c = new T.Color(); cp.forEach((q, i) => { const s = i % 2 ? 1 : -1; q.p.set(s * (5 + Math.random()), .4, z + Math.random() * 3); q.v.set(-s * (1 + Math.random() * 5), 6 + Math.random() * 5, Math.random() * 4); q.r = Math.random() * 6; conf.setColorAt(i, c.set(['#ffd23f', '#e4472b', '#fff', '#ff8a3c'][i % 4])); }); conf.instanceColor.needsUpdate = true; conf.visible = true; confT = 5; }

  /* picture size and quality */
  let Q = matchMedia('(pointer:coarse)').matches ? 1 : 2, slow = 0, seen = 0; const q0 = new URLSearchParams(location.search).get('quality'); if (q0 != null) Q = +q0;
  function size() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; R.setPixelRatio(Math.min(devicePixelRatio, [1, 1.4, 2][Q])); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = cam.aspect < .8 ? 66 : 50; cam.updateProjectionMatrix(); bladeSets.forEach(b => { b.count = BL / 2 * [.3, .65, 1][Q]; }); }
  addEventListener('resize', size); size();

  let ph = 0, lastD = 0, camX = 0, spin = 0, bx = 0, mood = 'menu', moodT = 0; const camP = V(3, 1.4, -9), camL = V(0, 1, 0), wantP = V(), wantL = V(), tag = V();
  const lean = { v: 0 };
  /* st: { run, rival, mood: menu | run | goal | down, t }.  Returns the ghost's place on screen for its name tag. */
  function draw(st, dt, now) {
    clock.value = now / 1000; hop.value = Math.max(.02, hop.value - dt * .2); const r = st.run, D = r.D, d = st.mood === 'goal' ? LAP : D % LAP, z = -d, tall = cam.aspect < .8;
    if (q0 == null && dt > 0 && !document.hidden) { seen++; slow = slow * .95 + dt * .05; if (seen > 80 && slow > .027 && Q > 0) { Q--; seen = 0; slow = 0; size(); } }
    if (st.mood !== mood) { mood = st.mood; moodT = 0; } moodT += dt; const v = speedAt(D), snap = Math.abs(d - lastD) > 6; lastD = d;
    if (mood === 'run' || mood === 'menu') ph += dt * v / 4.5; lean.v += (clamp(r.vx / 9.5, -1, 1) - lean.v) * Math.min(1, dt * 12);
    // the player
    me.holder.position.set(r.x, 0, z); me.holder.rotation.y = Math.PI;
    if (mood === 'goal') { me.holder.rotation.y = Math.PI; const j = clips.joy.sample(Math.min(clips.joy.length, .3 + moodT)); j.p.x *= .4; j.p.z *= .4; me.apply(j, dt); }
    else if (mood === 'down') { const k = ease(moodT / .5); me.holder.position.z -= 2.4 * (1 - Math.exp(-moodT * 3)); me.apply(fallPose(k), dt); }
    else { me.holder.rotation.y = Math.PI - lean.v * .35; me.apply(runPose(ph, { side: -lean.v, h: r.h }), snap ? 0 : dt); }
    // the ball: nudged ahead every other step, lofted when you jump
    const touch = .72 + .42 * Math.abs(Math.sin(ph * Math.PI)); bx += (r.x + lean.v * .35 - bx) * Math.min(1, dt * 14); if (snap) bx = r.x;
    if (mood === 'goal') { ball.position.set(mix(bx, bx * .5, ease(moodT * 2)), .125, -LAP - clamp(.4 + moodT * 5, 0, 1.7)); spin += dt * 6 * Math.exp(-moodT * 2); }
    else if (mood === 'down') { const b = r.by, s = Math.sign((b?.vx || 0) || 1); ball.position.set(bx + s * 5 * (1 - Math.exp(-moodT * 1.6)), .125 + Math.max(0, .5 * Math.sin(moodT * 5)) * Math.exp(-moodT * 3), z - .6 - 1.5 * moodT * Math.exp(-moodT)); spin += dt * 14 * Math.exp(-moodT); }
    else { ball.position.set(bx, .125 + r.h * 1.05, z - touch); spin += dt * v / .125 * .55; }
    ball.rotation.set(-spin, .3, 0);
    // defenders: the nearest ones get a body
    const show = st.mood === 'menu' ? [] : r.defs.filter(o => o.kind !== 'keeper' && o.D - D > -7 && o.D - D < 46).sort((a, b) => a.D - b.D).slice(0, men.length); dressRivals(Math.floor(D / LAP));
    men.forEach((f, i) => { const o = show[i]; f.holder.visible = !!o; if (o) body(f, o, D, dt, now, i); }); const k = st.mood === 'menu' ? null : r.defs.find(o => o.kind === 'keeper'); keeper.holder.visible = !!k && k.D - D < 70; if (k && keeper.holder.visible) body(keeper, k, D, dt, now, 9);
    // the rival's ghost keeps your pace, so you see every move they made here
    const g = st.rival, dz = g ? g.D - D : 0; ghost.holder.visible = !!g && mood !== 'goal' && mood !== 'menu' && dz > -9; let label = null;
    if (ghost.holder.visible) { const done = dz <= 0, gd = done ? g.D : D, x = ghostX(g.path, gd), side = Math.abs(x - r.x) < .7 ? (x >= r.x ? .7 : -.7) : 0; ghost.holder.position.set(x + side, 0, -(gd % LAP) - .2); if (Math.floor(gd / LAP) !== Math.floor(D / LAP)) ghost.holder.visible = false; ghost.holder.rotation.y = Math.PI; ghost.apply(done ? fallPose(ease(-dz / 5)) : runPose(ph + .23), 0); tag.copy(ghost.holder.position).setY(done ? .9 : 2.15); }
    // cameras
    let rate = 1 - Math.exp(-dt * 7);
    if (mood === 'menu') { const s = calm ? 0 : Math.sin(now / 4200) * .5; const pk = st.peek && tall; wantP.set(r.x + (tall ? 1.4 : 2.6) + s, tall ? 1.15 : 1.0, z - (pk ? 6.4 : tall ? 4.9 : 4.2)); wantL.set(r.x + (tall ? 0 : 1.5), pk ? -1.35 : tall ? .55 : 1.0, z); rate = snap ? 1 : 1 - Math.exp(-dt * 30); }
    else if (mood === 'goal') { wantP.set(r.x + 2.4, 1.5, z + 4.6); wantL.set(r.x * .8, 1.15, z - .5); rate = 1 - Math.exp(-dt * 4); }
    else if (mood === 'down') { wantP.set(r.x * .8 + 1.4, 2.4, z + 4.2); wantL.set(r.x, .4, z - 1.5); rate = 1 - Math.exp(-dt * 3); }
    else { wantP.set(r.x * (tall ? .92 : .76), tall ? 3.5 : 2.75, z + (tall ? 5.6 : 5.2)); wantL.set(r.x * (tall ? .88 : .66), tall ? .7 : 1.05, z - 6); }
    if (snap || st.cut) rate = 1; if (mood === 'run' && !snap && !st.cut) { camP.z = wantP.z + (camP.z - wantP.z) * Math.exp(-dt * 9); camL.z = wantL.z; } camP.lerp(wantP, rate); camL.lerp(wantL, rate); cam.position.copy(camP); if (mood === 'run' && !calm) cam.position.y += Math.sin(ph * 4 * Math.PI) * .018; cam.up.set(calm ? 0 : lean.v * (mood === 'run' ? .035 : 0), 1, 0); cam.lookAt(camL);
    sky.position.set(cam.position.x, 0, cam.position.z); sun.target.position.set(r.x * .5, 0, z - 6); sun.position.copy(sun.target.position).add(V(-24, 17, -15)); const cell = Math.ceil((cam.position.z + 1) / (BZ / 2)) * BZ / 2; bladeSets[0].position.z = cell; bladeSets[1].position.z = cell - BZ / 2;
    if (confT > 0) { confT -= dt; cp.forEach((q, i) => { q.v.y -= 5.5 * dt; q.v.multiplyScalar(1 - 1.1 * dt); q.p.addScaledVector(q.v, dt); if (q.p.y < .02) { q.p.y = .02; q.v.set(0, 0, 0); } else q.r += dt * 7; O.position.copy(q.p); O.rotation.set(q.r, q.r * .7, i); O.updateMatrix(); conf.setMatrixAt(i, O.matrix); }); conf.instanceMatrix.needsUpdate = true; if (confT <= 0) conf.visible = false; }
    if (!st.dry) R.render(S, cam);
    if (ghost.holder.visible) { cam.updateMatrixWorld(); tag.project(cam); if (tag.z < 1 && Math.abs(tag.x) < 1) label = { x: (tag.x + 1) / 2, y: (1 - tag.y) / 2 }; } return label;
  }
  function body(f, o, D, dt, now, i) { const dz = o.D - D, H = f.holder; f.mesh.shirt.castShadow = f.mesh.skin.castShadow = f.mesh.shorts.castShadow = dz < 20; H.position.set(o.x, 0, -(o.D % LAP));
    const fresh = f.who !== o; f.who = o;
    if (o.kind === 'slide') { const s = Math.sign(o.vx || -o.x) || 1; o.look ??= s; H.rotation.y = o.look * Math.PI / 2; if (!o.go) return f.apply(guardPose(now / 1000 + i, 0, 1, 0), 0); o.k = Math.min(1, (o.k || 0) + dt * 3); const run = runPose(now / 1000 * 2 + i); return f.apply(blend(run, slidePose(1), ease((o.k - .1) * 1.6)), fresh ? 0 : dt); }
    H.rotation.y = clamp(-(o.x) * .02, -.3, .3); const s = Math.sign(o.vx || 1), k = o.go ? ease((o.commit - dz) / 3) : 0; f.apply(guardPose(now / 1000 + i, dz < 27 ? o.vx || 0 : 0, s, k), fresh ? 0 : dt); }
  return { draw, size, party, roar(v) { hop.value = calm ? .1 : v; }, dress(k, name) { wear(me, k, LOOKS[k.look ?? 1], name || 'You', '10', k.boots); }, renderer: R, camera: cam };
}
