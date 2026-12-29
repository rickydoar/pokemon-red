import * as THREE from 'three';
import { FX, mix, mul, rgb, chamferRect, archPts, circlePts, curve } from './kit.js';
import { QUALITY } from '../shared.js';

export const PAL = {
  timber: 0x8a5636, timberDark: 0x6e4430, timberLight: 0xb98050, deck: 0xc08c5c,
  cream: 0xf6e6c6, white: 0xfbf3e2, stone: 0xb9ab98, stoneWarm: 0xc7b49a, stoneCool: 0xa9a6a4,
  iron: 0x3d4350, brass: 0xe0aa48, copper: 0x5fa898, rope: 0xdcc08a, leaf: 0x4f9a3c, leafLight: 0x86bd45, leafDark: 0x2f7040,
  terra: 0xd2734a, soil: 0x7a5238, glow: 0xffb45a,
};
export const FLOWERS = [[0xff5a6e, 0xff9aa8, 0xfff4e0], [0xffc93a, 0xfff6dc, 0xff8a3a], [0xb48cff, 0xff8ac0, 0xfff4f0], [0x6aa8ff, 0xfff8e8, 0xffd84a]];
const Q = QUALITY.k;

// ---------------- foliage ----------------
export function bush(K, x, y, z, r, o = {}) {
  const n = o.n ?? 4, base = o.col ?? PAL.leaf, ph = K.R();
  K.mat(base, 'leaf', FX.leaf); K.phase = ph;
  const prev = K.swayFn; K.swayFn = (a, b) => Math.max(0, b - y + r * 0.3) * 0.05;
  const sx = o.sx || 1, sy = o.sy || 0.85;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + ph * 6, d = i ? r * 0.5 : 0, s = i ? r * K.rnd(0.55, 0.72) : r * 0.8;
    K.col(K.vary(mix(base, PAL.leafLight, i ? K.rnd(0, 0.35) : 0.4), 0.08));
    tuft(K, x + Math.cos(a) * d * sx, y + (i ? -r * 0.1 : r * 0.2), z + Math.sin(a) * d, s * Math.min(sx, 1.3), s * sy, s, Math.round((10 + r * 22) * Math.max(0.5, Q)));
  }
  K.swayFn = prev;
  if (o.flowers) for (let i = 0; i < (o.nf ?? 7); i++) {
    const a = K.rnd(0, 6.283), e = K.rnd(0.1, 1.3), d = r * 0.92;
    flower(K, x + Math.cos(a) * Math.cos(e) * d * (o.sx || 1), y + Math.sin(e) * d * 0.85, z + Math.sin(a) * Math.cos(e) * d, o.fs || 0.09, K.pick(o.flowers), [Math.cos(a) * Math.cos(e), Math.sin(e) + 0.4, Math.sin(a) * Math.cos(e)]);
  }
}

/** Leafy clump: a soft core covered in overlapping leaf cards whose normals follow the clump. */
export function tuft(K, x, y, z, rx, ry, rz, n = 14) {
  const c0 = K.c;
  K.c = mul(c0, 0.85); K.ball(x, y, z, rx * 0.92, ry * 0.92, rz * 0.92, 8, 5, { ao: 0.5, wob: 0.1, top: 0.1 });
  const lay = K.layer; K.layer = 0;
  const sz = Math.min(0.17, Math.max(rx, ry, rz) * 0.36);
  for (let i = 0; i < n; i++) {
    const e = Math.asin(1 - (1.5 * (i + 0.5)) / n), a = i * 2.4 + K.R();
    const dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e);
    const px = x + dx * rx * 0.93, py = y + dy * ry * 0.93, pz = z + dz * rz * 0.93;
    // tangent sideways and down-slope
    const tx = -Math.sin(a), tz = Math.cos(a);
    let ux = dx * Math.sin(e) + dx * 0.25, uy = -Math.cos(e) + 0.15, uz = dz * Math.sin(e) + dz * 0.25;
    const l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l;
    const s = sz * K.rnd(0.8, 1.25), k = 0.72 + 0.4 * (dy * 0.5 + 0.5);
    K.c = K.vary(mix(c0, PAL.leafLight, Math.max(0, dy) * 0.35), 0.1);
    const V = (u, v, o2, kk) => K.v(px + tx * u * s + ux * v * s + dx * o2 * s, py + uy * v * s + dy * o2 * s, pz + tz * u * s + uz * v * s + dz * o2 * s, dx + tx * u * 0.5, dy + 0.35, dz + tz * u * 0.5, 0, 0, kk);
    const A = V(0, -0.6, -0.05, k * 0.75), B = V(0.65, 0.15, 0.12, k), Cc = V(0, 0.85, 0.3, k * 1.1), D = V(-0.65, 0.15, 0.12, k), M = V(0, 0.1, 0.35, k);
    K.otri(A, B, M); K.otri(B, Cc, M); K.otri(Cc, D, M); K.otri(D, A, M);
  }
  K.layer = lay; K.c = c0;
}

const _n = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
/** Five-petal blossom facing direction d. */
export function flower(K, x, y, z, r, col, d = [0, 1, 0.3], petals = 5) {
  _n.set(d[0], d[1], d[2]).normalize(); _a.set(0.3, 1, 0.1); if (Math.abs(_n.y) > 0.95) _a.set(1, 0, 0);
  _a.cross(_n).normalize(); _b.crossVectors(_n, _a);
  K.mat(K.vary(col, 0.08), 'plain', FX.leaf);
  const P = (ang, rr, h, k) => { const c = Math.cos(ang) * rr, s = Math.sin(ang) * rr; return K.v(x + _a.x * c + _b.x * s + _n.x * h, y + _a.y * c + _b.y * s + _n.y * h, z + _a.z * c + _b.z * s + _n.z * h, _n.x + (_a.x * c + _b.x * s) / r * 0.5, _n.y + 0.5, _n.z + (_a.z * c + _b.z * s) / r * 0.5, 0, 0, k); };
  const c = P(0, 0, 0, 0.7), rot = K.R() * 6, st = 6.283 / petals;
  for (let i = 0; i < petals; i++) {
    const a = rot + i * st, l = P(a - st * 0.42, r * 0.75, r * 0.25, 1), t = P(a, r * 1.05, r * 0.3, 1.1), rr = P(a + st * 0.42, r * 0.75, r * 0.25, 1);
    K.otri(c, l, t); K.otri(c, t, rr);
  }
  K.col(col === 0xffc93a || col === 0xffd84a ? 0xc8641e : 0xffc83a);
  const m = P(0, 0, r * 0.3, 1.1), ring = [0, 1, 2, 3].map((i) => P(i * 1.5708, r * 0.3, r * 0.12, 0.9));
  for (let i = 0; 4 > i; i++) K.otri(m, ring[i], ring[(i + 1) % 4]);
}

/** A single curved leaf from base point along yaw, rising then drooping. */
export function leaf(K, x, y, z, yaw, len, wid, rise = 0.6, droop = 0.5, col = PAL.leaf, sway = 0.04) {
  K.mat(K.vary(col, 0.1), 'plain', FX.leaf);
  const cx = Math.cos(yaw), cz = Math.sin(yaw), seg = 4, prev = K.swayFn, base = K.n;
  const ids = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, w = wid * Math.sin(Math.PI * Math.min(0.98, t * 0.92 + 0.06)) * 0.5, f = len * t * (1 - rise * 0.3), h = len * (rise * t - droop * t * t);
    K.sway = sway * t;
    const px = x + cx * f, py = y + h, pz = z + cz * f;
    ids.push([K.v(px - cz * w, py + w * 0.35, pz + cx * w, cx * 0.3 - cz * 0.4, 1, cz * 0.3 + cx * 0.4, t, 0, 0.65 + t * 0.5), K.v(px, py, pz, cx * 0.3, 1, cz * 0.3, t, 0.5, 0.55 + t * 0.5), K.v(px + cz * w, py + w * 0.35, pz - cx * w, cx * 0.3 + cz * 0.4, 1, cz * 0.3 - cx * 0.4, t, 1, 0.65 + t * 0.5)]);
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < 2; j++) { const a = ids[i][j], b = ids[i][j + 1], c = ids[i + 1][j + 1], d = ids[i + 1][j]; K.quad(a, b, c, d); }
  // underside
  const off = K.n - base;
  for (let i = 0; i < off; i++) {
    const s = (base + i) * 3, M = K.M; K.M = IDENT; const NM = K.NM; K.NM = IDENT3; const sh = K.shade; K.shade = null; K.swayFn = null;
    K.sway = K.S[(base + i) * 4 + 1]; const c0 = K.c; K.c = [K.C[s] * 0.8, K.C[s + 1] * 0.8, K.C[s + 2] * 0.8];
    K.v(K.P[s], K.P[s + 1], K.P[s + 2], -K.N[s], -K.N[s + 1], -K.N[s + 2]); K.c = c0; K.M = M; K.NM = NM; K.shade = sh;
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < 2; j++) { const a = ids[i][j] + off, b = ids[i][j + 1] + off, c = ids[i + 1][j + 1] + off, d = ids[i + 1][j] + off; K.quad(a, b, c, d); }
  K.sway = 0; K.swayFn = prev;
}
const IDENT = new THREE.Matrix4(), IDENT3 = new THREE.Matrix3();

export function pot(K, x, y, z, s = 1, flowers = FLOWERS[0], col = PAL.terra) {
  K.mat(col, 'clay');
  K.lathe(x, y, z, [[0.17 * s, 0, 0.7], [0.25 * s, 0.32 * s], [0.29 * s, 0.33 * s], [0.3 * s, 0.42 * s, 1.1], [0.25 * s, 0.43 * s], [0.24 * s, 0.38 * s, 0.6], [0, 0.38 * s, 0.5]], 12);
  bush(K, x, y + 0.55 * s, z, 0.3 * s, { flowers, nf: 6, fs: 0.08 * s });
}

// ---------------- masonry ----------------
/** One rounded stone set into a wall in the XY plane, protruding toward +Z. */
export function stone(K, x, y, w, h, d, col = PAL.stone, z = 0) {
  K.mat(K.vary(col, 0.1, 0.05), 'stone');
  const b = Math.min(w, h) * 0.22, r = Math.min(w, h) * 0.3;
  // 8-point outline, three rings
  const hw = w / 2, hh = h / 2, j = () => K.rnd(-0.04, 0.04) * Math.min(w, h);
  const o = [[hw - r, -hh], [hw, -hh + r], [hw, hh - r], [hw - r, hh], [-hw + r, hh], [-hw, hh - r], [-hw, -hh + r], [-hw + r, -hh]].map(([a, c]) => [a + j(), c + j()]);
  const B = [], C = [];
  for (const [a, c] of o) {
    const nx = a / hw, ny = c / hh;
    B.push(K.v(x + a, y + c, z - 0.01, nx, ny, 0.45, a, c, 0.7));
    const ia = a - Math.sign(a) * b, ic = c - Math.sign(c) * b;
    C.push(K.v(x + ia, y + ic, z + d, nx * 0.15, ny * 0.15, 1, ia, ic, 1.02 + (c / hh) * 0.06));
  }
  for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; K.quad(B[i], B[k], C[k], C[i]); }
  for (let i = 1; i < 7; i++) K.otri(C[0], C[i], C[i + 1]);
}
/** Coursed stones filling a rectangle on the XY plane. */
export function stoneWall(K, x0, x1, y0, y1, o = {}) {
  const rows = Math.max(1, Math.round((y1 - y0) / ((o.row || 0.32) * (Q < 0.6 ? 1.4 : 1)))), rh = (y1 - y0) / rows, col = o.col ?? PAL.stone;
  if (o.mortar !== false) { K.mat(mul(col, 0.5), 'stone'); K.face([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], [0, 0, 1]); }
  for (let r = 0; r < rows; r++) {
    let x = x0;
    while (x < x1 - 0.01) {
      let w = rh * K.rnd(1.3, 2.3) * (x === x0 && r % 2 ? 0.6 : 1); if (x1 - (x + w) < rh * 0.9) w = x1 - x;
      const cx = x + w / 2, cy = y0 + (r + 0.5) * rh;
      if (!o.skip || !o.skip(cx, cy, w, rh)) stone(K, cx, cy, w - 0.025, rh - 0.025, (o.d || 0.07) * K.rnd(0.7, 1.3), Array.isArray(o.cols) ? K.pick(o.cols) : col);
      x += w;
    }
  }
}

// ---------------- walls ----------------
/** Flat wall in XY at z=0 with rectangular holes [{x0,x1,y0,y1}]. */
export function wall(K, x0, x1, y0, y1, holes = [], ao = [0.85, 1, 0.7]) {
  const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h.x0, h.x1])])].filter((v) => v >= x0 && v <= x1).sort((a, b) => a - b);
  const ys = [...new Set([y0, y1, y0 + (y1 - y0) * 0.3, y0 + (y1 - y0) * 0.75, ...holes.flatMap((h) => [h.y0, h.y1])])].filter((v) => v >= y0 && v <= y1).sort((a, b) => a - b);
  const k = (y) => { const t = (y - y0) / (y1 - y0); return t < 0.3 ? ao[0] + (ao[1] - ao[0]) * (t / 0.3) : t < 0.75 ? ao[1] : ao[1] + (ao[2] - ao[1]) * ((t - 0.75) / 0.25); };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const a = xs[i], b = xs[i + 1], c = ys[j], d = ys[j + 1], mx = (a + b) / 2, my = (c + d) / 2;
    if (holes.some((h) => mx > h.x0 && mx < h.x1 && my > h.y0 && my < h.y1)) continue;
    K.face([[a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0]], [0, 0, 1], [k(c), k(c), k(d), k(d)]);
  }
}
export const hole = (x, y, w, h) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2, x, y, w, h });

function reveal(K, x0, x1, y0, y1, d) {
  K.face([[x0, y0, 0], [x0, y0, -d], [x0, y1, -d], [x0, y1, 0]], [1, 0, 0], [0.9, 0.6, 0.6, 0.9]);
  K.face([[x1, y0, 0], [x1, y0, -d], [x1, y1, -d], [x1, y1, 0]], [-1, 0, 0], [0.9, 0.6, 0.6, 0.9]);
  K.face([[x0, y1, 0], [x1, y1, 0], [x1, y1, -d], [x0, y1, -d]], [0, -1, 0], [0.8, 0.8, 0.5, 0.5]);
  K.face([[x0, y0, 0], [x1, y0, 0], [x1, y0, -d], [x0, y0, -d]], [0, 1, 0], [1, 1, 0.7, 0.7]);
}
/** Glass polygon with 0..1 uvs. */
export function glass(K, pts, z, lit = false, tint = 0xffffff) {
  K.mat(tint, 'plain', lit ? FX.lit : FX.glass);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const off = lit ? 0 : 0;
  const ids = pts.map(([x, y]) => K.rawUV(K.v(x, y, z, 0, 0, 1), (x - x0) / (x1 - x0) + off, (y - y0) / (y1 - y0)));
  for (let i = 1; i < ids.length - 1; i++) K.otri(ids[0], ids[i], ids[i + 1]);
}

/**
 * Recessed window centered at (x,y) on the wall plane. o: {trim, shutter, flowers, lit, cols, rows, flat}
 */
export function windowUnit(K, x, y, w, h, o = {}) {
  const trim = o.trim ?? PAL.white, d = o.flat ? 0 : 0.16, x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2;
  const gz = o.flat ? 0.03 : -d;
  if (!o.flat) { K.mat(o.reveal ?? trim, 'wood'); reveal(K, x0, x1, y0, y1, d); }
  glass(K, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], gz, o.lit);
  // curtains
  if (o.curtain) {
    K.mat(o.curtain, 'cloth');
    for (const s of [-1, 1]) {
      const e = x + (s * w) / 2;
      K.grid(3, 4, (u, v) => { const ww = w * (0.3 - 0.2 * Math.sin(v * 2.6)) ; return [e - s * u * ww, y1 - v * h, gz + 0.012 + Math.sin(u * 9) * 0.006, 1 - v * 0.2]; });
    }
  }
  K.mat(trim, 'wood');
  const cols = o.cols ?? 2, rows = o.rows ?? 2;
  for (let i = 1; i < cols; i++) K.box(x0 + (w * i) / cols, y, gz + 0.03, 0.055, h, 0.05, { b: 0.012, skip: 'z' });
  for (let i = 1; i < rows; i++) K.box(x, y0 + (h * i) / rows, gz + 0.035, w, 0.055, 0.05, { b: 0.012, skip: 'z' });
  // inner sash
  for (const s of [-1, 1]) { K.box(x + s * (w / 2 - 0.03), y, gz + 0.03, 0.07, h, 0.06, { b: 0, skip: 'z' }); K.box(x, y + s * (h / 2 - 0.03), gz + 0.03, w, 0.07, 0.06, { b: 0, skip: 'z' }); }
  // outer casing
  const fz = o.flat ? 0.06 : 0.04, fd = o.flat ? 0.14 : 0.1;
  for (const s of [-1, 1]) K.box(x + s * (w / 2 + 0.06), y, fz, 0.14, h + 0.04, fd, { skip: 'z' });
  K.mat(o.head ?? trim, 'wood');
  K.box(x, y1 + 0.08, fz + 0.01, w + 0.4, 0.17, fd + 0.04, { skip: 'z' });
  K.box(x, y1 + 0.19, fz + 0.04, w + 0.52, 0.07, fd + 0.1, { skip: 'z' });
  K.mat(o.sill ?? trim, 'wood');
  K.box(x, y0 - 0.06, 0.08, w + 0.44, 0.12, 0.26, { skip: 'z' });
  if (o.shutter) for (const s of [-1, 1]) {
    const sw = o.sw ?? Math.min(0.5, w * 0.42);
    K.push(x + s * (w / 2 + 0.15), y, 0.1, -s * (o.open ?? 0.18));
    K.mat(K.vary(o.shutter, 0.04), 'wood');
    const cx = (s * sw) / 2;
    K.box(cx, 0, 0, sw, h + 0.06, 0.05, { b: 0.015, grain: 1 });
    if (o.louver) {
      K.col(mul(o.shutter, 0.5)); K.box(cx, 0, 0.02, sw - 0.13, h - 0.1, 0.03, { b: 0, skip: 'z' });
      const n = Math.round(h / 0.13);
      for (let i = 0; i < n; i++) { K.col(mul(o.shutter, 1.08)); K.rbox(cx, -h / 2 + 0.12 + (i * (h - 0.24)) / (n - 1), 0.05, sw - 0.13, 0.1, 0.03, 0.6, 0, 0, { b: 0, skip: 'z', ao: 0.5 }); }
      K.col(o.shutter); K.box(cx, 0, 0.05, sw - 0.1, 0.1, 0.06, { b: 0.01, skip: 'z' });
    } else {
      K.col(mul(o.shutter, 0.55)); for (const q of [-1, 1]) K.box(cx + (q * sw) / 6, 0, 0.026, 0.018, h + 0.04, 0.01, { b: 0, skip: 'z' });
      K.col(mul(o.shutter, 0.85)); for (const t of [-1, 1]) K.box(cx, t * h * 0.32, 0.045, sw - 0.04, 0.12, 0.05, { b: 0.015, skip: 'z' });
      K.beam([cx - s * (sw / 2 - 0.08), -h * 0.3, 0.04], [cx + s * (sw / 2 - 0.08), h * 0.3, 0.04], 0.09, 0.04, { up: [0, 0, 1], b: 0.01 });
    }
    K.mat(PAL.iron, 'plain'); for (const t of [-1, 1]) K.box(s * 0.1, t * h * 0.32, 0.08, 0.2, 0.045, 0.02, { b: 0, skip: 'z' });
    K.pop();
  }
  if (o.flowers) flowerBox(K, x, y0 - 0.3, 0.2, w + 0.2, o.flowers, o.boxCol ?? PAL.timberLight);
}

export function flowerBox(K, x, y, z, w, flowers, col = PAL.timberLight) {
  K.mat(col, 'planks'); K.box(x, y, z, w, 0.28, 0.34, { grain: 0, ao: 0.25 });
  K.mat(mul(col, 0.8), 'wood'); K.box(x, y + 0.13, z, w + 0.06, 0.06, 0.4, { b: 0.015 });
  for (const s of [-1, 1]) K.box(x + s * w * 0.32, y - 0.2, z - 0.06, 0.08, 0.16, 0.2, { b: 0.015 });
  const n = Math.max(3, Math.round(w / 0.3));
  K.phase = K.R();
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + ((i + 0.5) / n) * w;
    K.mat(K.vary(mix(PAL.leaf, PAL.leafLight, K.rnd(0, 0.4)), 0.1), 'leaf', FX.leaf);
    tuft(K, px, y + 0.22, z + 0.02, 0.22, 0.17, 0.2, 7);
    if (i % 2 === 0) leaf(K, px, y + 0.2, z + 0.15, 1.57 + K.rnd(-0.4, 0.4), 0.22, 0.16, 0.4, 1.2, PAL.leaf);
  }
  const nf = Math.round(n * 2.2 * Math.max(0.6, Q));
  for (let i = 0; i < nf; i++) {
    const px = x + K.rnd(-0.48, 0.48) * w, a = K.rnd(-0.2, 1.3);
    flower(K, px, y + 0.24 + Math.cos(a) * 0.17, z + 0.03 + Math.sin(a) * 0.21, K.rnd(0.075, 0.105), flowers[i % flowers.length], [K.rnd(-0.3, 0.3), Math.cos(a), Math.sin(a) + 0.2]);
  }
}

export function roundWindow(K, x, y, r, o = {}) {
  const trim = o.trim ?? PAL.white;
  glass(K, circlePts(r, 18).map(([a, b]) => [x + a, y + b]), 0.03, o.lit);
  K.mat(o.frame ?? trim, 'wood'); K.torus(x, y, 0.06, r + 0.04, 0.09, 20, 6);
  K.mat(trim, 'wood'); K.box(x, y, 0.06, r * 2, 0.06, 0.05, { b: 0.01 }); K.box(x, y, 0.06, 0.06, r * 2, 0.05, { b: 0.01 });
  if (o.spokes) for (const a of [0.785, -0.785]) K.rbox(x, y, 0.06, r * 2, 0.04, 0.04, 0, 0, a, { b: 0 });
}

/** Arched window standing proud of the wall (used where a recess is impractical) or set in a rectangular hole. */
export function archWindow(K, x, y0, w, h, o = {}) {
  const trim = o.trim ?? PAL.white, rise = o.rise ?? w / 2, rec = o.recess ? 0.18 : 0;
  const pts = archPts(w, h, rise, 10).map(([a, b]) => [x + a, y0 + b]);
  if (rec) {
    K.mat(o.reveal ?? trim, 'wood'); reveal(K, x - w / 2, x + w / 2, y0, y0 + h, rec);
    // fill spandrels
    K.mat(o.wall ?? PAL.cream, o.wallTex || 'plaster');
    const sy = y0 + h - rise;
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * Math.PI / 2, a1 = ((i + 1) / 5) * Math.PI / 2;
      const p0 = [x + s * Math.cos(a0) * w / 2, sy + Math.sin(a0) * rise], p1 = [x + s * Math.cos(a1) * w / 2, sy + Math.sin(a1) * rise];
      K.face([[x + (s * w) / 2, y0 + h, 0], [...p0, 0], [...p1, 0]], [0, 0, 1]);
      K.face([[...p0, 0], [...p1, 0], [...p1, -rec], [...p0, -rec]], [-s * Math.cos(a0), -Math.sin(a0), 0], 0.7);
    }
  }
  const gz = rec ? -rec : 0.03;
  glass(K, pts, gz, o.lit);
  K.mat(trim, 'wood');
  const path = [[x + w / 2 + 0.05, y0, 0.05], ...archPts(w + 0.1, h + 0.05, rise + 0.05, 10).slice(2).map(([a, b]) => [x + a, y0 + b, 0.05]), [x - w / 2 - 0.05, y0, 0.05]];
  K.sweep(path, chamferRect(0.14, rec ? 0.12 : 0.16, 0.03), { up: [0, 0, 1] });
  K.box(x, y0 + h / 2, gz + 0.03, 0.06, h, 0.05, { b: 0.01, skip: 'z' });
  const bars = o.bars ?? 2;
  for (let i = 1; i <= bars; i++) K.box(x, y0 + ((h - rise) * i) / bars, gz + 0.035, w, 0.06, 0.05, { b: 0.01, skip: 'z' });
  K.mat(o.key ?? trim, 'stone'); K.extrude([[x - 0.09, y0 + h - 0.06], [x + 0.09, y0 + h - 0.06], [x + 0.13, y0 + h + 0.2], [x - 0.13, y0 + h + 0.2]], 0, 0.16, { back: false });
  K.mat(o.sill ?? trim, 'stone'); K.box(x, y0 - 0.06, 0.08, w + 0.45, 0.13, 0.26, { skip: 'z' });
  if (o.flowers) flowerBox(K, x, y0 - 0.32, 0.2, w + 0.1, o.flowers, o.boxCol);
}

// ---------------- doors ----------------
/** Arched plank door in a rectangular hole; base at y0. */
export function door(K, x, y0, w, h, o = {}) {
  const rise = o.rise ?? 0.35, rec = 0.2, col = o.col ?? PAL.timberLight, frame = o.frame ?? PAL.timber, sy = y0 + h - rise;
  K.mat(frame, 'wood'); reveal(K, x - w / 2, x + w / 2, y0, y0 + h, rec);
  K.mat(o.wall ?? PAL.cream, o.wallTex || 'plaster');
  const top = (u) => sy + Math.sqrt(Math.max(0, 1 - u * u)) * rise;
  for (let i = 0; i < 10; i++) { const u0 = -1 + i / 5, u1 = u0 + 0.2; K.face([[x + (u0 * w) / 2, top(u0), 0], [x + (u1 * w) / 2, top(u1), 0], [x + (u1 * w) / 2, y0 + h, 0], [x + (u0 * w) / 2, y0 + h, 0]], [0, 0, 1]); K.face([[x + (u0 * w) / 2, top(u0), 0], [x + (u1 * w) / 2, top(u1), 0], [x + (u1 * w) / 2, top(u1), -rec], [x + (u0 * w) / 2, top(u0), -rec]], [0, -1, 0], 0.6); }
  const n = o.double ? 8 : 5;
  for (let i = 0; i < n; i++) {
    const u0 = -1 + (2 * i) / n, u1 = -1 + (2 * (i + 1)) / n;
    K.mat(K.vary(col, 0.07), 'wood');
    K.extrude([[x + (u0 * w) / 2 + 0.005, y0], [x + (u1 * w) / 2 - 0.005, y0], [x + (u1 * w) / 2 - 0.005, top(u1)], [x + (((u0 + u1) / 2) * w) / 2, top((u0 + u1) / 2)], [x + (u0 * w) / 2 + 0.005, top(u0)]], -rec - 0.05, -rec + 0.04, { b: 0.018, back: false, swap: true });
  }
  const fz = -rec + 0.06;
  K.mat(mul(col, 0.78), 'wood');
  for (const t of [0.22, 0.62]) K.box(x, y0 + h * t, fz, w - 0.04, 0.14, 0.05, { b: 0.015, skip: 'z' });
  if (o.double) K.box(x, y0 + h / 2, fz + 0.01, 0.08, h, 0.06, { b: 0.015 });
  K.mat(PAL.iron, 'plain', FX.gloss);
  for (const t of [0.22, 0.62]) for (const s of o.double ? [-1, 1] : [-1]) K.box(x + s * (w / 2 - 0.25), y0 + h * t, fz + 0.03, 0.5, 0.06, 0.03, { b: 0.01 });
  K.mat(PAL.brass, 'plain', FX.gloss);
  for (const s of o.double ? [-1, 1] : [1]) { const kx = o.double ? x + s * 0.16 : x + w / 2 - 0.2; K.ball(kx, y0 + 1.05, fz + 0.07, 0.06, 0.06, 0.06, 8, 5); K.box(kx, y0 + 1.05, fz + 0.01, 0.1, 0.2, 0.04, { b: 0.01 }); }
  if (o.peep !== false) {
    K.push(0, 0, fz - 0.02);
    if (o.double) for (const s of [-1, 1]) { const cx = x + (s * w) / 4, cy = y0 + h * 0.76; glass(K, archPts(0.5, 0.55, 0.25, 6).map(([a, b]) => [cx + a, cy - 0.25 + b]), 0.03, true); K.mat(PAL.white, 'wood'); K.sweep([[cx + 0.26, cy - 0.26, 0.04], ...archPts(0.52, 0.57, 0.26, 6).slice(2).map(([a, b]) => [cx + a, cy - 0.26 + b, 0.04]), [cx - 0.26, cy - 0.26, 0.04], [cx + 0.26, cy - 0.26, 0.04]], chamferRect(0.07, 0.06, 0.015), { up: [0, 0, 1] }); K.box(cx, cy, 0.05, 0.04, 0.55, 0.04, { b: 0 }); }
    else roundWindow(K, x, y0 + h * 0.8, 0.2, { lit: true, frame: mul(col, 0.7), trim: mul(col, 0.7) });
    K.pop();
  }
  // surround
  K.mat(frame, o.stoneFrame ? 'stone' : 'wood');
  const fw = o.fw ?? 0.2;
  const path = [[x + w / 2 + fw / 2, y0, 0.06]];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; path.push([x + Math.cos(a) * (w / 2 + fw / 2), sy + Math.sin(a) * (rise + fw / 2), 0.06]); }
  path.push([x - w / 2 - fw / 2, y0, 0.06]);
  K.sweep(path, chamferRect(fw, 0.2, 0.04), { up: [0, 0, 1] });
  for (const s of [-1, 1]) K.box(x + s * (w / 2 + fw / 2), y0 + 0.15, 0.08, fw + 0.1, 0.3, 0.28);
}

// ---------------- roofs ----------------
/**
 * One overlapping roof tile. F(a, s, o) maps tile coords to a point; emitted through a generic mapper.
 */
function tile(K, map, nrm, w, len, o) {
  const th = o.th ?? 0.07, arch = o.arch ?? 0, round = o.round ?? 0.25, cols = Q < 0.6 ? 2 : o.cols ?? 3;
  const rows = [];
  // rows: [s, offset, shade]
  const R = o.lite || Q < 0.6 ? [[0, 0, 0.55], [0.06, 1, 1.12], [1, 0.05, 0.5]] : [[0, -0.2, 0.5], [0.0, 0.8, 1.0], [0.12, 1, 1.12], [1, 0.0, 0.45]];
  const uo = K.uo, vo = K.vo;
  for (let r = 0; r < R.length; r++) {
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const a = c / cols - 0.5, e = Math.abs(a) * 2;
      let s = R[r][0]; const lift = round * 0.35 * (e * e * e) * (1 - s);
      const bulge = arch * (1 - e * e) ;
      const edge = c === 0 || c === cols ? 0.55 : 1;
      const off = th * R[r][1] * (arch ? 1 : edge) + bulge * (1 - s * 0.6) + 0.012;
      const p = map(a * w, (s + lift) * len, off);
      const tilt = r === 0 ? -1.2 : r === 1 && !o.lite ? -0.5 : 0.12;
      const n = nrm(a * (arch ? 1.8 : 0.7), tilt);
      row.push(K.v(p[0], p[1], p[2], n[0], n[1], n[2], a * w + uo, s * len + vo, R[r][2] * (c === 0 || c === cols ? 0.85 : 1)));
    }
    rows.push(row);
  }
  for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < cols; c++) K.quad(rows[r][c], rows[r][c + 1], rows[r + 1][c + 1], rows[r + 1][c]);
}

/**
 * Cover a parametric slope with tiles. S(u, t) -> [x,y,z] where u in meters across and t in [0,1] eave->ridge.
 * span(t) -> [u0,u1]. len = slope length in meters.
 */
export function tiles(K, S, len, span, o = {}) {
  const qs = 1 / Math.sqrt(Math.max(0.4, Math.min(1.2, Q))), tw = (o.tw ?? 0.5) * qs, step = (o.step ?? 0.36) * qs;
  const rows = o.rows ?? Math.max(2, Math.round(len / step)), dt = 1 / rows;
  const base = rgb(o.col), alt = rgb(o.alt ?? o.col);
  for (let r = 0; r < rows; r++) {
    const t0 = r * dt, t1 = Math.min(1, t0 + dt * 1.45);
    const [u0, u1] = span(t0);
    const width = u1 - u0; if (width < 0.05) continue;
    const n = Math.max(1, Math.round(width / tw)), cw = width / n, shift = r % 2 ? 0.5 : 0;
    for (let i = shift ? -1 : 0; i < n; i++) {
      const a = Math.max(u0, u0 + (i + shift) * cw), b = Math.min(u1, u0 + (i + 1 + shift) * cw);
      if (b - a < 0.08) continue;
      const uc = (a + b) / 2, p0 = S(uc, t0), p1 = S(uc, t1), pu = S(uc + 0.05, t0);
      if (o.skip && o.skip(p0, p1)) continue;
      let tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2]; const L = Math.hypot(tx, ty, tz) || 1; tx /= L; ty /= L; tz /= L;
      let ax = pu[0] - p0[0], ay = pu[1] - p0[1], az = pu[2] - p0[2]; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      let nx = ay * tz - az * ty, ny = az * tx - ax * tz, nz = ax * ty - ay * tx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const patch = 0.5 + 0.5 * Math.sin(uc * 0.9 + t0 * 7 + (o.seed || 0)) * Math.sin(uc * 0.37 - t0 * 4);
      const c = K.vary(mix(base, alt, Math.min(1, patch * 0.7 + (K.R() < 0.12 ? 0.6 : 0))), o.vary ?? 0.09, 0.04);
      K.mat(mul(c, 0.9 + t0 * 0.18), 'clay');
      const j = K.rnd(-0.02, 0.02), lift = K.rnd(0, 0.015), skew = K.rnd(-0.03, 0.03);
      const map = (aa, s, off) => { s += j; off += lift + aa * skew; return [p0[0] + ax * aa + tx * s + nx * off, p0[1] + ay * aa + ty * s + ny * off, p0[2] + az * aa + tz * s + nz * off]; };
      const nrm = (sa, st) => [nx + ax * sa + tx * st, ny + ay * sa + ty * st, nz + az * sa + tz * st];
      tile(K, map, nrm, b - a - 0.015, L, o);
    }
  }
}

/**
 * Gable roof. Ridge along local X at height y+rise, eaves toward ±Z.
 * Returns helper { y(z) } giving the underside height.
 */
export function gableRoof(K, o) {
  const { hl, hd, y, rise, over = 0.7, gover = 0.6, thick = 0.22, flare = 0.35, sagY = 0.12 } = o;
  const E = hd + over, X = hl + gover;
  // profile: height of underside at distance zz from ridge
  const prof = (zz) => { const t = Math.min(1.2, zz / hd); const lin = 1 - t; const cur = lin > 0 ? Math.pow(lin, 1 + flare) : lin * Math.max(0.2, 1 - flare * 1.5); return y + rise * (lin * 0.35 + cur * 0.65); };
  const sg = (x) => -sagY * Math.max(0, 1 - (x / X) ** 2);
  const Y = (x, zz) => prof(zz) + sg(x) * Math.max(0, 1 - zz / E);
  const sides = o.sides || [1, -1];
  const x0 = o.x0 ?? -X, x1 = o.x1 ?? X;
  const slopeLen = Math.hypot(E, rise);
  for (const s of sides) {
    const S = (u, t) => { const zz = E * (1 - t); return [u, Y(u, zz) + thick, s * zz]; };
    // deck
    K.mat(o.under ?? PAL.timber, 'planks');
    const nu = Math.max(2, Math.round((x1 - x0) / 1.5));
    K.grid(nu, 6, (u, v) => { const x = x0 + (x1 - x0) * u, zz = E * (1 - v); return [x, Y(x, zz), s * zz, 0.75]; }, { flip: s > 0, su: x1 - x0, sv: slopeLen });
    K.mat(mul(o.col, 0.45), 'plain');
    K.grid(nu, 6, (u, v) => { const x = x0 + (x1 - x0) * u, zz = E * (1 - v); return [x, Y(x, zz) + thick, s * zz]; }, { flip: s < 0 });
    tiles(K, S, slopeLen, () => [x0, x1], { ...o, seed: s * 3 + (o.seed || 0) });
    // fascia
    K.mat(o.trim ?? PAL.timber, 'wood');
    const fy = Y(0, E);
    K.box((x0 + x1) / 2, fy + thick * 0.4, s * (E + 0.02), x1 - x0 + 0.1, thick + 0.12, 0.12);
    // barge boards
    for (const [ex, on] of [[x0, o.barge0 !== false], [x1, o.barge1 !== false]]) {
      if (!on) continue;
      const path = []; for (let i = 0; i <= 8; i++) { const zz = (E + 0.08) * (1 - i / 8); path.push([ex, Y(ex, Math.min(zz, E)) + thick * 0.55 - (zz > E ? 0.03 : 0), s * zz - s * 0.02]); }
      K.mat(o.barge ?? o.trim ?? PAL.timber, 'wood');
      K.sweep(path, chamferRect(0.16, thick + 0.2, 0.04));
    }
    // rafter tails
    if (o.rafters !== false) {
      K.mat(o.under ?? PAL.timber, 'wood');
      const n = Math.floor((hl * 2) / 0.9);
      for (let i = 0; i <= n; i++) { const x = -hl + 0.2 + ((hl * 2 - 0.4) * i) / n; if (x < x0 || x > x1) continue; K.beam([x, Y(x, hd) - 0.06, s * (hd - 0.05)], [x, Y(x, E - 0.08) - 0.06, s * (E - 0.08)], 0.12, 0.14, { b: 0.02 }); }
    }
    // gutter
    if (o.gutter) {
      K.mat(o.gutter, 'plain', FX.gloss);
      const gy = fy - 0.02, gz = s * (E + 0.17);
      const gp = [[-0.11, 0.06], [-0.1, -0.02], [-0.05, -0.08], [0.05, -0.08], [0.1, -0.02], [0.11, 0.06], [0, 0.03, 0.5]];
      const segs = s > 0 && o.gutterGap ? [[x0 + 0.05, -o.gutterGap], [o.gutterGap, x1 - 0.05]] : [[x0 + 0.05, x1 - 0.05]];
      for (const [ga, gb] of segs) K.sweep([[ga, gy, gz], [gb, gy, gz]], gp);
      for (const dx of o.spouts || [hl - 0.25]) {
        const wx = Math.sign(dx) * 0 + dx;
        K.tube(curve([[wx, gy - 0.05, gz], [wx, gy - 0.3, gz - s * 0.1], [wx, gy - 0.6, s * (hd + 0.16)], [wx, gy - 0.9, s * (hd + 0.14)]], 6), 0.055, 6);
        K.tube([[wx, gy - 0.85, s * (hd + 0.14)], [wx, 0.35, s * (hd + 0.14)], [wx, 0.18, s * (hd + 0.22)], [wx, 0.12, s * (hd + 0.4)]], 0.055, 6);
        for (const yy of [1, 2.2]) K.cyl(wx, yy, s * (hd + 0.14), 0.07, 0.07, 0.06, 6);
      }
    }
  }
  // ridge caps
  K.mat(o.ridge ?? mul(o.col, 0.8), 'clay');
  const n = Math.max(2, Math.round((x1 - x0) / 0.55)), rc = o.ridge ?? mul(o.col, 0.82), rr = o.rr ?? 0.2;
  for (let i = 0; i < n; i++) {
    const a = x0 - 0.08 + ((x1 - x0 + 0.16) * i) / n, b = a + (x1 - x0 + 0.16) / n + 0.06;
    K.col(K.vary(rc, 0.07));
    const ya = Y(a, 0) + thick + 0.04, yb = Y(b, 0) + thick + 0.04;
    K.grid(2, 6, (u, v) => { const an = -0.25 + v * (Math.PI + 0.5), r = rr * (u === 0 ? 1.12 : u === 0.5 ? 1.05 : 0.95); return [a + (b - a) * (u === 0.5 ? 0.15 : u), (ya + (yb - ya) * u) + Math.sin(an) * r * 0.85, Math.cos(an) * r, u === 1 ? 0.7 : 1.05]; }, { flip: false });
  }
  for (const [ex, sg2, on] of [[x0 - 0.08, -1, o.barge0 !== false], [x1 + 0.14, 1, o.barge1 !== false]]) if (on) {
    const yy = Y(ex, 0) + thick + 0.04; const pts = []; for (let i = 0; i <= 8; i++) { const an = -0.25 + (i / 8) * (Math.PI + 0.5); pts.push([ex, yy + Math.sin(an) * rr * 0.9, Math.cos(an) * rr]); }
    K.face(pts, [sg2, 0, 0], 0.8);
  }
  return { Y, prof, E, X, top: y + rise + thick };
}

/** Gable infill wall in the local XY plane following roof underside. */
export function gableFill(K, R, hd, y, xAt = 0) {
  const pts = [[-hd, y - 0.05]];
  for (let i = 0; i <= 12; i++) { const u = -hd + (2 * hd * i) / 12; pts.push([u, R.Y(xAt, Math.abs(u)) + 0.08]); }
  pts.push([hd, y - 0.05]);
  const c = K.v(0, y, 0, 0, 0, 1, 0, y, 0.95);
  const ids = pts.map(([a, b]) => K.v(a, b, 0, 0, 0, 1, a, b, 0.85));
  for (let i = 0; i < ids.length - 1; i++) K.otri(c, ids[i], ids[i + 1]);
}

/** Conical / pyramidal tiled roof. */
export function coneRoof(K, x, y, z, r, h, o = {}) {
  const seg = o.seg ?? 16, flare = o.flare ?? 0.4;
  const R = (t) => r * (1 - t) * (1 - flare * Math.sin(t * Math.PI) * 0.45) + 0.02;
  const pr = []; for (let i = 0; i <= 8; i++) pr.push([R(i / 8), (h * i) / 8]);
  K.mat(mul(o.col, 0.45), 'plain'); K.lathe(x, y, z, pr, seg, { a0: o.a0 || 0 });
  K.mat(o.under ?? PAL.timber, 'wood'); K.lathe(x, y, z, [[0, 0.15, 0.6], [r, -0.12, 0.8], [r + 0.03, 0.02]], seg, { a0: o.a0 || 0 });
  const len = Math.hypot(r, h);
  if (o.flat) {
    // pyramid faces
    for (let f = 0; f < seg; f++) {
      const a = (o.a0 || 0) + ((f + 0.5) / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), ap = Math.cos(Math.PI / seg), half = Math.sin(Math.PI / seg);
      const S = (u, t) => { const rr = R(t) * ap; return [x + ca * rr - sa * u, y + h * t, z + sa * rr + ca * u]; };
      tiles(K, (u, t) => S(u, t * 0.92), len * 0.92, (t) => { const w = R(t * 0.92) * half; return [-w, w]; }, o);
      K.mat(o.ridge ?? mul(o.col, 0.8), 'clay');
      const ea = (o.a0 || 0) + (f / seg) * Math.PI * 2; K.tube([0, 0.25, 0.5, 0.75, 1].map((t) => [x + Math.cos(ea) * R(t), y + h * t + 0.06, z + Math.sin(ea) * R(t)]), (t) => 0.13 - t * 0.07, 6);
    }
  } else {
    const S = (u, t) => { const tt = t * 0.9, a = u / r; return [x + Math.cos(a) * R(tt), y + h * tt, z + Math.sin(a) * R(tt)]; };
    // tiles keep angular width: build per ring
    const rows = Math.max(3, Math.round((len * 0.9) / (o.step ?? 0.4)));
    for (let i = 0; i < rows; i++) {
      const t0 = i / rows, t1 = Math.min(1.02, (i + 1.4) / rows), circ = 2 * Math.PI * R(t0 * 0.9);
      const S2 = (u, t) => S((u / circ) * 2 * Math.PI * r + (i % 2) * 0.3, t0 + (t1 - t0) * t);
      tiles(K, S2, 1, () => [0, circ], { ...o, rows: 1, seed: i });
    }
  }
  K.mat(o.finial ?? PAL.brass, 'plain', FX.gloss);
  K.lathe(x, y + h * 0.86, z, [[R(0.86) + 0.08, 0], [0.12, h * 0.14], [0.2, h * 0.14 + 0.15], [0.08, h * 0.14 + 0.3], [0.02, h * 0.14 + 0.8], [0, h * 0.14 + 0.85]], 10);
}

// ---------------- small fixtures ----------------
/** Hanging lantern centered at (x,y,z). */
export function lantern(K, x, y, z, s = 1, metal = PAL.iron) {
  K.push(x, y, z, 0.785, 0, 0, s);
  K.mat(PAL.glow, 'plain', FX.glow); K.lathe(0, -0.16, 0, [[0.09, 0], [0.13, 0.3]], 4, { crease: 2 });
  K.mat(metal, 'plain', FX.gloss);
  K.lathe(0, 0.13, 0, [[0, 0], [0.2, 0], [0.2, 0.03], [0.08, 0.12], [0.03, 0.16], [0.04, 0.2], [0, 0.24]], 4, { crease: 0.3 });
  K.lathe(0, -0.24, 0, [[0, -0.04], [0.05, 0], [0.13, 0.06], [0.13, 0.1], [0, 0.1]], 4, { crease: 0.3 });
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; K.rod([Math.cos(a) * 0.1, -0.16, Math.sin(a) * 0.1], [Math.cos(a) * 0.14, 0.14, Math.sin(a) * 0.14], 0.016, 0.016, 4, { top: false }); }
  K.pop();
}
export function wallLantern(K, x, y) {
  K.mat(PAL.iron, 'plain', FX.gloss);
  K.box(x, y, 0.03, 0.12, 0.3, 0.06, { b: 0.015 });
  K.tube(curve([[x, y + 0.05, 0.03], [x, y + 0.2, 0.2], [x, y + 0.18, 0.36], [x, y + 0.1, 0.38]], 6), 0.02, 5);
  lantern(K, x, y - 0.1, 0.38, 0.9);
}

export function chimney(K, x, z, y0, y1, w = 1, d = 1, o = {}) {
  const col = o.col ?? 0xc98a6a;
  K.mat(mul(col, 0.5), 'stone'); K.box(x, (y0 + y1) / 2, z, w - 0.06, y1 - y0, d - 0.06, { b: 0 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, hw = (i % 2 ? d : w) / 2, off = (i % 2 ? w : d) / 2;
    K.push(x, 0, z, a); K.push(0, 0, off - 0.04);
    stoneWall(K, -hw, hw, y0, y1, { row: o.row || 0.28, col, cols: o.cols, mortar: false, d: 0.08 });
    K.pop(); K.pop();
  }
  K.mat(o.cap ?? PAL.stoneWarm, 'stone');
  if (o.bare) { K.box(x, y1, z, w + 0.14, 0.12, d + 0.14, { b: 0.04 }); return null; }
  K.box(x, y1 + 0.05, z, w + 0.2, 0.16, d + 0.2, { b: 0.04 });
  K.box(x, y1 + 0.22, z, w + 0.36, 0.18, d + 0.36, { b: 0.05 });
  K.mat(0x2a2228, 'plain'); K.box(x, y1 + 0.315, z, w - 0.3, 0.02, d - 0.3, { b: 0 });
  if (o.pots !== false) { K.mat(PAL.terra, 'clay'); for (const s of w > 0.9 ? [-1, 1] : [0]) K.lathe(x + s * w * 0.22, y1 + 0.3, z, [[0.17, 0, 0.8], [0.13, 0.35], [0.17, 0.38], [0.17, 0.46], [0.11, 0.46], [0.1, 0.3, 0.3], [0, 0.3, 0.2]], 10); }
  return K.world(x, y1 + 0.7, z);
}

/** Text quad in XY facing +Z. */
export function label(T, rect, x, y, z, w, h) {
  const [u0, v0, u1, v1] = rect;
  const a = T.rawUV(T.v(x - w / 2, y - h / 2, z, 0, 0, 1), u0, v0), b = T.rawUV(T.v(x + w / 2, y - h / 2, z, 0, 0, 1), u1, v0), c = T.rawUV(T.v(x + w / 2, y + h / 2, z, 0, 0, 1), u1, v1), d = T.rawUV(T.v(x - w / 2, y + h / 2, z, 0, 0, 1), u0, v1);
  T.quad(a, b, c, d);
}
