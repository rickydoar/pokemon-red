import { mix, mul, archPts, curve, sag } from '../../../../../hd/town/kit.js';
import { flower, tuft } from '../../../../../hd/town/parts.js';
import { TFX } from './mat.js';
import { LOW, seg, Q } from './core.js';

// Headstones, offerings and memorial furniture. Every builder works in the current frame of `C.cur`.

export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const WARM = 0xffa050, GOLD = 0xd8a850, BRONZE = 0x6a5a48, IRON = 0x3a3648, WAX = 0xf4ead8;
export const BLOOMS = [[0xfff6f0, 0xf4e8ff, 0xffe070], [0xffd860, 0xfff0a0, 0xffffff], [0xc0a0ff, 0xf0e8ff, 0xe0b0ff], [0xff9ab8, 0xfff0f4, 0xffc0d0]];
export const WILTED = [0x8a6a80, 0x9a7a70, 0x6a5a78];

const stone = (K, c, v = 0.08) => K.mat(K.vary(c, v, 0.03), 'stone');
const metal = (K, c = BRONZE) => K.mat(c, 'plain', TFX.gloss);

// ---------------- small offerings ----------------
export function candle(C, x, y, z, h = 0.22, r = 0.045, o = {}) {
  const K = C.cur;
  K.mat(o.wax || WAX, 'plain', TFX.flat);
  K.lathe(x, y, z, [[r * 1.5, 0, 0.7], [r * 1.05, 0.03, 0.8], [r, h, 1.1], [0, h - 0.01, 1.1]], LOW ? 5 : 6);
  if (!o.out) C.flame(x, y + h, z, r * 1.25 + 0.012, o.col);
}
export function candles(C, x, y, z, n = 3, o = {}) {
  const K = C.cur, s = o.s || 1;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + K.R(), d = i ? 0.11 * s * (1 + i * 0.15) : 0;
    candle(C, x + Math.cos(a) * d, y, z + Math.sin(a) * d, (i ? K.rnd(0.1, 0.24) : 0.32) * s, 0.045 * s, o);
  }
  if (o.halo !== 0 && !o.out) C.halo(x, y + 0.35 * s, z, 0.9 * s, o.col || C.o.flame || WARM, o.halo ?? 0.28, 1);
  if (o.power) C.light(x, y + 0.7, z, o.col || C.o.flame || WARM, o.power, o.reach || 4.5);
}

/** Chrysanthemum: a dome of petals. */
export function mum(K, x, y, z, r, col) {
  K.mat(K.vary(col, 0.06), 'plain', TFX.leaf);
  K.ball(x, y, z, r, r * 0.75, r, LOW ? 5 : 7, LOW ? 3 : 4, { ao: 0.45, wob: 0.15 });
  if (!LOW) flower(K, x, y + r * 0.55, z + r * 0.2, r * 1.05, col, [0, 1, 0.4], 7);
}

export function bouquet(C, x, y, z, s = 1, cols = BLOOMS[0], o = {}) {
  const K = C.cur, dead = o.dead;
  K.mat(o.vase || 0x8a8aa0, 'stone');
  K.lathe(x, y, z, [[0.07 * s, 0], [0.08 * s, 0.24 * s], [0.1 * s, 0.28 * s], [0.07 * s, 0.28 * s, 0.5]], 6);
  const n = LOW ? 3 : 5;
  K.mat(dead ? 0x5a5048 : 0x3e7a58, 'leaf', TFX.leaf);
  K.ball(x, y + 0.36 * s, z, 0.15 * s, 0.12 * s, 0.15 * s, 6, 4, { ao: 0.5 });
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = i ? 0.12 * s : 0;
    mum(K, x + Math.cos(a) * d, y + (i ? 0.4 : 0.52) * s - (dead ? 0.06 * s : 0), z + Math.sin(a) * d, 0.085 * s, dead ? K.pick(WILTED) : cols[i % cols.length]);
  }
}

export function censer(C, x, y, z, s = 1, o = {}) {
  const K = C.cur;
  metal(K, o.col || BRONZE);
  K.lathe(x, y, z, [[0.1 * s, 0, 0.7], [0.08 * s, 0.05 * s], [0.17 * s, 0.12 * s], [0.19 * s, 0.2 * s], [0.16 * s, 0.2 * s, 0.6]], seg(10, 6));
  K.mat(0xb8b0b0, 'soil'); K.lathe(x, y + 0.18 * s, z, [[0.165 * s, 0], [0, 0.01]], 8);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1, tx = x + Math.cos(a) * 0.07 * s, tz = z + Math.sin(a) * 0.07 * s, ty = y + 0.48 * s;
    K.mat(0x8a4a3a); K.rod([x + Math.cos(a) * 0.02, y + 0.18 * s, z + Math.sin(a) * 0.02], [tx, ty, tz], 0.012, 0.01, 3, { top: false });
    K.mat(0xff6030, 'plain', TFX.glow); K.box(tx, ty, tz, 0.025, 0.03, 0.025, { b: 0 });
  }
  if (o.smoke !== false) C.incense(x, y + 0.5 * s, z, { ...o, col: undefined });
}

export function offering(C, x, y, z) {
  const K = C.cur, k = Math.floor(K.R() * 5);
  if (k === 0) { // berries on a dish
    K.mat(0xe8e4f0, 'plain', TFX.gloss); K.lathe(x, y, z, [[0.08, 0], [0.16, 0.04], [0.15, 0.05], [0, 0.03]], 8);
    const c = K.pick([0x4a70e0, 0xe85a70, 0xffa040, 0x9a60d0]);
    K.mat(c, 'plain', TFX.gloss);
    for (let i = 0; i < 4; i++) K.ball(x + (i < 3 ? Math.cos(i * 2.1) * 0.06 : 0), y + (i < 3 ? 0.09 : 0.17), z + (i < 3 ? Math.sin(i * 2.1) * 0.06 : 0), 0.06, 0.06, 0.06, 6, 4);
  } else if (k === 1) { // rice cakes
    K.mat(0xc8a878, 'wood'); K.box(x, y + 0.05, z, 0.24, 0.1, 0.24, { b: 0 });
    K.mat(0xfff8f0); K.ball(x, y + 0.15, z, 0.11, 0.06, 0.11, 8, 4); K.ball(x, y + 0.23, z, 0.08, 0.05, 0.08, 8, 4);
    K.mat(0xff9030); K.ball(x, y + 0.3, z, 0.04, 0.035, 0.04, 6, 3);
  } else if (k === 2) { // an old Poké Ball
    miniBall(K, x, y + 0.1, z, 0.1, K.R() * 6);
  } else if (k === 3) { // cup of tea
    K.mat(0x7aa8a0, 'plain', TFX.gloss); K.lathe(x, y, z, [[0.05, 0], [0.07, 0.12], [0.06, 0.12, 0.6]], 7);
    K.mat(0x90a050, 'plain', TFX.gloss); K.lathe(x, y + 0.1, z, [[0.062, 0], [0, 0]], 7);
  } else { // folded paper crane
    K.push(x, y, z, K.R() * 6); K.mat(K.pick([0xff8aa0, 0x8ac0ff, 0xffe080, 0xf0f0ff]), 'plain', TFX.leaf);
    const f = (p) => { K.face(p, [0, 1, 0.3]); K.face(p, [0, -1, -0.3], 0.7); };
    f([[0, 0.04, 0.08], [0.16, 0.14, -0.02], [0, 0.06, -0.06]]); f([[0, 0.04, 0.08], [-0.16, 0.14, -0.02], [0, 0.06, -0.06]]);
    f([[0.02, 0.03, 0], [0, 0.16, 0.14], [-0.02, 0.03, 0.05]]); f([[0.02, 0.03, 0], [0, 0.13, -0.15], [-0.02, 0.03, -0.04]]);
    K.pop();
  }
}

export function miniBall(K, x, y, z, r, ry = 0, top = 0xc84a48) {
  K.push(x, y, z, ry, 0.2);
  const half = (s) => { const p = []; for (let i = 0; i <= 3; i++) { const a = (i / 3) * HP; p.push([i === 3 ? 0 : Math.cos(a) * r, s * Math.sin(a) * r]); } return s < 0 ? p.reverse() : p; };
  K.mat(top, 'plain', TFX.gloss); K.lathe(0, 0, 0, half(1), 8, { crease: 0 });
  K.mat(0xe8e4e0, 'plain', TFX.gloss); K.lathe(0, 0, 0, half(-1), 8, { crease: 0 });
  K.mat(0x2a2834); K.lathe(0, 0, 0, [[r * 1.02, -r * 0.1], [r * 1.02, r * 0.1]], 8);
  K.mat(0xffffff); K.box(0, 0, r, r * 0.4, r * 0.4, r * 0.15, { b: 0 });
  K.pop();
}

/** Carved inscription: a column of short strokes on the +Z face. */
function carve(K, x, y, z, h, col, fx = 0, w = 0.1) {
  K.mat(col, 'plain', fx); if (fx) K.phase = K.R();
  const n = Math.max(2, Math.round(h / 0.13));
  for (let i = 0; i < n; i++) {
    const yy = y - (i + 0.5) * (h / n), ww = w * K.rnd(0.6, 1.1);
    K.face([[x - ww / 2, yy - 0.018, z], [x + ww / 2, yy - 0.018, z], [x + ww / 2, yy + 0.018, z], [x - ww / 2, yy + 0.018, z]], [0, 0, 1]);
    if (!LOW && i % 2 === 0) K.face([[x - 0.016, yy - 0.05, z], [x + 0.016, yy - 0.05, z], [x + 0.016, yy + 0.05, z], [x - 0.016, yy + 0.05, z]], [0, 0, 1]);
  }
  K.phase = 0;
}
/** Carved Poké Ball roundel. */
export function roundel(K, x, y, z, r, col, fx = 0) {
  K.mat(col, 'plain', fx);
  const n = LOW ? 6 : 10, half = (s) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [x + Math.cos(a) * r, y + s * (Math.sin(a) * r * 0.9 + r * 0.1)]; });
  K.extrude(half(1), z, z + 0.02, { b: 0, back: false });
  K.col(mul(col, 0.7)); K.extrude(half(-1), z, z + 0.02, { b: 0, back: false });
  K.mat(fx ? col : mul(col, 1.3), 'plain', fx); K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r * 0.3, r * 0.3, 0.035, 8, { b: 0 }); K.pop();
}

/** Carved crescent and star. */
export function crescent(K, x, y, z, r, col, fx = 0) {
  K.mat(col, 'plain', fx);
  const n = 12, pts = [];
  for (let i = 0; i <= n; i++) { const a = 0.9 + (i / n) * (TAU - 1.8); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  for (let i = n - 1; i > 0; i--) { const a = 0.9 + (i / n) * (TAU - 1.8); pts.push([x + r * 0.42 + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.8]); }
  K.extrude(pts, z, z + 0.025, { b: 0, back: false });
  const st = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = i % 2 ? r * 0.12 : r * 0.38; st.push([x + r * 0.55 + Math.cos(a) * q, y + Math.sin(a) * q]); }
  K.extrude(st, z, z + 0.025, { b: 0, back: false });
}

function moss(K, x, y, z, r, col = 0x4e6a62) {
  K.mat(K.vary(col, 0.15), 'leaf'); K.ball(x, y, z, r, r * 0.35, r * 0.8, 6, 3, { wob: 0.25, ao: 0.4 });
}

// ---------------- headstones ----------------
// Each stands at the origin facing +Z, about 1 m wide. Returns its height.
const STONES = {
  // classic tiered pillar
  pillar(K, c, o) {
    const h = K.rnd(1.0, 1.35);
    stone(K, mul(c, 0.85)); K.box(0, 0.12, 0, 0.95, 0.24, 0.8, { ao: 0.3, b: 0.03 });
    stone(K, mul(c, 0.95)); K.box(0, 0.36, -0.05, 0.7, 0.26, 0.58, { ao: 0.15, b: 0.03 });
    stone(K, c); K.box(0, 0.49 + h / 2, -0.08, 0.44, h, 0.42, { ao: 0.25, b: 0.035 });
    K.push(0, 0.49 + h, -0.08, Math.PI / 4); K.lathe(0, 0, 0, [[0.31, 0], [0, 0.12]], 4, { crease: 2 }); K.pop();
    carve(K, 0, 0.49 + h - 0.15, 0.135, h - 0.35, o.ink, o.rune, 0.13);
    return 0.6 + h;
  },
  // round-topped slab
  slab(K, c, o) {
    const h = K.rnd(0.95, 1.3), w = K.rnd(0.7, 0.85);
    stone(K, mul(c, 0.85)); K.box(0, 0.1, 0, w + 0.25, 0.2, 0.6, { ao: 0.3, b: 0.03 });
    stone(K, c); K.push(0, 0.18, -0.05); K.extrude(archPts(w, h, w * 0.45, LOW ? 5 : 8), -0.13, 0.13, { b: 0.04 });
    K.col(mul(c, 0.78)); K.extrude(archPts(w - 0.18, h - 0.25, w * 0.36, 6).map(([a, b]) => [a, b + 0.14]), 0.12, 0.14, { b: 0, back: false });
    roundel(K, 0, h - w * 0.42, 0.14, 0.13, o.ink, o.rune);
    K.mat(o.ink, 'plain', o.rune || 0);
    for (let i = 0; i < 3; i++) { const ww = (w - 0.36) * (i === 2 ? 0.6 : 1), yy = h - w * 0.42 - 0.26 - i * 0.11; K.face([[-ww / 2, yy, 0.145], [ww / 2, yy, 0.145], [ww / 2, yy + 0.035, 0.145], [-ww / 2, yy + 0.035, 0.145]], [0, 0, 1]); }
    K.pop();
    return h + 0.2;
  },
  // five-element pagoda
  gorinto(K, c, o) {
    const s = K.rnd(0.9, 1.15); K.push(0, 0, 0, 0, 0, 0, s);
    stone(K, mul(c, 0.85)); K.box(0, 0.1, 0, 0.85, 0.2, 0.85, { ao: 0.3 });
    stone(K, c); K.box(0, 0.42, 0, 0.56, 0.44, 0.56, { ao: 0.2, b: 0.04 });
    K.ball(0, 0.84, 0, 0.3, 0.24, 0.3, seg(10, 7), 6);
    K.push(0, 1.04, 0, Math.PI / 4); K.lathe(0, 0, 0, [[0.2, 0, 0.7], [0.44, 0.1], [0.44, 0.15], [0.16, 0.36]], 4, { crease: 2 }); K.pop();
    K.lathe(0, 1.38, 0, [[0.12, 0], [0.2, 0.06], [0.2, 0.14], [0.1, 0.2]], 8);
    K.lathe(0, 1.56, 0, [[0.08, 0], [0.13, 0.1], [0.08, 0.22], [0, 0.32]], 8, { crease: 0 });
    carve(K, 0, 0.58, 0.285, 0.3, o.ink, o.rune, 0.12);
    K.pop(); return 1.88 * s;
  },
  // obelisk
  obelisk(K, c, o) {
    const h = K.rnd(1.3, 1.7);
    stone(K, mul(c, 0.85)); K.box(0, 0.15, 0, 0.8, 0.3, 0.8, { ao: 0.3 });
    stone(K, c); K.box(0, 0.5, 0, 0.56, 0.4, 0.56, { ao: 0.15 });
    K.push(0, 0.7, 0, Math.PI / 4); K.lathe(0, 0, 0, [[0.3, 0, 0.85], [0.2, h], [0, h + 0.3, 1.1]], 4, { crease: 2 }); K.pop();
    roundel(K, 0, 0.5, 0.28, 0.12, o.ink, o.rune);
    return 1.0 + h;
  },
  // wide family stone with a little roof
  roofed(K, c, o) {
    const h = K.rnd(0.8, 1.0);
    stone(K, mul(c, 0.85)); K.box(0, 0.12, 0, 1.15, 0.24, 0.7, { ao: 0.3 });
    stone(K, c); K.box(0, 0.24 + h / 2, -0.05, 0.86, h, 0.36, { ao: 0.25, b: 0.04 });
    stone(K, mul(c, 0.9));
    K.extrude([[-0.62, 0], [0.62, 0], [0.66, 0.1], [0.3, 0.2], [0, 0.36], [-0.3, 0.2], [-0.66, 0.1]].map(([a, b]) => [a, b + 0.24 + h]), -0.36, 0.26, { b: 0.03, smooth: 0.3 });
    for (const x of [-0.2, 0, 0.2]) carve(K, x, 0.24 + h - 0.12, 0.135, h - 0.3, o.ink, o.rune, 0.09);
    return h + 0.6;
  },
  // guardian statue with a bib
  jizo(K, c, o) {
    stone(K, mul(c, 0.85)); K.cyl(0, 0, 0, 0.4, 0.36, 0.25, 8, { k0: 0.7 });
    stone(K, c); K.lathe(0, 0.25, 0, [[0.27, 0, 0.75], [0.26, 0.3], [0.22, 0.6], [0.14, 0.72]], seg(10, 7), { crease: 0 });
    K.ball(0, 1.12, 0.01, 0.21, 0.22, 0.2, seg(10, 7), 7);
    for (const s of [-1, 1]) K.ball(s * 0.2, 1.2, 0, 0.05, 0.1, 0.05, 5, 3);
    K.ball(0, 0.68, 0.22, 0.07, 0.1, 0.06, 6, 4);
    K.mat(o.bib || 0xc04858, 'cloth'); K.lathe(0, 0.7, 0, [[0.29, 0], [0.25, 0.16], [0.17, 0.27]], seg(10, 7), { a0: -0.3, arc: Math.PI + 0.6 });
    K.mat(0x3a3448); for (const s of [-1, 1]) K.box(s * 0.08, 1.12, 0.2, 0.07, 0.018, 0.02, { b: 0 });
    return 1.35;
  },
  // natural boulder
  boulder(K, c, o) {
    const h = K.rnd(0.55, 0.8);
    stone(K, c, 0.12); K.ball(0, h * 0.8, 0, 0.48, h, 0.3, seg(9, 7), 6, { wob: 0.14, ao: 0.4 });
    K.col(mul(c, 1.12)); K.extrude(archPts(0.4, h * 1.1, 0.15, 5).map(([a, b]) => [a, b + 0.2]), 0.2, 0.3, { b: 0.02, back: false });
    carve(K, 0, h * 1.1 + 0.1, 0.305, h * 0.8, o.ink, o.rune, 0.12);
    return h * 1.8;
  },
  // broken slab
  broken(K, c, o) {
    const w = 0.75;
    stone(K, mul(c, 0.85)); K.box(0, 0.1, 0, 1.0, 0.2, 0.6, { ao: 0.3 });
    stone(K, c); K.extrude([[-w / 2, 0.18], [w / 2, 0.18], [w / 2, 0.75], [0.15, 0.9], [0.05, 0.82], [-0.15, 1.15], [-w / 2, 1.05]], -0.13, 0.13, { b: 0.03, smooth: 0.3 });
    carve(K, -0.1, 0.8, 0.135, 0.45, o.ink, o.rune, 0.12);
    K.push(0.25, 0.1, 0.5, 0.5, -HP + 0.1); K.extrude([[-0.3, -0.2], [0.3, -0.25], [0.25, 0.15], [0, 0.3], [-0.28, 0.12]], -0.1, 0.1, { b: 0.03 }); K.pop();
    return 1.15;
  },
  // pointed gothic marker
  spire(K, c, o) {
    const h = K.rnd(1.2, 1.6), w = 0.7;
    stone(K, mul(c, 0.85)); K.box(0, 0.12, 0, 0.95, 0.24, 0.6, { ao: 0.3 });
    stone(K, c); K.extrude([[-w / 2, 0.2], [w / 2, 0.2], [w / 2, h], [w * 0.3, h + 0.3], [0, h + 0.55], [-w * 0.3, h + 0.3], [-w / 2, h]], -0.14, 0.14, { b: 0.04, smooth: 0.5 });
    K.col(mul(c, 0.7)); K.extrude([[-0.22, 0.4], [0.22, 0.4], [0.22, h - 0.05], [0, h + 0.3], [-0.22, h - 0.05]], 0.13, 0.15, { b: 0, back: false });
    roundel(K, 0, h - 0.05, 0.15, 0.12, o.ink, o.rune);
    carve(K, 0, h - 0.3, 0.155, h - 0.8, o.ink, o.rune, 0.14);
    return h + 0.55;
  },
  // chest tomb
  chest(K, c, o) {
    stone(K, mul(c, 0.85)); K.box(0, 0.08, 0.1, 1.05, 0.16, 1.5, { ao: 0.3 });
    stone(K, c); K.box(0, 0.45, 0.1, 0.85, 0.6, 1.3, { ao: 0.25, b: 0.04 });
    stone(K, mul(c, 1.1)); K.box(0, 0.8, 0.1, 1.0, 0.12, 1.45, { b: 0.04 });
    K.push(0, 0.86, 0.1, 0, -HP); roundel(K, 0, 0.2, 0, 0.22, o.ink, o.rune); carve(K, 0, -0.12, 0.005, 0.4, o.ink, o.rune, 0.3); K.pop();
    return 0.9;
  },
};

/** Wooden memorial slats behind a grave. */
function sotoba(K, x, z, n = 3) {
  for (let i = 0; i < n; i++) {
    const h = K.rnd(1.5, 2.0), xx = x + (i - (n - 1) / 2) * 0.17;
    K.push(xx, 0, z, 0, -0.06, K.rnd(-0.06, 0.06));
    K.mat(K.vary(0xc8b090, 0.12), 'wood');
    K.extrude([[-0.06, 0], [0.06, 0], [0.06, h - 0.4], [0.035, h - 0.36], [0.06, h - 0.3], [0.035, h - 0.25], [0.06, h - 0.2], [0, h], [-0.06, h - 0.2], [-0.035, h - 0.25], [-0.06, h - 0.3], [-0.035, h - 0.36], [-0.06, h - 0.4]], -0.012, 0.012, { b: 0 });
    carve(K, 0, h - 0.5, 0.016, 0.7, 0x3a3040, 0, 0.06);
    K.pop();
  }
}

/** One dressed grave plot. st: { kinds, cols, tilt, care, moss, rune, runeCol, flame, dead } */
export function grave(C, st, kind = C.pick(st.kinds)) {
  const K = C.cur, c = C.pick(st.cols), rune = st.rune && C.chance(st.rune) ? TFX.rune : 0;
  const o = { ink: rune ? st.runeCol : mul(c, 0.38), rune, bib: st.bib };
  const t = st.tilt || 0, chest = kind === 'chest';
  K.push(0, -0.02, chest ? -0.15 : -0.3, K.rnd(-1, 1) * t, K.rnd(-1, 0.6) * t, K.rnd(-1, 1) * t);
  const h = STONES[kind](K, c, o);
  if (st.moss && C.chance(st.moss)) { moss(K, K.rnd(-0.3, 0.3), 0.22, 0.25, 0.2, st.mossCol); if (h < 1.6 && !LOW) moss(K, 0.1, h - 0.08, -0.05, 0.16, st.mossCol); }
  K.pop();
  if (rune) C.halo(0, 0.9, 0, 1.0, st.runeCol, 0.12);
  if (st.sotoba && !chest && C.chance(st.sotoba)) sotoba(K, K.rnd(-0.2, 0.2), -0.78, 2 + Math.floor(K.R() * 2));
  if (chest || kind === 'broken') { if (C.chance(st.care)) candle(C, -0.35, 0, 0.75, 0.2, 0.05, { col: st.flame }); return h; }
  const care = st.care;
  if (C.chance(care)) {
    const cols = C.pick(st.blooms || BLOOMS);
    bouquet(C, -0.36, 0, 0.35, 1.1, cols, { dead: st.dead });
    if (C.chance(0.6) && !LOW) bouquet(C, 0.36, 0, 0.35, 1.1, cols, { dead: st.dead });
  }
  if (C.chance(care * 0.8)) offering(C, K.rnd(-0.1, 0.1), 0, 0.5);
  if (C.chance(st.candle ?? 0.5)) candles(C, K.pick([-0.15, 0.15]), 0, 0.68, LOW ? 1 : 2, { col: st.flame, halo: 0.22 });
  if (C.chance(st.incense ?? 0.15)) censer(C, 0, 0, 0.3, 0.8, { n: 5, rise: 1.5 });
  return h;
}

/** Stone lantern. */
export function toro(C, s = 1, o = {}) {
  const K = C.cur, c = o.stone || 0xa8a4b8, col = o.col || C.o.flame || WARM;
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, mul(c, 0.9));
  K.lathe(0, 0, 0, [[0.36, 0, 0.7], [0.34, 0.14], [0.16, 0.26], [0.13, 0.9], [0.3, 1.0], [0.32, 1.1], [0, 1.1]], 6, { crease: 0.5 });
  for (let i = 0; i < 4; i++) { const a = i * HP + Math.PI / 4; K.box(Math.cos(a) * 0.22, 1.28, Math.sin(a) * 0.22, 0.09, 0.36, 0.09, { b: 0 }); }
  K.mat(col, 'plain', TFX.glow);
  K.box(0, 1.27, 0, 0.24, 0.28, 0.24, { b: 0 });
  stone(K, c);
  K.lathe(0, 1.45, 0, [[0.2, 0, 0.6], [0.5, 0.04], [0.52, 0.1], [0.3, 0.18], [0.1, 0.36], [0.12, 0.42], [0.06, 0.5], [0, 0.58]], 6, { crease: 0.5 });
  K.pop();
  C.halo(0, 1.28 * s, 0, 1.5 * s, col, 0.4, 1); if (o.power !== 0) C.light(0, 1.4 * s, 0, col, o.power ?? 1.6, o.reach ?? 6.5);
}

/** Paper floor lantern. */
export function andon(C, s = 1, col = 0xffb060, o = {}) {
  const K = C.cur; K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(0x3e2c34, 'wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.2, 0.5, b * 0.2, 0.05, 1.0, 0.05, { b: 0 });
  K.box(0, 0.3, 0, 0.46, 0.05, 0.46, { b: 0 }); K.box(0, 0.98, 0, 0.48, 0.05, 0.48, { b: 0 });
  K.mat(col, 'plain', TFX.paper); K.box(0, 0.64, 0, 0.38, 0.62, 0.38, { b: 0 });
  K.pop();
  C.halo(0, 0.65 * s, 0, 1.6 * s, col, 0.35, 1);
  if (o.power !== 0) C.light(0, 1.0 * s, 0, col, o.power ?? 1.5, o.reach ?? 6);
}

/** Iron candelabrum. */
export function candelabra(C, h = 1.5, o = {}) {
  const K = C.cur, col = o.col || C.o.flame || WARM;
  metal(K, o.metal || 0x4a4058);
  K.lathe(0, 0, 0, [[0.28, 0], [0.22, 0.08], [0.06, 0.2], [0.04, h * 0.5], [0.08, h * 0.55], [0.04, h * 0.6], [0.04, h]], 8);
  for (const s of [-1, 1]) K.tube(curve([[0, h - 0.3, 0], [s * 0.25, h - 0.35, 0], [s * 0.38, h - 0.12, 0]], 5), 0.025, 4);
  for (const [x, y] of [[-0.38, h - 0.12], [0, h], [0.38, h - 0.12]]) {
    metal(K, o.metal || 0x4a4058); K.lathe(x, y, 0, [[0.03, 0], [0.1, 0.05], [0, 0.05]], 6);
    candle(C, x, y + 0.05, 0, 0.28, 0.045, { col });
  }
  C.halo(0, h + 0.3, 0, 1.5, col, 0.35, 1); if (o.power !== 0) C.light(0, h + 0.4, 0, col, o.power ?? 1.7, o.reach ?? 6.5);
}

/** Large bronze incense burner on legs. */
export function burner(C, s = 1, o = {}) {
  const K = C.cur; K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, o.stone || 0x8a8498); K.cyl(0, 0, 0, 0.75, 0.7, 0.2, 8, { k0: 0.7 });
  metal(K, o.col || 0x5e6a68);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; K.tube(curve([[Math.cos(a) * 0.45, 0.2, Math.sin(a) * 0.45], [Math.cos(a) * 0.5, 0.4, Math.sin(a) * 0.5], [Math.cos(a) * 0.35, 0.6, Math.sin(a) * 0.35]], 4), 0.07, 5); }
  K.lathe(0, 0.5, 0, [[0, 0, 0.6], [0.4, 0.05], [0.58, 0.25], [0.6, 0.45], [0.66, 0.5], [0.55, 0.5, 0.6]], seg(14, 8));
  metal(K, GOLD); K.lathe(0, 0.78, 0, [[0.6, 0], [0.615, 0.08]], seg(14, 8));
  K.mat(0xa8a0a8, 'soil'); K.lathe(0, 0.96, 0, [[0.56, 0], [0, 0.03]], 10);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, d = 0.1 + (i % 3) * 0.12, x = Math.cos(a) * d, z = Math.sin(a) * d, h = K.rnd(0.3, 0.5);
    K.mat(0x7a5a48); K.rod([x, 0.96, z], [x * 1.2, 0.96 + h, z * 1.2], 0.015, 0.012, 3, { top: false });
    K.mat(0xff6030, 'plain', TFX.glow); K.box(x * 1.2, 0.96 + h, z * 1.2, 0.03, 0.04, 0.03, { b: 0 });
  }
  K.pop();
  C.incense(0, 1.4 * s, 0, { n: 12, s: 0.35 * s, rise: 3.2, a: 0.3, sway: 0.6 });
  C.halo(0, 1.3 * s, 0, 1.0, 0xff7040, 0.25, 1);
}

/** Tall vase of lilies and chrysanthemums. */
export function vase(C, s = 1, cols = BLOOMS[0], o = {}) {
  const K = C.cur; K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(o.col || 0x5a6aa8, 'plain', TFX.gloss);
  K.lathe(0, 0, 0, [[0.16, 0, 0.7], [0.26, 0.25], [0.24, 0.45], [0.12, 0.65], [0.17, 0.78], [0.13, 0.78, 0.5]], seg(12, 8), { crease: 0.3 });
  K.mat(0x3e7a58, 'leaf', TFX.leaf); tuft(K, 0, 0.95, 0, 0.32, 0.26, 0.32, Math.round(12 * Math.max(0.5, Q)));
  const n = LOW ? 5 : 9;
  for (let i = 0; i < n; i++) { const a = i * 2.4, e = 0.2 + (i / n) * 1.2; mum(K, Math.cos(a) * Math.cos(e) * 0.32, 0.95 + Math.sin(e) * 0.28, Math.sin(a) * Math.cos(e) * 0.32, 0.11, cols[i % cols.length]); }
  K.pop();
}

/** Scattered petals on the floor. */
export function petals(C, x, z, r, n, cols = [0xfff0f4, 0xe8d0ff]) {
  const K = C.F;
  for (let i = 0, m = Math.round(n * Q); i < m; i++) {
    const a = C.r(0, TAU), d = Math.sqrt(C.R()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, b = C.r(0, TAU), s = C.r(0.04, 0.08);
    K.mat(C.pick(cols), 'plain', TFX.leaf);
    const cx = Math.cos(b) * s, cz = Math.sin(b) * s;
    K.face([[px - cx, 0.015, pz - cz], [px - cz * 0.6, 0.02, pz + cx * 0.6], [px + cx, 0.015, pz + cz], [px + cz * 0.6, 0.02, pz - cx * 0.6]], [0, 1, 0]);
  }
}

export function rubble(C, x, z, r, n, col = 0x7a7490, s = 0.15) {
  const K = C.F;
  for (let i = 0, m = Math.max(1, Math.round(n * Q)); i < m; i++) {
    const a = C.r(0, TAU), d = Math.sqrt(C.R()) * r, q = s * C.r(0.4, 1.2);
    stone(K, col, 0.15); K.rbox(x + Math.cos(a) * d, q * 0.25, z + Math.sin(a) * d, q * 1.3, q * 0.7, q, C.r(-0.3, 0.3), C.r(0, 3), C.r(-0.3, 0.3), { b: q > 0.2 ? 0.03 : 0 });
  }
}

/** Hanging cloth in the XY plane from y=0 downward, with folds and an optional ragged hem. */
export function drape(K, w, h, col, o = {}) {
  const nu = o.nu ?? Math.max(4, Math.round(w * (LOW ? 3 : 6))), nv = o.nv ?? (LOW ? 3 : 6), folds = o.folds ?? Math.max(2, w * 2.2), amp = o.amp ?? 0.06;
  const rag = Array.from({ length: nu + 1 }, () => (o.rag ? K.R() * o.rag : 0));
  const ph = K.R(); K.phase = ph;
  K.mat(col, 'cloth', TFX.cloth);
  K.swayFn = (x, y) => Math.pow(Math.max(0, -y / h), 1.3) * (o.sway ?? 0.08);
  const f = (u, v) => {
    const i = Math.round(u * nu), len = h * (o.shape ? o.shape(u) : 1) - rag[i];
    const fold = Math.sin(u * folds * TAU + ph * 6);
    return [(u - 0.5) * w * (o.taper ? 1 - o.taper * v : 1), -v * len, fold * amp * (0.5 + v * 0.7) + (o.bulge || 0) * Math.sin(v * Math.PI), 0.82 + 0.2 * fold - v * 0.1];
  };
  K.grid(nu, nv, f, { two: true, su: w, sv: h });
  if (o.band) {
    K.mat(o.band, 'cloth', TFX.cloth);
    for (const s of [1, -1]) K.grid(nu, 1, (u, v) => { const p = f(u, 0.86 + v * 0.05); p[2] += s * 0.015; return p; }, { flip: s < 0 });
  }
  K.swayFn = null; K.phase = 0;
}

/** Sacred rope with paper streamers between two points. */
export function shimenawa(K, a, b, drop = 0.4, n = 4) {
  const pts = sag(a, b, drop, 12);
  K.mat(0xd8c088, 'rope'); K.tube(pts, (t) => 0.05 + 0.07 * Math.sin(t * Math.PI), 6);
  const ry = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const p = pts[Math.round(((i + 0.5) / n) * 12)];
    K.push(p[0], p[1] - 0.08, p[2], ry); K.mat(0xf8f4ff, 'plain', TFX.flat); K.phase = K.R();
    K.swayFn = (x, y) => -y * 0.12;
    for (let k = 0; k < 4; k++) { const o = k % 2 ? 0.06 : -0.06, y = -k * 0.14; const q = [[o - 0.07, y, 0], [o + 0.07, y - 0.03, 0.02], [o + 0.07, y - 0.17, 0], [o - 0.07, y - 0.14, 0.02]]; K.face(q, [0, 0, 1]); K.face(q, [0, 0, -1]); }
    K.swayFn = null; K.pop();
  }
}

/** Flat carpet runner along local Z. */
export function runner(K, w, len, col, edge = GOLD, y = 0.012) {
  K.mat(col, 'cloth');
  const n = Math.max(1, Math.ceil(len / 3));
  K.grid(1, n, (u, v) => [(u - 0.5) * w, y, (v - 0.5) * len], { flip: true, su: w, sv: len });
  K.mat(edge, 'cloth');
  const strip = (x0, z0, x1, z1) => K.face([[x0, y + 0.006, z0], [x1, y + 0.006, z0], [x1, y + 0.006, z1], [x0, y + 0.006, z1]], [0, 1, 0]);
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.18); strip(x - 0.05, -len / 2, x + 0.05, len / 2); const x2 = s * (w / 2 - 0.34); strip(x2 - 0.02, -len / 2, x2 + 0.02, len / 2); }
  K.mat(mix(col, edge, 0.45), 'cloth');
  for (let z = -len / 2 + 1; z < len / 2 - 0.5; z += 2) K.face([[0, y + 0.006, z - 0.4], [0.3, y + 0.006, z], [0, y + 0.006, z + 0.4], [-0.3, y + 0.006, z]], [0, 1, 0]);
}

/** Cushioned mourners' bench along X, facing +Z. */
export function pew(K, w = 2.6, col = 0x6a4a50, cloth = 0x6a4a90) {
  K.mat(col, 'wood');
  K.box(0, 0.42, 0, w, 0.08, 0.55, { b: 0.02 });
  for (const s of [-1, 1]) { K.push(s * (w / 2), 0, 0, HP); K.extrude([[-0.32, 0], [0.32, 0], [0.32, 1.0], [0.22, 1.08], [0.12, 0.7], [-0.25, 0.68], [-0.32, 0.6]].map(([a, b]) => [a, b]), -0.05, 0.05, { b: 0.02 }); K.pop(); }
  K.rbox(0, 0.78, -0.27, w, 0.5, 0.06, -0.12, 0, 0, { b: 0.02 });
  K.mat(cloth, 'cloth'); K.box(0, 0.5, 0.02, w - 0.15, 0.1, 0.46, { b: 0.04 });
}

export { stone, metal };
