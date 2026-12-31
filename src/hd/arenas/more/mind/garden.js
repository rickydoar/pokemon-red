import { rng, clamp, lerp, smooth } from '../../../../core.js';
import { Leaves, SolidGeo, tube, canopy, leafMaterial, barkMaterial, mesh, V, TAU, dirA, lin, mixc, T, MAPLE, count } from '../../wild/kit.js';
import { vines, fern } from '../../wild/trees.js';

// Night garden: cloud-pruned pines, maples, bamboo and wisteria on the shared foliage shading.

const PALS = [
  [0x14283e, 0x1e4450, 0x2f6a62, 0x6aa08a, 0x4a8a80], // 1 pine
  [0x3a1a48, 0x7a2450, 0xc03a50, 0xf07a78, 0xe05a60], // 2 maple
  [0x16343e, 0x2a5a50, 0x4c8a5a, 0x9cc080, 0x7aa860], // 3 bamboo
  [0x3a2a78, 0x6a48b8, 0xa080e8, 0xd8c0ff, 0xc090f0], // 4 wisteria
  [0x5a3a78, 0xa86aa8, 0xe8a0c8, 0xffd8e8, 0xf0b0d0], // 5 blossom
];
const BARK = lin(0x6e5a60);

export class Garden {
  constructor(seed = 4) { this.W = new SolidGeo(); this.L = new Leaves(); this.R = rng(seed); }
  rnd(a, b) { return a + (b - a) * this.R(); }

  /** Gnarled pine leaning along `dir` (radians), with flat layered pads. */
  pine(x, y, z, s, dir, { lean = 1, pal = 1, kind, far = false, pads = 6 } = {}) {
    const o = V(x, y, z), D = dirA(dir), S = dirA(dir + 1.5708), R = this.R;
    const P = (f, sd, h) => o.clone().addScaledVector(D, f * s * lean).addScaledVector(S, sd * s).add(V(0, h * s, 0));
    const sway = (p) => 0.12 * clamp((p.y - y) / (8 * s), 0, 1);
    const attr = (t, p) => [sway(p), lerp(1, 0.7, smooth(2, 7, (p.y - y) / s)), 0.3 * smooth(2, 0, (p.y - y) / s), 0];
    const trunk = [P(0, 0, -1), P(0, 0, 0.8), P(0.8, 0.4, 2.2), P(0.6, -0.3, 3.6), P(2.0, 0, 5.0), P(3.2, 0.3, 6.6), P(3.6, 0, 7.6)];
    const c = tube(this.W, trunk, (t) => s * lerp(0.55, 0.14, t) * (1 + 0.6 * smooth(0.2, 0, t)), { seg: far ? 7 : 16, sides: far ? 6 : 10, col: BARK, attr, twist: 1.5, seed: R() });
    const lobes = [{ c: P(3.6, 0, 8), r: V(2.4 * s, 0.9 * s, 2.4 * s), pal }];
    for (let i = 0; i < pads; i++) {
      const t = 0.42 + (i / pads) * 0.5, st = c.getPointAt(t), a = dir + (i % 2 ? 1 : -1) * this.rnd(0.3, 1.9) * (i === 1 ? 0.2 : 1);
      const len = s * this.rnd(2.4, 3.8) * (1.25 - t * 0.5), d = dirA(a);
      const end = st.clone().addScaledVector(d, len).add(V(0, this.rnd(-0.3, 0.8) * s, 0)), mid = st.clone().lerp(end, 0.5).add(V(0, -0.5 * s, 0));
      tube(this.W, [st, mid, end], (u) => s * lerp(0.22, 0.07, u), { seg: far ? 3 : 7, sides: far ? 4 : 6, col: BARK, attr });
      const r = s * this.rnd(1.5, 2.1);
      lobes.push({ c: end.clone().add(V(0, 0.3 * s, 0)), r: V(r, r * 0.42, r), pal });
      if (!far) lobes.push({ c: end.clone().addScaledVector(dirA(a + 1.2), r * 0.8), r: V(r * 0.65, r * 0.32, r * 0.65), pal });
    }
    canopy(this.L, lobes, R, { size: 1.3 * s, density: 1.1, sway, global: 0.3, minY: -0.6, aoMin: 0.45, far, ...(kind ? { kind } : {}) });
  }
  maple(x, y, z, s, dir, o = {}) { this.pine(x, y, z, s, dir, { lean: 0.5, pal: 2, kind: MAPLE, ...o }); }

  /** Clump of bamboo. */
  bamboo(x, y, z, n = 7, h = 11, spread = 1.6) {
    const lobes = [];
    for (let i = 0, m = count(n, 3); i < m; i++) {
      const a = this.R() * TAU, d = Math.sqrt(this.R()) * spread, H = h * this.rnd(0.7, 1.15), o = V(x + Math.cos(a) * d, y - 0.5, z + Math.sin(a) * d);
      const out = dirA(a).multiplyScalar(this.rnd(0.6, 2.2)), r = this.rnd(0.09, 0.14);
      const at = (t) => o.clone().addScaledVector(out, t * t).add(V(0, t * H, 0));
      const sw = (t) => t * t * 0.5, col = mixc(lin(0x4a7a58), lin(0x7a9a60), this.R());
      const nodes = Math.round(H / 1.1);
      tube(this.W, [at(0), at(0.33), at(0.66), at(1)], (t) => r * (1 - t * 0.6) * (1 + 0.25 * (Math.abs(((t * nodes) % 1) - 0.5) > 0.42 ? 1 : 0)), { seg: nodes * 3, sides: 5, col, attr: (t) => [sw(t), lerp(0.7, 1, t), 0, 0] });
      for (let k = 0; k < 4; k++) {
        const t = 0.5 + k * 0.15, b = this.R() * TAU, c = at(t).addScaledVector(dirA(b), 0.7);
        lobes.push({ c, r: V(1.1, 0.6, 1.1), pal: 3 });
      }
    }
    for (let i = 0; i < lobes.length; i += 4) canopy(this.L, lobes.slice(i, i + 4), this.R, { size: 1.5, density: 0.55, sway: (p) => 0.5 * clamp((p.y - y) / h, 0, 1) ** 2, minY: -0.7, aoMin: 0.5, kind: { tiles: [T.tuft, T.broad], dense: T.broad, far: T.far, sprig: T.tuft } });
  }

  shrub(x, y, z, s = 1, pal = 1) {
    const lobes = [{ c: V(x, y + 0.5 * s, z), r: V(1.1 * s, 0.7 * s, 1.1 * s), pal }, { c: V(x + 0.8 * s, y + 0.35 * s, z + 0.3 * s), r: V(0.7 * s, 0.5 * s, 0.7 * s), pal }];
    canopy(this.L, lobes, this.R, { size: 0.8 * s, density: 1, sway: () => 0.04, minY: -0.5, aoMin: 0.5 });
  }
  fern(x, y, z, s = 1) { fern(this.L, this.R, x, y, z, s, 3, 8); }

  /** Hanging wisteria racemes between two points. */
  wisteria(a, b, n, len = 2.5, facing) {
    const A = V(...a), B = V(...b), F = facing ? V(...facing) : V(-a[0], 0, -a[2]).normalize(), lobes = [];
    for (let i = 0; i < n; i++) {
      const p = A.clone().lerp(B, (i + this.R() * 0.8) / n), l = len * this.rnd(0.5, 1.2);
      vines(this.L, this.R, p, 1.3, l, F, 4, T.vine);
      // a tapering cluster of florets gives each raceme volume
      this.L.pal = 4;
      for (let k = 0; k < 5; k++) { const t = k / 5; this.L.card(p.clone().add(V(this.rnd(-0.2, 0.2), -l * t * 0.8, this.rnd(-0.2, 0.2))), F.clone().setY(0.4).normalize(), lerp(0.9, 0.35, t), this.R() * TAU, T.tuft, { ph: this.R(), sw: 0.1 + t * 0.3, ao: 1, bias: 0.1 + t * 0.2 }); }
      if (i % 3 === 0) lobes.push({ c: p.clone().add(V(0, 0.2, 0)), r: V(1.3, 0.5, 0.9), pal: i % 2 ? 4 : 3 });
    }
    if (lobes.length) canopy(this.L, lobes, this.R, { size: 1.1, density: 0.8, sway: () => 0.08, aoMin: 0.6 });
  }

  build({ lift = 1.3 } = {}) {
    const leaf = leafMaterial(PALS, { wind: 0.8, shadow: 0.3, offset: 1.5, lift, shadeTint: [1.1, 1.1, 1.3], trans: [0.8, 0.9, 1.2] });
    const bark = barkMaterial({ moss: [0x2a5a50, 0x4a7a60], lift: 0.5, amb: 1.3 });
    return [mesh(this.W.build(), bark, { cast: false, receive: false, name: 'garden-wood' }), mesh(this.L.build(), leaf, { cast: false, receive: false, name: 'garden-leaf' })];
  }
}
