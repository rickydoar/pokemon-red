import { FX, mix, mul, chamferRect, archPts, circlePts, curve, sag } from '../../town/kit.js';
import { PAL, FLOWERS, bush, pot, wall, hole, glass, windowUnit, roundWindow, door, gableRoof, gableFill, coneRoof, lantern, wallLantern, chimney, leaf } from '../../town/parts.js';
import { barrel, crate, mailbox } from '../../town/props.js';
import { CFX } from './mat.js';
import * as c from './common.js';

const { HP, TAU } = c;
const WHITE = 0xf8f4ea, TEAL = 0x2a8494, NAVY = 0x2c4a78, WOOD = 0xb88a5c, DRIFT = 0xa88a70, CORAL = 0xf06a4a, GLOW = 0x60e8ff;

function dish(K, r) {
  K.push(0, 0.6, 0, 0, 0.75);
  K.mat(0xeef0f2, 'plain', CFX.enamel);
  const p = []; for (let i = 0; i <= 6; i++) { const t = i / 6; p.push([t * r, t * t * r * 0.4]); }
  K.lathe(0, 0, 0, p, 20, { crease: 0 });
  K.mat(0xd8dce4, 'plain', CFX.enamel); K.lathe(0, -0.05, 0, p.map(([a, b]) => [a, b]).reverse().map(([a, b], i) => [a, b, 0.9]), 20, { crease: 0 });
  K.mat(CORAL, 'plain', CFX.enamel); c.hring(K, 0, r * 0.4, 0, r, 0.05, 20, 5);
  K.mat(0x6a7280, 'plain', FX.gloss);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; K.rod([Math.cos(a) * r * 0.85, r * 0.3, Math.sin(a) * r * 0.85], [0, r * 0.9, 0], 0.02, 0.02, 4); }
  K.mat(CORAL, 'plain', CFX.pulse); K.ball(0, r * 0.9, 0, 0.1, 0.1, 0.1, 8, 6);
  K.pop();
  K.mat(0x6a7280, 'plain', FX.gloss); K.cyl(0, -0.1, 0, 0.12, 0.1, 0.7, 8);
}

export function seaCottage(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.8, H = 3.8;
  const roof = { col: TEAL, alt: 0x3a9aa8, trim: WHITE, barge: WHITE, under: WOOD, round: 0.6, tw: 0.5, step: 0.4, thick: 0.24, flare: 0.4 };
  c.plinth(K, hw, hd, F0, { gap: 1.0, col: 0xa8a8a4, cols: [0xa8a8a4, 0xb8b0a4, 0x9a9ea4], cap: 0xd8d0c0, row: 0.4 });
  c.posts(K, hw, hd, F0, H, WHITE, 0.3);
  const W = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: WHITE, shutter: NAVY, sw: 0.4, louver: true, curtain: 0xf6d8a0, boxCol: NAVY, ...o });
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 1.4, 1.6, 2.6);
    const ws = i === 0 ? [hole(-2.8, 2.3, 1.4, 1.4), hole(2.8, 2.3, 1.4, 1.4)] : i === 2 ? [hole(-2.2, 2.4, 1.3, 1.3), hole(2.2, 2.4, 1.3, 1.3)] : i === 3 ? [hole(1.6, 2.3, 1.2, 1.4)] : [hole(-1.8, 2.3, 1.2, 1.4)];
    K.mat(0xcfe6ea, 'boards'); wall(K, -w, w, 0, H, i === 0 ? [D, ...ws] : ws);
    if (i === 0) door(K, 0, 0.1, 1.6, 2.6, { col: CORAL, frame: WHITE, wall: 0xcfe6ea, wallTex: 'boards', rise: 0.3 });
    ws.forEach((h, k) => W(h, { lit: (i + k) % 2 === 0, flowers: i === 0 ? FLOWERS[k ? 1 : 3] : null }));
    c.timberFrame(K, w, F0, H, WHITE, [], i === 0 ? 1.0 : 0);
  });
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 3.0, over: 0.8, gover: 0.6, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => {
    K.mat(0xcfe6ea, 'boards'); gableFill(K, R, hd, H, hw);
    K.mat(WHITE, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.2, 0.26, 0.22);
    c.porthole(K, 0, H + 1.1, 0.5, { lit: true, cross: WHITE });
  });
  // porch gable
  const pw = 1.7, dep = 1.5, py = 3.3;
  K.push(0, 0, hd + dep);
  const R2 = c.gableZ(K, { hl: 2, hd: pw, y: py, rise: 2.4, over: 0.45, x0: -0.5, x1: dep + 3.2, barge1: false, rafters: false, sagY: 0, ...roof, rr: 0.18 });
  K.mat(0xcfe6ea, 'boards'); gableFill(K, R2, pw, py, 0);
  for (const s of [-1, 1]) {
    K.face([[s * pw, py - 0.1, 0], [s * pw, py - 0.1, -dep - 0.5], [s * pw, py + 0.1, -dep - 0.5], [s * pw, py + 0.1, 0]], [s, 0, 0]);
    K.mat(WHITE, 'wood'); K.box(s * pw, py / 2, 0, 0.22, py + 0.4, 0.22, { ao: 0.2 });
    K.box(s * pw, py - 0.1, -dep / 2 - 0.3, 0.2, 0.26, dep + 1.0);
    K.sweep(curve([[s * pw, py - 1.0, 0], [s * (pw - 0.15), py - 0.5, 0], [s * (pw - 0.7), py - 0.2, 0]], 5), chamferRect(0.12, 0.12, 0.03), { up: [0, 0, 1] });
    K.mat(PAL.rope, 'rope'); for (let k = 0; k < 4; k++) K.cyl(s * pw, 1.0 + k * 0.08, 0, 0.17, 0.17, 0.07, 8, { b: 0 });
    C.circ(s * pw, hd + dep, 0.16);
  }
  K.mat(WHITE, 'wood'); K.box(0, py - 0.1, 0, pw * 2 + 0.4, 0.28, 0.24);
  K.mat(WOOD, 'planks'); K.box(0, py, -dep / 2, pw * 2, 0.06, dep, { b: 0 });
  c.porthole(K, 0, py + 1.05, 0.42, { lit: true, cross: WHITE });
  c.sign(C, 'SEA COTTAGE', 0, py - 0.05, 0.12, 2.9, 0.5, { bg: '#2c4a78', fg: '#fff3d6', edge: '#f0c060', frame: WHITE, tex: 'wood', r: 0.06, d: 0.08, f: 0.07 });
  K.mat(PAL.iron); K.rod([0, py, -0.8], [0, py - 0.3, -0.8], 0.015, 0.015, 4); lantern(K, 0, py - 0.5, -0.8, 0.9, NAVY);
  K.pop();
  c.steps(K, hd, 2.6, WOOD, { tex: 'wood', mat: NAVY });

  // research turret on the sunny corner
  const tx = hw + 0.2, tz = 1.6, tr = 1.5, th = 7.0;
  K.mat(0xa8a8a4, 'masonry'); K.cyl(tx, -1, tz, tr + 0.15, tr + 0.1, 2.2, 16);
  K.mat(WHITE, 'plaster'); K.lathe(tx, 1.2, tz, [[tr, 0, 0.85], [tr - 0.1, 3], [tr - 0.15, th - 1.2, 0.85]], 20, { crease: 0 });
  K.mat(CORAL, 'plain', CFX.enamel); K.lathe(tx, 4.3, tz, [[tr - 0.08, 0], [tr - 0.1, 0.8]], 20);
  for (const a of [0, 1.2, 2.4]) { K.push(tx, 0, tz, a); K.push(0, 0, tr - 0.14); c.porthole(K, 0, 5.9, 0.38, { lit: true, bolts: false }); if (a < 2) c.porthole(K, 0, 2.8, 0.38, { bolts: false }); K.pop(); K.pop(); }
  K.mat(NAVY, 'plain', CFX.enamel); K.lathe(tx, th - 0.2, tz, [[tr - 0.2, -0.3], [tr + 0.5, 0.1], [tr + 0.5, 0.3], [0, 0.3]], 20);
  c.hring(K, tx, th + 0.95, tz, tr + 0.4, 0.04, 24, 4);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.rod([tx + Math.cos(a) * (tr + 0.4), th + 0.1, tz + Math.sin(a) * (tr + 0.4)], [tx + Math.cos(a) * (tr + 0.4), th + 0.95, tz + Math.sin(a) * (tr + 0.4)], 0.025, 0.025, 4, { top: false }); }
  K.mat(GLOW, 'plain', CFX.pulse); K.cyl(tx, th + 0.1, tz, 0.8, 0.8, 1.3, 12, { top: false });
  K.mat(NAVY, 'plain', FX.gloss); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.rod([tx + Math.cos(a) * 0.83, th + 0.1, tz + Math.sin(a) * 0.83], [tx + Math.cos(a) * 0.83, th + 1.4, tz + Math.sin(a) * 0.83], 0.05, 0.05, 4, { top: false }); }
  c.dome(K, tx, th + 1.5, tz, 1.1, 1.0, { col: TEAL, ribs: 6, rib: WHITE, seg: 18, point: 0.3 });
  K.mat(0xd8dce4, 'plain', FX.gloss); K.rod([tx, th + 2.3, tz], [tx, th + 4.4, tz], 0.05, 0.02, 6);
  for (let k = 0; k < 3; k++) K.rbox(tx, th + 3.0 + k * 0.4, tz, 1.0 - k * 0.25, 0.03, 0.03, 0, k, 0, { b: 0 });
  K.mat(0xff5040, 'plain', CFX.pulse); K.ball(tx, th + 4.45, tz, 0.1, 0.1, 0.1, 8, 6);
  C.circ(tx, tz, tr + 0.1, 9);
  // cable run from turret to roof
  K.mat(0x3a3e48, 'plain'); K.tube(sag([tx - 1, 6.2, tz - 0.8], [0.5, R.top, 0], 0.6, 10), 0.035, 4);

  // satellite dish and anemometer
  K.mat(0x6a7280, 'plain', FX.gloss); K.cyl(-2.6, H + 1.5, 0.8, 0.15, 0.12, 2.2, 8);
  C.spin(-2.6, H + 3.7, 0.8, [0, 1, 0], 0.35, (S) => dish(S, 1.1), 0.8, 0.4);
  K.rod([1.2, R.top - 0.2, 0], [1.2, R.top + 1.3, 0], 0.04, 0.03, 6);
  C.spin(1.2, R.top + 1.3, 0, [0, 1, 0], 4, (S) => {
    for (let i = 0; i < 3; i++) { S.push(0, 0, 0, (i / 3) * TAU); S.mat(0x6a7280, 'plain', FX.gloss); S.rod([0, 0, 0], [0.5, 0, 0], 0.02, 0.02, 4); S.mat(CORAL, 'plain', FX.gloss); S.ball(0.5, 0, 0, 0.12, 0.12, 0.12, 8, 5); S.pop(); }
  });
  // solar panels on the back slope
  for (let i = 0; i < 3; i++) {
    const x = -2.6 + i * 1.5, z = 1.8, y = R.Y(x, z) + 0.45, a = Math.atan2(R.Y(x, z - 0.5) - R.Y(x, z + 0.5), 1);
    K.push(x, y, -z, 0, -a);
    K.mat(0xd8dce4, 'plain', FX.gloss); K.box(0, 0, 0, 1.35, 0.08, 1.8, { b: 0.02 });
    K.mat(0x2a4a9a, 'plain', CFX.dome); K.face([[-0.6, 0.05, -0.82], [0.6, 0.05, -0.82], [0.6, 0.05, 0.82], [-0.6, 0.05, 0.82]], [0, 1, 0]);
    K.mat(0xa8b8d0); for (let k = -1; k <= 1; k++) K.box(0, 0.055, k * 0.4, 1.2, 0.01, 0.02, { b: 0 }); K.box(0, 0.055, 0, 0.02, 0.01, 1.64, { b: 0 });
    K.pop();
  }
  C.smoke.push(chimney(K, -hw - 0.25, -1.4, -0.6, R.top + 0.8, 1.0, 1.3, { col: 0xa8a8a4, cols: [0xa8a8a4, 0xb8b0a4, 0x9a9ea4], cap: 0xd8d0c0, row: 0.4 }));
  C.rect(-hw - 0.25, -1.4, 0.55, 0.7, 0, 8);

  // generator pod and crates
  C.put(-hw - 0.9, 1.2, -HP, (P) => {
    const Q = P.K;
    Q.mat(0xe8e4dc, 'plain', CFX.enamel); Q.box(0, 0.5, 0, 1.6, 1.4, 0.9, { b: 0.1 });
    Q.mat(CORAL, 'plain', CFX.enamel); Q.box(0, 1.25, 0, 1.7, 0.15, 1.0, { b: 0.05 });
    Q.mat(0x3a4050); Q.box(-0.3, 0.75, 0.46, 0.7, 0.45, 0.03, { b: 0 });
    Q.mat(GLOW, 'plain', CFX.lamp); for (let i = 0; i < 3; i++) Q.box(-0.35, 0.88 - i * 0.12, 0.48, 0.5 - i * 0.12, 0.04, 0.02, { b: 0 });
    [0x60ff90, 0xffc040, 0xff5040].forEach((col, i) => { Q.mat(col, 'plain', CFX.pulse); Q.phase = i * 0.3; Q.ball(0.4, 0.9 - i * 0.18, 0.46, 0.05, 0.05, 0.04, 6, 4); });
    P.rect(0, 0, 0.85, 0.5);
  });
  C.put(2.9, hd + 0.8, 0.2, (P) => { crate(P.K, 0.8); P.circ(0, 0, 0.5); });
  C.put(-2.9, hd + 0.7, 0, (P) => { barrel(P.K, 0.9); P.circ(0, 0, 0.35); });
  C.put(-3.8, hd + 0.8, 0, (P) => { pot(P.K, 0, 0, 0, 1.2, FLOWERS[1]); P.circ(0, 0, 0.35); });
  // surfboard leaning on the wall
  K.push(3.9, C.gy(3.9, hd + 0.5), hd + 0.55, 0, -0.22);
  K.mat(0xffc040, 'plain', FX.gloss); K.extrude(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU; return [Math.sin(a) * 0.3, 1.2 + Math.cos(a) * 1.2]; }), -0.04, 0.04);
  K.mat(CORAL, 'plain', FX.gloss); K.box(0, 1.2, 0.045, 0.1, 2.2, 0.01, { b: 0 });
  K.pop();
  // signal flags
  const fx = -hw - 1.2, fz = hd + 1.6, fy = C.gy(fx, fz);
  c.flagPole(C, fx, fy, fz, 5.2, 1.5, 0.9, [NAVY, 0xffffff, CORAL], { pole: WHITE }); C.circ(fx, fz, 0.15);
  c.bunting(C, [fx, fy + 4.0, fz], [-pw, py, hd + dep], 0.6, 8, [CORAL, 0xffc040, NAVY, 0xffffff]);
  return 9;
}
