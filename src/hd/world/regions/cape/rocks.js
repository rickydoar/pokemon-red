import * as THREE from 'three';
import { SolidGeo, V, lin } from '../../../nature/geo.js';
import { getMaterials } from '../../../nature/materials.js';
import { rng, lerp, smooth } from '../../../../core.js';
import { Q, TAU } from './kit.js';
import { natureMesh } from './foliage.js';

// Chiseled rock formations for islets, sea stacks and the falls,
// drawn with the same material as the boulders around them.
const STONE = [0xaaa08c, 0xa29c90, 0xb4a68e, 0xa49c90].map(lin);

function clip(faces, n, d) {
  const out = [], cap = [];
  for (const f of faces) {
    const r = [];
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], da = a.dot(n) - d, db = b.dot(n) - d;
      if (da <= 0) r.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = a.clone().lerp(b, da / (da - db)); r.push(p); cap.push(p); }
    }
    if (r.length >= 3) out.push(r);
  }
  const u = []; for (const p of cap) if (!u.some((q) => q.distanceToSquared(p) < 1e-8)) u.push(p);
  if (u.length >= 3) {
    const c = mid(u), x = u[0].clone().sub(c).normalize(), y = n.clone().cross(x);
    const ang = (p) => { const q = p.clone().sub(c); return Math.atan2(q.dot(y), q.dot(x)); };
    u.sort((p, q) => ang(p) - ang(q)); out.push(u);
  }
  return out;
}
const mid = (f) => f.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / f.length);
function fnorm(f) { const n = V(); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); } return n.normalize(); }

/** Unit stone: radius about 1, y from -1 to 1. */
function shape(seed, { taper, top, tilt, cuts, sides }) {
  const R = rng(seed), c = (x, y, z) => V(x * 3, y * 3, z * 3);
  let f = [[c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)], [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)],
    [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)], [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)]];
  const P = (x, y, z, k) => { const n = V(x, y, z).normalize(); f = clip(f, n, lerp(1, Math.abs(n.x) + Math.abs(n.y) + Math.abs(n.z), 0.4) * k); };
  f = clip(f, V((R() - 0.5) * tilt, 1, (R() - 0.5) * tilt).normalize(), top);
  f = clip(f, V(0, -1, 0), 1);
  const a0 = R() * 6;
  for (let i = 0; i < sides; i++) { const a = a0 + (i / sides) * TAU + (R() - 0.5) * 0.5; f = clip(f, V(Math.cos(a), taper + (R() - 0.5) * 0.25, Math.sin(a)).normalize(), 0.85 + R() * 0.2); }
  for (let i = 0; i < cuts; i++) { const a = a0 + (i / cuts) * TAU + (R() - 0.5) * 0.9; P(Math.cos(a), 0.7 + R() * 1.2, Math.sin(a), 0.8 + R() * 0.12); }
  for (let i = 0; i < 2; i++) { const a = R() * 6; P(Math.cos(a), -0.6, Math.sin(a), 1.0); }
  // normalize to the unit box
  const bb = new THREE.Box3(); for (const q of f) for (const p of q) bb.expandByPoint(p);
  const ctr = bb.getCenter(V()), hs = bb.getSize(V()).multiplyScalar(0.5);
  return f.map((q) => { const pts = q.map((p) => p.clone().sub(ctr).divide(hs)); return { pts, c: mid(pts), n: fnorm(pts) }; });
}
let SHAPES;
const shapes = () => (SHAPES ||= {
  round: [0, 1, 2].map((i) => shape(70 + i, { taper: 0.12, top: 0.8, tilt: 0.5, cuts: 6, sides: 6 })),
  tall: [0, 1, 2].map((i) => shape(90 + i, { taper: 0.22, top: 0.85, tilt: 0.45, cuts: 6, sides: 6 })),
  slab: [0, 1].map((i) => shape(110 + i, { taper: 0.15, top: 0.7, tilt: 0.25, cuts: 5, sides: 6 })),
  table: [shape(130, { taper: 0.2, top: 0.55, tilt: 0.02, cuts: 8, sides: 9 })],
});

export class Rocks {
  constructor(wy) { this.parts = [new SolidGeo(), new SolidGeo()]; this.R = rng(909); this.wy = wy; }
  rnd(a, b) { return a + (b - a) * this.R(); }

  /** One stone spanning y0..y1 with radius r. Returns its top height. */
  block(x, z, y0, y1, r, { kind, sx = 1, sz = 1, ry = this.R() * TAU, moss = 0.4, tilt = 0.12, lean = 0, ground = this.wy } = {}) {
    const h = y1 - y0, S = shapes()[kind || (h > r * 2.6 ? 'tall' : h < r * 1.3 ? 'slab' : 'round')], F = S[(this.R() * S.length) | 0];
    const G = this.parts[x < 300 ? 0 : 1], col = STONE[(this.R() * 4) | 0], k = this.rnd(0.95, 1.05);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.rnd(-tilt, tilt), ry, this.rnd(-tilt, tilt) + lean, 'YXZ'));
    const M = new THREE.Matrix4().compose(V(x, (y0 + y1) / 2, z), q, V(r * sx, h / 2, r * sz)), NM = new THREE.Matrix3().getNormalMatrix(M);
    const span = Math.max(1.2, Math.min(5, h * 0.5)), bev = Q < 0.6 || r < 1.6 ? 0 : Math.min(0.2, 0.06 + 0.12 / r);
    const put = (p, n, e, tint, m) => {
      const w = p.clone().applyMatrix4(M), wet = smooth(this.wy + 1.0, this.wy - 0.1, w.y);
      const ao = lerp(0.35, 1, smooth(ground - 0.3, ground + span, w.y));
      return G.v(w, n.clone().applyMatrix3(NM).normalize(), 0, 0, col.map((v, i) => v * k * tint * (1 - wet * (0.4 - i * 0.05))), [e, ao, moss, m]);
    };
    F.forEach((f, fi) => {
      if (f.n.y < -0.9) return;
      const wn = f.n.clone().applyMatrix3(NM).normalize(), tint = 0.92 + ((fi * 0.618) % 1) * 0.16, n = f.pts.length;
      const m = (p) => Math.max(0, Math.min(1, wn.y * 0.9 + 0.1 + (p.y - 0.5) * 0.3));
      const ci = put(f.c.clone().addScaledVector(f.n, 0.03), f.n, 0, tint, m(f.c));
      const ins = f.pts.map((p) => p.clone().lerp(f.c, bev));
      const vi = ins.map((p) => put(p, f.n, 0, tint, m(p)));
      for (let i = 0; i < n; i++) G.i.push(ci, vi[i], vi[(i + 1) % n]);
      if (!bev) return;
      // each face carries half of the bevel out to the shared edge
      const bi = ins.map((p) => put(p, f.n, 1, 1.02, m(p)));
      const oi = f.pts.map((p) => put(p, f.n.clone().add(p.clone().normalize()).normalize(), 1, 1.02, m(p)));
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; G.i.push(bi[i], oi[i], oi[j], bi[i], oi[j], bi[j]); }
    });
    return y1;
  }

  /** A cluster: a broad core shouldered by lower stones. Returns the top height at the center. */
  stack(x, z, r, h, { n = 6, moss = 0.45, sx = 1, sz = 1, spread = 0.7 } = {}) {
    const y0 = this.wy - Math.max(1.5, h * 0.25), top = this.wy + h;
    this.block(x, z, y0, top, r * 0.85, { kind: h > r * 1.8 ? 'tall' : 'slab', sx, sz, moss, tilt: 0.04 });
    for (let i = 0; i < n; i++) {
      const a = ((i + this.rnd(-0.35, 0.35)) / n) * TAU, d = r * spread * this.rnd(0.8, 1.15), hh = h * this.rnd(0.2, 0.7);
      this.block(x + Math.cos(a) * d * sx, z + Math.sin(a) * d * sz, y0, this.wy + hh, r * this.rnd(0.4, 0.6), { moss, tilt: 0.15 });
    }
    for (let i = 0; i < Math.ceil(n * 0.6); i++) {
      const a = this.R() * TAU, d = r * this.rnd(1.15, 1.45), s = r * this.rnd(0.15, 0.28) + 0.4;
      this.block(x + Math.cos(a) * d * sx, z + Math.sin(a) * d * sz, this.wy - s, this.wy + s * this.rnd(0.6, 1.1), s, { moss: moss * 0.7, tilt: 0.25 });
    }
    return top;
  }

  build() {
    return this.parts.filter((G) => G.count).map((G) => natureMesh(G.build(), getMaterials().rock, null, [0.3, 1, 0, 0], 'cape-rocks'));
  }
}
