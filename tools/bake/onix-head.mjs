// Onix's head, sculpted as one continuous stone in head-local space (+Z forward, +X left).
import * as THREE from 'three';
import { V, A3, plane, through, both, grow, poly, hull, ell, cone, group, add, sub, cut, mir, inflate, flip } from './onix-csg.mjs';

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
  const r = 0.009;

  // ---------- cranium ----------
  const IN = [0.04, 0.02, -0.02], UP = [0.05, 0.3, -0.05];
  const bw = 0.024;
  // Underside of the brow.
  const under = through(T(-2, 0.1, 0), T(2, 0.1, 0), T(0, 0.75, 0.1), UP);
  // The forehead is one broad shield that runs straight down into the brow.
  const fore = through(T(-1, 0.55, bw), T(1, 0.55, bw), [0.03, 0.15, 0.075], IN);
  const DOME = [
    P(0, 0.158, -0.03, 0, 1, 0.05),
    P(0.09, 0.145, -0.03, 0.45, 1, 0.05),
    P(0.155, 0.1, -0.03, 1, 0.75, 0.05),
    P(0.185, 0.03, -0.02, 1, 0.15, 0.15),
    P(0.18, -0.04, -0.02, 1, -0.5, 0.1),
    P(0.165, -0.07, -0.03, 1, -1.3, 0.1),
    P(0, 0.13, -0.12, 0, 1, -0.9),
    P(0, 0.03, -0.172, 0, 0.1, -1),
    P(0, -0.08, -0.13, 0, -0.8, -1),
    P(0.12, 0.09, -0.115, 0.8, 0.6, -0.8),
    P(0.14, 0.0, -0.12, 1, -0.1, -0.9),
    P(0.115, -0.075, -0.1, 0.8, -0.8, -0.7),
    P(0.14, 0.1, 0.07, 0.85, 0.7, 0.65),
    P(0.172, 0.01, 0.085, 1, 0.1, 0.75),
    P(0, 0.14, 0.08, 0, 1, 0.55),
  ];
  const cranium = solid([...DOME, fore, off(EYE, bw), P(0, 0.0, 0.19, 0, 0.45, 1), LIP, P(0.15, -0.1, 0.0, 0.5, -1, 0.2)], r);
  // Socket: everything in front of the eye plane below the brow line, fading out past the temple.
  const sIn = E(0, -0.3, 0.05);
  const sock = poly([flip(EYE), flip(under), P(-0.05, 0, 0, -1, 0, 0), off(EYE, 0.3), P(0, -0.4, 0, 0, -1, 0),
    through(E(1.2, 0.6, 0), E(1.15, -0.5, 0), E(3.4, 0, 0.04), sIn)], 0.006);

  // ---------- temple plate ----------
  // An angular slab on each side of the skull, overhanging the hinge.
  const plate = group(add(hull([
    [0.12, 0.13, 0.02], [0.125, 0.135, -0.07],
    [0.165, 0.07, 0.085], [0.188, 0.078, -0.02], [0.16, 0.07, -0.11],
    [0.17, -0.01, 0.08], [0.2, 0.005, -0.01], [0.165, -0.015, -0.115],
    [0.155, -0.065, 0.05], [0.174, -0.08, -0.035], [0.14, -0.065, -0.09],
    [0.1, 0.1, 0.0], [0.1, -0.07, 0.05], [0.1, 0.0, -0.1], [0.12, 0.0, 0.11],
  ], 0.01)), sub(sock, 0.008));

  // ---------- snout ----------
  const nIn = [0.03, -0.11, 0.1];
  const cheek = through(B(-1, -0.12, 0), B(1, -0.12, 0), [0.085, -0.075, 0.215], nIn);
  const SIDE = [
    P(0.14, -0.11, 0.12, 1, 0.0, 0.22),
    P(0.112, -0.11, 0.2, 0.75, 0.05, 1),
    P(0, -0.11, 0.245, 0, 0.1, 1),
    P(0.148, -0.11, 0.0, 1, 0, 0),
  ];
  const snout = solid([cheek, ...SIDE,
    P(0.13, -0.072, 0.15, 1, 1.0, 0.25),
    P(0, -0.09, 0.245, 0, 1, 1.3),
    LIP, P(0, 0, -0.1, 0, 0, -1), P(0, -0.08, -0.1, 0, -0.8, -1)], r);

  // ---------- keel ----------
  const kA = [0, 0.06, 0.178], kB = [0, -0.088, 0.272];
  const kIn = [0, -0.1, 0.12];
  const crest = through(kA, kB, [0.1, kA[1], kA[2]], kIn);
  const kSide = through([0.012, kA[1], kA[2]], [0.022, kB[1], kB[2]], [0.062, -0.085, 0.19], kIn);
  const keel = solid([kSide, crest, P(0, -0.12, 0.268, 0, 0.1, 1), P(0, -0.095, 0.266, 0, 0.7, 1),
    off(LIP, 0.006), P(0, 0.06, 0.12, 0, 0.5, -1), P(0.08, 0, 0.15, 1, 0, 0.3),
    P(0.0, lipY(0.25) - 0.008, 0.25, 0.3, -1, 0), P(0, lipY(0.26) - 0.004, 0.262, 0, -0.8, 1)], 0.009);

  // ---------- horn ----------
  // A tall blade with a flat front and a flared collar at its foot.
  const blade = (w, z0, z1, y, taper, top, lean = 0) => solid([
    P(w, y, (z0 + z1) / 2 + 0.01, 1, taper, 0.3),
    P(w, y, (z0 + z1) / 2 - 0.012, 1, taper, -0.3),
    P(0, y, z1, 0, taper * 1.3 + lean, 1),
    P(0, y, z0, 0, taper * 1.3 - lean, -1),
    P(0, top, (z0 + z1) / 2, 0, 1, -0.45),
    P(0, 0.08, 0, 0, -1, 0),
  ], 0.004);
  const horn = blade(0.022, -0.005, 0.068, 0.27, 0.05, 0.42, 0.03);
  const collar = solid([
    P(0.036, 0.17, 0.045, 1, 0.22, 0.3),
    P(0.036, 0.17, 0.01, 1, 0.22, -0.3),
    P(0, 0.17, 0.095, 0, 0.4, 1),
    P(0, 0.17, -0.045, 0, 0.55, -1),
    P(0.02, 0.225, 0.03, 0.6, 1, 0),
    P(0, 0.21, -0.02, 0, 1, -0.6),
    P(0, 0.08, 0, 0, -1, 0),
  ], 0.005);

  // ---------- mouth ----------
  // Cavities leave a thick stone rim.
  const cav = (y0, y1, g = 0, back = 0.0) => poly([...grow(both(SIDE), -0.028 - g), P(0, 0, back, 0, 0, -1), flip(LIP, y1), off(LIP, -y0)], 0.012);
  const palate = cav(-0.06, 0.035);
  // The back of the throat hangs below the lip and hides the hinge.
  const throat = ell([0, HINGE[1] + 0.005, HINGE[2] + 0.015], [0.1, 0.04, 0.05]);

  const skull = group(add(group(add(cranium), sub(mir(sock), 0.007))), add(mir(plate), 0.012), add(snout, 0.008), add(keel, 0.006), add(collar, 0.005), add(horn, 0.004), sub(palate, 0.005), add(throat, 0.01));

  // ---------- jaw ----------
  const jawTop = flip(LIP, 0.004);
  const jawBody = group(add(poly([...grow(both(SIDE), -0.01), jawTop,
    ...both([P(0.12, lipY(0.12) - 0.05, 0.12, 1, -0.7, 0.22), P(0.095, lipY(0.2) - 0.05, 0.2, 0.75, -0.6, 1), P(0.06, lipY(0.15) - 0.08, 0.15, 0.5, -1, 0.1), P(0.112, -0.12, 0.0, 1, -0.3, -0.6)]),
    P(0, lipY(0.225) - 0.055, 0.225, 0, -0.6, 1),
    P(0, lipY(0.05) - 0.065, 0.05, 0, -1, -0.6),
    P(0, -0.12, HINGE[2], 0, 0, -1)], 0.009)),
  // rounded knuckle about the hinge stays tucked inside the skull at any gape
  add(cone([-0.075, HINGE[1] - 0.012, HINGE[2] + 0.01], [0.075, HINGE[1] - 0.012, HINGE[2] + 0.01], 0.035), 0.015));
  const troughCut = cav(-0.03, 0.055, 0.012, 0.01);
  const tongue = ell([0, lipY(0.11) - 0.036, 0.1], [0.056, 0.018, 0.08]);
  const jaw = group(add(jawBody), sub(troughCut, 0.005), add(group(add(tongue), cut(inflate(jawBody, -0.004), 0)), 0.01));

  return [
    { root: skull, h: 0.0022, reach: 0.07, lo: [-0.25, -0.2, -0.24], hi: [0.25, 0.47, 0.32], tris: 12000, smooth: 3, paint: [group(add(inflate(palate, 0.005)), add(inflate(throat, 0.004)))] },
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
