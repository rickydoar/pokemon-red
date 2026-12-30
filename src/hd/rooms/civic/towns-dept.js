import { Build, F, PI, TAU, Q, FONT, seg, cached, part, mesh, mount, setupRoom, addFloor, mul, curve, archPts, circlePts } from './kit.js';
import { C, ball, shell, sconce } from './props.js';
import { gem } from './exhibits.js';
import { particles } from './fx.js';
import * as P from './paint.js';
import * as Art from './towns-art.js';
import * as X from './towns-props.js';
import { townSurroundings } from './towns-out.js';
import { artSlots } from './towns-skin.js';

// Celadon Department Store: an upscale sales floor on the standard Mart footprint.
// Every collider matches the one in mart.js.

const HW = 7, HD = 5.5, H = 5.4, LIFT = 0.22, GX = 3.1, GZ = -0.4, PX = -2.7, PZ = 2.7;
const JADE = 0x2f7a68, JADE2 = 0x245e52, MINT = 0xb8dcc8, CREAM = 0xf8f0e2, ROSE = 0xb8445e, BLUSH = 0xf0b8c0, GOLD = X.GOLD, MARBLE = 0xf4eee4, WOOD = 0x8a5a3c;
const PASTEL = [0xf4a0b4, 0xa8d8c0, 0xf8d890, 0xa8c8f0, 0xd0b0ec, 0xf8b890];
const STONES = [0xff6030, 0x40a0ff, 0xffd030, 0x50d070, 0xb0a8d8];
const SERIF = Art.SERIF, SANS = { font: FONT.sans, weight: 700 };
const lo = Q < 0.6;

// ---------------------------------------------------------------- art
function title(g, w, h) {
  P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#2c7462', '#1c4c42']));
  g.strokeStyle = '#e8c070'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 2; g.strokeRect(20, 20, w - 40, h - 40);
  P.text(g, 'CELADON', w / 2, h * 0.42, h * 0.56, '#f8dc90', { ...SERIF, spacing: 0.22, max: w * 0.7, shadow: 'rgba(0,0,0,.35)' });
  P.text(g, 'DEPARTMENT STORE', w / 2, h * 0.78, h * 0.15, '#f4ecdc', { ...SANS, spacing: 0.45, max: w * 0.6 });
  for (const s of [-1, 1]) { const x = w / 2 + s * w * 0.41; X.RAINBOW.forEach((c, i) => { g.strokeStyle = P.css(c); g.lineWidth = 7; g.beginPath(); g.arc(x, h * 0.62, 62 - i * 8, PI, 0); g.stroke(); }); P.sparkle(g, x, h * 0.62, 14, '#f8dc90'); }
}
function directory(g, w, h) {
  P.fill(g, w, h, '#f8f0e0'); g.fillStyle = '#245e52'; g.fillRect(0, 0, w, 70);
  P.text(g, 'DIRECTORY', w / 2, 38, 44, '#f8dc90', { ...SERIF, spacing: 0.12 });
  ['ROOFTOP CAFÉ', 'APOTHECARY', 'GIFTS & STONES', 'DISC GALLERY', 'GRAND SALON'].forEach((s, i) => {
    const y = 104 + i * 52; P.circ(g, 44, y, 20, P.css(X.RAINBOW[4 - i])); P.text(g, String(5 - i), 44, y + 2, 24, '#fff', SANS);
    P.text(g, s, 80, y + 2, 25, '#3a4a44', { ...SANS, align: 'left', max: w - 100 }); g.fillStyle = 'rgba(160,130,80,.35)'; g.fillRect(20, y + 26, w - 40, 2);
  });
}
function fashion(bg, dress, word) {
  return (g, w, h) => {
    P.fill(g, w, h, bg);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(w / 2, h * 0.42, w * 0.38, 0, 7); g.fill();
    P.circ(g, w / 2, h * 0.24, 16, '#e8c0a0'); P.ell(g, w / 2, h * 0.2, 46, 10, dress); P.ell(g, w / 2, h * 0.18, 22, 16, dress);
    Art.poly(g, [[w / 2 - 18, h * 0.31], [w / 2 + 18, h * 0.31], [w / 2 + 10, h * 0.45], [w / 2 + 62, h * 0.74], [w / 2 - 62, h * 0.74], [w / 2 - 10, h * 0.45]], dress);
    g.fillStyle = '#e8c070'; g.fillRect(w / 2 - 12, h * 0.44, 24, 7);
    P.text(g, word, w / 2, h * 0.87, 40, '#3a4a44', { ...SERIF, spacing: 0.15, max: w * 0.85 });
  };
}
function upperFloor(g, w, h) {
  // glimpse of the gallery upstairs
  P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#f8e8c8', '#e8c8a0']));
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 120; P.rr(g, x, 30, 96, 110, 40, '#c8a070'); P.rr(g, x + 8, 38, 80, 102, 34, '#fff4dc');
    for (let j = 0; j < 3; j++) { g.fillStyle = '#c8a070'; g.fillRect(x + 12, 80 + j * 24, 72, 3); for (let k = 0; k < 4; k++) P.rr(g, x + 16 + k * 17, 66 + j * 24, 12, 14, 3, P.css(PASTEL[(i + j + k) % 6])); }
  }
  Art.halo(g, w / 2, 20, 160, '255,240,200', 0.8);
  g.fillStyle = '#b88a40'; g.fillRect(0, h - 44, w, 7); for (let x = 8; x < w; x += 22) g.fillRect(x, h - 40, 5, 40);
}

// ---------------------------------------------------------------- goods
const GOODS = {
  gift: (c, i) => part(`dg${c}${i % 2}`, (K) => X.gift(K, 0, 0, 0, 0.24, i % 2 ? 0.2 : 0.28, 0.2, c, i % 2 ? 0xfff8f0 : GOLD)),
  scent: (c, i) => part(`ds${c}${i % 3}`, (K) => X.perfume(K, 0, 0, 0, 1.35, c, i)),
  tonic: (c) => part('dt' + c, (K) => {
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.06, 0, 0.8], [0.075, 0.04], [0.075, 0.2], [0.03, 0.27], [0.03, 0.3]], 8, { crease: 0.2 });
    K.m(0xfff8ec); K.lathe(0, 0, 0, [[0.078, 0.08], [0.078, 0.16]], 8); K.m(GOLD, F.metal); K.cyl(0, 0.3, 0, 0.035, 0.035, 0.06, 6, { b: 0 });
  }),
  tin: (c) => part('dn' + c, (K) => {
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.1, 0, 0.8], [0.1, 0.24]], 10); K.m(GOLD, F.metal); K.lathe(0, 0, 0, [[0.106, 0.22], [0.106, 0.28], [0, 0.29]], 10); K.lathe(0, 0, 0, [[0.103, 0.08], [0.103, 0.14]], 10);
  }),
  orb: (c) => part('do' + c, (K) => { K.m(0x7a2a44, F.cloth); K.puff(0, 0.04, 0, 0.26, 0.08, 0.24, 0.4, 8); ball(K, 0, 0.19, 0, 0.12, c); }),
  disc: (c) => part('dd' + c, (K) => { K.m(WOOD); K.box(0, 0.02, 0, 0.2, 0.04, 0.1, { b: 0 }); K.m(c, F.metal); K.disc(0, 0.18, -0.01, 0.15, 0.02, 16, { b: 0, back: true }); K.m(0xf8f4ec, F.gloss); K.disc(0, 0.18, 0.01, 0.05, 0.005, 10, { b: 0 }); }),
  fold: (c) => part('df' + c, (K) => { for (let i = 0; i < 3; i++) { K.m(mul(c, 1 - i * 0.08), F.cloth, 'cloth'); K.puff(0, 0.045 + i * 0.085, 0, 0.36, 0.09, 0.28, 0.4, 8); } }),
  bag: (c) => part('db' + c, (K) => { K.m(c, F.gloss); K.puff(0, 0.12, 0, 0.32, 0.24, 0.13, 0.35, 10); K.m(mul(c, 0.7), F.gloss); K.torus(0, 0.23, 0, 0.09, 0.014, 8, 4, PI); K.m(GOLD, F.metal); K.box(0, 0.15, 0.068, 0.05, 0.04, 0.01, { b: 0 }); }),
};
const PITCH = { gift: 0.34, scent: 0.26, tonic: 0.22, tin: 0.28, orb: 0.36, disc: 0.38, fold: 0.46, bag: 0.44 };
const HUES = { gift: PASTEL, scent: [0xf08ab0, 0x80c8e8, 0xc0a0f0, 0xf8c870], tonic: [0xa878e0, 0xf08a60, 0x60b8a0], tin: [0x3a8a70, 0xc85a70, 0x4a6aa8], orb: [0xd8403a, 0x3a70d0, 0x3a3a48], disc: X.RAINBOW, fold: PASTEL, bag: [0xa8603a, 0x3a3a48, 0xc85a70, 0xe8d8c0] };
function stock(K, x0, x1, y, z, kind, shift = 0) {
  const w = PITCH[kind] * (lo ? 1.3 : 1), n = Math.max(1, Math.floor((x1 - x0) / w)), off = x0 + (x1 - x0 - n * w) / 2 + w / 2, cols = HUES[kind];
  for (let i = 0; i < n; i++) { K.push(off + i * w, y, z, K.rnd(-0.1, 0.1)); K.stamp(GOODS[kind](cols[(i + shift) % cols.length], i + shift)); K.pop(); }
}

// ---------------------------------------------------------------- fixtures
/** Arched display cabinet facing +Z. */
function vitrineWall(B, w, kinds, header, shift = 0) {
  const K = B.K, d = 0.6, h = 2.4;
  K.m(JADE2, F.gloss); K.box(0, 0.3, 0, w, 0.6, d, { ao: 0.3, skip: 'y' });
  const n = Math.round(w / 0.9);
  for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; K.m(JADE, F.gloss); K.panel(x, 0.3, d / 2, w / n - 0.16, 0.4, 0.02, 0.03, { b: 0.008 }); K.m(GOLD, F.metal); K.ball(x, 0.3, d / 2 + 0.03, 0.03); }
  K.m(MARBLE, F.marble); K.box(0, 0.63, 0.02, w + 0.06, 0.07, d + 0.06, { b: 0.02 });
  K.e(0xfff0dc, 0.92, F.soft); K.face([[-w / 2, 0.66, -d / 2 + 0.05], [w / 2, 0.66, -d / 2 + 0.05], [w / 2, h, -d / 2 + 0.05], [-w / 2, h, -d / 2 + 0.05]], [0, 0, 1], [0.85, 0.85, 1.05, 1.05]);
  K.m(JADE, F.gloss); for (const s of [-1, 1]) K.box(s * (w / 2), (h + 0.66) / 2, 0, 0.12, h - 0.66, d, { b: 0.02 });
  K.m(GOLD, F.metal); for (const s of [-1, 1]) K.box(s * (w / 2), (h + 0.66) / 2, d / 2 + 0.005, 0.04, h - 0.7, 0.02, { b: 0 });
  K.m(JADE, F.gloss); K.box(0, h + 0.1, 0, w + 0.2, 0.22, d + 0.1, { b: 0.03 });
  K.m(GOLD, F.metal); K.box(0, h + 0.23, 0, w + 0.26, 0.05, d + 0.14, { b: 0.01 });
  K.e(0xffe0a0, 1.5); K.box(0, h - 0.02, d / 2 - 0.1, w - 0.2, 0.03, 0.05, { b: 0 });
  for (let i = 0; i < 3; i++) {
    const y = 0.665 + i * 0.57;
    if (i) { K.m(0xe8f4f0, F.gloss); K.box(0, y - 0.02, -0.02, w - 0.1, 0.035, d - 0.12, { b: 0 }); K.m(GOLD, F.metal); K.box(0, y - 0.02, d / 2 - 0.08, w - 0.1, 0.04, 0.02, { b: 0 }); }
    stock(K, -w / 2 + 0.12, w / 2 - 0.12, y, 0.05, kinds[i % kinds.length], shift + i);
  }
  if (header) {
    K.m(GOLD, F.metal); K.extrude(archPts(w * 0.8, 0.6, 0.28, 12).map(([x, y]) => [x, y + h + 0.25]), 0.1, 0.18, { b: 0.02 });
    B.decalPoly(header, archPts(w * 0.8 - 0.1, 0.52, 0.25, 12).map(([x, y]) => [x, y + h + 0.29]), 0.185, 0, 1.1);
  }
}
const header = (B, s) => B.A.add(400, 104, (g, w, h) => { P.fill(g, w, h, '#fbf4e6'); P.text(g, s, w / 2, h * 0.64, 58, '#1c4c42', { ...SERIF, spacing: 0.06, max: w * 0.82 }); });

function mannequin(K, x, y, z, col, ry = 0, hat = CREAM) {
  K.push(x, y, z, ry);
  K.m(GOLD, F.metal); K.cyl(0, 0, 0, 0.22, 0.2, 0.04, 14); K.cyl(0, 0, 0, 0.02, 0.02, 0.6, 5);
  K.m(col, F.cloth, 'cloth');
  K.grid(seg(24, 12), 5, (u, v) => { const a = -u * TAU, r = (0.4 - v * 0.27) * (1 + 0.06 * Math.sin(a * 8) * (1 - v)); return [Math.cos(a) * r, 0.45 + v * 0.75, Math.sin(a) * r * 0.85, 0.8 + v * 0.25]; }, { two: true });
  K.lathe(0, 1.18, 0, [[0.13, 0], [0.16, 0.15], [0.18, 0.28], [0.15, 0.36], [0.06, 0.42]], 14, { crease: 0.2 });
  K.m(GOLD, F.metal); K.lathe(0, 1.17, 0, [[0.145, 0], [0.14, 0.06]], 14);
  K.m(0xf4ece0, F.gloss); K.cyl(0, 1.58, 0, 0.045, 0.04, 0.12, 8); K.ball(0, 1.8, 0, 0.11, 0.14, 0.12, 12, 8);
  for (const s of [-1, 1]) K.tube(curve([[s * 0.17, 1.52, 0], [s * 0.25, 1.3, 0.02], [s * 0.24, 1.08, 0.12]], 5), (t) => 0.04 - t * 0.015, 6, { cap: true });
  K.m(hat, F.cloth, 'cloth'); K.push(0, 1.9, 0, 0, 0.1, 0.15); K.lathe(0, 0, 0, [[0, 0], [0.26, 0], [0.26, 0.015], [0.12, 0.03], [0.11, 0.13], [0, 0.14]], 16); K.m(col); K.lathe(0, 0.03, 0, [[0.123, 0], [0.12, 0.04]], 16); K.pop();
  K.pop();
}
function shopBag(K, x, y, z, col, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s);
  K.m(col, F.gloss); K.box(0, 0.22, 0, 0.4, 0.44, 0.18, { b: 0.012, ao: 0.2 });
  K.m(GOLD, F.metal); K.box(0, 0.38, 0, 0.405, 0.03, 0.185, { b: 0 }); K.torus(0, 0.44, 0, 0.1, 0.012, 8, 4, PI);
  K.disc(0, 0.2, 0.09, 0.07, 0.005, 12, { b: 0 });
  K.pop();
}

function layout(T) {
  const B = new Build(77, HW, HD, [2048, 1024]), K = B.K, A = B.A;
  townSurroundings(B, 'cel'); artSlots(B, {});
  shell(B, H, { wall: 0xf2e6d4, cap: 0x5a8a7c, curb: JADE, curbTop: MARBLE, outer: 0xeee4d4, step: [2.8, 1.2] });

  // ---- art, largest first
  const tTitle = A.add(1100, 200, title), tDir = A.add(300, 370, directory), tUp = A.add(500, 160, upperFloor);
  const tView = A.add(300, 380, Art.view('cel', 3)), tView2 = A.add(360, 120, Art.view('cel', 8));
  const tF1 = A.add(200, 280, fashion('#f4c8d0', '#b8445e', 'SPRING')), tF2 = A.add(200, 280, fashion('#c8e4d4', '#2f7a68', 'SUMMER'));
  const tMat = A.add(360, 130, Art.doorMat({ ...T, main: 0x2f7a68, accent: 0xe8c070, short: 'CELADON' }, 'WELCOME'));
  const tDesk = A.add(440, 90, Art.label('CONCIERGE', '#245e52', '#f8dc90', { font: SERIF, edge: '#d8b060', spacing: 0.14 }));
  const tLift = A.add(300, 70, Art.label('ELEVATOR', '#245e52', '#f8dc90', { font: SERIF, spacing: 0.14 }));
  const tNew = A.add(400, 90, Art.label('RARE STONES', '#7a2a44', '#f8dc90', { font: SERIF, edge: '#d8b060', spacing: 0.1 }));

  // ---- walls
  const trim = (len, full) => {
    K.m(JADE, F.gloss); K.box(0, 0.55, 0.04, len, 1.1, 0.08, { b: 0, ao: 0.3, skip: 'yz' });
    K.m(GOLD, F.metal); K.box(0, 1.12, 0.07, len, 0.06, 0.14, { b: 0.015 });
    K.m(JADE2); K.box(0, 0.08, 0.09, len, 0.16, 0.04, { b: 0 });
    for (let x = -len / 2 + 0.6; x < len / 2 - 0.5; x += 1.2) { K.m(0x3a8a76, F.gloss); K.panel(x, 0.62, 0.08, 0.95, 0.66, 0.02, 0.03, { b: 0.008 }); }
    if (!full) return;
    if (!lo) { K.m(0xeadcc6); for (let x = -len / 2 + 0.3; x < len / 2; x += 0.6) K.face([[x - 0.12, 1.15, 0.005], [x + 0.12, 1.15, 0.005], [x + 0.12, H - 0.7, 0.005], [x - 0.12, H - 0.7, 0.005]], [0, 0, 1]); }
    K.m(CREAM, F.marble); K.box(0, H - 0.2, 0.16, len, 0.4, 0.32, { b: 0.05, ao: 0.25 }); K.box(0, H - 0.55, 0.08, len, 0.3, 0.16, { b: 0.02 });
    K.m(GOLD, F.metal); K.box(0, H - 0.72, 0.06, len, 0.06, 0.12, { b: 0.01 }); K.box(0, H - 0.42, 0.2, len, 0.04, 0.26, { b: 0 });
    if (!lo) { K.m(0xe4d6c0); for (let x = -len / 2 + 0.15; x < len / 2; x += 0.3) K.box(x, H - 0.5, 0.18, 0.14, 0.1, 0.08, { b: 0, skip: 'zY' }); }
  };
  B.at(0, 0, -HD, 0, () => trim(14, true));
  for (const s of [-1, 1]) {
    B.at(s * HW, 0, (-HD + 2.8) / 2, -s * PI / 2, () => trim(8.3, true));
    B.at(s * HW, 0, (2.8 + HD) / 2, -s * PI / 2, () => trim(2.7, false));
    X.column(K, s * (HW + 0.1), 2.8, H + 0.1, 0.3, MARBLE);
    K.m(MARBLE, F.marble); K.block(s * (HW + 0.2), 1.25, 4.2, 0.55, 0.2, 2.2, 0.08);
    for (let i = 0; i < 5; i++) K.flora.clump(s * (HW + 0.2), 1.58, 3.35 + i * 0.42, 0.28, 0.2, 0.3, { pal: 'cool', flowers: [i % 2 ? 0xf4a0b4 : 0xfff8f0], nf: 3, minY: -0.3 });
  }

  // ---- grand sign
  B.at(0.6, 0, -HD, 0, () => {
    K.m(GOLD, F.metal); K.panel(0, 4.1, 0.05, 5.6, 1.12, 0.3, 0.12, { b: 0.04 });
    B.decal(tTitle, 0, 4.1, 0.355, 5.4, 0.98, 1, 1.0);
    B.halo(0, 4.1, 0.03, 4, 1.2, 0xffd890, 0.25);
  });

  // ---- back wall cabinets
  [[-2.2, 'POKÉ BALLS', ['orb', 'orb', 'orb']], [0.6, 'REMEDIES', ['tonic', 'tonic', 'tin']], [3.4, 'PERFUMES', ['scent', 'gift', 'scent']]].forEach(([x, t, k], i) => B.at(x, 0, -HD + 0.42, 0, () => vitrineWall(B, 2.6, k, header(B, t), i)));
  B.rect(0.6, -5.1, 4.2, 0.45); B.blob(0.6, -5.0, 4.1, 0.3, 0.5, 0.4);

  // ---- elevator in the back-right corner
  B.at(5.85, 0, -HD + 0.1, 0, () => {
    K.m(MARBLE, F.marble); K.box(0, 1.6, 0.15, 2.1, 3.2, 0.3, { b: 0.04 });
    K.m(GOLD, F.metal); K.extrude(archPts(1.7, 2.9, 0.5, 14), 0.3, 0.36, { back: false });
    for (const s of [-1, 1]) {
      K.m(0xd8a850, F.metal); K.box(s * 0.37, 1.2, 0.37, 0.72, 2.4, 0.04, { b: 0.01 });
      K.m(0xb88838, F.metal); for (let i = 0; i < 3; i++) K.box(s * 0.37 + (i - 1) * 0.2, 1.2, 0.395, 0.05, 2.0, 0.02, { b: 0 });
      K.extrude(X.starPts(s * 0.37, 1.3, 0.22, 4, 0.5), 0.39, 0.42, { back: false, b: 0 });
    }
    K.m(CREAM); K.extrude(Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * PI) * 0.4, 2.48 + Math.sin((i / 12) * PI) * 0.3]), 0.36, 0.38, { back: false, b: 0 });
    K.m(C.ink); K.rbox(0.1, 2.58, 0.39, 0.03, 0.24, 0.01, 0, 0, -0.8, { b: 0 });
    K.m(GOLD, F.metal); K.box(0.95, 1.2, 0.32, 0.12, 0.3, 0.04); K.e(0xffd080, 1.6); K.ball(0.95, 1.25, 0.35, 0.03);
    X.plaque(B, 0, 3.5, 1.4, 0.33, tLift, GOLD, { fx: F.metal, mode: 1, z: -0.08 });
    K.m(ROSE, F.cloth, 'cloth'); K.box(0, 0.015, 0.55, 1.6, 0.03, 0.5, { b: 0 });
  });
  B.rect(5.85, -5.05, 1.0, 0.45); B.pool(5.85, 0.03, -4.4, 1.4, 1.0, 0xffd890, 0.3);
  // brass luggage cart in front of the elevator
  B.at(6.5, 0, -4.85, 0.3, () => {
    K.m(ROSE, F.cloth); K.block(0, 0.15, 0, 0.7, 0.08, 0.45, 0.05);
    K.m(GOLD, F.metal); for (const s of [-1, 1]) K.cyl(s * 0.33, 0.2, 0, 0.02, 0.02, 1.3, 5); K.torus(0, 1.5, 0, 0.33, 0.02, 12, 4, PI);
    K.m(C.ink); for (const s of [-1, 1]) for (const t of [-1, 1]) K.ball(s * 0.28, 0.08, t * 0.18, 0.07);
    X.trunk(K, 0, 0.23, 0, 0.55, 0.35, 0.36, 0x8a4a3a); X.gift(K, 0, 0.58, 0, 0.36, 0.28, 0.3, PASTEL[1], GOLD, 0.2);
  });

  // ---- right wall cabinets and gallery windows
  [[-2.6, ['gift', 'disc', 'disc']], [0.6, ['fold', 'bag', 'tin']]].forEach(([z, k], i) => { B.at(HW - 0.42, 0, z, -PI / 2, () => vitrineWall(B, 2.9, k, null, i * 2)); B.rect(HW - 0.4, z, 0.42, 1.5); B.blob(HW - 0.5, z, 0.3, 1.4, 0.5, 0.4); });
  B.at(HW, 0, -1.0, -PI / 2, () => {
    for (const x of [-1.7, 1.7]) { X.windowShape(B, x, 3.15, 2.4, 1.1, tUp, { shape: X.SHAPES.soft, frame: GOLD, fx: F.metal, t: 0.08, cols: 4, rows: 1, k: 1.05 }); }
    X.valance(K, -3.2, 3.2, 4.62, 0.3, ROSE, GOLD, 4, 0.22);
  });

  // ---- concierge counter
  K.m(0xd8ccb8, F.marble); K.box(-6.0, LIFT / 2, -1.5, 2.0, LIFT, 4.6, { b: 0, skip: 'y' });
  B.at(-4.75, 0, -1.5, PI / 2, () => {
    K.m(JADE2); K.block(0, 0, 0, 4.2, 0.12, 0.8, 0.2);
    K.m(JADE, F.gloss); K.block(0, 0.1, 0, 4.3, 0.74, 0.9, 0.25, { seg: 4 });
    if (!lo) { K.m(0x3c8c78, F.gloss); for (let x = -1.85; x <= 1.86; x += 0.185) K.cyl(x, 0.16, 0.45, 0.06, 0.06, 0.62, 6, { top: false }); }
    K.m(GOLD, F.metal); K.block(0, 0.12, 0, 4.34, 0.05, 0.94, 0.26, { seg: 4, b: 0.01 }); K.block(0, 0.78, 0, 4.34, 0.05, 0.94, 0.26, { seg: 4, b: 0.01 });
    K.m(MARBLE, F.marble); K.block(0, 0.83, 0, 4.5, 0.11, 1.1, 0.3, { seg: 4, b: 0.03 });
    K.m(GOLD, F.metal); K.disc(0, 0.47, 0.48, 0.27, 0.05, 28);
    B.decalPoly(A.add(128, 128, Art.crest(T, '#245e52', '#f8dc90')), circlePts(0.23, 24).map(([x, y]) => [x, y + 0.47]), 0.535);
    // brass register
    K.push(-0.95, 0.94, -0.05, PI);
    K.m(GOLD, F.metal); K.block(0, 0, 0, 0.6, 0.16, 0.5, 0.05); K.rbox(0, 0.26, 0.02, 0.52, 0.16, 0.4, 0.4); K.box(0, 0.45, -0.15, 0.5, 0.3, 0.14);
    K.m(CREAM); for (let i = 0; i < 12; i++) K.ball(-0.18 + (i % 6) * 0.072, 0.33 + (i > 5 ? -0.04 : 0.02), (i > 5 ? 0.12 : 0.0), 0.025, 0.02, 0.025, 6, 3);
    K.box(0, 0.68, -0.15, 0.36, 0.14, 0.08); K.m(JADE2); K.box(0, 0.68, -0.15, 0.28, 0.08, 0.09, { b: 0 });
    K.pop();
    // wrapped gifts and a lamp
    X.gift(K, 1.2, 0.94, 0.05, 0.4, 0.3, 0.34, BLUSH, 0xfff8f0, 0.2); X.gift(K, 1.2, 1.25, 0.05, 0.26, 0.2, 0.24, MINT, GOLD, -0.2); X.gift(K, 1.7, 0.94, 0.1, 0.3, 0.4, 0.3, JADE, GOLD, -0.3);
    shopBag(K, 0.4, 0.94, 0.15, CREAM, 0.3);
    K.m(GOLD, F.metal); K.cyl(-1.75, 0.94, 0, 0.12, 0.1, 0.04, 12); K.cyl(-1.75, 0.94, 0, 0.02, 0.02, 0.4, 5);
    K.m(0x3a9a70, F.gloss); K.push(-1.75, 1.36, 0, 0, 0, PI / 2); K.lathe(0, -0.2, 0, [[0.1, 0], [0.11, 0.2], [0.1, 0.4]], 8, { a0: PI, arc: PI }); K.pop();
    K.e(0xffe0a0, 1.5); K.box(-1.75, 1.35, 0, 0.34, 0.02, 0.14, { b: 0 });
    K.m(GOLD, F.metal); K.lathe(-0.2, 0.94, 0.2, [[0.09, 0], [0.09, 0.02], [0.07, 0.03], [0.06, 0.08], [0.02, 0.11], [0, 0.13]], 10);
  });
  for (const [z, d] of [[0.75, 0.5], [-3.75, 0.4]]) { K.m(JADE, F.gloss); K.block(-5.9, 0, z, 2.2, 0.83, d, 0.1); K.m(GOLD, F.metal); K.block(-5.9, 0.78, z, 2.23, 0.05, d + 0.03, 0.1, { b: 0.01 }); K.m(MARBLE, F.marble); K.block(-5.9, 0.83, z, 2.3, 0.11, d + 0.15, 0.12); }
  { const u = X.urn(K, -6.2, 0.94, 0.75, 0.5); X.bouquet(K, -6.2, u - 0.05, 0.75, 0.3, [0xf48aa8, 0xfff8f0, 0xf8c0d0], 12); }
  B.rect(-5.65, -1.45, 1.4, 2.5); B.blob(-5.6, -1.45, 1.3, 2.4, 0.5, 0.4);
  // mirrored back bar
  B.at(-HW + 0.25, 1.3, -1.5, PI / 2, () => {
    K.m(GOLD, F.metal); K.extrude(archPts(3.9, 2.1, 0.6, 14), -0.24, -0.16, { back: false });
    K.e(0xf4e4cc, 0.9, F.soft); K.extrude(archPts(3.7, 1.95, 0.55, 14).map(([x, y]) => [x, y + 0.06]), -0.16, -0.15, { back: false, b: 0 });
    for (let i = 0; i < 3; i++) { const w = i === 2 ? 3.0 : 3.5; K.m(MARBLE, F.marble); K.box(0, 0.1 + i * 0.55, 0, w, 0.05, 0.32, { b: 0.01 }); stock(K, -w / 2 + 0.05, w / 2 - 0.05, 0.125 + i * 0.55, 0.02, ['orb', 'tonic', 'scent'][i], i); }
  });
  B.at(-HW, 0, -1.5, PI / 2, () => X.plaque(B, 0, 3.95, 2.4, 0.49, tDesk, GOLD, { fx: F.metal, mode: 1 }));

  // ---- mannequins in the back-left corner, under a tall window
  K.m(MARBLE, F.marble); K.block(-5.6, 0, -4.95, 2.7, 0.25, 1.0, 0.2); K.m(GOLD, F.metal); K.block(-5.6, 0.2, -4.95, 2.74, 0.04, 1.04, 0.2, { b: 0 });
  mannequin(K, -6.35, 0.25, -5.0, ROSE, 0.4); mannequin(K, -5.55, 0.25, -5.05, JADE, 0.1, 0xf0d8a0); mannequin(K, -4.75, 0.25, -5.0, 0x6a78c8, -0.2, BLUSH);
  B.rect(-5.6, -4.9, 1.4, 0.6); B.blob(-5.6, -4.9, 1.2, 0.4, 0.4, 0.35);
  B.at(0, 0, -HD, 0, () => {
    X.windowShape(B, -5.35, 2.3, 1.9, 2.0, tView, { frame: CREAM, cols: 3, rows: 3, sill: false });
    X.valance(K, -6.7, -4.0, 4.62, 0.3, ROSE, GOLD, 3, 0.25);
  });
  B.at(-HW, 0, -4.5, PI / 2, () => X.picture(B, 0, 3.0, 1.0, 1.4, tF1, GOLD, { fx: F.metal, mat: CREAM, t: 0.06 }));
  B.at(-HW, 0, 1.7, PI / 2, () => { X.picture(B, 0.1, 2.25, 1.1, 1.36, tDir, GOLD, { fx: F.metal, t: 0.08 }); X.picture(B, 0.1, 3.85, 0.8, 1.12, tF2, GOLD, { fx: F.metal, t: 0.05 }); });
  B.at(0, 0, -HD, 0, () => { sconce(B, -2.75, 4.0, 0); sconce(B, 3.95, 4.0, 0); X.picture(B, 5.85, 4.2, 1.5, 0.5, tView2, GOLD, { fx: F.metal, t: 0.05 }); });

  // ---- island showcase of evolution stones
  B.at(GX, 0, GZ, 0, () => {
    K.m(JADE2); K.block(0, 0, 0, 2.9, 0.12, 1.1, 0.15);
    K.m(JADE, F.gloss); K.block(0, 0.1, 0, 3.0, 0.7, 1.16, 0.15);
    K.m(GOLD, F.metal); K.block(0, 0.78, 0, 3.08, 0.08, 1.22, 0.16);
    for (let i = -1; i <= 1; i++) { K.m(0x3c8c78, F.gloss); K.panel(i * 0.95, 0.45, 0.58, 0.8, 0.46, 0.02, 0.04, { b: 0.008 }); K.m(GOLD, F.metal); K.extrude(X.starPts(i * 0.95, 0.45, 0.13, 4, 0.4), 0.6, 0.62, { back: false, b: 0 }); }
    K.m(0x6a2440, F.cloth, 'cloth'); K.block(0, 0.86, 0, 2.9, 0.03, 1.06, 0.1, { b: 0 });
    K.m(0x7a2a4a, F.cloth, 'cloth'); K.block(0, 0.88, -0.1, 2.5, 0.16, 0.4, 0.08);
    STONES.forEach((c, i) => {
      const x = -1.0 + i * 0.5; K.m(GOLD, F.metal); K.cyl(x, 1.04, -0.1, 0.13, 0.1, 0.06, 10);
      gem(K, x, 1.08, -0.1, 0.1, 0.34, c, 0, 0, 1.35); gem(K, x + 0.08, 1.08, -0.08, 0.05, 0.18, c, 0, -0.5, 1.25); gem(K, x - 0.08, 1.08, -0.06, 0.05, 0.16, c, 0.2, 0.5, 1.25);
    });
    for (let i = 0; i < 8; i++) { const x = -1.2 + i * 0.343; K.m(CREAM, F.cloth); K.puff(x, 0.92, 0.32, 0.24, 0.07, 0.22, 0.4, 8); ball(K, x, 1.04, 0.32, 0.09, [0xd8403a, 0x3a70d0, 0x3a3a48, 0x8a50c8][i % 4]); }
    X.glassCase(B, 0, 0.86, 0, 2.96, 0.72, 1.12);
    K.m(GOLD, F.metal); for (const s of [-1, 1]) K.cyl(s * 0.6, 1.58, 0, 0.02, 0.02, 0.3, 5);
    K.panel(0, 2.08, -0.04, 1.9, 0.5, 0.08, 0.1, { back: true }); B.decal(tNew, 0, 2.08, 0.045, 1.78, 0.4, 0, 1.15);
  });
  B.rect(GX, GZ, 1.55, 0.62); B.blob(GX, GZ, 1.5, 0.6, 0.5, 0.4);
  B.pool(GX, 0.92, GZ, 1.6, 0.7, 0xffc8a0, 0.25);

  // ---- tiered rotunda
  K.m(JADE2); K.cyl(PX, 0, PZ, 0.82, 0.82, 0.1, seg(32, 20));
  K.m(JADE, F.gloss); K.cyl(PX, 0.1, PZ, 0.86, 0.86, 0.5, seg(32, 20), { k0: 0.8 });
  K.m(GOLD, F.metal); K.ring(PX, 0.16, PZ, 0.87, 0.025, seg(32, 20), 4);
  K.m(MARBLE, F.marble); K.cyl(PX, 0.6, PZ, 0.92, 0.92, 0.08, seg(32, 20));
  K.m(ROSE, F.cloth, 'cloth'); K.cyl(PX, 0.68, PZ, 0.52, 0.52, 0.32, seg(28, 16)); K.m(MARBLE, F.marble); K.cyl(PX, 1.0, PZ, 0.56, 0.56, 0.06, seg(28, 16));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; X.perfume(K, PX + Math.cos(a) * 0.74, 0.68, PZ + Math.sin(a) * 0.74, 1.5, PASTEL[i % 6], i); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ball(K, PX + Math.cos(a) * 0.4, 1.17, PZ + Math.sin(a) * 0.4, 0.11, X.RAINBOW[i], PI / 2 - a); }
  K.m(GOLD, F.metal); K.lathe(PX, 1.06, PZ, [[0.16, 0], [0.14, 0.04], [0.04, 0.12], [0.03, 0.45], [0.14, 0.55], [0.16, 0.6], [0, 0.58]], 12);
  B.circ(PX, PZ, 0.9); B.blob(PX, PZ, 0.4, 0.4, 0.8, 0.4);

  // ---- shopping bags by the door
  B.at(-4.6, 0, 4.7, 0.15, () => {
    K.m(WOOD, 0, 'wood'); K.block(0, 0, 0, 0.8, 0.4, 0.55, 0.05); K.m(GOLD, F.metal); K.block(0, 0.4, 0, 0.84, 0.04, 0.59, 0.05);
    shopBag(K, -0.17, 0.44, -0.1, JADE, 0.1); shopBag(K, 0.18, 0.44, 0.1, ROSE, -0.2, 0.9); shopBag(K, 0.15, 0.44, -0.14, CREAM, 0.3, 1.1);
  });
  B.rect(-4.6, 4.7, 0.4, 0.3); B.blob(-4.6, 4.7, 0.3, 0.2, 0.3, 0.35);

  // ---- patisserie and tea table
  B.at(4.6, 0, 4.3, -0.25, () => {
    K.m(GOLD, F.metal); for (const a of [-1, 1]) for (const b of [-1, 1]) K.cyl(a * 0.9, 0, b * 0.4, 0.03, 0.04, 0.75, 6);
    K.m(CREAM, F.cloth, 'cloth'); K.block(0, 0.4, 0, 2.0, 0.38, 1.0, 0.1); K.m(MARBLE, F.marble); K.block(0, 0.76, 0, 2.06, 0.06, 1.06, 0.1);
    K.m(BLUSH, F.cloth, 'cloth'); K.box(0, 0.825, 0, 0.7, 0.012, 1.08, { b: 0 }); K.box(0, 0.6, 0.545, 0.7, 0.45, 0.012, { b: 0 });
    X.cakeStand(K, -0.62, 0.82, -0.05, 1.35); X.teapot(K, 0.0, 0.83, -0.15, 1.5, 0xfbf6ee); X.teacup(K, -0.15, 0.83, 0.25, 1.5); X.teacup(K, 0.18, 0.83, 0.22, 1.5, BLUSH);
    // cake under a dome
    K.m(GOLD, F.metal); K.lathe(0.65, 0.82, 0, [[0.1, 0], [0.03, 0.05], [0.03, 0.15], [0.26, 0.18], [0, 0.19]], 14);
    K.m(0xf8e0c8); K.cyl(0.65, 1.01, 0, 0.18, 0.18, 0.16, 14); K.m(0xf4a0b4, F.gloss); K.cyl(0.65, 1.15, 0, 0.185, 0.185, 0.04, 14);
    K.m(0xe0404a, F.gloss); for (let i = 0; i < 6; i++) K.ball(0.65 + Math.cos(i * 1.05) * 0.12, 1.21, Math.sin(i * 1.05) * 0.12, 0.03);
    X.glassDome(B, 0.65, 1.0, 0, 0.25, 0.45);
  });
  B.rect(4.6, 4.3, 1.0, 0.5, -0.25); B.blob(4.6, 4.3, 0.9, 0.45, 0.4, 0.4);

  { const u = X.urn(K, -6.3, 0, 4.8, 1.05); X.topiary(K, -6.3, u, 4.8, 1.3, 2); B.circ(-6.3, 4.8, 0.45); B.blob(-6.3, 4.8, 0.15, 0.15, 0.4, 0.35); }
  { const u = X.urn(K, 6.4, 0, 3.4, 0.95); X.bouquet(K, 6.4, u - 0.1, 3.4, 0.5, [0xf48aa8, 0xfff8f0, 0xf8c0d0, 0xf8d890], 18); B.circ(6.4, 3.4, 0.4); B.blob(6.4, 3.4, 0.15, 0.15, 0.4, 0.35); }


  B.pool(GX, 0.03, GZ, 2.6, 1.8, 0xffd8a0, 0.18); B.pool(PX, 0.03, PZ, 2, 2, 0xffd8a0, 0.18);
  B.at(HW, 0, -1.0, -PI / 2, () => { sconce(B, 0, 3.75, 0); });

  K.m(JADE2, F.cloth, 'cloth'); K.block(0, 0, 4.7, 3.0, 0.03, 1.2, 0.12, { b: 0.01 });
  B.T.fx = 0; B.T.c = [1, 1, 1]; B.T.flatUV(tMat, 0, 0.034, 4.7, 2.8, 1.0);
  return B.finish();
}

export function buildDeptStore(A, T, kit) {
  const R = setupRoom(A, { sunDir: [0.35, 1.05, 0.6], sunColor: 0xffecd4, sunPower: 1.85, ambSky: [0.54, 0.52, 0.62], ambGround: [0.46, 0.4, 0.4], charFill: [0.08, 0.07, 0.06], bloom: 1.1 }, {
    haze: 0xb8d0c4, hazeRange: [3, 20], hazeK: 0.85,
    lights: [[0.6, 3.2, -3.8, 7, 0xffe0b0, 0.3], [GX, 3.0, GZ, 4.5, 0xffd8a0, 0.35], [-4, 3, -1.5, 5, 0xffe8c8, 0.25], [PX, 3, PZ, 4, 0xffd8a0, 0.3], [5.5, 2.2, -1, 4, 0xffe8c8, 0.25]],
  });
  addFloor(A, R, kit.floor(), T.floorOpts);
  mount(A, cached('mart:' + T.id, () => layout(T)), R);
  A.ground = (x, z) => (x < -5 && z > -3.8 && z < 0.8 ? LIFT : 0);
  A.cam = { pitch: 0.62, dist: 10.5, minPitch: 0.45, maxYaw: 0.4, maxDist: 14 };
  // a gilded ball turning inside an armillary
  const hero = mesh(part('deptHero', (K) => { X.bigBall(K, 0, 0, 0, 0.3, 0xe8b04a); K.m(0xf8f0e0, F.metal); K.extrude(X.starPts(0, 0.17, 0.08, 5, 0.45, PI / 2), 0.24, 0.27, { b: 0 }); }), R.mat); A.scene.add(hero);
  const arm = mesh(part('deptArm', (K) => { K.m(GOLD, F.metal); K.torus(0, 0, 0, 0.5, 0.02, 36, 5); K.push(0, 0, 0, PI / 2); K.torus(0, 0, 0, 0.46, 0.018, 36, 5); K.pop(); X.RAINBOW.forEach((c, i) => { const a = (i / 6) * TAU; K.e(c, 1.3, F.soft); K.ball(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, 0.045); }); }), R.mat, false); A.scene.add(arm);
  kit.addFx(A, [
    { at: [PX, 1.5, PZ], n: 14, box: [0.7, 1.2, 0.7], size: 0.09, col: 0xffe0a0, k: 1.8, speed: 0.3, shape: 1, swirl: 3, drift: 0.05 },
    { at: [GX, 1.0, GZ], n: 12, box: [1.3, 0.6, 0.4], size: 0.07, col: 0xfff0d0, k: 2, speed: 0.3, shape: 1, drift: 0.05 },
  ]);
  A.scene.add(particles({ n: 36, box: [6.5, 4.5, 5], size: 0.045, col: 0xfff0d8, k: 1.1, speed: 0.03, drift: 0.5, alpha: 0.5, seed: 2 }));
  const up = (dt, t) => { hero.position.set(PX, 2.2 + Math.sin(t * 1.6) * 0.05, PZ); hero.rotation.y = t * 0.7; arm.position.copy(hero.position); arm.rotation.set(0.35, -t * 0.5, 0.25); };
  up(0, 0); A.updaters.push(up);
  return true;
}
