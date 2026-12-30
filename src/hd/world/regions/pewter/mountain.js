import { QUALITY } from '../../../shared.js';
import { rng, clamp } from '../../../../core.js';
import { crystals } from './cave.js';
import { MASSIF } from './env.js';

const STONE = [0xaea294, 0xaaa196, 0xb2a392];

export function buildMountain(W) {
  const { G, F, ctx } = W, R = rng(808), rnd = (a, b) => a + (b - a) * R();
  const cv = G.CAVES.west;
  const big = W.rocks(81, { big: 1 }), near = W.rocks(82, { big: 0.8 });
  const col = () => STONE[Math.floor(R() * 3)];

  // ---- summit crown rising out of the plateau, unless the terrain raises its own ----
  // [x, z, base, height, rx, rz, opts]
  const crown = [
    [181, -230, 78, 118, 28, 72, { aretes: 6, lean: [-5, -12], pw: 0.95, col: 0xa8a09c, blunt: 0.6 }],
    [181, -204, 84, 80, 20, 40, { aretes: 5, lean: [-2, 4], pw: 1.05, col: 0xa8a09c, blunt: 0.4 }],
    [179, -274, 60, 90, 28, 44, { aretes: 6, lean: [-2, 5], pw: 1.1, blunt: 0.4 }],
    [182, -168, 60, 70, 28, 42, { aretes: 6, lean: [-2, -4], pw: 1.1, blunt: 0.4 }],
    [176, -302, 40, 58, 26, 32, { aretes: 5, pw: 1.1, turf: 0.5 }],
    [178, -144, 35, 56, 26, 32, { aretes: 5, pw: 1.1, turf: 0.5 }],
    [168, -250, 66, 64, 20, 26, { aretes: 5, lean: [5, 2], pw: 1.0, blunt: 0.4 }],
    [172, -186, 72, 56, 14, 24, { aretes: 5, lean: [5, -2], pw: 1.0, blunt: 0.4 }],
  ];
  if (!MASSIF) for (const [x, z, y, h, rx, rz, o] of crown) big.peak(x, y, z, h, rx, rz, { rxE: Math.min(rx, 198 - x), ...o });

  // x on the west slope where the terrain first reaches height h
  const slopeX = (z, h) => { for (let x = 115; x < 182; x += 1) if (F.height(x, z) > h) return x; return null; };
  const safe = (x, z, r) => G.edgeDist(x, z) > r + 1.5;
  const perches = [];
  const crag = (g, x, z, r, top, o = {}) => {
    if (!safe(x, z, r * 0.8)) return null;
    const lo = W.low(x, z, r) - 2;
    if (top - lo < 3) return null;
    ctx.take(x, z, r * 0.9);
    return g.crag(x, lo, z, r, top - lo, { col: col(), taper: 0.72, beds: 3, lean: [r * 0.35, rnd(-0.25, 0.25) * r], turf: 0.6, sink: 3, aoH: 9, g: lo + 2, ...o });
  };
  /** A composed formation: one dominant mass with stepped companions. */
  const formation = (g, x, z, r, up, o = {}) => {
    const y = F.height(x, z), main = crag(g, x, z, r, y + up, o);
    if (!main) return;
    const s = R() < 0.5 ? -1 : 1;
    const a = crag(g, x - r * 0.7, z + s * r * 1.15, r * 0.75, y + up * 0.55, { beds: 2, taper: 0.8, lod: o.lod, turf: 0.7 });
    crag(g, x - r * 0.5, z - s * r * 1.1, r * 0.65, y + up * 0.35, { beds: 2, taper: 0.8, lod: o.lod, turf: 0.7 });
    crag(g, x - r * 1.3, z + s * r * 0.2, r * 0.55, y + up * 0.18, { beds: 1, lod: o.lod, turf: 0.7 });
    if (a && o.tree !== false) perches.push(a);
  };

  // Buttresses wrapping the amphitheatre around the base camp.
  formation(near, 162, -228, 6, 22, { taper: 0.65 });
  formation(near, 163, -175, 6, 20, { taper: 0.65 });
  formation(near, 150, -236, 5, 14);
  formation(near, 150, -170, 5, 13);
  // Horns on the outer spurs.
  formation(big, 138, -256, 7, 30, { taper: 0.5, crown: 0.55, tilt: 0.45, beds: 3 });
  formation(big, 134, -156, 6, 22, { taper: 0.55, crown: 0.5, tilt: 0.4 });
  formation(big, 140, -286, 7, 22, { taper: 0.6, crown: 0.45, tree: false });
  // A natural arch on the northern shoulder.
  {
    const ax = 128, az = -238, g0 = F.height(ax, az), ry = 0.5, dx = Math.sin(ry), dz = Math.cos(ry);
    const P = (d) => [ax + dx * d, az + dz * d];
    const [x0, z0] = P(-9), [x1, z1] = P(9);
    crag(big, x0, z0, 4.5, g0 + 16, { taper: 0.8, beds: 2, lean: [0, 0] });
    crag(big, x1, z1, 4.2, g0 + 15, { taper: 0.8, beds: 2, lean: [0, 0] });
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, a = t * Math.PI, [x, z] = P(-Math.cos(a) * 9);
      big.block(x, g0 + 14 + Math.sin(a) * 6, z, 3.6, 2.6 + Math.abs(t - 0.5) * 2.5, 3.4, { col: STONE[0], ay: ry, ax: (t - 0.5) * 1.6, turf: 0.6, g: g0, cuts: 2 });
    }
  }
  // Secondary summits on the shoulders extend the range and break up its skyline.
  if (MASSIF) for (const [x, z, y, h, rx, rz, o] of [[168, -292, 45, 62, 22, 26, { aretes: 5, lean: [-2, 3], pw: 1.15 }], [170, -152, 40, 58, 20, 24, { aretes: 5, lean: [-2, -3], pw: 1.15 }], [150, -262, 30, 46, 14, 18, { aretes: 5, lean: [2, 0], pw: 1.1, turf: 0.5 }]])
  {
    big.peak(x, y, z, h, rx, rz, { rxE: Math.min(rx, 196 - x), blunt: 0.3, seg: QUALITY.low ? 32 : 52, rows: QUALITY.low ? 10 : 16, ...o });
    for (let d = -rz * 0.6; d <= rz * 0.6; d += 6) ctx.take(x, z + d, rx * 0.9);
  }
  // Buttresses rising out of the west face.
  const face = MASSIF ? [[-246, 44, 8, 16], [-172, 42, 8, 15]] : [[-244, 52, 7, 24], [-174, 50, 7, 24], [-226, 46, 5.5, 14], [-186, 46, 5.5, 14]];
  for (const [z, h, r, up] of face) {
    const x = slopeX(z, h); if (x === null) continue;
    crag(big, x - r * 0.3, z, r, h + up, { beds: 3, taper: 0.6, crown: 0.6, tilt: 0.4, turf: 0.3, sz: 1.3, ry: 0, lean: [r * 0.9, rnd(-0.3, 0.3) * r], ...(MASSIF ? { slope: 0.25, sz: 1.6 } : {}) });
    crag(big, x - r * 0.8, z + r * 1.4, r * 0.75, h + up * 0.45, { beds: 2, taper: 0.7, crown: 0.45, turf: 0.5, lean: [r * 0.6, 0], lod: 1 });
  }
  // Talus along the foot.
  const nT = Math.round(50 * clamp(QUALITY.k, 0.6, 1.2));
  for (let i = 0; i < nT; i++) {
    const z = rnd(-290, -145); let x = 122; while (x < 175 && (G.edgeDist(x, z) < 4 || F.height(x, z) < 2)) x += 1;
    x += rnd(0, 10); const r = rnd(1.3, 3.8);
    if (!safe(x, z, r) || G.buildingDist(x, z) < r * 1.3 + 1.5 || !ctx.free(x, z, r * 0.5) || (Math.abs(z - cv.z) < 22 && x > 150)) continue;
    const y = F.height(x, z);
    near.chunk(x, y + r * 0.1, z, r * 1.25, r, r, { col: col(), turf: 0.5, g: y - 0.5 });
    ctx.take(x, z, r);
  }

  W.add(big.mesh({ cast: false, receive: false, name: 'pewter-moon' }));
  W.add(near.mesh({ cast: false, name: 'pewter-moon-foot' }), 400);
  for (const [x, y, z] of perches) {
    ctx.add(R() < 0.6 ? 'pine' : 'autumn', x, z, rnd(0.9, 1.2), { y: y - 0.8 });
    ctx.add('autumnbush', x + 1.5, z + 1, 1.4, { y: y - 1 });
  }

  // Veins of moon crystal above the cave.
  W.site.chunk(0, 0, 0, 0, (C) => {
    for (const [z, h, s] of [[-216, 34, 3.2], [-186, 40, 3], [-201, 52, 3.6]]) {
      const x = slopeX(z, h); if (x === null) continue;
      crystals(C.K, x + 0.5, h - 1.5, z, s, 6, [0, 0.9]);
      W.glows.push({ x: x - 2, y: h + 1.5, z, r: s * 1.3, c: [0.03, 0.06, 0.18], motes: 0 });
    }
  }, 500);

  // Cloud banks drifting past the shoulders.
  const banks = MASSIF ? [[150, 84, -290, 16], [152, 80, -152, 15], [160, 112, -224, 10]] : [[156, 104, -292, 20], [154, 112, -268, 14], [156, 98, -148, 18], [158, 106, -170, 13], [160, 142, -250, 13]];
  for (const [x, y, z, r] of banks) W.mist.push({ x, y, z, r, a: 0.3 });
}
