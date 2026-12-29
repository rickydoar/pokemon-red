import { clamp, lerp, smooth } from '../../../../core.js';
import { FX, chamferRect, sag, curve } from '../../../town/kit.js';
import { coneRoof, bush, lantern } from '../../../town/parts.js';
import { barrel, crate, bench, flag } from '../../../town/props.js';
import { C, BLOOM, TAU, HP, QK, spline, lamp, bannerPole, pennants, urn, globe, finial, balustrade, drop } from './common.js';
import { footbridge } from './canals.js';

const CX = 292, CZ = -210, D = Math.PI / 180;
const pol = (a, r) => [CX + Math.cos(a * D) * r, CZ + Math.sin(a * D) * r];

/** Annular band around the city center. */
function band(K, a0, a1, r0, r1, y, { n, k = 1, down = false } = {}) {
  n ||= Math.max(2, Math.ceil(Math.abs(a1 - a0) * D * r1 / 1.2));
  const Y = typeof y === 'function' ? y : () => y;
  K.grid(n, 1, (u, v) => { const a = lerp(a0, a1, u), r = lerp(r0, r1, v), [x, z] = pol(a, r); return [x, Y(a, r), z, k]; }, { su: Math.abs(a1 - a0) * D * r1, sv: r1 - r0, flip: down });
}
/** Vertical wall on an arc; out = +1 faces outward. */
function wall(K, a0, a1, r, y0, y1, out = 1, k0 = 0.75) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * D * r / 1.2));
  K.grid(n, 1, (u, v) => { const [x, z] = pol(lerp(a0, a1, u), r); return [x, lerp(y0, y1, v), z, lerp(k0, 1, v)]; }, { flip: out > 0, su: Math.abs(a1 - a0) * D * r, sv: y1 - y0 });
}
/** Solid arc block. */
function arcBlock(K, a0, a1, r0, r1, y0, y1) {
  band(K, a0, a1, r0, r1, y1); wall(K, a0, a1, r1, y0, y1, 1); wall(K, a0, a1, r0, y0, y1, -1);
  for (const [a, sg] of [[a0, -1], [a1, 1]]) {
    const [x0, z0] = pol(a, r0), [x1, z1] = pol(a, r1), t = a * D;
    K.face([[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], [-Math.sin(t) * sg, 0, Math.cos(t) * sg], 0.9);
  }
}
const arcS = (a0, a1, r) => { const L = Math.abs(a1 - a0) * D * r, n = Math.max(2, Math.ceil(L / 1.5)); return Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n), t = a * D, [x, z] = pol(a, r); return { x, z, tx: -Math.sin(t), tz: Math.cos(t), s: (L * i) / n }; }); };

/** Open gazebo with a blue dome. */
export function gazebo(K, r = 2.6, h = 3.2, colr = C.blue) {
  K.mat(C.stone, 'masonry'); K.lathe(0, -2.5, 0, [[r + 0.5, 0, 0.7], [r + 0.5, 2.9]], 8, { a0: Math.PI / 8 });
  K.mat(C.marble, 'stone'); K.lathe(0, 0.4, 0, [[r + 0.6, 0], [r + 0.6, 0.14], [0, 0.14]], 8, { a0: Math.PI / 8 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8, x = Math.cos(a) * r, z = Math.sin(a) * r;
    K.mat(C.marble, 'plain'); K.lathe(x, 0.54, z, [[0.22, 0], [0.2, 0.2], [0.14, 0.3], [0.12, h - 0.3], [0.2, h - 0.15], [0.22, h]], 8);
    if (i !== 1 && i !== 5) {
      const b = a + TAU / 8, x2 = Math.cos(b) * r, z2 = Math.sin(b) * r;
      K.beam([x, 1.35, z], [x2, 1.35, z2], 0.16, 0.1, { b: 0.02 });
      for (let k = 1; k < 5; k++) K.cyl(lerp(x, x2, k / 5), 0.54, lerp(z, z2, k / 5), 0.05, 0.05, 0.8, 5, { top: false });
    }
  }
  const top = 0.54 + h;
  K.mat(C.marble, 'stone'); K.lathe(0, top, 0, [[r - 0.2, 0, 0.7], [r + 0.3, 0], [r + 0.35, 0.4], [r + 0.2, 0.45]], 8, { a0: Math.PI / 8 });
  K.mat(C.gold, 'plain', FX.gloss); K.lathe(0, top + 0.15, 0, [[r + 0.34, 0], [r + 0.36, 0.1]], 8, { a0: Math.PI / 8 });
  coneRoof(K, 0, top + 0.5, 0, r + 0.9, 2.8, { seg: 8, flat: true, a0: Math.PI / 8, col: colr, alt: 0x4a9ad8, flare: 0.6, tw: 0.6, step: 0.45, under: C.cream || 0xe8d8b8 });
  lantern(K, 0, top - 0.6, 0, 1.4);
  K.mat(C.navy); K.rod([0, top - 0.3, 0], [0, top + 0.5, 0], 0.02, 0.02, 4);
}

/** Slim beacon tower on the far bank. */
function tower(X, Cc, x, z, ry) {
  const { K, W } = Cc, y = X.h(x, z);
  K.push(x, y, z, ry);
  K.mat(C.stone, 'masonry'); K.lathe(0, -3, 0, [[3.4, 0, 0.7], [3.2, 4.2], [3.4, 4.3], [3.4, 4.6], [0, 4.6]], 20);
  K.mat(C.white, 'plaster'); K.lathe(0, 1.6, 0, [[2.4, 0, 0.85], [2.1, 4], [1.8, 9], [1.75, 11, 0.85]], 20);
  K.mat(C.blue, 'plaster'); for (const [a, b] of [[3.2, 4.6], [7.4, 8.8]]) { const r = (h) => lerp(2.4, 1.8, h / 9) + 0.03; K.lathe(0, 1.6, 0, [[r(a), a], [r(b), b]], 20); }
  K.mat(C.navy, 'plain', FX.gloss); for (let i = 0; i < 4; i++) { K.push(0, 7.6, 0, i * HP + 0.4); K.box(0, 0, 2.0, 0.5, 1.1, 0.15, { b: 0.03 }); K.pop(); }
  K.mat(C.woodDark, 'planks'); K.box(0, 2.7, 2.35, 1.1, 2.2, 0.3, { b: 0.05 });
  K.mat(C.marble, 'stone'); K.lathe(0, 12.2, 0, [[1.75, 0, 0.7], [2.6, 0.5], [2.6, 0.8], [0, 0.8]], 20);
  K.mat(C.navy, 'plain', FX.gloss);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; K.cyl(Math.cos(a) * 2.45, 13, Math.sin(a) * 2.45, 0.04, 0.04, 0.9, 4, { top: false }); }
  K.push(0, 13.9, 0, 0, HP); K.torus(0, 0, 0, 2.45, 0.05, 32, 4); K.pop();
  K.mat(0xc88a40, 'plain', FX.glow); K.cyl(0, 13, 0, 1.1, 1.1, 2, 12, { top: false });
  K.mat(C.navy); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.cyl(Math.cos(a) * 1.15, 13, Math.sin(a) * 1.15, 0.06, 0.06, 2, 4, { top: false }); }
  coneRoof(K, 0, 15.1, 0, 1.8, 2.6, { col: C.blue, alt: 0x4a9ad8, flare: 0.5, tw: 0.6, step: 0.5 });
  K.mat(C.navy); K.rod([0, 18, 0], [0, 20.5, 0], 0.05, 0.04, 5);
  K.pop();
  W.push(x, y + 20, z, -0.64); flag(W, 2.6, 1.0, C.pink, { pennant: true, amp: 0.6 }); W.pop();
  X.take(x, z, 6);
}

function piling(K, x, z, y0, y1, r = 0.15) {
  K.mat(K.vary(0x8a6040, 0.08), 'wood'); K.lathe(x, 0, z, [[r, y0, 0.5], [r, -0.7, 0.6], [r, -0.4, 0.95], [r * 0.95, y1, 1.05], [0, y1 + 0.03]], 8);
}

/** Wooden pier running along +Z from (x,z). */
function pier(X, Cc, x, z, ry, len, y, hw = 1.3) {
  const { K } = Cc;
  K.push(x, 0, z, ry);
  const n = Math.round(len / 0.4);
  for (let i = 0; i < n; i++) { K.mat(K.vary(K.pick([0xc4925e, 0xb07c4c, 0xd2a470]), 0.08), 'wood'); K.box(K.rnd(-0.03, 0.03), y - 0.06, (i + 0.5) * (len / n), hw * 2, 0.12, len / n - 0.03, { b: 0, skip: 'y' }); }
  K.mat(0x7a5034, 'wood'); for (const s of [-1, 1]) K.box(s * (hw - 0.2), y - 0.25, len / 2, 0.18, 0.28, len, { b: 0 });
  const bays = Math.round(len / 3);
  for (let i = 0; i <= bays; i++) {
    const b = (i / bays) * len;
    for (const s of [-1, 1]) {
      const tall = i === bays || i === Math.floor(bays / 2);
      piling(K, s * (hw + 0.1), b, -4, y + (tall ? 2.6 : 0.9), tall ? 0.18 : 0.14);
      if (tall) { K.mat(C.navy); K.tube(curve([[s * (hw + 0.1), y + 2.4, b], [s * (hw - 0.2), y + 2.8, b], [s * (hw - 0.5), y + 2.6, b]], 6), 0.03, 4); lantern(K, s * (hw - 0.5), y + 2.3, b, 1.2); }
      if (i < bays && s < 0) { K.mat(0xdcc08a, 'rope'); K.tube(sag([s * (hw + 0.1), y + 0.8, b], [s * (hw + 0.1), y + 0.8, b + len / bays], 0.3, 8), 0.03, 4); }
    }
  }
  K.push(-0.7, y, len - 1.2, 0.3); crate(K, 0.8); K.pop(); K.push(-0.8, y, len - 2.2); barrel(K, 0.9); K.pop();
  K.pop();
}

export function buildHarbor(X) {
  const A0 = -38, A1 = 104;           // degrees around the city center, 0 = east, 90 = south
  const Q0 = 27.2, Q1 = 30.8, R0 = 31.2, R1 = 36.8; // quay and canal radii
  const QY = 0.45, WY = 0.5, LIPY = 0.68;
  // outer bank bulges into a basin toward the lake
  const outer = (a) => R1 + 9.5 * smooth(36, 45, a) * smooth(63, 54, a);
  const bridges = [[-8, 'stone'], [78, 'red']];

  // quay height: ramps at both ends and along the inner edge
  const quayY = (a, r) => QY * smooth(A0 - 2, A0 + 5, a) * smooth(A1 + 2, A1 - 5, a) * smooth(Q0 - 1.6, Q0, r);
  X.deck({ fn: (x, z) => { const dx = x - CX, dz = z - CZ, r = Math.hypot(dx, dz); if (r < Q0 - 1.6 || r > R0) return -1; return quayY(Math.atan2(dz, dx) / D, r); } });

  X.chunk((Cc) => {
    const { K } = Cc;
    // ---- promenade paving ----
    const rows = [Q0 - 1.6, Q0, Q0 + 0.35, Q1 - 0.5, Q1 - 0.3, Q1 + 0.1], cols = [C.stone, C.marble, 0xdccfbc, 0x5a90c4, C.marble];
    const n = 110;
    for (let i = 0; i < rows.length - 1; i++) {
      K.mat(cols[i], i === 2 ? 'masonry' : 'stone');
      band(K, A0 - 2, A1 + 2, rows[i], rows[i + 1], (a, r) => quayY(a, r) + 0.02, { n });
    }
    for (let a = A0 + 8; a < A1 - 6; a += 8) { K.mat(C.marble, 'stone'); band(K, a - 0.3, a + 0.3, Q0 + 0.35, Q1 - 0.5, QY + 0.03, { n: 1 }); }
    for (let a = A0; a <= A1; a += 3) { const [x, z] = pol(a, (Q0 + Q1) / 2 - 0.6); Cc.mow(x, z, 3.2, 1.5, -a * D); X.take(x, z, 2.6); }

    // ---- grand canal ----
    const S = [];
    const M = 120;
    for (let i = 0; i <= M; i++) {
      const a = lerp(A0, A1, i / M), t = a * D, ro = outer(a), rc = (R0 + ro) / 2, [x, z] = pol(a, rc);
      S.push({ x, z, y: WY, nx: Math.cos(t), nz: Math.sin(t), w: (ro - R0) / 2, s: (a - A0) * D * 34, a });
    }
    // spillway into the lake
    const SA = 49.5;
    X.water.ribbon(S, { speed: 0.35, petals: 0.7, depth: 1 });

    // inner quay wall
    K.mat(C.stone, 'masonry'); arcBlock(K, A0 - 0.8, A1 + 0.8, Q1, R0, -1, LIPY - 0.12);
    K.mat(C.marble, 'stone'); arcBlock(K, A0 - 0.9, A1 + 0.9, Q1 - 0.08, R0 + 0.08, LIPY - 0.12, LIPY);
    // outer wall following the bulge
    const outPath = (d, y) => S.map((p) => { const [x, z] = pol(p.a, outer(p.a) + d); return [x, y, z]; });
    const segs = [S.filter((p) => p.a <= SA - 4), S.filter((p) => p.a >= SA + 4)];
    for (const sg of segs) {
      const pth = sg.map((p) => { const [x, z] = pol(p.a, outer(p.a) + 0.3); return [x, WY, z]; });
      K.mat(C.stone, 'masonry'); K.sweep(pth, [[-0.3, -3, 0.7], [0.3, -3, 0.7], [0.3, 0.3], [-0.3, 0.3]]);
      K.mat(C.marble, 'stone'); K.sweep(pth, [[-0.4, 0.28, 0.85], [0.4, 0.28, 0.85], [0.4, 0.45], [-0.4, 0.45]]);
    }
    for (const a of [A0 - 0.4, A1 + 0.4]) {
      const [x, z] = pol(a, (R0 + R1) / 2 + 0.2);
      K.push(x, 0, z, -a * D); K.mat(C.stone, 'masonry'); K.box(0, -0.6, 0, R1 - R0 + 1.4, 2.6, 0.6, { b: 0 }); K.mat(C.marble, 'stone'); K.box(0, 0.78, 0, R1 - R0 + 1.6, 0.18, 0.8, { b: 0.04 }); K.pop();
    }
    // weir
    {
      const ro = outer(SA), [x, z] = pol(SA, ro), wdt = 8 * D * ro;
      K.push(x, 0, z, -SA * D); K.mat(C.stone, 'masonry'); K.box(0.3, -1.5, 0, 0.6, 3.8, wdt + 0.4, { b: 0 });
      for (const s of [-1, 1]) { K.mat(C.marble2, 'stone'); K.box(0.3, 0, s * (wdt / 2 + 0.3), 1.0, 3.4, 1.0, { b: 0.06 }); urn(K, 0.3, 1.7, s * (wdt / 2 + 0.3), 1.1, BLOOM[0]); }
      K.pop();
      const dx = Math.cos(SA * D), dz = Math.sin(SA * D), [lx, lz] = pol(SA, ro + 0.6);
      X.water.spill(lx, WY, lz, dx, dz, wdt, WY - X.G.WATER_Y + 0.1, 0.7, { nu: 10 });
      X.water.mist(lx + dx, X.G.WATER_Y + 0.2, lz + dz, 8, 0.8, { spread: 2.5, rise: 0.4, alpha: 0.7, puff: true });
      X.water.mist(lx + dx, X.G.WATER_Y + 0.5, lz + dz, 5, 1.8, { spread: 2.5, rise: 1.5, alpha: 0.18 });
      X.water.drops(lx + dx, X.G.WATER_Y, lz + dz, 30, { spread: 2.5, up: 2.5, out: 1, dir: [dx, dz] });
    }

    // collision along the quay edge, open at bridges
    const gapDeg = (1.5 / R0) / D;
    for (let a = A0 - 1; a < A1 + 1; a += 1) {
      const m = a + 0.5; if (bridges.some(([b]) => Math.abs(m - b) < gapDeg)) continue;
      const [x, z] = pol(m, R0 + 0.3); X.area.rect(x, z, 0.7, 0.4, -a * D);
    }
    for (let a = A0; a <= A1; a += 4) { const ro = outer(a), [x, z] = pol(a, (R0 + ro) / 2); X.take(x, z, (ro - R0) / 2 + 1.5); Cc.mow(x, z, (ro - R0) / 2 + 0.5, 2, -a * D); }

    // bridges over the grand canal, ending at a landing on the far bank
    for (const [a, style] of bridges) {
      const rc = (R0 + R1) / 2, half = (R1 - R0) / 2 + 2.2, [x, z] = pol(a, rc), ry = Math.atan2(Math.cos(a * D), Math.sin(a * D));
      // landing platform beyond
      const [lx, lz] = pol(a, R1 + 2.5);
      K.push(lx, 0, lz, -a * D); K.mat(C.stone, 'masonry'); K.box(0.5, -1, 0, 4.5, 3.2, 6, { b: 0.05 }); K.mat(C.marble, 'stone'); K.box(0.5, 0.65, 0, 4.7, 0.14, 6.2, { b: 0.04 }); K.pop();
      const save = X.h; X.h = (px, pz) => Math.max(QY, Math.min(0.72, save(px, pz)));
      footbridge(X, Cc, x, z, ry, { half, hw: 1.5, top: 2.0, style, walk: true });
      X.h = save;
      X.take(lx, lz, 5);
    }

    // ---- quay furniture ----
    let k = 0; const tops = [];
    for (let a = A0 + 6; a <= A1 - 5; a += 11, k++) {
      if (bridges.some(([b]) => Math.abs(a - b) < 5)) continue;
      const [x, z] = pol(a, Q1 + 0.2), ry = Math.atan2(CX - x, CZ - z);
      K.push(x, LIPY, z, ry); Cc.W.push(x, LIPY, z, ry);
      K.mat(C.marble2, 'stone'); K.box(0, 0.1, 0, 0.75, 0.5, 0.75, { b: 0.05 });
      K.push(0, 0.3, 0); Cc.W.push(0, 0.3, 0);
      if (k % 3 === 1) bannerPole(K, Cc, k % 2 ? C.blue : C.rose, 4.8); else lamp(K, { flowers: k % 2 ? null : BLOOM[k % 4] });
      K.pop(); Cc.W.pop(); K.pop(); Cc.W.pop();
      X.area.circ(x, z, 0.4);
      // bench between lamps, facing the water
      const b = a + 5.5;
      if (b < A1 - 5 && !bridges.some(([q]) => Math.abs(b - q) < 6)) {
        const [bx, bz] = pol(b, Q0 + 0.7), out = Math.atan2(bx - CX, bz - CZ);
        if (k % 2 === 0) { K.push(bx, QY, bz, out); bench(K, 0xc89060); K.pop(); X.area.rect(bx, bz, 1, 0.35, out); }
        else { const [ux, uz] = pol(b, Q0 + 0.6); K.mat(C.marble2, 'stone'); K.push(ux, QY, uz, out); K.box(0, 0.25, 0, 1.8, 0.5, 0.7, { b: 0.05 }); bush(K, 0, 0.65, 0, 0.5, { sx: 1.7, flowers: BLOOM[k % 4], nf: 10, fs: 0.11 }); K.pop(); X.area.rect(ux, uz, 0.9, 0.35, out); }
      }
      tops.push([x, LIPY + 3.6, z]);
    }
    // mooring bollards
    for (let a = A0 + 3; a < A1; a += 5.5) { if (bridges.some(([b]) => Math.abs(a - b) < 5)) continue; const [x, z] = pol(a, Q1 + 0.2); K.mat(C.navy, 'plain', FX.gloss); K.lathe(x, LIPY, z, [[0.12, 0], [0.09, 0.2], [0.14, 0.26], [0, 0.32]], 8); }

    // far-bank balustrade and lamps
    for (const [b0, b1] of [[A0 + 2, -14], [-2, 34], [85, A1 - 2]]) balustrade(K, arcS(b0, b1, R1 + 0.3), WY + 0.45, { lite: true, h: 0.7 });

    // gazebos at the canal ends and on the far bank
    for (const [a, r] of [[-8, R1 + 8], [78, R1 + 8], [A1 + 8, 34.5]]) {
      const [x, z] = pol(a, r), y = Math.max(X.h(x, z), 0.3);
      K.push(x, y, z, -a * D); gazebo(K); K.pop(); X.take(x, z, 5);
      if (X.G.edgeDist(x, z) < 4) X.area.circ(x, z, 3);
    }
    { const [x, z] = pol(18, 52); tower(X, Cc, x, z, Math.atan2(CX - x, CZ - z)); }

    // lake piers
    pier(X, Cc, ...pol(37, 46), Math.atan2(Math.cos(37 * D), Math.sin(37 * D)), 14, 0.0);
    pier(X, Cc, 312, -160, HP, 13, 0.1);
    pier(X, Cc, ...pol(63, 45), Math.atan2(Math.cos(62 * D), Math.sin(62 * D)), 11, 0.0);
  }, 450);

  // ---- boats ----
  const F = X.fleet, along = (a) => Math.atan2(-Math.sin(a * D), Math.cos(a * D));
  const put = (kind, a, r, flip, colr, s = 1) => { const [x, z] = pol(a, r); F.add(kind, x, WY + 0.02, z, along(a) + (flip ? Math.PI : 0) + 0.08, colr, s); };
  put('gondola', -24, 34.2, 0, C.blue, 0.9); put('row', -16.5, 32.6, 1, C.rose);
  put('gondola', 6, 34.3, 1, C.rose, 0.9); put('row', 16, 32.6, 0, C.aqua); put('row', 25, 35.2, 1, C.gold);
  put('gondola', 45, 37, 0, C.aqua); put('gondola', 53, 41.5, 1, C.blue); put('row', 58, 33, 0, C.blue); put('row', 68, 35, 1, C.rose);
  put('gondola', 92, 34.2, 1, 0x7a68c8, 0.9);
  const wy = X.G.WATER_Y + 0.05;
  F.add('sail', 342, wy, -160, 2.3, C.blue); F.add('sail', 352, wy, -150, 0.6, C.rose, 0.85);
  F.add('row', 320, wy, -157.4, HP + 0.1, C.aqua); F.add('gondola', 334, wy, -168, 1.9, C.rose);
  F.add('sail', 405, wy, -215, 0.4, C.blue, 1.3); F.add('sail', 420, wy, -180, 2.8, C.aqua, 1.2); F.add('sail', 395, wy, -238, -0.5, C.rose, 1.1);
  for (let i = 0; i < 16; i++) { const a = A0 + 4 + X.R() * (A1 - A0 - 8); if (bridges.some(([b]) => Math.abs(a - b) < 5)) continue; const [x, z] = pol(a, outer(a) - 1.1); X.add('lily', x, z, 0.9 + X.R() * 0.4, { y: WY }); }
  return { A0, A1, pol, outer };
}
