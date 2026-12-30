import { rng, lerp, clamp } from '../../../../core.js';
import { Leaves, SolidGeo, tube, canopy, leafMaterial, barkMaterial, mesh, lin, T } from '../../wild/kit.js';
import { vines, fern, giant } from '../../wild/trees.js';
import { WV, V, TAU, Q, count } from './kit.js';

// Overgrowth for the mansion, authored in hall space and merged into two draw calls.

const PALS = [
  [0x1c3e3a, 0x2c6440, 0x4e8c3c, 0xa4c050, 0x8aa83c], // 1 ivy
  [0x1a4044, 0x28684a, 0x3e8c50, 0x8cc060, 0x5aa060], // 2 fern
  [0x243e30, 0x3e6434, 0x6a9038, 0xb0bc54, 0x9a9a40], // 3 sunlit
  [0x2a3a34, 0x3e5e3a, 0x6a8a40, 0xd88a9a, 0xe0608a], // 4 flowering
  [0x3a2a5a, 0x6a4a9a, 0x9a78c8, 0xd0b0f0, 0xb090e0], // 5 wisteria
];
const IVY = { tiles: [T.maple, T.broad, T.mapleDense], dense: T.mapleDense, far: T.mapleFar, sprig: T.mapleSprig };
const BARK = lin(0x7a6450);

export class Overgrowth {
  constructor(seed = 7) { this.L = new Leaves(); this.B = new SolidGeo(); this.R = rng(seed); }
  r(a, b) { return a + this.R() * (b - a); }

  /** Clump of leaves. */
  bush(x, y, z, r, { pal = 1, flat = 0.7, n = 3, sway = 0.08 } = {}) {
    const lobes = [];
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + this.R(), d = i ? r * 0.7 : 0, s = i ? r * this.r(0.55, 0.8) : r;
      lobes.push({ c: WV(x + Math.cos(a) * d, y + (i ? -r * 0.15 : r * 0.1), z + Math.sin(a) * d), r: V(s, s * flat, s), pal });
    }
    canopy(this.L, lobes, this.R, { size: clamp(r * 0.9, 0.6, 2.2), density: 0.9, sway: () => sway, minY: -0.6, aoMin: 0.45, global: 0.5 });
  }

  /** Curtain of hanging vines. (nx,nz) faces out. */
  hang(x, y, z, w, len, nx, nz, pal = 1, tile = T.vine) {
    const f = WV(nx, 0, nz).normalize();
    vines(this.L, this.R, WV(x, y, z), w, len, f, pal, tile);
  }

  /** Ivy mat creeping over a wall. (nx,nz) is the wall normal. */
  ivy(x, y, z, w, h, nx, nz, { pal = 1, density = 1, size = 1.1 } = {}) {
    const n = WV(nx, 0, nz).normalize(), s = V(-n.z, 0, n.x), o = WV(x, y, z);
    const m = Math.round(((w * h) / (size * size)) * 2.2 * density * clamp(Q, 0.5, 1.2));
    const ph = this.R() * 9;
    for (let i = 0; i < m; i++) {
      const u = this.r(-1, 1), v = this.r(-1, 1);
      const edge = 1 - (u * u + v * v) + 0.35 * Math.sin(u * 5 + ph) * Math.cos(v * 4 + ph);
      if (edge < 0.1) continue;
      this.L.pal = pal;
      const p = o.clone().addScaledVector(s, u * w * 0.5).addScaledVector(n, 0.15 + edge * 0.25); p.y += v * h * 0.5;
      const nn = n.clone().addScaledVector(s, u * 0.5); nn.y += 0.45 + v * 0.3; nn.normalize();
      this.L.card(p, nn, size * this.r(0.7, 1.2) * (0.6 + 0.4 * Math.min(1, edge * 2)), this.R() * TAU, edge > 0.6 ? IVY.dense : this.R() < 0.5 ? T.maple : T.mapleSprig, { ph: this.R(), sw: 0.03, ao: 0.6 + 0.4 * Math.min(1, edge), bias: v * 0.1, bend: 0.4, flip: this.R() < 0.5 });
    }
  }

  fern(x, y, z, s = 1, pal = 2) { const p = WV(x, y, z); fern(this.L, this.R, p.x, p.y, p.z, s, pal, Q < 0.6 ? 6 : 8); }

  /** Broad-leaved tropical plant. */
  monstera(x, y, z, s = 1, pal = 2) {
    const o = WV(x, y, z), n = 7;
    this.L.pal = pal;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + this.R(), d = V(Math.cos(a), 0, Math.sin(a)), sd = V(-d.z, 0, d.x);
      const h = s * this.r(0.8, 1.6), reach = s * this.r(0.5, 1.0), len = s * this.r(0.7, 1.0), ph = this.R();
      const top = o.clone().addScaledVector(d, reach * 0.6).add(V(0, h, 0));
      tube(this.B, [o, o.clone().addScaledVector(d, reach * 0.15).add(V(0, h * 0.6, 0)), top], () => 0.025 * s, { seg: 4, sides: 3, col: lin(0x4a7a3a), attr: (t) => [t * 0.05, 0.8, 0, 0] });
      const rows = 5; let prev = null;
      for (let k = 0; k <= rows; k++) {
        const t = k / rows, c = top.clone().addScaledVector(d, t * len); c.y += Math.sin(t * 2.4) * len * 0.25 - t * t * len * 0.45;
        const w = Math.sin(Math.PI * Math.min(0.98, t * 0.9 + 0.1)) * len * 0.42;
        const nn = d.clone().multiplyScalar(0.3 + t * 0.6).setY(1).normalize();
        const cur = [-1, 0, 1].map((q) => this.L.sv(c.clone().addScaledVector(sd, q * w).add(V(0, q ? -w * 0.25 : 0, 0)), nn, 0.05 + t * 0.06, ph, 0.7 + t * 0.3, q ? -0.05 : 0.08));
        if (prev) { this.L.quad(prev[0], prev[1], cur[1], cur[0]); this.L.quad(prev[1], prev[2], cur[2], cur[1]); }
        prev = cur;
      }
    }
  }

  /** Tuft of tall grass blades. */
  tuft(x, y, z, s = 1, pal = 3) {
    const o = WV(x, y, z); this.L.pal = pal;
    for (let i = 0, n = count(9, 5); i < n; i++) {
      const a = this.R() * TAU, d = V(Math.cos(a), 0, Math.sin(a)), sd = V(-d.z, 0, d.x), h = s * this.r(0.5, 1.1), b = o.clone().addScaledVector(d, this.r(0, 0.3) * s);
      const nn = d.clone().setY(1.2).normalize(), ph = this.R(), w = 0.06 * s;
      const m = b.clone().addScaledVector(d, h * 0.15).add(V(0, h * 0.6, 0)), t = b.clone().addScaledVector(d, h * 0.45).add(V(0, h, 0));
      const v0 = this.L.sv(b.clone().addScaledVector(sd, -w), nn, 0, ph, 0.5, -0.15), v1 = this.L.sv(b.clone().addScaledVector(sd, w), nn, 0, ph, 0.5, -0.15);
      const v2 = this.L.sv(m.clone().addScaledVector(sd, w * 0.7), nn, 0.06, ph, 0.85, 0), v3 = this.L.sv(m.clone().addScaledVector(sd, -w * 0.7), nn, 0.06, ph, 0.85, 0);
      const v4 = this.L.sv(t, nn, 0.12, ph, 1, 0.15);
      this.L.quad(v0, v1, v2, v3); this.L.tri(v3, v2, v4);
    }
  }

  /** Gnarled root or liana through hall-space points. */
  root(pts, r0, r1 = r0 * 0.2, { moss = 0.5, leaves = 0, pal = 1 } = {}) {
    const P = pts.map((p) => WV(...p));
    const c = tube(this.B, P, (t) => lerp(r0, r1, t), { seg: Math.max(6, pts.length * 4), sides: r0 > 0.3 ? 8 : 5, col: BARK, attr: (t, p, n) => [0, 0.7 + 0.3 * (n.y * 0.5 + 0.5), moss, 0], seed: this.R(), shape: (t, a) => 1 + 0.15 * Math.sin(a * 3 + t * 12) });
    for (let i = 0; i < leaves; i++) {
      const p = c.getPointAt(this.R()), n = V(this.r(-1, 1), 0.8, this.r(-1, 1)).normalize();
      this.L.pal = pal;
      this.L.card(p.addScaledVector(n, r0), n, this.r(0.7, 1.3), this.R() * TAU, this.R() < 0.5 ? T.maple : T.mapleSprig, { ph: this.R(), sw: 0.05, ao: 0.9, bend: 0.4 });
    }
    return c;
  }

  /** Vine spiralling up a column. */
  climb(x, y, z, r, h, { turns = 2, pal = 1, leaves = 18 } = {}) {
    const pts = [], a0 = this.R() * TAU, n = Math.ceil(turns * 8);
    for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + t * turns * TAU; pts.push([x + Math.cos(a) * r, y + t * h, z + Math.sin(a) * r]); }
    this.root(pts, 0.12 + r * 0.08, 0.04, { moss: 0.3 });
    for (let i = 0; i < count(leaves, 6); i++) {
      const t = this.R() ** 1.5, a = a0 + t * turns * TAU + this.r(-0.6, 0.6), d = [Math.cos(a), Math.sin(a)];
      const n3 = WV(d[0], 0.5, d[1]).normalize(); this.L.pal = pal;
      this.L.card(WV(x + d[0] * (r + 0.2), y + t * h, z + d[1] * (r + 0.2)), n3, this.r(0.8, 1.5), this.R() * TAU, this.R() < 0.6 ? T.maple : T.mapleDense, { ph: this.R(), sw: 0.04, ao: 0.85, bend: 0.4 });
    }
  }

  tree(x, y, z, o = {}) {
    const p = WV(x, y, z), lean = o.lean ? WV(o.lean[0], 0, o.lean[1]) : V();
    return giant(this.B, this.L, this.R, p.x, p.y, p.z, { H: 16, r: 1, fork: 0.5, col: BARK, pal: 1, pal2: 3, spread: 6, size: 2.2, lod: Q < 0.6 ? 1 : 0, ...o, lean });
  }

  build(parent) {
    const leaf = leafMaterial(PALS, { wind: 0.8, offset: 1.5, shadow: 0.4, lift: 1.25, accent: 0.6 });
    const bark = barkMaterial({ lift: 0.4, amb: 1.3 });
    if (this.B.count) parent.add(mesh(this.B.build(), bark, { cast: false, name: 'roots' }));
    if (this.L.count) parent.add(mesh(this.L.build(), leaf, { cast: false, name: 'overgrowth' }));
  }
}
