import * as THREE from 'three';
import { rng } from '../../../core.js';
import { LeafGeo } from '../../nature/geo.js';

// Foliage atlas for the arena set pieces. Same channel layout as the shared one:
// R value, G per-leaf variation, B accent mask, A coverage.
export const T = { broad: 0, broadDense: 1, tuft: 2, far: 3, maple: 4, mapleDense: 5, mapleSprig: 6, mapleFar: 7, moss: 8, vine: 9, plume: 10, fern: 11, solid: 12, blade: 13, ginkgo: 14, ivy: 15 };
const COLS = 4, PX = 256, N = COLS * PX;

export function uvOf(i, u, v) {
  const cx = i % COLS, cy = (i / COLS) | 0, k = 0.016;
  return [(cx + k + u * (1 - 2 * k)) / COLS, (cy + 1 - (k + v * (1 - 2 * k))) / COLS];
}
const SOLID = uvOf(T.solid, 0.5, 0.5);
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

export class Leaves extends LeafGeo {
  card(p, n, size, rot, tile, { ph = 0, sw = 0.1, ao = 1, bias = 0, bend = 0.5, aspect = 1, flip = false } = {}) {
    const b = this.count, cs = Math.cos(rot), sn = Math.sin(rot), h = size / 2;
    for (const [x, y] of CORNERS) {
      const X = x * h * aspect, Y = y * h, [u, v] = uvOf(tile, (flip ? -x : x) * 0.5 + 0.5, y * 0.5 + 0.5);
      this.v(p, n, u, v, X * cs - Y * sn, X * sn + Y * cs, ph, sw, ao, bias, bend);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  strip(rows, tile, ph = 0, u0 = 0, u1 = 1) {
    const b = this.count;
    rows.forEach((r, k) => {
      for (const s of [-1, 1]) {
        const [u, v] = uvOf(tile, s < 0 ? u0 : u1, r.t);
        this.v(r.c.clone().addScaledVector(r.s, s), r.n, u, v, 0, 0, ph, r.sw, r.ao ?? 1, r.bias ?? 0, 0);
      }
      if (k) { const a = b + (k - 1) * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    });
  }
  sv(p, n, sw, ph = 0, ao = 1, bias = 0) { return this.v(p, n, SOLID[0], SOLID[1], 0, 0, ph, sw, ao, bias, 0); }
}

const col = (r, g, b = 0) => `rgb(${Math.round(Math.max(0, Math.min(1, r)) * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
const grad = (c, len, val, g, b) => { const gr = c.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, col(val - 0.16, g, b)); gr.addColorStop(0.55, col(val, g, b)); gr.addColorStop(1, col(val + 0.1, g, b)); return gr; };
function fillSplit(c, len, wid, val, g, b) {
  c.fillStyle = grad(c, len, val, g, b); c.fill();
  c.save(); c.clip(); c.globalAlpha = 0.45; c.fillStyle = col(val - 0.1, g, b); c.fillRect(-len, 0, len * 2.2, wid * 2); c.restore();
}
function oval(c, x, y, a, len, wid, val, g, b = 0) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.2, -wid * 1.25, len * 0.7, -wid * 0.95, len, 0); c.bezierCurveTo(len * 0.7, wid * 0.95, len * 0.2, wid * 1.25, 0, 0);
  fillSplit(c, len, wid, val, g, b); c.restore();
}
function maple(c, x, y, a, len, wid, val, g, b = 0) {
  c.save(); c.translate(x, y); c.rotate(a); c.translate(len * 0.4, 0); c.beginPath();
  const r = len * 0.62, lobes = [[-2.2, 0.55], [-1.15, 0.85], [0, 1], [1.15, 0.85], [2.2, 0.55]];
  c.moveTo(-r * 0.3, 0);
  lobes.forEach(([an, k], i) => {
    const L = r * k, w = 0.5;
    c.quadraticCurveTo(Math.cos(an - w) * L * 0.75, Math.sin(an - w) * L * 0.75, Math.cos(an) * L, Math.sin(an) * L);
    const nx = i < 4 ? (an + lobes[i + 1][0]) / 2 : Math.PI;
    c.quadraticCurveTo(Math.cos(an + w) * L * 0.75, Math.sin(an + w) * L * 0.75, Math.cos(nx) * r * 0.42, Math.sin(nx) * r * 0.42);
  });
  c.closePath(); fillSplit(c, r, r, val, g, b); c.restore();
}
function fan(c, x, y, a, len, wid, val, g, b = 0) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0);
  c.quadraticCurveTo(len * 0.5, -wid * 0.3, len * 0.85, -wid * 1.5); c.quadraticCurveTo(len * 1.1, -wid * 0.7, len * 0.92, 0);
  c.quadraticCurveTo(len * 1.1, wid * 0.7, len * 0.85, wid * 1.5); c.quadraticCurveTo(len * 0.5, wid * 0.3, 0, 0);
  fillSplit(c, len, wid, val, g, b); c.restore();
}
function cluster(c, R, shape, { n = 30, rad = 122, len = 66, wid = 22, fill = 0.6, spread = 0.8, lobes = 0.12 }) {
  const ph = R() * 6, env = (a) => 1 - lobes + lobes * Math.sin(a * 3 + ph) * 0.7 + lobes * 0.3 * Math.sin(a * 5 + ph * 2);
  const m = 10 + Math.round(fill * 14);
  for (let i = 0; i < m; i++) { const a = (i / m) * 6.283; oval(c, 128 + Math.cos(a) * 4, 128 + Math.sin(a) * 4, a, rad * fill * 0.95 * env(a), wid * 1.5, 0.34, R()); }
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.39996 + R() * 0.5, l = len * (0.75 + R() * 0.5);
    const d = Math.max(0, Math.min(rad * env(a) * (1 - t * 0.6) * (0.9 + R() * 0.15), 118) - l);
    shape(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (R() - 0.5) * spread, l, wid * (0.85 + R() * 0.3), 0.4 + t * 0.3 + (R() - 0.5) * 0.2, R(), R() < 0.22 ? 1 : 0);
  }
}
function sprig(c, R, shape, len) {
  for (let k = 0; k < 3; k++) {
    const a0 = k * 2.1 + R(), ox = 128 + Math.cos(a0) * 40, oy = 128 + Math.sin(a0) * 40;
    for (let i = 0; i < 6; i++) shape(c, ox, oy, (i / 6) * 6.283 + R() * 0.6, len * (0.8 + R() * 0.35), 17, 0.45 + i * 0.04 + (R() - 0.5) * 0.12, R(), R() < 0.2 ? 1 : 0);
  }
}
function strands(c, R, n, leafy) {
  for (let s = 0; s < n; s++) {
    const x0 = 30 + (s / (n - 1)) * 196 + (R() - 0.5) * 10, len = (leafy ? 120 : 110) + R() * 120 - Math.abs(s / (n - 1) - 0.5) * 120, g = R(), ph = R() * 6;
    const X = (y) => x0 + Math.sin(y * 0.03 + ph) * 6;
    c.strokeStyle = col(0.38, g); c.lineCap = 'round';
    for (let y = 0; y < len; y += 10) {
      const t = y / len; c.lineWidth = leafy ? 3.5 : 11 * (1 - t) + 3; c.strokeStyle = col(0.35 + t * 0.35, g);
      c.beginPath(); c.moveTo(X(y), y); c.lineTo(X(y + 10), y + 10); c.stroke();
      if (leafy) oval(c, X(y), y, Math.PI / 2 + ((y / 10) % 2 ? 0.75 : -0.75) + (R() - 0.5) * 0.4, 26 * (1 - t * 0.5) + 8, 10 * (1 - t * 0.5) + 2, 0.4 + t * 0.3 + R() * 0.1, R());
      else if (R() < 0.3) oval(c, X(y), y, Math.PI / 2 + (R() - 0.5) * 1.2, 26, 5, 0.45 + t * 0.3, g);
    }
  }
}
function plume(c, R) {
  // feathery seed head growing upward and arching over
  const at = (t) => [110 + t * t * 70, 250 - t * 225];
  c.strokeStyle = col(0.5, 0.5); c.lineWidth = 4; c.beginPath(); c.moveTo(...at(0)); for (let t = 0; t <= 1; t += 0.05) c.lineTo(...at(t)); c.stroke();
  for (let i = 0; i < 46; i++) {
    const t = 0.15 + (i / 46) * 0.82, [x, y] = at(t), l = 70 * Math.sin(Math.PI * Math.min(1, (t - 0.05) * 1.05)) + 14;
    for (const s of [-1, 1]) oval(c, x, y, -Math.PI / 2 + t * 0.6 + s * (0.45 + R() * 0.3), l * (0.8 + R() * 0.3), 6, 0.5 + t * 0.3 + (R() - 0.5) * 0.15, R());
  }
}
function fern(c, R) {
  c.strokeStyle = col(0.6, 0.5); c.lineWidth = 5; c.beginPath(); c.moveTo(128, 256); c.lineTo(128, 20); c.stroke();
  for (let i = 0; i < 11; i++) {
    const t = i / 11, len = 108 * Math.sin(Math.PI * (0.18 + t * 0.8)) + 8;
    for (const s of [-1, 1]) oval(c, 128, 236 - t * 212, -Math.PI / 2 + s * (1.25 - t * 0.55), len, 13 - t * 4, 0.45 + t * 0.3 + (R() - 0.5) * 0.08, R());
  }
}
function ivy(c, R) {
  // mat of leaves, dense at the top and trailing off below
  for (let i = 0; i < 90; i++) {
    const t = R() ** 1.6, x = 128 + (R() - 0.5) * 200 * (1 - t * 0.6);
    maple(c, x, 12 + t * 200, Math.PI / 2 + (R() - 0.5) * 1.6, 34 + R() * 12, 14, 0.4 + (1 - t) * 0.25 + R() * 0.15, R(), R() < 0.3 ? 1 : 0);
  }
}

let cached;
export function wildAtlas() {
  if (cached) return cached;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d', { willReadFrequently: true }), R = rng(5150);
  const draws = {
    broad: () => cluster(c, R, oval, { n: 28, len: 72, wid: 24, fill: 0.55, lobes: 0.15 }),
    broadDense: () => cluster(c, R, oval, { n: 38, len: 66, wid: 24, fill: 0.95, lobes: 0.08 }),
    tuft: () => sprig(c, R, oval, 62),
    far: () => cluster(c, R, oval, { n: 44, len: 54, wid: 20, fill: 0.85, lobes: 0.16, spread: 1.2 }),
    maple: () => cluster(c, R, maple, { n: 30, len: 62, wid: 20, fill: 0.5, lobes: 0.15 }),
    mapleDense: () => cluster(c, R, maple, { n: 40, len: 58, wid: 22, fill: 0.92, lobes: 0.1 }),
    mapleSprig: () => sprig(c, R, maple, 56),
    mapleFar: () => cluster(c, R, maple, { n: 40, len: 56, wid: 20, fill: 0.85, lobes: 0.16 }),
    moss: () => strands(c, R, 13, false),
    vine: () => strands(c, R, 7, true),
    plume: () => plume(c, R),
    fern: () => fern(c, R),
    solid: () => { c.fillStyle = col(0.5, 0.5); c.fillRect(0, 0, 256, 256); },
    blade: () => oval(c, 128, 246, -Math.PI / 2, 236, 78, 0.6, 0.5),
    ginkgo: () => cluster(c, R, fan, { n: 34, len: 56, wid: 20, fill: 0.8 }),
    ivy: () => ivy(c, R),
  };
  for (const [k, i] of Object.entries(T)) { c.save(); c.translate((i % COLS) * PX, ((i / COLS) | 0) * PX); c.beginPath(); c.rect(0, 0, PX, PX); c.clip(); draws[k](); c.restore(); }
  const src = c.getImageData(0, 0, N, N).data, base = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3], on = a >= 40;
    base[i] = on ? src[i] : 120; base[i + 1] = on ? src[i + 1] : 128; base[i + 2] = on ? src[i + 2] : 0; base[i + 3] = a;
  }
  const cov = new Float32Array(16);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (base[(y * N + x) * 4 + 3] >= 128) cov[(y >> 8) * 4 + (x >> 8)] += 1 / (PX * PX);
  // keep alpha coverage steady down the mip chain
  const mips = [{ data: base, width: N, height: N }];
  let prev = base, w = N;
  while (w > 1) {
    const h = w >> 1, raw = new Uint8Array(h * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
      const o = (y * h + x) * 4, p = (y * 2 * w + x * 2) * 4;
      for (let ch = 0; ch < 4; ch++) raw[o + ch] = (prev[p + ch] + prev[p + 4 + ch] + prev[p + w * 4 + ch] + prev[p + w * 4 + 4 + ch]) >> 2;
    }
    prev = raw; w = h;
    let out = raw; const tw = h / 4;
    if (tw >= 8) {
      out = raw.slice();
      for (let i = 0; i < 16; i++) {
        const x0 = (i % 4) * tw, y0 = ((i / 4) | 0) * tw, hist = new Uint32Array(256);
        for (let y = 0; y < tw; y++) for (let x = 0; x < tw; x++) hist[raw[((y0 + y) * h + x0 + x) * 4 + 3]]++;
        let acc = 0, th = 255; for (; th > 1; th--) { acc += hist[th]; if (acc >= cov[i] * tw * tw) break; }
        const sc = Math.max(0.7, Math.min(3, 128 / th));
        for (let y = 0; y < tw; y++) for (let x = 0; x < tw; x++) { const j = ((y0 + y) * h + x0 + x) * 4 + 3; out[j] = Math.min(255, raw[j] * sc); }
      }
    }
    mips.push({ data: out, width: h, height: h });
  }
  const tex = new THREE.DataTexture(base, N, N);
  tex.mipmaps = mips; tex.generateMipmaps = false; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4; tex.needsUpdate = true;
  return (cached = tex);
}
