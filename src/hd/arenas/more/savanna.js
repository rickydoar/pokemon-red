import { rng, fbm, noise, smooth, lerp, clamp } from '../../../core.js';
import { createSky } from '../../sky.js';
import { QUALITY } from '../../shared.js';
import { createWater } from '../../water.js';
import { createNature } from '../../nature.js';
import { SolidGeo, tube, V, TAU, dirA, lin, count, at, at3, toView, VIEW, clearance, worn, barkMaterial, mesh, assemble, halos, surface, mulc } from '../wild/kit.js';
import { motes, mist } from '../wild/fx.js';
import { partClouds } from '../wild/moon.js';
import { Leaves, foliage } from './wilds/atlas.js';
import { v3, field, ground, model, place, spacing, cover, clearOf, faceIn, smin, oval } from './wilds/common.js';
import { Stone, stoneMaterial } from './wilds/stone.js';
import { acacia, elderAcacia, baobab, scrub, tussock, papyrus, aloe } from './wilds/flora.js';
import { landforms, plains, farLand } from './wilds/backdrop.js';
import { soarers, fluff, stirrer } from './wilds/life.js';
import { works, lookout, gate, rail, boardwalk } from './wilds/props.js';

// Savanna battle arena: the Safari Zone at golden hour, beside a watering hole under an ancient acacia.
// See ../index.js for the contract.
export const meta = { dust: 0xc08858 };

const WY = -0.22;
const SUN = at3(-0.2, 0.58, 1).normalize();
const HERO = { f: 66, s: 8 };
const HIDE = { f: 40, s: -25 };
const GATE = { f: -40, s: -14 };
const INTRO = { pos: [v3(24, 6, 12), v3(12, 6.5, 15), v3(-3, 5, 13), [8.5, 2.8, 11]], look: [v3(66, 7, 8), v3(60, 6, 6), v3(28, 2.5, 2), [-0.5, 1.3, -1.5]] };

// Signed distance to the watering hole (negative inside).
function pond(f, s) {
  let d = oval(f, s, 39, 4, 22, 27);
  d = smin(d, oval(f, s, 30, -16, 10, 12), 6);
  d = smin(d, oval(f, s, 56, 30, 14, 14), 8);
  d = smin(d, oval(f, s, 58, -12, 12, 10), 8);
  d = smin(d, oval(f, s, 16, 28, 11, 7), 7);
  if (Math.abs(d) < 10) d += (noise(f * 0.09 + 4, s * 0.09) - 0.5) * 4;
  // the promontory that carries the elder acacia
  d = -smin(-d, Math.hypot(f - HERO.f, s - HERO.s) - 8, 5);
  return Math.max(d, 16.5 - Math.hypot(f, s));
}
const waterDist = (x, z) => pond(...toView(x, z));
// Game trail from the gate through the clearing to the water.
const trail = (f, s) => {
  if (f > 0) return Math.abs(s - (f * 0.3 + Math.sin(f * 0.35) * 1.0)) - lerp(0.9, 1.8, smooth(10, 17, f));
  const k = smooth(0, -40, f);
  return Math.abs(s - (GATE.s * k + Math.sin(f * 0.15) * 2 * k)) - 1.6;
};
function land(f, s, x, z, r) {
  const n = fbm(x * 0.018 + 3, z * 0.018, 3);
  let h = smooth(30, 120, r) * (1 + n * 9) + (fbm(x * 0.07, z * 0.07, 2) - 0.45) * 1.4 * smooth(20, 34, r);
  h *= lerp(0.45, 1.2, smooth(10, 70, Math.abs(s) + Math.max(0, -f)));
  const dh = Math.hypot(f - HERO.f, s - HERO.s);
  h += smooth(16, 4, dh) * 1.2;
  const dg = Math.hypot(f - HIDE.f, s - HIDE.s);
  h = lerp(h, 0.5, smooth(12, 5, dg));
  const gt = Math.hypot(f - GATE.f, s - GATE.s);
  return lerp(h, 0.6, smooth(14, 6, gt));
}
function height(f, s, x, z, r, wd) {
  const h = Math.max(0, land(f, s, x, z, r)) * smooth(2, 14, wd);
  const bank = WY - (0.3 + 1.4 * smooth(0, -10, wd)) * smooth(0.3, -4, wd);
  const near = lerp(bank, 0, smooth(-0.3, 2.5, wd));
  return (wd < 2.5 ? near : h) * smooth(15.5, 16.5, r);
}
const far = (x, z) => { const r = Math.hypot(x, z); return 2 + fbm(x * 0.006 + 1, z * 0.006, 3) * 14 * smooth(120, 500, r) + smooth(300, 1200, r) * 20; };

/** Lumpy, fluted termite mound with several chimneys. */
function mound(G, R, x, y, z, H) {
  const col = lin(0xa86c48), spires = [[0, 0, 1, 1], [0.42, 0.15, 0.7, 0.7], [-0.38, -0.2, 0.58, 0.7], [0.05, -0.45, 0.45, 0.65], [-0.1, 0.45, 0.36, 0.7]];
  for (const [ox, oz, hk, rk] of spires) {
    const h = H * hk, r = H * 0.17 * rk + 0.15, cx = x + ox * H * 0.42, cz = z + oz * H * 0.42, ph = R() * 6, lx = ox * H * 0.15, lz = oz * H * 0.15;
    const C = (v) => V(cx + lx * v, y - 0.5 + v * (h + 0.5), cz + lz * v);
    surface(G, 9, 7, (u, v) => {
      const a = u * TAU, k = r * (Math.sqrt(Math.max(0, 1 - v ** 2.2)) * (1 - 0.45 * v) + 1.1 * Math.exp(-v * 6)) * (1 + 0.2 * Math.sin(a * 4 + ph + v * 2) + 0.12 * Math.sin(v * 11 + ph)) + 0.01;
      return C(v).add(V(Math.cos(a) * k, 0, Math.sin(a) * k));
    }, (p, n, u, v) => [mulc(col, 0.85 + v * 0.25), [0, lerp(0.6, 1, smooth(0, 0.4, v)), 0, 0.2]], { wrap: true, inside: (u, v) => C(v) });
  }
}

export function build(A) {
  const S = A.scene, R = rng(5150), rnd = (a, b) => a + R() * (b - a);
  const sky = createSky(S, { far: 90, env: {
    sunDir: SUN.toArray(), sunColor: 0xffcf96, sunPower: 3.0, ambSky: [0.44, 0.43, 0.6], ambGround: [0.44, 0.34, 0.27],
    zenith: 0x3a6cc0, horizon: 0xffd2a0, fog: 0xeec6a4, fogDensity: 0.0016, cloudShadow: 0.12, wind: 1.15,
    charFill: [0.1, 0.09, 0.09], bloom: 1.05, shafts: 0.9, vignette: 0.05,
  } });

  const F = field({ half: 120, step: 1, waterY: WY,
    shape: (f, s, x, z, r) => { const wd = pond(f, s); return { wd, h: height(f, s, x, z, r, wd) }; },
    mask: (f, s, x, z, r, o, sl, { wd }) => {
      const n = noise(x * 0.2, z * 0.2) - 0.5;
      const mud = smooth(2.6, 1.0, wd + n * 3 + (f < 30 ? -0.5 : 1.5));
      const tr = r < 70 ? smooth(0.7, -0.6, trail(f, s) + n) : 0;
      o.path = Math.max(r < 14 ? worn(x, z, 2.3) : 0, tr, mud);
      o.extra = smooth(16, 4, wd + n * 6) * (f > 28 || s < -15 ? 1 : 0.6);
      o.grass = 1 - smooth(0.15, 0.6, o.path);
      const c = clearance(x, z), open = f > 8 && Math.abs(s - f * 0.1) < 8 + f * 0.3;
      o.tall = r > 14 && r < 75 && !open ? smooth(0.5, 0.64, fbm(x * 0.07 + 20, z * 0.07, 2)) * smooth(c - 3, c + 2, r) * smooth(3, 7, wd) * o.grass : 0;
      o.ao = 1 - 0.25 * smooth(12, 3, Math.hypot(f - HERO.f, s - HERO.s));
    } });
  const { terrain, grass } = ground(F, 'savanna', { core: 56,
    grass: { DEEP: 0x9a7a34, MID: 0xc09a44, SUN: 0xd8b458, TIP: 0xecd088, COOL: 0x9c9440, TALL: 0x7c6230, TALL_MID: 0xb8923e, TALL_TIP: 0xf0d490 },
    lush: [0x5a7a30, 0x8a9a3c, 0x5c8a38, 0xb0c058], tallH: 1.25, shortH: 1.5,
    // keep the near bank cropped so the water shows from the low battle camera
    blades: `{ vec2 fw = vec2(${Math.cos(VIEW).toFixed(4)}, ${Math.sin(VIEW).toFixed(4)}); float bf = dot(root, fw), bs = dot(root, vec2(-fw.y, fw.x)); h *= mix(1., .4, smoothstep(8., 12., bf)*(1.-smoothstep(24., 30., bf))*(1.-smoothstep(12., 20., abs(bs-3.)))); }`,
    colors: [[0xb28e62, 0xa47c58], [0xccaa7a, 0xbc9468], [0xe0c496, 0xccaa7c], [0xcbb48a, 0xa08a68]],
  });
  const water = createWater(F, { extent: 240, fresh: true, palette: { clear: 0x80d0c8, shallow: 0x48b4c4, mid: 0x2c90c0, deep: 0x2470b0, abyss: 0x1c5498 }, clarity: 0.9, waves: 0.8, sparkle: 1.3, reflectivity: 0.85 });

  const pals = [
    [0x2c4a3a, 0x4a6a34, 0x7e9438, 0xc8c058, 0xd8b040], // 1 olive acacia
    [0x28463c, 0x3e6638, 0x6a8c3a, 0xb4bc54, 0x9aa83c], // 2 greener
    [0x4a4a34, 0x7a7030, 0xb09a38, 0xe8cc60, 0xd88a30], // 3 dry gold
    [0x3a4030, 0x5e6034, 0x8a8440, 0xc0b060, 0xa87a3a], // 4 scrub
  ];
  const leaf = foliage(pals, { shadeTint: [1.15, 1.1, 1.2], trans: [1.25, 1.05, 0.7], offset: 1.8, accent: 0.35, shadow: 0.5 });
  const bark = barkMaterial({ moss: [0x8a7a40, 0xb0a050] });
  const W = new SolidGeo(), L = new Leaves(), Wf = new SolidGeo(), Lf = new Leaves();
  const K = new Stone(rng(31), { col: 0xc4a484, turf: 0.35, ground: F.height, water: WY });
  const Kf = new Stone(rng(32), { col: 0xc4a484, turf: 0.35, ground: F.height, water: WY });
  const occ = spacing(), clear = clearOf(INTRO.pos), items = [];
  const H = F.height, right = at3(0, 0, 1);

  // ---- the elder acacia on its granite rise
  const [hx, hz] = at(HERO.f, HERO.s), hy = H(hx, hz) + 0.8;
  K.boulder(hx, hy - 2.0, hz, 7, 2.3, 6, { round: 0.4, turf: 0.65, tilt: 0.02, ground: WY });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + R() * 0.4, d = rnd(6.5, 8.5), k = rnd(1.3, 2.6), x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d;
    K.boulder(x, Math.max(H(x, z), WY) + k * 0.15, z, k * 1.3, k * 0.8, k, { round: 0.55, turf: 0.3, ground: WY - 0.5 });
  }
  const hero = elderAcacia(W, L, R, hx, hy - 0.3, hz, right, 0.95);
  for (let i = 0; i < 5; i++) { const d = dirA(i * 1.3 + 0.3), p = V(hx, 0, hz).addScaledVector(d, 5.8); scrub(L, R, p.x, Math.max(H(p.x, p.z), hy - 1.3), p.z, rnd(1.1, 1.6), 2, { pal2: 1, lod: 1 }); }
  occ.take(hx, hz, 14);

  // ---- ranger hide and gateway
  const B = works(12), glow = [];
  {
    const [x, z] = at(HIDE.f, HIDE.s); let lamp;
    B.at(x, H(x, z), z, faceIn(x, z) + 0.25, () => { lamp = lookout(B, 'SAFARI ZONE'); }, 1.15);
    glow.push([lamp.x, lamp.y, lamp.z, 2.2, 0.5, 0.28, 0.1, 1]); occ.take(x, z, 7);
    const [bx, bz] = at(HIDE.f - 2, HIDE.s + 5), [tx, tz] = at(34, -10);
    B.at(bx, 0.35, bz, Math.atan2(tx - bx, tz - bz), (k) => boardwalk(k, 9));
    for (let i = 0; i <= 9; i += 3) occ.take(lerp(bx, tx, i / 16), lerp(bz, tz, i / 16), 2);
  }
  {
    const [x, z] = at(GATE.f, GATE.s), ry = faceIn(x, z);
    B.at(x, H(x, z), z, ry, () => gate(B, 'SAFARI ZONE', 7), 1.1); occ.take(x, z, 6);
    for (const sg of [-1, 1]) {
      const pts = []; for (let i = 0; i < 8; i++) { const o = sg * (4.5 + i * 3); pts.push([x + Math.cos(ry) * o, z - Math.sin(ry) * o]); }
      rail(B, pts, H); for (const [px, pz] of pts) occ.take(px, pz, 2);
    }
  }

  // ---- framing trees
  const near = [0, 1, 2].map((i) => model((w, l) => acacia(w, l, rng(40 + i), 0, 0, 0, { H: 8 + i, r: 5.2 + i * 0.6, pal: 1 + (i % 2), pal2: i === 2 ? 3 : 2 - (i % 2), lean: dirA(i * 2).multiplyScalar(0.8 + i * 0.4) })));
  const mid = [0, 1, 2].map((i) => model((w, l) => acacia(w, l, rng(40 + i), 0, 0, 0, { H: 8 + i, r: 5.2 + i * 0.6, pal: 1 + (i % 2), pal2: i === 2 ? 3 : 2 - (i % 2), lean: dirA(i * 2).multiplyScalar(0.8 + i * 0.4), lod: 1 })));
  const distant = [0, 1].map((i) => model((w, l) => acacia(w, l, rng(60 + i), 0, 0, 0, { H: 8 + i, r: 5.5, pal: 1 + i, pal2: 3, lod: 2 })));
  // trees whose shadow would fall across the fighters cast none
  const shades = (x, z) => { const ox = (SUN.x / SUN.y) * 8, oz = (SUN.z / SUN.y) * 8; return Math.hypot(x - ox, z - oz) < 26 || Math.hypot(x - ox * 0.5, z - oz * 0.5) < 24; };
  const tree = (x, z, s = 1, v = (R() * 3) | 0, y) => {
    const d = Math.hypot(x, z), gy = (y ?? H(x, z)) - 0.1, r = R() * TAU;
    if (d < 48 && !shades(x, z)) place(W, L, near[v], x, gy, z, r, s); else if (d < 110) place(Wf, Lf, mid[v], x, gy, z, r, s); else place(Wf, Lf, distant[v % 2], x, gy, z, r, s);
    occ.take(x, z, 4 * s);
  };
  for (const [f, s, k, v] of [[12, -23, 1.2, 1], [-4, -27, 1.1, 0], [30, 38, 1.25, 2], [76, -24, 1.3, 0], [84, 52, 1.3, 1], [-22, -26, 1.2, 2], [-34, 8, 1.3, 1], [-14, 31, 1.15, 0], [6, 38, 1.2, 2], [60, -36, 1.2, 1], [46, 46, 1.3, 0]]) tree(...at(f, s), k, v);

  // baobabs
  for (const [f, s, h, r] of [[70, -44, 15, 2.6], [96, 58, 16, 2.8], [-50, 30, 14, 2.5], [-30, -60, 15, 2.6]]) {
    const [x, z] = at(f, s), far_ = Math.hypot(x, z) > 70;
    baobab(far_ ? Wf : W, far_ ? Lf : L, R, x, H(x, z), z, { H: h, r, pal: 3, lod: far_ ? 1 : 0 }); occ.take(x, z, 6);
  }
  // kopjes
  for (const [f, s, r, h] of [[78, 28, 4.5, 4], [80, -12, 3.5, 3], [-10, -37, 4.5, 5], [-44, 22, 5, 5.5], [14, 50, 5, 5], [104, -40, 10, 8], [100, 72, 10, 9]]) {
    const [x, z] = at(f, s), d = Math.hypot(x, z);
    (d > 80 ? Kf : K).kopje(x, z, r, h, { lod: d > 80 ? 1 : 0, n: d > 80 ? 4 : 5, balance: r > 4.6 && r < 8 }); occ.take(x, z, r * 1.5);
  }
  // stones in and around the water
  for (const [f, s, k] of [[25, -11, 1.0], [26.5, -12.5, 0.7], [33, 22, 1.2], [48, -12, 1.8], [52, 27, 1.5]]) {
    const [x, z] = at(f, s); K.boulder(x, WY + k * 0.05, z, k * 1.4, k * 0.75, k, { round: 0.5, turf: 0, ground: WY - 0.6 });
  }
  // termite mounds
  for (const [f, s, h] of [[17, -19, 3.4], [6, -21, 2.4], [38, 44, 4.2], [-26, -12, 3.2], [-20, 27, 3.6], [84, -16, 4.2], [-6, 35, 3]]) {
    const [x, z] = at(f, s); mound(K.G, R, x, H(x, z), z, h); occ.take(x, z, 2.5);
  }
  // a bleached fallen trunk at the water's edge
  {
    const a = at3(20, 0, -15), b = at3(24, 0, -11.5); a.y = Math.max(H(a.x, a.z), WY) + 0.25; b.y = WY + 0.05;
    const col = lin(0xb0a090), attr = () => [0, 0.9, 0, 0];
    tube(W, [a, a.clone().lerp(b, 0.5).add(V(0, 0.2, 0)), b], (t) => lerp(0.4, 0.18, t), { seg: 6, sides: 8, col, attr });
    const m = a.clone().lerp(b, 0.55); tube(W, [m, m.clone().add(V(0.6, 0.8, 0.3)), m.clone().add(V(0.8, 1.5, 0.9))], (t) => lerp(0.16, 0.04, t), { seg: 4, sides: 5, col, attr });
  }

  // ---- scattered acacias across the plain, leaving the view behind the hero open
  const vista = (f, s) => f > 40 && Math.abs(s - 8 - (f - 66) * 0.12) < 16 + (f - 40) * 0.3;
  for (let i = 0, n = 0; i < 3000 && n < count(38, 22); i++) {
    const a = R() * TAU, d = 30 + Math.sqrt(R()) * 85, x = Math.cos(a) * d, z = Math.sin(a) * d, [f, s] = toView(x, z);
    if (pond(f, s) < 5 || vista(f, s) || trail(f, s) < 5 || !occ.free(x, z, 6) || !clear(x, z, 12) || d < clearance(x, z) + 6) continue;
    tree(x, z, rnd(0.8, 1.35)); n++;
  }
  for (let i = 0, n = 0; i < 2000 && n < count(70, 36); i++) {
    const a = R() * TAU, d = 125 + R() * 260, x = Math.cos(a) * d, z = Math.sin(a) * d, [f, s] = toView(x, z);
    if (fbm(x * 0.02, z * 0.02, 2) < 0.42 || (vista(f, s) && R() < 0.7)) continue;
    const edge = Math.min(120 / Math.max(Math.abs(Math.cos(a)), 1e-6), 120 / Math.max(Math.abs(Math.sin(a)), 1e-6));
    if (d < edge + 4) continue;
    const y = lerp(H(Math.cos(a) * (edge - 1.5), Math.sin(a) * (edge - 1.5)) - 0.3, far(x, z), smooth(0, 60, d - edge));
    place(Wf, Lf, distant[n % 2], x, y - 0.3, z, R() * TAU, rnd(1.1, 1.8)); n++;
  }

  // ---- undergrowth
  const bushes = [0, 1, 2].map((i) => model((w, l) => scrub(l, rng(70 + i), 0, 0, 0, 1, [1, 4, 2][i], { pal2: [3, 1, 4][i], lod: 1 })));
  const clumps = [];
  for (let i = 0; i < 2600; i++) {
    const a = R() * TAU, d = 15 + R() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d, [f, s] = toView(x, z), wd = pond(f, s), q = R();
    const front = f > 10 && f < 32 && Math.abs(s - 3) < 13, e = d - clearance(x, z);
    if (wd > -2.5 && wd < 0.8) {
      if (front || !occ.free(x, z, 0.8)) continue;
      const bed = fbm(x * 0.1 + 7, z * 0.1, 2);
      if (bed > 0.5 && q < 0.5) { occ.take(x, z, 1); clumps.push({ k: 'papyrus', x, y: Math.max(H(x, z), WY - 0.3), z, s: rnd(0.8, 1.3) }); }
      else if (q > 0.8) items.push({ kind: 'reeds', x, y: H(x, z), z, s: rnd(0.9, 1.5), r: R() * 6, variant: 0 });
      continue;
    }
    if (wd < -3 && wd > -7 && !front && q < 0.25 && fbm(x * 0.15, z * 0.15, 2) > 0.55) { items.push({ kind: 'lily', x, y: WY, z, s: rnd(1, 1.6), r: R() * 6, variant: 1 }); continue; }
    if (wd < 2 || trail(f, s) < 1.5 || front) continue;
    if (e > 3 && q < 0.05 && occ.free(x, z, 1.5) && clear(x, z, 4)) { occ.take(x, z, 1.5); place(W, d < 45 ? L : Lf, bushes[(R() * 3) | 0], x, H(x, z) - 0.1, z, R() * 6, rnd(0.8, 1.6)); }
    else if (e > 0 && e < 14 && q > 0.97 && occ.free(x, z, 1)) { occ.take(x, z, 1); clumps.push({ k: 'aloe', x, y: H(x, z), z, s: rnd(1, 1.5) }); }
    else if (e > -1 && e < 22 && q > 0.3 && q < 0.3 + 0.16 * clamp(QUALITY.k, 0.5, 1.2) && fbm(x * 0.12 + 3, z * 0.12, 2) > 0.45) clumps.push({ k: 'tussock', x, y: H(x, z), z, s: rnd(0.8, 1.3) });
    else if (e > -3 && e < 6 && q > 0.9 && q < 0.95 && fbm(x * 0.15 + 5, z * 0.15, 2) > 0.55) items.push({ kind: 'flowers', x, y: H(x, z), z, s: 1.1, r: R() * 6, tint: q > 0.93 ? 5 : 1 });
    else if (e > 2 && q > 0.6 && q < 0.615 && occ.free(x, z, 1)) { occ.take(x, z, 1); const k = rnd(0.4, 1); K.boulder(x, H(x, z) + k * 0.2, z, k * 1.2, k * 0.8, k, { lod: 1, round: 0.7, turf: 0 }); }
  }
  const plants = cover(clumps, (G, c) => {
    if (c.k === 'papyrus') papyrus(G, R, c.x, c.y, c.z, c.s, 6);
    else if (c.k === 'aloe') aloe(G, R, c.x, c.y, c.z, c.s);
    else tussock(G, R, c.x, c.y, c.z, c.s, { heads: 3 });
  }, (g) => mesh(g, leaf, { cast: false, name: 'tussocks' }));

  // ---- horizon: a snow-capped shield volcano over mesas and open plain
  const polar = (ang, d) => { const a = VIEW + ang; return { x: Math.cos(a) * d, z: Math.sin(a) * d }; };
  const peak = polar(0.36, 1500);
  partClouds(sky.sky, peak.x, peak.z, 0.25, 0.3);
  const forms = landforms(S, [
    { ...peak, y: -10, H: 320, kind: 'volcano', w: 2.3, flat: 0.1, snow: 0.32, haze: 0.18, seed: 0.37, mist: 0.4 },
    { ...polar(0.7, 1450), y: -10, H: 190, kind: 'volcano', w: 2.2, flat: 0.05, haze: 0.3, seed: 0.71 },
    { ...polar(-0.4, 1100), y: -5, H: 130, kind: 'mesa', w: 2.4, flat: 0.45, haze: 0.35, seed: 0.2 },
    { ...polar(-0.17, 1250), y: -5, H: 110, kind: 'mesa', w: 1.6, flat: 0.3, haze: 0.42, seed: 0.6 },
    { ...polar(1.3, 1200), y: -5, H: 130, kind: 'mesa', w: 2.6, flat: 0.5, haze: 0.35, seed: 0.8 },
    { ...polar(2.3, 1400), y: -10, H: 240, kind: 'volcano', w: 2.6, flat: 0.12, haze: 0.3, seed: 0.52, snow: 0.15 },
    { ...polar(3.3, 1200), y: -5, H: 120, kind: 'mesa', w: 2.8, flat: 0.5, haze: 0.35, seed: 0.15 },
    { ...polar(-1.5, 1300), y: -10, H: 200, kind: 'volcano', w: 2.5, flat: 0.1, haze: 0.32, seed: 0.9 },
  ], { hi: [0.78, 0.5, 0.42], lo: [0.24, 0.2, 0.4], ghi: [0.7, 0.5, 0.22], glo: [0.28, 0.2, 0.24] }, SUN);
  const bands = plains(S, [[900, 0, 60, 0.5, 0.13], [620, 0, 42, 0.36, 0.41], [430, -2, 28, 0.24, 0.77]].map(([r, y, h, haze, seed]) => ({ r, y, H: h, haze, seed, lift: (x, z) => { const [f, s] = toView(x, z); return lerp(0.6, 1.2, smooth(0.2, 1.2, Math.abs(Math.atan2(s, f) - 0.2))); } })),
    { hi: [0.72, 0.5, 0.2], lo: [0.36, 0.24, 0.18], tree: [0.36, 0.36, 0.14], treeLo: [0.16, 0.13, 0.14], seam: VIEW + Math.PI });

  const stoneMat = stoneMaterial({ turf: [0x8a8438, 0xc0a84a], band: 0xc08060, strata: 0.35, water: WY });
  const haze = []; for (let i = 0; i < 7; i++) { const [x, z] = at(rnd(180, 400), rnd(-250, 250)); haze.push([x, 12, z, 140, 16, 0.1]); }
  const spots = []; for (let i = 0; i < 200 && spots.length < 14; i++) { const f = rnd(21, 50), s = rnd(-15, 22); if (pond(f, s) < -3) spots.push(at(f, s)); }
  const farWood = mesh(Wf.build(), bark, { cast: false, receive: false, name: 'far-trunks' }), farLeaf = mesh(Lf.build(), leaf, { cast: false, receive: false, name: 'far-crowns' });
  const farRock = mesh(Kf.build(), stoneMat, { cast: false, receive: false, name: 'far-kopjes' }); farRock.userData.noReflect = true;
  const land_ = farLand(S, F, far, { a: 0xb08a40, b: 0xc8a454, c: 0x8a8040 }); land_.userData.noReflect = true;

  A.water = water; A.waterDist = waterDist;
  return assemble(A, {
    sky, F, terrain, dust: meta.dust,
    parts: [grass, water, createNature(items, { F, arena: true }), plants, stirrer(spots, water)],
    objects: [mesh(W.build(), bark, { name: 'acacias' }), mesh(L.build(), leaf, { name: 'acacia-crowns' }), farWood, farLeaf,
      mesh(K.build(), stoneMat, { name: 'kopjes' }), farRock, ...B.build(),
      forms, bands, land_, halos(glow), mist(haze, [1.0, 0.78, 0.6]),
      soarers([[...at3(90, 20, -20).toArray(), 20, 4], [...at3(110, 26, 40).toArray(), 24, 3]], { body: 0x5a4038, tip: 0x2e2428, size: 1.7, glide: 0.85, speed: 0.8, flap: 5 }),
      soarers([[...at3(42, 6, 4).toArray(), 14, 5]], { body: 0xfff4e8, tip: 0x504850, size: 0.9, glide: 0.3 }),
      fluff(count(70)), motes([[0, 0.3, 0, 16, count(80)]], [1.3, 0.9, 0.45], { size: 0.04, rise: 4 })],
    focus: V(hx, hero.top.y * 0.55, hz),
    intro: INTRO,
    floorAt: (x, z) => Math.max(WY, H(x, z)),
  });
}
