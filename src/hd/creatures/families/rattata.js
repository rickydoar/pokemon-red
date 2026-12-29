// Shared sculpting, meshing, rigging and posing helpers for Rattata, Raticate and Ekans.
import * as THREE from 'three';
import { clamp, lerp, smooth, damp } from '../../../core.js';
import { creature } from '../kit/index.js';
import { clip, NEUTRAL } from '../kit/clips.js';

export { clamp, lerp, smooth, damp, clip };

// ---------- vector helpers on [x,y,z] ----------
export const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const A = (v) => [v.x, v.y, v.z];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const norm = (a) => A(V(a).normalize());
export const cross = (a, b) => A(new THREE.Vector3().crossVectors(V(a), V(b)).normalize());
export const f5 = (v) => (+v).toFixed(5);
export const g3 = (a) => `vec3(${f5(a[0])},${f5(a[1])},${f5(a[2])})`;
export const g2 = (x, y) => `vec2(${f5(x)},${f5(y)})`;

/** Surface point and normal, valid inside S.both (the kit's queries ignore mirroring). */
export function surf(S, from, dir, off = 0) {
  const m = S.mir, p = S.surf([from[0] * m, from[1], from[2]], [dir[0] * m, dir[1], dir[2]], off), n = S.normal(p);
  return { p: [p[0] * m, p[1], p[2]], n: [n[0] * m, n[1], n[2]] };
}
/** March inward from outside to the first surface hit. */
export function hit(S, from, dir, max = 2) {
  const m = S.mir, o = new THREE.Vector3(from[0] * m, from[1], from[2]), d = new THREE.Vector3(dir[0] * m, dir[1], dir[2]).normalize(), q = new THREE.Vector3();
  let t = 0;
  while (t < max) { const s = S.dist(q.copy(o).addScaledVector(d, t)); if (s < 2e-4) break; t += Math.max(s * 0.8, 0.0005); }
  const p = A(o.addScaledVector(d, t)), n = S.normal(p);
  return { p: [p[0] * m, p[1], p[2]], n: [n[0] * m, n[1], n[2]] };
}

export const curve = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'); c.arcLengthDivisions = 800; return c; };
/** Resample a curve into n+1 evenly spaced points. */
export const resample = (pts, n) => curve(pts).getSpacedPoints(n).map(A);
/** Piecewise-smooth lookup over [[t, v], ...]. */
export function keys(K) {
  return (t) => {
    if (t <= K[0][0]) return K[0][1];
    for (let i = 0; i < K.length - 1; i++) if (t <= K[i + 1][0]) { const u = (t - K[i][0]) / (K[i + 1][0] - K[i][0]); return lerp(K[i][1], K[i + 1][1], u * u * (3 - 2 * u)); }
    return K[K.length - 1][1];
  };
}

/** Bones along a path, without geometry. */
export function boneChain(S, name, parent, pts, n) {
  const P = resample(pts, n), names = [];
  for (let i = 0; i < n; i++) { names.push(name + i); S.bone(name + i, i ? name + (i - 1) : parent, P[i]); }
  return { names, tip: P[n], pts: P, path: pts };
}

/** Skin weights for a point at fractional segment index f along a chain. */
export function chainSkin(names, f, parent, blend = 0) {
  const n = names.length;
  if (parent && blend > 0 && f < blend) { const w = 0.5 + 0.5 * smooth(-blend, blend, f); return [[names[0], w], [parent, 1 - w]]; }
  const g = clamp(f - 0.5, 0, n - 1), i = Math.min(Math.floor(g), Math.max(0, n - 2));
  if (n === 1) return [[names[0], 1]];
  const w = g - i; return [[names[i], 1 - w], [names[i + 1], w]];
}

// ---------- hand-built meshes merged into the baked geometry ----------
export class Mesher {
  constructor(S) { this.S = S; this.pos = []; this.nor = []; this.aux = []; this.x = []; this.y = []; this.si = []; this.sw = []; this.idx = []; this.mir = 1; this.cur = {}; }
  get n() { return this.pos.length / 3; }
  both(fn) { this.mir = 1; fn(1); this.mir = -1; fn(-1); this.mir = 1; }
  bi(n) { const m = this.mir < 0 ? n.replace(/L$/, 'R') : n; const i = this.S.bi[m] ?? this.S.bi[n]; if (i === undefined) throw new Error('unknown bone ' + n); return i; }
  vert(p, o) {
    this.pos.push(p[0] * this.mir, p[1], p[2]);
    this.aux.push(Math.round(clamp(o.ao ?? 1, 0, 1) * 255), o.face ? 255 : 0, 0, 0);
    const x = o.x || [0, 0, 0]; this.x.push(x[0], x[1], x[2], o.id || 1);
    this.y.push(o.line ?? 1, o.k || 0, o.k2 || 0, 0);
    const sk = typeof o.skin === 'string' ? [[o.skin, 1]] : o.skin;
    let tot = 0; for (const s of sk) tot += s[1];
    let acc = 0; const w = [0, 0, 0, 0], ix = [0, 0, 0, 0];
    sk.slice(0, 4).forEach(([b, v], i) => { ix[i] = this.bi(b); w[i] = Math.round((v / tot) * 255); acc += w[i]; });
    w[0] += 255 - acc; this.si.push(...ix); this.sw.push(...w);
    return this.n - 1;
  }
  /**
   * Grid surface. fn(u, v) -> { p, ...attrs } for u, v in 0..1. Normals are computed from the grid.
   * wrap closes u. flip reverses facing.
   */
  grid(nu, nv, fn, { wrap = true, flip = false, base = {} } = {}) {
    const cols = wrap ? nu : nu + 1, start = this.n, P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
      const o = { ...base, ...fn(i / nu, j / nv) }; this.vert(o.p, o); P.push(o.p);
    }
    const at = (i, j) => P[clamp(j, 0, nv) * cols + (wrap ? (i + nu) % nu : clamp(i, 0, nu))];
    const sgn = flip ? -1 : 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
      let du = V(sub(at(i + 1, j), at(i - 1, j)));
      const dv = V(sub(at(i, j + 1), at(i, j - 1)));
      let n = new THREE.Vector3().crossVectors(du, dv);
      if (du.lengthSq() < 1e-10) { // pole: average toward the axis
        const jj = j === 0 ? 1 : nv - 1, c = new THREE.Vector3();
        for (let k = 0; k < cols; k++) c.add(V(at(k, jj)));
        n = V(at(i, j)).sub(c.multiplyScalar(1 / cols));
      } else n.multiplyScalar(sgn);
      n.normalize(); this.nor.push(n.x * this.mir, n.y, n.z);
    }
    const rev = (sgn * this.mir) < 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = start + j * cols + i, b = start + j * cols + ((i + 1) % cols), c = b + cols, d = a + cols;
      if (rev) this.idx.push(a, c, b, a, d, c); else this.idx.push(a, b, c, a, c, d);
    }
    return this;
  }
  /**
   * Tube along points. r(t) radius. o.flat squashes along the frame normal. o.up initial normal.
   * o.skin(t) or bone name. Ends are capped round unless o.open0.
   */
  tube(pts, r, o = {}) {
    const c = curve(pts), L = c.getLength(), nv = o.seg || 16, nu = o.nu || 10, R = typeof r === 'function' ? r : () => r;
    const cap0 = o.cap0 ?? 0, cap1 = o.cap1 ?? 3;
    const C = [], T = [], N = [], Sd = [];
    let up = V(o.up || [0, 1, 0]).normalize();
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, tg = c.getTangentAt(Math.min(t, 0.9999));
      if (o.frame) up = V(o.frame(t, tg));
      let s = new THREE.Vector3().crossVectors(up, tg); if (s.lengthSq() < 1e-6) s.set(1, 0, 0).cross(tg); s.normalize();
      const n = new THREE.Vector3().crossVectors(tg, s); up = n;
      C.push(c.getPointAt(t)); T.push(tg); N.push(n); Sd.push(s);
    }
    const rows = [];
    for (let k = cap0; k > 0; k--) rows.push({ j: 0, a: (k / cap0) * Math.PI / 2, d: -1 });
    for (let j = 0; j <= nv; j++) rows.push({ j, a: 0, d: 0 });
    for (let k = 1; k <= cap1; k++) rows.push({ j: nv, a: (k / cap1) * Math.PI / 2, d: 1 });
    const flat = typeof o.flat === 'function' ? o.flat : () => o.flat ?? 1;
    this.grid(nu, rows.length - 1, (u, v) => {
      const { j, a, d } = rows[Math.round(v * (rows.length - 1))], t = j / nv, ang = u * Math.PI * 2;
      const rr = R(t), fl = flat(t), ca = Math.cos(ang), sa = Math.sin(ang), k = Math.cos(a);
      const sh = o.shape ? o.shape(ca, sa, t) : 1;
      const p = C[j].clone().addScaledVector(Sd[j], ca * rr * k * sh).addScaledVector(N[j], sa * rr * fl * k * sh).addScaledVector(T[j], d * Math.sin(a) * rr * (o.capLen ?? 1));
      return { p: A(p), x: [t * (o.xs ?? 1), ca, sa], skin: typeof o.skin === 'function' ? o.skin(t) : o.skin, ao: typeof o.ao === 'function' ? o.ao(t, sa) : o.ao };
    }, { base: { id: o.id, line: o.line, k: o.k } });
    return { C, T, N, S: Sd, L };
  }
  /** Tapered fur tuft from a to b. */
  tuft(a, b, r, o = {}) {
    const m = add(mix(a, b, 0.5), o.bend || [0, 0, 0]);
    return this.tube([a, m, b], (t) => Math.max(0.002, r * (1 - t) ** (o.pow ?? 0.9) * (0.8 + 0.2 * smooth(0, 0.2, t))), { seg: 6, nu: 8, cap1: 1, flat: 0.55, ...o });
  }
  /** Ellipsoid. */
  ball(c, r, o = {}) {
    const q = new THREE.Quaternion(); if (o.dir) q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V(o.dir).normalize()); else if (o.rot) q.setFromEuler(new THREE.Euler(...o.rot, 'YXZ'));
    this.grid(o.nu || 14, o.seg || 10, (u, v) => {
      const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI, l = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
      const p = new THREE.Vector3(l[0] * r[0], l[1] * r[1], l[2] * r[2]).applyQuaternion(q);
      return { p: [p.x + c[0], p.y + c[1], p.z + c[2]], x: l };
    }, { base: o });
  }
  /**
   * Rounded incisor. `top` is the root center, it extends `h` along dir (-1 down, +1 up).
   * Cross-section is a superellipse; the biting edge is chiselled.
   */
  tooth(top, { w, h, d, dir = -1, yaw = 0, lean = 0, taper = 0.8, slant = 0, curl = 0.12, ...o }) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, yaw, 0, 'YXZ'));
    const se = (v, e = 0.55) => Math.sign(v) * Math.abs(v) ** e;
    this.grid(20, 12, (u, v) => {
      const a = u * Math.PI * 2, c0 = Math.cos(a), s0 = Math.sin(a), ca = se(c0), sa = se(s0, 0.7);
      const t = Math.min(1, v / 0.75), e = clamp((v - 0.75) / 0.25, 0, 1), k = Math.cos(e * Math.PI / 2);
      const ww = (w / 2) * lerp(1, taper, t * t) * Math.sqrt(k) * (e >= 1 ? 0 : 1);
      const dd = (d / 2) * lerp(1, 0.75, t) * k;
      const along = h * (0.88 * t + 0.12 * Math.sin(e * Math.PI / 2)) * (1 - slant * (c0 * 0.5 + 0.5) * t);
      const l = new THREE.Vector3(ca * ww, dir * along, sa * dd - curl * h * t * t).applyQuaternion(q);
      return { p: [l.x + top[0], l.y + top[1], l.z + top[2]], x: [c0, v, s0], ao: lerp(0.7, 1, smooth(0.1, 0.5, v)) };
    }, { base: o, flip: dir > 0 });
  }
  /**
   * Cupped ear. outline(a) -> [x, y] in the ear plane for angle a (0..2pi), center c.
   * Built as a closed lens: front dish, rolled rim, domed back.
   */
  ear(origin, X, Y, outline, { center = [0, 0.5], depth = 0.05, thick = 0.03, rim = 0.8, back = 0.05, nu = 40, warp, ...o } = {}) {
    const Xv = V(X).normalize(), Yv = V(Y).normalize(), Zv = new THREE.Vector3().crossVectors(Xv, Yv).normalize(), O = V(origin);
    // rows from front center out over a rolled rim and back to the rear center
    const rows = [], F = 8, E = 4, B = 6;
    for (let i = 0; i <= F; i++) { const s = (i / F) * 0.94; rows.push({ s, z: lerp(-depth, thick * 0.5, smooth(rim - 0.3, rim + 0.06, s)), f: 1 }); }
    for (let i = 1; i < E; i++) { const a = (i / E) * Math.PI; rows.push({ s: 0.94 + 0.06 * Math.sin(a), z: thick * 0.5 * Math.cos(a), f: Math.cos(a) }); }
    for (let i = 0; i <= B; i++) { const s = 0.94 * (1 - i / B), u = s / 0.94; rows.push({ s, z: -thick * 0.5 - (back + depth) * Math.sqrt(Math.max(0, 1 - u * u)), f: -1 }); }
    this.grid(nu, rows.length - 1, (u, v) => {
      const R = rows[Math.round(v * (rows.length - 1))], a = u * Math.PI * 2, e = outline(a);
      const x = lerp(center[0], e[0], R.s), y = lerp(center[1], e[1], R.s);
      const z = R.z + (warp ? warp(x, y) : 0);
      const p = O.clone().addScaledVector(Xv, x).addScaledVector(Yv, y).addScaledVector(Zv, z);
      return { p: A(p), x: [R.s * Math.cos(a), R.s * Math.sin(a), R.f], ao: R.f > 0 ? lerp(0.85, 1, smooth(0.2, 0.8, R.s)) : 1 };
    }, { base: o, flip: true });
  }
}

/** Sample a closed outline polygon by angle around a center. */
export function radial(poly, c) {
  const cv = new THREE.CatmullRomCurve3(poly.map((p) => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal');
  const pts = cv.getSpacedPoints(400).slice(0, 400);
  return (a) => {
    const dx = Math.cos(a), dy = Math.sin(a); let best = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], ex = q.x - p.x, ey = q.y - p.y, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const px = p.x - c[0], py = p.y - c[1], t = (px * ey - py * ex) / den, u = (px * dy - py * dx) / den;
      if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t);
    }
    return [c[0] + dx * best, c[1] + dy * best];
  };
}

function merge(geo, M, S, def) {
  const g = geo.attributes, n0 = g.position.count, n = n0 + M.n;
  const cat = (name, T, size, extra, fill, normalized) => {
    const out = new T(n * size); if (fill) out.fill(fill);
    if (g[name]) out.set(g[name].array.subarray(0, n0 * size));
    if (extra) out.set(extra, n0 * size);
    geo.setAttribute(name, new THREE.BufferAttribute(out, size, !!normalized));
    return out;
  };
  const pos = cat('position', Float32Array, 3, M.pos); cat('normal', Float32Array, 3, M.nor);
  const aux = cat('aAux', Uint8Array, 4, M.aux, 0, true);
  cat('aP0', Uint8Array, 4, null, 255, true); cat('aP1', Uint8Array, 4, null, 255, true);
  const si = cat('skinIndex', Uint8Array, 4, M.si), sw = cat('skinWeight', Uint8Array, 4, M.sw, 0, true);
  const X = cat('aX', Float32Array, 4, M.x), Y = cat('aY', Float32Array, 4, M.y);
  for (let i = 0; i < n0; i++) Y[i * 4] = 1;
  if (def.edit) {
    const P = geo.attributes.aP0.array, P1 = geo.attributes.aP1.array, N = geo.attributes.normal.array;
    const v = { p: [0, 0, 0], n: [0, 0, 0], x: [0, 0, 0, 0], y: [1, 0, 0, 0], paint: [], skin: null, ao: 1, face: 0, i: 0 };
    for (let i = 0; i < n0; i++) {
      v.i = i; for (let k = 0; k < 3; k++) { v.p[k] = pos[i * 3 + k]; v.n[k] = N[i * 3 + k]; }
      for (let k = 0; k < 4; k++) { v.paint[k] = (P[i * 4 + k] / 255 - 0.5) * 0.08; v.paint[k + 4] = (P1[i * 4 + k] / 255 - 0.5) * 0.08; }
      v.x.fill(0); v.y[0] = 1; v.y[1] = v.y[2] = v.y[3] = 0; v.skin = null; v.ao = aux[i * 4] / 255; v.face = aux[i * 4 + 1] / 255;
      v.bone = S.bones[si[i * 4]].name; v.weights = [0, 1, 2, 3].filter((k) => sw[i * 4 + k] > 0).map((k) => [S.bones[si[i * 4 + k]].name, sw[i * 4 + k] / 255]);
      def.edit(v, S);
      for (let k = 0; k < 4; k++) { X[i * 4 + k] = v.x[k]; Y[i * 4 + k] = v.y[k]; }
      aux[i * 4] = Math.round(clamp(v.ao, 0, 1) * 255); aux[i * 4 + 1] = Math.round(clamp(v.face, 0, 1) * 255);
      if (v.skin) {
        const sk = v.skin.filter((s) => s[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4); let tot = 0; for (const s of sk) tot += s[1];
        let acc = 0; for (let k = 0; k < 4; k++) { si[i * 4 + k] = sk[k] ? S.bi[sk[k][0]] : 0; sw[i * 4 + k] = sk[k] ? Math.round((sk[k][1] / tot) * 255) : 0; acc += sw[i * 4 + k]; }
        sw[i * 4] = clamp(sw[i * 4] + 255 - acc, 0, 255);
      }
    }
  }
  if (def.soften) soften(geo, S, n0, si, sw, pos, def.soften);
  const I0 = geo.index.array, I = new (n > 65535 ? Uint32Array : Uint16Array)(I0.length + M.idx.length);
  I.set(I0); for (let i = 0; i < M.idx.length; i++) I[I0.length + i] = M.idx[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  geo.userData.merged = true;
}

/** Diffuse skin weights over the baked surface to remove hard seams between unrelated bones. */
function soften(geo, S, n, si, sw, pos, { iters = 8, amount = 0.5, mask }) {
  const nb = S.bones.length, I = geo.index.array;
  let W = new Float32Array(n * nb), W2 = new Float32Array(n * nb);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) W[i * nb + si[i * 4 + k]] += sw[i * 4 + k] / 255;
  const M = new Float32Array(n).fill(1);
  if (mask) for (let i = 0; i < n; i++) M[i] = mask([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], S.bones[si[i * 4]].name, i);
  const used = []; for (let b = 0; b < nb; b++) { for (let i = 0; i < n; i++) if (W[i * nb + b] > 0) { used.push(b); break; } }
  const cnt = new Float32Array(n);
  for (let i = 0; i < I.length; i++) cnt[I[i]] += 2;
  for (let it = 0; it < iters; it++) {
    W2.fill(0);
    for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) {
      const a = I[i + k] * nb, b = I[i + ((k + 1) % 3)] * nb;
      for (const u of used) { W2[a + u] += W[b + u]; W2[b + u] += W[a + u]; }
    }
    for (let i = 0; i < n; i++) {
      const m = amount * M[i], o = i * nb, c = 1 / Math.max(cnt[i], 1);
      for (const u of used) W2[o + u] = W[o + u] + (W2[o + u] * c - W[o + u]) * m;
    }
    [W, W2] = [W2, W];
  }
  const top = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    if (M[i] <= 0) continue;
    const o = i * nb, best = used.slice().sort((a, b) => W[o + b] - W[o + a]);
    let tot = 0; for (let k = 0; k < 4; k++) { top[k] = best[k] ?? 0; tot += best[k] !== undefined ? W[o + top[k]] : 0; }
    let acc = 0;
    for (let k = 0; k < 4; k++) { const w = best[k] !== undefined ? Math.round((W[o + top[k]] / tot) * 255) : 0; si[i * 4 + k] = w ? top[k] : 0; sw[i * 4 + k] = w; acc += w; }
    sw[i * 4] = clamp(sw[i * 4] + 255 - acc, 0, 255);
  }
}

/**
 * Kit creature with extras: def.mesh(M, S) adds hand-built parts, def.edit(v, S) adjusts baked vertices,
 * and shaders see vX (xyz local coords, w part id) and vY (x outline width, yzw free).
 */
export function ratCreature(def) {
  def.glslHead = `varying vec4 vX; varying vec4 vY; uniform vec4 uRat;\n${GLSL_LIB}\n${def.glslHead || ''}`;
  const user = def.attach;
  def.attach = (ctx) => {
    const S = mod.sculpt(), geo = ctx.mesh.geometry;
    if (!geo.userData.merged) { const M = new Mesher(S); def.mesh?.(M, S); merge(geo, M, S, def); }
    ctx.mesh.boundingBox.copy(geo.boundingBox); ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.8;
    const mat = ctx.mesh.material, prev = mat.onBeforeCompile;
    ctx.u.uRat = { value: new THREE.Vector4() };
    mat.customProgramCacheKey = () => 'ratfam-' + def.id;
    mat.onBeforeCompile = (s) => {
      prev(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aX; attribute vec4 aY; varying vec4 vX; varying vec4 vY; uniform vec4 uRat;')
        .replace('vAux=aAux;', `vAux=aAux; vX=aX; vY=aY; ${def.vert || ''}`);
    };
    const line = ctx.pivot.children.find((c) => c.isSkinnedMesh && c !== ctx.mesh);
    if (line && !line.material.userData.rat) {
      const lm = line.material, lp = lm.onBeforeCompile; lm.userData.rat = true;
      lm.customProgramCacheKey = () => 'ratfam-outline';
      lm.onBeforeCompile = (s) => {
        lp(s);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aY;').replace('mvPosition.xyz +=', 'wpx *= aY.x; mvPosition.xyz +=');
      };
    }
    return user ? user(ctx) : null;
  };
  const mod = creature(def);
  return mod;
}

// ---------- shading ----------
export const GLSL_LIB = /* glsl */`
float rEll3(vec3 p, vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }
float rSmax(float a, float b, float k){ return -cSmin(-a,-b,k); }
float rBox(vec2 p, vec2 b, float r){ vec2 d=abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
float rCap(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r0,r1,h); }
vec3 rPal(int i, float y){ return mix(uPal2[i], uPal[i], smoothstep(uMat[i].z, uMat[i].w, y)); }
float rTri(float x){ return abs(fract(x)-.5)*2.; }
float rHash(float n){ return fract(sin(n*127.1)*43758.5453); }
float rFill(float d, float w){ w = max(w, clamp(fwidth(d), 1e-5, .02)*.75); return 1.-smoothstep(-w, w, d); }
`;

export function faceFrame(n) {
  const N = V(n).normalize(), up = Math.abs(N.y) > 0.98 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const R = new THREE.Vector3().crossVectors(up, N).normalize();
  return { N: A(N), R: A(R), U: A(new THREE.Vector3().crossVectors(N, R)) };
}

/**
 * Custom expressive eye drawn in glslFace. Shape is an almond: `shape` is GLSL returning float d from vec2 e.
 * e.x points outward from the face center.
 */
export function eyeGLSL(E) {
  const F = faceFrame(E.n), { w, h } = E, s = Math.min(w, h), lw = (E.line ?? 1) * s;
  const ir = E.ir || [w * 0.8, h * 0.9], io = E.io || [-0.2, 0], pr = E.pr || [0.3, 0.6];
  return /* glsl */`{
  vec3 ed = q - ${g3(E.at)};
  vec2 e = vec2(dot(ed, ${g3(F.R)}), dot(ed, ${g3(F.U)}));
  if (abs(dot(ed, ${g3(F.N)})) < ${f5(E.depth || Math.max(w, h) * 1.4)} && length(e) < ${f5(Math.max(w, h) * 2.3)}) {
    const float S = ${f5(s)}; vec2 er = ${g2(w, h)};
    float blink=max(uEye.x, ${f5(E.lid || 0)}*(1.-uEye2.z)), angry=max(uEye.y, ${f5(E.angry || 0)}), happy=uEye.z, hurt=uEye.w;
    ${E.blush === false ? '' : `float bl = 1.-smoothstep(0., S, length((e-vec2(er.x*.35,-er.y*1.35))*vec2(.7,1.4))); col = mix(col, vec3(1.,.22,.18), bl*.35*uFace.y);`}
    e = cRot(${f5(E.tilt || 0)})*e;
    e /= 1.+uEye2.z*.08;
    float shape = ${E.shape || 'cEll(e, er)'};
    float ux = clamp(e.x/er.x,-1.2,1.2), bow = max(1.-ux*ux,0.), ob = 1.-blink, closeY = -er.y*.25;
    float top = mix(er.y*1.15, closeY, blink) - angry*er.y*(${f5(E.angryK ?? 0.5)} - .5*ux)*ob + bow*er.y*mix(.15,-.12,blink);
    float bot = mix(-er.y*1.15, closeY, blink) + bow*er.y*mix(-.15,-.12,blink) + (angry*.15+happy*.4)*er.y*ob;
    float ap = max(shape, max(e.y-top, bot-e.y));
    float emote = smoothstep(.35,.6,max(happy,hurt));
    float vis = (1.-emote)*(1.-smoothstep(.88,1.,blink));
    float inside = cFill(ap)*vis;
    vec3 ec = mix(uWhite, uWhite*vec3(.7,.7,.85), smoothstep(-S*.5,-S*.05,max(e.y-top, e.y<0.?-1.:shape))*.5);
    vec2 ip = e - er*${g2(io[0], io[1])} - vec2(uEye2.x*side, uEye2.y)*er*.14;
    vec2 ir = ${g2(ir[0], ir[1])}*(1.-uEye2.z*.12);
    float id = cEll(ip, ir), gy = ip.y/ir.y;
    vec3 ic = mix(uIris2, uIris, smoothstep(-.9,-.1,gy)); ic = mix(ic, uIris3, smoothstep(0.,.85,gy));
    ic = mix(ic, uIris3*.45, smoothstep(-S*.16,-S*.01,id)*.8);
    ec = mix(ec, ic, cFill(id));
    ${pr[0] > 0 ? `vec2 pp = ip - vec2(0., ir.y*${f5(E.py ?? 0.05)});
    vec2 prr = ir*${g2(pr[0], pr[1])}*vec2(uEye2.w*uEye2.w, 1.);
    ${E.slit ? 'pp.x *= 1.+1.2*pow(min(abs(pp.y)/prr.y,1.5),2.);' : ''}
    ec = mix(ec, vec3(.012,.008,.02), cFill(cEll(pp, prr)));` : ''}
    vec2 gp = vec2(ip.x*side, ip.y); float gs = ${f5(E.glint ?? 1)};
    vec2 gc = vec2(ir.x*${f5(E.gx ?? 0.34)}, ir.y*${f5(E.gy ?? 0.4)}-angry*ir.y*.18);
    float gl = max(cFill(cEll(gp-gc, vec2(S*.24, S*.27)*gs)), cFill(length(gp+vec2(ir.x*.36, ir.y*.42))-S*.1*gs));
    ec = mix(ec, vec3(1.), gl); gGlint = gl*inside;
    float ow = mix(.05,.17,smoothstep(-er.y*.6,er.y*.6,e.y))*${f5(lw)};
    float outline = cFill(max(shape-ow, max(e.y-top-${f5(lw * 0.17)}, bot-e.y-${f5(lw * 0.06)})))*vis;
    float closed = cFill(max(abs(e.y-(closeY-bow*er.y*.12))-S*.1*(.35+.65*bow), abs(e.x)-er.x*.95))*smoothstep(.8,.95,blink)*(1.-emote);
    col = mix(col, uLine*.35, max(outline,closed));
    col = mix(col, ec, inside); gEye = inside;
    float R = min(er.x, er.y*1.2)*.85; vec2 hp = e-vec2(0.,-R*.75);
    col = mix(col, uLine*.35, cFill(max(abs(length(hp*vec2(1.,.85))-R)-S*.14, -hp.y+R*.15))*smoothstep(.35,.6,happy)*(1.-smoothstep(.35,.6,hurt)));
    float hd = min(cSeg(e, vec2(R*.85,R*.7), vec2(-R*.7,0.)), cSeg(e, vec2(R*.85,-R*.7), vec2(-R*.7,0.)))-S*.15;
    col = mix(col, uLine*.35, cFill(hd)*smoothstep(.35,.6,hurt));
    ${E.after || ''}
  }
}`;
}

// ---------- animation ----------
/** Full channel set so the kit's defaults never leak into battle, windup or strike. */
export const full = (o) => ({ ...NEUTRAL, ...Object.fromEntries(Object.entries(o).flatMap(([k, v]) => (k in NEUTRAL ? [[k, v]] : [[k + 'L', v], [k + 'R', v]]))) });

/** Build the fast (no windup) variant of an attack-like clip. */
export function fastClip(dur, wind, strike, hold, at = 0.25, end = 0.6) {
  return clip(dur, [[0, wind], [at, strike, 'snap'], [end, hold || strike], [1, {}]]);
}

export class Spring {
  constructor(k = 120, c = 10) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(target, dt) {
    const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4();
export const euler = (out, x, y, z) => out.setFromEuler(_e.set(x, y, z, 'YXZ'));
export function basis(out, dir, pole) {
  _y.copy(dir).normalize(); _x.crossVectors(_y, pole); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

const hulls = new WeakMap();
const DIRS = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) DIRS.push(new THREE.Vector3(x, y, z).normalize());
function hullOf(geo, bones) {
  if (hulls.has(geo)) return hulls.get(geo);
  const P = geo.attributes.position, SI = geo.attributes.skinIndex, n = bones.length;
  const best = new Float32Array(n * DIRS.length).fill(-1e9), idx = new Int32Array(n * DIRS.length).fill(-1);
  for (let i = 0; i < P.count; i++) {
    const b = SI.getX(i), x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    for (let d = 0; d < DIRS.length; d++) { const D = DIRS[d], s = x * D.x + y * D.y + z * D.z, j = b * DIRS.length + d; if (s > best[j]) { best[j] = s; idx[j] = i; } }
  }
  const H = bones.map((b, i) => [...new Set(idx.subarray(i * DIRS.length, (i + 1) * DIRS.length))].filter((j) => j >= 0).map((j) => new THREE.Vector3().fromBufferAttribute(P, j).sub(b.userData.bind)));
  hulls.set(geo, H); return H;
}

/** Model-space forward kinematics over the kit skeleton. */
export class Rig {
  constructor(ctx) {
    this.ctx = ctx; this.bones = ctx.bones; this.B = ctx.B;
    this.bones.forEach((b, i) => { b.userData.i = i; b.userData.wp = new THREE.Vector3(); b.userData.wq = new THREE.Quaternion(); });
    this.hull = hullOf(ctx.mesh.geometry, this.bones);
    this.st = {};
  }
  reset() { for (const b of this.bones) { b.position.copy(b.userData.rest); b.quaternion.identity(); b.scale.set(1, 1, 1); } }
  fk(b) {
    const u = b.userData;
    if (u.i === 0) { u.wp.copy(b.position); u.wq.copy(b.quaternion); return b; }
    const p = b.parent.userData; u.wp.copy(b.position).applyQuaternion(p.wq).add(p.wp); u.wq.multiplyQuaternions(p.wq, b.quaternion); return b;
  }
  fkAll(from = 0) { for (let i = from; i < this.bones.length; i++) this.fk(this.bones[i]); }
  /** Set local rotation and refresh. */
  rot(b, x, y, z) { euler(b.quaternion, x, y, z); return this.fk(b); }
  /** Set model-space rotation. */
  setQ(b, q) { b.quaternion.copy(_q.copy(b.parent.userData.wq).invert()).multiply(q); return this.fk(b); }
  setP(b, p) { const u = b.parent.userData; b.position.copy(p).sub(u.wp).applyQuaternion(_q.copy(u.wq).invert()); return this.fk(b); }
  /** Where a bind-space point attached to b is now. */
  at(b, p, out) { return out.copy(p).sub(b.userData.bind).applyQuaternion(b.userData.wq).add(b.userData.wp); }
  low(b) {
    const u = b.userData; let lo = 1e9;
    for (const h of this.hull[u.i]) lo = Math.min(lo, _v.copy(h).applyQuaternion(u.wq).y + u.wp.y);
    return lo;
  }
  lowest(skip) { let lo = 1e9; for (const b of this.bones) if (!skip || !skip.has(b)) lo = Math.min(lo, this.low(b)); return lo; }
}

export class Leg {
  constructor(rig, up, lo, ft, pole) {
    Object.assign(this, { rig, up: rig.B[up], lo: rig.B[lo], ft: rig.B[ft] });
    const h = this.up.userData.bind, k = this.lo.userData.bind, a = this.ft.userData.bind;
    this.rest = a.clone(); this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.pole = V(pole).normalize();
    this.i1 = basis(new THREE.Quaternion(), new THREE.Vector3().subVectors(k, h), this.pole).invert();
    this.i2 = basis(new THREE.Quaternion(), new THREE.Vector3().subVectors(a, k), this.pole).invert();
    this.t = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.pl = new THREE.Vector3();
    this.D = new THREE.Vector3(); this.K = new THREE.Vector3(); this.E = new THREE.Vector3(); this.P = new THREE.Vector3(); this.Q = new THREE.Quaternion();
  }
  /** Solve, then raise the target if the foot would dip below `floor`. */
  plant(poleQ, floor = 0) {
    this.solve(poleQ);
    for (let i = 0; i < 2; i++) {
      const lo = Math.min(this.rig.low(this.ft), this.rig.low(this.lo));
      if (lo >= floor - 0.002) break;
      this.t.y = Math.max(this.t.y, this.ft.userData.wp.y) + (floor - lo); this.solve(poleQ);
    }
  }
  /** Solve toward this.t with foot rotation this.q. poleQ rotates the bend direction. */
  solve(poleQ) {
    const { rig, up, lo, ft, D, K, E, P, Q, l1, l2 } = this;
    rig.fk(up); const H = up.userData.wp;
    this.pl.copy(this.pole); if (poleQ) this.pl.applyQuaternion(poleQ);
    D.subVectors(this.t, H); let d = Math.max(D.length(), 1e-5); D.divideScalar(d);
    d = clamp(d, Math.max(Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.35), (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    P.copy(this.pl).addScaledVector(D, -this.pl.dot(D)).normalize();
    K.copy(H).addScaledVector(D, al).addScaledVector(P, hg); E.copy(H).addScaledVector(D, d);
    rig.setQ(up, basis(Q, _w.subVectors(K, H), this.pl).multiply(this.i1));
    rig.setQ(lo, basis(Q, _w.subVectors(E, K), this.pl).multiply(this.i2));
    rig.setQ(ft, this.q);
  }
}

/**
 * A chain posed by aiming each segment. `pts` are bind points (n+1).
 */
export class Chain {
  constructor(rig, names, tip) {
    this.rig = rig; this.b = names.map((n) => rig.B[n]); this.n = this.b.length;
    this.bind = [...this.b.map((b) => b.userData.bind.clone()), V(tip)];
    this.dir = []; this.len = [];
    for (let i = 0; i < this.n; i++) { const d = new THREE.Vector3().subVectors(this.bind[i + 1], this.bind[i]); this.len.push(d.length()); this.dir.push(d.normalize()); }
    this.p = this.bind.map((v) => v.clone());
    this.q = new THREE.Quaternion();
  }
  /** Apply model-space points this.p, carrying twist along from the parent. */
  apply() {
    const { rig, b } = this; this.q.copy(b[0].parent.userData.wq);
    for (let i = 0; i < this.n; i++) {
      _v.copy(this.dir[i]).applyQuaternion(this.q); _w.subVectors(this.p[i + 1], this.p[i]).normalize();
      this.q.premultiply(_q2.setFromUnitVectors(_v, _w));
      rig.setQ(b[i], this.q);
    }
  }
  /** Keep segment lengths and stay above floor(i). */
  relax(floor, iters = 1) {
    for (let it = 0; it < iters; it++) for (let i = 0; i < this.n; i++) {
      const a = this.p[i], c = this.p[i + 1], f = floor(i + 1);
      _v.subVectors(c, a).setLength(this.len[i]); c.copy(a).add(_v);
      if (c.y < f) {
        const dy = clamp(f - a.y, -this.len[i] * 0.95, this.len[i] * 0.95), hz = Math.hypot(_v.x, _v.z) || 1e-4, s = Math.sqrt(this.len[i] ** 2 - dy * dy) / hz;
        c.set(a.x + _v.x * s, a.y + dy, a.z + _v.z * s);
      }
    }
  }
}

/** Wraps a per-instance rig factory into an anim.pose callback. */
export function poser(setup, pose) {
  return (ctx) => {
    if (!ctx.rig) { ctx.rig = new Rig(ctx); setup(ctx.rig, ctx); }
    const r = ctx.rig; r.reset(); r.fk(r.bones[0]); pose(r, ctx, ctx.o);
  };
}

/** Periodic burst 0..1 used for twitches and sniffs. */
export const burst = (t, period, len, off = 0) => { const x = ((t + off) % period + period) % period; return x < len ? Math.sin((x / len) * Math.PI) : 0; };

// ---------- hinged mouth ----------
/**
 * Mouth with a separate lower jaw. `hinge` is the pivot, `pitch` tilts the lip plane (+ = front lower),
 * `len` runs from the hinge to the front of the lips.
 */
export function mouthRig({ hinge, pitch = 0, len = 0.3, width = 0.12, depth = 0.06, corner = 0.06 }) {
  const D = [0, -Math.sin(pitch), Math.cos(pitch)], U = [0, Math.cos(pitch), Math.sin(pitch)];
  const M = {
    hinge, pitch, len, width, D, U,
    at: (d, o = 0, x = 0) => [x, hinge[1] + D[1] * d + U[1] * o, hinge[2] + D[2] * d + U[2] * o],
    local: (p) => { const dy = p[1] - hinge[1], dz = p[2] - hinge[2]; return [dy * D[1] + dz * D[2], dy * U[1] + dz * U[2]]; },
    /** Flatten the underside of the upper jaw and hollow the palate. */
    cutUpper(S, { k = 0.012, recess = 0.03, rw = width * 0.7, rl = len * 0.42, rd = len * 0.55, drop = 0.3 } = {}) {
      const L = len + 0.3;
      S.carve(() => S.box(M.at(corner + L / 2, -drop), [0.6, drop, L / 2], { rot: [pitch, 0, 0], round: 0.03 }), k);
      if (recess > 0) S.carve(() => S.ball(M.at(rd, 0), [rw, recess, rl], { rot: [pitch, 0, 0] }), 0.01);
    },
    /** Flatten the top of the lower jaw and hollow it. */
    cutLower(S, { k = 0.01, recess = 0.03, rw = width * 0.65, rl = len * 0.4, rd = len * 0.55, lift = 0.004 } = {}) {
      S.trim(() => S.plane(M.at(0, lift), U), k);
      if (recess > 0) S.carve(() => S.ball(M.at(rd, lift), [rw, recess, rl], { rot: [pitch, 0, 0] }), 0.01);
    },
    glsl: `vec2 mLoc(vec3 p){ vec2 r = p.yz - ${g2(hinge[1], hinge[2])}; return vec2(dot(r, ${g2(D[1], D[2])}), dot(r, ${g2(U[1], U[2])})); }`,
  };
  return M;
}

/**
 * Connected mouth sculpted open. `open` is the bind-pose angle between the lips.
 * Returns helpers to place geometry on either jaw and to weight vertices.
 */
export function gape({ hinge, pitch = 0, open = 0.6, len = 0.3 }) {
  const fr = (a) => ({ a, D: [0, -Math.sin(a), Math.cos(a)], U: [0, Math.cos(a), Math.sin(a)] });
  const up = fr(pitch), lo = fr(pitch + open), md = fr(pitch + open / 2);
  const at = (f, d, o = 0, x = 0) => [x, hinge[1] + f.D[1] * d + f.U[1] * o, hinge[2] + f.D[2] * d + f.U[2] * o];
  const loc = (f, p) => { const dy = p[1] - hinge[1], dz = p[2] - hinge[2]; return [dy * f.D[1] + dz * f.D[2], dy * f.U[1] + dz * f.U[2]]; };
  return {
    hinge, pitch, open, len, up, lo, md,
    U: (d, o, x) => at(up, d, o, x), L: (d, o, x) => at(lo, d, o, x), C: (d, o, x) => at(md, d, o, x),
    locU: (p) => loc(up, p), locL: (p) => loc(lo, p), locC: (p) => loc(md, p),
    /** Carve a clean wedge through the full width, starting `from` ahead of the hinge. */
    wedge(S, { from = 0.05, k = 0.012, half = 0.5, to = len + 0.15, n = 16 } = {}) {
      S.carve(() => {
        for (let i = 0; i <= n; i++) {
          const d = lerp(from, to, i / n), r = Math.max(0.006, d * Math.sin(open / 2));
          S.limb(at(md, d, 0, -half), at(md, d, 0, half), r, r, { k: 0.004 });
        }
      }, k);
    },
    /** Carve a rounded opening: an oval tunnel along the mid axis that widens toward the front. */
    hollow(S, { from = 0.05, to = len + 0.12, w0 = 0.06, w1 = 0.1, k = 0.015, n = 10, grow = 1, flare = 0, flareAt = 0.6 } = {}) {
      S.carve(() => {
        for (let i = 0; i <= n; i++) {
          const u = i / n, d = lerp(from, to, u), h = Math.max(0.01, d * Math.tan(open / 2) * grow);
          S.ball(at(md, d), [lerp(w0, w1, smooth(0, 0.7, u)) + flare * smooth(flareAt, 1, u), h, Math.max(0.03, ((to - from) / n) * 1.6)], { rot: [md.a, 0, 0], k: 0.02 });
        }
      }, k);
    },
    /** Signed distance (negative inside) of the mouth lining. w(d) is the half-width of the lining. */
    lining(p, w, { front = len * 0.92, depthU = 0.012, depthL = 0.04, from = 0 } = {}) {
      const [, ou] = loc(up, p), [, ol] = loc(lo, p), [d] = loc(md, p);
      return Math.max(ou - depthU, -ol - depthL, Math.abs(p[0]) - w(d), from - d, d - front);
    },
    /** Jaw weight 0..1. */
    weight(p, { soft = 0.5, reach = 0.25, behind = 0.1 } = {}) {
      const [d, o] = loc(md, p);
      const s = Math.max(0.02, Math.abs(d) * Math.tan(open / 2) * soft + 0.03 * (1 - smooth(0, 0.2, d)));
      const w = smooth(s, -s, o);
      const [dl, ol] = loc(lo, p);
      return w * smooth(-behind, behind * 0.6, d) * (1 - smooth(reach, reach + 0.12, -ol));
    },
    /** Rotation to apply for an opening fraction (1 = bind). */
    rot: (k) => (k - 1) * open,
    glsl: `vec2 gU(vec3 p){ vec2 r = p.yz - ${g2(hinge[1], hinge[2])}; return vec2(dot(r, ${g2(up.D[1], up.D[2])}), dot(r, ${g2(up.U[1], up.U[2])})); }
vec2 gL(vec3 p){ vec2 r = p.yz - ${g2(hinge[1], hinge[2])}; return vec2(dot(r, ${g2(lo.D[1], lo.D[2])}), dot(r, ${g2(lo.U[1], lo.U[2])})); }
vec2 gC(vec3 p){ vec2 r = p.yz - ${g2(hinge[1], hinge[2])}; return vec2(dot(r, ${g2(md.D[1], md.D[2])}), dot(r, ${g2(md.U[1], md.U[2])})); }`,
  };
}

// ---------- posing helpers ----------
/** Foot cycle: returns [forward offset -1..1, lift 0..1]. */
export function step(ph, duty = 0.5) {
  const u = ((ph % 1) + 1) % 1;
  if (u < duty) return [1 - (2 * u) / duty, 0];
  const s = (u - duty) / (1 - duty);
  return [-1 + 2 * (s * s * (3 - 2 * s)), Math.sin(s * Math.PI)];
}

/** Tracks world motion of the creature for secondary motion and gait speed. */
export class Motion {
  constructor() { this.prev = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.speed = 0; this.yaw = 0; this.turn = 0; this.init = false; this.ph = 0; }
  update(ctx) {
    const c = ctx.c, dt = ctx.dt; if (!c || dt <= 0) return;
    const o = c.obj, s = Math.max(o.scale.x, 1e-3);
    if (!this.init) { this.prev.copy(o.position); this.yaw = o.rotation.y; this.init = true; }
    _v.subVectors(o.position, this.prev).divideScalar(dt * s); this.prev.copy(o.position);
    if (_v.length() > 40) _v.set(0, 0, 0);
    this.vel.lerp(_v, 1 - Math.exp(-12 * dt));
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    let dy = o.rotation.y - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw = o.rotation.y;
    this.turn = damp(this.turn, clamp(dy / dt, -8, 8), 8, dt);
  }
}

/**
 * Pose a tail chain. Each segment keeps its bind direction relative to `frameQ`, then is bent by
 * fn(i, f, out) which fills out.{yaw, pitch} as per-segment increments.
 */
const _tq = new THREE.Quaternion(), _td = new THREE.Vector3(), _ta = new THREE.Vector3(), _tb = { yaw: 0, pitch: 0, mixTo: null, mix: 0 };
const UP = new THREE.Vector3(0, 1, 0), XA = new THREE.Vector3(1, 0, 0);
export function poseTail(ch, frameQ, fn, floor) {
  const root = ch.b[0]; ch.rig.fk(root); ch.p[0].copy(root.userData.wp);
  _tq.copy(frameQ);
  for (let i = 0; i < ch.n; i++) {
    _tb.yaw = _tb.pitch = 0; _tb.mix = 0; _tb.mixTo = null;
    fn(i, (i + 1) / ch.n, _tb);
    _td.copy(ch.dir[i]).applyQuaternion(_tq);
    if (_tb.yaw) { _q2.setFromAxisAngle(UP, _tb.yaw); _tq.premultiply(_q2); _td.applyQuaternion(_q2); }
    if (_tb.pitch) {
      _ta.crossVectors(_td, UP); if (_ta.lengthSq() < 1e-4) _ta.copy(XA).applyQuaternion(frameQ); _ta.normalize();
      _q2.setFromAxisAngle(_ta, _tb.pitch); _tq.premultiply(_q2); _td.applyQuaternion(_q2);
    }
    if (_tb.mix > 0 && _tb.mixTo) _td.lerp(_tb.mixTo, _tb.mix).normalize();
    ch.p[i + 1].copy(ch.p[i]).addScaledVector(_td, ch.len[i]);
    const f = floor(i + 1), a = ch.p[i], c = ch.p[i + 1];
    if (c.y < f) {
      const L = ch.len[i], dy = clamp(f - a.y, -L * 0.95, L * 0.95); let hz = Math.hypot(_td.x, _td.z);
      if (hz < 1e-3) { _td.set(0, 0, -1); hz = 1; }
      const s = Math.sqrt(L * L - dy * dy) / hz; c.set(a.x + _td.x * s, a.y + dy, a.z + _td.z * s);
    }
  }
  ch.apply();
}

/** Lift `bone` (and refresh descendants) so that none of `list` dips below y0. */
export function keepAbove(rig, bone, list, y0 = 0) {
  rig.fkAll(bone.userData.i);
  let lo = 1e9; for (const b of list) lo = Math.min(lo, rig.low(b));
  if (lo < y0) { bone.position.y += y0 - lo; rig.fkAll(bone.userData.i); }
  return lo;
}
