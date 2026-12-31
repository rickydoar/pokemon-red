import { rustic, FX, CFX, mix, c, HP, TAU, LOW, cnt, COL, ASHLAR, BLOOMS, RAINBOW, hole, glass, wall, circlePts, curve, leaf, flower, brass, iron, enamel, stoneM, quadXY, block, arc, moulding, entry, stoop, cresting, finial, clump, ivyPatch, wisteria, topiaryPot, trough, plaque } from './bld-kit.js';
import { FxKit } from './bld-fx.js';

// Celadon Gym: a Victorian palm house of white iron and clear glass, filled with greenery.

const IRON = 0xf4f6ea, GREEN = 0x2f7a50, TINT = 0x90d8d0, LEAVES = [0x3aa040, 0x62bc40, 0x2a9050, 0x8ccc48];

/** Rainbow Badge: eight petals around a golden heart. */
function rainbowBadge(K, r, d = r * 0.25) {
  const cols = [0xff4a5a, 0xff9a3a, 0xffd83a, 0x8ad850, 0x40c890, 0x3aa8f0, 0x7a6ae8, 0xd05ad0];
  const petal = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU; return [r * 0.62 + Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.24 * (1 + Math.cos(a) * 0.25)]; });
  cols.forEach((col, i) => {
    K.push(0, 0, 0, 0, 0, (i / 8) * TAU + HP);
    K.mat(col, 'plain', FX.gloss); K.extrude(petal, -d * 0.6, d * 0.6, { b: d * 0.3 });
    K.mat(mix(col, 0xffffff, 0.45), 'plain', FX.gloss); K.extrude(petal.map(([x, y]) => [r * 0.66 + (x - r * 0.62) * 0.55, y * 0.45]), -d * 0.75, d * 0.75, { b: 0 });
    K.pop();
  });
  K.mat(0xfff0b0, 'plain', CFX.lamp); K.ball(0, 0, 0, r * 0.3, r * 0.3, d * 1.3, 14, 8);
  brass(K, COL.gold); K.torus(0, 0, 0, r * 0.32, r * 0.05, 20, 5);
}

function palm(K, x, y, z, h, lean = 0) {
  const top = [x + lean, y + h, z + lean * 0.4];
  K.mat(0x9a7a58, 'wood');
  K.tube(curve([[x, y, z], [x + lean * 0.2, y + h * 0.5, z], top], 6), (t) => (0.16 + h * 0.02) * (1 - t * 0.4), 7, { k: (t) => 0.8 + 0.3 * t });
  const n = cnt(11, 7), L = Math.min(2.5, 1.1 + h * 0.26);
  for (let i = 0; i < n; i++) leaf(K, top[0], top[1], top[2], (i / n) * TAU + K.R() * 0.4, L * K.rnd(0.85, 1.1), L * 0.42, [0.9, 0.5, 0.2][i % 3], 1.0, LEAVES[i % 4], 0);
  K.mat(0x6a8a3a, 'leaf'); K.ball(top[0], top[1] - 0.1, top[2], 0.3, 0.35, 0.3, 7, 5);
}
function fern(K, x, y, z, s = 1, col = 0x4aa84a) {
  const n = cnt(7, 5);
  for (let i = 0; i < n; i++) leaf(K, x, y, z, (i / n) * TAU + K.R(), s * K.rnd(0.8, 1.2), s * 0.38, 1.0, 0.8, col, 0);
}
function bed(K, x, y, z, r, flowers) {
  clump(K, x, y + r * 0.5, z, r, r * 0.75, r, K.pick(LEAVES), 9);
  clump(K, x + r * 0.6, y + r * 0.35, z + r * 0.3, r * 0.65, r * 0.55, r * 0.65, K.pick(LEAVES), 8);
  if (flowers) for (let i = 0; i < cnt(9, 4); i++) { const a = K.rnd(0, TAU), e = K.rnd(0, 1.3); flower(K, x + Math.cos(a) * Math.cos(e) * r, y + r * 0.5 + Math.sin(e) * r * 0.78, z + Math.sin(a) * Math.cos(e) * r, 0.15, K.pick(flowers), [Math.cos(a), Math.sin(e) + 0.4, Math.sin(a)]); }
}
/** Oversized bloom on a stem. */
function giantFlower(K, x, y, z, h, r, col) {
  K.mat(0x3a8a40); K.tube([[x, y, z], [x + 0.1, y + h * 0.5, z], [x, y + h, z + 0.1]], 0.06, 5);
  for (let i = 0; i < 3; i++) leaf(K, x, y + h * (0.2 + i * 0.15), z, i * 2.2, 0.9, 0.4, 0.6, 0.6, 0x4aa84a, 0);
  K.push(x, y + h, z + 0.1, K.rnd(-0.5, 0.5), 0.9);
  for (let i = 0; i < 8; i++) { K.push(0, 0, 0, (i / 8) * TAU); K.mat(i % 2 ? col : mix(col, 0xffffff, 0.25), 'plain', CFX.enamel); K.ball(r * 0.6, 0, 0, r * 0.5, r * 0.1, r * 0.28, 8, 4); K.pop(); }
  K.mat(0xffc830, 'plain', CFX.enamel); K.ball(0, 0.05, 0, r * 0.32, r * 0.2, r * 0.32, 10, 6);
  K.pop();
}

export function gym(C, b) {
  const { K } = C, E = b.d / 2, G = new FxKit(C);
  const B0 = 0.9, H = 4.4; // dwarf wall and eave
  const ir = () => enamel(K, IRON);
  const pane = (stain) => (stain ? G.set(stain, 0.8, G.R(), 1, 0) : G.set(TINT, 0.1, G.R(), 0, 0));

  // plan: wings run along X, the crossing sits at the centre, the transept reaches the front
  const WX = b.w / 2 - 0.5, WZ = 3.6, zc = -1.0, CR = 4.3, TW = 2.7, TZ = E - 0.7;

  /** Glazed wall bay run in the current frame, from x0 to x1. */
  const glazeWall = (x0, x1, y0, y1, o = {}) => {
    const n = Math.max(1, Math.round((x1 - x0) / 1.4)), st = (x1 - x0) / n, rise = Math.min(st / 2, 0.6), spring = y1 - rise;
    stoneM(K, ASHLAR[1]); K.box((x0 + x1) / 2, (y0 - 0.6) / 2, 0, x1 - x0, y0 + 0.6, 0.4, { b: 0.03, ao: 0.25 });
    stoneM(K, COL.ivory); K.box((x0 + x1) / 2, y0, 0, x1 - x0 + 0.1, 0.14, 0.52, { b: 0.03 });
    enamel(K, GREEN); for (let i = 0; i < n; i++) block(K, x0 + (i + 0.5) * st, y0 * 0.5, st - 0.4, y0 * 0.5, 0.03, 0.2);
    ir();
    K.box((x0 + x1) / 2, y1, 0, x1 - x0 + 0.1, 0.24, 0.26, { b: 0.03 });
    K.box((x0 + x1) / 2, spring, 0, x1 - x0, 0.08, 0.1, { b: 0 });
    K.box((x0 + x1) / 2, (y0 + spring) / 2, 0, x1 - x0, 0.06, 0.08, { b: 0 });
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * st, big = i % 2 === 0 || i === n;
      K.box(x, (y0 + y1) / 2, 0, big ? 0.16 : 0.08, y1 - y0, big ? 0.18 : 0.1, { b: 0, skip: 'yY' });
      if (i === n) break;
      const cx = x + st / 2;
      K.tube(arc(cx, spring, st / 2, rise, 8).map(([a, q]) => [a, q, 0]), 0.035, 4);
      G.here(() => {
        const m = (y0 + spring) / 2;
        pane(); quadXY(G, x, y0, x + st, m); pane(); quadXY(G, x, m, x + st, spring);
        pane(o.stain === false ? 0 : RAINBOW[(i + (o.k || 0)) % 7]); G.face(arc(cx, spring, st / 2, rise, 8).map(([a, q]) => [a, q, 0]), [0, 0, 1]);
        pane(); const A = arc(cx, spring, st / 2, rise, 8);
        for (let k = 0; k < 8; k++) G.face([[...A[k], 0], [...A[k + 1], 0], [A[k + 1][0], y1, 0], [A[k][0], y1, 0]], [0, 0, 1]);
      });
    }
    // lace frieze under the eave
    if (!LOW) { const m = Math.round((x1 - x0) / 0.4); for (let i = 0; i < m; i++) { const x = x0 + ((i + 0.5) * (x1 - x0)) / m; for (const f of [1, -1]) K.face([[x - 0.18, y1 - 0.1, 0.16], [x + 0.18, y1 - 0.1, 0.16], [x, y1 - 0.38, 0.16]], [0, 0, f]); } }
  };

  /** Barrel vault along local X from x0 to x1, half span r, centred on z=0 at height y. */
  const vault = (x0, x1, y, r, rise, o = {}) => {
    const prof = (t) => { const a = t * Math.PI, q = Math.cos(a); return [q * r, y + Math.pow(Math.sin(a), 0.8) * rise]; };
    const n = Math.max(1, Math.round((x1 - x0) / 1.3)), m = 10;
    ir();
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; K.tube(Array.from({ length: 15 }, (_, k) => { const [z, yy] = prof(k / 14); return [x, yy, z]; }), i % 2 ? 0.05 : 0.09, 5); }
    for (let k = 1; k < m; k++) { const [z, yy] = prof(k / m); K.tube([[x0, yy, z], [x1, yy, z]], k === m / 2 ? 0.1 : 0.04, 4); }
    G.here(() => {
      for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
        const xa = x0 + ((x1 - x0) * i) / n, xb = xa + (x1 - x0) / n, [za, ya] = prof(k / m), [zb, yb] = prof((k + 1) / m);
        pane(o.stain && (k === 4 || k === 5) && i % 2 === 0 ? RAINBOW[(i / 2) % 7] : 0);
        G.face([[xa, ya, za], [xb, ya, za], [xb, yb, zb], [xa, yb, zb]], [0, (ya + yb) / 2 - y + 0.3, (za + zb) / 2]);
      }
    });
    cresting(K, [x0, y + rise + 0.05, 0], [x1, y + rise + 0.05, 0], 0.4, IRON);
    return prof;
  };
  /** Glazed end of a vault in the XY plane. */
  const lunette = (y, r, rise, o = {}) => {
    const P = (t, e = 1) => { const a = t * Math.PI; return [Math.cos(a) * r * e, y + Math.pow(Math.sin(a), 0.8) * rise * e]; };
    const n = 12; ir();
    K.tube(Array.from({ length: 17 }, (_, k) => [...P(k / 16), 0]), 0.12, 6);
    for (let i = 1; i < n; i++) K.tube([[0, y, 0], [...P(i / n), 0]], 0.04, 4);
    for (const e of [0.4, 0.72]) K.tube(Array.from({ length: 13 }, (_, k) => [...P(k / 12, e), 0]), 0.04, 4);
    G.here(() => {
      const rings = [0, 0.4, 0.72, 1];
      for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) {
        pane(o.stain ? o.stain(i, j) : 0);
        const a = P(i / n, rings[j]), bb = P((i + 1) / n, rings[j]), cc = P((i + 1) / n, rings[j + 1]), d = P(i / n, rings[j + 1]);
        G.face(j ? [[...a, 0], [...bb, 0], [...cc, 0], [...d, 0]] : [[0, y, 0], [...cc, 0], [...d, 0]], [0, 0, 1]);
      }
    });
  };

  // floor
  K.mat(0xd8c8a8, 'stone'); K.box(0, -0.2, zc, WX * 2, 0.6, WZ * 2, { b: 0 }); K.box(0, -0.2, zc, CR * 2, 0.6, CR * 2, { b: 0 }); K.box(0, -0.2, (zc + TZ) / 2, TW * 2, 0.6, TZ - zc, { b: 0 });
  const FL = 0.1;
  K.mat(0x5a9a48, 'leaf'); for (const s of [-1, 1]) K.face([[s * 1.6, FL + 0.02, zc - WZ], [s * WX, FL + 0.02, zc - WZ], [s * WX, FL + 0.02, zc + WZ], [s * 1.6, FL + 0.02, zc + WZ]], [0, 1, 0]);

  // wings
  K.push(0, 0, zc);
  for (const s of [-1, 1]) {
    const a = s > 0 ? CR : -WX, e = s > 0 ? WX : -CR;
    K.push(0, 0, WZ); glazeWall(a, e, B0, H, { k: s > 0 ? 0 : 3 }); K.pop();
    K.push(0, 0, -WZ, Math.PI); glazeWall(-e, -a, B0, H, { k: 2 }); K.pop();
    K.push(s * WX, 0, 0, s * HP); glazeWall(-WZ, WZ, B0, H, { k: 4 }); lunette(H, WZ, 2.8, { stain: (i, j) => (j === 2 ? RAINBOW[i % 7] : 0) }); finial(K, 0, H + 2.85, 0, 0.8); K.pop();
    vault(s > 0 ? CR - 1.2 : -WX, s > 0 ? WX : -CR + 1.2, H, WZ, 2.8, { stain: true });
    for (const q of [-1, 1]) pier(K, s * WX, q * WZ, H);
  }
  // crossing walls
  K.push(0, 0, -CR, Math.PI); glazeWall(-CR, CR, B0, H, { k: 1 }); K.pop();
  K.push(0, 0, CR); glazeWall(-CR, -TW, B0, H, { k: 5 }); glazeWall(TW, CR, B0, H, { k: 6 }); K.pop();
  for (const s of [-1, 1]) { K.push(s * CR, 0, 0, s * HP); glazeWall(-CR, -WZ, B0, H, { stain: false }); glazeWall(WZ, CR, B0, H, { stain: false }); K.pop(); for (const q of [-1, 1]) pier(K, s * CR, q * CR, H + 0.4); }

  // square-to-round transition roof over the crossing
  const DY = H + 2.6, DR = 4.1, N = 16;
  const sq = (a) => { const ca = Math.cos(a), sa = Math.sin(a), m = Math.max(Math.abs(ca), Math.abs(sa)); return [(ca / m) * CR, (sa / m) * CR]; };
  const tr = (a, t) => { const [x, z] = sq(a), ca = Math.cos(a) * DR, sa = Math.sin(a) * DR, e = t * t * (3 - 2 * t); return [x + (ca - x) * e, H + (DY - H) * (t * 0.6 + 0.4 * Math.sin(t * HP)), z + (sa - z) * e]; };
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU;
    ir(); K.tube([0, 0.25, 0.5, 0.75, 1].map((t) => tr(a0, t)), 0.08, 5);
    G.here(() => { for (let k = 0; k < 4; k++) { pane(); const p = [tr(a0, k / 4), tr(a1, k / 4), tr(a1, (k + 1) / 4), tr(a0, (k + 1) / 4)]; G.face(p, [Math.cos(a0 + 0.2), 1, Math.sin(a0 + 0.2)]); } });
  }
  ir(); K.tube(Array.from({ length: N + 1 }, (_, i) => tr((i / N) * TAU, 0.5)), 0.06, 4);

  // drum
  const DH = 1.8;
  ir(); c.hring(K, 0, DY, 0, DR, 0.16, 32, 6); c.hring(K, 0, DY + DH, 0, DR + 0.05, 0.16, 32, 6);
  enamel(K, GREEN); K.lathe(0, DY - 0.35, 0, [[DR - 0.05, 0], [DR + 0.12, 0.1], [DR + 0.12, 0.3]], 32);
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU, P = (a, y) => [Math.cos(a) * DR, y, Math.sin(a) * DR];
    ir(); K.tube([P(a0, DY), P(a0, DY + DH)], 0.08, 5);
    G.here(() => { const n = [Math.cos(a0 + 0.2), 0, Math.sin(a0 + 0.2)]; pane(); G.face([P(a0, DY), P(a1, DY), P(a1, DY + 1.2), P(a0, DY + 1.2)], n); pane(i % 2 ? 0 : RAINBOW[(i / 2) % 7]); G.face([P(a0, DY + 1.2), P(a1, DY + 1.2), P(a1, DY + DH), P(a0, DY + DH)], n); });
    if (i % 2 === 0) finial(K, Math.cos(a0) * (DR + 0.15), DY + DH + 0.1, Math.sin(a0) * (DR + 0.15), 0.5);
  }
  ir(); c.hring(K, 0, DY + 1.2, 0, DR, 0.05, 32, 4);

  // dome: a slightly pointed, bellied Victorian profile
  const Y0 = DY + DH, DHt = 4.6, ROWS = 7;
  const dp = (t) => { const a = t * 1.38; return [DR * Math.cos(a) * (1 + 0.07 * Math.sin(t * Math.PI)), Y0 + (DHt * Math.sin(a)) / Math.sin(1.38)]; };
  const DP = (a, t) => { const [r, y] = dp(t); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU;
    ir(); K.tube(Array.from({ length: 11 }, (_, k) => DP(a0, k / 10)), 0.09, 5);
    G.here(() => {
      for (let k = 0; k < ROWS; k++) {
        const t0 = k / ROWS, t1 = (k + 1) / ROWS;
        // a crown of rainbow glass around the lantern
        const stain = k === ROWS - 1 || (k === ROWS - 2 && i % 2) ? RAINBOW[i % 7] : 0;
        pane(stain);
        const ids = [DP(a0, t0), DP(a1, t0), DP(a1, t1), DP(a0, t1)].map((p, j) => { const a = j === 0 || j === 3 ? a0 : a1, t = (j < 2 ? t0 : t1) * 1.38; return G.v(p[0], p[1], p[2], Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t)); });
        G.quad(...ids);
      }
    });
  }
  ir(); for (const k of [2, 4, 5, 6, 7]) { const [r, y] = dp(k / ROWS); c.hring(K, 0, y, 0, r, k === ROWS ? 0.12 : 0.045, 32, 4); }
  // lantern
  const [lr, ly] = dp(1);
  enamel(K, GREEN); K.lathe(0, ly - 0.1, 0, [[lr + 0.1, 0], [lr + 0.25, 0.15], [lr, 0.3]], 16);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ir(); K.cyl(Math.cos(a) * lr * 0.9, ly + 0.2, Math.sin(a) * lr * 0.9, 0.05, 0.05, 1.0, 5, { top: false }); }
  K.mat(0xffe0a0, 'plain', CFX.lamp); K.cyl(0, ly + 0.2, 0, lr * 0.7, lr * 0.7, 1.0, 12, { top: false });
  c.dome(K, 0, ly + 1.25, 0, lr + 0.1, 1.0, { col: COL.glaze, seg: 16, point: 0.5, onion: 0.15, base: IRON });
  brass(K); K.lathe(0, ly + 2.1, 0, [[0.2, 0], [0.08, 0.3], [0.18, 0.45], [0.06, 0.6], [0.05, 1.1]], 8);
  C.spin(0, ly + 4.4, 0, [0, 1, 0], 0.8, (S) => rainbowBadge(S, 1.35), -1);

  // ---------- the garden inside ----------
  const g0 = K.n;
  // central fountain ringed by palms
  stoneM(K, COL.ivory); K.lathe(0, FL, -0.3, [[1.7, 0], [1.75, 0.5], [1.85, 0.6], [1.6, 0.6], [1.55, 0.4]], 20);
  c.pool(K, circlePts(1.6, 20).map(([x, z]) => [x, z - 0.3]), FL + 0.48);
  stoneM(K, COL.ivory); K.lathe(0, FL + 0.4, -0.3, [[0.3, 0], [0.18, 0.8], [0.8, 1.2], [0.85, 1.35], [0.2, 1.3], [0.12, 2.0], [0.4, 2.2], [0, 2.5]], 12);
  c.pool(K, circlePts(0.75, 12).map(([x, z]) => [x, z - 0.3]), FL + 1.74);
  palm(K, -2.0, FL, -1.2, 9.8, 0.7); palm(K, 2.1, FL, -0.8, 9.0, -0.8); palm(K, 0.3, FL, -2.4, 10.8, -0.2);
  palm(K, -2.6, FL, 1.6, 7.4, 0.9); palm(K, 2.6, FL, 1.7, 7.0, -0.9);
  canopy(K, 1.5, FL, -2.3, 7.6, 1.5, 0x4aa848, [0xff6aa0, 0xffa0c8]);
  canopy(K, -1.6, FL, -2.3, 6.4, 1.4, 0x3a9a48, [0xffd83a, 0xff9a3a]);
  canopy(K, 0, FL, -3.0, 4.5, 1.3, 0x2f8a50, [0xffffff, 0xc080ff]);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3; if (Math.sin(a) > 0.75) continue; bed(K, Math.cos(a) * 2.9, FL, Math.sin(a) * 2.8, K.rnd(0.7, 1.0), [RAINBOW[i % 7], 0xffffff]); }
  // hanging baskets and vines under the dome
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.4, x = Math.cos(a) * 3.3, z = Math.sin(a) * 3.3, y = DY - 0.6 - (i % 2) * 0.8;
    ir(); K.tube([[x, DY + 0.6, z], [x, y, z]], 0.02, 3);
    bed(K, x, y - 0.4, z, 0.45, [RAINBOW[i % 7], RAINBOW[(i + 3) % 7]]);
    K.push(x, 0, z, Math.atan2(x, z)); for (let k = 0; k < 3; k++) wisteria(K, (k - 1) * 0.25, y - 0.2, 0.1, K.rnd(0.7, 1.3), i % 2 ? 0xc090ff : 0xff90c0); K.pop();
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    const m = cnt(9, 5);
    K.mat(0x3a6a30); K.tube(Array.from({ length: 7 }, (_, k) => { const [r, y] = dp((k / 6) * 0.6); return [Math.cos(a + k * 0.06) * (r - 0.35), y - 0.3, Math.sin(a + k * 0.06) * (r - 0.35)]; }), 0.05, 4);
    for (let k = 0; k < m; k++) {
      const t = (k / m) * 0.6, [r, y] = dp(t), q = a + t * 0.6 + K.rnd(-0.08, 0.08), s = 0.5 - t * 0.45, px = Math.cos(q) * (r - 0.55), pz = Math.sin(q) * (r - 0.55);
      clump(K, px, y - 0.4, pz, s, s * 0.8, s, LEAVES[(i + k) % 4], 5);
      if (k % 2) flower(K, px + Math.cos(q) * s * 0.9, y - 0.3, pz + Math.sin(q) * s * 0.9, 0.2, RAINBOW[i], [Math.cos(q), 0.5, Math.sin(q)]);
    }
  }
  // wings planting
  for (const s of [-1, 1]) {
    palm(K, s * 6.5, FL, -0.2, 4.8, -s * 0.4);
    canopy(K, s * 5.6, FL, -1.5, 5.4, 1.3, 0x48a848, s < 0 ? [0xff8ab8, 0xffffff] : [0xffb040, 0xff6a50]);
    canopy(K, s * 7.1, FL, -1.7, 4.0, 0.8, 0x2f8a50, null);
    canopy(K, s * 5.2, FL, 0.9, 4.0, 0.9, 0x6ab848, [0xc080ff, 0xffffff]);
    for (let i = 0; i < 4; i++) bed(K, s * (4.9 + i * 0.7), FL, 1.4 - (i % 2) * 2.6, 0.95, [RAINBOW[(i * 2 + (s > 0 ? 1 : 0)) % 7]]);
    giantFlower(K, s * 7.2, FL, 2.0, 3.2, 0.8, s < 0 ? 0xff5a8a : 0xffa030);
    giantFlower(K, s * 5.6, FL, 2.5, 2.4, 0.65, s < 0 ? 0xa070ff : 0xff4a5a);
    giantFlower(K, s * 6.5, FL, 2.6, 1.9, 0.5, s < 0 ? 0xffd83a : 0x6a9aff);
    for (let i = 0; i < 5; i++) { bed(K, s * (4.7 + i * 0.7), FL, 2.6 - (i % 2) * 0.3, 0.6, [RAINBOW[(i + (s > 0 ? 3 : 0)) % 7], 0xffffff]); bed(K, s * (4.7 + i * 0.7), FL, -2.8, 0.6, [RAINBOW[(i + 5) % 7]]); }
    for (let i = 0; i < 3; i++) fern(K, s * 7.3, FL + 0.3, -1.8 + i * 1.8, 1.0);
    fern(K, s * 6.3, FL + 0.2, 0.8, 1.6, 0x3a9a60);
  }
  // lift the planting so it reads through the glass
  for (let i = g0 * 3; i < K.n * 3; i++) K.C[i] *= 1.25;
  K.pop();

  // ---------- entrance transept ----------
  const z0 = zc + CR;
  for (const s of [-1, 1]) { K.push(s * TW, 0, (z0 + TZ) / 2, s * HP); glazeWall(-(TZ - z0) / 2, (TZ - z0) / 2, B0, H, { k: 2 }); K.pop(); }
  K.push(0, 0, 0, -HP); vault(zc + 2.5, TZ, H, TW, 2.6, { stain: true }); K.pop();
  K.push(0, 0, TZ);
  const D = hole(0, 1.85, 2.8, 3.5);
  // stone portal
  rustic(K, -TW, TW, 0, H, [D], ASHLAR[0], 0.55);
  K.face([[-TW, 0, -0.3], [D.x0, 0, -0.3], [D.x0, H, -0.3], [-TW, H, -0.3]], [0, 0, -1]); K.face([[D.x1, 0, -0.3], [TW, 0, -0.3], [TW, H, -0.3], [D.x1, H, -0.3]], [0, 0, -1]);
  K.face([[D.x0, D.y1, -0.3], [D.x1, D.y1, -0.3], [D.x1, H, -0.3], [D.x0, H, -0.3]], [0, 0, -1]);
  entry(K, D, { col: GREEN, bar: IRON, rise: 1.2, d: 0.3, fw: 0.26, key: false, wall: ASHLAR[0], pull: true });
  for (const s of [-1, 1]) {
    pier(K, s * TW, 0, H + 0.3);
    ir(); K.cyl(s * 2.05, 0, 0.3, 0.13, 0.11, H, 10); K.lathe(s * 2.05, 0, 0.3, [[0.24, 0], [0.24, 0.3], [0.14, 0.5]], 10); K.lathe(s * 2.05, H - 0.4, 0.3, [[0.12, 0], [0.26, 0.3], [0.26, 0.4]], 10);
    for (let k = 0; k < cnt(9, 5); k++) { const a = k * 1.3; clump(K, s * 2.05 + Math.cos(a) * 0.16, 0.6 + k * (3.2 / cnt(9, 5)), 0.3 + Math.sin(a) * 0.16, 0.16, 0.16, 0.16, LEAVES[k % 4], 4); flower(K, s * 2.05 + Math.cos(a) * 0.3, 0.65 + k * (3.2 / cnt(9, 5)), 0.3 + Math.sin(a) * 0.3 + 0.1, 0.12, RAINBOW[k % 7], [Math.cos(a), 0.3, Math.sin(a) + 0.6]); }
  }
  ir(); K.box(0, H + 0.05, 0.1, TW * 2 + 0.6, 0.3, 0.7, { b: 0.05 });
  // rainbow arch over the portal
  const ry = H + 0.2, R1 = 3.3;
  lunette(ry, TW, 2.4, { stain: (i, j) => (j === 1 ? RAINBOW[Math.floor((i / 12) * 7)] : 0) });
  for (let k = 0; k < 6; k++) {
    const col = RAINBOW[[0, 1, 2, 3, 4, 6][k]], rr = R1 - k * 0.17;
    K.mat(col, 'plain', CFX.enamel);
    moulding(K, arc(0, ry, rr - 0.17, (rr - 0.17) * 0.95, 24), 0.17, 0.3 - k * 0.02, 0.1);
    K.grid(1, 24, (u, v) => { const a = v * Math.PI, q = rr - 0.17 + u * 0.17; return [Math.cos(a) * q, ry + Math.sin(a) * q * 0.95, 0.1]; }, { n: () => [0, 0, -1] });
  }
  ir(); K.tube(arc(0, ry, R1 + 0.05, R1 * 0.95 + 0.05, 24).map(([x, y]) => [x, y, 0.25]), 0.08, 6);
  for (const s of [-1, 1]) { // clouds at the rainbow's feet
    K.mat(0xffffff, 'plain', CFX.enamel);
    for (const [dx, dy, r] of [[0, 0, 0.5], [-0.45, -0.1, 0.36], [0.45, -0.1, 0.38], [0.15, 0.3, 0.34]]) K.ball(s * 2.85 + dx, ry + 0.15 + dy, 0.35, r, r * 0.85, r * 0.7, 10, 7, { ao: 0.1 });
  }
  ir(); c.disc(K, 0, ry + 1.25, 0.05, 0.95, 0.15, 28, 0.04);
  K.push(0, ry + 1.25, 0.3); rainbowBadge(K, 0.85, 0.16); K.pop();
  finial(K, 0, ry + R1 * 0.95 + 0.05, 0.25, 0.9);
  // name board
  enamel(K, GREEN); K.box(0, H - 0.05, 0.5, 4.6, 0.9, 0.2, { b: 0.05 });
  plaque(C, 'CELADON GYM', 0, H - 0.05, 0.6, 4.3, 0.72, { bg: '#2a7a4a', fg: '#ffffff', edge: null, style: 'round', track: 0.04, size: 0.82, frame: 0xffffff, r: 0.2, f: 0.08, shadow: 'rgba(0,50,20,0.5)' });
  RAINBOW.forEach((col, i) => { enamel(K, col); K.box(-1.95 + i * 0.65, H - 0.56, 0.55, 0.65, 0.1, 0.14, { b: 0 }); });
  K.pop();
  stoop(K, TZ - 0.3, E, 3.4, { mat: GREEN, edge: COL.gold, out: 0.5 });

  // outside planting in the corners of the footprint
  for (const s of [-1, 1]) {
    trough(K, s * 6.4, 0, zc + WZ + 0.75, 4.0, 0.8, { flowers: RAINBOW, h: 0.45 });
    trough(K, s * 6.6, 0, zc + WZ + 1.9, 3.4, 0.8, { flowers: s < 0 ? BLOOMS.rose : BLOOMS.lilac, h: 0.3, tall: 0.9 });
    topiaryPot(K, s * 3.55, 0, E - 0.55, 1.1, { kind: 'double', col: GREEN, flowers: BLOOMS.gold });
    c.flagPole(C, s * WX, H + 1.3, zc + WZ, 2.6, 1.8, 1.0, RAINBOW.slice(0, 6), { r: 0.05 });
    K.push(s * 6.4, 0, zc + WZ + 0.22); ivyPatch(K, s * 1.6, 0, 3.2, 0.6, { flowers: BLOOMS.rose, nf: 0.15 }); K.pop();
  }
  G.finish('glass');
  return 12;
}

/** Broad tropical tree. */
function canopy(K, x, y, z, h, r, col, flowers) {
  K.mat(0x7a5a40, 'wood'); K.tube([[x, y, z], [x + 0.15, y + h * 0.4, z], [x, y + h - r * 0.6, z]], (t) => 0.2 * (1 - t * 0.5), 6);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, d = i ? r * 0.75 : 0, s = i ? r * 0.62 : r * 0.85, px = x + Math.cos(a) * d, py = y + h - r * 0.5 + (i ? ((i % 3) - 1.3) * r * 0.45 : r * 0.2), pz = z + Math.sin(a) * d;
    clump(K, px, py, pz, s, s * 0.85, s, mix(col, 0x9ad050, i % 3 === 0 ? 0.3 : 0), 10);
    if (flowers) for (let k = 0; k < cnt(5, 2); k++) { const q = K.rnd(0, TAU), e = K.rnd(-0.4, 1.1); flower(K, px + Math.cos(q) * Math.cos(e) * s, py + Math.sin(e) * s * 0.85, pz + Math.sin(q) * Math.cos(e) * s, 0.17, K.pick(flowers), [Math.cos(q), Math.sin(e) + 0.3, Math.sin(q)]); }
  }
}

function pier(K, x, z, h) {
  stoneM(K, ASHLAR[1]); K.box(x, 0.4, z, 0.7, 1.6, 0.7, { b: 0.04, ao: 0.2 });
  stoneM(K, COL.ivory); K.box(x, (h + 1.2) / 2, z, 0.46, h - 1.2, 0.46, { b: 0.04 });
  K.box(x, 1.25, z, 0.8, 0.14, 0.8, { b: 0.03 }); K.box(x, h, z, 0.66, 0.24, 0.66, { b: 0.04 });
  enamel(K, GREEN); K.lathe(x, h + 0.12, z, [[0.3, 0], [0.12, 0.3], [0.1, 0.5]], 8);
  brass(K); K.ball(x, h + 0.75, z, 0.2, 0.2, 0.2, 10, 7); K.cyl(x, h + 0.9, z, 0.05, 0, 0.5, 6);
}
