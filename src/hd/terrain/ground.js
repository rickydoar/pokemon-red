import * as THREE from 'three';
import { FIELD_GLSL } from '../field.js';
import { LOOK, QUALITY } from '../shared.js';
import { findPlazas, plazaUniform } from './biome.js';

// Shared ground description used by both the terrain and the grass.

/** GLSL vec3 literal (linear) for an sRGB hex color. */
export function glc(hex, k = 1) {
  const c = new THREE.Color(hex);
  return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`;
}

/** Distance (m) at which short grass has fully faded into the terrain. */
export const GRASS_RANGE = 64 * Math.sqrt(QUALITY.k);

// Two-pass chamfer distance (in cells) from cells where inside[i] == 0.
function chamfer(inside, nx, nz, cap) {
  const D = new Float32Array(nx * nz);
  for (let i = 0; i < D.length; i++) D[i] = inside[i] ? cap : 0;
  const dg = 1.4142;
  for (let j = 0; j < nz; j++) for (let i = 0, k = j * nx; i < nx; i++, k++) {
    let d = D[k]; if (d === 0) continue;
    let v;
    if (i > 0 && (v = D[k - 1] + 1) < d) d = v;
    if (j > 0) {
      if ((v = D[k - nx] + 1) < d) d = v;
      if (i > 0 && (v = D[k - nx - 1] + dg) < d) d = v;
      if (i < nx - 1 && (v = D[k - nx + 1] + dg) < d) d = v;
    }
    D[k] = d;
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1, k = j * nx + i; i >= 0; i--, k--) {
    let d = D[k]; if (d === 0) continue;
    let v;
    if (i < nx - 1 && (v = D[k + 1] + 1) < d) d = v;
    if (j < nz - 1) {
      if ((v = D[k + nx] + 1) < d) d = v;
      if (i < nx - 1 && (v = D[k + nx + 1] + dg) < d) d = v;
      if (i > 0 && (v = D[k + nx - 1] + dg) < d) d = v;
    }
    D[k] = d;
  }
  return D;
}

// Chamfer distance to the nearest cell of the other class, for both classes in one sweep.
// Same result as chamfer(ins) where ins is set and chamfer(!ins) elsewhere.
function chamferBoth(ins, nx, nz, cap) {
  const D = new Float32Array(nx * nz), dg = 1.4142;
  for (let k = 0; k < D.length; k++) D[k] = cap;
  for (let j = 0; j < nz; j++) for (let i = 0, k = j * nx; i < nx; i++, k++) {
    let d = D[k], v; const c = ins[k];
    if (i > 0 && (v = ins[k - 1] === c ? D[k - 1] + 1 : 1) < d) d = v;
    if (j > 0) {
      if ((v = ins[k - nx] === c ? D[k - nx] + 1 : 1) < d) d = v;
      if (i > 0 && (v = ins[k - nx - 1] === c ? D[k - nx - 1] + dg : dg) < d) d = v;
      if (i < nx - 1 && (v = ins[k - nx + 1] === c ? D[k - nx + 1] + dg : dg) < d) d = v;
    }
    D[k] = d;
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1, k = j * nx + i; i >= 0; i--, k--) {
    let d = D[k], v; const c = ins[k];
    if (i < nx - 1 && (v = ins[k + 1] === c ? D[k + 1] + 1 : 1) < d) d = v;
    if (j < nz - 1) {
      if ((v = ins[k + nx] === c ? D[k + nx] + 1 : 1) < d) d = v;
      if (i < nx - 1 && (v = ins[k + nx + 1] === c ? D[k + nx + 1] + dg : dg) < d) d = v;
      if (i > 0 && (v = ins[k + nx - 1] === c ? D[k + nx - 1] + dg : dg) < d) d = v;
    }
    D[k] = d;
  }
  return D;
}

// Cheaper stand-in for traceSlope on very large fields. Each cell points at its fall-line
// neighbour and the extremes are propagated along those links in a few ordered sweeps.
function sweepSlope(H, NX, NZ, steep, nx, nz, maxSteps) {
  const n = nx * nz, top = new Float32Array(H), foot = new Float32Array(H);
  const up = new Int32Array(n).fill(-1), dn = new Int32Array(n).fill(-1), lu = new Uint8Array(n), ld = new Uint8Array(n);
  for (let j = 1; j < nz - 1; j++) for (let i = 1, k = j * nx + 1; i < nx - 1; i++, k++) {
    if (!steep[k]) continue;
    const dx = -NX[k], dz = -NZ[k], ax = Math.abs(dx), az = Math.abs(dz);
    if (ax + az < 1e-4) continue;
    const sx = ax > az * 0.4142 ? (dx > 0 ? 1 : -1) : 0, sz = az > ax * 0.4142 ? (dz > 0 ? nx : -nx) : 0, o = sx + sz;
    if (H[k + o] >= H[k]) { up[k] = k + o; top[k] = H[k + o]; lu[k] = 1; }
    if (H[k - o] <= H[k]) { dn[k] = k - o; foot[k] = H[k - o]; ld[k] = 1; }
  }
  const lim = Math.min(250, maxSteps);
  const run = (link, E, len) => {
    for (let pass = 0; pass < 4; pass++) {
      const fwd = pass & 1, st = fwd ? 1 : -1;
      for (let k = fwd ? 0 : n - 1; k >= 0 && k < n; k += st) {
        const m = link[k]; if (m < 0 || link[m] < 0) continue;
        const l = len[m];
        if (l < lim) { E[k] = E[m]; len[k] = l + 1; } else { E[k] = H[m] + (E[m] - H[m]) * (1 - 1 / lim); len[k] = lim; }
      }
    }
  };
  run(up, top, lu); run(dn, foot, ld);
  return [top, foot];
}

function boxBlur(src, nx, nz, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), inv = 1 / (2 * r + 1);
  for (let j = 0; j < nz; j++) {
    const o = j * nx; let s = 0;
    for (let i = -r; i <= r; i++) s += src[o + Math.min(nx - 1, Math.max(0, i))];
    for (let i = 0; i < nx; i++) { tmp[o + i] = s * inv; s += src[o + (i + r + 1 < nx ? i + r + 1 : nx - 1)] - src[o + (i > r ? i - r : 0)]; }
  }
  // vertical pass runs row by row for cache locality
  const acc = new Float64Array(nx);
  for (let j = -r; j <= r; j++) { const o = Math.min(nz - 1, Math.max(0, j)) * nx; for (let i = 0; i < nx; i++) acc[i] += tmp[o + i]; }
  for (let j = 0; j < nz; j++) {
    const o = j * nx, add = Math.min(nz - 1, j + r + 1) * nx, rem = Math.max(0, j - r) * nx;
    for (let i = 0; i < nx; i++) { const s = acc[i]; out[o + i] = s * inv; acc[i] = s + (tmp[add + i] - tmp[rem + i]); }
  }
  return out;
}

// For each steep cell, walk along the local fall line to where the ground levels off.
function traceSlope(H, NX, NZ, steep, nx, nz, sign, maxSteps) {
  const E = new Float32Array(H);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k0 = j * nx + i; if (!steep[k0]) continue;
    let x = i, y = j, h = H[k0], dx = -NX[k0] * sign, dz = -NZ[k0] * sign;
    for (let s = 0; s < maxSteps; s++) {
      const l = Math.sqrt(dx * dx + dz * dz); if (l < 1e-4) break;
      const ux = dx / l, uz = dz / l;
      x += ux; y += uz;
      const ci = Math.round(x), cj = Math.round(y);
      if (ci < 0 || cj < 0 || ci >= nx || cj >= nz) break;
      const k = cj * nx + ci;
      if ((H[k] - h) * sign < 0) break;
      h = H[k];
      if (!steep[k]) break;
      dx = ux + -NX[k] * sign; dz = uz + -NZ[k] * sign;
    }
    E[k0] = h;
  }
  return E;
}

const cache = new WeakMap();

/**
 * Derived per-field data.
 * uGroundC: r path wear, a cavity (0.5 flat)
 * uGroundD: rg terrain normal xz, b grass permission
 * uGroundE: r height of the cliff lip above, g height of the cliff foot below
 * uGroundM: conditioned path, sand, rock masks (edge at 0.5) and ao
 */
export function groundData(F) {
  let G = cache.get(F);
  if (G) return G;
  const { nx, nz, H, A, B, step } = F, n = nx * nz;
  const cells = (m) => Math.max(1, Math.round(m / step));

  // path wear: distance from the edge, normalised by the local half width
  const inPath = new Uint8Array(n), steep = new Uint8Array(n), rock = new Float32Array(n);
  for (let k = 0; k < n; k++) { inPath[k] = A[k * 4] > 100 ? 1 : 0; rock[k] = A[k * 4 + 2] / 255; }
  const dist = chamfer(inPath, nx, nz, 40 / step);
  for (let k = 0; k < n; k++) dist[k] *= step;
  // local maximum of the distance, approximated by a dilated + blurred copy
  const reach = cells(2.5);
  const mx = new Float32Array(n), mx2 = new Float32Array(n);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; if (!inPath[k]) continue; let m = 0;
    for (let o = Math.max(0, i - reach); o <= Math.min(nx - 1, i + reach); o++) m = Math.max(m, dist[j * nx + o]);
    mx[k] = m;
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; if (!inPath[k]) continue; let m = 0;
    for (let o = Math.max(0, j - reach); o <= Math.min(nz - 1, j + reach); o++) m = Math.max(m, mx[o * nx + i]);
    mx2[k] = m;
  }
  const wear = new Float32Array(n);
  for (let k = 0; k < n; k++) if (inPath[k]) wear[k] = Math.min(1, dist[k] / Math.min(2.6, Math.max(0.9, mx2[k])));
  const wearS = boxBlur(wear, nx, nz, cells(0.5));

  // normals and steepness
  const NX = new Float32Array(n), NZ = new Float32Array(n), NY = new Float32Array(n);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, l = i > 0 ? k - 1 : k, r = i < nx - 1 ? k + 1 : k, u = j > 0 ? k - nx : k, d = j < nz - 1 ? k + nx : k;
    const dx = (H[r] - H[l]) / ((r - l) * step), dz = (H[d] - H[u]) / (((d - u) / nx) * step);
    const inv = 1 / Math.sqrt(dx * dx + 1 + dz * dz);
    NX[k] = -dx * inv; NY[k] = inv; NZ[k] = -dz * inv;
    steep[k] = dx * dx + dz * dz > 0.36 || rock[k] > 0.2 ? 1 : 0;
  }
  const [topS, footS] = n > 250000 ? sweepSlope(H, NX, NZ, steep, nx, nz, cells(12)) : [traceSlope(H, NX, NZ, steep, nx, nz, 1, cells(12)), traceSlope(H, NX, NZ, steep, nx, nz, -1, cells(12))];
  // dilate one cell outward so bilinear lookups at the rim stay valid
  const topD = new Float32Array(topS), footD = new Float32Array(footS), nb = [-1, 1, -nx, nx];
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i; if (steep[k] || !(steep[k - 1] | steep[k + 1] | steep[k - nx] | steep[k + nx])) continue;
    for (let q = 0; q < 4; q++) { const m = k + nb[q]; if (steep[m]) { topD[k] = Math.max(topD[k], topS[m]); footD[k] = Math.min(footD[k], footS[m]); } }
  }
  const E = new Uint16Array(n * 2), half = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < n; k++) { const a = half(topD[k]); E[k * 2] = a; E[k * 2 + 1] = footD[k] === topD[k] ? a : half(footD[k]); }
  const eTex = new THREE.DataTexture(E, nx, nz, THREE.RGFormat, THREE.HalfFloatType); eTex.magFilter = eTex.minFilter = THREE.LinearFilter; eTex.needsUpdate = true;
  const broad = boxBlur(boxBlur(H, nx, nz, cells(3)), nx, nz, cells(3));

  // Grass permission: where the field removed grass for reasons other than a surface mask
  // (buildings, decks), keep it removed. Elsewhere grass follows the shared surface edges.
  const allow = new Float32Array(n), known = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    let s = A[k * 4]; if (A[k * 4 + 1] > s) s = A[k * 4 + 1]; if (A[k * 4 + 2] > s) s = A[k * 4 + 2]; s /= 255; const g = B[k * 4] / 255;
    if (H[k] < F.waterY + 0.2) { allow[k] = 0; known[k] = 1; }
    else if (s < 0.12) { allow[k] = g; known[k] = 1; }
    else if (g > 0.05) { allow[k] = 1; known[k] = 1; }
  }
  // flood unknown cells from known neighbours over a short distance
  let front = new Int32Array(n), nf = 0, next = new Int32Array(n);
  for (let k = nx; k < n - nx; k++) if (known[k] && !(known[k - 1] && known[k + 1] && known[k - nx] && known[k + nx])) front[nf++] = k;
  for (let it = 0; it < cells(2.5) && nf; it++) {
    let nn = 0;
    for (let f = 0; f < nf; f++) {
      const k = front[f], i = k % nx;
      for (let q = 0; q < 4; q++) {
        const m = q === 0 ? (i > 0 ? k - 1 : -1) : q === 1 ? (i < nx - 1 ? k + 1 : -1) : q === 2 ? k - nx : k + nx;
        if (m < 0 || m >= n || known[m]) continue;
        known[m] = 1; allow[m] = allow[k]; next[nn++] = m;
      }
    }
    const sw = front; front = next; next = sw; nf = nn;
  }

  const C = new Uint8Array(n * 4), D = new Uint8Array(n * 4);
  const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

  // Conditioned masks: very wide transitions are tightened toward a fixed-width ramp so that
  // edge noise has a similar reach in meters everywhere.
  const M = new Uint8Array(A), ins = new Uint8Array(n);
  for (let c = 0; c < 3; c++) {
    const th = (c === 0 ? 0.42 : 0.45) * 255, ramp = c === 2 ? 1.6 : 1.3;
    let cnt = 0;
    for (let k = 0; k < n; k++) { ins[k] = A[k * 4 + c] > th ? 1 : 0; cnt += ins[k]; }
    if (cnt === 0) {
      const tight = ((0.5 - 6 / step) * step / ramp) * 0.5;
      for (let k = 0; k < n; k++) M[k * 4 + c] = b8(0.5 + tight * 0.75 + (A[k * 4 + c] / 255 - th / 255) * 0.35);
      continue;
    }
    const sd = chamferBoth(ins, nx, nz, 6 / step);
    for (let k = 0; k < n; k++) sd[k] = (ins[k] ? sd[k] - 0.5 : 0.5 - sd[k]) * step;
    const sds = boxBlur(sd, nx, nz, 1);
    for (let k = 0; k < n; k++) {
      const raw = A[k * 4 + c] / 255 - th / 255, tight = (sds[k] / ramp) * 0.5;
      M[k * 4 + c] = b8(0.5 + tight * 0.75 + raw * 0.35);
    }
  }
  for (let k = 0; k < n; k++) {
    C[k * 4] = b8(wearS[k]);
    C[k * 4 + 3] = b8(0.5 + (H[k] - broad[k]) / 6);
    D[k * 4] = b8(NX[k] * 0.5 + 0.5); D[k * 4 + 1] = b8(NZ[k] * 0.5 + 0.5);
    D[k * 4 + 2] = b8(allow[k]);
  }
  const tex = (data) => { const t = new THREE.DataTexture(data, nx, nz); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  G = {
    NX, NY, NZ, C, D,
    uniforms: { ...F.uniforms, uGroundC: { value: tex(C) }, uGroundD: { value: tex(D) }, uGroundE: { value: eTex }, uGroundM: { value: tex(M) } },
  };
  if (F.C) {
    G.biome = true;
    G.uniforms.uPlaza = plazaUniform(findPlazas(F));
  }
  cache.set(F, G);
  return G;
}

export const GROUND_GLSL = FIELD_GLSL + /* glsl */`
#ifndef HD_GROUND
#define HD_GROUND
uniform sampler2D uGroundC; uniform sampler2D uGroundD; uniform sampler2D uGroundE; uniform sampler2D uGroundM;
const float GRASS_RANGE = ${GRASS_RANGE.toFixed(2)};
const vec3 G_DEEP = ${glc(0x3a7438)};
const vec3 G_MID = ${glc(LOOK.grass)};
const vec3 G_SUN = ${glc(0x84ad40)};
const vec3 G_TIP = ${glc(LOOK.grassLight)};
const vec3 G_COOL = ${glc(0x3c8650)};
const vec3 G_TALL = ${glc(0x1c5234)};
const vec3 G_TALL_MID = ${glc(0x2a8248)};
const vec3 G_TALL_TIP = ${glc(0x7cc24a)};

// Large and medium scale meadow variation. x: lushness/brightness 0..1, y: hue drift 0..1.
vec2 groundVar(vec2 xz){
  vec4 a = textureLod(uNoise, xz/150. + vec2(.13,.71), 0.);
  vec2 r = mat2(.8,.6,-.6,.8)*xz;
  vec4 b = textureLod(uNoise, r/47. + (a.rg-.5)*.25, 0.);
  float v = a.r*.55 + b.g*.33 + b.a*.12;
  v = smoothstep(.28,.72,v);
  return vec2(v, smoothstep(.3,.7,a.g*.7+b.r*.3));
}
// The canonical meadow albedo at a world position. Terrain and grass roots both use it.
vec3 groundColor(vec2 xz, float tall){
  vec2 v = groundVar(xz);
  vec3 c = mix(G_DEEP, G_MID, smoothstep(0.,.55,v.x));
  c = mix(c, G_SUN, smoothstep(.55,1.,v.x)*.7);
  c = mix(c, G_COOL*(.75+.6*v.x), v.y*.45);
  return mix(c, G_TALL*(.85+.3*v.x), smoothstep(.15,.7,tall));
}
vec3 groundColor(vec2 xz){ return groundColor(xz, fieldB(xz).g); }
// Color of sunlit blade tips above that ground.
vec3 groundTip(vec3 base){ return mix(base*vec3(1.3,1.25,1.), G_TIP, .3); }
// Average color of the grass canopy seen from afar.
vec3 groundCanopy(vec3 base, float tall){ return mix(mix(base, groundTip(base), .5), mix(G_TALL, G_TALL_MID, .75), smoothstep(.15,.7,tall)); }

// Signed surface coverage (>0 inside) for path, sand and rock, with noise-broken borders.
// A is a sample of uGroundM (conditioned masks centered on 0.5, plus ao).
vec3 groundCover(vec2 xz, vec4 A){
  float a = textureLod(uNoise, xz/13., 0.).r-.5;
  float b = textureLod(uNoise, mat2(.6,.8,-.8,.6)*xz/9., 0.).a-.5;
  float c = textureLod(uNoise, xz/3.1, 0.).a-.5;
  float e = clamp(a*1.1 + b*1.0 + c*.6, -1., 1.);
  float es = clamp(a*1.5 + b*.7 + c*.25, -1., 1.);
  return A.rgb - .5 + vec3(e*.24, es*.22, e*.28);
}
// Wind gust used by grass and distant terrain, 0..1. hdGust sets where the wind blows;
// a faster travelling front inside it makes the waves roll visibly.
float groundGust(vec2 xz){
  float g = hdGust(xz);
  vec2 d = uWind.xy; vec2 p = vec2(dot(xz,d), dot(xz,vec2(-d.y,d.x)));
  float w = textureLod(uNoise, vec2((p.x - uTime*5.)/20., p.y/55.), 0.).r;
  float front = smoothstep(.45,.75,w);
  return clamp((g*.4 + front*(.4+.7*g))*min(uWind.z,1.3), 0., 1.2);
}
// Sheen added to bent, sunlit grass.
vec3 groundSheen(vec3 c){ return c*vec3(1.3,1.26,1.1) + vec3(.05,.06,.02); }
float groundFade(float d){ return smoothstep(GRASS_RANGE*.45, GRASS_RANGE, d); }
#endif
`;
