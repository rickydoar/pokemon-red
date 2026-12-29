import * as THREE from 'three';
import { rng } from '../../core.js';

// Procedural foliage atlas. R = painterly value, G = per-leaf variation, B = accent mask, A = coverage.
export const TILE = { leaf: 0, leaf2: 1, leafDense: 2, sprig: 3, bloom: 4, bloomDense: 5, bloom2: 6, pine: 7, fern: 8, vine: 9, solid: 10, pineTop: 11, leafFar: 12, bloomFar: 13, grass: 14, petal: 15 };
const COLS = 4, T = 512, N = COLS * T;
const S = 256; // authoring units per tile

export function tileUV(i, u, v, inset = 0.012) {
  const cx = i % COLS, cy = (i / COLS) | 0;
  u = inset + u * (1 - 2 * inset); v = inset + v * (1 - 2 * inset);
  // v=1 is the top of the authored tile
  return [(cx + u) / COLS, (cy + (1 - v)) / COLS];
}

const col = (r, g, b = 0) => `rgb(${Math.round(Math.max(0, Math.min(1, r)) * 255)},${Math.round(Math.max(0, Math.min(1, g)) * 255)},${Math.round(b * 255)})`;

function leafPath(c, len, wid) {
  c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.2, -wid * 1.25, len * 0.7, -wid * 0.95, len, 0);
  c.bezierCurveTo(len * 0.7, wid * 0.95, len * 0.2, wid * 1.25, 0, 0);
  c.closePath();
}
function leaf(c, x, y, a, len, wid, val, g, b = 0) {
  c.save(); c.translate(x, y); c.rotate(a);
  leafPath(c, len, wid);
  const gr = c.createLinearGradient(0, 0, len, 0);
  gr.addColorStop(0, col(val - 0.16, g, b)); gr.addColorStop(0.55, col(val, g, b)); gr.addColorStop(1, col(val + 0.1, g, b));
  c.fillStyle = gr; c.fill();
  // soft two-tone split along the midrib
  c.save(); c.clip(); c.fillStyle = col(val - 0.1, g, b); c.globalAlpha = 0.45; c.fillRect(0, 0, len, wid * 1.4); c.restore();
  c.restore();
}

function cluster(c, R, { n = 60, rad = 100, len = 46, wid = 15, fill = 0.45, spread = 0.7, lobes = 0.1 }) {
  const cx = 128, cy = 128, ph = R() * 6;
  const env = (a) => 1 - lobes + lobes * Math.sin(a * 3 + ph) * 0.7 + lobes * 0.3 * Math.sin(a * 5 + ph * 2);
  if (fill > 0) {
    // hidden backing made of leaves so no round edge ever shows
    const m = 10 + Math.round(fill * 14);
    for (let i = 0; i < m; i++) { const a = (i / m) * 6.283; leaf(c, cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, a, rad * fill * 0.95 * env(a), wid * 1.5, 0.34 + R() * 0.06, R()); }
  }
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.39996 + R() * 0.5;
    const l = len * (0.75 + R() * 0.5);
    const reach = rad * env(a) * (1 - t * 0.6) * (0.9 + R() * 0.15);
    const d = Math.max(0, Math.min(reach, 121) - l);
    leaf(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, a + (R() - 0.5) * spread, l, wid * (0.85 + R() * 0.3), 0.4 + t * 0.3 + (R() - 0.5) * 0.2, R());
  }
}

function sprig(c, R) {
  // loose, airy tuft used to break up silhouettes
  for (let k = 0; k < 3; k++) {
    const a0 = k * 2.1 + R(), ox = 128 + Math.cos(a0) * 38, oy = 128 + Math.sin(a0) * 38;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + R() * 0.6; leaf(c, ox, oy, a, 52 + R() * 22, 17 + R() * 5, 0.45 + i * 0.04 + (R() - 0.5) * 0.12, R()); }
  }
}

function flower5(c, x, y, r, rot, val, g, squash = 1) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, squash);
  for (let i = 0; i < 5; i++) {
    c.rotate(Math.PI * 0.4);
    c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(r * 0.3, -r * 0.62, r * 1.05, -r * 0.55, r, -r * 0.14);
    c.lineTo(r * 0.86, 0); c.lineTo(r, r * 0.14);
    c.bezierCurveTo(r * 1.05, r * 0.55, r * 0.3, r * 0.62, 0, 0);
    const gr = c.createLinearGradient(0, 0, r, 0); gr.addColorStop(0, col(val - 0.18, g)); gr.addColorStop(0.6, col(val, g)); gr.addColorStop(1, col(val + 0.06, g));
    c.fillStyle = gr; c.fill();
  }
  c.fillStyle = col(val - 0.15, g, 1); c.beginPath(); c.arc(0, 0, r * 0.2, 0, 7); c.fill();
  c.restore();
}
function bloomCluster(c, R, { n = 40, rad = 104, size = 20, fill = 0.4 }) {
  const ph = R() * 6, env = (a) => 0.88 + 0.12 * Math.sin(a * 3 + ph);
  const back = Math.round(fill * 40);
  for (let i = 0; i < back; i++) { const a = i * 2.4, d = rad * fill * 0.75 * Math.sqrt(i / back) * env(a); flower5(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, size * 1.3, R() * 6, 0.4, R()); }
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.39996 + R() * 0.6, s = size * (0.75 + R() * 0.5);
    const d = Math.min(120 - s, (rad * env(a) - s) * Math.sqrt(1 - t * 0.97) * (0.88 + R() * 0.2));
    flower5(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, s, R() * 6, 0.45 + t * 0.3 + (R() - 0.5) * 0.18, R(), 0.75 + R() * 0.25);
  }
}

function needle(c, x, y, a, len, wid, val, g) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, -wid); c.quadraticCurveTo(len * 0.6, -wid * 0.9, len, 0); c.quadraticCurveTo(len * 0.6, wid * 0.9, 0, wid); c.closePath();
  const gr = c.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, col(val - 0.15, g)); gr.addColorStop(1, col(val + 0.15, g));
  c.fillStyle = gr; c.fill(); c.restore();
}
function pineBough(c, R) {
  // bough grows from bottom (v=0) to top (v=1)
  const side = (x, y, a, len, w, val) => {
    const g = R();
    needle(c, x, y, a, len, w * 1.3, val - 0.1, g);
    const k = Math.max(4, Math.round(len / 9));
    for (let i = 0; i < k; i++) {
      const t = i / k, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t, nl = (w * 2.6) * (1 - t * 0.55);
      for (const s of [-1, 1]) needle(c, px, py, a + s * (0.75 + R() * 0.25), nl, w * 0.55, val + t * 0.2 + (R() - 0.5) * 0.1, g);
    }
  };
  c.fillStyle = col(0.28, 0.5); c.beginPath(); c.moveTo(128, 250); c.quadraticCurveTo(30, 170, 60, 120); c.lineTo(128, 40); c.lineTo(196, 120); c.quadraticCurveTo(226, 170, 128, 250); c.fill();
  for (let i = 0; i < 7; i++) {
    const t = i / 7, y = 225 - t * 165, len = 108 * Math.sin(Math.min(1, 0.35 + t * 1.1) * Math.PI * 0.92) + 14;
    for (const s of [-1, 1]) side(128, y + (R() - 0.5) * 6, -Math.PI / 2 + s * (1.05 - t * 0.45), Math.min(len, 112), 8, 0.36 + t * 0.25);
  }
  side(128, 240, -Math.PI / 2, 215, 10, 0.5);
}
function pineFringe(c, R) {
  // skirt of a conifer tier: solid at the top, tufts of needles hanging down. Tiles horizontally.
  c.fillStyle = col(0.42, 0.5); c.fillRect(-2, -2, 260, 120);
  const tufts = 4;
  const items = [];
  for (let k = 0; k < tufts; k++) {
    const x0 = (k + 0.5) * (256 / tufts), depth = 200 + R() * 40;
    for (let i = 0; i < 16; i++) {
      const u = (i / 15) * 2 - 1;
      items.push([x0 + u * 30, 90 + R() * 30, Math.PI / 2 - u * 0.35, (depth - 100) * (1 - Math.abs(u) * 0.55) * (0.85 + R() * 0.3), 0.6 + (R() - 0.5) * 0.14, R()]);
    }
    for (let i = 0; i < 12; i++) {
      const u = (i / 11) * 2 - 1;
      items.push([x0 + u * 32 + 20, 30 + R() * 40, Math.PI / 2 - u * 0.4, 70 + R() * 30, 0.5 + (R() - 0.5) * 0.14, R()]);
    }
  }
  items.sort((p, q) => q[1] - p[1]);
  for (const [x, y, a, l, v, g] of items) for (const o of [-256, 0, 256]) needle(c, x + o, y, a, Math.min(l, 246 - y), 8, v, g);
}
function fern(c, R) {
  c.strokeStyle = col(0.6, 0.5); c.lineWidth = 5; c.beginPath(); c.moveTo(128, 256); c.lineTo(128, 20); c.stroke();
  const n = 11;
  for (let i = 0; i < n; i++) {
    const t = i / n, y = 236 - t * 212;
    const len = 112 * Math.sin(Math.PI * (0.18 + t * 0.8)) + 8;
    for (const s of [-1, 1]) {
      const a = -Math.PI / 2 + s * (1.25 - t * 0.55);
      leaf(c, 128, y, a, len, 13 - t * 4, 0.45 + t * 0.3 + (R() - 0.5) * 0.08, R());
    }
  }
  leaf(c, 128, 34, -Math.PI / 2, 28, 7, 0.8, 0.5);
}
function vine(c, R) {
  // curtain of hanging foliage
  const n = 7;
  for (let s = 0; s < n; s++) {
    const x0 = 34 + s * 31 + (R() - 0.5) * 10, len = 110 + R() * 130 - Math.abs(s - 3) * 15;
    c.strokeStyle = col(0.3, 0.5); c.lineWidth = 3; c.beginPath(); c.moveTo(x0, 0);
    const pts = [];
    for (let y = 0; y <= len; y += 11) { const x = x0 + Math.sin(y * 0.03 + s * 2) * 6; pts.push([x, y]); c.lineTo(x, y); }
    c.stroke();
    pts.forEach(([x, y], i) => { const k = 1 - (y / len) * 0.55; leaf(c, x, y, Math.PI / 2 + (i % 2 ? 0.7 : -0.7) + (R() - 0.5) * 0.4, 26 * k + 8, 10 * k + 2, 0.4 + (y / len) * 0.3 + R() * 0.1, R()); });
  }
}
function grass(c, R) {
  for (let i = 0; i < 16; i++) {
    const x = 60 + R() * 136, h = 120 + R() * 120, lean = (x - 128) * 0.6 + (R() - 0.5) * 40, w = 7 + R() * 5;
    const gr = c.createLinearGradient(0, 256, 0, 256 - h); const g = R(); gr.addColorStop(0, col(0.25, g)); gr.addColorStop(1, col(0.8, g));
    c.fillStyle = gr; c.beginPath(); c.moveTo(x - w, 256); c.quadraticCurveTo(x - w * 0.5 + lean * 0.3, 256 - h * 0.6, x + lean, 256 - h); c.quadraticCurveTo(x + w * 0.5 + lean * 0.3, 256 - h * 0.6, x + w, 256); c.fill();
  }
}

function coverage(data, x0, y0, w, stride) {
  let n = 0; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (data[((y0 + y) * stride + x0 + x) * 4 + 3] >= 128) n++;
  return n / (w * w);
}

let cached;
export function getAtlas() {
  if (cached) return cached;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d', { willReadFrequently: true });
  const R = rng(4242);
  const draws = {
    leaf: () => cluster(c, R, { n: 30, rad: 124, len: 70, wid: 22, fill: 0.6 }),
    leaf2: () => cluster(c, R, { n: 22, rad: 126, len: 76, wid: 23, fill: 0.4, spread: 1.0, lobes: 0.16 }),
    leafDense: () => cluster(c, R, { n: 40, rad: 124, len: 66, wid: 23, fill: 0.95, lobes: 0.08 }),
    leafFar: () => cluster(c, R, { n: 56, rad: 128, len: 50, wid: 18, fill: 0.85, lobes: 0.16, spread: 1.2 }),
    sprig: () => sprig(c, R),
    bloom: () => bloomCluster(c, R, { n: 34, rad: 128, size: 27, fill: 0.6 }),
    bloom2: () => bloomCluster(c, R, { n: 16, rad: 120, size: 28, fill: 0 }),
    bloomDense: () => bloomCluster(c, R, { n: 44, rad: 128, size: 27, fill: 1 }),
    bloomFar: () => bloomCluster(c, R, { n: 60, rad: 130, size: 21, fill: 0.85 }),
    pine: () => pineBough(c, R),
    pineTop: () => pineFringe(c, R),
    fern: () => fern(c, R),
    vine: () => vine(c, R),
    grass: () => grass(c, R),
    solid: () => { c.fillStyle = col(0.5, 0.5); c.fillRect(0, 0, 256, 256); },
    petal: () => leaf(c, 128, 240, -Math.PI / 2, 224, 70, 0.6, 0.5),
  };
  for (const [k, i] of Object.entries(TILE)) {
    c.save(); c.translate((i % COLS) * T, ((i / COLS) | 0) * T); c.beginPath(); c.rect(0, 0, T, T); c.clip(); c.scale(T / S, T / S); draws[k](); c.restore();
  }
  const src = c.getImageData(0, 0, N, N).data;
  const base = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3];
    if (a < 40) { base[i] = 120; base[i + 1] = 128; base[i + 2] = 0; } else { base[i] = src[i]; base[i + 1] = src[i + 1]; base[i + 2] = src[i + 2]; }
    base[i + 3] = a;
  }
  const cov = []; for (let i = 0; i < 16; i++) cov.push(coverage(base, (i % 4) * T, ((i / 4) | 0) * T, T, N));
  // coverage-preserving mip chain
  const mips = [{ data: base, width: N, height: N }];
  let prev = base, w = N;
  while (w > 1 && (w & 1) === 0) {
    const h = w >> 1, raw = new Uint8Array(h * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) {
      const o = (y * h + x) * 4, p = (y * 2 * w + x * 2) * 4, q = p + w * 4;
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = 0; k < 4; k++) { const j = k < 2 ? p + k * 4 : q + (k - 2) * 4, al = prev[j + 3] + 1; r += prev[j] * al; g += prev[j + 1] * al; b += prev[j + 2] * al; a += al; }
      raw[o] = r / a; raw[o + 1] = g / a; raw[o + 2] = b / a; raw[o + 3] = (a - 4) / 4;
    }
    prev = raw; w = h;
    let out = raw;
    const tw = h / 4;
    if (tw >= 6) {
      out = raw.slice();
      for (let i = 0; i < 16; i++) {
        const x0 = (i % 4) * tw, y0 = ((i / 4) | 0) * tw;
        const hist = new Uint32Array(256);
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
  tex.anisotropy = 4; tex.needsUpdate = true;
  tex.userData.canvas = cv;
  return (cached = tex);
}
