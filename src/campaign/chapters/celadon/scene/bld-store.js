import { showcase, FX, CFX, c, HP, TAU, LOW, COL, ASHLAR, BLOOMS, RAINBOW, hole, glass, wall, archPts, brass, iron, enamel, stoneM, quadXY, block, arc, moulding, spandrel, archPath, footing, rustic, courses, pilaster, course, entablature, pediment, win, entry, stoop, balcony, finial, stoneUrn, sconce, ivyPatch, topiaryPot, trough, treelet, mansard, lucarne, plaque, clock } from './bld-kit.js';

// Celadon Department Store: a Beaux-Arts emporium crowned by a clock tower and a glazed dome.

const JADE = 0x2c7c6a, ROOF = 0x3f9c84, ROOF2 = 0x6cc0a2, AWN = 0x2f8f78;

function potion(K, x, y, z, col, s = 1) {
  K.mat(col, 'plain', FX.gloss); K.lathe(x, y, z, [[0.08 * s, 0], [0.1 * s, 0.2 * s], [0.05 * s, 0.28 * s]], 7);
  K.mat(0xf8f8f8); K.cyl(x, y + 0.27 * s, z, 0.045 * s, 0.045 * s, 0.1 * s, 6);
}
function plinthBox(K, x, y, z, w, h, col = COL.ivory) {
  enamel(K, col); K.box(x, y + h / 2, z, w, h, 0.42, { b: 0.02, skip: 'zy' });
  brass(K); quadXY(K, x - w / 2, y + h - 0.06, x + w / 2, y + h - 0.02, z + 0.215);
}
function gift(K, x, y, z, s, col, rib = COL.gold) {
  enamel(K, col); K.box(x, y + s / 2, z, s, s, s * 0.8, { b: 0.02 });
  enamel(K, rib); K.box(x, y + s / 2, z, s * 0.18, s + 0.02, s * 0.82, { b: 0 }); K.box(x, y + s / 2, z, s + 0.02, s + 0.02, s * 0.16, { b: 0 });
  for (const k of [-1, 1]) K.ball(x + k * s * 0.16, y + s + 0.04, z, s * 0.18, s * 0.12, s * 0.08, 6, 4);
}
function mannequin(K, x, y, z, col) {
  brass(K); K.cyl(x, y, z, 0.18, 0.16, 0.04, 10); K.cyl(x, y, z, 0.02, 0.02, 0.5, 5);
  K.mat(col, 'cloth'); K.lathe(x, y + 0.35, z, [[0.36, 0, 0.85], [0.26, 0.35], [0.13, 0.75], [0.17, 1.0], [0.15, 1.15], [0.05, 1.22]], 12, { crease: 0.3 });
  brass(K); K.cyl(x, y + 1.07, z, 0.145, 0.145, 0.07, 12, { top: false });
  K.mat(0xf4e4d0); K.cyl(x, y + 1.55, z, 0.05, 0.05, 0.1, 6); K.ball(x, y + 1.76, z, 0.11, 0.14, 0.11, 10, 7);
  K.mat(0xf0d8a0, 'cloth'); K.lathe(x, y + 1.86, z, [[0.28, 0], [0.12, 0.04], [0.11, 0.16], [0, 0.17]], 12);
}

/** Window displays, one per department. */
function display(K, h, z, kind) {
  const y = h.y0, zz = z + 0.4, x = h.x;
  // swagged pelmet
  K.mat(kind % 2 ? 0xe88a9a : 0x5ab89a, 'cloth');
  for (let i = 0; i < 3; i++) { const a = h.x0 + (h.w * i) / 3, w = h.w / 3; K.grid(6, 1, (u, v) => [a + u * w, h.y1 - 0.55 - v * (0.08 + 0.25 * Math.sin(u * Math.PI)), -0.14, 1 - v * 0.2]); }
  enamel(K, 0xe8dcc4); K.box(x, y + 0.05, zz, h.w, 0.1, 0.7, { b: 0 });
  const b = y + 0.1;
  if (kind === 0) { // Poké Ball pyramid
    plinthBox(K, x, b, zz, 1.5, 0.4); plinthBox(K, x, b + 0.4, zz, 1.0, 0.35, COL.mint); plinthBox(K, x, b + 0.75, zz, 0.55, 0.3);
    c.pokeBall(K, x, b + 1.4, zz, 0.34, { seg: 18 });
    for (const s of [-1, 1]) {
      c.pokeBall(K, x + s * 0.62, b + 0.53, zz + 0.05, 0.13, { top: 0x3a70e0 });
      c.pokeBall(K, x + s * 0.38, b + 0.86, zz + 0.08, 0.11, { top: 0x3a3a48 });
      plinthBox(K, x + s * 1.25, b, zz, 0.6, 0.7, COL.mint);
      for (let i = 0; i < 3; i++) potion(K, x + s * 1.25 + (i - 1) * 0.18, b + 0.7, zz, [0xa060d8, 0xf0a030, 0xf06080][i], 1.1);
    }
  } else if (kind === 1) { // evolution stones
    [0xff6a30, 0x3aa0ff, 0x50c860, 0xffd030, 0x8a80c0].forEach((col, i) => {
      const px = x + (i - 2) * 0.62, ph = 1.1 - Math.abs(i - 2) * 0.3;
      plinthBox(K, px, b, zz, 0.45, ph, i % 2 ? COL.mint : COL.ivory);
      K.push(px, b + ph + 0.3, zz, 0.3 * (i - 2)); c.gem(K, c.polyPts(0.2, 6, HP), 0.14, col, CFX.dome); K.pop();
    });
  } else if (kind === 2) { // fashion
    mannequin(K, x - 0.9, b, zz, 0xe86a8a); mannequin(K, x + 0.1, b, zz - 0.1, 0x4a9ad8); mannequin(K, x + 1.05, b, zz, 0xf0b040);
  } else if (kind === 3) { // gifts and TMs
    gift(K, x - 1.0, b, zz, 0.6, 0xe85a6a); gift(K, x - 1.0, b + 0.6, zz, 0.4, 0x5ab0e8, 0xffffff); gift(K, x - 0.35, b, zz + 0.1, 0.45, 0xf0c040, 0xe85a6a);
    gift(K, x + 1.1, b, zz, 0.55, 0x9a70d8); gift(K, x + 0.55, b, zz + 0.1, 0.35, 0x50b890, 0xffffff);
    RAINBOW.forEach((col, i) => { const a = (i / 6) * Math.PI; K.mat(col, 'plain', FX.gloss); c.disc(K, x + 0.2 + Math.cos(a) * 0.8, b + 1.0 + Math.sin(a) * 0.6, zz - 0.1, 0.2, 0.03, 14, 0); K.mat(0xf8f8f8); c.disc(K, x + 0.2 + Math.cos(a) * 0.8, b + 1.0 + Math.sin(a) * 0.6, zz - 0.07, 0.07, 0.01, 8, 0); });
  } else { // drinks
    for (let r = 0; r < 3; r++) {
      const w = h.w - 0.6 - r * 0.8, yy = b + r * 0.55, n = Math.floor(w / 0.3);
      plinthBox(K, x, yy, zz, w, 0.12, COL.mint);
      for (let i = 0; i < n; i++) potion(K, x - w / 2 + ((i + 0.5) / n) * w, yy + 0.12, zz, [0x60b8f0, 0xf080a0, 0xf0d040, 0x70c880][(i + r) % 4], 1.15);
    }
  }
}

function shopfront(C, h, kind) {
  const { K } = C;
  showcase(K, h, { frame: JADE, bg: 0xffe6c0, side: 0xe8d4b4, d: 0.8, transom: 0.55, t: 0.16 }, (q, z) => display(K, q, z, kind));
  brass(K); for (let i = 1; i < 6; i++) block(K, h.x0 + (h.w * i) / 6, h.y1 - 0.27, 0.04, 0.55, 0.04, -0.08);
  enamel(K, JADE); block(K, h.x, h.y0 / 2 + 0.1, h.w + 0.2, h.y0 - 0.4, 0.08);
  brass(K); for (const s of [-1, 1]) { const px = h.x + s * h.w * 0.24, pw = h.w * 0.2; moulding(K, [[px + pw, 0.42], [px + pw, h.y0 - 0.24], [px - pw, h.y0 - 0.24], [px - pw, 0.42], [px + pw, 0.42]], 0.03, 0.02, 0.08); }
  c.awning(C, h.x, h.w + 0.3, h.y1 + 0.75, 1.25, 0.75, AWN, 0xfff4e0, { arm: COL.brass, bow: 0.08 });
}

/** Glazed iron marquise over the entrance. */
function marquise(C, w, y, d) {
  const { K } = C, n = 9, up = 0.55, P = (i, e = 1) => { const a = (i / n) * Math.PI; return [Math.cos(a) * w * e, Math.sin(a) * d * e]; };
  for (let i = 0; i < n; i++) {
    const [ax, az] = P(i), [bx, bz] = P(i + 1);
    K.mat(i % 2 ? 0x3f9c84 : 0xf0d890, 'plain', CFX.enamel);
    for (const f of [1, -1]) K.face([[0, y + up, 0], [ax, y, az], [bx, y, bz]], [(ax + bx) * 0.2 * f, f, (az + bz) * 0.3 * f]);
    iron(K); K.tube([[0, y + up + 0.02, 0], [ax, y + 0.02, az]], 0.04, 4);
    // scalloped valance
    enamel(K, JADE);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    for (const f of [1, -1]) K.face([[ax, y, az], [bx, y, bz], [bx, y - 0.25, bz], [mx, y - 0.42, mz], [ax, y - 0.25, az]], [mx * f, 0, mz * f]);
    brass(K); K.ball(ax, y - 0.3, az, 0.06, 0.08, 0.06, 6, 4);
    if (i % 2) { K.mat(0xffd890, 'plain', CFX.lamp); K.ball(mx * 0.7, y + 0.05, mz * 0.7, 0.12, 0.12, 0.12, 8, 5); }
  }
  brass(K); K.tube(Array.from({ length: n + 1 }, (_, i) => { const [a, b] = P(i); return [a, y, b]; }), 0.07, 6);
  for (const s of [-1, 1]) { const [bx, bz] = P(s > 0 ? 1 : n - 1); iron(K); K.tube([[bx, y - 1.1, 0], [bx, y - 0.5, bz * 0.3], [bx, y - 0.12, bz * 0.7], [bx, y, bz]], 0.04, 5); }
}

export function store(C, b) {
  const { K } = C, E = b.d / 2, hw = b.w / 2 - 0.4, hd = E - 0.8;
  const G0 = 5.4, F1 = 7.6, FH = 3.7, NF = 3, H = F1 + FH * NF;
  footing(K, hw, hd, 0.3, 2.2, { row: 0.3 });

  const bays = (w, front) => {
    if (front) return [-10.2, -5.9, 5.9, 10.2];
    const n = Math.round((w * 2) / 4.2); return Array.from({ length: n }, (_, i) => -w + ((i + 0.5) * w * 2) / n);
  };

  c.allSides(K, hw, hd, (w, i) => {
    const front = i === 0, lite = i === 2, xs = bays(w, front), bw = front ? 4.3 : (w * 2) / xs.length;
    // ground floor
    if (front) {
      const D = hole(0, 2.15, 3.6, 4.1), ws = xs.map((x) => hole(x, 2.45, 3.3, 3.1));
      rustic(K, -w, w, 0, G0, [D, ...ws], ASHLAR[1]);
      entry(K, D, { col: JADE, bar: COL.brass, rise: 1.0, d: 0.4, fw: 0.3, key: false, pull: true, wall: ASHLAR[1] });
      ws.forEach((h, k) => shopfront(C, h, k));
      for (const s of [-1, 1]) { sconce(K, s * 2.55, 2.5, 1.3); sconce(K, s * 8.05, 2.8, 1.1); }
    } else {
      const ws = xs.map((x) => hole(x, 2.6, bw - 1.5, 2.8));
      const D = i === 2 ? hole(xs[2], 1.7, 2.6, 3.2) : null;
      const holes = ws.map((h, k) => (D && k === 2 ? D : h));
      if (lite) courses(K, -w, w, 0, G0, holes, ASHLAR[1], 0.55); else rustic(K, -w, w, 0, G0, holes, ASHLAR[1], 0.7);
      holes.forEach((h, k) => {
        if (h === D) { entry(K, h, { col: JADE, rise: 0.5, glazed: false, wall: ASHLAR[1] }); plaque(C, 'DELIVERIES', h.x, 4.4, 0.05, 3.2, 0.6, { px: 64 }); return; }
        const near = (i === 1 && k === 0) || (i === 3 && k === xs.length - 1);
        if (near) shopfront(C, hole(h.x, h.y, h.w, h.h), 4);
        else {
          win(K, h, { arch: 0.7, frame: JADE, wall: ASHLAR[1], cols: 3, lit: (k + i) % 3 === 0, lite, key: COL.brass, fan: true });
          if (!lite) c.awning(C, h.x, h.w + 0.3, h.y1 + 0.7, 0.9, 0.6, AWN, 0xfff4e0, { arm: COL.brass });
        }
      });
    }
    // sign frieze
    enamel(K, JADE); block(K, 0, (G0 + F1) / 2, w * 2, F1 - G0 - 0.3, 0.12);
    brass(K); for (const yy of [G0 + 0.3, F1 - 0.3]) quadXY(K, -w, yy - 0.03, w, yy + 0.03, 0.13);
    if (front) {
      plaque(C, 'DEPARTMENT STORE', 0, (G0 + F1) / 2 + 0.05, 0.12, 15.6, 1.5, { bg: '#1d5e50', fg: '#ffd878', edge: null, size: 0.95, track: 0.1, f: 0.1, px: 128 });
      for (const s of [-1, 1]) { c.ballBadge(K, s * 9.6, (G0 + F1) / 2, 0.12, 0.55, { rim: COL.brass, d: 0.1 }); brass(K); for (const q of [8.4, 10.9, 11.7]) { const yy = (G0 + F1) / 2, x = s * q; K.face([[x - 0.22, yy, 0.14], [x, yy - 0.3, 0.14], [x + 0.22, yy, 0.14], [x, yy + 0.3, 0.14]], [0, 0, 1]); } }
    } else if (!lite) plaque(C, 'CELADON', 0, (G0 + F1) / 2, 0.12, 8, 1.3, { bg: '#1d5e50', fg: '#ffd878', edge: null, size: 0.9, track: 0.2, f: 0.08, px: 96 });

    // upper floors
    for (let f = 0; f < NF; f++) {
      const y = F1 + f * FH, top = f === NF - 1, holes = [];
      for (const x of xs) {
        if (top) holes.push(hole(x, y + 1.8, 2.3, 2.4));
        else for (const s of [-1, 1]) holes.push(hole(x + s * 0.78, y + 1.95, 1.2, 2.55));
      }
      const mid = front ? hole(0, y + FH / 2, 4.6, FH) : null;
      courses(K, -w, w, y, y + FH, mid ? [...holes, mid] : holes, COL.cream, 0.7);
      holes.forEach((h, k) => {
        const lit = (k * 7 + f * 3 + i) % 5 === 0;
        win(K, h, {
          arch: top ? 0.9 : f === 0 ? 0.6 : 0, frame: JADE, cols: top ? 3 : 2, rows: 3, lit, lite: !front, fan: top,
          head: f === 1 && front ? 'cap' : undefined, key: front ? COL.brass : undefined, curtain: front && (k + f) % 2 ? 0xf6e2c8 : null,
          rail: front && top ? true : null, apron: !front && !lite,
          flowers: front && f === 1 ? (k % 4 < 2 ? BLOOMS.rose : BLOOMS.gold) : null,
        });
      });
      if (front && f === 0) for (const x of xs) balcony(K, x, y + 0.55, 3.5, 0.75, { flowers: BLOOMS.coral });
      if (front && top) for (const x of xs) c.awning(C, x, 2.6, y + 3.3, 0.7, 0.6, AWN, 0xfff4e0, { arm: COL.brass });
    }
    // giant-order pilasters
    const px = front ? [-w + 0.3, -8.05, 8.05, w - 0.3] : Array.from({ length: xs.length + 1 }, (_, k) => Math.max(-w + 0.3, Math.min(w - 0.3, -w + k * bw)));
    for (const x of px) pilaster(K, x, F1 + 0.2, H, 0.6, COL.ivory, 0.2, { lite: !front, flute: true, cap: COL.brass });
    if (!front) for (const x of px) pilaster(K, x, 0.3, G0, 0.7, COL.stone, 0.16, { lite: true });
    if (i === 1 || i === 3) ivyPatch(K, i === 1 ? w - 0.9 : -w + 0.9, 0.2, 9, 0.9, { z: 0.22, skip: (x) => Math.abs(x) > w });
  });
  course(K, hw, hd, G0 - 0.05, COL.ivory, 0.3, 0.25);
  course(K, hw, hd, F1 - 0.15, COL.ivory, 0.35, 0.35);
  course(K, hw, hd, F1 + FH * (NF - 1) - 0.1, COL.ivory, 0.2, 0.25);
  const R0 = entablature(K, hw, hd, H, { s: 1.2, frieze: JADE, dots: COL.gold, step: 0.9 });

  // central glazed atrium bay
  K.push(0, 0, hd);
  const A0 = F1 + 0.4, A1 = H - 0.2, aw = 4.4, ar = 2.2;
  stoneM(K, COL.cream);
  for (const s of [-1, 1]) quadXY(K, s < 0 ? -2.4 : aw / 2, F1, s < 0 ? -aw / 2 : 2.4, H, 0);
  quadXY(K, -2.4, F1, 2.4, A0, 0); quadXY(K, -2.4, A1, 2.4, H, 0);
  spandrel(K, 0, A1 - ar, aw / 2, ar, A1, 0.4, 8);
  for (const s of [-1, 1]) K.face([[s * aw / 2, A0, 0], [s * aw / 2, A0, -0.4], [s * aw / 2, A1 - ar, -0.4], [s * aw / 2, A1 - ar, 0]], [-s, 0, 0], 0.8);
  K.face([[-aw / 2, A0, 0], [aw / 2, A0, 0], [aw / 2, A0, -0.4], [-aw / 2, A0, -0.4]], [0, 1, 0]);
  for (let f = 0; f < NF; f++) {
    const ya = f ? F1 + f * FH : A0, yb = f === NF - 1 ? A1 - ar : F1 + (f + 1) * FH;
    // a glimpse of each sales floor: gallery, balustrade and hanging lamps
    c.backdrop(K, hole(0, (ya + yb) / 2, aw, yb - ya), -0.4, [0xf0c890, 0xe8c0a0, 0xd8d0b0][f % 3]);
    K.mat(0x9a6a48, 'plain', CFX.room); c.backdrop(K, hole(0, ya + 0.25, aw, 0.5), -0.38, 0x8a5a40);
    for (let k = 0; k < 3; k++) {
      const lx = (k - 1) * 1.4, ly = yb - 0.9 - (k % 2) * 0.4;
      K.mat(0x6a4a30); quadXY(K, lx - 0.015, ly, lx + 0.015, yb, -0.37);
      K.mat(0xffe0a0, 'plain', FX.glow); K.ball(lx, ly, -0.33, 0.16, 0.18, 0.05, 8, 6);
      c.backdrop(K, hole(lx, ya + 1.0, 0.9, 1.0), -0.385, [0x6ab8a0, 0xe88a9a, 0x7aa8e0, 0xe8b050][(k + f) % 4]);
      for (let j = 0; j < 3; j++) c.backdrop(K, hole(lx - 0.28 + j * 0.28, ya + 1.0 + (j % 2) * 0.3 - 0.15, 0.18, 0.26), -0.38, 0xfff4e0);
    }
    K.mat(0x5a4030); quadXY(K, -aw / 2, ya + 1.2, aw / 2, ya + 1.26, -0.36); for (let x = -aw / 2 + 0.2; x < aw / 2; x += 0.3) quadXY(K, x - 0.02, ya + 0.5, x + 0.02, ya + 1.2, -0.36);
    enamel(K, JADE); block(K, 0, yb, aw, 0.3, 0.14, -0.4);
    brass(K); block(K, 0, yb, aw, 0.08, 0.18, -0.4); block(K, 0, ya + (yb - ya) * 0.7, aw, 0.06, 0.08, -0.4);
  }
  glass(K, arc(0, A1 - ar, aw / 2, ar, 14), -0.4, true);
  brass(K);
  for (let k = 1; k < 4; k++) block(K, -aw / 2 + (k * aw) / 4, (A0 + A1 - ar) / 2, k === 2 ? 0.14 : 0.08, A1 - ar - A0, 0.1, -0.4);
  for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; K.beam([0, A1 - ar, -0.33], [Math.cos(a) * aw / 2, A1 - ar + Math.sin(a) * ar, -0.33], 0.07, 0.07, { up: [0, 0, 1], b: 0 }); }
  moulding(K, arc(0, A1 - ar, 1.1, 1.1, 10), 0.08, 0.1, -0.4);
  c.ballBadge(K, 0, A1 - ar + 0.1, -0.3, 0.55, { rim: COL.brass, glow: true });
  stoneM(K, COL.ivory); moulding(K, archPath(0, A0, aw, A1 - A0, ar, 14), 0.3, 0.2);
  brass(K); K.extrude([[-0.25, A1 - 0.1], [0.25, A1 - 0.1], [0.38, A1 + 0.6], [-0.38, A1 + 0.6]], 0, 0.35, { b: 0.04, back: false });
  // engaged columns carrying banners
  for (const s of [-1, 1]) {
    stoneM(K, COL.ivory); K.box(s * 3.15, (F1 + H) / 2, 0.2, 1.0, H - F1, 0.4, { b: 0.04, skip: 'z' });
    c.column(K, s * 3.15, F1 + 0.2, 0.5, 0.34, H - F1 - 0.2, COL.ivory);
    stoneM(K, COL.stone); K.box(s * 3.3, G0 / 2, 0.2, 0.7, G0, 0.4, { b: 0.04, skip: 'z', ao: 0.2 });
  }
  for (const s of [-1, 1]) {
    K.push(s * 3.15, 0, 0.95);
    c.banner(C, 0, H - 1.6, 0.15, 1.15, 5.6, s < 0 ? 0xd8506a : 0x2f8f78, { trim: COL.gold, mark: c.polyPts(1, 16), markCol: 0xfff4e0, markAt: 0.3, point: true, tail: 0.5, amp: 0.06 });
    brass(K); K.rod([0, H - 1.6, -0.3], [0, H - 1.6, 0.15], 0.04, 0.04, 5);
    K.pop();
  }
  marquise(C, 3.0, 4.75, 1.9);
  K.pop();
  stoop(K, hd - 0.4, E, 4.6, { mat: 0xb83a4a, runner: true, edge: COL.gold, mw: 2.6, out: 0.6 });
  for (const s of [-1, 1]) topiaryPot(K, s * 3.3, 0, hd + 0.72, 0.85, { kind: 'double', col: JADE, flowers: BLOOMS.rose });

  // roof: balustrade, mansard and corner cupolas
  c.allSides(K, hw, hd, (w, i) => {
    const spans = i === 0 ? [[-w + 2.6, -4.2], [4.2, w - 2.6]] : [[-w + 2.6, w - 2.6]];
    for (const [a, e] of spans) {
      if (i === 2 || LOW) { stoneM(K, COL.ivory); K.box((a + e) / 2, R0 + 0.45, 0.2, e - a, 0.9, 0.3, { b: 0.03 }); }
      else c.balustrade(K, [a, R0, 0.2], [e, R0, 0.2], 0.95, COL.ivory);
    }
  });
  const M = mansard(K, hw - 0.8, hd - 0.8, R0, 3.4, 1.3, { col: ROOF, alt: ROOF2, tw: 0.9, step: 0.62, cap: 0.8, capRun: 1.5, deck: 0x7a9a8a, skip: (p) => Math.abs(p[0]) < 3.6 });
  for (const i of [0, 1, 2, 3]) c.facade(K, i, hw - 0.8, hd - 0.8, (w) => {
    const xs = i === 0 ? [-8.6, -5.6, 5.6, 8.6] : i === 2 ? [-7, -2.4, 2.4, 7] : [-2.2, 2.2];
    xs.forEach((x, k) => { K.push(x, R0 + 0.5, -0.1); lucarne(K, { w: 1.7, h: 2.5, dep: 1.6, roof: ROOF, lit: (i + k) % 3 === 0, finial: i === 0 }); K.pop(); });
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (hw - 1.2), z = sz * (hd - 1.2);
    stoneM(K, COL.cream); K.box(x, R0 + 0.9, z, 3.0, 1.8, 3.0, { b: 0.06 });
    K.push(x, 0, z); course(K, 1.5, 1.5, R0 + 1.7, COL.ivory, 0.25, 0.35);
    for (const i of [sz > 0 ? 0 : 2, sx > 0 ? 1 : 3]) c.facade(K, i, 1.5, 1.5, () => c.porthole(K, 0, R0 + 0.95, 0.45, { col: COL.brass, bolts: false, cross: JADE, lit: sz > 0 }));
    K.pop();
    stoneM(K, COL.ivory); K.cyl(x, R0 + 2.0, z, 1.35, 1.3, 1.6, 16, { top: false });
    for (let k = 0; k < 8; k++) { K.push(x, 0, z, (k / 8) * TAU); glass(K, archPts(0.5, 1.1, 0.25, 6).map(([a, q]) => [a, q + R0 + 2.25]), 1.34, k % 2 === 0); K.pop(); }
    c.dome(K, x, R0 + 3.7, z, 1.45, 2.4, { col: ROOF, ribs: 8, rib: COL.brass, rw: 0.05, seg: c.seg(20, 12), point: 0.35, onion: 0.08, base: COL.ivory });
    c.flagPole(C, x, R0 + 6.0, z, 2.4, 2.0, 1.1, sz > 0 ? [AWN, 0xfff4e0, COL.gold] : [0xd8506a, 0xfff4e0], { pole: COL.brass });
  }
  // rooftop garden, a nod to the original's roof
  for (const s of [-1, 1]) {
    trough(K, s * 7.6, M.peak, 2.6, 3.2, 0.8, { flowers: BLOOMS.rose, h: 0.5 });
    treelet(K, s * 8.2, M.peak, -1.5, 3.6, 0x4f9a48, s < 0 ? BLOOMS.rose : null);
    // parasol
    const px = s * 6.4, pz = -0.6, py = M.peak;
    iron(K); K.cyl(px, py, pz, 0.04, 0.04, 2.6, 5);
    for (let k = 0; k < 8; k++) { K.mat(k % 2 ? 0xfff4e0 : 0xe8607a, 'cloth'); K.lathe(px, py + 2.1, pz, [[1.4, 0], [0, 0.6]], 1, { a0: (k / 8) * TAU, arc: TAU / 8 }); K.lathe(px, py + 2.1, pz, [[0, 0.58, 0.7], [1.4, -0.02, 0.8]], 1, { a0: (k / 8) * TAU, arc: TAU / 8 }); }
  }

  // clock tower
  const tz = hd - 3.0, tw = 3.6, td = 3.2, T0 = R0, T1 = R0 + 6.0;
  K.push(0, 0, tz);
  stoneM(K, COL.cream); K.box(0, (T0 + T1) / 2 - 0.5, 0, tw * 2, T1 - T0 + 1, td * 2, { b: 0.05 });
  c.allSides(K, tw, td, (w, i) => {
    for (const s of [-1, 1]) pilaster(K, s * (w - 0.4), T0, T1, 0.7, COL.ivory, 0.22, { cap: COL.brass, flute: i === 0, lite: i === 2 });
    if (i === 2) { win(K, hole(0, T0 + 4.2, 2.2, 2.6), { flat: true, arch: 1.1, frame: JADE, lite: true, cols: 3 }); return; }
    const cy = T0 + 3.1, r = i === 0 ? 2.0 : 1.6;
    enamel(K, JADE); c.disc(K, 0, cy, 0, r + 0.5, 0.08, 32, 0.03);
    brass(K); for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; K.rbox(Math.cos(a) * (r + 0.32), cy + Math.sin(a) * (r + 0.32), 0.1, 0.22, 0.08, 0.05, 0, 0, a, { b: 0 }); }
    clock(K, 0, cy, 0.08, r);
    if (i === 0) for (const s of [-1, 1]) { brass(K); K.tube([[s * 1.6, cy - 2.3, 0.1], [s * 2.3, cy - 2.0, 0.1], [s * 2.5, cy - 1.3, 0.1]], 0.07, 5); K.ball(s * 2.4, cy + 2.2, 0.1, 0.2, 0.2, 0.1, 8, 6); }
  });
  const T2 = entablature(K, tw, td, T1, { s: 0.9, frieze: JADE, dots: COL.gold, gap: 0.8 });
  pediment(K, 0, T2 - 0.05, tw - 0.2, 1.5, td - 0.6, td + 0.2, { inset: JADE, insetTex: 'plain', insetFx: CFX.enamel, roof: ROOF, back: true });
  brass(K); c.disc(K, 0, T2 + 0.55, td + 0.22, 0.35, 0.08, 16);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) stoneUrn(K, sx * (tw - 0.1), T2, sz * (td - 0.1), 1.3);
  // drum and dome
  const dr = 2.9, dy = T2;
  stoneM(K, COL.cream); K.cyl(0, dy, -0.2, dr, dr, 2.6, 32, { top: false });
  for (let k = 0; k < 12; k++) {
    K.push(0, 0, -0.2, (k / 12) * TAU);
    glass(K, archPts(0.8, 1.7, 0.4, 6).map(([a, q]) => [a, q + dy + 0.5]), dr + 0.03, k % 2 === 0);
    K.push(0, 0, 0, TAU / 24); stoneM(K, COL.ivory); K.cyl(0, dy, dr + 0.12, 0.16, 0.14, 2.5, 8, { top: false }); K.pop(); K.pop();
  }
  stoneM(K, COL.ivory); K.lathe(0, dy + 2.5, -0.2, [[dr, 0], [dr + 0.45, 0.15], [dr + 0.5, 0.45], [dr, 0.55]], 32);
  const P = c.dome(K, 0, dy + 3.0, -0.2, dr + 0.05, 4.2, { col: ROOF, ribs: 12, rib: COL.brass, rw: 0.08, seg: c.seg(32, 20), point: 0.25, onion: 0.06, base: false });
  brass(K); for (const t of [0.3, 0.62]) { const [q, yy] = P(t); c.hring(K, 0, dy + 3.0 + yy, -0.2, q + 0.04, 0.06, 32, 4); }
  const ly = dy + 6.9;
  stoneM(K, COL.ivory); K.cyl(0, ly, -0.2, 0.95, 0.85, 0.4, 16); K.cyl(0, ly + 0.4, -0.2, 0.7, 0.7, 1.3, 12);
  for (let k = 0; k < 6; k++) { K.push(0, 0, -0.2, (k / 6) * TAU); glass(K, archPts(0.36, 0.9, 0.18, 5).map(([a, q]) => [a, q + ly + 0.6]), 0.71, true); K.pop(); }
  c.dome(K, 0, ly + 1.75, -0.2, 0.85, 1.0, { col: ROOF, seg: 16, point: 0.4, base: COL.brass });
  brass(K); K.lathe(0, ly + 2.6, -0.2, [[0.25, 0], [0.1, 0.4], [0.22, 0.6], [0.08, 0.8], [0.06, 1.3]], 10);
  K.pop();
  // turning gilded Poké Ball
  C.spin(0, ly + 4.9, tz - 0.2, [0, 1, 0], 0.7, (S) => {
    c.pokeBall(S, 0, 0, 0, 1.05, { glow: true, both: true });
    brass(S, COL.gold); S.push(0, 0, 0, 0, 1.25, 0.3); S.torus(0, 0, 0, 1.6, 0.07, 32, 5); S.pop();
  }, -1);
  return 24;
}
