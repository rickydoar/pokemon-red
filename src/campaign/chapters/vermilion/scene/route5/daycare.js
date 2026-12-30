import * as c from '../../../../../hd/world/civic/common.js';
import { CFX } from '../../../../../hd/world/civic/mat.js';
import { PAL, FLOWERS, bush, wall, hole, windowUnit, roundWindow, door, gableRoof, gableFill, coneRoof, lantern, wallLantern, chimney, pot } from '../../../../../hd/town/parts.js';
import * as P from '../../../../../hd/town/props.js';
import { sacks } from '../../../../../hd/world/trails/pallet/props.js';
import { AT, DAYCARE } from '../../layout/route5.js';
import { FX, HP, TAU, qn, mix, blk, face, curve, chamferRect } from './kit.js';

// The Day Care farmhouse and its paddock.

const WOOD = 0x8a5a38, DARK = 0x6a4230, CREAM = 0xfbeed2, WHITE = 0xfff8ea, GREEN = 0x4f9a6a, RED = 0xc8553a;
const STONES = [0xc2b49e, 0xcdbb9e, 0xb0a89c, 0xd4c4a8];
const TOYS = [0xe8503e, 0xf6c445, 0x4a90d8, 0x6ab86a, 0xf08ab0];

/** Speckled egg standing on y. */
function egg(K, x, y, z, r, col = 0xfff4dc, spot = 0x6ab86a) {
  const prof = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8, a = t * Math.PI; prof.push([i === 0 || i === 8 ? 0 : Math.sin(a) * r * (1.08 - t * 0.3), (1 - Math.cos(a)) * r * 1.3]); }
  K.mat(col, 'plain', FX.gloss); K.lathe(x, y, z, prof, r > 0.3 ? 16 : 10, { crease: 0 });
  K.mat(spot, 'plain', FX.gloss);
  const n = r > 0.3 ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const t = 0.3 + ((i * 0.37) % 0.45), a = i * 2.4, q = Math.sin(t * Math.PI) * r * (1.08 - t * 0.3);
    K.push(x + Math.cos(a) * q * 0.97, y + (1 - Math.cos(t * Math.PI)) * r * 1.3, z + Math.sin(a) * q * 0.97, HP - a);
    K.ball(0, 0, 0, r * 0.2, r * 0.22, r * 0.06, 6, 4); K.pop();
  }
}

export function daycare(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.6, H = 3.9;
  const rc = b.roof || 0xe0883a;
  const st = { wall: CREAM, timber: WOOD, trim: WHITE, roof: rc, roof2: mix(rc, 0xf0b050, 0.5), barge: WHITE, round: 0.8, arch: 0.04, flowers: FLOWERS[0] };
  const roof = { col: st.roof, alt: st.roof2, trim: WHITE, barge: WHITE, round: 0.8, arch: 0.04, tw: 0.55, step: 0.42, thick: 0.26, flare: 0.5, lite: true };
  c.plinth(K, hw, hd, F0, { gap: 1.1, cols: STONES, col: STONES[0] });
  c.posts(K, hw, hd, F0, H, WOOD);
  const win = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: WHITE, shutter: GREEN, sw: 0.42, curtain: 0xf6c8a0, boxCol: WOOD, cols: 2, rows: 2, ...o });

  c.allSides(K, hw, hd, (w, i) => {
    const ws = (i === 0 ? [-3.3, 3.3] : i === 2 ? [-3, 0, 3] : [-1.8, 1.8]).map((x) => hole(x, 2.25, i === 0 ? 1.5 : 1.2, 1.4));
    const D = hole(0, 1.45, 1.8, 2.7);
    K.mat(CREAM, 'boards'); wall(K, -w, w, 0, H, i === 0 ? [D, ...ws] : ws);
    if (i === 0) door(K, 0, 0.1, 1.8, 2.7, { double: true, col: GREEN, frame: WOOD, wall: CREAM, wallTex: 'boards', rise: 0.45 });
    ws.forEach((h, k) => win(h, { lit: (i + k) % 2 === 0, flowers: i === 2 ? null : FLOWERS[(i + k) % 4] }));
    c.timberFrame(K, w, F0, H, WOOD, i === 0 ? [-1.6, 1.6] : i === 2 ? [-1.5, 1.5] : [0], i === 0 ? 1.1 : 0);
    // wainscot
    K.mat(0xd8a878, 'planks');
    for (const [a, e] of i === 0 ? [[-w, -1.15], [1.15, w]] : [[-w, w]]) K.box((a + e) / 2, 1.0, 0.03, e - a, 0.6, 0.06, { b: 0, skip: 'z', grain: 0 });
  });

  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 3.6, over: 0.8, gover: 0.7, sagY: 0.15, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => {
    K.mat(CREAM, 'boards'); gableFill(K, R, hd, H, hw);
    K.mat(WOOD, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.2, 0.28, 0.22);
    for (const s of [-1, 1]) { K.box(s * 1.1, H + 1.1, 0.06, 0.18, 2.2, 0.16); c.brace(K, s * 2.8, H + 0.1, s * 1.2, H + 1.6); }
    K.box(0, H + 2.25, 0.06, 2.6, 0.18, 0.16);
    roundWindow(K, 0, H + 1.2, 0.6, { trim: WHITE, frame: WOOD, lit: true, spokes: true });
  });
  for (const s of [-1, 1]) { K.push(s * 3.7, H + 0.9, 2.5); c.dormer(K, st, 1.6, 1.4, 2.6, s > 0); K.pop(); }

  // front cross gable carrying the sign and an egg in its nest
  K.push(0, 0, hd);
  const gw = 2.3;
  const R2 = c.gableZ(K, { hl: 1.5, hd: gw, y: H, rise: 3.0, over: 0.45, x0: -0.55, x1: 3.6, barge1: false, rafters: false, sagY: 0, ...roof, rr: 0.2 });
  K.mat(0xf2d6a8, 'boards'); gableFill(K, R2, gw, H, 0);
  K.mat(WOOD, 'wood'); K.box(0, H + 0.05, 0.1, gw * 2 + 0.3, 0.3, 0.24);
  for (const s of [-1, 1]) c.brace(K, s * 1.9, H + 0.15, s * 1.0, H + 1.3, 0.14);
  K.mat(0x8ac8e0, 'plain', CFX.enamel); c.disc(K, 0, H + 1.15, 0.02, 0.85, 0.08, 24, 0.02);
  K.mat(WHITE, 'wood'); K.torus(0, H + 1.15, 0.1, 0.88, 0.09, 24, 6);
  egg(K, 0, H + 0.62, 0.3, 0.42);
  K.mat(0xd8b060, 'thatch'); K.lathe(0, H + 0.5, 0.3, [[0.2, 0], [0.55, 0.12], [0.62, 0.28], [0.45, 0.3]], 12);
  K.pop();

  // porch
  const pd = 1.7, pw = hw - 0.2, py = 3.25;
  K.push(0, 0, hd);
  c.leanTo(K, 0, pw * 2 + 0.4, py, pd + 0.3, 0.6, { ...roof, trim: WHITE, under: WOOD, brackets: false });
  for (const x of [-pw, -1.7, 1.7, pw]) {
    K.mat(WHITE, 'wood'); K.box(x, py / 2, pd, 0.22, py, 0.22, { b: 0.03 });
    K.mat(WOOD, 'wood'); K.box(x, 0.25, pd, 0.36, 0.7, 0.36, { b: 0.04 });
    for (const s of [-1, 1]) if (Math.abs(x + s) < pw + 0.5) K.beam([x, py - 0.75, pd], [x + s * 0.6, py - 0.15, pd], 0.1, 0.1);
    C.circ(x, hd + pd, 0.22);
  }
  K.mat(WHITE, 'wood'); K.box(0, py - 0.15, pd, pw * 2 + 0.2, 0.24, 0.2);
  for (const s of [-1, 1]) {
    c.railing(K, [s * 1.8, 0.1, pd], [s * (pw - 0.1), 0.1, pd], 0.85, WHITE, { tex: 'wood', t: 0.08, gap: 0.28 });
    c.railing(K, [s * pw, 0.1, 0.2], [s * pw, 0.1, pd], 0.85, WHITE, { tex: 'wood', t: 0.08, gap: 0.28 });
    C.rect(s * (pw + 1.7) / 2, hd + pd / 2, (pw - 1.7) / 2, pd / 2);
    K.mat(PAL.deck, 'planks'); K.box(s * (pw + 1.6) / 2, 0.02, pd / 2, pw - 1.6, 0.3, pd + 0.1, { b: 0.02 });
    wallLantern(K, s * 1.35, 2.5);
    pot(K, s * 2.2, 0.17, 0.5, 1.1, FLOWERS[s > 0 ? 1 : 3]);
    bush(K, s * 3.6, 0.35, pd + 0.55, 0.6, { sx: 2, flowers: FLOWERS[s > 0 ? 0 : 2], nf: 16, fs: 0.11 });
    C.rect(s * 3.6, hd + pd + 0.5, 1.3, 0.35);
  }
  K.push(3.6, 0.17, 0.6); P.bench(K); K.mat(0xe86a5a, 'gingham'); K.ball(-0.5, 0.62, 0, 0.28, 0.14, 0.2, 8, 5); K.pop();
  K.push(-3.6, 0.17, 0.7); P.basket(K); K.pop();
  egg(K, -3.0, 0.17, 1.0, 0.16, 0xfff4dc, 0xf08a60); egg(K, -4.3, 0.17, 0.9, 0.18, 0xe8f4ff, 0x5aa0d8);
  K.pop();
  c.steps(K, hd, 2.8, PAL.stoneWarm, { mat: RED });
  // sign on the porch eave
  K.push(0, 0, hd + pd + 0.38);
  c.sign(C, b.label || 'DAY CARE', 0, py + 0.25, 0, 3.8, 0.85, { bg: '#3f8a5a', fg: '#fff6dc', edge: '#f6c860', frame: WOOD, tex: 'wood', r: 0.1, d: 0.1, f: 0.1, px: 128 });
  K.pop();

  // cupola and weathervane
  const by = R.top - 0.6;
  K.mat(WHITE, 'boards'); K.box(0, by + 0.7, -0.3, 1.6, 1.8, 1.6, { b: 0.04 });
  K.push(0, 0, -0.3);
  c.allSides(K, 0.8, 0.8, () => { K.mat(DARK); for (let i = 0; i < 4; i++) blk(K, 0, by + 0.8 + i * 0.18, 0.02, 1.0, 0.08, 0.04); });
  coneRoof(K, 0, by + 1.6, 0, 1.5, 1.5, { col: st.roof, alt: st.roof2, seg: 4, flat: true, a0: Math.PI / 4, tw: 0.45, step: 0.34, lite: true, flare: 0.3 });
  K.mat(PAL.iron); K.rod([0, by + 3, 0], [0, by + 4.3, 0], 0.03, 0.03, 5);
  C.spin(0, by + 4.2, 0, [0, 1, 0], 0.7, (S) => {
    S.mat(PAL.brass, 'plain', FX.gloss); S.box(0, 0, 0, 1.6, 0.05, 0.05, { b: 0 });
    S.extrude([[0.8, -0.15], [1.1, 0], [0.8, 0.15]], -0.02, 0.02, { b: 0 }); S.extrude([[-0.9, -0.2], [-0.6, 0], [-0.9, 0.2]], -0.02, 0.02, { b: 0 });
    egg(S, 0, 0.05, 0, 0.25, 0xf0c050, 0xc88a30);
  }, 0.5);
  K.pop();

  // chimney on the east gable
  const sc = { cols: STONES, col: STONES[0], row: 0.36 };
  chimney(K, hw + 0.35, -0.2, -0.3, 3.2, 1.1, 1.8, { ...sc, bare: true });
  C.smoke.push(chimney(K, hw + 0.25, -0.2, 3.2, R.top + 1.0, 1.0, 1.1, sc));
  C.rect(hw + 0.35, -0.2, 0.6, 0.95, 0, 8);
  c.facade(K, 2, hw, hd, () => c.ivy(K, 4.4, 0.3, 3.4, 0.9));

  // silo behind the west corner
  const sx = -hw - 2.6, sz = -2.2;
  K.mat(STONES[0], 'masonry'); K.cyl(sx, -0.5, sz, 2.1, 2.0, 1.6, 18);
  K.mat(0xd86a48, 'boards'); K.lathe(sx, 1.1, sz, [[1.9, 0, 0.85], [1.9, 6.5, 1]], 18);
  K.mat(WHITE, 'wood'); for (const y of [2.2, 4.2, 6.2, 7.5]) K.lathe(sx, y, sz, [[1.9, 0], [1.98, 0.03], [1.98, 0.2], [1.9, 0.23]], 18);
  c.dome(K, sx, 7.7, sz, 2.05, 2.0, { col: 0x6a9a8a, ribs: 10, rib: 0x4f7a70, seg: 18 });
  K.mat(PAL.brass, 'plain', FX.gloss); K.ball(sx, 9.85, sz, 0.25, 0.25, 0.25, 8, 6);
  K.mat(WOOD, 'wood'); for (const s of [-0.3, 0.3]) K.box(sx + s, 4.3, sz + 2.05, 0.07, 6.6, 0.07, { b: 0 });
  for (let y = 1.4; y < 7.5; y += 0.45) blk(K, sx, y, sz + 2.05, 0.6, 0.05, 0.05);
  C.circ(sx, sz, 2.1, 9); C.block(sx, sz, 3.5);

  C.put(hw + 0.8, 2.4, HP, (Q) => { P.woodpile(Q.K, 1.8); Q.rect(0, 0, 0.9, 0.4); });
  C.put(-hw - 0.7, 1.8, 0, (Q) => { P.barrel(Q.K); Q.K.push(0.1, 0, 0.85); P.barrel(Q.K, 0.85); Q.K.pop(); Q.rect(0, 0.4, 0.4, 0.85); });
  C.put(-hw - 1.0, 3.8, -0.5, (Q) => { sacks(Q.K); Q.circ(0, 0.1, 0.7); });
  return 9;
}

// ---------------- paddock props ----------------
function trough(K, water = true) {
  K.mat(0xa8744a, 'planks');
  K.box(0, 0.3, 0, 2.2, 0.1, 0.8, { grain: 0 });
  for (const s of [-1, 1]) { K.rbox(0, 0.55, s * 0.42, 2.3, 0.55, 0.08, s * 0.15, 0, 0, { grain: 0 }); K.box(s * 1.1, 0.55, 0, 0.08, 0.55, 0.85); }
  K.mat(DARK, 'wood'); for (const s of [-0.8, 0.8]) for (const q of [-1, 1]) K.beam([s, -0.1, q * 0.5], [s, 0.85, q * 0.42], 0.12, 0.12);
  if (water) { K.mat(0x48b0d8, 'plain', CFX.water); K.face([[-1.06, 0.72, -0.4], [1.06, 0.72, -0.4], [1.06, 0.72, 0.4], [-1.06, 0.72, 0.4]], [0, 1, 0]); }
  else {
    K.mat(0xc89a50, 'soil'); K.box(0, 0.66, 0, 2.1, 0.1, 0.75, { b: 0 });
    for (let i = 0; i < 14; i++) { K.mat(K.pick([0x5a78e0, 0xe8503e, 0xf08ab0, 0x8ac84a]), 'plain', FX.gloss); K.ball(K.rnd(-0.95, 0.95), 0.76, K.rnd(-0.3, 0.3), 0.09, 0.09, 0.09, 6, 4); }
  }
}
function beachBall(K, r = 0.45) {
  const n = 8;
  for (let i = 0; i < n; i++) {
    K.mat(i % 2 ? 0xffffff : TOYS[(i / 2) % 4], 'plain', FX.gloss);
    K.lathe(0, r * 0.95, 0, Array.from({ length: 9 }, (_, j) => { const a = -HP + (j / 8) * Math.PI; return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r]; }), 3, { a0: (i / n) * TAU, arc: TAU / n, crease: 0 });
  }
}
function hayStack(K) {
  const bale = (x, y, z, r) => {
    K.push(x, y, z, r);
    K.mat(K.vary(0xe8c468, 0.06), 'thatch'); K.box(0, 0.3, 0, 1.3, 0.6, 0.75, { b: 0.08, ao: 0.25 });
    K.mat(0xa8503a, 'rope'); for (const s of [-0.35, 0.35]) blk(K, s, 0.3, 0, 0.05, 0.62, 0.77);
    K.pop();
  };
  bale(0, 0, 0, 0); bale(0.1, 0, 0.8, 0.05); bale(1.4, 0, 0.3, 0.3); bale(0.2, 0.6, 0.4, 0.2); bale(0.3, 1.2, 0.4, -0.3);
  K.mat(0xe0bc60, 'thatch'); K.ball(0.6, 0, 0.5, 1.8, 0.12, 1.3, 10, 4, { wob: 0.2 });
}
function seesaw(K) {
  K.mat(WOOD, 'wood'); K.extrude([[-0.4, 0], [0.4, 0], [0, 0.6]], -0.25, 0.25, { b: 0.03 });
  K.push(0, 0.62, 0, 0, 0, 0.2);
  K.mat(0x4a90d8, 'wood'); K.box(0, 0, 0, 3.4, 0.1, 0.4, { b: 0.03 });
  for (const s of [-1, 1]) { K.mat(0xe8503e); K.box(s * 1.4, 0.08, 0, 0.45, 0.08, 0.5, { b: 0.03 }); K.mat(0xf6c445, 'plain', FX.gloss); K.rod([s * 1.0, 0, 0], [s * 1.0, 0.45, 0], 0.03, 0.03, 5); K.rod([s * 1.0, 0.45, -0.22], [s * 1.0, 0.45, 0.22], 0.03, 0.03, 5); }
  K.pop();
}
function slide(K) {
  K.mat(0xf6c445, 'wood');
  for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) K.box(a, 0.9, b, 0.12, 2.2, 0.12);
  K.mat(0x6ab86a, 'planks'); K.box(0, 1.5, 0, 1.2, 0.1, 1.2);
  K.mat(0xe8503e, 'plain', CFX.enamel); K.lathe(0, 2.3, 0, [[1.05, 0], [0, 0.8]], 4, { a0: Math.PI / 4, crease: 0.9 });
  K.mat(0x4a90d8, 'plain', FX.gloss);
  const path = curve([[0, 1.52, 0.6], [0, 1.2, 1.3], [0, 0.45, 2.3], [0, 0.3, 3.0]], 8);
  K.sweep(path, [[-0.42, 0.2], [-0.36, 0], [0.36, 0], [0.42, 0.2], [0.46, 0.2], [0.4, -0.06], [-0.4, -0.06], [-0.46, 0.2]], { cap: false });
  K.mat(0xf6c445, 'wood'); for (const s of [-0.35, 0.35]) K.beam([s, 0, -1.4], [s, 1.5, -0.55], 0.08, 0.08);
  for (let i = 1; i < 5; i++) K.box(0, i * 0.3, -1.4 + i * 0.17, 0.7, 0.06, 0.08, { b: 0 });
}
function tunnel(K) {
  for (let i = 0; i < 6; i++) {
    K.mat(TOYS[i % 5], 'cloth');
    K.grid(10, 2, (u, v) => { const a = u * Math.PI, r = 0.75 + Math.sin(v * Math.PI) * 0.08; return [Math.cos(a) * r, Math.sin(a) * r * 1.1, -1.2 + (i + v) * 0.4]; }, { two: true });
  }
}
function swing(C) {
  const { K } = C;
  K.mat(WOOD, 'wood');
  for (const s of [-1.5, 1.5]) for (const q of [-1, 1]) K.beam([s, -0.2, q * 0.9], [s, 2.6, 0], 0.14, 0.14);
  K.rod([-1.7, 2.6, 0], [1.7, 2.6, 0], 0.09, 0.09, 8, { bottom: true });
  for (const [x, col] of [[-0.65, 0xe8503e], [0.65, 0x4a90d8]]) C.spin(x, 2.6, 0, [1, 0, 0], 1.8 + x * 0.3, (S) => {
    S.mat(PAL.rope, 'rope'); for (const s of [-0.25, 0.25]) S.rod([s, 0, 0], [s, -2.0, 0], 0.02, 0.02, 4);
    S.mat(col, 'wood'); S.box(0, -2.02, 0, 0.65, 0.07, 0.3, { b: 0.02 });
  }, 0.25);
}
function shelter(K) {
  K.mat(WOOD, 'wood');
  for (const a of [-1.8, 1.8]) { K.box(a, 1.2, 1.1, 0.2, 2.8, 0.2); K.box(a, 1.0, -1.1, 0.2, 2.4, 0.2); }
  K.mat(RED, 'boards'); K.box(0, 1.0, -1.1, 3.6, 2.0, 0.1, { b: 0 });
  for (const a of [-1.8, 1.8]) for (const f of [1, -1]) K.face([[a, 0, -1.1], [a, 0, 1.1], [a, 1.2, 1.1], [a, 1.6, -1.1]], [f, 0, 0], f === Math.sign(a) ? 1 : 0.8);
  K.push(0, 0, 1.5, Math.PI); c.leanTo(K, 0, 4.4, 2.0, 3.0, 0.6, { col: 0xe0883a, alt: 0xe8a048, trim: WHITE, under: WOOD, brackets: false }); K.pop();
  K.mat(0xe8c468, 'thatch'); K.ball(0, 0.1, -0.2, 1.6, 0.4, 0.9, 10, 5, { wob: 0.15 });
  K.mat(0xe86a5a, 'gingham'); K.ball(0.6, 0.45, 0.1, 0.5, 0.15, 0.4, 8, 5);
  lantern(K, 0, 2.15, 1.1, 0.9);
}
function blocks(K) {
  [[0, 0, 0], [0.45, 0, 0.1], [0.2, 0.4, 0.05], [-0.3, 0, 0.5]].forEach(([x, y, z], i) => {
    K.mat(TOYS[i], 'plain', CFX.enamel); K.rbox(x, y + 0.2, z, 0.4, 0.4, 0.4, 0, i * 0.5, 0, { b: 0.05 });
  });
  K.mat(TOYS[4], 'plain', CFX.enamel); K.cyl(0.2, 0.8, 0.05, 0.22, 0, 0.35, 4);
}

/** Sturdy paddock fence with painted posts. */
function paddockFence(W, C, pts) {
  const { K } = C;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], ya = W.H(ax, az), yb = W.H(bx, bz), a = Math.atan2(-(bz - az), bx - ax);
    K.mat(WHITE, 'wood'); K.rbox(ax, ya + 0.5, az, 0.2, 1.5, 0.2, 0, a, 0, { ao: 0.3, b: 0.03 });
    K.mat(TOYS[i % 5], 'plain', CFX.enamel); K.ball(ax, ya + 1.32, az, 0.13, 0.13, 0.13, 8, 5);
    for (const h of [0.4, 0.75, 1.08]) { K.mat(K.vary(0xd8a870, 0.06), 'wood'); K.beam([ax, ya + h, az], [bx, yb + h, bz], 0.07, 0.16, { ext: 0.05, b: 0.015 }); }
    if (i === pts.length - 2) { K.mat(WHITE, 'wood'); K.rbox(bx, yb + 0.5, bz, 0.2, 1.5, 0.2, 0, a, 0, { ao: 0.3, b: 0.03 }); }
  }
  W.wallLine(pts, 0.15);
}

export function buildPaddock(W) {
  const [cx, cz, rx, rz] = DAYCARE.pen, [kx, kz] = AT.keeper;
  // opening on the side facing the keeper
  const a0 = Math.atan2((kz - cz) / rz, (kx - cx) / rx), gap = 0.24;
  const E = (a, k = 1) => [cx + Math.cos(a) * rx * k, cz + Math.sin(a) * rz * k];
  const n = 26, pts = Array.from({ length: n + 1 }, (_, i) => E(a0 + gap + ((TAU - 2 * gap) * i) / n));
  W.chunk((C, K) => {
    paddockFence(W, C, pts);
    // gateway arch
    const [gx, gz] = E(a0), A = pts[0], B = pts[n], half = Math.hypot(A[0] - B[0], A[1] - B[1]) / 2;
    C.put((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, face(gx, gz, kx, kz), (F) => {
      const K = F.K;
      for (const s of [-1, 1]) {
        K.mat(WOOD, 'wood'); K.box(s * half, 1.9, 0, 0.32, 4.4, 0.32, { b: 0.04, ao: 0.3 });
        K.mat(STONES[0], 'stone'); K.box(s * half, 0.2, 0, 0.6, 0.7, 0.6, { b: 0.06 });
        // open gate leaf
        K.push(s * half, 0, 0, s * 2.6);
        K.mat(WHITE, 'wood'); for (const h of [0.35, 1.1]) K.box(-s * 1.0, h, 0, 1.9, 0.1, 0.07, { b: 0.01 });
        for (let i = 0; i < 8; i++) K.box(-s * (0.2 + i * 0.23), 0.7, 0.05, 0.12, 1.0, 0.04, { b: 0 });
        K.pop();
        lantern(K, s * (half - 0.45), 3.5, 0.1, 1.0);
      }
      K.mat(WOOD, 'wood');
      K.sweep(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [Math.cos(a) * (half + 0.3), 4.0 + Math.sin(a) * 0.9, 0]; }), chamferRect(0.3, 0.3, 0.05), { up: [0, 0, 1] });
      K.box(0, 4.05, 0, half * 2 + 0.8, 0.22, 0.24);
      for (const f of [0, Math.PI]) { K.push(0, 0, 0, f); c.sign(F, 'PLAY YARD', 0, 4.35, 0.14, 2.6, 0.6, { bg: '#e0883a', fg: '#fff8e8', edge: '#fff0c0', frame: WOOD, tex: 'wood', f: 0.07, d: 0.08, px: 96 }); K.pop(); }
      egg(K, 0, 5.0, 0, 0.35);
      P.bunting(F, [-half, 3.9, 0], [half, 3.9, 0], 0.25, 10);
    });
    // bunting across the yard
    const tops = [6, 13, 20].map((i) => { const [x, z] = pts[i], y = W.H(x, z); K.mat(WOOD, 'wood'); K.cyl(x, y - 0.3, z, 0.1, 0.08, 4.6, 8); K.mat(0xf6c445, 'plain', FX.gloss); K.ball(x, y + 4.4, z, 0.16, 0.16, 0.16, 8, 5); return [x, y + 4.1, z]; });
    const g = [gx, W.H(gx, gz) + 4.6, gz];
    P.bunting(C, g, tops[1], 0.7, 22); P.bunting(C, tops[0], tops[2], 0.8, 26);

    const put = (x, z, ry, fn, o) => W.prop(C, x, z, ry, 0, fn, { force: true, ...o });
    const inward = (x, z) => face(x, z, cx, cz);
    put(52.3, -70.5, inward(52.3, -70.5), shelter, { box: [1.9, 1.2], ext: 2 });
    put(36.2, -68.5, inward(36.2, -68.5), (K) => trough(K, true), { box: [1.15, 0.5], ext: 1.2 });
    put(37.2, -73.6, inward(37.2, -73.6), (K) => trough(K, false), { box: [1.15, 0.5], ext: 1.2 });
    put(41.0, -64.8, 0.3, hayStack, { box: [1.2, 0.9], ext: 1.5 });
    put(50.6, -75.2, inward(50.6, -75.2) + HP, (K, F) => swing(F), { box: [1.6, 0.8], ext: 1.7 });
    put(45.6, -63.6, -1.75, slide, { box: [0.7, 0.7], ext: 1.2 });
    put(38.6, -65.8, 0.8, seesaw, { box: [1.6, 0.3], ext: 1.5 });
    put(51.2, -66.3, inward(51.2, -66.3) + HP, tunnel, { box: [0.8, 1.2], ext: 1.2 });
    put(44.2, -70.6, 0.4, (K) => beachBall(K, 0.5), { ext: 0.5 }); W.A.circ(44.2, -70.6, 0.45);
    put(38.8, -70.2, 1, (K) => c.pokeBall(K, 0, 0.33, 0, 0.35, { seg: 14 }), { ext: 0.4 });
    put(48.8, -71.4, 0.5, blocks, { ext: 0.6 });
    put(43.0, -75.0, 2, (K) => { K.push(0, 0, 0, 0, 0, 0, 0.6); beachBall(K, 0.5); K.pop(); }, { ext: 0.3 });
    put(45.5, -67.3, 0, (K) => { for (let i = 0; i < 3; i++) { K.mat(TOYS[i], 'plain', FX.gloss); c.hring(K, i * 0.3 - 0.3, 0.06 + i * 0.03, (i % 2) * 0.3, 0.4, 0.05, 16, 5); } }, { ext: 0.6 });
    // scattered straw
    for (let i = 0; i < qn(26); i++) { const [x, z] = E(W.rnd(0, TAU), Math.sqrt(W.R()) * 0.85); K.mat(K.vary(0xe0bc60, 0.1), 'thatch'); K.rbox(x, W.H(x, z) + 0.03, z, 0.5, 0.02, 0.04, 0, W.rnd(0, 3), 0, { b: 0 }); }

    // yard outside the pen
    const yard = (x, z, ry, r, fn, o) => W.prop(C, x, z, ry, r, fn, o);
    yard(52.5, -81.5, 0.4, 0, (K, F) => P.well(F), { ext: 1.4 });
    yard(31.5, -92.5, 0.3, 0, (K) => { P.hayBale(K); K.push(1.5, 0, 0.3, 0.7); P.hayBale(K); K.pop(); K.push(0.7, 1.0, 0.1, 0.2); P.hayBale(K); K.pop(); }, { box: [1.3, 0.8], ext: 1.6 });
    yard(58.5, -84, -1.2, 0, (K) => P.cart(K), { box: [1.4, 0.9], ext: 1.8 });
    yard(61, -92, -HP, 0, (K, F) => P.vegPatch(F, 5, 3.6), { ext: 3 });
    yard(30.5, -85.8, -0.6, 0.2, (K) => P.mailbox(K, GREEN));
    yard(47.5, -81.2, -0.4, 0.25, (K) => P.wateringCan(K), { ext: 0.3 });
    P.laundry(C, [57, -80], [60.5, -75.5]);
    for (let i = 0; i < 7; i++) C.put(56.5 + (i % 2) * 0.6, -98 + i * 1.1, -1.2, (F) => P.sunflower(F.K, 1.7 + (i % 3) * 0.25));
    // stepping stones from the keeper to the gate
    for (let i = 0; i < 4; i++) { const t = 0.35 + i * 0.17, x = kx + (gx - kx) * t + (i % 2 ? 0.3 : -0.3), z = kz + (gz - kz) * t; K.mat(K.vary(0xcfc4ae, 0.08), 'stone'); K.lathe(x, W.H(x, z) - 0.08, z, [[0.5, 0], [0.5, 0.12], [0.42, 0.15], [0, 0.16]], 9); W.mow(x, z, 0.6, 0.6); }
  }, { name: 'paddock' });
  W.take(cx, cz, 9);
  for (let i = 0; i < 12; i++) { const [x, z] = E((i / 12) * TAU, 1.05); W.take(x, z, 2.5); }
  // shade trees behind the pen
  W.add('tree', 60, -66, 1.2, { space: 3, variant: 1 }); W.add('blossom', 52, -58.5, 0.9, { space: 2.5 }); W.add('tree', 40, -58.3, 0.9, { space: 2.5 });
}
