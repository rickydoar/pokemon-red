import { FX, mul, chamferRect } from '../../../hd/town/kit.js';
import { hole, glass, bush } from '../../../hd/town/parts.js';
import { CFX } from '../../../hd/world/civic/mat.js';
import * as c from '../../../hd/world/civic/common.js';

// Exterior of the Viridian Gym: a severe, terraced hall of sandstone and slate under a deep green roof.
// Built through buildCivic(); the door leaves are separate so they can open (see sites.js).

const SAND = [0xc8b494, 0xbfa988, 0xd0bea0, 0xb8a284], PALE = 0xe0d2b8, SLATE = 0x4e5258, SLATE2 = 0x62666c, GREEN = 0x2c6a4c, GREEN2 = 0x3f8a5c, BRONZE = 0xc8963e, RED = 0x8a2a2a;
export const DOOR = { w: 2.8, h: 3.8, y: 0.12, z: -0.55 };
const { HP } = c;

/** The Earth Badge: a sprouting leaf. */
const LEAF = [[0, 1], [0.18, 0.45], [0.62, 0.72], [0.42, 0.2], [0.85, 0.05], [0.4, -0.3], [0.12, -0.55], [0.1, -1], [-0.1, -1], [-0.12, -0.55], [-0.4, -0.3], [-0.85, 0.05], [-0.42, 0.2], [-0.62, 0.72], [-0.18, 0.45]];
function earthBadge(K, r) {
  c.gem(K, LEAF.map(([x, y]) => [x * r, y * r]), r * 0.3, 0x4aa860, CFX.dome);
  K.mat(BRONZE, 'plain', FX.gloss); K.box(0, -r * 0.1, 0, r * 0.08, r * 1.5, r * 0.66, { b: 0.01 });
}

function slit(K, h, lit) {
  K.mat(SLATE, 'stone'); c.reveal(K, h, 0.35);
  glass(K, [[h.x0, h.y0], [h.x1, h.y0], [h.x1, h.y1], [h.x0, h.y1]], -0.35, lit, 0xd8f0d0);
  K.mat(0x2e3036, 'plain', FX.gloss);
  for (let i = 1; i < 3; i++) K.box(h.x0 + (h.w * i) / 3, h.y, -0.25, 0.06, h.h, 0.06, { b: 0 });
  for (let i = 1; i < 4; i++) K.box(h.x, h.y0 + (h.h * i) / 4, -0.25, h.w, 0.06, 0.06, { b: 0 });
  K.mat(PALE, 'stone'); K.box(h.x, h.y1 + 0.18, 0.08, h.w + 0.6, 0.36, 0.26, { b: 0.05 }); K.box(h.x, h.y0 - 0.12, 0.1, h.w + 0.5, 0.24, 0.32, { b: 0.04 });
  K.mat(BRONZE, 'plain', FX.gloss); K.rbox(h.x, h.y1 + 0.18, 0.22, 0.2, 0.2, 0.06, 0, 0, 0.785, { b: 0.01 });
}

function pier(K, x, z, w, d, y0, y1) {
  const n = Math.max(1, Math.round((y1 - y0) / 0.75)), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) { K.mat(mul(K.vary(i % 2 ? SLATE : SLATE2, 0.05), 0.9 + 0.1 * Math.min(1, i / 3)), 'stone'); const j = i % 2 ? 0.05 : 0; K.box(x, y0 + (i + 0.5) * h, z, w + j, h - 0.02, d + j, { b: 0.07, ao: 0.12 }); }
  K.mat(PALE, 'stone'); K.box(x, y1 + 0.12, z, w + 0.3, 0.26, d + 0.3, { b: 0.05 });
  K.mat(BRONZE, 'plain', FX.gloss); K.box(x, y1 - 0.3, z, w + 0.1, 0.12, d + 0.1, { b: 0.02 });
}

function obelisk(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(SLATE, 'stone'); K.box(0, 0.2, 0, 1.0, 0.6, 1.0, { b: 0.06, ao: 0.3 });
  K.mat(PALE, 'stone'); K.box(0, 0.56, 0, 0.86, 0.14, 0.86, { b: 0.03 });
  K.mat(SLATE2, 'stone'); K.lathe(0, 0.6, 0, [[0.42, 0, 0.85], [0.28, 2.0], [0, 2.5, 1.1]], 4, { a0: Math.PI / 4, crease: 0.99 });
  K.mat(BRONZE, 'plain', FX.gloss); K.lathe(0, 2.45, 0, [[0.31, 0], [0.31, 0.1]], 4, { a0: Math.PI / 4 });
  K.lathe(0, 2.6, 0, [[0.29, 0], [0, 0.52]], 4, { a0: Math.PI / 4, crease: 0.99 });
  K.pop();
}

export function viridianGym(C, b) {
  const { K } = C, hw = b.w / 2 - 0.2, hd = b.d / 2, H = 5.2;
  const D = hole(0, DOOR.y + DOOR.h / 2, DOOR.w, DOOR.h);
  // foundation sunk into the slope
  K.mat(SLATE, 'stone'); K.box(0, -1.0, -0.4, hw * 2 + 0.5, 2.4, hd * 2 - 0.3, { b: 0.1 });
  K.mat(0x3a3a40, 'stone'); K.box(0, H / 2, -0.6, hw * 2 - 1.0, H, hd * 2 - 1.4, { b: 0 });

  c.allSides(K, hw, hd, (w, i) => {
    const ws = i === 0 ? [-4.0, 4.0].map((x) => hole(x, 2.9, 1.1, 2.3)) : i === 2 ? [-3.2, 0, 3.2].map((x) => hole(x, 2.9, 1.1, 2.3)) : [-1.9, 1.9].map((x) => hole(x, 2.9, 1.1, 2.3));
    c.ashlarWall(K, -w, w, 0, H, { col: SAND[0], cols: SAND, holes: i === 0 ? [D, ...ws] : ws, row: 0.62, d: 0.1, bev: 0.08, gap: 0.04, margin: 0.02 });
    ws.forEach((h, k) => slit(K, h, i === 0 ? false : (i + k) % 3 === 0));
    const spans = i === 0 ? [[-w, -1.5], [1.5, w]] : [[-w, w]];
    for (const [a, e] of spans) {
      K.mat(SLATE, 'stone'); K.box((a + e) / 2, 0.2, 0.15, e - a, 1.6, 0.4, { b: 0.08, ao: 0.3 });
      K.mat(PALE, 'stone'); K.box((a + e) / 2, 1.06, 0.15, e - a, 0.16, 0.5, { b: 0.04 });
    }
    // strata frieze
    K.mat(GREEN, 'plain', CFX.enamel); K.box(0, H - 0.45, 0.12, w * 2, 0.4, 0.1, { b: 0.02 });
    K.mat(BRONZE, 'plain', FX.gloss);
    for (let x = -w + 0.8; x < w - 0.6; x += 0.8) K.face([[x - 0.25, H - 0.58, 0.18], [x + 0.25, H - 0.58, 0.18], [x, H - 0.32, 0.18]], [0, 0, 1]);
    if (i % 2) { pier(K, 0, 0.25, 0.9, 0.7, -0.5, H - 0.9); K.push(0, 0, 0.6); c.banner(C, 0, 4.0, 0.15, 0.8, 2.3, RED, { trim: 0xe0b050, mark: LEAF, markCol: 0x7ad08a }); K.pop(); }
    if (i === 2) for (const x of [-1.6, 1.6]) pier(K, x, 0.2, 0.8, 0.6, -0.5, H - 0.9);
  });

  // cornice and lower roof
  K.mat(PALE, 'stone'); c.band(K, hw, hd, H - 0.2, [[0.14, 0, 0.7], [0.2, 0.2, 0.8], [0.4, 0.3, 0.85], [0.45, 0.6], [0.4, 0.7, 1.05]]);
  const roof = { col: GREEN, alt: GREEN2, trim: PALE, trimTex: 'stone', ridge: BRONZE, under: 0x5a4a3a, tw: 0.6, step: 0.45, flare: 0.35, thick: 0.25 };
  const R1 = c.hipRoof(K, hw + 0.7, hd + 0.7, H + 0.55, 1.5, { ...roof, run: 2.4, deck: SLATE });
  // upper hall
  const a = R1.tw - 0.3, d = R1.td - 0.3, y = R1.top, th = 1.9;
  c.allSides(K, a, d, (w, i) => {
    const n = i % 2 ? 1 : 3, ws = Array.from({ length: n }, (_, k) => hole((k - (n - 1) / 2) * 2.6, y + 1.0, 1.5, 0.9));
    c.ashlarWall(K, -w, w, y, y + th, { col: SLATE2, cols: [SLATE, SLATE2, 0x585c62], holes: ws, row: 0.48, d: 0.08, margin: 0 });
    for (const h of ws) { K.mat(0x2e3036, 'stone'); c.reveal(K, h, 0.25); glass(K, [[h.x0, h.y0], [h.x1, h.y0], [h.x1, h.y1], [h.x0, h.y1]], -0.25, true); K.mat(BRONZE, 'plain', FX.gloss); K.box(h.x, h.y, -0.15, 0.07, h.h, 0.07, { b: 0 }); K.box(h.x, h.y0 - 0.06, 0.05, h.w + 0.3, 0.12, 0.2, { b: 0.02 }); }
  });
  K.mat(PALE, 'stone'); c.cornice(K, a, d, y + th - 0.1, 0.3, 0.35);
  const R2 = c.hipRoof(K, a + 0.7, d + 0.7, y + th + 0.3, 2.0, { ...roof, run: Math.min(a, d) + 0.2, deck: SLATE });
  // crest on the ridge
  K.mat(SLATE, 'stone'); K.box(0, R2.top + 0.2, 0, 1.6, 0.5, 1.2, { b: 0.06 });
  c.spinner(C, 0, R2.top + 0.4, 0, 0.5, 1.2, (S) => {
    earthBadge(S, 1.15);
    S.mat(BRONZE, 'plain', FX.gloss); S.torus(0, 0, 0, 1.35, 0.08, 32, 6);
  }, 0.7, BRONZE);
  for (const s of [-1, 1]) { K.mat(BRONZE, 'plain', FX.gloss); K.lathe(s * (R2.tw + 0.1), R2.top, 0, [[0.2, 0], [0.12, 0.3], [0.2, 0.5], [0, 1.1]], 8); }

  // corner bastions
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (hw - 0.35), z = sz * (hd - 0.4);
    pier(K, x, z, 1.5, 1.5, -1.5, H + 1.0);
    obelisk(K, x, H + 1.3, z, 0.85);
  }

  // portico
  K.push(0, 0, hd);
  K.mat(SLATE, 'stone'); c.reveal(K, D, 0.9);
  K.mat(0x15141a, 'plain'); K.face([[D.x0, D.y0, -0.9], [D.x1, D.y0, -0.9], [D.x1, D.y1, -0.9], [D.x0, D.y1, -0.9]], [0, 0, 1]);
  K.mat(PALE, 'stone');
  K.sweep([[D.x1 + 0.18, 0, 0.08], [D.x1 + 0.18, D.y1 + 0.18, 0.08], [D.x0 - 0.18, D.y1 + 0.18, 0.08], [D.x0 - 0.18, 0, 0.08]], chamferRect(0.36, 0.3, 0.05), { up: [0, 0, 1], smooth: 0 });
  for (const s of [-1, 1]) {
    pier(K, s * 2.45, 0.55, 1.2, 1.3, -0.4, 4.5);
    C.rect(s * 2.45, hd + 0.55, 0.65, 0.7, 0, 6);
    K.push(s * 2.45, 0, 1.22); c.banner(C, 0, 4.0, 0.16, 0.85, 2.5, RED, { trim: 0xe0b050, mark: LEAF, markCol: 0x7ad08a }); K.pop();
  }
  K.mat(PALE, 'stone'); K.box(0, 5.35, 0.45, 6.8, 1.25, 2.0, { b: 0.08, ao: 0.15 });
  K.mat(SLATE, 'stone'); K.box(0, 6.08, 0.45, 7.2, 0.24, 2.3, { b: 0.05 });
  c.sign(C, 'VIRIDIAN GYM', 0, 5.35, 1.45, 5.6, 0.85, { bg: '#1f3a2e', fg: '#f0c878', edge: '#c8963e', frame: BRONZE, r: 0.04, style: 'serif', track: 0.1, size: 0.8, shadow: 'rgba(0,0,0,0.6)' });
  // stepped pediment
  K.mat(SAND[1], 'stone'); K.extrude([[-3.3, 6.2], [3.3, 6.2], [3.3, 6.6], [2.5, 6.6], [2.5, 7.1], [1.6, 7.1], [1.6, 7.7], [-1.6, 7.7], [-1.6, 7.1], [-2.5, 7.1], [-2.5, 6.6], [-3.3, 6.6]], -0.6, 1.3, { b: 0.06, smooth: 0.99 });
  K.mat(GREEN, 'plain', CFX.enamel); c.disc(K, 0, 7.05, 1.3, 0.95, 0.12, 28);
  K.mat(BRONZE, 'plain', FX.gloss); K.torus(0, 7.05, 1.43, 0.97, 0.08, 28, 6);
  K.push(0, 7.05, 1.5); earthBadge(K, 0.68); K.pop();
  K.pop();
  c.steps(K, hd, 3.4, PALE, { flare: 0.6, mat: RED });
  K.mat(PALE, 'stone'); K.box(0, 0.0, hd - 0.4, DOOR.w, 0.24, 1.0, { b: 0.02 });

  // forecourt: obelisks and clipped evergreens
  for (const s of [-1, 1]) {
    obelisk(K, s * 3.6, C.gy(s * 3.6, hd + 2.2), hd + 2.2, 1.0); C.circ(s * 3.6, hd + 2.2, 0.6);
    c.planter(C, s * 4.6, hd + 0.75, 2.2, 0.8, { col: SLATE2, cap: PALE, leaf: 0x3a7a44, h: 0.55 });
    c.topiary(K, s * 6.6, C.gy(s * 6.6, hd + 0.6) - 0.1, hd + 0.6, 2.6, 0x2f6e44); C.circ(s * 6.6, hd + 0.6, 0.6);
    for (const z of [-2.5, 2.0]) bush(K, s * (hw + 0.9), C.gy(s * (hw + 0.9), z) + 0.3, z, 0.6, { col: 0x3a7a44, n: 3 });
  }
  return 11;
}

/** One door leaf, hinged at x = 0 and reaching to x = w. */
export function gymLeaf(K) {
  const w = DOOR.w / 2, h = DOOR.h;
  K.mat(0x5a3a2c, 'boards'); K.box(w / 2, h / 2, 0, w - 0.02, h, 0.14, { b: 0.02, grain: 1 });
  for (const [y, ph] of [[0.95, 1.2], [2.7, 1.5]]) {
    K.mat(0x4a2e24, 'wood'); K.box(w / 2, y, 0.08, w - 0.4, ph, 0.04, { b: 0.02 });
    K.mat(BRONZE, 'plain', FX.gloss);
    for (const q of [-1, 1]) { K.box(w / 2, y + (q * ph) / 2, 0.11, w - 0.36, 0.06, 0.04, { b: 0.01 }); K.box(w / 2 + q * (w - 0.4) / 2, y, 0.11, 0.06, ph, 0.04, { b: 0.01 }); }
    K.rbox(w / 2, y, 0.12, 0.36, 0.36, 0.05, 0, 0, 0.785, { b: 0.02 });
  }
  K.mat(BRONZE, 'plain', FX.gloss); K.torus(w - 0.22, 1.75, 0.16, 0.13, 0.03, 12, 5); K.ball(w - 0.22, 1.9, 0.12, 0.07, 0.07, 0.05, 8, 5);
}

/** Chains and a padlock across the shut doors. */
export function gymLock(K) {
  K.mat(0x6a6e78, 'plain', FX.gloss);
  for (const s of [-1, 1]) for (let i = 0; i <= 14; i++) {
    const t = i / 14, x = s * 1.5 * (1 - 2 * t), y = 2.5 - t * 1.6 - Math.sin(t * Math.PI) * 0.25;
    K.push(x, y, 0.22, 0, i % 2 ? HP : 0, s * 0.49); K.push(0, 0, 0, 0, 0, 0, [1.4, 1, 1]); K.torus(0, 0, 0, 0.07, 0.022, 8, 4); K.pop(); K.pop();
  }
  K.mat(BRONZE, 'plain', FX.gloss); K.box(0, 1.3, 0.3, 0.42, 0.36, 0.14, { b: 0.05 });
  K.mat(0x8a8e98, 'plain', FX.gloss); K.torus(0, 1.48, 0.3, 0.13, 0.035, 10, 5, Math.PI);
  K.mat(0x1a1a20, 'plain'); K.box(0, 1.28, 0.375, 0.05, 0.12, 0.01, { b: 0 });
}
