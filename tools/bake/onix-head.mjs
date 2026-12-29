// Onix's head, sculpted as one continuous stone in head-local space (+Z forward, +X left).
import * as THREE from 'three';
import { V, A3, plane, through, both, grow, poly, ell, cone, group, add, sub, cut, mir, inflate, flip } from './onix-csg.mjs';

const P = (x, y, z, nx, ny, nz) => plane([x, y, z], [nx, ny, nz]);
const solid = (list, r) => poly(both(list), r);
const off = ([n, d], g) => [n, d + g];

export function headShells(K) {
  const { EYE_L, EN, ES, QUAD, lipY, HINGE } = K;
  const N = V(EN).normalize(), R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize(), U = new THREE.Vector3().crossVectors(N, R);
  const E = (x, y, z = 0) => A3(V(EYE_L).addScaledVector(R, x * ES).addScaledVector(U, y * ES).addScaledVector(N, z));
  const [it, ot, ob, ib] = QUAD;
  const sl = (ot[1] - it[1]) / (ot[0] - it[0]), bl = (ob[1] - ib[1]) / (ob[0] - ib[0]);
  const T = (x, dy = 0, z = 0) => E(x, it[1] + (x - it[0]) * sl + dy, z);
  const B = (x, dy = 0, z = 0) => E(x, ib[1] + (x - ib[0]) * bl + dy, z);
  const lipN = [0, -1, lipY(1) - lipY(0)];
  const LIP = plane([0, lipY(0), 0], lipN);
  const EYE = plane(EYE_L, EN);
  const r = 0.013;

  // ---------- cranium ----------
  const DOME = [
    P(0, 0.155, -0.03, 0, 1, 0.08),
    P(0.1, 0.135, -0.03, 0.55, 1, 0.08),
    P(0.162, 0.085, -0.03, 1, 0.65, 0.08),
    P(0.19, 0.03, -0.01, 1, 0.2, 0.3),
    P(0.188, 0.0, -0.06, 1, 0.05, -0.3),
    P(0.186, -0.03, -0.02, 1, -0.35, 0.1),
    P(0.176, -0.065, -0.03, 1, -1.1, 0.15),
    P(0, 0.125, -0.125, 0, 1, -0.85),
    P(0, 0.03, -0.175, 0, 0.1, -1),
    P(0, -0.08, -0.13, 0, -0.8, -1),
    P(0.125, 0.085, -0.115, 0.8, 0.6, -0.8),
    P(0.145, 0.0, -0.12, 1, -0.1, -0.9),
    P(0.12, -0.075, -0.1, 0.8, -0.8, -0.7),
    P(0.148, 0.09, 0.065, 0.8, 0.75, 0.7),
    P(0.176, 0.01, 0.08, 1, 0.1, 0.8),
    P(0, 0.135, 0.085, 0, 1, 0.6),
  ];
  const IN = [0.04, 0.02, -0.02], UP = [0.05, 0.3, -0.05];
  const bw = 0.02;
  // Underside of the brow, the brow's front face and the forehead that leans back from it.
  const under = through(T(-2, 0.08, 0), T(2, 0.08, 0), T(0, 0.4, 0.1), UP);
  const browF = off(EYE, bw);
  const fore = through(T(-1, 0.6, bw), T(1, 0.6, bw), [0.04, 0.152, 0.06], IN);
  const cranium = solid([...DOME, fore, browF, LIP, P(0.15, -0.1, 0.0, 0.5, -1, 0.2)], r);
  // Heavy brow bar standing proud of the forehead.
  const bIn = T(0, 0.4, 0.0), bo = 0.036;
  // point on the forehead plane above the brow
  const onFore = (x, dy, g) => { const p = V(T(x, dy, 0)), n = V(fore[0]); return A3(p.addScaledVector(n, fore[1] + g - n.dot(p))); };
  const bar = poly([under, off(EYE, bo), flip(EYE, 0.05), ...grow(both(DOME), 0.004),
    through(T(-1, 0.6, bo), T(1, 0.6, bo), onFore(0, 1.25, -0.012), bIn),
    through(T(1.05, 0, bo), T(1.0, 1, bo), T(2.0, 0.5, -0.01), bIn),
    through(T(-1.15, 0, bo), T(-1.05, 1, bo), T(-1.7, 0.5, -0.03), bIn)], 0.012);
  // Socket: everything in front of the eye plane below the brow line, fading out past the temple.
  const sIn = E(0, -0.3, 0.05);
  const sock = poly([flip(EYE), flip(under), P(-0.05, 0, 0, -1, 0, 0), off(EYE, 0.3), P(0, -0.4, 0, 0, -1, 0),
    through(E(1.35, 0.6, 0), E(1.3, -0.5, 0), E(3.2, 0, 0.05), sIn)], 0.006);

  // ---------- snout ----------
  const nIn = [0.03, -0.11, 0.1];
  const cheek = through(B(-1, -0.1, 0), B(1, -0.1, 0), [0.09, -0.072, 0.2], nIn);
  const SIDE = [
    P(0.145, -0.11, 0.12, 1, 0.05, 0.25),
    P(0.11, -0.11, 0.198, 0.8, 0.1, 1),
    P(0, -0.11, 0.238, 0, 0.2, 1),
    P(0.15, -0.11, 0.0, 1, 0, 0),
  ];
  const snout = solid([cheek, ...SIDE,
    P(0.132, -0.068, 0.15, 1, 1.1, 0.3),
    P(0.1, -0.082, 0.21, 0.7, 1, 1),
    P(0, -0.088, 0.238, 0, 1, 1.2),
    LIP, P(0, 0, -0.1, 0, 0, -1), P(0, -0.08, -0.1, 0, -0.8, -1)], r);

  // ---------- keel ----------
  const kA = [0, 0.045, 0.178], kB = [0, -0.085, 0.266];
  const kIn = [0, -0.1, 0.12];
  const crest = through(kA, kB, [0.1, kA[1], kA[2]], kIn);
  const kSide = through([0.01, kA[1], kA[2]], [0.018, kB[1], kB[2]], [0.055, -0.08, 0.19], kIn);
  const keel = solid([kSide, crest, P(0, -0.12, 0.26, 0, 0.1, 1), P(0, -0.093, 0.258, 0, 0.7, 1),
    off(LIP, 0.01), P(0, 0.05, 0.11, 0, 0.5, -1), P(0.075, 0, 0.15, 1, 0, 0.3),
    P(0.0, lipY(0.25) - 0.012, 0.25, 0.45, -1, 0)], 0.011);

  // ---------- horn ----------
  // A tall blade with a flat front and a stepped collar at its foot.
  const blade = (w, z0, z1, y, taper, top, lean = 0) => solid([
    P(w, y, (z0 + z1) / 2 + 0.012, 1, taper, 0.35),
    P(w, y, (z0 + z1) / 2 - 0.012, 1, taper, -0.35),
    P(0, y, z1, 0, taper * 1.3 + lean, 1),
    P(0, y, z0, 0, taper * 1.3 - lean, -1),
    P(0, top, (z0 + z1) / 2, 0, 1, -0.35),
    P(0, 0.08, 0, 0, -1, 0),
  ], 0.005);
  const horn = blade(0.022, -0.002, 0.07, 0.26, 0.045, 0.41, 0.03);
  const collar = solid([
    P(0.036, 0.17, 0.045, 1, 0.18, 0.35),
    P(0.036, 0.17, 0.015, 1, 0.18, -0.35),
    P(0, 0.17, 0.092, 0, 0.3, 1),
    P(0, 0.17, -0.035, 0, 0.45, -1),
    P(0.02, 0.215, 0.03, 0.6, 1, 0),
    P(0, 0.205, -0.02, 0, 1, -0.6),
    P(0, 0.08, 0, 0, -1, 0),
  ], 0.006);

  // ---------- mouth ----------
  // Cavities narrow as they deepen, leaving a thick stone rim.
  const cav = (y0, y1, g = 0, back = 0.0) => poly([...grow(both(SIDE), -0.03 - g), P(0, 0, back, 0, 0, -1), flip(LIP, y1), off(LIP, -y0)], 0.02);
  const palate = cav(-0.06, 0.035);
  // The back of the throat hangs below the lip and hides the hinge.
  const throat = ell([0, HINGE[1] + 0.005, HINGE[2] + 0.015], [0.1, 0.04, 0.05]);

  const skull = group(add(group(add(cranium), sub(mir(sock), 0.008))), add(mir(bar), 0.012), add(snout, 0.014), add(keel, 0.008), add(collar, 0.006), add(horn, 0.004), sub(palate, 0.006), add(throat, 0.01));

  // ---------- jaw ----------
  const jawTop = flip(LIP, 0.004);
  const jawBody = group(add(poly([...grow(both(SIDE), -0.014), jawTop,
    ...both([P(0.118, lipY(0.12) - 0.05, 0.12, 1, -0.8, 0.25), P(0.09, lipY(0.2) - 0.05, 0.2, 0.8, -0.7, 1), P(0.06, lipY(0.15) - 0.085, 0.15, 0.5, -1, 0.1), P(0.112, -0.12, 0.0, 1, -0.3, -0.6)]),
    P(0, lipY(0.215) - 0.06, 0.215, 0, -0.7, 1),
    P(0, lipY(0.05) - 0.065, 0.05, 0, -1, -0.6),
    P(0, -0.12, HINGE[2], 0, 0, -1)], 0.013)),
  // rounded knuckle about the hinge stays tucked inside the skull at any gape
  add(cone([-0.075, HINGE[1] - 0.012, HINGE[2] + 0.01], [0.075, HINGE[1] - 0.012, HINGE[2] + 0.01], 0.035), 0.015));
  const troughCut = cav(-0.03, 0.06, 0.014, 0.01);
  const tongue = ell([0, lipY(0.11) - 0.036, 0.1], [0.054, 0.018, 0.075]);
  const jaw = group(add(jawBody), sub(troughCut, 0.006), add(group(add(tongue), cut(inflate(jawBody, -0.004), 0)), 0.01));

  return [
    { root: skull, h: 0.0022, reach: 0.07, lo: [-0.24, -0.2, -0.24], hi: [0.24, 0.46, 0.32], tris: 12000, smooth: 6, paint: [group(add(inflate(palate, 0.005)), add(inflate(throat, 0.004)))] },
    { root: jaw, h: 0.0025, reach: 0.06, lo: [-0.18, -0.3, -0.12], hi: [0.18, -0.06, 0.3], tris: 3000, paint: [inflate(troughCut, 0.005), group(add(inflate(tongue, 0.004)), cut(inflate(troughCut, 0.002), 0))] },
  ];
}

/**
 * Dark webbing inside each cheek, stretched between skull and jaw so the gape has no see-through gap.
 * Returns triangles in head-local space with a per-vertex jaw weight.
 */
export function gusset(K) {
  const { lipY, HINGE } = K, pos = [], nor = [], w = [], idx = [];
  const U = 6, Vn = 4;
  for (const sg of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= U; i++) for (let j = 0; j <= Vn; j++) {
      const u = i / U, v = j / Vn, z = HINGE[2] + 0.01 + u * (0.14 - 0.05 * Math.sin(v * Math.PI));
      const x = (0.085 + 0.022 * Math.sin(u * 2.2)) * sg;
      pos.push(x, lipY(z) + 0.02 - v * 0.04, z); nor.push(sg, 0, 0); w.push(v);
    }
    for (let i = 0; i < U; i++) for (let j = 0; j < Vn; j++) {
      const a = base + i * (Vn + 1) + j, b = a + Vn + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1, a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { pos, nor, w, idx, n: w.length };
}
