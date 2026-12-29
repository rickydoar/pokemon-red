import { mul, mix, curve, roundRect, archPts, sag, chamferRect } from '../../town/kit.js';
import { PAL, FLOWERS, bush, tuft, flower, pot, lantern } from '../../town/parts.js';
import { QUALITY } from '../../shared.js';
import { F } from './mat.js';
import { ART } from './art.js';

// Furniture and small props. Each is authored at the origin of the current frame, facing +Z.
const HP = Math.PI / 2;
export const WOOD = 0xb87848, WOOD_D = 0x8a5434, WOOD_L = 0xd49a62;
export const BOOKS = [0xc8483c, 0x3f78b8, 0x4f9a5a, 0xe0a83a, 0x8a5aa8, 0x3a9a98, 0xe07a4a, 0x9a4a5a, 0xe8dcc0, 0x4a5a90];

/** Soft upholstered cushion: a rounded slab with a gentle bulge. */
export function cushion(K, x, y, z, w, h, d, col, puff = 0.25, fx = F.velvet) {
  K.mat(col, 'cloth', fx);
  const e = 0.28 + puff * 0.5, sp = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  const q = QUALITY.low ? 0.6 : 1, nu = Math.round(20 * q), nv = Math.round(12 * q);
  K.grid(nu, nv, (u, v) => {
    const a = u * Math.PI * 2 + 0.0001, b = (v - 0.5) * Math.PI * 0.999, cb = Math.cos(b);
    const cx = sp(cb, e) * sp(Math.cos(a), e), cz = sp(cb, e) * sp(Math.sin(a), e), cy = sp(Math.sin(b), e + 0.15);
    return [x + cx * w / 2, y + cy * h / 2, z + cz * d / 2, 0.74 + 0.32 * Math.min(1, v * 1.3)];
  }, { su: w * 2, sv: h + d });
}
/** Throw pillow standing in the XY plane, pinched at the corners. */
export function pillow(K, x, y, z, w, h, t, col, ry = 0, rx = 0, rz = 0, stripe) {
  K.push(x, y, z, ry, rx, rz);
  K.mat(col, 'cloth', F.velvet);
  const f = (u, v, sg) => { const a = u * 2 - 1, b = v * 2 - 1, bulge = Math.pow(Math.max(0, (1 - a * a) * (1 - b * b)), 0.55); return [a * w / 2 * (1 - 0.08 * (1 - b * b)), b * h / 2 * (1 - 0.08 * (1 - a * a)), sg * bulge * t / 2, 0.8 + 0.25 * bulge + 0.08 * b]; };
  for (const sg of [1, -1]) {
    if (stripe) K.cells(10, 8, (u, v) => f(u, v, sg), (i) => (i % 4 === 1 || i % 4 === 2 ? stripe : col));
    else K.grid(8, 8, (u, v) => f(u, v, sg), { su: w, sv: h });
  }
  K.pop();
}

export function leg(K, x, z, h, r = 0.05, col = WOOD) {
  K.mat(col, 'wood');
  K.lathe(x, 0, z, [[r * 0.7, 0, 0.75], [r * 0.8, h * 0.1], [r * 0.65, h * 0.15], [r, h * 0.55], [r * 1.25, h * 0.62], [r * 0.8, h * 0.68], [r, h * 0.75], [r, h]], 8);
}

export function table(K, w, d, h = 0.85, col = WOOD, o = {}) {
  K.mat(col, 'wood', F.floor);
  K.push(0, h, 0, 0, -HP); K.extrude(roundRect(w, d, o.r ?? 0.12, 5), -0.07, 0, { b: 0.025 });
  K.col(mul(col, 0.8)); K.extrude(roundRect(w - 0.06, d - 0.06, o.r ?? 0.12, 5), -0.1, -0.06, { b: 0.015 }); K.pop();
  K.mat(mul(col, 0.82), 'wood'); K.box(0, h - 0.17, 0, w - 0.32, 0.14, d - 0.32, { b: 0.02 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = a * (w / 2 - 0.2), z = b * (d / 2 - 0.2);
    leg(K, x, z, h - 0.24, o.leg ?? 0.06, mul(col, 0.9));
    K.box(x, h - 0.18, z, (o.leg ?? 0.06) * 2.3, 0.18, (o.leg ?? 0.06) * 2.3, { b: 0.015 });
  }
}

export function roundTable(K, r, h = 0.85, col = WOOD) {
  K.mat(col, 'wood', F.floor); K.lathe(0, h - 0.08, 0, [[0, 0], [r - 0.03, 0], [r, 0.03], [r, 0.06], [r - 0.02, 0.08], [0, 0.08]], 28);
  K.mat(mul(col, 0.85), 'wood');
  K.lathe(0, 0.1, 0, [[0.12, 0], [0.08, 0.15], [0.11, 0.25], [0.06, h * 0.5], [0.08, h - 0.3], [0.2, h - 0.18]], 10);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; K.tube(curve([[0, 0.2, 0], [Math.cos(a) * r * 0.4, 0.12, Math.sin(a) * r * 0.4], [Math.cos(a) * r * 0.65, 0.03, Math.sin(a) * r * 0.65]], 6), 0.05, 6); }
}

export function chair(K, col = WOOD, seat = 0xd8604a) {
  K.mat(col, 'wood');
  for (const a of [-1, 1]) {
    K.lathe(a * 0.21, 0, 0.21, [[0.022, 0, 0.8], [0.03, 0.2], [0.04, 0.3], [0.03, 0.34], [0.035, 0.48]], 8);
    K.tube(curve([[a * 0.22, 0, -0.27], [a * 0.21, 0.48, -0.21], [a * 0.21, 0.8, -0.24], [a * 0.22, 1.1, -0.3]], 8), 0.03, 6);
    K.ball(a * 0.22, 1.12, -0.3, 0.04, 0.04, 0.04, 8, 5);
    K.rod([a * 0.21, 0.2, -0.24], [a * 0.21, 0.2, 0.21], 0.016, 0.016, 5);
  }
  K.rod([-0.21, 0.26, 0.21], [0.21, 0.26, 0.21], 0.016, 0.016, 5);
  K.push(0, 0.51, 0, 0, -HP); K.extrude(roundRect(0.54, 0.52, 0.08, 3), -0.06, 0, { b: 0.02 }); K.pop();
  K.push(0, 0.98, -0.28, 0, -0.18);
  K.extrude([[-0.25, 0], [0.25, 0], [0.25, 0.1], [0.12, 0.14], [0, 0.15], [-0.12, 0.14], [-0.25, 0.1]], -0.025, 0.025, { b: 0.015 });
  K.pop();
  for (const x of [-0.12, -0.04, 0.04, 0.12]) K.rod([x, 0.52, -0.22], [x, 1.0, -0.28], 0.014, 0.014, 5);
  K.rod([-0.21, 0.66, -0.235], [0.21, 0.66, -0.235], 0.018, 0.018, 5);
  if (seat) cushion(K, 0, 0.55, 0.02, 0.48, 0.1, 0.46, seat, 0.3);
}

export function stool(K, col = WOOD, seat = 0x5a8ac8, h = 0.55) {
  K.mat(col, 'wood'); K.cyl(0, h - 0.06, 0, 0.22, 0.22, 0.06, 14);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], [Math.cos(a) * 0.12, h - 0.05, Math.sin(a) * 0.12], 0.025, 0.03, 6); }
  if (seat) cushion(K, 0, h + 0.03, 0, 0.42, 0.1, 0.42, seat, 0.8);
}

export function sofa(K, w, col, pillows = [0xf0b848, 0xf4e8d0], o = {}) {
  const d = o.d ?? 1.05;
  for (const a of [-1, 1]) for (const b of [-1, 1]) leg(K, a * (w / 2 - 0.16), b * (d / 2 - 0.14), 0.2, 0.05, WOOD_D);
  K.mat(mul(col, 0.85), 'cloth', F.velvet); K.box(0, 0.31, 0, w - 0.12, 0.26, d - 0.08, { b: 0.08, ao: 0.2 });
  K.box(0, 0.68, -d / 2 + 0.14, w - 0.14, 0.9, 0.26, { b: 0.11, ao: 0.2 });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.14);
    K.mat(col, 'cloth', F.velvet); K.box(x, 0.45, 0, 0.26, 0.54, d - 0.02, { b: 0.09, ao: 0.25 });
    K.push(x + s * 0.02, 0.73, -d / 2 + 0.04, 0, HP);
    K.lathe(0, 0, 0, [[0, 0], [0.12, 0.01], [0.16, 0.06], [0.16, d - 0.1], [0.14, d - 0.04], [0.08, d - 0.02], [0, d - 0.02]], 14); K.pop();
    K.col(mul(col, 0.75)); K.ball(x + s * 0.02, 0.73, d / 2 + 0.02, 0.03, 0.03, 0.015, 8, 4);
  }
  const n = Math.max(1, Math.round((w - 0.5) / 0.95)), cw = (w - 0.56) / n;
  for (let i = 0; i < n; i++) {
    const x = -((n - 1) / 2) * cw + i * cw;
    cushion(K, x, 0.52, 0.1, cw + 0.01, 0.22, d - 0.24, col, 0.1);
    K.push(x, 0.88, -d / 2 + 0.34, 0, -0.16); cushion(K, 0, 0, 0, cw, 0.62, 0.24, mix(col, 0xffffff, 0.05), 0.2);
    K.mat(mul(col, 0.7), 'cloth'); for (const b of [-0.2, 0.2]) if (cw > 0.6) K.ball(b * cw * 1.2, 0.05, 0.115, 0.022, 0.022, 0.012, 6, 4);
    K.pop();
  }
  if (pillows) {
    if (n === 1) pillow(K, 0, 0.82, -0.02, 0.46, 0.4, 0.2, pillows[0], 0.1, -0.3, 0.08, pillows[1]);
    else for (const s of [-1, 1]) pillow(K, s * (w / 2 - 0.56), 0.82, 0.0, 0.48, 0.44, 0.2, pillows[s > 0 ? 1 : 0], -s * 0.4, -0.3, s * 0.15, s > 0 ? pillows[2] : null);
  }
}

/** Cabinet with doors or drawers. */
export function cabinet(K, w, h, d, col, o = {}) {
  K.mat(mul(col, 0.7), 'wood'); K.box(0, 0.06, -0.03, w - 0.08, 0.12, d - 0.08, { b: 0.01 });
  K.mat(col, 'wood'); K.box(0, 0.1 + (h - 0.16) / 2, 0, w, h - 0.16, d, { b: 0.02, ao: 0.15 });
  K.mat(o.top ?? mix(col, 0xffffff, 0.1), o.topTex || 'wood', o.topFx ?? F.floor); K.box(0, h - 0.035, 0.02, w + 0.06, 0.07, d + 0.06, { b: 0.025 });
  const n = o.n ?? Math.max(1, Math.round(w / 0.7)), rows = o.rows ?? 1, cw = (w - 0.08) / n, ch = (h - 0.26) / rows;
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const x = -w / 2 + 0.04 + (i + 0.5) * cw, y = 0.15 + (j + 0.5) * ch;
    K.mat(mix(col, 0xffffff, 0.08), 'wood'); K.box(x, y, d / 2 + 0.01, cw - 0.05, ch - 0.05, 0.04, { b: 0.015, skip: 'z' });
    if (rows === 1 && ch > 0.4) { K.col(mul(col, 0.88)); K.box(x, y, d / 2 + 0.03, cw - 0.22, ch - 0.22, 0.02, { b: 0.01, skip: 'z', grain: 1 }); }
    K.mat(o.knob ?? PAL.brass, 'plain', F.metal);
    if (rows > 1) K.ball(x, y, d / 2 + 0.05, 0.035, 0.035, 0.03, 6, 4); else K.ball(x + (i % 2 ? -1 : 1) * (cw / 2 - 0.1), y + ch * 0.2, d / 2 + 0.05, 0.035, 0.035, 0.03, 6, 4);
  }
}

export function book(K, x, y, z, t, h, d, col) {
  const c = K.vary(col, 0.12);
  K.mat(c, 'cloth');
  const z1 = z + d / 2, z0 = z - d / 2, a = x - t / 2, b = x + t / 2, e = Math.min(0.012, t * 0.2);
  // rounded spine with two sides and a top
  K.face([[a + e, y, z1], [b - e, y, z1], [b - e, y + h, z1], [a + e, y + h, z1]], [0, 0, 1], [0.8, 0.8, 1.05, 1.05]);
  K.face([[a, y, z1 - e], [a + e, y, z1], [a + e, y + h, z1], [a, y + h, z1 - e]], [-0.7, 0, 0.7], 0.9);
  K.face([[b - e, y, z1], [b, y, z1 - e], [b, y + h, z1 - e], [b - e, y + h, z1]], [0.7, 0, 0.7], 0.9);
  K.face([[a, y, z0], [a, y, z1 - e], [a, y + h, z1 - e], [a, y + h, z0]], [-1, 0, 0], 0.7);
  K.face([[b, y, z0], [b, y, z1 - e], [b, y + h, z1 - e], [b, y + h, z0]], [1, 0, 0], 0.7);
  K.face([[a, y + h, z1 - e], [b, y + h, z1 - e], [b, y + h, z0], [a, y + h, z0]], [0, 1, 0], 0.85);
  if (QUALITY.low || t < 0.055) return;
  const q = (f0, f1, m = 0) => K.face([[a + e + m, y + h * f0, z1 + 0.003], [b - e - m, y + h * f0, z1 + 0.003], [b - e - m, y + h * f1, z1 + 0.003], [a + e + m, y + h * f1, z1 + 0.003]], [0, 0, 1]);
  const st = K.R();
  K.mat(0xe8c070, 'plain');
  if (st < 0.45) { q(0.14, 0.18); q(0.8, 0.84); q(0.87, 0.89); }
  else if (st < 0.75) { K.col(0xf4e8cc); q(0.55, 0.75, 0.006); K.col(mul(c, 0.6)); q(0.1, 0.2); }
  else { K.col(mix(c, 0xffffff, 0.35)); q(0.25, 0.4); q(0.7, 0.74); }
}

export function bookRow(K, x0, x1, y, z, maxH = 0.42, d = 0.3, pal = BOOKS) {
  let x = x0, run = 0, rc = 0, rh = 0;
  while (x < x1 - 0.07) {
    if (run <= 0 && K.R() < 0.12) { run = 3 + Math.floor(K.R() * 4); rc = K.pick(pal); rh = maxH * K.rnd(0.8, 0.95); }
    const t = run > 0 ? 0.075 : K.rnd(0.055, 0.12); if (x + t > x1) break;
    const h = run > 0 ? rh : maxH * K.rnd(0.7, 1), dd = d * K.rnd(0.85, 1);
    const r = K.R();
    if (run <= 0 && r < 0.06 && x + 0.4 < x1) { bookStack(K, x + 0.19, y, z, 3, pal, 0.8); x += 0.4; continue; }
    if (run <= 0 && r > 0.95 && x + 0.3 < x1 && x > x0 + 0.2) { K.push(x + 0.16, y, z, 0, 0, 0.3); book(K, 0, 0, 0, 0.07, h * 0.9, dd, K.pick(pal)); K.pop(); x += 0.24; continue; }
    book(K, x + t / 2, y, z + (d - dd) / 2 - K.rnd(0, 0.025), t - 0.004, h, dd, run > 0 ? rc : K.pick(pal)); x += t; run--;
  }
}

export function bookStack(K, x, y, z, n = 3, pal = BOOKS, s = 1) {
  for (let i = 0; i < n; i++) {
    const t = K.rnd(0.06, 0.1) * s, w = K.rnd(0.3, 0.38) * s, d = w * 0.75;
    K.push(x, y, z, K.rnd(-0.3, 0.3));
    K.mat(K.vary(K.pick(pal), 0.1), 'cloth'); K.box(0, t / 2, 0, w, t, d, { b: 0.01 });
    K.mat(0xf6ecd4, 'plain'); K.box(0.012, t / 2, 0, w - 0.01, t * 0.7, d + 0.006, { b: 0 });
    K.pop(); y += t;
  }
  return y;
}

export function bookshelf(K, w, h, d = 0.5, col = WOOD_D, o = {}) {
  const base = o.base ?? 0.14, rows = o.rows ?? Math.round((h - base) / 0.56), rh = (h - base - 0.06) / rows;
  K.mat(mul(col, 0.55), 'planks'); K.push(0, h / 2, -d / 2 + 0.03, 0, 0, HP); K.box(0, 0, 0, h, w, 0.06, { b: 0, grain: 0 }); K.pop();
  K.mat(col, 'wood');
  for (const s of [-1, 1]) { K.box(s * (w / 2 - 0.05), h / 2, 0, 0.1, h, d, { b: 0.02 }); K.box(s * (w / 2 - 0.05), h / 2, d / 2, 0.13, h, 0.04, { b: 0.015 }); }
  if (base > 0.3) { K.push(0, 0, 0); cabinet(K, w, base, d, col, { top: mul(col, 1.1) }); K.pop(); }
  else K.box(0, base / 2, 0.01, w + 0.04, base, d + 0.03, { b: 0.02 });
  K.mat(mix(col, 0xffffff, 0.06), 'wood');
  K.box(0, h - 0.02, 0.01, w + 0.06, 0.1, d + 0.05, { b: 0.02 });
  K.box(0, h + 0.06, 0.03, w + 0.18, 0.08, d + 0.12, { b: 0.03 });
  const bays = o.bays ?? Math.max(1, Math.round(w / 1.4)), bw = w / bays;
  K.col(col); for (let i = 1; i < bays; i++) K.box(-w / 2 + i * bw, (h + base) / 2, 0, 0.08, h - base, d, { b: 0.015 });
  for (let r = 0; r < rows; r++) {
    const y = base + r * rh;
    if (r) { K.mat(col, 'wood'); K.box(0, y - 0.025, 0, w - 0.1, 0.05, d - 0.02, { b: 0.012 }); }
    for (let i = 0; i < bays; i++) {
      const x0 = -w / 2 + i * bw + 0.1, x1 = x0 + bw - 0.2;
      if (o.fill && o.fill(K, x0, x1, y, rh, r, i)) continue;
      if (K.R() < (o.clutter ?? 0.22)) { bookRow(K, x0, x1 - 0.38, y, 0.03, rh - 0.12, d * 0.65, o.pal); (K.R() < 0.5 ? vase : jar)(K, x1 - 0.17, y, 0.03, 1, K.pick([0x5a9ac8, 0xe8e0d0, 0xd2734a, 0x6ab89a])); }
      else bookRow(K, x0, x1, y, 0.03, rh - 0.12, d * 0.65, o.pal);
    }
  }
}

export function vase(K, x, y, z, s = 1, col = 0x5a9ac8) {
  K.mat(col, 'plain', F.gloss);
  K.lathe(x, y, z, [[0.07, 0, 0.8], [0.12, 0.08], [0.12, 0.16], [0.06, 0.26], [0.05, 0.3], [0.075, 0.34], [0.05, 0.34], [0.04, 0.28, 0.3], [0, 0.28, 0.2]].map(([r, h, k]) => [r * s, h * s, k ?? 1]), 12);
}
export function bouquet(K, x, y, z, s = 1, col = 0x5a9ac8, fl = FLOWERS[0]) {
  vase(K, x, y, z, s, col);
  for (let i = 0; i < 6; i++) blade(K, x, y + 0.32 * s, z, i * 1.05, 0.22 * s, 0.09 * s, 1.0, 0.6, PAL.leaf, 0.01);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = i ? (0.1 + (i % 3) * 0.04) * s : 0, fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r, fy = y + (i ? 0.56 - (i % 3) * 0.05 : 0.64) * s;
    K.mat(PAL.leafDark, 'plain'); K.rod([x, y + 0.3 * s, z], [fx, fy, fz], 0.01 * s, 0.01 * s, 3, { top: false });
    flower(K, fx, fy, fz, 0.085 * s, fl[i % fl.length], [Math.cos(a) * (i ? 0.7 : 0), 1, Math.sin(a) * (i ? 0.7 : 0.2)]);
  }
}
export function jar(K, x, y, z, s = 1, col = 0xe8e0d0) {
  K.mat(col, 'plain', F.gloss); K.lathe(x, y, z, [[0.09 * s, 0, 0.8], [0.11 * s, 0.03 * s], [0.11 * s, 0.2 * s], [0.08 * s, 0.24 * s], [0, 0.24 * s]], 10);
  K.mat(0xc89058, 'wood'); K.cyl(x, y + 0.23 * s, z, 0.085 * s, 0.085 * s, 0.05 * s, 10, { b: 0.01 });
}
export function bottle(K, x, y, z, s = 1, col = 0x4aa878, fx = F.gloss) {
  K.mat(col, 'plain', fx); K.lathe(x, y, z, [[0.06, 0, 0.8], [0.07, 0.02], [0.07, 0.18], [0.025, 0.25], [0.025, 0.32], [0, 0.32]].map(([r, h, k]) => [r * s, h * s, k ?? 1]), 8);
  K.mat(0xc89058, 'wood'); K.cyl(x, y + 0.31 * s, z, 0.025 * s, 0.03 * s, 0.04 * s, 6, { b: 0 });
}
export function flask(K, x, y, z, s = 1, col = 0x50e0a0) {
  K.mat(mul(col, 0.75), 'plain', F.glow); K.lathe(x, y, z, [[0.1 * s, 0], [0.11 * s, 0.02 * s], [0.075 * s, 0.1 * s], [0, 0.1 * s]], 10);
  K.mat(0xc8e8f0, 'plain', F.glass); K.lathe(x, y, z, [[0.075 * s, 0.1 * s], [0.035 * s, 0.18 * s], [0.035 * s, 0.28 * s], [0.045 * s, 0.29 * s]], 10);
}
export function mug(K, x, y, z, col = 0xf8f0e0, ry = 0) {
  K.push(x, y, z, ry);
  K.mat(col, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.05, 0], [0.06, 0.02], [0.06, 0.12], [0.05, 0.12], [0.05, 0.1]], 10);
  K.torus(0.065, 0.065, 0, 0.03, 0.01, 8, 4);
  K.mat(0x7a4a2a, 'plain'); K.lathe(0, 0.1, 0, [[0.052, 0], [0, 0]], 10);
  K.pop();
}
export function plate(K, x, y, z, r = 0.17, col = 0xfbf6ec) { K.mat(col, 'plain', F.gloss); K.lathe(x, y, z, [[r * 0.6, 0], [r, 0.03], [r * 0.95, 0.035], [r * 0.6, 0.012], [0, 0.012]], 16); }
export function teapot(K, x, y, z, col = 0xe86a50, s = 1, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  K.mat(col, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.1, 0, 0.8], [0.16, 0.06], [0.16, 0.13], [0.1, 0.2], [0.09, 0.21], [0.04, 0.24], [0, 0.24]], 14);
  K.ball(0, 0.26, 0, 0.03, 0.03, 0.03, 6, 4);
  K.tube(curve([[0.13, 0.08, 0], [0.2, 0.12, 0], [0.25, 0.21, 0]], 5), (t) => 0.035 - t * 0.015, 6);
  K.tube(curve([[-0.11, 0.18, 0], [-0.22, 0.17, 0], [-0.22, 0.08, 0], [-0.14, 0.05, 0]], 6), 0.016, 5);
  K.pop();
}
export function fruitBowl(K, x, y, z) {
  K.mat(0xf4ead8, 'plain', F.gloss); K.lathe(x, y, z, [[0.08, 0], [0.2, 0.08], [0.22, 0.12], [0.2, 0.12], [0, 0.05]], 14);
  [[0.08, 0.12, 0, 0xe2453a], [-0.07, 0.12, 0.05, 0xf6a030], [-0.03, 0.12, -0.08, 0x9cc84a], [0.06, 0.12, 0.1, 0xf6c83a], [0, 0.2, 0, 0xe2453a]].forEach(([a, b, c, col]) => { K.mat(col, 'plain', F.gloss); K.ball(x + a, y + b, z + c, 0.07, 0.065, 0.07, 8, 6); });
}
export function pokeball(K, x, y, z, r = 0.1, top = 0xe2453a, ry = 0) {
  K.push(x, y + r, z, ry);
  const half = (s) => Array.from({ length: 6 }, (_, i) => { const a = ((s > 0 ? i : 5 - i) / 5) * HP; return [Math.cos(a) * r, s * (Math.sin(a) * r * 0.92 + r * 0.08)]; });
  K.mat(top, 'plain', F.gloss); K.lathe(0, 0, 0, half(1), 12);
  K.mat(0xf8f4ec, 'plain', F.gloss); K.lathe(0, 0, 0, half(-1), 12);
  K.mat(0x2e2a36, 'plain'); K.lathe(0, -r * 0.09, 0, [[r * 0.98, 0], [r * 0.98, r * 0.18]], 12);
  K.rod([0, 0, r * 0.9], [0, 0, r * 1.02], r * 0.3, r * 0.3, 8, { b: 0 });
  K.mat(0xffffff, 'plain', F.gloss); K.rod([0, 0, r], [0, 0, r * 1.08], r * 0.18, r * 0.18, 8, { b: 0 });
  K.pop();
}

// ---------- plants ----------
/** Smoother two-sided leaf with a pale midrib. */
export function blade(K, x, y, z, yaw, len, wid, rise = 0.8, droop = 0.6, col = PAL.leaf, sway = 0.04, shape = 0) {
  const c = K.vary(col, 0.1), cx = Math.cos(yaw), cz = Math.sin(yaw), seg = QUALITY.low ? 4 : 7, tw = K.rnd(-0.3, 0.3);
  K.mat(c, 'plain', F.leaf);
  for (const sg of [1, -1]) {
    const base = K.n;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const prof = shape === 1 ? Math.sin(Math.PI * Math.pow(t, 0.6)) : shape === 2 ? (1 - t * 0.9) * Math.min(1, t * 6 + 0.5) : Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05));
      const w = wid * 0.5 * Math.max(0.02, prof), f = len * t * (1 - Math.min(0.8, rise * 0.35)), h = len * (rise * t - droop * t * t);
      const slope = (rise - 2 * droop * t) / (1 - Math.min(0.8, rise * 0.35));
      K.sway = sway * t * t;
      for (let j = -1; j <= 1; j++) {
        const o = j * w, lift = Math.abs(j) * w * 0.3 + j * w * tw;
        K.c = j === 0 ? mix(c, 0xd8f0a0, 0.18) : c;
        const nx = -cx * slope * 0.6 - cz * j * 0.45, nz = -cz * slope * 0.6 + cx * j * 0.45;
        K.v(x + cx * f - cz * o, y + h + lift, z + cz * f + cx * o, nx * sg, sg > 0 ? 1 : -0.6, nz * sg, 0, 0, (0.62 + t * 0.5) * (sg > 0 ? 1 : 0.75));
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < 2; j++) { const a = base + i * 3 + j; K.quad(a, a + 1, a + 4, a + 3); }
  }
  K.sway = 0;
}
export function planter(K, s, col, kind = 0) {
  const P = (a) => a.map(([r, h, k]) => [r * s, h * s, k ?? 1]);
  if (kind === 1) { // woven basket
    K.mat(col, 'rope'); K.us = 1.2; K.lathe(0, 0, 0, P([[0.24, 0, 0.7], [0.33, 0.15], [0.36, 0.4], [0.35, 0.52], [0.37, 0.55], [0.32, 0.56], [0.31, 0.48, 0.6]]), 16);
  } else if (kind === 2) { // glazed
    K.mat(col, 'plain', F.gloss); K.lathe(0, 0, 0, P([[0.18, 0, 0.7], [0.3, 0.12], [0.36, 0.32], [0.32, 0.5], [0.34, 0.54], [0.29, 0.54], [0.28, 0.48, 0.6]]), 18);
    K.mat(0xfbf3e2, 'plain', F.gloss); K.lathe(0, 0, 0, P([[0.362, 0.28], [0.366, 0.32], [0.36, 0.36]]), 18);
  } else {
    K.mat(col, 'clay'); K.lathe(0, 0, 0, P([[0.26, 0, 0.7], [0.28, 0.05], [0.22, 0.06, 0.7], [0.32, 0.44], [0.36, 0.45], [0.36, 0.55, 1.1], [0.31, 0.55], [0.3, 0.48, 0.6]]), 16);
  }
  K.mat(PAL.soil, 'soil'); K.lathe(0, 0.48 * s, 0, [[0.31 * s, 0], [0, 0.03 * s]], 12);
}
export function plant(K, kind = 'palm', s = 1, col = PAL.terra, potKind = 0) {
  planter(K, s, col, potKind); K.phase = K.R();
  const y = 0.48 * s, q = Math.max(0.6, Math.min(1, QUALITY.k));
  if (kind === 'palm') {
    const n = Math.round(11 * q);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, k = i / n, L = (1.25 - k * 0.3) * s, up = 1.0 + k * 0.9, ca = Math.cos(a), sa = Math.sin(a);
      const at = (t) => [ca * L * t * (0.75 - k * 0.3), y + L * (up * t - 0.75 * t * t), sa * L * t * (0.75 - k * 0.3)];
      K.mat(PAL.leafDark, 'plain', F.leaf); K.tube([0, 0.25, 0.5, 0.75, 1].map(at), 0.014 * s, 3);
      const m = QUALITY.low ? 6 : 11;
      for (let j = 1; j <= m; j++) {
        const t = 0.25 + (j / m) * 0.72, p = at(t), ll = (0.42 - Math.abs(t - 0.55) * 0.5) * s;
        for (const sd of [-1, 1]) leaflet(K, p, a + sd * 0.8, ll * 1.1, 0.13 * s, mix(PAL.leafDark, PAL.leafLight, 0.25 + k * 0.5 + t * 0.2), 0.06 * t);
      }
    }
  } else if (kind === 'tree') {
    K.mat(0x8a5a3a, 'wood'); K.tube(curve([[0, y, 0], [0.06 * s, y + 0.5 * s, 0], [-0.03 * s, y + 1.1 * s, 0.03]], 6), (t) => (0.06 - t * 0.03) * s, 6);
    for (let i = 0; i < 3; i++) K.tube([[0, y + 0.8 * s, 0], [Math.cos(i * 2.1) * 0.3 * s, y + 1.2 * s, Math.sin(i * 2.1) * 0.3 * s]], 0.025 * s, 4);
    bush(K, 0, y + 1.4 * s, 0, 0.58 * s, { n: 6, sy: 1 });
  } else if (kind === 'ficus') {
    K.mat(0x8a5a3a, 'wood');
    for (let b = 0; b < 3; b++) {
      const a0 = b * 2.1, top = [Math.cos(a0) * 0.25 * s, y + (1.5 - b * 0.3) * s, Math.sin(a0) * 0.25 * s];
      const pts = curve([[0, y, 0], [top[0] * 0.3, y + 0.6 * s, top[2] * 0.3], top], 8);
      K.mat(0x8a5a3a, 'wood'); K.tube(pts, (t) => (0.04 - t * 0.025) * s, 5);
      for (let i = 0; i < 9 * q; i++) { const p = pts[3 + Math.floor((i / (9 * q)) * 6)]; blade(K, p[0], p[1], p[2], i * 2.4 + b, 0.42 * s, 0.26 * s, 0.7, 0.5, mix(0x2f7a48, 0x78b84a, i / 9), 0.04, 1); }
    }
  } else if (kind === 'monstera') {
    const n = Math.round(11 * q);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, k = i / n, h = (0.35 + k * 0.85) * s, r = (0.42 - k * 0.22) * s, ex = Math.cos(a) * r, ez = Math.sin(a) * r;
      K.mat(PAL.leafDark, 'plain'); K.tube(curve([[0, y, 0], [ex * 0.4, y + h * 0.7, ez * 0.4], [ex, y + h, ez]], 5), 0.018 * s, 4);
      blade(K, ex, y + h, ez, a, 0.6 * s, 0.5 * s, 0.45, 0.95, mix(0x2a7448, 0x62aa48, k), 0.04, 1);
    }
  } else if (kind === 'snake') {
    for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.15 * s * (i / 12); blade(K, Math.cos(a) * r, y, Math.sin(a) * r, a, (1.1 - (i / 12) * 0.4) * s, 0.16 * s, 1.3, 0.1, i % 3 ? 0x3f8a50 : 0x8ab84a, 0.02, 2); }
  } else {
    bush(K, 0, y + 0.3 * s, 0, 0.45 * s, { flowers: Array.isArray(kind) ? kind : FLOWERS[0], nf: 14, fs: 0.1 * s });
  }
}
function leaflet(K, p, yaw, len, wid, col, sway) {
  const cx = Math.cos(yaw), cz = Math.sin(yaw);
  K.mat(K.vary(col, 0.1), 'plain', F.leaf);
  for (const sg of [1, -1]) {
    const ny = sg > 0 ? 1 : -0.5, k = sg > 0 ? 1 : 0.75;
    K.sway = sway;
    const a = K.v(p[0], p[1], p[2], 0, ny, 0, 0, 0, 0.75 * k);
    const mx = p[0] + cx * len * 0.45, mz = p[2] + cz * len * 0.45, my = p[1] + len * 0.02;
    const b = K.v(mx - cz * wid / 2, my, mz + cx * wid / 2, cx * 0.3, ny, cz * 0.3, 0, 0, k), c = K.v(mx + cz * wid / 2, my, mz - cx * wid / 2, cx * 0.3, ny, cz * 0.3, 0, 0, k);
    K.sway = sway * 1.4;
    const d = K.v(p[0] + cx * len, p[1] - len * 0.4, p[2] + cz * len, cx * 0.6, ny, cz * 0.6, 0, 0, 1.15 * k);
    K.otri(a, b, d); K.otri(a, d, c);
  }
  K.sway = 0;
}
export function smallPlant(K, x, y, z, s = 0.6, fl = null, col = PAL.terra) {
  if (fl) return pot(K, x, y, z, s, fl, col);
  K.push(x, y, z); planter(K, s * 0.6, col, 2);
  for (let i = 0; i < 9; i++) blade(K, 0, 0.28 * s, 0, i * 2.4, 0.42 * s, 0.2 * s, 1.1 + (i / 9) * 0.8, 0.8, mix(PAL.leaf, PAL.leafLight, i / 9), 0.015, 1);
  K.pop();
}
/** Trailing vine hanging from (x,y,z). */
export function vine(K, x, y, z, len = 1, n = 3) {
  K.phase = K.R();
  for (let i = 0; i < n; i++) {
    const ox = x + (i - (n - 1) / 2) * 0.13, L = len * K.rnd(0.55, 1), steps = Math.ceil(L / 0.11);
    const at = (t) => [ox + Math.sin(t * 5 + i * 2) * 0.06, y - t * L, z + 0.06 + Math.sin(t * 3 + i) * 0.02];
    K.mat(PAL.leafDark, 'plain'); K.swayFn = (a, b) => ((y - b) / len) * 0.05; K.tube([0, 0.25, 0.5, 0.75, 1].map(at), 0.008, 3); K.swayFn = null;
    for (let j = 0; j < steps; j++) {
      const t = j / steps, p = at(t);
      leaflet(K, p, (j % 2 ? 0.5 : 2.6) + K.rnd(-0.4, 0.4), 0.17 * (1 - t * 0.4), 0.13, mix(PAL.leafDark, PAL.leafLight, K.rnd(0.2, 0.8)), 0.05 * t);
    }
  }
}
/** Hanging planter on a wall bracket. */
export function hangingPlant(K, x, y, col = 0xf4ecdc) {
  K.mat(PAL.iron, 'plain', F.metal); K.box(x, y, 0.02, 0.08, 0.4, 0.04, { b: 0.01 });
  K.tube(curve([[x, y + 0.1, 0.03], [x, y + 0.18, 0.3], [x, y + 0.15, 0.55]], 6), 0.018, 5);
  K.tube(curve([[x, y - 0.15, 0.03], [x, y + 0.05, 0.15], [x, y + 0.16, 0.4]], 5), 0.014, 4);
  K.mat(PAL.rope, 'rope'); for (let i = 0; i < 3; i++) { const a = i * 2.1; K.rod([x, y + 0.15, 0.55], [x + Math.cos(a) * 0.2, y - 0.4, 0.55 + Math.sin(a) * 0.2], 0.01, 0.01, 3, { top: false }); }
  K.mat(col, 'plain', F.gloss); K.lathe(x, y - 0.65, 0.55, [[0, 0], [0.12, 0.03], [0.2, 0.14], [0.22, 0.26], [0.19, 0.26], [0, 0.22, 0.5]], 14);
  K.mat(PAL.leaf, 'leaf', F.leaf); tuft(K, x, y - 0.36, 0.55, 0.24, 0.16, 0.24, 12);
  for (let i = 0; i < 4; i++) { K.push(x, y - 0.4, 0.55, i * 1.57 + 0.4); vine(K, 0, 0, 0.17, 0.7 + (i % 2) * 0.3, 2); K.pop(); }
}

// ---------- wall decor ----------
export function picture(R, key, x, y, w, h, frame = 0xc8963e, o = {}) {
  const { K } = R, t = o.t ?? 0.09, z = o.z ?? 0;
  K.mat(frame, 'wood', o.fx ?? 0);
  for (const s of [-1, 1]) { K.box(x, y + s * (h / 2 + t / 2), z + 0.05, w + t * 2, t, 0.1, { b: 0.025, skip: 'z' }); K.box(x + s * (w / 2 + t / 2), y, z + 0.05, t, h + 0.01, 0.098, { b: 0.025, skip: 'z' }); }
  K.mat(o.inner ?? 0xf6ecd8, 'plain');
  if (o.matte !== false) K.box(x, y, z + 0.02, w, h, 0.04, { b: 0, skip: 'z' });
  const m = o.matte === false ? 0 : Math.min(w, h) * 0.08;
  R.art(o.id ?? key, o.paint ?? ART[key], x, y, z + 0.045, w - m * 2, h - m * 2, { px: o.px ?? 256 });
}

export function wallClock(R, x, y, r = 0.35, col = WOOD_D, pendulum = false) {
  const { K } = R;
  K.mat(col, 'wood');
  if (pendulum) {
    K.extrude([[x, y - r * 3.6], [x + r * 0.7, y - r * 3.1], [x + r * 0.75, y], [x - r * 0.75, y], [x - r * 0.7, y - r * 3.1]], 0, 0.12, { b: 0.03 });
    K.extrude([[x - r * 1.4, y + r * 0.6], [x, y + r * 1.7], [x + r * 1.4, y + r * 0.6]], 0, 0.22, { b: 0.03 });
    K.mat(0x4a2e2a, 'plain'); K.box(x, y - r * 2.1, 0.12, r * 0.9, r * 1.6, 0.02, { b: 0 });
    R.mover(x, y - r * 1.25, 0.16, (k) => { k.mat(PAL.brass, 'plain', F.metal); k.box(0, -r * 0.55, 0, 0.025, r * 1.1, 0.02, { b: 0 }); k.ball(0, -r * 1.15, 0, r * 0.26, r * 0.26, 0.03, 14, 8); }, (m, t) => { m.rotation.z = Math.sin(t * Math.PI) * 0.15; });
  }
  K.mat(col, 'wood'); K.rod([x, y, 0], [x, y, 0.14], r * 1.15, r * 1.15, 28, { b: 0.03 });
  K.mat(PAL.brass, 'plain', F.metal); K.torus(x, y, 0.145, r * 1.02, r * 0.06, 28, 5);
  R.art('clock', ART.clock, x, y, 0.145, r * 2, r * 2, { round: true, px: 128 });
  K.mat(0x3a2a30, 'plain'); K.rbox(x - r * 0.18, y + r * 0.1, 0.155, r * 0.5, 0.035, 0.01, 0, 0, -0.5, { b: 0 }); K.rbox(x + r * 0.2, y + r * 0.22, 0.16, r * 0.65, 0.025, 0.01, 0, 0, 0.85, { b: 0 });
  R.mover(x, y, 0.17, (k) => { k.mat(0xd8402e, 'plain'); k.box(0, r * 0.25, 0, 0.015, r * 0.8, 0.01, { b: 0 }); k.ball(0, 0, 0, 0.025, 0.025, 0.01, 6, 4); }, (m, t) => { const s = Math.floor(t), f = t - s; m.rotation.z = -((s + Math.min(1, f * 8)) / 60) * Math.PI * 2; });
}

export function wallShelf(K, x, y, w, col = WOOD, d = 0.3) {
  K.mat(col, 'wood'); K.box(x, y, d / 2, w, 0.06, d, { b: 0.015 });
  for (const s of [-1, 1]) K.sweep(curve([[x + s * (w / 2 - 0.2), y - 0.28, 0.02], [x + s * (w / 2 - 0.2), y - 0.12, 0.08], [x + s * (w / 2 - 0.2), y - 0.04, d - 0.05]], 5), chamferRect(0.05, 0.05, 0.01), { up: [1, 0, 0] });
}

// ---------- lamps ----------
function shade(K, x, y, z, r0, r1, h, col) {
  K.mat(col, 'cloth', F.lamp);
  const n = 24;
  K.grid(n, 3, (u, v) => { const a = u * Math.PI * 2, r = (r0 + (r1 - r0) * v) * (1 + 0.03 * Math.cos(a * 12)); return [x + Math.cos(a) * r, y + v * h, z + Math.sin(a) * r, 1.15 - v * 0.35]; }, { two: true });
  K.mat(mul(col, 0.7), 'cloth');
  K.lathe(x, y - 0.01, z, [[r0 * 1.04, 0], [r0 * 1.04, 0.03]], 20); K.lathe(x, y + h - 0.02, z, [[r1 * 1.06, 0], [r1 * 1.06, 0.03]], 20);
}
export function tableLamp(R, x, y, z, col = 0xffc878, base = 0x5a9ac8, s = 1, light = true) {
  const { K } = R;
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(base, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.1, 0], [0.1, 0.03], [0.14, 0.12], [0.12, 0.2], [0.05, 0.27], [0.03, 0.3]], 14);
  K.mat(PAL.brass, 'plain', F.metal); K.cyl(0, 0.28, 0, 0.02, 0.02, 0.2, 6); K.ball(0, 0.62, 0, 0.025, 0.025, 0.025, 6, 4);
  shade(K, 0, 0.32, 0, 0.23, 0.14, 0.28, col);
  K.pop();
  R.glow(x, y + 0.46 * s, z, col, 0.8 * s, 0.35);
  if (light) R.lamp(x, y + 0.5 * s, z + 0.25, col, 3.4, 0.7);
}
export function floorLamp(R, col = 0xffc878) {
  const { K } = R;
  K.mat(PAL.brass, 'plain', F.metal); K.lathe(0, 0, 0, [[0.24, 0], [0.22, 0.05], [0.05, 0.1], [0.03, 0.2], [0.025, 0.8], [0.05, 0.85], [0.025, 0.9], [0.025, 1.7]], 14);
  shade(K, 0, 1.5, 0, 0.34, 0.22, 0.42, col);
  R.glow(0, 1.7, 0, col, 1.1, 0.35); R.lamp(0, 1.6, 0.2, col, 4, 0.75);
}
export function sconce(R, x, y, col = 0xffc070, light = false) {
  const { K } = R;
  K.mat(PAL.brass, 'plain', F.metal); K.ball(x, y, 0.02, 0.08, 0.16, 0.04, 10, 6);
  K.tube(curve([[x, y - 0.05, 0.04], [x, y - 0.12, 0.2], [x, y + 0.02, 0.3]], 6), 0.02, 5);
  K.mat(col, 'plain', F.lamp); K.lathe(x, y, 0.3, [[0.04, 0, 0.8], [0.08, 0.08], [0.14, 0.22, 1.1], [0.13, 0.22], [0.04, 0.03]], 14);
  R.glow(x, y + 0.14, 0.32, col, 0.7, 0.35);
  if (light) R.lamp(x, y + 0.25, 0.6, col, 3.2, 0.55);
}
/** Lantern or pendant hanging from a wall bracket, swaying gently. */
export function pendant(R, x, y, reach = 0.7, drop = 0.6, col = 0xffb860, o = {}) {
  const { K } = R;
  K.mat(o.arm ?? PAL.iron, 'plain', F.metal);
  K.box(x, y, 0.03, 0.12, 0.5, 0.06, { b: 0.02 });
  K.rod([x, y + 0.15, 0.03], [x, y + 0.15, reach + 0.05], 0.025, 0.025, 6);
  K.tube(curve([[x, y - 0.2, 0.04], [x, y + 0.02, reach * 0.3], [x, y + 0.14, reach * 0.7]], 6), 0.018, 5);
  const ph = K.R() * 6;
  R.mover(x, y + 0.15, reach, (k) => {
    k.mat(PAL.iron, 'plain'); k.rod([0, 0, 0], [0, -drop, 0], 0.012, 0.012, 4);
    if (o.shade) {
      k.mat(o.shade, 'plain', F.gloss); k.lathe(0, -drop - 0.22, 0, [[0.32, 0], [0.28, 0.06], [0.14, 0.16], [0.07, 0.2], [0.06, 0.26], [0, 0.27]], 20);
      k.mat(col, 'plain', F.lamp); k.lathe(0, -drop - 0.22, 0, [[0, 0.12], [0.3, 0.005]], 20); k.ball(0, -drop - 0.2, 0, 0.09, 0.1, 0.09, 10, 8);
    } else lantern(k, 0, -drop - 0.2, 0, 1.1, o.arm ?? PAL.iron);
  }, (m, t) => { m.rotation.z = Math.sin(t * 1.1 + ph) * 0.025; m.rotation.x = Math.sin(t * 0.8 + ph) * 0.02; });
  R.glow(x, y - drop - 0.08, reach, col, 0.9, 0.35);
  if (o.light !== false) R.lamp(x, y - drop - 0.3, reach, col, o.r ?? 3.6, o.k ?? 0.6);
}
export function candle(R, x, y, z, h = 0.2) {
  const { K } = R;
  K.mat(PAL.brass, 'plain', F.metal); K.lathe(x, y, z, [[0.07, 0], [0.07, 0.015], [0.03, 0.03], [0.04, 0.06]], 10);
  K.mat(0xfbf0dc, 'plain'); K.cyl(x, y + 0.05, z, 0.03, 0.03, h, 8);
  K.mat(0xffa040, 'plain', F.flame); K.ball(x, y + h + 0.1, z, 0.02, 0.045, 0.02, 6, 5);
  R.glow(x, y + h + 0.1, z, 0xffa040, 0.35, 0.4, 0.15);
}
export function stringLights(R, a, b, drop = 0.3, n = 10, cols = [0xffc070]) {
  const { K } = R;
  K.mat(0x4a4048, 'plain'); K.tube(sag(a, b, drop, 14), 0.01, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t) - 0.06, z = a[2] + (b[2] - a[2]) * t, c = cols[i % cols.length];
    K.mat(c, 'plain', F.glow); K.ball(x, y, z, 0.04, 0.055, 0.04, 6, 5);
    R.sprite(3, x, y, z, c, 0.22, { k: 0.4, a: 0.25, b: (i % 3) * 0.7 });
  }
}

// ---------- tech ----------
export function monitor(R, x, y, z, w = 0.7, h = 0.5, mode = 1, col = 0x50e0a0, body = 0xe8dcc4, ry = 0) {
  R.at(x, y, z, ry, () => {
    const { K } = R, cy = 0.16 + h / 2;
    K.mat(mul(body, 0.8), 'plain'); K.box(0, 0.04, -0.05, w * 0.6, 0.08, 0.36, { b: 0.025 });
    K.mat(body, 'plain', F.gloss); K.box(0, cy, 0, w + 0.16, h + 0.16, 0.36, { b: 0.05 });
    K.col(mul(body, 0.9)); K.box(0, cy - 0.02, -0.3, w * 0.75, h * 0.8, 0.3, { b: 0.07 });
    K.mat(mul(body, 0.6), 'plain'); for (let i = 0; i < 4; i++) K.box(0, cy + h * 0.38 + 0.005, -0.22 - i * 0.05, w * 0.5, 0.01, 0.02, { b: 0 });
    K.mat(0x2e3040, 'plain'); K.box(0, cy, 0.18, w + 0.05, h + 0.05, 0.02, { b: 0.005 });
    R.screen(0, cy, 0.195, w, h, mode, col);
    K.mat(0x60ff90, 'plain', F.glow); K.ball(w / 2, cy - h / 2 - 0.05, 0.185, 0.012, 0.012, 0.01, 6, 4);
    R.glow(0, cy, 0.35, col, w * 1.1, 0.14);
  });
}
export function keyboard(K, x, y, z, col = 0xe8dcc4) {
  K.mat(col, 'plain'); K.rbox(x, y + 0.025, z, 0.6, 0.05, 0.22, 0.08, 0, 0, { b: 0.015 });
  K.mat(0x9a94a4, 'plain'); for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) K.box(x - 0.24 + j * 0.06, y + 0.058 - i * 0.005, z - 0.06 + i * 0.06, 0.045, 0.014, 0.045, { b: 0 });
}
export function buttons(K, x, y, z, n, gap = 0.12, cols = [0xff5040, 0x50e080, 0xffc040, 0x50a0ff], r = 0.035) {
  for (let i = 0; i < n; i++) { K.mat(cols[i % cols.length], 'plain', F.pulse); K.phase = K.R(); K.ball(x + (i - (n - 1) / 2) * gap, y, z, r, r, r * 0.7, 8, 5); }
}
export function gauge(K, x, y, z, r = 0.1) {
  K.mat(PAL.brass, 'plain', F.metal); K.rod([x, y, z], [x, y, z + 0.04], r * 1.15, r * 1.15, 14, { b: 0.01 });
  K.mat(0xfbf3e2, 'plain'); K.rod([x, y, z + 0.03], [x, y, z + 0.048], r * 0.9, r * 0.9, 14, { b: 0 });
  K.mat(0xd8402e, 'plain'); K.rbox(x + r * 0.15, y + r * 0.2, z + 0.055, r * 0.12, r * 0.7, 0.01, 0, 0, K.rnd(-1, 1), { b: 0 });
}
export function papers(R, x, y, z, n = 3) {
  for (let i = 0; i < n; i++) R.at(x + R.K.rnd(-0.15, 0.15), y + 0.006 + i * 0.004, z + R.K.rnd(-0.1, 0.1), R.K.rnd(-0.6, 0.6), () => R.flat('notes', ART.notes, 0, 0, 0, 0.3, 0.4, { px: 160 }));
}
export function paperStack(K, x, y, z, n = 5) { for (let i = 0; i < n; i++) { K.mat(i % 3 ? 0xf8f2e4 : 0xe8d8b0, 'plain'); K.rbox(x, y + 0.02 + i * 0.04, z, 0.3, 0.04, 0.4, 0, K.rnd(-0.2, 0.2), 0, { b: 0.005 }); } }
export function openBook(R, x, y, z, ry = 0, col = 0xa8483c) {
  R.at(x, y, z, ry, () => {
    R.K.mat(col, 'cloth'); R.K.box(0, 0.01, 0, 0.58, 0.02, 0.42, { b: 0.005 });
    R.K.mat(0xf0e4c8, 'plain'); R.K.box(0, 0.03, 0, 0.54, 0.025, 0.38, { b: 0.005 });
    R.cloth('notes', ART.notes, 1.4, 10, 1, (u, v) => [(u - 0.5) * 0.52, 0.045 + Math.sin(Math.abs(u - 0.5) * 2 * Math.PI * 0.8) * 0.025, (0.5 - v) * 0.37], { px: 160 });
  });
}
export function globe(R, x, y, z, r = 0.25) {
  const { K } = R;
  K.mat(WOOD_D, 'wood'); K.lathe(x, y, z, [[r * 0.6, 0], [r * 0.55, 0.04], [0.04, 0.08], [0.03, 0.16]], 14);
  const cy = y + 0.16 + r * 1.12;
  K.mat(PAL.brass, 'plain', F.metal); K.push(x, cy, z, 0, 0, 2.0); K.torus(0, 0, 0, r * 1.12, 0.018, 16, 5, Math.PI * 1.2); K.pop();
  R.mover(x, cy, z, (k) => {
    k.mat(0x4a90d0, 'plain', F.gloss); k.ball(0, 0, 0, r, r, r, 20, 12, { ao: 0.1 });
    for (let i = 0; i < 12; i++) { const a = i * 2.4, e = Math.sin(i * 1.7) * 0.8; k.mat(i % 3 ? 0x8cc060 : 0xd8c080, 'plain'); k.push(0, 0, 0, a, e); k.ball(0, 0, r * 0.94, r * 0.36, r * 0.28, r * 0.09, 10, 5, { ao: 0 }); k.pop(); }
  }, (m, t) => { m.rotation.set(0, t * 0.4, 0.35, 'ZXY'); });
}
/** Brass desk fan with spinning blades. */
export function fan(R, x, y, z, ry = 0, col = 0x6ab8a8) {
  R.at(x, y, z, ry, () => {
    const { K } = R;
    K.mat(col, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.14, 0], [0.13, 0.04], [0.04, 0.08], [0.03, 0.35]], 12); K.ball(0, 0.4, -0.05, 0.08, 0.08, 0.11, 10, 8);
    K.mat(0xd8dce4, 'plain', F.metal); K.torus(0, 0.4, 0.1, 0.22, 0.01, 20, 4); K.torus(0, 0.4, 0.15, 0.13, 0.008, 14, 3);
    for (let i = 0; i < 8; i++) { const a = i * 0.785; K.rod([Math.cos(a) * 0.22, 0.4 + Math.sin(a) * 0.22, 0.1], [Math.cos(a) * 0.03, 0.4 + Math.sin(a) * 0.03, 0.18], 0.005, 0.005, 3, { top: false }); }
    R.mover(0, 0.4, 0.1, (k) => { k.mat(0xf4e8c8, 'plain'); for (let i = 0; i < 3; i++) { k.push(0, 0, 0, 0, 0, i * 2.094); k.push(0, 0.11, 0, 0.4); k.ball(0, 0, 0, 0.06, 0.1, 0.01, 8, 5); k.pop(); k.pop(); } }, (m, t) => { m.rotation.z = t * 9; });
  });
}
export function scroll(K, x, y, z, len = 0.5, ry = 0) {
  K.push(x, y + 0.04, z, ry); K.mat(0xf0e0b8, 'plain'); K.rod([-len / 2, 0, 0], [len / 2, 0, 0], 0.04, 0.04, 8, { bottom: true });
  K.mat(0xc8483c, 'plain'); K.rod([-0.02, 0, 0], [0.02, 0, 0], 0.045, 0.045, 8); K.pop();
}
export function wicker(K, x, y, z, r = 0.3, h = 0.3, fill) {
  K.mat(0xc89a58, 'rope'); K.us = 1.5; K.lathe(x, y, z, [[r * 0.8, 0, 0.7], [r, h], [r * 1.05, h + 0.02], [r * 0.93, h + 0.03], [r * 0.85, h * 0.6, 0.6], [0, h * 0.6, 0.5]], 14);
  if (fill) fill.forEach((c, i) => { K.mat(c, 'cloth', F.velvet); K.ball(x + Math.cos(i * 2.4) * r * 0.4, y + h * 0.95 + (i % 2) * 0.04, z + Math.sin(i * 2.4) * r * 0.4, r * 0.42, r * 0.36, r * 0.42, 10, 7); });
}
export function chest(K, w, h, d, col = WOOD) {
  K.mat(col, 'planks'); K.box(0, h * 0.35, 0, w, h * 0.7, d, { b: 0.02 });
  K.push(0, h * 0.7, 0, HP); K.extrude(archPts(d, h * 0.3, h * 0.3, 8), -w / 2, w / 2, { b: 0.02 }); K.pop();
  for (const s of [-0.35, 0.35]) { K.mat(0x5a5460, 'plain', F.metal); K.box(s * w, h * 0.35, 0, 0.07, h * 0.7, d + 0.02, { b: 0.01 }); K.push(s * w, h * 0.7, 0, HP); K.extrude(archPts(d + 0.02, h * 0.3 + 0.01, h * 0.3, 8), -0.035, 0.035, { b: 0.005 }); K.pop(); }
  K.mat(PAL.brass, 'plain', F.metal); K.box(0, h * 0.65, d / 2 + 0.02, 0.12, 0.14, 0.04, { b: 0.015 });
}
