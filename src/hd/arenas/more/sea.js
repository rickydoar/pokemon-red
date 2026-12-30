import { rng, fbm, noise, smooth, lerp } from '../../../core.js';
import { createSky } from '../../sky.js';
import { createWater } from '../../water.js';
import { createNature, createAmbient } from '../../nature.js';
import { sailboat, rowboat, buoy, trawler } from '../../world/regions/cape/boats.js';
import { Foam } from '../../world/regions/cape/fx.js';
import { SolidGeo, tube, V, TAU, lin, count, at, at3, toView, VIEW, mesh, assemble } from '../wild/kit.js';
import { partClouds } from '../wild/moon.js';
import { Leaves, foliage, TROPIC } from './wilds/atlas.js';
import { v3, field, ground, model, place, spacing, cover, clearOf, faceIn, smax, oval } from './wilds/common.js';
import { Stone, stoneMaterial } from './wilds/stone.js';
import { palm, palmBark, scrub, tussock, banana, rosette, flowering, cap } from './wilds/flora.js';
import { landforms } from './wilds/backdrop.js';
import { soarers, spray, leapers } from './wilds/life.js';
import { works, parasol, towel, surfboard, shelter, starfish, shell, fleet, crate, barrel } from './wilds/props.js';

// Sea battle arena: a sandy islet in a turquoise lagoon, facing a great sea arch.
// See ../index.js for the contract.
export const meta = { dust: 0xe0c898 };

const WY = -0.3;
const SUN = at3(-0.3, 0.72, 1).normalize();
const ARCH = { f: 92, s: 12, span: 32, H: 13.5, th: 4.2 };
const INTRO = { pos: [v3(34, 5, 12), v3(18, 6.5, 16), v3(0, 5.5, 14), [8.5, 2.8, 11]], look: [v3(92, 7, 12), v3(80, 6, 10), v3(30, 2, 3), [-0.5, 1.3, -1.5]] };

// Outlying sandbars: [f, s, rf, rs, height]
const BARS = [[44, -32, 9, 11, 1.3], [58, 46, 8, 10, 1.1], [-20, -52, 10, 9, 1.4], [-58, 22, 9, 12, 1.2], [10, 62, 7, 7, 0.9]];
// Sea stacks: [f, s, r, H, palms]
const STACKS = [[82, -18, 4.2, 12, 1], [104, 42, 5.5, 17, 2], [108, -46, 6, 12, 1], [78, 35, 2.4, 6, 0], [72, -25, 2.2, 4.5, 0],
  [30, -70, 6, 16, 1], [-40, -70, 7, 18, 1], [-85, -15, 6, 14, 1], [-50, 70, 6, 17, 1], [40, 80, 5, 13, 0], [118, 84, 8, 22, 1], [125, -85, 8, 18, 0], [-110, 60, 8, 20, 0]];

// Signed distance inland from the shoreline (positive on land).
function shore(f, s) {
  const r = Math.hypot(f, s), a = Math.atan2(s, f);
  let d = 18 + 1.0 * Math.sin(a * 3 + 1) - r;
  d = smax(d, -oval(f, s, 12, -22, 9, 8), 5); // palm spit on the left
  d = smax(d, -oval(f, s, -14, -22, 10, 9), 5);
  d = smax(d, -oval(f, s, -4, -24, 9, 7), 5);
  d = smax(d, -oval(f, s, -24, 2, 8, 11), 5);
  d = smax(d, -oval(f, s, 20, 25, 5, 6), 4);
  d = smax(d, -oval(f, s, -12, 24, 6, 5), 4);
  for (const [bf, bs, rf, rs] of BARS) d = Math.max(d, -oval(f, s, bf, bs, rf, rs));
  if (Math.abs(d) < 8) d += (noise(f * 0.12 + 2, s * 0.12) - 0.5) * 2.2;
  return Math.max(d, 17.2 - r);
}
const waterDist = (x, z) => shore(...toView(x, z));

function height(f, s, x, z, r, d) {
  if (d > 0) {
    let h = lerp(WY, 0, smooth(0, 2.2, d));
    // low dunes under the palm groves
    h += smooth(3, 9, d) * smooth(18, 24, r) * (0.5 + 0.6 * noise(x * 0.1, z * 0.1));
    for (const [bf, bs, rf, rs, bh] of BARS) { const e = -oval(f, s, bf, bs, rf, rs); if (e > 0) h = lerp(WY, WY + bh, smooth(0, 6, e)); }
    return h;
  }
  const o = -d, n = fbm(x * 0.04 + 5, z * 0.04, 2);
  // a broad shallow shelf, then the drop into blue water
  let depth = 0.45 * smooth(0, 5, o) + 0.8 * smooth(4, 40, o) + (n - 0.5) * 0.5 * smooth(5, 20, o);
  depth += 7 * smooth(62, 105, r + (n - 0.5) * 30);
  for (const [sf, ss, sr] of STACKS) { const q = Math.hypot(f - sf, s - ss) - sr; if (q < 14) depth = lerp(Math.min(depth, 0.9), depth, smooth(0, 14, q)); }
  for (const sg of [-1, 1]) { const q = Math.hypot(f - ARCH.f, s - ARCH.s - sg * ARCH.span * 0.5) - 5; if (q < 14) depth = lerp(Math.min(depth, 0.9), depth, smooth(0, 14, q)); }
  depth = lerp(depth, 9, smooth(120, 140, Math.max(Math.abs(x), Math.abs(z))));
  return WY - Math.max(depth, 0.02 + o * 0.02);
}

export function build(A) {
  const S = A.scene, R = rng(2020), rnd = (a, b) => a + R() * (b - a);
  const sky = createSky(S, { far: 80, env: {
    sunDir: SUN.toArray(), sunColor: 0xfff0d8, sunPower: 2.6, ambSky: [0.42, 0.5, 0.66], ambGround: [0.42, 0.4, 0.36],
    zenith: 0x1a6ad8, horizon: 0xbfeaf8, fog: 0xa8dcf2, fogDensity: 0.0012, cloudShadow: 0.15, wind: 1.1,
    charFill: [0.06, 0.07, 0.08], exposure: 0.97,
  } });
  const grove = (f, s, x, z, r, d) => (r > 19 ? smooth(4, 6.5, d + (noise(x * 0.15, z * 0.15) - 0.5) * 4) * smooth(19, 23, r) : 0);
  const F = field({ half: 144, step: 1, waterY: WY,
    shape: (f, s, x, z, r) => { const d = shore(f, s); return { d, h: height(f, s, x, z, r, d) }; },
    mask: (f, s, x, z, r, o, sl, { d }) => {
      const g = grove(f, s, x, z, r, d);
      o.sand = 1 - g; o.grass = g;
      // reef patches on the lagoon floor
      o.extra = d < -6 ? smooth(0.56, 0.66, fbm(x * 0.06 + 11, z * 0.06, 3)) * smooth(-6, -12, d) : 0;
    } });
  const { terrain, grass } = ground(F, 'sea', {
    core: 56,
    grass: { DEEP: 0x3e7a3a, MID: 0x5e9a3e, SUN: 0x86b048, TIP: 0xa8cc58, COOL: 0x3c8a58 },
    colors: [[0xe2c592, 0xdcc096], [0xf0dcae, 0xe8d2aa]],
    sand: `{ float rr = length(xz); float tr = smoothstep(8., 3., length(vec2(xz.x*1.6, xz.y*.75)) + (p2.g-.5)*4.);
      float big = texture2D(uNoise, xz/38.).r, mid = texture2D(uNoise, xz/13.+.3).g;
      s *= mix(vec3(.95,.93,.92), vec3(1.03,1.02,1.01), smoothstep(.3,.7,big*.6+mid*.4));
      // broad wind ripples outside the trodden middle
      float wp = dot(xz, vec2(.8,.6))*5.5 + mid*12. + big*10.;
      float wk = (.5+.5*smoothstep(.3,.6,mid*.5+big*.5))*(1.-tr*.7)*(1.-smoothstep(.08,.3,px))*smoothstep(.1,.28,above);
      float wv = sin(wp);
      s *= 1. + (smoothstep(-.6,.4,wv)-.5)*.12*wk;
      tN = normalize(tN + vec3(.8,0.,.6)*cos(wp)*.3*wk);
      s = mix(s, s*vec3(.92,.89,.87), tr*.7); }`,
    bed: 'col = mix(col, mix(vec3(.10,.20,.16), vec3(.28,.22,.20), p2.g), B.b*.75);',
  });
  const water = createWater(F, { extent: 4000, sea: true, palette: { preset: 'tropical', clear: 0x90f0dc, shallow: 0x3ee0cc, mid: 0x16bcc8, deep: 0x0c86c4, abyss: 0x0a5ca8 }, clarity: 1.0, depth: 1.15, waves: 0.85, foam: 0.8, caustics: 1.2, sparkle: 1.1, reflectivity: 0.8 });

  const pals = [
    [0x1c5048, 0x2c7a48, 0x58a040, 0xb0d058, 0xc8c050], // 1 palm
    [0x24584a, 0x3a8a44, 0x78b444, 0xcce070, 0xd8d060], // 2 young fronds
    [0x164a48, 0x22704a, 0x3e9a48, 0x8ccc58, 0x60b070], // 3 deep tropical
    [0x6a5034, 0x9a7a44, 0xc0a05a, 0xe0c888, 0xb08a50], // 4 dry fronds
  ];
  const leaf = foliage(pals, { shadeTint: [1.05, 1.15, 1.25], trans: [1.15, 1.15, 0.8], offset: 1.2, accent: 0.3, shadow: 0.5, lift: 1.1 });
  const bark = palmBark();
  const W = new SolidGeo(), L = new Leaves(), Wf = new SolidGeo(), Lf = new Leaves();
  const K = new Stone(rng(77), { col: 0xcbb89e, turf: 0.6, ground: F.height, water: WY });
  const Kf = new Stone(rng(78), { col: 0xcbb89e, turf: 0.6, ground: F.height, water: WY });
  const occ = spacing(), clear = clearOf(INTRO.pos), H = F.height, foam = new Foam(WY), splashes = [], items = [];

  const near = [0, 1, 2].map((i) => model((w, l) => palm(w, l, rng(10 + i), 0, 0, 0, { H: 7 + i * 1.3, lean: [0.22, 0.38, 0.3][i], dir: 0, len: 3.6 + i * 0.3 })));
  const farP = [0, 1].map((i) => model((w, l) => palm(w, l, rng(20 + i), 0, 0, 0, { H: 8, lean: 0.25 + i * 0.12, dir: 0, lod: 1, len: 4 })));
  // `dir` is the world angle the trunk leans toward
  const tree = (x, z, s = 1, dir = Math.atan2(z, x) + rnd(-0.6, 0.6), y) => {
    const d = Math.hypot(x, z), gy = y ?? H(x, z), v = (R() * 3) | 0;
    if (d < 60 && y === undefined) place(W, L, near[v], x, gy, z, -dir, s); else place(Wf, Lf, farP[v % 2], x, gy, z, -dir, s);
    occ.take(x, z, 1.2);
  };
  const toward = (x, z, f, s) => { const [tx, tz] = at(f, s); return Math.atan2(tz - z, tx - x); };
  const collar = (x, z, r, w = 2.5) => foam.add(x, z, (a) => [x + Math.cos(a) * r, z + Math.sin(a) * r], w, 28, 1);

  // ---- the great arch
  const [ax, az] = at(ARCH.f, ARCH.s), rot = faceIn(ax, az) + 0.28;
  const arch = K.arch(ax, az, rot, ARCH.span, ARCH.H, ARCH.th, { depth: 1.15, skew: 0.2 });
  {
    const lp = arch.P(-ARCH.span * 0.5 - 6, 0, -2), rp = arch.P(ARCH.span * 0.5 + 5, 0, 1);
    const t1 = K.stack(lp.x, lp.z, 6.5, 18, { n: 4, lean: [0.8, 0.5], sx: 1.2 });
    const t2 = K.stack(rp.x, rp.z, 4.5, 10, { n: 3 });
    // buttresses against both legs
    for (const [o, d, h, r] of [[-15, 4, 7, 3], [-12, -4, 9, 3], [15, 3.5, 5, 2.6], [14, -3.5, 7, 2.6]]) { const p = arch.P(o, 0, d); K.pillar(p.x, WY - 3, p.z, r, h + 3, { prof: (t) => 1.2 - 0.6 * t, dome: 0.4, turf: 0, sides: 9 }); }
    cap(Lf, R, t1.clone().add(V(0, -0.4, 0)), 4.6); cap(Lf, R, t2.clone().add(V(0, -0.3, 0)), 3.4);
    tree(t1.x, t1.z, 1.0, undefined, t1.y - 0.3); tree(t1.x + 1.8, t1.z + 1, 0.8, undefined, t1.y - 0.5); tree(t2.x, t2.z, 1.0, undefined, t2.y - 0.3);
    for (const p of [arch.left, arch.right, lp, rp]) collar(p.x, p.z, 7, 3.5);
    const face = V(Math.sin(rot), 0, Math.cos(rot));
    arch.crest.forEach((p, i) => {
      if (i % 6 === 3) tree(p.x + rnd(-1, 1), p.z + rnd(-1, 1), rnd(0.75, 1.05), undefined, p.y - 0.5);
      if (i % 3 === 0) cap(Lf, R, p.clone().add(V(0, -0.3, 0)), rnd(2.6, 3.4));
    });
    for (const p of [arch.left, arch.right]) { const q = p.clone().addScaledVector(face, 7); splashes.push([q.x, WY, q.z, 3]); }
  }
  // ---- stacks
  for (const [f, s, r, h, np] of STACKS) {
    const [x, z] = at(f, s), d = Math.hypot(x, z), lod = d > 105 ? 1 : 0, S_ = d > 95 ? Kf : K;
    const top = S_.stack(x, z, r, h, { n: lod ? 3 : 4, lod, lean: [rnd(-1, 1) * r * 0.3, rnd(-1, 1) * r * 0.3], rubble: lod ? 2 : 4, sx: rnd(0.9, 1.3) });
    for (let i = 0; i < np; i++) tree(top.x + (i ? r * 0.3 : 0), top.z + (i ? r * 0.2 : 0), rnd(0.9, 1.2) * (r > 5 ? 1.15 : 1), undefined, top.y - 0.3);
    if (h > 10) cap(Lf, R, top.clone().add(V(0, -0.3, 0)), r * 0.72, 3, 1, lod ? 2 : 1);
    collar(x, z, r * 1.25, 2 + r * 0.4);
    if (f > 40 && d < 120) { const q = V(x, 0, z).multiplyScalar(1 - (r * 1.2) / d); splashes.push([q.x, WY, q.z, 2 + r * 0.3]); }
  }
  // distant stacks beyond the lagoon
  for (const [ang, d, r, h] of [[-0.8, 260, 12, 30], [-0.68, 290, 7, 20], [0.62, 280, 10, 28], [0.72, 250, 6, 16], [1.9, 260, 12, 30], [2.8, 280, 14, 34], [-2.0, 260, 11, 26]]) {
    const a = VIEW + ang; Kf.stack(Math.cos(a) * d, Math.sin(a) * d, r, h, { n: 3, lod: 1, rubble: 0 });
  }

  // ---- palm groves on the islet
  for (const [f, s, k, tf, ts] of [[13, -21, 1.15, 20, -12], [10, -24, 1.0, 14, -32], [15, -25, 1.25, 26, -24], [8, -27, 0.9, 10, -36],
    [-12, -25, 1.2, -10, -36], [-16, -22, 1.0, -20, -14], [-10, -28, 1.1, -4, -36], [-18, -27, 1.2, -26, -34],
    [-26, -2, 1.2, -36, -6], [-27, 5, 1.05, -36, 10], [-24, 9, 0.9, -28, 18], [21, 26, 1.0, 26, 20], [19, 28, 0.85, 18, 36]]) {
    const [x, z] = at(f, s); tree(x, z, k, toward(x, z, tf, ts));
  }
  BARS.forEach(([f, s, rf, rs], bi) => {
    const n = rf > 8 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + bi, [x, z] = at(f + Math.cos(a) * rf * 0.35, s + Math.sin(a) * rs * 0.35), [cx, cz] = at(f, s);
      tree(x, z, rnd(1.0, 1.35), Math.atan2(z - cz, x - cx) + rnd(-0.4, 0.4));
    }
  });

  // ---- beach life
  const B = works(21);
  {
    const [x, z] = at(-6, -24.5); B.at(x, H(x, z) - 0.1, z, faceIn(x, z), () => shelter(B), 1.1); occ.take(x, z, 3.5);
    const [px, pz] = at(2, -21.5); B.at(px, H(px, pz), pz, 0.5, (k) => parasol(k), 1.1); occ.take(px, pz, 1.5);
    const [qx, qz] = at(0.5, -19.5); B.at(qx, H(qx, qz), qz, faceIn(qx, qz) + 1.2, (k) => towel(k, 0x2aa8c8));
    [[3.5, -23, 0xf0b030], [4.4, -23.4, 0x2a90d0], [-21, -12, 0xe85a44]].forEach(([f, s, c]) => { const [bx, bz] = at(f, s); B.at(bx, H(bx, bz), bz, faceIn(bx, bz) + 0.3, (k) => surfboard(k, c)); });
    const [cx, cz] = at(-9, -21); B.at(cx, H(cx, cz), cz, 0.4, (k) => { crate(k, 0.8); k.push(1, 0, 0.3); barrel(k, 1); k.pop(); });
  }
  // rocks breaking the surf
  for (const [f, s, k] of [[21, -14, 1.0], [22.3, -15.6, 0.7], [25, 19, 1.0], [27, 30, 1.6], [18, -31, 1.8], [-30, 16, 1.5], [38, -17, 1.1], [46, 30, 1.3]]) {
    const [x, z] = at(f, s); K.boulder(x, WY + k * 0.15, z, k * 1.3, k * 0.9, k, { round: 0.35, turf: 0, ground: WY - 0.5 }); collar(x, z, k * 1.15, 1.2);
  }
  // driftwood
  for (const [f0, s0, f1, s1] of [[16, -11, 15, -14.5], [-20, 14, -22, 11], [13, 15, 11, 18]]) {
    const a = at3(f0, 0, s0), b = at3(f1, 0, s1); a.y = H(a.x, a.z) + 0.15; b.y = H(b.x, b.z) + 0.12;
    const col = lin(0xb8a890), attr = () => [0, 0.95, 0, 1];
    tube(W, [a, a.clone().lerp(b, 0.5).add(V(0.3, 0.1, 0)), b], (t) => lerp(0.26, 0.12, t), { seg: 5, sides: 7, col, attr });
    const m = a.clone().lerp(b, 0.4); tube(W, [m, m.clone().add(V(0.5, 0.4, 0.3)), m.clone().add(V(1.1, 0.6, 0.4))], (t) => lerp(0.1, 0.03, t), { seg: 3, sides: 5, col, attr });
  }
  // shells and starfish along the tide line
  for (let i = 0, n = 0; i < 800 && n < count(44, 18); i++) {
    const a = R() * TAU, d = 11 + R() * 10, x = Math.cos(a) * d, z = Math.sin(a) * d, sd = waterDist(x, z);
    if (sd < 1.5 || (x > 0 && z > 0 && d < 16)) continue; n++;
    if (n % 3 === 0) starfish(B.K, x, H(x, z), z, rnd(0.25, 0.38), R() < 0.5 ? 0xf07a4a : 0xe85a6a);
    else shell(B.K, x, H(x, z), z, rnd(0.14, 0.24), [0xfff0e0, 0xf8c8b8, 0xe8c8a0][n % 3]);
  }

  // ---- undergrowth
  const clumps = [];
  for (let i = 0; i < 4000 && clumps.length < count(150, 70); i++) {
    const a = R() * TAU, d = 19 + R() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d, [f, s] = toView(x, z), sd = shore(f, s);
    if (sd < 2.5 || !occ.free(x, z, 0.6) || !clear(x, z, 5)) continue;
    const g = grove(f, s, x, z, Math.hypot(x, z), sd), q = R(), y = H(x, z);
    if (g > 0.5) {
      if (q < 0.3 && occ.free(x, z, 1.2)) { occ.take(x, z, 1.2); if (d < 40 && q < 0.12) flowering(L, R, x, y, z, rnd(0.9, 1.2), 3, [0xff5a7a, 0xffa040, 0xfff0f0][(R() * 3) | 0], 7); else scrub(d < 50 ? L : Lf, R, x, y, z, rnd(0.9, 1.5), 3, { kind: TROPIC, lod: 1, pal2: 1 }); }
      else if (q < 0.6) { occ.take(x, z, 0.8); clumps.push({ k: q < 0.45 ? 'banana' : 'rosette', x, y, z, s: rnd(0.9, 1.4) }); }
      else if (q > 0.9 && d < 40) items.push({ kind: 'flowers', x, y, z, s: 1.2, r: R() * 6, tint: q > 0.95 ? 2 : 0 });
    } else if (q < 0.35 && sd > 3) clumps.push({ k: 'tussock', x, y, z, s: rnd(0.6, 1.0) });
  }
  const plants = cover(clumps, (G, c) => {
    if (c.k === 'banana') banana(G, R, c.x, c.y, c.z, c.s, 3, 6);
    else if (c.k === 'rosette') rosette(G, R, c.x, c.y, c.z, c.s, 1, 6);
    else tussock(G, R, c.x, c.y, c.z, c.s, { c0: 0x6a8a48, c1: 0xb8c878, head: 0xf0e8c8, heads: 2 });
  }, (g) => mesh(g, leaf, { cast: false, name: 'undergrowth' }));

  // ---- boats
  const boats = fleet(WY);
  { const [x, z] = at(170, 10); boats.cruise(x, z, 30, 30, 2.2, 2.0, (k, w) => sailboat(k, w, 0xe85a44, 0x2c5c9a), 1.5); }
  { const [x, z] = at(-160, -40); boats.cruise(x, z, 30, 30, -2.0, 1.0, (k, w) => sailboat(k, w, 0xf0b030, 0x2a8a8a), 1.5); }
  { const [x, z] = at(60, 30); boats.moor(x, z, faceIn(x, z) + 1.1, (k, w) => sailboat(k, w, 0x2aa8c8, 0xc84a3a), { s: 1.2, amp: 0.08 }); }
  { const [x, z] = at(4, -35); boats.moor(x, z, 0.8, (k) => rowboat(k, 0xe8603a), { s: 1.2, amp: 0.06 }); }
  { const [x, z] = at(-62, -36); boats.moor(x, z, 2.0, (k) => trawler(k), { s: 1.4, amp: 0.08 }); }
  for (const [f, s] of [[-2, 36], [-38, -22]]) { const [x, z] = at(f, s); boats.moor(x, z, 0, (k) => buoy(k), { s: 1.3, amp: 0.1 }); }

  // ---- islands on the horizon
  const polar = (ang, d) => { const a = VIEW + ang; return { x: Math.cos(a) * d, z: Math.sin(a) * d }; };
  partClouds(sky.sky, ax, az, 0.1, 0.15);
  const forms = landforms(S, [
    { ...polar(-0.38, 1500), y: -8, H: 230, kind: 'island', w: 2.6, flat: 0.04, haze: 0.38, seed: 0.3, mist: 0.3 },
    { ...polar(0.5, 1600), y: -8, H: 280, kind: 'volcano', w: 2.3, flat: 0.07, haze: 0.4, seed: 0.65, mist: 0.35 },
    { ...polar(0.12, 1900), y: -8, H: 110, kind: 'island', w: 3, flat: 0.05, haze: 0.55, seed: 0.8, mist: 0.4 },
    { ...polar(1.5, 1500), y: -8, H: 180, kind: 'island', w: 2.6, haze: 0.42, seed: 0.45 },
    { ...polar(2.6, 1600), y: -8, H: 240, kind: 'volcano', w: 2.4, flat: 0.08, haze: 0.42, seed: 0.22 },
    { ...polar(-2.4, 1500), y: -8, H: 170, kind: 'island', w: 2.8, haze: 0.42, seed: 0.55 },
    { ...polar(-1.4, 1700), y: -8, H: 150, kind: 'island', w: 3, haze: 0.48, seed: 0.9 },
  ], { hi: [0.62, 0.56, 0.52], lo: [0.2, 0.26, 0.44], ghi: [0.2, 0.42, 0.2], glo: [0.06, 0.17, 0.24] }, SUN);

  const stoneMat = stoneMaterial({ turf: [0x3e7e3a, 0x8cbc48], band: 0xd0a888, strata: 0.8, water: WY });
  const farRock = mesh(Kf.build(), stoneMat, { cast: false, receive: false, name: 'far-stacks' }); farRock.userData.noReflect = true;
  const fish = []; for (const [f, s] of [[30, 8], [36, -6], [44, 12], [28, 18], [52, 0], [8, 36], [-10, 36], [40, -14]]) fish.push(at(f, s));

  A.water = water; A.waterDist = waterDist; A.vfxLook = { body: 0.5 };
  return assemble(A, {
    sky, F, terrain, dust: meta.dust,
    parts: [grass, water, createNature(items, { F, arena: true }), plants, boats.done(), createAmbient(F, { arena: true, mood: 'coast' }), leapers(fish.slice(0, count(8, 4)), WY, water, { size: 0.7 })],
    objects: [mesh(W.build(), bark, { name: 'palms' }), mesh(L.build(), leaf, { name: 'palm-fronds' }),
      mesh(Wf.build(), bark, { cast: false, receive: false, name: 'far-palms' }), mesh(Lf.build(), leaf, { cast: false, receive: false, name: 'far-fronds' }),
      mesh(K.build(), stoneMat, { cast: false, name: 'stacks' }), farRock, ...B.build(), foam.build(), forms, spray(splashes),
      soarers([[ax, 22, az, 22, 6], [...at3(64, 12, -6).toArray(), 10, 4]], { size: 1.2, glide: 0.6 })],
    focus: V(ax, 8, az),
    intro: INTRO,
    floorAt: (x, z) => Math.max(WY, H(x, z)),
  });
}
