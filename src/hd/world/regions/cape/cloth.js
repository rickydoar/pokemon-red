import * as THREE from 'three';
import { toon, U, GLSL } from '../../../shared.js';
import { paintSign, canvasTexture } from '../../../town/tex.js';

// Painted banners, pennants and signs for the cape, all in one atlas.

const W = 1024, H = 1024;
// name -> [x, y, w, h]
const RECTS = {
  blue: [0, 0, 256, 512], red: [256, 0, 256, 512], white: [512, 0, 256, 512],
  f1: [768, 0, 256, 128], f2: [768, 128, 256, 128], f3: [768, 256, 256, 128], sock: [768, 384, 256, 128],
  sign: [0, 512, 1024, 160],
  p0: [0, 672, 128, 128], p1: [128, 672, 128, 128], p2: [256, 672, 128, 128], p3: [384, 672, 128, 128],
  kite: [512, 672, 256, 256], kite2: [768, 672, 256, 256],
  shade: [0, 800, 512, 224],
};

function star(g, x, y, r, n = 12, inner = 0.55) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
function emblem(g, x, y, r, col, bg) {
  g.fillStyle = col; g.strokeStyle = col;
  g.lineWidth = r * 0.12; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  star(g, x, y, r * 0.82);
  g.fillStyle = bg; g.beginPath(); g.arc(x, y, r * 0.36, 0, 7); g.fill();
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r * 0.22, 0, 7); g.fill();
}

function paint() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const inRect = (k, fn) => { const [x, y, w, h] = RECTS[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  const GOLD = '#f6c445';
  for (const [k, bg, fg] of [['blue', '#2456b0', GOLD], ['red', '#c23a34', GOLD], ['white', '#f4ead2', '#2a5cb4']]) inRect(k, (w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,20,.25)'); gr.addColorStop(0.3, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,30,.18)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.fillRect(14, 0, 14, h); g.fillRect(w - 28, 0, 14, h);
    g.fillRect(36, 0, 5, h); g.fillRect(w - 41, 0, 5, h);
    g.fillRect(0, 18, w, 16);
    emblem(g, w / 2, 190, 72, fg, bg);
    g.fillStyle = fg;
    for (let i = -1; i <= 1; i++) { g.save(); g.translate(w / 2 + i * 46, 310 + (i ? 0 : 10)); g.rotate(Math.PI / 4); g.fillRect(-10, -10, 20, 20); g.restore(); }
    g.strokeStyle = fg; g.lineWidth = 12;
    g.beginPath(); g.moveTo(20, 400); g.lineTo(w / 2, 470); g.lineTo(w - 20, 400); g.stroke();
  });
  for (const [k, a, b] of [['f1', '#d8403a', '#fbf3e0'], ['f2', '#2a62c0', GOLD], ['f3', GOLD, '#2a62c0']]) inRect(k, (w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, h * 0.36, w, h * 0.28); g.fillRect(0, 0, 30, h);
  });
  inRect('sock', (w, h) => { for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#fbf6ec' : '#f0642e'; g.fillRect((i * w) / 5, 0, w / 5 + 1, h); } });
  const [sx, sy, sw, sh] = RECTS.sign;
  paintSign(g, sx, sy, sw, sh, 'NUGGET BRIDGE', { bg: '#1f4590', fg: '#ffd45a', edge: '#f0b840', size: 0.6, shadow: 'rgba(5,10,40,.7)' });
  ['#2a62c0', GOLD, '#fbf3e0', '#d8403a'].forEach((col, i) => inRect('p' + i, (w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); }));
  for (const [k, a, b] of [['kite', '#e8483a', '#ffd04a'], ['kite2', '#2f8ad8', '#fbf6ec']]) inRect(k, (w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
  });
  inRect('shade', (w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fbf6ec' : '#2a8a9a'; g.fillRect((i * w) / 8, 0, w / 8 + 1, h); } });
  return canvasTexture(c);
}

// aC: x = freedom 0..1, y = phase, z = amplitude, w = mode (0 hanging, 1 flying, 2 rigid)
const WAVE = /* glsl */`
if (aC.z > 0.) {
  float g = hdGust(transformed.xz);
  float f = aC.x, ph = aC.y * 6.283;
  vec2 d = uWind.xy;
  float t = uTime * (2.6 + g * 1.5) + ph;
  if (aC.w < .5) {
    float wv = sin(t - f * 4.) * .6 + sin(t * 1.7 - f * 7. + transformed.x) * .3;
    float a = aC.z * f * (.6 + g * .8);
    transformed.xz += d * a * (.7 + wv * .6);
    transformed.xz += vec2(-d.y, d.x) * a * .4 * sin(t * 1.3 - f * 5.);
    transformed.y += a * (.25 + .2 * wv);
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
    vert: `vRigid = step(1.5, aC.w);\n${WAVE}`,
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
  /** Hanging pointed banner, top center at o. */
  banner(name, o, ry, w, h, amp = 0.35) {
    this.sheet(name, o, ry, 4, 8, (u, v) => { const s = Math.abs(u - 0.5) * 2; return [(u - 0.5) * w, -v * h * (1 - 0.16 * s * v), Math.sin(u * 9) * 0.03 * v, Math.pow(v, 1.3)]; }, amp, 0);
  }
  /** Pennant flying downwind from o. */
  pennant(name, o, len, h, amp = 0.3) {
    const d = U.uWind.value, ry = Math.atan2(-d.y, d.x);
    this.sheet(name, o, ry, 8, 2, (u, v) => [u * len, (0.5 - v) * h * (1 - u * 0.92), 0, u], amp, 1);
  }
  flag(name, o, len, h, amp = 0.3) {
    const d = U.uWind.value, ry = Math.atan2(-d.y, d.x);
    this.sheet(name, o, ry, 8, 3, (u, v) => [u * len, (0.5 - v) * h, 0, u], amp, 1);
  }
  /** Windsock: an open tapered tube. */
  sock(o, len, r) {
    const d = U.uWind.value, ry = Math.atan2(-d.y, d.x);
    this.sheet('sock', o, ry, 8, 10, (u, v) => { const a = v * Math.PI * 2, rr = r * (1 - u * 0.5); return [u * len, Math.cos(a) * rr - u * u * 0.25, Math.sin(a) * rr, u]; }, 0.25, 1);
  }
  tri(name, o, ry, w, h) { this.sheet(name, o, ry, 1, 2, (u, v) => [(u - 0.5) * w * (1 - v * 0.98), -v * h, 0, v], 0.16, 0); }
  sign(o, ry, w, h) { this.sheet('sign', o, ry, 1, 1, (u, v) => [(u - 0.5) * w, (0.5 - v) * h, 0, 0], 0, 2); }
  /** Sagging canopy between four corners. */
  canopy(name, A, B, Cc, D, drop = 0.3) {
    this.sheet(name, [0, 0, 0], 0, 8, 6, (u, v) => {
      const p = [0, 1, 2].map((k) => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + Cc[k] * u) * v);
      const s = Math.sin(u * Math.PI) * Math.sin(v * Math.PI); p[1] -= drop * s;
      return [...p, s];
    }, 0.12, 0);
  }
  build() {
    if (!this.i.length) return null;
    materials();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 4));
    g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 1;
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = depth; m.matrixAutoUpdate = false;
    return m;
  }
}
export const bannerMaterial = () => { materials(); return mat; };
