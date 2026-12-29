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
  // Tube swept through points. rad(t) -> r or [rx, ry]. Ends are capped round unless o.open.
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

// Limb trailing off: fades to nothing toward `to` along an axis.
const fadeAlong = (axis, from, to, acc = 0) => (p) => [acc, clamp01((p[axis] - to) / (from - to)), 0];

// Curved fang hanging down from the origin, length 1.
function fang(b, x, y, z, len, w, bend = 0, o = {}) {
  return b.sweep([[x, y + 0.05, z], [x + bend * 0.2, y - len * 0.45, z + 0.04 * len], [x + bend, y - len, z - 0.05 * len]], (t) => [w * (1 - t) ** 0.75 + 0.004, w * 0.75 * (1 - t) ** 0.8 + 0.004], { acc: 1, cap0: 0.08, cap1: 0, nv: 10, nu: 10, ...o });
}
// Broad chisel incisor hanging from (x, y).
function incisor(b, x, y, w, h, d, tilt = 0) {
  return b.blob([x, y - h * 0.5, 0], [w * 0.5, h * 0.5, d * 0.5], { e: 0.45, acc: 1, seg: [14, 10], rot: [0, 0, tilt], warp: ([px, py, pz]) => {
    const t = clamp01(0.5 - py / h); // 0 root, 1 edge
    return [px * (0.8 + 0.28 * Math.sin(t * 2.4)), py, pz * (1 - t * 0.65) + Math.sin(t * 2.6) * d * 0.35];
  } });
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
      b.blob([s * 0.42, -0.72, 0], [0.4, 0.75, 0.22], { e: 0.4, acc: 1, seg: [20, 16], warp: ([px, py, pz]) => {
        const t = clamp01(0.5 - py / 1.5), outer = clamp01(0.5 + (px * s) / 0.8);
        // chisel edge slanting down toward the middle
        const y = py + Math.max(0, t - 0.5) * 2 * outer * 0.4;
        return [px * (0.85 + 0.18 * Math.sin(t * 2.4)), y, pz * (1 - t * 0.7) + Math.sin(t * 2.8) * 0.16];
      } });
      fang(b, s * 1.05, -0.1, -0.1, 0.6, 0.16, -s * 0.12);
    }
    const pts = []; for (let i = 0; i <= 8; i++) { const x = -1.4 + (i / 8) * 2.8; pts.push([x, 0.08 - 0.4 * (x / 1.4) ** 2, -0.25 * (x / 1.4) ** 2]); }
    b.sweep(pts, (t) => { const s = Math.sin(Math.PI * t); return [0.05 + 0.2 * s, 0.06 + 0.18 * s]; }, { nv: 24 });
    return b.done();
  }),
  // Beak pointing down +Z with its tip at the origin.
  beak: () => once('beak', () => {
    const b = new Build();
    b.sweep([[0, 0.12, -1.3], [0, 0.16, -0.8], [0, 0.08, -0.35], [0, -0.06, 0]], (t) => { const k = (1 - t) ** 0.8; return [0.34 * k + 0.005, 0.3 * k + 0.005]; }, { ref: [0, 1, 0], cap0: 0.12, cap1: 0, nv: 18, nu: 16, info: (p, u, v) => [1, clamp01(v * 4), 0] });
    b.sweep([[0, -0.2, -1.25], [0, -0.16, -0.75], [0, -0.1, -0.25]], (t) => { const k = (1 - t) ** 0.9; return [0.27 * k + 0.005, 0.16 * k + 0.005]; }, { ref: [0, 1, 0], cap0: 0.1, cap1: 0, nv: 14, nu: 12, info: (p, u, v) => [0.7, clamp01(v * 4), -0.35] });
    return b.done();
  }),
  // Open chopping hand. Fingers point +X, the little-finger edge faces -Y, palm faces +Z.
  hand: () => once('hand', () => {
    const b = new Build();
    b.blob([0, 0, 0], [0.42, 0.4, 0.15], { e: 0.7 });
    const L = [0.5, 0.66, 0.72, 0.64];
    for (let i = 0; i < 4; i++) { const y = -0.29 + i * 0.195; b.sweep([[0.2, y, 0], [0.3 + L[i] * 0.5, y * 1.02, 0.01], [0.32 + L[i], y * 1.04, 0.03]], (t) => [0.1 - t * 0.018, 0.095 - t * 0.015], { nv: 12, nu: 12 }); }
    b.sweep([[-0.15, 0.3, 0.05], [0.12, 0.42, 0.16], [0.42, 0.36, 0.2]], (t) => 0.13 - t * 0.03, { nv: 12 });
    b.sweep([[-0.3, 0, 0], [-0.8, 0.02, 0], [-1.4, 0.05, 0]], (t) => [0.26 * (1 - t * 0.6), 0.17 * (1 - t * 0.5)], { cap1: 0.1, info: fadeAlong('x', -0.55, -1.35) });
    b.blob([-0.42, 0, 0], [0.1, 0.31, 0.22], { e: 0.6, acc: 1 });
    return b.done();
  }),
  // Fist punching toward +X, knuckles at x≈0.45.
  fist: () => once('fist', () => {
    const b = new Build();
    b.blob([0, 0, 0], [0.42, 0.46, 0.36], { e: 0.65 });
    for (let i = 0; i < 4; i++) { const y = -0.33 + i * 0.22; b.blob([0.36 - Math.abs(i - 1.8) * 0.03, y, 0.04], [0.17, 0.125, 0.34], { e: 0.8, seg: [14, 10] }); }
    b.sweep([[-0.1, 0.42, 0.2], [0.18, 0.36, 0.42], [0.3, 0.05, 0.45]], (t) => 0.15 - t * 0.02, { nv: 12 });
    b.blob([-0.45, 0, 0], [0.13, 0.4, 0.34], { e: 0.55, acc: 1 });
    b.sweep([[-0.45, 0, 0], [-1.0, 0, 0], [-1.6, 0, 0]], (t) => [0.34 * (1 - t * 0.6), 0.3 * (1 - t * 0.6)], { cap1: 0.1, info: fadeAlong('x', -0.65, -1.55) });
    return b.done();
  }),
  // Kicking leg. The shin runs along +X to the ankle at the origin; toes point +Y, sole faces +X.
  foot: () => once('foot', () => {
    const b = new Build();
    b.sweep([[-1.8, 0.05, 0], [-0.9, 0.02, 0], [0.05, 0, 0]], (t) => 0.14 + 0.2 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * 0.8 + t * 0.08, { cap0: 0.1, nv: 18, info: fadeAlong('x', -0.6, -1.75) });
    b.blob([-0.36, 0.01, 0], [0.1, 0.27, 0.27], { e: 0.6, acc: 1 });
    b.blob([0.14, -0.12, 0], [0.25, 0.26, 0.23]);
    b.sweep([[0.12, -0.3, 0], [0.14, 0.15, 0], [0.24, 0.6, 0], [0.28, 0.95, 0]], (t) => [0.27 - t * 0.14, 0.21 + Math.sin(t * 2.6) * 0.1], { nv: 18, nu: 16 });
    for (let i = 0; i < 4; i++) b.blob([0.3, 0.98 - i * 0.05, 0.17 - i * 0.115], [0.1, 0.12 - i * 0.012, 0.085 - i * 0.008], { seg: [10, 8] });
    return b.done();
  }),
  // Toy mallet. The grip is at the origin, the handle runs along +X and the head strikes along Y.
  mallet: () => once('mallet', () => {
    const b = new Build();
    b.sweep([[-0.2, 0, 0], [0.6, 0, 0], [1.2, 0, 0]], 0.1, { acc: 1, nv: 10 });
    b.blob([-0.22, 0, 0], [0.14, 0.14, 0.14], { seg: [12, 10] });
    b.blob([1.3, 0, 0], [0.46, 0.62, 0.46], { e: 0.45, e2: 1, seg: [28, 20] });
    for (const s of [-1, 1]) b.blob([1.3, s * 0.36, 0], [0.49, 0.1, 0.49], { e: 0.6, e2: 1, acc: 1, seg: [28, 10] });
    return b.done();
  }),
  brick: () => once('brick', () => new Build().blob([0, 0, 0], [0.5, 0.25, 0.25], { e: 0.28, seg: [12, 8] }).done()),
  rock: () => once('rock', () => new Build().blob([0, 0, 0], [1, 0.75, 0.85], { e: 0.7, seg: [10, 8], warp: ([x, y, z]) => { const k = 1 + 0.18 * Math.sin(x * 3.1 + y * 2.3 + 1) + 0.12 * Math.sin(z * 4 + x * 2); return [x * k, y * k, z * k]; } }).done()),
  // Curved armor plate in the XY plane, bulging toward +Z, tapering toward -Y.
  plate: () => once('plate', () => new Build().blob([0, 0, 0], [0.4, 0.62, 0.12], { e: 0.6, seg: [16, 12], warp: ([x, y, z]) => {
    const t = clamp01(0.5 - y / 1.24), w = (1 - Math.max(0, t - 0.35) * 1.2) * (0.8 + 0.2 * Math.min(1, t * 4));
    return [x * w, y, z - x * x * 0.8 + (z > 0 ? 0.1 * Math.max(0, 1 - Math.abs(x) * 3) : 0)];
  } }).done()),
  // Upturned slab of ground.
  slab: () => once('slab', () => new Build().blob([0, 0, 0], [0.6, 0.22, 0.45], { e: 0.45, seg: [14, 10], warp: ([x, y, z]) => [x * (1 + 0.15 * Math.sin(z * 6)), y, z * (1 + 0.2 * Math.sin(x * 5 + 1))] }).done()),
  // Bow shock for energy: a paraboloid opening toward -Z, nose at the origin. uv.y runs nose to tail.
  bow: () => once('bow', () => grid(40, 16, (u, v) => { const a = u * TAU, r = Math.sqrt(v); return [Math.cos(a) * r, Math.sin(a) * r, -v * 1.6]; })),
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
