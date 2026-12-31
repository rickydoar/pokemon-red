// Painted surfaces particular to the liner.

const FONT = '"Rockwell", "Roboto Slab", "Georgia", "DejaVu Serif", serif';
const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const bg = (g, w, h, c) => rect(g, -10, -10, w + 20, h + 20, c);
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const line = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
const text = (g, s, x, y, size, c, max) => { g.font = `bold ${size}px ${FONT}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, max || 1e4); };
const grad = (g, w, h, stops) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(-10, -10, w + 20, h + 20); };

function rose(g, x, y, r, a, b, c) {
  for (const [n, len, wid, off, c1, c2] of [[8, 0.62, 0.14, 0.39, b, a], [4, 0.8, 0.16, 0.785, c, a], [4, 1, 0.18, 0, b, a]]) {
    for (let i = 0; i < n; i++) {
      const t = off + (i / n) * Math.PI * 2, p = (ang, d) => [x + Math.sin(ang) * d * r, y - Math.cos(ang) * d * r];
      poly(g, [[x, y], p(t, len), p(t + 0.785, wid * 1.3)], c1); poly(g, [[x, y], p(t, len), p(t - 0.785, wid * 1.3)], c2);
    }
  }
  circ(g, x, y, r * 0.1, c); circ(g, x, y, r * 0.05, a);
}
function anchor(g, x, y, s, c) {
  const lw = s * 0.14;
  ring(g, x, y - s * 0.8, s * 0.16, c, lw * 0.8);
  line(g, [[x, y - s * 0.62], [x, y + s * 0.8]], c, lw); line(g, [[x - s * 0.4, y - s * 0.38], [x + s * 0.4, y - s * 0.38]], c, lw);
  g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y + s * 0.1, s * 0.7, 0.35, Math.PI - 0.35); g.stroke();
  for (const d of [-1, 1]) poly(g, [[x + d * s * 0.5, y + s * 0.38], [x + d * s * 0.88, y + s * 0.45], [x + d * s * 0.74, y + s * 0.05]], c);
}

export const PAINT = {
  inlay: (g, w) => {
    const m = w / 2; bg(g, w, w, '#efe4cc');
    circ(g, m, m, m, '#c8963a'); circ(g, m, m, m * 0.97, '#22386e'); circ(g, m, m, m * 0.8, '#c8963a'); circ(g, m, m, m * 0.78, '#f4ead4');
    for (let i = 0; i < 64; i++) { const a = (i / 64) * 6.2832, r0 = m * (i % 8 ? 0.92 : 0.88); line(g, [[m + Math.cos(a) * r0, m + Math.sin(a) * r0], [m + Math.cos(a) * m * 0.95, m + Math.sin(a) * m * 0.95]], '#e8c070', m * 0.008); }
    ['N', 'E', 'S', 'W'].forEach((s, i) => { const a = i * 1.5708; text(g, s, m + Math.sin(a) * m * 0.87, m - Math.cos(a) * m * 0.87, m * 0.11, '#f6d27a'); });
    ring(g, m, m, m * 0.5, '#c8b48c', m * 0.012);
    rose(g, m, m, m * 0.74, '#22386e', '#c83a34', '#d8a040');
  },
  welcome: (g, w, h) => {
    bg(g, w, h, '#1f3566'); g.strokeStyle = '#e8b85a'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    text(g, 'WELCOME ABOARD', w / 2, h * 0.52, h * 0.36, '#f6e6c0', w * 0.62);
    for (const s of [0.12, 0.88]) anchor(g, w * s, h * 0.5, h * 0.26, '#e8b85a');
  },
  ashore: (g, w, h) => {
    bg(g, w, h, '#a8282e'); g.strokeStyle = '#f0c868'; g.lineWidth = h * 0.04; g.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h - h * 0.14);
    text(g, 'TO SHORE', w / 2, h * 0.3, h * 0.24, '#fbe8b8', w * 0.8);
    for (let i = -1; i <= 1; i++) { const x = w / 2 + i * w * 0.22; line(g, [[x - h * 0.14, h * 0.55], [x, h * 0.75], [x + h * 0.14, h * 0.55]], '#f0c868', h * 0.08); }
  },
  menu: (g, w, h, R) => {
    bg(g, w, h, '#2c3a36'); text(g, 'MENU', w / 2, h * 0.16, h * 0.16, '#f6e8b0');
    ['Chowder', 'Sea bass', 'Curry', 'Trifle'].forEach((s, i) => { text(g, s, w * 0.4, h * (0.36 + i * 0.16), h * 0.1, ['#fff', '#ffd0a0', '#c0e8ff', '#ffc0d0'][i], w * 0.55); rect(g, w * 0.75, h * (0.35 + i * 0.16), w * (0.08 + R() * 0.06), h * 0.03, '#e8e8e0'); });
  },
  manifest: (g, w, h, R) => {
    bg(g, w, h, '#efe2c4'); text(g, 'CARGO', w / 2, h * 0.12, h * 0.12, '#6a3a2a');
    for (let i = 0; i < 7; i++) { rect(g, w * 0.12, h * (0.26 + i * 0.1), w * (0.4 + R() * 0.3), h * 0.03, '#8a7a68'); if (i % 3) line(g, [[w * 0.8, h * (0.27 + i * 0.1)], [w * 0.83, h * (0.3 + i * 0.1)], [w * 0.88, h * (0.24 + i * 0.1)]], '#c83a34', 3); }
  },
  chart: (g, w, h, R) => {
    bg(g, w, h, '#cfe4e0');
    for (let i = 1; i < 10; i++) { rect(g, (w * i) / 10, 0, 1, h, 'rgba(60,90,120,.25)'); rect(g, 0, (h * i) / 10, w, 1, 'rgba(60,90,120,.25)'); }
    const land = (pts) => { poly(g, pts.map(([x, y]) => [x * w, y * h]), '#ecd6a0'); line(g, [...pts, pts[0]].map(([x, y]) => [x * w, y * h]), '#7a5a40', 2.5); };
    land([[-0.1, -0.1], [1.1, -0.1], [1.1, 0.3], [0.85, 0.38], [0.7, 0.28], [0.6, 0.42], [0.52, 0.36], [0.45, 0.45], [0.3, 0.4], [0.22, 0.62], [0.12, 0.55], [-0.1, 0.6]]);
    for (const [x, y, r] of [[0.25, 0.8, 0.06], [0.55, 0.78, 0.04], [0.62, 0.82, 0.03], [0.8, 0.65, 0.05]]) { ell(g, x * w, y * h, r * w, r * h * 1.2, '#ecd6a0'); g.strokeStyle = '#7a5a40'; g.lineWidth = 2; g.stroke(); }
    g.setLineDash([8, 6]); line(g, [[w * 0.56, h * 0.42], [w * 0.5, h * 0.65], [w * 0.3, h * 0.78]], '#c83a34', 3); g.setLineDash([]);
    circ(g, w * 0.56, h * 0.42, 6, '#c83a34');
    rose(g, w * 0.85, h * 0.84, h * 0.12, '#3a4a68', '#c83a34', '#c8963a');
    for (let i = 0; i < 40; i++) circ(g, R() * w, h * (0.5 + R() * 0.5), 1.5, 'rgba(40,70,110,.5)');
    g.strokeStyle = '#7a5a40'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  },
  deco: (g, w, h) => {
    bg(g, w, h, '#1f3566');
    for (let i = 0; i < 13; i++) { const a = Math.PI + (i / 12) * Math.PI; line(g, [[w / 2, h], [w / 2 + Math.cos(a) * w, h + Math.sin(a) * w]], i % 2 ? '#e8b85a' : '#c8963a', h * 0.025); }
    for (let i = 4; i > 0; i--) circ(g, w / 2, h, h * i * 0.14, i % 2 ? '#e8b85a' : '#1f3566');
    g.strokeStyle = '#e8b85a'; g.lineWidth = h * 0.05; g.strokeRect(0, 0, w, h);
  },
  party: (g, w, h, R) => {
    grad(g, w, h, [[0, '#2a2a70'], [1, '#8a3a80']]);
    for (let i = 0; i < 60; i++) { g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 3); rect(g, -4, -2, 8, 4, ['#ffd050', '#ff7090', '#60d0ff', '#fff'][i % 4]); g.restore(); }
    text(g, 'GALA TONIGHT', w / 2, h * 0.52, h * 0.5, '#ffe08a', w * 0.9);
  },
  keys: (g, w, h) => {
    bg(g, w, h, '#5a2e22');
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
      const x = (w * (i + 0.5)) / 8, y = (h * (j + 0.5)) / 3;
      rect(g, x - w / 18, y - h / 7, w / 9, h / 3.5, '#3a1c16');
      if ((i * 3 + j) % 4) { line(g, [[x, y - h * 0.08], [x, y + h * 0.04]], '#f0c050', 3); circ(g, x, y + h * 0.06, h * 0.05, ['#d84040', '#4080d0', '#40a060'][(i + j) % 3]); }
    }
  },
  shuffle: (g, w, h) => {
    bg(g, w, h, '#3a7a78');
    const W = '#fbf6ec', lw = w * 0.025;
    poly(g, [[w / 2, h * 0.05], [w * 0.92, h * 0.95], [w * 0.08, h * 0.95]], '#2f6a8a'); line(g, [[w / 2, h * 0.05], [w * 0.92, h * 0.95], [w * 0.08, h * 0.95], [w / 2, h * 0.05]], W, lw);
    for (const y of [0.35, 0.55, 0.75]) { const k = ((y - 0.05) / 0.9) * 0.42; line(g, [[w * (0.5 - k), h * y], [w * (0.5 + k), h * y]], W, lw); }
    line(g, [[w / 2, h * 0.35], [w / 2, h * 0.75]], W, lw);
    text(g, '10', w / 2, h * 0.27, w * 0.1, W); text(g, '8', w * 0.42, h * 0.46, w * 0.1, W); text(g, '8', w * 0.58, h * 0.46, w * 0.1, W);
    text(g, '7', w * 0.38, h * 0.66, w * 0.1, W); text(g, '7', w * 0.62, h * 0.66, w * 0.1, W); text(g, '-10', w / 2, h * 0.86, w * 0.1, W);
  },
  chess: (g, w) => { bg(g, w, w, '#5a3020'); const s = (w * 0.84) / 8; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) rect(g, w * 0.08 + i * s, w * 0.08 + j * s, s + 0.5, s + 0.5, (i + j) % 2 ? '#7a4a30' : '#f0dcb0'); },
  cards: (g, w) => { bg(g, w, w, '#2f7a50'); for (let i = 0; i < 9; i++) { g.save(); g.translate(w / 2 + Math.cos(i * 2.4) * w * 0.25, w / 2 + Math.sin(i * 2.4) * w * 0.25); g.rotate(i); rect(g, -w * 0.05, -w * 0.07, w * 0.1, w * 0.14, i % 3 ? '#fff' : '#c83a34'); circ(g, 0, 0, w * 0.02, i % 2 ? '#c83a34' : '#222'); g.restore(); } },
  anchorRug: (a, b, c) => (g, w, h) => {
    bg(g, w, h, a); g.strokeStyle = b; g.lineWidth = h * 0.05; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    g.strokeStyle = c; g.lineWidth = h * 0.015; g.strokeRect(h * 0.15, h * 0.15, w - h * 0.3, h - h * 0.3);
    anchor(g, w / 2, h / 2, h * 0.28, b);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) circ(g, w / 2 + s * w * (0.24 + i * 0.07), h / 2, h * 0.03, c);
  },
  moonRug: (g, w) => {
    const m = w / 2; bg(g, w, w, '#f6d8c0');
    circ(g, m, m, m, '#e89a8a'); circ(g, m, m, m * 0.9, '#fbeedd'); circ(g, m, m, m * 0.72, '#8aa8d8');
    circ(g, m, m, m * 0.36, '#ffe08a'); circ(g, m + m * 0.15, m - m * 0.08, m * 0.32, '#8aa8d8');
    for (let i = 0; i < 10; i++) { const a = i * 0.628; circ(g, m + Math.cos(a) * m * 0.56, m + Math.sin(a) * m * 0.56, m * 0.035, '#fff6d0'); }
    for (let i = 0; i < 24; i++) { const a = i * 0.2618; circ(g, m + Math.cos(a) * m * 0.81, m + Math.sin(a) * m * 0.81, m * 0.03, '#e89a8a'); }
  },
  flags: (g, w, h) => {
    const cols = ['#d83a34', '#f6c445', '#2a5ab8', '#fbf6ec', '#2a2c38'];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
      const x = (i * w) / 6, y = (j * h) / 3, cw = w / 6, ch = h / 3, a = cols[(i + j * 2) % 5], b = cols[(i * 2 + j + 1) % 4 === (i + j * 2) % 5 ? 3 : (i * 2 + j + 1) % 4];
      rect(g, x, y, cw + 1, ch + 1, a);
      const k = (i + j) % 4;
      if (k === 0) poly(g, [[x, y], [x + cw, y], [x, y + ch]], b); else if (k === 1) rect(g, x, y + ch / 3, cw, ch / 3, b); else if (k === 2) circ(g, x + cw / 2, y + ch / 2, ch * 0.25, b); else { rect(g, x + cw * 0.4, y, cw * 0.2, ch, b); rect(g, x, y + ch * 0.4, cw, ch * 0.2, b); }
      g.strokeStyle = '#6a3a24'; g.lineWidth = 4; g.strokeRect(x, y, cw, ch);
    }
  },
};
