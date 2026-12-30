import { rng } from '../../../core.js';
import { css } from './paint.js';
import { icon, tint, light, poly, star } from './towns-art.js';

// Floor inlays for the later towns, painted in meters around the room center.

const PI = Math.PI, TAU = PI * 2;
const RAIN = ['#f4a09a', '#f8c890', '#f8e49a', '#a8dcb0', '#a0c8f0', '#c8b4ec'];

const box = (g, x, z, w, d, c) => { g.fillStyle = c; g.fillRect(x, z, w, d); };
const frameR = (g, hw, hd, inset, lw, c) => { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(-hw + inset, -hd + inset, (hw - inset) * 2, (hd - inset) * 2); };
const disc = (g, x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, TAU); g.fill(); };
const circ = (g, x, z, r, lw, c) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, z, r, 0, TAU); g.stroke(); };
const stroke = (g, pts, lw, c) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); };
const wave = (x0, z0, x1, z1, amp, f) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len * 8), nx = -(z1 - z0) / len, nz = (x1 - x0) / len; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, o = Math.sin(t * len * f) * amp; return [x0 + (x1 - x0) * t + nx * o, z0 + (z1 - z0) * t + nz * o]; }); };
const diamond = (g, x, z, r, c) => poly(g, [[x, z - r], [x + r, z], [x, z + r], [x - r, z]], c);
const around = (hw, hd, inset, step, fn) => {
  const ax = hw - inset, az = hd - inset, nx = Math.round((ax * 2) / step), nz = Math.round((az * 2) / step);
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) fn(-ax + (i * ax * 2) / nx, s * az, i, 0);
  for (let j = 1; j < nz; j++) for (const s of [-1, 1]) fn(s * ax, -az + (j * az * 2) / nz, j, 1);
};
function runner(g, hw, z0, z1, fillC, edge, ew = 0.14) { box(g, -hw, z0, hw * 2, z1 - z0, fillC); box(g, -hw, z0, ew, z1 - z0, edge); box(g, hw - ew, z0, ew, z1 - z0, edge); }

// Each painter: border around the room, then a runner from z0 to the entrance.
const FLOORS = {
  verm: {
    opts: { style: 3, tile: 0.4, sheen: 0.08, grout: 0.16, vary: 0.07 }, base: '#d8b48c',
    paint(g, hw, hd, z0, R) {
      frameR(g, hw, hd, 0.7, 0.5, '#3f5f98');
      const a = hw - 0.7, b = hd - 0.7;
      for (const s of [-1, 1]) { stroke(g, wave(-a, s * b, a, s * b, 0.1, 5), 0.06, '#f4ecdc'); stroke(g, wave(s * a, -b, s * a, b, 0.1, 5), 0.06, '#f4ecdc'); }
      runner(g, 1.3, z0, hd, '#e8e0d0', '#e8783a', 0.18);
      for (let z = z0 + 0.5; z < hd; z += 1.0) box(g, -1.12, z, 2.24, 0.3, '#b8c8e0');
    },
  },
  rt: {
    opts: { style: 2, tile: 1.2, sheen: 0.05, grout: 0.22, vary: 0.08 }, base: '#cfc6b4',
    paint(g, hw, hd, z0, R) {
      frameR(g, hw, hd, 0.7, 0.6, '#8a9a88');
      around(hw, hd, 0.7, 0.6, (x, z, i) => disc(g, x, z, 0.16 + (i % 2) * 0.05, i % 3 ? '#b0b8a0' : '#d8a060'));
      box(g, -1.3, z0, 2.6, hd - z0, '#b8a88c');
      for (let z = z0 + 0.2; z < hd; z += 0.7) { box(g, -1.1, z, 2.2, 0.28, '#8a6448'); }
      for (const s of [-0.7, 0.6]) box(g, s, z0, 0.1, hd - z0, '#5a5e68');
    },
  },
  lav: {
    opts: { style: 3, tile: 0.5, sheen: 0.08, grout: 0.14, vary: 0.06 }, base: '#cbb8c4',
    paint(g, hw, hd, z0, R) {
      frameR(g, hw, hd, 0.7, 0.55, '#8a78b0'); frameR(g, hw, hd, 1.1, 0.06, '#e8d8f0');
      around(hw, hd, 0.7, 1.0, (x, z) => diamond(g, x, z, 0.18, '#d8c8f0'));
      runner(g, 1.3, z0, hd, '#b4a4d0', '#6a5898', 0.16);
      for (let z = z0 + 0.6; z < hd; z += 1.2) icon(g, 'lav', 0, z, 0.36, '#e4d8f4');
      for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(150,120,200,.35)'; g.beginPath(); g.ellipse((R() - 0.5) * hw * 1.7, (R() - 0.5) * hd * 1.7, 0.07, 0.035, R() * 3, 0, 7); g.fill(); }
    },
  },
  cel: {
    opts: { style: 1, tile: 1, sheen: 0.12, grout: 0.08 }, base: '#f0ece0',
    paint(g, hw, hd, z0, R) {
      frameR(g, hw, hd, 0.75, 0.5, '#8cc8b0');
      around(hw, hd, 0.75, 0.8, (x, z, i) => { for (let k = 0; k < 5; k++) disc(g, x + Math.cos(k * 1.257) * 0.1, z + Math.sin(k * 1.257) * 0.1, 0.07, k % 2 || i % 2 ? '#fff8f0' : '#f8b8c8'); disc(g, x, z, 0.05, '#e8c060'); });
      runner(g, 1.3, z0, hd, '#c8e4d4', '#d8b060', 0.1);
      RAIN.forEach((c, i) => box(g, -0.9 + i * 0.3, z0, 0.3, hd - z0, c));
    },
  },
  fuch: {
    opts: { style: 3, tile: 0.35, sheen: 0.06, grout: 0.14, vary: 0.08 }, base: '#dcc49a',
    paint(g, hw, hd, z0, R) {
      frameR(g, hw, hd, 0.7, 0.6, '#7a8a50');
      around(hw, hd, 0.7, 0.5, (x, z, i, side) => poly(g, side ? [[x - 0.25, z - 0.25], [x + 0.25, z], [x - 0.25, z + 0.25]] : [[x - 0.25, z + 0.25], [x, z - 0.25], [x + 0.25, z + 0.25]], i % 2 ? '#e8c878' : '#d8609a'));
      runner(g, 1.3, z0, hd, '#c8b080', '#8a6a40', 0.16);
      for (let z = z0 + 0.5, i = 0; z < hd; z += 0.75, i++) icon(g, 'fuch', i % 2 ? 0.4 : -0.4, z, 0.24, '#a07a50');
    },
  },
  saff: {
    opts: { style: 0, tile: 1.5, sheen: 0.16, grout: 0.1, vary: 0.03 }, base: '#e6e2dc',
    paint(g, hw, hd, z0, R) {
      frameR(g, hw, hd, 0.7, 0.4, '#5a5c6c'); frameR(g, hw, hd, 1.05, 0.08, '#f0a830');
      around(hw, hd, 0.7, 1.5, (x, z) => box(g, x - 0.12, z - 0.12, 0.24, 0.24, '#f0a830'));
      runner(g, 1.3, z0, hd, '#f4d8a0', '#e89a28', 0.2);
      for (let z = z0 + 0.6; z < hd; z += 0.9) stroke(g, [[-0.6, z + 0.25], [0, z - 0.15], [0.6, z + 0.25]], 0.12, '#e8b860');
    },
  },
  cin: {
    opts: { style: 0, tile: 0.8, sheen: 0.08, grout: 0.16, vary: 0.08 }, base: '#e8c8a8',
    paint(g, hw, hd, z0, R) {
      frameR(g, hw, hd, 0.7, 0.6, '#6a5458');
      const a = hw - 0.7, b = hd - 0.7, zig = (x0, z0_, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0_) / 0.4), h = z0_ === z1; return Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n + (h ? 0 : (i % 2 ? 0.14 : -0.14)), z0_ + ((z1 - z0_) * i) / n + (h ? (i % 2 ? 0.14 : -0.14) : 0)]); };
      for (const s of [-1, 1]) { stroke(g, zig(-a, s * b, a, s * b), 0.08, '#f08040'); stroke(g, zig(s * a, -b, s * a, b), 0.08, '#f08040'); }
      runner(g, 1.3, z0, hd, '#e0a080', '#c85838', 0.16);
      for (let z = z0 + 0.6; z < hd; z += 1.1) { diamond(g, 0, z, 0.42, '#58b8b8'); diamond(g, 0, z, 0.22, '#f8e0c0'); }
    },
  },
  ind: {
    opts: { style: 2, tile: 1.5, sheen: 0.18, grout: 0.1, vary: 0.04 }, base: '#ece8f0',
    paint(g, hw, hd, z0, R) {
      frameR(g, hw, hd, 0.7, 0.6, '#5a58b0'); frameR(g, hw, hd, 1.06, 0.07, '#d8a848'); frameR(g, hw, hd, 0.36, 0.07, '#d8a848');
      around(hw, hd, 0.7, 1.0, (x, z) => star(g, x, z, 0.22, 4, 0.4, '#e8c070'));
      runner(g, 1.4, z0, hd, '#b83a50', '#e0b050', 0.14);
      for (let z = z0 + 0.7; z < hd; z += 1.3) star(g, 0, z, 0.3, 5, 0.45, '#d86a70');
    },
  },
};

export const floorOpts = (key, dept) => (dept ? { style: 2, tile: 1.2, sheen: 0.2, grout: 0.08, vary: 0.03 } : FLOORS[key].opts);

export function centerFloor(T) {
  const F = FLOORS[T.key], hw = 8, hd = 6;
  return (g) => {
    box(g, -hw, -hd, 16, 12, F.base); F.paint(g, hw, hd, -2.9, rng(7));
    // halo around the medallion
    disc(g, 0, 1.1, 3.0, tint(T.main, 0xffffff, 0.72)); circ(g, 0, 1.1, 2.95, 0.1, tint(T.main, 0xffffff, 0.35));
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; disc(g, Math.cos(a) * 2.78, 1.1 + Math.sin(a) * 2.78, 0.07, i % 2 ? css(T.accent) : light(T.main, 0.3)); }
  };
}
export function martFloor(T) {
  const F = FLOORS[T.key], hw = 7, hd = 5.5;
  return (g) => {
    box(g, -hw, -hd, 14, 11, F.base);
    const soft = tint(T.main, 0xf4ece0, 0.7);
    box(g, -4.2, -4.6, 10.6, 1.0, soft); box(g, -4.2, -4.6, 1.2, 5.6, soft); box(g, 5.2, -4.6, 1.2, 7.4, soft);
    F.paint(g, hw, hd, -3.6, rng(9));
    // emblem in the open aisle
    disc(g, 3.3, 2.1, 1.05, light(T.main, 0.75)); circ(g, 3.3, 2.1, 1.0, 0.1, light(T.main, 0.25)); circ(g, 3.3, 2.1, 0.84, 0.04, css(T.accent));
    icon(g, T.key, 3.3, 2.1, 0.55, light(T.main, 0.2));
    circ(g, -2.7, 2.7, 1.25, 0.12, light(T.main, 0.45));
  };
}
export function deptFloor(g) {
  const hw = 7, hd = 5.5, jade = '#2f7a68', gold = '#d4a850';
  box(g, -hw, -hd, 14, 11, '#f2ebe0');
  for (let i = -7; i < 7; i++) for (let j = -6; j < 6; j++) if ((i + j) % 2 === 0) diamond(g, i + 0.5, j + 0.5, 0.5, '#e6dccb');
  for (let i = -7; i <= 7; i++) for (let j = -6; j <= 6; j++) diamond(g, i, j, 0.09, '#9ab8a8');
  frameR(g, hw, hd, 0.5, 0.5, jade); frameR(g, hw, hd, 0.82, 0.06, gold);
  // carpet runner
  box(g, -1.35, -3.4, 2.7, 9, gold); box(g, -1.25, -3.3, 2.5, 9, '#a83a58'); box(g, -1.05, -3.1, 2.1, 9, gold); box(g, -1.0, -3.05, 2.0, 9, '#b8445e');
  for (let z = -2.5; z < hd; z += 1.0) { diamond(g, 0, z, 0.3, '#c8607a'); diamond(g, 0, z, 0.12, gold); for (const s of [-1, 1]) diamond(g, s * 0.65, z + 0.5, 0.12, '#c8607a'); }
  // rainbow rosette
  const x = 3.3, z = 2.15;
  disc(g, x, z, 1.25, gold); disc(g, x, z, 1.18, jade); disc(g, x, z, 1.0, '#f6efe2');
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.fillStyle = RAIN[i % 6]; g.beginPath(); g.ellipse(x + Math.cos(a) * 0.6, z + Math.sin(a) * 0.6, 0.32, 0.12, a, 0, 7); g.fill(); }
  disc(g, x, z, 0.25, gold); disc(g, x, z, 0.16, jade);
  circ(g, -2.7, 2.7, 1.3, 0.16, jade); circ(g, -2.7, 2.7, 1.45, 0.05, gold);
  box(g, -4.1, -3.6, 0.9, 4.2, jade); g.strokeStyle = gold; g.lineWidth = 0.05; g.strokeRect(-4.0, -3.5, 0.7, 4.0);
}
