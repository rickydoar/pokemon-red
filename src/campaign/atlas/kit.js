import { clamp, smooth, noise } from '../../core.js';

// Shared brushes for the campaign maps, in the palette of src/hd/play/map.js.

export const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const rgb = (c, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const shade = (c, k) => (k > 1 ? mixc(c, [255, 255, 255], k - 1) : [c[0] * k, c[1] * k, c[2] * k]);
export const toRGB = (v, d = 0xc08060) => {
  if (typeof v === 'number') return hex(v);
  if (typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v)) return hex(parseInt(v.replace('#', ''), 16));
  return hex(d);
};
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
export const seedOf = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };

export const PAL = Object.fromEntries(Object.entries({
  grass: 0x93c65e, grass2: 0x7cba54, wild: 0x6aa456, wild2: 0x5c9a54,
  forest: 0x5a9454, forest2: 0x3f7650, autumn: 0xd9b862, autumn2: 0xc9a258, autumnW: 0xb08a58,
  high: 0xa8b07a, rock: 0xb9ad9e, rock2: 0x9a90a0, snow: 0xf4f2f6,
  sand: 0xf2deb2, path: 0xf6e6c2, pathE: 0xc9a97a, pave: 0xe8dfd0, tall: 0x3f8f45, tallA: 0xb8742e,
  shallow: 0x74d8d0, mid: 0x3ea8d8, deep: 0x2a6cb6, foam: 0xeafcff,
}).map(([k, v]) => [k, hex(v)]));

/** A reusable color accumulator. */
export function ink() {
  const o = {
    r: 0, g: 0, b: 0,
    set(c) { o.r = c[0]; o.g = c[1]; o.b = c[2]; return o; },
    mix(c, t) { if (t <= 0) return o; if (t > 1) t = 1; o.r += (c[0] - o.r) * t; o.g += (c[1] - o.g) * t; o.b += (c[2] - o.b) * t; return o; },
    mul(k) { o.r *= k; o.g *= k; o.b *= k; return o; },
    /** Warm light, cool shadow. */
    lit(l) { if (l > 0) { o.r += l * 60; o.g += l * 52; o.b += l * 28; } else { o.r += l * 80; o.g += l * 68; o.b += l * 40; } return o; },
    water(dep, n) { o.set(PAL.shallow); o.mix(PAL.mid, smooth(0.3, 2.2, dep)); o.mix(PAL.deep, smooth(2, 7, dep + (n - 0.5) * 1.5)); o.mix(PAL.foam, smooth(0.35, 0.05, dep) * 0.8); return o; },
    put(D, p, a = 255) { D[p] = o.r; D[p + 1] = o.g; D[p + 2] = o.b; D[p + 3] = a; },
  };
  return o;
}

// ---------- noise ----------
// A tiling lattice of value noise, far cheaper than fbm per pixel.
const NS = 256;
let NT = null;
function noiseTable() {
  if (NT) return NT;
  NT = new Float32Array(NS * NS);
  for (let j = 0; j < NS; j++) for (let i = 0; i < NS; i++) {
    let s = 0, a = 0.5, n = 0, p = 8;
    for (let o = 0; o < 4; o++) { s += a * noise((i / NS) * p, (j / NS) * p, p); n += a; a *= 0.5; p *= 2; }
    NT[j * NS + i] = s / n;
  }
  return NT;
}
/** Tiling fbm in 0..1; one unit is one cell of the coarsest octave. */
export function fnoise(x, y) {
  const T = NT || noiseTable(), fx = x * 32, fy = y * 32, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
  const i0 = i & 255, j0 = (j & 255) << 8, i1 = (i + 1) & 255, j1 = ((j + 1) & 255) << 8;
  return (T[j0 + i0] * (1 - u) + T[j0 + i1] * u) * (1 - v) + (T[j1 + i0] * (1 - u) + T[j1 + i1] * u) * v;
}

// ---------- grids ----------
/** A scalar grid over a world rectangle. */
export function grid(x0, z0, w, h, step, fill = 0, dims) {
  const nx = dims ? dims[0] : Math.ceil(w / step) + 1, nz = dims ? dims[1] : Math.ceil(h / step) + 1, D = new Float32Array(nx * nz);
  if (fill) D.fill(fill);
  return {
    x0, z0, step, nx, nz, D,
    at(x, z) {
      let fx = (x - x0) / step, fz = (z - z0) / step;
      fx = fx < 0 ? 0 : fx > nx - 1.001 ? nx - 1.001 : fx; fz = fz < 0 ? 0 : fz > nz - 1.001 ? nz - 1.001 : fz;
      const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
      return (D[k] * (1 - u) + D[k + 1] * u) * (1 - v) + (D[k + nx] * (1 - u) + D[k + nx + 1] * u) * v;
    },
    near(x, z) { const i = clamp(Math.round((x - x0) / step), 0, nx - 1), j = clamp(Math.round((z - z0) / step), 0, nz - 1); return D[j * nx + i]; },
    /** Calls fn(k, x, z) for every cell inside a box. */
    each(b, fn) {
      const i0 = Math.max(0, Math.floor((b[0] - x0) / step)), j0 = Math.max(0, Math.floor((b[1] - z0) / step));
      const i1 = Math.min(nx - 1, Math.ceil((b[2] - x0) / step)), j1 = Math.min(nz - 1, Math.ceil((b[3] - z0) / step));
      for (let j = j0; j <= j1; j++) { const z = z0 + j * step; for (let i = i0; i <= i1; i++) fn(j * nx + i, x0 + i * step, z); }
    },
  };
}
const grow = (b, m) => [b[0] - m, b[1] - m, b[2] + m, b[3] + m];

/** Stamps a tapered segment into a distance grid. */
export function stampSeg(G, ax, az, bx, bz, aw, bw, reach) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9, m = Math.max(aw, bw) + reach, dw = bw - aw, { D, nx, nz, x0, z0, step } = G;
  const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - m - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + m - x0) / step));
  const j0 = Math.max(0, Math.floor((Math.min(az, bz) - m - z0) / step)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + m - z0) / step));
  const mw = Math.max(aw, bw), il = 1 / l2;
  for (let j = j0; j <= j1; j++) {
    const z = z0 + j * step - az;
    for (let i = i0, k = j * nx + i0; i <= i1; i++, k++) {
      const x = x0 + i * step - ax;
      let u = (x * dx + z * dz) * il; u = u < 0 ? 0 : u > 1 ? 1 : u;
      const ex = x - dx * u, ez = z - dz * u, q = ex * ex + ez * ez, lim = D[k] + mw;
      if (lim <= 0 || q >= lim * lim) continue;
      const d = Math.sqrt(q) - (aw + dw * u);
      if (d < D[k]) D[k] = d;
    }
  }
}
export function stampLine(G, pts, w, reach) {
  if (pts.length === 1) return stampSeg(G, pts[0][0], pts[0][1], pts[0][0], pts[0][1], pts[0][2] ?? w, pts[0][2] ?? w, reach);
  for (let i = 0; i < pts.length - 1; i++) stampSeg(G, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2] ?? w, pts[i + 1][2] ?? w, reach);
}

/** Rasterizes compiled shapes from geo.js into a distance grid, shape by shape. */
export function stampShapes(G, shapes, reach) {
  const D = G.D;
  for (const s of shapes) {
    if (s.cut) { G.each(grow(s.box, reach), (k, x, z) => { if (D[k] < reach) { const d = -s.d(x, z); if (d > D[k]) D[k] = Math.min(d, reach); } }); continue; }
    if (s.segs) {
      // near the strip every segment counts; farther out a thinned line is enough
      const P = s.pts, near = Math.min(reach, 8);
      for (const q of s.segs) stampSeg(G, q.ax, q.az, q.ax + q.dx, q.az + q.dz, q.aw, q.aw + q.dw, near);
      if (reach > near) {
        let a = P[0];
        for (let i = 1; i < P.length; i++) { const b = P[i]; if (i < P.length - 1 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 12) continue; stampSeg(G, a[0], a[1], b[0], b[1], a[2], b[2], reach); a = b; }
      }
      continue;
    }
    G.each(grow(s.box, reach), (k, x, z) => { const d = s.d(x, z); if (d < D[k]) D[k] = d; });
  }
  return G;
}

/** A distance grid of shapes, sampled coarsely and enlarged to the cells of `like`. */
export function fieldOf(like, shapes, reach, k = 2) {
  const G = grid(like.x0, like.z0, 0, 0, like.step, k === 1 || !shapes.length ? reach : 0, [like.nx, like.nz]);
  if (k === 1 || !shapes.length) return stampShapes(G, shapes, reach);
  const C = stampShapes(grid(like.x0, like.z0, 0, 0, like.step * k, reach, [Math.ceil(like.nx / k) + 1, Math.ceil(like.nz / k) + 1]), shapes, reach);
  const S = C.D, D = G.D, cn = C.nx;
  for (let j = 0; j < like.nz; j++) {
    const fj = j / k, cj = fj | 0, v = fj - cj;
    for (let i = 0; i < like.nx; i++) {
      const fi = i / k, ci = fi | 0, u = fi - ci, q = cj * cn + ci;
      D[j * like.nx + i] = (S[q] * (1 - u) + S[q + 1] * u) * (1 - v) + (S[q + cn] * (1 - u) + S[q + cn + 1] * u) * v;
    }
  }
  return G;
}

// ---------- polylines ----------
export function smoothLine(pts, step = 6) {
  if (pts.length < 3) return pts.map((p) => [p[0], p[1]]);
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  const e = pts[pts.length - 1]; out.push([e[0], e[1]]);
  return out;
}
export function lineLen(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; }
export function lineAt(pts, t) {
  let d = clamp(t, 0, 1) * lineLen(pts);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === pts.length - 1) { const u = l ? Math.min(1, d / l) : 0; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, Math.atan2(b[1] - a[1], b[0] - a[0])]; }
    d -= l;
  }
  return [pts[0][0], pts[0][1], 0];
}
export function lineDist(pts, x, z) {
  if (pts.length === 1) return Math.hypot(x - pts[0][0], z - pts[0][1]);
  let best = 1e9;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9;
    const u = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), d = Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
    if (d < best) best = d;
  }
  return best;
}
export function trace(g, pts, tx = (v) => v, ty = (v) => v) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(tx(p[0]), ty(p[1])) : g.moveTo(tx(p[0]), ty(p[1])))); }

// ---------- sprites ----------
export const TREES = {
  green: [['#46884c', '#5ea452', '#8cc664'], ['#43844f', '#58a058', '#84c46c']],
  forest: [['#24584a', '#2f7050', '#4f9060'], ['#2a5c44', '#3a7a4c', '#5c9a58']],
  autumn: [['#b8602e', '#dc8236', '#f2b25a'], ['#b88a34', '#e0ae48', '#f6d67e'], ['#a84a34', '#c8643e', '#e8945a']],
  blossom: [['#d8709a', '#f4a0c0', '#ffd6e6'], ['#c8689a', '#ee98c4', '#ffd0ea']],
  pine: [['#2c5e50', '#3f7c60'], ['#2a5650', '#3a7462']],
  dusk: [['#4e4a78', '#6e64a0', '#a294cc'], ['#3e5468', '#56748a', '#86a4b4']],
  savanna: [['#7c8a3a', '#a4ac48', '#d0cc70'], ['#8a7c38', '#b49e48', '#dcc070']],
  palm: [['#2f7a58', '#4aa468', '#8cd080']],
  snow: [['#3e6470', '#6e98a4']],
};

function paintTree(g, x, z, s, c, kind) {
  g.fillStyle = 'rgba(20,40,50,.28)'; g.beginPath(); g.ellipse(x + s * 0.45, z + s * 0.5, s, s * 0.8, 0, 0, 7); g.fill();
  if (kind === 'pine' || kind === 'snow') {
    g.fillStyle = c[0]; g.beginPath(); g.moveTo(x, z - s * 1.5); g.lineTo(x + s, z + s * 0.8); g.lineTo(x - s, z + s * 0.8); g.closePath(); g.fill();
    g.fillStyle = c[1]; g.beginPath(); g.moveTo(x, z - s * 1.5); g.lineTo(x, z + s * 0.8); g.lineTo(x - s, z + s * 0.8); g.closePath(); g.fill();
    if (kind === 'snow') { g.fillStyle = '#f4f8ff'; g.beginPath(); g.moveTo(x, z - s * 1.5); g.lineTo(x + s * 0.45, z - s * 0.45); g.lineTo(x - s * 0.45, z - s * 0.45); g.closePath(); g.fill(); }
    return;
  }
  if (kind === 'palm') {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + 0.3; g.fillStyle = i % 2 ? c[0] : c[1];
      g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.55, z + Math.sin(a) * s * 0.55, s * 0.62, s * 0.26, a, 0, 7); g.fill();
    }
    g.fillStyle = c[2]; g.beginPath(); g.arc(x - s * 0.1, z - s * 0.1, s * 0.28, 0, 7); g.fill();
    return;
  }
  const f = kind === 'savanna' ? 0.72 : 1;
  g.fillStyle = c[0]; g.beginPath(); g.ellipse(x, z, s * (f < 1 ? 1.2 : 1), s * f, 0, 0, 7); g.fill();
  g.fillStyle = c[1]; g.beginPath(); g.ellipse(x - s * 0.2, z - s * 0.22 * f, s * 0.72 * (f < 1 ? 1.2 : 1), s * 0.72 * f, 0, 0, 7); g.fill();
  g.fillStyle = c[2]; g.beginPath(); g.arc(x - s * 0.38, z - s * 0.4 * f, s * 0.32 * (f < 1 ? 0.8 : 1), 0, 7); g.fill();
}

const sprites = new Map();
/** Draws a cached tree sprite; `s` is its radius in the current transform's units. */
export function tree(g, x, z, s, kind = 'green', i = 0) {
  const set = TREES[kind] || TREES.green, n = i % set.length, key = kind + n;
  let sp = sprites.get(key);
  if (!sp) { sp = canvas(64, 64); paintTree(sp.getContext('2d'), 28, 32, 18, set[n], kind); sprites.set(key, sp); }
  const k = s / 18; g.drawImage(sp, x - 28 * k, z - 32 * k, 64 * k, 64 * k);
}

export function building(g, b, lw = 1) {
  const roof = b.kind === 'center' ? hex(0xe8483a) : b.kind === 'mart' ? hex(0x3a7ee0) : toRGB(b.roof);
  const w = b.w / 2, d = b.d / 2;
  g.save(); g.translate(b.x, b.z); g.rotate(-(b.ry || 0));
  g.fillStyle = 'rgba(20,30,60,.35)'; g.fillRect(-w + 1.2 * lw, -d + 1.4 * lw, b.w, b.d);
  g.fillStyle = rgb(shade(roof, 1.15)); g.fillRect(-w, -d, b.w, d); g.fillStyle = rgb(shade(roof, 0.82)); g.fillRect(-w, 0, b.w, d);
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 0.4 * lw; g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.stroke();
  g.strokeStyle = '#2a2a40'; g.lineWidth = 0.6 * lw; g.strokeRect(-w, -d, b.w, b.d);
  g.fillStyle = '#fff4d8'; g.fillRect(-lw, d - 0.5 * lw, 2 * lw, 1.1 * lw);
  if (b.kind === 'center' || b.kind === 'mart' || b.kind === 'gym') { g.fillStyle = b.kind === 'gym' ? '#ffd447' : '#fff'; g.beginPath(); g.arc(0, 0, Math.min(1.7 * lw, d * 0.6), 0, 7); g.fill(); g.lineWidth = 0.4 * lw; g.stroke(); }
  g.restore();
}

export function caveMouth(g, x, z, s = 1, rock = '#8c8494') {
  g.save(); g.translate(x, z); g.scale(s, s);
  g.fillStyle = 'rgba(20,30,60,.3)'; g.beginPath(); g.ellipse(1.5, 1.5, 7.5, 5, 0, 0, 7); g.fill();
  g.fillStyle = rock; g.strokeStyle = '#3a3448'; g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(-7.5, 3); g.quadraticCurveTo(-7, -6, 0, -6.5); g.quadraticCurveTo(7, -6, 7.5, 3); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-5, -5, 0, -5.5); g.quadraticCurveTo(-3, -3, -3.5, 0); g.fill();
  g.fillStyle = '#1c1830'; g.beginPath(); g.moveTo(-3.6, 3); g.lineTo(-3.6, 0); g.quadraticCurveTo(0, -5, 3.6, 0); g.lineTo(3.6, 3); g.closePath(); g.fill();
  g.restore();
}

export function wave(g, x, z, s = 1) { g.moveTo(x, z); g.quadraticCurveTo(x + 1.5 * s, z - 1.2 * s, x + 3 * s, z); g.quadraticCurveTo(x + 4.5 * s, z - 1.2 * s, x + 6 * s, z); }

// ---------- markers ----------
export function dot(g, x, y, r, c) { g.fillStyle = c; g.strokeStyle = '#16203a'; g.lineWidth = r * 0.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fill(); }
export function viewCone(g, x, y, yaw, r) {
  const a = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a - 0.6, a + 0.6); g.closePath(); g.fill();
}
export function dotted(g, path, tx, ty, w, t, col = '#ffe08a', edge = 'rgba(60,36,6,.6)') {
  if (!path || path.length < 2) return;
  g.save(); g.lineCap = g.lineJoin = 'round'; g.beginPath();
  path.forEach((p, i) => { const x = tx(p.x ?? p[0]), y = ty(p.z ?? p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.setLineDash([0.1, w * 2.6]); g.lineDashOffset = -t * w * 4;
  g.strokeStyle = edge; g.lineWidth = w * 1.7; g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.restore();
}
export function ball(g, x, y, r, u) {
  g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6 * u; g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore();
  g.fillStyle = '#ef4b3f'; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill();
  g.strokeStyle = '#16203a'; g.lineWidth = 2 * u; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * 0.35, 0, 7); g.fill(); g.stroke();
}
/** A bird in flight, seen from the side. `flap` in -1..1. */
export function bird(g, x, y, s, flap = 0, dir = 1, col = '#fffaf0') {
  g.save(); g.translate(x, y); g.scale(dir * s, s); g.lineJoin = g.lineCap = 'round';
  const f = flap * 0.5;
  const body = () => {
    g.beginPath(); g.moveTo(-1, 0.15); g.quadraticCurveTo(-0.3, -0.05, 0.1, -0.1);
    g.quadraticCurveTo(-0.1, -0.6 - f, -0.55, -0.95 - f); g.quadraticCurveTo(0.25, -0.75 - f, 0.5, -0.2);
    g.quadraticCurveTo(0.75, -0.35, 1.05, -0.15); g.lineTo(0.8, -0.02); g.quadraticCurveTo(0.4, 0.4, -0.2, 0.3); g.closePath();
  };
  body(); g.strokeStyle = '#16203a'; g.lineWidth = 0.32; g.stroke(); g.fillStyle = col; g.fill();
  g.restore();
}
