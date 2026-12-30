import * as THREE from 'three';
import { U } from '../../../shared.js';
import { Kit, FX, sag, mul } from '../../../town/kit.js';
import { mesh, clothMat, signMat } from '../../../town/mat.js';
import { paintSign, canvasTexture } from '../../../town/tex.js';
import { lantern, label } from '../../../town/parts.js';
import { barrel, crate, flag, clothPanel } from '../../../town/props.js';
import { makeFleet } from '../../../world/regions/cape/boats.js';
import { capeMesh } from '../../../world/regions/cape/kit.js';

const TAU = Math.PI * 2, HP = Math.PI / 2;
const WOOD = 0x8a5a38, WOOD2 = 0xa87448, DARK = 0x6a4430, THATCH = 0xd8b060;
const downwind = () => Math.atan2(-U.uWind.value.y, U.uWind.value.x);

/** Collects built props, cloth and lettering into a handful of meshes. */
export function works(seed) {
  const K = new Kit(seed), W = new Kit(seed + 1), signs = [];
  const api = {
    K, W,
    at(x, y, z, ry, fn, s = 1) { K.push(x, y, z, ry, 0, 0, s); W.push(x, y, z, ry, 0, 0, s); fn(K, W); K.pop(); W.pop(); },
    sign(text, x, y, z, w, h, o = {}) { const p = K.world(x, y, z), e = K.M.elements, s = Math.hypot(e[0], e[1], e[2]); signs.push({ text, p, ry: Math.atan2(e[8], e[10]), w: w * s, h: h * s, o }); },
    flag(x, y, z, w, h, col) { const p = K.world(x, y, z); const keep = W.M; W.M = new THREE.Matrix4(); W.push(p.x, p.y, p.z, downwind()); flag(W, w, h, col, { pennant: true, amp: 0.35 }); W.pop(); W.M = keep; W.NM.getNormalMatrix(keep); },
    build() {
      const out = [];
      if (K.n) { const m = mesh(K); m.name = 'works'; out.push(m); }
      if (W.n) { const m = mesh(W, clothMat(), { cast: false }); m.name = 'works-cloth'; out.push(m); }
      if (signs.length) {
        const cv = document.createElement('canvas'); cv.width = 768; cv.height = 192 * signs.length;
        const g = cv.getContext('2d'), L = new Kit(2);
        signs.forEach((s, i) => {
          paintSign(g, 0, i * 192, 768, 192, s.text, { bg: '#6e7a3a', fg: '#fff3d6', edge: '#f0c860', size: 0.55, ...s.o });
          L.push(s.p.x, s.p.y, s.p.z, s.ry); label(L, [0, 1 - (i + 1) / signs.length, 1, 1 - i / signs.length], 0, 0, 0, s.w, s.h); L.pop();
        });
        const m = mesh(L, signMat(canvasTexture(cv)), { cast: false }); m.name = 'works-sign'; out.push(m);
      }
      for (const m of out) { m.matrixAutoUpdate = false; m.updateMatrix(); }
      return out;
    },
  };
  return api;
}

function thatchRoof(K, y, r, h, sides = 12, col = THATCH) {
  K.mat(DARK, 'wood'); K.lathe(0, y, 0, [[0, 0.3, 0.5], [r, 0, 0.7]], sides, { a0: Math.PI / sides });
  const rows = 4;
  for (let i = 0; i < rows; i++) {
    const t0 = i / rows, t1 = (i + 1.25) / rows, R = (t) => Math.max(0.05, r * (1 - t)), Y = (t) => h * t;
    K.mat(K.vary(col, 0.06), 'thatch');
    K.lathe(0, y, 0, [[R(t0) * 0.97, Y(t0) - 0.12, 0.7], [R(t0) + 0.12, Y(t0) - 0.05, 0.85], [R(t0) + 0.08, Y(t0) + 0.12, 1.05], [R(Math.min(1, t1)), Y(Math.min(1, t1)) + 0.02, 0.85]], sides, { a0: Math.PI / sides });
  }
  K.mat(mul(col, 0.75), 'thatch'); K.lathe(0, y + h * 0.82, 0, [[r * 0.24, 0, 0.8], [r * 0.22, 0.1], [0.05, h * 0.25]], sides);
  K.mat(DARK, 'wood'); K.cyl(0, y + h, 0, 0.07, 0.04, 0.9, 6);
}

/** Stilted observation hide with a thatched roof. Front faces +Z. */
export function lookout(B, text) {
  const { K, W } = B, hw = 2.6, hd = 2.1, y = 3.6, top = y + 2.7;
  const posts = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
  for (const [x, z] of posts) { K.mat(K.vary(WOOD, 0.08), 'wood'); K.cyl(x, -1, z, 0.2, 0.15, top + 1.2, 8, { k0: 0.7 }); }
  K.mat(DARK, 'wood');
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = posts[i], [x1, z1] = posts[(i + 1) % 4];
    K.beam([x0, 0.4, z0], [x1, y - 0.3, z1], 0.12, 0.16); K.beam([x1, 0.4, z1], [x0, y - 0.3, z0], 0.12, 0.16);
    K.beam([x0, y - 0.25, z0], [x1, y - 0.25, z1], 0.2, 0.3, { ext: 0.6 });
    K.beam([x0, top, z0], [x1, top, z1], 0.18, 0.22, { ext: 0.5 });
  }
  K.mat(WOOD2, 'planks'); K.box(0, y - 0.05, 0, hw * 2 + 0.9, 0.16, hd * 2 + 0.9, { b: 0.03 });
  // half walls and rails
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = posts[i], [x1, z1] = posts[(i + 1) % 4], len = Math.hypot(x1 - x0, z1 - z0);
    K.push((x0 + x1) / 2, y, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0));
    const w = i === 3 ? len - 1.4 : len, off = i === 3 ? -0.7 : 0;
    K.mat(0x9a7a48, 'thatch'); K.box(off, 0.5, 0, w, 0.9, 0.1, { b: 0, ao: 0.2 });
    K.mat(WOOD2, 'wood'); K.box(off, 1.0, 0, w, 0.1, 0.2, { b: 0.02 });
    K.mat(DARK, 'wood'); for (let k = 1; k < 4; k++) K.box(off - w / 2 + (k / 4) * w, 0.5, 0, 0.1, 1, 0.16, { b: 0 });
    K.pop();
  }
  // ladder
  K.mat(WOOD, 'wood');
  for (const s of [-0.4, 0.4]) K.beam([-hw - 1.6, -0.2, -hd + 0.7 + s], [-hw - 0.4, y + 0.6, -hd + 0.7 + s], 0.08, 0.1);
  for (let i = 1; i < 10; i++) { const t = i / 10; K.rod([-hw - 1.6 + 1.2 * t, -0.2 + (y + 0.8) * t, -hd + 0.3], [-hw - 1.6 + 1.2 * t, -0.2 + (y + 0.8) * t, -hd + 1.1], 0.04, 0.04, 5); }
  K.push(0, 0, 0, 0, 0, 0, [1.12, 1, 0.95]); thatchRoof(K, top - 0.1, 4.3, 3.0, 8); K.pop();
  K.mat(DARK, 'wood'); K.cyl(0, top + 2.6, 0, 0.06, 0.04, 2.4, 6);
  B.flag(0, top + 4.6, 0, 2.0, 0.7, 0x6a8a3a);
  // viewing scope and a hanging banner
  K.mat(0x3d4350); K.rod([1.2, y, hd - 0.5], [1.2, y + 1.3, hd - 0.5], 0.04, 0.04, 5);
  K.mat(0xe0aa48, 'plain', FX.gloss); K.rod([1.2, y + 1.3, hd - 0.9], [1.2, y + 1.4, hd + 0.1], 0.08, 0.12, 8);
  W.push(-1.3, top - 0.1, hd + 0.12); clothPanel(W, 1.0, 1.3, 0x6a8a3a, { stripes: [0x6a8a3a, 0x6a8a3a, 0xe8c060, 0x6a8a3a], nv: 4, amp: 0.15 }); W.pop();
  lantern(K, hw - 0.5, top - 0.5, hd - 0.3, 1.4);
  if (text) {
    K.mat(DARK, 'wood'); K.box(0, y - 0.75, hd + 0.5, 4.3, 1.15, 0.12, { b: 0.03 });
    B.sign(text, 0, y - 0.75, hd + 0.57, 4.1, 1.02);
  }
  K.push(hw + 0.9, 0, hd); crate(K, 0.9); K.pop(); K.push(hw + 1.0, 0.9, hd, 0.4); crate(K, 0.6); K.pop(); K.push(hw + 1.1, 0, hd - 1.1); barrel(K, 1.1); K.pop();
  return K.world(hw - 0.5, top - 0.5, hd - 0.3);
}

/** Log gateway with a thatched cap. */
export function gate(B, text, w = 6) {
  const { K } = B, h = 4.6;
  for (const s of [-1, 1]) {
    K.mat(WOOD, 'wood'); K.cyl(s * w / 2, -0.8, 0, 0.32, 0.26, h + 1, 10, { k0: 0.7 });
    K.mat(0xdcc08a, 'rope'); for (const y of [1.2, 1.35, h - 0.9, h - 0.75]) K.cyl(s * w / 2, y, 0, 0.33 - y * 0.01, 0.33 - y * 0.01, 0.1, 10);
    K.mat(0xb0a08a, 'stone'); for (let i = 0; i < 5; i++) K.ball(s * w / 2 + Math.cos(i * 1.26) * 0.45, 0.1, Math.sin(i * 1.26) * 0.45, 0.35, 0.28, 0.32, 7, 4, { wob: 0.15 });
    K.mat(DARK, 'wood'); K.beam([s * w / 2, h - 1.3, 0], [s * (w / 2 - 1.1), h - 0.1, 0], 0.16, 0.18);
    lantern(K, s * (w / 2 - 0.55), h - 1.6, 0.1, 1.3);
  }
  K.mat(WOOD, 'wood'); K.rod([-w / 2 - 0.8, h, 0], [w / 2 + 0.8, h, 0], 0.24, 0.24, 10, { bottom: true });
  for (const s of [-1, 1]) { K.mat(THATCH, 'thatch'); K.rbox(0, h + 0.45, s * 0.45, w + 2, 0.25, 1.3, s * 0.6, 0, 0, { b: 0.08 }); }
  K.mat(DARK, 'wood'); K.box(0, h - 0.95, 0, w - 1.8, 1.15, 0.12, { b: 0.03 });
  for (const s of [-1, 1]) K.rod([s * 1.4, h - 0.4, 0], [s * 1.4, h, 0], 0.03, 0.03, 4);
  B.sign(text, 0, h - 0.95, 0.07, w - 2, 1.05);
}

/** Split-rail fence along [x,z] points. */
export function rail(B, pts, ground) {
  const { K } = B; let prev = null;
  for (const [x, z] of pts) {
    const y = ground(x, z);
    K.mat(K.vary(WOOD, 0.1), 'wood'); K.rod([x, y - 0.5, z], [x + K.rnd(-0.05, 0.05), y + 1.25, z + K.rnd(-0.05, 0.05)], 0.12, 0.1, 6, { k0: 0.7 });
    if (prev) for (const h of [0.55, 1.0]) { K.mat(K.vary(WOOD2, 0.1), 'wood'); K.rod([prev[0], prev[1] + h, prev[2]], [x, y + h + K.rnd(-0.04, 0.04), z], 0.07, 0.07, 5); }
    prev = [x, y, z];
  }
}

/** Short boardwalk running along +Z. */
export function boardwalk(K, len, w = 2.2) {
  const n = Math.round(len / 0.45);
  for (let i = 0; i < n; i++) { K.mat(K.vary(0xb08050, 0.1), 'wood'); K.box(K.rnd(-0.04, 0.04), 0, (i + 0.5) * (len / n), w, 0.1, len / n - 0.05, { b: 0.015 }); }
  const bays = Math.max(1, Math.round(len / 2.5));
  for (const s of [-1, 1]) {
    K.mat(DARK, 'wood'); K.box(s * (w / 2 - 0.2), -0.15, len / 2, 0.15, 0.2, len, { b: 0, grain: 2 });
    for (let i = 0; i <= bays; i++) {
      const z = (i / bays) * len, x = s * (w / 2 + 0.05);
      K.mat(WOOD, 'wood'); K.cyl(x, -2.5, z, 0.13, 0.11, 3.5, 7, { k0: 0.6 });
      if (i < bays) { K.mat(0xdcc08a, 'rope'); K.tube(sag([x, 0.9, z], [x, 0.9, z + len / bays], 0.25, 6), 0.035, 4); }
    }
  }
}

// ---------- shore ----------
/** Beach parasol. */
export function parasol(K, a = 0xe85a44, b = 0xfff4e0) {
  K.push(0, 0, 0, 0, 0.12, 0.08);
  K.mat(0xf0e6d0, 'wood'); K.cyl(0, -0.4, 0, 0.05, 0.05, 3.2, 6);
  const n = 10, r = 1.9;
  for (let i = 0; i < n; i++) {
    K.mat(i % 2 ? a : b, 'cloth', FX.cloth);
    K.grid(2, 3, (u, v) => { const an = ((i + u) / n) * TAU, rr = r * (1 - v) + 0.02, sagk = Math.sin(u * Math.PI) * 0.08 * (1 - v); return [Math.cos(an) * rr, 2.25 + 0.65 * Math.sin(v * HP) - sagk, Math.sin(an) * rr]; }, { two: true });
    K.grid(2, 1, (u, v) => { const an = ((i + u) / n) * TAU; return [Math.cos(an) * r, 2.25 - v * (0.12 + 0.12 * Math.sin(u * Math.PI)), Math.sin(an) * r]; }, { two: true });
  }
  K.mat(a, 'plain', FX.gloss); K.ball(0, 2.95, 0, 0.1, 0.1, 0.1, 6, 4);
  K.pop();
}
export function towel(K, a, b = 0xfff4e0) {
  K.mat(a, 'cloth'); K.cells(1, 8, (u, v) => [(u - 0.5) * 1.1, 0.04, (v - 0.5) * 2.2], (i, j) => (j % 2 ? a : b), { n: () => [0, 1, 0] });
}
export function surfboard(K, a, b = 0xfff4e0, lean = 0.18) {
  K.push(0, -0.3, 0, 0, lean, 0.06);
  const w = (t) => 0.34 * Math.sin(Math.PI * (0.12 + t * 0.88)) ** 0.6 + 0.01;
  for (const s of [-1, 1]) {
    K.mat(a, 'plain', FX.gloss);
    K.grid(4, 10, (u, v) => { const x = u * 2 - 1; return [x * w(v), v * 2.7, s * 0.05 * (1 - x * x) + v * v * 0.08]; }, { n: (p, n) => (n[2] * s < 0 ? n.map((q) => -q) : n), col: (u) => (Math.abs(u - 0.5) < 0.1 ? b : a) });
  }
  K.pop();
}
/** Thatched beach shelter. */
export function shelter(B) {
  const { K } = B;
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; K.mat(WOOD, 'wood'); K.cyl(Math.cos(a) * 1.9, -0.6, Math.sin(a) * 1.9, 0.14, 0.12, 3.4, 7, { k0: 0.7 }); }
  K.mat(0xc09060, 'planks'); K.cyl(0, -0.4, 0, 2.3, 2.3, 0.7, 8);
  K.mat(WOOD2, 'wood'); K.cyl(0, 0.3, 0, 0.7, 0.7, 0.95, 10); K.mat(DARK, 'wood'); K.cyl(0, 1.25, 0, 0.95, 0.95, 0.1, 12);
  thatchRoof(K, 2.6, 3.2, 2.3, 10, 0xd0a860);
  B.flag(0, 5.6, 0, 1.6, 0.6, 0x2aa8b8);
  K.mat(DARK, 'wood'); K.cyl(0, 4.8, 0, 0.05, 0.04, 1.2, 5);
  // life ring
  K.push(1.34, 1.6, 1.5, 0.785);
  for (let i = 0; i < 8; i++) { K.push(0, 0, 0, 0, 0, (i / 8) * TAU); K.mat(i % 2 ? 0xfff4e0 : 0xe8503a, 'plain', FX.gloss); K.torus(0, 0, 0, 0.4, 0.11, 4, 6, TAU / 8); K.pop(); }
  K.pop();
}
export function starfish(K, x, y, z, r, col) {
  K.push(x, y, z, K.R() * 6);
  K.mat(col, 'plain');
  K.ball(0, 0.02, 0, r * 0.35, r * 0.14, r * 0.35, 6, 3);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; K.rod([0, 0.02, 0], [Math.cos(a) * r, 0.0, Math.sin(a) * r], r * 0.24, r * 0.06, 5); }
  K.pop();
}
export function shell(K, x, y, z, r, col) {
  K.push(x, y, z, K.R() * 6);
  K.mat(col, 'plain', FX.gloss);
  K.grid(8, 3, (u, v) => { const a = (u - 0.5) * 2.4, rr = r * v + 0.01, rib = 1 + 0.15 * Math.sin(u * 25); return [Math.sin(a) * rr, Math.sin(v * 2.6) * r * 0.35 * rib, Math.cos(a) * rr]; }, { n: () => [0, 1, 0] });
  K.pop();
}
export { barrel, crate };

/** Moored and cruising boats from the cape fleet, adapted to an arena. */
export function fleet(waterY) {
  const root = new THREE.Group(), anims = []; root.name = 'fleet';
  let seed = 300;
  const B = {
    wy: waterY, kit: () => new FloatKit(seed++), take() {}, anim: (f) => anims.push(f), object: (o) => root.add(o),
    add(K, { mat } = {}) { if (!K.n) return null; const m = capeMesh(K, { cast: false, ...(mat ? { mat } : {}) }); root.add(m); return m; },
  };
  const F = makeFleet(B);
  return { ...F, done() { F.finish(); root.traverse((o) => { if (o.isMesh) o.castShadow = false; }); for (const f of anims) f(0, 0); return { object: root, update(dt, t) { for (const f of anims) f(dt, t); } }; } };
}
// Same per-vertex bobbing pivot the cape materials read.
class FloatKit extends Kit {
  constructor(seed) { super(seed); this.bob = []; }
  float(x, y, z, amp, fn) { const a = this.n; fn(); this.bob.push([a, this.n, x, y, z, amp]); }
  geometry() {
    const g = super.geometry(), m = new Float32Array(this.n * 4);
    for (const [a, b, x, y, z, amp] of this.bob) for (let i = a; i < b; i++) m.set([x, y, z, amp], i * 4);
    g.setAttribute('aM', new THREE.BufferAttribute(m, 4));
    if (this.bob.length) g.boundingSphere.radius += 1;
    return g;
  }
}
