// Shared helpers for the Weedle line: named pose channels, grounding, springs, stingers and GLSL snippets.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../../core.js';
import { clip } from '../kit/index.js';
import { NEUTRAL } from '../kit/clips.js';

export { clamp, damp, lerp, smooth };

// ---------- vector helpers ----------
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---------- named pose channels ----------
// These bodies have no legs or standard arms, so the kit's limb channels carry custom controls.
const SPARE = ['fzL', 'fzR', 'fyL', 'fyR', 'fx', 'bz', 'by', 'flap', 'fold', 'beat', 'tLift', 'tCurl', 'wag', 'ear', 'jaw', 'puff', 'aux', 'aux2', 'upL', 'upR', 'fwL', 'fwR', 'bend'];
const ZERO = Object.fromEntries(Object.keys(NEUTRAL).map((k) => [k, 0]));

/** Bind readable control names to spare kit channels. A name ending in `*` is a left/right pair. */
export function controls(names) {
  const map = {}, pairs = {}; let i = 0;
  for (const n of names) {
    if (n.endsWith('*')) { const b = n.slice(0, -1); map[b + 'L'] = SPARE[i++]; map[b + 'R'] = SPARE[i++]; pairs[b] = [b + 'L', b + 'R']; }
    else map[n] = SPARE[i++];
  }
  if (i > SPARE.length) throw new Error('too many controls');
  const tr = (o) => {
    const r = {};
    for (const k in o) {
      if (pairs[k]) for (const p of pairs[k]) r[map[p]] = o[k];
      else if (map[k]) r[map[k]] = o[k];
      else if (SPARE.includes(k) || SPARE.includes(k + 'L')) throw new Error('channel in use: ' + k);
      else r[k] = o[k];
    }
    return r;
  };
  const keys = Object.keys(map);
  return {
    clip: (dur, ks, extra) => clip(dur, ks.map(([t, o, e]) => [t, tr(o), e]), extra),
    /** A full stance: every channel not given is zero, so kit defaults never leak in. */
    stance: (o) => ({ ...ZERO, ...tr(o) }),
    read(o, out = {}) { for (const k of keys) out[k] = o[map[k]]; return out; },
  };
}

// ---------- motion helpers ----------
export class Spring {
  constructor(k = 120, c = 10, lim = 1) { this.x = 0; this.v = 0; this.k = k; this.c = c; this.lim = lim; }
  step(target, dt) {
    const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    if (Math.abs(this.x) > this.lim) { this.x = clamp(this.x, -this.lim, this.lim); this.v *= 0.5; }
    return this.x;
  }
}
/** Per-instance state stored on the pose context. */
export const state = (ctx, init) => (ctx.st ||= init());

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _ax = new THREE.Vector3();
export function turn(b, x, y, z, order = 'YXZ') { b.quaternion.multiply(_q.setFromEuler(_e.set(x, y, z, order))); }
export function turnAxis(b, axis, a) { b.quaternion.multiply(_q.setFromAxisAngle(_ax.set(axis[0], axis[1], axis[2]).normalize(), a)); }

/** Place the pivot so it rotates about `c` (model space). */
const _v = new THREE.Vector3();
export function place(pivot, c, x, y, z, rx, ry, rz) {
  pivot.rotation.set(rx, ry, rz, 'YXZ');
  _v.set(c[0], c[1], c[2]).multiply(pivot.scale).applyQuaternion(pivot.quaternion);
  pivot.position.set(x + c[0] - _v.x, y + c[1] - _v.y, z + c[2] - _v.z);
}

// ---------- grounding ----------
const hulls = new WeakMap();
const DIRS = [];
for (let i = 0; i < 80; i++) { const y = 1 - (2 * (i + 0.5)) / 80, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
DIRS.push([0, -1, 0], [0, 1, 0]);
function hull(geo, bones) {
  if (hulls.has(geo)) return hulls.get(geo);
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, n = P.length / 3;
  const best = bones.map(() => new Float32Array(DIRS.length).fill(-1e9)), at = bones.map(() => new Int32Array(DIRS.length).fill(-1));
  for (let i = 0; i < n; i++) {
    const b = SI[i * 4], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let d = 0; d < DIRS.length; d++) { const s = x * DIRS[d][0] + y * DIRS[d][1] + z * DIRS[d][2]; if (s > best[b][d]) { best[b][d] = s; at[b][d] = i; } }
  }
  const out = bones.map((b, bi) => {
    const o = b.userData.bind, pts = [];
    for (const i of new Set(at[bi])) if (i >= 0) pts.push(P[i * 3] - o.x, P[i * 3 + 1] - o.y, P[i * 3 + 2] - o.z);
    return new Float32Array(pts);
  });
  hulls.set(geo, out); return out;
}
const _mats = [];
/** Lowest point of the posed body in the creature's own space. `extra` adds [boneIndex, Float32Array] probes. */
export function lowest(ctx, extra) {
  const { bones, pivot } = ctx, H = hull(ctx.mesh.geometry, bones);
  pivot.updateMatrix();
  let lo = 1e9;
  const scan = (e, pts) => { for (let i = 0; i < pts.length; i += 3) { const y = e[1] * pts[i] + e[5] * pts[i + 1] + e[9] * pts[i + 2] + e[13]; if (y < lo) lo = y; } };
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i], m = (_mats[i] ||= new THREE.Matrix4());
    b.updateMatrix();
    m.multiplyMatrices(i ? _mats[b.userData.pi ??= bones.indexOf(b.parent)] : pivot.matrix, b.matrix);
    scan(m.elements, H[i]);
  }
  if (extra) for (const [i, pts] of extra) scan(_mats[i].elements, pts);
  return lo;
}
/** Keep the body above the floor. `settle` 0..1 also pulls it down onto the floor. */
export function ground(ctx, settle = 0, extra) {
  const lo = lowest(ctx, extra) - 0.004;
  if (lo < 0) ctx.pivot.position.y -= lo; else if (settle > 0) ctx.pivot.position.y -= lo * settle;
}

// ---------- shapes ----------
/** Glossy conical stinger from `a` to `b`. `cap` rounds off the base for free-standing drills. */
export function stinger(S, a, b, r, o = {}) {
  const n = o.seg || 14, cap = o.cap ?? 0, bulge = o.bulge ?? 0.12, radii = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n; let w;
    if (t < cap) { const u = 1 - t / cap; w = Math.sqrt(Math.max(0, 1 - u * u)) * 0.98 + 0.02; }
    else { const u = (t - cap) / (1 - cap); w = Math.min(1, (1 - u) * (1 + bulge * Math.sin(Math.PI * u) * 1.5)); }
    radii.push(Math.max(0.0012, r * w));
  }
  return S.spike(a, b, r, { radii, nu: o.nu || 20, seg: n, color: 'sting', ...o });
}

// ---------- GLSL ----------
export const f = (v) => (v < 0 ? `(${(+v).toFixed(5)})` : (+v).toFixed(5));
export const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const v3 = (a) => `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`;

/** GLSL for a tangent frame on the mirrored head: declares vec2 `e` and float `ed`. */
export function faceFrame(at, n) {
  const N = new THREE.Vector3(...n).normalize(), R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize(), U = new THREE.Vector3().crossVectors(N, R);
  return `vec3 eo = q - ${v3(at)}; vec2 e = vec2(dot(eo, ${v3(R.toArray())}), dot(eo, ${v3(U.toArray())})); float ed = dot(eo, ${v3(N.toArray())});`;
}

function smoothOutline(pts, sub) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n];
    const tb = b[2] ? [0, 0] : [(c[0] - a[0]) * 0.5, (c[1] - a[1]) * 0.5], tc = c[2] ? [0, 0] : [(d[0] - b[0]) * 0.5, (d[1] - b[1]) * 0.5];
    const k = b[2] && c[2] ? 1 : sub;
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
      out.push([0, 1].map((m) => h[0] * b[m] + h[1] * tb[m] + h[2] * c[m] + h[3] * tc[m]));
    }
  }
  return out;
}
/** Signed-distance GLSL function for a smoothed closed outline. [x, y, 1] marks a sharp corner. */
export function polyFn(name, pts, sub = 4) {
  const o = smoothOutline(pts, sub);
  return `float ${name}(vec2 p){ const vec2 v[${o.length}] = vec2[${o.length}](${o.map((p) => v2(p[0], p[1])).join(',')});
  float d = dot(p-v[0],p-v[0]); float s = 1.;
  for (int i=0, j=${o.length - 1}; i<${o.length}; j=i, i++) { vec2 e=v[j]-v[i]; vec2 w=p-v[i]; vec2 b=w-e*clamp(dot(w,e)/max(dot(e,e),1e-10),0.,1.); d=min(d,dot(b,b));
    bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; }
  return s*sqrt(d); }\n`;
}

// Expression strokes shared by the custom eyes: happy arc, hurt chevron, closed line.
export const EYE_LIB = /* glsl */`
float wArc(vec2 e, float R, float w){ vec2 h = e - vec2(0., -R*.55); return max(abs(length(h*vec2(1.,.9))-R)-w, -h.y+R*.2); }
float wChev(vec2 e, float R, float w){ return min(cSeg(e, vec2(R*.8,R*.62), vec2(-R*.7,0.)), cSeg(e, vec2(R*.8,-R*.62), vec2(-R*.7,0.)))-w; }
float wShut(vec2 e, float R, float w){ float u = clamp(e.x/R,-1.,1.); return max(abs(e.y + R*.15*(1.-u*u)) - w*(1.-.5*u*u), abs(e.x)-R); }
float wSmax(float a, float b, float k){ return -cSmin(-a,-b,k); }
`;
