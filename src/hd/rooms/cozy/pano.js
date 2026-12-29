import * as THREE from 'three';
import { rng } from '../../../core.js';
import { canvasTexture } from '../../town/tex.js';

// Horizontally tileable painted scenery seen through the windows.
const cache = {};
const W = 2048, H = 512;

function wrap(x, r, fn) { fn(x); if (x < r) fn(x + W); if (x > W - r) fn(x - W); }
const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const wave = (x, k, ph) => Math.sin((x / W) * Math.PI * 2 * k + ph);

function sky(g, top, mid, hor, y) {
  const gr = g.createLinearGradient(0, 0, 0, y); gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, hor);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
function ridge(g, y, f, c) {
  g.fillStyle = c; g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) g.lineTo(x, y + f(x));
  g.lineTo(W, H); g.fill();
}
function cumulus(g, R, x, y, s) {
  const puffs = [];
  for (let i = 0; i < 16; i++) { const t = i / 15 - 0.5, r = s * (0.35 + 0.5 * Math.cos(t * 3) * (0.6 + R() * 0.6)); puffs.push([t * s * 3.2, -r * 0.5 - R() * s * 0.3 * (1 - Math.abs(t) * 2), r]); }
  wrap(x, s * 3, (X) => {
    g.save(); g.beginPath(); g.rect(X - s * 3, y - s * 3, s * 6, s * 3 + s * 0.15); g.clip();
    for (const [a, b, r] of puffs) circ(g, X + a, y + b, r, '#c9dcf2');
    for (const [a, b, r] of puffs) circ(g, X + a - r * 0.12, y + b - r * 0.22, r * 0.86, '#eef5fc');
    for (const [a, b, r] of puffs) circ(g, X + a - r * 0.2, y + b - r * 0.35, r * 0.62, '#ffffff');
    g.restore();
  });
}
function canopy(g, R, x, y, r, [d, m, l]) {
  const blobs = Array.from({ length: 14 }, (_, i) => { const a = R() * 6.28, q = Math.sqrt(R()) * r * 0.75; return [Math.cos(a) * q, Math.sin(a) * q * 0.8, r * (0.3 + R() * 0.25)]; });
  blobs.sort((a, b) => b[1] - a[1]);
  wrap(x, r * 1.5, (X) => {
    for (const [a, b, s] of blobs) circ(g, X + a, y + b, s, d);
    for (const [a, b, s] of blobs) if (b < r * 0.35) circ(g, X + a - s * 0.15, y + b - s * 0.2, s * 0.78, m);
    for (const [a, b, s] of blobs) if (b < r * 0.1 && a < r * 0.4) circ(g, X + a - s * 0.3, y + b - s * 0.38, s * 0.45, l);
  });
}
const GREEN = ['#3c7a4c', '#5fa04a', '#9cc85a'], GREEN2 = ['#356e58', '#4c9458', '#86bc62'], PINK = ['#d88aa8', '#f4b0c4', '#ffe0e8'];

function meadow(g, R) {
  sky(g, '#3a86dc', '#86c4f0', '#e4f4f4', 290);
  for (let i = 0; i < 7; i++) cumulus(g, R, (i / 7) * W + R() * 100, 150 + R() * 70, 40 + R() * 40);
  ridge(g, 250, (x) => wave(x, 5, 1) * 22 + wave(x, 13, 2) * 8 + wave(x, 29, 0) * 3, '#a9c8e0');
  ridge(g, 280, (x) => wave(x, 4, 3) * 16 + wave(x, 11, 1) * 7, '#8cc0b4');
  for (let x = 0; x < W; x += 26) canopy(g, R, x, 290 + wave(x, 4, 3) * 12, 20 + R() * 14, ['#6aa898', '#7cb89a', '#9ccaa0']);
  ridge(g, 320, (x) => wave(x, 3, 0) * 14 + wave(x, 7, 2) * 6, '#a8d070');
  ridge(g, 370, (x) => wave(x, 2, 1) * 16 + wave(x, 9, 4) * 5, '#86c058');
  // distant cottages
  for (const [x, roof] of [[420, '#4a78c0'], [1300, '#d8a040'], [1750, '#5a9a70']]) {
    const y = 335; g.fillStyle = '#fbf0dc'; g.fillRect(x - 34, y - 30, 68, 40); g.fillStyle = '#e0d0c0'; g.fillRect(x + 10, y - 30, 24, 40);
    g.fillStyle = roof; g.beginPath(); g.moveTo(x - 44, y - 28); g.lineTo(x - 18, y - 62); g.lineTo(x + 22, y - 62); g.lineTo(x + 44, y - 28); g.fill();
    g.fillStyle = '#6a88a8'; g.fillRect(x - 24, y - 18, 12, 12); g.fillRect(x + 14, y - 18, 10, 12); g.fillStyle = '#a87048'; g.fillRect(x - 6, y - 12, 12, 22);
  }
  for (let i = 0; i < 9; i++) {
    const x = (i / 9) * W + R() * 120, y = 300 + R() * 50, r = 45 + R() * 35;
    wrap(x, 20, (X) => { g.fillStyle = '#7a5a48'; g.fillRect(X - 7, y, 14, r + 30); });
    canopy(g, R, x, y, r, i % 4 === 1 ? PINK : i % 2 ? GREEN : GREEN2);
  }
  ridge(g, 420, (x) => wave(x, 3, 2) * 8, '#6aac4c');
  // picket fence
  g.fillStyle = '#fbf4e4'; g.fillRect(0, 425, W, 7); g.fillRect(0, 450, W, 7);
  for (let x = 0; x < W; x += 32) { g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(x, 480); g.lineTo(x, 418); g.lineTo(x + 8, 408); g.lineTo(x + 16, 418); g.lineTo(x + 16, 480); g.fill(); g.fillStyle = '#dcd8e0'; g.fillRect(x + 12, 418, 4, 62); }
  for (let x = 0; x < W; x += 60) if (R() < 0.75) canopy(g, R, x, 490, 40 + R() * 20, R() < 0.5 ? GREEN : GREEN2);
  for (let i = 0; i < 260; i++) circ(g, R() * W, 455 + R() * 55, 3 + R() * 3, ['#ff8aa0', '#fff4e0', '#ffd84a', '#c8a0ff'][i % 4]);
}

function sea(g, R) {
  const hz = 240;
  sky(g, '#2f78d0', '#78b8ec', '#f4ecd8', hz);
  for (let i = 0; i < 7; i++) cumulus(g, R, (i / 7) * W + R() * 100, 130 + R() * 80, 40 + R() * 45);
  const gr = g.createLinearGradient(0, hz, 0, H); gr.addColorStop(0, '#3a88c8'); gr.addColorStop(0.4, '#2a88c4'); gr.addColorStop(1, '#38b8b8');
  g.fillStyle = gr; g.fillRect(0, hz, W, H - hz);
  for (const [x, w, h, c] of [[300, 260, 50, '#8aa8c8'], [1100, 180, 34, '#9ab8d0'], [1600, 320, 70, '#7aa0b8']]) {
    g.fillStyle = c; g.beginPath(); g.moveTo(x - w, hz + 1); g.bezierCurveTo(x - w * 0.5, hz - h * 1.3, x - w * 0.1, hz - h * 1.2, x + w * 0.2, hz - h * 0.6); g.bezierCurveTo(x + w * 0.5, hz - h * 0.5, x + w * 0.7, hz - h * 0.3, x + w, hz + 1); g.fill();
  }
  // lighthouse on the big island
  g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(1520, 190); g.lineTo(1528, 120); g.lineTo(1542, 120); g.lineTo(1550, 190); g.fill();
  g.fillStyle = '#e05040'; g.fillRect(1525, 140, 20, 12); g.fillRect(1523, 165, 25, 12); g.beginPath(); g.moveTo(1524, 112); g.lineTo(1535, 98); g.lineTo(1546, 112); g.fill();
  g.fillStyle = '#ffe080'; g.fillRect(1528, 111, 14, 10);
  for (let i = 0; i < 500; i++) { const t = R(), y = hz + 4 + t * t * (H - hz), l = 6 + t * 50; g.fillStyle = R() < 0.6 ? 'rgba(255,255,255,.35)' : 'rgba(20,80,150,.18)'; g.beginPath(); g.ellipse(R() * W, y, l, 1 + t * 2.5, 0, 0, 7); g.fill(); }
  for (const [x, y, s, c] of [[640, 300, 1.3, '#ffffff'], [1850, 320, 1.5, '#ffd8a0'], [1250, 270, 0.7, '#ffffff'], [420, 268, 0.6, '#ffffff']]) {
    g.fillStyle = '#8a5a48'; g.beginPath(); g.moveTo(x - 30 * s, y); g.lineTo(x + 30 * s, y); g.lineTo(x + 20 * s, y + 10 * s); g.lineTo(x - 22 * s, y + 10 * s); g.fill();
    g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 60 * s); g.lineTo(x + 26 * s, y - 6 * s); g.lineTo(x, y - 6 * s); g.fill();
    g.fillStyle = '#f08070'; g.beginPath(); g.moveTo(x - 4 * s, y - 48 * s); g.lineTo(x - 24 * s, y - 6 * s); g.lineTo(x - 4 * s, y - 6 * s); g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3;
  for (let i = 0; i < 10; i++) { const x = R() * W, y = 80 + R() * 120; g.beginPath(); g.moveTo(x - 12, y); g.quadraticCurveTo(x - 6, y - 8, x, y); g.quadraticCurveTo(x + 6, y - 8, x + 12, y); g.stroke(); }
}

export function panorama(kind = 'meadow') {
  if (cache[kind]) return cache[kind];
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  (kind === 'sea' ? sea : meadow)(c.getContext('2d'), rng(kind.length * 31));
  const t = canvasTexture(c); t.wrapS = THREE.RepeatWrapping;
  return (cache[kind] = t);
}
