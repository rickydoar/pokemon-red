import { FX, mul, archPts, chamferRect, curve } from '../../../../hd/town/kit.js';
import { wall, hole, windowUnit } from '../../../../hd/town/parts.js';
import { CFX } from '../../../../hd/world/civic/mat.js';
import * as c from '../../../../hd/world/civic/common.js';
import { COL, TAU, HP, ammonite, box, hibiscus, HIBISCUS, boulder } from './town-kit.js';
import { hooks } from './town-world.js';

// Cinnabar Lab: a sun-bleached research station with an observatory dome, a turning dish and fossil reliefs.

const WALL = 0xf6ecd8, TEAL = 0x2a8a8a, TEAL2 = 0x5ab8a8, SAND = 0xd8b888, AMBER = 0xf0a030, STEEL = 0x8a96a0;

/** Kabuto-like dome fossil relief. */
function domeFossil(K, r, col) {
  K.mat(mul(col, 0.65), 'stone'); c.disc(K, 0, 0, 0, r * 1.05, r * 0.1, 20);
  K.mat(col, 'stone'); K.ball(0, -r * 0.1, r * 0.1, r * 0.8, r * 0.62, r * 0.35, 14, 8);
  K.mat(mul(col, 0.8), 'stone'); K.tube(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12); return [Math.cos(a) * r * 0.82, -r * 0.35 + Math.sin(a) * r * 0.1, r * 0.1 + Math.sin(a) * r * 0.32]; }), r * 0.08, 5);
  K.mat(0x4a3a30); for (const s of [-1, 1]) K.ball(s * r * 0.28, r * 0.12, r * 0.42, r * 0.08, r * 0.08, r * 0.05, 6, 4);
}

/** Fish skeleton relief along X. */
function skeleton(K, len, col) {
  K.mat(col, 'stone');
  const y = (t) => Math.sin(t * 3.2) * len * 0.06;
  K.tube(Array.from({ length: 10 }, (_, i) => { const t = i / 9; return [(t - 0.5) * len, y(t), 0.05]; }), (t) => len * (0.025 - t * 0.015), 5, { cap: true });
  for (let i = 1; i < 9; i++) {
    const t = i / 10, x = (t - 0.5) * len, h = len * 0.16 * Math.sin(Math.PI * (t * 0.9 + 0.1));
    for (const s of [-1, 1]) K.tube([[x, y(t), 0.05], [x + len * 0.03, y(t) + s * h * 0.6, 0.06], [x + len * 0.08, y(t) + s * h, 0.05]], len * 0.012, 3);
  }
  K.extrude([[-len * 0.5, -len * 0.08], [-len * 0.5, len * 0.1], [-len * 0.62, len * 0.06], [-len * 0.68, 0], [-len * 0.6, -len * 0.07]], 0, 0.1, { b: 0.02, back: false });
  K.extrude([[len * 0.48, y(1)], [len * 0.62, y(1) + len * 0.12], [len * 0.58, y(1)], [len * 0.62, y(1) - len * 0.12]], 0, 0.07, { b: 0.01, back: false });
  K.mat(0x4a3a30); c.disc(K, -len * 0.57, len * 0.03, 0.1, len * 0.025, 0.01, 8, 0);
}

function tank(K, x, y, z, r, h, col) {
  K.mat(STEEL, 'plain', FX.gloss); K.cyl(x, y, z, r * 1.2, r * 1.15, 0.15, 10); K.cyl(x, y + h, z, r * 1.15, r * 1.0, 0.15, 10);
  K.mat(col, 'plain', CFX.lamp); K.cyl(x, y + 0.15, z, r, r, h - 0.15, 10, { top: false });
}

export function lab(C, b) {
  const { K } = C, H = hooks(C), hw = b.w / 2 - 0.2, hd = b.d / 2 - 0.2, F0 = 0.7, T = 4.8;
  c.plinth(K, hw, hd, F0, { gap: 1.6, col: COL.basalt, cols: COL.basalts, cap: SAND, dressed: true, row: 0.35 });
  const D = hole(0, 0.1 + 1.6, 2.6, 3.2);
  c.allSides(K, hw, hd, (w, i) => {
    const ws = i === 0 ? [hole(-5.0, 2.4, 3.4, 2.0), hole(5.0, 2.4, 3.4, 2.0)] : i === 2 ? [-4.8, -1.6, 1.6, 4.8].map((x) => hole(x, 2.6, 2.0, 1.5)) : [];
    K.mat(WALL, 'plaster'); wall(K, -w, w, 0, T, i === 0 ? [D, ...ws] : ws);
    if (i === 0) {
      c.glassDoor(K, D, { acc: TEAL, casing: TEAL, transom: 0.6, tint: 0xd8fff0 });
      ws.forEach((h, k) => c.shopWindow(K, h, { frame: TEAL, bg: k ? 0xffe0b0 : 0xc8f0e8, side: 0xe8e0d0, bars: 3, d: 0.6 }, (q, z) => {
        K.mat(0xc8b8a0, 'wood'); K.box(q.x, q.y0 + 0.1, z + 0.3, q.w, 0.2, 0.5, { b: 0 });
        if (!k) for (let j = 0; j < 3; j++) {
          const x = q.x - 1.1 + j * 1.1; tank(K, x, q.y0 + 0.2, z + 0.3, 0.26, 1.2, [0x50c8b0, 0x70d890, 0x60b8e0][j]);
          K.mat(0x2a5a60); K.ball(x, q.y0 + 0.85, z + 0.55, 0.13, 0.15, 0.04, 8, 5);
        } else {
          K.push(q.x - 1.1, q.y0 + 0.75, z + 0.2); ammonite(K, 0.42, 0xc8a070, { n: 24 }); K.pop();
          K.push(q.x, q.y0 + 0.7, z + 0.3); c.gem(K, [[0, -0.4], [0.3, -0.2], [0.32, 0.15], [0.1, 0.42], [-0.25, 0.3], [-0.32, -0.05]], 0.15, AMBER, CFX.lamp); K.pop();
          K.push(q.x + 1.1, q.y0 + 0.75, z + 0.2); domeFossil(K, 0.42, 0xa88a68); K.pop();
          K.mat(0x8a6a50, 'wood'); for (const o of [-1.1, 0, 1.1]) K.box(q.x + o, q.y0 + 0.28, z + 0.3, 0.5, 0.16, 0.3, { b: 0 });
        }
      }));
      for (const h of ws) c.leanTo(K, h.x, h.w + 0.6, h.y1 + 0.35, 0.8, 0.4, { col: COL.terra, alt: 0xe0804a, trim: TEAL, under: COL.wood, arch: 0.08, round: 0.1 });
    } else if (i === 2) ws.forEach((h, k) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: TEAL, cols: 3, rows: 2, lit: k % 2 === 0 }));
    else {
      // fossil frieze on the side walls
      K.mat(SAND, 'stone'); K.box(0, 2.6, 0.05, w * 2 - 2.4, 2.4, 0.12, { b: 0.04, skip: 'z' });
      K.mat(TEAL, 'plain', CFX.enamel); for (const s of [-1, 1]) { K.box(0, 2.6 + s * 1.25, 0.08, w * 2 - 2.2, 0.14, 0.18, { b: 0.02 }); K.box(s * (w - 1.15), 2.6, 0.08, 0.14, 2.6, 0.18, { b: 0.02 }); }
      K.push(0.2, 2.6, 0.1); skeleton(K, 5.0, 0xf4e8d0); K.pop();
    }
    // teal skirting and pilasters
    K.mat(TEAL, 'plain', CFX.enamel);
    const spans = i === 0 ? [[-w, -1.7], [1.7, w]] : [[-w, w]];
    for (const [a, e] of spans) K.box((a + e) / 2, F0 + 0.25, 0.04, e - a, 0.3, 0.1, { b: 0.02, skip: 'z' });
    K.mat(SAND, 'stone');
    for (const x of i === 0 ? [-w + 0.3, -2.6, 2.6, w - 0.3] : [-w + 0.3, w - 0.3]) K.box(x, (F0 + T) / 2, 0.1, 0.6, T - F0, 0.24, { b: 0.04, skip: 'z', ao: 0.15 });
  });
  // cornice with a row of little spirals
  K.mat(SAND, 'stone'); c.cornice(K, hw, hd, T - 0.1, 0.4, 0.5);
  K.mat(TEAL, 'plain', CFX.enamel); c.band(K, hw, hd, T - 0.5, [[0.06, 0], [0.06, 0.4]]);
  c.allSides(K, hw, hd, (w) => {
    K.mat(0xf6ecd8, 'plain', CFX.enamel);
    for (let x = -w + 0.5; x < w - 0.3; x += 0.8) K.face(c.polyPts(0.13, 8).map(([a, q]) => [x + a, T - 0.3 + q, 0.075]), [0, 0, 1]);
  });
  K.mat(0xd8ccb8, 'stone'); K.box(0, T + 0.38, 0, hw * 2 + 0.6, 0.1, hd * 2 + 0.6, { b: 0 });
  // parapet
  K.mat(WALL, 'plaster'); c.band(K, hw, hd, T + 0.4, [[0.1, 0], [0.1, 0.6], [-0.2, 0.6], [-0.2, 0]]);
  K.mat(COL.terra, 'clay'); c.band(K, hw, hd, T + 1.0, [[0.18, 0], [0.18, 0.12], [-0.25, 0.12]]);

  // entrance canopy and fossil pediment
  K.push(0, 0, hd);
  K.mat(TEAL, 'plain', CFX.enamel); K.box(0, 3.75, 0.7, 4.4, 0.25, 1.6, { b: 0.06 });
  K.mat(WALL, 'plain', CFX.enamel); K.box(0, 3.6, 0.7, 4.1, 0.08, 1.45, { b: 0.02 });
  for (const s of [-1, 1]) { K.mat(STEEL, 'plain', FX.gloss); K.rod([s * 1.9, 3.85, 1.3], [s * 1.9, 4.7, 0.1], 0.03, 0.03, 4); }
  c.sign(C, b.label || 'CINNABAR LAB', 0, 4.35, 1.3, 4.6, 0.85, { bg: '#1f6a6e', fg: '#fff4dc', frame: 0xf6ecd8, size: 0.75, r: 0.15, shadow: 'rgba(0,30,30,0.6)' });
  K.mat(TEAL, 'plain', CFX.enamel); K.box(0, 4.3, 1.25, 4.0, 0.9, 0.12, { b: 0.02 });
  // arched gable carrying a great ammonite
  K.mat(WALL, 'plaster'); K.extrude(archPts(5.6, 3.4, 2.6, 16).map(([x, y]) => [x, y + T + 0.3]), -1.2, 0.15, { b: 0.08 });
  K.mat(COL.terra, 'clay'); K.sweep(archPts(5.8, 3.5, 2.7, 16).slice(2).map(([x, y]) => [x, y + T + 0.3, -0.5]), chamferRect(0.3, 1.7, 0.06), { up: [0, 0, 1] });
  K.mat(TEAL, 'plain', CFX.enamel); c.disc(K, 0, T + 1.75, 0.15, 1.45, 0.08, 28);
  K.push(0, T + 1.75, 0.2); ammonite(K, 1.25, 0xf0dcb8, { back: 0x3a6a6a, n: 48 }); K.pop();
  K.mat(AMBER, 'plain', FX.gloss); K.torus(0, T + 1.75, 0.25, 1.45, 0.08, 28, 5);
  K.pop();
  c.steps(K, hd, 3.0, SAND, { mat: TEAL });

  // observatory dome on the left
  const dx = -4.6, dz = -1.2, oy = T + 1.6, dy = T + 0.4, dr = 3.0;
  K.mat(WALL, 'plaster'); K.cyl(dx, oy - 1.3, dz, dr, dr, 3.5, 28, { top: false, k0: 0.85 });
  K.mat(TEAL, 'plain', CFX.enamel); K.lathe(dx, oy + 2.0, dz, [[dr, 0], [dr + 0.2, 0.05], [dr + 0.2, 0.35], [dr, 0.4]], 28);
  for (let i = 0; i < 10; i++) { K.push(dx, 0, dz, (i / 10) * TAU); K.push(0, 0, dr - 0.02); c.porthole(K, 0, oy + 1.3, 0.32, { col: TEAL, lit: i % 3 === 0, bolts: false }); K.pop(); K.pop(); }
  const P = c.dome(K, dx, oy + 2.4, dz, dr, 2.8, { col: b.roof ?? 0xd8d0c0, ribs: 12, rib: TEAL2, rw: 0.06, base: false, seg: c.seg(28, 18) });
  // open slit and telescope
  K.push(dx, oy + 2.4, dz, 0.5);
  K.mat(0x1e2a3a, 'plain');
  K.grid(1, 8, (u, v) => { const [r, y] = P(0.08 + v * 0.85); return [(u - 0.5) * 1.0, y + 0.03, r + 0.06]; });
  K.mat(TEAL, 'plain', CFX.enamel); for (const s of [-1, 1]) K.tube(Array.from({ length: 8 }, (_, i) => { const [r, y] = P(0.08 + (i / 7) * 0.85); return [s * 0.55, y + 0.05, r + 0.08]; }), 0.07, 4);
  K.mat(0xe8e8e8, 'plain', FX.gloss); K.rod([0, 1.0, 1.5], [0, 2.6, 3.8], 0.32, 0.38, 10);
  K.mat(AMBER, 'plain', FX.gloss); K.rod([0, 2.5, 3.65], [0, 2.7, 3.95], 0.42, 0.42, 10);
  K.pop();
  K.mat(AMBER, 'plain', FX.gloss); K.lathe(dx, oy + 5.1, dz, [[0.4, 0], [0.15, 0.3], [0.25, 0.5], [0, 1.1]], 10);

  // turning dish on the right
  const sx = 4.6, sz = -1.4;
  K.mat(STEEL, 'plain', FX.gloss);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.785; K.rod([sx + Math.cos(a) * 1.3, dy, sz + Math.sin(a) * 1.3], [sx + Math.cos(a) * 0.4, dy + 3.2, sz + Math.sin(a) * 0.4], 0.08, 0.07, 5); }
  for (const y of [1.0, 2.0]) { const r = 1.3 - (0.9 * y) / 3.2; c.hring(K, sx, dy + y, sz, r, 0.05, 4, 4); }
  K.cyl(sx, dy + 3.1, sz, 0.6, 0.5, 0.4, 10);
  C.spin(sx, dy + 3.5, sz, [0, 1, 0], 0.25, (S) => {
    S.mat(STEEL, 'plain', FX.gloss); S.cyl(0, 0, 0, 0.3, 0.25, 0.8, 8);
    S.push(0, 1.2, 0, 0, 0.9);
    S.mat(0xfbf6ec, 'plain', CFX.enamel);
    const pr = Array.from({ length: 7 }, (_, i) => { const r = (i / 6) * 2.3; return [r, r * r * 0.16]; });
    S.lathe(0, 0, 0, pr.slice().reverse(), 20, { crease: 0 });
    S.mat(0xc8c0b4, 'plain'); S.lathe(0, -0.06, 0, pr, 20, { crease: 0 });
    S.mat(COL.terra, 'plain', CFX.enamel); c.hring(S, 0, 0.85, 0, 2.3, 0.08, 20, 4);
    S.mat(STEEL, 'plain', FX.gloss); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; S.rod([Math.cos(a) * 1.8, 0.52, Math.sin(a) * 1.8], [0, 1.9, 0], 0.03, 0.03, 4); }
    S.mat(0xff5030, 'plain', CFX.pulse); S.ball(0, 1.95, 0, 0.16, 0.16, 0.16, 8, 6);
    S.pop();
  });
  // antenna mast with anemometer
  const mx = 0.6, mz = -3.6;
  K.mat(STEEL, 'plain', FX.gloss); K.cyl(mx, dy, mz, 0.12, 0.05, 7, 6);
  for (let i = 0; i < 4; i++) K.box(mx, dy + 4.5 + i * 0.5, mz, 1.6 - i * 0.3, 0.05, 0.05, { b: 0 });
  K.mat(0xff4030, 'plain', CFX.pulse); K.ball(mx, dy + 7.1, mz, 0.15, 0.15, 0.15, 8, 6);
  C.spin(mx, dy + 3.6, mz, [0, 1, 0], 3, (S) => { S.mat(COL.terra, 'plain', CFX.enamel); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; S.rod([0, 0, 0], [Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8], 0.03, 0.03, 4); S.ball(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8, 0.16, 0.16, 0.16, 6, 4); } });
  // solar panels and roof vents
  for (let i = 0; i < 3; i++) {
    K.push(2.6 + i * 1.7, dy + 0.7, 2.8, 0, 0.45);
    K.mat(STEEL, 'plain', FX.gloss); K.box(0, 0, 0, 1.5, 0.08, 2.0, { b: 0.02 });
    K.mat(0x2a4a8a, 'plain', CFX.dome); K.box(0, 0.05, 0, 1.36, 0.03, 1.86, { b: 0 });
    K.mat(0xc8d0d8); for (const o of [-0.45, 0.45]) K.box(0, 0.07, o, 1.36, 0.01, 0.03, { b: 0 }); K.box(0, 0.07, 0, 0.03, 0.01, 1.86, { b: 0 });
    K.pop();
    K.mat(STEEL); K.box(2.6 + i * 1.7, dy + 0.5, 2.2, 0.1, 1.0, 0.1, { b: 0 });
  }
  for (const [x, z] of [[-0.6, -0.8], [1.6, -1.6]]) { K.mat(STEEL, 'plain', FX.gloss); K.lathe(x, dy, z, [[0.4, 0], [0.4, 1.2], [0.6, 1.25], [0.6, 1.4], [0, 1.7]], 10); }
  H.smoke(1.6, dy + 1.8, -1.6, { n: 6, rise: 5, r0: 0.4, r1: 1.5, alpha: 0.4 });

  // geothermal tanks on the right flank
  for (const z of [-2.5, 0.5]) {
    const x = hw + 1.3;
    K.mat(0xe8e0d0, 'plain', CFX.enamel); K.lathe(x, 0.3, z, [[0, 0], [0.8, 0.1], [1.0, 0.5], [1.0, 3.0], [0.8, 3.5], [0, 3.7]], 14);
    K.mat(TEAL, 'plain', CFX.enamel); K.cyl(x, 1.6, z, 1.03, 1.03, 0.5, 14, { top: false });
    K.mat(COL.basalt, 'stone'); K.cyl(x, -0.3, z, 1.1, 1.05, 0.7, 10);
    K.mat(0xc8703a, 'plain', FX.gloss); K.tube(curve([[x, 3.9, z], [x, 4.4, z], [x - 0.6, 4.6, z], [hw - 0.3, 4.6, z]], 6), 0.12, 6);
    C.circ(x, z, 1.1); H.take(x, z, 1.5);
  }
  // fossil plinths flanking the entrance
  for (const s of [-1, 1]) {
    const x = s * 3.0, z = b.d / 2 + 1.0;
    K.mat(COL.basalt, 'stone'); K.box(x, 0.4, z, 1.0, 1.2, 1.0, { b: 0.06, ao: 0.3 });
    K.mat(SAND, 'stone'); K.box(x, 1.05, z, 1.2, 0.16, 1.2, { b: 0.04 });
    K.push(x, 1.75, z, -s * 0.3);
    if (s < 0) { K.mat(0xc8a878, 'stone'); K.ball(0, 0, -0.05, 0.62, 0.62, 0.18, 14, 8); K.push(0, 0, 0.08); ammonite(K, 0.58, 0xe8d0a8, { n: 32 }); K.pop(); }
    else { K.push(0, -0.1, -0.1); domeFossil(K, 0.6, 0xc8a070); K.pop(); }
    K.pop();
    C.circ(x, z, 0.65); H.take(x, z, 1.2);
    const px = s * 6.0;
    K.mat(COL.basalt, 'stone'); K.box(px, 0.2, hd + 0.6, 2.6, 0.7, 0.8, { b: 0.05, ao: 0.3 });
    for (let i = 0; i < 3; i++) hibiscus(K, px - 0.85 + i * 0.85, 0.45, hd + 0.6, 0.45, HIBISCUS[(i + (s > 0 ? 2 : 0)) % 5], { n: 2, nf: 5, fs: 0.13 });
    C.rect(px, hd + 0.6, 1.3, 0.4);
  }
  // specimen crates on the left
  box(K, -hw - 0.8, 0, 1.5, 0.9, 0.2); box(K, -hw - 0.8, 0.9, 1.5, 0.6, -0.3); box(K, -hw - 0.9, 0, 0.3, 0.8, 0.5, 0xa88058);
  boulder(K, -hw - 1.0, 0, -1.5, 0.7, 0.8, 0.6, SAND);
  C.rect(-hw - 0.9, 0, 0.6, 2.2); H.take(-hw - 1, 0, 2.2);
  return 9;
}
