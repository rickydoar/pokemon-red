import { ART } from '../../../../hd/rooms/cozy/art.js';

// Painted pictures for the mansion: portraits, views through broken windows, notes and lab charts.

const FONT = '"Georgia", "DejaVu Serif", serif', SANS = '"Trebuchet MS", "DejaVu Sans", Arial, sans-serif';
const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const bg = (g, w, h, c) => rect(g, -6, -6, w + 12, h + 12, c);
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const line = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const curve = (g, p, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); g.bezierCurveTo(...p.slice(2)); g.stroke(); };
const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
const grad = (g, w, h, stops) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); g.fillStyle = gr; g.fillRect(-6, -6, w + 12, h + 12); };
const halo = (g, x, y, r, c, c2 = 'rgba(0,0,0,0)') => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
const text = (g, s, x, y, size, c, font = FONT, align = 'center') => { g.font = `bold ${size}px ${font}`; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, size * 14); };
const scribble = (g, x, y, w, rows, gap, c, R) => { for (let i = 0; i < rows; i++) { let cx = x; const end = x + w * (0.55 + R() * 0.45); while (cx < end) { const l = Math.min(end - cx, gap * (0.8 + R() * 2.4)); rect(g, cx, y + i * gap, l, Math.max(1.5, gap * 0.3), c); cx += l + gap * 0.5; } } };

/** Varnish, craquelure and a burnt corner. */
function age(g, w, h, R, burn = 0.6) {
  rect(g, 0, 0, w, h, 'rgba(120,80,30,.18)');
  const gr = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.7);
  gr.addColorStop(0, 'rgba(30,15,10,0)'); gr.addColorStop(1, 'rgba(30,15,10,.7)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { let x = R() * w, y = R() * h; const p = [[x, y]]; for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 30; y += (R() - 0.5) * 30; p.push([x, y]); } line(g, p, 'rgba(40,20,10,.18)', 1); }
  if (burn > 0) {
    const cx = R() < 0.5 ? 0 : w, cy = R() < 0.6 ? h : 0, r = Math.min(w, h) * (0.35 + burn * 0.5);
    halo(g, cx, cy, r * 1.5, 'rgba(40,20,10,.9)', 'rgba(60,30,10,0)');
    const pts = [[cx, cy]];
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2, q = r * (0.7 + R() * 0.4); pts.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
    poly(g, pts, '#1c1414'); line(g, pts.slice(1), '#6a3a20', 3);
  }
}

// ---- creature silhouettes, drawn in a unit box around (x, y) ----
function mew(g, x, y, s, c, eye) {
  g.save(); g.translate(x, y); g.scale(s, s);
  curve(g, [0.05, 0.45, 0.3, 1.1, 1.1, 0.8, 0.95, 0.1], c, 0.07); ell(g, 0.95, 0.02, 0.09, 0.16, c, 0.2);
  ell(g, 0, 0.3, 0.24, 0.32, c); ell(g, -0.2, 0.55, 0.14, 0.2, c, 0.4); ell(g, 0.2, 0.55, 0.14, 0.2, c, -0.4);
  ell(g, -0.3, 0.78, 0.1, 0.16, c, 0.5); ell(g, 0.3, 0.78, 0.1, 0.16, c, -0.5);
  ell(g, -0.28, 0.2, 0.16, 0.07, c, 0.5); ell(g, 0.28, 0.15, 0.16, 0.07, c, -0.6);
  ell(g, 0, -0.2, 0.4, 0.33, c);
  poly(g, [[-0.36, -0.3], [-0.42, -0.68], [-0.1, -0.48]], c); poly(g, [[0.36, -0.3], [0.42, -0.68], [0.1, -0.48]], c);
  if (eye) for (const k of [-1, 1]) { ell(g, k * 0.17, -0.18, 0.08, 0.12, eye, k * 0.2); circ(g, k * 0.17 - 0.02, -0.22, 0.03, '#fff'); }
  g.restore();
}
function mewtwo(g, x, y, s, c, eye) {
  g.save(); g.translate(x, y); g.scale(s, s);
  curve(g, [0.05, 0.3, 0.5, 0.9, 1.0, 0.6, 0.85, 0.0], c, 0.2); circ(g, 0.85, 0.0, 0.11, c);
  for (const k of [-1, 1]) {
    ell(g, k * 0.2, 0.42, 0.15, 0.26, c, -k * 0.25); line(g, [[k * 0.25, 0.6], [k * 0.28, 1.0], [k * 0.36, 1.05]], c, 0.11);
    circ(g, k * 0.27, -0.28, 0.1, c); line(g, [[k * 0.28, -0.26], [k * 0.48, 0.02], [k * 0.62, 0.12]], c, 0.08); circ(g, k * 0.66, 0.14, 0.09, c);
    line(g, [[k * 0.1, -0.78], [k * 0.16, -0.95]], c, 0.09);
  }
  ell(g, 0, 0.22, 0.2, 0.2, c); ell(g, 0, 0.0, 0.11, 0.2, c); ell(g, 0, -0.24, 0.24, 0.16, c);
  rect(g, -0.06, -0.55, 0.12, 0.25, c); ell(g, 0, -0.66, 0.18, 0.19, c); ell(g, 0, -0.56, 0.1, 0.1, c);
  if (eye) for (const k of [-1, 1]) ell(g, k * 0.08, -0.67, 0.05, 0.025, eye, -k * 0.4);
  g.restore();
}
function beast(g, kind, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const eyes = (dx, dy, c = '#2a1c20') => { for (const k of [-1, 1]) { ell(g, k * dx, dy, 0.07, 0.09, c); circ(g, k * dx - 0.02, dy - 0.03, 0.025, '#fff'); } };
  if (kind === 0) { // ninetales
    for (let i = -4; i <= 4; i++) ell(g, Math.sin(i * 0.3) * 0.6, 0.5 - Math.cos(i * 0.3) * 0.55, 0.13, 0.5, i % 2 ? '#e8c070' : '#f4dc98', i * 0.3);
    ell(g, 0, 0.45, 0.3, 0.45, '#f6e2a8'); ell(g, 0, -0.1, 0.3, 0.26, '#f8e8b8');
    for (const k of [-1, 1]) poly(g, [[k * 0.1, -0.28], [k * 0.32, -0.65], [k * 0.3, -0.15]], '#f0d490');
    ell(g, 0, -0.38, 0.14, 0.16, '#fff0c8'); eyes(0.13, -0.1, '#c02a30'); circ(g, 0, 0.05, 0.04, '#3a2a2a');
  } else if (kind === 1) { // arcanine
    for (let i = 0; i < 12; i++) { const a = i * 0.524; circ(g, Math.cos(a) * 0.45, 0.25 + Math.sin(a) * 0.4, 0.25, '#f0dcb0'); }
    ell(g, 0, 0.7, 0.45, 0.4, '#e07a30'); for (const k of [-1, 1]) poly(g, [[k * 0.2, -0.3], [k * 0.42, -0.7], [k * 0.42, -0.15]], '#e07a30');
    ell(g, 0, -0.1, 0.4, 0.36, '#e8843a'); ell(g, 0, -0.42, 0.25, 0.2, '#f0dcb0'); ell(g, 0, 0.08, 0.2, 0.15, '#f0dcb0');
    eyes(0.17, -0.14); ell(g, 0, 0.0, 0.08, 0.06, '#2a1c20');
    for (const k of [-1, 1]) line(g, [[k * 0.3, 0.55], [k * 0.42, 0.65]], '#2a1c20', 0.06);
  } else if (kind === 2) { // rapidash
    for (let i = 0; i < 9; i++) ell(g, 0.1 + Math.sin(i) * 0.3, -0.5 + i * 0.14, 0.3, 0.2, i % 2 ? '#ff8a30' : '#ffc040', i);
    ell(g, 0, 0.5, 0.3, 0.6, '#f4ecd8'); ell(g, -0.1, -0.1, 0.24, 0.42, '#f8f0dc', -0.5);
    poly(g, [[-0.05, -0.4], [0.1, -1.0], [0.15, -0.38]], '#fff8e8'); ell(g, -0.08, -0.15, 0.06, 0.07, '#c02a30');
  } else if (kind === 3) { // charizard
    for (const k of [-1, 1]) { poly(g, [[k * 0.2, 0.2], [k * 1.0, -0.6], [k * 0.95, 0.3], [k * 0.6, 0.2], [k * 0.5, 0.5]], '#3a7a8a'); line(g, [[k * 0.2, 0.2], [k * 1.0, -0.6]], '#e8783a', 0.08); poly(g, [[k * 0.1, -0.45], [k * 0.3, -0.8], [k * 0.22, -0.35]], '#e8783a'); }
    ell(g, 0, 0.5, 0.4, 0.5, '#e8783a'); ell(g, 0, 0.6, 0.25, 0.38, '#f4dc98'); rect(g, -0.13, -0.2, 0.26, 0.4, '#e8783a'); ell(g, 0, -0.3, 0.27, 0.25, '#e8783a'); ell(g, 0, -0.18, 0.2, 0.14, '#ee8a4a');
    eyes(0.13, -0.36, '#2a4a7a');
  } else if (kind === 4) { // kangaskhan
    ell(g, 0, 0.45, 0.6, 0.6, '#9a7a68'); ell(g, 0, 0.55, 0.4, 0.42, '#e8d0a0'); circ(g, 0, 0.45, 0.17, '#a898c8');
    for (const k of [-1, 1]) ell(g, k * 0.35, -0.45, 0.12, 0.22, '#9a7a68', k * 0.5);
    ell(g, 0, -0.25, 0.4, 0.33, '#9a7a68'); ell(g, 0, -0.45, 0.3, 0.16, '#4a4048'); eyes(0.17, -0.22, '#a02a30');
  } else mew(g, 0, 0.1, 0.75, '#f6b8d0', '#3a70c8');
  g.restore();
}

function person(g, x, y, s, o) {
  g.save(); g.translate(x, y); g.scale(s, s);
  const { skin = '#e8b890', coat = '#4a3a50', hair = '#d8d0c8', shirt = '#f0e8d8', tie = '#8a2a30', style = 0 } = o;
  if (style === 2) ell(g, 0, 0.05, 0.42, 0.55, hair);
  g.fillStyle = coat; g.beginPath(); g.moveTo(-0.85, 1.6); g.quadraticCurveTo(-0.85, 0.55, -0.2, 0.45); g.lineTo(0.2, 0.45); g.quadraticCurveTo(0.85, 0.55, 0.85, 1.6); g.fill();
  rect(g, -0.11, 0.25, 0.22, 0.3, '#c89878');
  poly(g, [[-0.2, 0.45], [0.2, 0.45], [0, 1.1]], shirt);
  if (tie) poly(g, [[-0.05, 0.55], [0.05, 0.55], [0.07, 0.95], [0, 1.05], [-0.07, 0.95]], tie);
  for (const k of [-1, 1]) poly(g, [[k * 0.2, 0.45], [k * 0.36, 0.6], [k * 0.05, 1.15]], 'rgba(0,0,0,.25)');
  for (const k of [-1, 1]) ell(g, k * 0.3, 0.05, 0.06, 0.09, skin);
  ell(g, 0, 0, 0.3, 0.38, skin); ell(g, 0.12, 0.05, 0.18, 0.33, 'rgba(120,60,40,.15)');
  if (style === 0) { for (const k of [-1, 1]) ell(g, k * 0.29, -0.08, 0.08, 0.16, hair); ell(g, 0, 0.3, 0.22, 0.16, hair); ell(g, 0, 0.15, 0.17, 0.05, hair); ell(g, -0.08, -0.25, 0.1, 0.05, 'rgba(255,255,255,.3)'); }
  else if (style === 1) { g.fillStyle = hair; g.beginPath(); g.ellipse(0, -0.12, 0.34, 0.32, 0, Math.PI, 0); g.fill(); ell(g, -0.1, -0.2, 0.25, 0.1, hair, -0.2); for (const k of [-1, 1]) ell(g, k * 0.1, 0.16, 0.12, 0.04, hair, k * 0.2); }
  else if (style === 2) { g.fillStyle = hair; g.beginPath(); g.ellipse(0, -0.1, 0.35, 0.34, 0, Math.PI, 0); g.fill(); circ(g, 0, -0.48, 0.16, hair); for (let i = -3; i <= 3; i++) circ(g, i * 0.06, 0.55 + (3 - Math.abs(i)) * 0.03, 0.03, '#fff8f0'); }
  else { g.fillStyle = hair; g.beginPath(); g.ellipse(0, -0.15, 0.33, 0.28, 0, Math.PI, 0); g.fill(); rect(g, -0.5, -0.3, 1.0, 0.07, '#b89a60'); ell(g, 0, -0.36, 0.34, 0.24, '#c8aa70'); rect(g, -0.34, -0.34, 0.68, 0.06, '#6a4a30'); }
  for (const k of [-1, 1]) { ell(g, k * 0.12, -0.02, 0.035, 0.04, '#2a2028'); line(g, [[k * 0.06, -0.1], [k * 0.19, -0.12]], style === 0 ? hair : '#4a3a30', 0.03); if (o.specs) ring(g, k * 0.12, -0.02, 0.09, '#3a3030', 0.02); }
  if (style !== 0) curve(g, [-0.08, 0.2, -0.03, 0.23, 0.03, 0.23, 0.08, 0.2], '#8a4a40', 0.025);
  g.restore();
}

const PEOPLE = [
  { style: 0, coat: '#e8e4dc', shirt: '#7a8aa0', tie: '#3a4a70', specs: true, bg: ['#3a4a48', '#1e2a2c'] },
  { style: 1, coat: '#6a2a30', hair: '#e8e0d8', tie: '#d8a840', specs: true, bg: ['#6a3a28', '#2a1814'] },
  { style: 2, coat: '#3a5a7a', hair: '#6a3a28', tie: null, bg: ['#4a5a3a', '#1e2818'] },
  { style: 3, coat: '#a88a58', hair: '#4a3428', tie: '#a83a30', shirt: '#e8dcc0', bg: ['#2e5a3a', '#14281c'] },
  { style: 1, coat: '#2a2a34', hair: '#2a2028', tie: '#c02a30', shirt: '#c8c0b8', bg: ['#3a2a40', '#140e18'] },
  { style: 2, coat: '#7a4a7a', hair: '#c8c0b8', tie: null, bg: ['#5a4a30', '#241c12'] },
];

export const PAINT = {
  person: (i, burn = 0.5, pet = -1) => (g, w, h, R) => {
    const o = PEOPLE[i % PEOPLE.length]; grad(g, w, h, o.bg);
    halo(g, w * 0.4, h * 0.35, w * 0.7, 'rgba(255,220,170,.25)');
    rect(g, w * 0.05, 0, w * 0.12, h, 'rgba(0,0,0,.2)');
    person(g, w / 2, h * 0.38, w * 0.55, o);
    if (pet >= 0) beast(g, pet, w * 0.78, h * 0.78, w * 0.24);
    if (i === 4) for (let k = 0; k < 3; k++) line(g, [[w * (0.3 + k * 0.12), h * 0.2], [w * (0.45 + k * 0.12), h * 0.6]], '#1a1214', w * 0.035);
    age(g, w, h, R, burn);
  },
  beast: (i, burn = 0.5) => (g, w, h, R) => {
    const b = [['#5a6a8a', '#24283a'], ['#7a4a2a', '#2a1810'], ['#4a6a5a', '#1a2a24'], ['#8a5a3a', '#2a1a20'], ['#5a5a3a', '#22221a'], ['#2a5a4a', '#0e201c']][i % 6];
    grad(g, w, h, b); halo(g, w / 2, h * 0.45, w * 0.6, 'rgba(255,230,190,.3)');
    ell(g, w / 2, h * 0.95, w * 0.7, h * 0.18, 'rgba(0,0,0,.3)');
    beast(g, i % 6, w / 2, h * 0.5, w * 0.4);
    age(g, w, h, R, burn);
  },
  old: (paint, burn = 0.5) => (g, w, h, R) => { paint(g, w, h, R); age(g, w, h, R, burn); },
  volcano: (burn = 0.4) => (g, w, h, R) => {
    grad(g, w, h, ['#4a5a9a', '#e8907a', '#ffd090']);
    for (let i = 0; i < 8; i++) circ(g, w * (0.55 + i * 0.04), h * (0.25 - i * 0.03), h * (0.05 + i * 0.015), 'rgba(90,70,90,.6)');
    poly(g, [[w * 0.1, h * 0.72], [w * 0.48, h * 0.28], [w * 0.6, h * 0.28], [w * 0.95, h * 0.72]], '#7a5060');
    poly(g, [[w * 0.54, h * 0.28], [w * 0.6, h * 0.28], [w * 0.95, h * 0.72], [w * 0.6, h * 0.72]], '#5a3a50');
    line(g, [[w * 0.53, h * 0.29], [w * 0.5, h * 0.4], [w * 0.52, h * 0.48], [w * 0.46, h * 0.6]], '#ffa040', 4);
    rect(g, 0, h * 0.7, w, h * 0.3, '#3a6a98');
    for (let i = 0; i < 20; i++) rect(g, R() * w, h * (0.72 + R() * 0.26), 10 + R() * 30, 2, 'rgba(255,220,170,.6)');
    rect(g, w * 0.3, h * 0.6, w * 0.14, h * 0.1, '#e8d8c0'); poly(g, [[w * 0.28, h * 0.6], [w * 0.37, h * 0.52], [w * 0.46, h * 0.6]], '#8a3a3a');
    age(g, w, h, R, burn);
  },
  jungle: (burn = 0.4) => (g, w, h, R) => {
    grad(g, w, h, ['#c8e0a0', '#4a8a50', '#1e3a2a']);
    for (let i = 0; i < 40; i++) circ(g, R() * w, R() * h, h * (0.05 + R() * 0.1), ['#2e6a40', '#3e8a48', '#6aa850', '#1e4a34'][i % 4]);
    halo(g, w / 2, h * 0.45, h * 0.4, 'rgba(255,240,220,.8)');
    mew(g, w / 2, h * 0.45, h * 0.16, '#f8b8d4', '#3a70c8');
    age(g, w, h, R, burn);
  },
  /** Daylight through a broken window. */
  view: (v = 0) => (g, w, h, R) => {
    grad(g, w, h, ['#8ac0e8', '#f8e0b0', '#f0c890']);
    halo(g, w * 0.6, h * 0.45, w * 0.8, 'rgba(255,250,230,.9)', 'rgba(255,240,200,0)');
    if (v === 1) poly(g, [[-10, h * 0.8], [w * 0.45, h * 0.35], [w * 0.6, h * 0.35], [w + 10, h * 0.8]], '#c8a0a0');
    for (let i = 0; i < 26; i++) circ(g, R() * w, h * (0.68 + R() * 0.4), w * (0.1 + R() * 0.14), ['#8aa860', '#6a9050', '#a8b868', '#5a7a48'][i % 4]);
    for (let i = 0; i < 10; i++) ell(g, R() < 0.5 ? R() * w * 0.2 : w - R() * w * 0.2, R() * h * 0.5, w * 0.12, w * 0.05, '#6a8a48', R() * 3);
    // leftover shards
    for (let i = 0; i < 9; i++) {
      const side = i % 4, t = R(); const [x, y] = side === 0 ? [0, t * h] : side === 1 ? [w, t * h] : side === 2 ? [t * w, h] : [t * w, h * 0.45];
      const dx = (w / 2 - x) * (0.2 + R() * 0.3), dy = (h / 2 - y) * (0.2 + R() * 0.3);
      poly(g, [[x - 20, y - 20], [x + dx, y + dy], [x + 20, y + 24]], 'rgba(200,230,255,.45)'); line(g, [[x - 20, y - 20], [x + dx, y + dy], [x + 20, y + 24]], 'rgba(255,255,255,.8)', 2);
    }
  },
  stained: (g, w, h, R) => {
    bg(g, w, h, '#3a4a8a');
    const cols = ['#e8a040', '#d8503a', '#4a8ac8', '#6ab070', '#a060c0', '#f0d070'];
    for (let i = 0; i < 16; i++) { g.fillStyle = cols[i % 6]; g.beginPath(); g.moveTo(w / 2, h * 0.4); g.arc(w / 2, h * 0.4, h, i * 0.3927, (i + 1) * 0.3927); g.fill(); g.strokeStyle = '#2a2028'; g.lineWidth = 4; g.stroke(); }
    circ(g, w / 2, h * 0.4, w * 0.3, '#f8f0e0'); g.fillStyle = '#d8403a'; g.beginPath(); g.arc(w / 2, h * 0.4, w * 0.3, Math.PI, 0); g.fill();
    ring(g, w / 2, h * 0.4, w * 0.3, '#2a2028', 7); line(g, [[w * 0.2, h * 0.4], [w * 0.8, h * 0.4]], '#2a2028', 7); circ(g, w / 2, h * 0.4, w * 0.09, '#fff'); ring(g, w / 2, h * 0.4, w * 0.09, '#2a2028', 6);
    poly(g, [[w * 0.6, h * 0.7], [w * 0.8, h * 0.62], [w * 0.85, h * 0.8], [w * 0.7, h * 0.9], [w * 0.62, h * 0.8]], '#fff4d8');
  },
  diary: (g, w, h, R) => {
    bg(g, w, h, '#fbf0d4');
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0.42, 'rgba(120,80,40,0)'); gr.addColorStop(0.5, 'rgba(120,80,40,.45)'); gr.addColorStop(0.58, 'rgba(120,80,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    scribble(g, w * 0.07, h * 0.14, w * 0.37, 8, h * 0.1, '#4a3a50', R);
    scribble(g, w * 0.56, h * 0.14, w * 0.37, 3, h * 0.1, '#4a3a50', R);
    mew(g, w * 0.72, h * 0.68, h * 0.2, '#d86a98', '#3a4a80');
    halo(g, w, h, h * 0.4, 'rgba(60,30,10,.8)', 'rgba(60,30,10,0)');
  },
  page: (g, w, h, R) => { bg(g, w, h, '#e8dcc0'); scribble(g, w * 0.12, h * 0.15, w * 0.76, 7, h * 0.11, '#8a7a70', R); halo(g, 0, h, h * 0.5, 'rgba(70,40,20,.6)', 'rgba(70,40,20,0)'); },
  runner: (a, b, c) => (g, w, h, R) => {
    bg(g, w, h, a); const m = w;
    for (const x of [0.08, 0.92]) rect(g, m * x - m * 0.015, 0, m * 0.03, h, b);
    for (const x of [0.14, 0.86]) rect(g, m * x - m * 0.03, 0, m * 0.06, h, c);
    const n = Math.round(h / (m * 0.7)), st = h / n;
    for (let i = 0; i < n; i++) {
      const y = (i + 0.5) * st, r = m * 0.24;
      poly(g, [[m / 2, y - st * 0.45], [m / 2 + r, y], [m / 2, y + st * 0.45], [m / 2 - r, y]], b);
      poly(g, [[m / 2, y - st * 0.32], [m / 2 + r * 0.7, y], [m / 2, y + st * 0.32], [m / 2 - r * 0.7, y]], c);
      circ(g, m / 2, y, r * 0.25, b);
      for (const x of [0.14, 0.86]) circ(g, m * x, y, m * 0.02, b);
    }
    for (let i = 0; i < 200; i++) rect(g, R() * w, R() * h, 6, 2, 'rgba(0,0,0,.08)');
  },
  banner: (a, b) => (g, w, h) => {
    bg(g, w, h, a); rect(g, w * 0.08, 0, w * 0.05, h, b); rect(g, w * 0.87, 0, w * 0.05, h, b);
    g.fillStyle = b; g.beginPath(); const x = w / 2, y = h * 0.42, s = w * 0.3;
    g.moveTo(x, y - s * 1.3); g.bezierCurveTo(x + s * 0.5, y - s * 0.4, x + s * 1.1, y, x + s * 0.8, y + s * 0.6); g.arc(x, y + s * 0.4, s * 0.82, 0.2, 2.94); g.bezierCurveTo(x - s * 1.1, y, x - s * 0.3, y - s * 0.5, x, y - s * 1.3); g.fill();
    ell(g, x, y + s * 0.6, s * 0.35, s * 0.45, a);
  },
  mosaic: (g, w) => {
    const c = w / 2; bg(g, w, w, '#8a7a6a');
    circ(g, c, c, c * 0.98, '#5a4a48'); circ(g, c, c, c * 0.92, '#c8b898'); circ(g, c, c, c * 0.78, '#8a4a3a'); circ(g, c, c, c * 0.74, '#d8c8a8');
    for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.283; circ(g, c + Math.cos(a) * c * 0.85, c + Math.sin(a) * c * 0.85, c * 0.035, i % 2 ? '#8a4a3a' : '#4a6a6a'); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, r = i % 2 ? c * 0.45 : c * 0.7; poly(g, [[c + Math.cos(a) * r, c + Math.sin(a) * r], [c + Math.cos(a + 0.2) * c * 0.2, c + Math.sin(a + 0.2) * c * 0.2], [c, c]], i % 2 ? '#4a6a6a' : '#a8603a'); poly(g, [[c + Math.cos(a) * r, c + Math.sin(a) * r], [c + Math.cos(a - 0.2) * c * 0.2, c + Math.sin(a - 0.2) * c * 0.2], [c, c]], i % 2 ? '#6a8a80' : '#c8904a'); }
    circ(g, c, c, c * 0.16, '#5a4a48');
  },
  keys: (g, w, h) => { bg(g, w, h, '#f0e8d8'); const n = 28, k = w / n; for (let i = 0; i < n; i++) { rect(g, i * k, 0, 1.5, h, '#8a8078'); if ([0, 1, 3, 4, 5].includes(i % 7)) rect(g, (i + 0.7) * k, 0, k * 0.6, h * 0.6, '#1e1a20'); } },
  clock: ART.clock,

  // ---- research wing ----
  chalk: (g, w, h, R) => {
    bg(g, w, h, '#26383a'); for (let i = 0; i < 30; i++) ell(g, R() * w, R() * h, w * 0.12, h * 0.06, 'rgba(255,255,255,.04)', R());
    const W = 'rgba(235,240,235,.85)', lw = h * 0.012;
    mew(g, w * 0.16, h * 0.5, h * 0.24, 'rgba(255,180,220,.9)');
    line(g, [[w * 0.3, h * 0.5], [w * 0.42, h * 0.5]], W, lw * 1.5); line(g, [[w * 0.39, h * 0.45], [w * 0.42, h * 0.5], [w * 0.39, h * 0.55]], W, lw * 1.5);
    mewtwo(g, w * 0.56, h * 0.5, h * 0.36, 'rgba(200,170,255,.9)');
    for (let k = 0; k < 2; k++) line(g, Array.from({ length: 30 }, (_, i) => [w * 0.86 + Math.sin(i * 0.5 + k * 3.14) * w * 0.05, h * (0.12 + i * 0.026)]), k ? '#9ae8d8' : '#d0b0ff', lw);
    scribble(g, w * 0.05, h * 0.08, w * 0.3, 2, h * 0.06, W, R);
    text(g, '?', w * 0.72, h * 0.2, h * 0.16, '#ffd890');
  },
  anatomy: (g, w, h, R) => {
    bg(g, w, h, '#d8d4c4');
    for (let x = 0; x < w; x += 16) rect(g, x, 0, 1, h, 'rgba(60,80,120,.15)'); for (let y = 0; y < h; y += 16) rect(g, 0, y, w, 1, 'rgba(60,80,120,.15)');
    text(g, 'SUBJECT 150', w / 2, h * 0.07, h * 0.055, '#3a3a5a', SANS);
    mewtwo(g, w * 0.45, h * 0.52, h * 0.36, '#6a5a90', '#e8e0ff');
    for (const [x, y, tx, ty] of [[0.45, 0.28, 0.8, 0.2], [0.45, 0.45, 0.15, 0.3], [0.7, 0.7, 0.85, 0.85], [0.36, 0.7, 0.12, 0.8]]) { line(g, [[w * x, h * y], [w * tx, h * ty]], '#a83a3a', 2); circ(g, w * x, h * y, 4, '#a83a3a'); scribble(g, w * tx - 20, h * ty + 6, 50, 2, 8, '#5a5a70', R); }
    halo(g, w, h, h * 0.5, 'rgba(60,40,30,.6)', 'rgba(60,40,30,0)');
  },
  xray: (v = 0) => (g, w, h) => {
    bg(g, w, h, '#0c1a2a'); halo(g, w / 2, h / 2, h * 0.6, 'rgba(80,160,220,.35)');
    if (v) mewtwo(g, w / 2, h / 2, h * 0.4, 'rgba(150,210,255,.55)'); else mew(g, w / 2, h / 2, h * 0.36, 'rgba(150,210,255,.55)');
    line(g, [[w / 2, h * 0.35], [w / 2, h * 0.65]], '#e0f4ff', 3);
    for (let i = 0; i < 5; i++) { const y = h * (0.42 + i * 0.03); line(g, [[w * 0.42, y + 4], [w / 2, y], [w * 0.58, y + 4]], '#e0f4ff', 2); }
    circ(g, w / 2, h * (v ? 0.24 : 0.43), h * 0.05, 'rgba(230,245,255,.8)');
  },
  holo: (v = 0) => (g, w, h, R) => {
    bg(g, w, h, '#0a0c1c'); const c = v ? '#c090ff' : '#50f0d8';
    for (let x = 0; x < w; x += 20) rect(g, x, 0, 1, h, 'rgba(120,160,255,.12)'); for (let y = 0; y < h; y += 20) rect(g, 0, y, w, 1, 'rgba(120,160,255,.12)');
    halo(g, w * 0.35, h / 2, h * 0.5, v ? 'rgba(160,90,255,.4)' : 'rgba(60,220,200,.3)');
    if (v) mewtwo(g, w * 0.33, h * 0.5, h * 0.4, c, '#fff'); else mew(g, w * 0.33, h * 0.5, h * 0.34, c, '#fff');
    ring(g, w * 0.35, h / 2, h * 0.44, c, 2);
    for (let i = 0; i < 6; i++) { rect(g, w * 0.66, h * (0.15 + i * 0.08), w * 0.28, h * 0.04, 'rgba(255,255,255,.1)'); rect(g, w * 0.66, h * (0.15 + i * 0.08), w * 0.28 * (0.3 + R() * 0.7), h * 0.04, c); }
    text(g, v ? 'WARNING' : 'GENOME', w * 0.8, h * 0.78, h * 0.1, v ? '#ff6080' : c, SANS);
    for (let y = 0; y < h; y += 4) rect(g, 0, y, w, 1.5, 'rgba(0,0,0,.3)');
  },
  sign: (label, fg = '#e8f4f4', back = '#2a3444', edge = '#50d8c8') => (g, w, h) => {
    bg(g, w, h, back); g.strokeStyle = edge; g.lineWidth = h * 0.06; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84);
    g.font = `bold ${h * 0.46}px ${SANS}`; g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, h * 0.53, w * 0.86);
  },
  warn: (g, w, h) => {
    bg(g, w, h, '#d8b040'); const c = w / 2;
    poly(g, [[c, h * 0.12], [w * 0.9, h * 0.85], [w * 0.1, h * 0.85]], '#22202a'); poly(g, [[c, h * 0.24], [w * 0.8, h * 0.79], [w * 0.2, h * 0.79]], '#e8c048');
    rect(g, c - w * 0.035, h * 0.42, w * 0.07, h * 0.2, '#22202a'); circ(g, c, h * 0.7, w * 0.04, '#22202a');
  },
  claws: (g, w, h) => { bg(g, w, h, '#5a6070'); for (let i = 0; i < 3; i++) { const x = w * (0.25 + i * 0.2); poly(g, [[x + w * 0.15, h * 0.1], [x + w * 0.04, h * 0.5], [x - w * 0.15, h * 0.9], [x - w * 0.04, h * 0.48]], '#14121c'); } },
  tally: (g, w, h, R) => { bg(g, w, h, '#6a6e7a'); for (let k = 0; k < 8; k++) { const x = w * (0.08 + (k % 4) * 0.23), y = h * (0.15 + Math.floor(k / 4) * 0.42); for (let i = 0; i < 4; i++) line(g, [[x + i * 9, y], [x + i * 9 + R() * 3, y + h * 0.28]], '#d8d8d0', 3); line(g, [[x - 5, y + h * 0.24], [x + 33, y + 4]], '#d8d8d0', 3); } },
  board: (g, w, h, R) => {
    bg(g, w, h, '#8a6a4a'); for (let i = 0; i < 300; i++) rect(g, R() * w, R() * h, 3, 3, 'rgba(50,30,10,.25)');
    const pins = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = w * (0.14 + i * 0.24), y = h * (0.28 + j * 0.45), s = h * 0.17;
      g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.3); rect(g, -s, -s, s * 2, s * 2.1, '#e8e2d4');
      if ((i + j) % 2 === 0) { rect(g, -s * 0.8, -s * 0.75, s * 1.6, s * 1.4, '#2a3048'); (i % 2 ? mewtwo : mew)(g, 0, 0, s * 0.55, i % 2 ? '#b090e0' : '#f0a8c8'); } else scribble(g, -s * 0.7, -s * 0.4, s * 1.4, 5, s * 0.28, '#6a6878', R);
      g.restore(); pins.push([x, y - s * 0.85]);
    }
    line(g, [pins[0], pins[5], pins[2], pins[7], pins[3]], '#c83030', 2.5); pins.forEach((p) => circ(g, ...p, 5, '#e04040'));
  },
  photo: (g, w, h, R) => {
    bg(g, w, h, '#e8dcc0'); g.save(); g.translate(w * 0.06, h * 0.08); g.beginPath(); g.rect(0, 0, w * 0.88, h * 0.75); g.clip();
    grad(g, w, h, ['#b8a888', '#7a6a58']);
    [3, 0, 2, 1].forEach((p, i) => person(g, w * (0.14 + i * 0.2), h * 0.4, h * 0.26, PEOPLE[p]));
    rect(g, 0, 0, w, h, 'rgba(140,100,50,.35)'); g.restore();
  },
  pad: (col) => (g, w) => {
    const c = w / 2; bg(g, w, w, '#000');
    ring(g, c, c, c * 0.95, col, c * 0.03); ring(g, c, c, c * 0.7, col, c * 0.015); ring(g, c, c, c * 0.4, col, c * 0.02);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, r0 = c * (i % 3 ? 0.84 : 0.74); line(g, [[c + Math.cos(a) * r0, c + Math.sin(a) * r0], [c + Math.cos(a) * c * 0.9, c + Math.sin(a) * c * 0.9]], col, c * 0.02); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; line(g, [[c + Math.cos(a) * c * 0.4, c + Math.sin(a) * c * 0.4], [c + Math.cos(a) * c * 0.7, c + Math.sin(a) * c * 0.7]], col, c * 0.015); }
  },
  exit: (g, w, h) => {
    bg(g, w, h, '#3a2c2a'); g.strokeStyle = '#c8a060'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84);
    for (let i = -1; i <= 1; i++) { const x = w / 2 + i * h * 0.6; line(g, [[x - h * 0.18, h * 0.4], [x, h * 0.62], [x + h * 0.18, h * 0.4]], '#e8c080', h * 0.09); }
  },
};
