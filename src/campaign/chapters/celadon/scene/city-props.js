import { circlePts } from '../../../../hd/town/kit.js';
import { clothPanel } from '../../../../hd/town/props.js';
import { FX, CFX, COL, BLOOMS, RAINBOW, TAU, HP, Q, qn, seg, mix, curve, sag, iron, gold, glaze, stone, lampGlow, ring, top, bx, scroll, finial, crest, plaque, face, arc } from './city-kit.js';

// Street furniture and garden pieces. Each helper places its prop through the city context X.

const W = (K, x, y, z) => K.world(x, y, z).toArray();

/** Opal globe in an iron cup. */
export function globe(K, x, y, z, r = 0.2, col = COL.glow) {
  iron(K); K.lathe(x, y - r * 1.3, z, [[r * 0.25, 0], [r * 0.7, r * 0.6], [0, r * 0.7]], 8);
  lampGlow(K, col); K.ball(x, y, z, r, r * 1.08, r, seg(8, 6), 5, { ao: 0 });
  gold(K); K.lathe(x, y + r * 0.95, z, [[r * 0.45, 0], [r * 0.2, r * 0.3], [0, r * 0.8]], 6);
}

/** Ornate lamp post. kind 0: single globe, 1: twin arms, 2: three globes with hanging baskets. */
export function lampModel(X, K, kind = 1, fl = 'rose') {
  const h = kind === 2 ? 4.2 : kind ? 3.5 : 3.1, n = 7;
  stone(K, COL.stoneDark); K.cyl(0, -0.3, 0, 0.32, 0.3, 0.5, n, { b: 0.03 });
  iron(K);
  K.lathe(0, 0.2, 0, [[0.24, 0], [0.22, 0.12], [0.15, 0.25], [0.13, 0.7], [0.07, 1.05], [0.055, h - 0.3], [0.09, h - 0.2], [0.05, h - 0.1]], n);
  gold(K);
  K.lathe(0, 1.05, 0, [[0.1, 0], [0.15, 0.06], [0.1, 0.12]], n);
  K.lathe(0, h - 0.95, 0, [[0.06, 0], [0.11, 0.05], [0.06, 0.1]], n);
  if (kind === 0) {
    iron(K); for (const s of [-1, 1]) scroll(K, 0, h - 0.75, 0, 0.16, s, -HP, 1.1, 0.018);
    globe(K, 0, h + 0.18, 0, 0.24);
    return;
  }
  for (const s of [-1, 1]) {
    iron(K);
    K.tube(curve([[0, h - 0.9, 0], [s * 0.3, h - 0.75, 0], [s * 0.62, h - 0.6, 0], [s * 0.72, h - 0.3, 0]], 5), 0.03, 4);
    if (kind === 2 || Q > 1) scroll(K, s * 0.3, h - 0.76, 0, 0.14, s, HP, 1.1, 0.018);
    else if (Q > 0.5) K.torus(s * 0.2, h - 0.6, 0, 0.11, 0.018, 8, 3);
    globe(K, s * 0.72, h - 0.05, 0, 0.2);
  }
  globe(K, 0, h + 0.25, 0, 0.24);
  if (kind === 2 || fl) {
    for (const s of kind === 2 ? [-1, 1] : [1]) {
      const z = s * 0.5, y = h - 1.7;
      iron(K); K.tube(curve([[0, y + 0.5, 0], [0, y + 0.75, z * 0.6], [0, y + 0.65, z]], 5), 0.02, 4);
      K.rod([0, y + 0.65, z], [0, y + 0.1, z], 0.012, 0.012, 3, { top: false });
      K.mat(0x8a6a48, 'thatch'); K.lathe(0, y - 0.15, z, [[0, 0], [0.18, 0.08], [0.26, 0.25]], 8);
      const p = W(K, 0, y + 0.16, z); X.flora.mound(p[0], p[1], p[2], 0.34, 0.26, 0.34, fl || 'rose');
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + s; X.flora.bloom(p[0] + Math.cos(a) * 0.28, p[1] - 0.3, p[2] + Math.sin(a) * 0.28, Math.cos(a), 0.3, Math.sin(a), 0.26, BLOOMS[fl || 'rose'][i]); }
    }
  }
}
export function lamp(X, x, z, ry = 0, kind = 1, fl = 'rose', force) {
  if (!force && !X.ok(x, z, 0.35, { pave: -0.1, house: 1 })) return false;
  X.put(x, z, ry, (K) => lampModel(X, K, kind, fl), { r: 0.25 });
  return true;
}

/** Park bench with scrolled iron ends and jade slats. */
export function benchModel(K, col = COL.jadeDeep) {
  iron(K);
  for (const s of [-0.85, 0.85]) {
    K.tube(curve([[s, -0.05, 0.3], [s, 0.25, 0.2], [s, 0.44, 0.24], [s, 0.44, -0.2], [s, 0.25, -0.22], [s, -0.05, -0.32]], 6), 0.035, 4);
    K.tube(curve([[s, 0.42, -0.2], [s, 0.75, -0.3], [s, 1.05, -0.4]], 3), 0.035, 4);
    K.tube(curve([[s, 0.7, -0.28], [s, 0.72, 0.05], [s, 0.7, 0.28], [s, 0.6, 0.34], [s, 0.55, 0.24], [s, 0.44, 0.22]], 5), 0.03, 4);
  }
  for (let i = 0; i < 4; i++) { K.mat(K.vary(col, 0.06), 'wood'); bx(K, 0, 0.48, -0.2 + i * 0.145, 2.0, 0.05, 0.12); }
  for (let i = 0; i < 3; i++) { K.mat(K.vary(col, 0.06), 'wood'); K.rbox(0, 0.66 + i * 0.16, -0.25 - i * 0.045, 2.0, 0.12, 0.05, -0.27, 0, 0, { b: 0 }); }
  gold(K); for (const s of [-0.85, 0.85]) K.ball(s, 1.08, -0.41, 0.05, 0.05, 0.05, 6, 4);
}
export function bench(X, x, z, ry = 0, force, col) {
  if (!force && !X.ok(x, z, 0.9, { pave: -0.5 })) return false;
  X.put(x, z, ry, (K) => benchModel(K, col), { box: [1, 0.35] });
  return true;
}

/** Classical urn. Returns the soil height. */
export function urnModel(K, x, y, z, s = 1, col = COL.cream) {
  K.push(x, y, z, 0, 0, 0, s);
  stone(K, COL.stoneDark); K.box(0, 0.1, 0, 0.62, 0.5, 0.62, { b: 0.04, ao: 0.25, skip: 'y' });
  stone(K, col);
  K.lathe(0, 0.35, 0, [[0.26, 0, 0.8], [0.24, 0.08], [0.12, 0.18, 0.8], [0.12, 0.3], [0.3, 0.4], [0.44, 0.6], [0.5, 0.64], [0.5, 0.72, 1.1], [0.42, 0.72], [0.4, 0.66, 0.6]], seg(12, 8));
  glaze(K, COL.jade); K.lathe(0, 0.82, 0, [[0.37, 0], [0.43, 0.09]], seg(12, 8));
  K.pop();
  return y + s;
}
/** Urn holding flowers or a topiary. kind: 'flowers' | 'ball' | 'cone' | 'spiral' | 'tier'. */
export function urn(X, x, z, kind = 'flowers', fl = 'rose', s = 1, force) {
  if (!force && !X.ok(x, z, 0.5 * s, { pave: -0.2 })) return false;
  X.put(x, z, 0, (K) => { const y = urnModel(K, 0, 0, 0, s); crown(X, K, 0, y, 0, kind, fl, s); }, { r: 0.42 * s });
  return true;
}
export function crown(X, K, x, y, z, kind, fl, s = 1) {
  const p = W(K, x, y, z), F = X.flora;
  if (kind === 'ball') F.ball(p[0], p[1] + 0.42 * s, p[2], 0.52 * s);
  else if (kind === 'cone') F.cone(p[0], p[1] - 0.05, p[2], 0.5 * s, 1.8 * s);
  else if (kind === 'spiral') F.spiral(p[0], p[1] - 0.05, p[2], 0.5 * s, 1.9 * s);
  else if (kind === 'tier') {
    K.mat(COL.woodDark, 'wood'); K.cyl(x, y - 0.1, z, 0.05, 0.04, 1.9 * s, 5);
    F.ball(p[0], p[1] + 0.4 * s, p[2], 0.46 * s); F.ball(p[0], p[1] + 1.2 * s, p[2], 0.34 * s); F.ball(p[0], p[1] + 1.8 * s, p[2], 0.22 * s);
  } else if (kind === 'standard') {
    K.mat(COL.woodDark, 'wood'); K.cyl(x, y - 0.1, z, 0.05, 0.04, 1.3 * s, 5);
    F.ball(p[0], p[1] + 1.35 * s, p[2], 0.45 * s, { bloom: fl, nb: 0.5, pal: 7 });
  } else F.mound(p[0], p[1] + 0.15 * s, p[2], 0.58 * s, 0.42 * s, 0.58 * s, fl);
}

/** Versailles planter box with a topiary. */
export function planter(X, x, z, kind = 'standard', fl = 'rose', s = 1, force) {
  if (!force && !X.ok(x, z, 0.6 * s, { pave: -0.2 })) return false;
  X.put(x, z, 0, (K) => {
    K.push(0, 0, 0, 0, 0, 0, s);
    K.mat(COL.jade, 'wood'); K.box(0, 0.42, 0, 0.9, 0.7, 0.9, { b: 0.02, ao: 0.2 });
    K.mat(COL.white, 'wood');
    for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) { bx(K, a, 0.4, b, 0.12, 0.95, 0.12); K.ball(a, 0.93, b, 0.08, 0.08, 0.08, 6, 4); }
    for (const y of [0.14, 0.76]) bx(K, 0, y, 0, 0.96, 0.1, 0.96);
    K.pop();
    crown(X, K, 0, 0.8 * s, 0, kind, fl, s);
  }, { r: 0.55 * s });
  return true;
}

/** Long stone trough of flowers. */
export function trough(X, x, z, ry, len = 2.4, fl = 'rose', force) {
  if (!force) {
    const c = Math.cos(ry) * len * 0.4, s = -Math.sin(ry) * len * 0.4;
    if (![[0, 0], [c, s], [-c, -s]].every(([a, b]) => X.ok(x + a, z + b, 0.45, { pave: -0.1 }))) return false;
  }
  X.put(x, z, ry, (K) => {
    stone(K, COL.stone, 'masonry'); K.box(0, 0.15, 0, len, 0.7, 0.8, { b: 0.03, ao: 0.25, skip: 'y' });
    stone(K, COL.cream); K.box(0, 0.52, 0, len + 0.12, 0.1, 0.92, { b: 0.03 });
    glaze(K, COL.jade); for (const q of [-1, 1]) bx(K, 0, 0.28, q * 0.405, len - 0.4, 0.16, 0.02);
    const n = Math.max(2, Math.round(len / 0.6));
    for (let i = 0; i < n; i++) { const p = W(K, -len / 2 + ((i + 0.5) * len) / n, 0.7, 0); X.flora.mound(p[0], p[1], p[2], 0.45, 0.32, 0.45, fl); }
  }, { box: [len / 2, 0.42] });
  return true;
}

/** Round raised bed with a centrepiece. */
export function roundBed(X, x, z, r, fl = 'rose', mid = 'cone', force) {
  if (!force && !X.ok(x, z, r)) return false;
  X.put(x, z, 0, (K) => {
    const n = seg(Math.max(14, r * 10), 12);
    stone(K, COL.stone, 'masonry'); K.lathe(0, -0.3, 0, [[r, 0, 0.75], [r, 0.68]], n);
    stone(K, COL.cream); K.lathe(0, 0.36, 0, [[r, 0, 0.8], [r + 0.08, 0.03], [r + 0.08, 0.12], [r - 0.22, 0.12], [r - 0.24, 0.02, 0.7]], n);
    K.mat(COL.soil, 'soil'); top(K, 0, 0.42, 0, r - 0.2, n);
    const m = Math.max(5, Math.round(r * 7));
    for (let i = 0; i < m; i++) { const a = (i / m) * TAU, p = W(K, Math.cos(a) * (r - 0.55), 0.58, Math.sin(a) * (r - 0.55)); X.flora.mound(p[0], p[1], p[2], 0.5, 0.34, 0.5, fl); }
    if (mid === 'cone') { const p = W(K, 0, 0.4, 0); X.flora.cone(p[0], p[1], p[2], Math.min(0.8, r * 0.42), Math.min(3, r * 1.6)); }
    else if (mid === 'flowers') { const p = W(K, 0, 0.75, 0); X.flora.mound(p[0], p[1], p[2], r * 0.55, 0.5, r * 0.55, 'ivory'); }
    else if (mid === 'urn') { const y = urnModel(K, 0, 0.4, 0, 1.3); crown(X, K, 0, y, 0, 'flowers', 'ivory', 1.3); }
    else if (mid === 'lamp') { K.push(0, 0.4, 0); lampModel(X, K, 2, fl); K.pop(); }
    else if (mid === 'obelisk') obelisk(X, K);
  }, { r });
  X.mow(x, z, r);
  return true;
}
function obelisk(X, K) {
  iron(K);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.78; K.rod([Math.cos(a) * 0.6, 0.4, Math.sin(a) * 0.6], [0, 3.2, 0], 0.03, 0.03, 4, { top: false }); }
  finial(K, 0, 3.15, 0, 1);
  const p = W(K, 0, 0.4, 0);
  X.flora.cone(p[0], p[1], p[2], 0.62, 2.7, { pal: 7, bloom: 'red', nb: 0.35 });
}

/** Topiary standing in the lawn. */
export function topiary(X, x, z, kind = 'cone', s = 1, force) {
  if (!force && !X.ok(x, z, 0.6 * s)) return false;
  const y = X.h(x, z), F = X.flora;
  if (kind === 'cone') F.cone(x, y - 0.05, z, 0.65 * s, 2.4 * s);
  else if (kind === 'spiral') F.spiral(x, y - 0.05, z, 0.65 * s, 2.6 * s);
  else if (kind === 'cypress') F.cypress(x, y, z, 6 * s, 0.8 * s);
  else if (kind === 'ball') F.ball(x, y + 0.5 * s, z, 0.65 * s);
  else {
    X.put(x, z, 0, (K) => { K.mat(COL.woodDark, 'wood'); K.cyl(0, -0.2, 0, 0.07, 0.05, 2.6 * s, 5); });
    F.ball(x, y + 0.6 * s, z, 0.6 * s); F.ball(x, y + 1.65 * s, z, 0.45 * s); F.ball(x, y + 2.45 * s, z, 0.3 * s);
  }
  X.circ(x, z, 0.5 * s);
  return true;
}

/** Solid clipped hedge along a polyline. */
export function hedge(X, pts, o = {}) {
  const { h = 1, w = 0.4, solid = true } = o;
  X.flora.hedge(pts, { h, w, ...o });
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx2, bz] = pts[i + 1];
    if (solid) X.wall(ax, az, bx2, bz, w);
    const n = Math.ceil(Math.hypot(bx2 - ax, bz - az));
    for (let k = 0; k <= n; k++) X.mow(ax + ((bx2 - ax) * k) / n, az + ((bz - az) * k) / n, w);
  }
}

/** Wrought-iron railing between two points. */
export function railing(K, a, b, h = 1, o = {}) {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), gap = o.gap ?? (Q < 0.6 ? 0.4 : 0.26), n = Math.max(2, Math.round(len / gap));
  const at = (t, y) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
  iron(K, o.col);
  K.beam(at(0, h), at(1, h), 0.07, 0.06, { b: 0 });
  K.beam(at(0, 0.12), at(1, 0.12), 0.05, 0.05, { b: 0 });
  if (o.band !== false) K.beam(at(0, h - 0.22), at(1, h - 0.22), 0.04, 0.04, { b: 0 });
  for (let i = 0; i <= n; i++) {
    const p = at(i / n, 0), end = i === 0 || i === n, t = end ? 0.08 : 0.035, hh = h + (o.spear ? 0.15 : 0);
    bx(K, p[0], p[1] + hh / 2, p[2], t, hh, t);
  }
  if (o.spear && Q > 0.5) { gold(K); for (let i = 1; i < n; i += 2) { const p = at(i / n, h + 0.15); K.lathe(p[0], p[1], p[2], [[0.02, 0], [0.05, 0.06], [0, 0.2]], 4); } }
  if (o.scrolls && Q > 0.5) {
    const m = Math.max(1, Math.round(len / 1.6)), ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    iron(K, o.col);
    for (let i = 0; i < m; i++) { const p = at((i + 0.5) / m, h * 0.45); K.push(p[0], p[1], p[2], ry); for (const s of [-1, 1]) scroll(K, 0, -h * 0.25, 0, h * 0.22, s, -HP, 1.1, 0.018); K.pop(); }
  }
}

/** Stone pier with a cap. Returns the top height. */
export function pier(K, x, z, w = 0.8, h = 1.6, cap = 'ball') {
  stone(K, COL.stoneDark); K.box(x, 0, z, w + 0.16, 0.8, w + 0.16, { b: 0.04, ao: 0.2, skip: 'y' });
  stone(K, COL.stone, 'masonry'); K.box(x, h / 2 + 0.2, z, w, h - 0.4, w, { b: 0.03, ao: 0.15, skip: 'yY' });
  stone(K, COL.cream); K.box(x, h + 0.06, z, w + 0.2, 0.14, w + 0.2, { b: 0.04 });
  glaze(K, COL.jade); bx(K, x, h - 0.2, z, w + 0.04, 0.14, w + 0.04);
  const y = h + 0.13;
  if (cap === 'ball') { stone(K, COL.cream); K.cyl(x, y, z, w * 0.25, w * 0.18, 0.12, 8); K.ball(x, y + 0.12 + w * 0.3, z, w * 0.34, w * 0.34, w * 0.34, 10, 7); }
  else if (cap === 'lamp') { iron(K); K.cyl(x, y, z, 0.14, 0.06, 0.4, 8); globe(K, x, y + 0.68, z, 0.26); }
  else if (cap === 'finial') finial(K, x, y, z, 1.4);
  return y;
}

/** Iron rose arch spanning local X. */
export function arch(X, x, z, ry, span = 1.6, fl = 'rose', h = 2.4) {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const k of [-1, 1]) X.circ(x + k * span * c, z - k * span * s, 0.25);
  X.put(x, z, ry, (K) => {
    const path = (d) => {
      const o = [[-span, -0.2, d], [-span, h, d]];
      for (let i = 1; i < 12; i++) { const a = Math.PI - (i / 12) * Math.PI; o.push([Math.cos(a) * span, h + Math.sin(a) * span * 0.75, d]); }
      o.push([span, h, d], [span, -0.2, d]); return o;
    };
    iron(K);
    const A = path(-0.35), B = path(0.35);
    K.tube(A, 0.045, 5); K.tube(B, 0.045, 5);
    for (let i = 1; i < A.length - 1; i += 1) K.rod(A[i], B[i], 0.025, 0.025, 4, { top: false });
    for (const k of [-1, 1]) { stone(K, COL.stone); K.box(k * span, 0.1, 0, 0.4, 0.6, 1.0, { b: 0.04 }); }
    const mid = path(0).map((p) => W(K, p[0], Math.max(0.3, p[1]), p[2]));
    X.flora.wrap(mid, 0.34, { pal: 7, bloom: fl, nb: 0.45, size: 0.45 });
  });
}

/** Pergola along local X with wisteria. */
export function pergola(X, x, z, ry, len = 8, wid = 3.2, fl = 'wisteria') {
  const c = Math.cos(ry), s = Math.sin(ry), n = Math.max(2, Math.round(len / 3)), h = 3.1;
  const posts = [];
  for (let i = 0; i <= n; i++) for (const k of [-1, 1]) posts.push([-len / 2 + (i * len) / n, (k * wid) / 2]);
  for (const [u, v] of posts) X.circ(x + u * c + v * s, z - u * s + v * c, 0.3);
  X.put(x, z, ry, (K) => {
    for (const [u, v] of posts) {
      stone(K, COL.stoneDark); K.box(u, 0.1, v, 0.6, 0.9, 0.6, { b: 0.04, skip: 'y' });
      stone(K, COL.cream); K.lathe(u, 0.55, v, [[0.24, 0], [0.24, 0.1], [0.17, 0.2], [0.15, h - 0.8], [0.24, h - 0.65], [0.24, h - 0.55]], 10);
      if ((u + len / 2) % 2 < 1.5) X.flora.wrap([W(K, u + 0.15, 0.5, v), W(K, u - 0.15, 1.6, v + 0.1), W(K, u + 0.1, h - 0.1, v)], 0.16, { pal: 7, size: 0.4 });
    }
    K.mat(COL.white, 'wood');
    for (const k of [-1, 1]) K.box(0, h + 0.1, (k * wid) / 2, len + 1.2, 0.24, 0.16, { b: 0.02 });
    const m = Math.round(len / 0.7);
    for (let i = 0; i <= m; i++) bx(K, -len / 2 - 0.3 + (i * (len + 0.6)) / m, h + 0.3, 0, 0.1, 0.18, wid + 1.2);
    for (let i = 0; i <= n * 2; i++) {
      const u = -len / 2 + (i * len) / (n * 2);
      for (const v of [-wid / 2, 0, wid / 2]) { const p = W(K, u, h + 0.5, v); X.flora.clump(p[0], p[1], p[2], 1.0, { pal: 7, size: 0.75, sy: 0.4 }); }
    }
    const cnt = qn(len * 9);
    for (let i = 0; i < cnt; i++) { const p = W(K, K.rnd(-len / 2, len / 2), h + 0.25, K.rnd(-wid / 2 - 0.4, wid / 2 + 0.4)); X.flora.raceme(p[0], p[1] - 0.15, p[2], K.rnd(0.6, 1.1), fl); }
  });
}

/** Banner pole flying the city's colours. */
export function bannerPole(X, x, z, ry, col = COL.jadeDeep, h = 5.5, force) {
  if (!force && !X.ok(x, z, 0.4, { pave: -0.2 })) return false;
  X.put(x, z, ry, (K, C) => {
    stone(K, COL.stone); K.box(0, 0.15, 0, 0.6, 0.9, 0.6, { b: 0.05, ao: 0.2 });
    iron(K); K.cyl(0, 0.6, 0, 0.08, 0.05, h - 0.6, 8);
    K.rod([-0.65, h - 0.4, 0.08], [0.65, h - 0.4, 0.08], 0.03, 0.03, 5, { bottom: true });
    finial(K, 0, h, 0, 1.2);
    gold(K); for (const s of [-1, 1]) K.ball(s * 0.67, h - 0.4, 0.08, 0.06, 0.06, 0.06, 6, 4);
    const Wc = C.W; Wc.push(0, h - 0.42, 0.1);
    clothPanel(Wc, 1.1, 2.4, col, { nu: 4, nv: 8, amp: 0.12, shape: (v) => (v > 0.85 ? 1 - (v - 0.85) * 5 : 1) });
    const ph = Wc.phase;
    for (const e of [-0.04, 0.04]) {
      Wc.mat(COL.gold, 'cloth', FX.cloth); Wc.phase = ph; Wc.swayFn = (a, y) => Math.pow(Math.max(0, -y / 2.4), 1.2) * 0.12;
      for (const s of [-1, 1]) Wc.grid(1, 6, (u, v) => [s * 0.44 + (u - 0.5) * 0.07, -v * 2.0, e]);
      for (let i = 0; i < 5; i++) {
        const a = HP + (i / 5) * TAU, cx = Math.cos(a) * 0.17, cy = -0.9 + Math.sin(a) * 0.17;
        Wc.col(COL.white);
        const c0 = Wc.v(cx, cy, e, 0, 0, 1), ids = circlePts(0.12, 8).map(([u, v]) => Wc.v(cx + u, cy + v, e, 0, 0, 1));
        for (let k = 0; k < 8; k++) Wc.otri(c0, ids[k], ids[(k + 1) % 8]);
      }
      Wc.swayFn = null;
    }
    Wc.pop();
  }, { r: 0.35 });
  return true;
}

/** String of rainbow pennants between world points. */
export function pennants(X, A, B, drop = 0.8) {
  X.world(A[0], A[2], (K, C) => {
    const len = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.round(len / 0.75), ang = Math.atan2(-(B[2] - A[2]), B[0] - A[0]);
    K.mat(0xf0e6d0, 'rope'); K.tube(sag(A, B, drop, 12), 0.015, 3);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      C.W.push(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t, ang);
      clothPanel(C.W, 0.5, 0.62, mix(RAINBOW[i % 7], 0xffffff, 0.25), { nu: 1, nv: 2, shape: (v) => 1 - v * 0.97, amp: 0.15 });
      C.W.pop();
    }
  });
}

/** Sundial on a baluster. */
export function sundial(X, x, z) {
  X.put(x, z, 0.4, (K) => {
    stone(K, COL.stone); K.lathe(0, -0.3, 0, [[0.9, 0, 0.7], [0.9, 0.45], [0.6, 0.48], [0.6, 0.65], [0.3, 0.75], [0.24, 0.95], [0.34, 1.15], [0.22, 1.4], [0.5, 1.5], [0.52, 1.6], [0, 1.6]], 12);
    gold(K); K.cyl(0, 1.3, 0, 0.44, 0.44, 0.03, 16, { b: 0 });
    K.extrude([[-0.3, 1.32], [0.3, 1.32], [0.3, 1.7]], -0.02, 0.02, { b: 0 });
  }, { r: 0.8 });
}

/** Armillary sphere on a pedestal. */
export function armillary(X, x, z) {
  X.put(x, z, 0, (K) => {
    const y = pier(K, 0, 0, 0.9, 1.1, null);
    stone(K, COL.cream); K.lathe(0, y, 0, [[0.35, 0], [0.2, 0.15], [0.14, 0.4], [0.25, 0.5], [0, 0.52]], 12);
    gold(K); K.push(0, y + 1.15, 0, 0.5, 0.4);
    K.torus(0, 0, 0, 0.62, 0.035, 24, 4); ring(K, 0, 0, 0, 0.62, 0.04, 24);
    K.push(0, 0, 0, HP); K.torus(0, 0, 0, 0.62, 0.03, 24, 4); K.pop();
    K.push(0, 0, 0, 0, 1.1); K.torus(0, 0, 0, 0.58, 0.05, 24, 4); K.pop();
    K.rod([0, -0.85, 0], [0, 0.85, 0], 0.02, 0.02, 4);
    glaze(K, COL.jade); K.ball(0, 0, 0, 0.2, 0.2, 0.2, 10, 7);
    K.pop();
  }, { r: 0.7 });
}

/** Bird bath. */
export function birdBath(X, x, z) {
  X.put(x, z, 0, (K) => {
    stone(K, COL.cream); K.lathe(0, -0.2, 0, [[0.45, 0, 0.7], [0.42, 0.35], [0.18, 0.5], [0.13, 1.0], [0.3, 1.12], [0.7, 1.28], [0.72, 1.36], [0.64, 1.36], [0.6, 1.28]], 14);
    K.mat(COL.water, 'plain', CFX.water); top(K, 0, 1.12, 0, 0.64, 14);
    dove(K, 0.66, 1.16, 0.1, -1.2); dove(K, -0.4, 1.16, -0.52, 0.6);
  }, { r: 0.6 });
}

/** Perched dove. */
export function dove(K, x, y, z, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  K.mat(0xfbf8f2); K.ball(0, 0.14, 0, 0.1, 0.1, 0.17, 8, 5); K.ball(0, 0.27, 0.12, 0.065, 0.065, 0.07, 6, 4);
  K.rbox(0, 0.13, -0.2, 0.1, 0.03, 0.16, 0.25, 0, 0, { b: 0 });
  K.mat(0xe8a060); K.rod([0, 0.27, 0.18], [0, 0.26, 0.24], 0.02, 0.005, 4);
  K.pop();
}

/** Bicycle in the XY plane. */
export function bike(K, col = 0xd84a4a, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  const r = 0.36, A = [-0.55, r, 0], B = [0.55, r, 0], P = [-0.05, 0.32, 0], S = [-0.22, 0.85, 0], Hd = [0.38, 0.85, 0], Hl = [0.42, 0.7, 0];
  for (const w of [A, B]) {
    K.mat(0x2a2a30); K.torus(w[0], w[1], 0, r, 0.035, seg(16, 10), 4);
    K.mat(0xc8ccd4, 'plain', FX.gloss); for (let i = 0; i < 4; i++) K.rbox(w[0], w[1], 0, r * 2, 0.012, 0.012, 0, 0, (i * Math.PI) / 4, { b: 0 });
  }
  glaze(K, col);
  for (const [a, b] of [[A, P], [A, S], [P, S], [S, Hd], [P, Hl], [Hd, B]]) K.rod(a, b, 0.03, 0.03, 5, { top: false });
  K.mat(0x6a4030); K.ball(-0.25, 0.95, 0, 0.15, 0.05, 0.09, 8, 4);
  K.mat(0xd8dde4, 'plain', FX.gloss); K.rod(S, [-0.24, 0.94, 0], 0.02, 0.02, 4); K.rod(Hd, [0.35, 1.05, 0], 0.02, 0.02, 4);
  K.tube([[0.22, 1.05, -0.28], [0.35, 1.05, -0.15], [0.35, 1.05, 0.15], [0.22, 1.05, 0.28]], 0.02, 4);
  K.pop();
}
export function bikeRack(X, x, z, ry, n = 3, force) {
  if (!force && !X.ok(x, z, 1.2)) return false;
  const cols = [0xd84a4a, 0x3a8ad8, 0xf0b030, 0x4aa88a, 0xe87aa8];
  X.put(x, z, ry, (K) => {
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 0.8;
      iron(K); K.push(u + 0.15, 0, 0, HP); K.tube([[-0.3, -0.1, 0], [-0.3, 0.6, 0], [-0.15, 0.78, 0], [0.15, 0.78, 0], [0.3, 0.6, 0], [0.3, -0.1, 0]], 0.03, 4); K.pop();
      if (i !== 1 || n > 3) { K.push(u, 0, 0, HP, 0.06); bike(K, cols[(i + Math.abs(Math.round(x))) % 5]); K.pop(); }
    }
  }, { box: [n * 0.4, 0.8] });
  return true;
}

/** Flat stepping stones along a polyline. */
export function steps(X, pts, col = COL.stone) {
  X.world(pts[0][0], pts[0][1], (K) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bxx, bz] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bxx - ax, bz - az) / 1.05));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = ax + (bxx - ax) * t + K.rnd(-0.12, 0.12), z = az + (bz - az) * t + K.rnd(-0.12, 0.12);
        K.mat(K.vary(col, 0.08), 'stone'); K.push(x, X.h(x, z) - 0.1, z, K.R() * 6, 0, 0, [1.3, 1, 1]);
        K.lathe(0, 0, 0, [[0.42, 0, 0.7], [0.42, 0.14], [0.36, 0.18], [0, 0.19]], 8); K.pop();
      }
    }
  });
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bxx, bz] = pts[i + 1], n = Math.ceil(Math.hypot(bxx - ax, bz - az));
    for (let k = 0; k <= n; k++) X.mow(ax + ((bxx - ax) * k) / n, az + ((bz - az) * k) / n, 0.6, 0.3);
  }
}

// ---------------- the perfumer's stall ----------------
function flacon(K, x, y, z, col, s = 1, kind = 0) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(col, 'plain', CFX.dome);
  if (kind === 0) K.lathe(0, 0, 0, [[0.06, 0], [0.1, 0.07], [0.09, 0.13], [0.03, 0.18], [0.03, 0.22]], 8);
  else if (kind === 1) K.lathe(0, 0, 0, [[0.07, 0], [0.07, 0.2], [0.025, 0.25], [0.025, 0.29]], 6, { crease: 2 });
  else K.lathe(0, 0, 0, [[0.04, 0], [0.11, 0.1], [0.03, 0.2], [0.03, 0.24]], 6, { crease: 2 });
  gold(K); K.ball(0, kind === 1 ? 0.33 : 0.27, 0, 0.045, 0.05, 0.045, 6, 4);
  K.pop();
}

export function perfumeStall(X, s) {
  const hw = s.hw - 0.1, hd = s.hd - 0.1, tints = [0xff8ac0, 0xb08aff, 0x7ac8ff, 0xffc860, 0x80e0b0, 0xff9a80];
  X.put(s.x, s.z, 0, (K, C) => {
    // counter
    K.mat(COL.white, 'wood'); K.box(0, 0.45, 0.55, hw * 2, 1.0, 0.7, { ao: 0.25, b: 0.03 });
    glaze(K, COL.jade); for (let i = -1; i <= 1; i++) K.box(i * 1.2, 0.48, 0.91, 0.95, 0.55, 0.04, { b: 0.015 });
    for (let i = -1; i <= 1; i++) crest(K, i * 1.2, 0.48, 0.93, 0.18, COL.white, COL.gold, 0.03);
    stone(K, COL.cream); K.box(0, 0.99, 0.55, hw * 2 + 0.2, 0.08, 0.86, { b: 0.02 });
    // back cabinet
    K.mat(COL.jadeDeep, 'wood'); K.box(0, 1.2, -hd + 0.08, hw * 2, 2.6, 0.14, { ao: 0.2 });
    K.mat(COL.white, 'wood');
    for (const y of [1.25, 1.75, 2.25]) K.box(0, y, -hd + 0.32, hw * 2 - 0.2, 0.05, 0.4, { b: 0.01 });
    for (const q of [-1, 1]) K.box(q * (hw - 0.05), 1.2, -hd + 0.3, 0.1, 2.6, 0.45, { b: 0.01 });
    [1.275, 1.775].forEach((y, j) => { for (let i = 0; i < 9; i++) flacon(K, -1.5 + i * 0.375, y, -hd + 0.34, tints[(i + j * 2) % 6], 1.1, (i + j) % 3); });
    // wares on the counter
    for (let i = 0; i < 7; i++) if (i !== 3) flacon(K, -1.5 + i * 0.5, 1.03, 0.6 + (i % 2) * 0.12, tints[i % 6], 1.25, i % 3);
    // copper alembic
    K.mat(0xd8844a, 'plain', FX.gloss); K.lathe(0, 1.03, 0.45, [[0.12, 0], [0.2, 0.12], [0.18, 0.26], [0.07, 0.36], [0.1, 0.44], [0, 0.56]], 12);
    K.tube(curve([[0, 1.55, 0.45], [0.2, 1.62, 0.45], [0.4, 1.4, 0.5], [0.42, 1.3, 0.55]], 6), 0.02, 4);
    // posts and canopy
    for (const q of [-1, 1]) {
      iron(K); K.cyl(q * hw, 0, hd, 0.05, 0.04, 2.6, 6); K.cyl(q * hw, 0, -hd, 0.05, 0.05, 3.0, 6);
      K.beam([q * hw, 2.55, hd], [q * hw, 2.95, -hd], 0.06, 0.08, { b: 0 });
      scroll(K, q * hw, 2.1, hd, 0.2, -q, q > 0 ? 0 : 0, 1.1);
      gold(K); K.ball(q * hw, 2.62, hd, 0.08, 0.08, 0.08, 6, 4);
    }
    const n = 10, aw = hw * 2 + 0.5;
    for (let i = 0; i < n; i++) {
      const x0 = -aw / 2 + (i * aw) / n, x1 = x0 + aw / n, c = i % 2 ? 0xfff4ea : 0xf08ab0;
      C.W.mat(c, 'cloth', FX.cloth); C.W.phase = 0.2;
      C.W.grid(1, 4, (u, v) => [x0 + (x1 - x0) * u, 3.05 - v * 0.55 + Math.sin(v * Math.PI) * 0.08, -hd - 0.2 + v * (hd * 2 + 0.9)], { n: () => [0, 1, 0.3] });
      C.W.push((x0 + x1) / 2, 2.5, hd + 0.7);
      clothPanel(C.W, aw / n, 0.3, c, { nu: 3, nv: 2, amp: 0.06, shape: (v) => 1 - v * v * 0.6 });
      C.W.pop();
    }
    // sign
    iron(K); for (const q of [-1, 1]) K.rod([q * 0.9, 2.9, -hd + 0.1], [q * 0.9, 3.5, -hd + 0.1], 0.03, 0.03, 4);
    plaque(C, 'PARFUMS', 0, 3.75, -hd + 0.1, 2.8, 0.7, { bg: '#b04a78', fg: '#fff4f0' });
    flacon(K, 0, 4.17, -hd + 0.1, 0xff8ac0, 2.4, 0);
    // garland and hanging posies
    X.flora.wrap([W(K, -hw, 0.3, hd + 0.05), W(K, -hw, 2.5, hd + 0.05)], 0.14, { pal: 7, bloom: 'blush', nb: 0.6, size: 0.32 });
    X.flora.wrap([W(K, hw, 0.3, hd + 0.05), W(K, hw, 2.5, hd + 0.05)], 0.14, { pal: 7, bloom: 'blush', nb: 0.6, size: 0.32 });
    for (let i = 0; i < 5; i++) { const p = W(K, -1.4 + i * 0.7, 2.85, -0.3); X.flora.raceme(p[0], p[1], p[2], 0.45, i % 2 ? 'wisteria' : 'blush'); }
    // buckets of cut flowers at either end
    for (const q of [-1, 1]) {
      glaze(K, COL.jadeLight); K.cyl(q * (hw + 0.45), 0, 0.4, 0.22, 0.3, 0.55, 10);
      const p = W(K, q * (hw + 0.45), 0.75, 0.4); X.flora.mound(p[0], p[1], p[2], 0.42, 0.36, 0.42, q < 0 ? 'lilac' : 'rose');
    }
  });
  X.mow(s.x, s.z, s.hw, 0, s.hd);
}

// ---------------- café ----------------
function chair(K) {
  iron(K);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.78; K.rod([Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24], [Math.cos(a) * 0.17, 0.45, Math.sin(a) * 0.17], 0.018, 0.018, 4, { top: false }); }
  K.tube(curve([[-0.18, 0.45, -0.15], [-0.2, 0.8, -0.24], [0, 0.98, -0.27], [0.2, 0.8, -0.24], [0.18, 0.45, -0.15]], 10), 0.02, 4);
  K.torus(0, 0.74, -0.23, 0.1, 0.015, 10, 3);
  K.mat(0xd8a860, 'thatch'); K.cyl(0, 0.44, 0, 0.23, 0.23, 0.05, 10, { bottom: true, b: 0 });
}
export function cafeTable(X, s, col) {
  X.put(s.x, s.z, s.x, (K) => {
    iron(K); K.lathe(0, 0, 0, [[0.3, 0], [0.26, 0.05], [0.05, 0.14], [0.04, 0.76]], 8);
    stone(K, COL.white); K.cyl(0, 0.75, 0, 0.62, 0.62, 0.06, 18, { bottom: true });
    gold(K); K.cyl(0, 0.755, 0, 0.635, 0.635, 0.04, 18, { top: false });
    K.mat(COL.white, 'wood'); K.rod([0, 0.8, 0], [0, 2.8, 0], 0.03, 0.03, 6);
    const n = 8;
    for (let i = 0; i < n; i++) {
      K.mat(i % 2 ? 0xfff6e8 : col, 'cloth');
      K.grid(3, 3, (u, v) => { const a = ((i + u) / n) * TAU, r = 0.02 + v * 1.6 - Math.sin(u * Math.PI) * 0.1 * v; return [Math.cos(a) * r, 2.8 - v * 0.5 + Math.sin(v * Math.PI) * 0.1, Math.sin(a) * r]; }, { two: true, flip: true });
      K.grid(3, 1, (u, v) => { const a = ((i + u) / n) * TAU, r = 1.62 - Math.sin(u * Math.PI) * 0.1; return [Math.cos(a) * r, 2.3 - v * (0.12 + Math.sin(u * Math.PI) * 0.1), Math.sin(a) * r]; }, { two: true });
    }
    finial(K, 0, 2.8, 0, 0.6);
    // tea things and a cake stand
    K.mat(0xffffff, 'plain', FX.gloss);
    for (const a of [0.3, 2.6]) { const x = Math.cos(a) * 0.38, z = Math.sin(a) * 0.38; K.cyl(x, 0.81, z, 0.1, 0.11, 0.015, 10, { b: 0 }); K.cyl(x, 0.82, z, 0.045, 0.06, 0.08, 8, { b: 0 }); }
    K.lathe(-0.1, 0.81, -0.32, [[0.06, 0], [0.12, 0.07], [0.1, 0.15], [0.04, 0.18], [0, 0.22]], 10);
    K.rod([0, 0.88, -0.32], [0.08, 0.97, -0.32], 0.025, 0.015, 5);
    gold(K); K.cyl(-0.3, 0.81, 0.2, 0.015, 0.015, 0.3, 4); K.cyl(-0.3, 0.9, 0.2, 0.16, 0.16, 0.015, 10, { b: 0, bottom: true }); K.cyl(-0.3, 1.06, 0.2, 0.11, 0.11, 0.015, 10, { b: 0, bottom: true });
    for (let i = 0; i < 5; i++) { K.mat([0xff9ac0, 0xa8e0a0, 0xffe080, 0xc8a8ff, 0xffb080][i]); K.ball(-0.3 + Math.cos(i * 1.26) * 0.1, 0.94, 0.2 + Math.sin(i * 1.26) * 0.1, 0.035, 0.025, 0.035, 6, 3); }
    K.mat(0xfff0e0); K.cyl(-0.3, 1.075, 0.2, 0.07, 0.07, 0.08, 8, { b: 0 }); K.mat(0xe8304a); K.ball(-0.3, 1.17, 0.2, 0.03, 0.03, 0.03, 5, 3);
    for (const a of [0.3, 2.6, 4.4]) { K.push(Math.cos(a) * 0.88, 0, Math.sin(a) * 0.88, face(Math.cos(a), Math.sin(a), 0, 0)); chair(K); K.pop(); }
  });
}

/** Chalkboard menu on an easel. */
export function menuBoard(X, x, z, ry, text = 'MENU') {
  X.put(x, z, ry, (K, C) => {
    K.mat(COL.wood, 'wood');
    for (const s of [-1, 1]) { K.beam([s * 0.35, 0, 0.2], [s * 0.3, 1.4, 0], 0.05, 0.05, { b: 0 }); K.beam([s * 0.35, 0, -0.3], [s * 0.3, 1.4, 0], 0.05, 0.05, { b: 0 }); }
    K.push(0, 0.85, 0.1, 0, -0.14);
    K.box(0, 0, 0, 0.75, 0.95, 0.05, { b: 0.01 });
    K.mat(0x2e3a38); bx(K, 0, -0.1, 0.03, 0.62, 0.6, 0.01);
    C.label(text, 0, 0.32, 0.035, 0.62, 0.2, { bg: '#2e3a38', fg: '#fff4dc', edge: null }, 64);
    K.mat(0xf0ece0); for (let i = 0; i < 5; i++) bx(K, -0.05, 0.1 - i * 0.1, 0.04, 0.4 - (i % 2) * 0.12, 0.02, 0.005);
    K.pop();
  }, { r: 0.35 });
}

/** Small curved exedra bench around a point. */
export function exedra(X, cx, cz, r, a0, a1) {
  const pts = arc(cx, cz, r, a0, a1, 1.2);
  X.world(cx, cz, (K) => {
    const path = pts.map(([x, z]) => [x, X.h(x, z), z]);
    stone(K, COL.stone, 'masonry'); K.sweep(path, [[-0.3, -0.3, 0.7], [0.3, -0.3, 0.7], [0.3, 0.42], [-0.3, 0.42]]);
    stone(K, COL.cream); K.sweep(path, [[-0.36, 0.42], [0.36, 0.42], [0.36, 0.52], [-0.36, 0.52]]);
  });
  for (let i = 0; i < pts.length - 1; i++) X.wall(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 0.3);
}

