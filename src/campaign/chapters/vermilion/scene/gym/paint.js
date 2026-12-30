import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { canvasTexture } from '../../../../../hd/town/tex.js';
import { FONT } from '../../../../../hd/rooms/civic/kit.js';
import * as P from '../../../../../hd/rooms/civic/paint.js';
import { CANS, BARRIER } from '../../layout/gym.js';
import { BOLT } from './props.js';

export const DECK = { hw: 15, z0: -23, z1: 21 };
export const ARENA = { x: 0, z: -12.6, r: 5.0 };

const TAU = Math.PI * 2;
function boltPath(g, x, y, s, sx = 1) { g.beginPath(); BOLT.forEach(([a, b], i) => (i ? g.lineTo(x + a * s * sx, y - b * s) : g.moveTo(x + a * s * sx, y - b * s))); g.closePath(); }
function starPath(g, x, y, r, k = 8, inner = 0.7) { g.beginPath(); for (let i = 0; i < k * 2; i++) { const a = (i / (k * 2)) * TAU - Math.PI / 2, q = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }
function octPath(g, x, y, r) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8, q = r / Math.cos(Math.PI / 8); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }

function canvas(ppm) {
  const c = document.createElement('canvas'); c.width = Math.round(DECK.hw * 2 * ppm); c.height = Math.round((DECK.z1 - DECK.z0) * ppm);
  const g = c.getContext('2d'); g.setTransform(ppm, 0, 0, ppm, DECK.hw * ppm, -DECK.z0 * ppm);
  return [c, g];
}
function hazard(g, x, z, w, d, a = '#e8a81c', b = '#23262f', st = 0.5) {
  g.save(); g.beginPath(); g.rect(x, z, w, d); g.clip();
  g.fillStyle = a; g.fillRect(x, z, w, d); g.fillStyle = b; g.beginPath();
  for (let i = -d - st; i < w + st; i += st) { g.moveTo(x + i, z + d); g.lineTo(x + i + st / 2, z + d); g.lineTo(x + i + st / 2 + d, z); g.lineTo(x + i + d, z); g.closePath(); }
  g.fill(); g.restore();
}
function grate(g, x, z, w, d) {
  g.fillStyle = '#1c2029'; g.fillRect(x, z, w, d);
  g.fillStyle = '#4a5262';
  if (w > d) for (let i = x + 0.05; i < x + w; i += 0.2) g.fillRect(i, z, 0.09, d); else for (let i = z + 0.05; i < z + d; i += 0.2) g.fillRect(x, i, w, 0.09);
  g.strokeStyle = '#2a2f3a'; g.lineWidth = 0.08; g.strokeRect(x, z, w, d);
}
function stencil(g, s, x, z, size, col, rot = 0) {
  g.save(); g.translate(x, z); g.rotate(rot); g.scale(0.02, 0.02);
  P.text(g, s, 0, 0, size / 0.02, col, { spacing: 0.08 }); g.restore();
}

/** Conduits from each column of cans to the barrier. */
const RUNS = [0, 1, 2, 3, 4].map((c) => {
  const x = CANS[c][0], k = Math.abs(c - 2), tx = (c - 2) * 0.8, zz = -1.9 - (2 - k) * 0.4;
  return [[x, CANS[10 + c][1]], [x, zz + 0.6], [x - Math.sign(x) * 0.6, zz], [tx + Math.sign(x) * 0.6, zz], [tx, zz - 0.6], [tx, BARRIER.z]];
});
function runs(g, col, lw, cap = 'round') { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = cap; for (const r of RUNS) { g.beginPath(); r.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); } }

export function deckTextures(ppm = 40) {
  const [c, g] = canvas(ppm), [mc, m] = canvas(ppm / 2), R = rng(4);
  const W = DECK.hw, Z0 = DECK.z0, D = DECK.z1 - DECK.z0;
  const mask = (r, gg, b) => `rgb(${r * 255 | 0},${gg * 255 | 0},${b * 255 | 0})`;
  const both = (fill, mk, fn) => { g.fillStyle = fill; g.strokeStyle = fill; fn(g); m.fillStyle = mk; m.strokeStyle = mk; fn(m); };
  const PAINT = mask(0.35, 0.5, 0), GLOW = mask(0, 0.3, 1), FLAT = mask(0, 0.6, 0);

  g.fillStyle = '#3a404c'; g.fillRect(-W, Z0, W * 2, D);
  m.fillStyle = mask(1, 0.6, 0); m.fillRect(-W, Z0, W * 2, D);
  // walkable deck, lighter
  g.fillStyle = '#66707e'; g.fillRect(-11, -5, 22, 23.5); g.fillRect(-3, -7, 6, 2);
  g.fillStyle = '#5a6478'; g.fillRect(-9.2, -18.5, 18.4, 11.5);
  // oil stains and wear
  for (let i = 0; i < 50; i++) P.glow(g, (R() - 0.5) * 22, -5 + R() * 23, 0.6 + R() * 1.8, i % 4 ? 'rgba(20,22,30,.25)' : 'rgba(120,70,40,.18)');
  // tyre tracks and scorch marks
  g.strokeStyle = 'rgba(25,25,30,.16)'; g.lineWidth = 0.3;
  for (const o of [0, 1.6]) { g.beginPath(); g.moveTo(-10 + o, 18); g.bezierCurveTo(-9 + o, 12, -4 + o, 14, -3 + o, 9); g.stroke(); }
  for (const [x, z] of [[-7.5, -3.2], [6, -3.6], [8, 15.5], [-8.5, 11.5]]) for (let i = 0; i < 9; i++) { const a = R() * TAU, l = 0.5 + R() * 0.9; g.strokeStyle = 'rgba(15,15,20,.3)'; g.lineWidth = 0.06; g.beginPath(); g.moveTo(x, z); g.lineTo(x + Math.cos(a) * l * 0.5 + 0.1, z + Math.sin(a) * l * 0.5); g.lineTo(x + Math.cos(a) * l, z + Math.sin(a) * l); g.stroke(); }

  // edge grates and hazard border
  for (const s of [-1, 1]) {
    const x = s < 0 ? -10.9 : 10.2;
    grate(g, x, -4.8, 0.7, 22.6); m.fillStyle = FLAT; m.fillRect(x, -4.8, 0.7, 22.6);
    both('#d9a020', PAINT, (q) => q.fillRect(s < 0 ? -10.05 : 9.93, -4.6, 0.12, 22.2));
  }
  // can field
  both('#4c5870', mask(1, 0.9, 0), (q) => q.fillRect(-9.1, -1.2, 18.2, 10.8));
  // checker of service bays
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) { g.fillStyle = 'rgba(20,26,44,.22)'; g.fillRect(-9 + i * 3.6, -1.2 + j * 3.6, 3.6, 3.6); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = -5.4 + i * 3.6, z = 2.4 + j * 3.6; grate(g, x - 0.4, z - 0.4, 0.8, 0.8); m.fillStyle = FLAT; m.fillRect(x - 0.4, z - 0.4, 0.8, 0.8); }
  for (const [x, z, w, d] of [[-9.3, -1.4, 18.6, 0.3], [-9.3, 9.5, 18.6, 0.3], [-9.3, -1.1, 0.3, 10.6], [9.0, -1.1, 0.3, 10.6]]) { hazard(g, x, z, w, d); m.fillStyle = PAINT; m.fillRect(x, z, w, d); }
  // lane dashes
  g.fillStyle = 'rgba(230,225,210,.35)';
  for (let i = 0; i < 4; i++) { const x = -5.4 + i * 3.6; for (let z = -0.6; z < 9; z += 1.2) g.fillRect(x - 0.05, z, 0.1, 0.6); }
  // conduits
  runs(g, '#1e222c', 0.4); runs(m, FLAT, 0.4); runs(g, '#b8781c', 0.14); runs(m, mask(0, 0.3, 0.6), 0.14);
  g.setLineDash([0.1, 1.1]); runs(g, '#6a7488', 0.46, 'butt'); g.setLineDash([]);
  // pads under the cans
  CANS.forEach(([x, z], i) => {
    P.glow(g, x, z, 1.5, 'rgba(10,12,20,.5)');
    both('#262c3a', FLAT, (q) => { octPath(q, x, z, 0.9); q.fill(); });
    both('#e0a520', PAINT, (q) => { q.lineWidth = 0.09; octPath(q, x, z, 0.82); q.stroke(); });
    both('#6a7488', FLAT, (q) => { octPath(q, x, z, 0.68); q.fill(); });
    g.fillStyle = 'rgba(10,12,20,.55)'; g.beginPath(); g.arc(x, z, 0.5, 0, TAU); g.fill();
    stencil(g, String(i + 1).padStart(2, '0'), x + 1.25, z + 1.2, 0.42, 'rgba(235,225,200,.55)');
  });

  // approach from the entrance
  both('#4e5a44', mask(0.5, 0.3, 0), (q) => q.fillRect(-1.6, 9.8, 3.2, 9));
  for (const s of [-1, 1]) both('#e0a520', PAINT, (q) => q.fillRect(s * 1.6 - 0.08, 9.8, 0.16, 9));
  for (let i = 0; i < 5; i++) {
    const z = 10.8 + i * 1.25;
    both(i % 2 ? '#c8961e' : '#e8b020', PAINT, (q) => { q.lineWidth = 0.26; q.lineJoin = 'miter'; q.beginPath(); q.moveTo(-0.9, z + 0.45); q.lineTo(0, z - 0.15); q.lineTo(0.9, z + 0.45); q.stroke(); });
  }
  // muster markings either side
  for (const s of [-1, 1]) {
        both('#5c6650', mask(0.7, 0.3, 0), (q) => q.fillRect(s * 6 - 2.6, 10.6, 5.2, 4.8));
    g.strokeStyle = 'rgba(230,225,210,.4)'; g.lineWidth = 0.1; g.setLineDash([0.6, 0.4]); g.strokeRect(s * 6 - 2.6, 10.6, 5.2, 4.8); g.setLineDash([]);
    stencil(g, s < 0 ? 'A' : 'B', s * 6 + s * 1.9, 11.3, 0.8, 'rgba(240,180,40,.7)');
    g.fillStyle = 'rgba(230,225,210,.22)'; starPath(g, s * 6, 13.0, 1.6, 5, 0.42); g.fill();
    g.strokeStyle = 'rgba(230,225,210,.25)'; g.lineWidth = 0.14; g.beginPath(); g.arc(s * 6, 13.0, 1.9, 0, TAU); g.stroke();
  }
  for (const s of [-1, 1]) stencil(g, 'DANGER', s * 5.6, -3.75, 0.7, 'rgba(240,180,40,.85)');
  // barrier threshold
  hazard(g, -3.4, -5.0, 6.8, 0.5); m.fillStyle = PAINT; m.fillRect(-3.4, -5.0, 6.8, 0.5);
  hazard(g, -3, -7.3, 6, 0.4); m.fillStyle = PAINT; m.fillRect(-3, -7.3, 6, 0.4);
  for (const s of [-1, 1]) { hazard(g, s < 0 ? -11 : 3.4, -5, 7.6, 0.35, '#c8961e'); m.fillStyle = PAINT; m.fillRect(s < 0 ? -11 : 3.4, -5, 7.6, 0.35); }
  // exit mat
  both('#2a2e38', FLAT, (q) => q.fillRect(-1.4, 16.6, 2.8, 1.4));
  hazard(g, -1.4, 17.7, 2.8, 0.3);

  // ---------- arena ----------
  const { x: ax, z: az, r } = ARENA;
  both('#3e4a3a', mask(0.6, 0.4, 0), (q) => q.fillRect(-8.6, -17.8, 17.2, 10.6));
  both('#e0a520', PAINT, (q) => { q.lineWidth = 0.14; q.strokeRect(-8.3, -17.5, 16.6, 10.0); });
  // radiating spokes
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + TAU / 32;
    g.save(); g.beginPath(); g.rect(-8.2, -17.4, 16.4, 9.8); g.clip();
    g.strokeStyle = 'rgba(20,24,20,.35)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(ax + Math.cos(a) * r, az + Math.sin(a) * r); g.lineTo(ax + Math.cos(a) * 12, az + Math.sin(a) * 12); g.stroke(); g.restore();
  }
  // battle court outline
  both('#e8e0c8', PAINT, (q) => { q.lineWidth = 0.12; q.strokeRect(-6.6, -16.9, 13.2, 8.6); q.fillRect(-6.6, az - 0.06, 13.2, 0.12); });
  g.save(); octPath(g, ax, az, r + 0.1); g.clip(); hazard(g, ax - 6, az - 6, 12, 12, '#e8a81c', '#23262f', 0.8); g.restore();
  m.fillStyle = PAINT; octPath(m, ax, az, r + 0.1); m.fill();
  both('#2a3246', mask(0.25, 1, 0), (q) => { octPath(q, ax, az, r - 0.35); q.fill(); });
  both('#ffc830', GLOW, (q) => { q.lineWidth = 0.1; octPath(q, ax, az, r - 0.6); q.stroke(); });
  both('#36405a', mask(0.25, 1, 0), (q) => { q.beginPath(); q.arc(ax, az, 3.7, 0, TAU); q.fill(); });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    g.strokeStyle = i % 3 ? 'rgba(200,210,230,.35)' : '#e0a520'; g.lineWidth = i % 3 ? 0.06 : 0.12;
    g.beginPath(); g.moveTo(ax + Math.cos(a) * 3.75, az + Math.sin(a) * 3.75); g.lineTo(ax + Math.cos(a) * 4.2, az + Math.sin(a) * 4.2); g.stroke();
  }
  both('#c8861e', PAINT, (q) => { starPath(q, ax, az, 3.5, 8, 0.7); q.fill(); });
  both('#e8a828', PAINT, (q) => { starPath(q, ax, az, 3.1, 8, 0.7); q.fill(); });
  both('#2a3246', FLAT, (q) => { octPath(q, ax, az, 1.95); q.fill(); });
  both('#ffc830', GLOW, (q) => { q.lineWidth = 0.1; octPath(q, ax, az, 1.75); q.stroke(); });
  both('#ffd040', mask(0, 0.3, 0.7), (q) => { boltPath(q, ax, az, 1.35, 1.2); q.fill(); });
  // trainer marks
  for (const s of [-1, 1]) for (const e of [-1, 1]) both('#e0a520', PAINT, (q) => { boltPath(q, e * 5.7, az + s * 3.2, 0.6, 1.2); q.fill(); });

  const map = canvasTexture(c), mk = canvasTexture(mc); mk.colorSpace = THREE.NoColorSpace;
  return { map, mask: mk };
}

// ---------------------------------------------------------------- signs
export function gymSign(g, w, h) {
  P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#2c3446', '#1a1f2c']));
  hazard(g, 0, 0, w, h * 0.12, '#f0b020', '#1a1f2c', h * 0.3); hazard(g, 0, h * 0.88, w, h * 0.12, '#f0b020', '#1a1f2c', h * 0.3);
  g.fillStyle = '#ffcc30'; for (const x of [h * 0.55, w - h * 0.55]) { boltPath(g, x, h / 2, h * 0.32); g.fill(); }
  P.text(g, 'VERMILION GYM', w / 2, h / 2 + 4, h * 0.52, '#ffd040', { max: w - h * 2.2, spacing: 0.06, shadow: '#a04a10' });
}
export function plaque(lines, bg = '#c8963e', fg = '#3a2410') {
  return (g, w, h) => {
    P.fill(g, w, h, P.grad(g, 0, 0, w, h, [bg, '#e8c070', bg]));
    g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    lines.forEach((l, i) => P.text(g, l, w / 2, (h * (i + 1)) / (lines.length + 1), h * (i ? 0.17 : 0.22), fg, { max: w * 0.84, font: i ? FONT.sans : FONT.logo, weight: i ? 800 : 400 }));
  };
}
export function danger(label = 'DANGER', sub = 'HIGH VOLTAGE') {
  return (g, w, h) => {
    P.fill(g, w, h, '#f4ecd8');
    P.fill(g, w, h * 0.3, '#d03a2a');
    P.text(g, label, w / 2, h * 0.16, h * 0.22, '#fff', { max: w * 0.9, spacing: 0.05 });
    g.fillStyle = '#f0b020'; g.strokeStyle = '#22252e'; g.lineWidth = 6; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(w * 0.2, h * 0.4); g.lineTo(w * 0.34, h * 0.88); g.lineTo(w * 0.06, h * 0.88); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#22252e'; boltPath(g, w * 0.2, h * 0.7, h * 0.15); g.fill();
    const [a, b] = sub.split(' ');
    P.text(g, a, w * 0.67, h * 0.53, h * 0.2, '#22252e', { max: w * 0.56 }); P.text(g, b || '', w * 0.67, h * 0.76, h * 0.2, '#22252e', { max: w * 0.56 });
  };
}
export function poster(kind) {
  return (g, w, h) => {
    const R = rng(kind + 3);
    if (kind === 0) {
      P.fill(g, w, h, '#e8d8b0');
      g.fillStyle = '#d8b878'; for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(w / 2, h * 0.45); g.arc(w / 2, h * 0.45, h, i * 0.3927, i * 0.3927 + 0.196); g.fill(); }
      g.fillStyle = '#5a6a38'; starPath(g, w / 2, h * 0.45, w * 0.4, 8, 0.72); g.fill();
      g.fillStyle = '#f0a020'; g.strokeStyle = '#2a2a20'; g.lineWidth = 8; boltPath(g, w / 2, h * 0.45, w * 0.36, 1.2); g.stroke(); g.fill();
      g.fillStyle = '#b83a2a'; g.fillRect(0, h * 0.78, w, h * 0.22);
      P.text(g, 'STAY CHARGED!', w / 2, h * 0.89, h * 0.1, '#fff0d0', { max: w * 0.9 });
      P.text(g, 'THUNDER SQUAD', w / 2, h * 0.08, h * 0.075, '#3a3a28', { max: w * 0.9 });
    } else if (kind === 1) {
      P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#1e2a48', '#3a4a78']));
      for (let i = 0; i < 20; i++) P.circ(g, R() * w, R() * h * 0.6, 2, '#fff');
      // a round electric fellow
      P.circ(g, w / 2, h * 0.45, w * 0.3, '#f4f0e8'); g.fillStyle = '#d8402e'; g.beginPath(); g.arc(w / 2, h * 0.45, w * 0.3, Math.PI, 0); g.fill();
      for (const s of [-1, 1]) { P.ell(g, w / 2 + s * w * 0.11, h * 0.4, w * 0.06, w * 0.035, '#fff', s * -0.4); P.circ(g, w / 2 + s * w * 0.1, h * 0.405, w * 0.02, '#111'); }
      g.fillStyle = '#ffd040'; for (const [x, y] of [[0.15, 0.2], [0.85, 0.25], [0.82, 0.65]]) { boltPath(g, w * x, h * y, w * 0.1); g.fill(); }
      P.text(g, 'SHOCK TROOPS', w / 2, h * 0.82, h * 0.09, '#ffd040', { max: w * 0.9 });
      P.text(g, 'ENLIST TODAY', w / 2, h * 0.92, h * 0.06, '#fff', { max: w * 0.9 });
    } else {
      // tactical map
      P.fill(g, w, h, '#c8c098');
      g.strokeStyle = 'rgba(80,80,50,.3)'; g.lineWidth = 2;
      for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      g.fillStyle = '#7aa0b8'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.7); g.bezierCurveTo(w * 0.3, h * 0.5, w * 0.5, h * 0.9, w, h * 0.6); g.lineTo(w, h); g.fill();
      for (let i = 0; i < 6; i++) P.ell(g, R() * w, R() * h * 0.55, 30 + R() * 30, 18 + R() * 20, 'rgba(90,120,60,.5)', R());
      g.strokeStyle = '#c03a2a'; g.lineWidth = 7; g.setLineDash([16, 10]); g.beginPath(); g.moveTo(w * 0.15, h * 0.6); g.quadraticCurveTo(w * 0.4, h * 0.1, w * 0.75, h * 0.3); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#c03a2a'; g.beginPath(); g.moveTo(w * 0.8, h * 0.32); g.lineTo(w * 0.72, h * 0.22); g.lineTo(w * 0.71, h * 0.36); g.fill();
      for (const [x, y] of [[0.3, 0.25], [0.55, 0.5], [0.85, 0.4]]) { g.fillStyle = '#2a4a8a'; g.fillRect(w * x - 14, h * y - 10, 28, 20); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(w * x - 14, h * y - 10, 28, 20); }
    }
  };
}
export function label(s, bg = '#f0b020', fg = '#1e222c') {
  return (g, w, h) => { P.fill(g, w, h, bg); g.strokeStyle = fg; g.lineWidth = h * 0.06; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84); P.text(g, s, w / 2, h / 2 + 2, h * 0.6, fg, { max: w * 0.88, spacing: 0.06 }); };
}
