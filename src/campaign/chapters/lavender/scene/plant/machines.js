import { C, PX, PI, HP, TAU, Q, seg, cnt, conc, paint, steel, glow, plain, bx, strut, ring, disc, alongX, quadZ, insulator, cable, pipe, valve, gauge, girder, drum, mul } from './kit.js';
import * as kit from './kit.js';

// Machinery filling the cut-outs of the yard. Each builder works in a frame centred on its footprint.

// Indoors the same machines stand without overgrowth.
let bare = false;
export const indoors = (fn) => { bare = true; try { return fn(); } finally { bare = false; } };
const growth = (f) => (...a) => { if (!bare) f(...a); };
const ivy = growth(kit.ivy), vine = growth(kit.vine), clump = growth(kit.clump), shrub = growth(kit.shrub), weeds = growth(kit.weeds);

const W = (K, x, y, z) => K.world(x, y, z).toArray();

function pad(K, hw, hd, h = 0.4) {
  conc(K, C.concrete); K.phase = 0;
  K.box(0, h / 2 - 0.3, 0, hw * 2, h + 0.6, hd * 2, { b: 0.06, ao: 0.2 });
  K.mat(C.ochre, 'plain', PX.hazard); K.phase = 0.8;
  for (const s of [-1, 1]) { bx(K, 0, h - 0.12, s * (hd + 0.005), hw * 2 - 0.2, 0.14, 0.02); bx(K, s * (hw + 0.005), h - 0.12, 0, 0.02, 0.14, hd * 2 - 0.2); }
  K.phase = 0;
  for (let i = 0; i < cnt(7); i++) {
    const t = K.rnd(-1, 1), side = Math.floor(K.R() * 4);
    const x = side < 2 ? t * hw : (side === 2 ? -1 : 1) * (hw + 0.1), z = side < 2 ? (side ? 1 : -1) * (hd + 0.1) : t * hd;
    weeds(K, x, 0, z, K.rnd(0.7, 1.2), 6, i % 3 === 0);
  }
  return h;
}

function rail(K, a, b, h = 0.9, col = C.ochre) {
  paint(K, col, 0.6);
  const up = (p, k) => [p[0], p[1] + h * k, p[2]];
  strut(K, up(a, 1), up(b, 1), 0.06); strut(K, up(a, 0.5), up(b, 0.5), 0.05);
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.4));
  for (let i = 0; i <= n; i++) { const t = i / n; bx(K, a[0] + (b[0] - a[0]) * t, a[1] + h / 2, a[2] + (b[2] - a[2]) * t, 0.06, h, 0.06); }
}

// ---------------- turbine ----------------
function turbine(P, hw, hd, v) {
  const { K } = P, y0 = pad(K, hw, hd, 0.45), cy = y0 + 1.75, n = seg(22, 12);
  const body = v ? C.blue : C.teal;
  // bedplate and saddles
  steel(K, C.iron, 0.4); K.box(0, y0 + 0.15, 0, hw * 2 - 0.6, 0.3, 3.2, { b: 0.04 });
  for (const x of [-2.8, -0.9, 1.2, 2.9]) K.box(x, y0 + 0.7, 0, 0.5, 1.0, 2.6, { b: 0.04 });

  // generator stator on the -X end
  paint(K, body, 0.3);
  alongX(K, -3.7, cy, 0, [[0, 0], [0.9, 0], [1.35, 0.2], [1.5, 0.45], [1.5, 2.9], [1.35, 3.15], [0.8, 3.35], [0, 3.35]], n);
  paint(K, mul(body, 0.8), 0.4);
  for (let i = 0; i < 6; i++) alongX(K, -3.15 + i * 0.44, cy, 0, [[1.5, 0], [1.6, 0.04], [1.6, 0.16], [1.5, 0.2]], n);
  // terminal box and bushings
  paint(K, mul(body, 0.9), 0.5); K.box(-2, cy + 1.6, 0, 1.6, 0.6, 1.1, { b: 0.06 });
  const tops = [-0.5, 0, 0.5].map((o) => { const t = insulator(K, -2 + o, cy + 1.9, 0, 0.16, 0.7, 4, C.ceramic2); return W(K, -2 + o, t, 0); });
  P.arcs.push({ a: tops[0], b: tops[2], rate: 0.25, w: 0.05, col: C.arc });
  // inspection slot glowing with current
  steel(K, C.dark); K.box(-2, cy + 0.1, 1.52, 1.7, 0.6, 0.2, { b: 0.04 });
  glow(K, C.volt, PX.flow); K.us = 4; K.uo = 0;
  for (let i = 0; i < 3; i++) { const y = cy - 0.08 + i * 0.18; K.tube([[-2.75, y, 1.63], [-1.25, y, 1.63]], 0.05, 4); }
  K.phase = 0;
  steel(K, C.iron); bx(K, -2, cy - 0.75, 1.3, 1.2, 0.6, 0.4); P.sign(v ? 'g2' : 'g1', -2, cy - 0.75, 1.51, 1.1, 0.5);

  // coupling
  steel(K, C.steel, 0.2); alongX(K, -0.4, cy, 0, [[0.3, 0], [0.3, 0.3], [0.6, 0.32], [0.6, 0.55], [0.3, 0.57], [0.3, 0.9]], 12);

  // turbine casing, swelling toward +X
  const tx = 0.45;
  if (!v) {
    paint(K, 0x9aa8a0, 0.5);
    alongX(K, tx, cy, 0, [[0, 0], [0.6, 0], [0.8, 0.2], [0.95, 0.9], [1.3, 1.5], [1.75, 2.2], [1.8, 2.9], [1.6, 3.2], [0, 3.3]], n);
    paint(K, 0x7c8a86, 0.6);
    for (const [o, r] of [[0.5, 0.88], [1.2, 1.12], [1.85, 1.52], [2.5, 1.8]]) alongX(K, tx + o, cy, 0, [[r - 0.05, 0], [r + 0.1, 0.03], [r + 0.1, 0.15], [r - 0.02, 0.18]], n);
    // split flange with bolts
    for (const s of [-1, 1]) {
      K.beam([tx + 0.1, cy, s * 0.8], [tx + 2.3, cy, s * 1.85], 0.3, 0.16, { b: 0 });
      bx(K, tx + 2.7, cy, s * 1.88, 0.9, 0.16, 0.3);
      if (Q > 0.5) for (let i = 0; i < 8; i++) { const t = i / 7; K.cyl(tx + 0.3 + t * 2.7, cy + 0.08, s * (0.95 + Math.min(1, t * 1.3) * 1.0), 0.05, 0.05, 0.1, 5, { b: 0 }); }
    }
    // steam crossover
    pipe(K, [[tx + 0.6, cy + 0.7, 0], [tx + 0.6, cy + 2.5, 0], [tx + 2.5, cy + 2.5, 0], [tx + 2.5, cy + 1.6, 0]], 0.32, C.red, { wear: 0.5 });
    pipe(K, [[tx + 1.3, cy, -1.0], [tx + 1.3, cy, -2.0], [tx + 1.3, y0 - 0.2, -2.0]], 0.3, C.teal, { wear: 0.5 });
    valve(K, tx + 1.3, cy + 0.9, 1.75, 0.32);
    gauge(K, tx + 0.6, cy + 1.5, 0.34, 0.18);
    P.steam.push(W(K, tx + 2.5, cy + 2.0, 0.3));
    clump(K, tx + 2.6, cy + 1.75, -0.6, 0.7, 0.35, 0.7, 0.5);
    K.push(tx + 2.6, 0, 1.85); ivy(K, 0, y0, 2.2, 1.2, 0.05, { s: 0.26, d: 8 }); K.pop();
  } else {
    // lower half of the casing only; the rotor lies open
    paint(K, 0x8c96a4, 0.7);
    K.push(tx, cy, 0, 0, 0, -HP);
    // after rotating -90 about Z, local +X points down
    K.lathe(0, 0, 0, [[0.5, 0], [0.9, 0.3], [1.3, 1.4], [1.8, 2.3], [1.8, 3.0], [1.5, 3.3]], n, { a0: -HP, arc: PI });
    K.lathe(0, 0, 0, [[1.4, 3.25, 0.5], [1.68, 3.0, 0.5], [1.68, 2.3, 0.5], [1.2, 1.4, 0.5], [0.8, 0.3, 0.5], [0.4, 0.05, 0.5]], n, { a0: -HP, arc: PI });
    K.pop();
    for (const s of [-1, 1]) K.beam([tx + 0.2, cy, s * 0.9], [tx + 2.4, cy, s * 1.85], 0.3, 0.16, { b: 0 });
    // rotor stages
    steel(K, 0xa8acb4, -0.3); alongX(K, tx - 0.1, cy, 0, [[0.28, 0], [0.28, 3.5], [0, 3.5]], 10);
    const stages = seg(8, 5);
    for (let i = 0; i < stages; i++) {
      const t = i / (stages - 1), x = tx + 0.45 + t * 2.5, r = 0.75 + t * 0.85;
      steel(K, i % 2 ? 0xb0a898 : 0x9aa0aa, 0.2 + t * 0.5);
      alongX(K, x, cy, 0, [[0.25, -0.06], [r * 0.6, -0.05], [r * 0.6, 0.05], [0.25, 0.06]], 12);
      const nb = seg(16, 10);
      for (let j = 0; j < nb; j++) {
        if (i === 3 && j > 2 && j < 6) continue;
        const a = (j / nb) * TAU + i * 0.2;
        K.push(x, cy, 0, 0, a); K.rbox(0, r * 0.78, 0, 0.2, r * 0.42, 0.03, 0, 0.6, 0, { b: 0 }); K.pop();
      }
    }
    // the lifted cover rests askew behind
    paint(K, 0x8c96a4, 0.8);
    K.push(tx + 0.3, y0 + 0.5, -1.75, 0.1, 0, -HP + 0.12, [0.6, 0.9, 0.38]);
    K.lathe(0, 0, 0, [[0.9, 0.3], [1.3, 1.4], [1.8, 2.3], [1.8, 3.0]], 10, { a0: HP, arc: PI });
    K.pop();
    pipe(K, [[tx + 2.9, y0, 1.9], [tx + 2.9, cy + 0.4, 1.9], [tx + 2.4, cy + 1.0, 1.6]], 0.22, C.red, { wear: 0.8, cap: true });
    clump(K, tx + 1.8, cy + 0.2, 1.2, 0.6, 0.4, 0.5, 0.5);
    vine(K, tx + 2.2, cy + 1.3, 0.9, 1.6); vine(K, tx + 1.5, cy + 1.0, 0.7, 1.4);
    P.sparks.push({ p: W(K, tx + 1.5, cy + 0.8, 0), n: 10, r: 1.2 });
  }
  // walkway rail on the back and a few leftovers
  rail(K, [-hw + 0.3, y0, -hd + 0.2], [0.2, y0, -hd + 0.2]);
  clump(K, -2.6, cy + 1.45, 0.5, 0.6, 0.3, 0.6, 0.55);
  shrub(K, hw - 0.6, y0, hd - 0.55, 0.55);
  shrub(K, -hw + 0.6, y0, -hd + 0.6, 0.6);
  drum(K, -hw + 0.55, y0, hd - 0.5, C.ochre);
  return { h: 4.2, tops };
}

// ---------------- coil ----------------
function coil(P, hw, hd) {
  const { K } = P, y0 = pad(K, hw, hd, 0.5), cz = -0.45, n = seg(24, 14);
  // octagonal plinth
  conc(K, C.concreteDark); K.cyl(0, y0, cz, 2.3, 2.15, 0.5, 8, { b: 0.06 });
  steel(K, C.iron, 0.3); K.cyl(0, y0 + 0.5, cz, 1.8, 1.7, 0.4, n, { b: 0.04 });
  // primary winding
  steel(K, C.copper, -0.8);
  for (let i = 0; i < 4; i++) ring(K, 0, y0 + 1.1 + i * 0.16, cz, 1.75 - i * 0.22, 0.07, n, 5);
  plain(K, C.ceramic, PX.ceramic);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.cyl(Math.cos(a) * 1.5, y0 + 0.9, cz + Math.sin(a) * 1.5, 0.08, 0.08, 0.3, 6, { b: 0 }); }
  // secondary column
  const c0 = y0 + 0.9, c1 = c0 + 6.2;
  K.mat(0xc87a40, 'plain', PX.steel); K.phase = -1;
  const turns = seg(26, 14), pr = [];
  for (let i = 0; i <= turns * 2; i++) pr.push([i % 2 ? 0.62 : 0.57, (i / (turns * 2)) * (c1 - c0), i % 2 ? 1.15 : 0.7]);
  K.lathe(0, c0, cz, pr, n, { crease: -1 });
  // glowing bands
  for (const t of [0.25, 0.55, 0.85]) { glow(K, C.arc, PX.charge, t); K.cyl(0, c0 + t * (c1 - c0), cz, 0.65, 0.65, 0.1, n, { top: false }); }
  K.phase = 0;
  // toroid
  steel(K, 0xb8c0cc, -1);
  ring(K, 0, c1 + 0.55, cz, 1.55, 0.62, seg(32, 18), seg(12, 8));
  K.cyl(0, c1, cz, 0.62, 1.2, 0.6, n, { b: 0.05 });
  ring(K, 0, c1 - 0.5, cz, 1.15, 0.12, n, 6);
  K.cyl(0, c1 + 0.6, cz, 0.2, 0.06, 1.8, 8, { b: 0 });
  glow(K, C.arc); K.ball(0, c1 + 2.5, cz, 0.28, 0.28, 0.28, 10, 8); K.phase = 0;
  const top = W(K, 0, c1 + 0.55, cz);
  P.coilTop = top;
  P.glows.push({ p: top, col: C.arc, size: 4.5, k: 0.45 });
  P.sparks.push({ p: W(K, 0, c1, cz), n: 24, r: 2.6, col: C.arc });

  // grounding posts at the corners
  const posts = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = sx * (hw - 0.45), z = sz * (hd - 0.45) - (sz > 0 ? 0.2 : 0);
    steel(K, C.iron, 0.4); K.cyl(x, y0, z, 0.3, 0.22, 0.4, 8, { b: 0 }); K.cyl(x, y0 + 0.4, z, 0.1, 0.08, 2.6, 6, { b: 0 });
    const t = insulator(K, x, y0 + 3, z, 0.2, 0.8, 4);
    steel(K, C.copper, -0.8); K.ball(x, t + 0.25, z, 0.3, 0.3, 0.3, 10, 8);
    const p = W(K, x, t + 0.3, z); posts.push(p);
    P.arcs.push({ a: W(K, sx * 1.4, c1 + 0.5, cz + sz * 1.2), b: p, rate: 0.4, w: 0.07, col: C.arc });
  }
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; P.arcs.push({ a: W(K, Math.cos(a) * 2, c1 + 0.7, cz + Math.sin(a) * 2), b: W(K, Math.cos(a + 0.4) * 4.2, c1 + 2 + i * 0.6, cz + Math.sin(a + 0.4) * 4.2), rate: 0.3, w: 0.06, col: C.arc }); }
  // capacitor cans
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    paint(K, C.green, 0.4); K.cyl(s * 2.45, y0, -1.2 + i * 0.9, 0.36, 0.36, 1.3, 10);
    insulator(K, s * 2.45, y0 + 1.3, -1.2 + i * 0.9, 0.12, 0.4, 3);
  }
  rail(K, [-hw + 0.8, y0, -hd + 0.3], [hw - 0.8, y0, -hd + 0.3]);

  console_(P, 0, y0, hd - 0.55);
  shrub(K, -1.9, y0, -2.3, 0.6); clump(K, 1.6, y0 + 0.6, -1.9, 0.6, 0.4, 0.6);
  return { h: 3.2, tops: [W(K, 0, c1 + 2.5, cz)] };
}

/** Control desk facing +Z. */
function console_(P, x, y, z) {
  const { K } = P;
  K.push(x, y - 0.2, z);
  const w = 3.0;
  paint(K, 0x7f9a94, 0.1);
  K.push(0, 0, 0, HP); // profile in (depth, height): local x = -z
  K.extrude([[0.5, 0], [-0.45, 0], [-0.45, 1.0], [-0.55, 1.05], [-0.55, 1.15], [0.05, 1.45], [0.1, 2.25], [0.5, 2.25]], -w / 2, w / 2, { b: 0.03 });
  K.pop();
  steel(K, C.iron, 0.2); bx(K, 0, 0.3, 0.46, w - 0.2, 0.2, 0.04);
  for (const s of [-1, 1]) { paint(K, 0x6a847e, 0.3); K.box(s * 0.72, 0.7, 0.46, 1.3, 0.5, 0.04, { b: 0.02 }); }
  P.sign('warn', -0.72, 0.7, 0.49, 0.4, 0.4);
  // sloped desk
  K.push(0, 1.3, 0.25, 0, -(HP - Math.atan2(0.3, 0.6)));
  plain(K, 0x30343e); bx(K, 0, 0, 0.01, w - 0.2, 0.58, 0.03);
  const cols = [0xff5040, 0x60e080, 0xffc040, 0x60b0ff];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
    if (i === 5 && j === 1) continue;
    glow(K, cols[(i + j * 2) % 4], (i + j) % 3 ? PX.glow : PX.flicker); K.k = 0.6;
    bx(K, -1.25 + i * 0.2, 0.12 - j * 0.22, 0.04, 0.12, 0.12, 0.05);
  }
  K.k = 1; K.phase = 0;
  // big lever and mushroom button
  plain(K, C.red, PX.gloss); disc(K, 0.6, 0, 0.02, 0.14, 0.1, 12);
  steel(K, C.steel); for (let i = 0; i < 3; i++) { strut(K, [0.95 + i * 0.17, -0.1, 0.02], [0.95 + i * 0.17, 0.05 - i * 0.08, 0.25], 0.03); }
  plain(K, 0xe8e0d0); for (let i = 0; i < 3; i++) K.ball(0.95 + i * 0.17, 0.05 - i * 0.08, 0.26, 0.05, 0.05, 0.05, 6, 4);
  K.pop();
  // upright panel with a live screen and dials
  K.push(0, 1.85, -0.07, 0, -0.06);
  plain(K, 0x24262e); bx(K, 0, 0, 0.01, 1.4, 0.7, 0.04);
  K.mat(0x60f0a0, 'plain', PX.screen);
  const ids = quadZ(K, -0.62, -0.29, 0.62, 0.29, 0.04); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => K.rawUV(ids[i], u, v));
  for (const s of [-1, 1]) { gauge(K, s * 1.08, 0.12, 0, 0.17); glow(K, s < 0 ? 0xff6040 : 0xffc040, PX.flicker); K.ball(s * 1.08, -0.22, 0.03, 0.06, 0.06, 0.04, 6, 4); }
  K.phase = 0;
  K.pop();
  // hood lamp so the desk reads as usable
  steel(K, C.iron); strut(K, [1.3, 2.2, -0.3], [1.3, 2.9, -0.3], 0.06); strut(K, [1.3, 2.9, -0.3], [0.6, 2.95, 0.3], 0.06);
  paint(K, C.ochre); K.lathe(0.6, 2.75, 0.3, [[0.25, 0], [0.08, 0.2], [0, 0.21]], 10);
  plain(K, 0xffe0a0, PX.glow); K.ball(0.6, 2.76, 0.3, 0.12, 0.08, 0.12, 8, 5);
  P.glows.push({ p: W(K, 0, 1.85, 0.3), col: 0x60f0a0, size: 1.3, k: 0.35, steady: true });
  P.glows.push({ p: W(K, 0.6, 2.65, 0.3), col: 0xffd890, size: 1.1, k: 0.4, steady: true });
  // clipboard left behind
  K.mat(0xe8dcc0, 'plain'); K.rbox(-1.1, 2.27, -0.3, 0.3, 0.02, 0.36, 0, 0.3, 0, { b: 0 });
  cable(K, [-0.8, 2.0, -0.5], [-0.6, 1.2, -1.4], 0.3, 0.07); cable(K, [0.8, 2.0, -0.5], [0.7, 1.2, -1.4], 0.3, 0.07);
  K.pop();
}

// ---------------- transformer ----------------
function transformer(P, hw, hd) {
  const { K } = P, y0 = pad(K, hw, hd, 0.4);
  // gravel bed
  K.mat(0x8a847c, 'soil'); bx(K, 0, y0 + 0.02, 0, hw * 2 - 0.5, 0.06, hd * 2 - 0.5);
  const body = 0x7d8c86, tw = 2.4, td = 3.4, th = 2.8, ty = y0 + 0.35;
  steel(K, C.iron, 0.5); for (const s of [-1, 1]) bx(K, s * 0.8, y0 + 0.18, 0, 0.3, 0.35, td + 0.4);
  paint(K, body, 0.4); K.box(0, ty + th / 2, 0, tw, th, td, { b: 0.1, ao: 0.2 });
  paint(K, mul(body, 0.85), 0.5); K.box(0, ty + th + 0.08, 0, tw + 0.25, 0.18, td + 0.25, { b: 0.04 });
  // radiator fins
  const nf = seg(11, 7);
  for (const s of [-1, 1]) {
    paint(K, mul(body, 0.92), 0.6);
    for (let i = 0; i < nf; i++) bx(K, s * (tw / 2 + 0.4), ty + th / 2, -td / 2 + 0.3 + (i / (nf - 1)) * (td - 0.6), 0.7, th - 0.6, 0.07);
    for (const y of [ty + 0.45, ty + th - 0.45]) K.rod([s * (tw / 2 + 0.4), y, -td / 2 + 0.2], [s * (tw / 2 + 0.4), y, td / 2 - 0.2], 0.1, 0.1, 6, { b: 0, bottom: true });
  }
  // conservator tank
  paint(K, body, 0.5);
  alongX(K, -1.3, ty + th + 1.5, -1.3, [[0, 0], [0.35, 0.05], [0.45, 0.2], [0.45, 2.4], [0.35, 2.55], [0, 2.6]], 14);
  steel(K, C.iron); for (const s of [-0.8, 0.8]) bx(K, s, ty + th + 0.6, -1.3, 0.12, 1.1, 0.5);
  pipe(K, [[0.3, ty + th + 1.1, -1.3], [0.3, ty + th + 0.1, -0.9]], 0.08, C.iron, { flange: false, n: 6 });
  // bushings
  const tops = [-0.75, 0, 0.75].map((x, i) => { const t = insulator(K, x, ty + th + 0.15, 0.6 + (i % 2) * 0.4, 0.26, 1.7, 7, C.ceramic2); return W(K, x, t, 0.6 + (i % 2) * 0.4); });
  P.arcs.push({ a: tops[0], b: tops[1], rate: 0.3, w: 0.05, col: C.volt }, { a: tops[1], b: tops[2], rate: 0.3, w: 0.05, col: C.volt });
  P.sparks.push({ p: tops[1], n: 12, r: 1 });
  // gantry over the back
  steel(K, 0x9aa0aa, 0.6);
  for (const s of [-1, 1]) { strut(K, [s * 2.1, y0, -2.5], [s * 2.1, y0 + 7, -2.5], 0.22); strut(K, [s * 2.1, y0 + 5.5, -2.5], [s * 1.2, y0 + 6.8, -2.5], 0.1); }
  strut(K, [-2.3, y0 + 6.8, -2.5], [2.3, y0 + 6.8, -2.5], 0.25);
  [-0.75, 0, 0.75].forEach((x, i) => cable(K, [x, ty + th + 2.0, 0.6 + (i % 2) * 0.4], [x * 1.6, y0 + 6.7, -2.5], 0.3, 0.035));
  // signs on the faces the player sees
  P.sign('warn', 0, ty + 1.7, td / 2 + 0.02, 1.1, 1.1);
  K.push(-tw / 2 - 0.78, 0, 0, -HP); steel(K, C.iron); bx(K, 0, ty + 1.5, -0.03, 1.3, 1.3, 0.04); P.sign('hv', 0, ty + 1.5, 0, 1.2, 1.2); K.pop();
  gauge(K, 0.7, ty + 0.8, td / 2, 0.18);
  paint(K, C.tealDark, 0.5); K.box(-0.6, ty + 0.75, td / 2 + 0.15, 0.7, 0.8, 0.3, { b: 0.03 });
  glow(K, 0xff6040, PX.flicker); K.ball(-0.6, ty + 0.95, td / 2 + 0.31, 0.06, 0.06, 0.04, 6, 4); K.phase = 0;
  K.push(0.6, 0, td / 2); ivy(K, 0.2, y0, 2.6, 1.3, 0.05, { s: 0.26, d: 8 }); K.pop();
  vine(K, -1.5, y0 + 6.8, -2.5, 2.5); vine(K, 2.1, y0 + 5, -2.4, 3);
  shrub(K, 1.8, y0, 2.4, 0.55); shrub(K, -1.9, y0, -1.9, 0.5);
  return { h: 3.8, tops: [-1.2, 0, 1.2].map((x) => W(K, x, y0 + 6.9, -2.5)) };
}

// ---------------- pipes ----------------
function pipes(P, hw, hd, v) {
  const { K } = P, y0 = pad(K, hw, hd, 0.3), L = hd - 0.5;
  const cols = v ? [C.red, C.ochre, C.teal] : [C.teal, 0x9aa4a8, C.ochre];
  // support frames
  for (const z of [-2.6, 0, 2.6]) {
    for (const s of [-1, 1]) girder(K, [s * 1.5, y0, z], [s * 1.5, y0 + 3.6, z], 0.24);
    girder(K, [-1.6, y0 + 1.3, z], [1.6, y0 + 1.3, z], 0.22); girder(K, [-1.6, y0 + 3.5, z], [1.6, y0 + 3.5, z], 0.22);
  }
  // main runs diving into the ground at both ends
  pipe(K, [[-0.7, y0 - 0.3, L], [-0.7, y0 + 1.85, L], [-0.7, y0 + 1.85, -L], [-0.7, y0 - 0.3, -L]], 0.42, cols[0], { n: 12, wear: 0.5 });
  pipe(K, [[0.55, y0 - 0.3, L - 0.2], [0.55, y0 + 1.75, L - 0.2], [0.55, y0 + 1.75, -L + 0.3], [0.55, y0 - 0.3, -L + 0.3]], 0.32, cols[1], { wear: 0.6 });
  // upper run with an expansion loop
  pipe(K, [[-0.2, y0, L - 1.3], [-0.2, y0 + 3.9, L - 1.3], [-0.2, y0 + 3.9, 0.9], [-0.2, y0 + 5.0, 0.9], [-0.2, y0 + 5.0, -0.9], [-0.2, y0 + 3.9, -0.9], [-0.2, y0 + 3.9, -L + 1.2], [-0.2, y0, -L + 1.2]], 0.26, cols[2], { wear: 0.5 });
  if (v) {
    // burst section
    pipe(K, [[0.9, y0 + 3.8, -L + 0.4], [0.9, y0 + 3.8, -0.6], [1.2, y0 + 3.3, 0.2]], 0.18, 0x9aa4a8, { cap: true, wear: 1 });
    pipe(K, [[0.9, y0 + 3.8, L - 0.4], [0.9, y0 + 3.8, 1.4], [0.7, y0 + 4.2, 0.9]], 0.18, 0x9aa4a8, { cap: true, wear: 1 });
    P.steam.push(W(K, 1.2, y0 + 3.3, 0.3));
  } else {
    pipe(K, [[0.9, y0 + 3.8, -L + 0.4], [0.9, y0 + 3.8, L - 0.4], [0.9, y0 + 1.8, L - 0.4]], 0.18, C.red, { cap: true, wear: 0.6 });
    P.steam.push(W(K, -0.7, y0 + 2.3, -1.3));
  }
  // pressure vessel standing in one bay
  const vz = v ? 1.3 : -1.3;
  paint(K, v ? 0x8a9aa8 : 0xb8b0a0, 0.6);
  K.lathe(0.1, y0 + 0.1, vz, [[0, 0], [0.5, 0.1], [0.75, 0.5], [0.75, 2.4], [0.55, 2.85], [0, 3.05]], seg(16, 10));
  steel(K, C.iron, 0.5); for (const y of [0.9, 2.1]) K.cyl(0.1, y0 + y, vz, 0.79, 0.79, 0.12, seg(16, 10), { top: false });
  // valves and gauges on the side facing the middle of the yard (+X in this frame)
  K.push(1.0, 0, 0, HP);
  valve(K, -1.3, y0 + 1.75, 0.45, 0.36); valve(K, 1.4, y0 + 1.75, 0.45, 0.3, C.ochre);
  steel(K, C.iron); strut(K, [0.5, y0 + 1.9, -0.4], [0.5, y0 + 2.7, 0.2], 0.06);
  gauge(K, 0.5, y0 + 2.8, 0.2, 0.22);
  paint(K, C.tealDark, 0.5); K.box(-0.4, y0 + 0.6, 0.55, 0.8, 1.0, 0.4, { b: 0.03 });
  P.sign('warn', -0.4, y0 + 0.7, 0.77, 0.45, 0.45);
  glow(K, 0x60e080, PX.flicker); K.ball(-0.15, y0 + 0.3, 0.76, 0.05, 0.05, 0.04, 6, 4); K.phase = 0;
  K.pop();
  // growth
  clump(K, -0.7, y0 + 2.25, 1.6, 0.6, 0.3, 1.0, 0.5); clump(K, 0.4, y0 + 2.05, -2.0, 0.5, 0.3, 0.8, 0.4);
  for (let i = 0; i < 4; i++) vine(K, 1.5, y0 + 3.5, -2 + i * 1.3 + K.R() * 0.5, K.rnd(1, 2.4));
  clump(K, 1.2, y0 + 3.7, 2.4, 0.6, 0.35, 0.7, 0.55);
  shrub(K, 1.2, y0, L - 0.2, 0.6); shrub(K, -1.3, y0, -L + 0.3, 0.6);
  return { h: 4.2, tops: [] };
}

export const KINDS = { turbine, coil, transformer, pipes };
export { pad as machinePad, console_ as controlDesk };

export function buildMachines(P, list) {
  const seen = {};
  return list.map(([x, z, hw, hd, kind]) => {
    const v = (seen[kind] = (seen[kind] ?? -1) + 1), y = P.floor(x, z);
    // face the middle of the yard
    const flip = (kind === 'turbine' || kind === 'pipes') && x > P.cx;
    P.K.push(x, y, z, flip ? PI : 0);
    const r = (KINDS[kind] || transformer)(P, hw, hd, v % 2);
    P.K.pop();
    return { x, z, hw, hd, kind, y, ...r };
  });
}
