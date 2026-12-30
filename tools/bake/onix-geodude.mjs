// Bakes Geodude's sculpted boulder body and arms into the kit's .bin layout: node tools/bake/onix-geodude.mjs [--draft]
import * as THREE from 'three';
import geodude from '../../src/hd/creatures/species/geodude.js';
import { spread } from '../../src/hd/creatures/families/onix.js';
import { rng, smooth } from '../../src/core.js';
import { V, A3, plane, through, poly, ell, cone, tube, box, half, group, add, sub, cut, mir, meshShells } from './onix-csg.mjs';
import { Pack } from './onix-bin.mjs';

const t0 = Date.now(), S = geodude.rig(), K = geodude.def.bake;
const { C, R, SH, EL, WR, EYE, EYE_N, EYE_S, EYE_Q, MW, MR, mouthY } = K;

const N = V(EYE_N).normalize(), ER = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize(), EU = new THREE.Vector3().crossVectors(N, ER);
const E = (x, y, z = 0) => A3(V(EYE).addScaledVector(ER, x * EYE_S).addScaledVector(EU, y * EYE_S).addScaledVector(N, z));
const [it, ot] = EYE_Q, sl = (ot[1] - it[1]) / (ot[0] - it[0]);
const T = (x, dy = 0, z = 0) => E(x, it[1] + (x - it[0]) * sl + dy, z);

/** Facet planes around an ellipsoid. */
function facets(c, r, list) {
  return list.map(([x, y, z, k]) => { const d = new THREE.Vector3(x, y, z).normalize(); return plane([c[0] + d.x * r[0] * k, c[1] + d.y * r[1] * k, c[2] + d.z * r[2] * k], [d.x / r[0], d.y / r[1], d.z / r[2]]); });
}
/** A weathered stone: an ellipsoid trimmed by a handful of planes. */
function stone(c, r, seed, { n = 11, depth = 0.1, soft = 0.04, vary = 0.06 } = {}) {
  const rr = typeof r === 'number' ? [r, r, r] : r, Q = rng(seed * 17 + 5);
  const L = spread(n, seed, 0.3).map((d) => [d.x, d.y, d.z, 1 - depth + (Q() - 0.5) * 2 * vary]);
  return group(add(ell(c, rr.map((v) => v * 1.08))), cut(poly(facets(c, rr, L), soft), soft));
}
const onCore = (d, k) => { const D = V(d).normalize(); return [C[0] + D.x * R[0] * k, C[1] + D.y * R[1] * k, C[2] + D.z * R[2] * k]; };

// ---------- body ----------
// One coherent boulder: a rounded core trimmed into broad planes, with a few large masses.
const core = group(
  add(ell(C, R.map((v) => v * 1.07))),
  add(ell([0, 0.27, 0.02], [0.345, 0.24, 0.305]), 0.08),
  cut(poly(facets(C, R, [
    [0.15, 1, -0.15, 0.97], [-0.62, 0.78, -0.05, 0.96], [0.68, 0.74, 0.0, 0.97], [0.05, 0.68, -0.75, 0.97], [-0.68, 0.45, -0.6, 0.96], [0.68, 0.45, -0.6, 0.97],
    [1, 0.05, -0.1, 0.98], [-1, 0.1, -0.1, 0.98], [0.4, -0.05, -1, 0.96], [-0.45, -0.1, -1, 0.97], [0.0, -0.68, -0.75, 0.97],
    [0.75, -0.62, -0.3, 0.97], [-0.75, -0.6, -0.35, 0.97], [0.8, -0.6, 0.3, 1.0], [-0.8, -0.62, 0.25, 1.0], [0.05, -1, 0.0, 0.97],
    [0.82, 0.45, 0.45, 1.0], [-0.82, 0.48, 0.42, 1.0],
  ]), 0.05), 0.04),
);
const crags = [
  [[0.45, 0.9, 0.05], [0.16, 0.14, 0.16], 0.72], [[-0.6, 0.8, 0.0], [0.14, 0.13, 0.15], 0.75], [[-0.1, 0.8, -0.6], [0.19, 0.16, 0.18], 0.68],
  [[0.78, 0.35, -0.55], [0.16, 0.16, 0.16], 0.71], [[-0.75, 0.25, -0.65], [0.16, 0.16, 0.16], 0.71], [[0.1, 0.05, -1], [0.17, 0.15, 0.15], 0.72],
  [[0.35, -0.55, -0.8], [0.16, 0.14, 0.15], 0.72], [[-0.55, -0.6, -0.6], [0.15, 0.13, 0.15], 0.73], [[0.75, -0.6, -0.3], [0.13, 0.12, 0.14], 0.76],
  [[0.95, 0.55, 0.0], [0.11, 0.11, 0.13], 0.8], [[-0.95, 0.5, -0.1], [0.11, 0.11, 0.13], 0.8],
].map(([d, r, k], i) => add(stone(onCore(d, k), r, 3 + i * 7, { n: 9, depth: 0.12, soft: 0.04 }), 0.035));
// Recessed panel on the forehead between the two crown masses.
const notch = box([-0.07, 0.645, 0.2], [0.075, 0.06, 0.16], 0.025, [-0.2, 0.62, -0.78], [0.0, 0.78, 0.62]);

// ---------- face ----------
const eyePad = group(add(ell(E(0, 0.1, -0.1), [0.14, 0.11, 0.12], EYE_N)), cut(half(E(0, 0, 0), EYE_N), 0.03));
const eyeCut = group(add(ell(E(0.05, 0.1, 0.08), [0.14, 0.11, 0.13], EYE_N)), cut(half(E(0, 0, 0), [-EYE_N[0], -EYE_N[1], -EYE_N[2]]), 0.01));

// Brow: a heavy bar with a flat underside along the top of the eye and a top that leans back.
const browIn = T(0, 0.6, -0.05);
const browUnder = through(T(-2, 0.1, 0), T(2, 0.1, 0), T(0, 0.3, 0.1), browIn);
const brow = group(
  add(tube([T(-1.5, 0.75, -0.07), T(-1.0, 0.6, -0.005), T(0, 0.64, 0.0), T(0.95, 0.62, -0.012), T(1.65, 0.45, -0.12)], [0.04, 0.05, 0.054, 0.052, 0.045])),
  add(tube([T(-1.0, 1.2, -0.075), T(0.1, 1.3, -0.072), T(1.05, 1.2, -0.1)], [0.055, 0.06, 0.055]), 0.04),
  cut(poly([browUnder], 0), 0.02),
);

// Muzzle: heavy upper lip overhanging a jutting chin.
const mpt = (t, dy, r) => { const a = (t * MW) / MR; return [Math.sin(a) * r, mouthY(Math.abs(t)) + dy, Math.cos(a) * r]; };
const ts = [-1.2, -1.0, -0.78, -0.55, -0.28, 0, 0.28, 0.55, 0.78, 1.0, 1.2];
const lipR = (t) => 0.298 - 0.04 * smooth(0.8, 1.2, Math.abs(t));
const lip = group(
  add(tube(ts.map((t) => mpt(t, 0.045, lipR(t))), ts.map((t) => 0.052 + 0.006 * Math.abs(t) - 0.012 * smooth(1, 1.2, Math.abs(t))), { sub: 3 })),
  add(tube(ts.slice(1, -1).map((t) => mpt(t, 0.1, 0.262)), ts.slice(1, -1).map(() => 0.06), { sub: 3 }), 0.04),
);
const underLip = ell([0, 0.115, 0.38], [0.22, 0.105, 0.09]);
const chin = group(add(ell([0, 0.125, 0.2], [0.17, 0.095, 0.13])), add(ell([0, 0.145, 0.25], [0.13, 0.06, 0.085]), 0.04));
const cheek = ell([0.225, 0.27, 0.155], [0.1, 0.1, 0.1]);

const body = group(add(core), ...crags, sub(notch, 0.03),
  add(mir(cheek), 0.07), add(mir(eyePad), 0.05), sub(mir(eyeCut), 0.045),
  sub(underLip, 0.05), add(chin, 0.03), add(lip, 0.025),
  add(mir(brow), 0.016));

// ---------- arm ----------
const { L, P, Th } = { L: V(K.fist.L), P: V(K.fist.P), Th: V(K.fist.T) }, fk = K.fist.k;
const at = (l, p, t) => A3(V(WR).addScaledVector(L, l * fk).addScaledVector(P, p * fk).addScaledVector(Th, t * fk));
const blk = (c, hl, hp, ht, round) => box(c, [ht * fk, hp * fk, hl * fk], round * fk, A3(L), A3(P));
const fistParts = [
  add(blk(at(0.07, -0.008, 0), 0.07, 0.054, 0.093, 0.04), 0.04),
  add(blk(at(0.1, 0.012, 0), 0.05, 0.058, 0.092, 0.03), 0.015),
];
for (let i = 0; i < 4; i++) {
  const t = 0.072 - i * 0.048, s = [1, 1.05, 1.01, 0.92][i], l = 0.13 + (s - 1) * 0.12, r = 0.0262 * s;
  fistParts.push(add(blk(at(l - 0.02, -0.03, t), 0.045, r, r, r * 0.8), 0.012),
    add(blk(at(l + 0.005, 0.012, t), r * 1.02, 0.062, r, r * 0.85), 0.006),
    add(blk(at(l - 0.028, 0.055, t), 0.05, r * 0.95, r * 0.97, r * 0.8), 0.005));
}
fistParts.push(add(cone(at(0.03, 0.0, 0.07), at(0.065, 0.05, 0.1), 0.048 * fk, 0.037 * fk), 0.03),
  add(cone(at(0.068, 0.06, 0.098), at(0.098, 0.094, 0.03), 0.035 * fk, 0.03 * fk), 0.01));
const mix = (a, b, t, o = [0, 0, 0]) => a.map((v, i) => v + (b[i] - v) * t + o[i]);
const ua = A3(V(EL).sub(V(SH))), fa = A3(V(WR).sub(V(EL)));
const arm = group(
  add(cone(mix(SH, EL, -0.45), EL, 0.078, 0.066)),
  add(ell(mix(SH, EL, 0.6, [0, 0.028, 0.012]), [0.076, 0.076, 0.11], ua), 0.035),
  add(ell(mix(SH, EL, 0.5, [0, -0.024, -0.012]), [0.066, 0.058, 0.1], ua), 0.035),
  add(ell(EL, 0.068), 0.03),
  add(cone(EL, mix(EL, WR, 1.1), 0.068, 0.092), 0.03),
  add(ell(mix(EL, WR, 0.48, [0.016, 0, 0]), [0.086, 0.086, 0.105], fa), 0.045),
  ...fistParts,
);

const [B, A] = await meshShells([
  { root: body, h: 0.0045, reach: 0.18, lo: [-0.5, -0.1, -0.48], hi: [0.5, 0.8, 0.48], tris: 14000, split: 180, pull: 0, nw: 0, smooth: 6, paint: [mir(brow), chin] },
  { root: arm, h: 0.0042, reach: 0.1, lo: [0.05, 0.08, -0.15], hi: [1.0, 0.8, 0.55], tris: 7000, split: 180, pull: 0, nw: 0, smooth: 6 },
], { draft: process.argv.includes('--draft') });

const out = new Pack(), hips = S.idx('hips');
const get = (M, i) => [M[i * 3], M[i * 3 + 1], M[i * 3 + 2]];
for (let i = 0; i < B.n; i++) {
  const p = get(B.pos, i);
  const bw = 1 - smooth(-0.005, 0.055, B.paint[0][i]);
  // the chin below the mouth line follows the jaw bone
  const t = Math.abs(Math.atan2(p[0], p[2])) * MR / MW, below = mouthY(Math.min(t, 1.3)) - p[1];
  const jw = smooth(0.0, 0.05, below) * (1 - smooth(0.9, 1.6, t)) * smooth(0.0, 0.15, p[2]);
  out.vert(p, get(B.nor, i), [1 - (1 - B.ao[i]) * 2.1, 1, 0.5 + (B.curv[i] - 0.15) * 1.0, 0], [[hips, 1 - bw - jw], [S.idx(p[0] > 0 ? 'browL' : 'browR'), bw], [S.idx('chin'), jw]]);
}
for (const v of B.idx) out.idx.push(v);

const sh = V(SH), el = V(EL), wr = V(WR), d1 = el.clone().sub(sh).normalize(), d2 = wr.clone().sub(el).normalize(), bis = d1.clone().add(d2).normalize();
for (const [s, sg] of [['L', 1], ['R', -1]]) {
  const base = out.n, bu = S.idx('upper' + s), bl = S.idx('lower' + s), bf = S.idx('fist' + s);
  for (let i = 0; i < A.n; i++) {
    const p = V(get(A.pos, i)), n = get(A.nor, i);
    const e = p.clone().sub(el).dot(bis), w = p.clone().sub(wr).dot(d2);
    const lo = smooth(-0.075, 0.075, e), fi = smooth(-0.05, 0.05, w);
    out.vert([p.x * sg, p.y, p.z], [n[0] * sg, n[1], n[2]], [1 - (1 - A.ao[i]) * 1.8, 0, 0.5 + (A.curv[i] - 0.25) * 0.8, 0], [[bu, 1 - lo], [bl, lo * (1 - fi)], [bf, lo * fi]]);
  }
  for (let t = 0; t < A.idx.length; t += 3) {
    const [a, b, c] = [A.idx[t] + base, A.idx[t + 1] + base, A.idx[t + 2] + base];
    if (sg > 0) out.idx.push(a, b, c); else out.idx.push(a, c, b);
  }
}
out.write('geodude', S, t0);
