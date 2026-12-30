import * as THREE from 'three';
import { clamp } from '../../../../../core.js';
import { curve, mix, mul, roundRect } from '../../../../../hd/town/kit.js';
import { Kit, KIND, Q, seg, surf, rgb, archPts, loft, ngon, boulder, column } from '../../../../../hd/arenas/rock/geo.js';
import { stoneMat } from '../../../../../hd/arenas/rock/stone.js';
import { chunk } from '../../../../../hd/cave/geo.js';
import { CKit } from '../../../../../hd/rooms/civic/kit.js';
import { smin, smax, ell, cap, sculpt } from '../../../../../hd/rooms/civic/sculpt.js';

// Palette, materials and carved pieces of the Viridian Gym. Geometry uses the surface kinds of
// the Pewter stone material.

export { Kit, KIND, Q, seg, surf, rgb, mix, mul, archPts, curve, loft, ngon };
export const PI = Math.PI, HP = PI / 2, TAU = PI * 2;
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));

export const P = {
  basalt: 0x4a4450, basaltD: 0x2e2a34, basaltL: 0x6a6270, ink: 0x1e1a22,
  ochre: 0xc08a4c, ochreL: 0xd8ac70, ochreD: 0x8e5e38, sienna: 0x9a5a3a, sand: 0xc8a070,
  bronze: 0xb87a3c, gold: 0xe8b04a, bronzeD: 0x7a4c2c, iron: 0x3a3844,
  jade: 0x3cae68, jadeD: 0x1e5a40, jadeL: 0x8ae8a0,
  crimson: 0x9a2430, red: 0xe0303a, redGlow: 0xff3a30,
  wood: 0x5e3426, woodL: 0x7e4a32, woodD: 0x3a2018,
  amber: 0xffa040,
};
export const ROCKS = [0xb07a4c, 0x9a6444, 0xc08e5a, 0x8a5a44];

export const stone = (K, c = P.basalt) => surf(K, c, KIND.cut);
export const brick = (K, c = P.basalt) => surf(K, c, KIND.brick);
export const metal = (K, c = P.bronze) => surf(K, c, KIND.metal);
export const plain = (K, c) => surf(K, c, KIND.plain);
export const glow = (K, c = P.amber, k = 0.8) => { surf(K, c, KIND.glow); K.k = k; return K; };
export const gem = (K, c = P.jade) => surf(K, c, KIND.crystal);

// ---------------------------------------------------------------- materials

/**
 * Shared dynamic lighting on top of the baked field: a few moving colored lights and a
 * per-region dimmer for the throne hall and the vault.
 */
export function dynUniforms(throne, vault) {
  return {
    uDL: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -50, 0, 1)) },
    uDC: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
    uZoneA: { value: new THREE.Vector4(...throne) }, uZoneB: { value: new THREE.Vector4(...vault) },
    // x: throne gain, y: vault gain, z: crimson wash in the throne hall, w: glow gain
    uGain: { value: new THREE.Vector4(1, 1, 0, 1) },
  };
}
export function setDyn(U, i, x, y, z, r, c, k) {
  U.uDL.value[i].set(x, y, z, r);
  const q = rgb(c); U.uDC.value[i].set(q[0] * k, q[1] * k, q[2] * k);
}
export const DYN_GLSL = /* glsl */`
uniform vec4 uDL[4]; uniform vec3 uDC[4]; uniform vec4 uZoneA; uniform vec4 uZoneB; uniform vec4 uGain;
float vgZone(vec2 p, vec4 r, float s){ vec2 q = max(r.xy-p, p-r.zw); return 1.-smoothstep(0., s, max(q.x,q.y)); }
vec3 vgDyn(vec3 w, vec3 n){
  vec3 o = vec3(0.);
  for (int i = 0; i < 4; i++) {
    vec3 d = uDL[i].xyz-w; float l = length(d)+1e-3;
    float a = clamp(1.-l/uDL[i].w, 0., 1.);
    o += uDC[i]*a*a*(.35+.65*clamp(dot(n,d/l)*.7+.3,0.,1.));
  }
  return o;
}
vec3 vgGrade(vec3 c, vec3 w, vec3 alb, vec3 n){
  float a = vgZone(w.xz, uZoneA, 3.), b = vgZone(w.xz, uZoneB, 1.5);
  c *= mix(1., uGain.x, a)*mix(1., uGain.y, b);
  c = mix(c, c*vec3(1.12,.78,.78), a*uGain.z);
  return c + alb*vgDyn(w,n);
}
`;

/** Stone material of the gym. `gain` scales emissive surfaces of this mesh. */
export function gymMat(F, U, { gain = 1, lift = 0 } = {}) {
  const m = stoneMat(F, { brick: [1.5, 0.75], scale: 1, rockScale: 11, strata: 1.3, lift });
  const own = { ...U, uGlowK: { value: gain } };
  Object.assign(m.userData.u, own);
  const base = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'hd|lg-gym-stone';
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    Object.assign(s.uniforms, own);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `${DYN_GLSL}\nuniform float uGlowK;\nvoid main() {`)
      .replace('outgoingLight = rkHaze(outgoingLight, vHdW);', `
        if (kind == 4. || kind == 7.) outgoingLight *= uGlowK*(kind == 4. ? uGain.w : 1.);
        else outgoingLight = vgGrade(outgoingLight, vHdW, diffuseColor.rgb, tN);
        outgoingLight = rkHaze(outgoingLight, vHdW);`);
  };
  return m;
}

export function addMesh(parent, K, mat, cast = false, receive = true) {
  if (!K.n) return null;
  const m = new THREE.Mesh(K.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
}

// ---------------------------------------------------------------- helpers

/** Build with town-kit props (K.mat) under K's current frame and fold the result into K. */
export function borrow(K, fn) {
  const T = new CKit(Math.floor(K.R() * 1e4));
  T.M.copy(K.M); T.NM.copy(K.NM);
  fn(T);
  const base = K.n;
  for (let i = 0; i < T.n; i++) {
    const fx = Math.round(T.S[i * 4 + 2]) % 16, layer = T.S[i * 4];
    const kind = fx === 3 || fx === 11 || fx === 6 ? KIND.glow : fx === 7 ? KIND.metal : layer === 4 ? KIND.cut : layer === 5 ? KIND.brick : KIND.plain;
    K.c = [T.C[i * 3], T.C[i * 3 + 1], T.C[i * 3 + 2]]; K.layer = kind; K.sway = 0; K.fx = 0; K.k = kind === KIND.glow ? 0.7 : 1; K.phase = 0.3;
    const M = K.M, NM = K.NM; K.M = IDENT; K.NM = IDENT3;
    K.v(T.P[i * 3], T.P[i * 3 + 1], T.P[i * 3 + 2], T.N[i * 3], T.N[i * 3 + 1], T.N[i * 3 + 2]);
    K.M = M; K.NM = NM;
  }
  for (let i = 0; i < T.ni; i += 3) K.tri(base + T.I[i], base + T.I[i + 1], base + T.I[i + 2]);
  K.k = 1; T.release();
}
const IDENT = new THREE.Matrix4(), IDENT3 = new THREE.Matrix3();

/** Copy finished kit geometry into K under its current transform. */
export function stamp(K, g, tint) {
  const Pp = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, S = g.attributes.aS.array, I = g.index.array;
  const base = K.n, t = tint ? rgb(tint) : [1, 1, 1];
  K.k = 1;
  for (let i = 0, n = Pp.length / 3; i < n; i++) {
    K.c = [C[i * 3] * t[0], C[i * 3 + 1] * t[1], C[i * 3 + 2] * t[2]];
    K.layer = S[i * 4]; K.sway = S[i * 4 + 1]; K.fx = S[i * 4 + 2]; K.phase = S[i * 4 + 3];
    K.v(Pp[i * 3], Pp[i * 3 + 1], Pp[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
  }
  for (let i = 0; i < I.length; i += 3) K.tri(base + I[i], base + I[i + 1], base + I[i + 2]);
}

/** Box standing on y. */
export const blk = (K, x, y, z, w, h, d, o) => K.box(x, y + h / 2, z, w, h, d, { skip: 'y', b: Math.min(0.06, Math.min(w, h, d) * 0.2), ...o });
/** Extrude an [x,z] outline upward. */
export function slab(K, pts, y0, y1, o = {}) {
  K.push(0, 0, 0, 0, -HP); K.extrude(pts.map(([x, z]) => [x, -z]), y0, y1, { back: false, ...o }); K.pop();
}
export const rslab = (K, x, z, w, d, y0, y1, r = 0.1, o = {}) => slab(K, roundRect(w, d, r, 2).map(([a, b]) => [a + x, b + z]), y0, y1, o);
/** Disc facing +Z. */
export function disc(K, x, y, z, r, d, n = 20) {
  K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r, r, d, seg(n, 10), { b: Math.min(0.03, d * 0.3) }); K.pop();
}
export function hring(K, x, y, z, R, r, n = 24, rs = 5) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, seg(n, 12), rs); K.pop(); }
/** Flat annulus. */
export function annulus(K, x, y, z, r0, r1, n = 32) { K.lathe(x, y, z, [[r1, 0], [r0, 0]], n); }
/** Tapered square prism standing on y. */
export function taper(K, x, y, z, w0, w1, h, o = {}) {
  const s = Math.SQRT2 / 2;
  K.lathe(x, y, z, [[w0 * s, 0, o.k0 ?? 0.8], [w1 * s, h], [0, h]], 4, { a0: PI / 4, crease: 2 });
}
export function spike(K, x, y, z, w, h) { K.lathe(x, y, z, [[w * 0.707, 0, 0.85], [0, h]], 4, { a0: PI / 4, crease: 2 }); }

// ---------------------------------------------------------------- emblems

function leafPts(len, wid, n = 7) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([Math.sin(t * PI) ** 0.9 * wid * (1.15 - t * 0.4), t * len]); }
  for (let i = n - 1; i > 0; i--) pts.push([-pts[i][0], pts[i][1]]);
  return pts;
}
/** The Earth Badge: a notched jade leaf in a gilded rim, facing +Z. r is its half height. */
export function earthBadge(K, x, y, z, r, { face = P.jade, rim = P.gold, kind = KIND.crystal } = {}) {
  K.push(x, y, z, 0, 0, 0, r);
  const d = 0.14, y0 = -0.72, len = 1.78, wid = 0.56;
  const half = (t) => Math.sin(t * PI) ** 0.9 * wid * (1.15 - t * 0.4);
  metal(K, rim); K.extrude([[-0.1, -1.08], [0.1, -1.08], [0.08, -0.5], [-0.08, -0.5]], -0.05, d, { b: 0.03, back: false });
  K.push(0, y0 - 0.08, 0); K.extrude(leafPts(len + 0.18, wid + 0.1, 9), -0.06, d, { b: 0.04, back: false }); K.pop();
  surf(K, face, kind); K.push(0, y0, 0);
  const n = 10;
  for (let j = 0; j < n; j++) {
    const t0 = j / n, t1 = (j + 1) / n, w0 = half(t0), w1 = half(t1);
    const h0 = d + 0.03 + Math.sin(t0 * PI) * 0.16, h1 = d + 0.03 + Math.sin(t1 * PI) * 0.16, band = j % 3 === 0 ? 0.88 : 1;
    K.face([[0, t0 * len, h0], [w0, t0 * len, d + 0.02], [w1, t1 * len, d + 0.02], [0, t1 * len, h1]], [0.5, 0, 0.85], 0.72 * band);
    K.face([[0, t0 * len, h0], [-w0, t0 * len, d + 0.02], [-w1, t1 * len, d + 0.02], [0, t1 * len, h1]], [-0.5, 0, 0.85], 1.15 * band);
  }
  metal(K, rim); K.beam([0, 0.02, d + 0.08], [0, len * 0.5, d + 0.2], 0.07, 0.05, { b: 0, up: [0, 0, 1] }); K.beam([0, len * 0.5, d + 0.2], [0, len * 0.92, d + 0.08], 0.05, 0.05, { b: 0, up: [0, 0, 1] });
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const yy = 0.3 + i * 0.4 - 0.12, t = (yy + 0.4) / len, w = half(Math.min(0.95, t));
    K.beam([0, yy, d + 0.17], [s * w, yy + w * 0.95, d + 0.05], 0.05, 0.05, { b: 0, up: [0, 0, 1] });
  }
  K.pop(); K.pop();
}

/** The Team Rocket R, height s, facing +Z. */
export function rocketR(K, x, y, z, s, col = P.red, kind = KIND.glow, k = 0.75, back = P.ink) {
  K.push(x, y, z, 0, 0, 0, s);
  surf(K, col, kind); K.k = k;
  const d = 0.06, o = { b: 0, back: false };
  K.extrude([[-0.32, -0.5], [-0.1, -0.5], [-0.1, 0.5], [-0.32, 0.5]], 0, d, o);
  const bowl = [[-0.12, 0.5]]; for (let i = 0; i <= 10; i++) { const a = HP - (i / 10) * PI; bowl.push([0.08 + Math.cos(a) * 0.27, 0.22 + Math.sin(a) * 0.28]); } bowl.push([-0.12, -0.06]);
  K.extrude(bowl, 0, d, o);
  K.extrude([[-0.02, 0.0], [0.14, -0.5], [0.38, -0.5], [0.2, 0.02]], 0, d, o);
  plain(K, back);
  const hole = [[-0.1, 0.34]]; for (let i = 0; i <= 8; i++) { const a = HP - (i / 8) * PI; hole.push([0.06 + Math.cos(a) * 0.12, 0.22 + Math.sin(a) * 0.12]); } hole.push([-0.1, 0.1]);
  K.extrude(hole, d, d + 0.015, o);
  K.pop();
}

// ---------------------------------------------------------------- architecture

/** Square basalt pier with bronze bands and a stepped capital. */
export function pier(K, x, y, z, w, h, { col = P.basalt, trim = P.ochre, cap: capOn = true, finial = false, ry = 0 } = {}) {
  K.push(x, y, z, ry);
  stone(K, P.basaltD); blk(K, 0, 0, 0, w * 1.4, 0.4, w * 1.4, { ao: 0.3 });
  stone(K, trim); blk(K, 0, 0.4, 0, w * 1.22, 0.18, w * 1.22);
  const top = h - (capOn ? 0.5 : 0);
  stone(K, col); taper(K, 0, 0.58, 0, w, w * 0.86, top - 0.58, { k0: 0.7 });
  metal(K, P.bronze);
  for (const f of [0.12, 0.86]) { const yy = 0.58 + (top - 0.58) * f, ww = w * (1 - 0.14 * f) + 0.08; K.box(0, yy, 0, ww, 0.14, ww, { b: 0.03 }); }
  // inset bronze flute on each face
  metal(K, P.gold);
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); const y0 = 0.58 + (top - 0.58) * 0.2, y1 = 0.58 + (top - 0.58) * 0.78; K.beam([0, y0, w * 0.49], [0, y1, w * 0.45], w * 0.12, 0.05, { b: 0 }); K.pop(); }
  if (capOn) {
    stone(K, trim); blk(K, 0, top, 0, w * 1.15, 0.22, w * 1.15);
    stone(K, P.basaltL); blk(K, 0, top + 0.22, 0, w * 1.4, 0.28, w * 1.4);
  }
  if (finial) { metal(K, P.gold); spike(K, 0, h, 0, w * 0.8, w * 1.3); }
  K.pop();
}

/** Heavy bronze fire bowl on a square plinth. Returns the flame anchor. */
export function fireBowl(K, x, y, z, s = 1, h = 1.1) {
  K.push(x, y, z, 0, 0, 0, s);
  stone(K, P.basaltD); blk(K, 0, 0, 0, 1.0, 0.22, 1.0);
  stone(K, P.basalt); taper(K, 0, 0.22, 0, 0.7, 0.5, h - 0.22);
  metal(K, P.gold); K.box(0, h * 0.6, 0, 0.68, 0.1, 0.68, { b: 0.02 });
  metal(K, P.bronzeD);
  const n = seg(14, 10);
  K.lathe(0, h, 0, [[0.25, -0.04, 0.7], [0.5, 0.08], [0.68, 0.26], [0.72, 0.4], [0.62, 0.42], [0.52, 0.3, 0.6]], n);
  metal(K, P.gold); K.lathe(0, h, 0, [[0.7, 0.33], [0.77, 0.36], [0.77, 0.44], [0.68, 0.45]], n);
  for (let i = 0; i < 4; i++) { const a = i * HP + PI / 4; K.rod([Math.cos(a) * 0.72, h + 0.4, Math.sin(a) * 0.72], [Math.cos(a) * 0.84, h + 0.78, Math.sin(a) * 0.84], 0.07, 0.02, 5); }
  surf(K, 0xff7a28, KIND.lava); K.lathe(0, h, 0, [[0.58, 0.32], [0.35, 0.44], [0, 0.48]], n);
  const w = K.world(0, h + 0.38, 0); K.pop();
  return { x: w.x, y: w.y, z: w.z, s };
}

/** Wall sconce facing +Z. Returns the flame anchor. */
export function sconce(K, x, y, z, s = 0.5) {
  metal(K, P.bronzeD); K.box(x, y - 0.2, z + 0.04, 0.34, 0.7, 0.08, { b: 0.02 });
  metal(K, P.bronze); K.tube(curve([[x, y - 0.45, z], [x, y - 0.4, z + 0.35], [x, y - 0.1, z + 0.45]], 5), 0.04, 5);
  K.lathe(x, y - 0.15, z + 0.45, [[0.06, 0], [0.22, 0.1], [0.3, 0.24], [0.25, 0.25], [0.2, 0.18]], 10);
  surf(K, 0xff7a28, KIND.lava); K.lathe(x, y - 0.15, z + 0.45, [[0.23, 0.2], [0, 0.27]], 8);
  const w = K.world(x, y + 0.06, z + 0.45);
  return { x: w.x, y: w.y, z: w.z, s };
}

/** Pointed arch outline. */
export function ogive(w, h, n = 8) {
  const r = w * 0.8, rise = Math.sqrt(r * r - (r - w / 2) ** 2), y0 = h - rise, pts = [[-w / 2, 0], [w / 2, 0]];
  const amax = Math.acos((r - w / 2) / r);
  for (let i = 0; i <= n; i++) { const a = (i / n) * amax; pts.push([w / 2 - r + Math.cos(a) * r, y0 + Math.sin(a) * r]); }
  for (let i = n - 1; i >= 0; i--) { const a = (i / n) * amax; pts.push([-(w / 2 - r + Math.cos(a) * r), y0 + Math.sin(a) * r]); }
  return pts;
}
/** Recessed pointed niche on a wall face at z=0. */
export function niche(K, x, y, w, h, { frame = P.ochre, back = P.basaltD, line = P.gold } = {}) {
  K.push(x, y, 0);
  stone(K, frame); K.extrude(ogive(w + 0.5, h + 0.35), -0.05, 0.16, { b: 0.05, back: false });
  metal(K, line); K.extrude(ogive(w + 0.14, h + 0.1), 0.1, 0.19, { b: 0, back: false });
  stone(K, back); K.extrude(ogive(w, h), 0.1, 0.21, { b: 0, back: false, k: 0.8 });
  K.pop();
}

/** Carved strata relief: three stacked bands of earth. */
export function strataRelief(K, x, y, z, w, h) {
  const cols = [P.sienna, P.ochre, P.ochreL, P.ochreD];
  const n = 4;
  for (let i = 0; i < n; i++) {
    const y0 = y + (i / n) * h, pts = [], m = 6, amp = h * 0.06;
    const edge = (j, k) => (k === 0 || k === n ? 0 : Math.sin(j * 1.3 + k * 2.1) * amp);
    for (let j = 0; j <= m; j++) pts.push([x - w / 2 + (w * j) / m, y0 + edge(j, i) + 0.02]);
    for (let j = m; j >= 0; j--) pts.push([x - w / 2 + (w * j) / m, y0 + h / n + edge(j, i + 1) - 0.02]);
    stone(K, cols[i]); K.extrude(pts, z, z + 0.06 + (i % 2) * 0.05, { b: 0.02, back: false });
  }
}

/** Banded sandstone outcrop. */
export function outcrop(K, x, y, z, r, h, n = 3) {
  const c = K.pick(ROCKS);
  column(K, x, y - 0.3, z, r, h + 0.3, c, { detail: 0.9 });
  for (let i = 0; i < n; i++) {
    const a = K.R() * TAU, d = r * K.rnd(0.8, 1.2), rr = r * K.rnd(0.45, 0.7);
    column(K, x + Math.cos(a) * d, y - 0.3, z + Math.sin(a) * d, rr, h * K.rnd(0.35, 0.7) + 0.3, K.pick(ROCKS), { detail: 0.8 });
  }
}
export function rubble(K, x, y, z, r, n = 5) {
  for (let i = 0; i < count(n); i++) { const a = K.R() * TAU, d = r * Math.sqrt(K.R()), s = K.rnd(0.1, 0.3); boulder(K, x + Math.cos(a) * d, y, z + Math.sin(a) * d, s, s * 1.1, K.pick(ROCKS)); }
}

// ---------------------------------------------------------------- guardian statue

let guardianGeo;
/** Horned guardian beast in the manner of the classic gym statues. Stands on y=0, faces +Z, ~1.7 tall. */
export function guardian() {
  if (guardianGeo) return guardianGeo;
  const K = new Kit(5);
  const body = (X, y, z) => {
    const x = Math.abs(X);
    let d = ell(x, y, z, 0, 0.62, 0, 0.36, 0.42, 0.32);                       // belly
    d = smin(d, ell(x, y, z, 0, 0.98, -0.02, 0.34, 0.26, 0.27), 0.12);         // chest
    d = smin(d, ell(x, y, z, 0.24, 0.36, 0.0, 0.17, 0.24, 0.2), 0.08);         // thigh
    d = smin(d, cap(x, y, z, 0.25, 0.3, 0.02, 0.26, 0.08, 0.04, 0.13, 0.12), 0.06);
    d = smin(d, ell(x, y, z, 0.27, 0.07, 0.12, 0.14, 0.09, 0.2), 0.05);        // foot
    d = smin(d, cap(x, y, z, 0.3, 1.02, 0, 0.46, 0.8, 0.1, 0.12, 0.1), 0.06);  // upper arm
    d = smin(d, cap(x, y, z, 0.46, 0.8, 0.1, 0.4, 0.74, 0.32, 0.1, 0.09), 0.05);
    d = smin(d, ell(x, y, z, 0.39, 0.74, 0.36, 0.1, 0.1, 0.1), 0.03);
    d = smin(d, ell(x, y, z, 0.33, 1.1, -0.02, 0.15, 0.1, 0.16), 0.04);        // pauldron
    d = smin(d, ell(x, y, z, 0, 1.34, 0.06, 0.22, 0.2, 0.23), 0.1);            // head
    d = smin(d, cap(x, y, z, 0, 1.32, 0.14, 0, 1.27, 0.4, 0.16, 0.11), 0.06);  // snout
    d = smin(d, ell(x, y, z, 0, 1.18, 0.26, 0.13, 0.06, 0.16), 0.03);          // jaw
    d = smax(d, -ell(x, y, z, 0, 1.215, 0.42, 0.12, 0.018, 0.12), 0.01);       // mouth
    d = smin(d, cap(x, y, z, 0.06, 1.45, 0.22, 0.17, 1.47, 0.14, 0.04, 0.04), 0.03); // brow
    d = smax(d, -ell(x, y, z, 0.13, 1.39, 0.24, 0.05, 0.035, 0.05), 0.015);    // eye
    d = smin(d, cap(x, y, z, 0, 1.36, 0.38, 0, 1.62, 0.5, 0.075, 0.012), 0.02); // horn
    d = smin(d, cap(x, y, z, 0.13, 1.46, -0.02, 0.24, 1.66, -0.12, 0.07, 0.015), 0.03); // ear
    d = smin(d, cap(x, y, z, 0, 1.5, 0.12, 0, 1.64, -0.08, 0.05, 0.02), 0.03); // crest
    d = smin(d, cap(x, y, z, 0, 0.45, -0.2, 0, 0.14, -0.5, 0.2, 0.1), 0.1);    // tail
    d = smin(d, cap(x, y, z, 0, 0.14, -0.5, 0, 0.1, -0.68, 0.1, 0.05), 0.05);
    for (let i = 0; i < 4; i++) { const yy = 1.3 - i * 0.24, zz = -0.16 - Math.sin((i / 3) * 2.2) * 0.16; d = smin(d, cap(x, y, z, 0, yy, zz, 0, yy + 0.1, zz - 0.17, 0.07, 0.015), 0.03); }
    d = smin(d, cap(x, y, z, 0.36, 1.14, -0.02, 0.46, 1.3, -0.06, 0.06, 0.012), 0.02);
    return Math.max(d, -y);
  };
  stone(K, 0xffffff);
  const h = clamp(0.042 / Math.sqrt(Q), 0.036, 0.06);
  sculpt(K, body, [-0.62, -0.04, -0.8], [0.62, 1.74, 0.6], h, (x, y, z, ao, ny) => {
    // belly plates
    const ax = Math.abs(x);
    let k = 0.45 + 0.6 * ao;
    if (z > 0.18 && ax < 0.2 && y > 0.35 && y < 1.0) k *= 1.12 * (0.85 + 0.15 * Math.abs(Math.sin(y * 22)));
    if (y > 1.42 && z > 0.36) k *= 1.2;
    return k * (0.85 + 0.15 * clamp(y / 1.2, 0, 1)) + ny * 0.05;
  });
  guardianGeo = K.geometry(); K.release();
  return guardianGeo;
}

/** Guardian on a plinth. Footprint about 1.1 m. */
export function statue(K, x, y, z, ry = 0, s = 1, { col = 0xb8a898, plinth = 0.85, eyes = P.amber } = {}) {
  K.push(x, y, z, ry, 0, 0, s);
  stone(K, P.basaltD); blk(K, 0, 0, 0, 1.15, 0.2, 1.15);
  stone(K, P.basalt); blk(K, 0, 0.2, 0, 0.95, plinth - 0.35, 0.95, { ao: 0.25 });
  metal(K, P.bronze); K.box(0, plinth - 0.17, 0, 1.02, 0.06, 1.02, { b: 0.015 });
  stone(K, P.ochreL); blk(K, 0, plinth - 0.14, 0, 1.12, 0.14, 1.12);
  metal(K, P.gold); K.box(0, plinth * 0.52, 0.48, 0.62, 0.26, 0.03, { b: 0.01 });
  plain(K, P.ink); for (let i = 0; i < 2; i++) K.box(0, plinth * 0.52 + 0.05 - i * 0.1, 0.497, 0.44 - i * 0.14, 0.03, 0.01, { b: 0 });
  K.push(0, plinth, 0.02, 0, 0, 0, 0.95);
  stamp(K, guardian(), col);
  glow(K, eyes, 0.9); for (const e of [-1, 1]) K.ball(e * 0.12, 1.39, 0.215, 0.03, 0.022, 0.03, 6, 4);
  K.pop(); K.pop();
}

/** Add a kit as a few meshes split along Z, so that parts out of view are culled. */
export function addSplit(parent, K, mat, cast, size = 36) {
  if (!K.n) return;
  for (const g of chunk(K.geometry(), size)) { const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; parent.add(m); }
}
