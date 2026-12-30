import * as THREE from 'three';
import { beacon } from '../../../../../hd/world/regions/cape/fx.js';
import { FX, CFX, curve, sag, archPts, parts, tp, c, cp, pp, lobsterPot, rowboat, trawler, sailboat, buoy, piling, HP, TAU, seg, V, STONES, BLOOM } from './lib.js';
import { planter, anchor, bollard, coil, lifeRing, netFrame, cargo, box, luggage, lamp, bannerMast, bench, roundBed, stall, bunting, board } from './props.js';
import { cheapRoof } from './houses.js';
import { PIER, LIGHTHOUSE } from '../../layout/vermilion.js';
import { WY, TY, WALL } from '../../look/vermilion-plan.js';

const enamel = (K, col) => K.mat(col, 'plain', CFX.enamel);
const metal = (K, col = V.iron) => K.mat(col, 'plain', FX.gloss);
const JETTY = { x: -32, z0: 28, z1: 42, hw: 2 };
const DECKS = [[PIER.x - PIER.hw, PIER.x + PIER.hw], [JETTY.x - JETTY.hw, JETTY.x + JETTY.hw]];

/** Foam strip along a polyline, spreading to the left of travel. */
export function foamLine(F, pts, width = 1.5, k = 1) {
  const base = F.p.length / 3;
  pts.forEach(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    for (const v of [0, 1]) { const o = -0.3 + v * (width + 0.3); F.p.push(x + nx * o, F.wy + 0.04, z + nz * o); F.d.push(v, k); }
    if (i) { const q = base + i * 2; F.i.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); }
  });
}

function seawall(X) {
  const { x0, x1, z } = WALL;
  X.chunk((C, K) => {
    const len = x1 - x0, cx = (x0 + x1) / 2;
    K.mat(0x8a7a68, 'stone'); K.box(cx, TY - 3.1, z - 1.0, len, 6.0, 2.0, { b: 0, skip: 'y' });
    // coursed face, weed-dark at the waterline
    K.push(0, 0, z);
    const n0 = K.n;
    c.ashlarWall(K, x0, x1, WY - 1.2, TY - 0.25, { cols: STONES, col: V.stone, row: 0.55, aspect: 2.4, d: 0.12, bev: 0.08, mortar: false });
    const weed = [0.05, 0.09, 0.05];
    for (let i = n0; i < K.n; i++) { const t = Math.min(1, Math.max(0, (K.P[i * 3 + 1] - WY + 0.1) / 0.9)); for (let k = 0; k < 3; k++) K.C[i * 3 + k] = weed[k] + (K.C[i * 3 + k] - weed[k]) * t; }
    K.pop();
    // coping stones
    const n = Math.round(len / 1.6);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * len) / n;
      if (DECKS.some(([a, b]) => x > a - 0.5 && x < b + 0.5)) continue;
      K.mat(K.vary(V.stoneLight, 0.05), 'stone'); K.box(x, TY - 0.1, z - 0.55, len / n - 0.04, 0.4, 1.6, { b: 0.06, skip: 'y' });
    }
    // bastions at both ends
    for (const [bx, s] of [[x0, -1], [x1, 1]]) {
      const bz = z - 1.5;
      K.mat(V.stone, 'masonry'); K.lathe(bx, WY - 4, bz, [[4.6, 0, 0.5], [4.2, 4, 0.7], [4.0, 5.2], [4.0, 5.6]], seg(24, 14));
      K.mat(V.stoneLight, 'stone'); K.lathe(bx, TY + 0.3, bz, [[4.0, 0], [4.3, 0.1], [4.3, 0.5], [3.6, 0.5], [3.6, 0.1, 0.7], [0, 0.1, 0.9]], seg(24, 14));
      // harbour light
      K.push(bx + s * 0.8, TY + 0.4, bz + 0.8);
      enamel(K, V.white); K.lathe(0, 0, 0, [[1.3, 0, 0.8], [1.2, 0.6], [0.8, 1.0], [0.6, 5]], 12);
      enamel(K, s < 0 ? V.red : 0x3a8a5a); K.lathe(0, 2.2, 0, [[0.77, 0], [0.7, 1.4]], 12);
      metal(K, V.navy); K.lathe(0, 5, 0, [[0.6, 0], [1.0, 0.2], [1.0, 0.4], [0, 0.4]], 12);
      K.mat(s < 0 ? 0xff5040 : 0x60ff90, 'plain', CFX.pulse); K.cyl(0, 5.4, 0, 0.45, 0.45, 0.9, 10);
      enamel(K, s < 0 ? V.red : 0x3a8a5a); K.lathe(0, 6.3, 0, [[0.7, 0], [0, 0.9]], 10);
      K.pop();
      X.circ(bx, bz, 4.0);
      X.foam.ellipse(bx, bz, 4.2, 4.2, 1.8);
    }
    // fenders, rings and ladders
    for (let x = x0 + 6; x < x1 - 4; x += 7) {
      if (DECKS.some(([a, b]) => x > a - 2 && x < b + 2)) continue;
      K.mat(V.woodDark, 'wood'); K.box(x, TY - 1.2, z + 0.25, 0.35, 2.6, 0.3, { b: 0.04 });
      K.mat(0x2a2c34); K.torus(x + 2.5, WY + 0.55, z + 0.3, 0.4, 0.16, 10, 5);
      K.mat(V.rope, 'rope'); K.tube([[x + 2.5, WY + 0.95, z + 0.3], [x + 2.5, TY + 0.1, z + 0.2]], 0.025, 3);
    }
    for (const x of [-20, 28]) { metal(K); for (const s of [-0.3, 0.3]) K.tube(curve([[x + s, WY - 1, z + 0.25], [x + s, TY, z + 0.25], [x + s, TY + 0.8, z + 0.1], [x + s, TY + 0.1, z - 0.4]], 8), 0.035, 4); for (let y = WY; y < TY; y += 0.3) K.rod([x - 0.3, y, z + 0.25], [x + 0.3, y, z + 0.25], 0.025, 0.025, 4); }

    // bollards and chains along the edge
    const bz = z - 0.75;
    let prev = null, i = 0;
    for (let x = x0 + 5; x <= x1 - 5; x += 4.5, i++) {
      if (DECKS.some(([a, b]) => x > a - 0.8 && x < b + 0.8)) { prev = null; continue; }
      K.push(x, TY + 0.1, bz); bollard(K, 1.05); K.pop();
      if (prev !== null) { metal(K, 0x3a4050); K.tube(sag([prev, TY + 0.65, bz], [x, TY + 0.65, bz], 0.35, 8), 0.035, 4); }
      if (i % 5 === 2) cp.gull(K, x, TY + 0.95, bz, i * 1.7, 1.4);
      prev = x;
    }
  }, { name: 'seawall' });
  const pts = []; for (let x = x0; x <= x1; x += 4) pts.push([x, z + 0.1]);
  foamLine(X.foam, pts, 1.6, 0.8);
}

function planks(K, x, z0, z1, hw, y) {
  const n = Math.round((z1 - z0) / (c.Q < 0.6 ? 0.8 : 0.42)), st = (z1 - z0) / n, cols = [0xc4925e, 0xb5824f, 0xcc9c68, 0xba8a58];
  K.mat(0x5a3c28, 'wood'); K.box(x, y - 0.2, (z0 + z1) / 2, hw * 2, 0.2, z1 - z0, { b: 0 });
  for (let i = 0; i < n; i++) {
    const z = z0 + (i + 0.5) * st, cut = hw > 3 ? K.rnd(-hw * 0.5, hw * 0.5) : null;
    for (const [a, b] of cut === null ? [[-hw, hw]] : [[-hw, cut], [cut, hw]]) {
      K.mat(K.vary(K.pick(cols), 0.07), 'wood'); K.box(x + (a + b) / 2, y - 0.06 + K.rnd(-0.006, 0.006), z, b - a - 0.02, 0.12, st - 0.03, { b: 0.015, skip: 'y' });
    }
  }
}

function pier(X) {
  const { x, z0, z1, hw } = PIER, y = TY;
  X.chunk((C, K) => {
    planks(K, x, z0, z1, hw + 0.3, y);
    // red carpet down the middle
    K.mat(0xb82a2a, 'cloth'); K.box(x, y + 0.012, (z0 + z1) / 2, 2.2, 0.02, z1 - z0, { b: 0, skip: 'y' });
    K.mat(V.gold, 'cloth'); for (const s of [-1, 1]) K.box(x + s * 1.0, y + 0.016, (z0 + z1) / 2, 0.08, 0.02, z1 - z0, { b: 0, skip: 'y' });
    // fascia and kerb
    for (const s of [-1, 1]) {
      K.mat(V.woodDark, 'wood'); K.box(x + s * (hw + 0.35), y - 0.3, (z0 + z1) / 2 + 2, 0.25, 0.6, z1 - z0 - 4, { b: 0.03, grain: 2 });
      K.mat(V.white, 'wood'); K.box(x + s * (hw + 0.25), y + 0.08, (z0 + z1) / 2 + 2, 0.3, 0.16, z1 - z0 - 4, { b: 0.03, grain: 2 });
    }
    K.mat(V.woodDark, 'wood'); K.box(x, y - 0.3, z1 + 0.1, hw * 2 + 0.9, 0.6, 0.25, { b: 0.03 });
    // piles, rails and lamps
    const bays = 5, za = WALL.z + 0.6, st = (z1 - za) / bays;
    for (let i = 0; i <= bays; i++) {
      const z = za + i * st;
      K.mat(V.woodDark, 'wood'); K.box(x, y - 0.6, z, hw * 2 + 1.4, 0.35, 0.35, { b: 0 });
      for (const s of [-1, 1]) {
        const px = x + s * (hw + 0.65);
        piling(K, px, z, WY - 4, y + 1.3, 0.28, WY);
        enamel(K, V.navy); K.cyl(px, y + 1.0, z, 0.3, 0.3, 0.35, 8);
        K.mat(V.rope, 'rope'); K.cyl(px, y + 0.5, z, 0.31, 0.31, 0.2, 8, { top: false });
        X.foam.ellipse(px, z, 0.35, 0.35, 0.7, 0, 0.7);
        if (i < bays) {
          K.mat(V.white, 'wood'); K.box(px, y + 1.05, z + st / 2, 0.12, 0.12, st, { b: 0.02, grain: 2 });
          K.mat(V.rope, 'rope'); for (const h of [0.45, 0.78]) K.tube(sag([px, y + h, z], [px, y + h, z + st], 0.12, 6), 0.035, 4);
          if (i % 2 === (s > 0 ? 1 : 0)) { K.push(px + s * 0.1, y + 0.65, z + st / 2, s * HP); lifeRing(K, 0, 0, 0, 0.36); K.pop(); }
        }
        if (i % 2 === 0 && i < bays) {
          K.push(px, y + 1.3, z); metal(K, V.navy); K.cyl(0, 0, 0, 0.1, 0.07, 3.4, 8);
          metal(K, V.gold); K.ball(0, 3.5, 0, 0.14, 0.14, 0.14, 8, 6);
          metal(K, V.navy); K.tube(curve([[0, 2.6, 0], [-s * 0.4, 3.1, 0], [-s * 0.8, 2.95, 0]], 5), 0.035, 4);
          parts.lantern(K, -s * 0.8, 2.6, 0, 1.4, V.navy); K.pop();
          c.banner(C, px - s * 0.55, y + 3.7, z, 0.7, 1.5, i % 4 ? V.navy : V.red, { trim: V.cream, amp: 0.1 });
        }
        if (i === 3 && s < 0) cp.gull(K, px, y + 1.35, z, 0.8, 1.4);
      }
      if (i % 2 === 0 && i < bays && i > 0) bunting(C, [x - hw - 0.65, y + 4.7, z], [x + hw + 0.65, y + 4.7, z], 0.6);
    }
    // luggage waiting by the rail, clear of the sailor
    for (const [px, pz, r] of [[x - hw + 0.6, 37.5, HP], [x + hw - 0.6, 35, -HP]]) { K.push(px, y, pz, r); luggage(K); K.pop(); X.rect(px, pz, 0.45, 1.3); }
    K.push(x - hw + 0.6, y, 44); box(K, 0, 0, 0, 0.9, 0.1); box(K, 0, 0, 1.0, 0.7, 0.3); box(K, 0, 0.9, 0.1, 0.6, 0.5); K.pop(); X.rect(x - hw + 0.6, 44.4, 0.5, 1.0);

    // boarding arch at the head of the pier
    const az = z0 + 3.2, aw = hw + 0.9;
    for (const s of [-1, 1]) {
      const px = x + s * aw;
      K.mat(V.stoneLight, 'stone'); K.box(px, y + 0.5, az, 1.3, 1.6, 1.3, { b: 0.06, ao: 0.3 });
      K.mat(V.brick, 'masonry'); K.us *= 2.4; K.box(px, y + 3.2, az, 0.9, 4.2, 0.9, { b: 0.04, grain: 0 });
      K.mat(V.stoneLight, 'stone'); K.box(px, y + 5.4, az, 1.3, 0.35, 1.3, { b: 0.05 });
      parts.lantern(K, px, y + 6.1, az, 2.2, V.navy);
      X.rect(px, az, 0.65, 0.65);
    }
    metal(K, V.navy);
    const arch = (o) => Array.from({ length: 17 }, (_, i) => { const t = i / 16 * 2 - 1; return [x + t * aw, y + 5.0 + (1 - t * t) * 1.3 + o, az]; });
    K.tube(arch(0), 0.12, 6); K.tube(arch(0.9), 0.1, 6);
    for (let i = 1; i < 16; i++) { const a = arch(0)[i], b = arch(0.9)[i + (i % 2 ? 1 : -1)]; if (Math.abs(a[0] - x) > 2.6) K.rod(a, b, 0.04, 0.04, 4); }
    for (const r of [0, Math.PI]) {
      K.push(x, y + 6.3, az, r);
      if (!r) { enamel(K, V.navy); K.box(0, 0, 0, 6.0, 1.5, 0.3, { b: 0.08 }); anchor(K, 0, 0.8, 0, 0.8, V.gold); }
      c.sign(C, 'S.S. ANNE', 0, 0, 0.15, 5.6, 1.2, { bg: '#22365e', fg: '#ffd060', edge: '#f2b83c', f: 0, style: 'serif', track: 0.08, size: 0.85, px: 160 });
      K.pop();
    }

    // fishing jetty
    const J = JETTY;
    planks(K, J.x, J.z0, J.z1, J.hw + 0.15, y);
    for (const s of [-1, 1]) {
      K.mat(V.woodDark, 'wood'); K.box(J.x + s * (J.hw + 0.1), y - 0.3, (J.z0 + J.z1) / 2 + 1.5, 0.2, 0.3, J.z1 - J.z0 - 3, { b: 0, grain: 2 });
      for (let i = 0; i <= 3; i++) {
        const px = J.x + s * (J.hw + 0.3), pz = WALL.z + 1 + i * ((J.z1 - WALL.z - 1) / 3);
        piling(K, px, pz, WY - 4, y + (i === 3 ? 2.2 : 0.9), 0.2, WY);
        X.foam.ellipse(px, pz, 0.25, 0.25, 0.6, 0, 0.7);
        if (i < 3 && s < 0) { K.mat(V.rope, 'rope'); K.tube(sag([px, y + 0.8, pz], [px, y + 0.8, pz + (J.z1 - WALL.z - 1) / 3], 0.3, 6), 0.035, 4); }
        if (i === 3) { metal(K); K.tube(curve([[px, y + 2, pz], [px - s * 0.3, y + 2.5, pz], [px - s * 0.6, y + 2.4, pz]], 5), 0.03, 4); parts.lantern(K, px - s * 0.6, y + 2.1, pz, 1.1); }
        if (i === 1 && s > 0) cp.gull(K, px, y + 0.9, pz, 2, 1.4);
      }
    }
    // the guru's tackle sits on a side stage off the walkway
    K.mat(V.deck, 'planks'); K.box(J.x + J.hw + 1.3, y - 0.25, J.z1 - 2.5, 2.2, 0.15, 4, { b: 0.02 });
    for (const q of [-1, 1]) piling(K, J.x + J.hw + 2.3, J.z1 - 2.5 + q * 1.9, WY - 4, y + 0.3, 0.16, WY);
    K.push(J.x + J.hw + 1.3, y - 0.17, J.z1 - 2.5);
    K.push(0.3, 0, 0.8, 0.6); cp.castRod(K, 3.4); K.pop();
    K.push(-0.4, 0, 1.2); cp.bucket(K, V.red); K.pop();
    K.push(0.2, 0, -0.4); cp.stool(K); K.pop();
    K.push(0.3, 0, -1.3, 0.2); tp.crate(K, 0.7); K.pop();
    K.push(-0.5, 0, -1.2); lobsterPot(K); K.pop();
    K.pop();
    K.push(J.x - 1.2, y, J.z1 - 0.3, -0.3); cp.castRod(K, 3.0); K.pop();
  }, { name: 'pier' });
}

/** Dockside crane; the jib reaches toward +Z. */
function crane(C) {
  const { K } = C, col = V.red;
  K.mat(V.stone, 'stone'); K.cyl(0, -0.5, 0, 2.2, 2.0, 1.5, 8);
  enamel(K, V.navy);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785, b = a + HP; K.beam([Math.cos(a) * 1.6, 1, Math.sin(a) * 1.6], [Math.cos(a) * 0.8, 6, Math.sin(a) * 0.8], 0.3); K.beam([Math.cos(a) * 1.5, 1.5, Math.sin(a) * 1.5], [Math.cos(b) * 1.0, 4.8, Math.sin(b) * 1.0], 0.14, 0.14, { b: 0 }); }
  K.cyl(0, 5.8, 0, 1.5, 1.5, 0.5, 12);
  C.spin(0, 6.3, 0, [0, 1, 0], 0.15, (S) => {
    enamel(S, col); S.box(0, 1.3, -0.6, 2.6, 2.6, 3.6, { b: 0.1 });
    enamel(S, V.cream); S.box(0, 2.75, -0.6, 2.9, 0.3, 3.9, { b: 0.08 });
    parts.glass(S, [[-0.9, 1.2], [0.9, 1.2], [0.9, 2.2], [-0.9, 2.2]], 1.22);
    metal(S, 0x4a505c); S.box(0, 1.0, -3.0, 2.4, 1.8, 1.2, { b: 0.08 });
    enamel(S, col);
    const tip = [0, 9, 10];
    for (const s of [-0.7, 0.7]) { S.beam([s, 0.8, 1], [s * 0.4, tip[1], tip[2]], 0.25); S.beam([s, 2.2, 1], [s * 0.4, tip[1] + 0.4, tip[2]], 0.2); for (let i = 0; i < 6; i++) { const t = i / 6, u = (i + 1) / 6; S.beam([s * (1 - 0.6 * t), 0.8 + 8.2 * t, 1 + 9 * t], [s * (1 - 0.6 * u), 2.2 + 7.2 * u, 1 + 9 * u], 0.1, 0.1, { b: 0 }); } }
    S.beam([0, 2.8, -1], [0, 6.5, -0.5], 0.3);
    S.mat(0x30343c); S.tube([[0, 6.5, -0.5], tip], 0.04, 3); S.tube([[0, 6.5, -0.5], [0, 2.8, -2.4]], 0.04, 3);
    S.tube([tip, [0, 1.5, 10]], 0.04, 3);
    enamel(S, V.gold); S.box(0, 1.4, 10, 0.5, 0.6, 0.4);
    S.mat(V.rope, 'rope'); for (const a of [-1, 1]) for (const b of [-1, 1]) S.rod([0, 1.1, 10], [a * 0.7, 0.2, 10 + b * 0.7], 0.025, 0.025, 3);
    box(S, 0, -1.3, 10, 1.5, 0);
  }, 0.5);
}

function lostPoster(g, w, h, font) {
  g.fillStyle = '#fff3d6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c8382a'; g.font = font('round', h * 0.26); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('LOST PET!', w / 2, h * 0.17);
  // paw print
  g.fillStyle = '#243e70'; const cx = w * 0.25, cy = h * 0.64, r = h * 0.13;
  g.beginPath(); g.ellipse(cx, cy + r * 0.4, r * 1.2, r, 0, 0, 7); g.fill();
  for (const [a, b] of [[-1.3, -0.8], [-0.5, -1.5], [0.5, -1.5], [1.3, -0.8]]) { g.beginPath(); g.arc(cx + a * r, cy + b * r, r * 0.42, 0, 7); g.fill(); }
  g.font = font('sans', h * 0.12); g.textAlign = 'left';
  ['Last seen heading', 'east along the shore.', 'Please ask the sailor!'].forEach((t, i) => g.fillText(t, w * 0.43, h * (0.46 + i * 0.17)));
}

function quayside(X) {
  X.chunk((C, K) => {
    const P = (x, z, r, f, col, o) => X.put(C, x, z, r, f, col, o);
    // cargo by the dockhand
    P(-17.5, 26.5, 0.2, (k) => cargo(k, 0), [1.3, 1.1]);
    P(-21.5, 27, -0.3, (k) => cargo(k, 1), [1.3, 1.1]);
    P(-7.8, 27.6, 0.4, (k) => { tp.barrel(k); k.push(0.8, 0, 0.2); tp.barrel(k, 0.9); k.pop(); k.push(-0.9, 0, 0.1); coil(k); k.pop(); }, [1.3, 0.5]);
    P(-24.5, 27.5, 0, (k) => { lobsterPot(k); k.push(1.1, 0, 0.2, 0.4); lobsterPot(k); k.pop(); k.push(0.4, 0.5, 0.1, 0.2); lobsterPot(k); k.pop(); }, 0.9);
    P(-39.5, 27.2, 0.1, (k, p) => netFrame(p, 3.4), [1.8, 0.3]);
    P(-27, 27.6, 0.3, (k) => { k.push(0, 0.25, 0, HP, 0, 0.1); rowboat(k, V.navyLight, V.cream); k.pop(); }, [1.9, 0.8]);
    // fish market west
    P(-20, 14.2, 0.1, (k, p) => stall(p, V.navyLight, 'fish', 'FRESH FISH'), [1.7, 1.0], { r: 1.2 });
    P(-10.3, 14.3, 0.3, (k, p) => stall(p, V.red, 'shells', 'SHELLS'), [1.7, 1.0], { r: 1.2 });
    // east quay
    P(14.5, 27.5, 0.2, (k) => luggage(k), [1.3, 0.5]);
    P(19, 27.6, 0, (k) => bench(k), [1, 0.35]);
    P(27.5, 25.5, -0.5, (k, p) => board(p, 'NOTICE', { id: 'lost', art: lostPoster }), [1.1, 0.2], { r: 0.8 });
    P(27.2, 27.6, 0.3, (k) => {
      // the sailor's sea bag, a food bowl and a trailing lead
      k.mat(V.navyLight, 'cloth'); k.ball(0, 0.3, 0, 0.55, 0.32, 0.32, 10, 7); k.mat(V.white, 'cloth'); k.push(0, 0.3, 0, 0, 0, HP); k.cyl(0, -0.1, 0, 0.335, 0.335, 0.2, 10, { top: false }); k.pop();
      enamel(k, V.red); k.lathe(-1.0, 0, 0.5, [[0.25, 0], [0.2, 0.12], [0.17, 0.12], [0, 0.05]], 10);
      k.mat(0x8a5a30); k.ball(-1.0, 0.1, 0.5, 0.15, 0.05, 0.15, 6, 3);
      k.mat(V.red, 'rope'); k.tube(curve([[-0.4, 0.05, 0.3], [-0.6, 0.03, 0.9], [0.2, 0.03, 1.2], [0.9, 0.03, 0.9], [1.3, 0.03, 1.3]], 12), 0.025, 4);
    }, 0.5);
    P(33, 27, 0.3, (k) => cargo(k, 2), [1.3, 1.1]);
    P(37.5, 26.8, -0.2, (k) => cargo(k, 3), [1.3, 1.1]);
    P(41.5, 27.5, 0, (k) => { for (let i = 0; i < 3; i++) { k.push(i * 0.75 - 0.7, 0, (i % 2) * 0.5); tp.barrel(k); k.pop(); } }, 1.1);
    P(23.5, 14.3, 0, (k, p) => stall(p, V.ochre, 'fish', 'OYSTERS'), [1.7, 1.0], { r: 1.2 });
    P(42.5, 12.5, -0.4, (k, p) => netFrame(p, 3.2), [1.7, 0.3]);
    // lamps and palms along the promenade
    for (const x of [-27, -12.8, 8.5, 21.2, 28.5, 40]) P(x, 17.3, 0, (k) => lamp(k), 0.25, { r: 0.2, slack: 1.2 });
    for (const [x, z] of [[-42.8, 15.5], [-16, 13.5], [27, 13.8], [38.5, 13.2]]) if (P(x, z, 0, (k) => roundBed(k, 1.2, BLOOM[Math.abs(x | 0) % 5], true), 1.25, { r: 1.0 })) X.palm(x, z, 0.8, 1.2 + x * 0.1, { y: TY + 0.45 });
    // banner masts flanking the pier
    for (const x of [-3.2, 12.8]) P(x, 28.2, 0, (k, p) => bannerMast(p, 5.5, x < 0 ? V.red : V.navy), 0.3, { r: 0.2, slack: 1.5 });
    // anchor monument at the west end
    P(-43, 26.8, 0.6, (k) => { k.mat(V.stone, 'stone'); k.box(0, 0.3, 0, 2.2, 0.8, 1.2, { b: 0.06, ao: 0.3 }); anchor(k, 0, 0.75, 0, 1.3, V.iron, FX.gloss, 0.15); }, [1.1, 0.6]);
    // planters and benches edging the promenade
    for (const [i, x] of [-36, -24.5, -15.5, -5.5, 10.5, 18.5, 28.5, 37].entries()) {
      P(x, 17.3, 0, (k) => planter(k, 3.2, 1.0, BLOOM[i % 5], { alt: BLOOM[(i + 2) % 5] }), [1.6, 0.5], { r: 0.5 });
    }
    for (const x of [-36, -5.8, 11.5, 30.5]) P(x, 25.3, 0, bench, [1, 0.35], { r: 0.3 });
    // crane beyond the east end
    X.at(C, 48, 22, 0.5, (k, p) => crane(p)); X.take(48, 22, 4);
    X.at(C, 47.5, 13, -0.4, (k) => cargo(k, 1)); X.at(C, 46.5, 17, 1.2, (k) => cargo(k, 0));
  }, { name: 'quayside' });
}

function lighthouse(X) {
  const [lx, lz] = LIGHTHOUSE, y = X.h(lx, lz), n = seg(28, 16);
  let top;
  X.chunk((C, K) => {
    K.push(lx, y, lz, 2.2); // door faces the path
    K.mat(V.stone, 'masonry'); K.lathe(0, -3, 0, [[5.2, 0, 0.7], [5.0, 3.6], [4.8, 4.2]], n);
    K.mat(V.stoneLight, 'stone'); K.lathe(0, 1.2, 0, [[4.8, 0], [5.1, 0.1], [5.1, 0.4], [0, 0.4]], n);
    const y0 = 1.6, H = 17, R = (t) => 3.3 - 1.3 * t + 0.5 * (1 - t) ** 4;
    const bands = 6;
    for (let i = 0; i < bands; i++) {
      const t0 = i / bands, t1 = (i + 1) / bands;
      K.mat(i % 2 ? V.red : V.white, 'plaster');
      K.lathe(0, y0, 0, [0, 0.5, 1].map((u) => { const t = t0 + (t1 - t0) * u; return [R(t), t * H, 0.9 + t * 0.12]; }), n);
    }
    enamel(K, V.navy); K.lathe(0, y0, 0, [[R(0) + 0.05, 0], [R(0.05) + 0.05, H * 0.05]], n);
    // door and windows
    K.push(0, y0, R(0.05) - 0.1);
    K.mat(V.stoneLight, 'stone'); K.extrude(archPts(2.2, 3.2, 1.1, 10), -0.8, 0.3, { b: 0.05 });
    K.mat(V.navy, 'planks'); K.extrude(archPts(1.5, 2.7, 0.75, 10), 0.2, 0.36, { b: 0.03, swap: true });
    metal(K, V.gold); K.ball(0.45, 1.2, 0.42, 0.07, 0.07, 0.07, 6, 4);
    K.pop();
    for (let i = 0; i < 5; i++) { const t = 0.25 + i * 0.15; K.push(0, y0 + t * H, 0, i * 1.9 + 0.8); K.push(0, 0, R(t) - 0.05); K.mat(V.navy); K.extrude(archPts(0.9, 1.5, 0.45, 6), -0.3, 0.12, { b: 0.03 }); parts.glass(K, archPts(0.6, 1.2, 0.3, 6).map(([a, b]) => [a, b + 0.15]), 0.14, i % 2 === 0); K.pop(); K.pop(); }
    // gallery
    const gy = y0 + H;
    enamel(K, V.navy); K.lathe(0, gy - 1, 0, [[R(1), 0], [R(1) + 0.3, 0.5], [3.3, 1.0], [3.3, 1.35], [0, 1.35]], n);
    for (let i = 0; i < 12; i++) { K.push(0, gy - 1, 0, (i / 12) * TAU); K.extrude([[0, -0.4], [1.2, 1.0], [0, 1.0]].map(([a, b]) => [a + R(1) - 0.1, b]), -0.12, 0.12, { b: 0 }); K.pop(); }
    c.hring(K, 0, gy + 1.4, 0, 3.2, 0.06, n, 4); c.hring(K, 0, gy + 0.9, 0, 3.2, 0.04, n, 4);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; K.box(Math.cos(a) * 3.2, gy + 0.85, Math.sin(a) * 3.2, 0.07, 1.1, 0.07, { b: 0 }); }
    // lantern room
    enamel(K, V.red); K.cyl(0, gy + 0.35, 0, 1.8, 1.8, 1.0, 12);
    K.mat(0xffc860, 'plain', FX.glow); K.cyl(0, gy + 1.35, 0, 1.5, 1.5, 2.4, 12);
    metal(K, V.navy); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.box(Math.cos(a) * 1.55, gy + 2.55, Math.sin(a) * 1.55, 0.12, 2.4, 0.12, { b: 0 }); }
    c.hring(K, 0, gy + 2.55, 0, 1.56, 0.05, 16, 4);
    c.dome(K, 0, gy + 3.9, 0, 2.0, 2.0, { col: V.red, ribs: 8, rib: V.navy, base: V.navy, point: 0.3 });
    metal(K, V.gold); K.lathe(0, gy + 5.7, 0, [[0.3, 0], [0.4, 0.3], [0.1, 0.6], [0.05, 2.2], [0, 2.3]], 8);
    top = new THREE.Vector3(lx, y + gy + 2.55, lz);
    // steps down to the path
    K.mat(V.stoneLight, 'stone'); for (let i = 0; i < 5; i++) K.box(0, 1.4 - i * 0.32 - 0.6, 5.1 + i * 0.45, 2.4, 1.2, 0.5, { b: 0.03 });
    K.pop();
    // keeper's cottage behind the tower
    K.push(lx - 4, y + 0.3, lz - 9.5, 1.9);
    K.mat(V.stone, 'masonry'); K.box(0, -1, 0, 7.4, 3, 5.4, { b: 0.05 });
    K.mat(V.cream, 'plaster'); K.box(0, 2, 0, 7, 3, 5, { b: 0.03 });
    cheapRoof(K, 3.5, 2.5, 3.5, 2.2, V.red);
    for (const e of [-1, 1]) { K.push(e * 3.5, 0, 0, e * HP); K.mat(V.cream, 'plaster'); K.face([[-2.5, 3.5, 0], [2.5, 3.5, 0], [0, 5.7, 0]], [0, 0, 1]); K.pop(); }
    K.push(0, 0.5, 2.5);
    for (const s of [-2.2, 2.2]) parts.windowUnit(K, s, 1.6, 1.1, 1.3, { flat: true, shutter: V.navy, flowers: BLOOM[0], boxCol: V.navy, lit: s > 0 });
    K.mat(V.navy, 'planks'); K.box(0, 1.1, 0.05, 1.2, 2.2, 0.1);
    K.pop();
    K.mat(V.brick, 'masonry'); K.box(2, 5, -1, 0.8, 3, 0.8);
    C.puff(2, 6.8, -1);
    K.pop();
    // rocks around the point
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * TAU + K.R() * 0.2, r = 9 + K.rnd(0, 4), wx = -82 + Math.cos(a) * r, wz = 30 + Math.sin(a) * r * 1.05;
      if (X.D.walk.d(wx, wz, 10) < 3 || wz < 22) continue;
      const s = K.rnd(0.9, 1.7);
      X.add('boulder', wx, wz, s, { y: Math.max(X.h(wx, wz), WY - 0.8) - 0.3, space: 2 });
      if (i % 3 === 0) X.foam.ellipse(wx, wz, s * 1.8, s * 1.8, 1.8);
    }
    // path furniture
    const P = (x, z, r, f, col, o) => X.put(C, x, z, r, f, col, o);
    P(-71.5, 27.6, 0.3, (k) => pp.telescope(k), 0.4, { r: 0.3 });
    P(-60, 26.3, 0, (k) => bench(k), [1, 0.35], { r: 0.3 });
    P(-52, 26.8, 0, (k) => lamp(k, { single: true }), 0.25);
    P(-66, 18.2, 0, (k) => lamp(k, { single: true }), 0.25);
    P(-77.5, 17.5, 0.5, (k) => { tp.barrel(k); k.push(0.8, 0, 0.3); tp.crate(k, 0.7); k.pop(); }, 0.8);
  }, { far: 600, name: 'lighthouse' });
  X.circ(lx, lz, 5.1, 20);
  X.take(lx, lz, 8); X.take(lx - 4, lz - 9.5, 6);
  const b = beacon(top);
  X.object(b.object, (dt, t) => b.update(t));
}

function boats(X) {
  const F = X.fleet;
  const moor = (x, z, r, fn, o = {}) => { F.moor(x, z, r, fn, o); const s = o.s || 1, l = (o.l || 2) * s; X.foam.ellipse(x, z, l * 0.4, l, 0.8, r, 0.6); };
  moor(-14, 35, HP + 0.05, (K) => trawler(K, V.red), { s: 1.3, l: 3.2 });
  moor(-24, 34.2, HP - 0.1, (K) => rowboat(K, V.navyLight, V.cream));
  moor(-37, 37, 0.1, (K) => rowboat(K, V.red, V.cream));
  moor(-42, 40, 0.6, (K) => trawler(K, V.navyLight), { s: 1.2, l: 3.2 });
  moor(20, 34.5, -HP + 0.1, (K) => rowboat(K, 0xe8a040, V.cream));
  moor(38, 37, -HP - 0.2, (K, W) => sailboat(K, W, V.red, V.navy), { s: 1.1, l: 3.5 });
  moor(-58, 40, 1.2, (K, W) => sailboat(K, W, V.gold, V.red), { s: 1.2, l: 3.5 });
  moor(-5, 42, 2.2, (K) => rowboat(K, V.red, V.white));
  moor(64, 44, 0.8, (K) => trawler(K, 0xd88a30), { s: 1.3, l: 3.2 });
  moor(100, 36, 2.6, (K) => rowboat(K, V.navyLight, V.cream));
  for (const [x, z, col] of [[-60, 62, V.red], [-52, 85, 0x3a9a5a], [62, 70, 0x3a9a5a], [70, 95, V.red], [-20, 95, V.gold], [120, 50, V.red], [-100, 60, V.gold]]) F.moor(x, z, 0, (K) => buoy(K, col), { s: 1.6, amp: 0.08 });
  F.cruise(-90, 120, 40, 14, 3, 0.5, (K, W) => sailboat(K, W, V.red, V.navy), 1.6);
  F.cruise(90, 130, 50, 16, -2.6, 2, (K, W) => sailboat(K, W, V.navyLight, V.red), 1.7);
  F.cruise(10, 190, 80, 20, 3.5, 4, (K, W) => sailboat(K, W, V.gold, V.navy), 2.2);
  if (c.Q >= 0.7) F.cruise(160, 90, 25, 12, 2.2, 1, (K) => trawler(K, V.red), 1.5);
}

/** Stone breakwater sheltering the harbour mouth. */
function breakwater(X) {
  X.chunk((C, K) => {
    const run = (pts) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), a = Math.atan2(-(bz - az), bx - ax);
        K.push((ax + bx) / 2, 0, (az + bz) / 2, a);
        K.mat(V.stone, 'masonry'); K.box(0, WY - 1, 0, l + 3, 5, 5, { b: 0.2, skip: 'y' });
        K.mat(V.stoneLight, 'stone'); K.box(0, WY + 1.6, 0, l + 3.2, 0.4, 5.4, { b: 0.1 });
        K.mat(V.stone, 'masonry'); K.box(0, WY + 2.3, 2.2, l + 3, 1.2, 0.8, { b: 0.1 });
        K.pop();
        for (let d = 0; d < l; d += 5) { const t = d / l, s = K.rnd(1.5, 2.6); c.rock(K, ax + (bx - ax) * t + Math.sin(a) * 3.5, WY, az + (bz - az) * t + Math.cos(a) * 3.5, s, s * 0.8, s, 0xa89a88, { n: 7 }); }
      }
      const [ex, ez] = pts[pts.length - 1];
      K.mat(V.stone, 'masonry'); K.cyl(ex, WY - 3, ez, 5, 4.5, 5, 16);
      enamel(K, V.white); K.cyl(ex, WY + 2, ez, 1.8, 1.2, 8, 12);
      enamel(K, V.red); K.cyl(ex, WY + 5, ez, 1.62, 1.45, 2.2, 12, { top: false });
      K.mat(0xffd070, 'plain', FX.glow); K.cyl(ex, WY + 10, ez, 0.9, 0.9, 1.4, 10);
      enamel(K, V.red); K.lathe(ex, WY + 11.4, ez, [[1.3, 0], [0, 1.5]], 10);
    };
    run([[-84, 40], [-88, 70], [-72, 98]]);
  }, { far: 700, cast: false, name: 'breakwater' });
}

export function buildHarbor(X) {
  X.reserve(WALL.x0 - 4, 24, WALL.x1 + 6, 40, 6);
  seawall(X); pier(X); quayside(X); lighthouse(X); boats(X); breakwater(X);
}
