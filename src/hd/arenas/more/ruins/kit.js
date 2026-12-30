import * as THREE from 'three';
import { clamp, lerp, smooth, damp } from '../../../../core.js';
import { QUALITY, toon, U, POST } from '../../../shared.js';
import { Kit, rgb, mix, mul, archPts, circlePts, sag, curve, chamferRect } from '../../../town/kit.js';
import { detailTextures } from '../../../terrain/bake.js';
import { crackTex } from './tex.js';

// Shared building blocks for the ruined mansion and the frozen cavern.
export { Kit, rgb, mix, mul, archPts, circlePts, sag, curve, chamferRect };

export const TAU = Math.PI * 2;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const Q = QUALITY.k;
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(0.5 + 0.5 * Q, 0.65, 1.15)));
export const glc = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`; };

// Both halls are laid out in a frame turned toward the idle camera: local -Z runs behind the foe,
// local +X is screen right.
export const YAW = 0.3;
const CS = Math.cos(YAW), SN = Math.sin(YAW);
export const wx = (x, z) => x * CS + z * SN;
export const wz = (x, z) => -x * SN + z * CS;
export const W = (x, y, z) => [wx(x, z), y, wz(x, z)];
export const WV = (x, y, z) => V(wx(x, z), y, wz(x, z));
export const toLocal = (x, z) => [x * CS - z * SN, x * SN + z * CS];
export const FRAME_GLSL = `vec2 hallXZ(vec2 p){ return vec2(p.x*${CS.toFixed(5)} - p.y*${SN.toFixed(5)}, p.x*${SN.toFixed(5)} + p.y*${CS.toFixed(5)}); }`;

/** A kit whose base frame is the hall frame. */
export function hallKit(seed) { const K = new Kit(seed); K.push(0, 0, 0, YAW); return K; }

/** Set the surface of the next primitives. aS = (kind, edge or sway, param, seed). */
export function surf(K, col, kind = 0, param = 0) {
  K.c = rgb(col); K.layer = kind; K.fx = param; K.sway = 0; K.swayFn = null; K.k = 1; K.phase = K.R(); K.us = 1; K.uo = 0; K.vo = 0;
  return K;
}

export function addMesh(parent, K, mat, { cast = false, receive = true, name = '', reflect = true } = {}) {
  if (!K.n) return null;
  const m = new THREE.Mesh(K.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = receive; m.name = name; m.matrixAutoUpdate = false; m.updateMatrix();
  if (!reflect) m.userData.noReflect = true;
  parent.add(m); K.release();
  return m;
}

// ---------------------------------------------------------------- baked light
/**
 * Top-down light field shared by every surface of an arena.
 * lights: [{x,y,z,r,c:[r,g,b]}] in world space. sun(x,z) -> 0..1 sunlight reaching the ground.
 * ao(x,z) -> 0..1 openness. cover(x,z) -> 0..1 extra mask (moss, snow).
 * lift: [y0, y1, k0, k1] sunlight by height outside the sunlit patches.
 */
export function lightField({ half = 64, n = 160, lights = [], sun = () => 1, ao = () => 1, cover = () => 0, lift = [0, 20, 0, 0], reach = 9, haze = [30, 0.01, 0.5, 30], hazeCol = [0.5, 0.5, 0.6], wobble = 6 } = {}) {
  const A = new Uint8Array(n * n * 4), B = new Uint8Array(n * n * 4), YR = 40;
  const b8 = (v) => Math.round(clamp(v, 0, 1) * 255);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n * 2 - 1) * half, z = ((j + 0.5) / n * 2 - 1) * half, o = (j * n + i) * 4;
    let r = 0, g = 0, b = 0, wy = 0, w = 0;
    for (const L of lights) {
      const dx = x - L.x, dz = z - L.z, d2 = (dx * dx + dz * dz) / (L.r * L.r); if (d2 >= 1) continue;
      const v = (1 - d2) ** 2;
      r += L.c[0] * v; g += L.c[1] * v; b += L.c[2] * v; wy += L.y * v * v; w += v * v;
    }
    // sqrt encoding keeps dim falloff smooth
    A[o] = b8(Math.sqrt(r / 3)); A[o + 1] = b8(Math.sqrt(g / 3)); A[o + 2] = b8(Math.sqrt(b / 3)); A[o + 3] = b8(sun(x, z));
    B[o] = b8(w ? wy / w / YR : 0); B[o + 1] = b8(ao(x, z)); B[o + 2] = b8(cover(x, z)); B[o + 3] = 255;
  }
  const tex = (d) => { const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const T = detailTextures();
  return {
    uLA: { value: tex(A) }, uLB: { value: tex(B) }, uLK: { value: new THREE.Vector4(0.5 / half, YR, reach, wobble) },
    uLift: { value: new THREE.Vector4(...lift) }, uHz: { value: new THREE.Vector4(...haze) }, uHzC: { value: new THREE.Color().setRGB(...hazeCol) },
    uExcite: { value: 0 }, uPaint: { value: T.paint }, uRock: { value: T.rock }, uCrack: { value: crackTex() },
  };
}

export const LIGHT_GLSL = /* glsl */`
uniform sampler2D uLA; uniform sampler2D uLB; uniform vec4 uLK; uniform vec4 uLift; uniform vec4 uHz; uniform vec3 uHzC; uniform float uExcite;
uniform sampler2D uPaint; uniform sampler2D uRock; uniform sampler2D uCrack;
${FRAME_GLSL}
vec4 ruA(vec3 w){ return textureLod(uLA, w.xz*uLK.x + .5, 0.); }
vec4 ruB(vec3 w){ return textureLod(uLB, w.xz*uLK.x + .5, 0.); }
vec3 ruGlow(vec3 w, vec4 a, vec4 b){
  float dy = (w.y - b.r*uLK.y)/uLK.z;
  return a.rgb*a.rgb*3.*exp(-dy*dy)*(1. + uExcite*.5);
}
float ruSun(vec3 w, vec4 a){
  float n = textureLod(uNoise, w.xz*.015 + w.y*.01, 0.).r - .5;
  float h = mix(uLift.z, uLift.w, smoothstep(uLift.x, uLift.y, w.y + n*uLK.w));
  return max(h, a.a*(1.-smoothstep(6., 16., w.y)));
}
vec3 ruHaze(vec3 c, vec3 w){
  float d = length(w - cameraPosition);
  float h = (1.-exp(-max(d-uHz.x,0.)*uHz.y)) * (1.-smoothstep(0., uHz.w, w.y)*.45);
  return mix(c, uHzC, min(h, uHz.z));
}
float ruBand(float d, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, abs(d)); }
float ruFill(float d, float aa){ return 1.-smoothstep(-aa, aa, d); }
`;

/** toon() whose direct light from local point lights is gathered in `ruLocal`. */
export function surfaceMat(F, o) {
  const m = toon({ ramp: 0.02, soft: 0.18, ...o, uniforms: { ...F, ...(o.uniforms || {}) }, fhead: LIGHT_GLSL + 'vec3 ruLocal = vec3(0.);\n' + (o.fhead || '') });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    s.fragmentShader = s.fragmentShader
      .replace('void RE_Direct_HD( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 CN, const in LambertMaterial m, inout ReflectedLight o ) {',
        'void RE_Direct_HD( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 CN, const in LambertMaterial m, inout ReflectedLight o ) {\n if (hdKey < .5) { ruLocal += m.diffuseColor * L.color * RECIPROCAL_PI * (.4 + .6*max(dot(N,L.direction),0.)); return; }')
      .replace(/getPointLightInfo\( pointLight, geometryPosition, directLight \);/g, '$& hdKey = 0.;');
  };
  return m;
}

/** Excitement driven by A.cheer and by heavy impacts. */
export function excitement(A, F) {
  let ex = 0;
  A.cheer = (v = 1) => { ex = Math.max(ex, Math.min(1.2, v)); };
  return (dt) => {
    if (U.uWave.value.w > 0 || POST.impact > 0.2) ex = Math.max(ex, 0.7);
    ex = damp(ex, 0, 0.7, dt);
    F.uExcite.value = damp(F.uExcite.value, ex, 4, dt);
  };
}

// ---------------------------------------------------------------- geometry
/** Grid G[j][i] = [x,y,z,k,edge] with crisp facets. Normals face away from inside(p,i,j). */
export function facets(K, G, inside, { fold = 0.8, tint = 0, uv = null, inward = false, skip = null } = {}) {
  const nv = G.length - 1, nu = G[0].length - 1, N = [];
  let sign = 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = G[j][i], b = G[j][i + 1], c = G[j + 1][i + 1], d = G[j + 1][i];
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    const o = inside(a, i, j); sign += (x * (a[0] - o[0]) + y * (a[1] - o[1]) + z * (a[2] - o[2])) / l;
    N.push([x / l, y / l, z / l]);
  }
  if ((sign < 0) !== inward) for (const n of N) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
  const s0 = K.sway;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (skip && skip(i, j)) continue;
    const n = N[j * nu + i], ids = [], tk = tint ? 1 + (K.R() - 0.5) * 2 * tint : 1;
    for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      let x = 0, y = 0, z = 0;
      for (let b = dj - 1; b <= dj; b++) for (let a = di - 1; a <= di; a++) {
        const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nu || jj >= nv) continue;
        const q = N[jj * nu + ii]; if (n[0] * q[0] + n[1] * q[1] + n[2] * q[2] > fold) { x += q[0]; y += q[1]; z += q[2]; }
      }
      if (x === 0 && y === 0 && z === 0) { [x, y, z] = n; if (x === 0 && y === 0 && z === 0) y = 1; }
      const p = G[j + dj][i + di];
      if (p[4] !== undefined) K.sway = p[4];
      const t = uv ? uv((i + di) / nu, (j + dj) / nv, p) : [p[0] + p[2], p[1]];
      ids.push(K.v(p[0], p[1], p[2], x, y, z, t[0], t[1], (p[3] ?? 1) * tk));
    }
    K.quad(...ids);
  }
  K.sway = s0;
}

/** Smooth grid whose normals are forced away from (or toward) a point. */
export function shell(K, nu, nv, f, center, { inward = false, col = null } = {}) {
  const sg = inward ? -1 : 1;
  return K.grid(nu, nv, f, {
    col,
    n: (p, n) => {
      const c = typeof center === 'function' ? center(p) : center;
      const d = (n[0] * (p[0] - c[0]) + n[1] * (p[1] - c[1]) + n[2] * (p[2] - c[2])) * sg;
      return d < 0 ? [-n[0], -n[1], -n[2]] : n;
    },
  });
}

/** Flat triangle with its own normal, facing away from `inside`. */
export function tri(K, a, b, c, inside, k = 1, e = null) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
  if (x * (a[0] - inside[0]) + y * (a[1] - inside[1]) + z * (a[2] - inside[2]) < 0) { x = -x; y = -y; z = -z; }
  const s0 = K.sway, ids = [a, b, c].map((p, i) => {
    if (e) K.sway = e[i];
    return K.v(p[0], p[1], p[2], x, y, z, p[0] + p[2], p[1], Array.isArray(k) ? k[i] : k);
  });
  K.sway = s0; K.otri(ids[0], ids[1], ids[2]);
}

/** Push a frame whose +Y runs along `dir`. */
export function aim(K, p, dir, spin = 0) {
  const Y = V(...dir).normalize(), t = Math.abs(Y.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0);
  const X = new THREE.Vector3().crossVectors(t, Y).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
  if (spin) { X.applyAxisAngle(Y, spin); Z.applyAxisAngle(Y, spin); }
  return K.basis(V(...p), X, Y, Z);
}

/** Jagged outline of a broken slab top, from x1 back to x0. */
export function jag(K, x0, x1, h, amp, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(x1, x0, t); out.push([x, (typeof h === 'function' ? h(x) : h) + (K.R() - 0.5) * amp]); }
  return out;
}

/** Sum of soft discs [[x,z,r,k]] in hall space. */
export function discs(list, x, z, core = 0.5) {
  let v = 0;
  for (const [a, b, r, k = 1] of list) { const d = Math.hypot(x - a, z - b) / r; if (d < 1) v = Math.max(v, smooth(1, core, d) * k); }
  return v;
}
