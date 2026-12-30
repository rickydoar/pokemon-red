import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { rng } from '../../../../../core.js';
import { Q, TAU, count, clamp } from './kit.js';

// Painted plant cards: lavender, white lilies, hanging wisteria and willow strands, gathered in one mesh.

const T = { lav: 0, lav2: 1, lily: 2, wisteria: 3, strand: 4, mound: 5, fern: 6, petals: 7 };
const S = 256, COLS = 4, ROWS = 2;

function atlas() {
  const cv = document.createElement('canvas'); cv.width = S * COLS; cv.height = S * ROWS;
  const g = cv.getContext('2d'), R = rng(909), r = (a, b) => a + R() * (b - a);
  const tile = (i, f) => { g.save(); g.translate((i % COLS) * S, Math.floor(i / COLS) * S); g.beginPath(); g.rect(2, 2, S - 4, S - 4); g.clip(); f(); g.restore(); };
  const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  const ell = (x, y, rx, ry, a, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
  const blade = (x, y, tx, ty, w, col) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo((x + tx) / 2 - w, (y + ty) / 2 - 10, tx, ty); g.quadraticCurveTo((x + tx) / 2 + w, (y + ty) / 2 - 10, x + w, y); g.fill();
  };
  const lavender = (hue, n) => {
    const stems = Array.from({ length: n }, (_, i) => ({ a: (i / (n - 1) - 0.5) * 1.7 + r(-0.08, 0.08), l: r(165, 240), d: R() })).sort((p, q) => p.d - q.d);
    for (const s of stems) {
      const l = s.l * (1 - Math.abs(s.a) * 0.4), bx = 128 + s.a * 40, tx = 128 + Math.sin(s.a) * l * 0.78, ty = 250 - Math.cos(s.a) * l;
      const cx = bx + s.a * 50, cy = 150;
      g.strokeStyle = hsl(135, 20, 32 + s.d * 14); g.lineWidth = 5; g.beginPath(); g.moveTo(bx, 254); g.quadraticCurveTo(cx, cy, tx, ty); g.stroke();
      const dx = tx - cx, dy = ty - cy, dl = Math.hypot(dx, dy);
      for (let k = 0; k < 11; k++) {
        const t = k / 10, px = tx - (dx / dl) * t * 84, py = ty - (dy / dl) * t * 84, w = 2.5 + Math.sin(Math.min(1, t * 1.3) * 1.7) * 6;
        for (const sd of [-1, 1]) ell(px + sd * w * 0.7 + r(-1.5, 1.5), py + r(-1.5, 1.5), 6, 5.4, 0, hsl(hue + r(-8, 8), r(38, 52), 50 + s.d * 16 + (1 - t) * 12 + r(-4, 4)));
      }
    }
    for (let i = 0; i < 60; i++) { const a = r(-1.3, 1.3), l = r(60, 125); blade(128 + r(-40, 40), 254, 128 + Math.sin(a) * l, 254 - Math.cos(a) * l, 6, hsl(r(125, 155), r(16, 28), r(28, 46))); }
  };
  tile(T.lav, () => lavender(258, 24));
  tile(T.lav2, () => lavender(270, 22));
  tile(T.lily, () => {
    for (let i = 0; i < 26; i++) { const a = r(-1, 1), l = r(80, 150); blade(128 + r(-20, 20), 254, 128 + Math.sin(a) * l, 254 - Math.cos(a) * l, 9, hsl(140, 30, r(24, 38))); }
    for (let i = 0; i < 6; i++) {
      const x = 50 + i * 31 + r(-8, 8), y = r(50, 120);
      g.strokeStyle = hsl(130, 30, 34); g.lineWidth = 5; g.beginPath(); g.moveTo(128 + (x - 128) * 0.3, 254); g.lineTo(x, y); g.stroke();
      for (let k = 0; k < 6; k++) { const a = k * 1.047 + i; ell(x + Math.cos(a) * 13, y + Math.sin(a) * 13, 15, 7, a, k % 2 ? '#f4f0ff' : '#dcd4f4'); }
      ell(x, y, 5, 5, 0, '#f0c860');
    }
  });
  tile(T.wisteria, () => {
    for (let i = 0; i < 14; i++) ell(r(30, 226), r(14, 50), 18, 9, r(0, 3), hsl(140, 28, r(26, 40)));
    for (let s = 0; s < 6; s++) {
      const x = 36 + s * 37 + r(-6, 6), len = r(120, 225);
      for (let y = 20; y < len; y += 8) { const t = y / len, w = 17 * (1 - t * 0.8); for (let k = 0; k < 3; k++) ell(x + r(-w, w), y + r(-3, 3), 7 * (1 - t * 0.4), 6, 0, hsl(268 + r(-12, 12), 50, 56 + t * 26 + r(-6, 6))); }
    }
  });
  tile(T.strand, () => {
    for (let s = 0; s < 9; s++) {
      const x = 24 + s * 26 + r(-6, 6), len = r(130, 245) * (1 - Math.abs(s - 4) * 0.08), bend = r(-16, 16), l = r(70, 95);
      for (let k = 0, y = 6; y < len; k++, y += 10) { const t = y / len, sd = k % 2 ? 1 : -1; ell(x + bend * t * t + sd * 4, y, 4.5 * (1 - t * 0.4), 12, -sd * 0.35, hsl(0, 0, l - (1 - t) * 25)); }
    }
  });
  tile(T.mound, () => {
    for (let i = 0; i < 150; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 100; ell(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 13, 7, a, hsl(0, 0, 55 + (i / 150) * 45)); }
  });
  tile(T.fern, () => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 2.2, l = r(110, 170), col = hsl(150, 30, r(26, 40));
      for (let k = 2; k < 16; k++) { const t = k / 16, x = 128 + Math.sin(a) * l * t * 0.8, y = 250 - Math.cos(a * 0.7) * l * t + t * t * 30, w = 20 * (1 - t * 0.7); for (const sd of [-1, 1]) ell(x + sd * w * 0.6, y, w * 0.7, 4, a + sd * 0.5, col); }
    }
  });
  tile(T.petals, () => {
    for (let i = 0; i < 46; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 112; ell(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 7, 4.5, R() * 3, R() < 0.7 ? hsl(268, 60, r(66, 82)) : '#f0e8ff'); }
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const SWAY = `float g = hdGust(position.xz); float w = sin(uTime*1.6 + aF.y*6.28 + position.x*.6 + position.z*.4);
  transformed.xz += uWind.xy*aF.x*(.35 + g*.8 + w*.45); transformed.y += aF.x*w*.12;`;
let mat;
function material() {
  return (mat ||= toon({
    map: atlas(), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, keepNormal: true, key: 'lav-flora', soft: 0.4, ramp: -0.15, trans: 0.35, amb: 1.3,
    vhead: 'attribute vec2 aF;', vert: SWAY,
    outc: 'outgoingLight += diffuseColor.rgb * vec3(.07, .06, .08);',
  }));
}
export class Flora {
  constructor() { this.cells = new Map(); this.R = rng(515); this.col = new THREE.Color(); }
  cell(x, z) {
    const k = Math.floor(x / 64) + ',' + Math.floor(z / 64);
    let c = this.cells.get(k);
    if (!c) this.cells.set(k, (c = { p: [], n: [], uv: [], c: [], a: [], i: [] }));
    return c;
  }
  /** Quad centred at c spanning ±U and ±V. sw: [bottom, top]. k: [bottom, top]. */
  quad(c, U3, V, n, tile, col = 0xffffff, sw = [0, 0.06], k = [0.7, 1.05], ph = this.R()) {
    const q = this.cell(c[0], c[2]), b = q.p.length / 3, l = Math.hypot(n[0], n[1], n[2]) || 1;
    this.col.set(col);
    const u0 = (tile % COLS) / COLS, v0 = 1 - (Math.floor(tile / COLS) + 1) / ROWS;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      q.p.push(c[0] + U3[0] * u + V[0] * v, c[1] + U3[1] * u + V[1] * v, c[2] + U3[2] * u + V[2] * v);
      q.n.push(n[0] / l, n[1] / l, n[2] / l);
      q.uv.push(u0 + ((u * 0.5 + 0.5) * 0.98 + 0.01) / COLS, v0 + ((v * 0.5 + 0.5) * 0.98 + 0.01) / ROWS);
      const m = v > 0 ? k[1] : k[0]; q.c.push(this.col.r * m, this.col.g * m, this.col.b * m);
      q.a.push(v > 0 ? sw[1] : sw[0], ph);
    }
    q.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  clump(x, y, z, s, tile, col = 0xffffff, n = 3) {
    const a0 = this.R() * TAU, ph = this.R(), h = s * 0.5;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI, ca = Math.cos(a), sa = Math.sin(a), lean = (this.R() - 0.5) * 0.3 * s;
      this.quad([x - sa * lean * 0.5, y + h - 0.04, z + ca * lean * 0.5], [ca * h, 0, sa * h], [-sa * lean * 0.5, h, ca * lean * 0.5], [-sa * 0.4, 1, ca * 0.4], tile, col, [0, 0.07 * s], [0.62, 1.1], ph);
    }
  }
  lavender(x, y, z, s = 1) { this.clump(x, y, z, s * (0.85 + this.R() * 0.3), this.R() < 0.6 ? T.lav : T.lav2, 0xffffff, Q < 0.6 ? 2 : 3); }
  lilies(x, y, z, s = 0.9) { this.clump(x, y, z, s, T.lily, 0xffffff, 2); }
  fern(x, y, z, s = 1) { this.clump(x, y, z, s, T.fern, 0xffffff, 2); }
  /** Row of lavender from a to b. */
  row(ground, a, b, { s = 1, gap = 0.6, ok = null, y = 0 } = {}) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / (gap / Math.sqrt(clamp(Q, 0.5, 1.2)))));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t + (this.R() - 0.5) * 0.2, z = a[1] + (b[1] - a[1]) * t + (this.R() - 0.5) * 0.2;
      if (ok && !ok(x, z)) continue;
      this.lavender(x, ground(x, z) + y, z, s);
    }
  }
  patch(ground, x, z, r, n, kind = 'lavender', s = 1, ok = null) {
    for (let i = 0, m = count(n, 0.5); i < m; i++) {
      const a = this.R() * TAU, d = Math.sqrt(this.R()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (ok && !ok(px, pz)) continue;
      this[kind](px, ground(px, pz), pz, s * (0.8 + this.R() * 0.4));
    }
  }
  petals(x, y, z, r) { const a = this.R() * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r; this.quad([x, y + 0.07, z], [c, 0, s], [-s, 0, c], [0, 1, 0], T.petals, 0xffffff, [0, 0], [1, 1]); }
  /** Hanging card from a top point. */
  hang(x, y, z, yaw, w, h, tile = T.wisteria, col = 0xffffff, sway = 0.12) {
    const tx = Math.cos(yaw) * w * 0.5, tz = -Math.sin(yaw) * w * 0.5;
    this.quad([x, y - h / 2, z], [tx, 0, tz], [0, h / 2, 0], [Math.sin(yaw) * 0.6, 0.8, Math.cos(yaw) * 0.6], tile, col, [sway * Math.min(2, h), 0], [1.1, 0.75]);
  }
  wisteria(x, y, z, yaw, w = 1.2, h = 1.4) { this.hang(x, y, z, yaw, w, h); this.hang(x, y, z, yaw + 1.4, w * 0.8, h * 0.9); }
  strand(x, y, z, yaw, w, h, col) { this.hang(x, y, z, yaw, w, h, T.strand, col, 0.1); }
  /** Leafy mass of cards. */
  mass(x, y, z, rx, ry, rz, col, n = 14, size = 1) {
    const m = count(n, 0.6), j = this.R() * 6;
    for (let i = 0; i < m; i++) {
      const dy = 1 - (1.5 * (i + 0.5)) / m, q = Math.sqrt(1 - dy * dy), a = i * 2.4 + j, d = [Math.cos(a) * q, dy, Math.sin(a) * q];
      const s = size * (0.7 + this.R() * 0.5), t = [-Math.sin(a) * s, 0, Math.cos(a) * s], up = [-d[0] * dy * s, (q + 0.2) * s, -d[2] * dy * s];
      const k = 0.7 + 0.4 * (dy * 0.5 + 0.5);
      this.quad([x + d[0] * rx * 0.8, y + d[1] * ry * 0.8, z + d[2] * rz * 0.8], t, up, [d[0], d[1] + 0.5, d[2]], T.mound, col, [0.04, 0.06], [k, k]);
    }
  }
  build() {
    const g0 = new THREE.Group(); g0.name = 'lav-flora'; g0.userData.noReflect = true;
    for (const q of this.cells.values()) {
      const g = new THREE.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
      set('position', q.p, 3); set('normal', q.n, 3); set('uv', q.uv, 2); set('color', q.c, 3); set('aF', q.a, 2);
      g.setIndex(q.i); g.computeBoundingSphere(); g.boundingSphere.radius += 1;
      const m = new THREE.Mesh(g, material()); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false;
      g0.add(m);
    }
    return g0;
  }
}
