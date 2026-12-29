import * as THREE from 'three';
import { clip } from '../kit/clips.js';

// Shared helpers for Caterpie, Metapod and Butterfree.

export const f = (v) => (+v).toFixed(5);
export const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const v3 = (a) => `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`;
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Tangent frame on the surface, matching the kit's eye projection. */
export function frame(n) {
  const N = new THREE.Vector3(...n).normalize();
  const R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize();
  return { N: N.toArray(), R: R.toArray(), U: new THREE.Vector3().crossVectors(N, R).toArray() };
}
/** GLSL that declares `e` (2D offset in the frame) and `ed` (depth) for point q. */
export function project(at, n) {
  const F = frame(n);
  return `vec3 d3 = q - ${v3(at)}; vec2 e = vec2(dot(d3, ${v3(F.R)}), dot(d3, ${v3(F.U)})); float ed = dot(d3, ${v3(F.N)});`;
}

export const LIB = /* glsl */`
float kFill(float d){ float w = clamp(fwidth(d), 1e-5, .03)*.8; return 1.-smoothstep(-w, w, d); }
float kSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
// Happy arch and hurt chevron shared by the custom eyes. x points outward.
float kHappy(vec2 e, float r, float w){ vec2 h = e + vec2(0., r*.55); return max(abs(length(h*vec2(1.,1.05))-r)-w, -h.y+r*.2); }
float kHurt(vec2 e, float r, float w){ return min(cSeg(e, vec2(r*.75,r*.7), vec2(-r*.7,0.)), cSeg(e, vec2(r*.75,-r*.7), vec2(-r*.7,0.)))-w; }
`;

/** Underdamped spring for follow-through. */
export class Spring {
  constructor(k = 140, c = 9) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(t, dt) {
    const n = Math.ceil(dt / 0.016), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    if (this.x > 1.5) { this.x = 1.5; this.v = 0; } else if (this.x < -1.5) { this.x = -1.5; this.v = 0; }
    return this.x;
  }
}

/** Builds a clip and its wind-up-free twin, which the battle effects use most. */
export function strikeClips(name, dur, fastDur, pre, post) {
  // pre: keys up to and including the wind-up; post: [t, pose, ease] keys after it.
  const t0 = pre[pre.length - 1][0];
  return {
    [name]: clip(dur, [[0, {}], ...pre, ...post, [1, {}]]),
    fast: clip(fastDur, [[0, pre[pre.length - 1][1]], ...post.map(([t, p, e]) => [(t - t0) / (1 - t0) * 0.92, p, e]), [1, {}]]),
  };
}
export function clipSet(clips, attack, shoot) {
  return { clips: { ...clips, attack: attack.attack, shoot: shoot.shoot }, fast: { attack: attack.fast, shoot: shoot.fast } };
}

const DIRS = [];
for (let i = 0; i < 42; i++) { const y = 1 - (2 * (i + 0.5)) / 42, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([r * Math.cos(a), y, r * Math.sin(a)]); }

// Extreme vertices of each bone, used to keep the posed mesh above the floor.
function probes(geo, nb) {
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
  const best = new Float32Array(nb * DIRS.length).fill(-1e9), who = new Int32Array(nb * DIRS.length).fill(-1);
  for (let i = 0; i < P.length / 3; i++) {
    const b = SI[i * 4], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let d = 0; d < DIRS.length; d++) { const D = DIRS[d], s = x * D[0] + y * D[1] + z * D[2], k = b * DIRS.length + d; if (s > best[k]) { best[k] = s; who[k] = i; } }
  }
  const out = [];
  for (const i of new Set(who)) if (i >= 0) out.push({ x: P[i * 3], y: P[i * 3 + 1], z: P[i * 3 + 2], b: [SI[i * 4], SI[i * 4 + 1], SI[i * 4 + 2], SI[i * 4 + 3]], w: [0, 1, 2, 3].map((k) => SW[i * 4 + k] / 255) });
  return out;
}

/** Lowest model-space height of the posed mesh, relative to the body group. */
export function lowest(ctx) {
  const { pivot, bones, mesh } = ctx, pr = mesh.geometry.userData.probes || (mesh.geometry.userData.probes = probes(mesh.geometry, bones.length));
  const M = ctx.mats || (ctx.mats = bones.map(() => new THREE.Matrix4()));
  pivot.updateMatrix();
  const inv = mesh.skeleton.boneInverses;
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i]; b.updateMatrix();
    b.matrixWorld.multiplyMatrices(i ? b.parent.matrixWorld : pivot.matrix, b.matrix);
  }
  for (let i = 0; i < bones.length; i++) M[i].multiplyMatrices(bones[i].matrixWorld, inv[i]);
  let lo = 1e9;
  for (const p of pr) {
    let y = 0;
    for (let k = 0; k < 4; k++) { const w = p.w[k]; if (!w) continue; const e = M[p.b[k]].elements; y += w * (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]); }
    if (y < lo) lo = y;
  }
  return lo;
}
/** Lift the body out of the floor; `settle` (0..1) also pulls it down onto the floor. */
export function ground(ctx, settle = 0, sink = 0) {
  const lo = lowest(ctx) + sink;
  if (lo < 0) ctx.pivot.position.y -= lo; else if (settle > 0) ctx.pivot.position.y -= lo * Math.min(1, settle);
}

const _v = new THREE.Vector3();
/** Rotate `pivot` about a model-space point instead of the origin. */
export function turnAbout(pivot, c, rx, ry, rz, ox = 0, oy = 0, oz = 0) {
  pivot.rotation.set(rx, ry, rz, 'YXZ');
  _v.set(c[0], c[1], c[2]).multiply(pivot.scale).applyQuaternion(pivot.quaternion);
  pivot.position.set(c[0] - _v.x + ox, c[1] - _v.y + oy, c[2] - _v.z + oz);
}

/** Run `fn(geometry, boneIndex)` once per shared geometry. */
export function once(ctx, fn) {
  const g = ctx.mesh.geometry; if (g.userData.refined) return;
  g.userData.refined = true;
  const bi = {}; ctx.bones.forEach((b, i) => (bi[b.name] = i));
  fn(g, bi);
}
/** Replace skin weights. fn(x, y, z, dominantBone, i) returns [[bone, w], ...] or null to keep. */
export function reweigh(g, fn) {
  const P = g.attributes.position.array, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array;
  for (let i = 0; i < P.length / 3; i++) {
    const r = fn(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], SI[i * 4], i); if (!r) continue;
    const L = r.filter((a) => a[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = L.reduce((s, a) => s + a[1], 0);
    let acc = 0;
    for (let k = 0; k < 4; k++) { SI[i * 4 + k] = L[k] ? L[k][0] : 0; const w = L[k] ? Math.round((L[k][1] / tot) * 255) : 0; SW[i * 4 + k] = w; acc += w; }
    SW[i * 4] = Math.min(255, SW[i * 4] + 255 - acc);
  }
  g.attributes.skinIndex.needsUpdate = g.attributes.skinWeight.needsUpdate = true;
}
