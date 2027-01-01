import { damp } from '../../../../../../core.js';
import { mul, archPts } from '../../../../../../hd/town/kit.js';
import { Tower, LOW, seg } from '../../../scene/tower/core.js';
import { TFX } from '../../../scene/tower/mat.js';
import { planExits, nook } from '../../../scene/tower/shell.js';
import { GOLD, IRON, WARM, candle, candles, stone, metal, toro, candelabra, andon, grave } from '../../../scene/tower/props.js';
import { count, column } from '../../../scene/tower/fx.js';
import { sigil } from '../../../scene/tower/sigil.js';
import { stairOpen } from '../plan.js';

// Shared pieces of the added tower floors, built on the chapter's tower kit.

export const SPIRIT = 0x70d8e8;

/** Starts a floor. `kind` picks the look of each exit; new floors carry 'up' or 'down' on their stairs. */
export function begin(ctx, T, o, exit) {
  const C = new Tower(ctx, T, o);
  C.T = T;
  C.feats = planExits(C, { ...exit, kind: (p) => (p.stairs === 'up' || p.stairs === 'down' ? p.stairs : 'door') });
  C.paths.push({ pts: T.way, w: 2.8 });
  return C;
}
export const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.01);
export const rows = (C) => C.graves.filter((g) => C.T.graves.some((q) => same(g, q)));
export const mid = ([x0, z0, x1, z1]) => [(x0 + x1) / 2, (z0 + z1) / 2];

/** Distance from a point to the floor's main path. */
export function offWay(T, x, z) {
  let b = 1e9;
  for (let i = 1; i < T.way.length; i++) {
    const [ax, az] = T.way[i - 1], [bx, bz] = T.way[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return b;
}

// ---------- small placements with colliders ----------
export function lamp(C, x, z, kind = 'toro', o = {}) {
  C.at(x, 0, z, o.ry || 0, () => {
    if (kind === 'toro') toro(C, o.s || 1.05, o);
    else if (kind === 'andon') andon(C, o.s || 1.3, o.col || 0xffb868, o);
    else candelabra(C, o.s || 1.5, o);
  });
  C.A.circ(x, z, 0.42);
}
export function prop(C, x, z, ry, r, fn, s = 1) { C.at(x, 0, z, ry, fn, C.K, s); if (r) C.A.circ(x, z, r); }

/** Lone graves and candle clusters along the walls of a room, clear of anchors, openings and the path. */
export function edgeDress(C, [x0, z0, x1, z1], st, { every = 4.5, col, skip = [] } = {}) {
  const sides = [[x0, z0, 1, 0, x1 - x0, 0, 1], [x0, z1, 1, 0, x1 - x0, 0, -1], [x0, z0, 0, 1, z1 - z0, 1, 0], [x1, z0, 0, 1, z1 - z0, -1, 0]];
  let i = 0;
  for (const [sx, sz, dx, dz, len, nx, nz] of sides) for (let t = 2.5; t < len - 2; t += every) {
    const wx = sx + dx * t, wz = sz + dz * t, x = wx + nx * 0.75, z = wz + nz * 0.75;
    i++;
    if (C.plan.inside(wx - nx * 0.5, wz - nz * 0.5) || C.plan.inside(wx - nx * 0.5 + dx * 2, wz - nz * 0.5 + dz * 2) || C.plan.inside(wx - nx * 0.5 - dx * 2, wz - nz * 0.5 - dz * 2)) continue;
    if (!C.clear(x, z, 1.2) || offWay(C.T, x, z) < 3 || C.D.walk.d(x + nx * 1.5, z + nz * 1.5, 4) > -1 || C.D.walk.d(x, z, 4) > -0.5) continue;
    if (skip.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) continue;
    if (i % 3 === 0) candles(C, x - nx * 0.2, 0, z - nz * 0.2, 5, { s: 1.4, power: 1.0, reach: 5, col });
    else prop(C, x, z, Math.atan2(nx, nz), 0.5, () => grave(C, st), 0.9);
  }
}

export function fog(C, [x0, z0, x1, z1], n, a = 0.3, col, o) {
  for (let i = 0, m = count(n); i < m; i++) C.mist(C.r(x0 + 1.5, x1 - 1.5), C.r(0.3, 0.8), C.r(z0 + 1.5, z1 - 1.5), C.r(3, 5.5), col, a, o);
}
export function wisps(C, pts, cols) { for (const [x, z] of pts) C.wisp(x, C.r(1.5, 2.4), z, C.pick(cols), { rx: 3, rz: 1.6 }); }

/** Flat inlaid border inside a rectangle. */
export function border(C, [x0, z0, x1, z1], b = 1, col = 0x6a6088, t = 0.22) {
  C.use(C.F, (K) => {
    K.mat(col, 'stone');
    for (const [a, c, d, e] of [[x0 + b, z0 + b, x1 - b, z0 + b + t], [x0 + b, z1 - b - t, x1 - b, z1 - b], [x0 + b, z0 + b + t, x0 + b + t, z1 - b - t], [x1 - b - t, z0 + b + t, x1 - b, z1 - b - t]]) K.face([[a, 0.008, c], [d, 0.008, c], [d, 0.008, e], [a, 0.008, e]], [0, 1, 0]);
  });
}
export function cushion(C, [x, z], col = 0x6a3a86) {
  C.use(C.F, (K) => { K.mat(col, 'cloth'); K.box(x, 0.04, z, 1.2, 0.08, 0.85, { b: 0.04 }); K.mat(GOLD, 'cloth'); K.box(x, 0.02, z, 1.35, 0.04, 1.0, { b: 0 }); });
}

// ---------- floor numbers ----------
const GLYPH = {
  1: [[[0.12, 0.78], [0.34, 1], [0.34, 0]], [[0.12, 0], [0.56, 0]]],
  2: [[[0.06, 0.84], [0.2, 1], [0.42, 1], [0.56, 0.86], [0.56, 0.66], [0.05, 0], [0.6, 0]]],
  3: [[[0.05, 0.88], [0.2, 1], [0.42, 1], [0.56, 0.88], [0.56, 0.66], [0.4, 0.53], [0.22, 0.53]], [[0.4, 0.53], [0.58, 0.4], [0.58, 0.13], [0.43, 0], [0.18, 0], [0.04, 0.12]]],
  4: [[[0.44, 0], [0.44, 1], [0.02, 0.32], [0.62, 0.32]]],
  5: [[[0.54, 1], [0.12, 1], [0.08, 0.55], [0.4, 0.6], [0.57, 0.45], [0.57, 0.15], [0.42, 0], [0.18, 0], [0.04, 0.1]]],
  6: [[[0.52, 0.95], [0.36, 1], [0.18, 0.95], [0.05, 0.72], [0.05, 0.16], [0.2, 0], [0.42, 0], [0.57, 0.15], [0.57, 0.42], [0.42, 0.57], [0.2, 0.57], [0.05, 0.42]]],
  7: [[[0.04, 1], [0.58, 1], [0.24, 0]]],
  F: [[[0.08, 0], [0.08, 1], [0.58, 1]], [[0.08, 0.52], [0.48, 0.52]]],
};
/** Strokes of text centred on the origin, `h` tall, mapped by P(u, v). */
export function glyphs(K, text, h, w, P, n) {
  const adv = 0.85, W = (text.length * adv - 0.25) * h;
  [...text].forEach((ch, i) => {
    for (const line of GLYPH[ch]) for (let k = 1; k < line.length; k++) {
      const [ax, ay] = line[k - 1].map((v, j) => (j ? (v - 0.5) * h : (v + i * adv) * h - W / 2));
      const [bx, by] = line[k].map((v, j) => (j ? (v - 0.5) * h : (v + i * adv) * h - W / 2));
      const l = Math.hypot(bx - ax, by - ay), ux = ((bx - ax) / l) * w, uy = ((by - ay) / l) * w, e = 0.6;
      K.face([P(ax - ux * e - uy, ay - uy * e + ux), P(bx + ux * e - uy, by + uy * e + ux), P(bx + ux * e + uy, by + uy * e - ux), P(ax - ux * e + uy, ay - uy * e - ux)], n);
    }
  });
}

/** The floor number inlaid in the floor and carved on a standing plaque beside each flight of stairs. */
export function numberFloors(C, text, { col = 0xffd890, slab = 0x4a4264, stoneCol = 0xa8a0bc, side = {}, inlay = {} } = {}) {
  for (const { B, kind, ry, lead } of C.exitList) {
    if (kind === 'door') continue;
    const s = side[kind] ?? 1;
    // inlay ahead of the chevrons, always readable from the south
    const [fx, fz] = inlay[kind] || [B.x - B.bx * (lead + 3.6) + Math.abs(B.bz) * s * 3.4, B.z - B.bz * (lead + 3.6) + Math.abs(B.bx) * s * 3.4];
    C.use(C.F, (K) => {
      K.mat(slab, 'stone'); K.lathe(fx, 0.02, fz, [[1.45, 0], [0, 0]], 32);
      K.mat(GOLD, 'plain', TFX.gloss); K.lathe(fx, 0.026, fz, [[1.5, 0], [1.38, 0]], 32);
      K.mat(col, 'plain', TFX.soft); glyphs(K, text, 1.15, 0.085, (u, v) => [fx + u, 0.03, fz - v], [0, 1, 0]);
    });
    // plaque on the other side of the flight
    const px = B.x - B.bx * 0.7 - Math.abs(B.bz) * s * 3.5, pz = B.z - B.bz * 0.7 - Math.abs(B.bx) * s * 3.5;
    prop(C, px, pz, ry, 0.6, (K) => {
      stone(K, mul(stoneCol, 0.85), 0.03); K.box(0, 0.15, 0, 1.7, 0.3, 0.6, { ao: 0.3 });
      stone(K, stoneCol, 0.03); K.push(0, 0.3, 0); K.extrude(archPts(1.5, 1.7, 0.5, 8), -0.15, 0.15, { b: 0.04 });
      K.mat(slab, 'stone'); K.extrude(archPts(1.24, 1.42, 0.4, 8).map(([a, b]) => [a, b + 0.12]), 0.15, 0.17, { b: 0, back: false });
      K.mat(col, 'plain', TFX.soft); glyphs(K, text, 0.62, 0.05, (u, v) => [u, v + 0.78, 0.18], [0, 0, 1]);
      K.pop();
      C.halo(0, 1.1, 0.5, 1.3, col, 0.18);
    });
  }
}

// ---------- the keepers' stair ----------
/** Recesses a gated stair into the north wall behind `spot`. Returns the shell feature; call buildGate after the shell. */
export function planGate(C, [x], z, up) {
  C.gate = { x, z, up };
  return nook(C, x, z, 0, 1, 3.2, 2.6, (C2, K, w, H, S) => {
    K.mat(0x0e0c18, 'plain', TFX.dark); K.extrude(archPts(2.4, 3.6, 1.2, 10), 0, 0.04, { b: 0, back: false });
    K.mat(S.trim, 'stone'); K.tube(archPts(2.6, 3.7, 1.3, 10).slice(1).concat([[-1.3, 0]]).map(([a, b]) => [a, b, 0.1]), 0.15, 6);
    K.mat(SPIRIT, 'plain', TFX.rune); glyphs(K, up ? '6F' : '1F', 0.7, 0.055, (u, v) => [u, v + 2.9, 0.08], [0, 0, 1]);
  });
}
export function buildGate(C, st = 0x9a94b0) {
  const { x, z, up } = C.gate;
  C.at(x, 0, z, 0, (K) => {
    // frame
    for (const s of [-1, 1]) {
      stone(K, st, 0.03); K.box(s * 1.85, 1.7, 0.1, 0.6, 3.4, 0.7, { ao: 0.3, b: 0.05 });
      K.box(s * 1.85, 0.25, 0.15, 0.8, 0.5, 0.9, { b: 0.04 });
      K.mat(SPIRIT, 'plain', TFX.rune); for (let i = 0; i < 4; i++) K.box(s * 1.85, 1.0 + i * 0.55, 0.46, 0.1, 0.3, 0.02, { b: 0 });
    }
    stone(K, st, 0.03); K.tube(archPts(3.7, 1.6, 1.4, 12).slice(2).map(([a, b]) => [a, b + 3.3, 0.1]), 0.28, 6);
    // steps inside the recess
    for (let i = 0; i < 6; i++) {
      const h = up ? (i + 1) * 0.22 : 0.04;
      K.mat(mul(st, 0.9 - i * 0.12), 'stone'); K.box(0, h / 2, -0.4 - i * 0.36, 3.0, h, 0.36, { b: 0.02 });
      K.mat(SPIRIT, 'plain', TFX.soft); K.box(0, h + 0.01, -0.26 - i * 0.36, 2.2, 0.01, 0.05, { b: 0 });
    }
    C.light(0, 2, 1.5, SPIRIT, 1.3, 7);
  });
  for (const s of [-1, 1]) C.A.circ(x + s * 1.85, z + 0.2, 0.45);
  // iron leaves that swing open once the seal lifts
  const leaves = [-1, 1].map((s) => ({ s, m: C.mover(x + s * 1.55, 0, z + 0.05, (K) => {
    K.mat(IRON, 'plain', TFX.gloss);
    for (let i = 0; i < 6; i++) { const u = -s * (0.1 + i * 0.28), h = 3.3 + (i / 5) * 1.0; K.rod([u, 0.05, 0], [u, h, 0], 0.035, 0.035, 5); K.lathe(u, h, 0, [[0.07, 0], [0, 0.2]], 5); }
    for (const y of [0.3, 1.5, 3.0]) K.box(-s * 0.78, y, 0, 1.55, 0.08, 0.08, { b: 0 });
    K.mat(GOLD, 'plain', TFX.gloss); K.torus(-s * 0.78, 0.9, 0, 0.3, 0.04, 14, 4);
  }) }));
  const seal = C.mover(x, 1.6, z + 0.16, (K) => {
    K.mat(0xc8b080, 'rope'); K.tube([[-1.55, 0.9, 0], [0, 0.5, 0], [1.55, 0.9, 0]], 0.06, 5);
    K.mat(0xf0e8d8, 'plain', TFX.flat); K.box(0, 0, 0.06, 0.46, 1.2, 0.02, { b: 0 });
    K.mat(0xd03050, 'plain', TFX.soft); K.torus(0, 0.25, 0.08, 0.13, 0.025, 12, 4);
    for (let i = 0; i < 4; i++) K.box(0, -0.02 - i * 0.13, 0.08, i % 2 ? 0.16 : 0.28, 0.05, 0.01, { b: 0 });
  });
  const S = C.add(sigil(1.5, SPIRIT, 0xe0ffff, 1)); S.position.set(x, 0.04, z + 1.6);
  const col = C.add(column(1.3, 1.1, 4.5, SPIRIT, 0.25)); col.position.set(x, 0, z - 1.0);
  let k = 0;
  C.ups.push((dt) => {
    const want = stairOpen() ? 1 : 0;
    k = C.snap ? want : damp(k, want, 2, dt);
    for (const { s, m } of leaves) m.rotation.y = -s * k * 1.4;
    seal.visible = k < 0.3;
    S.userData.u.uK.value = 0.15 + k * 0.85; S.userData.spin(dt * (0.2 + k));
    col.visible = k > 0.02; col.userData.k.value = k * 0.35;
  });
}

// ---------- furniture ----------
/** Tiered stand crowded with candles, along X, facing +Z. */
export function votive(C, w = 3, o = {}) {
  const K = C.cur, c = o.stone || 0x9a90a8, col = o.col || C.o.flame || WARM;
  for (let i = 0; i < 3; i++) {
    const h = 0.5 + i * 0.35, z = 0.4 - i * 0.4;
    stone(K, mul(c, 0.9 + i * 0.08), 0.03); K.box(0, h / 2, z, w, h, 0.4, { ao: 0.25, b: 0.03 });
    const n = Math.floor(w / (LOW ? 0.45 : 0.3));
    for (let k = 0; k < n; k++) candle(C, -w / 2 + (k + 0.5) * (w / n), h, z + C.r(-0.06, 0.06), C.r(0.1, 0.3), 0.045, { col, out: o.out && C.chance(o.out) });
  }
  C.halo(0, 1.3, 0.2, w * 0.7, col, 0.25, 1); C.light(0, 1.8, 0.8, col, o.power ?? 1.4, o.reach ?? 6.5);
}

/** Giant pillar candle with drips. */
export function bigCandle(C, h = 1.6, r = 0.22, o = {}) {
  const K = C.cur, col = o.col || C.o.flame || WARM;
  metal(K, o.metal || 0x7a6048); K.lathe(0, 0, 0, [[r * 1.9, 0], [r * 1.7, 0.12], [r * 0.8, 0.25], [r * 1.5, 0.4], [0, 0.4]], seg(10, 6));
  K.mat(o.wax || 0xf0e4d0, 'plain', TFX.flat); K.lathe(0, 0.4, 0, [[r, 0, 0.75], [r, h, 1.15], [r * 0.7, h - 0.04], [0, h - 0.08]], seg(10, 6));
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + h, l = 0.2 + ((i * 7) % 4) * 0.12; K.ball(Math.cos(a) * r, 0.4 + h - l, Math.sin(a) * r, 0.05, l, 0.05, 5, 4); }
  C.flame(0, 0.4 + h, 0, r * 0.75, col, 2.4);
  C.halo(0, 0.7 + h, 0, 1.8, col, 0.32, 1);
  if (o.power !== 0) C.light(0, 0.8 + h, 0, col, o.power ?? 1.5, o.reach ?? 7);
}

/** Hanging paper lantern. */
export function lantern(C, x, y, z, col = 0xffb060, s = 1) {
  C.at(x, y, z, 0, (K) => {
    K.mat(col, 'plain', TFX.paper); K.ball(0, 0, 0, 0.26 * s, 0.34 * s, 0.26 * s, seg(10, 6), 6);
    K.mat(0x3a2c34, 'wood'); for (const e of [-1, 1]) K.cyl(0, e * 0.33 * s - 0.04, 0, 0.14 * s, 0.14 * s, 0.08, 8);
    K.mat(0xc04858, 'cloth'); K.cyl(0, -0.7 * s, 0, 0.03, 0.02, 0.32 * s, 4);
    C.halo(0, 0, 0, 1.5 * s, col, 0.3, 1);
  });
}
/** A string of lanterns between two points. */
export function garland(C, a, b, n, col, drop = 0.8) {
  const P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * drop, a[2] + (b[2] - a[2]) * t];
  C.K.mat(0x4a3c48, 'rope'); C.K.tube(Array.from({ length: 13 }, (_, i) => P(i / 12)), 0.025, 4);
  for (let i = 0; i < n; i++) { const p = P((i + 0.5) / n); lantern(C, p[0], p[1] - 0.4, p[2], Array.isArray(col) ? col[i % col.length] : col); }
}

/** Wall bay of shelves packed with candles. */
export function candleWall(C, K, w, H, S) {
  const iw = w - 1.2, col = S.flame || WARM;
  K.mat(mul(S.wall, 0.35), 'stone'); K.face([[-iw / 2, 1.2, 0.03], [iw / 2, 1.2, 0.03], [iw / 2, 4.4, 0.03], [-iw / 2, 4.4, 0.03]], [0, 0, 1], 0.6);
  for (let j = 0; j < 4; j++) {
    const y = 1.3 + j * 0.8;
    K.mat(S.trim, 'stone'); K.box(0, y, 0.2, iw + 0.2, 0.1, 0.4, { b: 0.02 });
    const n = Math.floor(iw / (LOW ? 0.6 : 0.36));
    for (let i = 0; i < n; i++) candle(C, -iw / 2 + (i + 0.5) * (iw / n), y + 0.05, 0.22, C.r(0.12, 0.42), 0.05, { col });
  }
  C.light(0, 2.6, 1.3, col, 1.2, 6); C.halo(0, 2.7, 0.6, 2.6, col, 0.16, 1);
}

/** Wall bay hung with paper talismans. */
export function charmWall(C, K, w, H, S) {
  const iw = w - 1.4, col = S.flame || 0xa080ff;
  K.mat(mul(S.wall, 0.4), 'stone'); K.extrude(archPts(iw, H - 2.2, iw / 2.5, 8).map(([a, b]) => [a, b + 1.2]), 0, 0.03, { b: 0, back: false });
  for (let j = 0; j < 3; j++) {
    const y = 4.3 - j * 1.05;
    K.mat(0xc8b080, 'rope'); K.rod([-iw / 2, y, 0.2], [iw / 2, y, 0.2], 0.025, 0.025, 4);
    const n = Math.floor(iw / 0.42);
    for (let i = 0; i < n; i++) {
      const x = -iw / 2 + (i + 0.5) * (iw / n), l = C.r(0.5, 0.75);
      K.phase = C.R(); K.swayFn = (px, py) => Math.max(0, y - py) * 0.25;
      K.mat(0xe8e0d0, 'plain', TFX.flat); K.grid(1, 3, (u, v) => [x + (u - 0.5) * 0.2, y - v * l, 0.22], { two: true });
      K.mat(i % 4 ? 0xb03048 : col, 'plain', i % 4 ? 0 : TFX.rune); K.grid(1, 3, (u, v) => [x + (u - 0.5) * 0.05, y - 0.08 - v * (l - 0.16), 0.23], { two: true });
      K.swayFn = null; K.phase = 0;
    }
  }
  C.halo(0, 3, 0.6, 2.2, col, 0.14);
}

export function table(K, w, d, h = 0.8, col = 0x5a3a44) {
  K.mat(col, 'wood'); K.box(0, h, 0, w, 0.1, d, { b: 0.03 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 - 0.12), h / 2, b * (d / 2 - 0.12), 0.1, h, 0.1, { b: 0.01 });
}
export function book(K, x, y, z, ry = 0, cover = 0x6a3a6a) {
  K.push(x, y, z, ry);
  K.mat(cover, 'cloth'); K.box(0, 0.02, 0, 0.66, 0.04, 0.46, { b: 0 });
  K.mat(0xf4ecd8, 'plain', TFX.flat); for (const s of [-1, 1]) K.rbox(s * 0.15, 0.06, 0, 0.29, 0.03, 0.4, 0, 0, s * -0.08, { b: 0 });
  K.pop();
}

