import { FX, mix, archPts, chamferRect, roundRect, curve } from '../../../../hd/town/kit.js';
import { wall, hole } from '../../../../hd/town/parts.js';
import { CFX } from '../../../../hd/world/civic/mat.js';
import * as c from '../../../../hd/world/civic/common.js';
import { COL, TAU, HP, Q, fireBowl, flamePts, boulder, spire } from './town-kit.js';
import { hooks } from './town-world.js';

// Cinnabar Gym: a brick blast furnace with iron bands, glowing grates and a flame crest.

const BRICK = [0xa8452e, 0xb85234, 0x9a3c2a, 0xc0603a, 0x8e3a2c], IRON = 0x3c3842, IRON2 = 0x56505c, GOLD = 0xf0b040, COPPER = 0xc8703a;
const DOOR = { w: 3.0, h: 3.9 };

/** Glowing furnace mouth in hole h, crossed by iron bars. */
function grate(K, h, o = {}) {
  const d = o.d ?? 0.35;
  K.mat(0x4a2a28, 'stone'); c.reveal(K, h, d);
  K.mat(0xffffff, 'plain', CFX.lamp);
  K.grid(1, 3, (u, v) => [h.x0 + h.w * u, h.y0 + h.h * v, -d], { col: (u, v) => mix(0xe86a18, 0x5a1408, Math.min(1, v * 1.1)) });
  K.mat(0xffffff, 'plain', CFX.fire);
  for (let i = 0; i < 5; i++) {
    const cx = h.x0 + (h.w * (i + 0.5)) / 5, w = h.w / 7, t = h.h * (0.45 + 0.3 * ((i * 3) % 4) / 3);
    const ids = [[cx - w, h.y0, 0.2], [cx + w, h.y0, 0.2], [cx + w * 0.3, h.y0 + t, 1]].map(([x, y, v]) => K.rawUV(K.v(x, y, -d + 0.12, 0, 0, 1), 0, v));
    K.otri(...ids);
  }
  K.mat(IRON, 'plain', FX.gloss);
  const n = o.bars ?? Math.max(2, Math.round(h.w / 0.4));
  for (let i = 1; i < n; i++) K.box(h.x0 + (h.w * i) / n, h.y, -0.12, 0.08, h.h, 0.08, { b: 0 });
  for (const t of [0.3, 0.7]) K.box(h.x, h.y0 + h.h * t, -0.1, h.w, 0.08, 0.08, { b: 0 });
  // frame
  K.mat(IRON2, 'plain', FX.gloss);
  for (const s of [-1, 1]) K.box(h.x + s * (h.w / 2 + 0.1), h.y, 0.08, 0.22, h.h + 0.2, 0.24, { b: 0.04, skip: 'z' });
  K.box(h.x, h.y1 + 0.12, 0.1, h.w + 0.5, 0.26, 0.28, { b: 0.04, skip: 'z' });
  K.box(h.x, h.y0 - 0.12, 0.14, h.w + 0.6, 0.26, 0.36, { b: 0.04, skip: 'z' });
  K.mat(GOLD, 'plain', FX.gloss);
  for (const s of [-1, 1]) for (const t of [h.y0 - 0.12, h.y1 + 0.12]) K.ball(h.x + s * (h.w / 2 + 0.1), t, 0.3, 0.06, 0.06, 0.05, 5, 3);
}

function rivets(K, x0, x1, y, z, gap = 0.6) {
  if (Q < 0.6) return;
  K.mat(GOLD, 'plain', FX.gloss);
  const n = Math.max(1, Math.round((x1 - x0) / gap));
  for (let i = 0; i <= n; i++) K.ball(x0 + ((x1 - x0) * i) / n, y, z, 0.055, 0.055, 0.04, 5, 3);
}

/** Layered flame crest on the XY plane, base at the origin. */
export function flameCrest(K, s, both = false) {
  const layer = (k, dy, col, z0, z1, fx) => {
    K.mat(col, 'plain', fx);
    const pts = flamePts(s * k, 22).map(([x, y]) => [x, y + dy * s]);
    K.extrude(pts, z0 * s, z1 * s, { b: 0.02 * s, back: both });
  };
  layer(1.12, -0.04, GOLD, -0.06, 0.04, FX.gloss);
  layer(1.0, 0, 0xe8401e, -0.08, 0.08, CFX.enamel);
  layer(0.7, 0.05, 0xff8a20, both ? -0.12 : 0.06, 0.12, CFX.lamp);
  layer(0.42, 0.08, 0xffd860, both ? -0.15 : 0.1, 0.15, CFX.lamp);
}

function brazier(C, H, x, y, z, s = 1, fire = 1.3) {
  const p = fireBowl(C.K, x, y, z, 0.6 * s);
  H.fire(p, fire * s);
}

function stack(K, H, x, z, y0, y1, r) {
  K.mat(BRICK[0], 'masonry'); K.cyl(x, y0, z, r * 1.25, r, y1 - y0, 14, { top: false, k0: 0.8 });
  K.mat(IRON, 'plain', FX.gloss);
  for (let t = 0.15; t < 0.95; t += 0.22) { const rr = r * 1.25 - r * 0.25 * t; K.lathe(x, y0 + (y1 - y0) * t, z, [[rr - 0.02, 0], [rr + 0.08, 0.03], [rr + 0.08, 0.3], [rr - 0.03, 0.33]], 14); }
  K.mat(IRON2, 'plain', FX.gloss);
  K.lathe(x, y1 - 0.2, z, [[r, 0], [r + 0.3, 0.3], [r + 0.35, 0.8], [r + 0.1, 0.85], [r - 0.1, 0.3, 0.4]], 14);
  K.mat(GOLD, 'plain', FX.gloss); c.hring(K, x, y1 + 0.3, z, r + 0.36, 0.06, 14, 4);
  K.mat(0xff6a20, 'plain', CFX.pulse); K.lathe(x, y1 + 0.3, z, [[r + 0.05, 0], [0, 0.1]], 12);
  H.fire(K.world(x, y1 + 0.35, z), r * 1.9);
  H.smoke(x, y1 + 2.2, z, { n: 12, rise: 12, drift: 9, r0: 0.8, r1: 3.4, speed: 0.09, alpha: 0.55, col: 0x7a7078, hard: 0.7, far: 300 });
}

export function gym(C, b) {
  const { K } = C, H = hooks(C), hw = b.w / 2 - 0.4, hd = b.d / 2 - 0.3, F0 = 0.9, T = 5.4;
  // front wall sits at hd; the door face is recessed behind the gatehouse
  const fz = hd - 0.6;
  K.mat(COL.basaltDark, 'stone'); K.box(0, -0.2, -0.3, hw * 2, 1.2, hd * 2 - 0.6, { b: 0.05, skip: 'y' });

  K.push(0, 0, -0.3);
  const bd = hd - 0.3;
  c.plinth(K, hw, bd, F0, { gap: 1.7, col: COL.basalt, cols: COL.basalts, cap: IRON2, dressed: true, row: 0.45 });
  const D = hole(0, 0.1 + DOOR.h / 2, DOOR.w, DOOR.h);
  c.allSides(K, hw, bd, (w, i) => {
    const xs = i === 0 ? [-5.6, 5.6] : i === 2 ? [-5, 0, 5] : [-3.2, 3.2];
    const ws = xs.map((x) => hole(x, 2.9, i === 0 ? 2.2 : 1.8, 2.2));
    c.ashlarWall(K, -w, w, F0, T, { col: BRICK[0], cols: BRICK, holes: i === 0 ? [D, ...ws] : ws, row: 0.5, aspect: 2.2, d: 0.07, bev: 0.06, margin: 0.15 });
    for (const h of ws) { grate(K, h); H.glow(h.x, h.y - 0.4, 0.6, 2.0, [0.3, 0.09, 0.02]); }
    // iron bands
    K.mat(IRON, 'plain', FX.gloss);
    K.box(0, T - 0.6, 0.1, w * 2 + 0.3, 0.4, 0.2, { b: 0.03, skip: 'z' });
    rivets(K, -w + 0.4, w - 0.4, T - 0.6, 0.21, 0.8);
    const spans = i === 0 ? [[-w, -2.2], [2.2, w]] : [[-w, w]];
    K.mat(IRON, 'plain', FX.gloss);
    for (const [a, e] of spans) K.box((a + e) / 2, 1.3, 0.1, e - a, 0.22, 0.16, { b: 0.02, skip: 'z' });
    // buttresses of basalt
    const bx = i === 0 ? [] : i === 2 ? [-2.5, 2.5] : [0];
    for (const x of bx) {
      for (let k = 0; k < 4; k++) { const d = 1.0 - k * 0.2; K.mat(K.vary(COL.basalts[k], 0.06), 'stone'); K.box(x, 0.6 + k * 1.2, d / 2, 1.2, 1.18, d, { b: 0.08, ao: 0.15, skip: 'z' }); }
      K.mat(GOLD, 'plain', FX.gloss); K.rbox(x, 4.9, 0.2, 1.3, 0.2, 0.5, 0.5, 0, 0, { b: 0.04 });
    }
    // copper pipes running up the side walls
    if (i % 2) for (const s of [-1, 1]) {
      const x = s * 5.0;
      K.mat(COPPER, 'plain', FX.gloss);
      K.tube(curve([[x, 0.5, 0.45], [x, 3.5, 0.45], [x, 4.4, 0.45], [x - s * 0.4, 5.0, 0.5], [x - s * 1.2, 5.6, 0.2], [x - s * 1.4, 6.2, -1.2]], 12), 0.22, 8);
      K.mat(IRON, 'plain', FX.gloss); for (const y of [1.4, 2.6, 3.8]) K.cyl(x, y, 0.45, 0.28, 0.28, 0.16, 8, { bottom: true });
      K.mat(0xd83a2a, 'plain', FX.gloss); K.torus(x, 2.0, 0.85, 0.3, 0.05, 12, 4); K.box(x, 2.0, 0.85, 0.6, 0.05, 0.05, { b: 0 }); K.box(x, 2.0, 0.85, 0.05, 0.6, 0.05, { b: 0 });
    }
    if (i === 0) {
      K.mat(BRICK[2], 'stone'); wall(K, -1.7, 1.7, 0, F0, [D]);
      for (const s of [-1, 1]) {
        K.push(s * 3.75, 0, 0.1);
        c.banner(C, 0, 4.5, 0.25, 0.95, 2.8, 0xc8321e, { trim: GOLD, mark: [[0, -0.8], [0.6, -0.5], [0.7, 0.1], [0.3, 0.5], [0.1, 1.2], [-0.3, 0.6], [-0.7, 0.1], [-0.6, -0.5]], markCol: 0xffc040, point: true });
        K.pop();
      }
    }
  });
  for (const s of [-1, 1]) { C.rect(s * (hw + 0.5), -0.3, 0.5, 0.6); C.rect(s * 2.5, -hd - 0.5, 0.6, 0.5); }

  // cornice and roof deck
  K.mat(IRON, 'plain', FX.gloss); c.band(K, hw, bd, T - 0.1, [[0.15, 0, 0.7], [0.25, 0.15], [0.5, 0.35, 0.85], [0.55, 0.7], [0.45, 0.8, 1.1]]);
  K.mat(GOLD, 'plain', FX.gloss); c.band(K, hw + 0.55, bd + 0.55, T + 0.4, [[0.04, 0], [0.04, 0.1]]);
  K.mat(0x4a4046, 'stone'); K.box(0, T + 0.65, 0, hw * 2 + 0.8, 0.14, bd * 2 + 0.8, { b: 0 });
  // crenellated parapet with flame-shaped merlons
  c.allSides(K, hw + 0.2, bd + 0.2, (w, i) => {
    const n = Math.round((w * 2) / 1.6);
    for (let k = 0; k < n; k++) {
      const x = -w + ((k + 0.5) * w * 2) / n;
      if (i === 0 && Math.abs(x) < 3.6) continue;
      K.mat(k % 2 ? BRICK[1] : BRICK[0], 'stone');
      K.extrude([[x - 0.45, T + 0.7], [x + 0.45, T + 0.7], [x + 0.45, T + 1.2], [x, T + 1.75], [x - 0.45, T + 1.2]], -0.2, 0.2, { b: 0.05 });
    }
  });

  // the furnace: a tapering iron-banded kiln
  const ky = T + 0.7, kz = -1.2, kr = 4.6, kh = 5.2;
  const prof = [[kr, 0, 0.8], [kr * 0.98, 1.0], [kr * 0.9, 2.2], [kr * 0.72, 3.4], [kr * 0.5, 4.4], [kr * 0.4, kh]];
  const rAt = (y) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); } return prof[prof.length - 1][0]; };
  K.mat(b.roof ?? 0xc8402a, 'plain', CFX.enamel); K.lathe(0, ky, kz, prof, c.seg(28, 16), { crease: 0.3 });
  K.mat(IRON, 'plain', FX.gloss);
  for (const y of [0.1, 2.1, 3.4, 4.4]) { const r = rAt(y + 0.15); K.lathe(0, ky + y, kz, [[r + 0.02, 0], [r + 0.14, 0.05], [r + 0.1, 0.3], [r - 0.1, 0.36]], c.seg(28, 16)); }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    K.mat(IRON2, 'plain', FX.gloss);
    K.tube(prof.map(([r, y]) => [Math.cos(a) * (r + 0.05), ky + y, kz + Math.sin(a) * (r + 0.05)]), 0.1, 4);
    // glowing vents between the ribs
    K.push(0, ky, kz, HP - a - TAU / 24);
    K.mat(0xffffff, 'plain', CFX.fire);
    const pts = archPts(0.9, 1.3, 0.45, 6);
    const ids = pts.map(([x, y]) => K.rawUV(K.v(x, 0.6 + y, rAt(0.6 + y) + 0.06, 0, 0.1, 1), 0, y / 1.3));
    for (let k = 1; k < ids.length - 1; k++) K.otri(ids[0], ids[k], ids[k + 1]);
    K.mat(IRON, 'plain', FX.gloss);
    K.tube(pts.map(([x, y]) => [x, 0.6 + y, rAt(0.6 + y) + 0.08]), 0.07, 4);
    K.rod([0, 0.6, rAt(0.6) + 0.1], [0, 1.9, rAt(1.9) + 0.1], 0.04, 0.04, 4);
    K.pop();
  }
  // crown of the kiln holding the great fire
  K.mat(IRON, 'plain', FX.gloss);
  K.lathe(0, ky + kh - 0.1, kz, [[kr * 0.4, 0], [kr * 0.38, 0.8], [kr * 0.55, 1.4], [kr * 0.58, 1.7], [kr * 0.5, 1.7, 0.5], [0, 1.3, 0.4]], 20);
  K.mat(GOLD, 'plain', FX.gloss); c.hring(K, 0, ky + kh + 1.5, kz, kr * 0.58, 0.1, 20, 5);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = kr * 0.56; K.rod([Math.cos(a) * r, ky + kh + 1.5, kz + Math.sin(a) * r], [Math.cos(a) * (r + 0.5), ky + kh + 2.6, kz + Math.sin(a) * (r + 0.5)], 0.14, 0.02, 5); }
  K.mat(0xff6a20, 'plain', CFX.pulse); K.lathe(0, ky + kh + 1.35, kz, [[kr * 0.5, 0], [0, 0.3]], 16);
  H.fire(K.world(0, ky + kh + 1.4, kz), 4.2);
  H.embers(0, ky + kh + 3, kz, { n: 16, spread: 2, rise: 7, size: 0.09, far: 160 });
  H.glow(0, ky + kh + 3.5, kz, 7, [0.5, 0.18, 0.04]);

  // twin stacks at the back corners
  for (const s of [-1, 1]) {
    stack(K, H, s * 6.3, -3.6, T + 0.6, T + 8.5 - (s > 0 ? 1.2 : 0), 1.05);
    K.mat(COPPER, 'plain', FX.gloss);
    K.tube(curve([[s * 3.6, ky + 2.6, kz - 0.8], [s * 4.8, ky + 3.6, -2.6], [s * 5.6, ky + 3.4, -3.2], [s * 6.0, ky + 2.6, -3.5]], 10), 0.35, 8);
  }
  // corner piers with braziers
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (hw - 0.3), z = sz * (bd - 0.3);
    for (let k = 0; k < 7; k++) { K.mat(K.vary(COL.basalts[k % 5], 0.06), 'stone'); const j = k % 2 ? 0.08 : 0; K.box(x, 0.3 + k * 1.0, z, 1.7 + j, 0.98, 1.7 + j, { b: 0.08, ao: 0.12 }); }
    K.mat(IRON, 'plain', FX.gloss); K.box(x, 6.95, z, 2.1, 0.35, 2.1, { b: 0.06 });
    K.mat(GOLD, 'plain', FX.gloss); K.box(x, 5.8, z, 1.86, 0.16, 1.86, { b: 0.03 });
    if (sz > 0) brazier(C, H, x, 7.1, z, 1.4, 1.5);
    else { K.mat(BRICK[1], 'plain', CFX.enamel); K.lathe(x, 7.1, z, [[1.2, 0], [0, 1.8]], 4, { a0: 0.785 }); }
  }
  K.pop();

  // gatehouse
  K.push(0, 0, fz);
  // iron double doors
  K.mat(0x3a2a2a, 'stone'); c.reveal(K, D, 0.3);
  for (const s of [-1, 1]) {
    K.mat(0x6a2a22, 'plain', CFX.enamel); K.box(s * DOOR.w / 4, 0.1 + DOOR.h / 2, -0.25, DOOR.w / 2 - 0.03, DOOR.h, 0.12, { b: 0.02 });
    K.mat(IRON, 'plain', FX.gloss);
    for (const y of [0.5, 2.0, 3.5]) K.box(s * DOOR.w / 4, y, -0.17, DOOR.w / 2 - 0.06, 0.24, 0.06, { b: 0.02 });
    K.box(s * 0.08, 2.05, -0.17, 0.12, DOOR.h, 0.06, { b: 0.01 });
    rivets(K, s * 0.3, s * 1.3, 0.5, -0.13, 0.33); rivets(K, s * 0.3, s * 1.3, 3.5, -0.13, 0.33);
    // glowing slit in each leaf
    K.mat(0xff8a30, 'plain', CFX.lamp); K.box(s * 0.8, 2.85, -0.18, 0.7, 0.5, 0.03, { b: 0 });
    K.mat(IRON, 'plain', FX.gloss); for (const o of [-0.2, 0, 0.2]) K.box(s * 0.8 + o, 2.85, -0.16, 0.05, 0.5, 0.04, { b: 0 });
    K.mat(GOLD, 'plain', FX.gloss); K.torus(s * 0.4, 1.5, -0.12, 0.16, 0.04, 10, 4);
  }
  // massive jambs
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) { K.mat(K.vary(COL.basalts[k], 0.06), 'stone'); const j = k % 2 ? 0.1 : 0; K.box(s * 2.25, 0.35 + k * 0.9, 0.35, 1.4 + j, 0.88, 1.3 + j, { b: 0.08, ao: 0.15 }); }
    K.mat(IRON, 'plain', FX.gloss); K.box(s * 1.6, 2.05, 0.1, 0.22, 4.1, 0.5, { b: 0.03 });
    C.rect(s * 2.25, fz + 0.4, 0.72, 0.65);
    K.push(s * 2.25, 1.6, 1.02); flameCrest(K, 1.3); K.pop();
  }
  // lintel with the name
  K.mat(IRON, 'plain', FX.gloss); K.box(0, 4.25, 0.3, 6.2, 0.4, 1.5, { b: 0.05 });
  K.mat(BRICK[1], 'masonry'); K.box(0, 5.2, -0.4, 6.6, 1.6, 3.0, { b: 0.08, ao: 0.1 });
  K.mat(IRON2, 'plain', FX.gloss); K.box(0, 6.1, -0.4, 7.0, 0.3, 3.3, { b: 0.06 });
  c.sign(C, 'CINNABAR GYM', 0, 5.2, 1.1, 5.8, 1.05, { bg: '#2e2226', fg: '#ffb040', edge: '#e8602a', frame: GOLD, r: 0.06, size: 0.78, track: 0.06, shadow: 'rgba(200,40,0,0.8)' });
  // arched backplate and crest
  K.mat(IRON, 'plain', FX.gloss);
  K.extrude(archPts(4.6, 3.6, 2.3, 14).map(([x, y]) => [x, y + 6.2]), -0.6, 0.5, { b: 0.08 });
  K.mat(0x7a1e18, 'plain', CFX.room);
  { const pts = archPts(3.9, 3.2, 1.95, 14); const ids = pts.map(([x, y]) => K.rawUV(K.v(x, y + 6.3, 0.52, 0, 0, 1), x / 3.9 + 0.5, y / 3.2)); for (let k = 1; k < ids.length - 1; k++) K.otri(ids[0], ids[k], ids[k + 1]); }
  K.mat(GOLD, 'plain', FX.gloss);
  K.sweep(archPts(4.3, 3.45, 2.15, 14).slice(2).map(([x, y]) => [x, y + 6.25, 0.55]), chamferRect(0.16, 0.14, 0.03), { up: [0, 0, 1] });
  // sun rays behind the crest
  for (let i = 0; i < 11; i++) { const a = (i / 10) * Math.PI, l = i % 2 ? 0.7 : 1.2; K.rod([Math.cos(a) * 2.2, 7.5 + Math.sin(a) * 2.2, 0], [Math.cos(a) * (2.3 + l), 7.5 + Math.sin(a) * (2.3 + l), 0], 0.2, 0.02, 4); }
  K.push(0, 6.35, 0.75); flameCrest(K, 3.6); K.pop();
  H.glow(0, 8, 1.6, 3.5, [0.4, 0.15, 0.03]);
  for (const s of [-1, 1]) brazier(C, H, s * 2.95, 6.25, 0.5, 0.8, 1.4);
  H.mark('lock', 0, 0, 0);
  K.pop();
  c.steps(K, fz, 3.0, COL.basaltLight, { flare: 0.2 });
  K.mat(COL.basaltLight, 'stone'); K.box(0, -0.1, fz + 1.3, 3.6, 0.28, 1.2, { b: 0.03 });

  // flanking braziers and obsidian spires; the guard stands to the right of the door
  for (const s of [-1, 1]) {
    const x = s * 3.9, z = b.d / 2 + 0.9;
    K.mat(COL.basalt, 'stone'); K.lathe(x, -0.3, z, [[0.7, 0, 0.7], [0.7, 0.6], [0.5, 0.75], [0.42, 1.6], [0.6, 1.75], [0, 1.75]], 8);
    brazier(C, H, x, 1.45, z, 1.05, 1.5);
    C.circ(x, z, 0.65); H.take(x, z, 1.2);
    const ox = s * 7.6, oz = b.d / 2 + 0.3;
    spire(K, ox, -0.2, oz, 0.8, 3.0, 0x3e3644); spire(K, ox + s * 0.9, -0.2, oz - 0.6, 0.6, 1.9, 0x4a4048); boulder(K, ox - s * 0.8, 0, oz + 0.4, 0.6, 0.6, 0.5);
    K.mat(0xff6a20, 'plain', CFX.pulse); K.push(ox, 0.3, oz + 0.65, 0, 0.3); K.lathe(0, 0, 0, [[0.18, 0], [0.2, 0.5], [0, 0.9]], 5, { crease: 0.99 }); K.pop();
    C.circ(ox, oz, 1.0); H.take(ox, oz, 1.8);
  }
  return 11;
}

/** Chains and an oversized padlock across the gym door, in the door's frame. */
export function gymLock(K) {
  const link = (x, y, z, ang, i) => {
    K.push(x, y, z, 0, 0, ang, [1.5, 1, 1]); if (i % 2) K.push(0, 0, 0, 0, HP);
    K.torus(0, 0, 0, 0.085, 0.03, 8, 4);
    if (i % 2) K.pop(); K.pop();
  };
  const chain = (ax, ay, bx, by, drop, z) => {
    const n = Math.round(Math.hypot(bx - ax, by - ay) / 0.2);
    K.mat(0xb8bcc8, 'plain', FX.gloss);
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t - drop * 4 * t * (1 - t);
      link(x, y, z, Math.atan2(by - ay - drop * 4 * (1 - 2 * t), bx - ax), i);
    }
  };
  chain(-1.6, 3.0, 1.6, 0.9, 0.25, 0.05); chain(1.6, 3.0, -1.6, 0.9, 0.25, 0.1); chain(-1.6, 1.75, 1.6, 1.75, 0.2, 0.14);
  K.mat(IRON, 'plain', FX.gloss); for (const s of [-1, 1]) for (const y of [0.9, 1.75, 3.0]) K.box(s * 1.6, y, 0.1, 0.3, 0.3, 0.3, { b: 0.04 });
  // padlock
  K.push(0, 1.45, 0.3, 0, 0, 0.08, 1.25);
  K.mat(0xd0d4de, 'plain', FX.gloss);
  K.tube([[-0.24, 0.2, 0], [-0.24, 0.45, 0], ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI - (i / 8) * Math.PI; return [Math.cos(a) * 0.24, 0.45 + Math.sin(a) * 0.24, 0]; }), [0.24, 0.2, 0]], 0.07, 8);
  K.mat(0xf0b030, 'plain', FX.gloss); K.extrude(roundRect(0.8, 0.66, 0.14, 3), -0.12, 0.12, { b: 0.05 });
  K.mat(0xc8801e, 'plain', FX.gloss); K.extrude(roundRect(0.62, 0.48, 0.1, 3), 0.12, 0.14, { b: 0.01, back: false });
  K.mat(0x2a1a14); c.disc(K, 0, 0.06, 0.14, 0.08, 0.02, 10, 0); K.extrude([[-0.04, 0.04], [0.04, 0.04], [0.07, -0.15], [-0.07, -0.15]], 0.14, 0.16, { b: 0, back: false });
  K.pop();
  // scorched note
  K.push(0.95, 1.05, 0.2, 0, 0, -0.15);
  K.mat(0x5a3a28); K.box(0, 0, 0, 0.62, 0.5, 0.02, { b: 0 });
  K.mat(0xf4e4c0); K.box(0, 0.01, 0.012, 0.54, 0.42, 0.01, { b: 0 });
  K.mat(0x6a3a2a); for (let i = 0; i < 4; i++) K.box(-0.02 * (i % 2), 0.13 - i * 0.08, 0.02, 0.38 - (i % 2) * 0.08, 0.025, 0.005, { b: 0 });
  K.pop();
}
