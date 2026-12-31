import { mul } from '../../../../../hd/town/kit.js';
import { T1 } from '../../layout/tower.js';
import { Tower } from './core.js';
import { TFX } from './mat.js';
import { buildShell, planExits, buildExits, lancet, nook, castMoon, sconce, BAYS } from './shell.js';
import { graveRow } from './rows.js';
import { HP, TAU, WARM, GOLD, BLOOMS, candle, candles, bouquet, censer, offering, toro, andon, candelabra, burner, vase, petals, drape, runner, pew, roundel, crescent, stone, miniBall } from './props.js';
import { count } from './fx.js';

// First floor: a hushed, candle-warm mourners' lobby opening onto tidy rows of tended graves.

const MOON = 0x9aa8ff;
const HALL = { H: 6.5, wall: 0x8e86a8, trim: 0xb4acc8, dado: 0x6e6688, glass: 0x8a9cff, moon: MOON, cloth: 0x5a3e86, band: 0xc8a060, flame: WARM };
const LOBBY = { ...HALL, H: 6, wall: 0xa89cb8, tex: 'plaster', dado: 0x5a3e4a, dadoTex: 'planks', trim: 0xc4b8cc, cloth: 0x6a3a6a, band2: GOLD };

export function buildTower1(ctx) {
  const C = new Tower(ctx, T1, {
    seed: 11, key: 0.62, flame: WARM, wisp: 0xa8b0ff, mist: 0x9a90d0, grime: 0.18, follow: [0.1, 0.09, 0.15],
    floor: { a: 0x7c7894, b: 0x726e8a, c: 0x88809c, path: 0x948ea8, moss: 0x5a6a70, inlay: 0x9a92ae, scale: 1.5, cracks: 0.1, polish: 0.1 },
  });
  const [ax, az] = T1.altar, [lx0, lz0, lx1, lz1] = T1.lobby, [hx0, hz0, hx1, hz1] = T1.hall;
  const feats = planExits(C, { stone: 0xa8a0bc, col: 0xb8a8ff, carpet: 0x5a3a80, kind: (p) => (p.stairs ? 'up' : 'down') });

  feats.push(nook(C, lx0, 15, 1, 0, 6, 1.6, (C2, K, w, H, S) => { BAYS.window(C2, K, w, H, { ...S, sill: 2.2 }); }));
  feats.push(nook(C, lx1, 15, -1, 0, 6, 1.6, (C2, K, w, H, S) => BAYS.tablets(C2, K, w, H, S)));
  feats.push(nook(C, ax, hz0, 0, 1, 7, 1.5, altarBack));
  feats.push({ at: [0, hz0], w: 7, build: roseWindow });

  buildShell(C, (x, z, b) => {
    if (z > hz1 + 0.5) return { ...LOBBY, fill: b.len < 3 ? null : ['sconce', 'banner', 'window'] };
    if (b.len < 3) return { ...HALL, fill: null };
    return { ...HALL, fill: b.nz > 0 ? ['window', 'niches', 'window', 'banner'] : ['window', 'sconce', 'niches', 'banner', 'window'] };
  }, feats);
  buildExits(C);

  lobby(C);
  altar(C, ax, az);

  // the lower graves
  const st = { kinds: ['pillar', 'pillar', 'slab', 'gorinto', 'roofed', 'jizo', 'slab'], cols: [0xb8b4c8, 0xa4a0b8, 0xc4bcc4, 0x9c9cb4], kerb: 0xa09ab4, bed: 0x77708a, tilt: 0.02, care: 0.85, candle: 0.6, incense: 0.18, sotoba: 0.3, moss: 0.15, every: 4, phase: 0, petals: [0xfff0f4, 0xffe8a0, 0xe0d0ff] };
  C.graves.forEach((g, i) => graveRow(C, g, { ...st, phase: i % 3, lamp: i % 2 ? 'candelabra' : 'toro' }));

  // central aisle
  C.paths.push({ pts: [[0, 8], [0, -20], [T1.stairs[0], -20]], w: 3.5 });
  C.inlays.push((g) => { g.fillRect(-2.2, hz0 + 2, 4.4, hz1 - hz0 - 2); g.beginPath(); g.arc(0, -5, 4.2, 0, TAU); g.fill(); });
  C.use(C.F, (K) => {
    K.mat(0x6a6088, 'stone'); K.lathe(0, 0.012, -5, [[4.3, 0], [4.0, 0]], 48);
    K.mat(GOLD, 'plain', TFX.gloss); K.lathe(0, 0.014, -5, [[3.7, 0], [3.6, 0]], 48);
    for (const s of [-1, 1]) for (const [a, b] of [[hz0 + 2, -9.2], [-0.8, hz1]]) K.face([[s * 2.2 - 0.06, 0.012, a], [s * 2.2 + 0.06, 0.012, a], [s * 2.2 + 0.06, 0.012, b], [s * 2.2 - 0.06, 0.012, b]], [0, 1, 0]);
  });
  // lanterns flanking the entrance to the hall and the corners
  for (const [x, z] of [[-5.5, hz1 - 0.7], [5.5, hz1 - 0.7], [hx0 + 0.8, hz1 - 0.8], [hx1 - 0.8, hz1 - 0.8], [hx1 - 0.8, hz0 + 0.8], [-5, hz0 + 0.8], [5, hz0 + 0.8]]) {
    C.at(x, 0, z, 0, () => toro(C, 1.0, { stone: 0xb0aac4, power: 1.6, reach: 7 })); C.A.circ(x, z, 0.45);
  }
  C.lightAt(0, 4, -5, 0x9088e0, 0.5, 12);

  // a little mist and the first few wisps
  for (let i = 0, n = count(16); i < n; i++) C.mist(C.r(hx0 + 3, hx1 - 3), C.r(0.3, 0.6), C.r(hz0 + 3, hz1 - 4), C.r(3, 5), undefined, 0.22);
  for (const [x, z] of [[-11, -13], [11, -5], [-14, -5], [4, -13]]) C.wisp(x, 1.8, z, undefined, { rx: 3.5, rz: 1.5 });
  C.motes(0, 2.5, -9, 18, 1.5, 13, 70, 0xc8c0ff, { k: 1.6 });
  C.finish();
}

function lobby(C) {
  const [x0, z0, x1, z1] = T1.lobby;
  C.inlays.push((g) => g.fillRect(x0 + 1.2, z0 + 1.2, x1 - x0 - 2.4, z1 - z0 - 2.4));
  C.use(C.F, (K) => {
    // stops short of the stairwell down to 1F
    C.at(0, 0, (z0 + z1) / 2 - 1.7, 0, () => runner(K, 3.2, z1 - z0 + 0.6, 0x5e3a86));
    K.mat(0x6a6088, 'stone');
    const b = 1.2, t = 0.25, y = 0.008;
    for (const [a, c, d, e] of [[x0 + b, z0 + b, x1 - b, z0 + b + t], [x0 + b, z1 - b - t, -2.3, z1 - b], [2.3, z1 - b - t, x1 - b, z1 - b], [x0 + b, z0 + b, x0 + b + t, z1 - b], [x1 - b - t, z0 + b, x1 - b, z1 - b]]) K.face([[a, y, c], [d, y, c], [d, y, e], [a, y, e]], [0, 1, 0]);
  });
  // west nook: a pew under the window between vases
  C.at(x0 - 0.8, 0, 15, HP, (K) => { pew(K, 3.2); for (const s of [-1, 1]) C.at(s * 2.3, 0, 0, 0, () => vase(C, 1.3, BLOOMS[s > 0 ? 0 : 2])); });
  // east nook: offering table before the memorial tablets
  C.at(x1 + 0.8, 0, 15, -HP, (K) => {
    K.mat(0x5a3a44, 'wood'); K.box(0, 0.85, 0, 4.6, 0.1, 0.9, { b: 0.03 });
    for (const s of [-1, 1]) K.box(s * 2.1, 0.42, 0, 0.12, 0.84, 0.8, { b: 0.02 });
    K.mat(0xe8e0f0, 'cloth'); K.box(0, 0.91, 0, 1.6, 0.03, 0.95, { b: 0 }); K.box(0, 0.6, 0.47, 1.6, 0.6, 0.02, { b: 0 });
    censer(C, 0, 0.92, 0, 1.3, { n: 10, rise: 2.4, s: 0.22 });
    for (const s of [-1, 1]) { candles(C, s * 1.2, 0.9, 0, 3); bouquet(C, s * 1.9, 0.9, 0, 1.8, BLOOMS[1]); offering(C, s * 0.6, 0.92, 0.15); }
    C.light(0, 1.8, 1, WARM, 1.8, 7);
  });
  // gate into the hall
  for (const s of [-1, 1]) {
    C.at(s * 3.7, 0, z0 + 0.6, 0, () => andon(C, 1.4, 0xffb868, { power: 1.8, reach: 7 })); C.A.circ(s * 3.7, z0 + 0.6, 0.4);
    C.at(s * 8.9, 0, z0 + 0.9, 0, () => vase(C, 1.6, BLOOMS[0], { col: 0xe8e4f0 })); C.A.circ(s * 8.9, z0 + 0.9, 0.45);
    C.at(s * 6.2, 0, z1 - 0.6, 0, () => candelabra(C, 1.5, { metal: 0x8a6a48, power: 1.2 })); C.A.circ(s * 6.2, z1 - 0.6, 0.4);
    C.at(s * 3.2, 0, z1 - 0.6, 0, () => andon(C, 1.2, 0xffb868, { power: 1.2 })); C.A.circ(s * 3.2, z1 - 0.6, 0.35);
  }
  // keeper's lectern with the visitors' book
  const [kx, kz] = T1.spots.keeper;
  C.at(kx - 1.6, 0, kz - 1.2, 0.6, (K) => {
    K.mat(0x5a3a44, 'wood'); K.box(0, 0.05, 0, 0.7, 0.1, 0.6); K.box(0, 0.55, 0, 0.18, 1.0, 0.18);
    K.push(0, 1.1, 0, 0, 0.35); K.box(0, 0, 0, 0.8, 0.06, 0.6);
    K.mat(0x6a3a6a, 'cloth'); K.box(0, 0.05, 0, 0.66, 0.04, 0.46, { b: 0 });
    K.mat(0xf4ecd8, 'plain', TFX.flat); for (const s of [-1, 1]) K.rbox(s * 0.15, 0.09, 0, 0.29, 0.03, 0.4, 0, 0, s * -0.08, { b: 0 });
    K.pop();
  });
  C.A.circ(kx - 1.6, kz - 1.2, 0.4);
  // pews facing the aisle, and an incense burner in the quiet corner
  for (const s of [-1, 1]) for (const z of [17.5]) { C.at(s * 5.2, 0, z, Math.PI, (K) => pew(K, 3.0)); C.A.rect(s * 5.2, z, 1.55, 0.35); }
  C.at(8.6, 0, 19.6, 0, () => burner(C, 0.85)); C.A.circ(8.6, 19.6, 0.65);
  C.at(-8.6, 0, 19.6, 0, (K) => { stone(K, 0xb0a8c4); K.cyl(0, 0, 0, 0.5, 0.45, 0.7, 8); C.at(0, 0.7, 0, 0, () => vase(C, 1.3, BLOOMS[3])); }); C.A.circ(-8.6, 19.6, 0.5);
  petals(C, 0, 12, 3, 30);
  C.lightAt(0, 4.5, 15, 0xffc8a0, 0.45, 12);
  C.motes(0, 2.5, 15, 8, 1.5, 5, 30, 0xffd8a0, { k: 1.4 });
}

export function roseWindow(C, K, w, H, S) {
  const y = 3.9, r = 1.9;
  K.mat(mul(S.wall, 0.55), 'stone'); K.push(0, y, 0, 0, HP); K.cyl(0, 0, 0, r + 0.5, r + 0.5, 0.05, 32, { b: 0 }); K.pop();
  K.mat(S.glass, 'plain', TFX.moon);
  const c = K.rawUV(K.v(0, y, 0.07, 0, 0, 1), 0.5, 0.5), ids = [];
  for (let i = 0; i <= 32; i++) { const a = (i / 32) * TAU; ids.push(K.rawUV(K.v(Math.cos(a) * r, y + Math.sin(a) * r, 0.07, 0, 0, 1), 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5)); }
  for (let i = 0; i < 32; i++) K.otri(c, ids[i], ids[i + 1]);
  K.mat(S.trim, 'stone'); K.torus(0, y, 0.15, r + 0.1, 0.2, 32, 6);
  K.mat(0x2e2a40); K.torus(0, y, 0.12, 0.6, 0.07, 16, 4);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.beam([Math.cos(a) * 0.6, y + Math.sin(a) * 0.6, 0.12], [Math.cos(a) * r, y + Math.sin(a) * r, 0.12], 0.07, 0.07, { b: 0, up: [0, 0, 1] }); }
  C.halo(0, y, 0.6, 4, MOON, 0.3);
  castMoon(C, 3.2, 2.3, 3.2, MOON, { run: 1.5, skew: 0, k: 1.5, shaft: 0.2, motes: 24 });
  for (const s of [-1, 1]) sconce(C, s * 2.9, 2.4);
}

export function altarBack(C, K, w, H, S) {
  // tall memorial stele flanked by drapes
  const pts = lancet(3.2, 5.6).map(([a, b]) => [a, b + 0.4]);
  K.mat(0x3a3050, 'stone'); K.extrude(pts, 0, 0.2, { b: 0.05, back: false });
  K.mat(GOLD, 'plain', TFX.gloss); K.tube(pts.slice(1).concat([pts[0]]).map(([a, b]) => [a, b, 0.22]), 0.06, 5);
  K.mat(0xffd890, 'plain', TFX.soft); K.torus(0, 3.9, 0.24, 0.95, 0.05, 32, 4);
  crescent(K, -0.05, 3.9, 0.22, 0.68, 0xf0d8a0, TFX.soft);
  K.mat(GOLD, 'plain', TFX.flat);
  for (let i = -3; i <= 3; i++) { const h = 0.5 + ((i * 7 + 21) % 3) * 0.15; K.face([[i * 0.3 - 0.03, 2.8 - h, 0.215], [i * 0.3 + 0.03, 2.8 - h, 0.215], [i * 0.3 + 0.03, 2.8, 0.215], [i * 0.3 - 0.03, 2.8, 0.215]], [0, 0, 1]); }
  for (const s of [-1, 1]) { K.push(s * 2.5, H - 0.6, 0.4); drape(K, 1.5, H - 1.2, 0x4a3078, { amp: 0.1, sway: 0.03, band: GOLD }); K.pop(); }
  C.halo(0, 3.9, 0.8, 2.6, 0xffd890, 0.25);
}

function altar(C, x, z) {
  // the table stands just behind the anchor so the inspection spot stays open
  const front = z + 0.55;
  C.at(x, 0, front, 0, (K) => {
    stone(K, 0x9a92b0, 0.02); K.box(0, 0.1, -1.9, 6.2, 0.2, 3.8, { b: 0.04, ao: 0.2 });
    stone(K, 0xb0a8c4, 0.02); K.box(0, 0.3, -2.2, 5.2, 0.2, 3.2, { b: 0.04 });
    stone(K, 0xc4bcd4, 0.02); K.box(0, 0.85, -1.3, 3.6, 0.9, 1.1, { b: 0.05, ao: 0.25 });
    K.box(0, 1.35, -1.3, 3.9, 0.14, 1.3, { b: 0.04 });
    K.mat(0x5e3a86, 'cloth'); K.box(0, 1.43, -1.3, 1.5, 0.03, 1.34, { b: 0 }); K.box(0, 1.0, -0.64, 1.5, 0.86, 0.03, { b: 0 });
    K.mat(GOLD, 'cloth'); K.box(0, 0.65, -0.62, 1.5, 0.08, 0.02, { b: 0 });
    roundel(K, 0, 1.02, -0.62, 0.2, GOLD);
    // tiers of candles behind the table
    for (let i = 0; i < 3; i++) {
      const y = 1.6 + i * 0.35, zz = -2.2 - i * 0.4;
      stone(K, 0xa8a0bc, 0.03); K.box(0, (y + 0.4) / 2, zz, 4.2 - i * 0.6, y - 0.4, 0.4, { b: 0.03 });
      for (let k = -4 + i; k <= 4 - i; k++) if (Math.abs(k) > 0 || i < 2) candle(C, k * 0.42, y, zz, 0.15 + ((k * 5 + i * 3 + 40) % 4) * 0.06, 0.05);
    }
    C.halo(0, 2.2, -2.4, 3.2, WARM, 0.3, 1);
    censer(C, 0, 1.44, -1.15, 1.4, { col: 0x8a7048, n: 12, rise: 2.8, s: 0.25 });
    for (const s of [-1, 1]) {
      bouquet(C, s * 1.45, 1.42, -1.4, 2.0, BLOOMS[0], { vase: 0xe8e4f0 });
      candles(C, s * 0.95, 1.42, -1.0, 2, { halo: 0.2 });
      offering(C, s * 0.55, 1.44, -0.9);
      C.at(s * 2.75, 0.2, -0.7, 0, () => candelabra(C, 1.7, { metal: 0x8a6a48, power: 1.6 }));
      C.at(s * 2.2, 0.4, -2.6, 0, () => vase(C, 1.2, BLOOMS[2]));
    }
    miniBall(K, -0.5, 1.55, -1.6, 0.11, 0.3);
    C.light(0, 2.6, -0.5, 0xffb870, 1.8, 10);
    C.motes(0, 3, -1.5, 2.5, 1.5, 1, 20, 0xffd890, { star: true, s: 0.1 });
  });
  C.A.rect(x, front - 1.4, 3.1, 1.4);
  // kneeling cushion at the spot
  const [gx, gz] = T1.spots.grave;
  C.use(C.F, (K) => { K.mat(0x6a3a86, 'cloth'); K.box(gx, 0.04, gz, 1.3, 0.08, 0.9, { b: 0.04 }); K.mat(GOLD, 'cloth'); K.box(gx, 0.02, gz, 1.45, 0.04, 1.05, { b: 0 }); });
  C.paths.push({ pts: [[0, -20.5], [gx, -20.5]], w: 2.5 });
  petals(C, gx, gz, 2.2, 40);
}
