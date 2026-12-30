import { M, LOW, HP, mul, FXM, part } from './rocket-kit.js';
import * as art from './rocket-art.js';

// Arcade cabinets, prizes and neon for the Game Corner.

export const NEON = [0xff3a9a, 0x30d0ff, 0xffc830, 0x60f070, 0xa060ff, 0xff7a30];
export const THEMES = [
  { name: 'LUCKY 7', a: 0xe8304a, b: 0xffc830, mode: FXM.reel, slot: true },
  { name: 'INVADERS', a: 0x2a6ae8, b: 0x40e0ff, mode: FXM.invader },
  { name: 'TURBO', a: 0xff7a20, b: 0xff3a8a, mode: FXM.racer },
  { name: 'MEGA SPIN', a: 0x8a40e0, b: 0xffd040, mode: FXM.reel, slot: true },
  { name: 'BLOCKS', a: 0x20b080, b: 0xc0ff50, mode: FXM.blocks },
  { name: 'STARFALL', a: 0xe040a0, b: 0x80e0ff, mode: FXM.invader },
  { name: 'JACKPOT', a: 0xf0a020, b: 0xe8304a, mode: FXM.reel, slot: true },
];
const INK = 0x241a3a;

export function arcadeArt(B) {
  return THEMES.map((t, i) => ({
    ...t,
    top: B.art('mq' + i, 256, 80, art.marquee(t.name, art.css(t.a), art.css(t.b))),
    low: B.art('bl' + i, 160, 112, art.belly(art.css(t.a), art.css(t.b), i)),
    side: B.art('sd' + i, 96, 224, art.sideArt(art.css(t.a), art.css(t.b), i)),
  }));
}

/** One cabinet. Back at z = 0, front toward +Z, `w` wide and `d` deep. */
export function cabinet(B, t, w, d, ph, { sides = 0, hero = false } = {}) {
  const K = B.K, body = hero ? 0xf0b030 : t.a, fx = hero ? M.metal : M.gloss;
  const H = hero ? 2.35 : 2.15, bd = d * 0.62, tilt = 0.42;
  const sy = 1.12, sh = H - 0.42 - sy, run = Math.min(sh * Math.tan(tilt), bd * 0.7), ang = Math.atan2(run, sh), len = Math.hypot(run, sh);
  // plinth and lower body
  K.m(INK); K.box(0, 0.06, bd / 2, w - 0.06, 0.12, bd, { b: 0 });
  K.m(body, fx); K.box(0, 0.55, bd / 2, w - 0.04, 0.9, bd, { b: 0.03, ao: 0.25, skip: 'y' });
  B.dec(t.low, 0, 0.56, bd + 0.006, w * 0.7, 0.5, 1, 0.95);
  // upper body wedge
  K.push(0, 0, 0, -HP);
  K.m(mul(body, 0.8), fx);
  const prof = [[0, 0.98], [bd, 0.98], [bd, sy], [bd - run, sy + sh], [bd, sy + sh + 0.08], [bd, H], [0, H]];
  K.extrude(prof, -w / 2 + 0.03, w / 2 - 0.03, { b: 0 });
  K.pop();
  // side cheeks with neon edge
  for (const s of [-1, 1]) {
    K.push(s * (w / 2 - 0.03), 0, 0, -HP);
    K.m(body, fx);
    K.extrude([[0, 0.1], [bd + 0.04, 0.1], [bd + 0.04, 0.86], [d, 0.92], [d, 1.04], [bd + 0.06, sy + 0.06], [bd - run + 0.1, sy + sh], [bd + 0.06, sy + sh + 0.08], [bd + 0.06, H + 0.03], [0, H + 0.03]], -0.03, 0.03, { b: 0 });
    K.pop();
    if (!LOW) { B.E.set(t.b, 1.5, FXM.breathe, ph, 2).box(s * (w / 2 - 0.03), 0.5, bd + 0.05, 0.05, 0.7, 0.02, { b: 0 }); }
  }
  if (sides) for (const s of [-1, 1]) if (sides === 2 || sides === s) B.at(s * (w / 2 + 0.004), 0, bd / 2, s * HP, () => B.dec(t.side, 0, 1.0, 0, bd * 0.8, 1.6));
  // control deck
  K.m(INK, M.gloss); K.box(0, 1.0, (bd + d) / 2 - 0.02, w - 0.1, 0.1, d - bd + 0.04, { b: 0.02 });
  const dz = (bd + d) / 2;
  if (t.slot || hero) {
    for (let i = 0; i < 3; i++) { B.E.set([0xff4040, 0xffd040, 0x40e0ff][i], 1.6, FXM.chase, i / 3 + ph, 1.2).box((i - 1) * w * 0.22, 1.065, dz, 0.13, 0.04, 0.09, { b: 0 }); }
    K.m(0xd0d4e0, M.metal); K.box(w * 0.3, 0.86, bd + 0.01, 0.1, 0.12, 0.03, { b: 0 });
    K.m(0x8a90a0, M.metal); K.box(0, 0.2, bd + 0.06, w * 0.6, 0.1, 0.14, { b: 0.02 });
  } else {
    K.m(0x101018); K.rod([-w * 0.2, 1.05, dz], [-w * 0.2, 1.17, dz], 0.015, 0.015, 5);
    K.m(0xff3040, M.gloss); K.ball(-w * 0.2, 1.19, dz, 0.045, 0.045, 0.045, 8, 5);
    for (let i = 0; i < 3; i++) { K.e([0xffd040, 0x40c0ff, 0x60ff80][i], 1.3); K.cyl(w * 0.05 + i * 0.11, 1.05, dz + (i % 2) * 0.04, 0.04, 0.035, 0.03, 8, { b: 0 }); }
  }
  // screen
  B.at(0, sy + sh / 2, bd - run / 2, 0, () => {
    K.m(0x100c1c); K.face([[-w / 2 + 0.07, -len / 2, 0.005], [w / 2 - 0.07, -len / 2, 0.005], [w / 2 - 0.07, len / 2, 0.005], [-w / 2 + 0.07, len / 2, 0.005]], [0, 0, 1]);
    B.game(0, 0, 0.012, w - 0.24, len - 0.1, hero ? FXM.reel : t.mode, t.slot ? t.a : t.b, ph, hero ? 1.35 : 1.15);
  }, -ang);
  // marquee
  B.dec(t.top, 0, H - 0.17, bd + 0.008, w - 0.14, 0.27, 1, 1.5);
  // glowing crown so rows read from above
  B.E.set(hero ? 0xffd040 : t.b, 1.3, hero ? FXM.hue : FXM.breathe, ph, hero ? 0.4 : 1.6).box(0, H + 0.02, bd * 0.5, w - 0.16, 0.04, bd * 0.7, { b: 0 });
  B.glowPool(0, d + 0.55, w * 0.75, 0.9, t.a, 0.4, 0.03);
  if (t.slot && !hero && !LOW) { // pull lever tucked on the deck
    K.m(0xd0d4e0, M.metal); K.rod([w * 0.38, 1.05, dz], [w * 0.38, 1.3, dz + 0.03], 0.015, 0.015, 5);
    K.m(0xff3040, M.gloss); K.ball(w * 0.38, 1.32, dz + 0.03, 0.05, 0.05, 0.05, 8, 5);
  }
}

/** Row of chasing bulbs along X. */
export function bulbs(B, x0, x1, y, z, gap = 0.3, col = 0xffd890, sp = 1.2, r = 0.055) {
  const n = Math.max(2, Math.round((x1 - x0) / (gap * (LOW ? 1.6 : 1))));
  for (let i = 0; i <= n; i++) B.E.set(Array.isArray(col) ? col[i % col.length] : col, 2.2, FXM.chase, (i % 4) / 4, sp).bulb(x0 + ((x1 - x0) * i) / n, y, z, r);
}

/** Neon tube outline in XY. */
export function neonPath(B, pts, z, col, { r = 0.035, k = 2.2, mode = FXM.steady, ph = 0, closed = false } = {}) {
  const P = pts.map(([x, y]) => [x, y, z]); if (closed) P.push(P[0]);
  B.E.set(col, k, mode, ph, 1.5).tube(P, r, 5);
}

export function neonSign(B, key, label, x, y, z, w, h, col, o = {}) {
  const r = B.art(key, Math.round(Math.min(900, (128 * w) / h)), 128, art.neon(label, art.css(col), o));
  B.K.m(0x1a1030, M.gloss); B.K.panel(x, y, z, w + 0.16, h + 0.16, 0.1, 0.12);
  B.dec(r, x, y, z + 0.106, w, h, 1, 1.7);
  B.glowHalo(x, y, z + 0.02, w * 0.75, h * 1.5, col, 0.3);
}

// ---------------------------------------------------------------- prizes
const plushGeo = (kind) => part('rk-plush' + kind, (K) => {
  const eyes = (y, z, s = 0.07) => { K.m(0x201828, M.gloss); for (const d of [-1, 1]) K.ball(d * s, y, z, 0.022, 0.03, 0.015, 6, 4); };
  if (kind === 0) { // round pink singer
    K.m(0xffa8c8, M.cloth); K.ball(0, 0.2, 0, 0.21, 0.2, 0.19, 12, 8);
    for (const d of [-1, 1]) { K.cyl(d * 0.12, 0.32, 0, 0.07, 0.01, 0.12, 6); K.ball(d * 0.1, 0.03, 0.1, 0.07, 0.04, 0.08, 6, 4); }
    K.ball(0.02, 0.38, 0.1, 0.06, 0.05, 0.05, 6, 4);
    K.m(0x30a0c0, M.gloss); for (const d of [-1, 1]) K.ball(d * 0.08, 0.22, 0.175, 0.04, 0.045, 0.02, 6, 4);
  } else if (kind === 1) { // sleepy giant
    K.m(0x2a6a78, M.cloth); K.ball(0, 0.24, 0, 0.27, 0.26, 0.22, 12, 8); K.ball(0, 0.5, 0.02, 0.17, 0.14, 0.15, 10, 7);
    for (const d of [-1, 1]) { K.cyl(d * 0.11, 0.58, 0, 0.05, 0.01, 0.09, 6); K.ball(d * 0.25, 0.26, 0.04, 0.08, 0.13, 0.09, 8, 5); }
    K.m(0xf4e4c0, M.cloth); K.ball(0, 0.22, 0.1, 0.2, 0.2, 0.14, 10, 7); K.ball(0, 0.48, 0.1, 0.13, 0.09, 0.09, 10, 6);
    for (const d of [-1, 1]) K.ball(d * 0.15, 0.08, 0.18, 0.09, 0.09, 0.06, 8, 5);
    K.m(0x302830); for (const d of [-1, 1]) K.box(d * 0.05, 0.5, 0.185, 0.05, 0.012, 0.01, { b: 0 });
  } else if (kind === 2) { // electric mouse
    K.m(0xffd23a, M.cloth); K.ball(0, 0.13, 0, 0.13, 0.14, 0.12, 10, 7); K.ball(0, 0.32, 0.01, 0.15, 0.12, 0.13, 10, 7);
    for (const d of [-1, 1]) { K.m(0xffd23a, M.cloth); K.rod([d * 0.07, 0.4, 0], [d * 0.15, 0.54, 0], 0.04, 0.025, 6); K.m(0x302830); K.rod([d * 0.15, 0.54, 0], [d * 0.18, 0.6, 0], 0.026, 0.005, 6); K.m(0xff4040); K.ball(d * 0.1, 0.29, 0.1, 0.03, 0.03, 0.02, 6, 4); }
    eyes(0.34, 0.13, 0.055);
  } else if (kind === 3) { // little dragon
    K.m(0x7aa8f0, M.cloth); K.ring(0, 0.07, 0, 0.13, 0.07, 12, 6); K.tube([[0, 0.07, -0.1], [0, 0.2, -0.06], [0, 0.32, 0]], 0.065, 8);
    K.ball(0, 0.38, 0.02, 0.12, 0.11, 0.12, 10, 7); K.m(0xffffff, M.cloth); K.ball(0, 0.35, 0.12, 0.07, 0.05, 0.06, 8, 5);
    for (const d of [-1, 1]) K.ball(d * 0.14, 0.42, 0, 0.07, 0.04, 0.02, 6, 4);
    eyes(0.41, 0.12, 0.05);
  } else { // fairy
    K.m(0xf8b0b0, M.cloth); K.ball(0, 0.17, 0, 0.17, 0.17, 0.15, 10, 7);
    for (const d of [-1, 1]) { K.m(0xf8b0b0, M.cloth); K.rod([d * 0.08, 0.28, 0], [d * 0.15, 0.38, 0], 0.06, 0.03, 6); K.m(0x8a5a40); K.rod([d * 0.15, 0.38, 0], [d * 0.18, 0.43, 0], 0.03, 0.005, 6); }
    eyes(0.2, 0.14, 0.06);
  }
});
export function plush(K, kind, x, y, z, s = 1, ry = 0) { K.push(x, y, z, ry, 0, 0, s); K.stamp(plushGeo(kind)); K.pop(); }

export function gift(K, x, y, z, s, col, rib = 0xffe060, ry = 0) {
  K.push(x, y, z, ry);
  K.m(col, M.gloss); K.box(0, s / 2, 0, s, s, s, { b: 0.02 });
  K.m(rib, M.gloss); K.box(0, s / 2, 0, s * 0.2, s + 0.01, s + 0.01, { b: 0 }); K.box(0, s / 2, 0, s + 0.01, s + 0.012, s * 0.2, { b: 0 });
  for (const d of [-1, 1]) K.ball(d * s * 0.14, s + 0.04, 0, s * 0.15, s * 0.09, s * 0.07, 6, 4);
  K.pop();
}
export function tm(K, x, y, z, col, r = 0.16) { K.m(col, M.metal); K.disc(x, y, z, r, 0.03, 16, { b: 0.005 }); K.m(0xf4f4ff, M.gloss); K.disc(x, y, z + 0.03, r * 0.4, 0.01, 10, { b: 0 }); K.m(INK); K.disc(x, y, z + 0.04, r * 0.15, 0.005, 8, { b: 0 }); }
export function coinStack(K, x, y, z, n, r = 0.07) { K.m(0xffc23a, M.metal); K.cyl(x, y, z, r, r, n * 0.025, 10, { b: 0.006 }); }
