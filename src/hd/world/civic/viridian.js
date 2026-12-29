import { FX, mix, mul, chamferRect, archPts, circlePts, curve } from '../../town/kit.js';
import { PAL, FLOWERS, bush, pot, wall, hole, glass, windowUnit, archWindow, roundWindow, door, gableRoof, gableFill, coneRoof, lantern, wallLantern, chimney, flowerBox } from '../../town/parts.js';
import { bench, mailbox, wateringCan, barrel } from '../../town/props.js';
import { CFX } from './mat.js';
import * as c from './common.js';

const { HP, TAU } = c;
const EVER = 0x2f7a50, WOOD = 0x8a5a38, CREAM = 0xf8ecd0, WHITE = 0xfff8ea, STONES = [0xc2b49e, 0xcdbb9e, 0xb0a89c];

function clock(K, x, y, r) {
  K.push(x, y, 0.05);
  c.disc(K.mat(0xfff8e8), 0, 0, 0, r, 0.06, 24, 0);
  K.mat(PAL.brass, 'plain', FX.gloss); K.torus(0, 0, 0.08, r + 0.04, 0.09, 24, 6);
  K.mat(PAL.iron); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.rbox(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 0.08, i % 3 ? 0.08 : 0.14, 0.045, 0.02, 0, 0, a, { b: 0 }); }
  K.rbox(r * 0.2, r * 0.15, 0.1, r * 0.55, 0.07, 0.03, 0, 0, 0.65, { b: 0 }); K.rbox(-r * 0.15, r * 0.28, 0.11, r * 0.7, 0.05, 0.03, 0, 0, 2.05, { b: 0 });
  K.pop();
}
const chalk = {
  id: 'chalk', bg: '#2f4a40', art(g, w, h, font) {
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = font('round', h * 0.2); g.fillText('TYPES 101', w / 2, h * 0.2);
    const cols = ['#ff9a7a', '#9ae08a', '#8ac8ff'], names = ['FIRE', 'LEAF', 'WATER'];
    cols.forEach((col, i) => { const a = -HP + (i / 3) * TAU, x = w / 2 + Math.cos(a) * w * 0.27, y = h * 0.64 + Math.sin(a) * h * 0.2; g.strokeStyle = col; g.lineWidth = 5; g.beginPath(); g.arc(x, y, h * 0.14, 0, 7); g.stroke(); g.fillStyle = col; g.font = font('sans', h * 0.075); g.fillText(names[i], x, y); });
  },
};

// ================================================================ Trainer School
export function school(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.6, M = 3.8, H = 6.6;
  const st = { wall: CREAM, timber: WOOD, trim: WHITE, roof: 0x3f8a58, roof2: 0x58a060, barge: WHITE, round: 0.7 };
  c.plinth(K, hw, hd, F0, { gap: 1.25, cols: STONES, col: STONES[0] });
  c.posts(K, hw, hd, F0, H, WOOD);
  const W = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: WHITE, cols: 2, rows: 3, ...o });
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 1.55, 2.0, 2.9), xs = i === 0 ? [-2.6, 2.6] : [-1.8, 1.8];
    const lo = xs.map((x) => hole(x, 2.3, i === 0 ? 1.4 : 1.5, 1.7)), up = (i === 0 ? [-2.6, 0, 2.6] : xs).map((x) => hole(x, M + 1.45, i === 0 ? 1.3 : 1.5, 1.5));
    K.mat(CREAM, 'plaster'); wall(K, -w, w, 0, M, i === 0 ? [D, ...lo] : lo); wall(K, -w, w, M, H, up, [0.9, 1, 0.72]);
    if (i === 0) door(K, 0, 0.1, 2.0, 2.9, { double: true, col: 0xb8503a, frame: WOOD, wall: CREAM, rise: 0.4 });
    lo.forEach((h, k) => W(h, { lit: (i + k) % 2 === 0, flowers: i === 0 ? FLOWERS[k] : null, boxCol: EVER }));
    up.forEach((h, k) => W(h, { lit: (i + k) % 3 === 1, shutter: i === 0 ? null : EVER, sw: 0.38, louver: true, rows: 2 }));
    c.timberFrame(K, w, F0, H, WOOD, i === 0 ? [] : [0], i === 0 ? 1.25 : 0);
    K.mat(WOOD, 'wood'); K.box(0, M, 0.1, w * 2 + 0.4, 0.3, 0.3, { skip: 'z' });
    if (i === 0) for (const s of [-1, 1]) { K.box(s * 1.3, (M + H) / 2, 0.06, 0.22, H - M, 0.18, { skip: 'z' }); }
    else for (const s of [-1, 1]) { c.brace(K, s * 0.1, M + 0.15, s * 0.7, M + 1.2); }
  });
  const roof = { col: st.roof, alt: st.roof2, trim: WOOD, barge: WHITE, round: 0.7, tw: 0.55, step: 0.42, thick: 0.24 };
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 3.0, over: 0.7, gover: 0.6, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => {
    K.mat(CREAM, 'plaster'); gableFill(K, R, hd, H, hw);
    K.mat(WOOD, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.2, 0.26, 0.22); for (const s of [-1, 1]) c.brace(K, s * 2.4, H + 0.1, s * 0.9, H + 1.5);
    roundWindow(K, 0, H + 1.1, 0.55, { trim: WHITE, frame: WOOD, spokes: true, lit: i === 3 });
  });
  // front cross gable with the clock
  K.push(0, 0, hd);
  const R2 = c.gableZ(K, { hl: 1.5, hd: 1.7, y: H, rise: 2.3, over: 0.4, x0: -0.5, x1: 3.2, barge1: false, rafters: false, sagY: 0, ...roof, rr: 0.18 });
  K.mat(CREAM, 'plaster'); gableFill(K, R2, 1.7, H, 0);
  clock(K, 0, H + 0.85, 0.6);
  // entrance canopy and sign
  c.leanTo(K, 0, 3.2, 3.35, 1.2, 0.35, { ...roof, trim: WHITE, under: WOOD });
  for (const s of [-1, 1]) wallLantern(K, s * 1.5, 2.4);
  K.pop();
  // freestanding sign over the path? put it on the canopy fascia as a board
  K.push(0, 0, hd + 1.27); c.sign(C, 'TRAINER SCHOOL', 0, 3.35, 0, 3.3, 0.55, { bg: '#2a6a46', fg: '#fff3d6', edge: '#f0c060', frame: WOOD, tex: 'wood', r: 0.05, d: 0.08, f: 0.07 }); K.pop();

  // bell cupola
  const by = R.top - 0.5;
  K.mat(WHITE, 'boards'); K.box(0, by + 0.6, 0, 1.9, 1.6, 1.9, { b: 0.05 });
  K.mat(WOOD, 'wood'); K.box(0, by + 1.45, 0, 2.2, 0.2, 2.2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * 0.8, by + 2.3, sz * 0.8, 0.2, 1.7, 0.2);
  K.box(0, by + 3.1, 0, 2.0, 0.22, 2.0);
  C.spin(0, by + 2.95, 0, [1, 0, 0], 2.2, (S) => { S.mat(PAL.brass, 'plain', FX.gloss); S.lathe(0, -0.95, 0, [[0, 0.1], [0.45, 0], [0.48, 0.08], [0.32, 0.3], [0.26, 0.7], [0.1, 0.85], [0.06, 0.95]], 14); }, 0.25);
  coneRoof(K, 0, by + 3.25, 0, 1.75, 1.9, { col: st.roof, alt: st.roof2, seg: 4, flat: true, a0: Math.PI / 4, tw: 0.45, step: 0.34, round: 0.7, flare: 0.3, lite: true });
  c.flagPole(C, 0, by + 5.4, 0, 1.4, 1.4, 0.7, [0xe8503e, 0xffffff], { r: 0.05 });
  C.smoke.push(chimney(K, -2.8, -1.6, H, R.top + 1.0, 0.9, 0.9, { col: 0xc0705a, cols: [0xc4705a, 0xb86450, 0xcc8062] }));
  c.steps(K, hd, 2.6, PAL.stoneWarm, { mat: EVER });

  // chalkboard easel, bunting, garden
  C.put(2.9, hd + 1.3, -0.25, (P) => {
    P.K.mat(WOOD, 'wood'); for (const s of [-1, 1]) P.K.beam([s * 0.6, 0, 0.2], [s * 0.5, 1.9, 0], 0.08);
    P.K.beam([0, 0, -0.5], [0, 1.8, 0], 0.07);
    P.K.push(0, 1.25, 0.1, 0, -0.1); c.sign(P, '', 0, 0, 0, 1.3, 1.0, { ...chalk, frame: WOOD, tex: 'wood', r: 0.03, d: 0.06, f: 0.07, px: 256 }); P.K.pop();
    P.circ(0, 0, 0.6);
  });
  c.planter(C, -2.8, hd + 0.55, 2.0, 0.6, { col: WOOD, tex: 'wood', cap: EVER, flowers: FLOWERS[1] });
  c.flagPole(C, -5.0, 0, hd + 1.5, 5.5, 1.6, 0.9, [EVER, 0xf0c050, EVER]); C.circ(-5.0, hd + 1.5, 0.15);
  c.bunting(C, [-5.0, 4.3, hd + 1.5], [-1.6, 3.4, hd + 1.2], 0.5, 8, [0xe8503e, 0xf6c445, 0x4a90d8, 0x6ab86a]);
  c.facade(K, 1, hw, hd, () => c.ivy(K, 0, 0.4, 5.5, 0.9));
  C.put(hw + 0.9, 0.5, HP, (P) => { bench(P.K); P.rect(0, 0, 1, 0.35); });
  return 10;
}

// ================================================================ Viridian house
export function cottageHome(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.6, H = 3.5;
  const st = { wall: 0xf6e8c4, timber: 0x7a5236, trim: WHITE, roof: 0xd08a34, roof2: 0xe0a040, barge: 0x7a5236, round: 0.9, arch: 0.04, flowers: FLOWERS[2] };
  const roof = { col: st.roof, alt: st.roof2, trim: st.timber, round: 0.9, arch: 0.04, tw: 0.5, step: 0.4, thick: 0.28, flare: 0.55 };
  c.plinth(K, hw, hd, F0, { gap: 0.95, cols: STONES, col: STONES[0] });
  c.posts(K, hw, hd, F0, H, st.timber);
  const W = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: WHITE, shutter: EVER, sw: 0.4, curtain: 0xf0c8d8, boxCol: EVER, ...o });
  c.facade(K, 0, hw, hd, (w) => {
    const D = hole(0, 1.35, 1.5, 2.5), ws = [hole(-2.5, 2.1, 1.2, 1.3), hole(2.5, 2.1, 1.2, 1.3)];
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, H, [D, ...ws]);
    door(K, 0, 0.1, 1.5, 2.5, { col: 0x7a5a9a, frame: st.timber, wall: st.wall, rise: 0.6 });
    W(ws[0], { lit: true, flowers: FLOWERS[2] }); W(ws[1], { flowers: FLOWERS[0] });
    c.timberFrame(K, w, F0, H, st.timber, [], 0.95);
  });
  for (const i of [1, 2, 3]) c.facade(K, i, hw, hd, (w) => {
    const ws = (i === 3 ? [1.4] : [-1.7, 1.7]).map((x) => hole(x, 2.1, 1.1, 1.3));
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, H, ws);
    ws.forEach((h, k) => W(h, { lit: k === 1, flowers: i === 1 ? FLOWERS[1] : null }));
    c.timberFrame(K, w, F0, H, st.timber, [0]);
    if (i === 2) c.ivy(K, 3.2, 0.3, 3.2, 0.9);
  });
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 3.4, over: 0.8, gover: 0.6, sagY: 0.2, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => {
    K.mat(st.wall, 'plaster'); gableFill(K, R, hd, H, hw);
    K.mat(st.timber, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.2, 0.26, 0.22); K.box(0, H + 2.2, 0.06, 2.6, 0.18, 0.16);
    for (const s of [-1, 1]) K.box(s * 0.9, H + 1.1, 0.06, 0.18, 2.2, 0.16);
    roundWindow(K, 0, H + 1.15, 0.5, { trim: WHITE, frame: st.timber, lit: i === 1, spokes: true });
  });
  for (const s of [-1, 1]) { K.push(s * 2.2, H + 0.75, 2.4); c.dormer(K, st, 1.6, 1.4, 2.6, s > 0); K.pop(); }
  // rose-covered arbour over the door
  K.push(0, 0, hd);
  for (const s of [-1, 1]) {
    K.mat(WHITE, 'wood'); K.box(s * 1.3, 1.4, 1.1, 0.16, 2.8, 0.16); K.box(s * 1.3, 1.4, 0.3, 0.14, 2.8, 0.14);
    for (let k = 0; k < 5; k++) K.box(s * 1.3, 0.5 + k * 0.5, 0.7, 0.05, 0.06, 0.8, { b: 0 });
    C.rect(s * 1.3, hd + 0.7, 0.12, 0.5);
  }
  for (const z of [0.3, 1.1]) { K.mat(WHITE, 'wood'); K.sweep(Array.from({ length: 11 }, (_, k) => { const a = (k / 10) * Math.PI; return [Math.cos(a) * 1.3, 2.75 + Math.sin(a) * 0.6, z]; }), chamferRect(0.14, 0.14, 0.03), { up: [0, 0, 1] }); }
  for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI; bush(K, Math.cos(a) * 1.35, 2.85 + Math.sin(a) * 0.6, 0.75 + K.rnd(-0.3, 0.3), 0.34, { n: 2, flowers: [0xff6a8a, 0xffa0b8, 0xffffff], nf: 5 }); }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) bush(K, s * 1.38, 0.6 + k * 0.6, 1.0 + K.rnd(-0.2, 0.1), 0.24, { n: 2, flowers: [0xff6a8a, 0xffa0b8], nf: 3 });
  lantern(K, 0, 2.95, 0.7, 0.8);
  K.pop();
  const sc = { cols: STONES, col: STONES[0], row: 0.36 };
  chimney(K, -hw - 0.3, -1.3, -0.3, 2.8, 1.0, 1.8, { ...sc, bare: true });
  C.smoke.push(chimney(K, -hw - 0.2, -1.3, 2.8, 7.6, 0.95, 1.1, sc));
  C.rect(-hw - 0.3, -1.3, 0.55, 0.95, 0, 8);
  c.steps(K, hd, 2.2);
  for (const s of [-1, 1]) { bush(K, s * 2.7, 0.4, hd + 0.6, 0.6, { sx: 1.6, flowers: FLOWERS[s < 0 ? 1 : 3], nf: 14 }); C.rect(s * 2.7, hd + 0.5, 1.0, 0.4); }
  // napping hammock-side touches
  C.put(hw + 1.0, -0.5, HP, (P) => { bench(P.K); P.K.mat(0x8a6ab0, 'cloth'); P.K.ball(0.5, 0.62, 0, 0.3, 0.12, 0.22, 8, 5); P.rect(0, 0, 1, 0.35); });
  C.put(2.0, hd + 2.2, 0, (P) => { mailbox(P.K, 0x4a8a5a); P.circ(0, 0, 0.2); });
  C.put(-1.8, hd + 1.5, 0.6, (P) => wateringCan(P.K));
  C.put(-hw - 0.6, 2.4, 0, (P) => { barrel(P.K, 0.9); P.circ(0, 0, 0.35); });
  return 7;
}
