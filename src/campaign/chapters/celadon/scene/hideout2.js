import * as THREE from 'three';
import { smooth } from '../../../../core.js';
import { planter, ball, sofa, sconce } from '../../../../hd/rooms/civic/props.js';
import * as furn from '../../../../hd/rooms/cozy/furn.js';
import * as sci from '../../../../hd/rooms/cozy/science.js';
import { F, has } from '../layout/common.js';
import { ROOMS, MAZE, AT } from '../layout/hideout2.js';
import { blockModel, showWhen } from './common.js';
import { M, seg, PI, TAU, HP, mul, C, FXM, FLOOR, floorCode, latch, rBadge, rFlat, hazard, hazardFlat, flat, flatRing, framed, ease, clamp, particles, wave, beam, setA, setLight, archPts } from './rocket-kit.js';
import * as art from './rocket-art.js';
import { createBase, furnish, generator, deckLift, sign, banner, stencil, papers, clutter, cables, floorVent } from './rocket-base.js';
import { spinnerHall, paintHall } from './rocket-spinners.js';

// Rocket Hideout, lower floor, and Giovanni's office.

const WOOD = 0x5a2a22, WOOD2 = 0x3a1a18, VELVET = 0x8a1a2a, GOLD = 0xe8b04a;
const BOSS = ROOMS.boss, BH = 5.2;
const doorOpen = () => has(F.door) || has('b_cel_bossdoor');

function blueprint(g, w, h) {
  art.fill(g, w, h, '#1e4a8a');
  g.strokeStyle = 'rgba(200,230,255,.18)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = '#e0f0ff'; g.lineWidth = 3;
  // tower elevation
  g.strokeRect(w * 0.08, h * 0.2, w * 0.22, h * 0.7); g.strokeRect(w * 0.12, h * 0.1, w * 0.14, h * 0.1);
  for (let i = 1; i < 11; i++) { g.beginPath(); g.moveTo(w * 0.08, h * (0.2 + i * 0.0636)); g.lineTo(w * 0.3, h * (0.2 + i * 0.0636)); g.stroke(); }
  // floor plan
  g.strokeRect(w * 0.38, h * 0.3, w * 0.3, h * 0.58);
  for (const [a, b, c, d] of [[0.38, 0.5, 0.55, 0.5], [0.55, 0.3, 0.55, 0.7], [0.48, 0.7, 0.68, 0.7]]) { g.beginPath(); g.moveTo(w * a, h * b); g.lineTo(w * c, h * d); g.stroke(); }
  art.text(g, 'SILPH CO.', w * 0.55, h * 0.15, h * 0.14, '#e0f0ff');
  art.ball2d(g, w * 0.84, h * 0.5, h * 0.2, '#8a40c0');
  art.text(g, 'M', w * 0.84, h * 0.4, h * 0.13, '#fff');
  g.strokeStyle = '#ff3a30'; g.lineWidth = 6; g.beginPath(); g.ellipse(w * 0.84, h * 0.52, h * 0.32, h * 0.3, 0.1, 0, 6.6); g.stroke();
  art.text(g, 'MASTER BALL', w * 0.84, h * 0.9, h * 0.1, '#ff5a50', { max: w * 0.28 });
}

// ---------------------------------------------------------------- office shell
function officeWall(B, w) {
  const K = B.K, { len, h } = w;
  K.m(WOOD2, 0, 'wood'); K.box(0, h / 2 - 0.6, -0.3, len, h + 1.2, 0.6, { b: 0, skip: 'y', ao: 0.3 });
  K.m(0x1e1214); K.box(0, h + 0.06, -0.3, len, 0.14, 0.7, { b: 0.03 });
  K.m(GOLD, M.metal); K.box(0, h - 0.05, 0.04, len, 0.1, 0.1, { b: 0.01 });
  if (h < 1) return true;
  const n = Math.max(1, Math.round(len / 2.4)), pw = len / n;
  K.m(WOOD, M.gloss, 'wood'); K.box(0, 0.6, 0.04, len, 1.2, 0.08, { b: 0 });
  K.m(GOLD, M.metal); K.box(0, 1.22, 0.08, len, 0.07, 0.1, { b: 0.01 });
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * pw;
    K.m(mul(WOOD, 1.25), M.gloss, 'wood'); K.box(x, 0.6, 0.09, pw - 0.5, 0.75, 0.04, { b: 0.02 });
    if (h > 2) { K.m(VELVET, M.cloth, 'cloth'); K.box(x, 1.4 + (h - 1.9) / 2, 0.03, pw - 0.5, h - 1.9, 0.06, { b: 0, ao: 0.3 }); K.m(GOLD, M.metal); K.box(x, h - 0.5, 0.07, pw - 0.5, 0.05, 0.04, { b: 0 }); K.box(x, 1.4, 0.07, pw - 0.5, 0.05, 0.04, { b: 0 }); }
  }
  if (h > 2) { K.m(WOOD, 0, 'wood'); for (let i = 0; i <= n; i++) K.box(clamp(-len / 2 + i * pw, -len / 2 + 0.15, len / 2 - 0.15), h / 2, 0.1, 0.3, h, 0.2, { b: 0.03 }); }
  return true;
}

function painting(B, i, x, y, w, h) {
  B.K.m(GOLD, M.metal); B.K.panel(x, y, 0.05, w + 0.3, h + 0.3, 0.12, 0.06);
  B.dec(B.art('pt' + i, Math.round((256 * w) / h), 256, art.painting(i)), x, y, 0.176, w, h, 0, 1.2);
  B.K.m(GOLD, M.metal); B.K.box(x, y + h / 2 + 0.3, 0.3, w * 0.6, 0.08, 0.14, { b: 0.02 });
  B.glowHalo(x, y + 0.2, 0.19, w * 0.9, h * 0.9, 0xffc080, 0.18);
}

function office(room) {
  const { B, K } = room, [x0, z0, x1, z1] = BOSS;
  B.at(0, 0, z0, 0, () => {
    // grand emblem behind the desk
    K.m(0x1a1418, M.marble); K.extrude(archPts(7, 7.0, 3.5, 16), 0, 0.3, { back: false, b: 0.06 });
    K.m(GOLD, M.metal); K.extrude(archPts(6.4, 6.7, 3.2, 16), 0.3, 0.36, { back: false, b: 0.02 });
    K.m(0x5a0e1a, M.cloth, 'cloth'); K.extrude(archPts(6.1, 6.55, 3.05, 16), 0.36, 0.4, { back: false, b: 0 });
    for (let i = 0; i < 13; i++) { const a = (i / 12) * PI; K.m(GOLD, M.metal); K.rbox(Math.cos(a) * 2.3, 3.9 + Math.sin(a) * 2.2, 0.42, 0.7, 0.08, 0.04, 0, 0, a, { b: 0 }); }
    rBadge(K, 0, 3.9, 0.42, 1.7, { bg: 0x15121a, fg: 0xff2a24, rim: GOLD, glow: 1.8, d: 0.16 });
    B.glowHalo(0, 3.9, 0.45, 4, 4, 0xff2a20, 0.4, 1);
    for (const s of [-1, 1]) {
      // fluted columns
      K.m(0x2a2228, M.marble); K.cyl(s * 3.9, 0, 0.35, 0.42, 0.38, BH, seg(16));
      K.m(GOLD, M.metal); K.cyl(s * 3.9, 0, 0.35, 0.52, 0.48, 0.4, seg(16)); K.cyl(s * 3.9, BH - 0.4, 0.35, 0.42, 0.55, 0.4, seg(16));
      if (s > 0) banner(B, 5.9, 4.7, 1.6, 3.2, 0.35);
    }
    painting(B, 1, 9.75, 4.05, 2.2, 1.4);
  });
  B.at(x0, 0, -40, HP, () => {
    painting(B, 0, 2.75, 2.6, 1.3, 1.7);
    painting(B, 2, -2.75, 2.6, 1.4, 1.3);
    for (const x of [-8, 8]) sconce(B, x, 2.4, 0.08);
  });
  B.at(x1, 0, -40, -HP, () => {
    painting(B, 2, 3, 2.55, 2.4, 1.8);
    for (const x of [-1, 7]) sconce(B, x, 2.4, 0.08);
  });
  // carpet emblem
  K.m(0x2a0c14, M.cloth); K.cyl(0, 0, -38.5, 3.3, 3.3, 0.012, 48, { b: 0 });
  K.m(GOLD, M.metal); flatRing(K, 0, 0.016, -38.5, 3.0, 3.25, 48); flatRing(K, 0, 0.016, -38.5, 2.7, 2.78, 48);
  K.m(0xd02830, M.gloss); rFlat(K, 0, 0.012, -38.5, 3.8);
  // Persian's cushion
  const [px, pz] = AT.persian;
  K.m(0x6a1a5a, M.cloth, 'cloth'); K.cyl(px, 0, pz, 1.0, 0.95, 0.06, 24, { b: 0.02 });
  K.m(GOLD, M.metal); flatRing(K, px, 0.065, pz, 0.85, 0.93, 24);
  // bookcases and display plinths along the west wall
  for (const z of [-45.5, -40, -34.5]) {
    room.A.rect(x0 + 0.35, z, 0.35, 1.3);
    B.at(x0 + 0.4, 0, z, HP, () => {
      if (z === -40) { // trophy case
        K.m(WOOD, M.gloss, 'wood'); K.box(0, 0.45, 0, 2.6, 0.9, 0.7, { b: 0.04 });
        K.m(GOLD, M.metal); K.box(0, 0.92, 0, 2.7, 0.06, 0.78, { b: 0.02 }); K.box(0, 2.1, 0, 2.7, 0.08, 0.78, { b: 0.02 });
        for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 1.28, 1.5, b * 0.33, 0.05, 1.2, 0.05, { b: 0 });
        for (let i = 0; i < 4; i++) { const x = -0.9 + i * 0.6; K.m(VELVET, M.cloth); K.box(x, 1.05, 0, 0.4, 0.2, 0.4, { b: 0.03 }); ball(K, x, 1.32, 0, 0.17, [0x8a40c0, 0xf0b030, 0x3a7ad8, 0xe8483c][i]); }
        B.G.mat(0xffe8d0); B.G.box(0, 1.5, 0, 2.56, 1.15, 0.66, { b: 0, skip: 'yY' });
        K.e(0xffd8a0, 1.8); K.box(0, 2.04, 0, 2.3, 0.03, 0.3, { b: 0 });
      } else furn.bookshelf(B.Z, 2.6, 2.8, 0.6, WOOD, { base: 0.7, pal: [0x7a1a24, 0x2a2a3a, 0x3a4a3a, 0x8a6a3a, 0x4a2a4a] });
    });
    B.blob(x0 + 0.4, z, 0.35, 1.3, 0.4, 0.4, 0.05);
  }
  // floor lamps flanking the sofa
  for (const z of [-47, -39]) {
    room.A.circ(11.2, z, 0.3);
    K.m(GOLD, M.metal); K.cyl(11.2, 0, z, 0.28, 0.22, 0.08, 12); K.rod([11.2, 0, z], [11.2, 1.9, z], 0.035, 0.035, 6);
    K.e(0xffd090, 1.5, M.soft); K.lathe(11.2, 1.8, z, [[0.38, 0, 1.1], [0.25, 0.5, 0.85], [0, 0.5]], 16);
    B.orb(11.2, 2.0, z, 0xffb060, 1.6, 0.5); B.glowPool(10.4, z, 2.4, 2.4, 0xffb060, 0.25, 0.05);
  }
}

// ---------------------------------------------------------------- office furniture
function bossDesk(B, s) {
  framed(B, s, 0, (w, d) => {
    const K = B.K, h = 1.2;
    K.m(WOOD2, M.gloss, 'wood'); K.box(0, 0.08, 0, w - 0.1, 0.16, d - 0.1, { b: 0.03 });
    K.m(WOOD, M.gloss, 'wood'); K.box(0, 0.62, 0, w - 0.3, 1.0, d - 0.25, { b: 0.05, ao: 0.2 });
    K.m(GOLD, M.metal); for (const x of [-2.85, -0.95, 0.95, 2.85]) K.box(x, 0.62, d / 2 - 0.12, 0.12, 0.95, 0.1, { b: 0.02 });
    K.m(0x8a1a2a, M.cloth, 'cloth'); K.box(0, h + 0.005, 0, 2.6, 0.01, d - 0.3, { b: 0 });
    K.m(0x6e3428, M.gloss, 'wood'); K.block(0, h - 0.12, 0, w, 0.12, d, 0.15);
    K.m(GOLD, M.metal); K.block(0, h - 0.17, 0, w - 0.12, 0.06, d - 0.1, 0.12);
    for (const x of [-1.9, 1.9]) { K.m(mul(WOOD, 1.3), M.gloss, 'wood'); K.panel(x, 0.58, d / 2 - 0.13, 1.5, 0.6, 0.04, 0.05); K.m(GOLD, M.metal); K.box(x, 0.58, d / 2 - 0.08, 1.1, 0.04, 0.02, { b: 0 }); }
    rBadge(K, 0, 0.58, d / 2 - 0.13, 0.36, { rim: GOLD, d: 0.05 });
    K.m(0x1e1a20, M.gloss); K.box(0, h + 0.012, 0, 2.2, 0.02, 0.9, { b: 0 });
    papers(B, -0.4, h + 0.02, 0.05, 3);
    sci.deskLamp(B.R, -2.2, h, -0.2, 0.3, false);
    B.glowPool(-2.1, 0.1, 1.0, 0.8, 0xffc070, 0.4, h + 0.04);
    // red telephone
    K.m(0xc81e28, M.gloss); K.box(1.5, h + 0.08, 0.1, 0.42, 0.16, 0.34, { b: 0.05 }); K.box(1.5, h + 0.22, 0.05, 0.55, 0.09, 0.12, { b: 0.04 });
    K.m(GOLD, M.metal); K.cyl(1.5, h + 0.16, 0.18, 0.09, 0.09, 0.02, 10, { b: 0 });
    // nameplate, decanter, globe
    K.m(GOLD, M.metal); K.rbox(0.3, h + 0.08, 0.55, 0.7, 0.16, 0.08, -0.3);
    furn.bottle(B.Z, 2.5, h, -0.3, 1.3, 0xc8702a); K.m(0xe8a040, M.gloss); K.cyl(2.25, h, 0.0, 0.07, 0.08, 0.14, 10);
    sci.orrery(B.R, -1.3, h, -0.35, 0.22);
    // high-backed throne behind
    B.at(0, 0, -d / 2 - 0.65, 0, () => {
      K.m(GOLD, M.metal); K.cyl(0, 0, 0, 0.5, 0.1, 0.4, 12);
      K.m(0x2a1a20, M.gloss); K.puff(0, 0.6, 0, 1.2, 0.3, 1.0, 0.35);
      K.m(GOLD, M.metal); K.puff(0, 1.8, -0.5, 1.6, 2.6, 0.25, 0.35);
      K.m(0x7a1424, M.gloss); K.puff(0, 1.8, -0.4, 1.4, 2.4, 0.3, 0.35);
      K.m(GOLD, M.metal); for (const e of [-1, 1]) K.ball(e * 0.7, 3.0, -0.45, 0.12);
      for (const e of [-1, 1]) { K.m(0x2a1a20, M.gloss); K.puff(e * 0.65, 0.9, 0, 0.22, 0.5, 0.95, 0.4, 10); }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { K.m(GOLD, M.metal); K.ball((i - 1) * 0.35, 1.5 + j * 0.4, -0.27, 0.03, 0.03, 0.02, 6, 4); }
    });
  });
}

function bossSofa(B, s) {
  framed(B, s, -HP, (w, d) => {
    const K = B.K;
    B.at(0, 0, -d / 2 + 0.7, 0, () => sofa(K, 4.2, (k) => K.m(mul(0x7a1a2a, k), M.gloss), GOLD, WOOD2), 0, 0, 1.3);
    // low table in front, inside the footprint
    B.at(0, 0, d / 2 - 0.3, 0, () => {
      K.m(GOLD, M.metal); for (const a of [-1, 1]) K.box(a * 0.9, 0.22, 0, 0.08, 0.44, 0.45, { b: 0.02 });
      K.m(0x1e1a20, M.marble); K.block(0, 0.42, 0, 2.3, 0.08, 0.6, 0.1);
      furn.bottle(B.Z, -0.6, 0.5, 0, 1.2, 0x3a6a3a); furn.plate(B.Z, 0.3, 0.5, 0, 0.2, 0xf0e0c0);
      K.m(0xc81e28, M.gloss); for (let i = 0; i < 3; i++) K.ball(0.25 + i * 0.07, 0.58, (i % 2) * 0.06, 0.06);
    });
  });
}

function safe(B, s) {
  framed(B, s, 0, (w, d) => {
    const K = B.K, sw = 2.6, h = 2.9;
    K.m(0x2e3440, M.metal); K.box(-0.3, h / 2, -0.1, sw, h, d - 0.3, { b: 0.12, ao: 0.2 });
    K.m(GOLD, M.metal); K.box(-0.3, h - 0.1, -0.1, sw + 0.06, 0.1, d - 0.24, { b: 0.03 }); K.box(-0.3, 0.1, -0.1, sw + 0.1, 0.2, d - 0.2, { b: 0.03 });
    const f = d / 2 - 0.25;
    K.m(0x4a5264, M.metal); K.panel(-0.3, 1.5, f, sw - 0.4, h - 0.6, 0.1, 0.12);
    K.m(GOLD, M.metal); K.disc(-0.5, 1.7, f + 0.1, 0.42, 0.08, 24);
    K.m(0x15151c); K.disc(-0.5, 1.7, f + 0.18, 0.32, 0.04, 24);
    K.m(0xf0f0f0); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.rbox(-0.5 + Math.cos(a) * 0.26, 1.7 + Math.sin(a) * 0.26, f + 0.225, 0.07, 0.02, 0.01, 0, 0, a, { b: 0 }); }
    K.m(GOLD, M.metal); K.disc(-0.5, 1.7, f + 0.22, 0.1, 0.08, 12);
    for (let i = 0; i < 3; i++) K.rbox(-0.5, 0.95, f + 0.2, 0.8, 0.07, 0.07, 0, 0, i * 1.047, { b: 0.01 });
    K.disc(-0.5, 0.95, f + 0.1, 0.1, 0.14, 10);
    for (const y of [0.8, 2.2]) K.cyl(-0.3 - sw / 2 + 0.25, y - 0.2, f + 0.12, 0.08, 0.08, 0.4, 8);
    rBadge(K, 0.4, 2.2, f + 0.1, 0.25, { rim: GOLD, d: 0.04 });
    // bullion stacked beside it
    K.m(0xffc23a, M.metal);
    for (let l = 0; l < 5; l++) for (let i = 0; i < 3 - (l >> 1); i++) K.box(1.4, 0.1 + l * 0.19, (i - (2 - (l >> 1)) / 2) * 0.4, 0.6, 0.18, 0.36, { b: 0.04 });
    for (let i = 0; i < 3; i++) B.glint(1.4, 1.1 + i * 0.1, -0.4 + i * 0.4, 0xfff0b0, 0.4, 2.2, i / 3, 0.5);
  });
}

function mapTable(B, s) {
  framed(B, s, 0, (w, d) => {
    const K = B.K;
    K.m(WOOD, M.gloss, 'wood'); K.box(0, 0.45, 0, w - 0.2, 0.9, d - 0.1, { b: 0.04, ao: 0.2 });
    K.m(GOLD, M.metal); K.box(0, 0.9, 0, w, 0.06, d, { b: 0.02 });
    for (let i = 0; i < 5; i++) { K.m(mul(WOOD, 1.3), M.gloss, 'wood'); K.box(-w / 2 + 0.75 + i * ((w - 1.5) / 4), 0.45, d / 2 - 0.04, 1.0, 0.6, 0.04, { b: 0.02 }); }
    B.at(0, 1.15, 0, 0, () => {
      K.m(WOOD2, M.gloss, 'wood'); K.box(0, 0, -0.06, 4.6, 1.3, 0.1, { b: 0.03 });
      B.dec(B.art('blue', 768, 200, blueprint), 0, 0, 0, 4.4, 1.15, 1, 1.05);
    }, -1.15);
    B.glowPool(0, 0.6, 3, 1.4, 0x60a0ff, 0.25, 1.0);
    for (let i = 0; i < 4; i++) furn.scroll(B.Z, -2.8 + (i % 2) * 0.05, 0.93 + (i >> 1) * 0.09, -0.1 + (i % 2) * 0.12, 0.7, HP);
    K.m(0x3a6ab0); for (let i = 0; i < 3; i++) K.rod([2.6 + i * 0.15, 0.93, -0.2 + i * 0.15], [2.65 + i * 0.15, 1.7, -0.3 + i * 0.15], 0.06, 0.06, 8);
    B.at(0, 0, -d / 2, 0, () => {
      K.m(GOLD, M.metal); K.panel(-0.3, 3.3, 0.15, 4.0, 2.3, 0.1, 0.06);
      B.dec(B.art('opsb', 480, 264, art.opsMap(false)), -0.3, 3.3, 0.256, 3.8, 2.1, 0, 1.15);
    });
  });
}

// ---------------------------------------------------------------- security door
function securityDoor(room) {
  const { ctx, B, K, A } = room, b = ctx.D.blocks.find((q) => q.id === 'cel_bossdoor');
  if (!b) return null;
  const hw = b.box[0], h = 2.9;
  // fixed frame outside the passage
  B.at(b.x, 0, b.z, 0, () => {
    for (const s of [-1, 1]) {
      K.m(C.dark, M.metal); K.box(s * (hw + 0.55), 1.2, 0, 1.3, 4.4, 1.5, { b: 0.08, ao: 0.3 });
      K.m(0x2e3244, M.metal); K.box(s * (hw + 1.8), 0.9, 0, 1.4, 4.4, 1.0, { b: 0.06, ao: 0.3 });
      K.m(C.steel, M.metal); K.box(s * (hw + 0.1), 1.6, 0, 0.4, 3.2, 1.2, { b: 0.05 });
      K.push(s * (hw + 0.75), 1.5, 0.755, 0, 0, HP); hazard(K, 0, 0, 0, 2.8, 0.5); K.pop();
      K.m(C.steelDark, M.metal); K.box(s * (hw + 0.55), 3.45, 0, 1.4, 0.12, 1.6, { b: 0.03 });
      hazardFlat(K, s * (hw + 1.85), 3.11, 0, 1.1, 0.5);
    }
    K.m(C.dark, M.metal); flat(K, 0, 0.012, 0, hw * 2, 1.0);
    hazardFlat(K, 0, 0.014, 0.85, hw * 2 - 0.4, 0.45); hazardFlat(K, 0, 0.014, -0.85, hw * 2 - 0.4, 0.45);
  });
  const leaves = [-1, 1].map((s) => {
    const g = room.piece((p, k) => {
      const cx = (s * hw) / 2;
      k.m(0x7c8498, M.metal); k.box(cx, h / 2, 0, hw, h, 0.6, { b: 0.06, ao: 0.25 });
      k.m(0x9aa2b6, M.metal); k.panel(cx + s * 0.15, 1.75, 0.3, hw - 0.7, 1.6, 0.08, 0.1);
      k.m(C.dark, M.metal); for (let i = 0; i < 3; i++) k.box(cx + s * 0.3, 1.25 + i * 0.5, 0.4, hw - 1.1, 0.12, 0.08, { b: 0.02 });
      hazard(k, cx, 0.4, 0.305, hw - 0.15, 0.5);
      k.m(C.red, M.gloss); k.box(cx, h - 0.2, 0.31, hw - 0.1, 0.18, 0.04, { b: 0 });
      k.m(C.dark, M.metal); k.box(s * 0.06, h / 2, 0.32, 0.12, h, 0.08, { b: 0.02 });
      for (let i = 0; i < 4; i++) { k.m(C.steelLight, M.metal); k.ball(s * (hw - 0.25), 0.9 + i * 0.55, 0.32, 0.06, 0.06, 0.04, 6, 4); }
    });
    g.position.set(b.x, 0, b.z); return g;
  });
  const lock = room.piece((p, k) => {
    rBadge(k, 0, 0, 0, 0.75, { glow: 1.8, d: 0.12, rim: GOLD });
    p.orb(0, 0, 0.4, 0xff3020, 1.6, 0.4, 3);
  });
  lock.position.set(b.x, 1.75, b.z + 0.38);
  // one lamp per guard
  const lamps = ['t_cel_h8', 't_cel_h9'].map((f, i) => {
    const s = i ? 1 : -1, mk = (col) => room.piece((p) => {
      p.E.set(col, 2.6, FXM.breathe, i * 0.5, 4).ball(b.x + s * (hw + 0.55), 3.7, b.z, 0.25, 0.22, 0.25, 12, 8, { ao: 0 });
      p.orb(b.x + s * (hw + 0.55), 3.75, b.z, col, 1.4, 0.6, 4);
      p.E.set(col, 2, FXM.scan, i * 0.5, 0.8).q(b.x + s * (hw + 0.1), 1.6, b.z + 0.61, 0.2, 2.6);
    }, { cast: false });
    const red = mk(0xff3020), green = mk(0x40f080);
    return () => { const ok = has(f) || doorOpen(); red.visible = !ok; green.visible = ok; };
  });
  room.up(() => lamps.forEach((f) => f()));
  // The obstacle's own model is the sliding bolt; the leaves follow it.
  blockModel(ctx, 'cel_bossdoor', (k) => { k.mat(0x3a3e50); k.box(0, 0.03, 0, 0.3, 0.04, 0.3, { b: 0 }); });
  const L = latch(room, doorOpen, 1.4, (k) => {
    const turn = smooth(0, 0.3, k), slide = ease.io(clamp((k - 0.25) / 0.75, 0, 1));
    lock.rotation.z = turn * PI; lock.scale.setScalar(Math.max(0.01, 1 - smooth(0.25, 0.45, k))); lock.visible = k < 0.45;
    leaves.forEach((g, i) => { g.position.x = b.x + (i ? 1 : -1) * slide * (hw - 0.1); g.visible = k < 1; });
  }, () => { A.fx?.dust(new THREE.Vector3(b.x, 0, b.z + 0.6), 14, 0x8a8a98, 2, 0.8); A.fx?.burst(new THREE.Vector3(b.x, 1.75, b.z + 0.6), 0xff6040, 30, 5); });
  room.on('door', () => L.fire());
  return { b, L };
}

// ---------------------------------------------------------------- service lift
function serviceLift(room) {
  const [x, z] = AT.exit, col = 0x50e0ff;
  const g = room.piece((b, K) => {
    const r = 1.4;
    K.m(C.dark, M.metal); K.box(0, 0.02, 0, r * 2 + 0.3, 0.04, r * 2 + 0.3, { b: 0.01 });
    K.m(0x5a6278, M.metal); flat(K, 0, 0.045, 0, r * 2 - 0.3, r * 2 - 0.3);
    hazardFlat(K, -r, 0.046, 0, r * 2, 0.22, HP); hazardFlat(K, 0, 0.046, r, r * 2, 0.22); hazardFlat(K, 0, 0.046, -r, r * 2, 0.22);
    b.E.set(col, 2.2, FXM.breathe, 0, 3);
    for (const s of [-1, 1]) { b.E.flat(s * (r - 0.2), 0.05, 0, 0.08, r * 2 - 0.3); b.E.flat(0, 0.05, s * (r - 0.2), r * 2 - 0.3, 0.08); }
    for (let i = 0; i < 3; i++) { b.E.set(col, 2, FXM.chase, i / 3, 1); b.E.push(0, 0.05, 0.6 - i * 0.55, 0, -HP); b.E.extrude([[-0.7, -0.2], [0, 0.15], [0.7, -0.2], [0.7, 0.02], [0, 0.37], [-0.7, 0.02]], 0, 0.005, { b: 0, back: false }); b.E.pop(); }
    // cage: tall masts against the wall, low rails on the open sides
    for (const s of [-1, 1]) {
      K.m(C.hazard, M.gloss); K.box(r + 0.2, 1.6, s * r, 0.28, 3.2, 0.28, { b: 0.03 });
      b.E.set(col, 2, FXM.scan, s, 0.8).box(r + 0.05, 1.6, s * r, 0.03, 2.9, 0.12, { b: 0 });
      K.m(C.steelLight, M.metal);
      for (const y of [0.55, 1.05]) K.rod([r + 0.2, y, s * (r + 0.1)], [-0.2, y, s * (r + 0.1)], 0.04, 0.04, 6);
      K.rod([-0.2, 0, s * (r + 0.1)], [-0.2, 1.05, s * (r + 0.1)], 0.05, 0.05, 6);
      b.E.set(0x40f080, 2.4, FXM.blink, s > 0 ? 0.5 : 0, 1).bulb(-0.2, 1.15, s * (r + 0.1), 0.09);
    }
    K.m(C.dark, M.metal); K.box(r + 0.2, 3.25, 0, 0.34, 0.3, r * 2 + 0.4, { b: 0.04 });
    K.m(0x4a5268, M.metal); K.box(r + 0.25, 1.5, 0, 0.1, 3, r * 2, { b: 0 });
    K.m(C.dark, M.metal); K.rod([0.5, 1.05, -r - 0.1], [0.5, 2.0, -r - 0.1], 0.05, 0.05, 6);
    b.at(0.5, 2.2, -r - 0.15, 0, () => sign(b, 'EXIT UP', 0, 0, 1.9, 0.6, { mark: false, bg: '#0c3a30', fg: '#80ffc0', bar: '#40f080' }, 0));
    b.glowPool(0, 0, 3.4, 3.4, col, 0.35, 0.09, 2);
  });
  g.position.set(x, 0, z);
  const shaft = beam(1.3, 1.4, 5, col); setA(shaft, 0.3); g.add(shaft);
  const sp = particles({ n: 30, box: [1.2, 4, 1.2], size: 0.08, col, k: 1.8, speed: 0.4, swirl: 4, drift: 0.05, seed: 12 }); g.add(sp);
  showWhen(room.ctx, g, () => has('scope'));
  return g;
}

// ---------------------------------------------------------------- build
let door = null;
function build(ctx) {
  const { D } = ctx, hall = paintHall(MAZE, { field: '#3e4460', pad: '#c0c6d4', edge: '#e04a40' });
  const lift = D.portals.hideout_down3, [, hz0] = MAZE.hall;
  const room = createBase(ctx, {
    seed: 23, rooms: ROOMS, spinCol: 0x40a0ff, tall: 4,
    pal: { wall: 0x70768e, panel: 0x8e94ac, dark: 0x363a50, floor: '#646a80', lamp: 0xffd8c8 },
    light: { sunColor: 0xdcd8ff, ambSky: [0.5, 0.5, 0.72], ambGround: [0.38, 0.32, 0.44] },
    floors: {
      lift: ['#70768c', FLOOR.plate], spine: ['#646a80', FLOOR.grate], ante: ['#6a6e84', FLOOR.plate], door: ['#4a4e60', FLOOR.plate], boss: ['#5e4c50', FLOOR.marble],
      westA: ['#62687c', FLOOR.plate], barracks: ['#6e6a70', FLOOR.wood], eastA: ['#62687c', FLOOR.plate], records: ['#74685c', FLOOR.wood],
      loopA: ['#5a6074', FLOOR.grate], loopB: ['#5a6074', FLOOR.grate], loopC: ['#5a6074', FLOOR.grate], loopD: ['#5a6074', FLOOR.grate],
    },
    paint(g) {
      const lane = (x0, z0, x1, z1, c = '#d8a030') => { g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
      lane(-1.4, 18, 1.4, 31, '#7a3440'); lane(-1.55, 18, -1.4, 31); lane(1.4, 18, 1.55, 31);
      lane(-25, 27.6, -6, 27.75); lane(-25, 31.25, -6, 31.4); lane(7, -21.4, 21, -21.25); lane(7, -17.75, 21, -17.6);
      // approach carpet
      lane(-1.8, -31, 1.8, -14, '#8a1a2a'); lane(-1.8, -31, -1.65, -14, '#d8a848'); lane(1.65, -31, 1.8, -14, '#d8a848');
      // office carpet
      lane(-2.2, -31, 2.2, -30, '#a01c2c');
      lane(-6.5, -46.5, 6.5, -32.5, '#d8a848'); lane(-6.3, -46.3, 6.3, -32.7, '#a01c2c');
      lane(-2.2, -33, 2.2, -30, '#a01c2c');
      g.strokeStyle = '#d8a848'; g.lineWidth = 0.12; g.strokeRect(-5.8, -45.8, 11.6, 12.6);
      g.strokeStyle = 'rgba(60,0,10,.5)'; g.lineWidth = 0.5; g.strokeRect(-5.3, -45.3, 10.6, 11.6);
      for (const [x, z] of [[-5.3, -45.3], [5.3, -45.3], [-5.3, -33.7], [5.3, -33.7]]) { g.fillStyle = '#d8a848'; g.beginPath(); g.moveTo(x, z - 0.6); g.lineTo(x + 0.6, z); g.lineTo(x, z + 0.6); g.lineTo(x - 0.6, z); g.fill(); }
      lane(6.5, -46, 11.5, -40, '#4a1a3a');
      lane(-32.5, 24, -26.5, 33, '#5a3a48');
      hall.color(g);
    },
    mask(g) {
      g.fillStyle = floorCode(FLOOR.carpet);
      g.fillRect(-1.8, -31, 3.6, 17); g.fillRect(-6.5, -46.5, 13, 14); g.fillRect(-2.2, -33, 4.4, 3); g.fillRect(6.5, -46, 5, 6); g.fillRect(-32.5, 24, 6, 9);
      hall.mask(g);
    },
    height(side, rm) {
      if (rm === 'boss') return side === 'n' ? BH : side === 's' ? 0.6 : 4.2;
      if (rm === 'hall' && side === 'n') return 4.6;
      if (rm === 'ante' && side === 'n') return 3.0;
      if (rm === 'door') return 1.6;
      if (rm === 'barracks' && side === 'n') return 3.0;
      if (rm === 'loopA' && side === 'n') return 3.0;
      if (rm === 'loopC' && side === 'n') return 1.2;
      if (rm === 'westA' && side === 'n') return 3.0;
    },
    dress: (w, B) => w.room === 'boss' && officeWall(B, w),
    gaps: [[-2.5, 33.5, 2.5, 34.5]],
    reserved: [[-13.5, -14, 5], [13.5, -14, 5], [-4.5, -26, 2.5], [4.5, -26, 2.5], [-16, 27, 2], [16, 25, 2], [-30, 20, 2], [25, -28, 3.5]],
    keepOut: [[16, 32.5, 5], [0, 36, 4], [-4, -28, 2.5], [4, -28, 2.5], [0, -52, 6]],
    lights: [[0, 5, -42, 16, 0xffb080, 0.55], [0, 4, -47, 8, 0xff4030, 0.5], [0, 5, 2, 22, 0x7090ff, 0.3], [0, 4, -21, 10, 0xff6050, 0.35], [-30, 4, 28, 11, 0xffc890, 0.4], [27, 4, -20, 11, 0xffd8a0, 0.4]],
  });
  const { B, K, A } = room;

  // ---- lift hall
  deckLift(room, lift.x, ROOMS.lift[3], 'B3');
  stencil(B, 'B4F', 0, 26.5, 4, 1.5, '#e8e4dc');
  hazardFlat(K, 0, 0.012, 23.6, 6, 0.5);
  for (const s of [-1, 1]) {
    K.m(C.dark, M.metal); K.box(s * 3.45, 1.3, 23.6, 0.8, 2.6, 0.8, { b: 0.06 });
    hazard(K, s * 3.45, 1.3, 24.005, 0.7, 0.5);
    B.E.set(0xff4030, 2.4, FXM.blink, s > 0 ? 0.5 : 0, 1).ball(s * 3.45, 2.75, 23.6, 0.2, 0.2, 0.2, 10, 6, { ao: 0 });
    B.orb(s * 3.45, 2.8, 23.6, 0xff4030, 1.2, 0.5);
  }

  // ---- wings
  B.at(-16, 0, 27, 0, () => sign(B, 'BARRACKS', 0, 2.3, 3.4, 0.75));
  B.at(-30, 0, 20, 0, () => { banner(B, -1.2, 2.9, 1.1, 2.2); B.dec(B.art('prop1', 160, 224, art.propaganda(1)), 0.9, 1.9, 0.1, 1.1, 1.5); });
  stencil(B, 'BARRACKS', -20, 29.5, 4.4, 0.9, '#e8e4dc');
  generator(B, [12.5, 29.5, 19.5, 35.5], 0x40b0ff);
  B.at(16, 0, 25, 0, () => sign(B, 'MAINTENANCE', 0, 2.3, 3.8, 0.75, { warn: true, fg: '#f2b632' }));
  B.at(25, 0, -28, 0, () => sign(B, 'RECORDS', 0, 3.0, 3.2, 0.75));
  stencil(B, 'ARCHIVE', 14, -19.5, 3.8, 0.9, '#e8e4dc');
  for (const [x, z] of [[23, -15], [29.5, -20.5], [23.5, -21], [29, -14.5], [28.5, -26]]) papers(B, x, 0.01, z, 3);

  // ---- hall backdrop
  for (const s of [-1, 1]) B.at(s * 13.5, 0, hz0, 0, () => {
    K.m(C.dark, M.metal); K.box(0, 2.4, 0.15, 7.4, 3.6, 0.3, { b: 0.08 });
    B.dec(B.art(s < 0 ? 'ops' : 'cctv', 512, 256, s < 0 ? art.opsMap(true) : art.cctv), 0, 2.5, 0.306, 6.6, 3.0, 1, 1.3);
    B.glowHalo(0, 2.5, 0.32, 5.5, 3, 0x40a0ff, 0.3); B.glowPool(0, 2.5, 5, 3, 0x40a0ff, 0.25, 0.06);
    for (const e of [-1, 1]) banner(B, e * 4.9, 4.3, 1.4, 3.2, 0.35);
  });
  spinnerHall(room, MAZE, { colors: [0xffb020, 0x50f080, 0x30d0ff, 0xff50b0, 0xc0f040, 0xff8040], field: 0xff3a50 });

  // ---- antechamber
  for (const s of [-1, 1]) B.at(s * 4.8, 0, -26, 0, () => {
    rBadge(K, s * 0.6, 1.7, 0.06, 0.85, { glow: 1.7, d: 0.1 });
    B.glowHalo(s * 0.6, 1.7, 0.08, 1.8, 1.8, 0xff3020, 0.35);
  });
  stencil(B, 'RESTRICTED', 0, -15.2, 5, 0.9, '#f2b632');
  door = securityDoor(room);

  // ---- office
  office(room);
  for (const s of D.solids) if (s.kind === 'desk') A.rect(s.x, s.z - s.hd - 0.7, 0.75, 0.7);
  furnish(room, { desk: bossDesk, sofa: bossSofa, safe, maptable: mapTable, plant: (b, s) => planter(b.K, s.x, s.z, 1.3, GOLD, 0) });
  for (const c of [
    ['bench', 5.55, 31.8, -HP], ['console', -5.45, 33.0, HP],
    ['crate', -26.2, 35.2, 0], ['cooler', -27, 20.45, 0], ['bench', -25.5, 24.5, -HP], ['bench', -29.5, 35.5, PI],
    ['crate', 22.2, -12.8, 0], ['bench', 27.5, -12.5, PI], ['server', 21.6, -25.5, HP],
    ['drums', 23.45, 39, -HP], ['console', 8.55, 37.5, HP], ['crate', 23.2, 25.8, 0],
    ['server', -6.4, -23.5, HP], ['server', 6.4, -15.8, -HP],
    ['mess', -29.5, 28.5, HP], ['study', 26, -17.5, 0], ['study', 26.5, -23.5, 0],
  ]) clutter(room, ...c);
  cables(K, [[12.8, 29], [16, 28.6], [19.8, 29.2], [20.2, 33], [19.8, 35.8]]);
  for (const [x, z] of [[-3.8, 28.5], [3.8, 27], [-10, 29.5], [4.5, -19.5], [10.2, 32]]) floorVent(B, x, z);
  floorVent(B, 21.7, 32.5, 0.9, 3, 0x40a0ff); floorVent(B, 16, 37.8, 3, 0.8, 0x40a0ff);

  // ---- events
  const esc = serviceLift(room);
  const [gx, gz] = AT.boss;
  const dark = room.add(beam(1.2, 0.6, 5, 0xa040ff), gx, 0, gz); setA(dark, 0);
  const ring = room.add(wave(0xff3020), gx, 0.08, gz); setA(ring, 0);
  const fall = room.flourish(2.0, (k, on) => {
    const f = on ? Math.sin(k * PI) : 0;
    setA(dark, f * 1.4); setA(ring, on ? (1 - k) * 1.6 : 0); ring.scale.setScalar(1 + k * 10);
    setLight(room.u, 1, 0, 4, -47, 8 + f * 8, 0xff4030, 0.5 + f * (1 + Math.sin(k * 40)));
  });
  room.on('boss', () => {
    const p = new THREE.Vector3(gx, 0, gz);
    A.fx?.dust(p, 24, 0x2a2030, 1.2, 1.2); A.fx?.burst(p.clone().setY(1.2), 0xff4030, 50, 6, { l: 1.5 });
    return fall();
  });
  const [ex, ez] = AT.exit;
  const wave2 = room.add(wave(0x50e0ff), ex, 0.1, ez); setA(wave2, 0);
  const reveal = room.flourish(1.8, (k, on) => {
    esc.scale.set(1, on ? Math.max(0.01, ease.back(clamp(k * 1.6, 0, 1))) : 1, 1);
    setA(wave2, on ? (1 - k) * 1.8 : 0); wave2.scale.setScalar(1 + k * 6);
  });
  room.on('scope', () => { A.fx?.burst(new THREE.Vector3(ex, 1, ez), 0x50e0ff, 50, 6, { pool: 'star', l: 1.5 }); return reveal(); });

  room.add(particles({ n: 40, box: [18, 4, 14], size: 0.06, col: 0x80b0ff, k: 1.2, speed: 0.05, drift: 0.6, alpha: 0.5, seed: 4 }), 0, 0.2, 2);
  room.add(particles({ n: 30, box: [10, 4.5, 8], size: 0.05, col: 0xffc080, k: 1.2, speed: 0.03, drift: 0.5, alpha: 0.5, seed: 7 }), 0, 0.2, -40);
  room.finish();
}

export default {
  shell: false, doors: false, build,
  after({ A }) {
    if (!door) return;
    const { b, L } = door;
    // block views exist only once the area is built; take over their opening on first arrival
    const hook = () => { const v = A.blockViews?.get(b); if (v && !v.rocket) { v.rocket = true; v.clear = async () => { await L.fire(); v.obj.visible = false; }; } };
    const prev = A.arrive; A.arrive = () => { hook(); prev?.(); };
    door = null;
  },
};
