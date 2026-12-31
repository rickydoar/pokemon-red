import { rng } from '../../../../core.js';
import { FONT } from '../../../../hd/rooms/civic/kit.js';
import { grad, fill, circ, ell, rr, glow, text, ball2d, heart, sparkle, css } from '../../../../hd/rooms/civic/paint.js';

// Canvas painters for the Game Corner and the Rocket Hideout.

export { grad, fill, circ, ell, rr, glow, text, ball2d, heart, sparkle, css, FONT };
const SANS = { font: FONT.sans, weight: 800 };

function poly(g, pts, c) { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
function star(g, x, y, r, c, n = 5, k = 0.45, a = -Math.PI / 2) { poly(g, Array.from({ length: n * 2 }, (_, i) => { const t = a + (i / n) * Math.PI, q = i % 2 ? r * k : r; return [x + Math.cos(t) * q, y + Math.sin(t) * q]; }), c); }
function rays(g, x, y, r, n, c) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = a + 3.1416 / n; poly(g, [[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(b) * r, y + Math.sin(b) * r]], c); } }
function stripes(g, x, y, w, h, a = '#f2b632', b = '#2a2c3a') {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = b; g.fillRect(x, y, w, h);
  for (let i = x - h; i < x + w + h; i += h * 1.4) poly(g, [[i, y + h], [i + h * 0.7, y + h], [i + h * 1.5, y], [i + h * 0.8, y]], a);
  g.restore();
}
export function rMark(g, x, y, s, c = '#e8302e', o = {}) { g.save(); g.translate(x, y); g.transform(1, 0, -0.14, 1, 0, 0); text(g, 'R', 0, s * 0.04, s, c, o); g.restore(); }
function coin(g, x, y, r) { circ(g, x, y, r, '#b8741c'); circ(g, x - r * 0.06, y - r * 0.06, r * 0.9, '#ffc93a'); circ(g, x - r * 0.06, y - r * 0.06, r * 0.66, '#f0a828'); star(g, x - r * 0.06, y - r * 0.06, r * 0.45, '#fff0a0'); }
function seven(g, x, y, s) { text(g, '7', x, y, s, '#ff3a3a', { stroke: '#fff2c0', sw: 0.14, shadow: '#5a0a20' }); }

// ---------------------------------------------------------------- arcade
/** Seamless arcade carpet. */
export function carpet(g, w, h) {
  const R = rng(77);
  fill(g, w, h, '#3a2470');
  const wrap = (x, y, fn) => { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const X = x + i * w, Y = y + j * h; if (X > -90 && X < w + 90 && Y > -90 && Y < h + 90) { g.save(); g.translate(X, Y); fn(); g.restore(); } } };
  const cols = ['#ff4fa0', '#3ad8ff', '#ffd23a', '#7af06a', '#ff8a3a', '#b07aff'];
  g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 0.72;
  const n = 7;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.2 + R() * 0.6 + (j % 2) * 0.5) / n) * w % w, y = ((j + 0.2 + R() * 0.6) / n) * h, c = cols[(i + j * 2 + Math.floor(R() * 3)) % 6], k = (i * 3 + j) % 6, a = R() * 6.28, s = 16 + R() * 10;
    wrap(x, y, () => {
      g.rotate(a); g.strokeStyle = c; g.lineWidth = 7;
      if (k === 0) { g.beginPath(); for (let q = 0; q <= 5; q++) g.lineTo((q - 2.5) * 11, q % 2 ? -10 : 10); g.stroke(); }
      else if (k === 1) { g.beginPath(); g.arc(0, 0, s * 0.7, 0, 7); g.stroke(); }
      else if (k === 2) { g.beginPath(); for (let q = 0; q < 4; q++) g.lineTo(Math.cos(q * 2.094) * s, Math.sin(q * 2.094) * s); g.stroke(); }
      else if (k === 3) star(g, 0, 0, s * 1.1, c);
      else if (k === 4) { g.beginPath(); g.moveTo(-s * 1.4, 0); g.bezierCurveTo(-s * 0.5, -s * 1.4, s * 0.5, s * 1.4, s * 1.4, 0); g.stroke(); }
      else { circ(g, 0, 0, s * 0.6, c); g.strokeStyle = cols[(i + 3) % 6]; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, s * 1.2, s * 0.35, 0, 0, 7); g.stroke(); }
    });
  }
  for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, c = cols[i % 6]; wrap(x, y, () => circ(g, 0, 0, 3.5, c)); }
}

export function neon(label, col = '#ff4fa0', { bg = '#160c2c', sub, col2 = '#3ad8ff', edge = true } = {}) {
  return (g, w, h) => {
    fill(g, w, h, bg);
    const tube = (c, fn) => { g.save(); g.shadowColor = c; g.shadowBlur = h * 0.12; fn(c); g.shadowBlur = h * 0.05; fn(c); g.restore(); };
    if (edge) tube(col2, (c) => { g.strokeStyle = c; g.lineWidth = h * 0.035; g.beginPath(); g.roundRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82, h * 0.18); g.stroke(); });
    const y = sub ? h * 0.42 : h * 0.53, s = h * (sub ? 0.5 : 0.62);
    tube(col, (c) => text(g, label, w / 2, y, s, c, { max: w - h * 0.5, stroke: c, sw: 0.1, spacing: 0.04 }));
    text(g, label, w / 2, y, s, '#fff6fa', { max: w - h * 0.5, spacing: 0.04, stroke: col, sw: 0.08 });
    if (sub) tube(col2, (c) => text(g, sub, w / 2, h * 0.77, h * 0.15, c, { ...SANS, max: w - h * 0.6, spacing: 0.2 }));
  };
}

export function marquee(label, a, b) {
  return (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, w, 0, [a, b, a]));
    rays(g, w / 2, h * 1.2, w, 14, 'rgba(255,255,255,.14)');
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(0, 0, w, h * 0.07); g.fillRect(0, h * 0.93, w, h * 0.07);
    text(g, label, w / 2, h * 0.54, h * 0.66, '#fff8d8', { max: w * 0.86, stroke: '#2a1040', sw: 0.2, shadow: '#2a1040' });
  };
}

export function belly(a, b, i) {
  return (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, 0, h, [a, b]));
    rays(g, w / 2, h / 2, w, 12, 'rgba(255,255,255,.18)');
    if (i % 3 === 0) { seven(g, w * 0.27, h * 0.55, h * 0.7); seven(g, w * 0.5, h * 0.5, h * 0.85); seven(g, w * 0.73, h * 0.55, h * 0.7); }
    else if (i % 3 === 1) { ball2d(g, w / 2, h / 2, h * 0.3); star(g, w * 0.2, h * 0.4, h * 0.16, '#ffe060'); star(g, w * 0.8, h * 0.6, h * 0.16, '#ffe060'); }
    else { coin(g, w * 0.3, h * 0.6, h * 0.2); coin(g, w * 0.7, h * 0.6, h * 0.2); coin(g, w * 0.5, h * 0.45, h * 0.28); }
    g.strokeStyle = '#ffe9a0'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12);
  };
}

export function sideArt(a, b, i) {
  return (g, w, h) => {
    fill(g, w, h, a);
    for (let k = 0; k < 3; k++) poly(g, [[0, h * (0.55 + k * 0.1)], [w, h * (0.35 + k * 0.1)], [w, h * (0.41 + k * 0.1)], [0, h * (0.61 + k * 0.1)]], k === 1 ? '#fff4d0' : b);
    if (i % 2) star(g, w / 2, h * 0.25, w * 0.3, b); else ball2d(g, w / 2, h * 0.25, w * 0.24, b);
  };
}

/** The big poster that hides the stairs. */
export function bigPoster(g, w, h) {
  fill(g, w, h, grad(g, 0, 0, 0, h, ['#ff5a6a', '#c8205a', '#5a1a70']));
  rays(g, w / 2, h * 0.52, h, 18, 'rgba(255,220,120,.22)');
  glow(g, w / 2, h * 0.52, w * 0.6, 'rgba(255,230,150,.7)');
  // rocket
  g.save(); g.translate(w / 2, h * 0.52); g.rotate(0.6); const s = w * 0.5;
  poly(g, [[-s * 0.14, s * 0.4], [0, s * 1.0], [s * 0.14, s * 0.4]], '#ffb030'); poly(g, [[-s * 0.07, s * 0.4], [0, s * 0.75], [s * 0.07, s * 0.4]], '#fff2a0');
  for (const d of [-1, 1]) poly(g, [[d * s * 0.15, s * 0.05], [d * s * 0.42, s * 0.5], [d * s * 0.15, s * 0.38]], '#e8302e');
  ell(g, 0, -s * 0.05, s * 0.22, s * 0.52, '#fbf6ee');
  g.save(); g.beginPath(); g.ellipse(0, -s * 0.05, s * 0.22, s * 0.52, 0, 0, 7); g.clip(); g.fillStyle = '#e8302e'; g.fillRect(-s, -s, s * 2, s * 0.68); g.fillStyle = 'rgba(60,30,90,.18)'; g.fillRect(s * 0.08, -s, s, s * 2); g.restore();
  circ(g, 0, -s * 0.12, s * 0.11, '#3a3040'); circ(g, 0, -s * 0.12, s * 0.08, '#6ad8ff');
  rMark(g, 0, s * 0.17, s * 0.26);
  g.restore();
  for (const [x, y, r] of [[0.2, 0.42, 0.07], [0.8, 0.66, 0.08], [0.25, 0.7, 0.09], [0.78, 0.36, 0.05]]) coin(g, w * x, h * y, w * r);
  text(g, 'JACKPOT', w / 2, h * 0.13, h * 0.13, '#ffe04a', { max: w * 0.84, stroke: '#3a0a30', sw: 0.16, shadow: '#3a0a30' });
  text(g, 'ROCKET GAME CORNER', w / 2, h * 0.235, h * 0.065, '#fff', { max: w * 0.8, stroke: '#3a0a30', sw: 0.2 });
  rr(g, w * 0.1, h * 0.8, w * 0.8, h * 0.12, 12, '#2a0c40');
  text(g, 'WIN BIG TODAY!', w / 2, h * 0.865, h * 0.07, '#5ae8ff', { max: w * 0.72 });
  g.strokeStyle = '#fff4e0'; g.lineWidth = w * 0.05; g.strokeRect(0, 0, w, h);
}

const POSTERS = [
  ['TRIPLE 7', '#ffb020', '#e8502a', (g, w, h) => { seven(g, w * 0.3, h * 0.58, h * 0.3); seven(g, w * 0.68, h * 0.55, h * 0.36); }],
  ['PRIZES', '#3ac8f0', '#3a50c8', (g, w, h) => { ball2d(g, w / 2, h * 0.56, w * 0.26, '#b060e0'); star(g, w * 0.2, h * 0.36, w * 0.08, '#ffe060'); star(g, w * 0.82, h * 0.74, w * 0.08, '#ffe060'); }],
  ['LUCKY!', '#ff70b0', '#a030a0', (g, w, h) => { heart(g, w / 2, h * 0.56, w * 0.3, '#fff0f6'); heart(g, w / 2, h * 0.56, w * 0.2, '#ff3a70'); }],
  ['HIGH SCORE', '#50d080', '#1a7a80', (g, w, h) => { for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) if ('0011100 0111110 1101011 1111111 0100010'.split(' ')[j][i] === '1') { g.fillStyle = '#f4ffd0'; g.fillRect(w * 0.15 + i * w * 0.1, h * 0.4 + j * w * 0.1, w * 0.1, w * 0.1); } }],
  ['BONUS', '#a070ff', '#40208a', (g, w, h) => { star(g, w / 2, h * 0.56, w * 0.36, '#ffd23a'); text(g, 'x2', w / 2, h * 0.58, w * 0.24, '#c8302a'); }],
];
export function poster(i) {
  const [t, a, b, fn] = POSTERS[i % POSTERS.length];
  return (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, 0, h, [a, b])); rays(g, w / 2, h * 0.56, h, 12, 'rgba(255,255,255,.12)'); fn(g, w, h);
    text(g, t, w / 2, h * 0.17, h * 0.15, '#fff', { max: w * 0.82, stroke: '#2a1040', sw: 0.18 });
    g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(w * 0.2, h * 0.86, w * 0.6, h * 0.025); g.fillRect(w * 0.3, h * 0.91, w * 0.4, h * 0.02);
    g.strokeStyle = '#fff4e0'; g.lineWidth = 10; g.strokeRect(0, 0, w, h);
  };
}

export function priceList(g, w, h) {
  fill(g, w, h, '#1c1038');
  text(g, 'PRIZE EXCHANGE', w / 2, h * 0.14, h * 0.14, '#ffd23a');
  [['Rare Pokémon', '150+'], ['Rare Candy', '120'], ['Ultra Balls', '100'], ['50 coins', '₽1000']].forEach(([a, b], i) => {
    const y = h * (0.36 + i * 0.17);
    text(g, a, w * 0.08, y, h * 0.11, '#f4ecff', { ...SANS, align: 'left' });
    text(g, b, w * 0.92, y, h * 0.12, '#5ae8ff', { align: 'right' }); coin(g, w * 0.66, y, h * 0.05);
  });
  g.strokeStyle = '#ff4fa0'; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
}

export function scoreboard(g, w, h) {
  fill(g, w, h, '#120a24');
  text(g, 'TODAY\'S JACKPOT', w / 2, h * 0.2, h * 0.2, '#ff6ab0', { max: w * 0.9 });
  const s = '077,777';
  [...s].forEach((c, i) => { const x = w * (0.14 + i * 0.12); if (c !== ',') rr(g, x - w * 0.052, h * 0.38, w * 0.104, h * 0.48, 6, '#2c1a50'); text(g, c, x, h * 0.64, h * 0.42, '#ffd23a'); });
}

export function mat(label, bg = '#c8205a', fg = '#ffe04a') {
  return (g, w, h) => {
    fill(g, w, h, bg); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    text(g, label, w / 2, h * 0.53, h * 0.42, fg, { max: w * 0.8 });
  };
}

// ---------------------------------------------------------------- hideout
export function plate(label, { bg = '#2a2c3a', fg = '#f2eee8', bar = '#e0302e', mark = true, warn = false } = {}) {
  return (g, w, h) => {
    fill(g, w, h, bg);
    if (warn) { stripes(g, 0, 0, w, h * 0.16); stripes(g, 0, h * 0.84, w, h * 0.16); text(g, label, w / 2, h * 0.52, h * 0.46, fg, { max: w * 0.9, spacing: 0.05 }); return; }
    g.fillStyle = bar; g.fillRect(0, h * 0.86, w, h * 0.14);
    let x = w / 2, max = w - h * 0.4;
    if (mark) { g.fillStyle = bar; g.fillRect(0, 0, h * 0.95, h); rMark(g, h * 0.48, h / 2, h * 0.8, '#fff'); x = w / 2 + h * 0.47; max = w - h * 1.3; }
    text(g, label, x, h * 0.46, h * 0.52, fg, { max, spacing: 0.05 });
  };
}

export function stencil(label, fg = '#f2b632', bg = '#4a5064') {
  return (g, w, h) => { if (bg) fill(g, w, h, bg); text(g, label, w / 2, h * 0.54, h * 0.7, fg, { max: w * 0.9, spacing: 0.08 }); };
}

export function banner(g, w, h) {
  fill(g, w, h, grad(g, 0, 0, w, 0, ['#1e1e2a', '#34344a', '#1e1e2a']));
  g.fillStyle = '#d02a2e'; g.fillRect(w * 0.08, 0, w * 0.06, h); g.fillRect(w * 0.86, 0, w * 0.06, h); g.fillRect(0, 0, w, h * 0.04);
  rMark(g, w / 2, h * 0.4, w * 0.85, '#f03a34', { stroke: '#f4ece4', sw: 0.06 });
  for (let i = 0; i < 2; i++) poly(g, [[w * 0.25, h * (0.7 + i * 0.09)], [w / 2, h * (0.78 + i * 0.09)], [w * 0.75, h * (0.7 + i * 0.09)], [w * 0.75, h * (0.74 + i * 0.09)], [w / 2, h * (0.82 + i * 0.09)], [w * 0.25, h * (0.74 + i * 0.09)]], '#d02a2e');
}

export function propaganda(i) {
  return (g, w, h) => {
    if (i % 2) {
      fill(g, w, h, '#e8dcc4'); rays(g, w / 2, h * 0.45, h, 14, '#d8c4a0');
      circ(g, w / 2, h * 0.45, w * 0.32, '#2a2c3a'); rMark(g, w / 2, h * 0.45, w * 0.55);
      g.fillStyle = '#c8282e'; g.fillRect(0, h * 0.74, w, h * 0.26);
      text(g, 'OBEY THE BOSS', w / 2, h * 0.87, h * 0.1, '#fff4e0', { max: w * 0.86 });
      text(g, 'TEAM ROCKET', w / 2, h * 0.1, h * 0.09, '#2a2c3a', { max: w * 0.86 });
    } else {
      fill(g, w, h, '#c8282e'); rays(g, w / 2, h * 0.5, h, 16, '#b01e28');
      // grunt silhouette
      ell(g, w / 2, h * 0.82, w * 0.36, h * 0.2, '#22222e'); circ(g, w / 2, h * 0.5, w * 0.17, '#22222e');
      g.fillStyle = '#22222e'; g.fillRect(w * 0.28, h * 0.42, w * 0.44, h * 0.04); rr(g, w * 0.34, h * 0.33, w * 0.32, h * 0.11, 10, '#22222e');
      rMark(g, w / 2, h * 0.74, w * 0.2);
      text(g, 'ENLIST NOW', w / 2, h * 0.14, h * 0.12, '#fff4e0', { max: w * 0.86, stroke: '#22222e', sw: 0.12 });
      text(g, 'Steal. Profit. Repeat.', w / 2, h * 0.25, h * 0.055, '#ffe0a0', { ...SANS, max: w * 0.8 });
    }
  };
}

function kanto(g, w, h, land, sea, line) {
  fill(g, w, h, sea);
  g.strokeStyle = line; g.lineWidth = 1.5;
  for (let x = 0; x < w; x += w / 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += w / 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const P = [[0, 0], [1, 0], [1, 0.55], [0.9, 0.62], [0.86, 0.8], [0.7, 0.86], [0.62, 0.7], [0.55, 0.6], [0.45, 0.62], [0.4, 0.72], [0.3, 0.7], [0.26, 0.78], [0.18, 0.74], [0.12, 0.6], [0, 0.62]];
  poly(g, P.map(([x, y]) => [x * w, y * h]), land);
  ell(g, w * 0.24, h * 0.88, w * 0.04, h * 0.04, land); ell(g, w * 0.45, h * 0.9, w * 0.05, h * 0.03, land);
  const T = [[0.24, 0.7], [0.24, 0.48], [0.24, 0.24], [0.55, 0.22], [0.58, 0.42], [0.58, 0.58], [0.8, 0.42], [0.44, 0.42], [0.7, 0.78], [0.24, 0.88], [0.1, 0.25]];
  g.strokeStyle = line; g.lineWidth = 4; g.beginPath();
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [4, 6], [4, 7], [6, 8], [8, 7], [0, 9], [1, 10]]) { g.moveTo(T[a][0] * w, T[a][1] * h); g.lineTo(T[b][0] * w, T[b][1] * h); }
  g.stroke();
  return T.map(([x, y]) => [x * w, y * h]);
}

export function opsMap(dark = true) {
  return (g, w, h) => {
    const T = dark ? kanto(g, w, h, '#1e4a5a', '#0c1a2c', 'rgba(90,220,255,.35)') : kanto(g, w, h, '#b8c890', '#8ab8d0', 'rgba(90,70,50,.4)');
    T.forEach(([x, y], i) => { circ(g, x, y, h * 0.025, dark ? '#7ae8ff' : '#fff4e0'); if ([4, 5, 7, 8].includes(i)) { g.strokeStyle = '#ff3a30'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, h * 0.06, 0, 7); g.stroke(); } });
    if (!dark) { g.strokeStyle = '#d02020'; g.lineWidth = 3; g.beginPath(); [7, 4, 8, 5, 2].forEach((i, k) => g[k ? 'lineTo' : 'moveTo'](...T[i])); g.stroke(); for (const i of [7, 4, 8, 5, 2]) circ(g, ...T[i], 7, '#e02020'); }
    text(g, dark ? 'KANTO OPERATIONS' : 'TARGETS', w * 0.72, h * 0.1, h * 0.08, dark ? '#ff6a5a' : '#a01818');
    rMark(g, w * 0.92, h * 0.88, h * 0.16);
  };
}

export function notes(g, w, h) {
  const R = rng(5); fill(g, w, h, '#f6f0e0');
  g.fillStyle = 'rgba(70,70,100,.5)'; for (let i = 0; i < 9; i++) g.fillRect(w * 0.12, h * (0.14 + i * 0.08), w * (0.4 + R() * 0.38), 3);
  g.save(); g.translate(w * 0.55, h * 0.6); g.rotate(-0.3); g.strokeStyle = 'rgba(210,30,30,.8)'; g.lineWidth = 4; g.strokeRect(-w * 0.36, -h * 0.08, w * 0.72, h * 0.16); text(g, 'SECRET', 0, 2, h * 0.12, 'rgba(210,30,30,.8)'); g.restore();
}

export function cctv(g, w, h) {
  const R = rng(9); fill(g, w, h, '#0a0c10');
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
    const x = (i * w) / 3 + 4, y = (j * h) / 2 + 4, cw = w / 3 - 8, ch = h / 2 - 8;
    g.fillStyle = grad(g, 0, y, 0, y + ch, ['#2a4a48', '#4a7a6a']); g.fillRect(x, y, cw, ch);
    g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
    poly(g, [[x, y + ch], [x + cw * 0.35, y + ch * 0.45], [x + cw * 0.65, y + ch * 0.45], [x + cw, y + ch]], '#6a9a84');
    g.fillStyle = '#1e3434'; g.fillRect(x + cw * 0.35, y + ch * 0.15, cw * 0.3, ch * 0.3);
    for (let k = 0; k < 3; k++) { const px = x + cw * (0.2 + R() * 0.6), py = y + ch * (0.6 + R() * 0.25); circ(g, px, py - 14, 6, '#14201e'); g.fillStyle = '#14201e'; g.fillRect(px - 6, py - 8, 12, 20); }
    g.restore();
    circ(g, x + 12, y + 12, 5, '#ff3030'); text(g, 'CAM ' + (j * 3 + i + 1), x + 22, y + 13, 14, '#d8ffe8', { ...SANS, align: 'left' });
  }
}

export function painting(i) {
  return (g, w, h) => {
    if (i === 0) { // portrait of the boss in shadow
      fill(g, w, h, grad(g, 0, 0, 0, h, ['#5a1a20', '#2a0c14'])); glow(g, w / 2, h * 0.4, w * 0.6, 'rgba(255,160,90,.35)');
      ell(g, w / 2, h * 1.0, w * 0.45, h * 0.36, '#1a1418'); poly(g, [[w * 0.42, h * 0.66], [w * 0.58, h * 0.66], [w / 2, h * 0.86]], '#e8e0d8'); poly(g, [[w * 0.48, h * 0.7], [w * 0.52, h * 0.7], [w * 0.53, h * 0.84], [w / 2, h * 0.88], [w * 0.47, h * 0.84]], '#c8202a');
      ell(g, w / 2, h * 0.45, w * 0.15, h * 0.16, '#d8a888'); ell(g, w * 0.56, h * 0.47, w * 0.1, h * 0.15, 'rgba(60,20,20,.45)');
      g.fillStyle = '#2a1c18'; g.beginPath(); g.ellipse(w / 2, h * 0.38, w * 0.165, h * 0.11, 0, Math.PI, 0); g.fill(); g.fillRect(w * 0.34, h * 0.37, w * 0.33, h * 0.03);
      g.fillStyle = '#2a1c18'; g.fillRect(w * 0.41, h * 0.44, w * 0.07, 4); g.fillRect(w * 0.53, h * 0.44, w * 0.07, 4); g.fillRect(w * 0.46, h * 0.54, w * 0.09, 3);
      rMark(g, w * 0.66, h * 0.8, w * 0.1, '#e8b04a');
    } else if (i === 1) { // a pale cat on a cushion
      fill(g, w, h, grad(g, 0, 0, 0, h, ['#2a3a50', '#141c2c']));
      rr(g, w * 0.12, h * 0.68, w * 0.76, h * 0.18, 20, '#a8202e');
      ell(g, w * 0.52, h * 0.6, w * 0.26, h * 0.13, '#f0e0b8'); g.strokeStyle = '#f0e0b8'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.75, h * 0.62); g.quadraticCurveTo(w * 0.95, h * 0.5, w * 0.82, h * 0.36); g.stroke();
      circ(g, w * 0.3, h * 0.48, h * 0.15, '#f6e8c4'); for (const d of [-1, 1]) poly(g, [[w * 0.3 + d * h * 0.15, h * 0.44], [w * 0.3 + d * h * 0.14, h * 0.27], [w * 0.3 + d * h * 0.03, h * 0.35]], '#f6e8c4');
      circ(g, w * 0.3, h * 0.41, h * 0.035, '#e0203a'); for (const d of [-1, 1]) ell(g, w * 0.3 + d * h * 0.06, h * 0.49, 7, 4, '#3a2a20');
    } else { // abstract
      fill(g, w, h, '#e8dcc8'); circ(g, w * 0.4, h * 0.45, h * 0.28, '#c8202e'); g.fillStyle = '#22222e'; g.fillRect(w * 0.5, h * 0.2, w * 0.3, h * 0.6); g.fillStyle = '#e8b04a'; g.fillRect(w * 0.15, h * 0.7, w * 0.6, h * 0.06);
    }
  };
}

export function liftDial(label, col) {
  return (g, w, h) => { fill(g, w, h, '#14141c'); text(g, label, w / 2, h * 0.54, h * 0.7, col, { max: w * 0.9 }); };
}
