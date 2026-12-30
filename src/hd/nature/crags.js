import * as THREE from 'three';
import { rng, lerp, smooth, clamp } from '../../core.js';
import { SolidGeo, V, lin } from './geo.js';
import { TAU, scl, mixc } from './geo2.js';
import { emit, stone } from './rocks.js';

/**
 * One coherent stratified rock mass.
 * The footprint is split into vertical ribs separated by notches; the wall rises through beds
 * that step in (ledges) or out (overhangs), and ends in a rounded, gently domed top.
 * o.prof(t) is the radius scale along the height.
 */
function mass(G, seed, o) {
  const { x = 0, z = 0, rx, rz, H, ribs = 8, beds = 4, prof = (t) => 1 - 0.15 * t, lean = [0, 0], col, moss = 0.42, lod = 0, box = 1, notch = 0.12, step = 0.08, crown = 0.25, dome = 0.25, tilt = [0, 0], dip = 0.04, sink = 2.2, ledge = 0.6, bevel = 0.16, lift = 0.3, vary = 0.26, gaps = 1, calm = 0 } = o;
  const R = rng(seed);
  // ribs: [a0, a1, offset]
  const a0 = R() * TAU, ws = Array.from({ length: ribs }, () => 0.6 + R() * 0.8), wsum = ws.reduce((a, b) => a + b);
  const RB = []; let acc = a0;
  for (let i = 0; i < ribs; i++) { const w = (ws[i] / wsum) * TAU; RB.push({ a: acc, w, gap: R() < gaps ? 1 : 0.25, k: 1 - vary * 0.54 + R() * vary, tone: 0.95 + R() * 0.1, ph: R() * 6, lift: (R() - 0.5) * 0.5, skew: (R() - 0.5) * 0.16 }); acc += w; }
  // columns around the wall: [angle, rib, depth factor, notch flag]
  const C = [];
  RB.forEach((r, i) => {
    const e = Math.min(0.08, r.w * 0.12);
    if (lod === 0) C.push([r.a, i, 1 - notch * r.gap, r.gap], [r.a + e, i, 1, 0], [r.a + r.w - e, i, 1, 0]);
    else if (lod === 1) C.push([r.a, i, 1 - notch * 0.7 * r.gap, r.gap], [r.a + r.w * 0.5, i, 1.02, 0]);
    else C.push([r.a + r.w * 0.5, i, 1, 0]);
  });
  const n = C.length, per = n / ribs;
  // beds
  const nb = lod ? Math.min(2, beds) : beds;
  const bh = Array.from({ length: nb }, () => 0.5 + R() * 1.2), bsum = bh.reduce((a, b) => a + b);
  const cuts = [0]; for (let i = 0; i < nb; i++) cuts.push(cuts[i] + bh[i] / bsum);
  const B = Array.from({ length: nb }, (_, i) => ({ k: 1 + (R() - 0.5) * step * 1.4, tone: 0.93 + R() * 0.13, warm: R(), ox: (R() - 0.5) * step * rx, oz: (R() - 0.5) * step * rz, j: RB.map(() => 1 + (R() - 0.5) * step * 2.4), sw: RB.map(() => 1 + (R() - 0.4) * step * 1.8), over: i > 0 && R() < 0.35 }));

  const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), box);
  const minR = Math.min(rx, rz);
  const point = (c, t, b, inset, k = 1, f = 0) => {
    const [a, ri, d] = C[c], r = RB[ri], bed = B[b];
    const s0 = bed.k * r.k * bed.j[ri] * d * lerp(1, bed.sw[ri], f) * (1 + r.skew * (c % per === per - 1 ? 1 : -1));
    const s = prof(clamp(t, 0, 1)) * k * lerp(s0, 1, calm * smooth(0.75, 1, t));
    const ux = sq(Math.cos(a)), uz = sq(Math.sin(a));
    const ex = Math.max(rx * s * 0.35, rx * s - inset), ez = Math.max(rz * s * 0.35, rz * s - inset);
    const px = ux * ex, pz = uz * ez, tt = clamp(t, 0, 1);
    let y = t * H;
    if (t > 0) y += (0.22 * Math.sin(a * 2 + a0) + r.lift * lift * (1 - smooth(0.7, 0.95, t))) * Math.min(1, H / 5) + px * dip + pz * dip * 0.5 + (px * tilt[0] + pz * tilt[1]) * tt * tt;
    return V(x + bed.ox + lean[0] * tt + px, y, z + bed.oz + lean[1] * tt + pz);
  };
  const center = (t, b) => V(x + B[b].ox + lean[0] * t, t * H, z + B[b].oz + lean[1] * t);

  // rows: { p[], edge, ao, cap, b }
  const rows = [];
  const row = (t, b, inset, edge, ao, cap, k = 1, f = 0) => rows.push({ p: C.map((_, c) => point(c, t, b, inset, k, f)), edge, ao, cap, b, c: center(clamp(t, 0, 1), b) });
  const bev = Math.min(bevel, minR * 0.1), bt = bev / H;
  const cr = crown * minR, ct = Math.min(0.3, (cr * 0.9) / H);
  row(-sink / H, 0, 0, 0, 1, 0, 1.06);
  for (let b = 0; b < nb; b++) {
    const t0 = cuts[b], t1 = b === nb - 1 ? 1 - ct : cuts[b + 1], last = b === nb - 1;
    const foot = B[b].over ? 1 - step * 0.4 : 1 + step * 0.3;
    if (lod === 0) {
      if (b) { row(t0 + bt * 0.4, b, bev * 0.4, 0, 0.7, 0.2, foot); row(t0 + bt * 1.6, b, 0, 0.1, 0.9, 0, foot); }
      row(t1 - bt * 1.4, b, 0, 0.1, 1, 0.1, 1, 1);
      row(t1, b, bev * 1.2, 0.8, 1, ledge, 1, 1);
    } else {
      if (b) row(t0 + bt, b, 0, 0, 0.7, 0.1, foot);
      row(t1, b, bev * 0.5, 0.5, 1, ledge * 0.8, 1, 1);
    }
  }
  const lb = nb - 1;
  if (lod === 0) row(1 - ct * 0.35, lb, cr * 0.45, 0.4, 1, 0.85, 1, 1);
  row(1, lb, cr, 0, 1, 1, 1, 1);
  // domed cap
  const top = rows[rows.length - 1], tc = top.p.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / n);
  if (lod < 2) rows.push({ p: top.p.map((p) => p.clone().lerp(tc, 0.5).setY(lerp(p.y, tc.y, 0.5 + calm * 0.4) + dome * 0.75)), edge: 0, ao: 1, cap: 1, b: lb, c: tc, flat: 1 });
  const apex = tc.clone().setY(tc.y + dome);

  // face normals
  const NR = rows.length, FN = [];
  for (let i = 0; i < NR - 1; i++) {
    const f = [];
    for (let c = 0; c < n; c++) {
      const d = (c + 1) % n, A = rows[i].p[c], Bp = rows[i].p[d], Cp = rows[i + 1].p[d], D = rows[i + 1].p[c];
      const nn = Cp.clone().sub(A).cross(D.clone().sub(Bp));
      // angle increases from +x to +z, so outward is (up x along)
      nn.negate();
      if (nn.lengthSq() < 1e-12) nn.set(A.x - rows[i].c.x, 0.01, A.z - rows[i].c.z);
      f.push(nn.normalize());
    }
    FN.push(f);
  }
  const warmC = [1.08, 1.0, 0.9], coolC = [0.95, 0.97, 1.05];
  const vert = (i, c, fn, b) => {
    // smooth across gentle creases only
    const sn = V();
    for (const [ii, cc] of [[i - 1, c - 1], [i - 1, c], [i, c - 1], [i, c]]) {
      if (ii < 0 || ii >= NR - 1) continue;
      const q = FN[ii][(cc + n) % n]; if (q.dot(fn) > (lod || (calm && i >= NR - 3) ? 0.4 : 0.7)) sn.add(q);
    }
    const nrm = sn.normalize().lerp(fn, lod ? 0.3 : 0.5).normalize();
    const r = rows[i], p = r.p[c], bed = B[b], rib = RB[C[c][1]];
    const tint = mixc(coolC, warmC, bed.warm), k = bed.tone * rib.tone;
    const cc = [col[0] * tint[0] * k, col[1] * tint[1] * k, col[2] * tint[2] * k];
    const ao = lerp(0.4, 1, smooth(-0.3, 2.2, p.y)) * r.ao * r.flat ? 1 : 1 - 0.28 * C[c][3];
    const cap = clamp(Math.max(r.cap * smooth(0.3, 0.7, nrm.y), r.cap > 0.95 ? 1 : 0, smooth(0.65, 0.9, nrm.y) * 0.85), 0, 1);
    return G.v(p, nrm, 1, 0, cc, [r.edge, ao, moss, cap]);
  };
  for (let i = 0; i < NR - 1; i++) for (let c = 0; c < n; c++) {
    const d = (c + 1) % n, fn = FN[i][c], b = rows[i].b;
    const A = vert(i, c, fn, b), Bv = vert(i, d, fn, b), Cv = vert(i + 1, d, fn, b), D = vert(i + 1, c, fn, b);
    G.i.push(A, Cv, Bv, A, D, Cv);
  }
  const L = rows[NR - 1], up = V(0, 1, 0), ai = G.v(apex, up, 1, 0, col, [0, 1, moss, 1]);
  const ring = L.p.map((p) => G.v(p, calm ? V((p.x - tc.x) * 0.15, 1, (p.z - tc.z) * 0.15).normalize() : up, 1, 0, col, [0, 1, moss, 1]));
  for (let c = 0; c < n; c++) G.i.push(ring[c], ai, ring[(c + 1) % n]);
}

function rubble(G, R, x, z, s, col, lod) {
  const M = new THREE.Matrix4().compose(V(x, s * 0.25, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), R() * 6), V(s, s, s));
  emit(G, stone(R, { sx: 1.15, sy: 0.9, sz: 1, cuts: lod ? 2 : 4 }), { bevel: 0.075, col, M, moss: 0.4, ground: 0, lod });
}

const STONE = [0xb2a28c, 0xa69e92, 0xb6a48a];

// ---------- spire ----------
export const N_SPIRE = 3;
export function makeSpire(idx, lod) {
  const seed = 7000 + idx * 17, G = new SolidGeo(), col = lin(STONE[idx]), R = rng(seed), a = R() * TAU;
  const prof = [
    (t) => 1.1 - 0.66 * Math.pow(t, 0.9), // tapering needle
    (t) => 1.1 - 0.4 * Math.pow(t, 0.7) - 0.12 * smooth(0.55, 0.62, t), // shouldered pillar
    (t) => 1.1 - 0.62 * t, // leaning blade
  ][idx];
  const lean = [[0.5, -0.3], [-0.3, 0.2], [1.3, 0.5]][idx];
  const o = { col, moss: 0.4, lod, step: 0.06, notch: 0.07, crown: 0.4, dome: 0.5, dip: 0.1, ledge: 0.5, bevel: 0.1, lift: 0.9, vary: 0.36, gaps: 0.7, calm: 0.5 };
  mass(G, seed + 1, { ...o, rx: idx === 2 ? 2.1 : 1.9, rz: idx === 2 ? 1.5 : 1.7, H: 7.7, ribs: 6, beds: 3, prof, lean, tilt: [0.3, 0.15], dome: idx === 1 ? 0.3 : 0.6 });
  mass(G, seed + 2, { ...o, x: Math.cos(a) * 1.3, z: Math.sin(a) * 1.3, rx: 1.1, rz: 1.0, H: [3.8, 5.2, 4.4][idx], ribs: 5, beds: 2, prof: (t) => 1.05 - 0.5 * t, lean: [Math.cos(a) * 0.4, Math.sin(a) * 0.4], col: scl(col, 0.97), tilt: [0.4, -0.3] });
  if (lod < 2) {
    mass(G, seed + 3, { ...o, x: Math.cos(a + 2.3) * 1.5, z: Math.sin(a + 2.3) * 1.5, rx: 0.9, rz: 0.85, H: 2.0, ribs: 5, beds: 1, prof: (t) => 1.05 - 0.4 * t, tilt: [-0.3, 0.3], dome: 0.3 });
    for (let i = 0; i < 3; i++) { const b = a + 3.7 + i * 0.8; rubble(G, R, Math.cos(b) * 2.05, Math.sin(b) * 2.05, 0.4 + R() * 0.35, col, lod); }
  }
  return { wood: G.build() };
}

// ---------- cliff ----------
// Width along X. Both long faces are finished so any rotation works.
export const N_CLIFF = 3;
export function makeCliff(idx, lod) {
  const seed = 7400 + idx * 19, G = new SolidGeo(), col = lin(STONE[(idx + 1) % 3]), R = rng(seed);
  // [x, z, rx, rz, H, tiltX]
  const L = [
    [[-0.5, -0.2, 2.9, 1.9, 5.8, 0.05], [2.3, 0.2, 1.7, 1.7, 4.3, -0.1], [-2.9, 0.4, 1.3, 1.5, 3.2, 0.1], [0.6, 1.5, 1.8, 0.9, 2.0, 0], [-1.2, -1.7, 1.7, 0.9, 2.6, 0]],
    [[-1.2, 0, 2.6, 2.0, 5.8, -0.08], [1.6, -0.1, 2.3, 1.8, 5.0, 0.06], [3.0, 0.6, 1.1, 1.3, 2.8, 0], [-0.8, 1.7, 1.6, 0.9, 1.8, 0], [1.4, -1.6, 1.6, 0.9, 3.0, 0]],
    [[1.0, -0.2, 2.7, 1.9, 5.8, 0.08], [-1.8, 0.1, 2.1, 1.8, 4.4, 0.1], [3.0, 0.5, 1.1, 1.3, 3.6, 0], [-1.6, 1.6, 1.5, 0.9, 2.2, 0], [0.2, -1.7, 2.0, 0.9, 2.4, 0]],
  ][idx];
  L.forEach(([x, z, rx, rz, H, tx], i) => {
    if (lod === 2 && i > 2) return;
    mass(G, seed + 10 + i * 7, { x, z, rx, rz, H, ribs: H > 4 ? 9 : 6, beds: H > 4 ? 4 : H > 2.5 ? 2 : 1, prof: (t) => 1.12 - 0.24 * t, col: scl(col, 0.96 + (i % 3) * 0.04), moss: 0.5, lod, box: 0.85, step: 0.08, notch: 0.09, gaps: 0.55, calm: 0.6, crown: 0.3, dome: 0.35, tilt: [tx, 0.03], dip: 0.06, ledge: 0.75 });
  });
  if (lod < 2) for (let i = 0; i < (lod ? 3 : 5); i++) rubble(G, R, -3 + i * 1.5 + R() * 0.5, (i % 2 ? 1 : -1) * (2.4 + R() * 0.3), 0.4 + R() * 0.4, col, lod);
  return { wood: G.build() };
}

// ---------- pebbles ----------
function pebble(G, c, rx, ry, rz, rot, col, lod, R) {
  const sides = lod ? 5 : 8, cs = Math.cos(rot), sn = Math.sin(rot), b = G.count;
  const rings = lod ? [[1, -0.3], [0.7, 0.75]] : [[1, -0.3], [0.95, 0.35], [0.6, 0.85]];
  const jit = Array.from({ length: sides }, () => 0.85 + R() * 0.3);
  for (const [k, h] of rings) for (let j = 0; j < sides; j++) {
    const a = (j / sides) * TAU, x = Math.cos(a) * k * jit[j], z = Math.sin(a) * k * jit[j];
    const X = x * rx, Z = z * rz;
    const n = V(x / rx * 0.1, (h + 0.2) / ry * 0.1 + 0.3, z / rz * 0.1).normalize();
    G.v(V(c.x + X * cs - Z * sn, c.y + h * ry, c.z + X * sn + Z * cs), V(n.x * cs - n.z * sn, n.y, n.x * sn + n.z * cs), 0, 0, col, [0, h < 0 ? 0.6 : 1, 0, 0]);
  }
  const top = G.v(V(c.x, c.y + ry, c.z), V(0, 1, 0), 0, 0, col, [0, 1, 0, 0]);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
    const p = b + i * sides + j, q = b + i * sides + ((j + 1) % sides);
    G.i.push(p, p + sides, q + sides, p, q + sides, q);
  }
  const l = b + (rings.length - 1) * sides;
  for (let j = 0; j < sides; j++) G.i.push(l + j, top, l + ((j + 1) % sides));
}
export const N_PEBBLES = 2;
export function makePebbles(idx, lod) {
  const R = rng(7800 + idx * 5), G = new SolidGeo();
  const pal = (idx ? [0xb8a88e, 0xa09890, 0xc8b498, 0xa89480] : [0xaaa294, 0xbeae96, 0x9a968e, 0xcabb9e]).map(lin);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.5, d = 0.72 * Math.sqrt((i + 0.2) / n), s = lerp(0.17, 0.07, i / n) * (0.75 + R() * 0.5);
    const c = V(Math.cos(a) * d, 0, Math.sin(a) * d * 0.85), col = pal[(R() * 4) | 0], rot = R() * 6, e = 0.7 + R() * 0.3;
    if (lod && i > 7) continue;
    pebble(G, c, s, s * 0.75, s * e, rot, col, lod, R);
  }
  return { wood: G.build() };
}

export { pebble as cragPebble };
