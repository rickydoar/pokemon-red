import { FX, mix, mul, rgb, chamferRect, roundRect, circlePts, curve, sag } from '../../town/kit.js';
import { PAL, tuft, bush, flower, stoneWall, wall, hole, glass, windowUnit, gableRoof, gableFill, tiles } from '../../town/parts.js';
import { QUALITY } from '../../shared.js';
import { CFX } from './mat.js';

export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const Q = QUALITY.k;
export const seg = (n, min = 6) => Math.max(min, Math.round(n * Math.min(1.2, Math.max(0.6, Q))));

// ---------------- frames ----------------
/** Enter the frame of one facade: 0 front (+Z), 1 right (+X), 2 back, 3 left. */
export function facade(K, i, hw, hd, fn) {
  K.push(0, 0, 0, i * HP); K.push(0, 0, i % 2 ? hw : hd); fn(i % 2 ? hd : hw, i); K.pop(); K.pop();
}
export const allSides = (K, hw, hd, fn) => { for (let i = 0; i < 4; i++) facade(K, i, hw, hd, fn); };

/** Run fn with a second kit sharing K's current frame. */
export function sync(K, O, fn) { O.M.copy(K.M); O.NM.copy(K.NM); fn(O); }

/** Extrude a plan outline [[x,z]] upward from y0 to y1. */
export function slab(K, pts, y0, y1, o = {}) {
  K.push(0, 0, 0, 0, -HP); K.extrude(pts.map(([x, z]) => [x, -z]), y0, y1, o); K.pop();
}
/** Disc facing +Z. */
export function disc(K, x, y, z, r, d = 0.05, n = 20, b = 0.015) {
  K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r, r, d, n, { b }); K.pop();
}
export function hring(K, x, y, z, R, r, n = 20, rs = 5) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, n, rs); K.pop(); }

/** Moulding band around a rectangle. prof: [[out, dy]] bottom to top. */
export function band(K, hw, hd, y, prof, o = {}) {
  const r = o.r ?? 0.02, n = r > 0.1 ? 4 : 1;
  const path = [];
  const corners = [[1, 1, 0], [1, -1, -HP], [-1, -1, -Math.PI], [-1, 1, -3 * HP]];
  for (const [sx, sz, a0] of corners) for (let i = 0; i <= n; i++) {
    const a = a0 + HP - (i / n) * HP; // from +z toward +x
    path.push([sx * (hw - r) + Math.cos(a) * r, y, sz * (hd - r) + Math.sin(a) * r]);
  }
  path.push(path[0]);
  // sweep s points to the right of travel; travelling +z corner -> -z along +x side, right is +x
  const P = [[-0.05, prof[0][1]], ...prof, [-0.05, prof[prof.length - 1][1]]];
  K.sweep(path, P, { cap: false, smooth: o.smooth ?? 0.5 });
}
/** Simple rectangular cornice. */
export const cornice = (K, hw, hd, y, out = 0.3, h = 0.4, o) => band(K, hw, hd, y, [[0.06, 0, 0.75], [0.1, h * 0.15, 0.8], [out * 0.6, h * 0.45, 0.85], [out, h * 0.6], [out, h * 0.92, 1.05], [out - 0.04, h, 1.05]], o);

/** Wall box with rounded vertical corners. */
export function roundBody(K, hw, hd, r, y0, y1, o = {}) {
  const n = o.n ?? 5, pts = [];
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, HP], [-1, -1, Math.PI], [1, -1, 3 * HP]]) for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * HP; pts.push([sx * (hw - r) + Math.cos(a) * r, sz * (hd - r) + Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
  }
  pts.push(pts[0]);
  const rows = o.rows || [[0, 0.82], [0.3, 1], [0.8, 1], [1, 0.78]];
  let len = 0; const L = pts.map((p, i) => (len += i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0));
  const ids = rows.map(([t, k, e = 0]) => pts.map((p, i) => K.v(p[0] + p[2] * e, y0 + (y1 - y0) * t, p[1] + p[3] * e, p[2], 0, p[3], L[i], y0 + (y1 - y0) * t, k)));
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < pts.length - 1; i++) {
    if (o.skipFront && pts[i][3] > 0.99 && pts[i + 1][3] > 0.99) continue;
    K.quad(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]);
  }
  if (o.cap) K.face(pts.slice(0, -1).map((p) => [p[0], y1, p[1]]), [0, 1, 0]);
  return pts;
}

// ---------------- masonry ----------------
/** Dressed ashlar block on the XY plane. Cheaper and crisper than rubble. */
function ashlar(K, x, y, w, h, d, col, z = 0, bev = 0.05) {
  K.mat(K.vary(col, 0.07, 0.03), 'stone');
  const hw = w / 2, hh = h / 2, b = Math.min(bev, hw * 0.5, hh * 0.5);
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const O = c.map(([i, j]) => K.v(x + i * hw, y + j * hh, z - 0.01, i * 0.8, j * 0.8, 0.6, i * hw, j * hh, 0.68));
  const I = c.map(([i, j]) => K.v(x + i * (hw - b), y + j * (hh - b), z + d, i * 0.12, j * 0.12, 1, i * (hw - b), j * (hh - b), j > 0 ? 1.06 : 0.95));
  for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; K.quad(O[i], O[k], I[k], I[i]); }
  K.quad(I[0], I[1], I[2], I[3]);
}
/** Coursed ashlar filling a rect, skipping holes. */
export function ashlarWall(K, x0, x1, y0, y1, o = {}) {
  const col = o.col ?? 0xa8a6a4, rows = Math.max(1, Math.round((y1 - y0) / ((o.row || 0.5) * (Q < 0.6 ? 1.5 : 1)))), rh = (y1 - y0) / rows;
  const holes = o.holes || [], gap = o.gap ?? 0.03;
  if (o.mortar !== false) { K.mat(mul(col, 0.55), 'stone'); wall(K, x0, x1, y0, y1, holes, o.ao || [0.8, 1, 0.8]); }
  for (let r = 0; r < rows; r++) {
    const ya = y0 + r * rh, yb = ya + rh;
    let spans = [[x0, x1]];
    for (const h of holes) if (h.y0 < yb - 0.05 && h.y1 > ya + 0.05) {
      const m = o.margin ?? 0.05, a = h.x0 - m, b = h.x1 + m;
      spans = spans.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, a], [b, e]].filter(([p, q]) => q - p > 0.12)));
    }
    for (const [s, e] of spans) {
      let x = s;
      while (x < e - 0.05) {
        let w = rh * (o.aspect || 1.9) * K.rnd(0.75, 1.25) * (x === s && r % 2 ? 0.55 : 1);
        if (e - (x + w) < rh * 0.8) w = e - x;
        const c = o.cols ? K.pick(o.cols) : col, k = 0.86 + 0.16 * Math.min(1, (r + 0.5) / Math.min(rows, 4));
        ashlar(K, x + w / 2, ya + rh / 2, w - gap, rh - gap, (o.d || 0.06) * K.rnd(0.75, 1.3), mul(c, k), o.z || 0, o.bev ?? Math.min(0.08, rh * 0.16));
        x += w;
      }
    }
  }
}

export function plinth(K, hw, hd, h, o = {}) {
  const col = o.col ?? PAL.stone, g = o.gap || 0;
  K.mat(mul(col, 0.55), 'stone');
  K.box(0, h / 2 - 0.6, -0.2, hw * 2 + 0.1, h + 1.2, hd * 2 - 0.3, { b: 0, skip: 'y' });
  for (const s of [-1, 1]) K.box(s * (g + (hw - g) / 2 + 0.025), h / 2 - 0.6, hd - 0.15, hw - g + 0.05, h + 1.2, 0.4, { b: 0, skip: 'y' });
  allSides(K, hw + 0.06, hd + 0.06, (w, i) => {
    const gap = i === 0 ? g : 0, spans = gap ? [[-w - 0.05, -gap], [gap, w + 0.05]] : [[-w - 0.05, w + 0.05]];
    for (const [a, b] of spans) {
      if (o.dressed) ashlarWall(K, a, b, -0.05, h, { row: o.row || 0.35, col, cols: o.cols, mortar: false, d: 0.08 });
      else stoneWall(K, a, b, -0.05, h, { row: o.row || 0.3, col, cols: o.cols, mortar: false, d: 0.1 });
      K.mat(o.cap ?? PAL.stoneWarm, 'stone'); K.box((a + b) / 2, h + 0.04, 0.04, b - a + (gap ? 0.1 : 0.2), 0.13, 0.26, { skip: 'z' });
    }
  });
}

export function quoins(K, hw, hd, y0, y1, col, s = 1) {
  const n = Math.round((y1 - y0) / (0.45 * s)), h = (y1 - y0) / n;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < n; i++) {
    K.mat(K.vary(col, 0.05), 'stone'); const a = (i % 2 ? 0.8 : 0.5) * s, c = (i % 2 ? 0.5 : 0.8) * s;
    K.box(sx * (hw - a / 2 + 0.1), y0 + (i + 0.5) * h, sz * (hd - c / 2 + 0.1), a, h - 0.04, c, { b: 0.04 });
  }
}

/** Low entrance steps. Terrain under them stays flat, so they stay shallow and end before the door spot. */
export function steps(K, z, w, col = PAL.stoneWarm, o = {}) {
  const d = Math.min(o.d ?? 1.1, 1.15), tex = o.tex || 'stone';
  K.mat(col, tex);
  K.box(0, -0.06, z + d * 0.25, w, 0.36, d * 0.5 + 0.3, { b: 0.03 });
  K.col(mul(col, 0.94)); K.box(0, -0.09, z + d * 0.72, w + (o.flare ?? 0.5), 0.3, d * 0.5, { b: 0.03 });
  if (o.mat) { K.mat(o.mat, 'cloth'); K.box(0, 0.125, z + 0.3, Math.min(w - 0.5, 1.8), 0.02, 0.45, { b: 0 }); }
}

// ---------------- timber ----------------
export function timberFrame(K, w, y0, y1, col, posts = [], gap = 0) {
  K.mat(col, 'wood');
  K.box(0, y1 - 0.13, 0.06, w * 2 + 0.3, 0.28, 0.2, { skip: 'z' });
  if (gap) for (const s of [-1, 1]) K.box(s * (gap + (w - gap) / 2), y0 + 0.18, 0.05, w - gap, 0.18, 0.16, { skip: 'z' });
  else K.box(0, y0 + 0.18, 0.05, w * 2, 0.18, 0.16, { skip: 'z' });
  for (const x of posts) K.box(x, (y0 + y1) / 2, 0.06, 0.22, y1 - y0, 0.18, { skip: 'z', ao: 0.15 });
}
export const brace = (K, a, b, c, d, w = 0.16, z = 0.05) => K.beam([a, b, z], [c, d, z], w, 0.13, { up: [0, 0, 1], b: 0.03 });
export function posts(K, hw, hd, y0, y1, col, s = 0.34) { K.mat(col, 'wood'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * hw, (y0 + y1) / 2, sz * hd, s, y1 - y0, s, { b: 0.05, ao: 0.2 }); }

/** Horizontal log courses on the XY plane. */
export function logWall(K, x0, x1, y0, y1, col, holes = [], ext = 0.3) {
  const rows = Math.round((y1 - y0) / 0.34), rh = (y1 - y0) / rows, r = rh * 0.56;
  K.mat(mul(col, 0.4), 'wood'); wall(K, x0, x1, y0, y1, holes);
  for (let i = 0; i < rows; i++) {
    const y = y0 + (i + 0.5) * rh; let spans = [[x0 - ext, x1 + ext]];
    for (const h of holes) if (h.y0 < y + rh * 0.3 && h.y1 > y - rh * 0.3) spans = spans.flatMap(([s, e]) => (h.x1 <= s || h.x0 >= e ? [[s, e]] : [[s, h.x0], [h.x1, e]].filter(([p, q]) => q - p > 0.05)));
    for (const [a, b] of spans) {
      K.mat(K.vary(col, 0.09), 'wood');
      const n = 5, A = [], B = [];
      for (let k = 0; k <= n; k++) {
        const t = -HP * 1.1 + (k / n) * Math.PI * 1.1, cy = Math.sin(t), cz = Math.cos(t), kk = 0.7 + 0.35 * cz;
        A.push(K.v(a, y + cy * r, cz * r, 0, cy, cz, a, k * 0.1, kk)); B.push(K.v(b, y + cy * r, cz * r, 0, cy, cz, b, k * 0.1, kk));
      }
      for (let k = 0; k < n; k++) K.quad(A[k], B[k], B[k + 1], A[k + 1]);
      if (ext) for (const [e, s] of [[a, -1], [b, 1]]) if (Math.abs(e) > x1) {
        K.mat(0xe2b47e, 'endgrain'); K.uo = K.vo = 0.5; K.us = 2.5;
        const c = K.v(e, y, 0, s, 0, 0, 0, 0), ids = [];
        for (let k = 0; k < 8; k++) { const t = (k / 8) * TAU; ids.push(K.v(e, y + Math.sin(t) * r, Math.cos(t) * r, s, 0, 0, Math.cos(t) * r, Math.sin(t) * r)); }
        for (let k = 0; k < 8; k++) K.otri(c, ids[k], ids[(k + 1) % 8]);
      }
    }
  }
}

// ---------------- openings ----------------
export function reveal(K, h, d) {
  const { x0, x1, y0, y1 } = h;
  K.face([[x0, y0, 0], [x0, y0, -d], [x0, y1, -d], [x0, y1, 0]], [1, 0, 0], [0.9, 0.65, 0.65, 0.9]);
  K.face([[x1, y0, 0], [x1, y0, -d], [x1, y1, -d], [x1, y1, 0]], [-1, 0, 0], [0.9, 0.65, 0.65, 0.9]);
  K.face([[x0, y1, 0], [x1, y1, 0], [x1, y1, -d], [x0, y1, -d]], [0, -1, 0], [0.8, 0.8, 0.55, 0.55]);
  K.face([[x0, y0, 0], [x1, y0, 0], [x1, y0, -d], [x0, y0, -d]], [0, 1, 0], [1, 1, 0.75, 0.75]);
}
export function backdrop(K, h, z, col) {
  K.mat(col, 'plain', CFX.room);
  const ids = [[h.x0, h.y0, 0, 0], [h.x1, h.y0, 1, 0], [h.x1, h.y1, 1, 1], [h.x0, h.y1, 0, 1]].map(([x, y, u, v]) => K.rawUV(K.v(x, y, z, 0, 0, 1), u, v));
  K.quad(...ids);
}
/** Glints across an open display window. */
function glints(K, h, z) {
  K.mat(0x9fb8c8, 'plain', CFX.room);
  for (const [o, w] of [[0.18, 0.1], [0.34, 0.04]]) {
    const x = h.x0 + h.w * o, s = h.h * 0.45, y0 = h.y0 + h.h * 0.45, y1 = h.y1 - 0.05;
    if (x + s + w > h.x1) continue;
    const ids = [[x, y0], [x + w, y0], [x + w + s * 0.6, y1], [x + s * 0.6, y1]].map(([a, b]) => K.rawUV(K.v(a, b, z, 0, 0, 1), 0.5, 0.6));
    K.quad(...ids);
  }
}
/** Rectangular casing around a hole. */
function casing(K, h, col, t = 0.14, d = 0.14, tex = 'wood', fx = 0, bottom = true) {
  K.mat(col, tex, fx);
  for (const s of [-1, 1]) K.box(h.x + s * (h.w / 2 + t / 2 - 0.02), h.y, d / 2 - 0.02, t, h.h + (bottom ? t : 0), d, { skip: 'z' });
  K.box(h.x, h.y1 + t / 2 - 0.02, d / 2, t * 2 + h.w, t, d + 0.04, { skip: 'z' });
  if (bottom) K.box(h.x, h.y0 - t / 2 + 0.02, d / 2 + 0.04, t * 2 + h.w + 0.1, t, d + 0.12, { skip: 'z' });
}

/** Glazed double sliding door inside hole h. */
export function glassDoor(K, h, o = {}) {
  const frame = o.frame ?? 0xf4f1ea, acc = o.acc ?? 0xd8402e, d = 0.2, tr = o.transom ?? 0.5;
  K.mat(o.reveal ?? 0xd8d2c8, 'plaster'); reveal(K, h, d);
  const top = h.y1 - tr, z = -d;
  glass(K, [[h.x0, h.y0], [h.x1, h.y0], [h.x1, top], [h.x0, top]], z, true, o.tint ?? 0xfff0e0);
  if (tr > 0) glass(K, [[h.x0, top], [h.x1, top], [h.x1, h.y1], [h.x0, h.y1]], z, false);
  K.mat(frame, 'plain', CFX.enamel);
  const hh = top - h.y0, cy = h.y0 + hh / 2;
  for (const x of [h.x0 + 0.05, h.x - 0.05, h.x + 0.05, h.x1 - 0.05]) K.box(x, cy, z + 0.04, 0.1, hh, 0.08, { b: 0.015, skip: 'z' });
  K.box(h.x, h.y0 + 0.14, z + 0.04, h.w, 0.28, 0.08, { b: 0.015, skip: 'z' });
  K.box(h.x, top, z + 0.05, h.w, 0.16, 0.1, { b: 0.015, skip: 'z' });
  if (tr > 0) { K.box(h.x, h.y1 - 0.04, z + 0.04, h.w, 0.08, 0.08, { b: 0, skip: 'z' }); for (const s of [-1, 1]) K.box(h.x + s * h.w / 6, top + tr / 2, z + 0.04, 0.06, tr, 0.06, { b: 0 }); }
  K.mat(acc, 'plain', CFX.enamel); K.box(h.x, h.y0 + 1.15, z + 0.03, h.w, 0.16, 0.03, { b: 0 });
  K.mat(0xd8dde4, 'plain', FX.gloss); for (const s of [-1, 1]) K.box(h.x + s * 0.2, h.y0 + 1.15, z + 0.13, 0.05, 0.7, 0.05, { b: 0.015 });
  casing(K, h, o.casing ?? frame, o.t ?? 0.18, 0.18, 'plain', CFX.enamel, false);
}

/** Display window with a lit interior; fill(h, z) places goods between z and 0. */
export function shopWindow(K, h, o, fill) {
  const d = o.d ?? 0.55;
  K.mat(o.side ?? 0xe8d8c0, 'plaster'); reveal(K, h, d);
  backdrop(K, h, -d, o.bg ?? 0xffe2b8);
  fill?.(h, -d);
  if (o.bars) { K.mat(o.frame ?? 0xffffff, 'plain', CFX.enamel); for (let i = 1; i < o.bars; i++) K.box(h.x0 + (h.w * i) / o.bars, h.y, -0.05, 0.07, h.h, 0.07, { b: 0.015 }); }
  if (o.transom) { K.mat(o.frame ?? 0xffffff, 'plain', CFX.enamel); K.box(h.x, h.y1 - o.transom, -0.05, h.w, 0.08, 0.08, { b: 0.015 }); }
  glints(K, h, -0.03);
  casing(K, h, o.frame ?? 0xffffff, o.t ?? 0.14, 0.16, o.tex || 'plain', o.tex ? 0 : CFX.enamel);
}

/** Porthole with a metal ring. */
export function porthole(K, x, y, r, o = {}) {
  glass(K, circlePts(r, 18).map(([a, b]) => [x + a, y + b]), 0.04, o.lit, o.tint);
  K.mat(o.col ?? PAL.brass, 'plain', FX.gloss); K.torus(x, y, 0.07, r + 0.03, Math.max(0.06, r * 0.17), 20, 6);
  if (o.bolts !== false) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.ball(x + Math.cos(a) * (r + 0.03), y + Math.sin(a) * (r + 0.03), 0.07 + Math.max(0.06, r * 0.17), 0.03, 0.03, 0.02, 5, 3); }
  if (o.cross) { K.mat(o.cross, 'plain'); K.box(x, y, 0.07, r * 2, 0.05, 0.04, { b: 0 }); K.box(x, y, 0.07, 0.05, r * 2, 0.04, { b: 0 }); }
}

/** Ring of voussoirs around an arch springing at (x, sy). */
export function voussoirs(K, x, sy, r, t, col, o = {}) {
  const n = o.n ?? 9, rise = o.rise ?? r, d = o.d ?? 0.18;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI + 0.012, a1 = ((i + 1) / n) * Math.PI - 0.012, key = i === (n - 1) / 2, T = key ? t * 1.3 : t;
    K.mat(key ? o.key ?? mul(col, 1.12) : K.vary(col, 0.06), 'stone');
    const P = (a, e) => [x + Math.cos(a) * (r + e), sy + Math.sin(a) * (rise + e)];
    K.extrude([P(a0, 0), P(a0, T), P((a0 + a1) / 2, T), P(a1, T), P(a1, 0), P((a0 + a1) / 2, 0)], 0, key ? d + 0.08 : d, { b: 0.03, back: false, smooth: 0.5 });
  }
}

// ---------------- roofs ----------------
/** Gable roof with its ridge along Z; front gable at +Z. */
export function gableZ(K, o) { K.push(0, 0, 0, HP); const R = gableRoof(K, o); K.pop(); return R; }

/**
 * Hipped roof over a rectangle of half size (hw, hd) at eave height y.
 * inset: horizontal run (defaults to the shorter half). top: leave a flat deck.
 */
export function hipRoof(K, hw, hd, y, rise, o = {}) {
  const run = o.run ?? Math.min(hw, hd), flare = o.flare ?? 0.2, thick = o.thick ?? 0.2;
  const Y = (t) => y + rise * (t * (1 - flare) + flare * t * t * (1.6 - 0.6 * t) * 0.999);
  const len = Math.hypot(run, rise);
  for (let i = 0; i < 4; i++) {
    const a = i % 2 ? hd : hw, b = i % 2 ? hw : hd;
    K.push(0, 0, 0, i * HP);
    const S = (u, t) => [u, Y(t), b - run * t];
    const span = (t) => { const w = a - run * t; return [-w, w]; };
    K.mat(mul(o.col, 0.45)); K.grid(1, 5, (u, v) => { const w = a - run * v; return [(u * 2 - 1) * Math.max(w, 0.001), Y(v), b - run * v]; });
    if (o.smooth) {
      K.mat(o.col, o.tex || 'plain', o.fx ?? CFX.enamel);
      K.grid(1, 6, (u, v) => { const w = a - run * v; return [(u * 2 - 1) * Math.max(w, 0.001), Y(v) + 0.02, b - run * v + 0.02, 0.9 + v * 0.15]; }, { su: a * 2, sv: len });
      if (o.seams) { K.mat(o.seams, 'plain', CFX.enamel); const n = Math.floor((a * 2) / 0.7); for (let k = 1; k < n; k++) { const u = -a + (k * a * 2) / n, tm = Math.min(1, (a - Math.abs(u)) / run); if (tm > 0.15) K.tube([0, 0.5, 1].map((q) => { const p = S(u, q * tm); return [p[0], p[1] + 0.04, p[2] + 0.02]; }), 0.035, 4); } }
    } else tiles(K, S, len, span, { lite: o.lite ?? true, ...o, seed: i * 2.1 });
    // hip ridge
    K.mat(o.ridge ?? mul(o.col, 0.8), 'clay', o.smooth ? CFX.enamel : 0);
    K.tube([0, 0.25, 0.5, 0.75, 1].map((t) => [a - run * t, Y(t) + 0.07, b - run * t]), o.rr ?? 0.14, 6, { cap: true });
    K.mat(o.trim ?? PAL.white, o.trimTex || 'wood'); K.box(0, y - thick / 2 + 0.04, b, a * 2 + 0.12, thick + 0.08, 0.14, { b: 0.03 });
    K.pop();
  }
  K.mat(o.under ?? PAL.timber, 'planks'); K.face([[-hw, y - thick, -hd], [hw, y - thick, -hd], [hw, y - thick, hd], [-hw, y - thick, hd]], [0, -1, 0], 0.7);
  const tw = hw - run, td = hd - run, ty = Y(1);
  if (tw > 0.05 && td > 0.05) { K.mat(o.deck ?? mul(o.col, 0.7), 'plain'); K.box(0, ty + 0.02, 0, tw * 2 + 0.2, 0.16, td * 2 + 0.2, { b: 0.05 }); }
  else if (tw > 0.05 || td > 0.05) { K.mat(o.ridge ?? mul(o.col, 0.8), 'clay'); K.tube([[-tw, ty + 0.08, -td], [tw, ty + 0.08, td]], o.rr ?? 0.14, 6); }
  return { top: ty, tw, td, Y };
}

/** Ribbed dome. */
export function dome(K, x, y, z, r, h, o = {}) {
  const n = o.seg ?? seg(28, 16), rows = 10, prof = [];
  const P = (t) => { const a = t * HP; const bulge = o.onion ? 1 + o.onion * Math.sin(t * Math.PI) : 1; return [r * Math.cos(a) * bulge * (o.point ? 1 - o.point * t * t : 1), h * (o.point ? Math.sin(a) * (1 - o.point) + t * o.point : Math.sin(a))]; };
  for (let i = 0; i <= rows; i++) { const [a, b] = P(i / rows); prof.push([i === rows ? 0 : a, b, 0.85 + (i / rows) * 0.2]); }
  K.mat(o.col, o.tex || 'plain', o.fx ?? CFX.enamel); K.lathe(x, y, z, prof, n, { crease: 0 });
  if (o.ribs) {
    K.mat(o.rib ?? PAL.white, 'plain', CFX.enamel);
    for (let i = 0; i < o.ribs; i++) { const a = (i / o.ribs) * TAU; K.tube(prof.slice(0, rows).map(([q, b]) => [x + Math.cos(a) * (q + 0.02), y + b, z + Math.sin(a) * (q + 0.02)]), o.rw ?? 0.06, 5); }
  }
  if (o.base !== false) { K.mat(o.base ?? o.rib ?? PAL.white, 'plain', CFX.enamel); K.lathe(x, y - 0.15, z, [[r - 0.1, 0], [r + 0.14, 0.05], [r + 0.14, 0.25], [r, 0.3]], n); }
  return P;
}

/** Lean-to tiled canopy projecting from z=0. */
export function leanTo(K, x, w, y, dep, drop, o) {
  const S = (u, t) => [x + u, y + t * drop, dep * (1 - t)];
  K.mat(o.under ?? PAL.timber, 'planks'); K.grid(1, 1, (u, v) => { const p = S(-w / 2 + w * u, v); return [p[0], p[1] - 0.1, p[2], 0.7]; }, { flip: true, su: w, sv: dep });
  K.mat(mul(o.col, 0.45)); K.grid(1, 1, (u, v) => S(-w / 2 + w * u, v));
  tiles(K, S, Math.hypot(dep, drop), () => [-w / 2, w / 2], { tw: 0.42, step: 0.32, lite: true, ...o });
  K.mat(o.trim ?? PAL.timber, 'wood'); K.box(x, y - 0.05, dep, w + 0.1, 0.2, 0.1);
  for (const s of [-1, 1]) {
    K.mat(o.trim ?? PAL.timber, 'wood'); K.beam([x + (s * w) / 2, y - 0.04, dep], [x + (s * w) / 2, y + drop - 0.04, 0], 0.1, 0.22);
    if (o.brackets !== false) { const bx = x + s * (w / 2 - 0.25); K.mat(o.under ?? PAL.timber, 'wood'); K.sweep(curve([[bx, y - 0.7, 0], [bx, y - 0.3, dep * 0.3], [bx, y - 0.08, dep * 0.8]], 5), chamferRect(0.12, 0.12, 0.03), { up: [1, 0, 0] }); }
  }
}

/** Striped cloth awning with a scalloped valance. */
export function awning(C, x, w, y, dep, drop, c1, c2 = 0xfff6e8, o = {}) {
  const { K, F2 } = C, n = Math.max(3, Math.round(w / 0.4)), sw = w / n;
  const P = (u, t) => [u, y - drop * t + Math.sin(t * Math.PI) * (o.bow ?? -0.06), dep * t];
  for (const s of [-1, 1]) {
    K.mat(mul(c1, 0.9), 'cloth'); const ex = x + (s * w) / 2;
    for (const f of [-1, 1]) K.face([[ex, y, 0], [ex, y - drop - 0.2, dep], [ex, y - drop - 0.2, 0]], [f, 0, 0], 0.9);
  }
  for (let i = 0; i < n; i++) {
    const a = x - w / 2 + i * sw; K.mat(i % 2 ? c2 : c1, 'cloth');
    K.grid(1, 4, (u, v) => [...P(a + u * sw, v), 1 - v * 0.08], { two: true, su: sw, sv: dep });
    sync(K, F2, (W) => {
      W.mat(i % 2 ? c2 : c1, 'cloth'); W.phase = 0.3;
      clothGrid(W, 3, 2, (u, v) => [a + u * sw, y - drop - v * (0.2 + 0.1 * Math.sin(u * Math.PI)), dep, 0.95], (u, v) => v * 0.04, (u) => a + u * sw);
    });
  }
  K.mat(o.arm ?? PAL.iron, 'plain', FX.gloss);
  K.rod([x - w / 2, y, 0.05], [x + w / 2, y, 0.05], 0.05, 0.05, 6, { bottom: true });
  for (const s of [-1, 1]) K.rod([x + s * (w / 2 - 0.05), y - drop - 0.15, 0], [x + s * (w / 2 - 0.05), y - drop - 0.15, dep], 0.025, 0.025, 5);
}

export function dormer(K, st, w = 1.7, h = 1.5, depth = 2.6, lit = false) {
  const hw = w / 2, hl = hole(0, h / 2 + 0.05, w - 0.6, h - 0.5);
  K.mat(st.wall, st.wallTex || 'plaster'); wall(K, -hw, hw, -0.6, h, [hl]);
  for (const s of [-1, 1]) K.face([[s * hw, -0.6, 0], [s * hw, -0.6, -depth], [s * hw, h, -depth], [s * hw, h, 0]], [s, 0, 0], 0.9);
  windowUnit(K, hl.x, hl.y, hl.w, hl.h, { trim: st.trim, lit, flowers: st.flowers });
  K.mat(st.timber, 'wood'); for (const s of [-1, 1]) K.box(s * hw, h / 2 - 0.2, 0, 0.18, h + 0.5, 0.18);
  const R = gableZ(K, { hl: depth / 2, hd: hw, y: h, rise: hw * 1.05, over: 0.3, x0: -0.4, x1: depth, barge1: false, thick: 0.14, col: st.roof, alt: st.roof2, trim: st.timber, barge: st.barge, rafters: false, sagY: 0, tw: 0.42, step: 0.32, rr: 0.14, arch: st.arch, round: st.round, lite: true });
  K.mat(st.wall, st.wallTex || 'plaster'); gableFill(K, R, hw, h, 0);
  K.mat(st.timber, 'wood'); K.box(0, h + 0.05, 0.06, w + 0.2, 0.2, 0.16, { skip: 'z' });
}

// ---------------- emblems ----------------
/** Poké Ball centred at the origin of the pushed frame, button toward +Z. */
export function pokeBall(K, x, y, z, r, o = {}) {
  const n = o.seg ?? (r > 0.4 ? seg(24, 14) : 10), m = r > 0.4 ? 8 : 4, top = o.top ?? 0xe8402f;
  const half = (s) => { const p = []; for (let i = 0; i <= m; i++) { const a = 0.09 + (i / m) * (HP - 0.09); p.push([i === m ? 0 : Math.cos(a) * r, s * Math.sin(a) * r]); } return s < 0 ? p.reverse() : p; };
  K.mat(top, 'plain', FX.gloss); K.lathe(x, y, z, half(1), n, { crease: 0 });
  K.mat(o.bottom ?? 0xfbf6ee, 'plain', FX.gloss); K.lathe(x, y, z, half(-1), n, { crease: 0 });
  K.mat(0x2c303c, 'plain', FX.gloss); K.lathe(x, y, z, [[r * 0.995, -r * 0.1], [r * 0.96, -r * 0.06], [r * 0.96, r * 0.06], [r * 0.995, r * 0.1]], n);
  for (const s of o.both ? [0, Math.PI] : [0]) {
    K.push(x, y, z, s);
    K.mat(0x2c303c, 'plain', FX.gloss); disc(K, 0, 0, r * 0.8, r * 0.34, r * 0.22, r > 0.4 ? 20 : 8, 0);
    K.mat(o.glow ? 0xfff4e0 : 0xffffff, 'plain', o.glow ? CFX.pulse : FX.gloss); disc(K, 0, 0, r * 0.98, r * 0.21, r * 0.1, r > 0.4 ? 16 : 8, r * 0.03);
    K.pop();
  }
}
/** Flat Poké Ball medallion on the XY plane. */
export function ballBadge(K, x, y, z, r, o = {}) {
  const d = o.d ?? r * 0.18, n = 12;
  const half = (s) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [x + Math.cos(a) * r, y + s * (Math.sin(a) * r + r * 0.0)]; });
  if (o.rim !== false) { K.mat(o.rim ?? 0xffffff, 'plain', CFX.enamel); disc(K, x, y, z, r * 1.2, d, 28, d * 0.3); z += d; }
  K.mat(0x2c303c, 'plain', FX.gloss); disc(K, x, y, z, r * 1.04, d * 0.5, 28, 0);
  const cut = (s) => half(s).map(([a, b]) => [a, b + s * r * 0.08]).map(([a, b]) => [x + (a - x) * 0.97, y + (b - y) * 0.95]);
  K.mat(o.top ?? 0xe8402f, 'plain', FX.gloss); K.extrude(cut(1), z + d * 0.4, z + d, { b: d * 0.2, back: false });
  K.mat(0xfbf6ee, 'plain', FX.gloss); K.extrude(cut(-1), z + d * 0.4, z + d, { b: d * 0.2, back: false });
  K.mat(0x2c303c, 'plain', FX.gloss); disc(K, x, y, z + d * 0.5, r * 0.36, d * 0.8, 18, 0);
  K.mat(0xffffff, 'plain', o.glow ? CFX.lamp : FX.gloss); disc(K, x, y, z + d * 1.2, r * 0.23, d * 0.4, 16, d * 0.1);
}
export const polyPts = (r, n, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + (i / n) * TAU) * r, Math.sin(a0 + (i / n) * TAU) * r]);

/** Faceted gem in the XY plane. */
export function gem(K, pts, d, col, fx = FX.gloss) {
  K.mat(col, 'plain', fx);
  const n = pts.length;
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], A = [a[0] * 0.6, a[1] * 0.6, s * d], B = [b[0] * 0.6, b[1] * 0.6, s * d];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(mx, my) || 1;
    K.face([[a[0], a[1], 0], [b[0], b[1], 0], B, A], [(mx / l) * 0.8, (my / l) * 0.8, s * 0.6], 0.85 + 0.25 * (my / l));
    K.face([A, B, [0, 0, s * d]], [0, 0, s], 1.05);
  }
}

/** Spinning emblem on a mast. fn(K) builds around the origin. */
export function spinner(C, x, y, z, mast, lift, fn, speed = 0.8, col = 0xf4f1ea) {
  const { K } = C;
  K.mat(col, 'plain', CFX.enamel); K.lathe(x, y - 0.3, z, [[0.4, 0], [0.4, 0.4], [0.22, 0.6], [0.14, mast + 0.3], [0.3, mast + 0.45], [0, mast + 0.5]], 12);
  C.spin(x, y + mast + lift, z, [0, 1, 0], speed, fn, -1);
}

// ---------------- cloth ----------------
export function clothGrid(W, nu, nv, f, amp, along, col) {
  const base = W.n;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = f(u, v);
    W.sway = amp(u, v); W.fx = along(u, v);
    if (col) W.c = rgb(col(u, v, i, j));
    W.v(p[0], p[1], p[2], 0, 0, 1, u * 2, v * 2, p[3] ?? 1);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; W.quad(a, a + 1, a + nu + 2, a + nu + 1); }
  W.sway = 0;
}
/** Flag flying downwind from (x,y,z) in K's frame. stripes: colours from top to bottom. */
function flag(C, x, y, z, w, h, cols, o = {}) {
  const { K, F2 } = C, p = K.world(x, y, z), list = Array.isArray(cols) && typeof cols[0] === 'number' ? cols : [cols];
  F2.M.identity(); F2.NM.identity();
  F2.push(p.x, p.y, p.z, -0.64 + (o.turn || 0));
  F2.mat(list[0], 'cloth'); F2.phase = F2.R();
  const amp = o.amp ?? w * 0.13;
  list.forEach((c, k) => {
    F2.col(c);
    const v0 = k / list.length, v1 = (k + 1) / list.length;
    clothGrid(F2, 10, 2, (u, v) => { const t = v0 + (v1 - v0) * v, s = o.pennant ? 1 - u * 0.92 : 1; return [u * w, -h / 2 + (0.5 - t) * h * s - u * u * 0.12, 0, 1 - t * 0.1]; }, (u) => amp * Math.pow(u, 0.9), (u) => u * w);
  });
  F2.pop();
}
export function flagPole(C, x, y, z, h, w, fh, cols, o = {}) {
  const { K } = C;
  K.mat(o.pole ?? 0xf2f0ea, 'plain', CFX.enamel); K.cyl(x, y - 0.2, z, o.r ?? 0.07, (o.r ?? 0.07) * 0.7, h + 0.2, 8);
  K.mat(PAL.brass, 'plain', FX.gloss); K.ball(x, y + h + 0.08, z, 0.12, 0.12, 0.12, 8, 6);
  flag(C, x, y + h - 0.08, z, w, fh, cols, o);
}
/** Hanging banner in K's frame, top centre at (x,y,z). */
export function banner(C, x, y, z, w, h, col, o = {}) {
  const { K, F2 } = C, trim = o.trim ?? 0xe8b84a;
  K.mat(o.rod ?? PAL.brass, 'plain', FX.gloss); K.rod([x - w / 2 - 0.15, y, z], [x + w / 2 + 0.15, y, z], 0.04, 0.04, 6, { bottom: true });
  for (const s of [-1, 1]) { K.ball(x + s * (w / 2 + 0.17), y, z, 0.07, 0.07, 0.07, 6, 4); if (z > 0.1) K.rod([x + s * w * 0.35, y, 0], [x + s * w * 0.35, y, z], 0.03, 0.03, 4); }
  sync(K, F2, (W) => {
    W.mat(col, 'cloth'); W.phase = W.R();
    const amp = o.amp ?? 0.07, tail = o.tail ?? 0.35;
    const P = (u, v, e = 0) => [x + (u - 0.5) * w, y - v * h + Math.abs(u - 0.5) * -2 * tail * v * v * (o.point ? -1 : 1) + (o.point ? tail * v * v : 0), z + e + Math.sin(u * 9) * 0.015];
    const A = (u, v) => amp * v * v, L = (u, v) => v * h * 0.8;
    clothGrid(W, 6, 8, (u, v) => P(u, v), A, L);
    W.col(trim);
    for (const [a, b] of [[0.06, 0.14], [0.86, 0.94]]) for (const e of [0.025, -0.025]) clothGrid(W, 1, 8, (u, v) => P(a + (b - a) * u, v, e), A, L);
    if (o.mark) {
      W.col(o.markCol ?? trim);
      const cv = o.markAt ?? 0.42, mr = w * 0.3;
      for (const e of [0.03, -0.03]) {
        const c = P(0.5, cv, e); W.sway = A(0.5, cv); W.fx = L(0.5, cv);
        const ci = W.v(c[0], c[1], c[2], 0, 0, 1), ids = o.mark.map(([a, b]) => { const u = 0.5 + (a * mr) / w, v = cv - (b * mr) / h, q = P(u, v, e); W.sway = A(u, v); W.fx = L(u, v); return W.v(q[0], q[1], q[2], 0, 0, 1); });
        for (let i = 0; i < ids.length; i++) W.otri(ci, ids[i], ids[(i + 1) % ids.length]);
      }
      W.sway = 0;
    }
  });
}
export function bunting(C, A, B, drop, n, cols) {
  const { K, F2 } = C;
  K.mat(0xf0e6d0, 'rope'); K.tube(sag(A, B, drop, 10), 0.015, 4);
  const ang = Math.atan2(-(B[2] - A[2]), B[0] - A[0]), len = Math.hypot(B[0] - A[0], B[2] - A[2]), w = Math.min(0.42, (len / n) * 0.8);
  sync(K, F2, (W) => {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      W.push(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t, ang);
      W.mat(cols[i % cols.length], 'cloth'); W.phase = W.R();
      clothGrid(W, 1, 2, (u, v) => [(u - 0.5) * w * (1 - v * 0.97), -v * w * 1.3, 0], (u, v) => v * 0.08, (u, v) => v);
      W.pop();
    }
  });
}

// ---------------- signs ----------------
/** Framed sign on the XY plane. */
export function sign(C, text, x, y, z, w, h, o = {}) {
  const { K } = C, d = o.d ?? 0.14, f = o.f ?? 0.1;
  if (f > 0) {
    K.mat(o.frame ?? 0xffffff, o.tex || 'plain', o.tex ? 0 : CFX.enamel);
    K.push(x, y, z); K.extrude(roundRect(w + f * 2, h + f * 2, Math.min(o.r ?? 0.12, h / 2), 3), 0, d, { b: 0.03 }); K.pop();
  }
  C.text(text, x, y, z + (f > 0 ? d : 0) + 0.012, w, h, o, o.px);
}

// ---------------- greenery ----------------
export function ivy(K, x, y, h, spread = 0.8, flowers) {
  const n = Math.round(h * 7 * Math.max(0.5, Q));
  for (let i = 0; i < n; i++) {
    const t = i / n, px = x + Math.sin(t * 9) * spread * 0.4 + K.rnd(-0.5, 0.5) * spread * (1.2 - t), py = y + t * h;
    K.mat(K.vary(mix(PAL.leafDark, PAL.leafLight, K.rnd(0.1, 0.7)), 0.1), 'leaf', FX.leaf);
    const r = K.rnd(0.18, 0.32) * (1.15 - t * 0.5);
    tuft(K, px, py, 0.14, r, r * 0.9, 0.16, 6);
    if (flowers && i % 2) flower(K, px + K.rnd(-0.1, 0.1), py, 0.32, 0.1, K.pick(flowers), [0, 0.3, 1]);
  }
}
/** Clipped evergreen cone. */
export function topiary(K, x, y, z, h = 1.6, col = 0x3f8a48) {
  K.mat(PAL.timber, 'wood'); K.cyl(x, y, z, 0.06, 0.05, 0.4, 6);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const t = i / n, r = h * 0.3 * (1 - t * 0.8);
    K.mat(mix(col, PAL.leafLight, t * 0.4), 'leaf', FX.leaf);
    tuft(K, x, y + 0.45 + t * h * 0.85, z, r, h * 0.2, r, Math.round(16 * Math.max(0.5, Q)));
  }
}
export function planter(C, x, z, w, d, o = {}) {
  const { K } = C, h = o.h ?? 0.5, y = C.gy(x, z);
  K.mat(o.col ?? PAL.stoneWarm, o.tex || 'stone'); K.box(x, y + h / 2 - 0.15, z, w, h + 0.3, d, { ao: 0.25, b: 0.04 });
  K.mat(o.cap ?? mul(o.col ?? PAL.stoneWarm, 1.1), o.tex || 'stone'); K.box(x, y + h, z, w + 0.1, 0.1, d + 0.1, { b: 0.03 });
  const n = Math.max(1, Math.round(w / 0.75));
  for (let i = 0; i < n; i++) bush(K, x - w / 2 + ((i + 0.5) / n) * w, y + h + 0.25, z, 0.4, { n: 3, col: o.leaf, flowers: o.flowers, nf: 7, fs: 0.1 });
  C.rect(x, z, w / 2, d / 2);
}
export function urn(K, x, y, z, s, col, flowers) {
  K.mat(col, 'stone'); K.lathe(x, y, z, [[0.22 * s, 0, 0.7], [0.22 * s, 0.08 * s], [0.1 * s, 0.18 * s], [0.12 * s, 0.28 * s], [0.36 * s, 0.5 * s], [0.4 * s, 0.62 * s], [0.34 * s, 0.62 * s, 0.6]], 12);
  bush(K, x, y + 0.75 * s, z, 0.36 * s, { n: 3, flowers, nf: 8, fs: 0.09 * s });
}

// ---------------- fixtures ----------------
function globeLamp(K, x, y, z, r = 0.2, metal = PAL.iron) {
  K.mat(metal, 'plain', FX.gloss); K.lathe(x, y - r * 0.3, z, [[r * 0.3, 0], [r * 0.6, r * 0.5], [0, r * 0.5]], 8);
  K.mat(0xffc070, 'plain', FX.glow); K.ball(x, y + r * 0.9, z, r, r, r, 10, 7);
}
export function lamp(C, x, z, h = 3, metal = PAL.iron) {
  const { K } = C, y = C.gy(x, z);
  K.mat(metal, 'plain', FX.gloss); K.lathe(x, y - 0.2, z, [[0.2, 0], [0.2, 0.4], [0.12, 0.55], [0.1, 1.0], [0.06, 1.1], [0.05, h + 0.2]], 8);
  globeLamp(K, x, y + h, z, 0.24, metal);
  C.circ(x, z, 0.2);
}
export function railing(K, a, b, h, col, o = {}) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(len / (o.gap ?? 0.3)));
  K.mat(col, o.tex || 'plain', o.tex ? 0 : FX.gloss);
  const t = o.t ?? 0.05;
  K.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], t * 1.6, t * 1.4, { b: 0.01 });
  K.beam([a[0], a[1] + 0.12, a[2]], [b[0], b[1] + 0.12, b[2]], t, t, { b: 0 });
  for (let i = 0; i <= n; i++) { const u = i / n, e = i === 0 || i === n ? 1.8 : 1; K.box(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + h / 2, a[2] + (b[2] - a[2]) * u, t * e * 0.8, h, t * e * 0.8, { b: 0 }); }
}
/** Stone balustrade. */
export function balustrade(K, a, b, h, col) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(len / (Q < 0.6 ? 0.6 : 0.4)));
  K.mat(col, 'stone');
  K.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.3, 0.14, { b: 0.03, ext: 0.1 });
  K.beam([a[0], a[1] + 0.07, a[2]], [b[0], b[1] + 0.07, b[2]], 0.28, 0.14, { b: 0.02 });
  const k = h - 0.2;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; K.lathe(a[0] + (b[0] - a[0]) * u, a[1] + 0.13, a[2] + (b[2] - a[2]) * u, [[0.09, 0, 0.7], [0.12, k * 0.3], [0.06, k * 0.75, 0.85], [0.1, k]], 6); }
}
/** Fluted classical column. */
export function column(K, x, y, z, r, h, col, o = {}) {
  K.mat(col, 'stone');
  K.box(x, y + r * 0.25, z, r * 2.7, r * 0.5, r * 2.7, { b: 0.04, ao: 0.2 });
  const b0 = y + r * 0.5, cap = r * 1.3;
  K.lathe(x, b0, z, [[r * 1.3, 0], [r * 1.32, r * 0.2], [r * 1.12, r * 0.35], [r * 1.18, r * 0.5], [r, r * 0.65]], 16);
  const s0 = b0 + r * 0.6, s1 = y + h - cap, fl = Q < 0.6 ? 10 : 14, m = fl * 2, rows = [0, 0.35, 1];
  const base = K.n;
  for (const t of rows) for (let i = 0; i <= m; i++) {
    const a = (i / m) * TAU, rr = r * (1 - 0.15 * t * t) * (i % 2 ? 0.93 : 1), c = Math.cos(a), s = Math.sin(a), tw = (i % 2 ? 0 : 0.25);
    K.v(x + c * rr, s0 + (s1 - s0) * t, z + s * rr, c - s * tw, 0, s + c * tw, (i / m) * 6 * r, t * h, (i % 2 ? 0.82 : 1.04) * (0.9 + 0.1 * Math.min(1, t * 3)) * (t === 1 ? 0.85 : 1));
  }
  for (let j = 0; j < 2; j++) for (let i = 0; i < m; i++) { const q = base + j * (m + 1) + i; K.quad(q, q + 1, q + m + 2, q + m + 1); }
  K.lathe(x, s1, z, [[r * 0.85, 0], [r * 0.98, r * 0.1], [r * 0.88, r * 0.22], [r * 1.25, r * 0.8, 0.9], [r * 1.3, r * 0.9]], 16);
  if (o.ionic !== false) for (const s of [-1, 1]) { K.push(x + s * r * 1.05, s1 + r * 0.6, z, 0, HP); K.cyl(0, -r * 1.15, 0, r * 0.36, r * 0.36, r * 2.3, 10, { bottom: true }); K.pop(); }
  K.box(x, y + h - r * 0.22, z, r * 2.8, r * 0.44, r * 2.8, { b: 0.04 });
}

/** Chiselled boulder: a lumpy superellipsoid with softened facets. */
export function rock(K, x, y, z, rx, ry, rz, col = 0x9a968e, o = {}) {
  K.mat(K.vary(col, 0.08), 'stone'); K.push(x, y, z, o.ry ?? K.R() * 6);
  const n = o.n ?? 9, m = 5, ph = K.R() * 9, sq = o.sq ?? 0.6, base = K.n;
  const jit = Array.from({ length: n }, () => K.rnd(0.85, 1.12));
  const prof = [[0.85, -1], [1, -0.45], [1, 0.2], [0.9, 0.65], [0.6, 0.93], [0, 1]];
  const sp = (v) => Math.sign(v) * Math.pow(Math.abs(v), sq);
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const a = ((i % n) / n) * TAU, [r, h] = prof[j], q = r * jit[i % n], cx = sp(Math.cos(a)), cz = sp(Math.sin(a));
    const yy = h + (j > 0 && j < m ? 0.08 * Math.sin(a * 2 + ph + j) : 0);
    const lean = (o.lean || 0) * (h + 1) * 0.5;
    K.v(cx * q * rx + lean * rx, yy * ry, cz * q * rz, cx * r, h * 1.1, cz * r, (i / n) * rx * 6, h * ry, 0.62 + 0.48 * (j / m));
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; K.quad(a, a + 1, a + n + 2, a + n + 1); }
  K.pop();
}

/** Tapering faceted crag standing on y. */
export function crag(K, x, y, z, r, h, col = 0x9a968e, lean = 0) {
  K.mat(K.vary(col, 0.07), 'stone'); K.push(x, y, z, K.R() * 6, 0, lean);
  const n = 7, rings = [[1.1, 0], [1.0, 0.35], [0.86, 0.42], [0.8, 0.72], [0.62, 0.8], [0.4, 1]];
  const jit = Array.from({ length: n }, () => K.rnd(0.8, 1.2));
  const P = (i, j) => { const a = ((i % n) / n) * TAU, [q, t] = rings[j], rr = r * q * jit[i % n]; return [Math.cos(a) * rr, t * h + (j ? (jit[(i + j) % n] - 1) * h * 0.15 : 0), Math.sin(a) * rr]; };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    const a = P(i, j), b = P(i + 1, j), d = P(i, j + 1), e = P(i + 1, j + 1);
    const ux = b[0] - a[0], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uz * vy, ny = ux * vz - uz * vx, nz = -ux * vy; const l = Math.hypot(nx, ny, nz) || 1;
    const k0 = 0.8 + 0.3 * rings[j][1], k1 = 0.88 + 0.3 * rings[j + 1][1];
    K.face([a, b, e, d], [nx / l, ny / l, nz / l], [k0, k0, k1, k1]);
  }
  K.face(Array.from({ length: n }, (_, i) => P(i, rings.length - 1)), [0, 1, 0], 1.1);
  K.pop();
}

/** Pool of water in a basin; pts in plan. */
export function pool(K, pts, y, col = 0x3ab8d8) { K.mat(col, 'plain', CFX.water); K.face(pts.map(([x, z]) => [x, y, z]), [0, 1, 0]); }
export function flame(K, x, y, z, r, h) {
  K.mat(0xffa040, 'plain', CFX.fire);
  for (let k = 0; k < 4; k++) {
    const a = k * 2.1, o = k ? r * 0.5 : 0, rr = k ? r * 0.55 : r, hh = k ? h * (0.55 + k * 0.08) : h, cx = x + Math.cos(a) * o, cz = z + Math.sin(a) * o, n0 = K.n;
    K.lathe(cx, y, cz, [[rr * 0.7, 0], [rr, hh * 0.25], [rr * 0.6, hh * 0.6], [0, hh]], 7, { crease: 0 });
    for (let i = n0; i < K.n; i++) K.rawUV(i, 0, Math.min(1, (K.P[i * 3 + 1] - K.world(cx, y, cz).y) / hh));
  }
}
