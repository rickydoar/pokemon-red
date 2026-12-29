import { FX, mul, chamferRect, archPts, circlePts, curve, roundRect } from '../../town/kit.js';
import { wall, hole, glass, door, archWindow, bush } from '../../town/parts.js';
import { CFX } from './mat.js';
import * as c from './common.js';

const { HP, TAU } = c;

// ================================================================ Pewter Gym
const GREY = [0x9a9898, 0xa6a29c, 0x8e8e92, 0xa09a92, 0xaeaaa4], PALE = 0xc8c2b8, DARK = 0x6e6c70, OCHRE = 0xb07a3a, BRONZE = 0xc8903e;

function boulderBadge(K, r) {
  c.gem(K, c.polyPts(r, 8, Math.PI / 8), r * 0.35, 0x8c8a8e);
  c.gem(K, c.polyPts(r * 0.62, 8, Math.PI / 8), r * 0.5, 0xb8b4b0);
}
function brazier(C, x, y, z, s = 1, smoke = false) {
  const { K } = C;
  K.mat(0x4a4650, 'plain', FX.gloss);
  K.lathe(x, y, z, [[0.3 * s, 0], [0.15 * s, 0.15 * s], [0.14 * s, 0.35 * s], [0.55 * s, 0.6 * s], [0.62 * s, 0.8 * s], [0.52 * s, 0.8 * s, 0.5], [0, 0.68 * s, 0.4]], 12);
  K.mat(BRONZE, 'plain', FX.gloss); c.hring(K, x, y + 0.72 * s, z, 0.6 * s, 0.04 * s, 12, 4);
  c.flame(K, x, y + 0.7 * s, z, 0.36 * s, 1.0 * s);
  if (smoke) C.puff(x, y + 1.6 * s, z);
}
/** Block-built pier. */
function pier(K, x, z, w, d, y0, y1, row = 0.8) {
  const n = Math.max(1, Math.round((y1 - y0) / row)), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) { K.mat(mul(K.vary(K.pick(GREY), 0.05), 0.85 + 0.15 * Math.min(1, i / 3)), 'stone'); const j = i % 2 ? 0.06 : 0; K.box(x, y0 + (i + 0.5) * h, z, w + j, h - 0.02, d + j, { b: 0.08, ao: 0.12 }); }
  K.mat(PALE, 'stone'); K.box(x, y1 + 0.12, z, w + 0.3, 0.26, d + 0.3, { b: 0.06 });
}
function slit(K, h, lit) {
  K.mat(DARK, 'stone'); c.reveal(K, h, 0.4);
  glass(K, [[h.x0, h.y0], [h.x1, h.y0], [h.x1, h.y1], [h.x0, h.y1]], -0.4, lit);
  K.mat(0x3e3c44, 'plain', FX.gloss); K.box(h.x, h.y, -0.25, 0.07, h.h, 0.07, { b: 0 }); for (const t of [0.33, 0.66]) K.box(h.x, h.y0 + h.h * t, -0.25, h.w, 0.07, 0.07, { b: 0 });
  K.mat(PALE, 'stone'); K.box(h.x, h.y1 + 0.22, 0.1, h.w + 0.8, 0.44, 0.3, { b: 0.06 }); K.box(h.x, h.y0 - 0.14, 0.12, h.w + 0.6, 0.28, 0.36, { b: 0.05 });
}

export function pewterGym(C, b) {
  const { K } = C, hw = b.w / 2 - 0.3, hd = b.d / 2, H = 5.6;
  const D = hole(0, 0.1 + 1.9, 2.8, 3.8);
  // battered skirt
  K.mat(DARK, 'stone'); K.box(0, -0.3, -0.3, hw * 2 + 0.5, 1.4, hd * 2 - 0.1, { b: 0.1 });
  c.allSides(K, hw, hd, (w, i) => {
    const ws = i === 0 ? [hole(-4.3, 3.0, 0.9, 2.4), hole(4.3, 3.0, 0.9, 2.4)] : i === 2 ? [-3.6, 0, 3.6].map((x) => hole(x, 3.0, 0.9, 2.4)) : [-2.3, 2.3].map((x) => hole(x, 3.0, 0.9, 2.4));
    c.ashlarWall(K, -w, w, 0, H, { col: GREY[0], cols: GREY, holes: i === 0 ? [D, ...ws] : ws, row: 0.7, d: 0.12, bev: 0.1, gap: 0.05, margin: 0.02 });
    ws.forEach((h, k) => slit(K, h, (i + k) % 2 === 0));
    // carved frieze of diamonds
    K.mat(BRONZE, 'plain', FX.gloss); for (let x = -w + 1; x < w; x += 1.0) K.face([[x - 0.14, H - 0.35, 0.2], [x, H - 0.47, 0.2], [x + 0.14, H - 0.35, 0.2], [x, H - 0.23, 0.2]], [0, 0, 1]);
    if (i % 2) { K.push(0, 0, 0.5); c.banner(C, 0, 4.3, 0.35, 0.9, 2.6, 0x9a4a2a, { trim: 0xe8b860, mark: c.polyPts(1, 8, Math.PI / 8), markCol: 0xd8d4cc }); K.pop(); }
    // buttresses
    const bx = i === 0 ? [] : i === 2 ? [-1.8, 1.8] : [0];
    for (const x of bx) {
      for (let k = 0; k < 5; k++) { const d = 0.9 - k * 0.14; K.mat(K.vary(GREY[k % 5], 0.05), 'stone'); K.box(x, 0.45 + k * 0.9, d / 2, 1.1, 0.88, d, { b: 0.08, ao: 0.15, skip: 'z' }); }
      K.mat(PALE, 'stone'); K.rbox(x, 4.6, 0.2, 1.2, 0.3, 0.6, 0.5, 0, 0, { b: 0.05 });
    }
    // plinth course
    const spans = i === 0 ? [[-w, -1.6], [1.6, w]] : [[-w, w]];
    for (const [a, e] of spans) { K.mat(0x84827f, 'stone'); K.box((a + e) / 2, 0.4, 0.15, e - a, 1.0, 0.4, { b: 0.08, ao: 0.3 }); K.mat(PALE, 'stone'); K.box((a + e) / 2, 0.98, 0.15, e - a, 0.18, 0.5, { b: 0.04 }); }
  });
  for (const s of [-1, 1]) C.rect(s * (hw + 0.4), 0, 0.5, 0.6);
  for (const s of [-1, 1]) C.rect(s * 1.8, -hd - 0.4, 0.6, 0.5);

  // heavy cornice and stepped roof
  K.mat(PALE, 'stone'); c.band(K, hw, hd, H - 0.1, [[0.15, 0, 0.7], [0.2, 0.2, 0.8], [0.45, 0.3, 0.8], [0.5, 0.75], [0.42, 0.85, 1.05]]);
  K.mat(OCHRE, 'stone'); c.band(K, hw, hd, H - 0.5, [[0.18, 0], [0.18, 0.3]]);
  c.allSides(K, hw, hd, (w) => { K.mat(0xb4aea6, 'stone'); for (let x = -w + 0.6; x < w - 0.3; x += 1.0) K.box(x, H - 0.05, 0.25, 0.4, 0.4, 0.4, { b: 0.05, skip: 'z' }); });
  K.mat(0x7c7a7c, 'stone'); K.box(0, H + 0.7, 0, hw * 2 + 0.8, 0.12, hd * 2 + 0.8, { b: 0 });
  // stepped tiers
  let y = H + 0.75, a = hw - 0.9, d = hd - 1.1;
  const th = 1.7;
  c.allSides(K, a, d, (w, i) => {
    const ws = (i % 2 ? [-1.6, 1.6] : [-3.2, 0, 3.2]).map((x) => hole(x, y + 0.95, 1.8, 0.7));
    c.ashlarWall(K, -w, w, y, y + th, { col: GREY[1], cols: GREY, holes: ws, row: 0.57, d: 0.1, margin: 0 });
    for (const h of ws) { K.mat(DARK, 'stone'); c.reveal(K, h, 0.3); glass(K, [[h.x0, h.y0], [h.x1, h.y0], [h.x1, h.y1], [h.x0, h.y1]], -0.3, true); }
  });
  K.mat(PALE, 'stone'); K.box(0, y + th + 0.12, 0, a * 2 + 0.6, 0.3, d * 2 + 0.6, { b: 0.06 });
  y += th + 0.25;
  // a crag of standing stones crowns the hall
  const crags = [[-3.3, -0.8, 1.5, 3.0, 0.12], [3.3, -1.0, 1.5, 2.7, -0.12], [-1.9, -2.2, 1.5, 4.0, 0.08], [1.9, -2.2, 1.5, 3.6, -0.08], [0, -2.5, 1.6, 4.6, 0], [-4.0, 1.2, 1.0, 1.8, 0.15], [4.0, 1.2, 1.0, 2.0, -0.15], [-2.4, 2.3, 0.9, 1.0, 0], [2.5, 2.3, 0.9, 1.2, 0], [-3.6, -2.6, 1.0, 2.4, 0.1], [3.6, -2.6, 1.0, 2.2, -0.1]];
  for (const [x, z, r, h, l] of crags) c.crag(K, x, y - 0.1, z, r, h, K.pick([0xb0a698, 0xa89e94, 0xb8ae9e]), l);
  // amber crystals in the crag
  for (const [x, z, s, t] of [[-2.6, 0.9, 1, 0.4], [-2.2, 1.1, 0.7, -0.2], [2.7, 0.7, 1.1, -0.4], [3.1, 0.9, 0.6, -0.8], [0.6, -1.2, 0.8, 0.1]]) {
    K.push(x, y + 0.4, z, 0, 0.3, t); K.mat(0xf0a040, 'plain', CFX.dome);
    K.lathe(0, 0, 0, [[0.35 * s, 0], [0.4 * s, 1.4 * s], [0, 2.1 * s]], 6, { crease: 0.99 }); K.pop();
  }
  // plinth and turning boulder badge
  K.mat(GREY[1], 'stone'); K.box(0, y + 0.6, 0.6, 3.0, 1.4, 2.6, { b: 0.1 });
  K.mat(PALE, 'stone'); K.box(0, y + 1.45, 0.6, 3.3, 0.3, 2.9, { b: 0.06 }); K.box(0, y + 2.0, 0.6, 2.0, 0.9, 1.8, { b: 0.1 });
  K.mat(BRONZE, 'plain', FX.gloss); K.lathe(0, y + 2.4, 0.6, [[0.7, 0], [0.3, 0.3], [0.2, 0.8], [0, 0.9]], 8);
  C.spin(0, y + 4.3, 0.6, [0, 1, 0], 0.6, (S) => {
    boulderBadge(S, 1.35);
    S.mat(BRONZE, 'plain', FX.gloss); S.extrude(c.polyPts(1.58, 8, Math.PI / 8), -0.12, 0.12, { b: 0.05, smooth: 0.9 });
  }, -1);

  // corner towers
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (hw - 0.5), z = sz * (hd - 0.6);
    pier(K, x, z, 1.9, 1.9, -0.2, H + 1.9, 0.95);
    K.mat(OCHRE, 'stone'); K.box(x, H + 0.9, z, 2.05, 0.3, 2.05, { b: 0.05 });
    if (sz > 0) brazier(C, x, H + 2.15, z, 1.2, true);
    else { K.mat(GREY[1], 'stone'); K.push(x, H + 2.15, z, Math.PI / 4); K.lathe(0, 0, 0, [[1.2, 0], [0, 1.3]], 4); K.pop(); }
  }
  // gatehouse
  K.push(0, 0, hd);
  for (const s of [-1, 1]) {
    pier(K, s * 2.35, 0.45, 1.5, 1.3, -0.2, 5.0, 0.85);
    C.rect(s * 2.35, hd + 0.45, 0.8, 0.7, 0, 6);
    K.push(s * 2.35, 0, 1.12); c.banner(C, 0, 4.6, 0.2, 1.0, 2.9, 0x9a4a2a, { trim: 0xe8b860, mark: c.polyPts(1, 8, Math.PI / 8), markCol: 0xd8d4cc }); K.pop();
  }
  door(K, 0, 0.1, 2.8, 3.8, { double: true, col: 0x7a5236, frame: PALE, stoneFrame: true, fw: 0.3, rise: 1.0, wall: GREY[0], wallTex: 'stone', peep: false });
  for (const s of [-1, 1]) { K.mat(BRONZE, 'plain', FX.gloss); K.torus(s * 0.45, 1.5, -0.08, 0.16, 0.035, 10, 5); for (let k = 0; k < 3; k++) for (const t of [0.5, 2.9]) K.ball(s * (0.3 + k * 0.4), t, -0.12, 0.06, 0.06, 0.04, 6, 3); }
  // lintel block carrying the name
  K.mat(PALE, 'stone'); K.box(0, 5.75, 0.2, 7.0, 1.3, 2.2, { b: 0.1, ao: 0.15 });
  K.mat(GREY[1], 'stone'); K.box(0, 6.75, 0.0, 5.2, 0.8, 1.9, { b: 0.1 }); K.box(0, 7.45, -0.1, 3.4, 0.7, 1.6, { b: 0.1 });
  c.sign(C, 'PEWTER GYM', 0, 5.75, 1.3, 5.6, 0.9, { bg: '#4e4a4c', fg: '#f0c878', edge: '#c8903e', frame: BRONZE, r: 0.04, style: 'serif', track: 0.12, size: 0.8, shadow: 'rgba(0,0,0,0.6)' });
  K.push(0, 7.5, 0.85); K.mat(BRONZE, 'plain', FX.gloss); K.extrude(c.polyPts(1.15, 8, Math.PI / 8), -0.3, 0.1, { b: 0.06, smooth: 0.9 }); K.push(0, 0, 0.1); boulderBadge(K, 0.95); K.pop(); K.pop();
  K.pop();
  c.steps(K, hd, 3.1, PALE, { flare: 0.8 });
  // flanking boulders and braziers
  for (const s of [-1, 1]) {
    K.mat(GREY[2], 'stone'); K.box(s * 4.2, 0.5, hd + 1.3, 1.0, 1.2, 1.0, { b: 0.08, ao: 0.3 });
    K.mat(PALE, 'stone'); K.box(s * 4.2, 1.15, hd + 1.3, 1.2, 0.2, 1.2);
    brazier(C, s * 4.2, 1.25, hd + 1.3, 0.8); C.circ(s * 4.2, hd + 1.3, 0.6);
    c.crag(K, s * 6.3, -0.2, hd + 1.0, 1.0, 2.6, 0xa8a094, -s * 0.1); c.crag(K, s * 7.3, -0.2, hd + 0.2, 0.7, 1.5, 0xa49c90, -s * 0.2); c.rock(K, s * 5.5, 0.2, hd + 1.9, 0.45, 0.35, 0.4);
    C.circ(s * 6.3, hd + 1.0, 1.0); C.circ(s * 7.3, hd + 0.2, 0.65);
    c.crag(K, s * (hw + 0.8), -0.2, -2.8, 0.95, 2.4, 0x9a968e, -s * 0.12); C.circ(s * (hw + 0.8), -2.6, 0.9);
  }
  return 10;
}

// ================================================================ Cerulean Gym
const AQ = 0x2a9ae0, FOAM = 0x7ad8f0, WHITE = 0xfbfcfc, CORAL = 0xff8a78, GOLD = 0xf0c050;

function dropGem(K, r) {
  const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([i === 0 || i === 12 ? 0 : r * Math.sin(Math.PI * Math.pow(t, 0.62)) * (1 - t * 0.25), (t - 0.4) * r * 2.8]); }
  K.mat(0x2a90f0, 'plain', CFX.dome); K.lathe(0, 0, 0, p, 20, { crease: 0 });
}
/** Scallop shell standing in the XY plane, hinge at the origin. */
function scallop(K, r, dep, c1, c2) {
  const n = 11, a00 = -0.25, span = Math.PI + 0.5;
  for (let i = 0; i < n; i++) {
    K.mat(i % 2 ? c2 : c1, 'plain', CFX.enamel);
    const a0 = a00 + (i / n) * span, a1 = a00 + ((i + 1) / n) * span;
    K.grid(4, 6, (u, v) => {
      const a = a0 + (a1 - a0) * u, rib = Math.sin(u * Math.PI), rr = r * (0.08 + 0.92 * v) * (1 + rib * 0.07 * v * v);
      return [Math.cos(a) * rr, Math.sin(a) * rr, dep * Math.sin(v * 2.2) + rib * 0.16 * v, 0.78 + 0.25 * rib];
    }, { two: true });
  }
}
function waveFrieze(K, x0, x1, y, col) {
  K.mat(col, 'plain', CFX.enamel);
  const n = Math.max(1, Math.round((x1 - x0) / 1.2)), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w, pts = [[a, y]];
    for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([a + t * w, y + 0.12 + 0.28 * Math.pow(Math.sin(t * Math.PI * 0.5), 2) * (t > 0.85 ? (1 - t) / 0.15 : 1)]); }
    pts.push([a + w, y]);
    K.extrude(pts, 0, 0.08, { b: 0, back: false });
  }
}

export function ceruleanGym(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, H = 5.0, r = 2.2;
  // rounded body
  K.mat(0xcfe4f2, 'stone'); c.roundBody(K, hw + 0.12, hd + 0.12, r + 0.12, -0.8, 0.8, { skipFront: true, rows: [[0, 0.8], [1, 1]] });
  K.mat(WHITE, 'plaster'); c.roundBody(K, hw, hd, r, 0.8, H, { skipFront: true, n: 6 });
  K.mat(AQ, 'plain', CFX.enamel); c.band(K, hw, hd, H - 0.5, [[0.08, 0], [0.1, 0.3], [0.3, 0.45, 0.85], [0.45, 0.6], [0.45, 0.85, 1.05], [0.35, 0.95]], { r });
  K.mat(FOAM, 'plain', CFX.enamel); c.roundBody(K, hw + 0.03, hd + 0.03, r + 0.03, 4.15, 4.35, { skipFront: true, n: 6, rows: [[0, 1], [1, 1]] });
  K.mat(0xe6f2f8); c.roundBody(K, hw + 0.35, hd + 0.35, r + 0.35, H + 0.3, H + 0.42, { cap: true });
  // front wall
  const fw = hw - r, D = hole(0, 1.9, 2.8, 3.6);
  K.push(0, 0, hd);
  K.mat(WHITE, 'plaster'); wall(K, -fw, fw, 0, H, [D]);
  K.mat(0xcfe4f2, 'stone'); for (const s of [-1, 1]) K.box(s * (1.6 + (fw - 1.6) / 2), 0.3, 0.05, fw - 1.6, 1.0, 0.16, { b: 0.02 });
  c.glassDoor(K, D, { acc: AQ, casing: AQ, transom: 0.7, tint: 0xd0f0ff });
  for (const s of [-1, 1]) c.porthole(K, s * 3.45, 3.3, 0.55, { col: GOLD, lit: false, tint: 0x80e0ff, cross: WHITE });
  K.pop();
  // windows on the other sides
  for (const i of [1, 2, 3]) c.facade(K, i, hw, hd, (w) => {
    const xs = i === 2 ? [-2.8, 0, 2.8] : [-1.4, 1.4];
    for (const x of xs) archWindow(K, x, 1.3, 1.5, 2.7, { trim: AQ, key: GOLD, sill: WHITE, bars: 2 });
    waveFrieze(K, -(w - r), w - r, 0.8, FOAM);
  });
  for (let i = 0; i < 4; i++) {
    const sx = i === 0 || i === 3 ? 1 : -1, sz = i < 2 ? 1 : -1;
    K.push(sx * (hw - r), 0, sz * (hd - r), Math.atan2(sx, sz)); K.push(0, 0, r - 0.05);
    c.porthole(K, 0, 2.8, 0.7, { col: AQ, tint: 0x80e0ff, cross: WHITE, bolts: false });
    K.pop(); K.pop();
  }
  // glass dome
  const dz = -0.4, dr = 4.3, dy = H + 1.5;
  K.mat(WHITE, 'plaster'); K.cyl(0, H + 0.3, dz, dr, dr, 1.2, 32, { top: false });
  for (let i = 0; i < 16; i++) { K.push(0, 0, dz, (i / 16) * TAU); glass(K, [[-0.5, H + 0.75], [0.5, H + 0.75], [0.5, dy - 0.25], [-0.5, dy - 0.25]], dr + 0.02, false, 0x80e0ff); K.pop(); }
  const P = c.dome(K, 0, dy, dz, dr, 3.3, { col: 0x3aa8e8, fx: CFX.dome, ribs: 12, rib: WHITE, rw: 0.09, seg: c.seg(32, 20) });
  K.mat(WHITE, 'plain', CFX.enamel); for (const t of [0.35, 0.68]) { const [q, yy] = P(t); c.hring(K, 0, dy + yy, dz, q + 0.03, 0.07, 32, 5); }
  K.mat(AQ, 'plain', CFX.enamel); K.lathe(0, dy + 3.0, dz, [[1.5, 0], [1.3, 0.4], [0.7, 0.7], [0.5, 1.1], [0.7, 1.2], [0, 1.25]], 20);
  C.spin(0, dy + 5.7, dz, [0, 1, 0], 0.9, (S) => {
    dropGem(S, 1.15);
    S.mat(GOLD, 'plain', FX.gloss); S.push(0, 0.3, 0, 0, 1.2); S.torus(0, 0, 0, 1.9, 0.07, 32, 5); S.ball(1.9, 0, 0, 0.2, 0.2, 0.2, 8, 6); S.pop();
  });
  // entrance pavilion
  K.push(0, 0, hd);
  const pw = 2.5;
  K.mat(WHITE, 'plaster'); K.extrude(archPts(pw * 2, 3.4, 1.6, 16).map(([x, y]) => [x, y + 3.9]), -3.2, 0.5, { b: 0.08 });
  for (const s of [-1, 1]) {
    K.mat(WHITE, 'plaster'); K.box(s * 2.05, 2.0, 0.2, 0.9, 4.2, 0.6, { b: 0.06 });
    K.cyl(s * 2.05, 0, 0.6, 0.36, 0.32, 4.0, 14, { k0: 0.85 });
    K.mat(AQ, 'plain', CFX.enamel); K.cyl(s * 2.05, 0, 0.6, 0.46, 0.44, 0.5, 14); K.cyl(s * 2.05, 3.6, 0.6, 0.36, 0.46, 0.35, 14);
    K.mat(FOAM, 'plain', CFX.enamel); K.tube(Array.from({ length: 25 }, (_, k) => { const t = k / 24, a = t * TAU * 2.5 * s; return [s * 2.05 + Math.cos(a) * 0.35, 0.6 + t * 2.9, 0.6 + Math.sin(a) * 0.35]; }), 0.05, 5);
    C.rect(s * 2.05, hd + 0.5, 0.46, 0.55);
  }
  K.mat(AQ, 'plain', CFX.enamel);
  K.sweep([[pw + 0.05, 3.9, 0.5], ...archPts(pw * 2 + 0.1, 3.45, 1.65, 16).slice(2).map(([x, y]) => [x, y + 3.9, 0.5]), [-pw - 0.05, 3.9, 0.5]], chamferRect(0.3, 0.4, 0.08), { up: [0, 0, 1] });
  // scallop crest with a pearl
  K.push(0, 5.5, 0.55, 0, -0.12); scallop(K, 2.4, 0.7, 0xffb8a8, 0xfff0e6); K.pop();
  K.mat(0xd8d0dc, 'plain', CFX.lamp); K.ball(0, 6.05, 1.3, 0.45, 0.45, 0.45, 16, 10);
  K.mat(GOLD, 'plain', FX.gloss); c.hring(K, 0, 5.7, 1.3, 0.36, 0.07, 16, 5);
  // wave canopy carrying the name
  const can = [[-2.9, 0], [2.9, 0]]; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; can.push([Math.cos(a) * 2.9, 0.9 + Math.sin(a) * 0.7]); }
  K.mat(AQ, 'plain', CFX.enamel); c.slab(K, can, 3.85, 4.15, { b: 0.08 });
  K.mat(WHITE, 'plain', CFX.enamel); c.slab(K, can.map(([x, z]) => [x * 0.97, z - 0.05]), 3.75, 3.88, { b: 0.03 });
  c.sign(C, 'CERULEAN GYM', 0, 4.75, 1.0, 5.2, 0.95, { bg: '#1f62c0', fg: '#ffffff', frame: WHITE, size: 0.8, d: 0.25, r: 0.3, shadow: 'rgba(0,20,80,0.5)' });
  K.mat(WHITE, 'plain', CFX.enamel); K.box(0, 4.7, 0.75, 4.6, 0.9, 0.6, { b: 0.05 });
  K.pop();
  // cascade fountains flanking the door
  for (const s of [-1, 1]) {
    const x = s * 4.6, z = hd + 1.0;
    const out = roundRect(3.0, 2.3, 1.0, 5).map(([a, q]) => [x + a, z + q]);
    K.mat(WHITE, 'stone'); c.slab(K, out, -0.3, 0.55, { b: 0.08 });
    K.mat(AQ, 'plain', CFX.enamel); c.slab(K, out.map(([a, q]) => [x + (a - x) * 1.02, z + (q - z) * 1.03]), 0.15, 0.3, { b: 0 });
    c.pool(K, roundRect(2.6, 2.0, 0.95, 5).map(([a, q]) => [x + a, z + q]), 0.57);
    K.mat(WHITE, 'stone'); K.lathe(x, 0.5, z, [[0.3, 0], [0.18, 0.3], [0.16, 0.9], [0.6, 1.15], [0.7, 1.3], [0.6, 1.3], [0, 1.25]], 16);
    c.pool(K, circlePts(0.6, 16).map(([a, q]) => [x + a, z + q]), 1.81);
    const jets = (n, y0, y1, r0, r1, w) => {
      K.mat(0x70d0f0, 'plain', CFX.fall); K.us = 1;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        K.grid(1, 6, (u, v) => { const t = 1 - v, rr = r0 + (r1 - r0) * t, o = (u - 0.5) * w * (1 + t); return [x + ca * rr - sa * o, y1 + (y0 - y1) * t * t + 0.25 * Math.sin(t * Math.PI), z + sa * rr + ca * o]; }, { su: w * 2, sv: y1 - y0, two: true });
        K.mat(0xc8dce4, 'plain', CFX.lamp); K.ball(x + ca * r1, y0, z + sa * r1, 0.13, 0.07, 0.13, 6, 3);
        K.mat(0x70d0f0, 'plain', CFX.fall); K.us = 1;
      }
    };
    jets(8, 0.58, 1.8, 0.65, 0.95, 0.14);
    K.mat(WHITE, 'stone'); K.lathe(x, 1.8, z, [[0.14, 0], [0.1, 0.5], [0.35, 0.65], [0.4, 0.75], [0, 0.72]], 12);
    jets(5, 1.82, 2.55, 0.38, 0.52, 0.1);
    K.mat(0xc8dce4, 'plain', CFX.lamp); K.lathe(x, 2.5, z, [[0.07, 0], [0.05, 0.45], [0.14, 0.6], [0, 0.72]], 8);
    C.rect(x, z, 1.45, 1.1);
    // slim turrets with onion domes
    const tx = s * (hw - 1.3), tz = -hd + 1.5;
    K.mat(WHITE, 'plaster'); K.cyl(tx, H + 0.3, tz, 0.85, 0.75, 3.0, 16, { top: false });
    for (let k = 0; k < 6; k++) { K.push(tx, 0, tz, (k / 6) * TAU); glass(K, archPts(0.35, 1.1, 0.17, 5).map(([x, y]) => [x, y + H + 1.6]), 0.82, false, 0x80e0ff); K.pop(); }
    c.dome(K, tx, H + 3.4, tz, 0.95, 1.7, { col: AQ, onion: 0.25, point: 0.5, ribs: 6, rib: WHITE, rw: 0.04, seg: 18 });
    c.flagPole(C, tx, H + 5.0, tz, 1.6, 1.6, 0.8, [AQ, WHITE, FOAM]);
    // curling wave crests on the front corners
    K.push(s * (hw - 1.6), H + 0.4, hd - 1.6, s * 0.5);
    K.mat(AQ, 'plain', CFX.enamel);
    K.extrude([[-1.3, 0], [1.3, 0], [1.1, 0.5], [0.7, 1.3], [0.1, 1.8], [-0.6, 1.8], [-1.0, 1.4], [-0.9, 1.05], [-0.6, 1.3], [-0.3, 1.1], [-0.4, 0.6], [-0.8, 0.2]].map(([x, y]) => [x * s, y]), -0.2, 0.2, { b: 0.08 });
    K.mat(WHITE, 'plain', CFX.enamel);
    K.tube(curve([[1.2, 0.3, 0], [0.75, 1.3, 0], [0.1, 1.85, 0], [-0.6, 1.85, 0], [-1.05, 1.4, 0], [-0.92, 1.05, 0]], 14).map(([x, y, z]) => [x * s, y, z]), (t) => 0.12 + 0.14 * Math.sin(t * 2.6), 7, { cap: true });
    K.pop();
  }
  c.steps(K, hd, 3.0, 0xe4eef4, { mat: AQ });
  for (const s of [-1, 1]) { bush(K, s * (hw + 0.5), 0.4, 1.5, 0.7, { flowers: [CORAL, 0xffc0d8, 0xffffff], nf: 12 }); C.circ(s * (hw + 0.5), 1.5, 0.6); bush(K, s * (hw + 0.5), 0.4, -1.5, 0.7, { flowers: [0x6aa8ff, 0xffffff], nf: 12 }); C.circ(s * (hw + 0.5), -1.5, 0.6); }
  return 10;
}
