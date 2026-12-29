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
float kHappy(vec2 e, float r, float w){ vec2 h = vec2(abs(e.x), e.y + r*.55); vec2 n = vec2(.94, .34); return (n.x*h.y > n.y*h.x ? abs(length(h)-r) : length(h-n*r)) - w; }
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
const ND = 96;
for (let i = 0; i < ND; i++) { const y = 1 - (2 * (i + 0.5)) / ND, r = Math.sqrt(1 - y * y), a = i * 2.39996; DIRS.push([r * Math.cos(a), y, r * Math.sin(a)]); }
DIRS.push([0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]);

// Extreme vertices of each bone, used to keep the posed mesh above the floor.
function probes(geo, nb) {
  const P = geo.attributes.position.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
  const best = new Float32Array(nb * DIRS.length).fill(-1e9), who = new Int32Array(nb * DIRS.length).fill(-1);
  const skip = geo.userData.noProbe;
  for (let i = 0; i < P.length / 3; i++) {
    if (skip && skip.has(SI[i * 4])) continue;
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

// ---------- parametric meshes ----------
// The kit's sheets are double sided and skinned along one axis only, so shaped surfaces
// (shell plates, wings) are generated here once and merged into the shared geometry.

export class Geo {
  constructor(bi) { this.bi = bi; this.pos = []; this.nor = []; this.aux = []; this.p0 = []; this.p1 = []; this.si = []; this.sw = []; this.uv = []; this.idx = []; this.bare = []; }
  get n() { return this.pos.length / 3; }
  /** o: { w: bone name | [[name, w]...], ao, face, layer: index 0..7, uv: [a,b,c,d] } */
  v(p, n, o = {}) {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
    this.aux.push(Math.round(Math.max(0, Math.min(1, o.ao ?? 1)) * 255), o.face ? 255 : 0, 0, 0);
    for (let l = 0; l < 8; l++) (l < 4 ? this.p0 : this.p1).push(o.layer === l ? 0 : 255);
    const L = (typeof o.w === 'string' ? [[o.w, 1]] : o.w).filter((a) => a[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = L.reduce((s, a) => s + a[1], 0);
    let acc = 0;
    for (let k = 0; k < 4; k++) { const b = L[k] ? this.bi[L[k][0]] : 0; if (b === undefined) throw new Error('unknown bone ' + L[k][0]); this.si.push(b); const w = L[k] ? Math.round((L[k][1] / tot) * 255) : 0; this.sw.push(w); acc += w; }
    this.sw[this.sw.length - 4] += 255 - acc;
    const uv = o.uv || [0, 0, 0, 0]; this.uv.push(uv[0], uv[1], uv[2], uv[3]);
    return this.n - 1;
  }
  tri(a, b, c) { (this.noLine ? this.bare : this.idx).push(a, b, c); }
  /**
   * Grid surface. fn(u, v) -> [x,y,z]; attr(u, v, p, n) -> vertex options.
   * o.wrap closes u; o.flip reverses facing; o.mirror also emits the -X copy.
   */
  grid(nu, nv, fn, attr, o = {}) {
    const cols = nu + 1, P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
    const N = P.map(() => [0, 0, 0]);
    const acc = (a, b, c) => {
      const A = P[a], B = P[b], C = P[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const s = o.flip ? -1 : 1, n = [(uy * vz - uz * vy) * s, (uz * vx - ux * vz) * s, (ux * vy - uy * vx) * s];
      for (const k of [a, b, c]) { N[k][0] += n[0]; N[k][1] += n[1]; N[k][2] += n[2]; }
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * cols + i, b = a + 1, c = a + cols + 1, d = a + cols; acc(a, b, c); acc(a, c, d); }
    if (o.wrap) for (let j = 0; j <= nv; j++) { const a = N[j * cols], b = N[j * cols + nu]; for (let k = 0; k < 3; k++) a[k] = b[k] = a[k] + b[k]; }
    for (const [j, on] of [[0, o.cap0], [nv, o.cap1]]) if (on) {
      const s = [0, 0, 0]; for (let i = 0; i < nu; i++) for (let k = 0; k < 3; k++) s[k] += N[j * cols + i][k];
      for (let i = 0; i <= nu; i++) N[j * cols + i] = s.slice();
    }
    for (const m of o.mirror ? [1, -1] : [1]) {
      const base = this.n;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const k = j * cols + i, u = i / nu, v = j / nv, p = P[k];
        let n = norm(o.normal ? o.normal(u, v, p, norm(N[k])) : N[k]);
        const a = { ...attr(u, v, p, n) };
        if (m < 0) { const r = (s) => s.replace(/L$/, 'R'); a.w = typeof a.w === 'string' ? r(a.w) : a.w.map(([s, w]) => [r(s), w]); }
        this.v([p[0] * m, p[1], p[2]], [n[0] * m, n[1], n[2]], a);
      }
      const rev = !!o.flip !== m < 0;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = base + j * cols + i, b = a + 1, c = a + cols + 1, d = a + cols;
        if (rev) { this.tri(a, c, b); this.tri(a, d, c); } else { this.tri(a, b, c); this.tri(a, c, d); }
      }
    }
    return this;
  }
  /** Tube along a curve. R(t) radius or [rx, ry]. Ends close when R reaches 0. */
  tube(pts, R, attr, o = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const nv = o.seg || 12, nu = o.nu || 10, fr = [];
    let up = new THREE.Vector3(...(o.up || [0, 1, 0]));
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, T = c.getTangent(Math.min(t, 0.9999));
      let S = new THREE.Vector3().crossVectors(up, T); if (S.lengthSq() < 1e-6) S.set(1, 0, 0).cross(T);
      S.normalize(); up = new THREE.Vector3().crossVectors(T, S); fr.push([c.getPoint(t), S, up.clone()]);
    }
    return this.grid(nu, nv, (u, v) => {
      const [C, S, U] = fr[Math.round(v * nv)], a = u * Math.PI * 2; let r = R(v); if (typeof r === 'number') r = [r, r];
      return C.clone().addScaledVector(S, Math.cos(a) * r[0]).addScaledVector(U, Math.sin(a) * r[1]).toArray();
    }, attr, { wrap: true, cap0: true, cap1: true, ...o });
  }
  /** Ellipsoid. o.fn(dir) may reshape the unit direction. */
  ball(c, r, attr, o = {}) {
    const q = new THREE.Quaternion(); if (o.dir) q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...o.dir).normalize());
    return this.grid(o.nu || 16, o.seg || 12, (u, v) => {
      const a = u * Math.PI * 2, b = v * Math.PI; let d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
      if (o.fn) d = o.fn(d);
      return new THREE.Vector3(d[0] * r[0], d[1] * r[1], d[2] * r[2]).applyQuaternion(q).add(new THREE.Vector3(...c)).toArray();
    }, attr, { wrap: true, cap0: true, cap1: true, ...o });
  }
  /** Merge into the kit geometry, optionally dropping the baked placeholder. */
  install(g, replace = false) {
    const n0 = replace ? 0 : g.attributes.position.count;
    const cat = (name, T, arr, size, nrm) => {
      const out = new T(n0 * size + arr.length); if (n0) out.set(g.attributes[name].array.subarray(0, n0 * size)); out.set(arr, n0 * size);
      g.setAttribute(name, new THREE.BufferAttribute(out, size, nrm));
    };
    cat('position', Float32Array, this.pos, 3); cat('normal', Float32Array, this.nor, 3); cat('aAux', Uint8Array, this.aux, 4, true);
    cat('aP0', Uint8Array, this.p0, 4, true); cat('aP1', Uint8Array, this.p1, 4, true); cat('skinIndex', Uint8Array, this.si, 4); cat('skinWeight', Uint8Array, this.sw, 4, true);
    const uv = new Float32Array((n0 + this.n) * 4); uv.set(this.uv, n0 * 4); g.setAttribute('aK', new THREE.BufferAttribute(uv, 4));
    const i0 = replace ? [] : g.index.array, lined = i0.length + this.idx.length, I = new Uint16Array(lined + this.bare.length); I.set(i0);
    for (let i = 0; i < this.idx.length; i++) I[i0.length + i] = this.idx[i] + n0;
    for (let i = 0; i < this.bare.length; i++) I[lined + i] = this.bare[i] + n0;
    g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
    if (this.bare.length) {
      // Parts without an outline sit at the end of the index buffer.
      const L = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) L.setAttribute(k, g.attributes[k]);
      L.setIndex(g.index); L.setDrawRange(0, lined); L.boundingBox = g.boundingBox; L.boundingSphere = g.boundingSphere;
      g.userData.lineGeo = L;
    }
  }
}

/** Extend a kit skin material: passes attribute aK as vK and adds normal and lighting hooks. */
export function extendSkin(ctx, key, { fnorm = '', outc = '' } = {}) {
  const m = ctx.mesh.material, prev = m.onBeforeCompile, g = ctx.mesh.geometry;
  m.customProgramCacheKey = () => 'hd|caterpie-fam-' + key;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.vertexShader = s.vertexShader.replace('vAux=aAux;', 'vAux=aAux; vK=aK;').replace('attribute vec4 aAux;', 'attribute vec4 aAux; attribute vec4 aK; varying vec4 vK;');
    s.fragmentShader = s.fragmentShader.replace('varying vec4 vAux;', 'varying vec4 vAux; varying vec4 vK;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + fnorm)
      .replace('#include <opaque_fragment>', outc + '\n#include <opaque_fragment>');
  };
  for (const c of ctx.pivot.children) if (c.isSkinnedMesh) { if (c !== ctx.mesh && g.userData.lineGeo) c.geometry = g.userData.lineGeo; c.boundingBox = g.boundingBox.clone(); c.boundingSphere = g.boundingSphere.clone(); c.boundingSphere.radius *= 1.6; }
}

/** Smooth piecewise curve through [[t, value], ...]. */
export function curve(keys) {
  return (t) => {
    const n = keys.length; if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, u = (t - t0) / h;
    const sl = (k) => (k <= 0 || k >= n - 1 ? 0 : (keys[k + 1][1] - keys[k - 1][1]) / (keys[k + 1][0] - keys[k - 1][0]));
    const m0 = sl(i) * h, m1 = sl(i + 1) * h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * m1;
  };
}

/** Signed distance to a 2D polygon (negative inside). */
export function polyD(x, y, P) {
  let d = 1e9, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, ay] = P[i], [bx, by] = P[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
    const c0 = y >= ay, c1 = y < by, c2 = ex * wy > ey * wx;
    if ((c0 && c1 && c2) || (!c0 && !c1 && !c2)) s = -s;
  }
  return s * Math.sqrt(d);
}
/** GLSL twin of polyD. */
export function polyG(name, P) {
  return `float ${name}(vec2 p){ vec2 v[${P.length}] = vec2[${P.length}](${P.map((p) => v2(p[0], p[1])).join(',')});
  float d = dot(p-v[0],p-v[0]); float s = 1.;
  for (int i=0, j=${P.length - 1}; i<${P.length}; j=i, i++) { vec2 e = v[j]-v[i], w = p-v[i]; vec2 b = w-e*clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.); d = min(d, dot(b,b));
    bvec3 c = bvec3(p.y>=v[i].y, p.y<v[j].y, e.x*w.y>e.y*w.x); if (all(c)||all(not(c))) s = -s; }
  return s*sqrt(d); }\n`;
}
/** fnorm hook: perturb the normal by the screen-space gradient of height `gH`. */
export const BUMP = `{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1); vec3 gr = sign(det)*(dFdx(gH)*r1 + dFdy(gH)*r2); vec3 nn = abs(det)*normal - gr;
  if (dot(nn,nn) > 1e-20) normal = normalize(nn); }`;

/** Diffuse skin weights across the surface to remove hard seams. `keep(i)` pins a vertex. */
export function relax(g, nb, iters = 6, keep = () => false) {
  const n = g.attributes.position.count, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array, I = g.index.array;
  let A = new Float32Array(n * nb), B = new Float32Array(n * nb); const cnt = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) A[i * nb + SI[i * 4 + k]] += SW[i * 4 + k] / 255;
  const pin = new Uint8Array(n); for (let i = 0; i < n; i++) pin[i] = keep(i) ? 1 : 0;
  for (let it = 0; it < iters; it++) {
    B.set(A); cnt.fill(1);
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = I[t + k], b = I[t + (k + 1) % 3]; cnt[a]++; cnt[b]++;
      for (let j = 0; j < nb; j++) { B[a * nb + j] += A[b * nb + j]; B[b * nb + j] += A[a * nb + j]; }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < nb; j++) B[i * nb + j] = pin[i] ? A[i * nb + j] : B[i * nb + j] / cnt[i];
    [A, B] = [B, A];
  }
  reweigh(g, (x, y, z, b, i) => { if (pin[i]) return null; const r = []; for (let j = 0; j < nb; j++) if (A[i * nb + j] > 0.01) r.push([j, A[i * nb + j]]); return r; });
}
