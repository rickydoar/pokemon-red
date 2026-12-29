import * as THREE from 'three';
import { rng, fbm, smooth } from '../../../../core.js';
import { toon } from '../../../shared.js';
import { QK, TAU } from './common.js';
import { HARBOR, pol } from './harbor.js';

export function buildNature(X) {
  const { G, F } = X, R = rng(808), cv = G.CAVES.east;
  const slope = (x, z) => Math.hypot(F.height(x + 1.5, z) - F.height(x - 1.5, z), F.height(x, z + 1.5) - F.height(x, z - 1.5)) / 3;
  const nearCave = (x, z, r) => Math.hypot(x - cv.x, z - cv.z) < r;
  const nearBridge = (x, z) => Math.abs(x - 292) < 12 && z < -238;

  const open = (x, z) => X.noTrees.some(([a, b, r]) => Math.hypot(a - x, b - z) < r);

  // willows and blossom along the far bank of the grand canal
  let k0 = 0;
  for (let a = HARBOR.A0 + 2; a < HARBOR.A1 + 20; a += 9, k0++) {
    if (a > 28 && a < 72) continue;
    const [x, z] = pol(a + R() * 3, HARBOR.outer(a) + 4.5 + R() * 1.5);
    if (!X.mine(x, z, 2)) continue;
    const k = k0 % 3 === 1 ? 'willow' : 'blossom';
    X.add(k, x, z, 0.95 + R() * 0.25); X.take(x, z, 3);
  }

  // woods on the surrounding hills
  for (let i = 0; i < 7000; i++) {
    const x = 120 + R() * 300, z = -246 + R() * 180, r = R(), s = 0.85 + R() * 0.6;
    if (!X.owns(x, z) || z < -243) continue;
    const e = G.edgeDist(x, z); if (e < 3.5 || e > 100) continue;
    if (e > 50 && r > 0.45 * QK) continue;
    const h = F.height(x, z), wd = G.waterDist(x, z);
    if (h < -0.2 || wd < 3 || nearCave(x, z, 20) || nearBridge(x, z) || open(x, z) || slope(x, z) > 0.75) continue;
    const n = fbm(x * 0.045, z * 0.045);
    if (n < 0.37 || !X.free(x, z, e > 50 ? 4 : 2.8)) continue;
    const city = smooth(75, 40, Math.hypot(x - 292, z - 210)), grove = fbm(x * 0.03 + 20, z * 0.03);
    let k;
    if (wd < 9 && r < 0.6) k = 'willow';
    else if (x < 235 || h > 22) k = r < 0.55 ? 'pine' : r < 0.8 ? 'tree' : 'birch';
    else if (r < 0.15 + city * 0.45 + (grove - 0.5)) k = 'blossom';
    else if (r > 0.9) k = 'birch';
    else if (r > 0.84 && h > 8) k = 'pine';
    else k = 'tree';
    X.add(k, x, z, s, { space: 2.6 });
  }
  // a few rocks on the mountain slopes
  for (let i = 0; i < 500; i++) {
    const x = 195 + R() * 70, z = -244 + R() * 80, e = G.edgeDist(x, z), s = 1 + R() * 1.6;
    if (e < 5 || e > 30 || nearCave(x, z, 18) || open(x, z) || !X.free(x, z, 4)) continue;
    if (R() < 0.2) X.add(i % 3 ? 'boulder' : 'cliff', x, z, i % 3 ? s : 0.8, { space: 4 });
  }
  for (let i = 0; i < 400; i++) {
    const x = 210 + R() * 50, z = -240 + R() * 40, r = R();
    if (G.edgeDist(x, z) > 6 || nearCave(x, z, 10) || !X.free(x, z, 1) || !G.clear(x, z, 0.5)) continue;
    if (r < 0.08) X.add('pebbles', x, z, 1 + R() * 0.5);
    else if (r < 0.1 && x < 235) X.add('mushroom', x, z, 1.2);
  }

  // undergrowth, flowers and shore plants
  const N = Math.round(5000 * QK);
  for (let i = 0; i < N; i++) {
    const x = 205 + R() * 175, z = -245 + R() * 110, r = R(), s = R();
    const e = G.edgeDist(x, z); if (e > 25 || nearCave(x, z, 9) || nearBridge(x, z)) continue;
    const wd = G.waterDist(x, z), h = F.height(x, z);
    if (wd < 2.5) {
      if (!X.free(x, z, 1)) continue;
      if (wd < -1.5 && wd > -5 && r < 0.3) X.add('lily', x, z, 0.9 + s * 0.6, { y: G.WATER_Y });
      else if (wd > -1 && r < 0.5) X.add(r < 0.38 ? 'reeds' : 'rock', x, z, 0.7 + s * 0.6, { space: 0.7 });
      continue;
    }
    if (slope(x, z) > 0.6) continue;
    const inTown = Math.hypot(x - 292, z - 210) < 34;
    if (e > -1.5 && e < 6 && r < 0.5 && X.free(x, z, 1.3) && X.clear(x, z, 1)) {
      X.add(r < 0.32 ? 'bush' : x < 240 ? (r < 0.42 ? 'rock' : 'fern') : 'fern', x, z, 0.8 + s * 0.6, { space: 1.1 });
      continue;
    }
    if (F.mask('grass', x, z) < 0.7 || G.tallAt(x, z) > 0.01 || G.pathDist(x, z) < 1.2 || G.buildingDist(x, z) < 1.5 || !X.free(x, z, 0.6)) continue;
    const patch = fbm(x * 0.11 + 40, z * 0.11);
    if (patch < (inTown ? 0.47 : 0.52)) continue;
    const pals = inTown ? [2, 3, 7, 0, 4] : [0, 1, 2, 3, 6, 7];
    X.add('flowers', x, z, 0.9 + s * 0.6, { tint: pals[Math.floor(fbm(x * 0.06, z * 0.06 + 9) * 17) % pals.length] });
  }

  // fallen petals beneath the blossom trees
  const pos = [], colr = [], idx = [], c = new THREE.Color();
  for (const [k, x, z, s] of X.trees) {
    if (k !== 'blossom') continue;
    const n = Math.round(60 * QK);
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * 4.2 * s, px = x + Math.cos(a) * d + 0.8, pz = z + Math.sin(a) * d + 0.5;
      if (G.buildingDist(px, pz) < 0.3 || (!X.free(px, pz, 0) && d > 2.8)) continue;
      const y = F.height(px, pz) + 0.035, q = R() * TAU, l = 0.05 + R() * 0.035, b = pos.length / 3, cs = Math.cos(q) * l, sn = Math.sin(q) * l;
      pos.push(px - cs, y, pz - sn, px - sn * 0.6, y, pz + cs * 0.6, px + cs, y, pz + sn, px + sn * 0.6, y, pz - cs * 0.6);
      c.set(R() < 0.5 ? 0xffa8c4 : 0xffd0de); for (let j = 0; j < 4; j++) colr.push(c.r, c.g, c.b);
      idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
  }
  if (idx.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    const nr = new Float32Array(pos.length); for (let i = 1; i < nr.length; i += 3) nr[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, toon({ vertexColors: true, side: THREE.DoubleSide, keepNormal: true, soft: 0.4 })); m.receiveShadow = true; m.userData.noReflect = true; X.obj(m);
  }
}
