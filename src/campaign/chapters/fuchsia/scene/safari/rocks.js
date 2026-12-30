import * as THREE from 'three';
import { rng, lerp, smooth, clamp, noise } from '../../../../../core.js';
import { SolidGeo, V, lin } from '../../../../../hd/nature/geo.js';
import { TAU, mixc, scl } from '../../../../../hd/nature/geo2.js';
import { emit, stone } from '../../../../../hd/nature/rocks.js';

// Red sandstone mesas, hoodoos, granite kopjes and termite mounds, drawn with the crag material.
// aW = (edge light, ao, moss, cap); uv.x = strata strength.

const RED = [0xb4603e, 0xc27248, 0xa65638, 0xcc8456, 0xba6844, 0xd49c6c].map(lin);
const TAN = [0xb49470, 0xa48668, 0xbea07c].map(lin);

function chunk(G, R, x, y, z, s, o, col, lod, { moss = 0, tilt = 0.15, ry = R() * 6, ground = 0 } = {}) {
  const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * tilt * 2, ry, (R() - 0.5) * tilt * 2)), V(s, s, s));
  emit(G, stone(R, { cuts: lod ? 3 : 6, ...o }), { bevel: 0.08, col, M, moss, ground, lod });
}

/**
 * Stratified mass. beds: [[t0, t1, r0, r1, colorIndex]] from the foot up; each bed is its own band
 * with a crisp ledge. `outline(a)` scales the footprint.
 */
function strata(G, seed, { x = 0, z = 0, rx, rz, H, beds, ribs = 14, lod = 0, jag = 0.1, pal = RED, cap = RED[5], sink = 3, squash = 1, lean = [0, 0] }) {
  const R = rng(seed), n = lod === 2 ? Math.max(7, ribs >> 1) : lod ? ribs : ribs * 2;
  const bj = beds.map(() => Array.from({ length: ribs }, () => 1 + (R() - 0.5) * jag * 0.9));
  let cur = 0;
  const ph = R() * 10, jit = Array.from({ length: ribs }, () => 1 + (R() - 0.5) * 2 * jag);
  const outline = (i) => {
    const a = (i / n) * TAU, f = (i / n) * ribs, k = Math.floor(f) % ribs;
    const j = n === ribs * 2 ? (i % 2 ? lerp(jit[k], jit[(k + 1) % ribs], 0.25) : jit[k]) : jit[k];
    return 1 + 0.16 * Math.sin(a * 2 + ph) + 0.1 * Math.sin(a * 3 + ph * 2) + (j - 1) + (bj[cur][k] - 1);
  };
  const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), squash);
  const pt = (i, t, r) => {
    const a = ((i % n) / n) * TAU, o = outline(i % n) * r;
    return V(x + sq(Math.cos(a)) * rx * o + lean[0] * t, t <= 0 ? t * H : t * H + (Math.sin(a * 2 + ph) * 0.02 + (jit[Math.floor(((i % n) / n) * ribs) % ribs] - 1) * 0.12) * H, z + sq(Math.sin(a)) * rz * o + lean[1] * t);
  };
  const list = lod === 2 ? beds.filter((_, i) => i % 2 === 0 || i === beds.length - 1) : beds;
  let prev = null;
  const band = (A, B, col, ao0, ao1, edge, capK = 0) => {
    for (let i = 0; i < n; i++) {
      const a = A[i], b = A[(i + 1) % n], c = B[(i + 1) % n], d = B[i];
      const fn = c.clone().sub(a).cross(d.clone().sub(b)).negate();
      if (fn.lengthSq() < 1e-10) continue;
      fn.normalize();
      const tone = 0.93 + 0.12 * (((i * 7) % 5) / 5);
      const cc = scl(col, tone);
      const sm = (p) => fn.clone().lerp(V(p.x - x, fn.y * rx, p.z - z).normalize(), 0.35).normalize();
      const i0 = G.v(a, sm(a), 1, 0, cc, [0, ao0, 0, 0]), i1 = G.v(b, sm(b), 1, 0, cc, [0, ao0, 0, 0]);
      const i2 = G.v(c, sm(c), 1, 0, cc, [edge, ao1, 0, capK]), i3 = G.v(d, sm(d), 1, 0, cc, [edge, ao1, 0, capK]);
      G.i.push(i0, i2, i1, i0, i3, i2);
    }
  };
  const ring = (t, r) => Array.from({ length: n }, (_, i) => pt(i, t, r));
  list.forEach(([t0, t1, r0, r1, ci], bi) => {
    if (lod === 2 && bi < list.length - 1) t1 = list[bi + 1][0];
    cur = bi;
    const col = pal[ci % pal.length], bev = Math.min(0.03, (t1 - t0) * 0.2);
    const A = ring(bi ? t0 : -sink / H, r0), B = ring(t1 - (lod ? 0 : bev), r1);
    const ao = lerp(0.55, 1, smooth(0, 0.35, t0));
    if (prev) band(prev, A, scl(col, 0.95), 0.8, 0.75, 0.2);
    band(A, B, col, bi ? ao * 0.85 : 0.5, 1, 0.3);
    if (!lod) { const C = ring(t1, r1 - 0.025); band(B, C, mixc(col, cap, 0.4), 1, 1, 0.9); prev = C; } else prev = B;
  });
  const top = prev, c = top.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / n), up = V(0, 1, 0);
  const ci = G.v(c.clone().setY(c.y + H * 0.01), up, 0, 0, cap, [0, 1, 0, 1]);
  const ids = top.map((p) => G.v(p, up, 0, 0, cap, [0, 1, 0, 1]));
  for (let i = 0; i < n; i++) G.i.push(ids[i], ci, ids[(i + 1) % n]);
}

// Mesas are modelled 10 m in radius and 16 m tall and scaled per site.
export const N_MESA = 3;
export function makeMesa(idx, lod) {
  const G = new SolidGeo(), R = rng(900 + idx * 11), H = 16, rx = 10, rz = [8, 7, 9][idx];
  const beds = [
    [[0, 0.22, 1.45, 1.08, 2], [0.22, 0.3, 1.08, 1.0, 1], [0.3, 0.52, 0.97, 0.94, 0], [0.52, 0.58, 0.96, 0.95, 3], [0.58, 0.8, 0.9, 0.87, 4], [0.8, 0.86, 0.88, 0.87, 5], [0.86, 1, 0.9, 0.88, 2]],
    [[0, 0.25, 1.5, 1.1, 2], [0.25, 0.45, 1.05, 1.0, 1], [0.45, 0.5, 1.0, 0.98, 5], [0.5, 0.55, 0.95, 0.72, 3], [0.55, 0.8, 0.7, 0.67, 0], [0.8, 0.86, 0.68, 0.67, 3], [0.86, 1, 0.7, 0.68, 4]],
    [[0, 0.3, 1.4, 1.05, 4], [0.3, 0.6, 1.0, 0.96, 0], [0.6, 0.66, 0.97, 0.96, 5], [0.66, 0.72, 0.94, 0.93, 1], [0.72, 0.92, 0.9, 0.88, 2], [0.92, 1, 0.92, 0.9, 3]],
  ][idx];
  strata(G, 900 + idx, { rx, rz, H, beds, ribs: 18, lod, jag: 0.12, cap: lin(0xc88a58), sink: 6 });
  // shoulder
  const a = R() * TAU;
  strata(G, 950 + idx, { x: Math.cos(a) * rx * 0.85, z: Math.sin(a) * rz * 0.85, rx: 5, rz: 4.5, H: H * 0.5, beds: [[0, 0.4, 1.4, 1.05, 2], [0.4, 0.8, 1, 0.95, 1], [0.8, 1, 0.98, 0.95, 3]], ribs: 10, lod, cap: lin(0xc88a58), sink: 6 });
  if (lod < 2) for (let i = 0; i < 6; i++) { const b = R() * TAU; chunk(G, R, Math.cos(b) * rx * 1.4, 0.3, Math.sin(b) * rz * 1.4, 1 + R() * 1.2, { sx: 1.2, sy: 0.9, sz: 1 }, RED[i % 5], lod); }
  return { wood: G.build() };
}

/** Balanced hoodoo or butte, about 2.5 m in radius and 6 m tall. */
export const N_HOODOO = 3;
export function makeHoodoo(idx, lod) {
  const G = new SolidGeo(), R = rng(1200 + idx * 5);
  const beds = [
    [[0, 0.25, 1.35, 1.05, 2], [0.25, 0.45, 1.0, 0.92, 0], [0.45, 0.52, 0.94, 0.92, 3], [0.52, 0.56, 0.9, 0.66, 1], [0.56, 0.8, 0.64, 0.56, 4], [0.8, 0.86, 0.58, 0.74, 2], [0.86, 1, 0.76, 0.66, 1]],
    [[0, 0.25, 1.3, 1.05, 2], [0.25, 0.5, 1.0, 0.95, 1], [0.5, 0.58, 0.97, 0.95, 5], [0.58, 0.62, 0.92, 0.7, 3], [0.62, 0.88, 0.68, 0.64, 0], [0.88, 1, 0.7, 0.66, 3]],
    [[0, 0.3, 1.25, 1.0, 4], [0.3, 0.6, 0.95, 0.8, 0], [0.6, 0.7, 0.82, 0.8, 3], [0.7, 1, 0.72, 0.5, 1]],
  ][idx];
  const H = [6.5, 5, 4.5][idx];
  strata(G, 1200 + idx, { rx: 2.4, rz: 2.1, H, beds, ribs: 9, lod, jag: 0.1, cap: lin(0xc88a58), sink: 2, lean: idx === 2 ? [0.6, 0.2] : idx === 0 ? [0.5, -0.3] : [0, 0] });
  if (idx === 0) strata(G, 1250, { x: -1.6, z: 0.8, rx: 1.3, rz: 1.2, H: 4.2, beds: [[0, 0.3, 1.3, 1, 2], [0.3, 0.7, 0.95, 0.8, 1], [0.7, 1, 0.85, 0.7, 3]], ribs: 7, lod, cap: lin(0xc88a58), sink: 2, lean: [-0.3, 0.2] });
  if (lod < 2) for (let i = 0; i < 4; i++) { const b = R() * TAU; chunk(G, R, Math.cos(b) * 3, 0.2, Math.sin(b) * 2.8, 0.5 + R() * 0.5, { sx: 1.2, sy: 0.8, sz: 1 }, RED[(i + idx) % 5], lod); }
  return { wood: G.build() };
}

/** Low red slab cluster. */
export function makeSlabs(idx, lod) {
  const G = new SolidGeo(), R = rng(1300 + idx);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + idx, d = i ? 1.8 : 0;
    strata(G, 1300 + idx * 10 + i, { x: Math.cos(a) * d, z: Math.sin(a) * d, rx: i ? 1.2 : 2, rz: i ? 1 : 1.6, H: i ? 0.8 + i * 0.4 : 2.2, beds: [[0, 0.5, 1.1, 1, i], [0.5, 0.65, 1.02, 1, 3], [0.65, 1, 0.9, 0.85, 4 - i]], ribs: 7, lod, cap: lin(0xc88a58), sink: 1 });
  }
  if (!lod) chunk(G, R, -1.5, 0.2, 1.8, 0.5, {}, RED[1], lod);
  return { wood: G.build() };
}

/** Kopje: a heap of rounded granite boulders. */
export const N_KOPJE = 2;
export function makeKopje(idx, lod) {
  const G = new SolidGeo(), R = rng(1400 + idx * 9);
  const L = idx ? [[0, 1.2, 0, 2.2], [2.2, 0.7, 0.8, 1.4], [-1.8, 0.6, 1.2, 1.3], [0.4, 3.6, -0.2, 1.3], [-0.6, 0.5, -2.2, 1.2]]
    : [[0, 1.0, 0, 2.4], [-2.3, 0.6, -0.4, 1.5], [1.9, 0.8, -1.2, 1.6], [0.8, 0.4, 2.3, 1.0], [-0.5, 3.3, 0.2, 1.1]];
  L.forEach(([x, y, z, s], i) => chunk(G, R, x, y, z, s, { sx: 1.15, sy: 0.9, sz: 1, top: 0.85, taper: 0.05 }, TAN[i % 3], lod, { tilt: 0.2 }));
  return { wood: G.build() };
}

/** Single boulders: 0-1 tan, 2-3 red, 4 mossy. */
export const N_STONE = 5;
export function makeStone(idx, lod) {
  const G = new SolidGeo(), R = rng(1500 + idx * 3);
  const col = idx < 2 ? TAN[idx] : idx < 4 ? RED[idx - 2] : lin(0x8a8a78), moss = idx === 4 ? 0.6 : 0;
  chunk(G, R, 0, 0.35, 0, 1, { sx: 1.2, sy: idx % 2 ? 0.7 : 0.95, sz: 1 }, col, lod, { moss });
  if (!lod) chunk(G, R, 1.1, 0.1, 0.5, 0.45, { sx: 1.1, sy: 0.8, sz: 1 }, scl(col, 0.95), lod, { moss });
  return { wood: G.build() };
}

/** Termite mound: a cluster of fluted clay chimneys. */
export const N_MOUND = 3;
export function makeMound(idx, lod) {
  const G = new SolidGeo(), R = rng(1600 + idx * 7);
  const c0 = lin(0x9a5a38), c1 = lin(0xc8804c), c2 = lin(0xd89a64);
  const spire = (x, z, r, h, lx, lz, ph) => {
    const sides = lod ? 7 : 12, segs = lod ? 5 : 10, b = G.count;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, y = lerp(-0.5, h, t);
      const prof = Math.pow(1 - t, 0.85) * (0.75 + 0.6 * Math.exp(-t * 6)) + 0.04 * (1 - t);
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * TAU, f = Math.sin(a * 4 + ph + t * 2) * 0.12 + (noise(a * 1.5 + ph, t * 5) - 0.5) * 0.3;
        const rr = i === segs ? 0.02 : r * prof * (1 + f);
        const p = V(x + lx * t * t + Math.cos(a) * rr, y, z + lz * t * t + Math.sin(a) * rr);
        const n = V(Math.cos(a) + f, 0.35 + t * 0.3, Math.sin(a)).normalize();
        G.v(p, n, 0, 0, mixc(mixc(c0, c1, smooth(0, 0.5, t)), c2, smooth(0.5, 1, t) * 0.7), [0, clamp(lerp(0.6, 1, smooth(0, 0.4, t)) + f * 0.8, 0.4, 1), 0, 0]);
      }
      if (i) for (let j = 0; j < sides; j++) { const p = b + (i - 1) * sides + j, q = b + (i - 1) * sides + ((j + 1) % sides); G.i.push(p, p + sides, q + sides, p, q + sides, q); }
    }
  };
  const H = [3.6, 2.6, 4.4][idx];
  spire(0, 0, 1.1, H, 0.2, 0.1, idx);
  const k = [3, 2, 4][idx];
  for (let i = 0; i < k; i++) { const a = (i / k) * TAU + R(); spire(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.6 + R() * 0.2, H * (0.35 + R() * 0.35), Math.cos(a) * 0.3, Math.sin(a) * 0.3, i * 3 + idx); }
  return { wood: G.build() };
}

/** Natural rock arch spanning X, about 10 m wide. */
export function makeRockArch(idx, lod) {
  const G = new SolidGeo(), R = rng(1700), n = lod ? 14 : 28, m = lod ? 8 : 14, rows = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = lerp(-0.12, Math.PI + 0.12, t), foot = Math.pow(Math.abs(t - 0.5) * 2, 2.2);
    const c = V(-Math.cos(a) * 5.2, Math.sin(a) * 6.8 - 0.6, Math.sin(t * 5) * 0.3), o = V(-Math.cos(a), Math.sin(a) * 0.8, 0).normalize();
    const th = 1.0 + 1.5 * foot + 0.25 * Math.sin(t * 17), dp = 1.3 + 1.3 * foot;
    rows.push(Array.from({ length: m }, (_, j) => {
      const b = (j / m) * TAU, cb = Math.cos(b), sb = Math.sin(b), q = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.7);
      const k = 1 + (noise(t * 9 + j * 0.7, 3.3) - 0.5) * 0.35;
      return c.clone().addScaledVector(o, q(cb) * th * k).add(V(0, 0, q(sb) * dp * k));
    }));
    rows[i].c = c;
  }
  const band = (y) => RED[[2, 0, 1, 4, 3, 1, 0, 5][Math.max(0, Math.floor(y / 1.1)) % 8]];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const A = rows[i][j], B = rows[i][(j + 1) % m], C = rows[i + 1][(j + 1) % m], D = rows[i + 1][j];
    const mid = A.clone().add(C).multiplyScalar(0.5), out = mid.clone().sub(rows[i].c.clone().lerp(rows[i + 1].c, 0.5)).normalize();
    const fn = C.clone().sub(A).cross(D.clone().sub(B)).normalize(), flip = fn.dot(out) < 0;
    if (flip) fn.negate();
    const col = scl(band(mid.y), 0.94 + R() * 0.1), ao = lerp(0.6, 1, smooth(-0.5, 2.5, mid.y)) * (fn.y < -0.3 ? 0.8 : 1);
    const id = [A, B, C, D].map((p, q) => G.v(p, fn.clone().lerp(p.clone().sub(rows[q < 2 ? i : i + 1].c).normalize(), 0.5).normalize(), 1, 0, col, [0.2, ao, 0, 0]));
    if (flip) G.i.push(id[0], id[2], id[1], id[0], id[3], id[2]); else G.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
  }
  for (const s of [-1, 1]) {
    strata(G, 1710 + s, { x: s * 6.2, z: -0.5, rx: 3, rz: 2.8, H: 3.5, beds: [[0, 0.4, 1.3, 1.05, 2], [0.4, 0.7, 1, 0.95, 1], [0.7, 1, 0.95, 0.75, 3]], ribs: 8, lod, cap: lin(0xc88a58), sink: 5 });
    chunk(G, R, s * 4.2, 0.2, 2.6, 0.9, {}, RED[0], lod);
    chunk(G, R, s * 8.5, 0.3, 1.5, 1.4, {}, RED[1], lod);
  }
  return { wood: G.build() };
}
