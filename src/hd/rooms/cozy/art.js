import { rng } from '../../../core.js';
import { canvasTexture, paintSign } from '../../town/tex.js';

const FONT = '"Rockwell", "Roboto Slab", "Georgia", "DejaVu Serif", serif';
const HAND = '"Comic Sans MS", "Chalkboard SE", "Bradley Hand", "DejaVu Sans", cursive';

export class Atlas {
  constructor(S = 2048) {
    this.c = document.createElement('canvas'); this.c.width = this.c.height = S; this.S = S;
    this.g = this.c.getContext('2d'); this.x = 0; this.y = 0; this.row = 0; this.cache = {};
    this.g.fillStyle = '#e8dcc4'; this.g.fillRect(0, 0, S, S);
  }
  // Paint a tile with aspect w/h; returns uv rect. `px` is the length of the longer side.
  tile(key, aspect, paint, px = 256) {
    if (key && this.cache[key]) return this.cache[key];
    const h = Math.max(8, Math.round(aspect > 1 ? px / aspect : px)), w = Math.max(8, Math.round(aspect > 1 ? px : px * aspect));
    if (this.x + w + 12 > this.S) { this.x = 0; this.y += this.row + 12; this.row = 0; }
    if (this.y + h + 12 > this.S) console.warn('cozy atlas full', key);
    const x = this.x + 6, y = this.y + 6; this.x += w + 12; this.row = Math.max(this.row, h);
    const g = this.g; g.save(); g.beginPath(); g.rect(x - 5, y - 5, w + 10, h + 10); g.clip(); g.translate(x, y);
    let seed = 7; for (const ch of String(key || x)) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
    paint(g, w, h, rng(seed)); g.restore();
    const r = [(x + 1.5) / this.S, 1 - (y + h - 1.5) / this.S, (x + w - 1.5) / this.S, 1 - (y + 1.5) / this.S];
    if (key) this.cache[key] = r;
    return r;
  }
  texture() { return canvasTexture(this.c); }
}

const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const bg = (g, w, h, c) => rect(g, -6, -6, w + 12, h + 12, c);
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const line = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
const grad = (g, w, h, stops) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(-6, -6, w + 12, h + 12); };
const hills = (g, w, h, y, amp, f, ph, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(-6, h + 6); for (let x = -6; x <= w + 10; x += 5) g.lineTo(x, y + Math.sin((x / w) * f + ph) * amp + Math.sin((x / w) * f * 2.3 + ph * 2) * amp * 0.3); g.lineTo(w + 10, h + 6); g.fill(); };
const cloud = (g, x, y, s, c = '#fff', sh = 'rgba(190,210,240,.9)') => { const P = [[-1.2, 0.25, 0.5], [-0.5, -0.1, 0.8], [0.3, -0.25, 0.9], [1.1, 0.15, 0.6]]; for (const [a, b, r] of P) circ(g, x + a * s, y + b * s, r * s, sh); for (const [a, b, r] of P) circ(g, x + a * s - s * 0.1, y + b * s - s * 0.18, r * s * 0.8, c); };
const dabs = (g, w, h, R, n, a = 0.06) => { for (let i = 0; i < n; i++) ell(g, R() * w, R() * h, 4 + R() * 14, 2 + R() * 4, R() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(60,30,20,${a})`, R() * 3); };
const tree = (g, x, y, r, R, cols = ['#3c7a4c', '#5fa04a', '#9cc85a']) => { rect(g, x - r * 0.12, y, r * 0.24, r * 1.3, '#7a5a48'); const B = Array.from({ length: 8 }, () => [(R() - 0.5) * r * 1.3, (R() - 0.5) * r, r * (0.4 + R() * 0.25)]); for (const [a, b, s] of B) circ(g, x + a, y + b, s, cols[0]); for (const [a, b, s] of B) circ(g, x + a - s * 0.15, y + b - s * 0.2, s * 0.75, cols[1]); for (const [a, b, s] of B) if (b < 0) circ(g, x + a - s * 0.3, y + b - s * 0.35, s * 0.4, cols[2]); };
const vign = (g, w, h, a = 0.25) => { const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); gr.addColorStop(0, 'rgba(60,30,20,0)'); gr.addColorStop(1, `rgba(60,30,20,${a})`); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
const weave = (g, w, h) => { for (let y = 0; y < h; y += 4) rect(g, 0, y, w, 1.5, 'rgba(40,20,20,.07)'); for (let x = 0; x < w; x += 6) rect(g, x, 0, 1.5, h, 'rgba(255,255,255,.04)'); };
function ball(g, x, y, r, top = '#e2453a') {
  circ(g, x, y, r, '#f8f2e6'); g.fillStyle = top; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill();
  g.strokeStyle = '#2e2a36'; g.lineWidth = r * 0.14; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
  circ(g, x, y, r * 0.3, '#fff'); g.stroke();
}
function text(g, s, x, y, size, c, align = 'center', font = FONT) { g.font = `bold ${size}px ${font}`; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); }
const scribble = (g, x, y, w, rows, gap, c, R) => { for (let i = 0; i < rows; i++) { let cx = x; const end = x + w * (0.6 + R() * 0.4); while (cx < end) { const l = Math.min(end - cx, gap * (0.8 + R() * 2.2)); rect(g, cx, y + i * gap, l, Math.max(1.5, gap * 0.28), c); cx += l + gap * 0.5; } } };
const star = (g, x, y, r, c, n = 5, k = 0.45) => poly(g, Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * 6.283 - 1.5708, q = i % 2 ? r * k : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), c);
const dia = (g, x, y, rx, ry, c) => poly(g, [[x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]], c);
const rosette = (g, x, y, r, c, c2, n = 8) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; ell(g, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, r * 0.22, c, a); } circ(g, x, y, r * 0.3, c2); };

// Small creature doodles for posters and charts.
function doodle(g, kind, x, y, r, ink) {
  const eye = (dx, dy, s = 0.1) => { for (const k of [-1, 1]) { ell(g, x + k * dx * r, y + dy * r, s * r * 0.8, s * r * 1.2, ink || '#2e2a36'); if (!ink) circ(g, x + k * dx * r - s * r * 0.2, y + dy * r - s * r * 0.4, s * r * 0.35, '#fff'); } };
  const C = (c) => ink || c;
  if (ink) { g.strokeStyle = ink; g.lineWidth = Math.max(2, r * 0.1); }
  const blob = (dx, dy, rx, ry, c, a = 0) => { if (ink) { g.beginPath(); g.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, a, 0, 7); g.stroke(); } else ell(g, x + dx * r, y + dy * r, rx * r, ry * r, c, a); };
  const tri = (pts, c) => { const P = pts.map(([a, b]) => [x + a * r, y + b * r]); if (ink) line(g, [...P, P[0]], ink, Math.max(2, r * 0.1)); else poly(g, P, c); };
  switch (kind % 6) {
    case 0: // pika-ish
      for (const k of [-1, 1]) { tri([[k * 0.3, -0.5], [k * 0.8, -1.3], [k * 0.65, -0.3]], '#f6c83a'); if (!ink) tri([[k * 0.64, -1.04], [k * 0.8, -1.3], [k * 0.75, -0.98]], '#3a3038'); }
      blob(0, 0, 0.8, 0.7, '#f6c83a'); if (!ink) for (const k of [-1, 1]) circ(g, x + k * 0.5 * r, y + 0.2 * r, 0.15 * r, '#e8503e'); eye(0.28, -0.1); break;
    case 1: // round pink
      for (const k of [-1, 1]) tri([[k * 0.3, -0.6], [k * 0.75, -1.0], [k * 0.7, -0.3]], '#f4a0b8');
      blob(0, 0, 0.85, 0.8, '#f4a0b8'); if (!ink) for (const k of [-1, 1]) circ(g, x + k * 0.28 * r, y - 0.05 * r, 0.2 * r, '#3a90c8'); eye(0.28, -0.05, 0.09); break;
    case 2: // bulb
      blob(0, -0.55, 0.5, 0.5, '#4f9a50'); for (const k of [-1, 1]) tri([[k * 0.3, -0.2], [k * 0.7, -0.6], [k * 0.75, 0]], '#6ac0a8');
      blob(0, 0.15, 0.85, 0.6, '#6ac0a8'); eye(0.38, 0.1); break;
    case 3: // flame lizard
      blob(0.75, 0.4, 0.35, 0.15, '#f08a4a', -0.5); tri([[0.9, 0.25], [1.1, -0.35], [1.25, 0.25]], '#f6c83a');
      blob(0, 0.45, 0.5, 0.5, '#f08a4a'); blob(0, -0.25, 0.62, 0.58, '#f08a4a'); if (!ink) ell(g, x, y + 0.55 * r, 0.3 * r, 0.35 * r, '#f8e0a0'); eye(0.28, -0.28); break;
    case 4: // turtle
      blob(0, 0.45, 0.65, 0.55, '#b88050'); blob(0, 0.5, 0.45, 0.45, '#f0dca0'); blob(0, -0.3, 0.62, 0.56, '#6ab4e0'); eye(0.28, -0.32); break;
    default: // bird
      tri([[-0.1, -0.6], [0.1, -1.15], [0.35, -0.55]], '#c89050'); blob(0, 0, 0.75, 0.75, '#c89050'); if (!ink) ell(g, x, y + 0.3 * r, 0.5 * r, 0.42 * r, '#f4e0b8');
      tri([[-0.12, 0.05], [0.12, 0.05], [0, 0.28]], C('#f0a0a0')); eye(0.3, -0.15);
  }
}

export const ART = {
  sign: (s, o) => (g, w, h) => paintSign(g, 0, 0, w, h, s, o),
  meadow: (g, w, h, R) => {
    grad(g, w, h, [[0, '#3f8edc'], [0.6, '#d4f0f6']]);
    cloud(g, w * 0.25, h * 0.24, h * 0.08); cloud(g, w * 0.68, h * 0.3, h * 0.06);
    hills(g, w, h, h * 0.55, h * 0.05, 5, 1, '#9cc4d8'); hills(g, w, h, h * 0.62, h * 0.05, 4, 3, '#8cc45a');
    g.fillStyle = '#ecd8a8'; g.beginPath(); g.moveTo(w * 0.45, h * 0.62); g.bezierCurveTo(w * 0.3, h * 0.75, w * 0.7, h * 0.8, w * 0.4, h); g.lineTo(w * 0.65, h); g.bezierCurveTo(w * 0.8, h * 0.8, w * 0.4, h * 0.75, w * 0.48, h * 0.62); g.fill();
    const x = w * 0.3, y = h * 0.66, s = h * 0.1; rect(g, x - s, y - s, s * 2, s * 1.3, '#fbecd0'); poly(g, [[x - s * 1.3, y - s], [x, y - s * 2.1], [x + s * 1.3, y - s]], '#d8483a'); rect(g, x - s * 0.25, y - s * 0.4, s * 0.5, s * 0.7, '#3a8a80');
    tree(g, w * 0.75, h * 0.55, h * 0.16, R); tree(g, w * 0.1, h * 0.6, h * 0.1, R);
    for (let i = 0; i < 50; i++) circ(g, R() * w, h * (0.75 + R() * 0.25), 2.5, ['#fff', '#ffd84a', '#ff8aa0'][i % 3]);
    dabs(g, w, h, R, 120); vign(g, w, h, 0.2);
  },
  sunset: (g, w, h, R) => {
    grad(g, w, h, [[0, '#5a5aa8'], [0.3, '#e88a7a'], [0.6, '#ffd890']]);
    for (let i = 0; i < 6; i++) ell(g, R() * w, h * (0.15 + R() * 0.3), w * 0.15, h * 0.02, 'rgba(255,200,170,.6)');
    circ(g, w * 0.55, h * 0.58, h * 0.22, 'rgba(255,230,160,.35)'); circ(g, w * 0.55, h * 0.58, h * 0.13, '#fff4c0');
    g.save(); g.translate(0, h * 0.6); grad(g, w, h * 0.4, [[0, '#c88a90'], [1, '#3a4a88']]); g.restore();
    for (let i = 0; i < 22; i++) { const l = 10 + R() * 50; rect(g, w * 0.55 - l / 2 + (R() - 0.5) * 40, h * 0.62 + i * h * 0.017, l, 2.5, 'rgba(255,210,140,.8)'); }
    poly(g, [[-5, h * 0.5], [w * 0.2, h * 0.56], [w * 0.32, h * 0.62], [-5, h * 0.62]], '#6a4a78');
    poly(g, [[w * 0.78, h * 0.7], [w * 0.78, h * 0.52], [w * 0.85, h * 0.7]], '#4a3a68'); rect(g, w * 0.75, h * 0.71, w * 0.12, 5, '#4a3a68');
    dabs(g, w, h, R, 80); vign(g, w, h, 0.2);
  },
  mountain: (g, w, h, R) => {
    grad(g, w, h, [[0, '#4a98e0'], [0.7, '#e0f4f8']]); cloud(g, w * 0.72, h * 0.2, h * 0.06);
    poly(g, [[-5, h * 0.8], [w * 0.4, h * 0.18], [w * 0.6, h * 0.45], [w * 0.72, h * 0.34], [w + 5, h * 0.8]], '#8090c0');
    poly(g, [[w * 0.4, h * 0.18], [w * 0.6, h * 0.45], [w * 0.55, h * 0.8], [w * 0.42, h * 0.8]], '#64709e');
    poly(g, [[w * 0.4, h * 0.18], [w * 0.51, h * 0.33], [w * 0.44, h * 0.3], [w * 0.38, h * 0.37], [w * 0.29, h * 0.33]], '#fff');
    hills(g, w, h, h * 0.72, h * 0.04, 5, 1, '#5aa055'); rect(g, -5, h * 0.82, w + 10, h, '#6ab0d8');
    for (let i = 0; i < 12; i++) { const x = R() * w, y = h * 0.82, s = h * (0.05 + R() * 0.05); poly(g, [[x, y - s * 2.4], [x + s * 0.6, y], [x - s * 0.6, y]], i % 2 ? '#2f7048' : '#3c8450'); }
    dabs(g, w, h, R, 80); vign(g, w, h, 0.2);
  },
  family: (g, w, h) => {
    grad(g, w, h, [[0, '#a8d8f0'], [0.6, '#e0f0d8'], [0.62, '#8cc45a'], [1, '#6aa850']]);
    const face = (x, y, r, hair, shirt, cap) => {
      ell(g, x, y + r * 2.1, r * 1.35, r * 1.3, shirt); if (!cap) ell(g, x, y + r * 0.3, r * 1.2, r * 1.4, hair);
      circ(g, x, y - r * 0.1, r * 1.1, hair); circ(g, x, y + r * 0.1, r * 0.92, '#ffdcc0');
      if (cap) { g.fillStyle = '#e2453a'; g.beginPath(); g.arc(x, y - r * 0.3, r * 1.05, Math.PI, 0); g.fill(); ell(g, x, y - r * 0.65, r * 0.5, r * 0.3, '#fff'); rect(g, x - r * 1.1, y - r * 0.42, r * 2.2, r * 0.22, '#c83a30'); }
      else ell(g, x - r * 0.2, y - r * 0.6, r * 0.95, r * 0.45, hair, -0.2);
      for (const k of [-1, 1]) { circ(g, x + k * r * 0.35, y + r * 0.1, r * 0.1, '#3a2a30'); circ(g, x + k * r * 0.55, y + r * 0.38, r * 0.14, 'rgba(255,120,120,.35)'); }
      g.strokeStyle = '#a04a40'; g.lineWidth = r * 0.09; g.beginPath(); g.arc(x, y + r * 0.3, r * 0.28, 0.3, 2.8); g.stroke();
    };
    face(w * 0.36, h * 0.42, h * 0.17, '#8a4a30', '#e87a8a'); face(w * 0.68, h * 0.56, h * 0.14, '#2e2a36', '#4a78c8', true);
  },
  flowers: (g, w, h, R) => {
    grad(g, w, h, [[0, '#f6e6c4'], [1, '#e4c8a0']]); rect(g, -5, h * 0.8, w + 10, h, '#b88a68');
    const pts = [[0.28, 0.36], [0.5, 0.22], [0.72, 0.36], [0.4, 0.44], [0.62, 0.46], [0.36, 0.24]];
    for (const [x, y] of pts) line(g, [[w / 2, h * 0.72], [w * x, h * y]], '#4f8a45', 5);
    for (const k of [-1, 1]) ell(g, w / 2 + k * w * 0.18, h * 0.56, w * 0.12, h * 0.03, '#5a9a48', k * -0.5);
    pts.forEach(([x, y], i) => rosette(g, w * x, h * y, h * 0.1, ['#ef6a6a', '#f6b83a', '#b48ae8', '#ff9ab0'][i % 4], '#fff0b0', 6));
    ell(g, w / 2, h * 0.78, w * 0.17, h * 0.13, '#4a88c0'); rect(g, w * 0.43, h * 0.6, w * 0.14, h * 0.1, '#4a88c0'); ell(g, w * 0.45, h * 0.76, w * 0.03, h * 0.07, 'rgba(255,255,255,.4)');
    dabs(g, w, h, R, 50);
  },
  rug: (a, b, c, d = a) => (g, w, h, R) => {
    bg(g, w, h, a);
    const m = Math.min(w, h);
    const frame = (i, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(i, i, w - 2 * i, h - 2 * i); };
    frame(m * 0.1, d, m * 0.1); frame(m * 0.045, b, m * 0.018); frame(m * 0.155, b, m * 0.018); frame(m * 0.185, c, m * 0.008);
    const o = m * 0.1, st = m * 0.085;
    const nx = Math.round((w - 2 * o) / st), ny = Math.round((h - 2 * o) / st);
    for (let i = 0; i <= nx; i++) { const x = o + ((w - 2 * o) * i) / nx; for (const y of [o, h - o]) { dia(g, x, y, st * 0.32, st * 0.32, i % 2 ? c : b); circ(g, x, y, st * 0.1, a); } }
    for (let i = 1; i < ny; i++) { const y = o + ((h - 2 * o) * i) / ny; for (const x of [o, w - o]) { dia(g, x, y, st * 0.32, st * 0.32, i % 2 ? c : b); circ(g, x, y, st * 0.1, a); } }
    const n = Math.max(1, Math.round((Math.max(w, h) / m) * 0.85)), L = Math.max(w, h) - m * 0.4;
    // field sprigs
    g.globalAlpha = 0.35; for (let x = m * 0.26; x < w - m * 0.22; x += m * 0.12) for (let y = m * 0.26; y < h - m * 0.22; y += m * 0.12) rosette(g, x, y, m * 0.025, b, c, 4); g.globalAlpha = 1;
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = sx > 0 ? m * 0.19 : w - m * 0.19, y = sy > 0 ? m * 0.19 : h - m * 0.19; poly(g, [[x, y], [x + sx * m * 0.2, y], [x, y + sy * m * 0.2]], d); poly(g, [[x, y], [x + sx * m * 0.11, y], [x, y + sy * m * 0.11]], c); }
    for (let i = 0; i < n; i++) {
      const t = m * 0.2 + (L * (i + 0.5)) / n, cx = w > h ? t : w / 2, cy = w > h ? h / 2 : t, r = m * 0.27, k = n === 1 ? Math.min(1.5, Math.max(w, h) / m) : 1;
      const rx = w > h ? r * k : r, ry = w > h ? r : r * k;
      dia(g, cx, cy, rx * 1.2, ry, b); dia(g, cx, cy, rx * 1.08, ry * 0.9, d); dia(g, cx, cy, rx * 0.8, ry * 0.66, a);
      rosette(g, cx, cy, r * 0.5, c, b); circ(g, cx, cy, r * 0.07, a);
    }
    weave(g, w, h); dabs(g, w, h, R, 80, 0.04);
  },
  roundRug: (cols) => (g, w, h) => {
    const n = 14, c = w / 2; bg(g, w, h, cols[0]);
    for (let i = 0; i < n; i++) { const r = c * (1 - i / n); circ(g, c, c, r, cols[Math.floor(i / 2) % cols.length]); g.setLineDash([7, 6]); ring(g, c, c, r - c / n / 2, 'rgba(60,30,20,.16)', c / n / 2.5); g.setLineDash([]); }
  },
  emblemRug: (a, b, c) => (g, w, h, R) => {
    const m = w / 2; bg(g, w, h, a);
    ring(g, m, m, m * 0.93, b, m * 0.03); ring(g, m, m, m * 0.72, b, m * 0.02);
    for (let i = 0; i < 24; i++) { const t = (i / 24) * 6.283; star(g, m + Math.cos(t) * m * 0.825, m + Math.sin(t) * m * 0.825, m * 0.05, i % 2 ? c : b, 4, 0.4); }
    star(g, m, m, m * 0.62, c, 8, 0.35); g.save(); g.translate(m, m); g.rotate(0.39); star(g, 0, 0, m * 0.42, b, 8, 0.4); g.restore();
    circ(g, m, m, m * 0.14, a); circ(g, m, m, m * 0.08, b);
    weave(g, w, h); dabs(g, w, h, R, 60, 0.04);
  },
  stripes: (cols) => (g, w, h) => { const n = 12; bg(g, w, h, cols[0]); for (let i = 0; i < n; i++) rect(g, 0, (i * h) / n, w, h / n + 1, cols[i % cols.length]); weave(g, w, h); },
  mat: (a, b) => (g, w, h, R) => {
    bg(g, w, h, a); g.strokeStyle = b; g.lineWidth = h * 0.05; g.beginPath(); g.roundRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8, h * 0.1); g.stroke();
    for (let i = -1; i <= 1; i++) { const x = w / 2 + i * h * 0.55; line(g, [[x - h * 0.16, h * 0.42], [x, h * 0.6], [x + h * 0.16, h * 0.42]], b, h * 0.08); }
    for (let i = 0; i < 400; i++) rect(g, R() * w, R() * h, 2, 5, 'rgba(0,0,0,.08)');
  },
  clock: (g, w) => {
    bg(g, w, w, '#fbf2dc'); const c = w / 2;
    for (let i = 0; i < 12; i++) { g.save(); g.translate(c, c); g.rotate((i * Math.PI) / 6); rect(g, -w * 0.02, -c * 0.85, w * 0.04, i % 3 ? c * 0.14 : c * 0.26, '#4a3440'); g.restore(); }
  },
  quilt: (cols) => (g, w, h) => {
    const n = 6, s = w / n, m = Math.ceil(h / s);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const x = i * s, y = j * s; rect(g, x, y, s + 1, s + 1, cols[(i * 3 + j * 2) % cols.length]);
      const k = (i + j * 2) % 3;
      if (k === 0) poly(g, [[x, y], [x + s, y], [x, y + s]], 'rgba(255,255,255,.5)'); else if (k === 1) dia(g, x + s / 2, y + s / 2, s * 0.35, s * 0.35, 'rgba(255,255,255,.55)'); else rosette(g, x + s / 2, y + s / 2, s * 0.3, 'rgba(255,255,255,.6)', 'rgba(255,220,120,.9)', 5);
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.setLineDash([4, 4]); g.lineWidth = 1.5; g.strokeRect(x + 4, y + 4, s - 8, s - 8); g.setLineDash([]);
    }
  },
  plaid: (a, b, c) => (g, w, h) => {
    bg(g, w, h, a); const s = w / 5; g.globalAlpha = 0.45;
    for (let i = 0; i * s < Math.max(w, h); i++) { rect(g, i * s, 0, s * 0.4, h, b); rect(g, 0, i * s, w, s * 0.4, b); rect(g, i * s + s * 0.65, 0, s * 0.08, h, c); rect(g, 0, i * s + s * 0.65, w, s * 0.08, c); }
    g.globalAlpha = 1; weave(g, w, h);
  },
  gingham: (a) => (g, w, h) => { bg(g, w, h, '#fffaf0'); const s = w / 12; g.globalAlpha = 0.5; for (let i = 0; i * s < Math.max(w, h); i += 2) { rect(g, i * s, 0, s, h, a); rect(g, 0, i * s, w, s, a); } g.globalAlpha = 1; },
  map: (g, w, h, R) => {
    bg(g, w, h, '#8cc4d4');
    for (let x = 0; x < w; x += w / 12) rect(g, x, 0, 1.5, h, 'rgba(255,255,255,.3)'); for (let y = 0; y < h; y += w / 12) rect(g, 0, y, w, 1.5, 'rgba(255,255,255,.3)');
    const L = [[0.08, 0.12], [0.5, 0.06], [0.9, 0.12], [0.94, 0.5], [0.86, 0.8], [0.7, 0.86], [0.62, 0.7], [0.5, 0.68], [0.42, 0.6], [0.32, 0.66], [0.3, 0.8], [0.2, 0.8], [0.16, 0.6], [0.06, 0.5]];
    const shape = (k) => { g.beginPath(); L.forEach(([x, y], i) => { const [nx, ny] = L[(i + 1) % L.length]; const P = (a, b) => [w * (0.5 + (a - 0.5) * k), h * (0.45 + (b - 0.45) * k)]; if (!i) g.moveTo(...P((x + L[L.length - 1][0]) / 2, (y + L[L.length - 1][1]) / 2)); g.quadraticCurveTo(...P(x, y), ...P((x + nx) / 2, (y + ny) / 2)); }); g.closePath(); };
    shape(1.05); g.fillStyle = '#f0dca8'; g.fill(); shape(1); g.fillStyle = '#a4cc70'; g.fill();
    for (let i = 0; i < 30; i++) circ(g, w * (0.2 + R() * 0.14), h * (0.4 + R() * 0.12), w * 0.014, i % 2 ? '#5a9a50' : '#4a8a50');
    for (let i = 0; i < 7; i++) { const x = w * (0.36 + i * 0.035), y = h * (0.3 + (i % 2) * 0.03), s = w * 0.03; poly(g, [[x - s, y + s * 0.6], [x, y - s], [x + s, y + s * 0.6]], '#a89888'); poly(g, [[x - s * 0.35, y - s * 0.45], [x, y - s], [x + s * 0.35, y - s * 0.45]], '#fff'); }
    const T = [[0.25, 0.76], [0.25, 0.58], [0.27, 0.36], [0.6, 0.3], [0.6, 0.46], [0.62, 0.64], [0.6, 0.46], [0.45, 0.46], [0.6, 0.46], [0.8, 0.46], [0.8, 0.74], [0.62, 0.76]];
    ell(g, w * 0.3, h * 0.92, w * 0.05, h * 0.035, '#a4cc70');
    line(g, T.map(([x, y]) => [x * w, y * h]), '#f8e6b0', w * 0.014);
    T.forEach(([x, y], i) => { circ(g, x * w, y * h, w * 0.02, '#fff'); circ(g, x * w, y * h, w * 0.014, i ? '#e2503e' : '#3a78d8'); });
    g.fillStyle = '#fbf0d4'; g.beginPath(); g.roundRect(w * 0.62, h * 0.84, w * 0.32, h * 0.12, 6); g.fill(); text(g, 'KANTO', w * 0.78, h * 0.905, h * 0.08, '#6a4430');
    dabs(g, w, h, R, 60, 0.05); vign(g, w, h, 0.25);
  },
  chalk: (g, w, h, R) => {
    bg(g, w, h, '#2f5a50'); for (let i = 0; i < 30; i++) ell(g, R() * w, R() * h, w * 0.12, h * 0.06, 'rgba(255,255,255,.035)', R());
    const W = 'rgba(245,245,235,.88)', lw = h * 0.012;
    text(g, 'Type matchups', w * 0.22, h * 0.13, h * 0.085, W, 'center', HAND);
    const P = [[0.22, 0.36, '#9ae89a', 2], [0.1, 0.78, '#ffa080', 3], [0.34, 0.78, '#90ccff', 4]];
    P.forEach(([x, y], i) => { const [a, b] = P[(i + 2) % 3]; const p0 = [x + (a - x) * 0.3, y + (b - y) * 0.3], p1 = [x + (a - x) * 0.7, y + (b - y) * 0.7]; line(g, [[p0[0] * w, p0[1] * h], [p1[0] * w, p1[1] * h]], W, lw); circ(g, p1[0] * w, p1[1] * h, lw * 1.8, W); });
    P.forEach(([x, y, c, k]) => doodle(g, k, x * w, y * h, h * 0.1, c));
    line(g, [[w * 0.5, h * 0.12], [w * 0.5, h * 0.5], [w * 0.94, h * 0.5]], W, lw);
    line(g, Array.from({ length: 21 }, (_, i) => [w * (0.52 + i * 0.02), h * (0.47 - (i / 20) ** 2.2 * 0.32)]), '#ffe08a', lw * 1.3);
    text(g, 'EXP', w * 0.6, h * 0.2, h * 0.07, '#ffe08a', 'center', HAND);
    for (let i = 0; i < 3; i++) { const x = w * (0.56 + i * 0.16); doodle(g, 1, x, h * 0.78, h * (0.06 + i * 0.025), W); if (i < 2) line(g, [[x + w * 0.06, h * 0.78], [x + w * 0.09, h * 0.78]], W, lw); }
  },
  chart: (g, w, h, R) => {
    bg(g, w, h, '#f6ecd4'); text(g, 'FIELD GUIDE', w / 2, h * 0.08, h * 0.065, '#5a4060'); rect(g, w * 0.1, h * 0.13, w * 0.8, 3, '#5a4060');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x = w * (0.2 + i * 0.3), y = h * (0.28 + j * 0.26); doodle(g, i + j * 3, x, y, w * 0.09); scribble(g, x - w * 0.1, y + w * 0.13, w * 0.2, 2, 8, '#a89888', R); }
    vign(g, w, h, 0.2);
  },
  notes: (g, w, h, R) => {
    bg(g, w, h, '#fbf5e6');
    scribble(g, w * 0.08, h * 0.14, w * 0.36, 9, h * 0.085, '#8a8098', R); scribble(g, w * 0.56, h * 0.14, w * 0.36, 4, h * 0.085, '#8a8098', R);
    doodle(g, 0, w * 0.74, h * 0.7, h * 0.14, '#c05040');
    rect(g, w / 2 - 2, 0, 4, h, 'rgba(80,60,60,.25)');
  },
  cork: (g, w, h, R) => {
    bg(g, w, h, '#c89a68'); for (let i = 0; i < 500; i++) rect(g, R() * w, R() * h, 3, 3, 'rgba(90,50,20,.2)');
    const pins = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = w * (0.14 + i * 0.24), y = h * (0.28 + j * 0.45), s = h * 0.17;
      g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.3);
      rect(g, -s + 3, -s + 4, s * 2, s * 2.1, 'rgba(60,30,10,.25)'); rect(g, -s, -s, s * 2, s * 2.1, ['#fffaf0', '#ffe88a', '#fffaf0', '#ffc8d0'][(i + j) % 4]);
      if ((i + j) % 2 === 0) { rect(g, -s * 0.8, -s * 0.75, s * 1.6, s * 1.4, ['#a8d8c0', '#b8d0f0', '#f8d8a8'][(i + j) % 3]); doodle(g, i + j * 2, 0, 0, s * 0.45); } else scribble(g, -s * 0.7, -s * 0.4, s * 1.4, 5, s * 0.28, '#807888', R);
      circ(g, 0, -s * 0.85, 6, '#e04040'); g.restore(); pins.push([x, y - s * 0.85]);
    }
    line(g, [pins[0], pins[3], pins[4], pins[7]], 'rgba(220,50,50,.7)', 2);
  },
  blueprint: (g, w, h) => {
    bg(g, w, h, '#2f68a8');
    for (let x = 0; x < w; x += 20) rect(g, x, 0, 1, h, 'rgba(255,255,255,.14)'); for (let y = 0; y < h; y += 20) rect(g, 0, y, w, 1, 'rgba(255,255,255,.14)');
    const W = '#e8f4ff'; g.strokeStyle = W; g.lineWidth = 3;
    for (const x of [0.25, 0.75]) { g.strokeRect(w * x - w * 0.1, h * 0.38, w * 0.2, h * 0.4); g.beginPath(); g.arc(w * x, h * 0.38, w * 0.1, Math.PI, 0); g.stroke(); g.strokeRect(w * x - w * 0.13, h * 0.78, w * 0.26, h * 0.08); }
    line(g, [[w * 0.25, h * 0.24], [w * 0.25, h * 0.12], [w * 0.75, h * 0.12], [w * 0.75, h * 0.24]], W, 3);
    line(g, [[w * 0.42, h * 0.55], [w * 0.58, h * 0.55], [w * 0.55, h * 0.51]], W, 3); line(g, [[w * 0.58, h * 0.63], [w * 0.42, h * 0.63], [w * 0.45, h * 0.67]], W, 3);
    doodle(g, 1, w * 0.25, h * 0.6, h * 0.09, W); ring(g, w * 0.75, h * 0.48, h * 0.05, W, 3); line(g, [[w * 0.75, h * 0.53], [w * 0.75, h * 0.66], [w * 0.71, h * 0.74]], W, 3); line(g, [[w * 0.75, h * 0.66], [w * 0.79, h * 0.74]], W, 3);
  },
  chartSea: (g, w, h, R) => {
    bg(g, w, h, '#ecd8a8');
    g.fillStyle = '#a8c8b8'; g.beginPath(); g.moveTo(-5, h * 0.5); g.bezierCurveTo(w * 0.3, h * 0.25, w * 0.5, h * 0.8, w + 5, h * 0.4); g.lineTo(w + 5, h + 5); g.lineTo(-5, h + 5); g.fill();
    g.strokeStyle = '#7a5a40'; g.lineWidth = 3; g.stroke();
    ell(g, w * 0.7, h * 0.8, w * 0.08, h * 0.06, '#ecd8a8'); g.stroke(); ell(g, w * 0.2, h * 0.82, w * 0.05, h * 0.04, '#ecd8a8'); g.stroke();
    g.setLineDash([8, 7]); g.strokeStyle = '#c04030'; g.beginPath(); g.moveTo(w * 0.25, h * 0.42); g.quadraticCurveTo(w * 0.4, h * 0.9, w * 0.66, h * 0.8); g.stroke(); g.setLineDash([]);
    star(g, w * 0.82, h * 0.22, h * 0.15, '#7a5a40', 4, 0.25); ring(g, w * 0.82, h * 0.22, h * 0.09, '#7a5a40', 2);
    scribble(g, w * 0.08, h * 0.1, w * 0.3, 3, 12, '#9a7a58', R);
    dabs(g, w, h, R, 60, 0.06); vign(g, w, h, 0.35);
  },
  ship: (g, w, h, R) => {
    grad(g, w, h, [[0, '#3a90d8'], [0.62, '#cdeef6']]); cloud(g, w * 0.22, h * 0.2, h * 0.07); cloud(g, w * 0.8, h * 0.28, h * 0.05);
    g.save(); g.translate(0, h * 0.64); grad(g, w, h * 0.36, [[0, '#4a98d0'], [1, '#1f5a98']]); g.restore();
    rect(g, w * 0.3, h * 0.5, w * 0.42, h * 0.08, '#fff'); rect(g, w * 0.36, h * 0.43, w * 0.28, h * 0.08, '#f4f0ea');
    for (let i = 0; i < 10; i++) rect(g, w * (0.32 + i * 0.04), h * 0.525, w * 0.02, h * 0.025, '#4a6a98');
    for (const x of [0.42, 0.53]) { poly(g, [[w * x, h * 0.44], [w * (x + 0.01), h * 0.3], [w * (x + 0.06), h * 0.3], [w * (x + 0.06), h * 0.44]], '#e2503e'); rect(g, w * (x + 0.01), h * 0.3, w * 0.05, h * 0.03, '#333'); }
    poly(g, [[w * 0.18, h * 0.57], [w * 0.84, h * 0.57], [w * 0.76, h * 0.73], [w * 0.25, h * 0.73]], '#2a3a68');
    poly(g, [[w * 0.235, h * 0.69], [w * 0.78, h * 0.69], [w * 0.76, h * 0.73], [w * 0.25, h * 0.73]], '#e2503e');
    for (let i = 0; i < 9; i++) circ(g, w * (0.28 + i * 0.055), h * 0.63, h * 0.014, '#ffe08a');
    for (let i = 0; i < 20; i++) rect(g, R() * w, h * (0.76 + R() * 0.22), 10 + R() * 30, 2.5, 'rgba(255,255,255,.6)');
    dabs(g, w, h, R, 60); vign(g, w, h, 0.2);
  },
  pad: (col, kind) => (g, w) => {
    bg(g, w, w, '#efe6d4'); const c = w / 2;
    circ(g, c, c, c * 0.97, col); circ(g, c, c, c * 0.86, '#fbf5e8'); circ(g, c, c, c * 0.8, col);
    circ(g, c, c, c * 0.8, 'rgba(255,255,255,.55)');
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; circ(g, c + Math.cos(a) * c * 0.915, c + Math.sin(a) * c * 0.915, c * 0.02, '#fff6e0'); }
    g.globalAlpha = 0.75; const s = c * 0.42;
    if (kind === 0) { ell(g, c, c, s * 0.6, s, col, 0.7); line(g, [[c - s * 0.6, c + s * 0.7], [c + s * 0.4, c - s * 0.5]], '#fff', s * 0.1); }
    else if (kind === 1) { g.fillStyle = col; g.beginPath(); g.moveTo(c, c - s * 1.1); g.bezierCurveTo(c + s * 1.1, c - s * 0.1, c + s * 0.9, c + s, c, c + s); g.bezierCurveTo(c - s * 0.9, c + s, c - s * 0.9, c, c, c - s * 1.1); g.fill(); ell(g, c, c + s * 0.45, s * 0.3, s * 0.4, '#fff'); }
    else { g.fillStyle = col; g.beginPath(); g.moveTo(c, c - s); g.bezierCurveTo(c + s * 0.4, c - s * 0.3, c + s * 0.8, c, c + s * 0.7, c + s * 0.35); g.arc(c, c + s * 0.3, s * 0.7, 0.07, 3.07); g.bezierCurveTo(c - s * 0.8, c, c - s * 0.4, c - s * 0.3, c, c - s); g.fill(); ell(g, c - s * 0.3, c + s * 0.35, s * 0.1, s * 0.2, '#fff'); }
    g.globalAlpha = 1;
  },
  poster: (g, w, h) => {
    grad(g, w, h, [[0, '#ffcf5a'], [1, '#f07a4a']]);
    g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w / 2, h * 0.42); g.arc(w / 2, h * 0.42, h, i * 0.5236, i * 0.5236 + 0.26); g.fill(); }
    ball(g, w / 2, h * 0.42, w * 0.27); rect(g, 0, h * 0.74, w, h * 0.17, '#3a4a88'); text(g, 'LEAGUE', w / 2, h * 0.83, w * 0.17, '#fff');
  },
  poster2: (g, w, h) => {
    grad(g, w, h, [[0, '#2a3a78'], [1, '#6a5ab0']]);
    for (let i = 0; i < 14; i++) star(g, ((i * 0.37) % 1) * w, ((i * 0.61) % 0.7) * h, w * 0.03, '#ffe890');
    circ(g, w * 0.72, h * 0.22, w * 0.13, '#fff4c8'); circ(g, w * 0.77, h * 0.19, w * 0.11, '#3a4488');
    doodle(g, 1, w / 2, h * 0.58, w * 0.26); text(g, 'MT. MOON', w / 2, h * 0.9, w * 0.13, '#fff4c8');
  },
  drawing: (g, w, h) => {
    bg(g, w, h, '#fffdf6'); circ(g, w * 0.85, h * 0.18, h * 0.1, '#ffc83a'); rect(g, 0, h * 0.8, w, h * 0.2, '#8ad070');
    doodle(g, 0, w * 0.35, h * 0.6, h * 0.2); doodle(g, 4, w * 0.7, h * 0.62, h * 0.17);
  },
  calendar: (g, w, h) => {
    bg(g, w, h, '#fffaf0'); g.save(); g.beginPath(); g.rect(0, 0, w, h * 0.42); g.clip(); ART.meadow(g, w, h * 0.42, rng(3)); g.restore();
    for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) { const x = w * (0.1 + i * 0.12), y = h * (0.52 + j * 0.11); rect(g, x, y, w * 0.07, h * 0.05, '#c8c0b8'); if (i === 3 && j === 1) ring(g, x + w * 0.035, y + h * 0.025, w * 0.06, '#e2453a', 3); }
  },
  diploma: (g, w, h, R) => { bg(g, w, h, '#fbf3dc'); g.strokeStyle = '#c8a050'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20); scribble(g, w * 0.2, h * 0.3, w * 0.6, 4, h * 0.1, '#8a7a70', R); circ(g, w * 0.75, h * 0.75, h * 0.1, '#d8483a'); },
  stars: (g, w, h, R) => {
    bg(g, w, h, '#24305a'); const c = [w / 2, h / 2], r = Math.min(w, h) * 0.44;
    ring(g, ...c, r, '#d8b868', 3); ring(g, ...c, r * 0.7, 'rgba(216,184,104,.5)', 2);
    for (let i = 0; i < 80; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r; circ(g, c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d, 1 + R() * 2, '#fff'); }
    for (let k = 0; k < 4; k++) { let x = c[0] + (R() - 0.5) * r, y = c[1] + (R() - 0.5) * r; const P = [[x, y]]; for (let i = 0; i < 4; i++) { x += (R() - 0.5) * r * 0.5; y += (R() - 0.5) * r * 0.5; P.push([x, y]); } line(g, P, 'rgba(160,200,255,.7)', 2); P.forEach((p) => star(g, ...p, 6, '#ffe890')); }
  },
  botany: (g, w, h, R) => {
    bg(g, w, h, '#f4ead0');
    for (let i = 0; i < 3; i++) { const x = w * (0.2 + i * 0.3); line(g, [[x, h * 0.8], [x, h * 0.3]], '#5a8a48', 4); for (let k = 0; k < 4; k++) ell(g, x + (k % 2 ? 1 : -1) * w * 0.04, h * (0.7 - k * 0.09), w * 0.045, h * 0.025, '#6aa050', k % 2 ? -0.5 : 0.5); rosette(g, x, h * 0.28, w * 0.08, ['#e86a7a', '#f0b040', '#8a7ad8'][i], '#fff0b0', 6); scribble(g, x - w * 0.08, h * 0.86, w * 0.16, 2, 9, '#9a8a78', R); }
    vign(g, w, h, 0.2);
  },
};
