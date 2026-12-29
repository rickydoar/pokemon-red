import * as THREE from 'three';
import { FX, HP, TAU, count, gold, glow, enamel, lamp, capeMesh } from './kit.js';
import { FLOWERS, pot } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import { hedge, telescope, topiary, steppingStones } from './coast.js';
import { rowboat, jetty } from './boats.js';

// Bill's cottage garden. The cottage stands at (358,-308) with its door facing west.
const WHITE = 0xfbf6ec, TEAL = 0x2a8a94, ROSES = [0xff6a8a, 0xfff0e0, 0xffa0c0];
const frameOf = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry); return (a, b = 0) => [x + a * c + b * s, z - a * s + b * c]; };

/** Fence that only keeps the stretches on clear ground. */
function fence(B, K, pts) {
  const c = B.town(K);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len / 0.8);
    let a = null, b = null;
    for (let k = 0; k <= n + 1; k++) {
      const p = [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n];
      if (k <= n && B.ok(p[0], p[1], 0.15)) { a ||= p; b = p; continue; }
      if (a && Math.hypot(b[0] - a[0], b[1] - a[1]) > 1) {
        P.picketFence(c, [a, b], WHITE, { wave: true });
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = 0; d <= l; d += 1) B.take(a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l, 0.4);
      }
      a = null;
    }
  }
}

/** White rose arbor spanning local X. */
function roseArch(B, K, x, z, ry, w = 1.3, h = 2.3, rise = 1.0) {
  const W = frameOf(x, z, ry);
  if (!B.ok(...W(-w), 0.2) || !B.ok(...W(w), 0.2)) { B.skipped.push([x, z]); return; }
  const y = B.h(x, z), arc = (a, d) => [Math.cos(a) * w, h + Math.sin(a) * rise, d];
  K.push(x, y, z, ry);
  K.mat(WHITE, 'wood');
  for (const d of [-0.35, 0.35]) {
    for (const s of [-1, 1]) K.box(s * w, h / 2 - 0.15, d, 0.13, h + 0.3, 0.13, { b: 0.02, ao: 0.2 });
    K.tube(Array.from({ length: 13 }, (_, i) => arc((i / 12) * Math.PI, d)), 0.07, 6);
  }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; K.rod(arc(a, -0.5), arc(a, 0.5), 0.04, 0.04, 4); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) K.rod([s * w, 0.3 + i * 0.42, -0.35], [s * w, 0.3 + i * 0.42, 0.35], 0.035, 0.035, 4);
  K.pop();
  for (const s of [-1, 1]) {
    B.circ(...W(s * w), 0.35); B.take(...W(s * w), 0.6);
    for (let i = 0; i < 7; i++) { const [px, pz] = W(s * (w + 0.08), Math.sin(i * 2) * 0.3); B.leaves.clump(px, y + 0.25 + i * (h / 7), pz, 0.45, ROSES, { n: 6, nb: 3 }); }
  }
  const n = Math.round(w * 7);
  for (let i = 0; i <= n; i++) {
    const [a, b] = arc((i / n) * Math.PI, 0), [px, pz] = W(a, ((i % 3) - 1) * 0.3);
    B.leaves.clump(px, y + b + 0.08, pz, 0.5, ROSES, { n: 6, nb: 3 });
  }
}

/** Gate pier topped with a lantern. */
function gatePier(B, K, x, z) {
  B.prop(K, x, z, 0, 0.4, (k) => {
    k.mat(0xc8b8a0, 'masonry'); k.box(0, 0.7, 0, 0.7, 2.0, 0.7, { b: 0.05, ao: 0.25 });
    k.mat(0xe4d8c0, 'stone'); k.box(0, 1.78, 0, 0.9, 0.18, 0.9, { b: 0.05 });
    gold(k); k.lathe(0, 1.87, 0, [[0.22, 0], [0.2, 0.08], [0.08, 0.2], [0.08, 0.4]], 8);
    lamp(k, 0, 2.7, 0, 1.5);
  }, 0.45);
  for (let i = 0; i < 7; i++) { const a = i * 1.3; B.leaves.clump(x + Math.cos(a) * 0.42, B.h(x, z) + 0.2 + i * 0.22, z + Math.sin(a) * 0.42, 0.34, ROSES, { n: 4, nb: 2 }); }
}

/** Pergola draped in wisteria. */
function pergola(B, K, x, z, ry, w = 1.8, d = 1.5) {
  const W = frameOf(x, z, ry), corners = [[-w, -d], [w, -d], [w, d], [-w, d]];
  if (!corners.every(([a, b]) => B.ok(...W(a, b), 0.2))) { B.skipped.push([x, z]); return false; }
  const y = B.h(x, z), H = 2.7;
  K.push(x, y, z, ry);
  K.mat(WHITE, 'wood');
  for (const [a, b] of corners) { K.box(a, H / 2 - 0.2, b, 0.18, H + 0.4, 0.18, { b: 0.03, ao: 0.25 }); B.circ(...W(a, b), 0.15); }
  for (const b of [-d, d]) K.box(0, H, b, w * 2 + 0.9, 0.22, 0.12, { b: 0.03 });
  for (let i = 0; i <= 7; i++) K.box(-w - 0.2 + ((w * 2 + 0.4) * i) / 7, H + 0.18, 0, 0.08, 0.16, d * 2 + 0.9, { b: 0.02 });
  K.pop();
  const WIS = [0xb48cff, 0xc8a8ff, 0x9a80f0];
  for (let i = 0; i < 16; i++) {
    const a = (((i * 0.618) % 1) - 0.5) * (w * 2 + 0.4), b = (((i * 0.382 + 0.2) % 1) - 0.5) * (d * 2 + 0.3), [px, pz] = W(a, b);
    B.leaves.clump(px, y + H + 0.35, pz, 0.7, WIS, { n: 6, nb: 3 });
    B.leaves.trail(px, y + H + 0.1, pz, 0.5 + (i % 3) * 0.25, 0.3, 0.3, WIS, 0.16);
  }
  for (const [a, b] of corners.slice(0, 2)) { const [px, pz] = W(a, b); for (let k = 0; k < 6; k++) B.leaves.clump(px, y + 0.4 + k * 0.42, pz, 0.35, WIS, { n: 4, nb: 1 }); }
  B.mow(x, z, w, d, ry, 0.3);
  return true;
}

/** Round stone-edged bed. */
function bed(B, K, x, z, r, i) {
  if (!B.prop(K, x, z, 0, r, (k, c) => {
    const n = Math.round(r * 9);
    for (let j = 0; j < n; j++) { const a = (j / n) * TAU; k.mat(k.vary(0xcbbda6, 0.08), 'stone'); k.ball(Math.cos(a) * r, 0.08, Math.sin(a) * r, 0.3, 0.2, 0.26, 6, 3, { wob: 0.15 }); }
    k.mat(0x6a4a34, 'soil'); k.lathe(0, 0, 0, [[r, 0.1], [r * 0.6, 0.25], [0, 0.3]], 12);
    c.mow(0, 0, r * 0.8, r * 0.8);
  }, r)) return;
  const y = B.h(x, z), fl = FLOWERS[i % 4];
  B.leaves.topiary(x, y + 0.6, z, r * 0.5, { flowers: fl, every: 3, pal: 7 });
  for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU; B.leaves.topiary(x + Math.cos(a) * r * 0.6, y + 0.35, z + Math.sin(a) * r * 0.6, r * 0.36, { h: r * 0.26, flowers: FLOWERS[(i + (j % 2)) % 4], every: 2, bs: 0.3, pal: 7 }); }
}

/** Border of flowers along a line. */
function border(B, a, b, tint, tint2 = tint) {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.1));
  for (let i = 0; i <= n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n + (B.D() - 0.5) * 0.5, z = a[1] + ((b[1] - a[1]) * i) / n + (B.D() - 0.5) * 0.5;
    if (B.G.pathDist(x, z) < 0.5 || B.G.buildingDist(x, z) < 1.5) continue;
    B.ctx.add('flowers', x, z, 0.85 + B.D() * 0.35, { tint: (i >> 2) % 2 ? tint2 : tint });
    B.take(x, z, 0.4);
  }
}

/** Bill's backyard research gear: a dish, a console and an anemometer mast. */
function research(B, K, x, z) {
  const ok = B.prop(K, x, z, -2.2, 1.2, (k) => {
    k.mat(0xc8c0b0, 'stone'); k.cyl(0, -0.3, 0, 0.9, 0.8, 0.6, 12);
    enamel(k, 0x5a6a7a); k.cyl(0, 0.3, 0, 0.2, 0.15, 1.7, 8);
    k.push(0, 2.1, 0, 0, 0.7);
    enamel(k, 0xf4f0e6); k.lathe(0, 0, 0, [[0, -0.1], [0.7, 0.05], [1.3, 0.45], [1.35, 0.55], [1.28, 0.55], [0.7, 0.18], [0, 0.05]], 18);
    enamel(k, 0xd8483a); k.lathe(0, 0, 0, [[1.34, 0.44], [1.38, 0.56]], 18);
    k.mat(0x5a6a7a); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; k.rod([Math.cos(a) * 1.1, 0.42, Math.sin(a) * 1.1], [0, 1.2, 0], 0.025, 0.025, 4); }
    glow(k, 0x40c8ff); k.ball(0, 1.22, 0, 0.12, 0.12, 0.12, 8, 5);
    k.pop();
    enamel(k, 0x3f8a9a); k.box(1.1, 0.5, 0.3, 0.7, 1.1, 0.5, { b: 0.05 });
    glow(k, 0x60ff90); k.box(1.1, 0.8, 0.56, 0.4, 0.22, 0.02, { b: 0 });
    glow(k, 0xff6040); k.ball(1.0, 0.5, 0.56, 0.05, 0.05, 0.03, 6, 4); glow(k, 0xffd040); k.ball(1.2, 0.5, 0.56, 0.05, 0.05, 0.03, 6, 4);
  }, 0.9);
  if (!ok) return;
  const mx = x + 2.2, mz = z - 1.2;
  if (!B.prop(K, mx, mz, 0, 0.2, (k) => {
    enamel(k, 0xd8dce0); k.cyl(0, -0.2, 0, 0.07, 0.05, 4.6, 6);
    k.mat(WHITE, 'wood'); k.box(0, 1.6, 0, 0.6, 0.5, 0.5, { b: 0.03 }); k.mat(TEAL, 'wood'); k.box(0, 1.9, 0, 0.75, 0.08, 0.65, { b: 0.02 });
  }, 0.3)) return;
  const k = B.kit();
  for (let i = 0; i < 3; i++) {
    k.push(0, 0, 0, (i / 3) * TAU); k.mat(0x5a6a7a); k.rod([0, 0, 0], [0.5, 0, 0], 0.02, 0.02, 3);
    enamel(k, 0xd8483a); k.ball(0.5, 0, 0.05, 0.12, 0.12, 0.12, 6, 4); k.pop();
  }
  const m = capeMesh(k); m.position.set(mx, B.h(mx, mz) + 4.45, mz);
  B.object(m, 150, new THREE.Sphere(m.position.clone(), 1));
  B.anim((dt, t) => { m.rotation.y = t * 5; });
}

function teaTable(K) {
  K.mat(WHITE, 'wood'); K.lathe(0, 0, 0, [[0.35, 0], [0.08, 0.1], [0.06, 0.7], [0.7, 0.74], [0.7, 0.8], [0, 0.8]], 14);
  enamel(K, 0x5aa8d8); K.ball(0, 0.93, 0, 0.15, 0.13, 0.15, 8, 6); K.rod([0.1, 0.92, 0], [0.25, 1.02, 0], 0.03, 0.02, 5);
  K.torus(-0.15, 0.94, 0, 0.08, 0.02, 8, 3);
  K.mat(0xffffff); for (const s of [-1, 1]) K.cyl(s * 0.42, 0.8, 0.15, 0.05, 0.07, 0.09, 8);
  K.mat(0xd8483a, 'plain'); K.box(0.1, 0.83, -0.35, 0.3, 0.06, 0.22, { b: 0.01 });
  for (const s of [-1, 1]) {
    K.push(s * 1.1, 0, 0, -s * HP); K.mat(0x3f8a9a, 'wood');
    K.box(0, 0.45, 0, 0.5, 0.06, 0.5, { b: 0.02 }); K.box(0, 0.8, -0.24, 0.5, 0.35, 0.05, { b: 0.02 });
    for (const a of [-0.2, 0.2]) { K.box(a, 0.22, 0.2, 0.05, 0.45, 0.05, { b: 0 }); K.box(a, 0.5, -0.22, 0.05, 1.0, 0.05, { b: 0 }); }
    K.pop();
  }
}

function birdhouse(K) {
  K.mat(0x9a6a44, 'wood'); K.cyl(0, -0.2, 0, 0.06, 0.05, 2.2, 6);
  K.mat(0xf6d27a, 'wood'); K.box(0, 2.2, 0, 0.4, 0.45, 0.4, { b: 0.02 });
  K.mat(0xd8483a, 'clay'); for (const s of [-1, 1]) K.rbox(s * 0.14, 2.52, 0, 0.4, 0.05, 0.55, 0, 0, -s * 0.7, { b: 0.01 });
  K.mat(0x2a2028); K.ball(0, 2.25, 0.2, 0.07, 0.07, 0.02, 8, 4);
}

function birdbath(K) {
  K.mat(0xd8ccb4, 'stone'); K.lathe(0, -0.1, 0, [[0.35, 0, 0.8], [0.3, 0.2], [0.14, 0.35], [0.12, 0.8], [0.5, 1.0], [0.55, 1.1], [0.45, 1.1], [0, 1.0]], 12);
  K.mat(0x5ab0e0, 'plain', FX.gloss); K.lathe(0, 1.06, 0, [[0.46, 0], [0, 0]], 12);
}

export function buildGarden(B, fleet) {
  const { ctx, D } = B;
  const shrub = (x, z, r, i) => topiary(B, x, z, r, { h: r * 0.85, flowers: i === undefined ? null : FLOWERS[i % 4].slice(0, 2), pal: 7 });
  B.chunk((K) => {
    // entrance: lantern piers and clipped cones frame the view of the door
    const gx = 346;
    gatePier(B, K, gx, -312.4); gatePier(B, K, gx, -304.2);
    fence(B, K, [[gx, -313.1], [gx, -320.5], [357, -321.5]]);
    fence(B, K, [[gx, -303.5], [gx, -297.5], [356, -296.5]]);
    B.prop(K, 344.9, -312.9, -HP, 0.2, (k) => P.mailbox(k, TEAL), 0.15);
    topiary(B, 348.2, -312.6, 0.55, { cone: true, h: 2.1 }); topiary(B, 348.2, -304.0, 0.55, { cone: true, h: 2.1 });

    // south garden: tea under a pergola
    roseArch(B, K, 350.8, -302.2, 0.32, 1.2);
    pergola(B, K, 357.5, -299.3, 0.1);
    B.prop(K, 357.5, -299.3, 0.1, 1.0, teaTable, 0.8);
    bed(B, K, 348.3, -299.4, 1.1, 0);
    B.prop(K, 353, -298.4, 0.2, 0.5, birdbath, 0.4);
    shrub(361.8, -299.5, 0.8, 1);
    B.prop(K, 360.5, -301.2, 0, 0.3, (k) => pot(k, 0, 0, 0, 1.3, FLOWERS[1]), 0.3);
    B.prop(K, 366.5, -302, 1.3, 2.0, (k, c) => P.vegPatch(c, 3.2, 2.8), 0);
    B.prop(K, 364.2, -299.6, 1, 0.2, (k) => P.wateringCan(k), 0);
    for (let i = 0; i < 8; i++) { const x = 370 + (i % 2) * 0.6, z = -300 - i * 0.8; if (B.ok(x, z, 0.2)) { K.push(x, B.h(x, z), z, -1.3); P.sunflower(K, 1.7 + (i % 3) * 0.25); K.pop(); } }

    // north garden: blossoms and Bill's research corner
    roseArch(B, K, 350.8, -314.3, 2.8, 1.2);
    bed(B, K, 348.5, -318.2, 1.2, 2);
    research(B, K, 360.5, -318);
    B.prop(K, 355, -319.4, 0.1, 0.9, (k, c) => { P.bench(k, 0x3f8a9a); c.rect(0, 0, 1, 0.35); }, 0);
    B.prop(K, 352.6, -318.6, -1.2, 0.15, birdhouse, 0.12);
    shrub(364.5, -316, 0.9, 3);
    B.prop(K, 358.2, -320.3, 0.4, 0.5, (k) => { P.crate(k, 0.8); k.push(0, 0.8, 0, 0.5); P.crate(k, 0.5); k.pop(); });

    // back garden
    if (B.ok(366.5, -307, 0.2) && B.ok(366.5, -313, 0.2)) P.laundry(B.town(K), [366.5, -307], [366.5, -313]);
    B.prop(K, 368, -305.5, 0.5, 0.3, (k) => P.basket(k), 0);
    hedge(B, [[372, -296], [373.5, -305]], { h: 1.0, flowers: [0xfff4e0, 0x8ab0ff] });
    hedge(B, [[373.5, -311], [372, -320]], { h: 1.0, flowers: [0xfff4e0, 0x8ab0ff] });
    B.prop(K, 371, -308, HP, 0.4, telescope, 0.3);
    B.prop(K, 370, -312.5, 1.2, 0.9, (k, c) => { P.bench(k, 0x3f8a9a); c.rect(0, 0, 1, 0.35); }, 0);

    steppingStones(B, K, [[350, -304.6], [351.2, -301], [355, -299.8]]);
    steppingStones(B, K, [[350, -312], [351.2, -315.5], [355, -317.2]]);

    // Bill's landing on the bay
    let sz = -322; while (B.h(362, sz) > B.wy && sz > -345) sz -= 0.5;
    const j = jetty(B, K, 362, sz + 2.5, Math.PI, 9);
    const [bx, bz] = j(2.6, 6.5); fleet.moor(bx, bz, Math.PI + 0.1, (k) => rowboat(k, TEAL));
    steppingStones(B, K, [[363.5, -321.5], [362.3, sz + 2.5]]);
  }, { far: 180, reflect: false });

  // borders inside and outside the fences
  border(B, [345.2, -314], [345.2, -320], 2, 0);
  border(B, [345.2, -303], [345.2, -298], 1, 5);
  border(B, [347, -321.6], [356, -322.4], 3, 4);
  border(B, [347, -296.6], [355, -295.8], 7, 1);
  border(B, [371, -297], [372.3, -304.5], 3, 0); border(B, [372.3, -314], [371, -319.5], 2, 0);
  for (let i = 0; i < count(60); i++) {
    const x = 347.5 + D() * 24, z = -321 + D() * 25;
    if (ctx.G.buildingDist(x, z) < 2.5 || ctx.G.pathDist(x, z) < 1.2 || !ctx.free(x, z, 0.4) || B.F.mask('grass', x, z) < 0.7) continue;
    ctx.add('flowers', x, z, 0.9 + D() * 0.4, { tint: [2, 3, 1, 7, 0][Math.floor((x + z) / 4 + 100) % 5] });
  }
  if (B.ok(367.5, -321, 1)) ctx.add('blossom', 367.5, -321, 0.95, { space: 2.5 });
  B.take(359, -308, 11);
}
