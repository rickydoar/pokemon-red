import { FX } from '../../../../hd/town/kit.js';
import { CFX } from '../../../../hd/world/civic/mat.js';
import * as c from '../../../../hd/world/civic/common.js';
import { along } from '../../../geo.js';
import { TOWN } from '../layout/town.js';
import { COL, TAU, HP, Q, count, HIBISCUS, LANTERNS, palm, hibiscus, tropical, grassTuft, column, boulder, spire, paperLantern, lanternString, lanternPost, fireBowl, torch, amphora, pottedPlant, box, keg, stoneBench, parasol, water } from './town-kit.js';

// The plaza and the greenery, lanterns and street life of the town.

function centerpiece(W, K) {
  const [x, z] = TOWN.plaza, y = W.gy(x, z);
  K.push(x, y, z);
  // shallow octagonal basin
  K.mat(COL.basalt, 'stone'); K.lathe(0, -0.2, 0, [[2.3, 0, 0.7], [2.3, 0.35], [2.05, 0.4], [2.0, 0.7], [2.1, 0.75], [2.1, 0.85, 1.1], [1.8, 0.85], [1.75, 0.6, 0.6]], 8, { a0: Math.PI / 8 });
  K.mat(COL.terra, 'clay'); K.lathe(0, 0.3, 0, [[2.04, 0], [2.03, 0.16]], 8, { a0: Math.PI / 8 });
  water(K, 0, 0.52, 0, c.polyPts(1.8, 8, Math.PI / 8), 0x2a98b0, 0x80dcd0);
  // cluster of basalt columns carrying an eternal flame
  column(K, 0, 0.4, 0, 0.6, 0.95, COL.basalt, { tilt: 0, sink: 0.2, a0: 0 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + TAU / 12; column(K, Math.cos(a) * 0.95, 0.4, Math.sin(a) * 0.95, 0.3, 0.35 + ((i * 7) % 5) * 0.12, COL.basalts[i % 5], { sink: 0.2, tilt: 0.15 }); }
  K.mat(COL.brass, 'plain', FX.gloss); K.cyl(0, 1.1, 0, 0.64, 0.64, 0.12, 6, { b: 0 });
  const f = fireBowl(K, 0, 1.35, 0, 0.8);
  c.flame(K, 0, 1.9, 0, 0.36, 1.0);
  // little spouts
  K.mat(0x80d8e8, 'plain', CFX.fall); K.us = 1;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, ca = Math.cos(a), sa = Math.sin(a);
    K.grid(1, 5, (u, v) => { const t = 1 - v, r = 0.55 + t * 1.0, o = (u - 0.5) * 0.14; return [ca * r - sa * o, 1.0 + 0.25 * Math.sin(t * 2.4) - 0.6 * t * t, sa * r + ca * o]; }, { two: true, su: 0.3, sv: 1.2 });
  }
  K.pop();
  W.fx.fire(f.x, f.y, f.z, 1.5);
  W.fx.smoke(x, y + 0.6, z, { n: 5, rise: 1.6, drift: 1, r0: 0.4, r1: 1.0, spread: 1.3, alpha: 0.2, hard: 0 });
  W.circ(x, z, 2.25);
}

function stall(K, col, goods) {
  K.mat(COL.wood, 'planks'); K.box(0, 0.45, 0.3, 3.0, 0.9, 0.9, { b: 0.03, ao: 0.3 });
  K.mat(COL.woodLight, 'wood'); K.box(0, 0.93, 0.3, 3.2, 0.08, 1.1, { b: 0.02 });
  K.mat(COL.woodDark, 'wood'); for (const s of [-1.5, 1.5]) { K.box(s, 1.3, 0.8, 0.12, 2.6, 0.12, { b: 0 }); K.box(s, 1.5, -0.8, 0.12, 3.0, 0.12, { b: 0 }); }
  for (let i = 0; i < 8; i++) {
    const a = -1.8 + i * 0.45, b = a + 0.45;
    K.mat(i % 2 ? 0xfff4e0 : col, 'cloth');
    K.grid(1, 3, (u, v) => [a + (b - a) * u, 3.05 - v * 0.5 - Math.sin(v * Math.PI) * 0.08, -1.1 + v * 2.4], { two: true });
    K.grid(2, 1, (u, v) => [a + (b - a) * u, 2.55 - v * (0.15 + 0.12 * Math.sin(u * Math.PI)), 1.3], { two: true });
  }
  for (let i = 0; i < 3; i++) {
    const x = -1 + i;
    K.mat(0xc89a58, 'thatch'); K.lathe(x, 0.97, 0.35, [[0.28, 0], [0.38, 0.18], [0.34, 0.18]], 8);
    K.mat(goods[i], 'plain', FX.gloss);
    for (let k = 0; k < 7; k++) { const a = k * 1.05, r = k === 6 ? 0 : 0.2; K.ball(x + Math.cos(a) * r, 1.17 + (k === 6 ? 0.14 : 0), 0.35 + Math.sin(a) * r, 0.11, 0.11, 0.11, 6, 4); }
  }
  box(K, -1.0, 0, -0.6, 0.7, 0.2); keg(K, 1.0, 0, -0.6, 0.9);
  paperLantern(K, 0, 2.35, 0.9, 0.8, LANTERNS[1]);
}

function cafe(K, col) {
  parasol(K, col, 1.6, 2.6);
  K.mat(COL.white, 'plain', CFX.enamel); K.cyl(0, 0.72, 0, 0.6, 0.6, 0.06, 12, { bottom: true });
  K.mat(COL.iron); K.cyl(0, 0, 0, 0.3, 0.1, 0.1, 8);
  for (let i = 0; i < 3; i++) {
    K.push(0, 0, 0, i * 2.1 + 0.3); K.push(0, 0, 1.0, Math.PI);
    K.mat(COL.woodLight, 'wood'); K.box(0, 0.45, 0, 0.45, 0.05, 0.45, { b: 0 }); K.box(0, 0.75, -0.22, 0.45, 0.3, 0.04, { b: 0 });
    K.mat(COL.woodDark, 'wood'); for (const a of [-0.2, 0.2]) for (const b of [-0.2, 0.2]) K.box(a, 0.22, b, 0.04, 0.45, 0.04, { b: 0 });
    K.pop(); K.pop();
  }
  K.mat(0xff8a40, 'plain', FX.gloss); K.cyl(0.25, 0.78, 0.1, 0.05, 0.07, 0.18, 6);
}

function planterRing(K, r, col) {
  K.mat(COL.basalt, 'stone'); K.lathe(0, -0.3, 0, [[r, 0, 0.7], [r, 0.75], [r - 0.2, 0.75]], 10);
  K.mat(COL.lime, 'stone'); K.lathe(0, 0.42, 0, [[r + 0.06, 0], [r + 0.06, 0.12], [r - 0.22, 0.12]], 10);
  K.mat(0x6a4a34, 'soil'); K.lathe(0, 0.48, 0, [[r - 0.2, 0], [0, 0.05]], 10);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.4; hibiscus(K, Math.cos(a) * r * 0.5, 0.45, Math.sin(a) * r * 0.5, 0.42, col, { n: 1, nf: 4, fs: 0.14 }); }
}

/** Keeps the approach to each landmark's door open, so tall props never hide its front. */
function sightlines(W) {
  const cones = W.D.buildings.map((b) => ({ b, len: b.to ? 24 : 9, w: b.to ? b.w * 0.45 : 2.5 }));
  W.hidden = (x, z, m = 0) => cones.some(({ b, len, w }) => {
    const dx = x - b.door.x, dz = z - b.door.z, f = dx * b.fx + dz * b.fz, s = Math.abs(dx * b.fz - dz * b.fx);
    return f > -1 && f < len && s < w + m + f * 0.15;
  });
}

export function buildPlaza(W) {
  const [px, pz] = TOWN.plaza;
  sightlines(W);
  W.chunk((K, C) => {
    centerpiece(W, K);
    // lantern masts around the rim, strung together
    const masts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + 0.1, x = px + Math.cos(a) * 11.6, z = pz + Math.sin(a) * 11.6;
      if (!W.ok(x, z, 0.4, { road: 0.5 }) || Math.hypot(x - 14, z - 24) < 5) continue;
      if (masts.some((m) => Math.hypot(m[0] - x, m[2] - z) < 6)) continue;
      const y = W.gy(x, z);
      W.at(x, z, 0, () => {
        K.mat(COL.basalt, 'stone'); K.cyl(0, -0.4, 0, 0.4, 0.32, 1.1, 8, { k0: 0.7 });
        K.mat(COL.white, 'plaster'); K.cyl(0, 0.7, 0, 0.16, 0.12, 4.6, 8);
        K.mat(COL.terra, 'clay'); for (const h of [1.2, 3.0, 4.6]) K.cyl(0, h, 0, 0.19, 0.18, 0.2, 8, { b: 0 });
        K.lathe(0, 5.3, 0, [[0.3, 0], [0.3, 0.08], [0, 0.5]], 8);
      });
      W.circ(x, z, 0.35); W.take(x, z, 1);
      masts.push([x, y + 5.0, z]);
    }
    for (let i = 0; i < masts.length; i++) {
      const A = masts[i], B = masts[(i + 1) % masts.length], d = Math.hypot(A[0] - B[0], A[2] - B[2]);
      if (d < 20 && masts.length > 2) lanternString(K, A, B, d * 0.08, Math.round(d / 1.6), 0.9);
    }
    // benches and planters in the gaps between roads
    let k = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + 0.2, r = 12.8, x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      if (!W.ok(x, z, 1.1, { road: 0.4 }) || Math.hypot(x - 14, z - 24) < 4) continue;
      const ry = Math.atan2(px - x, pz - z);
      if (k % 2 === 0) { W.at(x, z, ry, () => stoneBench(K)); W.rect(x, z, 1.0, 0.3, ry); }
      else { W.at(x, z, 0, () => planterRing(K, 1.0, HIBISCUS[k % 5])); W.circ(x, z, 1.0); }
      W.take(x, z, 1.6); C.mow(x, z, 1, 1); k++;
    }
    // market stalls and a café
    const place = (x, z, r, ry, fn) => { if (!W.ok(x, z, r) || W.hidden(x, z, r)) return false; W.at(x, z, ry, fn); W.circ(x, z, r * 0.85); W.take(x, z, r + 0.8); C.mow(x, z, r * 0.7, r * 0.7); return true; };
    place(33, 28.5, 1.9, Math.PI + 0.15, () => stall(K, 0xe8503a, [0xffa020, 0x80c040, 0xe83a3a]));
    place(39.5, 29, 1.9, Math.PI - 0.1, () => stall(K, 0x2a9a94, [0xffd040, 0xff7040, 0x9a60c0]));
    place(46, 30, 1.9, Math.PI - 0.3, () => stall(K, 0xf0a030, [0x6a4a2a, 0xffc040, 0x60b050]));
    place(-1, 1.5, 1.4, 0, () => cafe(K, COL.coral));
    place(-12, 21, 1.4, 1, () => cafe(K, COL.teal));
    place(8, 33, 1.4, 2, () => cafe(K, 0xf0a030));
    place(-20, 34.5, 1.9, Math.PI + 0.3, () => stall(K, 0xd84a7a, [0xff4a6a, 0xffc83a, 0xff8a2a]));

    // braziers and ember beds lining the approach to the gym
    for (const [x, z] of [[-13, 4.6], [-20.5, 2.6], [-15.5, 12.2], [-22.5, 10.2], [-37.5, 8.5]]) {
      if (!W.ok(x, z, 0.6, { road: 0.2 })) continue;
      const f = W.at(x, z, 0, () => {
        K.mat(COL.basalt, 'stone'); K.lathe(0, -0.3, 0, [[0.6, 0, 0.7], [0.6, 0.5], [0.4, 0.62], [0.3, 1.3], [0.45, 1.45], [0, 1.45]], 8);
        K.mat(COL.brass, 'plain', FX.gloss); K.cyl(0, 0.95, 0, 0.36, 0.35, 0.1, 8, { b: 0 });
        return fireBowl(K, 0, 1.15, 0, 0.55);
      });
      W.fx.fire(f.x, f.y, f.z, 0.85); W.circ(x, z, 0.55); W.take(x, z, 1.4); C.mow(x, z, 0.8, 0.8);
    }
    for (const [x, z, r] of [[-33, 12.5, 1.5], [-28, 15.5, 1.1], [-11, 15.5, 1.2], [-40, 4, 1.3]]) {
      if (!W.ok(x, z, r, { road: 0.5 })) continue;
      W.at(x, z, x, () => {
        planterRing(K, r, [HIBISCUS[0], HIBISCUS[2], HIBISCUS[3]]);
        spire(K, 0, 0.3, 0, 0.45 * r, 1.5 * r, 0x3e3644); spire(K, 0.4 * r, 0.3, 0.2, 0.3 * r, 0.9 * r, 0x4a4048);
        K.mat(0xff6a20, 'plain', CFX.pulse); for (let i = 0; i < 3; i++) { K.push(Math.cos(i * 2.1) * 0.4 * r, 0.5, Math.sin(i * 2.1) * 0.4 * r, -i * 2.1, 0, -0.5); K.lathe(0, 0, 0, [[0.12, 0], [0.13, 0.35], [0, 0.6]], 5, { crease: 0.99 }); K.pop(); }
      });
      W.circ(x, z, r); W.take(x, z, r + 1); C.mow(x, z, r, r);
    }

    // lanterns along the town roads
    let n = 0;
    for (const s of W.land.townRoads.shapes) {
      if (!s.pts || s.src.w < 1.5) continue;
      let len = 0; for (let i = 1; i < s.pts.length; i++) len += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
      const m = Math.max(1, Math.floor(len / 11));
      for (let i = 0; i < m; i++) {
        const side = (n++ % 2) ? 1 : -1;
        const p = [side, -side].map((o) => along(s.pts, (i + 0.5) / m, o * (s.src.w + 1.3))).find((q) => W.ok(q.x, q.z, 0.3, { road: 0.3 }) && !W.hidden(q.x, q.z, 0.5) && Math.hypot(q.x - px, q.z - pz) > 16);
        if (!p) continue;
        // arm (+X) reaches toward the road
        const ry = p.yaw - HP;
        W.at(p.x, p.z, ry, () => lanternPost(K, 3.1, LANTERNS[n % 4]));
        W.circ(p.x, p.z, 0.25); W.take(p.x, p.z, 1.2);
      }
    }
    // torches up the north road
    const north = W.D.roadSet.shapes.find((s) => s.pts && s.pts[s.pts.length - 1][1] < -70);
    if (north) for (let i = 0; i < 9; i++) {
      const p = along(north.pts, 0.3 + i * 0.08, (i % 2 ? 1 : -1) * 3.6);
      if (!W.ok(p.x, p.z, 0.2, { trail: false, road: 0.5 })) continue;
      const f = W.at(p.x, p.z, 0, () => torch(K, 2.2)); W.fx.fire(f.x, f.y, f.z, 0.6); W.circ(p.x, p.z, 0.15); W.take(p.x, p.z, 1);
    }
    // greenery beside the Center and the Mart
    for (const b of W.D.buildings) {
      if (b.kind !== 'center' && b.kind !== 'mart') continue;
      for (const s of [-1, 1]) {
        const x = b.x + s * (b.w / 2 + 1.3), z = b.z + b.d / 2 - 0.5;
        if (W.ok(x, z, 0.6, { wall: 0.3 })) { hibiscus(K, x, W.gy(x, z), z, 0.8, HIBISCUS[s > 0 ? 0 : 2]); W.circ(x, z, 0.6); W.take(x, z, 1); }
        const x2 = b.x + s * 3.2, z2 = b.z + b.d / 2 + 0.9;
        if (W.free(x2, z2, 0.4)) { pottedPlant(K, x2, W.gy(x2, z2), z2, 1.4, HIBISCUS[s > 0 ? 1 : 3]); W.circ(x2, z2, 0.45); W.take(x2, z2, 0.8); }
      }
    }
    // low garden walls with flowers
    for (const [x0, z0, x1, z1] of [[-17, -3, -17, 3], [17.5, -4, 17.5, 3], [2, 38, 5, 44], [-12, 30, -18, 31], [56, 28, 58, 34], [40, 40, 44, 36]]) {
      const len = Math.hypot(x1 - x0, z1 - z0), m = Math.round(len / 1.0), ry = Math.atan2(-(z1 - z0), x1 - x0);
      for (let i = 0; i < m; i++) {
        const t = (i + 0.5) / m, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        if (!W.clearOf(x, z, 0.5) || W.road(x, z) < 0.8 || !W.free(x, z, 0.3) || W.inB(x, z, 1)) continue;
        W.at(x, z, ry, () => {
          K.mat(K.vary(K.pick(COL.basalts), 0.08), 'stone'); K.box(0, 0.2, 0, len / m - 0.02, 0.9, 0.6, { b: 0.06, ao: 0.3, skip: 'y' });
          K.mat(COL.white, 'plaster'); K.box(0, 0.7, 0, len / m, 0.14, 0.72, { b: 0.03 });
          if (i % 3 === 1) amphora(K, 0, 0.77, 0, 0.8);
        });
        W.rect(x, z, len / m / 2, 0.3, ry);
        if (i % 2 === 0) { const ox = x + Math.sin(ry) * 0.9, oz = z + Math.cos(ry) * 0.9; hibiscus(K, ox, W.gy(ox, oz), oz, 0.6, HIBISCUS[(i + Math.abs(x0 | 0)) % 5], { n: 2, nf: 6 }); }
      }
      for (let i = 0; i <= m; i += 2) W.take(x0 + ((x1 - x0) * i) / m, z0 + ((z1 - z0) * i) / m, 1.4);
    }
  });
}

/** Palms, shrubs and rocks across the rest of the island. */
export function buildGreen(W) {
  const R = W.R, L = W.land;
  const palms = [], shrubs = [], rocks = [];
  const green = (x, z) => { const C = L.cover(x, z, W.edge(x, z)); return C.cinder < 0.35 && C.manor < 0.3 && C.point < 0.5; };
  const addPalm = (x, z, h, solid) => {
    const dir = Math.atan2(z - 16, x - 4) + (R() - 0.5) * 1.4, seed = R() * 1e6;
    palms.push({ x, z, h, dir, seed }); W.take(x, z, 1.6);
    if (solid) W.circ(x, z, 0.35);
  };
  // hand-placed groves inside town
  for (const [x, z] of [[-4, -1], [3, -3], [-19, 0], [19, -1], [-14, 15.5], [-33, 22], [-12, 37], [3, 34], [29, 24.5], [50, 36], [58, 33], [45, 9], [61, 11], [46, -2], [-9, 27], [38, 46], [1, 47], [58, 1], [-40, 11], [-16, 22.5]]) {
    const h = 5.5 + R() * 3, twin = R() < 0.5, a = R() * TAU;
    if (!W.ok(x, z, 0.6, { road: 1.0, wall: 1.5 }) || W.hidden(x, z, 1)) continue;
    addPalm(x, z, h, true);
    const x2 = x + Math.cos(a) * 2.2, z2 = z + Math.sin(a) * 2.2;
    if (twin && !W.hidden(x2, z2, 1) && W.clearOf(x2, z2, 0.6) && W.road(x2, z2) > 1.5 && !W.inB(x2, z2, 2)) addPalm(x2, z2, h * 0.75, true);
    shrubs.push([x + Math.cos(a + 2) * 1.3, z + Math.sin(a + 2) * 1.3, 0.8, R()]);
  }
  // palms fringing the walkable ground and the shore
  for (let i = 0; i < 900 && palms.length < 95; i++) {
    const x = -100 + R() * 190, z = -95 + R() * 165, h = 5 + R() * 4, e = W.edge(x, z), co = W.coast(x, z);
    if (e < 1.5 || co > -3.5 || !W.free(x, z, 2.6) || W.inB(x, z, 3) || W.D.deckSet.d(x, z, 6) < 4) continue;
    const C = L.cover(x, z, e);
    if (C.mount > 0.1 || C.vent > 0.1 || C.grove > 0.1 || C.walk > 0.05 || x < -58 || C.manor > 0.4 || L.lava(x, z) < 8 || W.hidden(x, z, 1)) continue;
    if (C.cinder > 0.5 && R() < 0.6) continue;
    addPalm(x, z, h, e < 3);
  }
  for (let i = 0; i < 1400 && shrubs.length < 150; i++) {
    const x = -60 + R() * 140, z = -85 + R() * 150, e = W.edge(x, z), k = R(), s = 0.6 + R() * 0.6;
    if (e < -0.5 || e > 9 || W.coast(x, z) > -5 || !W.free(x, z, 1) || W.inB(x, z, 1.5) || !W.clearOf(x, z, 0.5) || W.D.deckSet.d(x, z, 5) < 3) continue;
    if (!green(x, z)) continue;
    shrubs.push([x, z, s, k]); W.take(x, z, 1);
  }
  // a few flower islands in the open lawns
  for (let i = 0; i < 300 && shrubs.length < 175; i++) {
    const x = -35 + R() * 95, z = -10 + R() * 60, k = R();
    if (W.edge(x, z) > -3 || !W.ok(x, z, 1.5, { road: 2.5, wall: 3 }) || !green(x, z) || W.hidden(x, z)) continue;
    shrubs.push([x, z, 0.9, k * 0.5]); W.circ(x, z, 0.7); W.take(x, z, 5);
  }
  // rocks along the northern road and the shore
  for (let i = 0; i < 1500 && rocks.length < 110; i++) {
    const x = -105 + R() * 195, z = -110 + R() * 180, e = W.edge(x, z), co = W.coast(x, z), s = 0.5 + R() * R() * 2.2, k = R();
    if (e < s + 0.5 || co > 3 || !W.free(x, z, s) || W.inB(x, z, s + 1) || W.D.deckSet.d(x, z, 6) < s + 3 || L.lava(x, z) < s + 2) continue;
    const C = L.cover(x, z, e);
    if (C.mount > 0.6 && e > 20) continue;
    if (C.cinder < 0.4 && co < -4) continue;
    if (C.cinder < 0.4 && k < 0.5) continue;
    if (C.walk > 0.3 && k < 0.6) continue;
    rocks.push([x, z, s, k]); W.take(x, z, s);
  }

  const half = (list, f) => list.filter(f);
  const regions = [(p) => p[1] > 15 && p[0] > 10, (p) => p[1] > 15 && p[0] <= 10, (p) => p[1] <= 15];
  for (const reg of regions) W.chunk((K) => {
    for (const p of palms) {
      if (!reg([p.x, p.z])) continue;
      let s = p.seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      const far = W.edge(p.x, p.z) > 14 || (Q < 0.6 && W.edge(p.x, p.z) > 4);
      palm(K, W.V, p.x, W.gy(p.x, p.z), p.z, { h: p.h, dir: p.dir, R: rnd, lod: far });
    }
    half(shrubs, reg).forEach(([x, z, s, k], i) => {
      const y = W.gy(x, z);
      if (k < 0.4) hibiscus(K, x, y, z, s * 0.85, HIBISCUS[Math.floor(k * 100) % 5], { n: 2, nf: 7 });
      else if (Q < 0.8 && i % 2) return;
      else if (k < 0.75) tropical(W.V, x, y, z, s * 1.2, { spike: k < 0.55 ? 0xff7a20 : 0 });
      else W.ctx.add(k < 0.9 ? 'bush' : 'fern', x, z, s * 1.1);
    });
    for (const [x, z, s, k] of half(rocks, reg)) {
      const y = W.gy(x, z);
      if (k > 0.85 && s > 1) spire(K, x, y - 0.3, z, s * 0.8, s * 2.4, COL.basalts[(k * 50 | 0) % 5]);
      else boulder(K, x, y - 0.1, z, s * 1.2, s * 0.9, s, COL.basalts[(k * 50 | 0) % 5]);
    }
  });
  // wildflowers and dune grass
  for (let i = 0, n = 0; i < 1200 && n < count(110); i++) {
    const x = -60 + R() * 140, z = -20 + R() * 85;
    if (W.F.mask('grass', x, z) < 0.3 || W.F.mask('tall', x, z) > 0 || W.road(x, z) < 1 || W.inB(x, z, 1) || !W.free(x, z, 0.5)) continue;
    W.ctx.add('flowers', x, z, 0.9 + R() * 0.5, { tint: [1, 2, 5, 5][n % 4] }); n++;
  }
  for (let i = 0, n = 0; i < 1500 && n < count(160); i++) {
    const x = -100 + R() * 190, z = -100 + R() * 170, co = W.coast(x, z);
    if (co > -4 || co < -10 || W.road(x, z) < 1.5 || W.edge(x, z) < -2 || !W.free(x, z, 0.4) || W.inB(x, z, 1)) continue;
    grassTuft(W.V, x, W.gy(x, z), z, 0.6 + R() * 0.5, n % 2 ? 0xa8a850 : 0x88a048); n++;
  }
}
