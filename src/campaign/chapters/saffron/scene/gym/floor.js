import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { toon, QUALITY } from '../../../../../hd/shared.js';
import { canvasTexture } from '../../../../../hd/town/tex.js';
import { GYM, AT } from '../../layout/gym.js';
import { C, STATE_GLSL, themeOf, lipOf, glc, PI, TAU } from './core.js';

// Inlaid floors: each island is painted once into a shared atlas, with a second atlas marking
// gold inlay (R) and glowing channels (G, B).

const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const rgba = (c, a) => { const v = typeof c === 'string' ? parseInt(c.slice(1), 16) : c; return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`; };
const GOLD = '#d8a650', GOLD2 = '#f0cc80';

/** Draws the same path on the colour and mask layers. */
class Pen {
  constructor(g, m, R) { this.g = g; this.m = m; this.R = R; for (const c of [g, m]) { c.lineCap = 'round'; c.lineJoin = 'round'; } }
  both(f) { f(this.g); f(this.m); }
  save() { this.both((c) => c.save()); }
  restore() { this.both((c) => c.restore()); }
  tr(x, y, a = 0, s = 1) { this.both((c) => { c.translate(x, y); c.rotate(a); c.scale(s, s); }); }
  mask(kind, k = 1) { const v = Math.round(255 * k); return kind === 'gold' ? `rgb(${v},0,0)` : kind === 'glow' ? `rgb(0,${v},0)` : kind === 'glow2' ? `rgb(0,0,${v})` : 'rgb(0,0,0)'; }
  fill(path, col, kind, k = 1) {
    this.g.fillStyle = col; this.g.beginPath(); path(this.g); this.g.fill('evenodd');
    if (kind !== undefined) { this.m.fillStyle = this.mask(kind, k); this.m.beginPath(); path(this.m); this.m.fill('evenodd'); }
  }
  line(path, col, w, kind, k = 1) {
    this.g.strokeStyle = col; this.g.lineWidth = w; this.g.beginPath(); path(this.g); this.g.stroke();
    if (kind !== undefined) { this.m.strokeStyle = this.mask(kind, k); this.m.lineWidth = w; this.m.beginPath(); path(this.m); this.m.stroke(); }
  }
  gold(path, w = 0.07) { this.line(path, 'rgba(15,8,40,.55)', w + 0.07); this.line(path, GOLD, w, 'gold'); }
  goldF(path) { this.line(path, 'rgba(15,8,40,.55)', 0.08); this.fill(path, GOLD, 'gold'); }
  glow(path, col, w = 0.06, kind = 'glow', k = 1) { this.line(path, rgba(col, 0.12), w * 3); this.line(path, hex(col), w, kind, k); }
  glowF(path, col, kind = 'glow', k = 1) { this.fill(path, hex(col), kind, k); }
  each(n, f, a0 = 0) { for (let i = 0; i < n; i++) { this.save(); this.tr(0, 0, a0 + (i / n) * TAU); f(i); this.restore(); } }
}

const circ = (x, y, r) => (c) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
const arcP = (x, y, r, a0, a1) => (c) => { c.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r); c.arc(x, y, r, a0, a1); };
const poly = (pts, close = true) => (c) => { pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); };
const seg = (x0, y0, x1, y1) => (c) => { c.moveTo(x0, y0); c.lineTo(x1, y1); };
const starP = (x, y, n, r0, r1, rot = -PI / 2) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i / (n * 2)) * TAU, r = i % 2 ? r1 : r0; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }));
const spark = (x, y, r) => (c) => { c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.closePath(); };
const diamond = (x, y, w, h) => poly([[x, y - h], [x + w, y], [x, y + h], [x - w, y]]);
const petal = (r0, r1, w) => (c) => { const m = (r0 + r1) / 2; c.moveTo(0, -r0); c.quadraticCurveTo(w, -m, 0, -r1); c.quadraticCurveTo(-w, -m, 0, -r0); c.closePath(); };
const crescent = (x, y, r, off = 0.42, k = 0.82) => (c) => {
  // outer circle minus an inner circle shifted toward +x
  const d = r * off, r2 = r * k, ix = (d * d + r * r - r2 * r2) / (2 * d), a = Math.acos(ix / r), b = Math.acos((ix - d) / r2);
  c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.arc(x, y, r, a, TAU - a); c.arc(x + d, y, r2, TAU - b, b, true); c.closePath();
};
const almond = (x, y, w, h) => (c) => { c.moveTo(x - w, y); c.quadraticCurveTo(x, y - h * 2, x + w, y); c.quadraticCurveTo(x, y + h * 2, x - w, y); c.closePath(); };
const spiral = (x, y, r0, r1, turns, a0 = 0, dir = 1) => poly(Array.from({ length: 81 }, (_, i) => { const t = i / 80, a = a0 + t * turns * TAU * dir, r = r0 + (r1 - r0) * t; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), false);
const wedge = (r0, r1, a0, a1) => (c) => { c.arc(0, 0, r1, a0, a1); c.arc(0, 0, r0, a1, a0, true); c.closePath(); };

function glyph(P, x, y, s, col, kind) {
  const R = P.R, pts = [[0, -1], [0.6, -0.4], [-0.6, -0.4], [0.5, 0.4], [-0.5, 0.4], [0, 1], [0, 0]];
  const path = [pts[0], pts[5]];
  P.line(poly(path.map(([a, b]) => [x + a * s, y + b * s]), false), col, s * 0.2, kind, 0.4);
  const n = 2 + ((R() * 2) | 0);
  for (let i = 0; i < n; i++) {
    const a = pts[(R() * 7) | 0], b = pts[(R() * 7) | 0];
    if (a !== b) P.line(seg(x + a[0] * s, y + a[1] * s, x + b[0] * s, y + b[1] * s), col, s * 0.2, kind, 0.4);
  }
  if (R() < 0.5) P.line(circ(x, y - s * 0.1, s * 0.45), col, s * 0.18, kind, 0.4);
}

// ---------------------------------------------------------------- emblems, drawn in a unit-ish disc of radius r
const EMBLEMS = {
  gate(P, r, T) {
    // an arched doorway with a keyhole and rays
    P.each(16, (i) => P.line(seg(0, -r * 0.62, 0, -r * (i % 2 ? 0.8 : 0.95)), rgba(T.pale, 0.35), 0.05));
    const arch = (w, h, b) => (c) => { c.moveTo(-w, b); c.lineTo(-w, -h + w); c.arc(0, -h + w, w, PI, 0); c.lineTo(w, b); c.closePath(); };
    P.fill(arch(r * 0.46, r * 0.78, r * 0.62), T.deep, 'none');
    P.gold(arch(r * 0.46, r * 0.78, r * 0.62), 0.12);
    P.glow(arch(r * 0.36, r * 0.68, r * 0.54), T.glow, 0.06);
    P.gold(arch(r * 0.27, r * 0.59, r * 0.46), 0.05);
    const key = (c) => { c.arc(0, -r * 0.14, r * 0.13, PI * 0.68, PI * 2.32); c.lineTo(r * 0.12, r * 0.3); c.lineTo(-r * 0.12, r * 0.3); c.closePath(); };
    P.glowF(key, T.glow2, 'glow2', 0.9); P.gold(key, 0.04);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P.goldF(diamond(s * r * (0.6 + i * 0.1), r * 0.1, 0.08, 0.3 - i * 0.07));
    P.goldF(spark(0, -r * 0.9, r * 0.1));
  },
  moon(P, r, T) {
    P.each(8, (i) => {
      const y = -r * 0.8, q = r * 0.09;
      P.fill(circ(0, y, q), T.deep, 'none');
      const ph = i / 8;
      if (i === 0) P.glowF(circ(0, y, q * 0.9), T.glow2, 'glow2', 0.7);
      else if (i !== 4) { P.save(); P.tr(0, y, ph < 0.5 ? 0 : PI); P.fill(crescent(0, 0, q * 0.9, 0.3 + Math.abs(Math.sin(ph * TAU)) * 0.5, 0.9), '#dfe8ff', 'glow2', 0.4); P.restore(); }
      P.gold(circ(0, y, q), 0.035);
    }, PI);
    P.save(); P.tr(-r * 0.05, 0, -0.6);
    const cr = crescent(0, 0, r * 0.58, 0.45, 0.84);
    P.fill(cr, '#c8d8ff', 'glow2', 0.28); P.gold(cr, 0.08);
    P.line(arcP(0, 0, r * 0.5, PI * 0.6, PI * 1.4), rgba(T.deep, 0.5), 0.05);
    P.restore();
    P.glowF(spark(r * 0.2, -r * 0.12, r * 0.2), T.glow, 'glow', 1);
    P.goldF(spark(r * 0.4, r * 0.14, r * 0.08)); P.goldF(spark(r * 0.02, -r * 0.4, r * 0.06)); P.goldF(spark(r * 0.12, r * 0.24, r * 0.06));
  },
  comet(P, r, T) {
    // head to the south-west, tail streaming east-north-east toward the way on
    P.save(); P.tr(0, 0, -PI / 6);
    const hx = -r * 0.42;
    for (let i = -3; i <= 3; i++) {
      const len = r * (1.3 - Math.abs(i) * 0.16), y0 = i * r * 0.05, y1 = i * r * 0.17 - r * 0.05;
      const tail = (c) => { c.moveTo(hx, y0 - 0.09); c.quadraticCurveTo(hx + len * 0.5, y0 + (y1 - y0) * 0.3 - r * 0.12, hx + len, y1); c.quadraticCurveTo(hx + len * 0.5, y0 + (y1 - y0) * 0.3 - r * 0.02, hx, y0 + 0.09); c.closePath(); };
      if (i % 2) P.goldF(tail); else P.glowF(tail, i ? T.glow2 : T.glow, i ? 'glow2' : 'glow', 0.8);
    }
    P.fill(circ(hx, 0, r * 0.27), T.deep, 'none'); P.gold(circ(hx, 0, r * 0.27), 0.08);
    P.glowF(circ(hx, 0, r * 0.2), T.glow, 'glow', 0.7);
    P.fill(starP(hx, 0, 8, r * 0.24, r * 0.1, 0), '#e8f8ff', 'glow', 1);
    for (const [x, y, s] of [[0.3, 0.55, 0.1], [-0.1, -0.6, 0.08], [0.55, -0.5, 0.07], [-0.5, 0.5, 0.07], [-0.6, -0.45, 0.09]]) P.goldF(spark(x * r, y * r, s * r));
    P.restore();
  },
  eye(P, r, T) {
    P.each(24, (i) => { if (i % 2) P.line(seg(0, -r * 0.7, 0, -r * 0.92), GOLD, 0.05, 'gold'); else P.glowF(diamond(0, -r * 0.82, 0.07, 0.3), T.glow2, 'glow2', 0.7); });
    P.line(poly([[0, -r * 0.72], [r * 0.66, r * 0.42], [-r * 0.66, r * 0.42]]), rgba(GOLD, 0.6), 0.05, 'gold', 0.5);
    const e = almond(0, 0, r * 0.72, r * 0.36);
    P.fill(e, '#e6d4f4', 'none'); P.gold(e, 0.11);
    P.fill(circ(0, 0, r * 0.27), T.deep, 'none');
    P.each(16, () => P.glow(seg(0, -r * 0.12, 0, -r * 0.24), T.glow, 0.05, 'glow', 0.8));
    P.gold(circ(0, 0, r * 0.27), 0.06);
    P.fill(circ(0, 0, r * 0.12), '#14082c', 'none'); P.glowF(circ(-r * 0.05, -r * 0.05, r * 0.035), 0xffffff, 'glow', 1);
    for (let i = -3; i <= 3; i++) { const x = i * r * 0.17, y = -r * 0.36 * (1 - (x / (r * 0.72)) ** 2) - 0.12; P.gold(seg(x, y, x * 1.2, y - r * (0.16 - Math.abs(i) * 0.025)), 0.06); }
    P.glow((c) => { c.moveTo(r * 0.1, r * 0.4); c.quadraticCurveTo(r * 0.12, r * 0.62, r * 0.3, r * 0.6); c.quadraticCurveTo(r * 0.4, r * 0.55, r * 0.32, r * 0.5); }, T.glow, 0.07);
    P.gold(seg(-r * 0.05, r * 0.4, -r * 0.12, r * 0.64), 0.07);
  },
  star(P, r, T) {
    P.line(starP(0, 0, 8, r * 0.95, r * 0.4, -PI / 2 + PI / 8), rgba(T.pale, 0.5), 0.04);
    // faceted compass rose
    for (const [n, a, b, rot, c1, c2] of [[4, 0.72, 0.2, -PI / 4, T.pale, T.base2], [4, 0.95, 0.24, -PI / 2, GOLD2, '#b07a2c']]) {
      for (let i = 0; i < n; i++) {
        const an = rot + (i / n) * TAU, tip = [Math.cos(an) * r * a, Math.sin(an) * r * a];
        const l = [Math.cos(an - PI / 4) * r * b, Math.sin(an - PI / 4) * r * b], q = [Math.cos(an + PI / 4) * r * b, Math.sin(an + PI / 4) * r * b];
        const kind = c1 === GOLD2 ? 'gold' : 'none';
        P.fill(poly([[0, 0], l, tip]), c1, kind); P.fill(poly([[0, 0], tip, q]), c2, kind, 0.6);
        P.line(poly([[0, 0], l, tip, q]), 'rgba(15,8,40,.6)', 0.03);
      }
    }
    P.glow(circ(0, 0, r * 0.5), T.glow, 0.05, 'glow', 0.8);
    P.fill(circ(0, 0, r * 0.16), T.deep, 'none'); P.gold(circ(0, 0, r * 0.16), 0.06); P.glowF(spark(0, 0, r * 0.13), T.glow, 'glow');
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8 + 0.2; P.glowF(circ(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, 0.07), T.glow, 'glow'); }
  },
  mirror(P, r, T) {
    P.each(12, (i) => {
      const a = TAU / 12;
      P.fill(poly([[0, 0], [0, -r], [Math.sin(a / 2) * r * 0.62, -Math.cos(a / 2) * r * 0.62]]), i % 2 ? '#8c9ce0' : '#7080c8', 'none');
      P.fill(poly([[0, 0], [0, -r], [-Math.sin(a / 2) * r * 0.62, -Math.cos(a / 2) * r * 0.62]]), i % 2 ? '#3a4488' : '#4a58a0', 'none');
      P.line(poly([[0, 0], [0, -r], [Math.sin(a / 2) * r * 0.62, -Math.cos(a / 2) * r * 0.62]]), 'rgba(220,235,255,.5)', 0.025);
    });
    const oval = (w, h) => (c) => c.ellipse(0, -r * 0.12, w, h, 0, 0, TAU);
    P.goldF(poly([[-0.12, r * 0.3], [0.12, r * 0.3], [0.18, r * 0.8], [0, r * 0.92], [-0.18, r * 0.8]]));
    const gr = P.g.createLinearGradient(-r * 0.4, -r * 0.6, r * 0.4, r * 0.4); gr.addColorStop(0, '#c8f0ff'); gr.addColorStop(0.5, '#6a8ce0'); gr.addColorStop(1, '#b088e8');
    P.fill(oval(r * 0.4, r * 0.52), gr, 'glow', 0.18); P.gold(oval(r * 0.4, r * 0.52), 0.13);
    P.glow(oval(r * 0.33, r * 0.45), T.glow, 0.035, 'glow', 0.8);
    P.fill(poly([[-r * 0.2, -r * 0.1], [r * 0.05, -r * 0.42], [r * 0.14, -r * 0.38], [-r * 0.16, r * 0.02]]), 'rgba(255,255,255,.6)');
    P.fill(poly([[-r * 0.1, r * 0.08], [r * 0.16, r * -0.26], [r * 0.19, -r * 0.2], [-r * 0.07, r * 0.13]]), 'rgba(255,255,255,.45)');
    P.glowF(spark(0, -r * 0.74, r * 0.12), T.glow2, 'glow2');
  },
  dream(P, r, T) {
    for (let i = 0; i < 3; i++) P.glow(spiral(0, 0, r * 0.15, r * 0.92, 1.1, (i / 3) * TAU), i % 2 ? T.glow2 : T.glow, 0.07, i % 2 ? 'glow2' : 'glow', 0.7);
    const cloud = (x, y, s) => (c) => { for (const [a, b, q] of [[-0.5, 0.1, 0.3], [-0.15, -0.1, 0.42], [0.3, 0, 0.34], [0.6, 0.15, 0.22], [0, 0.18, 0.3]]) { c.moveTo(x + (a + q) * s, y + b * s); c.arc(x + a * s, y + b * s, q * s, 0, TAU); } };
    P.save(); P.tr(0, -r * 0.15, -PI / 2 + 0.3);
    const cr = crescent(0, 0, r * 0.48, 0.5, 0.85); P.fill(cr, '#ffe0f4', 'glow', 0.3); P.gold(cr, 0.07); P.restore();
    P.line(arcP(-r * 0.02, -r * 0.02, r * 0.1, 0.3, 2.6), T.deep, 0.06, 'none');
    const cl = cloud(r * 0.05, r * 0.42, r * 0.6);
    P.g.fillStyle = '#e8c8f8'; P.g.beginPath(); cl(P.g); P.g.fill(); P.m.fillStyle = '#000'; P.m.beginPath(); cl(P.m); P.m.fill();
    // drifting Zs
    [[0.35, -0.45, 0.1], [0.52, -0.62, 0.13]].forEach(([x, y, s]) => P.gold(poly([[x * r - s * r, y * r - s * r], [x * r + s * r, y * r - s * r], [x * r - s * r, y * r + s * r], [x * r + s * r, y * r + s * r]], false), 0.07));
  },
  secret(P, r, T) {
    P.each(7, () => { P.line(petal(r * 0.3, r * 0.95, r * 0.3), rgba(T.pale, 0.4), 0.04); P.glowF(circ(0, -r * 0.7, 0.07), T.glow, 'glow', 0.8); });
    P.gold(poly(Array.from({ length: 7 }, (_, i) => { const a = ((i * 3) / 7) * TAU - PI / 2; return [Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9]; })), 0.04);
    P.fill(circ(0, 0, r * 0.42), T.deep, 'none'); P.gold(circ(0, 0, r * 0.42), 0.07);
    // a closed eye
    P.glow((c) => { c.moveTo(-r * 0.3, -r * 0.05); c.quadraticCurveTo(0, r * 0.22, r * 0.3, -r * 0.05); }, T.glow, 0.08);
    for (let i = -2; i <= 2; i++) { const x = i * r * 0.11, y = r * 0.08 - Math.abs(i) * r * 0.025 * (1 + Math.abs(i) * 0.5); P.glow(seg(x, y, x * 1.25, y + r * 0.12), T.glow, 0.05); }
    P.glowF(diamond(0, -r * 0.2, 0.1, 0.2), T.glow2, 'glow2');
  },
  sun(P, r, T) {
    // the Marsh Badge: concentric golden rings inside a sunburst
    P.each(32, (i) => {
      const long = i % 2 === 0;
      const ray = long ? (c) => { c.moveTo(-0.22, -r * 0.55); c.quadraticCurveTo(0.25, -r * 0.75, 0, -r * 0.98); c.quadraticCurveTo(-0.05, -r * 0.75, 0.22, -r * 0.55); c.closePath(); } : poly([[-0.14, -r * 0.56], [0, -r * 0.8], [0.14, -r * 0.56]]);
      if (long) P.goldF(ray); else P.glowF(ray, T.glow, 'glow', 0.85);
    });
    P.fill(circ(0, 0, r * 0.56), T.deep, 'none');
    for (const [a, b] of [[0.44, 0.54], [0.26, 0.35]]) { P.fill((c) => { circ(0, 0, r * b)(c); circ(0, 0, r * a)(c); }, GOLD, 'gold'); P.line(circ(0, 0, r * (a + b) / 2), GOLD2, 0.06); }
    P.glow(circ(0, 0, r * 0.395), T.glow, 0.08); P.glow(circ(0, 0, r * 0.215), T.glow2, 0.07, 'glow2');
    P.goldF(circ(0, 0, r * 0.16)); P.fill(circ(0, 0, r * 0.1), GOLD2, 'gold');
    P.each(12, () => P.fill(circ(0, -r * 0.49, 0.06), T.deep, 'none'));
  },
};

// ---------------------------------------------------------------- outer fields
function field(P, o, T, r0, r1) {
  const R = P.R, s = o.sigil;
  if (s === 'mirror') {
    const n = 16, rows = 3;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const a0 = ((i + (j % 2) * 0.5) / n) * TAU, a1 = a0 + TAU / n, q0 = r0 + ((r1 - r0) * j) / rows, q1 = r0 + ((r1 - r0) * (j + 1)) / rows;
      const p = (a, q) => [Math.cos(a) * q, Math.sin(a) * q];
      P.fill(poly([p(a0, q0), p(a1, q0), p((a0 + a1) / 2, q1)]), rgba(T.pale, 0.08 + R() * 0.16));
      P.line(poly([p(a0, q0), p((a0 + a1) / 2, q1), p(a1, q0)], false), 'rgba(200,225,255,.28)', 0.03);
    }
  } else if (s === 'dream' || s === 'comet') {
    const n = s === 'dream' ? 12 : 18;
    P.each(n, (i) => {
      const q = (r1 - r0) * 0.7, da = TAU / n, ex = Math.sin(da) * r1 * 0.97 + q, ez = -Math.cos(da) * r1 * 0.97;
      const sw = (c) => { c.moveTo(0, -r0); c.quadraticCurveTo(r0 * 0.1, -(r0 + r1) / 2, q, -r1 * 0.97); c.lineTo(ex, ez); c.quadraticCurveTo(Math.sin(da) * (r0 + r1) / 2 + r0 * 0.1, -Math.cos(da) * (r0 + r1) / 2, Math.sin(da) * r0, -Math.cos(da) * r0); c.closePath(); };
      P.fill(sw, i % 2 ? rgba(T.base2, 1) : rgba(T.deep, 0.4));
    });
    for (const f of [0.33, 0.66]) P.line(circ(0, 0, r0 + (r1 - r0) * f), 'rgba(10,8,40,.35)', 0.035);
    P.each(n, (i) => {
      const sw = (c) => { c.moveTo(0, -r0); c.quadraticCurveTo(r0 * 0.1, -(r0 + r1) / 2, (r1 - r0) * 0.7, -r1 * 0.97); };
      P.line(sw, rgba(T.pale, 0.3), 0.05);
      if (i % 3 === 0) P.glow(sw, T.glow, 0.035, 'glow', 0.45);
      P.fill(spark(0.5, -(r0 + r1) / 2, 0.14), rgba(GOLD2, 0.7), 'gold', 0.6);
    });
  } else if (s === 'star' || s === 'moon' || s === 'secret') {
    // star chart inlaid in alternating panels
    const panels = s === 'secret' ? 14 : 16, mid = (r0 + r1) / 2;
    for (let i = 0; i < panels; i++) {
      const a0 = (i / panels) * TAU, w = wedge(r0, r1, a0, a0 + TAU / panels);
      P.fill(w, i % 2 ? rgba(T.base2, 0.95) : rgba(T.deep, 0.35)); P.line(w, 'rgba(10,8,40,.5)', 0.04);
    }
    P.fill((c) => { circ(0, 0, r1)(c); circ(0, 0, r1 - 0.45)(c); }, rgba(T.deep, 0.6));
    P.line(circ(0, 0, r1 - 0.45), rgba(GOLD, 0.7), 0.04, 'gold', 0.5);
    P.each(64, (i) => P.line(seg(0, -(r1 - 0.45), 0, -(r1 - (i % 4 ? 0.3 : 0.12))), rgba(GOLD, 0.6), 0.03));
    P.line(circ(0, 0, mid), rgba(T.pale, 0.3), 0.03);
    P.line(circ(0, 0, r0 + 0.6), rgba(T.pale, 0.3), 0.03);
    if (s === 'moon') P.each(16, (i) => { P.save(); P.tr(0, -(r0 + 0.6), PI / 2); P.fill(crescent(0, 0, 0.16, 0.5, 0.85), rgba(GOLD2, 0.8), 'gold', 0.6); P.restore(); });
    else P.each(panels, () => P.fill(diamond(0, -(r0 + 0.6), 0.08, 0.16), rgba(GOLD2, 0.8), 'gold', 0.6));
    const groups = s === 'secret' ? 4 : 6;
    P.each(groups, () => {
      let x = -0.9, y = -(r0 + 0.5 + R() * (r1 - r0 - 1)); const pts = [[x, y]];
      for (let i = 0; i < 4; i++) { x += 0.35 + R() * 0.3; y = Math.max(-r1 + 0.4, Math.min(-r0 - 0.4, y + (R() - 0.5) * 1.1)); pts.push([x, y]); }
      P.line(poly(pts, false), rgba(T.pale, 0.55), 0.035, 'glow2', 0.25);
      for (const [a, b] of pts) P.glowF(spark(a, b, 0.12 + R() * 0.1), T.glow, 'glow', 0.7);
    }, 0.3);
    for (let i = 0; i < 70; i++) { const a = R() * TAU, q = r0 + R() * (r1 - r0); P.fill(circ(Math.cos(a) * q, Math.sin(a) * q, 0.02 + R() * 0.03), rgba('#ffffff', 0.25 + R() * 0.4)); }
  } else {
    // concentric masonry with inlaid petals
    const rows = Math.max(2, Math.round((r1 - r0) / 1.1));
    for (let j = 0; j < rows; j++) {
      const q0 = r0 + ((r1 - r0) * j) / rows, q1 = r0 + ((r1 - r0) * (j + 1)) / rows, n = Math.round((q0 * TAU) / 1.5);
      for (let i = 0; i < n; i++) {
        const a0 = ((i + (j % 2) * 0.5) / n) * TAU, w = wedge(q0, q1, a0, a0 + TAU / n);
        P.fill(w, (i + j) % 2 ? rgba(T.base2, 0.9) : rgba(T.deep, 0.18 + R() * 0.15));
        P.line(w, 'rgba(16,10,48,.45)', 0.035);
      }
    }
    const n = s === 'sun' ? 24 : 12;
    P.each(n, (i) => {
      P.fill(petal(r0 + 0.1, r0 + (r1 - r0) * 0.62, 0.55), rgba(T.deep, 0.55));
      P.line(petal(r0 + 0.1, r0 + (r1 - r0) * 0.62, 0.55), rgba(GOLD, 0.75), 0.04, 'gold', 0.6);
      P.glowF(diamond(0, -(r0 + (r1 - r0) * 0.32), 0.08, 0.22), i % 2 ? T.glow2 : T.glow, i % 2 ? 'glow2' : 'glow', 0.6);
    }, PI / n);
  }
}

function paint(P, o) {
  const T = themeOf(o), R = o.rad + lipOf(o), g = P.g, sun = o.sigil === 'sun';
  g.fillStyle = T.base; g.fillRect(-R - 1, -R - 1, R * 2 + 2, R * 2 + 2);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, rgba(T.pale, 0.22)); gr.addColorStop(0.6, rgba(T.base2, 0.3)); gr.addColorStop(1, rgba(T.deep, 0.6));
  g.fillStyle = gr; g.fillRect(-R, -R, R * 2, R * 2);

  const edge = o.rad - 0.55, inner = sun ? 4.4 : o.rad * 0.5;
  if (sun) {
    field(P, o, T, 3.2, edge);
    P.fill(circ(0, 0, 7.2), rgba(T.pale, 0.16));
    P.each(16, (i) => { P.fill(petal(4.2, 7.0, 0.9), i % 2 ? rgba(T.pale, 0.18) : rgba(T.deep, 0.3)); P.line(petal(4.2, 7.0, 0.9), rgba(GOLD, 0.55), 0.04, 'gold', 0.4); });
    P.fill((c) => { circ(0, 0, 9.6)(c); circ(0, 0, 7.2)(c); }, rgba(T.deep, 0.45));
    P.each(48, (i) => P.line(seg(0, -7.3, 0, i % 2 ? -7.6 : -7.9), rgba(GOLD, 0.6), 0.04, 'gold', 0.4));
    P.glow(circ(0, 0, 9.85), T.glow, 0.05, 'glow', 0.6);
    // processional way from the landing to Sabrina
    const sz = AT.sabrina[1] - o.z;
    P.fill(poly([[-1.5, sz], [1.5, sz], [1.5, edge], [-1.5, edge]]), '#6a2a78', 'none');
    for (const s of [-1, 1]) { P.gold(seg(s * 1.5, sz, s * 1.5, edge), 0.12); P.line(seg(s * 1.3, sz, s * 1.3, edge), rgba(GOLD2, 0.6), 0.04, 'gold', 0.5); }
    for (let z = sz + 3; z < edge; z += 1.6) { P.line(diamond(0, z, 0.6, 0.75), rgba(GOLD, 0.8), 0.05, 'gold', 0.6); P.glowF(diamond(0, z, 0.25, 0.38), T.glow, 'glow', 0.5); }
    // great orbit rings
    for (const q of [7.2, 9.6]) P.line(circ(0, 0, q), rgba(GOLD, 0.8), 0.08, 'gold', 0.7);
    P.each(8, (i) => { if (i === 4 || i === 0) return; P.fill(circ(0, -8.4, 0.5), T.deep, 'none'); P.gold(circ(0, -8.4, 0.5), 0.06); P.glowF(i % 2 ? circ(0, -8.4, 0.25) : spark(0, -8.4, 0.36), i % 2 ? T.glow2 : T.glow, i % 2 ? 'glow2' : 'glow', 0.7); });
    // Sabrina's mark
    P.fill(circ(0, sz, 2.3), '#cbb8f4', 'none');
    P.fill(circ(0, sz, 2.3), rgba(T.base2, 0.2));
    P.gold(circ(0, sz, 2.3), 0.14); P.glow(circ(0, sz, 2.0), T.glow, 0.07);
    P.save(); P.tr(0, sz); P.each(12, () => P.fill(petal(0.9, 1.85, 0.3), rgba(T.deep, 0.35))); P.gold(circ(0, 0, 0.85), 0.06); P.restore();
    P.save(); P.tr(0, 2.6);
  } else field(P, o, T, inner, edge);

  // medallion
  const mr = inner;
  P.fill(circ(0, 0, mr), T.deep, 'none');
  const mg = g.createRadialGradient(0, 0, 0, 0, 0, mr); mg.addColorStop(0, rgba(T.base2, 0.9)); mg.addColorStop(1, rgba(T.deep, 0));
  g.fillStyle = mg; g.beginPath(); g.arc(0, 0, mr, 0, TAU); g.fill();
  (EMBLEMS[o.sigil] || EMBLEMS.star)(P, mr * 0.9, T);
  P.gold(circ(0, 0, mr), 0.13); P.line(circ(0, 0, mr - 0.2), rgba(GOLD, 0.7), 0.035, 'gold', 0.6);
  P.glow(circ(0, 0, mr + 0.2), T.glow, 0.05, 'glow', 0.7);
  if (sun) P.restore();

  // border band of runes
  P.fill((c) => { circ(0, 0, R + 0.5)(c); circ(0, 0, edge)(c); }, T.deep, 'none');
  P.gold(circ(0, 0, edge), 0.12); P.line(circ(0, 0, edge + 0.95), rgba(GOLD, 0.8), 0.05, 'gold', 0.6);
  const n = Math.round((edge * TAU) / 0.9);
  P.each(n, (i) => {
    if (i % 6 === 0) P.goldF(diamond(0, -(edge + 0.48), 0.16, 0.3));
    else glyph(P, 0, -(edge + 0.48), 0.17, hex(T.glow), 'glow');
  });
  P.each(n, () => P.fill(circ(0, -(edge + 1.15), 0.05), rgba(GOLD, 0.6), 'gold', 0.5));

  if (o.sigil === 'gate') {
    // runner toward the exit
    P.fill(poly([[-1.3, mr + 0.3], [1.3, mr + 0.3], [1.3, R + 0.2], [-1.3, R + 0.2]]), '#7a2c80', 'none');
    for (const s of [-1, 1]) P.gold(seg(s * 1.3, mr + 0.3, s * 1.3, R + 0.2), 0.1);
  }

  // sockets under the warp tiles
  for (const p of GYM.pads) {
    if (p.from !== o.id || p.secret || p.shortcut) continue;
    const x = p.at[0] - o.x, z = p.at[1] - o.z;
    P.fill(circ(x, z, 1.45), T.deep, 'none'); P.gold(circ(x, z, 1.45), 0.07);
  }
}

export function buildFloors(u) {
  const cell = QUALITY.low ? 512 : QUALITY.k < 0.8 ? 640 : 896, N = 4, ROWS = 3, W = cell * N, H = cell * ROWS;
  const mk = (f) => { const c = document.createElement('canvas'); c.width = W * f; c.height = H * f; return c; };
  // thousands of small strokes rasterize faster on a CPU-backed canvas
  const cc = mk(1), mc = mk(0.5), g = cc.getContext('2d', { willReadFrequently: true }), m = mc.getContext('2d', { willReadFrequently: true });
  m.fillStyle = '#000'; m.fillRect(0, 0, W, W); g.fillStyle = '#2a2466'; g.fillRect(0, 0, W, W);

  // the sanctum takes a 2x2 block in the corner
  const slots = []; for (let j = 0; j < ROWS; j++) for (let i = 0; i < N; i++) if (i > 1 || j > 1) slots.push([i, j, 1]);
  const pos = [], nor = [], uv = [], loc = [], c1 = [], c2 = [], idx = [];
  const col = new THREE.Color();
  GYM.list.forEach((o, oi) => {
    const [ci, cj, cs] = o.sigil === 'sun' ? [0, 0, 2] : slots.shift();
    const R = o.rad + lipOf(o), size = cell * cs, k = (size / 2 - 4) / R, cx = ci * cell + size / 2, cy = cj * cell + size / 2;
    for (const [c, f] of [[g, 1], [m, 0.5]]) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(ci * cell * f, cj * cell * f, size * f, size * f); c.clip(); c.setTransform(k * f, 0, 0, k * f, cx * f, cy * f); }
    paint(new Pen(g, m, rng(17 + oi * 31)), o);
    g.restore(); m.restore();
    const T = themeOf(o), a = col.set(T.glow).toArray(), b = col.set(T.glow2).toArray();
    const base = pos.length / 3, n = 72;
    const vert = (x, z) => { pos.push(o.x + x, 0, o.z + z); nor.push(0, 1, 0); uv.push((cx + x * k) / W, 1 - (cy + z * k) / H); loc.push(x, z, o.rad, o.sigil === 'sun' ? 1 : 0); c1.push(...a); c2.push(...b); };
    vert(0, 0);
    for (let i = 0; i <= n; i++) { const t = (i / n) * TAU; vert(Math.cos(t) * R, Math.sin(t) * R); if (i) idx.push(base, base + i + 1, base + i); }
  });
  const geo = new THREE.BufferGeometry();
  const at = (n, a, s) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  at('position', pos, 3); at('normal', nor, 3); at('uv', uv, 2); at('aL', loc, 4); at('aC1', c1, 3); at('aC2', c2, 3); geo.setIndex(idx);
  const map = canvasTexture(cc), mask = new THREE.CanvasTexture(mc); mask.anisotropy = 4;

  const mat = toon({
    map, key: 'saff-gym-floor', soft: 0.3, amb: 1.1,
    uniforms: { ...u, uMask: { value: mask } },
    vhead: 'attribute vec4 aL; attribute vec3 aC1; attribute vec3 aC2; varying vec4 vL; varying vec3 vC1; varying vec3 vC2;',
    vert: 'vL = aL; vC1 = aC1; vC2 = aC2;',
    fhead: `uniform sampler2D uMask; varying vec4 vL; varying vec3 vC1; varying vec3 vC2; ${STATE_GLSL}`,
    frag: /* glsl */`
      vec3 mk = texture2D(uMask, vMapUv).rgb;
      float n1 = texture2D(uNoise, vHdW.xz*.09).r, n2 = texture2D(uNoise, vHdW.xz*.21).g;
      float vein = 1. - smoothstep(0., .05, abs(sin((vHdW.x*.7 + vHdW.z)*1.6 + n2*9.)));
      diffuseColor.rgb *= mix((.9 + n1*.2)*(1. + vein*.12), 1., mk.r);
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec2 q = vL.xy; float r = length(q), an = atan(q.y, q.x);
      float sun = vL.w, wake = uMood.x*sun, clk = mix(uTime, uMood.w, sun);
      float wave = gWave(vHdW.xz), land = gLand(vHdW.xz);
      float fr = 1. - max(Vw.y, 0.);
      // polished sheen
      float st = vHdW.x*.3 - vHdW.z*.45 + Vw.x*2. + (n1 - .5)*.8;
      float sh = smoothstep(.6, 1., sin(st*1.2))*.6 + smoothstep(.85, 1., sin(st*2.7 + 1.))*.4;
      outgoingLight += mix(vC1, vec3(.6, .6, 1.), .6)*(.05*sh + .16*fr*fr*fr)*(.4 + .6*hdShadow);
      // gold inlay catches the light
      float glint = smoothstep(.75, 1., sin(vHdW.x*.5 + vHdW.z*.35 - uTime*.8 + Vw.x*3.)*.5 + .5);
      outgoingLight = mix(outgoingLight, outgoingLight*1.05 + diffuseColor.rgb*(.1 + glint*.4), mk.r);
      // energy travels through the channels
      float flow = .5 + .5*sin(r*1.4 - clk*1.8);
      float sweep = smoothstep(.7, 1., sin(an*2. - clk*.9)*.5 + .5);
      float e = .35 + .4*flow + .5*sweep + wake*(.7 + flow*.8) + wave*2. + land*2.;
      vec3 g1 = mix(vC1, ${glc(0x50c8ff)}, uMood.y*sun*.85), g2 = mix(vC2, ${glc(0xffc860)}, uMood.y*sun*.8);
      outgoingLight = mix(outgoingLight, g1*(.55 + e), min(1., mk.g*1.1)*.9);
      outgoingLight = mix(outgoingLight, g2*(.55 + e), min(1., mk.b*1.1)*.9);
      outgoingLight += ${glc(C.pink)}*wave*(.15 + mk.r*.8) + ${glc(0xc080ff)}*land*(.18 + mk.r);
      // awakened sanctum: rings of force roll outward
      if (wake > .01) {
        float ring = smoothstep(.85, 1., sin(length(q - vec2(0., -4.))*1.6 - uMood.w*5.)*.5 + .5);
        float rays = smoothstep(.6, 1., sin(atan(q.y + 4., q.x)*16. + uMood.w)*.5 + .5)*smoothstep(2., 6., length(q - vec2(0., -4.)));
        outgoingLight += ${glc(C.magenta)}*wake*(ring*.35 + rays*.06 + mk.r*.35);
      }
      outgoingLight = gHaze(outgoingLight, vHdW);
    `,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
  return mesh;
}
