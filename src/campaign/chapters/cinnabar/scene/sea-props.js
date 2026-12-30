import { C, SFX, FX, HP, TAU, Q, count, mix, mul, curve, paint, gloss, wood, hring, bamboo, canopy, surfboard, scallop, starfish, withCloth } from './sea-kit.js';

// Beach and boating props, authored at the origin of K and facing +Z.

/** Striped umbrella with a lounger and a towel. gy(a, b) gives local ground height. */
export function beachSet(K, col, gy = () => 0, v = 0) {
  K.push(0, 0, 0, v, 0.1, 0.06);
  paint(K, C.white); K.cyl(0, -0.4, 0, 0.04, 0.04, 3.1, 6);
  canopy(K, 0, 2.75, 0, 1.75, col);
  K.pop();
  K.push(1.0, gy(1.0, 0.3), 0.3, 0.15); lounger(K, col); K.pop();
  if (v % 2 < 1) towel(K, -0.9, 0.5, -0.2, mix(col, C.sun, 0.5), gy);
  else { K.push(-0.95, gy(-0.95, 0.2), 0.2, -0.15); lounger(K, col); K.pop(); }
  beachBall(K, -0.2, gy(-0.2, 1.7) + 0.24, 1.7, 0.26);
}

export function lounger(K, col) {
  paint(K, C.white);
  for (const s of [-0.33, 0.33]) {
    K.box(s, 0.32, 0.25, 0.06, 0.07, 1.4, { b: 0.01 });
    K.beam([s, 0.32, -0.45], [s, 0.95, -0.95], 0.06, 0.07, { b: 0 });
    for (const z of [-0.4, 0.85]) K.box(s, 0.1, z, 0.06, 0.45, 0.06, { b: 0 });
  }
  K.mat(col, 'cloth');
  K.cells(5, 1, (u, v) => [(u - 0.5) * 0.64, 0.37, 0.95 - v * 1.4], (i) => (i % 2 ? C.white : col), { two: true });
  K.cells(5, 1, (u, v) => [(u - 0.5) * 0.64, 0.37 + v * 0.6, -0.45 - v * 0.47], (i) => (i % 2 ? C.white : col), { two: true });
  K.mat(C.white, 'cloth'); K.rbox(0, 0.82, -0.72, 0.45, 0.14, 0.25, 0.9, 0, 0, { b: 0.05 });
}

export function towel(K, x, z, ry, col, gy = () => 0) {
  const c = Math.cos(ry), s = Math.sin(ry);
  K.mat(col, 'cloth');
  K.cells(1, 8, (u, v) => { const a = (u - 0.5) * 0.95, b = (0.5 - v) * 1.9, px = x + a * c + b * s, pz = z - a * s + b * c; return [px, gy(px, pz) + 0.05, pz]; }, (i, j) => (j % 2 ? C.white : col), { n: () => [0, 1, 0] });
}

export function beachBall(K, x, y, z, r) {
  const cols = [C.red, C.white, C.sun, C.white, C.sky, C.white];
  const pr = Array.from({ length: 7 }, (_, k) => { const a = -HP + (k / 6) * Math.PI; return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r]; });
  K.push(x, y, z, x, 0.5);
  for (let i = 0; i < 6; i++) { gloss(K, cols[i]); K.lathe(0, 0, 0, pr, 3, { a0: (i / 6) * TAU, arc: TAU / 6 }); }
  K.pop();
}

/** Rack holding upright surfboards. */
export function boardRack(K, n = 4) {
  const w = n * 0.7;
  for (const s of [-1, 1]) bamboo(K, [s * w / 2, -0.3, 0], [s * w / 2, 1.7, 0], 0.07);
  bamboo(K, [-w / 2 - 0.2, 1.5, 0], [w / 2 + 0.2, 1.5, 0], 0.06);
  const cols = [C.coral, C.aqua, C.sun, C.pink, C.sky, C.lime];
  for (let i = 0; i < n; i++) surfboard(K, -w / 2 + 0.35 + i * 0.7, -0.1, 0.35, 2.3 + (i % 2) * 0.3, cols[(i + Math.floor(K.R() * 2)) % 6], i % 3 ? C.white : C.navy, 0, -0.2);
}

export function cooler(K, col = C.sky) {
  paint(K, col); K.box(0, 0.22, 0, 0.7, 0.44, 0.45, { b: 0.05 });
  paint(K, C.white); K.box(0, 0.49, 0, 0.74, 0.12, 0.49, { b: 0.04 });
}

export function sandcastle(K) {
  K.mat(0xdcc090, 'soil');
  K.box(0, 0.1, 0, 1.2, 0.6, 1.2, { b: 0.1, ao: 0.2 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { K.cyl(a * 0.6, -0.2, b * 0.6, 0.28, 0.22, 1.0, 8); K.cyl(a * 0.6, 0.8, b * 0.6, 0.24, 0, 0.35, 8); }
  K.cyl(0, 0.3, 0, 0.34, 0.28, 0.9, 10); K.cyl(0, 1.2, 0, 0.32, 0, 0.45, 10);
  K.mat(0x9a7c58); K.box(0, 0.15, 0.6, 0.3, 0.35, 0.04, { b: 0 });
  wood(K); K.rod([0, 1.5, 0], [0, 2.0, 0], 0.012, 0.012, 3);
  K.mat(C.coral); K.extrude([[0, 2.0], [0.3, 1.92], [0, 1.84]], -0.01, 0.01, { b: 0 });
  paint(K, C.sky); K.lathe(1.1, -0.05, 0.4, [[0.14, 0], [0.19, 0.3], [0.17, 0.3], [0, 0.2, 0.6]], 10);
}

/** Volleyball net spanning X. */
export function volleyNet(K, w = 7) {
  for (const s of [-1, 1]) {
    paint(K, C.white); K.cyl(s * w / 2, -0.4, 0, 0.07, 0.07, 3.0, 8);
    paint(K, C.coral); K.cyl(s * w / 2, 0.2, 0, 0.11, 0.11, 1.4, 8);
    K.mat(C.rope, 'rope'); K.tube([[s * w / 2, 2.4, 0], [s * (w / 2 + 1.3), 0, 0]], 0.015, 3);
  }
  const Y = (u, v) => 1.55 + v * 0.95 - Math.sin(u * Math.PI) * 0.12;
  K.mat(C.white, 'cloth');
  for (const v of [0, 1]) K.tube(Array.from({ length: 9 }, (_, i) => [(i / 8 - 0.5) * w, Y(i / 8, v), 0]), 0.035, 4);
  K.mat(0x4a5060);
  const n = Math.round(w / (Q < 0.6 ? 0.5 : 0.3));
  for (let i = 1; i < n; i++) K.tube([[(i / n - 0.5) * w, Y(i / n, 0), 0], [(i / n - 0.5) * w, Y(i / n, 1), 0]], 0.01, 3);
  for (let j = 1; j < 5; j++) K.tube(Array.from({ length: 7 }, (_, i) => [(i / 6 - 0.5) * w, Y(i / 6, j / 5), 0]), 0.01, 3);
}

/** Hammock slung between two points in K's frame. */
export function hammock(K, W, A, B, col) {
  const dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz), px = -dz / L, pz = dx / L;
  const P = (t, s) => { const w = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.12) / 0.76))) * 0.55; return [A[0] + dx * t + px * s * w, A[1] + (B[1] - A[1]) * t - 0.9 * 4 * t * (1 - t) + s * s * w * 0.5, A[2] + dz * t + pz * s * w]; };
  K.mat(C.rope, 'rope'); K.tube([A, P(0.13, 0)], 0.025, 4); K.tube([B, P(0.87, 0)], 0.025, 4);
  withCloth(K, W, () => {
    W.mat(col, 'cloth', FX.cloth); W.phase = W.R(); W.sway = 0.04;
    W.cells(8, 6, (u, v) => P(0.12 + u * 0.76, v * 2 - 1), (i, j) => (j % 2 ? C.white : col), { n: () => [0, 1, 0] });
    W.sway = 0;
  });
}

/** Bleached driftwood log along X. */
export function driftwood(K, len = 3, r = 0.2) {
  wood(K, K.pick([0xcbbfae, 0xb8ab98, 0xd6ccbc]));
  K.tube(curve([[-len / 2, r * 0.4, 0], [-len / 6, r * 0.8, 0.15], [len / 6, r * 0.7, -0.08], [len / 2, r * 0.3, 0.12]], 8), (t) => r * (1.1 - t * 0.6), 7, { cap: true });
  K.tube(curve([[len * 0.1, r, 0], [len * 0.22, r * 2.4, 0.2], [len * 0.32, r * 3, 0.35]], 4), (t) => r * (0.45 - t * 0.35), 5);
  K.tube([[-len * 0.2, r * 0.7, 0.05], [-len * 0.05, r * 0.6, -0.7]], (t) => r * (0.4 - t * 0.3), 5);
  for (let i = 0; i < 4; i++) { const a = i * 1.6; K.tube([[-len / 2 + 0.1, r * 0.5, 0], [-len / 2 - 0.4, r * 0.5 + Math.sin(a) * r * 1.8, Math.cos(a) * r * 2.2]], (t) => r * (0.5 - t * 0.4), 4); }
}

export function gull(K, x, y, z, ry = 0, s = 1.2) {
  K.push(x, y, z, ry, 0, 0, s);
  K.mat(0xf0a040); for (const q of [-1, 1]) K.rod([q * 0.05, 0, 0], [q * 0.05, 0.14, 0], 0.015, 0.015, 3);
  K.rod([0, 0.43, 0.22], [0, 0.41, 0.34], 0.03, 0.008, 5);
  K.mat(0xffffff); K.ball(0, 0.25, 0, 0.12, 0.13, 0.22, 8, 5); K.ball(0, 0.43, 0.16, 0.09, 0.09, 0.1, 7, 5);
  K.mat(0x9aa8b8); for (const q of [-1, 1]) K.ball(q * 0.1, 0.28, -0.06, 0.04, 0.09, 0.2, 6, 4);
  K.mat(0x404850); K.rbox(0, 0.27, -0.26, 0.12, 0.03, 0.16, 0.2, 0, 0, { b: 0 });
  for (const q of [-1, 1]) K.ball(q * 0.075, 0.45, 0.2, 0.015, 0.015, 0.015, 4, 3);
  K.pop();
}

/** Clinker hull along Z, bow at +Z. hole(t, v, s) drops planks. */
export function hull(K, len, beam, depth, o) {
  const tr = o.transom ?? 0.6, nu = o.nu ?? 14, st = o.strakes ?? 5, rs = o.rs || 1;
  const sheer = (t) => depth * 0.55 + depth * (o.sheer ?? 0.3) * (2 * t - 1) ** 2 + (t > 0.5 ? depth * (o.prow ?? 0.3) * ((t - 0.5) * 2) ** 1.5 : 0);
  const half = (t) => (beam / 2) * Math.max(0.01, t < 0.45 ? tr + (1 - tr) * Math.sin((t / 0.45) * HP) : Math.cos(((t - 0.45) / 0.55) * HP) ** 0.8);
  const keel = (t) => -depth * 0.45 + (t > 0.7 ? ((t - 0.7) / 0.3) ** 2 * depth * 0.5 : 0) + (t < 0.15 ? (1 - t / 0.15) * depth * 0.15 : 0);
  const P = (t, v, s, inset = 0) => { const a = v * HP, w = half(t) * Math.sin(a) ** (o.full ?? 0.7), k = keel(t); return [s * Math.max(0, w - inset), k + (sheer(t) - k) * (1 - Math.cos(a) ** 1.2) + inset * (1 - v), (t - 0.5) * len]; };
  const cols = o.cols;
  for (const s of [-1, 1]) {
    for (let i = 0; i < st; i++) {
      const col = cols[Math.min(cols.length - 1, Math.floor((i / st) * cols.length))];
      if (o.hole) {
        // planks in runs of a few cells, each with its own share of worn paint
        let k = 0;
        while (k < nu) {
          const gone = (c) => o.hole((c + 0.5) / nu, (i + 0.5) / st, s);
          if (gone(k)) { k++; continue; }
          let m = 1; const run = 3 + Math.floor(K.R() * 5);
          while (m < run && k + m < nu && !gone(k + m)) m++;
          const t0 = k / nu, t1 = (k + m) / nu, wear = o.weather ? (K.R() < 0.2 ? 0.75 : K.R() * 0.3) : 0;
          K.mat(K.vary(wear ? mix(col, o.weather, wear) : col, 0.06), 'wood');
          K.grid(m, 1, (u, v) => [...P(t0 + (t1 - t0) * u, (i + v) / st, s, -0.03 * (1 - v)), 0.78 + v * 0.27], { flip: s > 0, su: (len * m) / nu, sv: 0.3 });
          K.col(mul(o.inner ?? 0x8a6a50, 0.6));
          K.grid(m, 1, (u, v) => [...P(t0 + (t1 - t0) * u, (i + v) / st, s, 0.06), 0.6 + v * 0.2], { flip: s < 0, su: (len * m) / nu, sv: 0.3 });
          k += m;
        }
      } else {
        K.mat(col, 'wood', o.matte ? 0 : FX.gloss);
        K.grid(nu, 1, (u, v) => [...P(u, (i + v) / st, s, -0.02 * (1 - v)), 0.78 + v * 0.27], { flip: s > 0, su: len, sv: 0.3 });
      }
    }
    if (!o.hole && !o.deck) { K.mat(o.inner ?? 0xc89a68, 'planks'); K.grid(nu, 3, (u, v) => [...P(u, v, s, 0.05), 0.6 + v * 0.4], { flip: s < 0, su: len, sv: 1 }); }
    K.mat(o.rail ?? 0x9a6440, 'wood');
    K.tube(Array.from({ length: nu + 1 }, (_, i) => P(i / nu, 1, s, 0.02)), 0.05 * rs, 5);
  }
  const tp = []; for (let i = 5; i >= 0; i--) tp.push(P(0, i / 5, -1)); for (let i = 1; i <= 5; i++) tp.push(P(0, i / 5, 1));
  K.mat(cols[Math.floor(cols.length / 2)], 'wood'); K.extrude(tp.map((p) => [p[0], p[1]]), -len / 2 - 0.03, -len / 2 + 0.06, { b: 0.01 });
  K.mat(o.rail ?? 0x9a6440, 'wood');
  K.rod(P(0, 1, -1), P(0, 1, 1), 0.05 * rs, 0.05 * rs, 5);
  const stem = []; for (let i = 0; i <= 5; i++) { const t = 0.7 + i * 0.06; stem.push([0, keel(t), (t - 0.5) * len]); } stem.push([0, sheer(1) + 0.12 * rs, len / 2 + 0.06]);
  K.tube(stem, 0.05 * rs, 5, { cap: true });
  if (o.deck) { K.mat(o.deckCol ?? 0xd8a870, 'planks'); K.grid(nu, 2, (u, v) => [(v * 2 - 1) * Math.max(0, half(u) - 0.03), sheer(u) - (o.drop ?? 0.12) + Math.sin(v * Math.PI) * 0.05, (u - 0.5) * len], { flip: true, su: len, sv: beam }); }
  return { P, half, sheer, keel, len };
}

export function rowboat(K, top = C.teal, body = C.white) {
  const len = 3.8, H = hull(K, len, 1.5, 0.7, { cols: [C.red, body, body, body, top], inner: 0xd0a070, nu: 10 });
  K.mat(0xb88858, 'planks'); K.box(0, -0.12, -0.2, 0.8, 0.04, 2.4, { b: 0, grain: 2 });
  K.mat(0xc08a58, 'wood');
  for (const t of [0.12, 0.45, 0.72]) K.box(0, H.sheer(t) - 0.2, (t - 0.5) * len, H.half(t) * 1.9, 0.05, t < 0.2 ? 0.5 : 0.3, { b: 0.015 });
  for (const s of [-1, 1]) {
    K.mat(0xe0b888, 'wood'); K.rod([s * 0.3, 0.32, -1.2], [s * 0.15, 0.36, 1.0], 0.025, 0.025, 5);
    K.mat(top, 'wood'); K.rbox(s * 0.31, 0.32, -1.35, 0.16, 0.03, 0.6, 0, -s * 0.07, 0, { b: 0 });
  }
}

export function kayak(K, col) {
  paint(K, col); K.ball(0, 0.15, 0, 0.36, 0.2, 1.8, 10, 6);
  K.mat(0x303848); K.ball(0, 0.33, -0.1, 0.22, 0.05, 0.45, 8, 3);
  wood(K, C.woodLight); K.rod([-0.9, 0.4, 0.5], [0.9, 0.4, 0.2], 0.02, 0.02, 4);
  paint(K, C.white); for (const s of [-1, 1]) K.rbox(s * 1.0, 0.4, 0.35 - s * 0.17, 0.4, 0.03, 0.18, 0, 0.16, 0, { b: 0 });
}

/** Outrigger sailing canoe. */
export function outrigger(K, W, col = C.coral) {
  K.mat(0xc08850, 'wood'); K.ball(0, 0.15, 0, 0.4, 0.35, 3.0, 10, 6);
  paint(K, col); K.ball(0, 0.35, 0, 0.41, 0.08, 2.9, 10, 4);
  K.mat(0xc08850, 'wood'); K.ball(1.8, 0.08, 0, 0.16, 0.16, 1.8, 8, 4);
  for (const z of [-0.8, 0.8]) K.tube(curve([[-0.3, 0.45, z], [1, 0.6, z], [1.8, 0.2, z]], 5), 0.05, 5);
  K.rod([0, 0.3, 0.8], [0, 5, 0.6], 0.07, 0.04, 6);
  K.rod([0, 1.0, 0.75], [0.3, 1.3, -2.0], 0.04, 0.04, 5);
  W.mat(C.white, 'cloth', FX.cloth); W.phase = W.R(); W.sway = 0.05;
  W.cells(4, 8, (u, v) => { const vv = v * 0.97; return [0.3 * u * (1 - vv) + 0.3 * Math.sin(u * Math.PI) * Math.sin(vv * Math.PI), 1.1 + u * 0.3 * (1 - vv) + vv * (3.8 - u * 0.3), (0.7 - u * 2.6) * (1 - vv) + 0.55 * vv]; }, (i, j) => (j === 2 || j === 3 || j === 6 ? col : C.white));
  W.sway = 0;
}

export function sailboat(K, W, stripe = C.coral, body = C.navy) {
  const len = 7, H = hull(K, len, 2.5, 1.3, { cols: [C.red, C.white, C.white, body], deck: true, rs: 1.5, transom: 0.7, sheer: 0.25, strakes: 4, nu: 10 });
  const dy = H.sheer(0.5) - 0.1;
  paint(K, C.white); K.box(0, dy + 0.3, -0.1, 1.5, 0.7, 2.2, { b: 0.1 });
  wood(K); K.box(0, dy + 0.7, -0.1, 1.7, 0.12, 2.4, { b: 0.05 });
  gloss(K, 0x2a4a6a); for (const z of [-0.6, 0.3]) K.box(0, dy + 0.38, z, 1.54, 0.22, 0.5, { b: 0 });
  const mz = 0.8, top = 9.2;
  wood(K, C.woodLight); K.cyl(0, dy, mz, 0.12, 0.06, top - dy, 8);
  K.rod([0, 2.3, mz], [0.4, 2.3, -2.8], 0.07, 0.06, 6);
  K.mat(0xeee4cc, 'rope'); K.tube([[0, top - 0.6, mz], [0, H.sheer(1), 3.4]], 0.02, 3); K.tube([[0, top - 0.2, mz], [0, H.sheer(0), -3.45]], 0.02, 3);
  const sail = (A, Bp, Cp, belly, col) => {
    W.mat(C.white, 'cloth', FX.cloth); W.phase = W.R(); W.sway = 0.05;
    W.cells(4, 10, (u, v) => {
      const vv = v * 0.98, p = A.map((a, i) => { const l = a + (Cp[i] - a) * vv, r = Bp[i] + (Cp[i] - Bp[i]) * vv; return l + (r - l) * u; });
      p[0] += belly * Math.sin(u * Math.PI) * Math.sin(Math.min(1, vv * 1.1 + 0.1) * Math.PI);
      return p;
    }, (i, j) => col(j));
    W.sway = 0;
  };
  sail([0, 2.45, mz - 0.15], [0.45, 2.45, -2.7], [0, top - 0.4, mz - 0.12], 0.5, (j) => (j === 3 || j === 4 || j === 7 ? stripe : C.white));
  sail([0, H.sheer(1) + 0.4, 3.3], [0.6, 2.1, 1.3], [0, top - 1.2, mz + 0.45], 0.4, (j) => (j < 2 ? body : C.white));
}

/** Channel buoy. kind 0 cone, 1 can. */
export function buoy(K, col, kind = 0, ph = 0) {
  paint(K, col); K.lathe(0, -0.5, 0, [[0.4, 0, 0.6], [0.75, 0.4, 0.8], [0.75, 0.8], [0.6, 1.0]], 10);
  paint(K, C.white); K.lathe(0, 0.5, 0, [[0.5, 0], [0.42, 0.5]], 10);
  paint(K, col);
  if (kind) K.lathe(0, 1.0, 0, [[0.42, 0], [0.4, 0.8], [0.1, 0.9]], 10);
  else K.lathe(0, 1.0, 0, [[0.42, 0], [0.12, 0.9]], 10);
  K.mat(C.iron); K.cyl(0, 1.8, 0, 0.05, 0.05, 0.6, 5);
  paint(K, col);
  if (kind) K.cyl(0, 2.3, 0, 0.2, 0.2, 0.35, 8, { bottom: true }); else K.cyl(0, 2.3, 0, 0.25, 0, 0.4, 8, { bottom: true });
  K.mat(kind ? 0x60ff90 : 0xff6040, 'plain', SFX.blink); K.phase = ph; K.ball(0, 2.05, 0, 0.13, 0.13, 0.13, 6, 4, { ao: 0 });
}

/** Small round float. */
export function bobber(K, col, r = 0.3) {
  gloss(K, col); K.ball(0, 0.05, 0, r, r, r, 8, 5);
  gloss(K, C.white); K.lathe(0, 0.0, 0, [[r * 1.01, 0], [r * 1.01, 0.1]], 8);
}

export function anchor(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(0x6a5a58, 'stone');
  K.rod([0, 0, 0], [0, 1.6, 0], 0.07, 0.06, 6);
  K.push(0, 0.75, 0, 0, 0, Math.PI + 0.4); K.torus(0, 0, 0, 0.7, 0.07, 10, 5, Math.PI - 0.8); K.pop();
  for (const q of [-1, 1]) { K.push(q * 0.64, 0.48, 0, 0, 0, -q * 0.4); K.cyl(0, 0, 0, 0.16, 0, 0.3, 4, { bottom: true }); K.pop(); }
  K.torus(0, 1.75, 0, 0.14, 0.04, 10, 4);
  wood(K, 0x7a6048); K.rod([0, 1.4, -0.6], [0, 1.4, 0.6], 0.07, 0.07, 6, { bottom: true });
  K.pop();
}

export function lobsterPot(K) {
  wood(K, 0xa88458); K.box(0, 0.03, 0, 0.9, 0.06, 0.6, { b: 0 });
  const arc = (x) => Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI; return [x, 0.05 + Math.sin(a) * 0.45, Math.cos(a) * 0.3]; });
  for (const x of [-0.42, 0, 0.42]) K.tube(arc(x), 0.025, 4);
  K.mat(0x6a9a8a, 'rope');
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; K.rod([-0.42, 0.05 + Math.sin(a) * 0.45, Math.cos(a) * 0.3], [0.42, 0.05 + Math.sin(a) * 0.45, Math.cos(a) * 0.3], 0.015, 0.015, 3); }
}

export function ropeCoil(K) { K.mat(C.rope, 'rope'); for (let i = 0; i < 3; i++) hring(K, 0, 0.05 + i * 0.08, 0, 0.3 - i * 0.03, 0.05, 12, 4); }

/** Campfire ring with stacked logs. */
export function campfire(K) {
  K.mat(0x5a4a40, 'soil'); K.lathe(0, -0.1, 0, [[1.0, 0], [0.8, 0.14], [0, 0.16]], 12);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; K.mat(K.vary(0xa8a29a, 0.1), 'stone'); K.ball(Math.cos(a) * 0.7, 0.1, Math.sin(a) * 0.7, 0.2, 0.16, 0.18, 6, 4, { wob: 0.15 }); }
  wood(K, 0x6a4a34); for (let i = 0; i < 5; i++) { const a = i * 1.2566; K.rod([Math.cos(a) * 0.5, 0.05, Math.sin(a) * 0.5], [Math.cos(a) * 0.08, 0.55, Math.sin(a) * 0.08], 0.07, 0.05, 5); }
}

/** Branching coral. */
export function coral(K, x, y, z, s, col, fx = SFX.enamel) {
  K.mat(col, 'plain', fx);
  const n = count(5);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, h = s * K.rnd(0.6, 1.2), o = s * K.rnd(0.2, 0.5), c = Math.cos(a), d = Math.sin(a);
    const m = [x + c * o * 0.6, y + h * 0.5, z + d * o * 0.6], e = [x + c * o, y + h, z + d * o];
    K.tube([[x, y - 0.2, z], m, e], (t) => s * (0.1 - t * 0.04), 5, { cap: true, k: (t) => 0.6 + t * 0.6 });
    K.tube([m, [m[0] - d * 0.3 * s, m[1] + 0.35 * s, m[2] + c * 0.3 * s]], (t) => s * (0.07 - t * 0.03), 4, { cap: true });
  }
}

/** Little shells and starfish scattered over a patch of sand. */
export function flotsam(B, K, cx, cz, rx, rz, n) {
  const cols = [0xff7a50, 0xffa040, 0xf06a90, 0xb08af0];
  for (let i = 0; i < count(n); i++) {
    const a = B.R() * TAU, d = Math.sqrt(B.R()), x = cx + Math.cos(a) * rx * d, z = cz + Math.sin(a) * rz * d, y = B.h(x, z);
    if (y < -0.6 || !B.clear(x, z, 1.2) || B.F.mask('sand', x, z) < 0.6) continue;
    if (i % 3) { K.push(x, y + 0.04, z, B.R() * 6, -HP + 0.2); scallop(K, B.rnd(0.1, 0.18), B.pick([0xffe0d0, 0xffc0b0, 0xfff4e8]), SFX.enamel, 5, 2); K.pop(); }
    else starfish(K, x, y + 0.02, z, B.rnd(0.16, 0.26), B.pick(cols));
  }
}
