import { mul, mix, curve, roundRect } from '../../town/kit.js';
import { PAL, FLOWERS, bush } from '../../town/parts.js';
import { F } from './mat.js';
import * as f from './furn.js';

const HP = Math.PI / 2;

/** Horizontal ring. */
export function hring(K, x, y, z, R, r, seg = 24, rs = 6) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, seg, rs); K.pop(); }

/** Glass bell jar on a wooden base. */
export function bellJar(R, x, y, z, r = 0.22, h = 0.5, inside) {
  const { K, G } = R;
  K.mat(f.WOOD_D, 'wood', F.floor); K.lathe(x, y, z, [[r * 1.2, 0], [r * 1.2, 0.04], [r * 1.08, 0.07], [0, 0.07]], 18);
  if (inside) inside(x, y + 0.07, z);
  G.mat(0xcfeeff, 'plain');
  const p = [[r, 0], [r, h - r]]; for (let i = 1; i <= 6; i++) { const a = (i / 6) * HP; p.push([Math.cos(a) * r, h - r + Math.sin(a) * r]); }
  G.lathe(x, y + 0.07, z, p, 18);
  K.mat(PAL.brass, 'plain', F.metal); K.ball(x, y + 0.07 + h + 0.02, z, 0.03, 0.03, 0.03, 8, 5);
}

export function egg(K, x, y, z, s = 1, col = 0xfbf0d8, spot = 0x6ab86a) {
  K.mat(col, 'plain', F.gloss);
  const P = (t) => [Math.sin(t * Math.PI) * 0.13 * (1.1 - t * 0.25) * s, (0.5 - Math.cos(t * Math.PI) * 0.5) * 0.34 * s];
  K.lathe(x, y, z, Array.from({ length: 11 }, (_, i) => P(i / 10)), 14);
  K.mat(spot, 'plain', F.gloss);
  for (let i = 0; i < 6; i++) { const t = 0.3 + (i % 3) * 0.18, a = i * 2.4, [r, h] = P(t); K.push(x + Math.cos(a) * r * 0.95, y + h, z + Math.sin(a) * r * 0.95, HP - a); K.ball(0, 0, 0, 0.035 * s, 0.04 * s, 0.015 * s, 8, 5, { ao: 0 }); K.pop(); }
}

export function specimen(R, x, y, z, s = 1, col = 0x50e0a0) {
  const { K, G } = R;
  K.mat(mul(col, 0.55), 'plain', F.liquid); K.cyl(x, y, z, 0.1 * s, 0.1 * s, 0.2 * s, 12, { b: 0 });
  K.mat(mix(col, 0xffffff, 0.5), 'plain', F.glow); K.ball(x, y + 0.2 * s, z, 0.04 * s, 0.04 * s, 0.04 * s, 8, 6);
  G.mat(0xd8f4ff, 'plain'); G.lathe(x, y, z, [[0.11 * s, 0], [0.11 * s, 0.26 * s], [0.08 * s, 0.3 * s]], 12);
  K.mat(PAL.brass, 'plain', F.metal); K.cyl(x, y + 0.29 * s, z, 0.09 * s, 0.09 * s, 0.05 * s, 12, { b: 0.01 });
}

export function microscope(K, x, y, z, ry = 0) {
  K.push(x, y, z, ry);
  K.mat(0x3e4458, 'plain', F.gloss); K.box(0, 0.025, 0, 0.2, 0.05, 0.26, { b: 0.015 }); K.box(0, 0.16, 0.03, 0.16, 0.02, 0.14, { b: 0.005 });
  K.mat(0xf0e8d8, 'plain', F.gloss); K.tube(curve([[0, 0.04, -0.09], [0, 0.2, -0.12], [0, 0.32, -0.06], [0, 0.34, 0.02]], 8), 0.03, 6);
  K.mat(PAL.brass, 'plain', F.metal); K.rod([0, 0.22, 0.06], [0, 0.46, -0.02], 0.035, 0.03, 10);
  K.mat(0x3e4458, 'plain'); K.rod([0, 0.46, -0.02], [0, 0.5, -0.035], 0.025, 0.025, 8);
  K.pop();
}

export function testTubes(K, x, y, z, ry = 0) {
  K.push(x, y, z, ry);
  K.mat(f.WOOD_L, 'wood'); K.box(0, 0.015, 0, 0.5, 0.03, 0.12, { b: 0.008 }); K.box(0, 0.16, 0, 0.5, 0.025, 0.1, { b: 0.005 });
  for (const s of [-1, 1]) K.box(s * 0.24, 0.09, 0, 0.025, 0.16, 0.1, { b: 0.005 });
  [0xff6080, 0xffc040, 0x60e080, 0x50b0ff, 0xb080ff].forEach((c, i) => {
    const px = -0.16 + i * 0.08;
    K.mat(mul(c, 0.7), 'plain', F.glow); K.cyl(px, 0.03, 0, 0.025, 0.025, 0.12 + (i % 2) * 0.05, 8, { b: 0 });
    K.mat(0xd8f0ff, 'plain', F.glass); K.cyl(px, 0.15 + (i % 2) * 0.05, 0, 0.025, 0.025, 0.12 - (i % 2) * 0.05, 8, { b: 0 });
  });
  K.pop();
}

/** Banker's lamp with a green glass shade. */
export function deskLamp(R, x, y, z, ry = 0, light = true) {
  R.at(x, y, z, ry, () => {
    const { K } = R;
    K.mat(PAL.brass, 'plain', F.metal); K.lathe(0, 0, 0, [[0.12, 0], [0.11, 0.03], [0.03, 0.06], [0.02, 0.4]], 12);
    K.tube(curve([[0, 0.38, 0], [0, 0.46, 0.03], [0, 0.44, 0.1]], 5), 0.018, 5);
    K.mat(0x2f9a68, 'plain', F.gloss); K.push(0, 0.4, 0.12, 0, 0, HP); K.lathe(0, -0.18, 0, [[0.1, 0], [0.1, 0.36]], 12, { a0: -HP, arc: Math.PI }); K.pop();
    K.mat(0xffd890, 'plain', F.lamp); K.box(0, 0.4, 0.12, 0.34, 0.01, 0.18, { b: 0 }); K.ball(0, 0.39, 0.12, 0.08, 0.03, 0.04, 8, 5);
    R.glow(0, 0.36, 0.15, 0xffc070, 0.6, 0.35);
    if (light) R.lamp(0, 0.35, 0.3, 0xffc070, 2.6, 0.8);
  });
}

/** Retro mainframe cabinet with tape reels. */
export function mainframe(R, w, h, d, body, o = {}) {
  const { K } = R, glow = o.glow ?? 0x50e0a0;
  K.mat(mul(body, 0.6), 'plain'); K.box(0, 0.06, 0, w - 0.1, 0.12, d - 0.1, { b: 0.01 });
  K.mat(body, 'plain', F.gloss); K.box(0, h / 2 + 0.05, 0, w, h - 0.1, d, { b: 0.06, ao: 0.15 });
  K.mat(o.band ?? 0x7a5aa8, 'plain', F.gloss); K.box(0, h - 0.12, 0.005, w + 0.02, 0.14, d + 0.02, { b: 0.04 });
  const z = d / 2;
  K.mat(0x3a3c50, 'plain'); K.box(0, h * 0.68, z, w - 0.24, h * 0.36, 0.04, { b: 0.015 });
  if (o.reels !== false) {
    for (const s of [-1, 1]) {
      const r = Math.min(w * 0.2, h * 0.15);
      R.mover(s * w * 0.22, h * 0.68, z + 0.05, (k) => {
        k.mat(0xd8dce4, 'plain', F.metal); k.rod([0, 0, -0.02], [0, 0, 0.02], r, r, 20, { b: 0.01 });
        k.mat(0x6a4a3a, 'plain'); k.rod([0, 0, 0.02], [0, 0, 0.025], r * 0.7, r * 0.7, 16, { b: 0 });
        k.mat(0xd8dce4, 'plain', F.metal); for (let i = 0; i < 3; i++) k.rbox(0, 0, 0.03, r * 1.9, r * 0.22, 0.015, 0, 0, i * 1.047, { b: 0 });
        k.mat(PAL.brass, 'plain', F.metal); k.ball(0, 0, 0.04, r * 0.2, r * 0.2, 0.03, 8, 5);
      }, (m, t) => { m.rotation.z = -(t * 1.5 + Math.sin(t * 0.7 + s) * 1.5) * (s > 0 ? 1.3 : 1); });
    }
  } else R.screen(0, h * 0.68, z + 0.025, w - 0.36, h * 0.36 - 0.12, o.mode ?? 1, glow);
  // control strip
  K.mat(mul(body, 0.85), 'plain'); K.box(0, h * 0.42, z + 0.02, w - 0.24, 0.3, 0.06, { b: 0.02 });
  f.buttons(K, 0, h * 0.42 + 0.07, z + 0.06, Math.floor((w - 0.4) / 0.12)); f.buttons(K, 0, h * 0.42 - 0.06, z + 0.06, Math.floor((w - 0.4) / 0.12), 0.12, [0x50a0ff, 0xffc040, 0x50e080]);
  K.mat(mul(body, 0.65), 'plain'); for (let i = 0; i < 6; i++) K.box(-w * 0.08, 0.25 + i * 0.07, z + 0.005, w * 0.55, 0.03, 0.02, { b: 0 });
  K.mat(0x8a8a98, 'plain', F.metal); for (const s of [-1, 1]) K.box(s * (w / 2 - 0.06), h / 2, z + 0.01, 0.05, h - 0.4, 0.04, { b: 0.01 });
  f.gauge(K, w * 0.39, 0.42, z, 0.08);
  if (o.top !== false && h < 3) { // valve tubes on the roof
    K.mat(0x4a4a58, 'plain', F.metal); K.box(0, h + 0.04, 0, w * 0.7, 0.08, 0.4, { b: 0.02 });
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * w * 0.16; K.mat(mul(i % 2 ? glow : 0xffb050, 0.8), 'plain', F.pulse); K.phase = i * 0.27; K.lathe(x, h + 0.08, 0, [[0.05, 0], [0.06, 0.12], [0.04, 0.2], [0, 0.22]], 10); }
  }
  R.glow(0, h * 0.5, z + 0.3, glow, 1.0, 0.12);
}

/** Glass terrarium on a cabinet. */
export function terrarium(R, w, d, h, col = f.WOOD) {
  const { K, G } = R, b = 0.85;
  f.cabinet(K, w, b, d, col, { n: 3 });
  K.mat(PAL.soil, 'soil'); K.box(0, b + 0.08, 0, w - 0.1, 0.16, d - 0.1, { b: 0.02 });
  K.mat(0x7ab048, 'leaf', F.leaf); K.grid(10, 5, (u, v) => [(u - 0.5) * (w - 0.1), b + 0.17 + Math.sin(u * 7 + v * 3) * 0.03 + (1 - v) * 0.06, (v - 0.5) * (d - 0.1)]);
  for (let i = 0; i < 5; i++) { const x = (i / 4 - 0.5) * (w - 0.6); bush(K, x, b + 0.35, -d * 0.2 + (i % 2) * 0.15, 0.2 + (i % 3) * 0.05, { n: 3, flowers: i % 2 ? FLOWERS[i % 4] : null, nf: 5, fs: 0.06 }); }
  for (let i = 0; i < 8; i++) f.blade(K, K.rnd(-w / 2 + 0.3, w / 2 - 0.3), b + 0.2, -d * 0.25, K.rnd(0.5, 2.6), 0.5, 0.16, 1.3, 0.6, PAL.leafLight, 0.01);
  K.mat(0xb0a898, 'stone'); K.ball(w * 0.2, b + 0.25, d * 0.2, 0.18, 0.12, 0.14, 8, 6, { wob: 0.15 });
  K.mat(0x5ab8e0, 'plain', F.gloss); K.cyl(-w * 0.2, b + 0.18, d * 0.2, 0.22, 0.22, 0.03, 14, { b: 0 });
  K.mat(PAL.brass, 'plain', F.metal);
  const X = w / 2 - 0.03, Z = d / 2 - 0.03, top = b + h;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * X, b + h / 2, sz * Z, 0.05, h, 0.05, { b: 0.01 });
  for (const y of [b + 0.03, top]) { for (const s of [-1, 1]) { K.box(0, y, s * Z, w, 0.05, 0.05, { b: 0.01 }); K.box(s * X, y, 0, 0.05, 0.05, d, { b: 0.01 }); } }
  // pitched glass roof
  const ridge = top + 0.35;
  K.box(0, ridge, 0, w, 0.05, 0.05, { b: 0.01 });
  for (let i = 0; i <= 3; i++) { const x = -X + (i / 3) * X * 2; for (const s of [-1, 1]) K.beam([x, top, s * Z], [x, ridge, 0], 0.04, 0.04, { b: 0 }); }
  G.mat(0xd0f4e8, 'plain');
  G.box(0, b + h / 2, 0, X * 2, h, Z * 2, { b: 0, skip: 'yY' });
  for (const s of [-1, 1]) { G.face([[-X, top, s * Z], [X, top, s * Z], [X, ridge, 0], [-X, ridge, 0]], [0, 1, s]); G.face([[s * X, top, -Z], [s * X, top, Z], [s * X, ridge, 0]], [s, 0, 0]); }
  R.many(6, 4, 0, b + h * 0.6, 0, [0xffd84a, 0xffffff, 0xff9ac0, 0x90c8ff], 0.07, { a: 0.15, b: Math.min(d, w) * 0.35 });
  R.many(4, 10, 0, b + 0.3, 0, 0xd8ff90, 0.025, { a: h * 0.7, b: d * 0.4, k: 2 });
}

/** Armillary sphere with turning rings. */
export function orrery(R, x, y, z, r = 0.4) {
  const { K } = R;
  K.mat(f.WOOD_D, 'wood'); K.lathe(x, y, z, [[r * 0.5, 0], [r * 0.45, 0.05], [0.05, 0.1], [0.04, 0.25]], 14);
  const cy = y + 0.25 + r;
  K.mat(0xffc040, 'plain', F.glow); K.ball(x, cy, z, r * 0.22, r * 0.22, r * 0.22, 14, 10);
  R.glow(x, cy, z, 0xffb040, r * 1.4, 0.4);
  [[1, 0.4, 0x5aa0e8], [0.75, -0.7, 0xe86a50], [0.52, 1.1, 0x7ac870]].forEach(([k, tilt, c], i) => {
    R.mover(x, cy, z, (m) => { m.mat(PAL.brass, 'plain', F.metal); hring(m, 0, 0, 0, r * k, 0.014, 32, 4); m.mat(c, 'plain', F.gloss); m.ball(r * k, 0, 0, r * 0.11, r * 0.11, r * 0.11, 10, 8); },
      (m, t) => { m.rotation.set(tilt, t * (0.5 + i * 0.35), 0, 'XZY'); });
  });
}

/** Toothed gear in the XY plane. */
export function gear(K, r, n, col = PAL.brass, th = 0.08) {
  K.mat(col, 'plain', F.metal);
  K.torus(0, 0, 0, r * 0.82, r * 0.1, n * 2, 6);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; K.rbox(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, 0, r * 0.22, (r * 3.2) / n, th, 0, 0, a, { b: 0.01 }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; K.rbox(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 0, r * 0.8, r * 0.12, th * 0.7, 0, 0, a, { b: 0.01 }); }
  K.rod([0, 0, -th], [0, 0, th], r * 0.2, r * 0.2, 12, { bottom: true });
}

export function telescope(K) {
  K.mat(f.WOOD, 'wood');
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.rod([Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45], [0, 1.2, 0], 0.03, 0.035, 6); }
  K.mat(PAL.brass, 'plain', F.metal); K.cyl(0, 1.15, 0, 0.08, 0.08, 0.15, 10);
  K.push(0, 1.4, 0, 0, 1.0);
  K.lathe(0, -0.6, 0, [[0.04, -0.1], [0.04, 0], [0.08, 0.02], [0.08, 0.5], [0.11, 0.52], [0.12, 1.2], [0.14, 1.22], [0.14, 1.3], [0.11, 1.3]], 14);
  K.mat(0x6a4a90, 'plain', F.gloss); K.lathe(0, -0.6, 0, [[0.118, 0.65], [0.124, 1.05]], 14);
  K.mat(0x8ac0ff, 'plain', F.glass); K.lathe(0, -0.6, 0, [[0.12, 1.28], [0, 1.28]], 14);
  K.pop();
}

export function filing(K, col = 0x7a9a8a, n = 4) {
  const h = n * 0.36 + 0.1;
  K.mat(col, 'plain', F.gloss); K.box(0, h / 2, 0, 0.6, h, 0.65, { b: 0.03 });
  for (let i = 0; i < n; i++) {
    const y = 0.25 + i * 0.36, out = i === n - 2 ? 0.2 : 0;
    K.mat(mix(col, 0xffffff, 0.1), 'plain', F.gloss); K.box(0, y, 0.33 + out / 2, 0.52, 0.32, 0.04 + out, { b: 0.015 });
    K.mat(0xe0e4e8, 'plain', F.metal); K.box(0, y - 0.04, 0.37 + out, 0.2, 0.03, 0.04, { b: 0.01 });
    K.mat(0xfbf3e2, 'plain'); K.box(0, y + 0.07, 0.355 + out, 0.14, 0.06, 0.01, { b: 0 });
    if (out) for (let j = 0; j < 4; j++) { K.mat([0xf0d080, 0xe8a0a0, 0xa0c8e8, 0xf0d080][j], 'plain'); K.box(0, y + 0.18, 0.36 + j * 0.045, 0.44, 0.08, 0.02, { b: 0 }); }
  }
  return h;
}

export function desk(K, w, d, h = 0.9, col = f.WOOD, top) {
  K.mat(top ?? col, 'wood', F.floor); K.push(0, h, 0, 0, -HP); K.extrude(roundRect(w, d, 0.08, 3), -0.08, 0, { b: 0.025 }); K.pop();
  for (const s of [-1, 1]) { K.push(s * (w / 2 - 0.38), 0, 0); f.cabinet(K, 0.62, h - 0.07, d - 0.12, mul(col, 0.92), { rows: 3, n: 1 }); K.pop(); }
  K.mat(mul(col, 0.8), 'wood'); K.box(0, h * 0.55, -d / 2 + 0.1, w - 1.3, h * 0.6, 0.05, { b: 0.01 });
  K.box(0, h - 0.15, d / 2 - 0.1, w - 1.4, 0.14, 0.05, { b: 0.01 });
}

export function officeChair(K, col = 0x8a4a50) {
  K.mat(0x4a4a58, 'plain', F.metal);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; K.rod([0, 0.12, 0], [Math.cos(a) * 0.3, 0.07, Math.sin(a) * 0.3], 0.025, 0.02, 5); K.ball(Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3, 0.04, 0.04, 0.04, 6, 4); }
  K.cyl(0, 0.1, 0, 0.035, 0.035, 0.4, 8); K.rod([0, 0.5, -0.2], [0, 0.8, -0.3], 0.03, 0.03, 6);
  f.cushion(K, 0, 0.55, 0, 0.56, 0.14, 0.54, col, 0.3);
  K.push(0, 0.95, -0.28, 0, -0.12); f.cushion(K, 0, 0, 0, 0.52, 0.55, 0.13, col, 0.3); K.pop();
}

export function cable(K, pts, col = 0x3a3c50, r = 0.03) { K.mat(col, 'plain', F.gloss); K.tube(curve(pts, pts.length * 5), r, 6); }
