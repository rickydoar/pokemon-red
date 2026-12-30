import { Kit, mul, mix, curve, chamferRect, sag } from '../../../../../hd/town/kit.js';
import { leaf, flower } from '../../../../../hd/town/parts.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { smin, smax, ell, cap, sculpt } from '../../../../../hd/rooms/civic/sculpt.js';
import { X } from './mat.js';
import { ART } from './art.js';

// Props of the dojo. Each stands at the origin of the current frame and faces +Z.

export const C = {
  wood: 0x5a3a34, woodD: 0x3a2630, woodL: 0x8a5a44, ink: 0x2a2034, plum: 0x6a3a88, violet: 0x8a50c8, fuchsia: 0xd84a90,
  crimson: 0xa83048, gold: 0xe8b050, bronze: 0xb08048, steel: 0xc8d0e0, stone: 0x9a94a8, stoneD: 0x6e6880, paper: 0xffd8a0, moon: 0xb8b0ff, warm: 0xffa850,
};
export const HP = Math.PI / 2;
const seg = (n) => Math.max(4, Math.round(n * Math.min(1.2, 0.6 + 0.4 * QUALITY.k)));
export const wood = (K, c = C.wood) => K.mat(c, 'wood');
export const gold = (K, c = C.gold) => K.mat(c, 'plain', X.metal);
export const lacq = (K, c = C.crimson) => K.mat(c, 'plain', X.gloss);
export const stone = (K, c = C.stone) => K.mat(c, 'stone');

/** Horizontal ring. */
export function hoop(K, x, y, z, R, r, n = 20, rs = 5) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, seg(n), rs); K.pop(); }
/** Disc facing +Z. */
export function disc(K, x, y, z, r, d = 0.05, n = 20) { K.rod([x, y, z], [x, y, z + d], r, r, seg(n), { b: 0, bottom: true }); }

export function heartPts(r, n = 32) {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [(x / 17) * r, ((y + 2) / 17) * r];
  });
}
export function starPts(r, n = 4, k = 0.3) { return Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 + HP, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; }); }

// ---------- lights ----------
/** Ribbed paper lantern centred at (x, y, z). */
export function chochin(D, x, y, z, s = 1, col = C.warm, o = {}) {
  const { K } = D, tall = o.tall ?? 1.25, ph = K.R();
  K.push(x, y, z, 0, 0, 0, s);
    K.mat(col, 'plain', X.lamp); K.phase = ph;
  const prof = []; for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push([0.14 + 0.17 * Math.pow(Math.sin(t * Math.PI), 0.7), (t - 0.5) * 0.6 * tall, 0.7 + 0.4 * Math.sin(t * Math.PI)]); }
  K.lathe(0, 0, 0, prof, seg(12));
  const e = 0.3 * tall;
  K.mat(C.ink, 'plain', X.gloss); K.cyl(0, e - 0.02, 0, 0.16, 0.15, 0.07, 10, { b: 0 }); K.cyl(0, -e - 0.05, 0, 0.15, 0.16, 0.07, 10, { b: 0, bottom: true });
  if (o.tassel !== false) { K.mat(o.tassel ?? C.crimson, 'cloth'); K.lathe(0, -e - 0.32, 0, [[0.05, 0], [0.02, 0.2], [0.04, 0.22], [0.01, 0.28]], 6); }
  if (o.band) { K.mat(o.band, 'plain'); K.lathe(0, -0.04, 0, [[0.315, 0], [0.315, 0.08]], seg(12)); }
  K.pop();
  D.halo(x, y, z, 1.3 * s, col, 0.32);
  if (o.light !== 0) D.lamp(x, y, z, col, o.r ?? 5, o.light ?? 1.1);
}

/** Square floor lamp. */
export function andon(D, x = 0, y = 0, z = 0, s = 1, col = C.warm, light = 0.6) {
  const { K } = D;
  K.push(x, y, z, 0, 0, 0, s);
  wood(K, C.woodD);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.17, 0.45, b * 0.17, 0.04, 0.9, 0.04, { b: 0 });
  for (const h of [0.25, 0.55, 0.85]) K.box(0, h, 0, 0.37, 0.03, 0.37, { b: 0 });
  K.box(0, 0.55, 0, 0.36, 0.6, 0.02, { b: 0 }); K.box(0, 0.55, 0, 0.02, 0.6, 0.36, { b: 0 });
  K.mat(col, 'plain', X.lamp); K.phase = K.R(); K.box(0, 0.55, 0, 0.33, 0.6, 0.33, { b: 0 });
  K.pop();
  D.halo(x, y + 0.55 * s, z, 0.9 * s, col, 0.3);
  if (light) D.lamp(x, y + 0.6 * s, z, col, 3.6, light);
}

/** Stone garden lantern. */
export function toro(D, s = 1, col = C.warm, light = 0.7) {
  const { K } = D;
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, C.stoneD); K.lathe(0, 0, 0, [[0.45, 0, 0.7], [0.45, 0.15], [0.3, 0.28], [0.18, 0.34]], 6, { crease: 0.5 });
  stone(K); K.lathe(0, 0.3, 0, [[0.16, 0, 0.8], [0.14, 0.4], [0.19, 0.48], [0.14, 0.56], [0.16, 0.8]], 10);
  K.lathe(0, 1.08, 0, [[0.16, 0], [0.42, 0.14], [0.42, 0.24], [0, 0.24]], 6);
  K.mat(col, 'plain', X.lamp); K.phase = K.R(); K.cyl(0, 1.32, 0, 0.2, 0.2, 0.36, 6, { top: false });
  stone(K, C.stoneD); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; K.box(Math.cos(a) * 0.24, 1.5, Math.sin(a) * 0.24, 0.07, 0.38, 0.07, { b: 0 }); }
  stone(K); K.lathe(0, 1.66, 0, [[0, 0.04], [0.58, 0], [0.6, 0.08], [0.34, 0.2], [0.12, 0.4], [0, 0.42]], 6, { crease: 0.5 });
  K.ball(0, 2.14, 0, 0.1, 0.12, 0.1, 8, 6);
  K.pop();
  D.halo(0, 1.5 * s, 0, 1.1 * s, col, 0.35);
  if (light) D.lamp(0, 1.5 * s, 0, col, 4.5, light);
}

/** Iron brazier burning violet. */
export function brazier(D, s = 1) {
  const { K } = D;
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, C.stoneD); K.lathe(0, 0, 0, [[0.55, 0, 0.7], [0.55, 0.18], [0.45, 0.25], [0, 0.25]], 8);
  K.mat(0x4a4458, 'plain', X.metal);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; K.tube(curve([[Math.cos(a) * 0.4, 0.25, Math.sin(a) * 0.4], [Math.cos(a) * 0.18, 0.6, Math.sin(a) * 0.18], [Math.cos(a) * 0.4, 1.05, Math.sin(a) * 0.4]], 6), 0.045, 6); }
  K.lathe(0, 0.85, 0, [[0, 0], [0.25, 0.04], [0.48, 0.22], [0.55, 0.38], [0.5, 0.38], [0.42, 0.28, 0.5]], seg(16));
  gold(K); hoop(K, 0, 1.22, 0, 0.54, 0.035, 20);
  K.mat(0xc070ff, 'plain', X.glow); K.lathe(0, 1.14, 0, [[0.45, 0], [0.2, 0.08], [0, 0.1]], 12);
  K.pop();
  const p = K.world(0, 1.15 * s, 0);
  D.fx.flame(p.x, p.y, p.z, 0.62 * s);
  D.halo(0, 1.6 * s, 0, 1.8 * s, 0xb060ff, 0.3);
  D.lamp(0, 1.6 * s, 0, 0xb060ff, 5.5, 0.8);
}

/** String of small lanterns. */
export function garland(D, a, b, drop, n, cols = [C.warm, 0xff6aa0], s = 0.55) {
  const { K } = D;
  K.mat(C.ink, 'plain'); K.tube(sag(a, b, drop, 14), 0.015, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), z = a[2] + (b[2] - a[2]) * t;
    chochin(D, x, y - 0.45 * s, z, s, cols[i % cols.length], { light: i % 3 === 1 ? 0.35 : 0, r: 4, tassel: false, tall: 1.05 });
  }
}

// ---------- architecture ----------
/** Shoji panel in XY from x0..x1, y0..y1 at depth z. */
export function shoji(K, x0, x1, y0, y1, z = 0, o = {}) {
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, kick = o.kick ?? 0.5;
  K.mat(o.col ?? C.paper, 'plain', X.paper); K.phase = o.shade ?? 1; K.k = o.k ?? 0.75;
  K.face([[x0, y0 + kick, z], [x1, y0 + kick, z], [x1, y1, z], [x0, y1, z]], [0, 0, 1]);
  K.phase = 0;
  wood(K, o.frame ?? C.woodD);
  const f = 0.07;
  for (const x of [x0 + f / 2, x1 - f / 2]) K.box(x, (y0 + y1) / 2, z + 0.03, f, h, 0.07, { b: 0.01, skip: 'z' });
  for (const y of [y0 + f / 2, y1 - f / 2, y0 + kick]) K.box(cx, y, z + 0.03, w, f, 0.07, { b: 0.01, skip: 'z' });
  if (kick > 0.1) { wood(K, C.wood); K.box(cx, y0 + kick / 2, z + 0.01, w - f, kick, 0.03, { b: 0, skip: 'z' }); }
  wood(K, o.bar ?? C.woodL);
  const nx = Math.max(2, Math.round(w / (o.cell ?? 0.38))), ny = Math.max(2, Math.round((h - kick) / ((o.cell ?? 0.38) * 1.25)));
  for (let i = 1; i < nx; i++) K.box(x0 + (w * i) / nx, (y0 + kick + y1) / 2, z + 0.02, 0.028, h - kick, 0.03, { b: 0, skip: 'z' });
  for (let j = 1; j < ny; j++) K.box(cx, y0 + kick + ((h - kick) * j) / ny, z + 0.02, w, 0.028, 0.03, { b: 0, skip: 'z' });
}

/** Timber pillar with a stone foot and gilded collars. */
export function pillar(K, x, z, h, r = 0.24, col = C.wood) {
  stone(K, C.stoneD); K.lathe(x, 0, z, [[r * 1.7, 0, 0.7], [r * 1.7, 0.2], [r * 1.3, 0.35], [0, 0.35]], 8);
  wood(K, col); K.cyl(x, 0.3, z, r, r * 0.92, h - 0.3, seg(12), { k0: 0.75 });
  gold(K, C.bronze); for (const y of [0.4, 1.2, h - 1.3]) K.cyl(x, y, z, r * 1.08, r * 1.08, 0.12, seg(12), { b: 0 });
  // bracket cluster
  wood(K, C.woodD);
  K.box(x, h - 0.9, z, r * 2.8, 0.25, r * 2.8); K.box(x, h - 0.62, z, r * 4.6, 0.22, r * 2.2); K.box(x, h - 0.62, z + r, r * 2, 0.22, r * 4.4); K.box(x, h - 0.35, z, r * 6.4, 0.24, r * 2.4);
}

/** Swept eave along X, sloping down toward +Z. */
export function eave(K, x0, x1, y, z, depth, rise, o = {}) {
  const lift = o.lift ?? 0.4, L = x1 - x0, nu = Math.max(6, Math.round(L / 0.8));
  const P = (u, v) => {
    const e = Math.pow(Math.abs(u * 2 - 1), 4) * (1 - v) * (1 - v);
    return [x0 + L * u, y + rise * (0.3 * v + 0.7 * v * v) + lift * e, z + depth * (1 - v) + e * 0.2];
  };
  K.mat(o.col ?? 0x4a3c6a, 'shingle', X.gloss);
  K.grid(nu, 5, (u, v) => [...P(u, v), 0.8 + 0.3 * v], { su: L, sv: depth * 1.3, n: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n) });
  wood(K, C.woodD);
  K.grid(nu, 2, (u, v) => { const p = P(u, v); return [p[0], p[1] - 0.14, p[2], 0.7]; }, { n: () => [0, -1, 0] });
  if (!QUALITY.low) {
    K.mat(o.rib ?? 0x6a5890, 'plain', X.gloss);
    const ribs = Math.round(L / 0.45);
    for (let i = 0; i <= ribs; i++) K.tube([0, 0.33, 0.66, 1].map((v) => { const p = P(i / ribs, v); return [p[0], p[1] + 0.03, p[2]]; }), 0.07, 4);
    wood(K, C.wood);
    for (let i = 0; i < ribs; i += 2) { const a = P((i + 0.5) / ribs, 0.05), b = P((i + 0.5) / ribs, 0.9); K.beam([a[0], a[1] - 0.22, a[2]], [b[0], b[1] - 0.22, b[2]], 0.1, 0.12, { b: 0 }); }
  }
  const edge = []; for (let i = 0; i <= nu; i++) { const p = P(i / nu, 0); edge.push([p[0], p[1] - 0.07, p[2]]); }
  lacq(K, o.trim ?? C.crimson); K.sweep(edge, chamferRect(0.12, 0.2, 0.03));
  gold(K); K.sweep(edge.map((p) => [p[0], p[1] - 0.02, p[2] + 0.07]), chamferRect(0.03, 0.05, 0.01), { cap: false });
  return P;
}

/** Torii gate. */
export function torii(K, hw, h, col = C.crimson) {
  for (const s of [-1, 1]) {
    lacq(K, col); K.cyl(s * hw, 0, 0, 0.26, 0.21, h, seg(14), { k0: 0.75 });
    lacq(K, C.ink); K.cyl(s * hw, 0, 0, 0.34, 0.3, 0.7, seg(14));
    gold(K); K.cyl(s * hw, 0.7, 0, 0.3, 0.3, 0.08, seg(14), { b: 0 }); K.cyl(s * hw, h - 1.5, 0, 0.26, 0.26, 0.1, seg(14), { b: 0 });
  }
  lacq(K, col); K.box(0, h - 1.1, 0, hw * 2 + 1.6, 0.32, 0.26);
  const arc = (dy, ext) => Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return [u * (hw + ext), h + dy + 0.45 * Math.pow(Math.abs(u), 2.5), 0]; });
  K.sweep(arc(0, 1.2), chamferRect(0.36, 0.3, 0.04));
  lacq(K, C.ink); K.sweep(arc(0.27, 1.5), chamferRect(0.5, 0.26, 0.05));
  gold(K); K.sweep(arc(0.27, 1.5).map((p) => [p[0], p[1], 0.26]), chamferRect(0.03, 0.06, 0.01), { cap: false });
}

// ---------- weapons ----------
export function katana(K, len = 1.1, sheath = C.ink) {
  // lies along X, centred
  const pts = Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [(t - 0.5) * len, Math.sin(t * Math.PI) * 0.05, 0]; });
  lacq(K, sheath); K.tube(pts.slice(2), 0.028, 6, { cap: true });
  K.mat(C.plum, 'cloth'); K.tube(pts.slice(0, 3), 0.026, 6, { cap: true });
  gold(K); K.rod([pts[2][0] - 0.01, pts[2][1], 0], [pts[2][0] + 0.01, pts[2][1], 0], 0.065, 0.065, 10, { b: 0, bottom: true });
  K.ball(...pts[0], 0.03, 0.03, 0.03, 6, 4); K.ball(...pts[6], 0.03, 0.03, 0.03, 6, 4);
}
function pole(K, h, kind) {
  wood(K, kind === 2 ? 0xa88a60 : C.woodL); K.cyl(0, 0, 0, 0.028, 0.026, h, 6, { b: 0 });
  gold(K, C.steel);
  if (kind === 0) K.extrude([[-0.05, h], [0.05, h], [0, h + 0.4]], -0.012, 0.012, { b: 0.008 });
  else if (kind === 1) K.extrude([[-0.04, h], [0.04, h], [0.07, h + 0.3], [0.16, h + 0.6], [0.02, h + 0.45], [-0.04, h + 0.2]], -0.012, 0.012, { b: 0.008 });
  else if (kind === 3) { K.extrude([[0, h - 0.1], [0.3, h - 0.06], [0.42, h - 0.2], [0.25, h - 0.16], [0, h - 0.2]], -0.012, 0.012, { b: 0.008 }); K.mat(0x6a6878, 'plain', X.metal); K.tube(sag([0, 0.3, 0], [0.15, 0.9, 0.05], 0.3, 8), 0.012, 3); }
  if (kind < 2) { K.mat(C.crimson, 'cloth'); K.lathe(0, h - 0.22, 0, [[0.07, 0], [0.035, 0.18]], 8); gold(K); K.cyl(0, h - 0.05, 0, 0.035, 0.035, 0.06, 6, { b: 0 }); }
  else if (kind === 2) { K.mat(C.ink, 'plain'); for (const y of [0.05, h * 0.5, h - 0.1]) K.cyl(0, y, 0, 0.033, 0.033, 0.08, 6, { b: 0 }); }
}

/** Standing rack of spears, staves and glaives. */
export function weaponRack(K, w = 2.2, seed = 0) {
  wood(K, C.woodD);
  for (const s of [-1, 1]) { K.box(s * w / 2, 0.8, 0, 0.1, 1.6, 0.1); K.box(s * w / 2, 0.05, 0, 0.14, 0.1, 0.6); }
  wood(K); K.box(0, 0.12, 0.05, w, 0.08, 0.36); K.box(0, 1.4, -0.03, w + 0.2, 0.1, 0.08); K.box(0, 1.62, 0, w + 0.4, 0.08, 0.16);
  gold(K, C.bronze); for (const s of [-1, 1]) K.box(s * (w / 2 + 0.2), 1.62, 0, 0.06, 0.1, 0.18, { b: 0.01 });
  const n = Math.round(w / 0.36);
  for (let i = 0; i < n; i++) {
    const kind = (i + seed) % 4, x = -w / 2 + ((i + 0.5) * w) / n;
    K.push(x, 0.15, 0.12, 0, -0.08, K.rnd(-0.03, 0.03)); pole(K, kind === 2 ? 1.9 : kind === 3 ? 1.5 : 2.0, kind); K.pop();
  }
}

/** Tiered sword stand. */
export function swordStand(K, n = 3) {
  lacq(K, C.ink); K.box(0, 0.04, 0, 1.0, 0.08, 0.36);
  const h = 0.25 + n * 0.22;
  for (const s of [-1, 1]) { K.box(s * 0.32, h / 2, -0.06, 0.06, h, 0.1); for (let i = 0; i < n; i++) K.box(s * 0.32, 0.25 + i * 0.22, 0.02, 0.05, 0.04, 0.16, { b: 0 }); }
  gold(K); K.box(0, 0.04, 0.185, 0.5, 0.03, 0.01, { b: 0 });
  for (let i = 0; i < n; i++) { K.push(0, 0.3 + i * 0.22, 0.04, i % 2 ? Math.PI : 0); katana(K, 1.15 - i * 0.1, [C.crimson, C.plum, 0x2a3a6a, C.ink][i % 4]); K.pop(); }
}

export function shuriken(K, x, y, z, r = 0.12, rz = 0) {
  K.push(x, y, z, 0, 0, rz); gold(K, C.steel); K.extrude(starPts(r, 4, 0.32), -0.01, 0.01, { b: 0.008 });
  K.mat(C.ink, 'plain'); K.box(0, 0, 0, r * 0.25, r * 0.25, 0.03, { b: 0 }); K.pop();
}

/** Wall board of throwing stars and kunai, in XY. */
export function weaponBoard(K, x, y, w = 1.8, h = 1.3) {
  wood(K, C.woodD); K.box(x, y, 0.05, w + 0.12, h + 0.12, 0.1);
  K.mat(0x5a2a60, 'cloth'); K.box(x, y, 0.1, w - 0.06, h - 0.06, 0.02, { b: 0 });
  for (const s of [-1, 1]) { K.push(x, y + 0.1, 0.16 + s * 0.02, 0, 0, s * 0.6); katana(K, 1.5, s > 0 ? C.crimson : C.ink); K.pop(); }
  for (let i = 0; i < 5; i++) shuriken(K, x + (i - 2) * (w / 5.5), y - h * 0.33, 0.14, 0.1, i);
  shuriken(K, x, y + h * 0.3, 0.14, 0.16, 0.4);
}

/** Straw target on a stand, stuck with stars. */
export function target(D) {
  const { K, P } = D;
  wood(K, C.woodD); for (const s of [-1, 1]) K.beam([s * 0.4, 0, 0.1], [s * 0.15, 1.6, -0.1], 0.07); K.beam([0, 0, -0.5], [0, 1.4, -0.1], 0.07);
  K.push(0, 1.25, 0.05, 0, -0.12);
  K.mat(0xc8a868, 'thatch'); disc(K, 0, 0, -0.12, 0.5, 0.2, 20);
  P.disc('target', ART.target, 0, 0, 0.085, 0.44, { px: 192 });
  for (const [a, b] of [[0.05, 0.03], [-0.2, 0.15], [0.18, -0.22]]) { K.push(a, b, 0.14, 1.2, 0, 0.5); shuriken(K, 0, 0, 0, 0.11); K.pop(); }
  K.pop();
}

/** Wooden training dummy. */
export function dummy(K) {
  wood(K, C.woodD); K.box(0, 0.06, 0, 0.8, 0.12, 0.14); K.box(0, 0.06, 0, 0.14, 0.12, 0.8);
  wood(K, C.woodL); K.cyl(0, 0.1, 0, 0.07, 0.07, 0.6, 8); K.cyl(0, 0.7, 0, 0.15, 0.16, 0.95, 12);
  K.ball(0, 1.85, 0, 0.15, 0.18, 0.15, 10, 8); K.cyl(0, 1.6, 0, 0.06, 0.06, 0.15, 6);
  for (const [a, y] of [[-0.5, 1.45], [0.5, 1.45], [0, 1.15]]) K.rod([0, y, 0], [Math.sin(a) * 0.5, y + 0.06, Math.cos(a) * 0.5], 0.035, 0.03, 6);
  K.mat(0xd8c090, 'rope'); K.cyl(0, 1.2, 0, 0.165, 0.168, 0.16, 12, { b: 0 });
  K.mat(C.crimson, 'cloth'); K.cyl(0, 1.88, 0, 0.158, 0.15, 0.06, 12, { b: 0 });
}

/** Suit of armour on a stand. */
export function armor(K, col = C.plum) {
  wood(K, C.woodD); K.box(0, 0.2, 0, 0.8, 0.4, 0.6); K.box(0, 0.8, 0, 0.08, 0.9, 0.08);
  gold(K, C.bronze); K.box(0, 0.4, 0, 0.84, 0.04, 0.64, { b: 0.01 });
  K.push(0, 0.42, 0);
  for (let i = 0; i < 4; i++) { lacq(K, i % 2 ? mul(col, 0.75) : col); K.push(0, 0, 0, 0, 0, 0, [1, 1, 0.75]); K.lathe(0, 0.1 + i * 0.1, 0, [[0.42 - i * 0.04, 0, 0.7], [0.37 - i * 0.04, 0.12]], 12); K.pop(); }
  K.push(0, 0, 0, 0, 0, 0, [1, 1, 0.72]);
  lacq(K, C.ink); K.lathe(0, 0.48, 0, [[0.25, 0], [0.27, 0.2], [0.3, 0.42], [0.2, 0.55], [0.1, 0.58]], 12);
  lacq(K, col); for (let i = 0; i < 3; i++) K.lathe(0, 0.52 + i * 0.09, 0, [[0.275 + i * 0.008, 0], [0.28 + i * 0.008, 0.05]], 12);
  K.pop();
  gold(K); disc(K, 0, 0.88, 0.2, 0.07, 0.03, 10);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { lacq(K, i % 2 ? mul(col, 0.75) : col); K.rbox(s * (0.36 + i * 0.025), 0.98 - i * 0.1, 0, 0.06, 0.12, 0.4, 0, 0, s * 0.3, { b: 0.015 }); }
  lacq(K, C.ink); K.ball(0, 1.2, 0.02, 0.13, 0.15, 0.13, 10, 8);
  K.lathe(0, 1.22, 0, [[0.16, 0], [0.16, 0.06], [0.12, 0.15], [0, 0.2]], 12);
  lacq(K, col); K.lathe(0, 1.1, -0.02, [[0.3, 0], [0.16, 0.15]], 12, { a0: HP + 0.8, arc: Math.PI * 2 - 1.6 });
  gold(K); for (const s of [-1, 1]) K.extrude([[0, 1.28], [s * 0.12, 1.36], [s * 0.26, 1.62], [s * 0.16, 1.4], [0, 1.34]], 0.15, 0.17, { b: 0.005 });
  K.pop();
}

// ---------- furnishings ----------
export function jar(K, x, y, z, s = 1, col = 0x5a3a7a, label = true) {
  K.push(x, y, z, 0, 0, 0, s);
  lacq(K, col); K.lathe(0, 0, 0, [[0.16, 0, 0.7], [0.26, 0.15], [0.3, 0.35], [0.24, 0.52], [0.14, 0.58], [0.15, 0.64]], seg(14));
  K.mat(C.crimson, 'cloth'); K.lathe(0, 0.56, 0, [[0.22, 0], [0.17, 0.08], [0.18, 0.13], [0, 0.16]], 10);
  K.mat(C.gold, 'rope'); hoop(K, 0, 0.63, 0, 0.17, 0.015, 12, 4);
  if (label) { K.mat(0xf0e0c0, 'plain'); K.rbox(0, 0.33, 0.3, 0.18, 0.18, 0.01, 0, 0, 0.785, { b: 0 }); K.mat(C.ink, 'plain'); K.box(0, 0.33, 0.308, 0.03, 0.14, 0.01, { b: 0 }); K.box(0, 0.35, 0.308, 0.1, 0.025, 0.01, { b: 0 }); }
  K.pop();
}

/** Shelf of poison flasks. */
export function poisonShelf(D, w = 1.8) {
  const { K } = D;
  wood(K, C.woodD); for (const s of [-1, 1]) K.box(s * w / 2, 0.9, 0, 0.08, 1.8, 0.45);
  K.box(0, 0.9, -0.2, w, 1.8, 0.04, { b: 0 });
  const cols = [0xb060ff, 0x70e090, 0xff60b0, 0x8060ff];
  for (let r = 0; r < 4; r++) {
    const y = 0.15 + r * 0.52; wood(K); K.box(0, y, 0, w + 0.1, 0.06, 0.45, { b: 0.01 });
    if (r === 3) break;
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.12; x += K.rnd(0.22, 0.32)) {
      const c = K.pick(cols), s = K.rnd(0.8, 1.3), z = K.rnd(-0.05, 0.1);
      if (K.R() < 0.3) { jar(K, x, y + 0.03, z, 0.4, 0x6a4a5a, false); continue; }
      K.mat(mul(c, 0.6), 'plain', X.glow); K.lathe(x, y + 0.03, z, [[0.07 * s, 0], [0.1 * s, 0.07 * s], [0.07 * s, 0.15 * s], [0, 0.15 * s]], 8);
      K.mat(0x8a90b0, 'plain', X.gloss); K.cyl(x, y + 0.03 + 0.14 * s, z, 0.03 * s, 0.03 * s, 0.1 * s, 6, { b: 0 });
      K.mat(0xa87a50, 'wood'); K.cyl(x, y + 0.03 + 0.24 * s, z, 0.03 * s, 0.035 * s, 0.04, 6, { b: 0 });
    }
  }
  D.halo(0, 1.0, 0.3, 1.3, 0xa060ff, 0.18); D.lamp(0, 1.0, 0.6, 0xa060ff, 3, 0.5);
}

export function chest(K, w = 1.4, h = 0.9, d = 0.55) {
  wood(K, 0x6a3e34); K.box(0, h / 2, 0, w, h, d, { ao: 0.2 });
  const rows = 3, rh = (h - 0.1) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 0.05 + (i + 0.5) * rh, n = i === 2 ? 2 : 1;
    for (let j = 0; j < n; j++) {
      const cw = (w - 0.1) / n, x = -w / 2 + 0.05 + (j + 0.5) * cw;
      wood(K, 0x7a4a3c); K.box(x, y, d / 2, cw - 0.04, rh - 0.04, 0.03, { b: 0.01 });
      K.mat(0x3a3444, 'plain', X.metal);
      K.push(x, y, d / 2 + 0.03, 0, 0, Math.PI); K.torus(0, 0, 0, 0.05, 0.012, 8, 4, Math.PI); K.pop();
    }
  }
  K.mat(0x3a3444, 'plain', X.metal);
  for (const a of [-1, 1]) for (const b of [0.06, h - 0.06]) K.box(a * (w / 2 - 0.06), b, d / 2, 0.14, 0.14, 0.03, { b: 0 });
}

export function lowTable(K, w = 1.4, d = 0.8, h = 0.38) {
  lacq(K, 0x4a2428); K.box(0, h, 0, w, 0.06, d, { b: 0.02 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 - 0.1), h / 2, b * (d / 2 - 0.1), 0.07, h, 0.07, { b: 0.01 });
}
export function zabuton(K, x, z, col = C.plum, ry = 0) { K.mat(col, 'cloth', X.cloth); K.rbox(x, 0.05, z, 0.65, 0.1, 0.65, 0, ry, 0, { b: 0.045 }); }

export function teaSet(K, y) {
  lacq(K, 0x3a4a50); K.ball(-0.2, y + 0.1, 0, 0.13, 0.1, 0.13, 10, 6); K.rod([-0.1, y + 0.1, 0], [0, y + 0.17, 0], 0.025, 0.015, 5);
  K.mat(0xc8a060, 'wood'); K.torus(-0.2, y + 0.16, 0, 0.1, 0.012, 8, 3, Math.PI);
  for (const [x, z] of [[0.15, 0.15], [0.3, -0.12], [0.05, -0.18]]) { lacq(K, 0xd8d0c0); K.cyl(x, y, z, 0.04, 0.05, 0.08, 8, { b: 0 }); K.mat(0x7a9a40, 'plain'); K.cyl(x, y + 0.08, z, 0.04, 0.04, 0.005, 8, { b: 0 }); }
}

export function taiko(D) {
  const { K, P } = D;
  wood(K, C.woodD);
  for (const s of [-1, 1]) { K.beam([s * 0.5, 0, 0.4], [s * 0.5, 1.1, -0.1], 0.1); K.beam([s * 0.5, 0, -0.5], [s * 0.5, 1.1, 0.1], 0.1); }
  K.box(0, 0.55, 0, 1.1, 0.1, 0.1);
  K.push(0, 1.15, 0, 0, -0.25);
  K.push(0, 0, 0, 0, HP); wood(K, 0x8a4a30); K.lathe(0, -0.45, 0, [[0.48, 0], [0.58, 0.25], [0.6, 0.45], [0.58, 0.65], [0.48, 0.9]], seg(20));
  gold(K); for (const y of [-0.4, 0.36]) K.lathe(0, y, 0, [[0.52, 0], [0.535, 0.05]], seg(20)); K.pop();
  P.disc('drum', ART.drum, 0, 0, 0.455, 0.49, { px: 192 });
  K.mat(0xd8c8a8, 'plain'); disc(K, 0, 0, -0.46, 0.48, 0.01);
  K.pop();
}

/** Folding screen of `n` painted panels. */
export function byobu(D, n = 6, pw = 0.75, h = 2.0) {
  const { K, P } = D, ang = 0.35, step = pw * Math.cos(ang), dz = (pw * Math.sin(ang)) / 2;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * step, s = i % 2 ? -1 : 1;
    K.push(x, 0.05, 0, s * ang);
    lacq(K, C.ink); K.box(0, h / 2, -0.02, pw, h + 0.1, 0.04, { b: 0.01 });
    P.grid('screen', ART.screen, (n * pw) / h, 1, 1, (u, v) => [(u - 0.5) * (pw - 0.03), 0.04 + v * (h - 0.08), 0.005], { px: 768 });
    // remap to this panel's slice
    const [u0, , u1] = P.atlas.cache.screen, T = P.K;
    for (let k = T.n - 4; k < T.n; k++) { const u = (T.T[k * 2] - u0) / (u1 - u0); T.T[k * 2] = u0 + ((i + u) / n) * (u1 - u0); }
    K.pop();
  }
  return dz;
}

export function kakejiku(D, kind, x, y, w = 0.9, h = 2.2) {
  const { K, P } = D;
  P.grid('scroll' + kind, ART.scroll(kind), w / h, 1, 6, (u, v) => [x + (u - 0.5) * w, y - (1 - v) * h, 0.12 + Math.sin(v * 3) * 0.01, 1, (1 - v) * 0.015]);
  wood(K, C.woodD); K.rod([x - w / 2 - 0.08, y - h, 0.13], [x + w / 2 + 0.08, y - h, 0.13], 0.035, 0.035, 6, { bottom: true });
  K.rod([x - w / 2, y, 0.12], [x + w / 2, y, 0.12], 0.02, 0.02, 5, { bottom: true });
  K.mat(C.gold, 'plain'); K.tube([[x - w * 0.3, y, 0.12], [x, y + 0.25, 0.05], [x + w * 0.3, y, 0.12]], 0.01, 3);
}

const BANNERS = [['#5a2a88', '#f0d8a0', '#ff7ab8', 0], ['#2e2458', '#e8c070', '#e8d8ff', 1], ['#8a2448', '#f4dcb0', '#ffe0c0', 2]];
/** Banner on a crossbar. (x, y, z) is the top centre. */
export function banner(D, i, x, y, z, w = 1.1, h = 3.2, amp = 0.1) {
  const { K, P } = D, b = BANNERS[i % 3];
  P.banner('banner' + (i % 3), ART.banner(...b), x, y, z, w, h, { amp });
  wood(K, C.woodD); K.rod([x - w / 2 - 0.15, y + 0.03, z], [x + w / 2 + 0.15, y + 0.03, z], 0.035, 0.035, 6, { bottom: true });
  gold(K); for (const s of [-1, 1]) K.ball(x + s * (w / 2 + 0.17), y + 0.03, z, 0.06, 0.06, 0.06, 6, 4);
}

// ---------- plants ----------
export function bamboo(K, x, y, z, h, r = 0.06, col = 0x5a8a50) {
  const lx = K.rnd(-0.08, 0.08) * h, lz = K.rnd(-0.08, 0.08) * h, ph = K.R();
  const at = (t) => [x + lx * t * t, y + h * t, z + lz * t * t];
  K.phase = ph; K.swayFn = (a, b) => Math.max(0, (b - y) / h) ** 2 * 0.12;
  K.mat(K.vary(col, 0.12), 'plain', X.gloss); K.tube([0, 0.25, 0.5, 0.75, 1].map(at), (t) => r * (1 - t * 0.5), 6, { k: (t) => 0.7 + t * 0.4 });
  K.mat(mul(col, 0.6), 'plain');
  for (let t = 0.12; t < 0.95; t += 0.6 / h) { const p = at(t), q = r * (1 - t * 0.5) * 1.2; K.cyl(p[0], p[1], p[2], q, q, 0.04, 6, { b: 0, top: false }); }
  K.swayFn = null;
  const n = Math.round(8 * Math.max(0.5, QUALITY.k));
  for (let i = 0; i < n; i++) {
    const t = 0.5 + (i / n) * 0.5, p = at(t), a = i * 2.4 + ph * 6;
    for (let j = 0; j < 3; j++) leaf(K, p[0], p[1], p[2], a + (j - 1) * 0.5, 0.55, 0.12, 0.3, 0.7, mix(0x3a6a48, 0x8ab050, K.R()), 0.08 * t);
  }
}
export function bambooPot(K, s = 1) {
  lacq(K, 0x3a3458); K.lathe(0, 0, 0, [[0.22 * s, 0, 0.7], [0.32 * s, 0.5 * s], [0.34 * s, 0.56 * s], [0.28 * s, 0.56 * s], [0.27 * s, 0.48 * s, 0.5], [0, 0.48 * s, 0.5]], 14);
  gold(K, C.bronze); K.lathe(0, 0.4 * s, 0, [[0.305 * s, 0], [0.315 * s, 0.05 * s]], 14);
  for (let i = 0; i < 4; i++) bamboo(K, Math.cos(i * 1.7) * 0.12 * s, 0.45 * s, Math.sin(i * 1.7) * 0.12 * s, (1.6 + (i % 3) * 0.45) * s, 0.035 * s);
}

/** Cloud-pruned foliage pad covered in leaf cards. */
export function pad(K, x, y, z, r, cols) {
  K.mat(cols[0], 'leaf', X.leaf); K.phase = K.R();
  const lumps = r > 0.4 ? 4 : 2;
  for (let l = 0; l < lumps; l++) {
    const a = l * 2.1 + x, d = l ? r * 0.5 : 0, q = l ? r * 0.55 : r * 0.7;
    const cx = x + Math.cos(a) * d, cy = y + (l ? -r * 0.06 : r * 0.08), cz = z + Math.sin(a) * d * 0.8, ry = q * 0.55;
    K.col(mul(cols[0], 0.8)); K.ball(cx, cy, cz, q * 0.9, ry * 0.9, q * 0.85, 8, 5, { ao: 0.5, wob: 0.12 });
    const n = Math.round((r > 0.4 ? 34 : 16) * Math.max(0.5, Math.min(1.2, QUALITY.k))), lay = K.layer; K.layer = 0;
    for (let i = 0; i < n; i++) {
      const e = Math.asin(1 - (1.25 * (i + 0.5)) / n), t = i * 2.4 + K.R() * 0.5;
      const dx = Math.cos(t) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(t) * Math.cos(e);
      const px = cx + dx * q * 0.9, py = cy + dy * ry * 0.9, pz = cz + dz * q * 0.85;
      const sz = q * K.rnd(0.26, 0.38), tx = -Math.sin(t) * sz, tz = Math.cos(t) * sz, ox = Math.cos(t) * sz, oz = Math.sin(t) * sz;
      K.col(K.vary(mix(cols[0], cols[1], Math.min(1, Math.max(0, dy * 0.8 + K.R() * 0.4))), 0.1));
      const V = (u, v, h, k) => K.v(px + tx * u + ox * v, py + h * sz - v * sz * 0.35, pz + tz * u + oz * v, dx * 0.8, dy + 0.5, dz * 0.8, 0, 0, k);
      const A = V(0, -0.7, 0, 0.8), B = V(0.7, 0, 0.1, 1), Cc = V(0, 0.9, 0.1, 1.1), E = V(-0.7, 0, 0.1, 1), M = V(0, 0.1, 0.35, 1.05);
      K.otri(A, B, M); K.otri(B, Cc, M); K.otri(Cc, E, M); K.otri(E, A, M);
    }
    K.layer = lay;
  }
}
export const PINE = [0x2a5048, 0x6a9a58], PLUM = [0x8a3a80, 0xf0a0d0], MAPLE = [0x7a2440, 0xd85a58];

/** Gnarled ornamental tree. */
export function niwaki(K, s = 1, cols = PINE, lean = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  wood(K, 0x5a4040);
  const trunk = curve([[0, -0.1, 0], [0.3 * lean, 0.7, 0.05], [0.0, 1.4, 0], [0.4 * lean, 2.1, 0.1], [0.3 * lean, 2.7, 0]], 12);
  K.tube(trunk, (t) => 0.26 - t * 0.18, 8);
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; K.tube([[0, 0.3, 0], [Math.cos(a) * 0.3, 0.08, Math.sin(a) * 0.3], [Math.cos(a) * 0.5, -0.05, Math.sin(a) * 0.5]], (t) => 0.12 - t * 0.08, 5); }
  const tips = [[1.3, 1.4, 0.3, 4, 0.85], [-0.9, 1.8, 0.3, 6, 0.8], [1.1, 2.3, -0.5, 8, 0.75], [-0.4, 2.2, -0.7, 7, 0.7], [0.2, 2.0, 0.9, 7, 0.6], [0.3, 2.85, 0, 12, 0.95]];
  for (const [tx, ty, tz, i, r] of tips) {
    const a = trunk[i], b = [tx * lean, ty, tz];
    wood(K, 0x5a4040); K.tube(curve([a, [(a[0] + b[0]) / 2, a[1] + 0.05, (a[2] + b[2]) / 2], b], 5), (t) => 0.1 - t * 0.07, 5);
    pad(K, b[0], b[1] + 0.1, b[2], r, cols);
    if (cols === PLUM && !QUALITY.low && s > 0.5) for (let k = 0; k < 10; k++) { const an = k * 2.4, d = r * (0.4 + (k % 3) * 0.25); flower(K, b[0] + Math.cos(an) * d, b[1] + 0.45 - d * 0.25, b[2] + Math.sin(an) * d * 0.8, 0.08, 0xffd0e8, [Math.cos(an) * 0.5, 1, Math.sin(an) * 0.5]); }
  }
  K.pop();
}
export function bonsai(K, x, y, z, s = 0.3, cols = PINE) {
  lacq(K, 0x3a4a78); K.box(x, y + 0.07, z, 0.6, 0.14, 0.4, { b: 0.03 });
  K.push(x, y + 0.12, z, K.rnd(-0.4, 0.4)); niwaki(K, s, cols, K.R() < 0.5 ? 1 : -1); K.pop();
}
export function rock(K, x, y, z, r, sy = 0.8, col = C.stoneD) {
  K.mat(K.vary(col, 0.1), 'stone'); K.push(x, y, z, K.R() * 6); K.ball(0, r * sy * 0.4, 0, r, r * sy, r * 0.8, 8, 6, { wob: 0.2, ao: 0.4 }); K.pop();
}

// ---------- incense ----------
/** Bronze censer. Returns the height of its mouth. */
export function censer(D) {
  const { K } = D;
  stone(K, C.stoneD); K.lathe(0, 0, 0, [[0.5, 0, 0.7], [0.5, 0.1], [0.42, 0.16], [0, 0.16]], 8);
  gold(K, C.bronze);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.tube(curve([[Math.cos(a) * 0.3, 0.16, Math.sin(a) * 0.3], [Math.cos(a) * 0.32, 0.3, Math.sin(a) * 0.32], [Math.cos(a) * 0.2, 0.5, Math.sin(a) * 0.2]], 5), 0.05, 6); }
  K.lathe(0, 0.42, 0, [[0, 0, 0.6], [0.22, 0.03], [0.38, 0.16], [0.42, 0.3], [0.36, 0.44], [0.4, 0.48], [0.4, 0.52], [0.33, 0.52], [0.32, 0.44, 0.5]], seg(20));
  gold(K); hoop(K, 0, 0.72, 0, 0.425, 0.025, 24);
  for (const s of [-1, 1]) K.torus(s * 0.46, 0.98, 0, 0.1, 0.025, 10, 5);
  K.mat(0xc080ff, 'plain', X.ember); K.lathe(0, 0.88, 0, [[0.33, 0], [0.15, 0.06], [0, 0.08]], 14);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; K.ball(Math.cos(a) * 0.415, 0.62 + (i % 2) * 0.18, Math.sin(a) * 0.415, 0.035, 0.035, 0.035, 6, 4); }
  // incense sticks
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26, tx = Math.cos(a) * 0.16, tz = Math.sin(a) * 0.16, ty = 1.35 + (i % 2) * 0.12;
    K.mat(0x7a3a50, 'plain'); K.rod([tx * 0.3, 0.9, tz * 0.3], [tx, ty, tz], 0.012, 0.012, 4);
    K.mat(0xff90e0, 'plain', X.ember); K.ball(tx, ty, tz, 0.025, 0.025, 0.025, 6, 4);
  }
  return 1.2;
}

// ---------- guardian statue ----------
let statueGeo = null;
function statueSDF(x, y, z) {
  // a seated guardian hound facing +Z
  const ax = Math.abs(x);
  let d = ell(x, y, z, 0, 0.4, -0.2, 0.34, 0.38, 0.4);
  d = smin(d, ell(x, y, z, 0, 0.82, 0.06, 0.31, 0.4, 0.3), 0.12);
  d = smin(d, ell(ax, y, z, 0.3, 0.3, -0.14, 0.17, 0.27, 0.32), 0.06);
  d = smin(d, cap(ax, y, z, 0.19, 0.85, 0.2, 0.21, 0.1, 0.3, 0.13, 0.1), 0.05);
  d = smin(d, ell(ax, y, z, 0.22, 0.08, 0.38, 0.14, 0.09, 0.16), 0.03);
  for (const o of [-0.045, 0.045]) d = smax(d, -cap(ax, y, z, 0.22 + o, 0.0, 0.55, 0.22 + o, 0.14, 0.46, 0.018), 0.01);
  d = smin(d, ell(ax, y, z, 0.37, 0.08, 0.12, 0.12, 0.08, 0.17), 0.03);
  // broad head with a heavy brow and open jaw
  let h = ell(x, y, z, 0, 1.4, 0.1, 0.36, 0.3, 0.31);
  h = smin(h, ell(ax, y, z, 0.22, 1.3, 0.22, 0.17, 0.16, 0.17), 0.06);
  h = smin(h, ell(x, y, z, 0, 1.33, 0.42, 0.2, 0.11, 0.15), 0.06);
  h = smin(h, ell(x, y, z, 0, 1.41, 0.55, 0.09, 0.06, 0.06), 0.03);
  h = smin(h, ell(x, y, z, 0, 1.18, 0.38, 0.15, 0.07, 0.13), 0.05);
  h = smax(h, -ell(x, y, z, 0, 1.245, 0.5, 0.14, 0.035, 0.14), 0.015);
  h = smin(h, cap(ax, y, z, 0.07, 1.52, 0.4, 0.27, 1.6, 0.3, 0.045, 0.06), 0.03);
  h = smax(h, -ell(ax, y, z, 0.16, 1.47, 0.4, 0.08, 0.05, 0.07), 0.015);
  h = smin(h, cap(ax, y, z, 0.24, 1.58, 0.05, 0.36, 1.82, 0.0, 0.11, 0.04), 0.04);
  for (let i = 0; i < 11; i++) { const a = -0.7 + (i / 10) * (Math.PI + 1.4); h = smin(h, ell(x, y, z, Math.cos(a) * 0.38, 1.38 + Math.sin(a) * 0.33, -0.06, 0.11, 0.11, 0.13), 0.03); }
  for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; h = smin(h, ell(x, y, z, Math.cos(a) * 0.24, 1.4 + Math.sin(a) * 0.22, -0.2, 0.12, 0.12, 0.12), 0.03); }
  d = smin(d, h, 0.06);
  d = smin(d, cap(x, y, z, 0, 0.2, -0.55, 0, 0.7, -0.68, 0.1, 0.14), 0.05);
  d = smin(d, ell(x, y, z, 0, 0.88, -0.62, 0.18, 0.22, 0.16), 0.05);
  return Math.max(d, -y);
}
function copyInto(K, src) {
  const b = K.n;
  for (let i = 0; i < src.n; i++) {
    const j = i * 3; K.c = [src.C[j], src.C[j + 1], src.C[j + 2]];
    K.v(src.P[j], src.P[j + 1], src.P[j + 2], src.N[j], src.N[j + 1], src.N[j + 2], src.P[j] + src.P[j + 2] * 0.5, src.P[j + 1]);
  }
  for (let i = 0; i < src.ni; i += 3) K.tri(b + src.I[i], b + src.I[i + 1], b + src.I[i + 2]);
}

/** The classic gym statue: a stone guardian on a plinth with a plaque. */
export function statue(D, s = 1) {
  const { K } = D;
  if (!statueGeo) {
    statueGeo = new Kit(1); statueGeo.mat(0xffffff);
    sculpt(statueGeo, statueSDF, [-0.65, -0.05, -0.9], [0.65, 1.95, 0.7], QUALITY.low ? 0.065 : 0.04, (x, y, z, ao, ny) => {
      const moss = Math.max(0, ny - 0.5) * (0.5 + 0.5 * Math.sin(x * 9 + z * 7 + y * 5));
      statueGeo.c = [1 - moss * 0.5, 1, 1 - moss * 0.6];
      return (0.3 + 0.8 * ao) * (0.75 + 0.25 * Math.min(1, y));
    });
  }
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, C.stoneD); K.box(0, 0.12, 0, 1.5, 0.24, 1.7, { b: 0.05, ao: 0.3 });
  K.mat(0x7a7488, 'masonry'); K.box(0, 0.6, 0, 1.2, 0.75, 1.4, { b: 0.04, ao: 0.25 });
  stone(K); K.box(0, 1.04, 0, 1.4, 0.16, 1.6, { b: 0.04 });
  lacq(K, C.ink); K.box(0, 0.6, 0.71, 0.8, 0.42, 0.04, { b: 0.01 });
  gold(K); K.push(0, 0.6, 0.73); K.extrude(heartPts(0.13, 20), 0, 0.03, { b: 0.01, back: false }); K.pop();
  for (const e of [-1, 1]) K.box(e * 0.27, 0.6, 0.735, 0.12, 0.03, 0.02, { b: 0 });
  K.push(0, 1.12, 0.05);
  stone(K, 0x8e8898);
  const base = K.c, b0 = K.n; copyInto(K, statueGeo);
  for (let i = b0; i < K.n; i++) for (let c = 0; c < 3; c++) K.C[i * 3 + c] *= base[c];
  K.mat(0xe070ff, 'plain', X.glow); for (const e of [-1, 1]) K.ball(e * 0.16, 1.47, 0.35, 0.055, 0.035, 0.035, 8, 5);
  // scarf
  K.mat(C.crimson, 'cloth', X.cloth); K.push(0, 1.08, 0.08, 0, 0.3); K.lathe(0, -0.07, 0, [[0.29, 0], [0.34, 0.05], [0.33, 0.12], [0.26, 0.16]], 16); K.pop();
  K.extrude([[-0.2, 1.0], [0.2, 1.0], [0, 0.8]], 0.33, 0.375, { b: 0.02 });
  K.phase = K.R();
  K.swayFn = (x, y) => Math.max(0, 1.15 - y) * 0.12;
  K.grid(2, 6, (u, v) => [0.2 + v * 0.35 + (u - 0.5) * 0.16, 1.15 - v * 0.6, -0.05 - v * 0.25 + Math.sin(v * 5) * 0.04], { two: true });
  K.swayFn = null;
  gold(K); K.ball(0, 0.93, 0.41, 0.07, 0.07, 0.06, 8, 6);
  stone(K, 0xc8c0c8); for (const e of [-1, 1]) K.rod([e * 0.09, 1.28, 0.5], [e * 0.09, 1.21, 0.5], 0.025, 0.005, 5);
  K.pop(); K.pop();
  D.halo(0, 2.6 * s, 0.5 * s, 0.45 * s, 0xd070ff, 0.2);
}
