import { rng, fbm } from '../../../core.js';
import { QUALITY } from '../../shared.js';
import { WATER_Y, PLAZA_R, BRIDGE, FALLS, RIVER, ROAD, wx, wz, waterUV, bridgeLocal, inFeeder, fallsLocal, bedDist } from './layout.js';
import { POLES, GATE, PAVILION, BOATS, LANTERNS } from './plaza.js';

export function plantScenery(F) {
  const R = rng(2424), items = [], taken = [];
  const add = (kind, u, v, s = 1, o = {}) => { const x = wx(u, v), z = wz(u, v); items.push({ kind, x, y: o.y ?? F.height(x, z), z, s, r: R() * 6.283, ...o }); };
  const H = (u, v) => F.height(wx(u, v), wz(u, v));
  const inside = (u, v) => F.contains(wx(u, v) + 3, wz(u, v) + 3) && F.contains(wx(u, v) - 3, wz(u, v) - 3);
  const free = (u, v, d) => !taken.some(([a, b, r]) => (a - u) ** 2 + (b - v) ** 2 < (d + r) ** 2);
  const road = (u, v) => { let d = 1e9; for (let i = 0; i < ROAD.length - 1; i++) { const [a, b] = ROAD[i], [c, e] = ROAD[i + 1], ex = c - a, ey = e - b, t = Math.max(0, Math.min(1, ((u - a) * ex + (v - b) * ey) / (ex * ex + ey * ey))); d = Math.min(d, Math.hypot(u - a - ex * t, v - b - ey * t)); } return d; };
  const onWorks = (u, v, m) => { const [a, c] = bridgeLocal(u, v); return Math.abs(a) < BRIDGE.hl + 30 && Math.abs(c) < BRIDGE.hw + m; };
  taken.push([GATE.u, GATE.v, 10], [PAVILION.u, PAVILION.v, 7]);
  for (const [d, r] of POLES) { const t = (d * Math.PI) / 180; taken.push([Math.sin(t) * r, Math.cos(t) * r, 2.5]); }
  for (const [u, v] of BOATS) taken.push([u, v, 4]);
  for (const [u, v] of LANTERNS) taken.push([u, v, 1.5]);

  // Hero cherries framing the view.
  const heroes = [[-34, 50, 1.8], [-40, 40, 1.6], [48, 40, 1.8], [40, 54, 1.6], [-50, 22, 1.7], [-51, 6, 1.6], [-51, -10, 1.7], [-15, -29, 1.6], [-19, -27, 1.4], [-56, -24, 1.8], [-62, -34, 1.8], [-70, -44, 1.7], [-24, -44, 1.6], [-6, -33, 1.8], [-13, -42, 1.7], [-1, -44, 1.7], [1, -36, 1.3], [-20, -38, 1.5], [32, -14, 1.5], [30, -2, 1.4], [28, -28, 1.5], [26, -50, 1.5]];
  for (const [u, v, s] of heroes) if (waterUV(u, v) > 2 && !onWorks(u, v, 2) && free(u, v, 1)) { taken.push([u, v, 4]); add('blossom', u, v, s, { variant: 0 }); }

  // Groves: blossom near the water, mixed woodland behind.
  const want = Math.round(190 * Math.min(1.2, 0.5 + 0.5 * QUALITY.k));
  let n = 0;
  for (let i = 0; i < 4000 && n < want; i++) {
    const a = R() * 6.283, d = 28 + Math.sqrt(R()) * 105, u = Math.cos(a) * d, v = Math.sin(a) * d;
    if (!inside(u, v)) continue;
    const wd = waterUV(u, v); if (wd < 4) continue;
    // keep the corridor between bridge and falls open
    const [fa, fc] = fallsLocal(u, v);
    if (fa > -2 && fa < 60 && Math.abs(fc) < 26) continue;
    if (v > 10 && v < 70 && Math.abs(u) < 26 + v * 0.1) continue;
    if (onWorks(u, v, 4) || road(u, v) < 7 || inFeeder(u, v) || F.mask('rock', wx(u, v), wz(u, v)) > 0.2) continue;
    if (fbm(u * 0.05 + 9, v * 0.05) < 0.36 || !free(u, v, 3)) continue;
    taken.push([u, v, 2.6]); n++;
    const h = H(u, v), r = R(), near = wd < 22 && d < 90;
    const kind = near ? (r < 0.8 ? 'blossom' : 'tree') : h > 18 ? (r < 0.5 ? 'pine' : r < 0.75 ? 'tree' : 'blossom') : r < 0.5 ? 'blossom' : r < 0.88 ? 'tree' : 'pine';
    add(kind, u, v, 1.0 + R() * 0.7, kind === 'tree' ? { variant: [0, 1, 4][i % 3] } : {});
  }

  // Undergrowth and banks.
  for (let i = 0; i < 1600 * Math.min(1.2, QUALITY.k); i++) {
    const a = R() * 6.283, d = 19 + R() * 50, u = Math.cos(a) * d, v = Math.sin(a) * d;
    if (!inside(u, v) || onWorks(u, v, 1) || road(u, v) < 3.5) continue;
    const wd = waterUV(u, v), h = H(u, v);
    if (wd > -1 && wd < 1.8) { if (d > 24 && R() < 0.5 && free(u, v, 1)) { taken.push([u, v, 1]); add(R() < 0.55 ? 'reeds' : 'rock', u, v, 0.7 + R() * 0.8); } continue; }
    if (wd < -1.5 && wd > -5 && u > 14 && d > 24 && v < 50 && R() < 0.6 && free(u, v, 1)) { add('lily', u, v, 1 + R() * 0.8, { y: WATER_Y }); continue; }
    if (wd < 2 || h > 12) continue;
    if (d > 25 && R() < 0.14 && free(u, v, 1.5)) { taken.push([u, v, 1.5]); add(R() < 0.75 ? 'bush' : 'rock', u, v, 1 + R() * 0.8); }
    else if (d < 40 && d > PLAZA_R + 3 && fbm(u * 0.15 + 5, v * 0.15) > 0.5 && free(u, v, 0.5)) add('flowers', u, v, 1.1 + R() * 0.5, { tint: [2, 7, 0, 1][Math.floor(a * 1.5) % 4] });
  }

  // Boulders in the current and around the plunge pool.
  const fw = (a, c) => [FALLS.u + FALLS.du * a - FALLS.dv * c, FALLS.v + FALLS.dv * a + FALLS.du * c];
  for (let i = 0; i < 22; i++) { const s = (i % 2 ? 1 : -1) * (FALLS.width * 0.65 + R() * 24), [u, v] = fw(R() * 8 + Math.max(0, Math.abs(s) - 16) * -0.4, s); add('boulder', u, v, 2 + R() * 2.5, { y: WATER_Y - 0.6 }); }
  // trees clinging to the shelf in front of the cliff
  for (let i = 0; i < 60; i++) { const s = (i % 2 ? 1 : -1) * (17 + R() * 50), [u, v] = fw(14 - R() * 40, s); if (!inside(u, v)) continue; const h = H(u, v); if (h > 5 && F.mask('rock', wx(u, v), wz(u, v)) < 0.3 && free(u, v, 3)) { taken.push([u, v, 3]); add(R() < 0.5 ? 'pine' : 'blossom', u, v, 1.2 + R() * 0.6); } }
  for (let i = 0; i < 14; i++) { const s = (i % 2 ? 1 : -1) * (28 + (i >> 1) * 5 + R() * 2), [u, v] = fw(16 - (Math.abs(s) - 20) * 0.5 + R() * 5, s); if (inside(u, v)) add(i % 3 ? 'blossom' : 'tree', u, v, 1.4 + R() * 0.6, { y: Math.max(H(u, v), WATER_Y + 0.3) }); }
  for (const [i, o, s] of [[10, 0.6, 1.6], [13, -0.55, 1.3], [46, 0.45, 1.2], [52, -0.4, 1.5]]) {
    const A = RIVER[i], B = RIVER[i + 1], du = B.u - A.u, dv = B.v - A.v, l = Math.hypot(du, dv);
    const u = A.u - (dv / l) * A.w * o, v = A.v + (du / l) * A.w * o;
    if (!onWorks(u, v, 6)) add('boulder', u, v, s, { y: WATER_Y - 1.2 });
  }
  // low flowers in the plaza beds, kept off the trainers' spots
  for (let i = 0; i < 400; i++) {
    const a = R() * 6.283, d = 11.3 + R() * 2.4, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (bedDist(x, z) > -0.8 || Math.hypot(x + 4.5, z - 12) < 2.5 || Math.hypot(x + 8, z + 9.5) < 3) continue;
    if (x > 2 && z > 2 && R() < 0.7) continue;
    items.push({ kind: 'flowers', x, y: 0, z, s: 0.8 + R() * 0.3, r: R() * 6.28, tint: [2, 0, 7, 1, 2, 0][Math.floor(((a / 6.283) * 6 + 0.5)) % 6] });
  }
  return items;
}
