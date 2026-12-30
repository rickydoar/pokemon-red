import { F, PI, TAU, Q, seg, mix, mul, curve } from './kit.js';
import { Flora, stone } from './flora.js';
import * as X from './towns-props.js';

// Scenery around the cutaway rooms of the later towns.

const Y = -0.45, R = 40;
const qn = (n) => Math.max(1, Math.round(n * Math.max(0.5, Math.min(1.2, Q))));

function ground(O, hw, hd, a, b, layer = 'leaf', fn) {
  O.m(a, 0, layer); O.us = 0.12;
  const n = seg(40, 20);
  O.grid(n, n, (u, v) => { const x = (u - 0.5) * 2 * R, z = (v - 0.5) * 2 * R; return [x, Y + (fn ? fn(x, z) : 0), z]; }, {
    flip: true, su: R * 2, sv: R * 2, col: (u, v) => { const x = (u - 0.5) * 2 * R, z = (v - 0.5) * 2 * R, d = Math.max(Math.abs(x) - hw, Math.abs(z) - hd, 0); return mul(mix(a, b, 0.5 + 0.5 * Math.sin(x * 0.35 + Math.sin(z * 0.27) * 2)), 0.72 + 0.28 * Math.min(1, d / 3)); },
  });
}
/** Paved apron, steps and approach. */
function apron(O, hw, hd, path, { layer = 'stone', walk = true, carpet } = {}) {
  O.m(mul(path, 0.7), 0, layer); O.box(0, Y, 0, hw * 2 + 3.4, 0.12, hd * 2 + 3.4, { b: 0.04, skip: 'y' });
  const nx = Math.round((hw * 2 + 3.4) / 1.1), tw = (hw * 2 + 3.4) / nx;
  for (let i = 0; i < nx; i++) { O.m(O.vary(mul(path, 0.92), 0.05), 0, layer); O.box(-hw - 1.7 + (i + 0.5) * tw, Y + 0.07, hd + 1.1, tw - 0.06, 0.04, 1.1, { b: 0, skip: 'y' }); }
  const nz = Math.round((hd * 2 + 1) / 1.1), td = (hd * 2 + 1) / nz;
  for (const s of [-1, 1]) for (let i = 0; i < nz; i++) { O.m(O.vary(mul(path, 0.92), 0.05), 0, layer); O.box(s * (hw + 1.1), Y + 0.07, hd + 0.5 - (i + 0.5) * td, 1.1, 0.04, td - 0.06, { b: 0, skip: 'y' }); }
  O.m(path, 0, layer);
  for (let i = 0; i < 2; i++) O.box(0, -0.25 - i * 0.15, hd + 0.7 + i * 0.4, 3.6 + i * 0.4, 0.2, 0.42, { b: 0.03 });
  if (!walk) return;
  O.m(mul(path, 0.75), 0, layer); O.box(0, Y + 0.03, hd + 14, 3.6, 0.1, 26, { b: 0, skip: 'y' });
  for (let j = 0; j < 10; j++) for (let i = 0; i < 3; i++) { O.m(O.vary(path, 0.06), 0, layer); O.box((i - 1) * 1.15, Y + 0.08, hd + 2.3 + j * 1.15, 1.07, 0.06, 1.07, { b: 0.02, skip: 'y' }); }
  if (carpet) { O.m(carpet, F.cloth, 'cloth'); O.box(0, Y + 0.12, hd + 8, 2.0, 0.03, 13, { b: 0 }); for (let i = 0; i < 2; i++) O.box(0, -0.14 - i * 0.15, hd + 0.7 + i * 0.4, 2.0, 0.03, 0.44, { b: 0 }); }
}
function water(O, x0, x1, z0, z1, col, y = Y + 0.05, glint = 0xc8f0ff) {
  O.m(col, F.gloss); O.face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0]);
  O.e(glint, 0.85, F.soft);
  const n = qn(Math.min(60, ((x1 - x0) * (z1 - z0)) / 8));
  for (let i = 0; i < n; i++) { const x = O.rnd(x0 + 0.8, x1 - 0.8), z = O.rnd(Math.max(z0, -22), Math.min(z1, 22)), l = O.rnd(0.2, 0.7); O.face([[x - l, y + 0.01, z - 0.03], [x + l, y + 0.01, z - 0.03], [x + l, y + 0.01, z + 0.03], [x - l, y + 0.01, z + 0.03]], [0, 1, 0]); }
}
/** Spots beside and behind the room for tall scenery. */
function ring(hw, hd, n, off, fn, O) {
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const z = -hd - 5 + (k / Math.max(1, n - 1)) * (hd * 2 + 8) + O.rnd(-0.8, 0.8); fn(s * (hw + off + (k % 2) * 3.5 + O.rnd(0, 1.5) + (z > hd - 1 ? 3 : 0)), z, k, s); }
}
function back(hw, hd, n, off, fn, O) { for (let k = 0; k < n; k++) fn(-hw - 6 + (k / (n - 1)) * (hw * 2 + 12) + O.rnd(-1, 1), -hd - off - (k % 2) * 3, k); }
/** Spots along the edge of the apron. */
function edge(hw, hd, step, fn) { let i = 0; for (const s of [-1, 1]) { for (let x = 3.0; x < hw + 2.2; x += step) fn(s * x, hd + 2.4, i++, s, true); for (let z = hd + 0.6; z > -hd; z -= step * 1.15) fn(s * (hw + 2.5), z, i++, s, false); } }
function tower(O, x, z, w, d, h, col, lit, roof) {
  O.m(col, 0, 'plaster'); O.box(x, Y + h / 2, z, w, h, d, { b: 0.08, ao: 0.35, skip: 'y' });
  O.m(roof ?? mul(col, 0.7)); O.box(x, Y + h + 0.15, z, w + 0.3, 0.3, d + 0.3, { b: 0.05 });
  O.box(x + w * 0.15, Y + h + 0.8, z, w * 0.3, 1.2, d * 0.3, { b: 0.05 });
  const sx = x > 0 ? -1 : 1;
  for (let y = 1.2; y < h - 0.8; y += 1.5) {
    for (let i = -w / 2 + 0.8; i < w / 2 - 0.5; i += 1.2) { if (O.R() < 0.45) O.e(lit, 1.0, F.soft); else O.m(0x5a6a88, F.gloss); O.face([[x + i - 0.35, Y + y, z + d / 2 + 0.02], [x + i + 0.35, Y + y, z + d / 2 + 0.02], [x + i + 0.35, Y + y + 0.8, z + d / 2 + 0.02], [x + i - 0.35, Y + y + 0.8, z + d / 2 + 0.02]], [0, 0, 1]); }
    if (Math.abs(x) > 8) for (let i = -d / 2 + 0.8; i < d / 2 - 0.5; i += 1.2) { if (O.R() < 0.45) O.e(lit, 1.0, F.soft); else O.m(0x5a6a88, F.gloss); const fx = x + sx * (w / 2 + 0.02); O.face([[fx, Y + y, z + i - 0.35], [fx, Y + y, z + i + 0.35], [fx, Y + y + 0.8, z + i + 0.35], [fx, Y + y + 0.8, z + i - 0.35]], [sx, 0, 0]); }
  }
}
function cottage(O, x, z, w, d, wall, roof, lit = 0xffcc70) {
  O.m(wall, 0, 'plaster'); O.box(x, Y + 1.4, z, w, 2.8, d, { ao: 0.3, skip: 'y' });
  O.m(roof, 0, 'shingle'); O.push(x, Y + 2.7, z); O.extrude([[-w / 2 - 0.5, 0], [w / 2 + 0.5, 0], [0, 2.0]], -d / 2 - 0.4, d / 2 + 0.4, { b: 0.05 }); O.pop();
  O.e(lit, 1.2, F.soft); for (const s of [-1, 1]) O.box(x + s * w * 0.25, Y + 1.6, z + d / 2, 0.8, 0.9, 0.06, { b: 0 });
  O.m(0x5a4038); O.box(x, Y + 0.9, z + d / 2, 0.8, 1.8, 0.08, { b: 0 });
}
function container(O, x, y, z, ry, col) {
  O.push(x, y, z, ry); O.m(col, 0, 'boards'); O.box(0, 1.2, 0, 5, 2.4, 2.3, { ao: 0.3, skip: 'y', grain: 1 });
  O.m(mul(col, 0.75)); for (const a of [-1, 1]) for (const b of [-1, 1]) O.box(a * 2.45, 1.2, b * 1.1, 0.18, 2.45, 0.18, { b: 0 });
  O.pop();
}
function hedge(O, Fl, x, z, w, d, h = 0.8, pal = 'cool') {
  O.m(0x3f7a48, F.leaf, 'leaf'); O.block(x, Y, z, w, h, d, 0.25, { b: 0.2, ks: 0.75 });
  const n = Math.max(1, Math.round(Math.max(w, d) / 0.9));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; Fl.clump(x + (w > d ? t * w : 0), Y + h * 0.75, z + (w > d ? 0 : t * d), Math.min(w, 1.2) * 0.55, 0.35, Math.min(d, 1.2) * 0.55, { pal, size: 0.5, dens: 0.6, minY: -0.2 }); }
}
function bed(O, x, z, w, d, col = 0xd8d0c0) { O.m(col, 0, 'stone'); O.block(x, Y, z, w, 0.4, d, 0.15); O.m(0x6a4a38, 0, 'soil'); O.block(x, Y + 0.4, z, w - 0.2, 0.02, d - 0.2, 0.1, { b: 0 }); return Y + 0.42; }

const SCENES = {
  verm({ O, hw, hd, put }) {
    ground(O, hw, hd, 0xa8a098, 0xb8b0a0, 'stone');
    apron(O, hw, hd, 0xc8a078, { layer: 'planks' });
    const q = hw + 4.2;
    for (const s of [-1, 1]) {
      water(O, s < 0 ? -R : q, s < 0 ? -q : R, -R, R, 0x2f78b0);
      O.m(0x8a8480, 0, 'masonry'); O.box(s * q, Y + 0.1, 0, 0.6, 0.5, R * 2, { b: 0.05 });
      O.m(0xf0b040); O.box(s * (q - 0.5), Y + 0.02, 0, 0.15, 0.04, R * 2, { b: 0 });
      for (let z = -hd - 4; z < hd + 10; z += 4) { X.bollard(O, s * (q - 1.0), Y, z, 1.2); O.m(0x2a2a30); O.push(s * (q + 0.35), Y + 0.1, z + 2, PI / 2); O.torus(0, 0, 0, 0.3, 0.12, 10, 5); O.pop(); }
      // pier
      const pz = s * 2;
      O.m(0xb08860, 0, 'planks'); O.box(s * (q + 5), Y + 0.25, pz, 10, 0.15, 2.0, { b: 0.02 });
      O.m(0x6a4a38, 0, 'wood'); for (let i = 1; i < 10; i += 2.5) for (const d of [-1, 1]) O.cyl(s * (q + i), Y - 0.2, pz + d, 0.14, 0.14, 1.0, 6);
      X.sailboat(O, s * (q + 3.6), Y - 0.05, pz + 3.4, 1.5, s < 0 ? 0.1 : PI - 0.1, s < 0 ? 0xc8503a : 0x2f5a9a);
      X.sailboat(O, s * (q + 8), Y - 0.05, pz - 3.2, 1.3, s < 0 ? -0.2 : PI + 0.3, 0xf0a040, 0xffe8c8);
      O.push(s * (q + 3), Y + 0.2, hd + 7, 1.2); X.hull(O, 2.6, 1.1, 0.45, 0xf4f0e8); O.m(0xc89868, 0, 'planks'); O.block(0, 0.02, 0, 2, 0.04, 0.8, 0.3); O.pop();
      for (let i = 0; i < 3; i++) { const bx = s * (q + 4 + i * 4), bz = -hd - 6 - i * 3; O.m(0xe8483a, F.gloss); O.lathe(bx, Y, bz, [[0.4, 0], [0.4, 0.3], [0.1, 1.0], [0, 1.1]], 8); O.e(0xffe080, 1.6); O.ball(bx, Y + 1.2, bz, 0.12); }
      X.crate(O, s * (hw + 2.6), Y, -hd + 1, 1.1, 0.2); X.crate(O, s * (hw + 2.6), Y + 1.1, -hd + 1, 0.8, 0.6); X.crate(O, s * (hw + 2.7), Y, -hd + 2.3, 0.9, -0.1, 0xb08050);
      X.barrel(O, s * (hw + 2.6), Y, hd - 1, 1.3); X.barrel(O, s * (hw + 2.8), Y, hd - 0.1, 1.2); X.ropeCoil(O, s * (hw + 2.6), Y, hd + 1.2, 0.4);
      X.streetLamp(O, s * (hw + 2.6), Y, 0.5, 3.0, 0x2c3c68);
      const by = bed(O, s * 5.6, hd + 2.6, 3.2, 0.9, 0x8a8480); for (let i = 0; i < 3; i++) put('flowers', s * 5.6 + (i - 1), hd + 2.6, 0.8, { y: by, variant: [5, 0, 1][i] });
    }
    const cc = [0xc8503a, 0x3a6aa8, 0xe0a040, 0x4a8a70];
    for (let i = 0; i < 4; i++) container(O, -7 - (i % 2) * 5.4, Y, -hd - 4.5 - (i >> 1) * 2.7, 0, cc[i]);
    container(O, -12.4, Y + 2.4, -hd - 7.2, 0.05, cc[2]);
    water(O, -q, q, -R, -hd - 10, 0x2f78b0);
    cottage(O, 5, -hd - 6, 7, 4, 0xc87860, 0x4a5a78);
    cottage(O, -1.5, -hd - 6.5, 4, 3.5, 0xe8dcc8, 0x3a6aa8);
    X.lighthouse(O, hw + 12, Y, -hd - 12, 7);
  },
  rt({ O, hw, hd, put }) {
    ground(O, hw, hd, 0x7a8a58, 0x9a9070, 'soil', (x, z) => Math.max(0, -z - hd - 8) * 0.4 + Math.max(0, Math.abs(x) - hw - 14) * 0.5);
    apron(O, hw, hd, 0xb8ac98);
    // river on the right
    const rx = hw + 6;
    water(O, rx, rx + 6, -R, R, 0x3a98b8);
    for (let z = -hd - 8; z < hd + 12; z += 2.2) { put('rock', rx + O.rnd(-0.3, 0.3), z, O.rnd(0.8, 1.4)); put('rock', rx + 6, z + 1, O.rnd(0.9, 1.5)); }
    for (let i = 0; i < qn(8); i++) put('reeds', rx + 0.5, O.rnd(-hd, hd + 8), 1.1);
    O.m(0x9a6a48, 0, 'planks'); O.box(rx + 3, Y + 0.6, 1, 8, 0.2, 2.2); O.m(0x6a4a38, 0, 'wood');
    for (const d of [-1, 1]) { O.box(rx + 3, Y + 1.5, 1 + d, 8, 0.1, 0.1); for (let i = 0; i < 5; i++) O.box(rx - 0.8 + i * 1.9, Y + 0.8, 1 + d, 0.15, 1.6, 0.15); }
    // cliffs
    for (let k = 0; k < 7; k++) put('cliff', -hw - 10 + k * ((hw * 2 + 20) / 6), -hd - 8 - (k % 2) * 2, O.rnd(1.3, 1.8), { variant: k % 2 });
    for (let k = 0; k < 5; k++) put(k % 2 ? 'spire' : 'cliff', -hw - 9 - (k % 2) * 3, -hd - 2 + k * 4, k % 2 ? 0.8 : 1.0, { variant: k % 2 });
    ring(hw, hd, qn(7), 5, (x, z, k, s) => put('pine', s > 0 ? x + 8 : x + 1, z, O.rnd(0.55, 0.8)), O);
    edge(hw, hd, 1.8, (x, z, i) => put(i % 3 === 0 ? 'rock' : i % 3 === 1 ? 'bush' : 'flowers', x, z, i % 3 === 0 ? 0.9 : i % 3 === 1 ? 0.65 : 1.1, { variant: i % 3 === 2 ? [1, 0][i % 2] : 0 }));
    put('boulder', -6, hd + 6.5, 0.7); put('boulder', -hw - 4.5, 2, 0.8); put('log', 6, hd + 6, 1, { r: 0.4 }); put('stump', -hw - 4, hd + 3, 1.2);
    for (const s of [-1, 1]) { O.m(0x6a4a38, 0, 'wood'); O.box(s * 2.7, Y + 1.2, hd + 3.2, 0.18, 2.4, 0.18); O.box(s * 2.45, Y + 2.3, hd + 3.2, 0.7, 0.12, 0.12); X.campLantern(O, s * 2.2, Y + 1.6, hd + 3.2, 1.4); }
    // tent
    O.push(-hw - 5, Y, -2.5, 0.4); O.m(0xe08a40, F.cloth, 'cloth'); O.extrude([[-1.3, 0], [1.3, 0], [0, 1.8]], -1.4, 1.4, { b: 0.03 }); O.m(0x4a3430); O.extrude([[-0.5, 0], [0.5, 0], [0, 1.2]], 1.4, 1.42, { b: 0 }); O.pop();
    for (let i = 0; i < 7; i++) stone(O, -hw - 4.6 + Math.cos(i * 0.9) * 0.5, Y, 5 + Math.sin(i * 0.9) * 0.5, 0.18, 0x8a8480);
    X.flame(O, -hw - 4.6, Y + 0.05, 5, 1.2);
  },
  lav({ O, hw, hd, put, Fl }) {
    ground(O, hw, hd, 0x5a6a68, 0x6e6a88);
    apron(O, hw, hd, 0xa8a0b8);
    edge(hw, hd, 1.5, (x, z, i) => { if (i % 3 === 1) put('bush', x, z, 0.6, { tint: 0x90a0c0, variant: 0 }); else X.lavender(O, x, Y, z, 0.55, 14, 0.8); });
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) X.stoneLantern(O, s * 2.9, Y, hd + 4 + k * 4.5, 1.2);
      // memorial stones
      for (let i = 0; i < 3; i++) for (let j = 0; j < qn(5); j++) {
        const x = s * (hw + 5 + i * 2.2), z = -hd + j * 2.6 + (i % 2); if (z > hd + 2) continue;
        O.m(O.vary(0x9894ac, 0.1), 0, 'stone'); O.box(x, Y + 0.1, z, 1.0, 0.2, 0.6, { b: 0.03 });
        O.push(x, Y + 0.2, z); O.extrude([[-0.35, 0], [0.35, 0], [0.35, 0.8], [0.25, 1.0], [0, 1.08], [-0.25, 1.0], [-0.35, 0.8]], -0.12, 0.12, { b: 0.04 }); O.pop();
        if ((i + j) % 3 === 0) X.candle(O, x + 0.3, Y + 0.2, z + 0.22, 0.15, 0.05, 0xfff4e4, 0xc8a0ff);
      }
      for (let k = 0; k < 4; k++) put('flowers', s * (5 + (k % 2) * 2.5), hd + 5 + k * 1.3, 1.4, { variant: k % 2 ? 4 : 7 });
    }
    ring(hw, hd, qn(5), 12, (x, z, k) => put(k % 2 ? 'willow' : 'pine', x, z, O.rnd(0.7, 0.9), { tint: 0xa098d0 }), O);
    back(hw, hd, 7, 6, (x, z, k) => { if (Math.abs(x) > 4) put(k % 2 ? 'willow' : 'pine', x, z, 0.9, { tint: 0xa098d0 }); }, O);
    // the tower behind
    const tz = -hd - 16;
    for (let i = 0; i < 6; i++) {
      const w = 7 - i * 0.6, y = Y + i * 3.2;
      O.m(0x8a80a0, 0, 'plaster'); O.box(0, y + 1.4, tz, w, 2.8, w, { ao: 0.3 });
      O.e(0xffc880, 1.2, F.soft); for (const d of [-1, 0, 1]) O.box(d * w * 0.28, y + 1.5, tz + w / 2, 0.7, 1.1, 0.05, { b: 0 });
      O.m(0x4a4068, 0, 'shingle'); O.push(0, y + 2.6, tz, PI / 4); O.lathe(0, 0, 0, [[w * 0.95, 0], [w * 0.6, 1.0], [0, 1.2]], 4, { crease: 2 }); O.pop();
    }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) Fl.clump(s * (hw + 4 + k * 2.5), Y + 0.4, hd + 4 + (k % 2), 0.8, 0.6, 0.8, { pal: 0x8a78c0, size: 0.6, flowers: [0xc8a8ff, 0xf0e0ff], nf: 6, fs: 0.4 });
  },
  cel({ O, hw, hd, put, Fl }) {
    ground(O, hw, hd, 0x5aa050, 0x7ab85a);
    apron(O, hw, hd, 0xe8dcc8);
    for (const s of [-1, 1]) {
      hedge(O, Fl, s * (hw / 2 + 2.2), hd + 2.5, hw - 1.5, 0.8);
      hedge(O, Fl, s * (hw + 2.6), 0, 0.8, hd * 2);
      for (let i = 0; i < qn(6); i++) put('flowers', s * (3.4 + i * ((hw - 2) / qn(6))), hd + 3.6, 1.0, { variant: [2, 1, 7, 3, 5, 0][i % 6] });
      for (let i = 0; i < qn(6); i++) put('flowers', s * (hw + 3.7), -hd + 1 + i * 2.1, 1.1, { variant: [2, 7, 1][i % 3] });
      X.streetLamp(O, s * (hw + 3.8), Y, -3.5, 3.0, 0x2f6a58); X.streetLamp(O, s * (hw + 3.8), Y, 6, 3.0, 0x2f6a58);
      const fx = s * (hw + 8.5);
      O.m(0xe0d4c0, 0, 'stone'); O.cyl(fx, Y, 1, 4.2, 4.2, 0.06, 28, { b: 0 });
      O.m(X.MARBLE, F.marble); O.lathe(fx, Y, 1, [[3.0, 0, 0.8], [3.0, 0.5], [3.15, 0.55], [3.15, 0.7], [2.8, 0.7], [2.75, 0.4, 0.7]], 28);
      O.m(0x48b8d0, F.gloss); O.lathe(fx, Y + 0.55, 1, [[2.8, 0], [0, 0]], 28);
      X.fountain(O, fx, Y - 1.6, 1, 3.4);
      X.bench(O, s * (hw + 5), Y, -4, s * -PI / 2 + PI, 0x3f8a70);
      const y = X.urn(O, s * (hw + 5), Y, 5.5, 1.6); Fl.clump(s * (hw + 5), y + 0.5, 5.5, 0.6, 0.6, 0.6, { pal: 'cool', size: 0.45 });
    }
    ring(hw, hd, qn(6), 12.5, (x, z, k) => put(k % 2 ? 'blossom' : 'tree', x, z, O.rnd(0.65, 0.85)), O);
    back(hw, hd, 8, 5, (x, z, k) => put(k % 3 === 1 ? 'blossom' : 'tree', x, z, 0.9), O);
    for (let i = 0; i < 6; i++) tower(O, -20 + i * 8, -hd - 20 - (i % 2) * 4, 6, 5, 10 + ((i * 7) % 5) * 2.5, [0xe8dcd0, 0xd0dcd8, 0xe8d0d0][i % 3], 0xfff0c0, X.RAINBOW[i]);
  },
  fuch({ O, hw, hd, put, Fl }) {
    ground(O, hw, hd, 0x8a9a48, 0xb8a860);
    apron(O, hw, hd, 0xc8a880);
    // bamboo fence
    for (const s of [-1, 1]) {
      const fx = s * (hw + 4.2);
      for (const y of [0.5, 1.1]) X.bambooPole(O, [fx, Y + y, -hd - 2], [fx, Y + y, hd + 4], 0.07);
      for (let z = -hd - 2; z <= hd + 4; z += 1.6) X.bambooPole(O, [fx, Y, z], [fx, Y + 1.5, z], 0.1);
      for (const y of [0.5, 1.1]) X.bambooPole(O, [s * 3.2, Y + y, hd + 4], [fx, Y + y, hd + 4], 0.07);
      for (let x = 3.2; x < hw + 4; x += 1.6) X.bambooPole(O, [s * x, Y, hd + 4], [s * x, Y + 1.5, hd + 4], 0.1);
      X.tikiTorch(O, s * 2.6, Y, hd + 3.4, 2.2);
      // watering hole
      O.m(0x9a8058, 0, 'soil'); O.push(s * (hw + 10), Y, 2, 0, 0, 0, [1, 1, 1.6]); O.cyl(0, 0, 0, 3.6, 3.4, 0.05, 20, { b: 0 }); O.m(0x4aa0b0, F.gloss); O.cyl(0, 0, 0, 3.1, 3.1, 0.08, 20, { b: 0 }); O.pop();
      for (let i = 0; i < 4; i++) put('reeds', s * (hw + 7.2), -1 + i * 2, 1.2);
      put('lily', s * (hw + 9.5), 1, 1.5, { y: Y + 0.1 }); put('lily', s * (hw + 10.5), 4, 1.3, { y: Y + 0.1 });
    }
    edge(hw, hd, 1.7, (x, z, i) => { if (i % 3 === 0) X.bamboo(O, x, Y, z, 2.2, 4, 0.3); else if (i % 3 === 1) put('flowers', x, z, 1.2, { variant: i % 2 ? 2 : 7 }); else put('fern', x, z, 1.3); });
    // acacias
    const acacia = (x, z, s) => {
      O.m(0x6a4a38, 0, 'wood'); O.tube(curve([[x, Y, z], [x + 0.2 * s, Y + 2 * s, z], [x - 1.2 * s, Y + 4 * s, z]], 6), (t) => (0.3 - t * 0.18) * s, 6); O.tube(curve([[x + 0.2 * s, Y + 2 * s, z], [x + 1.4 * s, Y + 4 * s, z + 0.4]], 4), (t) => (0.2 - t * 0.1) * s, 5);
      for (let i = 0; i < 6; i++) { const a = i * 1.05; Fl.clump(x + Math.cos(a) * 1.6 * s, Y + 4.3 * s + (i % 2) * 0.2, z + Math.sin(a) * 1.3 * s, 1.5 * s, 0.5 * s, 1.4 * s, { pal: 'warm', size: 1.1, dens: 0.8, minY: -0.5 }); }
      Fl.clump(x, Y + 4.6 * s, z, 1.6 * s, 0.6 * s, 1.5 * s, { pal: 'warm', size: 1.1, dens: 0.8 });
    };
    for (const s of [-1, 1]) { acacia(s * (hw + 8), -hd - 1, 1.1); acacia(s * (hw + 14), 6, 1.2); acacia(s * 9, hd + 11, 0.9); }
    back(hw, hd, 8, 7, (x, z, k) => put(k % 2 ? 'canopy' : 'tree', x, z, k % 2 ? 0.6 : 0.9), O);
    ring(hw, hd, qn(5), 16, (x, z) => put('tree', x, z, 0.9), O);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { put('bush', s * (hw + 5.6), -hd + k * 4, 1.1, { variant: 0 }); Fl.clump(s * (5 + k * 2.2), Y + 0.6, hd + 6.5 + (k % 2) * 1.5, 0.9, 0.7, 0.9, { pal: 'green', size: 0.6, flowers: [0xff4aa8, 0xff80c0], nf: 8, fs: 0.45 }); }
    put('boulder', -hw - 13, -1, 1.2, { tint: 0xe0b090 }); put('boulder', hw + 13, -2, 1.0, { tint: 0xe0b090 });
  },
  saff({ O, hw, hd, put, Fl }) {
    ground(O, hw, hd, 0xb8b0a8, 0xc8c0b4, 'stone');
    apron(O, hw, hd, 0xd8d0c4);
    for (const s of [-1, 1]) {
      const rx = s * (hw + 8);
      O.m(0x55565e, 0, 'stone'); O.box(rx, Y + 0.02, 0, 7, 0.04, R * 2, { b: 0, skip: 'y' });
      O.m(0xe8e0d0, 0, 'stone'); for (const d of [-3.6, 3.6]) O.box(rx + d, Y + 0.08, 0, 0.3, 0.16, R * 2, { b: 0.02 });
      O.m(0xf0c040); for (let z = -24; z < 24; z += 3) O.box(rx, Y + 0.05, z, 0.15, 0.02, 1.5, { b: 0, skip: 'y' });
      O.m(0xf4f0e8); for (let i = 0; i < 6; i++) O.box(rx - 2.8 + i * 1.1, Y + 0.05, hd + 3, 0.6, 0.02, 2.4, { b: 0, skip: 'y' });
      const car = (x, z, c) => { O.m(c, F.gloss); O.block(x, Y + 0.3, z, 1.8, 0.7, 3.8, 0.4, { b: 0.15 }); O.m(0x3a4a68, F.gloss); O.block(x, Y + 0.95, z - 0.2, 1.5, 0.55, 2.0, 0.3, { b: 0.12 }); O.m(c, F.gloss); O.block(x, Y + 1.45, z - 0.2, 1.3, 0.1, 1.6, 0.3); O.m(0x2a2a30); for (const a of [-0.9, 0.9]) for (const b of [-1.2, 1.2]) O.rod([x + a - 0.1, Y + 0.38, z + b], [x + a + 0.1, Y + 0.38, z + b], 0.36, 0.36, 10, { bottom: true }); };
      car(rx - 1.7, -3 + s * 2, s < 0 ? 0xf0b030 : 0xd8504a); car(rx + 1.7, 4 - s * 6, s < 0 ? 0x4a80c0 : 0xf0f0f0);
      for (let k = 0; k < 3; k++) { const z = -hd + 1 + k * 5, y = bed(O, s * (hw + 2.9), z, 1.4, 1.4, 0x8a8490); put('ginkgo', s * (hw + 2.9), z, 0.5, { y }); }
      X.streetLamp(O, s * (hw + 3.9), Y, -2.5, 3.4, 0x3a3c48, 0xfff0c8); X.streetLamp(O, s * (hw + 3.9), Y, 7.5, 3.4, 0x3a3c48, 0xfff0c8);
      const y = bed(O, s * 6, hd + 2.8, 4, 1.1, 0x8a8490); for (let i = 0; i < 4; i++) put('flowers', s * 6 - 1.4 + i * 0.93, hd + 2.8, 0.9, { y, variant: i % 2 ? 1 : 5 });
      X.bench(O, s * 6, Y, hd + 5.5, 0, 0xc89050);
      for (let k = 0; k < 4; k++) tower(O, s * (hw + 16), -hd - 10 + k * 8, 6, 6.5, k > 2 ? 4 : 9 + ((k * 5 + (s > 0 ? 2 : 0)) % 7), [0xd8c8b0, 0xb8b8c8, 0xe0d0a0, 0xc0a8a0][k], 0xffd890);
    }
    for (let i = 0; i < 7; i++) tower(O, -24 + i * 8, -hd - 12 - (i % 2) * 5, 6.5, 6, 10 + ((i * 7) % 6) * 2.5, [0xc8c0c8, 0xe0ccb0, 0xb0b8c8][i % 3], 0xffd890);
    tower(O, 2, -hd - 24, 9, 9, 30, 0xe8c888, 0xfff0b0, 0xc89030);
    for (const s of [-1, 1]) Fl.clump(s * (hw + 2.9), Y + 0.5, hd + 2.8, 0.6, 0.5, 0.6, { pal: 'ginkgo', size: 0.45 });
  },
  cin({ O, hw, hd, put, Fl }) {
    ground(O, hw, hd, 0xd8bc8c, 0xa8b070, 'soil');
    apron(O, hw, hd, 0xc8b8a8);
    // sea on the left and in front-left, lava field on the right
    const sx = -hw - 5;
    water(O, -R, sx, -R, R, 0x2aa8c0);
    O.e(0xf0ffff, 0.9, F.soft); for (let z = -24; z < 24; z += 1.2) O.box(sx - 0.2 + Math.sin(z) * 0.15, Y + 0.07, z, 0.4, 0.02, 1.3, { b: 0, skip: 'y' });
    O.m(0x6a5a58, 0, 'stone'); O.grid(12, 16, (u, v) => { const z = -24 + v * 48, x = hw + 5 + Math.sin(z * 0.5) * 0.8 + u * 20; return [x, Y + 0.04 + u * 1.5, z, 0.8 + 0.2 * Math.sin(z + u * 9)]; }, { flip: true, su: 20, sv: 48 });
    O.e(0xff7020, 1.6);
    for (let k = 0; k < 4; k++) { const z0 = -hd - 2 + k * 5; O.grid(10, 1, (u, v) => [hw + 22 - u * 15, Y + 0.1 + (1 - u) * 1.25 + 0.05, z0 + Math.sin(u * 8 + k) * 0.8 + (v - 0.5) * (0.9 - u * 0.6)]); }
    for (let k = 0; k < qn(8); k++) stone(O, hw + 8.5 + (k % 3) * 2.5, Y + 0.3 + (k % 3) * 0.2, -hd - 4 + k * 2.6, 1.0 + (k % 2) * 0.6, 0x5a5058, 1.1, k % 4);
    for (let k = 0; k < 3; k++) X.basalt(O, hw + 6.5, Y, -hd + 1 + k * 5.5, 1.6, 9);
    for (let k = 0; k < 4; k++) put('spire', hw + 4 + k * 4 - 8, -hd - 12 - (k % 2) * 3, 1.2, { tint: 0x8a7078 });
    X.volcano(O, -6, Y - 0.5, -hd - 24, 16);
    for (const [x, z, h, a] of [[-hw - 3.3, -hd + 1, 5, PI], [-hw - 3.6, 1.5, 4.2, PI * 0.9], [-hw - 3.2, hd + 2.5, 4.6, PI * 0.8], [-5, -hd - 4, 6, 2.5], [3, -hd - 5, 5.5, 0.5], [-9, hd + 9, 4.5, 2.8], [hw + 3.2, -hd - 3, 5, 0.3]]) X.palm(O, x, Y, z, h, 1.0, a, Fl);
    edge(hw, hd, 1.8, (x, z, i, s) => { if (s > 0 && i % 2) stone(O, x, Y, z, 0.5, 0x6a6068); else if (i % 3 === 0) put('flowers', x, z, 1.2, { variant: 5 }); else Fl.clump(x, Y + 0.4, z, 0.6, 0.45, 0.6, { pal: 'fern', size: 0.5, flowers: [0xff4a4a, 0xffa030], nf: 5, fs: 0.4 }); });
    // parasols
    for (const [x, z, c] of [[-hw - 3, hd + 6.5, 0xe8503a], [-5.5, hd + 7, 0x3ab0b0]]) {
      O.m(0xf4f0e8); O.cyl(x, Y, z, 0.04, 0.04, 2.3, 5);
      for (let i = 0; i < 8; i++) { O.m(i % 2 ? 0xfff6e8 : c, F.cloth); O.lathe(x, Y + 2.0, z, [[1.4, 0], [0, 0.55]], 1, { a0: (i / 8) * TAU, arc: TAU / 8 }); O.lathe(x, Y + 2.0, z, [[0, 0.54], [1.4, -0.01]], 1, { a0: (i / 8) * TAU, arc: TAU / 8 }); }
      O.m(c, F.cloth, 'cloth'); O.box(x + 0.8, Y + 0.03, z + 0.6, 0.9, 0.04, 1.8, { b: 0 });
    }
    for (const s of [-1, 1]) X.tikiTorch(O, s * 2.7, Y, hd + 3.2, 2.2);
    for (let k = 0; k < qn(8); k++) { const x = -hw + (k / 7) * (hw * 2 + 4) + O.rnd(-1, 1); put('bush', x, -hd - 3 - O.rnd(0, 3), O.rnd(1.0, 1.5), { variant: 0 }); }
    for (let k = 0; k < qn(6); k++) put(k % 2 ? 'fern' : 'bush', (k % 2 ? 1 : -1) * (5 + O.rnd(0, 6)), hd + 5 + O.rnd(0, 5), k % 2 ? 1.6 : 1.0, { variant: 0 });
    for (let k = 0; k < 3; k++) stone(O, -hw - 4.6, Y, -hd + k * 5, 0.7, 0x7a7078);
    O.push(-hw - 11, Y + 0.2, 3, 1.3); X.hull(O, 4, 1.5, 0.6, 0xf4f0e8); O.m(0xe8603a); O.block(-0.3, 0, 0, 1.4, 0.8, 1.0, 0.2); O.pop();
  },
  ind({ O, hw, hd, put, Fl }) {
    ground(O, hw, hd, 0x6a8a78, 0x8a90a8);
    apron(O, hw, hd, 0xd8d4e4, { carpet: 0xb02a48 });
    O.m(0xc8c4d8, 0, 'masonry'); O.box(0, Y + 0.01, 0, hw * 2 + 12, 0.04, hd * 2 + 10, { b: 0, skip: 'y' });
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) X.column(O, s * (hw + 5), -hd - 3 + k * 3.2, 4.6, 0.36, X.MARBLE, Y);
      O.m(X.MARBLE, F.marble); O.box(s * (hw + 5), Y + 4.85, -hd - 3 + 4.8, 1.2, 0.5, 11, { b: 0.05 });
      O.m(X.GOLD, F.metal); O.box(s * (hw + 5), Y + 4.85, -hd - 3 + 4.8, 1.24, 0.1, 11.04, { b: 0 });
      for (let k = 0; k < 3; k++) X.brazier(O, s * 3.0, Y, hd + 3 + k * 4.5, 1.4, 0x4a48a0);
      for (let k = 0; k < 3; k++) { const x = s * (5.5 + k * 2.6), y = X.urn(O, x, Y, hd + 2.8, 1.4); Fl.clump(x, y + 0.45, hd + 2.8, 0.55, 0.6, 0.55, { pal: 'cool', size: 0.4, flowers: [0x8090ff, 0xffffff], nf: 5, fs: 0.35 }); }
      for (let k = 0; k < 3; k++) {
        const x = s * (hw + 2.8), z = -hd + 1 + k * 4.5; O.m(X.GOLD, F.metal); O.cyl(x, Y, z, 0.06, 0.05, 4.2, 6); O.ball(x, Y + 4.25, z, 0.12); O.rod([x - 0.5, Y + 4, z], [x + 0.5, Y + 4, z], 0.04, 0.04, 5);
        O.m(k % 2 ? 0xb02a48 : 0x4a48b0, F.cloth, 'cloth'); O.swayFn = (a, b) => (Y + 4 - b) * 0.03; O.grid(3, 6, (u, v) => [x + (u - 0.5) * 0.9, Y + 4 - (1 - v) * (2.0 - (1 - Math.abs(u - 0.5) * 2) * 0.3), z + 0.08 + Math.sin(u * 6) * 0.03], { two: true }); O.swayFn = null;
        O.m(X.GOLD, F.metal); O.extrude(X.starPts(x, Y + 3.2, 0.28, 5, 0.45, PI / 2), z + 0.12, z + 0.15, { b: 0 });
      }
      for (let k = 0; k < 3; k++) put('flowers', s * (6 + k * 2), hd + 6 + (k % 2), 1.5, { variant: k % 2 ? 3 : 0 });
    }
    ring(hw, hd, qn(7), 8, (x, z) => put('pine', x, z, O.rnd(0.6, 0.85), { tint: 0xa0b0e0 }), O);
    back(hw, hd, 9, 6, (x, z) => put('pine', x, z, 1.0, { tint: 0xa0b0e0 }), O);
    for (let k = 0; k < 6; k++) put('spire', -25 + k * 10, -hd - 20 - (k % 2) * 5, 2.2, { tint: 0x9098d0 });
  },
};

export function townSurroundings(B, key) {
  const { O, hw, hd } = B, items = (B.nature = []), Fl = (B.floraOut = new Flora(O, 17));
  let nth = 0;
  const put = (kind, x, z, s, o = {}) => items.push({ kind, x, y: Y, z, s, r: O.R() * TAU, variant: nth++ % 2, ...o });
  SCENES[key]({ O, hw, hd, put, Fl });
}
