import { fbm, noise, lerp, clamp } from '../../../../../core.js';
import { RockGeo } from '../../../../../hd/world/regions/pewter/rock.js';
import { rowboat } from '../../../../../hd/world/regions/viridian/props.js';
import { ROUTE23, SCENERY, climb } from '../../layout/route23.js';
import { Q, count, face, rockMesh, TAU } from './kit.js';

// Woods, crags and the snowy range that closes in around the climb.

const STONE = [0xaea294, 0xa6a09c, 0xb2a698];

function treeFor(R, x, z) {
  const up = SCENERY.up(z), n = noise(x * 0.03 + 3, z * 0.03), k = R();
  if (z > 95) return k < 0.2 ? 'blossom' : k < 0.35 ? 'birch' : k < 0.5 ? 'pine' : 'tree';
  if (z > 55) return k < 0.3 ? 'pine' : k < 0.45 ? 'birch' : k < 0.55 ? 'blossom' : 'tree';
  if (k < 0.3 + up * 1.1) return 'pine';
  if (up < 0.5) return n < 0.35 ? 'ginkgo' : n < 0.45 ? 'maple' : k < 0.8 ? 'birch' : 'tree';
  return 'birch';
}

export function buildWilds(B) {
  const { F, D, Rn: R } = B, [x0, z0, x1, z1] = B.box, Lk = ROUTE23.lake, Fl = SCENERY.falls;
  const rnd = (a, b) => a + (b - a) * R();
  const edge = B.ctx.edge;
  const shore = (x, z) => (Math.abs(z - Lk.z) < 40 ? Math.min(SCENERY.shore(x, z), (Math.hypot((x - Fl.x - 7) / 9, (z - Fl.z) / 8) - 1) * 8) : 40);
  const inFalls = (x, z, m = 0) => x < Fl.x + 6 && x > Fl.x - 30 && Math.abs(z - Fl.z) < Fl.width * 0.8 + m;
  const down = (x, z) => face(x, z, x - (F.height(x + 2, z) - F.height(x - 2, z)), z - (F.height(x, z + 2) - F.height(x, z - 2)));

  // ---- the range ----
  const big = new RockGeo(81, { big: 1 });
  const cv = SCENERY.cave;
  const peaks = [
    [cv.x + 6, cv.z - 95, 20, 190, 80, 60], [cv.x - 85, cv.z - 70, 20, 140, 65, 55], [cv.x + 95, cv.z - 75, 20, 150, 65, 55],
    [cv.x - 40, cv.z - 60, 30, 95, 35, 30], [cv.x + 50, cv.z - 62, 30, 105, 35, 30],
    [-150, -150, 10, 130, 60, 70], [155, -140, 10, 125, 60, 70], [-160, -60, 0, 105, 55, 65], [165, -50, 0, 110, 55, 65],
    [-165, 30, -5, 80, 50, 60], [170, 40, -5, 85, 50, 60], [-230, -220, 10, 170, 90, 80], [230, -230, 10, 180, 90, 80],
  ];
  for (const [x, z, y, h, rx, rz] of peaks) big.peak(x, y, z, h, rx, rz, { aretes: 6, pw: 1.15, blunt: 0.15, col: 0xa4a0a4, turf: 0.4, seg: Q < 0.6 ? 32 : 56, rows: Q < 0.6 ? 10 : 18 });
  B.root.add(rockMesh(big, { cast: false, receive: false, name: 'r23-range' }));
  for (const [x, y, z, r] of [[-60, 95, cv.z - 50, 18], [70, 105, cv.z - 55, 20], [0, 130, cv.z - 60, 16], [-120, 80, -120, 16], [125, 85, -110, 16]]) B.mist.push({ x, y, z, r, a: 0.35 });

  // ---- crags along the canyon ----
  const beforeCheck = (x, z) => ROUTE23.checks.some((c) => Math.abs(x - c.at[0]) < 34 && z - c.at[1] > -2 && z - c.at[1] < 22);
  for (let i = 0; i < 260; i++) {
    const x = rnd(-100, 100), z = rnd(cv.z - 10, 60), e = edge(x, z), up = SCENERY.up(z);
    if (e < 12 || e > 50 || R() > 0.3 + up * 0.5 || !B.free(x, z, 6)) continue;
    if (Math.hypot(x - SCENERY.hollow.x, z - SCENERY.hollow.z) < 26) continue;
    const r = rnd(2.5, 4.5) + up * 2, g = B.low(x, z, r), h = rnd(8, 16) * (0.7 + up * 0.9) + (F.height(x, z) - g);
    if (e < r + 2 || beforeCheck(x, z)) continue;
    const top = B.rock(x, z).crag(x, g - 2, z, r, h, { col: STONE[i % 3], turf: lerp(0.6, 0.2, up), beds: 3, taper: 0.6, crown: 0.5, g, lod: e > 25 ? 1 : 0 });
    if (e < 25) B.rock(x, z).crag(x + r, g - 2, z + r * 0.6, r * 0.6, h * 0.55, { col: STONE[(i + 1) % 3], turf: lerp(0.6, 0.2, up), beds: 2, taper: 0.7, g });
    else if (R() < 0.3) B.add('pine', top[0], top[2], 0.9, { y: top[1] - 1.5 });
    B.take(x, z, r + 1);
  }
  // shared cliffs and spires nearer the road
  for (let i = 0; i < count(350); i++) {
    const x = rnd(-90, 90), z = rnd(cv.z, 70), e = edge(x, z), up = SCENERY.up(z);
    if (e < 7 || e > 30 || R() > 0.3 + up * 0.6 || shore(x, z) < 8 || !B.free(x, z, 4)) continue;
    const s = rnd(0.8, 1.3) + up * 0.5;
    if (e < 4 * s || beforeCheck(x, z)) continue;
    if (R() < 0.3 + up * 0.2) B.add('spire', x, z, s, { space: 3 * s });
    else B.add('cliff', x, z, s, { space: 4 * s, r: down(x, z) + rnd(-0.3, 0.3) });
  }

  // ---- waterfall rocks ----
  const FR = B.rock(Fl.x, Fl.z, 'falls');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = Fl.x - 1 + i * 1.5, z = Fl.z + s * (Fl.width * 0.5 + 3 + i * 4.5), g = Math.min(F.height(x, z), 0);
      FR.crag(x, g - 2, z, 3.5 + i * 0.4, Fl.top + 4 + i * 2 - g + rnd(0, 3), { col: STONE[i % 3], turf: 0.6, beds: 3, taper: 0.75, g: 0 });
    }
    for (let i = 0; i < 5; i++) { const r = rnd(0.8, 2); FR.chunk(Fl.x + rnd(2, 7), B.WATER_Y + r * 0.2, Fl.z + s * rnd(5, 10), r * 1.3, r, r, { col: STONE[i % 3], turf: 0.5, g: B.WATER_Y }); }
  }

  // ---- woods ----
  const nT = Math.round(7000 * clamp(0.55 + 0.45 * Q, 0.7, 1.15));
  for (let i = 0; i < nT; i++) {
    const x = rnd(x0 + 5, x1 - 5), z = rnd(z0 + 5, z1 - 5), e = edge(x, z);
    if (e < 3 || e > 75) continue;
    const up = SCENERY.up(z), h = F.height(x, z);
    if (h - climb(z) > 45 || shore(x, z) < 4 || inFalls(x, z, 3)) continue;
    if (z > SCENERY.gate.z - 8 && Math.abs(x) < 52 && z < SCENERY.gate.z + 12) continue;
    if (fbm(x * 0.04 + 5, z * 0.04, 3) < 0.36 + up * 0.12) continue;
    if (F.mask('rock', x, z) > 0.55 || B.slope(x, z) > 0.95) continue;
    const sp = 2.5 + e * 0.03 + up * 0.6; if (!B.free(x, z, sp)) continue;
    const kind = treeFor(R, x, z);
    B.add(kind, x, z, (kind === 'maple' ? 1.2 : 1) * rnd(0.9, 1.45) * (kind === 'pine' ? 1 + up * 0.15 : 1), { space: sp });
  }
  // willows and blossoms by the water
  for (const [x, z, k] of [[-30, 70, 'willow'], [32, 70, 'willow'], [-30, 99, 'willow'], [34, 99, 'blossom'], [58, 84, 'willow'], [-34, 104, 'blossom'], [40, 66, 'blossom']]) {
    if (edge(x, z) > 1.5 && B.free(x, z, 2)) B.add(k, x, z, 1.15, { space: 3 });
  }

  // ---- undergrowth ----
  for (let i = 0; i < count(7000); i++) {
    const x = rnd(-70, 70), z = rnd(cv.z - 5, SCENERY.gate.z + 10), e = edge(x, z), wd = shore(x, z), k = R(), up = SCENERY.up(z);
    if (wd < 2.5) {
      if (D.deckSet.d(x, z, 6) < 3 || Math.abs(x - ROUTE23.bridge.x) < 7) continue;
      if (wd < -1.5) { if (wd > -5 && k < 0.12) B.add('lily', x, z, rnd(0.9, 1.4), { y: B.WATER_Y }); continue; }
      if (!B.free(x, z, 0.7)) continue;
      const open = e < 0;
      if (k < (open ? 0.12 : 0.5) && noise(x * 0.15, z * 0.15) > 0.45) B.add('reeds', x, z, rnd(0.7, 1.3), { space: 0.7, y: Math.max(F.height(x, z), B.WATER_Y - 0.2) });
      else if (k > (open ? 0.97 : 0.8)) B.add('rock', x, z, rnd(0.7, 1.5), { space: 1 });
      continue;
    }
    if (e > 12 || !B.clear(x, z, 0)) continue;
    if (e > -0.5) {
      if (!B.free(x, z, 0.8) || B.slope(x, z) > 1.0) continue;
      if (k < 0.12 + up * 0.3) B.add('rock', x, z, rnd(0.8, 1.8), { space: 1 });
      else if (k < 0.16 + up * 0.38 && e > 2) B.add('boulder', x, z, rnd(0.7, 1.4), { space: 2 });
      else if (k < 0.75) B.add(up > 0.1 && up < 0.45 && R() < 0.15 ? 'autumnbush' : 'bush', x, z, rnd(0.8, 1.5), { space: 1 });
      else if (k < 0.9) B.add('fern', x, z, rnd(0.9, 1.5), { space: 0.8 });
      else if (k < 0.93 && up < 0.6) B.add('stump', x, z, 1, { space: 1.2 });
      else if (k < 0.95 && up < 0.6) B.add('log', x, z, 1, { space: 2.2 });
      continue;
    }
    if (F.mask('grass', x, z) < 0.9 || [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(([a, b]) => F.mask('grass', x + a, z + b) < 0.6) || F.mask('tall', x, z) > 0.02 || !B.free(x, z, 0.5) || D.roadSet.d(x, z, 4) < 1.5) continue;
    if (fbm(x * 0.12 + 40, z * 0.12, 3) > 0.52 + up * 0.08) {
      const pal = up < 0.2 ? [0, 1, 2, 3, 7] : up < 0.55 ? [1, 5, 6, 0] : [3, 4, 0, 6];
      B.add('flowers', x, z, rnd(0.8, 1.3), { tint: pal[Math.floor(noise(x * 0.07, z * 0.07) * 9) % pal.length] });
    } else if (k < 0.05 + up * 0.15) B.add('pebbles', x, z, rnd(0.9, 1.4), { space: 1 });
  }

  // a rowboat drawn up on the far shore
  const bx = Lk.x - 34, bz = Lk.z + 7.5;
  B.at(bx, B.WATER_Y + 0.05, bz, 1.1, ({ K }) => rowboat(K, 0x3f6a9a));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; B.add('reeds', bx + Math.cos(a) * 3, bz + 2 + Math.sin(a), 1.1); }
}
