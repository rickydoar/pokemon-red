import { mul, archPts, circlePts, curve } from '../../../../../hd/town/kit.js';
import { surf, boulder as rawBoulder, column as rawColumn, loft, ngon, seg, archRing, Q } from '../../../../../hd/arenas/rock/geo.js';
import { K2 } from './mats.js';

// Carved pieces of the old League: pillars, braziers, crests, statues and ruins.

export const PAL = {
  stone: 0xc4b6a2, stoneL: 0xdccfba, stoneD: 0x8e8478, slate: 0x5a5870, slateD: 0x3a3a50,
  gold: 0xe8b04a, bronze: 0xa8703c, iron: 0x403e50,
  red: 0xb42c38, indigo: 0x3c3c9c, violet: 0x6a3c9c, teal: 0x23808a,
  rock: 0xa08c7c, rockW: 0xb49878, rockD: 0x7c7a90, basalt: 0x5e5266, ember: 0xff7a28,
};
const PI = Math.PI, TAU = PI * 2, OCT = { a0: PI / 8, crease: 0.95 };
// the rock kit's templates reach about 1.6 times their nominal radius
export const boulder = (K, x, y, z, r, h, col, o = {}) => rawBoulder(K, x, y, z, r * 0.68, h, col, r < 0.4 ? { ...o, lo: true } : o);
export const column = (K, x, y, z, r, h, col, o) => rawColumn(K, x, y, z, r * 0.66, h, col, o);
export const stone = (K, c = PAL.stone) => surf(K, K.vary(c, 0.05), K2.cut);
export const metal = (K, c = PAL.gold) => surf(K, c, K2.metal);
export const glow = (K, c, k = 1) => { surf(K, c, K2.glow); K.k = k; return K; };
export const chan = (K, ch, t = 0, c = 0xffb040) => { surf(K, c, K2.chan, ch); K.phase = t; return K; };

/** Crest of the old League: a sun ring around a four-pointed star, in XY facing +Z. */
export function crest(K, x, y, z, r, o = {}) {
  K.push(x, y, z);
  const d = r * 0.16, n = o.rays ?? 12;
  surf(K, o.back ?? PAL.slateD, K2.cut); K.extrude(circlePts(r * 1.02, 20), -d, d * 0.4, { b: d * 0.3, back: !!o.both });
  metal(K, o.rim ?? PAL.gold);
  const ring = (R0, R1, z1, m = 24) => {
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU, b = ((i + 1) / m) * TAU, P = (t, q, zz) => [Math.cos(t) * q, Math.sin(t) * q, zz];
      K.face([P(a, R0, z1), P(b, R0, z1), P(b, R1, z1), P(a, R1, z1)], [0, 0, 1], 1);
      K.face([P(a, R1, 0), P(b, R1, 0), P(b, R1, z1), P(a, R1, z1)], [Math.cos(a), Math.sin(a), 0.3], 0.8);
    }
  };
  ring(r * 0.8, r * 1.02, d);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, w = (PI / n) * 0.7, L = r * (i % 2 ? 1.3 : 1.5);
    const A = [Math.cos(a - w) * r, Math.sin(a - w) * r, 0], B = [Math.cos(a + w) * r, Math.sin(a + w) * r, 0], T = [Math.cos(a) * L, Math.sin(a) * L, 0], M = [Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, d];
    K.face([A, T, M], [-Math.sin(a) * 0.5, Math.cos(a) * 0.5, 1], 1.05); K.face([B, T, M], [Math.sin(a) * 0.5, -Math.cos(a) * 0.5, 1], 0.85);
    if (o.both) K.face([A, B, T], [0, 0, -1], 0.8);
  }
  if (o.ch !== undefined) chan(K, o.ch, 0.2, o.core ?? 0xffb040); else if (o.glow) glow(K, o.core ?? 0xffc060, o.glow); else metal(K, o.core ?? PAL.gold);
  star(K, r * 0.68, r * 0.2, d * 0.4, d * 1.6);
  K.pop();
}
/** Faceted four-point star in XY. */
export function star(K, R, r, z0, z1, n = 4) {
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU + PI / 2, b = ((i + 1) / (n * 2)) * TAU + PI / 2, ra = i % 2 ? r : R, rb = i % 2 ? R : r, m = (a + b) / 2;
    K.face([[Math.cos(a) * ra, Math.sin(a) * ra, z0], [Math.cos(b) * rb, Math.sin(b) * rb, z0], [0, 0, z1]], [Math.cos(m) * 0.6, Math.sin(m) * 0.6, 1], i % 2 ? 0.85 : 1.1);
  }
}

/** Carved octagonal pillar. o.broken snaps the shaft; o.top leaves a flat capital. */
export function pillar(K, x, z, r, h, o = {}) {
  const col = o.col ?? PAL.stone, trim = o.trim ?? PAL.stoneL, base = o.base ?? PAL.slate;
  K.push(x, o.y ?? 0, z, o.ry ?? 0);
  const b = r * 0.1;
  surf(K, base); K.box(0, r * 0.3, 0, r * 2.7, r * 0.9, r * 2.7, { b, ao: 0.3, skip: 'y' });
  surf(K, trim); K.lathe(0, r * 0.75, 0, [[r * 1.3, 0, 0.85], [r * 1.3, r * 0.25], [r * 1.08, r * 0.45]], 8, OCT);
  const y0 = r * 1.15, y1 = o.broken ? h : h - r * 1.1, drums = Math.max(1, Math.round((y1 - y0) / (r * 2.6))), dh = (y1 - y0) / drums;
  for (let i = 0; i < drums; i++) {
    const ra = r * (1 - 0.1 * (i / drums)), rb = r * (1 - 0.1 * ((i + 1) / drums));
    stone(K, col);
    if (o.broken && i === drums - 1) {
      const ol = ngon(8, PI / 8), jag = ol.map(() => K.rnd(-0.5, 0.5) * r);
      const top = ol.map(([u, v], j) => [u * rb, y0 + i * dh + dh * 0.7 + jag[j], v * rb]);
      for (let j = 0; j < 8; j++) {
        const k = (j + 1) % 8, A = [ol[j][0] * ra, y0 + i * dh, ol[j][1] * ra], B = [ol[k][0] * ra, y0 + i * dh, ol[k][1] * ra];
        K.face([A, B, top[k], top[j]], [ol[j][0] + ol[k][0], 0, ol[j][1] + ol[k][1]], 0.95);
        K.face([top[j], top[k], [0, y0 + i * dh + dh * 0.6, 0]], [0, 1, 0], 1.1);
      }
      continue;
    }
    K.lathe(0, y0 + i * dh, 0, [[ra * 0.95, 0, i ? 0.85 : 0.75], [ra, b, i ? 0.95 : 0.82], [rb, dh - b], [rb * 0.95, dh]], 8, OCT);
    // carved chevrons on alternate faces
    if (Q > 0.5 && dh > r * 1.6) {
      surf(K, mul(col, 0.72));
      for (let j = 0; j < 8; j += 2) {
        const a = (j / 8) * TAU + PI / 4 + (i % 2) * PI / 4, f = ((ra + rb) / 2) * 0.93;
        K.push(Math.cos(a) * f, y0 + (i + 0.5) * dh, Math.sin(a) * f, PI / 2 - a);
        const s = r * 0.26;
        K.face([[0, s * 1.5, 0.015], [s * 0.7, 0, 0.015], [0, -s * 1.5, 0.015], [-s * 0.7, 0, 0.015]], [0, 0, 1]);
        K.pop();
      }
    }
  }
  if (o.gold !== false) {
    metal(K);
    K.lathe(0, y0 + r * 0.1, 0, [[r, 0], [r * 1.09, r * 0.05], [r * 1.09, r * 0.3], [r, r * 0.35]], 8, OCT);
    if (!o.broken) K.lathe(0, y1 - r * 0.5, 0, [[r * 0.9, 0], [r * 1.01, r * 0.05], [r * 1.01, r * 0.3], [r * 0.9, r * 0.35]], 8, OCT);
  }
  if (!o.broken) {
    surf(K, trim); K.lathe(0, y1, 0, [[r * 0.9, 0, 0.8], [r * 1.35, r * 0.5], [r * 1.35, r * 0.6]], 8, OCT);
    surf(K, base); K.box(0, h - r * 0.25, 0, r * 2.8, r * 0.5, r * 2.8, { b });
    if (o.finial) { metal(K); K.lathe(0, h, 0, [[r * 0.8, 0], [r * 0.5, r * 0.3], [r * 0.7, r * 0.7], [0, r * 1.8]], 8, OCT); }
  }
  K.pop();
}

/** A fallen drum of a pillar. */
export function drum(K, x, z, r, len, ry, col = PAL.stone) {
  K.push(x, r * 0.85, z, ry, 0, PI / 2);
  stone(K, col); K.lathe(0, -len / 2, 0, [[0, 0, 0.9], [r * 0.93, 0], [r, r * 0.1], [r, len - r * 0.1], [r * 0.93, len], [0, len, 0.9]], 8, OCT);
  K.pop();
}

/** Brazier on a carved pedestal. Returns the flame point. */
function brazierBowl(K, x, y, z, s = 1, h = 1.2) {
  K.push(x, y, z, 0.39, 0, 0, s);
  const o = { crease: 0.9 };
  surf(K, PAL.slate); K.lathe(0, -0.1, 0, [[0.58, 0, 0.7], [0.58, 0.28], [0.5, 0.34], [0.34, 0.36]], 8, o);
  surf(K, PAL.stone); K.lathe(0, 0, 0, [[0.34, 0.24, 0.8], [0.25, Math.max(0.32, h * 0.55)], [0.3, h - 0.08], [0.38, h - 0.04], [0.38, h]], 8, o);
  if (h > 0.8) { metal(K); K.lathe(0, 0, 0, [[0.26, h * 0.55], [0.31, h * 0.55 + 0.03], [0.31, h * 0.55 + 0.1], [0.26, h * 0.55 + 0.13]], 8, o); }
  bowl(K, 0, h, 0, 1);
  const w = K.world(0, h + 0.34, 0); K.pop();
  return w;
}
export function bowl(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  const sg = seg(14, 10);
  metal(K, PAL.iron); K.lathe(0, 0, 0, [[0.2, -0.02, 0.7], [0.42, 0.06], [0.6, 0.2], [0.68, 0.36], [0.6, 0.38], [0.5, 0.26, 0.6]], sg);
  metal(K); K.lathe(0, 0, 0, [[0.65, 0.3], [0.72, 0.33], [0.72, 0.4], [0.64, 0.41]], sg);
  for (let i = 0; i < 6; i++) { const a = i * 1.0472; K.rod([Math.cos(a) * 0.66, 0.36, Math.sin(a) * 0.66], [Math.cos(a) * 0.76, 0.64, Math.sin(a) * 0.76], 0.05, 0.015, 5); }
  surf(K, PAL.ember, K2.lava); K.lathe(0, 0, 0, [[0.56, 0.28], [0.35, 0.4], [0, 0.44]], sg);
  K.pop();
}

/** Lit brazier with collider. */
export function brazier(W, x, z, s = 0.85, h = 1.2, o = {}) {
  W.piece(x, z, () => { const f = brazierBowl(W.K, x, o.y ?? 0, z, s, h); W.fire(f.x, f.y, f.z, s, o); });
  if (o.solid !== false) W.solid(x, z, 0.6 * s + 0.1);
}

/** Standing banner on a pole. */
export function standard(W, x, z, ry, h = 4.6, col = PAL.indigo, style = 0, w = 1.3) {
  const K = W.K;
  W.piece(x, z, () => {
    K.push(x, 0, z, ry);
    surf(K, PAL.slate); K.lathe(0, -0.1, 0, [[0.42, 0, 0.7], [0.42, 0.35], [0.3, 0.45], [0.22, 0.7], [0, 0.7]], 8, OCT);
    metal(K, PAL.bronze); K.rod([0, 0.5, 0], [0, h + 0.3, 0], 0.07, 0.055, 6);
    metal(K); K.rod([-w * 0.62, h, 0.1], [w * 0.62, h, 0.1], 0.045, 0.045, 6);
    for (const s of [-1, 1]) K.ball(s * w * 0.64, h, 0.1, 0.09, 0.09, 0.09, 6, 4);
    K.lathe(0, h + 0.25, 0, [[0.06, 0], [0.14, 0.12], [0, 0.55]], 6, OCT);
    const p = K.world(0, h, 0.12); K.pop();
    W.banner(p.x, p.y, p.z, ry, w, h * 0.6, col, style);
  });
  W.solid(x, z, 0.4);
}

/** Banner hung on a wall or pillar face. */
export function hang(W, x, y, z, ry, w, h, col = PAL.indigo, style = 0, K = W.K) {
  W.banner(x, y, z, ry, w, h, col, style);
  K.pushM(K.M.clone().invert()); K.push(x, y, z, ry); metal(K);
  K.rod([-w * 0.6, 0, 0], [w * 0.6, 0, 0], 0.05, 0.05, 6);
  for (const s of [-1, 1]) { K.ball(s * w * 0.62, 0, 0, 0.1, 0.1, 0.1, 6, 4); K.rod([s * w * 0.4, 0, 0], [s * w * 0.4, 0, -0.5], 0.04, 0.04, 4); }
  K.pop(); K.pop();
}

/** Segment of dressed wall, front face on local z = 0 facing +Z. */
export function wallSeg(K, len, h, o = {}) {
  const col = o.col ?? PAL.stone, d = o.d ?? 1.1, L = len + 0.25;
  surf(K, mul(col, 0.92), K2.brick); K.box(0, h / 2 - 0.2, -d / 2, L, h + 0.4, d, { b: 0, ao: 0.4, skip: 'yz' });
  surf(K, o.base ?? PAL.slate); K.box(0, 0.3, 0.05, L, 0.9, 0.4, { b: 0.05, ao: 0.3, skip: 'yz' });
  surf(K, PAL.stoneL); K.box(0, 0.8, 0.08, L, 0.14, 0.44, { b: 0.03, skip: 'z' });
  if (o.ruin) {
    // ragged top
    let x = -len / 2;
    while (x < len / 2 - 0.2) { const w = Math.min(K.rnd(0.7, 1.3), len / 2 - x), hh = K.rnd(0.2, 0.9); if (K.R() < 0.7) { stone(K, col); K.box(x + w / 2, h + hh / 2 - 0.05, -d / 2, w - 0.04, hh, d * 0.9, { b: 0.06, skip: 'y' }); } x += w; }
    return;
  }
  surf(K, PAL.indigo); K.box(0, h - 0.75, 0.03, L, 0.5, 0.1, { b: 0, skip: 'z' });
  metal(K); K.box(0, h - 1.03, 0.06, L, 0.08, 0.12, { b: 0, skip: 'z' }); K.box(0, h - 0.47, 0.06, L, 0.08, 0.12, { b: 0, skip: 'z' });
  const n = Math.max(1, Math.round(len / 0.9));
  for (let i = 0; i < n; i++) { const x = -len / 2 + ((i + 0.5) / n) * len; K.face([[x, h - 0.58, 0.09], [x + 0.17, h - 0.75, 0.09], [x, h - 0.92, 0.09], [x - 0.17, h - 0.75, 0.09]], [0, 0, 1]); }
  surf(K, PAL.stoneL); K.box(0, h - 0.2, -d / 2 + 0.15, L, 0.4, d + 0.3, { b: 0.06, skip: 'z' });
  surf(K, mul(col, 0.7), K2.brick); K.box(0, h + 0.05, -d / 2, L, 0.14, d - 0.1, { b: 0, skip: 'zy' });
}

/** Arched niche on a wall face. */
export function niche(K, w, h, o = {}) {
  surf(K, o.back ?? 0x3e3a52); K.extrude(archPts(w, h), -0.02, 0.04, { b: 0, back: false });
  const r = w / 2, sy = h - r;
  archRing(K, 0, sy, 0.15, r, 0.32, 0.3, { n: 7, col: PAL.stoneL, key: PAL.gold });
  for (const s of [-1, 1]) { surf(K, PAL.stoneL); K.box(s * (r + 0.16), sy / 2, 0.15, 0.32, sy, 0.3, { b: 0.04, ao: 0.3 }); }
}

/** Panel of carved marks in XY. */
export function glyphs(K, x, y, z, w, h, col = PAL.stone, lit = 0) {
  surf(K, col, K2.glyph, lit);
  const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => K.rawUV(K.v(x + (i * w) / 2, y + (j * h) / 2, z, 0, 0, 1), ((i + 1) / 2) * w, ((j + 1) / 2) * h));
  K.quad(...ids);
}

/** Standing stone slab with an arched top. */
export function stele(K, w, h, d = 0.4, o = {}) {
  surf(K, PAL.slate); K.box(0, 0.15, 0, w + 0.5, 0.5, d + 0.5, { b: 0.06, ao: 0.3, skip: 'y' });
  K.push(0, 0.35, 0);
  stone(K, o.col ?? PAL.stone); K.extrude(archPts(w, h, w * 0.35), -d / 2, d / 2, { b: 0.07 });
  glyphs(K, 0, h * 0.42, d / 2 + 0.012, w * 0.74, h * 0.6, mul(o.col ?? PAL.stone, 0.9), o.lit ?? 0);
  metal(K); K.push(0, h * 0.84, d / 2); star(K, w * 0.16, w * 0.05, 0, 0.06); K.pop();
  K.pop();
}

/** Guardian statue: a winged drake on a plinth, facing +Z. */
export function guardian(K, s = 1, o = {}) {
  const c = o.col ?? PAL.stoneL, c2 = mul(c, 0.82);
  K.push(0, 0, 0, 0, 0, 0, s);
  surf(K, PAL.slate); K.box(0, 0.2, 0, 2.1, 0.6, 2.1, { b: 0.07, ao: 0.3, skip: 'y' });
  surf(K, PAL.stone, K2.brick); K.box(0, 1.0, 0, 1.7, 1.1, 1.7, { b: 0.05, ao: 0.25 });
  surf(K, PAL.stoneL); K.box(0, 1.65, 0, 2.0, 0.25, 2.0, { b: 0.06 });
  surf(K, PAL.indigo); K.box(0, 1.0, 0.86, 1.1, 0.7, 0.04, { b: 0 });
  metal(K); K.push(0, 1.0, 0.88); star(K, 0.3, 0.1, 0, 0.08); K.pop();
  K.push(0, 1.77, 0);
  const S = (k = 1) => surf(K, mul(c, k));
  S(); K.ball(0, 0.75, -0.1, 0.62, 0.75, 0.6, 12, 8, { ao: 0.35 });
  S(1.08); K.ball(0, 0.7, 0.22, 0.42, 0.58, 0.38, 10, 7);
  for (const q of [-1, 1]) {
    S(0.95); K.ball(q * 0.45, 0.4, 0, 0.32, 0.42, 0.45, 10, 7); K.ball(q * 0.45, 0.12, 0.4, 0.24, 0.15, 0.32, 8, 5);
    S(); K.tube(curve([[q * 0.45, 1.15, 0.1], [q * 0.62, 0.95, 0.4], [q * 0.4, 0.85, 0.62]], 6), (t) => 0.16 - t * 0.05, 7, { cap: true });
  }
  S(); K.tube(curve([[0, 1.2, -0.05], [0, 1.6, 0.05], [0, 1.9, 0.15]], 5), (t) => 0.36 - t * 0.1, 10);
  K.ball(0, 2.05, 0.2, 0.36, 0.33, 0.38, 12, 8); K.ball(0, 1.98, 0.55, 0.24, 0.18, 0.3, 10, 6);
  for (const q of [-1, 1]) {
    surf(K, PAL.slateD); K.ball(q * 0.2, 2.13, 0.47, 0.05, 0.08, 0.05, 6, 4);
    metal(K); K.tube(curve([[q * 0.12, 2.3, 0.2], [q * 0.25, 2.65, 0.15], [q * 0.45, 2.75, 0.05]], 6), 0.025, 4);
    // wing
    surf(K, c2); K.push(q * 0.3, 1.15, -0.4, q * 0.45, 0, 0, [q * 1.25, 1.25, 1]);
    const wing = [[0, 0], [0.5, 0.9], [1.3, 1.35], [1.25, 0.7], [1.0, 0.75], [0.95, 0.3], [0.65, 0.4], [0.5, 0.0]];
    K.extrude(wing, -0.05, 0.05, { b: 0.02, smooth: 1.1 });
    K.pop();
  }
  S(0.95); K.tube(curve([[0, 0.4, -0.5], [0.3, 0.2, -0.95], [0.9, 0.15, -0.9], [1.1, 0.12, -0.4]], 8), (t) => 0.3 * (1 - t) + 0.04, 8);
  if (o.orb !== false) { glow(K, o.orb ?? 0xffc060, 0.8); K.ball(0, 0.9, 0.72, 0.2, 0.2, 0.2, 10, 7); }
  K.pop(); K.pop();
}

/** Heap of broken masonry and rubble. */
export function rubble(K, x, z, r, n = 6, col = PAL.stone, h = 0.5) {
  for (let i = 0; i < n; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, s = K.rnd(0.18, 0.42) * Math.min(1.4, 0.6 + r * 0.5);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = (1 - d / r) * h * 0.5;
    if (i % 2) { stone(K, col); K.rbox(px, y + s * 0.3, pz, s * 1.6, s * 0.9, s * 1.1, K.rnd(-0.3, 0.3), K.R() * 6, K.rnd(-0.3, 0.3), { b: 0.04 }); }
    else boulder(K, px, y, pz, s, s * 1.1, mul(col, 0.85));
  }
}

/** Clay storage jar. */
export function jar(K, x, z, s = 1, col = 0xb06a48) {
  surf(K, K.vary(col, 0.1), K2.plain);
  K.lathe(x, 0, z, [[0.18 * s, 0, 0.7], [0.36 * s, 0.3 * s], [0.4 * s, 0.55 * s], [0.3 * s, 0.8 * s], [0.16 * s, 0.92 * s], [0.2 * s, 1.02 * s], [0.14 * s, 1.02 * s], [0.12 * s, 0.9 * s, 0.3], [0, 0.9 * s, 0.3]], 12);
  surf(K, PAL.indigo, K2.plain); K.lathe(x, 0, z, [[0.405 * s, 0.5 * s], [0.405 * s, 0.6 * s]], 12);
}

/** Hexagonal basalt column. */
export function basalt(K, x, y, z, r, h, col = PAL.basalt, hot = 0) {
  surf(K, K.vary(col, 0.12), K2.rock, hot ? 1 + hot : 0.5);
  K.push(x, y, z, K.R() * 3);
  loft(K, ngon(6), [{ y: -0.5, s: r, k: 0.6 }, { y: h * 0.5, s: r, k: 0.9 }, { y: h - 0.08, s: r * 0.98, k: 1.05 }, { y: h, s: r * 0.85, k: 1.2 }], { chamfer: 0.1, fold: 0.95 });
  K.pop();
}

export { loft, ngon, archRing, surf };
