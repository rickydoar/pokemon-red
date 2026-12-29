import * as THREE from 'three';
import { Build, F, PI, TAU, Q, seg, cached, part, mesh, mount, setupRoom, floorTex, addFloor, setLight, eventTimer, archPts, roundRect, curve, sag, mix, mul, glassMat, FONT } from './kit.js';
import { C, planter, windowFrame, shell, surroundings } from './props.js';
import { stone } from './flora.js';
import { skeleton, shuttle, ammonite, domeFossil, gem } from './exhibits.js';
import * as P from './paint.js';
import { particles, beam, wave, setA } from './fx.js';
import { clamp, smooth, ease, rng } from '../../../core.js';

const HW = 9, HD = 6, H = 6.2, STEP = 2.4;
const MARBLE = 0xefe6d6, STONE = 0xcfc2ae, TEAL = 0x2f6a72, NAVY = 0x2c3f78, WINE = 0xa8323e, GOLD = 0xe2ad4e, WALNUT = 0x8a5438, INK = 0x34364a;
const RX = 0.1, RZ = -4.6; // revival chamber
const SX = -5.3, SZ = -0.9, SRY = -0.22; // skeleton
const TX = 5.8, TZ = -1.3, TRY = PI + 0.75; // shuttle

// ---------------------------------------------------------------- paintings
const serif = { font: FONT.serif, weight: 700 };
function title(g, w, h) {
  P.fill(g, w, h, P.grad(g, 0, 0, 0, h, ['#efe4cc', '#dccdb0']));
  g.strokeStyle = '#b88a3a'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 2; g.strokeRect(20, 20, w - 40, h - 40);
  P.text(g, 'PEWTER MUSEUM OF SCIENCE', w / 2, h / 2 + 4, 92, '#7a5420', { ...serif, max: w * 0.9, spacing: 0.08, shadow: 'rgba(255,250,235,.8)' });
}
function plaque(a, b) {
  return (g, w, h) => {
    P.fill(g, w, h, '#f4ead4'); g.fillStyle = '#2f6a72'; g.fillRect(0, 0, w, h * 0.42);
    P.text(g, a, w / 2, h * 0.22, h * 0.3, '#f8e2a8', { ...serif, max: w * 0.9, spacing: 0.05 });
    P.text(g, b, w / 2, h * 0.62, h * 0.17, '#5a4a40', { font: FONT.sans, weight: 600, max: w * 0.86 });
    g.fillStyle = 'rgba(90,74,64,.35)'; g.fillRect(w * 0.2, h * 0.8, w * 0.6, 4);
  };
}
function prehistoric(g, w, h) {
  const R = rng(12);
  P.fill(g, w, h, P.grad(g, 0, 0, 0, h * 0.75, ['#e8784a', '#f6b060', '#fbe0a0']));
  P.glow(g, w * 0.68, h * 0.42, h * 0.5, 'rgba(255,245,200,.9)'); P.circ(g, w * 0.68, h * 0.42, h * 0.11, '#fff4cc');
  for (let i = 0; i < 9; i++) P.ell(g, R() * w, h * (0.1 + R() * 0.3), 60 + R() * 120, 8 + R() * 10, 'rgba(255,230,200,.35)');
  // volcano
  for (let i = 0; i < 10; i++) P.circ(g, w * 0.25 + i * 14 + R() * 20, h * 0.26 - i * 12, 18 + i * 5, 'rgba(120,80,90,.35)');
  g.fillStyle = '#a8605a'; g.beginPath(); g.moveTo(w * 0.02, h * 0.8); g.quadraticCurveTo(w * 0.2, h * 0.5, w * 0.22, h * 0.28); g.lineTo(w * 0.29, h * 0.28); g.quadraticCurveTo(w * 0.32, h * 0.5, w * 0.5, h * 0.8); g.fill();
  g.strokeStyle = '#ffb040'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.25, h * 0.29); g.lineTo(w * 0.24, h * 0.4); g.lineTo(w * 0.26, h * 0.5); g.stroke();
  P.glow(g, w * 0.255, h * 0.28, 60, 'rgba(255,160,60,.8)');
  const ridge = (y, a, c, f) => { g.fillStyle = c; g.beginPath(); g.moveTo(-5, h + 5); for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, y - a * (0.5 + 0.5 * Math.sin(x * f + y)) - a * 0.3 * Math.sin(x * f * 3.1)); g.lineTo(w + 5, h + 5); g.fill(); };
  ridge(h * 0.7, 50, '#c88a6a', 0.012); ridge(h * 0.78, 40, '#7a8a5a', 0.02);
  // flying reptiles
  g.fillStyle = '#6a4050';
  for (const [x, y, s] of [[0.5, 0.2, 1], [0.58, 0.28, 0.7], [0.84, 0.22, 0.8]]) { g.save(); g.translate(w * x, h * y); g.scale(s, s); g.beginPath(); g.moveTo(-50, -6); g.quadraticCurveTo(-20, -22, 0, 0); g.quadraticCurveTo(20, -22, 50, -6); g.quadraticCurveTo(22, -4, 6, 8); g.lineTo(0, 16); g.lineTo(-6, 8); g.quadraticCurveTo(-22, -4, -50, -6); g.fill(); g.restore(); }
  ridge(h * 0.88, 30, '#4f7a4a', 0.03);
  for (let i = 0; i < 40; i++) { const x = R() * w, y = h * (0.86 + R() * 0.14); for (let k = -3; k <= 3; k++) P.ell(g, x + k * 9, y - 18 + Math.abs(k) * 5, 6, 22, i % 2 ? '#3f6a44' : '#5f8a48', k * 0.4); }
}
function cosmos(g, w, h) {
  const R = rng(7);
  P.fill(g, w, h, P.grad(g, 0, 0, w, h, ['#1a2050', '#2c3a80', '#4a3a88']));
  for (const [x, y, r, c] of [[0.3, 0.4, 0.5, 'rgba(120,100,255,.4)'], [0.7, 0.6, 0.5, 'rgba(255,120,200,.3)'], [0.5, 0.2, 0.4, 'rgba(80,200,255,.3)']]) P.glow(g, w * x, h * y, h * r, c);
  for (let i = 0; i < 260; i++) P.circ(g, R() * w, R() * h, 0.6 + R() * R() * 2.4, `rgba(255,255,255,${0.4 + R() * 0.6})`);
  for (let i = 0; i < 10; i++) P.sparkle(g, R() * w, R() * h, 6 + R() * 8, '#fff6d8');
  // ringed planet
  const px = w * 0.74, py = h * 0.32, pr = h * 0.15;
  g.strokeStyle = 'rgba(255,220,170,.7)'; g.lineWidth = 9; g.beginPath(); g.ellipse(px, py, pr * 1.9, pr * 0.45, -0.3, PI, TAU); g.stroke();
  const gr = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, 2, px, py, pr); gr.addColorStop(0, '#ffd8a0'); gr.addColorStop(1, '#c8705a'); P.circ(g, px, py, pr, gr);
  g.beginPath(); g.ellipse(px, py, pr * 1.9, pr * 0.45, -0.3, 0, PI); g.stroke();
  // earth limb
  const ex = w * 0.3, ey = h * 1.75, er = h * 1.05;
  P.glow(g, ex, ey, er * 1.15, 'rgba(100,200,255,.9)');
  g.save(); g.beginPath(); g.arc(ex, ey, er, 0, 7); g.clip(); P.fill(g, w, h, P.grad(g, 0, h * 0.7, 0, h, ['#5ab0f0', '#2a60b8']));
  for (let i = 0; i < 5; i++) { const cx = 60 + i * 150 + R() * 50, cy = h * (0.82 + R() * 0.15); for (let j = 0; j < 7; j++) P.ell(g, cx + (R() - 0.5) * 110, cy + (R() - 0.5) * 40, 25 + R() * 35, 12 + R() * 14, j % 3 ? '#62b878' : '#a8c878', (R() - 0.5) * 0.6); }
  for (let i = 0; i < 14; i++) P.ell(g, R() * w * 0.8, h * (0.74 + R() * 0.28), 30 + R() * 50, 4 + R() * 5, 'rgba(255,255,255,.55)', (R() - 0.5) * 0.3);
  g.restore();
  P.circ(g, w * 0.16, h * 0.3, h * 0.08, '#e8e4f0'); P.circ(g, w * 0.15, h * 0.28, 8, '#c8c4d8'); P.circ(g, w * 0.18, h * 0.33, 6, '#c8c4d8');
}
function banner(bg, icon) {
  return (g, w, h) => {
    P.fill(g, w, h, bg);
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(w * 0.2, 0, w * 0.25, h); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(w * 0.65, 0, w * 0.2, h);
    g.strokeStyle = '#f0c868'; g.lineWidth = 6; g.strokeRect(12, -10, w - 24, h - 4);
    g.fillStyle = '#f0c868'; g.fillRect(0, 30, w, 10); g.fillRect(0, h - 60, w, 8);
    const x = w / 2, y = h * 0.42, r = w * 0.3; g.strokeStyle = '#f8dc90'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath();
    if (icon === 0) { for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * 15, d = r * t; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } }
    else if (icon === 1) { for (let i = 0; i < 3; i++) { g.moveTo(x + r * Math.cos(i), y + r * Math.sin(i)); g.ellipse(x, y, r, r * 0.38, i * 1.047, 0, 7); } }
    else { g.moveTo(x, y - r * 1.2); g.quadraticCurveTo(x + r * 0.7, y - r * 0.3, x + r * 0.4, y + r * 0.6); g.lineTo(x - r * 0.4, y + r * 0.6); g.quadraticCurveTo(x - r * 0.7, y - r * 0.3, x, y - r * 1.2); g.moveTo(x + r * 0.2, y - r * 0.2); g.arc(x, y - r * 0.2, r * 0.2, 0, 7); }
    g.stroke();
    P.text(g, ['FOSSILS', 'SCIENCE', 'SPACE'][icon], x, h * 0.68, 40, '#f8dc90', { ...serif, max: w * 0.75, spacing: 0.06 });
  };
}
function chart(g, w, h) {
  P.fill(g, w, h, '#efe0c0'); g.strokeStyle = '#8a6a48'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
  P.text(g, 'STRATA OF MT. MOON', w / 2, 44, 34, '#6a4a30', { ...serif, max: w - 60 });
  const cols = ['#8aa860', '#d8b880', '#c89060', '#a87868', '#8a8098'];
  cols.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(30, h - 30); for (let x = 30; x <= w - 30; x += 10) g.lineTo(x, 80 + i * 38 + Math.sin(x * 0.03 + i) * 8); g.lineTo(w - 30, h - 30); g.fill(); });
  g.strokeStyle = '#fff4dc'; g.lineWidth = 4;
  for (const [x, y] of [[90, 140], [250, 180], [150, 220]]) { g.beginPath(); for (let i = 0; i < 40; i++) g.lineTo(x + Math.cos(i * 0.35) * i * 0.4, y + Math.sin(i * 0.35) * i * 0.4); g.stroke(); }
}
function consoleScreen(g, w, h) {
  P.fill(g, w, h, '#123a48'); g.strokeStyle = '#60f0d8'; g.lineWidth = 4;
  for (const s of [0, PI]) { g.beginPath(); for (let x = 20; x < w - 20; x += 5) g.lineTo(x, h * 0.4 + Math.sin(x * 0.06 + s) * 26); g.stroke(); }
  g.lineWidth = 2; for (let x = 25; x < w - 20; x += 14) { g.beginPath(); g.moveTo(x, h * 0.4 + Math.sin(x * 0.06) * 26); g.lineTo(x, h * 0.4 - Math.sin(x * 0.06) * 26); g.stroke(); }
  for (let i = 0; i < 6; i++) P.rr(g, 20 + i * 38, h * 0.75, 30, 18, 4, i < 4 ? '#60f0d8' : '#2a6a78');
}

// ---------------------------------------------------------------- architecture pieces
function column(K, x, z, h) {
  K.m(STONE, F.marble); K.block(x, 0, z, 0.95, 0.3, 0.95, 0.05);
  K.m(MARBLE, F.marble);
  K.lathe(x, 0.3, z, [[0.44, 0, 0.8], [0.46, 0.08], [0.4, 0.16], [0.37, 0.2], [0.4, 0.25], [0.34, 0.32]], seg(20));
  // fluted shaft
  const fl = seg(12, 8), n = fl * 3;
  K.grid(n, 4, (u, v) => { const a = -u * TAU, r = (0.33 - v * 0.05 + Math.sin(v * PI) * 0.015) - (Math.round(u * n) % 3 === 1 ? 0.03 : 0); return [x + Math.cos(a) * r, 0.6 + v * (h - 1.5), z + Math.sin(a) * r, Math.round(u * n) % 3 === 1 ? 0.82 : 1]; }, { su: 2, sv: h });
  K.lathe(x, h - 0.92, z, [[0.28, 0], [0.32, 0.04], [0.29, 0.1], [0.31, 0.25], [0.42, 0.5], [0.48, 0.6], [0.48, 0.65]], seg(20));
  K.m(GOLD, F.metal); K.ring(x, h - 0.86, z, 0.31, 0.03, 20, 5);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.ball(x + Math.cos(a) * 0.38, h - 0.5, z + Math.sin(a) * 0.38, 0.08, 0.1, 0.08, 6, 4); }
  K.m(MARBLE, F.marble); K.block(x, h - 0.28, z, 1.05, 0.28, 1.05, 0.04);
}
function wallRun(K, len, h, full, col = TEAL) {
  K.m(STONE, F.marble); K.box(0, 0.6, 0.06, len, 1.2, 0.12, { b: 0, ao: 0.3, skip: 'yz' });
  K.m(0x9a8c80, F.marble); K.box(0, 0.12, 0.13, len, 0.24, 0.06, { b: 0.02 });
  K.m(MARBLE, F.marble); K.box(0, 1.24, 0.1, len, 0.12, 0.22, { b: 0.03 });
  for (let x = -len / 2 + 0.8; x < len / 2 - 0.6; x += 1.6) { K.m(0xbfb09a, F.marble); K.panel(x, 0.7, 0.12, 1.25, 0.66, 0.03, 0.04, { b: 0.012 }); }
  if (!full) return;
  K.m(col, 0, 'plaster'); K.grid(6, 4, (u, v) => [(u - 0.5) * len, 1.3 + v * (h - 2.2), 0.02, 0.8 + 0.3 * Math.sin(v * PI)], { su: len, sv: h });
  K.m(GOLD, F.metal); K.box(0, 1.42, 0.05, len, 0.04, 0.05, { b: 0 });
  K.m(MARBLE, F.marble);
  K.box(0, h - 0.85, 0.1, len, 0.2, 0.2, { b: 0.04 });
  K.box(0, h - 0.55, 0.08, len, 0.45, 0.16, { b: 0.02, ao: 0.2 });
  K.box(0, h - 0.18, 0.2, len, 0.36, 0.42, { b: 0.06, ao: 0.3 });
  K.m(GOLD, F.metal); K.box(0, h - 0.55, 0.17, len, 0.06, 0.03, { b: 0 });
  if (Q > 0.5) { K.m(STONE); for (let x = -len / 2 + 0.2; x < len / 2; x += 0.4) K.box(x, h - 0.42, 0.22, 0.18, 0.12, 0.12, { b: 0, skip: 'zY' }); }
}
function hangBanner(B, x, top, w, h, r) {
  const K = B.K;
  K.m(GOLD, F.metal); K.rod([x - w / 2 - 0.12, top, 0.25], [x + w / 2 + 0.12, top, 0.25], 0.035, 0.035, 6);
  for (const s of [-1, 1]) K.ball(x + s * (w / 2 + 0.14), top, 0.25, 0.07);
  const pts = [[x - w / 2, top - h], [x, top - h + w * 0.35], [x + w / 2, top - h], [x + w / 2, top], [x - w / 2, top]];
  B.decalPoly(r, pts, 0.25, 0, 1.1);
}
function stanchions(K, pts, closed = true) {
  pts.forEach(([x, z], i) => {
    K.m(GOLD, F.metal); K.lathe(x, 0, z, [[0.17, 0], [0.16, 0.04], [0.05, 0.1], [0.03, 0.2], [0.03, 0.85], [0.06, 0.88], [0.06, 0.93], [0, 0.98]], 10);
    if (i === pts.length - 1 && !closed) return;
    const [x2, z2] = pts[(i + 1) % pts.length];
    K.m(WINE, F.cloth); K.tube(sag([x, 0.85, z], [x2, 0.85, z2], 0.22, 10), 0.035, 6);
  });
}
function lectern(B, x, z, ry, r) {
  B.at(x, 0, z, ry, () => {
    const K = B.K; K.m(INK, F.metal); K.cyl(0, 0, 0, 0.2, 0.16, 0.05, 12); K.cyl(0, 0, 0, 0.035, 0.035, 0.85, 8, { top: false });
  });
  B.at(x, 0.9, z, ry, () => { B.K.m(GOLD, F.metal); B.K.panel(0, 0, -0.04, 0.86, 0.5, 0.05, 0.05, { back: true }); B.decal(r, 0, 0, 0.015, 0.78, 0.42); }, -0.75);
}
/** Glass vitrine on a pedestal. */
function vitrine(B, x, z, w, d, gh, r, fill, ry = 0) {
  const K = B.K, ph = 0.95;
  B.at(x, 0, z, ry, () => {
    K.m(INK, F.gloss); K.block(0, 0, 0, w + 0.1, 0.12, d + 0.1, 0.05);
    K.m(WALNUT, 0, 'wood'); K.block(0, 0.1, 0, w, ph - 0.18, d, 0.04, { ks: 0.95 });
    K.m(mul(WALNUT, 1.25), 0, 'wood'); K.panel(0, 0.48, d / 2, w - 0.24, 0.52, 0.02, 0.03, { b: 0.01 });
    K.m(GOLD, F.metal); K.block(0, ph - 0.1, 0, w + 0.08, 0.1, d + 0.08, 0.05);
    K.m(NAVY, F.cloth, 'cloth'); K.block(0, ph, 0, w - 0.08, 0.03, d - 0.08, 0.03, { b: 0.01 });
    if (r) B.decal(r, 0, 0.5, d / 2 + 0.025, Math.min(w - 0.36, 0.7), 0.36);
    const a = w / 2 - 0.03, b = d / 2 - 0.03, y0 = ph, y1 = ph + gh;
    K.m(GOLD, F.metal);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * a, (y0 + y1) / 2, sz * b, 0.035, gh, 0.035, { b: 0 });
    for (const s of [-1, 1]) { K.box(0, y1, s * b, w, 0.05, 0.05, { b: 0.01 }); K.box(s * a, y1, 0, 0.05, 0.05, d, { b: 0.01 }); }
    K.e(0xffe8c0, 1.4); K.box(0, y1 - 0.03, -b + 0.06, w - 0.2, 0.02, 0.04, { b: 0 });
    B.glass([[-a, y0, b], [a, y0, b], [a, y1, b], [-a, y1, b]]); B.glass([[-a, y0, -b], [a, y0, -b], [a, y1, -b], [-a, y1, -b]]);
    for (const s of [-1, 1]) B.glass([[s * a, y0, -b], [s * a, y0, b], [s * a, y1, b], [s * a, y1, -b]]);
    B.glass([[-a, y1, -b], [a, y1, -b], [a, y1, b], [-a, y1, b]], 0xa8c8e8);
    K.push(0, ph + 0.03, 0); fill(K); K.pop();
  });
  B.rect(x, z, w / 2 + 0.05, d / 2 + 0.05, ry); B.blob(x, z, w / 2, d / 2, 0.45, 0.45);
  B.pool(x, ph + 0.04, z, w * 0.6, d * 0.6, 0xffd8a0, 0.25);
}
function stand(K, r = 0.2, h = 0.12) { K.m(MARBLE, F.marble); K.cyl(0, 0, 0, r, r * 0.9, h, 16); K.m(GOLD, F.metal); K.ring(0, h, 0, r * 0.9, 0.015, 16, 4); }
function cycad(K, x, y, z, h) {
  K.m(0x9a7a58, 0, 'wood'); K.tube(curve([[x, y, z], [x + 0.04, y + h * 0.5, z], [x + 0.1, y + h, z + 0.03]], 10), (t) => (0.13 - t * 0.04) * (1 + 0.15 * Math.sin(t * 30)), 8, { cap: true });
  for (let i = 0; i < 11; i++) { K.flora.use(i % 2 ? 'cool' : 'fern'); const len = 0.8 + K.R() * 0.25; K.flora.frond(x + 0.1, y + h - 0.03, z + 0.03, i * 2.4, len, len * 0.28, 0.5 + (i / 11) * 0.8, 1.5 - (i / 11) * 0.5); }
}

// ---------------------------------------------------------------- layout
function layout() {
  const B = new Build(31, HW, HD, [2048, 2048]), K = B.K, A = B.A;
  shell(B, H, { wall: 0xd8ccb8, cap: 0x8a8090, curb: 0xbfb09a, curbTop: MARBLE, outer: 0xd8ccb8, thick: 0.5, front: 0.4, step: [STEP, 1.3] });
  surroundings(B, { grass: 0x6f9a44, grass2: 0x9aaa50, path: 0xd8d0c4, trees: ['autumn', 'ginkgo', 'tree'], blooms: [1, 0, 5] });

  const pl = (a, b) => A.add(256, 136, plaque(a, b));
  const ttl = A.add(1400, 130, title);
  const mur1 = A.add(900, 560, prehistoric), mur2 = A.add(900, 560, cosmos);
  const ban = [A.add(180, 440, banner('#a8323e', 0)), A.add(180, 440, banner('#2f7a72', 1)), A.add(180, 440, banner('#34489a', 2))];
  const view = A.add(240, 420, P.landscape('stone', 4));
  const ch = A.add(360, 280, chart), scr = A.add(260, 160, consoleScreen);

  // walls
  B.at(0, 0, -HD, 0, () => wallRun(K, 18, H, true));
  for (const s of [-1, 1]) {
    B.at(s * HW, 0, (-HD + STEP) / 2, -s * PI / 2, () => wallRun(K, 8.4, H, true, s < 0 ? TEAL : NAVY));
    B.at(s * HW, 0, (STEP + HD) / 2, -s * PI / 2, () => wallRun(K, 3.6, 1.3, false));
    column(K, s * (HW + 0.2), STEP, H);
    // urns on the low wall
    K.m(MARBLE, F.marble); K.block(s * (HW + 0.25), 0, 5.6, 0.8, 1.5, 0.8, 0.05);
    K.lathe(s * (HW + 0.25), 1.5, 5.6, [[0.2, 0], [0.1, 0.12], [0.12, 0.2], [0.34, 0.45], [0.36, 0.6], [0.3, 0.6], [0, 0.55, 0.5]], 16);
    K.flora.shrub(s * (HW + 0.25), 2.3, 5.6, 0.4, { flowers: [0xffa040, 0xfff0d8], nf: 5 });
  }

  // back wall bays
  B.at(0, 0, -HD, 0, () => {
    const mural = (x, r) => {
      const sh = (w, h, dy) => archPts(w, h, 1.0, 16).map(([a, b]) => [x + a, 1.75 + b + dy]);
      K.m(MARBLE, F.marble); K.extrude(sh(5.0, 3.5, -0.2), 0, 0.14, { back: false, b: 0.05 });
      K.m(GOLD, F.metal); K.extrude(sh(4.7, 3.2, -0.05), 0.1, 0.17, { back: false, b: 0.02 });
      B.decalPoly(r, sh(4.55, 3.05, 0.02), 0.175, 1, 0.85);
      K.m(MARBLE, F.marble); K.extrude([[x - 0.15, 4.75], [x + 0.15, 4.75], [x + 0.22, 5.15], [x - 0.22, 5.15]], 0.1, 0.26);
    };
    mural(-5.85, mur1); mural(5.85, mur2);
    // central apse behind the chamber
    const ap = (w, h) => archPts(w, h, w / 2, 20).map(([a, b]) => [RX + a, b]);
    K.m(MARBLE, F.marble); K.extrude(ap(4.4, 5.2), 0, 0.2, { back: false, b: 0.06 });
    K.m(GOLD, F.metal); K.extrude(ap(3.9, 4.95), 0.1, 0.24, { back: false, b: 0.03 });
    K.m(0x24365e, 0, 'plaster'); K.extrude(ap(3.7, 4.85), 0.1, 0.27, { back: false, b: 0.02 });
    K.m(GOLD, F.metal);
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * PI; K.beam([RX + Math.cos(a) * 1.2, 3.0 + Math.sin(a) * 1.2, 0.28], [RX + Math.cos(a) * 1.7, 3.0 + Math.sin(a) * 1.7, 0.28], 0.02, 0.03, { b: 0, up: [0, 0, 1] }); }
    // title plaque on the entablature
    K.m(MARBLE, F.marble); K.panel(0, H - 0.5, 0.2, 8.6, 0.95, 0.3, 0.06, { back: true });
    B.decal(ttl, 0, H - 0.5, 0.505, 8.3, 0.77, 1, 0.95);
    // pediment crest
    K.m(MARBLE, F.marble); K.extrude([[-4.6, H - 0.02], [4.6, H - 0.02], [0, H + 1.3]], -0.3, 0.5, { b: 0.05 });
    K.m(TEAL); K.extrude([[-3.4, H + 0.14], [3.4, H + 0.14], [0, H + 1.08]], 0.45, 0.52, { back: false, b: 0 });
    K.push(0, H + 0.55, 0.58); ammonite(K, 0.34, GOLD); K.pop();
  });
  for (const x of [-8.6, -3.0, 3.0, 8.6]) { column(K, x, -HD + 0.45, H - 0.9); B.circ(x, -HD + 0.45, 0.5); }

  // side walls
  B.at(-HW, 0, (-HD + STEP) / 2, PI / 2, () => {
    windowFrame(B, 1.5, 1.85, 1.6, 3.0, view, { frame: MARBLE, bars: 3 });
    hangBanner(B, -3.3, 4.95, 0.95, 2.5, ban[0]);
    K.m(GOLD, F.metal); K.panel(-1.55, 3.3, 0, 1.9, 1.5, 0.1, 0.04); B.decal(ch, -1.55, 3.3, 0.105, 1.75, 1.36);
  });
  B.at(HW, 0, (-HD + STEP) / 2, -PI / 2, () => {
    windowFrame(B, -1.5, 1.85, 1.6, 3.0, view, { frame: MARBLE, bars: 3 });
    hangBanner(B, 1.4, 4.95, 0.95, 2.5, ban[2]); hangBanner(B, 3.0, 4.95, 0.95, 2.5, ban[1]);
  });
  for (const s of [-1, 1]) { column(K, s * (HW - 0.3), -1.8, H - 0.9); B.circ(s * (HW - 0.3), -1.8, 0.5); }
  // light from the right window
  B.card([[8.2, 0.03, -4.2], [8.2, 0.03, -2.6], [5.6, 0.03, -1.8], [5.6, 0.03, -3.4]], 0xffe0b0, 2, 0.14);
  for (const o of [-0.4, 0.3]) B.card([[8.9, 4.7, -3.8 + o], [8.9, 4.7, -2.8 + o], [6.2, 0, -2.2 + o], [6.2, 0, -3.4 + o]], 0xffe0b0, 1, 0.12);

  // carpet runner
  K.m(WINE, F.cloth, 'cloth'); K.box(0, 0.012, 1.7, 2.8, 0.024, 8.6, { b: 0, skip: 'y' });
  K.m(GOLD, F.cloth); for (const s of [-1, 1]) { K.box(s * 1.22, 0.026, 1.7, 0.08, 0.006, 8.6, { b: 0, skip: 'y' }); K.box(s * 1.08, 0.026, 1.7, 0.03, 0.006, 8.6, { b: 0, skip: 'y' }); }
  K.box(0, 0.026, -2.45, 2.5, 0.006, 0.08, { b: 0, skip: 'y' });

  // ---- fossil exhibit
  K.push(SX, 0, SZ, SRY);
  K.m(INK, F.gloss); K.block(0, 0, 0, 5.9, 0.14, 2.7, 1.0, { seg: 8 });
  K.m(MARBLE, F.marble); K.block(0, 0.12, 0, 5.7, 0.36, 2.5, 0.95, { seg: 8, b: 0.05 });
  K.m(GOLD, F.metal); K.block(0, 0.4, 0, 5.74, 0.05, 2.54, 0.96, { seg: 8, b: 0.01 });
  K.m(0xc8a47a, 0, 'plaster'); K.block(0, 0.46, 0, 5.5, 0.08, 2.3, 0.9, { seg: 8, b: 0.03 });
  // gently rolling ground with moss toward the edges
  K.m(0xc8a47a, 0, 'plaster');
  const gp = (u, v) => { const a = u * TAU, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 0.6) * 2.6 * v, Math.sign(s) * Math.pow(Math.abs(s), 0.6) * 1.08 * v]; };
  const moss = (x, z) => smooth(0.5, 0.8, -z * 0.55 + Math.abs(z) * 0.25 + Math.max(0, Math.abs(x) - 1.0) * 0.5 + 0.25 * Math.sin(x * 2.3 + z * 3) + 0.1 * Math.sin(x * 5.1 - z * 4));
  K.grid(seg(64, 32), 14, (u, v) => { const [x, z] = gp(u, v); return [x, 0.545 + (0.03 + 0.12 * moss(x, z)) * (1 - v ** 6) * (0.7 + 0.3 * Math.sin(x * 3 + z * 4)), z]; },
    { su: 8, sv: 2, n: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n), col: (u, v) => { const [x, z] = gp(u, v); return mix(mix(0xd0ac80, 0xb89470, 0.5 + 0.5 * Math.sin(x * 1.7 + z * 2.9)), mix(0x6a9a44, 0x8aac4a, 0.5 + 0.5 * Math.sin(x * 4)), moss(x, z)); } });
  for (let i = 0; i < 12; i++) stone(K, K.rnd(-2.3, 2.3), 0.55, (i % 2 ? 0.85 : -0.85) * K.rnd(0.8, 1), K.rnd(0.08, 0.18), 0xb09a84, 0.8, 1 + (i % 2));
  stone(K, -2.05, 0.52, -0.45, 0.5, 0xa89080, 1.0, 2); stone(K, -1.5, 0.52, -0.75, 0.36, 0xb8a08a, 0.9, 1); stone(K, 2.15, 0.52, -0.5, 0.36, 0xa89080, 1.0, 0); stone(K, -2.3, 0.52, 0.1, 0.28, 0xb8a08a, 0.8, 1);
  cycad(K, -1.0, 0.55, -0.85, 1.0); cycad(K, 1.75, 0.55, -0.8, 0.7);
  const Fl = K.flora;
  Fl.fern(-2.2, 0.58, 0.55, 0.85); Fl.fern(0.6, 0.58, -0.9, 0.8, 'green'); Fl.fern(-0.2, 0.58, -0.95, 0.65); Fl.fern(1.7, 0.58, 0.75, 0.6); Fl.fern(2.4, 0.58, 0.2, 0.6, 'green'); Fl.fern(1.2, 0.58, -0.95, 0.6);
  for (let i = 0; i < 26; i++) { const [x, z] = gp(K.R(), K.rnd(0.6, 0.95)); if (moss(x, z) > 0.5) Fl.grass(x, 0.58, z, K.rnd(0.25, 0.4)); }
  K.push(-0.25, 0.56, 0, 0, 0, 0, 1.0); skeleton(K); K.pop();
  stanchions(K, roundRect(6.3, 3.15, 1.2, 2).flatMap((p, i, a) => (i % 3 === 2 && (i === 5 || i === 11) ? [p, [(p[0] + a[(i + 1) % 12][0]) / 2, p[1]]] : i % 3 === 1 ? [] : [p])));
  K.pop();
  B.rect(SX, SZ, 3.1, 1.55, SRY);
  B.blob(SX, SZ, 2.5, 1.2, 0.9, 0.35);
  lectern(B, -2.3, 1.65, 0.25, pl('ANCIENT TITAN', 'Unearthed near Mt. Moon'));
  B.circ(-2.3, 1.65, 0.25);

  // ---- shuttle exhibit
  K.m(INK, F.gloss); K.cyl(TX, 0, TZ, 1.9, 1.9, 0.14, seg(40, 24));
  K.m(MARBLE, F.marble); K.cyl(TX, 0.12, TZ, 1.8, 1.75, 0.45, seg(40, 24), { k0: 0.8, b: 0.05 });
  K.m(NAVY, F.gloss); K.cyl(TX, 0.56, TZ, 1.68, 1.68, 0.03, seg(40, 24), { b: 0 });
  K.m(GOLD, F.metal); K.ring(TX, 0.58, TZ, 1.72, 0.045, 48, 5);
  for (const r of [0.8, 1.3]) K.ring(TX, 0.59, TZ, r, 0.012, 40, 3);
  K.e(0x80c0ff, 1.5); K.lathe(TX, 0, TZ, [[1.8, 0.28], [1.795, 0.35]], 48);
  K.e(0xfff0c0, 1.6); for (let i = 0; i < 40; i++) { const a = K.R() * TAU, r = K.rnd(0.5, 1.6); K.cyl(TX + Math.cos(a) * r, 0.59, TZ + Math.sin(a) * r, 0.025, 0.025, 0.008, 5, { b: 0 }); }
  K.m(C.steel, F.metal); K.cyl(TX, 0.58, TZ, 0.4, 0.3, 0.12, 20); K.tube(curve([[TX, 0.6, TZ], [TX + 0.3, 1.3, TZ - 0.2], [TX + 0.1, 2.1, TZ - 0.05]], 8), (t) => 0.1 - t * 0.04, 10);
  K.push(TX - 0.1, 2.4, TZ + 0.1, TRY, -0.3, 0.24, 1.25); shuttle(K); K.pop();
  stanchions(K, Array.from({ length: 10 }, (_, i) => [TX + Math.cos((i / 10) * TAU + 0.3) * 2.25, TZ + Math.sin((i / 10) * TAU + 0.3) * 2.25]));
  B.circ(TX, TZ, 2.25); B.blob(TX, TZ, 1.2, 1.2, 1.3, 0.35);
  lectern(B, 3.5, 0.9, -0.4, pl('SPACE SHUTTLE', 'Scale model of the orbiter'));
  B.circ(3.5, 0.9, 0.25);

  // ---- revival chamber
  K.push(RX, 0, RZ);
  const n = seg(36, 20);
  K.m(INK, F.gloss); K.cyl(0, 0, 0, 1.45, 1.4, 0.16, n);
  K.m(0xe8e4dc, F.gloss); K.lathe(0, 0.16, 0, [[1.2, 0, 0.8], [1.22, 0.1], [1.1, 0.5], [1.0, 0.62], [0, 0.62]], n);
  K.m(GOLD, F.metal); K.ring(0, 0.3, 0, 1.2, 0.05, n, 6); K.ring(0, 0.8, 0, 0.98, 0.07, n, 6);
  K.e(0x50e0d0, 0.8, F.pulse); K.lathe(0, 0, 0, [[1.17, 0.45], [1.14, 0.55]], n); K.m(0x1e4a5a, F.gloss); K.cyl(0, 0.78, 0, 0.85, 0.85, 0.03, n, { b: 0 }); K.e(0x50e0d0, 0.9, F.pulse); for (const r of [0.5, 0.75]) K.ring(0, 0.81, 0, r, 0.025, n, 4);
  K.m(C.steel, F.metal); K.lathe(0, 0.8, 0, [[0.3, 0], [0.15, 0.15], [0.12, 0.3], [0.28, 0.38], [0, 0.4]], 16);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4, x = Math.cos(a) * 1.02, z = Math.sin(a) * 1.02; K.m(GOLD, F.metal); K.tube(curve([[x * 1.1, 0.5, z * 1.1], [x * 1.08, 1.2, z * 1.08], [x, 2.0, z], [x * 1.05, 3.0, z * 1.05]], 10), 0.055, 8); K.ball(x * 1.1, 0.55, z * 1.1, 0.11); }
  K.m(GOLD, F.metal); K.ring(0, 3.0, 0, 0.98, 0.08, n, 6);
  K.m(0xe8e4dc, F.gloss); K.lathe(0, 3.0, 0, [[0, 0.02, 0.6], [1.0, 0.0], [1.15, 0.1], [1.15, 0.3], [0.95, 0.45], [0.7, 0.7], [0.35, 0.85], [0, 0.9]], n);
  K.e(0x50e0d0, 0.8, F.pulse); K.lathe(0, 0, 0, [[1.16, 3.15], [1.16, 3.25]], n); K.lathe(0, 2.99, 0, [[0, 0], [0.7, 0]], n);
  K.m(GOLD, F.metal); K.lathe(0, 3.85, 0, [[0.25, 0], [0.12, 0.15], [0.08, 0.4], [0, 0.45]], 12);
  K.e(0x70f0e0, 1.0, F.pulse); K.ball(0, 4.4, 0, 0.16, 0.16, 0.16, 14, 10, { ao: 0 });
  // pipes to side tanks
  for (const s of [-1, 1]) {
    const x = s * 1.75, z = -0.75;
    K.m(INK, F.gloss); K.cyl(x, 0, z, 0.42, 0.4, 0.4, 16);
    K.e(s < 0 ? 0x40b8d8 : 0x60c890, 0.7, F.pulse); K.lathe(x, 0.4, z, [[0.3, 0, 1.5], [0.3, 0.6, 1.0], [0.3, 1.2, 0.8]], 16);
    K.e(0xd0fff8, 1.0, F.soft); K.cyl(x, 1.6, z, 0.3, 0.3, 0.03, 16, { b: 0 });
    K.m(0x2a4a60, F.gloss); K.cyl(x, 1.6, z, 0.28, 0.28, 0.3, 16, { top: false });
    K.m(GOLD, F.metal); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.cyl(x + Math.cos(a) * 0.33, 0.4, z + Math.sin(a) * 0.33, 0.02, 0.02, 1.5, 5, { top: false }); }
    K.m(GOLD, F.metal); for (const y of [0.42, 1.9]) K.ring(x, y, z, 0.32, 0.04, 16, 5);
    K.m(0xe8e4dc, F.gloss); K.lathe(x, 1.9, z, [[0.38, 0], [0.38, 0.12], [0.2, 0.3], [0, 0.34]], 16);
    K.m(0xc87850, F.metal); K.tube(curve([[x, 2.2, z], [x, 3.2, z], [x * 0.8, 3.6, z * 0.8], [s * 0.8, 3.4, -0.35]], 12), 0.07, 8);
    K.m(INK); K.tube(curve([[x, 0.2, z + 0.3], [x * 0.85, 0.08, 0.2], [s * 1.1, 0.3, 0.4]], 8), 0.05, 6);
  }
  K.pop();
  B.circ(RX, RZ, 1.45); B.rect(RX, -5.5, 2.2, 0.6); B.blob(RX, RZ, 0.8, 0.8, 1.0, 0.45);
  // control console
  B.at(-1.75, 0, -3.75, 0.35, () => {
    K.m(INK, F.gloss); K.block(0, 0, 0, 0.9, 0.85, 0.55, 0.08);
    K.m(0xe8e4dc, F.gloss); K.rbox(0, 0.95, 0.02, 1.0, 0.12, 0.65, 0.35);
    [0xff6050, 0xffc040, 0x60e090, 0x60b0ff].forEach((c, i) => { K.e(c, 1.5); K.ball(-0.3 + i * 0.2, 1.0, 0.15, 0.05, 0.04, 0.05, 8, 4, { ao: 0 }); });
    K.m(INK, F.gloss); K.panel(0, 1.45, -0.25, 1.0, 0.66, 0.1, 0.06, { back: true }); K.box(0, 1.1, -0.2, 0.1, 0.3, 0.08);
    B.decal(scr, 0, 1.45, -0.145, 0.9, 0.56, 1, 1.2);
  });
  B.rect(-1.75, -3.75, 0.5, 0.32, 0.35);

  // ---- display cases
  vitrine(B, -4.4, 3.6, 1.3, 1.1, 1.05, pl('OLD AMBER', 'Ancient resin'), (K) => {
    stand(K, 0.3, 0.1);
    K.push(0, 0.08, 0, 0, 0, 0.1);
    // polished amber drop with a darker rim and a glowing heart
    K.e(0xf08a20, 1.1, F.soft);
    K.grid(28, 16, (u, v) => { const a = u * TAU, e = (v - 0.5) * PI, w = Math.cos(e) * (1 - 0.22 * Math.sin(e)) * (1 + 0.05 * Math.sin(a * 3 + v * 4)); return [Math.cos(a) * 0.3 * w, 0.36 + Math.sin(e) * 0.38, Math.sin(a) * 0.2 * w]; },
      { n: (p) => [p[0] / 0.09, (p[1] - 0.36) / 0.14, p[2] / 0.04], col: (u, v) => { const a = u * TAU, f = Math.max(0, Math.sin(a)) * Math.sin(v * PI); return mul(mix(0xb8501a, 0xffb840, f ** 1.5), 1.15); } });
    K.e(0xfff0c0, 1.3); K.push(-0.1, 0.5, 0.172, -0.35, -0.25, -0.4); K.ball(0, 0, 0, 0.018, 0.05, 0.008, 8, 6, { ao: 0 }); K.pop();
    K.m(0x6a2c14); K.push(0.03, 0.32, 0.2, 0, 0, -0.3);
    K.ball(0, 0, 0, 0.016, 0.07, 0.008, 6, 5); K.ball(0, 0.08, 0, 0.022, 0.022, 0.008, 6, 4);
    K.m(0xa85a20); for (const s of [-1, 1]) { K.push(s * 0.06, 0.04, -0.004, 0, 0, s * 0.5); K.ball(0, 0, 0, 0.06, 0.022, 0.006, 8, 4); K.pop(); }
    K.m(0x6a2c14); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.rod([0, 0.03 - i * 0.025, 0], [s * 0.08, -0.01 - i * 0.04, -0.006], 0.005, 0.004, 3);
    K.pop(); K.pop();
  });
  vitrine(B, -7.3, 3.3, 2.0, 1.0, 0.95, pl('SEA FOSSILS', 'Helix and Dome'), (K) => {
    K.push(-0.45, 0, 0); stand(K, 0.22, 0.1); K.m(GOLD, F.metal); K.cyl(0, 0.1, -0.08, 0.02, 0.02, 0.35, 6); K.push(0, 0.42, 0, 0.3, -0.2); ammonite(K, 0.32); K.pop(); K.pop();
    K.push(0.45, 0, 0); stand(K, 0.25, 0.1); K.m(GOLD, F.metal); K.cyl(0, 0.1, -0.08, 0.02, 0.02, 0.25, 6); K.push(0, 0.32, 0, -1.3, 0, 0.6); domeFossil(K, 0.32); K.pop(); K.pop();
  }, PI / 2 - 0.5);
  vitrine(B, 4.6, 3.6, 1.3, 1.1, 1.05, pl('MOON STONE', 'Fallen from the sky'), (K) => {
    stand(K, 0.32, 0.1);
    stone(K, 0, 0.1, 0, 0.3, 0x5e5878, 0.95, 1);
    for (let i = 0; i < 8; i++) { const a = i * 2.4, t = i ? 0.35 + (i % 3) * 0.15 : 0, d = i ? 0.14 : 0; gem(K, Math.cos(a) * d, 0.4, Math.sin(a) * d * 0.8, i ? 0.065 : 0.09, i ? 0.26 + (i % 3) * 0.07 : 0.5, i % 2 ? 0x90c8ff : 0xb8b0ff, Math.sin(a) * t, -Math.cos(a) * t, 1.3); }
  });
  vitrine(B, 7.4, 3.3, 1.9, 1.0, 0.9, pl('EVOLUTION STONES', 'Fire, Water, Thunder, Leaf'), (K) => {
    [0xff7040, 0x50a8ff, 0x70e070, 0xffd040].forEach((c, i) => { K.push(-0.66 + i * 0.44, 0, (i % 2) * 0.2 - 0.1); stand(K, 0.15, 0.12 + (i % 2) * 0.1); gem(K, 0, 0.12 + (i % 2) * 0.1, 0, 0.1, 0.3, c, 0, 0, 1.3); K.pop(); });
  }, -PI / 2 + 0.5);

  // benches and plants
  for (const s of [-1, 1]) {
    planter(K, s * 8.3, 5.2, 1.1, MARBLE, 0); B.circ(s * 8.3, 5.2, 0.5);
    planter(K, s * 2.4, 5.45, 0.8, MARBLE, [0xffa040, 0xfff0d8]); B.circ(s * 2.4, 5.45, 0.35);
  }
  // gallery benches
  for (const s of [-1, 1]) {
    B.at(s * 2.75, 0, 3.4, PI / 2, () => {
      K.m(WINE, F.cloth, 'cloth'); K.puff(0, 0.45, 0, 1.7, 0.2, 0.6, 0.3);
      K.m(WALNUT, 0, 'wood'); K.box(0, 0.33, 0, 1.7, 0.08, 0.58, { b: 0.02 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) K.cyl(a * 0.75, 0, b * 0.22, 0.03, 0.045, 0.32, 8, { top: false });
      K.m(GOLD, F.metal); for (let i = 0; i < 4; i++) K.ball(-0.6 + i * 0.4, 0.55, 0, 0.025, 0.01, 0.025, 6, 3);
    });
    B.rect(s * 2.75, 3.4, 0.3, 0.85); B.blob(s * 2.75, 3.4, 0.25, 0.8, 0.35, 0.4);
  }
  // specimen cabinets under the murals
  for (const s of [-1, 1]) {
    B.at(s * 5.85, 0, -HD + 0.4, 0, () => {
      K.m(WALNUT, 0, 'wood'); K.box(0, 0.5, 0, 4.0, 1.0, 0.6, { ao: 0.3 });
      K.m(MARBLE, F.marble); K.box(0, 1.03, 0, 4.1, 0.08, 0.7, { b: 0.02 });
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { K.m(mul(WALNUT, 1.3), 0, 'wood'); K.box(-1.65 + i * 0.66, 0.25 + j * 0.27, 0.31, 0.58, 0.22, 0.03, { b: 0 }); K.m(GOLD, F.metal); K.box(-1.65 + i * 0.66, 0.25 + j * 0.27, 0.335, 0.14, 0.04, 0.03, { b: 0 }); }
      for (let i = 0; i < 5; i++) {
        K.push(-1.5 + i * 0.75, 1.07, 0, K.rnd(-0.4, 0.4));
        if (s < 0) { if (i % 2) { K.push(0, 0.24, 0); ammonite(K, 0.22, i === 1 ? 0xd8b888 : 0xb8a8c8); K.pop(); } else { stone(K, 0, 0, 0, 0.2, 0xb09a84, 0.8, 1); gem(K, 0, 0.14, 0, 0.07, 0.25, [0xc090f0, 0, 0x70d0c0, 0, 0xf0a0b0][i]); } }
        else { stand(K, 0.14, 0.06); K.m(GOLD, F.metal); K.cyl(0, 0.06, 0, 0.015, 0.015, 0.2, 5); K.m([0xd87850, 0x50a0e8, 0xe8e0d0, 0xe8b880, 0xc06050][i], F.gloss); K.ball(0, 0.36, 0, 0.13 + (i % 2) * 0.04, 0.13 + (i % 2) * 0.04, 0.13 + (i % 2) * 0.04, 14, 10); }
        K.pop();
      }
    });
    B.rect(s * 5.85, -HD + 0.4, 2.05, 0.4);
  }
  return B.finish();
}

// ---------------------------------------------------------------- assembly
export function buildMuseum(A) {
  const R = setupRoom(A, { sunDir: [0.5, 1.0, 0.65], sunColor: 0xffe8c8, sunPower: 1.9, ambSky: [0.48, 0.48, 0.62], ambGround: [0.42, 0.36, 0.36], charFill: [0.12, 0.1, 0.1], vignette: 0.08 }, {
    haze: 0xa8b4c4, hazeRange: [3, 20], hazeK: 0.85, pulse: 0x50f0d8,
    lights: [[SX + 0.5, 4.5, SZ + 2, 7, 0xffd8a0, 0.45], [TX - 0.5, 4.5, TZ + 2, 6.5, 0xc8d8ff, 0.45], [RX, 2, RZ + 0.8, 5, 0x40e0d0, 0.5], [-4.4, 2, 3.8, 2.5, 0xffa040, 0.4], [4.6, 2, 3.8, 2.5, 0x80b0ff, 0.4]],
  });
  const tex = cached('museumfloor', () => floorTex(HW, HD, (g) => {
    g.fillStyle = '#d9ccb8'; g.fillRect(-HW, -HD, 18, 12);
    g.strokeStyle = '#6f8a8a'; g.lineWidth = 0.35; g.strokeRect(-8.2, -5.2, 16.4, 10.4);
    g.strokeStyle = '#b08a5a'; g.lineWidth = 0.08; g.strokeRect(-7.9, -4.9, 15.8, 9.8);
    const disc = (x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
    disc(TX, TZ, 2.75, '#b08a5a'); disc(TX, TZ, 2.65, '#6a78a0');
    disc(RX, RZ, 2.3, '#b08a5a'); disc(RX, RZ, 2.2, '#5f8a8a');
    g.strokeStyle = 'rgba(255,240,210,.5)'; g.lineWidth = 0.05; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.beginPath(); g.moveTo(RX + Math.cos(a) * 1.5, RZ + Math.sin(a) * 1.5); g.lineTo(RX + Math.cos(a) * 2.1, RZ + Math.sin(a) * 2.1); g.stroke(); }
  }, 48));
  addFloor(A, R, tex, { style: 2, tile: 1.5, sheen: 0.16, grout: 0.14, vary: 0.05 });
  mount(A, cached('museum', layout), R);
  A.cam = { pitch: 0.52, dist: 13, minPitch: 0.4, maxYaw: 0.4, maxDist: 16 };

  const S = A.scene, put = (o, x, y, z) => { o.position.set(x, y, z); S.add(o); return o; };
  // chamber contents
  const glass = put(mesh(part('chGlass', (K) => { K.m(0xb0f0f0); K.lathe(0, 0, 0, [[0.92, 0], [0.92, 2.2]], 32); }), glassMat(), false, false), RX, 0.8, RZ); glass.renderOrder = 4;
  const fossil = put(mesh(part('chFossil', (K) => ammonite(K, 0.36, 0xe8c898)), R.mat, false), RX, 1.85, RZ);
  const core = put(mesh(part('chCore', (K) => { K.e(0x80f8e8, 2.0); K.ball(0, 0, 0, 0.4, 0.4, 0.4, 16, 12, { ao: 0 }); }), R.mat, false, false), RX, 1.85, RZ);
  const ringG = part('chRing', (K) => { K.m(GOLD, F.metal); K.ring(0, 0, 0, 0.62, 0.03, 32, 6); K.e(0x70f0e0, 1.6); for (let i = 0; i < 4; i++) K.ball(Math.cos(i * 1.571) * 0.62, 0, Math.sin(i * 1.571) * 0.62, 0.07, 0.07, 0.07, 8, 6, { ao: 0 }); });
  const rings = [0, 1].map(() => put(mesh(ringG, R.mat, false), RX, 1.85, RZ));
  const bubbles = put(particles({ n: 30, box: [0.7, 2.1, 0.7], size: 0.06, col: 0x80fff0, k: 1.5, speed: 0.25, shape: 3, swirl: 2, drift: 0.05, seed: 5 }), RX, 0.85, RZ);
  const col = put(beam(0.85, 0.85, 2.4, 0x50f0d8), RX, 0.8, RZ);
  const sky = put(beam(1.0, 1.8, 6, 0x60f0e0), RX, 0.5, RZ);
  const burst = put(particles({ n: 60, box: [2.2, 5, 2.2], size: 0.22, col: 0x90fff0, k: 2.6, speed: 0.6, shape: 1, swirl: 6, drift: 0.1, seed: 6 }), RX, 0.3, RZ);
  const burst2 = put(particles({ n: 30, box: [1.8, 4.5, 1.8], size: 0.18, col: 0xffd070, k: 2.6, speed: 0.5, shape: 1, swirl: -5, drift: 0.1, seed: 7 }), RX, 0.3, RZ);
  const waves = [0, 1, 2].map(() => put(wave(0x70f8e8), RX, 1, RZ));
  const floorW = put(wave(0x70f8e8), RX, 0.06, RZ);
  put(particles({ n: 60, box: [8.5, 5.5, 5.5], size: 0.05, col: 0xffe8c0, k: 1.3, speed: 0.025, drift: 0.6, alpha: 0.7, seed: 8 }), 0, 0.2, 0);

  // orrery above the shuttle corner
  const orr = put(new THREE.Group(), 7.3, 4.5, -4.2);
  orr.add(mesh(part('orrSun', (K) => { K.e(0xffc050, 1.8); K.ball(0, 0, 0, 0.28, 0.28, 0.28, 16, 12, { ao: 0 }); K.m(GOLD, F.metal); K.cyl(0, 0.2, 0, 0.015, 0.015, 1.0, 4, { top: false }); K.tube(curve([[0, 1.2, 0], [0.8, 1.35, -0.85], [1.7, 1.0, -1.8]], 8), 0.035, 6); }), R.mat, false));
  const planets = [[0.55, 0.1, 0xd87850, 0.9], [0.82, 0.14, 0x50a0e8, 0.6], [1.1, 0.17, 0xe8b880, 0.35]].map(([r, s, c, v], i) => {
    const m = mesh(part('orr' + i, (K) => { K.m(GOLD, F.metal); K.ring(0, 0, 0, r, 0.012, 40, 4); K.m(c, F.gloss); K.ball(r, 0, 0, s, s, s, 14, 10); if (i === 2) { K.m(0xf0dcb0); K.push(r, 0, 0, 0, 0.4); K.lathe(0, 0, 0, [[s * 1.9, 0], [s * 1.3, 0.01], [s * 1.9, 0]], 20); K.pop(); } }), R.mat, false);
    m.userData.v = v; m.rotation.y = i * 2; orr.add(m); return m;
  });

  const ev = eventTimer(4.2); let spin = 0;
  A.onEvent = (name) => { if (name === 'revive') ev.fire(); };
  const update = (dt, t) => {
    ev.step(dt);
    const e = ev.on ? ev.t : -1;
    const charge = ev.on ? smooth(0, 0.8, e) : 0, k = ev.on ? smooth(0, 0.3, e) * (1 - smooth(3.0, 4.2, e)) : 0;
    const pop = ev.on && e > 0.8 ? Math.exp(-(e - 0.8) * 2.5) : 0;
    spin += dt * (0.6 + k * 7);
    R.u.uPulse.value = k * (0.6 + 0.3 * Math.sin(e * 16)) + pop;
    setLight(R.u, 2, RX, 2, RZ + 0.8, 5 + k * 4, 0x40e0d0, 0.5 + k * 0.8 + pop);
    const shake = ev.on && e < 0.8 ? charge * 0.05 : 0;
    fossil.position.set(RX + Math.sin(t * 60) * shake, 1.85 + Math.sin(t * 1.5) * 0.08 + k * 0.2, RZ);
    fossil.rotation.y = spin;
    const fs = ev.on ? (e < 0.8 ? 1 + charge * 0.3 : e < 3.2 ? 0.001 : ease.back(clamp((e - 3.2) / 0.8, 0, 1))) : 1;
    fossil.scale.setScalar(Math.max(0.001, fs));
    core.visible = ev.on && e > 0.6 && e < 3.4;
    if (core.visible) { core.position.y = fossil.position.y; core.scale.setScalar(Math.max(0.001, (e < 0.8 ? (e - 0.6) * 4 : 0.8 + pop * 0.9) * (1 - smooth(2.8, 3.4, e)) * (1 + 0.08 * Math.sin(e * 14)))); }
    rings.forEach((r, i) => { r.position.y = fossil.position.y; r.rotation.set(0.5 + i * 1.6 + Math.sin(t * 0.7 + i) * 0.2, spin * (i ? -1.3 : 1), 0.3 * i); r.scale.setScalar(1 + pop * 0.3); });
    bubbles.material.uniforms.uPh.value = spin * 0.05;
    setA(col, 0.18 + k * 0.8); setA(sky, k * 0.45 + pop * 0.6); setA(burst, ev.on && e > 0.7 ? k : 0); setA(burst2, ev.on && e > 0.8 ? k : 0);
    waves.forEach((w, i) => { const p = ev.on ? (e * 1.2 + i / 3) % 1 : 0; w.position.y = 0.9 + p * 2.1; w.scale.setScalar(0.9 + p * 1.2); setA(w, k * (1 - p) * 1.6); });
    const fp = ev.on ? clamp((e - 0.8) / 1.8, 0, 1) : 0; floorW.scale.setScalar(1 + ease.out(fp) * 8); setA(floorW, fp > 0 && fp < 1 ? (1 - fp) * 0.9 : 0);
    for (const p of planets) p.rotation.y += dt * p.userData.v;
  };
  update(0, 0); A.updaters.push(update);
  return true;
}
