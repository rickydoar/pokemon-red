import { QUALITY } from '../../../shared.js';
import { FX } from '../../../town/kit.js';
import * as P from '../../../town/props.js';
import { fbm, noise, lerp, clamp } from '../../../../core.js';
import { face, SPOTS } from './common.js';
import { cairn, wallRun, stoneBench } from './stone.js';

const Q = clamp(QUALITY.k, 0.4, 1.4);
const WARM = [0xb4a48e, 0xa8a094, 0xbcaa90];

function along(pts, t, off = 0) {
  const L = []; let tot = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); L.push(l); tot += l; }
  let d = t * tot, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++];
  const dx = (pts[i + 1][0] - pts[i][0]) / L[i], dz = (pts[i + 1][1] - pts[i][1]) / L[i];
  return [pts[i][0] + dx * d - dz * off, pts[i][1] + dz * d + dx * off];
}

function outcrop(W, g, x, z, s, o = {}) {
  const { R } = W, col = WARM[Math.floor(R() * 3)], y = W.low(x, z, 2 * s);
  const top = g.crag(x, y, z, 2.2 * s, 3.2 * s * (o.tall || 1), { col, taper: 0.72, tiers: 2, sx: 1.3, sz: 1, turf: 0.65, sink: 1.5 });
  const a = R() * 6.28;
  for (let i = 0; i < 3; i++) {
    const b = a + i * 2.1 + R() * 0.6, d = 2.3 * s, px = x + Math.cos(b) * d, pz = z + Math.sin(b) * d;
    g.crag(px, W.low(px, pz, s), pz, 1.3 * s, (1.2 + R() * 1.3) * s, { col, taper: 0.75, tiers: 1, turf: 0.6, sink: 1 });
  }
  return top;
}

export function buildRoute(W) {
  const { G, F, ctx, site, R } = W, pts = G.ZONE.route3.pts;
  const g = W.rocks(303);
  // hero outcrops inside the corridor
  for (const [t, off, s] of [[0.3, 10, 0.8], [0.55, -9.5, 0.9], [0.68, -10, 0.7], [0.86, 9.5, 0.85], [0.42, -11, 0.6], [0.12, 10.5, 0.7]]) {
    const [x, z] = along(pts, t, off), p = W.find(x, z, 3.2 * s, 4, 3.5 * s); if (!p) continue;
    outcrop(W, g, p[0], p[1], s); W.area.circ(p[0], p[1], 2.6 * s); ctx.take(p[0], p[1], 3.6 * s);
  }
  // larger formations on the slopes
  const big = [[48, -222, 1.6], [72, -228, 2.0], [96, -220, 1.7], [116, -226, 2.2], [60, -176, 1.5], [78, -176, 1.3], [108, -170, 1.8], [126, -176, 1.5], [88, -245, 2.6], [40, -250, 2.4], [-30, -248, 2.2], [-8, -262, 2.6], [64, -262, 2.8]];
  for (const [x, z, s] of big) {
    if (!ctx.owns(x, z) || G.edgeDist(x, z) < 3 * s || !ctx.free(x, z, 3 * s) || G.waterDist(x, z) < 4 * s) continue;
    const top = outcrop(W, g, x, z, s, { tall: 1.3 }); ctx.take(x, z, 3.4 * s);
    if (R() < 0.6) ctx.add(R() < 0.5 ? 'maple' : 'pine', top[0], top[2], 0.8 + R() * 0.3, { y: top[1] - 0.3 });
  }
  // a balanced rock landmark
  { const x = 84, z = -222, y = W.low(x, z, 2); if (ctx.free(x, z, 2)) { const t = g.crag(x, y, z, 2.2, 6, { col: WARM[0], taper: 0.5, tiers: 2, turf: 0 }); g.chunk(t[0], t[1] + 1.3, t[2], 3.2, 1.8, 2.4, { col: WARM[2], turf: 0.5 }); ctx.take(x, z, 4); } }
  W.add(g.mesh({ name: 'pewter-outcrops' }), 320);

  site.chunk(0, 0, 0, 0, (C) => {
    for (let i = 0; i < 6; i++) {
      const t = 0.12 + i * 0.155, sd = i % 2 ? 1 : -1, [x, z] = along(pts, t, sd * 3.9), [cx, cz] = along(pts, t);
      W.put(C, x, z, (px, pz) => face(px, pz, cx, cz) - Math.PI / 2, 0.3, (K) => P.routeLantern(K), { r: 0.25, space: 0.8 });
    }
    for (const [t, sd] of [[0.24, 1], [0.5, -1], [0.8, -1]]) {
      const [x, z] = along(pts, t, sd * 5); W.put(C, x, z, 0, 0.5, (K) => cairn(K, 1.1), { space: 0.8 });
    }
    wallRun(W, C, [along(pts, 0.56, -5), along(pts, 0.6, -5.2), along(pts, 0.64, -5)], { h: 0.65 });
    wallRun(W, C, [along(pts, 0.8, 5), along(pts, 0.84, 5.3), along(pts, 0.88, 5)], { h: 0.65 });
    const [bx, bz] = along(pts, 0.36, 6);
    W.put(C, bx, bz, 0.2, 1.0, (K, c) => { stoneBench(K); c.rect(0, 0, 1.1, 0.35); }, { r: 0 });
    // the lass's leaf pile
    const [lx, lz] = SPOTS.r32, { K } = C, y = F.height(lx, lz);
    K.mat(0xc8702a, 'leaf', FX.leaf); K.ball(lx, y - 0.15, lz, 1.5, 0.4, 1.3, 12, 5, { wob: 0.2 });
    for (let i = 0; i < 160 * Q; i++) {
      const a = K.R() * 6.28, d = Math.sqrt(K.R()) * 2.6, px = lx + Math.cos(a) * d, pz = lz + Math.sin(a) * d;
      const py = Math.max(F.height(px, pz) + 0.12, y - 0.15 + 0.42 * Math.sqrt(Math.max(0, 1 - (d / 1.45) ** 2)));
      leafBit(K, px, py, pz, 0.16);
    }
    // fallen leaves along the verges
    for (let i = 0; i < 1400 * Q; i++) {
      const t = K.R(), [x, z] = along(pts, t, (K.R() < 0.5 ? -1 : 1) * (1.6 + K.R() * K.R() * 5));
      if (noise(x * 0.2, z * 0.2) < 0.45 || G.tallAt(x, z) > 0.1) continue;
      leafBit(K, x, F.height(x, z) + (G.pathDist(x, z) < 0 ? 0.03 : 0.1), z, 0.11);
    }
  }, 170);
}

const LEAVES = [0xe8a02a, 0xd8702a, 0xc8442a, 0xf0c040];
export function leafBit(K, x, y, z, s) {
  K.mat(K.pick(LEAVES), 'plain', FX.leaf);
  const a = K.R() * 6.28, c = Math.cos(a) * s, d = Math.sin(a) * s, tilt = K.rnd(-0.3, 0.3) * s;
  const A = K.v(x - c, y, z - d, 0, 1, 0), B = K.v(x - d * 0.6, y + tilt, z + c * 0.6, 0, 1, 0), Cc = K.v(x + c, y + 0.02, z + d, 0, 1, 0), D = K.v(x + d * 0.6, y - tilt, z - c * 0.6, 0, 1, 0);
  K.quad(A, B, Cc, D);
}

function pickTree(R, x, z, h) {
  const n = fbm(x * 0.035 + 20, z * 0.035, 2), r = R();
  const pine = 0.12 + clamp((h - 8) / 40, 0, 0.5) + (x > 120 ? 0.15 : 0);
  if (r < pine) return 'pine';
  if (r > 0.93) return 'tree';
  const k = n + (R() - 0.5) * 0.18;
  return k < 0.44 ? 'maple' : k < 0.55 ? 'autumn' : 'ginkgo';
}

export function buildWilds(W) {
  const { G, F, ctx, R, D } = W, cv = G.CAVES.west, fall = G.FALLS.pewter, pts = G.ZONE.route3.pts;
  const nearCave = (x, z, r) => Math.hypot(x - cv.x, z - cv.z) < r;
  // keep the view west from town to the waterfall open
  const vista = (x, z) => { const ox = x - fall.x, oz = z - fall.z, a = ox * fall.dx + oz * fall.dz, c = Math.abs(-ox * fall.dz + oz * fall.dx); return a > -6 && a < 45 && c < 8 + a * 0.15; };

  // solid trees and boulders inside the Route 3 corridor (fixed count)
  for (let i = 0; i < 160; i++) {
    const t = R(), sd = R() < 0.5 ? -1 : 1, off = 6.5 + R() * 6, [x, z] = along(pts, t, sd * off), k = R(), s = R();
    if (G.zoneAt(x, z).id !== 'route3') continue;
    if (k < 0.4) { if (off > 8 && W.ok(x, z, 1.5) && ctx.free(x, z, 3.5)) ctx.add(pickTree(R, x, z, 0), x, z, 0.85 + s * 0.35, { solid: 0.5, space: 3.5 }); }
    else if (k < 0.65) { if (W.ok(x, z, 1.6) && ctx.free(x, z, 2.5)) ctx.add('boulder', x, z, 0.6 + s * 0.4, { solid: (0.6 + s * 0.4) * 1.3, space: 2.2 }); }
    else if (W.ok(x, z, 0.8) && ctx.free(x, z, 1.5)) ctx.add('rock', x, z, 0.8 + s * 0.6, { solid: (0.8 + s * 0.6) * 0.6, space: 1.2 });
  }

  // cliffs and spires from the shared nature set
  for (let i = 0; i < 500; i++) {
    const x = -110 + D() * 290, z = -300 + D() * 160; if (!ctx.owns(x, z)) continue;
    const e = G.edgeDist(x, z); if (e < 8 || e > 45 || nearCave(x, z, 26) || vista(x, z) || G.waterDist(x, z) < 6 || F.mask('rocky', x, z) < 0.5) continue;
    if (noise(x * 0.06, z * 0.06 + 7) < 0.55 || !ctx.free(x, z, 5)) continue;
    const spire = D() < 0.35;
    if (spire) ctx.add('spire', x, z, W.fit('spire', 7 + D() * 5, 1.6 + D()), { space: 4 });
    else ctx.add('cliff', x, z, W.fit('cliff', 6 + D() * 4, 1.8 + D()), { space: 5 });
  }

  // groves
  const nT = Math.round(9000 * lerp(0.6, 1.1, (Q - 0.4)));
  for (let i = 0; i < nT; i++) {
    const x = -130 + D() * 313, z = -320 + D() * 180; if (!ctx.owns(x, z)) continue;
    const e = G.edgeDist(x, z); if (e < 3.5 || e > 85) continue;
    if (e > 45 && D() < 0.5) continue;
    const h = F.height(x, z); if (h < 0 || h > 60 || nearCave(x, z, 22) || vista(x, z)) continue;
    if (F.mask('rock', x, z) > 0.4 || F.mask('extra', x, z) > 0.1 || W.slope(x, z) > 0.8 || G.waterDist(x, z) < 3.5) continue;
    const grove = fbm(x * 0.04 + 5, z * 0.04, 3);
    if (grove < (x > 40 ? 0.43 : 0.38)) continue;
    const sp = 2.6 + e * 0.03; if (!ctx.free(x, z, sp)) continue;
    ctx.add(pickTree(D, x, z, h), x, z, 0.9 + D() * 0.55 + e * 0.004, { space: sp });
  }

  // undergrowth and edge dressing
  const nS = Math.round(7000 * Q);
  for (let i = 0; i < nS; i++) {
    const x = -80 + D() * 250, z = -245 + D() * 105; if (!ctx.owns(x, z)) continue;
    const e = G.edgeDist(x, z); if (e > 14) continue;
    const h = F.height(x, z), wd = G.waterDist(x, z), r = D();
    if (nearCave(x, z, 10)) continue;
    if (wd > -1 && wd < 2.5 && h < 1) { if (r < 0.5 && ctx.free(x, z, 0.8)) ctx.add(r < 0.25 ? 'reeds' : 'rock', x, z, 0.6 + D() * 0.6, { space: 0.7 }); continue; }
    if (wd < -1.5) { if (wd > -4 && r < 0.3 && h < 0) ctx.add('lily', x, z, 0.9 + D() * 0.5, { y: G.WATER_Y }); continue; }
    if (wd < 0) continue;
    const pd = G.pathDist(x, z); if (pd < 1.2 || G.buildingDist(x, z) < 1.5 || G.tallAt(x, z) > 0.02) continue;
    if (e > -1.5) {
      if (!ctx.free(x, z, 1.2) || W.slope(x, z) > 0.9) continue;
      const rocky = F.mask('rocky', x, z) > 0.5;
      if (r < (rocky ? 0.3 : 0.12)) ctx.add('rock', x, z, 0.8 + D() * 1.0, { space: 1 });
      else if (r < (rocky ? 0.38 : 0.14)) ctx.add('boulder', x, z, 0.7 + D() * 0.6, { space: 1.8 });
      else if (r < 0.75) ctx.add(D() < 0.7 ? 'autumnbush' : 'bush', x, z, 0.8 + D() * 0.7, { space: 1.1 });
      else if (r < 0.88) ctx.add('fern', x, z, 0.9 + D() * 0.6, { space: 0.8 });
      else if (r < 0.92) { const k = D() < 0.5 ? 'stump' : 'log'; ctx.add(k, x, z, W.fit(k, 0.8, 0.8), { space: 1.5 }); }
      continue;
    }
    if (!W.ok(x, z, 0) || !ctx.free(x, z, 0.6)) continue;
    const town = G.zoneAt(x, z).id !== 'route3';
    if (F.mask('grass', x, z) > 0.7 && fbm(x * 0.12 + 40, z * 0.12) > 0.55) ctx.add('flowers', x, z, 0.8 + D() * 0.5, { tint: [1, 5, 0, 1, 4][Math.floor(noise(x * 0.07, z * 0.07) * 4.99)] });
    else if (!town && r < 0.12) ctx.add('pebbles', x, z, W.fit('pebbles', 0.25, 0.3 + D() * 0.15), { space: 0.8 });
    else if (!town && r < 0.2 && pd > 3) ctx.add('fern', x, z, 0.7 + D() * 0.4, { space: 1 });
  }

  // boulders around the falls pool
  const [px, pzz] = [fall.x + fall.dx * 12, fall.z + fall.dz * 12];
  for (let i = 0; i < 22; i++) {
    const a = D() * 6.28, d = 11 + D() * 3, x = px + Math.cos(a) * d, z = pzz + Math.sin(a) * d;
    if (Math.hypot(x - fall.x, z - fall.z) < 9 || G.edgeDist(x, z) < 3) continue;
    ctx.add('boulder', x, z, 1 + D() * 1.3, { y: Math.min(F.height(x, z), 3) - 0.4 });
  }
}
