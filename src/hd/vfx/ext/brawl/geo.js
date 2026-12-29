import * as THREE from 'three';

// Smooth sculpted props for the brawl moves, built once and cached.
const TAU = Math.PI * 2;
const cache = {};
const once = (k, f) => (cache[k] ||= f());
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

class Build {
  constructor() { this.pos = []; this.nor = []; this.info = []; this.idx = []; }
  // Closed-around grid. fn(u, v) -> [x, y, z]. info(p, u, v) -> [accent, solid, shade].
  surf(nu, nv, fn, o = {}) {
    const base = this.pos.length / 3, P = [], m = o.m;
    const tmp = V();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv; tmp.set(...fn(u, v)); if (m) tmp.applyMatrix4(m);
      P.push(tmp.x, tmp.y, tmp.z);
      const inf = o.info ? o.info(tmp, u, v) : [o.acc || 0, 1, o.shade || 0];
      this.info.push(inf[0], inf[1], inf[2]);
    }
    const at = (i, j, out) => { const k = (j * (nu + 1) + i) * 3; return out.set(P[k], P[k + 1], P[k + 2]); };
    const a = V(), b = V(), c = V(), d = V(), n = V(), ctr = V();
    for (let i = 0; i < P.length; i += 3) ctr.x += P[i], ctr.y += P[i + 1], ctr.z += P[i + 2];
    ctr.multiplyScalar(3 / P.length);
    const N = [];
    let vote = 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const jj = Math.min(nv - 1, Math.max(1, j));
      at((i + 1) % nu, j === 0 || j === nv ? jj : j, a); at((i + nu - 1) % nu, j === 0 || j === nv ? jj : j, b);
      at(i, Math.min(nv, j + 1), c); at(i, Math.max(0, j - 1), d);
      n.crossVectors(a.sub(b), c.sub(d));
      if (n.lengthSq() < 1e-14) n.subVectors(at(i, j, a), ctr);
      n.normalize();
      if (j === jj) vote += n.dot(at(i, j, a).sub(ctr));
      N.push(n.x, n.y, n.z);
    }
    const flip = o.flip ?? vote < 0;
    if (flip) for (let i = 0; i < N.length; i++) N[i] = -N[i];
    // weld poles
    for (const j of [0, nv]) {
      at(0, j, a); at(Math.floor(nu / 2), j, b);
      if (a.distanceTo(b) < 1e-4) {
        n.set(0, 0, 0); for (let i = 0; i < nu; i++) { const k = (j * (nu + 1) + i) * 3; n.x += N[k]; n.y += N[k + 1]; n.z += N[k + 2]; }
        n.normalize(); for (let i = 0; i <= nu; i++) { const k = (j * (nu + 1) + i) * 3; N[k] = n.x; N[k + 1] = n.y; N[k + 2] = n.z; }
      }
    }
    for (let i = 0; i < P.length; i++) { this.pos.push(P[i]); this.nor.push(N[i]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const q = base + j * (nu + 1) + i, r = q + nu + 1;
      if (flip) this.idx.push(q, r, q + 1, q + 1, r, r + 1); else this.idx.push(q, q + 1, r, q + 1, r + 1, r);
    }
    return this;
  }
  // Superellipsoid. e < 1 squares it off.
  blob(c, r, o = {}) {
    const e = o.e ?? 1, m = new THREE.Matrix4().compose(V(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), V(1, 1, 1));
    const [nu, nv] = o.seg || [20, 14];
    return this.surf(nu, nv, (u, v) => {
      const th = u * TAU, ph = (v - 0.5) * Math.PI, cp = spow(Math.cos(ph), e);
      let p = [cp * spow(Math.cos(th), o.e2 ?? e) * r[0], spow(Math.sin(ph), e) * r[1], cp * spow(Math.sin(th), o.e2 ?? e) * r[2]];
      if (o.warp) p = o.warp(p, u, v);
      return p;
    }, { ...o, m });
  }
  // Tube swept through points. rad(t) -> r or [rx, ry]. Ends are capped round.
  sweep(pts, rad, o = {}) {
    const cu = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
    const L = cu.getLength(), nv = o.nv || 16, nu = o.nu || 12;
    const ref = V(...(o.ref || [0, 0, 1]));
    const R = (t) => { const r = typeof rad === 'number' ? rad : rad(t); return Array.isArray(r) ? r : [r, r]; };
    const cap0 = o.cap0 ?? Math.min(0.3, R(0)[0] / L), cap1 = o.cap1 ?? Math.min(0.3, R(1)[0] / L);
    const frames = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv, t = v;
      const c = cu.getPointAt(t), T = cu.getTangentAt(t);
      const X = V().crossVectors(ref, T); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize();
      const Y = V().crossVectors(T, X);
      let s = 1;
      if (cap0 > 0 && v < cap0) { const q = 1 - v / cap0; s = Math.sqrt(Math.max(0, 1 - q * q)); }
      if (cap1 > 0 && v > 1 - cap1) { const q = 1 - (1 - v) / cap1; s = Math.min(s, Math.sqrt(Math.max(0, 1 - q * q))); }
      frames.push({ c, X, Y, r: R(t), s });
    }
    const e = o.e ?? 1;
    return this.surf(nu, nv, (u, v) => {
      const F = frames[Math.round(v * nv)], a = u * TAU;
      const x = spow(Math.cos(a), e) * F.r[0] * F.s, y = spow(Math.sin(a), e) * F.r[1] * F.s;
      return [F.c.x + F.X.x * x + F.Y.x * y, F.c.y + F.X.y * x + F.Y.y * y, F.c.z + F.X.z * x + F.Y.z * y];
    }, o);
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

// The same prop mirrored through its XY plane, so it shows the same face when pointing the other way.
const mirrored = new Map();
export function mirror(g) {
  let m = mirrored.get(g);
  if (m) return m;
  m = g.clone();
  for (const k of ['position', 'normal']) { const a = m.attributes[k]; for (let i = 0; i < a.count; i++) a.setZ(i, -a.getZ(i)); }
  const ix = m.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  mirrored.set(g, m); return m;
}

// Limb trailing off: fades to nothing toward `to` along an axis.
const fadeAlong = (axis, from, to, acc = 0) => (p) => [acc, clamp01((p[axis] - to) / (from - to)), 0];

// Piecewise smooth curve through [[t, value], ...].
const curve = (pts) => (t) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) {
    const [a, va] = pts[i - 1], [b, vb] = pts[i], p0 = pts[i - 2] || pts[i - 1], p3 = pts[i + 1] || pts[i];
    const u = (t - a) / (b - a), h = b - a;
    const m0 = i > 1 ? ((vb - p0[1]) / (b - p0[0])) * h : 0, m1 = i < pts.length - 1 ? ((p3[1] - va) / (p3[0] - a)) * h : 0;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * va + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * vb + (u3 - u2) * m1;
  }
  return pts[pts.length - 1][1];
};

// Curved fang hanging down from the origin, length 1.
function fang(b, x, y, z, len, w, bend = 0, o = {}) {
  return b.sweep([[x, y + 0.05, z], [x + bend * 0.2, y - len * 0.45, z + 0.04 * len], [x + bend, y - len, z - 0.05 * len]], (t) => [w * (1 - t) ** 0.75 + 0.004, w * 0.75 * (1 - t) ** 0.8 + 0.004], { acc: 1, cap0: 0.08, cap1: 0, nv: 10, nu: 10, ...o });
}
// Broad chisel incisor hanging from (x, y).
function incisor(b, x, y, w, h, d, tilt = 0) {
  return b.blob([x, y - h * 0.5, 0], [w * 0.5, h * 0.5, d * 0.5], { e: 0.55, e2: 0.7, acc: 1, seg: [16, 12], rot: [0, 0, tilt], warp: ([px, py, pz]) => {
    const t = clamp01(0.5 - py / h); // 0 root, 1 edge
    return [px * (0.72 + 0.34 * Math.sin(t * 2.2)), py, pz * (1 - t * 0.6) + Math.sin(t * 2.6) * d * 0.4];
  }, info: (p) => [1, 1, -0.45 * clamp01(1 - (y - p.y) / (h * 0.45))] });
}

export const G = {
  // Upper jaw of a full maw, about 2.4 wide, teeth hanging below y=0.
  jaw: () => once('jaw', () => {
    const b = new Build();
    const arc = (x) => -0.42 * (x / 1.2) ** 2;
    const pts = []; for (let i = 0; i <= 8; i++) { const x = -1.25 + (i / 8) * 2.5; pts.push([x, arc(x) + 0.08, -0.25 * (x / 1.2) ** 2]); }
    b.sweep(pts, (t) => { const s = Math.sin(Math.PI * t); return [0.06 + 0.13 * s, 0.06 + 0.1 * s]; }, { nv: 28, nu: 12 });
    for (const s of [-1, 1]) {
      incisor(b, s * 0.2, 0.1, 0.38, 0.78, 0.2, s * 0.03);
      fang(b, s * 0.56, arc(0.56) + 0.05, -0.05, 0.72, 0.15, -s * 0.1);
      fang(b, s * 0.84, arc(0.84) + 0.05, -0.12, 0.46, 0.12, -s * 0.08);
      fang(b, s * 1.06, arc(1.06) + 0.05, -0.19, 0.3, 0.1, -s * 0.06);
    }
    return b.done();
  }),
  // The great incisors of Super Fang, hanging from y=0 to y=-1.5.
  greatFangs: () => once('greatFangs', () => {
    const b = new Build();
    for (const s of [-1, 1]) {
      b.blob([s * 0.4, -0.72, 0], [0.39, 0.76, 0.3], { e: 0.55, e2: 0.75, seg: [24, 20], warp: ([px, py, pz]) => {
        const t = clamp01(0.5 - py / 1.52), outer = clamp01(0.5 + (px * s) / 0.78);
        // chisel edge slanting down toward the middle
        const y = py + Math.max(0, t - 0.45) * 1.8 * outer * outer * 0.5;
        return [px * (0.78 + 0.26 * Math.sin(t * 2.3)), y, pz * (1 - t * 0.7) + Math.sin(t * 2.8) * 0.22];
      }, info: (p) => [1, 1, -0.6 * clamp01(1 + p.y / 0.7) - 0.25 * clamp01((Math.abs(p.x) - 0.45) / 0.35)] });
      fang(b, s * 1.0, -0.12, -0.12, 0.75, 0.17, -s * 0.14, { nv: 12, nu: 12 });
    }
    const pts = []; for (let i = 0; i <= 8; i++) { const x = -1.45 + (i / 8) * 2.9; pts.push([x, 0.1 - 0.45 * (x / 1.4) ** 2, -0.3 * (x / 1.4) ** 2]); }
    b.sweep(pts, (t) => { const s = Math.sin(Math.PI * t); return [0.04 + 0.22 * s, 0.05 + 0.24 * s]; }, { nv: 28, nu: 14 });
    return b.done();
  }),
  // Beak pointing down +Z with its tip at the origin, trailing a crest of energy plumes.
  beak: () => once('beak', () => {
    const b = new Build(), up = [0, 1, 0];
    const solid = (acc, shade) => (p, u, v) => [acc, clamp01(v * 4 + 0.2), shade];
    b.sweep([[0, 0.16, -1.5], [0, 0.22, -0.95], [0, 0.12, -0.42], [0, -0.12, 0]], (t) => { const k = (1 - t) ** 0.75; return [0.36 * k + 0.006, 0.36 * k + 0.006]; }, { ref: up, cap0: 0.12, cap1: 0, nv: 22, nu: 18, info: solid(1, 0) });
    b.sweep([[0, -0.26, -1.45], [0, -0.24, -0.9], [0, -0.14, -0.3]], (t) => { const k = (1 - t) ** 0.85; return [0.3 * k + 0.006, 0.17 * k + 0.006]; }, { ref: up, cap0: 0.12, cap1: 0, nv: 14, nu: 14, info: solid(1, -0.55) });
    // nostrils
    for (const s of [-1, 1]) b.blob([s * 0.27, 0.27, -1.02], [0.04, 0.045, 0.1], { seg: [8, 6], rot: [0.1, s * 0.25, 0], shade: -1.2, acc: 0.3 });
    // plumes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.5, c = Math.cos(a), s = Math.sin(a), L = i % 2 ? 0.7 : 0.95;
      b.sweep([[c * 0.2, s * 0.24, -1.25], [c * 0.36, s * 0.44, -1.25 - L * 0.45], [c * 0.4, s * 0.5, -1.25 - L]], (t) => { const w = Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)); return [0.15 * w + 0.01, 0.07 * w + 0.01]; }, { ref: [c, s, 0], nv: 10, nu: 8, cap0: 0.1, cap1: 0.2, info: (p, u, v) => [0, clamp01(1.6 - v * 1.3), 0] });
    }
    return b.done();
  }),
  // Open chopping hand. Fingers point +X, the little-finger edge faces -Y, palm faces +Z.
  hand: () => once('hand', () => {
    const b = new Build();
    b.blob([0.0, 0, 0], [0.46, 0.4, 0.16], { e: 0.7, warp: ([x, y, z]) => [x, y * (1 + x * 0.35), z] });
    b.blob([0.02, -0.27, 0.02], [0.4, 0.15, 0.15], { seg: [18, 10], shade: -0.1 }); // heel of the hand, the striking edge
    const L = [0.5, 0.66, 0.74, 0.66];
    for (let i = 0; i < 4; i++) {
      const y = -0.29 + i * 0.195, fan = (i - 1.2) * 0.035;
      b.sweep([[0.22, y, 0], [0.34 + L[i] * 0.5, y + fan * 0.4, 0.01], [0.36 + L[i], y + fan, 0.03]], (t) => { const j = 1 + 0.06 * Math.sin(t * 9); return [(0.098 - t * 0.02) * j, 0.095 - t * 0.018]; },
        { nv: 16, nu: 12, info: (p, u) => { const edge = Math.abs(Math.cos(u * TAU)); return [0, 1, -0.5 * edge ** 4 + 0.1]; } });
    }
    b.blob([-0.12, 0.2, 0.1], [0.27, 0.18, 0.13], { seg: [14, 10], shade: 0.1 });
    b.sweep([[-0.14, 0.3, 0.08], [0.08, 0.48, 0.12], [0.38, 0.5, 0.14]], (t) => 0.125 - t * 0.035, { nv: 14, shade: 0.15 });
    b.sweep([[-0.3, 0, 0], [-0.8, 0.01, 0], [-1.5, 0.03, 0]], (t) => [0.27 * (1 - t * 0.5), 0.18 * (1 - t * 0.4)], { cap1: 0.1, info: fadeAlong('x', -0.6, -1.4) });
    b.blob([-0.44, 0, 0], [0.11, 0.31, 0.23], { e: 0.6, acc: 1 });
    return b.done();
  }),
  // Fist punching toward +X, knuckles at x≈0.5.
  fist: () => once('fist', () => {
    const b = new Build();
    b.blob([-0.04, 0, -0.02], [0.42, 0.45, 0.34], { e: 0.6 });
    for (let i = 0; i < 4; i++) {
      const y = -0.33 + i * 0.22, x = 0.34 - Math.abs(i - 2) * 0.025;
      b.blob([x, y, 0.06], [0.17, 0.118, 0.33], { e: 0.85, seg: [16, 12] });
      b.blob([x - 0.16, y, 0.3], [0.2, 0.11, 0.1], { e: 0.9, seg: [12, 8], shade: -0.15 });
    }
    b.sweep([[-0.22, 0.36, 0.22], [0.04, 0.4, 0.4], [0.2, 0.12, 0.44]], (t) => 0.14 - t * 0.025, { nv: 14, shade: 0.1 });
    b.blob([-0.47, 0, 0], [0.12, 0.38, 0.33], { e: 0.55, acc: 1 });
    b.sweep([[-0.45, 0, 0], [-1.0, 0, 0], [-1.7, 0, 0]], (t) => [0.32 * (1 - t * 0.45), 0.28 * (1 - t * 0.45)], { cap1: 0.1, info: fadeAlong('x', -0.7, -1.6) });
    return b.done();
  }),
  // Kicking leg in a chunky boot. The shin runs along +X to the ankle at the origin; toes point +Y, sole faces +X.
  foot: () => once('foot', () => {
    const b = new Build();
    // shin, calf swelling behind it, tapering away toward the knee
    b.sweep([[-1.7, -0.02, 0], [-1.1, -0.07, 0], [-0.55, -0.02, 0], [0.05, 0, 0]], (t) => { const c = Math.sin(Math.min(1, t * 1.1) * Math.PI); return [0.13 + 0.1 * c + 0.03 * t, 0.13 + 0.07 * c + 0.03 * t]; }, { cap0: 0.1, nv: 20, nu: 14, info: fadeAlong('x', -0.75, -1.6) });
    // boot shaft and rolled cuff
    b.sweep([[-0.62, 0, 0], [-0.3, 0, 0], [0.12, 0, 0]], (t) => [0.25 - 0.05 * Math.sin(t * Math.PI), 0.23 - 0.04 * Math.sin(t * Math.PI)], { cap0: 0.08, nv: 12, nu: 16 });
    b.blob([-0.6, 0, 0], [0.1, 0.3, 0.28], { e: 0.6, acc: 1, seg: [20, 10] });
    // foot lofted from heel to toe: flat sole, high instep, rounded toe box
    const sole = curve([[0, 0.3], [0.25, 0.32], [0.42, 0.3], [0.65, 0.32], [1, 0.28]]);
    const top = curve([[0, 0.0], [0.15, -0.12], [0.38, -0.16], [0.55, -0.04], [0.72, 0.04], [0.88, 0.04], [1, 0.1]]);
    const wid = curve([[0, 0.17], [0.2, 0.22], [0.45, 0.2], [0.72, 0.27], [1, 0.2]]);
    const Y0 = -0.34, Y1 = 0.84;
    const loft = (f0, f1, grow, o) => b.surf(20, 26, (u, v) => {
      const a = u * TAU, e = Math.min(1, v / 0.12, (1 - v) / 0.2), s = Math.sqrt(Math.max(0, 1 - (1 - e) ** 2));
      const S0 = sole(v), T0 = top(v), hi = S0 + (T0 - S0) * f0, lo = S0 + (T0 - S0) * f1;
      const cx = (hi + lo) / 2, rx = (hi - lo) / 2 + grow, rz = wid(v) + grow;
      const c = Math.cos(a), sn = Math.sin(a);
      return [cx + spow(c, c > 0 ? 0.45 : 0.85) * rx * s, Y0 + (Y1 - Y0) * v + (v < 0.5 ? -grow : grow), spow(sn, 0.7) * rz * s];
    }, o);
    loft(0.05, 1, 0, { info: (p, u, v) => [0, 1, v > 0.78 ? 0.25 : 0] });
    loft(-0.1, 0.16, 0.02, { acc: 1 });
    return b.done();
  }),
  // Toy mallet. The grip is at the origin, the handle runs along +X and the head strikes along Y.
  mallet: () => once('mallet', () => {
    const b = new Build();
    b.sweep([[-0.2, 0, 0], [0.6, 0, 0], [1.2, 0, 0]], 0.1, { acc: 1, nv: 10 });
    b.blob([-0.22, 0, 0], [0.14, 0.14, 0.14], { seg: [12, 10] });
    b.blob([1.3, 0, 0], [0.46, 0.62, 0.46], { e: 0.45, e2: 1, seg: [28, 20] });
    for (const s of [-1, 1]) {
      b.blob([1.3, s * 0.36, 0], [0.49, 0.1, 0.49], { e: 0.6, e2: 1, acc: 1, seg: [28, 10] });
      b.blob([1.3, s * 0.58, 0], [0.36, 0.1, 0.36], { e: 0.7, e2: 1, acc: 0.6, seg: [20, 8] });
    }
    return b.done();
  }),
  brick: () => once('brick', () => new Build().blob([0, 0, 0], [0.5, 0.25, 0.25], { e: 0.3, seg: [16, 10] }).done()),
  rock: () => once('rock', () => new Build().blob([0, 0, 0], [1, 0.75, 0.85], { e: 0.8, seg: [12, 9], warp: ([x, y, z]) => { const k = 1 + 0.16 * Math.sin(x * 2.6 + y * 2.1 + 1) + 0.1 * Math.sin(z * 3.2 + x * 1.8); return [x * k, y * k, z * k]; } }).done()),
  // Upturned slab of ground.
  slab: () => once('slab', () => new Build().blob([0, 0, 0], [0.6, 0.2, 0.45], { e: 0.55, seg: [18, 10], warp: ([x, y, z]) => [x * (1 + 0.12 * Math.sin(z * 5)), y, z * (1 + 0.15 * Math.sin(x * 4 + 1))], info: (p) => [p.y > 0.1 ? 0.6 : 0, 1, 0] }).done()),
  // Straight tapered spike along +Y.
  spike: () => once('spike', () => grid(10, 8, (u, v) => { const a = u * TAU, r = (1 - v) ** 1.2; return [Math.cos(a) * r, v, Math.sin(a) * r]; })),
};

function grid(nu, nv, fn) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...fn(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
