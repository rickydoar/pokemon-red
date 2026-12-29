import * as THREE from 'three';
import { Kit, FX, mix, mul, chamferRect, curve, sag, roundRect } from '../../../town/kit.js';
import { mesh, windDepth } from '../../../town/mat.js';
import { SignAtlas } from '../../../town/tex.js';
import { PAL, tuft, flower, stone, lantern, gableRoof, label, bush } from '../../../town/parts.js';
import { crate, barrel, flag, clothPanel, woodpile } from '../../../town/props.js';
import { lin } from './geo.js';

// Hand-built places: the entrance gate, the bug catcher's camp and trail lanterns.
// Built with the town kit on their own materials so they dissolve in front of the camera.

const HP = Math.PI / 2;
const WOOD = 0x9a6a44, DARK = 0x74482e, LIGHT = 0xc08a58, MOSS = 0x6aa040;

export function makeWorks(ctx, M, glows, smoke, clear) {
  const { area, F } = ctx, atlas = new SignAtlas(2048, 512), T = new Kit(1), W = new Kit(2), list = [], cache = {};
  const root = new THREE.Group(); root.name = 'forest-works';
  const works = {
    root,
    /** Build in a local frame at (x,z). */
    at(x, z, ry, fn, far = 160) {
      const y = F.height(x, z), K = new Kit(list.length * 13 + 5), c = Math.cos(ry), s = Math.sin(ry);
      const wx = (a, b) => x + a * c + b * s, wz = (a, b) => z - a * s + b * c;
      K.push(x, y, z, ry); W.push(x, y, z, ry);
      const C = {
        K, W, wx, wz, y,
        gy: (a, b) => F.height(wx(a, b), wz(a, b)) - y,
        ok: (a, b, r) => clear(wx(a, b), wz(a, b), r),
        circ: (a, b, r, tall = 0) => area.circ(wx(a, b), wz(a, b), r, tall),
        rect: (a, b, hw, hd, r = 0, tall = 0) => area.rect(wx(a, b), wz(a, b), hw, hd, ry + r, tall),
        take: (a, b, r) => ctx.take(wx(a, b), wz(a, b), r),
        label(text, lx, ly, lz, w, h, o, px = 160) { T.M.copy(K.M); T.NM.copy(K.NM); label(T, (cache[text + w] ||= atlas.add(text, w / h, o, px)), lx, ly, lz, w, h); },
        glow(lx, ly, lz, r = 1.4, k = 0.35, col = 0xffa850, flicker = 0) { const p = K.world(lx, ly, lz); glows.push({ x: p.x, y: p.y, z: p.z, r, k, c: lin(col), flicker }); },
        smoke(lx, ly, lz) { smoke.push(K.world(lx, ly, lz)); },
        /** Run fn in a sub-frame sitting on the ground. */
        put(a, b, r, f) { K.push(a, C.gy(a, b), b, r); W.push(a, C.gy(a, b), b, r); f(K); K.pop(); W.pop(); },
      };
      fn(C); W.pop();
      if (K.n) { const m = mesh(K, M.prop); m.matrixAutoUpdate = false; root.add(m); list.push({ m, far }); }
    },
    finish() {
      if (T.n) { const m = mesh(T, M.sign(atlas.texture()), { cast: false }); root.add(m); list.push({ m, far: 140 }); }
      if (W.n) { const m = mesh(W, M.cloth); m.customDepthMaterial = windDepth(); root.add(m); list.push({ m, far: 160 }); }
      return (cam) => { for (const { m, far } of list) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(cam) - s.radius < far; } };
    },
  };
  return works;
}

function logPost(K, x, y, z, r, h, col = WOOD) {
  K.mat(K.vary(col, 0.06), 'wood');
  K.lathe(x, y, z, [[r * 1.12, 0, 0.7], [r * 1.02, h * 0.2, 0.95], [r * 0.95, h * 0.6], [r * 0.9, h], [0, h]], 14);
}
function lashing(K, x, y, z, r, n = 3) {
  K.mat(PAL.rope, 'rope');
  for (let i = 0; i < n; i++) K.lathe(x, y + i * 0.09, z, [[r, 0], [r + 0.05, 0.045], [r, 0.09]], 12);
}
function mossPad(K, x, y, z, r) { K.mat(K.vary(MOSS, 0.1), 'leaf', FX.leaf); K.ball(x, y, z, r, r * 0.35, r * 0.8, 8, 4, { wob: 0.2, ao: 0.4 }); }
function ivy(K, x, y, z, r, n = 8) { K.mat(K.vary(0x4a9440, 0.1), 'leaf', FX.leaf); tuft(K, x, y, z, r, r * 0.85, r, n); }
function paperLantern(C, x, y, z, s = 1, col = 0xffb050) {
  const { K } = C;
  K.mat(col, 'plain', FX.glow); K.lathe(x, y - 0.3 * s, z, [[0.1 * s, 0, 0.8], [0.2 * s, 0.1 * s], [0.24 * s, 0.3 * s, 1.1], [0.2 * s, 0.5 * s], [0.1 * s, 0.6 * s, 0.8]], 10);
  K.mat(0x4a3028, 'wood'); K.cyl(x, y + 0.28 * s, z, 0.12 * s, 0.12 * s, 0.06 * s, 8); K.cyl(x, y - 0.34 * s, z, 0.12 * s, 0.12 * s, 0.06 * s, 8, { bottom: true });
  K.mat(0xd84a3a, 'cloth'); K.cyl(x, y - 0.55 * s, z, 0.04 * s, 0.015 * s, 0.22 * s, 5);
  C.glow(x, y, z, 1.5 * s, 0.3, col);
}

// ---------------- entrance gate ----------------
export function buildGate(works, ctx, g) {
  // Shift along the gate's axis until both piers stand clear of the path.
  const half = 4.6, c = Math.cos(g.ry), s = Math.sin(g.ry);
  let off = 0, best = -1e9;
  for (let o = -3; o <= 3; o += 0.25) {
    const d = Math.min(...[-1, 1].map((k) => ctx.G.pathDist(g.x + (o + k * half) * c, g.z - (o + k * half) * s))) - Math.abs(o) * 0.05;
    if (d > best) { best = d; off = o; }
  }
  const gx = g.x + off * c, gz = g.z - off * s;
  works.at(gx, gz, g.ry, (C) => {
    const { K, W } = C, top = 6.3;
    for (const sd of [-1, 1]) {
      const x = sd * half;
      // fieldstone footing
      K.mat(0x7d786c, 'stone'); K.cyl(x, -0.8, 0, 1.0, 0.92, 2.1, 14);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 10; i++) {
        const a = ((i + (r % 2) * 0.5) / 10) * 6.2832, rr = 0.98 - r * 0.02;
        K.push(x + Math.sin(a) * rr, 0, Math.cos(a) * rr, a); stone(K, 0, -0.05 + r * 0.36, 0.62, 0.34, 0.14, K.pick([0xb8b0a0, 0xa8a698, 0xc4b8a0, 0x9aa088])); K.pop();
      }
      for (let i = 0; i < 5; i++) { const a = i * 1.3 + sd; mossPad(K, x + Math.cos(a) * 0.75, 1.3, Math.sin(a) * 0.75, 0.4); }
      // triple log pier
      logPost(K, x, 1.0, 0, 0.42, top - 0.6);
      for (const f of [-1, 1]) logPost(K, x + sd * 0.25, 1.0, f * 0.5, 0.26, top - 1.0, DARK);
      lashing(K, x, 2.0, 0, 0.42, 3); lashing(K, x, 4.6, 0, 0.4, 3);
      // braces
      K.mat(DARK, 'wood');
      K.tube(curve([[x, 4.2, 0], [x - sd * 0.4, 5.1, 0], [x - sd * 1.1, 5.8, 0], [x - sd * 1.9, 6.1, 0]], 8), (t) => 0.2 - t * 0.05, 8);
      for (const f of [-1, 1]) K.tube(curve([[x + sd * 0.2, 4.8, f * 0.5], [x + sd * 0.2, 5.6, f * 0.8], [x + sd * 0.2, 6.2, f * 1.3]], 5), 0.14, 6);
      C.circ(x, 0, 1.1, 6); C.take(x, 0, 2.2);
      // lanterns
      for (const f of [-1, 1]) {
        K.mat(DARK, 'wood'); K.tube(curve([[x, 3.7, f * 0.6], [x, 4.1, f * 1.1], [x, 4.05, f * 1.5]], 6), 0.07, 6, { cap: true });
        K.mat(PAL.rope, 'rope'); K.rod([x, 4.05, f * 1.45], [x, 3.7, f * 1.45], 0.02, 0.02, 4);
        paperLantern(C, x, 3.3, f * 1.45, 1.3);
      }
      // ivy spiralling up
      for (let i = 0; i < 14; i++) {
        const t = i / 14, a = t * 8 + sd * 2, r = t < 0.15 ? 1.1 : 0.55;
        const bx = x + Math.cos(a) * r, bz = Math.sin(a) * r * 1.3, by = 0.6 + t * 5.2;
        ivy(K, bx, by, bz, 0.34 - t * 0.1);
        if (i % 2) flower(K, bx + Math.cos(a) * 0.32, by, bz + Math.sin(a) * 0.32, 0.14, i % 4 === 1 ? 0xfff4e0 : 0xffc93a, [Math.cos(a), 0.3, Math.sin(a)]);
      }
      // hanging banner
      K.mat(DARK, 'wood'); K.rod([x + sd * 0.3, 5.4, 0], [x + sd * 1.7, 5.4, 0], 0.07, 0.06, 6);
      W.push(x + sd * 1.15, 5.35, 0, 0); clothPanel(W, 0.85, 1.9, 0x3f8a5a, { stripes: [0x3f8a5a, 0x3f8a5a, 0x3f8a5a, 0xf0c060, 0x3f8a5a, 0x3f8a5a], amp: 0.22, shape: (v) => (v > 0.8 ? 1 - (v - 0.8) * 3 : 1) }); W.pop();
      // low log palisade leading outward
      let prev = [x + sd * 0.9, 0];
      for (let i = 1; i <= 4; i++) {
        const px = x + sd * (0.9 + i * 1.7), pz = -i * 0.35;
        if (!C.ok(px, pz, 0.3)) break;
        const y = C.gy(px, pz), y0 = C.gy(...prev);
        logPost(K, px, y - 0.4, pz, 0.16, 1.7 - i * 0.08, i % 2 ? WOOD : DARK);
        K.mat(PAL.rope, 'rope'); K.tube(sag([prev[0], y0 + 1.05, prev[1]], [px, y + 1.05 - i * 0.06, pz], 0.25, 6), 0.04, 5);
        K.tube(sag([prev[0], y0 + 0.55, prev[1]], [px, y + 0.55, pz], 0.18, 6), 0.035, 5);
        C.rect((prev[0] + px) / 2, (prev[1] + pz) / 2, 0.9, 0.15, Math.atan2(-(pz - prev[1]), px - prev[0]));
        C.take(px, pz, 1.0);
        if (i % 2) bush(K, px - sd * 0.8, y + 0.35, pz + 0.7, 0.6, { flowers: [0xfff4e0, 0xffc93a], nf: 6, fs: 0.1 });
        prev = [px, pz];
      }
    }
    // arched log lintels
    const lift = (x) => top + 0.45 * (1 - (x / 6) ** 2);
    for (const f of [-0.55, 0.55]) { K.mat(f > 0 ? WOOD : DARK, 'wood'); K.tube(Array.from({ length: 17 }, (_, i) => { const x = -6.4 + i * 0.8; return [x, lift(x), f]; }), 0.3, 10, { cap: true }); }
    K.mat(DARK, 'wood');
    for (let i = -3; i <= 3; i++) K.rod([i * 1.7, 6.95, -1.5], [i * 1.7, 6.95, 1.5], 0.15, 0.15, 8, { bottom: true });
    K.box(0, 6.85, 0, 10.4, 0.5, 1.2, { b: 0.05 });
    // mossy shingle roof
    gableRoof(K, { hl: 5.6, hd: 1.3, y: 7.0, rise: 1.7, over: 0.7, gover: 0.8, thick: 0.22, flare: 0.45, sagY: 0.35, col: 0x4f7a48, alt: 0x86a848, trim: 0x8a5a38, under: 0xa8784c, barge: 0xc89a68, arch: 0.06, tw: 0.55, step: 0.4, ridge: 0x6a4430 });
    K.mat(0x8a5a38, 'boards'); K.push(0, 0, 0, HP); K.extrude([[-1.3, 6.95], [1.3, 6.95], [0, 8.5]], -5.5, 5.5, { b: 0 }); K.pop();
    for (let i = 0; i < 9; i++) { const x = -5.5 + i * 1.4 + K.rnd(-0.3, 0.3), f = i % 2 ? 1 : -1; mossPad(K, x, 7.55 + K.rnd(0, 0.2), f * 1.25, K.rnd(0.4, 0.7)); }
    for (let i = 0; i < 12; i++) { const x = (i < 6 ? -1 : 1) * (3.2 + (i % 6) * 0.55), f = i % 2 ? 1 : -1; ivy(K, x, 6.75 - K.rnd(0, 0.5), f * 1.75, K.rnd(0.3, 0.45)); }
    // leaf crest on the ridge
    K.push(0, 8.5, 0);
    K.mat(DARK, 'wood'); K.cyl(0, -0.4, 0, 0.3, 0.2, 0.7, 10);
    for (const [a, l] of [[0, 1.7], [0.75, 1.25], [-0.75, 1.25]]) {
      K.push(0, 0.2, 0, 0, 0, a);
      const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([Math.sin(t * Math.PI) * l * 0.26, t * l]); } for (let i = 9; i > 0; i--) pts.push([-pts[i][0], pts[i][1]]);
      K.mat(a ? 0x6ab04a : 0x8cc84a, 'plain', FX.gloss); K.extrude(pts, -0.08, 0.08, { b: 0.05 });
      K.mat(0xe8d070, 'plain', FX.gloss); K.box(0, l * 0.42, 0, 0.06, l * 0.8, 0.22, { b: 0.02 });
      K.pop();
    }
    K.pop();
    // sign board
    const sw = 5.0, sh = 1.05, sy = 5.25;
    K.push(0, sy, 0); K.mat(DARK, 'wood'); K.extrude(roundRect(sw + 0.4, sh + 0.36, 0.3, 4), -0.12, 0.12, { b: 0.05 }); K.pop();
    K.mat(PAL.rope, 'rope'); for (const sd of [-1, 1]) for (const f of [-0.3, 0.3]) K.rod([sd * 1.8, sy + 0.6, 0], [sd * 1.8, lift(1.8), f * 1.6], 0.035, 0.035, 4);
    const o = { bg: '#2c6448', fg: '#fff3d6', edge: '#f0c060' };
    C.label(g.text, 0, sy, 0.13, sw, sh, o, 200);
    K.push(0, 0, 0, Math.PI); C.label(g.text, 0, sy, 0.13, sw, sh, o, 200); K.pop();
    mossPad(K, -1.9, sy + 0.7, 0, 0.4); mossPad(K, 2.2, sy + 0.68, 0, 0.3);
    for (const sd of [-1, 1]) { K.mat(PAL.rope, 'rope'); K.rod([sd * 3.4, lift(3.4), 0], [sd * 3.4, 5.3, 0], 0.02, 0.02, 4); paperLantern(C, sd * 3.4, 5.0, 0, 1.0); }
    C.take(0, 0, 3);
  }, 260);
  return { x: gx, z: gz, ry: g.ry };
}

// ---------------- camp ----------------
function tent(C) {
  const { K } = C, w = 1.5, h = 2.1, d = 1.7, A = 0xe8a040, B = 0xf6e8c8, G = 0x4f8a5a;
  for (const sd of [-1, 1]) {
    const f = (u, v) => { const sagk = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.12; return [sd * (w * v - sagk), h * (1 - v) - sagk - 0.05 * Math.sin(u * Math.PI) * (1 - v) - 0.05, (u * 2 - 1) * d, 0.8 + 0.25 * (1 - v)]; };
    K.mat(A, 'cloth', FX.cloth);
    K.cells(6, 4, f, (i, j) => (j === 3 ? G : i % 2 ? A : mix(A, 0xd86a3a, 0.5)), { two: true });
  }
  K.mat(mul(A, 0.8), 'cloth', FX.cloth);
  K.grid(4, 4, (u, v) => [(u * 2 - 1) * w * v, h * (1 - v) - 0.05, -d + 0.02], { two: true });
  // door flaps tied back
  for (const sd of [-1, 1]) { K.mat(B, 'cloth', FX.cloth); K.grid(3, 5, (u, v) => [sd * (w * v - u * 0.5 * Math.sin(v * 2.6 + 0.3)), h * (1 - v) - 0.05, d + u * 0.25], { two: true }); }
  K.mat(0x5a6a8a, 'cloth'); K.box(0, 0.0, 0, w * 1.9, 0.08, d * 1.95, { b: 0 });
  K.mat(0xd85a4a, 'cloth'); K.box(0.5, 0.1, -0.2, 0.8, 0.16, 1.9, { b: 0.07 }); K.mat(0xfff4e0, 'cloth'); K.ball(0.5, 0.22, -0.9, 0.3, 0.1, 0.2, 8, 4);
  K.mat(WOOD, 'wood'); for (const f of [-1, 1]) K.rod([0, -0.2, f * (d + 0.05)], [0, h + 0.35, f * (d + 0.05)], 0.05, 0.04, 6);
  K.rod([0, h, -d - 0.2], [0, h, d + 0.2], 0.04, 0.04, 6);
  K.mat(PAL.rope, 'rope'); for (const f of [-1, 1]) K.rod([0, h + 0.2, f * d], [0, 0, f * (d + 1.1)], 0.015, 0.015, 3);
  C.W.push(0, h + 0.55, d + 0.05, 0.4); K.rod([0, h, d + 0.05], [0, h + 0.75, d + 0.05], 0.025, 0.02, 4); flag(C.W, 0.8, 0.35, 0x6ab86a, { pennant: true, amp: 0.25 }); C.W.pop();
  // warm glow inside
  K.mat(0xffb050, 'plain', FX.glow); K.ball(-0.5, 1.2, -0.3, 0.12, 0.15, 0.12, 8, 5); C.glow(-0.3, 0.9, 0.6, 1.8, 0.25);
}

function bugNet(K) {
  K.mat(0xd8b070, 'wood'); K.rod([0, 0, 0], [0, 1.7, 0], 0.025, 0.02, 5);
  K.mat(0x4a90d8, 'plain', FX.gloss); K.torus(0, 2.0, 0, 0.3, 0.025, 16, 5);
  K.mat(0xf4f8f0, 'cloth', FX.cloth);
  K.push(0, 2.0, 0, 0, -HP - 0.5); K.lathe(0, 0, 0, [[0.29, 0], [0.24, 0.25, 0.95], [0.14, 0.5, 0.9], [0, 0.65, 0.85]], 10); K.lathe(0, 0, 0, [[0, 0.64, 0.7], [0.13, 0.5, 0.7], [0.23, 0.25, 0.75], [0.28, 0, 0.8]], 10); K.pop();
}

function bugCage(C, x, y, z, s = 1, col = 0x5ab86a) {
  const { K } = C; K.push(x, y, z, 0, 0, 0, s);
  K.mat(col, 'plain', FX.gloss); K.box(0, 0.04, 0, 0.6, 0.08, 0.4, { b: 0.02 }); K.box(0, 0.44, 0, 0.62, 0.08, 0.42, { b: 0.02 });
  K.tube(curve([[-0.2, 0.48, 0], [0, 0.62, 0], [0.2, 0.48, 0]], 6), 0.02, 4);
  K.mat(0xf4f0e0, 'plain');
  for (let i = 0; i <= 6; i++) for (const f of [-1, 1]) K.box(-0.28 + i * 0.0933, 0.24, f * 0.18, 0.015, 0.34, 0.015, { b: 0 });
  for (let i = 1; i < 4; i++) for (const f of [-1, 1]) K.box(f * 0.28, 0.24, -0.18 + i * 0.09, 0.015, 0.34, 0.015, { b: 0 });
  K.mat(0x6a4a30, 'wood'); K.rod([-0.2, 0.1, 0], [0.2, 0.3, 0.05], 0.015, 0.01, 4);
  K.mat(0xc8ff70, 'plain', FX.glow); for (let i = 0; i < 4; i++) K.ball(K.rnd(-0.2, 0.2), K.rnd(0.15, 0.35), K.rnd(-0.1, 0.1), 0.03, 0.03, 0.03, 5, 3);
  K.pop(); C.glow(x, y + 0.25 * s, z, 0.7 * s, 0.3, 0xb0ff60);
}

function seat(K, len = 1.6) {
  K.mat(K.vary(0x8a6448, 0.08), 'wood'); K.rod([-len / 2, 0.24, 0], [len / 2, 0.24, 0], 0.26, 0.24, 10, { bottom: true });
  K.mat(0xe0b888, 'endgrain'); for (const s of [-1, 1]) K.rod([s * (len / 2 - 0.01), 0.24, 0], [s * (len / 2 + 0.01), 0.24, 0], s < 0 ? 0.22 : 0.2, s < 0 ? 0.22 : 0.2, 10, { bottom: true });
}

function table(C) {
  const { K } = C;
  K.mat(LIGHT, 'planks'); K.box(0, 0.8, 0, 1.6, 0.07, 0.8, { b: 0.02 });
  K.mat(DARK, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.7, 0.35, b * 0.32, 0.07, 0.9, 0.07, { b: 0.01 });
  // specimen jars
  [[-0.55, 0.1], [-0.3, -0.15]].forEach(([x, z], i) => {
    K.mat(i ? 0x90e0ff : 0xffe080, 'plain', FX.glow); K.cyl(x, 0.84, z, 0.07, 0.07, 0.16, 8);
    K.mat(0xc8a070, 'wood'); K.cyl(x, 1.0, z, 0.08, 0.08, 0.05, 8);
  });
  // open field guide
  K.mat(0x3a7a5a, 'plain'); K.rbox(0.05, 0.85, 0.12, 0.5, 0.03, 0.34, 0, 0.2, 0, { b: 0.005 });
  K.mat(0xfff8e8, 'plain'); K.rbox(0.05, 0.87, 0.12, 0.46, 0.02, 0.3, 0, 0.2, 0, { b: 0 });
  K.mat(0x7ac04a, 'plain'); K.ball(-0.05, 0.885, 0.12, 0.06, 0.01, 0.04, 6, 3); K.mat(0xe8a040, 'plain'); K.ball(0.16, 0.885, 0.1, 0.05, 0.01, 0.05, 6, 3);
  bugCage(C, 0.45, 0.835, -0.12, 0.8, 0xf0b040);
}

/** The camp. Local +Z faces the trail. */
export function buildCamp(works, x, z, ry, fires) {
  works.at(x, z, ry, (C) => {
    const { K } = C;
    // trodden earth
    K.mat(0xb89868, 'soil');
    K.grid(20, 4, (u, v) => { const a = u * 6.2832, r = v * (3.6 + 0.5 * Math.sin(a * 3) + 0.3 * Math.sin(a * 7)); const px = Math.cos(a) * r * 1.2, pz = Math.sin(a) * r; return [px, C.gy(px, pz) + 0.07 - (v === 1 ? 0.2 : 0), pz, 0.85 + v * 0.15]; }, { flip: true, su: 8, sv: 3 });
    C.put(-2.2, -1.6, 0.5, () => tent(C)); C.rect(-2.2, -1.6, 1.5, 1.7, 0.5);
    C.put(1.0, -3.0, -0.1, () => tent2(C)); C.circ(1.0, -3.0, 1.2);
    // fire pit
    const fx = 0.8, fz = 0.6, fy = C.gy(fx, fz);
    C.put(fx, fz, 0, () => {
      for (let i = 0; i < 10; i++) { const a = i * 0.628; K.mat(K.vary(0xa8a098, 0.12), 'stone'); K.ball(Math.cos(a) * 0.7, 0.08, Math.sin(a) * 0.7, 0.2, 0.15, 0.18, 7, 4, { wob: 0.15 }); }
      K.mat(0x3a3030, 'soil'); K.cyl(0, 0, 0, 0.62, 0.6, 0.08, 10);
      K.mat(0xff7020, 'plain', FX.glow); K.ball(0, 0.1, 0, 0.35, 0.1, 0.35, 8, 4);
      K.mat(0x5a3a28, 'wood'); for (let i = 0; i < 5; i++) { const a = i * 1.256; K.rod([Math.cos(a) * 0.45, 0.08, Math.sin(a) * 0.45], [Math.cos(a) * 0.05, 0.6, Math.sin(a) * 0.05], 0.06, 0.04, 5); }
      K.mat(DARK, 'wood'); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.3; K.rod([Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95], [0, 1.9, 0], 0.035, 0.03, 5); }
      K.mat(PAL.iron, 'plain', FX.gloss); K.rod([0, 1.85, 0], [0, 1.25, 0], 0.012, 0.012, 3);
      K.lathe(0, 0.95, 0, [[0, 0], [0.18, 0.03], [0.24, 0.15], [0.2, 0.28], [0.22, 0.3], [0, 0.27]], 10);
      C.glow(0, 0.7, 0, 3.2, 0.4, 0xff8a30, 1); C.smoke(0, 1.6, 0);
    });
    fires.push({ x: C.wx(fx, fz), y: C.y + fy + 0.1, z: C.wz(fx, fz) });
    C.circ(fx, fz, 0.85);
    for (const a of [0.2, 2.6, 4.0]) { const px = fx + Math.cos(a) * 2.0, pz = fz + Math.sin(a) * 2.0, r = -a + HP; C.put(px, pz, r, () => seat(K, 1.4)); C.rect(px, pz, 0.7, 0.25, r); }
    // work table with nets leaning nearby
    C.put(3.6, -1.6, -0.6, () => { table(C); K.push(0.95, 0, 0.1, 0.3, 0, 0.18); bugNet(K); K.pop(); K.push(-1.0, 0, -0.2, -0.4, 0, -0.15); bugNet(K); K.pop(); });
    C.rect(3.6, -1.6, 0.85, 0.45, -0.6);
    C.put(-3.6, 1.4, 0.3, () => { crate(K, 0.8); bugCage(C, 0, 0.8, 0, 1, 0x5ab86a); K.push(0.95, 0, 0.1); barrel(K, 0.85); K.pop(); bugCage(C, 0.95, 0.8, 0.1, 0.8, 0x4a90d8); });
    C.circ(-3.2, 1.3, 0.9);
    C.put(3.0, -3.6, -0.5, () => woodpile(K, 1.4)); C.circ(3.0, -3.6, 0.7);
    // backpack and straw hat
    C.put(-0.6, 0.2, 0.8, () => {
      K.mat(0x5a9a6a, 'cloth'); K.box(0, 0.3, 0, 0.5, 0.6, 0.32, { b: 0.1 }); K.mat(0xe8c060, 'cloth'); K.box(0, 0.22, 0.18, 0.34, 0.26, 0.1, { b: 0.04 });
      K.mat(0x6a8ad8, 'cloth'); K.rod([-0.32, 0.68, 0], [0.32, 0.68, 0], 0.11, 0.11, 8, { bottom: true });
      K.mat(0xf0d080, 'thatch'); K.lathe(0.7, 0.02, 0.3, [[0.36, 0], [0.18, 0.05], [0.16, 0.2], [0, 0.22]], 12); K.mat(0xd84a3a, 'cloth'); K.cyl(0.7, 0.07, 0.3, 0.185, 0.18, 0.05, 12, { top: false });
    });
    // string of lanterns between two poles
    const poles = [[-4.6, -0.6], [0.2, -4.6], [4.8, 0.2]].map(([a, b]) => [a, C.gy(a, b) + 3.4, b]);
    for (const [a, y, b] of poles) { logPost(K, a, y - 3.8, b, 0.09, 3.9); C.circ(a, b, 0.15); }
    for (let i = 0; i < 2; i++) {
      const line = sag(poles[i], poles[i + 1], 0.6, 10); K.mat(PAL.rope, 'rope'); K.tube(line, 0.018, 4);
      for (const k of [2, 5, 8]) { const p = line[k]; paperLantern(C, p[0], p[1] - 0.25, p[2], 0.7, [0xffb050, 0xff8a60, 0xd8f070][(k + i) % 3]); }
    }
    // sign
    C.put(-2.4, 3.0, 0.2, () => {
      K.mat(DARK, 'wood'); for (const s of [-0.6, 0.6]) K.box(s, 0.6, 0, 0.1, 1.6, 0.1);
      K.box(0, 1.2, 0.06, 1.6, 0.5, 0.06); C.label('BUG CAMP', 0, 1.2, 0.1, 1.5, 0.42, { bg: '#e2b478', fg: '#3e2010', edge: null, size: 0.7, shadow: 'rgba(255,235,190,0.5)' }, 96);
    });
    C.rect(-2.4, 3.0, 0.7, 0.1, 0.2);
    C.take(0, -0.5, 5.6);
  });
}
function tent2(C) {
  // round supply tent
  const { K } = C;
  K.mat(0x6aa0c8, 'cloth', FX.cloth);
  K.cells(10, 3, (u, v) => { const a = u * 6.2832, r = 1.25 * (1 - v) + 0.02; return [Math.cos(a) * r, v * 2.2 - 0.1, Math.sin(a) * r, 0.8 + v * 0.3]; }, (i) => (i % 2 ? 0x5a98c8 : 0xf4ecd8), { flip: true });
  K.mat(0x3a4a6a, 'cloth'); K.grid(1, 1, (u, v) => [(u - 0.5) * 0.7 * (1 - v * 0.95), v * 1.3, 1.22 - v * 0.72]);
  K.mat(WOOD, 'wood'); K.rod([0, 1.9, 0], [0, 2.5, 0], 0.04, 0.03, 5);
}

export function trailLantern(works, x, z, ry) {
  works.at(x, z, ry, (C) => {
    const { K } = C;
    K.mat(0xa8a294, 'stone'); K.ball(0, 0.05, 0, 0.4, 0.3, 0.4, 8, 4, { wob: 0.15 });
    K.mat(DARK, 'wood'); K.tube(curve([[0, 0, 0], [0.05, 1.4, 0], [0.1, 2.5, 0], [0.45, 2.9, 0], [0.85, 2.75, 0]], 10), (t) => 0.11 - t * 0.06, 7, { cap: true });
    K.mat(PAL.rope, 'rope'); K.rod([0.8, 2.78, 0], [0.8, 2.55, 0], 0.015, 0.015, 3);
    lantern(K, 0.8, 2.25, 0, 1.3); C.glow(0.8, 2.25, 0, 1.6, 0.35);
    mossPad(K, 0.1, 0.3, 0.1, 0.25);
    C.circ(0, 0, 0.25); C.take(0, 0, 1.0);
  }, 110);
}
