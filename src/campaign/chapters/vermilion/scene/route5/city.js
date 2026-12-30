import * as c from '../../../../../hd/world/civic/common.js';
import { coneRoof } from '../../../../../hd/town/parts.js';
import { SAFFRON } from '../../layout/route5.js';
import { CITY_Y } from '../../look/route5-plan.js';
import { FX, CFX, HP, TAU, Q, GOLD, mul, panel, pane, archPane, archFlat, blk, archBand, finial, spire, goldHip, SUN_PTS, archPts } from './kit.js';

// Saffron City seen from outside: curtain walls, towers and a gilded skyline around Silph Co.

const WALL_H = 11;
const IN = 1.6;
export const WALL = { x0: SAFFRON.x0 + IN, z0: SAFFRON.z0 + IN, x1: SAFFRON.x1 - IN, z1: SAFFRON.z1 - IN };
const GATE_X = 16;
export const GATE_HALF = 12;
const FAR = { lod: true, near: 90, far: 600 };

/** Big dressed blocks, scaled up for city walls. */
function masonry(K, col = GOLD.stone, s = 0.42) { K.mat(col, 'masonry'); K.us *= s; return K; }

function merlons(K, x0, x1, y, z, step = 2.2, d = 0.7) {
  const n = Math.max(1, Math.round((x1 - x0) / step)), w = (x1 - x0) / n;
  K.mat(GOLD.stone3, 'stone');
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * w;
    K.col(K.vary(GOLD.stone3, 0.04));
    K.box(x, y + 0.6, z, w * 0.58, 1.2, d, { b: 0.06, skip: 'y' });
  }
  K.mat(GOLD.roof, 'plain', CFX.enamel);
  for (let i = 0; i < n; i++) blk(K, x0 + (i + 0.5) * w, y + 1.28, z, w * 0.58 + 0.16, 0.18, d + 0.16, { skip: 'y' });
}

/** A run of curtain wall along local X, outer face toward +Z. */
function curtain(C, K, len, rich) {
  const h = WALL_H, T = 2.6, x0 = -len / 2, x1 = len / 2;
  // battered footing
  masonry(K, GOLD.dark, 0.5);
  K.face([[x0, -2, 1.0], [x1, -2, 1.0], [x1, 2.6, 0.1], [x0, 2.6, 0.1]], [0, 0.2, 1], [0.7, 0.7, 1, 1]);
  K.mat(GOLD.stone3, 'stone'); blk(K, 0, 2.7, 0.1, len, 0.4, 0.5);
  masonry(K);
  K.face([[x0, 2.8, 0], [x1, 2.8, 0], [x1, h, 0], [x0, h, 0]], [0, 0, 1], [0.86, 0.86, 1.02, 1.02]);
  K.face([[x0, -1, -T], [x1, -1, -T], [x1, h, -T], [x0, h, -T]], [0, 0, -1], 0.85);
  K.mat(GOLD.dark, 'stone'); K.face([[x0, h, 0], [x1, h, 0], [x1, h, -T], [x0, h, -T]], [0, 1, 0]);
  // corbel table and parapet
  K.mat(GOLD.stone3, 'stone');
  K.box(0, h - 0.2, 0.25, len, 0.7, 0.9, { b: 0.05 });
  blk(K, 0, h + 0.5, 0.3, len, 0.8, 0.7);
  blk(K, 0, h + 0.4, -T + 0.2, len, 0.8, 0.4);
  K.mat(GOLD.trim, 'plain', CFX.enamel); blk(K, 0, h - 0.75, 0.12, len, 0.22, 0.3);
  merlons(K, x0, x1, h + 0.9, 0.3);
  if (!rich) return;
  K.mat(GOLD.stone2, 'stone');
  const nc = Math.floor(len / 1.5);
  for (let i = 0; i < nc; i++) blk(K, x0 + ((i + 0.5) * len) / nc, h - 1.25, 0.25, 0.45, 0.8, 0.5, { skip: 'zY' });
  // bays of blind arcading between pilasters
  const nb = Math.max(1, Math.round(len / 6)), bw = len / nb;
  for (let i = 0; i <= nb; i++) {
    const x = x0 + i * bw;
    if (i > 0 && i < nb) {
      K.mat(GOLD.stone3, 'stone'); K.box(x, (2.8 + h - 1.6) / 2, 0.25, 0.9, h - 4.4, 0.6, { b: 0.05, ao: 0.2, skip: 'z' });
      K.box(x, 3.2, 0.35, 1.2, 0.7, 0.8, { b: 0.05, skip: 'z' });
      K.box(x, h - 1.8, 0.35, 1.2, 0.4, 0.8, { b: 0.05, skip: 'z' });
    }
    if (i === nb) break;
    const cx = x + bw / 2, aw = Math.min(3.4, bw - 2.2);
    masonry(K, mul(GOLD.stone, 0.8), 0.5); archFlat(K, cx, 3.3, aw, 5.4, 0.03, aw / 2, 8, 0.95);
    K.mat(GOLD.stone3, 'stone'); K.push(cx, 0, 0); archBand(K, aw / 2, 3.3 + 5.4 - aw / 2, aw / 2, 0.35, 0, 0.18, 8, { b: 0, back: false }); K.pop();
    if (i % 2 === 1 && rich > 1) c.banner(C, cx, 8.2, 0.3, 1.7, 3.6, i % 4 === 1 ? GOLD.wine : GOLD.navy, { mark: SUN_PTS, amp: 0.08, tail: 0.5 });
    else { K.mat(0x4a3c3a); archFlat(K, cx, 5.0, 0.4, 1.8, 0.06, 0.2, 4); }
  }
}

/** Round wall tower. */
function tower(C, K, r, h, o = {}) {
  const n = o.seg ?? (Q < 0.6 ? 12 : 18);
  masonry(K, GOLD.dark, 0.5); K.lathe(0, -3, 0, [[r + 1.0, 0, 0.7], [r + 0.8, 3, 0.8], [r + 0.15, 6.2, 1]], n);
  K.mat(GOLD.stone3, 'stone'); K.lathe(0, 3.1, 0, [[r + 0.1, 0], [r + 0.35, 0.1], [r + 0.35, 0.45], [r, 0.6]], n);
  masonry(K); K.lathe(0, 3.5, 0, [[r, 0, 0.85], [r * 0.97, (h - 3.5) * 0.5, 1], [r * 0.95, h - 5, 0.9]], n);
  K.mat(GOLD.stone3, 'stone');
  K.lathe(0, h * 0.55, 0, [[r * 0.96, 0], [r + 0.12, 0.1], [r + 0.12, 0.4], [r * 0.96, 0.5]], n);
  K.lathe(0, h - 1.8, 0, [[r * 0.94, 0, 0.75], [r + 0.5, 1.2, 0.9], [r + 0.7, 1.4], [r + 0.7, 2.6, 1.05], [r + 0.5, 2.7], [0, 2.7, 0.8]], n);
  K.mat(GOLD.trim, 'plain', CFX.enamel); K.lathe(0, h - 0.25, 0, [[r + 0.76, 0], [r + 0.76, 0.3]], n);
  // corbels
  if (o.rich) {
    K.mat(GOLD.stone2, 'stone');
    const m = Math.round(r * 3.2);
    for (let i = 0; i < m; i++) { const a = (i / m) * TAU; K.push(Math.cos(a) * (r + 0.1), h - 1.5, Math.sin(a) * (r + 0.1), HP - a); blk(K, 0, 0, 0, 0.45, 1.3, 0.7, { skip: 'zY' }); K.pop(); }
  }
  // windows
  const nw = o.windows ?? 6;
  for (let i = 0; i < nw; i++) {
    const a = (o.a0 ?? 0) + (i / nw) * TAU;
    K.push(Math.cos(a) * r * 0.95, 0, Math.sin(a) * r * 0.95, HP - a);
    const y = h - 5.4;
    K.mat(GOLD.stone3, 'stone'); K.extrude(archPts(1.5, 2.9, 0.75, 6).map(([u, v]) => [u, v + y - 0.2]), -0.4, 0.15, { b: 0, back: false });
    archPane(K, 0, y, 1.0, 2.4, 0.18, i % 3 === 0 ? FX.lit : FX.glass);
    if (o.rich) { K.mat(0x4a3c3a); archFlat(K, 0, 5.2, 0.4, 1.8, 0.14, 0.2, 4); }
    K.pop();
  }
  const top = h + 0.9;
  if (o.drum !== false) {
    const dr = r * 0.72, dh = o.drumH ?? 3.2;
    K.mat(GOLD.cream, 'plaster'); K.lathe(0, top, 0, [[dr, 0, 0.85], [dr, dh, 1]], n);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.push(Math.cos(a) * dr, top, Math.sin(a) * dr, HP - a); archPane(K, 0, 0.7, 0.8, dh - 1.3, 0.04, FX.lit); K.pop(); }
    // parapet merlons
    K.mat(GOLD.stone3, 'stone');
    const m = Math.round(r * 2.4);
    for (let i = 0; i < m; i++) { const a = (i / m) * TAU; K.push(Math.cos(a) * (r + 0.4), top, Math.sin(a) * (r + 0.4), HP - a); blk(K, 0, 0.45, 0, 0.9, 0.9, 0.5, { skip: 'y' }); K.pop(); }
    roofCone(K, top + dh, dr + 0.9, o.roofH ?? r * 2.3, o);
    return top + dh + (o.roofH ?? r * 2.3);
  }
  roofCone(K, top, r + 1.1, o.roofH ?? r * 2.2, o);
  return top + (o.roofH ?? r * 2.2);
}

function roofCone(K, y, r, h, o) {
  if (o.tiled) coneRoof(K, 0, y, 0, r, h, { col: GOLD.roof, alt: GOLD.roof2, seg: 16, flare: 0.55, tw: 0.9, step: 0.7, lite: true, finial: GOLD.trim });
  else spire(K, 0, y, 0, r, h, { seg: 16, flare: 0.55, ribs: 8, col: GOLD.roof });
}

function pennant(C, x, y, z, s = 1, cols = [GOLD.wine, GOLD.trim, GOLD.wine]) {
  c.flagPole(C, x, y, z, 4 * s, 3.6 * s, 1.5 * s, cols, { r: 0.09 * s, pole: GOLD.trim, pennant: true, amp: 0.45 * s });
}

// ---------------- skyline ----------------
const WALLS = [0xf2dcb0, 0xeac898, 0xf6e8cc, 0xe2bc8c, 0xf0d0b4, 0xdcd0bc];

/** Rows of windows on the four faces of a block. */
function windows(K, hw, hd, y0, y1, o = {}) {
  const fh = o.fh ?? 3.6, gap = o.gap ?? 2.8, ww = o.ww ?? 1.3, wh = o.wh ?? 2.1;
  c.allSides(K, hw, hd, (w, side) => {
    const n = Math.max(1, Math.floor((w * 2 - 1.5) / gap));
    for (let y = y0; y + wh < y1; y += fh) for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * gap, lit = K.R() < 0.18;
      if (o.arch) archPane(K, x, y, ww, wh, 0.05, lit ? FX.lit : FX.glass, 0xffffff, 4); else pane(K, x, y, ww, wh, 0.05, lit);
      if (o.sill) { K.mat(o.sill); panel(K, x - ww / 2 - 0.15, y - 0.25, x + ww / 2 + 0.15, y, 0.08); }
    }
  });
}
function body(K, hw, hd, y0, y1, col, tex = 'plaster') {
  K.mat(col, tex); K.us *= 0.5;
  blk(K, 0, (y0 + y1) / 2, 0, hw * 2, y1 - y0, hd * 2, { skip: 'y', ao: 0.25 });
}
const ledge = (K, hw, hd, y, out = 0.4, h = 0.5, col = GOLD.cream) => { K.mat(col, 'stone'); blk(K, 0, y, 0, (hw + out) * 2, h, (hd + out) * 2); };
function piers(K, hw, hd, y0, y1, col = GOLD.cream, s = 0.8) {
  K.mat(col, 'stone');
  for (const a of [-1, 1]) for (const b of [-1, 1]) blk(K, a * hw, (y0 + y1) / 2, b * hd, s, y1 - y0, s, { skip: 'y' });
}

function blockHouse(K, hw, hd, h, col, kind) {
  body(K, hw, hd, 0, h, col);
  windows(K, hw, hd, 9.5, h - 0.5, { arch: kind === 1, sill: mul(col, 0.8) });
  piers(K, hw, hd, 8, h);
  ledge(K, hw, hd, h, 0.45, 0.7);
  for (let y = 12.6; y < h - 2; y += 7.2) ledge(K, hw, hd, y, 0.15, 0.3, mul(col, 0.92));
  if (kind === 2) {
    const t = goldHip(K, hw + 0.6, hd + 0.6, h + 0.4, 3.2, { run: 1.6, flare: 0.1, seams: false, deck: 0xc8b090 });
    body(K, hw - 2.4, hd - 2.4, t, t + 3, col);
    windows(K, hw - 2.4, hd - 2.4, t + 0.6, t + 3, { wh: 1.6 });
    goldHip(K, hw - 1.9, hd - 1.9, t + 3.1, Math.min(hw, hd) * 0.8);
  } else {
    const t = goldHip(K, hw + 0.7, hd + 0.7, h + 0.4, Math.min(hw, hd) * (kind === 1 ? 1.3 : 0.9));
    finial(K, 0, t - 0.2, 0, 1.2);
  }
}

function spireTower(C, K, hw, h, col, o = {}) {
  body(K, hw, hw, 0, h, col, 'stone');
  piers(K, hw, hw, 8, h, GOLD.cream, 1.0);
  windows(K, hw, hw, 12, h - 6, { fh: 4.5, gap: 2.6, ww: 1.2, wh: 2.8, arch: true });
  for (let y = 15.6; y < h - 6; y += 9) ledge(K, hw, hw, y, 0.25, 0.4);
  // belfry
  ledge(K, hw, hw, h - 5.5, 0.5, 0.6);
  c.allSides(K, hw, hw, (w) => {
    if (o.clock) clock(K, 0, h - 2.6, 1.9);
    else for (const s of [-1, 1]) archPane(K, s * w * 0.4, h - 4.8, 1.3, 3.8, 0.06, FX.lit);
  });
  ledge(K, hw, hw, h, 0.6, 0.8);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    K.mat(GOLD.cream, 'stone'); blk(K, a * hw, h + 1.4, b * hw, 1.1, 2.4, 1.1, { skip: 'y' });
    spire(K, a * hw, h + 2.6, b * hw, 0.9, 3.4, { seg: 4, flat: true, a0: Math.PI / 4, fin: 0.5, rows: 3 });
  }
  const rh = o.rh ?? hw * 3.6;
  spire(K, 0, h + 0.3, 0, hw * 1.25, rh, { seg: 8, flat: true, a0: Math.PI / 8, flare: 0.35, ribs: 8, rw: 0.16, fin: 1.6 });
  if (o.flag) pennant(C, 0, h + rh + 1.5, 0, 1.2);
}

function clock(K, x, y, r) {
  K.mat(GOLD.trim, 'plain', FX.gloss); c.disc(K, x, y, 0, r * 1.18, 0.25, 20, 0);
  K.mat(0xfff6e0, 'plain', CFX.lamp); c.disc(K, x, y, 0.2, r, 0.12, 20, 0);
  K.mat(GOLD.iron);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.rbox(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, 0.34, r * 0.16, r * 0.06, 0.04, 0, 0, a, { b: 0 }); }
  K.rbox(x + r * 0.2, y + r * 0.15, 0.38, r * 0.55, r * 0.1, 0.05, 0, 0, 0.65, { b: 0 });
  K.rbox(x - r * 0.15, y + r * 0.3, 0.4, r * 0.75, r * 0.07, 0.05, 0, 0, 2.05, { b: 0 });
}
export { clock };

function roundTower(C, K, r, h, col, o = {}) {
  const n = 14;
  K.mat(col, 'stone'); K.us *= 0.5; K.lathe(0, 0, 0, [[r, 0, 0.8], [r * 0.92, h, 1]], n);
  K.mat(GOLD.cream, 'stone');
  for (let y = 14; y < h - 3; y += 8) { const q = r * (1 - (0.08 * y) / h); K.lathe(0, y, 0, [[q, 0], [q + 0.35, 0.2], [q + 0.35, 0.6], [q, 0.7]], n); }
  for (let y = 15.5, j = 0; y < h - 4; y += 4, j++) for (let i = 0; i < 7; i++) {
    const a = ((i + (j % 2) * 0.5) / 7) * TAU, q = r * (1 - (0.08 * y) / h);
    K.push(Math.cos(a) * q, 0, Math.sin(a) * q, HP - a); archPane(K, 0, y, 1.0, 2.2, 0.06, K.R() < 0.2 ? FX.lit : FX.glass, 0xffffff, 4); K.pop();
  }
  const q = r * 0.92;
  K.mat(GOLD.cream, 'stone'); K.lathe(0, h - 1, 0, [[q, 0, 0.8], [q + 0.8, 0.8], [q + 0.8, 1.6], [q * 0.8, 1.7]], n);
  if (o.dome) {
    K.mat(col, 'plaster'); K.lathe(0, h + 0.6, 0, [[q * 0.85, 0], [q * 0.85, 3]], n);
    c.dome(K, 0, h + 3.6, 0, q * 0.95, q * 1.5, { col: GOLD.roof, ribs: 10, rib: GOLD.deep, rw: 0.12, onion: 0.18, point: 0.35, seg: 16 });
    finial(K, 0, h + 3.4 + q * 1.45, 0, 1.8);
  } else {
    spire(K, 0, h + 0.6, 0, q + 0.6, r * 3.0, { seg: n, flare: 0.5, ribs: 7, fin: 1.6 });
    if (o.flag) pennant(C, 0, h + r * 3.0 + 2.5, 0, 1.1, [GOLD.navy, GOLD.trim, GOLD.navy]);
  }
}

function domedHall(K, r, h, col) {
  body(K, r + 2, r + 2, 0, h, col);
  windows(K, r + 2, r + 2, 10, h - 0.5, { arch: true, wh: 2.8, fh: 4.2 });
  piers(K, r + 2, r + 2, 8, h, GOLD.cream, 1.2);
  ledge(K, r + 2, r + 2, h, 0.5, 0.8);
  const n = 20;
  K.mat(col, 'plaster'); K.lathe(0, h, 0, [[r, 0, 0.85], [r, 6, 1]], n);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    K.push(Math.cos(a) * r, h, Math.sin(a) * r, HP - a); archPane(K, 0, 1.5, 1.4, 3.4, 0.06, i % 3 ? FX.glass : FX.lit); K.pop();
    const b = a + TAU / 24; K.mat(GOLD.cream, 'stone'); K.cyl(Math.cos(b) * (r + 0.2), h, Math.sin(b) * (r + 0.2), 0.35, 0.3, 6, 6, { top: false });
  }
  K.mat(GOLD.cream, 'stone'); K.lathe(0, h + 5.8, 0, [[r, 0], [r + 0.7, 0.4], [r + 0.7, 1.0], [r, 1.1]], n);
  c.dome(K, 0, h + 7, 0, r * 1.02, r * 1.15, { col: GOLD.roof, ribs: 12, rib: GOLD.deep, rw: 0.16, seg: 24, point: 0.15 });
  const t = h + 7 + r * 1.08;
  K.mat(GOLD.cream, 'stone'); K.lathe(0, t, 0, [[1.6, 0], [1.4, 3]], 10);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.push(Math.cos(a) * 1.5, t, Math.sin(a) * 1.5, HP - a); archPane(K, 0, 0.8, 0.6, 1.6, 0.05, FX.lit, 0xffffff, 4); K.pop(); }
  spire(K, 0, t + 3, 0, 1.9, 4.5, { seg: 10, fin: 1.5 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { K.mat(col, 'stone'); K.cyl(a * (r + 1), h, b * (r + 1), 1.2, 1.1, 3, 8, { top: false }); spire(K, a * (r + 1), h + 3, b * (r + 1), 1.5, 3.6, { seg: 8, fin: 0.7, rows: 4 }); }
}

/** Stepped office tower with a gilded crown. */
function steppedTower(C, K, hw, h, col) {
  const tiers = [[hw, 0, h * 0.6], [hw * 0.74, h * 0.6, h * 0.85], [hw * 0.5, h * 0.85, h]];
  for (const [w, y0, y1] of tiers) {
    body(K, w, w, y0, y1, col, 'stone');
    c.allSides(K, w, w, (s) => {
      const n = Math.max(2, Math.round((s * 2) / 2.2));
      for (let i = 0; i < n; i++) {
        const x = -s + ((i + 0.5) * s * 2) / n, a = Math.max(y0 + 1, 10);
        K.mat(0x4a6a90, 'plain', CFX.dome); panel(K, x - 0.6, a, x + 0.6, y1 - 1.2, 0.05);
        K.mat(mul(col, 0.85)); for (let y = a + 3; y < y1 - 2; y += 3.4) panel(K, x - 0.62, y, x + 0.62, y + 0.5, 0.08);
      }
    });
    ledge(K, w, w, y1, 0.35, 0.7);
    K.mat(GOLD.trim, 'plain', CFX.enamel); blk(K, 0, y1 - 0.7, 0, w * 2 + 0.3, 0.35, w * 2 + 0.3);
  }
  const t = goldHip(K, hw * 0.5 + 0.4, hw * 0.5 + 0.4, h + 0.4, hw * 1.8, { flare: 0.4, gap: 1.2 });
  finial(K, 0, t - 0.5, 0, 2.2);
}

/** Silph Co. headquarters. */
function silph(C, K) {
  const white = 0xf4f1ea, grey = 0xc9ccd4, glassC = 0x3d6fa8, red = 0xd23a34;
  const tier = (hw, hd, y0, y1, r) => {
    K.mat(glassC, 'plain', CFX.dome); c.roundBody(K, hw, hd, r, y0, y1, { rows: [[0, 0.8], [1, 1.1]] });
    // floor bands
    for (let y = y0 + 3.6; y < y1 - 1; y += 3.8) { K.mat(white, 'plain', CFX.enamel); c.roundBody(K, hw + 0.25, hd + 0.25, r + 0.25, y, y + 1.1, { rows: [[0, 0.85, -0.25], [0.01, 0.9], [0.99, 1.05], [1, 1, -0.25]] }); }
    // mullions
    c.allSides(K, hw, hd, (w) => {
      const span = w - r, n = Math.max(2, Math.round((span * 2) / 2.6));
      K.mat(grey, 'plain', CFX.enamel);
      for (let i = 0; i <= n; i++) blk(K, -span + (i * span * 2) / n, (y0 + y1) / 2, 0.1, i % 3 === 0 ? 0.7 : 0.25, y1 - y0, i % 3 === 0 ? 0.6 : 0.3, { skip: 'zyY' });
      for (let y = y0 + 0.9; y < y1 - 3; y += 3.8) for (let i = 0; i < n; i++) if (K.R() < 0.1) { K.mat(0xffd890, 'plain', CFX.lamp); const x = -span + ((i + 0.5) * span * 2) / n; panel(K, x - 1, y + 0.4, x + 1, y + 2.5, 0.04); }
    });
    K.mat(white, 'plain', CFX.enamel); c.roundBody(K, hw + 0.6, hd + 0.6, r + 0.6, y1 - 0.4, y1 + 1.0, { rows: [[0, 0.8, -0.6], [0.1, 0.95], [1, 1.05]], cap: true });
  };
  tier(13, 10, 0, 20, 3);
  K.push(0, -12, 0);
  tier(10.5, 8.5, 32, 52, 3);
  // golden corner fins
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    K.mat(GOLD.roof, 'plain', CFX.enamel); K.cyl(a * 9.4, 32, b * 7.4, 1.3, 1.1, 24, 10);
    spire(K, a * 9.4, 56, b * 7.4, 1.3, 5, { seg: 10, fin: 0.8, rows: 4 });
  }
  // crown with the company name
  K.mat(white, 'plain', CFX.enamel); c.roundBody(K, 9.5, 7.5, 2.5, 53, 60, { rows: [[0, 0.9], [1, 1.05]], cap: true });
  K.mat(red, 'plain', CFX.enamel); c.roundBody(K, 9.65, 7.65, 2.6, 53.4, 54.2, { rows: [[0, 1], [1, 1]] }); c.roundBody(K, 9.65, 7.65, 2.6, 59.2, 60, { rows: [[0, 1], [1, 1]] });
  c.allSides(K, 9.5, 7.5, (w) => {
    const sw = Math.min(12, w * 2 - 5.2);
    c.sign(C, 'SILPH CO.', 0, 56.7, 0.02, sw, sw / 4.2, { bg: '#f4f1ea', fg: '#d23a34', style: 'round', f: 0, px: 160, shadow: null, size: 0.8 });
  });
  tier(7, 5.5, 60, 68, 2);
  c.allSides(K, 7, 5.5, () => c.ballBadge(K, 0, 64.5, 0.4, 2.4, { d: 0.4 }));
  K.mat(GOLD.roof, 'plain', CFX.enamel);
  goldHip(K, 6.6, 5.1, 69, 7, { run: 3.6, flare: 0.3, gap: 1.3 });
  K.mat(white, 'plain', CFX.enamel); K.cyl(0, 75.5, 0, 2.2, 1.6, 3, 12);
  K.mat(grey, 'plain', FX.gloss); K.cyl(0, 78, 0, 0.5, 0.12, 14, 8);
  for (const y of [82, 86]) { K.mat(red, 'plain', CFX.enamel); K.cyl(0, y, 0, 0.45 - (y - 78) * 0.027, 0.42 - (y - 78) * 0.027, 1.5, 8); }
  K.mat(0xff4030, 'plain', CFX.pulse); K.ball(0, 92.3, 0, 0.6, 0.6, 0.6, 8, 6);
  // the name again lower down, where the follow camera sees it from the routes
  c.allSides(K, 10.5, 8.5, (w) => {
    const sw = Math.min(13, w * 2 - 6.4);
    K.mat(red, 'plain', CFX.enamel); blk(K, 0, 41.5, 0.4, sw + 1.2, 4.6, 0.8);
    K.mat(white, 'plain', CFX.enamel); blk(K, 0, 41.5, 0.5, sw + 0.4, 3.8, 0.8);
    c.sign(C, 'SILPH CO.', 0, 41.5, 0.92, sw, 3.4, { bg: '#f4f1ea', fg: '#d23a34', style: 'round', f: 0, px: 160, shadow: null, size: 0.8 });
  });
  K.pop();
}

export function buildCity(W) {
  const { x0, z0, x1, z1 } = WALL;
  const opts = { y: CITY_Y, cull: FAR, name: 'saffron' };

  // towers along the walls: [x, z, r, h, rich]
  const towers = [
    [x0 + 1.5, z0 + 1.5, 4.2, 17, 2], [x0 + 1.5, z1 - 1.5, 4.2, 17, 2], [x1, z0, 4.6, 17, 1], [x1, z1, 4.6, 17, 1],
    [-12, z0, 3.4, 15, 2], [46, z0, 3.6, 15.5, 2], [72, z0, 3.4, 15, 1],
    [x0 + 1.2, -15, 3.2, 15, 1], [x0 + 1.2, 17, 3.2, 15, 1],
    [0, z1, 3.6, 15.5, 2], [34, z1, 3.6, 16, 2], [66, z1, 3.4, 15, 1],
    [x1, 1, 3.4, 15, 0],
  ];
  const runs = [
    // [ax, az, bx, bz, rich]
    [x0 + 1.5, z0, -12, z0, 2], [-12, z0, GATE_X - GATE_HALF, z0, 2], [GATE_X + GATE_HALF, z0, 46, z0, 2], [46, z0, 72, z0, 2], [72, z0, x1, z0, 1],
    [x0, z0 + 1.5, x0, z1 - 1.5, 1],
    [x0 + 1.5, z1, 0, z1, 2], [0, z1, 34, z1, 2], [34, z1, 66, z1, 1], [66, z1, x1, z1, 1],
    [x1, z0, x1, z1, 0],
  ];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  W.chunk((C, K) => {
    for (const [ax, az, bx, bz, rich] of runs) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az);
      let ry = Math.atan2(-(bz - az), bx - ax);
      if (Math.sin(ry) * (mx - cx) + Math.cos(ry) * (mz - cz) < 0) ry += Math.PI;
      C.put(mx, mz, ry, (F) => curtain(F, F.K, len, rich), CITY_Y);
    }
    // corner fillers where the corner towers sit inside the line
    for (const [sx, sz] of [[x0, z0], [x0, z1]]) { masonry(K, GOLD.stone); blk(K, sx + 1.3, 4.5, sz + (sz === z0 ? 1.3 : -1.3), 2.6, 13, 2.6); }
    towers.forEach(([x, z, r, h, rich], i) => C.put(x, z, 0, (F) => {
      const top = tower(F, F.K, r, h, { rich: rich > 0, tiled: rich > 1 && Q >= 0.6, a0: i, drum: i % 3 !== 2 || rich > 1 });
      if (rich > 0) pennant(F, 0, top + 0.6, 0, 1, i % 2 ? [GOLD.navy, GOLD.trim, GOLD.navy] : undefined);
    }, CITY_Y));
    // ground inside
    K.mat(0xcbb894, 'stone'); K.face([[x0, 0.05, z0], [x1, 0.05, z0], [x1, 0.05, z1], [x0, 0.05, z1]], [0, 1, 0]);
  }, opts);

  // skyline
  W.chunk((C, K) => {
    const at = (x, z, ry, fn) => C.put(x, z, ry, (F) => fn(F, F.K), CITY_Y);
    at(40, 2, 0, silph);
    at(-6, 4, 0, (F, K) => domedHall(K, 8, 15, WALLS[0]));
    at(16, 14, 0, (F, K) => spireTower(F, K, 3.6, 26, WALLS[2], { clock: true, flag: true, rh: 13 }));
    at(-19, -14, 0, (F, K) => roundTower(F, K, 3.6, 23, WALLS[1], { flag: true }));
    at(-19, 20, 0, (F, K) => spireTower(F, K, 3.2, 22, WALLS[3], { rh: 11 }));
    at(62, -12, 0, (F, K) => steppedTower(F, K, 6, 34, WALLS[2]));
    at(64, 16, 0, (F, K) => roundTower(F, K, 4, 26, WALLS[4], { dome: true }));
    at(82, 2, 0, (F, K) => domedHall(K, 6.5, 15, WALLS[1]));
    at(88, -18, 0, (F, K) => spireTower(F, K, 3, 21, WALLS[5], { flag: true }));
    at(4, -17, 0, (F, K) => roundTower(F, K, 3, 19, WALLS[4], { dome: true }));
    at(2, 22, 0, (F, K) => steppedTower(F, K, 4.5, 27, WALLS[5]));
    at(88, 21, 0, (F, K) => roundTower(F, K, 3.2, 21, WALLS[0], { flag: true }));
    const blocks = [[-8, -20, 4, 3.5, 17, 0], [30, -19, 5, 4, 18, 2], [44, -19, 5, 4, 16, 1], [74, -20, 4.5, 3.5, 17, 0], 
      [12, -2, 4, 4, 21, 2], [28, 22, 5, 3.5, 18, 1], [42, 22, 5, 3.5, 16, 2], [53, 22, 3.5, 3.5, 16, 0], [75, 22, 4, 3.5, 17, 1],
      [-22, 3, 3, 5, 18, 2], [53, -21, 3, 3, 15, 1], [16, 25, 4, 2.5, 14, 0]];
    blocks.forEach(([x, z, hw, hd, h, k], i) => { at(x, z, 0, (F, K) => blockHouse(K, hw, hd, h, WALLS[i % WALLS.length], k)); });
    // low roofs filling the gaps
    const low = [[-14, -24], [24, -24], [60, -24], [-10, 25], [70, 6], [92, 12], [22, -4], [55, 4], [72, -2], [-10, -10]];
    low.forEach(([x, z], i) => at(x, z, (i % 2) * HP, (F, K) => { body(K, 4, 3, 0, 9 + (i % 3), WALLS[(i + 2) % 6]); goldHip(K, 4.5, 3.5, 9.2 + (i % 3), 3, { seams: false }); }));
  }, { ...opts, name: 'saffron-skyline' });

  // keep the camera out of the walls
  W.A.rect(cx, cz + 2, (x1 - x0) / 2 + 0.5, (z1 - z0) / 2 - 2, 0, 14);
}

export { tower, pennant, masonry, merlons };
