// Golem's build: a shell of fitted stone plates, a sculpted head with a hinged jaw, and clawed limbs.
import * as THREE from 'three';
import { rng } from '../../src/core.js';
import { spread } from '../../src/hd/creatures/families/onix.js';
import { V, A3, through, poly, ell, cone, tube, half, group, add, sub, cut, mir, inflate, meshShells } from './onix-csg.mjs';
import { Pack } from './onix-bin.mjs';
import { mix, dir, SOFT, handSpace, eyeSpace, emit, SIDES, limbWeights, bounds, claw } from './golem-lib.mjs';

// ---------- shell ----------
/** Voronoi cell of seed i on the unit sphere, as a loop of directions. */
function cell(seeds, i) {
  const s = seeds[i];
  const X = new THREE.Vector3().crossVectors(s, Math.abs(s.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize(), Y = new THREE.Vector3().crossVectors(s, X);
  let P = [[-3, -3], [3, -3], [3, 3], [-3, 3]];
  seeds.forEach((o, j) => {
    if (j === i || o.dot(s) < -0.3) return;
    const n = s.clone().sub(o), a = n.dot(X), b = n.dot(Y), c = n.dot(s);
    const Q = [];
    for (let k = 0; k < P.length; k++) {
      const p = P[k], q = P[(k + 1) % P.length], dp = a * p[0] + b * p[1] + c, dq = a * q[0] + b * q[1] + c;
      if (dp >= 0) Q.push(p);
      if ((dp >= 0) !== (dq >= 0)) { const t = dp / (dp - dq); Q.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    P = Q;
  });
  return P.map(([x, y]) => s.clone().addScaledVector(X, x).addScaledVector(Y, y).normalize());
}

/** One raised, beveled plate over a spherical cell. */
function plate(loop, s, place, { lift, gap, bevel, dome }) {
  const pos = [], nor = [], idx = [], ao = [], edge = [];
  // subdivide edges and clip the corners
  const ring = [];
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length], n = Math.max(1, Math.round(a.angleTo(b) / 0.3));
    for (let k = 0; k <= n; k++) ring.push(a.clone().lerp(b, 0.1 + (0.8 * k) / n).normalize());
  }
  const N = ring.length;
  // rings from the buried foot up over the bevel to the crown: [inset, height, ao, edge, tilt]
  const R = [[gap * 0.4, -0.07, 0.45, 0, 1.6], [gap + bevel * 0.1, -0.016, 0.75, 0.3, 1.2], [gap + bevel * 0.6, -0.001, 1, 1, 0.5], [gap + bevel + 0.06, 0.008, 1, 0, 0.08]];
  const inset = (d, g) => { const ang = d.angleTo(s); return d.clone().lerp(s, Math.min(0.85, g / ang)).normalize(); };
  const crown = place(s, 0).n;
  for (const [g, h, o, e, tilt] of R) for (const d0 of ring) {
    const d = inset(d0, g), { p, n } = place(d, lift + h);
    const out = d.clone().addScaledVector(s, -d.dot(s)).normalize();
    const nn = crown.clone().lerp(n, dome).normalize().addScaledVector(out, tilt).normalize();
    pos.push(p.x, p.y, p.z); nor.push(nn.x, nn.y, nn.z); ao.push(o); edge.push(e);
  }
  for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < N; i++) {
    const a = r * N + i, b = r * N + ((i + 1) % N);
    idx.push(a, b, b + N, a, b + N, a + N);
  }
  const c = place(s, lift + 0.02), ci = ao.length;
  pos.push(c.p.x, c.p.y, c.p.z); nor.push(c.n.x, c.n.y, c.n.z); ao.push(1); edge.push(0);
  for (let i = 0; i < N; i++) idx.push((R.length - 1) * N + i, (R.length - 1) * N + ((i + 1) % N), ci);
  return { pos, nor, idx, ao, edge, n: ao.length };
}

function shell(out, K, bone) {
  const C = V(K.C), R = V(K.R), Q = rng(76);
  const place = (d, h) => {
    const p = new THREE.Vector3(d.x * R.x, d.y * R.y, d.z * R.z), n = new THREE.Vector3(d.x / R.x, d.y / R.y, d.z / R.z).normalize();
    return { p: p.add(C).addScaledVector(n, h), n };
  };
  const w = [[bone, 1]];
  // dark core showing through the seams
  const g = new THREE.SphereGeometry(1, 24, 14), P = g.attributes.position, core = { pos: [], nor: [], idx: Array.from(g.index.array), n: P.count };
  for (let i = 0; i < P.count; i++) { const { p, n } = place(new THREE.Vector3().fromBufferAttribute(P, i), -0.035); core.pos.push(p.x, p.y, p.z); core.nor.push(n.x, n.y, n.z); }
  emit(out, core, () => [[0.5, 0, 0.5, 0.5], w, [1, 1, 1, 0]]);

  // A symmetric front around the head, then an even scatter over the rest.
  const seeds = [[0, 1, -0.1], [0, 0.68, 0.73], [0, -0.1, 1], [0, -0.8, 0.6]].map((d) => V(d).normalize());
  for (const d of [[0.72, 0.62, 0.3], [0.75, -0.05, 0.66], [0.75, -0.6, 0.25], [0.95, 0.2, -0.3]]) for (const sg of [1, -1]) seeds.push(V([d[0] * sg, d[1], d[2]]).normalize());
  const nf = seeds.length;
  for (const d of spread(22, 8, 0.1)) if (seeds.every((o) => o.angleTo(d) > 0.62)) seeds.push(d);
  // relax the scattered seeds
  const probe = spread(600, 3, 0);
  for (let it = 0; it < 6; it++) {
    const acc = seeds.map(() => new THREE.Vector3());
    for (const p of probe) { let bi = 0, bd = -2; seeds.forEach((s, i) => { const d = s.dot(p); if (d > bd) { bd = d; bi = i; } }); acc[bi].add(p); }
    for (let i = nf; i < seeds.length; i++) if (acc[i].lengthSq() > 0) seeds[i].copy(acc[i].normalize());
  }
  seeds.forEach((s, i) => {
    const m = plate(cell(seeds, i), s, place, { lift: 0.004 + Q() * 0.016, gap: 0.04, bevel: 0.08, dome: 0.5 });
    const tint = 0.1 + Q() * 0.85;
    emit(out, m, (k) => [[m.ao[k], 0, 0.5 + m.edge[k] * 0.3, tint], w]);
  });
}

// ---------- head ----------
function headShells(K) {
  const { EYE_L, EN, ES, QUAD, lipY, HINGE } = K;
  const { E, T } = eyeSpace(EYE_L, EN, ES, QUAD);
  const lipN = [0, -1, lipY(1) - lipY(0)];
  const LIP = half([0, lipY(0), 0], lipN), LIPUP = half([0, lipY(0) + 0.002, 0], [0, 1, -lipN[2]]);
  const tilt = [0, -0.1, 1];

  // upper skull: rounded cranium running into a broad, blunt snout
  const upper = group(
    add(ell([0, 0.045, -0.02], [0.148, 0.115, 0.135])),
    add(ell([0, 0.0, 0.09], [0.125, 0.08, 0.13], tilt), 0.06),
    add(ell([0, -0.04, 0.17], [0.1, 0.055, 0.08], tilt), 0.05),
    add(mir(ell([0.095, -0.02, 0.0], [0.06, 0.07, 0.09])), 0.04),
    cut(LIP, 0.012),
  );
  const eyePad = group(add(ell(E(0, 0.1, -0.06), [0.08, 0.06, 0.07], EN)), cut(half(E(0, 0, 0), EN), 0.015));
  const eyeCut = group(add(ell(E(0.1, 0.2, 0.04), [0.068, 0.045, 0.07], EN)), cut(half(E(0, 0, 0), [-EN[0], -EN[1], -EN[2]]), 0.006));
  const under = through(T(-2, 0.15, 0), T(2, 0.15, 0), T(0, 0.4, 0.1), T(0, 0.8, -0.05));
  // the brow ridge sweeps from the snout back over the eye
  const brow = group(
    add(tube([[0.04, -0.005, 0.2], T(-1.3, 0.5, -0.012), T(0, 0.6, 0.0), T(0.9, 0.55, -0.02), [0.08, 0.09, -0.08]], [0.02, 0.026, 0.03, 0.028, 0.03])),
    add(tube([T(-1.0, 1.1, -0.04), T(0.2, 1.2, -0.04), T(1.2, 1.0, -0.04)], [0.03, 0.035, 0.03]), 0.03),
    cut(poly([under], 0), 0.01),
  );
  const neck = cone([0, 0.0, -0.06], [0, -0.02, -0.25], 0.115, 0.125);
  const palate = ell([0, lipY(0.1) - 0.005, 0.1], [0.09, 0.035, 0.115], tilt);
  const skull = group(add(upper), add(mir(eyePad), 0.03), sub(mir(eyeCut), 0.03), add(mir(brow), 0.018), add(neck, 0.04), sub(palate, 0.008));

  const jawBody = group(
    add(ell([0, -0.06, 0.09], [0.11, 0.068, 0.13], tilt)),
    add(ell([0, -0.075, 0.155], [0.085, 0.052, 0.075], tilt), 0.04),
    add(ell([0, -0.06, 0.0], [0.115, 0.07, 0.08]), 0.04),
    cut(LIPUP, 0.01),
    add(cone([-0.07, HINGE[1] - 0.01, HINGE[2]], [0.07, HINGE[1] - 0.01, HINGE[2]], 0.04), 0.015),
  );
  const trough = ell([0, lipY(0.1) + 0.005, 0.1], [0.082, 0.035, 0.105], tilt);
  const tongue = ell([0, lipY(0.09) - 0.028, 0.09], [0.055, 0.015, 0.07], tilt);
  const jaw = group(add(jawBody), sub(trough, 0.006), add(tongue, 0.01));
  return [
    { root: skull, h: 0.003, reach: 0.08, lo: [-0.22, -0.2, -0.42], hi: [0.22, 0.22, 0.3], tris: 3000, ...SOFT, paint: [inflate(palate, 0.006)] },
    { root: jaw, h: 0.003, reach: 0.06, lo: [-0.16, -0.18, -0.12], hi: [0.16, 0.02, 0.28], tris: 1100, ...SOFT, paint: [inflate(trough, 0.006)] },
  ];
}

export async function bakeGolem(mod, draft) {
  const t0 = Date.now(), S = mod.rig(), K = mod.def.bake;
  const { SH, EL, WR, HIP, KNEE, ANK, HEAD } = K;
  const claws = [];

  // ---------- arm ----------
  const H = handSpace(WR, K.HAND, [-1, 0, 0]), at = H.at;
  const armParts = [
    add(cone(mix(SH, EL, -0.6), EL, 0.09, 0.08)),
    add(ell(mix(SH, EL, 0.6), [0.095, 0.095, 0.11], dir(SH, EL)), 0.03),
    add(ell(EL, 0.082), 0.03),
    add(cone(EL, WR, 0.088, 0.07), 0.03),
    add(ell(mix(EL, WR, 0.4), [0.1, 0.1, 0.1], dir(EL, WR)), 0.03),
    add(ell(at(0.05, 0, 0), [0.075, 0.05, 0.065], A3(H.L), A3(H.P)), 0.03),
  ];
  for (const [t, sp, L] of [[0.045, 0.055, 0.06], [0, 0.005, 0.07], [-0.045, -0.05, 0.06]]) {
    const a = at(0.07, 0, t * 0.8), b = at(0.08 + L, 0.01, t + sp);
    armParts.push(add(cone(a, b, 0.04, 0.033), 0.02));
    claws.push({ bone: 'fist', m: claw(at(0.08 + L, 0.012, t + sp), at(0.08 + L + 0.075, 0.045, t + sp * 1.5), 0.03, A3(H.P.clone().multiplyScalar(-0.012))) });
  }

  // ---------- leg ----------
  const [ax, , az] = ANK;
  const legParts = [
    add(cone(mix(HIP, KNEE, -0.8), KNEE, 0.13, 0.125)),
    add(ell(mix(HIP, KNEE, 0.6), [0.15, 0.145, 0.16], dir(HIP, KNEE)), 0.04),
    add(ell(KNEE, 0.125), 0.03),
    add(cone(KNEE, ANK, 0.12, 0.11), 0.03),
    add(ell([ax, 0.065, az + 0.05], [0.135, 0.078, 0.155]), 0.04),
  ];
  for (const a of [-0.75, -0.25, 0.25, 0.75]) {
    const dx = Math.sin(a), dz = Math.cos(a), c = (r, y) => [ax + dx * r, y, az + 0.04 + dz * r];
    legParts.push(add(cone(c(0.06, 0.06), c(0.15, 0.048), 0.055, 0.043), 0.02));
    claws.push({ bone: 'paw', m: claw(c(0.16, 0.048), c(0.25, 0.008), 0.036, [0, 0.015, 0]) });
  }
  claws.push({ bone: 'paw', m: claw([ax, 0.05, az - 0.07], [ax, 0.01, az - 0.16], 0.03, [0, 0.012, 0]) });
  const leg = group(...legParts, cut(half([0, 0.004, 0], [0, -1, 0]), 0.01));

  const [SK, JW, A, L] = await meshShells([
    ...headShells(HEAD),
    { root: group(...armParts), h: 0.0045, reach: 0.1, ...bounds([mix(SH, EL, -0.6), EL, WR, at(0.17, 0, 0.1), at(0.17, 0, -0.1)], 0.15), tris: 1600, ...SOFT },
    { root: leg, h: 0.0055, reach: 0.12, ...bounds([mix(HIP, KNEE, -0.8), KNEE, [ax, 0.05, az + 0.1]], 0.22), tris: 1300, ...SOFT },
  ], { draft });

  const out = new Pack(), hips = S.idx('hips'), sk = S.idx('skull'), mw = S.idx('maw');
  shell(out, K, hips);

  const HM = new THREE.Matrix4().makeScale(HEAD.HK, HEAD.HK, HEAD.HK).setPosition(...HEAD.HC);
  const hide = (M, i, face = 0, mouth = 1) => [[1 - (1 - M.ao[i]) * 1.3, face, 0.5 + (M.curv[i] - 0.2) * 0.6, 0.5], [0, mouth, 1, 1]];
  for (const [M, b, face] of [[SK, sk, 1], [JW, mw, 0]]) emit(out, M, (i) => { const [aux, pt] = hide(M, i, face, 0.5 + M.paint[0][i] / 0.02); return [aux, [[b, 1]], pt]; }, 1, HM);

  // webbing inside the cheeks hides the gap behind the hinge
  const web = { pos: [], nor: [], idx: [], w: [] }, U = 6, Vn = 4;
  for (const sg of [1, -1]) {
    const base = web.w.length;
    for (let i = 0; i <= U; i++) for (let j = 0; j <= Vn; j++) {
      const u = i / U, v = j / Vn, z = HEAD.HINGE[2] + u * (0.13 - 0.05 * Math.sin(v * Math.PI));
      web.pos.push((0.07 + 0.015 * Math.sin(u * 2.2)) * sg, HEAD.lipY(z) + 0.02 - v * 0.04, z); web.nor.push(sg, 0, 0); web.w.push(v);
    }
    for (let i = 0; i < U; i++) for (let j = 0; j < Vn; j++) {
      const a = base + i * (Vn + 1) + j, b = a + Vn + 1;
      web.idx.push(a, b, a + 1, b, b + 1, a + 1, a, a + 1, b, b, a + 1, b + 1);
    }
  }
  web.n = web.w.length;
  emit(out, web, (i) => [[0.6, 0, 0.5, 0.5], [[sk, 1 - web.w[i]], [mw, web.w[i]]], [0, 0, 1, 1]], 1, HM);

  const clawOut = (m, b, sg, M) => emit(out, m, (i) => [[0.8 + 0.2 * m.s[i], 0, 0.5, m.s[i]], [[b, 1]], [0, 1, 0, 1]], sg, M);
  for (const [s, sg] of SIDES) {
    clawOut(claw([0.05, HEAD.lipY(0.175) - 0.012, 0.175], [0.05, HEAD.lipY(0.175) + 0.04, 0.18], 0.016, [0, 0, 0.004]), mw, sg, HM);
    const WA = limbWeights(S, ['upper', 'lower', 'fist'], s, [SH, EL, WR], { e: 0.07, w: 0.04 });
    emit(out, A, (i, p) => { const [aux, pt] = hide(A, i); return [aux, WA(p), pt]; }, sg);
    const WL = limbWeights(S, ['thigh', 'calf', 'paw'], s, [HIP, KNEE, ANK], { e: 0.07, w: 0.05, axis: [0, -1, 0.4] });
    emit(out, L, (i, p) => { const [aux, pt] = hide(L, i); return [aux, WL(p), pt]; }, sg);
    for (const c of claws) clawOut(c.m, S.idx(c.bone + s), sg);
  }
  out.write('golem', S, t0);
}
