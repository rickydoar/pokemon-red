import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../core.js';
import { QUALITY, toon } from '../../../hd/shared.js';
import { Kit, FX, rgb, mix, mul, curve } from '../../../hd/town/kit.js';
import { label } from '../../../hd/town/parts.js';
import { CFX, civicMat, Atlas } from '../../../hd/world/civic/mat.js';
import { LeafGeo, V } from '../../../hd/nature/geo.js';
import { TILE } from '../../../hd/nature/atlas.js';
import { getMaterials } from '../../../hd/nature/materials.js';

// Modelling helpers shared by the traversal props.

export const TAU = Math.PI * 2, HP = Math.PI / 2;
export const Q = clamp(QUALITY.k, 0.5, 1.3);
export const seg = (n, min = 4) => Math.max(min, Math.round(n * clamp(0.4 + 0.6 * QUALITY.k, 0.6, 1.2)));
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));
export { Kit, FX, CFX, rgb, mix, mul, curve };

const cache = new Map();
/** Cached geometry built once by fn(K). */
export function geo(key, fn, seed = 7) {
  let g = cache.get(key);
  if (!g) { const K = new Kit(seed); fn(K); g = K.geometry(); K.release(); cache.set(key, g); }
  return g;
}
export function build(fn, seed = 7, o) { const K = new Kit(seed); fn(K); const m = solid(K.geometry(), o); K.release(); return m; }
export function solid(g, { cast = true, receive = true, mat } = {}) {
  const m = new THREE.Mesh(g, mat || civicMat()); m.castShadow = cast; m.receiveShadow = receive; return m;
}
export const model = (key, fn, o) => solid(geo(key, fn), o);

// ---------- lettering ----------
let atlas, signMat, dirty = false;
/** Collects sign faces; every traversal sign shares one atlas and material. */
export function lettering() {
  atlas ||= new Atlas(2048, 1024);
  const T = new Kit(3);
  return {
    T,
    /** Face in the frame of kit K. */
    add(K, text, x, y, z, w, h, o = {}, px = 96) {
      T.M.copy(K.M); T.NM.copy(K.NM);
      const n = atlas.items.size, uv = atlas.get(text, w / h, o, px);
      if (atlas.items.size !== n) dirty = true;
      label(T, uv, x, y, z, w, h);
    },
    mesh() {
      if (!T.n) { T.release(); return null; }
      if (!signMat) { signMat = atlas.material(); dirty = false; }
      else if (dirty) { atlas.draw(); signMat.map.needsUpdate = true; dirty = false; }
      const m = solid(T.geometry(), { cast: false, mat: signMat }); T.release(); return m;
    },
  };
}

// ---------- organic surfaces ----------
/**
 * Lofted body along a spine. keys: [[x, y, z, rx, ry], ...] where rx is sideways and ry is along the
 * spine's up. o.col(t, a) gives a colour; `a` runs 0 (top) .. PI (belly) .. TAU.
 */
export function loft(K, keys, o = {}) {
  const pts = keys.map((k) => new THREE.Vector3(k[0], k[1], k[2]));
  const C = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const R = new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(k[3], k[4] ?? k[3], 0)), false, 'catmullrom', 0.5);
  const n = o.n ?? seg(16, 8), m = o.m ?? seg(16, 8);
  const side = new THREE.Vector3(...(o.side || [1, 0, 0]));
  const P = [], frames = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = C.getPoint(t), T = C.getTangent(t), r = R.getPoint(t);
    const S = side.clone().addScaledVector(T, -side.dot(T));
    if (S.lengthSq() < 1e-4) S.set(0, 0, 1);
    S.normalize();
    const U = new THREE.Vector3().crossVectors(T, S).normalize();
    frames.push({ c, T, S, U, rx: Math.max(0, r.x), ry: Math.max(0, r.y) });
  }
  for (let i = 0; i <= n; i++) {
    const f = frames[i];
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * TAU, sx = Math.sin(a) * f.rx, sy = Math.cos(a) * f.ry;
      P.push(f.c.clone().addScaledVector(f.S, sx).addScaledVector(f.U, sy));
    }
  }
  const at = (i, j) => P[clamp(i, 0, n) * (m + 1) + ((j + m) % m)];
  const base = K.n, du = new THREE.Vector3(), dv = new THREE.Vector3(), N = new THREE.Vector3(), out = new THREE.Vector3();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const p = at(i, j), f = frames[i], t = i / n, a = (j / m) * TAU;
    du.subVectors(at(i, j + 1), at(i, j - 1)); dv.subVectors(at(i + 1, j), at(i - 1, j));
    N.crossVectors(du, dv);
    out.subVectors(p, f.c);
    if (N.lengthSq() < 1e-12 || out.lengthSq() < 1e-8) N.copy(f.T).multiplyScalar(i < n / 2 ? -1 : 1);
    else if (N.dot(out) < 0) N.negate();
    N.normalize();
    if (o.col) K.c = rgb(o.col(t, a));
    K.v(p.x, p.y, p.z, N.x, N.y, N.z, (j / m) * 2, t * 2);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = base + i * (m + 1) + j; K.quad(q, q + 1, q + m + 2, q + m + 1); }
  return K;
}

/** Tapered limb through points. */
export const limb = (K, pts, r0, r1, o = {}) => K.tube(curve(pts, o.n ?? seg(8, 4)), (t) => lerp(r0, r1, t), o.seg ?? seg(8, 5), { cap: o.cap ?? true });

// ---------- chiselled stone ----------
const shapes = [];
function cutShape(i, round) {
  const key = i + (round ? 50 : 0);
  if (shapes[key]) return shapes[key];
  const R = rng(311 + key * 17), c = (x, y, z) => V(x * 2, y * 2, z * 2);
  let F = [[c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)], [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)], [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)], [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)]];
  const cen = (f) => f.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / f.length);
  const cut = (n, d) => {
    n.normalize(); const out = [], cap = [];
    for (const f of F) {
      const r = [];
      for (let k = 0; k < f.length; k++) {
        const a = f[k], b = f[(k + 1) % f.length], da = a.dot(n) - d, db = b.dot(n) - d;
        if (da <= 0) r.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = a.clone().lerp(b, da / (da - db)); r.push(p); if (!cap.some((q) => q.distanceToSquared(p) < 1e-10)) cap.push(p); }
      }
      if (r.length >= 3) out.push(r);
    }
    if (cap.length >= 3) {
      const m = cen(cap), x = cap[0].clone().sub(m).normalize(), y = n.clone().cross(x), an = (p) => { const q = p.clone().sub(m); return Math.atan2(q.dot(y), q.dot(x)); };
      cap.sort((p, q) => an(p) - an(q)); out.push(cap);
    }
    F = out;
  };
  const a0 = R() * 6;
  if (round) {
    const N = 22;
    for (let k = 0; k < N; k++) { const y = 1 - (2 * (k + 0.5)) / N, r = Math.sqrt(1 - y * y), a = k * 2.4 + a0; cut(V(Math.cos(a) * r + (R() - 0.5) * 0.25, y, Math.sin(a) * r + (R() - 0.5) * 0.25), 0.86 + R() * 0.1); }
  } else {
    cut(V((R() - 0.5) * 0.3, 1, (R() - 0.5) * 0.3), 0.85); cut(V(0, -1, 0), 1);
    for (let k = 0; k < 6; k++) { const a = a0 + (k / 6) * TAU + (R() - 0.5) * 0.5; cut(V(Math.cos(a), 0.1 + (R() - 0.5) * 0.3, Math.sin(a)), 0.9 + R() * 0.15); }
    for (let k = 0; k < 6; k++) { const a = a0 + k * 1.05 + R() * 0.6; cut(V(Math.cos(a), 0.7 + R() * 0.9, Math.sin(a)), 0.92 + R() * 0.12); }
    for (let k = 0; k < 4; k++) { const a = R() * TAU; cut(V(Math.cos(a), -0.6, Math.sin(a)), 1.05); }
  }
  return (shapes[key] = F.map((f) => {
    const n = V();
    for (let k = 0; k < f.length; k++) { const a = f[k], b = f[(k + 1) % f.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }
    return { f, n: n.normalize(), c: cen(f) };
  }));
}

/** Chiselled boulder with softened edges, centred at (x, y, z). o: { ry, rx, rz, moss, mossCol, round, tex, dark } */
export function boulder(K, x, y, z, sx, sy, sz, col = 0xa8a092, o = {}) {
  const S = cutShape(o.shape ?? Math.floor(K.R() * 6), !!o.round), base = K.vary(col, 0.06);
  K.mat(base, o.tex || 'stone'); K.us *= 0.6;
  K.push(x, y, z, o.ry ?? K.R() * TAU, o.rx || 0, o.rz || 0);
  const bev = Math.min(sx, sy, sz) * (o.bev ?? 0.16) + 0.02, moss = o.moss || 0, mc = o.mossCol ?? 0x6a9a40, dark = o.dark ?? 1;
  const e = K.M.elements, upOf = (n) => e[1] * n.x + e[5] * n.y + e[9] * n.z;
  S.forEach(({ f, n, c }, fi) => {
    let nx = n.x / sx, ny = n.y / sy, nz = n.z / sz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k = (0.94 + ((fi * 0.618) % 1) * 0.12) * dark, up = upOf({ x: nx, y: ny, z: nz });
    const m = moss ? smooth(0.45, 0.8, up + (K.R() - 0.5) * 0.3) * moss : 0;
    K.c = m > 0.05 ? mix(base, mc, m) : base;
    const put = (px, py, pz, ax, ay, az, kk) => K.v(px * sx, py * sy, pz * sz, ax, ay, az, (px + pz * 0.7) * sx, py * sy + pz * 0.3, kk * lerp(0.72, 1.04, smooth(-1, 0.6, py)));
    const ci = put(c.x + n.x * 0.02, c.y + n.y * 0.02, c.z + n.z * 0.02, nx, ny, nz, k * 1.03);
    const I = [], O = [];
    for (const p of f) {
      const d = Math.hypot((p.x - c.x) * sx, (p.y - c.y) * sy, (p.z - c.z) * sz) || 1, t = Math.min(0.35, bev / d);
      I.push(put(lerp(p.x, c.x, t), lerp(p.y, c.y, t), lerp(p.z, c.z, t), nx, ny, nz, k));
      const pl = Math.hypot(p.x, p.y, p.z) || 1;
      O.push(put(p.x * (1 - (bev / sx) * 0.5), p.y * (1 - (bev / sy) * 0.5), p.z * (1 - (bev / sz) * 0.5), lerp(p.x / pl, nx, 0.4), lerp(p.y / pl, ny, 0.4), lerp(p.z / pl, nz, 0.4), k * 1.1));
    }
    for (let i = 0; i < f.length; i++) { const j = (i + 1) % f.length; K.otri(ci, I[i], I[j]); K.quad(I[i], O[i], O[j], I[j]); }
  });
  K.pop();
}

/** Faceted crystal. */
function crystal(K, x, y, z, h, r, rx, rz, col, fx = CFX.pulse) {
  K.push(x, y, z, K.R() * 6, rx, rz); K.mat(col, 'plain', fx); K.phase = K.R();
  const P = (i, rr, yy) => [Math.cos((i / 6) * TAU) * rr, yy, Math.sin((i / 6) * TAU) * rr];
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU, k = [1, 0.6, 0.8, 0.5, 0.9, 0.7][i], n = [Math.cos(a), 0, Math.sin(a)];
    K.face([P(i, r * 0.8, -0.3), P(i + 1, r * 0.8, -0.3), P(i + 1, r, h * 0.7), P(i, r, h * 0.7)], n, [k * 0.35, k * 0.35, k, k]);
    K.face([P(i, r, h * 0.7), P(i + 1, r, h * 0.7), [0, h, 0]], [n[0], 0.6, n[2]], [k, k, k * 1.4]);
  }
  K.pop();
}
export function crystals(K, x, y, z, s, col, alt = col) {
  crystal(K, x, y, z, 1.3 * s, 0.2 * s, 0.08, 0.1, col);
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + K.R() * 0.5, h = K.rnd(0.45, 0.9) * s; crystal(K, x + Math.cos(a) * 0.22 * s, y - 0.05, z + Math.sin(a) * 0.22 * s, h, h * 0.18, Math.sin(a) * 0.6, -Math.cos(a) * 0.6, i % 2 ? alt : col); }
}

// ---------- foliage in the world's own leaf material ----------
export class Leaves {
  constructor(seed = 5) { this.L = new LeafGeo(); this.R = rng(seed); }
  /** A canopy of lobes [[x, y, z, rx, ry, rz]]. */
  canopy(list, { pal = 1, size = 0.7, sway = 0.06, bias = 0, bloom = false, density = 1, flowers = null, nf = 0 } = {}) {
    const L = this.L, R = this.R, lobes = list.map(([x, y, z, rx, ry = rx, rz = rx]) => ({ c: V(x, y, z), r: V(rx, ry, rz) }));
    const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
    for (const l of lobes) { lo.min(l.c.clone().sub(l.r)); hi.max(l.c.clone().add(l.r)); }
    const C = lo.clone().add(hi).multiplyScalar(0.5), E = hi.clone().sub(lo).multiplyScalar(0.5);
    const tiles = bloom ? [TILE.bloom, TILE.bloom2] : [TILE.leaf, TILE.leaf2], dense = bloom ? TILE.bloomDense : TILE.leafDense;
    const inside = (p, self, m) => lobes.some((l) => l !== self && ((p.x - l.c.x) / l.r.x) ** 2 + ((p.y - l.c.y) / l.r.y) ** 2 + ((p.z - l.c.z) / l.r.z) ** 2 < m);
    const cs = size / Math.sqrt(Math.min(1, Q));
    L.pal = pal; L.tr = 1;
    for (const l of lobes) {
      const area = (l.r.x * l.r.z + l.r.y * (l.r.x + l.r.z)) / 3, n = Math.max(8, Math.round(((area * 24) / (cs * cs)) * density)), j = R() * 6;
      for (let i = 0; i < n; i++) {
        const y = 1 - (1.8 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4 + j, d = V(Math.cos(a) * r, y, Math.sin(a) * r), rr = 0.7 + R() * 0.25;
        const p = V(l.c.x + d.x * l.r.x * rr, l.c.y + d.y * l.r.y * rr, l.c.z + d.z * l.r.z * rr);
        if (inside(p, l, 0.65)) continue;
        const g = p.clone().sub(C).divide(E), shell = g.length(); g.normalize();
        const nn = d.clone().lerp(g, 0.5); nn.y += 0.12; nn.normalize();
        const h = (p.y - lo.y) / (hi.y - lo.y);
        L.card(p, nn, cs * (0.8 + R() * 0.4), R() * TAU, tiles[(R() * 2) | 0], { ph: R(), sw: sway * (0.5 + h), ao: clamp(0.55 + h * 0.5 - Math.max(0, 0.8 - shell) * 0.6, 0.3, 1), bias: bias + (h - 0.5) * 0.16, bend: 0.55, flip: R() < 0.5 });
      }
      for (let i = 0; i < 3; i++) {
        const a = j + i * 2.1, d = V(Math.cos(a), 0.2 * (i - 1), Math.sin(a)).normalize();
        const p = V(l.c.x + d.x * l.r.x * 0.3, l.c.y + d.y * l.r.y * 0.3, l.c.z + d.z * l.r.z * 0.3);
        L.card(p, d, l.r.x * 1.5 * Math.min(1, (l.r.y / l.r.x) * 1.1), (R() - 0.5) * 0.6, dense, { ph: R(), sw: sway * 0.6, ao: 0.6, bias: bias - 0.12, bend: 0.7, aspect: Math.min(1.3, l.r.x / l.r.y) });
      }
      if (!bloom) for (let i = 0; i < Math.round(n * 0.15); i++) {
        const d = V(R() - 0.5, R() * 1.2 - 0.4, R() - 0.5).normalize(), p = V(l.c.x + d.x * l.r.x, l.c.y + d.y * l.r.y, l.c.z + d.z * l.r.z);
        if (!inside(p, l, 1.1)) L.card(p, d, cs * 0.8, R() * TAU, TILE.sprig, { ph: R(), sw: sway * 1.4, ao: 1, bias: bias + 0.05, bend: 0.4 });
      }
      if (flowers) {
        L.pal = 0; L.tr = 0.5;
        for (let i = 0; i < count(nf); i++) {
          const d = V(R() - 0.5, R() * 0.9 - 0.25, R() - 0.5).normalize(), p = V(l.c.x + d.x * l.r.x * 1.05, l.c.y + d.y * l.r.y * 1.05, l.c.z + d.z * l.r.z * 1.05);
          if (inside(p, l, 1)) continue;
          L.col = rgb(flowers[(R() * flowers.length) | 0]);
          L.card(p, d, cs * 0.5, R() * TAU, TILE.bloom2, { ph: R(), sw: sway, ao: 1, bias: 0.2, bend: 0.4 });
        }
        L.pal = pal; L.tr = 1;
      }
    }
    return this;
  }
  vine(x, y, z, nx, nz, w, len, pal = 7) {
    const L = this.L, s = V(-nz, 0, nx).multiplyScalar(w / 2), n = V(nx, 0.5, nz).normalize(), rows = [];
    L.pal = pal; L.tr = 0.9;
    for (let i = 0; i <= 3; i++) { const t = i / 3; rows.push({ c: V(x + nx * 0.25 * t, y - len * t, z + nz * 0.25 * t), s, n, t: 1 - t, sw: 0.02 + t * 0.1, ao: 0.75 + t * 0.25, bias: 0.05 }); }
    L.strip(rows, TILE.vine, this.R());
    return this;
  }
  grass(x, y, z, w, h, pal = 1) {
    const L = this.L, a = this.R() * TAU, ph = this.R(); L.pal = pal; L.tr = 0.8;
    for (let i = 0; i < 2; i++) {
      const s = V(Math.cos(a + i * HP) * w / 2, 0, Math.sin(a + i * HP) * w / 2), n = V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3).normalize();
      L.strip([{ c: V(x, y - 0.05, z), s, n, t: 0, sw: 0, ao: 0.6, bias: -0.05 }, { c: V(x, y + h, z), s, n, t: 1, sw: 0.08, ao: 1, bias: 0.15 }], TILE.grass, ph);
    }
    return this;
  }
  geo() {
    const g = this.L.build();
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array([0.37, 0.4, 0, 0.4]), 4));
    return g;
  }
}
export function leafMesh(g) {
  const M = getMaterials(), m = new THREE.InstancedMesh(g, M.leaf, 1);
  m.setMatrixAt(0, new THREE.Matrix4());
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1]), 3);
  m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = M.leafD; m.computeBoundingSphere();
  return m;
}
const leafCache = new Map();
export function leaves(key, fn) {
  let g = leafCache.get(key);
  if (!g) { const L = new Leaves(); fn(L); leafCache.set(key, (g = L.geo())); }
  return leafMesh(g);
}

// ---------- creature skin ----------
let skin, hull;
function skinMat() {
  return (skin ||= toon({ vertexColors: true, character: true, key: 'trav-skin', ramp: 0.0, soft: 0.1, rim: 0.35, spec: 0.08, gloss: 30, shade: 0xe4e6fa, amb: 1.3,
    vhead: 'attribute vec4 aS; varying float vG;', vert: 'vG = aS.z;', fhead: 'varying float vG;',
    outc: `if (vG > 2.5) outgoingLight = diffuseColor.rgb * 1.15;
      else if (vG > .5) { vec3 Vw = normalize(cameraPosition - vHdW); vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
        float s = pow(max(dot(Nw, normalize(Vw + normalize(uSunDir + vec3(0., .6, 0.)))), 0.), 40.); outgoingLight += vec3(1.) * smoothstep(.5, .8, s) * .16; }` }));
}
function hullMat() {
  return (hull ||= toon({ vertexColors: true, character: true, side: THREE.BackSide, key: 'trav-hull',
    vert: '{ vec4 mv = modelViewMatrix * vec4(transformed, 1.); transformed += normalize(objectNormal) * clamp(-mv.z * .0024, .006, .035); }',
    outc: 'outgoingLight = diffuseColor.rgb * diffuseColor.rgb * .35 + vec3(.02, .02, .05);' }));
}
export function skinMesh(g, line = true) {
  const m = solid(g, { mat: skinMat() });
  if (line && !QUALITY.low) { const l = new THREE.Mesh(g, hullMat()); l.userData.noReflect = true; m.add(l); }
  return m;
}
