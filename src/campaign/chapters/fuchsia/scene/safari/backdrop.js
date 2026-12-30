import * as THREE from 'three';
import { rng, fbm, smooth, lerp } from '../../../../../core.js';
import { toon, QUALITY } from '../../../../../hd/shared.js';
import { eastK, westK } from './look.js';

// Open plain beyond the terrain, dotted with far mesas and acacia silhouettes, in one mesh.

export function createBackdrop(F) {
  const R = rng(2024), P = [], N = [], Cc = [], I = [];
  const cx = F.x0 + F.w / 2, cz = F.z0 + F.d / 2, hw = F.w / 2, hd = F.d / 2;
  const col = (h) => new THREE.Color(h);
  const gold = col(0xc8a048), gold2 = col(0xb08a3c), red = col(0xb8704a), green = col(0x5e8a3e), tmp = new THREE.Color();
  const edgeH = (x, z) => F.height(Math.min(F.x0 + F.w, Math.max(F.x0, x)), Math.min(F.z0 + F.d, Math.max(F.z0, z)));
  const outD = (x, z) => Math.max(Math.abs(x - cx) - hw, Math.abs(z - cz) - hd, 0);
  const H = (x, z) => { const d = outD(x, z); return lerp(edgeH(x, z) - 0.3, 4 + (fbm(x * 0.006, z * 0.006, 3) - 0.4) * 30, smooth(0, 120, d)); };
  const v = (x, y, z, nx, ny, nz, c, k = 1) => { P.push(x, y, z); N.push(nx, ny, nz); Cc.push(c.r * k, c.g * k, c.b * k); return P.length / 3 - 1; };

  // rings that start on the terrain's rectangle
  const S = 160, rings = [0, 6, 16, 30, 50, 80, 120, 180, 260, 380, 560, 800];
  const per = (i, d) => {
    const t = ((i % S) / S) * 4, side = Math.floor(t), f = (t - side) * 2 - 1, a = hw + d, b = hd + d;
    return side === 0 ? [cx + f * a, cz - b] : side === 1 ? [cx + a, cz + f * b] : side === 2 ? [cx - f * a, cz + b] : [cx - a, cz - f * b];
  };
  rings.forEach((d, j) => {
    for (let i = 0; i < S; i++) {
      const [x, z] = per(i, d), y = H(x, z), e = 4;
      const nx = H(x - e, z) - H(x + e, z), nz = H(x, z - e) - H(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      const fade = 1 - smooth(100, 300, d);
      tmp.copy(gold).lerp(gold2, fbm(x * 0.02, z * 0.02, 2)).lerp(red, eastK(x, z) * 0.7 * fade).lerp(green, westK(x, z) * fade);
      v(x, y, z, nx / l, (2 * e) / l, nz / l, tmp);
      if (j) { const a = (j - 1) * S + i, b = (j - 1) * S + ((i + 1) % S); I.push(a, b, b + S, a, b + S, a + S); }
    }
  });

  // faceted solid of revolution
  const lathe = (x, y, z, prof, n, cols, jit = 0, sx = 1) => {
    const J = Array.from({ length: n }, () => 1 + (R() - 0.5) * jit), a0 = R() * 6;
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], c = cols[k % cols.length];
      for (let i = 0; i < n; i++) {
        const q = (ii, r, yy) => { const a = a0 + (ii / n) * 6.2832, m = r * J[ii % n]; return [x + Math.cos(a) * m * sx, y + yy, z + Math.sin(a) * m]; };
        const am = a0 + ((i + 0.5) / n) * 6.2832, dr = r0 - r1, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
        const nx = (Math.cos(am) * dy) / l, ny = dr / l, nz = (Math.sin(am) * dy) / l, t = 0.92 + R() * 0.14;
        const A = v(...q(i, r0, y0), nx, ny, nz, c, t * 0.9), B = v(...q(i + 1, r0, y0), nx, ny, nz, c, t * 0.9), C = v(...q(i + 1, r1, y1), nx, ny, nz, c, t), D = v(...q(i, r1, y1), nx, ny, nz, c, t);
        I.push(A, C, B, A, D, C);
      }
    }
  };
  const reds = [0xb05a3a, 0xc87048, 0xa85034, 0xd89060].map(col), tans = [0xa8907c, 0xb49c86, 0x9e8674, 0xbca690].map(col);
  const leafC = [0x5a6a34, 0x7e8a3a, 0x9aa044].map(col), bark = [col(0x6a5040)];
  const spot = (d0, d1) => per(Math.floor(R() * S), d0 + R() * (d1 - d0));
  for (let i = 0; i < 11; i++) {
    const [x, z] = per(Math.floor(((i + R() * 0.6) / 11) * S), 200 + R() * 250), r = 22 + R() * 30, h = 22 + R() * 26;
    lathe(x, H(x, z) - 8, z, [[r * 1.7, 0], [r * 1.1, h * 0.4], [r, h * 0.55], [r * 0.8, h * 0.62], [r * 0.75, h], [0, h * 1.02]], 13, x > 60 ? reds : tans, 0.4, 1 + R() * 0.8);
  }
  const nT = Math.round(260 * Math.max(0.5, QUALITY.k));
  for (let i = 0; i < nT; i++) {
    const [x, z] = spot(4, 220), y = H(x, z) - 0.5, s = 1 + R() * 0.9;
    if (fbm(x * 0.02 + 9, z * 0.02, 2) < 0.45) continue;
    lathe(x, y, z, [[0.45 * s, 0], [0.25 * s, 6 * s]], 4, bark);
    lathe(x, y + 5.6 * s, z, [[0.5 * s, 0], [4.8 * s, 0.5 * s], [4.2 * s, 1.4 * s], [0, 2.1 * s]], 7, leafC, 0.3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
  g.setIndex(I);
  const m = new THREE.Mesh(g, toon({ vertexColors: true, key: 'safari-backdrop', ramp: 0, soft: 0.3, side: THREE.DoubleSide, keepNormal: true,
    frag: 'diffuseColor.rgb *= .9 + .2*texture2D(uNoise, vHdW.xz/60.).r;' }));
  m.name = 'safari-backdrop'; m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.noReflect = true;
  return m;
}
