import { lerp, smooth, rng, noise, fbm } from '../../core.js';
import { G } from '../../state.js';
import { mix, rgb } from '../town/kit.js';
import caveData, { CAVE_SPOTS } from '../../explore/areas/cave.js';
import { MOON } from './scene.js';
import { smin, smax, Field2 } from './geo.js';
import { stalagmite, stalactite, boulder, buttress, crag } from './forms.js';
import * as P from './props.js';
import * as L from './relics.js';
import * as fx from './fx.js';
import { CAVE_TUNNELS, TUNNEL, CHAMBERS, mainD, sideD, tunnelD, alongTunnel } from './path.js';

// Shape and dressing of Mt. Moon's side tunnels (see CAVE_TUNNELS in ./path.js).

const { hollow, dig, basin, grotto } = CHAMBERS;
const { AMBER, EMBER, MOSS, ROSE } = L;
const off = ([x, z], a, r) => [x + Math.cos(a) * r, z + Math.sin(a) * r];
const toward = (x, z, [tx, tz]) => Math.atan2(tx - x, tz - z);
const ell = (x, z, [cx, cz, rx, rz]) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
const dist = (x, z, [a, b]) => Math.hypot(x - a, z - b);

/** Bounds of the whole cavern, main tunnel and branches. */
export const CAVERN_BOX = { x0: -78, z0: -72, w: 164, d: 140, y0: -3, h: 26 };

const GROVE = off(hollow, -0.8, 10), SEAM = off(dig, -0.2, 9.5), LAKE = off(basin, 3.0, 11.5), APSE = off(grotto, -Math.PI / 2, 10);
const CRACK = [-35.5, 29];
// Bays carved beyond the walkable floor: [x, z, rx, rz]
const ALCOVES = [[...GROVE, 6.5, 6], [...SEAM, 5.5, 6.5], [...LAKE, 7.5, 8], [...off(LAKE, 1.1, 6.5), 5, 4.5], [...APSE, 7.5, 5], [...off(grotto, 3.3, 9), 4, 4], [...off(grotto, -0.1, 9), 4, 4]];
export const SIDE_POOLS = [[...LAKE, 6.8, 7, 0x30d0e0], [...off(LAKE, 1.1, 6.5), 4, 3.6, 0x30d0e0]];
export const SIDE_WATER = [{ x0: LAKE[0] - 12, z0: LAKE[1] - 12, w: 26, d: 28, s: 0.6 }];
const FLATS = [[...GROVE, 6], [...SEAM, 5.5], [...APSE, 6.5]];
// Where branches meet the main tunnel.
const MOUTHS = [[6, 39], [5.5, 2], [-5.5, 28]];

const ROOFS = [[10, 39, 9], [19, 37.5, 9.5], [25, 32, 11], [29, 24, 17], [...GROVE, 17], [27, 16, 11], [20, 11, 10], [13, 6.5, 10], [41, 28, 9.5], [48, 30, 9.5], [54, 30.5, 11], [...dig.slice(0, 2), 15], [...SEAM, 15],
  [-11, 32, 9.5], [-19, 37, 10], [-26, 39.5, 11], [-34, 40, 16], [...LAKE, 17], [...CRACK, 7.5], [-42, 24, 8], [-50, 23, 8.5], [-53, 17, 9], [-53.5, 11, 12], [...grotto.slice(0, 2), 18], [...APSE, 17]];

// Per-region palette: [x, z, reach, crystal, alt crystal, grass, rock tint, bounce light]
const THEMES = [
  [15, 38, 14, MOON.azure, MOON.cyan, 0x40c0ff, 0xae9aa4, 0xffb070],
  [29, 23, 16, MOSS, MOON.teal, 0x50f0a0, 0x8098a4, 0x50e0b0],
  [16, 9, 9, MOON.teal, MOON.cyan, 0x40e0d0, 0x8a90ac, 0x60c0d0],
  [dig[0] - 4, dig[1], 18, AMBER, EMBER, 0xffb060, 0xa8949c, 0xffb080],
  [-15, 35, 11, MOON.cyan, MOON.azure, 0x40d0f0, 0x8e8aac, 0x60b0ff],
  [-36, 41, 16, MOON.cyan, MOON.teal, 0x40e0e0, 0x8494b0, 0x50c0ff],
  [-45, 23, 11, ROSE, MOON.violet, 0xff90d0, 0x9488a8, 0xc090e0],
  [grotto[0], grotto[1], 17, MOON.silver, ROSE, 0xc0a0ff, 0x8c8cb0, 0xa0a8f0],
];
const TINTS = THEMES.map((t) => rgb(t[6]));
const theme = (x, z) => { let best = THEMES[0], bd = 1e9; for (const t of THEMES) { const d = Math.hypot(x - t[0], z - t[1]) / t[2]; if (d < bd) { bd = d; best = t; } } return best; };
const inMine = (x, z) => (x > 0 && x < 30 && z > 30) || (x > 40 && z > 12);
const RING = [CAVE_SPOTS.altar[0], CAVE_SPOTS.altar[1] + 2.2];
const onRing = (x, z, pad = 0) => dist(x, z, RING) < 5.8 + pad;

/** Finds and folk that scenery must leave free: [x, z, radius]. */
const SIDE_SPOTS = [...caveData.finds, ...caveData.folk].map((o) => [o.at[0], o.at[1], o.clear ?? (o.hide || o.item ? 1.8 : 2.4)]);

/** Distance fields for the branches, sampled over `box`. `wallOf(mainD)` returns the main cavern's wall field. */
export function sideShape(box, wallOf) {
  const F = (step, fn) => new Field2(box.x0, box.z0, box.w, box.d, step, fn);
  const S = F(0.5, (x, z) => sideD(x, z, 16)), M = F(1, mainD);
  const side = (x, z) => S.at(x, z), main = (x, z) => M.at(x, z), mainWall = wallOf(main);
  const wall = (x, z) => {
    let d = side(x, z) - 1.3;
    if (d > 14) return d;
    // the hidden way in is pinched tighter than the rest
    d += 0.9 * (1 - smooth(4, 10, dist(x, z, CRACK)));
    for (const a of ALCOVES) d = smin(d, ell(x, z, a), 3);
    return d;
  };
  const SW = F(1, wall), MW = F(1, mainWall);
  // 0 in the main cavern, 1 out in the branches
  const K = F(1, (x, z) => smooth(-3, 7, MW.at(x, z) - SW.at(x, z)));
  const k = (x, z) => K.at(x, z);
  const roof = (x, z) => { if (side(x, z) > 15) return 10; let s = 0, w = 0; for (const [a, b, h] of ROOFS) { const q = (x - a) ** 2 + (z - b) ** 2, c = 1 / (q * q + 300); s += h * c; w += c; } return s / w; };

  // worn path along the open branches
  const T = F(1, () => 10);
  for (const t of CAVE_TUNNELS) if (t.kind !== 'hidden') for (const p of alongTunnel(t, 0.7)) {
    const ci = Math.round((p.x - box.x0) / T.step), cj = Math.round((p.z - box.z0) / T.step);
    for (let j = cj - 5; j <= cj + 5; j++) for (let i = ci - 5; i <= ci + 5; i++) {
      const k = j * T.W + i, d = Math.hypot(box.x0 + i * T.step - p.x, box.z0 + j * T.step - p.z);
      if (d < T.a[k]) T.a[k] = d;
    }
  }
  const trail = (x, z) => T.at(x, z);

  const pool = (x, z) => {
    if (Math.abs(x - LAKE[0]) > 22 || Math.abs(z - LAKE[1]) > 22) return 30;
    let d = 1e9; for (const p of SIDE_POOLS) d = smin(d, ell(x, z, p), 3);
    if (d > 10) return d;
    d += (noise(x * 0.22, z * 0.22) - 0.5) * 2;
    d = smax(d, 2.5 - tunnelD(TUNNEL.grotto, x, z), 1.5);
    for (const [sx, sz, sr] of SIDE_SPOTS) d = smax(d, sr + 0.5 - Math.hypot(x - sx, z - sz), 1.5);
    return smax(d, 4.5 - dist(x, z, basin), 2);
  };
  const flat = (x, z) => { let f = 0; for (const [a, b, r] of FLATS) f = Math.max(f, 1 - smooth(r, r + 4, Math.hypot(x - a, z - b))); return f; };

  // Rock between the main cavern and a branch stays solid however thin it gets.
  const seam = (x, z) => {
    const a = MW.at(x, z), b = SW.at(x, z);
    if (a < -1 || b < -1 || a > 8 || b > 8) return 0;
    let away = 1e9; for (const m of MOUTHS) away = Math.min(away, dist(x, z, m));
    return smooth(5, 9, away) * smooth(-1, 0.3, Math.min(a, b)) * (1 - smooth(1, 5, Math.abs(a - b)));
  };
  const SM = F(1, seam);

  return {
    side, main, k, trail, pool, flat,
    wall: (x, z) => smin(mainWall(x, z), wall(x, z), 1.5),
    roof: (base) => (x, z) => { const t = k(x, z); return t <= 0 ? base(x, z) : t >= 1 ? roof(x, z) : lerp(base(x, z), roof(x, z), t); },
    carve: (x, y, z, d) => { const s = SM.at(x, z); return s > 0.01 ? Math.min(d + s * 3, Math.max(d, Math.min(side(x, z), main(x, z)) + 0.1)) : d; },
    // headroom for the camera in the narrower passages
    limit: (x, y, z) => { if (y > 8) return 99; const cd = side(x, z); return cd > 1 ? 99 : Math.max(cd + 0.2, (y - 5.4) * 2 + Math.min(cd, 0) * 0.6); },
    owns: (x, z) => SW.at(x, z) < MW.at(x, z) && main(x, z) > 0.5,
    rock: (x, z, c, amt = 0.8) => { const t = k(x, z); if (t <= 0) return c; return mix(c, themeTint(x, z), t * amt); },
    path: (x, z) => (1 - smooth(0.8, 2.4, trail(x, z))) * 0.85,
  };
}
function themeTint(x, z) {
  let r = 0, g = 0, b = 0, w = 0;
  THEMES.forEach((t, i) => { const q = ((x - t[0]) ** 2 + (z - t[1]) ** 2) / (t[2] * t[2]), c = 1 / (q * q + 0.05), col = TINTS[i]; r += col[0] * c; g += col[1] * c; b += col[2] * c; w += c; });
  return [r / w, g / w, b / w];
}

/** Keeps the mouths of the branches clear of the main cavern's scattered dressing. */
export function reserve(claim, S) {
  for (const s of SIDE_SPOTS) claim(...s);
  for (const t of CAVE_TUNNELS) for (const p of alongTunnel(t, 2)) if (S.main(p.x, p.z) < 8) claim(p.x, p.z, Math.min(p.w, 3.6) * 0.8);
}

/** Hand-placed landmarks and scattered dressing, drawn from their own random stream. */
export function dress(ctx) {
  const { A, C, cav, S, caveD, poolD, floor, claim, free, put, hero, moon, fall, veins, skylights } = ctx;
  const keep = C.R, R = (C.R = rng(808)), r = (a, b) => C.r(a, b);
  const lean = (x, z, to, k = 0.4) => { const l = dist(x, z, to) || 1; return [((to[0] - x) / l) * k, 1, ((to[1] - z) / l) * k]; };
  const gem = (at, size, col, to, o) => hero(at[0], at[1], size, col, lean(at[0], at[1], to), { power: 1.4 + size * 0.18, reach: 7 + size * 1.6, ...o });
  const nearest = (t, at) => alongTunnel(t, 0.5).reduce((a, p) => (dist(p.x, p.z, at) < dist(a.x, a.z, at) ? p : a));
  const frame = (t, at, o) => {
    const p = nearest(t, at), w = p.w * 2 + 0.2;
    P.support(C, p.x, p.z, Math.atan2(p.dx, p.dz), w, 5.6, o);
    for (const q of [-1, 1]) claim(p.x - p.dz * q * w / 2, p.z + p.dx * q * w / 2, 1.6);
    return { ...p, hw: w / 2 };
  };
  const hang = (x, z, spread, n, len, col) => {
    for (let i = 0; i < fx.count(n); i++) {
      const a = r(0, 6.28), d = Math.sqrt(R()) * spread, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (cav.W.at(px, pz) > -1.5) continue;
      const c = cav.ceil(px, pz); C.threadL.push({ x: px, y: c + 0.5, z: pz, len: Math.min(c - 5, len * r(0.4, 1.2) + 0.5), col });
    }
  };

  for (const { x0, z0, w, d } of SIDE_WATER)
    for (let x = Math.floor(x0); x <= x0 + w; x++) for (let z = Math.floor(z0); z <= z0 + d; z++) if (caveD(x, z) < 0.5 && poolD(x, z) < 0.9) A.circ(x, z, 0.75);

  // ---------- Lantern Drift ----------
  put(1.4, L.signpost, ...CAVE_SPOTS.sign, 0);
  const f1 = frame(TUNNEL.drift, [12, 39], { lamp: -1.2 }), f2 = frame(TUNNEL.drift, [18.5, 37.7], { lamp: 1.2 });
  for (const q of [-1, 1]) P.stringLights(C, [f1.x - f1.dz * q * 3.4, 5.1, f1.z + f1.dx * q * 3.4], [f2.x - f2.dz * q * 3.4, 5.1, f2.z + f2.dx * q * 3.4], 7, 0xffb050, 0.6);
  put(2.2, P.supplies, 14.8, 42.2, 3.0);
  put(1, P.lampPost, 22.3, 30.4, -0.6);

  // ---------- Glowcap Hollow ----------
  {
    const g = (a, d) => off(GROVE, a, d);
    const cap = ([x, z], h, rad, col, k = 0.12) => { claim(x, z, rad * 0.8); const l = dist(x, z, hollow); L.giantCap(C, x, z, h, rad, col, [((hollow[0] - x) / l) * k, ((hollow[1] - z) / l) * k]); };
    cap(g(-0.8, 1.2), 7.4, 3.8, MOON.teal, 0.1);
    cap(g(0.75, 3.6), 5, 2.6, MOSS, 0.14);
    cap(g(3.9, 3.8), 5.8, 2.9, 0x40c8ff, 0.12);
    cap(g(2.3, 2.4), 3.2, 1.7, MOSS, 0.18);
    cap(g(1.5, 3.2), 2.1, 1.2, 0x40c8ff, 0.2);
    cap(off(hollow, 3.55, 9.3), 3.8, 1.9, 0x40c8ff, 0.15);
    cap(off(hollow, 1.2, 9.4), 3.2, 1.6, MOSS, 0.15);
    cap(off(hollow, 3.95, 9.8), 2.3, 1.2, MOON.teal, 0.2);
    for (let i = 0; i < 10; i++) { const [x, z] = g(r(0, 6.28), r(1.5, 5.5)); if (cav.W.at(x, z) < -0.8 && free(x, z, -0.5)) C.caps(x, z, i % 2 ? MOSS : MOON.teal, 5, r(0.3, 0.55)); }
    for (let i = 0; i < 30; i++) { const [x, z] = g(r(0, 6.28), r(1, 6)); if (cav.W.at(x, z) < -0.5) C.grass(x, z, 0x50f0a0, r(0.4, 0.8)); }
    gem(g(-2.0, 4.6), 3, MOON.teal, hollow);
    gem(g(0.0, 5), 2.6, MOSS, hollow);
    const [mx, mz] = off(hollow, 0.2, 1.5);
    moon(mx, 0, mz, 2.4, 0xa8ffe0, { power: 1.2, k: 0.12 });
    L.stoneRing(C, mx, mz, 3.1, 16, 0x98b0a8);
    hang(hollow[0], hollow[1], 7, 60, 3.5, 0x50f0c0);
    for (let i = 0; i < 4; i++) { const [x, z] = g(r(0, 6.28), 3); C.mist(x, 0.6, z, 4, 0x40e0b0, 0.06); }
  }

  // ---------- back passage ----------
  gem([19.8, 6.4], 2.4, MOON.teal, [18, 10], { power: 1.4, reach: 9 });
  gem([26, 9.8], 2.2, MOON.cyan, [23, 12], { power: 1.3, reach: 8 });

  // ---------- Amber Dig ----------
  frame(TUNNEL.dig, [42, 28.7], { lamp: 0 });
  frame(TUNNEL.dig, [50, 30.3], { lamp: 1 });
  {
    const at = (a, d) => off(dig, a, d);
    gem(off(SEAM, -0.2, 1.5), 7.5, AMBER, dig, { n: 13, alt: 0xffd060, power: 2.4 });
    gem(off(SEAM, 1.5, 4), 3.6, EMBER, dig, { alt: AMBER, power: 1.5 });
    gem(off(SEAM, -1.75, 4.4), 3.6, 0xffc040, dig, { alt: AMBER, power: 1.5 });
    gem(off(SEAM, -2.6, 2.8), 1.8, AMBER, dig, { power: 0.8, reach: 6 });
    C.shards(SEAM[0] - 2, 9.5, SEAM[1], 2.5, 6, 1, AMBER);
    veins.push([SEAM[0] + 3, SEAM[1], 14]);
    const sc = at(-1.6, 6.8); put(3.4, P.scaffold, ...sc, toward(...sc, dig), 5, 3.2);
    const tr = P.rails(C, [at(1.25, 10), at(1.4, 7.4), at(1.7, 6), at(2.15, 5.9)]);
    P.cart(C, tr, 0.55, AMBER); P.buffer(C, tr, 1);
    for (let t = 0; t <= 1; t += 0.15) { const p = tr.getPointAt(t); claim(p.x, p.z, 1.8); }
    const bn = at(-2.4, 6.4); put(2.6, L.bench, ...bn, toward(...bn, dig), AMBER);
    put(1.8, L.oreHeap, ...at(-0.95, 6.8), AMBER);
    const ho = at(0.72, 7.6); put(2.8, L.hoist, ...ho, toward(...ho, dig), AMBER);
  }

  // ---------- Echo Basin ----------
  {
    const at = (a, d) => off(basin, a, d);
    fall(LAKE[0], LAKE[1], -1, -0.1, 10, 3.8, 0x50d8f0);
    gem(off(LAKE, 2.0, 4.4), 6.5, MOON.cyan, basin, { n: 13, alt: MOON.teal });
    gem(off(LAKE, -1.85, 5), 4.6, MOON.azure, basin, { alt: MOON.cyan });
    gem(off(LAKE, 1.0, 8.5), 3, MOON.teal, basin);
    C.shards(LAKE[0] + 1, 9, LAKE[1], 3, 6, 1.1, MOON.cyan);
    hang(LAKE[0] + 2, LAKE[1], 5, 50, 3.5, 0x40d8ff);
    const fire = at(1.4, 4.6); put(2, P.campfire, ...fire);
    const tent = at(1.05, 7.8); put(2.6, P.tent, ...tent, toward(...tent, fire), 0x4a90c0);
    const hn = at(2.1, 5.4); put(1.2, L.horn, ...hn, toward(...hn, LAKE));
    const tb = at(-0.8, 7.4); put(2.2, P.digTable, ...tb, toward(...tb, basin));
    put(1, P.lampPost, -14.5, 31.2, -1.0);
    gem([-22.5, 42.2], 2.2, MOON.cyan, [-21, 38], { power: 1.4, reach: 8 });
  }

  // ---------- the crack to the grotto ----------
  {
    const s = alongTunnel(TUNNEL.grotto, 0.5), mouth = s.find((p) => dist(p.x, p.z, basin) > basin[2] + 0.8);
    // q > 0 is the east side of the mouth
    const side = (p, q, d, f = 0) => [p.x - p.dz * q * d + p.dx * f, p.z + p.dx * q * d + p.dz * f];
    const slab = ([x, z], rad, h, o = {}) => { crag(C.forms, R, x, -0.4, z, rad, h, rad, C.rock, { taper: 0.7, form: 0.5, ...o }); claim(x, z, rad + 1); if (caveD(x, z) < rad) A.circ(x, z, rad * 0.85); };
    // a spur of rock screens the gap from anyone walking in
    slab(side(mouth, 1, 3.4, -0.6), 1.6, 7.5, { lean: [-0.1, 0] });
    slab(side(mouth, 1, 4.6, -1.4), 1.3, 4.5);
    slab(side(mouth, -1, 3.4, 0.2), 1.5, 6.5, { lean: [0.1, 0] });
    slab(side(mouth, 1, 3.5, 2.5), 1.4, 8);
    slab(side(mouth, -1, 3.5, 2.8), 1.4, 8);
    // lintel and the back wall of the bend
    const [lx, lz] = side(mouth, 0, 0, 1.2);
    boulder(C.decor, R, lx, 7.4, lz, 5.5, 1.9, 3, C.rock, { rot: 0, form: 0.5 });
    slab([-35.5, 21.6], 2.4, 10, { taper: 0.85 });
    slab([-32.2, 24.5], 1.8, 9);
    // keep the bend's inner corner solid
    slab([-41.5, 28.6], 1.9, 10, { taper: 0.85 });
    slab([-45, 28.4], 1.8, 10, { taper: 0.85 });
    // a trail of pink glowcaps leads inside
    s.forEach((p, i) => {
      if (i % 6 || dist(p.x, p.z, basin) < basin[2] + 1 || dist(p.x, p.z, grotto) < grotto[2]) return;
      const [x, z] = side(p, (i / 6) % 2 ? 1 : -1, p.w - 0.2);
      C.caps(x, z, ROSE, 4, r(0.2, 0.3)); claim(x, z, 0.8);
    });
    for (const [q, d, f] of [[-1, 2.3, -1.6], [1, 2.2, -2.2], [-1, 3.6, -2.4]]) C.caps(...side(mouth, q, d, f), ROSE, 5, 0.3);
    L.lostCompass(C, ...CAVE_SPOTS.compass, () => !G.S?.flags?.xq_cave_compass);
    C.lightAt(CAVE_SPOTS.compass[0], 1.5, CAVE_SPOTS.compass[1], 0xffc0e0, 0.5, 4);
  }

  // ---------- Moonwell Grotto ----------
  {
    const at = (a, d) => off(grotto, a, d), [ax, az] = CAVE_SPOTS.altar;
    L.moonAltar(C, ax, az, 0); claim(ax, az, 3.5);
    moon(ax, 0, az + 3, 2.6, 0xc8d0ff, { power: 1.3, k: 0.13 });
    gem([APSE[0] - 4.6, APSE[1] - 0.5], 7, MOON.silver, grotto, { n: 13, alt: MOON.violet, power: 2.2 });
    gem([APSE[0] + 4.6, APSE[1] - 0.5], 7, MOON.silver, grotto, { n: 13, alt: ROSE, power: 2.2 });
    gem([APSE[0], APSE[1] - 2.5], 3, ROSE, grotto, { alt: MOON.violet, power: 1.2 });
    gem(at(3.3, 10.8), 3.6, MOON.violet, grotto, { alt: ROSE, power: 1.6 });
    gem(at(-0.1, 10.8), 3.6, MOON.violet, grotto, { alt: ROSE, power: 1.6 });
    for (const a of [-2.6, -0.55, 0.75, 2.3]) { const [x, z] = at(a, 8.2); put(1.4, L.menhir, x, z, toward(x, z, grotto), r(2.6, 3.4), 0xa8c8ff); }
    C.shards(ax, 10, az - 2, 4, 8, 1, ROSE);
    hang(grotto[0], grotto[1], 7, 70, 3.5, 0xffa0e0);
    for (let i = 0; i < 12; i++) { const [x, z] = at(r(0, 6.28), r(8.4, 10)); if (cav.W.at(x, z) < -0.6 && free(x, z, 0.3)) { C.caps(x, z, i % 3 ? ROSE : 0xb0a0ff, 5, r(0.22, 0.4)); claim(x, z, 0.8); } }
    for (let i = 0; i < 3; i++) { const [x, z] = at(-2.6 + i, 7); C.mist(x, 0.5, z, 5, 0xb0a0ff, 0.05); }
    C.U.uCvRing2.value.set(RING[0], RING[1], 5.6, 3.9);
  }

  // ---------- scattered dressing ----------
  const samples = CAVE_TUNNELS.flatMap((t) => alongTunnel(t, 1.5).map((p) => ({ ...p, t })));
  const pickS = () => samples[(R() * samples.length) | 0];
  const around = (lo, hi) => { const p = pickS(), a = r(0, 6.28), d = p.w + r(lo, hi); return [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, p]; };
  const clearLane = (x, z) => S.side(x, z) > -0.4;

  let nG = 0, nS = 0, nC = 0, nB = 0;
  for (let i = 0; i < 6000; i++) {
    const [x, z, p] = around(-0.5, 6), w = cav.W.at(x, z);
    if (w < -2.4 || w > -0.5 || !S.owns(x, z) || !clearLane(x, z) || poolD(x, z) < 0.8 || !free(x, z, 1.1)) continue;
    const [gx, gz] = cav.W.grad(x, z), cd = caveD(x, z), y = floor(x, z), roll = R(), th = theme(x, z), mine = inMine(x, z), tight = p.t.kind === 'hidden' && p.w < 3;
    if (roll < 0.3 && nG < 22 && free(x, z, 3)) {
      const s = r(1.1, 2.2) * (mine || tight ? 0.7 : 1);
      C.gemsAt(x + gx * 0.3, y + 0.1, z + gz * 0.3, s, R() < 0.75 ? th[3] : th[4], [-gx * 0.5, 1, -gz * 0.5], { n: 7, power: 1.2 + s * 0.3, reach: 6 + s * 2.5 });
      veins.push([x, z, 4]); claim(x, z, 4); nG++;
      if (cd < 0.3) A.circ(x, z, s * 0.4);
    } else if (roll < 0.58 && nS < 30) {
      const h = r(1.3, 3.6) * (mine || tight ? 0.6 : 1), rad = h * r(0.2, 0.27);
      stalagmite(C.forms, x, y, z, h, rad, C.rock);
      for (let k = 0; k < 2; k++) { const a = r(0, 6.28), q = rad * r(1.4, 2.2), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; stalagmite(C.small, px, floor(px, pz), pz, h * r(0.25, 0.55), rad * 0.5, C.rock); }
      if (cd < 0.4) A.circ(x, z, rad * 1.1);
      claim(x, z, 1.6); nS++;
    } else if (roll < 0.8 && nC < 18 && !mine) {
      C.caps(x - gx * 0.4, z - gz * 0.4, th[5], 5, r(0.22, 0.42)); claim(x, z, 1.8); nC++;
    } else if (nB < 32) {
      const s = r(0.45, 1.1); boulder(C.decor, R, x + gx * 0.5, y + s * 0.2, z + gz * 0.5, s * 1.2, s * 0.8, s, C.rock); claim(x, z, s); nB++;
    }
  }
  for (let i = 0, n = 0, max = fx.count(110); i < 6000 && n < max; i++) {
    const [x, z] = around(-1.2, 5), w = cav.W.at(x, z);
    if (w > -0.5 || !S.owns(x, z) || inMine(x, z) || poolD(x, z) < 0.8 || S.trail(x, z) < 2.4 || onRing(x, z, 0.5) || !free(x, z, -0.8) || fbm(x * 0.2, z * 0.2, 2) < 0.42) continue;
    C.grass(x, z, theme(x, z)[5], r(0.35, 0.7)); n++;
  }
  for (let i = 0, n = 0; i < 5000 && n < 24; i++) {
    const [x, z, p] = around(0.5, 8), w = cav.W.at(x, z);
    if (w < -0.4 || w > 0.8 || caveD(x, z) < 1.3 || !S.owns(x, z) || !free(x, z, 0.8) || (p.t.kind === 'hidden' && p.w < 3)) continue;
    const [gx, gz] = cav.W.grad(x, z), h = Math.min(r(3.5, 8), cav.H.at(x, z) - 1.5);
    buttress(C.decor, R, x + gx * 0.9, Math.max(floor(x, z), -1.5), z + gz * 0.9, h, r(1.2, 2), C.rock, { dx: gx, dz: gz, caus: poolD(x, z) < 3 ? 0.5 : 0 });
    claim(x, z, 2.5); n++;
  }
  // crystals high on the chamber walls
  for (let i = 0, n = 0; i < 300 && n < 14; i++) {
    const [px, pz] = Object.values(CHAMBERS)[i % 4], a = r(0, 6.28), y = r(5, 9), dx = Math.cos(a), dz = Math.sin(a);
    const [x, z] = cav.cast(px, y, pz, dx, dz, 24);
    if (Math.hypot(x - px, z - pz) > 22 || cav.sdf(x - dx, y, z - dz) > 0 || veins.some(([a2, b2]) => Math.hypot(a2 - x, b2 - z) < 5)) continue;
    C.gemsAt(x + dx * 0.2, y, z + dz * 0.2, r(1.4, 2.6), theme(x, z)[3], [-dx, -0.1, -dz], { n: 6, base: false, power: 1.2 });
    veins.push([x, z, 4]); n++;
  }
  for (let i = 0, n = 0, max = fx.count(100); i < 3000 && n < max; i++) {
    const p = pickS(), a = r(0, 6.28), d = r(0, p.w + 2), cx = p.x + Math.cos(a) * d, cz = p.z + Math.sin(a) * d;
    if (cav.W.at(cx, cz) > -2 || !S.owns(cx, cz) || (cx > 0 && cx < 24 && cz > 33)) continue;
    for (let k = 0; k < 4; k++) {
      const x = cx + r(-1.6, 1.6) * (k ? 1 : 0), z = cz + r(-1.6, 1.6) * (k ? 1 : 0);
      if (skylights.some(([a2, b2, q]) => Math.hypot(a2 - x, b2 - z) < q)) continue;
      const c = cav.ceil(x, z); if (c < 8) continue;
      const h = Math.min(c - 6.5, (k ? r(0.7, 1.8) : r(1.8, 3.4)) * (c > 13 ? 1.3 : 1));
      stalactite(C.decor, x, c, z, h, h * r(0.15, 0.22), C.rock); n++;
    }
  }
  for (let i = 0, n = 0, max = fx.count(120); i < 3000 && n < max; i++) {
    const p = pickS(), a = r(0, 6.28), d = Math.sqrt(R()) * p.w, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    if (caveD(x, z) > 0 || !S.owns(x, z) || poolD(x, z) < 1.5 || S.trail(x, z) < 1.6 || onRing(x, z)) continue;
    const s = r(0.06, 0.2); boulder(C.small, R, x, 0.02, z, s * 1.3, s * 0.7, s, 0x9a94b0, { planes: 4 }); n++;
  }
  for (let i = 0, n = 0; i < 4000 && n < 28; i++) {
    const x = LAKE[0] + r(-10, 12), z = LAKE[1] + r(-10, 13), pd = poolD(x, z);
    if (pd < -0.2 || pd > 0.7 || cav.W.at(x, z) > -0.5) continue;
    const s = r(0.2, 0.6); boulder(C.small, R, x, floor(x, z) + 0.05, z, s * 1.3, s * 0.6, s, 0x8a88a8, { sides: 8, rings: 5 }); n++;
  }
  for (const [cx, cz, rx, rz, c] of SIDE_POOLS) {
    C.lightAt(cx, 0.8, cz, c, 0.8, rx * 1.8);
    for (let k = 0; k < 4; k++) C.mist(cx + r(-0.5, 0.5) * rx, 0.5, cz + r(-0.5, 0.5) * rz, rx * 0.8, c, 0.07);
  }
  // bounce light along every passage
  for (const t of CAVE_TUNNELS) for (const p of alongTunnel(t, 12)) {
    if (!S.owns(p.x, p.z)) continue;
    const big = p.w > 6; C.lightAt(p.x, big ? 5 : 4, p.z, theme(p.x, p.z)[7], t.kind === 'hidden' && !big ? 0.25 : 0.4, big ? 16 : 11, { through: true });
  }
  for (let i = 0, n = 0, max = fx.count(550); i < 4000 && n < max; i++) {
    const [x, z] = around(-8, 3); if (cav.W.at(x, z) > -1 || !S.owns(x, z)) continue;
    C.mote(x, r(0.6, 6), z, inMine(x, z) ? 0xffc080 : R() < 0.6 ? theme(x, z)[3] : 0xb0c8ff, { rise: 1.5, drift: 1, k: 1.8 }); n++;
  }
  C.R = keep;
}
