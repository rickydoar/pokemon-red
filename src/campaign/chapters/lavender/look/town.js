import { fbm, noise, smooth, lerp } from '../../../../core.js';
import { TOWN } from '../layout/town.js';
import { WATER_Y, paved, pondPath, sight, GATES } from '../scene/town/plan.js';

// Scenery tuning for k_lavender, merged over layout/town.js. Pure data: must import in Node.

const [GX, GZ] = TOWN.graveyard, [VX, VZ] = TOWN.grove, [PX, PZ, PRX, PRZ] = TOWN.pond, TW = TOWN.tower;
const near = (x, z, cx, cz, r, f = 8) => smooth(r + f, r, Math.hypot(x - cx, z - cz));

function shape(x, z, h, e) {
  const [px, pz] = [x - PX, z - PZ];
  // town ground stays nearly level
  let y = e < 0 ? h * 0.35 : h;
  if (e > 0) {
    y = lerp(h * 0.35, h, smooth(0, 10, e));
    // the ground between the lanes stays a gentle swell, so the tower shows over it
    const basin = smooth(1.5, 1.0, Math.hypot((x + 8) / 80, (z - 12) / 75));
    y = lerp(y, Math.min(y, 0.2 + smooth(0, 30, e) * 3.5 + fbm(x * 0.05, z * 0.05, 2) * 1.5 * smooth(0, 10, e)), basin);
    // low meadow along the first view of the tower and around its foot
    const open = Math.max(sight(x, z, 2), near(x, z, TW.x, TW.z, 17, 14));
    if (open > 0) y = lerp(y, Math.min(y, 0.3 + fbm(x * 0.08, z * 0.08, 2) * 0.8), open);
    // the cliff that holds Rock Tunnel
    const [a, b] = GATES.tunnel_s.local(x, z);
    if (b < 8 && Math.abs(a) < 50) {
      // local -x points south, toward the Saffron road, where the cliff dies away sooner
      const reach = a < 0 ? smooth(28, 12, -a) : smooth(46, 26, a);
      const wall = smooth(-11, -17, b + (noise(a * 0.15, 3) - 0.5) * 3) * reach;
      const side = smooth(7, 12, Math.abs(a)) * smooth(2, -6, b) * reach;
      y = Math.max(y * (1 - smooth(14, 6, Math.abs(a)) * smooth(-17, -11, b)), 13 * Math.max(wall, side * 0.5) * smooth(0, 4, e) + fbm(x * 0.1, z * 0.1, 2) * 5 * wall);
    }
    // the roads out of town run on through shallow cuttings
    for (const k of ['saffron_e', 'route12']) {
      const [a, b] = GATES[k].local(x, z);
      if (b < 6) y = lerp(y, 0.2 + Math.max(0, -b - 20) * 0.04, smooth(14, 6, Math.abs(a)) * smooth(6, -2, b));
    }
  }
  // a still pond whose water meets the bank at the edge of the walkable ground
  const k = Math.hypot(px / PRX, pz / PRZ), wd = k < 1e-6 ? -PRZ : ((k - 1) * Math.hypot(px, pz)) / k;
  if (wd < 16) {
    const bank = wd < 0 ? WATER_Y - 0.08 - Math.min(1.8, -wd * 0.4) : lerp(WATER_Y - 0.08, -0.5, smooth(0, 3, wd));
    y = wd < 3 ? bank : lerp(bank, Math.max(y, -0.5), smooth(5, 16, wd));
  }
  return y;
}

function paint(x, z, o, e, wd) {
  const n = noise(x * 0.3, z * 0.3) - 0.5;
  const grove = near(x, z, VX, VZ, 14, 12), grave = near(x, z, GX, GZ, 12, 6);
  const [ca, cb] = GATES.tunnel_s.local(x, z), cliff = smooth(34, 18, Math.abs(ca)) * smooth(8, -2, cb);
  o.forest = Math.max(0.55 * smooth(2, 20, e), grove * 0.8);
  o.rocky = Math.max(0.12 * (1 - grove), cliff * 0.8);
  o.autumn = 0;
  if (e < 0) o.rock = 0;
  o.rock = Math.max(o.rock, cliff * smooth(0, 4, e) * 0.8);
  // grassy banks instead of a sandy rim
  o.sand = 0;
  // the path round the pond narrows to a footpath
  if (wd < 12) o.path = Math.min(o.path, smooth(-0.4, -1.3, pondPath.d(x, z, 3) + n * 0.8) + smooth(8, 12, wd));
  const pv = paved.d(x, z);
  if (pv < 3) {
    o.pave = smooth(0.2, -0.8, pv);
    o.path *= smooth(-0.5, 0.5, pv);
  }
  // gravel around the memorial lanterns
  for (const [lx, lz] of TOWN.lanterns) o.path = Math.max(o.path, smooth(3.2, 2.2, Math.hypot(x - lx, z - lz) + n));
  o.grass = (1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock))) * smooth(-0.4, 0.6, pv) * (o.h > WATER_Y + 0.15 ? 1 : 0);
  if (wd < 6) o.grass *= lerp(0.35, 1, smooth(1, 6, wd));
  o.grass *= (1 - grave * 0.4) * (1 - 0.6 * smooth(10, 30, e));
  o.ao = 1 - smooth(0, 12, e) * 0.2 - grove * 0.12;
}

export default {
  env: {
    sunDir: [-0.8, 0.36, 0.48], sunColor: 0xffb080, sunPower: 2.1,
    ambSky: [0.38, 0.36, 0.58], ambGround: [0.3, 0.26, 0.34], charFill: [0.2, 0.18, 0.24],
    zenith: 0x2a2468, horizon: 0xf0a070, fog: 0x8e7ea6, fogDensity: 0.0034,
    cloudShadow: 0.12, wind: 0.55, exposure: 1.05, bloom: 1.35, shafts: 0.6, vignette: 0.14, tint: [1.0, 0.97, 1.03],
  },
  // colours of the painted dusk sky in scene/town/sky.js
  dusk: { top: 0x1e1c48, high: 0x3e3676, mid: 0x7c5c9c, rose: 0xd88c94, amber: 0xffae62, moon: [0.5, 0.27, -0.82] },
  cam: { pitch: 0.1, dist: 6.2 },
  look: { hills: 12, trees: ['willow', 'pine', 'tree'], woods: 0.5, bush: 'bush', biome: { forest: 0.3, rocky: 0.3 } },
  terrain: { roll: 0.5, hills: 12, shape, paint, margin: 60 },
  scatter: false,
  horizon: { height: 80, snow: 0, autumn: 0.15 },
  waterLook: {
    extent: 200, sea: false,
    palette: { clear: 0x7a9cb8, shallow: 0x5a7aa8, mid: 0x3e5a94, deep: 0x2c3e78, abyss: 0x202c5c, foam: 0xd8d0f0 },
    clarity: 0.8, waves: 0.25, speed: 0.4, foam: 0.15, caustics: 0.3, sparkle: 0.5, reflectivity: 1.35,
  },
  ambient: false,
};
