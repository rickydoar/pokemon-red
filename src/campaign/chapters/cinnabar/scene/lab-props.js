import { mul, mix, curve, roundRect } from '../../../../hd/town/kit.js';
import { QUALITY } from '../../../../hd/shared.js';
import { F } from '../../../../hd/rooms/cozy/mat.js';
import * as f from '../../../../hd/rooms/cozy/furn.js';
import { hring } from '../../../../hd/rooms/cozy/science.js';
import { CKit, part } from '../../../../hd/rooms/civic/kit.js';
import { ammonite, domeFossil, gem } from '../../../../hd/rooms/civic/exhibits.js';
import { stone } from '../../../../hd/rooms/civic/flora.js';

// Furniture, fossils and instruments of the Cinnabar Lab.

const HP = Math.PI / 2, TAU = Math.PI * 2;
export const C = { white: 0xf6f2e8, cream: 0xf4e6c8, teal: 0x2a9a9c, tealD: 0x1e6a78, aqua: 0x7fd0c8, coral: 0xf07a54, sun: 0xf4c04a, navy: 0x2e4a6e, ink: 0x34404e, steel: 0xa8b4c0, wood: 0xc89058, woodD: 0x8e5a38, brass: 0xe0aa48, copper: 0xd08050, bone: 0xecd8b0, bone2: 0xb8946c, glow: 0x50e8d0, amber: 0xffa030 };
export const JARS = [0x50e0b0, 0xffb040, 0x60b8ff, 0xff80a0, 0xb090ff, 0xa0e050];
export const seg = (n, min = 6) => Math.max(min, Math.round(n * Math.min(1.2, Math.max(0.6, QUALITY.k))));

// ---------------------------------------------------------------- museum pieces in the cozy material
const REMAP = [0, F.gloss, F.metal, F.glow, F.cloth, F.leaf, F.lamp, F.pulse, F.gloss, F.gloss];
/** Copy a cached civic exhibit into kit K. */
function exhibit(K, key, fn, tint) {
  const b = K.n;
  CKit.prototype.stamp.call(K, part('cinlab:' + key, fn), tint);
  for (let i = b; i < K.n; i++) {
    const fx = K.S[i * 4 + 2] % 16; K.S[i * 4 + 2] = REMAP[fx] ?? 0;
    if (fx === 3 || fx === 6) for (let c = 0; c < 3; c++) K.C[i * 3 + c] *= 0.6;
  }
}
export const helix = (K, r, col = 0xd8b888) => { K.push(0, 0, 0, 0, 0, 0, r / 0.4); exhibit(K, 'helix' + col, (k) => ammonite(k, 0.4, col)); K.pop(); };
/** Dome fossil with its crown toward +Z. */
export const dome = (K, r) => { K.push(0, 0, -r * 0.25, -HP + 0.25, 0, 0.75, r / 0.4); exhibit(K, 'dome', (k) => domeFossil(k, 0.4)); K.pop(); };
export const crystal = (K, x, y, z, r, h, col, rx = 0, rz = 0) => { K.push(x, y, z, 0, rx, rz, [r / 0.1, h / 0.3, r / 0.1]); exhibit(K, 'gem' + col, (k) => gem(k, 0, 0, 0, 0.1, 0.3, col, 0, 0, 1.1)); K.pop(); };
export const rock = (K, x, y, z, r, col = 0xa89888, sy = 1) => stone(K, x, y, z, r, col, sy);

/** Polished amber drop, centred on the origin. */
export function amber(K, r) {
  K.mat(0xffffff, 'plain', F.lamp);
  K.grid(seg(20, 12), seg(12, 8), (u, v) => { const a = u * TAU, e = (v - 0.5) * Math.PI, w = Math.cos(e) * (1 - 0.22 * Math.sin(e)) * (1 + 0.05 * Math.sin(a * 3 + v * 4)); return [Math.cos(a) * r * 0.8 * w, Math.sin(e) * r, Math.sin(a) * r * 0.55 * w]; },
    { n: (p) => [p[0] / 0.64, p[1], p[2] / 0.3], col: (u, v) => mul(mix(0xa8441a, 0xffa830, (0.4 + 0.6 * Math.abs(Math.sin(u * TAU))) * Math.sin(v * Math.PI) ** 1.5), 0.62) });
  K.mat(0x5a2410, 'plain');
  for (const s of [-1, 1]) {
    K.push(r * 0.05, -r * 0.1, s * r * 0.56, s > 0 ? 0 : Math.PI, 0, -0.3);
    K.ball(0, 0, 0, r * 0.045, r * 0.18, r * 0.02, 6, 5); K.ball(0, r * 0.21, 0, r * 0.06, r * 0.06, r * 0.02, 6, 4);
    for (const d of [-1, 1]) { K.push(d * r * 0.16, r * 0.1, 0, 0, 0, d * 0.5); K.ball(0, 0, 0, r * 0.16, r * 0.06, r * 0.015, 8, 4); K.pop(); }
    K.pop();
  }
}

export function bone(K, a, b, r, col = C.bone) {
  K.mat(K.vary(col, 0.05), 'plain', F.gloss);
  const pts = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1].map((t) => a.map((v, i) => v + (b[i] - v) * t));
  K.tube(pts, (t) => { const e = Math.abs(t * 2 - 1); return r * (0.7 + 0.8 * Math.max(0, (e - 0.5) * 2)) * (e > 0.99 ? 0.6 : 1); }, 6, { cap: true });
}

/** Skeleton of a flying reptile, wings spread along X, head toward +Z. About 5 m across at s=1. */
export function pterosaur(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  const sp = (t) => [0, Math.sin(t * 3) * 0.12, 0.7 - t * 2.2];
  for (let i = 0; i < 18; i++) { const t = i / 17, r = 0.07 * (1 - t * 0.7) + 0.015; K.mat(K.vary(C.bone, 0.06), 'plain', F.gloss); K.ball(...sp(t), r * 1.2, r, r, 6, 4); }
  K.mat(C.bone2, 'plain'); K.tube([0, 0.25, 0.5, 0.75, 1].map(sp), (t) => 0.035 * (1 - t * 0.7), 5);
  for (let i = 0; i < 6; i++) for (const d of [-1, 1]) {
    const [x, y, z] = sp(0.14 + i * 0.045), L = 0.32 - Math.abs(i - 2) * 0.03;
    K.mat(C.bone, 'plain', F.gloss); K.tube(curve([[x, y, z], [d * L * 0.8, y - 0.05, z], [d * L, y - L * 0.7, z - 0.05], [d * L * 0.4, y - L, z - 0.1]], 6), (t) => 0.025 - t * 0.012, 4);
  }
  // neck and skull
  bone(K, sp(0), [0, 0.18, 1.05], 0.05);
  K.push(0, 0.2, 1.05, 0, -0.5, 0, 1.3);
  K.mat(C.bone, 'plain', F.gloss); K.ball(0, 0, 0.1, 0.14, 0.15, 0.22, 10, 8);
  K.rod([0, 0.0, 0.2], [0, -0.06, 0.95], 0.11, 0.015, 8); K.rod([0, -0.12, 0.15], [0, -0.2, 0.8], 0.06, 0.012, 6);
  K.rod([0, 0.08, 0], [0, 0.3, -0.5], 0.08, 0.01, 6);
  K.mat(0x4a3a34, 'plain'); for (const d of [-1, 1]) K.ball(d * 0.12, 0.03, 0.14, 0.03, 0.06, 0.07, 6, 4);
  K.pop();
  for (const d of [-1, 1]) {
    const sh = [d * 0.15, 0.08, 0.3], el = [d * 0.75, 0.35, 0.15], wr = [d * 1.35, 0.5, 0.55], k1 = [d * 2.0, 0.45, 0.2], tip = [d * 2.6, 0.2, -0.5];
    bone(K, sh, el, 0.07); bone(K, el, wr, 0.055); bone(K, wr, k1, 0.045); bone(K, k1, tip, 0.03);
    for (let i = 0; i < 3; i++) bone(K, wr, [wr[0] + d * (0.05 + i * 0.08), wr[1] + 0.05, wr[2] + 0.22 - i * 0.04], 0.015, C.bone2);
    const hip = [d * 0.1, 0.05, -0.4], kn = [d * 0.4, -0.15, -0.6], ft = [d * 0.45, -0.25, -1.0];
    bone(K, hip, kn, 0.035); bone(K, kn, ft, 0.028);
    // a ghost of membrane
    K.mat(0xb898c0, 'cloth', F.cloth);
    const lead = curve([sh, el, wr, k1, tip], 10);
    K.grid(10, 3, (u, v) => { const p = lead[Math.round(u * 10)], bx = d * (0.45 + u * 2.15), bz = -1.0 + u * 0.5 + Math.sin(u * Math.PI) * 0.45, by = -0.25 + u * 0.45; return [p[0] + (bx - p[0]) * v, p[1] + (by - p[1]) * v, p[2] + (bz - p[2]) * v, 0.9]; }, { two: true });
  }
  K.pop();
}

// ---------------------------------------------------------------- furniture
/** Lab bench with painted cabinets and a pale worktop. */
export function bench(K, w, d = 0.9, h = 0.95, col = C.teal, o = {}) {
  K.mat(C.ink, 'plain'); K.box(0, 0.06, -0.03, w - 0.1, 0.12, d - 0.1, { b: 0.01 });
  K.mat(col, 'plain', F.gloss); K.box(0, 0.1 + (h - 0.17) / 2, 0, w - 0.04, h - 0.17, d - 0.06, { b: 0.025, ao: 0.15 });
  K.mat(o.top ?? C.white, 'plain', F.gloss); K.box(0, h - 0.04, 0.01, w + 0.06, 0.08, d + 0.06, { b: 0.03 });
  const n = Math.max(1, Math.round(w / 0.75)), cw = (w - 0.1) / n, z = d / 2 - 0.02;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.05 + (i + 0.5) * cw;
    K.mat(mix(col, 0xffffff, 0.18), 'plain', F.gloss);
    K.box(x, h - 0.22, z, cw - 0.05, 0.16, 0.03, { b: 0.01, skip: 'z' }); K.box(x, 0.15 + (h - 0.48) / 2, z, cw - 0.05, h - 0.5, 0.03, { b: 0.012, skip: 'z' });
    K.mat(C.steel, 'plain', F.metal); K.box(x, h - 0.22, z + 0.03, 0.2, 0.03, 0.03, { b: 0 }); K.box(x + (i % 2 ? -1 : 1) * (cw / 2 - 0.1), h - 0.48, z + 0.03, 0.03, 0.16, 0.03, { b: 0 });
  }
}
/** Reagent shelf standing on the back of a bench. */
export function reagentShelf(R, w, h = 0.95, d = 0.9) {
  const { K } = R, z = -d / 2 + 0.15;
  K.mat(C.steel, 'plain', F.metal); for (const s of [-1, 1]) K.box(s * (w / 2 - 0.1), h + 0.45, z, 0.04, 0.9, 0.04, { b: 0 });
  for (let r = 0; r < 2; r++) {
    const y = h + 0.5 + r * 0.4;
    K.mat(C.white, 'plain', F.gloss); K.box(0, y, z, w - 0.1, 0.04, 0.26, { b: 0.01 });
    const n = Math.floor((w - 0.3) / (QUALITY.low ? 0.4 : 0.24));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.25 + (i * (w - 0.5)) / Math.max(1, n - 1), c = JARS[(i * 7 + r * 3) % JARS.length];
      if ((i + r) % 3 === 0) f.bottle(K, x, y + 0.02, z, 0.8, c); else if ((i + r) % 3 === 1) f.flask(K, x, y + 0.02, z, 0.8, c); else f.jar(K, x, y + 0.02, z, 0.8, mix(c, 0xffffff, 0.5));
    }
  }
}
export function labStool(K, col = C.coral) {
  K.mat(C.steel, 'plain', F.metal); K.lathe(0, 0, 0, [[0.24, 0], [0.22, 0.04], [0.04, 0.08], [0.03, 0.6]], 12); hring(K, 0, 0.28, 0, 0.17, 0.015, 14, 4);
  K.mat(col, 'plain', F.gloss); K.lathe(0, 0.58, 0, [[0, 0], [0.2, 0], [0.23, 0.04], [0.21, 0.09], [0, 0.1]], 16);
}

/** Specimen jar holding a little preserved creature. */
export function specimenJar(R, x, y, z, s = 1, col = JARS[0], kind = 0) {
  const { K, G } = R, n = seg(12, 8), r = 0.13 * s, h = 0.36 * s;
  K.mat(mul(col, 0.5), 'plain', F.liquid); K.cyl(x, y, z, r * 0.92, r * 0.92, h * 0.12, n, { b: 0 });
  K.mat(mix(col, 0xffffff, 0.35), 'plain', F.lamp); K.k = 0.55;
  const cy = y + h * 0.5;
  if (kind % 3 === 0) { K.ball(x, cy + 0.03 * s, z, 0.07 * s, 0.05 * s, 0.07 * s, 8, 5); for (let i = 0; i < 4; i++) K.rod([x + Math.cos(i * 1.6) * 0.03 * s, cy, z + Math.sin(i * 1.6) * 0.03 * s], [x + Math.cos(i * 1.6) * 0.04 * s, cy - 0.1 * s, z + Math.sin(i * 1.6) * 0.04 * s], 0.01 * s, 0.005 * s, 3); }
  else if (kind % 3 === 1) { K.ball(x, cy, z, 0.07 * s, 0.04 * s, 0.025 * s, 8, 5); K.rod([x - 0.05 * s, cy, z], [x - 0.1 * s, cy, z], 0.005 * s, 0.04 * s, 4); }
  else K.tube(Array.from({ length: 12 }, (_, i) => { const a = i * 0.9, q = (0.01 + i * 0.005) * s; return [x + Math.cos(a) * q, cy + Math.sin(a) * q, z]; }), (t) => (0.008 + t * 0.022) * s, 5, { cap: true });
  G.mat(mix(col, 0xffffff, 0.3), 'plain'); G.lathe(x, y, z, [[r, 0], [r, h * 0.85], [r * 0.8, h]], n);
  K.mat(mul(col, 0.45), 'plain', F.liquid); K.lathe(x, y + h * 0.78, z, [[r * 0.95, 0], [r * 0.95, 0.01], [0, 0.01]], n);
  K.mat(C.brass, 'plain', F.metal); K.cyl(x, y + h - 0.01, z, r * 0.88, r * 0.88, 0.06 * s, n, { b: 0.01 });
  K.mat(0xfbf3e2, 'plain'); K.box(x, y + h * 0.25, z + r, r * 0.9, 0.06 * s, 0.01, { b: 0 });
}

/** Tall culture tank. */
export function tank(R, r, h, col, inside) {
  const { K, G } = R, n = seg(20, 12), y0 = 0.5, y1 = y0 + h;
  K.mat(C.ink, 'plain', F.gloss); K.lathe(0, 0, 0, [[r * 1.2, 0, 0.7], [r * 1.2, 0.1], [r * 1.08, 0.16], [r * 1.08, y0], [0, y0]], n);
  K.mat(C.white, 'plain', F.gloss); K.lathe(0, 0.2, 0, [[r * 1.1, 0], [r * 1.1, 0.2]], n);
  K.mat(mul(col, 0.7), 'plain', F.glow); K.lathe(0, y0 + 0.005, 0, [[r * 0.9, 0], [0, 0]], n);
  // glowing back half so the fluid reads
  K.mat(mul(col, 0.4), 'plain', F.liquid); K.lathe(0, y0, 0, [[r * 0.95, h * 0.92], [r * 0.95, 0]], n >> 1, { a0: Math.PI, arc: Math.PI });
  K.lathe(0, y0 + h * 0.92, 0, [[r * 0.95, 0], [0, 0]], n);
  inside?.(y0 + h * 0.48);
  G.mat(mix(col, 0xffffff, 0.4), 'plain'); G.lathe(0, y0, 0, [[r, 0], [r, h]], n);
  K.mat(C.brass, 'plain', F.metal); hring(K, 0, y0, 0, r * 1.03, 0.04, n, 5); hring(K, 0, y1, 0, r * 1.03, 0.04, n, 5);
  for (const a of [0.3, Math.PI - 0.3]) K.rod([Math.cos(a) * r * 1.05, y0, -Math.sin(a) * r * 1.05], [Math.cos(a) * r * 1.05, y1, -Math.sin(a) * r * 1.05], 0.025, 0.025, 5);
  K.mat(C.white, 'plain', F.gloss); K.lathe(0, y1, 0, [[0, 0], [r * 1.1, 0], [r * 1.12, 0.15], [r * 0.8, 0.32], [r * 0.3, 0.4], [0, 0.42]], n);
  f.buttons(K, 0, 0.3, r * 1.11, 3, 0.12);
  R.many(2, 10, 0, y0 + 0.05, 0, col, 0.035, { a: h * 0.85, b: r * 0.8, k: 1.5 });
  R.glow(0, y0 + h / 2, r, col, r * 2.6, 0.16);
  return y1 + 0.4;
}

export function centrifuge(R, x, y, z) {
  const { K } = R;
  K.mat(C.white, 'plain', F.gloss); K.lathe(x, y, z, [[0.24, 0, 0.8], [0.25, 0.2], [0.22, 0.26], [0.18, 0.26], [0.18, 0.2, 0.5], [0, 0.2, 0.5]], 16);
  K.mat(C.coral, 'plain', F.gloss); K.lathe(x, y + 0.08, z, [[0.252, 0], [0.254, 0.05]], 16);
  R.mover(x, y + 0.23, z, (k) => { for (let i = 0; i < 6; i++) { k.push(0, 0, 0, (i / 6) * TAU); k.mat(JARS[i], 'plain', F.gloss); k.rod([0.04, 0, 0], [0.15, 0.02, 0], 0.025, 0.025, 5); k.pop(); } }, (m, t) => { m.rotation.y = t * 9; });
}

export function seismograph(R, x, y, z) {
  const { K } = R;
  K.mat(C.woodD, 'wood'); K.box(x, y + 0.03, z, 0.8, 0.06, 0.45, { b: 0.015 });
  K.mat(C.brass, 'plain', F.metal); for (const s of [-1, 1]) K.box(x + s * 0.3, y + 0.15, z, 0.04, 0.22, 0.06, { b: 0.01 });
  K.rod([x + 0.36, y + 0.05, z - 0.18], [x + 0.36, y + 0.5, z - 0.18], 0.02, 0.02, 6);
  R.mover(x - 0.04, y + 0.24, z, (k) => {
    k.mat(0xfbf6ea, 'plain'); k.rod([-0.24, 0, 0], [0.24, 0, 0], 0.14, 0.14, 16, { bottom: true });
    k.mat(0xc03a3a, 'plain'); k.tube(Array.from({ length: 60 }, (_, i) => { const t = i / 59, a = t * TAU * 6; return [-0.2 + t * 0.4 + Math.sin(i * 2.3) * 0.012 * (i % 17 < 5 ? 2 : 0.4), Math.cos(a) * 0.143, Math.sin(a) * 0.143]; }), 0.006, 3);
  }, (m, t) => { m.rotation.x = t * 0.8; });
  R.mover(x + 0.36, y + 0.48, z - 0.18, (k) => { k.mat(C.ink, 'plain', F.metal); k.rod([0, 0, 0], [-0.36, -0.1, 0.18], 0.012, 0.008, 4); k.mat(C.coral, 'plain', F.gloss); k.ball(-0.12, -0.03, 0.06, 0.05, 0.05, 0.05, 8, 6); }, (m, t) => { m.rotation.y = Math.sin(t * 23) * 0.04 * (0.3 + Math.max(0, Math.sin(t * 0.7))); });
}

/** Tray of sand with half-buried bones and a brush. */
export function digTray(K, x, y, z, w = 0.8, d = 0.5) {
  K.mat(C.wood, 'wood'); K.box(x, y + 0.04, z, w, 0.08, d, { b: 0.015 });
  K.mat(0xe0c898, 'soil'); K.box(x, y + 0.07, z, w - 0.08, 0.04, d - 0.08, { b: 0.01 });
  bone(K, [x - w * 0.3, y + 0.1, z - 0.05], [x + w * 0.05, y + 0.1, z + 0.08], 0.025);
  K.push(x + w * 0.22, y + 0.11, z - 0.04, 0, -HP); helix(K, 0.1); K.pop();
  K.mat(C.coral, 'plain'); K.rod([x - 0.1, y + 0.11, z + d * 0.3], [x + 0.1, y + 0.11, z + d * 0.32], 0.015, 0.015, 5);
  K.mat(0x4a3a30, 'plain'); K.box(x + 0.14, y + 0.11, z + d * 0.32, 0.08, 0.03, 0.06, { b: 0 });
}

/** Articulated magnifier lamp. */
export function magLamp(R, x, y, z, ry = 0) {
  R.at(x, y, z, ry, () => {
    const { K } = R;
    K.mat(C.ink, 'plain', F.gloss); K.cyl(0, 0, 0, 0.1, 0.09, 0.04, 12);
    K.mat(C.steel, 'plain', F.metal); K.rod([0, 0.03, 0], [0, 0.45, -0.12], 0.015, 0.015, 5); K.rod([0, 0.45, -0.12], [0, 0.6, 0.25], 0.015, 0.015, 5);
    K.mat(C.coral, 'plain', F.gloss); hring(K, 0, 0.58, 0.36, 0.12, 0.025, 16, 5);
    K.mat(0xfff0d0, 'plain', F.lamp); K.lathe(0, 0.565, 0.36, [[0.1, 0], [0.12, 0]], 16);
    R.G.mat(0xd8f0ff, 'plain'); R.G.lathe(0, 0.58, 0.36, [[0.1, 0], [0, 0]], 12);
    R.glow(0, 0.5, 0.36, 0xffe0b0, 0.4, 0.3);
  });
}

/** Double helix model on a stand. */
export function dnaModel(R, x, y, z, h = 0.8) {
  const { K } = R;
  K.mat(C.woodD, 'wood'); K.cyl(x, y, z, 0.16, 0.14, 0.05, 14);
  R.mover(x, y + 0.08, z, (k) => {
    const r = h * 0.16, P = (t, o) => [Math.cos(t * 9 + o) * r, t * h, Math.sin(t * 9 + o) * r];
    [C.coral, C.teal].forEach((c, i) => { k.mat(c, 'plain', F.gloss); k.tube(Array.from({ length: 31 }, (_, j) => P(j / 30, i * Math.PI)), h * 0.025, 5); });
    for (let j = 1; j < 14; j++) { k.mat([C.sun, 0x70c070, 0x6090e0, 0xf0f0f0][j % 4], 'plain', F.gloss); k.rod(P(j / 14, 0), P(j / 14, Math.PI), h * 0.014, h * 0.014, 4); }
  }, (m, t) => { m.rotation.y = t * 0.6; });
}

export function clipboard(K, x, y, z, ry = 0) {
  K.push(x, y, z, ry); K.mat(C.woodD, 'wood'); K.box(0, 0.01, 0, 0.26, 0.02, 0.34, { b: 0.005 });
  K.mat(0xfbf6ea, 'plain'); K.box(0, 0.022, 0.01, 0.22, 0.005, 0.28, { b: 0 });
  K.mat(0x8a90a0, 'plain'); for (let i = 0; i < 5; i++) K.box(-0.01, 0.026, -0.06 + i * 0.04, 0.15 - (i % 2) * 0.04, 0.003, 0.012, { b: 0 });
  K.mat(C.steel, 'plain', F.metal); K.box(0, 0.03, -0.14, 0.1, 0.02, 0.04, { b: 0 }); K.pop();
}

/** Round pet bed. */
export function petBed(K, r, col) {
  K.mat(col, 'cloth', F.velvet); K.lathe(0, 0, 0, [[r * 0.9, 0, 0.7], [r, 0.08], [r * 0.98, 0.16], [r * 0.88, 0.2], [r * 0.78, 0.14], [r * 0.74, 0.05, 0.7]], 24);
  K.mat(0xf8ecd4, 'cloth', F.velvet); K.lathe(0, 0.02, 0, [[r * 0.78, 0], [r * 0.5, 0.03], [0, 0.035]], 20);
}

export function waterCooler(R) {
  const { K, G } = R;
  K.mat(C.white, 'plain', F.gloss); K.box(0, 0.5, 0, 0.42, 1.0, 0.42, { b: 0.05 });
  K.mat(0x60b8f0, 'plain', F.gloss); K.box(-0.08, 0.8, 0.22, 0.06, 0.06, 0.05); K.mat(0xf06a50, 'plain', F.gloss); K.box(0.08, 0.8, 0.22, 0.06, 0.06, 0.05);
  K.mat(0x3a88c8, 'plain', F.liquid); K.lathe(0, 1.0, 0, [[0.06, 0], [0.16, 0.1], [0.16, 0.36], [0, 0.36]], 14);
  G.mat(0xa0d8ff, 'plain'); G.lathe(0, 1.0, 0, [[0.07, 0], [0.18, 0.1], [0.18, 0.48], [0.12, 0.52], [0, 0.52]], 14);
}

/** Flat slab with rounded corners. */
export function slab(K, x, y, z, w, h, d, r = 0.08) { K.push(x, y, z, 0, -HP); K.extrude(roundRect(w, d, r, 3), 0, h, { b: Math.min(0.03, h * 0.3), back: false }); K.pop(); }
export { hring };
