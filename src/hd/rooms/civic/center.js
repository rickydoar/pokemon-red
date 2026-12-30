import * as THREE from 'three';
import { stoneWall } from '../../town/parts.js';
import { Build, F, PI, TAU, seg, cached, part, mesh, mount, setupRoom, floorTex, addFloor, setLight, eventTimer, archPts, roundRect, curve } from './kit.js';
import { C, ball, ballGeo, emblem, planter, vase, sofa, coffeeTable, floorLamp, sconce, windowFrame, sunbeam, frame, shell, surroundings } from './props.js';
import { stone } from './flora.js';
import * as P from './paint.js';
import { particles, beam, wave, setA } from './fx.js';
import { gem, ammonite } from './exhibits.js';
import { clamp, smooth, ease, rng } from '../../../core.js';
import { townTheme, townRoom, townFloor, townLayout, townLocal, townFx } from './towns.js';

const HW = 8, HD = 6, H = 5.2;
const MX = -1.68, MY = 0.1, MZ = -4.6, MRY = 0.12, LIFT = 0.36, CZ = -0.25; // healing machine
const RED = 0xe8503f, RED2 = 0xc23c3c, WHITE = 0xfaf4ec;

const THEMES = {
  v_center: { name: 'VIRIDIAN CITY', view: 'green', pal: [0xf8e6d2, 0x5fae6a, 0xf2b84a, 0xa8d08a, 0xc98c58, 0x4f9a48], floor: '#ecd6b8', flowers: [0xffc93a, 0xfff4e0, 0xff8a5a], out: {} },
  p_center: { name: 'PEWTER CITY', view: 'stone', pal: [0xe9e0d6, 0xd98a3e, 0x7f93a8, 0xd8b48a, 0xa8a09a, 0xd8782e], floor: '#e6dccf', flowers: [0xff9a3a, 0xffd04a, 0xfff0d8], out: { grass: 0x8a9a48, grass2: 0xb0a85a, trees: ['autumn', 'ginkgo', 'tree'], rocks: true, blooms: [1, 5] } },
  m_center: { name: 'MT. MOON', view: 'moon', pal: [0xeedfe6, 0x8f7ad0, 0x6ac8d8, 0xc4b4e4, 0xa8704c, 0xe0883a], floor: '#ecdcd8', flowers: [0xc8a0ff, 0xffa8d0, 0xfff4f0], out: { grass: 0x7a8a50, grass2: 0xa89a60, trees: ['maple', 'autumn'], pines: true, rocks: true, blooms: [4, 2] } },
  c_center: { name: 'CERULEAN CITY', view: 'water', pal: [0xeaf0f0, 0x4aa8d8, 0xff9ec4, 0xa8d8ec, 0xd8a878, 0xf59ac0], floor: '#eeeae2', flowers: [0xff9ec4, 0xfff4f8, 0x8ac8ff], out: { trees: ['blossom', 'blossom', 'tree'], water: true, blooms: [2, 0, 3] } },
};

// ---------------------------------------------------------------- paintings
function pcScreen(g, w, h) {
  P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#2a6ad8', '#1c3c90']));
  P.rr(g, 8, 8, w - 16, 34, 8, '#5ab0ff'); P.text(g, 'STORAGE', w / 2, 26, 24, '#fff');
  const cols = ['#f08040', '#50b0f0', '#70c860', '#f8d040', '#c890f0', '#f080a0'];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) {
    const x = 16 + i * 46, y = 52 + j * 44; P.rr(g, x, y, 40, 38, 7, 'rgba(255,255,255,.18)');
    if ((i * 3 + j * 5) % 4) { P.circ(g, x + 20, y + 21, 12, cols[(i + j * 2) % 6]); P.circ(g, x + 16, y + 19, 2.2, '#223'); P.circ(g, x + 24, y + 19, 2.2, '#223'); }
  }
}
function poster(g, w, h) {
  P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#ffd0d8', '#fff0e0']));
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(w / 2, h * 0.42); g.arc(w / 2, h * 0.42, h, i * 0.524, i * 0.524 + 0.26); g.fill(); }
  P.heart(g, w / 2, h * 0.42, w * 0.3, '#f0607a'); P.ball2d(g, w / 2, h * 0.4, w * 0.13);
  P.sparkle(g, w * 0.18, h * 0.18, 16, '#fff'); P.sparkle(g, w * 0.84, h * 0.62, 12, '#fff');
  P.text(g, 'REST & HEAL', w / 2, h * 0.82, 40, '#d8404a', { max: w * 0.85, stroke: '#fff', sw: 0.2 });
}
function mat2d(g, w, h) {
  P.fill(g, w, h, '#c8403c');
  g.strokeStyle = '#ffd8c0'; g.lineWidth = 6; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 18); g.stroke();
  P.text(g, 'WELCOME', w / 2, h / 2 + 3, 58, '#fff0e0', { max: w * 0.8, spacing: 0.08 });
}

// ---------------------------------------------------------------- shared layout
function counterPath(off = 0) {
  // U-shaped counter centerline, left back -> front -> right back
  const pts = [], r = 1.1, x = 3.15, z = -3.05;
  pts.push([-x, 0, -HD - CZ]);
  for (let i = 0; i <= 8; i++) { const a = PI - (i / 8) * (PI / 2); pts.push([-x + r + Math.cos(a) * r, 0, z - r + Math.sin(a) * r]); }
  for (let i = 0; i <= 8; i++) { const a = PI / 2 - (i / 8) * (PI / 2); pts.push([x - r + Math.cos(a) * r, 0, z - r + Math.sin(a) * r]); }
  pts.push([x, 0, -HD - CZ]);
  return pts;
}
const prof = (hw, y0, y1, b = 0.05, k0 = 0.8) => [[-hw, y0, k0], [hw, y0, k0], [hw, y1 - b], [hw - b, y1], [-hw + b, y1], [-hw, y1 - b]];

function layout() {
  const B = new Build(11, HW, HD), K = B.K;
  shell(B, H, { wallSlot: 1, cap: 0xc8706a, curb: RED, outer: 0xf0dccb, step: [2.6, 1.25] });

  // wainscot, cornice
  const trim = (len, h, full) => {
    K.m(0xf6c8b8); K.box(0, 0.55, 0.04, len, 1.1, 0.08, { b: 0, ao: 0.3, skip: 'yz' });
    K.m(WHITE, F.gloss); K.box(0, 1.13, 0.07, len, 0.1, 0.14, { b: 0.03 });
    K.m(RED); K.box(0, 0.1, 0.09, len, 0.2, 0.06, { b: 0.02 });
    for (let x = -len / 2 + 0.7; x < len / 2 - 0.5; x += 1.4) { K.m(0xfad8c8); K.panel(x, 0.62, 0.08, 1.1, 0.62, 0.03, 0.1, { b: 0.012 }); }
    if (full) {
      K.m(WHITE, F.gloss); K.box(0, h - 0.2, 0.12, len, 0.4, 0.24, { b: 0.05, ao: 0.25 });
      K.m(RED, F.gloss); K.box(0, h - 0.5, 0.06, len, 0.16, 0.12, { b: 0.03 });
      K.m(0xf6c8b8); K.box(0, h - 0.68, 0.03, len, 0.08, 0.06, { b: 0.01 });
    }
  };
  B.at(0, 0, -HD, 0, () => trim(16, H, true));
  for (const s of [-1, 1]) {
    B.at(s * HW, 0, (-HD + 2.6) / 2, -s * PI / 2, () => trim(8.6, H, true));
    B.at(s * HW, 0, (2.6 + HD) / 2, -s * PI / 2, () => trim(3.4, 1.25, false));
    // pilaster where the wall steps down
    K.m(WHITE, F.gloss); K.block(s * (HW + 0.15), 0, 2.6, 0.75, H + 0.1, 0.7, 0.12, { ks: 0.95 });
    K.m(RED, F.gloss); K.block(s * (HW + 0.15), H - 0.6, 2.6, 0.82, 0.2, 0.77, 0.12); K.block(s * (HW + 0.15), 0, 2.6, 0.82, 0.25, 0.77, 0.12);
    // planter along the low wall
    K.m(WHITE, F.gloss); K.block(s * (HW + 0.2), 1.25, 4.4, 0.6, 0.25, 2.8, 0.1);
    for (let i = 0; i < 6; i++) K.flora.clump(s * (HW + 0.2), 1.62, 3.3 + i * 0.44, 0.3, 0.22, 0.32, { pal: i % 2 ? 'green' : 'cool', flowers: [[0xff7a8a, 0xfff4e0, 0xffc93a][i % 3]], nf: 2, minY: -0.3 });
  }

  // ---- backdrop arch behind the nurse
  B.at(0, 0, -HD, 0, () => {
    const A = (w, h, rise) => archPts(w, h, rise, 20);
    K.m(RED, F.gloss); K.extrude(A(7.6, 5.0, 2.0), 0, 0.22, { back: false, b: 0.06 });
    K.m(WHITE, F.gloss); K.extrude(A(7.0, 4.7, 1.8), 0.1, 0.3, { back: false, b: 0.05 });
    K.m(0xfbd3c8); K.extrude(A(6.5, 4.45, 1.65), 0.2, 0.34, { back: false, b: 0.03 });
    K.e(0xffb0a0, 0.75, F.pulse); K.tube(A(6.75, 4.57, 1.72).slice(1).concat([A(6.75, 4.57, 1.72)[0]]).map(([x, y]) => [x, y, 0.32]), 0.035, 5);
    // sign
    K.m(WHITE, F.gloss); K.panel(0, 3.72, 0.34, 4.7, 0.92, 0.14, 0.45, { seg: 6, b: 0.05 });
    const sg = B.A.add(900, 150, P.sign('POKÉMON CENTER', { bg: '#d8403c', bg2: '#f26a50', icon: '#ff8a70', edge: null }));
    B.decalPoly(sg, roundRect(4.5, 0.75, 0.37, 6).map(([x, y]) => [x, y + 3.72]), 0.485, 1, 1.05);
    // doorway behind nurse
    K.m(WHITE, F.gloss); K.extrude(archPts(1.9, 3.0, 0.95, 14), 0.3, 0.42, { back: false, b: 0.04 });
    K.m(0xf2a0a8, F.gloss); K.extrude(archPts(1.6, 2.85, 0.8, 14), 0.35, 0.45, { back: false, b: 0.03 });
    K.m(WHITE); K.box(0, 1.42, 0.46, 0.05, 2.8, 0.03, { b: 0 });
    for (const s of [-1, 1]) { K.e(0xfff0e0, 1.05, F.soft); K.disc(s * 0.4, 1.95, 0.45, 0.24, 0.02, 20); K.m(C.brass, F.metal); K.box(s * 0.12, 1.15, 0.5, 0.04, 0.4, 0.05); }
    // supply shelves on the right
    K.m(WHITE, F.gloss); K.panel(2.05, 1.75, 0.34, 1.7, 2.3, 0.1, 0.15);
    for (let i = 0; i < 4; i++) {
      const y = 0.95 + i * 0.55; K.m(0xf0b8b0, F.gloss); K.box(2.05, y, 0.58, 1.55, 0.06, 0.32, { b: 0.02 });
      if (i === 3) break;
      for (let j = 0; j < 5; j++) {
        const x = 1.5 + j * 0.275;
        if (i === 1) ball(K, x, y + 0.15, 0.6, 0.12);
        else if (i === 0) { K.m([0xf8f8ff, 0xbfe0f8][j % 2], F.cloth, 'cloth'); K.puff(x, y + 0.12, 0.6, 0.25, 0.18, 0.26, 0.4, 10); }
        else { K.m([0xb890e8, 0xffa060, 0x80d0a0][j % 3], F.gloss); K.lathe(x, y + 0.03, 0.6, [[0.08, 0], [0.09, 0.2], [0.04, 0.27], [0.04, 0.34], [0, 0.34]], 8); }
      }
    }
  });

  // ---- counter
  const path = counterPath();
  K.push(0, 0, CZ);
  K.m(RED2); K.sweep(path, prof(0.34, 0, 0.14, 0.02, 0.7), { cap: false });
  K.m(RED, F.gloss); K.sweep(path, prof(0.4, 0.12, 0.8, 0.03, 0.78), { cap: false });
  K.m(WHITE, F.gloss); K.sweep(path, prof(0.415, 0.42, 0.54, 0.01, 1), { cap: false });
  K.e(0xffc0a0, 0.6, F.pulse); K.sweep(path, prof(0.42, 0.72, 0.78, 0.01, 1), { cap: false });
  K.m(WHITE, F.gloss); K.sweep(path, [[-0.46, 0.78, 0.8], [0.46, 0.78, 0.8], [0.51, 0.83], [0.51, 0.88], [0.46, 0.93], [-0.46, 0.93], [-0.51, 0.88], [-0.51, 0.83]], { cap: false });
  emblem(K, 0, 0.48, -2.65, 0.28, 0.07);
  for (const s of [-1, 1]) { K.m(0xf58a78, F.gloss); K.panel(s * 1.35, 0.28, -2.66, 1.3, 0.16, 0.03, 0.08); K.panel(s * 1.35, 0.63, -2.66, 1.3, 0.08, 0.03, 0.04); }
  K.m(0xe8b8b0); K.box(0, LIFT / 2, -4.5, 6, LIFT, 2.9, { b: 0, skip: 'y' });
  K.m(0xf6d0c4); K.lathe(0, LIFT, -4.05 - 0.05, [[0.7, 0.005], [0, 0.005]], 28);
  K.push(0, -0.12, 0);
  // countertop items
  K.m(C.brass, F.metal); K.lathe(0.95, 1.05, -2.95, [[0.11, 0], [0.11, 0.03], [0.09, 0.04], [0.08, 0.1], [0.04, 0.14], [0.015, 0.15], [0.015, 0.18], [0, 0.18]], 12);
  K.m(0x5a80c8); K.rbox(1.6, 1.07, -3.0, 0.36, 0.03, 0.46, 0, 0.2); K.m(0xffffff); K.rbox(1.6, 1.09, -3.0, 0.3, 0.01, 0.38, 0, 0.2, 0, { b: 0 });
  vase(K, 2.75, 1.05, -3.45);
  K.m(0xf0b8b0, F.gloss); K.block(3.15, 1.05, -4.6, 0.5, 0.06, 1.1, 0.15);
  for (let i = 0; i < 3; i++) ball(K, 3.15, 1.22, -4.95 + i * 0.35, 0.13, [0xe8483c, 0x3a78e0, 0xe8483c][i], 0.6);
  // brochure stand on the left wing
  K.m(WHITE, F.gloss); K.block(-3.15, 1.05, -4.7, 0.4, 0.12, 0.8, 0.05);
  [0x70c0a0, 0xffc060, 0x80b0f0].forEach((c, i) => { K.m(c); K.rbox(-3.15, 1.25, -4.95 + i * 0.25, 0.04, 0.3, 0.2, 0, 0, 0.2, { b: 0 }); });
  K.pop(); K.pop();
  B.rect(0, -4.3 + CZ / 2, 3.62, 1.72 + CZ / 2);
  B.blob(0, -4.25 + CZ, 3.5, 1.6, 0.6, 0.4);

  // ---- healing machine body
  B.at(MX, MY, MZ, MRY, () => {
    K.m(0xd8d0d8, F.gloss); K.block(0, 0, 0, 1.8, 0.3, 1.0, 0.25);
    K.m(WHITE, F.gloss); K.block(0, 0.25, 0, 1.95, 0.95, 1.1, 0.32, { seg: 6, b: 0.07, ks: 0.92 });
    K.m(RED, F.gloss); K.block(0, 0.98, 0, 1.98, 0.12, 1.13, 0.33, { seg: 6 });
    for (let i = 0; i < 3; i++) { K.e([0x80e0b0, 0xffd060, 0xff8090][i], 1.3); K.ball(-0.3 + i * 0.3, 0.86, 0.56, 0.05, 0.05, 0.03, 8, 5, { ao: 0 }); }
    // two-tier tray
    K.m(0x6a6488, F.gloss); K.block(0, 1.19, 0.27, 1.62, 0.06, 0.44, 0.16, { seg: 4 });
    K.m(WHITE, F.gloss); K.block(0, 1.19, -0.14, 1.7, 0.2, 0.46, 0.16, { seg: 4 });
    K.m(0x6a6488, F.gloss); K.block(0, 1.38, -0.13, 1.6, 0.05, 0.42, 0.15, { seg: 4 });
    for (let i = 0; i < 6; i++) { const [x, y, z] = slotPos(i); K.e(0xff90b0, 0.7, F.pulse); K.ring(x, y - 0.13, z, 0.15, 0.028, 16, 4); }
    // arched tower
    const arch = (w, h) => archPts(w, h, 0.55, 16).map(([x, y]) => [x, y + 1.1]);
    K.m(RED, F.gloss); K.extrude(arch(2.0, 1.85), -0.58, -0.36, { b: 0.06 });
    K.m(WHITE, F.gloss); K.extrude(arch(1.76, 1.7), -0.4, -0.33, { back: false, b: 0.03 });
    K.e(0xffc0d0, 0.7, F.pulse); K.tube(arch(1.88, 1.78).slice(2).map(([x, y]) => [x, y, -0.35]), 0.025, 5);
    for (const s of [-1, 1]) { K.m(WHITE, F.gloss); K.tube(curve([[s * 0.92, 1.15, 0.4], [s * 0.95, 1.6, 0.3], [s * 0.95, 2.1, -0.05], [s * 0.93, 2.35, -0.4]], 10), 0.06, 8); }
    const scr = B.A.add(320, 150, (g, w, h) => {
      P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#3a4a80', '#28305a']));
      g.strokeStyle = 'rgba(120,220,255,.18)'; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      P.heart(g, 66, 78, 38, '#ff7090');
      g.strokeStyle = '#80f0c0'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); [[125, 78], [160, 78], [175, 48], [195, 115], [215, 35], [235, 78], [300, 78]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    });
    B.decalPoly(scr, roundRect(1.36, 0.62, 0.12, 4).map(([x, y]) => [x, y + 2.12]), -0.325, 1, 1.15);
    emblem(K, 0, 2.62, -0.33, 0.13, 0.04);
  });

  // ---- PC
  B.at(6, 0, -5.2, 0, () => {
    K.m(0xd8d0d8, F.gloss); K.block(0, 0, 0, 1.5, 0.12, 0.95, 0.2);
    K.m(WHITE, F.gloss); K.block(0, 0.1, -0.05, 1.4, 0.85, 0.8, 0.2, { seg: 4, b: 0.05 });
    K.m(RED, F.gloss); K.panel(0, 0.52, 0.35, 1.0, 0.5, 0.03, 0.1);
    K.m(WHITE); for (let i = 0; i < 3; i++) K.box(0, 0.4 + i * 0.12, 0.385, 0.6, 0.04, 0.02, { b: 0 });
    K.m(0xe8e0e4, F.gloss); K.block(0, 0.95, 0.08, 1.6, 0.1, 1.05, 0.22, { seg: 4 });
    K.m(0x6a6880); K.block(-0.1, 1.05, 0.32, 0.8, 0.04, 0.3, 0.05, { b: 0.01 });
    K.m(0xf0f0f8); for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) K.box(-0.42 + i * 0.09, 1.095, 0.24 + j * 0.08, 0.07, 0.015, 0.06, { b: 0, skip: 'y' });
    K.m(C.steel, F.metal); K.cyl(0.55, 1.05, 0.3, 0.13, 0.12, 0.05, 14); K.e(0x60c0ff, 1.3); K.cyl(0.55, 1.1, 0.3, 0.09, 0.09, 0.01, 14, { b: 0 });
    K.m(RED, F.gloss); K.panel(0, 1.72, -0.38, 1.6, 1.35, 0.4, 0.25, { seg: 5, b: 0.07, back: true });
    K.m(WHITE, F.gloss); K.panel(0, 1.72, 0.0, 1.42, 1.15, 0.06, 0.18, { seg: 4 });
    B.decalPoly(B.A.add(256, 192, pcScreen), roundRect(1.24, 0.93, 0.1, 3).map(([x, y]) => [x, y + 1.72]), 0.065, 1, 1.2);
    K.m(WHITE, F.gloss); K.panel(0, 2.62, -0.25, 0.9, 0.42, 0.16, 0.2, { back: true, seg: 4 });
    B.decalPoly(B.A.add(180, 70, P.sign('PC', { bg: '#faf4ec', fg: '#d8403c', edge: null, shadow: null, size: 0.85 })), roundRect(0.8, 0.32, 0.15, 4).map(([x, y]) => [x, y + 2.62]), -0.085, 0);
    B.halo(0, 1.8, -0.75, 1.8, 1.6, 0x60a0ff, 0.25);
  });
  B.rect(6, -5.35, 0.8, 0.65); B.blob(6, -5.2, 0.7, 0.45, 0.5, 0.4);

  // ---- floor medallion
  const fz = 1.1;
  K.m(0xf2a898, F.gloss); K.lathe(0, 0, fz, [[2.55, 0.008], [0, 0.008]], seg(56, 32));
  K.m(0xfbf3e8, F.gloss); K.lathe(0, 0, fz, [[2.3, 0.012], [0, 0.012]], seg(56, 32));
  K.m(0xe88a80, F.gloss); K.lathe(0, 0, fz, [[2.12, 0.016], [0, 0.016]], seg(56, 32));
  const halfDisc = (r, a0, y) => { const c = K.v(0, y, fz + (a0 ? 0.1 : -0.1), 0, 1, 0); let prev; for (let i = 0; i <= 24; i++) { const a = a0 + (i / 24) * PI; const v = K.v(Math.cos(a) * r, y, fz + (a0 ? 0.1 : -0.1) + Math.sin(a) * r * 0.95, 0, 1, 0); if (i) K.otri(c, prev, v); prev = v; } };
  K.m(0xee6a58, F.gloss); halfDisc(1.95, PI, 0.02); K.m(0xfff8f0, F.gloss); halfDisc(1.95, 0, 0.02);
  K.m(0xe88a80, F.gloss); K.lathe(0, 0, fz, [[0.72, 0.024], [0, 0.024]], 32);
  K.m(0xfff8f0, F.gloss); K.lathe(0, 0, fz, [[0.52, 0.028], [0, 0.028]], 32);
  // entrance mat
  K.m(0xa83a3c, F.cloth, 'cloth'); K.block(0, 0, 5.15, 3.0, 0.03, 1.3, 0.15, { b: 0.01 });
  B.T.fx = 0; B.T.c = [1, 1, 1]; B.T.flatUV(B.A.add(360, 140, mat2d), 0, 0.034, 5.15, 2.8, 1.1);

  // ---- lounge
  const up = (k) => K.p(2, k, F.cloth, 'cloth');
  for (const s of [-1, 1]) {
    K.p(4, 0.85, F.cloth, 'cloth'); K.block(s * 6.3, 0, 1.0, 3.0, 0.02, 4.4, 0.6, { b: 0.005, seg: 5 });
    K.m(0xfbf3e6, F.cloth, 'cloth'); K.block(s * 6.3, 0, 1.0, 2.7, 0.025, 4.1, 0.5, { b: 0.005, seg: 5 });
    K.p(4, 1, F.cloth, 'cloth'); K.block(s * 6.3, 0, 1.0, 2.5, 0.03, 3.9, 0.45, { b: 0.005, seg: 5 });
    B.at(s * 7.3, 0, 1.0, -s * PI / 2, () => sofa(K, 2.9, up));
    B.rect(s * 7.4, 1.0, 0.6, 1.45); B.blob(s * 7.3, 1.0, 0.45, 1.4, 0.4, 0.4, 0.036);
    B.at(s * 5.85, 0, 1.0, 0, () => {
      coffeeTable(K, 0.55);
      K.m(0xf08080); K.rbox(0.15, 0.545, 0.15, 0.3, 0.03, 0.38, 0, 0.4); K.m(0x70b0e8); K.rbox(0.12, 0.575, 0.13, 0.28, 0.03, 0.36, 0, 0.1);
      K.m(WHITE, F.gloss); K.cyl(-0.2, 0.53, -0.15, 0.06, 0.07, 0.11, 10); K.m(0x9a5a38); K.cyl(-0.2, 0.64, -0.15, 0.055, 0.055, 0.005, 10, { b: 0 });
    });
    B.circ(s * 5.85, 1.0, 0.55); B.blob(s * 5.85, 1.0, 0.2, 0.2, 0.5, 0.35, 0.036);
    // pouf
    K.p(3, 1, F.cloth, 'cloth'); K.lathe(s * 6.0, 0, 2.45, [[0.3, 0, 0.7], [0.38, 0.1, 0.85], [0.4, 0.25], [0.36, 0.4], [0.25, 0.46], [0, 0.45, 0.9]], 18, { crease: -1 });
    B.circ(s * 6.0, 2.45, 0.4); B.blob(s * 6.0, 2.45, 0.2, 0.2, 0.35, 0.35, 0.036);
    floorLamp(B, s * 7.5, -0.95); B.circ(s * 7.5, -0.95, 0.25);
    planter(K, s * 7.3, 5.25, 1.05, C.white, s < 0 ? 0 : 4); B.circ(s * 7.3, 5.25, 0.45); B.blob(s * 7.3, 5.25, 0.15, 0.15, 0.45, 0.4);
  }
  for (const s of [-1, 1]) { planter(K, s * 2.6, 5.35, 0.85, WHITE, [0xff7a8a, 0xfff4e0, 0xffc93a]); B.circ(s * 2.6, 5.35, 0.4); B.blob(s * 2.6, 5.35, 0.15, 0.15, 0.4, 0.4); }
  // wall decor
  const nt = B.A.add(360, 240, P.notice(4)), ps = B.A.add(220, 290, poster);
  B.at(-HW, 0, 1.0, PI / 2, () => { frame(B, 0, 2.45, 1.8, 1.2, nt, C.wood); sconce(B, -1.45, 2.6, 0); });
  B.at(HW, 0, 1.0, -PI / 2, () => frame(B, -0.75, 2.45, 0.95, 1.25, ps, WHITE));
  B.at(0, 0, -HD, 0, () => { sconce(B, 4.4, 2.9, 0); sconce(B, 7.55, 2.9, 0); });
  // wall clock above the PC
  B.at(6, 3.65, -HD, 0, () => {
    K.m(RED, F.gloss); K.disc(0, 0, 0, 0.45, 0.1, 28); K.m(WHITE); K.disc(0, 0, 0.1, 0.37, 0.02, 28);
    K.m(C.ink); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.box(Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0.125, 0.03, 0.03, 0.01, { b: 0 }); }
    K.rbox(0.07, 0.07, 0.13, 0.04, 0.22, 0.01, 0, 0, -0.8, { b: 0 }); K.rbox(-0.1, 0.03, 0.135, 0.26, 0.03, 0.01, 0, 0, -0.3, { b: 0 });
  });
  // refreshment corner on the right wall
  B.at(HW - 0.4, 0, -3.9, -PI / 2, () => {
    K.m(WHITE, F.gloss); K.block(0, 0, 0, 0.6, 1.05, 0.55, 0.1);
    K.m(0x8ac8f0, F.gloss); K.lathe(0, 1.05, 0, [[0.08, 0], [0.22, 0.1], [0.23, 0.5], [0.18, 0.56], [0, 0.57]], 16, { crease: 0.2 });
    K.m(RED); K.box(-0.1, 0.85, 0.29, 0.07, 0.07, 0.06); K.m(C.blue); K.box(0.1, 0.85, 0.29, 0.07, 0.07, 0.06);
  });
  B.circ(HW - 0.4, -3.9, 0.38);
  return B.finish();
}
const slotPos = (i) => [-0.48 + (i % 3) * 0.48, i < 3 ? 1.57 : 1.39, i < 3 ? -0.12 : 0.28];

// ---------------------------------------------------------------- local touches
function cluster(K, x, y, z, s) {
  stone(K, x, y - 0.15 * s, z, 0.36 * s, 0x8a80a0, 0.8, 1);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; stone(K, x + Math.cos(a) * 0.4 * s, y - 0.18 * s, z + Math.sin(a) * 0.32 * s, 0.18 * s, 0x9a90b0, 0.9, 1 + (i % 2)); }
  gem(K, x, y, z, 0.13 * s, 1.0 * s, 0x78c8ff, 0.05, 0.05, 1.25);
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, t = 0.45 + (i % 2) * 0.25; gem(K, x + Math.cos(a) * 0.15 * s, y + 0.05 * s, z + Math.sin(a) * 0.12 * s, (0.07 + (i % 3) * 0.02) * s, (0.4 + ((i * 7) % 5) * 0.08) * s, i % 2 ? 0xc890ff : 0x90e0ff, Math.sin(a) * t, -Math.cos(a) * t, 1.2); }
}
function local(id, T) {
  const B = new Build(id.charCodeAt(0) * 13, HW, HD, [1024, 1280]), K = B.K;
  surroundings(B, T.out);
  const view = B.A.add(300, 400, P.landscape(T.view, 3)), view2 = B.A.add(400, 260, P.landscape(T.view, 8));
  const tag = B.A.add(480, 80, P.sign(T.name, { bg: '#fff6ea', fg: P.css(new THREE.Color(T.pal[1]).multiplyScalar(0.55).getHex()), edge: null, shadow: null, size: 0.7, spacing: 0.1 }));
  B.at(0, 0, -HD, 0, () => {
    if (id !== 'c_center') windowFrame(B, -6.0, 1.75, 1.9, 2.5, view, { curtain: T.pal[3] });
    K.m(WHITE, F.gloss); K.panel(0, 3.17, 0.34, 2.0, 0.3, 0.16, 0.14);
    B.decal(tag, 0, 3.17, 0.505, 1.6, 0.26, 0);
  });
  if (id !== 'c_center') sunbeam(B, -6.0, 1.75, 1.9, 2.5, -HD, 0xffe2b0, 0.1, 1.0, 4.5);
  B.at(HW, 0, 1.0, -PI / 2, () => frame(B, 0.6, 2.45, 1.2, 0.78, view2, T.pal[4]));
  B.at(-HW, 0, -3.4, PI / 2, () => windowFrame(B, 0, 1.75, 1.7, 2.3, view));
  B.at(HW, 0, -2.6, -PI / 2, () => frame(B, 0, 2.5, 2.0, 1.3, view2, T.pal[4]));
  vase(K, -5.95, 0.53, 0.85, T.flowers, T.pal[2], 0.8);

  // feature spot in the back-left corner, under the window: x -7.6..-4.4, z -6..-5.1
  B.rect(-6.1, -5.55, 1.9, 0.45); B.blob(-6, -5.5, 1.5, 0.35, 0.4, 0.4);
  if (id === 'v_center') {
    K.m(C.wood, 0, 'wood'); K.block(-6, 0, -5.55, 3.2, 0.7, 0.75, 0.12);
    K.m(C.woodDark, 0, 'wood'); K.block(-6, 0.68, -5.55, 3.3, 0.1, 0.85, 0.12);
    const Fl = K.flora;
    for (let i = 0; i < 6; i++) Fl.shrub(-7.3 + i * 0.52, 1.02, -5.5, 0.38, { n: 3, pal: i % 2 ? 'green' : 'cool', flowers: T.flowers, nf: 4, minY: -0.4 });
    for (let i = 0; i < 4; i++) Fl.ivy(-7.2 + i * 0.8, 0.95, -5.1, 0.8, 0.5 + K.R() * 0.3);
    for (const x of [-7.6, -4.5]) { Fl.ivy(x, 4.6, -5.62, 0.8, 2.6, 'cool'); Fl.ivy(x + 0.15, 4.6, -5.56, 0.7, 1.6); }
    Fl.ivy(-6.9, 4.6, -5.6, 0.9, 0.9); Fl.ivy(-5.2, 4.6, -5.6, 0.9, 1.1);
    for (let i = 0; i < 9; i++) Fl.clump(-7.8 + i * 0.42, 4.55 - Math.sin((i / 8) * PI) * 0.15, -5.68, 0.32, 0.22, 0.24, { pal: i % 2 ? 'green' : 'cool', flowers: [T.flowers[i % 3]], nf: 1 });
    planter(K, -7.3, -1.9, 1.0, 0xd8805a, 1); B.circ(-7.3, -1.9, 0.45);
    planter(K, 7.3, -2.4, 1.0, 0xd8805a, T.flowers); B.circ(7.3, -2.4, 0.45);
  } else if (id === 'p_center') {
    const sw = { cols: [0xb8aea4, 0xa8a098, 0xc4b8a8, 0xaaa6a4], col: 0xc0b8b0, d: 0.07, row: 0.3 };
    const run = (x0, x1) => { K.push(0, 0, 0.15); stoneWall(K, x0, x1, 0, 1.2, sw); K.m(0xd0c6ba, 0, 'stone'); K.box((x0 + x1) / 2, 1.24, -0.02, x1 - x0, 0.1, 0.28, { b: 0.03 }); K.pop(); };
    B.at(0, 0, -HD, 0, () => { run(-8, -3.8); run(3.8, 8); });
    for (const s of [-1, 1]) B.at(s * HW, 0, -1.7, -s * PI / 2, () => run(-4.3, 4.3));
    K.m(0x9a9088, 0, 'stone'); K.block(-6, 0, -5.55, 3.0, 0.75, 0.75, 0.04);
    K.push(-6, 0, -5.17); stoneWall(K, -1.48, 1.48, 0, 0.75, { ...sw, row: 0.25, d: 0.05 }); K.pop();
    K.m(C.woodDark, 0, 'wood'); K.block(-6, 0.75, -5.55, 3.15, 0.1, 0.85, 0.1);
    // ammonite and geode
    K.push(-6.8, 1.2, -5.5, 0.3); ammonite(K, 0.36, 0xd8c0a0); K.pop();
    stone(K, -5.2, 0.85, -5.58, 0.24, 0x8a8078, 0.8, 2);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, t = i ? 0.3 + (i % 3) * 0.2 : 0; gem(K, -5.2 + Math.cos(a) * 0.1 * (i ? 1 : 0), 1.05, -5.55 + Math.sin(a) * 0.08 * (i ? 1 : 0), i ? 0.05 : 0.08, i ? 0.2 + (i % 4) * 0.05 : 0.45, 0xc090f0, Math.sin(a) * t, -Math.cos(a) * t, 1.2); }
    vase(K, -5.95, 0.85, -5.55, T.flowers, 0x7f93a8, 1.2);
    planter(K, -7.3, -1.9, 1.0, 0xa8a09a, 1, 'autumn'); B.circ(-7.3, -1.9, 0.45);
    planter(K, 7.3, -2.4, 1.0, 0xa8a09a, T.flowers); B.circ(7.3, -2.4, 0.45);
  } else if (id === 'm_center') {
    K.m(C.woodDark, 0, 'planks'); K.block(-6, 0, -5.55, 3.1, 0.8, 0.75, 0.08);
    K.m(C.wood, 0, 'wood'); K.block(-6, 0.8, -5.55, 3.25, 0.1, 0.85, 0.08);
    cluster(K, -6.7, 1.0, -5.58, 0.75);
    B.halo(-6.6, 1.4, -5.9, 1.3, 1.1, 0x60b0ff, 0.4);
    // crescent moon on a stand
    K.m(C.brass, F.metal); K.cyl(-5.1, 0.9, -5.55, 0.18, 0.14, 0.06, 12); K.cyl(-5.1, 0.9, -5.55, 0.02, 0.02, 0.3, 6);
    const cres = Array.from({ length: 17 }, (_, i) => { const a = 0.8 + (i / 16) * (TAU - 1.6); return [-5.1 + Math.cos(a) * 0.26, 1.5 + Math.sin(a) * 0.26, -5.55]; });
    K.e(0xffe090, 1.3, F.soft); K.tube(cres, (t) => 0.012 + 0.1 * Math.sin(t * PI), 10);
    B.halo(-5.1, 1.5, -5.9, 0.8, 0.8, 0xffd080, 0.35);
    // timber beams and a hiker's pack
    for (const x of [-7.8, 7.8]) { K.m(C.woodDark, 0, 'wood'); K.box(x, 2.4, -5.88, 0.28, 4.8, 0.24, { ao: 0.3 }); }
    for (const s of [-1, 1]) for (const z of s < 0 ? [-5.0, -1.8, -0.7] : [-4.6, -0.7]) { K.box(s * 7.9, 2.4, z, 0.22, 4.8, 0.26, { ao: 0.3 }); }
    K.push(7.3, 0, -2.4, -0.6); K.m(0xe08a40, F.cloth, 'cloth'); K.puff(0, 0.4, 0, 0.6, 0.8, 0.42, 0.4); K.m(0x5a8a60, F.cloth, 'cloth'); K.puff(0, 0.3, 0.22, 0.42, 0.36, 0.16, 0.4);
    K.m(0x6a90d0, F.cloth, 'cloth'); K.rod([-0.38, 0.88, 0], [0.38, 0.88, 0], 0.14, 0.14, 12, { bottom: true }); K.pop(); B.circ(7.3, -2.4, 0.4);
    cluster(K, -7.25, 0.22, -1.9, 1.15);
    B.circ(-7.3, -1.9, 0.5); B.pool(-7.0, 0.03, -1.9, 1.5, 1.5, 0x60b0ff, 0.35);
  } else {
    // aquarium
    K.m(WHITE, F.gloss); K.block(-6, 0, -5.55, 3.1, 0.6, 0.75, 0.1);
    K.m(0x4aa8d8, F.gloss); K.block(-6, 0.6, -5.55, 3.15, 0.08, 0.8, 0.1); K.block(-6, 2.5, -5.55, 3.15, 0.16, 0.8, 0.1); for (const s of [-1, 1]) K.box(-6 + s * 1.52, 1.6, -5.25, 0.1, 1.9, 0.12);
    const aq = B.A.add(600, 380, (g, w, h) => {
      const R = rng(5); P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#7ae0f0', '#2a90d0', '#1c60b0']));
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.moveTo(60 + i * 100, 0); g.lineTo(100 + i * 100, 0); g.lineTo(40 + i * 100, h); g.lineTo(-10 + i * 100, h); g.fill(); }
      for (let i = 0; i < 8; i++) P.ell(g, i * 85, h - 30, 60, 50 + R() * 60, 'rgba(30,70,150,.5)');
      P.ell(g, w / 2, h + 20, w * 0.7, 55, '#f0d8a0');
      for (let i = 0; i < 14; i++) { g.strokeStyle = i % 2 ? '#3aa868' : '#60c870'; g.lineWidth = 8; g.lineCap = 'round'; const x = R() * w, l = 80 + R() * 140; g.beginPath(); g.moveTo(x, h - 20); g.bezierCurveTo(x - 20, h - 20 - l * 0.4, x + 20, h - 20 - l * 0.7, x, h - 20 - l); g.stroke(); }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) P.circ(g, 120 + i * 130 + (R() - 0.5) * 40, h - 35 - R() * 25, 12, ['#ff8aa0', '#ffa860'][i % 2]);
      for (let i = 0; i < 12; i++) { const x = 50 + R() * (w - 100), y = 40 + R() * 240, c = ['#ff9040', '#ffe060', '#ff7090', '#ffffff'][i % 4], d = i % 2 ? 1 : -1; g.save(); g.translate(x, y); g.scale(1.5, 1.5); P.ell(g, 0, 0, 16, 10, c); g.fillStyle = c; g.beginPath(); g.moveTo(-d * 10, 0); g.lineTo(-d * 28, -10); g.lineTo(-d * 28, 10); g.fill(); P.circ(g, d * 7, -2, 2.5, '#223'); g.restore(); }
      for (let i = 0; i < 16; i++) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(R() * w, R() * h * 0.7, 3 + R() * 4, 0, 7); g.stroke(); }
    });
    K.m(0x3aa0d8, F.gloss); K.box(-6, 1.6, -5.57, 3.0, 1.85, 0.68, { b: 0 });
    B.decal(aq, -6, 1.59, -5.22, 2.96, 1.82, 2, 1.1);
    B.at(0, 0, -HD, 0, () => frame(B, -6, 3.6, 1.9, 1.0, view2, WHITE));
    B.pool(-6, 0.03, -4.6, 2.2, 1.2, 0x40b0ff, 0.3);
    // wave band
    B.at(0, 0, -HD, 0, () => { for (const [x0, x1] of [[-8, -3.85], [3.85, 8]]) { K.m(0x6ac0e8, F.gloss); const pts = [[x0, 0.2], [x1, 0.2]]; for (let i = 24; i >= 0; i--) { const x = x0 + ((x1 - x0) * i) / 24; pts.push([x, 0.6 + Math.sin(x * 3) * 0.12]); } K.extrude(pts, 0.1, 0.14, { back: false, b: 0 }); } });
    planter(K, -7.3, -1.9, 1.0, 0x6ab8e0, 1, 'blossom'); B.circ(-7.3, -1.9, 0.45);
    planter(K, 7.3, -2.4, 1.0, 0x6ab8e0, T.flowers); B.circ(7.3, -2.4, 0.45);
  }
  return B.finish();
}

// ---------------------------------------------------------------- assembly
export function buildCenter(A) {
  const town = townTheme(A.id, 'center');
  const id = town ? A.id : THEMES[A.id] ? A.id : 'v_center', T = town || THEMES[id];
  const R = (town ? townRoom(town) : setupRoom)(A, { sunDir: [0.5, 0.95, 0.6], sunColor: 0xfff0dc, sunPower: 1.9, ambSky: [0.5, 0.5, 0.64], ambGround: [0.44, 0.37, 0.4], charFill: [0.06, 0.05, 0.05] }, {
    pal: T.pal, haze: 0x9cc4c8, hazeRange: [3, 20], hazeK: 0.85, pulse: 0xff70a0,
    lights: [[0, 3.2, -3.5, 6, 0xffd8b0, 0.25], [6, 1.8, -4.3, 3, 0x60a0ff, 0.35], [-7, 2, -0.9, 3.2, 0xffb060, 0.35], [7, 2, -0.9, 3.2, 0xffb060, 0.35]],
  });
  const tex = town ? townFloor(town) : cached('cfloor' + id, () => floorTex(HW, HD, (g) => {
    g.fillStyle = T.floor; g.fillRect(-HW, -HD, 16, 12);
    g.strokeStyle = '#e8a898'; g.lineWidth = 0.5; g.strokeRect(-7.2, -5.2, 14.4, 10.4);
    g.fillStyle = '#f0b8a8'; g.fillRect(-1.3, 3, 2.6, 3); g.fillRect(-1.3, -2.9, 2.6, 1.9); g.fillStyle = '#e88a7c'; for (const s of [-1.3, 1.15]) { g.fillRect(s, 3, 0.15, 3); g.fillRect(s, -2.9, 0.15, 1.9); }
  }, 48));
  addFloor(A, R, tex, town ? town.floorOpts : { style: 1, tile: 1, sheen: 0.1, grout: 0.1 });
  mount(A, town ? townLayout(town, cached('center', layout)) : cached('center', layout), R);
  mount(A, cached('center:' + id, () => (town ? townLocal(town) : local(id, T))), R);
  if (town) townFx(A, R, town);
  A.pcSpot = { x: 6, z: -4 };
  A.ground = (x, z) => (Math.abs(x) < 3 && z < -3.3 ? LIFT : 0);
  A.cam = { pitch: 0.62, dist: 11, minPitch: 0.45, maxYaw: 0.4, maxDist: 15 };

  // healing animation
  const grp = new THREE.Group(); grp.position.set(MX, MY, MZ); grp.rotation.y = MRY; A.scene.add(grp);
  const glowG = part('healGlow', (K) => { K.e(0xffb0c8, 2.4); K.ball(0, 0, 0, 0.155, 0.155, 0.155, 14, 10, { ao: 0 }); });
  const balls = [], glows = [];
  for (let i = 0; i < 6; i++) {
    const b = mesh(ballGeo(0xe8483c, 0.14, true), R.mat, false); b.position.set(...slotPos(i)); b.userData.home = b.position.clone(); grp.add(b); balls.push(b);
    const g = mesh(glowG, R.mat, false, false); grp.add(g); glows.push(g);
  }
  const add = (o, y, z = 0.1) => { o.position.set(0, y, z); grp.add(o); return o; };
  const col = add(beam(0.8, 1.1, 3.0, 0xff70a8), 1.3);
  const hearts = add(particles({ n: 22, box: [1.5, 2.8, 1.0], size: 0.2, col: 0xff4f88, k: 1.4, solid: true, speed: 0.45, shape: 2, swirl: 4, drift: 0.1, seed: 3 }), 1.5, 0.3);
  const sparks = add(particles({ n: 36, box: [1.4, 3.0, 1.0], size: 0.2, col: 0xffe0a0, k: 2.6, speed: 0.6, shape: 1, swirl: -5, drift: 0.1, seed: 4 }), 1.3, 0.3);
  const rings = [0, 1, 2].map(() => add(wave(0xff90c0), 1.4));
  const floorWave = wave(0xff6a98); floorWave.position.set(0, 0.05, 1.1); A.scene.add(floorWave);
  const lobby = particles({ n: 40, box: [2.4, 2.6, 2.4], size: 0.16, col: 0xffb0c8, k: 2.2, speed: 0.5, shape: 1, swirl: 3, drift: 0.1, seed: 9 }); lobby.position.set(0, 0, 1.1); A.scene.add(lobby);
  A.scene.add(particles({ n: 50, box: [7.5, 4.5, 5.5], size: 0.05, col: 0xfff0d0, k: 1.2, speed: 0.03, drift: 0.5, alpha: 0.6 }));

  const ev = eventTimer(3.8);
  A.onEvent = (name) => { if (name === 'heal') ev.fire(); };
  const update = (dt) => {
    ev.step(dt);
    const e = ev.on ? ev.t : -1, k = ev.on ? smooth(0, 0.35, e) * (1 - smooth(2.8, 3.8, e)) : 0;
    // three pulses, like the healing chime
    const beat = ev.on && e > 1.1 && e < 2.6 ? Math.max(0, Math.sin(((e - 1.1) / 0.5) * PI)) : 0;
    R.u.uPulse.value = k * (0.45 + 0.6 * beat);
    setLight(R.u, 4, MX, 2.2, MZ + 1.0, 6, 0xff70a0, k * (0.5 + 0.5 * beat));
    balls.forEach((b, i) => {
      const h = b.userData.home, lt = e - 0.2 - i * 0.14, on = ev.on && lt > 0;
      const hop = on ? Math.sin(clamp(lt / 0.4, 0, 1) * PI) * 0.25 + (0.1 + beat * 0.08) * k : 0;
      b.position.set(h.x, h.y + hop, h.z);
      b.rotation.y = on ? ease.out(clamp(lt / 0.6, 0, 1)) * TAU : 0;
      b.rotation.z = on ? Math.sin(e * 10 + i) * 0.12 * k : 0;
      const g = glows[i], gs = !on ? 0 : lt < 0.3 ? 1 + 0.35 * Math.sin((lt / 0.3) * PI) : beat > 0.25 ? 0.98 + beat * 0.12 : 0;
      g.visible = gs > 0; g.position.copy(b.position); g.scale.setScalar(Math.max(gs, 0.001));
    });
    setA(col, k * (0.5 + 0.5 * beat)); setA(hearts, k); setA(sparks, k);
    rings.forEach((w, i) => { const p = ev.on ? (e * 1.1 + i / 3) % 1 : 0; w.position.y = 1.35 + p * 2.0; w.scale.setScalar(0.7 + p * 0.8); setA(w, k * (1 - p) * 1.4); });
    const fp = ev.on ? clamp((e - 1.1) / 1.8, 0, 1) : 0; floorWave.scale.setScalar(0.5 + ease.out(fp) * 7); setA(floorWave, fp > 0 && fp < 1 ? (1 - fp) * 1.6 : 0);
    setA(lobby, ev.on ? smooth(1.0, 1.5, e) * (1 - smooth(2.8, 3.8, e)) : 0);
  };
  update(0, 0); A.updaters.push(update);
  return true;
}
