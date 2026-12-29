import * as THREE from 'three';
import { rng } from '../../core.js';

// Second foliage atlas for the wider world's species. Same channel layout as ./atlas.js:
// R = painterly value, G = per-leaf variation, B = accent mask, A = coverage.
export const TILE2 = { maple: 0, mapleDense: 1, mapleSprig: 2, ginkgo: 3, ginkgoDense: 4, birch: 5, birchHang: 6, willow: 7, willowTop: 8, moss: 9, broad: 10, broadDense: 11, solid: 12, far: 13, vine: 14, tuft: 15 };
const COLS = 4, T = 384, N = COLS * T, S = 256;

export function tileUV2(i, u, v, inset = 0.014) {
  const cx = i % COLS, cy = (i / COLS) | 0;
  u = inset + u * (1 - 2 * inset); v = inset + v * (1 - 2 * inset);
  return [(cx + u) / COLS, (cy + (1 - v)) / COLS];
}

const col = (r, g, b = 0) => `rgb(${Math.round(Math.max(0, Math.min(1, r)) * 255)},${Math.round(Math.max(0, Math.min(1, g)) * 255)},${Math.round(b * 255)})`;
const grad = (c, len, val, g, b) => { const gr = c.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, col(val - 0.16, g, b)); gr.addColorStop(0.55, col(val, g, b)); gr.addColorStop(1, col(val + 0.1, g, b)); return gr; };

function oval(c, x, y, a, len, wid, val, g, b = 0) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.15, -wid * 1.3, len * 0.65, -wid, len, 0);
  c.bezierCurveTo(len * 0.65, wid, len * 0.15, wid * 1.3, 0, 0);
  c.fillStyle = grad(c, len, val, g, b); c.fill();
  c.clip(); c.fillStyle = col(val - 0.1, g, b); c.globalAlpha = 0.45; c.fillRect(0, 0, len, wid * 1.5);
  c.restore();
}

// Palmate maple leaf. (x,y) is the stem joint, `a` the direction of the middle lobe.
function maple(c, x, y, a, r, val, g, b = 0) {
  c.save(); c.translate(x, y); c.rotate(a); c.translate(r * 0.35, 0);
  c.beginPath();
  const lobes = [[-2.0, 0.62], [-1.0, 0.95], [0, 1.1], [1.0, 0.95], [2.0, 0.62]];
  c.moveTo(-r * 0.3, 0);
  for (const [an, k] of lobes) {
    const L = r * k, w = 0.42;
    const P = (d, o) => [Math.cos(an + o) * d, Math.sin(an + o) * d];
    c.lineTo(...P(r * 0.42, -0.5));
    c.quadraticCurveTo(...P(L * 0.62, -w), ...P(L, 0));
    c.quadraticCurveTo(...P(L * 0.62, w), ...P(r * 0.42, 0.5));
  }
  c.closePath();
  const gr = c.createRadialGradient(0, 0, 0, 0, 0, r * 1.1);
  gr.addColorStop(0, col(val - 0.16, g, b)); gr.addColorStop(0.6, col(val, g, b)); gr.addColorStop(1, col(val + 0.12, g, b));
  c.fillStyle = gr; c.fill();
  c.clip(); c.fillStyle = col(val - 0.1, g, b); c.globalAlpha = 0.4; c.fillRect(-r, 0, r * 2.2, r * 1.2);
  c.restore();
}

// Ginkgo fan with a central notch.
function ginkgo(c, x, y, a, r, val, g, b = 0) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0);
  const sp = 0.95;
  c.quadraticCurveTo(r * 0.4, -r * 0.35, Math.cos(-sp) * r, Math.sin(-sp) * r);
  c.arc(0, 0, r, -sp, -0.12); c.lineTo(r * 0.68, 0); c.lineTo(Math.cos(0.12) * r, Math.sin(0.12) * r);
  c.arc(0, 0, r, 0.12, sp);
  c.quadraticCurveTo(r * 0.4, r * 0.35, 0, 0);
  c.fillStyle = grad(c, r, val, g, b); c.fill();
  c.clip(); c.fillStyle = col(val - 0.1, g, b); c.globalAlpha = 0.4; c.fillRect(0, 0, r * 1.1, r);
  c.restore();
}

function cluster(c, R, draw, { n = 30, rad = 122, len = 60, wid = 20, fill = 0.6, spread = 0.8, lobes = 0.12, accent = 0.2, reach = 1 }) {
  const ph = R() * 6, env = (a) => 1 - lobes + lobes * Math.sin(a * 3 + ph) * 0.7 + lobes * 0.3 * Math.sin(a * 5 + ph * 2);
  if (fill > 0) {
    const m = 10 + Math.round(fill * 14);
    for (let i = 0; i < m; i++) { const a = (i / m) * 6.283; oval(c, 128 + Math.cos(a) * 4, 128 + Math.sin(a) * 4, a, rad * fill * 0.95 * env(a), 32, 0.34 + R() * 0.06, R()); }
  }
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.39996 + R() * 0.5, l = len * (0.75 + R() * 0.5);
    const d = Math.max(0, Math.min(rad * env(a) * (1 - t * 0.6) * (0.9 + R() * 0.15), 120) - l * reach);
    draw(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (R() - 0.5) * spread, l, wid * (0.85 + R() * 0.3), 0.4 + t * 0.3 + (R() - 0.5) * 0.2, R(), R() < accent ? 1 : 0);
  }
}
const M_ = (c, x, y, a, l, w, v, g, b) => maple(c, x, y, a, l * 0.62, v, g, b);
const G_ = (c, x, y, a, l, w, v, g, b) => ginkgo(c, x, y, a, l * 0.9, v, g, b);

function sprig(c, R, draw, len, wid) {
  for (let k = 0; k < 3; k++) {
    const a0 = k * 2.1 + R(), ox = 128 + Math.cos(a0) * 40, oy = 128 + Math.sin(a0) * 40;
    for (let i = 0; i < 5; i++) draw(c, ox, oy, (i / 5) * 6.283 + R() * 0.6, len + R() * 16, wid, 0.48 + i * 0.04 + (R() - 0.5) * 0.12, R(), R() < 0.25 ? 1 : 0);
  }
}

// Hanging strands. Canvas top (v=1) is the attachment.
function strands(c, R, { n = 9, len = [150, 245], step = 10, ll = 30, lw = 7, ang = 0.45, margin = 22, taper = 0.5, wave = 5, stem = 3, draw = oval, both = false, v0 = 0.42, v1 = 0.7, accent = 0.15 }) {
  for (let s = 0; s < n; s++) {
    const u = n > 1 ? s / (n - 1) : 0.5, x0 = margin + u * (256 - 2 * margin) + (R() - 0.5) * 10;
    const L = Math.min(246, len[0] + R() * (len[1] - len[0]) - Math.abs(u - 0.5) * 60), ph = R() * 6, g = R();
    const X = (y) => x0 + Math.sin(y * 0.025 + ph) * wave * Math.min(1, y / 60);
    c.strokeStyle = col(0.3, g); c.lineWidth = stem; c.beginPath(); c.moveTo(X(0), 0);
    for (let y = 0; y <= L; y += step) c.lineTo(X(y), y);
    c.stroke();
    let i = 0;
    for (let y = 6 + R() * step; y < L - ll * 0.4; y += step, i++) {
      const t = y / L, k = 1 - t * taper, v = v0 + (v1 - v0) * t + (R() - 0.5) * 0.14;
      for (const sd of both ? [-1, 1] : [i % 2 ? 1 : -1]) draw(c, X(y), y, Math.PI / 2 + sd * (ang + (R() - 0.5) * 0.3), ll * k * (0.8 + R() * 0.4), lw * (0.6 + 0.4 * k), v, Math.min(1, g * 0.6 + R() * 0.4), R() < accent ? 1 : 0);
    }
  }
}

// A tapered lock of willow: several strands gathered at the top, each ending at its own length.
function willowStrands(c, R) {
  const locks = [[70, 190], [186, 170], [128, 246], [100, 150], [158, 215]];
  for (const [x0, L] of locks) {
    const ph = R() * 6, g = R(), X = (y) => x0 + (x0 - 128) * 0.15 * (y / 256) + Math.sin(y * 0.02 + ph) * 5;
    // soft core so the lock reads as one mass from afar
    c.fillStyle = col(0.36, g); c.beginPath(); c.moveTo(X(0) - 20, 0);
    for (let y = 0; y <= L * 0.8; y += 16) c.lineTo(X(y) - 20 * (1 - y / L), y);
    for (let y = L * 0.8; y >= 0; y -= 16) c.lineTo(X(y) + 20 * (1 - y / L), y);
    c.fill();
    for (let y = 0, i = 0; y < L - 20; y += 11, i++) {
      const t = y / L, k = 1 - t * 0.55, sd = i % 2 ? 1 : -1;
      oval(c, X(y) + sd * 6 * k, y, Math.PI / 2 - sd * (0.38 + R() * 0.25), 50 * (0.6 + 0.4 * k) * (0.85 + R() * 0.3), 10 * (0.7 + 0.3 * k), 0.45 + t * 0.2 + (R() - 0.5) * 0.16, g * 0.7 + R() * 0.3, R() < 0.12 ? 1 : 0);
    }
  }
}
// Dome of willow foliage whose leaves all flow downward.
function willowDome(c, R) {
  c.fillStyle = col(0.36, 0.5); c.beginPath(); c.ellipse(128, 120, 78, 66, 0, 0, 7); c.fill();
  const items = [];
  for (let i = 0; i < 70; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 70) * 92, x = 128 + Math.cos(a) * r, y = 112 + Math.sin(a) * r * 0.85;
    items.push([x, y, Math.PI / 2 - (x - 128) / 110 * 0.9 + (R() - 0.5) * 0.4, 44 + R() * 18, 0.68 - (y - 40) / 400 + (R() - 0.5) * 0.14, R()]);
  }
  items.sort((p, q) => q[1] - p[1]);
  for (const [x, y, a, l, v, g] of items) oval(c, x, Math.min(y, 190), a, Math.min(l, 250 - y), 11, v, g, R() < 0.1 ? 1 : 0);
}

let cached;
export function getAtlas2() {
  if (cached) return cached;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d', { willReadFrequently: true });
  const R = rng(5151);
  const draws = {
    maple: () => cluster(c, R, M_, { n: 26, len: 70, fill: 0.55, accent: 0.25, reach: 0.95 }),
    mapleDense: () => cluster(c, R, M_, { n: 36, len: 66, fill: 0.92, lobes: 0.08, accent: 0.25, reach: 0.95 }),
    mapleSprig: () => sprig(c, R, M_, 62, 20),
    vine: () => strands(c, R, { n: 5, len: [120, 248], step: 13, ll: 30, lw: 12, ang: 0.8, margin: 44, taper: 0.5, wave: 9, stem: 4, v0: 0.42, v1: 0.7, accent: 0.1 }),
    ginkgo: () => cluster(c, R, G_, { n: 28, len: 52, fill: 0.55, accent: 0.2, spread: 1.1 }),
    ginkgoDense: () => cluster(c, R, G_, { n: 40, len: 50, fill: 0.92, lobes: 0.1, accent: 0.2, spread: 1.1 }),
    birch: () => cluster(c, R, oval, { n: 46, len: 46, wid: 17, fill: 0.4, lobes: 0.18, spread: 1.3, accent: 0.15 }),
    birchHang: () => { strands(c, R, { n: 6, len: [130, 240], step: 15, ll: 34, lw: 13, ang: 0.75, margin: 40, taper: 0.4, wave: 7, both: true }); },
    willow: () => willowStrands(c, R),
    willowTop: () => willowDome(c, R),
    moss: () => strands(c, R, { n: 8, len: [100, 250], step: 10, ll: 36, lw: 10, ang: 0.35, margin: 50, taper: 0.75, wave: 8, stem: 8, both: true, v0: 0.4, v1: 0.62, accent: 0 }),
    broad: () => cluster(c, R, oval, { n: 26, len: 78, wid: 25, fill: 0.6, accent: 0.12 }),
    broadDense: () => cluster(c, R, oval, { n: 40, len: 68, wid: 24, fill: 0.95, lobes: 0.08, accent: 0.12 }),
    far: () => cluster(c, R, oval, { n: 56, rad: 128, len: 50, wid: 19, fill: 0.88, lobes: 0.16, spread: 1.2, accent: 0.15 }),
    tuft: () => sprig(c, R, oval, 54, 18),
    solid: () => { c.fillStyle = col(0.5, 0.5); c.fillRect(0, 0, 256, 256); },
  };
  for (const [k, i] of Object.entries(TILE2)) {
    c.save(); c.translate((i % COLS) * T, ((i / COLS) | 0) * T); c.beginPath(); c.rect(0, 0, T, T); c.clip(); c.scale(T / S, T / S); draws[k](); c.restore();
  }
  const src = c.getImageData(0, 0, N, N).data, base = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3];
    if (a < 40) { base[i] = 120; base[i + 1] = 128; } else { base[i] = src[i]; base[i + 1] = src[i + 1]; base[i + 2] = src[i + 2]; }
    base[i + 3] = a;
  }
  const cov = [];
  for (let i = 0; i < 16; i++) { let n = 0; const x0 = (i % 4) * T, y0 = ((i / 4) | 0) * T; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (base[((y0 + y) * N + x0 + x) * 4 + 3] >= 128) n++; cov.push(n / (T * T)); }
  const mips = [{ data: base, width: N, height: N }];
  let prev = base, w = N;
  while (w > 1) {
    const h = Math.max(1, w >> 1), raw = new Uint8Array(h * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
      const o = (y * h + x) * 4, x2 = Math.min(w - 1, x * 2), y2 = Math.min(w - 1, y * 2), x3 = Math.min(w - 1, x2 + 1), y3 = Math.min(w - 1, y2 + 1);
      const p = (y2 * w + x2) * 4, p1 = (y2 * w + x3) * 4, q = (y3 * w + x2) * 4, q1 = (y3 * w + x3) * 4;
      const a0 = prev[p + 3] + 1, a1 = prev[p1 + 3] + 1, a2 = prev[q + 3] + 1, a3 = prev[q1 + 3] + 1, a = a0 + a1 + a2 + a3;
      for (let k = 0; k < 3; k++) raw[o + k] = (prev[p + k] * a0 + prev[p1 + k] * a1 + prev[q + k] * a2 + prev[q1 + k] * a3) / a;
      raw[o + 3] = (a - 4) / 4;
    }
    prev = raw; w = h;
    let out = raw; const tw = h / 4;
    if (tw >= 6 && Number.isInteger(tw)) {
      out = raw.slice();
      for (let i = 0; i < 16; i++) {
        const x0 = (i % 4) * tw, y0 = ((i / 4) | 0) * tw, hist = new Uint32Array(256);
        for (let y = 0; y < tw; y++) for (let x = 0; x < tw; x++) hist[raw[((y0 + y) * h + x0 + x) * 4 + 3]]++;
        let acc = 0, th = 255; const want = cov[i] * tw * tw;
        for (; th > 1; th--) { acc += hist[th]; if (acc >= want) break; }
        const sc = Math.max(0.7, Math.min(3, 128 / Math.max(th, 1)));
        for (let y = 0; y < tw; y++) for (let x = 0; x < tw; x++) { const j = ((y0 + y) * h + x0 + x) * 4 + 3; out[j] = Math.min(255, raw[j] * sc); }
      }
    }
    mips.push({ data: out, width: h, height: h });
  }
  const tex = new THREE.DataTexture(base, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mipmaps = mips; tex.generateMipmaps = false; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4; tex.needsUpdate = true; tex.userData.canvas = cv;
  return (cached = tex);
}
