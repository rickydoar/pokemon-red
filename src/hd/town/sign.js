import * as THREE from 'three';
import { rng } from '../../core.js';
import { Kit, FX } from './kit.js';
import { mesh, signMat } from './mat.js';
import { paintSign, canvasTexture } from './tex.js';
import { PAL, FLOWERS, bush, tiles, label } from './parts.js';

const LW = 1.66, LH = 0.78, PW = 512, PH = Math.round(512 * (LH / LW));
const face = (g, x, y, text, seed) => paintSign(g, x, y, PW, PH, text, { bg: '#8a5432', fg: '#fff3d6', edge: '#e8b85a', seed, size: 0.5 });
function faces(T, rect) {
  label(T, rect, 0, 1.45, 0.068, LW, LH);
  T.push(0, 0, 0, Math.PI); label(T, rect, 0, 1.45, 0.068, LW, LH); T.pop();
}

function body(K, seed) {
  const wood = 0x8a5636;
  for (const s of [-1, 1]) {
    K.mat(wood, 'wood'); K.box(s * 0.95, 0.95, 0, 0.18, 2.5, 0.18, { b: 0.04, ao: 0.3 });
    K.mat(K.vary(PAL.stone, 0.08), 'stone'); K.box(s * 0.95, 0.08, 0, 0.36, 0.36, 0.36, { b: 0.07 });
  }
  K.mat(0x6e4430, 'wood'); K.box(0, 1.45, 0, 1.86, 0.92, 0.12, { b: 0.03 });
  K.mat(0xb07a4c, 'wood'); for (const y of [0.98, 1.92]) K.box(0, y, 0, 2.0, 0.1, 0.2, { b: 0.025 });
  K.mat(PAL.brass, 'plain', FX.gloss); for (const s of [-1, 1]) for (const y of [0.98, 1.92]) K.ball(s * 0.95, y, 0.11, 0.04, 0.04, 0.03, 6, 4);
  // little shingled roof
  for (const r of [0, Math.PI]) {
    K.push(0, 0, 0, r);
    const S = (u, t) => [u, 2.08 + t * 0.32, 0.42 * (1 - t)];
    K.mat(wood, 'wood'); K.rbox(0, 2.2, 0.21, 2.5, 0.07, 0.54, Math.atan2(0.32, 0.42), 0, 0, { b: 0.015 });
    tiles(K, S, 0.53, () => [-1.25, 1.25], { col: 0xb8553a, alt: 0xd07a40, tw: 0.32, step: 0.18, th: 0.04 });
    K.pop();
  }
  K.mat(0x8a3e2c, 'clay'); K.rod([-1.3, 2.44, 0], [1.3, 2.44, 0], 0.07, 0.07, 8, { bottom: true });
  bush(K, -0.6, 0.2, 0.15, 0.32, { flowers: FLOWERS[seed % 4], nf: 6, n: 3 });
  bush(K, 0.65, 0.15, 0.12, 0.24, { flowers: FLOWERS[(seed + 1) % 4], nf: 4, n: 2 });
}

export function makeSign(text, seed = 1) {
  const K = new Kit(seed), g = new THREE.Group();
  body(K, seed);
  g.add(mesh(K));
  const c = document.createElement('canvas'); c.width = PW; c.height = PH;
  face(c.getContext('2d'), 0, 0, text, seed);
  const T = new Kit(1); faces(T, [0, 0, 1, 1]);
  g.add(mesh(T, signMat(canvasTexture(c)), { cast: false }));
  return g;
}

/**
 * Many signs as two meshes: one for the bodies and one for the lettering, which shares an atlas.
 * list: [{ x, y, z, ry, text, seed }]. Each mesh carries userData.cell(v), the sign a vertex belongs to.
 */
export function makeSigns(list) {
  const g = new THREE.Group(); g.name = 'signs';
  const G = 8, cw = PW + G * 2, ch = PH + G * 2, cols = Math.min(list.length, 3), rows = Math.ceil(list.length / cols);
  const c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch;
  const x2 = c.getContext('2d'), one = document.createElement('canvas'); one.width = PW; one.height = PH;
  const o2 = one.getContext('2d');
  const K = new Kit(1), T = new Kit(1), ends = [];
  list.forEach(({ x, y, z, ry, text, seed }, i) => {
    K.R = rng(seed);
    K.push(x, y, z, ry); body(K, seed); K.pop(); ends.push(K.n);
    face(o2, 0, 0, text, seed);
    const px = (i % cols) * cw + G, py = Math.floor(i / cols) * ch + G;
    // repeat the border into the gutter so filtering matches a clamped texture
    x2.drawImage(one, px - G, py - G, cw, ch);
    x2.drawImage(one, 0, 0, 1, PH, px - G, py, G, PH); x2.drawImage(one, PW - 1, 0, 1, PH, px + PW, py, G, PH);
    x2.drawImage(one, 0, 0, PW, 1, px, py - G, PW, G); x2.drawImage(one, 0, PH - 1, PW, 1, px, py + PH, PW, G);
    x2.drawImage(one, px, py);
    T.push(x, y, z, ry);
    faces(T, [px / c.width, 1 - (py + PH) / c.height, (px + PW) / c.width, 1 - py / c.height]);
    T.pop();
  });
  const of = new Uint16Array(K.n); for (let i = 0, v = 0; i < ends.length; i++) while (v < ends[i]) of[v++] = i;
  const B = mesh(K), L = mesh(T, signMat(canvasTexture(c)), { cast: false });
  K.release(); T.release();
  B.userData.cell = (v) => of[v]; L.userData.cell = (v) => v >> 3;
  for (const m of [B, L]) { m.matrixAutoUpdate = false; g.add(m); }
  return g;
}
