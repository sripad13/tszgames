// Everything that happens to the picture after the world is drawn, plus rain and the wet-road mirror.
// LEVEL switches it on step by step, for comparing: 3 haze, 4 contact shading, 5 wet road, 6 lamps that light things,
// 7 beams in the mist, 8 rain and motion blur, 9 film look. Players always get 9.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { rng, clamp } from './track.js';

export const BOXES = 14, LAMPS = 8, BEAMS = 8;
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HEAD = `varying vec2 u;uniform sampler2D tD;uniform mat4 iP,iV;uniform vec2 px;uniform vec3 eye;
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  vec3 vpos(vec2 q){float z=texture2D(tD,q).x;vec4 p=iP*vec4(vec3(q,z)*2.-1.,1.);return p.xyz/p.w;}
  float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n`;

// corners and gaps get less sky: a wide reach (1 m) and a small one (18 cm)
const AO = HEAD + `uniform float pz;void main(){vec3 p=vpos(u);if(-p.z>140.){gl_FragColor=vec4(1.);return;}
  vec3 l=p-vpos(u-vec2(px.x,0.)),r=vpos(u+vec2(px.x,0.))-p,b=p-vpos(u-vec2(0.,px.y)),t=vpos(u+vec2(0.,px.y))-p;vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
  float a0=ign(gl_FragCoord.xy)*6.28318,j=ign(gl_FragCoord.yx+17.),wide=0.,small=0.;p+=n*(.004-p.z*.0012);
  for(int i=0;i<7;i++){float a=a0+float(i)*.8976;vec2 d=vec2(cos(a),sin(a))*vec2(px.x/px.y,1.)*pz/-p.z;
    for(int k=0;k<4;k++){float s=(float(k)+j)/4.;s=.04+s*s*.96;vec3 v=vpos(u+d*s)-p;float q=dot(v,v);wide+=max(0.,dot(n,v)/sqrt(q+1e-5)-.12)*max(0.,1.-q);}
    for(int k=0;k<2;k++){vec3 v=vpos(u+d*.18*(float(k)+j)/2.)-p;float q=dot(v,v);small+=max(0.,dot(n,v)/sqrt(q+1e-6)-.15)*max(0.,1.-q/.0324);}}
  float o=clamp(1.-wide/28.*5.2,0.,1.)*clamp(1.-small/14.*3.2,0.,1.);gl_FragColor=vec4(vec3(mix(o,1.,smoothstep(70.,140.,-p.z))),1.);}`;
// blur that stops at edges; works on shading (r) and on light in the air (rgb)
const SOFT = HEAD + `uniform sampler2D tI;uniform vec2 dir;void main(){float z=vpos(u).z;vec4 s=vec4(0.);float w=0.;for(int i=-3;i<=3;i++){vec2 q=u+dir*px*float(i);float k=exp(-float(i*i)*.16)*exp(-abs(vpos(q).z-z)/(.12-z*.02));s+=texture2D(tI,q)*k;w+=k;}gl_FragColor=s/max(w,1e-4);}`;
// lamps and headlights shining through thin, drifting mist
const AIR = HEAD + `uniform vec3 lamp[${LAMPS}],bp[${BEAMS}],bd[${BEAMS}],bc[${BEAMS}],lampC;uniform float lk[${LAMPS}],bk[${BEAMS}],mist,base,time,frame;
  void main(){vec3 v=vpos(u);float far=length(v),end=min(far,85.);vec3 rd=normalize((iV*vec4(v,0.)).xyz);float st=end/26.,t=st*fract(ign(gl_FragCoord.xy)+frame*.618);vec3 s=vec3(0.);
  for(int i=0;i<26;i++){vec3 p=eye+rd*t;float d=mist*exp(-max(0.,p.y-base)*.16)*(.45+1.1*n3(p*vec3(.13,.3,.13)+vec3(time*.25,0.,time*.1)));vec3 c=vec3(0.);
    for(int k=0;k<${LAMPS};k++){vec3 q=p-lamp[k];float r=dot(q,q);c+=lampC*lk[k]*smoothstep(.55,.92,-q.y/sqrt(r+.01))/(1.+.09*r);}
    for(int k=0;k<${BEAMS};k++){if(bk[k]<=0.)continue;vec3 q=p-bp[k];float l=length(q)+.001,a=dot(q,bd[k])/l;c+=bc[k]*bk[k]*smoothstep(.955,.998,a)/(1.+.02*l*l)*(.35+2.2*pow(max(0.,dot(rd,-bd[k])),5.));}
    s+=c*d*st*exp(-t*.012);t+=st;}gl_FragColor=vec4(s,1.);}`;
const MIX = HEAD + `uniform sampler2D tC,tA,tV;uniform float ao,air,haze,base,show,sunK;uniform vec3 hz,sunC,sunD;void main(){vec4 c=texture2D(tC,u);vec3 v=vpos(u);float far=length(v);bool sky=far>1300.;vec3 rd=normalize((iV*vec4(v,0.)).xyz),p=eye+rd*far;
  float o=texture2D(tA,u).r;if(show>.5){gl_FragColor=vec4(vec3(sky?1.:o),1.);return;}
  if(ao>0.&&!sky){float l=dot(c.rgb,vec3(.3,.6,.1));c.rgb*=mix(1.,o,ao*(1.-smoothstep(.55,1.6,l)));}
  if(haze>0.&&!sky){float h=max(.02,eye.y-base+.5),y=p.y-base,dy=y-h,k=.11,q=abs(dy)<.05?exp(-k*h):(exp(-k*h)-exp(-k*max(y,-6.)))/(k*dy);float f=1.-exp(-far*haze*clamp(q,0.,1.6));float s=pow(max(0.,dot(rd,sunD)),6.);c.rgb=mix(c.rgb,hz*(1.+0.*s)+sunC*s*sunK,f*.85);}
  if(air>0.)c.rgb+=texture2D(tV,u).rgb*air;gl_FragColor=vec4(max(c.rgb,0.),1.);}`;
// each pixel is smeared along the way it moved. Riders and cars move with their own speed, so what you follow stays sharp
const MOVE = HEAD + `uniform sampler2D tC;uniform mat4 pVP;uniform vec4 bx[${BOXES}],bv[${BOXES}];uniform float tall[${BOXES}],k,dt;void main(){vec3 v=vpos(u);vec3 p=(iV*vec4(v,1.)).xyz,m=vec3(0.);
  for(int i=0;i<${BOXES};i++){vec3 q=p-bx[i].xyz;float s=sin(bx[i].w),c=cos(bx[i].w);vec2 a=vec2(q.x*s+q.z*c,q.x*c-q.z*s);if(tall[i]>0.&&abs(a.x)<bv[i].z&&abs(a.y)<bv[i].w&&q.y>.05&&q.y<tall[i]){m=vec3(bv[i].x,0.,bv[i].y);break;}}
  vec4 o=pVP*vec4(p-m*dt,1.);vec2 d=(u-(o.xy/o.w*.5+.5))*k;float l=length(d);if(o.w<=0.||l<.0006){gl_FragColor=texture2D(tC,u);return;}d*=min(1.,.05/l);vec4 s=texture2D(tC,u);float w=1.,j=ign(gl_FragCoord.xy)-.5;
  for(int i=0;i<13;i++){vec2 q=u+d*((float(i)+j)/12.-.5);float z=vpos(q).z,a=z<v.z+1.2?1.:.0;s+=texture2D(tC,q)*a;w+=a;}gl_FragColor=s/w;}`;
const FILM = `varying vec2 u;uniform sampler2D tC;uniform float blur,asp,film,time,toneMappingExposure2;uniform vec3 lo,hi;
  vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return a/b;}
  vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c*=toneMappingExposure2/.6;return clamp(B*rrt(A*c),0.,1.);}
  vec3 srgb(vec3 c){return mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}
  void main(){vec2 c=u-vec2(.5,.54);float r=length(c*vec2(min(asp,1.6),1.));vec2 f=(u-.5)*film*.0035*smoothstep(.45,1.,r);vec3 o=vec3(texture2D(tC,u+f).r,texture2D(tC,u).g,texture2D(tC,u-f).b);float k=blur*smoothstep(.22,.85,r);if(k>.001){for(int i=1;i<7;i++)o+=texture2D(tC,u-c*k*float(i)/6.).rgb;o/=7.;}
  o*=1.-.32*smoothstep(.35,1.05,r);o=aces(o);
  if(film>0.){float l=dot(o,vec3(.2126,.7152,.0722)),s=max(max(o.r,o.g),o.b)-min(min(o.r,o.g),o.b);float keep=1.-.55*smoothstep(.25,.6,s);vec3 g=o*mix(lo,vec3(1.),smoothstep(0.,.32,l))*mix(vec3(1.),hi,smoothstep(.18,.75,l));g+=(lo-1.)*.012*(1.-smoothstep(0.,.2,l));g=mix(vec3(dot(g,vec3(.2126,.7152,.0722))),g,1.04);o=mix(o,max(g,0.),film*keep);}
  o=srgb(o);float n=fract(sin(dot(gl_FragCoord.xy+fract(time*7.13)*311.,vec2(12.9898,78.233)))*43758.5453)-.5;o+=n*(film>0.?.026:.004);gl_FragColor=vec4(o,1.);}`;

export function createEffects(R, scene, cam, quality) {
  const full = quality > 1, quad = new FullScreenQuad(), mk = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), main = mk({ depthBuffer: true, samples: full ? 4 : 2 }); if (full) { main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); }
  const B = mk(), C = mk(), a1 = mk({ type: THREE.UnsignedByteType }), a2 = mk({ type: THREE.UnsignedByteType }), v1 = mk(), v2 = mk(), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.6, 1.0);
  const pass = (fs, uni = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tD: { value: main.depthTexture }, iP: { value: cam.projectionMatrixInverse }, iV: { value: cam.matrixWorld }, px: { value: new THREE.Vector2() }, eye: { value: cam.position }, ...Object.fromEntries(Object.entries(uni).map(([k, v]) => [k, { value: v }])) } }), vec = (n) => Array.from({ length: n }, () => new THREE.Vector3()), num = (n) => new Array(n).fill(0);
  const M = { ao: pass(AO, { pz: 1 }), soft: pass(SOFT, { tI: null, dir: new THREE.Vector2() }), air: pass(AIR, { lamp: vec(LAMPS), lk: num(LAMPS), lampC: new THREE.Color('#ffb066'), bp: vec(BEAMS), bd: vec(BEAMS), bc: vec(BEAMS), bk: num(BEAMS), mist: 0, base: 0, time: 0, frame: 0 }), mix: pass(MIX, { tC: main.texture, tA: a1.texture, tV: v1.texture, ao: 0, air: 0, haze: 0, base: 0, show: 0, sunK: 0, hz: new THREE.Color(), sunC: new THREE.Color(), sunD: new THREE.Vector3(0, 1, 0) }), move: pass(MOVE, { tC: B.texture, pVP: new THREE.Matrix4(), bx: Array.from({ length: BOXES }, () => new THREE.Vector4()), bv: Array.from({ length: BOXES }, () => new THREE.Vector4()), tall: num(BOXES), k: 0, dt: 0 }), film: pass(FILM, { tC: null, blur: 0, asp: 1, film: 0, time: 0, toneMappingExposure2: 1, lo: new THREE.Vector3(1, 1, 1), hi: new THREE.Vector3(1, 1, 1) }) };
  const go = (m, to) => { quad.material = m; R.setRenderTarget(to); quad.render(R); }, last = new THREE.Matrix4(), now = new THREE.Matrix4(); let W = 4, H = 4, frame = 0, have = false;

  /* the mirror: the scene again, from a camera turned upside down under the road */
  const mirror = full ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null, mc = new THREE.PerspectiveCamera(), pl = new THREE.Plane(), v4 = new THREE.Vector4(), q4 = new THREE.Vector4(), up = new THREE.Vector3(), aim = new THREE.Vector3(), rot = new THREE.Matrix4();
  const X = {
    M, bloom, main, mirror, mirrorMat: new THREE.Matrix4(), get size() { return [W, H]; },
    setSize(w, h) { W = Math.max(8, Math.floor(w)); H = Math.max(8, Math.floor(h)); const hw = W >> 1, hh = H >> 1; main.setSize(W, H); B.setSize(W, H); C.setSize(W, H); for (const t of [a1, a2, v1, v2]) t.setSize(full ? hw : 4, full ? hh : 4); bloom.setSize(hw, hh); mirror?.setSize(hw, hh); M.ao.uniforms.px.value.set(1 / hw, 1 / hh); M.soft.uniforms.px.value.set(1 / hw, 1 / hh); M.film.uniforms.asp.value = W / H; have = false; },
    reset() { have = false; },
    drawMirror(y, hide) {
      cam.updateMatrixWorld(); mc.fov = cam.fov; mc.aspect = cam.aspect; mc.near = cam.near; mc.far = 260; mc.position.copy(cam.position); mc.position.y = 2 * y - cam.position.y; rot.extractRotation(cam.matrixWorld); aim.set(0, 0, -1).applyMatrix4(rot); aim.y *= -1; aim.add(mc.position); up.set(0, 1, 0).applyMatrix4(rot); up.y *= -1; up.negate(); mc.up.copy(up); mc.lookAt(aim); mc.updateMatrixWorld(); mc.updateProjectionMatrix();
      X.mirrorMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
      // cut away everything below the road, so nothing under it leaks into the reflection
      pl.set(up.set(0, 1, 0), -(y + 0.08)); pl.applyMatrix4(mc.matrixWorldInverse); v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const e = mc.projectionMatrix.elements; q4.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v4.multiplyScalar(2 / v4.dot(q4)); e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1; e[14] = v4.w; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
      const was = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); const tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(mirror); R.clear(); R.render(scene, mc); R.setRenderTarget(null); R.toneMapping = tm; hide.forEach((o, i) => (o.visible = was[i]));
    },
    /** o: ao, air, haze, base, film, blur (screen edges), move (motion blur 0-1), dt, time */
    render(o) {
      const tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(main); R.clear(); R.render(scene, cam); let src = main; frame++;
      if (full && (o.ao || o.air || o.haze || o.show)) {
        const s = M.soft.uniforms; if (o.ao || o.show) { M.ao.uniforms.pz.value = 0.5 * cam.projectionMatrix.elements[5]; go(M.ao, a1); s.tI.value = a1.texture; s.dir.value.set(1, 0); go(M.soft, a2); s.tI.value = a2.texture; s.dir.value.set(0, 1); go(M.soft, a1); }
        if (o.air) { const a = M.air.uniforms; a.time.value = o.time; a.frame.value = 0; a.base.value = o.base; go(M.air, v1); s.tI.value = v1.texture; s.dir.value.set(1, 0); go(M.soft, v2); s.tI.value = v2.texture; s.dir.value.set(0, 1); go(M.soft, v1); }
        const m = M.mix.uniforms; m.ao.value = o.ao; m.air.value = o.air; m.haze.value = o.haze; m.base.value = o.base; m.show.value = o.show || 0; go(M.mix, B); src = B; }
      if (full) { now.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (o.move && (have || o.last)) { const m = M.move.uniforms; m.pVP.value.copy(o.last || last); m.dt.value = o.last ? 1 / 60 : o.dt; m.k.value = (o.move * 0.42) / 60 / Math.max(o.last ? 1 / 60 : o.dt, 1 / 240); m.tC.value = src.texture; go(M.move, C); src = C; } if (o.dt > 0) { last.copy(now); have = true; } }
      R.toneMapping = tm; if (o.show) { M.film.uniforms.tC.value = B.texture; R.toneMapping = tm; M.film.uniforms.film.value = 0; M.film.uniforms.blur.value = 0; go(M.film, null); return; } bloom.render(R, null, src, 0, false); const f = M.film.uniforms; f.tC.value = src.texture; f.blur.value = o.blur; f.film.value = o.film; f.time.value = o.time; f.toneMappingExposure2.value = R.toneMappingExposure; go(M.film, null);
    },
  };
  return X;
}

/* ───────── Rain: thousands of thin streaks in a box that travels with the camera, moved by the graphics card ───────── */
export function makeRain(count) {
  const r = rng(77), g = new THREE.InstancedBufferGeometry(), S = new Float32Array(count * 4); for (let i = 0; i < S.length; i++) S[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = count;
  const u = { t: { value: 0 }, c: { value: new THREE.Vector3() }, mv: { value: new THREE.Vector3() }, lamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector3()) }, lk: { value: new Array(LAMPS).fill(0) }, fw: { value: new THREE.Vector3(0, 0, 1) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: u, vertexShader: `attribute vec4 seed;uniform float t;uniform vec3 c,mv,fw;uniform vec3 lamp[${LAMPS}];uniform float lk[${LAMPS}];varying float a;varying vec2 q;varying vec3 k;void main(){vec3 box=vec3(34.,15.,34.),vel=vec3(1.4,-10.5-seed.w*3.,.7);vec3 mid=c+fw*11.;vec3 p=mod(seed.xyz*box+vel*t-mid,box)-box*.5+mid;vec3 s=(vel-mv)*.022;vec3 side=normalize(cross(s,p-cameraPosition));float d=distance(p,cameraPosition);vec3 w=p+s*position.y+side*position.x*(.0035+d*.0007);k=vec3(.10,.115,.15);for(int i=0;i<${LAMPS};i++){vec3 e=p-lamp[i];k+=vec3(1.,.62,.32)*lk[i]*2.6/(1.+.12*dot(e,e));}a=smoothstep(1.2,3.5,d)*(1.-smoothstep(16.,24.,d));q=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: 'varying float a;varying vec2 q;varying vec3 k;void main(){float f=(1.-q.x*q.x)*sin(q.y*3.1416);gl_FragColor=vec4(k,a*f*.5);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 6;
  // little crowns of water where drops land
  const n = Math.round(count / 6), P = new Float32Array(n * 3); for (let i = 0; i < P.length; i++) P[i] = r(); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); const pu = { t: u.t, c: u.c, fw: u.fw, y: { value: 0 }, px: { value: 600 } };
  const sp = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: pu, vertexShader: 'uniform float t,y,px;uniform vec3 c,fw;varying float k;void main(){float T=t*3.6+position.z*9.,n=floor(T);k=fract(T);vec2 b=vec2(26.),h=fract(position.xy+vec2(sin(n*12.9),cos(n*7.7))*.5+.5);vec2 m=c.xz+fw.xz*11.;vec2 p=mod(h*b-m,b)-b*.5+m;vec4 v=viewMatrix*vec4(p.x,y+.045,p.y,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(26.,px*.11*(.4+k)/-v.z);}', fragmentShader: 'varying float k;void main(){vec2 p=gl_PointCoord-.5;p.y=p.y*1.5-.12;float r=length(p)*2.;float a=smoothstep(.5,.75,r)*(1.-smoothstep(.75,1.,r))*step(p.y,.3)*(1.-k);if(a<.01)discard;gl_FragColor=vec4(vec3(.5,.56,.7),a*.3);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); sp.frustumCulled = false; sp.renderOrder = 6;
  return { mesh: m, splash: sp, u, pu };
}
