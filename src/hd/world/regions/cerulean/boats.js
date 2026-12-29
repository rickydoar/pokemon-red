import * as THREE from 'three';
import { Kit, FX, curve } from '../../../town/kit.js';
import { townMat, clothMat } from '../../../town/mat.js';
import { bush, lantern } from '../../../town/parts.js';
import { C, BLOOM, HP } from './common.js';

// All boats share one hull mesh and one cloth mesh; bobbing happens in the vertex shader.

// aB: pivot and phase. aY: yaw, cruise radius, cruise speed.
const BOB = /* glsl */`
{
  vec3 piv = aB.xyz; float ph = aB.w;
  vec3 d = transformed - piv;
  float r = sin(uTime*1.3 + ph)*.035, p = sin(uTime*.9 + ph*1.7)*.015;
  float cs = cos(aY.x), sn = sin(aY.x);
  vec3 l = vec3(cs*d.x - sn*d.z, d.y, sn*d.x + cs*d.z);
  if (aY.y > 0.) r += .08*sign(aY.z);
  l.xy = mat2(cos(r), sin(r), -sin(r), cos(r))*l.xy;
  l.zy = mat2(cos(p), sin(p), -sin(p), cos(p))*l.zy;
  if (aY.y > 0.) {
    float an = ph + uTime*aY.z/aY.y;
    piv += vec3(cos(an), 0., sin(an))*aY.y;
    float yaw = atan(-sin(an)*sign(aY.z), cos(an)*sign(aY.z));
    cs = cos(yaw); sn = sin(yaw);
  }
  transformed = piv + vec3(cs*l.x + sn*l.z, l.y, -sn*l.x + cs*l.z) + vec3(0., sin(uTime*1.1 + ph)*.05, 0.);
}`;
function bobbing(base, key) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: base.side }); m.userData = base.userData;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s, r) => {
    base.onBeforeCompile(s, r);
    s.vertexShader = s.vertexShader.replace('varying vec3 vHdW;', 'attribute vec4 aB; attribute vec3 aY; varying vec3 vHdW;').replace('vS = aS; vT = uv;', `vS = aS; vT = uv;\n${BOB}`);
  };
  return m;
}

function hull(K, len, beam, depth, o) {
  const tr = o.transom ?? 0.55;
  const sheer = (t) => depth * 0.55 + depth * (o.sheer ?? 0.35) * (2 * t - 1) ** 2;
  const half = (t) => (beam / 2) * Math.max(0.01, t < 0.45 ? tr + (1 - tr) * Math.sin((t / 0.45) * HP) : Math.cos(((t - 0.45) / 0.55) * HP) ** 0.8);
  const keel = (t) => -depth * 0.4 + (t > 0.7 ? ((t - 0.7) / 0.3) ** 2 * depth * 0.5 : 0) + (t < 0.2 ? (1 - t / 0.2) * depth * (tr < 0.3 ? 0.5 : 0.15) : 0);
  const P = (t, v, s, inset = 0) => { const a = v * HP, w = half(t) * Math.sin(a) ** 0.7, k = keel(t); return [s * Math.max(0, w - inset), k + (sheer(t) - k) * (1 - Math.cos(a) ** 1.2) + inset * (1 - v), (t - 0.5) * len]; };
  const bands = [[0, 0.4, o.bottom], [0.4, 0.72, o.hull], [0.72, 0.8, o.band ?? C.gold], [0.8, 1, o.top]];
  for (const s of [-1, 1]) {
    for (const [a, b, colr] of bands) { K.mat(colr, 'wood'); K.grid(14, 2, (u, v) => [...P(u, a + (b - a) * v, s), 0.85 + v * 0.2], { flip: s > 0, su: len, sv: 0.3 }); }
    K.mat(o.inner ?? 0xd0a070, 'planks'); K.grid(14, 4, (u, v) => [...P(u, v, s, 0.05), 0.7 + v * 0.3], { flip: s < 0, su: len, sv: 1 });
    K.mat(o.rail ?? C.wood, 'wood'); K.tube(Array.from({ length: 15 }, (_, i) => P(i / 14, 1, s, 0.02)), 0.05, 5);
  }
  if (tr > 0.3) {
    const pts = []; for (let i = 5; i >= 0; i--) pts.push(P(0, i / 5, -1)); for (let i = 1; i <= 5; i++) pts.push(P(0, i / 5, 1));
    K.mat(o.hull, 'wood'); K.extrude(pts.map((p) => [p[0], p[1]]), -len / 2 - 0.03, -len / 2 + 0.05, { b: 0.01 });
  }
  K.mat(0xb88858, 'planks'); K.grid(8, 1, (u, v) => { const t = 0.12 + u * 0.7; return [(v * 2 - 1) * half(t) * 0.62, depth * 0.1, (t - 0.5) * len]; }, { flip: true, su: len, sv: 1 });
  return { P, half, sheer };
}

function rowboat(K, W, colr) {
  const len = 3.8, H = hull(K, len, 1.5, 0.7, { hull: C.white, top: colr, bottom: C.navy });
  for (const t of [0.15, 0.45, 0.72]) { K.mat(K.vary(0xc08a58, 0.06), 'wood'); K.box(0, H.sheer(t) - 0.18, (t - 0.5) * len, H.half(t) * 1.9, 0.05, 0.32, { b: 0.015 }); }
  for (const s of [-1, 1]) { K.mat(0xe0b888, 'wood'); K.rod([s * 0.3, 0.36, -1.2], [s * 0.15, 0.4, 1.0], 0.025, 0.025, 5); K.mat(colr, 'wood'); K.rbox(s * 0.31, 0.36, -1.35, 0.16, 0.03, 0.6, 0, -s * 0.07, 0, { b: 0 }); }
}

/** Canopied pleasure boat with curled ends. */
function gondola(K, W, colr) {
  const len = 5.6, H = hull(K, len, 1.7, 0.75, { hull: colr, top: C.white, bottom: C.navy, transom: 0.05, sheer: 0.8, rail: C.gold });
  K.mat(C.gold, 'plain', FX.gloss);
  for (const s of [-1, 1]) { const y = H.sheer(s > 0 ? 1 : 0); K.tube(curve([[0, y - 0.3, s * 2.6], [0, y + 0.3, s * 2.95], [0, y + 0.65, s * 2.85], [0, y + 0.6, s * 2.6]], 8), (t) => 0.08 - t * 0.04, 6); }
  K.mat(C.white, 'wood');
  for (const x of [-0.65, 0.65]) for (const z of [-1.1, 1.0]) K.cyl(x, 0.2, z, 0.04, 0.04, 1.75, 6);
  K.mat(C.rose, 'cloth'); for (const z of [-0.9, 0.8]) K.box(0, 0.4, z, 1.3, 0.16, 0.5, { b: 0.06 });
  W.mat(colr, 'cloth', FX.cloth); W.phase = W.R();
  W.cells(8, 6, (u, v) => [(u * 2 - 1) * 0.95, 1.9 + Math.sin(u * Math.PI) * 0.4, -1.4 + v * 2.7], (i) => (i % 2 ? C.white : colr), { n: (p) => [p[0] * 0.6, 1, 0] });
  W.swayFn = (x, y) => Math.max(0, 1.9 - y) * 0.3;
  for (const s of [-1, 1]) W.cells(1, 12, (u, v) => [s * 0.95, 1.9 - u * 0.22, -1.4 + v * 2.7], (i, j) => ((j >> 1) % 2 ? C.white : colr), { n: () => [s, 0.3, 0] });
  W.swayFn = null;
  lantern(K, 0, 1.95, 1.25, 0.8);
  bush(K, 0, 0.75, 1.9, 0.3, { flowers: BLOOM[0], nf: 7, n: 2 });
}

function sailboat(K, W, colr) {
  const len = 7, H = hull(K, len, 2.4, 1.3, { hull: C.white, top: colr, bottom: C.navy, transom: 0.7, sheer: 0.25 });
  K.mat(0xd8a870, 'planks');
  K.grid(12, 2, (u, v) => [(v * 2 - 1) * Math.max(0, H.half(u) - 0.04), H.sheer(u) - 0.1 + Math.sin(v * Math.PI) * 0.05, (u - 0.5) * len], { flip: true, su: len, sv: 2.4 });
  const dy = H.sheer(0.5) - 0.1, mz = 0.8, top = 9;
  K.mat(C.white, 'wood'); K.box(0, dy + 0.3, -0.3, 1.4, 0.65, 2.2, { b: 0.1 });
  K.mat(C.wood, 'wood'); K.box(0, dy + 0.66, -0.3, 1.55, 0.12, 2.35, { b: 0.05 });
  K.mat(C.navy, 'plain', FX.gloss); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.box(s * 0.7, dy + 0.35, -1 + i * 0.7, 0.03, 0.2, 0.4, { b: 0 });
  K.mat(0xc89058, 'wood'); K.cyl(0, dy, mz, 0.11, 0.06, top - dy, 8); K.rod([0, 2.3, mz], [0.4, 2.3, -2.8], 0.07, 0.06, 6);
  K.mat(0xeee4cc, 'rope'); K.tube([[0, top - 0.5, mz], [0, H.sheer(1), 3.4]], 0.02, 3); K.tube([[0, top - 0.2, mz], [0, H.sheer(0), -3.45]], 0.02, 3);
  const sail = (A, B, T, belly, stripe) => {
    W.mat(C.white, 'cloth', FX.cloth); W.phase = W.R(); W.sway = 0.05;
    W.cells(5, 10, (u, v) => { const vv = v * 0.98, p = A.map((a, i) => { const l = a + (T[i] - a) * vv, r = B[i] + (T[i] - B[i]) * vv; return l + (r - l) * u; }); p[0] += belly * Math.sin(u * Math.PI) * Math.sin(Math.min(1, vv + 0.1) * Math.PI); return p; }, (i, j) => stripe(j), { n: () => [1, 0.3, 0.2] });
    W.sway = 0;
  };
  sail([0, 2.45, mz - 0.12], [0.4, 2.45, -2.7], [0, top - 0.4, mz - 0.1], 0.45, (j) => (j === 2 || j === 3 || j === 7 ? colr : C.white));
  sail([0, H.sheer(1) + 0.5, 3.2], [0.6, 2.1, 1.3], [0, top - 1.3, mz + 0.4], 0.35, (j) => (j < 2 ? C.gold : C.white));
}

/** Swan pedal boat. */
function swan(K) {
  const len = 2.8, H = hull(K, len, 1.6, 0.6, { hull: C.white, top: C.white, band: C.pink, bottom: C.sky, transom: 0.7, rail: C.white, inner: 0xe8c8a0 });
  K.mat(C.rose, 'cloth'); K.box(0, 0.35, -0.4, 1.2, 0.14, 0.5, { b: 0.05 }); K.rbox(0, 0.65, -0.68, 1.2, 0.5, 0.12, -0.2, 0, 0, { b: 0.05 });
  K.mat(C.white, 'plain');
  K.tube(curve([[0, 0.3, 1.1], [0, 0.9, 1.45], [0, 1.4, 1.2], [0, 1.75, 1.3], [0, 1.8, 1.5]], 12), (t) => 0.24 - t * 0.13, 8);
  K.ball(0, 1.8, 1.52, 0.15, 0.15, 0.2, 10, 7, { ao: 0.1 });
  for (const s of [-1, 1]) {
    K.mat(C.white, 'plain'); K.push(s * 0.78, 0.6, -0.2, 0, 0.25, s * 0.15); K.ball(0, 0, 0, 0.12, 0.35, 0.85, 10, 6, { ao: 0.15 }); K.pop();
    K.mat(0x2a2a34); K.ball(s * 0.13, 1.84, 1.58, 0.03, 0.03, 0.03, 6, 4);
  }
  K.mat(0xf59a2a, 'plain'); K.rod([0, 1.78, 1.68], [0, 1.7, 1.95], 0.07, 0.02, 6);
  K.mat(C.white, 'plain'); K.push(0, H.sheer(0) + 0.15, -1.35, 0, -0.7); K.ball(0, 0, 0, 0.35, 0.15, 0.4, 8, 5); K.pop();
}

function buoy(K, W, colr) {
  K.mat(colr, 'plain', FX.gloss); K.lathe(0, -0.3, 0, [[0.3, 0], [0.45, 0.3], [0.4, 0.6]], 12);
  K.col(C.white); K.lathe(0, 0.3, 0, [[0.4, 0], [0.25, 0.3]], 12);
  K.col(colr); K.lathe(0, 0.6, 0, [[0.25, 0], [0.08, 0.3], [0.05, 0.8], [0, 0.85]], 10);
}

const KINDS = { row: rowboat, gondola, sail: sailboat, swan, buoy };

export class Fleet {
  constructor() { this.parts = [new Kit(31), new Kit(32)].map((K) => ({ K, B: [], Y: [] })); this.n = 0; }
  add(kind, x, y, z, ry, colr = C.blue, s = 1, cruise = [0, 0]) {
    const ph = this.n++ * 2.39; this.pad = Math.max(this.pad || 0, cruise[0]);
    for (const p of this.parts) p.K.push(x, y, z, ry, 0, 0, s);
    KINDS[kind](this.parts[0].K, this.parts[1].K, colr);
    for (const p of this.parts) { p.K.pop(); while (p.B.length < p.K.n * 4) { p.B.push(x, y, z, ph); p.Y.push(ry, cruise[0], cruise[1]); } }
  }
  build() {
    const g = new THREE.Group(); g.name = 'cerulean-boats';
    this.parts.forEach((p, i) => {
      if (!p.K.n) return;
      const geo = p.K.geometry(); geo.setAttribute('aB', new THREE.Float32BufferAttribute(p.B, 4)); geo.setAttribute('aY', new THREE.Float32BufferAttribute(p.Y, 3)); geo.boundingSphere.radius += this.pad;
      const m = new THREE.Mesh(geo, i ? bobbing(clothMat(), 'cerulean-boat-cloth') : bobbing(townMat(), 'cerulean-boat'));
      m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m);
    });
    return g;
  }
}
