import { lerp } from '../../../../../core.js';
import { M, PI, TAU, SIDES, seg, count, gem, shard, pokeball, proto, curve, star, loft, ngon, facets, rng } from '../elite/kit.js';

// Royal furnishings of the Champion's summit.

export const IVORY = 0xf2e8d8, IVORY2 = 0xd8ccbc, ROYAL = 0x34308a, ROYAL2 = 0x4a44b0, GOLD = 0xf0b848, GOLD2 = 0xc88a30, RED = 0xc8283c, WARM = 0xffd890;

/** Rounded plume in XY along +Y. */
function plume(len, w, bend) {
  const L = [], R = [], n = 8;
  for (let i = 0; i < n; i++) {
    const t = i / n, cx = bend * t * t * len, hw = (w / 2) * (t < 0.3 ? lerp(0.55, 1, t / 0.3) : t < 0.65 ? 1 : Math.sqrt(1 - ((t - 0.65) / 0.35) ** 2));
    L.push([cx - hw, t * len]); R.push([cx + hw, t * len]);
  }
  return [...R, [bend * len, len], ...L.reverse()];
}

/** Great feathered wing in XY, root at the origin, spreading to `side`. */
export function greatWing(K, s, side, { a = GOLD, b = IVORY, kindA = M.metal, kindB = M.gloss } = {}) {
  const arm = (t) => [side * s * (t * 5.2 - Math.sin(t * PI) * 0.9), s * (Math.sin(t * 1.9) * 4.2), 0];
  const rows = [[12, 5.4, 1.35, b, kindB, -0.3], [11, 3.9, 1.25, a, kindA, -0.1], [10, 2.6, 1.15, b, kindB, 0.1], [9, 1.5, 1.05, a, kindA, 0.28]];
  for (const [n, len, w, c, kind, z] of rows) for (let i = 0; i < n; i++) {
    const t = 0.06 + (i / (n - 1)) * 0.94, p = arm(t), ang = lerp(2.75, 1.05, t ** 0.9);
    const l = len * s * lerp(0.55, 1.15, Math.sin(Math.min(1, t * 1.1) * 1.9));
    K.s(c, kind);
    K.in(p[0], p[1], z * s + i * 0.012 * s, 0, () => K.extrude(plume(l, w * s, side * 0.06), -0.06 * s, 0.06 * s, { b: 0.04 * s }), 1, 0, -side * ang);
  }
  K.s(a, kindA); K.tube(Array.from({ length: 13 }, (_, i) => { const p = arm(i / 12); p[2] = 0.3 * s; return p; }), (t) => s * lerp(0.5, 0.12, t), 8);
  K.ball(0, 0, 0.2 * s, s * 0.7, s * 0.7, s * 0.6, 10, 8);
}

/** A crown centered on its base. */
export function crown3d(K, r, { gemC = [0xff3050, 0x40a0ff, 0x50e080], velvet = RED } = {}) {
  const n = seg(32, 16);
  K.gold(GOLD);
  K.lathe(0, 0, 0, [[r * 0.95, 0], [r * 1.02, r * 0.06], [r, r * 0.12], [r * 1.04, r * 0.4], [r * 1.1, r * 0.46], [r * 1.04, r * 0.5], [r * 0.96, r * 0.48]], n);
  K.s(velvet, M.cloth); K.lathe(0, r * 0.4, 0, [[r * 0.97, 0], [r * 0.95, r * 0.3], [r * 0.7, r * 0.6], [r * 0.3, r * 0.72], [0, r * 0.7]], n);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a), big = i % 2 === 0, h = r * (big ? 1.25 : 0.95);
    K.in(c * r * 1.05, r * 0.45, s * r * 1.05, PI / 2 - a, () => {
      K.gold(GOLD); K.extrude([[-r * 0.3, 0], [r * 0.3, 0], [r * 0.12, (h - r * 0.45) * 0.6], [0, h - r * 0.45], [-r * 0.12, (h - r * 0.45) * 0.6]], -r * 0.04, r * 0.04, { b: r * 0.02 });
      K.ball(0, h - r * 0.42, 0, r * 0.08, r * 0.08, r * 0.08, 8, 6);
      K.s(gemC[i % gemC.length], M.crystal); gem(K, 0, -r * 0.2, r * 0.0, r * 0.13, 6, r * 0.1);
    });
    if (big) { K.gold(GOLD); K.tube(curve([[c * r, r * 0.5, s * r], [c * r * 0.9, r * 1.0, s * r * 0.9], [c * r * 0.4, r * 1.2, s * r * 0.4], [0, r * 1.25, 0]], 8), r * 0.05, 5); }
  }
  K.gold(GOLD); K.ball(0, r * 1.35, 0, r * 0.16, r * 0.16, r * 0.16, 10, 8);
  K.s(gemC[0], M.crystal); shard(K, 0, r * 1.7, 0, r * 0.12, r * 0.25);
}

/** Championship cup. */
export function trophy(K, s = 1) {
  K.in(0, 0, 0, 0, () => {
    K.s(ROYAL, M.gloss); K.blk(0, 0, 0, 0.9, 0.3, 0.9, { b: 0.04 });
    K.gold(GOLD); K.lathe(0, 0.3, 0, [[0.4, 0], [0.38, 0.1], [0.15, 0.25], [0.1, 0.5], [0.18, 0.6], [0.1, 0.7], [0.3, 0.85], [0.55, 1.2], [0.62, 1.7], [0.68, 1.8], [0.58, 1.8], [0.5, 1.3], [0, 1.1]], seg(20, 12));
    for (const e of SIDES) K.tube(curve([[e * 0.55, 1.9, 0], [e * 1.0, 2.0, 0], [e * 0.95, 1.5, 0], [e * 0.4, 1.25, 0]], 10), 0.05, 6);
    K.in(0, 1.65, 0.58, 0, () => K.extrude(star(0.16), 0, 0.05, { b: 0.01 }), 1, 0.2);
  }, s);
}

/** Lamp standard with a hanging lantern. Returns the light position. */
export function standard(K, x, y, z, h = 3.2, s = 1) {
  K.in(x, y, z, 0, () => {
    K.s(IVORY, M.marble); K.prism(0, 0, 0, 0.4, 0.32, 0.5, 8);
    K.gold(GOLD); K.lathe(0, 0.5, 0, [[0.25, 0], [0.1, 0.3], [0.07, h * 0.5], [0.13, h * 0.55], [0.07, h * 0.6], [0.06, h - 0.5], [0.25, h - 0.3]], 8);
    K.glow(WARM, 0.9); K.ball(0, h + 0.5, 0, 0.3, 0.36, 0.3, 10, 8);
    K.gold(GOLD); K.lathe(0, h + 0.78, 0, [[0.3, 0], [0.1, 0.2], [0, 0.55]], 8);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; K.horn([[Math.cos(a) * 0.2, h + 0.15, Math.sin(a) * 0.2], [Math.cos(a) * 0.36, h + 0.5, Math.sin(a) * 0.36], [Math.cos(a) * 0.25, h + 0.8, Math.sin(a) * 0.25]], 0.03, 0.03, 4, 5); }
  }, s);
  return [x, y + (h + 0.5) * s, z];
}

/** Urn overflowing with flowers. */
export function urn(K, x, y, z, s = 1, v = 0) {
  const g = proto('urn' + v, (P) => {
    const R = rng(v + 3), cols = [[0xff5a7a, 0xffffff, 0xffc040], [0xffffff, 0x8a90ff, 0xffa0c0], [0xffc040, 0xff7040, 0xffffff]][v % 3];
    P.s(IVORY, M.marble); P.lathe(0, 0, 0, [[0.4, 0], [0.4, 0.12], [0.2, 0.25], [0.18, 0.45], [0.55, 0.7], [0.7, 1.05], [0.78, 1.12], [0.7, 1.15]], 14);
    P.gold(GOLD); P.lathe(0, 0.95, 0, [[0.69, 0], [0.72, 0.08], [0.7, 0.1]], 14);
    for (let i = 0; i < 7; i++) { const a = i * 0.9; P.s(i % 2 ? 0x3e7a48 : 0x5a9a50, M.plain); P.ball(Math.cos(a) * 0.42, 1.25, Math.sin(a) * 0.42, 0.4, 0.3, 0.4, 8, 5, { wob: 0.2 }); }
    P.ball(0, 1.45, 0, 0.45, 0.35, 0.45, 8, 5, { wob: 0.2 });
    const nf = count(40, 16);
    for (let i = 0; i < nf; i++) {
      const a = i * 2.4, e = Math.acos(1 - (i / nf) * 0.95), r = 0.8 + R() * 0.08, q = 0.09 + R() * 0.06;
      P.s(cols[i % 3], M.plain); P.ball(Math.cos(a) * Math.sin(e) * r, 1.2 + Math.cos(e) * 0.6, Math.sin(a) * Math.sin(e) * r, q, q * 0.8, q, 6, 4);
    }
  });
  K.in(x, y, z, v, () => K.stamp(g), s);
}

/** The Hall of Fame machine. Front faces +Z; returns ball sockets in local space. */
export function fameMachine(K) {
  const n = seg(28, 16);
  // stepped plinth
  K.s(IVORY2, M.marble); K.block(0, 0, -1.1, 5.6, 0.2, 4.4, 0.9);
  K.gold(GOLD); K.block(0, 0.17, -1.1, 5.66, 0.06, 4.46, 0.92);
  K.s(IVORY, M.marble); K.block(0, 0.2, -1.1, 5.2, 0.2, 4.1, 0.8);
  // console body
  K.in(0, 0.4, 0, 0, () => {
    K.s(ROYAL, M.gloss); K.block(0, 0, 0, 4.4, 0.95, 1.5, 0.5);
    K.gold(GOLD); K.block(0, 0.9, 0, 4.6, 0.12, 1.7, 0.55); K.block(0, 0, 0, 4.5, 0.12, 1.6, 0.52);
    K.s(IVORY, M.gloss); K.block(0, 1.02, 0, 4.3, 0.08, 1.45, 0.5);
    for (let i = -3; i <= 3; i++) { K.chase(i % 2 ? 0x60c8ff : WARM, (i + 3) / 7, 1); K.box(i * 0.5, 0.5, 0.76, 0.32, 0.1, 0.04, { b: 0 }); }
    K.gold(GOLD); K.box(0, 0.3, 0.76, 3.4, 0.04, 0.04, { b: 0 }); K.box(0, 0.7, 0.76, 3.4, 0.04, 0.04, { b: 0 });
  });
  const sockets = [];
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.66, z = 0.25 - Math.abs(i - 2.5) * 0.08;
    K.gold(GOLD); K.lathe(x, 1.5, z, [[0.24, 0], [0.26, 0.06], [0.2, 0.12], [0.12, 0.1]], 14);
    sockets.push([x, 1.78, z]);
  }
  // tower behind
  K.in(0, 0.4, -1.5, 0, () => {
    K.s(IVORY, M.gloss); K.lathe(0, 0, 0, [[1.5, 0, 0.8], [1.5, 0.4], [1.2, 0.7], [1.05, 3.6], [1.3, 3.9], [1.3, 4.3], [0, 4.3]], n);
    K.gold(GOLD); for (const [y, r] of [[0.4, 1.52], [0.75, 1.22], [3.55, 1.1], [4.25, 1.34]]) K.lathe(0, y, 0, [[r - 0.05, -0.08], [r + 0.06, -0.04], [r + 0.06, 0.06], [r - 0.05, 0.1]], n);
    K.s(ROYAL, M.gloss); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8; K.in(Math.cos(a) * 1.12, 0.9, Math.sin(a) * 1.12, PI / 2 - a, () => K.box(0, 1.3, 0, 0.4, 2.5, 0.12, { b: 0.03 }), 1, -0.05); }
    // cradle arms
    for (const s of SIDES) {
      K.gold(GOLD); K.tube(curve([[s * 1.2, 0.2, 0], [s * 2.3, 1.2, 0.1], [s * 2.5, 3.2, 0], [s * 1.9, 5.0, 0], [s * 1.0, 5.9, 0]], 16), (t) => lerp(0.2, 0.08, t), 8);
      K.s(ROYAL2, M.gloss); K.tube(curve([[s * 1.3, 0.4, -0.3], [s * 2.0, 1.6, -0.3], [s * 2.05, 3.4, -0.3], [s * 1.3, 4.3, -0.2]], 12), 0.12, 6);
      K.s(0x60c8ff, M.crystal); shard(K, s * 2.55, 3.2, 0.2, 0.16, 0.4);
    }
  });
  return sockets;
}

/** Floating island with a little spire. */
export function island(K, x, y, z, r, seed) {
  const R = rng(seed), ol = ngon(9).map(([a, b]) => { const k = 0.8 + R() * 0.35; return [a * k, b * k]; });
  K.in(x, y, z, R() * 6, () => {
    K.s(0x8a7898, M.rock, 1); loft(K, ol, [{ y: -r * 1.8, s: r * 0.05, k: 0.6 }, { y: -r * 0.9, s: r * 0.55, k: 0.75 }, { y: -r * 0.3, s: r * 0.95, k: 0.9 }, { y: 0, s: r, k: 1 }], { cap: false });
    K.s(0x6aa860, M.plain); loft(K, ol, [{ y: -r * 0.08, s: r * 1.03 }, { y: r * 0.1, s: r * 0.98 }, { y: r * 0.18, s: r * 0.6 }], { fold: 0.3 });
    K.s(IVORY, M.marble); K.cyl(0, 0, 0, r * 0.22, r * 0.16, r * 1.1, 10);
    K.gold(GOLD); K.lathe(0, r * 1.1, 0, [[r * 0.24, 0], [r * 0.2, r * 0.15], [0, r * 0.8]], 10);
    K.glow(WARM, 0.8); K.cyl(0, r * 0.7, 0, r * 0.185, r * 0.18, r * 0.15, 10, { top: false });
    for (let i = 0; i < 5; i++) { const a = i * 1.3, d = r * 0.6; K.s(i % 2 ? 0x4a8a58 : 0xf0a0c0, M.plain); K.ball(Math.cos(a) * d, r * 0.35, Math.sin(a) * d, r * 0.16, r * 0.2, r * 0.16, 7, 5); }
  });
}

/** Distant faceted peak. */
export function peak(K, x, y, z, r, h, seed, col = 0x6a5a98, snow = 0xf4e4f0) {
  const R = rng(seed), n = 11, rad = Array.from({ length: n }, () => 0.7 + R() * 0.5), lean = (R() - 0.5) * r * 0.4;
  const ring = (t, s, k) => Array.from({ length: n + 1 }, (_, i) => { const a = ((i % n) / n) * TAU, q = r * s * rad[i % n]; return [x + Math.cos(a) * q + lean * t, y + h * t + (t > 0 && t < 1 ? (rad[(i + 3) % n] - 0.95) * h * 0.15 : 0), z + Math.sin(a) * q, k]; });
  const inside = () => [x, y, z];
  K.s(col, M.plain); facets(K, [ring(0, 1, 0.7), ring(0.35, 0.62, 0.85), ring(0.62, 0.36, 1)], inside, 0.9);
  K.s(snow, M.plain); facets(K, [ring(0.62, 0.36, 1), ring(0.8, 0.2, 1.05), ring(1, 0.01, 1.1)], inside, 0.9);
}

export { pokeball };
