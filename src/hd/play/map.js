import { clamp, lerp, smooth, fbm, noise, rng, clock } from '../../core.js';
import { G, flag } from '../../state.js';
import { drawLane } from '../../sight.js';
import * as WG from '../world/geo.js';
import * as SL from '../layout.js';
import { QUALITY } from '../shared.js';
import { TRAILS, trailDist, mappedDist } from '../../explore/trails.js';
import { drawSecretPaths, drawSecretMarks } from '../explore/maplayer.js';
import { caveMapD } from '../explore/progress.js';
import { rareDot } from '../../rare/look.js';

// Illustrated map of Kanto painted from the baked terrain fields.

const { ZONES, BUILDINGS, CAVES } = WG;
// World rectangle covered by the painting. The margins past the baked field are invented filler.
export const MAP = { x0: -300, z0: -400, w: 880, h: 660 };
const WY = WG.WATER_Y;
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const PAL = Object.fromEntries(Object.entries({
  grass: 0x93c65e, grass2: 0x7cba54, wild: 0x6aa456, wild2: 0x5c9a54,
  forest: 0x5a9454, forest2: 0x3f7650, autumn: 0xd9b862, autumn2: 0xc9a258, autumnW: 0xb08a58,
  high: 0xa8b07a, rock: 0xb9ad9e, rock2: 0x9a90a0, snow: 0xf4f2f6,
  sand: 0xf2deb2, path: 0xf6e6c2, pathE: 0xc9a97a, pave: 0xe8dfd0, tall: 0x3f8f45, tallA: 0xb8742e,
  shallow: 0x74d8d0, mid: 0x3ea8d8, deep: 0x2a6cb6, foam: 0xeafcff,
}).map(([k, v]) => [k, hex(v)]));

// ---------- sampling ----------
const CH = 12; // h, path, sand, rock, tall, forest, autumn, rocky, pave, edge, feed, ao
let grid, GW, GH;

function readField(F, x, z, o, w) {
  const fx = clamp((x - F.x0) / F.step, 0, F.nx - 1.001), fz = clamp((z - F.z0) / F.step, 0, F.nz - 1.001);
  const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * F.nx + i, k2 = k + F.nx;
  const a = (1 - u) * (1 - v) * w, b = u * (1 - v) * w, c = (1 - u) * v * w, d = u * v * w;
  const H = F.H; o[0] += H[k] * a + H[k + 1] * b + H[k2] * c + H[k2 + 1] * d;
  const A = F.A, B = F.B, C = F.C, q = k * 4, q2 = k2 * 4, s = 1 / 255;
  o[1] += (A[q] * a + A[q + 4] * b + A[q2] * c + A[q2 + 4] * d) * s;
  o[2] += (A[q + 1] * a + A[q + 5] * b + A[q2 + 1] * c + A[q2 + 5] * d) * s;
  o[3] += (A[q + 2] * a + A[q + 6] * b + A[q2 + 2] * c + A[q2 + 6] * d) * s;
  o[11] += (A[q + 3] * a + A[q + 7] * b + A[q2 + 3] * c + A[q2 + 7] * d) * s;
  o[4] += (B[q + 1] * a + B[q + 5] * b + B[q2 + 1] * c + B[q2 + 5] * d) * s;
  if (C) {
    const n = (k + (u > 0.5 ? 1 : 0) + (v > 0.5 ? F.nx : 0)) * 4, ws = w * s;
    o[5] += C[n] * ws; o[6] += C[n + 1] * ws; o[7] += C[n + 2] * ws; o[8] += C[n + 3] * ws;
  }
}
const FALLS = [...Object.values(WG.FALLS), SL.FALLS];
// Feeder streams taper away behind each lip.
function feedK(x, z) {
  let k = 0;
  for (const f of FALLS) {
    const ox = x - f.x, oz = z - f.z; if (ox > 45 || ox < -45 || oz > 45 || oz < -45) continue;
    const a = -(ox * f.dx + oz * f.dz), c = Math.abs(-ox * f.dz + oz * f.dx + Math.sin(a * 0.2) * 1.5 * smooth(0, 10, a)); if (a < -3 || a > 32) continue;
    const w = f.width * 0.55 * (1 - smooth(0, 30, a) * 0.7); k = Math.max(k, smooth(w, w * 0.4, c) * smooth(30, 12, a));
  }
  return k;
}

function* buildGrid() {
  const W = WG.getWorldField(), S = SL.getSliceField((x, z) => W.height(x, z));
  GW = MAP.w + 1; GH = MAP.h + 1; grid = new Float32Array(GW * GH * CH);
  const o = new Float32Array(CH);
  // coarse lattices for the expensive fields
  const E = 4, ew = Math.ceil(GW / E) + 2, eh = Math.ceil(GH / E) + 2, EG = new Float32Array(ew * eh), NG = new Float32Array(ew * eh), FG = new Float32Array(ew * eh);
  for (let j = 0; j < eh; j++) {
    for (let i = 0; i < ew; i++) {
      const x = MAP.x0 + i * E, z = MAP.z0 + j * E, b = SL.blend(x, z), k = j * ew + i;
      EG[k] = Math.min(mappedDist(x, z), b >= 1 ? SL.roadDist(x, z) : b <= 0 ? WG.roadDist(x, z) : lerp(WG.roadDist(x, z), SL.roadDist(x, z), b));
      NG[k] = fbm(x * 0.015, z * 0.015, 3); FG[k] = fbm(x * 0.01 + 5, z * 0.01, 2);
    }
    if (j % 24 === 23) yield;
  }
  const lat = (L, i, j) => { const fi = i / E, fj = j / E, ei = fi | 0, ej = fj | 0, u = fi - ei, v = fj - ej, k = ej * ew + ei; return (L[k] * (1 - u) + L[k + 1] * u) * (1 - v) + (L[k + ew] * (1 - u) + L[k + ew + 1] * u) * v; };
  const south = new Float32Array(GW), east = new Float32Array(GH);
  for (let i = 0; i < GW; i++) { const x = MAP.x0 + i; south[i] = SL.shoreZ(x) + (fbm(x * 0.02, 3.3, 3) - 0.5) * 60 * smooth(110, 160, Math.abs(x)); }
  for (let j = 0; j < GH; j++) { const z = MAP.z0 + j; east[j] = 480 - smooth(-150, -90, z) * 60 - smooth(-60, 200, z) * 110 + (fbm(z * 0.02, 7.1, 3) - 0.5) * 70 * smooth(-150, -110, z); }
  const wx1 = W.x0 + W.w, wz1 = W.z0 + W.d;
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const x = MAP.x0 + i, z = MAP.z0 + j, b = SL.blend(x, z);
      o.fill(0);
      if (b > 0) readField(S, x, Math.min(z, S.z0 + S.d), o, b);
      if (b < 1) {
        readField(W, x, z, o, 1 - b);
        const out = Math.max(z - wz1, W.x0 - x, x - wx1);
        if (out > 0) {
          const sd = Math.min(south[i] - z, east[j] - x), n = lat(NG, i, j); // sd > 0 on land
          const w = 1 - b, h0 = o[0] - (b > 0 ? S.height(x, Math.min(z, S.z0 + S.d)) * b : 0);
          const land = lerp(Math.max(W.height(x, z), 2), 5 + n * 26, smooth(0, 60, out));
          const h = sd < 0 ? WY - Math.min(9, -sd * 0.25) : lerp(land, WY + 0.3, smooth(14, 0, sd));
          const t = smooth(0, 24, out);
          o[0] += lerp(h0, h * w, t) - h0;
          const tw = t * w; o[2] = lerp(o[2], smooth(8, 1, sd), tw); o[3] *= 1 - tw; o[1] *= 1 - tw; o[4] *= 1 - tw; o[11] = lerp(o[11], 1, tw);
          const fade = smooth(10, 110, out);
          o[6] *= 1 - fade * 0.8; o[7] *= 1 - fade; o[5] = lerp(o[5], smooth(0.5, 0.65, lat(FG, i, j)) * 0.8, fade);
        }
      }
      // open sea past the headlands
      if (z > 150 && Math.abs(x) > 70) { const k = smooth(0, 14, z - Math.max(south[i], 200)); if (k > 0) { o[0] = Math.min(o[0], lerp(o[0], WY - 8, k)); o[2] *= 1 - k; o[3] *= 1 - k; } }
      if (x > 300 && z > -150) {
        const sd = east[j] - x;
        if (sd < 20) { const h = sd < 0 ? WY + Math.max(-9, sd * 0.3) : lerp(o[0], Math.min(o[0], WY + 0.2), smooth(20, 0, sd)); o[0] = Math.min(o[0], h); o[2] = Math.max(o[2], smooth(7, 1, sd)); o[3] *= smooth(4, 16, sd); }
      }
      if (x > wx1 && W.height(x, z) < WY) o[0] = Math.min(o[0], W.height(x, z) - (x - wx1) * 0.2);
      o[10] = feedK(x, z);
      o[9] = lat(EG, i, j);
      grid.set(o, (j * GW + i) * CH);
    }
    if (j % 24 === 23) yield;
  }
}
const at = (x, z, c) => grid[(clamp(Math.round(z - MAP.z0), 0, GH - 1) * GW + clamp(Math.round(x - MAP.x0), 0, GW - 1)) * CH + c];

// ---------- painting ----------
let base, job = null;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function* paintJob() {
  yield* buildGrid();
  // color one sample per meter, then let the canvas upsample it under crisp vector detail
  const lo = canvas(GW, GH), lg = lo.getContext('2d'), img = lg.createImageData(GW, GH), D = img.data;
  const NW = (GW >> 2) + 2, NH = (GH >> 2) + 2, N = new Float32Array(NW * NH);
  for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) N[j * NW + i] = fbm(i * 0.12, j * 0.12, 3);
  yield;
  const H = (i, j) => grid[(clamp(j, 0, GH - 1) * GW + clamp(i, 0, GW - 1)) * CH];
  let r = 0, gg = 0, bb = 0;
  const set = (c) => { r = c[0]; gg = c[1]; bb = c[2]; };
  const mix = (c, t) => { if (t <= 0) return; if (t > 1) t = 1; r += (c[0] - r) * t; gg += (c[1] - gg) * t; bb += (c[2] - bb) * t; };
  for (let j = 0; j < GH; j++) {
    for (let i = 0; i < GW; i++) {
      const K = (j * GW + i) * CH, h = grid[K];
      const fi = i / 4, fj = j / 4, ni = fi | 0, nj = fj | 0, u = fi - ni, v = fj - nj, q = nj * NW + ni;
      const n = (N[q] * (1 - u) + N[q + 1] * u) * (1 - v) + (N[q + NW] * (1 - u) + N[q + NW + 1] * u) * v;
      if (h < WY) {
        const dep = WY - h;
        set(PAL.shallow); mix(PAL.mid, smooth(0.3, 2.2, dep)); mix(PAL.deep, smooth(2, 7, dep + (n - 0.5) * 1.5));
        mix(PAL.foam, smooth(0.35, 0.05, dep) * 0.8);
      } else {
        const path = grid[K + 1], sand = grid[K + 2], rock = grid[K + 3], tall = grid[K + 4], fo = grid[K + 5], au = grid[K + 6], ro = grid[K + 7];
        const wild = smooth(0, 16, grid[K + 9]), nv = smooth(0.35, 0.65, n);
        set(PAL.grass); mix(PAL.grass2, nv * 0.8);
        if (wild > 0) { mix(PAL.wild, wild * 0.9); mix(PAL.wild2, wild * nv * 0.8); }
        mix(PAL.high, smooth(8, 30, h) * 0.5);
        if (fo > 0) { mix(PAL.forest, fo * (0.6 + wild * 0.4)); mix(PAL.forest2, fo * wild * (0.4 + nv * 0.6)); }
        if (au > 0) { mix(PAL.autumn, au * 0.85); mix(PAL.autumn2, au * nv * 0.7); mix(PAL.autumnW, au * wild * 0.7); }
        const dx = (H(i + 3, j) - H(i - 3, j)) / 6, dz = (H(i, j + 3) - H(i, j - 3)) / 6, sl = Math.sqrt(dx * dx + dz * dz);
        const rk = Math.max(rock * 0.8, smooth(0.9, 2, sl) * 0.8, smooth(30, 50, h), ro * wild * 0.3);
        if (rk > 0) { mix(PAL.rock, rk); mix(PAL.rock2, rk * smooth(20, 50, h)); }
        mix(PAL.snow, smooth(64, 80, h + (n - 0.5) * 16) * smooth(3, 1.2, sl));
        mix(PAL.sand, smooth(0.25, 0.6, sand));
        if (tall > 0.05) mix(au > 0.5 ? PAL.tallA : PAL.tall, smooth(0.2, 0.5, tall) * 0.85);
        if (path > 0.02) { mix(PAL.pathE, smooth(0.05, 0.3, path) * 0.7); mix(PAL.path, smooth(0.3, 0.6, path)); }
        mix(PAL.pave, grid[K + 8]);
        // relief: warm light, cool shadow
        const lit = clamp((dx + dz) * 0.7 / Math.sqrt(1 + sl * sl), -1, 1) * (0.3 + 0.7 * wild);
        if (lit > 0) { r += lit * 60; gg += lit * 52; bb += lit * 28; } else { r += lit * 80; gg += lit * 68; bb += lit * 40; }
        if (h > 6 && wild > 0.3) { const f = (h / 10) % 1; if (f < (sl / 10) * 1.1) { r *= 0.9; gg *= 0.9; bb *= 0.93; } }
        const ao = 0.8 + 0.2 * grid[K + 11]; r *= ao; gg *= ao; bb *= ao;
        if (grid[K + 10] > 0.05) mix(PAL.mid, smooth(0.05, 0.6, grid[K + 10]) * 0.9);
      }
      const p = (j * GW + i) * 4; D[p] = r; D[p + 1] = gg; D[p + 2] = bb; D[p + 3] = 255;
    }
    if (j % 20 === 19) yield;
  }
  lg.putImageData(img, 0, 0);
  const MS = QUALITY.low ? 1.25 : 1.75;
  const cv = canvas(Math.round(MAP.w * MS), Math.round(MAP.h * MS)), g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(lo, -0.5 * MS, -0.5 * MS, GW * MS, GH * MS);
  g.setTransform(MS, 0, 0, MS, -MAP.x0 * MS, -MAP.z0 * MS);
  g.lineCap = g.lineJoin = 'round';
  yield;
  yield* decorate(g);
  base = cv; grid = null;
}

const shadeHex = (h, k) => { const [r, g, b] = hex(h), f = (v) => Math.round(clamp(k > 1 ? v + (255 - v) * (k - 1) : v * k, 0, 255)); return `rgb(${f(r)},${f(g)},${f(b)})`; };

function tree(g, x, z, s, c, pine) {
  g.fillStyle = 'rgba(20,40,50,.28)'; g.beginPath(); g.ellipse(x + s * 0.45, z + s * 0.5, s, s * 0.8, 0, 0, 7); g.fill();
  if (pine) {
    g.fillStyle = c[0]; g.beginPath(); g.moveTo(x, z - s * 1.5); g.lineTo(x + s, z + s * 0.8); g.lineTo(x - s, z + s * 0.8); g.closePath(); g.fill();
    g.fillStyle = c[1]; g.beginPath(); g.moveTo(x, z - s * 1.5); g.lineTo(x, z + s * 0.8); g.lineTo(x - s, z + s * 0.8); g.closePath(); g.fill();
    return;
  }
  g.fillStyle = c[0]; g.beginPath(); g.arc(x, z, s, 0, 7); g.fill();
  g.fillStyle = c[1]; g.beginPath(); g.arc(x - s * 0.2, z - s * 0.22, s * 0.72, 0, 7); g.fill();
  g.fillStyle = c[2]; g.beginPath(); g.arc(x - s * 0.38, z - s * 0.4, s * 0.32, 0, 7); g.fill();
}
const TREES = {
  green: [['#46884c', '#5ea452', '#8cc664'], ['#43844f', '#58a058', '#84c46c']],
  forest: [['#24584a', '#2f7050', '#4f9060'], ['#2a5c44', '#3a7a4c', '#5c9a58']],
  autumn: [['#b8602e', '#dc8236', '#f2b25a'], ['#b88a34', '#e0ae48', '#f6d67e'], ['#a84a34', '#c8643e', '#e8945a']],
  blossom: [['#d8709a', '#f4a0c0', '#ffd6e6']],
  pine: [['#2c5e50', '#3f7c60']],
};

function deck(g, x, z, ang, hl, hw, col, edge) {
  g.save(); g.translate(x, z); g.rotate(ang);
  g.fillStyle = 'rgba(10,40,80,.3)'; g.fillRect(-hl + 0.8, -hw + 1, hl * 2, hw * 2);
  g.fillStyle = col; g.strokeStyle = edge; g.lineWidth = 0.7; g.fillRect(-hl, -hw, hl * 2, hw * 2);
  g.strokeStyle = 'rgba(90,50,20,.35)'; g.lineWidth = 0.35; g.beginPath();
  for (let i = -hl + 1.5; i < hl; i += 1.8) { g.moveTo(i, -hw); g.lineTo(i, hw); } g.stroke();
  g.strokeStyle = edge; g.lineWidth = 0.8; g.strokeRect(-hl, -hw, hl * 2, hw * 2);
  g.restore();
}

function* decorate(g) {
  const R = rng(7);
  // crisp center line over the painted paths
  g.strokeStyle = 'rgba(248,234,204,.85)';
  for (const p of [...WG.PATHS, ...TRAILS.filter((t) => t.path && t.kind !== 'hidden' && t.map !== false).map((t) => ({ w: t.path + 0.3, pts: t.pts }))]) { g.lineWidth = p.w * 1.5; g.beginPath(); p.pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); }
  // wave marks on open water
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.7;
  for (let i = 0; i < 1400; i++) {
    const x = MAP.x0 + R() * MAP.w, z = MAP.z0 + R() * MAP.h; if (at(x, z, 0) > WY - 3 || at(x + 6, z, 0) > WY - 3) continue;
    g.beginPath(); g.moveTo(x, z); g.quadraticCurveTo(x + 1.5, z - 1.2, x + 3, z); g.quadraticCurveTo(x + 4.5, z - 1.2, x + 6, z); g.stroke();
  }
  // tufts in tall grass
  for (const zn of ZONES) for (const [gx, gz, gr] of zn.grass || []) {
    g.strokeStyle = zn.autumn ? 'rgba(255,220,140,.7)' : 'rgba(170,230,120,.75)'; g.lineWidth = 0.45; g.beginPath();
    for (let i = 0; i < gr * gr * 0.5; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * gr, x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d; if (at(x, z, 4) < 0.5) continue; g.moveTo(x - 0.6, z - 0.6); g.lineTo(x, z + 0.4); g.lineTo(x + 0.6, z - 0.6); }
    g.stroke();
  }
  // waterfalls
  for (const f of FALLS) {
    g.save(); g.translate(f.x, f.z); g.rotate(Math.atan2(f.dz, f.dx));
    const w = f.width * 0.55;
    g.fillStyle = '#eafcff'; g.fillRect(-1, -w, 4, w * 2);
    g.strokeStyle = '#8fd8f0'; g.lineWidth = 0.5; g.beginPath(); for (let i = -w + 1; i < w; i += 1.6) { g.moveTo(-1, i); g.lineTo(3.5, i); } g.stroke();
    g.fillStyle = 'rgba(255,255,255,.6)'; for (let i = -w; i <= w; i += 2) { g.beginPath(); g.arc(4 + R(), i, 1.3, 0, 7); g.fill(); }
    g.restore();
  }
  // plazas and fountains
  for (const p of Object.values(WG.PLAZAS)) { g.strokeStyle = 'rgba(150,120,90,.5)'; g.lineWidth = 0.6; for (const k of [1, 0.7]) { g.beginPath(); g.arc(p.x, p.z, p.r * k, 0, 7); g.stroke(); } }
  for (const f of WG.FOUNTAINS) { g.fillStyle = '#cfc6b8'; g.beginPath(); g.arc(f.x, f.z, f.r + 0.6, 0, 7); g.fill(); g.fillStyle = '#5cc0e8'; g.beginPath(); g.arc(f.x, f.z, f.r - 0.4, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(f.x, f.z, f.r * 0.3, 0, 7); g.fill(); }
  // tunnel under Mt. Moon
  g.setLineDash([3, 4]); g.strokeStyle = 'rgba(255,250,235,.75)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(CAVES.west.x, CAVES.west.z); g.quadraticCurveTo(WG.MOON.x, WG.MOON.z + 10, CAVES.east.x, CAVES.east.z); g.stroke(); g.setLineDash([]);

  // woods
  const trees = [], step = 7.5;
  for (let z = MAP.z0, row = 0; z < MAP.z0 + MAP.h; z += step) {
  if (++row % 20 === 0) yield;
  for (let x = MAP.x0; x < MAP.x0 + MAP.w; x += step) {
    const tx = x + R() * step, tz = z + R() * step, e = at(tx, tz, 9), h = at(tx, tz, 0), fo = at(tx, tz, 5), au = at(tx, tz, 6), ro = at(tx, tz, 7);
    const roll = R(), pickI = R();
    if (e < 4 || h < 0.2 || h > 40 || at(tx, tz, 3) > 0.35 || at(tx, tz, 2) > 0.3 || at(tx, tz, 10) > 0.1) continue;
    if (Math.hypot(tx - SL.WINDMILL.x, tz - SL.WINDMILL.z) < 10 || Math.hypot(tx - WG.LEAGUE_GATE.x, tz - WG.LEAGUE_GATE.z) < 16) continue;
    const dens = (fo > 0.5 ? 0.95 : 0.6 - ro * 0.4) * smooth(0.36, 0.55, fbm(tx * 0.025, tz * 0.025, 2) + fo * 0.2);
    if (roll > dens) continue;
    const cer = Math.hypot(tx - 292, tz + 210) < 75;
    let set = au > 0.5 ? TREES.autumn : fo > 0.5 ? TREES.forest : cer && pickI < 0.55 ? TREES.blossom : TREES.green, pine = false;
    if (au < 0.5 && !cer && (pickI > 0.8 || h > 25)) { set = TREES.pine; pine = true; }
    trees.push([tx, tz, 3 + R() * 1.6, set[Math.floor(R() * set.length)], pine]);
  }
  }
  yield;
  trees.sort((a, b) => a[1] - b[1]);
  for (let i = 0; i < trees.length; i++) { tree(g, ...trees[i]); if (i % 400 === 399) yield; }
  tree(g, SL.GREAT_TREE.x, SL.GREAT_TREE.z, 8, TREES.green[0]);

  // bridges and dock
  const N = WG.NUGGET; deck(g, N.x, (N.z0 + N.z1) / 2, Math.PI / 2, (N.z0 - N.z1) / 2, N.hw, '#f0c060', '#9a6428');
  const B = SL.BRIDGE; deck(g, B.x, B.z, Math.atan2(B.dz, B.dx), B.hl, B.hw, '#c8945c', '#7a4e2c');
  const Dk = SL.DOCK; deck(g, Dk.x, (Dk.z0 + Dk.z1) / 2, Math.PI / 2, (Dk.z1 - Dk.z0) / 2, Dk.hw, '#c8945c', '#7a4e2c');

  // gates
  for (const q of [...WG.GATES, { ...SL.GATE, ry: 0 }]) { g.save(); g.translate(q.x, q.z); g.rotate(-q.ry); g.fillStyle = '#c8452e'; g.strokeStyle = '#5a2018'; g.lineWidth = 0.4; g.fillRect(-4.5, -0.8, 9, 1.6); g.strokeRect(-4.5, -0.8, 9, 1.6); g.restore(); }
  { const L = WG.LEAGUE_GATE; building(g, { x: L.x, z: L.z, ry: L.ry, w: 16, d: 8, roof: 0x8a3a4a }); }
  // windmill
  { const { x, z } = SL.WINDMILL; g.fillStyle = 'rgba(20,30,50,.3)'; g.beginPath(); g.arc(x + 1.5, z + 1.5, 4.5, 0, 7); g.fill(); g.fillStyle = '#f4ead8'; g.strokeStyle = '#5a4636'; g.lineWidth = 0.6; g.beginPath(); g.arc(x, z, 4.2, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#c8553a'; g.beginPath(); g.arc(x, z, 2.6, 0, 7); g.fill(); g.strokeStyle = '#fffaf0'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x - 5, z - 5); g.lineTo(x + 5, z + 5); g.moveTo(x + 5, z - 5); g.lineTo(x - 5, z + 5); g.stroke(); }

  for (const b of BUILDINGS) building(g, b);
  for (const c of Object.values(CAVES)) {
    g.save(); g.translate(c.x, c.z); g.rotate(-c.ry);
    g.fillStyle = '#8c8494'; g.strokeStyle = '#3a3448'; g.lineWidth = 0.7; g.beginPath(); g.ellipse(0, -2, 7, 4.5, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#1c1830'; g.beginPath(); g.ellipse(0, 0.5, 3.6, 2.6, 0, 0, 7); g.fill(); g.restore();
  }
}
function building(g, b) {
  const roof = b.kind === 'center' ? 0xe8483a : b.kind === 'mart' ? 0x3a7ee0 : b.roof ?? 0xc08060;
  g.save(); g.translate(b.x, b.z); g.rotate(-b.ry);
  const w = b.w / 2, d = b.d / 2;
  g.fillStyle = 'rgba(20,30,60,.35)'; g.fillRect(-w + 1.2, -d + 1.4, b.w, b.d);
  g.fillStyle = shadeHex(roof, 1.15); g.fillRect(-w, -d, b.w, d); g.fillStyle = shadeHex(roof, 0.82); g.fillRect(-w, 0, b.w, d);
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.4; g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.stroke();
  g.strokeStyle = '#2a2a40'; g.lineWidth = 0.6; g.strokeRect(-w, -d, b.w, b.d);
  g.fillStyle = '#fff4d8'; g.fillRect(-1, d - 0.5, 2, 1.1);
  if (b.kind === 'center' || b.kind === 'mart' || b.kind === 'gym') { g.fillStyle = b.kind === 'gym' ? '#ffd447' : '#fff'; g.beginPath(); g.arc(0, 0, 1.7, 0, 7); g.fill(); g.lineWidth = 0.4; g.stroke(); }
  g.restore();
}

/** Advance the painting a little each call so the first frame never stalls. */
export function warmMap(n = 1) {
  if (base) return true;
  job ||= paintJob();
  for (let i = 0; i < n; i++) if (job.next().done) { job = null; return true; }
  return false;
}
export function mapBase() { while (!warmMap(50)); return base; }

// ---------- cave ----------
const caveCvs = new Map(); const CV = { x0: -76, z0: -70, w: 158, h: 140, s: 3 };
function caveBase(A) {
  const dist = caveMapD(A); if (caveCvs.has(dist)) return caveCvs.get(dist);
  const W = CV.w * CV.s, H = CV.h * CV.s, caveCv = canvas(W, H); caveCvs.set(dist, caveCv); const g = caveCv.getContext('2d'), img = g.createImageData(W, H), D = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = CV.x0 + x / CV.s, wz = CV.z0 + y / CV.s, d = dist(wx, wz), n = noise(wx * 0.3, wz * 0.3), p = (y * W + x) * 4;
    let c;
    if (d < 0) { const k = smooth(0, -5, d) * 0.5 + n * 0.3; c = d > -0.5 ? [150, 160, 220] : [lerp(70, 120, k), lerp(66, 112, k), lerp(100, 150, k)]; }
    else { const k = smooth(8, 0, d); c = [lerp(16, 44, k), lerp(16, 40, k), lerp(32, 66, k)]; }
    D[p] = c[0]; D[p + 1] = c[1]; D[p + 2] = c[2]; D[p + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.setTransform(CV.s, 0, 0, CV.s, -CV.x0 * CV.s, -CV.z0 * CV.s);
  g.fillStyle = 'rgba(30,28,50,.7)';
  for (const c of A.cols) { if (dist(c.x, c.z) > 3) continue; g.beginPath(); if (c.r) g.arc(c.x, c.z, c.r, 0, 7); else g.rect(c.x - c.hw, c.z - c.hd, c.hw * 2, c.hd * 2); g.fill(); }
  return caveCv;
}

// ---------- markers ----------
export function drawArrow(g, x, y, yaw, s) {
  g.save(); g.translate(x, y); g.rotate(-yaw + Math.PI); g.lineJoin = 'round';
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = s * 0.5;
  g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.78, s * 0.8); g.lineTo(0, s * 0.38); g.lineTo(-s * 0.78, s * 0.8); g.closePath();
  g.strokeStyle = '#fffaf0'; g.lineWidth = s * 0.4; g.stroke(); g.shadowBlur = 0;
  g.fillStyle = '#ef4b3f'; g.fill();
  g.fillStyle = '#ff8a70'; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s * 0.38); g.lineTo(-s * 0.78, s * 0.8); g.closePath(); g.fill();
  g.restore();
}
export function drawMark(g, x, y, s, t = clock.t) {
  g.save(); g.translate(x, y);
  const p = (t * 0.8) % 1;
  g.strokeStyle = `rgba(255,214,110,${1 - p})`; g.lineWidth = s * 0.25; g.beginPath(); g.arc(0, 0, s * (1 + p * 1.6), 0, 7); g.stroke();
  const dia = (r) => { g.beginPath(); g.moveTo(0, -r * 1.25); g.lineTo(r, 0); g.lineTo(0, r * 1.25); g.lineTo(-r, 0); g.closePath(); };
  g.shadowColor = 'rgba(255,190,60,.9)'; g.shadowBlur = s;
  dia(s); g.fillStyle = '#ffc93c'; g.fill(); g.shadowBlur = 0; g.strokeStyle = '#3a2406'; g.lineWidth = s * 0.25; g.lineJoin = 'round'; g.stroke();
  dia(s * 0.45); g.fillStyle = '#fff8dc'; g.fill();
  g.restore();
}
function dot(g, x, y, r, c) { g.fillStyle = c; g.strokeStyle = '#16203a'; g.lineWidth = r * 0.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fill(); }
function viewCone(g, x, y, yaw, r) {
  const a = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a - 0.6, a + 0.6); g.closePath(); g.fill();
}
function trail(g, path, tx, ty, w) {
  if (!path || path.length < 2) return;
  g.save(); g.lineCap = g.lineJoin = 'round'; g.beginPath();
  path.forEach((p, i) => (i ? g.lineTo(tx(p.x), ty(p.z)) : g.moveTo(tx(p.x), ty(p.z))));
  g.setLineDash([0.1, w * 2.6]); g.lineDashOffset = -clock.t * w * 4;
  g.strokeStyle = 'rgba(60,36,6,.6)'; g.lineWidth = w * 1.7; g.stroke();
  g.strokeStyle = '#ffe08a'; g.lineWidth = w; g.stroke(); g.restore();
}

export function drawMinimap(cv) {
  const g = cv.getContext('2d'), W = cv.width, P = G.player, A = G.area, u = W / 180, k = 2.2 * u, c = W / 2;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = A.cave ? '#101020' : '#2568b4'; g.fillRect(0, 0, W, W);
  const tx = (x) => c + (x - P.x) * k, ty = (z) => c + (z - P.z) * k;
  g.imageSmoothingQuality = 'high';
  if (A.id === 'world') {
    if (warmMap(G.manual ? 999 : 1)) g.drawImage(base, tx(MAP.x0), ty(MAP.z0), MAP.w * k, MAP.h * k);
    else { g.fillStyle = '#4a8a4e'; g.fillRect(0, 0, W, W); }
  } else if (A.camp) G.campaign.drawMap(g, A, tx, ty, k, W);
  else if (A.cave && A.caveD) g.drawImage(caveBase(A), tx(CV.x0), ty(CV.z0), CV.w * k, CV.h * k);
  drawSecretPaths(g, A.id, tx, ty, k, u, { x: P.x, z: P.z, r: 45 }); drawSecretMarks(g, A.id, tx, ty, 4.5 * u, u, 0, { x: P.x, z: P.z, r: 45 });
  if (G.wp) trail(g, G.path, tx, ty, 2.6 * u);
  const vis = (x, z) => Math.abs(x - P.x) < 45 && Math.abs(z - P.z) < 45;
  for (const w of G.wilds || []) if (w.rare) rareDot(g, tx(w.x), ty(w.z), c, u); else if (vis(w.x, w.z)) dot(g, tx(w.x), ty(w.z), 2.6 * u, '#ff9a5a');
  for (const n of G.npcs || []) {
    if (!vis(n.x, n.z) || (A.camp && G.campaign.concealed?.(A, n.x, n.z))) continue;
    if (n.prop === 'item') { g.save(); g.translate(tx(n.x), ty(n.z)); g.rotate(Math.PI / 4); g.fillStyle = '#7fe8ff'; g.strokeStyle = '#16203a'; g.lineWidth = 1.5 * u; g.strokeRect(-2.6 * u, -2.6 * u, 5.2 * u, 5.2 * u); g.fillRect(-2.6 * u, -2.6 * u, 5.2 * u, 5.2 * u); g.restore(); }
    else if ((n.trainer || n.trigger) && !flag('t_' + n.id)) { drawLane(g, n, tx, ty, u); dot(g, tx(n.x), ty(n.z), 3.2 * u, '#ff4a4a'); }
    else if (n.h) dot(g, tx(n.x), ty(n.z), 2.2 * u, '#fbf6ea');
  }
  viewCone(g, c, c, G.cam.yaw, 46 * u);
  drawArrow(g, c, c, P.yaw, 8.5 * u);
  if (G.wp) { let x = tx(G.wp.x) - c, y = ty(G.wp.z) - c; const d = Math.hypot(x, y), m = c - 13 * u; if (d > m) { x *= m / d; y *= m / d; } drawMark(g, c + x, c + y, 6 * u); }
}

// ---------- full map ----------
export const worldPos = () => { const A = G.area; return A.id === 'world' ? G.player : A.cave ? WG.MOON : A.out || WG.MOON; };
export function objectivePos(o) {
  if (!o || o.free) return null;
  return o.area === 'world' ? o : o.area === 'cave' ? WG.MOON : BUILDINGS.find((b) => b.to === o.area) || null;
}
// Label anchors chosen to sit clear of the routes.
const LABELS = {
  pallet: [62, 160], route1: [34, 122], viridian: [86, 18], route22: [-70, 40], route2: [34, -36], forest: [-4, -90],
  pewter: [-10, -238], route3: [86, -228], moonfoot: [118, -170], route4: [240, -190], cerulean: [318, -168], route24: [352, -272], route25: [300, -336],
};
const VIEW = { x0: -155, z0: -385, w: 570, h: 610 };

export class MapView {
  constructor(cv, { travel = [], onHover, onPick } = {}) {
    this.cv = cv; this.g = cv.getContext('2d'); this.travel = travel; this.focus = null; this.hover = null; this.sel = null;
    this.zoom = this.tz = 1; this.cx = this.tcx = VIEW.x0 + VIEW.w / 2; this.cz = this.tcz = VIEW.z0 + VIEW.h / 2;
    mapBase(); Object.assign(this, { onHover, onPick, labels: LABELS }); cv.view = this;
    let drag = null, moved = 0;
    cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; moved = 0; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect(), s = cv.width / r.width / this.scale;
      if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; moved += Math.abs(dx) + Math.abs(dy); drag = [e.clientX, e.clientY]; this.tcx -= dx * s; this.tcz -= dy * s; this.clampView(); this.cx = this.tcx; this.cz = this.tcz; return; }
      const [x, z] = this.toWorld(e); const zn = this.zoneAt(x, z); if (zn !== this.hover) { this.hover = zn; onHover?.(zn); }
    });
    cv.addEventListener('pointerup', (e) => { drag = null; if (moved < 6) { const [x, z] = this.toWorld(e); onPick?.(this.zoneAt(x, z), x, z); } });
    cv.addEventListener('pointerleave', () => { this.hover = null; onHover?.(null); });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const [x, z] = this.toWorld(e); this.zoomBy(Math.exp(-e.deltaY * 0.0015), x, z); }, { passive: false });
  }
  get fit() { return Math.min(this.cv.width / VIEW.w, this.cv.height / VIEW.h); }
  get scale() { return this.fit * this.zoom; }
  toWorld(e) { const r = this.cv.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * this.cv.width, py = ((e.clientY - r.top) / r.height) * this.cv.height; return [this.cx + (px - this.cv.width / 2) / this.scale, this.cz + (py - this.cv.height / 2) / this.scale]; }
  zoneAt(x, z) {
    if (Math.hypot((x - WG.MOON.x) / 1, (z - WG.MOON.z) / 1.6) < 22) return WG.ZONE.cave;
    const zn = WG.zoneAt(x, z); return WG.zoneDist(zn, x, z) < zn.w + 10 || trailDist(x, z) < 6 ? zn : null;
  }
  zoomBy(f, x = this.tcx, z = this.tcz) {
    const nz = clamp(this.tz * f, 1, 4), k = 1 - this.tz / nz;
    this.tcx += (x - this.tcx) * k; this.tcz += (z - this.tcz) * k; this.tz = nz; this.clampView();
  }
  center(x, z, zoom = Math.max(this.tz, 2.2)) { this.tz = zoom; this.tcx = x; this.tcz = z; this.clampView(); }
  clampView() {
    const s = this.fit * this.tz, hw = this.cv.width / 2 / s, hh = this.cv.height / 2 / s;
    const cl = (v, lo, hi, mid) => (lo > hi ? mid : clamp(v, lo, hi));
    this.tcx = cl(this.tcx, MAP.x0 + hw, MAP.x0 + MAP.w - hw, VIEW.x0 + VIEW.w / 2);
    this.tcz = cl(this.tcz, MAP.z0 + hh, MAP.z0 + MAP.h - hh, VIEW.z0 + VIEW.h / 2);
  }
  draw(dt) {
    const cv = this.cv, g = this.g, dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.max(64, Math.round(cv.clientWidth * dpr)), H = Math.max(64, Math.round(cv.clientHeight * dpr));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; this.clampView(); }
    const e = 1 - Math.exp(-10 * dt); this.zoom += (this.tz - this.zoom) * e; this.cx += (this.tcx - this.cx) * e; this.cz += (this.tcz - this.cz) * e;
    const s = this.scale, u = Math.max((Math.min(W, H) / 600) * 1.0 + 0.15 * dpr, (this.minU || 0) * dpr), t = clock.t;
    const tx = (x) => W / 2 + (x - this.cx) * s, ty = (z) => H / 2 + (z - this.cz) * s;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2c5a48'; g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(base, tx(MAP.x0), ty(MAP.z0), MAP.w * s, MAP.h * s);

    // highlight
    const hz = this.sel || this.hover;
    if (hz) {
      g.save(); g.lineCap = g.lineJoin = 'round'; g.beginPath();
      if (hz.id === 'cave') g.ellipse(tx(WG.MOON.x), ty(WG.MOON.z), 20 * s, 34 * s, 0, 0, 7);
      else if (hz.pts.length === 1) g.arc(tx(hz.pts[0][0]), ty(hz.pts[0][1]), hz.w * s, 0, 7);
      else hz.pts.forEach((p, i) => (i ? g.lineTo(tx(p[0]), ty(p[1])) : g.moveTo(tx(p[0]), ty(p[1]))));
      if (hz.id === 'cave' || hz.pts.length === 1) { g.fillStyle = 'rgba(255,240,190,.16)'; g.fill(); g.setLineDash([6 * u, 5 * u]); g.strokeStyle = 'rgba(255,240,190,.9)'; g.lineWidth = 2 * u; g.stroke(); }
      else { g.strokeStyle = 'rgba(255,240,190,.22)'; g.lineWidth = Math.max(hz.w, 6) * 2 * s; g.stroke(); }
      g.restore();
    }
    drawSecretPaths(g, 'world', tx, ty, s, u);
    if (G.area.id === 'world' && G.wp) trail(g, G.path, tx, ty, 3.2 * u);

    // vignette
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(10,16,36,0)'); vg.addColorStop(1, 'rgba(10,16,36,.5)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);

    drawSecretMarks(g, 'world', tx, ty, 6 * u, u, (this.zoom - 1.5) * 3);
    // travel points
    for (const b of this.travel) {
      const x = tx(b.x), y = ty(b.z), on = this.focus === b.to, r = (on ? 11 : 8) * u;
      if (on) { const p = (t * 1.2) % 1; g.strokeStyle = `rgba(255,255,255,${1 - p})`; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(x, y, r + p * 16 * u, 0, 7); g.stroke(); }
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6 * u; g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
      g.fillStyle = '#ef4b3f'; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill();
      g.strokeStyle = '#16203a'; g.lineWidth = 2 * u; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * 0.35, 0, 7); g.fill(); g.stroke();
    }
    // labels
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const label = (txt, x, y, town, on) => {
      x = tx(x); y = ty(y); if (x < -100 || y < -30 || x > W + 100 || y > H + 30) return;
      if (town) {
        g.font = `700 ${Math.round(17 * u)}px "HD Serif", Georgia, serif`;
        const w = g.measureText(txt).width + 22 * u, h = 22 * u;
        g.fillStyle = on ? 'rgba(251,246,234,.96)' : 'rgba(14,22,44,.78)'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
        g.strokeStyle = 'rgba(246,207,114,.8)'; g.lineWidth = 1.2 * u; g.stroke();
        g.fillStyle = on ? '#16203a' : '#fff6e0'; g.fillText(txt, x, y + u);
      } else {
        g.font = `italic 700 ${Math.round(14.5 * u)}px "HD Serif", Georgia, serif`;
        g.strokeStyle = 'rgba(12,20,40,.85)'; g.lineWidth = 4 * u; g.strokeText(txt, x, y);
        g.fillStyle = on ? '#ffd970' : '#fffaf0'; g.fillText(txt, x, y);
      }
    };
    for (const zn of ZONES) { const q = LABELS[zn.id] || zn.pts[zn.pts.length >> 1]; label(zn.name, q[0], q[1], zn.town, hz === zn); }
    label('Mt. Moon', WG.MOON.x - 8, WG.MOON.z - 78, true, hz === WG.ZONE.cave);

    const o = objectivePos(G.objective); if (o) drawMark(g, tx(o.x), ty(o.z), 9 * u, t);
    const p = worldPos();
    if (G.area.id === 'world') viewCone(g, tx(p.x), ty(p.z), G.cam.yaw, 50 * u);
    drawArrow(g, tx(p.x), ty(p.z), G.area.id === 'world' ? G.player.yaw : Math.PI, 11 * u);
    this.compass(g, W - 40 * u, H - 40 * u, 22 * u);
  }
  compass(g, x, y, r) {
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(14,22,44,.6)'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(246,207,114,.8)'; g.lineWidth = r * 0.06; g.stroke();
    for (let i = 0; i < 4; i++) { g.rotate(i ? Math.PI / 2 : 0); g.fillStyle = i ? '#fbf6ea' : '#ef4b3f'; g.beginPath(); g.moveTo(0, -r * 0.85); g.lineTo(r * 0.2, 0); g.lineTo(-r * 0.2, 0); g.fill(); }
    g.restore();
  }
}
