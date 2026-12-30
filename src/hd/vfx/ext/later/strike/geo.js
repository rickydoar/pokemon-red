import * as THREE from 'three';
import { rng } from '../../../../../core.js';

// Sculpted props for the strike moves, built once and cached.
const TAU = Math.PI * 2, PI = Math.PI;
const cache = {};
const once = (k, f) => (cache[k] ||= f());
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const c01 = (v) => Math.min(1, Math.max(0, v));
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const mix = (a, b, t) => a + (b - a) * t;

class Build {
  constructor() { this.pos = []; this.nor = []; this.out = []; this.uv = []; this.info = []; this.idx = []; }
  // Grid closed around u. fn(u, v) -> [x, y, z].
  // o.info(p, u, v) -> [accent, solid, shade, edge]. o.flat gives hard facets. o.hard lists u indices that crease.
  surf(nu, nv, fn, o = {}) {
    const P = [], I = [], W = nu + 1, tmp = V();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv; tmp.set(...fn(u, v)); if (o.m) tmp.applyMatrix4(o.m);
      P.push(tmp.clone());
      I.push(o.info ? o.info(tmp, u, v) : [o.acc || 0, 1, o.shade || 0, o.edge || 0]);
    }
    const at = (i, j) => P[j * W + ((i + nu) % nu)];
    const ctr = V(); for (const p of P) ctr.add(p); ctr.multiplyScalar(1 / P.length);
    // face normals per quad
    const F = [], e1 = V(), e2 = V();
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      e1.subVectors(at(i + 1, j + 1), at(i, j)); e2.subVectors(at(i, j + 1), at(i + 1, j));
      F.push(V().crossVectors(e1, e2));
    }
    let vote = 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const c = o.axis ? o.axis((j + 0.5) / nv) : ctr;
      vote += F[j * nu + i].dot(e1.subVectors(at(i, j), c));
    }
    const flip = o.flip ?? vote < 0;
    if (flip) for (const f of F) f.negate();
    const face = (i, j) => (j < 0 || j >= nv ? null : F[j * nu + ((i + nu) % nu)]);
    const N = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const n = V();
      for (const [a, b] of [[i - 1, j - 1], [i, j - 1], [i - 1, j], [i, j]]) { const f = face(a, b); if (f) n.add(f); }
      N.push(n);
    }
    for (const j of [0, nv]) if (at(0, j).distanceTo(at(nu >> 1, j)) < 1e-4) {
      const n = V(); for (let i = 0; i < nu; i++) n.add(N[j * W + i]);
      for (let i = 0; i <= nu; i++) N[j * W + i].copy(n);
    }
    for (let k = 0; k < N.length; k++) { if (N[k].lengthSq() < 1e-16) N[k].subVectors(P[k], ctr); N[k].normalize(); }
    const put = (k, n, u, v, inf) => {
      const p = P[k], s = N[k], q = inf || I[k];
      this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.out.push(s.x, s.y, s.z); this.uv.push(u, v);
      this.info.push(q[0] || 0, q[1] ?? 1, q[2] || 0, q[3] || 0);
      return this.pos.length / 3 - 1;
    };
    const tri = (a, b, c, d) => { if (flip) this.idx.push(a, c, b, b, c, d); else this.idx.push(a, b, c, b, d, c); };
    if (o.flat || o.hard) {
      for (let i = 0; i < nu; i++) {
        // each strip keeps its own vertices so creases stay sharp
        const strip = (j) => {
          const k = j * W + i;
          if (o.flat) return null;
          const sm = (ii, side) => { const n = V(); for (const jj of [j - 1, j]) { const f = face(side, jj); if (f) n.add(f); } return n.lengthSq() > 1e-16 ? n.normalize() : N[j * W + ii]; };
          return [put(k, o.hard.includes(i) ? sm(i, i) : N[k], i / nu, j / nv), put(k + 1, o.hard.includes((i + 1) % nu) ? sm(i + 1, i) : N[k + 1], (i + 1) / nu, j / nv)];
        };
        if (o.flat) {
          for (let j = 0; j < nv; j++) {
            const n = F[j * nu + i].clone(); if (n.lengthSq() < 1e-16) n.copy(N[j * W + i]); n.normalize();
            const k = j * W + i, tint = o.tint ? o.tint(i, j) : 0;
            const inf = (q) => [I[q][0], I[q][1], (I[q][2] || 0) + tint, I[q][3]];
            tri(put(k, n, i / nu, j / nv, inf(k)), put(k + 1, n, (i + 1) / nu, j / nv, inf(k + 1)), put(k + W, n, i / nu, (j + 1) / nv, inf(k + W)), put(k + W + 1, n, (i + 1) / nu, (j + 1) / nv, inf(k + W + 1)));
          }
        } else {
          let prev = strip(0);
          for (let j = 1; j <= nv; j++) { const cur = strip(j); tri(prev[0], prev[1], cur[0], cur[1]); prev = cur; }
        }
      }
    } else {
      const base = this.pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) put(j * W + i, N[j * W + i], i / nu, j / nv);
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = base + j * W + i; tri(q, q + 1, q + W, q + W + 1); }
    }
    return this;
  }
  blob(c, r, o = {}) {
    const e = o.e ?? 1, m = new THREE.Matrix4().compose(V(...c), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), V(1, 1, 1));
    const [nu, nv] = o.seg || [18, 12];
    return this.surf(nu, nv, (u, v) => {
      const th = u * TAU, ph = (v - 0.5) * PI, cp = v === 0 || v === 1 ? 0 : spow(Math.cos(ph), e);
      const p = [cp * spow(Math.cos(th), o.e2 ?? e) * r[0], spow(Math.sin(ph), e) * r[1], cp * spow(Math.sin(th), o.e2 ?? e) * r[2]];
      return o.warp ? o.warp(p, u, v) : p;
    }, { ...o, m });
  }
  // Tube through points. rad(t, a) -> r or [rx, ry]; rx lies across the `ref` axis.
  sweep(pts, rad, o = {}) {
    const cu = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal');
    const L = cu.getLength(), nv = o.nv || 16, nu = o.nu || 12, ref = V(...(o.ref || [0, 0, 1]));
    const R = (t, a = 0) => { const r = typeof rad === 'number' ? rad : rad(t, a); return Array.isArray(r) ? r : [r, r]; };
    const cap0 = o.cap0 ?? Math.min(0.3, R(0)[0] / L), cap1 = o.cap1 ?? Math.min(0.3, R(1)[0] / L);
    const fr = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv, c = cu.getPointAt(v), T = cu.getTangentAt(v);
      const X = V().crossVectors(ref, T); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize();
      let s = 1;
      if (cap0 > 0 && v < cap0) s = Math.sqrt(Math.max(0, 1 - (1 - v / cap0) ** 2));
      if (cap1 > 0 && v > 1 - cap1) s = Math.min(s, Math.sqrt(Math.max(0, 1 - (1 - (1 - v) / cap1) ** 2)));
      fr.push({ c, X, Y: V().crossVectors(T, X), s });
    }
    const e = o.e ?? 1;
    return this.surf(nu, nv, (u, v) => {
      const F = fr[Math.round(v * nv)], a = u * TAU + (o.twist || 0) * v, [rx, ry] = R(v, a);
      const x = spow(Math.cos(a), e) * rx * F.s, y = spow(Math.sin(a), e) * ry * F.s;
      return [F.c.x + F.X.x * x + F.Y.x * y, F.c.y + F.X.y * x + F.Y.y * y, F.c.z + F.X.z * x + F.Y.z * y];
    }, { axis: (v) => cu.getPointAt(v), ...o });
  }
  // Lathe around Y. prof: [[r, y], ...]. mod(r, a, v) reshapes the radius.
  lathe(prof, o = {}) {
    const nu = o.nu || 20, nv = prof.length - 1;
    return this.surf(nu, nv, (u, v) => {
      const [r0, y] = prof[Math.round(v * nv)], a = u * TAU + (o.twist || 0) * v, r = o.mod ? o.mod(r0, a, v) : r0;
      return [Math.cos(a) * r * (o.sx || 1), y, Math.sin(a) * r * (o.sz || 1)];
    }, { axis: (v) => { const y = mix(prof[0][1], prof[nv][1], 0.1 + v * 0.8); return V(0, y, 0); }, ...o });
  }
  // Diamond-section blade in the XY plane. spine(t) -> [x, y]; w(t) -> [left, right, thick].
  blade(spine, w, o = {}) {
    const nv = o.nv || 16, S = [];
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, [x, y] = spine(t), [x0, y0] = spine(Math.max(0, t - 0.01)), [x1, y1] = spine(Math.min(1, t + 0.01));
      const l = Math.hypot(x1 - x0, y1 - y0) || 1;
      S.push({ x, y, nx: -(y1 - y0) / l, ny: (x1 - x0) / l, w: w(t) });
    }
    // 8 points: edge, bevel, ridge, bevel, edge, ...
    const sec = [[1, 0, 0, 1], [0.72, 0, 0.3, 0.15], [0, 0, 1, 0], [0, 0.72, 0.3, 0.15], [0, 1, 0, 1], [0, 0.72, -0.3, 0.15], [0, 0, -1, 0], [0.72, 0, -0.3, 0.15]];
    const z0 = o.z || 0, el = o.edges || [1, 1];
    return this.surf(8, nv, (u, v) => {
      const s = S[Math.round(v * nv)], q = sec[Math.round(u * 8) % 8], off = q[0] * s.w[0] - q[1] * s.w[1];
      return [s.x + s.nx * off, s.y + s.ny * off, z0 + q[2] * s.w[2]];
    }, { ...o, hard: [0, 2, 4, 6], axis: (v) => { const [x, y] = spine(0.05 + v * 0.9); return V(x, y, z0); },
      info: (p, u, v) => { const q = sec[Math.round(u * 8) % 8], base = o.info ? o.info(p, u, v) : [o.acc || 0, 1, o.shade || 0, 0]; return [base[0], base[1], (base[2] || 0) + (q[0] ? 0.25 : -0.2), q[3] * (q[0] ? el[0] : el[1])]; } });
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aOut', new THREE.Float32BufferAttribute(this.out, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 4));
    g.setIndex(this.idx);
    return g;
  }
}

const fadeV = (a, b, acc = 0, shade = 0, edge = 0) => (p, u, v) => [acc, c01((v - a) / (b - a)), shade, edge];
const prof = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

// Hooked claw in the XY plane: root at the origin, tip near (0.5, 1), outer edge toward -x.
function claw(b, x, y, z, s, rot = 0, o = {}) {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  return b.blade((t) => { const a = t * 1.5, px = (1 - Math.cos(a)) * 0.55 * s, py = Math.sin(a) * s; return [x + px * cs - py * sn, y + px * sn + py * cs]; },
    (t) => { const k = (1 - t) ** 0.8 * Math.min(1, 0.5 + t * 5) * s; return [0.16 * k, 0.1 * k, 0.07 * k]; }, { z, edges: [1, 0.3], nv: 14, ...o });
}
// Tooth hanging from (x, y) toward -y.
function tooth(b, x, y, z, len, w, bend = 0, o = {}) {
  return b.sweep([[x, y + 0.08, z], [x + bend * 0.25, y - len * 0.5, z + 0.05 * len], [x + bend, y - len, z]], (t) => [w * (1 - t) ** 0.7 + 0.004, w * 0.7 * (1 - t) ** 0.8 + 0.004], { acc: 1, cap0: 0.08, cap1: 0, nv: 9, nu: 8, ...o });
}

export const GEO = {
  // Broadsword along +Y. Guard at the origin, tip at y = 1.6.
  sword: () => once('sword', () => {
    const b = new Build();
    b.blade((t) => [0, 0.04 + t * 1.56], (t) => { const w = t < 0.8 ? mix(0.17, 0.13, t / 0.8) : 0.13 * (1 - (t - 0.8) / 0.2); return [w, w, 0.05 * Math.min(1, (1 - t) * 6)]; }, { nv: 20 });
    b.sweep([[-0.36, 0.1, 0], [-0.18, 0.01, 0], [0, 0, 0], [0.18, 0.01, 0], [0.36, 0.1, 0]], (t) => { const m = 1 - Math.abs(t - 0.5) * 2; return [0.035 + 0.035 * m, 0.05 + 0.03 * m]; }, { acc: 1, nv: 14, nu: 10 });
    b.blob([0, 0.02, 0], [0.07, 0.09, 0.09], { seg: [8, 6], shade: 0.4, edge: 0.6 });
    b.sweep([[0, -0.02, 0], [0, -0.38, 0]], (t) => 0.04 + 0.008 * Math.sin(t * 30), { acc: 0.5, shade: -0.5, nv: 12, nu: 8, cap0: 0.05, cap1: 0.05 });
    b.blob([0, -0.43, 0], [0.075, 0.075, 0.075], { acc: 1, seg: [10, 8] });
    return b.done();
  }),
  // Three raking claws. Tips lead toward +X; the fan spreads along Y.
  claws: () => once('claws', () => {
    const b = new Build();
    for (let i = -1; i <= 1; i++) claw(b, -0.6 - Math.abs(i) * 0.12, i * 0.36 + 0.2, i * 0.05, i ? 1.05 : 1.25, -PI / 2 - i * 0.08, { info: fadeV(0, 0.25) });
    return b.done();
  }),
  // Cartoon bone along X, about 2 long.
  bone: () => once('bone', () => {
    const b = new Build();
    b.sweep([[-0.72, 0, 0], [-0.3, 0.02, 0], [0.3, 0.02, 0], [0.72, 0, 0]], (t) => { const e = Math.abs(t - 0.5) * 2; return [0.1 + 0.07 * e ** 3, 0.1 + 0.05 * e ** 3]; }, { nv: 18, nu: 14, cap0: 0.05, cap1: 0.05 });
    for (const s of [-1, 1]) for (const d of [-1, 1]) b.blob([s * 0.8, d * 0.13, 0], [0.2, 0.18, 0.17], { seg: [16, 12], info: (p) => [0, 1, -0.25 * c01(1 - Math.abs(p.y) / 0.08), 0] });
    return b.done();
  }),
  // Spiral drill along +Y, tip at y = 0, base at y = -2.
  drill: () => once('drill', () => {
    const b = new Build();
    const R = (v) => 0.62 * (1 - v) ** 0.95;
    b.lathe(prof(48, (v) => [v === 0 ? 0 : R(v), -2 + 2 * v]), { nu: 36, mod: (r, a, v) => {
      const ph = ((a / TAU) * 3 + v * 3.2) % 1;
      return r * (0.72 + 0.42 * ph ** 1.5);
    }, info: (p, u, v) => { const ph = (u * 3 + v * 3.2) % 1; return [ph > 0.45 ? 1 : 0, 1, (ph - 0.5) * 1.1, ph > 0.9 ? 0.6 : 0]; } });
    b.lathe([[0, -2.25], [0.5, -2.25], [0.7, -2.15], [0.72, -2.0], [0.6, -1.92], [0, -1.92]], { nu: 28, acc: 0 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, c = Math.cos(a), s = Math.sin(a);
      b.sweep([[c * 0.5, -2.15, s * 0.5], [c * 0.68, -2.6, s * 0.68], [c * 0.6, -3.1, s * 0.6]], (t) => [0.2 * Math.sin(PI * Math.min(1, t * 0.85 + 0.15)) + 0.01, 0.06], { ref: [c, 0, s], nv: 8, nu: 8, cap0: 0.1, cap1: 0.2, info: (p, u, v) => [0, c01(1.5 - v * 1.4), 0, 0] });
    }
    return b.done();
  }),
  // Great beetle horn along +Y, tip at the origin, curving toward +X at the root side. Root near y = -3.2.
  horn: () => once('horn', () => {
    const b = new Build();
    const spine = [[0.55, -3.3, 0], [0.05, -2.4, 0], [-0.12, -1.4, 0], [-0.08, -0.6, 0], [0, 0, 0]];
    b.sweep(spine, (t) => { const k = (1 - t) ** 0.85, ridge = 1 + 0.07 * Math.max(0, Math.sin(t * 34)) * (1 - t); return [(0.5 * k + 0.006) * ridge, (0.4 * k + 0.006) * ridge]; },
      { nv: 44, nu: 18, cap0: 0.06, cap1: 0, info: (p, u, v) => [c01((v - 0.55) * 2.5), c01(v * 7), -0.3 * Math.max(0, -Math.sin(v * 34)) * (1 - v), 0.5 * c01((Math.cos(u * TAU) - 0.8) * 5)] });
    // forked prongs near the tip and a spur
    b.sweep([[-0.05, -1.25, 0], [0.35, -0.95, 0], [0.55, -0.45, 0]], (t) => [0.17 * (1 - t) + 0.005, 0.13 * (1 - t) + 0.005], { nv: 12, nu: 10, cap0: 0.05, cap1: 0, info: (p, u, v) => [0.4 + v * 0.6, 1, 0, 0] });
    b.sweep([[0.05, -2.1, 0], [0.5, -1.9, 0], [0.75, -1.5, 0]], (t) => [0.16 * (1 - t) + 0.005, 0.12 * (1 - t) + 0.005], { nv: 10, nu: 10, cap0: 0.05, cap1: 0, info: (p, u, v) => [v * 0.7, 1, 0, 0] });
    return b.done();
  }),
  // Mantis scythe. Pivot at the origin, blade reaching along +X to x = 2.2, cutting edge on -Y.
  scythe: () => once('scythe', () => {
    const b = new Build();
    b.blade((t) => [t * 2.3 - 0.2, 0.14 * Math.sin(PI * t * 0.95) - 0.22 * t * t * t], (t) => {
      const k = Math.sin(PI * Math.min(1, 0.12 + t * 0.88)) ** 0.7 * (1 - t * 0.35);
      const saw = t > 0.2 && t < 0.8 ? 1 + 0.18 * ((t * 9) % 1) : 1;
      return [0.27 * k, 0.2 * k * saw, 0.08 * k];
    }, { nv: 54, edges: [0.25, 1], info: (p, u) => [u > 0.3 && u < 0.7 ? 1 : 0, 1, 0, 0] });
    b.blob([0, 0, 0], [0.17, 0.17, 0.12], { seg: [12, 8], shade: -0.2 });
    b.sweep([[0, 0, 0], [-0.4, 0.08, 0], [-0.8, 0.25, 0]], (t) => [0.11 * (1 - t * 0.5), 0.08 * (1 - t * 0.5)], { nv: 10, nu: 8, cap1: 0.1, info: (p, u, v) => [0, c01(1.4 - v * 1.4), -0.2, 0] });
    return b.done();
  }),
  // Spear hand driving toward +X, fingertips at x = 1.2.
  spear: () => once('spear', () => {
    const b = new Build();
    b.blob([0, 0, 0], [0.45, 0.36, 0.17], { e: 0.75, warp: ([x, y, z]) => [x, y * (1 - x * 0.5), z] });
    const L = [0.62, 0.8, 0.86, 0.76];
    for (let i = 0; i < 4; i++) {
      const y = -0.25 + i * 0.165;
      b.sweep([[0.2, y, 0], [0.3 + L[i] * 0.55, y * 0.7, 0.01], [0.36 + L[i], y * 0.25, 0.02]], (t) => [0.095 * (1 - t * 0.75) + 0.01, 0.09 * (1 - t * 0.7) + 0.01],
        { nv: 14, nu: 10, cap1: 0.05, info: (p, u, v) => [c01(v * 1.6 - 0.3), 1, -0.45 * Math.abs(Math.cos(u * TAU)) ** 4 + 0.1, v * 0.5] });
    }
    b.sweep([[-0.15, 0.25, 0.1], [0.12, 0.36, 0.14], [0.4, 0.27, 0.14]], (t) => 0.12 - t * 0.05, { nv: 10, nu: 10 });
    b.blob([-0.45, 0, 0], [0.12, 0.3, 0.24], { e: 0.6, acc: 1 });
    b.sweep([[-1.8, 0, 0], [-1.0, 0, 0], [-0.35, 0, 0]], (t) => [0.14 + 0.14 * t, 0.12 + 0.08 * t], { cap0: 0.1, info: fadeV(0.05, 0.75) });
    return b.done();
  }),
  // Open shoving palm. Fingers point +Y, palm faces +X.
  palm: () => once('palm', () => {
    const b = new Build();
    b.blob([0, 0, 0], [0.2, 0.5, 0.48], { e: 0.65 });
    const L = [0.5, 0.68, 0.74, 0.64];
    for (let i = 0; i < 4; i++) {
      const z = -0.36 + i * 0.24;
      b.sweep([[0, 0.3, z], [0.02, 0.4 + L[i] * 0.5, z * 1.15], [-0.04, 0.42 + L[i], z * 1.3]], (t) => 0.12 - t * 0.025, { nv: 12, nu: 10, ref: [1, 0, 0] });
    }
    b.sweep([[0.05, -0.15, 0.38], [0.12, 0.05, 0.68], [0.12, 0.35, 0.8]], (t) => 0.14 - t * 0.04, { nv: 10, nu: 10, ref: [1, 0, 0] });
    b.blob([0, -0.55, 0], [0.27, 0.13, 0.38], { e: 0.6, acc: 1 });
    b.sweep([[-0.9, -1.5, 0], [-0.35, -0.95, 0], [0, -0.5, 0]], (t) => [0.18 + 0.14 * t, 0.2 + 0.12 * t], { cap0: 0.1, info: fadeV(0.05, 0.7) });
    return b.done();
  }),
  // Battering helm. Faces +X, dome centred on the origin, radius ~1.
  helm: () => once('helm', () => {
    const b = new Build();
    // faceted prow
    b.surf(14, 8, (u, v) => {
      const a = u * TAU, ph = v * PI * 0.5, r = Math.cos(ph);
      const x = Math.sin(ph) * 1.25 - 0.25;
      return [v === 0 ? -0.55 : x, Math.cos(a) * r * (v === 0 ? 1.08 : 1), Math.sin(a) * r * (v === 0 ? 1.08 : 1)];
    }, { flat: true, axis: () => V(-0.3, 0, 0), tint: (i, j) => ((i + j) % 2 ? 0.12 : -0.1), info: (p, u, v) => [0, 1, 0, v < 0.2 ? 0.5 : 0] });
    // brow band
    b.surf(24, 4, (u, v) => { const a = u * TAU, [x, r] = [[-0.62, 1.0], [-0.6, 1.16], [-0.3, 1.14], [-0.22, 1.02], [-0.3, 0.98]][Math.round(v * 4)]; return [x, Math.cos(a) * r, Math.sin(a) * r]; }, { acc: 1, axis: () => V(-0.45, 0, 0) });
    // ram spike and crest
    b.sweep([[0.8, 0, 0], [1.3, 0, 0], [1.75, 0, 0]], (t) => 0.3 * (1 - t) + 0.01, { nu: 6, nv: 4, flat: true, cap0: 0, cap1: 0, acc: 1 });
    b.blade((t) => { const a = mix(1.9, 0.35, t); return [Math.cos(a) * 1.2 - 0.2, Math.sin(a) * 1.0]; }, (t) => { const k = Math.sin(PI * t) ** 0.6; return [0.32 * k, 0.05, 0.06 * k]; }, { acc: 1, nv: 14 });
    for (const s of [-1, 1]) b.sweep([[0.0, 0.3, s * 0.9], [0.2, 0.6, s * 1.2], [0.75, 0.8, s * 1.2]], (t) => 0.17 * (1 - t) + 0.01, { nu: 8, nv: 10, cap1: 0, ref: [0, 1, 0], acc: 0.3 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.4; b.blob([-0.45, Math.cos(a) * 1.16, Math.sin(a) * 1.16], [0.07, 0.07, 0.07], { seg: [6, 4], shade: 0.5 }); }
    return b.done();
  }),
  // Upper jaw of a crushing maw, ~3 wide, teeth hanging below y = 0.
  maw: () => once('maw', () => {
    const b = new Build(), arc = (x) => -0.5 * (x / 1.5) ** 2, dep = (x) => -0.35 * (x / 1.5) ** 2;
    const pts = prof(10, (t) => { const x = -1.6 + t * 3.2; return [x, arc(x) + 0.12, dep(x)]; });
    b.sweep(pts, (t) => { const s = Math.sin(PI * t); return [0.05 + 0.24 * s, 0.06 + 0.2 * s]; }, { nv: 30, nu: 12 });
    // swept shadow spikes off the gum
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.42, y = arc(x) + 0.2, L = 0.75 - Math.abs(i) * 0.1;
      b.sweep([[x, y, dep(x) - 0.05], [x * 1.15, y + L * 0.55, dep(x) - 0.1], [x * 1.35 + 0.05, y + L, dep(x) - 0.15]], (t) => [0.2 * (1 - t) + 0.01, 0.1 * (1 - t) + 0.01], { nv: 8, nu: 8, cap0: 0.1, cap1: 0, info: (p, u, v) => [0, c01(1.6 - v * 1.3), 0, 0.3] });
    }
    for (const s of [-1, 1]) {
      tooth(b, s * 0.2, 0.05, 0.05, 0.55, 0.17, -s * 0.04);
      tooth(b, s * 0.62, arc(0.62) + 0.05, dep(0.62) + 0.08, 1.15, 0.24, -s * 0.2, { nv: 12, nu: 10 });
      tooth(b, s * 1.0, arc(1.0) + 0.05, dep(1.0) + 0.05, 0.62, 0.16, -s * 0.12);
      tooth(b, s * 1.3, arc(1.3) + 0.05, dep(1.3) + 0.03, 0.4, 0.12, -s * 0.1);
    }
    return b.done();
  }),
  // Wing of energy feathers in the XY plane, root at the origin, spreading toward +X and +Y.
  wing: () => once('wing', () => {
    const b = new Build();
    for (let i = 0; i < 7; i++) {
      const a = mix(1.05, -0.55, i / 6), L = mix(2.3, 1.0, (i / 6) ** 1.2), c = Math.cos(a), s = Math.sin(a);
      const r0 = 0.5 * (1 - i / 7);
      b.blade((t) => [r0 * 0.6 + c * L * t, r0 * 0.5 + s * L * t - 0.25 * t * t * L * 0.5], (t) => { const k = Math.sin(PI * Math.min(1, t * 0.9 + 0.08)) ** 0.7 * (1 - t * 0.4); return [0.2 * k, 0.16 * k, 0.04 * k]; },
        { nv: 10, z: -i * 0.03, info: (p, u, v) => [v * 0.6, c01(v * 5 + 0.3), 0, 0] });
    }
    b.sweep([[0, 0, 0.05], [0.6, 0.75, 0.05], [1.3, 1.5, 0.05]], (t) => [0.16 * (1 - t) + 0.02, 0.08 * (1 - t) + 0.01], { nv: 10, nu: 8, acc: 1, info: fadeV(0, 0.2, 1, 0.2, 0.5) });
    return b.done();
  }),
  // Chiselled stone blade along +Y from y = -0.4 to y = 3.
  shard: (n = 0) => once('shard' + n, () => {
    const b = new Build(), R = rng(31 + n * 17), sides = 5;
    const jit = Array.from({ length: sides }, () => 0.75 + R() * 0.5);
    const lean = (R() - 0.5) * 0.5;
    const one = (x, z, h, r, tilt, ph) => {
      const rows = [[-0.5, 1.05], [0.15, 1.0], [0.45, 0.82], [0.7, 0.55], [1, 0]];
      const ys = rows.map(([y]) => Array.from({ length: sides }, () => (y > 0 && y < 1 ? (R() - 0.5) * 0.12 : 0)));
      b.surf(sides, rows.length - 1, (u, v) => {
        const i = Math.round(u * sides) % sides, j = Math.round(v * (rows.length - 1)), a = (i / sides) * TAU + ph;
        const [y, k] = rows[j], rr = r * k * jit[i], yy = (y + ys[j][i]) * h;
        return [x + Math.cos(a) * rr * 1.25 + (lean + tilt) * y * y * h * 0.5 + tilt * yy, yy, z + Math.sin(a) * rr * 0.8];
      }, { flat: true, axis: (v) => V(x + tilt * v * h, v * h * 0.8, z), tint: (i) => ((i * 7 + n) % 3 - 1) * 0.15, info: (p, u, v) => [0, 1, (v - 0.5) * 0.4, v > 0.7 ? 0.6 : 0] });
    };
    one(0, 0, 3, 0.42, 0, R() * 3);
    if (n) { one(0.35, 0.1, 1.5, 0.26, 0.35, 1); one(-0.35, -0.05, 1.1, 0.22, -0.4, 2); }
    return b.done();
  }),
  // Double-ended stone spike along Y, centred, 2 long.
  spike: () => once('spike', () => {
    const b = new Build(), R = rng(7), jit = Array.from({ length: 6 }, () => 0.8 + R() * 0.4);
    const rows = [[-1, 0], [-0.6, 0.3], [-0.15, 0.4], [0.4, 0.27], [1, 0]];
    b.surf(6, 4, (u, v) => { const i = Math.round(u * 6) % 6, [y, r] = rows[Math.round(v * 4)], a = (i / 6) * TAU; return [Math.cos(a) * r * jit[i], y, Math.sin(a) * r * jit[i] * 0.8]; },
      { flat: true, tint: (i) => ((i % 3) - 1) * 0.15, info: (p, u, v) => [0, 1, 0, v > 0.8 ? 0.6 : 0] });
    return b.done();
  }),
  // Floating relic: a bevelled hexagonal tablet facing +Z with a carved spiral.
  relic: () => once('relic', () => {
    const b = new Build(), R = rng(12), jit = Array.from({ length: 7 }, () => 0.85 + R() * 0.25);
    const rows = [[-0.32, 0], [-0.3, 0.6], [-0.18, 0.95], [0.12, 1], [0.26, 0.82], [0.28, 0.6], [0.28, 0]];
    b.surf(7, 6, (u, v) => { const i = Math.round(u * 7) % 7, [z, r] = rows[Math.round(v * 6)], a = (i / 7) * TAU; return [Math.cos(a) * r * jit[i], Math.sin(a) * r * jit[i] * 1.1, z]; },
      { flat: true, axis: () => V(0, 0, 0), tint: (i, j) => ((i + j) % 3 - 1) * 0.12, info: (p, u, v) => [0, 1, 0, v > 0.6 && v < 0.7 ? 0.5 : 0] });
    const sp = prof(40, (t) => { const a = t * TAU * 2.2, r = 0.06 + t * 0.46; return [Math.cos(a) * r, Math.sin(a) * r, 0.29]; });
    b.sweep(sp, (t) => 0.03 + t * 0.035, { nv: 60, nu: 6, acc: 1, edge: 1, shade: 0.5 });
    return b.done();
  }),
};
