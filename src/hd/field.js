import * as THREE from 'three';

let blank;
function noBiome() { if (!blank) { blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; } return blank; }

/**
 * A baked terrain grid shared by terrain, grass and water.
 * sample(x, z, out) fills out = { h, path, sand, rock, grass, tall, ao } (masks 0..1).
 *   path: dirt path weight, sand, rock: surface weights
 *   grass: density of short grass, tall: density of tall encounter grass, ao: 1 = open, 0 = occluded
 * With `biome: true` the field also carries forest, autumn, rocky and pave weights (F.C, fieldC()).
 * `biome: { forest, autumn, rocky }` fills the whole field with constant weights.
 */
export function makeField({ x0, z0, w, d, step = 0.5, waterY = -0.9, sample, biome = null, data = null }) {
  const nx = Math.round(w / step) + 1, nz = Math.round(d / step) + 1, n = nx * nz;
  const H = data?.H || new Float32Array(n), A = data?.A || new Uint8Array(n * 4), B = data?.B || new Uint8Array(n * 4), C = data ? data.C : biome ? new Uint8Array(n * 4) : null;
  const K = biome && typeof biome === 'object' ? biome : {};
  const o = {};
  const b8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  if (!data) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    o.h = 0; o.path = 0; o.sand = 0; o.rock = 0; o.grass = 1; o.tall = 0; o.ao = 1; o.extra = 0;
    o.forest = K.forest || 0; o.autumn = K.autumn || 0; o.rocky = K.rocky || 0; o.pave = K.pave || 0;
    sample(x0 + i * step, z0 + j * step, o);
    const k = j * nx + i; H[k] = o.h;
    if (C) { C[k * 4] = b8(o.forest); C[k * 4 + 1] = b8(o.autumn); C[k * 4 + 2] = b8(o.rocky); C[k * 4 + 3] = b8(o.pave); }
    A[k * 4] = b8(o.path); A[k * 4 + 1] = b8(o.sand); A[k * 4 + 2] = b8(o.rock); A[k * 4 + 3] = b8(o.ao);
    B[k * 4] = b8(o.grass); B[k * 4 + 1] = b8(o.tall); B[k * 4 + 2] = b8(o.extra); B[k * 4 + 3] = 255;
  }
  const tex = (data, fmt, type) => { const t = new THREE.DataTexture(data, nx, nz, fmt, type); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
  const half = new Uint16Array(n); for (let k = 0; k < n; k++) half[k] = THREE.DataUtils.toHalfFloat(H[k]);
  const at = (arr, stride, c, x, z) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), fz = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = (j * nx + i) * stride + c, k2 = k + nx * stride;
    return (arr[k] * (1 - u) + arr[k + stride] * u) * (1 - v) + (arr[k2] * (1 - u) + arr[k2 + stride] * u) * v;
  };
  const ch = { path: [A, 0], sand: [A, 1], rock: [A, 2], ao: [A, 3], grass: [B, 0], tall: [B, 1], extra: [B, 2], forest: [C, 0], autumn: [C, 1], rocky: [C, 2], pave: [C, 3] };
  const F = {
    x0, z0, w, d, step, nx, nz, waterY, H, A, B, C,
    height: (x, z) => at(H, 1, 0, x, z),
    mask: (name, x, z) => !ch[name][0] ? 0 : at(ch[name][0], 4, ch[name][1], x, z) / 255,
    contains: (x, z) => x >= x0 && x <= x0 + w && z >= z0 && z <= z0 + d,
    uniforms: {
      uFieldH: { value: tex(half, THREE.RedFormat, THREE.HalfFloatType) },
      uFieldA: { value: tex(A, THREE.RGBAFormat, THREE.UnsignedByteType) },
      uFieldB: { value: tex(B, THREE.RGBAFormat, THREE.UnsignedByteType) },
      uFieldC: { value: C ? tex(C, THREE.RGBAFormat, THREE.UnsignedByteType) : noBiome() },
      uFieldRect: { value: new THREE.Vector4(x0, z0, w, d) },
      uFieldTexel: { value: new THREE.Vector2(1 / nx, 1 / nz) },
      uWaterY: { value: waterY },
    },
  };
  return F;
}

// Pair with field.uniforms.
export const FIELD_GLSL = /* glsl */`
#ifndef HD_FIELD
#define HD_FIELD
uniform sampler2D uFieldH; uniform sampler2D uFieldA; uniform sampler2D uFieldB; uniform sampler2D uFieldC; uniform vec4 uFieldRect; uniform vec2 uFieldTexel; uniform float uWaterY;
vec2 fieldUv(vec2 xz){ return (xz-uFieldRect.xy)/uFieldRect.zw*(1.-uFieldTexel)+uFieldTexel*.5; }
float fieldH(vec2 xz){ return textureLod(uFieldH, fieldUv(xz), 0.).r; }
vec4 fieldA(vec2 xz){ return textureLod(uFieldA, fieldUv(xz), 0.); } // path, sand, rock, ao
vec4 fieldB(vec2 xz){ return textureLod(uFieldB, fieldUv(xz), 0.); } // grass, tall, extra, 1
vec4 fieldC(vec2 xz){ return textureLod(uFieldC, fieldUv(xz), 0.); } // forest, autumn, rocky, pave
#endif
`;
