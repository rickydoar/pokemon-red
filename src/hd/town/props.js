import { FX, mul, archPts, sag, curve } from './kit.js';
import { PAL, bush, tuft, flower, leaf, stone, stoneWall, lantern, tiles } from './parts.js';

const HP = Math.PI / 2;

// Props are authored at the origin of K, facing +Z.

export function picketFence(C, pts, col = 0xfbf3e0, o = {}) {
  const { K } = C;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0);
    const n = Math.max(1, Math.round(len / 2.4)), seg = len / n;
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, ax = x0 + (x1 - x0) * t0, az = z0 + (z1 - z0) * t0, bx = x0 + (x1 - x0) * t1, bz = z0 + (z1 - z0) * t1;
      const ya = C.gy(ax, az), yb = C.gy(bx, bz);
      K.mat(mul(col, 0.9), 'wood');
      for (const h of [0.3, 0.72]) K.beam([ax, ya + h, az], [bx, yb + h, bz], 0.06, 0.1, { b: 0.015 });
      const m = Math.round(seg / 0.24);
      for (let j = 0; j < m; j++) {
        const t = (j + 0.5) / m, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ya + (yb - ya) * t;
        const h = 0.95 + (o.wave ? Math.sin(t * Math.PI) * -0.1 : 0) + K.rnd(-0.015, 0.015);
        K.push(x, y, z, a, 0, K.rnd(-0.02, 0.02));
        K.mat(K.vary(col, 0.04), 'wood');
        K.extrude([[-0.07, 0.06], [0.07, 0.06], [0.07, h - 0.1], [0, h], [-0.07, h - 0.1]], 0.03, 0.075, { b: 0.012, swap: true });
        K.pop();
      }
      fencePost(K, ax, ya, az, col);
      if (k === n - 1 && i === pts.length - 2) fencePost(K, bx, yb, bz, col);
    }
    C.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2, 0.12, a);
    for (let d = 0; d <= len; d += 2) C.block(x0 + ((x1 - x0) * d) / len, z0 + ((z1 - z0) * d) / len, 0.6);
  }
}
function fencePost(K, x, y, z, col) {
  K.mat(col, 'wood'); K.box(x, y + 0.45, z, 0.16, 1.3, 0.16, { ao: 0.3 });
  K.box(x, y + 1.1, z, 0.22, 0.06, 0.22, { b: 0.015 }); K.ball(x, y + 1.2, z, 0.09, 0.09, 0.09, 8, 5);
}

export function railFence(C, pts, col = 0xa8744a) {
  const { K } = C;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(len / 2.2));
    let prev;
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n, y = C.gy(x, z);
      K.mat(K.vary(mul(col, 0.85), 0.08), 'wood'); K.rbox(x, y + 0.4, z, 0.18, 1.4, 0.18, K.rnd(-0.04, 0.04), a, K.rnd(-0.04, 0.04), { ao: 0.3, b: 0.04 });
      if (prev) for (const h of [0.45, 0.85]) { K.mat(K.vary(col, 0.08), 'wood'); K.beam([prev[0], prev[1] + h, prev[2]], [x, y + h + K.rnd(-0.03, 0.03), z], 0.08, 0.14, { ext: 0.1 }); }
      prev = [x, y, z]; C.block(x, z, 0.8);
    }
    C.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2, 0.12, a);
  }
}

export function lowWall(C, pts, h = 0.75) {
  const { K } = C, cols = [0xc2b49e, 0xb0a698, 0xcbbba0, 0xa8a49c];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(len / 2.5)), seg = len / n;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = C.gy(x, z);
      K.push(x, y, z, a);
      K.mat(0x7d7468, 'stone'); K.box(0, h / 2 - 0.3, 0, seg + 0.02, h + 0.6, 0.5, { b: 0 });
      for (const s of [0, Math.PI]) { K.push(0, 0, 0, s); K.push(0, 0, 0.24); stoneWall(K, -seg / 2, seg / 2, -0.15, h, { row: 0.3, cols, mortar: false, d: 0.1 }); K.pop(); K.pop(); }
      const m = Math.round(seg / 0.6);
      for (let j = 0; j < m; j++) { K.mat(K.vary(0xd2c4ac, 0.07), 'stone'); K.rbox(-seg / 2 + ((j + 0.5) * seg) / m, h + 0.06, 0, seg / m - 0.03, 0.16, 0.72, 0, K.rnd(-0.05, 0.05), K.rnd(-0.03, 0.03), { b: 0.05 }); }
      if (K.R() < 0.6) { K.mat(0x7aa848, 'leaf', FX.leaf); K.ball(K.rnd(-0.8, 0.8), h + 0.13, K.rnd(-0.1, 0.1), 0.35, 0.08, 0.3, 7, 3, { wob: 0.2 }); }
      K.pop(); C.block(x, z, 1.2);
    }
    for (const [ex, ez] of [[x0, z0], [x1, z1]]) { const y = C.gy(ex, ez); K.mat(0xb8aa94, 'masonry'); K.rbox(ex, y + h / 2 - 0.1, ez, 0.75, h + 0.9, 0.75, 0, a, 0, { b: 0.06 }); K.mat(0xd6c8b0, 'stone'); K.rbox(ex, y + h + 0.4, ez, 0.9, 0.18, 0.9, 0, a, 0, { b: 0.05 }); }
    C.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2 + 0.3, 0.35, a); C.mow((x0 + x1) / 2, (z0 + z1) / 2, len / 2, 0.3, a, 0.3);
  }
}

export function mailbox(K, col = 0xd8483a) {
  K.mat(PAL.timber, 'wood'); K.box(0, 0.5, 0, 0.13, 1.2, 0.13); K.box(0, 1.05, 0, 0.3, 0.06, 0.5, { b: 0.015 });
  K.mat(col, 'plain', FX.gloss); K.extrude(archPts(0.32, 0.34, 0.16, 8).map(([a, b]) => [a, b + 1.08]), -0.28, 0.28, { b: 0.02 });
  K.col(mul(col, 0.8)); K.extrude(archPts(0.28, 0.3, 0.14, 8).map(([a, b]) => [a, b + 1.1]), 0.27, 0.3, { b: 0.01 });
  K.mat(PAL.brass, 'plain', FX.gloss); K.ball(0, 1.33, 0.32, 0.03, 0.03, 0.03, 6, 4);
  K.mat(0xf2c23a, 'plain', FX.gloss); K.box(0.18, 1.35, -0.05, 0.025, 0.3, 0.04, { b: 0 }); K.box(0.18, 1.46, -0.12, 0.025, 0.1, 0.16, { b: 0 });
}

export function barrel(K, s = 1, col = 0xa86c40) {
  K.push(0, 0, 0, K.R() * 6, 0, 0, s);
  K.mat(K.vary(col, 0.08), 'wood');
  const R = (t) => 0.3 + 0.07 * Math.sin(t * Math.PI);
  K.lathe(0, 0, 0, [0, 0.15, 0.35, 0.5, 0.65, 0.85, 1].map((t) => [R(t), t * 0.95, 0.75 + t * 0.3]).concat([[0.26, 0.95], [0.26, 0.9, 0.7]]), 14);
  K.mat(mul(col, 1.15), 'planks'); K.lathe(0, 0.9, 0, [[0.27, 0], [0, 0]], 14);
  K.mat(0x555a66, 'plain', FX.gloss);
  for (const t of [0.15, 0.5, 0.85]) K.lathe(0, t * 0.95 - 0.04, 0, [[R(t - 0.04), 0], [R(t) + 0.015, 0.01], [R(t) + 0.015, 0.07], [R(t + 0.04), 0.08]], 14);
  K.pop();
}

export function crate(K, s = 0.8, col = 0xc08a55) {
  const h = s / 2;
  K.mat(K.vary(col, 0.08), 'planks'); K.box(0, h, 0, s - 0.04, s - 0.04, s - 0.04, { b: 0.01, grain: 0 });
  K.mat(mul(col, 0.82), 'wood'); const e = s * 0.13, o = h - e / 2;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    K.box(a * o, h, b * o, e, s, e, { b: 0.015 }); K.box(0, h + a * o, b * o, s - e, e, e * 0.98, { b: 0.015 }); K.box(a * o, h + b * o, 0, e * 0.98, e * 0.98, s - e, { b: 0.015 });
  }
  for (let i = 0; i < 4; i++) { K.push(0, h, 0, i * HP); K.beam([-o, -o, h - 0.02], [o, o, h - 0.02], e * 0.8, 0.04, { up: [0, 0, 1], b: 0.01 }); K.pop(); }
}

export function bench(K, col = 0xc08450) {
  K.mat(0x3f5a55, 'plain', FX.gloss);
  for (const s of [-0.8, 0.8]) {
    K.tube(curve([[s, 0, 0.28], [s, 0.25, 0.2], [s, 0.45, 0.22], [s, 0.45, -0.2], [s, 0.25, -0.22], [s, 0, -0.32]], 10), 0.035, 6);
    K.tube(curve([[s, 0.42, -0.2], [s, 0.7, -0.28], [s, 1.0, -0.36]], 4), 0.035, 6);
    K.tube(curve([[s, 0.68, -0.28], [s, 0.7, 0.1], [s, 0.66, 0.28], [s, 0.45, 0.22]], 6), 0.03, 6);
  }
  for (let i = 0; i < 4; i++) { K.mat(K.vary(col, 0.08), 'wood'); K.box(0, 0.48, -0.2 + i * 0.145, 2.0, 0.05, 0.12, { b: 0.015 }); }
  for (let i = 0; i < 3; i++) { K.mat(K.vary(col, 0.08), 'wood'); K.rbox(0, 0.66 + i * 0.15, -0.24 - i * 0.04, 2.0, 0.12, 0.05, -0.25, 0, 0, { b: 0.015 }); }
}

export function lampPost(K, flowers) {
  const m = 0x34484e;
  K.mat(m, 'plain', FX.gloss);
  K.lathe(0, -0.2, 0, [[0.24, 0], [0.24, 0.35], [0.17, 0.45], [0.15, 0.8], [0.1, 0.9], [0.12, 0.98], [0.075, 1.08], [0.06, 3.3], [0.1, 3.38], [0.07, 3.45]], 10);
  K.box(0, 2.85, 0, 0.6, 0.05, 0.05, { b: 0.01 });
  K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(0, 3.2, 0, [[0.07, 0], [0.13, 0.1], [0.1, 0.15]], 8);
  lantern(K, 0, 3.62, 0, 1.5, m);
  if (flowers) {
    K.mat(m, 'plain', FX.gloss); K.tube(curve([[0, 2.3, 0], [0.3, 2.6, 0], [0.6, 2.6, 0], [0.65, 2.5, 0]], 6), 0.025, 5);
    for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([0.62, 2.55, 0], [0.62 + Math.cos(a) * 0.18, 2.2, Math.sin(a) * 0.18], 0.01, 0.01, 3, { top: false }); }
    K.mat(0x9a6a40, 'thatch'); K.lathe(0.62, 1.98, 0, [[0, 0], [0.14, 0.06], [0.22, 0.22]], 10);
    bush(K, 0.62, 2.25, 0, 0.26, { flowers, nf: 9, n: 3 });
  }
}

export function routeLantern(K) {
  K.mat(0x8a5a38, 'wood'); K.box(0, 1.1, 0, 0.2, 2.8, 0.2, { ao: 0.3, b: 0.04 });
  K.box(0.35, 2.3, 0, 1.0, 0.14, 0.14); K.beam([0.05, 1.85, 0], [0.45, 2.25, 0], 0.1, 0.1);
  K.mat(PAL.stone, 'stone'); K.box(0, 0.1, 0, 0.45, 0.5, 0.45, { b: 0.08 });
  K.mat(PAL.iron); K.rod([0.7, 2.25, 0], [0.7, 2.1, 0], 0.015, 0.015, 4);
  lantern(K, 0.7, 1.85, 0, 1.25);
}

export function signpost(C, arms) {
  const { K } = C;
  K.mat(0x8a5a38, 'wood'); K.box(0, 1.3, 0, 0.22, 3.2, 0.22, { ao: 0.3, b: 0.04 });
  K.mat(0xb8553a, 'clay'); K.lathe(0, 2.88, 0, [[0.28, 0], [0.28, 0.06], [0, 0.36]], 4, { a0: 0.785 });
  K.mat(PAL.stone, 'stone'); for (let i = 0; i < 4; i++) K.ball(Math.cos(i * 1.6) * 0.2, 0.05, Math.sin(i * 1.6) * 0.2, 0.2, 0.15, 0.18, 7, 4, { wob: 0.15 });
  arms.forEach(([text, a], i) => {
    K.push(0, 2.5 - i * 0.58, 0, a);
    K.mat(0xd8a868, 'wood');
    K.extrude([[-0.2, -0.25], [1.75, -0.25], [2.05, 0], [1.75, 0.25], [-0.2, 0.25]], 0.11, 0.19, { b: 0.02 });
    const o = { bg: '#e2b478', fg: '#3e2010', edge: null, size: 0.72, shadow: 'rgba(255,235,190,0.5)' };
    C.label(text, 0.8, 0, 0.198, 1.85, 0.44, o, 112);
    K.push(0.8, 0, 0.102, Math.PI); C.label(text, 0, 0, 0, 1.85, 0.44, o, 112); K.pop();
    K.pop();
  });
}

export function woodpile(K, w = 2) {
  for (let r = 0; r < 4; r++) for (let i = 0; i < Math.floor(w / 0.26) - (r === 3 ? 2 : 0); i++) {
    const x = -w / 2 + 0.13 + i * 0.26 + (r % 2) * 0.1, y = 0.13 + r * 0.23, z = K.rnd(-0.05, 0.05);
    K.push(x, y, z, 0, HP);
    K.mat(K.vary(0x7a5236, 0.1), 'wood'); K.cyl(0, -0.35, 0, 0.125, 0.125, 0.7, 7, { top: false });
    K.mat(K.vary(0xe0b480, 0.08), 'endgrain'); K.uo = K.vo = 0.5; K.us = 4;
    const c = K.v(0, 0.35, 0, 0, 1, 0, 0, 0), ids = [];
    for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283; ids.push(K.v(Math.cos(a) * 0.125, 0.35, Math.sin(a) * 0.125, 0, 1, 0, Math.cos(a) * 0.12, Math.sin(a) * 0.12)); }
    for (let k = 0; k < 7; k++) K.otri(c, ids[k], ids[(k + 1) % 7]);
    K.pop();
  }
}

// ---------------- garden ----------------
function cabbage(K) {
  for (let i = 0; i < 6; i++) leaf(K, 0, 0.05, 0, i * 1.05 + K.R(), 0.36, 0.34, 0.9, 0.7, 0x6fae58, 0.01);
  K.mat(K.vary(0xa8d070, 0.06), 'leaf', FX.leaf); K.ball(0, 0.18, 0, 0.19, 0.17, 0.19, 8, 5, { ao: 0.4 });
}
function carrot(K) {
  K.mat(0xf08a2a); K.ball(0, 0.03, 0, 0.07, 0.06, 0.07, 6, 3);
  for (let i = 0; i < 5; i++) leaf(K, 0, 0.05, 0, i * 1.26 + K.R(), 0.35, 0.1, 1.3, 0.6, 0x5aa83c);
}
function pumpkin(K) {
  for (let i = 0; i < 5; i++) leaf(K, 0, 0.03, 0, i * 1.26 + K.R(), 0.5, 0.36, 0.5, 0.5, 0x4f8f3a, 0.01);
  K.mat(K.vary(0xf08a28, 0.08), 'clay', FX.gloss);
  K.grid(16, 6, (u, v) => { const a = u * 6.2832, e = -1.4 + v * 2.8, r = 0.26 * Math.cos(e) * (1 + 0.08 * Math.cos(a * 8)); return [Math.cos(a) * r, 0.2 + Math.sin(e) * 0.2, Math.sin(a) * r, 0.7 + v * 0.4]; }, { flip: true });
  K.mat(0x6a7a30); K.cyl(0, 0.36, 0, 0.04, 0.03, 0.12, 5);
}
function tomato(K) {
  K.mat(0xc8a070, 'wood'); K.rod([0, 0, 0], [0, 1.3, 0], 0.025, 0.02, 5);
  K.mat(0x4a8f3a, 'leaf', FX.leaf);
  for (let i = 0; i < 3; i++) tuft(K, K.rnd(-0.05, 0.05), 0.4 + i * 0.32, 0, 0.26 - i * 0.04, 0.24, 0.26 - i * 0.04, 8);
  K.mat(0xe8402e, 'plain', FX.gloss);
  for (let i = 0; i < 6; i++) { const a = i * 2.4; K.ball(Math.cos(a) * 0.25, 0.35 + i * 0.13, Math.sin(a) * 0.25, 0.075, 0.068, 0.075, 7, 4); }
}
export function sunflower(K, h = 1.6) {
  K.phase = K.R();
  K.mat(0x4f8a34); K.swayFn = (x, y) => (y / h) * 0.08;
  K.tube([[0, 0, 0], [0.02, h * 0.5, 0], [0, h, 0.05]], 0.025, 5);
  K.swayFn = null;
  for (let i = 0; i < 4; i++) leaf(K, 0, h * (0.3 + i * 0.15), 0, i * 2.2, 0.35, 0.25, 0.5, 0.6, 0x5a9a3a, 0.06);
  K.sway = 0.08;
  flower(K, 0, h, 0.1, 0.26, 0xffc21e, [0.2, 0.3, 1], 12);
  K.mat(0x6a3e20, 'soil'); K.ball(0.02, h + 0.03, 0.17, 0.11, 0.11, 0.06, 8, 4);
  K.sway = 0;
}
export function scarecrow(K) {
  K.mat(PAL.timber, 'wood'); K.box(0, 0.9, 0, 0.1, 2, 0.1); K.box(0, 1.45, 0, 1.5, 0.08, 0.08);
  K.mat(0xc8503c, 'gingham'); K.lathe(0, 0.85, 0, [[0.26, 0], [0.22, 0.4], [0.2, 0.68], [0.08, 0.75]], 10);
  K.rod([-0.6, 1.45, 0], [0.6, 1.45, 0], 0.1, 0.1, 8, { bottom: true });
  K.mat(0x4a6a9a, 'cloth'); K.lathe(0, 0.8, 0, [[0.27, 0], [0.25, 0.25], [0.23, 0.26]], 10);
  K.mat(0xe8c060, 'thatch'); for (const s of [-1, 1]) K.rod([s * 0.58, 1.45, 0], [s * 0.82, 1.42, 0], 0.06, 0.13, 7);
  K.mat(0xe6cc98, 'cloth'); K.ball(0, 1.8, 0, 0.2, 0.22, 0.2, 10, 7);
  K.mat(0x3a2a20); for (const s of [-1, 1]) K.ball(s * 0.07, 1.83, 0.185, 0.025, 0.03, 0.02, 6, 4);
  K.tube([[-0.07, 1.73, 0.18], [0, 1.7, 0.195], [0.07, 1.73, 0.18]], 0.012, 4);
  K.push(0, 1.93, 0, 0, -0.1, 0.15); K.mat(0xe8c060, 'thatch'); K.lathe(0, 0, 0, [[0, 0], [0.4, -0.03], [0.4, 0], [0.2, 0.04], [0.16, 0.22], [0, 0.25]], 14);
  K.mat(0x3a6ab0, 'cloth'); K.lathe(0, 0.04, 0, [[0.205, 0], [0.195, 0.06]], 14); K.pop();
}

export function vegPatch(C, w, d) {
  const { K } = C;
  K.mat(PAL.soil, 'soil'); K.box(0, 0.05, 0, w, 0.4, d, { b: 0.05 });
  K.mat(0xa8744a, 'wood');
  for (const s of [-1, 1]) { K.box(0, 0.15, (s * d) / 2, w + 0.16, 0.4, 0.14); K.box((s * w) / 2, 0.15, 0, 0.14, 0.4, d); }
  const kinds = [tomato, cabbage, carrot, pumpkin], rows = 4;
  for (let r = 0; r < rows; r++) {
    const z = -d / 2 + ((r + 0.5) * d) / rows;
    K.mat(mul(PAL.soil, 1.15), 'soil'); K.push(0, 0.22, z, 0, 0, 0, [1, 0.35, 1]); K.rod([-w / 2 + 0.2, 0, 0], [w / 2 - 0.2, 0, 0], (d / rows) * 0.38, (d / rows) * 0.38, 8); K.pop();
    const sp = [0.8, 0.65, 0.42, 1.0][r], n = Math.floor((w - 0.4) / sp);
    for (let i = 0; i < n; i++) { K.push(-((n - 1) * sp) / 2 + i * sp + K.rnd(-0.05, 0.05), 0.3, z + K.rnd(-0.05, 0.05), K.R() * 6, 0, 0, K.rnd(0.9, 1.15)); kinds[r](K); K.pop(); }
  }
  K.push(-w / 2 + 0.3, 0, -d / 2 - 0.35, 0.3); scarecrow(K); K.pop();
  C.rect(0, 0, w / 2, d / 2); C.block(0, 0, Math.max(w, d) / 2); C.mow(0, 0, w / 2 + 0.2, d / 2 + 0.2);
}

export function wateringCan(K, col = 0x5aa0c8) {
  K.mat(col, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.14, 0], [0.13, 0.26], [0.08, 0.3], [0, 0.3, 0.4]], 10);
  K.rod([0.1, 0.08, 0], [0.36, 0.32, 0], 0.03, 0.02, 6); K.rod([0.35, 0.31, 0], [0.4, 0.36, 0], 0.03, 0.06, 8);
  K.tube(curve([[-0.12, 0.24, 0], [-0.24, 0.22, 0], [-0.22, 0.08, 0], [-0.13, 0.06, 0]], 6), 0.018, 5);
}

// ---------------- cloth ----------------
/** Hanging cloth panel in the XY plane, top edge at y=0. */
export function clothPanel(W, w, h, col, o = {}) {
  W.mat(col, o.tex || 'cloth', FX.cloth); W.phase = W.R();
  const amp = o.amp ?? 0.35;
  W.swayFn = (x, y) => Math.pow(Math.max(0, -y / h), 1.2) * amp;
  const nu = o.nu ?? 6, nv = o.nv ?? 6;
  const f = (u, v) => { const ww = o.shape ? o.shape(v) : 1; return [(u - 0.5) * w * ww, -v * h, Math.sin(u * 9 + W.phase * 6) * 0.025 * (0.3 + v), 1 - 0.12 * Math.sin(u * 9)]; };
  if (o.stripes) W.cells(nu, nv, f, (i, j) => o.stripes[j % o.stripes.length], { n: () => [0, 0.3, 1] });
  else W.grid(nu, nv, f, { su: w, sv: h });
  W.swayFn = null;
}
function shirt(W, col) {
  W.mat(col, 'cloth', FX.cloth); W.phase = W.R(); W.swayFn = (x, y) => Math.max(0, -y / 0.7) * 0.3;
  W.grid(4, 5, (u, v) => [(u - 0.5) * 0.5, -v * 0.68, Math.sin(u * 6) * 0.02]);
  for (const s of [-1, 1]) W.grid(2, 2, (u, v) => [s * (0.25 + u * 0.22), -u * 0.14 - v * 0.2, 0]);
  W.swayFn = null;
}
export function laundry(C, a, b) {
  const { K, W } = C, h = 2.3, ya = C.gy(...a), yb = C.gy(...b);
  for (const [[x, z], y] of [[a, ya], [b, yb]]) {
    K.mat(0x9a6a44, 'wood'); K.cyl(x, y - 0.3, z, 0.08, 0.065, h + 0.45, 8, { k0: 0.7 }); K.ball(x, y + h + 0.18, z, 0.09, 0.09, 0.09, 8, 4);
    C.circ(x, z, 0.12);
  }
  const A = [a[0], ya + h, a[1]], B = [b[0], yb + h, b[1]], line = sag(A, B, 0.3, 16);
  K.mat(0xf0e6d0, 'rope'); K.tube(line, 0.015, 4);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  const items = [['sheet', 1.5, 1.15, 0xfff8ec], ['shirt', 0.9, 0, 0xe85a4a], ['towel', 0.6, 0.9, 0x5aa8d8, [0x5aa8d8, 0xfff8ec]], ['shirt', 0.9, 0, 0xf6c445], ['sheet', 1.1, 0.95, 0x6a9ae0, null, 'gingham'], ['towel', 0.55, 0.8, 0xf08aa0]];
  let d = 0.5, i = 0;
  while (d + items[i % 6][1] < len - 0.4) {
    const [k, w, hh, col, stripes, tex] = items[i++ % 6], t = (d + w / 2) / len;
    const x = A[0] + (B[0] - A[0]) * t, z = A[2] + (B[2] - A[2]) * t, y = A[1] + (B[1] - A[1]) * t - 0.3 * 4 * t * (1 - t);
    W.push(x, y, z, ang);
    if (k === 'shirt') shirt(W, col); else clothPanel(W, w, hh, col, { stripes, tex, nv: stripes ? 8 : 6, amp: 0.4 });
    W.pop();
    K.mat(0xd8b080, 'wood'); for (const s of [-1, 1]) { const o = s * (k === 'shirt' ? 0.2 : w / 2 - 0.08); K.rbox(x + Math.cos(ang) * o, y, z - Math.sin(ang) * o, 0.03, 0.1, 0.04, 0, ang, 0, { b: 0 }); }
    d += w + 0.25;
  }
  C.rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len / 2, 0.15, ang);
  C.block((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, len / 2);
}
export function basket(K) {
  K.mat(0xc89a58, 'thatch'); K.lathe(0, 0, 0, [[0.25, 0, 0.7], [0.33, 0.35], [0.35, 0.38], [0.3, 0.38], [0.28, 0.3, 0.6]], 12);
  K.mat(0xfff8ec, 'cloth'); K.ball(0, 0.33, 0, 0.28, 0.12, 0.26, 8, 4, { wob: 0.2 }); K.col(0x8ac0e8); K.ball(0.1, 0.4, 0.05, 0.15, 0.08, 0.14, 7, 4);
}

export function bunting(C, A, B, drop = 0.5, n = 10) {
  const { K, W } = C, cols = [0xe8503e, 0xf6c445, 0x4a90d8, 0x6ab86a, 0xfff4e0];
  K.mat(0xf0e6d0, 'rope'); K.tube(sag(A, B, drop, 12), 0.015, 4);
  const ang = Math.atan2(-(B[2] - A[2]), B[0] - A[0]), len = Math.hypot(B[0] - A[0], B[2] - A[2]), w = Math.min(0.45, (len / n) * 0.8);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    W.push(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t, ang);
    clothPanel(W, w, w * 1.25, cols[i % 5], { nu: 1, nv: 3, shape: (v) => 1 - v * 0.98, amp: 0.18 });
    W.pop();
  }
}
/** Flag flying along +X from the origin. */
export function flag(W, w, h, col, o = {}) {
  W.mat(col, 'cloth', FX.cloth); W.phase = W.R(); W.swayFn = (x) => (x / w) * (o.amp ?? 0.5);
  W.grid(8, o.nv ?? 4, (u, v) => { const k = o.pennant ? 1 - u * 0.95 : 1; return [u * w, (v - 0.5) * h * k - u * 0.1, Math.sin(u * 7) * 0.08 * u, 0.9 + 0.1 * Math.sin(u * 7)]; });
  W.swayFn = null;
}

export function well(C) {
  const { K } = C;
  K.mat(0xb8aa96, 'masonry'); K.lathe(0, -0.3, 0, [[1.0, 0, 0.7], [1.0, 1.1], [0.75, 1.1], [0.75, 0.5, 0.4]], 16);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; K.mat(K.vary(0xd0c2aa, 0.07), 'stone'); K.rbox(Math.cos(a) * 0.9, 0.85, Math.sin(a) * 0.9, 0.46, 0.16, 0.4, 0, -a + HP, 0, { b: 0.04 }); }
  K.mat(0x3a8ab8, 'plain', FX.gloss); K.lathe(0, 0.35, 0, [[0.78, 0], [0, 0]], 16);
  K.mat(PAL.timber, 'wood'); for (const s of [-1, 1]) K.box(s * 0.9, 1.5, 0, 0.16, 1.8, 0.16);
  K.rod([-0.9, 1.7, 0], [0.9, 1.7, 0], 0.08, 0.08, 8);
  K.mat(PAL.rope, 'rope'); K.rod([-0.2, 1.7, 0], [0.2, 1.7, 0], 0.11, 0.11, 8); K.rod([0, 1.7, 0.1], [0, 1.25, 0.1], 0.015, 0.015, 4);
  K.mat(0xa86c40, 'wood'); K.lathe(0, 1.0, 0.1, [[0, 0], [0.12, 0], [0.16, 0.25], [0.13, 0.25], [0, 0.2, 0.4]], 10);
  for (const s of [-1, 1]) {
    K.push(0, 0, 0, s > 0 ? 0 : Math.PI);
    const S = (u, t) => [u, 2.25 + t * 0.75, 0.95 * (1 - t)];
    K.mat(PAL.timber, 'planks'); K.grid(1, 1, (u, v) => { const p = S(-1.2 + 2.4 * u, v); return [p[0], p[1] - 0.08, p[2], 0.7]; }, { flip: true });
    K.mat(0x6a3020); K.grid(1, 1, (u, v) => S(-1.2 + 2.4 * u, v));
    tiles(K, S, 1.2, () => [-1.2, 1.2], { col: 0xc85a3a, alt: 0xd8783e, tw: 0.4, step: 0.3 });
    K.pop();
  }
  K.mat(PAL.timber, 'wood'); K.rod([-1.3, 3.05, 0], [1.3, 3.05, 0], 0.09, 0.09, 8, { bottom: true });
  C.circ(0, 0, 1.1, 3); C.block(0, 0, 2); C.mow(0, 0, 1.1, 1.1, 0, 0.2);
}

export function flowerBed(C, r, flowers) {
  const { K } = C, n = Math.round(r * 9);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; K.mat(K.vary(0xcbbda6, 0.08), 'stone'); K.ball(Math.cos(a) * r, 0.08, Math.sin(a) * r, 0.3, 0.2, 0.26, 7, 4, { wob: 0.15 }); }
  K.mat(PAL.soil, 'soil'); K.lathe(0, 0, 0, [[r, 0.1], [r * 0.6, 0.25], [0, 0.3]], 14);
  for (let i = 0; i < 6; i++) { const a = i * 1.047; bush(K, Math.cos(a) * r * 0.55, 0.35, Math.sin(a) * r * 0.55, r * 0.38, { n: 2, flowers, nf: 6, fs: 0.11 }); }
  bush(K, 0, 0.6, 0, r * 0.5, { flowers, nf: 10, fs: 0.12 });
  C.circ(0, 0, r); C.block(0, 0, r); C.mow(0, 0, r * 0.8, r * 0.8);
}

export function cart(K) {
  K.mat(0xb07a4a, 'planks'); K.box(0, 0.75, 0, 2.2, 0.1, 1.3, { grain: 0 });
  for (const s of [-1, 1]) { K.box(0, 1.0, s * 0.63, 2.2, 0.4, 0.07, { grain: 0 }); K.box(s * 1.08, 1.0, 0, 0.07, 0.4, 1.3, { grain: 2 }); }
  K.mat(PAL.timber, 'wood');
  for (const s of [-1, 1]) {
    K.torus(-0.2, 0.55, s * 0.78, 0.52, 0.05, 18, 5);
    for (let i = 0; i < 4; i++) K.rbox(-0.2, 0.55, s * 0.78, 1.04, 0.05, 0.05, 0, 0, (i * Math.PI) / 4, { b: 0 });
    K.beam([1.0, 0.75, s * 0.45], [2.2, 0.1, s * 0.4], 0.08, 0.08);
  }
  K.rod([-0.2, 0.55, -0.85], [-0.2, 0.55, 0.85], 0.08, 0.08, 8, { bottom: true });
  for (let i = 0; i < 5; i++) { K.push(-0.7 + (i % 3) * 0.65, 0.8, i < 3 ? -0.25 : 0.28, i, 0, 0, 1.1); pumpkin(K); K.pop(); }
}
export function hayBale(K) {
  K.push(0, 0.6, 0, 0, HP);
  K.mat(K.vary(0xe6c060, 0.06), 'thatch'); K.lathe(0, -0.6, 0, [[0, 0, 0.8], [0.5, 0], [0.62, 0.1], [0.64, 0.6], [0.62, 1.1], [0.5, 1.2], [0, 1.2, 0.85]], 14);
  K.mat(0xa8503a, 'rope'); for (const y of [-0.3, 0.25]) K.lathe(0, y, 0, [[0.65, 0], [0.65, 0.05]], 14);
  K.pop();
}
