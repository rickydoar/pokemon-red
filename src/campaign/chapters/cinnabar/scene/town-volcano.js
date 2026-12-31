import * as THREE from 'three';
import { shader } from '../../../../hd/shared.js';
import { rng } from '../../../../core.js';
import { CFX } from '../../../../hd/world/civic/mat.js';
import { TOWN, townLand as L } from '../layout/town.js';
import { TAU, Q, count, boulder, spire, columns } from './town-kit.js';

// Crags on the volcano, its crater fire and the plume above it.

const ROCKS = [0x4a444c, 0x544c52, 0x5e4e4e, 0x423e46];

export function buildVolcano(W) {
  const [cx, cz, R] = TOWN.volcano, { fx } = W, rnd = rng(99);
  const top = L.floor + 1;

  // plume: emitted first so nearer steam draws over it
  fx.smoke(cx, top + 2, cz, { n: 46, rise: 120, drift: 150, r0: 9, r1: 42, spread: 6, speed: 0.022, alpha: 0.92, col: 0x8a7c80, hard: 1, heat: 1.3, far: 3000 });
  fx.smoke(cx, top + 4, cz, { n: 16, rise: 60, drift: 50, r0: 6, r1: 20, spread: 5, speed: 0.04, alpha: 0.8, col: 0x5e5458, hard: 1, heat: 1.6, far: 3000 });
  fx.glow(cx, top + 10, cz, 26, [0.7, 0.2, 0.04], 3000);
  fx.glow(cx, top + 22, cz, 55, [0.35, 0.1, 0.03], 3000);
  fx.embers(cx, top + 4, cz, { n: 40, spread: 7, rise: 45, size: 0.45, speed: 0.12, far: 1500 });

  W.chunk((K) => {
    // teeth around the rim
    const nT = 22;
    for (let i = 0; i < nT; i++) {
      const a = (i / nT) * TAU + rnd() * 0.15, r = L.rim * (1.0 + rnd() * 0.08), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const h = 3 + rnd() * 6, w = 2 + rnd() * 1.8;
      if (L.lava(x, z) < 3) continue;
      spire(K, x, W.gy(x, z) - 1.5, z, w, h, ROCKS[i % 4]);
    }
    // buttress crags down the flanks
    const nC = count(40, 24);
    for (let i = 0; i < nC; i++) {
      const a = rnd() * TAU, d = (0.3 + rnd() * 0.7) * R, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const s = 1.8 + rnd() * 2.4;
      if (L.lava(x, z) < s + 1 || W.edge(x, z) < s + 5 || W.coast(x, z) > -3) continue;
      const y = W.gy(x, z);
      K.push(x, y - s * 0.6, z, -a);
      if (i % 3 === 0) spire(K, 0, 0, 0, s, s * 1.9, ROCKS[i % 4], { sq: 0.7 });
      else boulder(K, 0, 0, 0, s * 2.0, s * 1.2, s * 0.9, ROCKS[i % 4], { rings: [[1.1, -0.6], [1.0, 0.3], [0.7, 0.7], [0.3, 1]] });
      K.pop();
    }
    // levees of cooled rock along each flow
    L.flows.forEach((f, fi) => {
      const P = f.pts;
      for (let k = 4; k < P.length - 1; k += Q < 0.6 ? 6 : 3) {
        const [x, z, w] = P[k], [bx, bz] = P[k + 1], l = Math.hypot(bx - x, bz - z) || 1, nx = -(bz - z) / l, nz = (bx - x) / l;
        for (const s of [-1, 1]) {
          if (rnd() < 0.5) continue;
          const o = w + 1.2 + rnd() * 1.2, px = x + nx * o * s, pz = z + nz * o * s, r = 0.7 + rnd() * 1.1;
          if (L.lava(px, pz) < 0.4) continue;
          boulder(K, px, W.gy(px, pz) - 0.2, pz, r * 1.2, r * 0.9, r, 0x3e363c, { n: 6 });
        }
      }
      // heat and smoke along the flow
      for (let k = 6; k < P.length; k += 7) {
        const [x, z, w] = P[k], y = W.gy(x, z);
        fx.glow(x, y + 2, z, 4 + w, [0.22, 0.05, 0.01], 400);
        fx.embers(x, y + 0.5, z, { n: 5, spread: w, rise: 8, size: 0.12, speed: 0.2, far: 250 });
      }
      const [ex, ez, ew] = P[P.length - 1], ey = W.gy(ex, ez);
      if (ey < 0.2) {
        // where lava meets the sea
        let k = P.length - 1; while (k > 0 && W.gy(P[k][0], P[k][1]) < -0.6) k--;
        const [sx, sz] = P[k];
        fx.smoke(sx, 0, sz, { n: 18, rise: 30, drift: 25, r0: 3, r1: 11, spread: 3, speed: 0.06, alpha: 0.75, col: 0xf4ece6, hard: 0.7, heat: 0.5, far: 900 });
        fx.glow(sx, 1.5, sz, 7, [0.35, 0.1, 0.02], 600);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; boulder(K, sx + Math.cos(a) * 5, -1, sz + Math.sin(a) * 5, 1.6, 1.5 + rnd() * 1.5, 1.4, 0x3a343a); }
      } else {
        fx.smoke(ex, ey + 1, ez, { n: 10, rise: 16, drift: 10, r0: 1.5, r1: 5, spread: 2, speed: 0.07, alpha: 0.45, col: 0x8a8084, hard: 0.5, heat: 0.8, far: 500 });
        fx.fire(ex, ey, ez, 2.2);
        const n = 12;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU, px = ex + Math.cos(a) * (ew + 1.4), pz = ez + Math.sin(a) * (ew + 1.4);
          if (L.lava(px, pz) < 0.5) continue;
          boulder(K, px, W.gy(px, pz) - 0.3, pz, 1.5, 1.0 + rnd() * 1.2, 1.3, 0x3e363c);
        }
      }
      if (fi === 0) { const [x, z] = P[Math.floor(P.length * 0.45)]; fx.smoke(x, W.gy(x, z) + 1, z, { n: 8, rise: 18, drift: 12, r0: 1.5, r1: 5, spread: 1.5, speed: 0.06, alpha: 0.4, col: 0x9a8e90, hard: 0.5, heat: 0.6, far: 500 }); }
    });
    // lava fountains in the crater
    for (let i = 0; i < 5; i++) { const a = i * 1.3; fx.fire(cx + Math.cos(a) * 4, top - 1, cz + Math.sin(a) * 4, 5); }
    // cinder cone vent
    const vx = cx + 24, vz = cz - 20, vy = W.gy(vx, vz);
    K.mat(0xff6a20, 'plain', CFX.pulse); K.cyl(vx, vy - 0.5, vz, 2.2, 2.2, 1.0, 10, { b: 0 });
    fx.glow(vx, vy + 3, vz, 8, [0.6, 0.18, 0.04], 600);
    fx.smoke(vx, vy + 1, vz, { n: 14, rise: 40, drift: 40, r0: 2.5, r1: 12, spread: 2, speed: 0.04, alpha: 0.7, col: 0xa89a98, hard: 0.9, heat: 0.8, far: 1500 });
    // basalt organ pipes at the foot facing town
    for (const [x, z, r, h] of [[-46, -22, 3.5, 5], [-24, -26, 2.6, 3.5], [3, -28, 3, 4], [16, -40, 3.5, 5], [20, -60, 3, 5], [-57, -32, 3, 4.5]]) {
      if (L.lava(x, z) < r) continue;
      columns(K, x, W.gy(x, z), z, r, h, { gy: W.gy, col: 0x4e4850, r: 0.6, sink: 3 });
      W.take(x, z, r);
    }
  }, 900);
}

/** Stand-in lava ribbons, used only if the terrain shader could not be extended. */
export function fallbackLava(W) {
  const pos = [], uv = [], idx = [];
  for (const f of L.flows) {
    const base = pos.length / 3, P = f.pts;
    P.forEach(([x, z, w, s], k) => {
      const [ax, az] = P[Math.max(0, k - 1)], [bx, bz] = P[Math.min(P.length - 1, k + 1)], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
      for (const o of [-1, 0, 1]) { const px = x + nx * w * o, pz = z + nz * w * o; pos.push(px, W.gy(px, pz) + 0.5, pz); uv.push(o, s); }
      if (k) { const i = base + k * 3; idx.push(i - 3, i, i - 2, i - 2, i, i + 1, i - 2, i + 1, i - 1, i - 1, i + 1, i + 2); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({ side: THREE.DoubleSide,
   
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 vU; varying vec3 vW; void main(){ float n = texture2D(uNoise, vec2(vU.x*.3, vU.y*.05 - uTime*.05)).r; float h = 1. - abs(vU.x) + (n - .5); gl_FragColor = vec4(hdDim(hdFog(mix(vec3(1.2,.15,.02), vec3(3.,1.2,.2), smoothstep(.2,1.,h)), vW)), 1.); }' }));
  W.group.add(m);
}
