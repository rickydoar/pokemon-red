import * as THREE from 'three';

// Builds explicit meshes for leaves, spikes, gems, plates and sheets.
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const lerp = (a, b, t) => a + (b - a) * t;

class Out {
  constructor(P, range) { this.P = P; this.range = range; this.pos = []; this.nor = []; this.si = []; this.sw = []; this.paint = []; this.idx = []; this.ao = []; }
  get n() { return this.pos.length / 3; }
  v(p, n, t = 0, m2 = 1, m3 = 1, ao = 1) {
    const P = this.P, B = P.bones;
    this.pos.push(p.x * P.mir, p.y, p.z); this.nor.push(n.x * P.mir, n.y, n.z); this.ao.push(ao * (P.ao ?? 1));
    if (B.length === 1) { this.si.push(B[0], 0, 0, 0); this.sw.push(255, 0, 0, 0); }
    else { const f = Math.max(0, Math.min(B.length - 1.0001, t * B.length - 0.5)), i = Math.floor(f), w = Math.round((f - i) * 255); this.si.push(B[i], B[i + 1], 0, 0); this.sw.push(255 - w, w, 0, 0); }
    this.paint.push(m2, m3);
    return this.n - 1;
  }
  tri(a, b, c) { if (this.P.mir < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
}

function path(P) {
  if (P.pts) return new THREE.CatmullRomCurve3(P.pts.map(V), false, 'centripetal');
  const a = V(P.a), b = V(P.b), m = a.clone().lerp(b, 0.5); if (P.bend) m.add(V(P.bend).multiplyScalar(2));
  return new THREE.QuadraticBezierCurve3(a, m, b);
}
function frame(T, up) { let s = new THREE.Vector3().crossVectors(up, T); if (s.lengthSq() < 1e-6) s.set(1, 0, 0).cross(T); s.normalize(); return [s, new THREE.Vector3().crossVectors(T, s)]; }

const PROFILES = {
  leaf: (t) => Math.sin(Math.PI * Math.pow(t, 0.8)) ** 0.8,
  feather: (t) => Math.min(1, t * 5) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.55) / 0.45) ** 2)),
  petal: (t) => Math.sqrt(Math.max(0, 1 - ((t - 0.6) / (t < 0.6 ? 0.75 : 0.4)) ** 2)),
  blade: (t) => (1 - t) ** 0.8 * Math.min(1, 0.6 + t * 4),
  fin: (t) => 0.25 + 0.75 * t,
  round: (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
};

// Closed lens-shaped sweep. width(t), thick(t).
function sweep(O, P, c, width, thick, nu, nv, up, marks) {
  const rows = [];
  let prevUp = up.clone();
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, C = c.getPoint(t), T = c.getTangent(Math.min(0.999, t));
    let [S, N] = frame(T, prevUp); prevUp = N.clone();
    if (P.twist) { const q = new THREE.Quaternion().setFromAxisAngle(T, P.twist * t); S.applyQuaternion(q); N.applyQuaternion(q); }
    const w = Math.max(width(t), 1e-4), h = Math.max(thick(t), 1e-4), row = [];
    const dw = (width(Math.min(1, t + 0.02)) - width(Math.max(0, t - 0.02))) / (0.04 * c.getLength());
    for (let i = 0; i < nu; i++) {
      const a = (i / nu) * Math.PI * 2, cu = Math.cos(a), sv = Math.sin(a);
      const ww = cu < 0 && P.asym ? w * P.asym : w;
      const p = C.clone().addScaledVector(S, cu * ww).addScaledVector(N, sv * h + (P.cup || 0) * cu * cu * w);
      const n = new THREE.Vector3().addScaledVector(S, cu / ww).addScaledVector(N, sv / h).normalize().addScaledVector(T, -Math.max(-2, Math.min(2, dw)) * 0.7).normalize();
      const [m2, m3] = marks(cu, t, sv);
      row.push(O.v(p, n, t, m2, m3));
    }
    rows.push(row);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = (i + 1) % nu; O.quad(rows[j][i], rows[j][k], rows[j + 1][k], rows[j + 1][i]); }
}

function marker(P) {
  const f = P.mark || ((u, v, s) => {
    let d = 1;
    if (P.tip !== undefined) d = Math.min(d, (1 - P.tip) - v);
    if (P.edge !== undefined) d = Math.min(d, (1 - P.edge) - Math.abs(u));
    if (P.under) d = Math.min(d, s * 0.3);
    if (P.vein) d = Math.min(d, Math.abs(u) - P.vein);
    if (P.inner !== undefined) d = Math.min(d, Math.max(Math.abs(u) - P.inner, -s * 0.3, v - 0.85));
    return d * 0.08;
  });
  const g = P.mark2 || (() => 1);
  return (u, v, s) => [P.layer2 >= 0 ? f(u, v, s) : 1, P.layer3 >= 0 ? g(u, v, s) : 1];
}

export function buildPart(P, range) {
  const O = new Out(P, range), marks = marker(P);
  if (P.kind === 'leaf') {
    const c = path(P), prof = typeof P.profile === 'function' ? P.profile : PROFILES[P.profile || 'leaf'];
    const W = (P.width || 0.1) / 2, H = (P.thick || 0.012) / 2;
    sweep(O, P, c, (t) => W * Math.max(0.02, prof(t)), (t) => H * (0.25 + 0.75 * Math.min(1, prof(t) * 1.5)), P.nu || 12, P.seg || 12, V(P.normal || [0, 1, 0]), marks);
  } else if (P.kind === 'spike') {
    const c = path(P), r1 = P.r1 ?? 0.0015, R = P.radii ? (t) => { const f = Math.min(P.radii.length - 1.0001, t * (P.radii.length - 1)), i = Math.floor(f); return lerp(P.radii[i], P.radii[i + 1], f - i); } : (t) => lerp(P.r, r1, Math.pow(t, P.pow || 1));
    const T0 = c.getTangent(0), up = V(P.normal || (Math.abs(T0.y) < 0.9 ? [0, 1, 0] : [0, 0, 1]));
    sweep(O, P, c, (t) => R(t) * (t >= 1 ? 0.05 : 1), (t) => R(t) * (P.flat || 1) * (t >= 1 ? 0.05 : 1), P.nu || 10, P.seg || 8, up, marks);
  } else if (P.kind === 'gem') {
    const g = P.facets ? new THREE.OctahedronGeometry(1, P.facets - 1) : new THREE.SphereGeometry(1, P.nu || 16, P.seg || 12);
    const q = new THREE.Quaternion(); if (P.dir) q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V(P.dir).normalize()); else if (P.rot) q.setFromEuler(new THREE.Euler(...P.rot, 'YXZ'));
    const pos = g.attributes.position, nor = g.attributes.normal, c = V(P.c), r = V(P.r);
    for (let i = 0; i < pos.count; i++) {
      const u = new THREE.Vector3().fromBufferAttribute(pos, i), n = new THREE.Vector3().fromBufferAttribute(nor, i).divide(r).normalize().applyQuaternion(q);
      const [m2, m3] = marks(u.x, u.y * 0.5 + 0.5, u.z);
      O.v(u.multiply(r).applyQuaternion(q).add(c), n, 0, m2, m3);
    }
    if (g.index) for (let i = 0; i < g.index.count; i += 3) O.tri(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2));
    else for (let i = 0; i < pos.count; i += 3) O.tri(i, i + 1, i + 2);
  } else if (P.kind === 'plate') {
    let pts = P.outline.map((p) => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const X = V(P.x || [1, 0, 0]).normalize(), Y = V(P.y || [0, 1, 0]).normalize(), Z = new THREE.Vector3().crossVectors(X, Y).normalize(), at = V(P.at || [0, 0, 0]), h = (P.thick || 0.02) / 2, bev = P.bevel ?? h * 0.6;
    const cen = pts.reduce((a, p) => a.add(p), new THREE.Vector2()).multiplyScalar(1 / pts.length);
    const W = (p, z) => at.clone().addScaledVector(X, p.x).addScaledVector(Y, p.y).addScaledVector(Z, z);
    const n = pts.length, en = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; const e1 = p.clone().sub(a).normalize(), e2 = b.clone().sub(p).normalize(); return new THREE.Vector2(e1.y + e2.y, -e1.x - e2.x).normalize(); });
    const inset = pts.map((p, i) => p.clone().addScaledVector(en[i], -bev));
    const tt = (p) => (P.along ? P.along(p.x, p.y) : 0);
    const mk = (p, s) => marks(p.x, p.y, s);
    const faces = THREE.ShapeUtils.triangulateShape(inset, []);
    for (const s of [1, -1]) {
      const N = Z.clone().multiplyScalar(s), base = O.n;
      for (const p of inset) O.v(W(p, s * h), N, tt(p), ...mk(p, s));
      for (const [a, b, c] of faces) s > 0 ? O.tri(base + a, base + b, base + c) : O.tri(base + a, base + c, base + b);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, e = pts[j].clone().sub(pts[i]).normalize(), N = X.clone().multiplyScalar(e.y).addScaledVector(Y, -e.x);
      const ring = [[inset, h, 1], [pts, h - bev, 0.3], [pts, -h + bev, -0.3], [inset, -h, -1]];
      for (let r = 0; r < 3; r++) {
        const mkv = (k, q) => O.v(W(ring[k][0][q], ring[k][1]), N.clone().addScaledVector(Z, ring[k][2]).normalize(), tt(pts[q]), ...mk(pts[q], 0));
        const a = mkv(r, i), b = mkv(r + 1, i), c = mkv(r + 1, j), d = mkv(r, j); O.quad(a, b, c, d);
      }
    }
    void cen;
  } else if (P.kind === 'sheet') {
    const nu = P.nu || 12, nv = P.seg || 12, f = (u, v) => V(P.fn(u, v)), e = 0.01;
    for (const s of [1, -1]) {
      const base = O.n;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, v = j / nv, p = f(u, v);
        const du = f(Math.min(1, u + e), v).sub(f(Math.max(0, u - e), v)), dv = f(u, Math.min(1, v + e)).sub(f(u, Math.max(0, v - e)));
        const n = du.cross(dv); if (n.lengthSq() < 1e-14) n.set(0, 1, 0); n.normalize().multiplyScalar(s);
        O.v(p.addScaledVector(n, (P.thick || 0.004) / 2), n, v, ...marks(u * 2 - 1, v, s));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; s > 0 ? O.quad(a, b, c, d) : O.quad(a, d, c, b); }
    }
  }
  return O;
}
