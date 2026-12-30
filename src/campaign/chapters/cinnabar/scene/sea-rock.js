import * as THREE from 'three';
import { rng, clamp, lerp, smooth, noise } from '../../../../core.js';
import { rgb } from '../../../../hd/town/kit.js';
import { QUALITY } from '../../../../hd/shared.js';
import { rockMat } from './sea-mat.js';

// Chiselled rock: faceted columns with ledges and bevelled crowns, gathered into one mesh.

const TAU = Math.PI * 2;
const LITE = QUALITY.k < 0.6;

export const STONE = {
  warm: [0xc4ae94, 0xb8a48e, 0xcab69c, 0xb0a090],
  cold: [0x66748e, 0x5e6c88, 0x707e96, 0x626e8a],
  moon: [0x8a8aa8, 0x7e809e, 0x9694b0, 0x8488a4],
};

export class Rocks {
  constructor(wy, seed = 77) {
    this.wy = wy; this.R = rng(seed);
    this.P = []; this.N = []; this.C = []; this.A = []; this.I = []; this.n = 0;
    this.pal = STONE.warm;
  }
  rnd(a, b) { return a + (b - a) * this.R(); }

  v(p, n, c, k, ao, cov, ice, sc) {
    this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(c[0] * k, c[1] * k, c[2] * k); this.A.push(ao, cov, ice, sc);
    return this.n++;
  }

  /**
   * One column standing at (x, z) from y0 to y1.
   * o: { sx, sz, ry, taper (top radius ratio), lean [dx, dz], ledges, crown (0 flat .. 1 pointed), tilt,
   *      col, turf, snow, ice, cover(y, t) -> signed cover, glaze(y, t), ground, sides, belly }
   */
  col(x, z, y0, y1, r, o = {}) {
    const h = y1 - y0, sides = o.sides || (r > 3 ? 8 : r > 1.2 ? 7 : 6);
    const ry = o.ry ?? this.R() * TAU, sx = o.sx || 1, sz = o.sz || 1, cs = Math.cos(ry), sn = Math.sin(ry);
    const taper = o.taper ?? 0.7, crown = o.crown ?? 0.25, belly = o.belly ?? 0.06;
    const lean = o.lean || [this.rnd(-0.12, 0.12) * h * 0.5, this.rnd(-0.12, 0.12) * h * 0.5];
    const base = rgb(o.col ?? this.pal[(this.R() * this.pal.length) | 0]), k0 = this.rnd(0.94, 1.06);
    const sc = o.scale ?? clamp((Math.max(r, h * 0.3) - 1) / 6, 0, 1);
    const ground = o.ground ?? Math.max(y0, this.wy), span = clamp(h * 0.45, 1, 8);
    const cover = o.cover || (() => (o.snow ? -o.snow : o.turf || 0));
    const glaze = o.glaze || (() => o.ice || 0);
    const tiltA = this.R() * TAU, tilt = (o.tilt ?? 0.18) * r;

    // outline
    const ang = [], rad = [];
    for (let i = 0; i < sides; i++) { ang.push(((i + this.rnd(-0.28, 0.28)) / sides) * TAU); rad.push(this.rnd(0.82, 1.12)); }

    // profile [t, radius, jitter]
    const ledges = o.ledges ?? (h > 14 ? 3 : h > 6 ? 2 : h > 2.5 ? 1 : 0);
    const capT = 1 - clamp((r * taper * (0.35 + crown * 1.6)) / h, 0.08, 0.6);
    const prof = [[0, 1.08], [Math.min(0.12, 1.5 / h), 1.0]];
    const body = (t) => lerp(1, taper, t / capT) + belly * Math.sin((t / capT) * Math.PI);
    for (let i = 1; i <= ledges; i++) {
      const t = (capT * (i + this.rnd(-0.25, 0.25))) / (ledges + 1), step = this.rnd(0.06, 0.13);
      const dt = Math.min(0.06, (r * 0.25) / h);
      prof.push([t, body(t) + step * 0.5], [t + dt, body(t) - step * 0.6]);
    }
    if (!ledges) prof.push([capT * 0.55, body(capT * 0.55)]);
    prof.push([capT, taper]);
    prof.push([lerp(capT, 1, 0.5), taper * lerp(0.82, 0.6, crown)]);
    prof.push([lerp(capT, 1, crown > 0.5 ? 0.8 : 0.9), taper * lerp(0.55, 0.3, crown)]);

    const rings = prof.map(([t, q], j) => {
      const ox = x + lean[0] * t * t * 0.6 + lean[0] * t * 0.4, oz = z + lean[1] * t * t * 0.6 + lean[1] * t * 0.4;
      const tw = j * 0.03;
      return ang.map((a, i) => {
        const rr = r * q * rad[i] * (j ? this.rnd(0.95, 1.05) : 1), lx = Math.cos(a + tw) * rr * sx, lz = Math.sin(a + tw) * rr * sz;
        const y = y0 + t * h + Math.cos(a - tiltA) * tilt * t + (j ? this.rnd(-1, 1) * Math.min(0.5, h * 0.03) : 0);
        return [ox + lx * cs + lz * sn, y, oz - lx * sn + lz * cs];
      });
    });
    const apex = [x + lean[0] + Math.cos(tiltA) * r * 0.1, y1, z + lean[1] + Math.sin(tiltA) * r * 0.1];

    const put = (p, n, k) => {
      const t = clamp((p[1] - y0) / h, 0, 1);
      return this.v(p, n, base, k * k0, lerp(0.45, 1, smooth(ground - 0.5, ground + span, p[1])), cover(p[1], t, p), glaze(p[1], t, p), sc);
    };
    const soft = o.soft ?? 0.3;
    const ctr = (j) => { const t = prof[j][0], w = t * t * 0.6 + t * 0.4; return [x + lean[0] * w, z + lean[1] * w]; };
    const norm = (a, b, c) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
      return [nx / l, ny / l, nz / l];
    };
    const blend = (n, p, c) => {
      const dx = p[0] - c[0], dz = p[2] - c[1], l = Math.hypot(dx, dz) || 1, hz = Math.hypot(n[0], n[2]);
      const m = [lerp(n[0], (dx / l) * hz, soft), n[1], lerp(n[2], (dz / l) * hz, soft)], q = Math.hypot(...m) || 1;
      return [m[0] / q, m[1] / q, m[2] / q];
    };
    const faceK = ang.map(() => this.rnd(0.93, 1.07));
    for (let j = 0; j < rings.length - 1; j++) {
      const c0 = ctr(j), c1 = ctr(j + 1);
      for (let i = 0; i < sides; i++) {
        const i1 = (i + 1) % sides, a = rings[j][i], b = rings[j][i1], c = rings[j + 1][i1], d = rings[j + 1][i];
        // outward winding: a -> d -> c
        let n = norm(a, c, b);
        const mx = (a[0] + c[0]) / 2 - c0[0], mz = (a[2] + c[2]) / 2 - c0[1];
        const flip = Math.abs(n[1]) < 0.95 ? n[0] * mx + n[2] * mz < 0 : n[1] < 0;
        if (flip) n = [-n[0], -n[1], -n[2]];
        const k = faceK[i], ka = 0.9 + 0.14 * prof[j][0], kb = 0.9 + 0.14 * prof[j + 1][0];
        const A = put(a, blend(n, a, c0), k * ka), B = put(b, blend(n, b, c0), k * ka), C = put(c, blend(n, c, c1), k * kb), D = put(d, blend(n, d, c1), k * kb);
        if (flip) this.I.push(A, B, C, A, C, D); else this.I.push(A, C, B, A, D, C);
      }
    }
    const top = rings[rings.length - 1];
    for (let i = 0; i < sides; i++) {
      const a = top[i], b = top[(i + 1) % sides];
      let n = norm(a, apex, b); const flip = n[1] < 0; if (flip) n = [-n[0], -n[1], -n[2]];
      const s = (m) => { const q = [m[0] * 0.6, m[1] + 0.4, m[2] * 0.6], l = Math.hypot(...q); return q.map((v) => v / l); };
      const A = put(a, s(n), 1.05), B = put(b, s(n), 1.05), C = put(apex, [0, 1, 0], 1.08);
      if (flip) this.I.push(A, B, C); else this.I.push(A, C, B);
    }
    return apex;
  }

  /**
   * A craggy peak: one massif with sharp aretes and gullies running down from the summit.
   * o: { mirror, lean [dx, dz], ridges, seed, cover(y, t, gully), glaze(y, t, gully), limit(x, z) }
   */
  peak(x, z, y0, y1, r, o = {}) {
    const R = rng(o.seed || 5), rnd = (a, b) => a + (b - a) * R();
    const ridges = o.ridges || 7, per = LITE ? 3 : 4, sides = ridges * per, rows = LITE ? 10 : 16;
    const h = y1 - y0, mir = o.mirror || 1, lean = o.lean || [0, 0], a0 = o.a0 ?? 0.3;
    const amp = Array.from({ length: ridges }, () => rnd(0.85, 1.2)), off = Array.from({ length: ridges }, () => rnd(-0.2, 0.2));
    const base = rgb(o.col ?? this.pal[0]);
    const grid = [];
    for (let j = 0; j < rows; j++) {
      const t = j / rows, row = [];
      // concave flanks, stepping in at a couple of ledges
      const step = (k) => smooth(k, k + 0.06, t) * 0.07;
      const prof = Math.max(0.02, Math.pow(1 - t, o.pow ?? 1.15) * (1.1 - step(0.3) - step(0.55)) * (1 + 0.04 * Math.sin(t * 19) * (1 - t)));
      const cx = x + lean[0] * Math.pow(t, 1.6), cz = z + lean[1] * Math.pow(t, 1.6);
      for (let i = 0; i < sides; i++) {
        const k = Math.floor(i / per), f = (i % per) / per;
        const a = a0 + ((k + off[k] * (1 - f) + off[(k + 1) % ridges] * f + f) / ridges) * TAU + t * 0.25;
        const gully = 1 - Math.abs(f * 2 - 1); // 0 on the arete, 1 in the gully
        const depth = (0.36 - t * 0.1) * (0.8 + 0.4 * noise(k * 3.1 + 7, t * 4));
        const rr = r * prof * lerp(amp[k], amp[(k + 1) % ridges], f) * (1.08 - gully * depth) * rnd(0.96, 1.04);
        let px = cx + Math.cos(a) * rr * mir, pz = cz + Math.sin(a) * rr;
        if (o.limit) [px, pz] = o.limit(px, pz, t);
        const py = y0 + t * h - (j ? gully * h * 0.05 * (1 - t) + rnd(-0.012, 0.012) * h : 0);
        row.push({ p: [px, py, pz], g: gully, t, c: [cx, cz] });
      }
      grid.push(row);
    }
    const apex = { p: [x + lean[0], y1, z + lean[1]], g: 0, t: 1, c: [x + lean[0], z + lean[1]] };
    const tri = (A, B, C, k) => {
      const u = B.p.map((v, i) => v - A.p[i]), w = C.p.map((v, i) => v - A.p[i]);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
      const mx = (A.p[0] + B.p[0] + C.p[0]) / 3 - A.c[0], mz = (A.p[2] + B.p[2] + C.p[2]) / 3 - A.c[1];
      let vs = [A, B, C];
      if (n[0] * mx + n[2] * mz + n[1] * 0.5 < 0) { n = n.map((v) => -v); vs = [A, C, B]; }
      for (const e of vs) {
        const dx = e.p[0] - e.c[0], dz = e.p[2] - e.c[1], dl = Math.hypot(dx, dz) || 1, hz = Math.hypot(n[0], n[2]);
        const m = [lerp(n[0], (dx / dl) * hz, 0.25), n[1], lerp(n[2], (dz / dl) * hz, 0.25)], q = Math.hypot(...m) || 1;
        const ao = lerp(0.55, 1, smooth(this.wy, this.wy + 8, e.p[1])) * (1 - e.g * 0.3);
        this.I.push(this.v(e.p, m.map((v) => v / q), base, k * (0.92 + 0.14 * e.t), ao, o.cover(e.p[1], e.t, e.g), o.glaze ? o.glaze(e.p[1], e.t, e.g) : 0, 1));
      }
    };
    const faceK = Array.from({ length: sides }, () => rnd(0.95, 1.05));
    for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) {
      const i1 = (i + 1) % sides, a = grid[j][i], b = grid[j][i1];
      if (j === rows - 1) { tri(a, b, apex, faceK[i]); continue; }
      const c = grid[j + 1][i1], d = grid[j + 1][i];
      tri(a, b, c, faceK[i]); tri(a, c, d, faceK[i]);
    }
    return apex.p;
  }

  /** Rounded boulder of radius r sitting on y. */
  stone(x, y, z, r, o = {}) {
    const h = r * (o.tall ?? this.rnd(0.7, 1.1));
    return this.col(x, z, y - h * 0.5, y + h, r, { taper: 0.85, crown: 0.3, ledges: 0, belly: 0.15, ground: y, sx: this.rnd(0.9, 1.3), soft: 0.45, tilt: 0.25, ...o });
  }

  /** Sea stack: a tall core shouldered by lower columns and skirted with boulders. */
  stack(x, z, r, h, o = {}) {
    const y0 = this.wy - 3, n = o.n ?? (LITE ? 3 : 5), turf = o.turf ?? 0.55;
    const look = { turf, col: o.col, snow: o.snow, ice: o.ice };
    const a0 = this.R() * TAU, lean = [Math.cos(a0) * h * 0.08, Math.sin(a0) * h * 0.08];
    const top = this.col(x, z, y0, this.wy + h, r * 0.8, { taper: o.taper ?? 0.72, crown: o.crown ?? 0.12, lean, tilt: 0.12, ...look });
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + this.rnd(-0.3, 0.3)) / n) * TAU, d = r * this.rnd(0.55, 0.8), hh = h * this.rnd(0.18, 0.65);
      this.col(x + Math.cos(a) * d, z + Math.sin(a) * d, y0, this.wy + hh, r * this.rnd(0.35, 0.55), { taper: 0.7, crown: 0.25, ...look, turf: turf * 0.8 });
    }
    const m = o.skirt ?? (LITE ? 2 : 5);
    for (let i = 0; i < m; i++) {
      const a = this.R() * TAU, d = r * this.rnd(1.1, 1.6), s = r * this.rnd(0.18, 0.32) + 0.3;
      this.stone(x + Math.cos(a) * d, this.wy, z + Math.sin(a) * d, s, { ...look, turf: 0, snow: (o.snow || 0) * 0.6 });
    }
    return top;
  }

  /** Natural arch spanning from a to b ([x, z]). o.roof = [underside, thickness, depth] makes it a heavy low span instead. */
  arch(a, b, h, r, o = {}) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    const look = { turf: o.turf ?? 0.5, col: o.col, snow: o.snow, ice: o.ice };
    this.col(a[0], a[1], this.wy - 3, this.wy + h, r, { taper: 0.8, crown: 0.1, ...look });
    this.col(b[0], b[1], this.wy - 3, this.wy + h * 0.95, r * 0.9, { taper: 0.8, crown: 0.1, ...look });
    // lintel as a swept tube of rock
    const seg = 12, sides = 8, col = rgb(o.col ?? this.pal[0]), rings = [];
    const jit = Array.from({ length: sides }, () => this.rnd(0.85, 1.15));
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, s = Math.sin(t * Math.PI), roof = o.roof;
      let cy = this.wy + h * (0.55 + 0.3 * Math.sqrt(s)), th = r * (0.55 + 0.5 * (1 - s) ** 2), deep = th * 1.1;
      if (roof) { th = roof[1] / 2; cy = this.wy + roof[0] + th - (1 - Math.sqrt(s)) * 2; deep = roof[2]; }
      const cx = a[0] + dx * t, cz = a[1] + dz * t, ring = [];
      for (let k = 0; k < sides; k++) {
        const q = (k / sides) * TAU, w = Math.cos(q), v = Math.sin(q), j = jit[k] * this.rnd(0.93, 1.07);
        ring.push({ p: [cx - uz * w * deep * j, cy + v * th * (roof ? 1 : 0.9) * j, cz + ux * w * deep * j], n: [-uz * w, v, ux * w] });
      }
      rings.push(ring);
    }
    const cov = look.snow ? -look.snow : look.turf;
    for (let i = 0; i < seg; i++) for (let k = 0; k < sides; k++) {
      const q = [rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k]];
      const id = q.map((e) => this.v(e.p, e.n, col, 1, e.n[1] < 0 ? 0.6 : 1, cov, look.ice || 0, 0.5));
      const e1 = q[1].p.map((v, c) => v - q[0].p[c]), e2 = q[2].p.map((v, c) => v - q[0].p[c]);
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      if (cr[0] * q[0].n[0] + cr[1] * q[0].n[1] + cr[2] * q[0].n[2] > 0) this.I.push(id[0], id[1], id[2], id[0], id[2], id[3]);
      else this.I.push(id[0], id[2], id[1], id[0], id[3], id[2]);
    }
    return o.roof ? this.wy + o.roof[0] + o.roof[1] : this.wy + h * 0.85 + r * 0.5;
  }

  build() {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(this.A, 4));
    g.setIndex(this.I); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, rockMat());
    m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'sea-rocks';
    return m;
  }
}
