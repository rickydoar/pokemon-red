import * as THREE from 'three';
import { FIELD_GLSL } from '../field.js';
import { LOOK, QUALITY } from '../shared.js';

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
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; let d = D[k]; if (d === 0) continue;
    if (i > 0) d = Math.min(d, D[k - 1] + 1);
    if (j > 0) { d = Math.min(d, D[k - nx] + 1); if (i > 0) d = Math.min(d, D[k - nx - 1] + dg); if (i < nx - 1) d = Math.min(d, D[k - nx + 1] + dg); }
    D[k] = d;
  }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
    const k = j * nx + i; let d = D[k]; if (d === 0) continue;
    if (i < nx - 1) d = Math.min(d, D[k + 1] + 1);
    if (j < nz - 1) { d = Math.min(d, D[k + nx] + 1); if (i < nx - 1) d = Math.min(d, D[k + nx + 1] + dg); if (i > 0) d = Math.min(d, D[k + nx - 1] + dg); }
    D[k] = d;
  }
  return D;
}

function boxBlur(src, nx, nz, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), inv = 1 / (2 * r + 1);
  for (let j = 0; j < nz; j++) {
    const o = j * nx; let s = 0;
    for (let i = -r; i <= r; i++) s += src[o + Math.min(nx - 1, Math.max(0, i))];
    for (let i = 0; i < nx; i++) { tmp[o + i] = s * inv; s += src[o + Math.min(nx - 1, i + r + 1)] - src[o + Math.max(0, i - r)]; }
  }
  for (let i = 0; i < nx; i++) {
    let s = 0;
    for (let j = -r; j <= r; j++) s += tmp[Math.min(nz - 1, Math.max(0, j)) * nx + i];
    for (let j = 0; j < nz; j++) { out[j * nx + i] = s * inv; s += tmp[Math.min(nz - 1, j + r + 1) * nx + i] - tmp[Math.max(0, j - r) * nx + i]; }
  }
  return out;
}

// For each steep cell, walk along the local fall line to where the ground levels off.
function traceSlope(H, NX, NZ, steep, nx, nz, sign, maxSteps) {
  const E = Float32Array.from(H);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k0 = j * nx + i; if (!steep[k0]) continue;
    let x = i, y = j, h = H[k0], dx = -NX[k0] * sign, dz = -NZ[k0] * sign;
    for (let s = 0; s < maxSteps; s++) {
      const l = Math.hypot(dx, dz); if (l < 1e-4) break;
      x += dx / l; y += dz / l;
      const ci = Math.round(x), cj = Math.round(y);
      if (ci < 0 || cj < 0 || ci >= nx || cj >= nz) break;
      const k = cj * nx + ci;
      if ((H[k] - h) * sign < 0) break;
      h = H[k];
      if (!steep[k]) break;
      dx = dx / l + -NX[k] * sign; dz = dz / l + -NZ[k] * sign;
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
    const inv = 1 / Math.hypot(dx, 1, dz);
    NX[k] = -dx * inv; NY[k] = inv; NZ[k] = -dz * inv;
    steep[k] = dx * dx + dz * dz > 0.36 || rock[k] > 0.2 ? 1 : 0;
  }
  const topS = traceSlope(H, NX, NZ, steep, nx, nz, 1, cells(12)), footS = traceSlope(H, NX, NZ, steep, nx, nz, -1, cells(12));
  // dilate one cell outward so bilinear lookups at the rim stay valid
  const topD = Float32Array.from(topS), footD = Float32Array.from(footS);
  for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const k = j * nx + i; if (steep[k]) continue;
    for (const m of [k - 1, k + 1, k - nx, k + nx]) if (steep[m]) { topD[k] = Math.max(topD[k], topS[m]); footD[k] = Math.min(footD[k], footS[m]); }
  }
  const E = new Uint16Array(n * 2);
  for (let k = 0; k < n; k++) { E[k * 2] = THREE.DataUtils.toHalfFloat(topD[k]); E[k * 2 + 1] = THREE.DataUtils.toHalfFloat(footD[k]); }
  const eTex = new THREE.DataTexture(E, nx, nz, THREE.RGFormat, THREE.HalfFloatType); eTex.magFilter = eTex.minFilter = THREE.LinearFilter; eTex.needsUpdate = true;
  const broad = boxBlur(boxBlur(H, nx, nz, cells(3)), nx, nz, cells(3));

  // Grass permission: where the field removed grass for reasons other than a surface mask
  // (buildings, decks), keep it removed. Elsewhere grass follows the shared surface edges.
  const allow = new Float32Array(n), known = new Uint8Array(n);
  for (let k = 0; k < n; k++) {
    const s = Math.max(A[k * 4], A[k * 4 + 1], A[k * 4 + 2]) / 255, g = B[k * 4] / 255;
    if (H[k] < F.waterY + 0.2) { allow[k] = 0; known[k] = 1; }
    else if (s < 0.12) { allow[k] = g; known[k] = 1; }
    else if (g > 0.05) { allow[k] = 1; known[k] = 1; }
  }
  // flood unknown cells from known neighbours over a short distance
  let front = [];
  for (let k = nx; k < n - nx; k++) if (known[k] && !(known[k - 1] && known[k + 1] && known[k - nx] && known[k + nx])) front.push(k);
  for (let it = 0; it < cells(2.5) && front.length; it++) {
    const next = [];
    for (const k of front) {
      const i = k % nx;
      for (let q = 0; q < 4; q++) {
        const m = q === 0 ? (i > 0 ? k - 1 : -1) : q === 1 ? (i < nx - 1 ? k + 1 : -1) : q === 2 ? k - nx : k + nx;
        if (m < 0 || m >= n || known[m]) continue;
        known[m] = 1; allow[m] = allow[k]; next.push(m);
      }
    }
    front = next;
  }

  const C = new Uint8Array(n * 4), D = new Uint8Array(n * 4);
  const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

  // Conditioned masks: very wide transitions are tightened toward a fixed-width ramp so that
  // edge noise has a similar reach in meters everywhere.
  const M = Uint8Array.from(A), ins = new Uint8Array(n), outs = new Uint8Array(n);
  for (let c = 0; c < 3; c++) {
    const th = (c === 0 ? 0.42 : 0.45) * 255, ramp = c === 2 ? 1.6 : 1.3;
    for (let k = 0; k < n; k++) { ins[k] = A[k * 4 + c] > th ? 1 : 0; outs[k] = 1 - ins[k]; }
    const di = chamfer(ins, nx, nz, 6 / step), dout = chamfer(outs, nx, nz, 6 / step);
    const sd = new Float32Array(n);
    for (let k = 0; k < n; k++) sd[k] = (ins[k] ? di[k] - 0.5 : 0.5 - dout[k]) * step;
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
