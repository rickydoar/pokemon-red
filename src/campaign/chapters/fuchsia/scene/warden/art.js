// Painted art for the warden's lodge: the Safari map, rugs, field sketches and labels.

const FONT = '"Rockwell", "Roboto Slab", "Georgia", "DejaVu Serif", serif';
const HAND = '"Comic Sans MS", "Chalkboard SE", "Bradley Hand", "DejaVu Sans", cursive';
const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const bg = (g, w, h, c) => rect(g, -6, -6, w + 12, h + 12, c);
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const line = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
const grad = (g, w, h, stops) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(-6, -6, w + 12, h + 12); };
const text = (g, s, x, y, size, c, font = FONT, max) => { g.font = `bold ${size}px ${font}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, max); };
const dabs = (g, w, h, R, n, a = 0.06) => { for (let i = 0; i < n; i++) ell(g, R() * w, R() * h, 4 + R() * 14, 2 + R() * 5, R() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(60,30,20,${a})`, R() * 3); };
const vign = (g, w, h, a = 0.35) => { const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7); gr.addColorStop(0, 'rgba(90,50,20,0)'); gr.addColorStop(1, `rgba(90,50,20,${a})`); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
const weave = (g, w, h) => { for (let y = 0; y < h; y += 4) rect(g, 0, y, w, 1.5, 'rgba(40,20,20,.08)'); for (let x = 0; x < w; x += 6) rect(g, x, 0, 1.5, h, 'rgba(255,255,255,.05)'); };
const dia = (g, x, y, rx, ry, c) => poly(g, [[x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]], c);
const scribble = (g, x, y, w, rows, gap, c, R) => { for (let i = 0; i < rows; i++) { let cx = x; const end = x + w * (0.6 + R() * 0.4); while (cx < end) { const l = Math.min(end - cx, gap * (0.8 + R() * 2.2)); rect(g, cx, y + i * gap, l, Math.max(1.5, gap * 0.28), c); cx += l + gap * 0.5; } } };
function blob(g, x, y, rx, ry, c, R, n = 10, j = 0.2) {
  const P = Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, k = 1 + (R() - 0.5) * j * 2; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; });
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i <= n; i++) { const a = P[i % n], b = P[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!i) g.moveTo(...m); else g.quadraticCurveTo(a[0], a[1], ...m); }
  g.fill();
}
function paw(g, x, y, r, c, a = 0) {
  g.save(); g.translate(x, y); g.rotate(a);
  ell(g, 0, r * 0.3, r * 0.55, r * 0.45, c);
  for (const [u, v] of [[-0.65, -0.2], [-0.25, -0.6], [0.25, -0.6], [0.65, -0.2]]) ell(g, u * r, v * r, r * 0.2, r * 0.26, c, u * 0.5);
  g.restore();
}
function acacia(g, x, y, s, c) {
  line(g, [[x, y], [x + s * 0.05, y - s * 0.5], [x - s * 0.25, y - s * 0.8]], c, s * 0.07); line(g, [[x + s * 0.05, y - s * 0.5], [x + s * 0.3, y - s * 0.82]], c, s * 0.05);
  ell(g, x, y - s * 0.85, s * 0.6, s * 0.13, c); ell(g, x - s * 0.2, y - s * 0.93, s * 0.3, s * 0.1, c); ell(g, x + s * 0.25, y - s * 0.9, s * 0.25, s * 0.09, c);
}
function ball(g, x, y, r) {
  circ(g, x, y, r, '#f4ecd8'); g.fillStyle = '#7a8a48'; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill();
  circ(g, x - r * 0.4, y - r * 0.45, r * 0.2, '#c8b070'); circ(g, x + r * 0.35, y - r * 0.6, r * 0.16, '#4a5a30');
  ring(g, x, y, r, '#2e2a30', r * 0.12); line(g, [[x - r, y], [x + r, y]], '#2e2a30', r * 0.12); circ(g, x, y, r * 0.28, '#fff'); ring(g, x, y, r * 0.28, '#2e2a30', r * 0.1);
}
function butterfly(g, x, y, r, a, b) {
  for (const s of [-1, 1]) { ell(g, x + s * r * 0.5, y - r * 0.25, r * 0.55, r * 0.4, a, -s * 0.5); ell(g, x + s * r * 0.38, y + r * 0.35, r * 0.35, r * 0.3, a, s * 0.5); circ(g, x + s * r * 0.6, y - r * 0.3, r * 0.16, b); circ(g, x + s * r * 0.4, y + r * 0.38, r * 0.1, b); line(g, [[x, y - r * 0.3], [x + s * r * 0.25, y - r * 0.7]], '#2e2a30', r * 0.05); }
  ell(g, x, y, r * 0.1, r * 0.5, '#2e2a30');
}
// Little safari creatures for charts and sketches.
function critter(g, k, x, y, r) {
  const E = (u, v, a, b, c, t) => ell(g, x + u * r, y + v * r, a * r, b * r, c, t), T = (p, c) => poly(g, p.map(([u, v]) => [x + u * r, y + v * r]), c);
  const eyes = (u, v, s = 0.1) => { for (const d of [-1, 1]) { E(d * u, v, s * 0.8, s * 1.2, '#2a2430'); E(d * u - s * 0.2, v - s * 0.4, s * 0.3, s * 0.3, '#fff'); } };
  switch (k % 6) {
    case 0: // slowpoke
      E(0.75, 0.2, 0.4, 0.16, '#f0a0b0', -0.7); E(0.98, -0.05, 0.14, 0.14, '#fff4e0'); E(0, 0.25, 0.75, 0.5, '#f0a0b0'); E(-0.15, -0.25, 0.55, 0.48, '#f4a8b8');
      E(-0.15, -0.05, 0.36, 0.22, '#f8e8c0'); for (const d of [-1, 1]) { E(-0.15 + d * 0.22, -0.35, 0.12, 0.12, '#fff'); E(-0.15 + d * 0.22, -0.35, 0.04, 0.04, '#222'); } break;
    case 1: // rhyhorn
      for (const u of [-0.5, 0.4]) E(u, 0.55, 0.2, 0.25, '#7a7a88'); E(0.1, 0.15, 0.8, 0.5, '#9a9aa8'); for (const u of [-0.1, 0.25, 0.6]) T([[u - 0.15, -0.25], [u, -0.6], [u + 0.15, -0.25]], '#6a6a78');
      E(-0.6, 0.2, 0.38, 0.32, '#a8a8b4'); T([[-0.95, 0.1], [-1.0, -0.35], [-0.7, 0.0]], '#f4ecd8'); E(-0.6, 0.12, 0.07, 0.08, '#c03030'); break;
    case 2: // exeggcute
      for (const [u, v] of [[-0.45, 0.3], [0.45, 0.3], [0, -0.3]]) { E(u, v, 0.36, 0.42, '#f6c8c0'); E(u - 0.12, v - 0.05, 0.05, 0.08, '#2a2430'); E(u + 0.12, v - 0.05, 0.05, 0.08, '#2a2430'); } break;
    case 3: // chansey
      E(0, 0.1, 0.75, 0.8, '#f6a8c0'); E(0, 0.45, 0.4, 0.3, '#e07a98'); E(0, 0.38, 0.25, 0.22, '#fffaf0'); eyes(0.28, -0.2, 0.09); break;
    case 4: // tauros
      for (const d of [-1, 1]) T([[d * 0.4, -0.4], [d * 1.0, -0.8], [d * 0.6, -0.1]], '#e8e0d0');
      E(0, 0.1, 0.8, 0.7, '#7a5038'); E(0, 0.15, 0.55, 0.55, '#c89058'); E(0, 0.45, 0.35, 0.22, '#e8c098'); eyes(0.25, 0.05); break;
    default: // paras
      E(0, 0.3, 0.7, 0.45, '#f09048'); for (const d of [-1, 1]) { E(d * 0.38, -0.3, 0.4, 0.32, '#e04a40'); circ(g, x + d * 0.4 * r, y - 0.35 * r, r * 0.1, '#ffe080'); E(d * 0.75, 0.55, 0.2, 0.15, '#f09048'); } eyes(0.25, 0.25);
  }
}

export const PAINT = {
  safari: (g, w, h, R) => {
    bg(g, w, h, '#e8d4a4');
    const m = w * 0.05, top = h * 0.16, iw = w - m * 2, ih = h - top - m;
    g.save(); g.translate(m, top); g.beginPath(); g.roundRect(0, 0, iw, ih, 18); g.clip();
    bg(g, iw, ih, '#c8c878');
    blob(g, iw * 0.2, ih * 0.3, iw * 0.25, ih * 0.35, '#9cbc60', R); blob(g, iw * 0.8, ih * 0.7, iw * 0.25, ih * 0.35, '#a8c468', R); blob(g, iw * 0.78, ih * 0.25, iw * 0.2, ih * 0.25, '#c8a878', R);
    for (let i = 0; i < 26; i++) { const x = R() * iw, y = R() * ih; for (let k = -1; k <= 1; k++) line(g, [[x, y], [x + k * 5, y - 9]], 'rgba(80,110,40,.6)', 2); }
    blob(g, iw * 0.5, ih * 0.55, iw * 0.14, ih * 0.17, '#6ab0c8', R); blob(g, iw * 0.18, ih * 0.75, iw * 0.09, ih * 0.1, '#6ab0c8', R);
    line(g, [[iw * 0.5, ih * 0.4], [iw * 0.45, ih * 0.2], [iw * 0.52, 0]], '#6ab0c8', 8);
    for (let i = 0; i < 22; i++) { const x = iw * (0.05 + R() * 0.3), y = ih * (0.1 + R() * 0.45); circ(g, x + 2, y + 3, 9, '#4a7a40'); circ(g, x, y, 8, '#6aa04a'); }
    for (let i = 0; i < 7; i++) { const x = iw * (0.66 + i * 0.045), y = ih * (0.22 + (i % 3) * 0.08), s = 18; poly(g, [[x - s, y + s * 0.6], [x, y - s], [x + s, y + s * 0.6]], '#9a7a60'); poly(g, [[x, y - s], [x + s, y + s * 0.6], [x + 3, y + s * 0.6]], '#7a5a48'); }
    g.setLineDash([10, 8]); line(g, [[iw * 0.5, ih], [iw * 0.5, ih * 0.85], [iw * 0.72, ih * 0.75], [iw * 0.75, ih * 0.45], [iw * 0.6, ih * 0.3], [iw * 0.35, ih * 0.3], [iw * 0.3, ih * 0.6], [iw * 0.36, ih * 0.85], [iw * 0.5, ih * 0.85]], '#8a4a2a', 4); g.setLineDash([]);
    for (const [u, v] of [[0.72, 0.75], [0.35, 0.3], [0.3, 0.62], [0.5, 0.93]]) { rect(g, iw * u - 9, ih * v - 6, 18, 13, '#f4e4c0'); poly(g, [[iw * u - 13, ih * v - 5], [iw * u, ih * v - 17], [iw * u + 13, ih * v - 5]], '#b8503a'); }
    [[0.15, 0.62, 0], [0.88, 0.5, 1], [0.62, 0.15, 2], [0.42, 0.75, 3], [0.86, 0.85, 4], [0.2, 0.3, 5]].forEach(([u, v, k]) => { circ(g, iw * u, ih * v, 20, 'rgba(255,248,230,.85)'); critter(g, k, iw * u, ih * v, 15); });
    // where the teeth went missing
    const tx = iw * 0.82, ty = ih * 0.24; line(g, [[tx - 12, ty - 12], [tx + 12, ty + 12]], '#d8302a', 6); line(g, [[tx + 12, ty - 12], [tx - 12, ty + 12]], '#d8302a', 6);
    g.restore();
    g.strokeStyle = '#6a4428'; g.lineWidth = 5; g.beginPath(); g.roundRect(m, top, iw, ih, 18); g.stroke();
    text(g, 'SAFARI ZONE', w / 2, top * 0.55, h * 0.09, '#5a3420', FONT, w * 0.7);
    ball(g, w * 0.12, top * 0.55, h * 0.045); ball(g, w * 0.88, top * 0.55, h * 0.045);
    dabs(g, w, h, R, 80); vign(g, w, h, 0.4);
  },
  kilim: (a, b, c, d) => (g, w, h, R) => {
    bg(g, w, h, a); const m = Math.min(w, h);
    const fr = (i, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(i, i, w - 2 * i, h - 2 * i); };
    fr(m * 0.07, d, m * 0.1); fr(m * 0.13, b, m * 0.02);
    const st = m * 0.08;
    for (let x = m * 0.07; x < w - m * 0.05; x += st) for (const y of [m * 0.07, h - m * 0.07]) dia(g, x, y, st * 0.4, st * 0.4, c);
    for (let y = m * 0.07 + st; y < h - m * 0.1; y += st) for (const x of [m * 0.07, w - m * 0.07]) dia(g, x, y, st * 0.4, st * 0.4, c);
    const n = 3;
    for (let i = 0; i < n; i++) {
      const cx = w * (0.25 + i * 0.25), cy = h / 2, r = m * (i === 1 ? 0.32 : 0.22);
      // stepped diamond
      const step = (k, col) => { const P = [], N = 5; for (let q = 0; q < 4; q++) for (let j = 0; j < N; j++) { const u = (j / N) * r * k, v = r * k - u, s = (r * k) / N; const rot = ([px, py]) => [[px, -py], [py, px], [-px, py], [-py, -px]][q]; for (const pt of [[u, v], [u + s, v]]) { const [X, Y] = rot(pt); P.push([cx + X, cy + Y]); } } poly(g, P, col); };
      step(1, b); step(0.82, d); step(0.62, c); step(0.42, a);
      paw(g, cx, cy, r * 0.28, b);
    }
    for (let i = 0; i < 2; i++) for (const s of [-1, 1]) { const x = w * (0.375 + i * 0.25), y = h / 2 + s * m * 0.22; dia(g, x, y, m * 0.05, m * 0.07, c); dia(g, x, y, m * 0.02, m * 0.03, d); }
    weave(g, w, h); dabs(g, w, h, R, 100, 0.05);
  },
  pawRug: (g, w, h, R) => {
    const c = w / 2; bg(g, w, h, '#6a7a40');
    circ(g, c, c, c * 0.92, '#e8d0a0'); circ(g, c, c, c * 0.86, '#b8643a'); circ(g, c, c, c * 0.6, '#e8d0a0'); circ(g, c, c, c * 0.55, '#7a8a48');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; paw(g, c + Math.cos(a) * c * 0.73, c + Math.sin(a) * c * 0.73, c * 0.08, '#f0dcb0', a + Math.PI); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; ell(g, c + Math.cos(a) * c * 0.25, c + Math.sin(a) * c * 0.25, c * 0.2, c * 0.08, i % 2 ? '#e8b850' : '#e8d0a0', a); }
    circ(g, c, c, c * 0.1, '#b8643a');
    weave(g, w, h); dabs(g, w, h, R, 60, 0.05);
  },
  savanna: (g, w, h, R) => {
    grad(g, w, h, [[0, '#e87a50'], [0.4, '#f8b860'], [0.7, '#fbe0a0'], [1, '#c88840']]);
    circ(g, w * 0.62, h * 0.55, h * 0.2, '#fff0c0');
    poly(g, [[-5, h * 0.7], [w * 0.2, h * 0.45], [w * 0.3, h * 0.42], [w * 0.55, h * 0.7]], '#b8706a');
    poly(g, [[w * 0.17, h * 0.49], [w * 0.2, h * 0.45], [w * 0.3, h * 0.42], [w * 0.36, h * 0.49]], '#fbe8e0');
    rect(g, -5, h * 0.68, w + 10, h * 0.4, '#c88a40'); ell(g, w * 0.3, h, w * 0.7, h * 0.2, '#8a5a30');
    acacia(g, w * 0.25, h * 0.85, h * 0.55, '#4a2c28'); acacia(g, w * 0.85, h * 0.75, h * 0.25, '#6a3c30');
    for (let i = 0; i < 4; i++) { const x = w * (0.5 + i * 0.08), y = h * 0.76; ell(g, x, y, 9, 6, '#5a3428'); circ(g, x + 9, y - 3, 4, '#5a3428'); rect(g, x - 6, y, 3, 10, '#5a3428'); rect(g, x + 4, y, 3, 10, '#5a3428'); }
    dabs(g, w, h, R, 60);
  },
  guide: (g, w, h, R) => {
    bg(g, w, h, '#f4e8c8'); text(g, 'RARE SIGHTINGS', w / 2, h * 0.09, h * 0.07, '#5a3a24', FONT, w * 0.85); rect(g, w * 0.1, h * 0.15, w * 0.8, 3, '#5a3a24');
    for (let i = 0; i < 6; i++) { const x = w * (0.2 + (i % 3) * 0.3), y = h * (0.34 + Math.floor(i / 3) * 0.4); critter(g, i, x, y, h * 0.11); scribble(g, x - w * 0.1, y + h * 0.14, w * 0.2, 2, 9, '#9a8870', R); }
    vign(g, w, h, 0.25);
  },
  sketch: (k) => (g, w, h, R) => {
    bg(g, w, h, ['#cfe0b0', '#f0d8b0', '#c8dce8', '#f0c8c0'][k % 4]);
    ell(g, w / 2, h * 0.85, w * 0.7, h * 0.25, 'rgba(90,130,60,.5)');
    critter(g, k, w / 2, h * 0.52, Math.min(w, h) * 0.32); dabs(g, w, h, R, 30); vign(g, w, h, 0.25);
  },
  butterflies: (g, w, h) => {
    bg(g, w, h, '#f6eedc');
    const C = [['#f08a30', '#3a2a30'], ['#4a90e0', '#e0f0ff'], ['#a070d0', '#ffe080'], ['#f0c830', '#6a4a20'], ['#50b080', '#fff'], ['#e05a70', '#ffe0a0']];
    C.forEach(([a, b], i) => { const x = w * (0.2 + (i % 3) * 0.3), y = h * (0.3 + Math.floor(i / 3) * 0.42); butterfly(g, x, y, h * 0.15, a, b); rect(g, x - w * 0.06, y + h * 0.14, w * 0.12, 4, '#a89880'); });
  },
  leaf: (g, w, h, R) => {
    bg(g, w, h, '#f2e6c8'); line(g, [[w * 0.5, h * 0.85], [w * 0.48, h * 0.5], [w * 0.52, h * 0.15]], '#5a7a3a', 4);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) ell(g, w * (0.5 + s * 0.13), h * (0.25 + i * 0.08), w * (0.08 + i * 0.012), h * 0.025, i % 2 ? '#6a9a48' : '#4f8a48', s * 0.4);
    scribble(g, w * 0.25, h * 0.9, w * 0.5, 1, 10, '#8a7a68', R); vign(g, w, h, 0.25);
  },
  label: (s, c = '#f6ecd0', ink = '#5a2a20') => (g, w, h) => { bg(g, w, h, c); g.strokeStyle = ink; g.lineWidth = h * 0.06; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84); text(g, s, w / 2, h * 0.53, h * 0.5, ink, FONT, w * 0.85); },
  lost: (g, w, h) => {
    bg(g, w, h, '#fbf3dc'); text(g, 'LOST!', w / 2, h * 0.15, h * 0.16, '#c83a2a');
    g.fillStyle = '#e8b030'; g.beginPath(); g.arc(w / 2, h * 0.45, w * 0.28, 0, Math.PI); g.lineTo(w * 0.3, h * 0.45); g.arc(w / 2, h * 0.45, w * 0.2, Math.PI, 0, true); g.fill();
    for (let i = 0; i < 7; i++) { const a = 0.2 + (i / 6) * 2.74; circ(g, w / 2 + Math.cos(a) * w * 0.22, h * 0.45 + Math.sin(a) * w * 0.22, w * 0.045, '#ffd860'); }
    text(g, 'my teeth', w / 2, h * 0.82, h * 0.1, '#5a4030', HAND);
  },
  topo: (g, w, h, R) => {
    bg(g, w, h, '#e6dcc0');
    for (const [u, v] of [[0.3, 0.4], [0.7, 0.6], [0.75, 0.2]]) for (let i = 6; i > 0; i--) blob(g, w * u, h * v, i * w * 0.035, i * h * 0.04, i % 2 ? '#c8b890' : '#d8c8a0', R, 9, 0.12);
    line(g, [[0, h * 0.8], [w * 0.3, h * 0.75], [w * 0.5, h * 0.9], [w, h * 0.85]], '#6aa0c0', 6);
    for (let x = 0; x < w; x += w / 8) rect(g, x, 0, 1, h, 'rgba(80,60,40,.25)'); for (let y = 0; y < h; y += w / 8) rect(g, 0, y, w, 1, 'rgba(80,60,40,.25)');
    vign(g, w, h, 0.3);
  },
};
