import * as THREE from 'three';
import { NEUTRAL } from '../kit/clips.js';
import { evalPrim } from '../kit/sculpt.js';
import { add, sub, mul, mix, norm, cross, dot, len, clamp, lerp, smooth, v3, clip, make, Spring } from './sandshrew.js';

// Shared helpers for Kangaskhan, Tangela and Farfetch'd. Builds on the sandshrew family's
// hand-built parts, custom eyes and floor contact, and adds named pose controls, skin
// weight refinement and a few extra part builders.

export { add, sub, mul, mix, norm, cross, dot, len, clamp, lerp, smooth, pulse, rng, f, v3, eyes, rot, pivotAbout, Limb, stepCycle } from './sandshrew.js';

export const TAU = Math.PI * 2;

/** Frame for a hand or foot: F forward, S across, U up. */
export function frame(o, fwd, up = [0, 1, 0]) {
  const F = norm(fwd), S = norm(cross(up, F)), U = cross(F, S);
  return { o, F, S, U, at: (s, u, w) => add(add(add(o, S, s), U, u), F, w), dir: (s, u, w) => norm(add(add(mul(S, s), U, u), F, w)) };
}

/** Smooth lookup over evenly spaced keys. */
export function keys(k, t) {
  const n = k.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i;
  const a = k[Math.max(0, i - 1)], b = k[i], c = k[i + 1], d = k[Math.min(n, i + 2)];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}

/** Arc-length parameterised spline. */
export function path(pts) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const fn = (t) => c.getPointAt(clamp(t, 0, 1)).toArray();
  fn.len = c.getLength();
  return fn;
}

/** Weights along a chain whose joints sit at the given parameters. */
export function chainW(names, joints, t, soft = 0.12) {
  for (let i = names.length - 1; i > 0; i--) {
    const j = joints[i];
    if (t >= j + soft) return names[i];
    if (t > j - soft) { const k = smooth(j - soft, j + soft, t); return [[names[i], k], [names[i - 1], 1 - k]]; }
  }
  return names[0];
}

// ---------------------------------------------------------------- part builders

/** Ellipsoid. o: { ax, ay, az } orientation, w, ext(d, p), ao, nu, nv, shape(d) -> local point. */
export function ball(P, c, r, o = {}) {
  const R = typeof r === 'number' ? [r, r, r] : r, X = o.ax || [1, 0, 0], Y = o.ay || [0, 1, 0], Z = o.az || [0, 0, 1];
  const W = (l) => add(add(mul(X, l[0]), Y, l[1]), Z, l[2]);
  const flip = dot(cross(X, Y), Z) < 0;
  P.grid(o.nu || 12, o.nv || 8, (u, v) => {
    const a = u * TAU, b = (v - 0.5) * Math.PI, cb = v === 0 || v === 1 ? 0 : Math.cos(b);
    const d = [Math.cos(a) * cb, Math.sin(b), -Math.sin(a) * cb];
    const l = o.shape ? o.shape(d) : [d[0] * R[0], d[1] * R[1], d[2] * R[2]];
    const p = add(c, W(l));
    const g = { p, w: typeof o.w === 'function' ? o.w(d, p) : o.w, ext: o.ext ? o.ext(d, p) : [u, v, 0, o.part ?? 1], ao: typeof o.ao === 'function' ? o.ao(d, p) : o.ao ?? 1 };
    if (!o.shape) g.n = norm(W([d[0] / R[0], d[1] / R[1], d[2] / R[2]]));
    return g;
  }, { wrap: true, flip });
}

/**
 * Closed tube along sampled points. sec(a, t) -> [x, y]; frames follow `up` (vector or fn(t, C)).
 * attr(t, a, x, y, p, frame) -> { w, ext, ao }. The far end closes unless o.cap is false; o.cap0 closes the near end.
 */
export function tube(P, pts, sec, attr, o = {}) {
  const nu = o.nu || 8, nv = pts.length - 1, F = [];
  let up = typeof o.up === 'function' ? null : norm(o.up || [0, 1, 0]);
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, C = pts[j], T = norm(sub(pts[Math.min(nv, j + 1)], pts[Math.max(0, j - 1)]));
    const U = typeof o.up === 'function' ? o.up(t, C) : up;
    let X = cross(U, T); if (len(X) < 1e-4) X = F.length ? F[j - 1].X : cross([1, 0, 0], T);
    X = norm(X); const Y = cross(T, X); if (up) up = Y;
    F.push({ C, T, X, Y });
  }
  return P.grid(nu, nv, (u, t, i, j) => {
    const { C, X, Y } = F[j], a = (u + (o.phase || 0)) * TAU;
    const closed = (j === nv && o.cap !== false) || (j === 0 && o.cap0);
    const [x, y] = closed ? [0, 0] : sec(a, t, j);
    const p = add(add(C, X, x), Y, y);
    return { p, ...attr(t, a, x, y, p, F[j]) };
  }, { wrap: true });
}

/** Closed grid whose winding is fixed automatically from its enclosed volume. */
export function solid(P, nu, nv, fn, o = {}) {
  const G = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) G.push(fn(i / nu, j / nv, i, j));
  let vol = 0; const c0 = G[0].p;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = sub(G[j * nu + i].p, c0), b = sub(G[j * nu + ((i + 1) % nu)].p, c0), c = sub(G[(j + 1) * nu + ((i + 1) % nu)].p, c0), d = sub(G[(j + 1) * nu + i].p, c0);
    vol += dot(a, cross(b, c)) + dot(a, cross(c, d));
  }
  return P.grid(nu, nv, (u, v, i, j) => G[j * nu + i], { ...o, wrap: true, flip: vol < 0 });
}

export const sample = (fn, n) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));

/** Surface queries over the shapes added so far to the current shell. */
export function surface(S, filter) {
  const prims = S.prims.filter((P) => P.shell === S.cur.shell && P.op <= 2 && (!filter || filter(P)));
  const q = new THREE.Vector3();
  const sm = (a, b, k) => { if (k <= 1e-6) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const d = (p) => { q.set(p[0], p[1], p[2]); let v = 1e3; for (const P of prims) { const e = evalPrim(P, q); v = P.op === 0 ? sm(v, e, P.k) : P.op === 1 ? -sm(-v, e, P.k) : -sm(-v, -e, P.k); } return v; };
  const n = (p, e = 0.008) => norm([d([p[0] + e, p[1], p[2]]) - d([p[0] - e, p[1], p[2]]), d([p[0], p[1] + e, p[2]]) - d([p[0], p[1] - e, p[2]]), d([p[0], p[1], p[2] + e]) - d([p[0], p[1], p[2] - e])]);
  const march = (from, D) => {
    let a = 0, b = 0;
    for (let i = 0; i < 120; i++) {
      const s = -d(add(from, D, b));
      if (s < 0) break;
      a = b; b += clamp(s * 0.8, 0.004, 0.05);
    }
    for (let i = 0; i < 10; i++) { const m = (a + b) / 2; if (d(add(from, D, m)) > 0) b = m; else a = m; }
    return (a + b) / 2;
  };
  const out = (from, dir, off = 0) => { const D = norm(dir); return add(from, D, march(from, D) + off); };
  return { d, n, out };
}

/** A raised plate hugging surface F, projected outward from `from`. outline(a) -> [x, y]. */
export function patch(P, F, from, N, up, outline, h, o = {}) {
  const Z = norm(N), X = norm(cross(up, Z)), Y = cross(Z, X), c = F.out(from, Z);
  const nu = o.nu || 16, rings = [[0, 1], [0.5, 0.96], [0.8, 0.85], [0.93, 0.62], [1.0, 0.2], [1.03, -0.5]];
  P.grid(nu, rings.length - 1, (u, v, i, j) => {
    const [x, y] = outline(u * TAU), [r, k] = rings[j];
    const s = F.out(from, sub(add(add(c, X, x * r), Y, y * r), from)), n = norm(mix(F.n(s), Z, 0.4));
    return { p: add(s, n, k * h - (k < 0 ? 0.004 : 0)), w: o.w, ext: [r, k, 0, o.part ?? 1], ao: k < 0.3 ? 0.7 : 1 };
  }, { wrap: true, flip: true });
}
export const squircle = (w, h, e = 3) => (a) => { const c = Math.cos(a), s = Math.sin(a); return [w * Math.sign(c) * Math.abs(c) ** (2 / e), h * Math.sign(s) * Math.abs(s) ** (2 / e)]; };

// ---------------------------------------------------------------- pose controls

const ZERO = Object.fromEntries(Object.keys(NEUTRAL).map((k) => [k, 0]));

/**
 * Friendly names over kit channels. map: { name: 'channel' }; a name without its L/R suffix
 * sets both sides.
 */
export function controls(map) {
  const tr = (o) => {
    const r = {};
    for (const k in o) {
      if (map[k]) r[map[k]] = o[k];
      else if (map[k + 'L'] && map[k + 'R']) { r[map[k + 'L']] = o[k]; r[map[k + 'R']] = o[k]; }
      else r[k] = o[k];
    }
    return r;
  };
  const names = Object.keys(map);
  const mk = (dur, ks, extra) => clip(dur, ks.map(([t, o, e]) => [t, tr(o), e]), extra);
  return {
    clip: mk,
    stance: (o) => ({ ...ZERO, ...tr(o) }),
    read(o, out = {}) { for (const k of names) out[k] = o[map[k]]; return out; },
    /** { name: [dur, keys] } -> { clips, fast } with primed attack and shoot variants. */
    set(spec) {
      const clips = {}, fast = {};
      for (const [name, [dur, ks]] of Object.entries(spec)) {
        clips[name] = mk(dur, ks, name === 'hit' ? { scaled: true } : name === 'faint' ? { hold: true } : {});
        if (name === 'attack' || name === 'shoot') {
          const t0 = ks[1][0], t1 = ks[2][0], lead = name === 'attack' ? 0.22 : 0.15;
          const rest = ks.slice(1).map(([t, p, e], i) => [i ? lead + ((t - t1) / (1 - t1)) * (1 - lead) : 0, p, e]);
          fast[name] = mk(name === 'attack' ? Math.max(0.55, dur * (1 - t0)) : 0.8, rest);
        }
      }
      return { clips, fast };
    },
    mirror(p) {
      const r = {};
      for (const k in p) {
        const b = k.slice(0, -1);
        if (/L$/.test(k) && (map[b + 'R'] || /^(up|fw|fz|fy)L$/.test(k))) r[b + 'R'] = p[k];
        else if (/R$/.test(k) && (map[b + 'L'] || /^(up|fw|fz|fy)R$/.test(k))) r[b + 'L'] = p[k];
        else if (['twist', 'hyaw', 'side', 'hr', 'roll', 'tCurl', 'hx', 'x', 'spin', 'yaw'].includes(k)) r[k] = -p[k];
        else r[k] = p[k];
      }
      return r;
    },
  };
}

/** Removes the arm and body motion the kit adds for its own walk cycle. */
export function ungait({ o, mv, gait, clip: c }) {
  if (mv <= 0.001 || (c && c !== 'fidget')) return;
  const s = Math.sin(gait);
  o.fwL += s * 0.7 * mv; o.fwR -= s * 0.7 * mv; o.bend -= 0.4 * mv; o.twist -= s * 0.25 * mv;
  o.lean -= 0.25 * mv; o.hp += 0.15 * mv; o.wag -= 0.6 * mv; o.mouth -= 0.2 * mv; o.tLift -= 0.1 * mv;
  o.hy -= (-0.02 + Math.abs(Math.cos(gait)) * 0.03) * mv;
}

/** Body velocity estimate plus springs, for secondary motion. */
export class Lag {
  constructor(k = 120, c = 10) { this.prev = new THREE.Vector3(); this.cur = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.s = [0, 1, 2].map(() => new Spring(k, c)); this.init = false; }
  step(o, dt, gain = 12, lim = 0.5) {
    this.cur.set(o.x + o.hx - (o.side + o.roll + o.hr * 0.5) * 0.2 + (o.twist + o.hyaw * 0.5) * 0.12, o.y + o.hy - o.sq * 0.4, o.z + o.hz + (o.lean + o.tilt + o.hp * 0.5) * 0.2);
    if (dt > 0) {
      if (!this.init) { this.prev.copy(this.cur); this.init = true; }
      this.vel.subVectors(this.cur, this.prev).divideScalar(dt).clampLength(0, 3); this.prev.copy(this.cur);
      this.s[0].v -= this.vel.x * dt * gain; this.s[1].v -= this.vel.y * dt * gain; this.s[2].v -= this.vel.z * dt * gain;
    }
    this.x = clamp(this.s[0].step(0, dt), -lim, lim); this.y = clamp(this.s[1].step(0, dt), -lim, lim); this.z = clamp(this.s[2].step(0, dt), -lim, lim);
    return this;
  }
}

const _d = new THREE.Vector3(), _k = new THREE.Vector3(), _t = new THREE.Vector3(), _p = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
function frameQ(out, dir, pole) { _y.copy(dir).normalize(); _x.crossVectors(_y, pole); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }

/** Two-bone arm reaching for a target given in its parent's bind space. */
export class Arm {
  constructor(up, lo, end, pole) {
    Object.assign(this, { up, lo, end });
    const h = up.userData.bind, k = lo.userData.bind, a = end.userData.bind;
    this.h = h; this.rest = a; this.sg = h.x < 0 ? -1 : 1;
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.pole = pole ? new THREE.Vector3(pole[0] * this.sg, pole[1], pole[2]).normalize() : k.clone().sub(h.clone().lerp(a, 0.5)).normalize();
    this.i1 = frameQ(new THREE.Quaternion(), _d.subVectors(k, h), this.pole).invert();
    this.i2 = frameQ(new THREE.Quaternion(), _d.subVectors(a, k), this.pole).invert();
    this.t = new THREE.Vector3();
  }
  /** Offset from the rest position, x outward. */
  reach(dx, dy, dz) { this.t.copy(this.rest); this.t.x += dx * this.sg; this.t.y += dy; this.t.z += dz; this.solve(this.t); }
  solve(target) {
    const { l1, l2, pole } = this;
    let d = _d.subVectors(target, this.h).length(); _d.divideScalar(d || 1);
    d = clamp(d, Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
    _k.copy(this.h).addScaledVector(_d, al).addScaledVector(_p, hg); _t.copy(this.h).addScaledVector(_d, d);
    frameQ(_q1, _d.subVectors(_k, this.h), pole).multiply(this.i1);
    frameQ(_q2, _d.subVectors(_t, _k), pole).multiply(this.i2);
    this.up.quaternion.copy(_q1);
    this.lo.quaternion.copy(_q1).invert().multiply(_q2);
  }
}

// ---------------------------------------------------------------- baked skin refinement

/** Editable copy of the baked skin. */
class Skin {
  constructor(geo, S) {
    const g = geo.attributes; this.geo = geo; this.S = S; this.n = g.position.count;
    this.pos = Array.from(g.position.array); this.nor = Array.from(g.normal.array);
    this.ch = ['aAux', 'aP0', 'aP1'].map((k) => Array.from(g[k].array));
    this.w = [];
    for (let i = 0; i < this.n; i++) {
      const w = new Map();
      for (let k = 0; k < 4; k++) { const v = g.skinWeight.array[i * 4 + k]; if (v) { const b = g.skinIndex.array[i * 4 + k]; w.set(b, (w.get(b) || 0) + v / 255); } }
      this.w.push(w);
    }
    this.idx = Array.from(geo.index.array);
  }
  at(i) { return [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]; }
  /** Move a share of one bone's weight to another. */
  shift(i, from, to, k) {
    const w = this.w[i], a = w.get(from); if (!a || k <= 0) return;
    k = Math.min(1, k); w.set(from, a * (1 - k)); w.set(to, (w.get(to) || 0) + a * k);
  }
  /** Relax weights over the surface. */
  relax(iters) {
    const n = this.n, map = new Map(), used = [];
    for (const w of this.w) for (const b of w.keys()) if (!map.has(b)) { map.set(b, used.length); used.push(b); }
    const K = used.length; let W = new Float32Array(n * K), T = new Float32Array(n * K);
    this.w.forEach((w, i) => { for (const [b, v] of w) W[i * K + map.get(b)] = v; });
    const deg = new Int32Array(n + 1), I = this.idx;
    for (let i = 0; i < I.length; i++) deg[I[i] + 1]++;
    for (let i = 0; i < n; i++) deg[i + 1] += deg[i];
    const fill = deg.slice(0, n), adj = new Int32Array(deg[n]);
    for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) adj[fill[I[i + k]]++] = I[i + ((k + 1) % 3)];
    for (let it = 0; it < iters; it++) {
      for (let i = 0; i < n; i++) {
        const o = i * K, s = deg[i], e = deg[i + 1], d = e - s, self = d ? 0.4 : 1, inv = d ? 0.6 / d : 0;
        for (let b = 0; b < K; b++) T[o + b] = W[o + b] * self;
        for (let j = s; j < e; j++) { const q = adj[j] * K; for (let b = 0; b < K; b++) T[o + b] += W[q + b] * inv; }
      }
      [W, T] = [T, W];
    }
    for (let i = 0; i < n; i++) { const w = new Map(); for (let b = 0; b < K; b++) if (W[i * K + b] > 0.01) w.set(used[b], W[i * K + b]); this.w[i] = w; }
  }
  /** Keeps each vertex on one bone chain: where sibling branches overlap, both give way to their shared parent. */
  unmix() {
    const par = this.S.bones.map((b) => b.parent), depth = par.map(() => 0);
    par.forEach((p, b) => { if (p >= 0) depth[b] = depth[p] + 1; });
    const kids = new Map();
    for (const w of this.w) {
      if (w.size < 2) continue;
      for (;;) {
        // find the deepest fork among the weighted bones
        let fork = -1, best = 0, second = 0, keep = -1;
        for (const top of w.keys()) {
          kids.clear();
          for (const [b, v] of w) {
            let c = b; while (c >= 0 && par[c] !== top) c = par[c];
            if (c >= 0 && v > 0) kids.set(c, (kids.get(c) || 0) + v);
          }
          if (kids.size > 1 && (fork < 0 || depth[top] > depth[fork])) {
            fork = top; best = second = 0;
            for (const [c, v] of kids) if (v > best) { second = best; best = v; keep = c; } else if (v > second) second = v;
          }
        }
        if (fork < 0) {
          // the shared parent may carry no weight of its own yet
          const [a, ...rest] = w.keys();
          let l = a;
          for (let b of rest) { while (depth[b] > depth[l]) b = par[b]; while (depth[l] > depth[b]) l = par[l]; while (l !== b) { l = par[l]; b = par[b]; } }
          if (w.has(l)) break;
          w.set(l, 0); continue;
        }
        const k = (best - second) / best;
        let moved = 0;
        for (const [b, v] of w) {
          let c = b; while (c >= 0 && par[c] !== fork) c = par[c];
          if (c < 0) continue;
          const nv = c === keep ? v * k : 0; moved += v - nv;
          if (nv > 1e-4) w.set(b, nv); else { w.delete(b); moved += nv; }
        }
        w.set(fork, w.get(fork) + moved);
      }
    }
  }
  write() {
    this.unmix();
    const n = this.n, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), geo = this.geo;
    for (let i = 0; i < n; i++) {
      const e = [...this.w[i]].filter((x) => x[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const tot = e.reduce((s, x) => s + x[1], 0); let acc = 0;
      e.forEach(([b, v], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = Math.round((v / tot) * 255); acc += sw[i * 4 + k]; });
      sw[i * 4] = clamp(sw[i * 4] + 255 - acc, 0, 255);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nor), 3));
    ['aAux', 'aP0', 'aP1'].forEach((k, i) => geo.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(this.ch[i]), 4, true)));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
  }
}

/** GLSL tangent frame on the mirrored surface: declares vec2 e and float ed. */
export function decal(at, n) {
  const N = norm(n), R = norm(cross([0, 1, 0], N)), U = cross(N, R);
  return `vec3 eo=q-${v3(at)}; vec2 e=vec2(dot(eo,${v3(R)}),dot(eo,${v3(U)})); float ed=dot(eo,${v3(N)});`;
}

/**
 * sandshrew's make() plus:
 *   refine(skin, S)  edits the baked skin before parts merge
 *   shinyU           { uLine, uAO, uMouth, uTongue, uGlowC } overrides for the shiny palette
 * Every instance also gets a vec4 uniform uK for its shader. */
export function mon(def) {
  const mod = make({ ...def, glslHead: 'uniform vec4 uK;\n' + (def.glslHead || '') });
  const inner = mod.def.attach;
  mod.def.attach = (ctx) => {
    const geo = ctx.mesh.geometry;
    if (!geo.attributes.aExt) {
      const m = new Skin(geo, mod.sculpt());
      def.refine?.(m, mod.sculpt());
      m.write();
    }
    const r = inner(ctx);
    ctx.u.uK = { value: new THREE.Vector4() };
    if (ctx.shiny && def.shinyU) for (const k in def.shinyU) ctx.u[k].value.set(def.shinyU[k]);
    return r;
  };
  return mod;
}
