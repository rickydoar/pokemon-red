import * as c from '../../../../../hd/world/civic/common.js';
import { PAL, tuft, leaf, lantern } from '../../../../../hd/town/parts.js';
import { FX, CFX, HP, TAU, qn, mix, mul, blk, curve, sag } from './kit.js';

// Props made for this area. Authored at the origin of K, facing +Z.

const WOOD = 0xa8744a, DARK = 0x7a5034;

/** Classic two-rail meadow fence. */
export function fence(W, K, pts, col = WOOD, o = {}) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.3));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  out.push(pts[pts.length - 1]);
  out.forEach(([x, z], i) => {
    const y = W.H(x, z), q = out[Math.min(i + 1, out.length - 1)], r = out[Math.max(0, i - 1)], a = Math.atan2(-(q[1] - r[1]), q[0] - r[0]);
    K.mat(K.vary(mul(col, 0.85), 0.08), 'wood'); K.rbox(x, y + 0.4, z, 0.2, 1.5, 0.2, K.rnd(-0.03, 0.03), a, K.rnd(-0.03, 0.03), { ao: 0.3, b: 0.03 });
    K.push(x, y + 1.15, z, a + Math.PI / 4); K.lathe(0, 0, 0, [[0.14, 0], [0, 0.1]], 4); K.pop();
    if (!i) return;
    const [px, pz] = out[i - 1], py = W.H(px, pz);
    for (const h of o.rails || [0.45, 0.9]) { K.mat(K.vary(col, 0.08), 'wood'); K.beam([px, py + h, pz], [x, y + h + K.rnd(-0.03, 0.03), z], 0.08, 0.15, { ext: 0.12, b: 0.02 }); }
  });
  W.wallLine(pts, 0.15, 0, o.solid !== false);
}

/** Splits a polyline into the runs that stay clear. */
export function runs(W, pts, test, min = 3) {
  const res = []; let cur = [];
  const flush = () => { if (cur.length >= min) res.push(cur); cur = []; };
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2));
    for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      if (test(x, z)) cur.push([x, z]); else flush();
    }
  }
  flush();
  return res;
}

// ---------------- orchard ----------------
/** Fruit tree: trunk in the kit, crown in the shared foliage. */
export function fruitTree(W, K, x, z, col, s = 1) {
  const y = W.H(x, z);
  K.push(x, y, z, K.R() * TAU, 0, 0, s);
  K.mat(K.vary(0x80604a, 0.08), 'wood');
  K.tube(curve([[0, -0.4, 0], [0.06, 0.7, 0], [-0.05, 1.5, 0.04], [0, 2.2, 0]], 6), (t) => 0.24 - t * 0.12, 7);
  K.mat(0xf0eadc, 'plaster'); K.cyl(0, -0.1, 0, 0.25, 0.225, 0.7, 7, { top: false });
  const lobes = [[0, 3.2, 0, 1.35]];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + K.rnd(-0.3, 0.3), d = K.rnd(0.95, 1.2), L = [Math.cos(a) * d, K.rnd(2.5, 2.9), Math.sin(a) * d, K.rnd(0.9, 1.05)];
    lobes.push(L);
    if (i < 4) { K.mat(0x80604a, 'wood'); K.tube(curve([[0, 1.5, 0], [L[0] * 0.5, 2.0, L[2] * 0.5], [L[0], L[1], L[2]]], 4), (t) => 0.1 - t * 0.06, 5); }
  }
  for (const [lx, ly, lz, r] of lobes) {
    K.mat(0x3f7a3c, 'leaf', FX.leaf); K.ball(lx, ly, lz, r * 0.75, r * 0.62, r * 0.75, 8, 5, { ao: 0.4 });
    const w = K.world(lx, ly, lz); W.fol.clump(w.x, w.y, w.z, r * 1.25 * s, { pal: 1, size: 1.0 * s });
  }
  K.mat(col, 'plain', FX.gloss);
  const n = qn(4, 0.5);
  for (const [lx, ly, lz, r] of lobes.slice(1)) for (let i = 0; i < n; i++) {
    const a = Math.atan2(lz, lx) + K.rnd(-1.1, 1.1), e = K.rnd(-0.7, 0.35), d = r * 1.12;
    K.col(K.vary(col, 0.12)); K.ball(lx + Math.cos(a) * Math.cos(e) * d, ly + Math.sin(e) * d * 0.85, lz + Math.sin(a) * Math.cos(e) * d, 0.14, 0.13, 0.14, 6, 4, { ao: 0.2 });
  }
  for (let i = 0; i < 3; i++) K.ball(Math.cos(i * 2.3) * 1.2, 0.08, Math.sin(i * 2.3) * 1.2, 0.11, 0.1, 0.11, 6, 4);
  K.pop();
  W.take(x, z, 2.2);
}

export function fruitCrate(K, col) {
  K.mat(0xc08a55, 'planks'); K.box(0, 0.2, 0, 0.85, 0.4, 0.6, { b: 0.02, grain: 0 });
  K.mat(0x9a6a40, 'wood'); for (const s of [-1, 1]) K.box(s * 0.4, 0.21, 0, 0.07, 0.44, 0.64, { b: 0.01 });
  K.mat(col, 'plain', FX.gloss);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { K.col(K.vary(col, 0.12)); K.ball(-0.29 + i * 0.19, 0.44, -0.17 + j * 0.17, 0.1, 0.1, 0.1, 6, 4); }
}

/** One leek. */
export function leek(K, x, y, z, s = 1) {
  K.push(x, y, z, K.R() * TAU, K.rnd(-0.08, 0.08), K.rnd(-0.08, 0.08), s);
  K.mat(0xf6f4e4); K.cyl(0, -0.05, 0, 0.06, 0.055, 0.4, 6, { top: false, k0: 0.8 });
  K.mat(0xb8d878); K.cyl(0, 0.35, 0, 0.055, 0.05, 0.2, 6, { top: false });
  for (let i = 0; i < 5; i++) leaf(K, 0, 0.45 + i * 0.03, 0, (i % 2 ? 0 : Math.PI) + i * 0.25, 0.75 - i * 0.05, 0.13, 1.5, 0.9, i % 2 ? 0x4f9a48 : 0x62aa50, 0.05);
  K.pop();
}
export function leekPatch(W, K, x, z, ry, w, d) {
  const y = W.H(x, z);
  K.push(x, y, z, ry);
  K.mat(PAL.soil, 'soil'); K.box(0, -0.1, 0, w, 0.5, d, { b: 0.05 });
  K.mat(WOOD, 'wood'); for (const s of [-1, 1]) { K.box(0, 0.05, (s * d) / 2, w + 0.16, 0.4, 0.14); K.box((s * w) / 2, 0.05, 0, 0.14, 0.4, d); }
  const rows = Math.round(d / 0.85), per = Math.round(w / 0.65);
  for (let r = 0; r < rows; r++) {
    const rz = -d / 2 + ((r + 0.5) * d) / rows;
    K.mat(mul(PAL.soil, 1.2), 'soil'); K.push(0, 0.14, rz, 0, 0, 0, [1, 0.4, 1]); K.rod([-w / 2 + 0.2, 0, 0], [w / 2 - 0.2, 0, 0], 0.3, 0.3, 6); K.pop();
    for (let i = 0; i < per; i++) if (K.R() > 0.08) leek(K, -w / 2 + ((i + 0.5) * w) / per + K.rnd(-0.05, 0.05), 0.22, rz, K.rnd(1.3, 1.7));
  }
  K.pop();
  W.A.rect(x, z, w / 2, d / 2, ry); W.mow(x, z, w / 2 + 0.2, d / 2 + 0.2, ry); W.take(x, z, Math.max(w, d) / 2 + 0.5);
}
export function leekBundle(K) {
  for (let i = 0; i < 5; i++) { K.push(-0.5, 0.08 + (i > 2 ? 0.1 : 0), (i % 3) * 0.12 - 0.12 + (i > 2 ? 0.06 : 0), 0, 0, -HP); leek(K, 0, 0, 0, 1.1); K.pop(); }
  K.mat(0xc8503a, 'rope'); K.push(-0.25, 0.13, 0, 0, 0, HP); K.torus(0, 0, 0, 0.17, 0.025, 10, 4); K.pop();
}

/** Wheelbarrow. */
export function barrow(K, col = 0x4f8a6a) {
  K.mat(col, 'plain', CFX.enamel); K.push(0, 0.45, 0, 0, 0, 0, [0.8, 1, 1.2]); K.lathe(0, 0, 0, [[0, 0], [0.35, 0], [0.55, 0.4], [0.5, 0.4], [0.32, 0.05, 0.6], [0, 0.05, 0.6]], 10); K.pop();
  K.mat(WOOD, 'wood'); for (const s of [-1, 1]) { K.beam([s * 0.12, 0.3, 0.8], [s * 0.35, 0.7, -1.1], 0.06, 0.06); K.beam([s * 0.28, 0.55, -0.4], [s * 0.3, 0, -0.45], 0.06, 0.06); }
  K.push(0, 0.28, 0.8, HP); K.mat(0x3a3a40); K.torus(0, 0, 0, 0.24, 0.06, 12, 5); K.mat(0xc8c8c8); c.disc(K, 0, 0, -0.03, 0.2, 0.06, 10, 0); K.pop();
}

// ---------------- clover ----------------
/** Four-leaf clover emblem on the XY plane. */
export function clover(K, x, y, z, r, col = 0x4fae48, d = 0.06) {
  K.mat(col, 'plain', CFX.enamel);
  for (let i = 0; i < 4; i++) {
    K.push(x, y, z, 0, 0, (i / 4) * TAU + Math.PI / 4);
    const pts = Array.from({ length: 14 }, (_, k) => { const t = (k / 14) * TAU, hx = 16 * Math.sin(t) ** 3, hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); return [(hx / 34) * r, ((hy + 17) / 30) * r]; });
    K.extrude(pts, 0, d, { b: d * 0.3 }); K.pop();
  }
  K.tube(curve([[x, y, z + d / 2], [x + r * 0.1, y - r * 0.7, z + d / 2], [x + r * 0.4, y - r * 1.2, z + d / 2]], 5), r * 0.07, 5);
}
/** Mossy boulder crowned with a clover. */
export function cloverStone(K) {
  c.rock(K, 0, 1.0, 0, 1.25, 1.9, 0.8, 0xb4ae9c, { ry: 0, sq: 0.8, n: 11 });
  c.rock(K, 1.3, 0.2, 0.4, 0.7, 0.6, 0.6, 0x9a988e); c.rock(K, -1.25, 0.15, 0.5, 0.6, 0.5, 0.55, 0xb0aa9c);
  K.mat(0x78a848, 'leaf', FX.leaf); K.ball(0.1, 2.75, 0, 0.85, 0.3, 0.6, 10, 5, { wob: 0.2 }); K.ball(-0.7, 0.1, 0.6, 0.8, 0.25, 0.5, 8, 4, { wob: 0.2 });
  K.mat(0x6e6a60, 'stone'); c.disc(K, 0, 1.55, 0.55, 0.95, 0.3, 20, 0.05);
  K.mat(0xd8d0b8, 'stone'); c.disc(K, 0, 1.55, 0.8, 0.82, 0.08, 20, 0.02);
  clover(K, 0, 1.65, 0.88, 0.62, 0x4fb04a, 0.08);
  K.mat(0x4f8a3a); K.tube(curve([[0.1, 2.8, 0], [0.2, 3.4, 0], [0.1, 3.9, 0.1]], 6), 0.06, 6);
  K.push(0.1, 4.1, 0.15, 0, -0.3); clover(K, 0, 0, 0, 0.7, 0x6cc850, 0.1); K.pop();
}
/** Carpet of clover leaves and heads. */
export function cloverPatch(W, K, cx, cz, r, n) {
  for (let i = 0; i < qn(n); i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = W.H(x, z) + K.rnd(0.3, 0.5), s = K.rnd(0.14, 0.22), rot = K.R() * 3;
    K.mat(K.vary(mix(0x3f8a3c, 0x7ab84a, K.R()), 0.08), 'plain', FX.leaf);
    const ctr = K.v(x, y, z, 0, 1, 0, 0, 0, 0.7);
    for (let k = 0; k < 3; k++) {
      const b = rot + (k * TAU) / 3, P = (o, l) => K.v(x + Math.cos(b + o) * s * l, y + 0.03, z + Math.sin(b + o) * s * l, 0, 1, 0, 0, 0, 1.1);
      const p1 = P(-0.6, 0.8), p2 = P(-0.25, 1.1), p3 = P(0.25, 1.1), p4 = P(0.6, 0.8);
      K.otri(ctr, p1, p2); K.otri(ctr, p2, p3); K.otri(ctr, p3, p4);
    }
    if (i % 3 === 0) { K.mat(K.pick([0xffffff, 0xf0a0d0, 0xe890c8])); K.ball(x + 0.1, y + 0.2, z, 0.09, 0.1, 0.09, 5, 3); }
  }
}

// ---------------- picnic ----------------
export function picnicBasket(K) {
  K.mat(0xc8944e, 'thatch'); K.box(0, 0.2, 0, 0.7, 0.4, 0.48, { b: 0.05, ao: 0.3 });
  K.mat(0xb07c40, 'thatch'); K.rbox(-0.18, 0.43, 0, 0.36, 0.06, 0.52, 0, 0, 0, { b: 0.02 }); K.rbox(0.3, 0.55, 0, 0.36, 0.06, 0.52, 0, 0, 1.1, { b: 0.02 });
  K.mat(0x9a6a38, 'wood'); K.torus(0, 0.42, 0, 0.26, 0.025, 10, 4, Math.PI);
  K.mat(0xe86a5a, 'gingham'); K.rbox(0.15, 0.36, 0.25, 0.3, 0.2, 0.02, 0.2, 0, 0.1, { b: 0 });
  K.mat(0xd89a50, 'clay'); K.rod([0.1, 0.3, 0], [0.25, 0.85, 0.05], 0.05, 0.04, 6);
}
/** Blanket with a spread. Follows the ground. */
export function picnic(W, K, x, z, ry, col, kind = 0) {
  const w = 3.4, d = 2.7, cs = Math.cos(ry), sn = Math.sin(ry);
  const P = (u, v, h = 0.06) => { const X = x + u * cs + v * sn, Z = z - u * sn + v * cs; return [X, W.H(X, Z) + h, Z]; };
  K.mat(col, 'gingham'); K.us *= 0.6;
  K.grid(6, 5, (u, v) => P((u - 0.5) * w, (0.5 - v) * d, 0.07 + Math.sin(u * 9 + v * 5) * 0.01), { n: () => [0, 1, 0], su: w, sv: d });
  K.mat(0xfff6e6, 'cloth');
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { const u = -w / 2 + ((i + 0.5) * w) / 14, a = P(u - 0.04, (s * d) / 2), b = P(u + 0.04, (s * d) / 2), e = P(u, s * (d / 2 + 0.12), 0.04); K.face([a, b, e], [0, 1, 0]); }
  W.mow(x, z, w / 2 + 0.5, d / 2 + 0.5, ry);
  K.push(x, W.H(x, z) + 0.07, z, ry, 0, 0, 1.2);
  K.push(-0.8, 0, -0.5, 0.3); picnicBasket(K); K.pop();
  const plate = (px, pz) => { K.mat(0xffffff, 'plain', FX.gloss); K.lathe(px, 0, pz, [[0.12, 0], [0.2, 0.03], [0.12, 0.02], [0, 0.02]], 12); };
  plate(0.3, 0.4); plate(0.9, -0.3); plate(-0.4, 0.5);
  // sandwiches
  for (let i = 0; i < 3; i++) { K.push(0.3 + (i - 1) * 0.07, 0.03 + i * 0.05, 0.4, i * 1.2); K.mat(0xf0d8a0); c.slab(K, [[-0.1, -0.08], [0.1, -0.08], [0, 0.1]], 0, 0.05, { b: 0 }); K.mat(0x6ab84a); c.slab(K, [[-0.11, -0.09], [0.11, -0.09], [0, 0.11]], 0.02, 0.03, { b: 0 }); K.pop(); }
  if (kind === 0) {
    // watermelon slices
    for (let i = 0; i < 3; i++) { K.push(0.85 + i * 0.06, 0.05, -0.38 + i * 0.08, 0.4 + i * 0.3, -0.9); K.mat(0x3f8a3a); K.extrude(Array.from({ length: 9 }, (_, k) => [Math.cos((k / 8) * Math.PI) * 0.15, Math.sin((k / 8) * Math.PI) * 0.15]), 0, 0.04, { b: 0 }); K.mat(0xf04a5a); K.extrude(Array.from({ length: 9 }, (_, k) => [Math.cos((k / 8) * Math.PI) * 0.125, Math.sin((k / 8) * Math.PI) * 0.125]), -0.005, 0.045, { b: 0 }); K.pop(); }
  } else {
    // cake
    K.mat(0xfff0e0); K.cyl(0.9, 0.02, -0.3, 0.16, 0.16, 0.14, 12); K.mat(0xf08aa8, 'plain', FX.gloss); K.cyl(0.9, 0.15, -0.3, 0.165, 0.16, 0.04, 12);
    K.mat(0xe8303a, 'plain', FX.gloss); for (let i = 0; i < 5; i++) K.ball(0.9 + Math.cos(i * 1.26) * 0.1, 0.21, -0.3 + Math.sin(i * 1.26) * 0.1, 0.03, 0.035, 0.03, 5, 3);
  }
  for (let i = 0; i < 3; i++) { K.mat([0xe8402e, 0xf59a2a, 0x8ac84a][i], 'plain', FX.gloss); K.ball(-0.46 + (i % 2) * 0.12, 0.1 + (i === 2 ? 0.08 : 0), 0.46 + (i === 2 ? 0.06 : i * 0.05), 0.07, 0.07, 0.07, 7, 5); }
  // jug and cups
  K.mat(0xffe070, 'plain', FX.gloss); K.lathe(0.1, 0, -0.4, [[0.1, 0], [0.12, 0.15], [0.08, 0.28], [0.1, 0.34], [0, 0.3]], 10);
  for (const [px, pz, cc] of [[0.5, -0.6, 0x5aa8d8], [-0.2, -0.1, 0xf08a60], [1.1, 0.5, 0x6ab86a]]) { K.mat(cc, 'plain', FX.gloss); K.cyl(px, 0, pz, 0.05, 0.065, 0.13, 8); }
  // cushions
  for (const [px, pz, cc] of [[-1.0, 0.6, 0xf6c445], [1.05, 0.75, 0x8ac0e8]]) { K.mat(cc, 'cloth'); K.push(px, 0.08, pz, 0.6); K.box(0, 0, 0, 0.5, 0.16, 0.5, { b: 0.07 }); K.pop(); }
  K.pop();
  W.take(x, z, 2.4);
}
export function parasol(K, col, h = 2.6, r = 1.6) {
  K.push(0, 0, 0, 0, 0.12, 0.08);
  K.mat(0xf4ecd8, 'wood'); K.rod([0, -0.3, 0], [0, h + 0.15, 0], 0.035, 0.03, 6);
  const n = 8;
  for (let i = 0; i < n; i++) {
    K.mat(i % 2 ? 0xfff6e6 : col, 'cloth');
    K.grid(2, 3, (u, v) => { const a = ((i + u) / n) * TAU, q = 0.02 + v * r; return [Math.cos(a) * q, h - v * 0.6 - Math.sin(u * Math.PI) * 0.06 * v + Math.sin(v * Math.PI) * 0.1, Math.sin(a) * q]; }, { two: true });
    K.grid(2, 1, (u, v) => { const a = ((i + u) / n) * TAU; return [Math.cos(a) * (r + 0.02), h - 0.6 - v * (0.12 + Math.sin(u * Math.PI) * 0.1), Math.sin(a) * (r + 0.02)]; }, { two: true });
  }
  K.mat(PAL.brass, 'plain', FX.gloss); K.ball(0, h + 0.12, 0, 0.07, 0.07, 0.07, 6, 4);
  K.pop();
}
export function cooler(K) {
  K.mat(0x3a8ad0, 'plain', CFX.enamel); K.box(0, 0.22, 0, 0.7, 0.44, 0.45, { b: 0.05 });
  K.mat(0xffffff, 'plain', CFX.enamel); K.box(0, 0.48, 0, 0.74, 0.1, 0.49, { b: 0.04 });
}
/** Kite caught on a line. */
export function kite(K, a, b, col) {
  K.mat(0xffffff); K.tube(sag(a, b, 1.0, 10), 0.01, 3);
  K.push(b[0], b[1], b[2], 0.5, -0.4, 0.3);
  const pts = [[0, 0.9], [0.65, 0.2], [0, -0.9], [-0.65, 0.2]];
  for (let i = 0; i < 4; i++) { K.mat(i % 2 ? 0xfff4dc : col, 'cloth'); for (const f of [1, -1]) K.face([[0, 0.2, 0], [...pts[i], 0], [...pts[(i + 1) % 4], 0]], [0, 0, f]); }
  K.swayFn = (x, y) => Math.max(0, -y - 0.9) * 0.15;
  K.mat(col, 'cloth'); for (let i = 0; i < 6; i++) K.ball(Math.sin(i) * 0.15, -1.1 - i * 0.35, 0, 0.1, 0.06, 0.03, 5, 3);
  K.swayFn = null; K.pop();
}

// ---------------- water ----------------
/** Walkable jetty along +Z with its deck at y=0. */
export function jetty(K, len, hw) {
  const n = Math.round(len / 0.4);
  for (let i = 0; i < n; i++) { K.mat(K.vary(0xbf8c5c, 0.1), 'wood'); K.box(K.rnd(-0.04, 0.04), -0.05, ((i + 0.5) * len) / n, hw * 2 + K.rnd(-0.05, 0.12), 0.1, len / n - 0.03, { b: 0.02, skip: 'y' }); }
  K.mat(DARK, 'wood'); for (const s of [-0.8, 0.8]) blk(K, s * hw, -0.22, len / 2, 0.16, 0.24, len);
  const m = 4, step = (len - 0.6) / m;
  for (let i = 0; i <= m; i++) for (const s of [-1, 1]) {
    const d = 0.3 + i * step, end = i === m, x = s * (hw + 0.1);
    K.mat(0x8a6040, 'wood'); K.cyl(x, -3, d, 0.15, 0.13, 3 + (end ? 2.3 : 0.9), 8, { k0: 0.5 });
    if (end) { lantern(K, x, 2.65, d, 1.4); K.mat(PAL.rope, 'rope'); K.cyl(x, 1.0, d, 0.16, 0.16, 0.2, 8); }
    else { K.mat(PAL.rope, 'rope'); K.tube(sag([x, 0.8, d], [x, 0.8, d + step], 0.25, 6), 0.03, 4); K.cyl(x, 0.72, d, 0.16, 0.16, 0.14, 8); }
  }
}
/** Tall cattails. */
export function cattails(K, x, y, z, n = 7, h = 1.8) {
  K.phase = K.R();
  for (let i = 0; i < qn(n); i++) {
    const a = K.R() * TAU, d = K.R() * 0.5, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, hh = h * K.rnd(0.7, 1.15), lx = K.rnd(-0.2, 0.2), lz = K.rnd(-0.2, 0.2);
    K.swayFn = (u, v) => Math.max(0, (v - y) / h) * 0.08;
    K.mat(0x5a8a3a); K.tube([[px, y - 0.3, pz], [px + lx * 0.5, y + hh * 0.5, pz + lz * 0.5], [px + lx, y + hh, pz + lz]], 0.018, 3);
    K.mat(K.vary(0x7a4a2a, 0.1), 'cloth'); K.rod([px + lx * 0.8, y + hh * 0.78, pz + lz * 0.8], [px + lx * 0.95, y + hh * 0.95, pz + lz * 0.95], 0.055, 0.05, 6, { bottom: true });
    K.swayFn = null;
    if (i % 2) leaf(K, px, y - 0.1, pz, a, hh * 0.9, 0.1, 1.6, 0.7, 0x6a9a40, 0.08);
  }
}
export function tackleBox(K) {
  K.mat(0x3f8a6a, 'plain', CFX.enamel); K.box(0, 0.15, 0, 0.55, 0.3, 0.32, { b: 0.03 });
  K.mat(0xe8c060, 'plain', FX.gloss); K.box(0, 0.25, 0.165, 0.1, 0.06, 0.02, { b: 0 }); K.torus(0, 0.3, 0, 0.1, 0.015, 6, 3, Math.PI);
}

// ---------------- garden ----------------
/** Tall flowering arch spanning X, high enough for the camera. */
export function gardenArch(W, C, half = 3.2, h = 5.2, bloom = [0xff8ab0, 0xffffff, 0xffc0d8]) {
  const { K } = C, path = (z) => [[-half, 0, z], [-half, h, z], ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI - ((i + 1) / 12) * Math.PI; return [Math.cos(a) * half, h + Math.sin(a) * 1.5, z]; }), [half, h, z], [half, 0, z]];
  K.mat(0xfbf3e0, 'wood');
  for (const z of [-0.4, 0.4]) K.tube(path(z), 0.07, 6);
  const A = path(-0.4), B = path(0.4);
  for (let i = 1; i < A.length - 1; i++) K.rod(A[i], B[i], 0.04, 0.04, 4, { top: false });
  for (const s of [-1, 1]) { for (let y = 0.6; y < h; y += 0.7) K.rod([s * half, y, -0.4], [s * half, y + 0.3, 0.4], 0.03, 0.03, 4, { top: false }); C.circ(s * half, 0, 0.3); }
  W.fol.wrap(path(0).map((p) => K.world(...p).toArray()), 0.4, { bloom, nb: 0.22, size: 0.6 });
}
/** Clump of tall lupins and hollyhocks. */
export function spires(K, col, n = 5) {
  K.phase = K.R();
  for (let i = 0; i < qn(n); i++) {
    const a = i * 2.4, d = 0.15 + (i % 3) * 0.15, x = Math.cos(a) * d, z = Math.sin(a) * d, h = K.rnd(0.9, 1.5);
    K.swayFn = (u, v) => Math.max(0, v) * 0.05;
    K.mat(0x4a8a3a); K.rod([x, 0, z], [x, h, z], 0.02, 0.012, 3, { top: false });
    K.mat(K.vary(col, 0.1), 'plain', FX.leaf); K.lathe(x, h * 0.5, z, [[0.03, 0, 0.7], [0.1, h * 0.1, 0.85], [0.08, h * 0.3], [0, h * 0.55, 1.2]], 6);
    K.swayFn = null;
  }
  K.mat(0x4f9a3c, 'leaf', FX.leaf); tuft(K, 0, 0.2, 0, 0.5, 0.3, 0.5, 10);
}
export function haystack(K, s = 1) {
  K.push(0, 0, 0, K.R() * 6, 0, 0, s);
  K.mat(0xe6c060, 'thatch'); K.lathe(0, -0.2, 0, [[1.5, 0, 0.7], [1.6, 0.8, 0.9], [1.3, 1.7], [0.7, 2.4, 1.1], [0, 2.7, 1.1]], 14, { crease: 0 });
  K.mat(DARK, 'wood'); K.rod([0, 2.4, 0], [0, 3.3, 0], 0.06, 0.05, 6);
  K.pop();
}
