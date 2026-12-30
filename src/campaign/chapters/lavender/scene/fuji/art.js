// Painted surfaces of Mr. Fuji's house: tatami, dusk-lit shoji, scrolls, quilts and keepsakes.

const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const bg = (g, w, h, c) => rect(g, -6, -6, w + 12, h + 12, c);
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const line = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const grad = (g, w, h, stops) => { const gr = g.createLinearGradient(0, 0, 0, h); for (const [o, c] of stops) gr.addColorStop(o, c); g.fillStyle = gr; g.fillRect(-6, -6, w + 12, h + 12); };
const glowAt = (g, x, y, r, c) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
const speckle = (g, w, h, R, n, a = 0.06) => { for (let i = 0; i < n; i++) ell(g, R() * w, R() * h, 3 + R() * 12, 2 + R() * 5, R() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(70,40,20,${a})`, R() * 3); };
const hills = (g, w, h, y, amp, f, ph, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(-6, h + 6); for (let x = -6; x <= w + 12; x += 6) g.lineTo(x, y + Math.sin((x / w) * f + ph) * amp + Math.sin((x / w) * f * 2.7 + ph * 2) * amp * 0.3); g.lineTo(w + 12, h + 6); g.fill(); };
const paw = (g, x, y, r, c, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); ell(g, 0, r * 0.3, r * 0.6, r * 0.48, c); for (const [u, v] of [[-0.7, -0.3], [-0.25, -0.7], [0.25, -0.7], [0.7, -0.3]]) circ(g, u * r, v * r, r * 0.24, c); g.restore(); };
const heart = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.7, y - r * 1.3, x, y - r * 0.4); g.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.1, x, y + r); g.fill(); };
const blossom = (g, x, y, r, c, m = '#e8b84a') => { for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; circ(g, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, c); } circ(g, x, y, r * 0.25, m); };

/** Silhouette of the town's tower. */
function tower(g, x, y, s, c) {
  for (let i = 0; i < 6; i++) {
    const w = s * (1 - i * 0.11), yy = y - i * s * 0.62;
    rect(g, x - w * 0.5, yy - s * 0.5, w, s * 0.52, c);
    poly(g, [[x - w * 0.95, yy - s * 0.42], [x - w * 0.5, yy - s * 0.7], [x + w * 0.5, yy - s * 0.7], [x + w * 0.95, yy - s * 0.42]], c);
  }
  rect(g, x - s * 0.04, y - s * 4.6, s * 0.08, s, c);
}
function branch(g, x, y, len, a, c, R, depth = 3, leaf) {
  const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
  line(g, [[x, y], [ex, ey]], c, Math.max(1.5, len * 0.07));
  if (depth > 0) for (let i = 0; i < 2; i++) branch(g, ex, ey, len * 0.68, a + (i ? 0.5 : -0.45) + (R() - 0.5) * 0.4, c, R, depth - 1, leaf);
  if (leaf && depth < 2) for (let i = 0; i < 4; i++) leaf(ex + (R() - 0.5) * len, ey + (R() - 0.5) * len);
}

// Gentle portraits of the house's residents.
function face(g, kind, x, y, r) {
  const ink = '#3a2c34';
  const eyes = (dx, dy, shut) => { for (const s of [-1, 1]) { if (shut) { g.strokeStyle = ink; g.lineWidth = r * 0.08; g.beginPath(); g.arc(x + s * dx * r, y + dy * r, r * 0.12, 0.2, 2.9); g.stroke(); } else { ell(g, x + s * dx * r, y + dy * r, r * 0.09, r * 0.13, ink); circ(g, x + s * dx * r - r * 0.03, y + dy * r - r * 0.05, r * 0.035, '#fff'); } } };
  const T = (pts, c) => poly(g, pts.map(([a, b]) => [x + a * r, y + b * r]), c);
  if (kind === 0) { // skull-capped little one
    ell(g, x, y + r * 0.9, r * 0.5, r * 0.5, '#b8865a'); ell(g, x, y + r, r * 0.3, r * 0.35, '#f0dcb0');
    for (const s of [-1, 1]) T([[s * 0.4, -0.4], [s * 0.85, -0.95], [s * 0.7, -0.1]], '#e8dcc8');
    ell(g, x, y, r * 0.75, r * 0.68, '#ece2d0'); ell(g, x, y + r * 0.4, r * 0.4, r * 0.3, '#ece2d0');
    for (const s of [-1, 1]) ell(g, x + s * r * 0.32, y, r * 0.17, r * 0.2, '#5a4650'); eyes(0.32, 0.02);
  } else if (kind === 1) { // drowsy pup
    for (const s of [-1, 1]) T([[s * 0.3, -0.5], [s * 0.75, -1], [s * 0.75, -0.2]], '#e88a48');
    ell(g, x, y + r * 0.95, r * 0.55, r * 0.5, '#e88a48'); ell(g, x, y + r * 0.6, r * 0.6, r * 0.3, '#f6e6c8');
    ell(g, x, y, r * 0.78, r * 0.66, '#ee9450'); ell(g, x, y - r * 0.6, r * 0.35, r * 0.25, '#f6e6c8'); ell(g, x, y + r * 0.28, r * 0.4, r * 0.28, '#f6e6c8');
    ell(g, x, y + r * 0.15, r * 0.12, r * 0.08, ink); eyes(0.34, -0.1, true);
  } else if (kind === 2) { // duck
    for (const s of [-1, 0, 1]) line(g, [[x, y - r * 0.6], [x + s * r * 0.3, y - r * 1.05]], ink, r * 0.07);
    ell(g, x, y + r * 0.95, r * 0.55, r * 0.5, '#f0c850'); ell(g, x, y, r * 0.8, r * 0.7, '#f4d060');
    for (const s of [-1, 1]) { circ(g, x + s * r * 0.32, y - r * 0.15, r * 0.17, '#fff'); circ(g, x + s * r * 0.32, y - r * 0.15, r * 0.05, ink); }
    ell(g, x, y + r * 0.28, r * 0.45, r * 0.22, '#f8ecc8');
  } else if (kind === 3) { // long-eared
    for (const s of [-1, 1]) { ell(g, x + s * r * 0.6, y - r * 0.6, r * 0.25, r * 0.55, '#8aa8d8', s * 0.6); ell(g, x + s * r * 0.6, y - r * 0.6, r * 0.12, r * 0.35, '#5a78b0', s * 0.6); }
    ell(g, x, y + r * 0.95, r * 0.55, r * 0.5, '#8aa8d8'); ell(g, x, y, r * 0.75, r * 0.65, '#94b2e0');
    circ(g, x - r * 0.4, y - r * 0.35, r * 0.12, '#5a78b0'); eyes(0.3, 0); circ(g, x, y + r * 0.25, r * 0.07, ink);
  } else { // fox with curls
    for (let i = -2; i <= 2; i++) ell(g, x + i * r * 0.4, y + r * 0.5 - Math.abs(i) * -r * 0.1, r * 0.25, r * 0.5, '#f0a060', i * 0.5);
    for (const s of [-1, 1]) T([[s * 0.25, -0.4], [s * 0.7, -1], [s * 0.7, -0.1]], '#c8683e');
    ell(g, x, y + r * 0.95, r * 0.5, r * 0.5, '#c8683e'); ell(g, x, y, r * 0.72, r * 0.62, '#cc7044');
    for (const s of [-1, 0, 1]) circ(g, x + s * r * 0.22, y - r * 0.6, r * 0.2, '#f0a060'); eyes(0.3, 0, true);
  }
}

export const PAINT = {
  /** One tatami mat, long side horizontal. */
  tatami: (g, w, h, R) => {
    bg(g, w, h, '#cfc08e');
    for (let x = 0; x < w; x += 3) rect(g, x, 0, 1.4, h, `rgba(${R() < 0.5 ? '120,110,50' : '255,250,210'},${0.1 + R() * 0.14})`);
    for (let y = 8; y < h; y += 14) rect(g, 0, y, w, 1.5, 'rgba(110,95,45,.18)');
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,245,200,.18)'); gr.addColorStop(0.5, 'rgba(255,245,200,0)'); gr.addColorStop(1, 'rgba(90,80,40,.16)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    speckle(g, w, h, R, 50, 0.05);
    const b = h * 0.06;
    for (const y of [0, h - b]) {
      rect(g, -6, y === 0 ? -6 : y, w + 12, b + 6, '#5e5878');
      for (let x = 6; x < w; x += 16) poly(g, [[x, y + b * 0.2], [x + 5, y + b / 2], [x, y + b * 0.8], [x - 5, y + b / 2]], 'rgba(220,190,130,.55)');
    }
    rect(g, 0, 0, 2, h, 'rgba(80,70,40,.5)'); rect(g, w - 2, 0, 2, h, 'rgba(80,70,40,.5)');
  },

  /** Shoji paper glowing with the dusk behind it. */
  shoji: (warm = 1, seed = 0) => (g, w, h, R) => {
    grad(g, w, h, warm ? [[0, '#b08ab0'], [0.35, '#f0a088'], [0.7, '#ffc890'], [1, '#f6b890']] : [[0, '#7a78b0'], [0.5, '#b898c0'], [1, '#d8a8b8']]);
    glowAt(g, w * (0.3 + seed * 0.4), h * 0.62, h * 0.7, warm ? 'rgba(255,236,190,.9)' : 'rgba(240,210,255,.5)');
    g.filter = 'blur(3px)';
    hills(g, w, h, h * 0.8, h * 0.05, 5, seed * 4, warm ? 'rgba(150,90,120,.35)' : 'rgba(80,70,130,.35)');
    branch(g, seed > 0.5 ? w + 10 : -10, h * 0.15, w * 0.3, seed > 0.5 ? 2.7 : 0.45, 'rgba(110,60,90,.4)', R, 3, (x, y) => ell(g, x, y, 9, 5, 'rgba(110,60,90,.35)', R() * 3));
    g.filter = 'none';
    for (let i = 0; i < 160; i++) line(g, [[R() * w, R() * h], [R() * w, R() * h]].map((p, j, a) => (j ? [a[0][0] + (R() - 0.5) * 20, a[0][1] + (R() - 0.5) * 20] : p)), 'rgba(255,255,255,.12)', 1);
  },

  /** The view through an open panel: Lavender Town at dusk. */
  dusk: (g, w, h, R) => {
    grad(g, w, h, [[0, '#4a4a90'], [0.3, '#a86a9a'], [0.55, '#f09a78'], [0.7, '#ffd09a']]);
    for (let i = 0; i < 18; i++) circ(g, R() * w, R() * h * 0.25, 1 + R() * 1.2, 'rgba(255,255,255,.8)');
    circ(g, w * 0.22, h * 0.16, h * 0.05, '#fff4d8'); circ(g, w * 0.22 + h * 0.022, h * 0.15, h * 0.045, '#5c5494');
    for (let i = 0; i < 7; i++) ell(g, R() * w, h * (0.3 + R() * 0.25), w * 0.2, h * 0.015, 'rgba(255,190,170,.55)');
    glowAt(g, w * 0.6, h * 0.66, h * 0.4, 'rgba(255,230,170,.9)'); circ(g, w * 0.6, h * 0.64, h * 0.07, '#fff0c0');
    hills(g, w, h, h * 0.64, h * 0.04, 5, 1, '#b07a9a');
    tower(g, w * 0.72, h * 0.72, h * 0.085, '#6a5488');
    for (let i = 0; i < 4; i++) rect(g, w * 0.72 - 3, h * 0.72 - h * 0.085 * (0.35 + i * 0.62), 6, 6, '#ffd890');
    hills(g, w, h, h * 0.73, h * 0.03, 7, 3, '#7a5c8c');
    for (let i = 0; i < 6; i++) { const x = (i / 5) * w + R() * 20, y = h * 0.8, s = h * 0.07; rect(g, x - s, y - s * 0.6, s * 2, s, '#4e4270'); poly(g, [[x - s * 1.4, y - s * 0.5], [x, y - s * 1.4], [x + s * 1.4, y - s * 0.5]], '#3e3660'); rect(g, x - s * 0.4, y - s * 0.3, s * 0.5, s * 0.4, '#ffcc78'); }
    hills(g, w, h, h * 0.86, h * 0.02, 9, 0, '#5e5878');
    branch(g, -10, h * 0.05, w * 0.28, 0.5, '#3a2c48', R, 3, (x, y) => circ(g, x, y, 5 + R() * 5, ['#d8604a', '#e88a4a', '#b84a5a'][Math.floor(R() * 3)]));
  },

  /** Hanging scroll: ink mountains and a red sun. */
  scroll: (g, w, h, R) => {
    bg(g, w, h, '#6a5a86'); for (let i = 0; i < 60; i++) circ(g, R() * w, R() * h, 3, 'rgba(230,200,140,.35)');
    const m = w * 0.12, t = h * 0.14, iw = w - m * 2, ih = h - t * 1.7;
    g.save(); g.translate(m, t); g.beginPath(); g.rect(0, 0, iw, ih); g.clip();
    grad(g, iw, ih, [[0, '#efe2c4'], [1, '#e2d0ac']]);
    circ(g, iw * 0.62, ih * 0.3, iw * 0.2, '#d0584a');
    for (const [y, c, a] of [[0.5, 'rgba(90,90,110,.35)', 0.12], [0.62, 'rgba(70,70,90,.5)', 0.1], [0.78, 'rgba(50,50,70,.7)', 0.07]]) {
      g.fillStyle = c; g.beginPath(); g.moveTo(0, ih); for (let x = 0; x <= iw; x += 4) g.lineTo(x, ih * (y - a * Math.abs(Math.sin(x / iw * 4 + y * 9)))); g.lineTo(iw, ih); g.fill();
      const gr = g.createLinearGradient(0, ih * y, 0, ih * (y + 0.15)); gr.addColorStop(0, 'rgba(235,222,195,0)'); gr.addColorStop(1, 'rgba(235,222,195,.9)'); g.fillStyle = gr; g.fillRect(0, ih * y, iw, ih);
    }
    branch(g, 0, ih * 0.9, iw * 0.4, -0.7, '#3a3440', R, 3, (x, y) => ell(g, x, y, 8, 3, 'rgba(50,70,60,.7)'));
    for (let i = 0; i < 3; i++) { const x = iw * (0.25 + i * 0.13), y = ih * (0.16 + (i % 2) * 0.04); line(g, [[x - 7, y - 3], [x, y], [x + 7, y - 3]], '#3a3440', 2); }
    rect(g, iw * 0.78, ih * 0.88, iw * 0.1, iw * 0.1, '#c0403a');
    g.restore();
  },

  /** Painted sliding doors with plum blossom. */
  fusuma: (g, w, h, R) => {
    grad(g, w, h, [[0, '#e8d8b8'], [1, '#d8c4a0']]);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(214,170,90,.45)'; g.beginPath(); g.roundRect(R() * w - 40, R() * h, 120 + R() * 120, 26, 13); g.fill(); }
    hills(g, w, h, h * 0.82, h * 0.05, 4, 2, 'rgba(120,140,120,.35)');
    branch(g, -5, h * 0.75, w * 0.25, -0.5, '#5a4040', R, 4, (x, y) => blossom(g, x, y, 7, R() < 0.5 ? '#e88a9a' : '#f6d0d0'));
    speckle(g, w, h, R, 80, 0.05);
  },

  /** Memorial portrait in soft sepia. */
  portrait: (kind, tone = '#c8b0c8') => (g, w, h, R) => {
    grad(g, w, h, [[0, tone], [1, '#f0e4d0']]);
    glowAt(g, w / 2, h * 0.45, w * 0.6, 'rgba(255,250,235,.7)');
    face(g, kind, w / 2, h * 0.48, w * 0.3);
    for (let i = 0; i < 9; i++) blossom(g, (i / 8) * w, h * 0.95 + (R() - 0.5) * 8, w * 0.08, i % 2 ? '#fff8f0' : '#d8c0f0');
    g.fillStyle = 'rgba(200,160,110,.18)'; g.fillRect(0, 0, w, h);
  },

  quilt: (cols) => (g, w, h, R) => {
    const n = 5, s = w / n;
    bg(g, w, h, cols[0]);
    for (let i = 0; i < n; i++) for (let j = 0; j * s < h; j++) {
      const c = cols[(i + j * 2) % cols.length]; rect(g, i * s, j * s, s, s, c);
      if ((i + j) % 3 === 0) paw(g, (i + 0.5) * s, (j + 0.5) * s, s * 0.25, 'rgba(255,250,240,.7)', R());
      else if ((i + j) % 3 === 1) for (let k = 0; k < 4; k++) circ(g, (i + 0.25 + (k % 2) * 0.5) * s, (j + 0.25 + (k >> 1) * 0.5) * s, s * 0.07, 'rgba(255,250,240,.6)');
      else heart(g, (i + 0.5) * s, (j + 0.5) * s, s * 0.2, 'rgba(255,250,240,.6)');
      g.setLineDash([5, 5]); g.strokeStyle = 'rgba(90,50,50,.3)'; g.lineWidth = 2; g.strokeRect(i * s + 4, j * s + 4, s - 8, s - 8); g.setLineDash([]);
    }
  },

  /** Indigo cloth with a wave pattern. */
  waves: (a = '#3e4e86', b = '#e8e0d0') => (g, w, h) => {
    bg(g, w, h, a); const r = w / 8;
    for (let j = 0; j * r * 0.5 < h + r; j++) for (let i = -1; i * r * 2 < w + r * 2; i++) {
      const x = i * r * 2 + (j % 2) * r, y = j * r * 0.5;
      circ(g, x, y, r, a); g.strokeStyle = b; g.lineWidth = 2; for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(x, y, (r * k) / 3.4, Math.PI, 0); g.stroke(); }
    }
  },

  /** Round woven mat with paw prints. */
  pawMat: (g, w, h) => {
    const c = w / 2; bg(g, w, h, '#a8705e');
    ['#a8705e', '#e8d4b8', '#8a80a8', '#e8d4b8', '#c8a078'].forEach((col, i) => circ(g, c, c, c * (1 - i * 0.13), col));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; paw(g, c + Math.cos(a) * c * 0.74, c + Math.sin(a) * c * 0.74, c * 0.06, '#b86a5a', a + 3.14); }
    heart(g, c, c, c * 0.2, '#f6e6cc');
    g.strokeStyle = 'rgba(80,40,40,.12)'; g.lineWidth = 2; for (let r = 8; r < c; r += 7) { g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); }
  },

  doormat: (g, w, h, R) => {
    bg(g, w, h, '#5a4e80'); g.strokeStyle = '#e8d0a0'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
    for (let i = -1; i <= 1; i++) paw(g, w / 2 + i * h * 0.6, h / 2 + (i ? 6 : -4), h * 0.2, '#e8d0a0');
    for (let i = 0; i < 300; i++) rect(g, R() * w, R() * h, 2, 5, 'rgba(0,0,0,.1)');
  },

  /** Crayon drawings pinned up by the volunteers. */
  board: (g, w, h, R) => {
    bg(g, w, h, '#c49a6c'); for (let i = 0; i < 400; i++) rect(g, R() * w, R() * h, 3, 3, 'rgba(90,50,20,.2)');
    for (let i = 0; i < 6; i++) {
      const x = w * (0.18 + (i % 3) * 0.32), y = h * (0.28 + Math.floor(i / 3) * 0.46), s = h * 0.19;
      g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.25);
      rect(g, -s * 1.1 + 3, -s + 4, s * 2.2, s * 2, 'rgba(60,30,10,.25)'); rect(g, -s * 1.1, -s, s * 2.2, s * 2, '#fffaf0');
      if (i === 4) { for (let k = 0; k < 5; k++) { rect(g, -s * 0.8, -s * 0.6 + k * s * 0.3, s * (0.8 + R() * 0.6), 4, '#8a8098'); heart(g, s * 0.75, -s * 0.6 + k * s * 0.3, 5, '#e86a7a'); } }
      else { rect(g, -s, -s * 0.9, s * 2, s * 1.8, ['#cfe8f4', '#fbe0c8', '#e4d8f4', '#d8f0d0', '', '#fde4ec'][i]); g.beginPath(); g.rect(-s, -s * 0.9, s * 2, s * 1.8); g.save(); g.clip(); face(g, i % 5, 0, 0, s * 0.5); g.restore(); heart(g, s * 0.7, -s * 0.6, s * 0.14, '#e86a7a'); }
      circ(g, 0, -s * 0.9, 5, ['#e04848', '#4888d8', '#e8b030'][i % 3]); g.restore();
    }
  },

  journal: (g, w, h, R) => {
    bg(g, w, h, '#f8eed6');
    for (let i = 0; i < 8; i++) { let x = w * 0.07; while (x < w * (0.3 + R() * 0.14)) { const l = 6 + R() * 16; rect(g, x, h * (0.14 + i * 0.1), l, 3, '#6a5a70'); x += l + 5; } }
    for (let i = 0; i < 3; i++) rect(g, w * 0.57, h * (0.14 + i * 0.1), w * (0.2 + R() * 0.15), 3, '#6a5a70');
    face(g, 0, w * 0.74, h * 0.62, h * 0.15); paw(g, w * 0.9, h * 0.85, h * 0.06, '#a07a8a');
    const gr = g.createLinearGradient(w * 0.42, 0, w * 0.58, 0); gr.addColorStop(0, 'rgba(90,60,40,0)'); gr.addColorStop(0.5, 'rgba(90,60,40,.35)'); gr.addColorStop(1, 'rgba(90,60,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  },

  noren: (g, w, h) => {
    bg(g, w, h, '#4e4a86'); rect(g, 0, h * 0.86, w, h * 0.05, '#e8d8b8');
    g.strokeStyle = '#f4ead8'; g.lineWidth = h * 0.04; g.beginPath(); g.arc(w / 2, h * 0.45, h * 0.28, 0, 7); g.stroke();
    paw(g, w / 2, h * 0.47, h * 0.17, '#f4ead8');
    for (let x = 0; x < w; x += 5) rect(g, x, 0, 1.5, h, 'rgba(255,255,255,.05)');
  },
};
