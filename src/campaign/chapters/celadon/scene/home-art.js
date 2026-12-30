// Painted canvases for Celadon Mansion: ancestral portraits, the diploma, developers' sketches and screens.

const SERIF = '"Civic Serif", Georgia, "DejaVu Serif", serif';
const HAND = '"Comic Sans MS", "Chalkboard SE", "DejaVu Sans", cursive';

const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const bg = (g, w, h, c) => rect(g, -6, -6, w + 12, h + 12, c);
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const line = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
const grad = (g, w, h, a, b) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); bg(g, w, h, gr); };
const halo = (g, x, y, r, c) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
const text = (g, s, x, y, size, c, font = SERIF, style = 'bold') => { g.font = `${style} ${size}px ${font}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
const star = (g, x, y, r, c, n = 5, k = 0.45) => poly(g, Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * 6.283 - 1.5708, q = i % 2 ? r * k : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), c);
const dabs = (g, w, h, R, n = 90) => { for (let i = 0; i < n; i++) ell(g, R() * w, R() * h, 3 + R() * 10, 1.5 + R() * 3, R() < 0.5 ? 'rgba(255,240,210,.05)' : 'rgba(40,20,10,.06)', R() * 3); };
const vign = (g, w, h, a = 0.5) => { const gr = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72); gr.addColorStop(0, 'rgba(40,20,10,0)'); gr.addColorStop(1, `rgba(40,20,10,${a})`); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
const scribble = (g, x, y, w, rows, gap, c, R) => { for (let i = 0; i < rows; i++) { let cx = x; const end = x + w * (0.55 + R() * 0.45); while (cx < end) { const l = Math.min(end - cx, gap * (0.8 + R() * 2.4)); rect(g, cx, y + i * gap, l, Math.max(1.5, gap * 0.3), c); cx += l + gap * 0.5; } } };

// ---------- creature doodles, drawn in colour or in pencil ----------
function pen(g, x, y, r, ink) {
  const lw = Math.max(1.5, r * 0.07);
  const shape = (c) => { if (ink) { g.strokeStyle = ink; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); } else { g.fillStyle = c; g.fill(); } };
  return {
    e(dx, dy, rx, ry, c, a = 0) { g.beginPath(); g.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, a, 0, 7); shape(c); },
    p(pts, c, fill) { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(x + a * r, y + b * r) : g.moveTo(x + a * r, y + b * r))); g.closePath(); if (ink && fill) { g.fillStyle = fill; g.fill(); } shape(c); },
    l(pts, c, k = 1) { line(g, pts.map(([a, b]) => [x + a * r, y + b * r]), ink || c, lw * k); },
    eye(dx, dy, s = 0.11) { for (const k of [-1, 1]) { ell(g, x + k * dx * r, y + dy * r, s * r * 0.8, s * r * 1.25, ink || '#3a2420'); circ(g, x + k * dx * r - s * r * 0.25, y + dy * r - s * r * 0.45, s * r * 0.38, '#fff'); } },
  };
}

/** Seated Eevee. */
function eevee(g, x, y, r, ink, paper) {
  const P = pen(g, x, y, r, ink), B = '#b97a48', D = '#6a4030', C = '#f6e4bc';
  P.e(0.72, 0.55, 0.5, 0.26, B, -0.7); P.e(1.0, 0.3, 0.22, 0.2, C, -0.7);
  for (const k of [-1, 1]) { P.p([[k * 0.18, -0.5], [k * 0.72, -1.35], [k * 0.62, -0.3]], B); P.p([[k * 0.32, -0.55], [k * 0.64, -1.12], [k * 0.55, -0.45]], D, ink); }
  P.e(0, 0.62, 0.42, 0.45, B);
  for (const k of [-1, 1]) P.e(k * 0.2, 0.95, 0.14, 0.16, B);
  P.p([[-0.55, 0.2], [-0.62, 0.45], [-0.38, 0.42], [-0.3, 0.66], [-0.12, 0.52], [0, 0.74], [0.12, 0.52], [0.3, 0.66], [0.38, 0.42], [0.62, 0.45], [0.55, 0.2]], C, ink && paper);
  P.e(0, -0.15, 0.6, 0.5, B);
  P.eye(0.25, -0.15, 0.12); circ(g, x, y + 0.02 * r, r * 0.05, ink || D);
  P.l([[-0.1, 0.1], [0, 0.15], [0.1, 0.1]], D, 0.7);
}
function meowth(g, x, y, r, ink) {
  const P = pen(g, x, y, r, ink), C = '#f2dca8', D = '#5a4038';
  P.l([[0.3, 0.8], [0.75, 0.75], [0.85, 0.4], [0.7, 0.3]], '#a87848', 2.2);
  for (const k of [-1, 1]) { P.p([[k * 0.2, -0.55], [k * 0.65, -1.0], [k * 0.65, -0.3]], D); P.p([[k * 0.36, -0.58], [k * 0.58, -0.82], [k * 0.58, -0.45]], '#e0a080'); }
  P.e(0, 0.6, 0.34, 0.42, C); for (const k of [-1, 1]) P.e(k * 0.22, 1.0, 0.18, 0.12, '#a87848');
  P.e(0, -0.2, 0.72, 0.52, C); P.e(0, -0.55, 0.12, 0.17, '#f0b830');
  for (const k of [-1, 1]) { P.l([[k * 0.6, -0.15], [k * 1.05, -0.28]], D, 0.6); P.l([[k * 0.6, -0.05], [k * 1.05, 0.02]], D, 0.6); }
  P.eye(0.28, -0.22, 0.12); P.l([[-0.2, 0.05], [0, 0.14], [0.2, 0.05]], D, 0.8);
}
function clefairy(g, x, y, r, ink) {
  const P = pen(g, x, y, r, ink), C = '#f6b0c0';
  for (const k of [-1, 1]) { P.p([[k * 0.6, 0], [k * 1.1, -0.3], [k * 0.95, 0.1], [k * 1.05, 0.3], [k * 0.6, 0.4]], '#f8c8d4'); P.p([[k * 0.3, -0.5], [k * 0.7, -1.05], [k * 0.75, -0.25]], C); P.p([[k * 0.55, -0.84], [k * 0.7, -1.05], [k * 0.72, -0.75]], '#7a5048', ink); }
  P.e(0, 0.1, 0.82, 0.78, C); P.e(0.05, -0.62, 0.22, 0.18, C);
  for (const k of [-1, 1]) { P.e(k * 0.4, 0.85, 0.22, 0.14, C); if (!ink) ell(g, x + k * 0.5 * r, y + 0.2 * r, r * 0.14, r * 0.09, '#f0809a'); }
  P.eye(0.3, 0.0, 0.1); P.l([[-0.1, 0.28], [0, 0.34], [0.1, 0.28]], '#8a4050', 0.8);
}
function pika(g, x, y, r, ink) {
  const P = pen(g, x, y, r, ink), C = '#f6c83a';
  P.p([[0.3, 0.7], [0.7, 0.5], [0.6, 0.3], [1.05, -0.2], [1.2, 0.15], [0.85, 0.4], [0.95, 0.6], [0.4, 0.85]], C);
  for (const k of [-1, 1]) { P.p([[k * 0.25, -0.55], [k * 0.7, -1.3], [k * 0.58, -0.4]], C); P.p([[k * 0.56, -1.07], [k * 0.7, -1.3], [k * 0.66, -1.02]], '#3a3038', ink); }
  P.e(0, 0.6, 0.42, 0.42, C); P.e(0, -0.15, 0.62, 0.52, C);
  for (const k of [-1, 1]) P.e(k * 0.42, 0.05, 0.13, 0.12, '#e8503e');
  P.eye(0.25, -0.2, 0.1);
}
function bulb(g, x, y, r, ink) {
  const P = pen(g, x, y, r, ink);
  P.e(0, -0.45, 0.55, 0.55, '#4f9a50'); P.l([[0, -1], [0, -0.2]], '#3a7a40');
  for (const k of [-1, 1]) { P.e(k * 0.4, 0.8, 0.2, 0.22, '#6ac0a8'); P.p([[k * 0.35, -0.1], [k * 0.7, -0.45], [k * 0.72, 0.15]], '#6ac0a8'); }
  P.e(0, 0.3, 0.8, 0.55, '#6ac0a8'); P.eye(0.38, 0.25, 0.12); P.l([[-0.3, 0.55], [0, 0.62], [0.3, 0.55]], '#2f6a60', 0.8);
}
const MONS = [eevee, meowth, clefairy, pika, bulb];

// ---------- people ----------
function bust(g, x, y, r, o) {
  const skin = o.skin || '#f2c8a4', shade = 'rgba(150,80,60,.18)';
  if (o.long) ell(g, x, y + r * 0.5, r * 1.15, r * 1.5, o.hair);
  if (o.bun) circ(g, x, y - r * 1.05, r * 0.5, o.hair);
  // shoulders
  g.fillStyle = o.coat; g.beginPath(); g.moveTo(x - r * 2.1, y + r * 4); g.bezierCurveTo(x - r * 2.1, y + r * 1.6, x - r * 1.2, y + r * 1.35, x, y + r * 1.35); g.bezierCurveTo(x + r * 1.2, y + r * 1.35, x + r * 2.1, y + r * 1.6, x + r * 2.1, y + r * 4); g.fill();
  rect(g, x - r * 0.3, y + r * 0.7, r * 0.6, r * 0.8, skin); rect(g, x - r * 0.3, y + r * 0.8, r * 0.6, r * 0.3, shade);
  poly(g, [[x - r * 0.55, y + r * 1.35], [x + r * 0.55, y + r * 1.35], [x, y + r * 2.5]], o.shirt || '#fbf2e0');
  if (o.tie) { poly(g, [[x - r * 0.35, y + r * 1.4], [x, y + r * 1.55], [x - r * 0.35, y + r * 1.72]], o.tie); poly(g, [[x + r * 0.35, y + r * 1.4], [x, y + r * 1.55], [x + r * 0.35, y + r * 1.72]], o.tie); }
  if (o.pearls) for (let i = 0; i <= 8; i++) { const a = 0.3 + (i / 8) * 2.5; circ(g, x + Math.cos(a) * r * 0.5, y + r * 1.35 + Math.sin(a) * r * 0.45, r * 0.07, '#fffaf0'); }
  if (o.medal) { rect(g, x + r * 0.7, y + r * 2.0, r * 0.22, r * 0.3, '#c83a3a'); star(g, x + r * 0.81, y + r * 2.45, r * 0.22, '#f0c050'); }
  for (const k of [-1, 1]) circ(g, x + k * r * 0.88, y + r * 0.1, r * 0.16, skin);
  ell(g, x, y, r * 0.88, r * 1.05, skin);
  ell(g, x + r * 0.45, y + r * 0.15, r * 0.35, r * 0.8, 'rgba(150,80,60,.12)');
  if (o.beard) { g.fillStyle = o.hair; g.beginPath(); g.arc(x, y + r * 0.15, r * 0.92, 0.1, 3.04); g.quadraticCurveTo(x, y + r * 0.6, x + r * 0.92, y + r * 0.25); g.fill(); ell(g, x, y + r * 0.95, r * 0.5, r * 0.4, o.hair); }
  // hair
  g.fillStyle = o.hair; g.beginPath(); g.ellipse(x, y - r * 0.2, r * 0.98, r * 0.98, 0, Math.PI * 0.95, Math.PI * 2.05);
  g.quadraticCurveTo(x + r * 0.6, y - r * 0.75, x + r * 0.1, y - r * 0.62); g.quadraticCurveTo(x - r * 0.5, y - r * 0.4, x - r * 0.97, y - r * 0.05); g.fill();
  ell(g, x - r * 0.3, y - r * 0.85, r * 0.35, r * 0.1, 'rgba(255,255,255,.2)', -0.3);
  for (const k of [-1, 1]) {
    ell(g, x + k * r * 0.34, y + r * 0.05, r * 0.09, r * 0.12, '#3a2a28'); circ(g, x + k * r * 0.34 - r * 0.03, y, r * 0.035, '#fff');
    line(g, [[x + k * r * 0.2, y - r * 0.2], [x + k * r * 0.5, y - r * 0.22]], o.hair === '#e8e4dc' ? '#a8a098' : o.hair, r * 0.07);
    circ(g, x + k * r * 0.52, y + r * 0.35, r * 0.15, 'rgba(240,110,100,.28)');
    if (o.specs) ring(g, x + k * r * 0.34, y + r * 0.06, r * 0.22, '#c8a050', r * 0.05);
  }
  if (o.specs) line(g, [[x - r * 0.12, y + r * 0.04], [x + r * 0.12, y + r * 0.04]], '#c8a050', r * 0.05);
  g.strokeStyle = '#a04a40'; g.lineWidth = r * 0.07; g.beginPath(); g.arc(x, y + r * 0.38, r * 0.24, 0.35, 2.8); g.stroke();
  if (o.stache) for (const k of [-1, 1]) ell(g, x + k * r * 0.24, y + r * 0.45, r * 0.3, r * 0.12, o.hair, k * 0.25);
  if (o.hat) { rect(g, x - r * 0.7, y - r * 2.0, r * 1.4, r * 1.2, o.hat); rect(g, x - r * 0.7, y - r * 1.15, r * 1.4, r * 0.22, '#a83a3a'); ell(g, x, y - r * 0.82, r * 1.15, r * 0.16, o.hat); }
  if (o.bonnet) { ell(g, x, y - r * 0.8, r * 1.5, r * 0.35, o.bonnet, -0.08); ell(g, x, y - r * 1.05, r * 0.85, r * 0.45, o.bonnet); for (let i = 0; i < 4; i++) circ(g, x + r * (0.3 + i * 0.22), y - r * (1.0 - i * 0.04), r * 0.16, ['#f07080', '#ffd060', '#fff', '#f0a0c0'][i]); }
}

const SITTERS = [
  { bg: ['#5a3a30', '#2e1e1c'], hair: '#e8e4dc', coat: '#7a4a8a', bun: 1, specs: 1, pearls: 1, mon: 0 },
  { bg: ['#34504a', '#1a2a2a'], hair: '#8a8078', coat: '#2e3a5a', stache: 1, hat: '#2a2630', tie: '#b83a3a', medal: 1 },
  { bg: ['#6a4a3a', '#3a2420'], hair: '#a85a30', coat: '#3f7a6a', long: 1, bonnet: '#e8d0a0', pearls: 1 },
  { bg: ['#3a4460', '#1e2236'], hair: '#e8e4dc', coat: '#6a3a34', beard: 1, specs: 1, tie: '#d8a040', mon: 1 },
  { bg: ['#5a5040', '#2e2a22'], hair: '#4a3028', coat: '#a8483c', long: 1, pearls: 1, mon: 2 },
  { bg: ['#40483a', '#22281e'], hair: '#6a4a30', coat: '#5a6a48', stache: 1, medal: 1, tie: '#2e3a5a' },
];

export const PAINT = {
  portrait: (i) => (g, w, h, R) => {
    const o = SITTERS[i % SITTERS.length];
    grad(g, w, h, o.bg[0], o.bg[1]); halo(g, w * 0.45, h * 0.4, w * 0.6, 'rgba(255,220,170,.25)');
    // a drape in the corner
    g.fillStyle = 'rgba(150,40,50,.55)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.4, 0); g.quadraticCurveTo(w * 0.1, h * 0.3, w * 0.16, h); g.lineTo(0, h); g.fill();
    const r = Math.min(w, h) * 0.2, y = o.hat ? h * 0.48 : h * 0.42;
    bust(g, w * (o.mon !== undefined ? 0.44 : 0.5), y, r, o);
    if (o.mon !== undefined) MONS[o.mon](g, w * 0.74, h * 0.8, r * 0.75);
    dabs(g, w, h, R); vign(g, w, h);
  },
  family: (g, w, h, R) => {
    grad(g, w, h, '#6a5a44', '#3a2c24'); halo(g, w / 2, h * 0.4, w * 0.5, 'rgba(255,225,170,.3)');
    rect(g, w * 0.36, h * 0.06, w * 0.28, h * 0.4, '#8ab0a0'); rect(g, w * 0.495, h * 0.06, w * 0.01, h * 0.4, '#5a4030'); rect(g, w * 0.36, h * 0.25, w * 0.28, h * 0.015, '#5a4030');
    const r = h * 0.12;
    bust(g, w * 0.3, h * 0.4, r, { ...SITTERS[1], hat: 0 }); bust(g, w * 0.68, h * 0.44, r * 0.95, { ...SITTERS[0], hair: '#7a4a30' });
    bust(g, w * 0.5, h * 0.66, r * 0.75, { hair: '#a85a30', coat: '#e0a848', long: 1 });
    meowth(g, w * 0.14, h * 0.82, r * 0.8); clefairy(g, w * 0.86, h * 0.84, r * 0.7);
    dabs(g, w, h, R, 140); vign(g, w, h, 0.55);
  },
  manor: (g, w, h, R) => {
    grad(g, w, h, '#5a9ad8', '#f4e8c8');
    for (let i = 0; i < 5; i++) ell(g, R() * w, h * (0.12 + R() * 0.2), w * 0.1, h * 0.03, 'rgba(255,255,255,.7)');
    ell(g, w * 0.5, h * 1.15, w * 0.9, h * 0.5, '#7aa850');
    const x = w * 0.5, y = h * 0.7, s = h * 0.16;
    rect(g, x - s * 2, y - s * 1.6, s * 4, s * 1.6, '#f0dcc0'); poly(g, [[x - s * 2.3, y - s * 1.6], [x - s * 1.7, y - s * 2.5], [x + s * 1.7, y - s * 2.5], [x + s * 2.3, y - s * 1.6]], '#5a7a9a');
    rect(g, x - s * 0.6, y - s * 2.2, s * 1.2, s * 2.2, '#f8e8cc'); poly(g, [[x - s * 0.8, y - s * 2.2], [x, y - s * 3], [x + s * 0.8, y - s * 2.2]], '#4a6a8a');
    for (let i = -3; i <= 3; i++) for (let j = 0; j < 2; j++) if (i || j) rect(g, x + i * s * 0.55 - s * 0.13, y - s * 0.6 - j * s * 0.75, s * 0.26, s * 0.4, '#6a8aa8');
    rect(g, x - s * 0.2, y - s * 0.7, s * 0.4, s * 0.7, '#4a6a58');
    poly(g, [[x - s * 0.3, y], [x + s * 0.3, y], [x + s * 1.2, h], [x - s * 1.2, h]], '#e8d4a8');
    for (const [tx, ty, tr] of [[0.12, 0.5, 0.16], [0.86, 0.48, 0.18], [0.24, 0.6, 0.1]]) {
      rect(g, w * tx - 4, h * ty, 8, h * 0.25, '#6a4a38');
      for (let i = 0; i < 9; i++) circ(g, w * tx + (R() - 0.5) * h * tr * 1.4, h * ty + (R() - 0.5) * h * tr, h * tr * 0.55, ['#3c7a4c', '#5fa04a', '#8cbc58'][i % 3]);
    }
    for (let i = 0; i < 60; i++) circ(g, R() * w, h * (0.78 + R() * 0.22), 3, ['#fff', '#ffd84a', '#ff8aa0', '#c8a0ff'][i % 4]);
    dabs(g, w, h, R); vign(g, w, h, 0.3);
  },
  tea: (g, w, h, R) => {
    grad(g, w, h, '#4a5a48', '#2a3028'); rect(g, -6, h * 0.68, w + 12, h, '#8a5a3a'); rect(g, -6, h * 0.68, w + 12, h * 0.04, '#b07a50');
    const x = w * 0.42, y = h * 0.58, r = h * 0.18;
    g.strokeStyle = '#f4ecdc'; g.lineWidth = r * 0.18; g.beginPath(); g.arc(x - r * 0.95, y, r * 0.4, 1.4, 4.9); g.stroke();
    line(g, [[x + r * 0.7, y + r * 0.2], [x + r * 1.3, y - r * 0.1], [x + r * 1.5, y - r * 0.6]], '#f4ecdc', r * 0.25);
    ell(g, x, y, r * 1.1, r * 0.85, '#f4ecdc'); rect(g, x - r * 1.05, y - r * 0.1, r * 2.1, r * 0.2, '#4a78b8');
    ell(g, x, y - r * 0.75, r * 0.55, r * 0.2, '#e8dcc8'); circ(g, x, y - r, r * 0.14, '#d8a848');
    const cx = w * 0.78, cy = h * 0.72; ell(g, cx, cy + r * 0.4, r * 0.7, r * 0.15, '#f4ecdc'); g.fillStyle = '#f4ecdc'; g.beginPath(); g.arc(cx, cy - r * 0.1, r * 0.5, 0, Math.PI); g.fill(); ell(g, cx, cy - r * 0.1, r * 0.5, r * 0.12, '#a86a30');
    for (let i = 0; i < 3; i++) circ(g, w * (0.12 + i * 0.07), h * (0.74 + (i % 2) * 0.05), r * 0.3, ['#f0c040', '#e86a40', '#9ac850'][i]);
    dabs(g, w, h, R); vign(g, w, h, 0.45);
  },
  diploma: (g, w, h, R) => {
    grad(g, w, h, '#fdf6e0', '#f0e0b8');
    g.strokeStyle = '#b8862e'; g.lineWidth = h * 0.025; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9); g.lineWidth = h * 0.008; g.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82);
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) star(g, h * 0.09 + x * (w - h * 0.18), h * 0.09 + y * h * 0.82, h * 0.05, '#b8862e', 4, 0.4);
    text(g, 'Diploma', w / 2, h * 0.24, h * 0.17, '#5a2e20', SERIF, 'italic bold');
    rect(g, w * 0.25, h * 0.35, w * 0.5, h * 0.012, '#b8862e');
    text(g, 'Awarded for completing', w / 2, h * 0.44, h * 0.065, '#6a5040', SERIF, 'italic');
    text(g, 'the Pokédex', w / 2, h * 0.53, h * 0.09, '#5a2e20');
    scribble(g, w * 0.2, h * 0.62, w * 0.6, 2, h * 0.06, 'rgba(110,90,70,.5)', R);
    line(g, Array.from({ length: 14 }, (_, i) => [w * (0.16 + i * 0.018), h * (0.8 + Math.sin(i * 1.7) * 0.03)]), '#3a3a6a', h * 0.012);
    const sx = w * 0.78, sy = h * 0.76, r = h * 0.1;
    for (const k of [-1, 1]) poly(g, [[sx, sy], [sx + k * r * 0.9, sy + r * 1.7], [sx + k * r * 0.5, sy + r * 1.4], [sx + k * r * 0.2, sy + r * 1.8]], '#c83a3a');
    star(g, sx, sy, r * 1.15, '#d89a28', 12, 0.82); circ(g, sx, sy, r * 0.75, '#f0c050'); star(g, sx, sy, r * 0.5, '#b87a20');
    vign(g, w, h, 0.18);
  },
  sketch: (i) => (g, w, h, R) => {
    const paper = ['#fdfaf0', '#f6f0dc', '#eef4f8', '#fff4e8'][i % 4], ink = i % 3 === 2 ? '#3a5a9a' : '#4a4650';
    bg(g, w, h, paper);
    if (i % 3 === 2) { for (let x = 0; x < w; x += 16) rect(g, x, 0, 1, h, 'rgba(80,120,200,.15)'); for (let y = 0; y < h; y += 16) rect(g, 0, y, w, 1, 'rgba(80,120,200,.15)'); }
    const M = MONS[i % MONS.length], r = Math.min(w, h) * 0.27;
    if (i % 2) { g.globalAlpha = 0.55; M(g, w * 0.5, h * 0.5, r); g.globalAlpha = 1; }
    g.globalAlpha = 0.25; M(g, w * 0.5 + 2, h * 0.5 + 1.5, r * 1.03, ink, paper); g.globalAlpha = 0.9;
    M(g, w * 0.5, h * 0.5, r, ink, paper); g.globalAlpha = 1;
    line(g, [[w * 0.25, h * 0.5 + r * 1.15], [w * 0.75, h * 0.5 + r * 1.15]], 'rgba(70,70,80,.3)', 2);
    scribble(g, w * 0.08, h * 0.88, w * 0.4, 2, h * 0.05, 'rgba(70,70,80,.5)', R);
    line(g, [[w * 0.88, h * 0.2], [w * 0.75, h * 0.3], [w * 0.8, h * 0.3]], '#d05040', 2.5); scribble(g, w * 0.7, h * 0.1, w * 0.24, 2, h * 0.04, '#d05040', R);
  },
  sheet: (g, w, h, R) => {
    bg(g, w, h, '#c89a68'); for (let i = 0; i < 500; i++) rect(g, R() * w, R() * h, 3, 3, 'rgba(90,50,20,.2)');
    const n = 5, m = 2;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const k = i + j * n, pw = (w / n) * 0.86, ph = (h / m) * 0.86;
      g.save(); g.translate((w / n) * (i + 0.5) + (R() - 0.5) * 8, (h / m) * (j + 0.5) + (R() - 0.5) * 6); g.rotate((R() - 0.5) * 0.16);
      rect(g, -pw / 2 + 3, -ph / 2 + 4, pw, ph, 'rgba(60,30,10,.3)');
      g.translate(-pw / 2, -ph / 2); g.beginPath(); g.rect(0, 0, pw, ph); g.clip();
      if (k === 3 || k === 6) { bg(g, pw, ph, k === 3 ? '#ffe88a' : '#ffc8d0'); scribble(g, pw * 0.12, ph * 0.25, pw * 0.76, 6, ph * 0.11, '#807080', R); }
      else PAINT.sketch(k + (k > 4 ? 1 : 0))(g, pw, ph, R);
      circ(g, pw / 2, 7, 5, ['#e04040', '#3a78d8', '#40a060'][k % 3]); g.restore();
    }
  },
  board: (g, w, h, R) => {
    bg(g, w, h, '#f8faf8'); for (let i = 0; i < 12; i++) ell(g, R() * w, R() * h, w * 0.1, h * 0.05, 'rgba(120,130,160,.06)');
    text(g, 'Evolution!', w * 0.25, h * 0.12, h * 0.1, '#d04040', HAND);
    eevee(g, w * 0.12, h * 0.55, h * 0.12, '#7a4a30', '#f8faf8');
    [['#3a78d8', 0.34], ['#d8a020', 0.56], ['#e05030', 0.8]].forEach(([c, y]) => {
      line(g, [[w * 0.22, h * 0.55], [w * 0.33, h * y]], '#444', 3); poly(g, [[w * 0.345, h * y], [w * 0.325, h * y - 7], [w * 0.325, h * y + 7]], '#444');
      eevee(g, w * 0.41, h * y + 4, h * 0.075, c, '#f8faf8');
    });
    rect(g, w * 0.52, h * 0.08, 3, h * 0.84, '#c8ccd4');
    text(g, 'To do', w * 0.64, h * 0.12, h * 0.09, '#3a68c8', HAND);
    for (let i = 0; i < 5; i++) {
      const y = h * (0.27 + i * 0.13); g.strokeStyle = '#444'; g.lineWidth = 3; g.strokeRect(w * 0.57, y - 9, 18, 18);
      if (i < 3) line(g, [[w * 0.57 + 3, y], [w * 0.57 + 8, y + 6], [w * 0.57 + 20, y - 12]], '#30a050', 4);
      scribble(g, w * 0.64, y - 3, w * 0.3, 1, 18, '#6a6a80', R);
    }
  },
  pixel: (i) => (g, w, h) => {
    const pals = [['#0f380f', '#306230', '#8bac0f', '#9bbc0f'], ['#2a2440', '#c84a5a', '#f0a850', '#f8f0d0'], ['#1a2a50', '#3a78c8', '#80c8e8', '#f0f8ff']];
    const [a, b, c, d] = pals[i % 3], s = Math.floor(w / 32);
    bg(g, w, h, d);
    const px = (x, y, col) => rect(g, x * s, y * s, s, s, col);
    const rows = Math.floor(h / s);
    for (let y = 0; y < rows; y++) for (let x = 0; x < 32; x++) if ((x + y) % 4 === 0) rect(g, x * s, y * s, s, s, 'rgba(0,0,0,.04)');
    // a 16x16 creature sprite, mirrored
    const S = ['....#.....', '...##.....', '...#o#....', '...#oo#...', '...#ooo###', '...#oooooo', '..#ooooooo', '..#oo##ooo', '..#oo#wooo', '..#oo##ooo', '..#oooooo#', '...#oooooo', '....##oooo', '...#wwwwww', '..#owwwwww', '..#oo#wwww'];
    const k = Math.max(1, Math.floor((rows - 6) / 16)), ox = 16 - 10 * k;
    S.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') return; const col = ch === '#' ? a : ch === 'o' ? b : ch === 'w' ? d : c;
      for (const xx of [x, 19 - x]) rect(g, (ox + xx * k) * s, (1 + y * k) * s, s * k, s * k, col);
    }));
    for (let j = 0; j < 4; j++) rect(g, s, (1 + j * 3) * s, s * 2, s * 2, pals[i % 3][j]);
    rect(g, s, (rows - 4) * s, 30 * s, 3 * s, a); rect(g, s * 1.5, (rows - 3.5) * s, 29 * s, 2 * s, d);
    for (let j = 0; j < 12; j++) if (j % 5 !== 4) px(3 + j, rows - 3, a);
  },
  game: (g, w, h) => {
    const s = w / 40, px = (x, y, ww, hh, c) => rect(g, x * s, y * s, ww * s + 0.5, hh * s + 0.5, c);
    bg(g, w, h, '#78c8f8');
    px(0, 14, 40, 16, '#68b848'); px(4, 3, 6, 2, '#fff'); px(5, 2, 3, 1, '#fff'); px(26, 5, 7, 2, '#fff'); px(28, 4, 3, 1, '#fff');
    for (let i = 0; i < 8; i++) px(i * 5, 12 - (i % 3), 5, 3 + (i % 3), '#88a8d8');
    px(0, 14, 40, 1, '#48a040'); px(17, 15, 6, 15, '#e8d0a0');
    px(5, 10, 9, 7, '#f8e8c8'); px(4, 8, 11, 3, '#d84838'); px(6, 7, 7, 1, '#d84838'); px(8, 13, 3, 4, '#7a4a30'); px(6, 12, 1, 2, '#58a8e8'); px(12, 12, 1, 2, '#58a8e8');
    for (const x of [27, 33]) { px(x + 1, 14, 2, 3, '#7a4a30'); px(x, 10, 4, 4, '#3a8a48'); px(x + 1, 9, 2, 1, '#3a8a48'); px(x + 1, 11, 1, 1, '#68c060'); }
    px(19, 16, 3, 1, '#e03030'); px(19, 17, 3, 1, '#f8c8a0'); px(19, 18, 3, 2, '#3868c8'); px(19, 20, 1, 1, '#333'); px(21, 20, 1, 1, '#333');
    px(25, 20, 3, 2, '#f8c830'); px(25, 19, 1, 1, '#333'); px(27, 19, 1, 1, '#333');
    for (let i = 0; i < 14; i++) px((i * 7) % 40, 22 + (i % 5), 1, 1, i % 2 ? '#fff' : '#f88');
  },
  music: (g, w, h, R) => {
    bg(g, w, h, '#fbf4e2'); rect(g, w / 2 - 1, 0, 3, h, 'rgba(80,60,50,.25)');
    for (const side of [0, 0.5]) for (let s = 0; s < 4; s++) {
      const x0 = w * (side + 0.05), y0 = h * (0.14 + s * 0.22), gap = h * 0.025;
      for (let l = 0; l < 5; l++) rect(g, x0, y0 + l * gap, w * 0.4, 1.5, '#6a6070');
      for (let n = 0; n < 7; n++) { const x = x0 + w * (0.04 + n * 0.052), y = y0 + Math.floor(R() * 8) * gap * 0.5; ell(g, x, y, gap * 0.7, gap * 0.5, '#2e2a36', -0.3); rect(g, x + gap * 0.5, y - gap * 3, 1.5, gap * 3, '#2e2a36'); }
    }
  },
  lace: (g, w) => {
    const c = w / 2; bg(g, w, w, '#fbf6ea');
    ring(g, c, c, c * 0.9, '#e0d4bc', c * 0.03); ring(g, c, c, c * 0.62, '#e6dcc8', c * 0.02);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; circ(g, c + Math.cos(a) * c * 0.78, c + Math.sin(a) * c * 0.78, c * 0.05, '#e2d6c0'); ell(g, c + Math.cos(a) * c * 0.45, c + Math.sin(a) * c * 0.45, c * 0.1, c * 0.03, '#ece2d0', a); }
  },
  pawRug: (g, w, h, R) => {
    const c = w / 2; bg(g, w, h, '#e8b878');
    circ(g, c, c, c * 0.94, '#fbf0d8'); circ(g, c, c, c * 0.86, '#5a9a80'); circ(g, c, c, c * 0.8, '#78b494');
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; circ(g, c + Math.cos(a) * c * 0.9, c + Math.sin(a) * c * 0.9, c * 0.022, '#e89a80'); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; ell(g, c + Math.cos(a) * c * 0.66, c + Math.sin(a) * c * 0.66, c * 0.08, c * 0.035, '#4a8a70', a + 0.6); }
    const col = '#fbf0d8'; ell(g, c, c + c * 0.12, c * 0.24, c * 0.19, col);
    [[-0.27, -0.08], [-0.1, -0.24], [0.1, -0.24], [0.27, -0.08]].forEach(([x, y]) => ell(g, c + x * c, c + y * c, c * 0.085, c * 0.11, col, x * 1.5));
    dabs(g, w, h, R, 80);
  },
  quilt: (a, b, c) => (g, w, h, R) => {
    bg(g, w, h, a); const n = 6, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j * s < h; j++) {
      const x = i * s, y = j * s; rect(g, x, y, s, s, (i + j) % 2 ? b : a);
      if ((i + j) % 2) { for (let k = 0; k < 5; k++) circ(g, x + s / 2 + Math.cos(k * 1.256) * s * 0.16, y + s / 2 + Math.sin(k * 1.256) * s * 0.16, s * 0.12, '#fff6e8'); circ(g, x + s / 2, y + s / 2, s * 0.1, c); }
      else poly(g, [[x + s / 2, y + s * 0.2], [x + s * 0.8, y + s / 2], [x + s / 2, y + s * 0.8], [x + s * 0.2, y + s / 2]], c);
      g.strokeStyle = 'rgba(90,60,50,.25)'; g.setLineDash([4, 4]); g.lineWidth = 1.5; g.strokeRect(x + 2, y + 2, s - 4, s - 4); g.setLineDash([]);
    }
    dabs(g, w, h, R, 40);
  },
  studioSign: (g, w, h) => {
    bg(g, w, h, '#3a3450'); g.strokeStyle = '#f0c050'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    text(g, 'GAME STUDIO', w / 2, h * 0.54, h * 0.5, '#fbe8b0');
  },
};
