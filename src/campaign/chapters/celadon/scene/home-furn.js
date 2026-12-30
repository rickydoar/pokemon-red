import { mul, mix, curve, archPts, chamferRect } from '../../../../hd/town/kit.js';
import { PAL, FLOWERS, bush, flower, tuft } from '../../../../hd/town/parts.js';
import { F } from '../../../../hd/rooms/cozy/mat.js';
import { ART } from '../../../../hd/rooms/cozy/art.js';
import * as f from '../../../../hd/rooms/cozy/furn.js';
import { bellJar } from '../../../../hd/rooms/cozy/science.js';
import { PAINT } from './home-art.js';
import { HP, count } from './home-kit.js';

// Furniture of Celadon Mansion. Authored at the origin of the current frame, facing +Z.

export const MAHOG = 0x8a4a30, GILT = 0xd8a648, IVORY = 0xf6ecd8, CHINA = 0x4a74b8;
export const WINE = 0xa83c44, SAGE = 0x5f9478, MUSTARD = 0xe0a848, ROSE = 0xe08a8a;

const gilt = (K) => K.mat(GILT, 'plain', F.metal);

/** Gilded frame with corner bosses. */
export function gilded(R, key, paint, x, y, w, h, o = {}) {
  const { K } = R, z = o.z ?? 0, t = o.t ?? 0.12;
  f.picture(R, key, x, y, w, h, GILT, { id: key, paint, t, z, fx: F.metal, matte: false, px: o.px ?? 256 });
  K.mat(mul(GILT, 0.75), 'plain', F.metal);
  for (const s of [-1, 1]) { K.box(x, y + s * (h / 2 + t + 0.015), z + 0.03, w + t * 2 + 0.06, 0.04, 0.06, { b: 0 }); K.box(x + s * (w / 2 + t + 0.015), y, z + 0.03, 0.04, h + t * 2 + 0.06, 0.06, { b: 0 }); }
  gilt(K);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.ball(x + a * (w / 2 + t / 2), y + b * (h / 2 + t / 2), z + 0.1, t * 0.6, t * 0.6, 0.04, 8, 4);
  if (w > 0.9) K.ball(x, y + h / 2 + t + 0.04, z + 0.08, 0.16, 0.1, 0.05, 10, 6);
  if (o.light) {
    K.rod([x, y + h / 2 + t, z + 0.05], [x, y + h / 2 + t + 0.14, z + 0.3], 0.015, 0.015, 5);
    K.rod([x - w * 0.3, y + h / 2 + t + 0.14, z + 0.3], [x + w * 0.3, y + h / 2 + t + 0.14, z + 0.3], 0.04, 0.04, 8, { bottom: true });
    R.glow(x, y + h / 2, z + 0.35, 0xffc880, w * 0.7, 0.18);
  }
}
export const portrait = (R, i, x, y, w = 0.9, h = 1.15, o) => gilded(R, 'portrait' + i, PAINT.portrait(i), x, y, w, h, o);

/** Oval portrait in a gilt ring. */
export function oval(R, i, x, y, w, h) {
  const { K } = R;
  R.art('oval' + i, PAINT.portrait(i), x, y, 0.06, w, h, { round: true, px: 224 });
  gilt(K); K.tube(Array.from({ length: 33 }, (_, j) => { const a = (j / 32) * Math.PI * 2; return [x + Math.cos(a) * (w / 2 + 0.03), y + Math.sin(a) * (h / 2 + 0.03), 0.06]; }), 0.06, 6);
  K.ball(x, y + h / 2 + 0.1, 0.07, 0.1, 0.08, 0.05, 8, 5);
}

// ---------------------------------------------------------------- tea
export function teacup(K, x, y, z, ry = 0, band = CHINA, s = 1.25) {
  K.push(x, y, z, ry, 0, 0, s);
  f.plate(K, 0, 0, 0, 0.12);
  K.mat(0xfbf6ec, 'plain', F.gloss); K.lathe(0, 0.012, 0, [[0.035, 0], [0.06, 0.03], [0.075, 0.085], [0.068, 0.085], [0.06, 0.06]], 12);
  K.torus(0.08, 0.065, 0, 0.025, 0.009, 8, 4);
  K.mat(band, 'plain', F.gloss); K.lathe(0, 0.012, 0, [[0.066, 0.045], [0.073, 0.068]], 12);
  K.mat(0xb8702a, 'plain', F.gloss); K.lathe(0, 0.08, 0, [[0.066, 0], [0, 0]], 12);
  K.pop();
}
export function chinaPot(K, s = 1.7, band = CHINA) {
  K.push(0, 0, 0, 0, 0, 0, s);
  f.teapot(K, 0, 0, 0, 0xfbf6ec, 1);
  K.mat(band, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.163, 0.07], [0.164, 0.12]], 14); K.lathe(0, 0, 0, [[0.1, 0.2], [0.07, 0.225]], 14);
  gilt(K); K.ball(0, 0.265, 0, 0.034, 0.034, 0.034, 8, 5); K.lathe(0, 0, 0, [[0.112, 0.005], [0.125, 0.02]], 14);
  K.pop();
}
export function flaskOfTea(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(0x3f8a6a, 'plain', F.gloss); K.lathe(0, 0, 0, [[0.07, 0, 0.8], [0.08, 0.02], [0.08, 0.26], [0.06, 0.3]], 14);
  K.mat(0xf4e8c8, 'plain'); K.lathe(0, 0, 0, [[0.083, 0.1], [0.083, 0.18]], 14);
  K.mat(0xd8dce4, 'plain', F.metal); K.lathe(0, 0.29, 0, [[0.07, 0], [0.07, 0.08], [0.05, 0.1], [0, 0.1]], 14);
  K.mat(WINE, 'cloth'); K.tube(curve([[0.08, 0.25, 0], [0.14, 0.2, 0], [0.14, 0.1, 0], [0.08, 0.05, 0]], 6), 0.012, 4);
  K.pop();
}
function cakeStand(K, x, y, z) {
  gilt(K); K.cyl(x, y, z, 0.015, 0.015, 0.52, 6); K.torus(x, y + 0.56, z, 0.04, 0.01, 10, 4);
  [[0.2, 0.06], [0.15, 0.26], [0.1, 0.44]].forEach(([r, h], i) => {
    f.plate(K, x, y + h, z, r);
    const n = 6 - i * 2;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * 6.283 + i, px = x + Math.cos(a) * r * 0.62, pz = z + Math.sin(a) * r * 0.62, py = y + h + 0.015;
      if (i === 0) { K.mat(0xf8ecd0, 'plain'); K.rbox(px, py + 0.03, pz, 0.09, 0.06, 0.07, 0, -a, 0, { b: 0.01 }); K.mat(0x7ab050, 'plain'); K.rbox(px, py + 0.03, pz, 0.094, 0.012, 0.074, 0, -a, 0, { b: 0 }); }
      else if (i === 1) { K.mat(0xd89a50, 'plain'); K.cyl(px, py, pz, 0.04, 0.038, 0.05, 8); K.mat(0xc83a48, 'plain', F.gloss); K.ball(px, py + 0.055, pz, 0.025, 0.015, 0.025, 6, 4); }
      else { K.mat(j ? 0xf4a0b8 : 0xa8d8b0, 'plain'); K.ball(px, py + 0.03, pz, 0.04, 0.03, 0.04, 8, 5); }
    }
  });
}

/** Round tea table under a lace cloth. Returns where the teapot sits. */
export function teaTable(R, r) {
  const { K } = R, h = 0.86;
  f.roundTable(K, r - 0.04, h, MAHOG);
  K.mat(0xfbf6ea, 'cloth', F.cloth);
  K.grid(count(64, 32), 6, (u, v) => {
    const a = u * Math.PI * 2, fold = Math.sin(a * 16), drop = v * (0.36 + 0.06 * Math.cos(a * 8));
    const rr = r - 0.02 + Math.min(1, v * 5) * 0.03 + v * (0.05 + fold * 0.025);
    return [Math.cos(a) * rr, h + 0.01 - drop, Math.sin(a) * rr, 0.95 + fold * 0.08 * v - v * 0.1];
  }, { su: 6, sv: 0.5 });
  K.mat(SAGE, 'cloth', F.cloth);
  K.grid(count(64, 32), 2, (u, v) => { const a = u * Math.PI * 2, rr = r + 0.03 + v * 0.03; return [Math.cos(a) * rr, h + 0.015 - v * (0.14 + 0.05 * Math.abs(Math.sin(a * 6))), Math.sin(a) * rr, 1 - v * 0.1]; });
  R.flat('lace', PAINT.lace, 0, h + 0.012, 0, r * 2 - 0.04, r * 2 - 0.04, { round: true, px: 256 });
  const y = h + 0.015;
  // silver tray
  K.mat(0xd8dce4, 'plain', F.metal); K.lathe(0.05, y, 0.08, [[0.36, 0], [0.4, 0.03], [0.38, 0.03], [0.35, 0.012], [0, 0.012]], 28);
  cakeStand(K, -0.42, y, -0.38);
  teacup(K, 0.55, y, -0.3, 0.5); teacup(K, -0.58, y, 0.22, 2.6); teacup(K, 0.2, y, 0.62, -0.4);
  // sugar bowl and milk jug
  K.mat(0xfbf6ec, 'plain', F.gloss); K.lathe(0.12, y, -0.52, [[0.05, 0], [0.1, 0.06], [0.09, 0.11], [0.03, 0.15], [0, 0.17]], 12);
  K.lathe(-0.1, y, -0.58, [[0.05, 0], [0.07, 0.08], [0.05, 0.16], [0.065, 0.2], [0.05, 0.2], [0, 0.17]], 10);
  K.mat(CHINA, 'plain', F.gloss); K.lathe(0.12, y, -0.52, [[0.103, 0.05], [0.103, 0.08]], 12);
  f.plate(K, -0.3, y, 0.56, 0.15);
  for (let i = 0; i < 4; i++) { K.mat(0xd8a060, 'plain'); K.cyl(-0.3 + Math.cos(i * 1.7) * 0.06, y + 0.015 + (i === 3 ? 0.02 : 0), 0.56 + Math.sin(i * 1.7) * 0.06, 0.045, 0.045, 0.02, 10, { b: 0.005 }); }
  f.bouquet(K, -0.62, y, -0.12, 0.6, CHINA, FLOWERS[0]);
  return { x: 0.05, y: y + 0.012, z: 0.08 };
}

// ---------------------------------------------------------------- hall
/** Marble and mahogany chimneypiece filling a w x d footprint. */
export function fireplace(R, w, d, H) {
  const { K } = R, fz = d / 2 - 0.12, ow = 1.7, oh = 1.25, mh = 1.75, bw = w - 0.5;
  // hearthstone
  K.mat(0xd8ccb8, 'stone', F.floor); K.box(0, 0.05, 0.12, w, 0.1, d + 0.24, { b: 0.03 });
  // chimney breast
  const cw = bw - 0.5;
  K.mat(0xa85a50, 'plaster', F.paper); K.box(0, (mh + H) / 2, -d / 2 + 0.2, cw, H - mh, 0.4, { b: 0.02, skip: 'z' });
  K.mat(MAHOG, 'wood'); for (const s of [-1, 1]) K.box(s * (cw / 2), (mh + H) / 2, -d / 2 + 0.22, 0.16, H - mh, 0.46, { b: 0.02 });
  K.box(0, H - 0.15, -d / 2 + 0.25, cw + 0.3, 0.3, 0.55, { b: 0.04 });
  // surround
  const side = (bw - ow) / 2;
  for (const s of [-1, 1]) {
    const x = s * (ow / 2 + side / 2);
    K.mat(MAHOG, 'wood'); K.box(x, mh / 2, -0.06, side, mh, d - 0.12, { b: 0.02, ao: 0.2 });
    K.mat(IVORY, 'stone'); K.box(s * (ow / 2 + 0.1), oh / 2 + 0.05, fz, 0.2, oh, 0.08, { b: 0.02 });
    // fluted pilaster
    K.mat(mul(MAHOG, 1.2), 'wood'); K.box(s * (bw / 2 - 0.25), 0.85, fz + 0.03, 0.34, 1.5, 0.1, { b: 0.02 });
    K.col(mul(MAHOG, 0.7)); for (const o of [-0.08, 0, 0.08]) K.box(s * (bw / 2 - 0.25) + o, 0.85, fz + 0.085, 0.03, 1.0, 0.01, { b: 0 });
    K.mat(mul(MAHOG, 1.25), 'wood'); K.box(s * (bw / 2 - 0.25), 1.6, fz + 0.08, 0.4, 0.22, 0.2, { b: 0.04 }); K.box(s * (bw / 2 - 0.25), 0.2, fz + 0.05, 0.42, 0.25, 0.16, { b: 0.03 });
    gilt(K); K.ball(s * (bw / 2 - 0.25), 1.6, fz + 0.19, 0.07, 0.07, 0.03, 10, 5);
  }
  K.mat(MAHOG, 'wood'); K.box(0, (oh + mh) / 2 + 0.05, -0.06, ow, mh - oh - 0.1, d - 0.12, { b: 0.02 });
  K.mat(IVORY, 'stone'); K.box(0, oh + 0.12, fz, ow + 0.4, 0.2, 0.08, { b: 0.02 });
  K.mat(mul(MAHOG, 1.2), 'wood'); K.box(0, oh + 0.36, fz + 0.01, ow + 0.2, 0.2, 0.05, { b: 0.02 });
  gilt(K); K.ball(0, oh + 0.36, fz + 0.05, 0.22, 0.08, 0.03, 12, 6);
  K.mat(mul(MAHOG, 1.1), 'wood', F.floor); K.box(0, mh + 0.06, 0.04, w - 0.1, 0.12, d + 0.12, { b: 0.04 });
  K.col(mul(MAHOG, 0.85)); K.box(0, mh - 0.03, 0.02, w - 0.3, 0.08, d, { b: 0.02 });
  // firebox
  K.mat(0x6a3a30, 'plain', F.brick); K.box(0, oh / 2 + 0.1, -d / 2 + 0.06, ow, oh, 0.1, { b: 0 });
  K.mat(0x2a2024, 'plain'); K.box(0, oh + 0.08, 0, ow, 0.04, d - 0.14, { b: 0 });
  K.mat(PAL.iron, 'plain', F.metal); for (let i = -3; i <= 3; i++) K.box(i * 0.16, 0.24, 0.12, 0.03, 0.2, 0.03, { b: 0 });
  K.box(0, 0.2, 0.0, 1.1, 0.04, 0.3, { b: 0 });
  for (let i = 0; i < 4; i++) { K.mat(0x6a4030, 'wood'); const up = i > 1 ? 0.13 : 0; K.rod([-0.5 + i * 0.04, 0.3 + up, -0.12 + (i % 2) * 0.16], [0.5 - i * 0.03, 0.3 + up + (i % 2) * 0.04, -0.02 - (i % 2) * 0.1 + 0.05], 0.08, 0.075, 8, { bottom: true }); }
  K.mat(0xff7020, 'plain', F.flame); K.ball(0, 0.24, 0, 0.55, 0.06, 0.2, 10, 5);
  R.mover(0, 0.36, 0, (k) => {
    k.mat(0xff8a30, 'plain', F.flame);
    for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.14, h = 0.7 - Math.abs(i - 3) * 0.12 + (i % 2) * 0.08; k.lathe(x, 0, (i % 2) * 0.07, [[0.07, 0], [0.12, h * 0.3], [0.06, h * 0.65], [0, h]], 8); }
  }, (m, t) => { m.scale.set(1 + Math.sin(t * 9) * 0.04, 1 + Math.sin(t * 11) * 0.1 + Math.sin(t * 6.3) * 0.08, 1); m.rotation.z = Math.sin(t * 5) * 0.04; });
  R.glow(0, 0.7, 0.4, 0xff8a30, 1.6, 0.45, 0.12);
  R.many(7, 14, 0, 0.5, 0.05, 0xffa040, 0.022, { a: 0.8, b: 0.9, k: 3 });
  const fl = R.lamp(0, 0.9, 1.3, 0xff9040, 6, 1.0);
  R.anim((dt, t) => { const k = 1.0 + 0.1 * Math.sin(t * 8.1) + 0.07 * Math.sin(t * 13.7) + 0.05 * Math.sin(t * 3.1); fl.set(k, k * 0.45, k * 0.14); });
  // brass fender and tools
  gilt(K); K.rod([-1.0, 0.28, fz + 0.2], [1.0, 0.28, fz + 0.2], 0.025, 0.025, 6);
  for (const s of [-1, 1]) { K.rod([s, 0.28, fz + 0.2], [s, 0.28, fz - 0.05], 0.025, 0.025, 6); K.ball(s, 0.3, fz + 0.2, 0.05, 0.05, 0.05, 8, 5); K.rod([s, 0.1, fz + 0.2], [s, 0.28, fz + 0.2], 0.02, 0.02, 5); }
  // kettle warming on the hearth
  K.push(1.45, 0.1, fz + 0.12, 0.6);
  K.mat(PAL.iron, 'plain', F.metal); K.cyl(0, 0, 0, 0.16, 0.16, 0.04, 12);
  K.mat(0xc87848, 'plain', F.metal); K.lathe(0, 0.04, 0, [[0.13, 0], [0.17, 0.06], [0.15, 0.16], [0.08, 0.22], [0, 0.23]], 14);
  K.tube(curve([[0.14, 0.12, 0], [0.22, 0.17, 0], [0.26, 0.25, 0]], 5), 0.03, 6);
  K.mat(PAL.iron, 'plain'); K.torus(0, 0.22, 0, 0.13, 0.015, 10, 4, Math.PI);
  K.pop();
  R.many(1, 6, 1.45 + Math.cos(0.6) * 0.26, 0.4, fz + 0.12 - Math.sin(0.6) * 0.26, 0xffffff, 0.1, { a: 0.6 });
  // mantel dressing
  const my = mh + 0.12;
  for (const s of [-1, 1]) candelabra(R, s * 1.5, my, 0.18);
  // carriage clock
  gilt(K); K.box(0, my + 0.2, 0.2, 0.36, 0.4, 0.22, { b: 0.03 }); K.box(0, my + 0.03, 0.2, 0.46, 0.06, 0.28, { b: 0.02 }); K.torus(0, my + 0.42, 0.2, 0.08, 0.015, 10, 4, Math.PI);
  R.art('clock', ART.clock, 0, my + 0.22, 0.315, 0.26, 0.26, { round: true, px: 128 });
  K.mat(0x3a2a30, 'plain'); K.rbox(-0.03, my + 0.24, 0.32, 0.08, 0.015, 0.01, 0, 0, -0.5, { b: 0 }); K.rbox(0.03, my + 0.26, 0.32, 0.1, 0.012, 0.01, 0, 0, 0.85, { b: 0 });
  f.bouquet(K, -0.8, my, 0.2, 0.9, CHINA, FLOWERS[0]);
  bellJar(R, 0.8, my, 0.2, 0.17, 0.42, (x, y, z) => f.pokeball(K, x, y + 0.02, z, 0.1, 0x8a5ac8, 0.3));
  gilded(R, 'family', PAINT.family, 0, mh + 1.45, 1.9, 1.3, { z: -d / 2 + 0.4, px: 448, t: 0.14, light: true });
}

function candelabra(R, x, y, z, s = 1) {
  const { K } = R;
  gilt(K); K.lathe(x, y, z, [[0.1 * s, 0], [0.08 * s, 0.03], [0.025, 0.08 * s], [0.04, 0.16 * s], [0.02, 0.22 * s], [0.02, 0.4 * s]], 10);
  for (const d of [-1, 1]) K.tube(curve([[x, y + 0.24 * s, z], [x + d * 0.12 * s, y + 0.2 * s, z], [x + d * 0.2 * s, y + 0.32 * s, z]], 6), 0.015, 5);
  for (const d of [-1, 0, 1]) f.candle(R, x + d * 0.2 * s, y + (d ? 0.3 : 0.38) * s, z, 0.16 * s);
}

/** Baby grand piano with its lid raised. Keyboard toward +Z. */
export function piano(R, w, d) {
  const { K } = R, LAC = 0x4a2c2c, pw = Math.min(w, 1.9), x0 = -pw / 2, x1 = pw / 2, front = d / 2 - 0.62, back = -d / 2 + 0.05;
  const L = front - back;
  // outline in plan: straight bass side on the left, curved treble side on the right
  const plan = [[x0, front], [x1, front], [x1, front - L * 0.25]];
  for (let i = 1; i <= 10; i++) { const t = i / 10, e = t * t * (3 - 2 * t); plan.push([x1 - (pw * 0.5) * e, front - L * (0.25 + 0.55 * t)]); }
  for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI; plan.push([x0 + pw * 0.25 + Math.cos(a) * pw * 0.25, front - L * 0.8 - Math.sin(a) * L * 0.2]); }
  const slab = (pts, y0, y1, b = 0.02) => { K.push(0, 0, 0, 0, -HP); K.extrude(pts.map(([x, z]) => [x, -z]), y0, y1, { b }); K.pop(); };
  const inset = (k) => plan.map(([x, z]) => [x0 + 0.08 + (x - x0) * k, (front + back) / 2 + (z - (front + back) / 2) * (k + 0.03)]);
  K.mat(LAC, 'plain', F.gloss); slab(plan, 0.78, 1.12, 0.03);
  K.mat(0xd8a860, 'wood', F.floor); slab(inset(0.9), 1.1, 1.13, 0);
  gilt(K);
  for (let i = 0; i < 12; i++) { const t = i / 11, x = x0 + 0.2 + t * (pw - 0.45), end = front - L * (0.85 - t * 0.5); K.box(x, 1.14, (front - 0.15 + end) / 2, 0.02, 0.01, front - 0.15 - end, { b: 0 }); }
  K.box(0, 1.145, front - 0.14, pw - 0.2, 0.02, 0.08, { b: 0 });
  // lid hinged on the bass side
  K.push(x0, 1.13, 0, 0, 0, 0.5); K.push(-x0, 0, 0);
  K.mat(LAC, 'plain', F.gloss); slab(plan, 0, 0.05, 0.015);
  K.mat(0x7a4a3a, 'wood', F.floor); slab(inset(0.9), -0.01, 0.0, 0);
  K.pop(); K.pop();
  const px = x1 - 0.35, pz = front - L * 0.3;
  K.mat(LAC, 'plain', F.gloss); K.rod([px, 1.12, pz], [x0 + (px - x0) * Math.cos(0.5), 1.13 + (px - x0) * Math.sin(0.5), pz], 0.018, 0.018, 5);
  // keybed
  K.box(0, 0.8, front + 0.16, pw, 0.1, 0.34, { b: 0.02 });
  for (const s of [-1, 1]) K.box(s * (pw / 2 - 0.06), 0.88, front + 0.16, 0.12, 0.16, 0.34, { b: 0.03 });
  K.rbox(0, 1.02, front + 0.03, pw - 0.2, 0.2, 0.06, -0.2, 0, 0, { b: 0.02 });
  const kw = pw - 0.26, n = 36, st = kw / n;
  K.mat(0xfbf6ea, 'plain', F.gloss); K.box(0, 0.875, front + 0.19, kw, 0.05, 0.24, { b: 0.005 });
  K.mat(0x1e1a22, 'plain', F.gloss);
  for (let i = 0; i < n - 1; i++) if (![2, 6].includes(i % 7)) K.box(-kw / 2 + (i + 1) * st, 0.91, front + 0.14, st * 0.55, 0.03, 0.14, { b: 0 });
  // music desk and score
  K.mat(LAC, 'plain', F.gloss); K.box(0, 1.15, front - 0.05, 1.0, 0.04, 0.1, { b: 0.01 });
  R.at(0, 1.36, front - 0.1, 0, () => { K.mat(LAC, 'plain', F.gloss); K.box(0, 0, -0.02, 0.9, 0.42, 0.03, { b: 0.01 }); R.art('music', PAINT.music, 0, 0.01, 0.0, 0.66, 0.4, { px: 192 }); }, -0.3);
  // legs and lyre
  for (const [x, z] of [[x0 + 0.15, front + 0.1], [x1 - 0.15, front + 0.1], [x0 + pw * 0.25, back + 0.2]]) {
    K.mat(LAC, 'plain', F.gloss); K.lathe(x, 0.08, z, [[0.05, 0], [0.06, 0.1], [0.09, 0.5], [0.11, 0.58], [0.1, 0.72]], 10);
    gilt(K); K.cyl(x, 0, z, 0.05, 0.06, 0.09, 8);
  }
  K.mat(LAC, 'plain', F.gloss); for (const s of [-1, 1]) K.box(s * 0.1, 0.45, front - 0.05, 0.04, 0.66, 0.04, { b: 0 });
  K.box(0, 0.12, front - 0.05, 0.34, 0.08, 0.1, { b: 0.02 });
  gilt(K); for (const s of [-1, 0, 1]) K.box(s * 0.09, 0.1, front + 0.06, 0.04, 0.02, 0.16, { b: 0 });
  // bench
  K.push(-0.1, 0, d / 2 - 0.12);
  K.mat(LAC, 'plain', F.gloss); K.box(0, 0.5, 0, 0.95, 0.08, 0.4, { b: 0.02 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.cyl(a * 0.42, 0, b * 0.15, 0.025, 0.04, 0.48, 6);
  f.cushion(K, 0, 0.58, 0, 0.92, 0.1, 0.38, WINE, 0.2);
  K.pop();
}

/** Sideboard laid with china. */
export function sideboard(R, w, d) {
  const { K } = R;
  f.cabinet(K, w, 1.0, d - 0.06, MAHOG, { n: 4, top: mul(MAHOG, 1.2) });
  gilt(K); K.box(0, 0.9, d / 2 - 0.02, w - 0.1, 0.02, 0.02, { b: 0 });
  f.bouquet(K, -w / 2 + 0.4, 1.0, 0.08, 1.2, CHINA, FLOWERS[1]);
  K.push(0.1, 1.0, 0.12, 0.4); chinaPot(K, 1.2, WINE); K.pop();
  teacup(K, 0.5, 1.0, 0.15, 0.3, WINE); teacup(K, 0.78, 1.0, 0.05, 1, WINE);
  f.tableLamp(R, w / 2 - 0.35, 1.0, 0.05, 0xffc878, SAGE, 0.9, true);
}
/** Glazed china hutch hung above the sideboard. */
export function chinaHutch(R, w, d) {
  const { K } = R, hw = w - 0.5, z = -d / 2 + 0.16, y0 = 1.75, h = 1.5;
  K.mat(mul(MAHOG, 0.6), 'wood'); K.box(0, y0 + h / 2, z - 0.12, hw, h, 0.06, { b: 0 });
  K.mat(0x6a8a78, 'cloth'); K.box(0, y0 + h / 2, z - 0.085, hw - 0.1, h - 0.1, 0.01, { b: 0 });
  K.mat(MAHOG, 'wood');
  for (const s of [-1, 0, 1]) K.box(s * (hw / 2), y0 + h / 2, z, 0.08, h, 0.32, { b: 0.015 });
  for (let i = 0; i <= 3; i++) K.box(0, y0 + (i * h) / 3, z, hw + 0.08, 0.05, 0.32, { b: 0.01 });
  K.box(0, y0 + h + 0.1, z + 0.03, hw + 0.3, 0.16, 0.42, { b: 0.03 });
  K.extrude(archPts(hw * 0.6, 0.3, 0.28, 10).map(([a, b]) => [a, b + y0 + h + 0.16]), z - 0.1, z + 0.15, { b: 0.02 });
  gilt(K); K.ball(0, y0 + h + 0.3, z + 0.16, 0.1, 0.08, 0.03, 10, 5);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
    const x = -hw / 2 + 0.25 + (j / 5) * (hw - 0.5) + (j < 3 ? -0.03 : 0.03), y = y0 + (i * h) / 3 + 0.025, c = [CHINA, WINE, SAGE][(i + (j > 2 ? 1 : 0)) % 3];
    if ((i + j) % 3 === 0) { K.push(x, y, z + 0.03, 0.3); chinaPot(K, 0.75, c); K.pop(); }
    else { K.push(x, y + 0.17, z - 0.02, 0, -0.15); K.mat(0xfbf6ec, 'plain', F.gloss); K.rod([0, 0, 0], [0, 0, 0.02], 0.15, 0.15, 14, { b: 0 }); K.mat(c, 'plain', F.gloss); K.torus(0, 0, 0.022, 0.11, 0.015, 14, 3); K.pop(); }
  }
}

export function trophy(K, x, y, z, s = 1) { gilt(K); K.lathe(x, y, z, [[0.08, 0], [0.08, 0.04], [0.025, 0.06], [0.025, 0.14], [0.1, 0.22], [0.12, 0.36], [0.1, 0.36], [0, 0.25, 0.5]].map(([r, h, k]) => [r * s, h * s, k ?? 1]), 12); }

/** Longcase clock. */
export function longcase(R) {
  const { K } = R;
  K.mat(MAHOG, 'wood'); K.box(0, 0.35, 0, 0.75, 0.7, 0.5, { ao: 0.2 }); K.box(0, 1.35, -0.03, 0.56, 1.4, 0.4);
  K.box(0, 2.4, 0, 0.78, 0.8, 0.5); K.box(0, 2.84, 0.02, 0.9, 0.1, 0.58, { b: 0.03 }); K.box(0, 0.72, 0, 0.82, 0.08, 0.56, { b: 0.02 });
  K.extrude(archPts(0.8, 0.35, 0.33, 10).map(([a, b]) => [a, b + 2.88]), -0.2, 0.24, { b: 0.02 });
  gilt(K); for (const s of [-1, 0, 1]) K.ball(s * 0.38, s ? 2.98 : 3.3, 0.2, 0.06, 0.08, 0.06, 8, 5);
  for (const s of [-1, 1]) K.cyl(s * 0.34, 2.02, 0.26, 0.025, 0.025, 0.76, 6);
  K.torus(0, 2.4, 0.26, 0.28, 0.03, 24, 5);
  R.art('clock', ART.clock, 0, 2.4, 0.255, 0.54, 0.54, { round: true, px: 128 });
  K.mat(0x2e2430, 'plain'); K.rbox(-0.05, 2.43, 0.265, 0.14, 0.025, 0.01, 0, 0, -0.5, { b: 0 }); K.rbox(0.06, 2.47, 0.27, 0.2, 0.02, 0.01, 0, 0, 0.85, { b: 0 });
  K.mat(0x2e2024, 'plain'); K.box(0, 1.35, 0.175, 0.36, 1.1, 0.02, { b: 0 });
  R.mover(0, 1.85, 0.21, (k) => { k.mat(GILT, 'plain', F.metal); k.box(0, -0.35, 0, 0.025, 0.7, 0.02, { b: 0 }); k.ball(0, -0.75, 0, 0.11, 0.11, 0.03, 14, 8); }, (m, t) => { m.rotation.z = Math.sin(t * Math.PI) * 0.1; });
}

/** Wing-back armchair. */
export function wingChair(K, w, d, col, pil = MUSTARD) {
  f.sofa(K, w, col, [pil, IVORY], { d });
  K.mat(mul(col, 0.92), 'cloth', F.velvet);
  K.push(0, 0, -d / 2 + 0.14);
  K.extrude(archPts(w - 0.2, 1.0, 0.4, 10).map(([a, b]) => [a, b + 0.7]), -0.12, 0.12, { b: 0.08 });
  K.pop();
  f.cushion(K, 0, 1.3, -d / 2 + 0.3, w - 0.5, 0.6, 0.2, mix(col, 0xffffff, 0.05), 0.3);
  for (const s of [-1, 1]) { K.push(s * (w / 2 - 0.14), 1.1, -d / 2 + 0.4, s * 0.25); f.cushion(K, 0, 0, 0, 0.2, 0.75, 0.6, col, 0.3); K.pop(); }
}

export function settee(R, w, d, col) {
  const { K } = R;
  f.sofa(K, w, col, [MUSTARD, IVORY, ROSE], { d });
  // carved camel back
  K.mat(MAHOG, 'wood', F.floor);
  K.sweep(curve([[-w / 2 + 0.1, 1.05, -d / 2 + 0.12], [-w / 4, 1.25, -d / 2 + 0.12], [0, 1.42, -d / 2 + 0.12], [w / 4, 1.25, -d / 2 + 0.12], [w / 2 - 0.1, 1.05, -d / 2 + 0.12]], 16), chamferRect(0.1, 0.2, 0.03), { up: [0, 0, 1] });
  K.mat(mul(col, 0.9), 'cloth', F.velvet);
  K.extrude([[-w / 2 + 0.12, 0.9], [w / 2 - 0.12, 0.9], [w / 2 - 0.12, 1.05], [w / 4, 1.24], [0, 1.4], [-w / 4, 1.24], [-w / 2 + 0.12, 1.05]], -d / 2 + 0.03, -d / 2 + 0.22, { b: 0.04 });
  gilt(K); K.ball(0, 1.5, -d / 2 + 0.12, 0.12, 0.07, 0.05, 8, 5);
  f.drape(R, 'throw', ART.plaid('#e8c890', '#b85a48', '#fff4dc'), 0.1, 0.5);
}

export function hallTable(R, w = 1.6, light = false) {
  const { K } = R;
  f.table(K, w, 0.5, 0.95, MAHOG, { r: 0.06 });
  K.mat(IVORY, 'stone', F.floor); K.box(0, 0.965, 0, w + 0.04, 0.04, 0.54, { b: 0.015 });
  f.bouquet(K, -w / 4, 0.98, 0, 1.3, CHINA, FLOWERS[0]);
  f.tableLamp(R, w / 4, 0.98, 0, 0xffc878, WINE, 1, light);
}

export function petBed(K, r, col, inner = 0xfbf0d8) {
  K.mat(col, 'cloth', F.velvet);
  K.grid(count(28, 18), 8, (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI * 2, t = r * 0.26, rr = t * (1 + 0.3 * Math.max(0, -Math.sin(a))); return [Math.cos(a) * (r - t + Math.cos(b) * t), t + Math.sin(b) * rr, Math.sin(a) * (r - t + Math.cos(b) * t), 0.8 + 0.25 * Math.sin(b)]; });
  f.cushion(K, 0, r * 0.16, 0, r * 1.5, r * 0.28, r * 1.5, inner, 1.2);
}

// ---------------------------------------------------------------- conservatory
/** Eevee's canopied cushion bed. */
export function cushionBed(R, w, d) {
  const { K } = R, rx = w / 2 - 0.05, rz = d / 2 - 0.02;
  K.mat(0xc89a58, 'rope'); K.us = 1.4;
  K.push(0, 0, 0, 0, 0, 0, [rx, 1, rz]); K.lathe(0, 0, 0, [[0.9, 0, 0.7], [1, 0.22], [0.98, 0.26], [0.9, 0.2, 0.6]], 32); K.pop();
  // bolster, taller at the back
  K.mat(0xe08a78, 'cloth', F.velvet);
  K.grid(count(40, 24), 10, (u, v) => {
    const a = u * Math.PI * 2, b = v * Math.PI * 2, back = 0.5 - 0.5 * Math.sin(a), t = 0.15 + back * 0.14;
    return [Math.cos(a) * (rx - 0.18 + Math.cos(b) * 0.18), 0.32 + back * 0.14 + Math.sin(b) * t, Math.sin(a) * (rz - 0.16 + Math.cos(b) * 0.16), 0.78 + 0.28 * Math.sin(b)];
  }, { su: 5, sv: 1 });
  K.mat(0xfbf0d8, 'cloth', F.velvet);
  K.grid(count(32, 20), 6, (u, v) => { const a = u * Math.PI * 2; return [Math.cos(a) * (rx - 0.2) * v, 0.42 - 0.1 * v * v + 0.01 * Math.sin(a * 6) * v, Math.sin(a) * (rz - 0.18) * v, 1.05 - v * 0.2]; }, { n: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n) });
  f.pillow(K, -0.45, 0.6, -0.2, 0.5, 0.4, 0.2, 0x8ac0a0, 0.3, -0.4, 0.1);
  f.pillow(K, 0.5, 0.58, -0.18, 0.44, 0.38, 0.2, 0xf0c060, -0.3, -0.4, -0.1, IVORY);
  R.cloth('quilt', PAINT.quilt('#f4c8b0', '#a8d4b8', '#e8a848'), 1, 8, 8, (u, v) => [(u - 0.5) * 0.7 + 0.15, 0.45 + Math.sin(u * 9) * 0.015 - Math.max(0, 0.3 - v) * 0.5, 0.42 - v * 0.5 + (u - 0.5) * 0.1], { px: 192 });
  // a folded note card
  K.push(-0.35, 0.4, 0.22, 0.3);
  K.mat(0xfffaf0, 'plain'); K.rbox(0, 0.07, 0.03, 0.24, 0.15, 0.01, -0.4, 0, 0, { b: 0 }); K.rbox(0, 0.07, -0.03, 0.24, 0.15, 0.01, 0.4, 0, 0, { b: 0 });
  K.mat(0xd85a6a, 'plain'); K.ball(0, 0.08, 0.035, 0.03, 0.025, 0.01, 6, 4);
  K.pop();
  // canopy on a bent hoop
  K.mat(IVORY, 'wood');
  const hoop = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; hoop.push([Math.cos(a) * (rx - 0.05), 0.2 + Math.sin(a) * 1.9, -rz + 0.12]); }
  K.tube(hoop, 0.035, 6);
  const C = R.C;
  for (const s of [-1, 1]) {
    C.mat(0xf8c8c0, 'cloth', F.cloth); C.phase = s * 0.3;
    C.swayFn = (x, y) => Math.max(0, 1.2 - y) * 0.05;
    C.grid(12, 12, (u, v) => {
      const pinch = v < 0.65 ? 1 - 0.6 * (v / 0.65) : 0.4 + (v - 0.65) * 1.2, a = Math.PI / 2 - s * (0.25 + u * 1.2);
      const tx = Math.cos(a) * (rx - 0.05), ty = 0.2 + Math.sin(a) * 1.9;
      const bx = s * (rx - 0.05) - s * (1 - u) * 0.5 * pinch, f2 = Math.sin(u * 18) * 0.03;
      return [tx + (bx - tx) * Math.min(1, v * 1.6), ty * (1 - v) + 0.3 * v, -rz + 0.14 + v * 0.25 * (1 - u * 0.5) + f2, 0.9 + f2 * 4];
    });
    C.swayFn = null;
    K.mat(0x8ac0a0, 'cloth'); K.ball(s * (rx - 0.15), 0.95, -rz + 0.32, 0.1, 0.05, 0.08, 8, 5);
  }
  for (let i = 2; i < 15; i += 2) { const p = hoop[i]; flower(K, p[0], p[1], p[2] + 0.05, 0.09, FLOWERS[i % 4 ? 0 : 1][i % 3], [0, 0.4, 1]); f.blade(K, p[0], p[1], p[2], i, 0.2, 0.1, 0.3, 0.5, PAL.leaf, 0.01); }
}

/** Painted hutch of plants, toys and storybooks. */
export function nurseryShelf(R, w, d) {
  const { K } = R, col = 0xf2e6cc;
  f.bookshelf(K, w, 2.3, d - 0.1, col, { base: 0.7, rows: 3, bays: 2, pal: [0xe88a7a, 0x7ab8a0, 0xf0c060, 0x8ab0d8, 0xc8a0d8], fill: (K, x0, x1, y, rh, r, i) => {
    const m = (x0 + x1) / 2;
    if (r === 0 && i === 0) { f.wicker(K, m - 0.3, y, 0.05, 0.22, 0.22, [0xf08a8a, 0x8ac0e0, 0xf0c860]); f.wicker(K, m + 0.3, y, 0.05, 0.22, 0.22, [0xa8d890, 0xd8a8e8]); return true; }
    if (r === 1 && i === 1) { for (let j = 0; j < 3; j++) f.smallPlant(K, x0 + 0.22 + j * 0.42, y, 0.05, 0.6, j === 1 ? FLOWERS[2] : null, [PAL.terra, 0x8ab0d8, PAL.terra][j]); return true; }
    if (r === 2 && i === 0) { plush(K, m - 0.3, y, 0.05, 0xf4a8c0); plush(K, m + 0.3, y, 0.05, 0xf6c83a, 1); return true; }
    if (r === 0 && i === 1) { for (let j = 0; j < 3; j++) f.jar(K, x0 + 0.25 + j * 0.4, y, 0.05, 1.2, [0xe8b080, 0xa8d0a0, 0xf0a0a0][j]); return true; }
  } });
  f.smallPlant(K, -w / 2 + 0.5, 2.4, 0, 1.1, null, 0x8ab0d8); f.vine(K, -w / 2 + 0.5, 2.42, d / 2, 1.0, 4);
  f.smallPlant(K, w / 2 - 0.6, 2.4, 0, 0.9, FLOWERS[0], IVORY); f.vine(K, w / 2 - 0.6, 2.42, d / 2, 0.7, 3);
  f.wicker(K, 0, 2.4, 0, 0.3, 0.25, [0xf4c8b0, 0xa8d4b8]);
}
export function plush(K, x, y, z, col, kind = 0, s = 1) {
  K.push(x, y, z, 0.3, 0, 0, s);
  K.mat(col, 'cloth', F.velvet); K.ball(0, 0.17, 0, 0.2, 0.18, 0.18, 12, 8);
  for (const d of [-1, 1]) { K.rod([d * 0.1, 0.28, 0], [d * 0.18, kind ? 0.48 : 0.4, 0], 0.06, 0.01, 8); K.ball(d * 0.1, 0.03, 0.1, 0.06, 0.04, 0.07, 8, 5); }
  K.mat(0x3a3040, 'plain'); for (const d of [-1, 1]) K.ball(d * 0.07, 0.2, 0.165, 0.022, 0.03, 0.015, 6, 4);
  K.mat(0xf07080, 'plain'); for (const d of [-1, 1]) K.ball(d * 0.12, 0.14, 0.14, 0.03, 0.02, 0.015, 6, 4);
  K.pop();
}

/** Iron daybed with a patchwork quilt. Head toward -X. */
export function daybed(R, w, d) {
  const { K } = R, iron = 0xf8f2e4;
  K.mat(iron, 'plain', F.gloss);
  K.box(0, 0.35, 0, w, 0.08, d, { b: 0.02 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const h = b < 0 || a < 0 ? 1.15 : 0.85; K.cyl(a * w / 2, 0, b * d / 2, 0.035, 0.035, h, 8); gilt(K); K.ball(a * w / 2, h + 0.05, b * d / 2, 0.06, 0.06, 0.06, 8, 6); K.mat(iron, 'plain', F.gloss); }
  K.tube(curve([[-w / 2, 1.05, -d / 2], [0, 1.3, -d / 2], [w / 2, 1.05, -d / 2]], 12), 0.03, 6);
  for (let i = 1; i < 12; i++) { const t = i / 12; K.rod([-w / 2 + t * w, 0.4, -d / 2], [-w / 2 + t * w, 1.05 + Math.sin(t * Math.PI) * 0.25, -d / 2], 0.015, 0.015, 4); }
  for (const a of [-1, 1]) { const h = a < 0 ? 1.1 : 0.82; K.tube(curve([[a * w / 2, h, -d / 2], [a * w / 2, h + 0.15, 0], [a * w / 2, h - 0.05, d / 2]], 8), 0.03, 6); for (let i = 1; i < 5; i++) K.rod([a * w / 2, 0.4, -d / 2 + (i / 5) * d], [a * w / 2, h + 0.1, -d / 2 + (i / 5) * d], 0.015, 0.015, 4); }
  f.cushion(K, 0, 0.52, 0, w - 0.06, 0.28, d - 0.06, 0xfffaf0, 0.05);
  R.cloth('bedquilt', PAINT.quilt('#f6d0b8', '#9ccab0', '#e8a848'), 1.2, 14, 12, (u, v) => {
    const s = v * (d + 0.35), over = Math.max(0, s - d + 0.05), x = -w / 2 + 0.75 + u * (w - 0.72);
    return [x, 0.69 - over - (u > 0.97 ? 0.05 : 0) + Math.sin(u * 14 + v * 5) * 0.012, -d / 2 + 0.02 + Math.min(s, d - 0.05) + over * 0.15];
  }, { px: 320 });
  f.pillow(K, -w / 2 + 0.4, 0.78, -0.25, 0.6, 0.45, 0.24, 0xffffff, HP, -0.9);
  f.pillow(K, -w / 2 + 0.4, 0.78, 0.28, 0.6, 0.45, 0.24, 0xffffff, HP, -0.9);
  f.pillow(K, -w / 2 + 0.75, 0.86, 0, 0.45, 0.4, 0.2, ROSE, HP - 0.3, -0.5, 0.1);
  plush(K, 0.5, 0.68, 0.1, 0xc08858, 1, 1.2);
}

/** Tiered plant stand crowded with pots. */
export function plantStand(R, w, d) {
  const { K } = R;
  for (let i = 0; i < 3; i++) {
    const y = 0.4 + i * 0.45, z = d / 2 - 0.2 - i * ((d - 0.4) / 2);
    K.mat(0xf4ecd8, 'wood'); K.box(0, y, z, w, 0.05, 0.36, { b: 0.01 });
    const n = Math.floor(w / 0.5);
    for (let j = 0; j < n; j++) f.smallPlant(K, -w / 2 + (j + 0.5) * (w / n), y + 0.02, z, 0.75 + ((i + j) % 3) * 0.15, (i + j) % 2 ? FLOWERS[(i + j) % 4] : null, (i + j) % 3 ? PAL.terra : 0x7aa8c8);
  }
  K.mat(0xe8dcc0, 'wood');
  for (const s of [-1, 1]) { const x = s * (w / 2 - 0.05); K.beam([x, 0, d / 2 - 0.05], [x, 1.3, -d / 2 + 0.1], 0.06); K.box(x, 0.65, -d / 2 + 0.1, 0.06, 1.3, 0.06); K.box(x, 0.2, d / 2 - 0.1, 0.06, 0.4, 0.06); }
}

export function hangingBasket(R, x, y, z, drop = 0.8, fl = FLOWERS[0]) {
  const { K } = R, by = y - drop;
  K.mat(0xd8c8a0, 'rope'); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([x, y, z], [x + Math.cos(a) * 0.25, by + 0.15, z + Math.sin(a) * 0.25], 0.01, 0.01, 3); }
  K.mat(0xa87848, 'rope'); K.lathe(x, by - 0.08, z, [[0, 0], [0.16, 0.06], [0.27, 0.24], [0.24, 0.24]], 12);
  bush(K, x, by + 0.25, z, 0.3, { flowers: fl, nf: 10, n: 3, fs: 0.08 });
  f.vine(K, x, by + 0.15, z + 0.22, 0.7, 3);
}

/** Low trough of flowers. */
export function trough(K, w, d, h = 0.45, col = 0xf2e6cc, seed = 0) {
  K.mat(col, 'wood'); K.box(0, h / 2, 0, w, h, d, { b: 0.03, ao: 0.2 });
  K.col(mul(col, 0.9)); K.box(0, h, 0, w + 0.08, 0.07, d + 0.08, { b: 0.02 });
  K.mat(PAL.soil, 'soil'); K.box(0, h + 0.04, 0, w - 0.1, 0.01, d - 0.1, { b: 0 });
  const n = Math.max(1, Math.round(w / 0.55));
  for (let i = 0; i < n; i++) bush(K, -w / 2 + (i + 0.5) * (w / n), h + 0.18, 0, Math.min(0.36, d * 0.6), { flowers: FLOWERS[(i + seed) % 4], nf: count(7, 3), n: 2, fs: 0.09 });
}

export function topiary(K, s = 1, col = CHINA) {
  f.planter(K, s, col, 2);
  K.mat(0x8a5a3a, 'wood'); K.cyl(0, 0.45 * s, 0, 0.04 * s, 0.035 * s, 1.2 * s, 6);
  K.mat(0x3f8a48, 'leaf', F.leaf); tuft(K, 0, 1.05 * s, 0, 0.36 * s, 0.34 * s, 0.36 * s, count(40, 16)); tuft(K, 0, 1.7 * s, 0, 0.25 * s, 0.25 * s, 0.25 * s, count(26, 12));
}

// ---------------------------------------------------------------- studio
/** Flat monitor on a stand. `art` paints a still picture; otherwise an animated screen. */
export function screen(R, x, y, z, w, h, o = {}) {
  R.at(x, y, z, o.ry || 0, () => {
    const { K } = R, cy = 0.2 + h / 2, body = 0x3c3e50;
    K.mat(body, 'plain', F.gloss); K.box(0, 0.015, -0.02, 0.34, 0.03, 0.22, { b: 0.01 }); K.box(0, 0.15, -0.06, 0.07, 0.3, 0.04, { b: 0.01 });
    K.box(0, cy, -0.02, w + 0.07, h + 0.07, 0.05, { b: 0.015 });
    if (o.art) R.art(o.key, o.art, 0, cy, 0.008, w, h, { glow: true, tint: [0.72, 0.72, 0.72], px: 192 });
    else R.screen(0, cy, 0.008, w, h, o.mode ?? 2, o.col ?? 0x60e0a0);
    R.glow(0, cy, 0.25, o.col ?? 0x90c0ff, w, 0.1);
    if (o.notes) for (let i = 0; i < 3; i++) { K.mat([0xffe060, 0xff90b0, 0x90e0a0][i], 'plain'); K.rbox(w / 2 + 0.02 - (i === 2 ? 0.2 : 0), cy + h / 2 - 0.08 - (i % 2) * 0.14 + (i === 2 ? 0.1 : 0), 0.012, 0.11, 0.11, 0.005, 0, 0, (i - 1) * 0.15, { b: 0 }); }
  });
}
export function sketches(R, x, y, z, n = 3, seed = 0, s = 1) {
  for (let i = 0; i < n; i++) { const k = (seed + i) % 6; R.at(x + R.K.rnd(-0.25, 0.25) * s, y + 0.006 + i * 0.004, z + R.K.rnd(-0.12, 0.12) * s, R.K.rnd(-0.7, 0.7), () => R.flat('sketch' + k, PAINT.sketch(k), 0, 0, 0, 0.36 * s, 0.46 * s, { px: 160 })); }
}
export function pin(R, k, x, y, z = 0.01, s = 1, tilt = 0) {
  R.at(x, y, z, 0, () => { R.art('sketch' + (k % 6), PAINT.sketch(k % 6), 0, 0, 0, 0.42 * s, 0.54 * s, { px: 160 }); R.K.mat([0xe04040, 0x3a78d8, 0x40a060][k % 3], 'plain', F.gloss); R.K.ball(0, 0.23 * s, 0.015, 0.025, 0.025, 0.02, 6, 4); }, 0, tilt);
}
export function pencilCup(K, x, y, z) {
  K.mat(0x5a8ac8, 'plain', F.gloss); K.cyl(x, y, z, 0.05, 0.055, 0.13, 10);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; K.mat(f.BOOKS[i], 'plain'); K.rod([x, y + 0.05, z], [x + Math.cos(a) * 0.05, y + 0.26 + (i % 2) * 0.03, z + Math.sin(a) * 0.05], 0.01, 0.01, 4); }
}
export function handheld(K, x, y, z, ry = 0, col = 0xc8c4bc) {
  K.push(x, y, z, ry);
  K.mat(col, 'plain', F.gloss); K.box(0, 0.02, 0, 0.16, 0.04, 0.26, { b: 0.012 });
  K.mat(0x5a5a68, 'plain'); K.box(0, 0.042, -0.05, 0.13, 0.005, 0.11, { b: 0 });
  K.mat(0x8bac0f, 'plain', F.lamp); K.box(0, 0.046, -0.05, 0.09, 0.004, 0.08, { b: 0 });
  K.mat(0x2e2a36, 'plain'); K.box(-0.04, 0.045, 0.06, 0.05, 0.01, 0.016, { b: 0 }); K.box(-0.04, 0.045, 0.06, 0.016, 0.01, 0.05, { b: 0 });
  K.mat(0xb03060, 'plain', F.gloss); K.ball(0.03, 0.043, 0.07, 0.012, 0.008, 0.012, 6, 3); K.ball(0.055, 0.043, 0.055, 0.012, 0.008, 0.012, 6, 3);
  K.pop();
}
/** Tilted drawing board with a sketch. */
export function drafting(R, x, y, z, k = 0) {
  R.at(x, y + 0.16, z, 0, () => {
    R.K.mat(0xe8d8b8, 'wood'); R.K.box(0, 0, 0, 1.1, 0.04, 0.75, { b: 0.01 });
    R.flat('draft' + k, PAINT.sketch(k), -0.05, 0.025, 0, 0.55, 0.68, { px: 224 });
    R.K.mat(0x8a8a98, 'plain', F.metal); R.K.box(0, 0.03, 0.3, 1.1, 0.015, 0.04, { b: 0 });
  }, 0.4);
  R.K.mat(0x8a8a98, 'plain', F.metal); for (const s of [-1, 1]) R.K.rod([x + s * 0.45, y, z - 0.25], [x + s * 0.45, y + 0.27, z - 0.25], 0.015, 0.015, 4);
}
export function easel(R, key, paint) {
  const { K } = R;
  K.mat(f.WOOD_L, 'wood');
  for (const s of [-1, 1]) K.beam([s * 0.45, 0, 0.15], [s * 0.08, 2.1, -0.1], 0.05);
  K.beam([0, 0, -0.6], [0, 1.9, -0.1], 0.05); K.box(0, 0.85, 0.1, 1.0, 0.05, 0.14, { b: 0.01 });
  R.at(0, 1.4, 0.06, 0, () => { K.mat(0xfbf6ea, 'plain'); K.box(0, 0, 0, 0.86, 1.06, 0.04, { b: 0.01 }); R.art(key, paint, 0, 0, 0.023, 0.8, 1.0, { px: 256 }); }, -0.12);
  for (let i = 0; i < 4; i++) { K.mat(f.BOOKS[i], 'plain', F.gloss); K.cyl(-0.35 + i * 0.08, 0.875, 0.13, 0.025, 0.025, 0.07, 6); }
}
export function beanbag(K, col) {
  K.mat(col, 'cloth', F.velvet);
  K.lathe(0, 0, 0, [[0.4, 0, 0.7], [0.55, 0.12], [0.56, 0.3], [0.45, 0.48], [0.25, 0.5, 0.9], [0, 0.42, 0.8]], 18, { crease: 0 });
  K.ball(0, 0.5, -0.3, 0.42, 0.28, 0.22, 12, 8);
}
export function arcade(R) {
  const { K } = R, body = 0xc8483c;
  K.mat(body, 'plain', F.gloss);
  K.push(0, 0, 0, -HP); K.extrude([[-0.4, 0], [0.35, 0], [0.35, 0.95], [0.5, 1.05], [0.5, 1.15], [0.2, 1.22], [0.1, 1.8], [0.35, 1.9], [0.35, 2.2], [-0.4, 2.2]], -0.42, 0.42, { b: 0.02 }); K.pop();
  K.mat(0x2e2a36, 'plain'); K.box(0, 1.17, 0.36, 0.8, 0.04, 0.3, { b: 0.01 });
  R.at(0, 1.5, 0.165, 0, () => { K.mat(0x1e1c28, 'plain'); K.box(0, 0, 0, 0.76, 0.6, 0.02, { b: 0 }); R.art('game', PAINT.game, 0, 0, 0.013, 0.64, 0.48, { glow: true, tint: [0.75, 0.75, 0.75], px: 240 }); }, -0.17);
  K.mat(0xffd060, 'plain', F.lamp); K.box(0, 2.05, 0.355, 0.7, 0.2, 0.02, { b: 0 });
  K.mat(0x2e2a36, 'plain'); K.rod([-0.2, 1.19, 0.38], [-0.2, 1.3, 0.38], 0.012, 0.012, 4); K.mat(0xe84040, 'plain', F.gloss); K.ball(-0.2, 1.31, 0.38, 0.035, 0.035, 0.035, 8, 5);
  [0x50a0ff, 0xffc040, 0x50e080].forEach((c, i) => { K.mat(c, 'plain', F.gloss); K.cyl(0.05 + i * 0.1, 1.19, 0.38 + (i % 2) * 0.05, 0.03, 0.03, 0.02, 8); });
  R.glow(0, 1.5, 0.5, 0x80c0ff, 0.9, 0.15);
}
