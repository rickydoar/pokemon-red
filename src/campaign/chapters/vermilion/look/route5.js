import { DAYCARE, POND } from '../layout/route5.js';
import { base, shape, cut, cityD, beyondD, smooth, noise, fbm, lerp, S_N, S_S, W_1, JETTY } from './route5-plan.js';

// Look of Route 5, the Underground Path and Route 6, merged over ../layout/route5.js.

/** Daylight over the meadows. The sun stands in the west so Saffron's north gate and west wall are lit. */
export const DAY = {
  sunDir: [-0.72, 0.78, -0.3], sunColor: 0xfff1dc, sunPower: 2.8,
  ambSky: [0.43, 0.5, 0.68], ambGround: [0.37, 0.35, 0.33],
  zenith: 0x1a70d8, horizon: 0xc6e8f6, fog: 0xb4d8ee, fogDensity: 0.0013, cloudShadow: 0.28,
};

const C0 = {};
const [PX, PZ, PRX, PRZ] = DAYCARE.pen;

function paint(x, z, o, e, wd) {
  const n = noise(x * 0.25, z * 0.25) - 0.5, cd = cityD(x, z);
  // lusher, deeper green south of the city; a touch of gold toward Celadon
  o.forest = 0.55 * smooth(48, 72, z + n * 6) + 0.25 * smooth(8, 30, e) * smooth(-40, -70, z);
  o.autumn = 0.22 * smooth(-60, -90, x) * smooth(40, 15, Math.abs(z));
  o.rock *= 0.6;

  const bd = beyondD(x, z);
  if (bd < 2) o.path = Math.max(o.path, smooth(0.6, -0.6, bd + n * 1.2));

  // paved forecourt before Saffron's gate
  const court = Math.max(Math.abs(x - 16) - 10.5, Math.abs(z + 45) - 11);
  const pave = Math.max(smooth(0.8, -0.4, court + n), smooth(0.5, -0.5, Math.max(Math.abs(x - 16) - 6, Math.abs(z + 34) - 8)), smooth(0.6, -0.6, Math.max(Math.abs(x - 2) - 8, Math.abs(z + 50) - 4.5) + n));
  o.pave = Math.max(o.pave, pave, smooth(1, -1, cd));
  if (pave > 0) o.path *= 1 - pave;

  // trodden earth in the paddock and before the farmhouse
  const pen = Math.hypot((x - PX) / PRX, (z - PZ) / PRZ);
  const yard = Math.max(smooth(0.75, 0.35, pen + n * 0.3) * 0.55 * smooth(0.35, 0.6, fbm(x * 0.2, z * 0.2, 2) + 0.12), smooth(5, 2, Math.hypot(x - 44, (z + 85.5) * 1.4) + n * 2) * 0.8, smooth(2.2, 0.8, Math.abs(x - 41.5 - (z + 78) * 0.1) + n) * (z > -86 && z < -74 ? 0.7 : 0));
  o.path = Math.max(o.path, yard);

  // grassier pond banks
  if (wd < 8) o.sand = smooth(2.6, 0.2, wd + n * 2.5) * (0.55 + 0.45 * smooth(0.4, 0.6, fbm(x * 0.1 + 3, z * 0.1, 2)));
  if (wd < 0.5) o.sand = 1;
  o.ao = Math.min(o.ao, lerp(0.7, 1, smooth(0, 5, cd)));

  const c = cut(x, z, C0);
  if (c.d < 6) {
    const inside = c.w ? smooth(W_1 - 4, W_1 - 12, c.ws) : smooth(2, 5, c.s) * smooth(S_S + 6, S_S + 1, c.s);
    const k = inside * smooth(1.5, 0.5, c.d);
    o.pave = Math.max(o.pave, k); o.path *= 1 - k;
    if (c.s > S_N - 12 && c.s < S_S + 2) o.rock *= smooth(3, 6, c.d);
    o.ao = Math.min(o.ao, lerp(0.75, 1, smooth(0, 4, Math.abs(c.d))));
  }
  o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock, o.pave))) * (o.h > -0.65 ? 1 : 0);
  if (o.tall > 0) o.path *= 1 - o.tall;
  if (Math.hypot(x - POND[0], z - POND[1]) < 30 && wd < 6) o.forest *= 0.8;
}

export default {
  theme: 'meadow',
  look: { hills: 13, biome: {} },
  scatter: false,
  terrain: { base, shape, paint, hills: 13, roll: 0.7, depth: 2.8 },
  env: DAY,
  horizon: { height: 170, snow: 0.6 },
  waterLook: { sea: false, palette: { clear: 0x7adcc0, shallow: 0x48c0b0, mid: 0x2a9cb4, deep: 0x1c74a4, abyss: 0x14508a }, waves: 0.6, clarity: 1.2, shoreFoam: 0.4, extent: 300 },
  ambient: { shafts: 0.5, density: 1.1 },
  decks: [{ rect: [(JETTY.x0 + JETTY.x1) / 2, JETTY.z, (JETTY.x1 - JETTY.x0) / 2, JETTY.hw - 0.15], y: JETTY.y, bare: true }],
};
