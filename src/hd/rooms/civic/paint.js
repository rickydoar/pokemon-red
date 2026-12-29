import { rng } from '../../../core.js';
import { FONT } from './kit.js';

// 2D painters for signs, window views, posters and screens.

export const css = (c) => '#' + c.toString(16).padStart(6, '0');
export function grad(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s)); return gr; }
export function fill(g, w, h, c) { g.fillStyle = c; g.fillRect(-4, -4, w + 8, h + 8); }
export function circ(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
export function ell(g, x, y, rx, ry, c, a = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); }
export function rr(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
export function glow(g, x, y, r, c) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }

export function text(g, s, x, y, size, c, { font = FONT.logo, weight = 400, max = 1e9, stroke, sw = 0.12, shadow, align = 'center', spacing = 0 } = {}) {
  g.save();
  const set = (z) => { g.font = `${weight} ${z}px ${font}`; if ('letterSpacing' in g) g.letterSpacing = `${spacing * z}px`; };
  set(size); const tw = g.measureText(s).width; if (tw > max) { size *= max / tw; set(size); }
  g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (shadow) { g.fillStyle = g.strokeStyle = shadow; g.lineWidth = size * sw; if (stroke) g.strokeText(s, x, y + size * 0.08); g.fillText(s, x, y + size * 0.08); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = size * sw; g.strokeText(s, x, y); }
  g.fillStyle = c; g.fillText(s, x, y);
  g.restore();
}

export function ball2d(g, x, y, r, top = '#e8483c', ink = '#3a3040') {
  circ(g, x, y, r * 1.1, ink); circ(g, x, y, r, '#fbf6ee');
  g.fillStyle = top; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill();
  g.fillStyle = ink; g.fillRect(x - r, y - r * 0.09, r * 2, r * 0.18);
  circ(g, x, y, r * 0.36, ink); circ(g, x, y, r * 0.22, '#fff');
  ell(g, x - r * 0.42, y - r * 0.5, r * 0.2, r * 0.11, 'rgba(255,255,255,.7)', -0.6);
}
export function heart(g, x, y, r, c) {
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y + r * 0.9);
  g.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.8, y - r * 1.3, x, y - r * 0.45);
  g.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.5, y - r * 0.1, x, y + r * 0.9); g.fill();
}
export function sparkle(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); }

export function sign(label, { bg = '#e8483c', bg2, fg = '#fff8ee', edge = '#fff3e0', shadow = 'rgba(90,20,20,.45)', icon, font = FONT.logo, weight = 400, size = 0.62, spacing = 0.02, stroke } = {}) {
  return (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, 0, h, [bg2 || bg, bg]));
    if (edge) { g.strokeStyle = edge; g.lineWidth = h * 0.035; g.beginPath(); g.roundRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8, h * 0.16); g.stroke(); }
    let cx = w / 2, max = w - h * 0.6;
    if (icon) { const r = h * 0.27; ball2d(g, h * 0.55, h / 2, r, icon); ball2d(g, w - h * 0.55, h / 2, r, icon); max = w - h * 2.1; }
    text(g, label, cx, h / 2 + h * 0.03, h * size, fg, { font, weight, max, shadow, spacing, stroke });
  };
}

// ---------------------------------------------------------------- landscapes
export const VIEWS = {
  green: { sky: ['#3f8fe6', '#8cc8f4', '#e4f4f4'], far: '#8fb8c8', mid: '#6fae6a', near: '#4f9a48', trees: ['#3f8a48', '#5aa648', '#7cbf50'], ground: '#8cc85a' },
  stone: { sky: ['#5a8fd0', '#a8c8e4', '#f6e6cc'], far: '#9a9cb8', mid: '#8a8498', near: '#a8a060', trees: ['#c8602e', '#e88a3a', '#f6c050'], ground: '#c8c078', peaks: 1 },
  moon: { sky: ['#4a5cb0', '#b08cc8', '#ffc89a'], far: '#8a78a8', mid: '#74648e', near: '#8a7070', trees: ['#b8503a', '#e0803a', '#f6b850'], ground: '#c89a70', peaks: 1, moon: 1 },
  water: { sky: ['#3a90e8', '#90d0f8', '#fdeef0'], far: '#a0c0e0', mid: '#7ab8a0', near: '#5aa8d8', trees: ['#e87aa8', '#f8a8c8', '#ffd8e8'], ground: '#58b8e0', water: 1 },
};
function cloud(g, x, y, s, R, tint = '255,255,255') {
  const puffs = Array.from({ length: 9 }, (_, i) => { const t = i / 8, k = Math.sin(t * Math.PI); return [x + (t - 0.5) * s * 3.2, y - k * s * 0.45 - R() * s * 0.15, s * (0.3 + k * 0.45 + R() * 0.12)]; });
  g.save(); g.beginPath(); g.rect(x - s * 3, y - s * 2, s * 6, s * 2.25); g.clip();
  for (const [px, py, r] of puffs) circ(g, px, py + s * 0.12, r, 'rgba(200,215,240,.9)');
  for (const [px, py, r] of puffs) circ(g, px + r * 0.08, py - r * 0.05, r * 0.92, `rgba(${tint},.97)`);
  g.restore();
}
function ridge(g, w, h, y, amp, c, R) {
  g.fillStyle = c; g.beginPath(); g.moveTo(-5, h + 5);
  const ph = R() * 6, f = 5 + R() * 3;
  for (let i = 0; i <= 40; i++) { const t = i / 40; g.lineTo(t * w, y - amp * (0.5 + 0.35 * Math.sin(t * f + ph) + 0.15 * Math.sin(t * f * 2.3 + ph * 2))); }
  g.lineTo(w + 5, h + 5); g.fill();
}
function peak(g, x, base, w, h, lit, dark, snow) {
  const top = base - h;
  g.fillStyle = dark; g.beginPath(); g.moveTo(x - w, base); g.quadraticCurveTo(x - w * 0.3, base - h * 0.45, x - w * 0.04, top); g.lineTo(x + w * 0.04, top); g.quadraticCurveTo(x + w * 0.3, base - h * 0.45, x + w, base); g.fill();
  g.fillStyle = lit; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w * 0.04, top); g.quadraticCurveTo(x + w * 0.3, base - h * 0.45, x + w, base); g.lineTo(x + w * 0.1, base); g.lineTo(x + w * 0.18, base - h * 0.35); g.lineTo(x + w * 0.02, base - h * 0.6); g.fill();
  if (snow) { g.fillStyle = snow; g.beginPath(); g.moveTo(x, top - 1); g.lineTo(x + w * 0.24, top + h * 0.3); g.lineTo(x + w * 0.12, top + h * 0.25); g.lineTo(x + w * 0.05, top + h * 0.36); g.lineTo(x - w * 0.06, top + h * 0.26); g.lineTo(x - w * 0.14, top + h * 0.33); g.lineTo(x - w * 0.23, top + h * 0.3); g.fill(); }
}
function tree2d(g, x, y, s, cols, R) {
  g.fillStyle = '#7a5444'; g.beginPath(); g.moveTo(x - s * 0.16, y); g.quadraticCurveTo(x - s * 0.06, y - s, x - s * 0.08, y - s * 1.8); g.lineTo(x + s * 0.08, y - s * 1.8); g.quadraticCurveTo(x + s * 0.06, y - s, x + s * 0.16, y); g.fill();
  const cy = y - s * 2.1, blobs = [[0, 0, 0.75], [-0.6, 0.25, 0.55], [0.6, 0.25, 0.55], [-0.3, -0.45, 0.55], [0.35, -0.4, 0.55], [0, 0.4, 0.6]];
  for (const [bx, by, r] of blobs) circ(g, x + bx * s, cy + by * s, r * s, cols[0]);
  for (const [bx, by, r] of blobs) for (let i = 0; i < 4; i++) circ(g, x + (bx + 0.1 + (R() - 0.3) * 0.4) * s, cy + (by - 0.12 - R() * 0.2) * s, r * s * 0.5, cols[1]);
  for (const [bx, by, r] of blobs) for (let i = 0; i < 3; i++) circ(g, x + (bx + 0.15 + R() * 0.25) * s, cy + (by - 0.25 - R() * 0.15) * s, r * s * 0.28, cols[2]);
}
export function landscape(kind, seed = 1) {
  const V = VIEWS[kind];
  return (g, w, h) => {
    const R = rng(seed), u = Math.min(w, h * 1.2);
    fill(g, w, h, grad(g, 0, 0, 0, h * 0.7, V.sky));
    if (V.moon) { glow(g, w * 0.68, h * 0.2, u * 0.3, 'rgba(255,240,220,.6)'); circ(g, w * 0.68, h * 0.2, u * 0.08, '#fff6e0'); for (let i = 0; i < 18; i++) circ(g, R() * w, R() * h * 0.28, 1 + R() * 1.5, '#fff'); }
    else { glow(g, w * 0.75, h * 0.2, u * 0.6, 'rgba(255,250,220,.8)'); cloud(g, w * (0.25 + R() * 0.15), h * 0.26, u * 0.09, R); cloud(g, w * (0.65 + R() * 0.15), h * 0.38, u * 0.065, R); }
    if (V.peaks) {
      const lit = V.moon ? '#c8a0c0' : '#d8c8c0', snow = V.moon ? '#f0d8e8' : '#fbf6f0';
      peak(g, w * 0.2, h * 0.7, u * 0.45, h * 0.36, lit, V.far, snow); peak(g, w * 0.85, h * 0.7, u * 0.45, h * 0.3, lit, V.far, snow); peak(g, w * 0.5, h * 0.72, u * 0.55, h * 0.44, lit, V.mid, snow);
      ridge(g, w, h, h * 0.7, h * 0.08, V.near, R);
    } else { ridge(g, w, h, h * 0.62, h * 0.12, V.far, R); ridge(g, w, h, h * 0.68, h * 0.1, V.mid, R); }
    g.fillStyle = grad(g, 0, h * 0.68, 0, h, [V.ground, V.near]); g.fillRect(-4, h * 0.69, w + 8, h);
    if (V.water) {
      for (let i = 0; i < 30; i++) ell(g, R() * w, h * (0.72 + R() * 0.28), w * (0.03 + R() * 0.08), 1.8, 'rgba(255,255,255,.55)');
      g.fillStyle = '#e8d8c8'; g.beginPath(); g.moveTo(-5, h * 0.8); g.lineTo(-5, h * 0.7); g.quadraticCurveTo(w / 2, h * 0.6, w + 5, h * 0.7); g.lineTo(w + 5, h * 0.8); g.lineTo(w * 0.8, h * 0.8); g.quadraticCurveTo(w / 2, h * 0.6, w * 0.2, h * 0.8); g.fill();
      g.strokeStyle = '#d86a6a'; g.lineWidth = 5; g.beginPath(); g.moveTo(-5, h * 0.67); g.quadraticCurveTo(w / 2, h * 0.57, w + 5, h * 0.67); g.stroke();
    } else {
      for (let i = 0; i < 14; i++) ell(g, R() * w, h * (0.72 + R() * 0.28), u * (0.1 + R() * 0.15), u * 0.025, 'rgba(255,255,220,.18)');
      g.fillStyle = 'rgba(255,240,205,.7)'; g.beginPath(); g.moveTo(w * 0.47, h * 0.69); g.bezierCurveTo(w * 0.75, h * 0.78, w * 0.3, h * 0.85, w * 0.28, h + 4); g.lineTo(w * 0.62, h + 4); g.bezierCurveTo(w * 0.55, h * 0.86, w * 0.82, h * 0.78, w * 0.52, h * 0.69); g.fill();
      for (let i = 0; i < 24; i++) circ(g, R() * w, h * (0.8 + R() * 0.2), 2 + R() * 2, ['#fff', '#ffe070', '#ff90a0'][i % 3]);
    }
    for (let i = 0; i < 7; i++) circ(g, R() * w, h * 0.69, u * (0.03 + R() * 0.03), V.trees[i % 2]);
    tree2d(g, w * (0.3 + R() * 0.08), h * 0.74, u * 0.07, V.trees, R);
    tree2d(g, w * 0.1, h * 0.92, u * 0.15, V.trees, R); tree2d(g, w * 0.92, h * 0.95, u * 0.16, V.trees, R);
  };
}

export function notice(seed = 2) {
  return (g, w, h) => {
    const R = rng(seed); fill(g, w, h, '#c89868');
    for (let i = 0; i < 200; i++) circ(g, R() * w, R() * h, 1.5, 'rgba(110,70,40,.25)');
    const cols = ['#fff8e8', '#ffe08a', '#ffc0c8', '#bfe4f8', '#c8f0c0'];
    for (let i = 0; i < 7; i++) {
      const x = w * (0.15 + (i % 4) * 0.23 + (i > 3 ? 0.1 : 0)), y = h * (i > 3 ? 0.72 : 0.3), pw = w * 0.17, ph = h * 0.36;
      g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.25);
      g.fillStyle = 'rgba(60,30,10,.3)'; g.fillRect(-pw / 2 + 4, -ph / 2 + 5, pw, ph);
      g.fillStyle = cols[i % 5]; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      if (i % 3 === 0) ball2d(g, 0, -ph * 0.12, pw * 0.25); else { g.fillStyle = 'rgba(80,70,90,.5)'; g.fillRect(-pw * 0.35, -ph * 0.3, pw * 0.7, ph * 0.1); }
      g.fillStyle = 'rgba(80,70,90,.35)'; for (let k = 0; k < 3; k++) g.fillRect(-pw * 0.35, ph * (0.12 + k * 0.11), pw * (0.4 + R() * 0.3), 3);
      circ(g, 0, -ph * 0.42, 5, '#e8483c'); g.restore();
    }
  };
}
