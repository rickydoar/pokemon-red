import * as THREE from 'three';

// Sculpted props for the storm pack, in the layout the brawl prop material reads.
const TAU = Math.PI * 2;
const cache = {};
const once = (k, f) => (cache[k] ||= f());
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const c01 = (v) => Math.min(1, Math.max(0, v));

class Build {
  constructor() { this.pos = []; this.nor = []; this.info = []; this.idx = []; }
  // Tube swept through `pts` in the XY plane. rad(t) -> [half height, half depth]. info(t, a) -> [accent, solid, shade].
  sweep(pts, rad, o = {}) {
    const cu = new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2] || 0)), false, 'centripetal');
    const nu = o.nu || 16, nv = o.nv || 20, base = this.pos.length / 3, Z = V(0, 0, 1);
    const cap0 = o.cap0 ?? 0.15, cap1 = o.cap1 ?? 0.15;
    const P = [], R = [];
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, c = cu.getPointAt(t), T = cu.getTangentAt(t), X = V().crossVectors(Z, T).normalize(), Y = V().crossVectors(T, X);
      let s = 1;
      if (cap0 && t < cap0) { const q = 1 - t / cap0; s = Math.sqrt(Math.max(0, 1 - q * q)); }
      if (cap1 && t > 1 - cap1) { const q = 1 - (1 - t) / cap1; s = Math.min(s, Math.sqrt(Math.max(0, 1 - q * q))); }
      const r = rad(t), [rx, ry] = Array.isArray(r) ? r : [r, r];
      for (let i = 0; i <= nu; i++) {
        const a = (i / nu) * TAU, ca = Math.cos(a), sa = Math.sin(a), bump = o.bump ? o.bump(t, a) : 1;
        P.push(c.clone().addScaledVector(X, ca * rx * s * bump).addScaledVector(Y, sa * ry * s * bump));
        R.push(V().addScaledVector(X, ca / Math.max(rx, 1e-3)).addScaledVector(Y, sa / Math.max(ry, 1e-3)).normalize());
        this.info.push(...(o.info ? o.info(t, a) : [o.acc || 0, 1, o.shade || 0]));
      }
    }
    const at = (i, j) => P[Math.min(nv, Math.max(0, j)) * (nu + 1) + ((i + nu) % nu)];
    const e1 = V(), e2 = V(), n = V();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = j * (nu + 1) + i;
      e1.subVectors(at(i + 1, j), at(i - 1, j)); e2.subVectors(at(i, j + 1), at(i, j - 1));
      n.crossVectors(e1, e2);
      if (n.lengthSq() < 1e-12) n.copy(cu.getTangentAt(j / nv)).multiplyScalar(j ? 1 : -1);
      else { n.normalize(); if (n.dot(R[k]) < 0) n.negate(); }
      this.pos.push(P[k].x, P[k].y, P[k].z); this.nor.push(n.x, n.y, n.z);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const q = base + j * (nu + 1) + i, r = q + nu + 1;
      this.idx.push(q, q + 1, r, q + 1, r + 1, r);
    }
    return this;
  }
  blob(c, r, o = {}) {
    const [x, y, z = 0] = c;
    return this.sweep([[x - r[0], y, z], [x + r[0], y, z]], (t) => { const s = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)); return [r[1] * s, r[2] * s]; }, { cap0: 0, cap1: 0, nu: 12, nv: 10, ...o });
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 3));
    g.setIndex(this.idx);
    return g;
  }
}

// A crab's crusher claw. The wrist is at the origin and the pincers reach toward +X, about 2.6 long.
// The movable finger is a separate piece hinged at HINGE.
export const HINGE = [1.15, -0.25];
const tipAcc = (from) => (t, a) => [c01((t - from) * 6), 1, Math.cos(a) < -0.3 ? -0.12 : 0.05];

export const SG = {
  claw: () => once('claw', () => {
    const b = new Build();
    // forearm trailing away
    b.sweep([[-1.5, -0.25], [-0.8, -0.12], [-0.1, 0]], (t) => [0.16 + t * 0.14, 0.14 + t * 0.12], { cap0: 0.1, info: (t) => [0, c01(t * 1.6), 0] });
    b.blob([-0.05, 0], [0.22, 0.36, 0.32], { shade: -0.15 });
    // swollen palm
    b.sweep([[0, 0], [0.55, 0.08], [1.1, 0.06], [1.5, 0.05]], (t) => { const s = 0.3 + 0.36 * Math.sin(Math.min(1, t * 0.85 + 0.1) * Math.PI * 0.85); return [s, s * 0.78]; }, { cap0: 0.2, cap1: 0.3, nu: 22, nv: 24, info: (t, a) => [0, 1, Math.cos(a) * 0.12] });
    // fixed upper finger
    b.sweep([[1.0, 0.3], [1.7, 0.55], [2.35, 0.42], [2.8, 0.0]], (t) => { const r = 0.34 * (1 - t) ** 0.75 + 0.015; return [r, r * 0.8]; }, { cap0: 0.15, cap1: 0, nv: 22, info: tipAcc(0.62) });
    for (const [x, y, s] of [[1.75, 0.3, 0.1], [2.05, 0.32, 0.085], [2.33, 0.26, 0.07]]) b.blob([x, y], [s, s * 1.1, s * 0.8], { acc: 1 });
    // spines along the back
    for (const [x, y, s] of [[0.45, 0.5, 0.8], [0.85, 0.62, 1], [1.3, 0.68, 0.9], [1.8, 0.74, 0.7]]) b.sweep([[x, y - 0.1], [x + 0.08 * s, y + 0.1 * s], [x + 0.2 * s, y + 0.24 * s]], (t) => 0.13 * s * (1 - t) + 0.01, { cap0: 0, cap1: 0, nu: 8, nv: 6, acc: 0.7 });
    return b.done();
  }),
  finger: () => once('finger', () => {
    const b = new Build();
    b.sweep([[-0.15, 0], [0.55, -0.2], [1.15, -0.12], [1.55, 0.18]], (t) => { const r = 0.27 * (1 - t) ** 0.75 + 0.015; return [r, r * 0.8]; }, { cap0: 0.15, cap1: 0, nv: 20, info: (t) => [c01((t - 0.6) * 6), 1, -0.05] });
    for (const [x, y, s] of [[0.6, -0.02, 0.09], [0.92, -0.02, 0.075], [1.2, 0.04, 0.06]]) b.blob([x, y], [s, s * 1.1, s * 0.8], { acc: 1 });
    return b.done();
  }),
};
