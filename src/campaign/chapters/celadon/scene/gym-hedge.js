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

function hedges(G) {
  const { K, L } = G;
  const f = (x, z) => hedgeD(x, z) + ROUND;
  const loops = contours(f, -HX - 0.6, -9.5, HX + 0.6, 17.5, 0.1);
  // profile: [out from the inner contour, height fraction or absolute, normal out, normal up, shade]
  const o = ROUND - 0.06;
  const prof = [[o - 0.04, 0, 1, 0, 0.55], [o, 0.45, 1, 0.05, 0.8], [o - 0.02, -0.3, 1, 0.15, 0.95], [o - 0.1, -0.12, 0.7, 0.7, 1.05], [o - 0.26, -0.02, 0.3, 1, 1.1], [0, 0, 0, 1, 1.1]];
  const Y = (v, top, i) => (i < 2 ? v : top + v);
  const all = [];
  for (const loop of loops) {
    const pts = resample(loop, f, Q < 0.6 ? 0.6 : 0.4);
    all.push(pts);
    K.mat(0x3a7a40, 'leaf', S.hedge);
    const base = K.n, m = prof.length;
    for (let i = 0; i <= pts.length; i++) {
      const p = pts[i % pts.length], top = topAt(p.x, p.z) - 0.05;
      prof.forEach(([d, v, no, nu, k], j) => K.v(p.x + p.nx * d, Y(v, top, j), p.z + p.nz * d, p.nx * no, nu, p.nz * no, p.s, j * 0.4, k));
      if (i) for (let j = 0; j < m - 1; j++) { const a = base + (i - 1) * m + j; K.quad(a, a + 1, a + m + 1, a + m); }
    }
    // cap
    const shape = pts.map((p) => new THREE.Vector2(p.x, p.z));
    const cb = K.n;
    for (const p of pts) K.v(p.x, topAt(p.x, p.z) - 0.05, p.z, 0, 1, 0, p.x, p.z, 1.1);
    for (const t of THREE.ShapeUtils.triangulateShape(shape, [])) K.otri(cb + t[0], cb + t[1], cb + t[2]);

    // leaf cards over the sides and shoulders
    const dense = resample(loop, f, 0.3 / Math.sqrt(Math.max(0.45, Q)));
    const cs = 0.62 / Math.sqrt(Math.max(0.6, Math.min(1.1, Q)));
    L.use('hedge');
    for (const p of dense) {
      if (Math.abs(p.x) > HX) continue;
      const top = topAt(p.x, p.z), tx = -p.nz, tz = p.nx;
      const rows = Q < 0.6 ? [0.3, 0.75] : [0.22, 0.6, 0.98];
      for (const y of rows) {
        if (p.nz < -0.7 && y < 0.5) continue; // faces turned away from the camera
        const j = L.rnd(-0.15, 0.15), yy = y * (top / HEDGE_H) + L.rnd(-0.1, 0.1), d = o - 0.08;
        L.card(p.x + p.nx * d + tx * j, yy, p.z + p.nz * d + tz * j, p.nx, 0.25 + yy * 0.3, p.nz, cs * L.rnd(0.85, 1.15), L.R() < 0.5 ? TILE.leaf : TILE.leaf2, 0.6 + (yy / top) * 0.4, -0.08 + yy * 0.1, 0.008, 0.35);
      }
      const j = L.rnd(-0.15, 0.15), d = o - 0.2;
      L.card(p.x + p.nx * d + tx * j, top - 0.12, p.z + p.nz * d + tz * j, p.nx * 0.7, 1, p.nz * 0.7, cs * L.rnd(0.9, 1.15), TILE.leaf, 1, 0.1, 0.01, 0.4);
      if (L.R() < 0.25 * Q) L.card(p.x + p.nx * (o - 0.05), top - 0.05, p.z + p.nz * (o - 0.05), p.nx, 0.8, p.nz, cs * 0.8, TILE.sprig, 1, 0.12, 0.02, 0.3);
    }
  }
  // cards across the tops
  const st = 0.36 / Math.sqrt(Math.max(0.45, Q));
  L.use('hedge');
  for (let z = -8.8; z < 16.8; z += st) for (let x = -HX; x < HX; x += st) {
    const px = x + L.rnd(-0.4, 0.4) * st, pz = z + L.rnd(-0.4, 0.4) * st;
    if (hedgeD(px, pz) > -ROUND - 0.05) continue;
    const v = noise(px * 0.2, pz * 0.2) - 0.5;
    L.card(px, topAt(px, pz) - 0.1, pz, L.rnd(-0.3, 0.3), 1, L.rnd(-0.3, 0.3), 0.7 * (st / 0.36) * L.rnd(0.85, 1.15), L.R() < 0.6 ? TILE.leaf : TILE.leafDense, 1, 0.12 + v * 0.3, 0.008, 0.3);
  }
  return all;
}

function topiaryBall(G, x, y, z, r, sy = 1) {
  const { K, L } = G;
  K.mat(0x3a7a40, 'leaf', S.hedge); K.ball(x, y, z, r * 0.82, r * sy * 0.82, r * 0.82, 10, 7, { ao: 0.4 });
  L.clump(x, y, z, r, r * sy, r, { pal: 'hedge', size: r * 0.75, minY: -0.6, sw: 0.008, bias: 0.1, dens: 1.2 });
}

// ---------- rose arches ----------
/** Arch spanning local X at the origin; walkers pass along Z. */
function roseArch(G, x, z, ry, half, blooms, { h = 2.5, rise = 1.3, depth = 0.9 } = {}) {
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
  for (const s of [-1, 1]) K.tube(path(s * dz), 0.05, 6);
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
  K.lathe(0, h + rise, dz, [[0.06, 0], [0.1, 0.1], [0.04, 0.2], [0, 0.38]], 8);
  for (const s of [-1, 1]) scroll(K, s * 0.35, h + rise + 0.02, dz, 0.16, s, s > 0 ? Math.PI : 0, 0.02);

  // climbing roses
  const cv = new THREE.CatmullRomCurve3(path(0).map((p) => new THREE.Vector3(...p)));
  const len = cv.getLength(), n = Math.round((len / 0.42) * Math.max(0.6, Q));
  for (let i = 0; i <= n; i++) {
    const t = 0.06 + (i / n) * 0.88, p = cv.getPointAt(t);
    const out = new THREE.Vector3(p.x, Math.max(0, p.y - h) * (half / rise) ** 2, 0).normalize();
    const zz = (i % 2 ? 1 : -1) * dz * K.rnd(0.5, 1.1);
    const r = K.rnd(0.3, 0.42);
    L.clump(p.x + out.x * 0.08, p.y + out.y * 0.08, zz, r, r * 0.85, r, { pal: i % 3 ? 'green' : 'cool', size: 0.42, dens: 0.8, minY: -1, sw: 0.015 });
    for (let k = 0; k < cnt(3, 2); k++) {
      const d = new THREE.Vector3(out.x + K.rnd(-0.5, 0.5), out.y + K.rnd(0, 0.8), (zz > 0 ? 1 : -1) * K.rnd(0.3, 1.2)).normalize();
      rose(K, p.x + d.x * r, p.y + d.y * r * 0.9, zz + d.z * r * 0.9, K.rnd(0.12, 0.17), K.pick(blooms), [d.x, d.y + 0.3, d.z]);
    }
  }
  K.pop();
}

// Passages chosen for arches: [x, z, palette]. Only those the layout leaves open are built.
const ARCHES = [
  [0, 16, BLOOMS.rose], [0, 4, BLOOMS.blush], [-12, -2, BLOOMS.sun], [6, 4, BLOOMS.violet], [-6, 10, BLOOMS.white], [12, 10, BLOOMS.blush],
];

function arches(G) {
  const used = [];
  for (const [x, z, pal] of ARCHES) {
    const p = PASSAGES.find((q) => Math.abs(q.x - x) < 0.1 && Math.abs(q.z - z) < 0.1);
    if (!p) continue;
    // posts stand inside the hedge ends; beside the glass they tuck against the wall
    const half = Math.min(p.half + 0.3, HX - 0.25 - Math.abs(x) * (p.dz ? 1 : 0));
    roseArch(G, x, z, p.dz ? 0 : Math.PI / 2, half, pal, x === 0 && z === 16 ? { h: 2.7, rise: 1.5, depth: 1.2 } : {});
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
      const x = p.x + p.nx * (ROUND + 0.28), z = p.z + p.nz * (ROUND + 0.28);
      if (Math.abs(x) > HX - 0.3 || (z > 16.2 && Math.abs(x) < 3.2)) continue;
      if (hedgeD(x, z) < 0.15 || pathD(x, z) < 1.5 || nearKeep(x, z, 1.5) || nearFind(x, z, 1.8)) continue;
      if (Math.hypot(x - AT.cut[0], z - AT.cut[1]) < 3.4) continue;
      // drifts of planting with gaps of plain lawn
      const drift = noise(x * 0.22 + 11, z * 0.22 + 5);
      if (drift < (p.nz < -0.5 ? 0.55 : 0.4)) continue;
      last = p.s;
      const [tint, pal] = SCHEMES[Math.floor(noise(x * 0.11 + 3, z * 0.11 + 9) * 23) % SCHEMES.length];
      const r = L.R();
      if (r < 0.62) G.plant('flowers', x, 0, z, L.rnd(0.75, 0.95), undefined, tint);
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
    const y = L.rnd(0.7, HEDGE_H), d = ROUND + 0.12 - smooth(1.2, 1.5, y) * 0.3;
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
