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
  stone: { sky: ['#5a8fd0', '#a8c8e4', '#f6e6cc'], far: '#a8a4b8', mid: '#9a9088', near: '#b8a070', trees: ['#d8782e', '#e8a83a', '#c85a30'], ground: '#c8b878', peaks: 1 },
  moon: { sky: ['#4a5cb0', '#b08cc8', '#ffc89a'], far: '#8a78a8', mid: '#7a6a90', near: '#a07858', trees: ['#e0883a', '#f0b040', '#c8603a'], ground: '#c89a60', peaks: 1, moon: 1 },
  water: { sky: ['#3a90e8', '#90d0f8', '#fdeef0'], far: '#a0c0e0', mid: '#7ab8a0', near: '#5aa8d8', trees: ['#f59ac0', '#ffc0d8', '#f080b0'], ground: '#58b8e0', water: 1 },
};
function cloud(g, x, y, s, R) {
  for (let i = 0; i < 7; i++) ell(g, x + (i - 3) * s * 0.45, y - Math.sin((i / 6) * 3.14) * s * 0.35 + R() * s * 0.1, s * 0.55, s * (0.3 + Math.sin((i / 6) * 3.14) * 0.25), 'rgba(255,255,255,.92)');
  ell(g, x, y + s * 0.18, s * 1.6, s * 0.16, 'rgba(190,210,240,.6)');
}
function ridge(g, w, h, y, amp, c, R, sharp) {
  g.fillStyle = c; g.beginPath(); g.moveTo(-5, h + 5);
  const n = sharp ? 7 : 12, ph = R() * 6;
  for (let i = 0; i <= n; i++) { const x = (i / n) * w, yy = y - (sharp ? (i % 2 ? amp * (0.5 + R() * 0.7) : amp * R() * 0.3) : amp * (0.5 + 0.5 * Math.sin(i * 0.8 + ph))); g.lineTo(x, yy); }
  g.lineTo(w + 5, h + 5); g.fill();
}
export function landscape(kind, seed = 1) {
  const V = VIEWS[kind];
  return (g, w, h) => {
    const R = rng(seed);
    fill(g, w, h, grad(g, 0, 0, 0, h * 0.7, V.sky));
    if (V.moon) { glow(g, w * 0.7, h * 0.2, h * 0.2, 'rgba(255,240,220,.6)'); circ(g, w * 0.7, h * 0.2, h * 0.06, '#fff6e0'); for (let i = 0; i < 14; i++) circ(g, R() * w, R() * h * 0.25, 1.5, '#fff'); }
    else glow(g, w * 0.75, h * 0.2, h * 0.4, 'rgba(255,250,220,.8)');
    cloud(g, w * (0.2 + R() * 0.2), h * 0.24, h * 0.08, R); cloud(g, w * (0.6 + R() * 0.2), h * 0.36, h * 0.06, R);
    ridge(g, w, h, h * 0.6, h * (V.peaks ? 0.3 : 0.12), V.far, R, V.peaks);
    if (V.peaks) { ridge(g, w, h, h * 0.66, h * 0.16, V.mid, R, 1); }
    else ridge(g, w, h, h * 0.68, h * 0.1, V.mid, R);
    fill(g, w, 0, V.ground); g.fillStyle = grad(g, 0, h * 0.66, 0, h, [V.ground, V.near]); g.fillRect(-4, h * 0.68, w + 8, h);
    if (V.water) {
      for (let i = 0; i < 26; i++) ell(g, R() * w, h * (0.72 + R() * 0.28), w * (0.03 + R() * 0.08), 2, 'rgba(255,255,255,.55)');
      g.strokeStyle = '#e8d8c8'; g.lineWidth = h * 0.035; g.beginPath(); g.moveTo(-5, h * 0.76); g.quadraticCurveTo(w / 2, h * 0.56, w + 5, h * 0.76); g.stroke();
    } else {
      g.fillStyle = 'rgba(255,240,200,.55)'; g.beginPath(); g.moveTo(w * 0.45, h * 0.68); g.quadraticCurveTo(w * 0.7, h * 0.8, w * 0.3, h + 4); g.lineTo(w * 0.6, h + 4); g.quadraticCurveTo(w * 0.8, h * 0.8, w * 0.5, h * 0.68); g.fill();
    }
    for (const side of [0.08, 0.9, 0.3]) {
      const x = w * (side + (R() - 0.5) * 0.08), s = h * (side === 0.3 ? 0.07 : 0.14), y = h * (side === 0.3 ? 0.7 : 0.86);
      g.fillStyle = '#7a5444'; g.fillRect(x - s * 0.1, y - s * 1.6, s * 0.2, s * 1.6);
      for (let i = 0; i < 12; i++) { const a = R() * 6.3, d = R() * s * 0.8; circ(g, x + Math.cos(a) * d, y - s * 1.9 + Math.sin(a) * d * 0.7, s * (0.4 + R() * 0.25), V.trees[0]); }
      for (let i = 0; i < 8; i++) { const a = R() * 6.3, d = R() * s * 0.6; circ(g, x + s * 0.15 + Math.cos(a) * d, y - s * 2.1 + Math.sin(a) * d * 0.6, s * (0.3 + R() * 0.2), V.trees[1]); }
      for (let i = 0; i < 5; i++) circ(g, x + s * (R() * 0.6), y - s * (2.2 + R() * 0.4), s * 0.22, V.trees[2]);
    }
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
