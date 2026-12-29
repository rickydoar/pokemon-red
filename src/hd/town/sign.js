import * as THREE from 'three';
import { Kit, FX } from './kit.js';
import { mesh, signMat } from './mat.js';
import { paintSign, canvasTexture } from './tex.js';
import { PAL, FLOWERS, bush, tiles, label } from './parts.js';

export function makeSign(text, seed = 1) {
  const K = new Kit(seed), g = new THREE.Group(), wood = 0x8a5636;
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
  g.add(mesh(K));
  const w = 1.66, h = 0.78, c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * (h / w));
  paintSign(c.getContext('2d'), 0, 0, c.width, c.height, text, { bg: '#8a5432', fg: '#fff3d6', edge: '#e8b85a', seed, size: 0.5 });
  const T = new Kit(1); label(T, [0, 0, 1, 1], 0, 1.45, 0.068, w, h);
  T.push(0, 0, 0, Math.PI); label(T, [0, 0, 1, 1], 0, 1.45, 0.068, w, h); T.pop();
  g.add(mesh(T, signMat(canvasTexture(c)), { cast: false }));
  return g;
}
