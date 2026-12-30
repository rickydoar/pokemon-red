import { F, PI, TAU, seg, curve, part, gothic, archPts, Q } from './kit.js';
import { flower, leaf } from '../../../town/parts.js';

// Props for the haunted tower.
export const T = {
  stone: 0x9c9aac, pale: 0xc8c6d4, mid: 0x7e7c94, dark: 0x504e68, deep: 0x2a2840, wall: 0x74728c,
  iron: 0x2e2c40, brass: 0xa89068, wax: 0xf4e6cc, cloth: 0x5a3a8a, cloth2: 0x7a4aa8, wood: 0x5a4050,
  candle: 0xffa050, spirit: 0x9050ff, wisp: 0x30d0d8, moon: 0x9ab0ff,
};

const st = (K, c = T.stone) => { K.m(c, F.matte, 'stone'); K.us = 0.35; return K; };
export const stone = st;
export const ashlar = (K, c = T.wall) => { K.m(c, F.ashlar, 'stone'); K.us = 0.3; return K; };
export const iron = (K, c = T.iron) => K.m(c, F.metal);
export const brass = (K) => K.m(T.brass, F.metal);

/** Carved crescent in XY. */
export function crescent(r, n = 14) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = 0.75 + (i / n) * (TAU - 1.5); out.push([Math.cos(a) * r, Math.sin(a) * r]); }
  for (let i = n - 1; i > 0; i--) { const a = 0.75 + (i / n) * (TAU - 1.5), k = Math.sin((i / n) * PI); out.push([Math.cos(a) * r * (1 - 0.55 * k) + r * 0.1 * k, Math.sin(a) * r * (1 - 0.3 * k)]); }
  return out;
}
/** Flame-shaped sigil. */
export function wispPts(r) {
  const out = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, a = t * TAU, s = Math.sin(a), c = Math.cos(a);
    const y = c > 0 ? c * 1.7 : c;
    out.push([s * r * (c > 0 ? 1 - c * 0.55 : 1) + (c > 0 ? c * c * r * 0.35 : 0), y * r]);
  }
  return out.slice(0, 16);
}

// Inscription on the front face of a stone.
function carve(K, y, z, w, kind) {
  K.push(0, y, z, 0, 0, kind === 0 ? 0.6 : 0);
  st(K, T.deep);
  if (kind === 0) K.extrude(crescent(w * 0.2, 10), -0.02, 0.012, { b: 0, back: false });
  else if (kind === 1) K.extrude(wispPts(w * 0.13), -0.02, 0.012, { b: 0, back: false });
  else { K.torus(0, 0, 0, w * 0.17, w * 0.03, 12, 3); K.box(0, 0, 0, w * 0.34, w * 0.05, 0.03, { b: 0 }); }
  K.pop();
  if (Q > 0.5) for (let i = 0; i < 3; i++) K.box(0, y - w * 0.36 - i * w * 0.13, z, w * (0.62 - i * 0.12), w * 0.045, 0.025, { b: 0, skip: 'z' });
}

/** Gravestone templates, about 1.3 wide and 2 tall, facing +Z. */
export function graveGeo(v) {
  return part('spire-grave' + v, (K) => {
    const base = (w, d) => {
      st(K, T.mid); K.box(0, 0.14, 0, w, 0.34, d, { b: 0.05, ao: 0.35, skip: 'y' });
      st(K, T.stone); K.box(0, 0.38, 0, w * 0.84, 0.18, d * 0.78, { b: 0.04, skip: 'y' });
    };
    const n = seg(10, 6);
    if (v === 0) { // classic round-topped stone
      base(1.7, 0.95);
      K.push(0, 0.45, 0);
      st(K, T.pale); K.extrude(archPts(1.25, 1.75, 0.6, n), -0.2, 0.2, { b: 0.06 });
      st(K, T.stone); K.push(0, 0.14, 0); K.extrude(archPts(0.98, 1.46, 0.48, n), 0.18, 0.215, { b: 0.01, back: false }); K.pop();
      carve(K, 1.15, 0.22, 1.0, 2);
      K.pop();
    } else if (v === 1) { // tall pillar stone with a cap
      base(1.4, 1.3);
      st(K, T.pale); K.box(0, 1.45, 0, 0.82, 2.0, 0.72, { b: 0.05, ao: 0.2, skip: 'y' });
      st(K, T.stone); K.box(0, 1.5, 0.36, 0.6, 1.6, 0.03, { b: 0, skip: 'z' });
      st(K, T.mid); K.box(0, 2.5, 0, 1.02, 0.16, 0.92, { b: 0.04 });
      st(K, T.pale); K.lathe(0, 2.58, 0, [[0.62, 0], [0.5, 0.12], [0.12, 0.5], [0, 0.55]], 4, { a0: PI / 4, crease: 0.95 });
      carve(K, 1.95, 0.38, 0.75, 1);
    } else if (v === 2) { // pointed gothic slab
      base(1.7, 0.95);
      K.push(0, 0.45, 0);
      st(K, T.pale); K.extrude(gothic(1.3, 2.1, 0.9, 5), -0.2, 0.2, { b: 0.06 });
      st(K, T.stone); K.push(0, 0.15, 0); K.extrude(gothic(1.0, 1.75, 0.75, 5), 0.18, 0.215, { b: 0.01, back: false }); K.pop();
      for (const s of [-1, 1]) { st(K, T.mid); K.box(s * 0.68, 0.6, 0, 0.2, 1.2, 0.5, { b: 0.03 }); K.lathe(s * 0.68, 1.2, 0, [[0.16, 0], [0, 0.4]], 4, { a0: PI / 4 }); }
      carve(K, 1.2, 0.22, 1.0, 0);
      K.pop();
    } else if (v === 3) { // obelisk
      base(1.3, 1.3);
      st(K, T.stone); K.box(0, 0.85, 0, 0.95, 0.8, 0.95, { b: 0.05, ao: 0.2 });
      st(K, T.mid); K.box(0, 1.3, 0, 1.05, 0.14, 1.05, { b: 0.03 });
      st(K, T.pale); K.lathe(0, 1.36, 0, [[0.5, 0, 0.85], [0.32, 1.9], [0, 2.4, 1.1]], 4, { a0: PI / 4, crease: 0.95 });
      carve(K, 1.0, 0.48, 0.6, 2);
    } else if (v === 4) { // stacked memorial
      base(1.4, 1.4);
      const o = { a0: PI / 4, crease: 0.95 };
      st(K, T.stone); K.box(0, 0.8, 0, 0.9, 0.7, 0.9, { b: 0.06 });
      st(K, T.pale); K.ball(0, 1.45, 0, 0.48, 0.38, 0.48, seg(12, 8), 8);
      st(K, T.mid); K.lathe(0, 1.75, 0, [[0.3, 0], [0.85, 0.12], [0.85, 0.2], [0.3, 0.5], [0, 0.55]], 4, o);
      st(K, T.pale); K.ball(0, 2.4, 0, 0.22, 0.26, 0.22, 8, 6); K.lathe(0, 2.6, 0, [[0.14, 0], [0, 0.4]], 8);
      carve(K, 0.92, 0.46, 0.6, 1);
    } else { // broken, leaning slab
      base(1.7, 0.95);
      K.push(0, 0.42, 0, 0, 0.05, 0.1);
      st(K, T.pale); K.extrude([[-0.62, 0], [0.62, 0], [0.62, 0.9], [0.35, 1.05], [0.2, 0.95], [-0.05, 1.45], [-0.3, 1.6], [-0.5, 1.5], [-0.62, 1.25]], -0.2, 0.2, { b: 0.05, smooth: 0.95 });
      carve(K, 0.85, 0.21, 0.9, 2);
      K.pop();
      st(K, T.stone); K.push(0.75, 0.12, 0.75, 0.7, -1.45); K.extrude([[-0.4, 0], [0.4, 0], [0.3, 0.4], [0, 0.6], [-0.3, 0.45]], -0.15, 0.15, { b: 0.04 }); K.pop();
    }
  });
}

// ---------------------------------------------------------------- candles
/** One candle standing on y. */
export function candle(B, x, y, z, h, r = 0.07, col = T.candle) {
  const K = B.K;
  K.m(K.vary(T.wax, 0.05), F.wax); K.phase = 0.2;
  const n = r > 0.12 ? 10 : 6;
  K.lathe(x, y, z, [[r * 1.05, 0, 0.6], [r, h * 0.7, 0.9], [r * 0.95, h, 1.25], [r * 0.5, h * 0.97, 1.3], [0, h * 0.96, 1.2]], n, { crease: 0.3 });
  if (r > 0.1 && Q > 0.5) for (let i = 0; i < 3; i++) { const a = K.R() * TAU, l = h * K.rnd(0.2, 0.5); K.ball(x + Math.cos(a) * r, y + h - l * 0.5, z + Math.sin(a) * r, r * 0.25, l * 0.5, r * 0.25, 5, 4); }
  K.phase = 0;
  B.flame(x, y + h, z, Math.max(0.22, r * 3), col);
}

/** A huddle of candles in a pool of wax. */
export function candles(B, x, y, z, s = 1, n = 5, { glow = 1, col = T.candle } = {}) {
  const K = B.K;
  K.m(T.wax, F.wax); K.phase = 0; K.lathe(x, y, z, [[0.55 * s, 0, 0.7], [0.45 * s, 0.05 * s, 0.8], [0, 0.07 * s, 0.8]], 9);
  const m = Math.max(2, Math.round(n * Math.min(1, 0.4 + Q * 0.6)));
  for (let i = 0; i < m; i++) {
    const a = i * 2.4 + K.R(), d = i ? (0.22 + 0.05 * i) * s : 0;
    candle(B, x + Math.cos(a) * d, y, z + Math.sin(a) * d, (i ? K.rnd(0.25, 0.7) : 0.95) * s, (i ? K.rnd(0.07, 0.11) : 0.14) * s, col);
  }
  if (glow) {
    B.light(x, y + 0.6 * s, z, 6 * s, col, 1.8 * glow);
    B.halo(x, y + 0.9 * s, z, 2.2 * s, col, 0.22 * glow, { mode: 1 });
  }
}

/** Wrought-iron floor candelabrum. */
export function candelabrum(B, x, y, z, s = 1, col = T.candle) {
  B.push(x, y, z, 0, 0, 0, s);
  const K = B.K;
  iron(K);
  K.lathe(0, 0, 0, [[0.5, 0, 0.7], [0.5, 0.08], [0.3, 0.2], [0.12, 0.45], [0.07, 0.8], [0.12, 1.0], [0.06, 1.15], [0.06, 2.6], [0.13, 2.7], [0.06, 2.8], [0.06, 3.1]], 8);
  const cup = (cx, cy, cz) => {
    brass(K); K.lathe(cx, cy, cz, [[0.04, -0.1], [0.2, 0], [0.22, 0.05], [0.1, 0.04]], 8);
    candle(B, cx, cy + 0.03, cz, 0.5, 0.09, col);
  };
  for (const sd of [-1, 1]) for (const [w, h] of [[0.55, 2.95], [1.05, 2.65]]) {
    iron(K); K.tube(curve([[0, 2.3, 0], [sd * w * 0.5, 2.2, 0], [sd * w, 2.35, 0], [sd * w, h - 0.08, 0]], 6), 0.04, 5);
    cup(sd * w, h, 0);
  }
  cup(0, 3.2, 0);
  B.light(0, 2.0, 0.5, 8 * s, col, 2);
  B.halo(0, 3.5, 0, 3.4 * s, col, 0.25, { mode: 1 });
  B.pop();
}

/** Stone lantern with a spirit flame. */
export function lantern(B, x, y, z, s = 1, col = T.spirit) {
  B.push(x, y, z, 0, 0, 0, s);
  const K = B.K, o = { crease: 0.95 };
  st(K, T.mid); K.lathe(0, 0, 0, [[0.75, 0, 0.7], [0.75, 0.25], [0.5, 0.45], [0.28, 0.55]], 6, o);
  st(K, T.stone); K.lathe(0, 0.5, 0, [[0.26, 0, 0.8], [0.22, 1.2]], 6, o);
  st(K, T.mid); K.lathe(0, 1.6, 0, [[0.22, 0, 0.7], [0.65, 0.3], [0.65, 0.42], [0, 0.42]], 6, o);
  st(K, T.stone); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; if (i % 3 === 1) continue; K.box(Math.cos(a) * 0.42, 2.4, Math.sin(a) * 0.42, 0.13, 0.8, 0.13, { b: 0 }); }
  st(K, T.dark); K.lathe(0, 2.78, 0, [[0.4, 0, 0.6], [1.05, 0.02], [1.1, 0.14], [0.6, 0.32], [0.2, 0.7], [0, 0.75]], 6, o);
  st(K, T.pale); K.ball(0, 3.62, 0, 0.16, 0.2, 0.16, 8, 6);
  K.e(col, 1.6, F.pulse); K.ball(0, 2.12, 0, 0.25, 0.1, 0.25, 8, 4);
  B.flame(0, 2.08, 0, 0.75 * s, col, { wild: 1 });
  B.light(0, 1.8, 0, 8 * s, col, 1.5);
  B.halo(0, 2.4, 0, 3 * s, col, 0.4, { mode: 1 });
  B.pop();
}

/** Brazier of spirit fire on a carved pedestal. */
export function brazier(B, x, y, z, s = 1, col = T.spirit) {
  B.push(x, y, z, 0, 0, 0, s);
  const K = B.K, o = { crease: 0.9 };
  st(K, T.dark); K.lathe(0, 0, 0, [[0.9, 0, 0.7], [0.9, 0.3], [0.7, 0.45]], 8, o);
  st(K, T.stone); K.lathe(0, 0.45, 0, [[0.55, 0, 0.8], [0.38, 0.9], [0.5, 1.6], [0.7, 1.8]], 8, o);
  iron(K); K.lathe(0, 2.2, 0, [[0.4, 0, 0.7], [0.8, 0.2], [1.05, 0.55], [1.1, 0.7], [0.95, 0.7], [0.8, 0.5, 0.5]], seg(14, 10));
  brass(K); K.lathe(0, 2.2, 0, [[1.06, 0.52], [1.15, 0.58], [1.15, 0.72], [1.05, 0.74]], seg(14, 10));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; iron(K); K.tube(curve([[Math.cos(a), 2.85, Math.sin(a)], [Math.cos(a) * 1.3, 3.3, Math.sin(a) * 1.3], [Math.cos(a) * 1.05, 3.8, Math.sin(a) * 1.05]], 5), (t) => 0.08 - t * 0.06, 5); }
  K.e(col, 1.8, F.pulse); K.lathe(0, 2.2, 0, [[0.9, 0.55], [0.5, 0.7], [0, 0.75]], 10);
  B.flame(0, 2.75, 0, 2.0 * s, col, { wild: 1, k: 0.75 });
  B.light(0, 2.5, 0, 11 * s, col, 1.8);
  B.halo(0, 3.6, 0, 4.5 * s, col, 0.3, { mode: 1, push: 1.5 });
  for (let i = 0; i < 10 * Q; i++) B.mote(K.rnd(-0.6, 0.6), 3.2, K.rnd(-0.6, 0.6), 0.07, col, 2.5, { rise: 5 * s, sp: 0.3, drift: 0.8 });
  B.pop();
}

/** Offering vase of pale flowers. */
export function offering(K, x, y, z, s = 1) {
  K.push(x, y, z, K.R() * 6, 0, 0, s);
  K.m(0x6a6a9a, F.gloss); K.lathe(0, 0, 0, [[0.1, 0, 0.7], [0.14, 0.15], [0.1, 0.35], [0.14, 0.42], [0, 0.4, 0.4]], 8);
  for (let i = 0; i < 4; i++) leaf(K, 0, 0.4, 0, i * 1.6, 0.4, 0.14, 0.9, 0.7, 0x4a7a78, 0.01);
  const cols = [0xf4f0ff, 0xc8a8ff, 0xfff0c0];
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, d = i ? 0.18 : 0, fy = 0.85 - d * 0.6;
    K.m(0x3a6a60); K.rod([0, 0.4, 0], [Math.cos(a) * d, fy, Math.sin(a) * d], 0.015, 0.015, 3, { top: false });
    flower(K, Math.cos(a) * d, fy, Math.sin(a) * d, 0.13, cols[i % 3], [Math.cos(a) * d * 4, 1, Math.sin(a) * d * 4], 7);
  }
  K.pop();
}

/** Clustered gothic pier. */
export function pier(K, x, z, r, h) {
  K.push(x, 0, z);
  st(K, T.dark); K.lathe(0, 0, 0, [[r * 1.5, 0, 0.7], [r * 1.5, 0.8], [r * 1.3, 1.0], [r * 1.3, 1.6], [r * 1.05, 1.9]], 8, { crease: 0.9, a0: PI / 8 });
  st(K, T.mid); K.lathe(0, 1.9, 0, [[r, 0, 0.8], [r, h - 3]], 8, { crease: 0.9, a0: PI / 8 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; st(K, T.stone); K.cyl(Math.cos(a) * r * 0.95, 1.9, Math.sin(a) * r * 0.95, r * 0.3, r * 0.3, h - 3, 6, { top: false, k0: 0.8 }); }
  for (const y of [h * 0.35, h * 0.68]) { st(K, T.pale); K.lathe(0, y, 0, [[r * 1.2, 0], [r * 1.32, 0.12], [r * 1.32, 0.3], [r * 1.2, 0.42]], 8, { crease: 0.9, a0: PI / 8 }); }
  st(K, T.pale); K.lathe(0, h - 1.2, 0, [[r * 1.1, 0, 0.8], [r * 1.6, 0.8], [r * 1.6, 1.2], [0, 1.2]], 8, { crease: 0.9, a0: PI / 8 });
  K.pop();
}

/** Tattered hanging banner in XY, top at y. */
export function drape(K, x, y, z, w, h, col = T.cloth, seed = 0) {
  const ph = K.R();
  const rag = (u) => 1 - 0.22 * Math.abs(Math.sin(u * 9 + seed)) * (0.5 + 0.5 * Math.sin(u * 23 + seed * 3)) - 0.12 * (1 - Math.abs(u - 0.5) * 2);
  K.m(col, F.cloth, 'cloth'); K.phase = ph; K.us = 0.5;
  K.swayFn = (px, py) => ((y - py) / h) ** 1.5 * 0.28;
  K.grid(10, 8, (u, v) => [x + (u - 0.5) * w, y - v * h * rag(u), z + Math.sin(u * 12 + seed) * 0.08 * v, 1 - v * 0.35 + 0.1 * Math.sin(u * 12 + seed)], { two: true, su: w, sv: h });
  K.m(T.brass, F.cloth, 'cloth');
  for (const s of [0.08, 0.92]) K.grid(1, 8, (u, v) => { const uu = s + (u - 0.5) * 0.05; return [x + (uu - 0.5) * w, y - v * h * rag(uu) * 0.97, z + 0.03 + Math.sin(uu * 12 + seed) * 0.08 * v, 0.9 - v * 0.3]; });
  // sigil
  const cy = y - h * 0.36, pts = crescent(w * 0.26, 12);
  K.push(x, cy, z + 0.1, 0, 0, 0.7);
  K.swayFn = () => 0.36 ** 1.5 * 0.28;
  K.m(0xd8c8f0, F.cloth); K.extrude(pts, 0, 0.02, { b: 0, back: false });
  K.pop();
  K.swayFn = null; K.phase = 0;
  iron(K); K.rod([x - w * 0.6, y, z], [x + w * 0.6, y, z], 0.07, 0.07, 6);
  brass(K); for (const s of [-1, 1]) K.ball(x + s * w * 0.62, y, z, 0.14, 0.14, 0.14, 6, 4);
}

/** Iron railing between two points on the floor. */
export function railing(K, a, b, h = 1.5) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(len / (Q < 0.6 ? 0.8 : 0.5)));
  iron(K);
  for (const y of [0.3, h - 0.3]) K.beam([a[0], y, a[1]], [b[0], y, b[1]], 0.07, 0.08, { b: 0 });
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, post = i % 6 === 0 || i === n;
    const hh = post ? h + 0.4 : h + (i % 2) * 0.15;
    K.cyl(x, 0, z, post ? 0.1 : 0.035, post ? 0.08 : 0.035, hh, post ? 6 : 4, { top: false });
    K.lathe(x, hh, z, post ? [[0.08, 0], [0.18, 0.12], [0, 0.5]] : [[0.03, 0], [0.08, 0.08], [0, 0.3]], 4);
  }
}

/** Hooded mourner statue holding a lantern, about 4 tall. */
export function mournerGeo() {
  return part('spire-mourner', (K) => {
    st(K, T.dark); K.box(0, 0.5, 0, 2.0, 1.0, 2.0, { b: 0.08, ao: 0.3, skip: 'y' });
    st(K, T.mid); K.box(0, 1.1, 0, 2.2, 0.22, 2.2, { b: 0.05 });
    K.push(0, 1.2, 0);
    st(K, T.pale);
    // robe with folds
    const prof = [[0.85, 0], [0.78, 0.3], [0.62, 1.2], [0.52, 2.0], [0.55, 2.5], [0.5, 2.8], [0.25, 3.05]];
    const rad = (v) => { const y = v * 3.05; for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); } return 0.25; };
    K.grid(seg(28, 16), 12, (u, v) => { const a = u * TAU, r = rad(v) * (1 + 0.09 * (1 - v) * Math.sin(a * 9)); return [Math.cos(a) * r, v * 3.05, Math.sin(a) * r * 0.85, 0.7 + 0.3 * v + 0.06 * Math.sin(a * 9)]; }, { flip: true, su: 4, sv: 3 });
    // mantle
    st(K, T.stone); K.grid(seg(20, 12), 5, (u, v) => { const a = u * TAU, r = 0.3 + 0.42 * Math.sin(v * 1.6) + 0.03 * Math.sin(a * 7); return [Math.cos(a) * r, 3.1 - v * (0.9 + 0.3 * Math.max(0, -Math.sin(a))), Math.sin(a) * r * 0.9, 1 - v * 0.2]; }, { su: 3, sv: 1 });
    // hood, bowed
    K.push(0, 3.25, 0.08, 0, 0.3);
    st(K, T.stone); K.ball(0, 0.1, -0.05, 0.42, 0.5, 0.46, 12, 8);
    K.lathe(0, 0.35, -0.15, [[0.3, 0], [0.12, 0.3], [0, 0.42]], 8);
    K.m(0x15121f); K.ball(0, 0.02, 0.27, 0.26, 0.32, 0.18, 10, 6);
    K.e(T.spirit, 2.2, F.pulse); for (const s of [-1, 1]) K.ball(s * 0.1, 0.05, 0.44, 0.045, 0.03, 0.02, 6, 4);
    K.pop();
    // arms
    for (const s of [-1, 1]) { st(K, T.pale); K.tube(curve([[s * 0.5, 2.7, 0], [s * 0.62, 2.1, 0.2], [s * 0.2, 2.05, 0.75]], 6), (t) => 0.17 + t * 0.06, 8, { cap: true }); }
    st(K, T.pale); K.ball(0, 2.08, 0.85, 0.2, 0.14, 0.16, 8, 6);
    st(K, T.pale); K.ball(0, 2.08, 0.85, 0.2, 0.14, 0.16, 8, 6);
    iron(K); K.rod([0, 2.1, 0.9], [0, 2.15, 1.15], 0.05, 0.05, 5); K.lathe(0, 2.05, 1.2, [[0.08, 0], [0.3, 0.12], [0.32, 0.18], [0, 0.16]], 8);
    K.pop();
  });
}
