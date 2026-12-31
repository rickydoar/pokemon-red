import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { GEO } from '../../geo.js';
import { place } from '../mind/cards.js';
import { defMat, fx, once, CARD_VS, depthBehind } from './mats.js';
import { V, UP, TAU, seg, ease, rand, lod, rich, camRight, camBack } from './common.js';

// Bespoke set pieces for the signature Thunder: storm sky, a rotating supercell, branching lightning
// trees and an electrified crater.

const geo = (spec, idx) => {
  const g = new THREE.BufferGeometry();
  for (const k in spec) g.setAttribute(k, new THREE.Float32BufferAttribute(spec[k][0], spec[k][1]));
  g.setIndex(idx); return g;
};

// ---------- storm sky ----------
// pal: zenith, horizon, cloud light, lightning. uA: swirl phase, rain, vortex azimuth, vortex size. uB: flash dir, flash. uC: global flash, floor, eye glow.
const SKY_VS = /* glsl */`void main(){ vUv=uv; vO=position; vN=normal; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=project(vW); }`;
const SKY_FS = /* glsl */`
void main(){
  vec3 d = normalize(vW-cameraPosition); float h = d.y; float T = uEro.z;
  float az = atan(d.z,d.x)/TAU+.5;
  vec2 q = d.xz/(max(h,0.)+.45);
  float rr = length(q);
  q = rot(uA.x*.1 + 1.6/(rr+.6))*q;
  vec4 n = texture2D(uTex, q*.3+vec2(T*.012,0.));
  vec4 m = texture2D(uTex, q*.7+(n.r-.5)*.2-vec2(T*.015,0.));
  float cl = n.r*.65+m.r*.35;
  float lit = max(dot(d, normalize(uB.xyz+vec3(0.,1e-4,0.))),0.);
  float fl = pow(lit,10.)*uB.w + uC.x*.35;
  vec3 c = mix(uC1, uC0, smoothstep(-.05,.5,h));
  // layered storm deck with soft cel bands
  float b1 = smoothstep(.38,.44,cl), b2 = smoothstep(.52,.58,cl), b3 = smoothstep(.66,.72,cl);
  vec3 cc = mix(uC1*1.1, uC0*.9, b1*.55+b2*.45);
  cc = mix(cc, uC0*.55, b3*.7);
  float rim = smoothstep(.36,.4,cl)-smoothstep(.42,.5,cl);
  c = mix(c, cc, smoothstep(-.02,.18,h));
  c += uC2*rim*.22;
  // the great vortex of the supercell, hung over the horizon behind the fight
  float va = (fract(az-uA.z+.5)-.5)*TAU;
  vec2 vp = vec2(va*1.0, (h-.3)*2.6)/max(uA.w,.05);
  float vr = length(vp), van = atan(vp.y,vp.x+1e-6);
  float sw = van + log(vr+.08)*3.2 - uA.x*.6;
  vec2 vq = vec2(cos(sw),sin(sw))*vr;
  vec4 vn = texture2D(uTex, vq*.45+.2);
  float arms = sin(sw*3.+vn.r*2.5)*.5+.5;
  float bands = sin(vr*18.+vn.r*5.-uA.x)*.5+.5;
  float body = (1.-smoothstep(.75,1.15,vr+(vn.r-.5)*.5+(arms-.5)*.3))*step(.05,uA.w);
  float vl = arms*.55+bands*.2+(vn.r-.5)*.5+smoothstep(.5,1.,vr)*.3-vp.y*.15;
  vec3 vc = mix(uC0*.6, uC1*1.3, smoothstep(.3,.45,vl));
  vc = mix(vc, uC2*.8, smoothstep(.68,.8,vl));
  float veye = exp(-vr*vr*10.)*body;
  c = mix(c, vc, body*.95);
  rim = mix(rim, smoothstep(.6,.8,vl)*.6, body); b1 = mix(b1, 1.-arms, body); b2 = mix(b2, 1.-arms, body);
  // thunderheads massed on the horizon
  float tw = texture2D(uTex, vec2(az*2., .3)).r;
  float tw2 = texture2D(uTex, vec2(az*7., .6)).a;
  float tw3 = texture2D(uTex, vec2(az*16., .1)).r;
  float top = tw*.22+tw2*.07+tw3*.03-.02;
  float tower = 1.-smoothstep(top-.01,top+.01,h);
  float shade = texture2D(uTex, vec2(az*5., h*2.5)).r;
  vec3 tc = mix(uC0*.8, uC1*1.15, smoothstep(.45,.6,shade+clamp(h/max(top,.02),0.,1.)*.35));
  tc += uC2*(1.-smoothstep(0.,.025,top-h))*.35;
  c = mix(c, tc, tower*.8*(1.-body*.7));
  // distant rain curtains
  float rain = texture2D(uTex, vec2(az*24.+h*1.5, h*.4+T*1.5)).b;
  float cur = smoothstep(.5,.7,texture2D(uTex, vec2(az*4.,.8)).r);
  c += uC2*smoothstep(.55,.9,rain)*cur*.1*uA.y*(1.-smoothstep(.05,.35,h));
  // sheet lightning inside the deck
  float vein = aa(.86, m.g)*smoothstep(.5,1.,fl)*smoothstep(.45,.6,n.r);
  vec3 g = uC3*fl*(.15+.5*(1.-b2)+rim*.8)*.4 + mix(uC3,vec3(1.),.5)*vein*.5 + uC3*veye*(.06+uC.z*.3+fl*.5)*(1.-tower);
  c = mix(c, mix(uC2,uC3,.5)*.7, clamp(fl*.3*(.3+rim+(1.-b1)*.4),0.,.5));
  float a = smoothstep(-.1,.04,h+(n.r-.5)*.08);
  vec3 col = mix(uC0*.6, c, a);
  gl_FragColor = outc(col, max(a*.95,uC.y)*uEro.y, g*uEro.y*smoothstep(-.08,.08,h));
}`;
defMat('sig-thunder-sky', SKY_VS, SKY_FS, { side: THREE.BackSide });

/** Storm sky. f.st: { out, rain, swirl, size, face(off), flash(p, k) }. */
export function stormSky(C, pal) {
  const S = C.S, fw = V(), st = { out: 0, rain: 0, swirl: 1, all: 0, k: 0, size: 0, az: 0, eye: 0, dir: V(-1, 0.4, 0),
    flash(p, k = 1) { st.dir.subVectors(p, S.cam.position).normalize(); st.k = Math.max(st.k, k); },
    // hang the vortex behind the current shot, offset sideways by `off` radians
    face(off = 0) { camBack(S, fw).negate(); st.az = (Math.atan2(fw.z, fw.x) + off) / TAU + 0.5; } };
  const f = fx(S, 'sig-thunder-sky', GEO.sphere(), { pal, life: 8, order: 1, side: THREE.BackSide, c: [0, S.indoor ? 0.6 : 0.5, 0, 0], fn: (f, k, dt) => {
    f.mesh.position.copy(S.cam.position); f.mesh.scale.setScalar(40); f.pull = depthBehind(C, 10);
    f.op = seg(f.t, 0, 0.4) * (1 - st.out);
    f.A.x += st.swirl * dt; f.A.y = st.rain; f.A.z = st.az; f.A.w = st.size; f.B.set(st.dir.x, st.dir.y, st.dir.z, st.k); f.C.x = st.all; f.C.z = st.eye;
    st.k *= Math.exp(-9 * dt); st.all *= Math.exp(-8 * dt);
  } });
  f.st = st; return f;
}

// ---------- supercell ----------
// Stacked, counter-sheared discs make the striated "mothership" body; soft billows churn around its rim.
// position: disc coords or quad corner. aC: center xyz, size. aS: kind (0 disc, 1 billow), seed, delay, spin.
const TIERS = [[0.36, -0.3], [0.58, -0.18], [0.82, -0.06], [1.08, 0.06], [1.38, 0.18]];
export const cellUnder = (r) => { for (const [tr, y] of TIERS) if (r <= tr * 0.85) return y; return 0.18; };
function cellGeo(n, full) {
  return once(`thunder-cell${n}_${full}`, () => {
    const R = rng(31), P = [], Cc = [], S = [], idx = [];
    const tiers = full ? TIERS : TIERS.filter((_, i) => i !== 1 && i !== 3);
    // top tiers first so lower ones layer over them when seen from below
    [...tiers].reverse().forEach(([r, y], i) => {
      const v0 = P.length / 3, NU = 40, NV = 8;
      for (let j = 0; j <= NV; j++) for (let k = 0; k <= NU; k++) {
        const a = (k / NU) * TAU, q = j / NV;
        // shallow saucer: the rim curls up
        P.push(Math.cos(a) * q, (q * q * q) * 0.16 - 0.06, Math.sin(a) * q); Cc.push(0, y, 0, r); S.push(0, R(), (tiers.length - i) * 0.04, 1.6 - r * 0.8);
      }
      for (let j = 0; j < NV; j++) for (let k = 0; k < NU; k++) { const a = v0 + j * (NU + 1) + k, b = a + NU + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    });
    for (let i = 0; i < n; i++) {
      const t = i / n, arm = i % 3, r = 0.45 + t * 0.85 + R() * 0.1, a = (arm / 3) * TAU + t * 2.5 + (R() - 0.5) * 0.8;
      const c = [Math.cos(a) * r, cellUnder(r) + (R() - 0.3) * 0.06, Math.sin(a) * r, 0.22 + t * 0.2 + R() * 0.08], s = [1, R(), 0.1 + t * 0.3 + R() * 0.1, 1.5 - t * 0.8];
      const v0 = P.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); Cc.push(...c); S.push(...s); }
      idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    }
    return geo({ position: [P, 3], aC: [Cc, 4], aS: [S, 4] }, idx);
  });
}
// uA: radius, growth, spin phase, charge. uB: flash point (world), strength. uC: global flash, eye glow.
const CELL_VS = /* glsl */`
attribute vec4 aC; attribute vec4 aS; varying vec4 vS; varying float vR;
void main(){
  float g = clamp((uA.y-aS.z)/.6,0.,1.); g = 1.-(1.-g)*(1.-g);
  float an = uA.z*aS.w; float cs = cos(an), sn = sin(an); mat2 M = mat2(cs,sn,-sn,cs);
  vec3 w;
  if (aS.x<.5) {
    vec3 p = vec3(position.x*aC.w, position.y*aC.w+aC.y, position.z*aC.w);
    p.xz = M*p.xz*mix(.25,1.,g);
    w = (modelMatrix*vec4(p*uA.x,1.)).xyz; vR = length(position.xz)*aC.w;
  } else {
    vec3 c = aC.xyz; c.xz = M*c.xz*mix(.4,1.,g);
    w = (modelMatrix*vec4(c*uA.x,1.)).xyz; vR = length(aC.xz);
    vec3 rt = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    w += (rt*position.x*1.5+up*position.y*.8)*aC.w*uA.x*g;
  }
  vO = position; vS = vec4(aS.xyz, g); vUv = vec2(aC.w, aC.y); vN = vec3(0.,-1.,0.); vW = w;
  gl_Position = project(w);
}`;
const CELL_FS = /* glsl */`
varying vec4 vS; varying float vR;
void main(){
  float T = uEro.z, sd = vS.y; float a, l; vec4 n, m;
  if (vS.x<.5) {
    vec2 p = vO.xz; float r = length(p); float an = atan(p.y,p.x+1e-6);
    vec2 sw = rot(r*2.5)*p;
    n = texture2D(uTex, sw*.35+sd*7.); m = texture2D(uTex, sw*.8+sd*3.+vec2(T*.03,0.));
    float arms = sin(an*4.+r*7.+n.r*3.)*.5+.5;
    float edge = .82+(n.r-.5)*.35+(arms-.5)*.18;
    float f = (edge-r)*3.-uEro.x*2.5-(1.-vS.w)*2.;
    a = smoothstep(0.,.5,f);
    float stri = sin(r*16.+n.r*3.+sd*9.)*.5+.5;
    float lip = smoothstep(edge-.3,edge,r);
    l = .15+arms*.35+stri*.12+(n.r-.5)*.3+lip*.5+(vUv.y+.3)*.4;
  } else {
    vec2 p = vO.xy; float r = length(p);
    n = texture2D(uTex, p*.16+sd*7.+vec2(T*.02,0.)); m = texture2D(uTex, p*.4+sd*3.);
    float f = (1.-r)*1.4+(n.r-.5)*.9+(m.r-.5)*.3-.3-uEro.x*1.5;
    a = smoothstep(0.,.4,f)*.8*(1.-smoothstep(.75,1.,r));
    l = .3+p.y*.3+(n.r-.5)*.4;
  }
  if (a<.02) discard;
  vec3 c = mix(uC0, uC1, smoothstep(.25,.45,l));
  c = mix(c, uC2, smoothstep(.58,.8,l));
  // light from within
  float dl = distance(vW, uB.xyz)/(uA.x*.45);
  float fl = uB.w*exp(-dl*dl) + uC.x*.6;
  float eye = uC.y*exp(-vR*vR*9.);
  float vein = aa(.84, m.g*.9+n.r*.15);
  float L = fl*(.3+.9*n.r)*(.6+l);
  c = mix(c, mix(uC2,uC3,.55)*.8, clamp(L*.6+eye*.6,0.,.8));
  vec3 g = uC3*(L*.3 + eye*.55 + vein*(L*.7+eye*.5+uA.w*.06));
  a *= smoothstep(1.5,6.,distance(cameraPosition,vW));
  gl_FragColor = outc(c, a*.95*uEro.y, g*a*uEro.y*uEro.w);
}`;
defMat('sig-thunder-cell', CELL_VS, CELL_FS);

/** Rotating supercell centered at `at`. pal: dark, mid, light, lightning. f.st drives it. */
export function supercell(C, at, r, o = {}) {
  const S = C.S, st = { at: at.clone(), grow: 0, spin: 0.5, charge: 0, eye: 0, all: 0, k: 0, fp: at.clone(), ero: 0, flash(p, k = 1) { st.fp.copy(p); st.k = Math.max(st.k, k); } };
  const f = fx(S, 'sig-thunder-cell', cellGeo(lod(o.n || 30, 12), rich()), { pal: o.pal, life: 8, order: 5, glow: 1, fn: (f, k, dt) => {
    f.mesh.position.copy(st.at); f.pull = depthBehind(C, 6);
    f.A.x = r; f.A.y = st.grow; f.A.z += st.spin * dt; f.A.w = st.charge;
    f.B.set(st.fp.x, st.fp.y, st.fp.z, st.k); f.C.x = st.all; f.C.z = st.eye; f.C.y = st.eye; f.ero = st.ero;
    st.k *= Math.exp(-8 * dt); st.all *= Math.exp(-6 * dt);
  } });
  f.st = st; return f;
}

// ---------- branching lightning trees ----------
// normal: tangent. aD: side, half width, along (0..1 over the whole tree), generation + seed.
const BOLT_VS = /* glsl */`
attribute vec4 aD; varying vec4 vD;
void main(){
  float gen = floor(aD.w), sd = fract(aD.w);
  float fr = floor(uEro.z*18.);
  vec3 p = position;
  // crackle: vertices jitter in steps, more on the forks
  vec3 j = fract(sin(vec3(dot(position,vec3(12.9,78.2,37.7)), dot(position,vec3(39.3,11.1,83.1)), dot(position,vec3(73.1,52.2,9.1)))+fr)*43758.5)-.5;
  p += j*uB.x*(.4+gen*.8)*smoothstep(0.,.1,aD.z)*(gen<.5?smoothstep(1.,.9,aD.z):1.);
  vec3 w = (modelMatrix*vec4(p,1.)).xyz;
  vec3 Vv = cameraPosition-w; float dist = length(Vv); Vv/=max(dist,1e-4);
  vec3 T = normalize(mat3(modelMatrix)*normal);
  vec3 W = cross(T,Vv); float l = length(W); W = l>1e-4?W/l:vec3(1.,0.,0.);
  float flick = gen<.5 ? 1. : step(uB.y, fract(sin(sd*91.3+floor(uEro.z*12.)*7.1)*43758.5));
  float wd = max(aD.y*uA.z*(gen<.5?1.:uB.z), dist*.0025)*flick;
  wd *= 1.+.25*sin(aD.z*40.-uEro.z*60.);
  vD = vec4(aD.x, aD.z, gen, sd); vUv = uv; vO = position; vN = T; vW = w;
  gl_Position = project(w+W*aD.x*wd*3.2);
}`;
// uA: head, tail, width, heat. uB: jitter, fork dropout, fork width, 0.
const BOLT_FS = /* glsl */`
varying vec4 vD;
void main(){
  if (vD.y>uA.x || vD.y<uA.y) discard;
  float x = abs(vD.x)*3.2; float I = uEro.w;
  float n = texture2D(uTex, vec2(vD.x*.2+vD.w, vD.y*6.-uEro.z*5.)).r;
  x += (n-.5)*.35*step(vD.z,.5);
  float body = aa(0.,1.-x), mid = aa(0.,.8-x), hot = aa(0.,.5-x), core = aa(0.,.26-x);
  vec3 c = mix(uC0,uC1,mid); c = mix(c,uC2,hot); c = mix(c,uC3,core);
  float halo = max(0.,1.-x/3.2); halo*=halo*halo;
  float tip = exp(-max(uA.x-vD.y,0.)*30.)*step(uA.x,.999);
  vec3 g = (uC1*halo*.55*(1.-body*.6) + uC1*body*.15 + uC3*core*.7 + uC2*tip*halo)*I*(.7+.4*uA.w);
  float o = uEro.y;
  gl_FragColor = outc(c, body*o, g*o);
}`;
defMat('sig-thunder-bolt', BOLT_VS, BOLT_FS);

function jag(a, b, levels, amp, rough, X, Y, flat = 0.5) {
  let pts = [a.clone(), b.clone()];
  for (let l = 0; l < levels; l++) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) out.push(pts[i - 1].clone().lerp(pts[i], 0.5).addScaledVector(X, rand(-1, 1) * amp).addScaledVector(Y, rand(-1, 1) * amp * flat), pts[i]);
    pts = out; amp *= rough;
  }
  return pts;
}

/**
 * One lightning tree from a to b in a single draw. o: w, life, grow, forks, depth, spread, jag, every (restrike),
 * zig (bold kinks), ground. Returns f; f.kick(k) swells it.
 */
export function thunderbolt(S, a, b, o = {}) {
  const w = o.w || 0.2, life = o.life || 0.4, L = a.distanceTo(b);
  const D = V().subVectors(b, a).normalize();
  let X = camRight(S); X.addScaledVector(D, -X.dot(D)); if (X.lengthSq() < 1e-4) X = V(1, 0, 0).cross(D); X.normalize();
  if (o.ground) X.crossVectors(D, UP).normalize();
  const Y = V().crossVectors(D, X).normalize();
  const forks = lod(o.forks ?? 6, 2), depth = o.depth ?? (rich() ? 2 : 1), amp = o.jag ?? L * 0.12;
  const build = () => {
    const P = [], T = [], A = [], idx = [];
    const stroke = (pts, w0, w1, u0, u1, gen, prof) => {
      const v0 = P.length / 3, n = pts.length, sd = gen + rand(0, 0.99), t = V();
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), p = pts[i];
        t.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
        const ww = (w0 + (w1 - w0) * u) * (prof ? prof(u) : 1);
        for (const s of [-1, 1]) { P.push(p.x, p.y, p.z); T.push(t.x, t.y, t.z); A.push(s, Math.max(ww, 0.004), u0 + (u1 - u0) * u, sd); }
        if (i < n - 1) { const q = v0 + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      }
    };
    const clampY = (pts) => { for (const p of pts) p.y = o.ground ? 0.12 : Math.max(0.05, p.y); return pts; };
    let main;
    if (o.zig) { // a few bold kinks, roughened
      const k = o.zig, key = [a.clone()]; let s = rand() < 0.5 ? 1 : -1;
      for (let i = 1; i < k; i++) { const u = (i + rand(-0.2, 0.25)) / k; key.push(a.clone().lerp(b, u).addScaledVector(X, s * amp * rand(0.6, 1.2) * Math.sin(Math.PI * u) ** 0.6)); s = -s; }
      key.push(b.clone()); main = [key[0]];
      for (let i = 1; i < key.length; i++) main.push(...jag(key[i - 1], key[i], 3, key[i].distanceTo(key[i - 1]) * 0.12, 0.55, X, Y).slice(1));
    } else main = jag(a, b, o.levels ?? 5, amp, 0.58, X, Y, o.ground ? 0 : 0.5);
    clampY(main);
    const branch = (src, dir, len, bw, u0, gen) => {
      let side = rand() < 0.5 ? 1 : -1;
      return (count) => {
        for (let i = 0; i < count; i++) {
          const at = Math.floor(((i + rand(0.2, 0.9)) / count) * (o.span ?? 0.72) * (src.length - 1) + src.length * 0.1);
          const s = src[Math.min(src.length - 2, at)], u = u0 + (at / (src.length - 1)) * (gen === 1 ? 1 : 0.3);
          side = -side;
          const d = dir.clone().addScaledVector(X, side * rand(0.6, 1.3) * (o.spread ?? 1)).addScaledVector(Y, o.ground ? 0 : rand(-0.5, 0.5)).normalize();
          const l = len * rand(0.6, 1.25) * (1 - (at / src.length) * 0.5), e = s.clone().addScaledVector(d, l);
          const pts = clampY(jag(s, e, gen === 1 ? 4 : 3, l * 0.16, 0.6, X, Y, o.ground ? 0 : 0.5));
          const uu = Math.min(0.95, u), ue = Math.min(1, uu + (l / L) * 1.2);
          stroke(pts, bw, bw * 0.08, uu, ue, gen);
          if (gen < depth) branch(pts, d, l * 0.5, bw * 0.55, uu, gen + 1)(gen === 1 ? 2 : 1);
        }
      };
    };
    if (forks) branch(main, D, L * (o.reach ?? 0.42), w * (o.forkW ?? 0.4), 0, 1)(forks);
    stroke(main, w, o.taper ? w * 0.1 : w, 0, 1, 0, o.prof);
    return geo({ position: [P, 3], normal: [T, 3], aD: [A, 4] }, idx);
  };
  let g = build(), next = o.every || 1e9, kick = 1;
  const grow = o.grow ?? 0.05, fade = o.fade ?? 0.4;
  const f = fx(S, 'sig-thunder-bolt', g, { pal: o.pal, life, delay: o.delay, order: o.order ?? 25, glow: o.glow ?? 1, pull: o.pull,
    a: [0, 0, 1, 1], b: [o.jitter ?? w * 0.25, 0, 1, 0], fn: (f, k, dt) => {
      const t = f.t - (o.delay || 0);
      if (t > next) { next = t + o.every * rand(0.8, 1.2); const ng = build(); f.mesh.geometry = ng; g.dispose(); g = ng; kick = Math.max(kick, 0.6); }
      kick *= Math.exp(-10 * dt);
      const out = 1 - seg(k, 1 - fade, 1);
      f.A.x = grow > 0 ? seg(t, 0, grow) * 1.001 : 1.01;
      f.A.y = o.recede ? ease.in(seg(k, 1 - fade, 1)) : 0;
      f.A.z = (0.3 + 0.7 * out) * (1 + (o.swell ?? 0.7) * kick) * (o.wk ? o.wk(k, t) : 1);
      f.A.w = kick; f.B.y = (o.drop ?? 0.15) + (1 - out) * 0.6; f.B.z = 0.4 + 0.6 * out;
      f.op = Math.min(1, out * 2) * (o.op ?? 1);
    } });
  const kill = f.kill.bind(f); f.kill = () => { if (!f.dead) g.dispose(); kill(); };
  f.kick = (k = 1) => { kick = k; };
  return f;
}

// ---------- electrified crater ----------
// uA: growth, heat, seed, shadow mode.
const CRATER_FS = /* glsl */`
float fern(vec2 p, float N, float seed, float k, out float glowD){
  float r = length(p), an = atan(p.y,p.x+1e-6)/TAU+.5;
  float s = an*N; float i = floor(s); float f = fract(s)-.5;
  float h = hsh(i+seed);
  float L = (.55+.45*h)*k;
  // jagged trunk
  float z = r*14.; float zi = floor(z);
  float off = (mix(hsh(zi+i*17.+seed), hsh(zi+1.+i*17.+seed), fract(z))-.5)*.35*smoothstep(.1,.4,r);
  float arc = TAU/N*r;
  float d = abs(f-off)*arc;
  float w = .022*(1.-r/max(L,.01))+.003;
  float m = fill(d-w)*step(r,L);
  // side twigs
  float tz = r*7.; float ti = floor(tz); float tf = fract(tz);
  float sg = hsh(ti+i*5.+seed)>.5?1.:-1.;
  float tw = abs((f-off)*sg - tf*.45)*arc;
  m = max(m, fill(tw-w*.55)*step(r,L*.9)*step(.25,r)*step(tf,.8));
  glowD = exp(-d*18.)*step(r,L)*(1.-r);
  return m;
}
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float T = uEro.z, I = uEro.w, k = uA.x, heat = uA.y;
  vec4 n = texture2D(uTex, p*.6+uA.z);
  if (uA.w>.5) { // the storm's shadow over the field
    vec4 s = texture2D(uTex, rot(T*.2)*p*1.2);
    gl_FragColor = outc(uC0, (1.-smoothstep(.55,1.,r+(s.r-.5)*.3))*.5*uEro.y, uC1*heat*(1.-smoothstep(0.,.5,r))*.08*uEro.y);
    return;
  }
  float g1, g2; float m = fern(p, 9., uA.z, k, g1);
  float m2 = fern(rot(.35)*p*1.5, 7., uA.z+3., k, g2);
  m = max(m, m2*.8);
  float pit = .34*k+(n.r-.5)*.12;
  float scorch = smoothstep(0.,.25,.75*k-r+(n.r-.5)*.4);
  float bowl = 1.-smoothstep(pit-.04,pit+.02,r);
  float lip = (1.-smoothstep(0.,.05,abs(r-pit-.03)));
  float pulse = .55+.45*sin(r*22.-T*16.+n.r*4.);
  float flick = .7+.3*hsh(floor(T*20.)+floor(atan(p.y,p.x)*3.));
  float web = aa(.7, n.g)*bowl;
  float live = clamp(m+web,0.,1.)*heat;
  vec3 c = mix(vec3(.05,.04,.07), vec3(.02,.015,.03), bowl);
  c = mix(c, vec3(.16,.13,.16), lip*.7);
  c = mix(c, mix(uC1,uC3,pulse*heat), live);
  float a = max(max(scorch*.6, bowl*.9), max(m*.8, lip*.6));
  vec3 g = (mix(uC1,uC2,pulse)*live*(.8+pulse)*flick + uC1*(g1+g2*.5)*.5*heat + uC1*exp(-r*5.)*.6*heat + uC0*lip*.6*heat)*I;
  float o = (1.-uEro.x)*uEro.y*(1.-smoothstep(.9,1.,r));
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('sig-thunder-crater', CARD_VS, CRATER_FS);

export function crater(S, p, r, o = {}) {
  const life = o.life || 3, hold = o.hold ?? 0.8;
  return fx(S, 'sig-thunder-crater', null, { pal: o.pal, life, order: 3, glow: o.glow ?? 1, a: [0, 1, rand(0, 20), 0], fn: (f, k) => {
    if (f.t === 0) { place(S, f.mesh, p, 'ground'); f.mesh.position.y = 0.12; f.mesh.scale.setScalar(r); }
    f.A.x = ease.out(seg(f.t, 0, o.grow || 0.2)); f.A.y = 1 - seg(f.t, hold, hold + (o.cool || 1.2)); f.ero = seg(k, 0.7, 1);
  } });
}

/** Broad shadow the storm casts over the field. f.st: { op, lit }. */
export function shade(S, p, r, pal) {
  const st = { op: 0, lit: 0 };
  const f = fx(S, 'sig-thunder-crater', null, { pal, life: 8, order: 2, a: [0, 0, 0, 1], fn: (f, k, dt) => {
    place(S, f.mesh, p, 'ground'); f.mesh.position.y = 0.09; f.mesh.scale.setScalar(r);
    f.op = st.op; f.A.y = st.lit; st.lit *= Math.exp(-8 * dt);
  } });
  f.st = st; return f;
}

export function warmThunder(S) { for (const k of ['sky', 'cell', 'bolt', 'crater']) fx(S, 'sig-thunder-' + k, null); }
