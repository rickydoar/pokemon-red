import { FX, CFX, mix, mul, rgb, curve, archPts, chamferRect, parts, tp, c, pp, np, lobsterPot, rowboat, HP, TAU, V, BRICKS, STONES, BLOOM } from './lib.js';
import { anchor, coil, lifeRing, helm, float, fish, fishPts, net, bunting, flagPole, box, cargo, flatWin } from './props.js';
import { center, mart } from '../../../../../hd/world/civic/services.js';

// Exteriors of the Fan Club, the harbour houses and the warehouse. Doors face +Z.

const { wall, hole, windowUnit, archWindow, door, gableRoof, gableFill, coneRoof, chimney, lantern, wallLantern, pot, glass, flowerBox } = parts;
const enamel = (K, col) => K.mat(col, 'plain', CFX.enamel);
const metal = (K, col = V.iron) => K.mat(col, 'plain', FX.gloss);
const brick = (K, col = V.brick) => { K.mat(col, 'masonry'); K.us *= 2.4; return K; };

/** Brick wall: fine coursing with scattered raised bricks for relief. */
function brickFace(K, x0, x1, y0, y1, holes = [], col = V.brick) {
  brick(K, col); wall(K, x0, x1, y0, y1, holes);
  const n = Math.round((x1 - x0) * (y1 - y0) * 0.5 * Math.min(1, c.Q));
  for (let i = 0; i < n; i++) {
    const x = K.rnd(x0 + 0.3, x1 - 0.3), y = K.rnd(y0 + 0.2, y1 - 0.2);
    if (holes.some((h) => x > h.x0 - 0.4 && x < h.x1 + 0.4 && y > h.y0 - 0.3 && y < h.y1 + 0.4)) continue;
    K.mat(K.vary(mix(col, K.pick(BRICKS), 0.6), 0.12), 'stone'); K.box(x, y, 0.01, 0.42, 0.17, 0.05, { b: 0, skip: 'z' });
  }
}
const clay = (col = V.terra, alt = V.terraLight) => ({ col, alt, trim: V.white, barge: V.white, under: V.wood, arch: 0.09, round: 0.1, tw: 0.5, step: 0.45, lite: true, flare: 0.2 });
const heart = (s) => Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * TAU; return [s * Math.sin(t) ** 3, s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16]; });
const star = (r, k = 0.45, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = HP + (i / (n * 2)) * TAU, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

function balloons(C, x, y, z, cols) {
  const { K } = C;
  cols.forEach((col, i) => {
    const a = i * 2.4, bx = x + Math.cos(a) * 0.45, by = y + 2.2 + (i % 3) * 0.4, bz = z + Math.sin(a) * 0.35;
    K.mat(0xffffff); K.tube([[x, y, z], [bx, by - 0.4, bz]], 0.01, 3);
    K.mat(col, 'plain', FX.gloss); K.sway = 0.08; K.phase = i * 0.3; K.ball(bx, by, bz, 0.32, 0.4, 0.32, 10, 8); K.sway = 0;
  });
}

/** Plush critter for the shop windows. */
function plush(K, x, y, z, col, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.mat(col, 'cloth'); K.ball(0, 0.22, 0, 0.24, 0.24, 0.2, 10, 7); K.ball(0, 0.55, 0, 0.24, 0.21, 0.2, 10, 7);
  for (const q of [-1, 1]) { K.ball(q * 0.15, 0.76, 0, 0.08, 0.11, 0.06, 6, 4); K.ball(q * 0.24, 0.28, 0.05, 0.08, 0.1, 0.08, 6, 4); }
  K.mat(0x2a2030, 'plain', FX.gloss); for (const q of [-1, 1]) K.ball(q * 0.09, 0.58, 0.18, 0.035, 0.045, 0.03, 6, 4);
  K.pop();
}

// ================================================================ Fan Club
export function fanclub(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.5, H = 4.6, WALL = 0xffe2b0, ACC = 0xf0604a, PINK = 0xff8aa0, SUN = 0xffc83a, SKY = 0x4aa8e0;
  const FUN = [ACC, SUN, SKY, PINK, 0x7ac86a];
  c.plinth(K, hw, hd, F0, { gap: 1.3, cols: STONES, col: STONES[0], cap: V.white, dressed: true });
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 1.6, 2.2, 3.0);
    const ws = i === 0 ? [hole(-3.6, 2.1, 2.6, 2.2), hole(3.6, 2.1, 2.6, 2.2)] : (i === 2 ? [-3.5, 0, 3.5] : [-2, 2]).map((x) => hole(x, 2.4, 1.4, 1.9));
    K.mat(WALL, 'boards'); wall(K, -w, w, 0, H, i === 0 ? [D, ...ws] : ws);
    if (i === 0) {
      door(K, 0, 0.1, 2.2, 3.0, { double: true, col: ACC, frame: V.white, wall: WALL, wallTex: 'boards', rise: 0.6 });
      ws.forEach((h, k) => {
        c.shopWindow(K, h, { frame: V.white, bg: k ? 0xffe0c0 : 0xffd8d8, d: 0.7, transom: 0.45 }, (q, z) => {
          K.mat(k ? SKY : PINK, 'cloth'); K.box(q.x, q.y0 + 0.15, z + 0.35, q.w, 0.3, 0.6, { b: 0 });
          [SUN, 0x8ad0f0, PINK].forEach((col, j) => plush(K, q.x - 0.8 + j * 0.8, q.y0 + 0.3, z + 0.35, FUN[(j + k * 2) % 5], j === 1 ? 1.25 : 1));
        });
        c.awning(C, h.x, 3.1, 3.85, 1.0, 0.5, k ? SKY : ACC, V.white);
      });
    } else {
      ws.forEach((h, k) => archWindow(K, h.x, h.y0, h.w, h.h, { recess: true, trim: V.white, wall: WALL, wallTex: 'boards', key: ACC, sill: V.white, lit: (i + k) % 2 === 0, flowers: BLOOM[(i + k) % 5], boxCol: ACC }));
      if (i === 2) { c.ballBadge(K, -1.75, 2.6, 0, 0.5); c.ballBadge(K, 1.75, 2.6, 0, 0.5, { top: SKY }); }
    }
    enamel(K, ACC); K.box(0, H - 0.2, 0.06, w * 2 + 0.2, 0.3, 0.16, { skip: 'z' });
    // scalloped trim
    enamel(K, V.white); for (let x = -w + 0.3; x < w - 0.1; x += 0.6) c.disc(K, x, H - 0.38, 0.02, 0.2, 0.05, 8, 0);
    const spans = i === 0 ? [[-w, -1.3], [1.3, w]] : [[-w, w]];
    enamel(K, SUN); for (const [p, q] of spans) K.box((p + q) / 2, F0 + 0.25, 0.05, q - p, 0.2, 0.12, { skip: 'z' });
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { enamel(K, V.white); K.box(sx * hw, (F0 + H) / 2, sz * hd, 0.45, H - F0, 0.45, { b: 0.06 }); }
  const roof = { ...clay(ACC, 0xf88a5a), ridge: SUN, flare: 0.4 };
  const R = c.hipRoof(K, hw + 0.7, hd + 0.7, H + 0.1, 2.8, { ...roof, run: 3.6, deck: V.cream });
  // cupola with a turning heart
  enamel(K, V.white); K.cyl(0, R.top, -0.3, 1.5, 1.4, 1.5, 8, { a0: Math.PI / 8, crease: 0.95 });
  for (let i = 0; i < 8; i++) { K.push(0, R.top, -0.3, (i / 8) * TAU); glass(K, archPts(0.6, 0.9, 0.3, 5).map(([x, y]) => [x, y + 0.35]), 1.38, true); K.pop(); }
  c.dome(K, 0, R.top + 1.6, -0.3, 1.75, 1.9, { col: ACC, onion: 0.2, point: 0.4, ribs: 8, rib: SUN, rw: 0.07 });
  c.spinner(C, 0, R.top + 3.3, -0.3, 0.8, 1.0, (S) => { S.mat(0xff4a6a, 'plain', FX.gloss); S.extrude(heart(1.0), -0.2, 0.2, { b: 0.12 }); }, 0.9, SUN);

  // entrance gable carrying the sign
  K.push(0, 0, hd);
  const pw = 2.3;
  const G = archPts(pw * 2, 3.6, 2.0, 16).map(([x, y]) => [x, y + 3.6]);
  K.mat(WALL, 'boards'); K.extrude(G, -3.0, 0.35, { b: 0.05 });
  enamel(K, ACC); K.sweep(G.slice(1).concat([G[0]]).slice(0, -1).map(([x, y]) => [x, y, 0.3]), chamferRect(0.32, 0.4, 0.08), { up: [0, 0, 1] });
  c.ballBadge(K, 0, 6.05, 0.35, 0.72, { rim: SUN, glow: true });
  for (const s of [-1, 1]) { K.push(s * 1.5, 5.75, 0.36); enamel(K, SUN); K.extrude(star(0.36), 0, 0.1, { b: 0.03 }); K.pop(); }
  c.sign(C, 'FAN CLUB', 0, 4.45, 0.36, 4.0, 1.05, { bg: '#fff6e6', fg: '#e8452e', frame: ACC, r: 0.3, size: 0.85, d: 0.2 });
  for (const s of [-1, 1]) {
    enamel(K, V.white); K.cyl(s * 1.65, 0, 0.3, 0.22, 0.2, 3.7, 12, { k0: 0.85 });
    enamel(K, ACC); K.cyl(s * 1.65, 0, 0.3, 0.3, 0.28, 0.5, 12); K.cyl(s * 1.65, 3.35, 0.3, 0.22, 0.32, 0.3, 12);
    C.circ(s * 1.65, hd + 0.3, 0.3);
  }
  K.pop();
  c.steps(K, hd, 2.6, V.stoneLight, { mat: ACC });
  // marquee bulbs along the eaves
  K.mat(0xffd080, 'plain', FX.glow); for (let x = -hw; x <= hw; x += 0.75) if (Math.abs(x) > 2.5) K.ball(x, H - 0.05, hd + 0.8, 0.07, 0.07, 0.07, 5, 4);
  for (const s of [-1, 1]) {
    c.planter(C, s * 3.6, hd + 0.5, 2.6, 0.6, { col: V.white, cap: ACC, h: 0.4, flowers: [PINK, SUN, 0xffffff] });
    // flag masts and bunting
    const fx = s * (hw + 0.9), fz = hd + 0.6;
    flagPole(C, fx, 0, fz, 6.5, 1.8, 1.1, s < 0 ? [ACC, SUN] : [SKY, V.white]);
    C.circ(fx, fz, 0.15);
    bunting(C, [fx, 5.6, fz], [s * 1.6, 6.9, hd + 0.4], 0.7, FUN, 0.45);
    bunting(C, [fx, 5.6, fz], [s * hw, H + 0.2, -hd], 0.9, FUN, 0.45);
    K.push(s * 2.4, 0, hd + 1.3); pot(K, 0, 0, 0, 1.3, [PINK, SUN, 0xffffff], s < 0 ? SKY : ACC); K.pop();
    balloons(C, s * 2.4, 0.8, hd + 1.3, [ACC, SUN, SKY, PINK]);
    C.circ(s * 2.4, hd + 1.3, 0.35);
  }
  // dormers on the back, seen from town
  for (const x of [-3, 3]) { K.push(x, H + 0.5, -hd + 0.3, Math.PI); c.dormer(K, { wall: WALL, wallTex: 'boards', trim: V.white, timber: V.white, roof: ACC, roof2: 0xf88a5a, barge: V.white, arch: 0.08, round: 0.1, flowers: BLOOM[0] }, 1.8, 1.5, 2.6, true); K.pop(); }
  K.push(0, H + 0.2, -hd - 0.75, Math.PI);
  c.sign(C, 'POKÉMON FAN CLUB', 0, 0.1, 0, 4.2, 0.7, { bg: '#e8452e', fg: '#fff6e6', frame: V.white, icon: true, size: 0.75 });
  K.pop();
  return 9;
}

// ================================================================ harbour houses
function hut(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.6, H = 3.7, WALL = 0xf0dcb4, ACC = V.navy;
  c.plinth(K, hw, hd, F0, { gap: 0.95, cols: STONES, col: STONES[0], cap: V.stoneLight });
  c.posts(K, hw, hd, F0, H, V.white, 0.28);
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 1.4, 1.5, 2.6), ws = (i === 0 ? [-2.7, 2.7] : i === 2 ? [-2, 2] : [i === 1 ? 1.2 : -1.2]).map((x) => hole(x, 2.2, 1.2, 1.3));
    K.mat(WALL, 'boards'); wall(K, -w, w, 0, H, i === 0 ? [D, ...ws] : ws);
    if (i === 0) door(K, 0, 0.1, 1.5, 2.6, { col: V.red, frame: V.white, wall: WALL, wallTex: 'boards', rise: 0.25 });
    ws.forEach((h, k) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: V.white, shutter: ACC, sw: 0.42, lit: (i + k) % 3 === 1, curtain: 0xf0a080, flowers: i === 0 ? BLOOM[k] : null, boxCol: ACC }));
    c.timberFrame(K, w, F0, H, V.white, [], i === 0 ? 0.95 : 0);
    if (i % 2) net(C, i === 1 ? -1.5 : 1.5, 3.3, 0.25, 2.2, 1.7);
  });
  const roof = { ...clay(V.navyLight, 0x44649c), arch: 0, round: 0.5, step: 0.4, ridge: V.red, flare: 0.35 };
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 2.7, over: 0.7, gover: 0.55, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => { K.mat(V.red, 'boards'); gableFill(K, R, hd, H, hw); K.mat(V.white, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.2, 0.24, 0.2); c.porthole(K, 0, H + 1.0, 0.45, { lit: true, cross: V.white }); });
  C.smoke.push(chimney(K, -2.6, -1.2, H, R.top + 0.9, 0.9, 0.9, { col: V.brick, cols: BRICKS, cap: V.stoneLight, row: 0.22 }));
  // porch
  const pw = 1.5, dep = 1.4, py = 3.0;
  K.push(0, 0, hd + dep);
  const R2 = c.gableZ(K, { hl: 2, hd: pw, y: py, rise: 2.6, over: 0.4, x0: -0.45, x1: dep + hd, barge1: false, rafters: false, sagY: 0, ...roof, rr: 0.16 });
  K.mat(V.red, 'boards'); gableFill(K, R2, pw, py, 0);
  enamel(K, V.white); K.push(0, py + 0.85, 0.05); K.extrude(fishPts(0.75), 0, 0.1, { b: 0.03 }); K.mat(ACC); K.ball(0.42, 0.08, 0.11, 0.06, 0.06, 0.03, 6, 4); K.pop();
  for (const s of [-1, 1]) {
    K.mat(V.white, 'wood'); K.box(s * pw, py / 2, 0, 0.2, py + 0.3, 0.2, { ao: 0.2 }); K.box(s * pw, py - 0.1, -dep / 2, 0.18, 0.24, dep);
    K.sweep(curve([[s * pw, py - 0.9, 0], [s * (pw - 0.15), py - 0.45, 0], [s * (pw - 0.65), py - 0.2, 0]], 5), chamferRect(0.1, 0.1, 0.03), { up: [0, 0, 1] });
    K.mat(V.rope, 'rope'); K.cyl(s * pw, 1.0, 0, 0.16, 0.16, 0.35, 8, { b: 0 });
    C.circ(s * pw, hd + dep, 0.15);
  }
  K.mat(V.white, 'wood'); K.box(0, py - 0.1, 0, pw * 2 + 0.4, 0.26, 0.22);
  c.sign(C, 'GONE FISHING', 0, py - 0.1, 0.11, 2.5, 0.42, { bg: '#243e70', fg: '#fff0d0', frame: V.white, tex: 'wood', r: 0.05, d: 0.06, f: 0.05, px: 80 });
  metal(K); K.rod([0, py, -0.7], [0, py - 0.3, -0.7], 0.015, 0.015, 4); lantern(K, 0, py - 0.5, -0.7, 0.9, ACC);
  K.pop();
  c.steps(K, hd, 2.4, V.woodLight, { tex: 'wood' });
  // fish weathervane
  metal(K); K.rod([2.4, R.top - 0.2, 0], [2.4, R.top + 1.4, 0], 0.04, 0.03, 6);
  C.spin(2.4, R.top + 1.7, 0, [0, 1, 0], 0.6, (S) => { S.push(0, 0, 0, 2.5); metal(S, V.gold); S.extrude(fishPts(0.9), -0.05, 0.05); S.pop(); }, 0.5);
  // tackle
  K.push(0, 0, hd); lifeRing(K, -4.05, 2.3, 0.2, 0.3); K.pop();
  c.facade(K, 2, hw, hd, () => { np.oars(K, 0, 2.2, 0.12); lifeRing(K, 0, 2.2, 0.3, 0.32); });
  C.put(2.7, hd + 0.8, 0.1, (P) => { tp.crate(P.K, 0.7); for (let i = 0; i < 3; i++) { P.K.push(0, 0.75, -0.18 + i * 0.18, i * 0.3, -HP); fish(P.K, 0, 0, 0, 0.7, i % 2 ? 0xf07a50 : 0x8aa8c0); P.K.pop(); } P.circ(0, 0, 0.45); });
  C.put(3.8, hd + 0.7, 0, (P) => { tp.barrel(P.K, 0.9); P.circ(0, 0, 0.35); });
  C.put(-2.8, hd + 0.8, 0.2, (P) => { lobsterPot(P.K); P.K.push(0.1, 0.5, 0, 0.3); lobsterPot(P.K); P.K.pop(); P.circ(0, 0, 0.5); });
  C.put(-3.9, hd + 0.9, 0, (P) => { coil(P.K); float(P.K, 0, 0.5, 0, V.red, 0.24); P.circ(0, 0, 0.4); });
  for (let i = 0; i < 3; i++) { const x = -hw - 0.6; K.mat(0xc8a060, 'wood'); K.tube(curve([[x, 0, 1.5 + i * 0.4], [x + 0.3, 1.6, 1.5 + i * 0.4], [x + 0.55, 3.2, 1.6 + i * 0.4]], 5), (t) => 0.025 - t * 0.015, 4); }
  C.put(hw + 1.3, 0, 0.1, (P) => { P.K.push(0, 0.3, 0); rowboat(P.K, V.red, V.cream); P.K.pop(); P.rect(0, 0, 0.75, 1.8); });
  return 7;
}

function seaside(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.5, M = 3.6, H = 6.5, UP = 0xfbeed4;
  c.plinth(K, hw, hd, F0, { gap: 0.95, cols: STONES, col: STONES[0], cap: V.stoneLight, dressed: true });
  const W = (h, o) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: V.white, shutter: V.navy, louver: true, sw: 0.4, boxCol: V.navy, curtain: 0xf6c890, ...o });
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 1.4, 1.5, 2.6), xs = i === 0 ? [-2.7, 2.7] : [-1.8, 1.8];
    const lo = xs.map((x) => hole(x, 2.15, 1.15, 1.5)), up = (i === 0 ? [-2.7, 0, 2.7] : xs).map((x) => (i === 0 && !x ? hole(0, M + 1.25, 1.3, 2.2) : hole(x, M + 1.5, 1.05, 1.45)));
    brickFace(K, -w, w, 0.3, M, i === 0 ? [D, ...lo] : lo);
    K.mat(UP, 'boards'); wall(K, -w, w, M, H, up, [0.9, 1, 0.78]);
    if (i === 0) door(K, 0, 0.1, 1.5, 2.6, { col: V.navy, frame: V.stoneLight, stoneFrame: true, wall: V.brick, wallTex: 'masonry', rise: 0.5 });
    lo.forEach((h, k) => W(h, { shutter: null, head: V.stoneLight, sill: V.stoneLight, lit: i === 1 && !k, flowers: i === 0 ? BLOOM[0] : null }));
    up.forEach((h, k) => (i === 0 && k === 1 ? windowUnit(K, h.x, h.y, h.w, h.h, { trim: V.white, rows: 4, lit: true }) : W(h, { lit: k === 2, flowers: i === 0 ? BLOOM[1] : null })));
    K.mat(V.stoneLight, 'stone'); K.box(0, M, 0.06, w * 2 + 0.2, 0.22, 0.2, { skip: 'z' });
    K.mat(V.white, 'wood'); K.box(0, H - 0.15, 0.06, w * 2 + 0.2, 0.28, 0.18, { skip: 'z' });
  });
  c.quoins(K, hw, hd, F0 + 0.1, M - 0.1, V.stoneLight, 0.9);
  c.posts(K, hw, hd, M, H, V.white, 0.3);
  const roof = clay(0xc8482e, 0xdc6a40);
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 2.4, over: 0.7, gover: 0.5, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => { K.mat(UP, 'boards'); gableFill(K, R, hd, H, hw); c.porthole(K, 0, H + 0.9, 0.42); });
  C.smoke.push(chimney(K, 2.8, -1.3, H, R.top + 1.0, 0.9, 0.9, { col: V.brick, cols: BRICKS, cap: V.stoneLight, row: 0.22 }));
  K.push(0, 0, hd);
  const R2 = c.gableZ(K, { hl: 1.5, hd: 1.5, y: H + 0.3, rise: 1.7, over: 0.35, x0: -0.45, x1: hd, barge1: false, rafters: false, sagY: 0, ...roof, rr: 0.16 });
  K.mat(UP, 'boards'); gableFill(K, R2, 1.5, H + 0.3, 0); K.box(0, H + 0.1, -1.5, 3.0, 0.5, 3.0, { b: 0 });
  K.mat(V.white, 'wood'); K.box(0, H + 0.05, 0.08, 3.3, 0.22, 0.2);
  anchor(K, 0, H + 0.25, 0.12, 0.55, V.navy, CFX.enamel);
  // balcony
  K.mat(V.stoneLight, 'stone'); K.box(0, M, 0.55, 2.8, 0.18, 1.1, { b: 0.04 });
  for (const s of [-1, 1]) K.box(s * 1.1, M - 0.25, 0.25, 0.2, 0.35, 0.5);
  const y = M + 0.09; c.railing(K, [-1.32, y, 0], [-1.32, y, 1.02], 0.85, V.navy); c.railing(K, [-1.32, y, 1.02], [1.32, y, 1.02], 0.85, V.navy); c.railing(K, [1.32, y, 1.02], [1.32, y, 0], 0.85, V.navy);
  flowerBox(K, 0, M + 0.75, 1.2, 2.2, BLOOM[0], V.navy);
  for (const s of [-1, 1]) { c.awning(C, s * 2.7, 2.0, 3.4, 0.8, 0.35, V.red, V.white); wallLantern(K, s * 1.3, 2.4); }
  K.pop();
  c.steps(K, hd, 2.2, V.stoneLight, { mat: V.red });
  for (const s of [-1, 1]) C.put(s * 1.6, hd + 0.6, 0, (P) => { pot(P.K, 0, 0, 0, 1.2, BLOOM[s < 0 ? 0 : 1]); P.circ(0, 0, 0.35); });
  C.put(-3.0, hd + 0.8, 0, (P) => { tp.bench(P.K); P.rect(0, 0, 1, 0.35); });
  C.put(3.4, hd + 1.6, 0, (P) => { tp.mailbox(P.K, V.red); P.circ(0, 0, 0.2); });
  c.facade(K, 1, hw, hd, () => c.ivy(K, 0, 0.4, 5.5, 1.4, [0xff5a3a, 0xff8a50]));
  // radio aerial
  metal(K, 0x8a90a0); K.rod([-2.8, R.top - 0.2, 0], [-2.8, R.top + 2.4, 0], 0.04, 0.03, 5);
  for (let k = 0; k < 4; k++) K.rbox(-2.8, R.top + 1.2 + k * 0.3, 0, 1.3 - k * 0.25, 0.03, 0.03, 0, 0.5, 0, { b: 0 });
  return 9;
}

export const harbor = (C, b) => (b.id === 'verm_h1' ? hut(C, b) : seaside(C, b));

// ================================================================ chandlery
export function harbor2(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.5, M = 4.0, H = 7.0;
  c.plinth(K, hw, hd, F0, { gap: 1.0, cols: STONES, col: STONES[0], cap: V.stoneLight, dressed: true });
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 1.5, 1.6, 2.8);
    const lo = i === 0 ? [hole(-2.75, 1.95, 2.1, 2.1), hole(2.75, 1.95, 2.1, 2.1)] : [-1.9, 1.9].map((x) => hole(x, 2.3, 1.2, 1.8));
    const up = (i % 2 ? [-1.9, 1.9] : [-2.7, 0, 2.7]).map((x) => hole(x, M + 1.6, 1.1, 1.6));
    brickFace(K, -w, w, 0.3, M, i === 0 ? [D, ...lo] : lo, 0xb04c36); brickFace(K, -w, w, M, H, up, 0xb04c36);
    if (i === 0) {
      door(K, 0, 0.1, 1.6, 2.8, { col: V.navy, frame: V.navy, wall: V.brick, wallTex: 'masonry', rise: 0.3 });
      lo.forEach((h, k) => c.shopWindow(K, h, { frame: V.navy, bg: 0xffe0b0, d: 0.6, transom: 0.4 }, (q, z) => {
        K.mat(V.wood, 'wood'); K.box(q.x, q.y0 + 0.1, z + 0.3, q.w, 0.2, 0.5, { b: 0 });
        if (k) { helm(K, q.x - 0.3, q.y0 + 0.95, z + 0.25, 0.45); lantern(K, q.x + 0.65, q.y0 + 0.5, z + 0.3, 1.2, V.brass); }
        else { np.shipModel(K, q.x - 0.3, q.y0 + 0.2, z + 0.3, 1.2); coil(K, q.x + 0.6, q.y0 + 0.2, z + 0.3, 0.25); float(K, q.x + 0.6, q.y0 + 1.2, z + 0.3, 0x40b8b0, 0.2); }
      }));
    } else lo.forEach((h, k) => archWindow(K, h.x, h.y0, h.w, h.h, { recess: true, trim: V.white, wall: 0xb04c36, wallTex: 'masonry', key: V.stoneLight, sill: V.stoneLight, lit: (i + k) % 3 === 0 }));
    up.forEach((h, k) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: V.white, head: V.stoneLight, sill: V.stoneLight, rows: 3, lit: (i + k) % 3 === 1, flowers: i === 0 && k !== 1 ? BLOOM[1] : null, boxCol: V.navy }));
    K.mat(V.stoneLight, 'stone'); K.box(0, M + 0.1, 0.07, w * 2 + 0.2, 0.24, 0.22, { skip: 'z' });
  });
  c.quoins(K, hw, hd, F0 + 0.1, H, V.stoneLight, 1);
  K.mat(V.stoneLight, 'stone'); c.cornice(K, hw, hd, H - 0.3, 0.35, 0.45);
  const roof = clay(0xd8702e, 0xe8903e);
  const R = c.hipRoof(K, hw + 0.5, hd + 0.5, H + 0.15, 2.6, { ...roof, run: 3.0, deck: V.stone });
  // widow's walk
  const [tw, td] = [R.tw, R.td], y = R.top + 0.1;
  const cs = [[-tw, y, -td], [tw, y, -td], [tw, y, td], [-tw, y, td], [-tw, y, -td]];
  for (let i = 0; i < 4; i++) c.railing(K, cs[i], cs[i + 1], 0.8, V.white, { tex: 'wood' });
  flagPole(C, 0, y, 0, 4, 2.0, 1.2, [V.navy, V.white, V.red]);
  K.push(0.8, y, 0.2, 0.4); pp.telescope(K); K.pop();
  // shopfront
  K.push(0, 0, hd);
  c.awning(C, 0, 8.0, 3.75, 1.2, 0.55, V.navy, V.white);
  c.sign(C, 'CHANDLERY', 0, 4.3, 0.15, 5.6, 0.85, { bg: '#243e70', fg: '#ffd070', edge: '#f0b440', frame: V.gold, style: 'serif', track: 0.08, size: 0.8 });
  K.push(0, H, 0.1);
  K.mat(V.stoneLight, 'stone'); K.extrude(archPts(3.4, 2.2, 1.5, 12), -1.2, 0.2, { b: 0.05 });
  enamel(K, V.navy); c.disc(K, 0, 1.0, 0.2, 0.95, 0.06, 24);
  C.spin(0, 1.0, 0.4, [0, 0, 1], 0.8, (S) => helm(S, 0, 0, 0, 0.65, V.gold), 0.6);
  K.pop();
  c.sign(C, 'CLOSED', 0, 1.5, -0.1, 0.8, 0.3, { bg: '#fff6dc', fg: '#b5362a', f: 0, style: 'sans', shadow: null, px: 64 });
  K.pop();
  c.steps(K, hd, 2.2, V.stoneLight);
  C.put(-2.8, hd + 0.8, 0, (P) => { tp.barrel(P.K, 1); P.K.push(0.8, 0, 0.1); tp.barrel(P.K, 0.85); P.K.pop(); P.rect(0.4, 0, 0.8, 0.4); });
  C.put(2.8, hd + 0.8, -0.2, (P) => { anchor(P.K, 0, 0.05, 0, 0.9, V.iron, FX.gloss, 0.3); coil(P.K, 0.9, 0, 0.1); P.rect(0.3, 0, 1.0, 0.4); });
  // hanging sign
  K.push(-hw, 0, hd - 1, -HP);
  metal(K); K.rod([0, 4.6, 0], [0, 4.6, 1.6], 0.04, 0.04, 5); K.rod([0, 4.0, 0], [0, 4.6, 0.8], 0.03, 0.03, 4);
  C.spin(0, 4.6, 1.0, [0, 0, 1], 1.5, (S) => { S.push(0, 0, 0, HP); anchor(S, 0, -1.4, 0, 0.65, V.gold); }, 0.12);
  K.pop();
  c.facade(K, 2, hw, hd, () => { c.sign(C, 'SHIP SUPPLIES', 0, M + 0.1, 0.2, 5, 0.7, { bg: '#f8e8c8', fg: '#243e70', frame: V.navy, style: 'serif' }); });
  C.put(hw + 1.0, -1, HP, (P) => { cargo(P.K, 1); P.rect(0, 0.3, 1.3, 1.0); });
  return 10;
}

// ================================================================ warehouse
export function warehouse(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, H = 6.6, BR = 0xa84a36;
  K.mat(V.stoneDark, 'stone'); K.box(0, 0, -0.3, hw * 2 + 0.3, 1.6, hd * 2 - 0.3, { b: 0.05 });
  c.allSides(K, hw, hd, (w, i) => {
    const D = hole(0, 2.1, 4.4, 4.2);
    const xs = i % 2 ? [-2.4, 2.4] : i === 0 ? [-4.8, 4.8] : [-4.8, -1.6, 1.6, 4.8];
    const ws = xs.map((x) => hole(x, 4.9, 1.5, 1.8)), lo = i === 0 ? xs.map((x) => hole(x, 2.3, 1.5, 1.8)) : [];
    brickFace(K, -w, w, 0, H, [...(i === 0 ? [D] : []), ...ws, ...lo], BR);
    [...ws, ...lo].forEach((h, k) => {
      archWindow(K, h.x, h.y0, h.w, h.h, { recess: true, rise: 0.4, trim: V.navy, wall: BR, wallTex: 'masonry', key: V.stoneLight, sill: V.stoneLight, lit: (i * 3 + k) % 4 === 0, bars: 2 });
      c.voussoirs(K, h.x, h.y1 - 0.4, h.w / 2 + 0.12, 0.3, V.stoneLight, { rise: 0.5, n: 7, d: 0.1 });
    });
    const piers = i % 2 ? [-w + 0.3, 0, w - 0.3] : i === 0 ? [-w + 0.3, -3.1, 3.1, w - 0.3] : [-w + 0.3, -3.2, 0, 3.2, w - 0.3];
    for (const x of piers) { brick(K, V.brickDark); K.box(x, H / 2, 0.15, 0.7, H, 0.35, { b: 0.04, ao: 0.25, skip: 'z' }); K.mat(V.stoneLight, 'stone'); K.box(x, H - 0.5, 0.18, 0.85, 0.3, 0.42, { skip: 'z' }); }
    for (const [p, q] of i === 0 ? [[-w, -2.3], [2.3, w]] : [[-w, w]]) { K.mat(V.stoneDark, 'stone'); K.box((p + q) / 2, 0.3, 0.12, q - p, 1.0, 0.3, { b: 0.04, ao: 0.3 }); }
    K.mat(V.stoneLight, 'stone'); if (i) K.box(0, 3.65, 0.06, w * 2, 0.2, 0.16, { skip: 'z' });
    else for (const s of [-1, 1]) K.box(s * 4.9, 3.65, 0.06, 4.2, 0.2, 0.16, { skip: 'z' });
    // iron tie plates
    metal(K); for (const x of piers.slice(1, -1)) { K.push(x, 3.65, 0.33); K.extrude(star(0.25, 0.5), 0, 0.06, { b: 0 }); K.pop(); }
  });
  brick(K, V.brickDark); c.cornice(K, hw, hd, H - 0.3, 0.3, 0.4);
  const roof = { col: 0x8a4a3a, alt: 0x9c5a44, trim: V.cream, barge: V.cream, under: V.woodDark, round: 0.1, tw: 0.8, step: 0.6, lite: true, flare: 0.05, sagY: 0.05 };
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 2.8, over: 0.6, gover: 0.5, ...roof });
  for (const i of [1, 3]) c.facade(K, i, hw, hd, () => { brick(K, BR); gableFill(K, R, hd, H, hw); parts.roundWindow(K, 0, H + 1.1, 0.6, { trim: V.cream, spokes: true }); });
  // clerestory vent
  K.mat(V.cream, 'boards'); K.box(0, R.top + 0.3, 0, 7, 1.2, 1.8, { b: 0.03 });
  K.mat(V.navyDeep); for (const s of [-1, 1]) for (let x = -3; x <= 3; x += 1) K.box(x, R.top + 0.5, s * 0.91, 0.7, 0.5, 0.04, { b: 0 });
  gableRoof(K, { hl: 3.5, hd: 0.9, y: R.top + 0.9, rise: 0.7, over: 0.3, gover: 0.3, rafters: false, ...roof, rr: 0.14 });
  for (const s of [-1, 1]) { K.push(s * 3.5, 0, 0, s * HP); K.mat(V.cream, 'boards'); K.face([[-0.9, R.top + 0.9, 0], [0.9, R.top + 0.9, 0], [0, R.top + 1.65, 0]], [0, 0, 1]); K.pop(); }

  K.push(0, 0, hd);
  // loading doors
  const D = hole(0, 2.1, 4.4, 4.2);
  K.mat(V.woodDark, 'wood'); c.reveal(K, D, 0.3);
  for (const s of [-1, 1]) {
    K.mat(V.navy, 'planks'); K.box(s * 1.1, 2.1, -0.3, 2.16, 4.2, 0.12, { b: 0.02, grain: 1 });
    K.mat(V.cream, 'wood');
    for (const y of [0.3, 2.1, 3.9]) K.box(s * 1.1, y, -0.22, 2.1, 0.18, 0.06, { b: 0.01 });
    for (const x of [0.12, 2.08]) K.box(s * x, 2.1, -0.22, 0.18, 4.0, 0.06, { b: 0.01 });
    c.brace(K, s * 0.2, 0.4, s * 2.0, 2.0, 0.16, -0.22); c.brace(K, s * 2.0, 2.2, s * 0.2, 3.8, 0.16, -0.22);
  }
  metal(K); K.box(0, 4.4, 0.15, 8.6, 0.14, 0.12, { b: 0.02 });
  metal(K, V.brass); K.box(0, 1.6, -0.12, 0.3, 0.3, 0.1, { b: 0.04 }); K.torus(0, 1.8, -0.12, 0.1, 0.03, 8, 4, Math.PI);
  for (const s of [-1, 1]) { K.mat(V.stoneLight, 'stone'); K.box(s * 2.4, 2.1, 0.1, 0.4, 4.4, 0.3, { b: 0.04 }); wallLantern(K, s * 2.4, 3.2); }
  c.sign(C, 'HARBOR WAREHOUSE', 0, 5.4, 0.1, 5.4, 1.0, { bg: '#f8e8c8', fg: '#9a3024', edge: '#9a3024', frame: V.navy, style: 'serif', size: 0.8, r: 0.05 });
  // hoist gable
  const R2 = c.gableZ(K, { hl: 2, hd: 2.0, y: H + 0.6, rise: 1.9, over: 0.4, x0: -1.6, x1: hd, barge1: false, rafters: false, ...roof, rr: 0.16 });
  brick(K, BR); gableFill(K, R2, 2.0, H + 0.6, 0); K.box(0, H + 0.2, -2, 4, 0.9, 4, { b: 0 });
  for (const s of [-1, 1]) K.face([[s * 2, H, 0], [s * 2, H, -3], [s * 2, H + 0.6, -3], [s * 2, H + 0.6, 0]], [s, 0, 0]);
  K.mat(V.navy, 'planks'); K.box(0, H + 0.9, 0.03, 1.5, 1.5, 0.08, { b: 0.02 });
  K.mat(V.woodDark, 'wood'); K.box(0, H + 2.1, 0.8, 0.25, 0.3, 2.0);
  metal(K); K.push(0, H + 1.8, 1.6, HP); K.torus(0, 0, 0, 0.2, 0.05, 10, 4); K.pop();
  C.spin(0, H + 1.7, 1.6, [0, 0, 1], 1.1, (S) => {
    S.mat(V.rope, 'rope'); S.rod([0, 0, 0], [0, -0.6, 0], 0.03, 0.03, 4);
    for (const a of [-1, 1]) for (const q of [-1, 1]) S.rod([0, -0.6, 0], [a * 0.4, -1.0, q * 0.4], 0.02, 0.02, 3);
    box(S, 0, -1.8, 0, 0.8, 0.3);
  }, 0.05);
  K.pop();
  // painted number on the south gable
  c.facade(K, 1, hw, hd, () => c.sign(C, 'No. 7', 0, 2.4, 0.36, 3.2, 1.3, { bg: '#f8e8c8', fg: '#243e70', frame: V.navy, style: 'serif', size: 0.85, r: 0.05 }));
  // loading dock either side of the doors, kept shallow
  for (const s of [-1, 1]) {
    K.mat(V.wood, 'planks'); K.box(s * 5.0, 0.35, hd + 0.7, 3.8, 0.9, 1.4, { b: 0.03, ao: 0.3 });
    box(K, s * 5.8, 0.8, hd + 0.7, 1.0, 0.1); box(K, s * 4.6, 0.8, hd + 0.7, 0.9, -0.2); box(K, s * 5.7, 1.8, hd + 0.7, 0.75, 0.5);
    K.push(s * 3.6, 0.8, hd + 0.8); tp.barrel(K, 0.9); K.pop();
    C.rect(s * 5.0, hd + 0.7, 1.9, 0.7);
  }
  C.put(hw + 1.4, -1.5, HP, (P) => { cargo(P.K, 0); P.rect(0, 0.3, 1.3, 1.0); });
  C.put(hw + 1.4, 2.2, HP, (P) => { cargo(P.K, 2); P.rect(0, 0.3, 1.3, 1.0); });
  return 10;
}

// ================================================================ Center and Mart in harbour colours
function recolor(fn) {
  const from = rgb(0x3f8a5a), to = rgb(V.navyLight);
  return (C, b) => {
    const K = C.K, n0 = K.n, h = fn(C, b, 'viridian');
    for (let i = n0; i < K.n; i++) {
      if (K.S[i * 4 + 2] === FX.leaf) continue;
      const r = K.C[i * 3], g = K.C[i * 3 + 1], bl = K.C[i * 3 + 2], k = g / from[1];
      if (k > 0.3 && k < 1.4 && Math.abs(r / g - from[0] / from[1]) < 0.04 && Math.abs(bl / g - from[2] / from[1]) < 0.06) { K.C[i * 3] = to[0] * k; K.C[i * 3 + 1] = to[1] * k; K.C[i * 3 + 2] = to[2] * k; }
    }
    return h;
  };
}
export const services = { center: recolor(center), mart: recolor(mart) };

// ================================================================ background houses
const SCHEMES = [
  { wall: 0xf8e8c8, tex: 'boards', roof: V.terra, acc: V.navy },
  { wall: 0xb8543a, tex: 'brick', roof: V.navyLight, acc: V.cream },
  { wall: 0xf0c890, tex: 'plaster', roof: 0xc8482e, acc: V.redDeep },
  { wall: 0xd8604a, tex: 'boards', roof: 0x3a4a6a, acc: V.white },
  { wall: 0xf6d8b8, tex: 'plaster', roof: 0xd07a40, acc: V.navyLight },
  { wall: 0xc06a48, tex: 'brick', roof: 0x8a4a3a, acc: V.navy },
  { wall: 0xf4d890, tex: 'boards', roof: 0xb84a30, acc: V.navy },
  { wall: 0xe8a880, tex: 'plaster', roof: 0xa84a34, acc: 0x3a6a7a },
];

/** Simple gable roof with the shingle texture, ridge along X. */
export function cheapRoof(K, hl, hd, y, rise, col, over = 0.5) {
  const E = hd + over, X = hl + over, dy = (rise / hd) * over;
  for (const s of [-1, 1]) {
    K.mat(col, 'shingle'); K.us *= 0.8;
    K.grid(1, 2, (u, v) => [(u * 2 - 1) * X, y - dy + (rise + dy) * v + 0.15, s * E * (1 - v), 0.85 + v * 0.2], { flip: s < 0, su: X * 2, sv: Math.hypot(E, rise) });
    K.mat(V.woodDark, 'planks'); K.grid(1, 1, (u, v) => [(u * 2 - 1) * X, y - dy + (rise + dy) * v - 0.05, s * E * (1 - v), 0.7], { flip: s > 0 });
    K.mat(V.white, 'wood'); K.box(0, y - dy + 0.05, s * E, X * 2, 0.25, 0.12, { b: 0 });
    for (const e of [-1, 1]) K.beam([e * X, y - dy + 0.05, s * E], [e * X, y + rise + 0.05, 0], 0.12, 0.3, { b: 0 });
  }
  K.mat(mul(col, 0.8), 'clay'); K.rod([-X, y + rise + 0.18, 0], [X, y + rise + 0.18, 0], 0.16, 0.16, 5, { bottom: true });
}

/** Background townhouse. Front faces +Z. */
export function townhouse(C, w, d, floors, v, o = {}) {
  const { K } = C, S = SCHEMES[v % SCHEMES.length], hw = w / 2, hd = d / 2, fh = 3.1, H = floors * fh + 0.5;
  const skin = () => (S.tex === 'brick' ? brick(K, S.wall) : K.mat(S.wall, S.tex));
  K.mat(V.stoneDark, 'stone'); K.box(0, -1.2, 0, w + 0.3, 3.4, d + 0.3, { b: 0, skip: 'y', ao: 0.3 });
  skin(); K.box(0, H / 2 + 0.2, 0, w, H - 0.4, d, { b: 0, skip: 'yY', ao: 0.2, grain: 0 });
  const trim = S.tex === 'brick' ? V.stoneLight : V.white;
  K.mat(trim, 'plain');
  for (const a of [-1, 1]) for (const q of [-1, 1]) K.box(a * hw, H / 2 + 0.2, q * hd, 0.35, H - 0.4, 0.35, { b: 0, skip: 'yY' });
  for (let f = 1; f <= floors; f++) K.box(0, f * fh + 0.3, 0, w + 0.3, f === floors ? 0.4 : 0.2, d + 0.3, { b: 0, skip: f === floors ? '' : 'yY' });
  const front = v % 2 === 0, rise = (front ? hw : hd) * 0.75;
  if (front) K.push(0, 0, 0, HP);
  const rl = front ? hd : hw, rd = front ? hw : hd;
  cheapRoof(K, rl, rd, H, rise, S.roof);
  for (const e of [-1, 1]) { K.push(e * rl, 0, 0, e * HP); skin(); K.face([[-rd, H - 0.05, 0], [rd, H - 0.05, 0], [0, H + rise, 0]], [0, 0, 1], 0.95); if (!o.far) { glass(K, c.polyPts(0.45, 10).map(([a, b]) => [a, b + H + rise * 0.38]), 0.04, v % 3 === 0); K.mat(trim); K.torus(0, H + rise * 0.38, 0.06, 0.5, 0.1, 10, 4); } K.pop(); }
  if (front) K.pop();
  brick(K, V.brickDark); K.box(hw * 0.5, H + rise * 0.7, -hd * 0.3, 0.9, rise + 1.5, 0.9, { b: 0, skip: 'y' });
  K.mat(V.stoneLight, 'stone'); K.box(hw * 0.5, H + rise * 1.2 + 0.75, -hd * 0.3, 1.15, 0.2, 1.15, { b: 0 });
  for (let i = 0; i < 4; i++) {
    if (o.far && i === 2) continue;
    if (o.sides && !o.sides.includes(i)) continue;
    c.facade(K, i, hw, hd, (ww) => {
      const n = Math.max(1, Math.floor((ww * 2) / 2.8)), st = (ww * 2) / n;
      for (let f = 0; f < floors; f++) for (let k = 0; k < n; k++) {
        const x = -ww + (k + 0.5) * st, y = f * fh + 2.1;
        if (i === 0 && f === 0 && k === (n >> 1)) {
          K.mat(S.acc === V.white || S.acc === V.cream ? V.navy : S.acc, 'wood'); K.extrude(archPts(1.4, 2.5, 0.5, 6).map(([a, b]) => [x + a, b + 0.4]), 0, 0.08, { b: 0, back: false });
          K.mat(trim); K.box(x, 3.1, 0.2, 2.0, 0.2, 0.5, { b: 0 });
          K.mat(V.stoneLight, 'stone'); K.box(x, 0.1, 0.5, 2.0, 0.6, 1.0, { b: 0, skip: 'y' });
          continue;
        }
        if (o.far) { glass(K, [[x - 0.55, y - 0.75], [x + 0.55, y - 0.75], [x + 0.55, y + 0.75], [x - 0.55, y + 0.75]], 0.04); continue; }
        flatWin(K, x, y, 1.1, 1.5, trim, i === 0 && S.tex !== 'brick' ? S.acc : null, (v + f + k + i) % 7 === 0);
        if (i === 0 && f === 1 && (v + k) % 2) flowerBox(K, x, y - 1.1, 0.2, 1.3, BLOOM[(v + k) % 5], V.navy);
        if (i === 0 && f === 0 && v % 3 === 1) { K.mat(V.red, 'cloth'); K.cells(5, 1, (u, t) => [x + (u - 0.5) * 2.2, y + 1.2 - t * 0.5, t * 1.0], (q) => (q % 2 ? V.white : v % 2 ? V.red : V.navy), { two: true }); }
      }
    });
  }
  return H + rise;
}

/** Clock tower of the harbour master's office. */
export function clockTower(C) {
  const { K } = C, h = 3, H = 15;
  K.mat(V.stoneDark, 'stone'); K.box(0, -0.5, 0, h * 2 + 0.8, 4, h * 2 + 0.8, { b: 0.05 });
  brick(K); K.box(0, H / 2, 0, h * 2, H, h * 2, { b: 0, ao: 0.2, grain: 0 });
  c.quoins(K, h, h, 1.5, H, V.stoneLight, 1.6);
  K.mat(V.stoneLight, 'stone'); c.cornice(K, h, h, H - 0.4, 0.5, 0.7); c.band(K, h, h, 9.5, [[0.2, 0], [0.2, 0.4]]);
  c.allSides(K, h, h, () => {
    K.push(0, 12.3, 0);
    enamel(K, V.navy); c.disc(K, 0, 0, 0, 2.0, 0.2, 28, 0.05);
    K.mat(0xfff4dc, 'plain', CFX.enamel); c.disc(K, 0, 0, 0.15, 1.7, 0.1, 28, 0.02);
    metal(K, V.gold); K.torus(0, 0, 0.25, 1.75, 0.1, 28, 5);
    K.mat(V.navyDeep); for (let i = 0; i < 12; i++) { K.push(0, 0, 0.27, 0, 0, (i / 12) * TAU); K.box(0, 1.4, 0, 0.1, 0.3, 0.03, { b: 0 }); K.pop(); }
    K.push(0, 0, 0.3, 0, 0, -1.0); K.box(0, 0.6, 0, 0.12, 1.3, 0.04, { b: 0 }); K.pop();
    K.push(0, 0, 0.32, 0, 0, 2.2); K.box(0, 0.4, 0, 0.16, 0.9, 0.04, { b: 0 }); K.pop();
    K.pop();
    archWindow(K, 0, 4.5, 1.4, 3.2, { trim: V.white, key: V.stoneLight, sill: V.stoneLight });
  });
  // belfry
  const y = H + 0.3;
  K.mat(V.cream, 'plaster'); for (const a of [-1, 1]) for (const q of [-1, 1]) K.box(a * 2.1, y + 1.8, q * 2.1, 0.9, 3.6, 0.9, { b: 0.05 });
  K.box(0, y + 3.9, 0, 5.6, 0.7, 5.6, { b: 0.08 });
  metal(K, V.gold); K.lathe(0, y + 1.0, 0, [[1.1, 0], [0.8, 0.4], [0.6, 1.4], [0, 1.8]], 12);
  coneRoof(K, 0, y + 4.3, 0, 4.2, 5.5, { seg: 4, a0: Math.PI / 4, flat: true, col: V.navyLight, alt: 0x44649c, ridge: V.gold, lite: true, tw: 0.7, step: 0.6 });
  flagPole(C, 0, y + 10, 0, 3, 2.6, 1.5, [V.red, V.white, V.navy]);
}
