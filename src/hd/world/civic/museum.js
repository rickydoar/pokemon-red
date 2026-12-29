import { FX, mix, mul, chamferRect, archPts, circlePts } from '../../town/kit.js';
import { PAL, wall, hole, glass, door, archWindow, windowUnit, bush } from '../../town/parts.js';
import { CFX } from './mat.js';
import * as c from './common.js';

const { HP, TAU } = c;
const LIME = 0xe6dfd2, LIME2 = [0xd6cfc2, 0xddd6c8, 0xcfc8bc, 0xe0d9cc], SHADE = 0xb8b0a4, COPPER = 0x5aa898, GOLD = 0xe0b050, WINE = 0x8a2e3a;

function ammonite(K, r, col) {
  K.mat(mul(col, 0.85), 'stone'); c.disc(K, 0, 0, 0, r, 0.12, 24);
  K.mat(col, 'stone');
  const pts = []; for (let i = 0; i <= 48; i++) { const t = i / 48, a = t * TAU * 2.6, q = r * (0.08 + 0.8 * t * t + 0.1 * t); pts.push([Math.cos(a) * q, Math.sin(a) * q, 0.14]); }
  K.tube(pts, (t) => r * (0.04 + 0.16 * t), 6, { cap: true });
}
function pediment(K, w, h, y, z0, z1) {
  K.mat(LIME, 'stone'); K.extrude([[-w, y], [w, y], [0, y + h]], z0, z1, { b: 0.05 });
  K.mat(SHADE, 'stone'); K.extrude([[-w * 0.8, y + 0.3], [w * 0.8, y + 0.3], [0, y + h - 0.45]], z1, z1 + 0.03, { b: 0 });
  K.mat(LIME, 'stone');
  for (const s of [-1, 1]) K.beam([s * (w + 0.25), y + 0.02, z1 + 0.1], [0, y + h + 0.15, z1 + 0.1], 0.5, 0.36, { up: [0, 0, 1], b: 0.05 });
  K.box(0, y + 0.1, z1 + 0.1, w * 2 + 0.6, 0.3, 0.4, { b: 0.05 });
  // copper roof over the portico
  for (const s of [-1, 1]) {
    K.mat(COPPER, 'plain', CFX.enamel);
    K.face([[s * (w + 0.2), y + 0.1, z0], [s * (w + 0.2), y + 0.1, z1 + 0.2], [0, y + h + 0.2, z1 + 0.2], [0, y + h + 0.2, z0]], [s * h, w, 0]);
    K.mat(mul(COPPER, 0.85), 'plain', CFX.enamel);
    for (let z = z0 + 0.4; z < z1; z += 0.7) K.beam([s * (w + 0.15), y + 0.15, z], [0, y + h + 0.24, z], 0.06, 0.06, { b: 0 });
  }
}

export function museum(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 1.0, H = 7.2;
  c.plinth(K, hw, hd, F0, { gap: 1.9, col: 0xa8a49e, cols: [0xa8a49e, 0xb2ada6, 0x9e9a96], cap: LIME, dressed: true, row: 0.5 });
  const D = hole(0, 0.1 + 2.1, 3.0, 4.2);
  c.allSides(K, hw, hd, (w, i) => {
    const xs = i === 0 ? [-7.3, 7.3] : i === 2 ? [-6.6, -3.3, 0, 3.3, 6.6] : [-2, 2];
    const ws = xs.map((x) => hole(x, 3.6, 1.3, 3.4));
    c.ashlarWall(K, -w, w, F0, H, { col: LIME2[0], cols: LIME2, holes: i === 0 ? [D, ...ws] : ws, row: 0.62, d: 0.05, bev: 0.05, aspect: 2.2, margin: 0.1 });
    ws.forEach((h, k) => {
      archWindow(K, h.x, h.y0, h.w, h.h, { recess: true, trim: 0x5a6a6a, reveal: LIME, wall: LIME2[0], wallTex: 'stone', key: LIME, sill: LIME, bars: 3, lit: (i * 2 + k) % 3 === 0 });
      K.mat(LIME, 'stone'); K.extrude([[h.x - 1.0, h.y1 + 0.3], [h.x + 1.0, h.y1 + 0.3], [h.x, h.y1 + 0.85]], 0, 0.25, { b: 0.04, back: false });
      K.box(h.x, h.y0 - 0.45, 0.08, 1.3, 0.5, 0.16, { skip: 'z' });
    });
    // pilasters
    const px = i === 0 ? [-8.7, -6.0, 6.0, 8.7] : i === 2 ? [-8.6, -4.95, -1.65, 1.65, 4.95, 8.6] : [-4.1, 0, 4.1];
    K.mat(LIME, 'stone');
    for (const x of px) { K.box(x, (F0 + H) / 2, 0.12, 0.7, H - F0, 0.28, { skip: 'z', ao: 0.1 }); K.box(x, H - 0.25, 0.18, 0.95, 0.4, 0.4); K.box(x, F0 + 0.3, 0.16, 0.9, 0.4, 0.36); }
    if (i === 0) {
      K.mat(LIME2[0], 'stone'); wall(K, -1.9, 1.9, 0, F0, [D]);
      door(K, 0, 0.1, 3.0, 4.2, { double: true, col: 0x3e6a62, frame: LIME, stoneFrame: true, fw: 0.35, rise: 1.2, wall: LIME2[0], wallTex: 'stone' });
      c.voussoirs(K, 0, 3.1, 1.85, 0.4, LIME, { rise: 1.55, n: 11 });
    }
  });
  // entablature
  K.mat(LIME, 'stone'); c.band(K, hw, hd, H, [[0.3, 0, 0.8], [0.32, 0.3], [0.38, 0.35], [0.38, 0.95, 0.95], [0.5, 1.05, 0.8], [0.75, 1.3], [0.75, 1.5, 1.05], [0.6, 1.6]]);
  c.allSides(K, hw, hd, (w) => {
    K.mat(LIME, 'stone'); const st = c.Q < 0.6 ? 0.9 : 0.5;
    for (let x = -w; x <= w; x += st) K.box(x, H + 1.08, 0.5, 0.2, 0.18, 0.25, { b: 0, skip: 'zY' });
    c.balustrade(K, [-w, H + 1.6, 0.3], [w, H + 1.6, 0.3], 0.75, LIME);
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { K.mat(LIME, 'stone'); K.box(sx * (hw + 0.3), H + 2.05, sz * (hd + 0.3), 0.6, 0.95, 0.6); K.lathe(sx * (hw + 0.3), H + 2.5, sz * (hd + 0.3), [[0.2, 0], [0.12, 0.15], [0.28, 0.4], [0.15, 0.7], [0, 0.9]], 10); }
  K.mat(0x8a8c90); K.box(0, H + 1.55, 0, hw * 2 + 1.2, 0.1, hd * 2 + 1.2, { b: 0 });
  c.hipRoof(K, hw - 0.6, hd - 0.6, H + 1.7, 1.6, { col: 0x6a707c, alt: 0x7a808c, trim: LIME, trimTex: 'stone', ridge: COPPER, tw: 0.8, step: 0.6, round: 0.1, flare: 0.1, run: 2.6, deck: 0x70747e });

  // portico
  const pw = 3.6, pz = hd + 2.0;
  for (const x of [-3.1, -1.75, 1.75, 3.1]) { c.column(K, x, 0.1, pz, 0.3, H - 0.1, LIME); C.circ(x, pz, 0.42, 8); }
  for (const s of [-1, 1]) { c.column(K, s * 3.1, 0.1, hd + 0.5, 0.3, H - 0.1, LIME); C.circ(s * 3.1, hd + 0.5, 0.4); }
  K.mat(LIME, 'stone'); K.box(0, H + 0.6, hd + 0.9, pw * 2 + 0.1, 1.2, 3.2, { b: 0.05, ao: 0.1 });
  K.box(0, H + 1.38, hd + 0.95, pw * 2 + 0.7, 0.4, 3.6, { b: 0.06 });
  c.sign(C, 'MUSEUM OF SCIENCE', 0, H + 0.6, hd + 2.5, 6.6, 0.8, { bg: '#e2dacb', fg: '#8a6420', style: 'serif', track: 0.14, size: 0.78, f: 0, shadow: 'rgba(255,255,255,0.7)' });
  pediment(K, pw + 0.2, 2.3, H + 1.55, 0, hd + 2.55);
  K.push(0, H + 2.45, hd + 2.58); ammonite(K, 0.62, 0xf0e8d8); K.pop();
  K.mat(GOLD, 'plain', FX.gloss); for (const s of [-1, 1]) K.tube([[s * 0.8, H + 2.15, hd + 2.65], [s * 1.6, H + 2.3, hd + 2.65], [s * 2.3, H + 2.05, hd + 2.65]], (t) => 0.1 - t * 0.07, 5);
  // acroterion
  K.lathe(0, H + 3.9, hd + 2.5, [[0.3, 0], [0.15, 0.3], [0.3, 0.6], [0, 1.1]], 10);
  c.steps(K, hd, 3.0, LIME, { flare: 0.4 });
  // shallow paved apron under the portico
  K.mat(0xcfc8bc, 'stone'); K.box(0, -0.12, hd + 1.3, pw * 2 + 0.6, 0.3, 2.6, { b: 0.02 });

  // dome on a colonnaded drum
  const dy = H + 3.0, dr = 3.3;
  K.mat(LIME, 'stone'); K.cyl(0, dy - 0.6, 0, dr + 0.5, dr + 0.5, 1.0, 32);
  K.mat(LIME2[2], 'stone'); K.cyl(0, dy + 0.4, 0, dr, dr, 2.4, 32, { top: false });
  for (let i = 0; i < 12; i++) {
    K.push(0, 0, 0, (i / 12) * TAU);
    K.mat(LIME, 'stone'); K.cyl(0, dy + 0.4, dr + 0.2, 0.16, 0.14, 2.3, 8, { top: false });
    K.push(0, 0, 0, TAU / 24); glass(K, archPts(0.8, 1.6, 0.4, 6).map(([x, y]) => [x, y + dy + 0.8]), dr + 0.03, i % 3 === 0); K.pop(); K.pop();
  }
  K.mat(LIME, 'stone'); K.lathe(0, dy + 2.7, 0, [[dr, 0], [dr + 0.5, 0.1], [dr + 0.55, 0.45], [dr, 0.5]], 32);
  c.dome(K, 0, dy + 3.2, 0, dr + 0.1, 3.2, { col: COPPER, ribs: 12, rib: 0x8ac8b4, rw: 0.08, seg: c.seg(32, 20), base: false });
  K.mat(LIME, 'stone'); K.cyl(0, dy + 6.1, 0, 0.8, 0.75, 1.1, 12);
  for (let i = 0; i < 6; i++) { K.push(0, 0, 0, (i / 6) * TAU); glass(K, [[-0.18, dy + 6.5], [0.18, dy + 6.5], [0.18, dy + 7.0], [-0.18, dy + 7.0]], 0.8, true); K.pop(); }
  c.dome(K, 0, dy + 7.2, 0, 0.9, 0.6, { col: COPPER, seg: 12, base: false });
  K.mat(GOLD, 'plain', FX.gloss); K.cyl(0, dy + 7.7, 0, 0.12, 0.08, 0.6, 8);
  // armillary sphere
  C.spin(0, dy + 9.2, 0, [0, 1, 0], 0.6, (S) => {
    S.mat(GOLD, 'plain', FX.gloss);
    S.torus(0, 0, 0, 1.0, 0.05, 28, 5);
    S.push(0, 0, 0, 0, 1.2, 0.4); S.torus(0, 0, 0, 0.92, 0.05, 28, 5); S.pop();
    S.push(0, 0, 0, HP, 0.5); S.torus(0, 0, 0, 0.85, 0.05, 28, 5); S.pop();
    S.rod([0, -1.2, 0], [0, 1.3, 0], 0.03, 0.03, 5);
    S.mat(0xffc860, 'plain', CFX.pulse); S.ball(0, 0, 0, 0.25, 0.25, 0.25, 10, 8);
    S.mat(0x5aa0e0, 'plain', FX.gloss); S.ball(0.85, 0.45, 0.3, 0.13, 0.13, 0.13, 8, 6);
  });

  // banners, lamps, fossil plinths
  K.push(0, 0, hd);
  for (const s of [-1, 1]) {
    K.push(s * 4.85, 0, 0.05); c.banner(C, 0, H - 0.7, 0.25, 1.2, 3.8, WINE, { trim: GOLD, mark: c.polyPts(1, 5, HP), point: true }); K.pop();
  }
  K.pop();
  for (const s of [-1, 1]) {
    const x = s * 4.9, z = hd + 2.0;
    K.mat(0xa8a49e, 'stone'); K.box(x, 0.5, z, 1.2, 1.2, 1.2, { b: 0.06, ao: 0.3 });
    K.mat(LIME, 'stone'); K.box(x, 1.15, z, 1.4, 0.2, 1.4);
    if (s < 0) { K.push(x, 1.95, z, 0.3); ammonite(K, 0.7, 0xc8a878); K.pop(); }
    else { K.mat(0xffa030, 'plain', CFX.dome); K.push(x, 1.85, z); c.gem(K, [[0, -0.6], [0.45, -0.3], [0.5, 0.2], [0.15, 0.65], [-0.35, 0.45], [-0.5, -0.1]], 0.35, 0xffa030, CFX.dome); K.pop(); }
    C.circ(x, z, 0.75);
    c.planter(C, s * 7.3, hd + 0.8, 2.6, 0.8, { col: 0xa8a49e, cap: LIME, leaf: 0x4a7a40 });
    c.lamp(C, s * 9.4, hd + 1.6, 3.2, 0x34484e);
  }
  return 12;
}
