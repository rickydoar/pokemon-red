import { rng } from '../../../../../core.js';
import { circlePts } from '../../../../../hd/town/kit.js';
import { glass, windowUnit, door, hole, wall, gableRoof, gableFill, lantern, FLOWERS } from '../../../../../hd/town/parts.js';
import { clothGrid, sync, sign } from '../../../../../hd/world/civic/common.js';
import { ST, rectPlan } from './facade.js';
import { C, FX, CFX, HP, LO, HI, blk, soft, mul } from './util.js';
import { chochin } from './props.js';

// Low buildings of the side districts. Each stands in a frame whose front faces +Z.

/** Places a building over a world box with its front toward side f (0 S, 1 E, 2 N, 3 W). */
export function frame([x0, z0, x1, z1], f) {
  const w = (x1 - x0) / 2, d = (z1 - z0) / 2;
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: f % 2 ? d : w, hd: f % 2 ? w : d, ry: f * HP };
}

/** Curved kawara roof, ridge along X. */
export function kawara(K, hl, hd, y, rise, col = 0x4e5664, o = {}) {
  const over = o.over ?? 0.9, E = hd + over, X = hl + (o.gover ?? 0.4), lift = o.lift ?? 0.25;
  const Y = (x, t) => y + rise * Math.pow(1 - t, 1.5) + lift * Math.pow(Math.abs(x) / X, 4) * t;
  const nu = LO ? 2 : 6, nv = LO ? 3 : 5;
  for (const s of [1, -1]) {
    const P = (u, v) => { const x = -X + 2 * X * u; return [x, Y(x, v), s * E * v]; };
    K.mat(col, 'clay');
    K.grid(nu, nv, (u, v) => [...P(u, v), 1.05 - v * 0.15], { flip: s > 0, su: X * 2, sv: E });
    K.mat(C.woodDark, 'planks');
    K.grid(nu, 2, (u, v) => { const p = P(u, v); return [p[0], p[1] - 0.14, p[2], 0.7]; }, { flip: s < 0, su: X * 2, sv: E });
    // tile ribs
    if (!o.plain) {
      const n = Math.round((X * 2) / (LO ? 1.2 : 0.55));
      K.mat(mul(col, 1.18), 'clay');
      for (let i = 0; i <= n; i++) {
        const x = -X + (2 * X * i) / n, w = 0.09;
        for (let j = 0; j < 3; j++) {
          const t0 = j / 3, t1 = (j + 1) / 3, a = Y(x, t0), b = Y(x, t1);
          const A = K.v(x - w, a, s * E * t0, -0.7, 0.7, s * 0.3, 0, 0, 0.85), B = K.v(x, a + 0.09, s * E * t0, 0, 1, s * 0.3, 0, 0, 1.1), Cc = K.v(x + w, a, s * E * t0, 0.7, 0.7, s * 0.3, 0, 0, 0.85);
          const D = K.v(x - w, b, s * E * t1, -0.7, 0.7, s * 0.3, 0, 1, 0.8), F = K.v(x, b + 0.09, s * E * t1, 0, 1, s * 0.3, 0, 1, 1), G = K.v(x + w, b, s * E * t1, 0.7, 0.7, s * 0.3, 0, 1, 0.8);
          K.quad(A, B, F, D); K.quad(B, Cc, G, F);
        }
      }
    }
    K.mat(o.edge ?? mul(col, 0.8), 'clay');
    K.tube(Array.from({ length: nu + 1 }, (_, i) => { const x = -X + (2 * X * i) / nu; return [x, Y(x, 1) - 0.05, s * E]; }), 0.1, 4);
  }
  K.mat(o.ridge ?? mul(col, 0.75), 'clay');
  K.box(0, y + rise + 0.1, 0, X * 2 + 0.2, 0.35, 0.4, { b: 0.05 });
  for (const s of [-1, 1]) K.box(s * X, y + rise + 0.25, 0, 0.3, 0.6, 0.55, { b: 0.05 });
  // gable infill
  if (o.fill) for (const s of [-1, 1]) {
    K.mat(o.fill, 'plaster');
    const pts = [[s * hl, y - 0.1, -hd]];
    for (let i = 0; i <= 8; i++) { const z = -hd + (2 * hd * i) / 8; pts.push([s * hl, Y(s * hl, Math.abs(z) / E) - 0.05, z]); }
    pts.push([s * hl, y - 0.1, hd]);
    K.face(pts, [s, 0, 0], 0.9);
  }
}

/** Skirt roof along a front. */
function hisashi(K, hw, y, dep, col) {
  K.mat(col, 'clay'); K.face([[-hw, y, dep], [hw, y, dep], [hw, y + 0.5, 0], [-hw, y + 0.5, 0]], [0, 1, 0.5]);
  K.mat(C.woodDark, 'planks'); K.face([[-hw, y - 0.1, dep], [hw, y - 0.1, dep], [hw, y + 0.4, 0], [-hw, y + 0.4, 0]], [0, -1, 0], 0.7);
  K.mat(mul(col, 0.8), 'clay'); K.box(0, y - 0.04, dep, hw * 2, 0.16, 0.14, { b: 0 });
  if (HI) { K.mat(mul(col, 1.2), 'clay'); for (let x = -hw + 0.2; x < hw; x += 0.5) K.beam([x, y + 0.05, dep], [x, y + 0.55, 0], 0.1, 0.08, { b: 0 }); }
}

function lit(K, x0, y0, x1, y1, z, col = 0xffc880) {
  K.mat(mul(col, 0.72), 'plain', CFX.room);
  const ids = [[x0, y0, 0, 0], [x1, y0, 1, 0], [x1, y1, 1, 1], [x0, y1, 0, 1]].map(([x, y, u, v]) => K.rawUV(K.v(x, y, z, 0, 0, 1), u, v));
  K.quad(...ids);
}
function lattice(K, x0, x1, y0, y1, z, col = C.woodDark, gap = 0.22) {
  K.mat(col, 'wood');
  const n = Math.max(2, Math.round((x1 - x0) / (LO ? gap * 2 : gap)));
  for (let i = 0; i <= n; i++) K.box(x0 + ((x1 - x0) * i) / n, (y0 + y1) / 2, z, 0.06, y1 - y0, 0.08, { b: 0, skip: 'zyY' });
  for (const y of [y0, y1, y0 + (y1 - y0) * 0.7]) K.box((x0 + x1) / 2, y, z + 0.02, x1 - x0 + 0.06, 0.09, 0.1, { b: 0, skip: 'z' });
}

const NOREN = [0x2e4a7a, 0xa83a2e, 0x3e6a4a, 0x7a4a2a, 0x6a3a6a, 0xc88a2a];
const SHOPS = ['TEA', 'SOBA', 'DANGO', 'INK & BRUSH', 'FANS', 'RAMEN', 'POTTERY', 'MOCHI', 'UDON', 'KIMONO', 'SENBEI', 'LANTERNS'];

/** Two-storey wooden townhouse of the old quarter. */
export function machiya(X, b, f, seed, o = {}) {
  const { x, z, hw, hd, ry } = frame(b, f), R = rng(seed * 31 + 7), pick = (l) => l[Math.floor(R() * l.length)];
  const L = X.base, K = L.K;
  const plaster = pick([0xefe2c8, 0xe6d2b0, 0xdcc4a0, 0xf2e8d8, 0xd8b890]), wood = pick([0x5c3a2a, 0x6e4630, 0x4a3228, 0x7a4a32]);
  const roof = pick([0x4e5664, 0x5a5e6a, 0x46505a, 0x6a5a58]), noren = pick(NOREN);
  const h1 = 3.1, h2 = 2.8 + R() * 0.5, H = h1 + h2;
  X.solid(...b, H + 2);
  L.at(x, z, ry, () => {
    K.mat(0x8a8478, 'stone'); blk(K, 0, -0.2, 0, hw * 2 + 0.1, 0.5, hd * 2 + 0.1);
    K.mat(wood, 'boards'); blk(K, 0, 0.3, 0, hw * 2, h1 - 0.3, hd * 2, 0.2);
    K.mat(plaster, 'plaster'); blk(K, 0, h1, -0.2, hw * 2, h2, hd * 2 - 0.4, 0.1);
    K.mat(wood, 'wood');
    for (const s of [-1, 1]) { blk(K, s * (hw - 0.1), 0, hd - 0.05, 0.26, h1, 0.26); blk(K, s * (hw - 0.1), h1, hd - 0.45, 0.24, h2, 0.24); }
    K.box(0, H - 0.1, hd - 0.4, hw * 2, 0.24, 0.2, { b: 0 });
    K.push(0, 0, -0.2); kawara(K, hw, hd - 0.2, H, Math.min(2.4, hd * 0.55), roof, { fill: plaster, gover: 0.25 }); K.pop();

    const front = (main) => {
      hisashi(K, hw + 0.1, h1 - 0.15, 1.0, roof);
      // upper windows
      const nw = Math.max(1, Math.floor((hw * 2) / 3));
      for (let i = 0; i < nw; i++) {
        const cx = -hw + ((i + 0.5) * hw * 2) / nw, w = Math.min(1.1, hw / nw - 0.4);
        lit(K, cx - w, h1 + 1.35, cx + w, h1 + 2.25, -0.38, R() < 0.7 ? 0xffc880 : 0x8a7a70);
        lattice(K, cx - w, cx + w, h1 + 1.35, h1 + 2.25, -0.33, wood, 0.25);
      }
      if (!main) { lit(K, -hw * 0.5, 1.0, hw * 0.5, 2.3, 0.02, 0xe8b070); lattice(K, -hw * 0.5, hw * 0.5, 1.0, 2.3, 0.08, wood); return; }
      // entrance and shop window
      const dx = (R() < 0.5 ? -1 : 1) * (hw - 1.5), dw = 0.9;
      lit(K, dx - dw, 0.3, dx + dw, 2.6, 0.02, 0xc88a50);
      // sliding door half drawn
      K.mat(0xe8d8b8, 'plain', CFX.room); { const ids = [[dx + 0.1, 0.9, 0, 0], [dx + dw, 0.9, 1, 0], [dx + dw, 2.6, 1, 1], [dx + 0.1, 2.6, 0, 1]].map(([a, b, u, v]) => K.rawUV(K.v(a, b, 0.04, 0, 0, 1), u, v)); K.quad(...ids); }
      K.mat(wood, 'planks'); K.box(dx + (dw + 0.1) / 2, 0.6, 0.05, dw - 0.1, 0.6, 0.04, { b: 0, skip: 'z' });
      lattice(K, dx + 0.1, dx + dw, 0.9, 2.6, 0.06, wood, 0.27);
      K.mat(wood, 'wood'); for (const s of [-1, 1]) blk(K, dx + s * dw, 0.2, 0.06, 0.14, 2.5, 0.14);
      K.box(dx, 2.65, 0.08, dw * 2 + 0.3, 0.16, 0.16, { b: 0 });
      K.mat(0x9a9488, 'stone'); blk(K, dx, 0, 0.3, dw * 2 + 0.2, 0.15, 0.6);
      const a = dx > 0 ? -hw + 0.5 : dx + dw + 0.5, c = dx > 0 ? dx - dw - 0.5 : hw - 0.5;
      if (c - a > 1) {
        lit(K, a, 0.9, c, 2.5, 0.02, 0xf0b870);
        lattice(K, a, c, 0.9, 2.5, 0.1, wood);
        // curved bamboo guard
        K.mat(0x8a7048, 'boards');
        K.grid(1, 4, (u, v) => [a + (c - a) * u, 0.85 * (1 - v), 0.05 + 0.4 * Math.sin(v * HP), 1 - v * 0.3], { flip: true, su: c - a, sv: 1 });
        if (HI) { K.mat(0x5a4630, 'wood'); for (let q = a; q <= c + 0.01; q += (c - a) / Math.max(2, Math.round((c - a) / 0.9))) K.tube([0, 0.33, 0.66, 1].map((v) => [q, 0.85 * (1 - v) + 0.02, 0.07 + 0.4 * Math.sin(v * HP)]), 0.03, 3); }
      }
      // hanging sign
      const name = SHOPS[seed % SHOPS.length];
      sign(L, name, 0, h1 + 0.95, 0.35, 2.4, 0.55, { bg: '#3a2a22', fg: '#f4dca0', style: 'serif', frame: 0x2a1e18, tex: 'wood', f: 0.06, px: 64 });
      K.mat(wood, 'wood'); for (const s of [-1, 1]) K.box(s * 0.9, h1 + 0.5, 0.4, 0.1, 0.5, 0.1, { b: 0 });
      // noren and lanterns when open, boards when shut
      const p = K.world(0, 0, 0), e = K.M.elements, fry = Math.atan2(e[8], e[10]);
      X.free.at(p.x, p.z, fry, (F, FL) => {
        sync(F, FL.F2, (W) => {
          W.mat(noren, 'cloth'); W.phase = W.R();
          for (let i = 0; i < 3; i++) {
            const u0 = dx - dw + (i * dw * 2) / 3 + 0.02, u1 = u0 + (dw * 2) / 3 - 0.04;
            clothGrid(W, 2, 3, (u, v) => [u0 + (u1 - u0) * u, 2.58 - v * 0.85, 0.18], (u, v) => v * 0.08, (u, v) => v);
            if (i === 1) { W.col(0xfff4e0); W.sway = 0.03; W.fx = 0.45; const cc = W.v(dx, 2.2, 0.2, 0, 0, 1), ids = circlePts(0.18, 10).map(([q, r]) => W.v(dx + q, 2.2 + r, 0.2, 0, 0, 1)); for (let k = 0; k < 10; k++) W.otri(cc, ids[k], ids[(k + 1) % 10]); W.sway = 0; W.col(noren); }
          }
        });
        chochin(F, dx + (dx > 0 ? -1.25 : 1.25), 2.35, 0.75, 1, 0xff5a30);
      });
      X.held.at(p.x, p.z, fry, (F) => {
        F.mat(0x7a5a40, 'boards'); F.box(dx, 1.45, 0.12, dw * 2, 2.3, 0.06, { b: 0, skip: 'z' });
        F.mat(0x5a4030, 'wood'); F.beam([dx - dw, 0.8, 0.18], [dx + dw, 2.0, 0.18], 0.16, 0.05, { up: [0, 0, 1], b: 0 });
        chochin(F, dx + (dx > 0 ? -1.25 : 1.25), 2.35, 0.75, 1, 0x8a4030, false);
      });
    };
    K.push(0, 0, hd); front(true); K.pop();
    for (const s of o.sides || []) { // extra dressed faces: 1 right, 3 left, 2 back
      K.push(0, 0, 0, s * HP); K.push(0, 0, s % 2 ? hw : hd);
      const w = s % 2 ? hd : hw;
      hisashi(K, w, h1 - 0.15, 0.8, roof);
      lit(K, -w * 0.6, 1.0, w * 0.6, 2.4, 0.02, 0xe8b070); lattice(K, -w * 0.6, w * 0.6, 1.0, 2.4, 0.08, wood, 0.3);
      const zz = s % 2 ? 0.02 : -0.38;
      lit(K, -w * 0.5, h1 + 0.9, w * 0.5, h1 + 1.9, zz, 0xffc880); lattice(K, -w * 0.5, w * 0.5, h1 + 0.9, h1 + 1.9, zz + 0.05, wood, 0.3);
      K.pop(); K.pop();
    }
  });
}

/** Five-storey pagoda rising out of the old quarter. */
export function pagoda(X, x, z, s = 1) {
  const K = X.base.K, red = 0xb8452e, roof = 0x4a5a5e;
  X.rect(x, z, 4 * s, 4 * s, 0, 26);
  K.push(x, 0, z, 0, 0, 0, s);
  K.mat(0xa8a090, 'stone'); blk(K, 0, -0.2, 0, 9, 1.4, 9);
  let y = 1.2;
  for (let i = 0; i < 5; i++) {
    const w = 3 - i * 0.32, h = i ? 2.6 : 4.2, e = w + 1.9;
    K.mat(0xf0e4cc, 'plaster'); blk(K, 0, y, 0, w * 2, h, w * 2);
    K.mat(red, 'wood');
    for (let k = 0; k < 4; k++) {
      K.push(0, 0, 0, k * HP);
      for (const o of [-1, -0.33, 0.33, 1]) blk(K, o * w, y, w, 0.3, h, 0.3);
      K.box(0, y + h - 0.3, w, w * 2 + 0.3, 0.35, 0.34, { b: 0 });
      K.box(0, y + 0.2, w, w * 2 + 0.3, 0.3, 0.34, { b: 0 });
      lit(K, -w * 0.28, y + 0.5, w * 0.28, y + h - 0.7, w + 0.03, 0xffc070);
      K.mat(red, 'wood');
      K.pop();
    }
    y += h;
    // flared square roof
    for (let k = 0; k < 4; k++) {
      K.push(0, y, 0, k * HP);
      const P = (u, v) => { const r = w * 0.6 + (e - w * 0.6) * v, q = u * 2 - 1; return [q * r, 1.5 * Math.pow(1 - v, 1.7) - 0.3 + 0.6 * Math.pow(Math.abs(q), 3) * v, r]; };
      K.mat(roof, 'clay'); K.grid(6, 4, (u, v) => [...P(u, v), 1.05 - v * 0.2], { flip: true, su: e * 2, sv: 3 });
      K.mat(0x6a3a2a, 'planks'); K.grid(6, 2, (u, v) => { const p = P(u, v); return [p[0], p[1] - 0.2, p[2], 0.7]; });
      K.mat(mul(roof, 0.75), 'clay'); K.tube([0, 0.5, 1].map((v) => P(1, v)), 0.14, 4);
      K.tube([0, 0.25, 0.5, 0.75, 1].map((u) => { const p = P(u, 1); return [p[0], p[1] - 0.1, p[2]]; }), 0.12, 4);
      K.mat(C.gilt, 'plain', FX.gloss); const c = P(1, 1); K.ball(c[0] * 0.95, c[1] - 0.5, c[2] * 0.95, 0.15, 0.22, 0.15, 6, 4);
      K.pop();
    }
    K.mat(red, 'wood'); blk(K, 0, y - 0.1, 0, w * 1.5, 1.6, w * 1.5);
    y += 0.9;
  }
  K.mat(C.gilt, 'plain', FX.gloss);
  const pr = [[0.8, 0], [0.5, 0.8], [0.15, 1.2]];
  for (let i = 0; i < 7; i++) pr.push([0.12, 1.6 + i * 0.55], [0.45 - i * 0.03, 1.75 + i * 0.55], [0.12, 1.95 + i * 0.55]);
  pr.push([0.25, 6], [0, 7]);
  K.lathe(0, y + 0.2, 0, pr, 8);
  K.pop();
}

/** Vermilion gate over a lane. */
export function torii(K, w, h, col = 0xc8452e) {
  for (const s of [-1, 1]) {
    K.mat(0x2e2a2c, 'stone'); K.cyl(s * w, -0.1, 0, 0.36, 0.32, 0.8, 10);
    K.mat(col, 'wood'); K.cyl(s * w, 0.6, 0, 0.26, 0.22, h - 0.6, 10);
  }
  K.mat(col, 'wood'); K.box(0, h - 1.1, 0, w * 2 + 1.6, 0.32, 0.26, { b: 0.03 }); K.box(0, h - 0.55, 0, 0.3, 0.9, 0.24, { b: 0 });
  const span = w + 1.5, path = (dy) => Array.from({ length: 9 }, (_, i) => { const q = i / 4 - 1; return [q * span, h + dy + 0.45 * q * q * q * q, 0]; });
  K.sweep(path(0), [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]]);
  K.mat(0x2e2a2c, 'wood'); K.sweep(path(0.3).map(([x, y, z]) => [x * 1.06, y, z]), [[-0.3, -0.12], [0.3, -0.12], [0.26, 0.12], [-0.26, 0.12]]);
}

// ---------------- Copycat Row ----------------
const COTTAGE = [
  { wall: 0xf6e2c8, roof: 0xc8604a, alt: 0xd87850, trim: 0xfff8ec, door: 0x4a8a8a, shut: 0x5a9a8a },
  { wall: 0xf4d4d4, roof: 0x8a6aa8, alt: 0x9a7ab8, trim: 0xfff8f4, door: 0xd86a8a, shut: 0xe08aa0 },
  { wall: 0xe4ecd8, roof: 0x5a8a6a, alt: 0x6a9a72, trim: 0xfffaf0, door: 0xc8703a, shut: 0x6aa07a },
  { wall: 0xf8ecc0, roof: 0x5a7aa8, alt: 0x6a8ab8, trim: 0xffffff, door: 0xd8a03a, shut: 0x6a8ac0 },
  { wall: 0xf0dcc8, roof: 0xb87a40, alt: 0xc88a48, trim: 0xfff6e8, door: 0x7a5a9a, shut: 0x8a6aa8 },
];
export function cottage(X, b, f, i, o = {}) {
  const { x, z, hw, hd, ry } = frame(b, f), S = COTTAGE[i % COTTAGE.length], L = X.base, K = L.K, H = o.h ?? 5.6;
  const fl = FLOWERS[i % 4];
  X.solid(...b, H + 3);
  L.at(x, z, ry, () => {
    K.mat(0xb8a890, 'masonry'); blk(K, 0, -0.2, -0.15, hw * 2 + 0.16, 0.8, hd * 2 - 0.14);
    K.mat(S.wall, 'plaster'); K.box(0, H / 2 + 0.2, -0.15, hw * 2, H - 0.4, hd * 2 - 0.3, { b: 0, skip: 'y' });
    K.push(0, 0, hd);
    const dx = o.dx ?? 0, wins = [];
    const n = Math.max(2, Math.round((hw * 2) / 3));
    for (let k = 0; k < n; k++) {
      const wx = -hw + ((k + 0.5) * hw * 2) / n;
      wins.push(hole(wx, 4.3, 1.1, 1.3));
      if (Math.abs(wx - dx) > 1.6) wins.push(hole(wx, 1.8, 1.2, 1.3));
    }
    const dh = hole(dx, 1.3, 1.3, 2.4);
    K.mat(0xb8a890, 'masonry');
    for (const [a, c] of [[-hw - 0.08, dx - 0.85], [dx + 0.85, hw + 0.08]]) blk(K, (a + c) / 2, -0.2, -0.1, c - a, 0.8, 0.36);
    K.mat(S.wall, 'plaster'); wall(K, -hw, hw, 0, H, [...wins, dh]);
    for (const s of [-1, 1]) K.face([[s * hw, 0, 0], [s * hw, 0, -0.3], [s * hw, H, -0.3], [s * hw, H, 0]], [s, 0, 0]);
    wins.forEach((w, k) => windowUnit(K, w.x, w.y, w.w, w.h, { trim: S.trim, lit: (k + i) % 3 !== 0, shutter: w.y > 3 && HI ? S.shut : null, flowers: w.y < 3 || (k + i) % 2 ? fl : null, curtain: w.y > 3 ? 0xfff0e0 : null }));
    door(K, dx, 0.1, 1.3, 2.4, { col: S.door, frame: S.trim, wall: S.wall });
    K.mat(S.trim, 'wood'); K.box(0, 3.05, 0.06, hw * 2 + 0.1, 0.2, 0.14, { b: 0.02 });
    for (const s of [-1, 1]) K.box(s * (hw - 0.12), H / 2, 0.05, 0.26, H, 0.14, { b: 0.02 });
    // porch canopy
    K.mat(S.roof, 'clay'); K.rbox(dx, 3.0, 0.6, 2.3, 0.12, 1.4, 0.3, 0, 0, { b: 0.02 });
    K.mat(S.trim, 'wood'); for (const s of [-1, 1]) K.beam([dx + s * 0.95, 2.2, 0], [dx + s * 0.95, 2.85, 1.0], 0.1, 0.1, { b: 0 });
    K.mat(0xc8b8a0, 'stone'); blk(K, dx, 0, 0.4, 2.0, 0.14, 0.8);
    lantern(K, dx + 1.15, 2.2, 0.25, 0.9);
    K.pop();
    const R = gableRoof(K, { hl: hw, hd, y: H, rise: Math.min(3.2, hd * 0.8), over: 0.6, gover: 0.4, col: S.roof, alt: S.alt, trim: S.trim, barge: S.trim, lite: true, tw: 0.7, step: 0.5, rafters: false });
    for (const s of [-1, 1]) { K.push(s * hw, 0, 0, s * HP); K.mat(S.wall, 'plaster'); gableFill(K, R, hd, H, s * hw); K.pop(); }
    // chimney
    K.mat(0xc08a70, 'masonry'); blk(K, hw * 0.5, H, -hd * 0.4, 0.9, 3.6, 0.9);
    K.mat(0xd8c8b0, 'stone'); K.box(hw * 0.5, H + 3.65, -hd * 0.4, 1.1, 0.2, 1.1, { b: 0.03 });
    if (o.smoke) X.smoke.push(K.world(hw * 0.5, H + 3.9, -hd * 0.4));
  });
}

// ---------------- depot ----------------
export function warehouse(X, b, f, h, col, o = {}) {
  const { x, z, hw, hd, ry } = frame(b, f), F = X.towers, K = X.base.K;
  X.solid(...b, h + 3);
  F.seed = Math.abs((x * 0.37 + z * 0.11) % 1);
  F.push(x, 0, z, ry);
  F.s(ST.shed, col); F.walls(rectPlan(hw, hd), -0.2, h, { k0: 0.8, k1: 1.05 });
  F.s(ST.stone, 0x9a9088); F.walls(rectPlan(hw + 0.08, hd + 0.08), -0.2, 1.2);
  const rise = Math.min(3, hd * 0.4), rc = o.roof ?? 0x7a6a60;
  F.s(ST.metal, rc);
  for (const s of [-1, 1]) F.face([[-hw - 0.4, h, s * (hd + 0.5)], [hw + 0.4, h, s * (hd + 0.5)], [hw + 0.4, h + rise, 0], [-hw - 0.4, h + rise, 0]], [0, hd, s * rise]);
  F.s(ST.flat, mul(col, 0.9));
  for (const s of [-1, 1]) F.face([[s * hw, h, -hd], [s * hw, h, hd], [s * hw, h + rise, 0]], [s, 0, 0]);
  F.s(ST.flat, 0x5a5450); for (const s of [-1, 1]) F.face([[-hw - 0.4, h - 0.05, s * (hd + 0.5)], [hw + 0.4, h - 0.05, s * (hd + 0.5)], [hw + 0.4, h - 0.05, s * hd], [-hw - 0.4, h - 0.05, s * hd]], [0, -1, 0]);
  F.pop();
  X.base.at(x, z, ry, () => {
    K.push(0, 0, hd);
    const n = o.doors ?? Math.max(1, Math.floor((hw * 2) / 8));
    for (let i = 0; i < n; i++) {
      const cx = -hw + ((i + 0.5) * hw * 2) / n;
      K.mat(0x4a4a50, 'plain'); K.box(cx, 2.1, 0.1, 4.6, 4.2, 0.2, { b: 0, skip: 'z' });
      K.mat(o.door ?? 0x8a8e94, 'plain', CFX.enamel);
      for (let k = 0; k < 12; k++) K.box(cx, 0.2 + k * 0.32, 0.22, 4.1, 0.28, 0.06, { b: 0.02, skip: 'z', ao: 0.3 });
      for (let k = 0; k < 8; k++) { K.mat(k % 2 ? 0x2a2a2a : 0xe8b020); K.box(cx - 1.8 + k * 0.515, 0.25, 0.27, 0.515, 0.3, 0.03, { b: 0, skip: 'z' }); }
      K.mat(0x5a5a60, 'plain'); K.rbox(cx, 4.7, 0.9, 5.4, 0.12, 1.9, 0.15, 0, 0, { b: 0 });
      K.mat(0xffe0a0, 'plain', CFX.lamp); K.box(cx, 4.45, 0.8, 0.8, 0.1, 0.3, { b: 0 });
    }
    if (o.sign) sign(X.base, o.sign, 0, h - 1.2, 0.1, Math.min(10, hw * 1.6), 1.4, { bg: '#e8dcc0', fg: '#7a3a2a', style: 'sans', track: 0.08, frame: 0x4a4a50, px: 96 });
    K.pop();
  });
}

export function container(K, col, len = 6) {
  K.mat(col, 'plain', CFX.enamel); soft(K, 0, 0, 0, len, 2.6, 2.4, 0.04, 0.2);
  K.mat(mul(col, 0.82), 'plain');
  const n = Math.round(len / (LO ? 1 : 0.5));
  for (let i = 1; i < n; i++) K.box(-len / 2 + (i * len) / n, 1.3, 0, 0.18, 2.3, 2.46, { b: 0, skip: 'yY' });
  K.mat(mul(col, 0.6)); for (const y of [0.08, 2.52]) K.box(0, y, 0, len + 0.04, 0.16, 2.5, { b: 0, skip: 'y' });
  K.mat(0xc8c8c8, 'plain', FX.gloss); for (const o of [-0.7, -0.25, 0.25, 0.7]) K.box(len / 2 + 0.03, 1.3, o, 0.05, 2.3, 0.05, { b: 0 });
}
