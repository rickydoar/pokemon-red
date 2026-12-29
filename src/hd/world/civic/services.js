import { FX, mix, chamferRect, archPts } from '../../town/kit.js';
import { PAL, FLOWERS, wall, hole, glass, windowUnit, archWindow, gableRoof, gableFill, coneRoof, lantern, wallLantern, chimney } from '../../town/parts.js';
import { barrel, crate, bench, woodpile } from '../../town/props.js';
import { CFX } from './mat.js';
import * as c from './common.js';

const { HP, TAU } = c;
const RED = 0xe2452f, BLUE = 0x2f74d0;

const TOWNS = {
  viridian: { wall: 0xfbefd8, tex: 'plaster', trim: 0xfff8ea, acc: 0x3f8a5a, wood: 0x8c5a38, stone: [0xc2b49e, 0xcdbb9e, 0xb0a89c], cap: 0xdccdb4, flowers: FLOWERS[1], flowers2: FLOWERS[0] },
  pewter: { wall: 0xd9d5cf, tex: 'plaster', trim: 0xe9e5de, acc: 0x6c7280, wood: 0x6e5040, stone: [0x9c9ca0, 0xa8a6a4, 0x918f92, 0xb0aaa2], cap: 0xc9c5be, flowers: [0xff9a3a, 0xffc93a, 0xe8603a], flowers2: [0xffc93a, 0xfff0d0] },
  cerulean: { wall: 0xfbfaf6, tex: 'plaster', trim: 0xffffff, acc: 0x2f86d8, wood: 0x3a7cc8, stone: [0xdfe3e6, 0xd2d8de, 0xe8e6e0], cap: 0xf2f2ee, flowers: [0xff8ab0, 0xffc0d8, 0xffffff], flowers2: [0x6aa8ff, 0xffffff, 0xff9ac0] },
};

/** Blue-and-white glazed tile frieze. */
export function tileBand(K, x0, x1, y, h = 0.3, col = 0x2f7fd0, z = 0.03) {
  K.mat(0xf6f8fa, 'plain', CFX.enamel); K.box((x0 + x1) / 2, y, z, x1 - x0, h, 0.06, { b: 0, skip: 'z' });
  K.mat(col, 'plain', CFX.enamel);
  const n = Math.max(1, Math.round((x1 - x0) / h)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * w, r = h * 0.42; K.face([[x - r, y, z + 0.035], [x, y - r, z + 0.035], [x + r, y, z + 0.035], [x, y + r, z + 0.035]], [0, 0, 1]); }
  for (const s of [-1, 1]) K.box((x0 + x1) / 2, y + s * h / 2, z + 0.01, x1 - x0, 0.05, 0.08, { b: 0, skip: 'z' });
}

/** Wall and windows in the manner of each town. */
function shell(K, town, T, w, y0, y1, holes, wins, o = {}) {
  if (town === 'pewter') {
    const split = o.split ?? 3.4;
    c.ashlarWall(K, -w, w, y0, split, { col: 0xa09ea0, cols: T.stone, holes, row: 0.48, margin: 0.12 });
    K.mat(T.wall, 'plaster'); wall(K, -w, w, split, y1, holes.filter((h) => h.y1 > split));
    K.mat(T.cap, 'stone'); K.box(0, split, 0.08, w * 2 + 0.3, 0.24, 0.26, { skip: 'z' });
  } else { K.mat(T.wall, T.tex); wall(K, -w, w, 0, y1, holes); }
  wins.forEach((h, i) => {
    const lit = (i + (o.seed || 0)) % 2 === 0, fl = o.flowers && (i === 0 || o.all) ? (i % 2 ? T.flowers2 : T.flowers) : null;
    if (town === 'pewter') {
      windowUnit(K, h.x, h.y, h.w, h.h, { trim: 0x5a6070, head: T.cap, sill: T.cap, reveal: T.cap, lit, flowers: fl, boxCol: 0x7a7c84, cols: 2, rows: 3 });
      K.mat(T.cap, 'stone'); K.extrude([[h.x - 0.12, h.y1], [h.x + 0.12, h.y1], [h.x + 0.17, h.y1 + 0.34], [h.x - 0.17, h.y1 + 0.34]], 0, 0.22, { back: false });
    } else if (town === 'cerulean') archWindow(K, h.x, h.y0, h.w, h.h, { recess: true, trim: T.acc, wall: T.wall, key: T.acc, sill: 0xffffff, lit, flowers: fl, boxCol: 0xffffff });
    else windowUnit(K, h.x, h.y, h.w, h.h, { trim: T.trim, shutter: o.noShutter ? null : T.acc, sw: 0.4, louver: true, lit, flowers: fl, curtain: 0xf6d8c0, boxCol: T.acc });
  });
  if (town === 'viridian') c.timberFrame(K, w, y0, y1, T.wood, o.posts || [], o.gap || 0);
  if (town === 'cerulean') {
    const spans = o.gap ? [[-w, -o.gap - 0.1], [o.gap + 0.1, w]] : [[-w, w]];
    for (const [a, b] of spans) tileBand(K, a, b, y0 + 0.32, 0.32);
    K.mat(T.acc, 'plain', CFX.enamel); K.box(0, y1 - 0.2, 0.05, w * 2 + 0.1, 0.16, 0.12, { skip: 'z' });
  }
}
function dress(K, town, T, hw, hd, y0, y1, gap) {
  c.plinth(K, hw, hd, y0, { gap, col: T.stone[0], cols: T.stone, cap: T.cap, dressed: town !== 'viridian', row: town === 'pewter' ? 0.4 : 0.3 });
  if (town === 'viridian') c.posts(K, hw, hd, y0, y1, T.wood);
  if (town === 'pewter') c.quoins(K, hw, hd, y0 + 0.1, y1, T.cap, 1.05);
  if (town === 'cerulean') for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    K.mat(0xffffff, 'plaster'); K.cyl(sx * hw, y0, sz * hd, 0.26, 0.24, y1 - y0, 12, { k0: 0.85 });
    K.mat(T.acc, 'plain', CFX.enamel); for (const y of [y0 + 0.1, y1 - 0.5]) K.cyl(sx * hw, y, sz * hd, 0.31, 0.31, 0.2, 12);
  }
}

// ================================================================ Pokémon Center
export function center(C, b, town) {
  const { K } = C, T = TOWNS[town] || TOWNS.viridian, hw = b.w / 2, hd = b.d / 2, F0 = 0.6, H = 4.3;
  if (!TOWNS[town]) town = 'viridian';
  dress(K, town, T, hw, hd, F0, H, 1.45);
  const wy = town === 'cerulean' ? 2.45 : 2.3, wh = town === 'cerulean' ? 2.0 : 1.6, ww = 1.3;
  c.facade(K, 0, hw, hd, (w) => {
    const D = hole(0, 0.1 + 1.5, 2.4, 3.0), ws = [hole(-3.35, wy, ww, wh), hole(3.35, wy, ww, wh)];
    shell(K, town, T, w, F0, H, [D, ...ws], ws, { gap: 1.45, flowers: true, all: true, noShutter: true });
    c.glassDoor(K, D, { acc: RED, casing: town === 'pewter' ? T.cap : 0xffffff });
  });
  c.facade(K, 2, hw, hd, (w) => { const ws = [-2.6, 2.6].map((x) => hole(x, wy, ww, wh)); shell(K, town, T, w, F0, H, ws, ws, { posts: [0], seed: 1 }); });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, (w) => { const ws = [-1.9, 1.9].map((x) => hole(x, wy, 1.2, wh)); shell(K, town, T, w, F0, H, ws, ws, { posts: [0], seed: i, flowers: true }); });

  // broad sweeping roof
  const roof = { col: RED, alt: 0xf06a40, trim: town === 'viridian' ? T.wood : 0xffffff, ridge: town === 'pewter' ? 0x8a8c94 : 0xfff4ea, under: town === 'viridian' ? T.wood : 0xf0e6dc, tw: 0.62, step: 0.46, rr: 0.16 };
  const slate = { ...roof, col: 0xc8402e, alt: 0xa8382c, round: 0.05, flare: 0.05, trim: T.cap, trimTex: 'stone' };
  let R;
  if (town === 'cerulean') R = c.hipRoof(K, hw + 0.6, hd + 0.6, H + 0.15, 1.9, { ...roof, run: 2.4, arch: 0.08, round: 0.1, deck: 0xf4f2ee });
  else if (town === 'pewter') R = c.hipRoof(K, hw + 0.55, hd + 0.55, H + 0.15, 2.3, { ...slate, run: 2.2, deck: 0x8c8c92 });
  else R = c.hipRoof(K, hw + 0.75, hd + 0.75, H + 0.15, 2.5, { ...roof, run: 3.0, round: 0.8, flare: 0.45, deck: 0xfff4ea });
  K.mat(town === 'pewter' ? T.cap : town === 'viridian' ? T.wood : RED, town === 'pewter' ? 'stone' : 'plain', town === 'pewter' ? 0 : CFX.enamel);
  c.cornice(K, hw, hd, H - 0.35, 0.3, 0.35);

  // entrance tower
  const tw = 2.15, tz = hd + 0.5, ty = H + 2.5, td = 2.4;
  const body = town === 'pewter' ? 0xb4b0ac : 0xfff8f0;
  K.mat(body, town === 'pewter' ? 'stone' : 'plaster');
  K.box(0, (3.3 + ty) / 2, tz - td, tw * 2, ty - 3.3, td * 2, { b: 0.05 });
  if (town === 'pewter') for (const i of [1, 3]) { K.push(0, 0, tz - td); c.facade(K, i, tw, td, (w) => c.ashlarWall(K, -w, w, 3.6, ty - 0.3, { col: body, cols: T.stone, row: 0.5, mortar: false })); K.pop(); }
  for (const s of [-1, 1]) {
    const px = s * (tw - 0.35);
    K.mat(town === 'pewter' ? T.cap : town === 'viridian' ? T.wood : 0xffffff, town === 'pewter' ? 'stone' : town === 'viridian' ? 'wood' : 'plaster');
    K.box(px, ty / 2, tz - 0.25, 0.7, ty, 0.66, { b: 0.06, ao: 0.2 });
    K.mat(RED, 'plain', CFX.enamel); K.box(px, 0.35, tz - 0.25, 0.82, 0.7, 0.78, { b: 0.05 });
    K.box(px, 3.25, tz - 0.25, 0.8, 0.2, 0.76, { b: 0.04 });
    C.rect(px, tz - 0.25, 0.4, 0.38);
    K.mat(0xffc070, 'plain', FX.glow); K.ball(px, 2.3, tz + 0.25, 0.14, 0.2, 0.14, 8, 6);
    K.mat(PAL.iron, 'plain', FX.gloss); K.cyl(px, 2.05, tz + 0.25, 0.06, 0.12, 0.1, 8); K.box(px, 2.1, tz + 0.15, 0.08, 0.08, 0.2, { b: 0 });
  }
  // canopy
  K.mat(RED, 'plain', CFX.enamel);
  const can = [[-2.6, hd], [2.6, hd]]; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; can.push([Math.cos(a) * 2.6, tz + 0.25 + Math.sin(a) * 0.85]); }
  c.slab(K, can, 3.36, 3.6, { b: 0.06 });
  K.mat(0xffffff, 'plain', CFX.enamel); c.slab(K, can.map(([x, z]) => [x * 0.97, z - 0.04]), 3.26, 3.38, { b: 0.03 });
  K.mat(0xffe0b0, 'plain', CFX.lamp); for (const x of [-1.2, 0, 1.2]) K.lathe(x, 3.24, tz + 0.5, [[0, 0], [0.18, 0.01]], 10);

  K.push(0, 0, tz + 0.3);
  K.mat(RED, 'plain', CFX.enamel); K.box(0, 4.45, -0.2, 4.3, 0.8, 0.5, { b: 0.05 });
  c.sign(C, 'POKÉMON CENTER', 0, 4.45, 0, 4.5, 0.82, { bg: '#fff8ee', fg: '#d8382a', frame: RED, size: 0.8, d: 0.2 });
  K.pop();
  K.push(0, 0, tz);
  const by = 5.95;
  if (town === 'pewter') {
    c.ashlarWall(K, -tw + 0.7, tw - 0.7, 4.9, ty - 0.3, { col: body, cols: T.stone, row: 0.5, mortar: false });
    K.mat(T.cap, 'stone'); K.extrude(c.polyPts(1.25, 8, Math.PI / 8).map(([x, y]) => [x, y + by + 0.1]), -0.2, 0.25, { b: 0.08, smooth: 0.95 });
    c.ballBadge(K, 0, by + 0.1, 0.25, 0.8, { rim: RED, glow: true });
  } else {
    // arched crown carrying the medallion
    const cr = 1.55, cy0 = 4.95, ch = 2.75;
    K.mat(0xfff8f0, 'plain', CFX.enamel); K.extrude(archPts(cr * 2, ch, cr, 16).map(([x, y]) => [x, y + cy0]), town === 'viridian' ? -3.5 : -1.6, 0.14, { b: 0.06 });
    K.mat(RED, 'plain', CFX.enamel);
    K.sweep([[cr + 0.05, cy0, 0.12], ...archPts(cr * 2 + 0.1, ch + 0.05, cr + 0.05, 16).slice(2).map(([x, y]) => [x, y + cy0, 0.12]), [-cr - 0.05, cy0, 0.12]], chamferRect(0.28, 0.42, 0.06), { up: [0, 0, 1] });
    c.ballBadge(K, 0, by + 0.2, 0.14, 0.82, { rim: 0xffd9c8, glow: true });
  }
  K.pop();
  K.push(0, 0, tz - td);
  if (town === 'pewter') {
    K.mat(T.cap, 'stone'); c.cornice(K, tw, td, ty - 0.3, 0.3, 0.4);
    K.box(0, ty + 0.45, td - 0.1, 3.0, 0.8, 0.5, { b: 0.06 });
    c.hipRoof(K, tw + 0.35, td + 0.35, ty + 0.2, 1.3, slate);
  } else if (town === 'viridian') {
    c.gableZ(K, { hl: td, hd: tw, y: ty, rise: 1.9, over: 0.4, x0: -td + 0.2, x1: td + 0.6, barge1: false, rafters: false, sagY: 0, ...roof, ridge: 0xb83a2c, rr: 0.18 });
    K.push(0, 0, td); K.mat(body, 'plaster'); K.face([[-tw, ty, 0], [tw, ty, 0], [0, ty + 2.0, 0]], [0, 0, 1]); K.pop();
  } else {
    K.mat(RED, 'plain', CFX.enamel); c.cornice(K, tw, td, ty - 0.3, 0.28, 0.4); K.mat(0xf4ece4); K.box(0, ty + 0.1, 0, tw * 2 + 0.3, 0.1, td * 2 + 0.3, { b: 0 });
    for (const s of [-1, 1]) { K.mat(0xffffff, 'plaster'); K.cyl(s * tw, ty, td - 0.2, 0.3, 0.28, 0.6, 10); c.dome(K, s * tw, ty + 0.65, td - 0.2, 0.38, 0.5, { col: T.acc, seg: 12, base: false, point: 0.4 }); }
  }
  K.pop();

  // rooftop crown with the turning ball
  const cz = -1.6, cy = R.top, ball = (S) => c.pokeBall(S, 0, 0, 0, 0.95, { glow: true, both: true });
  if (town === 'cerulean') {
    K.mat(0xffffff, 'plaster'); K.cyl(0, cy, cz, 1.8, 1.8, 1.5, 24, { top: false });
    for (let i = 0; i < 8; i++) { K.push(0, 0, cz, (i / 8) * TAU); K.push(0, 0, 1.78); glass(K, archPts(0.6, 1.0, 0.3, 6).map(([x, y]) => [x, y + cy + 0.3]), 0.04, i % 2 === 0); K.pop(); K.pop(); }
    c.dome(K, 0, cy + 1.55, cz, 1.95, 1.7, { col: RED, ribs: 8, rib: 0xffffff, rw: 0.07 });
    c.spinner(C, 0, cy + 3.15, cz, 0.5, 1.0, ball);
  } else if (town === 'pewter') {
    K.mat(0xa8a6a6, 'masonry'); K.us = 0.25; K.box(0, cy + 0.8, cz, 3.2, 1.7, 2.6, { b: 0.04 });
    K.push(0, 0, cz); c.quoins(K, 1.6, 1.3, cy, cy + 1.6, T.cap, 0.8);
    c.allSides(K, 1.6, 1.3, () => windowUnit(K, 0, cy + 0.9, 1.3, 0.8, { flat: true, trim: T.cap, lit: true, cols: 3, rows: 1 }));
    c.hipRoof(K, 2.0, 1.7, cy + 1.8, 1.1, slate);
    K.pop();
    c.spinner(C, 0, cy + 2.8, cz, 0.5, 1.0, ball, 0.8, T.cap);
  } else {
    K.mat(0xfff8f0, 'plaster'); K.cyl(0, cy - 1.2, cz, 1.7, 1.6, 2.5, 20, { top: false });
    for (let i = 0; i < 10; i++) { K.push(0, 0, cz, (i / 10) * TAU); glass(K, [[-0.32, cy + 0.4], [0.32, cy + 0.4], [0.32, cy + 1.1], [-0.32, cy + 1.1]], 1.66, true); K.pop(); }
    coneRoof(K, 0, cy + 1.35, cz, 2.3, 1.2, { col: RED, alt: 0xf06a40, seg: 20, flare: 0.3, lite: true, tw: 0.55, step: 0.4, round: 0.8, under: 0xfff4ea });
    c.spinner(C, 0, cy + 2.35, cz, 0.6, 1.0, ball);
  }
  for (const s of [-1, 1]) c.flagPole(C, s * (R.tw - 0.1), R.top, -R.td + 0.1, 3.0, 1.6, 0.9, [RED, 0xffffff]);

  c.steps(K, hd, 2.7, T.cap, { mat: RED, flare: 0.6 });
  for (const s of [-1, 1]) {
    c.planter(C, s * 3.65, hd + 0.55, 2.2, 0.7, { col: town === 'viridian' ? T.wood : T.cap, tex: town === 'viridian' ? 'wood' : 'stone', cap: town === 'viridian' ? T.acc : town === 'cerulean' ? T.acc : 0xb8b4ae, flowers: s < 0 ? T.flowers : T.flowers2, leaf: town === 'pewter' ? 0x6a8a3a : undefined });
  }
  if (town === 'viridian') {
    c.facade(K, 3, hw, hd, () => c.ivy(K, 0, 0.4, 3.8, 0.9));
    c.facade(K, 1, hw, hd, () => c.ivy(K, -3.6, 0.4, 3.4, 0.7));
    C.put(hw + 0.9, 0, HP, (P) => { bench(P.K); P.rect(0, 0, 1, 0.35); });
    for (const s of [-1, 1]) { K.mat(T.acc, 'plain', CFX.enamel); K.box(s * 5.4, 0.3, hd + 0.6, 0.7, 0.6, 0.7, { b: 0.05 }); c.topiary(K, s * 5.4, 0.5, hd + 0.6, 1.7); C.circ(s * 5.4, hd + 0.6, 0.4); }
  }
  if (town === 'pewter') {
    C.smoke.push(chimney(K, -3.6, 0.6, H, R.top + 1.4, 1.0, 1.0, { col: 0x9c9ca0, cols: T.stone, cap: T.cap }));
    C.put(-hw - 0.9, 0, -HP, (P) => { bench(P.K, 0x9a7050); P.rect(0, 0, 1, 0.35); });
  }
  if (town === 'cerulean') for (const s of [-1, 1]) c.lamp(C, s * 5.5, hd + 0.8, 2.8, 0x2a5a9a);
  return 8;
}

// ================================================================ Poké Mart
function potion(K, x, y, z, col = 0xa060d8) {
  K.mat(col, 'plain', FX.gloss); K.lathe(x, y, z, [[0.07, 0], [0.08, 0.16], [0.04, 0.22]], 7);
  K.mat(0xf4f4f4, 'plain'); K.cyl(x, y + 0.21, z, 0.035, 0.035, 0.08, 6);
}
function goods(K, h, z, kind) {
  const n = Math.floor(h.w / 0.32);
  for (let r = 0; r < 2; r++) {
    const y = h.y0 + 0.15 + r * 0.62, zz = z + 0.22 + (1 - r) * 0.12;
    K.mat(0xffffff, 'plain', CFX.enamel); K.box(h.x, y - 0.03, zz, h.w - 0.1, 0.06, 0.3, { b: 0 });
    for (let i = 0; i < n; i++) {
      const x = h.x0 + ((i + 0.5) / n) * h.w;
      if ((r + kind) % 2 === 0) c.pokeBall(K, x, y + 0.12, zz, 0.12, { top: i % 3 === 2 ? 0x3a70e0 : 0xe8402f });
      else potion(K, x, y, zz, [0xa060d8, 0xf0a030, 0x50c080, 0xf06080][(i + r) % 4]);
    }
  }
}
function vending(K) {
  K.mat(0xe8eef4, 'plain', CFX.enamel); K.box(0, 1.0, 0, 1.1, 2.0, 0.8, { b: 0.06 });
  K.mat(BLUE, 'plain', CFX.enamel); K.box(0, 1.85, 0.01, 1.14, 0.36, 0.82, { b: 0.05 }); K.box(0, 0.12, 0.01, 1.14, 0.24, 0.82, { b: 0.04 });
  const h = hole(-0.1, 1.2, 0.72, 0.8); c.backdrop(K, h, 0.41, 0xd8f0ff);
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { K.mat([0x50b0f0, 0xf07090, 0xf0c040, 0x60c070][(i + r) % 4], 'plain', FX.gloss); K.cyl(-0.36 + i * 0.17, 0.86 + r * 0.38, 0.44, 0.05, 0.05, 0.24, 6); }
  K.mat(0x303848, 'plain'); K.box(-0.1, 0.48, 0.41, 0.7, 0.22, 0.04, { b: 0 }); K.box(0.4, 1.1, 0.41, 0.14, 0.4, 0.04, { b: 0 });
  K.mat(0x60ff90, 'plain', CFX.lamp); K.box(0.4, 1.2, 0.44, 0.08, 0.08, 0.02, { b: 0 });
}
/** Shopping bag emblem. */
function bagEmblem(K) {
  K.push(0, 0, 0, 0, 0, 0, 1.5);
  K.mat(0xffffff, 'plain', CFX.enamel);
  K.extrude([[-0.62, -0.6], [0.62, -0.6], [0.52, 0.4], [-0.52, 0.4]], -0.25, 0.25, { b: 0.06 });
  K.mat(BLUE, 'plain', CFX.enamel); K.torus(0, 0.4, 0, 0.3, 0.07, 10, 6, Math.PI);
  K.box(0, 0.3, 0, 1.1, 0.16, 0.54, { b: 0.03 });
  for (const s of [0, Math.PI]) { K.push(0, 0, 0, s); c.ballBadge(K, 0, -0.15, 0.25, 0.3, { rim: false, top: BLUE, d: 0.06 }); K.pop(); }
  K.pop();
}

export function mart(C, b, town) {
  const { K } = C, T = TOWNS[town] || TOWNS.viridian, hw = b.w / 2, hd = b.d / 2, F0 = 0.5, H = 4.4;
  if (!TOWNS[town]) town = 'viridian';
  const blue = town === 'pewter' ? 0x3a64a8 : town === 'cerulean' ? 0x2a6ad8 : BLUE;
  dress(K, town, T, hw, hd, F0, H, 1.2);
  c.facade(K, 0, hw, hd, (w) => {
    const D = hole(0, 1.5, 1.9, 2.8), ws = [hole(-2.55, 1.85, 1.7, 1.9), hole(2.55, 1.85, 1.7, 1.9)];
    if (town === 'pewter') c.ashlarWall(K, -w, w, F0, H, { col: 0xa09ea0, cols: T.stone, holes: [D, ...ws], row: 0.48, margin: 0.1 });
    else { K.mat(T.wall, 'plaster'); wall(K, -w, w, 0, H, [D, ...ws]); }
    c.glassDoor(K, D, { acc: blue, transom: 0.45, t: 0.15 });
    ws.forEach((h, i) => c.shopWindow(K, h, { frame: blue, bg: 0xfff0d8, side: 0xe6ecf4, transom: 0.4 }, (q, z) => goods(K, q, z, i)));
    for (const s of [-1, 1]) {
      K.mat(blue, 'plain', CFX.enamel); K.box(s * 2.55, 0.68, 0.12, 1.9, 0.3, 0.16, { skip: 'z' });
      c.awning(C, s * 2.55, 2.2, 3.3, 0.95, 0.5, blue, 0xffffff);
    }
    K.mat(blue, 'plain', CFX.enamel); K.box(0, 3.2, 0.4, 2.5, 0.2, 0.8, { b: 0.06 });
    c.sign(C, 'POKÉ MART', 0, 3.92, 0.08, 5.2, 0.82, { bg: '#2a66c4', fg: '#ffffff', frame: 0xffffff, icon: true, size: 0.8, shadow: 'rgba(10,20,60,0.5)' });
  });
  const wy = 2.3, wh = town === 'cerulean' ? 1.9 : 1.5;
  c.facade(K, 2, hw, hd, (w) => { const ws = [-1.9, 1.9].map((x) => hole(x, wy, 1.2, wh)); shell(K, town, T, w, F0, H, ws, ws, { posts: [0], seed: 1 }); });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, (w) => {
    const ws = [hole(i === 1 ? -1.2 : 1.2, wy, 1.5, wh)];
    shell(K, town, T, w, F0, H, ws, ws, { seed: i, flowers: true });
    K.push(i === 1 ? 1.6 : -1.6, 2.6, 0.08); c.ballBadge(K, 0, 0, 0, 0.55, { top: blue, rim: 0xffffff }); K.pop();
  });

  // mansard roof
  K.mat(town === 'pewter' ? T.cap : 0xffffff, town === 'pewter' ? 'stone' : 'plain', town === 'pewter' ? 0 : CFX.enamel); c.cornice(K, hw, hd, H - 0.05, 0.4, 0.35);
  const roof = { col: blue, alt: mix(blue, 0x6ab0f0, 0.4), trim: 0xffffff, ridge: 0xf4f6fa, under: 0xe8ecf2, tw: 0.6, step: 0.45, rr: 0.13, deck: 0xdfe6ee };
  const R = town === 'cerulean' ? c.hipRoof(K, hw + 0.45, hd + 0.45, H + 0.4, 1.3, { ...roof, run: 1.6, arch: 0.08, flare: 0.1 })
    : town === 'pewter' ? c.hipRoof(K, hw + 0.4, hd + 0.4, H + 0.4, 2.1, { ...roof, run: 1.0, round: 0.05, flare: 0.05, ridge: 0x8a8c94, trim: T.cap, trimTex: 'stone' })
      : c.hipRoof(K, hw + 0.6, hd + 0.6, H + 0.4, 1.9, { ...roof, run: 1.8, round: 0.8, flare: 0.35 });
  // eyebrow dormers in the mansard
  if (town !== 'cerulean') for (const x of [-1.8, 1.8]) {
    K.push(x, H + 0.55, hd + 0.15);
    K.mat(0xffffff, 'plain', CFX.enamel); K.extrude(archPts(1.3, 1.15, 0.65, 10), -1.2, 0, { b: 0.05 });
    glass(K, archPts(0.9, 0.85, 0.45, 8).map(([a, q]) => [a, q + 0.12]), 0.02, x < 0);
    K.mat(blue, 'plain', CFX.enamel); K.box(0, 0.55, 0.05, 0.06, 0.85, 0.05, { b: 0 });
    K.pop();
  }
  // rooftop sign frame and turning bag
  K.mat(0xffffff, 'plain', CFX.enamel); K.box(0, R.top + 0.35, 0.4, 2.2, 0.6, 1.6, { b: 0.08 });
  K.mat(blue, 'plain', CFX.enamel); K.box(0, R.top + 0.7, 0.4, 2.4, 0.16, 1.8, { b: 0.05 });
  c.spinner(C, 0, R.top + 0.75, 0.4, 0.5, 1.0, bagEmblem, 0.9);
  for (const s of [-1, 1]) c.flagPole(C, s * (R.tw - 0.2), R.top, R.td - 0.2, 2.2, 1.3, 0.6, [blue, 0xffffff], { pennant: true });
  if (town === 'cerulean') {
    c.balustrade(K, [-R.tw, R.top + 0.1, R.td], [R.tw, R.top + 0.1, R.td], 0.6, 0xffffff);
    for (const s of [-1, 1]) {
      c.balustrade(K, [s * R.tw, R.top + 0.1, R.td], [s * R.tw, R.top + 0.1, -R.td], 0.6, 0xffffff);
      K.mat(0xffffff, 'plaster'); K.cyl(s * (hw - 0.1), H + 0.2, hd - 0.1, 0.55, 0.5, 1.3, 14);
      c.dome(K, s * (hw - 0.1), H + 1.6, hd - 0.1, 0.62, 0.8, { col: blue, seg: 14, point: 0.4, base: 0xffffff });
      K.mat(PAL.brass, 'plain', FX.gloss); K.ball(s * (hw - 0.1), H + 2.5, hd - 0.1, 0.1, 0.14, 0.1, 8, 5);
    }
  }
  if (town === 'pewter') for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    K.mat(T.cap, 'stone'); K.box(sx * hw, H + 0.9, sz * hd, 0.8, 1.4, 0.8, { b: 0.06 });
    K.mat(0x7a7e88, 'stone'); K.lathe(sx * hw, H + 1.6, sz * hd, [[0.62, 0], [0, 0.9]], 4, { a0: Math.PI / 4 });
  }
  if (town === 'viridian') for (const s of [-1, 1]) { K.mat(T.wood, 'wood'); K.box(s * 1.22, 1.6, hd + 0.12, 0.2, 3.2, 0.24); }

  c.steps(K, hd, 2.3, T.cap, { mat: blue });
  C.put(hw + 0.65, -1.6, HP, (P) => { vending(P.K); P.rect(0, 0, 0.6, 0.45); });
  C.put(-hw - 0.7, -1.4, 0.2, (P) => { crate(P.K, 0.9); P.K.push(0.1, 0.9, 0, 0.5); crate(P.K, 0.65); P.K.pop(); P.circ(0, 0, 0.55); });
  C.put(-hw - 0.65, -0.3, 0, (P) => { barrel(P.K, 0.9); P.circ(0, 0, 0.35); });
  for (const s of [-1, 1]) {
    if (town === 'viridian') { c.planter(C, s * 2.6, hd + 0.5, 1.9, 0.55, { col: T.wood, tex: 'wood', cap: T.acc, h: 0.35, flowers: s < 0 ? T.flowers : T.flowers2 }); }
    else if (town === 'pewter') c.planter(C, s * 2.6, hd + 0.5, 1.9, 0.55, { col: 0x9c9ca0, cap: T.cap, h: 0.35, flowers: T.flowers });
    else { c.urn(K, s * 3.9, 0, hd + 0.7, 1.2, 0xffffff, T.flowers); C.circ(s * 3.9, hd + 0.7, 0.4); }
  }
  if (town === 'viridian') c.facade(K, 3, hw, hd, () => c.ivy(K, 2.6, 0.4, 3.8, 0.8));
  return 7;
}

// ================================================================ Mt. Moon lodge
export function lodge(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 1.1, H = 3.9;
  const log = 0xb07a4a, dark = 0x7a4a2e, stones = [0xa89a8c, 0x9a9088, 0xb4a490, 0x8e8a88], cap = 0xc4b8a8;
  const roof = { col: 0xc23e2c, alt: 0xa83428, trim: dark, barge: 0x8a5634, under: 0x9a6a44, round: 0.1, tw: 0.6, step: 0.46, rr: 0.22, ridge: 0x7a3028, thick: 0.3 };
  c.plinth(K, hw, hd, F0, { gap: 1.4, col: stones[0], cols: stones, cap, row: 0.38 });
  const win = (h, lit = true) => { K.push(0, 0, 0.12); windowUnit(K, h.x, h.y, h.w, h.h, { trim: 0xf0dcc0, head: dark, sill: dark, reveal: dark, lit, cols: 3, rows: 2 }); K.pop(); K.mat(dark, 'wood'); };
  const D = hole(0, 1.55, 2.2, 2.9);
  c.allSides(K, hw, hd, (w, i) => {
    const ws = i === 0 ? [hole(-3.4, 2.5, 1.5, 1.5), hole(3.4, 2.5, 1.5, 1.5)] : i === 2 ? [hole(-2.4, 2.5, 1.4, 1.5), hole(2.4, 2.5, 1.4, 1.5)] : i === 1 ? [hole(1.8, 2.5, 1.4, 1.5)] : [hole(-1.6, 2.5, 1.4, 1.5), hole(1.6, 2.5, 1.4, 1.5)];
    c.logWall(K, -w, w, F0, H, log, i === 0 ? [D, ...ws] : ws, 0.35);
    if (i === 0) { K.mat(dark, 'wood'); wall(K, -1.4, 1.4, 0, F0, [D]); c.glassDoor(K, D, { frame: 0x8a5634, casing: dark, acc: RED, t: 0.24 }); }
    ws.forEach((h, k) => win(h, (i + k) % 3 !== 2));
  });
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 3.6, over: 0.9, gover: 0.8, flare: 0.25, lite: true, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => {
    K.mat(0xc89464, 'boards'); gableFill(K, R, hd, H, hw);
    K.mat(dark, 'wood'); K.box(0, H + 0.1, 0.1, hd * 2 + 0.4, 0.3, 0.3);
    windowUnit(K, 0, H + 1.2, 1.4, 1.2, { flat: true, trim: 0xf0dcc0, head: dark, sill: dark, lit: i === 3 });
  });
  // tall chalet gable over the entrance
  const gw = 2.3, dep = 1.5, gy = H + 0.2;
  K.push(0, 0, hd + dep);
  const R2 = c.gableZ(K, { hl: 3, hd: gw, y: gy, rise: 4.0, over: 0.6, x0: -0.8, x1: dep + hd, barge1: false, flare: 0.15, sagY: 0, rafters: false, ...roof });
  for (const s of [-1, 1]) {
    K.mat(log, 'wood'); K.cyl(s * (gw - 0.2), 0.8, 0, 0.24, 0.22, gy - 0.8, 10, { k0: 0.8 });
    K.mat(stones[0], 'masonry'); K.box(s * (gw - 0.2), 0.4, 0, 0.75, 1.0, 0.75, { b: 0.06 });
    K.mat(cap, 'stone'); K.box(s * (gw - 0.2), 0.92, 0, 0.85, 0.14, 0.85);
    K.mat(dark, 'wood'); K.box(s * (gw - 0.2), gy - 0.15, -dep / 2, 0.3, 0.36, dep + 1.0);
    K.beam([s * (gw - 0.2), gy - 1.3, 0], [s * (gw - 1.0), gy - 0.3, 0], 0.18, 0.18, { up: [0, 0, 1] });
    K.beam([s * (gw - 0.2), gy - 1.2, 0], [s * (gw - 0.2), gy - 0.3, -0.9], 0.18, 0.18);
    K.box(s * gw, gy - 0.1, -dep - 1, 0.3, 0.6, 2.2);
    C.circ(s * (gw - 0.2), hd + dep, 0.42);
    K.push(0, 0, 0.2); wallLantern(K, s * (gw - 0.2), 2.5); K.pop();
  }
  K.mat(dark, 'wood'); K.box(0, gy - 0.15, 0, gw * 2 + 0.6, 0.4, 0.36);
  K.mat(0xb08058, 'planks'); K.box(0, gy, -dep / 2, gw * 2, 0.08, dep, { b: 0 });
  K.mat(0xc89464, 'boards'); gableFill(K, R2, gw, gy, 0);
  K.mat(dark, 'wood'); for (const s of [-1, 1]) c.brace(K, s * 1.9, gy + 0.1, s * 1.0, gy + 1.3, 0.18);
  K.box(0, gy + 3.2, 0.06, 0.2, 1.2, 0.16);
  c.ballBadge(K, 0, gy + 1.55, 0.05, 0.75, { rim: 0xf0dcc0, glow: true });
  c.sign(C, 'POKÉMON CENTER', 0, gy - 0.12, 0.18, 3.9, 0.62, { bg: '#6a3c24', fg: '#ffe9c0', edge: '#e8b060', frame: dark, tex: 'wood', r: 0.05, size: 0.72 });
  // crossed barge horns
  K.mat(0x8a5634, 'wood'); for (const s of [-1, 1]) K.beam([-s * 0.5, gy + 3.4, 0.85], [s * 0.6, gy + 5.1, 0.85], 0.3, 0.12, { up: [0, 0, 1] });
  K.mat(PAL.iron); K.rod([0, gy, -0.8], [0, gy - 0.4, -0.8], 0.02, 0.02, 4); lantern(K, 0, gy - 0.65, -0.8, 1.3);
  K.pop();
  const dst = { wall: 0xc89464, wallTex: 'boards', timber: dark, trim: 0xf0dcc0, roof: roof.col, roof2: roof.alt, barge: roof.barge, round: 0.1 };
  for (const s of [-1, 1]) { K.push(s * 2.4, H + 0.9, -2.7, Math.PI); c.dormer(K, dst, 1.8, 1.5, 2.8, s < 0); K.pop(); }
  // massive fieldstone chimney
  const co = { col: stones[0], cols: stones, cap, row: 0.4 };
  chimney(K, hw + 0.45, -1.4, -0.5, 3.0, 1.3, 2.4, { ...co, bare: true });
  C.smoke.push(chimney(K, hw + 0.35, -1.4, 3.0, R.top + 1.3, 1.2, 1.5, { ...co, pots: false }));
  C.rect(hw + 0.45, -1.4, 0.7, 1.25, 0, 9);
  C.put(-hw - 0.7, -0.2, -HP, (P) => { woodpile(P.K, 2.6); P.rect(0, 0, 1.3, 0.4); });
  C.put(hw + 0.7, 1.6, HP, (P) => { woodpile(P.K, 1.8); P.rect(0, 0, 0.9, 0.4); });
  C.put(-3.9, hd + 0.8, 0, (P) => { bench(P.K, 0xa8703e); P.rect(0, 0, 1, 0.35); });
  C.put(3.6, hd + 0.7, 0, (P) => { barrel(P.K); P.circ(0, 0, 0.38); });
  C.put(4.5, hd + 0.8, 0.3, (P) => { crate(P.K, 0.8); P.circ(0, 0, 0.5); });
  c.steps(K, hd, 3.0, cap, { mat: RED });
  // crossed skis and a pack by the wall
  K.push(-4.75, 0, hd + 0.45, 0, -0.15);
  for (const s of [-1, 1]) { K.mat(s < 0 ? RED : 0xf0b040, 'plain', CFX.enamel); K.rbox(0, 1.2, s * 0.03, 0.14, 2.4, 0.04, 0, 0, s * 0.18, { b: 0.01 }); }
  K.pop();
  // base-camp pennants
  for (const s of [-1, 1]) { c.flagPole(C, s * 5.9, 0, hd + 1.2, 4.6, 1.6, 0.7, [RED, 0xfff0d8], { pennant: true, pole: dark, r: 0.09 }); C.circ(s * 5.9, hd + 1.2, 0.15); }
  c.bunting(C, [-5.9, 4.2, hd + 1.2], [-gw - 0.4, gy - 0.1, hd + dep + 0.7], 0.5, 7, [RED, 0xf0b040, 0xfff0d8]);
  c.bunting(C, [gw + 0.4, gy - 0.1, hd + dep + 0.7], [5.9, 4.2, hd + 1.2], 0.5, 7, [RED, 0xf0b040, 0xfff0d8]);
  return 9;
}
