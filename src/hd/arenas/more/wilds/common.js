import * as THREE from 'three';
import { clamp, rng } from '../../../../core.js';
import { QUALITY } from '../../../shared.js';
import { KNOBS } from '../../../gfx/knobs.js';
import { makeField } from '../../../field.js';
import { groundData, glc } from '../../../terrain/ground.js';
import { terrainMaterial } from '../../../terrain/material.js';
import { createGrass } from '../../../grass.js';
import { liveFoliage } from '../../../nature/live.js';
import { SolidGeo, at3, toView } from '../../wild/kit.js';
import { Leaves } from './atlas.js';

export const v3 = (f, y, s) => at3(f, y, s).toArray();
/** Segment count scaled by the build quality. */
export const seg = (n, min = 3) => Math.max(min, Math.round(n * clamp(0.55 + 0.45 * QUALITY.k, 0.7, 1.15)));
/** Heading (rotation about Y) that turns local +Z toward the origin. */
export const faceIn = (x, z) => Math.atan2(-x, -z);
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
/** Approximate signed distance to an ellipse in the view frame. */
export const oval = (f, s, cf, cs, rf, rs) => (Math.hypot((f - cf) / rf, (s - cs) / rs) - 1) * Math.min(rf, rs);

/**
 * Square terrain field centred on the origin. `shape(f, s, x, z, r)` returns { h, ... } and that
 * object reaches `mask(f, s, x, z, r, o, slope, sample)`. The combat floor stays at y = 0.
 */
export function field({ half, step, waterY, shape, mask }) {
  const n = Math.round((half * 2) / step) + 1, H = new Float32Array(n * n), extra = new Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -half + i * step, z = -half + j * step, r = Math.hypot(x, z), [f, s] = toView(x, z), k = j * n + i;
    const out = shape(f, s, x, z, r);
    H[k] = r < 15.5 ? 0 : out.h; extra[k] = out;
  }
  let k = 0;
  return makeField({ x0: -half, z0: -half, w: half * 2, d: half * 2, step, waterY, sample: (x, z, o) => {
    const i = k % n, j = (k / n) | 0, l = i > 0 ? k - 1 : k, r = i < n - 1 ? k + 1 : k, u = j > 0 ? k - n : k, d = j < n - 1 ? k + n : k;
    const sl = Math.hypot((H[r] - H[l]) / ((r - l) * step), (H[d] - H[u]) / (((d - u) / n) * step));
    const [f, s] = toView(x, z);
    o.h = H[k]; mask(f, s, x, z, Math.hypot(x, z), o, sl, extra[k++]);
  } });
}

// ---------- ground recoloring ----------
const swap = (src, a, b) => src.split(a).join(b);
const before = (src, a, code) => src.replace(a, code + '\n' + a);
function patch(m, key, fn) {
  const ck = m.customProgramCacheKey(), prev = m.onBeforeCompile;
  m.customProgramCacheKey = () => ck + '|wilds-' + key;
  m.onBeforeCompile = (s, r) => { prev(s, r); fn(s); };
  return m;
}
/**
 * Shared terrain and grass with this arena's own palette.
 * o.grass: { DEEP, MID, SUN, TIP, COOL, TALL, TALL_MID, TALL_TIP } hex colors.
 * o.lush: [deep, sun, tallMid, tallTip] blended in by the field's `extra` channel.
 * o.colors: [[from, to]] hex swaps in the terrain shader. o.sand, o.bed: GLSL edits.
 * o.core: radius of full-resolution terrain.
 * o.tallH, o.shortH: blade height multipliers. o.blades: GLSL that may edit blade height `h` at `root`.
 */
export function ground(F, key, o = {}) {
  const G = groundData(F);
  const recolor = (src) => {
    for (const [k, hex] of Object.entries(o.grass || {})) src = src.replace(new RegExp(`const vec3 G_${k} = vec3\\([^)]*\\);`), `const vec3 G_${k} = ${glc(hex)};`);
    if (o.lush) {
      const [a, b, c, d] = o.lush.map((h) => glc(h));
      src = swap(src, 'return mix(c, G_TALL*(.85+.3*v.x), smoothstep(.15,.7,tall));', `float lush = fieldB(xz).b;
  c = mix(c, mix(${a}, ${b}, v.x), lush);
  return mix(c, mix(G_TALL, ${a}*.6, lush)*(.85+.3*v.x), smoothstep(.15,.7,tall));`);
      src = swap(src, 'vec3 groundTip(vec3 base){ return mix(base*vec3(1.3,1.25,1.), G_TIP, .3); }', 'vec3 groundTip(vec3 base){ float g = smoothstep(.0,.25,(base.g-base.r)/max(base.g,1e-3)); return mix(base*vec3(1.3,1.25,1.), mix(G_TIP, base*vec3(1.6,1.5,1.1), g), .3); }');
      src = swap(src, 'vec3 groundCanopy(vec3 base, float tall){ return mix(mix(base, groundTip(base), .5), mix(G_TALL, G_TALL_MID, .75), smoothstep(.15,.7,tall)); }',
        `vec3 groundCanopy(vec3 base, float tall){ float g = smoothstep(.0,.25,(base.g-base.r)/max(base.g,1e-3)); return mix(mix(base, groundTip(base), .5), mix(mix(G_TALL, G_TALL_MID, .75), mix(${c}, ${d}, .25), g), smoothstep(.15,.7,tall)); }`);
      src = swap(src, 'vec3 mid = G_TALL_MID*', `vec3 mid = mix(G_TALL_MID, ${c}, B.b)*`);
      src = swap(src, 'vec3 tip = mix(G_TALL_TIP,', `vec3 tip = mix(mix(G_TALL_TIP, ${d}, B.b),`);
    }
    return src;
  };
  const mat = patch(terrainMaterial(G), key, (s) => {
    let f = recolor(s.fragmentShader);
    for (const [a, b] of o.colors || []) f = swap(f, glc(a), glc(b));
    if (o.sand) f = before(f, 'col = mix(col, s, w.y);', o.sand);
    if (o.bed) f = before(f, '// ambient occlusion from the field', o.bed);
    s.fragmentShader = f;
  });
  const terrain = graded(F, G, mat, o.core * clamp(0.4 + 0.6 * QUALITY.k, 0.6, 1.2));
  let grass = null;
  if (o.grass) {
    grass = createGrass(F, { arena: true });
    for (const m of grass.object.children) {
      const k = m.name.startsWith('tall') ? o.tallH : o.shortH;
      patch(m.material, key, (s) => {
        let v = recolor(s.vertexShader);
        if (k) v = before(v, 'h *= mix(.45, 1., grow) * sc;', `h *= mix(${k.toFixed(2)}, 1., arenaK);`);
        if (o.blades) v = before(v, 'h *= mix(.45, 1., grow) * sc;', o.blades);
        s.vertexShader = v;
      });
    }
  }
  return { terrain, grass };
}

// One terrain mesh at full resolution inside `core` meters of the origin and half outside.
function graded(F, G, mat, core) {
  const axis = (n, o) => { const out = []; for (let i = 0; i < n - 1;) { out.push(i); i += Math.abs(o + i * F.step) < core ? 1 : 2; } out.push(n - 1); return out; };
  const I = axis(F.nx, F.x0), J = axis(F.nz, F.z0), w = I.length, h = J.length;
  const pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3), idx = new Uint32Array((w - 1) * (h - 1) * 6);
  for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q += 3) {
    const k = J[j] * F.nx + I[i];
    pos[q] = F.x0 + I[i] * F.step; pos[q + 1] = F.H[k]; pos[q + 2] = F.z0 + J[j] * F.step;
    nor[q] = G.NX[k]; nor[q + 1] = G.NY[k]; nor[q + 2] = G.NZ[k];
  }
  for (let j = 0, q = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++, q += 6) { const a = j * w + i, b = a + w; idx.set([a, b, b + 1, a, b + 1, a + 1], q); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false;
  const grp = new THREE.Group(); grp.name = 'terrain'; grp.add(m);
  return grp;
}

// ---------- merged copies ----------
/** Appends a transformed copy of `src` (SolidGeo or Leaves) to `dst`. */
function stamp(dst, src, x, y, z, r = 0, s = 1) {
  const c = Math.cos(r), n = Math.sin(r), base = dst.count, cnt = src.count, leaf = !!src.q;
  const P = src.p, N = src.n;
  for (let i = 0; i < cnt; i++) {
    const a = i * 3, px = P[a], pz = P[a + 2], nx = N[a], nz = N[a + 2];
    dst.p.push(x + (px * c + pz * n) * s, y + P[a + 1] * s, z + (-px * n + pz * c) * s);
    dst.n.push(nx * c + nz * n, N[a + 1], -nx * n + nz * c);
    dst.uv.push(src.uv[i * 2], src.uv[i * 2 + 1]);
    if (leaf) {
      const b = i * 4;
      dst.q.push(src.q[b] * s, src.q[b + 1] * s, (src.q[b + 2] + r * 0.37) % 1, src.q[b + 3] * s);
      dst.d.push(src.d[b], src.d[b + 1], src.d[b + 2], src.d[b + 3]);
      dst.c.push(src.c[b], src.c[b + 1], src.c[b + 2], src.c[b + 3]);
    } else {
      const b = i * 4;
      dst.c.push(src.c[a], src.c[a + 1], src.c[a + 2]);
      dst.w.push(src.w[b] * s, src.w[b + 1], src.w[b + 2], src.w[b + 3]);
    }
  }
  for (let i = 0; i < src.i.length; i++) dst.i.push(src.i[i] + base);
}
export const model = (make) => { const W = new SolidGeo(), L = new Leaves(); make(W, L); return { W, L }; };
export function place(W, L, m, ...args) { if (m.W.count) stamp(W, m.W, ...args); if (m.L.count) stamp(L, m.L, ...args); }

/** Occupancy list for scattering. */
export function spacing() {
  const taken = [];
  return {
    free: (x, z, d) => { for (const [a, b, r] of taken) { const dx = a - x, dz = b - z, m = d + r; if (dx * dx + dz * dz < m * m) return false; } return true; },
    take: (x, z, r) => { taken.push([x, z, r]); },
  };
}

/**
 * Ground cover merged in random order, so the live foliage setting can thin it by
 * shortening the draw range. build(L, item) appends one clump.
 */
export function cover(items, build, makeMesh) {
  const R = rng(99), L = new Leaves(), ends = [];
  const list = items.map((it) => [R(), it]).sort((a, b) => a[0] - b[0]);
  for (const [, it] of list) { build(L, it); ends.push(L.i.length); }
  const m = makeMesh(L.build()); m.userData.noReflect = true;
  let rev = -1;
  return { object: m, update() {
    if (rev === KNOBS.rev || !ends.length) return; rev = KNOBS.rev;
    const k = liveFoliage(true);
    m.geometry.setDrawRange(0, k >= 1 ? Infinity : ends[Math.max(0, Math.floor(ends.length * k) - 1)]);
  } };
}

/** Keeps the intro path clear of scenery. Returns (x, z, margin) => true when clear. */
export function clearOf(path) {
  const pts = [];
  for (let i = 0; i < path.length - 1; i++) for (let t = 0; t < 1; t += 0.1) pts.push([path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][2] + (path[i + 1][2] - path[i][2]) * t]);
  return (x, z, m) => pts.every(([a, b]) => (a - x) ** 2 + (b - z) ** 2 > m * m);
}
