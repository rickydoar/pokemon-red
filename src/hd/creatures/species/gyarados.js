// Gyarados: a raging sea serpent. The body is built straight and posed every frame along a spline.
import * as THREE from 'three';
import { clamp, lerp, smooth, damp } from '../../../core.js';
import { creature } from '../kit/index.js';
import { V, f, v3, curve, profile, chainW, mixW, Geo, spikes, FX_HEAD, install, withSurface, channels, Spring, Spring3, Dangle, Probes, refresh, setBounds } from '../families/gyarados.js';

const TAU = Math.PI * 2;
const P_SKIN = 1, P_MAW = 2, P_LIP = 3, P_TONGUE = 4, P_FANG = 5, P_CREST = 6, P_BODY = 7, P_FIN = 8, P_CHEEK = 9, P_BARB = 10, P_HORN = 11, P_TAILWEB = 12;

// ======================= head =======================
// Authored with the mouth shut in head units (neck at z = 0, nose at z = 1, mouth plane y = 0),
// then the lower jaw is swung open into the bind pose.
const HS = 0.33, HO = V(0, -0.012, 0.04);
const ZH = 0.36, ZN = 0.84, ZB = -0.3, OPEN = 1.2, JAWX = 1.18;
const UW = profile([[-0.3, 0.2], [-0.15, 0.27], [0.08, 0.34], [0.34, 0.38], [0.54, 0.37], [0.7, 0.31], [0.84, 0.26]]);
const UH = profile([[-0.3, 0.22], [-0.15, 0.3], [0.06, 0.42], [0.32, 0.52], [0.5, 0.5], [0.64, 0.37], [0.75, 0.22], [0.84, 0.16]]);
const LW = profile([[-0.3, 0.2], [-0.15, 0.27], [0.08, 0.31], [0.36, 0.34], [0.62, 0.27], [0.84, 0.21]]);
const LH = profile([[-0.3, 0.2], [-0.15, 0.27], [0.08, 0.3], [0.36, 0.26], [0.62, 0.2], [0.84, 0.14]]);

// The lower jaw is a little longer than the upper one.
const rotJ = (p, a) => { let z = p.z - ZH; if (z > 0) z *= 1 + (JAWX - 1) * (a / OPEN); const y = p.y, c = Math.cos(a), s = Math.sin(a); return V(p.x, y * c - z * s, ZH + y * s + z * c); };
const toM = (p) => V(p.x * HS + HO.x, p.y * HS + HO.y, p.z * HS + HO.z);
const H = (x, y, z) => toM(V(x, y, z));
const HJ = (x, y, z) => toM(rotJ(V(x, y, z), OPEN));
const gauss = (x, w) => Math.exp(-((x / w) ** 2));
const EYE_Z = 0.63, EYE_S = 0.335;

function sect(z, s) {
  const lowK = smooth(ZH - 0.25, ZH + 0.2, z);
  const zz = Math.min(z, ZN), roll = clamp((z - ZN) / 0.1, 0, 1), ra = roll * Math.PI / 2;
  const hk = Math.cos(ra), fz = Math.sin(ra) * 0.06, wk = 1 - 0.1 * roll * roll;
  if (s <= 0.5) {
    const a = s * Math.PI, e = lerp(0.95, 0.7, smooth(0.58, 0.84, z));
    const p = V(Math.max(0, Math.sin(a)) ** e * UW(zz) * wk, Math.max(0, Math.cos(a)) ** e * UH(zz) * hk, zz + fz);
    // brow ridge over a shallow eye socket, full cheeks
    const bz = (z - EYE_Z) / 0.13, bs = s - EYE_S - 0.05 * bz;
    const brow = 0.022 * gauss(bz, 1.0) * gauss(bs + 0.1, 0.045);
    const sock = -0.015 * gauss(bz, 0.7) * gauss(bs, 0.06);
    const cheek = 0.025 * gauss(z - 0.42, 0.15) * gauss(s - 0.45, 0.08);
    return p.addScaledVector(V(Math.sin(a), Math.cos(a), 0), brow + sock + cheek);
  }
  const a = (s - 0.5) * Math.PI, e = 0.72;
  const w = lerp(UW(zz), LW(zz), lowK * smooth(0.5, 0.65, s));
  return V(Math.max(0, Math.cos(a)) ** e * w * wk, -(Math.max(0, Math.sin(a)) ** e) * LH(zz) * hk, zz + fz);
}
function sectN(z, s) {
  const a = sect(z, s + 0.01).sub(sect(z, s - 0.01)), b = sect(z + 0.01, s).sub(sect(z - 0.01, s));
  return V().crossVectors(b, a).normalize();
}

const ZF = ZN + 0.1, ZC = 0.76;
// rim: (z, s, jaw)
const rimZ = profile([[0, ZF], [0.2, ZF - 0.004], [0.3, ZF - 0.03], [0.4, ZF - 0.1], [0.52, ZC], [0.64, ZF - 0.1], [0.73, ZF - 0.03], [0.82, ZF - 0.004], [1, ZF]]);
const rimS = profile([[0, 0], [0.2, 0.3], [0.3, 0.43], [0.4, 0.49], [0.52, 0.5], [0.64, 0.51], [0.73, 0.57], [0.82, 0.7], [1, 1]]);
const rimJ = (u) => clamp((u - 0.27) / 0.49, 0, 1);
const backK = (z) => smooth(ZH - 0.4, ZH + 0.25, z);

// Target gape outline in posed head space: [u, x, y, z].
const GAPE = [[0, 0, 0.01, 0.9], [0.16, 0.15, 0.0, 0.895], [0.27, 0.215, -0.03, 0.885], [0.38, 0.235, -0.14, 0.84], [0.52, 0.3, -0.3, 0.75], [0.64, 0.265, -0.45, 0.71], [0.74, 0.215, -0.57, 0.64], [0.84, 0.14, -0.6, 0.61], [1, 0, -0.605, 0.6]];
const gapeAt = (() => {
  const c = new THREE.CatmullRomCurve3(GAPE.map((g) => V(g[1], g[2], g[3])), false, 'centripetal');
  return (u) => { let i = 0; while (i < GAPE.length - 2 && u > GAPE[i + 1][0]) i++; return c.getPoint((i + clamp((u - GAPE[i][0]) / (GAPE[i + 1][0] - GAPE[i][0]), 0, 1)) / (GAPE.length - 1)); };
})();
function raw(u, v) {
  const vv = v * v * 0.45 + v * 0.55;
  const z = lerp(rimZ(u), ZB, vv), s = lerp(rimS(u), u, smooth(0, 0.6, v));
  const j = lerp(rimJ(u), smooth(0.4, 0.6, s), smooth(0, 0.45, v)) * backK(z);
  return { p: sect(z, s), j, z, s };
}
let WARP = null;
const warp = (u) => { WARP ||= Array.from({ length: 101 }, (_, i) => { const q = raw(i / 100, 0); return gapeAt(i / 100).sub(rotJ(q.p, OPEN * q.j)); }); const g = clamp(u, 0, 1) * 100, i = Math.min(99, Math.floor(g)); return WARP[i].clone().lerp(WARP[i + 1], g - i); };
function skin(u, v) {
  const q = raw(u, v);
  q.o = rotJ(q.p, OPEN * q.j).addScaledVector(warp(u), (1 - smooth(0, 0.55, v)) ** 1.5);
  return q;
}
const posed = (q) => toM(q.o);
function jawW(j, z = 1) {
  const w = j <= 0.5 ? [['skull', 1 - j * 2], ['mawMid', j * 2]] : [['mawMid', 2 - j * 2], ['maw', j * 2 - 1]];
  return mixW(w, [['seg0', 1]], smooth(0.15, -0.2, z));
}

const EYE = toM(sect(EYE_Z, EYE_S)), EYE_N = sectN(EYE_Z, EYE_S).add(V(0, 0.0, 0.35)).normalize();
const EYE_X = V().crossVectors(V(0, 1, 0), EYE_N).normalize(), EYE_Y = V().crossVectors(EYE_N, EYE_X);

// barbel path in head units
const BARB = [[0.26, -0.17, 0.55], [0.41, -0.23, 0.55], [0.49, -0.37, 0.55], [0.51, -0.57, 0.55], [0.51, -0.77, 0.57], [0.53, -0.95, 0.59], [0.6, -1.05, 0.61], [0.69, -1.0, 0.63], [0.7, -0.9, 0.64]].map((p) => H(...p));
const BARB_B = BARB.slice(0, -1).map((_, i) => `barb${i}L`);
const CHEEK = H(0.32, 0.0, 0.34);

function buildHead(G) {
  let from = G.count;
  const NU = 36, NV = 26, Q = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) Q.push(skin(i / NU, j / NV));
  // relax creases left by the gape warp
  const at = (i, j) => Q[j * (NU + 1) + i].o;
  for (let it = 0; it < 6; it++) {
    const nx = Q.map((q) => q.o.clone());
    for (let j = 1; j < NV; j++) for (let i = 0; i <= NU; i++) {
      const a = i ? at(i - 1, j) : at(1, j).clone().setX(-at(1, j).x), b = i < NU ? at(i + 1, j) : at(NU - 1, j).clone().setX(-at(NU - 1, j).x);
      const m = a.clone().add(b).add(at(i, j - 1)).add(at(i, j + 1)).multiplyScalar(0.25);
      nx[j * (NU + 1) + i].lerp(m, 0.5 * (1 - smooth(0.5, 0.8, j / NV)));
    }
    nx.forEach((p, k) => Q[k].o.copy(p));
  }
  const qAt = (u, v) => Q[Math.round(v * NV) * (NU + 1) + Math.round(u * NU)];
  G.both(() => G.grid(NU, NV, (u, v) => posed(qAt(u, v)), {
    part: P_SKIN, w: (u, v) => { const q = qAt(u, v); return jawW(q.j, q.z); },
    uv: (u, v) => { const q = qAt(u, v); return [q.z, q.s]; }, extra: (u, v) => v,
    ao: (u, v) => 1 - 0.15 * smooth(0.8, 1, v),
  }));
  G.weld(from);
  // mouth cavity
  from = G.count;
  const cav = (u, v) => {
    const q = raw(u, 0), c = V(0, 0, ZH - 0.02);
    const k = 1 - (1 - v) ** 1.6;
    const p = q.p.clone().lerp(c, k * 0.97);
    // hollow the palate and floor
    const bulge = Math.sin(v * Math.PI) * 0.08;
    p.y += (u < 0.5 ? 1 : -1) * bulge * Math.abs(u - 0.5) * 2;
    p.x *= 1 + 0.1 * Math.sin(v * Math.PI);
    const j = lerp(q.j, 0.5 * backK(p.z), smooth(0, 1, v));
    return { p: toM(rotJ(p, OPEN * j).addScaledVector(warp(u), 1 - smooth(0, 0.6, v))), j };
  };
  G.both(() => G.grid(28, 8, (u, v) => cav(u, v).p, { part: P_MAW, flip: true, w: (u, v) => jawW(cav(u, v).j) }));
  G.weld(from);
  // lips: one closed loop
  {
    const N = 36, pts = [], js = [];
    for (let i = 0; i < N * 2; i++) { const u = i <= N ? i / N : 2 - i / N, q = skin(u, 0), p = posed(q); if (i > N) p.x = -p.x; pts.push(p); js.push(q.j); }
    const c = new THREE.CatmullRomCurve3(pts, true, 'centripetal'), M = 96;
    const ring = Array.from({ length: M }, (_, i) => c.getPoint(i / M));
    const nrm = V(0, 0.45, 1).normalize();
    G.grid(8, M, (a, v) => {
      const i = Math.round(v * M) % M, C = ring[i], T = ring[(i + 1) % M].clone().sub(ring[(i + M - 1) % M]).normalize();
      const O = V().crossVectors(nrm, T).normalize(), F = V().crossVectors(T, O).normalize();
      const u = i <= M / 2 ? i / (M / 2) : 2 - i / (M / 2), r = HS * (0.04 - 0.008 * gauss(u - 0.5, 0.15));
      return C.clone().addScaledVector(O, Math.cos(a * TAU) * r).addScaledVector(F, Math.sin(a * TAU) * r * 0.85);
    }, { wrap: true, part: P_LIP, w: (a, v) => jawW(js[Math.round(v * N * 2) % (N * 2)]) });
  }

  // tongue
  const tq = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), OPEN);
  {
    const C = HJ(0, 0.07, 0.64);
    G.grid(20, 12, (u, v) => {
      const a = u * TAU, b = v * Math.PI, x = Math.sin(b) * Math.cos(a), y = Math.sin(b) * Math.sin(a), z = -Math.cos(b);
      const w = 0.165 * (0.85 + 0.15 * smooth(-1, 0.5, z)), groove = y > 0 ? 0.02 * gauss(x, 0.2) * (1 - smooth(0.3, 0.9, z)) : 0;
      return V(x * w * HS, ((y < 0 ? y * 0.06 : y * 0.09) - groove + 0.03 * (1 - z * z)) * HS, z * 0.23 * HS).applyQuaternion(tq).add(C);
    }, { wrap: true, part: P_TONGUE, w: 'maw' });
  }

  const prong = (pts, r, up, flat = 0.55) => G.tube(curve(pts.map((p) => H(...p))), (t) => HS * r * (1 - t) ** 0.8 + 0.001, { seg: 12, nu: 10, flat, up, part: P_CREST, w: 'skull' });
  G.both(() => {
    // fangs
    const fang = (u, dir, len, r, w) => {
      const d = V(...dir).normalize(), b = gapeAt(u).add(V(-0.01, 0, -0.045)).addScaledVector(d, 0.02);
      const P = (k, back = 0) => toM(b.clone().addScaledVector(d, k).add(V(0, 0, -back)));
      G.tube(curve([P(0), P(len * 0.5), P(len, 0.015)]), (t) => HS * r * (1 - t) ** 0.8 + 0.0004, { seg: 5, nu: 8, capA: true, part: P_FANG, w });
    };
    fang(0.17, [0, -1, 0.05], 0.14, 0.036, 'skull');
    fang(0.83, [0, 1, 0.1], 0.12, 0.033, 'maw');

    prong([[-0.04, 0.16, 0.78], [0.12, 0.265, 0.76], [0.32, 0.39, 0.65], [0.56, 0.52, 0.5]], 0.09, [0, 0.35, 1]);

    // swept horns over the cheek
    const cheekW = (v) => mixW([['skull', 1]], [['cheekL', 1]], smooth(0, 0.5, v));
    const horn = (pts, r, flat = 0.65, w = 'skull') => G.tube(curve(pts.map((p) => H(...p))), (t) => HS * r * (1 - t ** 1.4) ** 0.75 + 0.0015, { seg: 10, nu: 10, flat, up: [0.2, 1, 0], part: P_HORN, w, ao: (u, t) => 0.85 + 0.15 * smooth(0, 0.4, t) });
    horn([[0.18, 0.3, 0.48], [0.35, 0.32, 0.32], [0.46, 0.34, 0.14]], 0.12);
    horn([[0.22, 0.17, 0.5], [0.38, 0.17, 0.38], [0.46, 0.17, 0.25]], 0.1);
    horn([[0.28, 0.03, 0.44], [0.45, 0.12, 0.22], [0.62, 0.3, -0.08]], 0.05, 0.8, (u, t) => cheekW(t * 1.3 - 0.3));
    horn([[0.22, -0.19, 0.38], [0.34, -0.2, 0.3], [0.4, -0.21, 0.22]], 0.075);

    // cheek fin
    const root = curve([H(0.3, 0.04, 0.4), H(0.3, -0.1, 0.4), H(0.28, -0.22, 0.38)]);
    const E = spikes(root, [H(0.61, 0.29, -0.07), H(0.55, 0.08, 0.03), H(0.64, -0.02, -0.09), H(0.56, -0.15, 0.04), H(0.6, -0.36, -0.03), H(0.43, -0.3, 0.2)], { bow: 0.12, n: 5, center: H(0.3, -0.1, 0.43) });
    G.fin(0, 8, (u, v) => E.fn(u, v).add(V(0.006 * Math.sin(v * 3.14), 0, 0)), { us: E.us, part: P_CHEEK, thick: 0.004, rim: 0.2, w: (u, v) => cheekW(v), ao: (u, v) => 0.75 + 0.25 * smooth(0, 0.4, v) });

    // barbel
    const bw = chainW(BARB_B);
    G.tube(curve(BARB), (t) => HS * lerp(0.024, 0.015, t), { seg: 40, nu: 7, part: P_BARB, w: (u, t) => bw(t) });
  });
  prong([[0, 0.1, 0.8], [0, 0.28, 0.79], [0, 0.55, 0.74], [0, 0.86, 0.67]], 0.105, [0, 0, 1], 0.6);
}

// ======================= body =======================
// Bind pose: straight back along -Z from z = 0, dorsal side up.
const LEN = 2.4;
const RAD = profile([[0, 0.092], [0.08, 0.093], [0.25, 0.11], [0.4, 0.112], [0.58, 0.098], [0.76, 0.072], [0.92, 0.045], [1, 0.028]]);
const SEGS = (() => { const L = [0]; let d = 0; while (d < LEN - 0.05) { d += RAD(d / LEN) * 1.3 + 0.015; L.push(d); } const k = LEN / d; return L.map((x) => x * k); })();
const NSEG = SEGS.length - 1;
const NB = 36;
const segName = (i) => 'seg' + i;
const boneD = (i) => (i / NB) * LEN;
const bodyW = chainW(Array.from({ length: NB }, (_, i) => segName(i)), Array.from({ length: NB }, (_, i) => boneD(i)));
function segAt(d) { let i = 0; while (i < NSEG - 1 && d > SEGS[i + 1]) i++; return i + clamp((d - SEGS[i]) / (SEGS[i + 1] - SEGS[i]), 0, 1); }

// a = 0 on the back, PI on the belly
function bodyAt(d, a) {
  const sg = segAt(d), s = sg - Math.floor(sg) || (d >= LEN ? 1 : 0);
  const r = RAD(d / LEN) * (d < 0 ? 1 + d * 4 : 1);
  // plump plate, fuller toward its trailing edge
  const b = Math.sin(Math.PI * clamp(s, 0, 1) ** 1.15) ** 0.55;
  const amp = 0.14 * smooth(0.3, 1.8, sg);
  const k = 1 - amp + amp * 1.25 * b;
  const ca = Math.cos(a), sa = Math.sin(a);
  const belly = smooth(0.2, 0.9, -ca);
  const rr = r * k * (1 + 0.05 * belly * b);
  return V(sa * rr * 1.04, ca * rr * (ca < 0 ? 0.94 : 1), -d);
}

const FINS = [[1.5, 1.0], [3.6, 0.85], [10.5, 1.05], [14.5, 0.8]];
const finBone = (i) => { const g = FINS[i][0], n = Math.floor(g); return Math.round((lerp(SEGS[n], SEGS[n + 1], g - n) / LEN) * NB); };
const finD = (i) => boneD(finBone(i));

function buildBody(G) {
  const vs = [];
  const sub = [0, 0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92];
  vs.push(-0.06, -0.03);
  for (let i = 0; i < NSEG; i++) for (const s of sub) vs.push(lerp(SEGS[i], SEGS[i + 1], s));
  vs.push(LEN);
  G.grid(26, 0, (u, d) => bodyAt(d, (u - 0.5) * TAU), {
    vs, wrap: true, part: P_BODY, w: (u, d) => bodyW(d),
    uv: (u, d) => [segAt(d), Math.abs(u - 0.5) * TAU], extra: (u, d) => d / LEN,
    ao: (u, d) => { const sg = segAt(d), s = sg - Math.floor(sg); return 1 - 0.4 * (1 - smooth(0, 0.14, Math.min(s, 1 - s))) * smooth(0, 1.5, sg); },
  });

  // dorsal fins
  FINS.forEach(([, sc], i) => {
    const d = finD(i), r = RAD(d / LEN), L = 0.19 * sc;
    const at = (x, y) => V(0, r * 0.8 + y * L, -d - (x + 0.12 * y * y) * L); // x backward, y outward
    const root = curve([at(-0.42, -0.15), at(0, -0.1), at(0.42, -0.15)]);
    const E = spikes(root, [at(-0.44, 0.08), at(-0.46, 0.62), at(-0.18, 0.45), at(0.08, 1.2), at(0.2, 0.66), at(0.56, 0.86), at(0.44, 0.08)], { bow: 0.08, n: 4, center: at(0, -0.3) });
    const bw = [[segName(finBone(i)), 1]];
    G.fin(0, 7, E.fn, { us: E.us, part: P_FIN, thick: (u, v) => lerp(0.024, 0.01, v) * sc, rim: 0.55, sideK: 3, bevel: 0.9, w: (u, v) => mixW(bw, [['fin' + i, 1]], smooth(0.1, 0.8, v)), ao: (u, v) => 0.7 + 0.3 * smooth(0.05, 0.45, v) });
  });

  // tail: three prongs with ragged webbing, in the vertical plane
  const T = (x, y) => V(0, y, -LEN - x);
  const tw = (u, v, p) => chainW([segName(NB - 1), 'tailA', 'tailB'], [0, 0.1, 0.24])(-p.z - LEN);
  const prongs = [curve([T(-0.04, 0.008), T(0.12, 0.06), T(0.3, 0.15)]), curve([T(-0.04, 0), T(0.15, 0), T(0.34, -0.005)]), curve([T(-0.04, -0.008), T(0.12, -0.06), T(0.29, -0.15)])];
  for (const c of prongs) G.tube(c, (t) => lerp(0.024, 0.002, t ** 0.9), { seg: 12, nu: 8, part: P_HORN, w: tw });
  for (let i = 0; i < 2; i++) {
    const A = prongs[i], B = prongs[i + 1];
    G.fin(12, 8, (u, v) => {
      const jag = 0.9 - 0.12 * (1 - Math.abs(((u * 3) % 1) * 2 - 1)) - 0.06 * Math.sin(u * Math.PI);
      const t = lerp(0.1, jag, v);
      return A(t).lerp(B(t), u);
    }, { part: P_TAILWEB, thick: 0.004, sides: false, rim: 0.15, w: tw });
  }
}

function buildGeo() { const G = new Geo(); buildHead(G); buildBody(G); return G; }

// ======================= shading =======================
const HEAD = FX_HEAD + /* glsl */`
const vec3 EC = ${v3(EYE)}, EN = ${v3(EYE_N)}, EX = ${v3(EYE_X)}, EY = ${v3(EYE_Y)};
`;
const FRAG = /* glsl */`
float part = floor(vFx.z+.5); vec2 uv = vFx.xy;
vec3 skin = uPal[0], deep = uPal2[0], belly = uPal[1], belly2 = uPal2[1], ink = uPal[6];
if (part < 1.5) {
  col = mix(deep, skin, smoothstep(-.2, .12, p.y));
  col = mix(col, mix(deep, skin, .8), smoothstep(.7, 1., vFx.w));
  gGloss = 1.;
  // nostrils
  vec2 nz = vec2(q.x - ${f(0.13 * HS)}, q.y - ${f(0.11 * HS + HO.y)}) / ${f(HS)};
  if (p.z > ${f(0.8 * HS + HO.z)}) { float nd = max(abs(length(nz*vec2(1.,1.2)+vec2(0.,.02))-.035)-.009, -nz.y); col = mix(col, ink, fAA(nd)); }
  // eyes
  vec3 ed = q - EC; vec2 e = vec2(dot(ed, EX), dot(ed, EY)) / ${f(0.13 * HS)};
  if (abs(dot(ed, EN)) < .045 && length(e) < 2.2) {
    float blink = max(uEye.x, uEye.w*.6), angry = uEye.y, happy = uEye.z;
    // angry wedge: steep brow line, pointed outer corner
    vec2 ee = e;
    float topE = .22 + .48*ee.x - angry*.18 + .14*(1.-ee.x*ee.x);
    float botE = -.7 + .3*ee.x*ee.x + .3*max(ee.x,0.) + happy*.35;
    float midE = mix(botE, topE, .35);
    topE = mix(topE, midE, blink); botE = mix(botE, midE, blink);
    float shape = fSmax(cEll(ee-vec2(.05,-.05), vec2(1.05, 1.05)), max(ee.y-topE, botE-ee.y), .12);
    float vis = 1.-smoothstep(.85,1.,blink);
    float inside = fAA(shape)*vis;
    col = mix(col, ink, fAA(shape-mix(.1,.17,smoothstep(-.3,0.,ee.y-topE)))*vis);
    vec3 ec = mix(uWhite, uWhite*vec3(.7,.72,.85), smoothstep(-.5,0.,ee.y-topE)*.6);
    vec2 ip = e - vec2(-.4, -.25) - vec2(uEye2.x*side, uEye2.y)*.1;
    float ir = .46*(1.-uEye2.z*.2);
    float id = cEll(ip, vec2(ir*.8, ir*1.2));
    vec3 ic = mix(uIris2, uIris, smoothstep(-.5,.1,ip.y)); ic = mix(ic, uIris3, smoothstep(-.12,0.,id));
    ec = mix(ec, ic, fAA(id));
    ec = mix(ec, vec3(.01), fAA(cEll(ip, vec2(.11,.3)*uEye2.w)));
    float gl = fAA(length(vec2(ip.x*side, ip.y)-vec2(.12,.12))-.09);
    ec = mix(ec, vec3(1.), gl);
    ec += uIris*fAA(id)*uFx.x*.6;
    col = mix(col, ec, inside); gEye = inside; gGlint = gl*inside;
    col = mix(col, ink, fAA(max(abs(ee.y-midE)-.09, abs(ee.x)-.95))*(1.-vis));
  }
} else if (part < 2.5) {
  col = mix(uMouth*1.3, uMouth*.3, smoothstep(.05,.8,uv.y)); col *= mix(.8, 1.1, uv.x); gIn = .75;
  float sgw = uFx.x*smoothstep(.1,.7,uv.y); col = mix(col, uGlowC, sgw*.9); gGlow = sgw; gIn *= 1.-sgw;
} else if (part < 3.5) {
  col = belly; gGloss = .6;
} else if (part < 4.5) {
  col = mix(uTongue*.55, uTongue, smoothstep(.1,.6,uv.y)); gIn = .45; gGloss = .5;
} else if (part < 5.5) {
  col = vec3(.95,.94,.9); gIn = .4;
} else if (part < 6.5) {
  col = mix(uPal2[2], uPal[2], smoothstep(0.,1.,uv.y)); gGloss = 1.2;
} else if (part < 7.5) {
  float sg = uv.x, s = fract(sg), a = uv.y; // a: 0 back .. PI belly
  float r = .1, bulge = sin(s*3.1416);
  col = mix(deep, skin, mix(.8, clamp(smoothstep(2., .6, a)*.75 + .25*bulge, 0., 1.), smoothstep(0., 1.5, sg)));
  col = mix(col, uPal[4], (1.-smoothstep(0.,.7,a))*.45*smoothstep(0., 1.5, sg));
  // faint scales on the back
  vec2 sc = vec2(sg*4., a*3.2); sc.y += .5*mod(floor(sc.x), 2.);
  vec2 sf = fract(sc)-vec2(.0,.5);
  float scl = smoothstep(.55,.75,length(sf*vec2(1.,1.3)));
  col *= 1.-.07*scl*(1.-smoothstep(.02,.06,fwidth(sc.x)))*smoothstep(.5,1.5,sg);
  // belly band, scalloped per segment
  float edge = 1.92 - .12*bulge + 1.5*(1.-smoothstep(.6, 2.6, sg));
  float bd = (edge - a)*r;
  // flank spot: a broad leaf pointing toward the head
  vec2 sp = vec2((s-.55)*1.3, a-1.45);
  sp.y -= .1*sp.x;
  float taper = mix(.3, 1., smoothstep(-.5, .2, sp.x));
  float sd = cEll(vec2(sp.x, sp.y/taper), vec2(.44, .25))*r*mix(.6,1.,taper);
  sd = max(sd, (2.5-sg)*.1); sd = max(sd, (sg-${f(NSEG - 2)})*.1);
  float m = fAA(min(bd, sd));
  vec3 bc = mix(belly2, belly, smoothstep(0., .6, bulge));
  col = mix(col, bc, m);
  float cr = min(s, 1.-s);
  col = mix(col, mix(ink, belly2*.5, m), fAA(cr-.02)*smoothstep(.5,1.5,sg)*.6);
  gGloss = mix(1., .5, m);
  // energy surging up the body toward the head
  float pulse = pow(.5+.5*sin(vFx.w*28.+uFace.w*14.), 4.);
  gGlow = uFx.x*pulse*m*.7;
  col = mix(col, uGlowC, uFx.x*pulse*.35);
} else if (part < 8.5) {
  col = mix(uPal2[3], uPal[3], smoothstep(.1,.7,uv.y)); gSoft = .35; gGloss = .4;
} else if (part < 9.5) {
  col = mix(uPal2[3], uPal[3], smoothstep(0.,.6,uv.y));
  col = mix(col, uPal[5], fAA(abs(uv.x-.4)-.012*(1.-smoothstep(.5,.8,uv.y)))*.8);
  gSoft = .5;
} else if (part < 11.5) {
  col = mix(deep, skin, .7); gGloss = 1.;
} else {
  col = mix(uPal2[3], uPal[3], smoothstep(0.,.6,uv.y)); gSoft = .5;
}
`;

// ======================= rig =======================
// Control points from the neck to the tail. Index 6 is where the neck meets the ground.
const BASE = [
  [0.0, 0.6, 0.2], [0.0, 0.68, 0.11], [0.0, 0.7, -0.01], [0.0, 0.63, -0.12], [0.0, 0.49, -0.17], [0.0, 0.33, -0.15],
  [0.02, 0.19, -0.1], [0.1, 0.12, -0.08], [0.23, 0.12, -0.12], [0.34, 0.18, -0.21], [0.4, 0.3, -0.32], [0.38, 0.41, -0.44],
  [0.28, 0.44, -0.53], [0.16, 0.36, -0.58], [0.06, 0.23, -0.58], [-0.05, 0.12, -0.53], [-0.17, 0.09, -0.44], [-0.26, 0.11, -0.32],
];
const MOVE = [
  [0.0, 0.5, 0.5], [0.0, 0.56, 0.4], [0.0, 0.56, 0.28], [0.0, 0.48, 0.18], [0.0, 0.36, 0.11], [0.0, 0.24, 0.05],
  [0.02, 0.15, -0.04], [0.08, 0.11, -0.16], [0.17, 0.11, -0.27], [0.25, 0.12, -0.39], [0.28, 0.15, -0.53], [0.24, 0.19, -0.67],
  [0.14, 0.2, -0.78], [0.02, 0.17, -0.86], [-0.1, 0.13, -0.93], [-0.2, 0.1, -1.02], [-0.25, 0.1, -1.15], [-0.24, 0.12, -1.29],
];
const DOWN = [
  [-0.16, 0.17, 0.46], [-0.13, 0.14, 0.33], [-0.08, 0.12, 0.2], [-0.02, 0.11, 0.08], [0.05, 0.11, -0.04], [0.13, 0.11, -0.15],
  [0.23, 0.11, -0.24], [0.34, 0.11, -0.32], [0.42, 0.11, -0.44], [0.42, 0.1, -0.58], [0.33, 0.1, -0.69], [0.2, 0.1, -0.74],
  [0.06, 0.09, -0.72], [-0.06, 0.08, -0.65], [-0.15, 0.07, -0.55], [-0.24, 0.07, -0.45], [-0.34, 0.06, -0.38], [-0.46, 0.06, -0.34],
];
const NC = BASE.length, ANCHOR = 6;

// ======================= animation =======================
const K = channels(['reach', 'rise', 'sway', 'coil', 'hump', 'wave', 'thrash', 'lash', 'gape', 'flare', 'shiver', 'nod', 'turn', 'cant', 'fall', 'surge', 'tuck']);

const roar = { rise: 0.1, reach: -0.06, nod: -0.45, gape: 0.5, flare: 1, wave: 1, thrash: 0.6, shiver: 1, hump: 0.3, angry: 1, lash: 0.5 };
const wind = { reach: -0.16, rise: 0.04, coil: 1, sway: -0.06, nod: -0.1, turn: 0.25, gape: 0.2, flare: 0.6, angry: 1, hump: 0.2, lash: -0.5 };
const strike = { reach: 0.32, rise: -0.08, coil: -1, sway: 0.04, nod: 0.05, turn: -0.1, gape: 0.55, flare: -0.6, angry: 1, wave: 1, lash: 0.8, hump: -0.3 };
const chomp = { ...strike, reach: 0.3, gape: -0.8, nod: 0.12, shiver: 1 };
const inhale = { reach: -0.14, rise: 0.1, coil: 0.8, nod: -0.35, gape: 0.1, flare: 1, glow: 0.6, surge: 0.6, angry: 1, hump: 0.3 };
const exhale = { reach: 0.14, rise: 0.0, coil: -0.6, nod: -0.05, gape: 0.6, flare: -0.5, glow: 0.7, surge: 1, shiver: 1.2, angry: 1, wave: 1.2, thrash: 0.3 };
const hit = { reach: -0.18, rise: 0.02, sway: 0.1, nod: -0.5, turn: 0.4, cant: 0.35, gape: 0.5, hurt: 1, blink: 0.7, flare: -1, thrash: 1, hump: -0.3 };
const ko = { fall: 1, down: 1, nod: 0.1, cant: 0.8, turn: -0.2, gape: -0.35, blink: 1, flare: -1 };
const guard = { reach: -0.08, rise: -0.08, coil: 0.6, turn: 0.35, sway: 0.08, nod: 0.2, gape: -0.6, flare: -0.8, tuck: 1, hump: 0.4, angry: 1, blink: 0.3, glow: 0.3 };
const charge = { reach: -0.1, rise: -0.08, coil: 1, nod: 0.15, gape: 0.15, flare: 1, glow: 1, surge: 1, shiver: 1.4, wave: 1.5, thrash: 0.4, angry: 1, tuck: 0.5, hump: 0.3 };
const cheer = { rise: 0.12, reach: 0.02, nod: -0.4, gape: 0.45, flare: 1, wave: 2, thrash: 0.5, happy: 0.6, lash: 1, hump: 0.4 };

const clips = {
  intro: K.clip(1.3, [
    [0, { rise: -0.3, reach: -0.1, coil: 1, nod: 0.5, gape: -0.7, blink: 1, flare: -1, tuck: 1, hump: -0.6 }],
    [0.15, { rise: -0.28, reach: -0.1, coil: 1, nod: 0.4, gape: -0.6, angry: 1, flare: -0.6, tuck: 0.8, hump: -0.4 }],
    [0.38, roar, 'back'], [0.6, { ...roar, turn: 0.25, sway: 0.04 }], [0.78, { ...roar, turn: -0.2, sway: -0.03, shiver: 0.6 }], [1, {}],
  ]),
  attack: K.clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.44, strike, 'snap'], [0.54, chomp, 'snap'], [0.72, { ...chomp, reach: 0.24, gape: -0.4, turn: 0.2, shiver: 0 }], [1, {}]]),
  shoot: K.clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.8, { ...exhale, reach: 0.12, shiver: 0.8 }], [1, {}]]),
  charge: K.clip(1.1, [[0, {}], [0.25, { ...charge, glow: 0.4, surge: 0.4, shiver: 0.6 }, 'out'], [0.85, charge], [1, { ...charge, glow: 0.6 }]]),
  hit: K.clip(0.6, [[0, { ...hit, reach: -0.12 }], [0.2, hit, 'out'], [0.5, { reach: -0.08, sway: -0.05, turn: -0.2, nod: 0.1, gape: 0.2, angry: 1, thrash: 0.6 }], [1, {}]], { scaled: true }),
  faint: K.clip(1.1, [
    [0, hit], [0.25, { ...hit, rise: 0.1, nod: -0.6, sway: -0.08, turn: -0.3, thrash: 0.8 }, 'out'],
    [0.45, { fall: 0.25, rise: -0.05, nod: 0.2, sway: -0.1, cant: 0.4, gape: 0.2, blink: 0.8, flare: -1 }],
    [0.78, ko, 'in'], [0.88, { ...ko, fall: 0.93, nod: -0.05 }, 'out'], [1, ko],
  ], { hold: true }),
  guard: K.clip(0.9, [[0, {}], [0.2, guard, 'back'], [0.75, { ...guard, glow: 0.1 }], [1, {}]]),
  happy: K.clip(1.4, [[0, {}], [0.12, { rise: -0.1, coil: 0.6, nod: 0.2, gape: -0.3 }], [0.32, { ...cheer, sway: 0.1, turn: 0.3, cant: 0.2 }, 'out'], [0.55, { ...cheer, sway: -0.1, turn: -0.3, cant: -0.2, lash: -1 }], [0.78, { ...cheer, sway: 0.06, turn: 0.15, shiver: 0.8 }], [1, {}]]),
  taunt: K.clip(1.2, [
    [0, {}], [0.2, { reach: 0.14, rise: -0.1, sway: 0.08, nod: 0.15, gape: 0.5, flare: 1, angry: 1, lash: 1, shiver: 0.8 }, 'back'],
    [0.4, { reach: 0.16, rise: -0.1, sway: -0.08, nod: 0.15, gape: -0.6, flare: 1, angry: 1, lash: -1 }],
    [0.6, { reach: 0.16, rise: -0.08, sway: 0.08, nod: 0.1, gape: 0.5, flare: 1, angry: 1, lash: 1, shiver: 0.8 }],
    [0.78, { reach: 0.1, rise: -0.05, nod: 0.1, gape: -0.5, flare: 0.6, angry: 1 }], [1, {}],
  ]),
};
const fast = {
  attack: K.clip(0.55, [[0, wind], [0.3, strike, 'snap'], [0.45, chomp, 'snap'], [0.68, { ...chomp, reach: 0.24, gape: -0.4, turn: 0.2, shiver: 0 }], [1, {}]]),
  shoot: K.clip(0.8, [[0, inhale], [0.15, exhale, 'snap'], [0.8, { ...exhale, reach: 0.12, shiver: 0.8 }], [1, {}]]),
};
const fidgets = [
  // bellow at the sky
  K.clip(2.6, [[0, {}], [0.2, { rise: -0.06, coil: 0.6, nod: 0.25, gape: -0.5 }], [0.38, { ...roar, thrash: 0.3 }, 'out'], [0.7, { ...roar, thrash: 0.3, turn: 0.2, shiver: 0.6 }], [1, {}]]),
  // scan the surroundings
  K.clip(3.2, [[0, {}], [0.2, { sway: 0.1, turn: 0.7, reach: 0.06, rise: -0.04 }], [0.42, { sway: 0.1, turn: 0.75, reach: 0.08, rise: -0.05, gape: -0.3 }], [0.65, { sway: -0.1, turn: -0.7, reach: 0.06 }], [0.85, { sway: -0.1, turn: -0.7, reach: 0.06 }], [1, {}]]),
  // shake off water and lash the tail
  K.clip(1.6, [[0, {}], [0.15, { cant: 0.4, turn: 0.3, blink: 0.8, lash: 1, wave: 1.5 }], [0.3, { cant: -0.4, turn: -0.3, blink: 0.8, lash: -1, wave: 1.5 }], [0.45, { cant: 0.35, turn: 0.25, blink: 0.8, lash: 1, wave: 1.5 }], [0.6, { cant: -0.25, turn: -0.15, blink: 0.5, lash: -0.6, wave: 1 }], [0.8, { gape: 0.3, flare: 0.8 }], [1, {}]]),
];

const NS = 170, AX = ['x', 'y', 'z'];
class Path {
  constructor() { this.c = Array.from({ length: NC }, () => V()); this.s = Array.from({ length: NS + 1 }, () => V()); this.l = new Float32Array(NS + 1); this.cur = 1; }
  build() {
    const C = this.c, n = NC - 1;
    for (let i = 0; i <= NS; i++) {
      const g = (i / NS) * n, k = Math.min(n - 1, Math.floor(g)), t = g - k;
      const p0 = C[Math.max(0, k - 1)], p1 = C[k], p2 = C[k + 1], p3 = C[Math.min(n, k + 2)], t2 = t * t, t3 = t2 * t;
      for (const ax of AX) this.s[i][ax] = 0.5 * (2 * p1[ax] + (p2[ax] - p0[ax]) * t + (2 * p0[ax] - 5 * p1[ax] + 4 * p2[ax] - p3[ax]) * t2 + (3 * p1[ax] - p0[ax] - 3 * p2[ax] + p3[ax]) * t3);
      this.l[i] = i ? this.l[i - 1] + this.s[i].distanceTo(this.s[i - 1]) : 0;
    }
    this.cur = 1;
  }
  get len() { return this.l[NS]; }
  at(d, out) {
    let i = this.cur; if (this.l[i - 1] > d) i = 1;
    while (i < NS && this.l[i] < d) i++;
    this.cur = i;
    const a = this.s[i - 1], b = this.s[i], t = (d - this.l[i - 1]) / Math.max(this.l[i] - this.l[i - 1], 1e-6);
    return out.subVectors(b, a).multiplyScalar(t).add(a);
  }
}

function rig(ctx) {
  install(ctx, def);
  const arr = (n) => Array.from({ length: n }, () => V());
  const st = ctx.st = {
    k: K.view(ctx.o), path: new Path(), seg: Array.from({ length: NB }, (_, i) => ctx.B[segName(i)]),
    P: arr(NB + 1), S: arr(NB), T: arr(NB), W: new Float32Array(NB),
    head: new Spring3(110, 13), lag: new Spring3(60, 9), jaw: new Spring(160, 14), flare: new Spring(120, 10), lash: new Spring(50, 6),
    ph: Math.random() * 6, slither: 0, mvS: 0, huff: 0, huffT: 4,
  };
  const mir = (s) => BARB.map((p) => V(p.x * s, p.y, p.z));
  st.barbs = [1, -1].map((s) => new Dangle(ctx, BARB_B.map((n) => (s > 0 ? n : n.replace(/L$/, 'R'))), mir(s), { k: 200, fall: 0.5, c: 13, floor: 0.012, bend: 0.4 }));
  st.headProbes = new Probes(ctx, 400, (i, A) => { const p = A.aFx.getZ(i); return p < P_BODY || p === P_CHEEK || (p === P_HORN && A.position.getZ(i) > -0.2); });
}

const _m = new THREE.Matrix4(), _y = V(), _z = V(), _t = V(), _h = V(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), UP = V(0, 1, 0), _q = new THREE.Quaternion();

function pose(ctx) {
  const { B, o, t, dt, mv, bat, pivot, st } = ctx, k = st.k;
  pivot.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0); pivot.scale.set(1, 1, 1);
  const fall = clamp(k.fall, 0, 1), live = 1 - fall;
  st.mvS = damp(st.mvS, mv, 4, dt);
  const go = smooth(0, 1, st.mvS) * live;

  // an occasional snarl in battle
  st.huffT -= dt; if (st.huffT < 0) { st.huff = 1; st.huffT = 3 + Math.random() * 4; }
  st.huff = Math.max(0, st.huff - dt * 0.9);
  const huff = Math.sin(st.huff * Math.PI) * bat * live * (ctx.clip ? 0 : 1);

  const wave = Math.max(0, k.wave) + huff * 0.5, thrash = Math.max(0, k.thrash);
  st.ph += dt * (1.5 + wave * 2.2 + thrash * 5 + bat * 0.6) * (0.15 + 0.85 * live);
  st.slither += dt * 5 * go;
  const ph = st.ph;

  // head target
  const br = Math.sin(t * 1.6);
  _t.set(k.sway + (Math.sin(t * 0.9) * 0.035 + Math.sin(ph * 2.1) * 0.05 * thrash) * live + o.hyaw * 0.06 * live,
    k.rise + (br * 0.012 + Math.sin(ph * 2.7) * 0.025 * thrash) * live,
    k.reach + Math.sin(t * 1.6 + 1) * 0.01 * live + huff * 0.04);
  if (!st.init) { st.head.x.copy(_t); st.lag.x.copy(_t); }
  const hd = st.head.step(_t, dt), lg = st.lag.step(_t, dt);
  const lash = st.lash.step(k.lash, dt);
  const sh = k.shiver * 0.004;

  const C = st.path.c;
  for (let i = 0; i < NC; i++) {
    const c = C[i], b = BASE[i], m = MOVE[i], d = DOWN[i];
    c.set(lerp(b[0] - 0.06, m[0], go), lerp(b[1], m[1], go), lerp(b[2] + 0.06, m[2], go));
    // the whole column leans after the head
    const u = Math.min(1, i / (ANCHOR + 1)), w = 1 - smooth(0.05, 1.05, u) * 0.85;
    const carry = i <= ANCHOR + 1 ? 1 : 1 - smooth(ANCHOR + 1, ANCHOR + 5, i);
    _h.lerpVectors(hd, lg, smooth(0, 0.7, u));
    c.x += _h.x * w * carry; c.z += _h.z * w * carry; c.y += _h.y * (1 - u) * (1 - u * 0.3);
    if (i <= ANCHOR) {
      // coil draws the middle of the neck back
      c.z -= 0.045 * Math.sin(u * Math.PI) * clamp(k.coil, -1, 1);
      c.x += Math.sin(ph - i * 0.7) * (0.012 + 0.015 * wave + 0.035 * thrash) * Math.sin(u * Math.PI) * live;
      c.x += Math.sin(t * 61 + i) * sh * w; c.y += Math.sin(t * 73 + i) * sh * w;
    } else {
      const u = (i - ANCHOR) / (NC - 1 - ANCHOR);
      // tighten the coil toward the anchor
      c.x = lerp(c.x, 0.1, k.tuck * 0.12); c.z = lerp(c.z, -0.2, k.tuck * 0.1);
      c.y += Math.max(0, c.y - 0.12) * k.hump * 0.6;
      const a = (0.015 + 0.02 * wave + 0.04 * thrash) * smooth(0, 0.4, u) * live;
      c.x += Math.sin(ph - i * 0.75) * a; c.y += Math.max(-0.02, Math.cos(ph * 0.8 - i * 0.6) * a); c.z += Math.cos(ph - i * 0.75) * a * 0.6;
      c.x += lash * 0.12 * smooth(0.5, 1, u); c.y += Math.abs(lash) * 0.06 * smooth(0.6, 1, u);
      // travelling slither
      c.x += Math.sin(st.slither - i * 0.9) * 0.12 * go * smooth(0, 0.3, u);
      c.y += (Math.sin(st.slither - i * 0.9 + 1) * 0.5 + 0.5) * 0.04 * go * smooth(0.1, 0.5, u);
    }
    if (fall > 0) { const w = smooth(0, 1, clamp(fall * 1.25 - (i / NC) * 0.25, 0, 1)); c.x = lerp(c.x, d[0], w); c.y = lerp(c.y, d[1], w); c.z = lerp(c.z, d[2], w); }
  }
  st.path.build();

  // head orientation
  const yaw = k.turn + o.hyaw * 0.7 * live + Math.sin(t * 0.9 + 0.6) * 0.08 * live + Math.sin(ph * 2.3) * 0.15 * thrash + Math.sin(st.slither) * 0.08 * go;
  const pitch = 0.1 + k.nod + o.hp * 0.6 * live + k.reach * 0.3 + br * 0.03 * live - huff * 0.15;
  const roll = k.cant + o.hr * live + Math.sin(t * 0.9) * 0.04 * live;
  B.skull.quaternion.setFromEuler(_e.set(pitch, yaw, roll));

  solve(st, B.skull.quaternion, fall, yaw * 0.6);
  B.skull.position.copy(st.P[0]);

  // jaw
  const gape = st.jaw.step(clamp(k.gape + o.mouth * 0.3 + huff * 0.35 + br * 0.05 * live - 0.08, -0.8, 0.6), dt);
  const ja = gape * (gape < 0 ? 0.95 : 0.42) + Math.sin(t * 50) * 0.02 * k.shiver;
  B.maw.rotation.x = ja; B.mawMid.rotation.x = ja * 0.5;

  // fins
  const fl = st.flare.step(k.flare + huff * 0.6, dt);
  for (const [s, n] of [[1, 'L'], [-1, 'R']]) B['cheek' + n].rotation.set(0, -s * (clamp(fl, -0.6, 1) * 0.3 + Math.sin(ph * 1.5 + s) * 0.06 * live), 0);
  FINS.forEach((_, i) => { const b = B['fin' + i]; b.rotation.set(-0.2 * Math.max(0, -fl) + Math.sin(ph - i) * 0.05 * live, 0, Math.sin(ph * 1.3 - i * 1.3) * (0.06 + 0.1 * wave) * live); b.scale.setScalar(1 + 0.08 * Math.max(0, fl)); });
  const tw = (0.2 + 0.2 * wave + 0.2 * go) * live;
  B.tailA.rotation.set(0.2 * live, Math.sin(ph * 1.4) * tw + lash * 0.5, 0);
  B.tailB.rotation.set(0, Math.sin(ph * 1.4 - 1) * tw * 0.8 + lash * 0.25, 0);

  clearTail(B, st.seg[NB - 1]);
  refresh(B.root);
  // keep the jaw and crest out of the ground
  const lo = st.headProbes.minY();
  if (lo < 0.02) {
    const lift = 0.02 - lo;
    B.skull.position.y += lift;
    for (let i = 0; i < 10; i++) st.seg[i].position.y += lift * (1 - smooth(0, 10, i));
    refresh(B.root);
  }
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1;
    st.barbs[i].update(dt, (j, p) => {
      p.x += s * (Math.sin(t * 2.1 - j * 0.7 + i) * 0.004 * live + Math.max(0, fl) * 0.006);
      p.z += Math.sin(t * 1.7 - j * 0.6 + i * 2) * 0.005 * live - go * 0.008 - Math.max(0, -fl) * 0.006;
    });
  }
  ctx.u.uFx.value.set(clamp(k.surge, 0, 1), 0, 0, 0);
  if (!st.init) { st.init = true; setBounds(ctx, new Probes(ctx, 600).box(new THREE.Box3())); }
}

function solve(st, headQ, fall, yaw) {
  const { P, S, T, path, W } = st;
  // absorb a little of any length mismatch so the tail stays near its mark
  const fit = clamp(path.len / (LEN * 1.02), 0.93, 1.07);
  for (let i = 0; i <= NB; i++) { path.at(boneD(i) * fit, P[i]); const r = RAD(i / NB); if (P[i].y < r) P[i].y = r; }
  // lead the neck straight out of the skull
  _z.set(0, 0, -1).applyQuaternion(headQ);
  const L0 = P[0].distanceTo(P[1]);
  for (let i = 1; i < 4; i++) P[i].lerp(_t.copy(P[0]).addScaledVector(_z, L0 * i), [0, 0.7, 0.4, 0.15][i]);
  relax(P);
  for (let i = 0; i < NB; i++) T[i].subVectors(P[Math.min(NB, i + 1)], P[Math.max(0, i - 1)]).normalize();

  // Lateral axes. The neck follows the heading of the head; the rest keeps its back to the sky.
  _h.set(Math.cos(yaw), 0, -Math.sin(yaw));
  for (let i = 0; i < NB; i++) {
    S[i].crossVectors(T[i], UP); const h = S[i].length();
    W[i] = smooth(0.3, 0.7, h) * smooth(6, 12, i);
    if (h > 1e-4) S[i].divideScalar(h); else S[i].copy(_h);
  }
  // fill steep gaps from the nearest reliable neighbour
  let last = -1;
  for (let i = 0; i < NB; i++) {
    if (W[i] > 0.5) { last = i; continue; }
    let nx = i; while (nx < NB && W[nx] <= 0.5) nx++;
    const a = last < 0 ? _h : S[last], b = nx < NB ? S[nx] : a;
    const w = last < 0 ? (nx < NB ? smooth(4, nx, i) : 0) : nx < NB ? (i - last) / (nx - last) : 0;
    _t.lerpVectors(a, b, w); S[i].lerp(_t, 1 - W[i]);
  }
  for (let i = 0; i < 8; i++) S[i].lerp(_h, 1 - smooth(2, 8, i));
  for (let i = 0; i < NB; i++) { S[i].addScaledVector(T[i], -S[i].dot(T[i])); if (S[i].lengthSq() < 1e-6) S[i].copy(i ? S[i - 1] : _h); S[i].normalize(); }
  for (let pass = 0; pass < 6; pass++) for (let i = 1; i < NB - 1; i++) { S[i].lerp(_t.addVectors(S[i - 1], S[i + 1]).multiplyScalar(0.5), 0.5); S[i].addScaledVector(T[i], -S[i].dot(T[i])).normalize(); }
  for (let i = 0; i < NB; i++) {
    _y.crossVectors(S[i], T[i]).normalize(); _z.copy(T[i]).negate();
    const b = st.seg[i]; b.position.copy(P[i]); b.quaternion.setFromRotationMatrix(_m.makeBasis(S[i], _y, _z));
    // roll onto one side when collapsed, and lay the tail fin flatter near the ground
    const tw = fall * 0.9 * (1 - smooth(4, 20, i)) + 0.6 * smooth(NB - 8, NB - 1, i) * (1 - smooth(0.15, 0.3, P[NB].y));
    if (tw) b.quaternion.multiply(_q.setFromAxisAngle(ZAX, tw));
  }
  // ease the first rings into the skull
  for (let i = 0; i < 7; i++) st.seg[i].quaternion.slerp(headQ, (1 - i / 7) ** 1.3);
}
const ZAX = V(0, 0, 1), _d0 = V(), _d1 = V(), _mid = V();
// Soften bends tighter than the body can take, keeping segment lengths.
function relax(P) {
  const L = P[0].distanceTo(P[1]);
  for (let it = 0; it < 6; it++) {
    for (let i = 1; i < NB; i++) {
      _d0.subVectors(P[i], P[i - 1]).normalize(); _d1.subVectors(P[i + 1], P[i]).normalize();
      const lim = Math.cos(Math.min(0.6, (L / RAD(i / NB)) * 0.55)), cs = _d0.dot(_d1);
      if (cs < lim) { _mid.addVectors(P[i - 1], P[i + 1]).multiplyScalar(0.5); P[i].lerp(_mid, Math.min(0.5, (lim - cs) * 4)); }
    }
    for (let i = 1; i <= NB; i++) { _d0.subVectors(P[i], P[i - 1]).setLength(L); P[i].addVectors(P[i - 1], _d0); const r = RAD(i / NB); if (P[i].y < r) P[i].y = r; }
  }
}
// Pitch the tail fin up about a horizontal axis until its prongs clear the ground.
const TAIL_TIPS = [V(0.06, 0.16, -0.28), V(-0.06, 0.16, -0.28), V(0.08, 0, -0.32), V(-0.08, 0, -0.32), V(0.06, -0.16, -0.27), V(-0.06, -0.16, -0.27)];
const _tq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _ax = V();
function clearTail(B, parent) {
  const A = B.tailA; _pq.copy(parent.quaternion); _tq.multiplyQuaternions(_pq, A.quaternion);
  _t.copy(A.position).applyQuaternion(_pq).add(parent.position);
  let lo = 9; for (const p of TAIL_TIPS) lo = Math.min(lo, _h.copy(p).applyQuaternion(_tq).y + _t.y);
  if (lo >= 0.01) return;
  _z.set(0, 0, -1).applyQuaternion(_tq); _ax.crossVectors(_z, UP); if (_ax.lengthSq() < 1e-6) return; _ax.normalize();
  for (let i = 0; i < 16 && lo < 0.01; i++) {
    _tq.premultiply(_q.setFromAxisAngle(_ax, 0.08));
    lo = 9; for (const p of TAIL_TIPS) lo = Math.min(lo, _h.copy(p).applyQuaternion(_tq).y + _t.y);
  }
  A.quaternion.copy(_pq.invert()).multiply(_tq);
}

const def = {
  id: 'gyarados', size: 3.8, height: 1, radius: 0.42, center: 0.48,
  base: { c: 0x3aa6f0, c2: 0x2a80d8 },
  colors: { belly: { c: 0xfbeaa8, c2: 0xe8c880 }, crest: { c: 0x3f86b0, c2: 0x2c5f94 }, fin: { c: 0xffffff, c2: 0xc8d0e8 }, back: 0x2a78cc, ray: 0x9aa2bc, ink: 0x14305a },
  shiny: { base: { c: 0xe8485a, c2: 0xc02c48 }, belly: { c: 0xfbeed0, c2: 0xecd8b0 }, crest: { c: 0xb83a80, c2: 0x8a2462 }, back: 0xb02848, ink: 0x5a1020 },
  line: 0x101c38, ao: 0xb0b0e0, glow: 0x70c8ff,
  shade: { rim: 0.35, soft: 0.2, ramp: -0.1, spec: 0 },
  glslHead: HEAD, glsl: FRAG,
  build(S) {
    S.bone('skull', 'root', [0, 0, 0]);
    S.bone('maw', 'skull', H(0, 0, ZH).toArray()); S.bone('mawMid', 'skull', H(0, 0, ZH).toArray());
    S.both(() => { S.bone('cheekL', 'skull', CHEEK.toArray()); BARB_B.forEach((n, i) => S.bone(n, i ? BARB_B[i - 1] : 'skull', BARB[i].toArray())); });
    for (let i = 0; i < NB; i++) S.bone(segName(i), 'root', [0, 0, -boneD(i)]);
    FINS.forEach((_, i) => { const d = finD(i); S.bone('fin' + i, segName(finBone(i)), [0, RAD(d / LEN) * 0.8, -d]); });
    S.bone('tailA', segName(NB - 1), [0, 0, -LEN - 0.02]); S.bone('tailB', 'tailA', [0, 0, -LEN - 0.14]);
    S.eyes({ at: EYE.toArray(), n: EYE_N.toArray(), color: 0xe02030, color2: 0xff6040, color3: 0x700818 });
    S.mouth({ at: [0, 0, 0], n: [0, 0, 1], none: true, inside: 0x8a2a3a, tongue: 0xf0a0b0 });
  },
  surfaceGeo: buildGeo,
  attach(ctx) { rig(ctx); return {}; },
  mouthAt: H(0, -0.25, 0.85).toArray(), mouthBone: 'skull',
  anim: {
    plan: 'serpent', pose, clips, fast, fidgets, fall: 'none',
    battle: K.pose({ reach: 0.04, rise: -0.03, coil: 0.4, nod: 0.08, flare: 0.5, wave: 0.4, angry: 0.7, gape: 0.1 }),
    windup: K.pose(wind), strike: K.pose(strike),
  },
};
export default withSurface(creature(def));
