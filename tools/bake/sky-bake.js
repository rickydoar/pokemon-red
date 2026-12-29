// Offline volumetric cumulus baker. Driven by tools/bake/sky.mjs.
import * as THREE from 'three';

const CW = 640, CH = 480, COLS = 4, ROWS = 2;
const HX = 4 / 3, HY = 2, HZ = 0.9; // domain x [-HX,HX], y [0,HY], z [-HZ,HZ]
const NX = 192, NY = 144, NZ = 112;

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- tileable 3D noise ----------
const NN = 64;
function makeNoise3() {
  const R = rng(5), out = new Float32Array(NN * NN * NN * 2);
  const worley = (C) => {
    const pts = new Float32Array(C * C * C * 3).map(() => R());
    return (x, y, z) => {
      const fx = x * C, fy = y * C, fz = z * C, ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz); let d = 9;
      for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = ix + i, cy = iy + j, cz = iz + k, o = ((((cz + C) % C) * C + ((cy + C) % C)) * C + ((cx + C) % C)) * 3;
        const dx = cx + pts[o] - fx, dy = cy + pts[o + 1] - fy, dz = cz + pts[o + 2] - fz; d = Math.min(d, dx * dx + dy * dy + dz * dz);
      }
      return 1 - Math.min(1, Math.sqrt(d));
    };
  };
  const value = (C) => {
    const g = new Float32Array(C * C * C).map(() => R());
    const at = (i, j, k) => g[((k % C) * C + (j % C)) * C + (i % C)];
    return (x, y, z) => {
      const fx = x * C, fy = y * C, fz = z * C, i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
      let u = fx - i, v = fy - j, w = fz - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
      const L = (a, b, t) => a + (b - a) * t;
      return L(L(L(at(i, j, k), at(i + 1, j, k), u), L(at(i, j + 1, k), at(i + 1, j + 1, k), u), v), L(L(at(i, j, k + 1), at(i + 1, j, k + 1), u), L(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), u), v), w);
    };
  };
  const w1 = worley(4), w2 = worley(8), w3 = worley(16), v1 = value(4), v2 = value(8), v3 = value(16), v4 = value(32);
  for (let k = 0; k < NN; k++) for (let j = 0; j < NN; j++) for (let i = 0; i < NN; i++) {
    const x = i / NN, y = j / NN, z = k / NN, o = ((k * NN + j) * NN + i) * 2;
    out[o] = w1(x, y, z) * 0.55 + w2(x, y, z) * 0.3 + w3(x, y, z) * 0.15;
    out[o + 1] = clamp(((v1(x, y, z) * 0.5 + v2(x, y, z) * 0.27 + v3(x, y, z) * 0.15 + v4(x, y, z) * 0.08) - 0.5) * 2.4 + 0.5, 0, 1);
  }
  return out;
}
const noise3 = makeNoise3();
function n3(x, y, z, c) {
  const fx = x * NN, fy = y * NN, fz = z * NN; const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
  const u = fx - i, v = fy - j, w = fz - k, m = NN - 1;
  const i0 = i & m, i1 = (i + 1) & m, j0 = (j & m) * NN, j1 = ((j + 1) & m) * NN, k0 = (k & m) * NN * NN, k1 = ((k + 1) & m) * NN * NN;
  const a = noise3[(k0 + j0 + i0) * 2 + c], b = noise3[(k0 + j0 + i1) * 2 + c], cc = noise3[(k0 + j1 + i0) * 2 + c], d = noise3[(k0 + j1 + i1) * 2 + c];
  const e = noise3[(k1 + j0 + i0) * 2 + c], f = noise3[(k1 + j0 + i1) * 2 + c], g = noise3[(k1 + j1 + i0) * 2 + c], h = noise3[(k1 + j1 + i1) * 2 + c];
  const p = a + (b - a) * u, q = cc + (d - cc) * u, r = e + (f - e) * u, s = g + (h - g) * u;
  const A = p + (q - p) * v, B = r + (s - r) * v; return A + (B - A) * w;
}

// ---------- skeletons: chains of [x, y, r] ----------
const SHAPES = [
  // 0 grand tower, crown leaning right
  [[-0.95, 0.4, 0.16], [-0.65, 0.46, 0.26], [-0.25, 0.52, 0.36], [0.2, 0.55, 0.4], [0.6, 0.48, 0.3], [0.92, 0.4, 0.17], [0.1, 0.9, 0.4], [0.2, 1.25, 0.36], [0.35, 1.58, 0.3], [0.05, 1.5, 0.22], [-0.4, 0.85, 0.28], [-0.5, 1.08, 0.18], [0.55, 0.85, 0.26]],
  // 1 twin peaks
  [[-0.95, 0.4, 0.17], [-0.55, 0.5, 0.32], [-0.1, 0.5, 0.34], [0.4, 0.52, 0.34], [0.85, 0.42, 0.2], [-0.45, 0.88, 0.36], [-0.5, 1.25, 0.32], [-0.4, 1.55, 0.24], [0.5, 0.85, 0.3], [0.6, 1.12, 0.24], [0.05, 0.8, 0.26]],
  // 2 slender spire with anvil crown
  [[-0.8, 0.4, 0.16], [-0.4, 0.48, 0.3], [0.05, 0.52, 0.38], [0.5, 0.46, 0.28], [0.9, 0.4, 0.15], [0.0, 0.9, 0.36], [-0.05, 1.25, 0.3], [-0.1, 1.58, 0.3], [-0.35, 1.72, 0.22], [0.15, 1.75, 0.22], [0.4, 0.85, 0.26], [0.45, 1.1, 0.18]],
  // 3 broad bank
  [[-1.05, 0.4, 0.16], [-0.7, 0.5, 0.3], [-0.25, 0.56, 0.38], [0.25, 0.58, 0.4], [0.7, 0.5, 0.3], [1.05, 0.4, 0.16], [-0.6, 0.85, 0.28], [0.15, 0.98, 0.36], [0.3, 1.28, 0.26], [0.65, 0.82, 0.24], [-0.2, 0.92, 0.24]],
  // 4 sweeping left
  [[-0.9, 0.4, 0.18], [-0.5, 0.5, 0.32], [0.0, 0.55, 0.4], [0.5, 0.5, 0.32], [0.95, 0.4, 0.17], [0.1, 0.92, 0.4], [-0.1, 1.25, 0.36], [-0.35, 1.52, 0.3], [-0.6, 1.62, 0.2], [0.5, 0.88, 0.28], [0.35, 1.2, 0.22]],
  // 5 compact puff
  [[-0.75, 0.45, 0.22], [-0.3, 0.58, 0.38], [0.2, 0.6, 0.4], [0.7, 0.48, 0.26], [-0.15, 0.98, 0.36], [0.3, 0.92, 0.28], [-0.05, 1.3, 0.24]],
  // 6 long low stratus
  [[-1.1, 0.42, 0.14], [-0.75, 0.48, 0.24], [-0.35, 0.54, 0.3], [0.1, 0.58, 0.34], [0.5, 0.54, 0.3], [0.85, 0.48, 0.22], [1.12, 0.42, 0.13], [0.2, 0.9, 0.28], [-0.55, 0.78, 0.22], [0.62, 0.8, 0.2]],
  // 7 giant with satellite
  [[-1.0, 0.4, 0.16], [-0.65, 0.5, 0.32], [-0.2, 0.55, 0.4], [0.25, 0.48, 0.3], [-0.35, 0.95, 0.4], [-0.3, 1.3, 0.36], [-0.15, 1.62, 0.3], [0.15, 1.5, 0.22], [-0.7, 1.15, 0.22], [0.8, 0.48, 0.28], [1.08, 0.4, 0.16], [0.78, 0.8, 0.24], [0.1, 0.9, 0.26]],
];

function lobesFor(shape, seed) {
  const R = rng(seed), L = [];
  const base = 0.3;
  for (let [x, y, r] of shape) {
    x *= 1.25; r *= 1.12;
    L.push({ x, y, z: (R() - 0.5) * 0.15, r: r * 1.05, g: 0 });
    L.push({ x: x + (R() - 0.5) * r * 0.6, y: y - r * 0.1, z: r * 0.55, r: r * 0.8, g: 0 });
    L.push({ x: x + (R() - 0.5) * r * 0.6, y, z: -r * 0.6, r: r * 0.85, g: 0 });
  }
  const inside = (x, y, z, skip) => L.some((o) => o !== skip && o.g <= skip.g && Math.hypot(o.x - x, o.y - y, o.z - z) < o.r * 0.92);
  const grow = (g, n, k0, k1, push) => {
    for (const p of L.filter((l) => l.g === g - 1)) {
      for (let i = 0; i < n; i++) {
        let dx = R() * 2 - 1, dy = R() * 1.6 - 0.55, dz = R() * 1.8 - 0.7; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
        const r = p.r * (k0 + R() * (k1 - k0)), o = p.r * push;
        const x = p.x + dx * o, y = p.y + dy * o, z = p.z + dz * o;
        if (y < base + r * 0.6) continue;
        if (inside(x + dx * r * 0.6, y + dy * r * 0.6, z + dz * r * 0.6, p)) continue;
        L.push({ x, y, z, r, g });
      }
    }
  };
  grow(1, 8, 0.48, 0.75, 0.76);
  grow(2, 5, 0.42, 0.66, 0.8);
  grow(3, 3, 0.45, 0.62, 0.82);
  // fit
  let x0 = 9, x1 = -9, y1 = 0, zm = 0;
  for (const l of L) { x0 = Math.min(x0, l.x - l.r); x1 = Math.max(x1, l.x + l.r); y1 = Math.max(y1, l.y + l.r); zm = Math.max(zm, Math.abs(l.z) + l.r); }
  const s = Math.min((HX * 2 - 0.4) / (x1 - x0), 1.56 / (y1 - base));
  const zs = Math.min(1, (HZ - 0.12) / (zm * s));
  for (const l of L) { l.x = (l.x - (x0 + x1) / 2) * s; l.y = 0.22 + (l.y - base) * s; l.z *= s * zs; l.r *= s; }
  return L;
}

const vx = (2 * HX) / NX, vy = HY / NY, vz = (2 * HZ) / NZ;
const idx = (i, j, k) => (k * NY + j) * NX + i;

function density(L, seed) {
  const N = NX * NY * NZ, F = new Float32Array(N).fill(-1);
  for (const l of L) {
    const pad = l.r + 0.12, kk = l.g === 0 ? 0.1 : l.g === 1 ? 0.04 : 0.016;
    const i0 = Math.max(0, Math.floor((l.x - pad + HX) / vx)), i1 = Math.min(NX - 1, Math.ceil((l.x + pad + HX) / vx));
    const j0 = Math.max(0, Math.floor((l.y - pad) / vy)), j1 = Math.min(NY - 1, Math.ceil((l.y + pad) / vy));
    const k0 = Math.max(0, Math.floor((l.z - pad + HZ) / vz)), k1 = Math.min(NZ - 1, Math.ceil((l.z + pad + HZ) / vz));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * vx - HX - l.x, dy = (j + 0.5) * vy - l.y, dz = (k + 0.5) * vz - HZ - l.z;
      const d = l.r - Math.sqrt(dx * dx + dy * dy + dz * dz), o = idx(i, j, k), a = F[o];
      const h = Math.max(kk - Math.abs(a - d), 0) / kk; F[o] = Math.max(a, d) + h * h * kk * 0.25;
    }
  }
  const D = new Float32Array(N), off = seed * 0.137;
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const o = idx(i, j, k); let f = F[o]; if (f < -0.12) continue;
    const x = (i + 0.5) * vx - HX, y = (j + 0.5) * vy, z = (k + 0.5) * vz - HZ;
    const low = 1 - sm(0.25, 0.75, y);
    const b1 = n3(x * 1.1 + off, y * 1.1, z * 1.1, 0), b2 = n3(x * 2.7, y * 2.7 + off, z * 2.7, 0), w = n3(x * 0.9, y * 1.3, z * 0.9 + off, 1), w2 = n3(x * 2.3 + off, y * 3.1, z * 2.3, 1);
    f += (b1 - 0.45) * 0.08 + (b2 - 0.45) * 0.03 + (w - 0.5) * (0.05 + low * 0.16) + (w2 - 0.5) * (0.02 + low * 0.08);
    const floor = 0.24 + (w - 0.5) * 0.12;
    f = Math.min(f, (y - floor) * 0.8);
    const soft = 0.035 + low * 0.07;
    D[o] = sm(-soft * 0.5, soft, f) * (1 - low * 0.45);
  }
  return D;
}

function samp(V, x, y, z) { // voxel coords
  if (x < 0 || y < 0 || z < 0 || x >= NX - 1 || y >= NY - 1 || z >= NZ - 1) return 0;
  const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, o = idx(i, j, k), s = NX * NY;
  const a = V[o] + (V[o + 1] - V[o]) * u, b = V[o + NX] + (V[o + NX + 1] - V[o + NX]) * u;
  const c = V[o + s] + (V[o + s + 1] - V[o + s]) * u, d = V[o + s + NX] + (V[o + s + NX + 1] - V[o + s + NX]) * u;
  const p = a + (b - a) * v, q = c + (d - c) * v; return p + (q - p) * w;
}

// Optical depth toward each light, only near the surface where it matters.
function lightVol(D) {
  const N = D.length, A = new Uint8Array(N * 4), B = new Uint8Array(N * 4);
  const dirs = [[-0.88, 0.45, 0.12], [0.88, 0.45, 0.12], [0, 0.98, 0.18], [0.35, 0.6, 0.72]].map((d) => { const l = Math.hypot(...d); return d.map((v) => v / l); });
  const steps = [1.5, 3, 5, 8, 12, 17, 24, 33, 45, 60];
  // dilate mask
  const near = (i, j, k) => D[idx(i, j, k)] > 0 || (i > 1 && D[idx(i - 2, j, k)] > 0) || (i < NX - 2 && D[idx(i + 2, j, k)] > 0) || (j > 1 && D[idx(i, j - 2, k)] > 0) || (j < NY - 2 && D[idx(i, j + 2, k)] > 0) || (k > 1 && D[idx(i, j, k - 2)] > 0) || (k < NZ - 2 && D[idx(i, j, k + 2)] > 0);
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const o = idx(i, j, k) * 4;
    if (!near(i, j, k)) { A[o] = A[o + 1] = A[o + 2] = A[o + 3] = 255; B[o + 1] = 255; continue; }
    const res = dirs.map((d, n) => {
      let tau = 0, prev = 0;
      for (const s of steps) { tau += samp(D, i + d[0] * s, j + d[1] * s, k + d[2] * s) * (s - prev) * vx; prev = s; }
      // multiple-scattering approximation
      return 0.65 * Math.exp(-tau * 14) + 0.35 * Math.exp(-tau * 4);
    });
    let ao = 0;
    for (const d of [[0, 1, 0], [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.6, 0.8], [0, 0, 1]]) { let t = 0; for (const s of [3, 7, 13, 22]) t += samp(D, i + d[0] * s, j + d[1] * s, k + d[2] * s); ao += Math.exp(-t * 0.9); }
    // broad form term keeps the big masses readable
    const gx = samp(D, i - 14, j, k) - samp(D, i + 14, j, k) + samp(D, i - 26, j + 4, k) - samp(D, i + 26, j + 4, k);
    const gy = samp(D, i, j - 12, k) - samp(D, i, j + 12, k) + samp(D, i, j - 24, k) - samp(D, i, j + 24, k);
    const gz = samp(D, i, j, k - 10) - samp(D, i, j, k + 10);
    const gl = Math.hypot(gx, gy, gz) + 0.6;
    for (let n = 0; n < 4; n++) { const d = dirs[n]; const lam = sm(-0.5, 0.7, (gx * d[0] + gy * d[1] + gz * d[2]) / gl); res[n] = res[n] * 0.62 + lam * (0.35 + 0.65 * res[n]) * 0.38 + lam * 0.08; res[n] = Math.min(1, res[n]); }
    A[o] = res[0] * 255; A[o + 1] = res[1] * 255; A[o + 2] = res[2] * 255; A[o + 3] = res[3] * 255;
    B[o + 1] = (ao / 5) * 255; B[o + 2] = D[o / 4] * 255; B[o + 3] = 255;
  }
  return [A, B];
}

const tex3 = (data, x, y, z, rep) => { const t = new THREE.Data3DTexture(data, x, y, z); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; if (rep) t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const nb = new Uint8Array(NN * NN * NN * 4); for (let i = 0; i < NN * NN * NN; i++) { nb[i * 4] = noise3[i * 2] * 255; nb[i * 4 + 1] = noise3[i * 2 + 1] * 255; }
const tNoise = tex3(nb, NN, NN, NN, true);

const renderer = new THREE.WebGLRenderer({ antialias: false });
const rt = new THREE.WebGLRenderTarget(CW, CH, { count: 2, type: THREE.UnsignedByteType, depthBuffer: false });
const mat = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, depthTest: false,
  uniforms: { tA: { value: null }, tB: { value: null }, tN: { value: tNoise }, uSeed: { value: 0 } },
  vertexShader: 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: /* glsl */`
precision highp sampler3D;
uniform sampler3D tA; uniform sampler3D tB; uniform sampler3D tN; uniform float uSeed;
in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
const vec3 LO = vec3(${-HX}, 0., ${-HZ}); const vec3 SZ = vec3(${2 * HX}, ${HY}., ${2 * HZ});
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 q = vec2((vUv.x*2.-1.)*${HX}, vUv.y*${HY}.);
  // gentle perspective from slightly below the cloud
  vec3 ro = vec3(0., -.2, 9.);
  vec3 rd = normalize(vec3(q, 0.) - ro);
  float t0 = (${HZ}-ro.z)/rd.z, t1 = (${-HZ}-ro.z)/rd.z;
  const int S = 220; float dt = (t1-t0)/float(S);
  float T = 1.; vec4 accA = vec4(0.); vec2 accB = vec2(0.);
  float j = hash(gl_FragCoord.xy);
  for (int i=0;i<S;i++){
    vec3 p = ro + rd*(t0+(float(i)+j)*dt);
    vec3 uvw = (p-LO)/SZ;
    if (any(lessThan(uvw,vec3(0.)))||any(greaterThan(uvw,vec3(1.)))) continue;
    vec4 b = texture(tB, uvw);
    float d = b.b;
    if (d <= .001) continue;
    vec4 n = texture(tN, p*2.6+uSeed); vec4 n2 = texture(tN, p*5.3+uSeed);
    float low = 1.-smoothstep(.25,.8,p.y);
    float er = mix((1.-n.r)*.55 + (n2.r-.4)*.3, (n.g)*.8 + (n2.g-.5)*.5, low);
    float ea = mix(.45,.65,low); d = clamp((d - er*ea)/(1.-er*ea+.001), 0., 1.);
    d = smoothstep(0., mix(.5,.9,low), d);
    if (d <= 0.) continue;
    float a = 1.-exp(-d*dt*mix(45.,24.,low));
    accA += T*a*texture(tA,uvw); accB += T*a*b.rg;
    T *= 1.-a; if (T < .005) break;
  }
  float al = 1.-T;
  vec2 e = min(vUv,1.-vUv); float edge = smoothstep(0.,.02,min(e.x,e.y));
  vec4 A = al > .001 ? accA/al : vec4(1.); vec2 B = al > .001 ? accB/al : vec2(1.);
  o0 = vec4(A.rgb, 1.); o1 = vec4(A.a, B.g, al*edge, 1.);
}`,
});
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; const cam = new THREE.Camera();

const W = CW * COLS, H = CH * ROWS;
const atlas = [new Uint8ClampedArray(W * H * 4), new Uint8ClampedArray(W * H * 4)];

// Spread edge values outward so filtering never pulls in garbage.
function dilate(a, b) {
  const n = CW * CH; let known = new Uint8Array(n); for (let i = 0; i < n; i++) known[i] = b[i * 4 + 2] > 6 ? 1 : 0;
  for (let it = 0; it < 16; it++) {
    const next = known.slice();
    for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) {
      const i = y * CW + x; if (known[i]) continue;
      let c = 0; const s = [0, 0, 0, 0, 0];
      for (const o of [i - 1, i + 1, i - CW, i + CW]) if (known[o]) { c++; s[0] += a[o * 4]; s[1] += a[o * 4 + 1]; s[2] += a[o * 4 + 2]; s[3] += b[o * 4]; s[4] += b[o * 4 + 1]; }
      if (c) { a[i * 4] = s[0] / c; a[i * 4 + 1] = s[1] / c; a[i * 4 + 2] = s[2] / c; b[i * 4] = s[3] / c; b[i * 4 + 1] = s[4] / c; next[i] = 1; }
    }
    known = next;
  }
  for (let i = 0; i < n; i++) if (!known[i]) { a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = 200; b[i * 4] = b[i * 4 + 1] = 200; }
}

window.bakeOne = (n) => {
  const L = lobesFor(SHAPES[n], 31 + n * 7), D = density(L, n + 1), [A, B] = lightVol(D);
  const ta = tex3(A, NX, NY, NZ), tb = tex3(B, NX, NY, NZ);
  mat.uniforms.tA.value = ta; mat.uniforms.tB.value = tb; mat.uniforms.uSeed.value = n * 0.21;
  renderer.setRenderTarget(rt); renderer.render(mesh, cam);
  const a = new Uint8Array(CW * CH * 4), b = new Uint8Array(CW * CH * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, CW, CH, a, undefined, 0); renderer.readRenderTargetPixels(rt, 0, 0, CW, CH, b, undefined, 1);
  ta.dispose(); tb.dispose();
  dilate(a, b);
  const cx = (n % COLS) * CW, cy = (ROWS - 1 - Math.floor(n / COLS)) * CH;
  for (let y = 0; y < CH; y++) { const src = (CH - 1 - y) * CW * 4, dst = ((cy + y) * W + cx) * 4; atlas[0].set(a.subarray(src, src + CW * 4), dst); atlas[1].set(b.subarray(src, src + CW * 4), dst); }
  return L.length;
};
window.encode = (i, type, q) => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(atlas[i], W, H), 0, 0); return c.toDataURL(type, q); };
window.ready = true;
