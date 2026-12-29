import { rng, lerp, smooth, clamp } from '../../../../core.js';
import { Solid, Leaves, tube, V, TAU, dirA, lin, mixc, TILE } from './geo.js';
import { shelf } from './grove.js';

// Templates for the forest floor: mushrooms, fallen logs, stumps and broad-leaved plants.

const STEM = 0xf2e6cc;
const CAPS = {
  red: { cap: 0xe0503a, rim: 0xf58a50, spot: 0xfff4e0 },
  amber: { cap: 0xe89a3a, rim: 0xf6c860, spot: 0xfff0c8 },
  glow: { cap: 0x48d8e0, rim: 0xa0fff0, glow: 1.25 },
  violet: { cap: 0xa888ff, rim: 0xe0c8ff, glow: 1.2 },
};

export function mushroom(S, R, x, y, z, h, r, kind) {
  const K = CAPS[kind], g = K.glow || 0, tx = (R() - 0.5) * 0.35, tz = (R() - 0.5) * 0.35, seg = r > 0.5 ? 16 : 9;
  S.set(g ? mixc(STEM, K.cap, 0.5) : STEM, 0, 0, g * 0.45);
  const sr = r * 0.24;
  S.lathe(x, y - 0.05, z, [[sr * 1.4, 0, 0.7], [sr, h * 0.35, 0.9], [sr * 0.85, h + 0.05, 0.8]], r > 0.5 ? 10 : 6, { tx, tz });
  const cx = x + tx * h, cz = z + tz * h, ch = r * (g ? 0.85 : 0.62);
  S.set(K.cap, 0, 0, g);
  const under = g ? K.rim : 0xe8d4b0;
  S.lathe(cx, y + h - ch * 0.15, cz, [
    [sr * 0.8, ch * 0.1, 0.75, under, g * 1.3], [r * 0.95, -ch * 0.05, 0.9, under, g * 1.3], [r * 1.03, ch * 0.08, 1, K.rim],
    [r * 0.92, ch * 0.42, 1, mixc(K.rim, K.cap, 0.6)], [r * 0.62, ch * 0.8, 1, K.cap], [r * 0.28, ch * 0.98, 1, K.cap], [0, ch * 1.02, 1, K.cap],
  ], seg, { wob: 0.05, ph: R() * 6 });
  if (K.spot && r > 0.12) {
    S.set(K.spot);
    const n = r > 0.5 ? 11 : 5;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R(), t = 0.15 + (i / n) * 0.7, rr = r * t, yy = ch * (1.02 - 0.95 * t * t * 0.85) - ch * 0.15 + 0.005;
      const s = r * (0.1 + R() * 0.07);
      S.lathe(cx + Math.cos(a) * rr, y + h + yy - s * 0.35, cz + Math.sin(a) * rr, [[s, 0], [s * 0.8, s * 0.35], [0, s * 0.5]], 6);
    }
  }
}

function cluster(seed, kind) {
  const R = rng(seed), S = new Solid(), g = CAPS[kind].glow;
  const n = g ? 6 : 4;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = i ? 0.25 + R() * 0.3 : 0, k = i ? 0.45 + R() * 0.4 : 1;
    mushroom(S, R, Math.cos(a) * d, 0, Math.sin(a) * d, (g ? 0.55 : 0.5) * k, (g ? 0.2 : 0.3) * k, kind);
  }
  return S;
}

function toadstool(seed, kind) {
  const R = rng(seed), S = new Solid();
  mushroom(S, R, 0, 0, 0, 1.5, 0.95, kind);
  mushroom(S, R, 0.9, 0, 0.4, 0.8, 0.5, kind);
  mushroom(S, R, -0.6, 0, 0.7, 0.5, 0.32, kind);
  return S;
}

function cap(S, c, n, r, seg = 12) {
  // end grain disc
  const u = (Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(n).normalize(), v = n.clone().cross(u);
  const rings = [[0, 0xc89868], [0.45, 0xd8ac7c], [0.5, 0xb88858], [0.85, 0xdcb080], [0.9, 0x8a6a50], [1, 0x7a5c48]];
  let prev = null;
  for (const [k, col] of rings) {
    const row = [];
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * TAU, p = c.clone().addScaledVector(u, Math.cos(a) * r * k).addScaledVector(v, Math.sin(a) * r * k); row.push(S.v(p.x, p.y, p.z, n.x, n.y, n.z, 0, 0, 1, lin(col), [0, 0, 0, 0])); }
    if (prev) for (let i = 0; i < seg; i++) { S.tri(prev[i], row[i], row[i + 1]); S.tri(prev[i], row[i + 1], prev[i + 1]); }
    prev = row;
  }
}

const BARK = 0x94765e;
/** Fallen log along local X, about 6 m long. */
function log(seed) {
  const R = rng(seed), S = new Solid(), r = 0.55, L = 3;
  S.set(BARK, 1, 0.7);
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.65, 1, smooth(0, 0.6, y)); st.moss = 0.75; };
  const pts = [V(-L, r * 0.75, 0), V(-1, r * 0.85, 0.12), V(1, r * 0.8, -0.08), V(L, r * 0.65, 0.05)];
  const cv = tube(S, pts, (t) => r * lerp(1.1, 0.8, t), { seg: 12, sides: 14, attr, shape: (t, a) => 1 + 0.05 * Math.sin(a * 6 + t * 5), seed: R() });
  cap(S, pts[0], cv.getTangentAt(0).negate(), r * 1.08, 14); cap(S, pts[3], cv.getTangentAt(1), r * 0.8, 14);
  tube(S, [V(0.6, r, 0), V(1.1, r * 2.2, 0.5), V(1.5, r * 3, 0.9)], (t) => lerp(0.2, 0.07, t), { seg: 4, sides: 6, attr });
  for (let i = 0; i < 6; i++) { const p = cv.getPointAt(0.15 + R() * 0.7), s = i % 2 ? 1 : -1; shelf(S, p.x, p.y + (R() - 0.3) * 0.3, p.z + s * r * 0.85, 0.16 + R() * 0.1, 0xf0b060); }
  for (let i = 0; i < 4; i++) { const p = cv.getPointAt(0.2 + i * 0.18); mushroom(S, R, p.x, p.y + r * 0.85, p.z + (R() - 0.5) * 0.3, 0.25 + R() * 0.2, 0.14 + R() * 0.08, seed % 2 ? 'glow' : 'amber'); }
  return S;
}

function stump(seed) {
  const R = rng(seed), S = new Solid(), r = 0.7, h = 0.9 + R() * 0.4;
  S.set(BARK, 1, 0.6);
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.7, 1, smooth(-0.2, 0.6, y)); st.moss = 0.6; };
  tube(S, [V(0, -0.8, 0), V(0, 0.2, 0), V(0, h, 0)], (t) => r * (1 + 0.4 * smooth(0.6, 0.2, t)), { seg: 5, sides: 16, attr, shape: (t, a) => 1 + 0.12 * Math.sin(a * 5) * (1 - t) });
  cap(S, V(0, h, 0), V(0, 1, 0), r, 16);
  for (let i = 0; i < 5; i++) { const a = i * 1.256 + R() * 0.4; tube(S, [dirA(a).multiplyScalar(0.4).setY(0.5), dirA(a).multiplyScalar(1.1).setY(0.1), dirA(a + 0.2).multiplyScalar(1.8).setY(-0.5)], (t) => lerp(0.3, 0.08, t), { seg: 4, sides: 6, attr }); }
  for (let i = 0; i < 3; i++) mushroom(S, R, Math.cos(i * 2) * 0.95, 0, Math.sin(i * 2) * 0.95, 0.3 + R() * 0.25, 0.18 + R() * 0.1, 'red');
  return S;
}

/** Broad heart-shaped leaves on arching stems. */
function broadleaf(seed) {
  const R = rng(seed), L = new Leaves(); L.pal = 4;
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.3, dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx;
    const h = 0.5 + R() * 0.6, reach = 0.35 + R() * 0.3, len = 0.6 + R() * 0.3, ph = R();
    // stem
    let p0 = -1;
    for (let k = 0; k <= 3; k++) {
      const t = k / 3, x = dx * reach * t * t, y = h * t, z = dz * reach * t * t;
      const id = L.sv(x - sx * 0.025, y, z - sz * 0.025, dx, 0.5, dz, ph, t * 0.06, 0.5 + t * 0.3, -0.1); L.sv(x + sx * 0.025, y, z + sz * 0.025, dx, 0.5, dz, ph, t * 0.06, 0.5 + t * 0.3, -0.1);
      if (p0 >= 0) L.quad(p0, p0 + 1, id + 1, id); p0 = id;
    }
    const bx = dx * reach, bz = dz * reach; let prev = -1;
    for (let k = 0; k <= 5; k++) {
      const t = k / 5, w = len * 0.42 * Math.sin(Math.PI * clamp(0.12 + t * 0.88, 0, 1)) ** 0.8 * (1.15 - t * 0.4);
      const f = len * (t - 0.15), y = h + len * (0.25 * t - 0.6 * t * t), x = bx + dx * f, z = bz + dz * f, sw = 0.06 + t * 0.06;
      const id = L.sv(x - sx * w, y - w * 0.25, z - sz * w, dx * 0.4 - sx * 0.4, 1, dz * 0.4 - sz * 0.4, ph, sw, 1, 0.12);
      L.sv(x, y, z, dx * 0.4, 1, dz * 0.4, ph, sw, 0.85, -0.02);
      L.sv(x + sx * w, y - w * 0.25, z + sz * w, dx * 0.4 + sx * 0.4, 1, dz * 0.4 + sz * 0.4, ph, sw, 1, 0.12);
      if (prev >= 0) { L.quad(prev, prev + 1, id + 1, id); L.quad(prev + 1, prev + 2, id + 2, id + 1); }
      prev = id;
    }
  }
  return L;
}

/** A drift of several ferns in one piece, for carpeting the floor cheaply. */
function fernBed(seed) {
  const R = rng(seed), L = new Leaves();
  for (let j = 0; j < 4; j++) {
    L.pal = j % 2 ? 4 : 2;
    const ox = Math.cos(j * 2.1) * (j ? 1.1 : 0), oz = Math.sin(j * 2.1) * (j ? 1.1 : 0);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + R() * 0.5, dx = Math.cos(a), dz = Math.sin(a), len = 1 + R() * 0.5, w = len * 0.3, rows = [];
      let x = ox, y = -0.15, z = oz;
      for (let k = 0; k <= 3; k++) {
        const t = k / 3, el = 1.25 - t * 1.6;
        rows.push([x, y, z, -dz * w, 0, dx * w, dx * 0.5, 1, dz * 0.5, t, t * 0.1, 0.45 + t * 0.55, t * 0.15 - 0.08]);
        x += (dx * Math.cos(el) * len) / 3; z += (dz * Math.cos(el) * len) / 3; y += (Math.sin(el) * len) / 3;
      }
      L.strip(rows, TILE.fern, R());
    }
  }
  return L;
}

let T;
export function floorTemplates() {
  return (T ||= {
    red: cluster(1, 'red'), amber: cluster(2, 'amber'), glow: cluster(3, 'glow'), violet: cluster(4, 'violet'),
    bigRed: toadstool(5, 'red'), bigGlow: toadstool(6, 'glow'), bigViolet: toadstool(7, 'violet'),
    log: [log(8), log(9)], stump: stump(10), broad: [broadleaf(11), broadleaf(12)], bed: [fernBed(13), fernBed(14)],
    colors: { glow: lin(CAPS.glow.cap), violet: lin(CAPS.violet.cap) },
  });
}
