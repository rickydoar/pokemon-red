import * as THREE from 'three';
import { clamp } from '../../core.js';

// Baked colored light. Every crystal, lantern and lamp splats into a coarse 3D irradiance
// volume once at build time; surfaces read it per pixel. Moon shafts are evaluated analytically
// so their pools of light keep a crisp edge.

export const MAX_SHAFTS = 6;
const RANGE = 6; // irradiance is stored sqrt-encoded up to this value

export class LightBake {
  constructor({ x0, y0 = -2, z0, w, h = 20, d, s = 1 }) {
    this.box = { x0, y0, z0, w, h, d, s };
    this.lights = []; this.shafts = []; this.occlude = null;
  }
  /** col: hex; power: irradiance at the source; r: reach in meters. */
  add(x, y, z, col, power, r, o = {}) {
    const c = new THREE.Color(col);
    const L = { x, y, z, r, cr: c.r * power, cg: c.g * power, cb: c.b * power, col, ...o };
    this.lights.push(L); return L;
  }
  /** A column of light landing at (x,y,z) coming from direction `dir` (unit vector pointing up the shaft). soft widens its edge. */
  shaft(x, y, z, r, dir, col, power, soft = false) { this.shafts.push({ x, y, z, r, dir, soft, col: new THREE.Color(col).multiplyScalar(power) }); }

  bake() {
    const { x0, y0, z0, w, h, d, s } = this.box;
    const nx = Math.ceil(w / s), ny = Math.ceil(h / s), nz = Math.ceil(d / s), N = nx * ny * nz;
    const C = new Float32Array(N * 3), D = new Float32Array(N * 4);
    for (const L of this.lights) {
      const r = L.r, r2 = r * r;
      const i0 = Math.max(0, Math.floor((L.x - r - x0) / s)), i1 = Math.min(nx - 1, Math.ceil((L.x + r - x0) / s));
      const j0 = Math.max(0, Math.floor((L.y - r - y0) / s)), j1 = Math.min(ny - 1, Math.ceil((L.y + r - y0) / s));
      const k0 = Math.max(0, Math.floor((L.z - r - z0) / s)), k1 = Math.min(nz - 1, Math.ceil((L.z + r - z0) / s));
      const lum = L.cr * 0.3 + L.cg * 0.5 + L.cb * 0.2;
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const x = x0 + (i + 0.5) * s, z = z0 + (k + 0.5) * s, dx = L.x - x, dz = L.z - z, dh = dx * dx + dz * dz;
        if (dh >= r2) continue;
        const vis = this.occlude && !L.through ? this.occlude(L.x, L.z, x, z) : 1;
        if (vis <= 0.01) continue;
        for (let j = j0; j <= j1; j++) {
          const dy = L.y - (y0 + (j + 0.5) * s), q = dh + dy * dy;
          if (q >= r2) continue;
          const t = 1 - q / r2, f = t * t * t * (0.25 + 0.75 * t * t) * vis;
          const o = (k * ny + j) * nx + i;
          C[o * 3] += L.cr * f; C[o * 3 + 1] += L.cg * f; C[o * 3 + 2] += L.cb * f;
          const wgt = (lum * f) / Math.sqrt(q + 0.5);
          D[o * 4] += dx * wgt; D[o * 4 + 1] += dy * wgt; D[o * 4 + 2] += dz * wgt; D[o * 4 + 3] += lum * f;
        }
      }
    }
    const a = new Uint8Array(N * 4), b = new Uint8Array(N * 4);
    for (let o = 0; o < N; o++) {
      for (let c = 0; c < 3; c++) a[o * 4 + c] = Math.round(Math.sqrt(Math.min(1, C[o * 3 + c] / RANGE)) * 255);
      a[o * 4 + 3] = 255;
      const wt = D[o * 4 + 3] || 1;
      for (let c = 0; c < 3; c++) b[o * 4 + c] = Math.round(clamp((D[o * 4 + c] / wt) * 0.5 + 0.5, 0, 1) * 255);
      b[o * 4 + 3] = 255;
    }
    const tex = (data) => {
      const t = new THREE.Data3DTexture(data, nx, ny, nz);
      t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter;
      t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
      return t;
    };
    this.cpu = { C, nx, ny, nz };
    const sh = [], sc = [];
    for (let i = 0; i < MAX_SHAFTS; i++) {
      const S = this.shafts[i];
      sh.push(S ? new THREE.Vector4(S.x, S.y, S.z, S.soft ? -S.r : S.r) : new THREE.Vector4(0, -999, 0, 0));
      sc.push(S ? S.col : new THREE.Color(0, 0, 0));
    }
    this.uniforms = {
      uCvL: { value: tex(a) }, uCvD: { value: tex(b) },
      uCvO: { value: new THREE.Vector3(x0, y0, z0) }, uCvS: { value: new THREE.Vector3(1 / (nx * s), 1 / (ny * s), 1 / (nz * s)) },
      uCvSh: { value: sh }, uCvShC: { value: sc }, uCvShDir: { value: (this.shafts[0]?.dir || new THREE.Vector3(0, 1, 0)).clone() },
    };
    return this.uniforms;
  }
  /** CPU lookup of baked irradiance, for tinting effects. */
  sample(x, y, z) {
    const { x0, y0, z0, s } = this.box, { C, nx, ny, nz } = this.cpu;
    const o = ((clamp(((z - z0) / s) | 0, 0, nz - 1) * ny + clamp(((y - y0) / s) | 0, 0, ny - 1)) * nx + clamp(((x - x0) / s) | 0, 0, nx - 1)) * 3;
    return [C[o], C[o + 1], C[o + 2]];
  }
}

export const LIGHT_GLSL = /* glsl */`
uniform highp sampler3D uCvL; uniform highp sampler3D uCvD; uniform vec3 uCvO; uniform vec3 uCvS;
uniform vec4 uCvSh[${MAX_SHAFTS}]; uniform vec3 uCvShC[${MAX_SHAFTS}]; uniform vec3 uCvShDir;
uniform vec4 uCvFollow; uniform vec3 uCvFollowC; uniform float uCvKey;
vec3 cvIrr(vec3 p){ vec3 c = texture(uCvL, (p-uCvO)*uCvS).rgb; return c*c*${RANGE.toFixed(1)}; }
// Soft cel response to the baked light.
vec3 cvBaked(vec3 p, vec3 n){
  vec3 q = (p + n*.7 - uCvO)*uCvS;
  vec3 c = texture(uCvL, q).rgb; c = c*c*${RANGE.toFixed(1)};
  vec3 l = texture(uCvD, q).rgb*2.-1.;
  float len = length(l); float nl = dot(n, l/max(len,1e-3));
  float k = mix(.28, 1.25, smoothstep(-.35,.45,nl)) * (.85+.3*clamp(nl,0.,1.));
  k = mix(.8, k, smoothstep(.1,.6,len));
  float pulse = .93 + .07*sin(uTime*1.3 + p.x*.21 + p.z*.17);
  vec3 o = c*k*pulse;
  // gentle fill that travels with the player
  vec3 fv = uCvFollow.xyz-p; float fd = length(fv);
  float ff = clamp(1.-fd/max(uCvFollow.w,1e-3),0.,1.);
  o += uCvFollowC*ff*ff*(.35+.65*smoothstep(-.3,.6,dot(n,fv/max(fd,1e-3))));
  for (int i = 0; i < ${MAX_SHAFTS}; i++) {
    vec4 S = uCvSh[i]; if (S.w == 0.) continue;
    vec3 r = p-S.xyz; float t = dot(r,uCvShDir); vec3 e = r-uCvShDir*t; float dd = length(e)/abs(S.w);
    if (dd > 1.6) continue;
    float wob = textureLod(uNoise, e.xz*.12+float(i)*.37, 0.).r;
    float face = smoothstep(-.1,.4,dot(n,uCvShDir))*smoothstep(-4.,-1.5,r.y);
    if (S.w < 0.) { float s = 1.-smoothstep(.2,1.5,dd); o += uCvShC[i]*s*face; continue; }
    float m = 1.-smoothstep(.72,1.,dd+(wob-.5)*.35);
    float halo = (1.-smoothstep(.6,1.6,dd))*.18;
    o += uCvShC[i]*(m*(.8+.4*wob)+halo)*face;
  }
  // soft shoulder keeps overlapping lights from washing out
  float m = max(o.r,max(o.g,o.b));
  return o/(1.+m*.35);
}
`;
