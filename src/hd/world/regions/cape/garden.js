import { C, FX, HP, TAU, gold, glow, curve, lamp, face } from './kit.js';
import { bush, FLOWERS, pot, tuft } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import { hedge, telescope } from './coast.js';
import { rowboat, jetty } from './boats.js';

// Bill's cottage garden. The cottage stands at (358,-308) with its door facing west.

/** Fence that only keeps the stretches on clear ground. */
function fence(B, K, pts, fn = (c, p) => P.picketFence(c, p, 0xfbf6ec, { wave: true })) {
  const c = B.town(K);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 0.8);
    let a = null, b = null;
    for (let k = 0; k <= n + 1; k++) {
      const p = [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n];
      if (k <= n && B.ok(p[0], p[1], 0.15)) { a ||= p; b = p; continue; }
      if (a && Math.hypot(b[0] - a[0], b[1] - a[1]) > 1) { fn(c, [a, b]); for (let t = 0; t <= 1; t += 0.1) B.take(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.5); }
      else if (k <= n) B.skipped.push(p);
      a = null;
    }
  }
}

/** White rose arch spanning local X. */
function roseArch(B, K, x, z, ry, w = 1.5) {
  const c = Math.cos(ry), s = Math.sin(ry), W = (a, b = 0) => [x + a * c + b * s, z - a * s + b * c];
  if (!B.ok(...W(-w), 0.2) || !B.ok(...W(w), 0.2)) { B.skipped.push([x, z]); return; }
  const y = B.h(x, z);
  K.push(x, y, z, ry);
  K.mat(0xfbf6ec, 'wood');
  for (const d of [-0.3, 0.3]) K.tube([[-w, -0.3, d], [-w, 2.2, d], ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI - (i / 10) * Math.PI; return [Math.cos(a) * w, 2.3 + Math.sin(a) * 1.1, d]; }), [w, -0.3, d]], 0.07, 6);
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; K.rod([Math.cos(a) * w, 2.3 + Math.sin(a) * 1.1, -0.4], [Math.cos(a) * w, 2.3 + Math.sin(a) * 1.1, 0.4], 0.04, 0.04, 4); }
  for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) K.rod([sd * w, 0.3 + i * 0.45, -0.3], [sd * w, 0.3 + i * 0.45, 0.3], 0.035, 0.035, 4);
  K.pop();
  const roses = [0xff6a8a, 0xfff0e0, 0xffa0c0];
  for (const sd of [-1, 1]) {
    B.circ(...W(sd * w), 0.3); B.take(...W(sd * w), 0.5);
    for (let i = 0; i < 6; i++) { const [px, pz] = W(sd * (w + 0.05), Math.sin(i * 2) * 0.25); B.leaves.clump(px, y + 0.3 + i * 0.4, pz, 0.38, roses); }
  }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI, [px, pz] = W(Math.cos(a) * w); B.leaves.clump(px, y + 2.35 + Math.sin(a) * 1.1, pz, 0.42, roses); }
}

function steppingStones(B, K, pts) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.95);
    for (let k = 0; k < n; k++) {
      const x = x0 + ((x1 - x0) * k) / n + K.rnd(-0.1, 0.1), z = z0 + ((z1 - z0) * k) / n + K.rnd(-0.1, 0.1);
      K.mat(K.vary(0xd8ccb4, 0.08), 'stone'); K.ball(x, B.h(x, z) + 0.02, z, 0.42, 0.08, 0.36, 8, 3, { wob: 0.15, ao: 0.1 });
      B.mow(x, z, 0.4, 0.4, 0, 0.1);
    }
  }
}

/** Bill's backyard research gear: a dish and an anemometer mast. */
function research(B, K, x, z) {
  B.prop(K, x, z, -2.2, 1.2, (k) => {
    k.mat(0xc8c0b0, 'stone'); k.cyl(0, -0.3, 0, 0.9, 0.8, 0.6, 12);
    k.mat(0x5a6a7a, 'plain', FX.gloss); k.cyl(0, 0.3, 0, 0.2, 0.15, 1.6, 8);
    k.push(0, 2.1, 0, 0, 0.7);
    k.mat(0xf4f0e6, 'plain', FX.gloss); k.lathe(0, 0, 0, [[0, -0.1], [0.7, 0.05], [1.3, 0.45], [1.35, 0.55], [1.28, 0.55], [0.7, 0.18], [0, 0.05]], 18);
    k.mat(0xd8483a, 'plain', FX.gloss); k.lathe(0, 0, 0, [[1.34, 0.44], [1.38, 0.56]], 18);
    k.mat(0x5a6a7a); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; k.rod([Math.cos(a) * 1.1, 0.42, Math.sin(a) * 1.1], [0, 1.2, 0], 0.025, 0.025, 4); }
    glow(k, 0x60d8ff); k.ball(0, 1.22, 0, 0.12, 0.12, 0.12, 8, 5);
    k.pop();
    k.mat(0x3f8a9a, 'plain', FX.gloss); k.box(0.9, 0.5, 0.3, 0.6, 1.0, 0.5, { b: 0.05 });
    glow(k, 0x80ff90); k.ball(0.8, 0.8, 0.56, 0.05, 0.05, 0.03, 6, 4); glow(k, 0xff6040); k.ball(1.0, 0.8, 0.56, 0.05, 0.05, 0.03, 6, 4);
  }, 0.9);
}

function teaTable(K) {
  K.mat(0xfbf6ec, 'wood'); K.lathe(0, 0, 0, [[0.35, 0], [0.08, 0.1], [0.06, 0.7], [0.65, 0.74], [0.65, 0.8], [0, 0.8]], 14);
  K.mat(0x5aa8d8, 'plain', FX.gloss); K.ball(0, 0.93, 0, 0.15, 0.13, 0.15, 8, 6); K.rod([0.1, 0.92, 0], [0.25, 1.02, 0], 0.03, 0.02, 5);
  K.mat(0xffffff); for (const s of [-1, 1]) K.cyl(s * 0.38, 0.8, 0.1, 0.05, 0.07, 0.09, 8);
  for (const s of [-1, 1]) {
    K.push(s * 1.05, 0, 0, -s * HP); K.mat(0x3f8a9a, 'wood');
    K.box(0, 0.45, 0, 0.5, 0.06, 0.5, { b: 0.02 }); K.box(0, 0.75, -0.24, 0.5, 0.4, 0.05, { b: 0.02 });
    for (const a of [-0.2, 0.2]) for (const b of [-0.2, 0.2]) K.box(a, 0.22, b, 0.05, 0.45, 0.05, { b: 0 });
    K.pop();
  }
}

function birdhouse(K) {
  K.mat(0x9a6a44, 'wood'); K.cyl(0, -0.2, 0, 0.06, 0.05, 2.2, 6);
  K.mat(0xf6d27a, 'wood'); K.box(0, 2.2, 0, 0.4, 0.45, 0.4, { b: 0.02 });
  K.mat(0xd8483a, 'clay'); for (const s of [-1, 1]) K.rbox(s * 0.14, 2.52, 0, 0.4, 0.05, 0.55, 0, 0, -s * 0.7, { b: 0.01 });
  K.mat(0x2a2028); K.ball(0, 2.25, 0.2, 0.07, 0.07, 0.02, 8, 4);
}

export function buildGarden(B, fleet) {
  const { ctx, D } = B;
  B.chunk((K) => {
    const bed = (x, z, r, i) => B.prop(K, x, z, 0, r, (k, c) => P.flowerBed(c, r, FLOWERS[i % 4]), 0);
    const shrub = (x, z, r, i) => { if (!B.ok(x, z, r * 0.6)) return; B.leaves.topiary(x, B.h(x, z) + r * 0.55, z, r, { h: r * 0.8, flowers: i === undefined ? null : FLOWERS[i % 4].slice(0, 2), pal: 7 }); B.circ(x, z, r * 0.7); B.take(x, z, r); };

    // entrance: a rose arch over the path
    roseArch(B, K, 346.5, -308.3, HP, 3.4);
    // front fences
    fence(B, K, [[346.5, -312.3], [346.5, -320.5], [356, -321.5]]);
    fence(B, K, [[346.5, -304.3], [346.5, -297.5], [356, -296.5]]);
    B.prop(K, 345.6, -312.2, -HP, 0.2, (k) => P.mailbox(k, 0x2a8a94), 0.15);

    // south garden: flowers, tea and vegetables
    steppingStones(B, K, [[349.5, -304.5], [350.5, -301.5], [355, -300.3], [362, -300.5]]);
    bed(348.8, -299.6, 1.1, 0);
    B.prop(K, 358.5, -299.2, 0.3, 1.3, teaTable, 0.8);
    shrub(353.5, -298.3, 0.8, 1); shrub(352.6, -302.6, 0.6, 3);
    B.prop(K, 366, -301, 1.2, 2.0, (k, c) => P.vegPatch(c, 3.8, 3.0), 0);
    for (let i = 0; i < 6; i++) { const x = 369.5 + (i % 2) * 0.5, z = -304 - i * 0.9; if (B.ok(x, z, 0.2)) { K.push(x, B.h(x, z), z, -1.2); P.sunflower(K, 1.7 + (i % 3) * 0.25); K.pop(); } }

    // north garden: research corner and blossoms
    steppingStones(B, K, [[349.5, -312], [351, -315.5], [356, -316.5]]);
    bed(349.6, -318, 1.2, 2);
    research(B, K, 360, -317.5);
    B.prop(K, 354.5, -318.8, 0.2, 0.9, (k, c) => { P.bench(k, 0x3f8a9a); c.rect(0, 0, 1, 0.35); }, 0);
    B.prop(K, 352.5, -314.2, -1.2, 0.15, birdhouse, 0.12);
    shrub(363.5, -315.5, 0.9, 3);
    B.prop(K, 357, -320.3, 0.4, 0.5, (k) => { P.crate(k, 0.8); k.push(0, 0.8, 0, 0.5); P.crate(k, 0.5); k.pop(); });

    // back garden
    if (B.ok(365.5, -307, 0.2) && B.ok(365.5, -313, 0.2)) P.laundry(B.town(K), [365.5, -307], [365.5, -313]);
    hedge(B, [[372, -296], [373.5, -308], [372, -320]], { h: 1.0, flowers: [0xfff4e0, 0x8ab0ff] });
    B.prop(K, 368.5, -316, 1.9, 0.4, telescope, 0.3);

    // lamps flanking the approach
    for (const [x, z, i] of [[344.2, -304.2, 3], [344.2, -312.6, 1]]) B.prop(K, x, z, 0, 0.25, (k) => P.lampPost(k, FLOWERS[i]), 0.2);

    // Bill's landing on the bay
    let sz = -322; while (B.h(362, sz) > B.wy && sz > -345) sz -= 0.5;
    const j = jetty(B, K, 362, sz + 2.5, Math.PI, 9);
    const [bx, bz] = j(2.6, 6.5); fleet.moor(bx, bz, Math.PI + 0.1, (k) => rowboat(k, 0x2a8a94));
  }, { far: 200 });

  // flowers spilling through the beds
  for (let i = 0; i < 160; i++) {
    const x = 347.5 + D() * 24, z = -321 + D() * 25;
    if (ctx.G.buildingDist(x, z) < 2.2 || ctx.G.pathDist(x, z) < 1.2 || !ctx.free(x, z, 0.3) || B.F.mask('grass', x, z) < 0.7) continue;
    if (D() < 0.55) ctx.add('flowers', x, z, 1.0 + D() * 0.5, { tint: [2, 3, 1, 7, 0][Math.floor((x + z) / 3 + 100) % 5] });
  }
  if (B.ok(367, -321, 1)) ctx.add('blossom', 367, -321, 0.9, { space: 2.5 });
  B.take(359, -308, 11);
}
