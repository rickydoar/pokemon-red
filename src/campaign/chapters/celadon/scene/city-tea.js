import { along } from '../../../geo.js';
import { rock } from '../../../../hd/world/civic/common.js';
import { MARK, AT } from '../layout/city.js';
import { CFX, COL, TAU, HP, face, arc, sag, gold, glaze, stone, bx, top, finial } from './city-kit.js';
import { COURT } from './city-paving.js';
import { steps } from './city-props.js';

// The Moonlit Tea Garden hidden behind the mansion.

const MOSS = 0x9a9c90, CEDAR = 0x6a4634, LACQUER = 0x3f6a78, MOON = 0xa8c8ff;

function toro(K, s = 1, col = 0xffc880) {
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, MOSS);
  K.cyl(0, -0.2, 0, 0.4, 0.34, 0.4, 6, { b: 0.03 });
  K.cyl(0, 0.2, 0, 0.14, 0.12, 0.7, 6);
  K.lathe(0, 0.9, 0, [[0.14, 0], [0.36, 0.15], [0.36, 0.22], [0, 0.22]], 6);
  K.mat(col, 'plain', CFX.lamp); K.cyl(0, 1.12, 0, 0.18, 0.18, 0.32, 6, { top: false });
  stone(K, MOSS); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.cyl(Math.cos(a) * 0.22, 1.12, Math.sin(a) * 0.22, 0.04, 0.04, 0.32, 4, { top: false }); }
  K.lathe(0, 1.44, 0, [[0.2, 0], [0.55, 0.02], [0.5, 0.1], [0.2, 0.28], [0.08, 0.36], [0.1, 0.44], [0, 0.56]], 6, { crease: 0.4 });
  K.mat(0x6a9a48, 'leaf'); K.ball(0.15, 1.62, 0.1, 0.2, 0.06, 0.16, 6, 3);
  K.pop();
}

function crescent(K, x, y, z, r) {
  const pts = [];
  for (let i = 0; i <= 14; i++) { const a = 0.9 + (i / 14) * (TAU - 1.8); pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
  for (let i = 14; i >= 0; i--) { const a = 1.2 + (i / 14) * (TAU - 2.4); pts.push([x + r * 0.38 + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78]); }
  K.extrude(pts, z - 0.05, z + 0.05, { b: 0.01 });
}

/** Curved hip roof with upswept eaves. */
function eaveRoof(K, hw, hd, y, rise, col) {
  const S = (u, t, a, b) => { const w = a - Math.min(a, b) * 0.8 * t; const x = (u * 2 - 1) * w, lift = Math.pow(Math.abs(u * 2 - 1), 3) * 0.35 * (1 - t); return [x, y + rise * t * t * 0.7 + rise * t * 0.3 + lift, b - Math.min(a, b) * 0.8 * t]; };
  for (let i = 0; i < 4; i++) {
    const a = i % 2 ? hd : hw, b = i % 2 ? hw : hd;
    K.push(0, 0, 0, i * HP);
    K.mat(col, 'shingle'); K.grid(8, 6, (u, v) => [...S(u, v, a, b), 0.85 + v * 0.2], { su: a * 2, sv: 2 });
    K.mat(CEDAR, 'planks'); K.grid(8, 3, (u, v) => { const p = S(u, v, a, b); return [p[0], p[1] - 0.08, p[2], 0.7]; }, { flip: true });
    gold(K); K.tube(Array.from({ length: 9 }, (_, k) => S(k / 8, 0, a, b)), 0.04, 4);
    K.mat(0x2c4a58, 'clay'); K.tube([0, 0.3, 0.6, 1].map((t) => { const p = S(1, t, a, b); return [p[0], p[1] + 0.05, p[2]]; }), 0.08, 5);
    K.pop();
  }
  const m = Math.min(hw, hd) * 0.8;
  K.mat(0x2c4a58, 'clay'); K.box(0, y + rise + 0.05, 0, (hw - m) * 2 + 0.3, 0.2, (hd - m) * 2 + 0.3, { b: 0.05 });
}

function shrine(X) {
  const [x, z] = MARK.shrine;
  X.put(x, z, 0, (K) => {
    stone(K, MOSS, 'masonry'); K.box(0, 0, -0.2, 3.6, 1.0, 2.8, { b: 0.06, ao: 0.3 });
    stone(K, 0xb4b4a8); K.box(0, 0.55, -0.2, 3.0, 0.14, 2.3, { b: 0.04 });
    for (let i = 0; i < 2; i++) K.box(0, 0.08 + i * 0.18, 1.5 - i * 0.3, 1.6, 0.3, 0.5, { b: 0.03 });
    K.mat(0x6a9a48, 'leaf'); for (const [a, b, r] of [[-1.5, 0.9, 0.5], [1.6, -1.2, 0.5], [1.4, 1.0, 0.35]]) K.ball(a, 0.5, b, r, 0.1, r * 0.8, 8, 4, { wob: 0.2 });
    // hall
    K.mat(CEDAR, 'planks'); K.box(0, 1.45, -0.5, 1.9, 1.7, 1.3, { b: 0.03, ao: 0.25 });
    K.mat(0x1c2440, 'plain', CFX.room); K.face([[-0.65, 0.85, 0.16], [0.65, 0.85, 0.16], [0.65, 2.05, 0.16], [-0.65, 2.05, 0.16]], [0, 0, 1]);
    K.mat(0xc8d8ff, 'plain', CFX.pulse); K.ball(0, 1.5, 0.2, 0.34, 0.34, 0.06, 16, 8);
    gold(K); K.torus(0, 1.5, 0.2, 0.4, 0.03, 20, 4);
    K.mat(0xe8dcc0, 'wood');
    for (const s of [-1, 1]) { K.cyl(s * 1.2, 0.6, 0.7, 0.1, 0.09, 1.9, 8); K.cyl(s * 1.2, 0.6, -1.1, 0.1, 0.09, 1.9, 8); K.box(s * 1.2, 2.4, -0.2, 0.16, 0.18, 2.2); }
    K.box(0, 2.4, 0.7, 2.8, 0.18, 0.16); K.box(0, 2.4, -1.1, 2.8, 0.18, 0.16);
    K.push(0, 0, -0.2); eaveRoof(K, 2.1, 1.8, 2.5, 1.3, LACQUER); K.pop();
    finial(K, 0, 3.9, -0.2, 1.0);
    K.mat(0xd8e4ff, 'plain', CFX.lamp); K.push(0, 4.95, -0.2, 0, 0, 0.5); crescent(K, 0, 0, 0, 0.42); K.pop();
    // sacred rope and paper streamers
    K.mat(0xdcc08a, 'rope'); K.tube(sag([-1.2, 2.25, 0.82], [1.2, 2.25, 0.82], 0.22, 8), (t) => 0.05 + Math.sin(t * Math.PI) * 0.04, 6);
    K.mat(0xffffff); K.sway = 0.04;
    for (const u of [-0.7, -0.25, 0.25, 0.7]) for (let k = 0; k < 3; k++) K.rbox(u + (k % 2) * 0.06, 2.0 + Math.abs(u) * 0.12 - k * 0.13, 0.86, 0.1, 0.14, 0.01, 0, 0, 0.4, { b: 0 });
    K.sway = 0;
    // offerings of tea
    K.mat(0x8a2a2a, 'plain', CFX.enamel); K.box(0, 0.68, 0.55, 0.9, 0.1, 0.4, { b: 0.02 });
    glaze(K, COL.jade); K.lathe(0, 0.73, 0.55, [[0.08, 0], [0.14, 0.08], [0.12, 0.16], [0.05, 0.2], [0, 0.24]], 10);
    for (const s of [-1, 1]) K.cyl(s * 0.3, 0.73, 0.58, 0.05, 0.07, 0.08, 8);
    for (const s of [-1, 1]) { glaze(K, 0xe8ecf8); K.lathe(s * 1.2, 0.62, 0.4, [[0.08, 0], [0.14, 0.15], [0.06, 0.35]], 8); const p = K.world(s * 1.2, 1.1, 0.4); X.flora.mound(p.x, p.y, p.z, 0.22, 0.2, 0.22, 'ivory'); }
  }, { box: [1.8, 1.4] });
  X.glows.push([x, X.h(x, z) + 1.5, z + 0.6, 1.6, MOON], [x, X.h(x, z) + 4.95, z - 0.2, 1.4, MOON]);
}

function bamboo(X, cx, cz, n = 9) {
  X.put(cx, cz, 0, (K) => {
    for (let i = 0; i < n; i++) {
      const a = K.R() * TAU, d = K.R() * 1.3, x = Math.cos(a) * d, z = Math.sin(a) * d, h = K.rnd(5, 8), lx = x * 0.6, lz = z * 0.6;
      K.mat(K.vary(0x6a9a50, 0.12), 'plain', CFX.enamel);
      K.tube([[x, -0.3, z], [x + lx * 0.3, h * 0.5, z + lz * 0.3], [x + lx, h, z + lz]], (t) => 0.08 - t * 0.04, 5);
      K.mat(0x4a7a40); for (let y = 0.8; y < h * 0.6; y += 0.9) K.cyl(x + lx * 0.3 * (y / h) * 2, y, z + lz * 0.3 * (y / h) * 2, 0.09, 0.09, 0.04, 5, { top: false });
      const p = K.world(x + lx * 0.8, h * 0.85, z + lz * 0.8);
      if (i % 2 === 0) X.flora.clump(p.x, p.y, p.z, 1.2, { pal: 16, size: 1.1, sy: 1.1, sw: 0.12 });
    }
  }, { space: 2 });
}

export function buildTeaGarden(X) {
  const t = X.D.trails.find((q) => q.id === 'cel_shrine'), [cx, cz] = t.goal;
  X.paint('forest', cx - 30, cz - 22, cx + 22, cz + 8, (x, z) => Math.hypot(x - cx + 4, (z - cz) * 1.3) - 16, 0.8, 4);
  X.paving.round(cx, cz, 4.6, COURT.moss, 0);
  shrine(X);

  // a ring of trees and bamboo closes the garden in
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, x = cx + Math.cos(a) * 11.5, z = cz + Math.sin(a) * 11.5;
    if (X.edge(x, z) < 1.5) continue;
    if (i % 3 === 0) bamboo(X, cx + Math.cos(a) * 10, cz + Math.sin(a) * 10);
    else X.tree(i % 3 === 1 ? 'maple' : 'willow', x, z, i % 3 === 1 ? 1.1 : 1.0, { force: true, variant: i % 2 });
  }
  X.tree('blossom', cx + 7.5, cz - 8, 1.3, { force: true, variant: 0 });
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU, x = cx + Math.cos(a) * 8.8, z = cz + Math.sin(a) * 8.8;
    if (X.edge(x, z) > 0.2) X.plant(i % 3 ? 'bush' : 'fern', x, z, X.rnd(1, 1.4), { variant: 1 });
  }

  // concealment: a leafy arch and hanging curtains across the mouth of the path
  for (const u of [0.1, 0.2, 0.3]) {
    const p = along(t.pts, u), y = X.h(p.x, p.z), c = Math.cos(p.fwd), s = -Math.sin(p.fwd), fx = Math.sin(p.fwd), fz = Math.cos(p.fwd);
    const at = (o, h) => [p.x + c * o, y + h, p.z + s * o];
    X.flora.wrap([at(-3, 0), at(-2.8, 2.2), at(-1.5, 3.4), at(0, 3.7), at(1.5, 3.4), at(2.8, 2.2), at(3, 0)], 0.9, { pal: 2, size: 0.9, bloom: 'ivory', nb: 0.06 });
    for (let k = -2; k <= 2; k++) { const q = at(k * 1.1, 3.6 - Math.abs(k) * 0.2); X.flora.vine(q[0], q[1], q[2], -fx, -fz, 2.0, 3.0 + (k % 2 ? 0.4 : 0), { pal: 2, out: 0.1 }); }
    for (let k = 0; k < 7; k++) { const q = at(-1.8 + k * 0.6, 2.6 + X.rnd(-0.3, 0.6)); X.flora.clump(q[0], q[1], q[2], 0.8, { pal: 2, size: 0.8, sy: 1.1 }); }
    for (const k of [-1, 1]) { const q = at(k * 1.9, 0.7); X.flora.clump(q[0], q[1], q[2], 1.4, { pal: 2, size: 0.9 }); }
  }
  const m = along(t.pts, 0.1);
  for (const k of [-1, 1]) { const q = along(t.pts, 0.18, k * 4.6); X.tree('tree', q.x, q.z, 1.15, { force: true, variant: 1 }); }
  for (let i = 0; i < 6; i++) { const q = along(t.pts, 0.05 + i * 0.06, (i % 2 ? 1 : -1) * 2.0); X.plant('fern', q.x, q.z, 1.3); }
  X.plant('glowshroom', m.x + 1.6, m.z + 0.5, 1.2);

  // stepping stones in
  steps(X, [0.36, 0.5, 0.62, 0.74].map((u) => { const p = along(t.pts, u); return [p.x, p.z]; }), 0xa8aa9c);

  // moon gate where the path enters
  const g = along(t.pts, 0.42);
  X.put(g.x, g.z, g.fwd, (K) => {
    stone(K, 0xc8c4b4); K.push(0, 1.3, 0, 0, 0, -0.55); K.torus(0, 0, 0, 2.3, 0.28, 28, 6, Math.PI + 1.1); K.pop();
    // low wing walls, so the follow camera passes over them
    K.mat(0xe8e0cc, 'plaster');
    for (const s of [-1, 1]) K.box(s * 3.5, 0.3, 0, 2.4, 1.4, 0.4, { b: 0.03, ao: 0.2 });
    K.mat(LACQUER, 'shingle'); for (const s of [-1, 1]) K.box(s * 3.5, 1.08, 0, 2.6, 0.18, 0.7, { b: 0.04 });
  });
  for (const s of [-1, 1]) X.circ(g.x + Math.cos(g.fwd) * s * 2.4, g.z - Math.sin(g.fwd) * s * 2.4, 0.35);

  // stone lanterns
  for (const [dx, dz, s] of [[-2.8, -3.2, 1.2], [2.8, -3.2, 1.2], [-3.5, 4.2, 1], [0.8, 6.4, 1], [6.4, 0.4, 1]]) {
    X.put(cx + dx, cz + dz, 0, (K) => toro(K, s), { r: 0.4 });
    X.glows.push([cx + dx, X.h(cx + dx, cz + dz) + 1.28 * s, cz + dz, 0.9, 0xffb060]);
  }
  // tea bench with a red parasol
  const tx = cx + 5.2, tz = cz - 3.6;
  X.put(tx, tz, face(tx, tz, cx, cz), (K) => {
    K.mat(CEDAR, 'wood'); K.box(0, 0.42, 0, 1.8, 0.08, 0.6); for (const s of [-0.7, 0.7]) bx(K, s, 0.2, 0, 0.08, 0.45, 0.5);
    K.mat(0xc83a48, 'cloth'); K.box(0, 0.47, 0, 1.7, 0.03, 0.66, { b: 0 });
    K.mat(0x2a2a30, 'plain', CFX.enamel); K.box(0.3, 0.5, 0, 0.5, 0.03, 0.35, { b: 0 });
    glaze(K, COL.jade); K.cyl(0.2, 0.51, 0, 0.06, 0.08, 0.08, 8); K.cyl(0.42, 0.51, 0.05, 0.06, 0.08, 0.08, 8);
    K.mat(0xc8a870, 'wood'); K.rod([-0.4, 0, -0.6], [-0.3, 2.6, -0.4], 0.03, 0.03, 5);
    K.push(-0.3, 2.6, -0.4, 0, 0.15);
    K.mat(0xd84a58, 'cloth'); K.grid(16, 2, (u, v) => { const a = u * TAU, r = 1.5 * v + 0.02; return [Math.cos(a) * r, -v * 0.5, Math.sin(a) * r]; }, { two: true, flip: true });
    K.mat(0xfff0e0, 'cloth'); K.grid(16, 1, (u, v) => { const a = u * TAU, r = 0.9 + v * 0.2; return [Math.cos(a) * r, -r / 1.5 * 0.5 + 0.015, Math.sin(a) * r]; }, { flip: true });
    K.pop();
  }, { box: [0.9, 0.4] });
  // water basin with a bamboo spout
  const wx = cx - 1.2, wz = cz + 5.8;
  X.put(wx, wz, Math.PI, (K) => {
    stone(K, MOSS); K.lathe(0, -0.2, 0, [[0.55, 0, 0.7], [0.6, 0.5], [0.55, 0.75], [0.4, 0.75], [0.38, 0.6]], 10);
    K.mat(0x4a90b8, 'plain', CFX.water); top(K, 0, 0.48, 0, 0.4, 10);
    K.mat(0x7aa050, 'plain', CFX.enamel); K.cyl(0, 0, -0.8, 0.07, 0.07, 1.2, 6); K.rod([0, 1.0, -0.8], [0, 0.85, -0.1], 0.05, 0.05, 6);
    K.mat(0xc8a870, 'wood'); K.rod([-0.6, 0.58, 0.1], [0.6, 0.58, 0.1], 0.015, 0.015, 4);
  }, { r: 0.6 });
  X.water.jet([wx, X.h(wx, wz) + 0.85, wz + 0.1], [wx, X.h(wx, wz) + 0.48, wz - 0.05], 0.05, 0.02, { n: 6, seg: 4 });
  // mossy stones and night flowers
  X.world(cx, cz, (K) => {
    for (const [a, d, r] of [[0.0, 7.6, 0.7], [2.1, 7.6, 0.6], [4.0, 7.5, 0.8], [5.4, 7.7, 0.7]]) rock(K, cx + Math.cos(a) * d, X.h(cx + Math.cos(a) * d, cz + Math.sin(a) * d) + 0.2, cz + Math.sin(a) * d, r, r * 0.7, r * 0.8, 0x8a9088);
  });
  for (const [a0, a1] of [[1.95, 2.5], [3.7, 4.3], [5.1, 5.5]]) X.flora.border(arc(cx, cz, 6.6, a0, a1, 0.8), 'wisteria', { alt: 'sky', w: 0.5, h: 0.45 });
  const [mx, mz] = AT.blooms[0];
  X.deco(14, (i) => { const a = X.R() * TAU, d = X.rnd(5, 7.8), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (Math.hypot(x - mx, z - mz) > 1.5 && X.occ.free(x, z, 0.3)) X.plant(i % 3 ? 'flowers' : 'glowshroom', x, z, 1, { tint: i % 2 ? 3 : 0 }); });
  // paper lanterns strung between the trees
  X.world(cx, cz, (K) => {
    for (const [a, b] of [[[cx - 8, 5.2, cz + 1], [cx + 8, 5.2, cz - 1]], [[cx - 6, 4.6, cz + 6.5], [cx + 7, 5, cz + 5]]]) {
      K.mat(0x3a3030); K.tube(sag(a, b, 0.8, 10), 0.015, 3);
      for (let i = 1; i < 8; i++) {
        const u = i / 8, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u - 0.8 * 4 * u * (1 - u) - 0.3, z = a[2] + (b[2] - a[2]) * u;
        K.mat(i % 2 ? 0xffd8a0 : 0xc8d8ff, 'plain', CFX.lamp); K.ball(x, y, z, 0.18, 0.24, 0.18, 8, 6, { ao: 0 });
        K.mat(0x2a2a30); bx(K, x, y + 0.24, z, 0.16, 0.05, 0.16); bx(K, x, y - 0.24, z, 0.16, 0.05, 0.16);
      }
    }
  });
}
