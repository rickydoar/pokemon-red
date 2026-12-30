import { ART } from '../../../hd/rooms/cozy/art.js';
import { FONT } from '../../../hd/rooms/civic/kit.js';
import * as P from '../../../hd/rooms/civic/paint.js';

// Painters for windows, banners, screens and floor markings.

export { ART };
export const css = (c) => P.css(typeof c === 'number' ? c : 0xffffff);
export const tone = (c, k, a = 1) => { const f = (s) => Math.max(0, Math.min(255, Math.round(((c >> s) & 255) * k))); return `rgba(${f(16)},${f(8)},${f(0)},${a})`; };
const TAU = Math.PI * 2;
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
const line = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const star = (g, x, y, r, c, n = 5, k = 0.45, rot = 0) => poly(g, Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * TAU - Math.PI / 2 + rot, q = i % 2 ? r * k : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), c);
const weave = (g, w, h, a = 0.07) => { for (let y = 0; y < h; y += 4) rect(g, 0, y, w, 1.5, `rgba(30,20,20,${a})`); for (let x = 0; x < w; x += 6) rect(g, x, 0, 1.5, h, 'rgba(255,255,255,.04)'); };

function cloud(g, x, y, s, c = '#fff', sh = 'rgba(190,210,240,.9)') {
  const L = [[-1.2, 0.25, 0.5], [-0.5, -0.1, 0.8], [0.3, -0.25, 0.9], [1.1, 0.15, 0.6]];
  for (const [a, b, r] of L) P.circ(g, x + a * s, y + b * s, r * s, sh);
  for (const [a, b, r] of L) P.circ(g, x + a * s - s * 0.1, y + b * s - s * 0.18, r * s * 0.8, c);
}

/** Type emblems, centered, radius r. */
export function emblem(g, kind, x, y, r, c, bg) {
  g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = c; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round';
  const path = (f) => { g.beginPath(); f(); g.fill(); };
  switch (kind) {
    case 'bolt': poly(g, [[0.25, -1], [-0.6, 0.15], [-0.05, 0.15], [-0.3, 1], [0.6, -0.25], [0.05, -0.25]], c); break;
    case 'leaf': path(() => { g.moveTo(-0.7, 0.8); g.bezierCurveTo(-1, -0.4, 0, -0.9, 0.85, -0.9); g.bezierCurveTo(0.9, 0.1, 0.3, 0.9, -0.7, 0.8); }); line(g, [[-0.8, 0.9], [0.5, -0.5]], bg, 0.1); for (const t of [-0.2, 0.15]) { line(g, [[t, -t], [t - 0.05, -t - 0.4]], bg, 0.07); line(g, [[t, -t], [t + 0.4, -t + 0.05]], bg, 0.07); } break;
    case 'flame': path(() => { g.moveTo(0.1, -1); g.bezierCurveTo(0.3, -0.5, 0.85, -0.2, 0.75, 0.35); g.bezierCurveTo(0.65, 1.1, -0.65, 1.1, -0.75, 0.35); g.bezierCurveTo(-0.8, 0, -0.5, -0.3, -0.4, -0.55); g.bezierCurveTo(-0.3, -0.3, -0.2, -0.2, -0.1, -0.2); g.bezierCurveTo(-0.2, -0.5, 0, -0.8, 0.1, -1); }); P.ell(g, 0, 0.45, 0.3, 0.36, bg); break;
    case 'drop': path(() => { g.moveTo(0, -1); g.bezierCurveTo(0.4, -0.4, 0.75, 0, 0.75, 0.3); g.arc(0, 0.3, 0.75, 0, Math.PI); g.bezierCurveTo(-0.75, 0, -0.4, -0.4, 0, -1); }); P.ell(g, -0.3, 0.35, 0.12, 0.24, bg, 0.3); break;
    case 'eye': path(() => { g.moveTo(-1, 0); g.quadraticCurveTo(0, -1, 1, 0); g.quadraticCurveTo(0, 1, -1, 0); }); P.circ(g, 0, 0, 0.36, bg); P.circ(g, 0, 0, 0.16, c); for (let i = -2; i <= 2; i++) { const a = -Math.PI / 2 + i * 0.4; line(g, [[Math.cos(a) * 0.75, Math.sin(a) * 0.75], [Math.cos(a) * 1.0, Math.sin(a) * 1.0]], c, 0.09); } break;
    case 'fist': g.beginPath(); g.roundRect(-0.65, -0.6, 1.3, 1.0, 0.25); g.fill(); rect(g, -0.4, 0.3, 0.8, 0.6, c); for (const t of [-0.32, 0, 0.32]) line(g, [[t, -0.6], [t, -0.15]], bg, 0.07); line(g, [[-0.65, 0.05], [0.1, 0.05]], bg, 0.08); line(g, [[-0.45, 0.55], [0.45, 0.55]], bg, 0.07); break;
    case 'rock': poly(g, [[-0.9, 0.7], [-0.7, -0.2], [-0.2, -0.85], [0.45, -0.6], [0.9, 0.1], [0.8, 0.7]], c); line(g, [[-0.2, -0.85], [-0.1, -0.1], [0.9, 0.1]], bg, 0.07); line(g, [[-0.1, -0.1], [-0.3, 0.7]], bg, 0.07); break;
    case 'flake': for (let i = 0; i < 6; i++) { g.save(); g.rotate((i / 6) * TAU); line(g, [[0, 0], [0, -0.95]], c, 0.12); line(g, [[-0.25, -0.8], [0, -0.55], [0.25, -0.8]], c, 0.1); g.restore(); } break;
    case 'wisp': path(() => { g.moveTo(-0.7, 0.9); g.lineTo(-0.7, -0.2); g.arc(0, -0.2, 0.7, Math.PI, 0); g.lineTo(0.7, 0.9); g.lineTo(0.45, 0.65); g.lineTo(0.22, 0.9); g.lineTo(0, 0.65); g.lineTo(-0.22, 0.9); g.lineTo(-0.45, 0.65); }); P.ell(g, -0.25, -0.2, 0.12, 0.18, bg); P.ell(g, 0.25, -0.2, 0.12, 0.18, bg); break;
    case 'claw': for (const t of [-0.5, 0, 0.5]) path(() => { g.moveTo(t + 0.35, -0.95); g.quadraticCurveTo(t + 0.3, 0.2, t - 0.4, 0.95); g.quadraticCurveTo(t - 0.15, 0, t + 0.35, -0.95); }); break;
    case 'crown': poly(g, [[-0.85, 0.6], [-1, -0.5], [-0.45, 0], [0, -0.8], [0.45, 0], [1, -0.5], [0.85, 0.6]], c); rect(g, -0.85, 0.7, 1.7, 0.18, c); P.circ(g, 0, 0.25, 0.14, bg); break;
    case 'anchor': ring(g, 0, -0.75, 0.18, c, 0.12); line(g, [[0, -0.57], [0, 0.9]], c, 0.14); line(g, [[-0.4, -0.3], [0.4, -0.3]], c, 0.13); g.lineWidth = 0.14; g.beginPath(); g.arc(0, 0.15, 0.75, 0.15, Math.PI - 0.15); g.stroke(); for (const s of [-1, 1]) poly(g, [[s * 0.95, 0.3], [s * 0.55, 0.3], [s * 0.78, -0.05]], c); break;
    case 'rocket': P.text(g, 'R', 0, 0.08, 2.4, c, { font: FONT.logo }); break;
    default: ring(g, 0, 0, 0.85, c, 0.16); line(g, [[-0.85, 0], [-0.3, 0]], c, 0.14); line(g, [[0.3, 0], [0.85, 0]], c, 0.14); ring(g, 0, 0, 0.28, c, 0.13);
  }
  g.restore();
}

// ---------------------------------------------------------------- views
export const VIEW = {
  meadow: (g, w, h, R) => P.landscape('green', 3 + ((R() * 5) | 0))(g, w, h),
  sea(g, w, h, R) {
    P.fill(g, w, h, P.grad(g, 0, 0, 0, h * 0.55, ['#2f86dc', '#8ccaf4', '#e6f6f8']));
    P.glow(g, w * 0.7, h * 0.25, w * 0.4, 'rgba(255,250,220,.8)');
    cloud(g, w * 0.3, h * 0.25, w * 0.09); cloud(g, w * 0.75, h * 0.36, w * 0.06);
    P.ell(g, w * 0.2, h * 0.56, w * 0.22, h * 0.06, '#7aa8b8');
    rect(g, -4, h * 0.55, w + 8, h, P.grad(g, 0, h * 0.55, 0, h, ['#5ab4e0', '#2a80c4', '#1c5c9c']));
    for (let i = 0; i < 40; i++) { const y = h * (0.57 + R() * 0.43), l = (4 + R() * 16) * (0.5 + (y / h)); P.ell(g, R() * w, y, l, 1.5, 'rgba(255,255,255,.55)'); }
    for (let i = 0; i < 3; i++) { const x = w * (0.3 + R() * 0.5), y = h * (0.15 + R() * 0.25), s = w * 0.03; line(g, [[x - s, y], [x - s / 2, y - s / 2], [x, y], [x + s / 2, y - s / 2], [x + s, y]], '#4a5a70', 2); }
  },
  city(g, w, h, R) {
    P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#4a90dc', '#a8d4f4', '#f4ecd8']));
    cloud(g, w * 0.25, h * 0.2, h * 0.07); cloud(g, w * 0.7, h * 0.28, h * 0.05);
    const layers = [['#a8c0dc', 0.45, 0.25], ['#7c98c0', 0.6, 0.3], ['#58709c', 0.75, 0.3]];
    layers.forEach(([c, base, amp], li) => {
      for (let x = -10; x < w;) {
        const bw = w * (0.06 + R() * 0.08), top = h * (base - R() * amp);
        rect(g, x, top, bw, h, c); rect(g, x, top, bw * 0.25, h, 'rgba(255,255,255,.12)');
        if (R() < 0.3) rect(g, x + bw / 2 - 1, top - h * 0.08, 2, h * 0.08, c);
        if (li) for (let y = top + 6; y < h; y += 10) for (let q = x + 4; q < x + bw - 6; q += 8) if (R() < 0.55) rect(g, q, y, 4, 5, R() < 0.3 ? 'rgba(255,230,160,.8)' : 'rgba(220,240,255,.35)');
        x += bw + 2;
      }
    });
  },
  night(g, w, h, R) {
    P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#141a48', '#3a3a80', '#7a68a8']));
    for (let i = 0; i < 50; i++) P.circ(g, R() * w, R() * h * 0.7, 0.8 + R() * 1.6, 'rgba(255,255,255,.85)');
    P.glow(g, w * 0.6, h * 0.3, w * 0.5, 'rgba(200,210,255,.6)'); P.circ(g, w * 0.6, h * 0.3, w * 0.16, '#f4f0ff'); P.circ(g, w * 0.55, h * 0.28, w * 0.04, '#d8d4f0'); P.circ(g, w * 0.66, h * 0.34, w * 0.03, '#d8d4f0');
    for (let i = 0; i < 5; i++) P.ell(g, R() * w, h * (0.4 + R() * 0.3), w * 0.3, h * 0.02, 'rgba(160,150,220,.4)');
    for (let i = 0; i < 9; i++) { const x = (i / 8) * w, t = h * (0.12 + R() * 0.15); poly(g, [[x - w * 0.1, h], [x, h - t - h * 0.08], [x + w * 0.1, h]], '#1c1838'); }
    rect(g, 0, h * 0.92, w, h, '#1c1838');
  },
  dusk(g, w, h, R) {
    P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#2a3050', '#5a5878', '#a08080']));
    P.glow(g, w * 0.4, h * 0.3, w * 0.45, 'rgba(220,220,255,.5)'); P.circ(g, w * 0.4, h * 0.3, w * 0.12, '#e8e8f4');
    for (let i = 0; i < 6; i++) P.ell(g, R() * w, h * (0.2 + R() * 0.4), w * 0.35, h * 0.025, 'rgba(60,60,90,.6)');
    poly(g, [[-5, h], [-5, h * 0.75], [w * 0.6, h * 0.55], [w * 0.72, h * 0.55], [w + 5, h * 0.8], [w + 5, h]], '#3a3040');
    P.glow(g, w * 0.66, h * 0.55, w * 0.2, 'rgba(255,120,60,.7)');
    const br = (x, y, a, l, d) => { if (d > 4) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; line(g, [[x, y], [X, Y]], '#1e1820', 9 - d * 2); br(X, Y, a - 0.5 - R() * 0.3, l * 0.7, d + 1); br(X, Y, a + 0.4 + R() * 0.3, l * 0.7, d + 1); };
    br(w * 0.2, h + 5, -1.5, h * 0.2, 0);
  },
};

// ---------------------------------------------------------------- pieces
export const banner = (a, b, kind, label) => (g, w, h) => {
  P.fill(g, w, h, P.grad(g, 0, 0, 0, h, [tone(a, 1.15), tone(a, 0.8)]));
  rect(g, w * 0.06, 0, w * 0.05, h, css(b)); rect(g, w * 0.89, 0, w * 0.05, h, css(b)); rect(g, 0, h * 0.05, w, h * 0.025, css(b));
  for (let i = 0; i < 5; i++) poly(g, [[w * (0.2 + i * 0.15), h * 0.8], [w * (0.25 + i * 0.15), h * 0.83], [w * (0.2 + i * 0.15), h * 0.86], [w * (0.15 + i * 0.15), h * 0.83]], tone(b, 1, 0.8));
  P.circ(g, w / 2, h * 0.36, w * 0.33, css(b)); P.circ(g, w / 2, h * 0.36, w * 0.28, tone(a, 0.7));
  emblem(g, kind, w / 2, h * 0.36, w * 0.19, '#fff6e0', tone(a, 0.7));
  if (label) P.text(g, label, w / 2, h * 0.66, w * 0.16, '#fff6e0', { max: w * 0.72 });
  weave(g, w, h);
};

export const stained = (a, b) => (g, w, h, R) => {
  P.fill(g, w, h, tone(a, 0.5));
  const cols = [tone(a, 1.2), tone(a, 0.9), tone(b, 1.1), '#6a70d0', '#c8b0ff'];
  const n = 6, m = 10;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * w, y = ((j + 0.5) / m) * h, s = w / n / 2, t = h / m / 2;
    poly(g, [[x, y - t], [x + s, y], [x, y + t], [x - s, y]], cols[(i + j * 2 + ((R() * 2) | 0)) % 5]);
  }
  P.circ(g, w / 2, h * 0.35, w * 0.32, '#2a2440'); P.circ(g, w / 2, h * 0.35, w * 0.28, '#e8e0ff'); P.circ(g, w * 0.58, h * 0.32, w * 0.24, tone(a, 0.9));
  star(g, w * 0.62, h * 0.33, w * 0.07, '#fff');
  g.strokeStyle = '#2a2440'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  rect(g, w / 2 - 3, h * 0.55, 6, h, '#2a2440');
};

export const portrait = (seed) => (g, w, h, R) => {
  P.fill(g, w, h, P.grad(g, 0, 0, w, h, ['#3a3028', '#1e1a1c']));
  P.glow(g, w / 2, h * 0.4, w * 0.6, 'rgba(160,130,90,.4)');
  const coat = ['#5a2030', '#2a3a5a', '#3a4a30', '#4a3050'][seed % 4];
  P.ell(g, w / 2, h * 1.0, w * 0.42, h * 0.36, coat);
  poly(g, [[w * 0.42, h * 0.66], [w * 0.58, h * 0.66], [w / 2, h * 0.85]], '#d8d0c0');
  rect(g, w * 0.45, h * 0.52, w * 0.1, h * 0.16, '#b89880');
  const hair = ['#c8c0b8', '#3a2a20', '#7a4a2a', '#8a8a90'][seed % 4];
  if (seed % 2) P.ell(g, w / 2, h * 0.45, w * 0.22, h * 0.22, hair);
  P.ell(g, w / 2, h * 0.42, w * 0.15, h * 0.16, '#c8a890');
  g.fillStyle = hair; g.beginPath(); g.ellipse(w / 2, h * 0.36, w * 0.17, h * 0.12, 0, Math.PI, 0); g.fill();
  for (const s of [-1, 1]) P.ell(g, w / 2 + s * w * 0.06, h * 0.42, w * 0.018, h * 0.014, '#2a2020');
  line(g, [[w * 0.46, h * 0.51], [w * 0.54, h * 0.51]], '#7a5048', 3);
  if (seed % 2 === 0) { g.strokeStyle = '#d8b060'; g.lineWidth = 2; for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * w * 0.06, h * 0.42, w * 0.04, 0, 7); g.stroke(); } }
  for (let i = 0; i < 80; i++) P.ell(g, R() * w, R() * h, 8, 3, 'rgba(0,0,0,.06)', R() * 3);
  const gr = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, h * 0.7); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
};

export const monitor = (kind, col = '#ff5040') => (g, w, h, R) => {
  P.fill(g, w, h, '#0c1018');
  for (let x = 0; x < w; x += 24) rect(g, x, 0, 1, h, 'rgba(255,255,255,.06)'); for (let y = 0; y < h; y += 24) rect(g, 0, y, w, 1, 'rgba(255,255,255,.06)');
  if (kind === 0) {
    for (let i = 1; i < 5; i++) ring(g, w / 2, h / 2, i * h * 0.11, col + '80', 2);
    g.fillStyle = col + '60'; g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, h * 0.44, -1, -0.3); g.fill();
    for (let i = 0; i < 6; i++) P.circ(g, w / 2 + (R() - 0.5) * h * 0.6, h / 2 + (R() - 0.5) * h * 0.6, 5, '#ffe080');
  } else if (kind === 1) {
    for (let i = 0; i < 10; i++) { const v = h * (0.15 + R() * 0.55); rect(g, w * 0.08 + i * w * 0.085, h * 0.88 - v, w * 0.06, v, i % 3 ? col : '#ffd060'); }
    P.text(g, 'SECTOR 4', w * 0.3, h * 0.12, h * 0.11, col);
  } else if (kind === 2) {
    emblem(g, 'rocket', w / 2, h * 0.45, h * 0.3, col, '#0c1018');
    P.text(g, 'RESTRICTED', w / 2, h * 0.88, h * 0.11, '#ffd060');
  } else {
    for (let i = 0; i < 9; i++) rect(g, w * 0.08, h * (0.1 + i * 0.09), w * (0.2 + R() * 0.6), h * 0.035, i % 4 ? col : '#ffffff');
  }
  for (let y = 0; y < h; y += 4) rect(g, 0, y, w, 1, 'rgba(0,0,0,.25)');
};

export const whiteboard = (g, w, h, R) => {
  P.fill(g, w, h, '#f8fafc');
  P.text(g, 'Q3 PLAN', w * 0.25, h * 0.14, h * 0.1, '#2a4a90', { font: FONT.sans, weight: 700 });
  line(g, [[w * 0.08, h * 0.28], [w * 0.08, h * 0.85], [w * 0.5, h * 0.85]], '#555', 3);
  line(g, Array.from({ length: 7 }, (_, i) => [w * (0.1 + i * 0.065), h * (0.78 - i * 0.07 - R() * 0.08)]), '#e04a40', 5);
  for (let i = 0; i < 3; i++) { g.strokeStyle = '#3a8a5a'; g.lineWidth = 3; g.strokeRect(w * 0.6, h * (0.15 + i * 0.27), w * 0.3, h * 0.17); if (i < 2) line(g, [[w * 0.75, h * (0.32 + i * 0.27)], [w * 0.75, h * (0.42 + i * 0.27)]], '#3a8a5a', 3); for (let k = 0; k < 2; k++) rect(g, w * 0.64, h * (0.2 + i * 0.27 + k * 0.05), w * (0.12 + R() * 0.1), 4, '#889'); }
  for (let i = 0; i < 4; i++) rect(g, w * (0.52 + (i % 2) * 0.01), h * (0.2 + i * 0.17), w * 0.06, w * 0.06, ['#ffe070', '#ffb0c0', '#a0e0ff', '#b0f0a0'][i]);
};

export const abstract = (a, b, seed) => (g, w, h, R) => {
  P.fill(g, w, h, '#f4f0e8');
  const cols = [css(a), css(b), tone(a, 0.6), '#e8e0d0', tone(b, 0.8)];
  if (seed % 2) { for (let i = 0; i < 6; i++) P.circ(g, R() * w, R() * h, h * (0.1 + R() * 0.3), cols[i % 5]); }
  else { for (let i = 0; i < 5; i++) rect(g, R() * w * 0.7, R() * h * 0.6, w * (0.15 + R() * 0.3), h * (0.15 + R() * 0.35), cols[i % 5]); line(g, [[0, h * 0.6], [w, h * 0.6]], '#333', 5); line(g, [[w * 0.4, 0], [w * 0.4, h]], '#333', 5); }
};

export const logo = (a, b, label) => (g, w, h) => {
  P.fill(g, w, h, P.grad(g, 0, 0, w, h, [tone(a, 1.1), tone(a, 0.75)]));
  P.circ(g, h * 0.55, h / 2, h * 0.32, css(b)); emblem(g, 'ball', h * 0.55, h / 2, h * 0.22, '#fff', css(b));
  P.text(g, label, (w + h) / 2, h / 2 + h * 0.03, h * 0.42, '#fff', { max: w - h * 1.3, spacing: 0.06 });
};

export const plaque = (label, bg = '#3a2a20', fg = '#f0d090') => (g, w, h) => {
  P.fill(g, w, h, bg); g.strokeStyle = fg; g.lineWidth = h * 0.05; g.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
  P.text(g, label, w / 2, h / 2 + 2, h * 0.5, fg, { max: w * 0.85, font: FONT.serif, weight: 700, spacing: 0.08 });
};

export const exitSign = (g, w, h) => {
  P.fill(g, w, h, '#1e9a58');
  P.text(g, 'EXIT', w * 0.58, h / 2 + 2, h * 0.62, '#fff');
  poly(g, [[w * 0.08, h / 2], [w * 0.22, h * 0.25], [w * 0.22, h * 0.4], [w * 0.3, h * 0.4], [w * 0.3, h * 0.6], [w * 0.22, h * 0.6], [w * 0.22, h * 0.75]], '#fff');
};

export const doormat = (a, b) => (g, w, h) => {
  P.fill(g, w, h, tone(a, 0.9));
  g.strokeStyle = css(b); g.lineWidth = h * 0.06; g.beginPath(); g.roundRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8, h * 0.12); g.stroke();
  for (let i = -1; i <= 1; i++) { const x = w / 2 + i * w * 0.26, s = h * 0.17; line(g, [[x - s, h / 2 - s * 0.5], [x, h / 2 + s * 0.5], [x + s, h / 2 - s * 0.5]], css(b), h * 0.08); }
  weave(g, w, h, 0.12);
};

export const hazard = (g, w, h) => { P.fill(g, w, h, '#222'); for (let x = -h; x < w + h; x += h * 0.5) poly(g, [[x, h], [x + h * 0.25, h], [x + h * 1.25, 0], [x + h, 0]], '#f0b030'); };

export const tapestry = (a, b) => (g, w, h, R) => {
  P.fill(g, w, h, tone(a, 0.8));
  g.strokeStyle = css(b); g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 3; g.strokeRect(26, 26, w - 52, h - 52);
  for (let i = 0; i < 3; i++) { const y = h * (0.25 + i * 0.25); poly(g, [[w / 2, y - h * 0.11], [w * 0.8, y], [w / 2, y + h * 0.11], [w * 0.2, y]], tone(b, 0.9)); poly(g, [[w / 2, y - h * 0.07], [w * 0.68, y], [w / 2, y + h * 0.07], [w * 0.32, y]], tone(a, 0.6)); star(g, w / 2, y, w * 0.08, css(b), 8, 0.5); }
  for (let i = 0; i < 20; i++) P.ell(g, R() * w, R() * h, 20, 30, 'rgba(20,10,10,.08)');
  weave(g, w, h, 0.12);
};

export const scrollArt = (a) => (g, w, h, R) => {
  P.fill(g, w, h, '#e8dcc0'); rect(g, 0, 0, w, h * 0.1, css(a)); rect(g, 0, h * 0.92, w, h * 0.08, css(a));
  g.strokeStyle = '#2a2430'; g.lineWidth = w * 0.07; g.lineCap = 'round'; g.beginPath(); g.arc(w / 2, h * 0.32, w * 0.26, 0.3, 5.8); g.stroke();
  for (let i = 0; i < 4; i++) { const y = h * (0.55 + i * 0.09); line(g, [[w * 0.38, y], [w * 0.62, y + 4]], '#2a2430', 7); line(g, [[w * 0.5, y - 10], [w * (0.45 + R() * 0.1), y + 16]], '#2a2430', 7); }
  rect(g, w * 0.7, h * 0.82, w * 0.1, w * 0.1, '#b83a30');
};

export const flags = (g, w, h) => {
  const C = ['#d8403a', '#f0c040', '#2a4a90', '#ffffff'];
  for (let i = 0; i < 4; i++) {
    const x = (i * w) / 4, s = w / 4; rect(g, x, 0, s, h, C[i]);
    if (i === 0) rect(g, x + s * 0.4, 0, s * 0.2, h, C[3]); if (i === 1) poly(g, [[x, 0], [x + s, 0], [x, h]], C[2]); if (i === 2) P.circ(g, x + s / 2, h / 2, s * 0.25, C[3]); if (i === 3) { rect(g, x, h * 0.4, s, h * 0.2, C[0]); rect(g, x + s * 0.4, 0, s * 0.2, h, C[0]); }
  }
};

// ---------------------------------------------------------------- floor markings, drawn in metres
const rugs = new Map();
export function rug(g, x, z, w, d, a, b, c = 0xf0e0c0) {
  const long = Math.max(w, d), short = Math.min(w, d), asp = Math.round((long / short) * 5) / 5;
  const key = [a, b, c, asp].join();
  let cv = rugs.get(key);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = Math.round(320 * asp); cv.height = 320;
    let n = 11; ART.rug(tone(a, 0.85), tone(b, 0.95), css(c), tone(a, 0.55))(cv.getContext('2d'), cv.width, cv.height, () => ((n = (n * 16807) % 2147483647) / 2147483647));
    if (rugs.size > 12) rugs.clear(); rugs.set(key, cv);
  }
  g.save(); g.translate(x, z); if (d > w) g.rotate(Math.PI / 2);
  for (let t = -short / 2 + 0.08; t < short / 2 - 0.05; t += 0.1) for (const s of [-1, 1]) rect(g, s * (long / 2) - (s < 0 ? 0.13 : 0), t, 0.13, 0.045, css(c));
  g.fillStyle = 'rgba(20,10,5,.25)'; g.fillRect(-long / 2 - 0.04, -short / 2 - 0.02, long + 0.1, short + 0.1);
  g.drawImage(cv, -long / 2, -short / 2, long, short);
  g.restore();
}

export function runner(g, x0, z0, x1, z1, w, a, b, c = 0xf0e0c0) {
  const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.5) return;
  g.save(); g.translate(x0, z0); g.rotate(Math.atan2(z1 - z0, x1 - x0));
  rect(g, 0, -w / 2, L, w, tone(a, 0.7)); rect(g, 0, -w / 2 + 0.1, L, w - 0.2, css(b)); rect(g, 0, -w / 2 + 0.2, L, w - 0.4, css(a));
  rect(g, 0, -w / 2 + 0.32, L, 0.04, tone(c, 1, 0.7)); rect(g, 0, w / 2 - 0.36, L, 0.04, tone(c, 1, 0.7));
  for (let t = 0.8; t < L - 0.5; t += 1.6) { const s = w * 0.18; poly(g, [[t - s * 1.3, 0], [t, -s], [t + s * 1.3, 0], [t, s]], tone(b, 1, 0.55)); poly(g, [[t - s * 0.6, 0], [t, -s * 0.45], [t + s * 0.6, 0], [t, s * 0.45]], css(a)); }
  g.restore();
}

export function court(g, x, z, w, d, a, b, kind) {
  g.save(); g.translate(x, z);
  if (w > d) { g.rotate(Math.PI / 2); [w, d] = [d, w]; }
  rect(g, -w / 2 - 0.6, -d / 2 - 0.6, w + 1.2, d + 1.2, tone(a, 0.55, 0.55));
  rect(g, -w / 2, -d / 2, w, d, 'rgba(245,240,230,.55)');
  rect(g, -w / 2, -d / 2, w, d / 2, tone(a, 1, 0.3)); rect(g, -w / 2, 0, w, d / 2, tone(a, 1, 0.16));
  for (const s of [-1, 1]) { g.fillStyle = tone(a, 0.9, 0.35); g.beginPath(); g.moveTo(-w / 2, s * d / 2); g.lineTo(w / 2, s * d / 2); g.lineTo(w / 2, s * d * 0.3); g.quadraticCurveTo(0, s * d * 0.16, -w / 2, s * d * 0.3); g.fill(); }
  g.strokeStyle = 'rgba(255,252,240,.95)'; g.lineWidth = 0.16; g.strokeRect(-w / 2, -d / 2, w, d);
  g.strokeStyle = css(b); g.lineWidth = 0.07; g.strokeRect(-w / 2 - 0.3, -d / 2 - 0.3, w + 0.6, d + 0.6);
  line(g, [[-w / 2, 0], [w / 2, 0]], 'rgba(255,252,240,.95)', 0.14);
  const r = Math.min(w, d) * 0.17;
  P.circ(g, 0, 0, r, tone(a, 0.75)); ring(g, 0, 0, r, 'rgba(255,252,240,.95)', 0.16); ring(g, 0, 0, r * 0.82, css(b), 0.07);
  emblem(g, kind, 0, 0, r * 0.55, '#fff8e8', tone(a, 0.75));
  for (const s of [-1, 1]) {
    g.strokeStyle = 'rgba(255,252,240,.9)'; g.lineWidth = 0.1; g.strokeRect(-w * 0.22, s * d * 0.36 - d * 0.06, w * 0.44, d * 0.12);
    for (let i = -1; i <= 1; i++) ring(g, i * w * 0.13, s * d * 0.36, Math.min(0.35, w * 0.05), css(b), 0.07);
  }
  g.restore();
}

export function medallion(g, x, z, r, a, b, kind, bgc) {
  P.circ(g, x, z, r, tone(a, 0.7)); P.circ(g, x, z, r * 0.93, css(b)); P.circ(g, x, z, r * 0.88, bgc ? css(bgc) : css(a));
  for (let i = 0; i < 24; i++) { const t = (i / 24) * TAU; P.circ(g, x + Math.cos(t) * r * 0.8, z + Math.sin(t) * r * 0.8, r * 0.025, css(b)); }
  ring(g, x, z, r * 0.72, css(b), r * 0.03);
  if (kind === 'compass') { star(g, x, z, r * 0.5, tone(b, 0.9), 4, 0.25, Math.PI / 4); star(g, x, z, r * 0.68, css(b), 4, 0.22); P.circ(g, x, z, r * 0.1, css(a)); }
  else if (kind === 'sigil') { for (let k = 0; k < 2; k++) { const pts = [0, 1, 2, 3].map((i) => { const t = (i / 3) * TAU + k * Math.PI; return [x + Math.cos(t) * r * 0.68, z + Math.sin(t) * r * 0.68]; }); line(g, pts, css(b), r * 0.03); } ring(g, x, z, r * 0.34, css(b), r * 0.03); P.circ(g, x, z, r * 0.2, css(b)); P.circ(g, x + r * 0.08, z - r * 0.05, r * 0.17, bgc ? css(bgc) : css(a)); }
  else emblem(g, kind, x, z, r * 0.45, css(b), bgc ? css(bgc) : css(a));
}

export function lane(g, x0, z0, x1, z1, w, col, dash = false) {
  g.save(); g.strokeStyle = col; g.lineWidth = w; if (dash) g.setLineDash([0.8, 0.5]); g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); g.restore();
}
