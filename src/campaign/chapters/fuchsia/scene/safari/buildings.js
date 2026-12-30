import { PAL, wall, hole, windowUnit, roundWindow, door, bush, tuft, flower, leaf, stoneWall, gableRoof, gableFill, chimney } from '../../../../../hd/town/parts.js';
import { barrel, crate } from '../../../../../hd/town/props.js';
import { facade, allSides, logWall, gableZ, sign, ivy, rock, flagPole, bunting, disc } from '../../../../../hd/world/civic/common.js';
import { CFX } from '../../../../../hd/world/civic/mat.js';
import { C, TAU, HP, Q, seg, log, post, lashing, thatchRoof, thatchCone, thatchSlope, deck, rail, jar, fruitBasket, glowLamp, lampString, logBench, campChair, curve, mul, mix, FX } from './kit.js';

// Exteriors of the rest huts and the Secret House. Door on local +Z.

const SIGN = { bg: '#6a4028', fg: '#ffe8b8', edge: '#e0a848', style: 'round', size: 0.62 };

/** Painted zigzag band on the XY plane. */
function zigzag(K, x0, x1, y, h, c1, c2, z = 0.02) {
  K.mat(c2, 'plaster'); K.face([[x0, y, z], [x1, y, z], [x1, y + h, z], [x0, y + h, z]], [0, 0, 1]);
  K.mat(c1, 'plaster');
  const n = Math.max(1, Math.round((x1 - x0) / (h * 1.3))), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const a = x0 + i * w; K.face([[a, y, z + 0.01], [a + w, y, z + 0.01], [a + w / 2, y + h, z + 0.01]], [0, 0, 1]); }
  K.mat(mul(c1, 0.6), 'plain');
  for (const yy of [y - 0.03, y + h + 0.03]) K.box((x0 + x1) / 2, yy, z, x1 - x0, 0.05, 0.03, { b: 0 });
}

/** Window with a propped-open wooden flap. */
function flapWindow(K, h, trim, lit) {
  windowUnit(K, h.x, h.y, h.w, h.h, { trim, lit, cols: 3, rows: 2, reveal: C.logDark });
  K.mat(C.logLight, 'planks'); K.rbox(h.x, h.y1 + 0.12, 0.42, h.w + 0.3, 0.06, 0.85, 0.35);
  K.mat(C.logDark, 'wood'); for (const s of [-1, 1]) K.rod([h.x + s * (h.w / 2 + 0.05), h.y0, 0.1], [h.x + s * (h.w / 2 + 0.05), h.y1 - 0.02, 0.78], 0.025, 0.025, 4);
}

const HUTS = {
  fuch_rest_c: { wall: 0xe8c898, band: C.rust, band2: C.cream, door: 0x5a7a48, cloth: C.rust, stone: [0xc0a080, 0xb09070, 0xccb090], flowers: [0xff8a3a, 0xffc93a, 0xfff0d0] },
  fuch_rest_e: { wall: 0xd89a70, band: 0x3a6a78, band2: 0xf0d8b0, door: 0x3a6a78, cloth: C.ochre, stone: [0xb86a48, 0xa85a3c, 0xc88058], flowers: [0xff5a3a, 0xffb030, 0xfff0d0] },
  fuch_rest_n: { wall: 0xe0c8a0, band: 0x6a7a3a, band2: 0xf4e8c8, door: 0xa8502e, cloth: C.teal, stone: [0xb0a088, 0xa09078, 0xc0b098], flowers: [0xc890ff, 0xfff0d0, 0xffc93a] },
};

// ================================================================ rest hut
export function resthouse(S, b) {
  const { K } = S, st = HUTS[b.id] || HUTS.fuch_rest_c;
  const hw = b.w / 2 - 0.5, hd = b.d / 2 - 0.9, F0 = 0.35, H = 3.1, zc = -0.6;
  // raised deck filling the footprint
  deck(K, -b.w / 2, b.w / 2, -b.d / 2, b.d / 2, F0, { skirt: 0.9 });
  for (let i = 0; i < 2; i++) { K.mat(K.vary(C.deck, 0.06), 'wood'); K.box(0, F0 - 0.2 - i * 0.14, b.d / 2 + 0.2 + i * 0.35, 2.4, 0.3, 0.4, { b: 0.02 }); }
  K.push(0, 0, zc);
  // stone footing and mud walls
  allSides(K, hw, hd, (w, i) => {
    K.push(0, 0, 0.04); stoneWall(K, -w, w, F0, F0 + 0.5, { row: 0.25, cols: st.stone, col: st.stone[0], d: 0.08, skip: (x) => i === 0 && Math.abs(x) < 0.9 }); K.pop();
    const D = hole(0, F0 + 1.15, 1.5, 2.3);
    const ws = i === 0 ? [hole(-2.25, 1.95, 1.1, 1.0), hole(2.25, 1.95, 1.1, 1.0)] : i === 2 ? [hole(-1.6, 1.95, 1.1, 1.0), hole(1.6, 1.95, 1.1, 1.0)] : [hole(0, 1.95, 1.2, 1.0)];
    K.mat(st.wall, 'plaster'); wall(K, -w, w, F0, H, i === 0 ? [D, ...ws] : ws);
    if (i === 0) door(K, 0, F0, 1.5, 2.3, { col: st.door, frame: C.logDark, wall: st.wall, rise: 0.45 });
    ws.forEach((h, k) => flapWindow(K, h, C.log, (k + i) % 2 === 0));
    const spans = i === 0 ? [[-w, -1.0], [1.0, w]] : [[-w, w]];
    for (const [a, c] of spans) zigzag(K, a, c, F0 + 0.6, 0.28, st.band, st.band2);
    zigzag(K, -w, w, H - 0.32, 0.22, st.band, st.band2);
    // timber posts
    K.mat(C.log, 'wood');
    for (const x of i === 0 ? [-w, -1.25, 1.25, w] : [-w, w]) K.cyl(x, F0, 0.06, 0.13, 0.12, H - F0, 8, { b: 0 });
  });
  K.pop();
  // veranda posts
  const fz = b.d / 2 - 0.15, ex = b.w / 2 - 0.15;
  for (const x of [-ex, -1.5, 1.5, ex]) { post(K, x, fz, 3.0, 0.12, C.log, F0); lashing(K, x, 2.55, fz, 0.11); }
  for (const s of [-1, 1]) {
    post(K, s * ex, -fz, 3.0, 0.12, C.log, F0);
    log(K, [s * ex, 2.9, -fz], [s * ex, 2.9, fz], 0.11, C.logDark);
    rail(K, [s * ex, fz], [s * 1.5, fz], F0, 0.85);
    rail(K, [s * ex, fz], [s * ex, zc + hd], F0, 0.85, { cross: false });
  }
  log(K, [-ex - 0.2, 2.95, fz], [ex + 0.2, 2.95, fz], 0.13, C.logDark);
  log(K, [-ex - 0.2, 2.95, -fz], [ex + 0.2, 2.95, -fz], 0.13, C.logDark);
  // great hipped thatch
  const R = thatchRoof(K, b.w / 2 + 0.9, b.d / 2 + 0.9, 2.95, 3.6, { round: 1.6, courses: 6, flare: 0.3, thick: 0.36 });
  // eyebrow gable over the door carrying the sign
  K.push(0, 0, fz + 1.0);
  K.mat(C.logLight, 'boards'); K.extrude([[-1.7, 3.0], [1.7, 3.0], [0, 4.75]], -2.5, 0.05);
  for (const s of [-1, 1]) { K.push(0, 0, -1.3, s * HP); thatchSlope(K, -1.7, 1.7, 0, 5.0, 2.15, 3.0); K.pop(); }
  sign(S, 'REST HOUSE', 0, 3.4, 0.08, 2.3, 0.5, { ...SIGN, frame: C.logDark, tex: 'wood', f: 0.07 });
  K.mat(C.logDark, 'wood'); K.box(0, 3.0, 0.05, 3.6, 0.16, 0.2);
  disc(K, 0, 4.1, 0.05, 0.22, 0.06, 12);
  K.mat(st.cloth, 'plain'); disc(K, 0, 4.1, 0.1, 0.16, 0.04, 12);
  K.pop();
  // hanging lamps and bunting
  for (const s of [-1, 1]) glowLamp(K, s * 2.7, 2.85, fz, 1.1, 0xffb45a, 0.25);
  bunting(S, [-ex, 2.75, fz + 0.15], [-1.5, 2.75, fz + 0.15], 0.25, 5, [st.cloth, C.cream, C.ochre]);
  bunting(S, [1.5, 2.75, fz + 0.15], [ex, 2.75, fz + 0.15], 0.25, 5, [st.cloth, C.cream, C.ochre]);
  // veranda life
  K.push(-2.6, F0, zc + hd + 0.5); logBench(K, 1.6); K.mat(st.cloth, 'cloth'); K.ball(0.4, 0.6, -0.05, 0.25, 0.12, 0.18, 8, 5); K.pop();
  jar(K, 3.3, F0, zc + hd + 0.45, 1.1); jar(K, 2.7, F0, zc + hd + 0.4, 0.8, 0xc88a50); fruitBasket(K, 2.1, F0, zc + hd + 0.55, 0.9);
  // chimney
  const sc = { cols: st.stone, col: st.stone[0], row: 0.32, pots: false };
  S.smoke.push(chimney(K, -2.2, -1.6, 3.5, R.top + 0.3, 0.8, 0.8, sc));
  // yard
  S.put(b.w / 2 + 0.7, -0.8, 0, (P) => { barrel(P.K, 1); P.circ(0, 0, 0.4); });
  S.put(b.w / 2 + 0.75, 0.3, 0.3, (P) => { crate(P.K, 0.8); P.K.push(0, 0.8, 0, 0.5); crate(P.K, 0.55); P.K.pop(); P.circ(0, 0, 0.5); });
  S.put(-b.w / 2 - 1.6, 1.2, -0.6, (P) => {
    // shade parasol and table
    const k = P.K;
    post(k, 0, 0, 2.5, 0.07, C.log);
    thatchCone(k, 0, 2.35, 0, 1.7, 1.0, { courses: 3, thick: 0.15 });
    k.mat(C.logLight, 'wood'); k.cyl(0, 0.72, 0, 0.7, 0.7, 0.08, 14, { bottom: true }); k.cyl(0, 0, 0, 0.2, 0.15, 0.72, 8);
    k.mat(0xfff0a0, 'plain', FX.gloss); k.cyl(0.3, 0.8, 0.2, 0.1, 0.09, 0.26, 8); k.cyl(-0.25, 0.8, 0.3, 0.05, 0.06, 0.13, 6); k.cyl(0.1, 0.8, -0.35, 0.05, 0.06, 0.13, 6);
    for (const a of [0.6, 2.6, 4.4]) { k.push(Math.sin(a) * 1.15, 0, Math.cos(a) * 1.15, a + Math.PI); campChair(k, st.cloth); k.pop(); }
    P.circ(0, 0, 1.3); P.mow(0, 0, 1.4, 1.4, 0, 0.2);
  });
  flagPole(S, b.w / 2 + 0.8, 0, b.d / 2 + 0.6, 5.2, 1.5, 0.9, [st.cloth, C.cream, C.olive], { pole: C.log, r: 0.08 });
  S.circ(b.w / 2 + 0.8, b.d / 2 + 0.6, 0.15);
  for (const s of [-1, 1]) bush(K, s * 2.8, 0.3, b.d / 2 + 0.45, 0.5, { sx: 1.6, col: 0x6a8a3a, flowers: st.flowers, nf: 10 });
  return 7;
}

// ================================================================ Secret House
/** Porch deck in the house's frame; the scene raises the walking surface onto it. */
export const PORCH = { hw: 4.2, z0: 3.4, z1: 8.6, y: 0.16 };

function surfboard(K, len, c1, c2) {
  const pts = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, w = 0.32 * Math.pow(Math.sin(Math.PI * Math.min(0.999, t * 0.92 + 0.08)), 0.7); pts.push([w, t * len]); }
  const outline = [...pts, ...pts.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  K.mat(c1, 'plain', CFX.enamel); K.extrude(outline, -0.04, 0.04, { b: 0.03 });
  K.mat(c2, 'plain', CFX.enamel); K.box(0, len * 0.48, 0.045, 0.07, len * 0.85, 0.01, { b: 0 });
  K.box(0, len * 0.62, 0.045, 0.55, 0.12, 0.01, { b: 0 }); K.box(0, len * 0.7, 0.045, 0.5, 0.06, 0.01, { b: 0 });
}

function mossCap(K, x, y, z, r, n = 3) {
  for (let i = 0; i < n; i++) {
    K.mat(K.vary(mix(0x4a7a38, 0x7aa040, K.R()), 0.1), 'leaf', FX.leaf);
    const a = K.R() * TAU, d = i ? r * 0.6 : 0;
    tuft(K, x + Math.cos(a) * d, y, z + Math.sin(a) * d, r * (i ? 0.6 : 0.9), r * 0.28, r * (i ? 0.6 : 0.9), Math.round(10 * Q));
  }
}

function vine(K, x, y, z, len, flowers) {
  const pts = []; const ph = K.R() * 6;
  for (let i = 0; i <= 6; i++) pts.push([x + Math.sin(i + ph) * 0.08, y - (len * i) / 6, z + Math.cos(i * 0.7 + ph) * 0.06]);
  K.mat(0x4a6a30, 'plain', FX.leaf); K.tube(pts, 0.02, 3);
  const n = Math.round(len * 6 * Q);
  for (let i = 0; i < n; i++) {
    const t = i / n, px = x + Math.sin(t * 6 + ph) * 0.08, py = y - len * t;
    leaf(K, px, py, z, K.R() * TAU, 0.24 * (1 - t * 0.4), 0.16, 0.2, 1.0, mix(PAL.leafDark, PAL.leafLight, K.R() * 0.7), 0.05);
    if (flowers && i % 4 === 1) flower(K, px, py, z + 0.12, 0.1, K.pick(flowers), [0, 0.2, 1]);
  }
}

function shroom(K, x, y, z, s, col) {
  K.mat(0xf0e4c8); K.cyl(x, y, z, 0.06 * s, 0.05 * s, 0.25 * s, 6, { b: 0 });
  K.mat(col, 'plain', CFX.lamp); K.lathe(x, y + 0.22 * s, z, [[0, 0], [0.18 * s, 0], [0.15 * s, 0.08 * s], [0.07 * s, 0.14 * s], [0, 0.15 * s]], 8);
}

export function secrethouse(S, b) {
  const { K } = S, hw = b.w / 2 - 0.3, hd = b.d / 2 - 0.3, F0 = 0.5, H = 3.6;
  const wood = 0x7a5a40, dark = 0x54402e, roof = { col: 0x3f7a78, alt: 0x6a8a50, trim: dark, barge: 0x6a5038, under: dark, ridge: 0x35605e, round: 0.8, arch: 0.05, tw: 0.55, step: 0.42, thick: 0.3, flare: 0.7 };
  const blooms = [0xffd860, 0xfff4e0, 0xff9a6a], stones = [0x8a8a78, 0x7a8070, 0x9a9480];

  // stone footing
  K.mat(0x5a5a50, 'stone'); K.box(0, -0.4, 0, hw * 2 + 0.2, 1.8, hd * 2 + 0.2, { b: 0 });
  allSides(K, hw + 0.1, hd + 0.1, (w) => stoneWall(K, -w, w, -0.1, F0, { row: 0.3, cols: stones, col: stones[0], d: 0.1 }));
  // log walls
  const D = hole(0, F0 + 1.2, 1.6, 2.4);
  allSides(K, hw, hd, (w, i) => {
    const ws = i === 0 ? [hole(-2.6, 2.1, 1.2, 1.2), hole(2.6, 2.1, 1.2, 1.2)] : i === 2 ? [hole(0, 2.1, 1.4, 1.1)] : [hole(0.6, 2.1, 1.1, 1.1)];
    logWall(K, -w, w, F0, H, wood, i === 0 ? [D, ...ws] : ws, 0.35);
    if (i === 0) { K.push(0, 0, 0.12); door(K, 0, F0, 1.6, 2.4, { col: 0x2f7a80, frame: dark, wall: wood, wallTex: 'wood', rise: 0.75 }); K.pop(); }
    for (const h of ws) { K.push(0, 0, 0.14); windowUnit(K, h.x, h.y, h.w, h.h, { trim: 0xd8c090, lit: true, shutter: 0x2f7a80, sw: 0.45, flowers: i === 0 ? blooms : null, boxCol: dark, curtain: 0xe8a060 }); K.pop(); }
    if (i) { K.push(0, 0, 0.15); ivy(K, -w + 0.8, 0.3, 3.2, 1.2, blooms); ivy(K, w - 1, 0.3, 2.2, 0.9); K.pop(); }
  });

  // steep mossy roof with a front cross gable
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 4.2, over: 1.0, gover: 0.8, sagY: 0.35, ...roof });
  for (const i of [1, 3]) facade(K, i, hw, hd, () => {
    K.mat(0x9a7a58, 'boards'); gableFill(K, R, hd, H, hw);
    K.mat(dark, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.3, 0.3, 0.24);
    roundWindow(K, 0, H + 1.5, 0.6, { trim: 0xd8c090, frame: dark, lit: true, spokes: true });
  });
  const gw = 2.1, gy = H + 0.6;
  K.push(0, 0, hd - 1.2);
  const G = gableZ(K, { hl: 1.8, hd: gw, y: gy, rise: 3.0, over: 0.6, x0: -2.6, x1: 1.5, barge1: false, sagY: 0.1, ...roof });
  K.pop();
  K.push(0, 0, hd + 0.75);
  K.mat(0x9a7a58, 'boards'); wall(K, -gw, gw, H - 0.1, gy); gableFill(K, G, gw, gy, 0);
  for (const s of [-1, 1]) K.face([[s * gw, H - 0.1, 0], [s * gw, H - 0.1, -3], [s * gw, gy, -3], [s * gw, gy, 0]], [s, 0, 0], 0.85);
  K.mat(dark, 'wood'); K.box(0, gy, 0.06, gw * 2 + 0.2, 0.24, 0.2); for (const s of [-1, 1]) K.box(s * gw, (H + gy) / 2, 0.05, 0.24, gy - H + 0.2, 0.24);
  // great round window like an eye in the gable
  roundWindow(K, 0, gy + 1.05, 0.85, { trim: 0xd8c090, frame: dark, lit: true, spokes: true });
  K.mat(0xe0aa48, 'plain', FX.gloss); K.torus(0, gy + 1.05, 0.1, 1.02, 0.05, 24, 5);
  // crossed carved finials
  K.mat(dark, 'wood'); for (const s of [-1, 1]) K.tube(curve([[s * 0.6, gy + 2.6, 0.7], [0, gy + 3.3, 0.7], [-s * 0.5, gy + 4.0, 0.7], [-s * 0.9, gy + 4.1, 0.7]], 8), (t) => 0.12 - t * 0.05, 6, { cap: true });
  K.pop();
  // moss and flowers on the roof
  for (let i = 0; i < Math.round(16 * Q); i++) {
    const x = K.rnd(-hw, hw), zz = K.rnd(0.6, hd + 0.5), s = i % 3 ? 1 : -1;
    if (s > 0 && Math.abs(x) < gw + 0.6) continue;
    mossCap(K, x, R.Y(x, zz) + 0.38, s * zz, K.rnd(0.5, 1.0));
    if (i % 3 === 0) for (let k = 0; k < 4; k++) flower(K, x + K.rnd(-0.4, 0.4), R.Y(x, zz) + 0.62, s * zz + K.rnd(-0.3, 0.3), 0.12, K.pick(blooms), [0, 1, s * 0.5]);
  }
  for (let i = 0; i < 6; i++) mossCap(K, -hw + i * 1.7, R.top + 0.05, 0, 0.7, 2);

  // crooked lookout turret
  const tX = hw + 0.6, tZ = 0.6;
  K.push(tX, 0, tZ, Math.PI);
  K.mat(stones[0], 'masonry'); K.lathe(0, -1, 0, [[1.75, 0, 0.7], [1.6, 2], [1.45, 5.5], [1.5, 6.2]], 14);
  K.mat(wood, 'boards'); K.lathe(0, 5.2, 0, [[1.5, 0], [1.85, 0.4, 0.8], [1.85, 2.4], [1.9, 2.5]], 14);
  for (let i = 0; i < 5; i++) { K.push(0, 0, 0, i * 1.2566 + 0.3); K.push(0, 0, 1.84); roundWindow(K, 0, 6.6, 0.42, { trim: 0xd8c090, frame: dark, lit: i % 2 === 0 }); K.pop(); K.pop(); }
  K.mat(dark, 'wood'); for (const y of [5.6, 7.6]) K.lathe(0, y - 0.1, 0, [[1.92, 0], [1.92, 0.2]], 14);
  // witch-hat roof leaning over
  const hat = (t) => [0.9 * t * t, 7.6 + t * 5.2, 2.6 * Math.pow(1 - t, 1.5) + 0.05];
  K.mat(0x3a7478, 'shingle');
  K.grid(seg(20, 12), 12, (u, v) => { const [ox, y, r] = hat(v), a = -u * TAU, rib = 1 + 0.04 * Math.sin(v * 60); return [ox + Math.cos(a) * r * rib, y, Math.sin(a) * r * rib, 0.8 + 0.25 * ((v * 10) % 1)]; }, { su: 12, sv: 6 });
  K.mat(dark, 'wood'); K.lathe(0, 7.6, 0, [[0, 0.1, 0.6], [2.6, 0, 0.8]], 16);
  mossCap(K, 0.8, 8.3, 1.4, 0.6, 2); mossCap(K, -1.2, 8.1, 1.0, 0.5, 2);
  K.mat(0xe0aa48, 'plain', FX.gloss); K.cyl(0.9, 12.6, 0, 0.04, 0.03, 1.4, 6); K.ball(0.9, 12.9, 0, 0.16, 0.16, 0.16, 8, 6);
  // weathervane shaped like a wave
  S.spin(0.9, 13.8, 0, [0, 1, 0], 0.5, (k) => {
    k.mat(0xe0aa48, 'plain', FX.gloss); k.rod([-0.8, 0, 0], [0.8, 0, 0], 0.03, 0.03, 5, { bottom: true });
    k.extrude([[0.8, 0.15], [1.1, 0], [0.8, -0.15]], -0.02, 0.02, { b: 0 });
    k.mat(0x3aa0b0, 'plain', CFX.enamel); k.extrude([[-0.9, -0.1], [-0.3, -0.1], [-0.2, 0.3], [-0.4, 0.6], [-0.7, 0.65], [-0.85, 0.45], [-0.65, 0.45], [-0.6, 0.25]], -0.03, 0.03, { b: 0.01 });
  }, 0.6);
  K.pop();
  S.circ(tX, tZ, 1.7, 8);
  // crooked chimney
  S.smoke.push(chimney(K, -2.8, -1.5, 4, R.top + 1.2, 1.0, 1.0, { cols: stones, col: stones[0], row: 0.34 }));

  // ---- porch ----
  const { hw: pw, z0, z1, y: py } = PORCH;
  deck(K, -pw, pw, z0 - 0.3, z1, py, { skirt: 0.6, col: 0xa07c58 });
  K.mat(0x9a7450, 'wood'); K.box(0, (py + F0) / 2 - 0.05, z0 + 0.1, 2.4, F0 - py, 0.7, { b: 0.02 });
  // woven rug under the keeper
  K.mat(0x2f7a80, 'cloth'); K.cyl(0, py, 7.0, 1.5, 1.5, 0.015, 20, { b: 0 });
  K.mat(0xe8c070, 'cloth'); K.cyl(0, py, 7.0, 1.2, 1.2, 0.02, 20, { b: 0 });
  K.mat(0xc0582e, 'cloth'); K.cyl(0, py, 7.0, 0.9, 0.9, 0.025, 20, { b: 0 });
  // gnarled porch posts carry a leafy pergola; the front stays open to the sky
  const pz = 6.0, ph = 3.3;
  for (const s of [-1, 1]) {
    for (const z of [z0 + 0.3, pz]) {
      K.mat(K.vary(wood, 0.08), 'wood');
      K.tube(curve([[s * (pw - 0.2), py - 0.1, z], [s * (pw - 0.3), 1.2, z + 0.05], [s * (pw - 0.15), 2.3, z - 0.05], [s * (pw - 0.2), ph, z]], 6), (t) => 0.17 - t * 0.04, 8);
      K.tube(curve([[s * (pw - 0.2), ph - 1.0, z], [s * (pw - 0.5), ph - 0.4, z], [s * (pw - 1.1), ph - 0.05, z]], 5), 0.07, 6);
      S.circ(s * (pw - 0.2), z, 0.2);
    }
    log(K, [s * (pw - 0.2), ph, z0 - 0.2], [s * (pw - 0.2), ph, pz + 0.5], 0.13, dark);
    rail(K, [s * (pw - 0.1), z0 + 0.3], [s * (pw - 0.1), z1 - 0.1], py, 0.9);
    rail(K, [s * (pw - 0.1), z1 - 0.1], [s * 2.0, z1 - 0.1], py, 0.9);
    S.rect(s * (pw - 0.1), (z0 + z1) / 2, 0.1, (z1 - z0) / 2);
    S.rect(s * (pw + 2.0) / 2, z1 - 0.1, (pw - 2.0) / 2, 0.1);
    // lantern posts at the porch mouth
    post(K, s * 2.0, z1 - 0.1, 2.3, 0.1, dark, py);
    log(K, [s * 2.0, 2.2, z1 - 0.1], [s * 1.6, 2.35, z1 + 0.2], 0.05, dark);
    glowLamp(K, s * 1.6, 2.33, z1 + 0.2, 1.2, 0xffc060, 0.15);
  }
  log(K, [-pw - 0.3, ph + 0.05, pz], [pw + 0.3, ph + 0.05, pz], 0.14, dark);
  for (let i = 0; i <= 10; i++) { const x = -pw + 0.2 + (i * (pw * 2 - 0.4)) / 10; log(K, [x, ph + 0.22, z0 - 0.4], [x, ph + 0.22, pz + 0.6], 0.06, wood, { seg: 5 }); }
  // leafy canopy over the pergola, thinner in the middle
  for (let i = 0; i < Math.round(22 * Q); i++) {
    const x = K.rnd(-pw - 0.2, pw + 0.2), z = K.rnd(z0, pz + 0.5);
    if (Math.abs(x) < 1.3 && K.R() < 0.7) continue;
    bush(K, x, ph + 0.4, z, K.rnd(0.45, 0.7), { n: 2, sy: 0.5, col: 0x3f7a3c, flowers: blooms, nf: 3, fs: 0.12 });
  }
  for (let i = 0; i < 12; i++) {
    const x = -pw + 0.3 + (i / 11) * (pw * 2 - 0.6), edge = Math.abs(x) / pw;
    vine(K, x, ph, pz + 0.2, 0.4 + edge * edge * 1.8 + K.R() * 0.4, blooms);
  }
  lampString(K, [-pw + 0.2, ph - 0.1, pz + 0.1], [pw - 0.2, ph - 0.1, pz + 0.1], 0.45, 7, [0xffc060, 0x80e0d0, 0xffc060]);
  // wind chimes
  S.spin(-2.6, ph - 0.1, pz, [1, 0, 0], 1.6, (k) => {
    k.mat(dark, 'wood'); k.rod([0, 0, 0], [0, -0.25, 0], 0.01, 0.01, 3); k.cyl(0, -0.3, 0, 0.16, 0.16, 0.04, 8, { bottom: true });
    k.mat(0xd8b060, 'plain', FX.gloss); for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.cyl(Math.cos(a) * 0.12, -0.6 - (i % 3) * 0.08, Math.sin(a) * 0.12, 0.02, 0.02, 0.3 + (i % 3) * 0.08, 5, { bottom: true }); }
  }, 0.12);
  // rocking chair, tea table, trophy and surfboards
  K.push(-2.9, py, 5.0, 0.5);
  K.mat(0x8a5a38, 'wood');
  for (const s of [-1, 1]) { K.tube(curve([[s * 0.3, 0.12, -0.5], [s * 0.3, 0.03, 0], [s * 0.3, 0.12, 0.5]], 6), 0.03, 5); K.rod([s * 0.3, 0.05, 0.25], [s * 0.3, 0.7, 0.25], 0.03, 0.03, 5); K.rod([s * 0.3, 0.05, -0.25], [s * 0.3, 1.2, -0.4], 0.03, 0.03, 5); K.box(s * 0.3, 0.7, 0, 0.07, 0.04, 0.6); }
  K.box(0, 0.45, 0, 0.62, 0.06, 0.55); for (let i = -2; i <= 2; i++) K.rbox(i * 0.12, 0.85, -0.34, 0.08, 0.7, 0.03, -0.15, 0, 0, { b: 0 });
  K.mat(0xc0582e, 'cloth'); K.ball(0, 0.53, 0.02, 0.28, 0.07, 0.25, 8, 4);
  K.pop(); S.circ(-2.9, 5.0, 0.5);
  K.mat(0x8a5a38, 'wood'); K.cyl(-1.9, py, 4.4, 0.06, 0.06, 0.6, 6); K.cyl(-1.9, py + 0.6, 4.4, 0.4, 0.4, 0.05, 12, { bottom: true }); K.cyl(-1.9, py, 4.4, 0.22, 0.2, 0.05, 8);
  K.mat(0xf4f0e8, 'plain', FX.gloss); K.ball(-1.95, py + 0.77, 4.4, 0.13, 0.11, 0.13, 8, 6); K.cyl(-1.7, py + 0.65, 4.5, 0.04, 0.05, 0.08, 6);
  S.circ(-1.9, 4.4, 0.4);
  // prize pedestal with a golden cup
  K.mat(stones[2], 'stone'); K.lathe(2.9, py, 4.6, [[0.4, 0], [0.4, 0.15], [0.25, 0.25], [0.22, 0.9], [0.38, 1.0], [0.38, 1.1], [0, 1.1]], 10);
  K.mat(0xf0b840, 'plain', FX.gloss); K.lathe(2.9, py + 1.1, 4.6, [[0.18, 0], [0.18, 0.06], [0.05, 0.12], [0.05, 0.3], [0.22, 0.45], [0.26, 0.7], [0.22, 0.7], [0, 0.5, 0.6]], 12);
  for (const s of [-1, 1]) K.torus(2.9 + s * 0.26, py + 1.65, 4.6, 0.1, 0.025, 10, 4);
  S.circ(2.9, 4.6, 0.45);
  [[3.75, 5.6, 0x3aa0c0, 0xfff0d0], [3.8, 6.4, 0xf0a040, 0xc0482e], [3.75, 7.3, 0xf4e4c4, 0x3a8a84]].forEach(([x, z, a, c], i) => {
    K.push(x - 0.25, py, z, -HP + (i - 1) * 0.15, -0.12); surfboard(K, 2.3 - i * 0.15, a, c); K.pop();
  });
  S.rect(3.6, 6.4, 0.3, 1.2);
  jar(K, -3.6, py, 7.6, 1.2, 0x3a8a84); bush(K, -3.6, py + 1.0, 7.6, 0.45, { n: 3, flowers: blooms, nf: 6 }); S.circ(-3.6, 7.6, 0.4);
  // a small, coy sign
  K.push(-3.1, py, z1 + 0.02);
  sign(S, 'SHH… SECRET', 0, 0.62, 0, 1.5, 0.36, { bg: '#3e5a3a', fg: '#f4e4b0', edge: '#c8a860', style: 'serif', size: 0.6, frame: dark, tex: 'wood', f: 0.05, d: 0.06 });
  K.pop();
  // overgrowth swallowing the flanks
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) bush(K, s * (hw + (s > 0 ? 2.2 : 0.6) + K.R() * 0.6), 0.5 + K.R() * 0.4, -hd + i * 1.6, 0.9 + K.R() * 0.4, { n: 3, col: 0x3a7038, flowers: i % 2 ? blooms : null, nf: 6, fs: 0.12 });
    for (let i = 0; i < 4; i++) bush(K, s * (pw + 0.6), 0.35, z0 + 1 + i * 1.3, 0.6, { n: 2, col: 0x447c3a, flowers: blooms, nf: 5, fs: 0.11 });
    for (let i = 0; i < 6; i++) shroom(K, s * (pw + 0.3 + K.R() * 0.5), 0, z1 + 0.2 + K.R() * 0.8, 0.8 + K.R() * 0.9, i % 2 ? 0x70d8c8 : 0xffc860);
    rock(K, s * (hw + 1.2), 0.3, -hd - 0.3, 1.4, 1.0, 1.2, stones[1]);
  }
  return 9;
}
