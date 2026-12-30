import * as THREE from 'three';
import { lerp } from '../../../../core.js';
import { Kit, FX, mix, mul, chamferRect, curve, sag, roundRect } from '../../../town/kit.js';
import { mesh, windDepth } from '../../../town/mat.js';
import { SignAtlas } from '../../../town/tex.js';
import { PAL as TP, stone, lantern, gableRoof, gableFill, label, coneRoof } from '../../../town/parts.js';
import { crate, barrel, flag, clothPanel, woodpile } from '../../../town/props.js';
import { lin, V, ST, tube, TILE, TAU } from './geo.js';
import { PAL } from './mats.js';
import { clump, hang } from './grove.js';
import { BARK, frond, shroom, mound } from './floor.js';

// Hand-built places: the entrance gate, the bug catcher's camp and trail furniture.
// Built with the town kit on their own materials so they dissolve in front of the camera.

const HP = Math.PI / 2;
const WOOD = 0x9c6c46, DARK = 0x704630, LIGHT = 0xc49060, GREEN = 0x3f7a52;

export function makeWorks(ctx, M, env) {
  const { area, F } = ctx, { glows, smoke, clear, chunks } = env;
  const atlas = new SignAtlas(2048, 1024), T = new Kit(1), W = new Kit(2), list = [], cache = {};
  const root = new THREE.Group(); root.name = 'forest-works'; root.userData.noReflect = true;
  let shared = null;
  return {
    root,
    /** Build in a local frame at (x,z). With `merge`, geometry joins one shared mesh. */
    at(x, z, ry, fn, far = 170, merge = false) {
      const y = F.height(x, z), K = merge ? (shared ||= new Kit(77)) : new Kit(list.length * 13 + 5), c = Math.cos(ry), s = Math.sin(ry);
      const wx = (a, b) => x + a * c + b * s, wz = (a, b) => z - a * s + b * c, G = chunks.get(x, z);
      K.push(x, y, z, ry); W.push(x, y, z, ry);
      const C = {
        K, W, wx, wz, y, G, R: K.R,
        w: (a, b, d) => K.world(a, b, d),
        dir: (a, d) => V(a * c + d * s, 0, -a * s + d * c),
        gy: (a, b) => F.height(wx(a, b), wz(a, b)) - y,
        ok: (a, b, r) => clear(wx(a, b), wz(a, b), r),
        circ: (a, b, r, tall = 0) => area.circ(wx(a, b), wz(a, b), r, tall),
        rect: (a, b, hw, hd, r = 0, tall = 0) => area.rect(wx(a, b), wz(a, b), hw, hd, ry + r, tall),
        take: (a, b, r) => ctx.take(wx(a, b), wz(a, b), r),
        label(text, lx, ly, lz, w, h, o, px = 128) { T.M.copy(K.M); T.NM.copy(K.NM); label(T, (cache[text + w] ||= atlas.add(text, w / h, o, px)), lx, ly, lz, w, h); },
        glow(lx, ly, lz, r = 1.4, k = 0.35, col = 0xffa850, flicker = 0) { const p = K.world(lx, ly, lz); glows.push({ x: p.x, y: p.y, z: p.z, r, k, c: lin(col), flicker }); },
        smoke(lx, ly, lz) { smoke.push(K.world(lx, ly, lz)); },
        leaves(lx, ly, lz, rx, ry2, pal = PAL.mid, o = {}) { const p = K.world(lx, ly, lz), q = { size: Math.max(0.6, rx * 1.1), sw: 0.04, ...o }; G.L.use(pal); clump(G.L, K.R, p, rx, ry2, q); G.l.use(pal); clump(G.l, K.R, p, rx, ry2, { ...q, lod: 1 }); },
        ivy(lx, ly, lz, nx, nz, sz = 0.8) { const p = K.world(lx, ly, lz), d = C.dir(nx, nz); G.L.use(PAL.ivy); G.L.card(p.x, p.y, p.z, d.x, 0.4, d.z, sz, K.R() * 6, TILE.ivy, K.R(), 0.02, 0.9, 0.06); },
        bloom(lx, ly, lz, col, sz = 0.45) { const p = K.world(lx, ly, lz); G.L.use(0, col); G.L.card(p.x, p.y, p.z, 0, 1, 0, sz, K.R() * 6, TILE.bloom, K.R(), 0.03, 1, 0.2); },
        hang(lx, ly, lz, w, h, kind) { hang(G.L, K.R, K.world(lx, ly, lz), w, h, kind, 0.05); },
        fern(lx, ly, lz, n = 7, len = 1) { const p = K.world(lx, ly, lz); G.L.use(PAL.under); for (let i = 0; i < n; i++) frond(G.L, K.R, p.x, p.y, p.z, (i / n) * TAU + K.R(), len * (0.8 + K.R() * 0.4), 1.1, 1.8, 4); },
        root(pts, r0, r1, col = BARK[1]) { G.S.set(col, ST.bark, 0.5); G.s.set(col, ST.bark, 0.5); const P = pts.map((p) => K.world(...p)), rad = (t) => lerp(r0, r1, t), attr = (t, a, b, d, ny, m, st) => { st.moss = 0.55; }; tube(G.S, P, rad, { seg: pts.length * 4, sides: 9, attr, seed: K.R(), shape: (t, a) => 1 + 0.08 * Math.sin(a * 3 + t * 10) }); tube(G.s, P, rad, { seg: pts.length, sides: 5, attr }); },
        put(a, b, r, f) { const g = C.gy(a, b); K.push(a, g, b, r); W.push(a, g, b, r); f(K); K.pop(); W.pop(); },
      };
      fn(C); W.pop(); K.pop();
      if (!merge && K.n) { const m = mesh(K, M.prop); m.matrixAutoUpdate = false; m.name = 'forest-works'; root.add(m); list.push({ m, far }); }
    },
    finish() {
      const add = (m, far) => { m.matrixAutoUpdate = false; m.name = 'forest-works'; root.add(m); list.push({ m, far }); };
      if (shared && shared.n) add(mesh(shared, M.prop), 120);
      if (T.n) add(mesh(T, M.sign(atlas.texture()), { cast: false }), 140);
      if (W.n) { const m = mesh(W, M.cloth); m.customDepthMaterial = windDepth(); add(m, 160); }
      return (cam) => { for (const { m, far } of list) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(cam) - s.radius < far; } };
    },
  };
}

function logPost(K, x, y, z, r, h, col = WOOD, seg = 12) {
  K.mat(K.vary(col, 0.06), 'wood');
  K.lathe(x, y, z, [[r * 1.12, 0, 0.7], [r * 1.02, h * 0.2, 0.95], [r * 0.95, h * 0.6], [r * 0.9, h - r * 0.1], [r * 0.8, h], [0, h]], seg);
}
function lashing(K, x, y, z, r, n = 3) {
  K.mat(TP.rope, 'rope');
  for (let i = 0; i < n; i++) K.lathe(x, y + i * 0.09, z, [[r, 0, 0.8], [r + 0.05, 0.045], [r, 0.09, 0.8]], 12);
}
function paperLantern(C, x, y, z, s = 1, col = 0xffb050, glow = 0.3) {
  const { K } = C;
  K.mat(col, 'plain', FX.glow); K.lathe(x, y - 0.3 * s, z, [[0.1 * s, 0, 0.7], [0.2 * s, 0.1 * s, 0.85], [0.24 * s, 0.3 * s, 1], [0.2 * s, 0.5 * s, 0.85], [0.1 * s, 0.6 * s, 0.7]], 10);
  K.mat(0x4a3028, 'wood'); K.cyl(x, y + 0.28 * s, z, 0.12 * s, 0.12 * s, 0.06 * s, 8); K.cyl(x, y - 0.34 * s, z, 0.12 * s, 0.12 * s, 0.06 * s, 8, { bottom: true });
  for (const k of [-0.12, 0.12]) K.lathe(x, y + k * s, z, [[0.235 * s, -0.012 * s], [0.245 * s, 0], [0.235 * s, 0.012 * s]], 10);
  K.mat(0xd84a3a, 'cloth'); K.cyl(x, y - 0.55 * s, z, 0.04 * s, 0.015 * s, 0.22 * s, 5);
  if (glow) C.glow(x, y, z, 1.5 * s, glow, col);
}
function leafShape(l, w = 0.28) {
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([Math.sin(t * Math.PI) ** 0.8 * l * w, t * l]); }
  for (let i = 9; i > 0; i--) pts.push([-pts[i][0], pts[i][1]]);
  return pts;
}
function crest(K, x, y, z, s) {
  K.push(x, y, z, 0, 0, 0, s);
  for (const [a, l, c] of [[0.85, 1.0, 0x4f9a48], [-0.85, 1.0, 0x4f9a48], [0.42, 1.25, 0x6ab04a], [-0.42, 1.25, 0x6ab04a], [0, 1.5, 0x92cc50]]) {
    K.push(0, 0, a ? (Math.abs(a) > 0.5 ? -0.06 : 0) : 0.06, 0, 0, a);
    K.mat(c, 'plain', FX.gloss); K.extrude(leafShape(l), -0.05, 0.05, { b: 0.03 });
    K.mat(0xf0d878, 'plain', FX.gloss); K.box(0, l * 0.42, 0, 0.05, l * 0.8, 0.14, { b: 0.01 });
    K.pop();
  }
  K.pop();
}
function stones(K, x, z, r, rows, n, y0 = -0.1) {
  K.mat(0x6e6a60, 'stone'); K.cyl(x, y0 - 0.8, z, r, r * 0.94, rows * 0.36 + 0.8, 14);
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
    const a = ((j + (i % 2) * 0.5) / n) * TAU, rr = r * (1 - (0.06 * i) / rows);
    K.push(x + Math.sin(a) * rr, 0, Math.cos(a) * rr, a); stone(K, 0, y0 + 0.18 + i * 0.36, ((TAU * rr) / n) * 0.98, 0.34, 0.14, K.pick([0xb8b0a0, 0xa8a698, 0xc4b8a0, 0x98a088, 0x8fa07a])); K.pop();
  }
}

// ---------------- entrance gate ----------------
export function gateSeat(G, g, half = 4.7) {
  // Shift along the gate's axis until both piers stand clear of the path.
  const c = Math.cos(g.ry), s = Math.sin(g.ry);
  let off = 0, best = -1e9;
  for (let o = -3; o <= 3; o += 0.25) {
    const d = Math.min(...[-1, 1].map((k) => G.pathDist(g.x + (o + k * half) * c, g.z - (o + k * half) * s))) - Math.abs(o) * 0.05;
    if (d > best) { best = d; off = o; }
  }
  return { x: g.x + off * c, z: g.z - off * s, ry: g.ry, half };
}

export function buildGate(works, seat, text) {
  const { half, ry } = seat;
  works.at(seat.x, seat.z, ry, (C) => {
    const { K, W, R } = C, top = 6.2, D = 0.9;
    for (const sd of [-1, 1]) {
      const x = sd * half;
      // fieldstone footing carrying a pair of log columns
      K.push(x, 0, 0, 0, 0, 0, [1, 1, 1.5]); stones(K, 0, 0, 1.0, 4, 12); K.mat(0xc8bca4, 'stone'); K.lathe(0, 1.3, 0, [[0.95, 0], [1.08, 0.05], [1.08, 0.22], [1.0, 0.28], [0, 0.28]], 16); K.pop();
      for (const f of [-1, 1]) {
        logPost(K, x, 1.5, f * D, 0.36, top - 1.2, WOOD, 14);
        lashing(K, x, 2.1, f * D, 0.36, 3); lashing(K, x, 4.7, f * D, 0.34, 3);
        K.mat(DARK, 'wood');
        K.sweep(curve([[x, 4.3, f * D], [x - sd * 0.35, 5.1, f * D], [x - sd * 1.0, 5.75, f * D], [x - sd * 1.8, 6.05, f * D]], 8), chamferRect(0.26, 0.26, 0.05), { up: [0, 0, 1] });
        K.beam([x, 5.2, f * D], [x, 6.5, f * (D + 0.9)], 0.2, 0.2);
        // lantern on a curled bracket
        K.mat(TP.iron, 'plain', FX.gloss); K.tube(curve([[x, 3.6, f * (D + 0.3)], [x, 4.05, f * (D + 0.7)], [x, 4.0, f * (D + 1.1)], [x, 3.85, f * (D + 1.15)]], 8), 0.04, 5);
        lantern(K, x, 3.45, f * (D + 1.15), 1.7); C.glow(x, 3.45, f * (D + 1.15), 1.8, 0.35);
      }
      K.mat(DARK, 'wood');
      for (const y of [2.6, 4.2, 5.6]) K.box(x, y, 0, 0.24, 0.24, D * 2);
      K.beam([x, 2.6, -D], [x, 4.2, D], 0.16, 0.16); K.beam([x, 4.2, D], [x, 5.6, -D], 0.16, 0.16);
      C.rect(x, 0, 1.05, 1.55, 0, 6); C.take(x, 0, 2.6);
      // living roots grip the piers
      C.root([[x + sd * 2.8, -0.8, 0.8], [x + sd * 1.6, 0.4, 0.4], [x + sd * 1.05, 1.6, -0.1], [x + sd * 0.5, 3.0, 0.3], [x + sd * 0.3, 4.4, -0.3], [x + sd * 0.45, 6.2, 0.2]], 0.6, 0.12);
      C.root([[x + sd * 2.0, -0.8, -2.0], [x + sd * 1.2, 0.5, -1.5], [x + sd * 0.6, 1.8, -1.35], [x + sd * 0.42, 3.2, -1.1], [x + sd * 0.4, 4.6, -0.4]], 0.45, 0.1, BARK[2]);
      C.root([[x + sd * 1.6, -0.6, 2.4], [x + sd * 1.0, 0.4, 1.7], [x + sd * 0.6, 1.6, 1.4], [x + sd * 0.45, 2.8, 1.15], [x + sd * 0.5, 3.8, 0.6]], 0.38, 0.08, BARK[0]);
      C.circ(x + sd * 1.4, 0.2, 0.9);
      for (let i = 0; i < 18; i++) { const t = i / 18, y = 1.0 + t * 5, a = t * 7 + sd; C.ivy(x + sd * (0.5 + 0.3 * Math.cos(a)), y, Math.sin(a) * 1.3, sd * 0.6, Math.sin(a), 1.1 - t * 0.4); }
      C.leaves(x + sd * 1.9, 0.6, 1.6, 1.1, 0.75, PAL.under); C.leaves(x + sd * 2.0, 0.6, -1.4, 1.0, 0.7, PAL.mid);
      for (let i = 0; i < 7; i++) C.bloom(x + sd * (1.3 + R() * 1.2), 0.9 + R() * 0.5, 1.7 + R() * 0.8, i % 2 ? 0xffffff : 0xffd860);
      C.fern(x + sd * 0.8, 2.3, 0.2, 7, 1.2); C.fern(x + sd * 0.6, 4.6, 0.1, 6, 1.1);
      C.leaves(x + sd * 1.3, 8.0, 0, 1.5, 0.9, PAL.mid);
      // banner
      K.mat(DARK, 'wood'); K.rod([x, 5.5, D + 0.3], [x - sd * 1.5, 5.5, D + 0.45], 0.05, 0.05, 6);
      W.push(x - sd * 0.95, 5.45, D + 0.45, 0); clothPanel(W, 0.8, 1.7, GREEN, { stripes: [0xf0c060, GREEN, GREEN, GREEN, GREEN, 0xf0c060, GREEN], nv: 7, amp: 0.15, shape: (v) => (v > 0.85 ? 1 - (v - 0.85) * 4 : 1) }); W.pop();
      // split-rail fence leading outward
      let prev = [x + sd * 2.2, 0];
      for (let i = 1; i <= 4; i++) {
        const px = x + sd * (2.2 + i * 1.9), pz = -i * 0.5;
        if (!C.ok(px, pz, 0.3)) break;
        const y = C.gy(px, pz), y0 = C.gy(...prev);
        logPost(K, px, y - 0.4, pz, 0.15, 1.65, i % 2 ? WOOD : DARK, 8);
        K.mat(K.vary(LIGHT, 0.1), 'wood'); for (const h of [0.5, 0.95]) K.rod([prev[0], y0 + h, prev[1]], [px, y + h + K.rnd(-0.04, 0.04), pz], 0.07, 0.07, 6);
        C.rect((prev[0] + px) / 2, (prev[1] + pz) / 2, 1.0, 0.15, Math.atan2(-(pz - prev[1]), px - prev[0]));
        C.take(px, pz, 1.0);
        if (i % 2) { C.leaves(px - sd * 0.9, y + 0.4, pz + 0.6, 0.8, 0.55, PAL.under); C.bloom(px - sd * 0.9, 0.9 + y, pz + 1.0, 0xfff4e0); }
        else C.fern(px - sd * 0.9, y, pz + 0.5);
        prev = [px, pz];
      }
    }
    // lintels
    const lift = (x) => top + 0.4 * (1 - (x / 6.4) ** 2);
    for (const f of [-1, 1]) {
      K.mat(WOOD, 'wood'); K.sweep(Array.from({ length: 17 }, (_, i) => { const x = -6.3 + i * 0.7875; return [x, lift(x) + 0.25 * (Math.abs(x) / 6.3) ** 6, f * D]; }), chamferRect(0.42, 0.5, 0.08));
      K.mat(GREEN, 'wood'); K.box(0, 6.85, f * D, 10.6, 0.3, 0.5, { b: 0.05 });
      K.mat(0xe8d8b0, 'plaster'); K.box(0, 6.6, f * D, 9.6, 0.4, 0.2, { b: 0 });
      K.mat(DARK, 'wood'); for (let i = -5; i <= 5; i++) K.box(i * 0.95, 6.6, f * D, 0.18, 0.5, 0.32, { b: 0.03 });
    }
    K.mat(DARK, 'wood'); for (let i = -3; i <= 3; i++) K.box(i * 1.6, 6.95, 0, 0.26, 0.26, 3.6, { b: 0.04 });
    const roof = { col: 0x4a7a50, alt: 0x7c9a48, trim: 0x7a4c32, under: 0xa8784c, barge: 0xd8b888, ridge: 0x5a3a2a, arch: 0.06, tw: 0.55, step: 0.4 };
    gableRoof(K, { ...roof, hl: 5.6, hd: 1.6, y: 7.1, rise: 1.6, over: 0.8, gover: 0.8, thick: 0.22, flare: 0.5, sagY: 0.35 });
    K.mat(0x8a5a38, 'boards'); K.push(0, 0, 0, HP); K.extrude([[-1.6, 7.05], [1.6, 7.05], [0, 8.6]], -5.5, 5.5, { b: 0 }); K.pop();
    K.mat(0xa8784c, 'planks'); K.box(0, 7.08, 0, 11, 0.08, 3.2, { b: 0 });
    // cross gable with the crest
    K.push(0, 0, 0, HP);
    const PR = gableRoof(K, { ...roof, hl: 1.7, hd: 1.7, y: 7.25, rise: 2.0, over: 0.4, gover: 0.5, thick: 0.18, flare: 0.45, sagY: 0, rafters: false });
    K.pop();
    for (const f of [0, Math.PI]) {
      K.push(0, 0, 0, f); K.push(0, 0, 1.75);
      K.mat(0xefe0c0, 'plaster'); gableFill(K, PR, 1.7, 7.25, 1.75);
      K.mat(DARK, 'wood'); K.box(0, 7.2, 0.05, 3.7, 0.26, 0.26);
      crest(K, 0, 7.4, 0.12, 0.85);
      K.pop(); K.pop();
    }
    // moss and growth on the roof
    for (let i = 0; i < 10; i++) { const x = (i % 2 ? 1 : -1) * (2.6 + R() * 3), f = i % 4 < 2 ? 1 : -1, zz = 0.6 + R() * 1.4, p = C.w(x, 8.75 - zz * 0.85 - 0.2, f * zz); mound(C.G.S, R, p.x, p.z, 0.5 + R() * 0.4, 0.25, 0, p.y); }
    for (let i = 0; i < 8; i++) { const x = (i < 4 ? -1 : 1) * (3.0 + (i % 4) * 0.9), f = i % 2 ? 1 : -1; C.hang(x, 7.0, f * 2.35, 1.2, 0.8 + R() * 0.9, i % 3 ? 'vine' : 0xd0b0ff); }
    C.fern(-4.2, 8.4, 0.3, 7, 1.1); C.fern(3.6, 8.4, -0.3, 7, 1.0);
    K.mat(TP.brass, 'plain', FX.gloss); K.lathe(0, 9.4, 0, [[0.2, 0], [0.25, 0.25], [0.08, 0.5], [0, 1.1]], 10);
    // sign board
    const sw = 5.2, sh = 1.1, sy = 5.35;
    K.push(0, sy, 0); K.mat(DARK, 'wood'); K.extrude(roundRect(sw + 0.44, sh + 0.4, 0.35, 4), -0.13, 0.13, { b: 0.06 });
    K.mat(TP.brass, 'plain', FX.gloss); for (const a of [-1, 1]) for (const b of [-1, 1]) K.ball(a * (sw / 2 + 0.08), b * (sh / 2 + 0.06), 0, 0.07, 0.07, 0.17, 6, 4);
    K.pop();
    K.mat(TP.iron, 'plain', FX.gloss); for (const sd of [-1, 1]) for (const f of [-1, 1]) K.rod([sd * 1.9, sy + 0.7, 0], [sd * 1.9, lift(1.9), f * D], 0.03, 0.03, 4);
    const o = { bg: '#2c6448', fg: '#fff3d6', edge: '#f0c060' };
    C.label(text, 0, sy, 0.14, sw, sh, o, 200);
    K.push(0, 0, 0, Math.PI); C.label(text, 0, sy, 0.14, sw, sh, o, 200); K.pop();
    for (const sd of [-1, 1]) { K.mat(TP.rope, 'rope'); K.rod([sd * 3.6, 7.0, -0.3], [sd * 3.6, 5.4, -0.3], 0.02, 0.02, 4); paperLantern(C, sd * 3.6, 5.05, -0.3, 1.1); }
    C.take(0, 0, 3);
  }, 280);
}

// ---------------- camp ----------------
function tent(C, A, B, trim) {
  const { K } = C, w = 1.8, h = 2.5, d = 2.0;
  const side = (sd, u, v) => { const sg = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.14, ridge = 0.08 * Math.sin(u * Math.PI); return [sd * (w * Math.pow(v, 1.15) - sg), h * (1 - v) - sg - ridge * (1 - v) - 0.05, (u * 2 - 1) * d, 0.78 + 0.28 * (1 - v)]; };
  for (const sd of [-1, 1]) {
    K.mat(A, 'cloth', FX.cloth);
    K.cells(8, 6, (u, v) => side(sd, u, v), (i, j) => (j === 5 ? trim : j === 4 ? B : i % 2 ? A : mix(A, B, 0.18)), { two: true });
    // scalloped valance
    K.mat(trim, 'cloth', FX.cloth);
    K.grid(16, 1, (u, v) => [sd * u * w * 0.75, h * (1 - u * 0.72) - v * (0.22 + 0.1 * Math.abs(Math.sin(u * 25))), d + 0.04], { two: true });
  }
  K.mat(mul(A, 0.85), 'cloth', FX.cloth);
  K.grid(4, 4, (u, v) => [(u * 2 - 1) * w * Math.pow(v, 1.15), h * (1 - v) - 0.05, -d + 0.02], { two: true });
  for (const sd of [-1, 1]) {
    K.mat(B, 'cloth', FX.cloth);
    K.grid(4, 6, (u, v) => { const open = 0.15 + 0.55 * Math.sin(Math.min(1, v * 1.3) * 1.57) * (v > 0.7 ? 1 + (v - 0.7) : 1); const edge = w * Math.pow(v, 1.15); return [sd * Math.max(0, edge - u * open * v * 1.2), h * (1 - v) - 0.05, d + u * 0.3 * v]; }, { two: true });
    K.mat(trim, 'cloth'); K.ball(sd * 1.05, 0.8, d + 0.15, 0.12, 0.06, 0.12, 6, 4);
  }
  K.mat(0x6a5a48, 'cloth'); K.box(0, 0.0, 0, w * 1.9, 0.1, d * 1.95, { b: 0 });
  K.mat(0xc85a4a, 'gingham'); K.box(0.6, 0.14, -0.3, 0.9, 0.18, 2.1, { b: 0.08 }); K.mat(0xfff4e0, 'cloth'); K.ball(0.6, 0.3, -1.1, 0.34, 0.12, 0.22, 8, 4);
  K.mat(0x4a7ab0, 'cloth'); K.rod([-1.1, 0.25, -1.3], [-0.3, 0.25, -1.3], 0.2, 0.2, 8, { bottom: true });
  K.mat(WOOD, 'wood'); for (const f of [-1, 1]) K.rod([0, -0.2, f * (d + 0.05)], [0, h + 0.3, f * (d + 0.05)], 0.055, 0.045, 6);
  K.rod([0, h, -d - 0.25], [0, h, d + 0.25], 0.045, 0.045, 6);
  K.mat(TP.rope, 'rope');
  for (const f of [-1, 1]) K.rod([0, h + 0.15, f * d], [0, 0, f * (d + 1.2)], 0.015, 0.015, 3);
  for (const sd of [-1, 1]) for (const f of [-0.8, 0.8]) K.rod([sd * w * 0.6, h * 0.38, f * d], [sd * (w + 0.6), 0, f * d * 1.1], 0.015, 0.015, 3);
  K.mat(WOOD, 'wood'); K.rod([0, h, d + 0.05], [0, h + 0.9, d + 0.05], 0.025, 0.02, 4);
  C.W.push(0, h + 0.7, d + 0.05, 0.4); flag(C.W, 0.9, 0.4, trim, { pennant: true, amp: 0.25 }); C.W.pop();
  // awning
  K.mat(B, 'cloth', FX.cloth);
  K.cells(6, 2, (u, v) => [(u * 2 - 1) * (0.5 + v * 0.9), h - 0.35 - v * 0.45 - Math.sin(u * Math.PI) * 0.08, d + v * 1.5], (i) => (i % 2 ? B : A), { two: true });
  K.mat(WOOD, 'wood'); for (const sd of [-1, 1]) K.rod([sd * 1.4, -0.1, d + 1.5], [sd * 1.4, h - 0.75, d + 1.5], 0.035, 0.03, 5);
  paperLantern(C, 0, 1.55, 0.2, 0.8, 0xffb050, 0.35);
}

function bellTent(C) {
  const { K } = C, r = 1.6;
  K.mat(0x5a98c8, 'cloth', FX.cloth);
  const prof = (v) => (v < 0.3 ? [r, (v / 0.3) * 0.8 - 0.1] : [r * (1 - (v - 0.3) / 0.7) ** 1.2 + 0.03, 0.7 + ((v - 0.3) / 0.7) * 2.0]);
  K.cells(12, 6, (u, v) => { const a = u * TAU, [rr, y] = prof(v); return [Math.cos(a) * rr, y, Math.sin(a) * rr, 0.8 + v * 0.3]; }, (i, j) => (j === 2 ? 0xf0c060 : i % 2 ? 0x5a98c8 : 0xf4ecd8), { flip: true });
  K.mat(0x34405a, 'cloth'); K.grid(2, 3, (u, v) => { const [rr, y] = prof(v * 0.55); return [(u - 0.5) * 0.9 * (1 - v * 0.9), y, rr + 0.03]; });
  K.mat(WOOD, 'wood'); K.rod([0, 2.5, 0], [0, 3.3, 0], 0.04, 0.03, 5);
  C.W.push(0, 3.15, 0, 1); flag(C.W, 0.7, 0.3, 0xf0c060, { pennant: true, amp: 0.2 }); C.W.pop();
}

function bugNet(K, col = 0x4a90d8) {
  K.mat(0xd8b070, 'wood'); K.rod([0, 0, 0], [0, 1.8, 0], 0.025, 0.02, 5);
  K.mat(col, 'plain', FX.gloss); K.torus(0, 2.12, 0, 0.32, 0.028, 16, 5); K.cyl(0, 0.2, 0, 0.035, 0.035, 0.3, 6);
  K.mat(0xf4f8f0, 'cloth', FX.cloth);
  K.push(0, 2.12, 0, 0, -HP - 0.6); K.lathe(0, 0, 0, [[0.31, 0], [0.26, 0.25, 0.95], [0.15, 0.55, 0.9], [0, 0.72, 0.85]], 10); K.lathe(0, 0, 0, [[0, 0.71, 0.7], [0.14, 0.55, 0.7], [0.25, 0.25, 0.75], [0.3, 0, 0.8]], 10); K.pop();
}

function bugCage(C, x, y, z, s = 1, col = 0x5ab86a, bug = 0xc8ff70) {
  const { K } = C; K.push(x, y, z, 0, 0, 0, s);
  K.mat(col, 'plain', FX.gloss); K.box(0, 0.04, 0, 0.6, 0.08, 0.4, { b: 0.02 }); K.box(0, 0.44, 0, 0.62, 0.08, 0.42, { b: 0.02 });
  K.tube(curve([[-0.2, 0.48, 0], [0, 0.62, 0], [0.2, 0.48, 0]], 6), 0.02, 4);
  K.mat(0xf4f0e0, 'plain');
  for (let i = 0; i <= 6; i++) for (const f of [-1, 1]) K.box(-0.28 + i * 0.0933, 0.24, f * 0.18, 0.015, 0.34, 0.015, { b: 0 });
  for (let i = 1; i < 4; i++) for (const f of [-1, 1]) K.box(f * 0.28, 0.24, -0.18 + i * 0.09, 0.015, 0.34, 0.015, { b: 0 });
  K.mat(0x6a4a30, 'wood'); K.rod([-0.2, 0.1, 0], [0.2, 0.3, 0.05], 0.015, 0.01, 4);
  K.mat(0x6ab04a, 'plain', FX.leaf); K.ball(-0.1, 0.1, 0, 0.12, 0.03, 0.1, 6, 3);
  K.mat(bug, 'plain', FX.glow); for (let i = 0; i < 4; i++) K.ball(K.rnd(-0.2, 0.2), K.rnd(0.15, 0.35), K.rnd(-0.1, 0.1), 0.03, 0.03, 0.03, 5, 3);
  K.pop(); C.glow(x, y + 0.25 * s, z, 0.7 * s, 0.3, bug);
}
function jar(K, x, y, z, col, s = 1) {
  K.mat(col, 'plain', FX.glow); K.lathe(x, y, z, [[0.07 * s, 0, 0.6], [0.09 * s, 0.04 * s, 0.8], [0.09 * s, 0.16 * s, 0.7], [0.06 * s, 0.2 * s, 0.5]], 8);
  K.mat(0xc8a070, 'wood'); K.cyl(x, y + 0.2 * s, z, 0.07 * s, 0.075 * s, 0.05 * s, 8);
}
function seat(K, len = 1.6) {
  K.mat(K.vary(0x8a6448, 0.08), 'wood'); K.rod([-len / 2, 0.25, 0], [len / 2, 0.25, 0], 0.27, 0.25, 10, { bottom: true });
  K.mat(0xe0b888, 'endgrain'); for (const s of [-1, 1]) K.rod([s * (len / 2 - 0.01), 0.25, 0], [s * (len / 2 + 0.012), 0.25, 0], 0.22, 0.22, 10, { bottom: true });
}
function stool(K) { K.mat(0x8a6448, 'wood'); K.cyl(0, -0.1, 0, 0.3, 0.26, 0.55, 10); K.mat(0xe0b888, 'endgrain'); K.cyl(0, 0.45, 0, 0.23, 0.23, 0.01, 10, { b: 0 }); }

function table(C) {
  const { K } = C;
  K.mat(LIGHT, 'planks'); K.box(0, 0.85, 0, 2.0, 0.08, 0.95, { b: 0.02 });
  K.mat(DARK, 'wood'); for (const a of [-1, 1]) { K.beam([a * 0.8, -0.1, -0.4], [a * 0.8, 0.82, 0.3], 0.08, 0.08); K.beam([a * 0.8, -0.1, 0.4], [a * 0.8, 0.82, -0.3], 0.08, 0.08); }
  K.box(0, 0.4, 0, 1.6, 0.06, 0.06);
  K.mat(0x5a8a6a, 'cloth'); K.box(-0.1, 0.895, 0.05, 0.9, 0.01, 0.7, { b: 0 });
  jar(K, -0.75, 0.89, 0.2, 0x90e0ff, 1.2); jar(K, -0.55, 0.89, -0.2, 0xffe080); jar(K, -0.8, 0.89, -0.15, 0xd0a0ff, 0.9);
  // open field guide and a stack of books
  K.mat(0x3a7a5a, 'plain'); K.rbox(0, 0.91, 0.15, 0.56, 0.03, 0.38, 0, 0.2, 0, { b: 0.005 });
  K.mat(0xfff8e8, 'plain'); K.rbox(0, 0.935, 0.15, 0.52, 0.025, 0.34, 0, 0.2, 0, { b: 0 });
  K.mat(0x7ac04a, 'plain'); K.ball(-0.12, 0.95, 0.17, 0.07, 0.01, 0.04, 6, 3); K.mat(0xe8a040, 'plain'); K.ball(0.12, 0.95, 0.12, 0.05, 0.01, 0.06, 6, 3);
  [0xc85a4a, 0x4a7ab0, 0xe8b040].forEach((c, i) => { K.mat(c, 'plain'); K.rbox(0.05, 0.93 + i * 0.07, -0.28, 0.36, 0.07, 0.26, 0, i * 0.3, 0, { b: 0.01 }); });
  // magnifying glass
  K.mat(TP.brass, 'plain', FX.gloss); K.push(0.45, 0.92, 0.28, 0, HP); K.torus(0, 0, 0, 0.1, 0.015, 12, 4); K.rod([0.1, 0, 0], [0.28, 0, 0], 0.018, 0.018, 4); K.pop();
  bugCage(C, 0.65, 0.89, -0.15, 0.85, 0xf0b040);
}

/** The camp. Local +Z faces the trail. */
export function buildCamp(works, x, z, ry, fires) {
  works.at(x, z, ry, (C) => {
    const { K } = C;
    C.put(-3.0, -1.8, 0.55, () => tent(C, 0xe8963a, 0xf6e8c8, 0x4f8a5a)); C.rect(-3.0, -1.8, 1.8, 2.0, 0.55);
    C.put(1.6, -3.6, -0.2, () => bellTent(C)); C.circ(1.6, -3.6, 1.6);
    // fire pit
    const fx = 0.9, fz = 0.8;
    C.put(fx, fz, 0, () => {
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.mat(K.vary(0xa8a098, 0.12), 'stone'); K.ball(Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85, 0.24, 0.18, 0.22, 8, 5, { wob: 0.15 }); }
      K.mat(0x3a3030, 'soil'); K.cyl(0, -0.05, 0, 0.78, 0.75, 0.12, 12);
      K.mat(0xff6020, 'plain', FX.glow); K.ball(0, 0.1, 0, 0.45, 0.12, 0.45, 8, 4);
      K.mat(0x5a3a28, 'wood'); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.rod([Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55], [Math.cos(a) * 0.06, 0.7, Math.sin(a) * 0.06], 0.07, 0.05, 6); }
      K.mat(DARK, 'wood'); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.3; K.rod([Math.cos(a) * 1.15, -0.1, Math.sin(a) * 1.15], [-Math.cos(a) * 0.1, 2.4, -Math.sin(a) * 0.1], 0.04, 0.03, 5); }
      lashing(K, 0, 2.15, 0, 0.07, 2);
      K.mat(TP.iron, 'plain', FX.gloss); K.rod([0, 2.2, 0], [0, 1.6, 0], 0.012, 0.012, 3); K.torus(0, 1.42, 0, 0.22, 0.012, 8, 3, Math.PI);
      K.lathe(0, 1.12, 0, [[0, 0], [0.2, 0.03], [0.27, 0.16], [0.23, 0.3], [0.25, 0.32], [0, 0.28]], 12);
      C.glow(0, 0.8, 0, 3.6, 0.45, 0xff8a30, 1); C.smoke(0, 1.8, 0);
      const p = C.w(0, 0.12, 0); fires.push({ x: p.x, y: p.y, z: p.z });
    });
    C.circ(fx, fz, 1.0);
    for (const a of [0.3, 2.7, 4.3]) { const px = fx + Math.cos(a) * 2.3, pz = fz + Math.sin(a) * 2.3, r = -a + HP; C.put(px, pz, r, () => seat(K, 1.6)); C.rect(px, pz, 0.8, 0.27, r); }
    // work table under a little shade
    C.put(4.4, -1.4, -0.7, () => {
      table(C);
      K.mat(WOOD, 'wood'); for (const s of [-1, 1]) { K.rod([s * 1.2, -0.2, -0.7], [s * 1.2, 2.6, -0.7], 0.05, 0.04, 6); K.rod([s * 1.2, -0.2, 0.8], [s * 1.2, 2.2, 0.8], 0.05, 0.04, 6); }
      K.mat(0x6aa86a, 'cloth', FX.cloth); K.cells(6, 3, (u, v) => [(u * 2 - 1) * 1.35, 2.6 - v * 0.4 - Math.sin(v * Math.PI) * 0.08, -0.85 + v * 1.8], (i) => (i % 2 ? 0x5aa060 : 0xf4ecd8), { two: true });
      K.push(0.3, 0, 0.95); stool(K); K.pop();
    });
    C.rect(4.4, -1.4, 1.1, 0.6, -0.7);
    // rack of nets
    C.put(-0.9, -3.4, 0.1, () => {
      K.mat(DARK, 'wood'); for (const s of [-0.8, 0.8]) K.rod([s, -0.2, 0], [s, 1.7, 0], 0.06, 0.05, 6); K.rod([-0.95, 1.5, 0], [0.95, 1.5, 0], 0.05, 0.05, 6, { bottom: true });
      [0x4a90d8, 0xe8604a, 0x6ab86a].forEach((c, i) => { K.push(-0.55 + i * 0.55, 0, 0.45, 0, -0.28, (i - 1) * 0.08); bugNet(K, c); K.pop(); });
    });
    C.rect(-0.9, -3.3, 0.9, 0.3, 0.1);
    // supplies
    C.put(-4.6, 2.0, 0.4, () => {
      crate(K, 0.9); K.push(0.1, 0.9, 0, 0.4); crate(K, 0.6); K.pop(); bugCage(C, 0.1, 1.5, 0, 0.9, 0x5ab86a);
      K.push(1.1, 0, 0.1); barrel(K, 0.9); K.pop(); bugCage(C, 1.1, 0.84, 0.1, 0.85, 0x4a90d8, 0x90e0ff);
      K.push(0.3, 0, 0.95, -0.3); crate(K, 0.6); K.pop(); jar(K, 0.3, 0.6, 0.95, 0xffe080, 1.4);
    });
    C.circ(-4.2, 2.2, 1.1);
    C.put(3.9, -3.9, -0.6, () => { woodpile(K, 1.6); K.push(1.3, 0, 0.6); stool(K); K.mat(LIGHT, 'wood'); K.rod([0, 0.4, 0], [0.3, 1.0, 0.1], 0.025, 0.025, 5); K.mat(0x9aa0a8, 'plain', FX.gloss); K.rbox(0.02, 0.5, 0, 0.2, 0.14, 0.04, 0, 0, -0.45); K.pop(); });
    C.circ(3.9, -3.9, 0.8);
    // picnic blanket, backpack and straw hat
    C.put(-1.9, 2.6, 0.3, () => {
      K.mat(0xd85a4a, 'gingham'); K.box(0, 0.04, 0, 1.8, 0.04, 1.4, { b: 0 });
      K.push(-0.4, 0.05, -0.2, 0.5);
      K.mat(0x5a9a6a, 'cloth'); K.box(0, 0.32, 0, 0.55, 0.64, 0.36, { b: 0.12 }); K.mat(0xe8c060, 'cloth'); K.box(0, 0.24, 0.2, 0.36, 0.28, 0.12, { b: 0.05 });
      K.mat(0x6a8ad8, 'cloth'); K.rod([-0.34, 0.74, 0], [0.34, 0.74, 0], 0.12, 0.12, 8, { bottom: true }); K.pop();
      K.mat(0xf0d080, 'thatch'); K.lathe(0.45, 0.06, 0.2, [[0.38, 0], [0.19, 0.05], [0.17, 0.21], [0, 0.23]], 14); K.mat(0xd84a3a, 'cloth'); K.cyl(0.45, 0.11, 0.2, 0.195, 0.19, 0.05, 14, { top: false });
      K.mat(0xc89a58, 'thatch'); K.lathe(0.4, 0.06, -0.4, [[0.18, 0], [0.24, 0.25], [0.2, 0.25]], 10); K.mat(0xe84a3a, 'plain', FX.gloss); for (let i = 0; i < 3; i++) K.ball(0.4 + Math.cos(i * 2) * 0.09, 0.33, -0.4 + Math.sin(i * 2) * 0.09, 0.08, 0.08, 0.08, 6, 4);
    });
    // strings of lanterns
    const poles = [[-5.6, 0.2], [-1.2, -5.0], [5.6, -2.8], [4.6, 2.8]].map(([a, b]) => [a, C.gy(a, b) + 3.8, b]);
    for (const [a, y, b] of poles) { logPost(K, a, y - 4.3, b, 0.1, 4.45, WOOD, 8); C.circ(a, b, 0.15); }
    const cols = [0xffb050, 0xff8a60, 0xd8f070, 0xffd070];
    for (const [i, j] of [[0, 1], [1, 2], [2, 3], [0, 3]]) {
      const line = sag(poles[i], poles[j], 0.7, 12); K.mat(TP.rope, 'rope'); K.tube(line, 0.018, 4);
      for (let k = 2; k <= 10; k += 2) { const p = line[k]; paperLantern(C, p[0], p[1] - 0.24, p[2], 0.7, cols[(k / 2 + i) % 4], k % 4 ? 0 : 0.25); }
    }
    // sign
    C.put(-5.4, 3.9, 0.5, () => {
      K.mat(DARK, 'wood'); for (const s of [-0.8, 0.8]) K.box(s, 0.7, 0, 0.12, 1.9, 0.12);
      K.box(0, 1.35, 0.07, 2.0, 0.62, 0.08); C.label('BUG CAMP', 0, 1.35, 0.12, 1.88, 0.52, { bg: '#e2b478', fg: '#3e2010', edge: null, size: 0.7, shadow: 'rgba(255,235,190,0.5)' }, 96);
      K.mat(GREEN, 'wood'); K.rbox(0, 1.78, 0.07, 2.3, 0.08, 0.4, 0.2);
    });
    C.rect(-5.4, 3.9, 0.9, 0.12, 0.5);
    C.take(0, -0.3, 6.8);
  });
}

// ---------------- trail furniture ----------------
export function trailLantern(works, x, z, ry) {
  works.at(x, z, ry, (C) => {
    const { K } = C;
    K.mat(0xa8a294, 'stone'); K.ball(0, 0.05, 0, 0.42, 0.3, 0.42, 8, 4, { wob: 0.15 });
    K.mat(DARK, 'wood'); K.tube(curve([[0, 0, 0], [0.05, 1.4, 0], [0.08, 2.6, 0], [0.45, 3.05, 0], [0.9, 2.9, 0]], 12), (t) => 0.12 - t * 0.07, 7, { cap: true });
    K.tube(curve([[0.06, 2.2, 0], [0.3, 2.6, 0], [0.5, 2.95, 0]], 4), 0.04, 5);
    lashing(K, 0.04, 1.2, 0, 0.11, 2);
    K.mat(TP.rope, 'rope'); K.rod([0.85, 2.92, 0], [0.85, 2.7, 0], 0.015, 0.015, 3);
    paperLantern(C, 0.85, 2.45, 0, 0.8, 0xffb050, 0.35);
    C.fern(0, 0.1, 0.2, 6, 0.8);
    C.circ(0, 0, 0.25); C.take(0, 0, 1.0);
  }, 120, true);
}

/** A lookout rail with a bench, facing local -Z. */
export function lookout(works, x, z, ry, text) {
  works.at(x, z, ry, (C) => {
    const { K } = C;
    let prev;
    for (let i = -3; i <= 3; i++) {
      const px = i * 1.6, pz = -1.5 + (i * i) * 0.08, y = C.gy(px, pz);
      logPost(K, px, y - 0.5, pz, 0.13, 1.6, DARK, 8);
      if (prev) { K.mat(LIGHT, 'wood'); K.rod([prev[0], prev[1] + 1.0, prev[2]], [px, y + 1.0, pz], 0.07, 0.07, 6); K.mat(TP.rope, 'rope'); K.tube(sag([prev[0], prev[1] + 0.55, prev[2]], [px, y + 0.55, pz], 0.15, 5), 0.03, 4); C.rect((prev[0] + px) / 2, (prev[2] + pz) / 2, 0.85, 0.15, Math.atan2(-(pz - prev[2]), px - prev[0])); }
      if (Math.abs(i) === 3) { K.mat(DARK, 'wood'); K.rod([px, y + 1, pz], [px, y + 2.2, pz], 0.07, 0.06, 6); lantern(K, px, y + 2.45, pz, 1.3); C.glow(px, y + 2.45, pz, 1.5, 0.35); }
      prev = [px, y, pz];
    }
    C.put(-1.8, 0.2, 0.1, () => seat(K, 2.0)); C.rect(-1.8, 0.2, 1.0, 0.28, 0.1);
    C.put(2.2, -0.6, -0.15, () => { K.mat(DARK, 'wood'); K.box(0, 0.5, 0, 0.14, 1.3, 0.14); K.push(0, 1.2, 0, 0, -0.6); K.box(0, 0, 0, 1.7, 0.5, 0.07); C.label(text, 0, 0, 0.045, 1.6, 0.42, { bg: '#2c6448', fg: '#fff3d6', edge: '#f0c060' }, 96); K.pop(); });
    C.circ(2.2, -0.6, 0.3);
    C.take(0, -0.5, 4);
  }, 120, true);
}

/** Small wayside shrine grown over with moss. */
export function shrine(works, x, z, ry) {
  works.at(x, z, ry, (C) => {
    const { K, R } = C;
    stones(K, 0, 0, 1.1, 2, 12);
    K.mat(0x8e8c80, 'stone'); K.cyl(0, 0.6, 0, 0.95, 0.9, 0.2, 12);
    K.mat(0x9a9688, 'stone'); K.lathe(0, 0.8, 0, [[0.6, 0], [0.5, 0.2], [0.45, 1.3], [0.6, 1.45], [0.6, 1.55]], 8);
    K.mat(0x50c8c0, 'plain', FX.glow); K.lathe(0, 2.4, 0, [[0, 0, 0.6], [0.2, 0.12, 0.8], [0.24, 0.25, 0.9], [0.2, 0.38, 0.8], [0, 0.5, 0.6]], 10);
    K.mat(0x8e8c80, 'stone'); for (let i = 0; i < 4; i++) { const a = i * HP + 0.78; K.box(Math.cos(a) * 0.4, 2.65, Math.sin(a) * 0.4, 0.12, 0.62, 0.12); }
    coneRoof(K, 0, 3.0, 0, 0.95, 0.8, { col: 0x6a8a70, alt: 0x8aa060, seg: 8, flare: 0.5, finial: 0x9a9688, step: 0.3 });
    C.glow(0, 2.65, 0, 2.4, 0.35, 0x60e0d0);
    for (let i = 0; i < 8; i++) { const a = 1 + i * 0.5; C.ivy(Math.cos(a) * 0.55, 0.9 + (i % 4) * 0.35, -Math.abs(Math.sin(a)) * 0.55, Math.cos(a), -1, 0.7); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, p = C.w(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5); p.y = C.y + C.gy(Math.cos(a) * 1.5, Math.sin(a) * 1.5); shroom(C.G.P, R, p, V(0, 1, 0), 0.25 + R() * 0.3, 'glow'); }
    C.circ(0, 0, 1.15); C.take(0, 0, 2.6);
  }, 120, true);
}

/** Pieces shared with the side trails' scenery. */
export const PARTS = { logPost, lashing, paperLantern, leafShape, crest, stones, tent, jar, seat, stool, WOOD, DARK, LIGHT, GREEN };
