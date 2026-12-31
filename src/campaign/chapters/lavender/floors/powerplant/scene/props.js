import { C, PX, PI, HP, TAU, seg, conc, paint, steel, glow, plain, bx, strut, ring, disc, alongX, quadZ, boltPts, insulator, cable, dangle, pipe, gauge, girder, drum, spool, mul, curve } from '../../../scene/plant/kit.js';
import { KINDS, indoors, machinePad, controlDesk } from '../../../scene/plant/machines.js';

// Machinery and fittings of the interior. Builders work in a frame centred on their footprint.

const W = (K, x, y, z) => K.world(x, y, z).toArray();

function screen(K, x, y, z, w, h, col = 0x60f0a0) {
  plain(K, 0x24262e); bx(K, x, y, z, w + 0.16, h + 0.16, 0.05);
  K.mat(col, 'plain', PX.screen);
  const ids = quadZ(K, x - w / 2, y - h / 2, x + w / 2, y + h / 2, z + 0.04); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => K.rawUV(ids[i], u, v));
}

/** Upright hydro generator. */
function gen(P, hw, hd, v) {
  const K = P.K, y0 = machinePad(K, hw, hd, 0.4), r = Math.min(hw, hd) * 0.82, n = seg(22, 12), body = v ? C.red : C.teal;
  steel(K, C.iron, 0.3); K.cyl(0, y0, 0, r * 1.05, r, 0.3, n, { b: 0.04 });
  paint(K, body, 0.3); K.cyl(0, y0 + 0.3, 0, r, r, 1.5, n, { b: 0.05 });
  glow(K, C.volt, PX.flow); K.us = 3; K.uo = 0;
  const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU; pts.push([Math.cos(a) * (r + 0.01), y0 + 1.05, Math.sin(a) * (r + 0.01)]); }
  K.tube(pts, 0.07, 4); K.phase = 0;
  paint(K, mul(body, 0.8), 0.4);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.rbox(Math.cos(a) * r, y0 + 1.05, Math.sin(a) * r, 0.14, 1.4, 0.16, 0, -a, 0, { b: 0 }); }
  steel(K, C.steel, 0.2); K.lathe(0, y0 + 1.8, 0, [[r, 0], [r * 0.8, 0.35], [r * 0.35, 0.55], [0, 0.6]], n);
  paint(K, C.ochre, 0.3); K.cyl(0, y0 + 2.3, 0, r * 0.32, r * 0.3, 0.8, 12);
  steel(K, C.copper, -0.8); ring(K, 0, y0 + 3.2, 0, r * 0.3, 0.1, 14, 5);
  const top = W(K, 0, y0 + 3.4, 0);
  glow(K, C.volt); K.ball(0, y0 + 3.4, 0, 0.2, 0.2, 0.2, 8, 6); K.phase = 0;
  P.glows.push({ p: top, col: C.volt, size: 1.6, k: 0.4 });
  P.sparks.push({ p: top, n: 8, r: 0.8 });
  return { h: 3.6, tops: [top] };
}

/** Smaller tesla coil. */
function spire(P, hw, hd, v) {
  const K = P.K, y0 = machinePad(K, hw, hd, 0.35), n = seg(16, 10), col = v > 1 ? C.volt : C.arc, H = v > 1 ? 5.2 : 3.6, r = Math.min(hw, hd);
  steel(K, C.iron, 0.3); K.cyl(0, y0, 0, r * 0.8, r * 0.7, 0.5, 8, { b: 0.04 });
  steel(K, C.copper, -0.8); for (let i = 0; i < 3; i++) ring(K, 0, y0 + 0.65 + i * 0.14, 0, r * 0.75 - i * 0.15, 0.06, n, 4);
  K.mat(0xc87a40, 'plain', PX.steel); K.phase = -1;
  const pr = [], turns = seg(16, 10); for (let i = 0; i <= turns * 2; i++) pr.push([i % 2 ? 0.36 : 0.32, (i / (turns * 2)) * H, i % 2 ? 1.15 : 0.7]);
  K.lathe(0, y0 + 0.5, 0, pr, n, { crease: -1 });
  glow(K, col, PX.charge, v * 0.3); for (const t of [0.3, 0.65]) K.cyl(0, y0 + 0.5 + t * H, 0, 0.39, 0.39, 0.1, n, { top: false });
  steel(K, 0xb8c0cc, -1); ring(K, 0, y0 + H + 0.8, 0, 0.85, 0.34, seg(24, 14), 8);
  K.cyl(0, y0 + H + 0.5, 0, 0.36, 0.7, 0.3, n, { b: 0 });
  glow(K, col); K.ball(0, y0 + H + 1.5, 0, 0.22, 0.22, 0.22, 8, 6); K.phase = 0;
  const top = W(K, 0, y0 + H + 0.9, 0);
  P.glows.push({ p: top, col, size: 3, k: 0.45 });
  P.sparks.push({ p: top, n: 12, r: 1.5, col });
  P.light(top[0], top[2], col, 1.1, 9, true);
  for (let i = 0; i < 2; i++) { const a = i * 3 + v; P.arcs.push({ a: top, b: W(K, Math.cos(a) * 2.6, y0 + H + 1.8, Math.sin(a) * 2.6), rate: 0.3, w: 0.05, col }); }
  return { h: H + 1, tops: [top] };
}

/** Bank of battery cells. */
function bank(P, hw, hd) {
  const K = P.K, y0 = machinePad(K, hw, hd, 0.3), tops = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const x = -hw + 0.85 + i * ((hw * 2 - 1.7) / 3), z = s * 0.65;
    paint(K, 0x3e4658, 0.2); K.cyl(x, y0, z, 0.55, 0.55, 2.2, seg(14, 8));
    for (let k = 0; k < 4; k++) { glow(K, k < 3 ? 0x70e090 : C.volt, PX.charge, i * 0.2 + k * 0.1); K.k = 0.7; K.cyl(x, y0 + 0.4 + k * 0.4, z, 0.57, 0.57, 0.16, seg(14, 8), { top: false }); }
    K.k = 1; K.phase = 0;
    const t = insulator(K, x, y0 + 2.2, z, 0.18, 0.5, 3);
    if (s > 0) tops.push(W(K, x, t, z));
  }
  steel(K, C.copper, -0.8); for (const s of [-1, 1]) bx(K, 0, y0 + 2.85, s * 0.65, hw * 2 - 1.4, 0.06, 0.14);
  P.arcs.push({ a: tops[0], b: tops[2], rate: 0.3, w: 0.05, col: 0x70e090 });
  const c = W(K, 0, 0, 0); P.light(c[0], c[2], 0x70e090, 0.9, 7, true);
  return { h: 3, tops };
}

/** Row of switchgear cabinets. */
function rack(P, hw, hd) {
  const K = P.K, n = Math.round(hw * 2), w = (hw * 2) / n;
  steel(K, C.dark, 0.2); bx(K, 0, 0.1, 0, hw * 2, 0.2, hd * 2 - 0.2);
  for (let i = 0; i < n; i++) {
    const x = -hw + (i + 0.5) * w, z = hd - 0.2;
    paint(K, K.vary(0x8a9a8c, 0.06), 0.3); K.box(x, 1.4, 0, w - 0.05, 2.4, hd * 2 - 0.4, { b: 0.04, ao: 0.2 });
    paint(K, 0x7a8a7e, 0.3); bx(K, x, 1.4, z + 0.01, w - 0.2, 2.2, 0.03);
    gauge(K, x, 2.1, z + 0.03, 0.18);
    for (let k = 0; k < 3; k++) { glow(K, [0xff6040, 0x60e080, 0xffc040][(i + k) % 3], k ? PX.glow : PX.flicker); K.k = 0.6; bx(K, x - 0.22 + k * 0.22, 1.7, z + 0.04, 0.1, 0.1, 0.04); }
    K.k = 1; K.phase = 0;
    if (i % 2) P.sign('warn', x, 1.1, z + 0.04, 0.4, 0.4);
    else { steel(K, C.iron); strut(K, [x, 1.0, z], [x, 1.3, z + 0.25], 0.05); plain(K, C.red, PX.gloss); K.ball(x, 1.3, z + 0.26, 0.08, 0.08, 0.08, 6, 4); }
  }
  steel(K, C.iron, 0.3); bx(K, 0, 3.1, -0.3, hw * 2, 0.1, 0.6);
  for (let i = 0; i < 3; i++) cable(K, [-hw + 0.4 + i * 1.3, 2.6, -0.3], [-hw + 0.8 + i * 1.3, 3.1, -0.3], 0, 0.06);
  return { h: 3, tops: [] };
}

/** Island of control desks. */
function desk(P, hw, hd) {
  const K = P.K;
  steel(K, C.dark); bx(K, 0, 0.05, 0, hw * 2, 0.1, hd * 2);
  for (const s of [-1, 1]) { K.push(s * 1.5, 0, 0.2, 0, 0, 0, [0.95, 0.85, 1]); controlDesk(P, 0, 0.2, 0); K.pop(); }
  paint(K, 0x6a847e, 0.2); K.box(0, 0.9, -0.6, hw * 2 - 0.2, 1.8, 0.6, { b: 0.04 });
  return { h: 2, tops: [] };
}

const ALL = { ...KINDS, gen, spire, bank, rack, desk };

export function buildMachines(P, list) {
  let g = 0;
  return indoors(() => list.map(([x, z, hw, hd, kind, v, turns]) => {
    const odd = turns % 2, lw = odd ? hd : hw, ld = odd ? hw : hd;
    P.alias = kind === 'turbine' ? { g1: 'g' + ++g, g2: 'g' + g } : null;
    const r = P.prop(x, z, Math.min(hw, hd) + 0.5, (K) => { K.push(x, 0, z, turns * HP); const o = ALL[kind](P, lw, ld, v); K.pop(); return o; });
    P.alias = null;
    if (kind === 'turbine') P.light(x, z + 3, C.volt, 0.6, 6, true);
    return { x, z, hw, hd, kind, ...r };
  }));
}

// ---------------- fittings ----------------

/** Cable trench in the floor carrying current along pts. */
export function trench(P, pts, w = 0.8, col = C.volt) {
  const K = P.F; let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx_, bz] = pts[i + 1], l = Math.hypot(bx_ - ax, bz - az), ux = (bx_ - ax) / l, uz = (bz - az) / l;
    const strip = (o0, o1, lift, ext) => {
      const q = (t, o) => [ax + ux * t - uz * o, lift, az + uz * t + ux * o], t0 = -ext, t1 = l + ext;
      const ids = K.face([q(t0, o0), q(t1, o0), q(t1, o1), q(t0, o1)], [0, 1, 0]);
      [t0, t1, t1, t0].forEach((t, k) => K.rawUV(ids[k], acc + t, 0));
    };
    K.mat(0x6a6e78, 'plain', PX.grate); K.phase = 0; strip(-w / 2, w / 2, 0.02 + (i % 2) * 0.004, w / 2);
    glow(K, col, PX.flow, 0.2); strip(-0.07, 0.07, 0.04, 0.07);
    K.phase = 0; acc += l;
  }
}

/** Loose cables snaking over the floor. */
export function loose(P, pts, n = 3) {
  const K = P.F;
  for (let i = 0; i < n; i++) {
    const line = pts.map(([x, z], j) => [x + (i - 1) * 0.25 + (j % 2 ? 0.3 : -0.3) * K.R(), 0.07, z + (i - 1) * 0.25 + K.rnd(-0.3, 0.3)]);
    if (i === 1) { glow(K, C.arc, PX.flow); K.us = 1; K.uo = 0; } else plain(K, i ? 0x6a2e2a : C.dark, PX.gloss);
    K.tube(curve(line, pts.length * 5), 0.07, 5); K.phase = 0;
  }
}

/** Frame on a wall: (x, z) on the wall line, ry facing into the room. */
function onWall(P, x, z, ry, fn) {
  P.wall(x - Math.sin(ry) * 0.5, z - Math.cos(ry) * 0.5, (K) => { K.push(x, 0, z, ry); fn(K); K.phase = 0; K.pop(); });
}

export function wallSign(P, key, x, z, ry, y = 3.6, w = 3.2) {
  onWall(P, x, z, ry, (K) => { steel(K, C.iron, -0.6); K.box(0, y, 0.2, w + 0.2, w / 4 + 0.16, 0.4, { b: 0.03 }); P.sign(key, 0, y, 0.42, w, w / 4); });
}

/** The way out, seen from inside: daylight through the half-raised shutter. */
export function exitDoor(P, x, z) {
  onWall(P, x, z, PI, (K) => {
    plain(K, mul(0xffe8c0, 0.75), PX.glow); quadZ(K, -2.6, 0, 2.6, 3.2, 0.04, [1, 1, 0.8, 0.8]);
    plain(K, mul(0x8ac0f0, 0.7), PX.glow); quadZ(K, -2.6, 1.4, 2.6, 3.2, 0.05);
    K.mat(0x6a7c84, 'plain', PX.sheet); K.phase = 0.5; bx(K, 0, 3.8, 0.15, 5.4, 1.3, 0.2);
    K.mat(C.ochre, 'plain', PX.hazard); bx(K, 0, 3.15, 0.2, 5.4, 0.25, 0.25);
    for (const s of [-1, 1]) { steel(K, C.iron, 0.3); K.box(s * 2.85, 2.3, 0.2, 0.5, 4.6, 0.4, { b: 0.04 }); }
  });
  onWall(P, x, z, PI, (K) => { steel(K, C.iron); bx(K, 0, 4.6, 0.35, 2.2, 0.7, 0.2); P.sign('exit', 0, 4.6, 0.47, 2, 0.6); });
  P.light(x, z - 1.5, 0xfff0d0, 1.6, 10);
  const K = P.F; K.mat(C.ochre, 'plain', PX.hazard); K.phase = 0.3;
  K.face([[x - 2.6, 0.02, z - 0.1], [x + 2.6, 0.02, z - 0.1], [x + 2.6, 0.02, z - 0.6], [x - 2.6, 0.02, z - 0.6]], [0, 1, 0]); K.phase = 0;
}

/** Service lift doors in a wall. */
export function liftDoor(P, x, z, ry, live) {
  const col = live ? 0x60e890 : 0xff6040;
  onWall(P, x, z, ry, (K) => {
    steel(K, C.iron, -0.6); K.box(0, 1.8, 0.15, 3.8, 3.6, 0.3, { b: 0.04 });
    for (const s of [-1, 1]) { steel(K, 0xa8b0bc, -0.8); K.box(s * 0.72, 1.5, 0.32, 1.4, 3, 0.08, { b: 0.02 }); K.mat(C.ochre, 'plain', PX.hazard); K.phase = 0.2; bx(K, s * 0.72, 0.4, 0.37, 1.3, 0.3, 0.02); }
    plain(K, col, PX.glow); bx(K, 0, 3.25, 0.34, 2.8, 0.14, 0.06);
    for (const s of [-1, 1]) bx(K, s * 1.65, 1.6, 0.34, 0.1, 3, 0.06);
    steel(K, C.iron, -0.6); bx(K, 0, 4.15, 0.15, 3.2, 0.95, 0.3); P.sign('lift', 0, 4.15, 0.32, 3, 0.75);
    steel(K, C.dark); bx(K, 2.4, 1.4, 0.1, 0.5, 0.8, 0.2); plain(K, col, PX.glow); disc(K, 2.4, 1.5, 0.2, 0.13, 0.06, 10);
    P.glows.push({ p: W(K, 0, 3.2, 0.8), col, size: 2.4, k: live ? 0.5 : 0.25, steady: true });
    const p = W(K, 0, 0, 2); P.light(p[0], p[2], col, live ? 0.7 : 0.4, 7);
  });
  const K = P.F; K.push(x, 0, z, ry);
  K.mat(0x70767e, 'plain', PX.grate); K.face([[-1.6, 0.02, 0.3], [1.6, 0.02, 0.3], [1.6, 0.02, 2.6], [-1.6, 0.02, 2.6]], [0, 1, 0]);
  K.mat(C.ochre, 'plain', PX.hazard); K.face([[-1.8, 0.03, 2.6], [1.8, 0.03, 2.6], [1.8, 0.03, 2.9], [-1.8, 0.03, 2.9]], [0, 1, 0]);
  K.phase = 0; K.pop();
}

/** Benches of the staff locker room. */
export function benches(P, x, z) {
  const K = P.K;
  for (const s of [-1, 1]) {
    K.mat(C.wood, 'planks'); K.box(x + s * 3.6, 0.5, z, 0.7, 0.1, 2.6, { b: 0.02 });
    steel(K, C.iron); for (const o of [-1, 1]) bx(K, x + s * 3.6, 0.25, z + o, 0.6, 0.5, 0.1);
    P.A.rect(x + s * 3.6, z, 0.35, 1.3);
  }
}

export function board(P, x, z, ry) {
  onWall(P, x, z, ry, (K) => {
    K.mat(C.woodDark, 'wood'); K.box(0, 2, 0.08, 2.8, 1.9, 0.14, { b: 0.03 });
    P.sign('notice', 0, 2, 0.17, 2.6, 1.65);
    plain(K, 0xffe0a0, PX.glow); bx(K, 0, 3.15, 0.3, 1.6, 0.08, 0.1);
  });
}

/** Wall of monitors in the control room. */
export function monitors(P, x, z, ry, w) {
  onWall(P, x, z, ry, (K) => {
    steel(K, C.dark, 0.1); K.box(0, 2.6, 0.15, w, 2.8, 0.3, { b: 0.05 });
    const n = Math.floor(w / 1.8);
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) screen(K, -w / 2 + (i + 0.5) * (w / n), 2 + j * 1.25, 0.32, w / n - 0.35, 0.95, [0x60f0a0, 0x60c0ff, 0xffc040][(i + j) % 3]);
    const p = W(K, 0, 0, 2); P.light(p[0], p[2], 0x60e0c0, 1, 8);
  });
}

/** Lockers against a wall. */
export function lockers(P, x, z, ry, n) {
  onWall(P, x, z, ry, (K) => {
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 0.7;
      paint(K, K.vary(C.blue, 0.1), 0.5); K.box(o, 1.05, 0.3, 0.66, 2.1, 0.55, { b: 0.03 });
      steel(K, C.dark); for (let k = 0; k < 3; k++) bx(K, o, 1.7 + k * 0.1, 0.58, 0.4, 0.04, 0.02);
      steel(K, C.steel); bx(K, o + 0.2, 1.1, 0.6, 0.05, 0.2, 0.05);
    }
  });
  const side = Math.abs(Math.sin(ry)) > 0.5, cx = x + Math.sin(ry) * 0.3, cz = z + Math.cos(ry) * 0.3;
  P.A.rect(cx, cz, side ? 0.3 : n * 0.35, side ? n * 0.35 : 0.3);
}

/** The great collector behind Zapdos: a ring of copper windings on the back wall. */
export function collector(P, x, z) {
  P.prop(x, z - 1, 4, (K) => {
    K.push(x, 0, z);
    conc(K, 0x6e7280); K.phase = 1; K.box(0, 5.5, -0.6, 16, 11, 1.2, { b: 0.1 });
    for (const s of [-1, 1]) { girder(K, [s * 8, 0, 0.2], [s * 8, 11.5, 0.2], 0.7); girder(K, [s * 8, 11, 0.2], [s * 4, 13, 0.2], 0.5); }
    girder(K, [-8.4, 11, 0.2], [8.4, 11, 0.2], 0.6);
    const cy = 6;
    steel(K, C.dark, 0); disc(K, 0, cy, 0, 4.4, 0.3, 32);
    steel(K, C.copper, -0.9); K.torus(0, cy, 0.5, 4.2, 0.45, seg(40, 24), 8); K.torus(0, cy, 0.6, 3, 0.25, seg(32, 20), 6);
    glow(K, C.volt, PX.charge, 0.2); K.torus(0, cy, 0.55, 3.6, 0.1, seg(40, 24), 4);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; steel(K, i % 2 ? C.copper : C.steel, -0.6); strut(K, [Math.cos(a) * 1.6, cy + Math.sin(a) * 1.6, 0.5], [Math.cos(a) * 4.2, cy + Math.sin(a) * 4.2, 0.5], 0.22); }
    steel(K, C.iron); disc(K, 0, cy, 0.4, 1.8, 0.4, 24);
    glow(K, C.volt, PX.charge, 0.5); K.extrude(boltPts(3, 0, cy), 0.8, 1.05, { b: 0.05 }); K.phase = 0;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) pipe(K, [[s * (5.4 + i * 0.8), 0, 0.4], [s * (5.4 + i * 0.8), 8 - i, 0.4], [s * 4, 8 - i + 1.5, 0.4]], 0.22, [C.copper, C.teal, C.ochre][i], { flange: false, n: 8 });
    const c = W(K, 0, cy, 1.4);
    P.glows.push({ p: c, col: C.volt, size: 7, k: 0.45 });
    for (const m of P.masts) P.arcs.push({ a: W(K, (m.top[0] - x) * 0.5, cy - 2.5, 0.8), b: m.top, rate: 0.25, w: 0.08, col: C.volt });
    K.pop();
  });
}

/** Overhead cable run between two points. */
export function span(P, a, b, n = 2, col = C.volt) {
  P.over((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, 2, (K) => {
    for (let i = 0; i < n; i++) cable(K, [a[0] + i * 0.3, a[1], a[2] + i * 0.2], [b[0] + i * 0.3, b[1], b[2] + i * 0.2], 0.8 + i * 0.3, 0.06, i ? C.dark : col, i ? 0 : PX.flow);
  });
}

/** Heavy frame around the mouth of the vault passage. */
export function vaultFrame(P, x, z, w) {
  onWall(P, x, z, 0, (K) => {
    for (const s of [-1, 1]) { steel(K, C.iron, 0.4); K.box(s * (w / 2 + 0.35), 2.4, 0.2, 0.7, 4.8, 0.5, { b: 0.05 }); K.mat(C.ochre, 'plain', PX.hazard); bx(K, s * (w / 2 + 0.35), 1.5, 0.46, 0.5, 2.6, 0.03); }
    steel(K, C.iron, 0.4); K.box(0, 4.4, 0.2, w + 1.4, 1.1, 0.5, { b: 0.05 });
    P.sign('vault', 0, 4.4, 0.47, 3.4, 0.85);
  });
}

/** Nest of warm cables where the Raichu sleeps. */
export function nest(P, x, z) {
  const K = P.F;
  for (let i = 0; i < 7; i++) {
    const r = 1.1 + i * 0.16, a0 = i * 1.3, pts = [];
    for (let k = 0; k <= 16; k++) { const a = a0 + (k / 16) * 5; pts.push([x + Math.cos(a) * r, 0.1 + (i % 3) * 0.1, z + Math.sin(a) * r]); }
    if (i % 3 === 1) { glow(K, 0xffa040, PX.flow); K.us = 1; } else plain(K, i % 2 ? C.dark : 0x7a3a2a, PX.gloss);
    K.tube(pts, 0.11, 5); K.phase = 0;
  }
  P.light(x, z, 0xffa040, 1.2, 8, true);
  P.sparks.push({ p: [x, 0.3, z], n: 14, r: 1.8 });
}

export function clutter(P, x, z, kind) {
  const K = P.K; K.push(x, 0, z, K.R() * TAU);
  if (kind === 0) { drum(K, 0, 0, 0, C.blue); drum(K, 0.7, 0, 0.2, C.red); drum(K, 0.2, 0, 0.7, C.ochre); }
  else if (kind === 1) spool(K, 0, 0, 0, 0.9);
  else if (kind === 2) { spool(K, 0, 0, 0, 0.85, 0, true); spool(K, 0.1, 0.85, 0, 0.55, 0, true); }
  else for (let i = 0; i < 3; i++) { paint(K, C.teal, 0.8); alongX(K, -1, 0.3 + (i === 2 ? 0.5 : 0), i === 2 ? 0 : i * 0.62 - 0.31, [[0.24, 2], [0.24, 0], [0.3, 0], [0.3, 2], [0.24, 2]], 10); }
  K.pop();
  P.A.circ(x, z, 0.9);
}

export function hangers(P, x, z, len = 1.6) {
  P.over(x, z, 1, (K) => { const e = dangle(K, [x, 5, z], len, 0.4, 0.3, 0.05); P.sparks.push({ p: e, n: 6, r: 0.4, rise: -1.5 }); });
}

/** Dim machinery filling the solid ground between rooms, so the plant reads as one building. */
export function filler(P, G, rooms) {
  const K = P.K, { x0, z0, w, d } = G.box, used = [];
  const clear = (x, z, r) => { for (let a = -r; a <= r; a += 1.5) for (let b = -r; b <= r; b += 1.5) if (G.at(x + a, z + b)) return false; return true; };
  for (let i = 0; i < 900 && used.length < 60; i++) {
    const x = K.rnd(x0 + 6, x0 + w - 6), z = K.rnd(z0 + 6, z0 + d - 6);
    if (!clear(x, z, 4.5) || used.some(([a, b]) => Math.hypot(a - x, b - z) < 6.5)) continue;
    if (rooms.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) continue;
    used.push([x, z]);
    const k = used.length % 4, H = 4.2;
    P.wall(x, z, () => {
      K.k = 0.45;
      if (k === 0) { paint(K, 0x5a6a70, -0.6); K.k = 0.45; K.lathe(x, 0, z, [[2.2, 0], [2.2, H], [1.6, H + 0.6], [0, H + 0.8]], 14); steel(K, C.iron, -0.6); K.k = 0.45; K.cyl(x, H - 1, z, 2.28, 2.28, 0.2, 14, { top: false }); }
      else if (k === 1) { conc(K, 0x6a6e78); K.phase = 1; K.k = 0.45; bx(K, x, H / 2, z, 4, H, 4); K.mat(0x70767e, 'plain', PX.grate); K.k = 0.45; bx(K, x, H + 0.05, z, 3, 0.1, 3); }
      else if (k === 2) { for (let j = -1; j <= 1; j++) { paint(K, [C.teal, C.red, C.ochre][j + 1], -0.6); K.k = 0.4; K.tube([[x - 3, H - 0.6, z + j], [x + 3, H - 0.6, z + j]], 0.35, 8, { cap: true }); } steel(K, C.iron, -0.6); K.k = 0.45; for (const o of [-2, 2]) bx(K, x + o, (H - 0.9) / 2, z, 0.3, H - 0.9, 3); }
      else { paint(K, 0x6a746c, -0.6); K.k = 0.45; bx(K, x, 1.8, z, 3, 3.6, 3); for (const o of [-0.8, 0, 0.8]) { plain(K, C.ceramic2); K.k = 0.45; K.cyl(x + o, 3.6, z, 0.2, 0.12, 1.2, 6, { b: 0 }); } }
      K.k = 1; K.phase = 0;
    });
  }
}
