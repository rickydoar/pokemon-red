// Graveler's sculpt: craggy body, crowned face, two pairs of arms and stubby feet.
import { smooth } from '../../src/core.js';
import { V, A3, through, poly, ell, cone, tube, box, half, group, add, sub, cut, mir, meshShells } from './onix-csg.mjs';
import { Pack } from './onix-bin.mjs';
import { mix, dir, SOFT, facets, stone, handSpace, eyeSpace, emit, SIDES, limbWeights, bounds } from './golem-lib.mjs';

export async function bakeGraveler(mod, draft) {
  const t0 = Date.now(), S = mod.rig(), K = mod.def.bake;
  const { C, R, SH, EL, WR, SH2, EL2, WR2, HIP, KNEE, ANK, EYE, EYE_N, EYE_S, EYE_Q, MW, MR, mouthY } = K;
  const { E, T } = eyeSpace(EYE, EYE_N, EYE_S, EYE_Q);
  const onCore = (d, k) => { const D = V(d).normalize(); return [C[0] + D.x * R[0] * k, C[1] + D.y * R[1] * k, C[2] + D.z * R[2] * k]; };

  // ---------- body ----------
  const core = group(
    add(ell(C, R.map((v) => v * 1.06))),
    add(ell([0, 0.35, 0.0], [0.42, 0.27, 0.36]), 0.08),
    cut(poly(facets(C, R, [
      [0.1, 1, -0.1, 1.0], [-0.6, 0.8, -0.1, 0.98], [0.65, 0.76, -0.05, 0.98], [0.05, 0.68, -0.75, 0.98], [-0.68, 0.45, -0.6, 0.98], [0.68, 0.45, -0.6, 0.98],
      [1, 0.0, -0.1, 1.02], [-1, 0.05, -0.1, 1.02], [0.4, -0.05, -1, 0.98], [-0.45, -0.1, -1, 0.98], [0.0, -0.68, -0.75, 1.0],
      [0.75, -0.62, -0.3, 1.04], [-0.75, -0.6, -0.35, 1.04], [0.8, -0.6, 0.4, 1.06], [-0.8, -0.62, 0.4, 1.06], [0.05, -1, 0.0, 0.98],
      [0.82, 0.45, 0.45, 1.02], [-0.82, 0.48, 0.42, 1.02],
    ]), 0.05), 0.04),
  );
  const rock = (c, r, seed, o = {}) => stone(c, r, seed, { n: 9, depth: 0.17, soft: 0.03, vary: 0.08, ...o });
  const crags = [
    [[0.35, 0.95, -0.1], [0.17, 0.14, 0.17], 0.8], [[-0.4, 0.92, -0.15], [0.17, 0.14, 0.16], 0.8], [[0.0, 0.8, -0.6], [0.2, 0.16, 0.18], 0.76],
    [[0.75, 0.65, -0.3], [0.17, 0.15, 0.16], 0.8], [[-0.75, 0.62, -0.35], [0.17, 0.15, 0.16], 0.8],
    [[0.7, 0.2, -0.7], [0.19, 0.17, 0.17], 0.78], [[-0.7, 0.15, -0.72], [0.19, 0.17, 0.17], 0.78], [[0.05, 0.15, -1], [0.2, 0.17, 0.16], 0.8],
    [[0.35, -0.45, -0.85], [0.18, 0.15, 0.16], 0.8], [[-0.4, -0.45, -0.85], [0.18, 0.15, 0.16], 0.8],
    [[1, -0.1, -0.25], [0.15, 0.16, 0.16], 0.84], [[-1, -0.15, -0.3], [0.15, 0.16, 0.16], 0.84],
    [[0.85, -0.5, -0.3], [0.15, 0.13, 0.15], 0.84], [[-0.85, -0.5, -0.35], [0.15, 0.13, 0.15], 0.84],
    [[0.62, 0.72, 0.35], [0.13, 0.11, 0.13], 0.86], [[-0.6, 0.74, 0.33], [0.13, 0.11, 0.13], 0.86],
    [[0.95, 0.15, 0.4], [0.11, 0.12, 0.11], 0.9], [[-0.95, 0.12, 0.4], [0.11, 0.12, 0.11], 0.9],
  ].map(([d, r, k], i) => add(rock(onCore(d, k), r, 3 + i * 7), 0.025));
  const pebbles = [[0.15, 0.5, -0.85], [-0.35, 0.5, -0.8], [0.92, 0.35, 0.0], [-0.92, 0.35, 0.05], [0.0, -0.25, -1], [0.05, 1, 0.15], [0.78, 0.45, 0.5], [-0.8, 0.42, 0.5]]
    .map((d, i) => add(rock(onCore(d, i < 6 ? 1.07 : 1.02), [0.06, 0.05, 0.06], 50 + i * 3, { n: 7, soft: 0.02 }), 0.015));

  // ---------- face ----------
  // A raised mask whose forehead fans out into blunt, blocky ridges.
  const mask = group(add(ell([0, 0.58, 0.21], [0.26, 0.2, 0.17])), add(ell([0, 0.44, 0.23], [0.22, 0.12, 0.15]), 0.05));
  const ridge = (a, b, w) => {
    const d = dir(a, b), L = V(d).length() / 2;
    return add(group(add(box(mix(a, b, 0.5), [w, 0.05, L], 0.028, d, [a[0] * 2, 0.6, 1])), add(ell(a, [w * 1.3, 0.06, L * 0.8], d, [a[0] * 2, 0.6, 1]), 0.03)), 0.025);
  };
  const crown = group(
    ridge([0, 0.67, 0.315], [0, 0.8, 0.23], 0.05),
    add(mir(ridge([0.1, 0.67, 0.295], [0.15, 0.78, 0.21], 0.046)), 0.03),
    add(mir(ridge([0.18, 0.64, 0.255], [0.26, 0.71, 0.19], 0.042)), 0.03),
    add(mir(ridge([0.22, 0.55, 0.24], [0.3, 0.58, 0.19], 0.038)), 0.03),
  );
  const eyePad = group(add(ell(E(0, 0.1, -0.1), [0.13, 0.1, 0.12], EYE_N)), cut(half(E(0, 0, 0), EYE_N), 0.03));
  const eyeCut = group(add(ell(E(0.05, 0.1, 0.08), [0.13, 0.1, 0.13], EYE_N)), cut(half(E(0, 0, 0), [-EYE_N[0], -EYE_N[1], -EYE_N[2]]), 0.01));
  const browIn = T(0, 0.6, -0.05);
  const browUnder = through(T(-2, 0.12, 0), T(2, 0.12, 0), T(0, 0.3, 0.1), browIn);
  const brow = group(
    add(tube([T(-1.5, 0.7, -0.06), T(-1.0, 0.6, -0.005), T(0, 0.62, 0.0), T(0.95, 0.6, -0.012), T(1.6, 0.45, -0.1)], [0.035, 0.045, 0.048, 0.046, 0.04])),
    add(tube([T(-1.0, 1.2, -0.07), T(0.1, 1.25, -0.068), T(1.05, 1.15, -0.09)], [0.05, 0.055, 0.05]), 0.04),
    cut(poly([browUnder], 0), 0.02),
  );
  const mpt = (t, dy, r) => { const a = (t * MW) / MR; return [Math.sin(a) * r, mouthY(Math.abs(t)) + dy, Math.cos(a) * r]; };
  const ts = [-1.25, -1.0, -0.7, -0.35, 0, 0.35, 0.7, 1.0, 1.25];
  const lipR = (t) => 0.343 - 0.03 * smooth(0.9, 1.25, Math.abs(t));
  const lip = tube(ts.map((t) => mpt(t, 0.045, lipR(t))), ts.map((t) => 0.04 - 0.01 * t * t), { sub: 3 });
  const chin = group(add(tube(ts.map((t) => mpt(t, -0.07 + 0.015 * t * t, lipR(t) - 0.01)), ts.map(() => 0.042), { sub: 3 })), add(ell([0, 0.36, 0.28], [0.14, 0.06, 0.1]), 0.03));
  const recess = ell([0, 0.43, 0.41], [0.16, 0.05, 0.06]);

  const body = group(add(core), ...crags, ...pebbles,
    add(mask, 0.02), add(crown, 0.02),
    add(mir(eyePad), 0.04), sub(mir(eyeCut), 0.04),
    sub(recess, 0.04), add(chin, 0.03), add(lip, 0.035),
    add(mir(brow), 0.016));

  // ---------- hands ----------
  const blocky = (H, a, b, r, k = 0.012) => {
    const d = dir(a, b), L = V(d).length() / 2;
    return add(box(mix(a, b, 0.5), [r * H.k, r * 0.9 * H.k, L + r * H.k * 0.6], r * H.k * 0.7, d, A3(H.P)), k);
  };
  const palm = (H, l, hl, hp, ht) => add(box(H.at(l, 0, 0), [ht * H.k, hp * H.k, hl * H.k], hp * 0.8 * H.k, A3(H.L), A3(H.P)), 0.04);

  // ---------- upper arm ----------
  const H = handSpace(WR, K.HAND, [-1, 0.6, 0]), at = H.at;
  const finger = (t, sp, L, r) => {
    const a = at(0.1, 0, t), b = at(0.1 + L * 0.55, 0.012, t + sp * 0.6), c = at(0.1 + L, 0.05, t + sp);
    return [blocky(H, a, b, r, 0.02), blocky(H, b, c, r * 0.95, 0.01)];
  };
  const hand = [
    palm(H, 0.065, 0.065, 0.048, 0.09),
    ...finger(0.055, 0.03, 0.1, 0.031), ...finger(0, 0, 0.11, 0.032), ...finger(-0.055, -0.03, 0.095, 0.03),
    add(cone(at(0.03, 0.01, 0.06), at(0.07, 0.03, 0.13), 0.042 * H.k, 0.032 * H.k), 0.025),
    blocky(H, at(0.07, 0.03, 0.13), at(0.11, 0.055, 0.15), 0.03, 0.01),
  ];
  const ua = dir(SH, EL), fa = dir(EL, WR);
  const arm = group(
    add(cone(mix(SH, EL, -0.5), EL, 0.095, 0.082)),
    add(ell(mix(SH, EL, 0.55, [0, 0.02, 0.01]), [0.098, 0.098, 0.13], ua), 0.035),
    add(rock(mix(SH, EL, 0.5, [0, 0.07, 0]), [0.07, 0.05, 0.07], 7, { n: 8, soft: 0.02 }), 0.02),
    add(ell(EL, 0.085), 0.03),
    add(rock(mix(EL, WR, -0.05, [0.05, 0.03, -0.04]), 0.06, 9, { n: 8, soft: 0.02 }), 0.02),
    add(cone(EL, mix(EL, WR, 1.05), 0.085, 0.095), 0.03),
    add(ell(mix(EL, WR, 0.5), [0.108, 0.108, 0.12], fa), 0.04),
    add(rock(mix(EL, WR, 0.5, [0.075, 0.05, -0.02]), [0.06, 0.06, 0.07], 13, { n: 8, soft: 0.02 }), 0.02),
    ...hand,
  );

  // ---------- lower arm ----------
  const H2 = handSpace(WR2, K.HAND2, [0, 1, 0]), b2 = H2.at;
  const f2 = (t, L) => blocky(H2, b2(0.07, 0, t), b2(0.07 + L, 0.02, t * 1.12), 0.031, 0.012);
  const arm2 = group(
    add(cone(mix(SH2, EL2, -0.6), EL2, 0.09, 0.085)),
    add(ell(EL2, 0.09), 0.03),
    add(cone(EL2, WR2, 0.088, 0.08), 0.03),
    add(ell(mix(EL2, WR2, 0.5), [0.1, 0.1, 0.11], dir(EL2, WR2)), 0.03),
    palm(H2, 0.04, 0.06, 0.05, 0.095),
    f2(0.064, 0.07), f2(0, 0.085), f2(-0.064, 0.07),
    blocky(H2, b2(0.0, 0, 0.07), b2(0.07, 0.02, 0.11), 0.03, 0.015),
  );

  // ---------- leg ----------
  const [ax, , az] = ANK;
  const toe = (dx) => add(box([ax + dx, 0.035, az + 0.13 - Math.abs(dx) * 0.3], [0.034, 0.036, 0.05], 0.02), 0.012);
  const leg = group(
    add(cone(mix(HIP, KNEE, -0.8), KNEE, 0.12, 0.11)),
    add(cone(KNEE, ANK, 0.11, 0.105), 0.03),
    add(ell([ax, 0.06, az + 0.03], [0.125, 0.07, 0.14]), 0.03),
    toe(-0.075), toe(0), toe(0.075),
    cut(half([0, 0.004, 0], [0, -1, 0]), 0.01),
  );

  const [B, A, A2, L] = await meshShells([
    { root: body, h: 0.0055, reach: 0.18, lo: [-0.65, 0.0, -0.6], hi: [0.65, 1.08, 0.52], tris: 7800, ...SOFT, paint: [mir(brow)] },
    { root: arm, h: 0.005, reach: 0.1, ...bounds([mix(SH, EL, -0.5), EL, WR, at(0.25, 0.05, 0), at(0.1, 0, 0.16)], 0.16), tris: 2300, ...SOFT },
    { root: arm2, h: 0.005, reach: 0.1, ...bounds([mix(SH2, EL2, -0.6), EL2, WR2, b2(0.17, 0, 0), b2(0.06, 0, 0.13)], 0.14), tris: 1100, ...SOFT },
    { root: leg, h: 0.006, reach: 0.1, ...bounds([mix(HIP, KNEE, -0.8), [ax, 0.05, az + 0.1]], 0.17), tris: 700, ...SOFT },
  ], { draft });

  const out = new Pack(), hips = S.idx('hips');
  emit(out, B, (i, p) => {
    const bw = 1 - smooth(-0.005, 0.05, B.paint[0][i]);
    const t = (Math.abs(Math.atan2(p.x, p.z)) * MR) / MW, below = mouthY(Math.min(t, 1.3)) - p.y;
    const jw = smooth(0.0, 0.05, below) * (1 - smooth(0.1, 0.16, below)) * (1 - smooth(0.9, 1.6, t)) * smooth(0.1, 0.25, p.z) * (1 - bw);
    return [[1 - (1 - B.ao[i]) * 2.0, 1, 0.5 + (B.curv[i] - 0.15) * 1.0, 0], [[hips, 1 - bw - jw], [S.idx(p.x > 0 ? 'browL' : 'browR'), bw], [S.idx('chin'), jw]]];
  });
  const limbs = (M, names, pts, o) => {
    for (const [s, sg] of SIDES) {
      const W = limbWeights(S, names, s, pts, o);
      emit(out, M, (i, p) => [[1 - (1 - M.ao[i]) * 1.8, 0, 0.5 + (M.curv[i] - 0.25) * 0.8, 0], W(p)], sg);
    }
  };
  limbs(A, ['upper', 'lower', 'fist'], [SH, EL, WR], { e: 0.08, w: 0.05, axis: K.HAND.L });
  limbs(A2, ['upper2', 'lower2', 'fist2'], [SH2, EL2, WR2], { e: 0.07, w: 0.05 });
  limbs(L, ['thigh', 'calf', 'paw'], [HIP, KNEE, ANK], { e: 0.05, w: 0.04, axis: [0, -1, 0.3] });
  out.write('graveler', S, t0);
}
