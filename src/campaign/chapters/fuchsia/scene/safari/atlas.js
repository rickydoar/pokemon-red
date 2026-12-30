import { rng } from '../../../../../core.js';
import { atlasTexture } from '../../../../../hd/nature/mips.js';
import { LeafGeo, CORNERS } from '../../../../../hd/nature/geo.js';

// Foliage atlas for savanna plants, in the channel layout of the nature library:
// R = painted value, G = per-leaf variation, B = accent mask, A = coverage.

export const T = { acacia: 0, acaciaDense: 1, sprig: 2, broad: 3, broadDense: 4, far: 5, grass: 6, plume: 7, frond: 8, vine: 9, solid: 10, papyrus: 11, bloom: 12, moss: 13, fern: 14, blade: 15 };
const COLS = 4, TS = 256, N = COLS * TS;

export function uv(i, u, v, inset = 0.016) {
  const cx = i % COLS, cy = (i / COLS) | 0;
  u = inset + u * (1 - 2 * inset); v = inset + v * (1 - 2 * inset);
  return [(cx + u) / COLS, (cy + (1 - v)) / COLS];
}
const SOLID = uv(T.solid, 0.5, 0.5);

export class Leaves extends LeafGeo {
  card(p, n, size, rot, tile, { ph = 0, sw = 0.1, ao = 1, bias = 0, bend = 0.5, aspect = 1, flip = false } = {}) {
    const b = this.count, cs = Math.cos(rot), sn = Math.sin(rot), h = size / 2;
    for (const [x, y] of CORNERS) {
      const X = x * h * aspect, Y = y * h, [u, v] = uv(tile, (flip ? -x : x) * 0.5 + 0.5, y * 0.5 + 0.5);
      this.v(p, n, u, v, X * cs - Y * sn, X * sn + Y * cs, ph, sw, ao, bias, bend);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  strip(rows, tile, ph = 0, u0 = 0, u1 = 1) {
    const b = this.count;
    rows.forEach((r, k) => {
      for (const s of [-1, 1]) {
        const [u, v] = uv(tile, s < 0 ? u0 : u1, r.t);
        this.v(r.c.clone().addScaledVector(r.s, s), r.n, u, v, 0, 0, ph, r.sw, r.ao ?? 1, r.bias ?? 0, 0);
      }
      if (k) { const a = b + (k - 1) * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    });
  }
  sv(p, n, sw, ph = 0, ao = 1, bias = 0) { return this.v(p, n, SOLID[0], SOLID[1], 0, 0, ph, sw, ao, bias, 0); }
}

const c8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
const col = (r, g, b = 0) => `rgb(${c8(r)},${c8(g)},${c8(b)})`;

function leaf(c, x, y, a, len, wid, val, g, b = 0) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.2, -wid * 1.25, len * 0.7, -wid * 0.95, len, 0);
  c.bezierCurveTo(len * 0.7, wid * 0.95, len * 0.2, wid * 1.25, 0, 0);
  const gr = c.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, col(val - 0.15, g, b)); gr.addColorStop(0.6, col(val, g, b)); gr.addColorStop(1, col(val + 0.1, g, b));
  c.fillStyle = gr; c.fill();
  c.restore();
}
function blob(c, x, y, rx, ry, val, g, b = 0) { c.fillStyle = col(val, g, b); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 6.3); c.fill(); }

function cluster(c, R, { n, len, wid, fill, rad = 122, squash = 1, accent = 0.12, lobes = 0.12 }) {
  const ph = R() * 6, env = (a) => 1 - lobes + lobes * Math.sin(a * 3 + ph) * 0.7 + lobes * 0.3 * Math.sin(a * 5 + ph * 2);
  c.save(); c.translate(128, 128); c.scale(1, squash);
  if (fill) for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; leaf(c, 0, 0, a, rad * fill * env(a), wid * 1.8 + 8, 0.34 + R() * 0.06, R()); }
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.39996 + R() * 0.5, l = len * (0.75 + R() * 0.5);
    const d = Math.max(0, Math.min(rad * env(a) * (1 - t * 0.55) * (0.9 + R() * 0.15), 120) - l);
    // upper leaves read lighter
    const y = Math.sin(a) * d;
    leaf(c, Math.cos(a) * d, y, a + (R() - 0.5) * 1.1, l, wid * (0.85 + R() * 0.3), 0.42 + t * 0.25 + (R() - 0.5) * 0.2 - (y / rad) * 0.08, R(), R() < accent ? 1 : 0);
  }
  c.restore();
}

// Feathery acacia spray: rows of small leaflets.
function spray(c, R, x, y, a, len, val, acc) {
  const g = R(), b = R() < acc ? 1 : 0, k = 6;
  for (let i = 0; i < k; i++) {
    const t = i / k, px = x + Math.cos(a) * len * t, py = y + Math.sin(a) * len * t;
    for (const s of [-1, 1]) leaf(c, px, py, a + s * 0.9, len * 0.36 * (1 - t * 0.4), len * 0.13, val + t * 0.12, g, b);
  }
  leaf(c, x + Math.cos(a) * len * 0.8, y + Math.sin(a) * len * 0.8, a, len * 0.35, len * 0.13, val + 0.12, g, b);
}
function acacia(c, R, n, fill) {
  for (let i = 0; i < fill; i++) { const a = i * 2.4, d = 60 * Math.sqrt(i / fill); blob(c, 128 + Math.cos(a) * d * 1.1, 128 + Math.sin(a) * d * 0.9, 38, 30, 0.36 + R() * 0.08, R()); }
  const items = [];
  for (let i = 0; i < n; i++) { const a = i * 2.4 + R() * 0.4, d = 78 * Math.sqrt((i + 0.5) / n); items.push([128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.92, a]); }
  items.sort((p, q) => q[1] - p[1]);
  for (const [x, y, a] of items) spray(c, R, x - Math.cos(a) * 20, y - Math.sin(a) * 20, a + (R() - 0.5) * 1.2, 52 + R() * 14, 0.72 - (y / 256) * 0.35 + (R() - 0.5) * 0.15, 0.14);
}

function blade(c, x, h, lean, w, v0, v1, g, b = 0) {
  const gr = c.createLinearGradient(0, 256, 0, 256 - h); gr.addColorStop(0, col(v0, g, b)); gr.addColorStop(1, col(v1, g, b));
  c.fillStyle = gr; c.beginPath(); c.moveTo(x - w, 258);
  c.quadraticCurveTo(x - w * 0.6 + lean * 0.25, 256 - h * 0.6, x + lean, 256 - h);
  c.quadraticCurveTo(x + w * 0.6 + lean * 0.25, 256 - h * 0.6, x + w, 258); c.fill();
}
function grass(c, R, n = 22) {
  for (let i = 0; i < n; i++) {
    const x = 50 + R() * 156, h = 110 + R() * 135, lean = Math.max(8 - x, Math.min(248 - x, (x - 128) * 0.7 + (R() - 0.5) * 50));
    blade(c, x, h, lean, 7 + R() * 5, 0.22, 0.72 + R() * 0.2, R());
  }
}
function plume(c, R) {
  grass(c, R, 14);
  for (let i = 0; i < 6; i++) {
    const x = 80 + i * 19 + R() * 8, h = 170 + R() * 70, lean = (x - 128) * 0.8 + (R() - 0.5) * 30, g = R();
    blade(c, x, h, lean, 3.5, 0.3, 0.7, g);
    for (let k = 0; k < 9; k++) {
      const t = k / 9, px = x + lean * (1 - t * 0.3), py = 256 - h + t * 58;
      for (const s of [-1, 1]) leaf(c, px, py + 8, -Math.PI / 2 + s * 0.5 + lean * 0.005, 20 - t * 6, 6, 0.85 - t * 0.15, g, 1);
    }
  }
}
function frond(c, R, n, w, droop) {
  c.strokeStyle = col(0.65, 0.5); c.lineWidth = 6; c.beginPath(); c.moveTo(128, 256); c.lineTo(128, 14); c.stroke();
  for (let i = 0; i < n; i++) {
    const t = i / n, y = 240 - t * 222, len = 118 * Math.sin(Math.PI * (0.15 + t * 0.82)) + 10;
    for (const s of [-1, 1]) leaf(c, 128, y, -Math.PI / 2 + s * (droop - t * 0.5), len, w - t * 3, 0.45 + t * 0.3 + (R() - 0.5) * 0.1, R());
  }
}
function strands(c, R, n, lw, ll, step) {
  for (let s = 0; s < n; s++) {
    const x0 = 30 + (s * 196) / (n - 1) + (R() - 0.5) * 10, len = 110 + R() * 130 - Math.abs(s - n / 2) * 12, g = R();
    c.strokeStyle = col(0.35, g); c.lineWidth = 4; c.beginPath(); c.moveTo(x0, 0);
    const pts = [];
    for (let y = 0; y <= len; y += step) { const x = x0 + Math.sin(y * 0.03 + s * 2) * 6; pts.push([x, y]); c.lineTo(x, y); }
    c.stroke();
    pts.forEach(([x, y], i) => { const k = 1 - (y / len) * 0.5; leaf(c, x, y, Math.PI / 2 + (i % 2 ? 0.6 : -0.6) * (lw > 8 ? 1.2 : 0.6) + (R() - 0.5) * 0.4, ll * k + 8, lw * k + 2, 0.42 + (y / len) * 0.3 + R() * 0.1, R()); });
  }
}
function papyrus(c, R) {
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI / 2 + (i / 45 - 0.5) * 4.4 + (R() - 0.5) * 0.1, len = 95 + R() * 30, g = R();
    const ex = 128 + Math.cos(a) * len, ey = Math.min(250, 150 + Math.sin(a) * len + 25 * Math.abs(Math.cos(a)));
    c.strokeStyle = col(0.5 + R() * 0.3, g); c.lineWidth = 3.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(128, 160); c.quadraticCurveTo(128 + Math.cos(a) * len * 0.6, 150 + Math.sin(a) * len * 0.7 - 15, ex, ey); c.stroke();
    blob(c, ex, ey, 3.5, 3.5, 0.8, g, 1);
  }
  blob(c, 128, 158, 14, 12, 0.4, 0.5);
}
function bloom(c, R) {
  cluster(c, R, { n: 34, len: 60, wid: 20, fill: 0.6, accent: 0 });
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, d = 95 * Math.sqrt((i + 0.5) / 16), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, g = R();
    for (let k = 0; k < 5; k++) leaf(c, x, y, k * 1.2566 + g * 6, 17, 9, 0.75, g, 1);
  }
}

let cached;
export function savannaAtlas() {
  if (cached) return cached;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d', { willReadFrequently: true }), R = rng(8080);
  const D = {
    acacia: () => acacia(c, R, 26, 8),
    acaciaDense: () => acacia(c, R, 30, 16),
    sprig: () => { for (let k = 0; k < 7; k++) spray(c, R, 128 + (R() - 0.5) * 60, 128 + (R() - 0.5) * 60, k * 0.9 + R(), 80, 0.55 + R() * 0.2, 0.2); },
    broad: () => cluster(c, R, { n: 30, len: 72, wid: 23, fill: 0.6 }),
    broadDense: () => cluster(c, R, { n: 40, len: 68, wid: 24, fill: 0.95, lobes: 0.08 }),
    far: () => cluster(c, R, { n: 50, len: 52, wid: 20, fill: 0.9, lobes: 0.14 }),
    grass: () => grass(c, R),
    plume: () => plume(c, R),
    frond: () => frond(c, R, 16, 9, 1.35),
    vine: () => strands(c, R, 6, 11, 26, 12),
    solid: () => { c.fillStyle = col(0.5, 0.5); c.fillRect(0, 0, 256, 256); },
    papyrus: () => papyrus(c, R),
    bloom: () => bloom(c, R),
    moss: () => strands(c, R, 9, 7, 34, 10),
    fern: () => frond(c, R, 11, 13, 1.25),
    blade: () => leaf(c, 128, 250, -Math.PI / 2, 240, 80, 0.6, 0.5),
  };
  for (const [k, i] of Object.entries(T)) { c.save(); c.translate((i % COLS) * TS, ((i / COLS) | 0) * TS); c.beginPath(); c.rect(0, 0, TS, TS); c.clip(); D[k](); c.restore(); }
  return (cached = atlasTexture(cv, c, N));
}
