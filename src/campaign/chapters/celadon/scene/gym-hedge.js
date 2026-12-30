import * as THREE from 'three';
import { contours } from '../../../../hd/arenas/water/deck.js';
import { noise, smooth } from '../../../../core.js';
import { Q, cnt, C, S, BLOOMS, TILE, TAU, iron, gold, rose, blossom, scroll, shrub, mix } from './gym-kit.js';
import { HX, HEDGE_H, NODES, PASSAGES, CELLS, AT, hedgeD, pathD, nearFind, nearKeep } from './gym-plan.js';

// Clipped hedges swept around the merged outline, topiary on the junctions, rose arches and borders.

const ROUND = 0.32; // convex corner radius

/** Evenly spaced points with outward normals along a closed loop. */
function resample(loop, f, step) {
  const n = loop.length, out = [];
  let acc = 0, total = 0;
  for (let i = 0; i < n; i++) { const a = loop[i], b = loop[(i + 1) % n]; total += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const m = Math.max(8, Math.round(total / step)), st = total / m;
  let next = 0;
  for (let i = 0; i < n && out.length < m; i++) {
    const a = loop[i], b = loop[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (next <= acc + l && out.length < m) {
      const t = l ? (next - acc) / l : 0, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, e = 0.06;
      const gx = f(x + e, z) - f(x - e, z), gz = f(x, z + e) - f(x, z - e), g = Math.hypot(gx, gz) || 1;
      out.push({ x, z, nx: gx / g, nz: gz / g, s: next }); next += st;
    }
    acc += l;
  }
  return out;
}

const topAt = (x, z) => HEDGE_H + (noise(x * 0.35 + 7, z * 0.35 + 3) - 0.5) * 0.16;
const area = (l) => l.reduce((s, [x, z], i) => { const [a, b] = l[(i + 1) % l.length]; return s + x * b - a * z; }, 0) / 2;
const inside = (l, x, z) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [xi, zi] = l[i], [xj, zj] = l[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };

function hedges(G) {
  const { K, L } = G;
  const f = (x, z) => hedgeD(x, z) + ROUND;
  const loops = contours(f, -HX - 0.6, -9.5, HX + 0.6, 17.5, 0.1);
  // profile of the core: [out from the inner contour, height (negative: below the top), normal out, normal up, shade]
  const o = ROUND - 0.2;
  const prof = [[o - 0.05, 0, 1, 0, 0.5], [o, 0.5, 1, 0.05, 0.75], [o - 0.02, -0.4, 1, 0.2, 0.9], [o - 0.08, -0.22, 0.7, 0.7, 1], [0, -0.16, 0, 1, 1]];
  const all = loops.map((loop) => resample(loop, f, Q < 0.6 ? 0.7 : 0.5));
  K.mat(0x2c6a3c, 'leaf', S.hedge);
  const m = prof.length;
  for (const pts of all) {
    const base = K.n;
    for (let i = 0; i <= pts.length; i++) {
      const p = pts[i % pts.length], top = topAt(p.x, p.z);
      for (const [d, v, no, nu, k] of prof) K.v(p.x + p.nx * d, v < 0 ? top + v : v, p.z + p.nz * d, p.nx * no, nu, p.nz * no, p.s, v, k);
      if (i) for (let j = 0; j < m - 1; j++) { const a = base + (i - 1) * m + j; K.quad(a, a + 1, a + m + 1, a + m); }
    }
  }
  // caps, leaving out any cell the hedges enclose
  const areas = loops.map(area), outer = Math.sign(areas.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0));
  loops.forEach((loop, i) => {
    if (Math.sign(areas[i]) !== outer) return;
    const holes = all.filter((_, j) => Math.sign(areas[j]) !== outer && inside(loop, ...loops[j][0]));
    const v2 = (pts) => pts.map((p) => new THREE.Vector2(p.x, p.z)), cb = K.n;
    for (const p of [all[i], ...holes].flat()) K.v(p.x, topAt(p.x, p.z) - 0.16, p.z, 0, 1, 0, p.x, p.z, 1);
    for (const t of THREE.ShapeUtils.triangulateShape(v2(all[i]), holes.map(v2))) K.otri(cb + t[0], cb + t[1], cb + t[2]);
  });

  // leaf cards over the sides and shoulders
  const q = Math.sqrt(Math.max(0.5, Math.min(1.2, Q))), cs = 0.72 / Math.sqrt(q), e = ROUND - 0.1;
  L.use('hedge');
  for (const loop of loops) for (const p of resample(loop, f, 0.27 / q)) {
    if (Math.abs(p.x) > HX) continue;
    const top = topAt(p.x, p.z), tx = -p.nz, tz = p.nx, v = (noise(p.x * 0.25, p.z * 0.25) - 0.5) * 0.25;
    const rows = p.nz < -0.7 ? [0.95] : Q < 0.6 ? [0.3, 0.8] : [0.25, 0.6, 0.95];
    for (const y of rows) {
      const j = L.rnd(-0.14, 0.14), yy = y * (top / HEDGE_H) + L.rnd(-0.12, 0.12), d = e + L.rnd(-0.04, 0.04);
      L.card(p.x + p.nx * d + tx * j, yy, p.z + p.nz * d + tz * j, p.nx, 0.3 + yy * 0.35, p.nz, cs * L.rnd(0.85, 1.15), L.R() < 0.5 ? TILE.leafDense : TILE.leaf, 0.62 + (yy / top) * 0.38, -0.06 + yy * 0.12 + v, 0.008, 0.4);
    }
    const j = L.rnd(-0.14, 0.14), d = e - 0.16;
    L.card(p.x + p.nx * d + tx * j, top - 0.14, p.z + p.nz * d + tz * j, p.nx * 0.6, 1, p.nz * 0.6, cs * L.rnd(0.9, 1.15), L.R() < 0.5 ? TILE.leaf : TILE.leafDense, 1, 0.12 + v, 0.01, 0.4);
    if (L.R() < 0.2 * Q) L.card(p.x + p.nx * e, top - 0.08, p.z + p.nz * e, p.nx, 0.8, p.nz, cs * 0.8, TILE.sprig, 1, 0.12, 0.02, 0.3);
  }
  // cards across the tops
  const st = 0.3 / q;
  for (let z = -8.8; z < 16.8; z += st) for (let x = -HX; x < HX; x += st) {
    const px = x + L.rnd(-0.4, 0.4) * st, pz = z + L.rnd(-0.4, 0.4) * st;
    if (hedgeD(px, pz) > -ROUND) continue;
    const v = (noise(px * 0.25, pz * 0.25) - 0.5) * 0.3;
    L.card(px, topAt(px, pz) - 0.1, pz, L.rnd(-0.3, 0.3), 1, L.rnd(-0.3, 0.3), cs * 1.1 * L.rnd(0.85, 1.15), L.R() < 0.5 ? TILE.leaf : TILE.leafDense, 1, 0.14 + v, 0.008, 0.3);
  }
  return all;
}

function topiaryBall(G, x, y, z, r, sy = 1) {
  const { K, L } = G;
  K.mat(0x2c6a3c, 'leaf', S.hedge); K.ball(x, y, z, r * 0.75, r * sy * 0.75, r * 0.82, 10, 7, { ao: 0.4 });
  L.clump(x, y, z, r, r * sy, r, { pal: 'hedge', size: r * 0.75, minY: -0.6, sw: 0.008, bias: 0.1, dens: 1.2 });
}

// ---------- rose arches ----------
/** Arch spanning local X at the origin; walkers pass along Z. */
function roseArch(G, x, z, ry, half, blooms, { h = 2.4, rise = 1.3, depth = 1.0, clear = 0 } = {}) {
  const { K, L } = G;
  K.push(x, 0, z, ry);
  const path = (zz, inset = 0) => {
    const w = half - inset, pts = [[-w, 0, zz], [-w, h * 0.5, zz]];
    for (let i = 0; i <= 16; i++) { const a = Math.PI - (i / 16) * Math.PI; pts.push([Math.cos(a) * w, h + Math.sin(a) * rise, zz]); }
    pts.push([w, h * 0.5, zz], [w, 0, zz]);
    return pts;
  };
  const dz = depth / 2;
  iron(K, C.ivory);
  for (const s of [-1, 1]) K.tube(path(s * dz), 0.06, 6);
  // rungs and lattice between the two hoops
  const A = path(-dz), B = path(dz);
  for (let i = 1; i < A.length - 1; i++) {
    K.rod(A[i], B[i], 0.025, 0.025, 4, { top: false });
    if (Q >= 0.6 && i < A.length - 2 && i > 1) K.rod(A[i], B[i + 1], 0.015, 0.015, 3, { top: false });
  }
  for (const s of [-1, 1]) {
    for (let y = 0.5; y < h; y += 0.5) K.rod([s * half, y, -dz], [s * half, y, dz], 0.025, 0.025, 4, { top: false });
    K.rod([s * half, 0.5, -dz], [s * half, 1.5, dz], 0.018, 0.018, 3, { top: false });
    K.rod([s * half, 1.5, -dz], [s * half, 2.4, dz], 0.018, 0.018, 3, { top: false });
  }
  gold(K);
  if (!clear) K.lathe(0, h + rise, dz, [[0.06, 0], [0.1, 0.1], [0.04, 0.2], [0, 0.38]], 8);
  if (!clear) for (const s of [-1, 1]) scroll(K, s * 0.35, h + rise + 0.02, dz, 0.16, s, s > 0 ? Math.PI : 0, 0.02);

  // climbing roses
  const cv = new THREE.CatmullRomCurve3(path(0).map((p) => new THREE.Vector3(...p)));
  const len = cv.getLength(), n = Math.round((len / 0.3) * Math.max(0.65, Q));
  for (let i = 0; i <= n; i++) {
    const t = 0.08 + (i / n) * 0.84, p = cv.getPointAt(t);
    const out = new THREE.Vector3(p.x, Math.max(0, p.y - h) * (half / rise) ** 2, 0).normalize();
    const zz = ((i % 3) - 1) * dz * K.rnd(0.6, 1.1);
    if (Math.abs(p.x) < clear && zz > -0.1) continue;
    const r = K.rnd(0.32, 0.44) * (Math.abs(p.x) < 1.2 ? 0.85 : 1.1);
    L.clump(p.x + out.x * 0.08, p.y + out.y * 0.08, zz, r, r * 0.85, r, { pal: i % 3 ? 'green' : 'cool', size: 0.45, dens: 0.7, minY: -1, sw: 0.015 });
    for (let k = 0; k < cnt(2, 1); k++) {
      const d = new THREE.Vector3(out.x + K.rnd(-0.5, 0.5), out.y + K.rnd(0, 0.8), (zz > 0 ? 1 : -1) * K.rnd(0.3, 1.2)).normalize();
      rose(K, p.x + d.x * r, p.y + d.y * r * 0.9, zz + d.z * r * 0.9, K.rnd(0.13, 0.18), K.pick(blooms), [d.x, d.y + 0.3, d.z]);
    }
  }
  K.pop();
}

// Passages chosen for arches: [x, z, palette]. Only those the layout leaves open are built.
const ARCHES = [
  [0, 16, BLOOMS.rose], [0, 4, BLOOMS.blush], [-12, -2, BLOOMS.sun], [6, 4, BLOOMS.violet], [-6, 10, BLOOMS.white],
];

function arches(G) {
  const used = [];
  for (const [x, z, pal] of ARCHES) {
    const p = PASSAGES.find((q) => Math.abs(q.x - x) < 0.1 && Math.abs(q.z - z) < 0.1);
    if (!p) continue;
    // posts stand inside the hedge ends; beside the glass they tuck against the wall
    const half = Math.min(p.half + 0.3, HX - 0.25 - Math.abs(x) * (p.dz ? 1 : 0));
    roseArch(G, x, z, p.dz ? 0 : Math.PI / 2, half, pal, x === 0 && z === 16 ? { h: 2.6, rise: 1.5, depth: 1.2, clear: 1.5 } : {});
    used.push(p);
  }
  return used;
}

// ---------- planting along the hedges ----------
const SCHEMES = [[2, BLOOMS.blush], [1, BLOOMS.sun], [3, BLOOMS.sky], [4, BLOOMS.violet], [5, BLOOMS.rose], [0, BLOOMS.white], [7, BLOOMS.violet]];

function borders(G, loops) {
  const { L, F } = G;
  for (const pts of loops) {
    let last = -9;
    for (const p of pts) {
      const gap = 0.75 / Math.max(0.55, Q);
      if (p.s - last < gap) continue;
      const x = p.x + p.nx * (ROUND + 0.32), z = p.z + p.nz * (ROUND + 0.32);
      if (Math.abs(x) > HX - 0.3 || (z > 16.2 && Math.abs(x) < 3.2)) continue;
      if (hedgeD(x, z) < 0.15 || pathD(x, z) < 1.35 || nearKeep(x, z, 1.5) || nearFind(x, z, 1.8)) continue;
      if (Math.hypot(x - AT.cut[0], z - AT.cut[1]) < 3.4) continue;
      // drifts of planting with gaps of plain lawn
      const drift = noise(x * 0.22 + 11, z * 0.22 + 5);
      if (drift < (p.nz < -0.5 ? 0.55 : 0.4)) continue;
      last = p.s;
      const [tint, pal] = SCHEMES[Math.floor(noise(x * 0.11 + 3, z * 0.11 + 9) * 23) % SCHEMES.length];
      const r = L.R();
      if (r < 0.62) G.plant('flowers', x, 0, z, L.rnd(0.8, 1.0), undefined, tint);
      else if (r < 0.8) L.fern(x, 0, z, 0.6);
      else shrub(G, x - p.nx * 0.1, 0, z - p.nz * 0.1, 0.42, pal, { n: 4 });
      if (L.R() < 0.5) L.grass(x + p.nx * 0.35 - p.nz * 0.3, 0, z + p.nz * 0.35 + p.nx * 0.3, 0.4);
    }
  }
  // camellias trained over stretches of hedge
  for (const pts of loops) for (const p of pts) {
    if (p.nz < -0.5 || Math.abs(p.x) > HX - 0.5) continue;
    const v = noise(p.x * 0.3 + 40, p.z * 0.3);
    if (v < 0.68 || L.R() > 0.75 * Q) continue;
    const pal = SCHEMES[Math.floor(noise(p.x * 0.11 + 3, p.z * 0.11 + 9) * 23) % SCHEMES.length][1];
    const y = L.rnd(0.7, HEDGE_H + 0.1), d = ROUND + 0.2 - smooth(1.2, 1.6, y) * 0.4;
    blossom(G.K, p.x + p.nx * d, y, p.z + p.nz * d, 0.12, L.R() < 0.6 ? pal[0] : pal[1], [p.nx, 0.5 + smooth(1.1, 1.5, y), p.nz]);
  }
  // rounded azaleas tucked into the outer corner of each bend
  for (const c of CELLS) {
    if (c.open.length !== 2 || c.open[0][0] === -c.open[1][0]) continue;
    const dx = -(c.open[0][0] + c.open[1][0]), dz = -(c.open[0][1] + c.open[1][1]);
    const x = Math.max(-HX + 0.8, Math.min(HX - 0.8, c.x + dx * 1.75)), z = c.z + dz * 1.75;
    if (nearKeep(x, z, 1.8)) continue;
    const pal = SCHEMES[(c.c * 3 + c.r * 5) % SCHEMES.length][1];
    shrub(G, x, 0, z, 0.62, pal, { n: 7, roses: (c.c + c.r) % 2 === 0 });
    shrub(G, x - dx * 0.85, 0, z + dz * 0.2, 0.36, pal, { n: 3, pal: 'warm' });
  }
  // scattered petals beneath the arches
  for (const [x, z, pal] of ARCHES) for (let i = 0; i < cnt(26, 8); i++) {
    const a = F.R() * TAU, d = Math.sqrt(F.R()) * 2.2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (hedgeD(px, pz) < 0.2) continue;
    F.mat(mix(F.pick(pal), 0xffffff, 0.2));
    const b = F.R() * 3, c = Math.cos(b) * 0.07, s = Math.sin(b) * 0.07;
    F.face([[px - c, 0.012, pz - s], [px - s * 0.6, 0.012, pz + c * 0.6], [px + c, 0.012, pz + s], [px + s * 0.6, 0.012, pz - c * 0.6]], [0, 1, 0]);
  }
}

export function buildHedges(G) {
  const loops = hedges(G);
  const used = arches(G);
  const nearArch = (x, z) => used.some((p) => Math.hypot(p.x - x, p.z - z) < 3.3);
  for (const n of NODES) {
    if (nearArch(n.x, n.z) || Math.hypot(n.x - AT.cut[0], n.z - AT.cut[1]) < 3.5) continue;
    const top = topAt(n.x, n.z);
    if (n.arms.length === 1) { topiaryBall(G, n.x, top + 0.05, n.z, 0.62, 0.95); }
    else if (n.arms.length >= 3) { topiaryBall(G, n.x, top + 0.1, n.z, 0.7, 0.75); topiaryBall(G, n.x, top + 0.75, n.z, 0.36); }
    else if (n.arms.length === 2 && n.arms[0][0] !== -n.arms[1][0]) topiaryBall(G, n.x, top + 0.05, n.z, 0.66, 0.8);
  }
  borders(G, loops);
}
