import { rng } from '../../core.js';
import { hex, rgb, shade, tree, caveMouth, seedOf } from './kit.js';

// Landmarks painted onto the region map. Each is drawn around (0, 0) in map units, seen from slightly above.

const INK = '#2a2a40';
const C = (h, k = 1) => rgb(shade(typeof h === 'number' ? hex(h) : h, k));
const box = (g, x, y, w, h, fill, lw = 0.8) => { g.fillStyle = fill; g.fillRect(x, y, w, h); if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.strokeRect(x, y, w, h); } };
const poly = (g, p, fill, lw = 0.8) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); } };
const disc = (g, x, y, r, fill, lw = 0, ry = r) => { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fillStyle = fill; g.fill(); if (lw) { g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); } };
const shadow = (g, x, y, rx, ry) => disc(g, x, y, rx, 'rgba(20,30,60,.3)', 0, ry);

/** A house with a visible front and a pitched roof. (x, y) is the middle of its base. */
function house(g, x, y, w, d, roof, wall = 0xf4ead8, o = {}) {
  const h = o.h ?? d * 0.55, l = x - w / 2;
  poly(g, [[l + 2, y + 1.5], [l + w + 4, y + 1.5], [l + w + 4, y - h - d * 0.5], [l + 2, y - h]], 'rgba(20,30,60,.3)', 0);
  box(g, l, y - h, w, h, C(wall));
  g.fillStyle = 'rgba(60,50,80,.14)'; g.fillRect(x, y - h, w / 2, h);
  box(g, x - 1.1, y - Math.min(3.4, h * 0.8), 2.2, Math.min(3.4, h * 0.8), '#7a5a44', 0);
  if (w > 8) for (const s of [-1, 1]) box(g, x + s * w * 0.3 - 1, y - h * 0.75, 2, 1.8, o.win || '#6a90c0', 0);
  const top = y - h - d * 0.75, e = 1;
  poly(g, [[l - e, y - h], [l + w + e, y - h], [l + w - 1, top], [l + 1, top]], C(roof));
  poly(g, [[l - e + 0.6, y - h - 0.5], [x, y - h - 0.5], [x, top + 0.5], [l + 1.4, top + 0.5]], C(roof, 1.18), 0);
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(l + 1, top + d * 0.3); g.lineTo(l + w - 1, top + d * 0.3); g.stroke();
  if (o.mark) disc(g, x, y - h - d * 0.36, 2, o.mark, 0.5);
}
function block(g, x, y, w, h, wall, roof = 0xd8b860) {
  const l = x - w / 2, d = w * 0.5;
  poly(g, [[l + w, y], [l + w + 7, y + 2], [l + w + 7, y - h * 0.5], [l + w, y - h]], 'rgba(20,30,60,.28)', 0);
  box(g, l, y - h, w, h, C(wall));
  g.fillStyle = 'rgba(50,50,90,.2)'; g.fillRect(x + w * 0.15, y - h, w * 0.35, h);
  g.fillStyle = 'rgba(70,110,170,.75)';
  for (let j = y - h + 2.5; j < y - 3; j += 3.6) for (let i = l + 1.6; i < l + w - 2; i += 3) g.fillRect(i, j, 1.8, 2);
  poly(g, [[l, y - h], [l + w, y - h], [l + w - 1.5, y - h - d * 0.6], [l + 1.5, y - h - d * 0.6]], C(roof));
}
function plaza(g, r, col = '#e8dfd0') {
  disc(g, 0, 2, r, col, 0, r * 0.8);
  g.strokeStyle = 'rgba(150,120,90,.45)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, 2, r, r * 0.8, 0, 0, 7); g.stroke();
  g.beginPath(); g.ellipse(0, 2, r * 0.55, r * 0.44, 0, 0, 7); g.stroke();
}
const center = (g, x, y) => house(g, x, y, 13, 9, 0xe8483a, 0xf8f0e4, { mark: '#fff' });
const mart = (g, x, y) => house(g, x, y, 11, 8, 0x3a7ee0, 0xf0f2f2, { mark: '#fff' });
const gym = (g, x, y, roof) => house(g, x, y, 18, 12, roof, 0xe8dcc8, { mark: '#ffd447', h: 6 });
function town(g, list) { list.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f()); }
const H = (g, x, y, w, d, roof, wall, o) => [y, () => house(g, x, y, w, d, roof, wall, o)];
const T = (g, x, y, s, k, i) => [y, () => tree(g, x, y - s * 0.5, s, k, i)];

function pagoda(g, x, y, w, n, roof, wall) {
  shadow(g, x + 6, y + 1, w * 0.8, 4);
  let yy = y;
  for (let i = 0; i < n; i++) {
    const ww = w * (1 - i * 0.13), h = 6.5 - i * 0.5;
    box(g, x - ww / 2, yy - h, ww, h, C(wall));
    box(g, x - 1.2, yy - h + 1.5, 2.4, h - 2.5, i ? '#ffe08a' : '#3a2a50', 0);
    poly(g, [[x - ww / 2 - 4, yy - h + 0.5], [x + ww / 2 + 4, yy - h + 0.5], [x + ww / 2 - 1, yy - h - 3.5], [x - ww / 2 + 1, yy - h - 3.5]], C(roof));
    poly(g, [[x - ww / 2 - 3, yy - h], [x, yy - h], [x, yy - h - 3], [x - ww / 2 + 1, yy - h - 3]], C(roof, 1.2), 0);
    yy -= h + 3;
  }
  g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, yy); g.lineTo(x, yy - 8); g.stroke();
  disc(g, x, yy - 8, 1.6, '#ffd447', 0.5);
}
function peak(g, x, y, w, h, a = '#8c8494', b = '#b4aab8', snow = false) {
  shadow(g, x + w * 0.3, y, w * 1.05, w * 0.3);
  poly(g, [[x - w, y], [x - w * 0.3, y - h * 0.7], [x, y - h], [x + w * 0.4, y - h * 0.6], [x + w, y]], a);
  poly(g, [[x - w + 1, y - 0.5], [x - w * 0.3, y - h * 0.7 + 0.8], [x, y - h + 1], [x - w * 0.1, y - h * 0.45], [x + w * 0.1, y - 0.5]], b, 0);
  if (snow) poly(g, [[x - w * 0.36, y - h * 0.62], [x, y - h + 0.6], [x + w * 0.38, y - h * 0.62], [x + w * 0.15, y - h * 0.68], [x, y - h * 0.55], [x - w * 0.15, y - h * 0.68]], '#f6f8ff', 0);
}

const ART = {
  saffron(g) {
    plaza(g, 30, '#ece2c8');
    const B = (x, y, w, h, c) => [y, () => block(g, x, y, w, h, c)];
    town(g, [B(-20, -8, 10, 16, 0xe8d8b0), B(-6, -14, 11, 22, 0xd8dce8), B(10, -12, 10, 15, 0xf0dcb0), B(24, 2, 9, 13, 0xd8dce8),
      [6, () => gym(g, -14, 8, 0xd8a830)], [14, () => center(g, 12, 14)], [22, () => mart(g, -4, 24)], B(26, 20, 8, 9, 0xe8d8b0), H(g, -24, 22, 9, 7, 0xc8a040)]);
  },
  silph(g) {
    block(g, 0, 8, 18, 30, 0xe4e8f0, 0x8a9ab8);
    block(g, 0, -22, 11, 12, 0xd0d8e8, 0x6a7a98);
    g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -37); g.lineTo(0, -45); g.stroke(); disc(g, 0, -45, 1.6, '#ff5a4a', 0.4);
    disc(g, 0, -14, 3.6, '#fff', 0.7); g.fillStyle = '#e8483a'; g.beginPath(); g.arc(0, -14, 3.6, Math.PI, 0); g.fill();
    g.strokeStyle = INK; g.lineWidth = 0.7; g.beginPath(); g.arc(0, -14, 3.6, 0, 7); g.moveTo(-3.6, -14); g.lineTo(3.6, -14); g.stroke();
  },
  celadon(g) {
    plaza(g, 24);
    disc(g, 2, 4, 5, '#cfc6b8'); disc(g, 2, 4, 3.8, '#5cc0e8'); disc(g, 2, 4, 1.2, '#fff');
    town(g, [[-8, () => block(g, 4, -8, 16, 16, 0xf0e4f0, 0x6ab87a)], [0, () => gym(g, 22, 2, 0x5aa860)], [14, () => center(g, -14, 16)],
      H(g, 14, 22, 11, 8, 0xe88aa8), H(g, -18, -2, 10, 8, 0x7ab8d8), H(g, 0, 26, 9, 7, 0xf0b050),
      T(g, -28, 10, 4.5, 'blossom'), T(g, 28, 16, 4.5, 'blossom', 1), T(g, 20, -14, 4.5, 'blossom'), T(g, -10, -16, 4, 'green')]);
  },
  hideout(g) {
    house(g, 0, 6, 20, 12, 0x5a4a78, 0xe8d8e8, { h: 8, win: '#ffd447' });
    disc(g, 0, -6.5, 4.6, '#fff', 0.7);
    g.fillStyle = '#d8302a'; g.font = '900 7px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', 0, -6.2);
    for (let i = -8; i <= 8; i += 4) disc(g, i, -2, 0.9, i % 8 ? '#ff7ab0' : '#ffe060');
  },
  vermilion(g) {
    plaza(g, 24, '#ecdcc0');
    for (const [x, c] of [[-22, 0xd86040], [-15, 0x4a90c0], [24, 0xe0a040]]) { box(g, x, 20, 6.5, 4, C(c), 0.6); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 2, 20.5, 0.7, 3); g.fillRect(x + 4, 20.5, 0.7, 3); }
    town(g, [[-6, () => gym(g, 6, -6, 0xe8a030)], [10, () => center(g, -16, 10)], [12, () => mart(g, 18, 12)],
      H(g, -16, -8, 10, 8, 0xe07a40), H(g, 24, -6, 9, 7, 0xd0603a), H(g, 0, 20, 10, 7, 0xe8904a)]);
  },
  ship(g) {
    g.rotate(-0.12);
    disc(g, 3, 5, 30, 'rgba(10,40,90,.3)', 0, 9);
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-30, 6); g.quadraticCurveTo(0, 13, 32, 4); g.stroke();
    poly(g, [[-28, -2], [30, -3], [23, 7], [-24, 7]], '#f8f6f0', 1);
    poly(g, [[-26.5, 2.5], [26.5, 2.5], [23, 6.6], [-24, 6.6]], '#2a4a90', 0);
    g.fillStyle = '#e8483a'; g.fillRect(-26, 1.2, 53, 1.3);
    box(g, -20, -8, 38, 6, '#fffaf0'); box(g, -13, -13, 24, 5, '#f0ece4');
    g.fillStyle = '#4a78b8'; for (let i = -18; i < 16; i += 3.4) g.fillRect(i, -6.3, 2, 2.2);
    for (const x of [-8, 2]) { box(g, x, -21, 6, 8, '#f0b040'); box(g, x, -21, 6, 2.6, '#2a2a40', 0); }
    disc(g, -3, -25, 3, 'rgba(255,255,255,.7)'); disc(g, 1, -28, 2.2, 'rgba(255,255,255,.5)');
  },
  mound(g) {
    for (const [x, y, s] of [[-11, 6, 0.7], [12, 5, 0.8]]) { disc(g, x, y, 6 * s, '#a87a50', 0.7, 3.5 * s); disc(g, x, y - 0.5, 3 * s, '#4a3020', 0, 1.6 * s); }
    caveMouth(g, 0, 0, 1.5, '#b08a64');
  },
  crag(g) {
    peak(g, -14, 4, 18, 26); peak(g, 15, 2, 17, 30, '#847c90', '#aaa0b4', true); peak(g, 0, 10, 22, 34, '#8c8494', '#bcb2c0', true);
    caveMouth(g, 0, 9, 1.3, '#7c7488');
  },
  cave(g) { caveMouth(g, 0, 0, 1.4, '#7a80a8'); disc(g, 0, 1.5, 2.2, 'rgba(190,140,255,.55)'); },
  lavender(g) {
    plaza(g, 22, '#d8d0e4');
    for (let i = 0; i < 9; i++) { const x = -26 + (i % 3) * 5, y = 14 + ((i / 3) | 0) * 5; g.fillStyle = '#b8b0c8'; g.strokeStyle = INK; g.lineWidth = 0.5; g.beginPath(); g.roundRect(x, y, 3, 3.6, [1.5, 1.5, 0, 0]); g.fill(); g.stroke(); }
    town(g, [[4, () => center(g, -12, 4)], [8, () => mart(g, 14, 8)], H(g, 4, -8, 12, 9, 0x7a68b0, 0xe8e0f0), H(g, 2, 22, 10, 7, 0x8a70b8, 0xe8e0f0), H(g, 20, 22, 8, 7, 0x6a60a0, 0xe8e0f0),
      T(g, -24, -8, 5, 'dusk'), T(g, -14, -16, 4.5, 'dusk', 1), T(g, 26, -4, 4.5, 'dusk')]);
  },
  tower(g) { pagoda(g, 0, 12, 16, 5, 0x6a58a0, 0xd8d0e8); },
  safari(g) {
    g.strokeStyle = '#8a6038'; g.lineWidth = 1.6; g.setLineDash([5, 2]); g.beginPath(); g.ellipse(0, 0, 44, 30, 0, 0.62 * Math.PI, 2.38 * Math.PI); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 26; i++) { const a = (0.62 + (i / 25) * 1.76) * Math.PI; disc(g, Math.cos(a) * 44, Math.sin(a) * 30, 1.5, '#6a4428'); }
    for (const [x, y, s, i] of [[-28, -8, 5, 0], [14, -14, 5.5, 1], [26, 4, 5, 0], [8, 12, 4, 1], [-26, 14, 4, 1], [-4, -18, 4, 0]]) tree(g, x, y, s, 'savanna', i);
    house(g, 6, 34, 14, 8, 0x6a9a48, 0xf0e0c0);
  },
  fuchsia(g) {
    plaza(g, 22, '#eadcc8');
    town(g, [[-2, () => { house(g, 8, -2, 20, 12, 0xc8508a, 0xf0e0d0, { mark: '#ffd447', h: 6 }); }], [12, () => center(g, -16, 12)], [16, () => mart(g, 18, 16)],
      H(g, -16, -6, 10, 8, 0x8a5a9a), H(g, 0, 22, 10, 7, 0xd8709a), T(g, 26, -4, 4.5, 'blossom'), T(g, -28, 2, 4, 'green')]);
  },
  ice(g) {
    peak(g, -10, 8, 14, 22, '#8ab8d8', '#d8f0ff', true); peak(g, 16, 16, 11, 17, '#8ab8d8', '#d8f0ff', true);
    caveMouth(g, -10, 8, 1, '#a8d0e8');
  },
  cinnabar(g) {
    // volcano behind the town
    g.save(); g.translate(14, -22); g.scale(0.9, 0.9);
    shadow(g, 8, 10, 26, 8);
    poly(g, [[-26, 10], [-8, -16], [8, -16], [26, 10]], '#7a5a58', 1);
    poly(g, [[-24.5, 9.5], [-7.5, -15.5], [-1, -15.5], [-4, 9.5]], '#a07a70', 0);
    disc(g, 0, -16, 8, '#ff8a30', 0.8, 2.6); disc(g, 0, -16, 5, '#ffd060', 0, 1.4);
    g.strokeStyle = '#ff7a2a'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(3, -14); g.lineTo(6, -8); g.lineTo(4, -3); g.lineTo(9, 3); g.stroke();
    for (const [x, y, r, a] of [[2, -23, 4.5, 0.75], [7, -29, 5.5, 0.6], [14, -34, 6, 0.45], [22, -37, 5, 0.3]]) disc(g, x, y, r, `rgba(240,232,230,${a})`);
    g.restore();
    town(g, [[14, () => gym(g, 14, 16, 0xd84a30)], [18, () => center(g, -10, 20)], [28, () => mart(g, 6, 30)], H(g, -16, 4, 11, 8, 0x8a90a8), T(g, 34, 18, 4.5, 'palm'), T(g, -26, 24, 4.5, 'palm'), T(g, 36, 0, 4, 'palm')]);
  },
  plant(g) {
    for (const x of [5, 11]) { box(g, x - 2, -16, 4, 18, '#a8a8b4'); box(g, x - 2, -14, 4, 3, '#d8483a', 0); disc(g, x + 2, -19, 3, 'rgba(230,230,240,.8)'); }
    block(g, -2, 8, 22, 12, 0xc8c4b8, 0x7a8090);
    poly(g, [[0, -3], [-6, 3], [-2.5, 3], [-4, 7.5], [2, 1.5], [-1.5, 1.5]], '#ffd447', 0.7);
  },
  mansion(g) {
    house(g, 0, 8, 20, 12, 0x6a4a50, 0xb8a898, { h: 10, win: '#3a2a30' });
    house(g, -8, 8, 7, 8, 0x5a3a44, 0xa89888, { h: 15, win: '#ffb050' });
    poly(g, [[2, -8], [7, -9], [8, -4], [4, -4]], '#2a2030', 0);
  },
  indigo(g) {
    plaza(g, 30, '#dcd8e8');
    g.fillStyle = '#c8c0d8'; for (let i = 0; i < 4; i++) g.fillRect(-6, 14 + i * 3, 12, 1.6);
    shadow(g, 8, 12, 30, 7);
    box(g, -24, -6, 48, 18, '#f0ecf6', 1);
    g.fillStyle = 'rgba(60,60,120,.18)'; g.fillRect(6, -6, 18, 18);
    for (let i = -20; i <= 20; i += 6.6) box(g, i - 1, -4, 2.4, 16, '#ffffff', 0.4);
    box(g, -4, 2, 8, 10, '#4a3a80', 0.6);
    poly(g, [[-28, -6], [28, -6], [20, -16], [-20, -16]], '#5a50b0', 1);
    poly(g, [[-26, -7], [0, -7], [0, -15], [-19.5, -15]], '#7a70d0', 0);
    box(g, -10, -24, 20, 9, '#f0ecf6', 0.9);
    poly(g, [[-13, -24], [13, -24], [0, -34]], '#5a50b0', 1);
    disc(g, 0, -27.5, 2.2, '#ffd447', 0.5);
    for (const s of [-1, 1]) { g.strokeStyle = INK; g.lineWidth = 0.9; g.beginPath(); g.moveTo(s * 20, -14); g.lineTo(s * 20, -26); g.stroke(); poly(g, [[s * 20, -26], [s * 20 + 7, -24], [s * 20, -21.5]], '#e8483a', 0.5); }
  },
  town(g, id) {
    const R = rng(seedOf(id)); plaza(g, 20);
    town(g, [[0, () => center(g, -8, 2)], [10, () => mart(g, 10, 10)], ...[0, 1, 2].map((i) => H(g, -14 + i * 14, -10 + R() * 4, 9, 7, [0xc8553a, 0x4a7a4a, 0xc07a30][i]))]);
  },
  dungeon(g) { caveMouth(g, 0, 0, 1.5); },
};

export function landmark(g, art, x, z, id, s = 1) {
  g.save(); g.translate(x, z); g.scale(s, s); g.lineJoin = 'round';
  (ART[art] || ART.dungeon)(g, id);
  g.restore();
}

export function gatehouse(g, x, z, ang) {
  g.save(); g.translate(x, z); g.rotate(ang);
  g.fillStyle = 'rgba(20,30,60,.3)'; g.fillRect(-3, -7, 9, 17);
  box(g, -4, -8, 8, 16, '#c8452e'); g.fillStyle = '#e06a4a'; g.fillRect(-3.5, -7.5, 3.5, 15);
  g.restore();
}
