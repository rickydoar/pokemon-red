import { FX, mul, mix, curve, sag, archPts } from '../../../town/kit.js';
import { PAL, FLOWERS, bush, tuft, leaf, lantern, tiles, pot } from '../../../town/parts.js';
import { crate, barrel, clothPanel, flag } from '../../../town/props.js';
import { rowboat, trellis } from '../../regions/viridian/props.js';

// Props for the Pallet side trails, authored at the origin of K and facing +Z.

const HP = Math.PI / 2, TAU = Math.PI * 2;
const DRIFT = [0xcbbfae, 0xb8ab98, 0xd6ccbc, 0xa89c8c];
const RED = 0xd2503a;

/** Two-sided tiled roof with its ridge along X. */
function roof(K, hl, hd, y, rise, col, alt) {
  for (const s of [1, -1]) {
    K.push(0, 0, 0, s > 0 ? 0 : Math.PI);
    const S = (u, t) => [u, y + t * rise, hd * (1 - t)];
    K.mat(PAL.timber, 'planks'); K.grid(1, 1, (u, v) => { const p = S(-hl + 2 * hl * u, v); return [p[0], p[1] - 0.08, p[2], 0.7]; }, { flip: true });
    K.mat(mul(col, 0.5)); K.grid(1, 1, (u, v) => S(-hl + 2 * hl * u, v));
    tiles(K, S, Math.hypot(hd, rise), () => [-hl, hl], { col, alt, tw: 0.4, step: 0.3 });
    K.pop();
  }
  K.mat(mul(col, 0.8), 'clay'); K.rod([-hl - 0.08, y + rise + 0.06, 0], [hl + 0.08, y + rise + 0.06, 0], 0.1, 0.1, 8, { bottom: true });
}

// ---------------- orchard ----------------
export function fruitTree(K, col = 0xe8402e, s = 1) {
  K.push(0, 0, 0, K.R() * 6, 0, 0, s);
  K.mat(0x7e5a40, 'wood'); K.tube(curve([[0, -0.3, 0], [0.06, 0.8, 0], [-0.04, 1.7, 0.04], [0, 2.3, 0]], 6), (t) => 0.2 - t * 0.1, 7);
  for (let i = 0; i < 3; i++) { const a = i * 2.1; K.tube(curve([[0, 1.5, 0], [Math.cos(a) * 0.4, 2, Math.sin(a) * 0.4], [Math.cos(a) * 0.8, 2.5, Math.sin(a) * 0.8]], 4), (t) => 0.09 - t * 0.05, 5); }
  const blobs = [[0, 3.1, 0, 1.15], ...[0, 1, 2, 3].map((i) => [Math.cos(i * 1.57) * 0.8, 2.65, Math.sin(i * 1.57) * 0.8, 0.85])];
  K.phase = K.R();
  for (const [x, y, z, r] of blobs) { K.mat(K.vary(mix(PAL.leaf, PAL.leafLight, K.rnd(0.1, 0.5)), 0.08), 'leaf', FX.leaf); tuft(K, x, y, z, r, r * 0.85, r, 34); }
  K.mat(col, 'plain', FX.gloss);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, e = K.rnd(-0.5, 0.7), r = 1.62 - Math.max(0, e) * 0.7;
    K.col(K.vary(col, 0.12)); K.ball(Math.cos(a) * r, 2.75 + e * 1.1, Math.sin(a) * r, 0.13, 0.12, 0.13, 7, 5);
  }
  for (let i = 0; i < 3; i++) K.ball(Math.cos(i * 2.3) * 1.1, 0.08, Math.sin(i * 2.3) * 1.1, 0.11, 0.1, 0.11, 6, 4);
  K.pop();
}

export function fruitBasket(K, col = 0xe8402e) {
  K.mat(0xc89a58, 'thatch'); K.lathe(0, 0, 0, [[0.24, 0, 0.7], [0.34, 0.36], [0.36, 0.4], [0.3, 0.4], [0.28, 0.3, 0.6]], 12);
  K.torus(0, 0.38, 0, 0.33, 0.025, 10, 4, Math.PI);
  K.mat(col, 'plain', FX.gloss);
  for (let i = 0; i < 7; i++) { const a = i * 1.05, r = i ? 0.17 : 0; K.col(K.vary(col, 0.12)); K.ball(Math.cos(a) * r, i ? 0.4 : 0.5, Math.sin(a) * r, 0.11, 0.1, 0.11, 7, 4); }
}

/** Wrapped prizes stacked beside the rally booth. */
export function prizes(K) {
  for (const [x, y, z, w, h, col, rib, r] of [[0, 0, 0, 0.8, 0.6, 0xe8604a, 0xfff0c0, 0.1], [0.85, 0, 0.15, 0.6, 0.5, 0x4a9ad0, 0xffffff, -0.3], [0.05, 0.6, 0, 0.5, 0.42, 0xf2c040, 0xd8503e, 0.5], [0.4, 0, 0.75, 0.45, 0.36, 0x6ab86a, 0xfff0c0, 0.8]]) {
    K.push(x, y, z, r);
    K.mat(col, 'plain'); K.box(0, h / 2, 0, w, h, w, { b: 0.02, ao: 0.25 });
    K.mat(rib, 'cloth'); K.box(0, h / 2, 0, w + 0.02, h + 0.02, w * 0.18, { b: 0 }); K.box(0, h / 2, 0, w * 0.18, h + 0.02, w + 0.02, { b: 0 });
    for (const s of [-1, 1]) K.ball(s * 0.08, h + 0.06, 0, 0.09, 0.06, 0.05, 6, 4);
    K.pop();
  }
}

/** Rally stamp post: a roofed box with a question card and three buttons. */
export function stampPost(C, col = 0x3a86c8) {
  const { K, W } = C;
  K.mat(PAL.stone, 'stone'); K.cyl(0, -0.5, 0, 0.42, 0.36, 0.68, 8, { k0: 0.7 });
  K.mat(PAL.timber, 'wood'); K.box(0, 0.5, 0, 0.2, 0.9, 0.2, { b: 0.03 });
  K.mat(col, 'wood'); K.box(0, 1.3, 0, 0.86, 0.95, 0.5, { b: 0.04, ao: 0.2 });
  K.mat(PAL.white, 'wood'); K.box(0, 0.86, 0.12, 1.0, 0.08, 0.8, { b: 0.02 });
  K.mat(0xfff8e8); K.box(0, 1.45, 0.255, 0.6, 0.4, 0.02, { b: 0 });
  K.mat(0x5a4a40); for (let i = 0; i < 3; i++) K.box(-0.03 * i, 1.55 - i * 0.1, 0.268, 0.44 - i * 0.07, 0.035, 0.01, { b: 0 });
  [0xe8503e, 0xf2c040, 0x6ab86a].forEach((c, i) => { K.mat(c, 'plain', FX.gloss); K.ball(-0.22 + i * 0.22, 1.08, 0.26, 0.075, 0.075, 0.05, 8, 5); });
  // stamp and ink pad on the shelf
  K.mat(0x2e2c36); K.box(-0.25, 0.92, 0.4, 0.2, 0.04, 0.14, { b: 0.01 });
  K.mat(PAL.timberLight, 'wood'); K.cyl(0.25, 0.9, 0.4, 0.07, 0.07, 0.05, 8); K.cyl(0.25, 0.95, 0.4, 0.025, 0.03, 0.1, 6); K.ball(0.25, 1.08, 0.4, 0.05, 0.05, 0.05, 6, 4);
  K.mat(0xe8503e, 'clay'); for (const s of [-1, 1]) K.rbox(s * 0.3, 1.93, 0, 0.75, 0.08, 0.8, 0, 0, -s * 0.5, { b: 0.02 });
  K.mat(PAL.white, 'wood'); K.extrude([[-0.43, 1.76], [0.43, 1.76], [0, 2.04]], -0.24, 0.24, { b: 0 });
  C.label('STAMP', 0, 0.66, 0.115, 0.8, 0.24, { bg: '#fff3d6', fg: '#2a5a8a', edge: null, size: 0.75 }, 64);
  K.mat(PAL.white, 'wood'); K.box(0, 0.66, 0.09, 0.86, 0.28, 0.04, { b: 0.01 });
  K.mat(PAL.timber, 'wood'); K.rod([0, 2.0, 0], [0, 3.3, 0], 0.035, 0.03, 6);
  K.mat(PAL.brass, 'plain', FX.gloss); K.ball(0, 3.34, 0, 0.07, 0.07, 0.07, 8, 5);
  W.push(0.02, 3.05, 0); flag(W, 0.9, 0.45, 0xf2c040, { pennant: true }); W.pop();
  C.circ(0, 0, 0.45); C.mow(0, 0.2, 0.7, 0.7, 0, 0.3);
}

/** Flowering arch over a path, spanning X. */
export function arbor(C, span = 1.9, pal = FLOWERS[0]) {
  const { K } = C, path = trellis(K, span, 2.4);
  for (const s of [-1, 1]) {
    C.circ(s * span, 0, 0.25);
    for (let i = 0; i < 5; i++) bush(K, s * span + K.rnd(-0.08, 0.08), 0.3 + i * 0.5, 0, 0.34 - i * 0.02, { n: 2, flowers: pal, nf: 4, fs: 0.12 });
    pot(K, s * (span + 0.55), 0, 0.3, 1.1, pal);
  }
  path.slice(2, 11).forEach(([x, y], i) => bush(K, x, y, (i % 2 ? 0.12 : -0.12), 0.36, { n: 2, flowers: pal, nf: 5, fs: 0.13 }));
}

/** Low wooden sign on one post. */
export function marker(C, text) {
  const { K } = C;
  K.mat(0x8a5a38, 'wood'); K.box(0, 0.7, 0, 0.16, 1.9, 0.16, { ao: 0.3, b: 0.03 });
  K.mat(0xd8a868, 'wood'); K.box(0, 1.45, 0.1, 1.7, 0.5, 0.08, { b: 0.02 });
  C.label(text, 0, 1.45, 0.148, 1.6, 0.42, { bg: '#e2b478', fg: '#3e2010', edge: null, size: 0.72, shadow: 'rgba(255,235,190,0.5)' }, 96);
  K.mat(PAL.stone, 'stone'); for (let i = 0; i < 3; i++) K.ball(Math.cos(i * 2.1) * 0.18, 0.05, Math.sin(i * 2.1) * 0.18, 0.18, 0.13, 0.16, 7, 4, { wob: 0.15 });
  C.circ(0, 0, 0.2);
}

// ---------------- camp ----------------
/** Jetty running along +Z from the shore. Deck at y=0. */
export function jetty(K, len = 6) {
  const hw = 0.95, n = Math.round(len / 0.38);
  for (let i = 0; i < n; i++) { K.mat(K.vary(0xbf8c5c, 0.1), 'wood'); K.box(K.rnd(-0.04, 0.04), 0, (i + 0.5) * (len / n), hw * 2 + K.rnd(-0.05, 0.1), 0.1, len / n - 0.03, { b: 0.02, skip: 'y' }); }
  K.mat(0x7a5034, 'wood'); for (const s of [-0.65, 0.65]) K.box(s, -0.17, len / 2, 0.16, 0.24, len, { b: 0 });
  const step = (len - 0.8) / 3;
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const d = 0.4 + i * step, end = i === 3, x = s * (hw + 0.08);
    K.mat(0x8a6040, 'wood'); K.cyl(x, -3, d, 0.14, 0.12, 3 + (end ? 2.1 : 0.75), 8, { k0: 0.5 });
    if (end) lantern(K, x, 2.4, d, 1.25);
    else { K.mat(PAL.rope, 'rope'); K.tube(sag([x, 0.65, d], [x, 0.65, d + step], 0.22, 6), 0.03, 4); }
  }
  K.push(-0.5, 0.05, len - 1.3, 0.3); crate(K, 0.5); K.pop();
  K.push(0.5, 0.05, len - 2.2); bucket(K); K.pop();
  fishingRod(K, [0.6, 0.1, len - 0.6], [1.6, 1.9, len + 1.6], -0.7);
}

export function bucket(K) {
  K.mat(0x8aa0b0, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.16, 0, 0.7], [0.22, 0.34], [0.2, 0.34], [0.19, 0.26, 0.6]], 10);
  K.mat(0x4aa8d0, 'plain', FX.gloss); K.lathe(0, 0.27, 0, [[0.2, 0], [0, 0]], 10);
  K.mat(0xf08a40, 'plain', FX.gloss); K.ball(0.04, 0.34, 0, 0.06, 0.14, 0.1, 6, 4);
}

export function fishingRod(K, a, b, waterY) {
  K.mat(0x6a4630, 'wood'); K.rod(a, b, 0.03, 0.012, 5);
  K.mat(0x555a66, 'plain', FX.gloss); K.ball(a[0] + (b[0] - a[0]) * 0.15, a[1] + (b[1] - a[1]) * 0.15 - 0.06, a[2] + (b[2] - a[2]) * 0.15, 0.06, 0.06, 0.06, 6, 4);
  const f = [b[0] + (b[0] - a[0]) * 0.5, waterY, b[2] + (b[2] - a[2]) * 0.5];
  K.mat(0xf4f0e8); K.tube([b, f], 0.008, 3);
  K.mat(0xe8402e, 'plain', FX.gloss); K.ball(f[0], waterY + 0.04, f[2], 0.08, 0.08, 0.08, 7, 4);
}

/** Rack with drying fish. */
export function fishRack(K) {
  K.mat(0x8a6040, 'wood');
  for (const s of [-1, 1]) for (const q of [-1, 1]) K.rod([s * 1.1, -0.2, q * 0.45], [s * 1.1, 1.9, -q * 0.05], 0.05, 0.04, 6);
  K.rod([-1.35, 1.78, 0], [1.35, 1.78, 0], 0.045, 0.045, 6, { bottom: true });
  for (let i = 0; i < 5; i++) {
    const x = -0.75 + i * 0.375;
    K.mat(PAL.rope, 'rope'); K.rod([x, 1.78, 0], [x, 1.55, 0], 0.01, 0.01, 3);
    K.mat(K.vary(i % 2 ? 0x9ab4c4 : 0xe8a070, 0.08), 'plain', FX.gloss);
    K.extrude([[x, 1.45], [x + 0.1, 1.58], [x - 0.1, 1.58]], -0.015, 0.015, { b: 0 });
    K.ball(x, 1.22, 0, 0.1, 0.25, 0.05, 8, 5);
  }
}

/** Tripod and kettle over a fire. */
export function kettle(K) {
  K.mat(0x6a4630, 'wood'); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([Math.cos(a) * 0.85, -0.1, Math.sin(a) * 0.85], [0, 1.7, 0], 0.035, 0.03, 5); }
  K.mat(PAL.iron); K.rod([0, 1.65, 0], [0, 1.15, 0], 0.012, 0.012, 3);
  K.mat(0x3d4350, 'plain', FX.gloss); K.lathe(0, 0.82, 0, [[0, 0], [0.16, 0.02], [0.22, 0.14], [0.18, 0.28], [0.15, 0.28], [0, 0.24, 0.5]], 10);
  K.torus(0, 1.1, 0, 0.17, 0.012, 8, 3, Math.PI);
}

// ---------------- lookout ----------------
/** Raised timber lookout, 3.2 m square, open toward +Z. */
export function lookout(C) {
  const { K, W } = C, h = 1.5, y = 1.6;
  K.mat(PAL.timber, 'wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * h, 1.6, b * h, 0.22, 5.2, 0.22, { ao: 0.3, b: 0.04 });
  for (const a of [-1, 1]) { K.beam([a * h, 0.1, -h], [a * h, y - 0.2, h], 0.1, 0.12); K.beam([-h, 0.1, a * h], [h, y - 0.2, a * h], 0.1, 0.12); }
  K.mat(PAL.deck, 'planks'); K.box(0, y, 0, 3.6, 0.16, 3.6, { b: 0.03 });
  K.mat(0xa8744a, 'wood');
  for (const [ax, az, bx, bz] of [[-h, -h, h, -h], [-h, -h, -h, h], [h, -h, h, h]]) {
    for (const r of [0.5, 0.95]) K.beam([ax, y + r, az], [bx, y + r, bz], 0.08, 0.1);
    for (let i = 1; i < 6; i++) K.box(ax + ((bx - ax) * i) / 6, y + 0.5, az + ((bz - az) * i) / 6, 0.06, 0.9, 0.06, { b: 0 });
  }
  for (const a of [-1, 1]) { K.beam([a * h, 4.1, -h - 0.3], [a * h, 4.1, h + 0.3], 0.14, 0.16); K.beam([-h - 0.3, 4.1, a * h], [h + 0.3, 4.1, a * h], 0.14, 0.16); }
  // ladder
  for (const s of [-0.35, 0.35]) K.beam([s, -0.1, h + 1.1], [s, y + 0.1, h + 0.3], 0.08, 0.1);
  for (let i = 1; i < 6; i++) { const t = i / 6; K.box(0, t * y, h + 1.1 - t * 0.8, 0.7, 0.06, 0.08, { b: 0 }); }
  roof(K, 2.1, 2.2, 4.05, 1.3, 0xc85a3a, 0xd8783e);
  K.mat(PAL.timber, 'planks'); for (const s of [-1, 1]) { K.push(s * h, 0, 0, HP); K.extrude([[-1.9, 4.15], [1.9, 4.15], [0, 5.3]], -0.04, 0.04, { b: 0 }); K.pop(); }
  K.push(0.4, y + 0.08, 0.6, 0.3); telescope(K); K.pop();
  lantern(K, -1.0, 3.7, h, 1.2);
  K.mat(PAL.timber, 'wood'); K.rod([0, 5.3, 0], [0, 7, 0], 0.05, 0.035, 6);
  W.push(0.03, 6.65, 0); flag(W, 1.3, 0.6, 0xe8503e, { pennant: true }); W.pop();
  C.rect(0, 0, 1.7, 1.7, 0, 5);
}

export function telescope(K) {
  K.mat(PAL.timber, 'wood'); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [0, 1.25, 0], 0.03, 0.025, 5); }
  K.mat(PAL.brass, 'plain', FX.gloss); K.rod([0, 1.22, -0.4], [0, 1.42, 0.55], 0.06, 0.11, 10, { bottom: true });
  K.mat(0x7a4a30, 'wood'); K.rod([0, 1.28, -0.1], [0, 1.35, 0.22], 0.095, 0.105, 10);
}

// ---------------- mill meadow ----------------
export function sacks(K) {
  for (const [x, y, z, s] of [[0, 0.3, 0, 1], [0.6, 0.28, 0.15, 0.95], [0.3, 0.78, 0.05, 0.9], [-0.55, 0.26, 0.3, 0.85]]) {
    K.mat(K.vary(0xe6d4ac, 0.06), 'cloth'); K.ball(x, y, z, 0.36 * s, 0.32 * s, 0.28 * s, 8, 6, { wob: 0.1, ao: 0.35 });
    K.ball(x, y + 0.34 * s, z, 0.1, 0.09, 0.1, 6, 4);
    K.mat(0xa8503a, 'rope'); K.cyl(x, y + 0.25 * s, z, 0.09, 0.09, 0.04, 6);
  }
}

// ---------------- grove ----------------
/** Small wayside shrine on a mossy plinth. */
export function shrine(C) {
  const { K, W } = C;
  K.mat(0xa8a090, 'masonry'); K.box(0, -0.6, 0, 2.8, 2.1, 2.4, { b: 0.06, ao: 0.3 });
  K.mat(0xc4b8a4, 'stone'); K.box(0, 0.52, -0.1, 2.1, 0.2, 1.8, { b: 0.05 }); K.box(0, -0.2, 1.4, 1.6, 1.0, 0.5, { b: 0.05 });
  K.mat(0x78a848, 'leaf', FX.leaf); for (const [x, z, r] of [[-1.1, 0.9, 0.45], [1.2, -0.8, 0.5], [1.0, 1.0, 0.3], [-0.9, -0.9, 0.4]]) K.ball(x, 0.45, z, r, 0.1, r * 0.8, 8, 4, { wob: 0.2 });
  // cabinet
  K.mat(0x9a6440, 'planks'); K.box(0, 1.25, -0.25, 1.3, 1.3, 1.0, { b: 0.03, ao: 0.25 });
  K.mat(0x3a2a24); K.extrude(archPts(0.8, 0.9, 0.3, 8).map(([a, b]) => [a, b + 0.75]), 0.25, 0.27, { b: 0 });
  K.mat(0x9fe8b0, 'plain', FX.glow); K.ball(0, 1.15, 0.3, 0.16, 0.22, 0.12, 10, 7);
  K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(0, 0.78, 0.32, [[0.16, 0], [0.2, 0.08], [0.12, 0.16], [0, 0.16]], 10);
  K.mat(RED, 'wood');
  for (const s of [-1, 1]) { K.cyl(s * 0.85, 0.6, 0.55, 0.09, 0.08, 1.5, 8); K.cyl(s * 0.85, 0.6, -0.85, 0.09, 0.08, 1.5, 8); }
  K.box(0, 2.05, 0.55, 2.0, 0.14, 0.14); K.box(0, 2.05, -0.85, 2.0, 0.14, 0.14);
  for (const s of [-1, 1]) K.box(s * 0.85, 2.05, -0.15, 0.14, 0.14, 1.8);
  K.push(0, 0, -0.15, HP);
  roof(K, 1.25, 1.4, 2.05, 0.95, 0x3f7a68, 0x4f8f70);
  K.mat(0x9a6440, 'planks'); for (const s of [-1, 1]) { K.push(s * 0.72, 0, 0, HP); K.extrude([[-1.1, 2.1], [1.1, 2.1], [0, 2.95]], -0.04, 0.04, { b: 0 }); K.pop(); }
  K.mat(PAL.brass, 'plain', FX.gloss); for (const s of [-1, 1]) K.ball(s * 1.35, 3.1, 0, 0.12, 0.14, 0.12, 8, 5);
  K.pop();
  // rope with paper streamers
  K.mat(PAL.rope, 'rope'); K.tube(sag([-0.85, 1.95, 0.68], [0.85, 1.95, 0.68], 0.18, 8), 0.06, 6);
  for (const x of [-0.5, 0, 0.5]) { W.push(x, 1.8 + Math.abs(x) * 0.15, 0.72); clothPanel(W, 0.14, 0.36, 0xfffaf0, { nu: 1, nv: 3, amp: 0.08 }); W.pop(); }
  // offerings
  pot(K, -1.15, 0.45, 0.95, 0.9, FLOWERS[3]); pot(K, 1.15, 0.45, 0.95, 0.9, FLOWERS[2]);
  K.mat(0xe8402e, 'plain', FX.gloss); for (let i = 0; i < 3; i++) K.ball(-0.15 + i * 0.15, 0.7, 0.6, 0.08, 0.075, 0.08, 6, 4);
  C.rect(0, 0, 1.4, 1.25, 0, 3);
}

/** Timber gate spanning X, hung with a sacred rope. */
export function groveGate(C, span = 2.1) {
  const { K, W } = C, h = 4.3;
  for (const s of [-1, 1]) {
    K.mat(0x9a9488, 'stone'); K.cyl(s * span, -1.2, 0, 0.36, 0.3, 1.6, 8, { k0: 0.7 });
    K.mat(RED, 'wood'); K.cyl(s * span, 0.3, 0, 0.17, 0.14, h - 0.2, 10, { k0: 0.8 });
    C.circ(s * span, 0, 0.3);
  }
  K.mat(RED, 'wood'); K.box(0, h - 0.55, 0, span * 2 + 0.9, 0.18, 0.16); K.box(0, h - 0.25, 0, 0.2, 0.5, 0.14);
  K.box(0, h, 0, span * 2 + 1.3, 0.2, 0.26);
  const top = Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return [u * (span + 1), h + 0.2 + u * u * 0.28, 0]; });
  K.mat(0x3f5a55, 'wood'); for (let i = 0; i < 8; i++) K.beam(top[i], top[i + 1], 0.4, 0.16, { ext: 0.04, b: 0.02 });
  K.mat(PAL.rope, 'rope'); K.tube(sag([-span, h - 0.7, 0.12], [span, h - 0.7, 0.12], 0.25, 10), (t) => 0.05 + Math.sin(t * Math.PI) * 0.06, 6);
  for (let i = -2; i <= 2; i++) { const u = i / 2.6; W.push(u * span, h - 0.75 - 0.25 * (1 - u * u), 0.14); clothPanel(W, 0.16, 0.42, 0xfffaf0, { nu: 1, nv: 3, amp: 0.1 }); W.pop(); }
}

// ---------------- woods and cove ----------------
/** Fallen trunk wedged across the path between two snapped trunks, spanning X. */
export function trunkArch(C, span = 3) {
  const { K } = C, lo = -span - 1.3, hi = span + 1.2;
  const snag = (x, z, h, r) => {
    K.mat(0x76563f, 'wood'); K.lathe(x, -0.8, z, [[r * 1.7, 0, 0.6], [r * 1.15, 1.3, 0.85], [r, h * 0.6 + 0.8], [r * 0.92, h + 0.8]], 10);
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + x; K.rod([x + Math.cos(a) * r * 0.6, h - 0.2, z + Math.sin(a) * r * 0.6], [x + Math.cos(a) * r * 0.75, h + 0.25 + (i % 3) * 0.22, z + Math.sin(a) * r * 0.75], r * 0.35, 0.02, 5); }
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; K.tube([[x, 0.5, z], [x + Math.cos(a) * r * 1.6, 0.1, z + Math.sin(a) * r * 1.6], [x + Math.cos(a) * r * 2.6, -0.3, z + Math.sin(a) * r * 2.6]], (t) => r * (0.5 - t * 0.35), 6); }
  };
  snag(lo, 0.5, 2.9, 0.55); snag(hi, -0.4, 4.3, 0.6);
  const a = [lo - 1.8, 2.75, 0.7], b = [hi + 2.0, 5.0, -0.6], tilt = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const at = (t, dy = 0, dz = 0) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + dy, a[2] + (b[2] - a[2]) * t + dz];
  K.mat(0x7e5c44, 'wood'); K.rod(a, b, 0.45, 0.32, 10, { bottom: true });
  K.rod(at(0.4), at(0.5, 1.2, 0.5), 0.13, 0.05, 6); K.rod(at(0.62), at(0.7, 0.9, -0.9), 0.11, 0.05, 6);
  K.mat(0x78a848, 'leaf', FX.leaf);
  for (const t of [0.2, 0.35, 0.55, 0.75]) { const [x, y, z] = at(t, 0.4 - t * 0.12); K.push(x, y, z, 0.1, 0, tilt); K.ball(0, 0, 0, 0.9, 0.13, 0.32, 8, 4, { wob: 0.25 }); K.pop(); }
  for (const t of [0.36, 0.48, 0.6]) { const [x, y, z] = at(t, -0.3); for (let k = 0; k < 4; k++) leaf(K, x + k * 0.12, y, z + 0.15, k * 1.7, 0.5 + (k % 2) * 0.25, 0.16, -0.7, 0.3, 0x5a9a3c, 0.06); }
  bush(K, lo + 1.0, 0.4, 1.0, 0.7, { flowers: FLOWERS[0], nf: 8, fs: 0.12 });
  bush(K, hi - 1.0, 0.3, 0.6, 0.6, { flowers: FLOWERS[0], nf: 6, fs: 0.12 });
}

export function driftwood(K, len = 2.6, r = 0.2) {
  K.mat(K.vary(K.pick(DRIFT), 0.06), 'wood');
  K.tube(curve([[-len / 2, r * 0.5, 0], [-len / 6, r * 0.8, 0.12], [len / 6, r * 0.7, -0.05], [len / 2, r * 0.4, 0.1]], 8), (t) => r * (1 - t * 0.55), 7);
  K.rod([len * 0.1, r, 0], [len * 0.3, r * 2.6, 0.3], r * 0.4, r * 0.15, 5);
  K.rod([-len * 0.2, r, 0.05], [-len * 0.05, r * 1.2, -0.6], r * 0.35, r * 0.12, 5);
}

/** Old fishing boat drawn up on the sand, hull along X, with a patched sail. */
export function wreck(C) {
  const { K, W } = C;
  K.push(0, 0.25, 0, HP, 0.06, 0.22, 2.1); rowboat(K, 0x4a86a8); K.pop();
  K.mat(0x8a6a50, 'wood'); K.rod([0.3, 0.4, 0.2], [0.9, 6.2, -0.9], 0.13, 0.08, 8);
  K.rod([0.45, 2.0, -0.1], [-2.6, 2.3, 0.3], 0.07, 0.05, 6);
  // torn sail between mast and boom
  W.mat(0xf2e6cc, 'cloth', FX.cloth); W.phase = 0.4;
  W.swayFn = (x) => Math.max(0, 0.4 - x) * 0.08;
  W.cells(6, 6, (u, v) => {
    const top = [0.85, 5.8, -0.82], a = [0.45, 2.1, -0.1], b = [-2.5, 2.4, 0.28], tear = v < 0.3 && u > 0.7 ? 0.85 : 1, uu = u * tear;
    const p = [0, 1, 2].map((i) => { const base = a[i] + (b[i] - a[i]) * uu; return base + (top[i] - base) * v * 0.98; });
    p[2] += Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.35; return p;
  }, (i, j) => (j === 2 ? 0xd8604a : i === 1 && j === 4 ? 0xc8b48c : 0xf2e6cc), { n: () => [0, 0.3, 1] });
  W.swayFn = null;
  W.push(0.9, 6.0, -0.88, Math.PI); flag(W, 1.1, 0.4, 0x3a8ab8, { pennant: true }); W.pop();
  K.mat(PAL.rope, 'rope'); K.tube([[0.85, 5.9, -0.85], [3.3, 1.3, 0.1]], 0.02, 3); K.tube([[0.85, 5.9, -0.85], [-3.2, 1.3, 0.1]], 0.02, 3);
  // life ring
  K.push(-0.8, 1.0, 1.35, 0, -0.25);
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xfff8ee : 0xe8503e, 'plain', FX.gloss); K.push(0, 0, 0, 0, 0, (i * TAU) / 8); K.torus(0, 0, 0, 0.34, 0.1, 4, 6, TAU / 8); K.pop(); }
  K.pop();
  K.push(2.6, -0.05, 1.9, 0.4); barrel(K, 0.9, 0x9a7a5a); K.pop();
  K.push(3.4, -0.05, 1.2, 0.9); crate(K, 0.7, 0xb09a80); K.pop();
  C.rect(0, 0, 3.2, 1.3, 0, 2); C.circ(2.6, 1.9, 0.4); C.circ(3.4, 1.2, 0.45);
}

/** Lean-to of driftwood and sailcloth. */
export function shelter(C) {
  const { K, W } = C;
  K.mat(DRIFT[1], 'wood');
  for (const s of [-1, 1]) { K.rod([s * 1.5, -0.4, 0.9], [s * 1.45, 2.5, 0.85], 0.08, 0.06, 6); K.rod([s * 1.5, -0.4, -1.1], [s * 1.5, 1.5, -1.1], 0.08, 0.06, 6); }
  K.rod([-1.8, 2.35, 0.86], [1.8, 2.4, 0.86], 0.07, 0.06, 6, { bottom: true }); K.rod([-1.7, 1.4, -1.1], [1.7, 1.4, -1.1], 0.07, 0.06, 6, { bottom: true });
  W.mat(0xffffff, 'cloth', FX.cloth);
  W.cells(8, 4, (u, v) => [(u - 0.5) * 3.4, 2.45 - v * 1.0 - Math.sin(u * Math.PI) * 0.12 - Math.sin(v * Math.PI) * 0.1, 1.1 - v * 2.5], (i) => (i % 2 ? 0xfff4e0 : 0x4aa0b8), { n: () => [0, 1, -0.3] });
  for (let i = 0; i < 9; i++) { K.mat(K.vary(K.pick(DRIFT), 0.06), 'wood'); K.rbox(-1.4 + i * 0.35, 0.6, -1.15, 0.3, 1.7 + K.rnd(-0.2, 0.1), 0.06, 0, 0, K.rnd(-0.05, 0.05), { b: 0.01 }); }
  K.mat(0xe8a04a, 'gingham'); K.box(0, 0.06, -0.1, 2.2, 0.12, 1.5, { b: 0.02 });
  K.push(-0.9, 0, -0.6, 0.2); crate(K, 0.6, 0xb09a80); K.pop();
  lantern(K, 1.1, 2.0, 0.9, 1.1);
  C.rect(0, -0.2, 1.5, 1.0, 0, 2);
}

export function sandcastle(K) {
  K.push(0, 0, 0, 0, 0, 0, 0.8);
  K.mat(0xd8b888, 'soil');
  K.box(0, 0.15, 0, 1.1, 0.5, 1.1, { b: 0.08, ao: 0.2 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { K.cyl(a * 0.55, -0.1, b * 0.55, 0.24, 0.2, 0.8, 8); K.cyl(a * 0.55, 0.7, b * 0.55, 0.22, 0, 0.3, 8); }
  K.cyl(0, 0.3, 0, 0.3, 0.25, 0.8, 10); K.cyl(0, 1.1, 0, 0.28, 0, 0.4, 10);
  K.mat(0x8a7050); K.extrude(archPts(0.26, 0.3, 0.13, 6), 0.54, 0.57, { b: 0 });
  K.mat(PAL.timber, 'wood'); K.rod([0, 1.4, 0], [0, 1.9, 0], 0.012, 0.012, 3);
  K.mat(0xe8503e); K.extrude([[0, 1.9], [0.28, 1.82], [0, 1.74]], -0.01, 0.01, { b: 0 });
  K.pop();
}

export function starfish(K, x, y, z, r, col) {
  K.push(x, y, z, K.R() * 6, -HP);
  K.mat(col, 'clay');
  K.extrude(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, q = i % 2 ? r * 0.4 : r; return [Math.cos(a) * q, Math.sin(a) * q]; }), -0.03, 0.04, { b: 0.02 });
  K.pop();
}

