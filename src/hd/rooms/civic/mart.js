import { Build, F, PI, TAU, Q, seg, cached, part, mesh, mount, setupRoom, floorTex, addFloor, roundRect, curve, sag, mix, mul } from './kit.js';
import { C, ball, ballGeo, emblem, planter, frame, shell, surroundings } from './props.js';
import * as P from './paint.js';
import { particles } from './fx.js';
import { townTheme, buildTownMart } from './towns.js';

const HW = 7, HD = 5.5, H = 4.8, LIFT = 0.22;
const BLUE = 0x3478dc, BLUE2 = 0x2a58b0, SKY = 0x8cc4f4, WHITE = 0xf6f6f2, GOLD = 0xffc040;

const THEMES = {
  v_mart: { view: 'green', pal: [0xeef0ea, 0x58b878, 0xffc040], name: 'VIRIDIAN', out: {} },
  p_mart: { view: 'stone', pal: [0xeee8e0, 0xe8903e, 0xffd060], name: 'PEWTER', out: { grass: 0x8a9a48, grass2: 0xb0a85a, trees: ['autumn', 'ginkgo', 'tree'], rocks: true, blooms: [1, 5] } },
  c_mart: { view: 'water', pal: [0xeaf2f4, 0xf08ab4, 0x60d0d8], name: 'CERULEAN', out: { trees: ['blossom', 'blossom', 'tree'], water: true, blooms: [2, 0, 3] } },
};

// ---------------------------------------------------------------- goods (origin at base, front +Z)
const GOODS = {
  potion: (c) => part('potion' + c, (K) => {
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.07, 0, 0.8], [0.085, 0.04], [0.085, 0.2], [0.04, 0.27]], 8, { crease: 0 });
    K.m(0xffffff); K.lathe(0, 0, 0, [[0.088, 0.08], [0.088, 0.16]], 8);
    K.m(0xf4f4f8, F.gloss); K.box(0, 0.31, 0.02, 0.07, 0.09, 0.13, { b: 0 });
  }),
  bottle: (c) => part('bottle' + c, (K) => {
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.06, 0, 0.8], [0.07, 0.03], [0.07, 0.22], [0.03, 0.3], [0.03, 0.34], [0, 0.34]], 8, { crease: 0.2 });
    K.m(0xfff8e8); K.lathe(0, 0, 0, [[0.073, 0.09], [0.073, 0.18]], 8);
  }),
  can: (c) => part('can' + c, (K) => {
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.075, 0, 0.8], [0.075, 0.26], [0.05, 0.3]], 8);
    K.m(0xffffff); K.lathe(0, 0, 0, [[0.078, 0.1], [0.078, 0.18]], 8);
    K.m(0x4a4a5a); K.cyl(0, 0.3, 0, 0.03, 0.03, 0.05, 6, { b: 0 });
  }),
  box: (c) => part('box' + c, (K) => {
    K.m(c); K.box(0, 0.17, 0, 0.24, 0.34, 0.16, { b: 0.015, skip: 'yz', ao: 0.25 });
    K.m(0xfff8ec); K.face([[-0.09, 0.08, 0.083], [0.09, 0.08, 0.083], [0.09, 0.24, 0.083], [-0.09, 0.24, 0.083]], [0, 0, 1]);
    K.m(mix(c, 0x302040, 0.3)); K.face([[0, 0.1, 0.086], [0.06, 0.16, 0.086], [0, 0.22, 0.086], [-0.06, 0.16, 0.086]], [0, 0, 1]);
  }),
  jar: (c) => part('jar' + c, (K) => {
    K.m(0xf8f4ec, F.gloss); K.lathe(0, 0, 0, [[0.09, 0, 0.8], [0.1, 0.03], [0.1, 0.2]], 8);
    K.m(c, F.gloss); K.lathe(0, 0, 0, [[0.105, 0.19], [0.105, 0.26], [0, 0.27]], 8); K.lathe(0, 0, 0, [[0.103, 0.06], [0.103, 0.14]], 8);
  }),
  bag: (c) => part('bag' + c, (K) => {
    K.m(c, F.gloss); K.puff(0, 0.17, 0, 0.26, 0.34, 0.14, 0.45, 8);
    K.m(0xfff0c0); K.ball(0, 0.17, 0.065, 0.07, 0.07, 0.02, 8, 4, { ao: 0 });
  }),
  ball: (c) => part('gball' + c, (K) => { K.m(0xe8ecf4); K.cyl(0, 0, 0, 0.08, 0.1, 0.04, 8, { b: 0 }); K.push(0, 0.14, 0, 0, -0.25, 0, 0.8); K.stamp(ballGeo(c)); K.pop(); }),
};
const WIDTH = { potion: 0.22, bottle: 0.19, can: 0.2, box: 0.28, jar: 0.25, bag: 0.3, ball: 0.27 };
const STOCK = [
  ['ball', [0xe8483c, 0x3a78e0, 0xe8483c]], ['potion', [0xa878e0, 0xf08a40, 0xf070a8]], ['can', [0x50b070, 0xf0c040, 0x60a8e8]],
  ['box', [0xf06a50, 0x4aa0d8, 0xf0b030, 0x70c070]], ['bottle', [0x70c8f0, 0xf8e070, 0xf09060]], ['jar', [0xe85050, 0x5080e0, 0xf0c030, 0x60b060]], ['bag', [0xf0a040, 0x90c850, 0xd870b0, 0x60b0c8]],
];
function stock(K, x0, x1, y, z, kind, depth = 1) {
  const [type, cols] = STOCK[kind % STOCK.length], w = WIDTH[type], n = Math.floor((x1 - x0) / w), off = x0 + (x1 - x0 - n * w) / 2 + w / 2;
  const run = Math.max(2, Math.ceil(n / cols.length));
  for (let i = 0; i < n; i++) {
    if (K.R() < 0.05) continue;
    const g = GOODS[type](cols[Math.floor(i / run) % cols.length]);
    for (let d = 0; d < depth; d++) { K.push(off + i * w, y, z - d * 0.2, K.rnd(-0.12, 0.12)); K.stamp(g); K.pop(); }
  }
}

/** Shelving unit facing +Z. */
function shelf(B, w, rows, kinds, { header, two = false, rh = 0.52 } = {}) {
  const K = B.K, h = 0.2 + rows * rh, d = 0.6;
  K.m(BLUE2); K.box(0, 0.09, 0, w, 0.18, d, { b: 0.02, skip: 'y' });
  K.m(0xdfe8f4); K.box(0, h / 2 + 0.05, -d / 2 + 0.03, w, h, 0.06, { b: 0, ao: 0.35, skip: 'y' });
  for (const s of [-1, 1]) { K.m(BLUE, F.gloss); K.box(s * (w / 2), (h + 0.1) / 2, 0, 0.1, h + 0.1, d + 0.04, { b: 0.03, ao: 0.25, skip: 'y' }); }
  K.m(WHITE, F.gloss); K.box(0, h + 0.08, 0, w + 0.14, 0.1, d + 0.08, { b: 0.03 });
  for (let i = 0; i < rows; i++) {
    const y = 0.2 + i * rh;
    K.m(WHITE); K.box(0, y, 0, w - 0.08, 0.05, d - 0.06, { b: 0.01, skip: 'z' });
    K.m(SKY); K.box(0, y - 0.01, d / 2 - 0.02, w - 0.08, 0.08, 0.03, { b: 0 });
    K.m(0xfff4c0); for (let x = -w / 2 + 0.4; x < w / 2 - 0.2; x += 0.8) K.face([[x - 0.09, y - 0.04, d / 2], [x + 0.09, y - 0.04, d / 2], [x + 0.09, y + 0.02, d / 2], [x - 0.09, y + 0.02, d / 2]], [0, 0, 1]);
    stock(K, -w / 2 + 0.1, w / 2 - 0.1, y + 0.025, 0.12, kinds[i % kinds.length], Q > 0.6 && !two ? 2 : 1);
  }
  if (header) {
    K.m(BLUE, F.gloss); K.panel(0, h + 0.36, 0.1, w * 0.8, 0.46, 0.12, 0.12, { back: true });
    B.decal(header, 0, h + 0.36, 0.225, w * 0.8 - 0.14, 0.36, 1, 1.0);
  }
  return h + 0.13;
}
const head = (B, s, bg = '#2f6fd0') => B.A.add(420, 76, P.sign(s, { bg, edge: null, shadow: 'rgba(10,30,80,.4)', size: 0.72, spacing: 0.06 }), 'h' + s);

function promo(title, sub, bg, bg2, draw) {
  return (g, w, h) => {
    P.fill(g, w, h, P.grad(g, 0, 0, w, h, [bg, bg2]));
    P.circ(g, w / 2, h * 0.52, w * 0.38, 'rgba(255,255,255,.25)');
    draw(g, w / 2, h * 0.52, w * 0.26);
    P.text(g, title, w / 2, h * 0.14, 46, '#fff', { max: w * 0.86, shadow: 'rgba(20,30,80,.4)' });
    P.rr(g, w * 0.15, h * 0.8, w * 0.7, h * 0.13, 20, '#fff'); P.text(g, sub, w / 2, h * 0.868, 30, bg2, { max: w * 0.62 });
    P.sparkle(g, w * 0.15, h * 0.35, 14, '#fff'); P.sparkle(g, w * 0.86, h * 0.7, 11, '#fff');
  };
}
const potionDraw = (g, x, y, r) => { P.rr(g, x - r * 0.5, y - r * 0.4, r, r * 1.4, r * 0.25, '#a878e0'); P.rr(g, x - r * 0.5, y, r, r * 0.5, 0, '#fff'); P.rr(g, x - r * 0.2, y - r * 0.7, r * 0.4, r * 0.35, 4, '#fff'); P.rr(g, x - r * 0.3, y - r, r * 0.9, r * 0.35, 8, '#fff'); P.heart(g, x, y + r * 0.25, r * 0.16, '#f0607a'); };

function layout() {
  const B = new Build(21, HW, HD), K = B.K;
  shell(B, H, { wallSlot: 1, cap: 0x5a7ab8, curb: BLUE, outer: 0xe4e8ee, step: [2.8, 1.2] });
  const trim = (len, full) => {
    K.m(0xc8dcf4); K.box(0, 0.5, 0.04, len, 1.0, 0.08, { b: 0, ao: 0.3, skip: 'yz' });
    K.m(BLUE, F.gloss); K.box(0, 1.03, 0.06, len, 0.1, 0.12, { b: 0.03 }); K.box(0, 0.08, 0.09, len, 0.16, 0.05, { b: 0.01 });
    if (full) {
      K.m(BLUE, F.gloss); K.box(0, H - 0.3, 0.1, len, 0.6, 0.2, { b: 0.04, ao: 0.2 });
      K.m(WHITE, F.gloss); K.box(0, H - 0.66, 0.08, len, 0.1, 0.16, { b: 0.02 });
      K.p(3, 1, F.gloss); K.box(0, H - 0.8, 0.05, len, 0.1, 0.1, { b: 0.02 });
    }
  };
  B.at(0, 0, -HD, 0, () => trim(14, true));
  for (const s of [-1, 1]) {
    B.at(s * HW, 0, (-HD + 2.8) / 2, -s * PI / 2, () => trim(8.3, true));
    B.at(s * HW, 0, (2.8 + HD) / 2, -s * PI / 2, () => trim(2.7, false));
    K.m(WHITE, F.gloss); K.block(s * (HW + 0.15), 0, 2.8, 0.7, H + 0.1, 0.6, 0.1);
    K.m(BLUE, F.gloss); K.block(s * (HW + 0.15), H - 0.6, 2.8, 0.76, 0.6, 0.66, 0.1);
  }

  // main sign
  B.at(0.6, 0, -HD, 0, () => {
    K.m(WHITE, F.gloss); K.panel(0, 3.72, 0.15, 5.2, 1.0, 0.16, 0.3, { seg: 5, b: 0.05 });
    B.decalPoly(B.A.add(960, 160, P.sign('POKÉ MART', { bg: '#2560c0', bg2: '#4a94f0', icon: '#e8483c', edge: null, shadow: 'rgba(10,30,90,.5)', size: 0.74, spacing: 0.06 })), roundRect(5.0, 0.83, 0.24, 5).map(([x, y]) => [x, y + 3.72]), 0.315, 1, 1.05);
  });

  // back wall shelves
  [[-2.2, 'POKÉ BALLS', [0, 0, 0, 0]], [0.6, 'MEDICINE', [1, 1, 5, 1]], [3.4, 'SUPPLIES', [3, 2, 6, 2]]].forEach(([x, t, k]) => {
    B.at(x, 0, -HD + 0.42, 0, () => shelf(B, 2.6, 4, k, { header: head(B, t) }));
  });
  B.rect(0.6, -5.1, 4.2, 0.45); B.blob(0.6, -5.0, 4.1, 0.3, 0.5, 0.4);

  // drinks cooler in the back-right corner
  B.at(5.85, 0, -HD + 0.5, 0, () => {
    K.m(WHITE, F.gloss); K.box(0, 1.3, -0.3, 1.9, 2.6, 0.2, { b: 0.03 });
    for (const s of [-1, 1]) K.box(s * 0.9, 1.3, 0, 0.12, 2.6, 0.8, { b: 0.03 });
    K.box(0, 0.15, 0, 1.9, 0.3, 0.8); K.m(BLUE, F.gloss); K.box(0, 2.5, 0, 1.95, 0.45, 0.85, { b: 0.05 });
    B.decal(head(B, 'FRESH DRINKS', '#2a90d8'), 0, 2.5, 0.43, 1.7, 0.31, 1, 1.1);
    K.e(0xc8ecff, 1.05, F.soft); K.face([[-0.85, 0.3, -0.19], [0.85, 0.3, -0.19], [0.85, 2.3, -0.19], [-0.85, 2.3, -0.19]], [0, 0, 1]);
    for (let i = 0; i < 4; i++) { const y = 0.35 + i * 0.48; K.m(0xd0e0f0); K.box(0, y, 0.05, 1.7, 0.03, 0.5, { b: 0 }); for (let j = 0; j < 8; j++) { K.push(-0.7 + j * 0.2, y + 0.015, 0.15); K.stamp(GOODS.bottle([0x70c8f0, 0xf8e070, 0xf09060, 0x90e0a0][i])); K.pop(); } }
    K.m(C.steel, F.metal); K.box(0, 1.3, 0.4, 0.06, 2.0, 0.05); for (const s of [-1, 1]) K.box(s * 0.12, 1.3, 0.46, 0.04, 0.6, 0.04);
    B.glass([[-0.85, 0.3, 0.4], [0.85, 0.3, 0.4], [0.85, 2.28, 0.4], [-0.85, 2.28, 0.4]]);
  });
  B.rect(5.85, -5.05, 1.0, 0.45); B.pool(5.85, 0.03, -4.2, 1.4, 1.0, 0x80c8ff, 0.3);

  // right wall shelves
  [[-2.6, [6, 3, 6, 3]], [0.6, [5, 4, 1, 0]]].forEach(([z, k]) => { B.at(HW - 0.42, 0, z, -PI / 2, () => shelf(B, 2.9, 4, k)); B.rect(HW - 0.4, z, 0.42, 1.5); B.blob(HW - 0.5, z, 0.3, 1.4, 0.5, 0.4); });

  // ---- counter
  K.m(0xb8c8e0); K.box(-6.0, LIFT / 2, -1.5, 2.0, LIFT, 4.6, { b: 0, skip: 'y' });
  B.at(-4.75, 0, -1.5, PI / 2, () => {
    K.m(BLUE2); K.block(0, 0, 0, 4.2, 0.12, 0.8, 0.2);
    K.m(BLUE, F.gloss); K.block(0, 0.1, 0, 4.3, 0.72, 0.9, 0.25, { seg: 4, ks: 0.92 });
    K.m(WHITE, F.gloss); K.block(0, 0.42, 0, 4.33, 0.12, 0.93, 0.26, { seg: 4, b: 0.01 });
    K.m(WHITE, F.gloss); K.block(0, 0.82, 0, 4.5, 0.12, 1.1, 0.3, { seg: 4, b: 0.04 });
    emblem(K, 0, 0.48, 0.46, 0.26, 0.06);
    for (const s of [-1, 1]) { K.m(0x6aa4f0, F.gloss); K.panel(s * 1.2, 0.27, 0.45, 1.2, 0.16, 0.03, 0.08); }
    // register
    K.push(-0.95, 0.94, -0.05, PI);
    K.m(0x5a6480, F.gloss); K.block(0, 0, 0, 0.6, 0.14, 0.5, 0.06);
    K.m(0xe8ecf4, F.gloss); K.rbox(0, 0.2, 0.05, 0.5, 0.1, 0.36, 0.3); K.box(0, 0.36, -0.15, 0.08, 0.3, 0.08);
    K.m(0x5a6480, F.gloss); K.box(0, 0.52, -0.15, 0.46, 0.3, 0.07);
    K.e(0x80e0c0, 1.1, F.soft); K.box(0, 0.52, -0.15, 0.38, 0.22, 0.08, { b: 0 });
    K.pop();
    // impulse display
    K.m(GOLD, F.gloss); K.block(1.3, 0.94, 0.1, 1.0, 0.08, 0.5, 0.06);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) ball(K, 1.0 + i * 0.3, 1.12, -0.02 + j * 0.25, 0.11, [0xe8483c, 0x3a78e0, 0xf0b030][i]);
    // shopping bag
    K.m(0xf4e4c8, 0, 'cloth'); K.box(0.35, 1.12, 0.15, 0.36, 0.36, 0.2, { b: 0.02 }); K.m(BLUE); K.torus(0.35, 1.3, 0.15, 0.09, 0.012, 8, 4, PI);
    K.m(0x70c890, F.cloth); K.box(0.0, 0.945, 0.1, 0.4, 0.01, 0.5, { b: 0 });
  });
  // return wing closing the front of the staff area
  K.m(BLUE, F.gloss); K.block(-5.9, 0, 0.75, 2.2, 0.82, 0.5, 0.1); K.m(WHITE, F.gloss); K.block(-5.9, 0.82, 0.75, 2.3, 0.12, 0.65, 0.12);
  K.m(BLUE, F.gloss); K.block(-5.9, 0, -3.75, 2.2, 0.82, 0.4, 0.1); K.m(WHITE, F.gloss); K.block(-5.9, 0.82, -3.75, 2.3, 0.12, 0.55, 0.12);
  B.rect(-5.65, -1.45, 1.4, 2.5); B.blob(-5.6, -1.45, 1.3, 2.4, 0.5, 0.4);
  // back-bar behind clerk
  B.at(-HW + 0.25, 1.25, -1.5, PI / 2, () => {
    K.m(0xdfe8f4); K.panel(0, 0.75, -0.2, 3.8, 1.6, 0.06, 0.1);
    for (let i = 0; i < 3; i++) { K.m(WHITE); K.box(0, i * 0.5, -0.02, 3.6, 0.05, 0.32, { b: 0.01 }); stock(K, -1.75, 1.75, i * 0.5 + 0.025, 0.0, [0, 1, 5][i]); }
  });
  B.at(-HW, 0, -1.5, PI / 2, () => { K.m(GOLD, F.gloss); K.panel(0, 3.3, 0, 2.6, 0.6, 0.1, 0.2); B.decal(B.A.add(480, 90, P.sign('CHECKOUT', { bg: '#ffc040', fg: '#2a58b0', edge: null, shadow: null, size: 0.75, spacing: 0.08 })), 0, 3.3, 0.105, 2.4, 0.45, 1); });

  // stock crates behind the counter corner
  const crate = (x, y, z, s, r) => { K.push(x, y, z, r); K.m(0xd8a870, 0, 'plain'); K.box(0, s / 2, 0, s, s, s, { ao: 0.3, skip: 'y' }); K.m(0xf0d8b0); K.box(0, s / 2, 0, s * 0.2, s + 0.01, s + 0.01, { b: 0, skip: 'y' }); K.m(BLUE); K.box(s * 0.28, s * 0.6, s / 2, s * 0.25, s * 0.2, 0.01, { b: 0 }); K.pop(); };
  crate(-6.3, 0, -4.9, 0.8, 0.1); crate(-5.4, 0, -5.0, 0.7, -0.15); crate(-6.25, 0.8, -4.9, 0.6, 0.4); crate(-4.6, 0, -5.05, 0.6, 0.2);
  B.rect(-5.6, -4.9, 1.4, 0.6);

  // ---- island gondola
  const gx = 3.1, gz = -0.4;
  B.at(gx, 0, gz + 0.3, 0, () => shelf(B, 3.0, 2, [3, 0], { two: true, rh: 0.5 }));
  B.at(gx, 0, gz - 0.3, PI, () => shelf(B, 3.0, 2, [6, 1], { two: true, rh: 0.5 }));
  B.at(gx, 1.33, gz, 0, () => { stock(K, -1.4, 1.4, 0, 0.35, 6); stock(K, -1.4, 1.4, 0, -0.35, 3); K.m(C.steel, F.metal); for (const s of [-1, 1]) K.cyl(s * 0.6, 0, 0, 0.025, 0.025, 0.55, 6); });
  B.at(gx, 1.6, gz, 0, () => {
    K.m(0xe8503f, F.gloss); K.panel(0, 0.45, -0.05, 1.6, 0.46, 0.1, 0.15, { back: true });
    B.decal(head(B, 'NEW ARRIVALS', '#e8503f'), 0, 0.45, 0.055, 1.46, 0.3, 1);
  });
  B.rect(gx, gz, 1.55, 0.62); B.blob(gx, gz, 1.5, 0.6, 0.5, 0.4);

  // ---- round promo stand
  const px = -2.7, pz = 2.7;
  K.m(BLUE2); K.cyl(px, 0, pz, 0.8, 0.8, 0.12, 24);
  K.m(BLUE, F.gloss); K.cyl(px, 0.1, pz, 0.85, 0.85, 0.5, 28, { k0: 0.8 });
  K.m(WHITE, F.gloss); K.cyl(px, 0.6, pz, 0.9, 0.9, 0.08, 28);
  K.m(GOLD, F.gloss); K.cyl(px, 0.68, pz, 0.52, 0.52, 0.3, 24); K.m(WHITE, F.gloss); K.cyl(px, 0.98, pz, 0.55, 0.55, 0.06, 24);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ball(K, px + Math.cos(a) * 0.72, 0.8, pz + Math.sin(a) * 0.72, 0.12, i % 2 ? 0xe8483c : 0x3a78e0, PI / 2 - a); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ball(K, px + Math.cos(a) * 0.36, 1.16, pz + Math.sin(a) * 0.36, 0.12, 0xf0b030, PI / 2 - a); }
  K.m(C.steel, F.metal); K.cyl(px, 1.04, pz, 0.04, 0.04, 0.6, 8);
  B.circ(px, pz, 0.9); B.blob(px, pz, 0.4, 0.4, 0.8, 0.4);

  // ---- baskets and berry bins near the entrance
  K.push(-4.6, 0, 4.7, 0.15);
  for (let i = 0; i < 5; i++) {
    const y = i * 0.13, c = i % 2 ? 0xe8503f : 0xf26a50;
    K.m(c, F.gloss); K.block(0, y, 0, 0.64, 0.2, 0.44, 0.07, { ks: 0.85 });
    K.m(mul(c, 1.12), F.gloss); K.block(0, y + 0.18, 0, 0.72, 0.06, 0.52, 0.09, { b: 0.02 });
    K.m(0xa83a3a); for (let j = -3; j <= 3; j++) K.box(j * 0.08, y + 0.13, 0.222, 0.035, 0.06, 0.01, { b: 0 });
  }
  K.m(0x9a3438); K.block(0, 0.755, 0, 0.6, 0.012, 0.4, 0.06, { b: 0 });
  K.m(C.ink, F.gloss); for (const s of [-1, 1]) K.tube(curve([[-0.2, 0.75, s * 0.2], [-0.16, 0.92, s * 0.06], [0.16, 0.92, s * 0.06], [0.2, 0.75, s * 0.2]], 10), 0.018, 5);
  K.pop();
  B.rect(-4.6, 4.7, 0.4, 0.3);
  B.at(4.6, 0, 4.3, -0.25, () => {
    K.m(C.wood, 0, 'planks'); K.box(0, 0.35, 0, 2.0, 0.7, 1.0, { ao: 0.3, skip: 'y' });
    const bc = [0x4a78e0, 0xe8506a, 0xf0a030];
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.66; K.m(C.woodDark, 0, 'wood'); K.box(x, 0.75, 0, 0.62, 0.12, 0.95, { b: 0.02 });
      K.m(mul(bc[i], 0.7)); K.ball(x, 0.8, 0, 0.27, 0.12, 0.42, 8, 4);
      K.m(bc[i], F.gloss); for (let j = 0; j < 14; j++) { const a = j * 2.4, r = Math.sqrt(j / 14); K.c = K.vary(bc[i], 0.12); K.ball(x + Math.cos(a) * r * 0.24, 0.93 - r * r * 0.1, Math.sin(a) * r * 0.38, 0.075, 0.075, 0.075, 7, 5); }
    }
  });
  B.rect(4.6, 4.3, 1.0, 0.5, -0.25); B.blob(4.6, 4.3, 0.9, 0.45, 0.4, 0.4);
  planter(K, -6.3, 4.8, 1.0, BLUE, 4); B.circ(-6.3, 4.8, 0.45);
  planter(K, 6.4, 3.4, 0.9, BLUE, [0x8ac8ff, 0xfff4e0, 0xffc93a]); B.circ(6.4, 3.4, 0.4);

  // mat
  K.m(BLUE2, F.cloth, 'cloth'); K.block(0, 0, 4.7, 3.0, 0.03, 1.2, 0.12, { b: 0.01 });
  B.T.fx = 0; B.T.c = [1, 1, 1];
  B.T.flatUV(B.A.add(360, 130, (g, w, h) => { P.fill(g, w, h, '#2a58b0'); g.strokeStyle = '#bcd8ff'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20); P.ball2d(g, 62, h / 2, 30); P.text(g, 'WELCOME', 210, h / 2 + 3, 52, '#fff', { max: 220 }); }), 0, 0.034, 4.7, 2.8, 1.0);

  // posters
  const p1 = B.A.add(220, 290, promo('GREAT BALL', 'CATCH MORE!', '#6ab0ff', '#2a58c0', (g, x, y, r) => P.ball2d(g, x, y, r, '#3a78e0')));
  const p2 = B.A.add(220, 290, promo('POTION', 'FEEL GREAT', '#ff9ab8', '#c85090', potionDraw));
  const p3 = B.A.add(220, 290, promo('SALE', 'TODAY ONLY', '#ffc860', '#f07030', (g, x, y, r) => P.text(g, '20%', x, y, r * 1.3, '#fff', { stroke: '#d85020', sw: 0.18 })));
  B.at(0, 0, -HD, 0, () => { frame(B, -6.0, 2.7, 1.0, 1.32, p1, WHITE); frame(B, -4.7, 2.7, 1.0, 1.32, p2, WHITE); });
  B.at(-HW, 0, 1.75, PI / 2, () => frame(B, 0, 2.4, 1.0, 1.32, p3, WHITE));
  return B.finish();
}

function local(id, T) {
  const B = new Build(id.charCodeAt(0) * 7, HW, HD, [1024, 512]), K = B.K;
  surroundings(B, T.out);
  const view = B.A.add(420, 150, P.landscape(T.view, 5));
  // clerestory windows above the right shelves
  B.at(HW, 0, -1.0, -PI / 2, () => { for (const x of [-1.6, 1.6]) { K.m(WHITE, F.gloss); K.panel(x, 3.25, 0, 2.7, 1.0, 0.08, 0.12); B.decal(view, x, 3.25, 0.085, 2.5, 0.82, 2, 1.15); for (const o of [-0.42, 0.42]) K.box(x + o, 3.25, 0.1, 0.05, 0.85, 0.04, { b: 0 }); } });
  for (const z of [-2.6, 0.6]) B.card([[5.6, 0.03, z - 1.1], [5.6, 0.03, z + 1.1], [3.9, 0.03, z + 1.7], [3.9, 0.03, z - 0.5]], 0xfff0d0, 2, 0.12);
  // bunting across the back
  const cols = [T.pal[1], T.pal[2], 0xffffff, 0x5a9af0];
  for (const [a, b] of [[[-6.85, 4.0, 1.0], [-6.85, 4.0, 2.7]], [[6.85, 4.05, -4.6], [6.85, 4.05, 2.6]]]) {
    const pts = sag(a, b, 0.2, 12); K.m(0xffffff); K.tube(pts, 0.012, 3);
    for (let i = 0; i < 12; i++) {
      const p = pts[i], q = pts[i + 1], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.36, (p[2] + q[2]) / 2];
      K.m(cols[i % 4], F.cloth); K.phase = i * 0.13;
      for (const s of [1, -1]) { const n = [-(q[2] - p[2]) * s, 0.3, (q[0] - p[0]) * s]; K.sway = 0; const A = K.v(...p, ...n), Bv = K.v(...q, ...n); K.sway = 0.03; const Cv = K.v(...m, ...n); K.otri(A, Bv, Cv); }
      K.sway = 0;
    }
  }
  // town tag beside the sign
  B.at(0.6, 0, -HD, 0, () => {
    const tag = B.A.add(300, 110, P.sign(T.name, { bg: P.css(T.pal[1]), edge: '#ffffff', shadow: 'rgba(0,0,0,.25)', size: 0.55 }));
    K.m(WHITE, F.gloss); K.panel(4.6, 3.55, 0, 1.7, 0.7, 0.1, 0.15); B.decal(tag, 4.6, 3.55, 0.105, 1.55, 0.57, 1);
    K.m(WHITE, F.gloss); K.disc(-3.5, 3.7, 0, 0.45, 0.1, 28); emblem(K, -3.5, 3.7, 0.1, 0.34, 0.06, T.pal[1]);
  });
  return B.finish();
}

export function buildMart(A) {
  const town = townTheme(A.id, 'mart'); if (town) return buildTownMart(A, town, () => cached('mart', layout));
  const id = THEMES[A.id] ? A.id : 'v_mart', T = THEMES[id];
  const R = setupRoom(A, { sunDir: [0.3, 1.1, 0.6], sunColor: 0xfff6ea, sunPower: 1.95, ambSky: [0.54, 0.56, 0.68], ambGround: [0.44, 0.42, 0.46], charFill: [0.06, 0.06, 0.07] }, {
    pal: T.pal, haze: 0x9cc4d8, hazeRange: [3, 20], hazeK: 0.85,
    lights: [[0.5, 3.5, -3.5, 7, 0xfff0e0, 0.2], [5.8, 1.5, -4, 3, 0x80c8ff, 0.3], [-4, 3, -1.5, 5, 0xffe8c8, 0.2]],
  });
  const tex = cached('mfloor', () => floorTex(HW, HD, (g) => {
    g.fillStyle = '#e4e2dc'; g.fillRect(-HW, -HD, 14, 11);
    g.fillStyle = '#c0d4ec'; g.fillRect(-4.2, -4.6, 10.6, 1.0); g.fillRect(-4.2, -4.6, 1.2, 5.6); g.fillRect(5.2, -4.6, 1.2, 7.4);
    g.fillStyle = '#b4ccec'; g.fillRect(-1.2, -3.6, 2.4, 9.2);
    g.fillStyle = '#5a90dc'; g.fillRect(-1.2, -3.6, 0.12, 9.2); g.fillRect(1.08, -3.6, 0.12, 9.2);
  }, 48));
  addFloor(A, R, tex, { style: 1, tile: 1, sheen: 0.12, grout: 0.1 });
  mount(A, cached('mart', layout), R);
  mount(A, cached('mart:' + id, () => local(id, T)), R);
  A.ground = (x, z) => (x < -5 && z > -3.8 && z < 0.8 ? LIFT : 0);
  A.cam = { pitch: 0.62, dist: 10.5, minPitch: 0.45, maxYaw: 0.4, maxDist: 14 };
  const big = mesh(ballGeo(0xe8483c, 0.14, true), R.mat); A.scene.add(big);
  const halo = mesh(part('martHalo', (K) => { K.m(GOLD, F.metal); K.ring(0, 0, 0, 0.5, 0.025, 32, 6); }), R.mat, false); A.scene.add(halo);
  const sp = particles({ n: 14, box: [0.7, 1.2, 0.7], size: 0.09, col: 0xfff0b0, k: 1.8, speed: 0.3, shape: 1, swirl: 3, drift: 0.05 }); sp.position.set(-2.7, 1.3, 2.7); A.scene.add(sp);
  const motes = particles({ n: 36, box: [6.5, 4, 5], size: 0.045, col: 0xf0f8ff, k: 1.1, speed: 0.03, drift: 0.5, alpha: 0.5, seed: 2 }); A.scene.add(motes);
  const up = (dt, t) => { big.scale.setScalar(2.3); big.position.set(-2.7, 1.95 + Math.sin(t * 1.6) * 0.06, 2.7); big.rotation.y = t * 0.8; halo.position.copy(big.position); halo.rotation.set(0.4 + Math.sin(t) * 0.1, t * 0.5, 0.3); };
  up(0, 0); A.updaters.push(up);
  return true;
}
