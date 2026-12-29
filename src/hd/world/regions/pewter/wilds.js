import { QUALITY } from '../../../shared.js';
import { FX } from '../../../town/kit.js';
import * as P from '../../../town/props.js';
import { fbm, noise, lerp, clamp } from '../../../../core.js';
import { face, SPOTS } from './common.js';
import { cairn, wallRun, stoneBench } from './stone.js';
import { leafBit } from './city.js';

const Q = clamp(QUALITY.k, 0.4, 1.4);
const WARM = [0xb4a48c, 0xa89e90, 0xb8a68a];

function along(pts, t, off = 0) {
  const L = []; let tot = 0;
  for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); L.push(l); tot += l; }
  let d = t * tot, i = 0; while (i < L.length - 1 && d > L[i]) d -= L[i++];
  const dx = (pts[i + 1][0] - pts[i][0]) / L[i], dz = (pts[i + 1][1] - pts[i][1]) / L[i];
  return [pts[i][0] + dx * d - dz * off, pts[i][1] + dz * d + dx * off];
}

/** Layered outcrop: one broad tilted mass with lower shelves around it. */
function outcrop(W, g, x, z, s, tall = 1) {
  const { R } = W, col = WARM[Math.floor(R() * 3)], y = W.low(x, z, 2 * s), a = R() * 6.28;
  const top = g.crag(x, y, z, 2.1 * s, 2.6 * s * tall, { col, taper: 0.78, beds: 2, sx: 1.5, sz: 1, ry: a, turf: 0.65, sink: 1.5 * s, tilt: 0.25 });
  for (let i = 0; i < 3; i++) {
    const b = a + i * 2.2 + R() * 0.7, d = 2.2 * s, px = x + Math.cos(b) * d, pz = z + Math.sin(b) * d, h = (1.0 + R() * 1.2) * s * (i ? 0.8 : 1.2);
    g.crag(px, W.low(px, pz, s), pz, 1.35 * s, h, { col, beds: 1, turf: 0.6, sink: s, crown: 0.2 });
  }
  for (let i = 0; i < 4; i++) { const b = R() * 6.28, d = (3.2 + R()) * s, px = x + Math.cos(b) * d, pz = z + Math.sin(b) * d, r = (0.25 + R() * 0.35) * s; g.chunk(px, W.F.height(px, pz) + r * 0.3, pz, r * 1.2, r, r, { col, turf: 0.3 }); }
  return top;
}

export function buildRoute(W) {
  const { G, F, ctx, site, R } = W, pts = G.ZONE.route3.pts;
  const g = W.rocks(303, { big: 0.15 });
  // outcrops inside the corridor
  for (const [t, off, s] of [[0.3, 10, 0.8], [0.55, -9.5, 0.9], [0.68, -10.5, 0.7], [0.87, 9.5, 0.8], [0.1, 10.5, 0.7]]) {
    const [x, z] = along(pts, t, off), p = W.find(x, z, 3.0 * s, 4, 3.5 * s); if (!p) continue;
    outcrop(W, g, p[0], p[1], s); W.area.circ(p[0], p[1], 2.7 * s); ctx.take(p[0], p[1], 3.8 * s);
  }
  // larger formations on the slopes
  const big = [[50, -224, 1.7], [74, -230, 2.1], [100, -222, 1.8], [118, -228, 2.2], [62, -175, 1.5], [110, -168, 1.9], [88, -248, 2.8], [58, -252, 2.5], [-30, -250, 2.4], [-6, -266, 3.0], [12, -246, 1.8], [-52, -240, 2.2]];
  for (const [x, z, s] of big) {
    if (!ctx.owns(x, z) || G.edgeDist(x, z) < 3 * s || !ctx.free(x, z, 3 * s) || G.waterDist(x, z) < 4 * s) continue;
    const top = outcrop(W, g, x, z, s, 1.0); ctx.take(x, z, 3.6 * s);
    if (R() < 0.5) ctx.add(R() < 0.5 ? 'maple' : 'pine', top[0], top[2], 0.8 + R() * 0.3, { y: top[1] - 0.6 });
  }
  // a balanced rock landmark
  { const x = 86, z = -224, y = W.low(x, z, 2); if (ctx.free(x, z, 2)) { const t = g.crag(x, y, z, 2.4, 6.5, { col: WARM[0], taper: 0.55, beds: 2, turf: 0, lean: [0, 0] }); g.chunk(t[0], t[1] + 1.2, t[2], 3.4, 1.9, 2.6, { col: WARM[2], turf: 0.6, g: t[1] - 2 }); ctx.take(x, z, 4.5); } }
  W.add(g.mesh({ name: 'pewter-outcrops' }), 320);

  site.chunk(0, 0, 0, 0, (C) => {
    for (const [t, sd] of [[0.1, -1], [0.27, 1], [0.47, -1], [0.62, -1], [0.83, 1]]) {
      const [x, z] = along(pts, t, sd * 3.9), [cx, cz] = along(pts, t);
      W.put(C, x, z, (px, pz) => face(px, pz, cx, cz) - Math.PI / 2, 0.3, (K) => P.routeLantern(K), { r: 0.25, space: 0.8 });
    }
    for (const [t, sd] of [[0.22, -1], [0.52, -1], [0.78, -1]]) { const [x, z] = along(pts, t, sd * 5); W.put(C, x, z, 0, 0.5, (K) => cairn(K, 1.1), { space: 0.8 }); }
    wallRun(W, C, [along(pts, 0.58, -5.2), along(pts, 0.62, -5.4), along(pts, 0.66, -5.2)], { h: 0.65 });
    wallRun(W, C, [along(pts, 0.38, 5.5), along(pts, 0.41, 5.8)], { h: 0.65 });
    const [bx, bz] = along(pts, 0.72, -6.5), [cx, cz] = along(pts, 0.72);
    W.put(C, bx, bz, (x, z) => face(x, z, cx, cz), 1.0, (K, c) => { stoneBench(K); c.rect(0, 0, 1.1, 0.35); }, { r: 0 });
    // the lass's leaf pile, heaped just behind her
    const [lx, lz] = SPOTS.r32, { K } = C, hx = lx + 0.6, hz = lz + 1.6, y = F.height(hx, hz);
    K.mat(0xb8642a, 'leaf', FX.leaf); K.ball(hx, y - 0.1, hz, 1.5, 0.6, 1.2, 12, 6, { wob: 0.2 });
    for (let i = 0; i < 260 * Q; i++) {
      const a = K.R() * 6.28, d = Math.sqrt(K.R()) * 3.2, px = hx + Math.cos(a) * d, pz = hz + Math.sin(a) * d * 0.85;
      leafBit(K, px, Math.max(F.height(px, pz) + 0.14, y - 0.08 + 0.62 * Math.sqrt(Math.max(0, 1 - (d / 1.5) ** 2))), pz, 0.17);
    }
    ctx.take(hx, hz, 2.5);
  }, 170);
  site.chunk(0, 0, 0, 0, (C) => {
    const { K } = C;
    for (let i = 0; i < 2200 * Q; i++) {
      const t = K.R(), [x, z] = along(pts, t, (K.R() < 0.5 ? -1 : 1) * (1.2 + K.R() * K.R() * 5));
      if (noise(x * 0.2, z * 0.2) < 0.45 || G.tallAt(x, z) > 0.1) continue;
      leafBit(K, x, F.height(x, z) + (G.pathDist(x, z) < -0.3 ? 0.03 : 0.12), z, 0.11);
    }
  }, 120);
}

function pickTree(R, x, z, h) {
  const n = fbm(x * 0.035 + 20, z * 0.035, 2), r = R(), route = x > 38;
  const pine = (route ? 0.08 : 0.16) + clamp((h - 10) / 45, 0, 0.45) + (x > 125 ? 0.15 : 0);
  if (r < pine) return 'pine';
  if (r > (route ? 0.96 : 0.9)) return 'tree';
  if (route && r > 0.88) return 'birch';
  const k = n + (R() - 0.5) * 0.16 + (route ? 0.05 : 0);
  return k < 0.45 ? 'maple' : k < 0.56 ? 'autumn' : 'ginkgo';
}
const treeScale = (k, s) => (k === 'maple' ? s * 1.2 : s);

export function buildWilds(W) {
  const { G, F, ctx, R, D } = W, cv = G.CAVES.west, fall = G.FALLS.pewter, pts = G.ZONE.route3.pts;
  const nearCave = (x, z, r) => Math.hypot(x - cv.x, z - cv.z) < r;
  // keep the view west from town to the waterfall open
  const vista = (x, z) => { const ox = x - fall.x, oz = z - fall.z, a = ox * fall.dx + oz * fall.dz, c = Math.abs(-ox * fall.dz + oz * fall.dx); return a > -6 && a < 45 && c < 8 + a * 0.15; };
  // and the view down Route 3 toward the mountain
  const corridor = (x, z) => x > 40 && x < 140 && G.zoneDist(G.ZONE.route3, x, z) < 9;

  // solid trees and boulders inside the Route 3 corridor (fixed count)
  for (let i = 0; i < 220; i++) {
    const t = R(), sd = R() < 0.5 ? -1 : 1, off = 6.5 + R() * 6.5, [x, z] = along(pts, t, sd * off), k = R(), s = R();
    if (G.zoneAt(x, z).id !== 'route3') continue;
    if (k < 0.4) { if (off > 8.5 && W.ok(x, z, 1.5) && ctx.free(x, z, 3.5)) { const kind = pickTree(R, x, z, 0); ctx.add(kind, x, z, treeScale(kind, 0.85 + s * 0.3), { solid: 0.5, space: 3.5 }); } }
    else if (k < 0.62) { const q = 0.6 + s * 0.4; if (W.ok(x, z, 1.6) && ctx.free(x, z, 2.5)) ctx.add('boulder', x, z, q, { solid: q * 1.3, space: 2.2 }); }
    else { const q = 0.8 + s * 0.6; if (W.ok(x, z, 0.8) && ctx.free(x, z, 1.5)) ctx.add('rock', x, z, q, { solid: q * 0.6, space: 1.2 }); }
  }

  // cliffs lining the route, turned to face it
  for (let i = 0; i < 26; i++) {
    const t = (i + D() * 0.8) / 26, sd = i % 2 ? 1 : -1, off = 20 + D() * 14, [x, z] = along(pts, t, sd * off), [cx, cz] = along(pts, t);
    if (!ctx.owns(x, z) || G.edgeDist(x, z) < 6 || G.waterDist(x, z) < 6 || !ctx.free(x, z, 5) || noise(x * 0.08, z * 0.08) < 0.35) continue;
    const s = 0.9 + D() * 0.7;
    if (D() < 0.3) ctx.add('spire', x, z, W.size('spire', s, s * 1.6), { space: 4 });
    else ctx.add('cliff', x, z, W.size('cliff', s, s * 1.8), { space: 5 * s, r: face(x, z, cx, cz) + (D() - 0.5) * 0.6 });
  }
  for (let i = 0; i < 300; i++) {
    const x = -110 + D() * 260, z = -310 + D() * 90; if (!ctx.owns(x, z)) continue;
    const e = G.edgeDist(x, z); if (e < 12 || e > 70 || nearCave(x, z, 30) || G.waterDist(x, z) < 8 || F.mask('extra', x, z) > 0) continue;
    if (noise(x * 0.06, z * 0.06 + 7) < 0.6 || !ctx.free(x, z, 7)) continue;
    const s = 1.2 + D() * 1.0;
    if (D() < 0.35) ctx.add('spire', x, z, W.size('spire', s, s * 1.6), { space: 5 });
    else ctx.add('cliff', x, z, W.size('cliff', s, s * 1.8), { space: 6 * s, r: face(x, z, x * 0.5, -190) });
  }

  // groves
  const nT = Math.round(10000 * lerp(0.65, 1.1, Q - 0.4));
  for (let i = 0; i < nT; i++) {
    const x = -130 + D() * 313, z = -330 + D() * 190; if (!ctx.owns(x, z)) continue;
    const e = G.edgeDist(x, z); if (e < 3.5 || e > 95) continue;
    if (e > 50 && D() < 0.5) continue;
    const h = F.height(x, z); if (h < 0 || h > 62 || nearCave(x, z, 24) || vista(x, z)) continue;
    if (F.mask('rock', x, z) > 0.4 || F.mask('extra', x, z) > 0.1 || W.slope(x, z) > 0.85 || G.waterDist(x, z) < 3.5) continue;
    if (fbm(x * 0.04 + 5, z * 0.04, 3) < (x > 40 ? 0.42 : 0.38)) continue;
    const sp = 2.6 + e * 0.03; if (!ctx.free(x, z, sp)) continue;
    const kind = pickTree(D, x, z, h);
    ctx.add(kind, x, z, treeScale(kind, 0.9 + D() * 0.55 + e * 0.004), { space: sp });
  }
  // willows by the water
  for (const [x, z] of [[70, -166], [99, -164], [-29, -158], [-47, -190]]) if (ctx.owns(x, z) && G.waterDist(x, z) > 1 && G.edgeDist(x, z) > 1 && ctx.free(x, z, 2)) ctx.add('willow', x, z, 1, { space: 3 });

  // undergrowth and edge dressing
  const nS = Math.round(8000 * Q);
  for (let i = 0; i < nS; i++) {
    const x = -80 + D() * 250, z = -245 + D() * 105; if (!ctx.owns(x, z)) continue;
    const e = G.edgeDist(x, z); if (e > 14) continue;
    const h = F.height(x, z), wd = G.waterDist(x, z), r = D();
    if (nearCave(x, z, 12)) continue;
    if (wd > -1 && wd < 2.5 && h < 1) { if (r < 0.5 && ctx.free(x, z, 0.8)) ctx.add(r < 0.25 ? 'reeds' : 'rock', x, z, 0.6 + D() * 0.6, { space: 0.7 }); continue; }
    if (wd < -1.5) { if (wd > -4 && r < 0.3 && h < 0) ctx.add('lily', x, z, 0.9 + D() * 0.5, { y: G.WATER_Y }); continue; }
    if (wd < 0) continue;
    const pd = G.pathDist(x, z); if (pd < 1.0 || G.buildingDist(x, z) < 1.5 || G.tallAt(x, z) > 0.02) continue;
    if (e > -1.5) {
      if (!ctx.free(x, z, 1.2) || W.slope(x, z) > 0.9) continue;
      const rocky = F.mask('rocky', x, z) > 0.5;
      if (r < (rocky ? 0.25 : 0.1)) ctx.add('rock', x, z, 0.8 + D() * 1.0, { space: 1 });
      else if (r < (rocky ? 0.33 : 0.12)) ctx.add('boulder', x, z, 0.7 + D() * 0.6, { space: 1.8 });
      else if (r < 0.75) ctx.add(D() < 0.75 ? 'autumnbush' : 'bush', x, z, 0.8 + D() * 0.7, { space: 1.1 });
      else if (r < 0.88) ctx.add('fern', x, z, 0.9 + D() * 0.6, { space: 0.8 });
      else if (r < 0.91) ctx.add('stump', x, z, W.size('stump', 1, 0.8), { space: 1.2 });
      else if (r < 0.93) ctx.add('log', x, z, W.size('log', 1, 0.9), { space: 2.2 });
      else if (r < 0.96 && W.has('mushroom')) ctx.add('mushroom', x, z, 1.2, { space: 0.6, glow: false });
      continue;
    }
    if (!W.ok(x, z, 0) || !ctx.free(x, z, 0.6)) continue;
    const town = G.zoneAt(x, z).id !== 'route3';
    if (F.mask('grass', x, z) > 0.7 && fbm(x * 0.12 + 40, z * 0.12) > 0.55) ctx.add('flowers', x, z, 0.8 + D() * 0.5, { tint: [1, 5, 0, 1, 4][Math.floor(noise(x * 0.07, z * 0.07) * 4.99)] });
    else if (!town && r < 0.14) ctx.add('pebbles', x, z, W.size('pebbles', 0.9 + D() * 0.6, 0.3 + D() * 0.15), { space: 1 });
    else if (!town && r < 0.22 && !corridor(x, z)) ctx.add('fern', x, z, 0.7 + D() * 0.4, { space: 1 });
  }

  // boulders around the falls pool
  const px = fall.x + fall.dx * 12, pz = fall.z + fall.dz * 12;
  for (let i = 0; i < 22; i++) {
    const a = D() * 6.28, d = 11 + D() * 3, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d;
    if (Math.hypot(x - fall.x, z - fall.z) < 9 || G.edgeDist(x, z) < 3) continue;
    ctx.add('boulder', x, z, 1 + D() * 1.3, { y: Math.min(F.height(x, z), 3) - 0.4 });
  }
}
