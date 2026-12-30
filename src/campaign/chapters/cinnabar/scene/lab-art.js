import { FONT } from '../../../../hd/rooms/civic/kit.js';
import { grad, fill, circ, ell, rr, text } from '../../../../hd/rooms/civic/paint.js';

// Painted boards, photographs and inlays for the Cinnabar Lab.

const HAND = '"Comic Sans MS", "Chalkboard SE", "Bradley Hand", "DejaVu Sans", cursive';
const hand = (g, s, x, y, size, c, o = {}) => text(g, s, x, y, size, c, { font: HAND, weight: 700, ...o });
const line = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
const scribble = (g, x, y, w, n, gap, c, R) => { for (let i = 0; i < n; i++) { g.fillStyle = c; g.fillRect(x, y + i * gap, w * (0.5 + R() * 0.5), Math.max(2, gap * 0.3)); } };
function spiral(g, x, y, r, c, lw, turns = 2.6) {
  const pts = []; for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * turns * 6.283, d = r * (0.05 + 0.95 * t * t); pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); }
  line(g, pts, c, lw);
}
function arrow(g, x0, y0, x1, y1, c, lw) {
  const a = Math.atan2(y1 - y0, x1 - x0), h = lw * 3.5;
  line(g, [[x0, y0], [x1, y1]], c, lw);
  line(g, [[x1 - Math.cos(a - 0.5) * h, y1 - Math.sin(a - 0.5) * h], [x1, y1], [x1 - Math.cos(a + 0.5) * h, y1 - Math.sin(a + 0.5) * h]], c, lw);
}

/** A doodled fox-like critter. */
function critter(g, x, y, s, body, ruff, kind) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const ink = '#4a3430';
  // tail
  if (kind === 'water') { ell(g, 34, 18, 26, 12, body, -0.5); poly(g, [[50, 6], [78, -22], [70, 6], [84, 18]], ruff); }
  else { ell(g, 36, 10, 28, 17, body, -0.7); ell(g, 50, -6, 13, 11, ruff, -0.7); }
  ell(g, 0, 26, 26, 24, body);
  for (const d of [-1, 1]) ell(g, d * 12, 46, 9, 7, body);
  // ears
  for (const d of [-1, 1]) {
    if (kind === 'water') poly(g, [[d * 20, -22], [d * 52, -34], [d * 46, -14], [d * 54, -4], [d * 22, -4]], ruff);
    else { poly(g, [[d * 8, -28], [d * 34, -66], [d * 30, -14]], body); poly(g, [[d * 16, -30], [d * 30, -54], [d * 26, -22]], ink); }
  }
  // ruff
  if (kind === 'thunder' || kind === 'water') { const p = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, r = i % 2 ? 22 : 36; p.push([Math.cos(a) * r, 10 + Math.sin(a) * r * 0.7]); } poly(g, p, ruff); }
  else for (let i = -2; i <= 2; i++) circ(g, i * 11, 12 + Math.abs(i) * -2, kind === 'fire' ? 17 : 13, ruff);
  ell(g, 0, -14, 30, 26, body);
  if (kind === 'fire') circ(g, 0, -38, 14, ruff);
  if (kind === 'water') poly(g, [[-8, -36], [0, -62], [8, -36]], '#3a5aa8');
  for (const d of [-1, 1]) { ell(g, d * 11, -14, 5, 7, ink); circ(g, d * 11 - 1.5, -17, 2, '#fff'); }
  ell(g, 0, -5, 3.5, 2.5, ink);
  g.restore();
}
function gemIcon(g, x, y, r, c, kind) {
  const p = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, k = 0.85 + ((i * 37) % 5) * 0.05; p.push([x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]); }
  poly(g, p, c); poly(g, p.slice(3, 7).concat([[x, y]]), 'rgba(255,255,255,.3)');
  g.fillStyle = 'rgba(255,250,220,.9)'; g.beginPath();
  if (kind === 'fire') { g.moveTo(x, y - r * 0.6); g.quadraticCurveTo(x + r * 0.6, y + r * 0.1, x, y + r * 0.5); g.quadraticCurveTo(x - r * 0.6, y + r * 0.1, x, y - r * 0.6); g.fill(); }
  else if (kind === 'water') { g.moveTo(x, y - r * 0.6); g.quadraticCurveTo(x + r * 0.7, y + r * 0.5, x, y + r * 0.5); g.quadraticCurveTo(x - r * 0.7, y + r * 0.5, x, y - r * 0.6); g.fill(); }
  else poly(g, [[x + r * 0.2, y - r * 0.6], [x - r * 0.35, y + r * 0.1], [x, y + r * 0.1], [x - r * 0.2, y + r * 0.6], [x + r * 0.35, y - r * 0.1], [x, y - r * 0.1]], '#fffbe0');
}

/** Whiteboard charting how stones change Eevee. */
export function board(g, w, h, R) {
  fill(g, w, h, grad(g, 0, 0, w, h, ['#fbfcf8', '#e6eeec']));
  g.fillStyle = 'rgba(120,140,160,.07)'; for (let i = 0; i < 8; i++) ell(g, R() * w, R() * h, 120, 30, 'rgba(120,140,160,.06)', R());
  const u = h / 600;
  g.save(); g.scale(u, u); const W = w / u;
  hand(g, 'EVOLUTION STUDY', 40, 52, 44, '#2a5a9a', { align: 'left' });
  line(g, [[40, 82], [420, 78]], '#2a5a9a', 5);
  critter(g, 150, 320, 1.9, '#b07a48', '#f4e2c0', 'base');
  hand(g, 'Eevee', 150, 450, 36, '#4a3430');
  const rows = [['fire', '#e8602a', 'Fire Stone', '#f08030', '#f8d878', 'Flareon'], ['water', '#3a90e0', 'Water Stone', '#5ab0e8', '#f4f0e0', 'Vaporeon'], ['thunder', '#e8b820', 'Thunder Stone', '#f4cc30', '#ffffff', 'Jolteon']];
  rows.forEach(([k, c, st, b, r, n], i) => {
    const y = 165 + i * 150;
    arrow(g, 270, 320 + (i - 1) * 50, 380, y, '#4a4a58', 5);
    gemIcon(g, 440, y - 10, 36, c, k);
    hand(g, '+ ' + st, 490, y - 10, 30, '#4a4a58', { align: 'left' });
    arrow(g, 700, y - 10, 760, y - 10, '#4a4a58', 5);
    critter(g, 830, y, 0.95, b, r, k);
    hand(g, n, 905, y, 32, c === '#e8b820' ? '#b88a10' : c, { align: 'left', max: W - 920 });
  });
  // pinned notes
  const note = (x, y, nw, nh, a, c, fn) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(-nw / 2 + 5, -nh / 2 + 6, nw, nh); g.fillStyle = c; g.fillRect(-nw / 2, -nh / 2, nw, nh); fn(); circ(g, 0, -nh / 2 + 10, 8, '#e04040'); g.restore(); };
  note(200, 535, 330, 96, -0.04, '#ffe680', () => { hand(g, 'Stop testing this on', 0, -8, 25, '#c03030', { max: 310 }); hand(g, 'the office Eevee!', 0, 24, 25, '#c03030', { max: 310 }); });
  note(560, 55, 150, 80, 0.06, '#a8e0f0', () => scribble(g, -55, -12, 110, 3, 16, '#3a6a8a', R));
  note(760, 52, 170, 76, -0.05, '#ffc0c8', () => { const p = []; for (let i = 0; i <= 20; i++) p.push([-70 + i * 7, 8 - Math.abs(Math.sin(i * 1.7)) * 26 * (i % 3 ? 0.5 : 1.3)]); line(g, p, '#a03a50', 3); });
  g.restore();
}

/** Faded sepia photograph: the founder shaking hands with a young Blaine. */
export function photo(g, w, h, R) {
  const S = ['#3e2a1c', '#6a4a30', '#9a7650', '#c4a47a', '#e6d2ac'];
  fill(g, w, h, grad(g, 0, 0, 0, h, [S[4], S[3]]));
  const u = h / 400; g.save(); g.scale(u, u); const W = w / u;
  // volcano and sea behind
  for (let i = 0; i < 6; i++) circ(g, W * 0.5 + i * 12, 70 - i * 14, 16 + i * 6, 'rgba(120,90,60,.25)');
  poly(g, [[W * 0.15, 250], [W * 0.44, 80], [W * 0.54, 80], [W * 0.85, 250]], S[2]);
  poly(g, [[W * 0.49, 80], [W * 0.54, 80], [W * 0.85, 250], [W * 0.55, 250]], 'rgba(80,55,35,.35)');
  g.fillStyle = S[2]; g.fillRect(0, 235, W, 60); g.fillStyle = S[3]; g.fillRect(0, 290, W, 120);
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(240,220,180,.5)'; g.fillRect(R() * W, 245 + R() * 40, 30, 3); }
  const man = (x, d, kind) => {
    g.save(); g.translate(x, 0); g.scale(d, 1);
    g.fillStyle = S[0]; g.fillRect(-34, 300, 28, 110); g.fillRect(6, 300, 28, 110);
    // coat
    poly(g, [[-48, 330], [-44, 200], [-20, 182], [20, 182], [44, 200], [50, 330]], S[4]);
    poly(g, [[-48, 330], [-44, 200], [-28, 190], [-26, 330]], 'rgba(120,90,60,.3)');
    poly(g, [[-12, 184], [14, 184], [2, 240]], S[2]);
    if (kind) poly(g, [[-2, 190], [6, 190], [8, 232], [2, 242], [-4, 232]], S[0]);
    line(g, [[2, 240], [2, 330]], S[2], 3);
    line(g, [[-40, 210], [-48, 290]], S[3], 20);
    // head
    g.fillStyle = S[3]; g.fillRect(-9, 165, 18, 22);
    ell(g, 4, 140, 34, 40, '#d8bc90');
    if (kind) { // bald, round glasses, moustache
      ell(g, -6, 112, 12, 6, 'rgba(255,245,220,.6)', -0.4);
      circ(g, 8, 138, 11, S[0]); circ(g, 30, 138, 9, S[0]); line(g, [[-28, 136], [0, 137]], S[0], 3);
      ell(g, 10, 160, 13, 6, S[4], 0.2); ell(g, 30, 160, 12, 6, S[4], -0.2);
    } else { // full head of hair and square spectacles
      g.fillStyle = S[1]; g.beginPath(); g.arc(2, 132, 38, Math.PI * 0.85, Math.PI * 2.05); g.quadraticCurveTo(10, 112, -14, 128); g.lineTo(-22, 160); g.fill();
      g.strokeStyle = S[0]; g.lineWidth = 3; g.strokeRect(2, 132, 18, 13); g.strokeRect(25, 132, 14, 13);
      g.beginPath(); g.arc(18, 156, 10, 0.2, 2.6); g.stroke();
    }
    // outstretched arm
    line(g, [[30, 210], [62, 262], [W * 0.17 - 12, 250]], S[3], 22); line(g, [[30, 208], [62, 258], [W * 0.17 - 14, 247]], S[4], 15);
    g.restore();
  };
  man(W * 0.33, 1, 0); man(W * 0.67, -1, 1);
  ell(g, W / 2, 250, 20, 14, '#c8a67a');
  g.restore();
  // age
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.65); v.addColorStop(0, 'rgba(90,60,30,0)'); v.addColorStop(1, 'rgba(70,45,25,.6)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) circ(g, R() * w, R() * h, R() * 3, 'rgba(255,240,210,.25)');
  line(g, [[w * 0.7, 0], [w * 0.66, h * 0.4], [w * 0.72, h]], 'rgba(255,240,215,.35)', 2);
  poly(g, [[w, h * 0.78], [w, h], [w * 0.84, h]], '#2a1a10'); poly(g, [[w, h * 0.74], [w, h * 0.78], [w * 0.84, h], [w * 0.81, h]], 'rgba(150,90,40,.6)');
}

export const card = (a, b, c = '#1f7a80') => (g, w, h) => {
  fill(g, w, h, '#fbf3e0'); g.fillStyle = c; g.fillRect(-4, -4, w + 8, h * 0.5);
  text(g, a, w / 2, h * 0.26, h * 0.32, '#fff4dc', { max: w * 0.9, spacing: 0.04 });
  text(g, b, w / 2, h * 0.73, h * 0.24, '#5a4a40', { font: FONT.sans, weight: 700, max: w * 0.9 });
};

export function title(g, w, h) {
  fill(g, w, h, grad(g, 0, 0, 0, h, ['#2a9aa0', '#1a6a78']));
  g.strokeStyle = '#f4d890'; g.lineWidth = h * 0.05; g.beginPath(); g.roundRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8, h * 0.2); g.stroke();
  for (const x of [h * 0.6, w - h * 0.6]) { circ(g, x, h / 2, h * 0.28, '#f4d890'); spiral(g, x, h / 2, h * 0.22, '#1a6a78', h * 0.05); }
  text(g, 'CINNABAR LAB', w / 2, h / 2 + h * 0.03, h * 0.58, '#fff6e0', { max: w - h * 2.3, spacing: 0.06, shadow: 'rgba(10,50,60,.6)' });
}

/** Round floor inlay with an ammonite spiral. */
export function inlay(g, w) {
  const c = w / 2;
  fill(g, w, w, '#1f7a80');
  circ(g, c, c, c * 0.97, '#e0a850'); circ(g, c, c, c * 0.93, '#237f88'); circ(g, c, c, c * 0.72, '#f0e2c4');
  for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.283; g.save(); g.translate(c, c); g.rotate(a); poly(g, [[c * 0.75, 0], [c * 0.82, -c * 0.05], [c * 0.9, 0], [c * 0.82, c * 0.05]], i % 2 ? '#7fd0c8' : '#f08a5a'); g.restore(); }
  ring(g, c, c, c * 0.68, '#e0a850', c * 0.02);
  // ammonite: a tapering spiral band cut into chambers
  const at = (t) => { const a = t * 13 + 0.6, d = c * 0.46 * Math.exp((t - 1) * 2.6); return [c + Math.cos(a) * d, c + Math.sin(a) * d, d * 0.36, a]; };
  const N = 160;
  for (const pass of [0, 1]) for (let i = 0; i <= N; i++) {
    const [x, y, r] = at(i / N);
    circ(g, x, y, r + (pass ? 0 : c * 0.018), pass ? (Math.floor(i / 8) % 2 ? '#e6b27a' : '#d99a62') : '#8a5a3a');
  }
  for (let i = 40; i <= N; i += 8) { const [x, y, r, a] = at(i / N); line(g, [[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]], 'rgba(138,90,58,.75)', c * 0.012); }
}

/** Hazard ring around the chamber. */
export function pad(g, w) {
  const c = w / 2;
  fill(g, w, w, '#3a4a5a');
  circ(g, c, c, c, '#f0b840');
  g.fillStyle = '#3a4a5a';
  for (let i = 0; i < 36; i++) { const a = (i / 36) * 6.283; g.beginPath(); g.arc(c, c, c, a, a + 0.087); g.arc(c, c, c * 0.92, a + 0.14, a + 0.053, true); g.fill(); }
  circ(g, c, c, c * 0.92, '#5a8a90');
  for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283, r0 = c * (i % 4 ? 0.86 : 0.82); line(g, [[c + Math.cos(a) * r0, c + Math.sin(a) * r0], [c + Math.cos(a) * c * 0.9, c + Math.sin(a) * c * 0.9]], '#e8f4f0', 3); }
}

/** Mural of the ancient sea. */
export function ancientSea(g, w, h, R) {
  fill(g, w, h, grad(g, 0, 0, 0, h, ['#7ad8d8', '#2a8ab0', '#1a4a80']));
  for (let i = 0; i < 7; i++) { const x = R() * w; poly(g, [[x, 0], [x + 50, 0], [x + 160, h], [x + 40, h]], 'rgba(255,255,230,.1)'); }
  g.fillStyle = '#e0c890'; g.beginPath(); g.moveTo(-5, h + 5); for (let x = -5; x <= w + 10; x += 10) g.lineTo(x, h * 0.82 + Math.sin(x * 0.02) * 10); g.lineTo(w + 10, h + 5); g.fill();
  for (let i = 0; i < 9; i++) { const x = R() * w, hh = h * (0.25 + R() * 0.35), p = []; for (let k = 0; k <= 8; k++) p.push([x + Math.sin(k + i) * 8, h * 0.88 - (k / 8) * hh]); line(g, p, i % 2 ? '#3a9a6a' : '#5ab070', 10); }
  for (let i = 0; i < 5; i++) { const x = (i + 0.5) * w / 5; for (let k = -2; k <= 2; k++) line(g, [[x, h * 0.9], [x + k * 14, h * 0.78], [x + k * 22, h * 0.7 + Math.abs(k) * 8]], i % 2 ? '#f07a6a' : '#f0a050', 8); }
  const naut = (x, y, r) => {
    for (let k = 0; k < 6; k++) line(g, [[x - r * 0.3, y + r * 0.4], [x - r * (0.9 + (k % 2) * 0.3), y + r * (0.3 + k * 0.16)], [x - r * 1.4, y + r * (0.5 + k * 0.2)]], '#6ac0f0', r * 0.2);
    ell(g, x - r * 0.4, y + r * 0.45, r * 0.55, r * 0.4, '#6ac0f0');
    circ(g, x + r * 0.15, y, r, '#f0e0b8'); spiral(g, x + r * 0.15, y, r * 0.85, '#b08a60', r * 0.12);
    for (const d of [0, 0.35]) { ell(g, x - r * (0.7 - d), y + r * 0.45, r * 0.1, r * 0.18, '#fff'); circ(g, x - r * (0.7 - d), y + r * 0.47, r * 0.06, '#223'); }
  };
  naut(w * 0.3, h * 0.38, h * 0.17); naut(w * 0.78, h * 0.28, h * 0.11);
  const crab = (x, y, r) => {
    for (let k = -2; k <= 2; k++) line(g, [[x + k * r * 0.3, y], [x + k * r * 0.4, y + r * 0.4]], '#e8c040', r * 0.14);
    g.fillStyle = '#a86a3a'; g.beginPath(); g.ellipse(x, y + r * 0.15, r, r * 0.8, 0, Math.PI, 0); g.fill();
    ell(g, x, y + r * 0.15, r * 0.8, r * 0.2, '#2a2028');
    for (const d of [-1, 1]) ell(g, x + d * r * 0.35, y + r * 0.15, r * 0.08, r * 0.13, '#ff6a7a');
    ell(g, x - r * 0.3, y - r * 0.35, r * 0.25, r * 0.1, 'rgba(255,230,190,.5)', -0.4);
  };
  crab(w * 0.62, h * 0.76, h * 0.15);
  for (let i = 0; i < 20; i++) ring(g, R() * w, R() * h * 0.8, 3 + R() * 6, 'rgba(255,255,255,.5)', 2);
}

/** Cross-section chart of the volcano. */
export function volcanoChart(g, w, h, R) {
  fill(g, w, h, '#f6ecd4');
  text(g, 'CINNABAR CALDERA', w / 2, h * 0.1, h * 0.1, '#7a3a2a', { max: w * 0.8 });
  ['#c8a078', '#a87a5a', '#8a5e4a', '#6a4a44'].forEach((c, i) => poly(g, [[w * (0.08 + i * 0.04), h * 0.75], [w * 0.44, h * (0.28 + i * 0.1)], [w * 0.56, h * (0.28 + i * 0.1)], [w * (0.92 - i * 0.04), h * 0.75]], c));
  g.fillStyle = '#6a4a44'; g.fillRect(w * 0.05, h * 0.74, w * 0.9, h * 0.2);
  g.fillStyle = '#5ab0d8'; g.fillRect(w * 0.05, h * 0.66, w * 0.12, h * 0.09); g.fillRect(w * 0.83, h * 0.66, w * 0.12, h * 0.09);
  ell(g, w / 2, h * 0.85, w * 0.16, h * 0.07, '#f06a2a'); poly(g, [[w * 0.47, h * 0.85], [w * 0.48, h * 0.28], [w * 0.52, h * 0.28], [w * 0.53, h * 0.85]], '#f06a2a');
  line(g, [[w / 2, h * 0.55], [w * 0.66, h * 0.46]], '#f06a2a', h * 0.03);
  ell(g, w / 2, h * 0.85, w * 0.09, h * 0.035, '#ffc040');
  for (let i = 0; i < 5; i++) circ(g, w / 2 + i * w * 0.03, h * (0.25 - i * 0.015), h * (0.03 + i * 0.006), 'rgba(120,110,120,.6)');
  for (const [y, s] of [[0.3, -1], [0.45, -1], [0.36, 1]]) { line(g, [[w / 2 + s * w * 0.1, h * (y + 0.1)], [w / 2 + s * w * 0.25, h * y]], '#5a4a40', 2); scribble(g, w / 2 + s * w * 0.27 - (s < 0 ? w * 0.14 : 0), h * y - 6, w * 0.14, 2, h * 0.035, '#7a6a60', R); }
}

/** Fossil anatomy plate. */
export function plate(g, w, h, R) {
  fill(g, w, h, '#efe2c4');
  g.strokeStyle = '#8a6a48'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20);
  const ink = '#6a4a30';
  circ(g, w * 0.5, h * 0.36, w * 0.3, '#dcc49a'); ring(g, w * 0.5, h * 0.36, w * 0.3, ink, 4); spiral(g, w * 0.5, h * 0.36, w * 0.28, ink, 4);
  for (let i = 0; i < 16; i++) { const a = i * 0.39; line(g, [[w / 2 + Math.cos(a) * w * 0.2, h * 0.36 + Math.sin(a) * w * 0.2], [w / 2 + Math.cos(a) * w * 0.29, h * 0.36 + Math.sin(a) * w * 0.29]], ink, 2); }
  g.fillStyle = '#c8a478'; g.beginPath(); g.ellipse(w / 2, h * 0.78, w * 0.26, h * 0.13, 0, Math.PI, 0); g.fill(); g.stroke();
  scribble(g, w * 0.2, h * 0.84, w * 0.6, 3, h * 0.035, '#9a8068', R);
}

/** Seismic readout printout. */
export function seismic(g, w, h, R) {
  fill(g, w, h, '#fdfaf2');
  g.fillStyle = 'rgba(230,120,120,.25)'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 1);
  for (let r = 0; r < 3; r++) { const p = []; for (let x = 0; x <= w; x += 4) { const k = Math.exp(-(((x / w - 0.3 - r * 0.2) * 8) ** 2)); p.push([x, h * (0.2 + r * 0.3) + (R() - 0.5) * h * (0.03 + k * 0.25)]); } line(g, p, ['#2a4a8a', '#c03a3a', '#2a8a6a'][r], 2); }
}

export function banner(g, w, h) {
  fill(g, w, h, '#1f8a90');
  g.fillStyle = '#f4c860'; g.fillRect(w * 0.08, 0, w * 0.06, h); g.fillRect(w * 0.86, 0, w * 0.06, h);
  circ(g, w / 2, h * 0.4, w * 0.3, '#fbf0d8'); spiral(g, w / 2, h * 0.4, w * 0.24, '#e8704a', w * 0.06);
  rr(g, w * 0.3, h * 0.66, w * 0.4, h * 0.03, 3, '#f4c860');
}

/** Woven runner with a wave border. */
export const runner = (a, b, d) => (g, w, h) => {
  fill(g, w, h, a);
  const m = Math.min(w, h);
  g.strokeStyle = b; g.lineWidth = m * 0.04; g.strokeRect(m * 0.08, m * 0.08, w - m * 0.16, h - m * 0.16);
  g.strokeStyle = d; g.lineWidth = m * 0.02; g.strokeRect(m * 0.15, m * 0.15, w - m * 0.3, h - m * 0.3);
  const long = w > h, L = long ? w : h, n = Math.max(1, Math.round((L - m * 0.3) / (m * 0.6)));
  for (let i = 0; i < n; i++) {
    const t = m * 0.15 + ((i + 0.5) / n) * (L - m * 0.3), x = long ? t : w / 2, y = long ? h / 2 : t, r = m * 0.2;
    poly(g, [[x, y - r], [x + r, y], [x, y + r], [x - r, y]], d); poly(g, [[x, y - r * 0.6], [x + r * 0.6, y], [x, y + r * 0.6], [x - r * 0.6, y]], b); circ(g, x, y, r * 0.2, a);
  }
  g.fillStyle = 'rgba(0,0,0,.05)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
};
