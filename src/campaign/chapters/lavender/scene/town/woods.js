import { fbm, rng } from '../../../../../core.js';
import { along, curve } from '../../../../geo.js';
import { M, C, WHITE, TAU, PI, Q, count, clamp, lit, eaveRoof, candles, bouquet, stoneBench, stepStone, paperLamp, face, TOWN, lerp } from './kit.js';
import { lanes, paved, sight, GATES } from './plan.js';
import { elderWillow } from './grove.js';

// Trees, path lanterns, lavender and the small things between the landmarks.

const TINT = { willow: [0x98b8d8, 0xa4bce0, 0x90b0cc], tree: [0xa0b8d0, 0xb0b8d8], pine: [0xa8b0d8, 0x98a8c8], blossom: [0xa8a0f0, 0x9898e8], bush: [0xa8c0d0, 0xb8b8d8] };

export function treeAdder(B) {
  const R = rng(99);
  return (kind, x, z, s = 1, solid = false) => {
    const t = TINT[kind];
    B.ctx.add(kind, x, z, s, { tint: t ? t[Math.floor(R() * t.length)] : undefined, space: 2.2 * s, solid: solid ? 0.5 * s : 0 });
  };
}

const lengthOf = (p) => { let L = 0; for (let i = 0; i < p.length - 1; i++) L += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); return L; };
const nearGate = (x, z, m = 0) => {
  for (const k in GATES) { const [a, b] = GATES[k].local(x, z); if (k === 'tunnel_s' ? Math.abs(a) < 30 + m && b < 5 + m && b > -30 : Math.abs(a) < (k === 'saffron_e' ? 24 : 16) + m && b < 4 + m && b > -24) return true; }
  return false;
};

/** Wayside shrine. */
function hokora(B, K) {
  K.mat(C.stone2, 'stone'); K.box(0, 0.3, 0, 1.5, 1.0, 1.2, { b: 0.05, ao: 0.3 }); K.box(0, 0.0, 0.75, 1.0, 0.3, 0.4, { b: 0.03 });
  K.mat(C.woodDark, 'wood'); K.box(0, 1.3, -0.1, 1.0, 1.0, 0.8, { b: 0.03 });
  K.mat(lit(0xffb060, 1.2), 'plain', M.emit); K.box(0, 1.25, 0.31, 0.6, 0.65, 0.02, { b: 0 });
  K.mat(C.wood, 'wood'); for (let i = -2; i <= 2; i++) K.box(i * 0.13, 1.25, 0.34, 0.03, 0.65, 0.03, { b: 0 });
  eaveRoof(K, 0, 1.8, -0.1, 1.15, 0, 0.8, { n: 4, a0: PI / 4, lift: 0.2, th: 0.1, nu: 4, nv: 3 });
  candles(K, 0.45, 0.8, 0.45, 2, 0.8); bouquet(K, -0.45, 0.8, 0.45, 1, WHITE);
  B.glow(0, 1.3, 0.6, 1.4, [0.35, 0.18, 0.07]);
}

/** Pergola hung with wisteria. */
function pergola(B, K, w = 4, d = 2.6) {
  const H = 2.9;
  K.mat(C.woodDark, 'wood');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.box((sx * w) / 2, H / 2 - 0.1, (sz * d) / 2, 0.2, H + 0.2, 0.2, { b: 0.03 }); const p = K.world((sx * w) / 2, 0, (sz * d) / 2); B.A.circ(p.x, p.z, 0.2); }
  for (const sz of [-1, 1]) K.box(0, H, (sz * d) / 2, w + 1, 0.2, 0.14, { b: 0.02 });
  for (let x = -w / 2 - 0.2; x <= w / 2 + 0.3; x += 0.55) K.box(x, H + 0.16, 0, 0.08, 0.14, d + 0.9, { b: 0 });
  for (let i = 0; i < 6; i++) { const p = K.world(B.rnd(-w / 2, w / 2), H + 0.35, B.rnd(-d / 2, d / 2)); B.flora.mass(p.x, p.y, p.z, 1.1, 0.35, 0.9, 0x6a8a70, 6, 0.7); }
  for (let i = 0, n = count(16, 0.6); i < n; i++) { const p = K.world(B.rnd(-w / 2 - 0.2, w / 2 + 0.2), H + 0.1, B.rnd(-d / 2, d / 2)); B.flora.wisteria(p.x, p.y, p.z, B.R() * 3, 0.9, B.rnd(0.5, 1.0)); }
  K.push(0, 0, -0.5); stoneBench(K); K.pop();
  const p = K.world(0, 0, -0.5), e = K.M.elements; B.A.rect(p.x, p.z, 1.05, 0.35, Math.atan2(e[8], e[10]));
  paperLamp(K, 0, H - 0.5, 0.3, 0.8, 0xffc080, 0.25); B.glow(0, H - 0.5, 0.3, 1.5); B.pool(0, 0, 3.5);
}

/** Field of lavender in parallel rows. */
function field(B, cx, cz, ry, rows, len, o = {}) {
  const c = Math.cos(ry), s = Math.sin(ry), gap = o.gap ?? 1.15;
  const W = (a, b) => [cx + a * c + b * s, cz - a * s + b * c];
  const ok = (x, z) => B.road(x, z) > 1 && paved.d(x, z) > 1 && B.clear(x, z, -0.8) && !B.inBuilding(x, z, 1) && B.wet(x, z) > 1.5 && B.ctx.free(x, z, 0.2) && Math.abs(B.h(x + 1, z) - B.h(x - 1, z)) + Math.abs(B.h(x, z + 1) - B.h(x, z - 1)) < 0.8;
  for (let i = 0; i < rows; i++) {
    const b = (i - (rows - 1) / 2) * gap, l = len * (o.round ? Math.sqrt(1 - ((b / ((rows * gap) / 2 + 0.5)) ** 2)) : 1);
    B.flora.row(B.h, W(-l / 2, b), W(l / 2, b), { s: o.s ?? 1.2, gap: 0.6, ok });
    for (let a = -l / 2; a <= l / 2; a += 1) { const [x, z] = W(a, b); if (ok(x, z)) B.mow(x, z, 0.5, 0.3); }
  }
  for (let a = -len / 2; a <= len / 2; a += 3) for (let b = (-rows * gap) / 2; b <= (rows * gap) / 2; b += 3) B.ctx.take(...W(a, b), 2);
}

export function buildDressing(B) {
  const { ctx, R } = B, roads = TOWN.roads;

  // lanterns along the roads
  for (const [name, every, off] of [['north', 13, 3.6], ['west', 13, 3.6], ['south', 12, 3.6], ['east', 11, 3.5], ['pond', 14, 3.4]]) {
    const p = curve(roads[name], 2), L = lengthOf(p);
    let side = name.length % 2 ? 1 : -1;
    for (let d = name === 'north' ? 16 : 8; d < L - 3; d += every, side = -side) {
      for (const [dd, sd] of [[0, side], [2, side], [-2, side], [0, -side]]) {
        const q = along(p, (d + dd) / L, sd * off);
        if (B.ok(q.x, q.z, 0.5, 0.8) && paved.d(q.x, q.z) > 3 && !Object.values(GATES).some((g) => Math.hypot(g.x - q.x, g.z - q.z) < 14) && !TOWN.lanterns.some(([lx, lz]) => Math.hypot(lx - q.x, lz - q.z) < 9) && Math.hypot(q.x - TOWN.graveyard[0], q.z - TOWN.graveyard[1]) > 15) { B.lamp(q.x, q.z, q.yaw, 1); break; }
      }
    }
  }

  // footpaths to the cottage doors
  for (const b of B.D.buildings) {
    if (b.style !== 'cottage' && b.style !== 'fuji') continue;
    for (let d = 0.6; d < 12; d += 1.05) {
      const x = b.door.x + b.fx * d, z = b.door.z + b.fz * d;
      if (lanes.d(x, z) < -0.3) break;
      B.tread(x, z, 1.1, 0.8);
      stepStone(B.K, x + b.fz * (Math.round(d) % 2 ? 0.15 : -0.15), B.h(x, z), z - b.fx * (Math.round(d) % 2 ? 0.15 : -0.15), 0.55);
    }
  }

  // small places to pause
  const spotNear = (x, z, r, reach = 5) => {
    for (let d = 0; d <= reach; d += 1) for (let i = 0, n = d ? 10 : 1; i < n; i++) { const px = x + Math.cos((i / n) * TAU) * d, pz = z + Math.sin((i / n) * TAU) * d; if (B.ok(px, pz, r, 1.2)) return [px, pz]; }
    return null;
  };
  const place = (x, z, r, tx, tz, fn, o = {}) => { const p = spotNear(x, z, r); if (p) B.put(p[0], p[1], face(p[0], p[1], tx, tz), (K) => fn(B, K), { space: r, ...o }); return p; };
  place(17, 24, 3, 4, 22, pergola);
  place(-24, -8, 1.2, -22, -14, hokora, { r: 0.8 });
  place(-6, 47, 1.2, 4, 47, hokora, { r: 0.8 });
  place(-58, 31.5, 1.2, -58, 25, hokora, { r: 0.8 });
  place(36, 12, 1.2, 30, 6, hokora, { r: 0.8 });

  // specimen trees inside town
  B.seed(77);
  for (const [k, x, z, s] of [['willow', -22, 27, 1.15], ['willow', 22, 33, 1.2], ['blossom', -9, -12, 0.95], ['tree', 24, 14, 0.9], ['willow', -3, 30, 0.9], ['tree', 20, -20, 0.85]]) {
    const p = spotNear(x, z, 1.2, 4);
    if (p && sight(p[0], p[1]) < 0.3) { B.tree(k, p[0], p[1], s, true); B.flora.patch(B.h, p[0], p[1], 2.2, 7, k === 'willow' ? 'lilies' : 'lavender', 0.8); }
  }
  // an elder wisteria willow east of the tower court
  elderWillow(B, 31, -40, 1.2, { clear: 1.5 });

  // lavender fields
  field(B, -24, -33, 0.35, 7, 26, { round: true });
  field(B, -8, -38, 0.1, 5, 12, { round: true });
  field(B, 14, 62, 0, 5, 9);
  field(B, -27, 46, 1.3, 4, 10);
  field(B, -62, 36, 0.1, 4, 12, { round: true });
  field(B, -44, 36, 1.2, 4, 10);
  field(B, 10, 30, 0.2, 3, 6, { round: true, s: 1 });
  field(B, -14, 30, -0.3, 3, 7, { round: true, s: 1 });
  field(B, 36, -8, 0.8, 3, 7, { round: true });

  // drifts of lavender beside the roads
  for (const name of ['north', 'west', 'south', 'east', 'lane']) {
    const p = curve(roads[name], 2), L = lengthOf(p);
    for (let d = 3; d < L; d += 0.9 / Math.sqrt(clamp(Q, 0.5, 1.2))) for (const sd of [-1, 1]) {
      const q = along(p, d / L, sd * (3.0 + R() * 0.8));
      if (fbm(q.x * 0.09 + 7, q.z * 0.09, 2) < 0.52 || !B.clear(q.x, q.z, -1.2) || B.road(q.x, q.z) < 0.6 || paved.d(q.x, q.z) < 1 || !ctx.free(q.x, q.z, 0.3) || nearGate(q.x, q.z)) continue;
      B.flora.lavender(q.x, B.h(q.x, q.z), q.z, 1.0 + R() * 0.3); B.mow(q.x, q.z, 0.6, 0.35);
    }
  }
}

export function buildWoods(B) {
  const { ctx, F } = B, R = rng(2718), [x0, z0, x1, z1] = ctx.box, TW = TOWN.tower;
  const slope = (x, z) => Math.hypot(F.height(x + 1.5, z) - F.height(x - 1.5, z), F.height(x, z + 1.5) - F.height(x, z - 1.5)) / 3;
  // pines on the crags over the tunnel
  for (const p of B.S.cragTops || []) ctx.add('pine', p.x, p.z, 0.8, { y: p.y - 0.8, tint: TINT.pine[0] });
  // a dark backdrop of pines behind the tower
  for (let i = 0; i < 16; i++) {
    const a = PI + (i / 15) * PI, r = 24 + (i % 3) * 5, x = TW.x + Math.cos(a) * r * 1.2, z = TW.z + Math.sin(a) * r;
    if (sight(x, z) < 0.2 && ctx.free(x, z, 2) && B.edge(x, z) > 3) B.tree(i % 4 === 1 ? 'willow' : 'pine', x, z, 1.1 + R() * 0.5);
  }
  // jittered grid keeps the woods even and their number bounded
  const step = 7.2 / Math.sqrt(clamp(0.55 + 0.45 * Q, 0.7, 1.15));
  for (let gx = x0 + 4; gx < x1 - 4; gx += step) for (let gz = z0 + 4; gz < z1 - 4; gz += step) {
    const x = gx + R() * step, z = gz + R() * step, r = R(), s = 0.9 + R() * 0.55;
    const e = ctx.edge(x, z);
    if (e < 3.5 || e > 52) continue;
    if (e > 24 && r > 0.4) continue;
    if (fbm(x * 0.035 + 11, z * 0.035, 3) < 0.4 && e > 9) continue;
    if (sight(x, z, 4) > 0.05 || nearGate(x, z) || Math.hypot(x - TW.x, z - TW.z) < 20) continue;
    if (!ctx.free(x, z, 2.6) || B.inBuilding(x, z, 4) || slope(x, z) > 0.7) continue;
    const grove = Math.hypot(x - TOWN.grove[0], z - TOWN.grove[1]) < 30, wet = ctx.water(x, z) < 26;
    const k = R();
    const kind = grove || wet ? (k < 0.75 ? 'willow' : 'tree') : e < 12 ? (k < 0.42 ? 'willow' : k < 0.72 ? 'tree' : k < 0.78 ? 'blossom' : 'pine') : k < 0.55 ? 'pine' : k < 0.85 ? 'tree' : 'willow';
    B.tree(kind, x, z, s * (e > 20 ? 1.2 : 1));
  }
  // undergrowth along the edge of town
  const n = Math.round(2600 * clamp(Q, 0.5, 1.2));
  for (let i = 0; i < n; i++) {
    const x = lerp(x0 + 40, x1 - 40, R()), z = lerp(z0 + 40, z1 - 40, R()), r = R(), s = 0.8 + R() * 0.6, e = ctx.edge(x, z);
    if (ctx.water(x, z) < 3 || paved.d(x, z) < 2 || nearGate(x, z) || B.inBuilding(x, z, 1.5)) continue;
    if (e > 0.5 && e < 6) {
      if (!ctx.free(x, z, 1)) continue;
      if (r < 0.5) ctx.add('bush', x, z, s, { space: 1.1, tint: TINT.bush[i % 2] });
      else if (r < 0.7) ctx.add('fern', x, z, s * 1.2, { space: 0.8, tint: 0xb0c8d8 });
      else if (r < 0.8) ctx.add('rock', x, z, s, { space: 1, tint: 0xd0c8e0 });
      else B.flora.patch(B.h, x, z, 1.5, 4);
    } else if (e < -2 && r < 0.35 && F.mask('grass', x, z) > 0.8 && fbm(x * 0.12 + 40, z * 0.12, 3) > 0.55 && ctx.free(x, z, 0.8) && B.clear(x, z, -1.5)) {
      ctx.add('flowers', x, z, s, { tint: [4, 4, 0, 3, 7][Math.floor(fbm(x * 0.05, z * 0.05 + 9, 2) * 20) % 5] });
    }
  }
  // mist gathering at the tree line
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU, d = 62 + R() * 14, x = Math.cos(a) * d, z = 15 + Math.sin(a) * d;
    if (Math.hypot(x - GATES.tunnel_s.x, z - GATES.tunnel_s.z) > 25) B.mist.push([x, F.height(x, z), z, 10 + R() * 5, 0.26]);
  }
  for (const [x, z] of [[-20, -30], [12, -62], [-8, -52], [32, -50]]) B.mist.push([x, F.height(x, z), z, 11, 0.3]);
}
