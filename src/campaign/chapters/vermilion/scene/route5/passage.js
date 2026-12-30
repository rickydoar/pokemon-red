import * as c from '../../../../../hd/world/civic/common.js';
import { lantern } from '../../../../../hd/town/parts.js';
import { barrel, crate, bench } from '../../../../../hd/town/props.js';
import { stall, produceStack } from '../../../../../hd/world/regions/viridian/props.js';
import { sacks } from '../../../../../hd/world/trails/pallet/props.js';
import { createShafts } from '../../../../../hd/world/env/shafts.js';
import { AT } from '../../layout/route5.js';
import { PASS, WEST, S_N, S_S, S_MID, HUB, HUB_HALF, W_0, W_1, W_HALF, FLOOR, sample, cut, westFloor, smooth, lerp, clamp } from '../../look/route5-plan.js';
import { DAY } from '../../look/route5.js';
import { Kit, FX, CFX, HP, TAU, qn, GOLD, mix, blk, archWall, archBand, archFlat, finial, goldHip, sunMark, SUN_PTS, curve, archPts } from './kit.js';
import { TILE, litMesh, halos } from './passage-mat.js';
import { masonry } from './city.js';

// The Underground Path: a sunken, vaulted way around Saffron's west wall.

// height where the vault leaves the walls; the junction hall stands taller
const springOf = (p) => 6.4 + 1.8 * smooth(HUB_HALF + 4, HUB_HALF, Math.abs(p.s - S_MID));
const riseOf = (half) => 3.0 + (half - 6.5) * 0.35;
const STONE = 0xc9a882, STONE2 = 0xdcc3a0, DARK = 0x8f7460, BRICK = 0xb07a5c, TEAL = 0x4a8088, IRON = 0x3a3236;

const H0 = S_MID - HUB_HALF, H1 = S_MID + HUB_HALF;
// Stretches of roof. 'vault' is closed, 'arcade' keeps only ribs and purlins.
const RUNS = [[S_N, 46, 'vault'], [46, H0 - 4, 'arcade'], [H0 - 4, H1 + 4, 'hall'], [H1 + 4, 122, 'vault'], [122, S_S, 'vault']];
const runAt = (s) => RUNS.find((r) => s >= r[0] && s <= r[1]);

const at = (s) => sample(PASS, s);
/** World point at arc length s, offset o (left +) and height y above the floor. */
const P3 = (p, o, y) => [p.x + p.nx * o, p.y + y, p.z + p.nz * o];
const halfOf = (p, sg) => (sg > 0 ? p.l : p.r);
/** Point on the vault for u in -1 (outer) .. 1 (inner). */
function vault(p, u, e = 0) {
  const mid = (p.l - p.r) / 2, half = (p.l + p.r) / 2, a = Math.acos(clamp(u, -1, 1)), rise = riseOf(half);
  return P3(p, mid + Math.cos(a) * (half + e), springOf(p) + Math.sin(a) * (rise + e));
}
const vaultA = (p, a, e = 0) => { const mid = (p.l - p.r) / 2, half = (p.l + p.r) / 2; return P3(p, mid + Math.cos(a) * (half + e), springOf(p) + Math.sin(a) * (riseOf(half) + e)); };

function surf(K, col, layer, fx = 0) { K.mat(col, layer < 16 ? layer : 0, fx); if (layer >= 16) { K.layer = layer; K.us = 1; K.uo = K.vo = 0; } return K; }

/** Strip between stations. f(p, j) -> [x,y,z,u,v,k]; nrm(p, j) -> normal. */
function strip(K, st, nj, f, nrm) {
  let prev;
  for (let i = 0; i < st.length; i++) {
    const row = [];
    for (let j = 0; j <= nj; j++) { const q = f(st[i], j, i), n = nrm(st[i], j); row.push(K.v(q[0], q[1], q[2], n[0], n[1], n[2], q[3], q[4], q[5] ?? 1)); }
    if (prev) for (let j = 0; j < nj; j++) K.quad(prev[j], prev[j + 1], row[j + 1], row[j]);
    prev = row;
  }
}
const stations = (a, b, step = 1.5) => { const n = Math.max(1, Math.ceil((b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => at(a + ((b - a) * i) / n)); };

/** Frame on a wall: local +Z faces into the passage, origin on the floor at the wall face. */
function onWall(K, s, sg, fn, inset = 0) {
  const p = at(s), o = sg * (halfOf(p, sg) - inset), [x, y, z] = P3(p, o, 0);
  K.push(x, y, z, Math.atan2(-p.nx * sg, -p.nz * sg)); fn(p); K.pop();
}

function sconce(K, x, y, lamps, glow, power = 1.5) {
  K.mat(IRON, 'plain', FX.gloss);
  K.box(x, y, 0.05, 0.3, 0.7, 0.1, { b: 0.02 });
  K.tube(curve([[x, y - 0.1, 0.05], [x, y + 0.5, 0.3], [x, y + 0.6, 0.75], [x, y + 0.4, 0.85]], 6), 0.04, 5);
  lantern(K, x, y - 0.05, 0.85, 2.0, IRON);
  const w = K.world(x, y - 0.1, 1.1);
  lamps.push([w.x, w.y, w.z, power * 1.5, 10]); glow.push([w.x, w.y, w.z, 2.0]);
}

function chandelier(K, x, y, z, top, lamps, glow, r = 1.3) {
  K.mat(IRON, 'plain', FX.gloss);
  K.rod([x, y, z], [x, top, z], 0.04, 0.04, 4);
  c.hring(K, x, y, z, r, 0.06, 16, 4);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; K.rod([x, y + 1.2, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], 0.025, 0.025, 3); }
  K.mat(0xffb45a, 'plain', FX.glow);
  const n = Math.round(r * 5);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; K.ball(x + Math.cos(a) * r, y + 0.22, z + Math.sin(a) * r, 0.13, 0.18, 0.13, 6, 4); }
  const w = K.world(x, y, z);
  lamps.push([w.x, w.y - 0.5, w.z, 2.0, 13]); glow.push([w.x, w.y, w.z, 3]);
}

// ---------------- shell ----------------
function floor(K, a, b) {
  surf(K, 0xffffff, TILE.floor);
  const st = stations(a, b, 1.5);
  strip(K, st, 8, (p, j) => { const u = j / 8, o = lerp(-p.r - 0.3, p.l + 0.3, u); return [...P3(p, o, 0.06), p.s, o, 0.8 + 0.2 * Math.sin(u * Math.PI)]; }, () => [0, 1, 0]);
}

/** Rounded end of the paving. */
function apron(K, s, dir) {
  const p = at(s), mid = (p.l - p.r) / 2, half = (p.l + p.r) / 2;
  surf(K, 0xffffff, TILE.floor);
  const pt = (a, k) => { const o = mid + Math.cos(a) * half * k, f = Math.sin(a) * 3.5 * k * dir; return K.v(p.x + p.nx * o + p.tx * f, p.y + 0.06, p.z + p.nz * o + p.tz * f, 0, 1, 0, s + f, o, 0.95); };
  const c0 = pt(0, 0); let prev = pt(0, 1);
  for (let i = 1; i <= 16; i++) { const v = pt((i / 16) * Math.PI, 1); K.otri(c0, prev, v); prev = v; }
}

function sideWall(K, a, b, sg) {
  const st = stations(a, b, 1.5), nrm = (p) => [-p.nx * sg, 0, -p.nz * sg], Y = (v, p) => (typeof v === 'function' ? v(p) : v);
  const band = (y0, y1, out, col, layer, k0 = 1, k1 = 1, rows = 1) => {
    surf(K, col, layer);
    strip(K, st, rows, (p, j) => { const t = j / rows, y = lerp(y0, Y(y1, p), t); return [...P3(p, sg * (halfOf(p, sg) - out), y), p.s, y, lerp(k0, k1, t)]; }, nrm);
  };
  const ledge = (y, out, col, h = 0.25) => {
    K.mat(col, 'stone');
    const f = out + 0.1, q = (p, o, dy, k) => [...P3(p, sg * (halfOf(p, sg) - o), Y(y, p) + dy), p.s, o + dy, k];
    strip(K, st, 1, (p, j) => q(p, f, j ? h / 2 : -h / 2, 0.95), nrm);
    strip(K, st, 1, (p, j) => q(p, j ? f : -0.1, h / 2, 1.05), () => [0, 1, 0]);
    strip(K, st, 1, (p, j) => q(p, j ? f : -0.1, -h / 2, 0.7), () => [0, -1, 0]);
  };
  band(-0.5, 0.7, 0.18, DARK, TILE.flag, 0.7, 1);
  ledge(0.75, 0.3, STONE2, 0.16);
  band(0.8, 2.6, 0, TEAL, TILE.wall, 0.85, 1.05, 2);
  band(2.6, 3.0, 0, 0xd8a040, TILE.wall);
  ledge(3.08, 0.22, STONE2, 0.18);
  band(3.1, springOf, 0, BRICK, TILE.brick, 1, 0.9, 3);
  ledge((p) => springOf(p) - 0.1, 0.45, STONE2, 0.4); ledge((p) => springOf(p) - 0.4, 0.25, STONE, 0.2);
}

function pier(K, s, sg) {
  onWall(K, s, sg, (p) => {
    const h = springOf(p);
    K.mat(STONE2, 'stone');
    K.box(0, h / 2 - 0.2, 0.2, 1.1, h + 0.4, 0.6, { b: 0.05, ao: 0.3, skip: 'z' });
    K.mat(DARK, 'stone'); K.box(0, 0.45, 0.28, 1.4, 1.3, 0.75, { b: 0.05, ao: 0.3, skip: 'z' });
    K.mat(STONE2, 'stone'); K.box(0, h - 0.55, 0.3, 1.45, 0.45, 0.8, { b: 0.05, skip: 'z' }); K.box(0, h - 0.9, 0.25, 1.25, 0.25, 0.7, { b: 0.04, skip: 'z' });
    K.mat(GOLD.trim, 'plain', FX.gloss); blk(K, 0, h - 1.15, 0.22, 1.16, 0.12, 0.66, { skip: 'z' });
  });
}

/** Box-section band following the vault between two angles. */
function band(K, s, a0, a1, w, e0, e1, n = 16) {
  const p = at(s), A = at(s - w / 2), B = at(s + w / 2);
  const angs = Array.from({ length: n + 1 }, (_, i) => lerp(a0, a1, i / n));
  const rad = (an, k) => [p.nx * Math.cos(an) * k, Math.sin(an) * k, p.nz * Math.cos(an) * k];
  strip(K, angs, 1, (an, j) => [...vaultA(j ? B : A, an, e0), an * 6, j * w, 0.85], (an) => rad(an, -1));
  strip(K, angs, 1, (an, j) => [...vaultA(j ? B : A, an, e1), an * 6, j * w, 1], (an) => rad(an, 1));
  for (const [q, d] of [[A, -1], [B, 1]]) strip(K, angs, 1, (an, j) => [...vaultA(q, an, j ? e1 : e0), an * 6, j * 0.5, 0.95], () => [p.tx * d, 0, p.tz * d]);
}
/** Box-section beam running along the vault at one angle. */
function purlin(K, a, b, an, w, e0, e1) {
  const st = stations(a, b, 1.5), da = w / 14;
  const rad = (p, k) => [p.nx * Math.cos(an) * k, Math.sin(an) * k, p.nz * Math.cos(an) * k];
  strip(K, st, 1, (p, j) => [...vaultA(p, an + (j ? da : -da), e0), p.s, j * w, 0.85], (p) => rad(p, -1));
  strip(K, st, 1, (p, j) => [...vaultA(p, an + (j ? da : -da), e1), p.s, j * w, 1], (p) => rad(p, 1));
  for (const d of [-1, 1]) strip(K, st, 1, (p, j) => [...vaultA(p, an + d * da, j ? e1 : e0), p.s, j * 0.5, 0.95], (p) => [-p.nx * Math.sin(an) * d, Math.cos(an) * d, -p.nz * Math.sin(an) * d]);
}
function rib(K, s, w = 0.9, t = 0.45, col = STONE2, out = 0.05) {
  const p = at(s);
  K.mat(col, 'stone'); band(K, s, 0, Math.PI, w, -t, out);
  const k = vaultA(p, HP, -t);
  K.mat(GOLD.trim, 'plain', FX.gloss); K.push(k[0], k[1], k[2], Math.atan2(p.tx, p.tz)); K.box(0, 0.1, 0, 0.8, 0.5, w + 0.2, { b: 0.06 }); K.pop();
}

function vaultShell(K, a, b, a0 = 0, a1 = Math.PI) {
  const st = stations(a, b, 1.5), n = Math.max(3, Math.round(((a1 - a0) / Math.PI) * 14));
  surf(K, mix(BRICK, STONE, 0.35), TILE.brick);
  strip(K, st, n, (p, j) => { const an = lerp(a0, a1, j / n); return [...vaultA(p, an), p.s, an * 6, 0.95 - 0.15 * Math.sin(an)]; },
    (p, j) => { const an = lerp(a0, a1, j / n), q = -Math.cos(an); return [p.nx * q, -Math.sin(an) - 0.2, p.nz * q]; });
}

/** Outside of the vault: a grassy mound over the stone. */
function vaultSkin(K, a, b, a0 = 0, a1 = Math.PI, grass = true) {
  const st = stations(a, b, 2), n = Math.max(3, Math.round(((a1 - a0) / Math.PI) * 12));
  const nrm = (p, j) => { const an = lerp(a0, a1, j / n), q = Math.cos(an); return [p.nx * q, Math.sin(an) + 0.1, p.nz * q]; };
  if (grass) { K.mat(0x6f9a44, 'leaf'); K.us *= 0.5; } else masonry(K, GOLD.stone, 0.5);
  strip(K, st, n, (p, j) => { const an = lerp(a0, a1, j / n); return [...vaultA(p, an, 0.8), p.s * 0.5, an * 4, 0.8 + 0.25 * Math.sin(an)]; }, nrm);
}
function outerWall(K, a, b, sg) {
  const st = stations(a, b, 2);
  masonry(K, GOLD.stone2, 0.5);
  strip(K, st, 1, (p, j) => [...P3(p, sg * (halfOf(p, sg) + 0.8), j ? springOf(p) + 0.1 : -1), p.s * 0.5, j * 3.5, j ? 1 : 0.75], (p) => [p.nx * sg, 0, p.nz * sg]);
  K.mat(GOLD.stone3, 'stone');
  K.sweep(st.map((p) => P3(p, sg * (halfOf(p, sg) + 0.8), springOf(p))), [[-0.35, -0.3], [0.35, -0.3], [0.35, 0.3], [-0.35, 0.3]], { cap: false });
}
/** Closes the thickness of the shell at the end of a run. */
function shellEnd(K, s, dir) {
  const p = at(s); K.mat(GOLD.stone3, 'stone');
  strip(K, [0, 1], 14, (_, j, i) => [...vaultA(p, (j / 14) * Math.PI, i ? 0.85 : -0.1), j, i], () => [p.tx * dir, 0, p.tz * dir]);
}

// ---------------- decoration ----------------
function niche(K, s, sg, kind) {
  onWall(K, s, sg, () => {
    if (kind === 0) {
      // blind arch with a painted panel
      K.push(0, 0, 0.25);
      K.mat(0x5a4034, 'plaster'); K.extrude(archPts(3.2, 4.4, 1.6, 10).map(([u, v]) => [u, v + 0.8]), -0.8, 0, { b: 0, back: false });
      K.mat(STONE2, 'stone'); archBand(K, 1.6, 3.6, 1.6, 0.35, -0.8, 0.2, 10, { back: false });
      for (const q of [-1, 1]) K.box(q * 1.78, 2.2, -0.3, 0.35, 2.8, 1.0, { b: 0.03, skip: 'z' });
      K.mat(0x34507e); archFlat(K, 0, 1.3, 2.5, 3.5, 0.03, 1.25, 10);
      sunMark(K, 0, 3.85, 0.04, 0.7, GOLD.trim, 0.06);
      // a little skyline
      [[-1.05, 0.6], [-0.62, 0.95], [-0.2, 1.25], [0.22, 0.8], [0.64, 1.0]].forEach(([u, h], i) => {
        K.mat(i % 2 ? 0xe8d4ae : 0xd8bc90); K.face([[u, 1.3, 0.06], [u + 0.4, 1.3, 0.06], [u + 0.4, 1.3 + h, 0.06], [u, 1.3 + h, 0.06]], [0, 0, 1]);
        K.mat(GOLD.roof); K.face([[u - 0.05, 1.3 + h, 0.07], [u + 0.45, 1.3 + h, 0.07], [u + 0.2, 1.65 + h, 0.07]], [0, 0, 1]);
      });
      K.pop();
    } else if (kind === 1) {
      // pipes
      for (const [y, r, col] of [[4.3, 0.16, 0xb87333], [4.8, 0.1, 0x6a8a80]]) {
        K.mat(col, 'plain', FX.gloss); K.rod([-2.6, y, 0.3], [2.6, y, 0.3], r, r, 8);
        for (const q of [-2.6, 2.6]) { K.ball(q, y, 0.3, r * 1.25, r * 1.25, r * 1.25, 8, 5); K.rod([q, y, 0.3], [q, y, -0.6], r, r, 8); }
      }
      K.mat(IRON, 'plain', FX.gloss); for (const x of [-1.6, 0, 1.8]) K.box(x, 4.55, 0, 0.12, 0.9, 0.8, { b: 0 });
      K.mat(0xb87333, 'plain', FX.gloss); K.rod([1, 0.8, 0.3], [1, 4.3, 0.3], 0.12, 0.12, 8);
      K.mat(0xc8402e, 'plain', FX.gloss); K.torus(1, 2.0, 0.55, 0.28, 0.04, 12, 4); K.box(1, 2.0, 0.55, 0.56, 0.05, 0.05, { b: 0 }); K.box(1, 2.0, 0.55, 0.05, 0.56, 0.05, { b: 0 });
    } else if (kind === 2) {
      // framed travel posters
      const sets = [[0x8ac8e8, 0x5aa05a, 0xf6c445], [0xf6b880, 0x3a78c0, 0xfff0c0], [0xa8d8b0, 0x3f7a58, 0xe8604a]];
      for (let i = 0; i < 2; i++) {
        const x = i ? 1.15 : -1.15, [sky, land, sun] = sets[(Math.floor(s) + i) % 3], y = 3.45;
        K.mat(0x6a4430, 'wood'); K.box(x, y + 0.9, -0.05, 1.8, 2.1, 0.5, { b: 0.03 });
        const quad = (x0, y0, x1, y1, z, col) => { K.mat(col); K.face([[x + x0, y + y0, z], [x + x1, y + y0, z], [x + x1, y + y1, z], [x + x0, y + y1, z]], [0, 0, 1]); };
        quad(-0.76, -0.02, 0.76, 1.82, 0.21, 0xfff4dc); quad(-0.66, 0.4, 0.66, 1.72, 0.22, sky);
        K.mat(sun); c.disc(K, x + (i ? 0.3 : -0.3), y + 1.35, 0.22, 0.2, 0.02, 12, 0);
        K.mat(land); K.face([[x - 0.66, y + 0.4, 0.25], [x + 0.66, y + 0.4, 0.25], [x + 0.66, y + 0.8, 0.25], [x + 0.1, y + 1.15, 0.25], [x - 0.66, y + 0.7, 0.25]], [0, 0, 1]);
        quad(-0.5, 0.2, 0.5, 0.3, 0.22, 0x5a4034); quad(-0.35, 0.07, 0.35, 0.13, 0.22, 0x8a7060);
      }
    } else {
      // drinking fountain
      K.mat(STONE2, 'stone'); K.extrude(archPts(2.4, 3.6, 1.2, 10), -0.6, 0.2, { b: 0.04, back: false });
      K.mat(TEAL); archFlat(K, 0, 0.9, 1.8, 2.4, 0.22, 0.9, 10);
      K.mat(STONE2, 'stone'); K.box(0, 0.5, 0.45, 2.0, 1.0, 0.7, { b: 0.06 });
      K.mat(0x4ab0d0, 'plain', CFX.water); K.face([[-0.85, 1.01, 0.2], [0.85, 1.01, 0.2], [0.85, 1.01, 0.7], [-0.85, 1.01, 0.7]], [0, 1, 0]);
      K.mat(GOLD.trim, 'plain', FX.gloss); c.disc(K, 0, 2.2, 0.22, 0.3, 0.1, 12); K.rod([0, 2.2, 0.3], [0, 2.1, 0.55], 0.06, 0.05, 6);
      K.mat(0x9ad8f0, 'plain', CFX.lamp); K.rod([0, 2.1, 0.55], [0, 1.0, 0.58], 0.03, 0.04, 5);
    }
  });
}

function waySign(C, K, s, sg, text, y = 4.6) {
  onWall(K, s, sg, () => c.sign(C, text, 0, y, -0.3, 4.4, 0.9, { bg: '#24485a', fg: '#ffe8b0', edge: '#e8b44a', frame: 0x6a4430, tex: 'wood', px: 96, d: 0.6 }));
}

// ---------------- gatehouses ----------------
function portal(C, s, dir, lamps, glow) {
  // dir: +1 when the outside lies toward decreasing s (north mouth)
  const p = at(s), mid = (p.l - p.r) / 2, half = (p.l + p.r) / 2, [x, y, z] = P3(p, mid, 0);
  const ry = Math.atan2(-p.tx * dir, -p.tz * dir); // +Z outward
  const SPRING = springOf(p), rise = riseOf(half), top = SPRING + rise + 3.4, hw = half + 3.2;
  C.put(x, z, ry, (F) => {
    const K = F.K;
    masonry(K, GOLD.stone, 0.55);
    archWall(K, hw, top, half, SPRING, rise, -2.2, 0.6, { y0: -3, n: 18, ks: 0.75 });
    K.push(0, 0, 0.6);
    for (const q of [-1, 1]) c.ashlarWall(K, q < 0 ? -hw : half + 0.9, q < 0 ? -half - 0.9 : hw, -1, top - 0.5, { row: 0.8, col: GOLD.stone, cols: [GOLD.stone, GOLD.stone2, GOLD.stone3], d: 0.08 });
    c.voussoirs(K, 0, SPRING, half, 1.0, GOLD.stone3, { n: 17, rise, d: 0.35, key: GOLD.trim });
    for (const q of [-1, 1]) {
      K.mat(GOLD.stone3, 'stone'); K.box(q * (half + 0.5), SPRING / 2 - 0.5, 0.2, 1.0, SPRING + 1, 0.45, { b: 0.05, ao: 0.3 });
      K.box(q * (half + 0.55), SPRING, 0.3, 1.4, 0.5, 0.7, { b: 0.05 });
      c.banner(F, q * (half + 2.1), top - 1.5, 0.4, 1.4, 4.2, GOLD.wine, { mark: SUN_PTS, amp: 0.06 });
      // flanking turrets
      const tx = q * (hw + 0.6);
      masonry(K, GOLD.stone2, 0.55); K.box(tx, (top + 1) / 2 - 1.5, -1.2, 3.4, top + 4, 4.4, { b: 0.08, ao: 0.25 });
      K.mat(GOLD.stone3, 'stone'); K.box(tx, top + 2.1, -1.2, 4.0, 0.6, 5.0, { b: 0.06 });
      K.push(tx, 0, 1.0); K.mat(GOLD.stone3, 'stone'); K.extrude(archPts(1.5, 2.8, 0.75, 8).map(([u, v]) => [u, v + 6.3]), 0, 0.1, { b: 0 });
      K.mat(0xffffff, 'plain', FX.lit); { const ids = archPts(1.0, 2.3, 0.5, 8).map(([u, v]) => K.rawUV(K.v(u, v + 6.55, 0.13, 0, 0, 1), u + 0.5, v / 2.3)); for (let i = 1; i < ids.length - 1; i++) K.otri(ids[0], ids[i], ids[i + 1]); }
      K.pop();
      K.push(tx, 0, -1.2); const t = goldHip(K, 2.3, 2.8, top + 2.5, 3.6, { gap: 0.9 }); finial(K, 0, t - 0.2, 0, 1.1); K.pop();
      // lamp standards
      K.mat(IRON, 'plain', FX.gloss); K.tube(curve([[q * (half + 0.5), 4.6, 0.4], [q * (half + 0.5), 5.3, 0.9], [q * (half + 0.5), 5.2, 1.5]], 5), 0.06, 5);
      lantern(K, q * (half + 0.5), 4.6, 1.5, 2.4, IRON);
      const w = K.world(q * (half + 0.5), 4.5, 1.6); glow.push([w.x, w.y, w.z, 2.0]); lamps.push([w.x, w.y, w.z, 1.0, 9]);
      F.rect(q * (half + 2.6), -1.3, 2.6, 2.2, 0, 12);
    }
    c.sign(F, 'UNDERGROUND PATH', 0, top - 1.25, 0.05, 9, 1.3, { bg: '#24485a', fg: '#ffe8b0', edge: '#e8b44a', frame: GOLD.trim, style: 'serif', size: 0.75, px: 128, d: 0.3 });
    K.pop();
    K.mat(GOLD.stone3, 'stone'); K.box(0, top + 0.2, -0.8, hw * 2, 0.6, 3.6, { b: 0.06 });
    K.mat(GOLD.trim, 'plain', CFX.enamel); blk(K, 0, top - 0.2, 0.65, hw * 2, 0.2, 0.3);
    // pediment
    K.mat(GOLD.stone3, 'stone'); K.extrude([[-5, top + 0.5], [5, top + 0.5], [0, top + 3.4]], -1.6, 0.6, { b: 0.05 });
    K.mat(GOLD.roof, 'plain', CFX.enamel); for (const q of [-1, 1]) K.beam([q * 5.4, top + 0.4, -0.5], [0, top + 3.55, -0.5], 2.8, 0.35, { ext: 0.2 });
    K.mat(GOLD.navy, 'plain', CFX.enamel); c.disc(K, 0, top + 1.55, 0.6, 0.95, 0.1, 20, 0);
    sunMark(K, 0, top + 1.55, 0.7, 0.85);
    finial(K, 0, top + 3.5, -0.5, 1.2);
  }, y);
}

/** Low retaining walls along the open cutting. */
function cutting(K, pts, o = {}) {
  // pts: [{x,z,y,top,nx,nz}] with n pointing into the cut
  if (pts.length < 2) return;
  let acc = 0; const L = pts.map((q, i) => (acc += i ? Math.hypot(q.x - pts[i - 1].x, q.z - pts[i - 1].z) : 0));
  masonry(K, o.col ?? 0xcbb48e, 0.7);
  strip(K, pts, 2, (q, j, i) => [q.x, lerp(q.y - 0.6, q.top, j / 2), q.z, L[i] * 0.7, lerp(q.y - 0.6, q.top, j / 2) * 0.7, 0.7 + 0.15 * j], (q) => [q.nx, 0, q.nz]);
  K.mat(GOLD.stone3, 'stone');
  K.sweep(pts.map((q) => [q.x - q.nx * 1.2, q.top + 0.1, q.z - q.nz * 1.2]), [[-1.4, -0.15], [1.4, -0.15], [1.4, 0.15], [-1.4, 0.15]]);
  // piers break up the run
  pts.forEach((q, i) => { if (i % 3 !== 1) return; K.push(q.x, q.y, q.z, Math.atan2(q.nx, q.nz)); const h = q.top - q.y; K.mat(GOLD.stone3, 'stone'); K.box(0, h / 2 - 0.2, 0.05, 0.8, h + 0.9, 0.5, { b: 0.05, ao: 0.3 }); K.box(0, h + 0.35, -0.1, 1.0, 0.25, 1.0, { b: 0.05 }); K.pop(); });
  masonry(K, o.col ?? 0xcbb48e, 0.7);
  strip(K, pts, 1, (q, j, i) => [q.x - q.nx * 2.5, j ? q.top : q.top - 2.5, q.z - q.nz * 2.5, L[i] * 0.7, j * 1.7, 0.85], (q) => [-q.nx, 0, -q.nz]);
  for (const [q, sg] of [[pts[0], -1], [pts[pts.length - 1], 1]]) {
    const t = [q.nz * sg, -q.nx * sg];
    for (const f of [1, -1]) K.face([[q.x, q.y - 0.6, q.z], [q.x - q.nx * 2.5, q.y - 0.6, q.z - q.nz * 2.5], [q.x - q.nx * 2.5, q.top, q.z - q.nz * 2.5], [q.x, q.top, q.z]], [t[0] * f, 0, t[1] * f], 0.85);
  }
}

function lampPillar(K, x, y, z, glow, h = 1.2) {
  K.mat(GOLD.stone3, 'stone'); K.box(x, y + h / 2 - 0.5, z, 1.1, h + 1, 1.1, { b: 0.06, ao: 0.3 }); K.box(x, y + h + 0.1, z, 1.35, 0.25, 1.35, { b: 0.05 });
  K.mat(IRON, 'plain', FX.gloss); K.cyl(x, y + h + 0.2, z, 0.2, 0.12, 0.4, 8);
  lantern(K, x, y + h + 1.05, z, 2.0, IRON);
  glow.push([x, y + h + 1.05, z, 1.6]);
}

// ---------------- build ----------------
export function buildPassage(W) {
  const lamps = [], glow = [], beams = [];
  const C0 = {};
  const enclose = (x, z) => {
    const q = cut(x, z, C0); if (q.w || q.d > 1.5) return 0;
    const r = runAt(q.s); if (!r) return 0;
    const depth = smooth(0, 10, Math.min(q.s - S_N, S_S - q.s));
    const open = smooth(40, 50, q.s) * smooth(H0 + 2, H0 - 8, q.s);
    return depth * lerp(1, 0.3, open) * (r[2] === 'hall' ? 0.75 : 1);
  };
  const jobs = [];
  const lit = (fn, name) => { const K = new Kit(700 + jobs.length); fn(W.frameC(K, 0, 0, 0, 0), K); jobs.push([K, name]); };

  // bays
  const bays = [];
  for (const [a, b, kind] of RUNS) {
    if (kind === 'hall') continue;
    const n = Math.max(1, Math.round((b - a) / 7.5));
    for (let i = 0; i < n; i++) bays.push({ a: a + ((b - a) * i) / n, b: a + ((b - a) * (i + 1)) / n, kind, i, n });
  }
  const sun = DAY.sunDir, sl = Math.hypot(...sun), sd = sun.map((v) => v / sl);
  const beam = (x, y, z, r) => { const t = (y - FLOOR) / sd[1]; beams.push([x - sd[0] * t, FLOOR - 0.3, z - sd[2] * t, r]); lamps.push([x - sd[0] * t * 0.8, FLOOR + 2, z - sd[2] * t * 0.8, 0.7, 8, [0.9, 0.85, 0.7]]); };

  const signs = { 1: ['VERMILION  ·  CELADON', -1], 9: ['ROUTE 6  ·  VERMILION', 1] };
  const groups = [bays.filter((b) => b.b <= H0), bays.filter((b) => b.a >= H1)];
  let bi = 0;
  groups.forEach((list, gi) => lit((C, K) => {
    floor(K, gi ? H1 + 4 : 3, gi ? S_S + 4 : H0 - 4);
    apron(K, gi ? S_S + 4 : 3, gi ? 1 : -1);
    for (const B of list) {
      const m = (B.a + B.b) / 2, idx = bi++;
      const sky = B.kind === 'vault' && B.i === (B.n > 3 ? 2 : 1);
      for (const sg of [1, -1]) {
        sideWall(K, B.a, B.b, sg);
        pier(K, B.a, sg);
        if (B.i === B.n - 1) pier(K, B.b, sg);
        if ((idx + (sg > 0 ? 0 : 1)) % 2 === 0) onWall(K, B.a + 0.01, sg, () => sconce(K, 0, 3.9, lamps, glow, B.kind === 'vault' ? 1.5 : 0.9), 0.5);
        const sg2 = signs[idx];
        if (sg2 && sg2[1] === sg) waySign(C, K, m, sg, sg2[0]);
        else niche(K, m, sg, (idx * 3 + (sg > 0 ? 1 : 0) + (idx >> 1)) % 4);
      }
      rib(K, B.a); if (B.i === B.n - 1) rib(K, B.b);
      const p = at(m);
      if (B.kind === 'vault') {
        if (sky) {
          vaultShell(K, B.a, B.b, 0, 1.15); vaultShell(K, B.a, B.b, Math.PI - 1.15, Math.PI);
          vaultShell(K, B.a, B.a + 1.8, 1.15, Math.PI - 1.15); vaultShell(K, B.b - 1.8, B.b, 1.15, Math.PI - 1.15);
          const q = vault(p, 0); beam(q[0], q[1], q[2], 1.8);
          // grate
          K.mat(IRON, 'plain', FX.gloss);
          for (let k = 1; k < 5; k++) { const r = at(lerp(B.a + 1.8, B.b - 1.8, k / 5)); K.tube([1.15, 1.4, HP, 1.74, Math.PI - 1.15].map((an) => vaultA(r, an, 0.2)), 0.05, 4); }
        } else {
          vaultShell(K, B.a, B.b);
          if (B.i % 2 === 0 && B.i > 0) { const q = vault(p, 0); chandelier(K, q[0], p.y + 7.3, q[2], q[1], lamps, glow); }
        }
      } else {
        // arcade: purlins and a low shell on the outer haunch
        vaultShell(K, B.a, B.b, Math.PI - 0.75, Math.PI);
        K.mat(STONE, 'stone');
        for (const an of [0.7, HP, Math.PI - 0.75]) purlin(K, B.a, B.b, an, 0.5, -0.2, 0.4);
        const q = vault(p, 0); if (B.i % 2 === 0) beam(q[0], q[1], q[2], 2.2);
        // hanging greenery
        for (let k = 0; k < qn(3); k++) { const r = at(lerp(B.a + 1, B.b - 1, K.R())), v = vaultA(r, Math.PI - 0.75, -0.1); W.fol.vine(v[0], v[1], v[2], r.nx, r.nz, 1.6, 1.2 + K.R() * 0.8, { out: 0.2 }); }
      }
      // clutter against the walls
      const sg = idx % 2 ? 1 : -1, [cx, , cz] = P3(p, sg * (halfOf(p, sg) - 0.55), 0);
      if (W.clear(cx, cz, 0.8) && idx % 3 !== 1 && !signs[idx]) onWall(K, m + (idx % 2 ? 2.2 : -2.2), sg, () => {
        K.push(0, 0.05, 0.6, K.R());
        if (idx % 3 === 0) { barrel(K, 1); K.push(0.8, 0, 0); barrel(K, 0.85); K.pop(); } else { crate(K, 0.8); K.push(0.1, 0.8, 0, 0.4); crate(K, 0.55); K.pop(); }
        K.pop();
        const w = K.world(0, 0, 0.6); W.A.circ(w.x, w.z, 0.6);
      });
    }
  }, 'passage-' + gi));

  // junction hall
  lit((C, K) => {
    const a = H0 - 4, b = H1 + 4;
    floor(K, a, b);
    // mosaic
    surf(K, 0xffffff, TILE.mosaic);
    const N = 48, R = 9.4, ctr = K.v(HUB.x, FLOOR + 0.1, HUB.z, 0, 1, 0, 0, 0);
    let prev = null;
    for (let ring = 1; ring <= 5; ring++) {
      const row = [];
      for (let i = 0; i <= N; i++) { const an = (i / N) * TAU, u = (Math.cos(an) * R * ring) / 5, v = (Math.sin(an) * R * ring) / 5; row.push(K.v(HUB.x + u, FLOOR + 0.1, HUB.z + v, 0, 1, 0, u, v)); }
      for (let i = 0; i < N; i++) prev ? K.quad(prev[i], prev[i + 1], row[i + 1], row[i]) : K.otri(ctr, row[i], row[i + 1]);
      prev = row;
    }
    sideWall(K, a, b, 1);
    // outer wall stops either side of the western opening
    const O0 = S_MID - 8.5, O1 = S_MID + 6.5;
    sideWall(K, a, O0, -1); sideWall(K, O1, b, -1);
    for (const s of [a, H0, S_MID - 1, H1, b]) pier(K, s, 1);
    for (const s of [a, O0, O1, b]) pier(K, s, -1);
    for (const s of [a, H0, H1, b]) rib(K, s, 1.1, 0.5);
    vaultShell(K, a, H0); vaultShell(K, H1, b);
    // hall roof with a great oculus
    const g0 = 0.85, g1 = Math.PI - 0.85;
    vaultShell(K, H0, H1, 0, g0); vaultShell(K, H0, H1, g1, Math.PI);
    vaultShell(K, H0, S_MID - 5, g0, g1); vaultShell(K, S_MID + 5, H1, g0, g1);
    rib(K, S_MID - 5, 0.7, 0.4); rib(K, S_MID + 5, 0.7, 0.4);
    K.mat(IRON, 'plain', FX.gloss);
    for (const an of [g0, 1.2, HP, Math.PI - 1.2, g1]) K.tube(stations(S_MID - 5, S_MID + 5, 2.5).map((r) => vaultA(r, an, 0.1)), an === g0 || an === g1 ? 0.2 : 0.07, 5);
    for (let k = -1; k <= 1; k++) { const r = at(S_MID + k * 2.5); K.tube([g0, 1.2, HP, Math.PI - 1.2, g1].map((an) => vaultA(r, an, 0.1)), 0.07, 4); }
    beam(HUB.x, FLOOR + 10, HUB.z, 3.2); beam(HUB.x + 2, FLOOR + 10, HUB.z + 3, 2);
    // western arch
    const pm = at((O0 + O1) / 2), [wx, , wz] = P3(pm, -pm.r, 0), wr = (O1 - O0) / 2;
    K.push(wx, FLOOR, wz, HP);
    surf(K, mix(BRICK, STONE, 0.3), TILE.brick);
    const SPRING = springOf(pm);
    archWall(K, wr + 0.6, SPRING + 0.6, wr, 5.6, 2.4, -1.6, 0, { y0: -0.5, n: 14 });
    K.mat(STONE2, 'stone'); archBand(K, wr, 5.6, 2.4, 0.6, -1.7, 0.3, 14);
    c.sign(C, 'ROUTE 7  ·  CELADON', 0, SPRING + 1.9, 1.6, 6, 1.0, { bg: '#2f6a50', fg: '#ffe8b0', edge: '#e8b44a', frame: 0x6a4430, tex: 'wood', px: 96 });
    K.mat(IRON); for (const q of [-2, 2]) K.rod([q, SPRING + 2.4, 1.65], [q, SPRING + 4.2, 3.5], 0.03, 0.03, 3);
    K.pop();
    for (const s of [H0, H1]) onWall(K, s, 1, () => sconce(K, 0, 3.9, lamps, glow, 1.6), 0.5);
    for (const s of [O0, O1]) onWall(K, s, -1, () => sconce(K, 0, 3.9, lamps, glow, 1.6), 0.5);
    for (const s of [H0 + 1.5, H1 - 1.5]) { const q = vault(at(s), 0); chandelier(K, q[0], FLOOR + 7.6, q[2], q[1], lamps, glow, 1.6); }
    niche(K, S_MID - 5, 1, 3);
    waySign(C, K, S_MID + 4, 1, 'SAFFRON UNDERPASS', 6.4);
  }, 'passage-hall');

  // vendor stall beside the vendor, against the inner wall of the hall
  lit((C) => {
    const [vx, vz] = AT.vendor, x = vx + 3.6, z = vz - 3.9;
    C.put(x, z, -HP, (F) => {
      F.K.push(0, 0, 0, 0, 0, 0, 1.2); F.W.push(0, 0, 0, 0, 0, 0, 1.2);
      stall(F, 0xd8503e, 'goods', 'SUPPLIES');
      F.K.pop(); F.W.pop();
      F.rect(-0.3, 0, 2.4, 1.2);
      F.K.push(3.0, 0, -0.2, 0.3); sacks(F.K); F.K.pop(); F.circ(3.0, -0.2, 0.8);
    }, FLOOR + 0.08);
    lamps.push([x - 2.4, FLOOR + 3, z, 2.2, 9]); glow.push([x - 1.1, FLOOR + 2.65, z + 1.5, 1.4]);
    C.put(HUB.x + 8.4, -1.2, -HP, (F) => { produceStack(F.K); F.circ(0, 0.2, 0.9); }, FLOOR + 0.08);
    C.put(HUB.x + 8.7, -7.8, -HP, (F) => { bench(F.K); F.rect(0, 0, 1, 0.35); }, FLOOR + 0.08);
  }, 'passage-stall');

  // exterior
  W.chunk((C, K) => {
    portal(C, S_N, 1, lamps, glow);
    portal(C, S_S, -1, lamps, glow);
    for (const B of bays) {
      const sky = B.kind === 'vault' && B.i === (B.n > 3 ? 2 : 1);
      if (B.kind === 'vault') {
        if (sky) {
          vaultSkin(K, B.a, B.b, 0, 1.15); vaultSkin(K, B.a, B.b, Math.PI - 1.15, Math.PI);
          vaultSkin(K, B.a, B.a + 1.8, 1.15, Math.PI - 1.15); vaultSkin(K, B.b - 1.8, B.b, 1.15, Math.PI - 1.15);
          curb(K, B.a + 1.8, B.b - 1.8, 1.15);
        } else vaultSkin(K, B.a, B.b);
      } else {
        vaultSkin(K, B.a, B.b, Math.PI - 0.75, Math.PI);
        K.mat(GOLD.stone3, 'stone'); band(K, B.a, 0, Math.PI, 0.9, 0.05, 0.5);
      }
    }
    outerWall(K, S_N, S_S, 1);
    outerWall(K, S_N, S_MID - 8.5, -1); outerWall(K, S_MID + 6.5, S_S, -1);
    shellEnd(K, 46, 1); shellEnd(K, H0 - 4, -1);
    vaultSkin(K, H0 - 4, H0, 0, Math.PI, false); vaultSkin(K, H1, H1 + 4, 0, Math.PI, false);
    vaultSkin(K, H0, H1, 0, 0.85, false); vaultSkin(K, H0, H1, Math.PI - 0.85, Math.PI, false);
    vaultSkin(K, H0, S_MID - 5, 0.85, Math.PI - 0.85, false); vaultSkin(K, S_MID + 5, H1, 0.85, Math.PI - 0.85, false);
    curb(K, S_MID - 5, S_MID + 5, 0.85);

    // open cuttings at the mouths
    for (const sg of [1, -1]) {
      const edge = (a, b, lift) => stations(a, b, 1.5).map((p) => {
        const [x, y, z] = P3(p, sg * halfOf(p, sg), 0), [ox, , oz] = P3(p, sg * (halfOf(p, sg) + 3), 0);
        return { x, y, z, top: Math.max(y + lift(p.s), W.H(ox, oz) + 0.5), nx: -p.nx * sg, nz: -p.nz * sg };
      });
      const north = edge(4, S_N, (s) => lerp(0.7, 2.2, smooth(4, S_N, s)));
      cutting(K, north);
      lampPillar(K, north[0].x - north[0].nx * 0.6, north[0].top - 0.6, north[0].z - north[0].nz * 0.6, glow);
      W.wallLine(north.filter((_, i) => i % 3 === 0 || i === north.length - 1).map((q) => [q.x - q.nx * 0.5, q.z - q.nz * 0.5]), 0.5);
      const south = edge(S_S, S_S + 5, (s) => lerp(2.0, 0.8, smooth(S_S, S_S + 5, s)));
      cutting(K, south);
      const e = south[south.length - 1]; lampPillar(K, e.x - e.nx * 0.6, e.top - 0.6, e.z - e.nz * 0.6, glow);
    }
    // the climb to Route 7
    for (const sg of [1, -1]) {
      const pts = [];
      for (let s = W_0 + 1.5; s <= W_1 - 4; s += 1.5) {
        const p = sample(WEST, s), x = p.x + p.nx * sg * W_HALF, z = p.z + p.nz * sg * W_HALF, y = westFloor(s);
        const g = W.H(x + p.nx * sg * 3, z + p.nz * sg * 3);
        pts.push({ x, y, z, top: Math.max(y + lerp(3.2, 0.6, smooth(W_0, W_1 - 4, s)), Math.min(g + 0.5, y + 5)), nx: -p.nx * sg, nz: -p.nz * sg });
      }
      cutting(K, pts);
      for (const i of [4, pts.length - 1]) { const q = pts[i]; lampPillar(K, q.x - q.nx * 0.6, q.top - 0.6, q.z - q.nz * 0.6, glow); }
      W.wallLine(pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1).map((q) => [q.x - q.nx * 0.5, q.z - q.nz * 0.5]), 0.5);
    }
  }, { name: 'passage-shell', cull: { lod: true, near: 60, far: 260 } });

  for (const [K, name] of jobs) {
    const m = litMesh(K, lamps, enclose);
    m.matrixAutoUpdate = false; m.name = name; W.root.add(m); W.culls.push([m, { far: 170 }]);
    K.release();
  }
  W.root.add(halos(glow));
  const sh = createShafts(beams, { color: [0.2, 0.17, 0.1], length: 13 }); sh.set(1); W.root.add(sh.object);

  // greenery on the mound
  for (let s = S_N + 4; s < S_S - 3; s += 3.2 / Math.max(0.5, Math.min(1.2, qn(10) / 10))) {
    const r = runAt(s); if (!r || r[2] !== 'vault') continue;
    const p = at(s + W.rnd(-1, 1)), an = W.rnd(0.5, 2.6), v = vaultA(p, an, 0.7);
    if (Math.abs(an - HP) < 0.55) continue;
    W.add(W.R() < 0.7 ? 'bush' : 'flowers', v[0], v[2], W.rnd(0.9, 1.5), { y: v[1] - 0.15 });
  }

  // keep the camera inside
  const prev = W.A.camBlock, q = {};
  W.A.camBlock = (x, h, z) => {
    cut(x, z, q);
    if (!q.w && q.s > S_N - 2.5 && q.s < S_S + 2.5 && q.d < 6) {
      if (q.d > -0.4) return true;
      const p = PASS[clamp(Math.round(q.s / PASS.step), 0, PASS.length - 1)], mid = (p.l - p.r) / 2, half = (p.l + p.r) / 2, u = clamp((q.o - mid) / half, -1, 1);
      if (h > p.y + springOf(p) + riseOf(half) * Math.sqrt(1 - u * u) - 1.0) return true;
    }
    return prev(x, h, z);
  };
  return enclose;
}

/** Stone curb around a skylight. */
function curb(K, a, b, a0) {
  K.mat(GOLD.stone3, 'stone');
  for (const an of [a0, Math.PI - a0]) purlin(K, a, b, an, 0.6, -0.15, 1.2);
  for (const s of [a, b]) band(K, s, a0, Math.PI - a0, 0.6, -0.15, 1.2, 8);
}
