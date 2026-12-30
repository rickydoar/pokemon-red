import { FX, mix, mul, archPts } from '../../../../../hd/town/kit.js';
import { bush, flower, wall, hole, glass, windowUnit, roundWindow, archWindow, door, gableRoof, gableFill, coneRoof, lantern, wallLantern, chimney } from '../../../../../hd/town/parts.js';
import { bench, barrel, woodpile, wateringCan, mailbox } from '../../../../../hd/town/props.js';
import * as c from '../../../../../hd/world/civic/common.js';
import { CFX } from '../../../../../hd/world/civic/mat.js';
import { center, mart } from '../../../../../hd/world/civic/services.js';
import { C, BLOOMS, WHITE, stateOf, glowAt, poolAt } from './kit.js';

const { HP, TAU } = c;
const STONES = [0xa8a0b0, 0x9c94a8, 0xb4aab4, 0xa09aa4];
const LEAF = 0x4f7c58;

/** Bundle of dried lavender hanging from (x,y,z). */
function dried(K, x, y, z, s = 1) {
  K.mat(0x8a8a60, 'plain'); K.cyl(x, y - 0.2 * s, z, 0.03 * s, 0.04 * s, 0.2 * s, 5);
  K.mat(0xc8a0d0, 'cloth'); K.cyl(x, y - 0.24 * s, z, 0.06 * s, 0.06 * s, 0.06 * s, 6);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9, d = i ? 0.1 * s : 0;
    K.mat(K.vary(0x8a68c0, 0.12), 'plain', FX.leaf);
    K.rod([x, y - 0.22 * s, z], [x + Math.cos(a) * d, y - (0.62 + (i % 3) * 0.05) * s, z + Math.sin(a) * d * 0.6], 0.025 * s, 0.04 * s, 4);
  }
}

/** Round paper lantern for the civic material. */
function chochin(K, x, y, z, s = 1, col = 0xffa860, drop = 0.3) {
  K.mat(C.iron); K.rod([x, y + 0.28 * s, z], [x, y + 0.3 * s + drop, z], 0.015, 0.015, 4);
  for (const q of [-1, 1]) K.cyl(x, y + q * 0.28 * s - 0.04 * s, z, 0.12 * s, 0.12 * s, 0.08 * s, 8);
  K.mat(col, 'plain', CFX.lamp); K.ball(x, y, z, 0.24 * s, 0.29 * s, 0.24 * s, 10, 7, { ao: 0.2 });
}

function paw(K, x, y, z, r, col) {
  K.mat(col, 'plain');
  c.disc(K, x, y - r * 0.25, z, r * 0.5, 0.04, 12, 0);
  for (const [a, b] of [[-0.62, 0.25], [-0.24, 0.62], [0.24, 0.62], [0.62, 0.25]]) c.disc(K, x + a * r, y + b * r, z, r * 0.22, 0.04, 8, 0);
}

function bowl(K, x, y, z, col) {
  K.mat(col, 'plain', CFX.enamel); K.lathe(x, y, z, [[0.2, 0], [0.16, 0.12], [0.13, 0.12], [0.12, 0.08, 0.6]], 10);
  K.mat(0x9a6a40); K.ball(x, y + 0.09, z, 0.12, 0.05, 0.12, 8, 3);
}

/** Little kennel with a round door. */
function kennel(K, roof) {
  K.mat(0xc8a078, 'planks'); K.box(0, 0.5, 0, 1.3, 1.0, 1.3, { ao: 0.2 });
  K.extrude([[-0.65, 1.0], [0.65, 1.0], [0, 1.6]], -0.65, 0.65, { b: 0 });
  K.mat(0x3a2a30); K.extrude(archPts(0.62, 0.78, 0.31, 8), 0.6, 0.67, { b: 0, back: false });
  K.mat(roof, 'shingle'); for (const s of [-1, 1]) K.beam([s * 0.85, 0.85, 0], [0, 1.66, 0], 1.6, 0.1, { ext: 0.08 });
  K.mat(0xe8d8c0, 'wood'); K.box(0, 1.12, 0.67, 0.5, 0.16, 0.04, { b: 0.01 });
}

// ================================================================ Mr. Fuji's volunteer house
export function fuji(Cc, b) {
  const { K } = Cc, S = stateOf(Cc.area), hw = b.w / 2, hd = b.d / 2, F0 = 0.5, H = 3.7;
  const front = hd - 1.5; // the veranda sits inside the footprint
  const st = { wall: 0xf4e6cc, timber: 0x7a5440, trim: 0xfbf2e0, roof: 0x8468a8, roof2: 0x9a7cb8, barge: 0xfbf2e0, round: 0.8, arch: 0.05, flowers: [0xffd060, 0xfff4e0, 0xff9a8a] };
  const roof = { col: st.roof, alt: st.roof2, trim: st.timber, barge: st.trim, under: 0xa87c58, round: 0.8, arch: 0.05, tw: 0.6, step: 0.44, thick: 0.26, flare: 0.6, lite: true };
  const cz = (front - hd) / 2, bd = (front + hd) / 2; // body centre and half depth
  const warm = [0xffd060, 0xfff4e0, 0xff9a8a], soft = [0xc8a0ff, 0xfff4f0, 0xffb0c8];

  K.push(0, 0, cz);
  c.plinth(K, hw, bd, F0, { gap: 1.3, cols: STONES, col: STONES[0], cap: 0xcfc4c0 });
  c.posts(K, hw, bd, F0, H, st.timber);
  const W = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: st.trim, head: st.timber, lit: true, cols: 3, rows: 2, curtain: 0xe8b8a0, boxCol: 0x8a6a9a, ...o });
  c.facade(K, 0, hw, bd, (w) => {
    const D = hole(0, 1.4, 2.1, 2.6), ws = [hole(-3.6, 2.05, 2.2, 1.6), hole(3.6, 2.05, 2.2, 1.6)];
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, H, [D, ...ws]);
    // sliding lattice doors, one drawn open onto a warm hall
    K.mat(st.timber, 'wood'); c.reveal(K, D, 0.3);
    c.backdrop(K, D, -0.3, 0xffc890);
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -1.05 : 0.55, x1 = s < 0 ? -0.05 : 1.05;
      glass(K, [[x0, 0.9], [x1, 0.9], [x1, 2.7], [x0, 2.7]], -0.2, true);
      K.mat(0xa87c58, 'wood'); K.box((x0 + x1) / 2, 0.5, -0.2, x1 - x0, 0.8, 0.06, { b: 0.01 });
      for (let i = 0; i <= 3; i++) K.box(x0 + ((x1 - x0) * i) / 3, 1.4, -0.17, 0.05, 2.6, 0.05, { b: 0 });
      for (let i = 0; i <= 5; i++) K.box((x0 + x1) / 2, 0.9 + i * 0.36, -0.17, x1 - x0, 0.04, 0.05, { b: 0 });
    }
    K.mat(st.timber, 'wood'); for (const s of [-1, 1]) K.box(s * 1.15, 1.4, 0.04, 0.2, 2.8, 0.16); K.box(0, 2.8, 0.05, 2.7, 0.22, 0.2);
    // noren curtain
    c.sync(K, Cc.F2, (F) => {
      F.mat(0x7a5aa8, 'cloth'); F.phase = 0.4;
      for (let i = 0; i < 4; i++) c.clothGrid(F, 2, 3, (u, v) => [-1.0 + (i + 0.04 + u * 0.92) * 0.5, 2.68 - v * 0.62, 0.12, 1 - v * 0.1], (u, v) => v * 0.05, (u, v) => v);
    });
    K.mat(0xfbf2e0, 'cloth'); for (let i = 0; i < 4; i++) K.box(-0.75 + i * 0.5, 2.6, 0.14, 0.44, 0.05, 0.02, { b: 0 });
    ws.forEach((h, k) => W(h, { flowers: k ? soft : warm }));
    c.timberFrame(K, w, F0, H, st.timber, [-1.9, 1.9], 1.3);
  });
  for (const i of [1, 2, 3]) c.facade(K, i, hw, bd, (w) => {
    const ws = (i === 2 ? [-3.4, 0, 3.4] : [-1.7, 1.7]).map((x) => hole(x, 2.05, 1.4, 1.5));
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, H, ws);
    ws.forEach((h, k) => W(h, { cols: 2, lit: (i + k) % 3 !== 2, shutter: 0x8a70a8, sw: 0.4, flowers: i !== 2 ? soft : null }));
    c.timberFrame(K, w, F0, H, st.timber, i === 2 ? [-1.7, 1.7] : [0]);
  });
  K.pop();

  // broad roof reaching over the veranda
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 3.5, over: 0.8, gover: 0.7, sagY: 0.15, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => {
    K.mat(st.wall, 'plaster'); gableFill(K, R, hd, H, hw);
    K.mat(st.timber, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.2, 0.3, 0.26);
    for (const s of [-1, 1]) { K.box(s * 1.1, H + 1.2, 0.06, 0.18, 2.3, 0.16); c.brace(K, s * 3.2, H + 0.1, s * 1.2, H + 1.6); }
    K.box(0, H + 2.35, 0.06, 2.6, 0.18, 0.16);
    roundWindow(K, 0, H + 1.25, 0.6, { trim: st.trim, frame: st.timber, lit: true, spokes: true });
  });
  // the veranda's open ends need the wall line closed above
  K.mat(st.timber, 'wood'); K.box(0, H - 0.05, hd, hw * 2 + 0.3, 0.32, 0.28);
  K.mat(0xa87c58, 'planks'); K.face([[-hw, H - 0.1, front], [hw, H - 0.1, front], [hw, H - 0.1, hd], [-hw, H - 0.1, hd]], [0, -1, 0], 0.8);

  // veranda deck, posts and rail
  K.mat(0xb08a68, 'planks');
  for (const s of [-1, 1]) K.box(s * 3.65, 0.15, hd - 0.75, 4.7, 0.5, 1.5, { b: 0.03, ao: 0.2 });
  K.box(0, 0.02, hd - 0.75, 2.6, 0.2, 1.5, { b: 0.02 });
  for (const x of [-hw, -3.6, -1.5, 1.5, 3.6, hw]) {
    K.mat(st.timber, 'wood'); K.box(x, H / 2 + 0.1, hd - 0.1, 0.24, H, 0.24, { ao: 0.2 });
    for (const s of [-1, 1]) if (Math.abs(x + s) < hw + 0.5) K.beam([x, H - 0.8, hd - 0.1], [x + s * 0.6, H - 0.15, hd - 0.1], 0.12, 0.12);
  }
  for (const s of [-1, 1]) {
    K.mat(st.timber, 'wood'); K.box(s * 3.75, 1.25, hd - 0.1, 4.5, 0.1, 0.14); K.box(s * hw, 1.25, hd - 0.8, 0.14, 0.1, 1.4);
    K.mat(st.trim, 'wood'); for (let x = 1.8; x < hw; x += 0.36) K.box(s * x, 0.8, hd - 0.1, 0.07, 0.85, 0.07, { b: 0 });
    for (let z = front + 0.3; z < hd - 0.2; z += 0.36) K.box(s * hw, 0.8, z, 0.07, 0.85, 0.07, { b: 0 });
    // cushions and a sleeping spot
    K.mat(s < 0 ? 0xd88a7a : 0x8aa8c8, 'cloth'); K.ball(s * 4.8, 0.5, hd - 0.8, 0.45, 0.14, 0.45, 10, 5);
    bowl(K, s * 2.3, 0.4, hd - 0.6, s < 0 ? 0xd86a5a : 0x6a90c8); bowl(K, s * 2.75, 0.4, hd - 0.75, 0xe0b050);
    chochin(K, s * 2.55, 3.0, hd + 0.1, 1.15, 0xffa860, 0.35); chochin(K, s * 4.8, 3.0, hd + 0.1, 1.0, 0xffb878, 0.4);
    glowAt(S, K, s * 2.55, 3.0, hd + 0.3, 1.4, [0.35, 0.18, 0.06]);
    poolAt(S, K, s * 3.2, hd + 1.8, 4, [0.3, 0.16, 0.06]);
    // flower troughs along the rail
    for (let k = 0; k < 5; k++) bush(K, s * (2.2 + k * 0.85), 0.3, hd + 0.45, 0.42, { n: 2, col: LEAF, flowers: k % 2 ? warm : soft, nf: 6, fs: 0.11 });
    Cc.rect(s * 3.9, hd + 0.4, 2.1, 0.35);
  }
  // cross gable with the paw crest
  K.push(0, 0, hd + 0.1);
  const R2 = c.gableZ(K, { hl: 2, hd: 2.3, y: H + 0.1, rise: 2.6, over: 0.45, x0: -0.6, x1: 4.2, barge1: false, rafters: false, sagY: 0, ...roof, rr: 0.2 });
  K.mat(st.wall, 'plaster'); gableFill(K, R2, 2.3, H + 0.1, 0);
  K.mat(st.timber, 'wood'); K.box(0, H + 0.15, 0.08, 4.8, 0.26, 0.24);
  K.mat(0x8468a8, 'wood'); c.disc(K, 0, H + 1.15, 0, 0.68, 0.1, 24, 0.03);
  K.mat(st.trim, 'wood'); K.torus(0, H + 1.15, 0.1, 0.7, 0.07, 24, 5);
  paw(K, 0, H + 1.12, 0.1, 0.5, 0xfbf2e0);
  c.sign(Cc, 'VOLUNTEER HOUSE', 0, H - 0.62, 0.12, 2.7, 0.46, { bg: '#6a4c8c', fg: '#fff2dc', edge: '#f0c878', style: 'round', size: 0.6, frame: st.timber, tex: 'wood', r: 0.06, d: 0.1, f: 0.07 });
  K.pop();
  for (const s of [-1, 1]) { K.push(s * 4.1, H + 1.0, 2.9); c.dormer(K, st, 1.5, 1.3, 2.6, true); K.pop(); }
  c.steps(K, hd, 2.8, 0xb08a68, { tex: 'planks', mat: 0x8a6aa8 });
  Cc.smoke.push(chimney(K, -3.4, -2.2, H, R.top + 0.9, 1.0, 1.0, { col: STONES[0], cols: STONES, cap: 0xcfc4c0 }));

  // garden: kennel, bench, bunting
  Cc.put(-hw - 1.6, 1.5, 0.5, (P) => { kennel(P.K, st.roof); bowl(P.K, 0.9, 0, 0.8, 0x6a90c8); P.rect(0, 0, 0.7, 0.7); });
  Cc.put(hw + 1.0, -1.0, HP, (P) => { bench(P.K, 0xb08a68); P.K.mat(0x9a7cc0, 'cloth'); P.K.ball(0.5, 0.6, 0, 0.32, 0.12, 0.24, 8, 5); P.rect(0, 0, 1, 0.35); });
  for (const s of [-1, 1]) {
    const x = s * 5.2, z = hd + 3.2, y = Cc.gy(x, z);
    K.mat(st.timber, 'wood'); K.cyl(x, y - 0.2, z, 0.09, 0.07, 3.3, 8);
    chochin(K, x, y + 3.35, z, 0.9, 0xffb878, 0);
    Cc.circ(x, z, 0.15);
    c.bunting(Cc, [x, y + 3.0, z], [s * 1.6, H + 0.1, hd + 0.6], 0.4, 8, [0xc8a0f0, 0xffe0a0, 0xfff4e8, 0xf0a8b8]);
  }
  return 8;
}

// ================================================================ cottages
const LOOKS = {
  lav_house1: { wall: 0xcfc6cc, timber: 0x5a4650, door: 0x4e6a78, shutter: 0x5e7484, rise: 3.6, kind: 'cross', curtain: 0xc8b0d0 },
  lav_house2: { wall: 0xc4bcc8, timber: 0x50404e, door: 0x7a5470, shutter: 0x6e5a86, rise: 3.9, kind: 'turret', curtain: 0xd8b0b8 },
  lav_house3: { wall: 0xb8b0b4, timber: 0x4a3c44, door: 0x5e5470, shutter: 0x56506a, rise: 4.1, kind: 'stone', curtain: 0xb8a8c0 },
};

export function cottage(Cc, b) {
  const { K } = Cc, S = stateOf(Cc.area), hw = b.w / 2, hd = b.d / 2, F0 = 0.6, H = 3.4;
  const L = LOOKS[b.id] || LOOKS.lav_house1;
  const rc = mix(b.roof, 0x6a6290, 0.35), trim = 0xd8d0d4;
  const roof = { col: rc, alt: mix(rc, 0x8a80a8, 0.4), ridge: mul(rc, 0.7), trim: L.timber, barge: L.timber, under: L.timber, round: 0.35, tw: 0.55, step: 0.4, thick: 0.24, flare: 0.5, lite: true };
  const st = { wall: L.wall, timber: L.timber, trim, roof: rc, roof2: roof.alt, barge: L.timber, round: 0.35 };
  const masonry = L.kind === 'stone';
  c.plinth(K, hw, hd, F0, { gap: 0.95, cols: STONES, col: STONES[0], cap: 0xbab2bc });
  if (masonry) c.quoins(K, hw, hd, F0 + 0.1, H, 0xbab2bc, 0.8); else c.posts(K, hw, hd, F0, H, L.timber, 0.3);
  const skin = (w, holes) => {
    if (masonry) c.ashlarWall(K, -w, w, F0, H, { col: 0xa8a0ae, cols: STONES, holes, row: 0.5, margin: 0.14 });
    else { K.mat(L.wall, 'plaster'); wall(K, -w, w, 0, H, holes); }
  };
  const W = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim, head: L.timber, sill: trim, shutter: L.shutter, sw: 0.42, louver: L.kind === 'turret', curtain: L.curtain, cols: 2, rows: 3, boxCol: L.timber, lit: true, ...o });
  const wallTex = masonry ? 'stone' : 'plaster', wallCol = masonry ? 0x8a8294 : L.wall;

  c.facade(K, 0, hw, hd, (w) => {
    const D = hole(0, 1.35, 1.5, 2.5), ws = [hole(-2.6, 2.05, 1.15, 1.45), hole(2.6, 2.05, 1.15, 1.45)], tur = L.kind === 'turret';
    skin(w, tur ? [D, ws[1]] : [D, ...ws]);
    door(K, 0, 0.1, 1.5, 2.5, { col: L.door, frame: masonry ? 0xbab2bc : L.timber, stoneFrame: masonry, wall: wallCol, wallTex, rise: 0.7, peep: L.kind !== 'stone' });
    if (!tur) W(ws[0], { flowers: BLOOMS }); W(ws[1], { flowers: WHITE });
    if (!masonry) c.timberFrame(K, w, F0, H, L.timber, [-1.25, 1.25], 0.95);
    wallLantern(K, 1.25, 2.35);
    glowAt(S, K, 1.25, 2.25, 0.5, 1.1, [0.35, 0.18, 0.06]);
    poolAt(S, K, -2.6, 1.6, 2.6, [0.22, 0.12, 0.04]); poolAt(S, K, 2.2, 1.6, 2.6, [0.22, 0.12, 0.04]);
    if (L.kind === 'stone') { dried(K, 0, 2.05, -0.05, 1.3); dried(K, -1.3, 2.9, 0.2); dried(K, -1.55, 2.8, 0.2, 0.8); }
    if (L.kind === 'cross') {
      // a note pinned to the door and a rack of name plates
      K.mat(0xf4ecd8); K.rbox(-0.1, 1.35, -0.1, 0.4, 0.5, 0.02, 0, 0, 0.08, { b: 0 });
      K.mat(0x6a6070); for (let i = 0; i < 4; i++) K.box(-0.1, 1.48 - i * 0.09, -0.085, 0.26 - (i % 2) * 0.08, 0.025, 0.01, { b: 0 });
    }
    if (L.kind === 'turret') {
      // wreath
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; flower(K, Math.cos(a) * 0.26, 1.3 + Math.sin(a) * 0.26, -0.06, 0.09, BLOOMS[i % 4], [0, 0.2, 1]); }
    }
  });
  for (const i of [1, 2, 3]) c.facade(K, i, hw, hd, (w) => {
    const ws = (i === 2 ? [-2.2, 2.2] : [i === 1 ? 1.2 : -1.2]).map((x) => hole(x, 2.05, 1.1, 1.4));
    skin(w, ws);
    ws.forEach((h, k) => W(h, { lit: (i + k) % 2 === 1, rows: 2 }));
    if (!masonry) { c.timberFrame(K, w, F0, H, L.timber, [0]); if (i !== 2) { const s = i === 1 ? -1 : 1; c.brace(K, s * 0.2, F0 + 0.3, s * 2.6, H - 0.3); } }
  });

  const R = gableRoof(K, { hl: hw, hd, y: H, rise: L.rise, over: 0.75, gover: 0.55, sagY: masonry ? 0.28 : 0.14, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => {
    K.mat(masonry ? 0x8a7c88 : L.wall, masonry ? 'boards' : 'plaster'); gableFill(K, R, hd, H, hw);
    K.mat(L.timber, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.2, 0.26, 0.22);
    for (const s of [-1, 1]) K.box(s * 0.85, H + 1.2, 0.06, 0.16, 2.3, 0.14);
    K.box(0, H + 2.4, 0.06, 2.2, 0.16, 0.14);
    roundWindow(K, 0, H + 1.25, 0.48, { trim, frame: L.timber, lit: i === 1, spokes: true });
  });

  if (L.kind === 'cross') {
    K.push(0, 0, hd + 0.05);
    const R2 = c.gableZ(K, { hl: 1.6, hd: 1.5, y: H, rise: 2.5, over: 0.35, x0: -0.5, x1: 3.4, barge1: false, rafters: false, sagY: 0, ...roof, rr: 0.17 });
    K.mat(L.wall, 'plaster'); gableFill(K, R2, 1.5, H, 0);
    K.mat(L.timber, 'wood'); K.box(0, H + 0.05, 0.08, 3.2, 0.24, 0.22);
    archWindow(K, 0, H + 0.4, 0.8, 1.3, { trim, key: trim, lit: true, bars: 1 });
    c.leanTo(K, 0, 2.5, 2.95, 1.0, 0.35, { ...roof, under: L.timber });
    K.pop();
    K.push(2.9, H + 0.9, 2.2); c.dormer(K, st, 1.4, 1.3, 2.4, true); K.pop();
    Cc.put(-2.2, hd + 2.0, 0.2, (P) => { mailbox(P.K, 0x5e7484); P.circ(0, 0, 0.2); });
  } else if (L.kind === 'turret') {
    // slim round turret on the front corner
    const tx = -hw + 0.3, tz = hd - 0.5, r = 1.45;
    K.mat(0xa8a0b0, 'masonry'); K.cyl(tx, -0.5, tz, r + 0.12, r + 0.08, 1.3, 16, { k0: 0.8 });
    K.mat(L.wall, 'plaster'); K.cyl(tx, 0.8, tz, r, r * 0.97, 4.6, 16, { k0: 0.85 });
    K.mat(L.timber, 'wood'); for (const y of [H, 5.3]) K.cyl(tx, y - 0.12, tz, r + 0.08, r + 0.08, 0.24, 16);
    for (const a of [0.1, -0.9, -1.9]) { K.push(tx, 0, tz, a); K.push(0, 0, r - 0.02); archWindow(K, 0, 3.85, 0.6, 1.1, { trim, lit: true, bars: 1 }); if (a > -1.5) archWindow(K, 0, 1.5, 0.6, 1.2, { trim, lit: a > 0, bars: 1 }); K.pop(); K.pop(); }
    coneRoof(K, tx, 5.4, tz, r + 0.5, 4.0, { col: rc, alt: roof.alt, seg: 16, flare: 0.7, tw: 0.5, step: 0.4, lite: true, under: L.timber });
    Cc.circ(tx, tz, r + 0.1, 8);
    K.push(2.6, H + 0.9, 2.2); c.dormer(K, st, 1.5, 1.35, 2.4, true); K.pop();
    K.push(0, 0, hd); c.leanTo(K, 0, 2.4, 2.95, 0.95, 0.35, { ...roof, under: L.timber }); K.pop();
  } else {
    for (const s of [-1, 1]) { K.push(s * 2.3, H + 0.95, 2.2); c.dormer(K, st, 1.4, 1.3, 2.4, s < 0); K.pop(); }
    // little gabled hood over the door
    K.push(0, 0, hd);
    c.gableZ(K, { hl: 0.6, hd: 1.15, y: 2.95, rise: 0.9, over: 0.25, x0: -1.1, x1: 0.2, barge1: false, rafters: false, sagY: 0, ...roof, thick: 0.14, rr: 0.12, tw: 0.42, step: 0.32 });
    K.mat(L.timber, 'wood'); for (const s of [-1, 1]) { K.box(s * 1.1, 2.9, 0.5, 0.14, 0.16, 1.1); K.beam([s * 1.1, 2.1, 0.05], [s * 1.1, 2.85, 0.9], 0.12, 0.12); }
    K.pop();
    c.facade(K, 3, hw, hd, () => c.ivy(K, 1.8, 0.3, 3.4, 1.0, BLOOMS));
  }
  // finials on the ridge
  K.mat(C.iron, 'plain', FX.gloss);
  for (const s of [-1, 1]) K.lathe(s * (hw + 0.5), R.top, 0, [[0.12, 0], [0.05, 0.3], [0.1, 0.45], [0, 0.9]], 6);

  const sc = { cols: STONES, col: STONES[0], row: 0.4, cap: 0xbab2bc };
  const smoke = chimney(K, hw - 1.3, -1.4, H, R.top + 0.8, 0.95, 0.95, sc);
  if (!masonry) Cc.smoke.push(smoke);
  c.steps(K, hd, 2.2, 0xb4acb8);
  for (const s of [-1, 1]) {
    if (L.kind === 'turret' && s < 0) continue;
    bush(K, s * 2.7, 0.35, hd + 0.55, 0.55, { sx: 1.6, col: LEAF, flowers: BLOOMS, nf: 12, fs: 0.1 }); Cc.rect(s * 2.7, hd + 0.5, 0.95, 0.4);
  }
  if (masonry) { Cc.put(hw + 0.6, -0.6, HP, (P) => { woodpile(P.K, 2.2); P.rect(0, 0, 1.1, 0.4); }); Cc.put(-hw - 0.6, 2.2, 0, (P) => { barrel(P.K, 0.9, 0x7a5c50); P.circ(0, 0, 0.35); }); }
  else { Cc.put(hw + 0.9, -1.2, HP, (P) => { bench(P.K, 0x8a6c60); P.rect(0, 0, 1, 0.35); }); Cc.put(1.7, hd + 1.3, 0.6, (P) => wateringCan(P.K, 0x8a80a8)); }
  return 8;
}

// ================================================================ Center and Mart, toned for dusk
function toned(build) {
  return (Cc, b, town) => {
    const { K } = Cc, n0 = K.n, h = build(Cc, b, town);
    for (let i = n0; i < K.n; i++) {
      const fx = K.S[i * 4 + 2];
      if (fx === FX.glass) { K.S[i * 4 + 2] = FX.lit; continue; }
      if (fx === FX.glow || fx === FX.lit || fx >= CFX.room) continue;
      const j = i * 3, r = K.C[j], g = K.C[j + 1], bl = K.C[j + 2], l = r * 0.3 + g * 0.55 + bl * 0.15;
      K.C[j] = (r + (l - r) * 0.3) * 0.9; K.C[j + 1] = (g + (l - g) * 0.3) * 0.84; K.C[j + 2] = (bl + (l - bl) * 0.3) * 0.98;
    }
    poolAt(stateOf(Cc.area), K, 0, b.d / 2 + 2.2, 4, [0.3, 0.18, 0.08]);
    return h;
  };
}
export const lavCenter = toned(center), lavMart = toned(mart);
