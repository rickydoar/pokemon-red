import * as THREE from 'three';
import { curve, circlePts } from '../../../hd/town/kit.js';
import { coneRoof, lantern, bush, gableRoof } from '../../../hd/town/parts.js';
import * as cv from '../../../hd/world/civic/common.js';
import { FX, CFX, HP, mul, boulder, limb, count, leaves } from './kit.js';
import { plaque, board, fingerpost, flagstones, chamferRect } from './sitekit.js';

// The two roads out of Cerulean.

const MARBLE = 0xf6f0e6, STONE = 0xdcd4c8, BLUE = 0x2a78c8, NAVY = 0x2c4270, GOLD = 0xe8b44c, ORANGE = 0xe8823a;
const BLOOM = [0xff8ab0, 0xffc0d4, 0xfff4f0];

/** Two hinged leaves across an opening of half width hw. They swing open with the portal. */
function swingGate(S, hw, z, fn) {
  const one = S.piece(fn), leaves = [];
  for (const s of [-1, 1]) {
    const h = new THREE.Group(), m = s < 0 ? one : one.clone();
    h.position.set(s * hw, 0, z); if (s > 0) m.rotation.y = Math.PI;
    h.add(m); S.add(h); leaves.push([h, s]);
  }
  let k = -1, want = 0;
  const set = () => { for (const [h, s] of leaves) h.rotation.y = -s * k * 1.45; };
  S.onOpen = (o) => { want = o ? 1 : 0; if (k < 0) { k = want; set(); } };
  S.tick((dt) => { if (k !== want) { k += Math.sign(want - k) * Math.min(Math.abs(want - k), dt * 1.2); set(); } });
}

function fenceRun(S, pts, col = 0xa8744a, h = 0.9) {
  const K = S.K; let prev = null;
  for (const [a, b] of pts) {
    const y = S.gy(a, b);
    K.mat(K.vary(mul(col, 0.85), 0.08), 'wood'); K.box(a, y + h / 2 - 0.2, b, 0.18, h + 0.5, 0.18, { ao: 0.3, b: 0.03 });
    if (prev) for (const f of [0.5, 0.95]) { K.mat(K.vary(col, 0.08), 'wood'); K.beam([prev[0], prev[1] + h * f, prev[2]], [a, y + h * f, b], 0.08, 0.13, { ext: 0.1 }); }
    prev = [a, y, b];
  }
}
const bend = (v) => (v < 0 ? Math.sin(-v * 0.18) * 1.5 : 0);

// ---------------- south to Route 5 ----------------
export function southGate(S) {
  const K = S.K, w = 2.7, z = -1.6;
  K.push(0, 0, z);
  for (const s of [-1, 1]) {
    const x = s * w;
    K.mat(STONE, 'masonry'); K.box(x, 0.3, 0, 1.3, 1.8, 1.3, { b: 0.07, ao: 0.25 });
    K.mat(MARBLE, 'stone'); K.box(x, 1.28, 0, 1.5, 0.18, 1.5, { b: 0.05 });
    K.mat(MARBLE, 'plaster'); K.box(x, 3.2, 0, 0.9, 3.8, 0.9, { b: 0.07, ao: 0.12 });
    K.mat(BLUE, 'plain', CFX.enamel); for (const y of [1.7, 4.6]) K.box(x, y, 0, 0.97, 0.26, 0.97, { b: 0.03 });
    K.mat(0xe8e2da, 'stone'); K.box(x, 5.2, 0, 1.3, 0.3, 1.3, { b: 0.05 });
    coneRoof(K, x, 5.4, 0, 1.05, 1.6, { seg: 4, flat: true, a0: Math.PI / 4, col: BLUE, alt: 0x4a9ad8, tw: 0.5, step: 0.4, lite: true });
    K.push(x, 0, 0.45); cv.banner(S, 0, 4.3, 0.12, 0.7, 1.9, s < 0 ? ORANGE : BLUE, { trim: GOLD, mark: cv.polyPts(1, 4, HP), markCol: 0xfff4dc }); K.pop();
    K.mat(NAVY, 'plain', FX.gloss); K.tube(curve([[x - s * 0.45, 3.3, 0.2], [x - s * 0.8, 3.6, 0.3], [x - s * 1.0, 3.4, 0.35]], 6), 0.03, 5);
    lantern(K, x - s * 1.0, 3.1, 0.35, 1.3, NAVY);
    bush(K, x + s * 1.1, 0.4, 0.5, 0.7, { flowers: BLOOM, nf: 10, fs: 0.13 });
    bush(K, x + s * 1.2, 0.35, -0.7, 0.6, { flowers: BLOOM, nf: 6, fs: 0.12 });
  }
  const arc = (r, rise, y) => Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * Math.PI; return [-Math.cos(a) * r, y + Math.sin(a) * rise, 0]; });
  K.mat(MARBLE, 'stone'); K.sweep(arc(w, 1.4, 4.9), chamferRect(0.6, 0.5, 0.07));
  K.mat(GOLD, 'plain', FX.gloss); K.sweep(arc(w, 1.4, 5.2), chamferRect(0.42, 0.1, 0.03));
  K.mat(NAVY, 'plain', FX.gloss); K.sweep(arc(w - 0.35, 1.1, 4.8), chamferRect(0.1, 0.1, 0.02));
  // anchor crest for the harbour city beyond
  const cy = 7.0;
  K.mat(GOLD, 'plain', FX.gloss); K.torus(0, cy, 0, 0.7, 0.08, 28, 6);
  K.mat(0x1f4f9a, 'plain', CFX.enamel); K.extrude(circlePts(0.68, 24), -0.05, 0.05, { b: 0 });
  K.mat(0xfff4dc, 'plain', CFX.lamp);
  K.box(0, cy, 0, 0.09, 0.8, 0.16, { b: 0 }); K.box(0, cy + 0.2, 0, 0.45, 0.08, 0.16, { b: 0 });
  K.push(0, cy - 0.05, 0, 0, 0, Math.PI); K.torus(0, 0, 0, 0.34, 0.05, 12, 5, Math.PI); K.pop();
  K.mat(GOLD, 'plain', FX.gloss); K.lathe(0, cy + 0.72, 0, [[0.14, 0], [0.07, 0.12], [0.15, 0.26], [0.07, 0.4], [0, 0.85]], 8);
  plaque(S, 'ROUTE 5', 0, 4.75, 0, 3.0, 0.8, { bg: '#1f5aa8', fg: '#fff6e0', edge: '#f0c060', frame: NAVY, tex: 'plain', fx: CFX.enamel });
  K.mat(NAVY, 'plain'); for (const s of [-1, 1]) K.rod([s * 1.1, 5.1, 0], [s * 1.1, 5.9, 0], 0.03, 0.03, 5);
  K.pop();
  for (const s of [-1, 1]) S.rect(s * (w + 0.3), z, 0.95, 0.7, 0, 6);
  // blossom along the arch
  const garland = [];
  for (let i = 0; i <= 10; i++) { const a = 0.15 + (i / 10) * (Math.PI - 0.3); if (Math.abs(a - HP) < 0.45) continue; garland.push([-Math.cos(a) * w, 5.25 + Math.sin(a) * 1.4, z, 0.5, 0.4, 0.5]); }
  S.F.canopy(garland, { pal: 4, bloom: true, size: 0.6, sway: 0.03 });

  // the road winds on between fences and lamps
  for (const s of [-1, 1]) {
    fenceRun(S, [3.5, 6, 8.5, 11, 13.5].map((v) => [bend(-v) + s * 2.6, -v]), 0xf0e6d8);
    for (const v of [5, 11]) S.at(bend(-v) + s * 3.1, -v - 1, 0, (k) => {
      k.mat(NAVY, 'plain', FX.gloss); k.cyl(0, -0.3, 0, 0.1, 0.06, 3.3, 8);
      k.mat(0xffc070, 'plain', FX.glow); k.ball(0, 3.2, 0, 0.22, 0.24, 0.22, 10, 7);
      k.mat(GOLD, 'plain', FX.gloss); k.lathe(0, 3.4, 0, [[0.12, 0], [0, 0.2]], 6);
    });
  }
  flagstones(S, -1.4, 1.2, 1.6, 0xd8d0c4);

  swingGate(S, w - 0.5, z, (k) => {
    const L = w - 0.5;
    k.mat(NAVY, 'plain', FX.gloss);
    for (const y of [0.3, 1.5]) k.box(L / 2, y, 0, L, 0.08, 0.08, { b: 0.01 });
    for (let i = 0; i <= 8; i++) {
      const x = 0.08 + (i / 8) * (L - 0.16), h = 1.7 + (i / 8) * 0.5;
      k.mat(NAVY, 'plain', FX.gloss); k.cyl(x, 0.15, 0, 0.03, 0.03, h, 5, { top: false });
      k.mat(GOLD, 'plain', FX.gloss); k.ball(x, h + 0.18, 0, 0.06, 0.08, 0.06, 6, 4);
    }
    k.mat(GOLD, 'plain', FX.gloss); k.torus(L / 2, 0.9, 0, 0.35, 0.03, 16, 4);
  });
  S.rect(0, z - 0.6, w, 0.3);
  // a small notice while closed
  S.when(false, S.piece((k) => {
    k.mat(0xf6ecd4, 'plain'); k.box(0, 1.25, z + 0.08, 0.9, 0.6, 0.04, { b: 0.01 });
    k.mat(0xc8402e, 'plain'); k.box(0, 1.42, z + 0.105, 0.7, 0.12, 0.01, { b: 0 });
    k.mat(0x5a5060, 'plain'); for (let i = 0; i < 3; i++) k.box(-0.05, 1.25 - i * 0.1, z + 0.105, 0.6 - i * 0.1, 0.04, 0.01, { b: 0 });
  }));
  // wayfinding at the fork above
  fingerpost(S, 286.2, -135.6, 0.25, 1, 'ROUTE 5');
}

// ---------------- east to Route 9 ----------------
export function eastGate(S) {
  const K = S.K, w = 2.7, z = -1.6, ROCK = 0xa89c8c, WOOD = 0x8a5c3c;
  for (const s of [-1, 1]) {
    const x = s * (w + 0.4);
    boulder(K, x, 1.0, z, 1.0, 1.6, 1.0, ROCK, { moss: 0.6, ry: 0.3 * s });
    boulder(K, x + s * 0.1, 3.0, z - 0.1, 0.85, 1.1, 0.85, mul(ROCK, 1.05), { moss: 0.6 });
    boulder(K, x + s * 1.5, 0.7, z - 0.6, 1.3, 1.3, 1.2, mul(ROCK, 0.95), { moss: 0.7 });
    if (s > 0) boulder(K, x + s * 2.4, 0.3, z + 0.6, 0.8, 0.7, 0.8, ROCK, { moss: 0.6 });
    S.circ(x, z, 1.0, 5); S.circ(x + s * 1.6, z - 0.5, 1.2);
    // timber upright carrying the lintel
    K.mat(WOOD, 'wood'); K.cyl(s * (w - 0.35), -0.3, z + 0.5, 0.2, 0.17, 4.9, 8, { k0: 0.7 });
    K.beam([s * (w - 0.35), 3.4, z + 0.5], [s * (w - 1.3), 4.4, z + 0.5], 0.16, 0.16);
    K.mat(0xdcc08a, 'rope'); for (let i = 0; i < 3; i++) K.cyl(s * (w - 0.35), 3.3 + i * 0.07, z + 0.5, 0.22, 0.22, 0.06, 8, { b: 0 });
    K.mat(0x3d4350, 'plain', FX.gloss); K.rod([s * (w - 0.35), 3.1, z + 0.6], [s * (w - 0.35), 3.1, z + 1.15], 0.03, 0.03, 4);
    lantern(K, s * (w - 0.35), 2.8, z + 1.15, 1.3);
  }
  K.mat(WOOD, 'wood'); K.rod([-w - 1.0, 4.5, z + 0.5], [w + 1.0, 4.5, z + 0.5], 0.24, 0.22, 8, { bottom: true });
  K.push(0, 0, z + 0.5);
  gableRoof(K, { hl: w + 0.6, hd: 0.5, y: 4.8, rise: 0.7, over: 0.4, gover: 0.3, thick: 0.14, col: 0x6a7a58, alt: 0x84905e, trim: 0x5a3c2a, under: WOOD, tw: 0.5, step: 0.35, lite: true, rafters: false });
  K.pop();
  plaque(S, 'ROUTE 9', 0, 3.85, z + 0.75, 2.6, 0.72, { bg: '#5a3a24', fg: '#ffe8b8', edge: '#e0a850' });
  K.mat(0x3d4350, 'plain'); for (const s of [-1, 1]) K.rod([s * 0.9, 4.2, z + 0.72], [s * 0.9, 4.4, z + 0.6], 0.025, 0.025, 4);
  S.F.vine(-w - 0.3, 4.0, z + 0.85, 0, 1, 1.0, 1.6); S.F.vine(w + 0.6, 3.9, z + 0.8, 0, 1, 1.1, 1.8);

  // rocky pass beyond
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const v = -5 - i * 2.4 - (s > 0 ? 1 : 0), u = bend(v) + s * (3.6 + K.rnd(0, 1)), r = 1.0 + i * 0.25 + K.rnd(0, 0.5);
    boulder(K, u, S.gy(u, v) + r * 0.5, v, r, r * 1.2, r, K.vary(ROCK, 0.05), { moss: 0.6 });
  }
  for (const v of [6.5]) S.at(bend(-v) + 2.3, -v, -HP, (k) => {
    k.mat(WOOD, 'wood'); k.box(0, 1.0, 0, 0.18, 2.6, 0.18, { b: 0.03 }); k.box(0, 2.2, 0.3, 0.12, 0.12, 0.8); lantern(k, 0, 1.85, 0.6, 1.2);
  });
  S.rect(0, z - 0.6, w, 0.3);

  // the thicket that bars the way until the Thunder Badge is earned
  const th = new THREE.Group();
  th.add(S.piece((k) => {
    k.mat(0x5e4634, 'wood');
    for (let i = 0; i < count(16, 10); i++) {
      const x0 = k.rnd(-2.4, 2.4), x1 = k.rnd(-2.4, 2.4), h = k.rnd(1.6, 3.2), zz = z + k.rnd(0.5, 0.9);
      limb(k, [[x0, -0.2, zz], [(x0 + x1) / 2 + k.rnd(-0.5, 0.5), h * 0.6, zz + k.rnd(-0.3, 0.3)], [x1, h, zz]], 0.07, 0.015, { n: 5, seg: 4 });
    }
    // ranger's barricade in front
    for (const s of [-1, 1]) { k.mat(WOOD, 'wood'); k.beam([s * 1.6, 0, z + 1.3], [s * 1.6, 1.1, z + 0.9], 0.1); k.beam([s * 1.6, 0, z + 0.5], [s * 1.6, 1.1, z + 0.9], 0.1); }
    for (let i = 0; i < 8; i++) { k.mat(i % 2 ? 0xf6f0e0 : 0xe8a020, 'plain'); k.box(-1.75 + i * 0.5, 0.95, z + 1.0, 0.5, 0.24, 0.06, { b: 0 }); }
  }));
  th.add(leaves('thicket', (L) => L.canopy([[-1.6, 1.1, z, 1.3, 1.2, 0.9], [0, 1.4, z - 0.2, 1.5, 1.5, 1.0], [1.6, 1.1, z, 1.3, 1.2, 0.9], [0.7, 2.6, z - 0.2, 1.1, 0.8, 0.8], [-0.9, 2.5, z, 1.0, 0.8, 0.8]], { pal: 2, size: 0.8, sway: 0.04, bias: 0.05, flowers: [0xe85a6a, 0xff8a7a], nf: 4 })));
  S.when(false, th);
  // cut stumps once cleared
  S.when(true, S.piece((k) => {
    for (const [x, zz, r] of [[-1.9, z - 0.6, 0.14], [1.8, z - 0.9, 0.12], [-1.6, z - 1.6, 0.1], [2.0, z + 0.1, 0.1]]) {
      k.mat(0x5e4634, 'wood'); k.cyl(x, -0.2, zz, r * 1.2, r, 0.5, 7); k.mat(0xe8c890, 'plain'); k.cyl(x, 0.3, zz, r * 0.9, r * 0.9, 0.01, 7, { b: 0 });
    }
  }));
  board(S, -3.9, 0.9, 0.4, 'ROCK TUNNEL', { w: 2.0, h: 0.6, y: 1.5, bg: '#5a3a24', fg: '#ffe8b8', edge: '#e0a850', roof: 0x6a7a58 });
}
