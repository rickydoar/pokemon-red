import { archPts, roundRect } from '../../../../hd/town/kit.js';
import { lantern, windowUnit } from '../../../../hd/town/parts.js';
import { flag } from '../../../../hd/town/props.js';
import { hipRoof, dome } from '../../../../hd/world/civic/common.js';
import { gateway } from '../../../build/props.js';
import { MARK } from '../layout/city.js';
import { FX, CFX, COL, RAINBOW, HP, seg, curve, iron, gold, glaze, stone, lampGlow, bx, scroll, finial, crest, plaque, solo } from './city-kit.js';
import { globe, railing, pier, urnModel, crown, bike } from './city-props.js';

// The ornamental city gate and the three ways out of the area.

const both = (K, fn) => { for (const r of [0, Math.PI]) { K.push(0, 0, 0, r); fn(); K.pop(); } };

/** One leaf of a wrought-iron gate, hinged at the origin and reaching along +X. */
function leaf(K, w, h) {
  iron(K);
  bx(K, 0.05, h / 2, 0, 0.1, h, 0.1); bx(K, w, h / 2, 0, 0.08, h, 0.08);
  for (const y of [0.15, 0.9, h - 0.4]) bx(K, w / 2, y, 0, w, 0.07, 0.07);
  const n = Math.round(w / 0.28);
  for (let i = 1; i < n; i++) { const u = (i / n) * w, t = h + Math.sin((i / n) * Math.PI) * 0.35; bx(K, u, t / 2, 0, 0.04, t, 0.04); }
  for (let i = 0; i < 3; i++) K.torus(((i + 0.5) * w) / 3, 0.52, 0, 0.3, 0.025, 12, 4);
  gold(K); for (let i = 1; i < n; i++) K.lathe((i / n) * w, h + Math.sin((i / n) * Math.PI) * 0.35, 0, [[0.02, 0], [0.06, 0.08], [0, 0.26]], 4);
}

export function cityGate(X) {
  const [gx, gz] = MARK.gate, y0 = X.h(gx, gz), S = 5.4, H = 5.2;
  X.put(gx, gz, HP, (K, C) => {
    for (const s of [-1, 1]) {
      const x = s * S;
      stone(K, COL.stoneDark); K.box(x, 0.1, 0, 2.1, 1.4, 2.1, { b: 0.06, ao: 0.25, skip: 'y' });
      stone(K, COL.stone, 'masonry'); K.box(x, H / 2 + 0.4, 0, 1.7, H - 0.8, 1.7, { b: 0.04, ao: 0.15, skip: 'yY' });
      stone(K, COL.cream);
      for (let i = 0; i < 6; i++) for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(x + a * 0.72, 1.15 + i * 0.68, b * 0.72, i % 2 ? 0.4 : 0.55, 0.34, i % 2 ? 0.55 : 0.4, { b: 0.03 });
      K.box(x, H + 0.1, 0, 2.1, 0.25, 2.1, { b: 0.05 }); K.box(x, H + 0.35, 0, 2.3, 0.22, 2.3, { b: 0.06 }); K.box(x, H + 0.65, 0, 1.5, 0.4, 1.5, { b: 0.05 });
      both(K, () => {
        glaze(K, COL.jadeDeep); K.push(x, 1.6, 0.85); K.extrude(archPts(0.9, 2.8, 0.45, 8), 0, 0.04, { b: 0, back: false }); K.pop();
        crest(K, x, 3.6, 0.89, 0.34, COL.gold, COL.white);
        gold(K); bx(K, x, 2.6, 0.9, 0.06, 1.4, 0.03);
      });
      // cupola with a lamp
      for (let i = 0; i < 4; i++) { const a = i * HP + HP / 2; stone(K, COL.cream); K.cyl(x + Math.cos(a) * 0.6, H + 0.85, Math.sin(a) * 0.6, 0.1, 0.09, 1.3, 8); }
      globe(K, x, H + 1.5, 0, 0.3);
      dome(K, x, H + 2.25, 0, 0.85, 1.1, { col: COL.jadeDeep, ribs: 8, rib: COL.gold, base: COL.cream, onion: 0.12, point: 0.3, seg: 20 });
      finial(K, x, H + 3.3, 0, 1.6);
      // open gate leaves folded back along the road
      K.push(s * (S - 0.95), 0.1, -0.9, HP); leaf(K, 3.2, 2.8); K.pop();
      // flanking wing walls
      const wx = s * (S + 3.4);
      stone(K, COL.stone, 'masonry'); K.box(wx, 0.3, 0, 5, 1.4, 0.6, { b: 0.04, ao: 0.2, skip: 'y' });
      stone(K, COL.cream); K.box(wx, 1.05, 0, 5.1, 0.14, 0.75, { b: 0.04 });
      railing(K, [s * (S + 1), 1.1, 0], [s * (S + 5.6), 1.1, 0], 1.5, { spear: true, scrolls: true });
      const ty = pier(K, s * (S + 6), 0, 0.9, 2.6, null);
      const uy = urnModel(K, s * (S + 6), ty + 0.1, 0, 1.1); crown(X, K, s * (S + 6), uy, 0, 'flowers', 'rose', 1.1);
      for (const f of [-1, 1]) { K.push(s * (S + 1.9), C.gy(s * (S + 1.9), f * 1.6), f * 1.6); const u2 = urnModel(K, 0, 0, 0, 1.1); crown(X, K, 0, u2, 0, 'cone', 'rose', 1.1); K.pop(); }
    }
    // iron overthrow
    const span = S - 0.85, arcY = (u, lift) => H - 0.4 + Math.cos(u * HP) * lift;
    const arcP = (lift, off = 0) => Array.from({ length: 17 }, (_, i) => { const u = i / 8 - 1; return [u * span, arcY(u, lift) + off, 0]; });
    iron(K);
    K.tube(arcP(1.6), 0.08, 6); K.tube(arcP(2.6, 0.3), 0.08, 6);
    for (let i = -7; i <= 7; i++) { const u = i / 8; K.rod([u * span, arcY(u, 1.6), 0], [u * span, arcY(u, 2.6) + 0.3, 0], 0.03, 0.03, 4, { top: false }); }
    for (const s of [-1, 1]) {
      scroll(K, s * span, H - 1.8, 0, 0.7, -s, 0, 1.2, 0.04);
      K.tube(curve([[s * span, H - 2.2, 0], [s * (span - 0.3), H - 0.6, 0], [s * (span - 1.6), arcY(0.65, 1.6), 0]], 8), 0.05, 5);
      scroll(K, s * 1.3, arcY(0.3, 2.6) + 0.3, 0, 0.45, s, -HP, 1.2, 0.035);
    }
    // rainbow crest over the name
    const cy = arcY(0, 2.6) + 0.3;
    RAINBOW.forEach((c, i) => { glaze(K, c); K.torus(0, cy, 0, 1.75 - i * 0.13, 0.07, seg(20, 12), 5, Math.PI); });
    both(K, () => {
      plaque(C, 'CELADON CITY', 0, arcY(0, 2.1) + 0.15, 0.08, 4.4, 0.85, { px: 128 });
      crest(K, 0, cy + 0.45, 0.02, 0.5, COL.gold, COL.jadeDeep, 0.06);
    });
    finial(K, 0, cy + 1.8, 0, 1.5);
    // garlands
    const g = arcP(2.6, 0.35).map((p) => K.world(...p).toArray());
    X.flora.wrap(g.slice(0, 6), 0.22, { pal: 7, bloom: 'rose', nb: 0.5 }); X.flora.wrap(g.slice(11), 0.22, { pal: 7, bloom: 'rose', nb: 0.5 });
    for (const s of [-1, 1]) X.flora.wrap([[s * (S - 0.9), 0.5, 0.95], [s * (S - 0.7), 2.5, 0.95], [s * (S - 0.9), H - 0.3, 0.9]].map((p) => K.world(...p).toArray()), 0.2, { pal: 7, bloom: 'blush', nb: 0.4 });
  }, { y: y0 });
  // local +X maps to world -Z
  for (const s of [-1, 1]) {
    X.rect(gx, gz - s * S, 1.0, 1.0, 0, 7);
    X.rect(gx, gz - s * (S + 3.6), 0.4, 2.8);
    X.rect(gx - 2.5, gz - s * (S - 0.95), 1.6, 0.1);
    for (const f of [-1, 1]) X.circ(gx + f * 1.6, gz - s * (S + 1.9), 0.45);
  }
}

// ---------------- exits ----------------
// Each is authored with +Z facing into the area.

function saffronGate(K, C, p) {
  const S = 3.4, H = 4.6, wall = 0xf0e2c4, roof = 0xd89a2a, trim = 0x8a5a2a;
  for (const s of [-1, 1]) {
    const x = s * (S + 2.2);
    stone(K, 0xb8a890); K.box(x, -0.4, -1.5, 4.8, 2.0, 6.4, { b: 0.05, ao: 0.2 });
    K.mat(wall, 'plaster'); K.box(x, 2.6, -1.5, 4.4, 4.2, 6, { b: 0.04, ao: 0.15 });
    K.mat(roof, 'plain', CFX.enamel); bx(K, x, 1.0, -1.5, 4.46, 0.5, 6.06); bx(K, x, 4.4, -1.5, 4.5, 0.3, 6.1);
    K.mat(COL.white, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(x + a * 2.2, 2.6, -1.5 + b * 3, 0.35, 4.2, 0.35, { b: 0.03 });
    K.push(x, 0, 1.5); windowUnit(K, 0, 2.7, 2.2, 1.5, { flat: true, lit: true, trim: trim, cols: 3 }); K.pop();
    K.push(s * S, 0, -1.5, -s * HP); windowUnit(K, 0, 2.6, 2.6, 1.4, { flat: true, lit: true, trim: trim, cols: 3 }); K.mat(trim, 'wood'); K.box(0, 1.8, 0.25, 2.9, 0.1, 0.5); K.pop();
    K.push(x, 0, 1.5); wallLamp(K, s * 1.6, 3.2); K.pop();
    C.rect(x, -1.5, 2.3, 3.1, 0, 7);
  }
  // lintel and roof over the passage
  K.mat(wall, 'plaster'); K.box(0, H + 0.6, -1.5, S * 2 + 9.2, 1.4, 6.2, { b: 0.05 });
  K.mat(trim, 'planks'); K.face([[-S, H - 0.11, -4.5], [S, H - 0.11, -4.5], [S, H - 0.11, 1.5], [-S, H - 0.11, 1.5]], [0, -1, 0], 0.7);
  K.push(0, 0, -1.5); hipRoof(K, S + 5.3, 3.9, H + 1.4, 2.4, { col: roof, alt: 0xe8b040, ridge: 0xa86a20, trim: COL.white, flare: 0.3 }); K.pop();
  plaque(C, 'SAFFRON CITY', 0, H + 0.6, 1.65, 5.2, 0.95, { bg: '#8a4a1a', fg: '#fff0c8', px: 128 });
  // road through and a dark backdrop
  tarmac(K, C, S, 3, -24, 0xf0e0a0);
  // a bright glimpse of the city at the end of the passage
  K.mat(0xc8d8e8, 'plain', CFX.room); K.face([[-S, -0.5, -4.4], [S, -0.5, -4.4], [S, H, -4.4], [-S, H, -4.4]], [0, 0, 1]);
  for (const [x, w, h, c] of [[-2.6, 1.6, 3.2, 0xd8b890], [-0.9, 1.4, 4.0, 0xb8c0d0], [0.8, 1.8, 3.4, 0xe0c8a0], [2.6, 1.6, 2.6, 0xc0b0a0]]) { K.mat(c, 'plain', CFX.room); K.face([[x - w / 2, 0.6, -4.35], [x + w / 2, 0.6, -4.35], [x + w / 2, h, -4.35], [x - w / 2, h, -4.35]], [0, 0, 1]); }
  K.mat(0x8a8a94, 'plain', CFX.room); K.face([[-S, -0.5, -4.3], [S, -0.5, -4.3], [S, 0.9, -4.3], [-S, 0.9, -4.3]], [0, 0, 1]);
  lampGlow(K); for (const z of [0, -3]) K.box(0, H - 0.18, z, 1.6, 0.12, 0.4, { b: 0 });
  // barrier post; the arm itself is a separate mesh
  K.mat(0x4a5060, 'plain', FX.gloss); K.box(-S + 0.4, 0.6, 2.0, 0.5, 1.3, 0.5, { b: 0.04 });
  K.box(S - 0.4, 0.5, 2.0, 0.15, 1.1, 0.15, { b: 0.02 });
  // the guard's empty flask
  K.mat(0x3a8a78, 'plain', FX.gloss); K.cyl(-S + 0.4, 1.25, 2.0, 0.09, 0.09, 0.3, 8); K.mat(0xd0d0d8, 'plain', FX.gloss); K.cyl(-S + 0.4, 1.55, 2.0, 0.08, 0.07, 0.1, 8);
  // distant towers of Saffron
  for (const [x, z, w, h] of [[-16, -40, 7, 20], [-4, -50, 9, 32], [9, -42, 7, 24], [20, -52, 8, 18]]) {
    const g = C.gy(x, z);
    K.mat(0xd8c8b0, 'plain'); bx(K, x, g + h / 2 - 3, z, w, h + 6, w, { ao: 0.3 }); bx(K, x, g + h + 2, z, w * 0.65, 4, w * 0.65);
    K.mat(0x7a9ac0, 'plain', CFX.dome); for (let y = 6; y < h - 1; y += 3) bx(K, x, g + y, z + w / 2 + 0.05, w * 0.78, 1.3, 0.1);
    K.mat(roof, 'plain'); bx(K, x, g + h, z, w + 0.5, 0.7, w + 0.5); K.cyl(x, g + h + 4, z, 0.3, 0.05, 5, 5);
  }
  const arm = solo((A) => {
    for (let i = 0; i < 10; i++) { A.mat(i % 2 ? 0xffffff : 0xe8402e, 'plain'); bx(A, 0.3 + i * 0.6, 0, 0, 0.6, 0.16, 0.12); }
    A.mat(0x4a5060); bx(A, -0.4, 0, 0, 0.6, 0.3, 0.25);
  });
  arm.position.copy(K.world(-S + 0.4, 1.1, 2.32)); arm.rotation.order = 'YXZ'; arm.rotation.y = p.yaw;
  C.add(arm);
  C.area.cityBarrier = arm;
}
/** Tarmac following the ground, with lane markings. */
function tarmac(K, C, hw, z0, z1, line) {
  const n = Math.ceil((z0 - z1) / 1.5), strip = (a, b, za, zb, lift, m) => K.grid(2, m, (u, v) => { const x = a + (b - a) * u, z = za + (zb - za) * v; return [x, C.gy(x, z) + lift, z]; }, { n: () => [0, 1, 0], su: b - a, sv: Math.abs(zb - za) });
  K.mat(0x62666e, 'stone'); strip(-hw, hw, z0, z1, 0.06, n);
  K.mat(line); for (let z = z0 - 0.5; z > z1 + 1.6; z -= 3) strip(-0.1, 0.1, z, z - 1.5, 0.09, 1);
  K.mat(0xf4f4f0); for (const s of [-1, 1]) strip(s * (hw - 0.5) - 0.07, s * (hw - 0.5) + 0.07, z0, z1, 0.09, n);
}
function wallLamp(K, x, y) { iron(K); K.rod([x, y, 0], [x, y, 0.4], 0.03, 0.03, 4); lantern(K, x, y - 0.3, 0.4, 1.3); }

function route5Gate(K, C) {
  const S = 3.6, wood = 0x9a6a44, dark = 0x6e4a32;
  for (const s of [-1, 1]) {
    stone(K, 0xb0a490, 'masonry'); K.box(s * S, 0.2, 0, 1.3, 1.8, 1.3, { b: 0.08, ao: 0.3 });
    K.mat(wood, 'wood'); K.box(s * S, 3.0, 0, 0.55, 4.2, 0.55, { b: 0.06, ao: 0.2 });
    K.mat(dark, 'wood'); K.beam([s * S, 3.6, 0], [s * (S - 1.3), 4.9, 0], 0.25, 0.25);
    iron(K); K.rod([s * (S - 0.2), 3.4, 0.2], [s * (S - 0.8), 3.4, 0.6], 0.03, 0.03, 4);
    lantern(K, s * (S - 0.8), 3.0, 0.6, 1.6);
    // wing fence
    for (let i = 1; i <= 3; i++) { const x = s * (S + i * 2.2), y = C.gy(x, 0); K.mat(dark, 'wood'); K.box(x, y + 0.5, 0, 0.22, 1.8, 0.22, { b: 0.03 }); }
    for (const h of [0.6, 1.1]) { K.mat(wood, 'wood'); K.beam([s * S, h, 0], [s * (S + 6.6), C.gy(s * (S + 6.6), 0) + h, 0], 0.1, 0.16); }
    // flower trough at the foot
    K.mat(dark, 'planks'); K.box(s * S, 0.3, 1.1, 1.4, 0.6, 0.6, { b: 0.03 });
    for (let i = 0; i < 5; i++) { K.mat(0x4f9a3c, 'leaf', FX.leaf); K.ball(s * S - 0.5 + i * 0.25, 0.7, 1.1, 0.22, 0.2, 0.24, 7, 4); K.mat([0xffc22a, 0xff7a9a, 0xffffff][i % 3]); K.ball(s * S - 0.5 + i * 0.25, 0.9, 1.15, 0.1, 0.07, 0.1, 6, 3); }
    C.circ(s * S, 0, 0.7); C.rect(s * (S + 3.3), 0, 3.3, 0.15);
  }
  K.mat(wood, 'wood'); K.box(0, 5.0, 0, S * 2 + 2, 0.5, 0.6, { b: 0.06 });
  K.mat(dark, 'wood'); K.box(0, 5.5, 0, S * 2 + 1, 0.3, 0.4, { b: 0.04 });
  for (const f of [-1, 1]) { K.mat(0x5a8a4a, 'shingle'); K.rbox(0, 5.95, f * 0.6, S * 2 + 2.6, 0.18, 1.5, f * 0.55, 0, 0, { b: 0.03 }); }
  K.mat(dark, 'wood'); K.rod([-S - 1.4, 6.38, 0], [S + 1.4, 6.38, 0], 0.14, 0.14, 8, { bottom: true });
  iron(K); for (const s of [-1, 1]) K.rod([s * 1.3, 4.8, 0], [s * 1.3, 4.5, 0], 0.025, 0.025, 4);
  plaque(C, 'ROUTE 5', 0, 4.1, 0, 3.2, 0.8, { frame: dark, bg: '#6a4028', fg: '#fff0d0', px: 128 });
  // leafy garland over the beam
  for (let i = 0; i < 26; i++) {
    const t = i / 25, x = (t * 2 - 1) * (S + 0.6), y = 5.25 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.35;
    K.mat(K.vary(0x5a9a40, 0.15), 'leaf', FX.leaf); K.ball(x, y, 0.4, 0.3, 0.24, 0.2, 7, 4, { wob: 0.15 });
    if (i % 2) { K.mat(i % 4 === 1 ? 0xffd040 : 0xfff4e8); K.ball(x, y, 0.6, 0.1, 0.1, 0.06, 6, 3); }
  }
}

function cyclingGate(K, C) {
  const S = 4.2, H = 5.4, blue = 0x2a78c8, red = 0xe8503a;
  for (const s of [-1, 1]) {
    stone(K, 0xb8b8b8); K.box(s * S, 0, 0, 1.4, 1.6, 1.4, { b: 0.06, ao: 0.2 });
    // lattice pylon
    glaze(K, COL.white);
    for (const a of [-0.35, 0.35]) for (const b of [-0.35, 0.35]) K.rod([s * S + a, 0.8, b], [s * S + a * 0.6, H + 1.6, b * 0.6], 0.09, 0.07, 6);
    glaze(K, blue);
    for (let i = 0; i < 5; i++) { const y = 1 + i * 1.1, k = 0.35 - i * 0.025; for (const b of [-1, 1]) K.rod([s * S - k, y, b * k], [s * S + k, y + 1.1, b * k], 0.04, 0.04, 4, { top: false }); }
    glaze(K, red); K.cyl(s * S, H + 1.6, 0, 0.4, 0.3, 0.3, 10);
    iron(K); K.cyl(s * S, H + 1.9, 0, 0.05, 0.04, 2.2, 6);
    C.W.push(s * S, H + 3.6, 0); flag(C.W, 1.8, 0.9, s > 0 ? red : blue, { pennant: true }); C.W.pop();
    // guard rail running off down the road
    const rail = []; for (let z = -1; z >= -28; z -= 3) rail.push([s * (S - 0.3), C.gy(s * (S - 0.3), z), z]);
    K.mat(0x8a9098); for (const [x, y, z] of rail) bx(K, x, y + 0.3, z, 0.14, 1.2, 0.14);
    K.mat(0xd0d4dc, 'plain', FX.gloss); K.sweep(rail.map(([x, y, z]) => [x, y + 0.8, z]), [[-0.05, -0.15], [0.05, -0.15], [0.05, 0.15], [-0.05, 0.15]]);
    C.circ(s * S, 0, 0.75);
  }
  // truss
  glaze(K, COL.white);
  for (const y of [H, H + 1.3]) for (const b of [-0.25, 0.25]) K.rod([-S, y, b], [S, y, b], 0.08, 0.08, 6);
  for (let i = 0; i < 8; i++) { const x = -S + (i * S) / 4; K.rod([x, H + (i % 2) * 1.3, -0.25], [x + S / 4, H + ((i + 1) % 2) * 1.3, -0.25], 0.04, 0.04, 4, { top: false }); }
  plaque(C, 'CYCLING ROAD', 0, H + 0.65, 0.35, 6.4, 1.15, { frame: COL.white, bg: '#1f5fae', fg: '#ffffff', edge: '#ffd040', px: 128 });
  // a big bicycle emblem on top
  K.push(0, H + 1.4, 0); bike(K, red, 2.0); K.pop();
  // chequered banner
  C.W.push(0, H - 0.1, 0.2);
  C.W.mat(0xffffff, 'cloth', FX.cloth); C.W.swayFn = (x, y) => -y * 0.15;
  C.W.cells(16, 2, (u, v) => [(u - 0.5) * 6.4, -v * 0.7, 0], (i, j) => ((i + j) % 2 ? 0x2a2a30 : 0xffffff), { n: () => [0, 0.3, 1] });
  C.W.swayFn = null; C.W.pop();
  // tarmac with lane markings, running on past the edge
  tarmac(K, C, S - 0.4, 4, -30, 0xffd040);
  // chevron sign
  K.push(S + 1.8, C.gy(S + 1.8, 1.5), 1.5, -0.3);
  K.mat(0x8a9098, 'plain', FX.gloss); K.cyl(0, -0.3, 0, 0.06, 0.06, 2.8, 6);
  glaze(K, 0xffc830); K.push(0, 2.7, 0.05, 0, 0, Math.PI / 4); K.extrude(roundRect(1.1, 1.1, 0.12, 2), 0, 0.06, { b: 0.01 }); K.pop();
  K.mat(0x2a2a30); K.extrude([[-0.45, 2.95], [0.45, 2.4], [-0.45, 2.4]], 0.11, 0.13, { b: 0 });
  K.pop();
  C.circ(S + 1.8, 1.5, 0.2);
}

const GATES = { saffron_w: saffronGate, route7: route5Gate, route16: cyclingGate };
export function gate(K, C, p) {
  const g = GATES[p.link];
  if (!g) return gateway(K, 3);
  g(K, C, p);
}
