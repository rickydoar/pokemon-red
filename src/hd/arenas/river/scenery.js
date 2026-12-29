import { rng, fbm } from '../../../core.js';
import { QUALITY } from '../../shared.js';
import { WATER_Y, PLAZA_R, BRIDGE, FALLS, ELDER, PAGODA, PAVILION, wx, wz, waterUV, roadDist, bridgeLocal, bridgeUV, inFeeder, fallsLocal, lawnUV } from './layout.js';
import { POLES, GATE, BOATS, LANTERNS } from './plaza.js';
import { PIERS } from './bridge.js';
import { riverPoint } from './current.js';

const fw = (a, c) => [FALLS.u + FALLS.du * a - FALLS.dv * c, FALLS.v + FALLS.dv * a + FALLS.du * c];
// Boulders breaking the current: [distance along the river, fraction across, scale].
const RAPIDS = [[20, 0.5, 2.2], [28, -0.45, 1.8], [70, -0.45, 1.5], [76, 0.5, 1.2], [128, -0.45, 1.5], [142, 0.35, 1.7], [168, -0.3, 1.6]];
const rapids = RAPIDS.map(([s, o, k]) => { const w = riverPoint(s).w, p = riverPoint(s, o * w); return { ...p, k }; });

export function currentWakes() {
  const out = PIERS.map((a) => { const [u, v] = bridgeUV(a, BRIDGE.hw); return { x: wx(u, v), z: wz(u, v), r: Math.abs(a) < 20 ? 2.0 : 1.5, len: 18 }; });
  for (const r of rapids.slice(2)) out.push({ x: r.x, z: r.z, r: 1.15 * r.k, len: 12 });
  return out;
}

export function plantScenery(F) {
  const R = rng(2424), items = [], taken = [];
  const add = (kind, u, v, s = 1, o = {}) => { const x = wx(u, v), z = wz(u, v); items.push({ kind, x, y: o.y ?? F.height(x, z), z, s, r: R() * 6.283, ...o }); };
  const H = (u, v) => F.height(wx(u, v), wz(u, v));
  const rock = (u, v) => F.mask('rock', wx(u, v), wz(u, v));
  const inside = (u, v) => F.contains(wx(u, v) + 4, wz(u, v) + 4) && F.contains(wx(u, v) - 4, wz(u, v) - 4);
  const free = (u, v, d) => !taken.some(([a, b, r]) => (a - u) ** 2 + (b - v) ** 2 < (d + r) ** 2);
  const road = (u, v) => roadDist(u, v) + 2.4;
  const onWorks = (u, v, m) => { const [a, c] = bridgeLocal(u, v); return Math.abs(a) < BRIDGE.hl + 30 && Math.abs(c) < BRIDGE.hw + m; };
  taken.push([GATE.u, GATE.v, 10], [PAVILION.u, PAVILION.v, 8], [ELDER.u, ELDER.v, 13], [PAGODA.u, PAGODA.v, 13]);
  // sight lines to the pagoda and the pavilion
  for (let t = 0.3; t < 0.95; t += 0.08) taken.push([PAGODA.u * t, PAGODA.v * t, 7]);
  for (let t = 0.4; t < 0.95; t += 0.1) taken.push([ELDER.u * t, ELDER.v * t, 6]);
  for (let t = 0.5; t < 1; t += 0.15) taken.push([PAVILION.u * t, PAVILION.v * t, 8]);
  for (const [d, r] of POLES) { const t = (d * Math.PI) / 180; taken.push([Math.sin(t) * r, Math.cos(t) * r, 2.5]); }
  for (const [u, v] of BOATS) taken.push([u, v, 4]);
  for (const [u, v] of LANTERNS) taken.push([u, v, 1.5]);

  // Hero cherries framing the view.
  const heroes = [[47, 40, 1.8], [40, 54, 1.6], [50, 26, 1.6], [-51, 20, 1.7], [-52, 4, 1.6], [-53, -12, 1.7], [-60, -14, 1.7], [-58, -52, 1.6],
    [-14, -32, 1.6], [-6, -36, 1.8], [-12, -46, 1.7], [0, -50, 1.6], [-16, -58, 1.7], [-22, -72, 1.8], [-40, -84, 1.8], [-8, -80, 1.6],
    [32, -14, 1.5], [34, -2, 1.4], [28, -28, 1.5], [26, -52, 1.5], [24, -66, 1.5], [2, -68, 1.5]];
  for (const [u, v, s] of heroes) if (waterUV(u, v) > 2 && !onWorks(u, v, 2) && free(u, v, 0.5)) { taken.push([u, v, 4]); add('blossom', u, v, s, { variant: 0 }); }

  // Groves: blossom near the water, mixed woodland behind.
  const want = Math.round(200 * Math.min(1.2, 0.5 + 0.5 * QUALITY.k));
  let n = 0;
  for (let i = 0; i < 5000 && n < want; i++) {
    const a = R() * 6.283, d = 30 + Math.sqrt(R()) * 115, u = Math.cos(a) * d, v = Math.sin(a) * d;
    if (!inside(u, v)) continue;
    const wd = waterUV(u, v); if (wd < 4) continue;
    // keep the corridor between bridge and falls open
    const [fa, fc] = fallsLocal(u, v);
    if (fa > -2 && fa < 60 && Math.abs(fc) < 26) continue;
    if (v > 10 && v < 70 && Math.abs(u) < 26 + v * 0.1) continue;
    if (onWorks(u, v, 4) || road(u, v) < 7 || inFeeder(u, v) || rock(u, v) > 0.2) continue;
    if (fbm(u * 0.05 + 9, v * 0.05) < 0.34 || !free(u, v, 3)) continue;
    taken.push([u, v, 2.6]); n++;
    const h = H(u, v), r = R(), near = wd < 22 && d < 100;
    const kind = near ? (r < 0.75 ? 'blossom' : 'tree') : h > 18 ? (r < 0.5 ? 'pine' : r < 0.75 ? 'tree' : 'blossom') : r < 0.45 ? 'blossom' : r < 0.88 ? 'tree' : 'pine';
    add(kind, u, v, 1.0 + R() * 0.7, kind === 'tree' ? { variant: i % 2 } : {});
  }

  // Undergrowth and banks.
  for (let i = 0; i < 1800 * Math.min(1.2, QUALITY.k); i++) {
    const a = R() * 6.283, d = 19 + R() * 55, u = Math.cos(a) * d, v = Math.sin(a) * d;
    if (!inside(u, v) || onWorks(u, v, 1) || road(u, v) < 3.5) continue;
    const wd = waterUV(u, v), h = H(u, v);
    if (wd > -1 && wd < 1.8) { if (d > 24 && R() < 0.5 && free(u, v, 1)) { taken.push([u, v, 1]); add(R() < 0.55 ? 'reeds' : 'rock', u, v, 0.7 + R() * 0.8); } continue; }
    if (wd < -1.5 && wd > -5 && u > 14 && d > 24 && v < 50 && R() < 0.6 && free(u, v, 1)) { add('lily', u, v, 1 + R() * 0.8, { y: WATER_Y }); continue; }
    if (wd < 2 || h > 14) continue;
    if (d > 26 && R() < 0.14 && free(u, v, 1.5)) { taken.push([u, v, 1.5]); add(R() < 0.75 ? 'bush' : 'rock', u, v, 1 + R() * 0.8); }
    else if (d < 42 && d > PLAZA_R + 3.5 && fbm(u * 0.15 + 5, v * 0.15) > 0.5 && free(u, v, 0.3)) add('flowers', u, v, 1.1 + R() * 0.5, { tint: [2, 7, 0, 1][Math.floor(a * 1.5) % 4] });
  }

  // Boulders around the plunge pool and trees softening the cliff.
  for (let i = 0; i < 24; i++) { const s = (i % 2 ? 1 : -1) * (FALLS.width * 0.65 + R() * 24), [u, v] = fw(R() * 8 - Math.max(0, Math.abs(s) - 20) * 0.4, s); add('boulder', u, v, 2 + R() * 2.5, { y: WATER_Y - 0.6 }); }
  for (let i = 0; i < 90; i++) {
    const s = (i % 2 ? 1 : -1) * (17 + R() * 55), [u, v] = fw(18 - R() * 45, s);
    if (!inside(u, v)) continue;
    if (H(u, v) > 5 && rock(u, v) < 0.3 && free(u, v, 3)) { taken.push([u, v, 3]); add(R() < 0.45 ? 'pine' : R() < 0.5 ? 'blossom' : 'tree', u, v, 1.2 + R() * 0.6, { variant: 1 }); }
  }
  for (let i = 0; i < 14; i++) {
    const s = (i % 2 ? 1 : -1) * (28 + (i >> 1) * 5 + R() * 2), [u, v] = fw(18 - (Math.abs(s) - 20) * 0.5 + R() * 5, s);
    if (inside(u, v) && waterUV(u, v) > 0 && !onWorks(u, v, 3)) add(i % 3 ? 'blossom' : 'tree', u, v, 1.4 + R() * 0.6, { variant: 0 });
  }
  // flower drifts along the outer edge of the plaza lawns
  for (let i = 0; i < 400; i++) {
    const a = R() * 6.283, d = 11.8 + R() * 2.2, u = Math.cos(a) * d, v = Math.sin(a) * d;
    if (lawnUV(u, v) < -0.7 && fbm(u * 0.22 + 2, v * 0.22) > 0.52 && free(u, v, 0.35)) { taken.push([u, v, 0.35]); add('flowers', u, v, 0.9 + R() * 0.4, { y: 0, tint: [2, 0, 7, 2][Math.floor(a * 1.3) % 4] }); }
  }
  // shrubs and outcrops on the open slope below the pagoda
  const face = Math.atan2(-PAGODA.v, -PAGODA.u);
  for (let i = 0; i < 40; i++) {
    const a = face + (R() - 0.5) * 2.4, d = 12 + R() * 26, u = PAGODA.u + Math.cos(a) * d, v = PAGODA.v + Math.sin(a) * d;
    if (waterUV(u, v) < 2) continue;
    if (i % 4 === 0) add('boulder', u, v, 1.1 + R() * 0.9, { y: H(u, v) - 0.4 });
    else add('bush', u, v, 1.8 + R() * 1.2);
  }
  for (const r of rapids) items.push({ kind: 'boulder', x: r.x, y: WATER_Y + 0.55 * r.k, z: r.z, s: r.k, r: R() * 6.28 });

  return items;
}
