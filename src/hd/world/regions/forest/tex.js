import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { QUALITY } from '../../../shared.js';

// Painted textures for the forest: a foliage atlas and a tileable bark map.

// Atlas channels: R value, G per-leaf variation, B accent, A coverage.
export const TILE = { leaf: 0, leaf2: 1, dense: 2, sprig: 3, far: 4, fern: 5, vine: 6, moss: 7, broad: 8, ivy: 9, bloom: 10, wisteria: 11, bough: 12, solid: 13, clover: 14, petal: 15 };
const COLS = 4;

export function tileUV(i, u, v, inset = 0.012) {
  const cx = i % COLS, cy = (i / COLS) | 0;
  u = inset + u * (1 - 2 * inset); v = inset + v * (1 - 2 * inset);
  return [(cx + u) / COLS, (cy + (1 - v)) / COLS];
}

const c8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
const col = (r, g, b = 0) => `rgb(${c8(r)},${c8(g)},${c8(b)})`;
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function leafPath(c, len, wid) {
  c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.15, -wid * 1.3, len * 0.65, -wid, len, 0);
  c.bezierCurveTo(len * 0.65, wid, len * 0.15, wid * 1.3, 0, 0);
  c.closePath();
}
function leaf(c, x, y, a, len, wid, val, g, b = 0, rib = false) {
  c.save(); c.translate(x, y); c.rotate(a);
  leafPath(c, len, wid);
  const gr = c.createLinearGradient(0, 0, len, 0);
  gr.addColorStop(0, col(val - 0.18, g, b)); gr.addColorStop(0.6, col(val, g, b)); gr.addColorStop(1, col(val + 0.1, g, b));
  c.fillStyle = gr; c.fill();
  c.clip(); c.fillStyle = col(val - 0.1, g, b); c.globalAlpha = 0.45; c.fillRect(0, 0, len, wid * 1.4);
  if (rib) { c.globalAlpha = 0.5; c.strokeStyle = col(val + 0.2, g, b); c.lineWidth = Math.max(1.5, wid * 0.1); c.beginPath(); c.moveTo(0, 0); c.lineTo(len * 0.85, 0); c.stroke(); }
  c.restore();
}
const acc = (R) => (R() < 0.18 ? 0.5 + R() * 0.5 : 0);

function cluster(c, R, { n = 40, rad = 122, len = 56, wid = 18, fill = 0.6, lobes = 0.12, spread = 0.8 }) {
  const ph = R() * 6, env = (a) => 1 - lobes + lobes * Math.sin(a * 3 + ph) * 0.7 + lobes * 0.3 * Math.sin(a * 5 + ph * 2);
  const m = Math.round(8 + fill * 16);
  for (let i = 0; i < m; i++) { const a = (i / m) * 6.283; leaf(c, 128 + Math.cos(a) * 3, 128 + Math.sin(a) * 3, a, rad * fill * env(a), wid * 1.6, 0.32 + R() * 0.06, R()); }
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.39996 + R() * 0.5, l = len * (0.75 + R() * 0.5);
    const d = Math.max(0, Math.min(rad * env(a) * (1 - t * 0.62) * (0.9 + R() * 0.15), 122) - l);
    leaf(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (R() - 0.5) * spread, l, wid * (0.85 + R() * 0.3), 0.4 + t * 0.3 + (R() - 0.5) * 0.2, R(), acc(R));
  }
}
// Layered spray: several small rosettes, giving a scalloped painterly mass.
function spray(c, R, k, rad, per, len, wid, back) {
  if (back) for (let i = 0; i < 14; i++) { const a = i * 0.45; leaf(c, 128, 128, a, back, 30, 0.3, R()); }
  const ros = [];
  for (let i = 0; i < k; i++) { const a = i * 2.4 + R() * 0.4, d = i ? rad * Math.sqrt(i / k) : 0; ros.push([128 + Math.cos(a) * d, 128 + Math.sin(a) * d, d / rad]); }
  ros.sort((p, q) => q[2] - p[2]);
  for (const [x, y, d] of ros) {
    const g = R(), b = acc(R), a0 = R() * 6;
    for (let i = 0; i < per; i++) leaf(c, x, y, a0 + (i / per) * 6.283 + R() * 0.3, len * (0.8 + R() * 0.35), wid, 0.62 - d * 0.18 + (R() - 0.5) * 0.14 + i * 0.012, g * 0.7 + R() * 0.3, b);
  }
}
function fern(c, R) {
  const n = 13;
  for (let i = 0; i < n; i++) {
    const t = i / n, y = 240 - t * 220, len = 108 * Math.sin(Math.PI * (0.2 + t * 0.78)) + 8;
    for (const s of [-1, 1]) {
      const a = -Math.PI / 2 + s * (1.3 - t * 0.6), g = R(), v = 0.42 + t * 0.32 + (R() - 0.5) * 0.08;
      leaf(c, 128, y, a, len, 9 - t * 3, v, g);
      for (let k = 1; k < 5; k++) { const q = k / 5.5; for (const e of [-1, 1]) leaf(c, 128 + Math.cos(a) * len * q, y + Math.sin(a) * len * q, a + e * 0.8, 13 * (1 - q * 0.5), 5, v + 0.05, g); }
    }
  }
  c.strokeStyle = col(0.7, 0.5); c.lineWidth = 4; c.beginPath(); c.moveTo(128, 256); c.lineTo(128, 16); c.stroke();
}
function strand(c, x0, len, amp, ph, w, v) {
  const pts = []; c.strokeStyle = col(v, 0.5); c.lineWidth = w; c.beginPath();
  for (let y = -4; y <= len; y += 8) { const x = x0 + Math.sin(y * 0.035 + ph) * amp * Math.min(1, y / 60 + 0.2); pts.push([x, y]); y < 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
  c.stroke(); return pts;
}
function vine(c, R) {
  for (let s = 0; s < 6; s++) {
    const x0 = 40 + s * 35 + (R() - 0.5) * 12, len = 130 + R() * 115 - Math.abs(s - 2.5) * 22, g = R();
    strand(c, x0, len, 7, s * 2, 3.5, 0.3).forEach(([x, y], i) => { if (i % 2) return; const k = 1 - (y / len) * 0.6; leaf(c, x, y, Math.PI / 2 + (i % 4 ? 0.85 : -0.85) + (R() - 0.5) * 0.4, 30 * k + 8, 12 * k + 3, 0.4 + (y / len) * 0.3 + R() * 0.1, g, acc(R)); });
  }
}
function moss(c, R) {
  // beards of hanging moss: a few soft, tapering locks with ragged edges
  const locks = 5;
  for (let k = 0; k < locks; k++) {
    const u = (k + 0.5) / locks - 0.5, cx = 128 + u * 190 + (R() - 0.5) * 16, L = (240 - Math.abs(u) * 230) * (0.7 + R() * 0.3), ph = R() * 6, g = R();
    for (let s = 0; s < 14; s++) {
      const o = (R() - 0.5) * 2, len = L * (1 - Math.abs(o) * 0.55) * (0.75 + R() * 0.25), w = 7 + R() * 7, v = 0.36 + (s / 14) * 0.3 + R() * 0.08;
      const gr = c.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, col(v - 0.12, g)); gr.addColorStop(1, col(v + 0.22, g));
      const X = (y) => cx + o * 26 * (1 - (y / len) * 0.7) + Math.sin(y * 0.02 + ph) * 8 * (y / len), Wd = (y) => w * Math.pow(1 - y / len, 0.6);
      c.fillStyle = gr; c.beginPath(); c.moveTo(X(0) - w, -2);
      for (let y = 0; y <= len; y += 14) c.lineTo(X(y) - Wd(y) * (0.8 + R() * 0.4), y);
      for (let y = len; y >= 0; y -= 14) c.lineTo(X(y) + Wd(y) * (0.8 + R() * 0.4), y);
      c.fill();
    }
  }
}
function broad(c) {
  // one heart-shaped leaf, stem at the bottom
  c.beginPath(); c.moveTo(128, 250);
  c.bezierCurveTo(20, 262, 6, 150, 40, 100); c.bezierCurveTo(70, 55, 115, 30, 128, 6);
  c.bezierCurveTo(141, 30, 186, 55, 216, 100); c.bezierCurveTo(250, 150, 236, 262, 128, 250); c.closePath();
  const gr = c.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, col(0.4, 0.5)); gr.addColorStop(1, col(0.72, 0.5));
  c.fillStyle = gr; c.fill(); c.save(); c.clip();
  c.fillStyle = col(0.4, 0.5); c.globalAlpha = 0.35; c.fillRect(128, 0, 128, 256);
  c.globalAlpha = 0.4; c.strokeStyle = col(0.85, 0.5, 0.3); c.lineCap = 'round';
  c.lineWidth = 6; c.beginPath(); c.moveTo(128, 256); c.lineTo(128, 20); c.stroke();
  c.lineWidth = 3.5;
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 225 - i * 34; c.beginPath(); c.moveTo(128, y); c.quadraticCurveTo(128 + s * 50, y - 10, 128 + s * 100, y - 55); c.stroke(); }
  c.restore();
}
function ivyLeaf(c, x, y, a, s, v, g) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.1, -0.7, 0.6, -0.55); c.quadraticCurveTo(0.55, -0.3, 0.7, -0.25); c.quadraticCurveTo(0.9, -0.15, 1.05, 0);
  c.quadraticCurveTo(0.9, 0.15, 0.7, 0.25); c.quadraticCurveTo(0.55, 0.3, 0.6, 0.55); c.quadraticCurveTo(0.1, 0.7, 0, 0);
  const gr = c.createLinearGradient(0, 0, 1, 0); gr.addColorStop(0, col(v - 0.15, g)); gr.addColorStop(1, col(v + 0.12, g)); c.fillStyle = gr; c.fill();
  c.strokeStyle = col(v + 0.25, g); c.globalAlpha = 0.5; c.lineWidth = 0.06; c.beginPath(); c.moveTo(0.05, 0); c.lineTo(0.85, 0); c.moveTo(0.1, 0); c.lineTo(0.5, -0.4); c.moveTo(0.1, 0); c.lineTo(0.5, 0.4); c.stroke();
  c.restore();
}
function flower5(c, x, y, r, rot, val, g) {
  c.save(); c.translate(x, y); c.rotate(rot);
  for (let i = 0; i < 5; i++) {
    c.rotate(Math.PI * 0.4); c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(r * 0.3, -r * 0.6, r * 1.05, -r * 0.5, r, 0); c.bezierCurveTo(r * 1.05, r * 0.5, r * 0.3, r * 0.6, 0, 0);
    c.fillStyle = col(val - 0.05 + (i % 2) * 0.08, g); c.fill();
  }
  c.fillStyle = col(0.6, g, 1); c.beginPath(); c.arc(0, 0, r * 0.24, 0, 7); c.fill(); c.restore();
}
function wisteria(c, R) {
  for (let s = 0; s < 4; s++) {
    const x0 = 52 + s * 50 + (R() - 0.5) * 14, len = 140 + R() * 100 - Math.abs(s - 1.5) * 30;
    c.strokeStyle = col(0.3, 0.5); c.lineWidth = 3; c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0, len); c.stroke();
    for (let y = len; y > 10; y -= 7) {
      const t = y / len, w = 24 * Math.sin(Math.min(1, (1 - t) * 1.15) * 1.57) + 3, r = 9 * (1 - t * 0.5) + 3;
      for (let k = 0; k < 4; k++) {
        const o = (R() - 0.5) * 2, v = 0.42 + t * 0.25 + R() * 0.15 + (k / 4) * 0.1;
        c.fillStyle = col(v, R()); c.beginPath(); c.ellipse(x0 + o * w * (1 - k * 0.2), y + R() * 4, r, r * 0.75, o * 0.8, 0, 7); c.fill();
      }
    }
  }
}
function bough(c, R) {
  // a leafy branch growing upward from the bottom edge
  c.strokeStyle = col(0.25, 0.5); c.lineWidth = 6; c.beginPath(); c.moveTo(128, 256); c.quadraticCurveTo(120, 140, 128, 40); c.stroke();
  for (let i = 0; i < 7; i++) {
    const t = i / 7, y = 225 - t * 170, len = 95 * Math.sin(Math.PI * (0.3 + t * 0.7));
    for (const s of [-1, 1]) {
      const a = -Math.PI / 2 + s * (1.15 - t * 0.5), g = R(), b = acc(R);
      for (let k = 0; k < 4; k++) { const q = (k / 4) * len * 0.75; leaf(c, 128 + Math.cos(a) * q, y + Math.sin(a) * q, a + (k % 2 ? 0.6 : -0.6) * (k < 3 ? 1 : 0), 40, 14, 0.42 + t * 0.2 + k * 0.04 + R() * 0.08, g, b); }
    }
  }
  leaf(c, 128, 60, -Math.PI / 2, 52, 16, 0.75, 0.5);
}

let atlas;
export function getAtlas() {
  if (atlas) return atlas;
  const T = QUALITY.low ? 256 : 512, N = T * COLS, cv = canvas(N), c = cv.getContext('2d', { willReadFrequently: true }), R = rng(818);
  const draws = {
    leaf: () => cluster(c, R, { n: 44, len: 58, wid: 19, fill: 0.65 }),
    leaf2: () => spray(c, R, 9, 78, 7, 42, 15, 70),
    dense: () => spray(c, R, 14, 84, 8, 40, 16, 100),
    sprig: () => spray(c, R, 5, 70, 6, 46, 16, 0),
    far: () => cluster(c, R, { n: 80, len: 40, wid: 15, fill: 0.9, lobes: 0.16, spread: 1.2 }),
    fern: () => fern(c, R), vine: () => vine(c, R), moss: () => moss(c, R), broad: () => broad(c),
    ivy: () => { for (let i = 0; i < 26; i++) { const t = i / 26, a = i * 2.4, d = 75 * (1 - t * 0.8); ivyLeaf(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (R() - 0.5), 40 + R() * 10, 0.4 + t * 0.3 + R() * 0.1, R()); } },
    bloom: () => { for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 92 * Math.sqrt((i + 0.5) / 11); flower5(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 24 + R() * 8, R() * 6, 0.5 + R() * 0.2, R()); } },
    wisteria: () => wisteria(c, R), bough: () => bough(c, R),
    solid: () => { c.fillStyle = col(0.55, 0.5); c.fillRect(0, 0, 256, 256); },
    clover: () => { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 80 * Math.sqrt((i + 0.3) / 9), g = R(); for (let k = 0; k < 3; k++) leaf(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + k * 2.09, 34, 17, 0.5 + R() * 0.2, g); } },
    petal: () => leaf(c, 128, 244, -Math.PI / 2, 232, 64, 0.6, 0.5, 0, true),
  };
  for (const [k, i] of Object.entries(TILE)) { c.save(); c.translate((i % COLS) * T, ((i / COLS) | 0) * T); c.beginPath(); c.rect(0, 0, T, T); c.clip(); c.scale(T / 256, T / 256); draws[k](); c.restore(); }
  const src = c.getImageData(0, 0, N, N).data, data = new Uint8Array(src.length);
  data.set(src);
  const u32 = new Uint32Array(data.buffer), fillc = 0x00808c;
  for (let i = 0; i < u32.length; i++) if (u32[i] >>> 24 < 48) u32[i] = (u32[i] & 0xff000000) | fillc;
  atlas = new THREE.DataTexture(data, N, N);
  atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.anisotropy = 4; atlas.needsUpdate = true;
  atlas.userData.size = N;
  return atlas;
}

// Tileable bark: R height of the plates, G per-plate tone, B moss clumps.
let bark;
export function getBark() {
  if (bark) return bark;
  const N = 512, R = rng(99);
  const layer = (bg, fn) => { const cv = canvas(N), c = cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = `rgb(${bg},${bg},${bg})`; c.fillRect(0, 0, N, N); fn(c); return c.getImageData(0, 0, N, N).data; };
  const g8 = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
  // long wandering furrows with occasional breaks
  const furrows = [];
  for (let i = 0; i < 16; i++) furrows.push({ x: (i + R() * 0.8) * (N / 16), a: 4 + R() * 10, f: 1 + ((R() * 3) | 0), p: R() * 6, p2: R() * 6, w: 3 + R() * 6, d: 0.5 + R() * 0.5 });
  const fx = (F, y) => F.x + Math.sin((y / N) * 6.2832 * F.f + F.p) * F.a + Math.sin((y / N) * 6.2832 * 5 + F.p2) * 2.5;
  const stroke = (c, F, w, v, y0 = 0, y1 = N) => { c.strokeStyle = g8(v); c.lineWidth = w; c.lineCap = 'round'; for (const o of [-N, 0, N]) { c.beginPath(); for (let y = y0; y <= y1; y += 8) c.lineTo(fx(F, y) + o, y); c.stroke(); } };
  const breaks = Array.from({ length: 40 }, () => ({ i: (R() * 16) | 0, y: R() * N, l: 20 + R() * 50, dx: 10 + R() * 20 }));
  const H = layer(200, (c) => {
    for (const F of furrows) for (let k = 4; k >= 0; k--) stroke(c, F, F.w + k * 5, 200 - (200 - 40) * F.d * (1 - k / 5));
    c.lineCap = 'round';
    for (const b of breaks) for (const o of [-N, 0, N]) { const x = fx(furrows[b.i], b.y); c.strokeStyle = g8(110); c.lineWidth = 4; c.beginPath(); c.moveTo(x, b.y + o); c.quadraticCurveTo(x + b.dx, b.y + o + b.l * 0.3, x + b.dx * 0.8, b.y + o + b.l); c.stroke(); }
  });
  const Tn = layer(128, (c) => { for (const F of furrows) stroke(c, { ...F, x: F.x + 16 }, 26, 60 + R() * 140); });
  const B = layer(30, (c) => {
    for (let i = 0; i < 260; i++) {
      const x = R() * N, y = R() * N, r = 10 + R() * 26, v = 90 + (i / 260) * 160;
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
        const X = x + ox, Y = y + oy; if (X < -r || X > N + r || Y < -r || Y > N + r) continue;
        const gr = c.createRadialGradient(X, Y - r * 0.3, 0, X, Y, r); gr.addColorStop(0, g8(v)); gr.addColorStop(0.7, g8(v * 0.7)); gr.addColorStop(1, g8(v * 0.4));
        c.fillStyle = gr; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill();
      }
    }
  });
  const d = new Uint8Array(N * N * 4);
  for (let i = 0; i < d.length; i += 4) { d[i] = H[i]; d[i + 1] = Tn[i]; d[i + 2] = B[i]; d[i + 3] = 255; }
  bark = new THREE.DataTexture(d, N, N); bark.wrapS = bark.wrapT = THREE.RepeatWrapping;
  bark.generateMipmaps = true; bark.minFilter = THREE.LinearMipmapLinearFilter; bark.magFilter = THREE.LinearFilter; bark.anisotropy = 4; bark.needsUpdate = true;
  return bark;
}
