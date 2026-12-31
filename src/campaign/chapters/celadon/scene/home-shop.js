import { F, PI, TAU, Q, seg, part, mix, archPts, curve, sag, FONT } from '../../../../hd/rooms/civic/kit.js';
import { C, ball, ballGeo, emblem } from '../../../../hd/rooms/civic/props.js';
import { gem } from '../../../../hd/rooms/civic/exhibits.js';
import * as P from '../../../../hd/rooms/civic/paint.js';

// Fixtures, goods and signage of the Celadon Department Store. Fixtures face +Z.

export const JADE = 0x2f8a78, JADE_D = 0x1f6458, MINT = 0xbfe4d4, GOLD = 0xe6b04e, MARBLE = 0xf4ece0, INK = 0x34364a, WALNUT = 0x8a5438;
export const RAINBOW = [0xf0605a, 0xf8a040, 0xf8d040, 0x68c068, 0x50a8e8, 0x9a70d8];
export const STONES = [0xff6a30, 0x40a0ff, 0xffd030, 0x50d060, 0xb0a0ff];
const serif = { font: FONT.serif, weight: 700 };

export const DEPT = {
  mart: { name: "TRAINER'S MARKET", short: 'MARKET', main: 0x3478dc, dark: 0x2856b0, pale: 0xdce8f8, css: '#2f6fd0', css2: '#5a9af0', floor: '#cfd9e6' },
  stones: { name: 'EVOLUTION STONES', short: 'STONES', main: 0x4a3a8a, dark: 0x2e2658, pale: 0xe4dcf4, css: '#3a2e78', css2: '#6a58b8', floor: '#d6cde0' },
  tms: { name: 'TM CORNER', short: 'TM CORNER', main: 0xd8507a, dark: 0xa83a62, pale: 0xf8e0e8, css: '#c84470', css2: '#f07aa0', floor: '#ecd6d6' },
  drinks: { name: 'REFRESHMENTS', short: 'DRINKS', main: 0xf08a3a, dark: 0xc8642a, pale: 0xfce8d0, css: '#e8762a', css2: '#f8b050', floor: '#f0dcc0' },
};

// ---------------------------------------------------------------- signage
export function deptSign(B, d, w = 640, h = 110, label = d.name) {
  return B.A.add(w, h, (g, W, H) => {
    P.fill(g, W, H, P.grad(g, 0, 0, 0, H, [d.css2, d.css]));
    g.strokeStyle = '#f8dc90'; g.lineWidth = 4; g.strokeRect(9, 9, W - 18, H - 18);
    P.text(g, label, W / 2, H / 2 + 4, H * 0.62, '#fff8e8', { ...serif, max: W * 0.86, spacing: 0.06, shadow: 'rgba(20,10,40,.4)' });
  }, 'sign' + label + w);
}
export function title(g, w, h) {
  P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#2f8a78', '#1c5e54']));
  g.strokeStyle = '#e8bc60'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 2; g.strokeRect(22, 22, w - 44, h - 44);
  P.text(g, 'CELADON DEPARTMENT STORE', w / 2, h / 2 + 5, h * 0.6, '#fbe6a8', { ...serif, max: w * 0.9, spacing: 0.08, shadow: 'rgba(0,30,25,.5)' });
}
export function directory(g, w, h) {
  P.fill(g, w, h, '#fbf4e4');
  g.fillStyle = '#1f6458'; g.fillRect(0, 0, w, h * 0.2);
  P.text(g, 'DIRECTORY', w / 2, h * 0.105, h * 0.13, '#fbe6a8', { ...serif, max: w * 0.86, spacing: 0.08 });
  const rows = [[DEPT.mart, 180], [DEPT.stones, 0], [DEPT.tms, 225], [DEPT.drinks, 315], [{ short: 'UPSTAIRS CLOSED', css: '#8a8494' }, null]];
  rows.forEach(([d, a], i) => {
    const y = h * (0.235 + i * 0.15), rh = h * 0.125;
    P.rr(g, w * 0.07, y, w * 0.86, rh, rh * 0.3, d.css);
    P.text(g, d.short, w * (a === null ? 0.5 : 0.44), y + rh * 0.54, rh * 0.62, '#fff', { font: FONT.sans, weight: 800, max: w * (a === null ? 0.76 : 0.58), spacing: 0.04 });
    if (a === null) return;
    g.save(); g.translate(w * 0.83, y + rh / 2); g.rotate((a * PI) / 180); g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(rh * 0.34, 0); g.lineTo(0, -rh * 0.3); g.lineTo(0, -rh * 0.1); g.lineTo(-rh * 0.32, -rh * 0.1); g.lineTo(-rh * 0.32, rh * 0.1); g.lineTo(0, rh * 0.1); g.lineTo(0, rh * 0.3); g.fill(); g.restore();
  });
}
function gem2d(g, x, y, r, c) {
  const pts = [[-0.6, -0.8], [0.6, -0.8], [1, -0.25], [0, 1], [-1, -0.25]].map(([a, b]) => [x + a * r, y + b * r]);
  const poly = (p, col) => { g.fillStyle = col; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.fill(); };
  poly(pts, c); poly([pts[0], pts[1], [x + 0.4 * r, y - 0.25 * r], [x - 0.4 * r, y - 0.25 * r]], 'rgba(255,255,255,.45)');
  poly([[x - 0.4 * r, y - 0.25 * r], [x + 0.4 * r, y - 0.25 * r], pts[3]], 'rgba(255,255,255,.18)'); poly([pts[2], pts[3], [x + 0.4 * r, y - 0.25 * r]], 'rgba(0,0,40,.2)');
}
function disc2d(g, x, y, r, c) {
  P.circ(g, x, y, r, c);
  g.fillStyle = 'rgba(255,255,255,.4)'; for (const a of [0.3, 3.44]) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, a + 0.6); g.fill(); }
  P.circ(g, x, y, r * 0.38, '#f4f0f8'); P.circ(g, x, y, r * 0.14, '#5a4a68');
}
function can2d(g, x, y, r, c) {
  P.rr(g, x - r * 0.5, y - r, r, r * 2, r * 0.18, c); P.rr(g, x - r * 0.42, y - r * 1.08, r * 0.84, r * 0.16, 4, '#d8dce4');
  P.circ(g, x, y, r * 0.36, '#fff8d8'); P.circ(g, x, y, r * 0.28, '#ffd040');
  g.strokeStyle = '#fff8d8'; g.lineWidth = r * 0.05; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - Math.cos(i) * r * 0.28, y - Math.sin(i) * r * 0.28); g.lineTo(x + Math.cos(i) * r * 0.28, y + Math.sin(i) * r * 0.28); g.stroke(); }
}
export function poster(key) {
  const d = DEPT[key];
  const [head, sub, draw] = {
    mart: ['ULTRA BALL', 'For the big catch', (g, x, y, r) => P.ball2d(g, x, y, r, '#3a3a48')],
    stones: ['EVOLVE', 'Rare stones within', (g, x, y, r) => { gem2d(g, x - r * 0.8, y + r * 0.4, r * 0.55, '#50b0ff'); gem2d(g, x + r * 0.8, y + r * 0.4, r * 0.55, '#ffd040'); gem2d(g, x, y - r * 0.1, r * 0.85, '#ff7040'); }],
    tms: ['NEW MOVES', 'Teach your team', (g, x, y, r) => { disc2d(g, x - r * 0.6, y + r * 0.3, r * 0.7, '#50a8e8'); disc2d(g, x + r * 0.6, y + r * 0.3, r * 0.7, '#68c068'); disc2d(g, x, y - r * 0.2, r * 0.85, '#f8c040'); }],
    drinks: ['LEMONADE', 'Ice cold & fresh', (g, x, y, r) => can2d(g, x, y, r, '#f05a6a')],
  }[key];
  return (g, w, h) => {
    P.fill(g, w, h, P.grad(g, 0, 0, w, h, [d.css2, d.css]));
    P.circ(g, w / 2, h * 0.52, w * 0.4, 'rgba(255,255,255,.2)');
    draw(g, w / 2, h * 0.52, w * 0.24);
    P.text(g, head, w / 2, h * 0.14, 44, '#fff', { max: w * 0.84, shadow: 'rgba(20,20,60,.35)' });
    P.rr(g, w * 0.12, h * 0.82, w * 0.76, h * 0.11, 16, '#fff'); P.text(g, sub, w / 2, h * 0.878, 24, d.css, { font: FONT.sans, weight: 700, max: w * 0.68 });
    P.sparkle(g, w * 0.14, h * 0.34, 13, '#fff'); P.sparkle(g, w * 0.86, h * 0.7, 10, '#fff');
  };
}
/** Stained-glass fanlight in the colours of the Rainbow Badge. */
export function fanlight(g, w, h) {
  P.fill(g, w, h, '#fdf0d0');
  const cx = w / 2, cy = h, R = w / 2;
  RAINBOW.forEach((c, i) => { g.fillStyle = P.css(c); g.beginPath(); g.arc(cx, cy, R * (1 - i * 0.09), PI, 0); g.fill(); });
  g.fillStyle = P.grad(g, 0, h * 0.4, 0, h, ['#bfe6f8', '#fff4d8']); g.beginPath(); g.arc(cx, cy, R * 0.46, PI, 0); g.fill();
  g.fillStyle = '#ffd860'; g.beginPath(); g.arc(cx, cy, R * 0.2, PI, 0); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6;
  for (let i = 1; i < 12; i++) { const a = PI + (i / 12) * PI; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke(); }
}
export function mat(g, w, h) {
  P.fill(g, w, h, '#1f6458'); g.strokeStyle = '#e8bc60'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
  RAINBOW.forEach((c, i) => { g.fillStyle = P.css(c); g.fillRect(30 + i * ((w - 60) / 6), h - 34, (w - 60) / 6, 10); });
  P.text(g, 'WELCOME', w / 2, h * 0.45, h * 0.42, '#fbe6a8', { ...serif, max: w * 0.8, spacing: 0.1 });
}
function vendHead(B, label, c) { return B.A.add(300, 64, P.sign(label, { bg: c, edge: null, shadow: 'rgba(0,0,0,.25)', size: 0.7, spacing: 0.04 }), 'vh' + label); }
function menu(g, w, h) {
  P.fill(g, w, h, '#34443e'); g.strokeStyle = '#e8bc60'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
  [['FRESH WATER', '#80c8f8'], ['SODA POP', '#f890b0'], ['LEMONADE', '#f8e060']].forEach(([t, c], i) => {
    const y = h * (0.24 + i * 0.26); P.circ(g, w * 0.14, y, h * 0.07, c);
    P.text(g, t, w * 0.24, y + 2, h * 0.15, '#fff8e8', { font: FONT.sans, weight: 700, align: 'left', max: w * 0.66 });
  });
}

// ---------------------------------------------------------------- goods
const GOODS = {
  potion: (c) => part('hpotion' + c, (K) => {
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.07, 0, 0.8], [0.085, 0.04], [0.085, 0.2], [0.04, 0.27]], 8, { crease: 0 });
    K.m(0xffffff); K.lathe(0, 0, 0, [[0.088, 0.08], [0.088, 0.16]], 8);
    K.m(0xf4f4f8, F.gloss); K.box(0, 0.31, 0.02, 0.07, 0.09, 0.13, { b: 0 });
  }),
  bottle: (c) => part('hbottle' + c, (K) => {
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.06, 0, 0.8], [0.07, 0.03], [0.07, 0.22], [0.03, 0.3], [0.03, 0.34], [0, 0.34]], 8, { crease: 0.2 });
    K.m(0xfff8e8); K.lathe(0, 0, 0, [[0.073, 0.09], [0.073, 0.18]], 8);
  }),
  can: (c) => part('hcan' + c, (K) => {
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.065, 0, 0.8], [0.07, 0.02], [0.07, 0.2], [0.06, 0.22]], 8);
    K.m(0xffffff); K.lathe(0, 0, 0, [[0.073, 0.08], [0.073, 0.14]], 8);
    K.m(0xd0d4dc, F.metal); K.lathe(0, 0.22, 0, [[0.06, 0], [0, 0]], 8);
  }),
  box: (c) => part('hbox' + c, (K) => {
    K.m(c); K.box(0, 0.17, 0, 0.24, 0.34, 0.16, { b: 0, skip: 'yz', ao: 0.25 });
    K.m(0xfff8ec); K.face([[-0.09, 0.08, 0.083], [0.09, 0.08, 0.083], [0.09, 0.24, 0.083], [-0.09, 0.24, 0.083]], [0, 0, 1]);
    K.m(mix(c, 0x302040, 0.3)); K.face([[0, 0.1, 0.086], [0.06, 0.16, 0.086], [0, 0.22, 0.086], [-0.06, 0.16, 0.086]], [0, 0, 1]);
  }),
  jar: (c) => part('hjar' + c, (K) => {
    K.m(0xf8f4ec, F.gloss); K.lathe(0, 0, 0, [[0.09, 0, 0.8], [0.1, 0.03], [0.1, 0.2]], 8);
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.105, 0.19], [0.105, 0.26], [0, 0.27]], 8); K.lathe(0, 0, 0, [[0.103, 0.06], [0.103, 0.14]], 8);
  }),
  bag: (c) => part('hbag' + c, (K) => {
    K.m(c, F.gloss); K.puff(0, 0.17, 0, 0.26, 0.34, 0.14, 0.45, 8);
    K.m(0xfff0c0); K.ball(0, 0.17, 0.065, 0.07, 0.07, 0.02, 8, 4, { ao: 0 });
  }),
  ball: (c) => part('hball' + c, (K) => { K.m(0xe8ecf4); K.cyl(0, 0, 0, 0.08, 0.1, 0.04, 8, { b: 0 }); K.push(0, 0.14, 0, 0, -0.25, 0, 0.8); K.stamp(ballGeo(c)); K.pop(); }),
};
const WIDTH = { potion: 0.22, bottle: 0.19, can: 0.18, box: 0.28, jar: 0.25, bag: 0.3, ball: 0.27 };
const STOCK = [
  ['ball', [0xe8483c, 0x3a78e0, 0x3a3a48]], ['potion', [0xa878e0, 0xf08a40, 0xf070a8]], ['can', [0x50b070, 0xf0c040, 0x60a8e8]],
  ['box', [0xf06a50, 0x4aa0d8, 0xf0b030, 0x70c070]], ['bottle', [0x70c8f0, 0xf8e070, 0xf09060]], ['jar', [0xe85050, 0x5080e0, 0xf0c030, 0x60b060]], ['bag', [0xf0a040, 0x90c850, 0xd870b0, 0x60b0c8]],
];
export function good(K, type, c, x, y, z, ry = 0, s = 1) { K.push(x, y, z, ry, 0, 0, s); K.stamp(GOODS[type](c)); K.pop(); }
function stock(K, x0, x1, y, z, kind, depth = 1) {
  const [type, cols] = STOCK[kind % STOCK.length], w = WIDTH[type], n = Math.floor((x1 - x0) / w), off = x0 + (x1 - x0 - n * w) / 2 + w / 2;
  const run = Math.max(2, Math.ceil(n / cols.length));
  for (let i = 0; i < n; i++) {
    if (K.R() < 0.04) continue;
    for (let d = 0; d < depth; d++) good(K, type, cols[Math.floor(i / run) % cols.length], off + i * w, y, z - d * 0.2, K.rnd(-0.1, 0.1));
  }
}

/** Brilliant-cut stone resting on y. */
export function jewel(K, x, y, z, r, c, k = 1.25) {
  K.push(x, y, z, K.R() * 3, 0, 0, r);
  K.stamp(part('jewel' + c + k, (J) => {
    J.e(c, k, F.soft);
    for (let i = 0; i < 8; i++) { const f = [1.25, 0.75, 1.0, 0.6, 1.15, 0.8, 0.95, 0.7][i]; J.lathe(0, 0, 0, [[0.05, 0, 0.5 * f], [1, 0.85, f], [1, 0.95, f], [0.6, 1.35, 1.35 * f], [0, 1.35, 1.5]], 1, { a0: (i / 8) * TAU, arc: TAU / 8, crease: 2 }); }
  }));
  K.pop();
}
/** A cluster of crystals on a velvet cushion. */
export function cluster(K, x, y, z, s, c) {
  K.m(0x6a5a8a, F.cloth); K.puff(x, y + 0.04 * s, z, 0.42 * s, 0.1 * s, 0.36 * s, 0.5, 10);
  gem(K, x, y + 0.06 * s, z, 0.08 * s, 0.36 * s, c, 0, 0, 1.6);
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; gem(K, x + Math.cos(a) * 0.08 * s, y + 0.06 * s, z + Math.sin(a) * 0.07 * s, 0.05 * s, (0.18 + (i % 2) * 0.07) * s, c, Math.sin(a) * 0.5, -Math.cos(a) * 0.5, 1.4); }
}
/** TM disc standing in the XY plane, centred on the origin. */
export const discGeo = (c, r = 0.16, hi = false) => part(`tm${c}${r}${hi}`, (K) => {
  const n = hi ? 40 : seg(14, 10), t = r * 0.06;
  K.push(0, 0, 0, 0, PI / 2);
  K.m(c, F.gloss); K.lathe(0, -t, 0, [[r * 0.36, 0], [r, 0], [r, t * 2], [r * 0.36, t * 2]], n);
  K.m(0xf4f4fa, F.gloss); K.lathe(0, -t * 0.8, 0, [[r * 0.14, 0], [r * 0.38, 0], [r * 0.38, t * 1.6], [r * 0.14, t * 1.6]], n);
  K.m(0x2a2438); K.lathe(0, -t * 0.5, 0, [[0, 0], [r * 0.15, 0], [r * 0.15, t], [0, t]], 8);
  K.e(mix(c, 0xffffff, 0.6), 1.1, F.soft);
  for (const a of [0.4, 3.54]) for (const s of [1, -1]) K.lathe(0, s * t * 1.15, 0, s > 0 ? [[r * 0.95, 0], [r * 0.42, 0]] : [[r * 0.42, 0], [r * 0.95, 0]], 2, { a0: a, arc: 0.5 });
  K.pop();
});
export function disc(K, x, y, z, c, s = 1, rx = 0, ry = 0) { K.push(x, y, z, ry, rx, 0, s); K.stamp(discGeo(c)); K.pop(); }

export function giftBox(K, x, y, z, s, c, rib = GOLD, ry = 0) {
  K.push(x, y, z, ry);
  K.m(c, F.gloss); K.box(0, s * 0.4, 0, s, s * 0.8, s, { b: 0.02, ao: 0.2, skip: 'y' });
  K.m(mix(c, 0xffffff, 0.15), F.gloss); K.box(0, s * 0.82, 0, s * 1.08, s * 0.2, s * 1.08, { b: 0.02 });
  K.m(rib, F.cloth); K.box(0, s * 0.465, 0, s * 0.18, s * 0.93, s * 1.1, { b: 0, skip: 'y' }); K.box(0, s * 0.465, 0, s * 1.1, s * 0.93, s * 0.18, { b: 0, skip: 'y' });
  for (const d of [-1, 1]) K.ball(d * s * 0.14, s, 0, s * 0.15, s * 0.1, s * 0.08, 8, 5);
  K.pop();
}
export function shopBag(K, x, y, z, c = JADE, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  K.m(c, 0, 'cloth'); K.box(0, 0.2, 0, 0.38, 0.4, 0.18, { b: 0.015, ao: 0.2 });
  K.m(GOLD, F.metal); K.torus(0, 0.4, 0, 0.1, 0.012, 8, 4, PI); K.box(0, 0.22, 0.092, 0.14, 0.1, 0.01, { b: 0 });
  K.pop();
}
export function hat(K, x, y, z, c, band = GOLD, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(c, F.cloth, 'cloth'); K.lathe(0, 0, 0, [[0.1, 0], [0.26, 0.01], [0.26, 0.03], [0.14, 0.05], [0.13, 0.16], [0.08, 0.2], [0, 0.2]], 16);
  K.m(band, F.cloth); K.lathe(0, 0, 0, [[0.145, 0.05], [0.14, 0.1]], 16);
  K.pop();
}
function register(K, x, y, z, c = 0x5a6480) {
  K.push(x, y, z, PI);
  K.m(c, F.gloss); K.block(0, 0, 0, 0.55, 0.13, 0.45, 0.06);
  K.m(0xe8ecf4, F.gloss); K.rbox(0, 0.18, 0.05, 0.46, 0.09, 0.32, 0.3); K.box(0, 0.32, -0.14, 0.07, 0.28, 0.07);
  K.m(c, F.gloss); K.box(0, 0.47, -0.14, 0.42, 0.27, 0.06);
  K.e(0x80e0c0, 1.1, F.soft); K.box(0, 0.47, -0.14, 0.35, 0.2, 0.07, { b: 0 });
  K.pop();
}

// ---------------------------------------------------------------- counters
function plinth(K, w, d, h, body, fx = F.gloss, layer = 'plain', kick = INK) {
  K.m(kick, F.gloss); K.block(0, 0, 0, w - 0.1, 0.12, d - 0.1, 0.15);
  K.m(body, fx, layer); K.block(0, 0.1, 0, w, h - 0.1, d, 0.2, { seg: 4, ks: 0.95 });
}
function top(K, w, d, h, c = MARBLE) { K.m(c, F.marble); K.block(0, h, 0, w + 0.12, 0.1, d + 0.12, 0.24, { seg: 4, b: 0.035 }); return h + 0.1; }

export const COUNTER = {
  mart(B, w, d) {
    const K = B.K, D = DEPT.mart;
    plinth(K, w, d, 0.9, D.main, F.gloss, 'plain', D.dark);
    K.m(0xf6f6f2, F.gloss); K.block(0, 0.42, 0, w + 0.03, 0.12, d + 0.03, 0.21, { seg: 4, b: 0.01 });
    K.m(GOLD, F.metal); K.block(0, 0.84, 0, w + 0.04, 0.05, d + 0.04, 0.21, { seg: 4, b: 0.01 });
    const y = top(K, w, d, 0.9);
    emblem(K, 0, 0.5, d / 2, 0.3, 0.06);
    for (const s of [-1, 1]) { K.m(0x6aa4f0, F.gloss); K.panel(s * 1.4, 0.3, d / 2, 1.3, 0.16, 0.03, 0.08); K.panel(s * 1.4, 0.7, d / 2, 1.3, 0.12, 0.03, 0.06); }
    register(K, -1.0, y, -0.05);
    K.m(0xffc040, F.gloss); K.block(1.55, y, 0.05, 1.3, 0.08, 0.55, 0.06);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ball(K, 1.1 + i * 0.3, y + 0.19, -0.08 + j * 0.26, 0.11, [0xe8483c, 0x3a78e0, 0x3a3a48, 0xf0b030][i]);
    for (let i = 0; i < 3; i++) good(K, 'potion', [0xa878e0, 0xf08a40, 0xf070a8][i], -2.1 + i * 0.24, y, 0.15);
    shopBag(K, 0.6, y, 0.1, 0x3a78dc, 0.3, 0.9);
  },
  stones(B, w, d) {
    const K = B.K, D = DEPT.stones, h = 0.68, gh = 0.42;
    plinth(K, w, d, h, D.dark, F.gloss);
    K.m(GOLD, F.metal); K.block(0, h - 0.06, 0, w + 0.06, 0.08, d + 0.06, 0.22, { seg: 4, b: 0.02 }); K.block(0, 0.14, 0, w + 0.03, 0.04, d + 0.03, 0.21, { seg: 4, b: 0.01 });
    for (let i = -3; i <= 3; i++) { K.m(D.main, F.gloss); K.panel(i * 0.66, 0.4, d / 2, 0.5, 0.34, 0.02, 0.05, { b: 0.01 }); K.m(GOLD, F.metal); K.rbox(i * 0.66, 0.4, d / 2 + 0.03, 0.12, 0.12, 0.02, 0, 0, PI / 4, { b: 0 }); }
    K.m(0x241c48, F.cloth, 'cloth'); K.box(0, h + 0.03, 0, w - 0.2, 0.03, d - 0.1, { b: 0 });
    const a = w / 2 - 0.1, b = d / 2 - 0.04, y0 = h + 0.02, y1 = y0 + gh;
    K.m(GOLD, F.metal);
    for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) K.box(-a + (i * a) / 2, (y0 + y1) / 2, s * b, 0.035, gh, 0.035, { b: 0 });
    for (const s of [-1, 1]) { K.box(0, y1, s * b, a * 2, 0.04, 0.04, { b: 0 }); K.box(s * a, y1, 0, 0.04, 0.04, b * 2, { b: 0 }); B.glass([[-a, y0, s * b], [a, y0, s * b], [a, y1, s * b], [-a, y1, s * b]]); B.glass([[s * a, y0, -b], [s * a, y0, b], [s * a, y1, b], [s * a, y1, -b]]); }
    const n = 10;
    for (let i = 0; i < n; i++) {
      const x = -a + 0.25 + (i / (n - 1)) * (a * 2 - 0.5), c = STONES[i % 5], z = (i % 2 ? 0.1 : -0.1);
      K.m(0x8a78c0, F.cloth); K.cyl(x, y0, z, 0.13, 0.11, 0.08 + (i % 3) * 0.03, 10);
      jewel(K, x, y0 + 0.05 + (i % 3) * 0.03, z, 0.16, c, 1.6);
      B.pool(x, y0 + 0.03, z, 0.35, 0.35, c, 0.5);
    }
    // showpieces under domes at both ends
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.5);
      K.m(GOLD, F.metal); K.cyl(x, y1, 0, 0.26, 0.24, 0.05, 16);
      cluster(K, x, y1 + 0.04, 0, 0.9, s > 0 ? STONES[1] : STONES[0]);
      B.G.c = [0.8, 0.9, 1]; B.G.lathe(x, y1 + 0.05, 0, [[0.24, 0], [0.24, 0.3], [0.2, 0.42], [0.12, 0.5], [0, 0.53]], 16);
      K.m(GOLD, F.metal); K.ball(x, y1 + 0.6, 0, 0.035);
    }
    giftBox(K, 1.2, y1 + 0.02, 0.05, 0.26, D.main, GOLD, 0.3);
  },
  tms(B, w, d) {
    const K = B.K, D = DEPT.tms;
    plinth(K, w, d, 0.9, 0xfaf4f6, F.gloss, 'plain', D.dark);
    K.m(D.main, F.gloss); K.block(0, 0.1, 0, w + 0.03, 0.2, d + 0.03, 0.21, { seg: 4, b: 0.01 });
    RAINBOW.forEach((c, i) => { K.e(c, 1.2); K.box(0, 0.36 + i * 0.075, d / 2 + 0.005, w - 0.5, 0.05, 0.02, { b: 0 }); });
    const y = top(K, w, d, 0.9, 0x4a4060);
    register(K, 1.0, y, -0.05, D.dark);
    // spinner rack
    const sx = -1.7;
    K.m(C.steel, F.metal); K.cyl(sx, y, 0, 0.2, 0.16, 0.05, 14); K.cyl(sx, y, 0, 0.025, 0.025, 0.95, 6);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + j * 0.6; disc(K, sx + Math.cos(a) * 0.2, y + 0.25 + j * 0.28, Math.sin(a) * 0.2, RAINBOW[(i + j * 2) % 6], 0.75, -0.15, PI / 2 - a); }
    K.m(D.main, F.gloss); K.ball(sx, y + 1.0, 0, 0.08);
    // browsing tray
    K.m(D.main, F.gloss); K.block(-0.85, y, 0.1, 0.8, 0.1, 0.4, 0.04);
    for (let i = 0; i < 6; i++) disc(K, -1.15 + i * 0.12, y + 0.2, 0.1, RAINBOW[i], 0.8, 0, 1.2);
    K.m(D.dark, F.gloss); K.block(1.85, y, 0, 0.8, 0.06, 0.5, 0.05);
    for (let i = 0; i < 2; i++) { disc(K, 1.67 + i * 0.36, y + 0.25, 0, RAINBOW[i * 4 + 1], 1.05, -0.3); K.m(GOLD, F.metal); K.box(1.67 + i * 0.36, y + 0.09, 0.05, 0.14, 0.06, 0.1, { b: 0.01 }); }
  },
  drinks(B, w, d) {
    const K = B.K, D = DEPT.drinks;
    plinth(K, w, d, 0.9, 0xfff4e0, F.gloss, 'plain', D.dark);
    const n = 16;
    for (let i = 0; i < n; i++) { K.m(i % 2 ? D.main : 0xfff8ec, F.gloss); K.box(-w / 2 + 0.2 + ((i + 0.5) * (w - 0.4)) / n, 0.5, d / 2 + 0.01, (w - 0.4) / n, 0.7, 0.03, { b: 0 }); }
    K.m(C.steel, F.metal); K.rod([-w / 2 + 0.2, 0.2, d / 2 + 0.14], [w / 2 - 0.2, 0.2, d / 2 + 0.14], 0.03, 0.03, 6, { bottom: true });
    const y = top(K, w, d, 0.9, 0x7ad0c0);
    // soda fountain
    K.m(C.steel, F.metal); K.block(-1.6, y, -0.1, 1.1, 0.12, 0.45, 0.05); K.block(-1.6, y, -0.25, 1.0, 0.75, 0.2, 0.05);
    [0x70c8f0, 0xf870a0, 0xf8d040].forEach((c, i) => {
      const x = -1.92 + i * 0.32;
      K.e(c, 1.0, F.soft); K.cyl(x, y + 0.4, -0.08, 0.12, 0.13, 0.36, 12);
      K.m(C.steel, F.metal); K.cyl(x, y + 0.76, -0.08, 0.14, 0.1, 0.06, 12); K.cyl(x, y + 0.3, -0.05, 0.03, 0.02, 0.1, 6);
    });
    // glasses and a pyramid of cans
    for (let i = 0; i < 3; i++) {
      const x = 0.75 + i * 0.24, c = [0xf8d040, 0xf870a0, 0x80d890][i];
      K.e(c, 0.95, F.soft); K.cyl(x, y, 0.18, 0.06, 0.075, 0.2, 10); K.m(0xffffff); K.rod([x, y + 0.15, 0.18], [x + 0.05, y + 0.32, 0.18], 0.01, 0.01, 4);
      K.m(0xf8e060, F.gloss); K.disc(x - 0.06, y + 0.21, 0.18, 0.045, 0.015, 10);
    }
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) good(K, 'can', [0xf05a6a, 0x50a8e8, 0x68c068][r], 1.75 + (i + r * 0.5) * 0.17, y + r * 0.22, 0.05, 0, 1.1);
    // menu stand
    B.at(-0.75, y + 0.25, 0.15, 0.2, () => { K.m(GOLD, F.metal); K.panel(0, 0, -0.03, 0.5, 0.4, 0.03, 0.03, { back: true }); B.decal(B.A.add(240, 190, menu, 'menu'), 0, 0, 0.005, 0.45, 0.35, 1, 0.9); }, -0.3);
  },
};

// ---------------------------------------------------------------- wall fixtures
export const SHELVES = {
  mart(B, w, d) {
    const K = B.K, D = DEPT.mart, bays = Math.max(1, Math.round(w / 2.75)), bw = w / bays, rows = 5, rh = 0.52, h = 0.25 + rows * rh, dd = Math.min(d, 0.8), z = -d / 2 + dd / 2;
    const names = ['POKÉ BALLS', 'MEDICINE', 'SUPPLIES', 'VITAMINS'], kinds = [[0, 0, 0, 0, 0], [1, 1, 5, 1, 1], [3, 2, 6, 3, 2], [5, 4, 5, 4, 6]];
    K.push(0, 0, z);
    K.m(D.dark); K.box(0, 0.12, 0, w, 0.24, dd, { b: 0.02, skip: 'y' });
    K.m(D.pale); K.box(0, h / 2, -dd / 2 + 0.04, w, h, 0.08, { b: 0, ao: 0.35, skip: 'y' });
    for (let b = 0; b <= bays; b++) { K.m(D.main, F.gloss); K.box(-w / 2 + 0.06 + (b * (w - 0.12)) / bays, h / 2, 0, 0.12, h, dd, { b: 0.03, ao: 0.25, skip: 'y' }); }
    K.m(0xf6f6f2, F.gloss); K.box(0, h + 0.06, 0.02, w, 0.12, dd + 0.06, { b: 0.03 });
    K.m(D.main, F.gloss); K.box(0, h + 0.36, -0.1, w, 0.5, dd - 0.2, { b: 0.04 });
    K.m(GOLD, F.metal); K.box(0, h + 0.62, dd / 2 - 0.2, w, 0.06, 0.06, { b: 0.01 });
    for (let b = 0; b < bays; b++) {
      const cx = -w / 2 + (b + 0.5) * bw;
      for (let i = 0; i < rows; i++) {
        const y = 0.27 + i * rh;
        K.m(0xf6f6f2); K.box(cx, y, 0, bw - 0.1, 0.05, dd - 0.08, { b: 0, skip: 'z' });
        K.m(0x8cc4f4); K.box(cx, y - 0.01, dd / 2 - 0.03, bw - 0.1, 0.08, 0.03, { b: 0 });
        stock(K, cx - bw / 2 + 0.12, cx + bw / 2 - 0.12, y + 0.025, dd / 2 - 0.2, kinds[b % 4][i], Q > 0.8 && i < 3 ? 2 : 1);
      }
    }
    K.pop();
    for (let b = 0; b < bays; b++) B.decal(deptSign(B, D, 400, 80, names[b % 4]), -w / 2 + (b + 0.5) * bw, h + 0.36, z + dd / 2 - 0.195, Math.min(2.1, bw - 0.3), 0.42, 1, 1.0);
  },
  stones(B, w, d) {
    const K = B.K, D = DEPT.stones, bays = Math.max(1, Math.round(w / 2.2)), bw = w / bays, base = 0.9, h = 3.1, z0 = -d / 2, zf = d / 2 - 0.1;
    K.m(D.dark, F.gloss); K.box(0, base / 2, -0.05, w, base, d - 0.1, { b: 0.02, ao: 0.3, skip: 'y' });
    K.m(0x1c1838, F.cloth); K.box(0, (base + h) / 2, z0 + 0.05, w, h - base, 0.1, { b: 0 });
    K.m(MARBLE, F.marble); K.box(0, base + 0.03, -0.03, w, 0.07, d - 0.04, { b: 0.02 });
    K.m(D.main, F.gloss); K.box(0, h + 0.3, -0.05, w, 0.6, d - 0.1, { b: 0.04 });
    K.m(GOLD, F.metal); K.box(0, h + 0.02, zf, w, 0.06, 0.06, { b: 0.01 }); K.box(0, h + 0.6, zf, w, 0.06, 0.06, { b: 0.01 });
    for (let b = 0; b <= bays; b++) {
      const x = -w / 2 + 0.1 + (b * (w - 0.2)) / bays;
      K.m(D.main, F.gloss); K.box(x, (base + h) / 2, -0.05, 0.2, h - base, d - 0.1, { b: 0.03 });
      K.m(GOLD, F.metal); K.box(x, (base + h) / 2, zf + 0.01, 0.05, h - base - 0.2, 0.03, { b: 0 });
    }
    for (let b = 0; b < bays; b++) {
      const cx = -w / 2 + (b + 0.5) * bw, c = STONES[b % 5], iw = bw - 0.3;
      for (let j = 0; j < 2; j++) { K.m(D.main, F.gloss); K.panel(cx, 0.3 + j * 0.36, zf, iw - 0.1, 0.28, 0.03, 0.04, { b: 0.01 }); K.m(GOLD, F.metal); K.box(cx, 0.3 + j * 0.36, zf + 0.05, 0.3, 0.04, 0.04, { b: 0 }); }
      B.halo(cx, 2.0, z0 + 0.12, iw * 0.6, 1.2, c, 0.7);
      for (let r = 0; r < 3; r++) {
        const y = base + 0.07 + r * 0.7;
        if (r) { B.glass([[cx - iw / 2, y, z0 + 0.1], [cx + iw / 2, y, z0 + 0.1], [cx + iw / 2, y, zf - 0.05], [cx - iw / 2, y, zf - 0.05]]); K.m(GOLD, F.metal); K.box(cx, y, zf - 0.05, iw, 0.03, 0.03, { b: 0 }); }
        if (r === 1) { cluster(K, cx, y, 0, 1.5, c); for (const o of [-1, 1]) jewel(K, cx + o * iw * 0.34, y + 0.02, 0.1, 0.15, c, 1.6); }
        else for (let i = -1; i <= 1; i++) {
          const x = cx + i * iw * 0.31, ph = 0.1 + (i === 0 ? 0.1 : 0);
          K.m(0xe8e0f4, F.marble); K.cyl(x, y, 0.05, 0.14, 0.12, ph, 10);
          if ((r + b + i) % 2) jewel(K, x, y + ph, 0.05, 0.19, c, 1.6); else gem(K, x, y + ph, 0.05, 0.11, 0.38, c, 0, 0.1 * i, 1.6);
        }
      }
      K.e(0xfff0d8, 1.4); K.box(cx, h - 0.03, zf - 0.12, iw - 0.2, 0.03, 0.05, { b: 0 });
      jewel(K, cx, h + 0.14, zf + 0.02, 0.14, c, 1.4);
    }
  },
  tms(B, w, d) {
    const K = B.K, D = DEPT.tms, bays = Math.max(1, Math.round(w / 2.5)), bw = w / bays, base = 0.8, h = 3.3, z0 = -d / 2, zf = d / 2 - 0.15;
    K.m(D.dark, F.gloss); K.box(0, base / 2, -0.05, w, base, d - 0.1, { b: 0.03, ao: 0.3, skip: 'y' });
    K.m(0xfaf4f6, F.gloss); K.box(0, base + 0.03, -0.03, w, 0.07, d - 0.04, { b: 0.02 });
    K.m(0x5a4a78); K.box(0, (base + h) / 2, z0 + 0.05, w, h - base, 0.1, { b: 0 });
    for (let b = 0; b <= bays; b++) { K.m(D.main, F.gloss); K.box(-w / 2 + 0.08 + (b * (w - 0.16)) / bays, (base + h) / 2, -0.08, 0.16, h - base, d - 0.16, { b: 0.04 }); }
    K.m(D.main, F.gloss); K.box(0, h + 0.1, -0.06, w, 0.2, d - 0.1, { b: 0.05 });
    K.e(0xff90c0, 1.3); K.box(0, h - 0.02, zf - 0.05, w - 0.2, 0.04, 0.05, { b: 0 });
    for (let b = 0; b < bays; b++) {
      const cx = -w / 2 + (b + 0.5) * bw, iw = bw - 0.3;
      for (let j = -1; j <= 1; j++) { K.m(D.main, F.gloss); K.panel(cx + j * iw / 3, 0.42, zf + 0.05, iw / 3 - 0.1, 0.5, 0.03, 0.05, { b: 0.01 }); K.m(GOLD, F.metal); K.disc(cx + (j * iw) / 3, 0.55, zf + 0.08, 0.04, 0.03, 8); }
      const cols = Math.floor(iw / 0.54), rows = 4;
      for (let r = 0; r < rows; r++) {
        const y = base + 0.1 + r * 0.6;
        K.m(0xfaf4f6, F.gloss); K.box(cx, y, z0 + 0.3, iw, 0.04, 0.4, { b: 0 });
        for (let i = 0; i < cols; i++) disc(K, cx - ((cols - 1) * 0.54) / 2 + i * 0.54, y + 0.27, z0 + 0.36, RAINBOW[(r * 2 + (i >> 1) + b * 3) % 6], 1.5, -0.15);
      }
    }
  },
};

/** A row of vending machines. */
export function vending(B, w, d) {
  const K = B.K, n = Math.max(1, Math.round(w / 1.25)), mw = w / n;
  const kinds = [['WATER', 0x3a90e0, '#2f80d0', 'bottle', [0x70c8f0, 0xa0e0ff]], ['SODA POP', 0xe8507a, '#d84070', 'can', [0xf870a0, 0x80d890, 0xb080f0]], ['LEMONADE', 0xf0b020, '#e09a10', 'can', [0xf8d840, 0xf8a040]], ['BERRY MIX', 0x58b060, '#48a050', 'bottle', [0x90e0a0, 0xe86080, 0x8070e0]]];
  for (let i = 0; i < n; i++) {
    const [label, c, css, type, cols] = kinds[i % 4], x = -w / 2 + (i + 0.5) * mw, bw = mw - 0.08, h = 2.7, zf = d / 2;
    K.m(c, F.gloss);
    K.box(x, h / 2, -d / 2 + 0.1, bw, h, 0.2, { b: 0.03 });
    K.box(x - bw / 2 + 0.05, h / 2, 0, 0.1, h, d, { b: 0.03 }); K.box(x + bw / 2 - 0.17, h / 2, 0, 0.34, h, d, { b: 0.03 });
    K.box(x, 0.4, 0, bw, 0.8, d, { b: 0.03, ao: 0.25 }); K.box(x, h - 0.22, 0, bw, 0.44, d, { b: 0.04 });
    B.decal(vendHead(B, label, css), x, h - 0.22, zf + 0.005, bw - 0.14, (bw - 0.14) * 0.213, 1, 1.1);
    const x0 = x - bw / 2 + 0.1, x1 = x + bw / 2 - 0.34, iw = x1 - x0;
    K.e(0xd8f0ff, 1.05, F.soft); K.face([[x0, 0.8, -d / 2 + 0.21], [x1, 0.8, -d / 2 + 0.21], [x1, h - 0.44, -d / 2 + 0.21], [x0, h - 0.44, -d / 2 + 0.21]], [0, 0, 1]);
    for (let r = 0; r < 4; r++) {
      const y = 0.82 + r * 0.36;
      K.m(0xd0dce8); K.box((x0 + x1) / 2, y, 0.05, iw, 0.03, d - 0.3, { b: 0 });
      for (let j = 0; j < 4; j++) good(K, type, cols[(r + (j >> 1)) % cols.length], x0 + ((j + 0.5) * iw) / 4, y + 0.015, zf - 0.18, 0, type === 'can' ? 1.15 : 0.9);
    }
    B.glass([[x0, 0.8, zf - 0.03], [x1, 0.8, zf - 0.03], [x1, h - 0.44, zf - 0.03], [x0, h - 0.44, zf - 0.03]]);
    const px = x + bw / 2 - 0.17;
    K.m(0x2e3040, F.gloss); K.panel(px, 1.5, zf, 0.24, 0.8, 0.02, 0.04, { b: 0.005 });
    K.e(0x80f0c0, 1.3); K.box(px, 1.78, zf + 0.025, 0.16, 0.1, 0.01, { b: 0 });
    for (let j = 0; j < 6; j++) { K.e(RAINBOW[(j + i) % 6], 1.3); K.box(px + (j % 2 ? 0.05 : -0.05), 1.6 - (j >> 1) * 0.1, zf + 0.03, 0.07, 0.06, 0.02, { b: 0 }); }
    K.m(C.steel, F.metal); K.box(px, 1.22, zf + 0.03, 0.04, 0.1, 0.02, { b: 0 });
    K.m(0x24242e); K.panel((x0 + x1) / 2, 0.42, zf, iw - 0.1, 0.26, 0.02, 0.05, { b: 0.005 });
    K.m(C.steel, F.metal); K.box((x0 + x1) / 2, 0.57, zf + 0.02, iw - 0.06, 0.04, 0.04, { b: 0 });
    B.pool(x, 0.03, zf + 0.7, 0.9, 0.9, mix(c, 0xffffff, 0.4), 0.3);
  }
}

// ---------------------------------------------------------------- architecture
export function wallRun(K, len, h, full = true) {
  K.m(0xe4d8c4, F.marble); K.box(0, 0.6, 0.05, len, 1.2, 0.1, { b: 0, ao: 0.3, skip: 'yz' });
  K.m(JADE_D, F.marble); K.box(0, 0.12, 0.11, len, 0.24, 0.05, { b: 0.02 });
  K.m(MARBLE, F.marble); K.box(0, 1.22, 0.08, len, 0.1, 0.18, { b: 0.03 });
  if (!full) return;
  K.m(GOLD, F.metal); K.box(0, 1.36, 0.03, len, 0.04, 0.05, { b: 0 });
  K.m(MARBLE, F.marble);
  K.box(0, h - 0.8, 0.1, len, 0.18, 0.2, { b: 0.04 });
  K.box(0, h - 0.16, 0.2, len, 0.32, 0.42, { b: 0.06, ao: 0.3 });
  K.m(JADE, 0, 'plaster'); K.box(0, h - 0.52, 0.08, len, 0.42, 0.16, { b: 0.02 });
  K.m(GOLD, F.metal); K.box(0, h - 0.52, 0.17, len, 0.05, 0.03, { b: 0 });
  K.e(0xffe8c0, 1.3); K.box(0, h - 0.92, 0.12, len, 0.04, 0.08, { b: 0 });
}
/** Flat pilaster on the wall plane. */
export function pilaster(K, x, h, w = 0.6) {
  K.m(MARBLE, F.marble); K.box(x, (h - 0.9) / 2, 0.1, w, h - 0.9, 0.2, { b: 0.03, ao: 0.2, skip: 'yz' });
  K.m(0xd8ccb8, F.marble); for (const o of [-0.15, 0, 0.15]) K.box(x + o, (h - 0.9) / 2 + 0.3, 0.205, 0.05, h - 3, 0.01, { b: 0 });
  K.m(MARBLE, F.marble); K.box(x, 0.25, 0.14, w + 0.16, 0.5, 0.28, { b: 0.03 }); K.box(x, h - 1.05, 0.15, w + 0.2, 0.3, 0.3, { b: 0.04 });
  K.m(GOLD, F.metal); K.box(x, h - 1.25, 0.12, w + 0.06, 0.08, 0.24, { b: 0.01 });
}
/** Tiered crystal chandelier hanging with its crown at y. */
export function chandelier(B, x, y, z, r = 1, hang = 1.2) {
  const K = B.K, n = seg(12, 8);
  K.m(GOLD, F.metal); K.cyl(x, y, z, 0.03, 0.03, hang, 6, { top: false });
  K.lathe(x, y - 1.3 * r, z, [[0, 0], [0.08, 0.15], [0.16, 0.35], [0.08, 0.55], [0.12, 0.8], [0.05, 1.0], [0.04, 1.3]].map(([a, b]) => [a * r, b * r]), 12);
  [[1, -0.85, n], [0.62, -0.4, Math.round(n * 0.66)]].forEach(([k, dy, m], t) => {
    const R = r * k, yy = y + dy * r;
    K.m(GOLD, F.metal); K.ring(x, yy, z, R, 0.022, seg(36, 20), 5);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + t; K.tube(curve([[x, yy - 0.1, z], [x + Math.cos(a) * R * 0.5, yy - 0.25 * r, z + Math.sin(a) * R * 0.5], [x + Math.cos(a) * R, yy, z + Math.sin(a) * R]], 6), 0.02, 4); }
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R;
      K.m(0xfff8ec); K.cyl(px, yy, pz, 0.03, 0.03, 0.16, 6);
      K.e(0xffd890, 2.0); K.ball(px, yy + 0.23, pz, 0.05, 0.08, 0.05, 6, 4, { ao: 0 });
      K.e(0xe8f4ff, 1.25, F.soft);
      const b = a + PI / m, len = 0.25 + (i % 2) * 0.15;
      K.lathe(x + Math.cos(b) * R, yy - len * r, z + Math.sin(b) * R, [[0, 0], [0.045, len * 0.4 * r], [0.01, len * r]], 4, { crease: 2 });
    }
  });
  K.e(0xe8f4ff, 1.4, F.soft); K.lathe(x, y - 1.75 * r, z, [[0, 0], [0.12 * r, 0.25 * r], [0, 0.45 * r]], 6, { crease: 2 });
}

/** Grand staircase climbing toward -Z inside a w x d footprint. */
export function staircase(B, w, d, rise = 2.6) {
  const K = B.K, n = 12, land = 0.7, run = (d - land) / n, st = rise / n, iw = w - 0.5, cx = -0.05;
  for (let i = 0; i < n; i++) {
    const z = d / 2 - (i + 0.5) * run, y = (i + 1) * st, flare = i < 3 ? (3 - i) * 0.06 : 0;
    K.m(i % 2 ? MARBLE : 0xece2d2, F.marble); K.box(cx, y / 2, z, iw + flare, y, run + 0.01, { b: 0.015, skip: 'yz', ao: 0.15 });
    K.m(0xb83a48, F.cloth, 'cloth'); K.box(cx, y + 0.008, z, iw * 0.62, 0.016, run, { b: 0, skip: 'y' }); K.box(cx, y - st / 2, z + run / 2 + 0.012, iw * 0.62, st, 0.012, { b: 0 });
    K.m(GOLD, F.metal); K.box(cx, y - st + 0.02, z + run / 2 + 0.025, iw * 0.66, 0.03, 0.03, { b: 0 });
    for (const s of [-1, 1]) { K.m(GOLD, F.cloth); K.box(cx + s * iw * 0.27, y + 0.018, z, 0.05, 0.006, run, { b: 0, skip: 'y' }); }
  }
  K.m(MARBLE, F.marble); K.box(cx, rise / 2, -d / 2 + land / 2, iw, rise, land, { b: 0.01, skip: 'yz' });
  K.m(0xb83a48, F.cloth, 'cloth'); K.box(cx, rise + 0.008, -d / 2 + land / 2, iw * 0.62, 0.016, land, { b: 0, skip: 'y' });
  // stringers and balustrades
  for (const s of [-1, 1]) {
    const x = cx + s * (iw / 2 + 0.08), z0 = d / 2 - 0.15, z1 = -d / 2 + land;
    K.push(x, 0, 0, -PI / 2); K.m(0xe4d8c4, F.marble);
    K.extrude([[d / 2, 0], [d / 2, 0.3], [z1, rise + 0.1], [-d / 2, rise + 0.1], [-d / 2, 0]], -0.1, 0.1, { b: 0.02 }); K.pop();
    if (s < 0) {
      K.push(x - 0.1, 0, 0, -PI / 2); K.m(JADE, 0, 'plaster');
      K.extrude([[0.2, 0.25], [0.2, 0.75], [z1, rise - 0.35], [-d / 2 + 0.2, rise - 0.35], [-d / 2 + 0.2, 0.25]], 0, 0.02, { back: false, b: 0 });
      K.m(GOLD, F.metal); K.disc(-d / 2 + 0.9, 1.0, 0.02, 0.3, 0.03, 20); K.m(JADE_D); K.disc(-d / 2 + 0.9, 1.0, 0.05, 0.22, 0.02, 20);
      K.pop();
    }
    const yAt = (z) => (z < z1 ? rise + 0.1 : 0.3 + ((d / 2 - z) / (d / 2 - z1)) * (rise - 0.2));
    K.m(GOLD, F.metal);
    const m = Math.round(16 * Math.max(0.6, Math.min(1, Q)));
    for (let i = 1; i < m; i++) { const z = z0 + ((-d / 2 + 0.1 - z0) * i) / m; K.cyl(x, yAt(z) - 0.02, z, 0.022, 0.022, 0.95, 5, { top: false }); }
    K.m(WALNUT, F.gloss, 'wood'); K.tube([[x, yAt(z0) + 0.95, z0], [x, yAt(z1) + 0.95, z1], [x, rise + 1.05, -d / 2]], 0.06, 8, { cap: true });
    // newel with a globe lamp
    K.m(MARBLE, F.marble); K.block(x, 0, z0, 0.4, 1.35, 0.4, 0.05);
    K.m(GOLD, F.metal); K.block(x, 1.35, z0, 0.46, 0.07, 0.46, 0.05); K.lathe(x, 1.42, z0, [[0.14, 0], [0.05, 0.1], [0.04, 0.3], [0.12, 0.38]], 10);
    K.e(0xffe0a8, 1.5); K.ball(x, 1.98, z0, 0.2, 0.2, 0.2, 14, 10, { ao: 0 });
  }
  // velvet rope across the foot
  for (const s of [-1, 1]) { K.m(GOLD, F.metal); K.lathe(cx + s * 0.8, st, d / 2 - 0.12, [[0.12, 0], [0.1, 0.04], [0.03, 0.1], [0.03, 0.8], [0.06, 0.85], [0, 0.92]], 8); }
  K.m(0x8a2a48, F.cloth); K.tube(sag([cx - 0.8, st + 0.8, d / 2 - 0.12], [cx + 0.8, st + 0.8, d / 2 - 0.12], 0.2, 10), 0.035, 6);
  B.at(cx, st + 0.62, d / 2 - 0.06, 0, () => {
    K.m(GOLD, F.metal); K.panel(0, 0, -0.03, 0.86, 0.36, 0.03, 0.04, { back: true });
    B.decal(B.A.add(240, 96, P.sign('CLOSED', { bg: '#1f6458', fg: '#fbe6a8', edge: '#e8bc60', shadow: null, ...serif, size: 0.6, spacing: 0.08 }), 'closed'), 0, 0, 0.005, 0.8, 0.32, 1, 0.95);
  }, -0.35);
  // doorway on the landing
  const ap = (ww, hh) => archPts(ww, hh, ww / 2, 14).map(([a, b]) => [cx + a, rise + b]);
  K.m(MARBLE, F.marble); K.extrude(ap(2.3, 2.75), -d / 2, -d / 2 + 0.14, { back: false, b: 0.04 });
  K.m(GOLD, F.metal); K.extrude(ap(1.95, 2.58), -d / 2 + 0.1, -d / 2 + 0.17, { back: false, b: 0.02 });
  K.e(0xffd8a0, 0.95, F.soft); K.extrude(ap(1.8, 2.5), -d / 2 + 0.1, -d / 2 + 0.19, { back: false, b: 0 });
  K.e(0xf0b880, 0.9, F.soft); for (let i = 0; i < 5; i++) K.box(cx, rise + 0.15 + i * 0.28, -d / 2 + 0.2, 1.6 - i * 0.2, 0.08, 0.02, { b: 0 });
  B.halo(cx, rise + 1.3, -d / 2 + 0.3, 1.8, 1.8, 0xffc880, 0.35);
}

export function directoryBoard(B) {
  const K = B.K;
  K.m(INK, F.gloss); K.block(0, 0, 0, 1.5, 0.1, 0.6, 0.12);
  K.m(JADE_D, F.gloss); K.block(0, 0.08, -0.05, 1.1, 0.6, 0.36, 0.08);
  K.m(GOLD, F.metal);
  for (const s of [-1, 1]) { K.cyl(s * 0.74, 0.08, 0, 0.05, 0.05, 1.2, 8); K.ball(s * 0.74, 1.34, 0, 0.09, 0.09, 0.09, 10, 6); }
  // tilted back so it reads from above and hides little behind it
  B.at(0, 1.2, 0, 0, () => {
    K.m(GOLD, F.metal); K.panel(0, 0, -0.06, 1.42, 1.62, 0.1, 0.1, { back: true });
    B.decal(B.A.add(320, 370, directory, 'dir'), 0, 0, 0.045, 1.28, 1.48, 1, 0.95);
    K.m(JADE, F.gloss); K.box(0, 0, -0.07, 1.3, 1.5, 0.02, { b: 0 });
  }, -0.75);
}

export function bench(K, w = 2.2, c = JADE) {
  K.m(c, F.cloth, 'cloth'); K.puff(0, 0.48, 0, w, 0.24, 0.75, 0.3);
  K.m(WALNUT, 0, 'wood'); K.box(0, 0.33, 0, w, 0.08, 0.72, { b: 0.02 });
  K.m(GOLD, F.metal); for (const a of [-1, 1]) for (const b of [-1, 1]) K.cyl(a * (w / 2 - 0.15), 0, b * 0.28, 0.03, 0.05, 0.32, 8, { top: false });
  for (let i = 0; i < 5; i++) K.ball(-w / 2 + 0.3 + (i * (w - 0.6)) / 4, 0.6, 0, 0.03, 0.012, 0.03, 6, 3);
}
