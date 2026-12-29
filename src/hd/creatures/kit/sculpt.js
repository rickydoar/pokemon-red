import * as THREE from 'three';

// Declarative sculpting used by species files. The same description drives the offline baker
// (tools/bake/kit.mjs) and the runtime. Model space: faces +Z, +X is the creature's left, feet at y=0.
// Author at roughly 1 unit tall; `size` on the species scales it into the game.

const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
const arr = (v) => [v.x, v.y, v.z];
export const T = { ELL: 0, CONE: 1, BOX: 2, PLANE: 3, TORUS: 4 };
export const OP = { add: 0, sub: 1, cut: 2, paint: 3, unpaint: 4, clip: 5 };

function axes(o) {
  const m = new THREE.Matrix4();
  if (o.dir) { // point local +Z along dir, local +Y toward up
    const z = V(o.dir).normalize(); let up = V(o.up || [0, 1, 0]);
    if (Math.abs(up.dot(z)) > 0.99) up.set(0, 0, z.y > 0 ? -1 : 1);
    const x = new THREE.Vector3().crossVectors(up, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
    m.makeBasis(x, y, z);
    if (o.roll) m.multiply(new THREE.Matrix4().makeRotationZ(o.roll));
  } else if (o.rot) m.makeRotationFromEuler(new THREE.Euler(o.rot[0], o.rot[1], o.rot[2], 'YXZ'));
  const e = m.elements; return [[e[0], e[1], e[2]], [e[4], e[5], e[6]], [e[8], e[9], e[10]]];
}

// JS mirror of the baker's distance functions, used to find surface points.
export function evalPrim(P, p) {
  if (P.type === T.CONE) {
    const a = V(P.a), ba = V(P.b).sub(a); let q = p.clone().sub(a);
    if (P.flat !== 1) { const u = V(P.up); q.addScaledVector(u, q.dot(u) * (1 / P.flat - 1)); }
    const t = Math.max(0, Math.min(1, q.dot(ba) / Math.max(ba.lengthSq(), 1e-9)));
    return (q.addScaledVector(ba, -t).length() - (P.r[0] + (P.r[1] - P.r[0]) * t)) * Math.min(1, P.flat);
  }
  const w = p.clone().sub(V(P.a)), x = w.dot(V(P.ax)), y = w.dot(V(P.ay)), z = w.dot(V(P.az)), r = P.r;
  if (P.type === T.PLANE) return y;
  if (P.type === T.TORUS) return Math.hypot(Math.hypot(x, z) - r[0], y) - r[1];
  if (P.type === T.BOX) { const ex = Math.abs(x) - r[0] + P.round, ey = Math.abs(y) - r[1] + P.round, ez = Math.abs(z) - r[2] + P.round; return Math.hypot(Math.max(ex, 0), Math.max(ey, 0), Math.max(ez, 0)) + Math.min(Math.max(ex, ey, ez), 0) - P.round; }
  const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]), k1 = Math.hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2);
  return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
}
const smin = (a, b, k) => { if (k <= 1e-6) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

export class Sculpt {
  constructor(def) {
    this.def = def; this.bones = []; this.bi = {}; this.prims = []; this.parts = []; this.shells = [{ h: def.res || 0.006, floor: def.floor ?? -1e3, tris: def.tris || 14000 }];
    this.layers = Object.keys(def.colors || {}); if (this.layers.length > 8) throw new Error('at most 8 paint colors');
    this.groups = ['body']; this.cur = { bone: 'root', shell: 0, grp: 0, layer: -1, k: def.blend ?? 0.04, op: 0, mask: 0 };
    this.mir = 1; this.chains = {}; this.face = {};
    this.bone('root', null, [0, 0, 0]);
  }
  // ---- skeleton ----
  nm(n) { return this.mir < 0 ? n.replace(/L$/, 'R') : n; }
  pt(p) { return [p[0] * this.mir, p[1], p[2]]; }
  bone(name, parent, pos, o = {}) {
    const n = this.nm(name); if (n in this.bi) throw new Error('duplicate bone ' + n);
    const par = parent === null ? -1 : this.idx(parent);
    this.bi[n] = this.bones.length; this.bones.push({ name: n, parent: par, pos: this.pt(pos), ...o }); this.cur.bone = n; return this;
  }
  idx(n) { const m = this.nm(n); const i = this.bi[m] ?? this.bi[n]; if (i === undefined) throw new Error('unknown bone ' + n); return i; }
  on(n) { this.cur.bone = this.bones[this.idx(n)].name; return this; }
  /** Run fn twice; inside, author the +X side and name bones with a trailing L. */
  both(fn) { const c = { ...this.cur }; this.mir = 1; fn(1); this.cur = { ...c }; this.mir = -1; fn(-1); this.mir = 1; this.cur = c; return this; }
  /** Temporarily change defaults: { bone, color, k, group }. */
  with(o, fn) { const c = { ...this.cur }; if (o.bone) this.on(o.bone); if ('color' in o) this.cur.layer = this.layer(o.color); if (o.k !== undefined) this.cur.k = o.k; if (o.group) this.cur.grp = this.group(o.group); fn(); this.cur = c; return this; }
  /** A separate, non-blending shell (armor plates, rocks, shells). */
  shell(o, fn) { const c = { ...this.cur }; this.shells.push({ h: o.res || this.shells[0].h, floor: o.floor ?? -1e3, tris: o.tris || 4000 }); this.cur.shell = this.shells.length - 1; if (o.color) this.cur.layer = this.layer(o.color); if (o.group) this.cur.grp = this.group(o.group); fn(); this.cur = c; return this; }
  layer(c) { if (c === null || c === undefined || c === 'base') return -1; const i = this.layers.indexOf(c); if (i < 0) throw new Error('unknown color ' + c); return i; }
  group(g) { let i = this.groups.indexOf(g); if (i < 0) { i = this.groups.length; this.groups.push(g); } return i; }

  _prim(type, a, b, r, o) {
    let [ax, ay, az] = axes(o), up = o.up || [0, 1, 0];
    if (this.mir < 0) { const f = (v) => [-v[0], v[1], v[2]]; ax = f(ax); ay = f(ay); az = f(az); up = f(up); }
    const op = o.op ?? this.cur.op;
    const P = { type, op, shell: op >= 3 ? (o.shell ?? -1) : this.cur.shell, bone: o.bone ? this.idx(o.bone) : this.bi[this.cur.bone], bone2: o.bone2 ? this.idx(o.bone2) : -1,
      layer: 'color' in o ? this.layer(o.color) : this.cur.layer, mask: this.cur.mask, grp: o.group ? this.group(o.group) : this.cur.grp,
      k: o.k ?? (op >= 3 ? 0 : this.cur.k), round: o.round ?? 0.01, nAmp: o.noise || 0, nFreq: o.freq || 12, flat: o.flat ?? 1,
      a: this.pt(a), b: this.pt(b || a), r, ax, ay, az, up };
    this.prims.push(P); return this;
  }
  // ---- shapes. o: { k, color, bone, group, rot:[x,y,z], dir, up, roll, noise, freq } ----
  ball(c, r, o = {}) { return this._prim(T.ELL, c, c, typeof r === 'number' ? [r, r, r] : r, o); }
  /** Tapered capsule. o.flat < 1 squashes it along o.up. o.bone2 blends toward a second bone. */
  limb(a, b, r0, r1 = r0, o = {}) {
    if (o.flat !== undefined && o.flat !== 1) { const d = V(b).sub(V(a)).normalize(), u = V(o.up || [0, 1, 0]); u.addScaledVector(d, -u.dot(d)); if (u.lengthSq() < 1e-6) u.set(0, 0, 1); o = { ...o, up: arr(u.normalize()) }; }
    return this._prim(T.CONE, a, b, [r0, r1, 0], o);
  }
  /** Smooth tube through points with per-point radii. o.bones: one bone per segment. */
  tube(pts, radii, o = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'), n = pts.length - 1, sub = o.sub || 3;
    const R = (t) => { const f = Math.min(n - 1e-6, t * n), i = Math.floor(f); return radii[i] + (radii[i + 1] - radii[i]) * (f - i); };
    for (let i = 0; i < n * sub; i++) {
      const t0 = i / (n * sub), t1 = (i + 1) / (n * sub), seg = Math.floor(i / sub);
      const q = { ...o, k: i ? (o.inner ?? 0.005) : o.k }; if (o.bones) q.bone = o.bones[Math.min(seg, o.bones.length - 1)];
      if (o.colorAt) q.color = o.colorAt((t0 + t1) / 2);
      this.limb(arr(c.getPoint(t0)), arr(c.getPoint(t1)), R(t0), R(t1), q);
    }
    return this;
  }
  box(c, half, o = {}) { return this._prim(T.BOX, c, c, half, o); }
  ring(c, R, r, o = {}) { return this._prim(T.TORUS, c, c, [R, r, 0], o); }
  /** Half-space: inside is opposite `normal`. */
  plane(c, normal, o = {}) { const n = V(normal).normalize(), x = new THREE.Vector3().crossVectors(n, Math.abs(n.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0)).normalize(), z = new THREE.Vector3().crossVectors(x, n); return this._prim(T.PLANE, c, c, [0, 0, 0], { ...o, dir: arr(z), up: arr(n) }); }
  carve(fn, k = 0.01) { const c = { ...this.cur }; this.cur.op = OP.sub; this.cur.k = k; fn(); this.cur = c; return this; }
  trim(fn, k = 0.01) { const c = { ...this.cur }; this.cur.op = OP.cut; this.cur.k = k; fn(); this.cur = c; return this; }
  /** Paint shapes in fn with `color`. o.only: group names to affect. o.k blends paint shapes. */
  paint(color, fn, o = {}) { return this._paint(OP.paint, color, fn, o); }
  erase(color, fn, o = {}) { return this._paint(OP.unpaint, color, fn, o); }
  clip(color, fn, o = {}) { return this._paint(OP.clip, color, fn, o); }
  _paint(op, color, fn, o) { const c = { ...this.cur }; Object.assign(this.cur, { op, layer: this.layer(color), k: o.k || 0, mask: (o.only || []).reduce((m, g) => m | (1 << this.group(g)), 0) }); fn(); this.cur = c; return this; }

  // ---- rig helpers ----
  /** Chain of bones along pts with a tube. Names: name0..nameN. kind: 'tail' | 'ear' | 'neck' | 'dangle' | 'spine' | 'tentacle'. */
  chain(name, parent, pts, radii, o = {}) {
    const names = [];
    for (let i = 0; i < pts.length - 1; i++) { const n = name + i + (o.sided ? 'L' : ''); this.bone(n, i ? names[i - 1] : parent, pts[i]); names.push(n); }
    this.chains[this.nm(name + (o.sided ? 'L' : ''))] = { kind: o.kind || 'tail', bones: names.map((n) => this.nm(n)), tip: this.pt(pts[pts.length - 1]), amp: o.amp ?? 1, stiff: o.stiff ?? 1, phase: o.phase || 0 };
    if (!o.bare) this.tube(pts, radii, { ...o, bones: names });
    return names;
  }

  // ---- explicit meshes for thin or crisp parts ----
  /**
   * A leaf / feather / fin / wing / ear / blade swept from root to tip.
   * o: { width, thick, bend:[x,y,z] offset of the middle, normal, profile(t)->0..1, color, color2, edge, tip, under, bones, seg, cup }
   * color2 fills the region selected by o.mark(u, v) -> signed distance (u across -1..1, v along 0..1).
   */
  leaf(a, b, o = {}) { return this._part('leaf', { a, b, ...o }); }
  /** Smooth closed spike or horn along a path. o: { pts | a,b,bend, r, r1, flat, color, seg } */
  spike(a, b, r, o = {}) { return this._part('spike', { a, b, r, ...o }); }
  /** Ellipsoid mesh, optionally faceted. */
  gem(c, r, o = {}) { return this._part('gem', { c, r: typeof r === 'number' ? [r, r, r] : r, ...o }); }
  /** Extruded flat outline [[x,y],...] in the plane spanned by o.x and o.y at o.at. */
  plate(outline, o = {}) { return this._part('plate', { outline, ...o }); }
  /** Arbitrary grid: fn(u, v) -> [x,y,z]; closed in u when o.wrap. Double sided unless o.thick. */
  sheet(fn, o = {}) { return this._part('sheet', { fn, ...o }); }
  _part(kind, o) {
    const bones = (o.bones || [o.bone || this.cur.bone]).map((b) => this.idx(b));
    this.parts.push({ kind, ...o, mir: this.mir, bones, layer: 'color' in o ? this.layer(o.color) : this.cur.layer, layer2: o.color2 ? this.layer(o.color2) : -1, layer3: o.color3 ? this.layer(o.color3) : -1, grp: o.group ? this.group(o.group) : this.cur.grp });
    return this;
  }

  // ---- queries ----
  dist(p, shell = -1) {
    const q = V(p); let best = 1e3;
    for (let s = 0; s < this.shells.length; s++) {
      if (shell >= 0 && s !== shell) continue; let d = 1e3;
      for (const P of this.prims) { if (P.shell !== s || P.op > 2) continue; const e = evalPrim(P, q); d = P.op === 0 ? smin(d, e, P.k) : P.op === 1 ? -smin(-d, e, P.k) : -smin(-d, -e, P.k); }
      best = Math.min(best, d);
    }
    return best;
  }
  normal(p) { const e = 0.004, [x, y, z] = p; return arr(new THREE.Vector3(this.dist([x + e, y, z]) - this.dist([x - e, y, z]), this.dist([x, y + e, z]) - this.dist([x, y - e, z]), this.dist([x, y, z + e]) - this.dist([x, y, z - e])).normalize()); }
  /** March outward from an interior point to the surface. */
  surf(from, dir, off = 0) {
    const o = V(from), d = V(dir).normalize(); let t = 0;
    for (let i = 0; i < 400; i++) { const s = this.dist(o.clone().addScaledVector(d, t)); if (s > -1e-4) break; t += Math.max(-s * 0.7, 0.0005); }
    return arr(o.addScaledVector(d, t + off));
  }
  // ---- face ----
  /** Eyes, mirrored. o: { from, dir } or { at, n }, w, h, ... see kit/README.md */
  eyes(o) { const at = o.at || this.surf(o.from, o.dir); this.face.eyes = { ...o, at, n: o.n || this.normal(at) }; return this; }
  mouth(o) { const at = o.at || this.surf(o.from, o.dir || [0, 0, 1]); this.face.mouth = { ...o, at, n: o.n || this.normal(at) }; return this; }
}
