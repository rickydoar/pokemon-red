// Meshes a smooth implicit body (see Field in src/hd/creatures/families/fossils.js) with surface nets.
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

await MeshoptSimplifier.ready;

function nets(F, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const D = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  // coarse pass skips empty blocks
  const B = 4;
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const c = F.dist(lo[0] + (i0 + 1.5) * h, lo[1] + (j0 + 1.5) * h, lo[2] + (k0 + 1.5) * h), far = Math.abs(c) > h * 12;
    for (let k = k0; k < Math.min(nz, k0 + B); k++) for (let j = j0; j < Math.min(ny, j0 + B); j++) for (let i = i0; i < Math.min(nx, i0 + B); i++) {
      const edge = !i || !j || !k || i === nx - 1 || j === ny - 1 || k === nz - 1;
      const d = far ? c : F.dist(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
      D[at(i, j, k)] = edge ? Math.max(d, 1e-4) : d;
    }
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  const off = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = at(i, j, k); let m = 0;
    for (let c = 0; c < 8; c++) { v[c] = D[a + off[c]]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [p, q] of E) {
      if ((v[p] < 0) === (v[q] < 0)) continue;
      const t = v[p] / (v[p] - v[q]);
      sx += (p & 1) + ((q & 1) - (p & 1)) * t; sy += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; sz += (p >> 2) + ((q >> 2) - (p >> 2)) * t; n++;
    }
    cell[a] = P.length / 3; P.push(lo[0] + (i + sx / n) * h, lo[1] + (j + sy / n) * h, lo[2] + (k + sz / n) * h);
    if (!i || !j || !k) continue;
    const s0 = v[0] < 0;
    const quad = (b, c, d, flip) => { const q = [cell[a], cell[b], cell[c], cell[d]]; if (flip) q.reverse(); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
    const X = 1, Y = nx, Z = nx * ny;
    if (s0 !== v[1] < 0) quad(a - Y, a - Y - Z, a - Z, !s0);
    if (s0 !== v[2] < 0) quad(a - Z, a - Z - X, a - X, !s0);
    if (s0 !== v[4] < 0) quad(a - X, a - X - Y, a - Y, !s0);
  }
  return { P: new Float32Array(P), I: new Uint32Array(I) };
}

const grad = (F, x, y, z, e = 0.002) => {
  const g = [F.dist(x + e, y, z) - F.dist(x - e, y, z), F.dist(x, y + e, z) - F.dist(x, y - e, z), F.dist(x, y, z + e) - F.dist(x, y, z - e)];
  const l = Math.hypot(...g) || 1; return g.map((c) => c / l);
};

export function meshField(G, F, o) {
  const { P, I } = nets(F, o.lo, o.hi, o.res || 0.006);
  const [si] = MeshoptSimplifier.simplify(I, P, 3, Math.min(I.length, (o.tris || 8000) * 3), 0.02, ['Regularize']);
  const map = new Map(), V = [], T = [];
  for (const v of si) {
    if (!map.has(v)) {
      map.set(v, V.length);
      let p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
      for (let s = 0; s < 2; s++) { const d = Math.max(-0.006, Math.min(0.006, F.dist(...p))), g = grad(F, ...p); p = p.map((c, i) => c - g[i] * d); }
      const n = grad(F, ...p, 0.004);
      let occ = 0;
      for (let s = 1; s <= 4; s++) { const r = 0.02 * s; occ += Math.max(0, r - F.dist(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r)) / s; }
      const r = F.attr(p, n);
      V.push({ ...r, p, n, ao: (r.ao ?? 1) * (1 - Math.min(0.5, occ * (o.ao ?? 9))) });
    }
    T.push(map.get(v));
  }
  // relax normals and occlusion so the toon ramp stays clean
  const nb = V.map(() => new Set());
  for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) { const a = T[t + k], b = T[t + ((k + 1) % 3)]; nb[a].add(b); nb[b].add(a); }
  for (let it = 0; it < (o.relax ?? 3); it++) {
    const next = V.map((v, i) => {
      const n = v.n.map((c) => c * 2); let ao = v.ao * 2;
      for (const j of nb[i]) { for (let c = 0; c < 3; c++) n[c] += V[j].n[c]; ao += V[j].ao; }
      const l = Math.hypot(...n) || 1; return [n.map((c) => c / l), ao / (2 + nb[i].size)];
    });
    next.forEach(([n, ao], i) => { V[i].n = n; V[i].ao = ao; });
  }
  const base = G.n;
  for (const v of V) { G.push(v, o); G.nor.splice(G.nor.length - 3, 3, ...v.n); }
  for (const t of T) G.idx.push(base + t);
  return { base, end: G.n };
}
