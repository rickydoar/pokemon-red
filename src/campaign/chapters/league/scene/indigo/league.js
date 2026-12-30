import { coneRoof, lantern } from '../../../../../hd/town/parts.js';
import { FX, CFX, P, ASHLAR, TAU, HP, QK, seg, c, chamferRect, archPts, circlePts, glass, stone, gold, glaze, finial, bowl, column, windowArch, frieze, crest, banner, flagPole, starPts } from './kit.js';

// The Pokémon League: an ivory palace with a columned portico, a great winged crest,
// a ribbed indigo dome and four spired towers. Front faces +Z.

const ROOF = { col: P.roof, alt: P.roof2, ridge: P.gold, trim: P.gold, under: P.roofDark, tw: 1.1, step: 0.85, th: 0.12, lite: true, rr: 0.16, flare: 0.3 };

/** Fires placed by the building, collected by the scene. */
export const leagueFires = [];

function masonry(K, col = P.ivory2, k = 0.55) { K.mat(col, 'masonry'); K.us *= k; }

/** Block of masonry from y0 to y1. */
function block(K, x, z, hw, hd, y0, y1, col = P.ivory2) {
  masonry(K, col); K.box(x, (y0 + y1) / 2, z, hw * 2, y1 - y0, hd * 2, { b: 0.08, ao: 0.18, skip: 'y' });
}
function slabBox(K, x, z, hw, hd, y, h, col = P.ivory) { stone(K, col); K.box(x, y + h / 2, z, hw * 2, h, hd * 2, { b: Math.min(0.1, h * 0.25) }); }
function gilt(K, x, z, hw, hd, y, h = 0.18) { gold(K); K.box(x, y + h / 2, z, hw * 2, h, hd * 2, { b: 0.04 }); }

/** Entablature around a block. Returns its top. */
function entablature(K, x, z, hw, hd, y, s = 1, sides = [0, 1, 2, 3]) {
  K.push(x, 0, z);
  stone(K, P.cream); c.band(K, hw, hd, y, [[0.25 * s, 0, 0.8], [0.3 * s, 0.4 * s]]);
  glaze(K, P.indigoDeep); c.band(K, hw, hd, y + 0.4 * s, [[0.3 * s, 0], [0.3 * s, 0.8 * s]]);
  gold(K); c.band(K, hw, hd, y + 1.15 * s, [[0.36 * s, 0], [0.4 * s, 0.15 * s]]);
  stone(K); c.band(K, hw, hd, y + 1.3 * s, [[0.4 * s, 0, 0.8], [0.7 * s, 0.25 * s, 0.9], [0.8 * s, 0.35 * s], [0.8 * s, 0.65 * s, 1.05], [0.7 * s, 0.72 * s]]);
  for (const i of sides) c.facade(K, i, hw, hd, (w) => {
    gold(K);
    const n = Math.round((w * 2) / (1.6 * s));
    for (let k = 0; k < n; k++) { const u = -w + ((k + 0.5) * w * 2) / n, r = 0.26 * s, yy = y + 0.78 * s, zz = 0.33 * s; K.face([[u - r, yy, zz], [u, yy - r, zz], [u + r, yy, zz], [u, yy + r, zz]], [0, 0, 1]); }
    if (QK > 0.5) { stone(K, P.cream); for (let u = -w + 0.4; u < w; u += 0.9 * s) K.box(u, y + 1.32 * s, 0.45 * s, 0.3 * s, 0.28 * s, 0.3 * s, { b: 0, skip: 'zY' }); }
  });
  stone(K, P.stone); K.box(0, y + 1.95 * s, 0, hw * 2 + 1.3 * s, 0.12, hd * 2 + 1.3 * s, { b: 0 });
  K.pop();
  return y + 2.0 * s;
}

/** Round tower with a flared spire. */
function tower(C, x, z, r, h, spire, o = {}) {
  const { K } = C, n = seg(28, 16), y0 = o.y0 ?? 0;
  if (y0 <= 0) {
    masonry(K, P.stone, 0.6); K.lathe(x, -1.5, z, [[r + 0.7, 0, 0.7], [r + 0.5, 2.5, 0.9], [r + 0.15, 4.2]], n);
    stone(K); K.lathe(x, 2.6, z, [[r, 0], [r + 0.35, 0.1], [r + 0.35, 0.4], [r, 0.5]], n);
  }
  masonry(K, P.ivory2, 0.55);
  const b0 = y0 <= 0 ? 2.5 : y0;
  K.lathe(x, b0, z, [[r + 0.08, 0, 0.88], [r, (h - b0) * 0.5], [r - 0.1, h - b0 - 1.6, 0.95], [r + 0.5, h - b0 - 0.6, 0.85], [r + 0.6, h - b0]], n);
  for (const y of o.bands || []) { stone(K); K.lathe(x, y, z, [[r - 0.2, 0, 0.8], [r + 0.25, 0.15], [r + 0.25, 0.5, 1.05], [r - 0.2, 0.6]], n); gold(K); K.lathe(x, y + 0.2, z, [[r + 0.29, 0], [r + 0.29, 0.14]], n); }
  // corbels and gallery
  const nc = Math.round(r * 4);
  stone(K, P.cream);
  for (let i = 0; i < nc; i++) { const a = (i / nc) * TAU; K.rbox(x + Math.cos(a) * (r + 0.1), h - 1.4, z + Math.sin(a) * (r + 0.1), 0.5, 0.9, 0.4, 0, -a, 0, { b: 0.04 }); }
  glaze(K, P.indigoDeep); K.lathe(x, h - 0.1, z, [[r + 0.62, 0], [r + 0.62, 0.7]], n);
  gold(K); K.lathe(x, h + 0.55, z, [[r + 0.6, 0], [r + 0.8, 0.1], [r + 0.8, 0.35], [r + 0.5, 0.4]], n);
  // windows
  for (const [a, y, wh] of o.wins || []) {
    K.push(x + Math.sin(a) * (r - 0.08), 0, z + Math.cos(a) * (r - 0.08), a);
    windowArch(K, 0, y, r * 0.36, wh, { bars: 1, n: 6 });
    K.pop();
  }
  // upper lantern stage
  const uy = h + 0.9, ur = r * 0.72, uh = o.upper ?? r * 1.1;
  stone(K); K.lathe(x, uy, z, [[r + 0.4, 0], [ur, 0.05]], n);
  glaze(K, P.indigo); K.cyl(x, uy, z, ur - 0.1, ur - 0.1, uh, n, { top: false });
  for (let i = 0; i < 8; i++) {
    K.push(x, 0, z, (i / 8) * TAU);
    stone(K); K.cyl(0, uy, ur + 0.05, r * 0.07, r * 0.06, uh, 8, { top: false });
    K.push(0, 0, 0, TAU / 16);
    glass(K, archPts(ur * 0.42, uh * 0.72, ur * 0.21, 6).map(([a, b]) => [a, b + uy + uh * 0.12]), ur - 0.06, true);
    K.pop(); K.pop();
  }
  gold(K); K.lathe(x, uy + uh - 0.1, z, [[ur, 0], [ur + 0.35, 0.1], [ur + 0.35, 0.4], [ur, 0.45]], n);
  // pinnacles around the gallery
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU, px = x + Math.cos(a) * (r + 0.35), pz = z + Math.sin(a) * (r + 0.35);
    stone(K); K.cyl(px, uy, pz, 0.22, 0.18, 0.9, 6);
    gold(K); K.lathe(px, uy + 0.9, pz, [[0.24, 0], [0.1, 0.5], [0, 1.1]], 6);
  }
  const sy = uy + uh + 0.3;
  coneRoof(K, x, sy, z, ur + 0.9, spire, { ...ROOF, seg: seg(20, 12), flare: 0.7, tw: 0.9, step: 0.75, finial: P.gold });
  gold(K);
  const R = (t) => (ur + 0.9) * (1 - t) * (1 - 0.7 * Math.sin(t * Math.PI) * 0.45) + 0.1;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.tube([0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((t) => [x + Math.cos(a) * R(t), sy + spire * t, z + Math.sin(a) * R(t)]), (t) => 0.12 - t * 0.06, 4); }
  c.hring(K, x, sy + 0.05, z, ur + 0.92, 0.12, n, 4);
  flagPole(C, x, sy + spire, z, 4.2, 4.6, 1.7, [P.indigo, P.gold, P.indigo], { fr: [0.38, 0.24, 0.38], swallow: true, r: 0.1, pole: P.gold });
}

/** The great doors. */
function greatDoor(C, z) {
  const { K } = C, w = 5.0, h = 6.2, r = w / 2, sy = h - r, dep = 1.3;
  K.push(0, 0, z);
  // surround mass
  const ow = 4.3, top = 7.8;
  masonry(K, P.ivory2);
  for (const s of [-1, 1]) {
    const pts = [[s * ow, -0.2], [s * r, -0.2]];
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * HP; pts.push([s * Math.cos(a) * r, sy + Math.sin(a) * r]); }
    pts.push([0, top], [s * ow, top]);
    K.extrude(pts, -dep, 0, { b: 0, ks: 0.75, back: false });
  }
  for (let k = 0; k < 3; k++) {
    const rr = r + 0.15 + k * 0.42, zz = -0.9 + k * 0.5, t = k === 1 ? 0.24 : 0.46;
    const path = [[rr, 0, zz]]; for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI; path.push([Math.cos(a) * rr, sy + Math.sin(a) * rr, zz]); } path.push([-rr, 0, zz]);
    if (k === 1) gold(K); else stone(K, k ? P.ivory : P.cream);
    K.sweep(path, chamferRect(t, 0.6, 0.08), { up: [0, 0, 1] });
  }
  gold(K); K.extrude([[-0.35, h - 0.1], [0.35, h - 0.1], [0.6, h + 1.5], [-0.6, h + 1.5]], -0.2, 0.6, { b: 0.06 });
  // leaves
  const dz = -dep + 0.15;
  K.mat(P.indigoDeep, 'boards'); K.box(0, sy / 2, dz, w, sy, 0.2, { b: 0 });
  for (const s of [-1, 1]) {
    for (const [py, ph] of [[0.4, 1.3], [2.0, 1.3]]) {
      glaze(K, P.indigo); K.box(s * 1.3, py + ph / 2, dz + 0.12, 1.9, ph, 0.08, { b: 0.03 });
      gold(K);
      for (const q of [-1, 1]) { K.box(s * 1.3, py + ph / 2 + (q * ph) / 2, dz + 0.18, 2.0, 0.1, 0.08, { b: 0 }); K.box(s * 1.3 + q * 0.97, py + ph / 2, dz + 0.18, 0.1, ph, 0.08, { b: 0 }); }
      K.extrude(starPts(0.42, 8, 0.5).map(([a, b]) => [a + s * 1.3, b + py + ph / 2]), dz + 0.14, dz + 0.26, { b: 0.03, back: false });
    }
    gold(K); K.torus(s * 0.32, 1.85, dz + 0.32, 0.2, 0.05, 12, 5);
  }
  gold(K); K.box(0, sy / 2, dz + 0.15, 0.14, sy, 0.14, { b: 0.02 }); K.box(0, sy, dz + 0.15, w, 0.3, 0.3, { b: 0.04 });
  // fanlight
  glass(K, archPts(w, r, r, 16).slice(2).map(([a, b]) => [a, b + sy]), dz + 0.05, true);
  gold(K);
  for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; K.beam([0, sy, dz + 0.12], [Math.cos(a) * r, sy + Math.sin(a) * r, dz + 0.12], 0.08, 0.08, { up: [0, 0, 1], b: 0 }); }
  K.torus(0, sy, dz + 0.12, r * 0.55, 0.06, 14, 4, Math.PI);
  // threshold
  stone(K, P.cream); K.box(0, -0.05, -dep / 2, w, 0.2, dep, { b: 0 });
  K.mat(P.indigo, 'cloth'); K.box(0, 0.06, -dep / 2 + 0.6, 3.4, 0.03, dep + 1.2, { b: 0 });
  K.pop();
}

/** Central dome on a colonnaded drum. */
function greatDome(C, x, y, z, r) {
  const { K } = C, n = seg(48, 24), dh = 5.6;
  masonry(K); K.cyl(x, y - 4, z, r + 1.4, r + 1.2, 4.6, n, { b: 0.1 });
  stone(K); K.lathe(x, y + 0.5, z, [[r + 1.3, 0], [r + 1.4, 0.3], [r + 1.2, 0.5], [r - 0.2, 0.5]], n);
  const y0 = y + 1;
  glaze(K, P.indigoDeep); K.cyl(x, y0, z, r - 0.3, r - 0.3, dh, n, { top: false });
  const N = 16;
  for (let i = 0; i < N; i++) {
    K.push(x, 0, z, (i / N) * TAU);
    for (const s of [-0.28, 0.28]) { stone(K); K.cyl(s, y0, r + 0.45, 0.2, 0.17, dh, 8, { top: false }); gold(K); K.cyl(s, y0 + dh - 0.4, r + 0.45, 0.2, 0.3, 0.4, 8, { top: false }); }
    K.push(0, 0, 0, TAU / (N * 2)); K.push(0, 0, r - 0.35);
    windowArch(K, 0, y0 + 0.8, 1.5, 4.0, { bars: 2, n: 6, t: 0.16 });
    K.pop(); K.pop(); K.pop();
  }
  const y1 = y0 + dh;
  stone(K); K.lathe(x, y1, z, [[r - 0.4, 0, 0.7], [r + 0.9, 0, 0.8], [r + 0.95, 0.5], [r + 1.0, 1.1], [r + 1.3, 1.3], [r + 1.3, 1.7, 1.05], [r, 1.75]], n);
  glaze(K, P.indigo); K.lathe(x, y1 + 0.5, z, [[r + 1.0, 0], [r + 1.03, 0.55]], n);
  gold(K); K.lathe(x, y1 + 1.35, z, [[r + 1.34, 0], [r + 1.34, 0.25]], n);
  stone(K, P.ivory2); K.cyl(x, y1 + 1.7, z, r, r, 1.0, n, { top: false });
  const dy = y1 + 2.7, H = r * 1.12;
  const D = c.dome(K, x, dy, z, r + 0.1, H, { col: P.roof, ribs: 16, rib: P.gold, rw: 0.16, seg: n, base: P.gold, point: 0.25, onion: 0.06 });
  // gilded bands and scales
  gold(K);
  for (const t of [0.3, 0.62]) { const [q, yy] = D(t); c.hring(K, x, dy + yy, z, q + 0.06, 0.12, n, 4); }
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * TAU, [q, yy] = D(0.15);
    K.push(x + Math.cos(a) * (q + 0.02), dy + yy, z + Math.sin(a) * (q + 0.02), Math.atan2(Math.cos(a), Math.sin(a)), -0.25);
    gold(K); K.torus(0, 0, 0.05, 0.7, 0.12, 14, 4);
    glass(K, circlePts(0.66, 14), 0.08, true);
    K.pop();
  }
  // lantern and spire
  const ly = dy + H - 1.2, lr = 1.7;
  gold(K); K.lathe(x, ly, z, [[lr + 0.6, 0], [lr + 0.6, 0.5], [lr, 0.7]], 16);
  K.mat(0xffd890, 'plain', CFX.lamp); K.cyl(x, ly + 0.6, z, lr - 0.4, lr - 0.4, 2.6, 12, { top: false });
  stone(K); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.cyl(x + Math.cos(a) * lr, ly + 0.6, z + Math.sin(a) * lr, 0.16, 0.14, 2.7, 6, { top: false }); }
  c.dome(K, x, ly + 3.3, z, lr + 0.3, 3.4, { col: P.gold, fx: FX.gloss, onion: 0.25, point: 0.6, seg: 16, base: P.goldDeep, ribs: 8, rib: P.goldDeep, rw: 0.07 });
  gold(K); K.lathe(x, ly + 6.2, z, [[0.4, 0], [0.2, 0.8], [0.5, 1.2], [0.2, 1.6], [0.12, 2.6]], 10);
  C.spin(x, ly + 10.6, z, [0, 1, 0], 0.5, (S) => {
    c.pokeBall(S, 0, 0, 0, 1.5, { glow: true, both: true });
    gold(S); S.torus(0, 0, 0, 2.3, 0.12, 36, 5);
    S.push(0, 0, 0, 0, 1.2, 0.3); S.torus(0, 0, 0, 2.6, 0.1, 36, 5); S.pop();
    S.extrude(starPts(0.9, 4, 0.3).map(([a, b]) => [a, b + 3.1]), -0.1, 0.1, { b: 0.04 });
  });
}

/** A bay of the wings: tall window between pilasters. */
function wingFront(C, s, x0, x1, z, H) {
  const { K } = C, mid = (x0 + x1) / 2, hw = (x1 - x0) / 2;
  K.push(s * mid, 0, z);
  c.ashlarWall(K, -hw, hw, 1.2, H, { col: ASHLAR[0], cols: ASHLAR, row: 0.9, d: 0.05, aspect: 2.2, mortar: false });
  const bays = 2, bw = (hw * 2) / bays;
  for (let i = 0; i < bays; i++) {
    const u = -hw + (i + 0.5) * bw;
    K.push(0, 0, 0.06);
    glaze(K, P.indigoDeep); K.extrude(archPts(2.9, 7.0, 1.45, 10).map(([a, b]) => [a + u, b + 1.6]), 0, 0.04, { b: 0, back: false });
    K.push(0, 0, 0.04); windowArch(K, u, 2.4, 1.9, 5.4, { bars: 3, t: 0.26 }); K.pop();
    K.pop();
  }
  K.pop();
}

export function league(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2;
  leagueFires.length = 0;
  const F = { ...C, fire: (x, y, z, s) => { const p = K.world(x, y, z); leagueFires.push([p.x, p.y, p.z, s]); } };

  // ---- podium ----
  masonry(K, P.stone, 0.6); K.box(0, -0.6, -1.5, hw * 2 - 1, 3.6, hd * 2 - 5, { b: 0.1, ao: 0.3, skip: 'y' });
  slabBox(K, 0, -1.5, hw - 0.3, hd - 2.3, 1.1, 0.3, P.cream);

  // ---- wings ----
  const WH = 10.2, wz = -1.5, wd = hd - 3; // front of wings at z = 7.5
  block(K, 0, wz, hw - 1.2, wd, 1, WH);
  const wtop = entablature(K, 0, wz, hw - 1.2, wd, WH, 1, [0, 1, 3]);
  for (const s of [-1, 1]) {
    wingFront(F, s, 9.6, 15.6, wz + wd, WH);
    // colonnade in front of the wing
    const cz = hd - 1.6;
    masonry(K, P.stone, 0.6); K.box(s * 12.6, 0.1, (wz + wd + cz) / 2 + 0.3, 6.4, 2.2, cz - wz - wd + 1.4, { b: 0.08, ao: 0.3, skip: 'y' });
    slabBox(K, s * 12.6, (wz + wd + cz) / 2 + 0.3, 3.3, (cz - wz - wd) / 2 + 0.8, 1.1, 0.3, P.cream);
    for (const u of [10.2, 12.6, 15.0]) column(K, s * u, 1.4, cz, 0.42, WH - 1.4);
    K.push(s * 12.6, 0, (wz + wd + cz) / 2 + 0.2);
    const chd = (cz - wz - wd) / 2 + 0.5;
    slabBox(K, 0, 0, 3.3, chd, WH, 1.9, P.ivory2);
    K.push(0, 0, chd); frieze(K, -3.3, 3.3, WH + 0.8, 0.8, 0.03, 1.3); K.pop();
    slabBox(K, 0, 0.1, 3.5, chd + 0.3, WH + 1.5, 0.55);
    c.balustrade(K, [-3.2, WH + 2.05, chd], [3.2, WH + 2.05, chd], 0.9, P.ivory);
    for (const u of [-2.4, 0, 2.4]) { stone(K); K.box(u, WH + 2.6, chd, 0.7, 1.2, 0.7, { b: 0.05 }); finial(K, u, WH + 3.2, chd, 1.3); }
    K.pop();
    // banners between the columns
    K.push(0, 0, cz + 0.3);
    for (const u of [11.4, 13.8]) banner(C, s * u, WH - 0.3, 0.25, 1.5, 5.6, u < 12 ? P.indigo : P.ivory, { trim: P.gold, markCol: u < 12 ? P.goldPale : P.indigo, amp: 0.1, reach: 0.3 });
    K.pop();
    // wing roof
    K.push(s * 14.5, 0, wz - 0.5);
    c.hipRoof(K, 6.2, wd - 0.6, wtop, 4.2, { ...ROOF, run: 4.5, deck: P.roofDark });
    K.pop();
    // side windows
    K.push(s * (hw - 1.2), 0, wz, s * HP);
    for (const u of [-3, 0.5, 4]) windowArch(K, u * s, 3, 1.7, 5, { bars: 2 });
    K.pop();
  }

  // ---- central hall ----
  const cw = 9.6, cf = hd - 2.2, cb = -hd + 1, CH = 16.5;
  block(K, 0, (cf + cb) / 2, cw, (cf - cb) / 2, -0.5, CH);
  const ctop = entablature(K, 0, (cf + cb) / 2, cw, (cf - cb) / 2, CH, 1.1);
  // corner pilasters
  for (const s of [-1, 1]) for (const zz of [cf, cb]) { stone(K); K.box(s * cw, CH / 2 + 0.5, zz, 1.3, CH, 1.3, { b: 0.08, ao: 0.15 }); }
  // clerestory on the sides
  for (const s of [-1, 1]) { K.push(s * cw, 0, (cf + cb) / 2, s * HP); for (const u of [-6, -2, 2, 6]) windowArch(K, u, 13.2, 1.5, 2.6, { bars: 1, n: 6 }); K.pop(); }

  // ---- portico ----
  const PH = 7.8, pz = hd - 0.7;
  greatDoor(F, cf + 1.3);
  K.push(0, 0, cf);
  c.ashlarWall(K, -cw, -4.3, 0, PH, { col: ASHLAR[0], cols: ASHLAR, row: 0.9, aspect: 2.2, mortar: false });
  c.ashlarWall(K, 4.3, cw, 0, PH, { col: ASHLAR[0], cols: ASHLAR, row: 0.9, aspect: 2.2, mortar: false });
  for (const s of [-1, 1]) {
    K.push(s * 6.9, 0, 0.06);
    glaze(K, P.indigoDeep); K.extrude(archPts(3.0, 6.2, 1.5, 10).map(([a, b]) => [a, b + 0.9]), 0, 0.05, { b: 0, back: false });
    K.push(0, 0, 0.05); windowArch(K, 0, 1.8, 2.0, 4.7, { bars: 3, t: 0.26 }); K.pop();
    K.pop();
  }
  K.pop();
  for (const u of [-9.0, -4.9, 4.9, 9.0]) {
    stone(K, P.stone); K.box(u, 0.3, pz, 1.7, 1.4, 1.7, { b: 0.08, ao: 0.3 });
    column(K, u, 1.0, pz, 0.55, PH - 1.0);
    C.circ(u, pz, 0.85);
  }
  for (const s of [-1, 1]) { stone(K); K.box(s * 6.95, 0.3, pz, 3.2, 1.4, 1.2, { b: 0.06, ao: 0.3 }); glaze(K); K.box(s * 6.95, 0.55, pz + 0.61, 2.4, 0.4, 0.04, { b: 0 }); }
  // entablature carrying the name
  const ez = (cf + hd) / 2 + 0.1, ed = (hd - cf) / 2 + 0.3;
  slabBox(K, 0, ez, cw + 0.5, ed, PH, 2.3, P.ivory2);
  gilt(K, 0, ez, cw + 0.6, ed + 0.08, PH - 0.05, 0.2);
  slabBox(K, 0, ez + 0.1, cw + 0.9, ed + 0.35, PH + 2.3, 0.5);
  gilt(K, 0, ez + 0.1, cw + 0.95, ed + 0.4, PH + 2.25, 0.14);
  stone(K, P.cream); for (let u = -cw; u <= cw; u += 0.8) K.box(u, PH + 2.15, ez + ed + 0.1, 0.35, 0.25, 0.3, { b: 0, skip: 'zY' });
  c.sign(C, b.label || 'POKÉMON LEAGUE', 0, PH + 1.1, ez + ed - 0.02, 15.5, 1.75, { bg: '#2a2470', fg: '#ffd870', edge: '#e0aa40', style: 'serif', track: 0.12, size: 0.82, f: 0.12, frame: P.gold, r: 0.04, d: 0.14, px: 160, shadow: 'rgba(5,5,30,0.8)' });
  // hanging lanterns
  for (const s of [-1, 1]) { gold(K); K.rod([s * 3.6, PH, pz + 0.2], [s * 3.6, PH - 1.2, pz + 0.2], 0.03, 0.03, 4); lantern(K, s * 3.6, PH - 1.7, pz + 0.2, 2.4, P.goldDeep); }

  // ---- attic with the great crest ----
  const ay = PH + 2.8, az = hd - 1.0;
  const arch = archPts(15.6, 9.2, 5.4, 20).map(([a, q]) => [a, q + ay]);
  stone(K, P.ivory2); K.extrude(arch, cf - 0.5, az, { b: 0.1, back: false });
  glaze(K, P.indigoDeep); K.extrude(archPts(14.2, 8.3, 4.9, 20).map(([a, q]) => [a, q + ay + 0.3]), az, az + 0.06, { b: 0, back: false });
  gold(K);
  K.sweep([[7.25, ay + 0.2, az + 0.1], ...archPts(14.5, 8.55, 5.05, 20).slice(2).map(([a, q]) => [a, q + ay + 0.2, az + 0.1]), [-7.25, ay + 0.2, az + 0.1]], chamferRect(0.35, 0.35, 0.08), { up: [0, 0, 1] });
  // stars scattered on the field
  for (let i = 0; i < 14; i++) { const a = (i / 13) * Math.PI, q = i % 2 ? 6.0 : 6.5; K.mat(P.goldPale, 'plain', CFX.lamp); K.extrude(starPts(i % 2 ? 0.22 : 0.32, 4, 0.35).map(([u, v]) => [u + Math.cos(a) * q, v + ay + 3.4 + Math.sin(a) * q * 0.7]), az + 0.05, az + 0.12, { b: 0, back: false }); }
  K.push(0, ay + 4.3, az + 0.45); crest(K, 2.0, { grand: true }); K.pop();
  // acroterion
  stone(K); K.box(0, ay + 9.3, az - 0.4, 1.6, 0.8, 1.2, { b: 0.08 });
  finial(K, 0, ay + 9.7, az - 0.4, 3.2);
  // flanking braziers on the attic corners
  for (const s of [-1, 1]) {
    stone(K, P.ivory2); K.box(s * 8.9, ay + 0.9, pz - 0.3, 2.0, 1.8, 2.0, { b: 0.08 });
    K.push(s * 8.9, 0, pz + 0.7); gold(K); K.extrude(starPts(0.6, 8, 0.5).map(([a, q]) => [a, q + ay + 0.9]), 0, 0.1, { b: 0.02, back: false }); K.pop();
    slabBox(K, s * 8.9, pz - 0.3, 1.15, 1.15, ay + 1.8, 0.3);
    bowl(F, s * 8.9, ay + 2.1, pz - 0.3, 0.85);
  }

  // ---- upper stage and dome ----
  K.push(0, 0, (cf + cb) / 2);
  for (const s of [-1, 1]) c.balustrade(K, [s * (cw + 0.3), ctop, -(cf - cb) / 2], [s * (cw + 0.3), ctop, (cf - cb) / 2], 1.0, P.ivory);
  K.pop();
  greatDome(C, 0, ctop + 1.5, -2.2, 8.4);

  // ---- towers ----
  for (const s of [-1, 1]) {
    const tx = s * (hw - 3.6), tz = hd - 3.8, tr = 3.5;
    tower(C, tx, tz, tr, 18.5, 11, { bands: [11.6], wins: [[0, 12.8, 3.4], [s * 1.3, 12.8, 3.4], [-s * 1.2, 12.8, 3.4], [s * 1.3, 5, 4.5], [s * 2.4, 12.8, 3.4]] });
    K.push(tx, 0, tz + tr);
    banner(C, 0, 11.2, 0.55, 2.8, 7.4, P.indigo, { amp: 0.12, reach: 0.8, at: 0.36 });
    K.pop();
    tower(C, s * (hw - 4.5), -hd + 3.6, 3.0, 23, 11, { bands: [16], wins: [[0, 17.6, 3], [s * 1.5, 17.6, 3], [Math.PI, 17.6, 3]] });
    // slim turrets on the hall corners
    tower(C, s * (cw - 0.6), cf - 1.4, 1.4, ctop + 3.2, 6, { y0: ctop - 1, upper: 2.0, wins: [[0, ctop + 0.2, 1.6]] });
  }

  // ---- forecourt braziers ----
  for (const s of [-1, 1]) {
    const x = s * 12.6, z = hd + 2.2;
    stone(K, P.stone); K.box(x, 0.3, z, 2.4, 1.2, 2.4, { b: 0.1, ao: 0.3 });
    stone(K); K.box(x, 1.5, z, 1.8, 1.4, 1.8, { b: 0.08 });
    K.push(x, 0, z);
    for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); glaze(K); K.box(0, 1.5, 0.91, 1.2, 0.9, 0.04, { b: 0 }); gold(K); K.extrude(starPts(0.36, 4, 0.4).map(([a, q]) => [a, q + 1.5]), 0.92, 1.0, { b: 0.02, back: false }); K.pop(); }
    K.pop();
    slabBox(K, x, z, 1.1, 1.1, 2.2, 0.3);
    bowl(F, x, 2.5, z, 0.85);
    C.rect(x, z, 1.2, 1.2);
  }
  // shallow steps
  c.steps(K, hd - 0.9, 7.6, P.ivory2, { flare: 0.6 });
  return 24;
}
