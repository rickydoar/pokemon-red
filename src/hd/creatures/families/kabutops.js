import * as THREE from 'three';
import { clip } from '../kit/index.js';
import { BATTLE, WINDUP, STRIKE } from '../kit/clips.js';
import { Sculpt } from '../kit/sculpt.js';
import { fossil, Spring, Limb, probes, ground, modelMatrix, chainW, keys, gauss, clamp, lerp, smooth, TAU, f5, v3 } from './fossils.js';

// Shared helpers for Omastar, Kabutops and Aerodactyl. They build on the fossil family's mesh
// format, shading and rig, and are baked by tools/bake/kabutops.mjs.

export { fossil, Spring, Limb, probes, ground, modelMatrix, chainW, keys, gauss, clamp, lerp, smooth, TAU, f5, v3 };

export const V = (a, y, z) => (a.isVector3 ? a.clone() : Array.isArray(a) ? new THREE.Vector3(a[0], a[1], a[2]) : new THREE.Vector3(a, y, z));
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const norm = (a) => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);

export const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(p)), false, 'centripetal');
export const bez = (a, c, b, t) => a.map((v, i) => lerp(lerp(v, c[i], t), lerp(c[i], b[i], t), t));

/** Blend two weight lists. */
export function mixW(a, b, k) {
  if (typeof a === 'string') a = [[a, 1]]; if (typeof b === 'string') b = [[b, 1]];
  if (k <= 0) return a; if (k >= 1) return b;
  const m = new Map();
  for (const [n, w] of a) m.set(n, (m.get(n) || 0) + w * (1 - k));
  for (const [n, w] of b) m.set(n, (m.get(n) || 0) + w * k);
  return [...m];
}

// ---------------------------------------------------------------- geometry

/** A kit Sculpt sharing G's skeleton, for G.sculpt(). `layers` names its paint layers. */
export function sculptor(G, def, layers = []) {
  const S = new Sculpt({ ...def, colors: Object.fromEntries(layers.map((l) => [l, 0])) });
  S.bones = G.S.bones; S.bi = G.S.bi;
  return S;
}

/**
 * A tapered horn, claw or tooth from `base` along `dir`, hooking toward `bend`.
 * o: { w, part, nu, nv, hook, flare, flat, pow, d(k) }
 */
export function horn(G, base, dir, bend, len, r, o = {}) {
  const B = V(base), D = V(dir).normalize(), H = V(bend); H.addScaledVector(D, -H.dot(D)).normalize();
  const S = new THREE.Vector3().crossVectors(H, D), hook = o.hook ?? 0.2, flare = o.flare ?? 0, flat = o.flat ?? 1, pw = o.pow ?? 1;
  const at = (k) => B.clone().addScaledVector(D, len * k).addScaledVector(H, len * hook * k * k);
  return G.grid(o.nu || 10, o.nv || 6, (u, v) => {
    const k = 1 - (1 - v) ** 1.15, a = u * TAU;
    const T = D.clone().addScaledVector(H, 2 * hook * k).normalize(), N = new THREE.Vector3().crossVectors(T, S);
    const rad = r * (1 - k) ** (0.85 / pw) * (1 + flare * (1 - k) ** 4);
    const p = at(k).addScaledVector(S, Math.cos(a) * rad).addScaledVector(N, Math.sin(a) * rad * flat);
    return { p: p.toArray(), ao: o.ao ? o.ao(k) : 0.7 + 0.3 * smooth(0, 0.4, k), d: o.d ? o.d(k) : undefined };
  }, { wrap: true, w: o.w, part: o.part, ln: o.ln });
}

// ---------------------------------------------------------------- clips

/** Map friendly channel names onto kit channels. A name without its L/R suffix sets both sides. */
export function controls(map) {
  const conv = (o) => {
    const r = {};
    for (const k in o) {
      if (map[k]) r[map[k]] = o[k];
      else if (map[k + 'L']) { r[map[k + 'L']] = o[k]; r[map[k + 'R']] = o[k]; }
      else r[k] = o[k];
    }
    return r;
  };
  const zero = (o) => Object.fromEntries(Object.keys(o).map((k) => [k, 0]));
  return {
    clip: (dur, K, extra) => clip(dur, K.map(([t, o, e]) => [t, conv(o), e]), extra),
    battle: (o) => ({ ...zero(BATTLE), ...conv(o) }),
    windup: (o) => ({ ...zero(WINDUP), ...conv(o) }),
    strike: (o) => ({ ...zero(STRIKE), ...conv(o) }),
    view: (o) => { const v = {}; for (const k in map) Object.defineProperty(v, k, { get: () => o[map[k]] }); return v; },
  };
}

/** The windup-free version of a clip: starts in the wound-up pose and strikes at `at`. */
export function fastOf(c, dur, at) {
  const K = c.keys.slice(1), t1 = K[1].t;
  return { ...c, dur, keys: K.map((k, i) => ({ ...k, t: i === 0 ? 0 : i === 1 ? at : at + ((k.t - t1) / (1 - t1)) * (1 - at) })) };
}

// ---------------------------------------------------------------- surfaces

/**
 * A closed lens-sectioned sheet (blade, plate, membrane). fn(u, v) -> [x,y,z] on the mid surface.
 * o.thick(u, v): half thickness. o.at(u, v, side) adds per-vertex data. Faces whose normal is
 * cross(du, dv) have side 1.
 */
export function slab(G, nu, nv, fn, o = {}) {
  const P = [], N = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(V(fn(i / nu, j / nv)));
  const at = (i, j) => P[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    let n = new THREE.Vector3();
    for (let r = 1; r <= 4 && n.lengthSq() < 1e-14; r++) n.crossVectors(at(i + r, j).clone().sub(at(i - r, j)), at(i, j + r).clone().sub(at(i, j - r)));
    N.push(n.lengthSq() < 1e-14 ? V(0, 1, 0) : n.normalize());
  }
  const th = typeof o.thick === 'function' ? o.thick : () => o.thick ?? 0.005;
  for (const s of [1, -1]) {
    G.grid(nu, nv, (u, v, i, j) => {
      const k = j * (nu + 1) + i;
      return { p: P[k].clone().addScaledVector(N[k], s * th(u, v)).toArray(), ...(o.at ? o.at(u, v, s) : null) };
    }, { w: o.w, part: o.part, d: o.d, ln: o.ln, flip: s < 0, weld: 0 });
  }
}

/** A tube closed at both ends. r(t) radius; o.flat squashes along o.up; o.bone binds it rigidly. */
export function rod(G, pts, r, o = {}) {
  const c = curve(pts), len = c.getLength(), R = typeof r === 'function' ? r : () => r;
  const cap = (t) => {
    const a = o.capA === false ? 1 : Math.sqrt(clamp((t * len) / Math.max(R(0), 1e-4), 0, 1) * (2 - clamp((t * len) / Math.max(R(0), 1e-4), 0, 1)));
    const e = clamp(((1 - t) * len) / Math.max(R(1), 1e-4), 0, 1);
    return a * Math.sqrt(e * (2 - e));
  };
  const flat = typeof o.flat === 'function' ? o.flat : () => o.flat ?? 1;
  const at = o.at || (() => ({ w: o.bone }));
  return G.tube(pts, { nu: 10, nv: 12, ...o, at, w: (t) => R(t) * cap(t), h: (t) => R(t) * cap(t) * flat(t) });
}

// ---------------------------------------------------------------- face shading

/** Tangent frame for a decal: X points away from the midline, Y up. */
export function frameAt(at, n) {
  const N = V(n).normalize(), X = new THREE.Vector3().crossVectors(AY, N).normalize();
  return { at: V(at), N, X, Y: new THREE.Vector3().crossVectors(N, X) };
}
export const frameGLSL = (name, F) => `const vec3 ${name}P=${v3(F.at.toArray())}, ${name}N=${v3(F.N.toArray())}, ${name}X=${v3(F.X.toArray())}, ${name}Y=${v3(F.Y.toArray())};`;

export const LIB = /* glsl */`
float eAA(float d){ float w = clamp(fwidth(d), .002, .3)*.8; return 1.-smoothstep(-w, w, d); }
float eMax(float a, float b, float k){ return -cSmin(-a, -b, k); }
`;

/**
 * Fierce almond eye, in units of its half width. Expects frame `E`.
 * o: { w, h, brow, slant, low, look:[x,y], ir:[x,y], iris: glsl color | null, pupil:[x,y], ink, depth }
 */
export function eyeGLSL(o) {
  const g = f5, H = o.h / o.w;
  return /* glsl */`{
  vec3 ed = q-EP; vec2 e = vec2(dot(ed,EX), dot(ed,EY))/${g(o.w)};
  if (abs(dot(ed,EN)) < ${g(o.depth || o.w * 1.6)} && length(e) < 2.6) {
    const float H=${g(H)};
    float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wide=uEye2.z;
    e /= 1.+wide*.1;
    float ux = clamp(e.x,-1.3,1.3), bow = max(1.-ux*ux,0.);
    float brow = H*(${g(o.brow ?? 0.35)} + ${g(o.slant ?? 0.55)}*ux) + H*${g(o.arch ?? 0.15)}*bow;
    brow += H*(wide*.5 - angry*(.35-.28*ux));
    float low = -H*${g(o.low ?? 0.8)} + H*${g(o.lowSlant ?? 0.2)}*ux + H*${g(o.lowBow ?? 0.6)}*ux*ux + H*angry*.12;
    float outer = cEll(e-vec2(${g(o.ox ?? -0.05)},0.), vec2(1.12, H*1.6));
    float closeY = -H*.3 + H*.2*ux - H*.12*bow;
    float top = mix(brow, closeY, blink), bot = mix(low, closeY, blink);
    float ap = eMax(outer, max(e.y-top, bot-e.y), .12);
    float vis = (1.-smoothstep(.35,.6,max(happy,hurt)))*(1.-smoothstep(.86,1.,blink));
    float inside = eAA(ap)*vis;
    vec3 ec = mix(vec3(1.,.99,.97), vec3(.66,.68,.84), smoothstep(-.4,-.05,e.y-top)*.5);
    vec2 ir = vec2(${g(o.ir[0])}, ${g(o.ir[1])})*(1.-wide*.15);
    vec2 ip = e-vec2(${g(o.look[0])}, ${g(o.look[1])})-vec2(uEye2.x*side*.2, uEye2.y*.08);
    ${o.iris ? `float id = cEll(ip, ir), gy = ip.y/ir.y;
    vec3 ic = mix(${o.iris}*1.5+vec3(.05), ${o.iris}, smoothstep(-.8,-.1,gy)); ic = mix(ic, ${o.iris}*.35, smoothstep(0.,.8,gy));
    ic = mix(ic, ${o.iris}*.2, smoothstep(-.12,-.02,id));
    ec = mix(ec, ic, eAA(id));` : ''}
    ec = mix(ec, vec3(.008,.01,.02), eAA(cEll(ip, ir*vec2(${g(o.pupil[0])}, ${g(o.pupil[1])})*uEye2.w)));
    vec2 gp = vec2(ip.x*side, ip.y);
    float gl = eAA(cEll(gp-vec2(ir.x*.35, ir.y*.3-angry*.1), vec2(max(ir.x*.28,.07), max(ir.y*.2,.07))));
    ec = mix(ec, vec3(1.), gl); gGlint = gl*inside;
    float ow = mix(.06,${g(o.lash ?? 0.16)},smoothstep(-.15,.05,e.y-top));
    float outline = eAA(ap-ow)*vis;
    float closed = eAA(max(abs(e.y-closeY)-.09*(.35+.65*bow), abs(e.x)-.95))*smoothstep(.8,.95,blink)*(1.-smoothstep(.35,.6,max(happy,hurt)));
    vec2 hp = e-vec2(0.,-.75);
    float hl = eAA(max(abs(length(hp*vec2(1.,.9))-.8)-.12, -hp.y+.3))*smoothstep(.35,.6,happy);
    float hd = eAA(min(cSeg(e, vec2(.65,.5), vec2(-.6,0.)), cSeg(e, vec2(.65,-.5), vec2(-.6,0.)))-.13)*smoothstep(.35,.6,hurt);
    float ink = max(max(outline,closed),max(hl,hd));
    col = mix(col, ${o.ink || 'vec3(.03,.02,.02)'}, ink);
    col = mix(col, ec, inside); gEye = max(inside, ink*.5);
    gGloss *= 1.-max(ink,inside); gSheen *= 1.-max(ink,inside);
  }
}`;
}

// ---------------------------------------------------------------- rig

/** Clear what the kit did this frame. */
export function reset(c) {
  c.pivot.position.set(0, 0, 0); c.pivot.rotation.set(0, 0, 0); c.pivot.scale.set(1, 1, 1);
  for (const b of c.bones) { b.position.copy(b.userData.rest); b.quaternion.identity(); b.scale.set(1, 1, 1); }
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _g = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _m = new THREE.Matrix4(), _M = new THREE.Matrix4(), _s = new THREE.Vector3();
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();
function frameQ(out, dir, pole) {
  _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y);
  return out.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
}
/** Model-space rotation of a bone. */
export function modelQ(ctx, bone, out) { modelMatrix(ctx, bone, _M).decompose(_g, out, _s); return out; }

/** Two-bone IK solved in model space. */
export class Leg {
  constructor(ctx, up, lo, ft, pole) {
    Object.assign(this, { ctx, up: ctx.B[up], lo: ctx.B[lo], ft: ctx.B[ft], pole: V(pole).normalize() });
    const h = this.up.userData.bind, k = this.lo.userData.bind, a = this.ft.userData.bind;
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.i1 = frameQ(new THREE.Quaternion(), _a.subVectors(k, h), this.pole).invert();
    this.i2 = frameQ(new THREE.Quaternion(), _a.subVectors(a, k), this.pole).invert();
  }
  solve(target, footQ) {
    const { up, lo, ft, l1, l2 } = this;
    modelMatrix(this.ctx, up.parent, _M).decompose(_g, _pq, _s);
    const H = _a.copy(up.position).applyMatrix4(_M), D = _b.subVectors(target, H); let d = D.length();
    if (d < 1e-5) D.set(0, -1, 0); else D.divideScalar(d);
    d = clamp(d, Math.abs(l1 - l2) + 0.04, (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    const pole = _e.copy(this.pole).applyQuaternion(footQ);
    const P = _c.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
    const K = _d.copy(H).addScaledVector(D, al).addScaledVector(P, hg), A = _g.copy(H).addScaledVector(D, d);
    frameQ(_q, K.sub(H), pole).multiply(this.i1);
    up.quaternion.copy(_q2.copy(_pq).invert()).multiply(_q);
    frameQ(_q3, A.sub(H).addScaledVector(D, -al).addScaledVector(P, -hg), pole).multiply(this.i2);
    lo.quaternion.copy(_q2.copy(_q).invert()).multiply(_q3);
    ft.quaternion.copy(_q2.copy(_q3).invert()).multiply(footQ);
  }
}

/** Direction from elevation and azimuth, azimuth 0 pointing outward and pi/2 forward. */
export const dirOf = (out, sg, el, az) => { const c = Math.cos(el); return out.set(sg * c * Math.cos(az), Math.sin(el), c * Math.sin(az)); };

/** Aims a bone so that its bind direction `d` points along a model-space direction. */
export class Aim {
  constructor(ctx, bone, d, pole) { this.ctx = ctx; this.b = ctx.B[bone]; this.inv = frameQ(new THREE.Quaternion(), V(d), V(pole)).invert(); }
  set(dir, pole) {
    modelQ(this.ctx, this.b.parent, _pq);
    frameQ(_q, dir, pole).multiply(this.inv);
    this.b.quaternion.copy(_pq).invert().multiply(_q);
    return this;
  }
}

/** Tracks body velocity to drive secondary motion. */
export class Inertia {
  constructor() { this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.init = false; }
  step(x, y, z, dt) {
    if (dt > 0 && this.init) this.v.set(x, y, z).sub(this.p).divideScalar(dt).clampLength(0, 4); else this.v.set(0, 0, 0);
    this.p.set(x, y, z); this.init = true; return this.v;
  }
}
