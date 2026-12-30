import { coneRoof, archWindow, roundWindow, gableRoof, gableFill, stone as block } from '../../../../../hd/town/parts.js';
import { dome } from '../../../../../hd/world/civic/common.js';
import { BADGES } from '../../../../../data.js';
import { SCENERY } from '../../layout/route23.js';
import { L, CFX, seg, count, mul, gold, iron, stone, masonry, lantern, HP, TAU, archWall, archivolt, wedges, quoins, merlons, pillar, finial, crest, plaque, banner, flagPole, fireBowl, disc } from './kit.js';
import { badge } from './badges.js';

// Inner face of the grand League gate, in the same stone, indigo and gold as its outer face on Route 22.

function relief(K, x0, x1, y0, y1, z, n) {
  for (let i = 0; i < count(n); i++) {
    const w = K.rnd(1.0, 1.8), h = 0.6;
    block(K, K.rnd(x0 + w / 2, x1 - w / 2), y0 + Math.floor(K.rnd(0, (y1 - y0) / h)) * h + h / 2, w, h - 0.05, 0.08, K.pick([0xd8ccb6, 0xc8bba4, 0xe2d8c4]), z);
  }
}

function doorLeaf(K, s, w, h) {
  // the leaf's top follows half of the arch: highest at the free edge
  const top = [[0, 0], [s * w, 0], ...Array.from({ length: 9 }, (_, i) => { const a = HP - (i / 8) * HP; return [s * (w - Math.cos(a) * w), h - w + Math.sin(a) * w]; })];
  K.mat(L.door, 'boards'); K.extrude(top, -0.15, 0.15, { b: 0.03, swap: true });
  for (const f of [-1, 1]) {
    for (const [py, ph] of [[0.8, 2.2], [3.6, 2.2]]) {
      K.mat(mul(L.door, 0.75), 'wood'); K.box(s * w / 2, py + ph / 2, f * 0.16, w - 1.1, ph, 0.06, { b: 0.02 });
      gold(K);
      for (const q of [-1, 1]) { K.box(s * w / 2, py + ph / 2 + (q * ph) / 2, f * 0.2, w - 1.0, 0.12, 0.08, { b: 0.02 }); K.box(s * w / 2 + q * (w - 1.1) / 2, py + ph / 2, f * 0.2, 0.12, ph, 0.08, { b: 0.02 }); }
      K.rbox(s * w / 2, py + ph / 2, f * 0.22, 0.8, 0.8, 0.08, 0, 0, 0.785, { b: 0.03 });
    }
    K.torus(s * (w - 0.3), 3.3, f * 0.3, 0.25, 0.06, 12, 5);
  }
}

export function buildGate(B) {
  const { x, z } = SCENERY.gate, y0 = B.h(x, z - 3);
  B.court(x, z - 12, 8.6);
  B.landmark('gate', x, y0, z, Math.PI, (C) => {
    const { K } = C, r = 4.2, sy = 6.4, bw = 10, bh = 16.5, dep = 10;
    // ---- passage ----
    masonry(K, L.stone); archWall(K, r, sy, bh, bw, -dep, 0, { n: 20, y0: -2 });
    K.mat(0xb8ae9e, 'masonry'); K.us *= 0.8; K.box(0, -0.45, -dep / 2 - 1, r * 2, 1.0, dep + 4, { b: 0 });
    K.mat(L.red, 'cloth'); K.box(0, 0.07, -dep / 2 + 0.5, 3.4, 0.04, dep + 3, { b: 0 });
    gold(K); for (const s of [-1, 1]) K.box(s * 1.6, 0.095, -dep / 2 + 0.5, 0.14, 0.02, dep + 3, { b: 0 });
    for (const rz of [-2.5, -5.5, -8.5]) { stone(K, L.warm); archivolt(K, r, sy, rz, 0.5, 0.7, { y0: 0 }); }
    // the road carries on through the gate toward Route 22
    masonry(K, L.warm); archWall(K, r, sy, bh, 8, -20, -dep, { n: 16, y0: -2 });
    K.mat(0xc8b8a0, 'masonry'); K.us *= 0.8; K.box(0, -0.47, -35, 7, 1.0, 50, { b: 0 });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { stone(K, L.stone); K.box(s * 5, 1.5, -24 - i * 9, 0.8, 3.4, 0.8, { b: 0.05 }); finial(K, s * 5, 3.2, -24 - i * 9, 0.8); }
    // raised portcullis
    iron(K);
    for (let i = -6; i <= 6; i++) { const px = i * 0.62, t = sy + Math.sqrt(Math.max(0, r * r - px * px)); if (t > 7.6) { K.box(px, (7.4 + t) / 2, -1.2, 0.14, t - 7.4, 0.14, { b: 0 }); K.lathe(px, 7.4, -1.2, [[0, -0.4], [0.1, 0]], 4); } }
    K.box(0, 7.7, -1.2, 7.8, 0.16, 0.18, { b: 0 }); K.box(0, 9.0, -1.2, 6.4, 0.16, 0.18, { b: 0 });
    for (const s of [-1, 1]) {
      // doors stand open against the passage walls
      K.push(s * (r - 0.35), 0.05, -4.2, s * 1.45); doorLeaf(K, -s, r - 0.1, sy + r - 0.2); K.pop();
      for (const lz of [-2.6, -7]) { iron(K); K.rod([s * r, 5.2, lz], [s * (r - 0.7), 5.2, lz], 0.05, 0.05, 4); lantern(K, s * (r - 0.7), 4.8, lz, 1.8, L.iron); B.glow(K, s * (r - 0.8), 4.8, lz, 1.8); }
      C.rect(s * (r + 6.5), -4, 6.5, 6, 0, 20);
    }
    C.rect(0, -dep + 2, r, 1, 0, 20);

    // ---- facade ----
    for (const s of [-1, 1]) {
      masonry(K, L.dark, 0.7); K.box(s * (r + 3.1), 0.2, 0.6, 6.0, 2.6, 2.6, { b: 0.08, ao: 0.3 });
      stone(K, L.warm); K.box(s * (r + 3.1), 1.6, 0.6, 6.2, 0.3, 2.8, { b: 0.06 });
      relief(K, s < 0 ? -bw : 5.5, s < 0 ? -5.5 : bw, 2, 12, 0, 12);
      for (const cx of [6.6, 9.2]) pillar(K, s * cx, 1.75, 1.1, 0.55, 10.9);
      banner(C, s * 7.9, 12.0, 2.0, 2.0, 8, L.red, { amp: 0.14, one: true, back: 2 });
      // brazier on a cheek wall
      masonry(K, L.warm); K.box(s * 5.6, 0.6, 3.4, 1.5, 2.2, 1.8, { b: 0.08, ao: 0.3 });
      stone(K, L.stone); K.box(s * 5.6, 1.8, 3.4, 1.7, 0.22, 2.0, { b: 0.05 });
      fireBowl(B, K, s * 5.6, 1.9, 3.4, 0.75);
      C.rect(s * 5.6, 3.4, 0.8, 0.9);
    }
    gold(K); archivolt(K, r + 0.15, sy, 0.25, 0.35, 0.6, { y0: 0 });
    wedges(K, r + 0.3, sy, 0, 1.1, 0.6, L.pale, { n: 17 });
    stone(K, L.warm); archivolt(K, r + 1.6, sy, 0.15, 0.4, 0.5);
    // entablature
    stone(K, L.warm); K.box(0, 13.4, -4.2, bw * 2 + 0.8, 1.5, 12.4, { b: 0.1 });
    gold(K); K.box(0, 14.25, -4.2, bw * 2 + 1.0, 0.25, 12.6, { b: 0.05 });
    stone(K, L.pale); K.box(0, 14.65, -4.2, bw * 2 + 1.6, 0.6, 13.2, { b: 0.12 });
    plaque(C, 'POKÉMON LEAGUE', 0, 13.5, 1.95, 12.5, 1.9);
    BADGES.slice(0, 8).forEach(([id], i) => {
      const bx = (i - 3.5) * 2.1;
      K.mat(L.roofD, 'plain', CFX.enamel); disc(K, bx, 15.75, 0.0, 0.78, 0.15, 16);
      gold(K); K.torus(bx, 15.75, 0.15, 0.78, 0.08, 16, 5);
      badge(K, id, bx, 15.75, 0.15, 0.55);
    });
    stone(K, L.pale); K.box(0, bh + 0.2, -5, bw * 2 + 1.2, 0.6, 11.2, { b: 0.12 });

    // ---- upper hall ----
    const uy = bh + 0.5;
    masonry(K, L.stone); K.box(0, uy + 3, -5, 13, 6, 8, { b: 0.1, ao: 0.15 });
    for (const s of [-1, 1]) quoins(K, s * 6.5, -1, uy, uy + 6, s, 1);
    merlons(K, -bw, -6.8, uy, -0.2, 0.9, 0.9, 0.7); merlons(K, 6.8, bw, uy, -0.2, 0.9, 0.9, 0.7);
    K.push(0, 0, -1);
    for (const wx of [-4.4, 4.4]) archWindow(K, wx, uy + 1.2, 1.6, 3.4, { trim: L.warm, lit: true, key: L.gold });
    K.pop();
    crest(K, 0, uy + 3.0, -1, 1.15);
    stone(K, L.pale); K.box(0, uy + 6.2, -5, 14, 0.6, 9, { b: 0.1 });
    K.push(0, 0, -5, HP);
    const R1 = gableRoof(K, { col: L.roof, alt: L.roof2, ridge: L.gold, trim: L.gold, barge: L.pale, under: L.roofD, tw: 1.0, step: 0.8, th: 0.12, lite: true, rafters: false, rr: 0.3, hl: 4.2, hd: 6.7, y: uy + 6.5, rise: 5.5, over: 0.8, gover: 0.8, thick: 0.4, flare: 0.35, sagY: 0 });
    K.pop();
    K.push(0, 0, -0.8); K.mat(L.warm, 'stone'); gableFill(K, R1, 6.5, uy + 6.5, 4); roundWindow(K, 0, uy + 8.4, 1.1, { trim: L.gold, lit: true, spokes: true }); K.pop();
    // dome behind
    masonry(K, L.stone); K.cyl(0, uy - 2, -15, 6.5, 6.5, 15, 20);
    dome(K, 0, uy + 13.2, -15, 6.6, 7.5, { col: L.roof, ribs: 12, rib: L.gold, base: L.gold, rw: 0.14 });
    finial(K, 0, uy + 20.3, -15, 4);

    // ---- towers and curtain walls ----
    for (const s of [-1, 1]) {
      const tx = s * 13.5, tz = -3.5, tr = 4.2, th = 24, n = seg(28, 16);
      masonry(K, L.dark); K.lathe(tx, -3, tz, [[tr + 0.9, 0, 0.6], [tr + 0.75, 4, 0.8], [tr + 0.3, 7, 1]], n);
      masonry(K, L.stone); K.lathe(tx, 4, tz, [[tr + 0.1, 0, 0.82], [tr + 0.05, 8, 0.95], [tr, th - 6, 1.0], [tr + 0.6, th - 5, 0.85], [tr + 0.7, th - 4]], n);
      stone(K, L.warm); for (const y of [4, 12, 18.5]) K.lathe(tx, y - 0.15, tz, [[tr - 0.1, 0, 0.7], [tr + 0.3, 0.2], [tr + 0.3, 0.65, 1.05], [tr - 0.1, 0.8]], n);
      gold(K); K.lathe(tx, th - 0.1, tz, [[tr + 0.6, 0], [tr + 0.85, 0.08], [tr + 0.85, 0.35], [tr + 0.5, 0.4]], n);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; stone(K, L.warm); K.rbox(tx + Math.cos(a) * (tr + 0.15), th - 2.2, tz + Math.sin(a) * (tr + 0.15), 0.6, 1.0, 0.6, 0, -a, 0, { b: 0.06 }); }
      for (const [a, y] of [[0, 13.6], [s * 1.2, 13.6], [s * 0.6, 19.6], [-s * 0.5, 19.6]]) {
        K.push(tx + Math.sin(a) * (tr - 0.02), 0, tz + Math.cos(a) * (tr - 0.02), a);
        archWindow(K, 0, y, 1.3, y > 19 ? 1.9 : 3.4, { trim: L.warm, lit: true, key: L.gold, bars: 1 }); K.pop();
      }
      banner(C, tx, 11.6, tz + tr + 0.55, 2.8, 7, L.roof, { amp: 0.18, one: true, back: 0.8 });
      coneRoof(K, tx, th + 0.3, tz, tr + 1.3, 12, { seg: 20, col: L.roof, alt: L.roof2, flare: 0.6, tw: 1.1, step: 0.9, th: 0.12, lite: true, under: L.roofD });
      flagPole(C, tx, th + 12.5, tz, 4.5, 4, L.red);

      let prev = [s * 16, -4];
      for (let i = 1; i <= 5; i++) {
        const nx = s * (16 + i * 6), nz = -4 + i * i * 0.3, mx = (prev[0] + nx) / 2, mz = (prev[1] + nz) / 2;
        const len = Math.hypot(nx - prev[0], nz - prev[1]), a = Math.atan2(-(nz - prev[1]), nx - prev[0]);
        const gy = C.gy(mx, mz), top = Math.max(10 - i * 0.6, gy + 6);
        K.push(mx, 0, mz, a); C.W.push(mx, 0, mz, a);
        masonry(K, L.warm); K.box(0, (top + gy - 4) / 2, 0, len + 0.4, top - gy + 4, 3, { b: 0.08, ao: 0.35 });
        stone(K, L.pale); K.box(0, top, 0, len + 0.5, 0.5, 3.6, { b: 0.08 });
        for (const q of [-1, 1]) merlons(K, -len / 2, len / 2, top + 0.2, q * 1.4, 1.1, 1.0, 0.6);
        const f = s > 0 ? 0 : Math.PI; K.push(0, 0, 0, f); C.W.push(0, 0, 0, f);
        relief(K, -len / 2, len / 2, gy + 0.5, top - 1, 1.5, 7);
        masonry(K, L.dark); K.box(0, gy - 0.5, 1.6, len + 0.4, 3.4, 0.5, { b: 0.1, ao: 0.4 }); K.box(0, (top * 0.7 + gy - 3) / 2, 1.8, 1.3, top * 0.7 - gy + 3, 1.0, { b: 0.08, ao: 0.3 });
        if (i % 2) banner(C, 1.7, top - 0.6, 2.5, 1.5, 4.2, i === 1 ? L.red : L.roof, { amp: 0.15, one: true, back: 1 });
        K.pop(); C.W.pop(); K.pop(); C.W.pop();
        C.block(mx, mz, 4.5);
        prev = [nx, nz];
        if (i === 5) {
          const by = C.gy(nx, nz);
          masonry(K, L.stone); K.cyl(nx, by - 4, nz, 3.2, 2.9, top - by + 8, 20, { k0: 0.7 });
          stone(K, L.warm); K.cyl(nx, top + 3.6, nz, 3.4, 3.4, 0.6, 20);
          coneRoof(K, nx, top + 4.3, nz, 3.9, 6.5, { seg: 16, col: L.roof, alt: L.roof2, flare: 0.5, tw: 1.0, step: 0.8, lite: true, under: L.roofD });
        }
      }
      C.block(s * 13, -4, 8);
    }
    C.block(0, -6, 12); C.block(0, -15, 12); for (let d = 20; d < 60; d += 6) C.block(0, -d, 7);
  });
  B.lintel(x, z + 5, 4.5, 6, y0 + 7, y0 + 50);
}
