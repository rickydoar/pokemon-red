import * as THREE from 'three';

// Silhouettes for the spectral dragon, drawn once with canvas paths and baked into signed distance fields.
// Each 256px tile holds four fields: 0.5 on the outline, above inside, spanning +-RANGE in tile units (-1..1).
export const RANGE = 0.3;
const N = 256;

// Exact squared Euclidean distance transform (Felzenszwalb), in place over a grid of 0 / 1e20.
function edt(g) {
  const f = new Float64Array(N), d = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  const pass = (off, st) => {
    for (let i = 0; i < N; i++) f[i] = g[off + i * st];
    let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < N; q++) {
      let s;
      for (;;) { const p = v[k]; s = (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p); if (s <= z[k] && k > 0) k--; else break; }
      if (s <= z[k]) { v[0] = q; z[1] = 1e20; continue; }
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
    for (let i = 0; i < N; i++) g[off + i * st] = d[i];
  };
  for (let x = 0; x < N; x++) pass(x, N);
  for (let y = 0; y < N; y++) pass(y * N, 1);
  return g;
}

function field(draw) {
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.setTransform(N / 2, 0, 0, -N / 2, N / 2, N / 2);
  g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  draw(pen(g));
  const px = g.getImageData(0, 0, N, N).data, out = new Float64Array(N * N), inn = new Float64Array(N * N), cov = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = px[((N - 1 - y) * N + x) * 4 + 3] / 255, i = y * N + x; cov[i] = a;
    out[i] = a > 0.5 ? 0 : 1e20; inn[i] = a > 0.5 ? 1e20 : 0;
  }
  edt(out); edt(inn);
  const res = new Uint8Array(N * N), sc = 2 / N / RANGE;
  for (let i = 0; i < N * N; i++) {
    const a = cov[i];
    let d = a > 0.5 ? Math.sqrt(inn[i]) - 0.5 : -(Math.sqrt(out[i]) - 0.5);
    if (a > 0.02 && a < 0.98) d = a - 0.5;
    res[i] = Math.max(0, Math.min(255, Math.round((0.5 + d * sc * 0.5) * 255)));
  }
  return res;
}

// Drawing helpers in -1..1, y up.
function pen(g) {
  const P = {
    g,
    // Smooth closed outline. Points [x, y] curve through; [x, y, 1] are sharp corners.
    shape(pts) {
      const n = pts.length, at = (i) => pts[(i + n) % n];
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 0; i < n; i++) {
        const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
        const k = 1 / 6;
        const c1 = b[2] ? [b[0] + (c[0] - b[0]) / 3, b[1] + (c[1] - b[1]) / 3] : [b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k];
        const c2 = c[2] ? [c[0] - (c[0] - b[0]) / 3, c[1] - (c[1] - b[1]) / 3] : [c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k];
        g.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], c[0], c[1]);
      }
      g.closePath(); g.fill(); return P;
    },
    // Tapered horn or talon along a quadratic curve.
    horn(a, c, b, w, w1 = 0, bulge = 0) {
      const L = [], R = [], n = 14;
      for (let i = 0; i <= n; i++) {
        const t = i / n, s = 1 - t;
        const x = s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], y = s * s * a[1] + 2 * s * t * c[1] + t * t * b[1];
        let tx = 2 * s * (c[0] - a[0]) + 2 * t * (b[0] - c[0]), ty = 2 * s * (c[1] - a[1]) + 2 * t * (b[1] - c[1]);
        const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const r = (w + (w1 - w) * Math.pow(t, 1.3)) + bulge * Math.sin(Math.PI * t);
        L.push([x - ty * r, y + tx * r]); R.push([x + ty * r, y - tx * r]);
      }
      g.beginPath(); g.arc(a[0], a[1], w, 0, Math.PI * 2); g.fill();
      if (w1 > 0) { g.beginPath(); g.arc(b[0], b[1], w1, 0, Math.PI * 2); g.fill(); }
      g.beginPath(); [...L, ...R.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
      return P;
    },
    oval(x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); return P; },
    cut(fn) { g.globalCompositeOperation = 'destination-out'; fn(P); g.globalCompositeOperation = 'source-over'; return P; },
  };
  return P;
}

// ---------- dragon head in profile, facing +x. Jaw hinge at HINGE. ----------
export const HINGE = [-0.14, -0.06];
const skull = (P) => {
  P.shape([[-0.98, -0.3, 1], [-0.6, -0.2], [-0.3, -0.16], [-0.12, -0.08, 1], [0.2, -0.06], [0.55, -0.07], [0.78, -0.1, 1], [0.86, -0.02], [0.85, 0.1], [0.76, 0.17], [0.64, 0.15], [0.44, 0.18], [0.28, 0.25], [0.16, 0.36], [-0.04, 0.4], [-0.26, 0.33], [-0.5, 0.18], [-0.98, 0.1, 1]]);
  // swept mane and cheek frills
  P.horn([-0.3, 0.2], [-0.6, 0.3], [-0.96, 0.24], 0.09);
  P.horn([-0.28, 0.04], [-0.55, 0.0], [-0.84, 0.06], 0.08);
  P.horn([-0.26, -0.08], [-0.46, -0.2], [-0.7, -0.3], 0.07);
  // nose horn
  P.horn([0.72, 0.13], [0.74, 0.24], [0.66, 0.32], 0.04);
  P.horn([0.5, 0.15], [0.5, 0.22], [0.44, 0.26], 0.028);
};
const jaw = (P) => {
  P.shape([[-0.32, -0.04], [-0.14, -0.08, 1], [0.3, -0.1], [0.72, -0.12, 1], [0.72, -0.19], [0.6, -0.24], [0.25, -0.25], [-0.05, -0.29], [-0.3, -0.22]]);
  P.horn([0.52, -0.22], [0.46, -0.31], [0.34, -0.35], 0.035);
  P.horn([0.22, -0.24], [0.14, -0.35], [-0.02, -0.39], 0.045);
  P.horn([-0.06, -0.26], [-0.2, -0.37], [-0.4, -0.39], 0.055);
};
const horns = (P) => {
  P.horn([-0.1, 0.33], [-0.3, 0.7], [-0.84, 0.72], 0.08, 0, 0.012);
  P.horn([-0.38, 0.61], [-0.32, 0.76], [-0.4, 0.9], 0.038);
  P.horn([-0.28, 0.2], [-0.56, 0.4], [-0.94, 0.44], 0.055);
  P.horn([-0.24, 0.02], [-0.46, 0.04], [-0.64, 0.18], 0.045);
  // upper fangs
  P.horn([0.68, -0.07], [0.72, -0.19], [0.65, -0.28], 0.042);
  P.horn([0.47, -0.06], [0.49, -0.13], [0.46, -0.19], 0.03);
  P.horn([0.33, -0.06], [0.35, -0.13], [0.32, -0.2], 0.03);
  P.horn([0.19, -0.06], [0.21, -0.12], [0.18, -0.17], 0.027);
  P.horn([0.06, -0.07], [0.08, -0.11], [0.05, -0.15], 0.024);
};
const eye = (P) => {
  P.shape([[-0.1, 0.26, 1], [0.06, 0.25], [0.22, 0.16, 1], [0.1, 0.1], [-0.02, 0.14]]);
  P.cut((Q) => Q.oval(0.07, 0.18, 0.02, 0.075, -0.25));
  P.oval(0.76, 0.07, 0.035, 0.02, 0.5);
};
const fangs = (P) => {
  P.horn([0.57, -0.12], [0.6, -0.03], [0.56, 0.05], 0.036);
  P.horn([0.4, -0.11], [0.42, -0.05], [0.4, 0.0], 0.027);
  P.horn([0.26, -0.11], [0.28, -0.05], [0.26, 0.01], 0.027);
  P.horn([0.13, -0.1], [0.15, -0.06], [0.13, -0.02], 0.024);
};
// Scale marks and the brow line.
const marks = (P) => {
  P.horn([0.27, 0.19], [0.1, 0.33], [-0.16, 0.31], 0.02, 0.012, 0.014);
  P.horn([0.3, 0.07], [0.46, 0.1], [0.64, 0.06], 0.012, 0.01, 0.01);
  P.horn([0.02, 0.04], [-0.08, -0.03], [-0.2, 0.04], 0.014, 0.01, 0.012);
  for (let i = 0; i < 4; i++) P.horn([-0.4 - i * 0.13, -0.17 - i * 0.03], [-0.44 - i * 0.13, -0.1 - i * 0.03], [-0.4 - i * 0.13, -0.04 - i * 0.03], 0.012, 0.012, 0.012);
};

// ---------- dragon claw, raking downward. Forearm enters from the upper left. ----------
const lerp = (a, b, t) => a + (b - a) * t;
const FINGERS = [
  { k: [-0.1, 0.34], m: [0.2, 0.5], t: [0.42, 0.4], c: [0.8, 0.34], e: [0.9, -0.12] },
  { k: [0.0, 0.16], m: [0.26, 0.16], t: [0.38, -0.02], c: [0.66, -0.24], e: [0.56, -0.7] },
  { k: [-0.12, -0.02], m: [0.06, -0.16], t: [0.08, -0.36], c: [0.2, -0.66], e: [-0.06, -0.94] },
];
const hand = (P) => {
  P.horn([-1.05, 1.05], [-0.62, 0.56], [-0.3, 0.22], 0.15, 0.2);
  P.oval(-0.2, 0.18, 0.28, 0.27, -0.8);
  for (const f of FINGERS) { P.horn(f.k, f.m, f.t, 0.12, 0.09); P.oval(lerp(f.k[0], f.m[0], 0.9), lerp(f.k[1], f.m[1], 0.9), 0.11, 0.11); }
  P.horn([-0.32, 0.02], [-0.46, -0.14], [-0.4, -0.3], 0.1, 0.075);
  // wrist spurs
  P.horn([-0.46, 0.52], [-0.36, 0.74], [-0.14, 0.84], 0.08);
  P.horn([-0.64, 0.7], [-0.6, 0.86], [-0.46, 0.97], 0.07);
  P.horn([-0.64, 0.42], [-0.82, 0.4], [-0.96, 0.28], 0.08);
};
const talons = (P) => {
  for (const f of FINGERS) P.horn(f.t, f.c, f.e, 0.1, 0, 0.03);
  P.horn([-0.4, -0.3], [-0.38, -0.5], [-0.22, -0.58], 0.075, 0, 0.02);
};
const knuckles = (P) => {
  for (const f of FINGERS) P.horn([lerp(f.k[0], f.m[0], 0.2), lerp(f.k[1], f.m[1], 0.2)], f.m, [lerp(f.m[0], f.t[0], 0.6), lerp(f.m[1], f.t[1], 0.6)], 0.014, 0.014, 0.022);
  for (let i = 0; i < 4; i++) { const x = -0.4 - i * 0.12, y = 0.36 + i * 0.13; P.horn([x - 0.1, y - 0.07], [x + 0.05, y - 0.05], [x + 0.08, y + 0.1], 0.014, 0.012, 0.016); }
};

// ---------- dragon wing, root at lower left ----------
const RIBS = [[0.9, 0.55], [0.72, -0.05], [0.4, -0.45], [0.0, -0.62]];
const WRIST = [-0.1, 0.62];
const wing = (P) => {
  const g = P.g; g.beginPath(); g.moveTo(-0.85, -0.5);
  g.quadraticCurveTo(-0.7, 0.3, WRIST[0], WRIST[1]); g.quadraticCurveTo(0.4, 0.8, RIBS[0][0], RIBS[0][1]);
  const ends = [...RIBS, [-0.6, -0.55]];
  for (let i = 1; i < ends.length; i++) {
    const a = ends[i - 1], b = ends[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    g.quadraticCurveTo(lerp(mx, WRIST[0], 0.45), lerp(my, WRIST[1], 0.45), b[0], b[1]);
  }
  g.closePath(); g.fill();
};
const bones = (P) => {
  P.horn([-0.85, -0.5], [-0.7, 0.3], WRIST, 0.045, 0.04);
  P.horn(WRIST, [0.4, 0.8], RIBS[0], 0.04, 0.01);
  for (const r of RIBS.slice(1)) P.horn(WRIST, [lerp(WRIST[0], r[0], 0.6) + 0.06, lerp(WRIST[1], r[1], 0.4)], r, 0.028, 0.008);
  P.horn(WRIST, [-0.14, 0.8], [-0.02, 0.9], 0.05);
};

// Atlas of 3 tiles side by side.
let atlas;
export function artTex() {
  if (atlas) return atlas;
  const tiles = [[skull, jaw, horns, eye], [fangs, marks, wing, bones], [hand, talons, knuckles, null]];
  const W = N * tiles.length, data = new Uint8Array(W * N * 4);
  tiles.forEach((t, ti) => t.forEach((draw, ch) => {
    if (!draw) return; const f = field(draw);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data[(y * W + ti * N + x) * 4 + ch] = f[y * N + x];
  }));
  atlas = new THREE.DataTexture(data, W, N);
  atlas.magFilter = atlas.minFilter = THREE.LinearFilter; atlas.needsUpdate = true;
  return atlas;
}
