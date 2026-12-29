import * as THREE from 'three';
import { rng, lerp, smooth, clamp } from '../../core.js';
import { SolidGeo, V, lin } from './geo.js';
import { TAU, scl } from './geo2.js';
import { box, clip, emit, stone } from './rocks.js';

// A chiseled block with half extents (rx, ry, rz), built in real proportions so bevels stay even.
function block(G, R, { x, y, z, rx, ry, rz, col, moss = 0.4, lod = 0, taper = 0.15, tilt = 0.15, sides = 6, cuts = 4, rot = 0, bevel = 0.12 }) {
  const m = Math.max(rx, ry, rz), sx = rx / m, sy = ry / m, sz = rz / m;
  let f = box(3);
  const P = (nx, ny, nz, k = 1, boxy = 0.5) => {
    const n = V(nx, ny, nz).normalize();
    const e = Math.sqrt((n.x * sx) ** 2 + (n.y * sy) ** 2 + (n.z * sz) ** 2), b = Math.abs(n.x * sx) + Math.abs(n.y * sy) + Math.abs(n.z * sz);
    f = clip(f, n, lerp(e, b, boxy) * k);
  };
  P((R() - 0.5) * tilt * 2, 1, (R() - 0.5) * tilt * 2, 0.95, 0.3);
  P(0, -1, 0, 1, 0);
  const n = lod === 2 ? 5 : sides, a0 = R() * TAU;
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU + (R() - 0.5) * 0.5; P(Math.cos(a), taper + (R() - 0.5) * 0.3, Math.sin(a), 0.9 + R() * 0.15); }
  if (lod < 2) {
    for (let i = 0; i < (lod ? 2 : cuts); i++) { const a = a0 + (i / cuts) * TAU + R(); P(Math.cos(a), 0.8 + R() * 0.8, Math.sin(a), 0.82 + R() * 0.12, 0.4); }
    if (!lod) for (let i = 0; i < 2; i++) { const a = R() * TAU; P(Math.cos(a), -0.7, Math.sin(a), 0.95, 0.4); }
  }
  const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rot), V(m, m, m));
  const b = G.count;
  emit(G, f, { bevel: bevel / m, col, M, moss, ground: 0, lod: lod ? 1 : 0 });
  for (let i = b; i < G.count; i++) {
    const py = G.p[i * 3 + 1], ny = G.n[i * 3 + 1];
    G.uv[i * 2] = 1;
    G.w[i * 4 + 1] = lerp(0.45, 1, smooth(-0.3, 2.2, py)) * lerp(0.7, 1, smooth(-0.8, 0.1, ny));
    G.w[i * 4 + 3] = clamp(G.w[i * 4 + 3] * 0.5 + ny * 0.5, 0, 1);
  }
}

// A stack of overlapping beds forming one column.
function column(G, R, { x, z, rx, rz, H, beds = 3, taper = (t) => 1 - t * 0.2, lean = [0, 0], col, moss = 0.4, lod = 0, slope = 0.15, top = 0.3, spin = TAU }) {
  const nb = lod === 2 ? Math.min(2, beds) : beds, rot = (R() - 0.5) * spin;
  let y = -1.0;
  const hs = Array.from({ length: nb }, (_, i) => (i ? 0.75 + R() * 0.6 : 1.3)), sum = hs.reduce((a, b) => a + b);
  for (let i = 0; i < nb; i++) {
    const t = nb > 1 ? i / (nb - 1) : 0, h = (hs[i] / sum) * (H + 1), k = taper(t) * (0.95 + R() * 0.1), last = i === nb - 1;
    block(G, R, { x: x + lean[0] * t + (R() - 0.5) * rx * 0.15, y: y + h / 2, z: z + lean[1] * t + (R() - 0.5) * rz * 0.15, rx: rx * k, ry: h / 2 + (last ? 0.15 : 0.35), rz: rz * k,
      col: scl(col, 0.93 + R() * 0.14), moss, lod, taper: last ? top : slope, tilt: last ? 0.3 : 0.15, rot: rot + (R() - 0.5) * Math.min(0.5, spin), cuts: last ? 5 : 3, bevel: 0.1 + 0.03 * rx });
    y += h;
  }
}

function rubble(G, R, x, z, s, col, lod) {
  const M = new THREE.Matrix4().compose(V(x, s * 0.3, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), R() * 6), V(s, s, s));
  emit(G, stone(R, { sx: 1.15, sy: 0.9, sz: 1, cuts: lod ? 2 : 4 }), { bevel: 0.075, col, M, moss: 0.4, ground: 0, lod });
}

const STONE = [0xb4a48c, 0xa89e90, 0xb8a68a];

// ---------- spire ----------
export const N_SPIRE = 3;
export function makeSpire(idx, lod) {
  const R = rng(7000 + idx * 17), G = new SolidGeo(), col = lin(STONE[idx]), a = R() * TAU;
  const tp = [(t) => 1 - 0.5 * t, (t) => 1 - 0.3 * t, (t) => 1 - 0.42 * t][idx];
  const lean = idx === 2 ? [0.9, 0.3] : [0.3, -0.2];
  column(G, R, { x: 0, z: 0, rx: 1.9, rz: 1.75, H: 7.9, beds: 4, taper: tp, lean, col, moss: 0.36, lod, slope: 0.2, top: idx === 1 ? 0.3 : 0.5 });
  const S = rng(7100 + idx);
  column(G, S, { x: Math.cos(a) * 1.5, z: Math.sin(a) * 1.5, rx: 1.2, rz: 1.1, H: idx === 1 ? 5.4 : 4.0, beds: 2, taper: (t) => 1 - 0.3 * t, col, moss: 0.38, lod, slope: 0.2, top: 0.4 });
  column(G, S, { x: Math.cos(a + 2.2) * 1.6, z: Math.sin(a + 2.2) * 1.6, rx: 1.0, rz: 0.95, H: 2.2, beds: 1, col, moss: 0.4, lod });
  if (lod < 2) for (let i = 0; i < 3; i++) { const b = a + 3.6 + i * 0.9; rubble(G, S, Math.cos(b) * 2.2, Math.sin(b) * 2.2, 0.45 + S() * 0.4, col, lod); }
  return { wood: G.build() };
}

// ---------- cliff ----------
// Width along X. Both long faces are finished so any rotation works.
export const N_CLIFF = 3;
export function makeCliff(idx, lod) {
  const R = rng(7400 + idx * 19), G = new SolidGeo(), col = lin(STONE[(idx + 1) % 3]);
  // [x, z, rx, rz, H]
  const L = [
    [[-0.8, -0.3, 2.1, 1.8, 6.0], [1.3, -0.1, 1.9, 1.7, 5.2], [-2.6, 0.3, 1.6, 1.6, 4.0], [2.8, 0.4, 1.4, 1.5, 3.3], [0.3, 1.3, 1.7, 1.1, 2.4], [-0.2, -1.5, 1.9, 1.1, 3.0]],
    [[-1.6, 0, 2.2, 1.9, 6.0], [0.8, -0.2, 2.1, 1.8, 5.5], [2.7, 0.2, 1.5, 1.6, 4.2], [-3.0, 0.6, 1.2, 1.3, 3.0], [1.2, 1.4, 1.6, 1.1, 2.0], [-1.5, -1.5, 1.7, 1.1, 2.8]],
    [[1.2, -0.2, 2.1, 1.9, 6.0], [-1.0, 0.1, 2.0, 1.7, 4.8], [-2.8, 0.2, 1.4, 1.5, 3.2], [2.9, 0.3, 1.3, 1.5, 4.3], [-1.2, 1.4, 1.5, 1.1, 1.8], [1.0, -1.6, 1.8, 1.1, 3.4]],
  ][idx];
  L.forEach(([x, z, rx, rz, H], i) => {
    if (lod === 2 && i > 3) return;
    column(G, rng(7500 + idx * 31 + i * 7), { x, z, rx, rz, H: H - 0.1, beds: H > 4 ? 3 : H > 2.5 ? 2 : 1, col, moss: 0.44, lod, slope: 0.12, top: 0.2, spin: 0.4 });
  });
  if (lod < 2) for (let i = 0; i < (lod ? 3 : 6); i++) rubble(G, R, -3.4 + i * 1.35 + R() * 0.5, (i % 2 ? 1 : -1) * (2.4 + R() * 0.3), 0.45 + R() * 0.45, col, lod);
  return { wood: G.build() };
}

// ---------- pebbles ----------
function pebble(G, c, rx, ry, rz, rot, col, lod, R) {
  const sides = lod ? 5 : 7, cs = Math.cos(rot), sn = Math.sin(rot), b = G.count;
  const rings = lod ? [[1, -0.3], [0.7, 0.75]] : [[1, -0.3], [0.95, 0.35], [0.6, 0.85]];
  const jit = Array.from({ length: sides }, () => 0.85 + R() * 0.3);
  for (const [k, h] of rings) for (let j = 0; j < sides; j++) {
    const a = (j / sides) * TAU, x = Math.cos(a) * k * jit[j], z = Math.sin(a) * k * jit[j];
    const X = x * rx, Z = z * rz;
    const n = V(x / rx * 0.1, (h + 0.2) / ry * 0.1 + 0.3, z / rz * 0.1).normalize();
    G.v(V(c.x + X * cs - Z * sn, c.y + h * ry, c.z + X * sn + Z * cs), V(n.x * cs - n.z * sn, n.y, n.x * sn + n.z * cs), 0, 0, col, [0, h < 0 ? 0.6 : 1, 0, 0]);
  }
  const top = G.v(V(c.x, c.y + ry, c.z), V(0, 1, 0), 0, 0, col, [0, 1, 0, 0]);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
    const p = b + i * sides + j, q = b + i * sides + ((j + 1) % sides);
    G.i.push(p, p + sides, q + sides, p, q + sides, q);
  }
  const l = b + (rings.length - 1) * sides;
  for (let j = 0; j < sides; j++) G.i.push(l + j, top, l + ((j + 1) % sides));
}
export const N_PEBBLES = 2;
export function makePebbles(idx, lod) {
  const R = rng(7800 + idx * 5), G = new SolidGeo();
  const pal = (idx ? [0xb0a898, 0x9c968c, 0xc0b098, 0xa89a88] : [0xa8a296, 0xb8ac98, 0x98948e, 0xc4b8a4]).map(lin);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.5, d = 0.72 * Math.sqrt((i + 0.2) / n), s = lerp(0.17, 0.07, i / n) * (0.75 + R() * 0.5);
    const c = V(Math.cos(a) * d, 0, Math.sin(a) * d * 0.85), col = pal[(R() * 4) | 0], rot = R() * 6, e = 0.7 + R() * 0.3;
    if (lod && i > 7) continue;
    pebble(G, c, s, s * 0.6, s * e, rot, col, lod, R);
  }
  return { wood: G.build() };
}
