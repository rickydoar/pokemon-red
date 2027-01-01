import { ballGeo } from '../../../../../../hd/rooms/civic/props.js';
import { C, FX, PI, HP, TAU, seg, mix } from '../../../scene/silph/kit.js';
import * as p from '../../../scene/silph/props.js';
import { art } from '../../../scene/silph/art.js';
import { pic } from './art.js';

// Furniture for the added floors. Same convention as the Silph kit: on y = 0, front toward +Z.

export const POP = [0xf0584a, 0xf5b030, 0x40c0a0, 0x4a88e8, 0xa868e0, 0xf07aa8];
const sphere = (r, n = 8, a0 = -HP, a1 = HP) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r]; });

/** A smooth Poké Ball for large displays. */
export function bigBall(K, x, y, z, r, top = 0xe8483c, ry = 0, rx = 0) {
  K.push(x, y, z, ry, rx, 0, r / 0.14); K.stamp(ballGeo(top, 0.14, true)); K.pop();
}

/** Framed picture or screen on a wall at z = 0. */
export function board(B, x, y, w, h, img, o = {}) {
  const K = B.K, z = o.z ?? 0.06;
  (o.wood ? K.wd(o.frame || C.walnut) : K.gl(o.frame || C.ink)); K.box(x, y, z + 0.04, w + 0.18, h + 0.18, 0.1, { b: 0.03 });
  B.decal(img, x, y, z + 0.095, w, h, o.mode ?? 1, o.k ?? 1.1);
}

// ---------------------------------------------------------------- 2F
export function showpiece(B) {
  const K = B.K, n = seg(36, 20);
  K.gl(C.white); K.lathe(0, 0, 0, [[2.3, 0, 0.7], [2.3, 0.25], [1.9, 0.28], [1.9, 0.55], [1.3, 0.6], [1.2, 0.9], [0, 0.9]], n);
  K.gl(0xe8483c); K.cyl(0, 0.32, 0, 1.92, 1.92, 0.16, n, { top: false });
  K.au(); K.fdisc(0, 0.905, 0, 1.15, n, 1.0); K.ring(0, 0.27, 0, 2.28, 0.04, n, 5);
  K.e(0xffc860, 1.6, FX.flow); K.fdisc(0, 0.29, 0, 2.15, n, 2.05);
  K.au(); K.lathe(0, 0.9, 0, [[0.7, 0], [0.4, 0.2], [0.5, 0.45], [0.8, 0.6]], 20);
  bigBall(K, 0, 2.55, 0, 1.35, 0xe8483c, 0.35, -0.25);
  // orbiting smaller balls on a gilded hoop
  K.push(0, 2.55, 0, 0, 0.35, 0.25); K.au(); K.ring(0, 0, 0, 2.15, 0.035, n, 5);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.5; bigBall(K, Math.cos(a) * 2.15, 0, Math.sin(a) * 2.15, 0.3, [0x3a78d8, 0x3a3c48, 0x48a868, 0x8a48c8][i], -a + HP); }
  K.pop();
  B.motes(0, 1, 0, 2.2, 3, 18, 0xffd890, 0.07, 1.6);
  B.pool(0, 0.02, 0, 4.5, 4.5, 0xffc080, 0.25);
  B.light(...p.wp(B, 0, 3.5, 2.5), 8, 0xffd0a0, 0.45);
}
export function plinth(B, i, h = 0.9) {
  const K = B.K, col = [0xe8483c, 0x3a78d8, 0x3a3c48, 0x48a868, 0x8a48c8][i % 5];
  K.gl(C.white); K.cyl(0, 0, 0, 0.55, 0.5, h, 18, { k0: 0.7 });
  K.gl(col); K.cyl(0, 0.15, 0, 0.555, 0.55, 0.14, 18, { top: false });
  K.au(); K.cyl(0, h, 0, 0.52, 0.52, 0.05, 18);
  bigBall(K, 0, h + 0.45, 0, 0.36, col, 0.3 * (i % 3 - 1), -0.3);
  if (i % 5 === 2) { K.gl(0xf0c030); for (const s of [-1, 1]) K.ball(s * 0.2, h + 0.68, 0.05, 0.08, 0.1, 0.16, 8, 6); }
  B.fxTube(1, 0, h, 0, 0.45, 0.3, 1.4, 0xffe0b0, 0.25, 12);
}
export function pyramid(B) {
  const K = B.K;
  K.wd(C.oak); K.b(0, 0, 0, 2.0, 0.5, 1.4, 0.04, { ao: 0.3 });
  K.gl(0xe8483c); K.fr(0, 0.28, 0.705, 1.8, 0.2);
  for (let l = 0; l < 3; l++) for (let i = 0; i < 5 - l; i++) for (let j = 0; j < 3 - l; j++) p.ball(K, (i - (4 - l) / 2) * 0.36, 0.68 + l * 0.28, (j - (2 - l) / 2) * 0.36, 0.18, p.BALLS[l]);
}
export function gondola(B, w, v = 0) {
  p.shelfUnit(B, w, 1.5, { two: true, fill: 'balls', d: 0.9, col: C.white, v });
  const K = B.K; K.gl(POP[v % 6]); K.b(0, 1.5, 0, w + 0.05, 0.4, 0.12, 0.04);
  K.e(0xfff0d0, 1.2, FX.soft); for (const s of [-1, 1]) K.box(0, 1.7, s * 0.065, w - 0.4, 0.1, 0.01, { b: 0 });
}
export function racking(B, w, h = 2.4) {
  const K = B.K, d = 0.9;
  K.m(0x2f5aa8, FX.metal); for (const a of [-1, 1]) for (const b of [-1, 1]) K.q(a * w / 2, 0, b * d / 2, 0.1, h, 0.1);
  for (let l = 0; l < 3; l++) {
    const y = 0.15 + l * (h / 3);
    K.m(0xf08030, FX.metal); for (const b of [-1, 1]) K.q(0, y, b * d / 2, w, 0.1, 0.08);
    K.m(0x8a94a8); K.q(0, y + 0.06, 0, w, 0.04, d);
    const n = Math.floor(w / 0.8);
    for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; if ((i + l) % 3 === 0) p.crate(K, x, y + 0.1, 0, 0.62, 0xc84a40); else p.cardboard(K, x, y + 0.1, 0, 0.66); }
  }
}

// ---------------------------------------------------------------- 3F
export function draftTable(B, i = 0) {
  const K = B.K;
  K.wd(C.oak); for (const s of [-1, 1]) { K.beam([s * 0.7, 0, 0.3], [s * 0.7, 0.95, -0.1], 0.07); K.beam([s * 0.7, 0, -0.4], [s * 0.7, 0.95, -0.1], 0.07); }
  B.at(0, 1.0, -0.05, 0, () => {
    K.gl(C.white); K.box(0, 0, 0, 1.7, 0.05, 1.1, { b: 0.02 });
    B.flat(i % 3 === 2 ? art('blueprint') : pic('sketch'), -0.1, 0.03, 0, 1.3, 0.87, 0, 1.05);
    K.m(POP[i % 6]); K.q(0.7, 0.03, 0, 0.05, 0.03, 0.8);
  }, 0.3);
  p.deskLamp(K, 0.75, 1.1, -0.4, POP[(i + 2) % 6]);
  p.stool(K, 0, 0.85, POP[i % 6], 0.62);
}
export function easel(B, i = 0) {
  const K = B.K;
  K.wd(C.wood); for (const s of [-1, 1]) K.beam([s * 0.5, 0, 0.2], [s * 0.1, 2.1, -0.1], 0.06); K.beam([0, 0, -0.6], [0, 2.0, -0.1], 0.06);
  K.box(0, 0.8, 0.12, 1.1, 0.06, 0.14, { b: 0 });
  B.at(0, 1.35, 0.08, 0, () => { K.m(C.white); K.box(0, 0, 0, 1.0, 1.0, 0.05, { b: 0.01 }); B.decal(i % 2 ? pic('wheel') : art('art' + (3 + (i % 4) / 2)), 0, 0, 0.03, 0.92, 0.92, 0, 1.1); }, -0.15);
}
export function mobile(B) {
  // a worktable of colour models under a hanging mobile of giant swatches
  const K = B.K, n = seg(28, 16);
  K.wd(C.oak); K.cyl(0, 0.75, 0, 1.8, 1.8, 0.1, n, { bottom: true });
  K.gl(C.white); K.cyl(0, 0, 0, 0.9, 0.6, 0.75, 16, { k0: 0.7 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, x = Math.cos(a) * 1.25, z = Math.sin(a) * 1.25;
    K.m(POP[i]); K.rbox(x, 0.87, z, 0.5, 0.03, 0.4, 0, -a, 0, { b: 0 });
    if (i % 2) bigBall(K, x, 1.06, z, 0.18, POP[i], -a + HP); else { K.gl(POP[(i + 2) % 6]); K.rbox(x, 1.02, z, 0.26, 0.26, 0.26, 0, a, 0, { b: 0.03 }); }
  }
  K.au(); K.cyl(0, 0.85, 0, 0.05, 0.04, 2.9, 8);
  bigBall(K, 0, 1.35, 0.0, 0.42, 0xa868e0, 0, -0.2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3, R = 1.3 + (i % 2) * 0.5, y = 3.5 - (i % 3) * 0.25, x = Math.cos(a) * R, z = Math.sin(a) * R, d = 2.5 + ((i * 0.37) % 0.6);
    K.mt(C.ink); K.rod([0, y, 0], [x, y, z], 0.02, 0.02, 4); K.rod([x, y, z], [x, d, z], 0.01, 0.01, 3);
    K.gl(POP[i]);
    if (i % 3 === 0) K.ball(x, d - 0.2, z, 0.28, 0.28, 0.28, 14, 10);
    else if (i % 3 === 1) K.rbox(x, d - 0.2, z, 0.42, 0.42, 0.42, 0.6, a, 0.6, { b: 0.04 });
    else { K.push(x, d - 0.2, z, a); K.torus(0, 0, 0, 0.24, 0.09, 16, 8); K.pop(); }
  }
  B.pool(0, 0.02, 0, 3.5, 3.5, 0xffc0e0, 0.2);
}
export function beanbags(B, i = 0) {
  const K = B.K;
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + i; K.cl(POP[(i * 2 + k) % 6]); K.puff(Math.cos(a) * 0.75, 0.3, Math.sin(a) * 0.75, 0.95, 0.65, 0.95, 0.7, 14); }
  K.gl(C.white); K.cyl(0, 0, 0, 0.3, 0.35, 0.4, 14);
}
export function printer3d(B, col = 0x40c0a0) {
  const K = B.K;
  K.gl(C.white); K.b(0, 0, 0, 1.3, 0.8, 1.1, 0.04, { ao: 0.3 });
  K.m(C.ink); for (const a of [-1, 1]) for (const b of [-1, 1]) K.q(a * 0.58, 0.8, b * 0.48, 0.07, 1.2, 0.07);
  K.b(0, 2.0, 0, 1.3, 0.12, 1.1, 0.03); K.q(0, 1.6, 0, 1.15, 0.05, 0.06); K.gl(col); K.box(0.1, 1.6, 0, 0.2, 0.2, 0.2, { b: 0.03 });
  K.gl(col); K.lathe(0, 0.8, 0, sphere(0.32, 6, -HP, 0.3).map(([r, y]) => [r, y + 0.32]), 16);
  K.e(col, 1.6); K.top(0, 0.805, 0, 1.0, 0.8);
  B.glassBox(0, 0.8, 0, 1.15, 1.2, 0.95);
  B.pool(0, 0.02, 0.6, 1.4, 1.2, col, 0.25);
}
export function swatches(B, w = 2.4) {
  const K = B.K;
  K.wd(C.oak); K.b(0, 0, 0, w, 0.8, 0.6, 0.03, { ao: 0.3 });
  for (let i = 0; i < Math.floor(w / 0.3); i++) { K.gl(POP[i % 6]); K.cyl(-w / 2 + 0.2 + i * 0.3, 0.8, (i % 2) * 0.2 - 0.1, 0.11, 0.11, 0.2 + (i % 3) * 0.06, 10); }
}
export function softbox(B) {
  const K = B.K;
  K.m(C.ink); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [0, 0.8, 0], 0.02, 0.02, 4); }
  K.rod([0, 0.7, 0], [0, 1.9, 0], 0.025, 0.025, 5);
  B.at(0, 2.0, 0, 0, () => { K.m(C.ink); K.box(0, 0, -0.15, 0.8, 0.8, 0.3, { b: 0.08 }); K.e(0xfff8f0, 1.5, FX.soft); K.fr(0, 0, 0.005, 0.72, 0.72); }, 0.3);
  B.pool(0, 0.02, 1.2, 1.5, 1.5, 0xfff4e0, 0.25);
}
export function camera(B) {
  const K = B.K;
  K.m(C.ink); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35], [0, 1.3, 0], 0.02, 0.02, 4); }
  K.box(0, 1.42, 0, 0.4, 0.26, 0.22, { b: 0.03 }); K.zc(0, 1.42, 0.1, 0.1, 0.25); K.e(0x80c0ff, 1.2); K.zc(0, 1.42, 0.35, 0.07, 0.01);
}

// ---------------------------------------------------------------- 4F
export function dummy(B, col = 0x3a78d8) {
  const K = B.K;
  K.m(C.ink); K.cyl(0, 0, 0, 0.45, 0.35, 0.25, 14); K.mt(); K.cyl(0, 0.25, 0, 0.06, 0.06, 0.6, 6);
  K.cl(col); K.puff(0, 1.2, 0, 0.7, 0.95, 0.5, 0.6, 14); K.ball(0, 1.9, 0, 0.24, 0.26, 0.24, 12, 8);
  for (const s of [-1, 1]) K.ball(s * 0.45, 1.35, 0, 0.2, 0.13, 0.13, 8, 6);
  K.gl(C.white); K.zc(0, 1.25, 0.22, 0.2, 0.05, 14); K.gl(C.red); K.zc(0, 1.25, 0.27, 0.11, 0.02, 12);
}
export function target(B) {
  const K = B.K;
  K.wd(); for (const s of [-1, 1]) K.beam([s * 0.5, 0, 0.1], [s * 0.2, 1.6, -0.1], 0.08); K.beam([0, 0, -0.7], [0, 1.6, -0.1], 0.08);
  B.at(0, 1.4, 0.05, 0, () => { [0xf0f0f0, 0x3a78d8, 0xe8483c, 0xf5c030].forEach((c, i) => { K.gl(c); K.disc(0, 0, i * 0.03, 0.7 - i * 0.17, 0.06, 24); }); }, -0.25);
}
export function bleacher(B, w, col = 0x3a78d8) {
  const K = B.K;
  for (let i = 0; i < 3; i++) {
    const z = 0.6 - i * 0.6, h = 0.4 + i * 0.4;
    K.m(C.mist); K.b(0, 0, z, w, h, 0.6, 0.02, { ao: 0.3 });
    const n = Math.floor(w / 0.7);
    for (let k = 0; k < n; k++) { K.gl((k + i) % 4 ? col : 0xf5b030); K.b(-w / 2 + ((k + 0.5) * w) / n, h, z, 0.55, 0.1, 0.45, 0.03); }
  }
}
export function ballCart(B) {
  const K = B.K;
  K.mt(); K.b(0, 0.3, 0, 1.4, 0.05, 0.8, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) K.q(a * 0.68, 0, b * 0.38, 0.04, 1.0, 0.04);
  for (const y of [0.65, 1.0]) { for (const b of [-1, 1]) K.q(0, y, b * 0.38, 1.4, 0.03, 0.03); for (const a of [-1, 1]) K.q(a * 0.68, y, 0, 0.03, 0.03, 0.8); }
  for (let i = 0; i < 12; i++) p.ball(K, -0.5 + (i % 4) * 0.33, 0.55 + ((i / 8) | 0) * 0.3 + (i % 2) * 0.05, ((i >> 2) % 2) * 0.35 - 0.17, 0.17, p.BALLS[i % 3], i);
}
export function weights(B) {
  const K = B.K;
  K.m(C.ink); for (const s of [-1, 1]) K.b(s * 1, 0, 0, 0.08, 0.9, 0.5, 0);
  for (let l = 0; l < 2; l++) { K.mt(); K.q(0, 0.4 + l * 0.4, 0, 2.1, 0.05, 0.4); for (let i = 0; i < 5; i++) { K.gl(POP[(i + l) % 6]); for (const s of [-1, 1]) K.ball(-0.8 + i * 0.4, 0.55 + l * 0.4, s * 0.12, 0.1, 0.1, 0.07, 8, 6); } }
}
export function cones(K) { for (let i = 0; i < 3; i++) { K.gl(0xf07830); K.q((i - 1) * 0.7, 0, 0, 0.4, 0.04, 0.4); K.cyl((i - 1) * 0.7, 0.04, 0, 0.15, 0.03, 0.45, 10); } }
// ---------------------------------------------------------------- 5F
export function conveyor(B, w = 7) {
  const K = B.K;
  K.m(C.slate, FX.metal); K.b(0, 0.6, 0, w, 0.25, 1.1, 0.03);
  for (let x = -w / 2 + 0.4; x < w / 2; x += 2) for (const s of [-1, 1]) K.q(x, 0, s * 0.4, 0.12, 0.6, 0.12);
  K.m(0x2a2e3a); K.top(0, 0.855, 0, w - 0.1, 0.9);
  K.m(0xf0b830, FX.hazard); K.fr(0, 0.72, 0.555, w, 0.14);
  B.fxFlat(9, 0, 0.87, 0, w / 2 - 0.1, 0.42, 0x60c0ff, 0.5, Math.round(w * 2), 1);
  const n = Math.floor(w / 0.9);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    if (i < n / 3) { K.gl(0xfaf6f0); K.lathe(x, 0.86, 0, [[0.1, 0], [0.22, 0.1], [0.26, 0.24], [0.22, 0.24], [0.1, 0.08]], 14); }
    else bigBall(K, x, 1.12, 0, 0.26, i < (2 * n) / 3 ? 0x9aa4b4 : 0xe8483c, i * 0.7);
  }
  // gantry with two arms
  for (const s of [-1, 1]) {
    const x = s * w * 0.2;
    K.gl(0xf0a030); K.b(x, 0, -0.95, 0.6, 0.9, 0.6, 0.05, { ao: 0.3 });
    K.beam([x, 0.9, -0.95], [x + 0.2, 2.2, -0.8], 0.26); K.beam([x + 0.2, 2.2, -0.8], [x, 1.9, 0], 0.2);
    K.m(C.ink); K.ball(x + 0.2, 2.2, -0.8, 0.2, 0.2, 0.2, 10, 8); K.cyl(x, 1.55, 0, 0.05, 0.12, 0.35, 8);
    K.e(0x60e0ff, 2.2); K.ball(x, 1.5, 0, 0.07);
    B.motes(x, 1.3, 0, 0.2, 0.5, 8, 0xffc060, 0.05, 2);
  }
  B.light(...p.wp(B, 0, 2.2, 1), 7, 0xffb060, 0.4);
}
export function testRig(B) {
  const K = B.K, n = seg(28, 16);
  K.m(C.slate, FX.metal); K.cyl(0, 0, 0, 1.9, 1.8, 0.35, 8);
  K.m(0xf0b830, FX.hazard); K.cyl(0, 0.05, 0, 1.92, 1.9, 0.18, 8, { top: false });
  K.e(0xc080ff, 1.5, FX.flow); K.fdisc(0, 0.36, 0, 1.4, n, 1.25);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + HP + PI / 3, x = Math.cos(a) * 1.5, z = Math.sin(a) * 1.5;
    K.gl(C.white); K.beam([x, 0.3, z], [x * 0.9, 2.6, z * 0.9], 0.25); K.beam([x * 0.9, 2.6, z * 0.9], [0, 3.2, 0], 0.2);
    K.e(0xc080ff, 2); K.ball(x * 0.8, 1.7, z * 0.8, 0.12);
  }
  K.gl(C.slate); K.cyl(0, 3.0, 0, 0.5, 0.35, 0.4, 12, { bottom: true });
  bigBall(K, 0, 1.7, 0, 0.55, 0x8a48c8, 0.3, -0.2);
  K.gl(0xff70b0); for (const s of [-1, 1]) K.ball(s * 0.36, 2.02, 0.12, 0.16, 0.13, 0.16, 10, 8);
  B.holo(0, 1.7, 0, sphere(0.85, 8), 0xc080ff, 0.8, 16);
  B.fxTube(1, 0, 0.35, 0, 0.9, 0.4, 2.7, 0xb070ff, 0.5, 16);
  B.pool(0, 0.02, 0, 3.5, 3.5, 0xa060ff, 0.35);
  B.light(...p.wp(B, 0, 2, 1), 7, 0xb070ff, 0.6, { pulse: 1 });
}
export function workbench(B, w = 2.6) {
  const K = B.K;
  K.wd(C.oak); K.b(0, 0.85, 0, w, 0.1, 0.9, 0.02, { skip: '' });
  K.m(C.slate, FX.metal); for (const s of [-1, 1]) K.b(s * (w / 2 - 0.1), 0, 0, 0.1, 0.85, 0.8, 0);
  K.gl(0xc83a30); K.b(-w / 4, 0.15, 0, 0.9, 0.65, 0.7, 0.03); K.mt(); for (let i = 0; i < 3; i++) K.fr(-w / 4, 0.3 + i * 0.18, 0.355, 0.6, 0.03);
  K.m(0x8a94a8); K.b(0, 0.95, -0.42, w, 1.0, 0.05, 0);
  for (let i = 0; i < 6; i++) { K.gl(POP[i]); K.q(-w / 2 + 0.3 + i * ((w - 0.6) / 5), 1.3 + (i % 2) * 0.15, -0.37, 0.08, 0.35, 0.05); }
  p.ball(K, 0.4, 1.12, 0.1, 0.17, 0x3a78d8); K.mt(0x4a6aa8); K.b(-0.6, 0.95, 0.2, 0.3, 0.2, 0.25, 0.02);
}

// ---------------------------------------------------------------- 6F
export function dataCore(B) {
  const K = B.K, n = seg(32, 18), G1 = 0x40f0b0;
  K.m(C.ink, FX.metal); K.lathe(0, 0, 0, [[2.4, 0], [2.4, 0.2], [2.0, 0.25], [1.9, 0.5], [0, 0.5]], 8);
  K.e(G1, 1.6, FX.flow); K.fdisc(0, 0.51, 0, 1.7, n, 1.6);
  K.e(0x30d0ff, 1.1, FX.liquid); K.cyl(0, 0.5, 0, 0.6, 0.6, 3.0, 16);
  for (let i = 0; i < 6; i++) { const y = 0.8 + i * 0.45; K.mt(0x607088); K.cyl(0, y, 0, 0.95 - (i % 2) * 0.1, 0.95 - (i % 2) * 0.1, 0.16, 16, { bottom: true }); K.e(i % 2 ? G1 : 0x40c0ff, 1.6, FX.flow); K.cyl(0, y + 0.05, 0, 0.97 - (i % 2) * 0.1, 0.97 - (i % 2) * 0.1, 0.06, 16, { top: false }); }
  K.m(C.ink, FX.metal); K.lathe(0, 3.5, 0, [[1.2, 0], [1.2, 0.25], [0.6, 0.6], [0, 0.6]], 8);
  for (let i = 0; i < 4; i++) {
    const a = i * HP + PI / 4, x = Math.cos(a) * 1.6, z = Math.sin(a) * 1.6;
    K.m(0x2c3446, FX.metal); K.b(x, 0.5, z, 0.4, 1.6, 0.4, 0.04);
    K.led(G1, 2); K.q(x, 2.1, z, 0.3, 0.08, 0.3);
    K.m([0x3a78d8, 0xe8b030, 0x40b890, 0xc84a60][i]); K.tube([[x, 2.0, z], [x * 0.8, 2.8, z * 0.8], [x * 0.5, 3.5, z * 0.5]], 0.05, 5);
  }
  B.holo(0, 0.5, 0, [[1.3, 0], [1.3, 2.9]], G1, 0.35, 8);
  B.motes(0, 0.5, 0, 1.6, 3.2, 20, G1, 0.06, 1.8);
  B.pool(0, 0.02, 0, 5, 5, 0x30e0b0, 0.35);
  B.light(...p.wp(B, 0, 2.5, 2), 9, 0x30e0c0, 0.7, { pulse: 1 });
}
export function tapeDrive(B, n = 3) {
  const K = B.K;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.95;
    K.gl(0xd8d0b8); K.b(x, 0, 0, 0.9, 2.1, 0.8, 0.03, { ao: 0.3 });
    K.m(0x2a3040); K.fr(x, 1.5, 0.405, 0.78, 0.9);
    for (const s of [-1, 1]) { K.mt(); K.zc(x + s * 0.19, 1.65, 0.4, 0.17, 0.04, 14); K.m(0x5a3a2a); K.zc(x + s * 0.19, 1.65, 0.44, 0.11, 0.01, 12); }
    for (let k = 0; k < 4; k++) { K.led(k % 2 ? 0xffb040 : 0x50ffa0); K.fr(x - 0.27 + k * 0.18, 1.22, 0.41, 0.1, 0.08); }
    K.m(0x3a6aa8); K.fr(x, 0.5, 0.405, 0.78, 0.6);
  }
}
export function coolerUnit(B) {
  const K = B.K;
  K.gl(0xc8d4e0); K.b(0, 0, 0, 1.8, 1.3, 1.0, 0.04, { ao: 0.3 });
  for (const s of [-1, 1]) { K.m(C.ink); K.fdisc(s * 0.45, 1.305, 0, 0.36, 16); K.e(0x40c0ff, 1.4); K.fdisc(s * 0.45, 1.31, 0, 0.38, 16, 0.34); K.mt(); for (let k = 0; k < 3; k++) K.rbox(s * 0.45, 1.32, 0, 0.6, 0.02, 0.1, 0, k * 1.05, 0, { b: 0 }); }
}

// ---------------------------------------------------------------- 8F
export function fireplace(B, ft) {
  const K = B.K, w = Math.min(ft.w, 3.6);
  K.m(0x8a6a58, 0, 'stone'); K.b(0, 0, 0.3, w, ft.h, 0.6, 0.03);
  K.m(0x1a1414); K.fr(0, 0.75, 0.605, w * 0.55, 1.0);
  K.m(0xe8e0d0, FX.marble); K.b(0, 1.35, 0.4, w + 0.3, 0.15, 0.85, 0.03); K.b(0, 0, 0.6, w + 0.2, 0.2, 1.2, 0.03);
  for (let i = 0; i < 6; i++) { K.br(i % 2 ? 0xff8020 : 0xffc040, 2, i * 0.3); K.cyl((i - 2.5) * 0.25, 0.28, 0.64, 0.14, 0.01, 0.4 + (i % 3) * 0.15, 6); }
  if (ft.h > 3.2) B.at(0, 0, 0.6, 0, () => p.painting(B, 0, Math.min(2.9, ft.h - 1.1), 2.1, 1.4, 'art2'));
  B.pool(0, 0.03, 1.8, 3, 2, 0xff9040, 0.35);
  B.light(...p.wp(B, 0, 1, 1.8), 7, 0xff9040, 0.6, { pulse: 1 });
}
export function bust(K) {
  K.m(0xe8e4dc, FX.marble); K.b(0, 0, 0, 0.7, 1.1, 0.7, 0.04, { ao: 0.3 }); K.b(0, 1.1, 0, 0.85, 0.1, 0.85, 0.02);
  K.au(0xc89848); K.puff(0, 1.45, 0, 0.7, 0.5, 0.4, 0.6, 12); K.ball(0, 1.9, 0, 0.2, 0.25, 0.22, 12, 10);
}
export function readingTable(B) {
  const K = B.K;
  K.wd(C.walnut); K.b(0, 0.74, 0, 2.6, 0.08, 1.2, 0.02, { skip: '' }); for (const a of [-1, 1]) for (const b of [-1, 1]) K.q(a * 1.15, 0, b * 0.48, 0.1, 0.74, 0.1);
  for (const s of [-1, 1]) {
    K.au(); K.cyl(s * 0.6, 0.82, 0, 0.03, 0.03, 0.35, 6); K.e(0x40c080, 1.0, FX.soft); K.box(s * 0.6, 1.2, 0, 0.45, 0.12, 0.2, { b: 0.05 });
    K.m(C.paper); K.rbox(s * 0.6, 0.84, 0.35, 0.5, 0.03, 0.35, 0, s * 0.2, 0, { b: 0 });
    p.chair(B, s * 0.6, 0.95, PI, 0x2f5a48); p.chair(B, s * 0.6, -0.95, 0, 0x2f5a48);
  }
  B.pool(0, 0.85, 0, 1.4, 0.7, 0xffd890, 0.3);
}

// ---------------------------------------------------------------- 9F
export function tree(K, x, y, z, s = 1, pal = 'blossom') {
  K.push(x, y, z, 0, 0, 0, s);
  K.wd(0x7a5440); K.tube([[0, 0, 0], [0.1, 0.9, 0], [-0.05, 1.7, 0.05], [0.05, 2.3, 0]], (t) => 0.2 - t * 0.1, 8);
  K.tube([[0, 1.4, 0], [0.5, 1.9, 0.1], [0.8, 2.3, 0.2]], 0.08, 6); K.tube([[0, 1.6, 0], [-0.5, 2.1, -0.1], [-0.8, 2.4, -0.2]], 0.08, 6);
  const o = { pal, size: 0.6, sw: 0.03, minY: -0.8 };
  for (const [a, b, c, r] of [[0, 2.9, 0, 1.1], [0.95, 2.5, 0.25, 0.8], [-0.95, 2.6, -0.2, 0.8], [0.2, 2.5, 0.8, 0.7], [-0.2, 2.6, -0.8, 0.7]]) K.flora.clump(a, b, c, r, r * 0.75, r, o);
  K.pop();
}
export function pond(B) {
  const K = B.K, n = seg(36, 20);
  K.m(0xd8d0c0, 0, 'stone'); K.lathe(0, 0, 0, [[3.0, 0, 0.7], [3.0, 0.4], [2.6, 0.45], [2.55, 0.1]], n);
  K.m(0x2a6a8a); K.fdisc(0, 0.12, 0, 2.6, n);
  K.e(0x3a9ac8, 0.6, FX.liquid); K.fdisc(0, 0.3, 0, 2.58, n);
  K.m(0x8a8478, 0, 'stone'); K.lathe(0, 0.1, -0.3, [[1.3, 0], [1.1, 0.4], [0.9, 0.55], [0, 0.6]], 12);
  K.m(0x5a9a48, 0, 'leaf'); K.fdisc(0, 0.68, -0.3, 0.9, 12);
  tree(K, 0, 0.6, -0.3, 1.15, 'blossom');
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.4, r = 1.9 + (i % 2) * 0.3, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (i % 2) { K.m(0x58b060); K.lathe(x, 0.34, z, [[0.3, 0], [0, 0.01]], 10, { arc: 5.6 }); K.m(0xffa0c0); K.ball(x, 0.42, z, 0.1, 0.08, 0.1, 6, 4); }
    else { K.push(x, 0.33, z, -a); K.gl(i % 4 ? 0xff8030 : 0xffffff); K.ball(0, 0, 0, 0.08, 0.04, 0.22, 8, 4); K.pop(); }
  }
  B.motes(0, 0.4, 0, 2.8, 2.6, 16, 0xffb0d0, 0.07, 1.2);
}
export function bed(B, w, d = 1.2, pal = 'green', flowers = [0xff8aa0, 0xffd84a, 0xffffff]) {
  p.trough(B.K, w, d, 0.5, 0xc8a078, { pal, flowers, tall: true });
}
export function lantern(B) {
  const K = B.K;
  K.m(0xa8a498, 0, 'stone'); K.cyl(0, 0, 0, 0.3, 0.25, 0.15, 6); K.cyl(0, 0.15, 0, 0.12, 0.1, 0.7, 6); K.cyl(0, 0.85, 0, 0.3, 0.3, 0.1, 6);
  K.e(0xffc870, 1.6); K.cyl(0, 0.95, 0, 0.18, 0.18, 0.3, 6);
  K.m(0x8a867c, 0, 'stone'); K.cyl(0, 1.25, 0, 0.45, 0.05, 0.3, 6, { bottom: true });
  B.pool(0, 0.02, 0, 1.8, 1.8, 0xffb060, 0.3);
}
export function napPod(B, col = 0x8a78d0) {
  const K = B.K;
  K.gl(C.white); K.block(0, 0, 0, 1.7, 0.4, 2.6, 0.6, { seg: 4 });
  K.cl(col); K.block(0, 0.4, 0.1, 1.3, 0.18, 2.2, 0.5, { seg: 4 });
  K.cl(0xfff4e8); K.puff(0, 0.68, -0.65, 0.9, 0.22, 0.45, 0.5, 12);
  K.cl(mix(col, 0xffffff, 0.4)); K.puff(0, 0.66, 0.5, 1.3, 0.2, 1.1, 0.4, 12);
  K.gl(C.white); K.push(0, 0.4, -0.6, 0, 0, 0, [1, 1.1, 1]); K.lathe(0, 0, 0, sphere(0.9, 6, 0, HP), 16, { a0: PI, arc: PI }); K.pop();
  K.e(0xb0a0ff, 1.6, FX.breathe); K.torus(0, 0.4, -0.6, 0.92, 0.04, 16, 5, PI);
  B.fxFlat(8, 0, 0.03, 0.3, 2.2, 2.6, 0x9080ff, 0.55);
  B.motes(0, 0.8, 0, 0.6, 1.6, 8, 0xc0b0ff, 0.08, 1.4);
  B.light(...p.wp(B, 0, 1.6, 0.8), 6, 0xa090ff, 0.5, { pulse: 1 });
}
export function arcade(B, col) {
  const K = B.K;
  K.gl(col); K.b(0, 0, 0, 0.9, 1.0, 0.8, 0.03, { ao: 0.3 }); K.b(0, 1.0, -0.2, 0.9, 1.1, 0.4, 0.03); K.b(0, 1.85, 0.05, 0.9, 0.3, 0.3, 0.03);
  K.e(0xfff0a0, 1.4); K.fr(0, 2.0, 0.205, 0.75, 0.18);
  B.decal(pic('arcade'), 0, 1.45, 0.005, 0.75, 0.6, 3, 1.3);
  K.m(C.ink); K.b(0, 1.0, 0.25, 0.9, 0.06, 0.4, 0.01);
  K.gl(C.red); K.ball(-0.2, 1.2, 0.25, 0.06); for (let i = 0; i < 3; i++) { K.e(POP[i + 1], 1.5); K.fdisc(0.05 + i * 0.12, 1.07, 0.27, 0.04, 8); }
  B.pool(0, 0.02, 0.9, 1, 0.9, col, 0.3);
}
export function pingPong(B) {
  const K = B.K;
  K.gl(0x2a7a6a); K.b(0, 0.74, 0, 2.8, 0.05, 1.6, 0.01, { skip: '' });
  K.m(C.white); K.top(0, 0.795, 0, 2.8, 0.03); for (const s of [-1, 1]) { K.top(0, 0.795, s * 0.78, 2.8, 0.04); K.top(s * 1.38, 0.795, 0, 0.04, 1.6); }
  K.m(0xe8e8f0); K.q(0, 0.79, 0, 0.03, 0.18, 1.7);
  K.m(C.ink); for (const a of [-1, 1]) for (const b of [-1, 1]) K.q(a * 1.1, 0, b * 0.6, 0.07, 0.74, 0.07);
  K.gl(C.red); K.cyl(-0.9, 0.8, 0.3, 0.1, 0.1, 0.02, 10); K.gl(C.white); K.ball(0.6, 0.84, -0.2, 0.04);
}
export function coffeeBar(B, w = 4) {
  const K = B.K;
  K.wd(C.oak); K.block(0, 0, 0, w, 1.0, 0.9, 0.3, { seg: 3 });
  K.m(0x4a8a6a, FX.slat); K.fr(0, 0.5, 0.455, w - 0.6, 0.8);
  K.m(0xf4f0e8, FX.marble); K.block(0, 1.0, 0, w + 0.1, 0.08, 1.0, 0.32, { seg: 3 });
  K.mt(); K.b(-w / 4, 1.08, -0.1, 0.9, 0.5, 0.5, 0.05); K.gl(0xc84a3a); K.b(-w / 4, 1.58, -0.1, 0.9, 0.08, 0.5, 0.02);
  for (let i = 0; i < 4; i++) { K.m([0xd8a060, 0xf0a0b0, 0x8a5a3a, 0xf0d080][i]); K.ball(0.5 + i * 0.3, 1.16, 0.1, 0.12, 0.08, 0.12, 8, 6); }
  B.glassBox(0.95, 1.08, 0.1, 1.4, 0.4, 0.5);
}

// ---------------------------------------------------------------- 10F
export function scanner(B) {
  const K = B.K;
  for (const s of [-1, 1]) { K.gl(0xd8dce4); K.b(s * 0.9, 0, 0, 0.25, 2.6, 0.8, 0.04, { ao: 0.3 }); K.acc(1.8, FX.flow); K.q(s * 0.77, 0.3, 0, 0.03, 2.1, 0.1); }
  K.gl(0x39445a); K.b(0, 2.6, 0, 2.1, 0.35, 0.85, 0.04);
  K.acc(2, FX.breathe); K.fr(0, 2.78, 0.43, 1.2, 0.1);
}
export function xray(B) {
  const K = B.K;
  K.m(C.slate, FX.metal); K.b(0, 0.5, 0, 3.4, 0.2, 0.9, 0.03); for (const s of [-1, 1]) K.q(s * 1.4, 0, 0, 0.15, 0.5, 0.7);
  K.m(0x22262e); K.top(0, 0.705, 0, 3.3, 0.75);
  K.gl(0xd8dce4); K.b(0, 0, 0, 1.4, 1.7, 1.2, 0.06, { ao: 0.3 });
  K.m(0x22262e); for (const s of [-1, 1]) K.box(s * 0.705, 1.05, 0, 0.02, 0.7, 0.8, { b: 0 });
  K.acc(1.6); K.fr(0, 1.4, 0.605, 1.0, 0.08);
  K.cl(0x8a5a3a); K.b(-1.2, 0.7, 0, 0.6, 0.35, 0.45, 0.06);
}
export function turnstile(B) {
  const K = B.K;
  K.mt(0xa8b4c4); K.b(0, 0, 0, 0.35, 1.05, 1.4, 0.05, { ao: 0.3 });
  K.acc(1.8); K.top(0, 1.055, 0.4, 0.2, 0.3);
  B.glass([[0.17, 0.5, 0], [0.9, 0.5, 0], [0.9, 1.1, 0], [0.17, 1.1, 0]], 0xff9080);
}
export function holoTower(B) {
  const K = B.K;
  K.m(C.ink, FX.metal); K.cyl(0, 0, 0, 1.7, 1.5, 0.85, 8);
  K.e(0xffb040, 1.5, FX.flow); K.fdisc(0, 0.86, 0, 1.35, 24, 1.25);
  K.m(0x101830, FX.gloss); K.fdisc(0, 0.86, 0, 1.25, 24);
  for (let i = 0; i < 11; i++) { const r = i < 7 ? 0.6 : i < 10 ? 0.48 : 0.36; B.holo(0, 0.95 + i * 0.2, 0, [[r, 0], [r, 0.16], [0, 0.16]], i === 10 ? 0xff4030 : i === 9 ? 0xffc040 : 0x50b0ff, 2.2, 4); K.e(i === 10 ? 0xff4030 : i === 9 ? 0xffc040 : 0x3a90ff, 1.3, FX.flow); K.cyl(0, 0.95 + i * 0.2, 0, r * 0.55, r * 0.55, 0.1, 4); }
  B.pool(0, 0.02, 0, 3.2, 3.2, 0x4090ff, 0.3);
  B.light(...p.wp(B, 0, 2, 0.5), 7, 0x5090ff, 0.6);
}
export function camPole(B) {
  const K = B.K;
  K.mt(C.slate); K.cyl(0, 0, 0, 0.06, 0.05, 2.6, 6); K.cyl(0, 0, 0, 0.25, 0.2, 0.1, 8);
  B.at(0, 2.7, 0.1, 0.5, () => { K.gl(C.white); K.box(0, 0, 0, 0.3, 0.26, 0.6, { b: 0.04 }); K.acc(2.2, FX.breathe); K.zc(0, 0, 0.3, 0.08, 0.03, 10); }, 0.4);
}
