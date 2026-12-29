import * as THREE from 'three';
import { fbm, smooth, rng, lerp } from '../../../core.js';
import { QUALITY, toon } from '../../shared.js';
import { GROUND_GLSL, glc } from '../../terrain/ground.js';
import { biomeGround } from '../../terrain/biome.js';
import { GROUND_LIGHT } from '../../terrain/material.js';
import { detailTextures } from '../../terrain/bake.js';

// Mesh and shading for the land around the world.

// Axis samples: fine inside [a, b], growing outward.
function axis(a, b, step, marks, reach) {
  const mid = new Set(marks.filter((m) => m > a && m < b));
  for (let v = a; v < b; v += step) mid.add(v);
  mid.add(b);
  const core = [...mid].sort((p, q) => p - q), lo = [], hi = [];
  let s = step, o = 0;
  while (o < reach) { s *= 1.22; o += s; lo.push(a - o); hi.push(b + o); }
  return [...lo.reverse(), ...core, ...hi];
}

const HEAD = biomeGround(GROUND_GLSL) + /* glsl */`
uniform sampler2D uPaint; uniform sampler2D uRock;
varying vec4 vLand; // forest, autumn, rocky, distance from the detailed terrain
varying vec3 vTN;
// Overlapping tree crowns seen from above. Returns (coverage, shade).
vec2 lCrowns(vec2 p, float s, float px){
  vec2 g = p/s, c = floor(g); vec2 best = vec2(-1., 0.);
  vec2 sd = normalize(uSunDir.xz+1e-4);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = c+vec2(float(i),float(j));
    float h = hdHash(id), h2 = fract(h*17.31);
    vec2 o = g - (id+.2+.6*vec2(h,h2));
    float r = .55+.35*fract(h*7.7);
    float d = length(o)/r;
    float v = (1.-d) + h2*.4;
    if (d < 1. && v > best.x) best = vec2(v, dot(o/r, sd)*.6 + (1.-d)*.5);
  }
  return best;
}
`;
const FRAG = /* glsl */`
{
  vec3 P = vHdW; vec2 xz = P.xz;
  vec3 dPx = dFdx(P), dPy = dFdy(P);
  float px = max(length(dPx), length(dPy));
  vec3 N0 = normalize(vTN);
  gBio = vec4(vLand.xyz, 0.);
  float above = P.y - uWaterY;
  #define PAINT(s, o) textureGrad(uPaint, xz/(s)+(o), dPx.xz/(s), dPy.xz/(s))
  vec4 p2 = PAINT(23., vec2(.31,.57));
  vec4 p3 = PAINT(61., vec2(.7,.2));
  vec3 base = groundColor(xz, 0.);
  vec3 col = groundCanopy(base, 0.);
  col *= 1. + ((p2.r-.5)*.8 + (p3.r-.5)*.7)*.26;
  col = mix(col, col*vec3(1.1,1.05,.88), smoothstep(.55,.75,p3.a*.6+p2.g*.4)*.6);
  col = mix(col, col*vec3(.88,.95,1.), smoothstep(.45,.3,p3.g)*.5);

  // woods take over away from the edge
  float woodN = textureLod(uNoise, xz/420.+.2, 0.).r*.7 + textureLod(uNoise, xz/130., 0.).g*.3;
  float wood = smoothstep(.40,.48, woodN + .12*smoothstep(20.,160.,vLand.w) + gBio.x*.2 - gBio.z*.25) * smoothstep(10.,60.,vLand.w) * smoothstep(2.,6.,above);
  if (wood > 0.) {
    float det = 1.-smoothstep(1., 3., px);
    vec2 cr = det > 0. ? lCrowns(xz + (p3.rg-.5)*6., 6.5, px) : vec2(.5,.3);
    float pick = textureLod(uNoise, xz/90., 0.).a;
    vec3 lo = mix(${glc(0x24502e)}, ${glc(0x1c4636)}, gBio.x), hi = mix(${glc(0x5c8e3a)}, ${glc(0x3e7a48)}, gBio.x);
    lo = mix(lo, ${glc(0x7a3a22)}, gBio.y); hi = mix(hi, mix(${glc(0xc8642c)}, ${glc(0xd8a040)}, smoothstep(.4,.6,pick)), gBio.y);
    float sh = cr.x < 0. ? 0. : clamp(cr.y+.2, 0., 1.);
    float clump = smoothstep(.3,.7,p3.a*.6+p3.g*.4);
    sh = mix(clump, mix(clump, smoothstep(.0,.9,sh), .55), det);
    col = mix(col, mix(lo, hi, sh)*(.9+.2*p3.g), wood);
  }
  // rock on steep slopes
  float rk = smoothstep(.78,.66, N0.y + (p2.g-.5)*.12);
  if (rk > 0.) {
    vec2 uv = abs(N0.x) > abs(N0.z) ? P.zy : P.xy;
    vec4 R = textureGrad(uRock, uv/30., vec2(px)/30., vec2(px)/30.);
    vec3 rc = ${glc(0xa29a93)}*(.7+.6*R.b)*(1.-R.a*.3);
    col = mix(col, rc, rk);
  }
  // beaches and wet sand
  float sand = 1.-smoothstep(1.2, 2.2, above + (p2.g-.5)*1.5);
  col = mix(col, mix(${glc(0xe2c592)}, ${glc(0xf0dcae)}, p2.g), sand*(1.-rk*.7));
  col *= mix(vec3(.62,.58,.58), vec3(1.), smoothstep(.05,.4,above));
  diffuseColor.rgb = col;
}
`;

export function buildLand(L, F) {
  const [x0, z0, x1, z1] = L.box, [sx0, , sx1, sz1] = L.slice;
  const step = QUALITY.low ? 15 : 10;
  const X = axis(x0, x1, step, [sx0, sx1], 1500), Z = axis(z0, sz1, step, [z1], 1500);
  const nx = X.length, nz = Z.length, n = nx * nz;
  const H = new Float32Array(n), A = new Float32Array(n * 4), bio = [0, 0, 0];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = X[i], z = Z[j], N = L.nearest(x, z);
    H[k] = L.height(x, z, N);
    L.biome(x, z, N, bio);
    A[k * 4] = bio[0]; A[k * 4 + 1] = bio[1]; A[k * 4 + 2] = bio[2]; A[k * 4 + 3] = N.d;
  }
  const pos = [], nor = [], att = [], idx = [], map = new Int32Array(n).fill(-1);
  const vert = (i, j) => {
    const k = j * nx + i; if (map[k] >= 0) return map[k];
    map[k] = pos.length / 3;
    const a = Math.max(0, i - 1), b = Math.min(nx - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(nz - 1, j + 1);
    const dx = (H[j * nx + b] - H[j * nx + a]) / (X[b] - X[a]), dz = (H[d * nx + i] - H[c * nx + i]) / (Z[d] - Z[c]);
    const l = Math.hypot(dx, 1, dz);
    pos.push(X[i], H[k], Z[j]); nor.push(-dx / l, 1 / l, -dz / l); att.push(A[k * 4], A[k * 4 + 1], A[k * 4 + 2], A[k * 4 + 3]);
    return map[k];
  };
  const deep = F.waterY - 7;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (L.covered((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2)) continue;
    const k = j * nx + i;
    if (H[k] < deep && H[k + 1] < deep && H[k + nx] < deep && H[k + nx + 1] < deep) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  // A fine skirt along the outline closes cracks against the detailed terrain.
  const O = L.outline;
  for (let e = 0; e < O.length; e++) {
    const [ax, az] = O[e], [bx, bz] = O[(e + 1) % O.length], len = Math.hypot(bx - ax, bz - az), cnt = Math.ceil(len / 1);
    const first = pos.length / 3;
    for (let s = 0; s <= cnt; s++) {
      const x = lerp(ax, bx, s / cnt), z = lerp(az, bz, s / cnt), N = L.nearest(x, z), h = N.h;
      L.biome(x, z, N, bio);
      pos.push(x, h, z, x, h - 8, z); nor.push(0, 1, 0, 0, 1, 0); att.push(...bio, 0, ...bio, 0);
      if (s < cnt) { const q = first + s * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aLand', new THREE.Float32BufferAttribute(att, 4));
  g.setIndex(idx); g.computeBoundingSphere();
  const T = detailTextures();
  const mat = toon({
    ...GROUND_LIGHT, key: 'env-backdrop-land', side: THREE.DoubleSide, keepNormal: true,
    uniforms: { uFieldH: F.uniforms.uFieldH, uFieldA: F.uniforms.uFieldA, uFieldB: F.uniforms.uFieldB, uFieldC: F.uniforms.uFieldC, uFieldRect: F.uniforms.uFieldRect, uFieldTexel: F.uniforms.uFieldTexel, uWaterY: F.uniforms.uWaterY, uPaint: { value: T.paint }, uRock: { value: T.rock } },
    vhead: 'attribute vec4 aLand; varying vec4 vLand; varying vec3 vTN;',
    vert: 'vLand = aLand; vTN = objectNormal;',
    fhead: HEAD, frag: FRAG,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'backdrop-land'; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
  mesh.userData.noReflect = true;
  return mesh;
}

/** Trees scattered just outside the detailed terrain so its edge does not read as a boundary. */
export function landTrees(L, F) {
  const R = rng(909), items = [], bio = [0, 0, 0], [x0, z0, x1] = L.box, sz1 = L.slice[3];
  const cell = 9 / Math.sqrt(Math.max(0.5, QUALITY.k)), reach = 130;
  for (let z = z0 - reach; z < sz1; z += cell) for (let x = x0 - reach; x < x1 + reach; x += cell) {
    const px = x + R() * cell, pz = z + R() * cell, r = R(), s = 1 + R() * 0.7, keep = R();
    if (L.covered(px, pz)) continue;
    const N = L.nearest(px, pz); if (N.d < 4 || N.d > reach) continue;
    if (keep > 0.75 * (1 - smooth(40, reach, N.d))) continue;
    if (fbm(px * 0.02, pz * 0.02, 2) < 0.4) continue;
    const h = L.height(px, pz, N); if (h < 2.5) continue;
    if (Math.abs(L.height(px + 4, pz) - h) > 2.6 || Math.abs(L.height(px, pz + 4) - h) > 2.6) continue;
    L.biome(px, pz, N, bio);
    if (bio[2] > 0.5 && keep > 0.25) continue;
    // few variants keep the draw calls down
    items.push({ kind: r < 0.25 ? 'pine' : bio[1] > 0.5 ? 'autumn' : 'tree', variant: Math.floor(r * 97) % 2, x: px, y: h - 0.4, z: pz, s, r: r * 40 });
  }
  return items;
}

/** Coarse map of the water beyond the field for the water shader. */
export function outerWater(L, F) {
  const N = 192, size = 3200, ox = F.x0 + F.w / 2 - size / 2, oz = F.z0 + F.d / 2 - size / 2, cs = size / N;
  const data = new Uint16Array(N * N * 4), half = THREE.DataUtils.toHalfFloat, one = half(1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ox + (i + 0.5) * cs, z = oz + (j + 0.5) * cs, k = (j * N + i) * 4;
    data[k + 2] = one;
    if (L.covered(x, z) && L.covered(x + cs, z) && L.covered(x - cs, z) && L.covered(x, z + cs) && L.covered(x, z - cs)) { data[k] = half(20); data[k + 1] = half(4); continue; }
    const c = L.coast(x, z), E = L.nearest(x, z);
    const depth = E.d > 160 ? (c > 0 ? -5 : Math.min(12, -c * 0.18)) : F.waterY - L.height(x, z, E);
    data[k] = half(Math.max(-20, Math.min(80, -c))); data[k + 1] = half(depth);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, rect: new THREE.Vector4(ox, oz, size, size) };
}
