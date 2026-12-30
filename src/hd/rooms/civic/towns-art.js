import { rng } from '../../../core.js';
import { FONT } from './kit.js';
import { css, grad, fill, circ, ell, rr, text, ball2d, heart, sparkle } from './paint.js';

// 2D painters for the later towns: emblems, window views, boards, posters and signs.

const PI = Math.PI, TAU = PI * 2;
export const SERIF = { font: FONT.serif, weight: 700 };
const SANS = { font: FONT.sans, weight: 800 };

/** Mix two hex colors into a css string. */
export function tint(a, b, t) {
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return css((ch(16) << 16) | (ch(8) << 8) | ch(0));
}
export const dark = (c, t = 0.4) => tint(c, 0x1a1428, t);
export const light = (c, t = 0.5) => tint(c, 0xffffff, t);

function poly(g, pts, c) { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
function line(g, pts, c, w) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function ring(g, x, y, r, c, w) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
function star(g, x, y, r, n, inner, c, rot = -PI / 2) { poly(g, Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i / n) * PI, d = i % 2 ? r * inner : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; }), c); }
function halo(g, x, y, r, rgb, a = 0.8) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }

// ---------------------------------------------------------------- emblems
/** Town emblem centered at (x, y) in one color. Works in any unit. */
export function icon(g, kind, x, y, r, c) {
  g.save(); g.translate(x, y); g.scale(r, r);
  g.fillStyle = g.strokeStyle = c; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 0.16;
  const L = (pts, w = 0.16) => line(g, pts, c, w);
  const arc = (cx, cy, rad, a0, a1, w = 0.16) => { g.lineWidth = w; g.beginPath(); g.arc(cx, cy, rad, a0, a1); g.stroke(); };
  switch (kind) {
    case 'verm': // anchor
      arc(0, -0.72, 0.18, 0, TAU, 0.12); L([[0, -0.54], [0, 0.85]]); L([[-0.42, -0.28], [0.42, -0.28]]);
      arc(0, 0.12, 0.72, 0.15, PI - 0.15);
      for (const s of [-1, 1]) poly(g, [[s * 0.74, 0.02], [s * 0.98, 0.36], [s * 0.5, 0.34]], c);
      break;
    case 'rt': // tunnel mouth under a ridge
      poly(g, [[-1, 0.7], [-0.45, -0.35], [-0.2, -0.1], [0.15, -0.85], [1, 0.7], [0.42, 0.7], [0.42, 0.35], [0.3, 0.12], [0, 0.02], [-0.3, 0.12], [-0.42, 0.35], [-0.42, 0.7]], c);
      L([[-0.95, 0.88], [0.95, 0.88]], 0.1);
      break;
    case 'lav': // sprig of lavender
      L([[0, 0.95], [0, -0.6]], 0.1);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) ell(g, s * (0.2 - i * 0.02), 0.2 - i * 0.24, 0.17 - i * 0.015, 0.11, c, -s * 0.6);
      ell(g, 0, -0.95, 0.1, 0.14, c);
      for (const s of [-1, 1]) ell(g, s * 0.3, 0.68, 0.3, 0.1, c, -s * 0.5);
      break;
    case 'cel': // rainbow over a blossom
      for (let i = 0; i < 3; i++) arc(0, 0.35, 0.92 - i * 0.26, PI, TAU, 0.15);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - PI / 2; circ(g, Math.cos(a) * 0.2, 0.55 + Math.sin(a) * 0.2, 0.14, c); }
      break;
    case 'fuch': // paw print
      ell(g, 0, 0.35, 0.5, 0.4, c);
      for (const [a, b, t] of [[-0.68, -0.12, -0.4], [-0.27, -0.55, -0.15], [0.27, -0.55, 0.15], [0.68, -0.12, 0.4]]) ell(g, a, b, 0.19, 0.26, c, t);
      break;
    case 'saff': // tower and psychic rings
      poly(g, [[-0.3, 0.95], [-0.3, -0.3], [-0.14, -0.3], [-0.14, -0.55], [-0.04, -0.55], [0, -1], [0.04, -0.55], [0.14, -0.55], [0.14, -0.3], [0.3, -0.3], [0.3, 0.95]], c);
      rect(g, -0.72, 0.2, 0.28, 0.75, c); rect(g, 0.44, 0.0, 0.28, 0.95, c);
      arc(0, -0.2, 0.62, PI * 1.05, PI * 1.3, 0.1); arc(0, -0.2, 0.62, PI * 1.7, PI * 1.95, 0.1);
      arc(0, -0.2, 0.88, PI * 1.08, PI * 1.32, 0.1); arc(0, -0.2, 0.88, PI * 1.68, PI * 1.92, 0.1);
      break;
    case 'cin': // flame
      g.beginPath(); g.moveTo(0.05, -1);
      g.bezierCurveTo(0.3, -0.5, 0.8, -0.2, 0.68, 0.35); g.bezierCurveTo(0.6, 0.8, 0.3, 0.95, 0, 0.95);
      g.bezierCurveTo(-0.35, 0.95, -0.68, 0.75, -0.68, 0.3); g.bezierCurveTo(-0.68, -0.05, -0.45, -0.25, -0.4, -0.55);
      g.bezierCurveTo(-0.25, -0.4, -0.2, -0.3, -0.18, -0.2); g.bezierCurveTo(-0.1, -0.5, -0.05, -0.75, 0.05, -1);
      g.moveTo(0, 0.05); g.bezierCurveTo(0.2, 0.3, 0.32, 0.45, 0.28, 0.6); g.bezierCurveTo(0.22, 0.85, -0.22, 0.85, -0.28, 0.6); g.bezierCurveTo(-0.32, 0.45, -0.1, 0.3, 0, 0.05);
      g.fill('evenodd');
      break;
    case 'ind': // crown in laurels
      poly(g, [[-0.5, 0.25], [-0.6, -0.4], [-0.25, -0.1], [0, -0.6], [0.25, -0.1], [0.6, -0.4], [0.5, 0.25]], c);
      rect(g, -0.5, 0.36, 1, 0.14, c);
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = PI / 2 - s * (0.25 + i * 0.36); ell(g, Math.cos(a) * 0.88, Math.sin(a) * 0.88 - 0.05, 0.17, 0.08, c, a + PI / 2 + s * 0.5); }
      break;
    default: circ(g, 0, 0, 0.8, c);
  }
  g.restore();
}

// ---------------------------------------------------------------- scenery helpers
function cloud(g, x, y, s, R, lit = 'rgba(255,255,255,.96)', shade = 'rgba(200,215,240,.9)') {
  const puffs = Array.from({ length: 9 }, (_, i) => { const t = i / 8, k = Math.sin(t * PI); return [x + (t - 0.5) * s * 3.2, y - k * s * 0.45 - R() * s * 0.15, s * (0.3 + k * 0.45 + R() * 0.12)]; });
  g.save(); g.beginPath(); g.rect(x - s * 3, y - s * 2, s * 6, s * 2.25); g.clip();
  for (const [px, py, r] of puffs) circ(g, px, py + s * 0.12, r, shade);
  for (const [px, py, r] of puffs) circ(g, px + r * 0.08, py - r * 0.05, r * 0.92, lit);
  g.restore();
}
function ridge(g, w, h, y, amp, c, R, f = 6) {
  g.fillStyle = c; g.beginPath(); g.moveTo(-5, h + 5);
  const ph = R() * 6;
  for (let i = 0; i <= 48; i++) { const t = i / 48; g.lineTo(-5 + t * (w + 10), y - amp * (0.5 + 0.35 * Math.sin(t * f + ph) + 0.15 * Math.sin(t * f * 2.3 + ph * 2))); }
  g.lineTo(w + 5, h + 5); g.fill();
}
function crag(g, w, h, y, amp, c, R, n = 14) {
  const pts = [[-5, h + 5]];
  for (let i = 0; i <= n; i++) pts.push([-5 + (i / n) * (w + 10), y - amp * (i % 2 ? 0.5 + R() * 0.5 : R() * 0.5)]);
  pts.push([w + 5, h + 5]); poly(g, pts, c);
}
function peak(g, x, base, w, h, lit, shade, snow) {
  const top = base - h;
  g.fillStyle = shade; g.beginPath(); g.moveTo(x - w, base); g.quadraticCurveTo(x - w * 0.3, base - h * 0.45, x - w * 0.04, top); g.lineTo(x + w * 0.04, top); g.quadraticCurveTo(x + w * 0.3, base - h * 0.45, x + w, base); g.fill();
  g.fillStyle = lit; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w * 0.04, top); g.quadraticCurveTo(x + w * 0.3, base - h * 0.45, x + w, base); g.lineTo(x + w * 0.1, base); g.lineTo(x + w * 0.18, base - h * 0.35); g.lineTo(x + w * 0.02, base - h * 0.6); g.fill();
  if (snow) poly(g, [[x, top - 1], [x + w * 0.24, top + h * 0.3], [x + w * 0.12, top + h * 0.25], [x + w * 0.05, top + h * 0.36], [x - w * 0.06, top + h * 0.26], [x - w * 0.14, top + h * 0.33], [x - w * 0.23, top + h * 0.3]], snow);
}
function tree(g, x, y, s, cols, R, trunk = '#7a5444') {
  g.fillStyle = trunk; g.beginPath(); g.moveTo(x - s * 0.16, y); g.quadraticCurveTo(x - s * 0.06, y - s, x - s * 0.08, y - s * 1.8); g.lineTo(x + s * 0.08, y - s * 1.8); g.quadraticCurveTo(x + s * 0.06, y - s, x + s * 0.16, y); g.fill();
  bush(g, x, y - s * 2.1, s, cols, R);
}
function bush(g, x, cy, s, cols, R) {
  const blobs = [[0, 0, 0.75], [-0.6, 0.25, 0.55], [0.6, 0.25, 0.55], [-0.3, -0.45, 0.55], [0.35, -0.4, 0.55], [0, 0.4, 0.6]];
  for (const [bx, by, r] of blobs) circ(g, x + bx * s, cy + by * s, r * s, cols[0]);
  for (const [bx, by, r] of blobs) for (let i = 0; i < 4; i++) circ(g, x + (bx + 0.1 + (R() - 0.3) * 0.4) * s, cy + (by - 0.12 - R() * 0.2) * s, r * s * 0.5, cols[1]);
  for (const [bx, by, r] of blobs) for (let i = 0; i < 3; i++) circ(g, x + (bx + 0.15 + R() * 0.25) * s, cy + (by - 0.25 - R() * 0.15) * s, r * s * 0.28, cols[2]);
}
function pine(g, x, y, s, c, c2) {
  rect(g, x - s * 0.08, y - s * 0.5, s * 0.16, s * 0.5, '#5a4038');
  for (let i = 0; i < 4; i++) {
    const by = y - s * (0.35 + i * 0.55), bw = s * (0.75 - i * 0.14), ty = by - s * 0.95;
    poly(g, [[x - bw, by], [x, ty], [x + bw, by]], c);
    if (c2) poly(g, [[x + bw * 0.1, by], [x, ty], [x + bw, by]], c2);
  }
}
function palm(g, x, y, s, lean, c, c2, trunk = '#8a6448') {
  const tx = x + lean * s, ty = y - s * 3;
  g.strokeStyle = trunk; g.lineWidth = s * 0.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * s * 0.1, y - s * 1.8, tx, ty); g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = -PI * 1.1 + (i / 7) * PI * 1.2, l = s * (1.2 + (i % 2) * 0.3), ex = tx + Math.cos(a) * l, ey = ty + Math.sin(a) * l * 0.6 + s * 0.45;
    g.fillStyle = i % 2 ? c : c2; g.beginPath(); g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + Math.cos(a) * l * 0.6, ty + Math.sin(a) * l - s * 0.3, ex, ey);
    g.quadraticCurveTo(tx + Math.cos(a) * l * 0.5, ty + Math.sin(a) * l * 0.5 + s * 0.15, tx, ty); g.fill();
  }
}
function acacia(g, x, y, s, c, c2) {
  line(g, [[x, y], [x + s * 0.05, y - s * 1.1], [x - s * 0.6, y - s * 1.8]], c, s * 0.12); line(g, [[x + s * 0.05, y - s * 1.1], [x + s * 0.7, y - s * 1.8]], c, s * 0.1);
  ell(g, x, y - s * 1.9, s * 1.4, s * 0.28, c); ell(g, x - s * 0.5, y - s * 2.05, s * 0.8, s * 0.25, c); ell(g, x + s * 0.5, y - s * 2.08, s * 0.7, s * 0.24, c);
  if (c2) { ell(g, x - s * 0.4, y - s * 2.15, s * 0.6, s * 0.12, c2); ell(g, x + s * 0.6, y - s * 2.17, s * 0.5, s * 0.11, c2); }
}
function ripples(g, w, y0, y1, R, c, n = 30) { for (let i = 0; i < n; i++) { const t = R(); ell(g, R() * w, y0 + (y1 - y0) * t, w * (0.02 + R() * 0.06) * (0.6 + t), 1 + t * 1.6, c); } }
function gull(g, x, y, s, c) { g.strokeStyle = c; g.lineWidth = Math.max(1.5, s * 0.22); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s * 0.5, y - s * 0.7, x, y); g.quadraticCurveTo(x + s * 0.5, y - s * 0.7, x + s, y); g.stroke(); }
function stars(g, w, h, R, n) { for (let i = 0; i < n; i++) circ(g, R() * w, R() * h, 0.7 + R() * 1.4, `rgba(255,255,255,${0.5 + R() * 0.5})`); }
function skyline(g, w, base, u, hmax, c, R, lit, litK = 0.4) {
  for (let x = -10; x < w + 10;) {
    const bw = u * (0.08 + R() * 0.1), bh = hmax * (0.35 + R() * 0.65);
    rect(g, x, base - bh, bw, bh + 4, c);
    if (R() < 0.4) rect(g, x + bw * 0.25, base - bh - u * 0.04, bw * 0.5, u * 0.05, c);
    if (R() < 0.3) rect(g, x + bw * 0.48, base - bh - u * 0.12, Math.max(1.5, u * 0.008), u * 0.12, c);
    if (lit) for (let wy = base - bh + u * 0.025; wy < base - u * 0.02; wy += u * 0.04) for (let wx = x + u * 0.015; wx < x + bw - u * 0.025; wx += u * 0.035) if (R() < litK) rect(g, wx, wy, u * 0.018, u * 0.022, lit);
    x += bw + u * R() * 0.02;
  }
}
function house(g, x, y, s, wall, roof, win) {
  rect(g, x - s * 0.5, y - s * 0.6, s, s * 0.6, wall);
  poly(g, [[x - s * 0.65, y - s * 0.55], [x, y - s * 1.05], [x + s * 0.65, y - s * 0.55]], roof);
  rect(g, x - s * 0.3, y - s * 0.42, s * 0.2, s * 0.2, win); rect(g, x + s * 0.1, y - s * 0.42, s * 0.2, s * 0.2, win);
}
function liner(g, x, y, s) {
  // ocean liner, waterline at y, bow to the right
  for (const o of [-0.35, 0.05, 0.45]) { poly(g, [[x + (o - 0.12) * s, y - s * 0.6], [x + (o - 0.16) * s, y - s * 1.05], [x + (o + 0.06) * s, y - s * 1.05], [x + (o + 0.12) * s, y - s * 0.6]], '#e8603a'); poly(g, [[x + (o - 0.15) * s, y - s * 0.93], [x + (o - 0.16) * s, y - s * 1.05], [x + (o + 0.06) * s, y - s * 1.05], [x + (o + 0.075) * s, y - s * 0.93]], '#2c3450'); }
  rr(g, x - s * 0.7, y - s * 0.72, s * 1.45, s * 0.2, s * 0.05, '#f4f0ea'); rr(g, x - s * 1.0, y - s * 0.55, s * 2.0, s * 0.25, s * 0.05, '#fffaf2');
  for (let i = 0; i < 12; i++) rect(g, x - s * 0.9 + i * s * 0.155, y - s * 0.49, s * 0.09, s * 0.08, '#4a6a98');
  for (let i = 0; i < 8; i++) rect(g, x - s * 0.6 + i * s * 0.16, y - s * 0.67, s * 0.09, s * 0.07, '#4a6a98');
  poly(g, [[x - s * 1.25, y - s * 0.34], [x + s * 1.4, y - s * 0.4], [x + s * 1.15, y], [x - s * 1.1, y]], '#2c3c68');
  poly(g, [[x - s * 1.14, y - s * 0.1], [x + s * 1.21, y - s * 0.1], [x + s * 1.15, y], [x - s * 1.1, y]], '#d8483a');
  for (let i = 0; i < 10; i++) circ(g, x - s * 0.95 + i * s * 0.21, y - s * 0.22, s * 0.035, '#ffe0a0');
}
function sail(g, x, y, s, c = '#fff8ee') {
  poly(g, [[x, y - s * 1.3], [x, y - s * 0.25], [x + s * 0.7, y - s * 0.25]], c); poly(g, [[x - s * 0.08, y - s * 1.0], [x - s * 0.08, y - s * 0.25], [x - s * 0.5, y - s * 0.25]], '#ffe0c0');
  poly(g, [[x - s * 0.6, y - s * 0.15], [x + s * 0.8, y - s * 0.15], [x + s * 0.6, y + s * 0.1], [x - s * 0.45, y + s * 0.1]], '#c8503a');
}
function pagoda(g, x, y, s, n, wall, roof, win) {
  for (let i = 0; i < n; i++) {
    const k = 1 - i * 0.09, by = y - i * s * 0.62, bw = s * 0.5 * k;
    rect(g, x - bw, by - s * 0.5, bw * 2, s * 0.52, wall);
    for (const o of [-0.5, 0, 0.5]) rect(g, x + o * bw - s * 0.06, by - s * 0.36, s * 0.12, s * 0.2, win);
    g.fillStyle = roof; g.beginPath(); g.moveTo(x - bw * 1.75, by - s * 0.52); g.quadraticCurveTo(x - bw, by - s * 0.45, x - bw * 0.6, by - s * 0.72); g.lineTo(x + bw * 0.6, by - s * 0.72); g.quadraticCurveTo(x + bw, by - s * 0.45, x + bw * 1.75, by - s * 0.52); g.lineTo(x + bw * 1.4, by - s * 0.4); g.lineTo(x - bw * 1.4, by - s * 0.4); g.fill();
  }
  const top = y - n * s * 0.62 - s * 0.05; rect(g, x - s * 0.04, top - s * 0.6, s * 0.08, s * 0.6, roof);
  for (let i = 0; i < 3; i++) rect(g, x - s * 0.1, top - s * (0.15 + i * 0.14), s * 0.2, s * 0.05, roof);
}

// ---------------------------------------------------------------- views
const VIEWS = {
  verm(g, w, h, u, R, v) {
    const hz = h * 0.6;
    fill(g, w, h, grad(g, 0, 0, 0, hz, ['#3a78c8', '#f0a070', '#ffd890']));
    const sx = w * (v ? 0.3 : 0.68);
    halo(g, sx, hz - u * 0.08, u * 0.7, '255,230,160', 0.9); circ(g, sx, hz - u * 0.08, u * 0.11, '#fff4c8');
    cloud(g, w * 0.25, h * 0.2, u * 0.08, R, '#ffe0c0', '#d88a80'); cloud(g, w * 0.75, h * 0.3, u * 0.06, R, '#ffe8c8', '#e09880');
    ridge(g, w, h, hz + 2, h * 0.07, '#a87890', R);
    rect(g, -4, hz, w + 8, h, grad(g, 0, hz, 0, h, ['#e8a888', '#5a88b8', '#2a5a98']));
    for (let i = 0; i < 14; i++) ell(g, sx + (R() - 0.5) * u * 0.1, hz + 6 + i * (h - hz) / 14, u * (0.14 - i * 0.006), 2.5, 'rgba(255,230,160,.75)');
    ripples(g, w, hz + 4, h, R, 'rgba(255,255,255,.4)');
    // lighthouse on a jetty
    const lx = w * (v ? 0.86 : 0.16);
    ell(g, lx, hz + 4, u * 0.22, u * 0.05, '#6a5878');
    poly(g, [[lx - u * 0.05, hz], [lx - u * 0.03, hz - u * 0.36], [lx + u * 0.03, hz - u * 0.36], [lx + u * 0.05, hz]], '#fff4ea');
    for (const t of [0.25, 0.65]) { const a = u * (0.05 - t * 0.02); rect(g, lx - a, hz - u * 0.36 * t - u * 0.04, a * 2, u * 0.07, '#e0483a'); }
    halo(g, lx, hz - u * 0.39, u * 0.14, '255,240,150'); rect(g, lx - u * 0.025, hz - u * 0.42, u * 0.05, u * 0.06, '#fff080'); poly(g, [[lx - u * 0.04, hz - u * 0.42], [lx, hz - u * 0.48], [lx + u * 0.04, hz - u * 0.42]], '#c83a34');
    if (w > h * 2) { sail(g, w * 0.12, hz + h * 0.12, u * 0.14); sail(g, w * 0.7, hz + h * 0.1, u * 0.1); }
    liner(g, w * (v ? 0.52 : 0.55), hz + h * 0.14, u * (w > h * 2 ? 0.36 : 0.24));
    sail(g, w * (v ? 0.2 : 0.78), h * 0.88, u * 0.13);
    for (let i = 0; i < 3; i++) gull(g, w * (0.4 + i * 0.1), h * (0.18 + (i % 2) * 0.07), u * 0.035, '#4a4060');
    // pier railing
    const ry = h * 0.9; rect(g, -4, ry, w + 8, u * 0.025, '#8a5a40');
    for (let x = u * 0.05; x < w; x += u * 0.22) rect(g, x, ry - u * 0.01, u * 0.035, h, '#7a4c38');
  },
  rt(g, w, h, u, R, v) {
    fill(g, w, h, grad(g, 0, 0, 0, h * 0.6, ['#4a88c8', '#a8d0e0', '#f4ecd8']));
    halo(g, w * 0.2, h * 0.18, u * 0.5, '255,250,225'); cloud(g, w * 0.7, h * 0.2, u * 0.08, R); cloud(g, w * 0.3, h * 0.3, u * 0.05, R);
    crag(g, w, h, h * 0.55, h * 0.22, '#9aa8c0', R, 10); crag(g, w, h, h * 0.62, h * 0.16, '#7a8a98', R, 16);
    // cliff face with the tunnel
    const cx = w * (v ? 0.58 : 0.5), cw = u * 0.75, top = h * 0.3;
    const face = [[cx - cw, h], [cx - cw * 0.8, h * 0.55], [cx - cw * 0.55, top + h * 0.08], [cx - cw * 0.3, top + h * 0.1], [cx - cw * 0.1, top], [cx + cw * 0.25, top + h * 0.04], [cx + cw * 0.4, top + h * 0.12], [cx + cw * 0.7, top + h * 0.14], [cx + cw, h * 0.6], [cx + cw * 1.1, h]];
    poly(g, face, '#8a7a70');
    poly(g, [[cx - cw * 0.1, top], [cx + cw * 0.25, top + h * 0.04], [cx + cw * 0.4, top + h * 0.12], [cx + cw * 0.7, top + h * 0.14], [cx + cw, h * 0.6], [cx + cw * 1.1, h], [cx + cw * 0.3, h], [cx + cw * 0.2, h * 0.5]], '#b09a84');
    for (let i = 0; i < 9; i++) { const x = cx + (R() - 0.5) * cw * 1.1, y = top + h * (0.15 + R() * 0.3); line(g, [[x, y], [x + u * 0.08, y + 3], [x + u * 0.14, y - 2]], 'rgba(60,45,50,.35)', 3); }
    line(g, face.slice(2, 8), '#6a9a58', u * 0.025);
    rect(g, -4, h * 0.76, w + 8, h, grad(g, 0, h * 0.76, 0, h, ['#8aa860', '#5a7a48']));
    const tw = u * 0.15, tb = h * 0.78;
    g.fillStyle = '#2a2430'; g.beginPath(); g.moveTo(cx - tw, tb); g.lineTo(cx - tw, tb - tw * 1.5); g.lineTo(cx + tw, tb - tw * 1.5); g.lineTo(cx + tw, tb); g.fill();
    g.beginPath(); g.arc(cx, tb - tw * 1.5, tw * 1.1, PI, 0); g.fillStyle = 'rgba(50,40,45,.4)'; g.fill();
    for (const s of [-1, 1]) rect(g, cx + s * tw - u * 0.018, tb - tw * 1.5, u * 0.036, tw * 1.5, '#7a5034');
    rect(g, cx - tw * 1.25, tb - tw * 1.6, tw * 2.5, u * 0.04, '#9a6a44');
    for (const s of [-1, 1]) { halo(g, cx + s * tw * 1.45, tb - tw, u * 0.09, '255,190,90'); circ(g, cx + s * tw * 1.45, tb - tw, u * 0.018, '#ffe090'); }
    poly(g, [[cx - tw * 0.8, tb], [cx + tw * 0.8, tb], [cx + u * 0.4, h + 4], [cx - u * 0.45, h + 4]], '#c8b090');
    // river
    g.fillStyle = '#58a8c8'; g.beginPath(); g.moveTo(-5, h * 0.8); g.bezierCurveTo(w * 0.2, h * 0.82, w * 0.1, h * 0.92, w * 0.22, h + 4); g.lineTo(-5, h + 4); g.fill();
    for (let i = 0; i < 6; i++) ell(g, w * (0.03 + R() * 0.08), h * (0.85 + R() * 0.13), u * 0.03, 1.5, 'rgba(255,255,255,.6)');
    for (let i = 0; i < 6; i++) { const x = w * R(); if (Math.abs(x - cx) > u * 0.3) pine(g, x, h * 0.77, u * 0.035, '#4a6a60'); }
    pine(g, w * 0.08, h * 0.86, u * 0.14, '#2f5a50', '#4a7a60'); pine(g, w * 0.93, h * 0.95, u * 0.17, '#2f5a50', '#4a7a60'); pine(g, w * 0.82, h * 0.84, u * 0.09, '#3a6458', '#55856a');
  },
  lav(g, w, h, u, R, v) {
    fill(g, w, h, grad(g, 0, 0, 0, h * 0.75, ['#2a2a68', '#6a4a98', '#d888a8', '#f8b890']));
    stars(g, w, h * 0.35, R, 40);
    const mx = w * (v ? 0.24 : 0.72);
    halo(g, mx, h * 0.2, u * 0.35, '230,210,255', 0.6); circ(g, mx, h * 0.2, u * 0.09, '#fff4e4'); circ(g, mx + u * 0.03, h * 0.2 - u * 0.02, u * 0.02, '#e8dcd8'); circ(g, mx - u * 0.03, h * 0.2 + u * 0.03, u * 0.014, '#e8dcd8');
    for (let i = 0; i < 5; i++) ell(g, R() * w, h * (0.35 + R() * 0.2), u * (0.15 + R() * 0.2), u * 0.015, 'rgba(255,190,210,.35)');
    ridge(g, w, h, h * 0.7, h * 0.14, '#7a5a98', R);
    const tx = w * (v ? 0.6 : 0.42), s = Math.min(u * 0.2, h * 0.125);
    halo(g, tx, h * 0.5, u * 0.4, '200,160,255', 0.4);
    pagoda(g, tx, h * 0.76, s, 6, '#5a4878', '#3a2e58', '#ffd890');
    ridge(g, w, h, h * 0.78, h * 0.06, '#5a4478', R);
    for (let i = 0; i < Math.ceil(w / (u * 0.25)); i++) { const x = (i + 0.3 + R() * 0.4) * u * 0.25; if (Math.abs(x - tx) > s) house(g, x, h * 0.82, u * 0.13, '#6a5488', '#3e3260', '#ffcc70'); }
    rect(g, -4, h * 0.81, w + 8, h, grad(g, 0, h * 0.81, 0, h, ['#6a5a90', '#4a3c70']));
    // lavender rows
    for (let r = 0; r < 4; r++) for (let x = 0; x < w + 10; x += u * 0.035) {
      const y = h * (0.86 + r * 0.045) + R() * 4, k = u * (0.02 + r * 0.008);
      line(g, [[x, y + k], [x, y - k]], '#4a6a68', 2); ell(g, x, y - k, k * 0.35, k * 0.9, ['#a888e8', '#c0a0f8', '#9070d8'][(r + (x | 0)) % 3]);
    }
    for (let i = 0; i < 3; i++) ell(g, R() * w, h * (0.78 + R() * 0.06), u * 0.4, u * 0.03, 'rgba(220,200,255,.25)');
    // bare tree and wisps
    const bx = w * (v ? 0.08 : 0.92), d = v ? 1 : -1;
    line(g, [[bx, h + 5], [bx + d * u * 0.03, h * 0.6], [bx + d * u * 0.12, h * 0.42]], '#2e2448', u * 0.04);
    line(g, [[bx + d * u * 0.03, h * 0.62], [bx + d * u * 0.2, h * 0.52], [bx + d * u * 0.26, h * 0.44]], '#2e2448', u * 0.02);
    line(g, [[bx + d * u * 0.08, h * 0.5], [bx - d * u * 0.05, h * 0.4]], '#2e2448', u * 0.02);
    for (let i = 0; i < 5; i++) { const x = R() * w, y = h * (0.5 + R() * 0.3); halo(g, x, y, u * 0.05, '170,220,255', 0.8); circ(g, x, y, u * 0.01, '#e8f8ff'); }
  },
  cel(g, w, h, u, R, v) {
    fill(g, w, h, grad(g, 0, 0, 0, h * 0.7, ['#3a98e8', '#90d4f4', '#eefaf0']));
    const rb = ['#ff6a6a', '#ffa850', '#ffe060', '#70d080', '#60a8f0', '#a880f0'];
    g.save(); g.globalAlpha = 0.55; rb.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = u * 0.035; g.beginPath(); g.arc(w * 0.5, h * 0.78, u * 0.62 - i * u * 0.033, PI, 0); g.stroke(); }); g.restore();
    cloud(g, w * 0.22, h * 0.24, u * 0.08, R); cloud(g, w * 0.78, h * 0.32, u * 0.07, R);
    skyline(g, w, h * 0.7, u, h * 0.22, '#b0cce0', R);
    // department store
    const dx = w * (v ? 0.62 : 0.5), dw = u * 0.5, dh = Math.min(h * 0.36, u * 0.5), by = h * 0.72;
    rect(g, dx - dw / 2, by - dh, dw, dh, '#f4ece0'); rect(g, dx + dw * 0.3, by - dh, dw * 0.2, dh, '#d8d0c8');
    for (let i = 0; i < 5; i++) rect(g, dx - dw * 0.45, by - dh + dh * (0.14 + i * 0.16), dw * 0.9, dh * 0.09, '#5aa8b8');
    rb.forEach((c, i) => rect(g, dx - dw / 2 + (i * dw) / 6, by - dh, dw / 6 + 1, dh * 0.07, c));
    rect(g, -4, h * 0.7, w + 8, h, grad(g, 0, h * 0.7, 0, h, ['#8ad070', '#4aa060']));
    for (let i = 0; i < 9; i++) circ(g, (i / 8) * w, h * 0.71, u * (0.04 + R() * 0.03), i % 2 ? '#4a9a60' : '#5aaa60');
    // fountain pond
    const fx = w * (v ? 0.36 : 0.5), fy = h * 0.87;
    ell(g, fx, fy, u * 0.36, h * 0.08, '#f0e8d8'); ell(g, fx, fy, u * 0.32, h * 0.065, '#58c0d8');
    rect(g, fx - u * 0.02, fy - u * 0.16, u * 0.04, u * 0.16, '#f0e8d8'); ell(g, fx, fy - u * 0.15, u * 0.1, u * 0.025, '#f8f0e0');
    for (const s of [-1, 1]) for (let i = 1; i < 3; i++) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(fx, fy - u * 0.17); g.quadraticCurveTo(fx + s * u * 0.08 * i, fy - u * 0.36, fx + s * u * 0.11 * i, fy); g.stroke(); }
    for (let i = 0; i < 50; i++) { const x = R() * w, y = h * (0.76 + R() * 0.24); if (((x - fx) / (u * 0.38)) ** 2 + ((y - fy) / (h * 0.09)) ** 2 > 1) circ(g, x, y, 2 + R() * 2.5, rb[i % 6]); }
    const cols = ['#2f7a58', '#4aa868', '#8ad070'], rose = ['#c85a88', '#f08ab0', '#ffc8dc'];
    tree(g, w * 0.08, h * 0.95, u * 0.14, cols, R); tree(g, w * 0.93, h * 0.97, u * 0.14, rose, R);
  },
  fuch(g, w, h, u, R, v) {
    fill(g, w, h, grad(g, 0, 0, 0, h * 0.65, ['#e86a90', '#f8a878', '#ffe0a0']));
    const sx = w * (v ? 0.35 : 0.55);
    halo(g, sx, h * 0.5, u * 0.6, '255,240,180', 0.9); circ(g, sx, h * 0.5, u * 0.14, '#fff6d0');
    for (let i = 0; i < 5; i++) ell(g, R() * w, h * (0.12 + R() * 0.25), u * (0.15 + R() * 0.2), u * 0.02, 'rgba(255,220,220,.5)');
    // mesa
    const mx = w * (v ? 0.75 : 0.7);
    poly(g, [[mx - u * 0.5, h * 0.68], [mx - u * 0.3, h * 0.5], [mx - u * 0.25, h * 0.4], [mx + u * 0.2, h * 0.4], [mx + u * 0.25, h * 0.5], [mx + u * 0.5, h * 0.68]], '#c87888');
    ridge(g, w, h, h * 0.68, h * 0.06, '#b8a060', R);
    rect(g, -4, h * 0.67, w + 8, h, grad(g, 0, h * 0.67, 0, h, ['#e0c068', '#a8a048', '#6a8a40']));
    ell(g, w * 0.5, h * 0.8, u * 0.3, h * 0.04, '#70b8c8'); ell(g, w * 0.48, h * 0.795, u * 0.15, h * 0.01, 'rgba(255,255,255,.6)');
    acacia(g, w * (v ? 0.55 : 0.3), h * 0.72, u * 0.07, '#8a6a60', '#a88070');
    acacia(g, w * (v ? 0.2 : 0.72), h * 0.8, u * 0.14, '#5a4a40', '#8a8a40');
    for (let i = 0; i < 3; i++) gull(g, w * (0.3 + i * 0.08), h * (0.25 + (i % 2) * 0.05), u * 0.03, '#7a3a58');
    // fence
    for (let x = 0; x < w; x += u * 0.16) rect(g, x, h * 0.84, u * 0.02, h * 0.1, '#8a6040');
    rect(g, -4, h * 0.86, w + 8, u * 0.015, '#a87850'); rect(g, -4, h * 0.9, w + 8, u * 0.015, '#a87850');
    // jungle fringe with fuchsia blooms
    for (let x = -10; x < w + 20; x += u * 0.07) for (let k = -2; k <= 2; k++) ell(g, x + k * u * 0.02, h - u * 0.02 + Math.abs(k) * 4, u * 0.018, u * (0.06 + R() * 0.04), (x | 0) % 2 ? '#3f7a40' : '#5a9a40', k * 0.4);
    for (const s of [0, 1]) { const x = s ? w : 0; bush(g, x, h * 0.92, u * 0.18, ['#2a6a48', '#3f8a48', '#78b848'], R); for (let i = 0; i < 7; i++) circ(g, x + (s ? -1 : 1) * R() * u * 0.18, h * 0.92 - R() * u * 0.15 + u * 0.04, u * 0.02, '#ff4aa8'); }
    for (const s of [0, 1]) for (let i = 0; i < 5; i++) { const a = 0.15 + i * 0.3, d = s ? -1 : 1, l = u * (0.16 + (i % 2) * 0.06); ell(g, (s ? w : 0) + d * Math.cos(a) * l * 0.8, Math.sin(a) * l * 0.8 - 6, l, u * 0.035, i % 2 ? '#2f7a48' : '#4a9a48', d * a); }
  },
  saff(g, w, h, u, R, v) {
    fill(g, w, h, grad(g, 0, 0, 0, h * 0.75, ['#4a6ab8', '#e8a860', '#ffe0a0']));
    halo(g, w * 0.5, h * 0.55, u * 0.7, '255,230,150', 0.9);
    cloud(g, w * 0.2, h * 0.22, u * 0.07, R, '#ffe8c0', '#d8a080'); cloud(g, w * 0.82, h * 0.18, u * 0.06, R, '#ffe8c0', '#d8a080');
    skyline(g, w, h * 0.85, u * 0.8, h * 0.4, '#c8a0a0', R);
    skyline(g, w, h * 0.9, u, h * 0.32, '#8a7898', R, 'rgba(255,220,140,.8)', 0.35);
    // headquarters tower
    const tx = w * (v ? 0.55 : 0.5), tw = u * 0.2, top = h * 0.14, base = h * 0.92;
    poly(g, [[tx - tw / 2, base], [tx - tw / 2, top + h * 0.12], [tx - tw * 0.3, top + h * 0.12], [tx - tw * 0.3, top + h * 0.05], [tx + tw * 0.3, top + h * 0.05], [tx + tw * 0.3, top + h * 0.12], [tx + tw / 2, top + h * 0.12], [tx + tw / 2, base]], '#f0d8a8');
    rect(g, tx + tw * 0.15, top + h * 0.12, tw * 0.35, base - top - h * 0.12, '#c8a888');
    rect(g, tx - 1.5, top - h * 0.06, 3, h * 0.12, '#8a7080'); halo(g, tx, top - h * 0.06, u * 0.06, '255,120,160'); circ(g, tx, top - h * 0.06, 3, '#ff90b0');
    for (let y = top + h * 0.15; y < base - 6; y += u * 0.045) rect(g, tx - tw * 0.4, y, tw * 0.8, u * 0.022, '#5a78a8');
    circ(g, tx, top + h * 0.2, tw * 0.2, '#e8a020'); circ(g, tx, top + h * 0.2, tw * 0.1, '#fff4d8');
    skyline(g, w, h + 4, u * 1.3, h * 0.2, '#5a5078', R, '#ffd070', 0.5);
    for (let i = 0; i < 2; i++) gull(g, w * (0.25 + i * 0.5), h * 0.35, u * 0.025, '#5a4870');
  },
  cin(g, w, h, u, R, v) {
    const hz = h * 0.7;
    fill(g, w, h, grad(g, 0, 0, 0, hz, ['#3a90d8', '#f0b080', '#ffd8a0']));
    halo(g, w * 0.8, h * 0.3, u * 0.5, '255,240,200'); cloud(g, w * 0.2, h * 0.22, u * 0.07, R, '#fff4e8', '#e8b8a8');
    rect(g, -4, hz, w + 8, h, grad(g, 0, hz, 0, h, ['#58c8d0', '#2a98c0', '#1a70a8']));
    ripples(g, w, hz + 3, h, R, 'rgba(255,255,255,.5)');
    const vx = w * (v ? 0.55 : 0.5), top = h * 0.32, vw = u * 0.62;
    for (let i = 0; i < 9; i++) circ(g, vx + i * u * 0.025 + R() * 8, top - i * u * 0.035, u * (0.04 + i * 0.012), `rgba(${150 + i * 8},${120 + i * 9},${130 + i * 9},.75)`);
    halo(g, vx, top, u * 0.2, '255,140,50', 0.9);
    g.fillStyle = '#7a4a50'; g.beginPath(); g.moveTo(vx - vw, hz + 4); g.quadraticCurveTo(vx - u * 0.15, hz - (hz - top) * 0.4, vx - u * 0.08, top); g.lineTo(vx + u * 0.08, top); g.quadraticCurveTo(vx + u * 0.15, hz - (hz - top) * 0.4, vx + vw, hz + 4); g.fill();
    g.fillStyle = '#a86858'; g.beginPath(); g.moveTo(vx + u * 0.02, top); g.lineTo(vx + u * 0.08, top); g.quadraticCurveTo(vx + u * 0.15, hz - (hz - top) * 0.4, vx + vw, hz + 4); g.lineTo(vx + u * 0.1, hz + 4); g.lineTo(vx + u * 0.12, hz - (hz - top) * 0.4); g.fill();
    const vh = hz - top;
    for (const [d, l] of [[-1, 0.6], [0.3, 0.45], [1, 0.7]]) { const pts = [[vx + d * u * 0.05, top + 2], [vx + d * u * 0.08, top + vh * l * 0.4], [vx + d * u * 0.1 + 4, top + vh * l * 0.7], [vx + d * u * 0.17, top + vh * l]]; line(g, pts, '#ff6a20', u * 0.025); line(g, pts, '#ffc040', u * 0.01); }
    ell(g, vx, top, u * 0.08, u * 0.015, '#ffb040');
    ell(g, vx, hz + 4, vw * 1.05, u * 0.04, '#4a8a50'); ell(g, vx, hz + u * 0.03, vw * 1.1, u * 0.015, '#f0d8a0');
    for (let i = 0; i < 4; i++) house(g, vx - u * 0.3 + i * u * 0.18, hz + 6, u * 0.06, '#fff4e8', i % 2 ? '#e8603a' : '#3a90b0', '#5a6a88');
    // beach
    g.fillStyle = '#f4dca8'; g.beginPath(); g.moveTo(-5, h * 0.86); g.quadraticCurveTo(w * 0.5, h * 0.98, w + 5, h * 0.88); g.lineTo(w + 5, h + 5); g.lineTo(-5, h + 5); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-5, h * 0.86); g.quadraticCurveTo(w * 0.5, h * 0.98, w + 5, h * 0.88); g.stroke();
    palm(g, w * 0.06, h + 5, u * 0.17, 0.7, '#2a7a50', '#4aa858'); palm(g, w * 0.95, h + 5, u * 0.13, -0.6, '#2a7a50', '#4aa858');
  },
  ind(g, w, h, u, R, v) {
    fill(g, w, h, grad(g, 0, 0, 0, h * 0.7, ['#2a3a98', '#6a80d8', '#f0d0e0']));
    const cx = w * 0.5;
    g.save(); for (let i = 0; i < 14; i++) { const a = PI + (i / 14) * PI; g.fillStyle = 'rgba(255,240,200,.14)'; g.beginPath(); g.moveTo(cx, h * 0.55); g.arc(cx, h * 0.55, w + h, a, a + 0.1); g.fill(); } g.restore();
    halo(g, cx, h * 0.5, u * 0.6, '255,235,190', 0.9);
    peak(g, w * 0.12, h * 0.75, u * 0.5, h * 0.45, '#a8b0e8', '#6870b8', '#f4f4ff'); peak(g, w * 0.9, h * 0.75, u * 0.5, h * 0.5, '#a8b0e8', '#6870b8', '#f4f4ff');
    peak(g, w * (v ? 0.3 : 0.7), h * 0.75, u * 0.35, h * 0.3, '#c0b8e8', '#8880c0', '#fff8ff');
    for (let i = 0; i < 8; i++) cloud(g, (i / 7) * w, h * 0.8 + R() * 8, u * 0.09, R, '#fff8fc', '#c8c0e8');
    rect(g, -4, h * 0.8, w + 8, h, grad(g, 0, h * 0.8, 0, h, ['#f4eefa', '#c8c4ec']));
    for (let i = 0; i < 10; i++) ell(g, R() * w, h * (0.84 + R() * 0.15), u * 0.15, u * 0.03, 'rgba(255,255,255,.7)');
    // league hall on its plateau
    const s = u * 0.5, by = h * 0.74;
    poly(g, [[cx - s * 1.1, h + 5], [cx - s * 0.8, by], [cx + s * 0.8, by], [cx + s * 1.1, h + 5]], '#7a74a8');
    rect(g, cx - s * 0.82, by - 2, s * 1.64, u * 0.025, '#6aa878');
    poly(g, [[cx - s * 0.1, by], [cx + s * 0.1, by], [cx + s * 0.35, h + 5], [cx - s * 0.35, h + 5]], '#e8e0f0');
    poly(g, [[cx - s * 0.04, by], [cx + s * 0.04, by], [cx + s * 0.14, h + 5], [cx - s * 0.14, h + 5]], '#c83a50');
    for (const d of [-1, 1]) { rect(g, cx + d * s * 0.6 - s * 0.1, by - s * 0.6, s * 0.2, s * 0.6, '#e8e4f4'); poly(g, [[cx + d * s * 0.6 - s * 0.14, by - s * 0.6], [cx + d * s * 0.6, by - s * 0.85], [cx + d * s * 0.6 + s * 0.14, by - s * 0.6]], '#4a48b0'); rect(g, cx + d * s * 0.6 - s * 0.03, by - s * 0.45, s * 0.06, s * 0.12, '#ffd070'); }
    rect(g, cx - s * 0.5, by - s * 0.45, s, s * 0.45, '#f8f4fc');
    g.fillStyle = '#5a58c8'; g.beginPath(); g.arc(cx, by - s * 0.55, s * 0.25, PI, 0); g.fill();
    rect(g, cx - 1.5, by - s * 1.0, 3, s * 0.22, '#e8b040'); poly(g, [[cx, by - s * 1.0], [cx + s * 0.18, by - s * 0.95], [cx, by - s * 0.9]], '#e8404a');
    poly(g, [[cx - s * 0.58, by - s * 0.45], [cx, by - s * 0.68], [cx + s * 0.58, by - s * 0.45]], '#4a48b0');
    poly(g, [[cx - s * 0.42, by - s * 0.48], [cx, by - s * 0.63], [cx + s * 0.42, by - s * 0.48]], '#f8f4fc');
    ball2d(g, cx, by - s * 0.54, s * 0.05);
    for (let i = 0; i < 6; i++) rect(g, cx - s * 0.44 + i * s * 0.165, by - s * 0.42, s * 0.05, s * 0.42, '#c8c0e0');
    rr(g, cx - s * 0.08, by - s * 0.25, s * 0.16, s * 0.25, s * 0.06, '#e8a840');
    for (const d of [-1, 1]) pine(g, cx + d * s * 1.25, h + 4, u * 0.1, '#3a4a80', '#5a6aa0');
  },
};

/** Window view or painting of a town. */
export function view(kind, seed = 1) {
  return (g, w, h) => {
    const R = rng(seed * 31 + kind.charCodeAt(0));
    g.save(); g.beginPath(); g.rect(-4, -4, w + 8, h + 8); g.clip();
    VIEWS[kind](g, w, h, Math.min(w, h * 1.25), R, seed % 2);
    g.restore();
  };
}

// ---------------------------------------------------------------- signs
/** Name plate with the town emblem at both ends. */
export function namePlate(T, { bg = dark(T.main, 0.2), fg = '#fff8ee', accent = css(T.accent) } = {}) {
  return (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, 0, h, [css(T.main), bg]));
    for (const x of [h * 0.7, w - h * 0.7]) icon(g, T.key, x, h / 2, h * 0.36, accent);
    text(g, T.name, w / 2, h / 2 + h * 0.05, h * 0.8, fg, { ...(T.serif ? SERIF : {}), max: w - h * 2.6, spacing: 0.07, shadow: 'rgba(0,0,0,.3)' });
  };
}
export function crest(T, bg = css(T.main), fg = '#fff8ee') {
  return (g, w, h) => {
    fill(g, w, h, bg); ring(g, w / 2, h / 2, w * 0.42, fg, w * 0.035);
    icon(g, T.key, w / 2, h / 2, w * 0.27, fg);
  };
}
export function doorMat(T, label = 'WELCOME') {
  return (g, w, h) => {
    fill(g, w, h, dark(T.main, 0.25));
    g.strokeStyle = css(T.accent); g.lineWidth = 6; g.beginPath(); g.roundRect(11, 11, w - 22, h - 22, 14); g.stroke();
    icon(g, T.key, 64, h / 2, 34, css(T.accent));
    text(g, label, 218, h * 0.42, 50, '#fff6e8', { ...(T.serif ? SERIF : {}), max: 220, spacing: 0.06 });
    text(g, T.short, 218, h * 0.74, 22, light(T.accent, 0.4), { ...SANS, max: 210, spacing: 0.18 });
  };
}
export function label(s, bg, fg = '#fff8ee', o = {}) {
  return (g, w, h) => {
    fill(g, w, h, bg);
    if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = Math.max(2, h * 0.05); g.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8); }
    text(g, s, w / 2, h / 2 + h * 0.04, h * (o.size || 0.66), fg, { ...(o.font || {}), max: w - h * 0.6, spacing: o.spacing ?? 0.06, shadow: o.shadow });
  };
}

// ---------------------------------------------------------------- posters
const POSTERS = {
  verm: ['ALL ABOARD', 'Fair winds, trainer'], rt: ['BRING A LIGHT', 'The tunnel is long'], lav: ['REST EASY', 'Quiet hours at dusk'], cel: ['STOP & SIP', 'Fresh tea daily'],
  fuch: ['GO WILD', 'Safari trips daily'], saff: ['THINK AHEAD', 'Big city, big plans'], cin: ['STAY COOL', 'Hot springs nearby'], ind: ['RISE UP', 'Champions start here'],
};
export function poster(T, title, sub, kind = T.key) {
  const [t0, s0] = POSTERS[T.key]; title ||= t0; sub ||= s0;
  return (g, w, h) => {
    const bg = css(T.main), bg2 = dark(T.main, 0.35), ac = css(T.accent);
    fill(g, w, h, grad(g, 0, 0, w, h, [light(T.main, 0.15), bg2]));
    g.fillStyle = 'rgba(255,255,255,.1)';
    for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w / 2, h * 0.52); g.arc(w / 2, h * 0.52, h, (i / 12) * TAU, (i / 12) * TAU + 0.26); g.fill(); }
    circ(g, w / 2, h * 0.52, w * 0.36, 'rgba(255,255,255,.92)'); ring(g, w / 2, h * 0.52, w * 0.32, ac, 6);
    if (typeof kind === 'function') kind(g, w / 2, h * 0.52, w * 0.22); else icon(g, kind, w / 2, h * 0.52, w * 0.22, bg);
    text(g, title, w / 2, h * 0.13, 44, '#fff', { ...(T.serif ? SERIF : {}), max: w * 0.86, shadow: 'rgba(20,10,40,.4)' });
    rr(g, w * 0.1, h * 0.82, w * 0.8, h * 0.12, 18, ac); text(g, sub, w / 2, h * 0.883, 24, dark(T.main, 0.6), { ...SANS, max: w * 0.72 });
    sparkle(g, w * 0.13, h * 0.32, 12, '#fff'); sparkle(g, w * 0.88, h * 0.72, 10, '#fff');
  };
}

// ---------------------------------------------------------------- boards (3:2)
function boardHead(g, w, h, title, bg, head, fg, font = {}) {
  fill(g, w, h, bg); rect(g, 0, 0, w, h * 0.22, head);
  text(g, title, w / 2, h * 0.115, h * 0.14, fg, { ...font, max: w * 0.88, spacing: 0.05 });
}
function rows(g, w, h, list, ink, ac) {
  list.forEach(([a, b], i) => {
    const y = h * (0.34 + i * 0.17);
    text(g, a, w * 0.08, y, h * 0.1, ink, { ...SANS, align: 'left', max: w * 0.5 });
    text(g, b, w * 0.92, y, h * 0.1, ac, { ...SANS, align: 'right', max: w * 0.34 });
    rect(g, w * 0.07, y + h * 0.08, w * 0.86, 2, 'rgba(128,128,128,.3)');
  });
}
export const BADGES = [['#a8a8b0', 8], ['#4aa8f0', 0], ['#f8a030', 16], ['#f070a0', 12], ['#e860a8', 1], ['#f0c040', 2], ['#e8483a', 3], ['#50b060', 4]];
/** One of the eight league badges. */
export function badge(g, i, x, y, r) {
  const [c, n] = BADGES[i], ink = 'rgba(40,30,50,.55)';
  const shape = (k, col) => {
    const q = r * k;
    if (n === 8) poly(g, Array.from({ length: 8 }, (_, j) => [x + Math.cos((j / 8) * TAU + PI / 8) * q, y + Math.sin((j / 8) * TAU + PI / 8) * q]), col);
    else if (n === 16) star(g, x, y, q, 8, 0.6, col);
    else if (n === 12) for (let j = 0; j < 6; j++) circ(g, x + Math.cos(j * 1.047) * q * 0.55, y + Math.sin(j * 1.047) * q * 0.55, q * 0.45, col);
    else if (n === 0) { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - q * 1.1); g.bezierCurveTo(x + q * 1.3, y + q * 0.3, x + q * 0.6, y + q, x, y + q); g.bezierCurveTo(x - q * 0.6, y + q, x - q * 1.3, y + q * 0.3, x, y - q * 1.1); g.fill(); }
    else if (n === 1) heart(g, x, y, q, col);
    else if (n === 2) circ(g, x, y, q * 0.9, col);
    else if (n === 3) star(g, x, y, q * 1.05, 7, 0.72, col);
    else { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - q * 1.1); g.quadraticCurveTo(x + q * 1.2, y, x, y + q); g.quadraticCurveTo(x - q * 1.2, y, x, y - q * 1.1); g.fill(); }
  };
  shape(1.15, ink); shape(1, c);
  if (n === 12) ['#ff6a6a', '#ffa850', '#ffe060', '#70d080', '#60a8f0', '#a880f0'].forEach((cc, j) => circ(g, x + Math.cos(j * 1.047) * r * 0.55, y + Math.sin(j * 1.047) * r * 0.55, r * 0.42, cc));
  if (n === 2) { ring(g, x, y, r * 0.6, '#c89020', r * 0.12); ring(g, x, y, r * 0.3, '#c89020', r * 0.12); }
  else circ(g, x, y + (n === 0 ? r * 0.3 : 0), r * 0.28, 'rgba(255,255,255,.55)');
}

const BOARDS = {
  verm(g, w, h) {
    boardHead(g, w, h, 'DEPARTURES', '#26344e', '#e8683a', '#fff8ee');
    rows(g, w, h, [['S.S. ANNE', 'BOARDING'], ['ISLE FERRY', '10:40'], ['GULL SKIFF', '12:15'], ['TIDE RUNNER', '15:30']], '#f4ecd8', '#ffc860');
  },
  rt(g, w, h) {
    boardHead(g, w, h, 'ROCK TUNNEL', '#efe2c4', '#3f6a68', '#fff4dc');
    const R = rng(4);
    for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(140,110,80,.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(w * 0.5, h * 0.62, w * (0.1 + i * 0.08), h * (0.06 + i * 0.06), 0.2, 0, 7); g.stroke(); }
    g.setLineDash([10, 9]); line(g, [[w * 0.12, h * 0.42], [w * 0.35, h * 0.45], [w * 0.4, h * 0.7], [w * 0.62, h * 0.55], [w * 0.68, h * 0.84], [w * 0.86, h * 0.84]], '#c8502a', 6); g.setLineDash([]);
    circ(g, w * 0.12, h * 0.42, 11, '#3f6a68'); circ(g, w * 0.86, h * 0.84, 11, '#7a58b0');
    text(g, 'YOU ARE HERE', w * 0.24, h * 0.32, 18, '#3f6a68', SANS); text(g, 'LAVENDER', w * 0.85, h * 0.7, 18, '#7a58b0', SANS);
    for (let i = 0; i < 6; i++) { const x = w * (0.15 + R() * 0.7), y = h * (0.5 + R() * 0.4); poly(g, [[x - 9, y + 7], [x, y - 9], [x + 9, y + 7]], 'rgba(110,90,70,.5)'); }
  },
  lav(g, w, h) {
    boardHead(g, w, h, 'IN LOVING MEMORY', '#f2ecf8', '#6a5498', '#fff4e8', SERIF);
    for (let i = 0; i < 4; i++) {
      const x = w * (0.16 + i * 0.227), y = h * 0.52;
      rr(g, x - 34, y - 42, 68, 84, 6, '#fff'); rect(g, x - 28, y - 36, 56, 54, ['#d8c8f0', '#f4d0dc', '#c8dcf0', '#f4e4c8'][i]);
      circ(g, x, y - 6, 16, ['#a888d8', '#e890a8', '#80a8d8', '#d8a860'][i]); circ(g, x - 6, y - 9, 2.5, '#334'); circ(g, x + 6, y - 9, 2.5, '#334');
      heart(g, x, y + 30, 7, '#c87aa8');
    }
    text(g, 'Every friend is remembered', w / 2, h * 0.86, 26, '#6a5498', { ...SERIF, max: w * 0.85 });
  },
  cel(g, w, h) {
    boardHead(g, w, h, 'GARDEN TEA ROOM', '#fbf6ea', '#2f8a70', '#fff4d8', SERIF);
    rows(g, w, h, [['JADE SENCHA', '¥200'], ['ROSE OOLONG', '¥250'], ['HONEY MINT', '¥200'], ['PETAL CAKE', '¥300']], '#4a5a50', '#d0607a');
  },
  fuch(g, w, h) {
    boardHead(g, w, h, 'SAFARI ZONE', '#e8dcb0', '#5a7a3a', '#fff4d8');
    const zones = [[0.08, 0.3, '#a8c878'], [0.5, 0.3, '#d8c080'], [0.08, 0.63, '#c8d090'], [0.5, 0.63, '#90c088']];
    for (const [x, y, c] of zones) rr(g, w * x, h * y, w * 0.41, h * 0.31, 10, c);
    ell(g, w * 0.3, h * 0.47, 40, 20, '#68b0c8'); ell(g, w * 0.7, h * 0.8, 34, 16, '#68b0c8');
    for (const [x, y] of [[0.65, 0.45], [0.78, 0.5], [0.22, 0.8], [0.36, 0.74]]) icon(g, 'fuch', w * x, h * y, 12, '#d0408a');
    g.setLineDash([8, 8]); line(g, [[w * 0.5, h * 0.95], [w * 0.5, h * 0.62], [w * 0.7, h * 0.62], [w * 0.7, h * 0.5]], '#8a5a30', 4); g.setLineDash([]);
    rr(g, w * 0.42, h * 0.88, w * 0.16, h * 0.1, 5, '#d0408a'); text(g, 'GATE', w * 0.5, h * 0.935, 16, '#fff', SANS);
  },
  saff(g, w, h) {
    boardHead(g, w, h, 'CITY TRANSIT', '#2a2e40', '#f0a020', '#2a2e40');
    const L = [['#f0a020', [[0.1, 0.4], [0.4, 0.4], [0.55, 0.6], [0.9, 0.6]]], ['#f06090', [[0.5, 0.3], [0.5, 0.9]]], ['#50c8d8', [[0.12, 0.82], [0.35, 0.82], [0.5, 0.6], [0.75, 0.6], [0.88, 0.4]]], ['#90d070', [[0.2, 0.6], [0.8, 0.85]]]];
    for (const [c, p] of L) line(g, p.map(([x, y]) => [x * w, y * h]), c, 9);
    for (const [, p] of L) for (const [x, y] of p) { circ(g, x * w, y * h, 9, '#fff'); circ(g, x * w, y * h, 4, '#2a2e40'); }
    ring(g, w * 0.5, h * 0.6, 20, '#fff', 3);
  },
  cin(g, w, h) {
    boardHead(g, w, h, 'VOLCANO WATCH', '#2e2630', '#e0582a', '#fff4e0');
    poly(g, [[w * 0.06, h * 0.88], [w * 0.24, h * 0.45], [w * 0.34, h * 0.45], [w * 0.52, h * 0.88]], '#8a5a58');
    line(g, [[w * 0.29, h * 0.86], [w * 0.29, h * 0.47], [w * 0.36, h * 0.65]], '#ff8a30', 10); halo(g, w * 0.29, h * 0.44, 40, '255,140,50');
    const R = rng(9); line(g, Array.from({ length: 30 }, (_, i) => [w * (0.56 + i * 0.013), h * 0.45 + (R() - 0.5) * (i > 10 && i < 20 ? 40 : 8)]), '#60e0c0', 3);
    ['#60c080', '#c0d050', '#f0b040', '#f07030', '#e04040'].forEach((c, i) => rr(g, w * (0.56 + i * 0.078), h * 0.66, w * 0.068, h * 0.1, 4, i < 3 ? c : 'rgba(255,255,255,.15)'));
    text(g, 'RUMBLY', w * 0.75, h * 0.86, 26, '#ffc060', SANS);
  },
  ind(g, w, h) {
    boardHead(g, w, h, 'EIGHT BADGES', '#2e2c68', '#d8a040', '#2e2c68', SERIF);
    for (let i = 0; i < 8; i++) badge(g, i, w * (0.17 + (i % 4) * 0.22), h * (0.43 + (i >> 2) * 0.34), h * 0.11);
  },
};
export const board = (T) => BOARDS[T.key];

/** Hanging banner with an emblem. */
export function banner(T, bg = css(T.main), fg = css(T.accent), draw) {
  return (g, w, h) => {
    fill(g, w, h, bg);
    rect(g, w * 0.18, 0, w * 0.22, h, 'rgba(255,255,255,.07)'); rect(g, w * 0.66, 0, w * 0.2, h, 'rgba(0,0,0,.1)');
    g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(10, -10, w - 20, h + 20);
    rect(g, 0, 22, w, 8, fg);
    if (draw) draw(g, w / 2, h * 0.42, w * 0.28); else icon(g, T.key, w / 2, h * 0.42, w * 0.3, fg);
    sparkle(g, w / 2, h * 0.7, w * 0.1, fg);
  };
}
export { poly, line, star, halo };
