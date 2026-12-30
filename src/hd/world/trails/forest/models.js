import { rng, lerp, smooth } from '../../../../core.js';
import { Solid, Leaves, ST, tube, frame, V, UP, TAU, dirA, lin, mixc, mulc, TILE } from '../../regions/forest/geo.js';
import { PAL } from '../../regions/forest/mats.js';
import { trunk, clump, hang } from '../../regions/forest/grove.js';
import { BARK, shelf, frond } from '../../regions/forest/floor.js';

// Instanced models for the forest's side trails, drawn with the forest's own materials.

/** A slimmer old-growth tree with short buttresses, so it can stand close to a narrow lane. */
function slim(seed, lod, pal, alt) {
  const R = rng(seed), LR = rng(seed * 5 + lod), S = new Solid(), L = new Leaves();
  const col = BARK[seed % 4], H = 15 + R() * 3, r0 = 0.62 + R() * 0.16, fork = 6.4 + R() * 1.6;
  S.set(col, ST.bark, 0.45);
  const T = trunk(S, R, { H, r0, top: H - 4, flare: 0.55, ribs: 5, twist: (R() < 0.5 ? -1 : 1) * (0.8 + R()), lean: 0.4 + R() * 0.5, lod, moss: 0.45, detail: 4, segs: 14, y0: -1.5 });
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.95, 0.65, smooth(fork, fork + 5, y)); st.moss = 0.6; st.sway = 0.06 * smooth(7, 16, y); };
  const a0 = R() * TAU;
  for (let i = 0; i < 4; i++) {
    const a = a0 + (i / 4) * TAU + (R() - 0.5) * 0.6, sp = 3.2 + R() * 1.4, y0 = fork + R() * 2, y1 = y0 + 2.2 + R() * 1.6, s = 2.2 + R() * 0.6;
    const st = T.axis(y0), d = dirA(a);
    const mid = st.clone().addScaledVector(dirA(a + 0.2), sp * 0.5).setY(y0 + 1.3), end = st.clone().addScaledVector(d, sp).setY(y1);
    tube(S, [st.clone().setY(y0 - 0.8), mid, end], (t) => r0 * lerp(0.55, 0.12, t), { seg: lod ? 2 : 6, sides: lod ? 4 : 7, attr, seed: R() });
    L.use(i % 2 ? alt : pal);
    clump(L, LR, end.clone().setY(y1 + 0.7), s, s * 0.62, { lod, out: d.clone().setY(0.3), sw: 0.18, density: 0.85 });
    if (!lod && i % 2) hang(L, LR, mid, 1.4, 1.6 + LR() * 1.2, i === 1 ? 'moss' : 'vine');
  }
  L.use(pal);
  clump(L, LR, T.axis(H - 3.4), 3.2, 2.1, { lod, sw: 0.2, bias: 0.06, density: 0.85 });
  if (!lod) {
    const fa = R() * TAU;
    for (let i = 0; i < 4; i++) { const y = 1.3 + i * 0.34 + R() * 0.12, a = fa + ((i % 3) - 1) * 0.4; shelf(S, T.surf(y, a, 0.93), dirA(a), 0.32 - i * 0.04, seed % 2 ? 0xe09a48 : 0xc88a58); }
    const va = R() * TAU; L.use(PAL.ivy);
    for (let k = 0; k < 16; k++) {
      const y = 0.5 + (k / 16) * (fork - 0.5), a = va + y * 0.3 + (R() - 0.5) * 1.2, p = T.surf(y, a, 1.06);
      L.card(p.x, y, p.z, Math.cos(a), 0.35, Math.sin(a), (1.0 - y * 0.06) * (0.8 + R() * 0.4), R() * 6, TILE.ivy, R(), 0.02, 0.85, 0.05);
    }
  }
  return { S, L };
}

/** Tall dense thicket that walls in the lanes. */
function thicket(seed, lod, pal, alt, bloom) {
  const R = rng(seed), L = new Leaves();
  const lobes = [[0, 1.15, 0, 1.7, 1.35], [1.3, 0.8, 0.3, 1.25, 1.0], [-1.3, 0.85, -0.2, 1.3, 1.05], [0.2, 0.7, 1.0, 1.1, 0.85]];
  lobes.forEach(([x, y, z, rx, ry], i) => {
    L.use(i % 2 ? alt : pal);
    clump(L, R, V(x + (R() - 0.5) * 0.3, y, z), rx, ry, { lod, size: 1.15, density: 0.9, sw: 0.05, under: -0.55, up: 0.25, ao: 0.95, out: V(x * 0.5, 0.8, z * 0.5).normalize() });
  });
  if (bloom && !lod) {
    L.use(0, bloom);
    for (let i = 0; i < 12; i++) { const a = R() * TAU, k = 0.9 + R() * 0.5; L.card(Math.cos(a) * 1.9 * k * 0.8, 1.1 + R() * 1.3, Math.sin(a) * 1.4 * k, Math.cos(a), 0.6, Math.sin(a), 0.5, R() * 6, TILE.bloom, R(), 0.05, 1, 0.25); }
  }
  return { L };
}

/** Fallen petals lying flat on the ground. */
function petals(seed, cols) {
  const R = rng(seed), L = new Leaves();
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * 1.1, x = Math.cos(a) * d, z = Math.sin(a) * d, q = R() * TAU, l = 0.07 + R() * 0.06, w = l * 0.6, y = 0.04 + R() * 0.03;
    const dx = Math.cos(q), dz = Math.sin(q);
    L.use(0, cols[i % cols.length]);
    const b = L.sv(x - dx * l, y, z - dz * l, 0, 1, 0, 0.5, 0, 1, 0.2);
    L.sv(x - dz * w, y + 0.01, z + dx * w, 0, 1, 0, 0.5, 0, 1, 0.3); L.sv(x + dx * l, y + 0.02, z + dz * l, 0, 1, 0, 0.5, 0, 1, 0.4); L.sv(x + dz * w, y + 0.01, z - dx * w, 0, 1, 0, 0.5, 0, 1, 0.3);
    L.quad(b, b + 1, b + 2, b + 3);
  }
  return { L };
}

/** One open blossom of cupped petals around c, facing along dir. */
export function blossom(S, c, dir, r, col, heart = 0xffe8a0, o = {}) {
  const { n = 6, glow = 0.5, cup = 0.45, seg = 3, spin = 0, layers = 2, two = false } = o;
  const b0 = S.n, inner = lin(mixc(col, 0xffffff, 0.55)), outer = lin(col);
  S.set(col, ST.smooth, 0, glow, o.sway || 0);
  for (let l = 0; l < layers; l++) {
    const k = [1, 0.7, 0.46][l], lift = cup + l * 0.4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + l * (Math.PI / n) + spin, ca = Math.cos(a), sa = Math.sin(a);
      let prev = -1;
      for (let j = 0; j <= seg; j++) {
        const t = j / seg, d = r * k * (0.12 + 0.88 * t) * Math.cos(lift * 0.6), y = r * k * (Math.sin(lift) * t * 0.9 + 0.12 * t * t) + l * r * 0.06;
        const w = r * k * (2.6 / n) * Math.sin(Math.PI * Math.min(0.97, 0.12 + t * 0.88)) ** 0.8;
        const cc = mixc(inner, outer, smooth(0.1, 0.9, t)), f = [ST.smooth, 0, glow * (1.3 - t * 0.7), o.sway || 0];
        const nx = -ca * 0.5, nz = -sa * 0.5;
        const id = S.v(ca * d - sa * w, y + w * 0.25, sa * d + ca * w, nx - sa * 0.3, 1, nz + ca * 0.3, 0, t, 1, cc, f);
        S.v(ca * d, y, sa * d, nx, 1, nz, 0.5, t, 0.9, cc, f);
        S.v(ca * d + sa * w, y + w * 0.25, sa * d - ca * w, nx + sa * 0.3, 1, nz - ca * 0.3, 1, t, 1, cc, f);
        if (prev >= 0) { S.quad(prev, id, id + 1, prev + 1); S.quad(prev + 1, id + 1, id + 2, prev + 2); }
        if (two && prev >= 0) { S.quad(prev, prev + 1, id + 1, id); S.quad(prev + 1, prev + 2, id + 2, id + 1); }
        prev = id;
      }
    }
  }
  S.set(heart, ST.smooth, 0, glow * 2.4, o.sway || 0);
  S.lathe([[r * 0.2, 0], [r * 0.22, r * 0.12], [r * 0.13, r * 0.24], [0.002, r * 0.28]], seg > 3 ? 10 : 6);
  S.xform(b0, frame(c, dir, 1));
}

/** Cluster of luminous moonblooms on tall stems. */
function moonbloom(seed, lod, col) {
  const R = rng(seed), S = new Solid(), L = new Leaves();
  const n = lod ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R(), d = i ? 0.25 + R() * 0.3 : 0, h = (i ? 0.5 : 0.85) + R() * 0.35, r = 0.17 + R() * 0.08;
    const base = V(Math.cos(a) * d * 0.5, -0.05, Math.sin(a) * d * 0.5), top = V(Math.cos(a) * (d + 0.15), h, Math.sin(a) * (d + 0.15));
    S.set(0x4a8a50, ST.smooth);
    tube(S, [base, base.clone().lerp(top, 0.5).setY(h * 0.6), top], 0.022, { seg: lod ? 1 : 3, sides: 3 });
    blossom(S, top, V(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6), r, col, 0xfff0b0, { glow: 0.55, seg: lod ? 2 : 3, layers: lod ? 1 : 2, n: lod ? 5 : 6, spin: R() * 3 });
  }
  L.use(PAL.under);
  for (let i = 0; i < (lod ? 4 : 8); i++) frond(L, R, 0, -0.03, 0, i * 2.4, 0.5 + R() * 0.25, 1.2, 1.7, lod ? 2 : 3, TILE.petal, 0.24);
  return { S, L };
}

/** A low, wide-spreading tree in full flower. */
function bloomTree(seed, lod, pal, alt) {
  const R = rng(seed), LR = rng(seed + lod), S = new Solid(), L = new Leaves();
  S.set(0x7a5c58, ST.bark, 0.25);
  const H = 7, r0 = 0.42;
  const T = trunk(S, R, { H, r0, top: 3.4, taper: 0.8, flare: 0.5, ribs: 5, twist: 1.4, lean: 0.5, lod, moss: 0.3, detail: 4, segs: 10, y0: -1 });
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.95, 0.75, t); st.moss = 0.3; };
  const a0 = R() * TAU;
  for (let i = 0; i < 5; i++) {
    const a = a0 + (i / 5) * TAU + (R() - 0.5) * 0.5, sp = 2.6 + R() * 1.2, y1 = 4.8 + R() * 1.4, d = dirA(a), st = T.axis(3.0);
    const mid = st.clone().addScaledVector(d, sp * 0.45).setY(4.2), end = st.clone().addScaledVector(d, sp).setY(y1);
    tube(S, [st.clone().setY(2.6), mid, end], (t) => lerp(0.26, 0.06, t), { seg: lod ? 2 : 6, sides: lod ? 4 : 6, attr });
    L.use(i % 2 ? alt : pal);
    clump(L, LR, end.clone().setY(y1 + 0.4), 2.0, 1.25, { lod, size: 1.5, out: d.clone().setY(0.4), sw: 0.12, bias: 0.1 });
    if (!lod) hang(L, LR, mid.clone().lerp(end, 0.6), 1.3, 1.2 + LR() * 0.8, pal === PAL.bloom ? 0xffa8d0 : 0xd0c0ff, 0.1);
  }
  L.use(pal);
  clump(L, LR, T.axis(3).setY(6.6), 2.4, 1.4, { lod, size: 1.5, sw: 0.12, bias: 0.14 });
  return { S, L };
}

/** A silk cocoon of length len hanging with its top at p. */
export function cocoon(S, p, len, col, glow = 0, seg = 14, rows = 14) {
  const r = len * 0.27, prof = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, band = Math.sin(t * 34), w = r * Math.sin(Math.PI * t ** 1.15) ** 0.75 * (1 + 0.035 * band);
    prof.push([Math.max(w, 0.01), -len + t * len, 0.7 + t * 0.28 + band * 0.04, mixc(mulc(col, 0.75), mixc(col, 0xffffff, 0.25), t * 0.8 + band * 0.06), glow * (0.4 + 0.9 * Math.sin(Math.PI * t))]);
  }
  S.set(col, ST.silk, 0, glow);
  const b = S.lathe(prof, seg, { wob: (a) => [1 + 0.1 * Math.cos(a * 3), 0] });
  // loose strands wound around the largest cocoons
  if (rows > 20) for (let k = 0; k < 4; k++) {
    S.set(mixc(col, 0xffffff, 0.35), ST.smooth, 0, glow * 0.3);
    const pts = [], dir = k % 2 ? 1 : -1;
    for (let i = 0; i <= 40; i++) {
      const t = 0.1 + (0.82 * i) / 40, a = k * 1.7 + dir * t * 11, w = r * Math.sin(Math.PI * t ** 1.15) ** 0.75 * (1 + 0.1 * Math.cos(a * 3)) * 1.04;
      pts.push(V(Math.cos(a) * w, -len + t * len, Math.sin(a) * w));
    }
    tube(S, pts, len * 0.005, { seg: 48, sides: 4 });
  }
  for (let i = b; i < S.n; i++) { const q = -S.position[i * 3 + 1] / len; S.position[i * 3] += len * 0.14 * q * q; }
  S.xform(b, frame(p, UP, 1, p.x * 1.7 + p.z));
}

export function defineMaze(I) {
  const two = (f) => [f(0), f(1)];
  [[PAL.deep, PAL.mid], [PAL.mid, PAL.deep], [PAL.warm, PAL.mid]].forEach(([p, q], i) => I.define('slim' + i, { lods: two((l) => slim(31 + i, l, p, q)), dist: [38, 200], r: 7, h: 16, cast: true }));
  I.define('thicket0', { lods: two((l) => thicket(61, l, PAL.deep, PAL.mid)), dist: [30, 110], r: 2.6, h: 2.6 });
  I.define('thicket1', { lods: two((l) => thicket(62, l, PAL.mid, PAL.under)), dist: [30, 110], r: 2.6, h: 2.6 });
  I.define('thicket-p', { lods: two((l) => thicket(63, l, PAL.mid, PAL.under, 0xff90c0)), dist: [30, 110], r: 2.6, h: 2.6 });
  I.define('petals', { lods: [petals(64, [0xff8ab8, 0xffb0d0, 0xffd0e4])], dist: [40], r: 1.4, h: 0.1, small: true });
  I.define('moonbloom', { lods: two((l) => moonbloom(65, l, 0xff8cc8)), dist: [24, 60], r: 1, h: 1.2, small: true });
  I.define('moonbloom-b', { lods: two((l) => moonbloom(66, l, 0x9ab8ff)), dist: [24, 60], r: 1, h: 1.2, small: true });
  I.define('bloomtree', { lods: two((l) => bloomTree(67, l, PAL.bloom, PAL.pale)), dist: [40, 160], r: 6, h: 8, cast: true });
  I.define('bloomtree-b', { lods: two((l) => bloomTree(68, l, PAL.pale, PAL.bloom)), dist: [40, 160], r: 6, h: 8, cast: true });
}
