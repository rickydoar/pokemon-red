import * as THREE from 'three';
import { rng } from '../../core.js';
import { QUALITY } from '../../hd/shared.js';
import { SHEET, REGION } from './tiles.js';

// The backwards L: a tall column on the viewer's right (+X) and a lower step to the left.
export const C = 0.23;                 // one tile
export const W = 6 * C, H = 7.5 * C, HOVER = 0.17;
export const STEP_H = 3 * C;           // top of the lower step
export const COL_X = 1.5 * C;          // middle of the column
export const FRONT = 0.3;
export const SEAM = 4 * C;             // the seam that opens to fire
export const HEAD_Y = 6 * C;

// Surface kinds read by the shader.
const K = { tile: 0, edge: 1, core: 2, tearA: 3, tearB: 4, inner: 5 };

// Horizontal bands, bottom up: [height in tiles, x cuts in tiles from the left, rest offset x, depth scale].
// Thin bands between thick ones give the stack its sliced, misread edge.
const BANDS = [
  [1, [0, 2, 3.5, 6], 0, 1],
  [0.5, [0, 1.5, 4, 6], -0.035, 0.95],
  [1, [0, 1, 3, 4.5, 6], 0.01, 1.03],
  [0.5, [0, 2, 3, 5, 6], 0.03, 0.97],
  [0.5, [3, 4.5, 6], -0.02, 1.02],
  [0.5, [3, 4, 6], 0.04, 0.96],
  [1, [3, 4.5, 6], 0, 1],
  [1, [3, 4, 6], -0.015, 1.02],
  [0.5, [3, 5, 6], 0.045, 0.95],
  [1, [3, 4.5, 6], 0, 1],
];
export const ROWS = BANDS.length;
export const bands = [];
{ let y = 0; for (const [h, cuts, off] of BANDS) { bands.push({ y0: y * C, y1: (y + h) * C, mid: (y + h / 2) * C, left: cuts[0] * C - W / 2, off }); y += h; } }
export const SEAM_ROW = bands.findIndex((b) => Math.abs(b.y0 - SEAM) < 1e-6);
const rowAt = (y) => { const i = bands.findIndex((b) => y < b.y1); return i < 0 ? ROWS - 1 : i; };
export const HEAD_ROW = rowAt(HEAD_Y);

function layout() {
  const R = rng(0x150), q = QUALITY.k, B = [];
  const add = (o) => { const b = { i: B.length, kind: 'body', layer: 0, ...o }; if (b.row === undefined) b.row = rowAt(b.y); B.push(b); return b; };
  const snap = (v) => Math.round(v / (C / 8)) * (C / 8);

  BANDS.forEach(([h, cuts, , dk], r) => {
    const y = bands[r].mid;
    for (let i = 0; i < cuts.length - 1; i++) {
      const x0 = cuts[i] * C - W / 2, x1 = cuts[i + 1] * C - W / 2, x = (x0 + x1) / 2;
      const inCol = cuts[i] >= 3;
      // The back of the column steps out low down, echoing the L in profile.
      const back = inCol ? [0.06, 0.14, 0.16, 0.12, 0.05, 0.04, -0.02, -0.03, -0.05, -0.06][r] : [-0.04, -0.02, 0.02, -0.06][r] - (cuts[i] === 0 ? 0.05 : 0);
      const zf = FRONT * dk + (R() < 0.35 ? snap((R() - 0.3) * 0.09) : 0);
      const zb = -FRONT * dk - back + snap((R() - 0.5) * 0.08);
      const zm = snap((R() - 0.5) * 0.16);
      const common = { row: r, x, y, sx: x1 - x0, sy: h * C, step: !inCol };
      add({ ...common, layer: 1, z: (zf + zm) / 2, sz: zf - zm });
      add({ ...common, layer: -1, z: (zb + zm) / 2, sz: zm - zb });
    }
  });

  // Chunks that break the outline: [x, y, z, w, h, d] in tiles, x and y from the bottom left.
  const chunks = [
    [4.75, 7.5, 0.1, 1, 0.25, 1.4], [1.75, 3, -0.4, 1.25, 0.25, 1.2], [-0.25, 1.75, 0.2, 0.25, 0.5, 1.2], [6, 1.75, -0.3, 0.25, 0.5, 1.2],
    [2.75, 6.75, -0.3, 0.25, 0.5, 1], [3.75, 1.25, -2.0, 1.5, 1, 0.7], [3.5, 4.25, -1.25, 1.5, 0.75, 0.6],
  ];
  for (const [cx, cy, cz, w, h, d] of chunks) {
    const x = (cx + w / 2) * C - W / 2, y = (cy + h / 2) * C;
    add({ kind: 'chunk', x, y, z: cz * C, sx: w * C, sy: h * C, sz: d * C, step: cx < 3 && cy < 3.5, row: rowAt(Math.min(y, H - 0.01)) });
  }
  // Raised pixels on the faces, aligned to the pixel grid.
  const hosts = B.filter((b) => b.kind === 'body' && b.sy > C * 0.9);
  const nStuds = Math.round(8 * Math.min(1.3, q)), px = C / 8;
  for (let i = 0; i < nStuds; i++) {
    const host = hosts[Math.floor(((i + R() * 0.8) / nStuds) * hosts.length)], sw = px * (2 + 2 * Math.floor(R() * 3)), sh = px * (R() < 0.5 ? 2 : 4), d = 0.03 + R() * 0.03;
    const nx = Math.floor((host.sx - sw) / px / 2), ny = Math.floor((host.sy - sh) / px / 2);
    add({ kind: 'stud', host, row: host.row, layer: host.layer, step: host.step, x: host.x - host.sx / 2 + Math.floor(R() * (nx + 1)) * px * 2 + sw / 2, y: host.y - host.sy / 2 + Math.floor(R() * (ny + 1)) * px * 2 + sh / 2,
      z: host.z + host.layer * (host.sz / 2 + d / 2 - 0.005), sx: sw, sy: sh, sz: d + 0.01 });
  }
  // Scanline slivers jutting from the sides: [row, side, reach, thickness, depth, z].
  const slivers = [[8, 1, 0.07, 0.058, 0.4, 0.04], [6, -1, 0.06, 0.058, 0.36, -0.04], [1, -1, 0.07, 0.058, 0.36, 0.06], [5, 1, 0.06, 0.058, 0.4, 0.04], [3, 1, 0.05, 0.058, 0.3, -0.12]];
  for (const [r, s, out, th, d, z] of slivers.slice(0, Math.max(3, Math.round(slivers.length * Math.min(1, q))))) {
    const len = out + 0.14, edge = s < 0 ? bands[r].left : W / 2;
    add({ kind: 'sliver', row: r, side: s, step: s < 0 && r < 4, x: edge + s * (out - len / 2), y: bands[r].y0 + th / 2, z, sx: len, sy: th, sz: d });
  }

  // Glowing core, hidden until the seam opens or the body bursts.
  add({ kind: 'core', seam: true, row: SEAM_ROW, x: COL_X, y: SEAM, z: 0.04, sx: C * 2.5, sy: C * 0.7, sz: 0.44, surf: K.core });
  add({ kind: 'core', row: 2, x: 0.05, y: 1.5 * C, z: 0, sx: 0.34, sy: 0.34, sz: 0.3, surf: K.core });
  add({ kind: 'core', row: 7, x: COL_X, y: 5.7 * C, z: 0, sx: 0.3, sy: 0.3, sz: 0.3, surf: K.core });

  // Loose fragments, kept near the body so framing stays tight.
  const frags = [[-0.22, 1.02, 0.1, 0.15, 0], [-0.48, 0.9, -0.1, 0.1, 0], [-0.14, 1.4, -0.12, 0.09, 0], [-0.36, 1.24, 0.2, 0.06, 1],
    [0.84, 1.2, 0.05, 0.1, 0], [0.83, 0.3, -0.15, 0.11, 0], [-0.82, 0.62, 0.12, 0.07, 2], [0.3, 1.25, -0.5, 0.11, 0],
    [0.12, 1.8, 0.05, 0.07, 0], [-0.6, 1.12, 0.0, 0.06, 0], [0.82, 1.6, -0.1, 0.06, 1], [-0.3, 0.3, -0.45, 0.09, 0]];
  const nF = Math.max(5, Math.min(frags.length, Math.round(9 * q)));
  frags.slice(0, nF).forEach(([x, y, z, s, f], i) => add({ kind: 'frag', n: i, x, y, z, sx: s, sy: s, sz: s, surf: f === 1 ? K.tearA : f === 2 ? K.tearB : K.tile, spare: i }));
  // Tear streaks, parked inside the body between glitches.
  const nS = Math.max(4, Math.round(8 * Math.min(1.25, q)));
  for (let i = 0; i < nS; i++) add({ kind: 'streak', row: 1, x: 0.2, y: 0.3, z: 0, sx: 0.5, sy: 0.024, sz: 0.024, surf: i % 2 ? K.tearB : K.tearA });
  return B;
}

// ---------- mesh building ----------
// Each face: normal, u axis, v axis.
const FACES = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

class Builder {
  constructor() { this.p = []; this.n = []; this.uv = []; this.a = []; this.si = []; this.idx = []; }
  v(p, n, uv, a, bone) { this.p.push(...p); this.n.push(...n); this.uv.push(...uv); this.a.push(...a); this.si.push(bone); }
  poly(pts, n, uvs, a, bone) {
    const e1 = pts[1].map((v, i) => v - pts[0][i]), e2 = pts[2].map((v, i) => v - pts[0][i]);
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const base = this.si.length; pts.forEach((p, i) => this.v(p, n, uvs[i], a, bone));
    const flip = dot(cr, n) < 0;
    for (let i = 1; i < pts.length - 1; i++) flip ? this.idx.push(base, base + i + 1, base + i) : this.idx.push(base, base + i, base + i + 1);
  }
  build(info = true) {
    const g = new THREE.BufferGeometry(), n = this.si.length, si = new Uint16Array(n * 4), sw = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { si[i * 4] = this.si[i]; sw[i * 4] = 255; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (info) g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.a, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
    g.setIndex(this.idx);
    return g;
  }
}

// Where a point of the body lands on the sheet, in tiles.
function sheetAt(b, fi, p) {
  if (b.spare !== undefined) {
    const [, u, v] = FACES[fi], s = b.sx, o = REGION.spare, k = (b.spare + fi) % 8;
    const lu = dot([p[0] - b.x, p[1] - b.y, p[2] - b.z], u) / s + 0.5, lv = dot([p[0] - b.x, p[1] - b.y, p[2] - b.z], v) / s + 0.5;
    return [o[0] + k + 0.02 + lu * 0.96, o[1] + 0.02 + lv * 0.96];
  }
  const X = (p[0] + W / 2) / C + 1, Y = p[1] / C, Z = p[2] / C + 4;
  let r = REGION.side, u, v;
  if (fi === 4) { r = REGION.front; u = X; v = Y; } else if (fi === 5) { r = REGION.back; u = 8 - X; v = Y; }
  else if (fi === 0) { u = 8 - Z; v = Y; } else if (fi === 1) { u = Z; v = Y; } else { u = X; v = Z; }
  return [r[0] + u, r[1] + v];
}

function box(G, b, bev) {
  const c = [b.x, b.y, b.z], h = [b.sx / 2, b.sy / 2, b.sz / 2];
  bev = Math.min(bev, Math.min(...h) * 0.35);
  const at = (s, inset) => c.map((v, i) => v + s[i] * (h[i] - (inset[i] ? bev : 0)));
  const uvOf = (fi, p) => sheetAt(b, fi, p).map((v) => v / SHEET);
  FACES.forEach(([n, u, v], fi) => {
    const ax = n.findIndex((k) => k !== 0), inset = [1, 1, 1]; inset[ax] = 0;
    let kind = b.surf ?? K.tile;
    if (b.kind === 'body') {
      if ((fi === 5 && b.layer > 0) || (fi === 4 && b.layer < 0)) kind = K.inner;
      else if ((fi === 3 && b.row === SEAM_ROW) || (fi === 2 && b.row === SEAM_ROW - 1)) kind = K.inner;
    }
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => at([0, 1, 2].map((i) => n[i] + u[i] * s + v[i] * t), inset));
    G.poly(pts, n, pts.map((p) => uvOf(fi, p)), [kind, b.i], b.i);
  });
  if (bev <= 0) return;
  const kind = b.surf || K.edge, a = [kind, b.i], fi = b.layer < 0 ? 5 : 4;
  const uvs = (pts) => pts.map((p) => uvOf(fi, p));
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    for (const si of [-1, 1]) for (const sj of [-1, 1]) {
      const mk = (sk, w) => { const s = [0, 0, 0], ins = [1, 1, 1]; s[i] = si; s[j] = sj; s[k] = sk; ins[w] = 0; return at(s, ins); };
      const n = [0, 0, 0]; n[i] = si * Math.SQRT1_2; n[j] = sj * Math.SQRT1_2;
      const pts = [mk(-1, i), mk(1, i), mk(1, j), mk(-1, j)];
      G.poly(pts, n, uvs(pts), a, b.i);
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const s = [x, y, z], pts = [0, 1, 2].map((w) => at(s, [0, 1, 2].map((i) => (i === w ? 0 : 1))));
    G.poly(pts, s.map((q) => q / Math.sqrt(3)), uvs(pts), a, b.i);
  }
}

// Hull for outlines and fringes: a plain box whose normals point out through its corners.
function hull(G, b, tag, row = 0) {
  const base = G.si.length;
  for (let i = 0; i < 8; i++) {
    const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    G.v([b.x + (s[0] * b.sx) / 2, b.y + (s[1] * b.sy) / 2, b.z + (s[2] * b.sz) / 2], s, [tag, row], [0, 0], b.i);
  }
  for (const [a, c, d, e] of [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4], [4, 5, 7, 6], [0, 2, 3, 1]]) G.idx.push(base + a, base + c, base + d, base + a, base + d, base + e);
}

let shared = null;
/** Layout and geometry shared by every instance. */
export function shape() {
  if (shared) return shared;
  const blocks = layout(), bev = QUALITY.k >= 0.7 ? 0.012 : 0;
  const G = new Builder(), L = new Builder(), F = new Builder();
  for (const b of blocks) {
    box(G, b, b.kind === 'core' || b.kind === 'sliver' || b.kind === 'streak' ? 0 : b.kind === 'stud' ? bev * 0.6 : bev);
    if (b.kind === 'core' || b.kind === 'streak') continue;
    hull(L, b, 0);
    if (b.kind === 'body' || b.kind === 'frag' || b.kind === 'chunk') { const r = b.kind === 'frag' ? 20 + b.n : b.row; hull(F, b, -1, r); hull(F, b, 1, r); }
  }
  const geo = G.build(), line = L.build(false), fringe = F.build(false);
  const bounds = new THREE.Box3(new THREE.Vector3(-W / 2, 0, -0.45), new THREE.Vector3(W / 2, H, FRONT + 0.04));
  for (const g of [geo, line, fringe]) { g.boundingBox = bounds.clone(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H / 2, 0), 2.6); }
  return (shared = { blocks, geo, line, fringe, bounds });
}
