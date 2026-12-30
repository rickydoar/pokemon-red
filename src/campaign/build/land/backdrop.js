import * as THREE from 'three';
import { rng, clamp } from '../../../core.js';
import { QUALITY, toon } from '../../../hd/shared.js';
import { createHorizon } from '../../../hd/sky.js';
import { GROUND_GLSL, groundData } from '../../../hd/terrain/ground.js';
import { biomeGround } from '../../../hd/terrain/biome.js';
import { GROUND_LIGHT } from '../../../hd/terrain/material.js';
import { detailTextures } from '../../../hd/terrain/bake.js';
import { groundSource } from './palette.js';
import { blur, signed, nz, sm, mix } from './grid.js';

// Land, sea and mountains beyond the detailed terrain of an area.

const TAU = Math.PI * 2;

/** Reads the rim of the field and decides what lies beyond it. */
function survey(S) {
  const { F } = S, W = F.waterY, x0 = F.x0, z0 = F.z0, x1 = x0 + (F.nx - 1) * F.step, z1 = z0 + (F.nz - 1) * F.step;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  // rim samples, clockwise from the north-west corner
  const per = 2 * (x1 - x0 + z1 - z0), n = clamp(Math.round(per / 4), 64, 512), ds = per / n;
  const rim = [];
  for (let i = 0; i < n; i++) {
    let s = i * ds, x, z;
    if (s < x1 - x0) { x = x0 + s; z = z0; } else if ((s -= x1 - x0) < z1 - z0) { x = x1; z = z0 + s; } else if ((s -= z1 - z0) < x1 - x0) { x = x1 - s; z = z1; } else { s -= x1 - x0; x = x0; z = z1 - s; }
    rim.push({ x, z, h: F.height(x, z) });
  }
  const idx = (x, z) => {
    const ax = clamp(x, x0, x1), az = clamp(z, z0, z1);
    const dn = az - z0, de = x1 - ax, dso = z1 - az, dw = ax - x0, m = Math.min(dn, de, dso, dw);
    const s = m === dn ? ax - x0 : m === de ? x1 - x0 + az - z0 : m === dso ? x1 - x0 + z1 - z0 + x1 - ax : 2 * (x1 - x0) + z1 - z0 + z1 - az;
    return Math.round(s / ds) % n;
  };
  // wet runs along the rim
  const wet = rim.map((p) => S.hasWater && p.h < W - 0.05);
  const run = new Float32Array(n);
  const start = wet.indexOf(false);
  if (start < 0) run.fill(1e4);
  else for (let i = 1; i <= n; i++) {
    if (!wet[(start + i) % n]) continue;
    let l = 0; while (wet[(start + i + l) % n]) l++;
    for (let q = 0; q < l; q++) run[(start + i + q) % n] = l * ds;
    i += l;
  }
  // signed distance along the rim to open sea (negative over sea)
  const sea = rim.map((p, i) => wet[i] && ((S.anySea && S.sea(p.x, p.z) > 0.5 && run[i] > 24) || (!S.anySea && run[i] > 160)));
  const sd = new Float32Array(n).fill(1e4);
  if (sea.some(Boolean)) {
    if (sea.every(Boolean)) sd.fill(-1e4);
    else {
      for (const dir of [1, -1]) { let last = 1e4; for (let q = 0; q < 2 * n; q++) { const i = (((q * dir) % n) + n) % n; last = sea[i] ? 0 : last + ds; sd[i] = Math.min(sd[i], last); } }
      const inn = new Float32Array(n).fill(1e4);
      for (const dir of [1, -1]) { let last = 1e4; for (let q = 0; q < 2 * n; q++) { const i = (((q * dir) % n) + n) % n; last = !sea[i] ? 0 : last + ds; inn[i] = Math.min(inn[i], last); } }
      for (let i = 0; i < n; i++) if (sea[i]) sd[i] = -inn[i];
    }
  }
  const smoothRim = (r) => { const o = new Float32Array(n), m = Math.max(1, Math.round(r / ds)); for (let i = 0; i < n; i++) { let a = 0; for (let q = -m; q <= m; q++) { const h = rim[(i + q + n * 4) % n].h; a += S.hasWater ? Math.max(h, W + 1) : h; } o[i] = a / (2 * m + 1); } return o; };
  const near = smoothRim(16), broad = smoothRim(120);
  let mean = 0; for (const p of rim) mean += S.hasWater ? Math.max(p.h, W) : p.h; mean /= n;
  const share = sea.filter(Boolean).length / n;
  return { x0, z0, x1, z1, cx, cz, rim, idx, sd, near, broad, mean, share, wet, run, n };
}

export function planBackdrop(S, T, D, seed) {
  const V = survey(S), { F } = S, W = F.waterY, H = T.horizon || {};
  const span = Math.max(F.w, F.d), radius = Math.max(span * 0.75 + 250, Math.hypot(F.w, F.d) / 2 + 160);
  const amp = clamp(S.hills, 4, 34), off = (seed % 211) * 31;
  const home = F.height(D.start.x, D.start.z), sunk = !S.hasWater && V.mean < home - 12;
  const floorY = sunk ? V.mean : S.hasWater ? Math.max(W + 2, Math.min(V.mean, home + amp * 0.5)) : Math.min(V.mean, home + amp * 0.5);
  const R = rng(seed + 5);
  // a volcano stands off to one side
  let cone = null;
  if (H.volcano && D.horizon !== false && D.horizon?.volcano !== false) {
    const u = typeof D.horizon?.volcano === 'number' ? D.horizon.volcano : (0.9 + R() * 0.2) % 1, a = u * TAU, dist = Math.hypot(F.w, F.d) / 2 + 420;
    cone = { u, x: V.cx + Math.sin(a) * dist, z: V.cz - Math.cos(a) * dist, r: 320, h: 210 };
  }
  const coast = (x, z, d, i) => {
    if (V.share <= 0) return 1e4;
    if (V.share >= 1) return -1e4;
    // the sea widens outward
    const sd = V.sd[i];
    return sd + (sd > 0 ? d * mix(0.1, -0.5, sm(0.45, 0.8, V.share)) : -d * 0.3) + (nz(0, x + off, z, 160) - 0.5) * 220 * sm(0, 200, d) + (nz(1, x, z + off, 50) - 0.5) * 40 * sm(0, 60, d);
  };
  const height = (x, z) => {
    const ax = clamp(x, V.x0, V.x1), az = clamp(z, V.z0, V.z1), d = Math.hypot(x - ax, z - az), h0 = F.height(ax, az);
    if (d <= 0) return h0;
    const i = V.idx(ax, az), c = coast(x, z, d, i);
    const n = nz(0, x + off, z, 260), m = nz(1, x + off, z, 70), rg = nz(2, x, z + off, 200);
    const r = Math.hypot(x - V.cx, z - V.cz);
    let land = mix(V.broad[i], floorY, sm(100, 500, d)) + (n - 0.4) * amp * 3.2 + (m - 0.5) * amp * 0.8 + (rg - 0.5) * amp * (T.relief.ridge || 0) * 1.5;
    if (T.relief.mesa) land = mix(land, floorY + sm(0.55, 0.62, n) * amp * 2.5 + (m - 0.5) * 4, 0.8);
    land = mix(land, floorY + (land - floorY) * 0.4, sm(radius * 0.8, radius * 1.1, r));
    if (S.hasWater) land = Math.max(land, W + 2.5);
    let tgt = c > 0 ? mix(W + 0.5, land, sm(5, 90, c)) : W - Math.min(12, 0.5 - c * 0.15);
    if (cone) {
      const q = Math.hypot(x - cone.x, z - cone.z) / cone.r;
      if (q < 1.2) {
        const a = Math.atan2(z - cone.z, x - cone.x), g = 1 + 0.08 * Math.sin(a * 9 + q * 4) + (m - 0.5) * 0.15;
        const k = Math.max(0, 1 - Math.max(q, 0.12) * g), ch = cone.h * Math.pow(k / 0.88, 1.8) - (q < 0.12 ? (0.12 - q) * 500 : 0);
        tgt = Math.max(tgt, W - 10 + ch + 12 * sm(1.2, 0.9, q));
      }
    }
    // rivers that leave the field close up after a while
    const river = S.hasWater && h0 < W && V.sd[i] > 0;
    let h = mix(h0, mix(V.near[i], tgt, sm(20, 160, d)), sm(0, 50, d));
    if (river) h = mix(h0, h, sm(30, 90, d));
    if (S.hasWater && c < 1e3 && (h0 < W || tgt < W)) h = mix(h0, tgt, sm(0, 60, d));
    return h;
  };
  return { ...V, radius, height, coast, cone, amp, floorY, sunk };
}

function axis(a, b, step, reach) {
  const cnt = Math.max(2, Math.round((b - a) / step)), core = [];
  for (let i = 0; i <= cnt; i++) core.push(a + ((b - a) * i) / cnt);
  const lo = [], hi = []; let s = 3, o = 0;
  while (o < reach) { o += s; lo.push(a - o); hi.push(b + o); s = Math.min(s * 1.25, 90); }
  return [...lo.reverse(), ...core, ...hi];
}

const HEAD = /* glsl */`
uniform sampler2D uPaint; uniform sampler2D uRock;
uniform vec3 uWoodLo; uniform vec3 uWoodHi; uniform vec3 uWoodAlt; uniform vec3 uFarRock; uniform vec3 uFarSand; uniform vec4 uFarK; uniform vec4 uCone;
varying vec4 vLand; // forest, autumn, rocky, distance from the detailed terrain
varying vec3 vTN; varying vec2 vCov;
vec2 lCrowns(vec2 p, float s){
  vec2 g = p/s, c = floor(g); vec2 best = vec2(-1., 0.);
  vec2 sd = normalize(uSunDir.xz+1e-4);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = c+vec2(float(i),float(j));
    float h = hdHash(id), h2 = fract(h*17.31);
    vec2 o = g - (id+.2+.6*vec2(h,h2));
    float r = .55+.35*fract(h*7.7), d = length(o)/r, v = (1.-d) + h2*.4;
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
  #ifdef LAND_PAL
  groundShift(vLand.xyz);
  #endif
  float above = P.y - uWaterY + uFarK.w, away = vLand.w;
  #define PAINT(s, o) textureGrad(uPaint, xz/(s)+(o), dPx.xz/(s), dPy.xz/(s))
  vec4 p2 = PAINT(23., vec2(.31,.57));
  vec4 p3 = PAINT(61., vec2(.7,.2));
  vec3 base = groundColor(xz, 0.);
  vec3 col = groundCanopy(base, 0.);
  col *= 1. + ((p2.r-.5)*.8 + (p3.r-.5)*.7)*.26;
  col = mix(col, col*vec3(1.1,1.05,.88), smoothstep(.55,.75,p3.a*.6+p2.g*.4)*.6);
  col = mix(col, col*vec3(.88,.95,1.), smoothstep(.45,.3,p3.g)*.5);
  #ifdef LAND_PAL
  { float th = .78 - .5*clamp(uLK.y + .5, 0., 1.2); float gp = textureLod(uNoise, mat2(.8,-.6,.6,.8)*xz/27. + .3, 0.).r*.5 + textureLod(uNoise, xz/71. + .6, 0.).g*.3 + textureLod(uNoise, xz/9., 0.).a*.2;
    if (uLK.y > 0.) col = mix(col, mix(uLP[8], uLP[9], p2.g), smoothstep(th, th+.07, gp)); }
  #endif
  col *= mix(mix(.62, 1., smoothstep(.4,1.,vCov.y)), 1., smoothstep(0., 40., away));

  float woodN = textureLod(uNoise, xz/420.+.2, 0.).r*.7 + textureLod(uNoise, xz/130., 0.).g*.3;
  float cone = uCone.z > 0. ? 1.-smoothstep(.5, 1., length(xz-uCone.xy)/uCone.z) : 0.;
  float wood = smoothstep(.40,.48, woodN + uFarK.x + .1*smoothstep(20.,160.,away)) * smoothstep(15.,70.,away) * smoothstep(2.,6.,above) * (1.-cone);
  if (wood > 0.) {
    float det = 1.-smoothstep(1., 3., px);
    vec2 cr = det > 0. ? lCrowns(xz + (p3.rg-.5)*6., 6.5) : vec2(.5,.3);
    float pick = textureLod(uNoise, xz/90., 0.).a;
    float sh = cr.x < 0. ? 0. : clamp(cr.y+.2, 0., 1.);
    float clump = smoothstep(.3,.7,p3.a*.6+p3.g*.4);
    sh = mix(clump, mix(clump, smoothstep(.0,.9,sh), .55), det);
    col = mix(col, mix(uWoodLo, mix(uWoodHi, uWoodAlt, smoothstep(.4,.6,pick)), sh)*(.9+.2*p3.g), wood);
  }
  float rk = max(smoothstep(.8,.68, N0.y + (p2.g-.5)*.12), cone*smoothstep(.1,.5,cone+(p3.g-.5)*.5));
  rk = mix(vCov.x, rk, smoothstep(0., 30., away));
  if (rk > 0.) {
    vec2 uv = abs(N0.x) > abs(N0.z) ? P.zy : P.xy;
    vec4 Rk = textureGrad(uRock, uv/30., vec2(px)/30., vec2(px)/30.);
    float strata = .92 + .12*step(.5, fract(P.y*.18 + p3.g*.6));
    col = mix(col, uFarRock*(.7+.6*Rk.b)*(1.-Rk.a*.3)*strata, rk);
  }
  float sand = (1.-smoothstep(uFarK.y*.6, uFarK.y, above + (p2.g-.5)*1.5))*uFarK.z;
  col = mix(col, uFarSand*(.95+.1*p2.g), sand*(1.-rk*.7));
  col *= mix(vec3(.62,.58,.58), vec3(1.), smoothstep(.05,.4,above));
  diffuseColor.rgb = col;
}
`;
const OUT = /* glsl */`
if (uCone.z > 0.) {
  vec2 q = (vHdW.xz-uCone.xy)/uCone.z; float r = length(q);
  float a = atan(q.y, q.x);
  float flow = smoothstep(.75, .95, sin(a*7. + textureLod(uNoise, vHdW.xz/200., 0.).r*5.))*(1.-smoothstep(.15,.6,r));
  outgoingLight += vec3(1.3,.36,.06)*(max(1.-smoothstep(.08,.14,r), flow*.6));
}
`;

const WOODS = {
  meadow: [0x24502e, 0x5c8e3a, 0x6a9a40], forest: [0x1c4636, 0x3e7a48, 0x4a8448], autumn: [0x7a3a22, 0xc8642c, 0xd8a040], rocky: [0x1e4440, 0x3e7448, 0x4a7c48],
  dusk: [0x1e2c44, 0x3a5a64, 0x5a4e88], coast: [0x24583a, 0x5c9a40, 0x78aa44], savanna: [0x4a5a30, 0x8a8a3a, 0xa89a44], city: [0x24502e, 0x5c8e3a, 0xd890b0], island: [0x24583a, 0x5c9a40, 0x78aa44],
};

export function buildBackdrop(S, T, V, pal, U) {
  const { F } = S, step = QUALITY.low ? 12 : 8, reach = Math.max(900, V.radius * 1.15);
  const X = axis(V.x0, V.x1, step, reach), Z = axis(V.z0, V.z1, step, reach);
  const nx = X.length, nzc = Z.length, n = nx * nzc, H = new Float32Array(n);
  const inside = (x, z) => x > V.x0 + 0.01 && x < V.x1 - 0.01 && z > V.z0 + 0.01 && z < V.z1 - 0.01;
  for (let j = 0; j < nzc; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = inside(X[i], Z[j]) ? F.height(X[i], Z[j]) : V.height(X[i], Z[j]);
  const G = groundData(F);
  const pos = [], nor = [], att = [], cov = [], idx = [], map = new Int32Array(n).fill(-1);
  const push = (x, y, z, a, b, c) => {
    const ax = clamp(x, V.x0, V.x1), az = clamp(z, V.z0, V.z1), d = Math.hypot(x - ax, z - az);
    pos.push(x, y, z); nor.push(a, b, c);
    att.push(F.mask('forest', ax, az), F.mask('autumn', ax, az), F.mask('rocky', ax, az), d);
    cov.push(sm(0.3, 0.6, F.mask('rock', ax, az)), F.mask('ao', ax, az));
  };
  const vert = (i, j) => {
    const k = j * nx + i; if (map[k] >= 0) return map[k];
    map[k] = pos.length / 3;
    const x = X[i], z = Z[j];
    if (x >= V.x0 - 0.01 && x <= V.x1 + 0.01 && z >= V.z0 - 0.01 && z <= V.z1 + 0.01) {
      const q = Math.round((z - F.z0) / F.step) * F.nx + Math.round((x - F.x0) / F.step);
      push(x, H[k], z, G.NX[q], G.NY[q], G.NZ[q]);
    } else {
      const a = Math.max(0, i - 1), b = Math.min(nx - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(nzc - 1, j + 1);
      const dx = (H[j * nx + b] - H[j * nx + a]) / (X[b] - X[a]), dz = (H[d * nx + i] - H[c * nx + i]) / (Z[d] - Z[c]), l = Math.hypot(dx, 1, dz);
      push(x, H[k], z, -dx / l, 1 / l, -dz / l);
    }
    return map[k];
  };
  const deep = F.waterY - 7;
  for (let j = 0; j < nzc - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (inside((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2)) continue;
    const k = j * nx + i;
    if (S.hasWater && H[k] < deep && H[k + 1] < deep && H[k + nx] < deep && H[k + nx + 1] < deep) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  // a lip tucked under the detailed terrain closes any crack along the seam
  const O = [[V.x0, V.z0, 0, 1], [V.x1, V.z0, -1, 0], [V.x1, V.z1, 0, -1], [V.x0, V.z1, 1, 0]];
  for (let e = 0; e < 4; e++) {
    const [ax, az, ix, iz] = O[e], [bx, bz] = O[(e + 1) % 4], cnt = Math.ceil(Math.hypot(bx - ax, bz - az) / 2), first = pos.length / 3;
    for (let s = 0; s <= cnt; s++) {
      const x = mix(ax, bx, s / cnt), z = mix(az, bz, s / cnt), h = F.height(x, z);
      push(x, h - 0.05, z, 0, 1, 0); push(x + ix * 3, Math.min(h, F.height(x + ix * 3, z + iz * 3)) - 1.5, z + iz * 3, 0, 1, 0);
      if (s < cnt) { const q = first + s * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aLand', new THREE.Float32BufferAttribute(att, 4));
  g.setAttribute('aCov', new THREE.Float32BufferAttribute(cov, 2));
  g.setIndex(idx); g.computeBoundingSphere();

  const TX = detailTextures(), c = (h) => ({ value: new THREE.Color(h) });
  const wd = WOODS[T.name] || WOODS.meadow, rock = new THREE.Color(0xa29a93);
  if (pal?.rock) rock.multiply(new THREE.Color().setRGB(...pal.rock));
  let head = biomeGround(GROUND_GLSL);
  if (U) head = '#define LAND_PAL\n' + groundSource(head);
  const mat = toon({
    ...GROUND_LIGHT, key: 'land-backdrop' + (U ? '-pal' : ''), side: THREE.DoubleSide, keepNormal: true,
    uniforms: { ...F.uniforms, ...(U || {}), uPaint: { value: TX.paint }, uRock: { value: TX.rock }, uWoodLo: c(wd[0]), uWoodHi: c(wd[1]), uWoodAlt: c(wd[2]), uFarRock: { value: rock }, uFarSand: c(pal?.sand?.[0] ?? 0xe2c592),
      uFarK: { value: new THREE.Vector4((clamp(T.woods ?? 1, 0, 1.5) - 0.9) * 0.3, S.anySea ? 2.4 : 1.4, S.hasWater ? 1 : 0, S.hasWater ? 0 : 1000) }, uCone: { value: V.cone ? new THREE.Vector4(V.cone.x, V.cone.z, V.cone.r, V.cone.h) : new THREE.Vector4() } },
    vhead: 'attribute vec4 aLand; attribute vec2 aCov; varying vec4 vLand; varying vec3 vTN; varying vec2 vCov;',
    vert: 'vLand = aLand; vTN = objectNormal; vCov = aCov;',
    fhead: head + HEAD, frag: FRAG, outc: OUT,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'backdrop-land'; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
  mesh.userData.noReflect = true;
  return mesh;
}

/** Coarse map of the water beyond the field for the water shader. */
export function outerWater(S, V) {
  const { F } = S, N = 128, size = Math.max(2400, Math.max(F.w, F.d) + 1800), ox = V.cx - size / 2, oz = V.cz - size / 2, cs = size / N;
  const Hs = new Float32Array(N * N), m = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = V.height(ox + (i + 0.5) * cs, oz + (j + 0.5) * cs); Hs[j * N + i] = h; m[j * N + i] = h < F.waterY ? 1 : 0; }
  const sd = blur(signed(m, N, N, cs), N, N, 1), data = new Uint16Array(N * N * 4), half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = ox + (i + 0.5) * cs, z = oz + (j + 0.5) * cs, r = V.idx(x, z);
    data[k * 4] = half(clamp(-sd[k], -20, 80)); data[k * 4 + 1] = half(clamp(F.waterY - Hs[k], -20, 20)); data[k * 4 + 2] = half(V.sd[r] < 0 || V.share > 0.5 ? 1 : 0);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, rect: new THREE.Vector4(ox, oz, size, size) };
}

/** Trees just outside the detailed terrain. */
export function backdropTrees(S, T, V, seed, k = 1) {
  const R = rng(seed + 99), items = [], kinds = [...new Set(T.trees)].filter((t) => !/ancient|great|gnarled|baobab/.test(t));
  if (!kinds.length || !(T.woods > 0)) return items;
  const dens = clamp(T.woods * k, 0, 1.4), cell = 10 / Math.sqrt(Math.max(0.5, QUALITY.k) * Math.max(0.3, dens)), reach = 110;
  for (let z = V.z0 - reach; z < V.z1 + reach; z += cell) for (let x = V.x0 - reach; x < V.x1 + reach; x += cell) {
    const px = x + R() * cell, pz = z + R() * cell, r = R(), s = 1 + R() * 0.6, keep = R();
    const d = Math.hypot(px - clamp(px, V.x0, V.x1), pz - clamp(pz, V.z0, V.z1));
    if (d < 2 || d > reach || keep > 0.8 * (1 - sm(30, reach, d))) continue;
    if (S.N(0, px, pz, 50) < 0.4) continue;
    const h = V.height(px, pz); if (S.hasWater && h < S.F.waterY + 2.5) continue;
    if (Math.abs(V.height(px + 4, pz) - h) > 2.8 || Math.abs(V.height(px, pz + 4) - h) > 2.8) continue;
    const kind = kinds[Math.floor(r * kinds.length)];
    items.push({ kind, variant: T.dress.variants?.[kind]?.[0] ?? Math.floor(r * 97) % 2, x: px, y: h - 0.4, z: pz, s, r: r * 40 });
  }
  return items;
}

/** Distant mountains, opened wherever the sea runs out. */
export function buildHorizon(scene, S, T, V, D, seed) {
  const H = T.horizon || {}, own = D.horizon && typeof D.horizon === 'object' ? D.horizon : {};
  const n = 64, mask = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU; let land = 0;
    for (const r of [0.75, 1]) { const x = V.cx + Math.sin(a) * V.radius * r, z = V.cz - Math.cos(a) * V.radius * r; const ax = clamp(x, V.x0, V.x1), az = clamp(z, V.z0, V.z1); land += V.coast(x, z, Math.hypot(x - ax, z - az), V.idx(ax, az)) > 0 ? 0.5 : 0; }
    mask.push(land);
  }
  const soft = mask.map((_, i) => { let s = 0; for (let q = -3; q <= 3; q++) s += mask[(i + q + n) % n]; return Math.round((s / 7) * 20) / 20; });
  const radius = own.radius ?? V.radius;
  const { volcano, ...rest } = own;
  // the real coastline decides where the mountains open
  if (V.share > 0) delete rest.openSouth;
  const opts = { x: V.cx, z: V.cz, radius, height: radius * 0.42 * (H.height || 1), autumn: T.ground ? 0 : T.biome.autumn || 0, snow: H.snow ?? 1, apron: false, seed: 100 + (seed % 997), ...rest };
  if (rest.openSouth === undefined && rest.gap === undefined) { opts.mask = soft; if (V.share > 0) opts.isles = true; }
  if (H.mesa) opts.mesa = 1;
  if (H.tint && !rest.tint) opts.tint = H.tint;
  const g = createHorizon(scene, opts);
  // sit on raised ground
  g.position.y = V.share > 0 ? 0 : V.sunk ? V.floorY : Math.max(0, V.floorY - 4);
  return g;
}
