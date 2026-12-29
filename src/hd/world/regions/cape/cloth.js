import * as THREE from 'three';
import { toon, U, GLSL } from '../../../shared.js';
import { paintSign, canvasTexture } from '../../../town/tex.js';

// Pennants, windsocks, kites and the bridge's name board, all in one atlas.

const W = 1024, H = 512;
// name -> [x, y, w, h]
const RECTS = {
  sign: [0, 0, 1024, 200],
  f1: [0, 200, 256, 100], f2: [256, 200, 256, 100], f3: [0, 300, 256, 100], sock: [256, 300, 256, 100],
  p0: [0, 400, 100, 100], p1: [100, 400, 100, 100], p2: [200, 400, 100, 100], p3: [300, 400, 100, 100], line: [400, 400, 100, 100],
  kite: [512, 200, 256, 256], kite2: [768, 200, 256, 256],
};

function paint() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const inRect = (k, fn) => { const [x, y, w, h] = RECTS[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  const GOLD = '#f6c445';
  for (const [k, a, b] of [['f1', '#d8403a', '#fbf3e0'], ['f2', '#2a62c0', GOLD], ['f3', GOLD, '#2a62c0']]) inRect(k, (w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, h * 0.36, w, h * 0.28); g.fillRect(0, 0, 30, h);
  });
  inRect('sock', (w, h) => { for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#fbf6ec' : '#f0642e'; g.fillRect((i * w) / 5, 0, w / 5 + 1, h); } });
  const [sx, sy, sw, sh] = RECTS.sign;
  paintSign(g, sx, sy, sw, sh, 'NUGGET BRIDGE', { bg: '#3a2c34', fg: '#f6c04a', edge: '#e0a030', size: 0.56, shadow: 'rgba(10,4,8,.8)' });
  ['#2a62c0', GOLD, '#fbf3e0', '#d8403a'].forEach((col, i) => inRect('p' + i, (w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); }));
  for (const [k, a, b] of [['kite', '#e8483a', '#ffd04a'], ['kite2', '#2f8ad8', '#fbf6ec']]) inRect(k, (w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
    g.fillStyle = '#fff8e8'; g.beginPath(); g.arc(w / 2, h / 2, 40, 0, 7); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(w / 2, h / 2, 24, 0, 7); g.fill();
  });
  inRect('line', (w, h) => { g.fillStyle = '#f4ecdc'; g.fillRect(0, 0, w, h); });
  return canvasTexture(c);
}

// aC: x = freedom 0..1, y = phase, z = amplitude, w = mode (0 hanging, 1 flying, 2 rigid, 3 kite)
const WAVE = /* glsl */`
if (aC.z > 0.) {
  float g = hdGust(transformed.xz);
  float f = aC.x, ph = aC.y * 6.283;
  vec2 d = uWind.xy;
  float t = uTime * 3.2 + ph + g;
  if (aC.w < .5) {
    float wv = sin(t - f * 4.) * .6 + sin(t * 1.7 - f * 7. + transformed.x) * .3;
    float a = aC.z * f * (.6 + g * .8);
    transformed.xz += d * a * (.7 + wv * .6);
    transformed.xz += vec2(-d.y, d.x) * a * .4 * sin(t * 1.3 - f * 5.);
    transformed.y += a * (.25 + .2 * wv);
  } else if (aC.w > 2.5) {
    // kite: f = 1 at the kite, > 1 along its tail
    vec2 sd = vec2(-d.y, d.x);
    float k = min(f, 1.), tl = max(f - 1., 0.), tt = uTime * .7 + ph;
    vec3 o = vec3(0.);
    o.xz = sd * (sin(tt) * 1.6 + sin(tt * 2.3) * .5);
    o.y = sin(tt * 1.4 + 1.) * .9 + g * .6;
    o.xz += sd * sin(uTime * 6. - tl * 9. + ph) * .45 * tl;
    o.y += cos(uTime * 5. - tl * 7. + ph) * .25 * tl;
    transformed += o * k * aC.z;
  } else {
    float wv = sin(t * 2.2 - f * 7.) ;
    float a = aC.z * f * (.7 + g * .6);
    transformed.xz += vec2(-d.y, d.x) * a * wv;
    transformed.y += a * (.5 * sin(t * 1.6 - f * 5.) - .5 * (1. - min(g, 1.)));
  }
}`;

let mat, depth;
function materials() {
  if (mat) return;
  mat = toon({
    map: paint(), side: THREE.DoubleSide, key: 'cape-banner', trans: 0.6, soft: 0.3, amb: 1.25,
    vhead: 'attribute vec4 aC; varying float vRigid;',
    vert: `vRigid = step(1.5, aC.w) * step(aC.w, 2.5);\n${WAVE}`,
    fhead: 'varying float vRigid;',
    outc: 'if (vRigid > .5) outgoingLight = max(outgoingLight, diffuseColor.rgb * .7);',
  });
  depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.customProgramCacheKey = () => 'cape-banner-depth';
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\nattribute vec4 aC;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${WAVE}`);
  };
}

export class Banners {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; this.k = 0; }
  /** Grid in a local frame. f(u, v) -> [x, y, z, freedom]; v runs top to bottom. */
  sheet(name, o, ry, nu, nv, f, amp, mode) {
    const [rx, ry0, rw, rh] = RECTS[name], cs = Math.cos(ry), sn = Math.sin(ry), base = this.p.length / 3, ph = (this.k = (this.k + 0.618) % 1);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, [x, y, z, fr] = f(u, v);
      this.p.push(o[0] + x * cs + z * sn, o[1] + y, o[2] - x * sn + z * cs);
      this.n.push(sn, 0.15, cs);
      this.uv.push((rx + 2 + u * (rw - 4)) / W, 1 - (ry0 + 2 + v * (rh - 4)) / H);
      this.c.push(fr, ph, amp, mode);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; this.i.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  /** Pennant flying downwind from o. */
  pennant(name, o, len, h, amp = 0.3) {
    const d = U.uWind.value, ry = Math.atan2(-d.y, d.x);
    this.sheet(name, o, ry, 8, 2, (u, v) => [u * len, (0.5 - v) * h * (1 - u * 0.92), 0, u], amp, 1);
  }
  /** Windsock: an open tapered tube. */
  sock(o, len, r) {
    const d = U.uWind.value, ry = Math.atan2(-d.y, d.x);
    this.sheet('sock', o, ry, 8, 10, (u, v) => { const a = v * Math.PI * 2, rr = r * (1 - u * 0.5); return [u * len, Math.cos(a) * rr - u * u * 0.25, Math.sin(a) * rr, u]; }, 0.25, 1);
  }
  tri(name, o, ry, w, h) { this.sheet(name, o, ry, 1, 2, (u, v) => [(u - 0.5) * w * (1 - v * 0.98), -v * h, 0, v], 0.16, 0); }
  sign(o, ry, w, h) { this.sheet('sign', o, ry, 1, 1, (u, v) => [(u - 0.5) * w, (0.5 - v) * h, 0, 0], 0, 2); }
  /** String of pennants between two points. */
  bunting(A, B, drop, n) {
    const ry = Math.atan2(-(B[2] - A[2]), B[0] - A[0]), w = Math.min(0.5, (Math.hypot(B[0] - A[0], B[2] - A[2]) / n) * 0.8);
    const at = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
    this.sheet('line', [0, 0, 0], 0, 10, 1, (u, v) => { const p = at(u); return [p[0], p[1] - v * 0.03, p[2], 0]; }, 0, 0);
    for (let i = 0; i < n; i++) this.tri('p' + (i % 4), at((i + 0.5) / n), ry, w, w * 1.2);
  }
  /** Kite tethered at A, flying downwind. */
  kite(name, A, dist, up, size = 1.6, side = 0) {
    const d = U.uWind.value, l = Math.hypot(d.x, d.y), wx = d.x / l, wz = d.y / l, sx = -wz, sz = wx;
    const K = [A[0] + wx * dist + sx * side, A[1] + up, A[2] + wz * dist + sz * side];
    const ph = (this.k + 0.618) % 1, keep = () => { this.k = (ph - 0.618 + 1) % 1; };
    // turned partway across the wind so the face reads from the path
    const fx = sx * 0.6 + wx * 0.8, fz = sz * 0.6 + wz * 0.8;
    const P = (a, b, c = 0) => [K[0] + fx * a + wx * (c + b * 0.6), K[1] + b, K[2] + fz * a + wz * (c + b * 0.6)];
    keep();
    this.sheet(name, [0, 0, 0], 0, 4, 4, (u, v) => {
      const w = (v < 0.35 ? v / 0.35 : (1 - v) / 0.65) * size * 0.75 + 0.01, a = (u - 0.5) * 2;
      return [...P(a * w, (0.4 - v) * size * 2, Math.abs(a) * w * 0.35), 1];
    }, 1, 3);
    for (const o of [0, 1]) {
      keep();
      this.sheet('line', [0, 0, 0], 0, 10, 1, (u, v) => [A[0] + (K[0] - A[0]) * u + (o ? v * 0.04 : 0), A[1] + (K[1] - A[1]) * u - Math.sin(u * Math.PI) * 1.2 + (o ? 0 : v * 0.04), A[2] + (K[2] - A[2]) * u, u], 1, 3);
    }
    const T = P(0, -1.2 * size), tail = (t) => [T[0] + wx * t * 4.5, T[1] - t * 2.6, T[2] + wz * t * 4.5];
    keep();
    this.sheet('p1', [0, 0, 0], 0, 12, 1, (u, v) => { const p = tail(u); return [p[0] + sx * (v - 0.5) * 0.12, p[1] + (v - 0.5) * 0.12, p[2] + sz * (v - 0.5) * 0.12, 1 + u]; }, 1, 3);
    for (let i = 1; i <= 5; i++) {
      const t = i / 5.5, p = tail(t);
      keep();
      this.sheet(i % 2 ? 'p3' : 'p2', [0, 0, 0], 0, 2, 1, (u, v) => { const a = (u - 0.5) * 0.9, b = (v - 0.5) * (0.1 + Math.abs(a)); return [p[0] + sx * a, p[1] + b, p[2] + sz * a, 1 + t]; }, 1, 3);
    }
  }
  build() {
    if (!this.i.length) return null;
    materials();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 4));
    g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 3;
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = depth; m.matrixAutoUpdate = false;
    return m;
  }
}
