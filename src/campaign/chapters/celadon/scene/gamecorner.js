import * as THREE from 'three';
import { rng, smooth } from '../../../../core.js';
import { canvasTexture } from '../../../../hd/town/tex.js';
import { planter, ball, ballGeo } from '../../../../hd/rooms/civic/props.js';
import { F, has } from '../layout/common.js';
import { ROOMS, AT } from '../layout/gamecorner.js';
import { showWhen } from './common.js';
import { M, LOW, PI, TAU, HP, mul, C, FXM, ADD, FLOOR, floorCode, createRoom, latch, paintTex, floorGeo, floorMaterial, rBadge, hazard, hazardFlat, flat, flatRing, pipe, starPts, framed, ease, clamp, mesh, particles, beam, wave, setA, setLight } from './rocket-kit.js';
import * as art from './rocket-art.js';
import { NEON, arcadeArt, cabinet, bulbs, neonPath, neonSign, plush, gift, tm, coinStack } from './rocket-arcade.js';

// Rocket Game Corner: a loud retro arcade with a secret stair behind the poster wall.

const [X0, Z0, X1, Z1] = ROOMS.floor, [NX0, , NX1] = ROOMS.nook;
const H = 5, NCX = (NX0 + NX1) / 2, NW = NX1 - NX0;
// The poster wall closes the mouth of the nook; the spot at AT.poster reaches 3.2 m.
const WALL_Z = Z0 - 0.1, DEEP = -19.2, STEP_Z = -11.2, SW = 1.9;
const WALL = 0x4a2a80, WALL2 = 0x34205e, GOLD = 0xf0b840, INK = 0x1e1434;
const opened = () => has(F.poster) || has('scope');
const stairY = (z) => -Math.max(0, STEP_Z - z) * 0.42;

function floor(room) {
  const c = document.createElement('canvas'); c.width = c.height = 512; art.carpet(c.getContext('2d'), 512, 512);
  const tile = canvasTexture(c); tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  const box = [X0, -14, X1, Z1];
  const tex = paintTex(box, 24, (g) => {
    g.fillStyle = '#c4b8d8'; g.fillRect(X0, -14, 28, 25);
    // runners down the aisles
    for (const [x, w] of [[0, 2.8], [-4.6, 4], [4.5, 3.8], [10.3, 5.4]]) { g.fillStyle = '#a8a4cc'; g.fillRect(x - w / 2, -5, w, 11.5); }
    g.fillStyle = '#e4d0e8'; g.fillRect(-1.4, -9.2, 2.8, 20.2);
    // prize lobby in polished checker
    g.fillStyle = '#a880c0'; g.fillRect(X0, Z0, 7.4, 7.6);
    g.fillStyle = '#ffd060'; g.fillRect(X0, -2.5, 7.5, 0.16); g.fillRect(-6.66, Z0, 0.16, 7.66);
    // medallion under the host's corner
    art.circ(g, -8.6, 3.2, 3.1, '#ffd060'); art.circ(g, -8.6, 3.2, 2.95, '#e0508a'); art.circ(g, -8.6, 3.2, 2.5, '#7a3ac0');
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; art.circ(g, -8.6 + Math.cos(a) * 2.72, 3.2 + Math.sin(a) * 2.72, 0.09, '#fff0b0'); }
    g.fillStyle = '#ffc850'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 0.9 : 2.2; g.lineTo(-8.6 + Math.cos(a) * r, 3.2 + Math.sin(a) * r); } g.fill();
    art.circ(g, -8.6, 3.2, 0.8, '#e0508a');
    // shade along walls
    g.strokeStyle = 'rgba(20,10,40,.35)'; g.lineWidth = 1.2; g.strokeRect(X0, Z0, 28, 21);
  });
  const mask = paintTex(box, 24, (g) => {
    g.fillStyle = floorCode(FLOOR.carpet); g.fillRect(X0, -14, 28, 25);
    g.fillStyle = floorCode(FLOOR.marble); g.fillRect(X0, Z0, 7.4, 7.6);
    g.fillStyle = floorCode(FLOOR.plain); g.beginPath(); g.arc(-8.6, 3.2, 3.1, 0, 7); g.fill();
  }, true);
  const rects = [ROOMS.floor, [NX0, STEP_Z, NX1, Z0], [NX0, DEEP, NCX - SW, STEP_Z], [NCX + SW, DEEP, NX1, STEP_Z]];
  const m = mesh(floorGeo(rects, box), floorMaterial(room, tex, mask, { tile, tileScale: 8, glow: 0.08 }), false, true);
  room.A.scene.add(m);
}

// ---------------------------------------------------------------- shell
function wallRun(B, x, z, ry, len, h = H, { trim = true, neon = 0 } = {}) {
  const K = B.K;
  B.at(x, 0, z, ry, () => {
    K.m(WALL, 0, 'plaster'); K.box(0, h / 2 - 0.3, -0.25, len, h + 0.6, 0.5, { b: 0, skip: 'y', ao: 0.35 });
    K.m(INK); K.box(0, h + 0.06, -0.25, len + 0.02, 0.14, 0.62, { b: 0.03 });
    K.m(GOLD, M.metal); K.box(0, h - 0.04, 0.04, len, 0.08, 0.08, { b: 0 });
    if (!trim) return;
    K.m(WALL2, M.gloss); K.box(0, 0.6, 0.03, len, 1.2, 0.06, { b: 0 });
    K.m(GOLD, M.metal); K.box(0, 1.22, 0.05, len, 0.07, 0.1, { b: 0.01 });
    const n = Math.floor(len / 1.4);
    for (let i = 0; i < n; i++) { K.m(mul(WALL, 1.15)); K.push(-len / 2 + ((i + 0.5) * len) / n, 2.9, 0.01, 0, 0, PI / 4); K.box(0, 0, 0, 0.5, 0.5, 0.02, { b: 0 }); K.pop(); }
    B.E.set(NEON[neon % 6], 2, FXM.steady).box(0, h - 0.3, 0.06, len - 0.1, 0.07, 0.07, { b: 0 });
    B.E.set(NEON[(neon + 1) % 6], 2, FXM.steady).box(0, h - 0.5, 0.06, len - 0.1, 0.05, 0.05, { b: 0 });
    B.at(0, h - 0.3, 0.02, 0, () => B.wash(0, 0, 0, len, 1.6, NEON[neon % 6], 0.22), 0, PI);
  });
}

function shell(B) {
  const K = B.K;
  wallRun(B, (X0 - 0.5 + NX0) / 2, Z0, 0, NX0 - X0 + 0.5, H, { neon: 0 });
  wallRun(B, (NX1 + X1 + 0.5) / 2, Z0, 0, X1 + 0.5 - NX1, H, { neon: 0 });
  // side walls step down toward the entrance
  const cut = 7.5;
  wallRun(B, X0, (Z0 + cut) / 2, HP, cut - Z0, H, { neon: 1 });
  wallRun(B, X1, (Z0 + cut) / 2, -HP, cut - Z0, H, { neon: 4 });
  for (const s of [-1, 1]) {
    wallRun(B, s * 14, (cut + Z1) / 2, -s * HP, Z1 - cut, 1.3, { trim: false });
    B.E.set(NEON[s < 0 ? 1 : 4], 1.8, FXM.steady).box(s * 14.25, 1.45, (cut + Z1) / 2, 0.1, 0.05, Z1 - cut, { b: 0 });
    // front curb
    const a = 1.9, len = 14.5 - a, cx = s * (a + len / 2);
    K.m(WALL2, 0, 'plaster'); K.box(cx, -0.1, Z1 + 0.25, len, 1.1, 0.5, { b: 0.04, skip: 'y' });
    K.m(GOLD, M.metal); K.box(cx, 0.48, Z1 + 0.25, len + 0.04, 0.08, 0.58, { b: 0.02 });
    B.at(cx, 0, Z1 + 0.25, 0, () => bulbs(B, -len / 2 + 0.6, len / 2 - 0.3, 0.58, 0, 0.5, [0xff5aa8, 0x50d8ff, 0xffd040], 0.8, 0.07));
    // entrance posts
    K.m(0xc8205a, M.gloss); K.block(s * 2.05, -0.6, Z1 + 0.25, 0.6, 1.9, 0.7, 0.12);
    K.m(GOLD, M.metal); K.block(s * 2.05, 1.3, Z1 + 0.25, 0.7, 0.1, 0.8, 0.12);
    B.E.set(0xffc860, 2, FXM.breathe, s, 2).ball(s * 2.05, 1.65, Z1 + 0.25, 0.26, 0.26, 0.26, 12, 8, { ao: 0 });
    B.orb(s * 2.05, 1.65, Z1 + 0.25, 0xffa040, 1.1, 0.5);
  }
  // foundation and the pavement outside
  K.m(0x2a2040); K.box(0, -0.33, (Z0 + Z1) / 2, 28, 0.64, Z1 - Z0, { b: 0, skip: 'yY' });
  K.m(0x1c1830, 0, 'stone'); K.box(0, -0.75, 22, 80, 0.3, 22, { b: 0, skip: 'y' });
  for (const s of [-1, 1]) K.box(s * 27.3, -0.75, -5, 25.6, 0.3, 32, { b: 0, skip: 'y' });
  K.m(0x5a5474, 0, 'stone'); K.box(0, -0.58, 13.2, 34, 0.1, 3.6, { b: 0.02 });
  K.m(0xb8b0c8, 0, 'stone'); for (let i = 0; i < 3; i++) K.box(0, -0.1 - i * 0.18, Z1 + 0.25 + i * 0.45, 3.6, 0.2, 0.5, { b: 0.02 });
  K.m(0xa82040, M.cloth, 'cloth'); K.box(0, -0.52, 13.6, 3, 0.03, 2.4, { b: 0 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { K.m(GOLD, M.metal); K.cyl(s * 1.8, -0.53, 12.8 + i * 0.9, 0.05, 0.05, 0.9, 6); K.ball(s * 1.8, 0.4, 12.8 + i * 0.9, 0.08); }
  B.glowPool(0, 13.2, 4, 2.5, 0xff60b0, 0.35, -0.5);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { // planters along the pavement
    const x = s * (4.5 + i * 2.8);
    K.m(0x5a5078); K.box(x, -0.3, 12.3, 2.2, 0.5, 0.9, { b: 0.05 });
    K.flora.shrub(x - 0.5, 0.15, 12.3, 0.42, { pal: 'green', flowers: [0xff7ab0, 0xffe060], nf: 4, fs: 0.28 }); K.flora.shrub(x + 0.5, 0.15, 12.3, 0.42, { pal: 'green' });
  }
  B.flatDec(B.art('welcome', 384, 160, art.mat('WELCOME')), 0, 0.015, 10.1, 3, 1.25);
}

// ---------------------------------------------------------------- cabinets
function cabinets(B, s, T, idx, out) {
  const K = B.K, along = s.hd > s.hw, len = (along ? s.hd : s.hw) * 2, dep = (along ? s.hw : s.hd) * 2;
  const wall = Math.abs(s.x) > 12 || !along;
  const n = Math.round(len / 1.15), w = len / n;
  B.blob(s.x, s.z, s.hw, s.hd, 0.5, 0.5);
  const row = (x, z, ry, d, off, turn = 0) => B.at(x, 0, z, ry, () => {
    for (let i = 0; i < n; i++) {
      const lx = -len / 2 + (i + 0.5) * w, p = K.world(lx, 0, d);
      const hero = Math.hypot(p.x - AT.cabinet[0], p.z - AT.cabinet[1]) < 0.6 + w / 2 && Math.abs(p.z - AT.cabinet[1]) < w / 2 + 0.01;
      const t = T[hero ? 0 : (i + off) % T.length];
      if (hero) out.hero = { x: p.x, z: p.z, ry, w };
      B.at(lx, 0, 0, turn, () => cabinet(B, t, w - (turn ? 0.1 : 0.02), d, (i * 0.37 + off * 0.21) % 1, { hero, sides: wall ? 0 : turn > 0 ? 1 : -1 }));
    }
  });
  if (!along) return row(s.x, s.z - s.hd, 0, dep, idx * 2);
  if (wall) { const d = Math.sign(s.x); return row(s.x + d * s.hw, s.z, -d * HP, dep, idx * 3); }
  // back-to-back island with a lit spine
  // each cabinet turns a little toward the camera so its screen shows
  const d = dep / 2 + 0.12, turn = 0.22;
  K.m(INK); K.box(s.x, 1.0, s.z, 0.5, 2.0, len - 0.3, { b: 0 });
  row(s.x - 0.1, s.z, HP, d, idx * 2, -turn); row(s.x + 0.1, s.z, -HP, d, idx * 2 + 3, turn);
  K.m(INK, M.gloss); K.box(s.x, 2.45, s.z, 0.16, 0.6, len - 0.4, { b: 0.03 });
  for (const e of [-1, 1]) B.at(s.x + e * 0.085, 2.45, s.z, e * HP, () => {
    B.E.set(NEON[idx % 6], 1.8, FXM.flow, 0, 0.8).q(0, 0.12, 0, len - 0.6, 0.12, len);
    B.E.set(NEON[(idx + 2) % 6], 1.8, FXM.flow, 0.5, -0.8).q(0, -0.12, 0, len - 0.6, 0.12, len);
  });
  B.E.set(NEON[idx % 6], 1.6, FXM.hue, idx * 0.3, 0.08).box(s.x, 2.77, s.z, 0.12, 0.05, len - 0.5, { b: 0 });
  // end cap facing the camera
  B.at(s.x, 0, s.z + s.hd + 0.06, 0, () => {
    K.m(0x2a1a50, M.gloss); K.panel(0, 1.2, 0, 1.3, 2.4, 0.06, 0.15);
    B.dec(B.art('p' + idx, 160, 220, art.poster(idx)), 0, 1.35, 0.066, 1.0, 1.38, 1, 1.05);
    neonPath(B, [[-0.6, 0.2], [-0.6, 2.3], [0.6, 2.3], [0.6, 0.2]], 0.08, NEON[idx % 6], { r: 0.025 });
    K.m(GOLD, M.metal); K.rod([0, 2.4, 0.03], [0, 2.9, 0.03], 0.04, 0.04, 6);
    B.E.set(NEON[(idx + 2) % 6], 2, FXM.breathe, idx * 0.3, 3); B.E.push(0, 3.15, 0); B.E.extrude(starPts(0.36), -0.05, 0.08, { b: 0 }); B.E.pop();
    B.orb(0, 3.15, 0.1, NEON[(idx + 2) % 6], 1.0, 0.45);
  });
}

// ---------------------------------------------------------------- prize corner
function counter(B, s) {
  framed(B, s, 0, (w, d) => {
    const K = B.K;
    K.m(INK); K.block(0, 0, 0, w - 0.1, 0.12, d - 0.1, 0.2);
    K.m(0xd8286a, M.gloss); K.block(0, 0.1, 0, w, 0.9, d, 0.25);
    K.m(0xfff0f4, M.gloss); K.block(0, 1.0, 0, w + 0.16, 0.1, d + 0.16, 0.3);
    K.m(GOLD, M.metal); K.block(0, 0.94, 0, w + 0.06, 0.07, d + 0.06, 0.27);
    B.E.set(0x40e0ff, 2, FXM.steady).box(0, 0.16, d / 2 + 0.01, w - 0.5, 0.05, 0.03, { b: 0 });
    B.dec(B.art('ctr', 512, 80, art.marquee('PRIZE COUNTER', '#d8286a', '#ff6aa0')), 0, 0.56, d / 2 + 0.008, 3.6, 0.56, 1, 1.2);
    bulbs(B, -w / 2 + 0.35, w / 2 - 0.35, 0.2 + 0.68, d / 2 + 0.03, 0.4, 0xffe0a0, 1, 0.04);
    B.strip(0, 0.03, d / 2 + 0.5, w, 1.4, 0x40c0ff, 0.3);
    // till, bell, coin trays
    K.m(0x6a50c0, M.gloss); K.box(-1.6, 1.22, -0.05, 0.6, 0.24, 0.45, { b: 0.04 }); K.rbox(-1.6, 1.45, -0.15, 0.5, 0.3, 0.06, -0.3);
    B.at(-1.6, 1.45, -0.11, 0, () => B.screen(0, 0, 0, 0.4, 0.22, 2, 0x60ffb0), -0.3);
    K.m(GOLD, M.metal); K.lathe(0.3, 1.1, 0.15, [[0.12, 0], [0.1, 0.03], [0.08, 0.1], [0, 0.13]], 12); K.ball(0.3, 1.25, 0.15, 0.025);
    for (let i = 0; i < 4; i++) coinStack(K, 0.9 + (i % 2) * 0.17, 1.1, -0.05 + (i >> 1) * 0.17, 3 + i * 2);
    gift(K, 2.3, 1.1, 0, 0.36, 0x30b0f0, 0xffffff, 0.3); gift(K, 2.35, 1.46, 0, 0.22, 0xffc030, 0xe8304a, -0.2);
    plush(K, 2, -2.5, 1.1, 0.05, 1.1, 0.3);
    tm(K, 1.6, 1.27, 0.1, 0x60d080);
  });
  B.blob(s.x, s.z, s.hw, s.hd, 0.5, 0.45);
}

function prizes(B, s) {
  framed(B, s, 0, (w, d) => {
    const K = B.K, top = 3.5, bays = 3, bw = w / bays, R = rng(4);
    K.m(0x3a1a6a, M.gloss); K.box(0, top / 2, -d / 2 + 0.06, w, top, 0.12, { b: 0 });
    K.m(0xd8286a, M.gloss); K.box(0, 0.35, 0, w, 0.7, d, { b: 0.04 });
    for (let i = 0; i <= bays; i++) { K.m(GOLD, M.metal); K.box(-w / 2 + i * bw, top / 2, 0, 0.12, top, d, { b: 0.02 }); }
    K.m(0xd8286a, M.gloss); K.box(0, top, 0.05, w + 0.2, 0.24, d + 0.1, { b: 0.05 });
    bulbs(B, -w / 2, w / 2, top, d / 2 + 0.14, 0.32);
    for (let b = 0; b < bays; b++) {
      const cx = -w / 2 + (b + 0.5) * bw, col = [0xff70c0, 0x60c8ff, 0xffc050][b];
      B.E.set(col, 0.55, FXM.steady).q(cx, 2.1, -d / 2 + 0.125, bw - 0.14, 2.7);
      B.wash(cx, 0.7, -d / 2 + 0.14, bw, 2.6, col, 0.4);
      for (let r = 0; r < 3; r++) {
        const y = 0.7 + r * 0.92;
        if (r) { K.m(0xfff0f4, M.gloss); K.box(cx, y - 0.03, 0, bw - 0.1, 0.06, d - 0.1, { b: 0.01 }); B.E.set(col, 1.8).box(cx, y - 0.03, d / 2 - 0.04, bw - 0.2, 0.04, 0.03, { b: 0 }); }
        const kind = (b + r * 2) % 5;
        if (b === 1 && r === 1) { plush(K, 1, cx, y, 0, 1.3); plush(K, 3, cx - 0.75, y, 0.1, 1.2, 0.3); plush(K, 3, cx + 0.75, y, 0.1, 1.2, -0.3); }
        else if (kind === 1 || (b === 2 && r === 0)) for (let i = 0; i < 5; i++) { const x = cx - 0.8 + i * 0.4; K.m(INK); K.box(x, y + 0.04, 0.1, 0.2, 0.08, 0.14, { b: 0 }); tm(K, x, y + 0.26, 0.1, NEON[(i + r) % 6], 0.18); if (!LOW) tm(K, x + 0.1, y + 0.5, -0.2, NEON[(i + 3) % 6], 0.16); }
        else if (kind === 3) for (let i = 0; i < 4; i++) { const x = cx - 0.75 + i * 0.5; gift(K, x, y, 0.05, 0.36, NEON[(i + b) % 6], 0xffffff, R() - 0.5); if (i % 2) gift(K, x, y + 0.36, 0.05, 0.24, NEON[(i + 2) % 6], 0xffe060, R()); }
        else if (kind === 4) for (let i = 0; i < 5; i++) for (let j = 0; j < (LOW ? 1 : 2); j++) ball(K, cx - 0.8 + i * 0.4, y + 0.15, 0.2 - j * 0.35, 0.15, [0xe8483c, 0x3a7ad8, 0x8a50c0, 0xf0b030][(i + j) % 4]);
        else for (let i = 0; i < 3; i++) plush(K, [0, 2, 4, 3][(i + b + r) % 4], cx - 0.68 + i * 0.68, y, 0.08, 1.35, (R() - 0.5) * 0.6);
      }
    }
    neonSign(B, 'prizes', 'PRIZES', 0, 4.25, -d / 2 + 0.3, 4.6, 1.05, 0xffc830, { col2: '#ff4fa0' });
  });
  B.blob(s.x, s.z, s.hw, s.hd, 0.6, 0.4);
}

// ---------------------------------------------------------------- wall dressing
function dressing(B) {
  const K = B.K;
  // grand marquee over the north cabinets
  B.at(0, 0, Z0, 0, () => {
    K.m(0x8a1040, M.gloss); K.panel(0, 3.55, 0, 10.4, 2.1, 0.25, 0.5, { seg: 5 });
    K.m(GOLD, M.metal); K.panel(0, 3.55, 0.2, 10.0, 1.8, 0.1, 0.4, { seg: 5 });
    B.dec(B.art('grand', 1000, 160, art.neon('ROCKET GAME CORNER', '#ff3a6a', { col2: '#ffd040', sub: 'LIGHTS · LUCK · LEGENDS' })), 0, 3.55, 0.31, 9.6, 1.54, 1, 1.7);
    bulbs(B, -4.8, 4.8, 4.52, 0.3, 0.32); bulbs(B, -4.8, 4.8, 2.58, 0.3, 0.32);
    B.glowHalo(0, 3.5, 0.05, 7.5, 2.6, 0xff3a7a, 0.35);
    // crest above the roofline
    K.m(GOLD, M.metal); K.disc(0, 5.3, -0.2, 1.05, 0.3, 32);
    rBadge(K, 0, 5.3, 0.1, 0.9, { bg: 0x2a1030, fg: 0xff3030, rim: GOLD, glow: 1.8, d: 0.1 });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; B.E.set(0xffd890, 2.2, FXM.chase, (i % 4) / 4, 1.2).bulb(Math.cos(a) * 0.98, 5.3 + Math.sin(a) * 0.98, 0.14, 0.06); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) neonPath(B, [[s * 1.3, 5.25 + i * 0.0], [s * (3.6 - i * 0.8), 5.25 + 0.25 + i * 0.3]], 0, NEON[i], { mode: FXM.breathe, ph: i * 0.2 });
  });
  // scoreboard and posters on the side walls
  B.at(X1, 0, 2, -HP, () => {
    K.m(INK, M.gloss); K.panel(0, 3.4, 0, 4.6, 1.6, 0.15, 0.15);
    B.dec(B.art('score', 512, 160, art.scoreboard), 0, 3.4, 0.156, 4.4, 1.38, 1, 1.5);
    bulbs(B, -2.2, 2.2, 4.28, 0.12, 0.35, 0xff6ab0);
    neonSign(B, 'win', 'WIN BIG', -8.4, 3.4, 0, 3.8, 1.1, 0x40e0ff, { col2: '#ff4fa0' });
    for (let i = 0; i < 4; i++) B.dec(B.art('p' + i, 160, 220, art.poster(i)), -10.5 + i * 1.4, 1.95, 0.07, 0.95, 1.3);
  });
  B.at(X0, 0, 3, HP, () => {
    neonSign(B, 'lucky', 'FEELING LUCKY?', 0, 3.4, 0, 6, 1.2, 0x60f070, { col2: '#ffc830' });
    K.m(GOLD, M.metal); K.panel(10.3, 2.6, 0, 2.5, 1.9, 0.08, 0.1);
    B.dec(B.art('price', 384, 288, art.priceList), 10.3, 2.6, 0.086, 2.3, 1.72, 1, 1.3);
    for (let i = 0; i < 3; i++) { B.E.set(NEON[i * 2], 2, FXM.chase, i / 3, 0.8); B.E.push(5.2 + i * 1.4, 3.0 + (i % 2) * 0.6, 0.05); B.E.extrude(starPts(0.45), 0, 0.05, { b: 0 }); B.E.pop(); }
  });
  // neon zigzags flanking
  B.at(-6, 0, Z0, 0, () => { neonPath(B, [[-0.5, 1.6], [0.5, 2.1], [-0.5, 2.6], [0.5, 3.1], [-0.5, 3.6], [0.5, 4.1]], 0.08, 0x40e0ff, { mode: FXM.breathe }); B.glowHalo(0, 2.8, 0.03, 1.2, 2, 0x40c0ff, 0.3); });
  B.at(6, 0, Z0, 0, () => { for (let i = 0; i < 3; i++) neonPath(B, [[-0.45, 2.6 + i * 0.55], [0, 3.0 + i * 0.55], [0.45, 2.6 + i * 0.55]], 0.08, 0xffc830, { mode: FXM.chase, ph: i / 3 }); });
}

// ---------------------------------------------------------------- secret stair
function stairwell(B) {
  const K = B.K, len = Z0 - DEEP, cz = (Z0 + DEEP) / 2, low = stairY(DEEP) - 0.5;
  for (const s of [-1, 1]) {
    const x = s < 0 ? NX0 : NX1;
    B.at(x, 0, cz, -s * HP, () => {
      K.m(C.steelDark, 0, 'plain'); K.box(0, (H + low) / 2, -0.25, len, H - low, 0.5, { b: 0 });
      K.m(INK); K.box(0, H + 0.06, -0.25, len, 0.14, 0.62, { b: 0.03 });
      for (let i = 0; i < 6; i++) { K.m(C.steel); K.box(-len / 2 + 0.95 + i * 1.45, 2.6, 0.03, 1.25, 3.6, 0.06, { b: 0.02 }); K.m(C.dark); K.box(-len / 2 + 0.22 + i * 1.45, 1, 0.08, 0.14, 8, 0.16, { b: 0.02 }); }
      K.m(C.red, M.gloss); K.box(0, 3.9, 0.08, len, 0.25, 0.06, { b: 0 });
      pipe(K, [[-len / 2 + 0.5, 4.4, 0.25], [len / 2 - 0.5, 4.4, 0.25]], 0.1, 0xb87a50);
    });
  }
  B.at(NCX, 0, DEEP, 0, () => {
    K.m(C.steelDark); K.box(0, (H + low) / 2, -0.25, NW + 1, H - low, 0.5, { b: 0 });
    K.m(INK); K.box(0, H + 0.06, -0.25, NW + 1.1, 0.14, 0.62, { b: 0.03 });
    const y = stairY(DEEP);
    K.m(0x0c0c14); K.box(0, y + 1.6, 0.02, SW * 2, 3.2, 0.04, { b: 0 });
    K.m(C.dark, M.metal); for (const s of [-1, 1]) K.box(s * (SW + 0.2), y + 1.7, 0.15, 0.4, 3.4, 0.3); K.box(0, y + 3.5, 0.15, SW * 2 + 0.8, 0.4, 0.3);
    hazard(K, 0, y + 3.5, 0.305, SW * 2 + 0.6, 0.26);
    rBadge(K, 0, 2.4, 0, 1.5, { glow: 1.8, d: 0.14 });
    B.glowHalo(0, 2.4, 0.03, 3.4, 3.4, 0xff3020, 0.45, 1.5);
    B.glowHalo(0, y + 1.2, 0.06, 2.2, 2, 0xff4020, 0.35);
  });
  // steps
  const n = Math.floor((STEP_Z - DEEP) / 0.6);
  for (let i = 0; i < n; i++) {
    const z = STEP_Z - (i + 0.5) * 0.6, y = stairY(z + 0.3) - 0.15, k = 1 - (i / n) * 0.65;
    K.m(mul(i % 2 ? 0xb4b6c8 : 0x9a9cb0, k), M.soft); K.box(NCX, y - 0.3, z, SW * 2, 0.6, 0.6, { b: 0.02, skip: 'y' });
    K.m(mul(0x3a3c50, k), M.soft); flat(K, NCX, y + 0.004, z - 0.2, SW * 2, 0.2);
    K.m(mul(C.hazard, k), M.soft); flat(K, NCX, y + 0.006, z + 0.22, SW * 2 - 0.1, 0.12);
    for (const s of [-1, 1]) B.E.set(0xff4030, 2, FXM.chase, i / 6, 0.8).box(NCX + s * (SW - 0.03), y + 0.35, z, 0.05, 0.08, 0.3, { b: 0 });
  }
  for (const s of [-1, 1]) {
    const x = NCX + s * SW;
    K.m(C.dark); K.box(x + s * 0.05, low / 2, (STEP_Z + DEEP) / 2, 0.1, -low, STEP_Z - DEEP, { b: 0 });
    K.m(C.steelLight, M.metal); K.rod([x + s * 0.1, 1, STEP_Z], [x + s * 0.1, 1, DEEP], 0.04, 0.04, 6);
    for (let z = STEP_Z; z > DEEP; z -= 1.7) K.rod([x + s * 0.1, 0, z], [x + s * 0.1, 1, z], 0.035, 0.035, 6);
    K.m(C.steelDark); flat(K, NCX + s * (SW + (NW / 2 - SW) / 2), 0.01, (STEP_Z + DEEP) / 2, NW / 2 - SW, STEP_Z - DEEP);
    hazardFlat(K, x + s * 0.3, 0.015, (STEP_Z + DEEP) / 2, STEP_Z - DEEP, 0.3, HP);
  }
  K.m(C.steelDark); flat(K, NCX, 0.01, (WALL_Z + STEP_Z) / 2, NW, WALL_Z - STEP_Z);
  hazardFlat(K, NCX, 0.016, STEP_Z + 0.2, SW * 2, 0.36);
}

function posterWall(room) {
  const { A, B } = room, hw = NW / 2, h = H - 0.05;
  const big = B.art('big', 384, 512, art.bigPoster);
  const halves = [-1, 1].map((s) => room.piece((b, K) => {
    const cx = (s * hw) / 2;
    K.m(WALL, 0, 'plaster'); K.box(cx, h / 2, -0.15, hw, h, 0.3, { b: 0.01, ao: 0.3 });
    K.m(WALL2, M.gloss); K.box(cx, 0.6, 0.02, hw, 1.2, 0.04, { b: 0 });
    K.m(GOLD, M.metal); K.box(cx + s * 0.7, 1.22, 0.04, hw - 1.4, 0.07, 0.06, { b: 0 });
    K.m(INK); K.box(cx, h + 0.08, -0.15, hw, 0.14, 0.4, { b: 0.02 });
    // each half carries its side of the big poster
    const pw = 2.7, ph = 3.6, u = (big[0] + big[2]) / 2;
    K.m(GOLD, M.metal); K.box(s * (pw / 4 + 0.05), 2.35, 0.05, pw / 2 + 0.1, ph + 0.2, 0.08, { b: 0 });
    b.dec(s < 0 ? [big[0], big[1], u, big[3]] : [u, big[1], big[2], big[3]], (s * pw) / 4, 2.35, 0.096, pw / 2, ph);
    for (let i = 0; i < 2; i++) {
      const k = (i * 2 + (s > 0 ? 1 : 3)) % 5;
      b.at(s * 2.2, 1.5 + i * 1.75, 0.09, 0, () => b.dec(b.art('p' + k, 160, 220, art.poster(k)), 0, 0, 0, 1.05, 1.45), 0, (i ? 0.06 : -0.05) * s);
    }
    bulbs(b, s < 0 ? -hw + 0.3 : 0.15, s < 0 ? -0.15 : hw - 0.3, 4.55, 0.05, 0.4, [0xff5aa8, 0xffd040], 0.8, 0.05);
    if (s > 0) {
      // peeling corner with a switch glinting behind it
      K.m(0x15101e); K.face([[pw / 2, 0.55, 0.1], [pw / 2, 1.25, 0.1], [pw / 2 - 0.7, 0.55, 0.1]], [0, 0, 1]);
      b.E.set(0xff3020, 2.4, FXM.breathe, 0, 3).bulb(pw / 2 - 0.17, 0.72, 0.12, 0.06);
      K.m(0xf4e8d8); K.face([[pw / 2, 1.25, 0.11], [pw / 2 - 0.7, 0.55, 0.11], [pw / 2 - 0.62, 1.17, 0.3]], [0.3, -0.3, 1]);
      }
  }));
  const roof = room.piece((b, K) => {
    const l = WALL_Z - DEEP;
    K.m(0x2a1c48, 0, 'stone'); K.box(0, H + 0.02, -l / 2 - 0.2, NW + 0.7, 0.3, l + 0.6, { b: 0.05 });
    K.m(0x3a2a60); for (let i = 1; i < 7; i++) K.box(0, H + 0.19, -i * 1.3, NW - 0.4, 0.06, 0.5, { b: 0.02 });
  }, { cast: false });
  const col = { x: NCX, z: WALL_Z - 0.15, hw, hd: 0.15, ry: 0, c: 1, s: 0, tall: 0 };
  A.addCol(col);
  const key = A.navKey; A.navKey = () => (col.off ? 1 : 0) + (key ? key() * 2 : 0);
  const glowW = room.add(wave(0xff4020, true), NCX, 0.05, WALL_Z + 0.6); glowW.scale.set(4, 1, 3);
  const col2 = room.add(beam(1.6, 2.2, 5, 0xff5030), NCX, -1, STEP_Z - 1.5);
  const motes = room.add(particles({ n: 30, box: [1.6, 5, 2.5], size: 0.07, col: 0xff6040, k: 1.6, speed: 0.25, drift: 0.3, seed: 5 }), NCX, -1.5, STEP_Z - 2);
  let shake = 0;
  const apply = (k) => {
    const slide = ease.io(clamp((k - 0.15) / 0.85, 0, 1));
    shake = k > 0 && k < 0.25 ? Math.sin(k * 160) * 0.04 : 0;
    halves.forEach((g, i) => { g.position.set(NCX + (i ? 1 : -1) * slide * (hw + 0.1) + shake, 0, WALL_Z - (k > 0 ? 0.05 : 0)); g.visible = k < 1; });
    const lid = 1 - ease.io(clamp((k - 0.15) / 0.6, 0, 1));
    roof.scale.z = Math.max(0.01, lid); roof.position.set(NCX, 0, DEEP + (WALL_Z - DEEP) * lid); roof.visible = lid > 0.02;
    col.off = k > 0.6;
    motes.visible = k > 0.4;
    const f = k > 0 && k < 1 ? Math.sin(k * PI) : 0;
    setA(glowW, k > 0 ? 0.2 * slide + f * 0.6 : 0); setA(col2, f * 0.7);
    setLight(room.u, 5, NCX, 2.5, -13, 9, 0xff5040, 0.6 * slide + f);
  };
  const L = latch(room, opened, 1.8, apply, () => {
    const fx = A.fx; if (!fx) return;
    for (let i = -2; i <= 2; i++) fx.dust(new THREE.Vector3(NCX + i, 0, WALL_Z + 0.3), 6, 0x8a7a90, 0.8, 0.8);
    fx.burst(new THREE.Vector3(NCX, 2.3, WALL_Z + 0.2), 0xff6040, 40, 5);
  });
  room.on('poster', () => L.fire());
  // keep the player off the ledges beside the stair and let them step down into it
  for (const s of [-1, 1]) A.rect(NCX + s * (SW + NW / 2) / 2, (STEP_Z + DEEP) / 2 - 0.2, (NW / 2 - SW) / 2, (STEP_Z - DEEP) / 2);
  A.ground = (x, z) => (Math.abs(x - NCX) < SW && z < STEP_Z ? Math.max(-1.2, stairY(z)) : 0);
}

// ---------------------------------------------------------------- events and pickups
function heroFx(room, hero) {
  if (!hero) return;
  const { B, K, A } = room, { x, z, ry, w } = hero;
  B.at(x, 0, z, ry, () => {
    B.at(0, 0, -0.6, -ry, () => {
      K.m(GOLD, M.metal); K.rod([0, 2.35, 0], [0, 3.1, 0], 0.05, 0.05, 6);
      K.m(0xc8205a, M.gloss); K.box(0, 3.4, 0, 1.7, 0.7, 0.14, { b: 0.05 });
      B.dec(B.art('play', 256, 96, art.neon('PLAY!', '#ffd040', { col2: '#ff4fa0' })), 0, 3.4, 0.076, 1.56, 0.58, 1, 1.8);
      B.orb(0, 3.4, 0.1, 0xffb040, 1.5, 0.35);
    });
    K.m(GOLD, M.metal); flatRing(K, 0, 0.012, 0.75, 0.5, 0.62, 28);
    B.X.set(0xffc040, 0.8, ADD.ring, 0, 0.6).flat(0, 0.03, 0.75, 1.5, 1.5);
  });
  const flash = room.piece((b) => {
    b.at(0, 1.53, -0.36, 0, () => b.E.set(0xffe080, 2.2, FXM.blink, 0, 7).q(0, 0, 0, w * 0.75, 0.75), -0.35);
    b.orb(0, 1.7, 0.3, 0xffc040, 2.0, 0.8, 20);
    b.glowPool(0, 0.8, 2.4, 2.4, 0xffb030, 0.7, 0.04);
    b.at(0, 0, -0.6, -ry, () => { for (let i = 0; i < 12; i++) b.E.set(NEON[i % 6], 2.5, FXM.hue, i / 12, 2).bulb(-0.85 + (i % 6) * 0.34, i < 6 ? 3.8 : 3.0, 0.1, 0.08); });
  }, { cast: false });
  flash.position.set(x, 0, z); flash.rotation.y = ry; flash.visible = false;
  const ring = room.add(wave(0xffc040), x + Math.sin(ry) * 0.6, 0.06, z + Math.cos(ry) * 0.6); setA(ring, 0);
  const coins = room.piece((b, k) => { k.m(0xffc23a, M.metal); for (let i = 0; i < 14; i++) { k.push(Math.cos(i * 2.4) * 0.5, (i % 5) * 0.12, Math.sin(i * 2.4) * 0.4, i, i * 0.7); k.cyl(0, 0, 0, 0.09, 0.09, 0.03, 10, { b: 0, bottom: true }); k.pop(); } }, { cast: false });
  coins.visible = false;
  const p = new THREE.Vector3(x + Math.sin(ry) * 0.3, 1.6, z + Math.cos(ry) * 0.3);
  const go = room.flourish(1.6, (k, on) => {
    flash.visible = coins.visible = on;
    setA(ring, on ? (1 - k) * 1.0 : 0); ring.scale.setScalar(0.5 + k * 3);
    coins.position.set(p.x + Math.sin(ry) * k * 0.6, 0.4 + Math.sin(k * PI) * 1.6, p.z + Math.cos(ry) * k * 0.6); coins.rotation.y = k * 8; coins.scale.setScalar(0.6 + k);
    setLight(room.u, 4, p.x, 2.2, p.z, 7, 0xffb040, on ? (1 - k) * (1.2 + Math.sin(k * 50)) : 0);
  });
  room.on('spin', () => { A.fx?.burst(p, 0xffc040, 40, 5, { pool: 'star', g: 4, l: 1.4 }); A.fx?.burst(p, 0xff60b0, 24, 4); return go(); });
}

function coinPiles(room) {
  AT.coins.forEach(([x, z], i) => {
    const g = room.piece((b, K) => {
      const R = rng(20 + i);
      K.m(0xffc23a, M.metal); K.lathe(0, 0, 0, [[0.34, 0, 0.8], [0.24, 0.08], [0.1, 0.16], [0, 0.18]], 12);
      for (let j = 0; j < 12; j++) { const a = R() * TAU, d = 0.1 + R() * 0.38; K.push(Math.cos(a) * d, Math.max(0.01, 0.17 - d * 0.5), Math.sin(a) * d, a, (R() - 0.5) * 0.7 * (d < 0.3 ? 1 : 0.1)); K.m(j % 3 ? 0xffcc40 : 0xffe080, M.metal); K.cyl(0, 0, 0, 0.085, 0.085, 0.03, 10, { b: 0.008 }); K.pop(); }
      coinStack(K, 0.3, 0, -0.25, 5, 0.085); coinStack(K, -0.32, 0, -0.15, 3, 0.085);
      b.glowPool(0, 0, 0.9, 0.9, 0xffb030, 0.6, 0.03, 3);
      for (let j = 0; j < 4; j++) b.glint(Math.cos(j * 1.7) * 0.25, 0.25 + (j % 2) * 0.2, Math.sin(j * 1.7) * 0.25, 0xfff0b0, 0.42, 2.5, j / 4 + i * 0.13, 0.7);
      b.glint(0, 0.75, 0, 0xffe080, 0.5, 2.2, 0.3 + i * 0.3, 0.45);
    }, { cast: false });
    g.position.set(x, 0, z);
    showWhen(room.ctx, g, () => !has(F.coin + 'g' + i));
  });
}

function build(ctx) {
  const { D } = ctx;
  const room = createRoom(ctx, {
    seed: 41, atlas: [2048, 2048],
    light: { background: 0x140c24, sunDir: [0.3, 1, 0.55], sunColor: 0xffe4f0, sunPower: 1.5, ambSky: [0.62, 0.52, 0.82], ambGround: [0.42, 0.3, 0.5], charFill: [0.3, 0.26, 0.34], bloom: 1.35, vignette: 0.12, grade: 0.8 },
    lights: [[0, 3.5, -7, 10, 0xff4a8a, 0.6], [-10.5, 3, -6.5, 8, 0xffc070, 0.6], [10.5, 3, 2, 9, 0x40b0ff, 0.5], [-9, 3, 3, 9, 0xa060ff, 0.55]],
  });
  const { B, K, A } = room;
  floor(room); shell(B); stairwell(B); dressing(B);
  const T = arcadeArt(B), out = {};
  let i = 0;
  for (const s of D.solids) {
    if (s.kind === 'cabinets') cabinets(B, s, T, i++, out);
    else if (s.kind === 'counter') counter(B, s);
    else if (s.kind === 'prizes') prizes(B, s);
    else if (s.kind === 'plant') { planter(K, s.x, s.z, 1.25, GOLD, 0); B.blob(s.x, s.z, 0.3, 0.3, 0.4, 0.4); }
    else { K.m(0x8a40e0, M.gloss); if (s.r) K.cyl(s.x, 0, s.z, s.r, s.r, 1.2, 16); else K.box(s.x, 0.6, s.z, s.hw * 2, 1.2, s.hd * 2); }
  }
  heroFx(room, out.hero);
  posterWall(room);
  coinPiles(room);

  // grand prize turning over the counter
  const big = room.add(mesh(ballGeo(0x9a50d0, 0.14, true), room.mat, false), -10.9, 1.75, -5.25); big.scale.setScalar(2.2);
  room.up((dt, t) => { big.rotation.y = t * 0.9; big.position.y = 1.75 + Math.sin(t * 1.5) * 0.08; });
  B.glowPool(-10.9, -5.25, 0.6, 0.5, 0xc080ff, 0.8, 1.12);
  room.add(particles({ n: 50, box: [13, 4.5, 9], size: 0.06, col: 0xff90d0, k: 1.3, speed: 0.04, drift: 0.6, alpha: 0.6, seed: 3 }), 0, 0.3, 0.5);

  const [px, , ] = AT.prize, pz = -5.2;
  const sp = room.add(particles({ n: 60, box: [3, 3.5, 1.2], size: 0.16, col: 0xffd860, k: 2, speed: 0.7, shape: 1, drift: 0.3, alpha: 0, seed: 8 }), px, 0.8, pz);
  const conf = room.add(particles({ n: 60, box: [3, 3.5, 1.2], size: 0.07, col: 0xff60b0, k: 1.4, speed: 0.9, drift: 0.5, alpha: 0, solid: true, seed: 9 }), px, 0.8, pz);
  const ring = room.add(wave(0xff70c0), px, 0.06, pz + 1.2);
  const show = (a, k = 0) => { setA(sp, a); setA(conf, a); setA(ring, a * 1.2); ring.scale.setScalar(1 + k * 5); big.scale.setScalar(2.2 + a * 1.2); };
  show(0);
  const win = room.flourish(2.2, (k, on) => show(on ? smooth(0, 0.1, k) * (1 - smooth(0.6, 1, k)) : 0, k));
  room.on('prize', () => { A.fx?.burst(new THREE.Vector3(px, 1.8, pz), 0xffd040, 50, 6, { pool: 'star', g: 3, l: 1.6 }); return win(); });
  room.finish();
}

export default { shell: false, doors: false, build };
